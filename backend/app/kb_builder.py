"""Knowledge-base build pipeline with strict validation and atomic replacement.

Processing stages:
1. Load prompt templates from `prompts/`.
2. Discover and extract all PDF resumes using PyMuPDF (`pdf_extractor.py`).
3. If `--dry-run`, display extraction results and exit without calling the LLM.
4. Build XML-delimited source prompt and call the configured LLM provider.
5. Validate the LLM response strictly with Pydantic v2 (`ConsolidatedResumeDraft`).
6. Cross-check all `source_refs` and `conflicts` against the real extracted PDFs.
7. Assemble `ConsolidatedResumeKB` (adding untouched `raw_sources` and citation index).
8. Render `consolidated_resume.md` deterministically from the validated object.
9. Write all outputs to a temporary staging directory, validate them, and
   atomically replace the previous knowledge base only after everything passes.
"""

from __future__ import annotations

import json
import logging
import os
import re
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from app.config import Settings
from app.llm import LLMProvider, LLMProviderError, create_llm_provider
from app.markdown_renderer import render_consolidated_markdown
from app.pdf_extractor import ExtractionResult, extract_resumes
from app.schemas import (
    BuildCounts,
    BuildReport,
    ConsolidatedResumeDraft,
    ConsolidatedResumeKB,
    IndexedSourceReference,
    RawSourceDocument,
    SourceReference,
)

logger = logging.getLogger(__name__)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_whitespace(text: str) -> str:
    """Collapse whitespace so excerpt matching tolerates PDF line-wrapping quirks."""
    return re.sub(r"\s+", " ", text).strip().lower()


def load_prompt_template(prompts_dir: Path, filename: str) -> str:
    """Load an external prompt file from `backend/prompts/`."""
    path = prompts_dir / filename
    if not path.is_file():
        raise FileNotFoundError(f"Prompt template not found: {path}")
    return path.read_text(encoding="utf-8").strip()


def format_documents_for_prompt(documents: list[RawSourceDocument]) -> str:
    """Wrap each extracted PDF in clear XML-like tags for reliable attribution.

    LLM concept — Delimiters & Attribution:
    When sending multiple documents in a single prompt, clear structural tags
    (`<document filename="...">` and `<page number="...">`) prevent the model
    from blending text across files or citing the wrong source filename.
    """
    blocks: list[str] = []
    for doc in documents:
        page_blocks = [
            f'  <page number="{page.page_number}">\n{page.text}\n  </page>'
            for page in doc.pages
            if page.text
        ]
        blocks.append(
            f'<document filename="{doc.source_file}" page_count="{doc.page_count}">\n'
            + "\n".join(page_blocks)
            + "\n</document>"
        )
    return "\n\n".join(blocks)


def _strip_markdown_fences(raw_text: str) -> str:
    """Strip accidental ```json ... ``` fences if a provider includes them."""
    stripped = raw_text.strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*", "", stripped, flags=re.IGNORECASE)
        stripped = re.sub(r"\s*```$", "", stripped)
    return stripped.strip()


def collect_source_references(
    draft: ConsolidatedResumeDraft,
) -> list[IndexedSourceReference]:
    """Flatten every `SourceReference` in the draft into a searchable audit index."""
    indexed: list[IndexedSourceReference] = []

    def _add(claim_path: str, refs: list[SourceReference]) -> None:
        for ref in refs:
            indexed.append(
                IndexedSourceReference(
                    claim_path=claim_path,
                    source_file=ref.source_file,
                    page_number=ref.page_number,
                    excerpt=ref.excerpt,
                )
            )

    _add("profile", draft.profile.source_refs)
    for i, link in enumerate(draft.profile.links):
        _add(f"profile.links[{i}]", link.source_refs)

    for i, exp in enumerate(draft.experience):
        _add(f"experience[{i}]", exp.source_refs)
        for j, resp in enumerate(exp.responsibilities):
            _add(f"experience[{i}].responsibilities[{j}]", resp.source_refs)

    for i, proj in enumerate(draft.projects):
        _add(f"projects[{i}]", proj.source_refs)
        for j, hl in enumerate(proj.highlights):
            _add(f"projects[{i}].highlights[{j}]", hl.source_refs)

    for i, category in enumerate(draft.skills):
        for j, skill in enumerate(category.items):
            _add(f"skills[{i}].items[{j}]", skill.source_refs)

    for i, ach in enumerate(draft.achievements):
        _add(f"achievements[{i}]", ach.source_refs)

    for i, edu in enumerate(draft.education):
        _add(f"education[{i}]", edu.source_refs)

    for i, conflict in enumerate(draft.conflicts):
        for j, val in enumerate(conflict.values):
            indexed.append(
                IndexedSourceReference(
                    claim_path=f"conflicts[{i}].values[{j}]",
                    source_file=val.source_file,
                    page_number=val.page_number,
                    excerpt=val.excerpt,
                )
            )

    return indexed


def validate_draft_grounding(
    draft: ConsolidatedResumeDraft,
    documents: list[RawSourceDocument],
) -> tuple[list[str], list[str]]:
    """Verify every cited source file, page number, and excerpt against real PDFs.

    Returns:
        `(errors, warnings)`
        - `errors`: structural/attribution errors (unknown filename or out-of-range page).
          Any error aborts the build so we never overwrite a valid knowledge base.
        - `warnings`: softer grounding signals (e.g., an excerpt whose wording didn't
          match verbatim after whitespace normalization — flagged for manual review).
    """
    errors: list[str] = []
    warnings: list[str] = []

    docs_by_name = {doc.source_file: doc for doc in documents}
    page_text_lookup: dict[tuple[str, int], str] = {
        (doc.source_file, page.page_number): _normalize_whitespace(page.text)
        for doc in documents
        for page in doc.pages
    }

    indexed_refs = collect_source_references(draft)
    if not indexed_refs:
        errors.append(
            "Consolidated output contains zero source references; traceability check failed."
        )
        return errors, warnings

    unmatched_excerpt_count = 0
    for ref in indexed_refs:
        doc = docs_by_name.get(ref.source_file)
        if doc is None:
            errors.append(
                f"{ref.claim_path}: cites unknown source_file '{ref.source_file}' "
                f"(valid files: {sorted(docs_by_name.keys())})."
            )
            continue

        if ref.page_number > doc.page_count:
            errors.append(
                f"{ref.claim_path}: cites page {ref.page_number} of '{ref.source_file}', "
                f"which only has {doc.page_count} page(s)."
            )
            continue

        page_text = page_text_lookup.get((ref.source_file, ref.page_number), "")
        normalized_excerpt = _normalize_whitespace(ref.excerpt)
        if normalized_excerpt and normalized_excerpt not in page_text:
            unmatched_excerpt_count += 1
            warnings.append(
                f"Excerpt at {ref.claim_path} not found verbatim in "
                f"'{ref.source_file}' p.{ref.page_number}: \"{ref.excerpt[:80]}\""
            )

    if unmatched_excerpt_count:
        logger.warning(
            "Grounding check flagged %d excerpt(s) that did not match verbatim.",
            unmatched_excerpt_count,
        )

    return errors, warnings


def _write_json_file(path: Path, payload: Any) -> None:
    path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def _atomic_write_outputs(
    settings: Settings,
    kb: ConsolidatedResumeKB,
    markdown_content: str,
    report: BuildReport,
) -> None:
    """Write all output files to a temp staging folder and swap atomically.

    Safety guarantee:
    1. All three files are written and re-parsed inside `knowledge_base/.tmp_build_*`
       on the same filesystem as the target files.
    2. Before replacing the real files, any existing files are copied to temporary
       backup paths so we can roll back if an OS error interrupts the swap.
    3. `os.replace()` atomically replaces each target file path on Windows and POSIX.
    """
    settings.knowledge_base_dir.mkdir(parents=True, exist_ok=True)
    staging_dir = Path(
        tempfile.mkdtemp(prefix=".tmp_build_", dir=str(settings.knowledge_base_dir))
    )
    backup_dir: Path | None = None

    staged_targets = [
        (staging_dir / "consolidated_resume.json", settings.kb_json_path),
        (staging_dir / "consolidated_resume.md", settings.kb_markdown_path),
        (staging_dir / "build_report.json", settings.build_report_path),
    ]

    try:
        # Step 1: write all artifacts into the staging directory.
        _write_json_file(staging_dir / "consolidated_resume.json", kb.model_dump())
        (staging_dir / "consolidated_resume.md").write_text(
            markdown_content, encoding="utf-8"
        )
        _write_json_file(staging_dir / "build_report.json", report.model_dump())

        # Step 2: verify the staged JSON files reload cleanly under Pydantic v2.
        ConsolidatedResumeKB.model_validate_json(
            (staging_dir / "consolidated_resume.json").read_text(encoding="utf-8")
        )
        BuildReport.model_validate_json(
            (staging_dir / "build_report.json").read_text(encoding="utf-8")
        )
        if not (staging_dir / "consolidated_resume.md").read_text(encoding="utf-8").strip():
            raise RuntimeError("Generated consolidated_resume.md is empty.")

        # Step 3: back up existing files so we can roll back on partial failure.
        backup_dir = Path(
            tempfile.mkdtemp(prefix=".tmp_backup_", dir=str(settings.knowledge_base_dir))
        )
        backups: list[tuple[Path, Path]] = []
        for _, target in staged_targets:
            if target.exists():
                backup_path = backup_dir / target.name
                shutil.copy2(target, backup_path)
                backups.append((backup_path, target))

        # Step 4: atomically replace target files one by one, rolling back on error.
        replaced: list[Path] = []
        try:
            for staged_path, target_path in staged_targets:
                os.replace(staged_path, target_path)
                replaced.append(target_path)
        except Exception:
            for backup_path, target_path in backups:
                if target_path in replaced:
                    os.replace(backup_path, target_path)
            raise
    finally:
        shutil.rmtree(staging_dir, ignore_errors=True)
        if backup_dir is not None:
            shutil.rmtree(backup_dir, ignore_errors=True)


def _save_failed_report(settings: Settings, report: BuildReport) -> None:
    """Persist failure diagnostics without touching the last valid knowledge base."""
    try:
        settings.knowledge_base_dir.mkdir(parents=True, exist_ok=True)
        temp_fd, temp_name = tempfile.mkstemp(
            prefix=".tmp_failed_report_",
            suffix=".json",
            dir=str(settings.knowledge_base_dir),
        )
        os.close(temp_fd)
        temp_path = Path(temp_name)
        try:
            _write_json_file(temp_path, report.model_dump())
            os.replace(temp_path, settings.last_failed_report_path)
        finally:
            if temp_path.exists():
                temp_path.unlink(missing_ok=True)
    except Exception as exc:
        logger.warning("Could not write last_failed_build_report.json: %s", exc)


def _build_counts(kb: ConsolidatedResumeKB) -> BuildCounts:
    total_skills = sum(len(cat.items) for cat in kb.skills)
    return BuildCounts(
        experience_count=len(kb.experience),
        project_count=len(kb.projects),
        skill_count=total_skills,
        achievement_count=len(kb.achievements),
        education_count=len(kb.education),
        conflict_count=len(kb.conflicts),
        source_reference_count=len(kb.source_references),
    )


def build_knowledge_base(
    settings: Settings,
    *,
    dry_run: bool = False,
    llm_provider: LLMProvider | None = None,
) -> tuple[BuildReport, ExtractionResult]:
    """Run the end-to-end resume knowledge-base builder.

    Passing `llm_provider` explicitly is supported for unit tests so we can
    test consolidation, validation, and atomic swaps completely offline.
    """
    started_at = _utc_now_iso()
    logger.info("=== Stage 1/5: Discovering and extracting PDFs ===")
    extraction = extract_resumes(settings.resumes_dir)

    report = BuildReport(
        status="failed",
        started_at=started_at,
        completed_at=started_at,
        resumes_dir=str(settings.resumes_dir),
        output_dir=str(settings.knowledge_base_dir),
        llm_provider=None if dry_run else settings.llm_provider,
        llm_model=None if dry_run else settings.active_model,
        source_files=extraction.file_reports,
        extraction_errors=list(extraction.errors),
        warnings=list(extraction.warnings),
    )

    # Dry-run exits right after extraction so you can inspect text without LLM calls.
    if dry_run:
        logger.info("=== Dry-run complete: skipping LLM call and file writes ===")
        report.status = "dry_run"
        report.completed_at = _utc_now_iso()
        return report, extraction

    if not extraction.documents:
        report.error_message = (
            "No usable PDF text was extracted. Existing knowledge base was NOT modified."
        )
        report.completed_at = _utc_now_iso()
        logger.error(report.error_message)
        _save_failed_report(settings, report)
        return report, extraction

    # Stage 2: Load prompts and initialize LLM provider.
    logger.info("=== Stage 2/5: Loading prompts and initializing LLM provider ===")
    try:
        system_prompt = load_prompt_template(
            settings.prompts_dir, "consolidate_resumes_system.txt"
        )
        user_template = load_prompt_template(
            settings.prompts_dir, "consolidate_resumes_user.txt"
        )
        provider = llm_provider or create_llm_provider(settings)
        report.llm_provider = provider.provider_name
        report.llm_model = provider.model_name
    except (FileNotFoundError, LLMProviderError) as exc:
        report.error_message = f"Setup failed: {exc}"
        report.completed_at = _utc_now_iso()
        logger.error(report.error_message)
        _save_failed_report(settings, report)
        return report, extraction

    filenames = ", ".join(doc.source_file for doc in extraction.documents)
    documents_block = format_documents_for_prompt(extraction.documents)
    user_prompt = user_template.format(
        document_count=len(extraction.documents),
        filenames=filenames,
        documents_block=documents_block,
    )

    # Stage 3: Call LLM API for structured consolidation.
    logger.info(
        "=== Stage 3/5: Calling %s (%s) to consolidate %d PDF(s) ===",
        provider.provider_name,
        provider.model_name,
        len(extraction.documents),
    )
    try:
        raw_response = provider.generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=ConsolidatedResumeDraft,
        )
    except LLMProviderError as exc:
        report.error_message = (
            f"LLM API failed: {exc}. Existing knowledge base was NOT modified."
        )
        report.completed_at = _utc_now_iso()
        logger.error(report.error_message)
        _save_failed_report(settings, report)
        return report, extraction

    # Stage 4: Validate LLM output with Pydantic v2 + grounding checks.
    logger.info("=== Stage 4/5: Validating structured output & source traceability ===")
    cleaned_json = _strip_markdown_fences(raw_response)
    if cleaned_json != raw_response.strip():
        report.warnings.append(
            "LLM wrapped JSON response in markdown code fences; fences were stripped before validation."
        )

    try:
        draft = ConsolidatedResumeDraft.model_validate_json(cleaned_json)
    except ValidationError as exc:
        error_lines = [
            f"{'.'.join(str(p) for p in err['loc'])}: {err['msg']}"
            for err in exc.errors()
        ]
        report.validation_errors.extend(error_lines)
        report.error_message = (
            "LLM output failed Pydantic v2 validation. Existing knowledge base was NOT modified."
        )
        report.completed_at = _utc_now_iso()
        logger.error("%s Errors: %s", report.error_message, error_lines)
        _save_failed_report(settings, report)
        return report, extraction

    grounding_errors, grounding_warnings = validate_draft_grounding(
        draft, extraction.documents
    )
    report.warnings.extend(draft.warnings)
    report.warnings.extend(grounding_warnings)
    report.conflicts = list(draft.conflicts)

    if grounding_errors:
        report.validation_errors.extend(grounding_errors)
        report.error_message = (
            "Source reference validation failed. Existing knowledge base was NOT modified."
        )
        report.completed_at = _utc_now_iso()
        logger.error("%s Errors: %s", report.error_message, grounding_errors)
        _save_failed_report(settings, report)
        return report, extraction

    if draft.conflicts:
        logger.warning(
            "Detected %d factual conflict(s) across resumes — recorded for manual review.",
            len(draft.conflicts),
        )

    # Assemble final KB combining validated LLM draft + untouched PyMuPDF raw text.
    generated_at = _utc_now_iso()
    kb = ConsolidatedResumeKB(
        generated_at=generated_at,
        llm_provider=provider.provider_name,
        llm_model=provider.model_name,
        profile=draft.profile,
        experience=draft.experience,
        projects=draft.projects,
        skills=draft.skills,
        achievements=draft.achievements,
        education=draft.education,
        normalized_terms=draft.normalized_terms,
        conflicts=draft.conflicts,
        warnings=report.warnings,
        source_references=collect_source_references(draft),
        raw_sources=extraction.documents,
    )
    report.counts = _build_counts(kb)
    markdown_content = render_consolidated_markdown(kb)

    # Stage 5: Write to temp files and atomically swap into knowledge_base/.
    logger.info("=== Stage 5/5: Writing temporary outputs & atomically updating KB ===")
    report.status = "success"
    report.completed_at = _utc_now_iso()
    try:
        _atomic_write_outputs(settings, kb, markdown_content, report)
    except Exception as exc:
        report.status = "failed"
        report.error_message = (
            f"Failed to write knowledge base files atomically: {exc}. "
            "Existing knowledge base was preserved if present."
        )
        report.completed_at = _utc_now_iso()
        logger.error(report.error_message)
        _save_failed_report(settings, report)
        return report, extraction

    logger.info(
        "Knowledge base build succeeded! Saved JSON, Markdown, and build_report.json to %s",
        settings.knowledge_base_dir,
    )
    return report, extraction

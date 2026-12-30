"""CLI entry point for building the consolidated resume knowledge base.

Usage (from inside `backend/`):
    python -m scripts.build_knowledge_base
    python -m scripts.build_knowledge_base --dry-run
    python -m scripts.build_knowledge_base --dry-run --preview-chars 1500
"""

from __future__ import annotations

import argparse
import sys

from app.config import get_settings
from app.kb_builder import build_knowledge_base
from app.logging_utils import configure_logging
from app.pdf_extractor import ExtractionResult


def _print_dry_run_preview(extraction: ExtractionResult, preview_chars: int) -> None:
    """Print extracted PDF metadata and text snippets for easy manual inspection."""
    print("\n" + "=" * 72)
    print("DRY RUN — PDF Extraction Preview (LLM was NOT called)")
    print("=" * 72)

    for file_report in extraction.file_reports:
        print(
            f"\nFile: {file_report.source_file} | status={file_report.status} | "
            f"pages={file_report.page_count} | chars={file_report.total_chars}"
        )
        if file_report.error:
            print(f"  ERROR: {file_report.error}")
        for warning in file_report.warnings:
            print(f"  WARNING: {warning}")

    for doc in extraction.documents:
        print("\n" + "-" * 72)
        print(f"EXTRACTED TEXT: {doc.source_file} (sha256={doc.sha256[:12]}...)")
        print("-" * 72)
        text = doc.full_text
        if preview_chars > 0 and len(text) > preview_chars:
            print(text[:preview_chars])
            print(f"\n... [truncated {len(text) - preview_chars} chars; pass --preview-chars 0 for full text]")
        else:
            print(text)

    if extraction.errors:
        print("\nExtraction errors:")
        for err in extraction.errors:
            print(f"  - {err}")

    print("\n" + "=" * 72)
    print(
        f"Summary: {len(extraction.documents)} extracted, "
        f"{len(extraction.errors)} error(s), {len(extraction.warnings)} warning(s)."
    )
    print("=" * 72 + "\n")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build a single consolidated resume knowledge base from backend/resumes/*.pdf."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Extract and inspect PDF text without calling the LLM or modifying knowledge_base/.",
    )
    parser.add_argument(
        "--preview-chars",
        type=int,
        default=2000,
        help="Max characters to print per PDF in --dry-run mode (0 = print full text).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    settings = get_settings()
    configure_logging(settings.log_level)

    report, extraction = build_knowledge_base(settings, dry_run=args.dry_run)

    if args.dry_run:
        _print_dry_run_preview(extraction, preview_chars=args.preview_chars)
        return 0 if extraction.documents else 1

    if report.status != "success":
        print(f"\nBUILD FAILED: {report.error_message}")
        if report.extraction_errors:
            print("Extraction errors:")
            for err in report.extraction_errors:
                print(f"  - {err}")
        if report.validation_errors:
            print("Validation errors:")
            for err in report.validation_errors:
                print(f"  - {err}")
        print(f"Failure details saved to: {settings.last_failed_report_path}")
        return 1

    counts = report.counts
    print("\nBUILD SUCCEEDED")
    print(f"  JSON:       {settings.kb_json_path}")
    print(f"  Markdown:   {settings.kb_markdown_path}")
    print(f"  Report:     {settings.build_report_path}")
    print(
        f"  Summary:    {counts.experience_count} experience, "
        f"{counts.project_count} projects, {counts.skill_count} skills, "
        f"{counts.achievement_count} achievements, {counts.education_count} education, "
        f"{counts.conflict_count} conflict(s), {counts.source_reference_count} citation(s)"
    )
    if report.conflicts:
        print(
            "\nNOTE: Conflicts were detected across your resumes. Review the "
            "'Conflicts Flagged for Manual Review' section in consolidated_resume.md "
            "or build_report.json."
        )
    if report.warnings:
        print(f"\nWarnings ({len(report.warnings)}): see build_report.json for full details.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

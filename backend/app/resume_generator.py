"""Role-specific tailored resume generator backed by `master_profile.md` + ReportLab.

How it stays truthful:
1. Reads the single source of truth (`ProfileLoader`).
2. Asks the LLM to **select, reorder, and tighten** existing facts for the target
   role or JD — strictly returning Pydantic-validated `TailoredResume` JSON.
3. Renders the PDF deterministically with pure-Python ReportLab.
4. Stores the last 25 generated PDFs in a lightweight in-memory LRU cache so
   the frontend can both preview the JSON and download the exact PDF bytes.
"""

from __future__ import annotations

import logging
import re
import uuid
from collections import OrderedDict

from pydantic import ValidationError

from app.config import Settings
from app.kb_builder import _strip_markdown_fences, load_prompt_template
from app.llm import LLMProvider, LLMProviderError, create_llm_provider
from app.pdf_renderer import render_tailored_resume_pdf
from app.profile_loader import ProfileLoader
from app.schemas import GenerateResumeResponse, TailoredResume

logger = logging.getLogger(__name__)

MAX_CACHED_PDFS = 25


def _slugify_role(role: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", role.strip()).strip("_").lower()
    return slug[:40] or "tailored"


class ResumeGeneratorService:
    """Generates tailored resumes and downloadable ReportLab PDFs."""

    def __init__(
        self,
        settings: Settings,
        *,
        profile_loader: ProfileLoader | None = None,
        llm_provider: LLMProvider | None = None,
    ) -> None:
        self._settings = settings
        self._profile_loader = profile_loader or ProfileLoader(settings)
        self._llm_provider = llm_provider
        # Simple bounded in-memory cache: `{resume_id: (filename, pdf_bytes)}`.
        self._pdf_cache: OrderedDict[str, tuple[str, bytes]] = OrderedDict()

    def _get_provider(self) -> LLMProvider:
        if self._llm_provider is None:
            self._llm_provider = create_llm_provider(self._settings)
        return self._llm_provider

    def get_cached_pdf(self, resume_id: str) -> tuple[str, bytes] | None:
        item = self._pdf_cache.get(resume_id)
        if item is not None:
            self._pdf_cache.move_to_end(resume_id)
        return item

    def _store_pdf(self, resume_id: str, filename: str, pdf_bytes: bytes) -> None:
        self._pdf_cache[resume_id] = (filename, pdf_bytes)
        self._pdf_cache.move_to_end(resume_id)
        while len(self._pdf_cache) > MAX_CACHED_PDFS:
            self._pdf_cache.popitem(last=False)

    def generate(
        self,
        *,
        target_role: str,
        job_description: str | None = None,
    ) -> GenerateResumeResponse:
        loaded = self._profile_loader.load()
        system_prompt = load_prompt_template(
            self._settings.prompts_dir, "tailor_resume_system.txt"
        )
        user_template = load_prompt_template(
            self._settings.prompts_dir, "tailor_resume_user.txt"
        )

        jd_block = (
            f"<job_description>\n{job_description.strip()[:25000]}\n</job_description>"
            if job_description and job_description.strip()
            else "No specific job description provided; tailor strictly for the target role."
        )

        user_prompt = user_template.format(
            target_role=target_role.strip(),
            job_description_block=jd_block,
            master_profile=loaded.context_text,
        )

        provider = self._get_provider()
        raw_output = provider.generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=TailoredResume,
        )

        try:
            tailored = TailoredResume.model_validate_json(
                _strip_markdown_fences(raw_output)
            )
        except ValidationError as exc:
            logger.error("Tailored resume failed Pydantic validation: %s", exc)
            raise LLMProviderError(
                "The model returned an invalid resume structure. Please try again."
            ) from exc

        pdf_bytes = render_tailored_resume_pdf(tailored)
        resume_id = uuid.uuid4().hex[:12]
        name_slug = _slugify_role(tailored.full_name)
        role_slug = _slugify_role(target_role)
        filename = f"{name_slug}_{role_slug}_resume.pdf"
        self._store_pdf(resume_id, filename, pdf_bytes)

        logger.info(
            "Generated tailored PDF '%s' (%d bytes) for role '%s'.",
            filename,
            len(pdf_bytes),
            target_role,
        )

        return GenerateResumeResponse(
            resume_id=resume_id,
            filename=filename,
            download_url=f"/api/v1/resume/download/{resume_id}",
            target_role=target_role.strip(),
            tailored_resume=tailored,
            source_mode=loaded.source_mode,
        )

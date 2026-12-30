"""Job Description Analyzer service backed by the consolidated knowledge base.

Supports three input channels used by the Next.js frontend:
- Raw pasted text (`POST /api/v1/analyze/text`)
- Public job posting URL (`POST /api/v1/analyze/url`)
- Uploaded PDF (`POST /api/v1/analyze/pdf`)

Key grounding principle:
- By default (`include_resume_comparison=False`), only the consolidated
  knowledge base is sent to the LLM.
- Only when the recruiter explicitly opts into `include_resume_comparison=True`
  are the untouched `raw_sources` included so the analyzer can compare fit
  across the original Frontend, Backend, and Full Stack PDFs.
"""

from __future__ import annotations

import ipaddress
import logging
import re
import socket
import uuid
from collections import OrderedDict
from html.parser import HTMLParser
from urllib.parse import urlparse

import httpx
import pymupdf
from pydantic import ValidationError

from app.config import Settings
from app.kb_builder import _strip_markdown_fences, load_prompt_template
from app.kb_loader import KnowledgeBaseLoader
from app.llm import LLMProvider, LLMProviderError, create_llm_provider
from app.profile_loader import ProfileLoader
from app.schemas import JobAnalysisResult, RawSourceDocument

logger = logging.getLogger(__name__)

MAX_JD_PDF_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_JD_CHARS = 30_000
URL_FETCH_TIMEOUT_SECONDS = 20.0


class JobInputError(ValueError):
    """Raised when a supplied job URL, PDF, or text cannot be read or validated."""


class _HTMLTextExtractor(HTMLParser):
    """Tiny stdlib HTML-to-text extractor that ignores scripts/styles/navigation."""

    _SKIP_TAGS = {"script", "style", "noscript", "svg", "iframe"}

    def __init__(self) -> None:
        super().__init__()
        self._skip_depth = 0
        self._in_title = False
        self.title_parts: list[str] = []
        self.text_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        lower = tag.lower()
        if lower in self._SKIP_TAGS:
            self._skip_depth += 1
        if lower == "title":
            self._in_title = True

    def handle_endtag(self, tag: str) -> None:
        lower = tag.lower()
        if lower in self._SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
        if lower == "title":
            self._in_title = False
        if lower in {"p", "div", "li", "br", "h1", "h2", "h3", "h4", "tr", "section"}:
            self.text_parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        cleaned = data.strip()
        if not cleaned:
            return
        if self._in_title:
            self.title_parts.append(cleaned)
        self.text_parts.append(cleaned + " ")

    def get_title(self) -> str | None:
        title = " ".join(self.title_parts).strip()
        return title[:160] if title else None

    def get_text(self) -> str:
        raw = "".join(self.text_parts)
        raw = re.sub(r"[ \t]+", " ", raw)
        raw = re.sub(r"\n{3,}", "\n\n", raw)
        return raw.strip()


def _validate_public_url(url: str) -> None:
    """Allow only public http/https URLs (blocks file://, localhost, private IPs)."""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise JobInputError("Please provide a valid public http:// or https:// URL.")

    hostname = parsed.hostname.lower()
    if hostname in {"localhost", "127.0.0.1", "::1"} or hostname.endswith(".local"):
        raise JobInputError("Private or localhost URLs cannot be fetched.")

    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise JobInputError(f"Could not resolve hostname '{hostname}'.") from exc

    for info in infos:
        ip_str = info[4][0]
        try:
            ip = ipaddress.ip_address(ip_str)
        except ValueError:
            continue
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
        ):
            raise JobInputError("Private or internal network URLs cannot be fetched.")


def extract_text_from_url(url: str) -> tuple[str, str | None]:
    """Fetch a public job posting URL and extract readable text + page title."""
    cleaned_url = url.strip()
    _validate_public_url(cleaned_url)

    try:
        with httpx.Client(
            timeout=URL_FETCH_TIMEOUT_SECONDS,
            follow_redirects=True,
            headers={"User-Agent": "PortfolioJDAnalyzer/1.0"},
        ) as client:
            response = client.get(cleaned_url)
    except httpx.HTTPError as exc:
        raise JobInputError(f"Failed to fetch job URL: {exc}") from exc

    if response.status_code >= 400:
        raise JobInputError(
            f"Job posting URL returned HTTP {response.status_code}. "
            "Try pasting the job description text instead."
        )

    content_type = response.headers.get("content-type", "").lower()
    if "application/pdf" in content_type:
        text = extract_text_from_pdf_bytes(response.content, filename=cleaned_url)
        return text, None

    parser = _HTMLTextExtractor()
    parser.feed(response.text)
    extracted = parser.get_text()
    title = parser.get_title()

    if len(extracted) < 40:
        raise JobInputError(
            "Could not extract enough job description text from that URL "
            "(the page may require JavaScript or block bots). Please paste the text directly."
        )

    return extracted[:MAX_JD_CHARS], title


def extract_text_from_pdf_bytes(data: bytes, *, filename: str = "job.pdf") -> str:
    """Extract readable text from an uploaded job-description PDF using PyMuPDF."""
    if not data:
        raise JobInputError("The uploaded PDF file is empty.")
    if len(data) > MAX_JD_PDF_BYTES:
        raise JobInputError("PDF exceeds the 10 MB upload limit.")

    try:
        with pymupdf.open(stream=data, filetype="pdf") as doc:
            if doc.needs_pass:
                raise JobInputError(
                    f"PDF '{filename}' is password-protected and cannot be read."
                )
            pages = [(page.get_text("text", sort=True) or "").strip() for page in doc]
    except JobInputError:
        raise
    except Exception as exc:
        raise JobInputError(f"Could not parse PDF '{filename}': {exc}") from exc

    combined = "\n\n".join(p for p in pages if p).strip()
    if len(combined) < 20:
        raise JobInputError(
            f"PDF '{filename}' did not contain enough selectable text "
            "(it may be scanned or blank)."
        )
    return combined[:MAX_JD_CHARS]


def _format_comparison_block(
    raw_sources: list[RawSourceDocument],
    include_comparison: bool,
) -> str:
    if not include_comparison or not raw_sources:
        return (
            "No original resumes provided for comparison. "
            "Set `resume_comparisons` to an empty list `[]`."
        )

    blocks = [
        f'<original_resume filename="{doc.source_file}">\n{doc.full_text}\n</original_resume>'
        for doc in raw_sources
    ]
    return (
        "Also compare the job description against each original resume version below "
        "and populate `resume_comparisons` (one entry per resume):\n\n"
        "<original_resumes>\n"
        + "\n\n".join(blocks)
        + "\n</original_resumes>"
    )


class JobDescriptionAnalyzer:
    """Compares a job description strictly against the unified profile / KB."""

    def __init__(
        self,
        settings: Settings,
        *,
        kb_loader: KnowledgeBaseLoader | None = None,
        profile_loader: ProfileLoader | None = None,
        llm_provider: LLMProvider | None = None,
    ) -> None:
        self._settings = settings
        self._kb_loader = kb_loader
        self._profile_loader = profile_loader or (
            None if kb_loader is not None else ProfileLoader(settings)
        )
        self._llm_provider = llm_provider
        # Bounded in-memory cache so URL/PDF JDs can immediately feed PDF generation.
        self._jd_cache: OrderedDict[str, str] = OrderedDict()

    def _get_provider(self) -> LLMProvider:
        if self._llm_provider is None:
            self._llm_provider = create_llm_provider(self._settings)
        return self._llm_provider

    def get_cached_jd(self, analysis_id: str) -> str | None:
        text = self._jd_cache.get(analysis_id)
        if text is not None:
            self._jd_cache.move_to_end(analysis_id)
        return text

    def _store_jd(self, analysis_id: str, text: str) -> None:
        self._jd_cache[analysis_id] = text
        self._jd_cache.move_to_end(analysis_id)
        while len(self._jd_cache) > 25:
            self._jd_cache.popitem(last=False)

    def _load_source(self) -> tuple[str, list[RawSourceDocument]]:
        if self._profile_loader is not None:
            loaded = self._profile_loader.load()
            return loaded.context_text, loaded.raw_sources
        loaded_kb = (self._kb_loader or KnowledgeBaseLoader(self._settings)).load()
        return loaded_kb.context_text, loaded_kb.kb.raw_sources

    def analyze_text(
        self,
        job_description: str,
        *,
        include_resume_comparison: bool = False,
        source_title: str | None = None,
    ) -> JobAnalysisResult:
        cleaned_jd = job_description.strip()
        if len(cleaned_jd) < 20:
            raise JobInputError(
                "Please provide a job description with at least 20 characters."
            )
        cleaned_jd = cleaned_jd[:MAX_JD_CHARS]

        context_text, raw_sources = self._load_source()
        system_prompt = load_prompt_template(
            self._settings.prompts_dir, "analyze_jd_system.txt"
        )
        user_template = load_prompt_template(
            self._settings.prompts_dir, "analyze_jd_user.txt"
        )
        comparison_block = _format_comparison_block(
            raw_sources, include_resume_comparison
        )
        user_prompt = user_template.format(
            job_description=cleaned_jd,
            knowledge_base=context_text,
            comparison_block=comparison_block,
        )

        provider = self._get_provider()
        raw_output = provider.generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=JobAnalysisResult,
        )
        cleaned_json = _strip_markdown_fences(raw_output)

        try:
            result = JobAnalysisResult.model_validate_json(cleaned_json)
        except ValidationError as exc:
            logger.error("Job analysis failed Pydantic validation: %s", exc)
            raise LLMProviderError(
                "The analysis model returned an invalid structured response. Please try again."
            ) from exc

        analysis_id = uuid.uuid4().hex[:12]
        self._store_jd(analysis_id, cleaned_jd)
        threshold = self._settings.auto_resume_threshold
        suggested_role = (
            result.suggested_role_title
            or result.source_title
            or source_title
            or "Target Software Engineering Role"
        )

        updates: dict = {
            "analysis_id": analysis_id,
            "auto_resume_threshold": threshold,
            "auto_generate_eligible": result.overall_match_score >= threshold,
            "suggested_role_title": suggested_role,
        }
        if source_title and not result.source_title:
            updates["source_title"] = source_title
        if not include_resume_comparison:
            updates["resume_comparisons"] = []

        return result.model_copy(update=updates)

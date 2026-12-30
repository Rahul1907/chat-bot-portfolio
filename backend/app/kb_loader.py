"""Loads the generated consolidated knowledge base for the chatbot API.

Auto-reload behavior:
We compare file modification times (`mtime_ns`) on each load so that if you
re-run `python -m scripts.build_knowledge_base` while FastAPI is running, the
chat API seamlessly picks up the newly validated knowledge base on the next
request without needing a server restart.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

from pydantic import ValidationError

from app.config import Settings
from app.markdown_renderer import render_consolidated_markdown
from app.schemas import ConsolidatedResumeKB

logger = logging.getLogger(__name__)


class KnowledgeBaseNotReadyError(RuntimeError):
    """Raised when the consolidated knowledge base has not been built or is invalid."""


@dataclass(frozen=True)
class LoadedKnowledgeBase:
    """Validated consolidated knowledge base paired with its rendered context."""

    kb: ConsolidatedResumeKB
    context_text: str
    source_files: list[str]
    mtime_ns: int


class KnowledgeBaseLoader:
    """Thread-safe-enough local loader with mtime-based reload for single-process FastAPI."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._cached: LoadedKnowledgeBase | None = None

    def load(self) -> LoadedKnowledgeBase:
        """Return the validated consolidated knowledge base, reloading if updated."""
        json_path = self._settings.kb_json_path
        if not json_path.is_file():
            raise KnowledgeBaseNotReadyError(
                f"Consolidated knowledge base not found at {json_path}. "
                "Place your PDFs in backend/resumes/ and run: "
                "python -m scripts.build_knowledge_base"
            )

        stat = json_path.stat()
        if self._cached is not None and self._cached.mtime_ns == stat.st_mtime_ns:
            return self._cached

        try:
            raw_json = json_path.read_text(encoding="utf-8")
            kb = ConsolidatedResumeKB.model_validate_json(raw_json)
        except (OSError, ValidationError) as exc:
            raise KnowledgeBaseNotReadyError(
                f"Failed to load consolidated knowledge base from {json_path}: {exc}"
            ) from exc

        # Use consolidated_resume.md when available; otherwise render deterministically
        # from the validated JSON so the chatbot always receives grounded text.
        md_path = self._settings.kb_markdown_path
        if md_path.is_file():
            context_text = md_path.read_text(encoding="utf-8").strip()
        else:
            context_text = render_consolidated_markdown(kb).strip()

        source_files = [doc.source_file for doc in kb.raw_sources]
        loaded = LoadedKnowledgeBase(
            kb=kb,
            context_text=context_text,
            source_files=source_files,
            mtime_ns=stat.st_mtime_ns,
        )
        self._cached = loaded
        logger.info(
            "Loaded consolidated knowledge base generated at %s (%d source PDF(s)).",
            kb.generated_at,
            len(source_files),
        )
        return loaded

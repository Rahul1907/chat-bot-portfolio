"""Grounded portfolio chatbot service backed by the single source of truth.

Reads `backend/data/master_profile.md` via `ProfileLoader` (falling back
seamlessly to legacy `consolidated_resume.json` when absent). Injects the
unified profile into the system prompt so visitors always chat with ONE
assistant — zero resume selector!
"""

from __future__ import annotations

import json
import logging
import re
from collections.abc import Iterator

from pydantic import ValidationError

from app.config import Settings
from app.kb_builder import _strip_markdown_fences, load_prompt_template
from app.kb_loader import KnowledgeBaseLoader
from app.llm import LLMProvider, LLMProviderError, create_llm_provider
from app.profile_loader import ProfileLoader
from app.schemas import (
    ChatRequest,
    ChatResponse,
    V1ChatRequest,
    V1ChatResponse,
    V1ChatSource,
    V1ChatStructuredDraft,
)

logger = logging.getLogger(__name__)

_ROLE_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bmern\b", re.IGNORECASE), "MERN Stack Developer"),
    (re.compile(r"\bfront[\s-]?end\b", re.IGNORECASE), "Senior Frontend Engineer"),
    (re.compile(r"\bback[\s-]?end\b", re.IGNORECASE), "Senior Backend Engineer"),
    (re.compile(r"\bfull[\s-]?stack\b", re.IGNORECASE), "Senior Full Stack Software Engineer"),
    (re.compile(r"\bnode\.?js\b", re.IGNORECASE), "Senior Backend Engineer (Node.js)"),
    (re.compile(r"\breact|next\.?js\b", re.IGNORECASE), "Senior Frontend Engineer (React / Next.js)"),
]


def detect_resume_role_request(message: str) -> str | None:
    """Lightweight detector for explicit role-specific resume download requests."""
    lower = message.lower()
    if not re.search(r"\b(resume|cv)\b", lower):
        return None
    if not re.search(
        r"\b(give|send|get|download|generate|build|create|need|want|make|tailor|pdf|share|for)\b",
        lower,
    ):
        return None
    for pattern, role in _ROLE_PATTERNS:
        if pattern.search(lower):
            return role
    return "Senior Full Stack Software Engineer"


class PortfolioChatService:
    """Answers visitor questions strictly from the unified master profile / KB."""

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

    def _get_provider(self) -> LLMProvider:
        if self._llm_provider is None:
            self._llm_provider = create_llm_provider(self._settings)
        return self._llm_provider

    def get_kb_loader(self) -> KnowledgeBaseLoader:
        if self._kb_loader is None:
            self._kb_loader = KnowledgeBaseLoader(self._settings)
        return self._kb_loader

    def get_profile_loader(self) -> ProfileLoader:
        if self._profile_loader is None:
            self._profile_loader = ProfileLoader(self._settings)
        return self._profile_loader

    def _load_context(self) -> tuple[str, list[str], str]:
        """Return `(context_text, source_files, generated_at)`."""
        if self._profile_loader is not None:
            loaded = self._profile_loader.load()
            return loaded.context_text, loaded.source_files, loaded.generated_at

        loaded_kb = self.get_kb_loader().load()
        return loaded_kb.context_text, loaded_kb.source_files, loaded_kb.kb.generated_at

    def answer(self, request: ChatRequest) -> ChatResponse:
        """Answer a visitor question using ONLY the master profile / KB."""
        context_text, source_files, generated_at = self._load_context()
        prompt_template = load_prompt_template(
            self._settings.prompts_dir, "chat_system.txt"
        )
        system_prompt = prompt_template.format(knowledge_base=context_text)

        provider = self._get_provider()
        reply = provider.generate_chat(
            system_prompt=system_prompt,
            history=request.history,
            user_message=request.message,
        )

        return ChatResponse(
            reply=reply,
            knowledge_base_generated_at=generated_at,
            sources_used=source_files,
        )

    def answer_v1(self, request: V1ChatRequest) -> V1ChatResponse:
        """Answer for `/api/v1/chat/message` with evidence, sources & role-resume intent."""
        context_text, source_files, generated_at = self._load_context()
        valid_files = set(source_files)
        provider = self._get_provider()

        history_lines = []
        if request.conversation_history:
            history_lines.append("Conversation history:")
            for turn in request.conversation_history:
                speaker = "Visitor" if turn.role == "user" else "Assistant"
                history_lines.append(f"{speaker}: {turn.content}")
            history_lines.append("")
        history_lines.append(f"Visitor: {request.message}")
        user_prompt = "\n".join(history_lines)

        try:
            prompt_template = load_prompt_template(
                self._settings.prompts_dir, "chat_structured_system.txt"
            )
            system_prompt = prompt_template.format(knowledge_base=context_text)
            raw_json = provider.generate_structured(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                response_model=V1ChatStructuredDraft,
            )
            draft = V1ChatStructuredDraft.model_validate_json(
                _strip_markdown_fences(raw_json)
            )
            verified_sources: list[V1ChatSource] = [
                src for src in draft.sources if src.source_file in valid_files
            ]
            role_req = (
                draft.resume_role_request.strip()
                if draft.resume_role_request and draft.resume_role_request.strip()
                else None
            )
            return V1ChatResponse(
                reply=draft.reply.strip(),
                evidence=[item.strip() for item in draft.evidence if item.strip()],
                sources=verified_sources,
                sources_used=source_files,
                knowledge_base_generated_at=generated_at,
                resume_role_request=role_req,
            )
        except (FileNotFoundError, ValidationError, LLMProviderError) as exc:
            logger.warning(
                "Structured chat failed (%s); falling back to standard grounded reply.",
                exc,
            )
            fallback = self.answer(
                ChatRequest(
                    message=request.message,
                    history=request.conversation_history,
                )
            )
            return V1ChatResponse(
                reply=fallback.reply,
                evidence=[],
                sources=[],
                sources_used=fallback.sources_used,
                knowledge_base_generated_at=fallback.knowledge_base_generated_at,
                resume_role_request=detect_resume_role_request(request.message),
            )

    def stream_v1_sse(self, request: V1ChatRequest) -> Iterator[str]:
        """Yield Server-Sent Events (`data: {...}\\n\\n`) with live LLM tokens."""
        context_text, source_files, generated_at = self._load_context()
        prompt_template = load_prompt_template(
            self._settings.prompts_dir, "chat_system.txt"
        )
        system_prompt = prompt_template.format(knowledge_base=context_text)
        role_request = detect_resume_role_request(request.message)

        provider = self._get_provider()
        emitted_any = False

        try:
            for chunk in provider.stream_chat(
                system_prompt=system_prompt,
                history=request.conversation_history,
                user_message=request.message,
            ):
                if not chunk:
                    continue
                emitted_any = True
                event = {"type": "token", "text": chunk}
                yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
        except LLMProviderError as exc:
            logger.error("LLM streaming error: %s", exc)
            err_event = {
                "type": "error",
                "message": "The chat model is temporarily unavailable. Please try again shortly.",
            }
            yield f"data: {json.dumps(err_event)}\n\n"
            return

        if not emitted_any:
            err_event = {
                "type": "error",
                "message": "The model returned an empty response. Please try again.",
            }
            yield f"data: {json.dumps(err_event)}\n\n"
            return

        done_event = {
            "type": "done",
            "sources_used": source_files,
            "knowledge_base_generated_at": generated_at,
            "resume_role_request": role_request,
        }
        yield f"data: {json.dumps(done_event, ensure_ascii=False)}\n\n"

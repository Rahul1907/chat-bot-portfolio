"""Grounded portfolio chatbot service backed by the single source of truth.

Reads `backend/data/master_profile.md` via `ProfileLoader` (falling back
seamlessly to legacy `consolidated_resume.json` when absent). Injects the
unified profile into the system prompt so visitors always chat with ONE
assistant — zero resume selector!
"""

from __future__ import annotations

import logging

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
                resume_role_request=None,
            )

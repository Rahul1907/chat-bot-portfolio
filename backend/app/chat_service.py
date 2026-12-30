"""Grounded portfolio chatbot service backed ONLY by the consolidated knowledge base.

LLM concept — Grounded Context Injection (Simple Single-Doc RAG):
Because one person's consolidated resume fits easily inside modern LLM context
windows, we don't need a vector database (PostgreSQL/pgvector, Redis, etc.) for
a personal portfolio project. Injecting the entire validated
`consolidated_resume.md` into the system prompt gives the model complete view
over all three resumes at once, with zero retrieval misses and zero resume
selector!
"""

from __future__ import annotations

import logging

from pydantic import ValidationError

from app.config import Settings
from app.kb_builder import _strip_markdown_fences, load_prompt_template
from app.kb_loader import KnowledgeBaseLoader
from app.llm import LLMProvider, LLMProviderError, create_llm_provider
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
    """Answers visitor questions strictly from the consolidated resume KB."""

    def __init__(
        self,
        settings: Settings,
        *,
        kb_loader: KnowledgeBaseLoader | None = None,
        llm_provider: LLMProvider | None = None,
    ) -> None:
        self._settings = settings
        self._kb_loader = kb_loader or KnowledgeBaseLoader(settings)
        self._llm_provider = llm_provider

    def _get_provider(self) -> LLMProvider:
        # Lazily create the provider so `/health` and `/api/knowledge-base/status`
        # still work even before the user configures an API key.
        if self._llm_provider is None:
            self._llm_provider = create_llm_provider(self._settings)
        return self._llm_provider

    def get_kb_loader(self) -> KnowledgeBaseLoader:
        return self._kb_loader

    def answer(self, request: ChatRequest) -> ChatResponse:
        """Answer a visitor question using ONLY the consolidated knowledge base."""
        loaded = self._kb_loader.load()
        prompt_template = load_prompt_template(
            self._settings.prompts_dir, "chat_system.txt"
        )
        system_prompt = prompt_template.format(knowledge_base=loaded.context_text)

        provider = self._get_provider()
        reply = provider.generate_chat(
            system_prompt=system_prompt,
            history=request.history,
            user_message=request.message,
        )

        return ChatResponse(
            reply=reply,
            knowledge_base_generated_at=loaded.kb.generated_at,
            sources_used=loaded.source_files,
        )

    def answer_v1(self, request: V1ChatRequest) -> V1ChatResponse:
        """Answer for `/api/v1/chat/message`, returning grounded evidence & sources.

        Tries structured JSON output first so the frontend can display verified
        evidence bullets and source citations. If a model returns invalid JSON,
        falls back cleanly to standard grounded chat so visitors still get an answer.
        """
        loaded = self._kb_loader.load()
        valid_files = set(loaded.source_files)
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
            system_prompt = prompt_template.format(knowledge_base=loaded.context_text)
            raw_json = provider.generate_structured(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                response_model=V1ChatStructuredDraft,
            )
            draft = V1ChatStructuredDraft.model_validate_json(
                _strip_markdown_fences(raw_json)
            )
            # Only keep citations referencing real source PDFs from the consolidated KB.
            verified_sources: list[V1ChatSource] = [
                src for src in draft.sources if src.source_file in valid_files
            ]
            return V1ChatResponse(
                reply=draft.reply.strip(),
                evidence=[item.strip() for item in draft.evidence if item.strip()],
                sources=verified_sources,
                sources_used=loaded.source_files,
                knowledge_base_generated_at=loaded.kb.generated_at,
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
            )

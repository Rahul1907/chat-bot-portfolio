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

from app.config import Settings
from app.kb_builder import load_prompt_template
from app.kb_loader import KnowledgeBaseLoader
from app.llm import LLMProvider, create_llm_provider
from app.schemas import ChatRequest, ChatResponse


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

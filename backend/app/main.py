"""FastAPI application serving the consolidated-KB portfolio chatbot.

Design notes:
- No resume selector is exposed anywhere in the API.
- Visitors always query the single consolidated knowledge base generated from
  all resumes in `backend/resumes/`.
- Personal learning project scope: no auth, multi-tenancy, billing, Postgres, or Redis.
"""

from __future__ import annotations

import logging

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from app.chat_service import PortfolioChatService
from app.config import Settings, get_settings
from app.kb_loader import KnowledgeBaseNotReadyError
from app.llm import LLMProviderError
from app.logging_utils import configure_logging
from app.schemas import ChatRequest, ChatResponse, KnowledgeBaseStatusResponse

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None,
    chat_service: PortfolioChatService | None = None,
) -> FastAPI:
    """App factory (handy for clean dependency injection in pytest)."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    app = FastAPI(
        title="Portfolio Chatbot API",
        version="1.0.0",
        description=(
            "Answers portfolio visitor questions using ONLY the single "
            "consolidated resume knowledge base."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.state.settings = cfg
    app.state.chat_service = chat_service or PortfolioChatService(cfg)

    def get_chat_service(request: Request) -> PortfolioChatService:
        return request.app.state.chat_service

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/knowledge-base/status", response_model=KnowledgeBaseStatusResponse)
    def knowledge_base_status(
        service: PortfolioChatService = Depends(get_chat_service),
    ) -> KnowledgeBaseStatusResponse:
        try:
            loaded = service.get_kb_loader().load()
        except KnowledgeBaseNotReadyError as exc:
            return KnowledgeBaseStatusResponse(loaded=False, error=str(exc))

        return KnowledgeBaseStatusResponse(
            loaded=True,
            generated_at=loaded.kb.generated_at,
            source_files=loaded.source_files,
            conflict_count=len(loaded.kb.conflicts),
        )

    @app.post("/api/chat", response_model=ChatResponse)
    def chat(
        payload: ChatRequest,
        service: PortfolioChatService = Depends(get_chat_service),
    ) -> ChatResponse:
        try:
            return service.answer(payload)
        except KnowledgeBaseNotReadyError as exc:
            logger.warning("Chat requested before knowledge base is ready: %s", exc)
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during chat: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="The chat model is temporarily unavailable. Please try again shortly.",
            ) from exc
        except FileNotFoundError as exc:
            logger.error("Missing prompt file: %s", exc)
            raise HTTPException(
                status_code=500,
                detail="Server chat prompt configuration is missing.",
            ) from exc

    return app


app = create_app()

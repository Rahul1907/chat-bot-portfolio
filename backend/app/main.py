"""FastAPI application serving the consolidated-KB portfolio chatbot & JD analyzer.

Design notes:
- No resume selector is exposed anywhere in the chat API.
- Visitors always query the single consolidated knowledge base generated from
  all resumes in `backend/resumes/`.
- Optional comparison against original resume PDFs is ONLY available on the
  `/api/v1/analyze/*` endpoints when `include_resume_comparison=true`.
- Personal learning project scope: no auth, multi-tenancy, billing, Postgres, or Redis.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.chat_service import PortfolioChatService
from app.config import Settings, get_settings
from app.jd_analyzer import (
    MAX_JD_PDF_BYTES,
    JobDescriptionAnalyzer,
    JobInputError,
    extract_text_from_pdf_bytes,
    extract_text_from_url,
)
from app.kb_loader import KnowledgeBaseNotReadyError
from app.llm import LLMProviderError
from app.logging_utils import configure_logging
from app.schemas import (
    AnalyzeTextRequest,
    AnalyzeUrlRequest,
    ChatRequest,
    ChatResponse,
    JobAnalysisResult,
    KnowledgeBaseStatusResponse,
    V1ChatRequest,
    V1ChatResponse,
    V1HealthResponse,
)

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None,
    chat_service: PortfolioChatService | None = None,
    jd_analyzer: JobDescriptionAnalyzer | None = None,
) -> FastAPI:
    """App factory (handy for clean dependency injection in pytest)."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    app = FastAPI(
        title="Portfolio Chatbot API",
        version="1.1.0",
        description=(
            "Answers portfolio visitor questions using ONLY the single "
            "consolidated resume knowledge base, and analyzes job descriptions "
            "for recruiters."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    service = chat_service or PortfolioChatService(cfg)
    analyzer = jd_analyzer or JobDescriptionAnalyzer(
        cfg, kb_loader=service.get_kb_loader()
    )
    app.state.settings = cfg
    app.state.chat_service = service
    app.state.jd_analyzer = analyzer

    def get_chat_service(request: Request) -> PortfolioChatService:
        return request.app.state.chat_service

    def get_jd_analyzer(request: Request) -> JobDescriptionAnalyzer:
        return request.app.state.jd_analyzer

    # ------------------------------------------------------------------
    # Existing core endpoints (kept for backward compatibility)
    # ------------------------------------------------------------------

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/knowledge-base/status", response_model=KnowledgeBaseStatusResponse)
    def knowledge_base_status(
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> KnowledgeBaseStatusResponse:
        try:
            loaded = chat_svc.get_kb_loader().load()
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
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> ChatResponse:
        try:
            return chat_svc.answer(payload)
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

    # ------------------------------------------------------------------
    # Versioned `/api/v1/*` endpoints (connected to Next.js frontend)
    # ------------------------------------------------------------------

    @app.get("/api/v1/health", response_model=V1HealthResponse)
    def v1_health(
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> V1HealthResponse:
        try:
            loaded = chat_svc.get_kb_loader().load()
            return V1HealthResponse(
                status="ok",
                knowledge_base_ready=True,
                generated_at=loaded.kb.generated_at,
            )
        except KnowledgeBaseNotReadyError:
            return V1HealthResponse(
                status="ok",
                knowledge_base_ready=False,
                generated_at=None,
            )

    @app.get("/api/v1/resume")
    def v1_resume(
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> dict[str, Any]:
        """Return the consolidated resume KB (excluding bulky raw page text)."""
        try:
            loaded = chat_svc.get_kb_loader().load()
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        kb = loaded.kb
        return {
            "schema_version": kb.schema_version,
            "generated_at": kb.generated_at,
            "profile": kb.profile.model_dump(),
            "experience": [item.model_dump() for item in kb.experience],
            "projects": [item.model_dump() for item in kb.projects],
            "skills": [cat.model_dump() for cat in kb.skills],
            "achievements": [item.model_dump() for item in kb.achievements],
            "education": [item.model_dump() for item in kb.education],
            "conflicts": [c.model_dump() for c in kb.conflicts],
            "raw_sources": [
                {
                    "source_file": doc.source_file,
                    "page_count": doc.page_count,
                    "total_chars": doc.total_chars,
                }
                for doc in kb.raw_sources
            ],
        }

    @app.post("/api/v1/chat/message", response_model=V1ChatResponse)
    def v1_chat_message(
        payload: V1ChatRequest,
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> V1ChatResponse:
        try:
            return chat_svc.answer_v1(payload)
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during /api/v1/chat/message: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="The chat model is temporarily unavailable. Please try again shortly.",
            ) from exc

    @app.post("/api/v1/analyze/text", response_model=JobAnalysisResult)
    def v1_analyze_text(
        payload: AnalyzeTextRequest,
        jd_svc: JobDescriptionAnalyzer = Depends(get_jd_analyzer),
    ) -> JobAnalysisResult:
        try:
            return jd_svc.analyze_text(
                payload.job_description,
                include_resume_comparison=payload.include_resume_comparison,
            )
        except JobInputError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during text analysis: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="Job description analysis failed. Please try again shortly.",
            ) from exc

    @app.post("/api/v1/analyze/url", response_model=JobAnalysisResult)
    def v1_analyze_url(
        payload: AnalyzeUrlRequest,
        jd_svc: JobDescriptionAnalyzer = Depends(get_jd_analyzer),
    ) -> JobAnalysisResult:
        try:
            extracted_text, title = extract_text_from_url(payload.url)
            return jd_svc.analyze_text(
                extracted_text,
                include_resume_comparison=payload.include_resume_comparison,
                source_title=title,
            )
        except JobInputError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during URL analysis: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="Job description analysis failed. Please try again shortly.",
            ) from exc

    @app.post("/api/v1/analyze/pdf", response_model=JobAnalysisResult)
    async def v1_analyze_pdf(
        file: UploadFile = File(...),
        include_resume_comparison: bool = Form(False),
        jd_svc: JobDescriptionAnalyzer = Depends(get_jd_analyzer),
    ) -> JobAnalysisResult:
        filename = file.filename or "job_description.pdf"
        if not filename.lower().endswith(".pdf") and file.content_type != "application/pdf":
            raise HTTPException(
                status_code=400, detail="Only PDF files (.pdf) are supported."
            )

        data = await file.read(MAX_JD_PDF_BYTES + 1)
        try:
            extracted_text = extract_text_from_pdf_bytes(data, filename=filename)
            return jd_svc.analyze_text(
                extracted_text,
                include_resume_comparison=include_resume_comparison,
                source_title=filename,
            )
        except JobInputError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during PDF analysis: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="Job description analysis failed. Please try again shortly.",
            ) from exc

    return app


app = create_app()

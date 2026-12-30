"""FastAPI application serving the master-profile chatbot, JD analyzer & PDF generator.

Design notes:
- Single source of truth: `backend/data/master_profile.md` (with automatic
  fallback to legacy `backend/knowledge_base/consolidated_resume.json`).
- No resume selector on the chatbot — visitors always query ONE unified profile.
- Tailored role-specific PDF resumes are generated on demand (or automatically
  when a JD match score >= AUTO_RESUME_THRESHOLD, default 75%) using ReportLab.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse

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
from app.profile_loader import ProfileLoader
from app.resume_generator import ResumeGeneratorService
from app.schemas import (
    AnalyzeTextRequest,
    AnalyzeUrlRequest,
    ChatRequest,
    ChatResponse,
    GenerateResumeRequest,
    GenerateResumeResponse,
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
    resume_generator: ResumeGeneratorService | None = None,
) -> FastAPI:
    """App factory (supports dependency injection cleanly in pytest)."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    app = FastAPI(
        title="Portfolio Chatbot & Resume API",
        version="2.0.0",
        description=(
            "Answers portfolio visitor questions from master_profile.md, analyzes "
            "job descriptions, and generates tailored ReportLab PDF resumes."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    shared_profile_loader = ProfileLoader(cfg)
    service = chat_service or PortfolioChatService(
        cfg, profile_loader=shared_profile_loader
    )
    analyzer = jd_analyzer or JobDescriptionAnalyzer(
        cfg,
        profile_loader=service.get_profile_loader(),
    )
    generator = resume_generator or ResumeGeneratorService(
        cfg,
        profile_loader=service.get_profile_loader(),
    )

    app.state.settings = cfg
    app.state.chat_service = service
    app.state.jd_analyzer = analyzer
    app.state.resume_generator = generator

    def get_chat_service(request: Request) -> PortfolioChatService:
        return request.app.state.chat_service

    def get_jd_analyzer(request: Request) -> JobDescriptionAnalyzer:
        return request.app.state.jd_analyzer

    def get_resume_generator(request: Request) -> ResumeGeneratorService:
        return request.app.state.resume_generator

    # ------------------------------------------------------------------
    # Legacy / utility endpoints
    # ------------------------------------------------------------------

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/knowledge-base/status", response_model=KnowledgeBaseStatusResponse)
    def knowledge_base_status(
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> KnowledgeBaseStatusResponse:
        try:
            loaded = chat_svc.get_profile_loader().load()
        except KnowledgeBaseNotReadyError as exc:
            return KnowledgeBaseStatusResponse(loaded=False, error=str(exc))

        return KnowledgeBaseStatusResponse(
            loaded=True,
            generated_at=loaded.generated_at,
            source_files=loaded.source_files,
            conflict_count=len(loaded.resume_payload.get("conflicts", [])),
        )

    @app.post("/api/chat", response_model=ChatResponse)
    def chat(
        payload: ChatRequest,
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> ChatResponse:
        try:
            return chat_svc.answer(payload)
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("LLM provider error during chat: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="The chat model is temporarily unavailable. Please try again shortly.",
            ) from exc
        except FileNotFoundError as exc:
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
            loaded = chat_svc.get_profile_loader().load()
            return V1HealthResponse(
                status="ok",
                knowledge_base_ready=True,
                generated_at=loaded.generated_at,
                source_mode=loaded.source_mode,
                auto_resume_threshold=cfg.auto_resume_threshold,
            )
        except KnowledgeBaseNotReadyError:
            return V1HealthResponse(
                status="ok",
                knowledge_base_ready=False,
                generated_at=None,
                auto_resume_threshold=cfg.auto_resume_threshold,
            )

    @app.get("/api/v1/resume")
    def v1_resume(
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> dict[str, Any]:
        """Return structured profile data parsed from `master_profile.md` (or fallback KB)."""
        try:
            loaded = chat_svc.get_profile_loader().load()
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        return loaded.resume_payload

    @app.post("/api/v1/resume/generate", response_model=GenerateResumeResponse)
    def v1_generate_resume(
        payload: GenerateResumeRequest,
        gen_svc: ResumeGeneratorService = Depends(get_resume_generator),
        jd_svc: JobDescriptionAnalyzer = Depends(get_jd_analyzer),
    ) -> GenerateResumeResponse:
        """Generate a tailored role-specific resume + downloadable ReportLab PDF."""
        jd_text = payload.job_description
        if not jd_text and payload.analysis_id:
            jd_text = jd_svc.get_cached_jd(payload.analysis_id)

        try:
            return gen_svc.generate(
                target_role=payload.target_role,
                job_description=jd_text,
            )
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except LLMProviderError as exc:
            logger.error("Resume generation failed: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="Resume generation failed. Please try again shortly.",
            ) from exc

    @app.get("/api/v1/resume/download/{resume_id}")
    def v1_download_resume(
        resume_id: str,
        gen_svc: ResumeGeneratorService = Depends(get_resume_generator),
    ) -> Response:
        """Download a previously generated tailored PDF resume."""
        cached = gen_svc.get_cached_pdf(resume_id)
        if cached is None:
            raise HTTPException(
                status_code=404,
                detail="Generated resume not found or expired. Please generate it again.",
            )
        filename, pdf_bytes = cached
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "no-store",
            },
        )

    @app.post("/api/v1/chat/stream")
    def v1_chat_stream(
        payload: V1ChatRequest,
        chat_svc: PortfolioChatService = Depends(get_chat_service),
    ) -> StreamingResponse:
        """Stream live chat tokens via Server-Sent Events (SSE)."""
        # Verify profile exists BEFORE opening the SSE stream so 503 returns cleanly.
        try:
            chat_svc.get_profile_loader().load()
        except KnowledgeBaseNotReadyError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        return StreamingResponse(
            chat_svc.stream_v1_sse(payload),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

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

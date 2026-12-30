"""Environment-based configuration for the knowledge-base builder and chat API.

Keeping all paths and LLM provider settings in one module makes it easy to
swap providers or models using environment variables without editing business
logic.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

# Resolve `backend/` relative to this file (`backend/app/config.py`).
BACKEND_ROOT = Path(__file__).resolve().parent.parent

# Load `backend/.env` if present. Real environment variables always take precedence.
load_dotenv(BACKEND_ROOT / ".env", override=False)


def _resolve_path(value: str | None, default_relative: str) -> Path:
    """Resolve a path relative to `backend/` unless it is already absolute."""
    raw = (value or "").strip() or default_relative
    path = Path(raw)
    if not path.is_absolute():
        path = BACKEND_ROOT / path
    return path.resolve()


def _parse_optional_bool(value: str | None, default: bool | None) -> bool | None:
    if value is None:
        return default
    cleaned = value.strip().lower()
    if cleaned == "":
        return None
    if cleaned in {"true", "1", "yes", "on"}:
        return True
    if cleaned in {"false", "0", "no", "off"}:
        return False
    return default


def _parse_origins(value: str | None) -> list[str]:
    if not value:
        return ["http://localhost:3000", "http://localhost:5173"]
    return [origin.strip() for origin in value.split(",") if origin.strip()]


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables."""

    # Paths
    backend_root: Path = BACKEND_ROOT
    resumes_dir: Path = field(
        default_factory=lambda: _resolve_path(os.getenv("RESUMES_DIR"), "resumes")
    )
    knowledge_base_dir: Path = field(
        default_factory=lambda: _resolve_path(
            os.getenv("KNOWLEDGE_BASE_DIR"), "knowledge_base"
        )
    )
    prompts_dir: Path = field(
        default_factory=lambda: _resolve_path(os.getenv("PROMPTS_DIR"), "prompts")
    )
    data_dir: Path = field(
        default_factory=lambda: _resolve_path(os.getenv("DATA_DIR"), "data")
    )
    auto_resume_threshold: int = field(
        default_factory=lambda: int(os.getenv("AUTO_RESUME_THRESHOLD", "75"))
    )

    # LLM provider selection ("nvidia", "groq", "gemini", or "openai")
    llm_provider: str = field(
        default_factory=lambda: os.getenv("LLM_PROVIDER", "nvidia").strip().lower()
    )

    # NVIDIA Integrate API (default — OpenAI-compatible endpoint via `openai` SDK)
    nvidia_api_key: str = field(
        default_factory=lambda: os.getenv("NVIDIA_API_KEY", "").strip()
    )
    nvidia_base_url: str = field(
        default_factory=lambda: os.getenv(
            "NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1"
        ).strip()
    )
    nvidia_model: str = field(
        default_factory=lambda: os.getenv(
            "NVIDIA_MODEL", "meta/llama-3.3-70b-instruct"
        ).strip()
    )
    nvidia_structured_output_mode: str = field(
        default_factory=lambda: os.getenv("NVIDIA_STRUCTURED_OUTPUT_MODE", "auto")
        .strip()
        .lower()
    )
    nvidia_enable_thinking: bool | None = field(
        default_factory=lambda: _parse_optional_bool(
            os.getenv("NVIDIA_ENABLE_THINKING"), default=False
        )
    )

    # Groq (optional — direct `groq` SDK)
    groq_api_key: str = field(
        default_factory=lambda: os.getenv("GROQ_API_KEY", "").strip()
    )
    groq_model: str = field(
        default_factory=lambda: os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
    )
    groq_structured_output_mode: str = field(
        default_factory=lambda: os.getenv("GROQ_STRUCTURED_OUTPUT_MODE", "auto")
        .strip()
        .lower()
    )

    # Gemini (direct `google-genai` SDK)
    gemini_api_key: str = field(
        default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip()
    )
    gemini_model: str = field(
        default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-helium").strip()
    )
    gemini_thinking_level: str = field(
        default_factory=lambda: os.getenv("GEMINI_THINKING_LEVEL", "").strip().lower()
    )

    # OpenAI (direct `openai` SDK)
    openai_api_key: str = field(
        default_factory=lambda: os.getenv("OPENAI_API_KEY", "").strip()
    )
    openai_model: str = field(
        default_factory=lambda: os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
    )

    # Shared LLM call controls
    llm_temperature: float = field(
        default_factory=lambda: float(os.getenv("LLM_TEMPERATURE", "0.0"))
    )
    llm_max_tokens: int = field(
        default_factory=lambda: int(os.getenv("LLM_MAX_TOKENS", "16384"))
    )
    llm_timeout_seconds: float = field(
        default_factory=lambda: float(os.getenv("LLM_TIMEOUT_SECONDS", "240"))
    )
    llm_max_retries: int = field(
        default_factory=lambda: int(os.getenv("LLM_MAX_RETRIES", "2"))
    )

    # Logging & CORS
    log_level: str = field(
        default_factory=lambda: os.getenv("LOG_LEVEL", "INFO").strip().upper()
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _parse_origins(os.getenv("CORS_ORIGINS"))
    )

    @property
    def active_model(self) -> str:
        """Return the model name for the currently selected LLM provider."""
        if self.llm_provider == "nvidia":
            return self.nvidia_model
        if self.llm_provider == "groq":
            return self.groq_model
        if self.llm_provider == "gemini":
            return self.gemini_model
        if self.llm_provider == "openai":
            return self.openai_model
        return ""

    @property
    def kb_json_path(self) -> Path:
        return self.knowledge_base_dir / "consolidated_resume.json"

    @property
    def kb_markdown_path(self) -> Path:
        return self.knowledge_base_dir / "consolidated_resume.md"

    @property
    def build_report_path(self) -> Path:
        return self.knowledge_base_dir / "build_report.json"

    @property
    def last_failed_report_path(self) -> Path:
        return self.knowledge_base_dir / "last_failed_build_report.json"

    @property
    def master_profile_path(self) -> Path:
        return self.data_dir / "master_profile.md"


def get_settings() -> Settings:
    """Create a fresh Settings object from the current environment."""
    return Settings()

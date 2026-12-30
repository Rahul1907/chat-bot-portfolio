"""Factory that constructs the configured direct LLM SDK provider."""

from __future__ import annotations

from app.config import Settings
from app.llm.base import LLMProvider, LLMProviderError
from app.llm.gemini_provider import GeminiProvider
from app.llm.groq_provider import GroqProvider
from app.llm.nvidia_provider import NvidiaProvider
from app.llm.openai_provider import OpenAIProvider


def create_llm_provider(settings: Settings) -> LLMProvider:
    """Create an LLM provider instance based on `LLM_PROVIDER` in `.env`."""
    provider = settings.llm_provider.strip().lower()

    if provider == "nvidia":
        return NvidiaProvider(
            api_key=settings.nvidia_api_key,
            model=settings.nvidia_model,
            base_url=settings.nvidia_base_url,
            temperature=settings.llm_temperature,
            max_tokens=settings.llm_max_tokens,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
            structured_output_mode=settings.nvidia_structured_output_mode,
            enable_thinking=settings.nvidia_enable_thinking,
        )

    if provider == "groq":
        return GroqProvider(
            api_key=settings.groq_api_key,
            model=settings.groq_model,
            temperature=settings.llm_temperature,
            max_tokens=settings.llm_max_tokens,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
            structured_output_mode=settings.groq_structured_output_mode,
        )

    if provider == "gemini":
        return GeminiProvider(
            api_key=settings.gemini_api_key,
            model=settings.gemini_model,
            thinking_level=settings.gemini_thinking_level,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
        )

    if provider == "openai":
        return OpenAIProvider(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=settings.llm_temperature,
            max_tokens=settings.llm_max_tokens,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
        )

    raise LLMProviderError(
        f"Unsupported LLM_PROVIDER='{settings.llm_provider}'. "
        "Supported values: 'nvidia', 'groq', 'gemini', 'openai'."
    )

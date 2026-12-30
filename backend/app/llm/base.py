"""Common interface for direct LLM SDK providers.

Why use a small abstract base class here?
Both the knowledge-base builder and the chat service only need two operations:
1. `generate_structured(...)` — ask the LLM for JSON matching a Pydantic schema.
2. `generate_chat(...)` — ask the LLM for a grounded conversational reply.

By isolating SDK-specific code behind this tiny interface, switching between
NVIDIA, Groq, Gemini, and OpenAI is just an environment variable change (`LLM_PROVIDER`).
"""

from __future__ import annotations

import logging
import time
from abc import ABC, abstractmethod
from collections.abc import Callable, Iterator
from typing import TypeVar

from pydantic import BaseModel

from app.schemas import ChatMessage

T = TypeVar("T", bound=BaseModel)

logger = logging.getLogger(__name__)


class LLMProviderError(RuntimeError):
    """Raised when an LLM SDK call fails or returns unusable output."""


def run_with_retries(
    operation: Callable[[], str],
    *,
    max_retries: int,
    provider_name: str,
) -> str:
    """Retry transient network/rate-limit errors with simple exponential backoff.

    LLM APIs can occasionally time out or return 429/5xx errors. A couple of
    short retries make local builds much more reliable without hiding permanent
    bugs such as invalid API keys.
    """
    attempts = max(1, max_retries + 1)
    last_error: Exception | None = None

    for attempt in range(1, attempts + 1):
        try:
            return operation()
        except Exception as exc:
            last_error = exc
            if attempt >= attempts or not _is_retryable_error(exc):
                break
            delay_seconds = 1.5 * (2 ** (attempt - 1))
            logger.warning(
                "%s API call failed (attempt %d/%d): %s. Retrying in %.1fs...",
                provider_name,
                attempt,
                attempts,
                exc,
                delay_seconds,
            )
            time.sleep(delay_seconds)

    raise LLMProviderError(f"{provider_name} API call failed: {last_error}") from last_error


def _is_retryable_error(exc: Exception) -> bool:
    """Best-effort check for transient HTTP/network failures across SDKs."""
    text = f"{type(exc).__name__} {exc}".lower()
    non_retryable_markers = (
        "api key",
        "apikey",
        "authentication",
        "unauthorized",
        "permission",
        "invalid_argument",
        "badrequest",
        "400",
        "401",
        "403",
        "404",
    )
    if any(marker in text for marker in non_retryable_markers):
        return False

    retryable_markers = (
        "timeout",
        "timed out",
        "rate limit",
        "ratelimit",
        "resource_exhausted",
        "429",
        "500",
        "502",
        "503",
        "504",
        "connection",
        "overloaded",
    )
    return any(marker in text for marker in retryable_markers)


class LLMProvider(ABC):
    """Minimal contract implemented by each direct LLM SDK provider."""

    provider_name: str
    model_name: str

    @abstractmethod
    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[T],
    ) -> str:
        """Call the LLM with a JSON Schema derived from `response_model`.

        Returns the raw JSON string produced by the model so the caller can
        validate it explicitly with Pydantic v2 (`model_validate_json`) and
        report exact schema validation errors if anything does not match.
        """

    @abstractmethod
    def generate_chat(
        self,
        *,
        system_prompt: str,
        history: list[ChatMessage],
        user_message: str,
    ) -> str:
        """Generate a grounded chat reply using the given system prompt and history."""

    def stream_chat(
        self,
        *,
        system_prompt: str,
        history: list[ChatMessage],
        user_message: str,
    ) -> Iterator[str]:
        """Yield chat reply chunks as they are generated.

        Providers that support native token streaming override this method.
        Others fall back cleanly to yielding the full `generate_chat()` result.
        """
        yield self.generate_chat(
            system_prompt=system_prompt,
            history=history,
            user_message=user_message,
        )

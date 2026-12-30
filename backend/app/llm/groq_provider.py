"""Direct Groq SDK provider using the official `groq` Python package.

LLM concepts illustrated here:
1. **Direct SDK calls**: Uses `groq.Groq()` directly — no LangChain or LangGraph.
2. **Structured Outputs vs. JSON Mode on Groq**:
   - `json_schema` with `strict: True` uses constrained decoding on supported
     models (e.g., `openai/gpt-oss-120b`, `openai/gpt-oss-20b`,
     `meta-llama/llama-4-scout-17b-16e-instruct`) so tokens are mathematically
     constrained to follow our Pydantic JSON Schema.
   - `json_object` (JSON mode) works on virtually all Groq models (e.g.,
     `llama-3.3-70b-versatile`): it guarantees syntactically valid JSON, while
     we append the schema to the system prompt so the model knows every field.
   In ALL modes, the builder re-validates the output with Pydantic v2 locally.
3. **Low temperature (`temperature=0.0`)**:
   Reduces sampling randomness during factual resume consolidation.
"""

from __future__ import annotations

import copy
import json
import logging
from typing import Any

from pydantic import BaseModel

from app.llm.base import LLMProvider, LLMProviderError, run_with_retries
from app.schemas import ChatMessage

logger = logging.getLogger(__name__)

# Keywords that strict JSON Schema constrained decoding often rejects.
# They are still enforced locally by Pydantic v2 when validating the response.
_STRICT_UNSUPPORTED_KEYS = {
    "default",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minLength",
    "maxLength",
    "uniqueItems",
}


def to_strict_json_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """Normalize a Pydantic v2 JSON Schema for strict constrained decoding.

    Strict mode requires every object to set `additionalProperties: false` and
    list every property key inside `required`. Optional fields keep their
    `anyOf: [..., {"type": "null"}]` type so the model can still return `null`.
    """
    cloned = copy.deepcopy(schema)

    def _walk(node: Any) -> Any:
        if isinstance(node, list):
            return [_walk(item) for item in node]
        if not isinstance(node, dict):
            return node

        cleaned: dict[str, Any] = {}
        for key, value in node.items():
            if key in _STRICT_UNSUPPORTED_KEYS:
                continue
            cleaned[key] = _walk(value)

        if cleaned.get("type") == "object" and "properties" in cleaned:
            cleaned["additionalProperties"] = False
            cleaned["required"] = list(cleaned["properties"].keys())

        return cleaned

    return _walk(cloned)


def _is_response_format_unsupported(exc: Exception) -> bool:
    """Detect Groq 400 errors caused by a model not supporting strict json_schema."""
    text = f"{type(exc).__name__} {exc}".lower()
    if "400" not in text and "badrequest" not in text and "invalid_request" not in text:
        return False
    markers = (
        "json_schema",
        "response_format",
        "structured output",
        "does not support",
        "not supported",
        "strict",
    )
    return any(marker in text for marker in markers)


class GroqProvider(LLMProvider):
    """Calls Groq directly via `groq.Groq().chat.completions.create`."""

    provider_name = "groq"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        temperature: float = 0.0,
        max_tokens: int = 8192,
        timeout_seconds: float = 120.0,
        max_retries: int = 2,
        structured_output_mode: str = "auto",
    ) -> None:
        if not api_key:
            raise LLMProviderError(
                "GROQ_API_KEY is not set. Add it to backend/.env to use Groq."
            )

        valid_modes = {"auto", "json_schema", "json_object"}
        mode = (structured_output_mode or "auto").strip().lower()
        if mode not in valid_modes:
            raise LLMProviderError(
                f"Invalid GROQ_STRUCTURED_OUTPUT_MODE='{structured_output_mode}'. "
                f"Choose one of: {sorted(valid_modes)}."
            )

        # Lazy import so users choosing another provider don't need groq installed.
        try:
            from groq import Groq
        except ImportError as exc:
            raise LLMProviderError(
                "The 'groq' package is not installed. Run: pip install groq"
            ) from exc

        self.model_name = model
        self._temperature = temperature
        self._max_tokens = max_tokens
        self._max_retries = max_retries
        self._structured_output_mode = mode
        # Disable SDK's hidden retries so our single retry helper logs clearly.
        self._client = Groq(
            api_key=api_key,
            timeout=timeout_seconds,
            max_retries=0,
        )

    def _call_json_schema(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        strict_schema = to_strict_json_schema(response_model.model_json_schema())
        completion = self._client.chat.completions.create(
            model=self.model_name,
            temperature=self._temperature,
            max_completion_tokens=self._max_tokens,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": response_model.__name__,
                    "strict": True,
                    "schema": strict_schema,
                },
            },
        )
        content = completion.choices[0].message.content
        if not content:
            raise LLMProviderError(
                "Groq returned an empty response for structured consolidation."
            )
        return content

    def _call_json_object(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        # In JSON mode (`json_object`), the model only guarantees valid JSON syntax,
        # so we include the exact Pydantic JSON Schema directly in the system prompt.
        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        enriched_system_prompt = (
            f"{system_prompt}\n\n"
            "IMPORTANT: Respond ONLY with a single JSON object that strictly conforms "
            "to this JSON Schema:\n"
            f"{schema_json}"
        )
        completion = self._client.chat.completions.create(
            model=self.model_name,
            temperature=self._temperature,
            max_completion_tokens=self._max_tokens,
            messages=[
                {"role": "system", "content": enriched_system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content
        if not content:
            raise LLMProviderError(
                "Groq returned an empty response for structured consolidation."
            )
        return content

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        if self._structured_output_mode == "json_object":
            return run_with_retries(
                lambda: self._call_json_object(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )

        if self._structured_output_mode == "json_schema":
            return run_with_retries(
                lambda: self._call_json_schema(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )

        # "auto": prefer strict json_schema; fall back to json_object if the
        # selected Groq model does not support strict structured outputs.
        try:
            return run_with_retries(
                lambda: self._call_json_schema(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )
        except LLMProviderError as exc:
            if not _is_response_format_unsupported(exc):
                raise
            logger.warning(
                "Groq model '%s' rejected strict json_schema (%s). "
                "Falling back to json_object mode with schema in system prompt.",
                self.model_name,
                exc,
            )
            return run_with_retries(
                lambda: self._call_json_object(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )

    def generate_chat(
        self,
        *,
        system_prompt: str,
        history: list[ChatMessage],
        user_message: str,
    ) -> str:
        messages = [{"role": "system", "content": system_prompt}]
        for msg in history:
            messages.append({"role": msg.role, "content": msg.content})
        messages.append({"role": "user", "content": user_message})

        def _call() -> str:
            completion = self._client.chat.completions.create(
                model=self.model_name,
                temperature=self._temperature,
                messages=messages,
            )
            content = completion.choices[0].message.content
            if not content:
                raise LLMProviderError("Groq returned an empty chat response.")
            return content.strip()

        return run_with_retries(
            _call,
            max_retries=self._max_retries,
            provider_name=self.provider_name,
        )

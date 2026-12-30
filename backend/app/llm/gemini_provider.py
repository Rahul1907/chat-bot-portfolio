"""Direct Google Gemini SDK provider using the current `google-genai` Interactions API.

LLM concepts illustrated here:
1. **System instruction vs. user input**:
   `system_instruction` holds the strict rules/persona (e.g., "never invent facts"),
   while `input` holds the actual task data (resume text or visitor message).
2. **Constrained structured output**:
   Passing `response_format={"type": "text", "mime_type": "application/json",
   "schema": response_model.model_json_schema()}` instructs Gemini to emit JSON
   conforming directly to our Pydantic v2 schema.
3. **`store=False` for privacy**:
   Because resumes contain personal details, we opt out of server-side
   interaction retention (`store=False`).
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel

from app.llm.base import LLMProvider, LLMProviderError, run_with_retries
from app.schemas import ChatMessage


class GeminiProvider(LLMProvider):
    """Calls Gemini directly via `google.genai.Client().interactions.create`."""

    provider_name = "gemini"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        thinking_level: str = "",
        timeout_seconds: float = 120.0,
        max_retries: int = 2,
    ) -> None:
        if not api_key:
            raise LLMProviderError(
                "GEMINI_API_KEY is not set. Add it to backend/.env or set LLM_PROVIDER=openai."
            )

        # Lazy import so users choosing another provider don't need google-genai installed.
        try:
            from google import genai
        except ImportError as exc:
            raise LLMProviderError(
                "The 'google-genai' package is not installed. Run: pip install google-genai"
            ) from exc

        self.model_name = model
        self._thinking_level = thinking_level
        self._max_retries = max_retries
        timeout_ms = int(timeout_seconds * 1000)
        self._client = genai.Client(
            api_key=api_key,
            http_options={"timeout": timeout_ms},
        )

    def _build_generation_config(self) -> dict[str, Any]:
        # Fixed seed encourages more repeatable output during consolidation.
        config: dict[str, Any] = {"seed": 42}
        if self._thinking_level:
            config["thinking_level"] = self._thinking_level
        return config

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        def _call() -> str:
            interaction = self._client.interactions.create(
                model=self.model_name,
                system_instruction=system_prompt,
                input=user_prompt,
                generation_config=self._build_generation_config(),
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": response_model.model_json_schema(),
                },
                store=False,
            )
            text = interaction.output_text
            if not text:
                raise LLMProviderError(
                    "Gemini returned an empty response for structured consolidation."
                )
            return text

        return run_with_retries(
            _call,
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
        # With `store=False`, we pass conversation history explicitly on every
        # turn rather than relying on server-side `previous_interaction_id`.
        transcript_lines: list[str] = []
        if history:
            transcript_lines.append("Conversation history:")
            for msg in history:
                speaker = "Visitor" if msg.role == "user" else "Assistant"
                transcript_lines.append(f"{speaker}: {msg.content}")
            transcript_lines.append("")
        transcript_lines.append(f"Visitor: {user_message}")
        prompt_text = "\n".join(transcript_lines)

        def _call() -> str:
            interaction = self._client.interactions.create(
                model=self.model_name,
                system_instruction=system_prompt,
                input=prompt_text,
                generation_config=self._build_generation_config(),
                store=False,
            )
            text = interaction.output_text
            if not text:
                raise LLMProviderError("Gemini returned an empty chat response.")
            return text.strip()

        return run_with_retries(
            _call,
            max_retries=self._max_retries,
            provider_name=self.provider_name,
        )

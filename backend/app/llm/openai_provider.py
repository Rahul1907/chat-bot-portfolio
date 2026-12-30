"""Direct OpenAI SDK provider using the official `openai` Python package.

LLM concepts illustrated here:
1. **Temperature (`temperature=0.0`)**:
   Lower temperature pushes token sampling toward the highest-probability
   tokens, which reduces creativity/drift when extracting factual resume data.
2. **Structured output (`chat.completions.parse`)**:
   Sends the JSON Schema derived from our Pydantic v2 model and constrains the
   model's output to match it. We return the raw JSON string so the builder can
   run explicit Pydantic validation and report errors uniformly for all providers.
"""

from __future__ import annotations

from pydantic import BaseModel

from app.llm.base import LLMProvider, LLMProviderError, run_with_retries
from app.schemas import ChatMessage


class OpenAIProvider(LLMProvider):
    """Calls OpenAI directly via `openai.OpenAI().chat.completions`."""

    provider_name = "openai"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        temperature: float = 0.0,
        max_tokens: int = 81920,
        timeout_seconds: float = 120.0,
        max_retries: int = 2,
    ) -> None:
        if not api_key:
            raise LLMProviderError(
                "OPENAI_API_KEY is not set. Add it to backend/.env or set LLM_PROVIDER=gemini."
            )

        # Lazy import so users choosing Gemini don't need openai installed.
        try:
            from openai import OpenAI
        except ImportError as exc:
            raise LLMProviderError(
                "The 'openai' package is not installed. Run: pip install openai"
            ) from exc

        self.model_name = model
        self._temperature = temperature
        self._max_tokens = max_tokens
        self._max_retries = max_retries
        self._client = OpenAI(api_key=api_key, timeout=timeout_seconds)

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        def _call() -> str:
            completion = self._client.chat.completions.parse(
                model=self.model_name,
                temperature=self._temperature,
                max_completion_tokens=self._max_tokens,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format=response_model,
            )
            message = completion.choices[0].message
            if getattr(message, "refusal", None):
                raise LLMProviderError(f"OpenAI refused the request: {message.refusal}")
            if not message.content:
                raise LLMProviderError(
                    "OpenAI returned an empty response for structured consolidation."
                )
            return message.content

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
                raise LLMProviderError("OpenAI returned an empty chat response.")
            return content.strip()

        return run_with_retries(
            _call,
            max_retries=self._max_retries,
            provider_name=self.provider_name,
        )

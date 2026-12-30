"""Direct NVIDIA Integrate API (NIM) provider using pure-Python `httpx`.

NVIDIA hosts free-tier and preview models behind an OpenAI-compatible endpoint:
    https://integrate.api.nvidia.com/v1/chat/completions

Why use `httpx` instead of the `openai` SDK here?
On some Windows machines, Application Control policies block `jiter` (a compiled
native DLL required by the `openai` SDK). Calling NVIDIA's REST endpoint directly
with `httpx` stays 100% pure Python, avoids native DLL blocks, and makes the
underlying HTTP request crystal clear for learning.

LLM concepts illustrated here:
1. **OpenAI-compatible REST API**: Standard `POST /chat/completions` JSON payload
   with Bearer API key auth, `model`, `messages`, `temperature`, and `max_tokens`.
2. **JSON mode + local Pydantic validation**: Sends the Pydantic v2 JSON Schema in
   the system prompt, requests `response_format={"type": "json_object"}` (with
   automatic fallback if a model rejects `response_format`), strips optional
   `<think>...</think>` reasoning tags, and validates locally with Pydantic v2.
"""

from __future__ import annotations

import json
import logging
import re
from collections.abc import Iterator
from typing import Any

import httpx
from pydantic import BaseModel

from app.llm.base import LLMProvider, LLMProviderError, run_with_retries
from app.schemas import ChatMessage

logger = logging.getLogger(__name__)

DEFAULT_NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"


def strip_thinking_blocks(text: str) -> str:
    """Remove `<think>...</think>` blocks emitted by reasoning models before JSON parsing."""
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL | re.IGNORECASE)
    return cleaned.strip()


def _is_response_format_unsupported(exc: Exception) -> bool:
    text = f"{type(exc).__name__} {exc}".lower()
    if "400" not in text and "422" not in text:
        return False
    markers = (
        "response_format",
        "json_object",
        "json_schema",
        "structured output",
        "not supported",
        "does not support",
    )
    return any(marker in text for marker in markers)


class NvidiaProvider(LLMProvider):
    """Calls NVIDIA Integrate API (`https://integrate.api.nvidia.com/v1`) via `httpx`."""

    provider_name = "nvidia"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str = DEFAULT_NVIDIA_BASE_URL,
        temperature: float = 0.0,
        max_tokens: int = 81920,
        timeout_seconds: float = 120.0,
        max_retries: int = 2,
        structured_output_mode: str = "auto",
        enable_thinking: bool | None = False,
    ) -> None:
        if not api_key:
            raise LLMProviderError(
                "NVIDIA_API_KEY is not set. Add it to backend/.env (create a free key at https://build.nvidia.com/)."
            )

        valid_modes = {"auto", "json_object", "none"}
        mode = (structured_output_mode or "auto").strip().lower()
        if mode not in valid_modes:
            raise LLMProviderError(
                f"Invalid NVIDIA_STRUCTURED_OUTPUT_MODE='{structured_output_mode}'. "
                f"Choose one of: {sorted(valid_modes)}."
            )

        self.model_name = model
        self._api_key = api_key
        self._base_url = (base_url or DEFAULT_NVIDIA_BASE_URL).strip().rstrip("/")
        self._temperature = temperature
        self._max_tokens = max_tokens
        self._timeout_seconds = timeout_seconds
        self._max_retries = max_retries
        self._structured_output_mode = mode
        self._enable_thinking = enable_thinking

    def _post_chat_completions(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Send a direct POST request to `{base_url}/chat/completions`."""
        url = f"{self._base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

        with httpx.Client(timeout=self._timeout_seconds) as client:
            response = client.post(url, headers=headers, json=payload)

        if response.status_code >= 400:
            detail = response.text.strip()[:600]
            raise RuntimeError(
                f"Error code: {response.status_code} - {detail or response.reason_phrase}"
            )

        return response.json()

    def _extract_choice_text(
        self,
        data: dict[str, Any],
        *,
        check_truncation: bool = False,
    ) -> str:
        choices = data.get("choices") or []
        if not choices:
            raise LLMProviderError("NVIDIA API returned no choices in the response.")

        choice = choices[0]
        finish_reason = choice.get("finish_reason")
        message = choice.get("message") or {}
        content = message.get("content")
        reasoning = message.get("reasoning_content") or message.get("reasoning") or ""
        usage = data.get("usage") or {}

        logger.info(
            "NVIDIA response metadata: finish_reason=%s, prompt_tokens=%s, "
            "completion_tokens=%s, content_chars=%d, reasoning_chars=%d",
            finish_reason,
            usage.get("prompt_tokens"),
            usage.get("completion_tokens"),
            len(content) if isinstance(content, str) else 0,
            len(reasoning) if isinstance(reasoning, str) else 0,
        )

        if check_truncation and finish_reason == "length":
            if reasoning and not (isinstance(content, str) and content.strip()):
                raise LLMProviderError(
                    f"NVIDIA model '{self.model_name}' spent all output tokens on "
                    f"reasoning/thinking (LLM_MAX_TOKENS={self._max_tokens}) and returned "
                    "empty content. Set NVIDIA_ENABLE_THINKING=false (recommended), increase "
                    "LLM_MAX_TOKENS (e.g. 16384), or switch NVIDIA_MODEL to a non-reasoning "
                    "model such as meta/llama-3.3-70b-instruct."
                )
            raise LLMProviderError(
                f"NVIDIA output was truncated at LLM_MAX_TOKENS={self._max_tokens}. "
                "Increase LLM_MAX_TOKENS in backend/.env."
            )

        if not isinstance(content, str) or not content.strip():
            hint = (
                " The model only populated reasoning_content; try NVIDIA_ENABLE_THINKING=false "
                "or a non-reasoning model like meta/llama-3.3-70b-instruct."
                if reasoning
                else ""
            )
            raise LLMProviderError(
                f"NVIDIA API returned an empty response message (finish_reason={finish_reason}).{hint}"
            )

        return strip_thinking_blocks(content)

    def _apply_thinking_setting(self, payload: dict[str, Any]) -> None:
        if self._enable_thinking is not None:
            payload["chat_template_kwargs"] = {
                "enable_thinking": self._enable_thinking
            }

    def _call_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
        use_json_object: bool,
    ) -> str:
        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        enriched_system_prompt = (
            f"{system_prompt}\n\n"
            "IMPORTANT: Respond ONLY with a single valid JSON object (no markdown fences, "
            "no commentary before or after the JSON) that strictly conforms to this JSON Schema:\n"
            f"{schema_json}"
        )

        payload: dict[str, Any] = {
            "model": self.model_name,
            "temperature": self._temperature,
            "max_tokens": self._max_tokens,
            "messages": [
                {"role": "system", "content": enriched_system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if use_json_object:
            payload["response_format"] = {"type": "json_object"}
        self._apply_thinking_setting(payload)

        try:
            data = self._post_chat_completions(payload)
        except RuntimeError as exc:
            # Some non-Nemotron models reject `chat_template_kwargs`; retry cleanly without it.
            if (
                "chat_template_kwargs" in payload
                and "chat_template_kwargs" in str(exc).lower()
            ):
                logger.warning(
                    "NVIDIA model '%s' rejected chat_template_kwargs; retrying without it.",
                    self.model_name,
                )
                payload.pop("chat_template_kwargs", None)
                data = self._post_chat_completions(payload)
            else:
                raise
        return self._extract_choice_text(data, check_truncation=True)

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[BaseModel],
    ) -> str:
        if self._structured_output_mode == "none":
            return run_with_retries(
                lambda: self._call_structured(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                    use_json_object=False,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )

        if self._structured_output_mode == "json_object":
            return run_with_retries(
                lambda: self._call_structured(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                    use_json_object=True,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )

        # "auto": try json_object first; fall back cleanly if the model rejects response_format.
        try:
            return run_with_retries(
                lambda: self._call_structured(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                    use_json_object=True,
                ),
                max_retries=self._max_retries,
                provider_name=self.provider_name,
            )
        except LLMProviderError as exc:
            if not _is_response_format_unsupported(exc):
                raise
            logger.warning(
                "NVIDIA model '%s' rejected response_format=json_object (%s). "
                "Retrying with schema instructions in the system prompt only.",
                self.model_name,
                exc,
            )
            return run_with_retries(
                lambda: self._call_structured(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    response_model=response_model,
                    use_json_object=False,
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

        payload: dict[str, Any] = {
            "model": self.model_name,
            "temperature": self._temperature,
            "max_tokens": min(self._max_tokens, 204800),
            "messages": messages,
        }
        self._apply_thinking_setting(payload)

        def _call() -> str:
            try:
                data = self._post_chat_completions(payload)
            except RuntimeError as exc:
                if (
                    "chat_template_kwargs" in payload
                    and "chat_template_kwargs" in str(exc).lower()
                ):
                    payload.pop("chat_template_kwargs", None)
                    data = self._post_chat_completions(payload)
                else:
                    raise
            return self._extract_choice_text(data, check_truncation=False)

        return run_with_retries(
            _call,
            max_retries=self._max_retries,
            provider_name=self.provider_name,
        )

    def stream_chat(
        self,
        *,
        system_prompt: str,
        history: list[ChatMessage],
        user_message: str,
    ) -> Iterator[str]:
        """Stream chat completion tokens directly from NVIDIA's SSE endpoint.

        Also suppresses any `<think>...</think>` reasoning spans on the fly so
        raw model scratchpad text is never shown to visitors.
        """
        messages = [{"role": "system", "content": system_prompt}]
        for msg in history:
            messages.append({"role": msg.role, "content": msg.content})
        messages.append({"role": "user", "content": user_message})

        payload: dict[str, Any] = {
            "model": self.model_name,
            "temperature": self._temperature,
            "max_tokens": min(self._max_tokens, 2048),
            "stream": True,
            "messages": messages,
        }
        self._apply_thinking_setting(payload)

        url = f"{self._base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        }

        yield from self._stream_request(url, headers, payload, allow_thinking_retry=True)

    def _stream_request(
        self,
        url: str,
        headers: dict[str, str],
        payload: dict[str, Any],
        *,
        allow_thinking_retry: bool,
    ) -> Iterator[str]:
        in_think = False
        pending = ""

        try:
            with httpx.Client(timeout=self._timeout_seconds) as client:
                with client.stream("POST", url, headers=headers, json=payload) as response:
                    if response.status_code >= 400:
                        body = response.read().decode("utf-8", errors="replace").strip()[:600]
                        if (
                            allow_thinking_retry
                            and "chat_template_kwargs" in payload
                            and "chat_template_kwargs" in body.lower()
                        ):
                            logger.warning(
                                "NVIDIA model '%s' rejected chat_template_kwargs during stream; retrying without it.",
                                self.model_name,
                            )
                            retry_payload = dict(payload)
                            retry_payload.pop("chat_template_kwargs", None)
                            yield from self._stream_request(
                                url, headers, retry_payload, allow_thinking_retry=False
                            )
                            return
                        raise LLMProviderError(
                            f"NVIDIA API streaming error {response.status_code}: {body or response.reason_phrase}"
                        )

                    for raw_line in response.iter_lines():
                        if not raw_line:
                            continue
                        if not raw_line.startswith("data:"):
                            continue
                        data_str = raw_line[5:].strip()
                        if not data_str:
                            continue
                        if data_str == "[DONE]":
                            break

                        try:
                            chunk = json.loads(data_str)
                        except json.JSONDecodeError:
                            continue

                        choices = chunk.get("choices") or []
                        if not choices:
                            continue
                        delta = choices[0].get("delta") or {}
                        token = delta.get("content")
                        if not isinstance(token, str) or not token:
                            continue

                        # Filter `<think>...</think>` blocks safely across chunk boundaries.
                        pending += token
                        while pending:
                            if in_think:
                                end_idx = pending.find("</think>")
                                if end_idx == -1:
                                    # Keep tail in case `</think>` spans chunks.
                                    pending = pending[-8:] if len(pending) > 8 else pending
                                    break
                                pending = pending[end_idx + len("</think>"):]
                                in_think = False
                            else:
                                start_idx = pending.find("<think>")
                                if start_idx != -1:
                                    if start_idx > 0:
                                        yield pending[:start_idx]
                                    pending = pending[start_idx + len("<think>"):]
                                    in_think = True
                                else:
                                    # Hold back a possible partial `<think` prefix at the edge.
                                    tag_start = pending.rfind("<")
                                    if (
                                        tag_start != -1
                                        and "<think>".startswith(pending[tag_start:])
                                    ):
                                        if tag_start > 0:
                                            yield pending[:tag_start]
                                        pending = pending[tag_start:]
                                        break
                                    yield pending
                                    pending = ""

            if pending and not in_think:
                yield pending
        except LLMProviderError:
            raise
        except httpx.HTTPError as exc:
            raise LLMProviderError(f"NVIDIA streaming request failed: {exc}") from exc

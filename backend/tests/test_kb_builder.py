"""Offline pytest suite for the resume knowledge-base builder and chat API.

Uses PyMuPDF to create small real PDFs in `tmp_path` and a fake LLMProvider so
every requirement (extraction, conflicts, validation, atomic swap, dry-run,
chat grounding) can be verified without calling external APIs or spending tokens.
"""

from __future__ import annotations

import json
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.chat_service import PortfolioChatService
from app.config import Settings
from app.kb_builder import build_knowledge_base
from app.llm.base import LLMProvider, LLMProviderError
from app.main import create_app
from app.schemas import (
    BuildReport,
    ChatMessage,
    ConsolidatedResumeKB,
)


def _create_pdf(path: Path, pages: list[str]) -> None:
    """Generate a real PDF file with the given text per page using PyMuPDF."""
    doc = pymupdf.open()
    for page_text in pages:
        page = doc.new_page()
        page.insert_text((72, 72), page_text)
    doc.save(str(path))
    doc.close()


class FakeLLMProvider(LLMProvider):
    """Minimal mock provider returning preconfigured structured JSON or chat text."""

    provider_name = "fake"
    model_name = "fake-model-1"

    def __init__(
        self,
        *,
        structured_response: str = "",
        chat_response: str = "Grounded reply.",
        raise_on_structured: Exception | None = None,
    ) -> None:
        self._structured_response = structured_response
        self._chat_response = chat_response
        self._raise_on_structured = raise_on_structured
        self.structured_called = False
        self.last_system_prompt = ""
        self.last_user_prompt = ""

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model,
    ) -> str:
        self.structured_called = True
        self.last_system_prompt = system_prompt
        self.last_user_prompt = user_prompt
        if self._raise_on_structured is not None:
            raise self._raise_on_structured
        return self._structured_response

    def generate_chat(
        self,
        *,
        system_prompt: str,
        history: list[ChatMessage],
        user_message: str,
    ) -> str:
        self.last_system_prompt = system_prompt
        self.last_user_prompt = user_message
        return self._chat_response


def _make_settings(tmp_path: Path) -> Settings:
    backend_root = Path(__file__).resolve().parent.parent
    resumes_dir = tmp_path / "resumes"
    kb_dir = tmp_path / "knowledge_base"
    resumes_dir.mkdir(exist_ok=True)
    kb_dir.mkdir(exist_ok=True)
    return Settings(
        backend_root=backend_root,
        data_dir=tmp_path / "data",
        resumes_dir=resumes_dir,
        knowledge_base_dir=kb_dir,
        prompts_dir=backend_root / "prompts",
        llm_provider="fake",
    )


def _valid_draft_payload() -> dict:
    return {
        "profile": {
            "full_name": "Alex Rivera",
            "headline": "Full Stack Software Engineer",
            "summary": "Software engineer with React and FastAPI experience.",
            "email": "alex@example.com",
            "phone": None,
            "location": "Bengaluru",
            "links": [
                {
                    "label": "GitHub",
                    "url": "https://github.com/alexrivera",
                    "source_refs": [
                        {
                            "source_file": "fullstack_resume.pdf",
                            "page_number": 1,
                            "excerpt": "https://github.com/alexrivera",
                        }
                    ],
                }
            ],
            "source_refs": [
                {
                    "source_file": "frontend_resume.pdf",
                    "page_number": 1,
                    "excerpt": "Alex Rivera",
                }
            ],
        },
        "experience": [
            {
                "id": "exp-1",
                "company": "Acme Corp",
                "title": "Software Engineer",
                "location": None,
                "start_date": "2022",
                "end_date": "2024",
                "employment_type": None,
                "responsibilities": [
                    {
                        "text": "Built accessible React dashboards.",
                        "source_refs": [
                            {
                                "source_file": "frontend_resume.pdf",
                                "page_number": 1,
                                "excerpt": "Built React dashboards",
                            }
                        ],
                    },
                    {
                        "text": "Designed FastAPI microservices backed by PostgreSQL.",
                        "source_refs": [
                            {
                                "source_file": "backend_resume.pdf",
                                "page_number": 1,
                                "excerpt": "Built FastAPI services with Postgres",
                            }
                        ],
                    },
                ],
                "technologies": ["React", "FastAPI", "PostgreSQL"],
                "source_refs": [
                    {
                        "source_file": "frontend_resume.pdf",
                        "page_number": 1,
                        "excerpt": "Acme Corp",
                    },
                    {
                        "source_file": "backend_resume.pdf",
                        "page_number": 1,
                        "excerpt": "Acme Corp",
                    },
                ],
            }
        ],
        "projects": [
            {
                "id": "proj-1",
                "name": "DevTrack",
                "description": "Issue tracker built with React and FastAPI.",
                "role": None,
                "url": None,
                "highlights": [
                    {
                        "text": "Reduced API latency by 30%.",
                        "source_refs": [
                            {
                                "source_file": "fullstack_resume.pdf",
                                "page_number": 1,
                                "excerpt": "Reduced API latency by 30%",
                            }
                        ],
                    }
                ],
                "technologies": ["React", "FastAPI"],
                "source_refs": [
                    {
                        "source_file": "fullstack_resume.pdf",
                        "page_number": 1,
                        "excerpt": "DevTrack",
                    }
                ],
            }
        ],
        "skills": [
            {
                "category": "Databases",
                "items": [
                    {
                        "name": "PostgreSQL",
                        "aliases_seen": ["Postgres"],
                        "source_refs": [
                            {
                                "source_file": "backend_resume.pdf",
                                "page_number": 1,
                                "excerpt": "Postgres",
                            }
                        ],
                    }
                ],
            }
        ],
        "achievements": [
            {
                "id": "ach-1",
                "title": "Hackathon Winner",
                "description": "Won first place at CityHack 2023.",
                "date": "2023",
                "issuer": "CityHack",
                "source_refs": [
                    {
                        "source_file": "fullstack_resume.pdf",
                        "page_number": 1,
                        "excerpt": "CityHack 2023",
                    }
                ],
            }
        ],
        "education": [
            {
                "id": "edu-1",
                "institution": "State University",
                "degree": "B.Tech",
                "field_of_study": "Computer Science",
                "start_date": "2018",
                "end_date": "2022",
                "details": [],
                "source_refs": [
                    {
                        "source_file": "frontend_resume.pdf",
                        "page_number": 1,
                        "excerpt": "State University",
                    }
                ],
            }
        ],
        "normalized_terms": [
            {
                "canonical": "PostgreSQL",
                "variants_seen": ["Postgres"],
                "note": "Standardized database name.",
            }
        ],
        "conflicts": [
            {
                "id": "conflict-1",
                "category": "date",
                "field_or_entity": "Acme Corp start date",
                "description": "Frontend and backend resumes list different start dates.",
                "values": [
                    {
                        "value": "Jan 2022",
                        "source_file": "frontend_resume.pdf",
                        "page_number": 1,
                        "excerpt": "Jan 2022 - 2024",
                    },
                    {
                        "value": "Mar 2022",
                        "source_file": "backend_resume.pdf",
                        "page_number": 1,
                        "excerpt": "Mar 2022 - 2024",
                    },
                ],
                "needs_manual_review": True,
            }
        ],
        "warnings": [],
    }


def _populate_three_resumes(resumes_dir: Path) -> None:
    _create_pdf(
        resumes_dir / "frontend_resume.pdf",
        [
            "Alex Rivera\nAcme Corp (Jan 2022 - 2024)\n"
            "Built React dashboards\nState University B.Tech CS"
        ],
    )
    _create_pdf(
        resumes_dir / "backend_resume.pdf",
        [
            "Alex Rivera\nAcme Corp (Mar 2022 - 2024)\n"
            "Built FastAPI services with Postgres"
        ],
    )
    _create_pdf(
        resumes_dir / "fullstack_resume.pdf",
        [
            "Alex Rivera\nhttps://github.com/alexrivera\n"
            "DevTrack - Reduced API latency by 30%\nCityHack 2023"
        ],
    )


def test_dry_run_skips_llm_and_does_not_write_outputs(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)
    fake_llm = FakeLLMProvider(structured_response="{}")

    report, extraction = build_knowledge_base(
        settings, dry_run=True, llm_provider=fake_llm
    )

    assert report.status == "dry_run"
    assert len(extraction.documents) == 3
    assert not fake_llm.structured_called
    assert not settings.kb_json_path.exists()
    assert not settings.kb_markdown_path.exists()
    assert not settings.build_report_path.exists()


def test_handles_corrupted_and_empty_pdfs_gracefully(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)
    # Add a corrupted PDF and an empty-text PDF.
    (settings.resumes_dir / "corrupted.pdf").write_bytes(b"not a valid pdf")
    _create_pdf(settings.resumes_dir / "empty.pdf", [""])

    fake_llm = FakeLLMProvider(structured_response=json.dumps(_valid_draft_payload()))
    report, _ = build_knowledge_base(settings, llm_provider=fake_llm)

    assert report.status == "success"
    statuses = {item.source_file: item.status for item in report.source_files}
    assert statuses["corrupted.pdf"] == "error"
    assert statuses["empty.pdf"] == "empty"
    assert statuses["frontend_resume.pdf"] == "extracted"
    assert any("corrupted.pdf" in err for err in report.extraction_errors)
    assert any("empty.pdf" in warn for warn in report.warnings)


def test_successful_build_writes_all_three_artifacts_with_traceability(
    tmp_path: Path,
) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)
    fake_llm = FakeLLMProvider(structured_response=json.dumps(_valid_draft_payload()))

    report, _ = build_knowledge_base(settings, llm_provider=fake_llm)

    assert report.status == "success"
    assert settings.kb_json_path.is_file()
    assert settings.kb_markdown_path.is_file()
    assert settings.build_report_path.is_file()

    kb = ConsolidatedResumeKB.model_validate_json(
        settings.kb_json_path.read_text(encoding="utf-8")
    )
    assert len(kb.raw_sources) == 3
    assert len(kb.conflicts) == 1
    assert kb.conflicts[0].needs_manual_review is True
    assert len(kb.source_references) > 0
    assert kb.normalized_terms[0].canonical == "PostgreSQL"

    md = settings.kb_markdown_path.read_text(encoding="utf-8")
    assert "Conflicts Flagged for Manual Review" in md
    assert "Jan 2022" in md
    assert "Mar 2022" in md
    assert "frontend_resume.pdf p.1" in md
    assert "backend_resume.pdf p.1" in md
    assert "fullstack_resume.pdf p.1" in md

    persisted_report = BuildReport.model_validate_json(
        settings.build_report_path.read_text(encoding="utf-8")
    )
    assert persisted_report.counts.conflict_count == 1
    assert persisted_report.counts.project_count == 1


def test_invalid_llm_output_does_not_overwrite_existing_kb(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)

    # First build succeeds.
    good_llm = FakeLLMProvider(structured_response=json.dumps(_valid_draft_payload()))
    first_report, _ = build_knowledge_base(settings, llm_provider=good_llm)
    assert first_report.status == "success"
    original_json = settings.kb_json_path.read_text(encoding="utf-8")
    original_md = settings.kb_markdown_path.read_text(encoding="utf-8")
    original_report = settings.build_report_path.read_text(encoding="utf-8")

    # Second build returns invalid schema JSON.
    bad_llm = FakeLLMProvider(structured_response='{"unexpected_field": 123}')
    second_report, _ = build_knowledge_base(settings, llm_provider=bad_llm)
    assert second_report.status == "failed"
    assert second_report.validation_errors

    # Previous valid knowledge base files must be untouched.
    assert settings.kb_json_path.read_text(encoding="utf-8") == original_json
    assert settings.kb_markdown_path.read_text(encoding="utf-8") == original_md
    assert settings.build_report_path.read_text(encoding="utf-8") == original_report
    assert settings.last_failed_report_path.is_file()


def test_unknown_source_reference_and_api_failure_preserve_existing_kb(
    tmp_path: Path,
) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)

    good_llm = FakeLLMProvider(structured_response=json.dumps(_valid_draft_payload()))
    assert build_knowledge_base(settings, llm_provider=good_llm)[0].status == "success"
    original_json = settings.kb_json_path.read_text(encoding="utf-8")

    # Hallucinated source filename must fail grounding validation.
    hallucinated = _valid_draft_payload()
    hallucinated["profile"]["source_refs"][0]["source_file"] = "nonexistent.pdf"
    report_hallucinated, _ = build_knowledge_base(
        settings,
        llm_provider=FakeLLMProvider(structured_response=json.dumps(hallucinated)),
    )
    assert report_hallucinated.status == "failed"
    assert any("nonexistent.pdf" in e for e in report_hallucinated.validation_errors)
    assert settings.kb_json_path.read_text(encoding="utf-8") == original_json

    # API failure must also preserve the previous KB.
    report_api_err, _ = build_knowledge_base(
        settings,
        llm_provider=FakeLLMProvider(
            raise_on_structured=LLMProviderError("Simulated 503 outage")
        ),
    )
    assert report_api_err.status == "failed"
    assert settings.kb_json_path.read_text(encoding="utf-8") == original_json


def test_chat_api_uses_consolidated_kb_without_resume_selector(tmp_path: Path) -> None:
    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)

    build_llm = FakeLLMProvider(structured_response=json.dumps(_valid_draft_payload()))
    assert build_knowledge_base(settings, llm_provider=build_llm)[0].status == "success"

    chat_llm = FakeLLMProvider(chat_response="Alex built DevTrack with React and FastAPI.")
    service = PortfolioChatService(settings, llm_provider=chat_llm)
    client = TestClient(create_app(settings=settings, chat_service=service))

    status_resp = client.get("/api/knowledge-base/status")
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    assert status_data["loaded"] is True
    assert status_data["conflict_count"] == 1
    assert set(status_data["source_files"]) == {
        "frontend_resume.pdf",
        "backend_resume.pdf",
        "fullstack_resume.pdf",
    }

    chat_resp = client.post("/api/chat", json={"message": "What projects did Alex build?"})
    assert chat_resp.status_code == 200
    body = chat_resp.json()
    assert "DevTrack" in body["reply"]
    assert "DevTrack" in chat_llm.last_system_prompt
    assert "Conflicts Flagged for Manual Review" in chat_llm.last_system_prompt

    # Passing a resume selector field must be rejected by strict Pydantic schema (`extra="forbid"`).
    rejected = client.post(
        "/api/chat",
        json={"message": "Tell me about React", "resume_type": "frontend"},
    )
    assert rejected.status_code == 422


def test_groq_strict_schema_and_auto_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify Groq strict schema conversion and automatic fallback to json_object."""
    from types import SimpleNamespace

    from app.llm.factory import create_llm_provider
    from app.llm.groq_provider import GroqProvider, to_strict_json_schema
    from app.schemas import ConsolidatedResumeDraft

    strict = to_strict_json_schema(ConsolidatedResumeDraft.model_json_schema())
    assert strict["additionalProperties"] is False
    assert set(strict["required"]) == set(strict["properties"].keys())
    for def_schema in strict.get("$defs", {}).values():
        if def_schema.get("type") == "object" and "properties" in def_schema:
            assert def_schema["additionalProperties"] is False
            assert set(def_schema["required"]) == set(def_schema["properties"].keys())
            for prop in def_schema["properties"].values():
                assert "minimum" not in prop
                assert "default" not in prop

    calls: list[dict] = []

    class FakeCompletions:
        def create(self, **kwargs):
            calls.append(kwargs)
            if kwargs["response_format"]["type"] == "json_schema":
                raise RuntimeError("Error code: 400 - model does not support strict json_schema")
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(content=json.dumps(_valid_draft_payload()))
                    )
                ]
            )

    class FakeGroqClient:
        def __init__(self, **kwargs) -> None:
            self.chat = SimpleNamespace(completions=FakeCompletions())

    fake_groq_module = SimpleNamespace(Groq=FakeGroqClient)
    monkeypatch.setitem(__import__("sys").modules, "groq", fake_groq_module)

    settings = Settings(
        llm_provider="groq",
        groq_api_key="test-key",
        groq_model="llama-3.3-70b-versatile",
        groq_structured_output_mode="auto",
        llm_max_retries=0,
    )
    provider = create_llm_provider(settings)
    assert isinstance(provider, GroqProvider)

    result = provider.generate_structured(
        system_prompt="System rules",
        user_prompt="Resume text",
        response_model=ConsolidatedResumeDraft,
    )
    assert json.loads(result)["profile"]["full_name"] == "Alex Rivera"
    assert [c["response_format"]["type"] for c in calls] == ["json_schema", "json_object"]
    assert "ConsolidatedResumeDraft" in calls[1]["messages"][0]["content"]


def test_nvidia_provider_base_url_thinking_strip_and_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify NVIDIA Integrate API uses pure httpx, configured base_url, max_tokens, and fallback."""
    import httpx

    from app.llm.factory import create_llm_provider
    from app.llm.nvidia_provider import NvidiaProvider
    from app.schemas import ConsolidatedResumeDraft

    requests_seen: list[tuple[str, dict, dict]] = []

    class FakeResponse:
        def __init__(self, status_code: int, payload: dict, text: str = "") -> None:
            self.status_code = status_code
            self._payload = payload
            self.text = text or json.dumps(payload)
            self.reason_phrase = "Bad Request" if status_code >= 400 else "OK"

        def json(self) -> dict:
            return self._payload

    class FakeHttpxClient:
        def __init__(self, **kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args) -> None:
            pass

        def post(self, url: str, headers: dict, json: dict) -> FakeResponse:
            requests_seen.append((url, headers, json))
            if "response_format" in json:
                return FakeResponse(
                    400,
                    {"error": "response_format json_object not supported"},
                    text="response_format json_object not supported",
                )
            wrapped = f"<think>planning output</think>\n{__import__('json').dumps(_valid_draft_payload())}"
            return FakeResponse(
                200,
                {
                    "choices": [
                        {
                            "finish_reason": "stop",
                            "message": {"content": wrapped},
                        }
                    ]
                },
            )

    monkeypatch.setattr(httpx, "Client", FakeHttpxClient)

    settings = Settings(
        llm_provider="nvidia",
        nvidia_api_key="nvapi-test",
        nvidia_base_url="https://integrate.api.nvidia.com/v1",
        nvidia_model="meta/llama-3.3-70b-instruct",
        nvidia_structured_output_mode="auto",
        llm_max_tokens=81920,
        llm_max_retries=0,
    )
    provider = create_llm_provider(settings)
    assert isinstance(provider, NvidiaProvider)

    result = provider.generate_structured(
        system_prompt="System rules",
        user_prompt="Resume text",
        response_model=ConsolidatedResumeDraft,
    )
    assert "<think>" not in result
    assert json.loads(result)["profile"]["full_name"] == "Alex Rivera"
    assert len(requests_seen) == 2
    assert requests_seen[0][0] == "https://integrate.api.nvidia.com/v1/chat/completions"
    assert requests_seen[0][1]["Authorization"] == "Bearer nvapi-test"
    assert requests_seen[0][2]["max_tokens"] == 81920
    assert requests_seen[0][2]["response_format"] == {"type": "json_object"}
    assert requests_seen[0][2]["chat_template_kwargs"] == {"enable_thinking": False}
    assert "response_format" not in requests_seen[1][2]


def test_nvidia_reports_reasoning_token_exhaustion(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """When a Nemotron thinking model spends max_tokens on reasoning_content, report it clearly."""
    import httpx

    from app.llm.nvidia_provider import NvidiaProvider
    from app.schemas import ConsolidatedResumeDraft

    class FakeResponse:
        status_code = 200
        text = ""
        reason_phrase = "OK"

        def json(self) -> dict:
            return {
                "usage": {"prompt_tokens": 2000, "completion_tokens": 8192},
                "choices": [
                    {
                        "finish_reason": "length",
                        "message": {"content": None, "reasoning_content": "thinking..."},
                    }
                ],
            }

    class FakeHttpxClient:
        def __init__(self, **kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args) -> None:
            pass

        def post(self, url: str, headers: dict, json: dict) -> FakeResponse:
            return FakeResponse()

    monkeypatch.setattr(httpx, "Client", FakeHttpxClient)

    provider = NvidiaProvider(
        api_key="nvapi-test",
        model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        max_tokens=81920,
        max_retries=0,
    )
    with pytest.raises(LLMProviderError, match="reasoning/thinking"):
        provider.generate_structured(
            system_prompt="System rules",
            user_prompt="Resume text",
            response_model=ConsolidatedResumeDraft,
        )


def test_v1_endpoints_resume_chat_and_jd_analyzer(tmp_path: Path) -> None:
    """Verify all /api/v1/* endpoints expected by the Next.js frontend."""
    from app.jd_analyzer import JobDescriptionAnalyzer

    settings = _make_settings(tmp_path)
    _populate_three_resumes(settings.resumes_dir)
    assert (
        build_knowledge_base(
            settings,
            llm_provider=FakeLLMProvider(
                structured_response=json.dumps(_valid_draft_payload())
            ),
        )[0].status
        == "success"
    )

    chat_payload = {
        "reply": "Alex built React dashboards and FastAPI services.",
        "evidence": ["Built React dashboards at Acme Corp."],
        "sources": [
            {
                "source_file": "frontend_resume.pdf",
                "page_number": 1,
                "excerpt": "Built React dashboards",
            },
            {
                "source_file": "hallucinated.pdf",
                "page_number": 1,
                "excerpt": "should be filtered out",
            },
        ],
    }
    chat_llm = FakeLLMProvider(structured_response=json.dumps(chat_payload))
    chat_service = PortfolioChatService(settings, llm_provider=chat_llm)

    analysis_payload = {
        "overall_match_score": 82,
        "summary": "Strong React and FastAPI overlap.",
        "matching_skills": ["React", "FastAPI", "PostgreSQL"],
        "partial_matches": ["Cloud deployment experience not detailed"],
        "missing_or_unverified": ["Kubernetes"],
        "relevant_experience_and_projects": [
            {
                "title": "DevTrack",
                "type": "project",
                "relevance": "Built with React and FastAPI.",
            }
        ],
        "improvement_suggestions": ["Clarify Kubernetes experience if applicable."],
        "resume_comparisons": [
            {
                "resume_name": "fullstack_resume.pdf",
                "match_score": 85,
                "strengths": ["Covers both React and FastAPI"],
                "gaps": ["Missing Kubernetes"],
                "notes": "Best fit for this role.",
            }
        ],
    }
    jd_llm = FakeLLMProvider(structured_response=json.dumps(analysis_payload))
    analyzer = JobDescriptionAnalyzer(
        settings, kb_loader=chat_service.get_kb_loader(), llm_provider=jd_llm
    )

    client = TestClient(
        create_app(settings=settings, chat_service=chat_service, jd_analyzer=analyzer)
    )

    # 1. GET /api/v1/health
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["knowledge_base_ready"] is True

    # 2. GET /api/v1/resume (omits raw page text from browser payload)
    resume = client.get("/api/v1/resume")
    assert resume.status_code == 200
    resume_data = resume.json()
    assert resume_data["profile"]["full_name"] == "Alex Rivera"
    assert "pages" not in resume_data["raw_sources"][0]

    # 3. POST /api/v1/chat/message (filters out unknown source citations)
    chat_resp = client.post(
        "/api/v1/chat/message",
        json={"message": "What has Alex built?", "conversation_history": []},
    )
    assert chat_resp.status_code == 200
    body = chat_resp.json()
    assert body["evidence"] == ["Built React dashboards at Acme Corp."]
    assert [s["source_file"] for s in body["sources"]] == ["frontend_resume.pdf"]

    # Rejects resume selector field
    assert (
        client.post(
            "/api/v1/chat/message",
            json={
                "message": "Hi",
                "conversation_history": [],
                "resume_type": "backend",
            },
        ).status_code
        == 422
    )

    # 4. POST /api/v1/analyze/text (without comparison strips comparisons + omits raw resumes)
    jd_no_cmp = client.post(
        "/api/v1/analyze/text",
        json={
            "job_description": "Seeking a Senior Full Stack Engineer skilled in React, FastAPI, PostgreSQL, and Kubernetes.",
            "include_resume_comparison": False,
        },
    )
    assert jd_no_cmp.status_code == 200
    assert jd_no_cmp.json()["resume_comparisons"] == []
    assert "<original_resumes>" not in jd_llm.last_user_prompt

    # 5. POST /api/v1/analyze/text (with comparison includes original resumes)
    jd_with_cmp = client.post(
        "/api/v1/analyze/text",
        json={
            "job_description": "Seeking a Senior Full Stack Engineer skilled in React, FastAPI, PostgreSQL, and Kubernetes.",
            "include_resume_comparison": True,
        },
    )
    assert jd_with_cmp.status_code == 200
    assert len(jd_with_cmp.json()["resume_comparisons"]) == 1
    assert "<original_resumes>" in jd_llm.last_user_prompt

    # 6. POST /api/v1/analyze/pdf
    pdf_path = tmp_path / "sample_jd.pdf"
    _create_pdf(
        pdf_path,
        ["Senior Full Stack Engineer role requiring React, FastAPI, and PostgreSQL experience."],
    )
    pdf_resp = client.post(
        "/api/v1/analyze/pdf",
        files={"file": ("sample_jd.pdf", pdf_path.read_bytes(), "application/pdf")},
        data={"include_resume_comparison": "false"},
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.json()["overall_match_score"] == 82

    # 7. POST /api/v1/analyze/url rejects localhost/private URLs
    bad_url = client.post(
        "/api/v1/analyze/url",
        json={"url": "http://127.0.0.1:9999/secret", "include_resume_comparison": False},
    )
    assert bad_url.status_code == 400


def test_master_profile_loader_and_reportlab_pdf_generation(tmp_path: Path) -> None:
    """Verify master_profile.md loading, JD >= 75% auto-eligibility, and ReportLab PDF download."""
    from app.jd_analyzer import JobDescriptionAnalyzer
    from app.profile_loader import ProfileLoader
    from app.resume_generator import ResumeGeneratorService

    backend_root = Path(__file__).resolve().parent.parent
    settings = Settings(
        backend_root=backend_root,
        data_dir=backend_root / "data",
        prompts_dir=backend_root / "prompts",
        resumes_dir=tmp_path / "resumes",
        knowledge_base_dir=tmp_path / "kb",
        auto_resume_threshold=75,
        llm_provider="fake",
    )

    loader = ProfileLoader(settings)
    loaded = loader.load()
    assert loaded.source_mode == "master_profile"
    assert loaded.resume_payload["profile"]["full_name"] == "Rahul Khanchandani"
    assert len(loaded.resume_payload["experience"]) == 3
    assert len(loaded.resume_payload["education"]) == 2

    tailored_payload = {
        "full_name": "Rahul Khanchandani",
        "headline": "MERN Stack Developer",
        "location": "Ahmedabad, India",
        "email": "rahul.19797@gmail.com",
        "phone": "+91 79841 37059",
        "links": [{"label": "GitHub", "url": "https://github.com/Rahul1907"}],
        "summary": "Senior full-stack engineer with 6+ years building React and Node.js applications.",
        "skills": [{"category": "MERN", "items": ["MongoDB", "Express.js", "React", "Node.js"]}],
        "experience": [
            {
                "title": "Senior Software Engineer",
                "company": "AppVentory",
                "location": "Ahmedabad, India",
                "duration": "Sep 2023 – Aug 2026",
                "bullets": ["Cut peak CPU from 90% to 30% using AWS SQS."],
                "technologies": ["Node.js", "MongoDB", "AWS SQS"],
            }
        ],
        "projects": [
            {
                "name": "Portfolio Website",
                "role": "Designer & Developer",
                "url": "https://therahulyoudontknow.vercel.app",
                "description": "Personal portfolio built with Next.js.",
                "impact": "Static export deployed on Vercel.",
                "technologies": ["Next.js", "TypeScript"],
            }
        ],
        "achievements": ["Reduced production bugs by 40% through TDD."],
        "education": [
            {
                "degree": "MSc (Information Technology)",
                "institution": "DA-IICT, Gandhinagar, India",
                "duration": "Jul 2018 – May 2020",
                "details": [],
            }
        ],
        "omitted_requirements": ["Kubernetes"],
    }

    jd_payload = {
        "overall_match_score": 84,
        "summary": "Strong MERN overlap.",
        "matching_skills": ["MongoDB", "Express.js", "React", "Node.js"],
        "partial_matches": [],
        "missing_or_unverified": ["Kubernetes"],
        "relevant_experience_and_projects": [],
        "improvement_suggestions": ["Highlight SQS pipeline metrics."],
        "resume_comparisons": [],
        "suggested_role_title": "MERN Stack Developer",
    }

    chat_payload = {
        "reply": "Sure — I can prepare a tailored MERN Stack Developer resume PDF for you.",
        "evidence": ["Built React, Node.js, Express.js, and MongoDB systems."],
        "sources": [{"source_file": "master_profile.md", "page_number": 1, "excerpt": "MongoDB"}],
        "resume_role_request": "MERN Stack Developer",
    }

    chat_svc = PortfolioChatService(
        settings,
        profile_loader=loader,
        llm_provider=FakeLLMProvider(structured_response=json.dumps(chat_payload)),
    )
    jd_svc = JobDescriptionAnalyzer(
        settings,
        profile_loader=loader,
        llm_provider=FakeLLMProvider(structured_response=json.dumps(jd_payload)),
    )
    gen_llm = FakeLLMProvider(structured_response=json.dumps(tailored_payload))
    gen_svc = ResumeGeneratorService(
        settings, profile_loader=loader, llm_provider=gen_llm
    )

    client = TestClient(
        create_app(
            settings=settings,
            chat_service=chat_svc,
            jd_analyzer=jd_svc,
            resume_generator=gen_svc,
        )
    )

    # /api/v1/health reports master_profile mode & threshold 75
    health = client.get("/api/v1/health").json()
    assert health["source_mode"] == "master_profile"
    assert health["auto_resume_threshold"] == 75

    # /api/v1/resume serves parsed master_profile.md
    resume = client.get("/api/v1/resume").json()
    assert resume["source_mode"] == "master_profile"
    assert resume["profile"]["full_name"] == "Rahul Khanchandani"

    # Chat detects resume role request
    chat_res = client.post(
        "/api/v1/chat/message",
        json={"message": "Give me a MERN stack resume", "conversation_history": []},
    ).json()
    assert chat_res["resume_role_request"] == "MERN Stack Developer"
    assert chat_res["sources"][0]["source_file"] == "master_profile.md"

    # JD >= 75% sets auto_generate_eligible=True and caches JD by analysis_id
    analysis = client.post(
        "/api/v1/analyze/text",
        json={"job_description": "Hiring a Senior MERN Stack Developer skilled in React, Node.js, MongoDB, Express.js, and Kubernetes."},
    ).json()
    assert analysis["auto_generate_eligible"] is True
    assert analysis["analysis_id"]

    # Generate PDF reusing analysis_id
    gen_res = client.post(
        "/api/v1/resume/generate",
        json={"target_role": analysis["suggested_role_title"], "analysis_id": analysis["analysis_id"]},
    )
    assert gen_res.status_code == 200
    gen_data = gen_res.json()
    assert "<job_description>" in gen_llm.last_user_prompt
    assert gen_data["tailored_resume"]["omitted_requirements"] == ["Kubernetes"]

    # Download produces valid ReportLab PDF bytes
    dl = client.get(gen_data["download_url"])
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "application/pdf"
    assert dl.content.startswith(b"%PDF-")
    assert len(dl.content) > 1000


def test_nvidia_sse_streaming_filters_think_blocks(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Verify NVIDIA SSE token streaming strips split `<think>...</think>` blocks."""
    import httpx

    from app.llm.nvidia_provider import NvidiaProvider
    from app.profile_loader import ProfileLoader

    sse_lines = [
        'data: {"choices":[{"delta":{"content":"<thi"}}]}',
        'data: {"choices":[{"delta":{"content":"nk>secret reasoning</thi"}}]}',
        'data: {"choices":[{"delta":{"content":"nk>Rahul "}}]}',
        'data: {"choices":[{"delta":{"content":"used AWS SQS."}}]}',
        "data: [DONE]",
    ]

    class FakeStreamResponse:
        status_code = 200
        reason_phrase = "OK"

        def __enter__(self):
            return self

        def __exit__(self, *args) -> None:
            pass

        def iter_lines(self):
            yield from sse_lines

    class FakeHttpxClient:
        def __init__(self, **kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args) -> None:
            pass

        def stream(self, method: str, url: str, headers: dict, json: dict):
            assert json["stream"] is True
            return FakeStreamResponse()

    monkeypatch.setattr(httpx, "Client", FakeHttpxClient)

    provider = NvidiaProvider(
        api_key="nvapi-test",
        model="nvidia/nemotron-3.5-super-vl-120b-a12b",
    )
    chunks = list(
        provider.stream_chat(
            system_prompt="Rules",
            history=[],
            user_message="AWS SQS?",
        )
    )
    combined = "".join(chunks)
    assert "<think>" not in combined
    assert "secret reasoning" not in combined
    assert combined == "Rahul used AWS SQS."

    # Verify FastAPI /api/v1/chat/stream SSE endpoint end-to-end
    backend_root = Path(__file__).resolve().parent.parent
    settings = Settings(
        backend_root=backend_root,
        data_dir=backend_root / "data",
        prompts_dir=backend_root / "prompts",
        resumes_dir=tmp_path / "resumes",
        knowledge_base_dir=tmp_path / "kb",
    )
    loader = ProfileLoader(settings)
    svc = PortfolioChatService(settings, profile_loader=loader, llm_provider=provider)
    client = TestClient(create_app(settings=settings, chat_service=svc))

    resp = client.post(
        "/api/v1/chat/stream",
        json={"message": "Give me a MERN stack resume", "conversation_history": []},
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]
    events = [
        json.loads(line[5:].strip())
        for line in resp.text.splitlines()
        if line.startswith("data:")
    ]
    assert "".join(e["text"] for e in events if e["type"] == "token") == "Rahul used AWS SQS."
    done = next(e for e in events if e["type"] == "done")
    assert done["resume_role_request"] == "MERN Stack Developer"
    assert done["sources_used"] == ["master_profile.md"]






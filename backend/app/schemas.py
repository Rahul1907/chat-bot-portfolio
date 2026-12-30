"""Pydantic v2 schemas for PDF extraction, LLM output validation, build reports, and chat.

LLM concept — Structured Outputs & Schema Validation:
Asking an LLM for "JSON" in prose is fragile: models can forget keys, rename
fields, or add markdown fences. Here we define our exact contract with Pydantic
v2 models. We pass `ConsolidatedResumeDraft.model_json_schema()` to the LLM API
(so the model is constrained to match the schema while generating tokens), and
then re-validate the returned JSON locally using `model_validate_json()`.

Notice the separation between:
- `ConsolidatedResumeDraft`: what the LLM produces (no huge raw PDF text echoed
  back, which saves output tokens and prevents transcription errors).
- `ConsolidatedResumeKB`: what we actually save to disk, combining the
  validated draft with the exact, untouched PyMuPDF raw text (`raw_sources`)
  and a deterministic flattened index of all `source_references`.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ---------------------------------------------------------------------------
# 1. Raw PDF extraction models (produced deterministically by PyMuPDF)
# ---------------------------------------------------------------------------

class ExtractedPage(BaseModel):
    """Text extracted from a single PDF page (1-indexed for human readability)."""

    model_config = ConfigDict(extra="forbid")

    page_number: int = Field(ge=1, description="1-indexed page number inside the PDF.")
    text: str = Field(description="Raw text extracted from this page by PyMuPDF.")
    char_count: int = Field(ge=0, description="Number of non-whitespace characters.")


class RawSourceDocument(BaseModel):
    """Complete untouched extraction output for one source resume PDF."""

    model_config = ConfigDict(extra="forbid")

    source_file: str = Field(description="PDF filename relative to resumes/ directory.")
    sha256: str = Field(description="SHA-256 hash of the PDF bytes for traceability.")
    page_count: int = Field(ge=0)
    total_chars: int = Field(ge=0)
    pages: list[ExtractedPage] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)

    @property
    def full_text(self) -> str:
        """Convenience helper joining all pages with clear page headers."""
        return "\n\n".join(
            f"[Page {page.page_number}]\n{page.text}" for page in self.pages
        )


# ---------------------------------------------------------------------------
# 2. Traceability & conflict models
# ---------------------------------------------------------------------------

class SourceReference(BaseModel):
    """Pointer back to an exact PDF file and page supporting a claim."""

    model_config = ConfigDict(extra="forbid")

    source_file: str = Field(description="Exact PDF filename, e.g. 'frontend_resume.pdf'.")
    page_number: int = Field(ge=1, description="1-indexed page number in the source PDF.")
    excerpt: str = Field(
        description="Short verbatim quote copied from the source PDF supporting this claim."
    )

    @field_validator("source_file", "excerpt")
    @classmethod
    def _strip_and_require_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("must not be empty")
        return cleaned


class IndexedSourceReference(SourceReference):
    """SourceReference enriched with the exact JSON path/section it supports."""

    claim_path: str = Field(
        description="Where this reference is used, e.g. 'experience[0].responsibilities[2]'."
    )


class ConflictingValue(BaseModel):
    """One side of a factual disagreement found across resumes."""

    model_config = ConfigDict(extra="forbid")

    value: str = Field(description="The claim/value stated in this resume.")
    source_file: str = Field(description="PDF filename containing this value.")
    page_number: int = Field(ge=1, description="1-indexed page number in that PDF.")
    excerpt: str = Field(description="Verbatim excerpt showing this value.")


class ConflictRecord(BaseModel):
    """A factual conflict recorded for manual review instead of silently choosing one."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(description="Short unique ID, e.g. 'conflict-1'.")
    category: Literal[
        "profile",
        "experience",
        "project",
        "skill",
        "achievement",
        "education",
        "metric",
        "date",
        "other",
    ]
    field_or_entity: str = Field(
        description="What the conflict is about, e.g. 'Acme Corp employment dates'."
    )
    description: str = Field(
        description="Clear explanation of how the resumes disagree."
    )
    values: list[ConflictingValue] = Field(
        description="All conflicting statements found across the source resumes."
    )
    needs_manual_review: bool = Field(default=True)

    @field_validator("values")
    @classmethod
    def _require_at_least_two_values(
        cls, values: list[ConflictingValue]
    ) -> list[ConflictingValue]:
        if len(values) < 2:
            raise ValueError("A conflict must list at least two differing values.")
        return values


class NormalizedTerm(BaseModel):
    """Tracks technology/terminology normalization for transparency."""

    model_config = ConfigDict(extra="forbid")

    canonical: str = Field(description="Standardized term used in the consolidated KB.")
    variants_seen: list[str] = Field(
        description="Raw variants encountered across the source PDFs."
    )
    note: str = Field(default="", description="Optional short clarification.")


# ---------------------------------------------------------------------------
# 3. Consolidated resume sections (LLM structured output contract)
# ---------------------------------------------------------------------------

class ClaimItem(BaseModel):
    """A single bullet/responsibility/highlight with explicit provenance."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(description="Consolidated, non-duplicated statement.")
    source_refs: list[SourceReference] = Field(
        description="At least one source PDF reference supporting this statement."
    )

    @field_validator("source_refs")
    @classmethod
    def _require_source_ref(cls, refs: list[SourceReference]) -> list[SourceReference]:
        if not refs:
            raise ValueError("Each claim must include at least one source reference.")
        return refs


class ProfileLink(BaseModel):
    """A URL/profile link (e.g., GitHub, LinkedIn, portfolio) found in the resumes."""

    model_config = ConfigDict(extra="forbid")

    label: str = Field(description="Link label, e.g. 'GitHub', 'LinkedIn', 'Portfolio'.")
    url: str = Field(description="Exact URL/handle as written in the resume.")
    source_refs: list[SourceReference] = Field(default_factory=list)


class ProfileInfo(BaseModel):
    """Top-level candidate identity and contact details."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None)
    headline: str | None = Field(
        default=None,
        description="Unified professional title/headline grounded in the resumes.",
    )
    summary: str | None = Field(
        default=None,
        description="Concise consolidated summary synthesizing only facts in the resumes.",
    )
    email: str | None = Field(default=None)
    phone: str | None = Field(default=None)
    location: str | None = Field(default=None)
    links: list[ProfileLink] = Field(default_factory=list)
    source_refs: list[SourceReference] = Field(default_factory=list)


class ExperienceEntry(BaseModel):
    """One consolidated work experience / role entry."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(description="Unique identifier such as 'exp-1'.")
    company: str
    title: str
    location: str | None = Field(default=None)
    start_date: str | None = Field(default=None)
    end_date: str | None = Field(default=None)
    employment_type: str | None = Field(default=None)
    responsibilities: list[ClaimItem] = Field(default_factory=list)
    technologies: list[str] = Field(
        default_factory=list,
        description="Normalized technology names explicitly tied to this role.",
    )
    source_refs: list[SourceReference] = Field(default_factory=list)


class ProjectEntry(BaseModel):
    """One consolidated personal, academic, or professional project."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(description="Unique identifier such as 'proj-1'.")
    name: str
    description: str
    role: str | None = Field(default=None)
    url: str | None = Field(default=None)
    highlights: list[ClaimItem] = Field(default_factory=list)
    technologies: list[str] = Field(default_factory=list)
    source_refs: list[SourceReference] = Field(default_factory=list)


class SkillEntry(BaseModel):
    """A single normalized skill and where it appeared."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(description="Normalized canonical skill name, e.g. 'PostgreSQL'.")
    aliases_seen: list[str] = Field(
        default_factory=list,
        description="Original spellings found in the resumes if different from `name`.",
    )
    source_refs: list[SourceReference] = Field(default_factory=list)


class SkillCategory(BaseModel):
    """Grouped skills (using a list of objects is more reliable for LLMs than dicts)."""

    model_config = ConfigDict(extra="forbid")

    category: str = Field(
        description="Category name, e.g. 'Languages', 'Frontend', 'Backend', 'Databases', 'DevOps & Cloud', 'Tools'."
    )
    items: list[SkillEntry] = Field(default_factory=list)


class AchievementEntry(BaseModel):
    """Awards, certifications, hackathon wins, publications, or notable achievements."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(description="Unique identifier such as 'ach-1'.")
    title: str
    description: str
    date: str | None = Field(default=None)
    issuer: str | None = Field(default=None)
    source_refs: list[SourceReference] = Field(default_factory=list)


class EducationEntry(BaseModel):
    """Consolidated education entry."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(description="Unique identifier such as 'edu-1'.")
    institution: str
    degree: str
    field_of_study: str | None = Field(default=None)
    start_date: str | None = Field(default=None)
    end_date: str | None = Field(default=None)
    details: list[str] = Field(default_factory=list)
    source_refs: list[SourceReference] = Field(default_factory=list)


class ConsolidatedResumeDraft(BaseModel):
    """Exact JSON schema returned by the LLM consolidation step."""

    model_config = ConfigDict(extra="forbid")

    profile: ProfileInfo
    experience: list[ExperienceEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    skills: list[SkillCategory] = Field(default_factory=list)
    achievements: list[AchievementEntry] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    normalized_terms: list[NormalizedTerm] = Field(default_factory=list)
    conflicts: list[ConflictRecord] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# 4. Final persisted Knowledge Base (LLM draft + deterministic raw traceability)
# ---------------------------------------------------------------------------

class ConsolidatedResumeKB(BaseModel):
    """Final validated document written to `knowledge_base/consolidated_resume.json`."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = "1.0.0"
    generated_at: str
    llm_provider: str
    llm_model: str

    profile: ProfileInfo
    experience: list[ExperienceEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    skills: list[SkillCategory] = Field(default_factory=list)
    achievements: list[AchievementEntry] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)

    normalized_terms: list[NormalizedTerm] = Field(default_factory=list)
    conflicts: list[ConflictRecord] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)

    # Flattened lookup of every citation across the consolidated profile.
    source_references: list[IndexedSourceReference] = Field(default_factory=list)

    # Untouched original PDF text preserved strictly for audit/traceability.
    raw_sources: list[RawSourceDocument] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# 5. Build report models (`knowledge_base/build_report.json`)
# ---------------------------------------------------------------------------

class SourceFileReport(BaseModel):
    """Extraction status summary for a single PDF discovered in `resumes/`."""

    model_config = ConfigDict(extra="forbid")

    source_file: str
    status: Literal["extracted", "empty", "error"]
    sha256: str | None = None
    page_count: int = 0
    total_chars: int = 0
    error: str | None = None
    warnings: list[str] = Field(default_factory=list)


class BuildCounts(BaseModel):
    """Quick numeric summary of what ended up in the consolidated knowledge base."""

    model_config = ConfigDict(extra="forbid")

    experience_count: int = 0
    project_count: int = 0
    skill_count: int = 0
    achievement_count: int = 0
    education_count: int = 0
    conflict_count: int = 0
    source_reference_count: int = 0


class BuildReport(BaseModel):
    """Processing report written to `knowledge_base/build_report.json`."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["success", "failed", "dry_run"]
    started_at: str
    completed_at: str
    resumes_dir: str
    output_dir: str
    llm_provider: str | None = None
    llm_model: str | None = None
    source_files: list[SourceFileReport] = Field(default_factory=list)
    extraction_errors: list[str] = Field(default_factory=list)
    validation_errors: list[str] = Field(default_factory=list)
    conflicts: list[ConflictRecord] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    counts: BuildCounts = Field(default_factory=BuildCounts)
    error_message: str | None = None


# ---------------------------------------------------------------------------
# 6. FastAPI chat request/response models (NO resume selector exposed!)
# ---------------------------------------------------------------------------

class ChatMessage(BaseModel):
    """A single previous turn in the conversation."""

    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    """Request payload for `POST /api/chat`.

    Notice there is intentionally NO `resume_type`, `profile`, or `source`
    selector here: visitors always query the single consolidated knowledge base.
    """

    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)


class ChatResponse(BaseModel):
    """Response payload for `POST /api/chat`."""

    model_config = ConfigDict(extra="forbid")

    reply: str
    knowledge_base_generated_at: str
    sources_used: list[str] = Field(default_factory=list)


class KnowledgeBaseStatusResponse(BaseModel):
    """Lightweight health/status view of the loaded consolidated knowledge base."""

    model_config = ConfigDict(extra="forbid")

    loaded: bool
    generated_at: str | None = None
    source_files: list[str] = Field(default_factory=list)
    conflict_count: int = 0
    error: str | None = None


# ---------------------------------------------------------------------------
# 7. Versioned `/api/v1/*` schemas (matching the Next.js portfolio frontend)
# ---------------------------------------------------------------------------

class V1HealthResponse(BaseModel):
    """Response for `GET /api/v1/health`."""

    model_config = ConfigDict(extra="forbid")

    status: str = "ok"
    knowledge_base_ready: bool
    generated_at: str | None = None
    source_mode: str | None = None
    auto_resume_threshold: int = 75


class V1ChatRequest(BaseModel):
    """Request payload for `POST /api/v1/chat/message` (no resume selector!)."""

    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=4000)
    conversation_history: list[ChatMessage] = Field(default_factory=list, max_length=20)


class V1ChatSource(BaseModel):
    """Compact citation returned by `/api/v1/chat/message`."""

    model_config = ConfigDict(extra="forbid")

    source_file: str
    page_number: int | None = Field(default=None, ge=1)
    excerpt: str | None = Field(default=None)


class V1ChatStructuredDraft(BaseModel):
    """Structured LLM output contract for evidence-backed chat responses."""

    model_config = ConfigDict(extra="forbid")

    reply: str
    evidence: list[str] = Field(default_factory=list)
    sources: list[V1ChatSource] = Field(default_factory=list)
    resume_role_request: str | None = Field(
        default=None,
        description="Set when the visitor asks to generate/download a role-specific resume.",
    )


class V1ChatResponse(BaseModel):
    """Response payload for `POST /api/v1/chat/message`."""

    model_config = ConfigDict(extra="forbid")

    reply: str
    evidence: list[str] = Field(default_factory=list)
    sources: list[V1ChatSource] = Field(default_factory=list)
    sources_used: list[str] = Field(default_factory=list)
    knowledge_base_generated_at: str
    resume_role_request: str | None = None


class AnalyzeTextRequest(BaseModel):
    """Request payload for `POST /api/v1/analyze/text`."""

    model_config = ConfigDict(extra="forbid")

    job_description: str = Field(min_length=20, max_length=40000)
    include_resume_comparison: bool = False


class AnalyzeUrlRequest(BaseModel):
    """Request payload for `POST /api/v1/analyze/url`."""

    model_config = ConfigDict(extra="forbid")

    url: str = Field(min_length=8, max_length=2048)
    include_resume_comparison: bool = False


class RelevantItemMatch(BaseModel):
    """One experience or project highlighted as relevant to the analyzed JD."""

    model_config = ConfigDict(extra="forbid")

    title: str
    type: Literal["experience", "project"]
    relevance: str


class ResumeVariantComparison(BaseModel):
    """Optional fit comparison against one original PDF resume (analyzer only)."""

    model_config = ConfigDict(extra="forbid")

    resume_name: str
    match_score: int = Field(ge=0, le=100)
    strengths: list[str] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)
    notes: str = ""


class JobAnalysisResult(BaseModel):
    """Validated structured response for all `/api/v1/analyze/*` endpoints."""

    model_config = ConfigDict(extra="forbid")

    overall_match_score: int = Field(ge=0, le=100)
    summary: str = ""
    matching_skills: list[str] = Field(default_factory=list)
    partial_matches: list[str] = Field(default_factory=list)
    missing_or_unverified: list[str] = Field(default_factory=list)
    relevant_experience_and_projects: list[RelevantItemMatch] = Field(
        default_factory=list
    )
    improvement_suggestions: list[str] = Field(default_factory=list)
    resume_comparisons: list[ResumeVariantComparison] = Field(default_factory=list)
    source_title: str | None = None
    analysis_id: str | None = None
    suggested_role_title: str | None = None
    auto_resume_threshold: int = 75
    auto_generate_eligible: bool = False


# ---------------------------------------------------------------------------
# 8. Role-specific tailored resume generator schemas (ReportLab PDF output)
# ---------------------------------------------------------------------------

class TailoredSkillGroup(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str
    items: list[str] = Field(default_factory=list)


class TailoredExperience(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    company: str
    location: str | None = None
    duration: str
    bullets: list[str] = Field(default_factory=list)
    technologies: list[str] = Field(default_factory=list)


class TailoredProject(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    role: str | None = None
    url: str | None = None
    description: str
    impact: str = ""
    technologies: list[str] = Field(default_factory=list)


class TailoredEducation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    degree: str
    institution: str
    duration: str
    details: list[str] = Field(default_factory=list)


class TailoredResumeLink(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: str
    url: str


class TailoredResume(BaseModel):
    """Structured output returned by the LLM and rendered deterministically to PDF."""

    model_config = ConfigDict(extra="forbid")

    full_name: str
    headline: str
    location: str | None = None
    email: str | None = None
    phone: str | None = None
    links: list[TailoredResumeLink] = Field(default_factory=list)
    summary: str
    skills: list[TailoredSkillGroup] = Field(default_factory=list)
    experience: list[TailoredExperience] = Field(default_factory=list)
    projects: list[TailoredProject] = Field(default_factory=list)
    achievements: list[str] = Field(default_factory=list)
    education: list[TailoredEducation] = Field(default_factory=list)
    omitted_requirements: list[str] = Field(
        default_factory=list,
        description="JD skills/requirements intentionally excluded because they are not in master_profile.md.",
    )


class GenerateResumeRequest(BaseModel):
    """Request payload for `POST /api/v1/resume/generate`."""

    model_config = ConfigDict(extra="forbid")

    target_role: str = Field(min_length=2, max_length=160)
    job_description: str | None = Field(default=None, max_length=35000)
    analysis_id: str | None = Field(
        default=None,
        description="Optional ID returned by /api/v1/analyze/* to reuse extracted JD text.",
    )


class GenerateResumeResponse(BaseModel):
    """Response payload for `POST /api/v1/resume/generate`."""

    model_config = ConfigDict(extra="forbid")

    resume_id: str
    filename: str
    download_url: str
    target_role: str
    tailored_resume: TailoredResume
    source_mode: str


"""Loads the single source-of-truth `backend/data/master_profile.md`.

Why one Markdown master profile?
- Zero PDF parsing errors or conflicting dates/titles across 3 tailored resumes.
- Easy to edit directly in VS Code with full 6-year context, metrics, and links.
- Deterministically parsed into structured JSON for `/api/v1/resume` (no LLM call
  needed on page loads), while the **complete raw Markdown** is passed straight
  to the LLM for chat, JD analysis, and role-specific resume generation.
- Automatically reloads whenever the file's modification time changes.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from app.config import Settings
from app.kb_loader import KnowledgeBaseLoader, KnowledgeBaseNotReadyError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class LoadedProfile:
    """Unified career profile loaded from `master_profile.md` (or fallback KB)."""

    source_mode: str  # "master_profile" | "knowledge_base"
    context_text: str  # Full text fed to the LLM
    resume_payload: dict[str, Any]  # Structured JSON served by GET /api/v1/resume
    source_files: list[str]
    generated_at: str
    raw_sources: list[Any]  # Preserved only if falling back to legacy KB
    mtime_ns: int


def _split_sections(markdown: str) -> dict[str, str]:
    """Split Markdown by level-2 (`## `) headings into `{lowercase_name: body}`."""
    sections: dict[str, str] = {}
    current_key = "_root"
    buffer: list[str] = []

    for line in markdown.splitlines():
        if line.startswith("## "):
            sections[current_key] = "\n".join(buffer).strip()
            current_key = line[3:].strip().lower()
            buffer = []
        else:
            buffer.append(line)

    sections[current_key] = "\n".join(buffer).strip()
    return sections


def _parse_kv_bullets(section_text: str) -> dict[str, str]:
    """Parse `- **Key:** Value` lines into a dict."""
    items: dict[str, str] = {}
    pattern = re.compile(r"^-\s+\*\*([^*:]+):?\*\*:?\s*(.+)$")
    for line in section_text.splitlines():
        match = pattern.match(line.strip())
        if match:
            key = match.group(1).strip().rstrip(":")
            value = match.group(2).strip()
            items[key] = value
    return items


def _strip_comments(markdown: str) -> str:
    """Remove HTML comments (`<!-- ... -->`) before parsing or sending to LLM."""
    return re.sub(r"<!--.*?-->", "", markdown, flags=re.DOTALL).strip()


def _parse_skills(section_text: str) -> list[dict[str, Any]]:
    kv = _parse_kv_bullets(section_text)
    categories: list[dict[str, Any]] = []
    # Split on commas outside parentheses so e.g. "AWS (SQS, EC2)" stays intact.
    split_pattern = re.compile(r",\s*(?![^()]*\))")
    for category, raw_list in kv.items():
        items = [
            {"name": item.strip(), "aliases_seen": [], "source_refs": []}
            for item in split_pattern.split(raw_list)
            if item.strip()
        ]
        categories.append({"category": category, "items": items})
    return categories


def _split_h3_blocks(section_text: str) -> list[tuple[str, str]]:
    """Split a section into `(heading, body)` tuples for each `### ` subsection."""
    blocks: list[tuple[str, str]] = []
    current_heading: str | None = None
    buffer: list[str] = []

    for line in section_text.splitlines():
        if line.startswith("### "):
            if current_heading is not None:
                blocks.append((current_heading, "\n".join(buffer).strip()))
            current_heading = line[4:].strip()
            buffer = []
        elif current_heading is not None:
            buffer.append(line)

    if current_heading is not None:
        blocks.append((current_heading, "\n".join(buffer).strip()))
    return blocks


def _parse_experience(section_text: str) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    kv_pattern = re.compile(r"^-\s+\*\*([^*:]+):?\*\*:?\s*(.+)$")

    for idx, (heading, body) in enumerate(_split_h3_blocks(section_text), start=1):
        parts = [p.strip() for p in heading.split("|", 1)]
        title = parts[0]
        company = parts[1] if len(parts) > 1 else ""

        duration = ""
        location = None
        technologies: list[str] = []
        responsibilities: list[dict[str, Any]] = []

        for line in body.splitlines():
            stripped = line.strip()
            if not stripped.startswith("- "):
                continue
            kv_match = kv_pattern.match(stripped)
            if kv_match:
                key = kv_match.group(1).strip().lower().rstrip(":")
                val = kv_match.group(2).strip()
                if key == "duration":
                    duration = val
                elif key == "location":
                    location = val
                elif key == "technologies":
                    technologies = [t.strip() for t in val.split(",") if t.strip()]
            else:
                bullet = stripped[2:].strip()
                if bullet:
                    responsibilities.append({"text": bullet, "source_refs": []})

        entries.append(
            {
                "id": f"exp-{idx}",
                "company": company,
                "title": title,
                "location": location,
                "duration": duration,
                "responsibilities": responsibilities,
                "technologies": technologies,
                "source_refs": [],
            }
        )
    return entries


def _parse_projects(section_text: str) -> list[dict[str, Any]]:
    projects: list[dict[str, Any]] = []
    for idx, (heading, body) in enumerate(_split_h3_blocks(section_text), start=1):
        kv = _parse_kv_bullets(body)
        tech_raw = kv.get("Technologies", "")
        technologies = [t.strip() for t in tech_raw.split(",") if t.strip()]
        impact = kv.get("Impact", "")
        projects.append(
            {
                "id": f"proj-{idx}",
                "name": heading,
                "role": kv.get("Role") or None,
                "url": kv.get("Link") or kv.get("URL") or None,
                "description": kv.get("Description", ""),
                "impact": impact,
                "highlights": ([{"text": impact, "source_refs": []}] if impact else []),
                "technologies": technologies,
                "source_refs": [],
            }
        )
    return projects


def _parse_achievements(section_text: str) -> list[dict[str, Any]]:
    kv = _parse_kv_bullets(section_text)
    return [
        {
            "id": f"ach-{idx}",
            "title": title,
            "description": desc,
            "date": None,
            "issuer": None,
            "source_refs": [],
        }
        for idx, (title, desc) in enumerate(kv.items(), start=1)
    ]


def _parse_education(section_text: str) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for idx, (heading, body) in enumerate(_split_h3_blocks(section_text), start=1):
        parts = [p.strip() for p in heading.split("|", 1)]
        degree = parts[0]
        institution = parts[1] if len(parts) > 1 else ""
        kv = _parse_kv_bullets(body)
        details = [
            line.strip()[2:].strip()
            for line in body.splitlines()
            if line.strip().startswith("- ") and not line.strip().startswith("- **")
        ]
        entries.append(
            {
                "id": f"edu-{idx}",
                "degree": degree,
                "institution": institution,
                "field_of_study": kv.get("Field") or None,
                "duration": kv.get("Duration", ""),
                "details": details,
                "source_refs": [],
            }
        )
    return entries


def parse_master_profile_markdown(raw_markdown: str, *, generated_at: str) -> dict[str, Any]:
    """Deterministically parse `master_profile.md` into the `/api/v1/resume` shape."""
    cleaned = _strip_comments(raw_markdown)
    sections = _split_sections(cleaned)

    profile_kv = _parse_kv_bullets(sections.get("profile", ""))
    links_kv = _parse_kv_bullets(sections.get("links", ""))
    summary_text = " ".join(
        line.strip()
        for line in sections.get("summary", "").splitlines()
        if line.strip()
    )

    links = [
        {"label": label, "url": url, "source_refs": []}
        for label, url in links_kv.items()
    ]

    return {
        "schema_version": "2.0.0",
        "source_mode": "master_profile",
        "generated_at": generated_at,
        "profile": {
            "full_name": profile_kv.get("Name") or "Rahul Khanchandani",
            "headline": profile_kv.get("Headline")
            or "Senior Software Engineer | Full Stack Developer",
            "summary": summary_text,
            "email": profile_kv.get("Email") or None,
            "phone": profile_kv.get("Phone") or None,
            "location": profile_kv.get("Location") or None,
            "links": links,
            "source_refs": [],
        },
        "skills": _parse_skills(sections.get("skills", "")),
        "experience": _parse_experience(sections.get("experience", "")),
        "projects": _parse_projects(sections.get("projects", "")),
        "achievements": _parse_achievements(sections.get("achievements", "")),
        "education": _parse_education(sections.get("education", "")),
        "conflicts": [],
        "raw_sources": [
            {
                "source_file": "master_profile.md",
                "page_count": 1,
                "total_chars": len(cleaned),
            }
        ],
    }


class ProfileLoader:
    """Loads `data/master_profile.md` with mtime auto-reload; falls back to legacy KB."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._kb_fallback = KnowledgeBaseLoader(settings)
        self._cached: LoadedProfile | None = None

    def load(self) -> LoadedProfile:
        profile_path = self._settings.master_profile_path
        if profile_path.is_file():
            stat = profile_path.stat()
            if (
                self._cached is not None
                and self._cached.source_mode == "master_profile"
                and self._cached.mtime_ns == stat.st_mtime_ns
            ):
                return self._cached

            raw_md = profile_path.read_text(encoding="utf-8")
            cleaned_md = _strip_comments(raw_md)
            if not cleaned_md:
                raise KnowledgeBaseNotReadyError(
                    f"Master profile file at {profile_path} is empty."
                )

            modified_iso = datetime.fromtimestamp(
                stat.st_mtime, tz=timezone.utc
            ).isoformat()
            payload = parse_master_profile_markdown(raw_md, generated_at=modified_iso)

            loaded = LoadedProfile(
                source_mode="master_profile",
                context_text=cleaned_md,
                resume_payload=payload,
                source_files=["master_profile.md"],
                generated_at=modified_iso,
                raw_sources=[],
                mtime_ns=stat.st_mtime_ns,
            )
            self._cached = loaded
            logger.info("Loaded master profile from %s (%d chars).", profile_path, len(cleaned_md))
            return loaded

        # Fallback: if master_profile.md is absent, reuse legacy consolidated KB seamlessly.
        kb_loaded = self._kb_fallback.load()
        kb = kb_loaded.kb
        payload = {
            "schema_version": kb.schema_version,
            "source_mode": "knowledge_base",
            "generated_at": kb.generated_at,
            "profile": kb.profile.model_dump(),
            "experience": [item.model_dump() for item in kb.experience],
            "projects": [item.model_dump() for item in kb.projects],
            "skills": [cat.model_dump() for cat in kb.skills],
            "achievements": [item.model_dump() for item in kb.achievements],
            "education": [item.model_dump() for item in kb.education],
            "conflicts": [c.model_dump() for c in kb.conflicts],
            "raw_sources": [
                {
                    "source_file": doc.source_file,
                    "page_count": doc.page_count,
                    "total_chars": doc.total_chars,
                }
                for doc in kb.raw_sources
            ],
        }
        return LoadedProfile(
            source_mode="knowledge_base",
            context_text=kb_loaded.context_text,
            resume_payload=payload,
            source_files=kb_loaded.source_files,
            generated_at=kb.generated_at,
            raw_sources=kb.raw_sources,
            mtime_ns=kb_loaded.mtime_ns,
        )

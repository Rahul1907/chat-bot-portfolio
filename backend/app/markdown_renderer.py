"""Deterministic renderer turning `ConsolidatedResumeKB` into Markdown.

Why render Markdown in Python instead of asking the LLM to write it?
- Zero drift: `consolidated_resume.md` and `consolidated_resume.json` are guaranteed
  to contain the exact same validated facts.
- Zero extra LLM hallucination risk or extra output tokens.
- Consistent inline source citations like `[sources: frontend.pdf p.1, backend.pdf p.2]`.
"""

from __future__ import annotations

from app.schemas import ConsolidatedResumeKB, SourceReference


def _format_refs(refs: list[SourceReference]) -> str:
    """Format unique `(source_file, page_number)` pairs as a compact citation."""
    if not refs:
        return ""
    seen: list[str] = []
    for ref in refs:
        label = f"{ref.source_file} p.{ref.page_number}"
        if label not in seen:
            seen.append(label)
    return f" _[source: {', '.join(seen)}]_"


def _format_date_range(start: str | None, end: str | None) -> str:
    if start and end:
        return f"{start} – {end}"
    if start:
        return f"{start} – Present (end date unspecified)"
    if end:
        return end
    return "Dates unspecified"


def render_consolidated_markdown(kb: ConsolidatedResumeKB) -> str:
    """Render a validated `ConsolidatedResumeKB` into human-readable Markdown."""
    lines: list[str] = []
    profile = kb.profile

    # Title & Profile
    title = profile.full_name or "Consolidated Professional Profile"
    lines.append(f"# {title}")
    lines.append("")
    if profile.headline:
        lines.append(f"**{profile.headline}**")
        lines.append("")

    contact_parts: list[str] = []
    if profile.location:
        contact_parts.append(f"Location: {profile.location}")
    if profile.email:
        contact_parts.append(f"Email: {profile.email}")
    if profile.phone:
        contact_parts.append(f"Phone: {profile.phone}")
    if contact_parts:
        lines.append(" | ".join(contact_parts))
        lines.append("")

    if profile.links:
        link_lines = [
            f"- {link.label}: {link.url}{_format_refs(link.source_refs)}"
            for link in profile.links
        ]
        lines.extend(link_lines)
        lines.append("")

    if profile.summary:
        lines.append("## Summary")
        lines.append("")
        lines.append(f"{profile.summary}{_format_refs(profile.source_refs)}")
        lines.append("")

    # Skills
    if kb.skills:
        lines.append("## Skills")
        lines.append("")
        for category in kb.skills:
            if not category.items:
                continue
            lines.append(f"### {category.category}")
            lines.append("")
            for skill in category.items:
                alias_note = (
                    f" (variants seen: {', '.join(skill.aliases_seen)})"
                    if skill.aliases_seen
                    else ""
                )
                lines.append(
                    f"- **{skill.name}**{alias_note}{_format_refs(skill.source_refs)}"
                )
            lines.append("")

    # Experience
    if kb.experience:
        lines.append("## Experience")
        lines.append("")
        for exp in kb.experience:
            date_range = _format_date_range(exp.start_date, exp.end_date)
            meta = [date_range]
            if exp.location:
                meta.append(exp.location)
            if exp.employment_type:
                meta.append(exp.employment_type)
            lines.append(
                f"### {exp.title} — {exp.company}{_format_refs(exp.source_refs)}"
            )
            lines.append(f"*{' | '.join(meta)}*")
            lines.append("")
            for item in exp.responsibilities:
                lines.append(f"- {item.text}{_format_refs(item.source_refs)}")
            if exp.technologies:
                lines.append(f"- **Technologies:** {', '.join(exp.technologies)}")
            lines.append("")

    # Projects
    if kb.projects:
        lines.append("## Projects")
        lines.append("")
        for proj in kb.projects:
            header = f"### {proj.name}"
            if proj.role:
                header += f" ({proj.role})"
            lines.append(f"{header}{_format_refs(proj.source_refs)}")
            lines.append("")
            lines.append(proj.description)
            if proj.url:
                lines.append(f"- **Link:** {proj.url}")
            for highlight in proj.highlights:
                lines.append(f"- {highlight.text}{_format_refs(highlight.source_refs)}")
            if proj.technologies:
                lines.append(f"- **Technologies:** {', '.join(proj.technologies)}")
            lines.append("")

    # Achievements
    if kb.achievements:
        lines.append("## Achievements & Certifications")
        lines.append("")
        for ach in kb.achievements:
            meta_bits = [bit for bit in (ach.issuer, ach.date) if bit]
            meta_suffix = f" ({', '.join(meta_bits)})" if meta_bits else ""
            lines.append(
                f"- **{ach.title}**{meta_suffix}: {ach.description}"
                f"{_format_refs(ach.source_refs)}"
            )
        lines.append("")

    # Education
    if kb.education:
        lines.append("## Education")
        lines.append("")
        for edu in kb.education:
            degree_line = edu.degree
            if edu.field_of_study:
                degree_line += f" in {edu.field_of_study}"
            date_range = _format_date_range(edu.start_date, edu.end_date)
            lines.append(
                f"### {degree_line} — {edu.institution}{_format_refs(edu.source_refs)}"
            )
            lines.append(f"*{date_range}*")
            for detail in edu.details:
                lines.append(f"- {detail}")
            lines.append("")

    # Conflicts (CRITICAL: surfaced transparently instead of hidden)
    if kb.conflicts:
        lines.append("## Conflicts Flagged for Manual Review")
        lines.append("")
        lines.append(
            "The following factual differences were detected across source resumes "
            "and were preserved rather than silently overwritten:"
        )
        lines.append("")
        for conflict in kb.conflicts:
            lines.append(
                f"### [{conflict.id}] {conflict.field_or_entity} (`{conflict.category}`)"
            )
            lines.append(conflict.description)
            for val in conflict.values:
                lines.append(
                    f"- **{val.value}** — `{val.source_file}` p.{val.page_number}: "
                    f"\"{val.excerpt}\""
                )
            lines.append("")

    # Normalization log
    if kb.normalized_terms:
        lines.append("## Terminology Normalization Log")
        lines.append("")
        for term in kb.normalized_terms:
            variants = ", ".join(term.variants_seen)
            note = f" — {term.note}" if term.note else ""
            lines.append(f"- **{term.canonical}** ← {variants}{note}")
        lines.append("")

    # Warnings
    if kb.warnings:
        lines.append("## Build Warnings")
        lines.append("")
        for warning in kb.warnings:
            lines.append(f"- {warning}")
        lines.append("")

    # Metadata footer
    source_names = ", ".join(doc.source_file for doc in kb.raw_sources)
    lines.append("---")
    lines.append(
        f"_Generated at `{kb.generated_at}` using `{kb.llm_provider}/{kb.llm_model}` "
        f"from: {source_names}._"
    )
    lines.append("")

    return "\n".join(lines)

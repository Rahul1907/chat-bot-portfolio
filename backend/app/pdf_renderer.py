"""Pure-Python ATS-friendly resume PDF renderer powered by ReportLab.

Why ReportLab?
- Zero system libraries (no GTK/Pango, no Chromium/Puppeteer).
- Works identically on Windows dev machines and Linux Docker containers on Render
  Free tier (512 MB RAM).
- Deterministic layout: the LLM only selects & orders truthful JSON facts, and
  Python guarantees clean typography, margins, links, and valid PDF bytes.
"""

from __future__ import annotations

import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.schemas import TailoredResume

# Crisp monochrome + subtle slate accent palette (classic ATS-safe styling)
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#4B5563")
ACCENT = colors.HexColor("#1D4ED8")
RULE = colors.HexColor("#D1D5DB")


def _safe(text: str) -> str:
    """Escape XML special chars so ReportLab `Paragraph` renders safely."""
    return escape(text or "").strip()


def _normalize_url(url: str) -> str:
    cleaned = url.strip()
    if cleaned.startswith(("http://", "https://", "mailto:")):
        return cleaned
    if "@" in cleaned and " " not in cleaned:
        return f"mailto:{cleaned}"
    return f"https://{cleaned}"


def _build_styles() -> dict[str, ParagraphStyle]:
    return {
        "name": ParagraphStyle(
            "Name",
            fontName="Helvetica-Bold",
            fontSize=19,
            leading=22,
            textColor=INK,
            alignment=TA_LEFT,
            spaceAfter=2,
        ),
        "headline": ParagraphStyle(
            "Headline",
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13.5,
            textColor=ACCENT,
            spaceAfter=4,
        ),
        "contact": ParagraphStyle(
            "Contact",
            fontName="Helvetica",
            fontSize=8.7,
            leading=12,
            textColor=MUTED,
            spaceAfter=6,
        ),
        "section": ParagraphStyle(
            "Section",
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=INK,
            spaceBefore=10,
            spaceAfter=3,
            keepWithNext=True,
        ),
        "body": ParagraphStyle(
            "Body",
            fontName="Helvetica",
            fontSize=9,
            leading=12.8,
            textColor=INK,
            spaceAfter=3,
        ),
        "role": ParagraphStyle(
            "Role",
            fontName="Helvetica-Bold",
            fontSize=9.8,
            leading=12.5,
            textColor=INK,
        ),
        "date": ParagraphStyle(
            "Date",
            fontName="Helvetica",
            fontSize=8.7,
            leading=12,
            textColor=MUTED,
            alignment=TA_RIGHT,
        ),
        "meta": ParagraphStyle(
            "Meta",
            fontName="Helvetica-Oblique",
            fontSize=8.6,
            leading=11.5,
            textColor=MUTED,
            spaceAfter=2,
        ),
        "bullet": ParagraphStyle(
            "Bullet",
            fontName="Helvetica",
            fontSize=8.85,
            leading=12.4,
            textColor=INK,
            leftIndent=11,
            firstLineIndent=-7,
            spaceAfter=2,
        ),
        "tech": ParagraphStyle(
            "Tech",
            fontName="Helvetica",
            fontSize=8.2,
            leading=11,
            textColor=MUTED,
            spaceBefore=1,
            spaceAfter=5,
        ),
    }


def _section_header(title: str, styles: dict[str, ParagraphStyle]) -> list:
    return [
        Paragraph(_safe(title.upper()), styles["section"]),
        HRFlowable(
            width="100%",
            thickness=0.6,
            color=RULE,
            spaceBefore=0,
            spaceAfter=4,
        ),
    ]


def render_tailored_resume_pdf(resume: TailoredResume) -> bytes:
    """Render a validated `TailoredResume` into downloadable ATS-friendly PDF bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=LETTER,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch,
        title=f"{resume.full_name} — {resume.headline}",
        author=resume.full_name,
    )
    styles = _build_styles()
    content_width = LETTER[0] - 1.1 * inch
    story: list = []

    # Header: Name, Headline, Contact + Links
    story.append(Paragraph(_safe(resume.full_name), styles["name"]))
    story.append(Paragraph(_safe(resume.headline), styles["headline"]))

    contact_parts: list[str] = []
    if resume.location:
        contact_parts.append(_safe(resume.location))
    if resume.email:
        mail_href = _safe(_normalize_url(resume.email))
        contact_parts.append(f'<a href="{mail_href}" color="#1D4ED8">{_safe(resume.email)}</a>')
    if resume.phone:
        contact_parts.append(_safe(resume.phone))
    for link in resume.links:
        if link.url:
            href = _safe(_normalize_url(link.url))
            label = _safe(link.label or link.url)
            contact_parts.append(f'<a href="{href}" color="#1D4ED8">{label}</a>')
    if contact_parts:
        story.append(Paragraph("  |  ".join(contact_parts), styles["contact"]))

    story.append(HRFlowable(width="100%", thickness=1.0, color=INK, spaceAfter=6))

    # Summary
    if resume.summary:
        story.extend(_section_header("Summary", styles))
        story.append(Paragraph(_safe(resume.summary), styles["body"]))

    # Technical Skills
    if resume.skills:
        story.extend(_section_header("Technical Skills", styles))
        for group in resume.skills:
            if not group.items:
                continue
            skill_text = ", ".join(_safe(item) for item in group.items)
            story.append(
                Paragraph(
                    f"<b>{_safe(group.category)}:</b> {skill_text}",
                    styles["body"],
                )
            )

    # Experience
    if resume.experience:
        story.extend(_section_header("Experience", styles))
        for exp in resume.experience:
            header_table = Table(
                [
                    [
                        Paragraph(
                            f"{_safe(exp.title)}  —  {_safe(exp.company)}",
                            styles["role"],
                        ),
                        Paragraph(_safe(exp.duration), styles["date"]),
                    ]
                ],
                colWidths=[content_width * 0.72, content_width * 0.28],
            )
            header_table.setStyle(
                TableStyle(
                    [
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LEFTPADDING", (0, 0), (-1, -1), 0),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                        ("TOPPADDING", (0, 0), (-1, -1), 2),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                    ]
                )
            )

            entry_flowables: list = [header_table]
            if exp.location:
                entry_flowables.append(Paragraph(_safe(exp.location), styles["meta"]))
            for bullet in exp.bullets:
                entry_flowables.append(
                    Paragraph(f"&bull;  {_safe(bullet)}", styles["bullet"])
                )
            if exp.technologies:
                tech_str = ", ".join(_safe(t) for t in exp.technologies)
                entry_flowables.append(
                    Paragraph(f"<b>Tech:</b> {tech_str}", styles["tech"])
                )
            else:
                entry_flowables.append(Spacer(1, 4))

            story.append(KeepTogether(entry_flowables[:3]))
            story.extend(entry_flowables[3:])

    # Projects
    if resume.projects:
        story.extend(_section_header("Projects", styles))
        for proj in resume.projects:
            title_html = _safe(proj.name)
            if proj.role:
                title_html += f" <font color='#4B5563'>({_safe(proj.role)})</font>"
            if proj.url:
                href = _safe(_normalize_url(proj.url))
                title_html += f'  <a href="{href}" color="#1D4ED8">[Link]</a>'

            proj_flowables: list = [Paragraph(title_html, styles["role"])]
            if proj.description:
                proj_flowables.append(
                    Paragraph(_safe(proj.description), styles["body"])
                )
            if proj.impact:
                proj_flowables.append(
                    Paragraph(
                        f"&bull;  <b>Impact:</b> {_safe(proj.impact)}",
                        styles["bullet"],
                    )
                )
            if proj.technologies:
                tech_str = ", ".join(_safe(t) for t in proj.technologies)
                proj_flowables.append(
                    Paragraph(f"<b>Tech:</b> {tech_str}", styles["tech"])
                )
            story.append(KeepTogether(proj_flowables))

    # Achievements
    if resume.achievements:
        story.extend(_section_header("Key Achievements", styles))
        for ach in resume.achievements:
            story.append(Paragraph(f"&bull;  {_safe(ach)}", styles["bullet"]))

    # Education
    if resume.education:
        story.extend(_section_header("Education", styles))
        for edu in resume.education:
            edu_table = Table(
                [
                    [
                        Paragraph(
                            f"{_safe(edu.degree)}  —  {_safe(edu.institution)}",
                            styles["role"],
                        ),
                        Paragraph(_safe(edu.duration), styles["date"]),
                    ]
                ],
                colWidths=[content_width * 0.72, content_width * 0.28],
            )
            edu_table.setStyle(
                TableStyle(
                    [
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LEFTPADDING", (0, 0), (-1, -1), 0),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                        ("TOPPADDING", (0, 0), (-1, -1), 2),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
                    ]
                )
            )
            story.append(edu_table)
            for detail in edu.details:
                story.append(Paragraph(f"&bull;  {_safe(detail)}", styles["bullet"]))

    doc.build(story)
    return buffer.getvalue()

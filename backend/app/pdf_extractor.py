"""Pure PyMuPDF PDF discovery and text extraction module.

This module intentionally has ZERO LLM imports or API logic. Separating
deterministic document parsing from probabilistic LLM reasoning makes it easy
to:
- Inspect raw PDF text with `--dry-run` before spending API tokens.
- Test PDF edge cases (missing folder, corrupted PDF, empty PDF) offline.
- Preserve exact untouched source text for traceability and verification.
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass, field
from pathlib import Path

import pymupdf  # PyMuPDF (modern import name; `fitz` is the legacy alias)

from app.schemas import ExtractedPage, RawSourceDocument, SourceFileReport

logger = logging.getLogger(__name__)

# Heuristic threshold for flagging possibly scanned/image-only PDFs.
LOW_TEXT_CHAR_THRESHOLD = 40


@dataclass
class ExtractionResult:
    """Bundle of successfully extracted documents, per-file reports, and errors."""

    documents: list[RawSourceDocument] = field(default_factory=list)
    file_reports: list[SourceFileReport] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def discover_pdf_files(resumes_dir: Path) -> list[Path]:
    """Automatically discover all `.pdf` files directly inside `resumes_dir`.

    Uses a case-insensitive suffix check (handles both `.pdf` and `.PDF`) and
    returns paths sorted by filename so every build processes PDFs in a
    deterministic order.
    """
    if not resumes_dir.exists():
        raise FileNotFoundError(f"Resumes directory does not exist: {resumes_dir}")
    if not resumes_dir.is_dir():
        raise NotADirectoryError(f"Resumes path is not a directory: {resumes_dir}")

    pdfs = [
        path
        for path in resumes_dir.iterdir()
        if path.is_file() and path.suffix.lower() == ".pdf"
    ]
    return sorted(pdfs, key=lambda p: p.name.lower())


def _compute_sha256(file_path: Path) -> str:
    """Compute a SHA-256 fingerprint of a PDF file so builds are traceable."""
    digest = hashlib.sha256()
    with file_path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def extract_single_pdf(file_path: Path) -> RawSourceDocument:
    """Extract page-by-page text from a single PDF using PyMuPDF.

    Raises:
        RuntimeError: If the PDF is encrypted, unreadable, or corrupted.
    """
    sha256 = _compute_sha256(file_path)
    pages: list[ExtractedPage] = []
    warnings: list[str] = []

    try:
        # `pymupdf.open` handles both parsing and resource cleanup via `with`.
        with pymupdf.open(str(file_path)) as doc:
            if doc.needs_pass:
                raise RuntimeError(
                    f"PDF '{file_path.name}' is password-protected / encrypted."
                )

            page_count = doc.page_count
            if page_count == 0:
                warnings.append(f"'{file_path.name}' contains 0 pages.")

            for index in range(page_count):
                page = doc.load_page(index)
                # `sort=True` asks PyMuPDF to order text blocks naturally top-to-bottom,
                # left-to-right, which improves reading order on multi-column resumes.
                raw_text = page.get_text("text", sort=True) or ""
                normalized_text = raw_text.replace("\r\n", "\n").replace("\r", "\n").strip()
                non_ws_chars = sum(1 for ch in normalized_text if not ch.isspace())

                if non_ws_chars == 0:
                    warnings.append(
                        f"'{file_path.name}' page {index + 1} extracted no text "
                        "(it may be blank or a scanned image)."
                    )
                elif non_ws_chars < LOW_TEXT_CHAR_THRESHOLD:
                    warnings.append(
                        f"'{file_path.name}' page {index + 1} extracted very little text "
                        f"({non_ws_chars} non-whitespace chars)."
                    )

                pages.append(
                    ExtractedPage(
                        page_number=index + 1,
                        text=normalized_text,
                        char_count=non_ws_chars,
                    )
                )
    except RuntimeError:
        raise
    except Exception as exc:
        raise RuntimeError(
            f"Failed to parse PDF '{file_path.name}' with PyMuPDF: {exc}"
        ) from exc

    total_chars = sum(page.char_count for page in pages)
    return RawSourceDocument(
        source_file=file_path.name,
        sha256=sha256,
        page_count=len(pages),
        total_chars=total_chars,
        pages=pages,
        warnings=warnings,
    )


def extract_resumes(resumes_dir: Path) -> ExtractionResult:
    """Discover and extract text from every PDF in `resumes_dir`.

    Individual corrupted or empty PDFs are recorded cleanly in `file_reports`,
    `errors`, and `warnings` instead of crashing the inspection immediately.
    The caller decides whether extraction succeeded well enough to proceed.
    """
    result = ExtractionResult()

    try:
        pdf_paths = discover_pdf_files(resumes_dir)
    except (FileNotFoundError, NotADirectoryError) as exc:
        logger.error("PDF discovery failed: %s", exc)
        result.errors.append(str(exc))
        return result

    if not pdf_paths:
        message = f"No .pdf files found in {resumes_dir}"
        logger.warning(message)
        result.errors.append(message)
        return result

    logger.info("Discovered %d PDF file(s): %s", len(pdf_paths), [p.name for p in pdf_paths])

    for pdf_path in pdf_paths:
        logger.info("Extracting text from '%s'...", pdf_path.name)
        try:
            doc = extract_single_pdf(pdf_path)
        except RuntimeError as exc:
            error_msg = str(exc)
            logger.error("Extraction error: %s", error_msg)
            result.errors.append(error_msg)
            result.file_reports.append(
                SourceFileReport(
                    source_file=pdf_path.name,
                    status="error",
                    error=error_msg,
                )
            )
            continue

        result.warnings.extend(doc.warnings)

        if doc.total_chars == 0:
            warning_msg = (
                f"'{pdf_path.name}' produced empty text after extraction "
                "(likely scanned image or blank PDF)."
            )
            logger.warning(warning_msg)
            result.warnings.append(warning_msg)
            result.file_reports.append(
                SourceFileReport(
                    source_file=doc.source_file,
                    status="empty",
                    sha256=doc.sha256,
                    page_count=doc.page_count,
                    total_chars=0,
                    warnings=doc.warnings,
                )
            )
            continue

        logger.info(
            "Extracted '%s': %d page(s), %d non-whitespace chars.",
            doc.source_file,
            doc.page_count,
            doc.total_chars,
        )
        result.documents.append(doc)
        result.file_reports.append(
            SourceFileReport(
                source_file=doc.source_file,
                status="extracted",
                sha256=doc.sha256,
                page_count=doc.page_count,
                total_chars=doc.total_chars,
                warnings=doc.warnings,
            )
        )

    return result

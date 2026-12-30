# Backend Docker image for Render Web Service (FastAPI + PyMuPDF + pre-built KB)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Create a non-root user for safer container execution.
RUN useradd --create-home --shell /bin/bash appuser

# Install dependencies first so Docker caches this layer when only code changes.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application code, prompts, master profile data, CLI scripts, and fallback KB.
# Note: `.env` is excluded by .dockerignore; configure secrets in Render Environment.
COPY app/ ./app/
COPY prompts/ ./prompts/
COPY scripts/ ./scripts/
COPY data/ ./data/
COPY knowledge_base/ ./knowledge_base/

# Ensure appuser owns the working directory (and remove any stale temp files if present).
RUN rm -rf /app/knowledge_base/.tmp_* /app/knowledge_base/last_failed_build_report.json \
    && chown -R appuser:appuser /app

USER appuser

# Render sets $PORT dynamically; default to 8000 for local Docker runs.
EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

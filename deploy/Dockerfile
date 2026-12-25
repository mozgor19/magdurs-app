FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: --require-hashes -r requirements.txt && \
    mkdir -p /data && chown 10001:10001 /data && chmod 700 /data && \
    python -c "from zoneinfo import ZoneInfo; ZoneInfo('Europe/Istanbul')"
COPY server.py production.py index.html app.js style.css manifest.webmanifest sw.js icon-*.png ./
USER 10001:10001
CMD ["python", "production.py"]


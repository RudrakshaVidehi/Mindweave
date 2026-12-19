FROM python:3.12-slim AS studio
WORKDIR /app
COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt && useradd -m studio && mkdir -p /data && chown studio /data
COPY backend ./backend
COPY frontend ./frontend
ENV MINDWEAVE_DATA=/data AGENT_STUDIO_DB=/data/bootstrap.sqlite3
USER studio
CMD ["python","-m","uvicorn","main:app","--app-dir","backend","--host","0.0.0.0","--port","8000","--proxy-headers","--forwarded-allow-ips","*"]

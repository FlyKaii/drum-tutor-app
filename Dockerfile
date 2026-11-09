FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
RUN python -c "import sys; sys.path.insert(0, 'backend'); import separation as s; [s.model_path(m) for m in s.MDX_MODELS]"
COPY frontend frontend
ENV DRUMTUTOR_DATA=/data
VOLUME /data
EXPOSE 8000
WORKDIR /app/backend
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]

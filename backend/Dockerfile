FROM python:3.11-slim

# Install system dependencies: ffmpeg, fontconfig, OpenCV runtime libs, unzip, and Deno (for yt-dlp YouTube EJS)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsm6 \
    libxext6 \
    libgl1 \
    curl \
    unzip \
    ca-certificates \
    fonts-noto-core \
    && curl -fsSL https://deno.land/install.sh | DENO_INSTALL=/usr/local sh \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python requirements
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && pip install --no-cache-dir -U "yt-dlp[default]"

# Copy source code and migrations
COPY . .

# Ensure storage directories exist
RUN mkdir -p storage/uploads storage/clips storage/thumbnails

EXPOSE 5000

ENV PORT=5000
ENV PYTHONUNBUFFERED=1

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-5000}"]

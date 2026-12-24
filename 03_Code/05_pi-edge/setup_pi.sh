#!/usr/bin/env bash
# One-shot setup for the Raspberry Pi 4 All-in-One Edge Server (Debian Bookworm ARM64).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

echo "==> Installing system packages for audio & venv..."
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  python3-venv python3-dev ffmpeg libsndfile1 libportaudio2 curl

if [ ! -d venv ]; then
  echo "==> Creating venv..."
  python3 -m venv venv
fi

echo "==> Installing lean Pi 4 Python dependencies (no PyTorch/Silero)..."
venv/bin/python -m pip install --upgrade pip
venv/bin/pip install -r requirements-pi.txt

echo "==> Downloading both Piper voices (vi_VN-vais1000-medium + en_US-amy-medium)..."
(cd ../01_audio-agent && "$HERE/venv/bin/python" download_models.py --all)

if ! command -v ollama >/dev/null 2>&1; then
  echo "==> Installing Ollama..."
  curl -fsSL https://ollama.com/install.sh | sh
fi

echo "==> Pulling qwen2.5:0.5b for Pi 4 (4 GB RAM)..."
ollama pull qwen2.5:0.5b || echo "  (skip: start ollama service then run 'ollama pull qwen2.5:0.5b')"

cat <<'EOF'

================================================================
 Hoàn tất cài đặt Raspberry Pi 4 All-in-One Edge!

 Chạy thủ công:
   cd 03_Code/05_pi-edge
   QUEUE_DB_PATH=~/sensors/gateway/queue.db OLLAMA_KEEP_ALIVE=-1 venv/bin/python pi_server.py

 Bật HTTPS trên Tailscale (cho phép trình duyệt dùng micro):
   sudo tailscale serve --bg 8000

 Chạy thuần offline (không gửi lên AWS):
   SYNC_TO_AWS=0  # đặt trong cron của ~/sensors/gateway/upload.py

 (Tùy chọn) Bật Chronos-Bolt-Tiny Tier 2:
   venv/bin/pip install -r requirements-chronos.txt
   ENABLE_CHRONOS=1 venv/bin/python pi_server.py
================================================================
EOF

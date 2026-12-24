# Raspberry Pi 4 All-in-One Edge Mode (`03_Code/05_pi-edge/`)

Phiên bản đóng gói **tất cả trong một** chạy trực tiếp trên **Raspberry Pi 4 (4 GB RAM, ARM64)** để vận hành hoàn chỉnh không phụ thuộc 100% vào AWS/EC2: **thu nhận BLE → SQLite → Web Dashboard (VI/EN) → Phân tích sức khỏe → STT + LLM + TTS cục bộ**.

## Kiến trúc

```text
Muse 2 ─┐
H303  ──┼─ BLE ─► gateway.py ──► queue.db (SQLite)
YX110 ─┘                              │
                                      ▼
                     pi_server.py (FastAPI :8000)
                     ├── Web Dashboard: 03_Code/03_web-app/ + /config.js động
                     ├── Local Data API: /sessions, /measurements, /vitals/daily, /vitals/latest
                     ├── Health Models (health_analyzer.py):
                     │     Tier 1: Clinical-Thresholds + Jump-Guard + overall_score (~5 ms, 0 PyTorch)
                     │     Tier 2 (tùy chọn): Chronos-Bolt-Tiny + Ollama qwen2.5:0.5b
                     └── Voice Agent cục bộ (tùy chọn, /api/config + /ws):
                           faster-whisper (tiny, int8, beam=1) → Ollama (qwen2.5:0.5b) → Piper (vi/en)
                                      │
                             Tailscale Serve HTTPS / LAN
```

Chế độ Cloud AWS vẫn giữ nguyên 100%: trên Pi đặt `SYNC_TO_AWS=0` trong cron `upload.py` để chạy thuần offline, hoặc để mặc định `SYNC_TO_AWS=1` để đồng bộ song song lên AWS.

## Ngân sách RAM trên Pi 4 (4 GB)

| Thành phần | RAM ước tính | Độ trễ / lượt (Cortex-A72) |
|---|---:|---:|
| Raspberry Pi OS + BlueZ + `gateway.py` + `pi_server.py` | ~550–700 MB | Nền |
| `health_analyzer.py` (Tier 1, thuần Python) | < 20 MB | **~5 ms** |
| `faster-whisper` (`tiny`, int8, `beam=1`, 3 threads) | ~200 MB | ~2–4 s |
| `Ollama` + `qwen2.5:0.5b` (Q4_K_M, `KEEP_ALIVE=-1`) | ~650–800 MB | ~3–6 s |
| `Piper TTS` (`vi_VN-vais1000-medium` / `en_US-amy-medium`) | ~120 MB | ~0,5–1,0 s |
| **Tổng (STT + LLM + TTS + Health + Dashboard)** | **~1,5–1,8 GB / 4 GB** | **~6–11 s** |

*(Khuyến nghị giữ nguyên `qwen2.5:0.5b` và không cài `torch`/Silero để tránh swap; `Chronos-Bolt-Tiny` là tùy chọn bật bằng `requirements-chronos.txt` + `ENABLE_CHRONOS=1`.)*

## Cài đặt nhanh trên Pi 4

```bash
cd ~/HCMUT-Project/03_Code/05_pi-edge
bash setup_pi.sh
```

## Chạy hệ thống

```bash
# Terminal 1: thu nhận cảm biến BLE (giữ nguyên như cũ)
cd ~/sensors/gateway
venv/bin/python gateway.py --minutes 3

# Terminal 2: bật Web Dashboard + Health Analyzer + Voice Agent trên cổng 8000
cd ~/HCMUT-Project/03_Code/05_pi-edge
QUEUE_DB_PATH=~/sensors/gateway/queue.db OLLAMA_KEEP_ALIVE=-1 venv/bin/python pi_server.py

# Cấp HTTPS qua Tailscale (cần thiết để trình duyệt bật micro)
sudo tailscale serve --bg 8000
```

Nếu chưa cài thư viện giọng nói hoặc muốn chạy siêu nhẹ (chỉ Web + Health Analyzer):

```bash
ENABLE_VOICE=0 QUEUE_DB_PATH=~/sensors/gateway/queue.db python3 pi_server.py
```

## API cục bộ

| Endpoint | Mô tả |
|---|---|
| `GET /config.js` | Cấu hình same-origin (`API_URL=''`, `AGENT_URL=''`, `EDGE_MODE='pi4'`) |
| `GET /sessions?limit=N` | Đọc phiên từ `queue.db`, tự tính `overall_score` nếu còn bằng `0` (`limit` sai trả `400`) |
| `GET /measurements?limit=N` | Đọc số đo SpO₂ YX110 từ `queue.db` (`limit` sai trả `400`) |
| `GET /vitals/daily?date=YYYY-MM-DD` | Tổng hợp ngày giờ Việt Nam (UTC+7) tức thì từ `queue.db` |
| `GET /vitals/latest` | Nhịp tim và SpO₂ mới nhất |
| `GET /api/analysis?lang=vi&llm=0&chronos=0` | Chạy phát hiện bất thường + `overall_score` + bullet báo cáo (`llm=1` gọi Ollama) |
| `POST /api/analysis` | Chạy phân tích trên JSON tùy ý (`sessions`, `measurements`, `lang`, `llm`, `chronos`) |
| `GET /api/health` | Trạng thái DB, Voice Agent, Ollama, Chronos, Gateway BLE |
| `GET /api/devices` | Trạng thái kết nối trực tiếp của Muse 2, Magene H303, Yuwell YX110 |
| `POST /api/devices/connect` | Bật/kết nối 1 hoặc nhiều cảm biến (`{"device": "h303"}` hoặc `{"devices": [...]}`) |
| `POST /api/devices/disconnect` | Ngắt 1 cảm biến hoặc dừng & lưu phiên (`{"device": "all"}`) |
| `POST /api/voice/toggle` | Bật/tắt Voice Agent cục bộ (`{"enabled": true/false}`, tắt sẽ giải phóng RAM Whisper/Piper/Ollama) |
| `POST /api/system/restart` | Lưu phiên BLE đang chạy (nếu có) và gửi `SIGTERM` để `systemd` khởi động lại server |
| `GET /api/config` & `WS /ws` | Tương thích trực tiếp với Voice Agent trong Web Dashboard (`503` nếu tắt Voice) |

## Tự khởi động cùng Pi 4 (`systemd`, không cần mở CLI)

```bash
sudo tee /etc/systemd/system/pi-edge.service > /dev/null <<'EOF'
[Unit]
Description=Health Hub Raspberry Pi 4 All-in-One Edge Server
After=network-online.target bluetooth.target ollama.service
Wants=network-online.target

[Service]
Type=simple
User=hdung274520
WorkingDirectory=/home/hdung274520/HCMUT-Project/03_Code/05_pi-edge
Environment=QUEUE_DB_PATH=/home/hdung274520/sensors/gateway/queue.db
Environment=OLLAMA_KEEP_ALIVE=-1
ExecStart=/home/hdung274520/HCMUT-Project/03_Code/05_pi-edge/venv/bin/python pi_server.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now pi-edge.service
```

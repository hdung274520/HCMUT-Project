# Kiến trúc Hệ thống & Pipeline Xử lý (Thực tế Tuần 48)

Tài liệu này mô tả đúng kiến trúc **đang vận hành** của đồ án tính đến Tuần 48 (29/11/2026), đồng thời ghi lại quá trình tiến hóa so với thiết kế ban đầu (Hè 2026) và hướng mở rộng chế độ độc lập trên Raspberry Pi 4.

> **Lưu ý thiết kế:** Hệ thống **không có thiết bị đeo nền 24/7**. Dữ liệu chỉ được thu khi người dùng chủ động đeo Muse 2 / Magene H303 hoặc kẹp Yuwell YX110. Các chỉ số theo ngày do AWS tổng hợp từ các phiên và số đo thực tế; trường chưa đo được bỏ trống/hiển thị `--`, tuyệt đối không điền giá trị giả.

---

## 1. Tổng quan 4 lớp và sơ đồ kiến trúc thực tế

1. **Thiết bị đeo (BLE):** Muse 2 (EEG 4 kênh + PPG), Magene H303 (ECG HR + RR), Yuwell YX110 (SpO₂ + mạch spot-check).
2. **Thiết bị biên Raspberry Pi 4 (4 GB RAM):** cổng dữ liệu duy nhất thu 3 thiết bị đồng thời qua `bleak`, tính đặc trưng biên, lưu hàng đợi SQLite offline và gửi định kỳ lên AWS.
3. **AWS Cloud Backend & Voice Agent (`ap-southeast-1`):** REST API serverless (API Gateway + Lambda + DynamoDB + S3) lưu trữ và tổng hợp hằng đêm; máy ảo EC2 (`m7i-flex.large`, Docker Compose + Tailscale Funnel) chạy trợ lý giọng nói.
4. **Web Dashboard (GitHub Pages):** giao diện HTML/CSS/JS thuần, đọc API `GET` công khai để hiển thị số liệu thật kể cả khi EC2 tắt, và kết nối WebSocket tới EC2 khi EC2 bật.

```mermaid
flowchart LR
    M["Muse 2 (EEG + PPG)"] -->|"BLE 0xFE8D"| GW
    H["Magene H303 (ECG)"] -->|"BLE 0x180D"| GW
    Y["Yuwell YX110 (SpO2)"] -->|"BLE 0xFFE0"| GW

    subgraph Pi["Raspberry Pi 4 (Edge Gateway)"]
        GW["gateway.py (bleak + asyncio)"] --> FE["features.py (72 EEG, PPG, HRV)"]
        FE --> Q[("queue.db (SQLite)")]
        GW --> RAW["sessions/*.jsonl"]
        Q --> UP["upload.py (cron 1 phút)"]
        RAW --> UP
    end

    UP -->|"HTTPS POST (x-api-key)"| APIGW["API Gateway"]
    UP -->|"PUT .jsonl.gz (presigned URL)"| S3[("S3 RawDataBucket (private, AES256)")]

    subgraph AWS["AWS Serverless (SAM)"]
        APIGW --> LS["sessions.py"]
        APIGW --> LM["measurements.py"]
        APIGW --> LD["daily.py"]
        EB["EventBridge (00:05 UTC+7)"] --> LD
        LS --> DDB1[("Sessions")]
        LM --> DDB2[("SpotMeasurements")]
        LD --> DDB3[("DailyVitals")]
        LD -.->|"đọc 2 ngày gần nhất"| DDB1
        LD -.->|"đọc 2 ngày gần nhất"| DDB2
    end

    APIGW -->|"HTTPS GET công khai"| WEB["Web Dashboard (GitHub Pages)"]

    subgraph EC2["AWS EC2 m7i-flex.large (Docker + Tailscale Funnel)"]
        WS["server.py (FastAPI /ws, kiểm tra Origin)"] --> STT["faster-distil-whisper-small.en"]
        STT --> LLM["Ollama qwen2.5:1.5b"]
        LLM --> TTS["Piper en_US-amy-medium"]
    end

    WEB <-->|"WSS PCM16 16 kHz + Prompt B"| WS
```

---

## 2. Chi tiết từng khối đang vận hành

### 2.1. Thiết bị biên Raspberry Pi 4 (`04_Data/gateway/`)

- **`gateway.py`:** một tiến trình `asyncio` kết nối cả 3 thiết bị bằng `bleak` (tuần tự hóa quét bằng `scan_lock`, tự kết nối lại sau `2 s`), ghi từng gói thô ra `sessions/<id>.jsonl`, mỗi giây tính đặc trưng qua `features.py` và lưu vào SQLite `queue.db` (khóa duy nhất `kind:source:ts` để gửi lại không tạo bản trùng). Khi kết thúc phiên, `save_summary()` tạo tóm tắt theo schema `active_session_schema.json` và bỏ qua phiên lỗi `HR = 0`.
- **`upload.py` (chạy cron mỗi phút):**
  - Đẩy phiên mới (`sent=0`) lên `POST /sessions` (lỗi `4xx` trừ `401/403/429` đánh `sent=-1` để không lặp vô hạn) và lô tối đa `100` mẫu SpO₂ lên `POST /measurements`.
  - Với phiên đã gửi (`sent=1`), nén `.jsonl` thành `.jsonl.gz`, xin presigned PUT URL qua `POST /sessions/raw-url`, tải thẳng lên S3 và **chỉ xóa file cục bộ khi S3 trả HTTP `2xx`**, sau đó cập nhật `raw_data_s3_key` (bỏ qua re-POST nếu là phiên cũ `HR = 0`).
- **Kiểm chứng thực tế:** ngắt Wi-Fi thật trên Pi (phiên `20261117_223808`) gửi bù đúng 1 lần khi có mạng; nén S3 đạt `13,20 MB → 2,13 MB` (**16,2%**) trên 7 file thô (Tuần 48 T4).

### 2.2. AWS Cloud Backend (`03_Code/02_aws-services/`, SAM)

**Lưu trữ (DynamoDB + S3):**

| Tài nguyên | Khóa / Cấu hình | Schema | Vai trò |
|---|---|---|---|
| DynamoDB `Sessions` | `user_id` + `timestamp_start` | `active_session_schema.json` | Tóm tắt phiên đo và `metadata.raw_data_s3_key` |
| DynamoDB `SpotMeasurements` | `user_id` + `timestamp` | `spot_measurement_schema.json` | Các lần đo SpO₂ + mạch từ YX110 |
| DynamoDB `DailyVitals` | `user_id` + `date` (UTC+7) | `daily_vitals_schema.json` | Tổng hợp hằng đêm lúc `00:05 Asia/Ho_Chi_Minh` |
| S3 `RawDataBucket` | Private, chặn public, SSE-AES256 | `.jsonl.gz` | Lưu trữ dài hạn dữ liệu thô (`raw/<user_id>/<date>/<session_id>.jsonl.gz`) |

**REST API (`template.yaml`):**

| Endpoint | Xác thực | Chức năng |
|---|---|---|
| `POST /sessions` | `x-api-key` | Kiểm tra schema và lưu/cập nhật tóm tắt phiên (idempotent theo `timestamp_start`) |
| `POST /sessions/raw-url` | `x-api-key` | Sinh presigned PUT URL regional SigV4 (`ap-southeast-1`, hạn 15 phút) |
| `GET /sessions?limit=N` | Công khai | Trả các phiên mới nhất cho Web Dashboard |
| `POST /measurements` | `x-api-key` | Lưu lô số đo YX110, trả riêng danh sách `rejected` |
| `GET /measurements?limit=N` | Công khai | Trả các số đo gần nhất |
| `GET /vitals/daily?date=YYYY-MM-DD` | Công khai | Trả tổng hợp 1 ngày (không truyền `date` thì trả ngày mới nhất) |
| `GET /vitals/latest` | Công khai | Trả nhịp tim và SpO₂ gần nhất kèm `source_device` và thời điểm đo |

- **Tổng hợp hằng đêm (`daily.py`):** EventBridge gọi lúc `00:05` giờ Việt Nam, tính lại **2 ngày gần nhất** để không bỏ sót phiên đo gửi bù sau nửa đêm.
- **Bảo mật hiện tại:** các route `POST` bắt buộc `x-api-key` (Pi giữ trong biến môi trường `~/.sensors_env`, không commit). Các route `GET` mở công khai để GitHub Pages đọc dữ liệu không lộ khóa *(chỉ dùng dữ liệu thử 1 người `USER_ID = "demo"`; điểm này đã báo để xin ý kiến GVHD)*. Hai bản JSON Schema ở `04_Data/schemas/` và `03_Code/02_aws-services/src/` được CI kiểm tra giống hệt byte-by-byte.

### 2.3. Quy tắc Hợp nhất cảm biến (Sensor Fusion)

| Chỉ số | Ưu tiên 1 | Ưu tiên 2 | Ưu tiên 3 | Trạng thái hiện tại |
|---|---|---|---|---|
| Nhịp tim (HR) | `magene_h303` (ECG) | `muse2_ppg` | `yuwell_yx110` | Hoạt động ổn định (H303 lệch `< 0,3 BPM` so với YX110) |
| HRV (RMSSD) | `magene_h303` | — | — | **Tạm ẩn (`--`)** do H303 lặp RR ở `2 Hz` |
| SpO₂ | `yuwell_yx110` | — | — | Spot-check; `daily.py` gộp 1 điểm/phút |
| `overall_score` | — | — | — | Đang bằng `0`; chờ GVHD chốt đề xuất T2 Tuần 48 |

### 2.4. Trợ lý Giọng nói (`03_Code/01_audio-agent/` trên AWS EC2)

- **Triển khai:** chạy 2 container Docker (`ollama` + `agent`) trên EC2 `m7i-flex.large` (2 vCPU, 8 GB RAM, chỉ bật khi dùng/demo, `restart: unless-stopped`). Mở HTTPS/WSS công khai qua **Tailscale Funnel**, không mở cổng Internet trên tường lửa EC2.
- **Luồng xử lý một lượt nói:**
  1. Trình duyệt dựng sẵn **system prompt dạng liệt kê sự thật (Prompt B)** từ dữ liệu AWS (`buildSystemInstruction()` trong [app.js](file:///home/hdung274520/HCMUT-Project/03_Code/03_web-app/app.js#L194-L250)), kể cả ghi rõ `"Blood pressure: not measured"`, rồi gửi qua WebSocket `/ws`.
  2. `server.py` kiểm tra header `Origin` theo `ALLOWED_ORIGINS` (cho phép GitHub Pages, `localhost:5500`, host EC2), nhận âm thanh PCM16 `16 kHz` và phát hiện lượt nói bằng VAD.
  3. **STT:** `faster-distil-whisper-small.en` (`int8`, `beam_size=1`, `initial_prompt="SpO2, heart rate, HRV, blood oxygen, sleep score, EEG."`).
  4. **LLM:** `qwen2.5:1.5b` qua Ollama (`OLLAMA_KEEP_ALIVE=-1` giữ sẵn trong RAM; đạt 9/9 câu đúng trong kiểm thử chống bịa số Tuần 46).
  5. **TTS:** Piper (`en_US-amy-medium`, ONNX).
- **Hiệu năng đo thực tế (Tuần 47, 10 câu trên EC2):** trung vị **`4,34 s/lượt`** (STT `2,49 s`, LLM `1,64 s`, TTS `0,23 s`), nhận dạng đúng `9/10` câu. Khi EC2 tắt, Web trên Pages kiểm tra `/api/config` (timeout `3 s`) và tự ẩn nút micro.

### 2.5. Phân tích bất thường & Báo cáo tự động (`03_Code/04_vitals-analysis/`, Tuần 48 T1)

Trên dữ liệu thật AWS (5 phiên H303, 543 số đo YX110, chưa dùng EEG), kiến trúc đề xuất xin ý kiến GVHD là:

- **Phát hiện bất thường:** tổ hợp **`Clinical-Thresholds + Chronos-Bolt-Tiny`** đạt `0` báo nhầm trên 543 điểm thật khỏe mạnh (Suite A), `F1 = 0,905` và bắt `6/6` sự kiện (Suite B) trong **`0,31–0,37 s`** trên CPU.
- **Tạo báo cáo lai (Hybrid):** mẫu câu/bảng xác định bằng Python cho toàn bộ số liệu và sự kiện (0% bịa số), kết hợp `Qwen2.5-1.5B-Instruct` viết đoạn nhận xét ngắn.

---

## 3. Tiến hóa so với thiết kế ban đầu (Hè 2026)

| Hạng mục | Thiết kế ban đầu (cũ) | Thực tế Tuần 48 | Lý do thay đổi |
|---|---|---|---|
| Đọc Muse 2 | BrainFlow | `bleak` + decoder thuần Python (`04_Data/muse2/decode.py`) | Tránh biên dịch C++ trên ARM64, kiểm soát trực tiếp preset và dữ liệu thô |
| Nơi chạy Voice Agent | Trực tiếp trên Raspberry Pi 4 | AWS EC2 `m7i-flex.large` (Docker + Tailscale Funnel) | Đạt độ trễ thấp hơn (`4,34 s`) và chạy được LLM `1.5B` (tránh `0.5B` bịa số) |
| Stack STT / LLM / TTS | Vosk + Gemini 1.5 Flash + Piper (vi) | `faster-distil-whisper-small.en` + Ollama `qwen2.5:1.5b` + Piper (en) | 100% local trên EC2, không phụ thuộc hạn ngạch API LLM ngoài |
| Đưa dữ liệu vào LLM | Function/Tool Calling | Trình duyệt dựng system prompt (Prompt B) | Đơn giản, ổn định cho model nhỏ (9/9 đúng khi liệt kê thẳng sự thật) |
| Số bảng DynamoDB & MQTT | 5 bảng + AWS IoT Core MQTT | 3 bảng + S3 `RawDataBucket` (không MQTT) | Làm theo lát cắt dọc tối giản, bỏ thành phần chưa có dữ liệu thật |
| Định tuyến API | `/daily-vitals`, `/profile`, `/assistant-logs`; `/sessions` trả presigned URL | `/vitals/daily`, `/vitals/latest`, `/sessions/raw-url` riêng | Gọn nhẹ, khớp trực tiếp với nhu cầu của Web và `upload.py` |
| Xác thực & bảo mật | Cognito + chứng chỉ IoT Core | `POST` dùng `x-api-key`, `GET` công khai, `/ws` kiểm tra `Origin` | Cho phép GitHub Pages chạy dữ liệu thật mà không lộ khóa *(đã thử rồi gỡ Cognito ở Tuần 47)* |
| Phạm vi giấc ngủ & thư mục | Dự kiến `03_mobile-app/`, `06_Models/`, `07_Experiments/` | Đề xuất **không làm** phân giai đoạn giấc ngủ (T2); thêm `03_Code/04_vitals-analysis/` | Muse 2 pin ~4–5 h, YX110 spot-check, không có nhãn PSG chuẩn |

---

## 4. Chế độ Độc lập trên Raspberry Pi 4 (`03_Code/05_pi-edge/`)

Để kết thúc đồ án với phiên bản chạy **hoàn toàn trên Raspberry Pi 4 (4 GB RAM, ARM64)** mà không phụ thuộc 100% vào AWS/EC2, thư mục `03_Code/05_pi-edge/` đóng gói sẵn bản **All-in-One Edge** (giữ nguyên chế độ Cloud AWS song song):

- **`pi_server.py` (FastAPI `:8000`):** đọc trực tiếp `~/sensors/gateway/queue.db`, cung cấp đầy đủ 4 route `GET /sessions`, `/measurements`, `/vitals/daily`, `/vitals/latest` (validate `limit` trả `400`), `/api/analysis`, `/api/health`, `/config.js` động (`EDGE_MODE='pi4'`), phục vụ thẳng `03_Code/03_web-app/` (song ngữ VI/EN) qua Tailscale Serve HTTPS/LAN.
- **`health_analyzer.py`:** Tier 1 chạy mặc định thuần Python (~`5 ms`, 0 PyTorch) cài đặt phát hiện bất thường **`Clinical-Thresholds + Jump-Guard`**, tính **`overall_score`** (Đề xuất T2 Phương án 1 & 2) và sinh nhận định xác định; Tier 2 (tùy chọn `ENABLE_CHRONOS=1`) ghép thêm **`Chronos-Bolt-Tiny`** và tóm tắt qua **Ollama cục bộ**.
- **Voice Agent cục bộ trên Pi 4:** dùng cấu hình nhẹ (`faster-whisper` `tiny` + Ollama `qwen2.5:0.5b` + Piper `vi_VN-vais1000-medium` / `en_US-amy-medium`, bỏ `torch`/Silero), ngân sách khoảng `1,5–1,8 GB / 4 GB` RAM, độ trễ ước tính `6–11 s/lượt`.
- **Chuyển chế độ Offline/Dual-Mode:** [upload.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/upload.py) hỗ trợ `SYNC_TO_AWS=0` để tắt đồng bộ lên AWS khi chạy thuần Pi 4.

---

## 5. Cấu trúc thư mục thực tế và tài liệu liên quan

```text
HCMUT-Project/
├── CLAUDE.md                        # Hướng dẫn kiến trúc & lệnh nhanh
├── device_constraints.yaml          # Thông số phần cứng PC/Pi 4 & cảm biến
├── 00_Tasks/                        # Kế hoạch tuần (01–09_W48) và 99_Backlog.md
├── 01_Documents/                    # Sách How to Read an EEG (Jadeja, 2021) & bài báo AETA 2025
├── 02_Outputs/
│   ├── report/                      # Báo cáo tiến độ Tuần 45–48
│   ├── theory/                      # Lý thuyết: 01_Pipeline, 02_Conda, 03_CLI, 04_Biomedical_Signals_and_DSP, 05_Bluetooth_BLE_and_Device_Protocols
│   ├── w48_t1_model_comparison.md   # Benchmark detect bất thường & LLM (Tuần 48 T1)
│   └── w48_t2_overall_score_and_sleep_scope.md  # Đề xuất overall_score & giấc ngủ (Tuần 48 T2)
├── 03_Code/
│   ├── validate_schemas.py          # Kiểm tra schema & đồng bộ 2 bản (chạy trên CI)
│   ├── 01_audio-agent/              # Voice Agent FastAPI + Docker Compose (EC2)
│   ├── 02_aws-services/             # AWS SAM (API Gateway, 3 Lambda, 3 DynamoDB, S3)
│   ├── 03_web-app/                  # Web Dashboard (HTML/CSS/JS thuần, GitHub Pages, VI/EN)
│   ├── 04_vitals-analysis/          # Script & kết quả benchmark T1 Tuần 48
│   └── 05_pi-edge/                  # Bản All-in-One Edge chạy trên Raspberry Pi 4 (API + Models + Voice)
└── 04_Data/
    ├── gateway/                     # gateway.py, features.py, session.py, upload.py
    ├── muse2/                       # decode.py & dashboard kiểm thử Muse 2
    ├── magene_h303/                 # Parser 0x2A37 & dashboard kiểm thử H303
    ├── yuwell_yx110/                # Parser 0xFFE4 & dashboard kiểm thử YX110
    └── schemas/                     # 5 JSON Schema gốc (hợp đồng dữ liệu)
```

**Tài liệu lý thuyết liên quan trong cùng thư mục:**
- [04_Biomedical_Signals_and_DSP.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/theory/04_Biomedical_Signals_and_DSP.md): sóng não EEG, 10–20, nhiễu, lọc Notch/HP, Welch PSD, 72 đặc trưng, ECG/HRV, PPG, SpO₂.
- [05_Bluetooth_BLE_and_Device_Protocols.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/theory/05_Bluetooth_BLE_and_Device_Protocols.md): nguyên lý BLE (GAP/GATT/Notify), `bleak` + BlueZ + `scan_lock`, giao thức 3 thiết bị.
- [02_Conda.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/theory/02_Conda.md) & [03_CLI.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/theory/03_CLI.md): tài liệu công cụ môi trường và dòng lệnh.

# Cơ sở Lý thuyết Bluetooth Low Energy (BLE) và Giao thức 3 Thiết bị Đeo

Tài liệu này giải thích cơ chế kết nối BLE từ tầng giao thức tới ngăn xếp phần mềm trên Raspberry Pi 4 và đặc tả gói tin thực tế của **Muse 2**, **Magene H303**, **Yuwell YX110** khớp với mã nguồn trong `04_Data/`.

---

## 1. Nguyên lý hoạt động của Bluetooth Low Energy (BLE)

### 1.1. So sánh ngắn gọn Bluetooth Classic (BR/EDR) và BLE

- Cả hai cùng hoạt động trên băng tần **2,4 GHz ISM**, nhưng **BLE** chia băng tần thành **40 kênh** (mỗi kênh rộng `2 MHz`): **3 kênh quảng bá** (*Advertising*: `37, 38, 39`) đặt tránh các kênh Wi-Fi phổ biến (`1, 6, 11`), và **37 kênh dữ liệu** nhảy tần thích ứng (*Adaptive Frequency Hopping – AFH*).
- Bluetooth Classic tối ưu cho luồng băng thông liên tục cao (như âm thanh A2DP), trong khi BLE tối ưu cho các gói tin nhỏ theo chu kỳ ngủ–thức nhanh → tiêu thụ điện năng rất thấp (đai ngực **Magene H303** chạy pin cúc áo CR2032 đạt ~**1.000 giờ**).

### 1.2. Tầng GAP (Generic Access Profile) và Pairing

- **Vai trò:** cảm biến đeo đóng vai trò **Peripheral** (phát gói quảng bá *Advertising* chứa tên/MAC/UUID service); Raspberry Pi 4 đóng vai trò **Central** (quét *Scanning*, gửi yêu cầu kết nối *Connect* và điều phối chu kỳ trao đổi gói tin).
- **Kết nối GATT trực tiếp (Unpaired) vs Pairing/Bonding:** *Pairing* là quá trình trao đổi khóa mã hóa để bảo vệ liên kết (và *Bonding* là lưu khóa đó cho lần sau). Cả 3 thiết bị trong đề tài đều **không yêu cầu Pairing** để đọc Characteristic dữ liệu; riêng với Magene H303, lệnh `bluetoothctl pair` trả về `AuthenticationFailed` nhưng kết nối GATT trực tiếp vẫn hoạt động bình thường.

### 1.3. Tầng GATT (Generic Attribute Profile) và cơ chế Notification

Dữ liệu trong BLE được tổ chức theo cấu trúc phân cấp:

```text
GATT Server (Thiết bị đeo)
 └── Service (UUID 16-bit chuẩn SIG hoặc 128-bit riêng của hãng)
      └── Characteristic (Value + Properties: Read, Write, WriteWithoutResponse, Notify, Indicate)
           └── Descriptor CCCD (0x2902 — Client Characteristic Configuration Descriptor)
```

- **Cơ chế Notification:** khi `bleak` gọi `client.start_notify(uuid, callback)`, phía Central ghi giá trị `0x0001` vào Descriptor **CCCD (`0x2902`)** của Characteristic tương ứng. Sau bước này, thiết bị đeo **chủ động đẩy (push)** gói tin ngay khi có mẫu mới mà không cần Central gửi lệnh hỏi (*polling*) hay phản hồi ACK ở tầng ứng dụng (khác với *Indication*). Cơ chế này bắt buộc cho luồng tốc độ cao như EEG `256 Hz` và PPG `64 Hz` trên Muse 2.

### 1.4. Ngăn xếp phần mềm BLE trên Raspberry Pi 4

```mermaid
flowchart LR
    A["gateway.py (Python asyncio + bleak)"] --> B["D-Bus IPC"]
    B --> C["bluetoothd (BlueZ stack)"]
    C --> D["HCI Socket (Linux kernel)"]
    D --> E["Chip combo Wi-Fi/BT BCM43455"]
    E --> F["3 cảm biến BLE (Muse 2, H303, YX110)"]
```

Luồng kết nối và đọc dữ liệu của mỗi coroutine `run_device()` trong [gateway.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/gateway.py#L132-L152):

```mermaid
sequenceDiagram
    participant G as gateway.py (bleak)
    participant L as scan_lock
    participant B as BlueZ (bluetoothd)
    participant S as Cảm biến BLE
    G->>L: Acquire scan_lock
    G->>B: BleakScanner tìm thiết bị (timeout 20 s)
    B-->>G: Trả về đối tượng thiết bị
    G->>L: Release scan_lock
    G->>S: BleakClient connect (GATT trực tiếp, không pair)
    G->>S: start_notify (ghi 0x0001 vào CCCD 0x2902)
    opt Chỉ Muse 2 (start_muse)
        G->>S: Write 0x0001: h -> p50 -> s -> d (mỗi lệnh cách 0,2 s)
    end
    loop Trong khi is_connected
        S-->>G: Notification gói dữ liệu thô
    end
    Note over G,S: Khi ngắt kết nối (hoặc YX110 tự tắt): đợi 2 s rồi quét lại
```

---

## 2. Cơ chế vận hành đồng thời 3 thiết bị trên Raspberry Pi 4

Mã nguồn [gateway.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/gateway.py#L129-L214) chạy **một tiến trình duy nhất** trên kiến trúc bất đồng bộ `asyncio.gather`:

- **Tuần tự hóa bước quét bằng `scan_lock = asyncio.Lock()`:** dịch vụ BlueZ trên Linux chỉ cho phép **một phiên quét (discovery) duy nhất** tại một thời điểm; nếu 3 coroutine cùng gọi `BleakScanner`, BlueZ sẽ trả lỗi `InProgress`. `scan_lock` khóa ngắn hạn trong lúc quét, còn sau khi kết nối (`BleakClient`), cả 3 thiết bị nhận Notification song song hoàn toàn.
- **Tự kết nối lại độc lập:** mỗi thiết bị chạy trong vòng lặp `while True`, khi rớt hoặc không tìm thấy sẽ log lỗi, chờ `2 s` rồi quét lại. Thiết kế này phù hợp với YX110 (tự tắt sau `~8 s` tháo tay; khi kẹp lại, Pi tự nối tiếp mà không gián đoạn Muse 2 và H303).
- **Kiểm chứng thực nghiệm Wi-Fi + 3 BLE trên chip combo Pi 4 (Tuần 45):** đo liên tục **10 phút** với cả 3 cảm biến kết nối cùng một adapter Bluetooth:

| Chỉ số (10 phút) | PC Ubuntu (đối chứng) | Raspberry Pi 4 (Wi-Fi bật) |
|---|---:|---:|
| Muse 2: số lần rớt kết nối | 1 | **0** |
| Muse 2: khoảng không nhận gói dài nhất | `9,4 s` | **`0,2 s`** |
| H303: số lần rớt kết nối | 0 | **0** |
| Ping tới Pi trong lúc đo | — | **0% mất gói** |

Kết luận: chip combo Wi-Fi/BT của Pi 4 đáp ứng ổn định cho 3 thiết bị đồng thời, không cần mua thêm USB Bluetooth dongle.

---

## 3. Đặc tả giao thức BLE chi tiết từng thiết bị

### 3.1. Magene H303 — Chuẩn Bluetooth SIG Heart Rate Service (`0x180D`)

- **Định danh:** MAC `D9:94:F2:69:20:DE`, Characteristic `0x2A37` (`00002a37-0000-1000-8000-00805f9b34fb`), Notify, không cần pair và không cần lệnh khởi động.
- **Giải mã theo `parse_heart_rate()` ([dashboard_server.py](file:///home/hdung274520/HCMUT-Project/04_Data/magene_h303/dashboard_server.py#L29-L51)):** byte `0` là `flags` (little-endian cho các trường multi-byte):

| Bit `flags` | Mặt nạ | Ý nghĩa |
|---|---|---|
| Bit 0 | `0x01` | `1`: nhịp tim kiểu `u16 LE` (2 byte); `0`: kiểu `u8` (1 byte) |
| Bit 1–2 | `0x02`, `0x04` | Bit 2 cho biết thiết bị hỗ trợ báo tiếp xúc da; Bit 1 báo có tiếp xúc hay không |
| Bit 3 | `0x08` | Có mặt trường *Energy Expended* (`u16`, 2 byte — hiện bỏ qua) |
| Bit 4 | `0x10` | Có mặt danh sách các khoảng **RR-interval** (`u16 LE` mỗi phần tử, đơn vị `1/1024 s` → quy đổi `round(raw * 1000 / 1024)` ms) |

- **Lưu ý thực nghiệm:** thiết bị phát Notification đều đặn `2 Hz`, nhưng lặp lại giá trị RR cũ giữa các nhịp tim thật nên RMSSD tính ra bị sụt ảo (`~6,1 ms`), hiện đã tạm ẩn trên web.

### 3.2. Yuwell YX110 — Giao thức riêng (`0xFFE0` / `0xFFE4`)

- **Định danh:** MAC `E4:15:E4:C8:E0:40`; **không dùng** chuẩn Pulse Oximeter Service (`0x1822`). Chỉ đăng ký Notify trên `0000ffe4-...` (~`1 gói/s`, không cần pair/lệnh start).
- **Cảnh báo phần cứng:** đăng ký Notify trên characteristic `0000fff3-...` làm thiết bị tự ngắt kết nối.
- **Cấu trúc gói 10 byte** (dịch ngược từ hàm `OximeterManager.f()` trong APK `HealthCare+ v2.0.0.8`, khớp `parse_packet()` tại [dashboard_server.py](file:///home/hdung274520/HCMUT-Project/04_Data/yuwell_yx110/dashboard_server.py#L40-L56)):

| Byte | Giá trị / Kiểu dữ liệu | Ý nghĩa |
|---|---|---|
| `0` | `0xFE` | Header khung gói |
| `1` | `0x0A` (`10`) | Độ dài gói |
| `2` | `0x55` *(bỏ qua `0x56`)* | ID bản tin (`0x55`: số đo; `0x56`: dạng sóng mạch) |
| `3–4` | `u16 BE` | Nhịp mạch (`pulse_bpm`); `0` = chưa sẵn sàng |
| `5` | `u8` | Độ bão hòa oxy `SpO2 %` (từ chối nếu `> 100`); `0` = chưa sẵn sàng |
| `6–7` | `u16 BE` | `PI × 1000` (luôn là `6000` trên YX110 — hằng số placeholder, bị bỏ ở [upload.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/upload.py#L52-L55)) |
| `8` | `u8` | Bộ đếm cuộn (*rolling counter*) |
| `9` | `u8` | Checksum kiểm lỗi: `sum(data[0:9]) & 0xFF` |

### 3.3. Muse 2 — Giao thức GATT riêng (`0xFE8D`)

- **Định danh:** Service `0xFE8D`, các Characteristic có mẫu UUID `273e{:04x}-4c4d-454d-96be-f03bac821358` ([decode.py](file:///home/hdung274520/HCMUT-Project/04_Data/muse2/decode.py#L6-L20)). Dự án dùng `bleak` + bộ giải mã thuần Python thay vì thư viện ngoài để không phải biên dịch C++ trên ARM64 và kiểm soát trực tiếp preset cũng như dữ liệu thô.
- **Kênh điều khiển (`0x0001`):**
  - Định dạng lệnh (`encode_command`): `[len(cmd) + 1] + ASCII(cmd) + '\n'`.
  - Chuỗi khởi động trong `start_muse()` ([gateway.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/gateway.py#L155-L158)): gửi lần lượt **`h`** (halt) → **`p50`** (preset bật cả EEG + PPG; `p21` chỉ bật EEG) → **`s`** (status) → **`d`** (start) bằng `Write Without Response`, cách nhau `0,2 s`.
  - Phản hồi JSON bị chia mảnh qua nhiều Notification được ghép lại bằng lớp `ControlReassembler` ([decode.py](file:///home/hdung274520/HCMUT-Project/04_Data/muse2/decode.py#L72-L86)).
- **Danh sách 10 Characteristic dữ liệu:**

| Char UUID (`273e00xx`) | Luồng dữ liệu | Tần số | Cấu trúc gói tin & Hệ số quy đổi |
|---|---|---|---|
| `0003–0006` | EEG (`TP9, AF7, AF8, TP10`) | `256 Hz` | `20 byte`: `u16 BE` index + **12 mẫu 12-bit BE** liên tiếp (`144 bit`). Quy đổi: $(s - 2048) \times 0{,}48828125\ \mu\text{V}$ |
| `000f / 0010 / 0011` | PPG (`ambient / infrared / red`) | `64 Hz` | `20 byte`: `u16 BE` index + 6 mẫu `u24 BE` (giá trị ADC thô) |
| `000a` | Gia tốc (`accel`) | `52 Hz` | `20 byte`: `u16 BE` index + 3 bộ `(x, y, z)` `i16 BE` × `0,0000610352 g/LSB` |
| `0009` | Con quay (`gyro`) | `52 Hz` | `20 byte`: `u16 BE` index + 3 bộ `(x, y, z)` `i16 BE` × `0,0074768 °/s/LSB` |
| `000b` | Telemetry | `~0,1 Hz` | `10 byte`: 5 giá trị `u16 BE` (`idx, battery/512 %, fuel×2,2 mV, adc, temp`) |

- **Lưu lượng & dung lượng lưu trữ:** riêng 4 kênh EEG phát $4 \times 256 / 12 \approx 85{,}3$ gói/s (chưa tính PPG, IMU), tạo khoảng **~75 MB/giờ** dữ liệu JSONL thô trên thẻ nhớ Pi. Sau khi nén gzip để tải lên S3 (Tuần 48 T4), dung lượng giảm còn **16,2%** (`13,20 MB → 2,13 MB` trên 7 phiên thật).

---

## 4. Bảng tổng hợp 3 thiết bị và câu hỏi trọng tâm khi bảo vệ

| Thuộc tính | Magene H303 | Yuwell YX110 | Muse 2 |
|---|---|---|---|
| **Service / Char** | `0x180D` / `0x2A37` | `0xFFE0` / `0xFFE4` | `0xFE8D` / `273e00xx-...` |
| **Chuẩn hay riêng** | Chuẩn Bluetooth SIG | Giao thức riêng (dịch ngược APK) | Giao thức GATT riêng (cộng đồng) |
| **Cần Pairing** | Không | Không | Không |
| **Lệnh khởi động** | Không | Không *(tránh `0xFFF3`)* | `h → p50 → s → d` qua `0x0001` |
| **Tốc độ gói / mẫu** | `~2 Hz` (HR + RR) | `~1 Hz` (SpO₂ + mạch) | EEG `256 Hz`, PPG `64 Hz`, IMU `52 Hz` |
| **Kích thước gói** | Biến đổi theo `flags` | Cố định `10 byte` | `20 byte` (Telemetry `10 byte`) |
| **Kiểm tra lỗi** | Cờ `flags` + lọc RR `300–2000 ms` | Header `0xFE`, len `10`, checksum 8-bit, `SpO2 ≤ 100` | `packet_index` kiểm tra mất gói |

**5 câu hỏi nhanh dễ gặp khi bảo vệ:**

1. *Vì sao 3 thiết bị không cần `pair` trên Linux?* — Cả 3 đều mở Characteristic Notify ở mức GATT mà không yêu cầu mã hóa liên kết; riêng H303 từ chối pair (`AuthenticationFailed`) nhưng cho đọc bình thường sau khi kết nối GATT.
2. *Vì sao dùng `bleak` + decoder tự viết thay vì thư viện SDK ngoài?* — Nhẹ, thuần Python trên ARM64 không cần biên dịch C++, kiểm soát trực tiếp preset (`p50`) và lưu được nguyên vẹn gói hex thô phục vụ tái giải mã và kiểm chứng.
3. *Tại sao cần `scan_lock` khi kết nối nhiều thiết bị BLE?* — BlueZ chỉ hỗ trợ 1 tác vụ *discovery* cùng lúc; khóa chỉ tuần tự hóa bước tìm thiết bị, còn khi đã kết nối thì 3 thiết bị nhận Notification song song.
4. *Làm sao biết Wi-Fi và BLE dùng chung chip trên Pi 4 không làm mất gói?* — Đã đo đồng thời 10 phút: 0 lần rớt Muse 2/H303, khoảng trống tối đa `0,2 s`, ping Pi `0%` mất gói (so với PC Ubuntu rớt 1 lần, trống `9,4 s`).
5. *Hệ thống chống gói lỗi và mất mạng như thế nào?* — Gói YX110 phải qua kiểm tra header + độ dài + checksum + dải giá trị `SpO2 ≤ 100`; ở tầng Pi, mọi bản ghi được ghi vào SQLite `queue.db` với khóa duy nhất để gửi bù đúng 1 lần (*idempotent*) khi có mạng lại.

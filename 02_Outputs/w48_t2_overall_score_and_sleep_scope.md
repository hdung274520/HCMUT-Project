# Đề xuất định nghĩa `overall_score` và phạm vi phân giai đoạn giấc ngủ (Tuần 48 — T2)

- **Đề tài:** Xây dựng hệ thống giám sát tín hiệu sinh lý (EEG, nhịp tim, SpO₂) từ thiết bị đeo, sử dụng thiết bị biên và điện toán đám mây AWS, tích hợp trợ lý giọng nói
- **Sinh viên:** Trịnh Hoàng Dũng — **MSSV:** 2310575
- **GVHD:** Nguyễn Lý Thiên Trường
- **Mục đích tài liệu:** Chốt phương án tính `overall_score` (thang 0–100, hiện đang gán cứng `0` trong `04_Data/gateway/session.py`) và chốt phạm vi phân giai đoạn giấc ngủ trước khi triển khai code.

---

## 1. Kiểm kê các chỉ số thật đang có cho mỗi phiên

Tính đến tuần 48, dữ liệu thật thu được từ hệ thống trên Raspberry Pi 4 và AWS gồm các luồng sau (tham chiếu `04_Data/gateway/gateway.py`, `features.py`, `session.py` và dữ liệu thật trên AWS):

| Thiết bị | Chỉ số đang thu thật trên Pi (1 Hz) | Chỉ số lưu trên AWS | Tình trạng tin cậy & giới hạn |
|---|---|---|---|
| **Magene H303** (đai ngực ECG) | `pulse_bpm`, `rr_ms` (gửi ở 2 Hz) | `average_vitals.heart_rate_bpm`, `heart_rate_source = "magene_h303"` | **Tin cậy** làm nguồn nhịp tim chính. **HRV (`rmssd_ms`) chưa dùng được** (tuần 46 T9): H303 gửi giá trị RR lặp lại ở 2 Hz thay vì RR từng nhịp thật, nên RMSSD đo được chỉ ~6–8 ms. |
| **Yuwell YX110** (kẹp ngón tay) | `spo2_pct`, `pulse_bpm` (~1 Hz khi đang kẹp) | Bảng `SpotMeasurements` (`POST /measurements`), `DailyVitals` | **Tin cậy** khi đo chủ động (spot-check). Tự tắt sau ~8 giây hoặc vài phút không kẹp; **không đo liên tục qua đêm**. |
| **Muse 2** (vòng đầu EEG/PPG) | 72 đặc trưng EEG (4 kênh TP9, AF7, AF8, TP10 × 18 đặc trưng/4 s); PPG `hr_bpm` | `average_eeg` (`alpha`, `beta`, `theta`, `delta` trung bình 4 kênh) | Tín hiệu EEG alpha vùng chẩm sau tai (TP9/TP10) đã kiểm chứng ở tuần 45. Tuy nhiên `average_eeg` trên AWS đang gộp chung cả kênh trán AF7/AF8 (nhạy chớp mắt → `delta` cao 0,44–0,71). PPG chỉ làm nguồn dự phòng. |
| **Chưa có thiết bị** | Huyết áp, nhiệt độ, đếm bước, EOG/EMG | — | Không có phần cứng; không được giả lập số đo. |

**Thông số người dùng hiện tại** (trong `device_constraints.yaml`): tuổi `25`, giới tính `male`, chiều cao `175 cm`, cân nặng `70 kg`, nhịp tim tối đa lý thuyết `HR_max = 220 - 25 = 195 BPM`, số phiên hiệu chuẩn cá nhân hóa `calibration_sessions = 3`.

---

## 2. Đề xuất 3 phương án tính `overall_score` (thang 0–100) theo `session_type`

Trong `active_session_schema.json`, `session_type` gồm 5 loại: `meditation`, `focus`, `stress`, `workout`, `sleep`, với `overall_score` là số nguyên trong đoạn `[0, 100]`. Quy tắc chung cho mọi phương án: **nếu phiên không có nhịp tim (`heart_rate_bpm == 0`) thì không ghi tóm tắt phiên** (hoặc trả về `0` với cờ không hợp lệ). Ký hiệu `clamp01(x) = min(1, max(0, x))`.

### Phương án 1: Chỉ dùng sinh hiệu tim mạch & SpO₂ (Vitals-only — đề xuất cho Giai đoạn 1)

Phù hợp với góp ý của thầy ngày 17/11 (hoàn thiện phân tích H303 + YX110 trước khi đưa EEG vào model) và vẫn tính được điểm khi người dùng không đeo Muse 2 (như phiên `20261117_223808`).

- **Đầu vào:** `heart_rate_bpm` (H303, hoặc tổng hợp độ ổn định `σ_HR` trên Pi), `spo2_mean` (trung bình YX110 trong khoảng thời gian phiên nếu có), `duration_seconds` (`d`), `HR_max = 195`.
- **Công thức theo `session_type`:**
  - `meditation` / `sleep` (ngắn/nghỉ):
    - `S_hr = 100 · clamp01(1 - max(0, HR - 68) / 32)` *(đạt 100 khi HR ≤ 68 BPM; giảm tuyến tính về 0 tại 100 BPM)*
    - `S_spo2 = 100 · clamp01((SpO2 - 90) / 8)` *(đạt 100 khi SpO₂ ≥ 98%; 62,5 tại 95%; 0 khi ≤ 90%)*
    - `S_dur = 100 · clamp01(d / 180)` *(mốc chuẩn 3 phút = 180 s như quy trình đo hiện tại)*
    - `overall_score = round(0.50 · S_hr + 0.30 · S_spo2 + 0.20 · S_dur)` *(nếu phiên không kẹp YX110, chuẩn hóa lại: `0.70 · S_hr + 0.30 · S_dur`)*.
  - `focus`: dùng `S_hr_calm = 100 · clamp01(1 - max(0, HR - 75) / 35)` (nhịp tim tỉnh táo bình thường 60–75 BPM), trọng số `0.50 · S_hr_calm + 0.30 · S_spo2 + 0.20 · clamp01(d / 300)`.
  - `stress` (thang điểm cao = bình tĩnh tốt / căng thẳng thấp, hoặc hiển thị rõ là *Calm Score*): giống `meditation` nhưng phạt nặng nếu `HR > 90` (`clamp01(1 - max(0, HR - 70) / 25)`).
  - `workout`: `S_zone` đạt 100 khi `HR` nằm trong vùng tập mục tiêu `55%–85% HR_max` (`107–166 BPM` với tuổi 25), giảm dần ngoài vùng; `overall_score = round(0.65 · S_zone + 0.20 · S_spo2 + 0.15 · clamp01(d / 1200))`.
- **Ưu / nhược điểm:** Minh bạch, bám sát dữ liệu sạch đã kiểm chứng của H303 + YX110, chạy được ngay ở Giai đoạn 1. Nhược điểm: chưa phản ánh trạng thái sóng não (Alpha/Beta/Theta) của Muse 2.

### Phương án 2: Hợp nhất đa cảm biến có trọng số theo `session_type` (Đề xuất cho Giai đoạn 2)

Mở rộng Phương án 1 bằng cách bổ sung thành phần EEG `S_eeg` từ Muse 2 (ưu tiên kênh sau tai TP9/TP10 từ 72 đặc trưng trên Pi, hoặc dùng tỷ số `alpha / (alpha + beta)` từ `average_eeg` nếu tính trên AWS):

- **Đầu vào:** `S_hr`, `S_spo2`, `S_dur` (như Phương án 1) + `S_eeg`:
  - `meditation`: `S_eeg = 100 · clamp01((alpha / (alpha + beta)) / 0.50)` → `overall_score = round(0.35 · S_hr + 0.20 · S_spo2 + 0.15 · S_dur + 0.30 · S_eeg)`.
  - `focus`: `S_eeg = 100 · clamp01((beta / (alpha + theta + 1e-6)) / 1.20)` *(nồng độ Beta tỉnh táo so với sóng chậm)* → `0.30 · S_hr_calm + 0.20 · S_spo2 + 0.15 · S_dur + 0.35 · S_eeg`.
  - `stress` *(Calm Index)*: `S_eeg = 100 · clamp01((alpha / (beta + 1e-6)) / 1.00)` *(Beta quá cao so với Alpha kéo điểm giảm)* → `0.40 · S_hr + 0.20 · S_spo2 + 0.40 · S_eeg`.
  - `workout`: **không dùng EEG** (nhiễu cơ EMG rất lớn khi vận động, đúng theo thiết kế cách ly EEG của `01_Pipeline.md`), giữ công thức HR-zone như Phương án 1.
  - Khi không đeo Muse 2: tự động chuẩn hóa lại các trọng số còn lại về tổng `1.0` (ghi chú kèm cờ để người dùng biết điểm chưa có EEG).
- **Ưu / nhược điểm:** Phản ánh đúng mục tiêu kết hợp H303 + YX110 + Muse 2, nhất quán với schema hiện có. Nhược điểm: cần tách riêng kênh TP9/TP10 trong `session.py` để tránh nhiễu chớp mắt vùng trán AF7/AF8 kéo tăng `delta`.

### Phương án 3: Chuẩn hóa cá nhân hóa theo Z-score của từng người dùng (Baseline Calibration)

- **Đầu vào:** Sau `K = 3` phiên đo chuẩn (`calibration_sessions = 3`), lưu giá trị trung bình `μ_k` và độ lệch chuẩn `σ_k` cá nhân cho nhịp tim nghỉ `HR_base` và tỷ số `α/β_base`.
- **Công thức:** Tính độ cải thiện chuẩn hóa `z_hr = (HR_base - HR) / max(σ_hr, 3.0)` (HR thấp hơn nền nghỉ là thư giãn hơn) và `z_eeg = (ratio - ratio_base) / max(σ_eeg, 0.05)`, rồi đưa qua hàm Sigmoid ánh xạ về `[0, 100]`:
  $$\text{score} = \text{round}\left(100 \cdot \sigma(w_1 z_{hr} + w_2 z_{eeg}) \cdot \text{penalty}_{SpO_2, dur}\right), \quad \sigma(x) = \frac{1}{1 + e^{-x}}$$
  *(với `workout` thay `z_hr` bằng điểm vùng nhịp tim theo tuổi)*.
- **Ưu / nhược điểm:** Khắc phục khác biệt cơ địa giữa các cá nhân (người nhịp tim nền 58 khác người 78 BPM). Nhược điểm: chưa dùng được khi số phiên thật mới có 4 phiên thử ngắn; đòi hỏi bảng `UserProfiles` trên AWS.

### Bảng tính thử trên 4 phiên thật hợp lệ hiện có trên AWS (`session_type = meditation`)

*(Phiên `20261117_222419` dài 50 s, HR = 0 BPM là phiên lỗi nên loại khỏi chấm điểm.)*

| Phiên đo thật (AWS) | Thời lượng | HR (H303) | SpO₂ TB (YX110) | EEG `α` / `β` (Muse 2) | `S_hr` | `S_spo2` | `S_dur` | `S_eeg` | **Phương án 1** | **Phương án 2** |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|
| `20261028_222129` | 63 s | 71,0 BPM | 99,1% | 0,0449 / 0,0566 | 90,6 | 100,0 | 35,0 | 88,5 | **82** | **84** |
| `20261028_222312` | 180 s | 73,7 BPM | 98,4% | 0,0837 / 0,1633 | 82,2 | 100,0 | 100,0 | 67,8 | **91** | **84** |
| `20261117_222516` | 180 s | 66,4 BPM | 98,8% | 0,0824 / 0,1868 | 100,0 | 100,0 | 100,0 | 61,2 | **100** | **88** |
| `20261117_223808` | 120 s | 63,7 BPM | 98,6% | *(không đeo Muse 2)* | 100,0 | 100,0 | 66,7 | — | **93** | **93*** |

*\*Ghi chú kỹ thuật ở phiên `20261117_223808`: khi không đeo Muse 2, chuẩn hóa lại trọng số giúp vẫn tính được điểm (93), nhưng cần gắn nhãn/giảm trần nhẹ (ví dụ tối đa 90 hoặc tách cờ `has_eeg`) để phiên thiếu cảm biến không cao điểm hơn phiên đầy đủ (`20261117_222516`).*

**Đề xuất chọn:** Triển khai **Phương án 1** ngay sau khi hoàn tất T1 (đồng bộ với lộ trình ưu tiên H303 + YX110), sau đó nâng cấp lên **Phương án 2** khi bước sang giai đoạn phân tích EEG của Muse 2 (dùng kênh TP9/TP10). Phương án 3 giữ làm bước mở rộng khi đã có `UserProfiles` và ≥ 3 phiên nền chuẩn.

---

## 3. Phạm vi phân giai đoạn giấc ngủ (Sleep Staging)

Xét bài toán trên phần cứng và dữ liệu thực tế của đồ án theo 3 mức lựa chọn:

| Tiêu chí | (a) Không làm trong Đồ án 2 | (b) Chỉ tách Thức / Ngủ (2 lớp) | (c) Đủ 4 giai đoạn (Awake / Light / Deep / REM) |
|---|---|---|---|
| **Khả năng đeo qua đêm của Muse 2** | — | Pin ~4–5 giờ, khung cứng sau tai gây cấn khi nằm nghiêng, dễ tuột điện cực khỏi da đầu lúc xoay người. | Không đủ pin cho giấc ngủ 7–8 giờ; thiếu kênh EOG (mắt) và EMG (cằm) mà chuẩn AASM yêu cầu để phân biệt REM với Wake/N1. |
| **Vai trò của H303 & YX110** | — | H303 pin 1.000 giờ đeo qua đêm được, nhưng **HRV thật chưa có** (RR lặp 2 Hz); YX110 là máy kẹp ngón spot-check (~8 s), không đo SpO₂ khi ngủ. | Thiếu cả HRV tin cậy lẫn SpO₂ liên tục ban đêm nên không có đặc trưng tim mạch bổ trợ cho chu kỳ giấc ngủ. |
| **Dữ liệu nhãn kiểm chứng (Ground Truth)** | Không yêu cầu nhãn giấc ngủ qua đêm. | **Chưa có nhãn thật** giấc ngủ ban đêm của người dùng. Có thể tự gán nhãn thô bằng giờ tắt/bật đèn hoặc phiên chợp mắt ngắn, nhưng dễ sai số. | **Hoàn toàn không có PSG chuẩn** trên Muse 2; dùng model pretrained từ tập công khai (như Sleep-EDF, điện cực Fpz-Cz/Pz-Oz) bị lệch vị trí điện cực rất mạnh so với TP9/AF7/AF8/TP10 nên không thể kiểm chứng độ đúng. |
| **Chi phí / rủi ro tiến độ** | **Thấp**, tập trung vào thiền/tập trung/vận động đo tốt trong phiên 3–30 phút. | Trung bình, nhưng vẫn vướng vấn đề khó đeo Muse 2 khi ngủ thật. | **Rất cao**, kết quả dễ sai lệch và không có cách kiểm chứng khoa học trên thiết bị của đồ án. |

**Đề xuất chọn:** **(a) Không làm phân giai đoạn giấc ngủ trong phạm vi Đồ án 2.**

- **Lý do chính:** Phần cứng hiện có không phù hợp để đeo ngủ trọn đêm một cách tin cậy (Muse 2 giới hạn pin ~4–5 giờ và khung cứng, YX110 không đo liên tục, H303 chưa có HRV từng nhịp), và hệ thống không có dữ liệu đa ký giấc ngủ (PSG) làm nhãn kiểm chứng. Ngược lại, các chế độ `meditation`, `focus`, `stress`, `workout` có thể đo lặp lại chủ động trong 3–30 phút với đầy đủ H303 + YX110 + Muse 2.
- **Giữ tương thích hệ thống:** Giữ các trường `sleep` / `sleep_summary` là tùy chọn trong JSON Schema (hiện `daily.py` và `app.js` đã xử lý sạch bằng `--` và `"Sleep: not measured"` khi không có dữ liệu). Nếu thầy muốn có minh họa cho trạng thái nghỉ, phương án dự phòng là **(b) Chỉ tách Thức / Thư giãn sâu hoặc chợp mắt ngắn (15–30 phút)** bằng tỷ lệ sóng chậm `(delta + theta) / (alpha + beta)` kết hợp nhịp tim H303 hạ xuống vùng nghỉ.

---

## 4. Điểm cần xin ý kiến thầy

1. **Về `overall_score`:** Thầy có đồng ý triển khai **Phương án 1 (Vitals-only)** trước rồi nâng cấp lên **Phương án 2 (Hợp nhất H303 + YX110 + Muse 2)** khi bước sang giai đoạn phân tích EEG không?
2. **Về phân giai đoạn giấc ngủ:** Thầy có đồng ý chọn **(a) Không làm phân giai đoạn giấc ngủ** do giới hạn phần cứng Muse 2 / thiếu nhãn PSG, để tập trung toàn lực vào các phiên đo chủ động (`meditation`, `focus`, `stress`, `workout`) và hoàn thiện phát hiện bất thường + tổng hợp báo cáo tự động?

# T1 — Khảo sát model phát hiện bất thường nhịp tim, SpO₂ và sinh báo cáo tự động

- **Bối cảnh:** Thực hiện theo góp ý của GVHD ngày 17/11 và 24/11: dùng các model có sẵn (nhóm chuỗi thời gian / phát hiện bất thường và nhóm LLM) để phát hiện xu hướng, điểm bất thường trên dữ liệu thật **Magene H303 + Yuwell YX110** trên AWS và viết báo cáo, **chưa đưa dữ liệu EEG của Muse 2 vào**.
- **Mã nguồn thực nghiệm:** [benchmark_w48.py](../03_Code/04_vitals-analysis/benchmark_w48.py)
- **Dữ liệu & kết quả lưu tại:** `03_Code/04_vitals-analysis/data/` và `03_Code/04_vitals-analysis/results/`

---

## 1. Tập dữ liệu đầu vào (H303 + YX110, không có EEG)

Xuất trực tiếp từ AWS API công khai (`GET /sessions?limit=200`, `GET /measurements?limit=2000`) và kiểm tra loại bỏ hoàn toàn các cột `average_eeg`, `eeg_series`, `cognitive_states` cũng như chỉ số `alpha`/`beta`/`theta`/`delta`:

1. **Dữ liệu phiên H303 (`aws_sessions_h303.csv` / `.json`) — 5 phiên:**
   - 4 phiên hợp lệ: `20261028_222129` (63 s, 71,0 BPM), `20261028_222312` (180 s, 73,7 BPM), `20261117_222516` (180 s, 66,4 BPM), `20261117_223808` (120 s, 63,7 BPM).
   - 1 phiên lỗi thực tế: `20261117_222419` (50 s, **HR = 0,0 BPM**, phiên dừng sớm làm mất nhịp tim).
2. **Dữ liệu YX110 (`aws_measurements_yx110.csv` / `.json`) — 543 bản ghi SpO₂ & mạch (1 Hz), chia làm 4 phân đoạn liên tục:**
   - **Đoạn 1** (`idx 0–59`, 60 mẫu, 28/10 22:21:33–22:22:32): SpO₂ `99–100%` (TB `99,1%`), mạch `68–83 BPM` (TB `74,0`).
   - **Đoạn 2** (`idx 60–230`, 171 mẫu, 28/10 22:23:21–22:26:11): SpO₂ `98–99%` (TB `98,4%`), mạch `65–91 BPM` (TB `72,7`).
   - **Đoạn 3** (`idx 231–444`, 214 mẫu, 17/11 22:24:30–22:28:15): SpO₂ `97–100%` (TB `98,9%`), mạch `60–75 BPM` (TB `65,8`).
   - **Đoạn 4** (`idx 445–542`, 98 mẫu, 17/11 22:38:30–22:40:07): SpO₂ `98–99%` (TB `98,6%`), mạch `59–67 BPM` (TB `61,9`).

### Hai bộ kiểm thử (Suites A & B)

Vì 543 điểm YX110 thật trên AWS đều nằm trong ngưỡng sinh lý khỏe mạnh (SpO₂ `97–100%`, mạch `59–91 BPM`), nhóm thiết kế hai bộ đánh giá song song:

- **Suite A (Dữ liệu AWS thật nguyên bản):** Dùng để đo **tỷ lệ báo nhầm (False Alarm)** trên dữ liệu khỏe mạnh và kiểm tra việc bắt phiên rác `HR = 0`.
- **Suite B (Dữ liệu thật + 6 mốc kiểm tra có nhãn — `aws_measurements_with_checkpoints.csv`):** Sao chép nguyên 543 điểm thật và chèn có kiểm soát 5 kịch bản bất thường vào Đoạn 1–3 (tổng **38 điểm bất thường**, cộng thêm 1 phiên `HR = 0` thành **6 sự kiện**), đồng thời giữ nguyên **Đoạn 4 (98 điểm)** làm vùng đối chứng bình thường:
  1. `cp_artifact_pulse` (Đoạn 1, `idx 45`, 1 s): nhiễu cảm biến 1 giây (`pulse = 165 BPM`).
  2. `cp_tachycardia` (Đoạn 2, `idx 100–109`, 10 s): nhịp tim nhanh kéo dài lúc nghỉ (`118–128 BPM`).
  3. `cp_severe_desat` (Đoạn 2, `idx 150–155`, 6 s): tụt SpO₂ nặng (`87–89%`, mạch `96–104 BPM`).
  4. `cp_artifact_spo2` (Đoạn 2, `idx 210`, 1 s): nhiễu tuột kẹp ngón 1 giây (`SpO₂ = 82%`).
  5. `cp_bradycardia` (Đoạn 3, `idx 275–282`, 8 s): nhịp chậm kéo dài (`42–46 BPM`).
  6. `cp_mild_hypoxemia` (Đoạn 3, `idx 340–351`, 12 s): giảm oxy máu nhẹ/trung bình (`SpO₂ 91–94%`, mạch `91–96 BPM`).
  7. *Phiên thật AWS:* `20261117_222419` (`HR = 0 BPM`).

---

## 2. Khảo sát các model có sẵn (lý thuyết & khả năng triển khai)

| Model | Nhóm / Bài toán | Chạy ở đâu | Chi phí | Chạy trên EC2 (`m7i-flex.large`, 8 GB) / Pi 4 (4 GB) | Nguồn tham khảo & ứng dụng nhịp tim/SpO₂ |
|---|---|---|---|---|---|
| **Clinical-Rules + Rolling-MAD** | Thống kê & ngưỡng y khoa (detect) | Local CPU | 0 đ | **Có (cả Pi & EC2)**, RAM < 50 MB | Chuẩn ngưỡng lâm sàng SpO₂ < 95%, HR 50–100 BPM + bộ lọc MAD trượt (tự cài đặt). Tham khảo: Zhu et al. (ICLR 2026), *"One-Liners"* cho thấy TSFM chỉ ngang các baseline đơn giản (phương sai cửa sổ trượt, bình phương sai phân; không phải MAD). |
| **Isolation Forest** (`scikit-learn`) | Unsupervised ML (detect đa biến) | Local CPU | 0 đ | **Có (cả Pi & EC2)**, RAM < 100 MB | Phổ biến trong phát hiện ngoại lai đa biến HR/HRV/SpO₂ trên thiết bị đeo (cô lập điểm dị thường bằng phân hoạch ngẫu nhiên). |
| **Local Outlier Factor (LOF)** | Unsupervised mật độ (detect) | Local CPU | 0 đ | **Có (cả Pi & EC2)**, RAM < 100 MB | Đánh giá bất thường cục bộ theo mật độ lân cận; nhạy với chuỗi có phân đoạn thay đổi nhịp. |
| **Chronos-Bolt-Tiny** (Amazon) | Time-Series Foundation Model (dự báo phân vị → detect phần dư) | Local CPU | 0 đ (Apache-2.0) | **Có (EC2 dễ, Pi 4 chạy được bản Tiny ~35 MB)** | Ansari et al. (2024), *Chronos: Learning the Language of Time Series*; ChronosAD (arXiv 2606.01300) dùng TSFM trích đặc trưng để phát hiện bất thường (khác cách dùng sai số dự báo ở đây). |
| **MOMENT-1-small** (CMU) *(tham khảo)* | Time-Series Foundation Model (encoder che khuất) | Local CPU/GPU | 0 đ (MIT) | EC2 chạy chậm (~40M–125M params, xung đột `transformers` cũ); không hợp Pi 4 | Goswami et al. (ICML 2024), *MOMENT: A Family of Open Time-Series Foundation Models* (đánh giá zero-shot anomaly detection). |
| **TimesFM 2.0** (Google) *(tham khảo)* | Time-Series Foundation Model (decoder patching) | Local / Cloud | 0 đ (Apache-2.0) | Khó chạy mượt trên EC2 2 vCPU (~200M–500M params); không chạy trên Pi 4 | Das et al. (ICML 2024), *A decoder-only foundation model for time-series forecasting*. |
| **Qwen2.5-0.5B-Instruct** | LLM mở (detect & viết report) | Local CPU | 0 đ | **Có trên EC2** (đã thử ở tuần 46); Pi 4 chậm | Dòng Qwen2.5 của Alibaba; benchmark Health-LLM (Kim et al., 2024) khảo sát LLM đọc dữ liệu thiết bị đeo. |
| **Qwen2.5-1.5B-Instruct** | LLM mở (detect & viết report) | Local CPU (Ollama trên EC2) | 0 đ (EC2 0,12 $/giờ khi bật) | **Đang chạy sẵn trên EC2**, không chạy nổi mượt trên Pi 4 cùng gateway | Đang là LLM chính của trợ lý giọng nói trong đồ án (tuần 46 T8). |
| **SmolLM2-1.7B-Instruct** | LLM mở (detect & viết report) | Local CPU | 0 đ | Có trên EC2 (tương đương 1,5B), không phù hợp Pi 4 | HuggingFaceTB (2024), model nhẹ cho thiết bị biên. |
| **Gemini 2.5 Flash / GPT-4o-mini** *(tham khảo)* | Cloud LLM API (viết report từ JSON) | Cloud API | Trả theo token (Gemini có tier miễn phí) | Pi/EC2 chỉ cần gọi HTTPS (~1 s) | PH-LLM (Cosentino et al., Google 2024) & Health-LLM dùng LLM lớn hơn cho tổng hợp báo cáo sức khỏe cá nhân. |

---

## 3. Kết quả thực nghiệm trên dữ liệu thật H303 + YX110

Tất cả các phép thử dưới đây chạy thật trên CPU phát triển (`Intel Core i5-1135G7`, 8 luồng, `float32`).

### 3.1. Nhóm mô hình chuỗi thời gian / phát hiện bất thường

| Mô hình | Báo nhầm Suite A (543 điểm thật) | Báo nhầm Đoạn 4 (98 điểm nghỉ) | Precision (Suite B) | Recall (Suite B) | F1 (Suite B) | Bắt kịch bản YX110 | Bắt phiên `HR = 0` | Thời gian chạy (Suite A / B) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `Clinical-Rules + Rolling-MAD` | 24 (4,42%) | 7 | 0,559 | **1,000** | 0,717 | **5/5** | **Có (6/6)** | 0,034 s / 0,036 s |
| `Isolation Forest` (`contamination=0,07`) | 38 (7,00%) | **0** | 0,763 | 0,763 | 0,763 | **5/5** | Không (5/6) | 0,201 s / 0,198 s |
| `Local Outlier Factor` (`contamination=0,07`) | 38 (7,00%) | 1 | 0,447 | 0,447 | 0,447 | **5/5** | Không (5/6) | **0,011 s / 0,010 s** |
| `Chronos-Bolt-Tiny` (Amazon, load 0,80 s) | **0 (0,00%)** | **0** | 0,467 | 0,184 | 0,264 | **5/5** | Không (5/6) | 0,376 s / 0,280 s |
| **`Clinical-Thresholds + Chronos-Bolt-Tiny`** *(tổ hợp đề xuất)* | **0 (0,00%)** | **0** | **0,826** | **1,000** | **0,905** | **5/5** | **Có (6/6)** | **0,370 s / 0,307 s** |

![So sánh cờ bất thường của 4 mô hình trên Suite B](report/04_Report_Week48/figures/anomaly_detection_comparison.png)

*Hình 1. Tín hiệu mạch và SpO₂ trên Suite B (543 điểm, vùng tô hồng là 6 mốc bất thường) cùng vị trí gắn cờ của 4 mô hình.*

**Phân tích kết quả phát hiện bất thường:**

1. **Giới hạn của mô hình không giám sát cố định tỷ lệ (`Isolation Forest`, `LOF`):** Dù cho điểm F1 tốt ở Suite B (`0,763` với Isolation Forest), vì tham số `contamination=0,07` ép luôn gắn cờ 7% số điểm, cả hai mô hình **báo nhầm tới 38/543 điểm trên dữ liệu khỏe mạnh Suite A**. Nếu dùng ngoài thực tế khi người dùng bình thường, hệ thống sẽ liên tục cảnh báo giả.
2. **Hành vi đặc trưng của `Chronos-Bolt-Tiny`:** Chronos cho **0 báo nhầm trên Suite A (0/543)** và **0 báo nhầm trên Đoạn 4 (0/98)**, đồng thời bắt được **điểm chuyển trạng thái (mép vào và mép ra)** của cả 5/5 kịch bản YX110. Tuy nhiên, đối với đoạn bất thường kéo dài (như 10–12 s nhịp nhanh hay tụt SpO₂), sau 2–3 giây cửa sổ trượt bị lấp bởi giá trị mới khiến giá trị dự báo `q50` thích nghi theo mức bất thường, làm Recall theo từng điểm chỉ đạt `0,184` (bài ICLR 2026 *"When Foundation Models are One-Liners"* cũng nêu hạn chế của TSFM, gồm Chronos, trong phát hiện bất thường).
3. **Điểm yếu của Rolling-MAD thuần thống kê:** Trong Suite A, `Rolling-MAD` gây 24 báo nhầm ở các nhịp chuyển tự nhiên 66→67 hay 80→83 BPM vì độ lệch tuyệt đối trung vị (MAD) trong 30 s trước đó quá nhỏ.
4. **Sức mạnh khi ghép `Clinical-Thresholds + Chronos-Bolt-Tiny`:** Ngưỡng lâm sàng tuyệt đối (`SpO₂ < 95%`, `mạch < 50` hoặc `> 100`, phiên `HR = 0`) giữ trọn bộ các đoạn bất thường kéo dài (`Recall = 1,000`), còn `Chronos-Bolt-Tiny` thay cho `Rolling-MAD` để bắt nhiễu/đột biến 1 giây (`165 BPM`, `82%`) mà **không báo nhầm trên Suite A (`0/543`)**. Tổng F1 đạt **`0,905`**, bắt **`6/6` sự kiện**, chạy hết **0,31 s**. *(8 điểm FP còn lại trên Suite B đều là điểm quay về bình thường ngay sau khi kết thúc đoạn chèn nhân tạo do bước nhảy đột ngột).*

### 3.2. Nhóm mô hình LLM mở (chạy CPU `float32`, greedy, giới hạn 220 token trong benchmark)

Mỗi LLM được thử ở 2 chế độ:
- **Standalone (`standalone_suite_b`):** LLM tự đọc bảng dữ liệu thu gọn (~90 dòng mẫu đại diện) và danh sách 5 phiên H303 để vừa phát hiện bất thường vừa viết báo cáo.
- **Hybrid (`hybrid_suite_a`, `hybrid_suite_b`):** Bộ phát hiện truyền kết quả JSON đã kiểm chứng sang để LLM viết báo cáo theo quy tắc không bịa số.

| Model | Thời gian nạp | Chế độ | Thời gian sinh (220 tok) | Số khớp / Tổng số | Bịa số (`fab`) | Sự kiện bắt được (Suite B) | Nhận xét chất lượng |
|---|---:|---|---:|---:|---:|---|---|
| `Qwen2.5-0.5B-Instruct` | 83,96 s | Standalone B | 59,56 s | 16 / 16 | 0 | 2/6 | Bỏ sót hoàn toàn nhịp nhanh, nhịp chậm, giảm oxy; gán nhầm HR `73,7` cho cả 4 phiên. |
| `Qwen2.5-0.5B-Instruct` | 83,96 s | Hybrid A | 40,99 s | 17 / 17 | 0 | — | Nhầm lẫn khái niệm: ghi `"543 segments"`, `"Average heart rate: 98.7 bpm"` (lấy nhầm TB SpO₂). |
| `Qwen2.5-0.5B-Instruct` | 83,96 s | Hybrid B | 55,42 s | 6 / 6 | 0 | 2/6 | Nhầm thiết bị (`"H303 device with EEG sensors"`); cắt ngang ở 220 token. |
| `Qwen2.5-1.5B-Instruct` | 255,15 s | Standalone B | 161,18 s | 25 / 25 | 0 | 1/6 | Chỉ chép lại từng dòng dữ liệu gốc rồi bị cắt ở 220 token, không tự phát hiện được chuỗi bất thường. |
| `Qwen2.5-1.5B-Instruct` | 255,15 s | Hybrid A | 113,37 s | 26 / 27 | **1** (`202` + `"2h 5m"`) | — | **Bịa tổng thời lượng `"2 hours and 5 minutes"`** (thực tế 5 phiên chỉ 593 s ≈ 9,9 phút) và sót phiên `HR=0`. |
| `Qwen2.5-1.5B-Instruct` | 255,15 s | Hybrid B | 131,34 s | 13 / 13 | **0** | 3/6 | Mở đầu và số tổng hợp chính xác (`82–100%`, `98,4%`, `42–165 BPM`, `69,9 BPM`), nhưng mới kịp viết tới Đoạn 2 thì chạm ngưỡng 220 token. |
| `SmolLM2-1.7B-Instruct` | 297,26 s | Standalone B | 257,16 s | 7 / 7 | 0 | 3/6 | **Suy luận sai nặng:** ghi `"SpO2 values ranging from 99% to 128%"` (nhầm mạch sang SpO₂) và kết luận không có bất thường. |
| `SmolLM2-1.7B-Instruct` | 297,26 s | Hybrid A | 159,14 s | 23 / 23 | 0 | — | Tóm tắt thống kê các đoạn sạch, không bịa số, nhưng cắt ngang ở Đoạn 3 tại 220 token. |
| `SmolLM2-1.7B-Instruct` | 297,26 s | Hybrid B | 193,31 s | 31 / 31 | 0 | 3/6 | Rơi vào vòng lặp chữ `"98-100% (98.6%)"` khi liệt kê các đoạn. |

**Kết luận thực nghiệm LLM:**
- **Không dùng LLM 0,5B–1,7B để tự detect bất thường trên chuỗi thô:** cả 3 model đều bỏ sót nặng ở chế độ Standalone (`1/6` đến `3/6` sự kiện) hoặc hiểu nhầm cột SpO₂ sang pulse.
- **Ở chế độ Hybrid**, cần tóm gọn JSON đầu vào và nâng giới hạn token lên `360+` (kèm kiểm tra hậu kỳ) nếu dùng `Qwen2.5-1.5B-Instruct`, hoặc kết hợp mẫu câu xác định (deterministic template) cho phần bảng số liệu để đảm bảo 0% sai sót.

---

## 4. Báo cáo mẫu tốt nhất (kèm kiểm chứng thực tế)

Dưới đây là kết quả sinh trực tiếp từ **`Qwen/Qwen2.5-1.5B-Instruct`** (nạp từ cache cục bộ hết ~1,5 s, `max_new_tokens=360`) nhận đầu vào JSON sạch từ tổ hợp `Clinical-Thresholds + Chronos-Bolt-Tiny` (`03_Code/04_vitals-analysis/results/best_sample_reports.json`):

### Mẫu A — Trên dữ liệu thật trên AWS (Suite A, 92,99 s, 203 token)

> ### Overview
> The dataset consists of five sessions from Suite A using Magene H303 and Yuwell YX110 devices. The overall mean heart rate is 71 bpm with a range of 63 to 73 bpm. The average oxygen saturation level is 98.7%, with a range of 97% to 100%.
>
> ### Trends
> Sessions show consistent variability in heart rates ranging between 63 and 73 bpm. Oxygen saturation levels fluctuate within the normal range of 97% to 100%. There were no sensor dropouts or aborted trials noted during any session.
>
> ### Anomalies
> No anomalies were detected among the Yuwell YX110 measurements. All segments showed stable and normal ranges for both heart rate and oxygen saturation.
>
> ### Recommendation
> Given the absence of anomalies, there is no immediate need for intervention. However, regular monitoring and adherence to device guidelines can help ensure optimal performance and accuracy.

*Kiểm tra độ khớp với dữ liệu gốc:* SpO₂ `97–100%` (TB `98,7%`) và không có bất thường YX110 hoàn toàn khớp. Tuy nhiên model 1,5B vẫn sót chi tiết phiên `20261117_222419` bị `HR = 0` (đã truyền trong trường `invalid_session`) và tự viết nhầm *"There were no sensor dropouts"* — minh chứng rằng phần **liệt kê lỗi/cảnh báo chính xác phải do code xác định in ra trước**, không phó mặc hoàn toàn cho LLM nhỏ.

### Mẫu B — Trên bộ kiểm thử có bất thường (Suite B, 157,34 s, 360 token)

> ### Overview
> The dataset consists of 543 real-time physiological measurements from Suite B, including 6 labeled anomalies. The overall mean SpO₂ level is 98.4%, with a range of 82% to 100%. The average heart rate is 69.9 beats per minute (bpm), ranging from 42 to 165 bpm.
>
> ### Trends
> There were no significant trends observed in the dataset. However, there were several notable events:
> - **CP Artifact Pulse**: A transient artifact occurred at segment 1, lasting for 1 second.
> - **CP Tachycardia**: Sustained tachycardia was detected between segments 2 and 3, lasting for 10 seconds, with an average pulse rate of 118-128 bpm.
> - **CP Severe Desaturation**: Severe hypoxemia was recorded during segment 2, lasting for 6 seconds, with an average SpO₂ level of 87-89%.
>
> ### Anomalies
> Several anomalies were identified in the dataset:
> - **Sensor Dropout/Aborted Trial**: Session ID 20261117_222419 had a duration of 50 seconds due to sensor dropout or trial abort.
> - **CP Artifacts**: Transient artifacts were detected in segments 2 and 3, affecting both SpO₂ and pulse rates.
> - **CP Bradycardia**: Sustained bradycardia was noted in segment 3, lasting for 8 seconds, with an average pulse rate of 42-46 bpm.
> - **CP Mild Hypoxemia**: Milder hypoxemia was recorded in segment *(chạm giới hạn 360 token)*

---

## 5. Đề xuất kiến trúc chọn dùng để hỏi ý kiến thầy

1. **Khối phát hiện bất thường (chọn dùng):** **`Clinical-Thresholds + Chronos-Bolt-Tiny`**
   - Chạy hoàn toàn local (`0,31–0,37 s` trên CPU, model chỉ ~35 MB), đạt **0% báo nhầm trên 543 điểm thật khỏe mạnh**, **`F1 = 0,905`**, bắt đủ **6/6 sự kiện** (nhịp nhanh, nhịp chậm, giảm oxy máu nhẹ/nặng, nhiễu cảm biến 1 giây, phiên `HR = 0`).
   - Có thể chạy ngay trên EC2 cùng trợ lý hoặc ngay trên Raspberry Pi 4 (trong script tổng hợp sau phiên).
2. **Khối viết báo cáo (chọn dùng):** **Báo cáo lai xác định (Deterministic Template) + diễn giải bằng `Qwen2.5-1.5B-Instruct` (hoặc nâng lên Gemini Flash API nếu cần báo cáo dài tiếng Việt/Anh chuẩn xác tuyệt đối)**
   - Mọi bảng số liệu, danh sách sự kiện bất thường và phiên lỗi `HR = 0` phải do code Python sinh trực tiếp để **triệt tiêu 100% lỗi sót/bịa số** (`fab = 0`).
   - `Qwen2.5-1.5B-Instruct` (đã có sẵn trên EC2, chi phí 0 đ thêm) chỉ đóng vai trò tóm tắt ngắn 2–3 câu ở mục nhận xét chung, hoặc gọi `Gemini 2.5 Flash` nếu thầy đồng ý dùng Cloud API cho báo cáo định kỳ.

# Cơ sở Lý thuyết Tín hiệu Sinh lý (EEG, ECG, PPG, SpO₂) và Xử lý Tín hiệu số (DSP)

Tài liệu này tổng hợp phần lý thuyết nền tảng tương ứng trực tiếp với thuật toán đang chạy trong [features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py), [session.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/session.py) và kết quả kiểm chứng thực nghiệm ở báo cáo Tuần 45 ([01_Report_Week45_2026-09-01_to_2026-11-01.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/report/01_Report_Week45_2026-09-01_to_2026-11-01.md)).

---

## 1. Cơ sở Điện não đồ (EEG)

### 1.1. Nguồn gốc sinh học và vật lý

- **Nguồn gốc sinh học (Jadeja, 2021, Ch. 1):** tín hiệu EEG trên da đầu chủ yếu là tổng hợp điện thế hậu synap kích thích và ức chế (EPSP/IPSP) của các tế bào tháp (*pyramidal cells*) ở lớp nông vỏ não. Khác với điện thế hoạt động (tất-cả-hoặc-không), hoạt động synap diễn ra liên tục và tạo ra các lưỡng cực điện hướng tâm; các cấu trúc dưới vỏ như đồi thị (*thalamus*) và hệ lưới hoạt hóa (*RAS*) đồng bộ hóa chúng thành các nhịp sóng não.
- **Điều kiện đo được trên da đầu:** cần tối thiểu khoảng **6–10 cm²** vỏ não hoạt động đồng bộ mới tạo được điện thế đáng kể trên da đầu, nên các ổ phát nhỏ hoặc sâu trong rãnh não khó ghi nhận.
- **Nguyên lý vật lý:** bộ khuếch đại vi sai đo hiệu điện thế $V$ (đơn vị µV) giữa hai điện cực theo định luật Ohm ($V = IR$). Do hộp sọ dày làm suy giảm mạnh biên độ, tín hiệu da đầu rất nhỏ (cỡ µV) và cần khuếch đại **1.000–100.000 lần (60–100 dB)**.
- **Ưu và nhược điểm:** không xâm lấn và có độ phân giải thời gian rất cao (cỡ mili-giây), nhưng độ phân giải không gian hạn chế vì mỗi điện cực thu tín hiệu trộn lẫn từ một vùng vỏ não rộng.

### 1.2. Năm dải sóng não chuẩn và đối chiếu thực tế trên Muse 2

Phạm vi dải tần dưới đây khớp trực tiếp với hằng số `BANDS` trong [features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py#L7).

| Dải sóng | Tần số | Vùng phân bố đặc trưng | Ý nghĩa sinh lý – nhận thức | Lưu ý thực tế trên Muse 2 |
|---|---|---|---|---|
| **Delta ($\delta$)** | `1–4 Hz` | Lan tỏa / trán khi ngủ sâu | Ngủ sâu không REM; ở người tỉnh táo có thể là sóng chậm bất thường hoặc nhiễu | Trên kênh trán `AF7`/`AF8`, nhiễu chớp mắt đẩy công suất tương đối Delta lên cao (**0,44–0,71**) |
| **Theta ($\theta$)** | `4–8 Hz` | Trán giữa / thái dương | Buồn ngủ, thư giãn sâu, thiền, trí nhớ làm việc | Tăng tương đối khi chuyển từ tỉnh táo sang thư giãn sâu |
| **Alpha ($\alpha$)** | `8–12 Hz` | Chẩm – thái dương sau | Thư giãn tỉnh táo khi **nhắm mắt**; giảm mạnh khi mở mắt hoặc tập trung (*hiệu ứng Berger*) | Đã kiểm chứng Tuần 45: tỷ lệ Alpha nhắm/mở mắt đạt **3,17×** (`TP9`) và **2,47×** (`TP10`), đỉnh quanh `11 Hz`; trong khi `AF7` (**0,79×**) và `AF8` (**0,90×**) không tăng |
| **Beta ($\beta$)** | `12–30 Hz` | Trán – trung tâm | Tỉnh táo chủ động, tập trung nhận thức, căng thẳng/lo âu | Dễ bị nhiễu cơ hàm/cơ trán tần số cao giả dạng nếu người dùng căng cơ mặt |
| **Gamma ($\gamma$)** | `30–45 Hz` | Phân bố rộng | Xử lý nhận thức bậc cao, liên kết thông tin | Code **cắt trần ở `45 Hz`** để tránh dải nhiễu điện lưới `50 Hz`; rất nhạy với nhiễu cơ EMG |

### 1.3. Hệ thống điện cực 10–20 và cấu hình 4 kênh Muse 2

- **Hệ thống Quốc tế 10–20 (danh pháp kết hợp sửa đổi ACNS; Jadeja, 2021, Ch. 1):** đặt điện cực theo các mốc tỷ lệ **10%** và **20%** trên chu vi sọ dựa vào 4 điểm giải phẫu: *nasion* (gốc mũi), *inion* (ụ chẩm ngoài) và hai điểm trước tai (*preauricular* / xương chũm).
  - Chữ cái chỉ vùng não phía dưới: `Fp` (tiền trán), `F` (trán), `T` (thái dương), `C` (trung tâm), `P` (đỉnh), `O` (chẩm).
  - Số **lẻ** = bán cầu trái; số **chẵn** = bán cầu phải; `z` = đường giữa.
  - Theo danh pháp ACNS mới: `T3→T7`, `T4→T8`, `T5→P7`, `T6→P8`.
- **Cấu hình 4 kênh của Muse 2 (`CHANNELS` trong [gateway.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/gateway.py#L48)):**
  - `TP9`, `TP10`: 2 điện cực vùng thái dương – đỉnh **sau tai** (gần vùng chẩm sau, ghi sóng Alpha rõ).
  - `AF7`, `AF8`: 2 điện cực vùng **trán trước** (nhạy với hoạt động nhận thức và cả nhiễu chớp mắt EOG).
  - Điện cực tham chiếu (*reference*) đặt ở **trán giữa (`Fpz`)**.
- **Referential Montage và hiện tượng Active Reference (Jadeja, 2021, Ch. 3 & 5):**
  - Mọi kênh Muse 2 đều đo hiệu điện thế $V_i - V_{\text{ref}}$ so với `Fpz` (cách mắc *referential montage*).
  - Một điện cực tham chiếu lý tưởng phải nằm xa vùng phát tín hiệu và không bị nhiễu. Do `Fpz` nằm ngay trên trán, khi người dùng chớp mắt hoặc đảo mắt, điện thế nhiễu tại `Fpz` làm **điện cực tham chiếu trở nên tích cực (*active reference*)** và có thể lan truyền đồng loạt sang các kênh còn lại.
- **Hạn chế của điện cực khô (Phan Le Son et al., 2025; Jadeja, 2021, Ch. 1):** EEG lâm sàng dùng điện cực ướt có gel dẫn điện với trở kháng tiếp xúc **< 5 kΩ**. Muse 2 dùng điện cực khô nên trở kháng cao và biến thiên theo mồ hôi/áp lực vòng đầu, làm tăng độ nhạy với nhiễu chuyển động.

### 1.4. Phân loại nhiễu (Artifacts) trên EEG

Theo Jadeja (2021, Ch. 12), nhiễu được chia làm hai nhóm:

- **Nhiễu ngoại sinh (từ bên ngoài cơ thể):**
  - **Nhiễu điện lưới `50 Hz`** tại Việt Nam và Châu Âu ([device_constraints.yaml](file:///home/hdung274520/HCMUT-Project/device_constraints.yaml#L72-L73)) → xử lý trực tiếp bằng lọc Notch `50 Hz`.
  - **Nhiễu điện cực và mồ hôi:** tiếp xúc kém (trở kháng cao) gây xung gai cục bộ ở 1 kênh; mồ hôi tạo sóng chậm trôi đường nền hoặc cầu dẫn giữa các điện cực.
- **Nhiễu nội sinh (từ cơ quan khác trong cơ thể):**
  - **Nhiễu mắt / chớp mắt (EOG):** sóng chậm biên độ lớn (`< 4 Hz`), nổi trội ở hai kênh trán `AF7`, `AF8` và có thể lan qua `Fpz`.
  - **Nhiễu cơ (EMG / *myogenic artifact*):** biên độ lớn, dạng gai, tần số cao (`> 30 Hz`) từ cơ trán (*frontalis*), cơ thái dương (*temporalis*) và hoạt động nhai. Đây là lý do thiết kế hệ thống **không dùng EEG trong phiên `workout`**.
  - **Nhiễu điện tim (EKG / mạch đập):** các xung định kỳ trùng với phức bộ QRS của tim (hay gặp ở điện cực sau tai khi đặt gần mạch máu).

---

## 2. Tiền xử lý và Trích xuất 72 Đặc trưng EEG

Quy trình thực tế được cài đặt trong [features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py#L1-L40):

```mermaid
flowchart LR
    A["Muse 2 EEG 4 kênh (256 Hz)"] --> B["Cửa sổ trượt 4 s (1024 mẫu, bước 1 s; bắt đầu khi ≥ 2 s)"]
    B --> C["Lọc IIR Notch 50 Hz (Q=30, filtfilt)"]
    C --> D["Lọc Butterworth High-pass bậc 2 1 Hz (SOS, sosfiltfilt)"]
    D --> E["Welch PSD (nperseg = min(len, 512), Δf = 0,5 Hz)"]
    D --> F["Đặc trưng miền thời gian (Hjorth)"]
    E --> G["Vector 72 đặc trưng (4 kênh × 18)"]
    F --> G
```

### 2.1. Tiền xử lý lọc không lệch pha và Welch PSD

- **Lọc IIR Notch `50 Hz` (`Q = 30`):** loại bỏ hẹp đúng thành phần tần số điện lưới `50 Hz` (băng thông cắt $BW = f_0 / Q \approx 1{,}67\text{ Hz}$) mà vẫn giữ nguyên dải Gamma tới `45 Hz`.
- **Lọc thông cao Butterworth bậc 2 tại `1,0 Hz` (`output="sos"`):** loại bỏ độ lệch DC, trôi đường nền chậm do mồ hôi và chuyển động đầu; biểu diễn dạng *Second-Order Sections (SOS)* giúp ổn định số học hơn dạng hàm truyền bậc cao.
- **Lọc hai chiều (`filtfilt` / `sosfiltfilt`):** lọc xuôi rồi lọc ngược theo thời gian giúp triệt tiêu hoàn toàn độ trễ pha (*zero-phase filtering*), tránh méo dạng sóng ở biên.
- **Ước lượng phổ công suất Welch PSD (Welch, 1967):** chia cửa sổ EEG (tối đa `4 s = 1024` mẫu) thành các đoạn con `nperseg = min(len(x), 512)` (tức `2 s`, độ phân giải tần số $\Delta f = 256 / 512 = 0{,}5\text{ Hz}$), áp cửa sổ Hann, chồng lấp mặc định `50%` rồi lấy trung bình phổ chu kỳ. Cách làm này giảm phương sai ước lượng phổ so với dùng một FFT đơn lẻ.

### 2.2. Bảng ánh xạ chính xác 72 đặc trưng EEG (4 kênh × 18 đặc trưng)

Thứ tự 4 kênh là `TP9`, `AF7`, `AF8`, `TP10`. Với mỗi kênh, hàm `_channel_features()` ([features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py#L16-L31)) trả về đúng 18 giá trị:

| Chỉ số / kênh | Số lượng | Tên đặc trưng | Công thức / Định nghĩa trong code | Ý nghĩa |
|---|---:|---|---|---|
| `0..4` | 5 | Log10 band power (`δ, θ, α, β, γ`) | $\log_{10}\!\left(\sum_{f \in \text{band}} P(f) + 10^{-12}\right)$ | Năng lượng tuyệt đối mỗi dải, nén thang động |
| `5..9` | 5 | Relative band power (`δ, θ, α, β, γ`) | $P_{\text{band}} / \sum_{b=1}^{5} P_b$ | Tỷ trọng công suất mỗi dải; giảm phụ thuộc biên độ tổng giữa các lần đeo |
| `10..12` | 3 | Band ratios | $\theta/\alpha$, $\alpha/\beta$, $\theta/\beta$ | Chỉ báo định lượng buồn ngủ ($\theta/\alpha$), thư giãn vs căng thẳng ($\alpha/\beta$), tải nhận thức/giảm tập trung ($\theta/\beta$) |
| `13` | 1 | Hjorth Activity (Hjorth, 1970) | $\text{Var}(x)$ | Công suất trung bình của tín hiệu miền thời gian |
| `14` | 1 | Hjorth Mobility | $\sqrt{\text{Var}(x') / \text{Var}(x)}$ | Tần số trung bình đặc trưng của tín hiệu |
| `15` | 1 | Hjorth Complexity | $\text{Mobility}(x') / \text{Mobility}(x)$ | Mức độ khác biệt dạng sóng so với sóng sin thuần (độ rộng băng) |
| `16` | 1 | Spectral Edge Frequency 95% (`SEF95`) | Tần số $f^*$ nhỏ nhất trên `[1, 45) Hz` sao cho $\sum_{f \le f^*} p_n(f) \ge 0{,}95$ | Mốc tần số chứa 95% năng lượng phổ; giảm khi sóng chậm chiếm ưu thế |
| `17` | 1 | Normalized Spectral Entropy | $H_{\text{norm}} = -\dfrac{\sum p_n \log_2(p_n + 10^{-12})}{\log_2 N}$ trên `[1, 45) Hz` | Đo độ phẳng/phức tạp của phổ (thấp khi có đỉnh nhịp rõ như Alpha, cao khi phổ gần nhiễu trắng) |

> **Ghi chú kỹ thuật hiện tại:** [session.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/session.py#L6-L26) đang lấy trung bình 4 kênh của các chỉ số `5..8` (`delta`, `theta`, `alpha`, `beta`) cho trường `average_eeg` (bỏ qua `gamma` ở chỉ số `9`) và chưa tách riêng kênh sau tai `TP9`/`TP10` khỏi kênh trán `AF7`/`AF8`. Vì vậy cần nêu rõ hạn chế này khi đánh giá `delta` cao trên `average_eeg`.

---

## 3. Nguyên lý Tín hiệu Tim mạch và Oxy máu (ECG/HRV, PPG, SpO₂)

### 3.1. ECG, khoảng R-R và HRV (Magene H303)

- **Nguyên lý:** đai ngực Magene H303 đo điện thế tim (ECG) trực tiếp qua hai điện cực da ngực, nhận diện đỉnh **R** của phức bộ QRS và tính khoảng thời gian giữa hai nhịp liên tiếp (*R-R interval*, đơn vị ms). Do biên độ điện thế tim lớn (cỡ mV) và đặt cố định trước ngực, tín hiệu này ít nhiễu vận động hơn cảm biến quang học.
- **Công thức trong `hrv(rr_ms)` ([features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py#L42-L49)):** sử dụng cửa sổ trượt `60 s`, lọc bỏ nhịp phi sinh lý ngoài khoảng `(300, 2000) ms` (tương ứng ngoài `30–200 BPM`) và yêu cầu tối thiểu `10` nhịp:
  - Nhịp tim trung bình: $\text{HR} = \dfrac{60000}{\overline{RR}}$ (BPM)
  - Biến thiên ngắn hạn (phản ánh trương lực thần kinh phó giao cảm): $\text{RMSSD} = \sqrt{\dfrac{1}{N-1}\sum_{i=1}^{N-1}(RR_{i+1}-RR_i)^2}$ (ms)
  - Độ lệch chuẩn tổng thể: $\text{SDNN} = \sqrt{\dfrac{1}{N-1}\sum_{i=1}^{N}(RR_i - \overline{RR})^2}$ (ms, `ddof=1`)
- **Giải thích lỗi HRV ảo `~6,1 ms` trên dữ liệu thật:** trong các phiên đo thực tế, H303 gửi gói BLE `0x2A37` đều đặn `2 Hz` nhưng nhiều gói lặp lại giá trị RR cũ giữa các nhịp tim thật. Điều này khiến hiệu $RR_{i+1} - RR_i = 0$ xuất hiện liên tục, kéo `RMSSD` sụt xuống giả tạo (`~6,1 ms`). Do đó web dashboard hiện ẩn chỉ số HRV thành `--` cho tới khi có chuỗi RR từng nhịp thật.

### 3.2. Quang thể tích đồ PPG (Muse 2)

- **Nguyên lý:** cảm biến quang ở trán phát ánh sáng hồng ngoại (`ppg_infrared`, `64 Hz`) và đo lượng ánh sáng phản xạ thay đổi theo thể tích máu mao mạch ở mỗi nhịp bơm tim. PPG dễ bị sai lệch do chuyển động cơ trán hoặc độ chặt vòng đầu (thực nghiệm Tuần 45 ghi nhận có đoạn lệch `> 20 BPM` so với H303).
- **Thuật toán `ppg_bpm()` ([features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py#L52-L67)):**
  1. Cần tối thiểu `20 s` dữ liệu (`1280` mẫu; buffer giữ `30 s`).
  2. Lọc thông dải Butterworth bậc 3 trong `[0,7; 3,0] Hz` (tương ứng `42–180 BPM`).
  3. Tìm đỉnh sóng mạch: `find_peaks(y, distance=PPG_HZ*0.4, prominence=y.std()*0.5)` (loại đỉnh kép cách nhau `< 0,4 s`, tức `> 150 BPM`).
  4. **Lọc ngoại lai theo độ đều khoảng nhịp:** kiểm tra $\text{IQR}(iv) / \text{median}(iv) \le 0{,}15$ (với `> 5` đỉnh). Quy tắc này trên phiên đo `28/10/2026` giảm tỷ lệ giây lệch `> 5 BPM` so với H303 từ **13% xuống 3%** trong khi vẫn giữ được **83%** số giây.
  5. Tính $\text{BPM} = 60 \times 64 / \text{median}(iv)$ và chỉ nhận trong khoảng `[40, 180] BPM`.
- **Thứ tự tin cậy:** H303 và YX110 lệch nhau `< 0,3 BPM` trên thực nghiệm Tuần 45, nên `magene_h303` là nguồn nhịp tim chính và `muse2_ppg` chỉ làm dự phòng.

### 3.3. Quang phổ hấp thụ đo SpO₂ (Yuwell YX110)

- **Định luật Beer–Lambert với 2 bước sóng:** máy kẹp ngón tay chiếu đồng thời ánh sáng **Đỏ (~660 nm)** và **Hồng ngoại (~940 nm)** xuyên qua mô ngón tay. Oxyhemoglobin ($\text{HbO}_2$) hấp thụ mạnh hơn ở `940 nm`, trong khi deoxyhemoglobin ($\text{Hb}$) hấp thụ mạnh hơn ở `660 nm`.
- **Tỷ số điều chế $R$:** tách phần dao động theo nhịp mạch ($AC$) và phần nền tĩnh ($DC$) của hai kênh quang học để tính $R = \dfrac{AC_{\text{red}} / DC_{\text{red}}}{AC_{\text{IR}} / DC_{\text{IR}}}$, sau đó ánh xạ qua đường cong hiệu chuẩn thực nghiệm của thiết bị sang độ bão hòa oxy:
  $$\text{SpO}_2 = \frac{[\text{HbO}_2]}{[\text{HbO}_2] + [\text{Hb}]} \times 100\%$$
- **Ngưỡng lâm sàng cơ bản:** bình thường `95–100%`; giảm oxy máu nhẹ/cần theo dõi `91–94%`; cảnh báo nặng `< 90%` (dùng trong kịch bản kiểm thử T1 Tuần 48).
- **Đặc thù thiết bị YX110:** là máy đo theo lần (*spot-check*), tự tắt sau `~8 s` khi rút tay nên không dùng đo liên tục qua đêm; trường chỉ số tưới máu (`PI`) luôn trả cố định `6000` (`6,0%`, giá trị placeholder) nên bị loại bỏ khi chuẩn hóa ở [upload.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/upload.py#L52-L55).

---

## 4. Tài liệu tham khảo

- Jadeja, N. M. (2021). *How to Read an EEG*. Cambridge University Press. DOI: `10.1017/9781108918923` — bản lưu tại `01_Documents/02_cambridge-core_how-to-read-an-eeg_31Aug2025/` (Ch. 1 *Introduction*, Ch. 3 *Montages*, Ch. 5 *Active Reference*, Ch. 6 *Frequencies and Rhythms*, Ch. 12 *Common Artifacts*).
- Phan Le Son, Dat Tran, Duc Dam, & Lam Pham (2025). *On the Study of Mental State Recognition from Wearable EEG: Feature Analysis and Model Evaluation*. AETA 2025 — bản lưu tại [23_AETA2025_ID63.pdf](file:///home/hdung274520/HCMUT-Project/01_Documents/23_AETA2025_ID63.pdf).
- Welch, P. D. (1967). *The use of fast Fourier transform for the estimation of power spectra: A method based on time averaging over short, modified periodograms*. IEEE Transactions on Audio and Electroacoustics, 15(2), 70–73.
- Hjorth, B. (1970). *EEG analysis based on time domain properties*. Electroencephalography and Clinical Neurophysiology, 29(3), 306–310.
- Mã nguồn đối chiếu: [features.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/features.py), [session.py](file:///home/hdung274520/HCMUT-Project/04_Data/gateway/session.py), [analyze_session.py](file:///home/hdung274520/HCMUT-Project/04_Data/analyze_session.py), [01_Report_Week45_2026-09-01_to_2026-11-01.md](file:///home/hdung274520/HCMUT-Project/02_Outputs/report/01_Report_Week45_2026-09-01_to_2026-11-01.md).

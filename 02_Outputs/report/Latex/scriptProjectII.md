# Kịch bản thuyết trình Đồ án 2 (20 slide, khoảng 15 phút)

> Giả định thời lượng 15 phút, chưa tính demo trực tiếp (xem `demo.md` ở thư mục gốc). Nếu khoa quy định khác, xem mục "Khi cần rút ngắn" ở cuối.

## Cách làm slide

**Khung chung**

- Tỷ lệ 16:9, nền trắng, một màu nhấn xanh BK (`#032B91`), màu phụ `#1488DB`.
- Một font không chân (Be Vietnam Pro, Inter hoặc Arial). Tiêu đề 32 pt, nội dung từ 20 pt trở lên.
- Tiêu đề là **một kết luận**, không phải tên mục: "Ba cảm biến thu ổn định trong 10 phút".
- Mỗi slide một ý, tối đa 4 gạch đầu dòng, mỗi dòng ngắn. Chi tiết để trong lời nói.
- Đánh số slide ở góc dưới để thầy hỏi lại cho dễ.
- Không dùng hiệu ứng chuyển cảnh cầu kỳ.

**Lấy hình**

- Ảnh có sẵn: `figures/`, `../01_Report_Week45/figures/` (`alpha-psd.pdf`, `nhip-tim.pdf`), `../04_Report_Week48/figures/anomaly_detection_comparison.png`.
- Sơ đồ vẽ bằng LaTeX: cắt từ `ProjectII.pdf`. Trang PDF: sơ đồ tổng quan 19, điện cực 25, xử lý EEG 28, trợ lý 34, pipeline Pi 42, pipeline AWS 50.
  ```bash
  pdftoppm -r 250 -f 19 -l 19 -png ProjectII.pdf sodo
  ```
- Ảnh thật chụp Pi và ba thiết bị: nên tự chụp thêm, dùng ở slide 4.

**Khi nói**

- Nhìn người nghe, không đọc slide. Lời dẫn dưới đây là để tập, không cần thuộc từng chữ.
- Số nào là ước tính thì nói rõ "ước tính".

---

## Slide 1. Bìa (20 giây)

**Trên slide:** logo BK, tên đề tài, GVHD: Nguyễn Lý Thiên Trường, SVTH: Trịnh Hoàng Dũng, MSSV 2310575, 12/2026.

**Lời dẫn:** "Em chào thầy cô. Em là Trịnh Hoàng Dũng. Em xin trình bày đề tài: Xây dựng hệ thống giám sát tín hiệu sinh lý từ thiết bị đeo tích hợp trợ lý giọng nói trên Raspberry Pi 4 và AWS, dưới sự hướng dẫn của thầy Nguyễn Lý Thiên Trường."

## Slide 2. Dữ liệu từ thiết bị đeo đang bị rời rạc (45 giây)

**Trên slide**
- Mỗi hãng một ứng dụng đóng
- Xem màn hình bất tiện khi thiền, nghỉ, vận động
- Phụ thuộc đám mây: mất mạng là ngừng, lo quyền riêng tư

**Lời dẫn:** "Thiết bị đeo giá hợp lý giờ đo được nhịp tim, SpO2 và cả sóng não. Nhưng mỗi thiết bị một ứng dụng, khó gộp lại, và không phải lúc nào cũng tiện nhìn màn hình. Nếu đẩy hết lên đám mây thì mất mạng là ngừng và dữ liệu sức khỏe phải rời khỏi nhà. Đó là lý do em làm đề tài này."

## Slide 3. Mục tiêu và giới hạn (45 giây)

**Trên slide**
- Thu đồng thời 3 thiết bị qua BLE
- Chạy trọn vẹn trên Pi 4; mở rộng lên AWS
- Phát hiện bất thường, trợ lý giọng nói Việt - Anh
- Không đo huyết áp, không phân giai đoạn giấc ngủ, không chẩn đoán

**Lời dẫn:** "Mục tiêu là thu đồng thời ba thiết bị, chạy được trọn vẹn trên một Raspberry Pi 4, có đường mở rộng lên AWS, và hỏi đáp được bằng giọng nói. Em cũng xác định trước những gì không làm: không đo huyết áp vì không có cảm biến, chưa phân giai đoạn giấc ngủ, và đây không phải thiết bị chẩn đoán."

## Slide 4. Ba thiết bị, mỗi chỉ số một nguồn ưu tiên (45 giây)

**Trên slide:** ảnh ba thiết bị và bảng

| Chỉ số | Nguồn |
|---|---|
| EEG | Muse 2 |
| Nhịp tim | H303, dự phòng PPG của Muse 2, rồi YX110 |
| SpO2 | YX110 |

**Lời dẫn:** "Muse 2 cho bốn kênh EEG và PPG, đai ngực Magene H303 cho nhịp tim, máy kẹp ngón Yuwell YX110 cho SpO2. Khi nhiều thiết bị cùng cho một chỉ số, hệ thống chọn theo thứ tự cố định. Thứ tự này dựa trên số đo thực tế mà em trình bày ở phần sau."

## Slide 5. Hai pipeline dùng chung một lõi (1 phút)

**Trên slide:** hai cột
- Dùng chung: gateway BLE, JSON Schema, Web Dashboard
- Chính: tất cả trên Pi 4, không bắt buộc Internet
- Mở rộng: Pi làm cổng, AWS Serverless, GitHub Pages, trợ lý trên EC2

**Lời dẫn:** "Hệ thống có hai pipeline dùng chung lớp thu nhận, hợp đồng dữ liệu và giao diện web. Pipeline chính chạy toàn bộ trên Pi 4, không cần Internet. Pipeline mở rộng dùng Pi làm cổng đẩy dữ liệu lên AWS để lưu lâu dài và xem từ xa. Ban đầu em làm bản đám mây trước, sau đó đóng gói lại lên Pi."

## Slide 6. Pi 4 thu đồng thời ba cảm biến, không rớt trong 10 phút (45 giây)

**Trên slide**
- Một chương trình `gateway.py`, thư viện `bleak`
- 546 dòng đặc trưng EEG, 518 dòng nhịp tim, 594 dòng SpO2
- Khoảng trống lớn nhất của Muse 2: 0,2 giây

**Lời dẫn:** "Một chương trình Python đọc cả ba thiết bị qua Bluetooth, mỗi giây tính đặc trưng rồi ghi vào SQLite. Chạy thử 10 phút trên Pi 4, không thiết bị nào rớt kết nối, không có giá trị lỗi trong đặc trưng EEG."

## Slide 7. EEG trên Muse 2: bốn điện cực khô (45 giây)

**Trên slide:** hình vị trí điện cực (trang 25)
- TP9, TP10 sau tai: thấy rõ Alpha
- AF7, AF8 trán: dễ nhiễu chớp mắt
- Năm dải: delta, theta, alpha, beta, gamma

**Lời dẫn:** "Muse 2 có hai điện cực sau tai và hai điện cực trán, tham chiếu ở giữa trán. Điện cực khô nên dễ nhiễu, nhất là hai kênh trán khi chớp mắt. Vì vậy khâu xử lý nhiễu rất quan trọng."

## Slide 8. Mỗi giây trích 72 đặc trưng và loại kênh nhiễu (1 phút)

**Trên slide:** sơ đồ xử lý EEG (trang 28)
- Cửa sổ 4 s, Notch 50 Hz, lọc thông cao 1 Hz
- 15 đặc trưng phổ + 3 Hjorth, nhân 4 kênh
- Kênh phẳng hoặc lệch quá 150 µV: không tính vào trung bình phiên

**Lời dẫn:** "Mỗi cửa sổ 4 giây được lọc nhiễu điện lưới và trôi nền, sau đó tính phổ Welch và thông số Hjorth, ra 18 đặc trưng mỗi kênh, tổng 72. Kênh nào phẳng hoặc biên độ quá lớn thì bị loại khỏi trung bình của phiên. Ngưỡng 150 microvolt là ngưỡng cố định, đơn giản, chưa thay được các phương pháp như ICA."

## Slide 9. Tín hiệu EEG thu được đúng sinh lý: Alpha tăng khi nhắm mắt (1 phút)

**Trên slide:** `alpha-psd.pdf`
- TP9: 3,17 lần; TP10: 2,47 lần
- Trán không tăng (0,79 và 0,90)

**Lời dẫn:** "Để biết tín hiệu thu được có phải sóng não thật không, em kiểm tra hiệu ứng Berger: nhắm mắt thì Alpha tăng. Kết quả ở hai kênh sau tai tăng khoảng 2,5 đến 3 lần, hai kênh trán không tăng, đúng với phân bố sinh lý. Đây là đo trên một người."

## Slide 10. Nghỉ và tính nhẩm: có khác biệt, nhưng mới là sơ bộ (1 phút)

**Trên slide:** `figures/eeg-tinh-nham.png`
- Theta/Alpha sau tai: 3,03 lên 5,58 (tăng 3/3 lượt)
- Beta/(Alpha+Theta) sau tai: 0,50 xuống 0,28
- Một người, một buổi, không kiểm định thống kê

**Lời dẫn:** "Em cho một người tình nguyện luân phiên nghỉ và trừ nhẩm, ba lượt. Tỷ số Theta trên Alpha sau tai tăng ở cả ba lượt. Ngược lại, tỷ số Beta, vốn được giả định là tăng khi tập trung, lại giảm. Nên em kết luận công thức điểm tập trung chưa được dữ liệu ủng hộ, và hệ thống không phân loại trạng thái."

## Slide 11. H303 là nguồn nhịp tim đáng tin nhất (45 giây)

**Trên slide:** `nhip-tim.pdf`
- H303 và YX110 lệch dưới 0,3 BPM
- PPG Muse 2 có đoạn lệch hơn 20 BPM
- HRV tạm ẩn: H303 lặp giá trị R-R

**Lời dẫn:** "So ba nguồn trong cùng một phiên, đai ngực và máy kẹp ngón gần như trùng nhau, còn PPG trên trán có đoạn lệch lớn. Vì vậy em chọn H303 làm nguồn chính. Em cũng phát hiện đai này gửi lặp khoảng R-R nên chỉ số HRV sai, em ẩn đi thay vì hiển thị số không đúng."

## Slide 12. Phát hiện bất thường theo hai tầng (1 phút)

**Trên slide**

| Cờ | Ngưỡng |
|---|---|
| SpO2 | < 95%, nặng < 90% |
| Mạch | < 50 hoặc > 100 BPM |
| Bước nhảy | mạch ≥ 25 BPM, SpO2 ≥ 4% |

- Tầng 1: ngưỡng + bước nhảy (luôn chạy)
- Tầng 2: Chronos-Bolt-Tiny (tùy chọn, mặc định tắt)

**Lời dẫn:** "Tầng một dùng ngưỡng SpO2 theo WHO, ngưỡng mạch theo tài liệu của AHA và ACC, cộng kiểm tra bước nhảy do em tự chọn. Tầng này chạy vài mili giây trên Pi. Tầng hai là mô hình dự báo chuỗi thời gian Chronos, bật khi cần. EEG không có ngưỡng vì khác nhau nhiều giữa từng người."

## Slide 13. Kết hợp ngưỡng và Chronos cho kết quả tốt nhất (1 phút)

**Trên slide**

| Mô hình | Báo nhầm | F1 | Sự kiện |
|---|---|---|---|
| Rules + Rolling-MAD | 24 | 0,717 | 6/6 |
| Isolation Forest | 38 | 0,763 | 5/6 |
| Chronos | 0 | 0,264 | 5/6 |
| **Ngưỡng + Chronos** | **0** | **0,905** | **6/6** |

**Lời dẫn:** "Em so sánh trên dữ liệu thật có chèn thêm các kịch bản bất thường nhân tạo. Chronos một mình không báo nhầm nhưng nhanh chóng quen với đoạn bất thường kéo dài. Ghép với ngưỡng thì đạt F1 0,905 và bắt đủ sáu sự kiện. Lưu ý con số này là của tổ hợp có Chronos, chạy trên máy tính; trên Pi mặc định chỉ chạy tầng một. Em cũng thử LLM nhỏ tự phát hiện bất thường và thấy không đủ tin cậy."

## Slide 14. Trợ lý giọng nói: cùng kiến trúc, khác cỡ mô hình (1 phút)

**Trên slide:** sơ đồ STT, LLM, TTS (trang 34)

| | Pi 4 | EC2 |
|---|---|---|
| STT | whisper tiny | distil-small.en / small |
| LLM | qwen2.5 0.5b | qwen2.5 1.5b |
| TTS | Piper | Piper |

**Lời dẫn:** "Trợ lý gồm ba khối: nhận dạng giọng nói, mô hình ngôn ngữ và tổng hợp giọng nói, đều là mã nguồn mở tự chạy. Trên Pi em dùng mô hình nhỏ để vừa với 4 GB RAM, trên EC2 dùng mô hình lớn hơn. Số liệu đo được của người dùng được đưa vào lời nhắc hệ thống."

## Slide 15. Cách viết prompt quyết định việc bịa số (1 phút)

**Trên slide**
- Chỉ dặn quy tắc, model 0.5b: đúng 0/9
- Cùng model 0.5b, liệt kê từng sự thật: 8/9
- Model 1.5b, liệt kê từng sự thật: 9/9
- EC2: trung vị 4,34 s mỗi lượt (đã đo)
- Pi 4: khoảng 6-11 s (ước tính)

**Lời dẫn:** "Vấn đề lớn nhất của mô hình nhỏ là bịa số. Chỉ cần liệt kê thẳng từng sự thật, kể cả chỉ số chưa đo, mô hình 0.5b đã từ không đúng lần nào lên đúng tám trên chín, còn 1.5b đúng cả chín lần. Về tốc độ, trên EC2 em đo được trung vị 4,34 giây. Trên Pi mới là con số ước tính."

## Slide 16. Một Web Dashboard cho cả hai pipeline (45 giây)

**Trên slide:** `figures/web-ecg-phien.png`, `figures/web-vitals-that.png`
- Chọn từng phiên đo
- So với mức thường của chính người dùng
- Không có dữ liệu thì để trống, chế độ mẫu gắn nhãn DEMO

**Lời dẫn:** "Giao diện viết bằng HTML, CSS, JavaScript thuần. Người dùng chọn từng phiên và xem chênh bao nhiêu so với mức thường của mình. Hệ thống chỉ nêu số, không kết luận trạng thái, và không điền dữ liệu giả."

## Slide 17. Mất mạng không mất dữ liệu (45 giây)

**Trên slide:** sơ đồ AWS (trang 50)
- Hàng đợi SQLite, gửi bù không trùng
- Thử ngắt Wi-Fi thật: gửi bù đúng một lần
- Dữ liệu thô nén còn 16,2% trên S3

**Lời dẫn:** "Em ngắt Wi-Fi thật giữa lúc đo. Dữ liệu nằm trong hàng đợi trên Pi, khi có mạng lại thì được gửi đúng một lần, gồm phiên đo và 98 số đo SpO2. File thô nén còn khoảng một phần sáu."

## Slide 18. Demo (30 giây, rồi demo nếu được phép)

**Trên slide:** "Đeo cảm biến, đo một phiên, hỏi trợ lý"

**Lời dẫn:** "Sau đây em xin demo ngắn trên Raspberry Pi 4." Làm theo `demo.md`. Chuẩn bị sẵn video quay trước phòng khi Bluetooth lỗi.

## Slide 19. Hạn chế (45 giây)

**Trên slide**
- EEG: một người, chưa phân loại trạng thái
- HRV chưa dùng được
- Chưa đo độ trễ, RAM trợ lý trên Pi
- Bất thường được chèn nhân tạo; API đọc trên AWS đang mở công khai

**Lời dẫn:** "Đề tài còn các hạn chế: phần EEG mới kiểm chứng trên một người, HRV chưa dùng được do đai, độ trễ trợ lý trên Pi chưa đo đầy đủ, dữ liệu bất thường là chèn thêm, và phần đám mây mới ở mức thử nghiệm về bảo mật."

## Slide 20. Kết luận và hướng phát triển (45 giây)

**Trên slide**
- Hệ thống chạy đầu-cuối trên Pi 4 và trên AWS
- Tiếp theo: đo trên Pi, tách kênh EEG sau tai/trán, hồ sơ cá nhân, thêm người đo
- Cảm ơn thầy cô

**Lời dẫn:** "Tóm lại, em đã xây dựng được hệ thống chạy từ cảm biến đến trợ lý giọng nói, trên một Raspberry Pi 4 và có bản mở rộng trên AWS. Hướng tiếp theo là đo hiệu năng trên Pi, đánh giá EEG trên nhiều người hơn và cá nhân hóa ngưỡng. Em xin cảm ơn thầy cô và mong nhận góp ý."

---

## Khi cần rút ngắn (10 phút)

Gộp slide 2 và 3, gộp 7 và 8, bỏ slide 11 và 17, rút demo thành video 1 phút.

## Slide dự phòng cho phần hỏi đáp (đặt sau slide 20)

- Bảng 18 đặc trưng EEG trên mỗi kênh.
- Bảng thời gian phản hồi `distil-medium.en` 8,60 s so với `distil-small.en` 4,34 s.
- Bảng đánh giá ba LLM ở chế độ Standalone và Hybrid.
- Ngân sách RAM trên Pi (1,5-1,8 GB, **ước tính**).

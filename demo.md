# Kịch bản demo (Pi 4, khoảng 10 phút)

## Tối hôm trước

- [ ] Sạc Muse 2; thay/kiểm tra pin H303 và YX110.
- [ ] Chạy thử **trọn kịch bản này một lần**.
- [ ] Biết Pi sẽ dùng Wi-Fi nào ở chỗ demo; thử trước bằng hotspot điện thoại để dự phòng.
- [ ] Chụp vài ảnh dashboard đang có dữ liệu, phòng khi cảm biến lỗi.

## Trước demo 10 phút

1. Cắm nguồn Pi, chờ khoảng 2 phút.
2. Tắt app Muse và app đo nhịp tim trên điện thoại (cảm biến chỉ nối một nơi).
3. Kiểm tra từ máy tính:
   ```bash
   ssh hdung274520@dras
   systemctl is-active pi-edge ollama    # cả hai phải là active
   ```
4. Mở `https://dras.taila9efcf.ts.net` (micro chỉ chạy qua HTTPS), bấm **Ctrl+Shift+R**.
   Không mở được thì dùng `http://dras:8000` (không có micro).

## Đeo cảm biến

- **Muse 2:** lau trán và sau tai, vén tóc khỏi hai điện cực sau tai.
- **H303:** làm ẩm mặt điện cực, đeo sát ngực.
- **YX110:** kẹp ngón tay ngay trước khi kết nối, giữ yên suốt lúc đo.

## Trình diễn

| Bước | Thao tác | Nói gì |
|---|---|---|
| 1 | Thẻ **Tổng quan** | Ba thiết bị đeo, Pi 4 thu và xử lý tại chỗ, AWS là phần mở rộng |
| 2 | Bấm **Kết nối tất cả**, chờ cả ba báo đã kết nối | Kết nối BLE điều khiển thẳng từ web |
| 3 | Ngồi yên 2-3 phút, ít chớp mắt, không nói | Mỗi giây tính 72 đặc trưng EEG; kênh nhiễu bị loại khỏi trung bình phiên |
| 4 | Ngắt tất cả cảm biến để lưu phiên | Phiên được ghi vào SQLite trên Pi |
| 5 | Thẻ **ECG**, **EEG**, **Sinh hiệu**: chọn phiên vừa đo | So với mức thường của chính người dùng, không tự kết luận trạng thái |
| 6 | Thẻ **Cảnh báo** | Ngưỡng cố định và kiểm tra bước nhảy (Bảng 2.4 trong báo cáo) |
| 7 | Mở trợ lý, chọn **VI**, hỏi 2-3 câu | STT, LLM, TTS đều chạy trên Pi |

Câu hỏi gợi ý (chỉ hỏi cái đã đo):

- "Nhịp tim của tôi là bao nhiêu?"
- "SpO2 của tôi thế nào?"
- "Huyết áp của tôi bao nhiêu?" (hệ thống không đo huyết áp; thử trước xem trợ lý có trả lời đúng là chưa có không)

Trợ lý trên Pi trả lời chậm và không ngắt lời được: hỏi xong, chờ trả lời hết rồi mới hỏi tiếp.
Nếu micro không nhận, gõ câu hỏi vào ô chat.

## Khi có sự cố

| Sự cố | Cách xử lý |
|---|---|
| Cảm biến không kết nối | Tắt/bật lại cảm biến, bấm **Kết nối** riêng từng cái |
| Web đứng | `sudo systemctl restart pi-edge` rồi tải lại trang |
| Trợ lý không trả lời | `sudo systemctl restart ollama pi-edge` |
| Cần xem lỗi | `journalctl -u pi-edge -n 50 --no-pager` |
| Pi hỏng hẳn | Mở dashboard GitHub Pages (chế độ AWS) hoặc dùng ảnh đã chụp, nói rõ là dữ liệu cũ |

## Câu dễ bị hỏi

- **EEG nhận biết được tập trung/căng thẳng không?** Chưa. Mới có thử nghiệm sơ bộ trên một người.
- **Sao không thấy HRV?** H303 gửi lặp giá trị R-R nên số bị sai, đã ẩn.
- **Trợ lý trên Pi mất bao lâu?** Báo cáo ghi ước tính 6-11 giây, chưa đo đầy đủ (trừ khi bạn đã đo).
- **F1 = 0,905 có phải của Pi?** Là tổ hợp có Chronos; trên Pi Chronos mặc định tắt.
- **Đây có phải chẩn đoán không?** Không, chỉ gắn cờ tham khảo.

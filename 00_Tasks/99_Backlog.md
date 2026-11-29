# Việc còn lại

Theo thứ tự ưu tiên trong báo cáo Week45 (mục 7).

## Ưu tiên
- [x] ~~Nối trợ lý giọng nói với `GET /vitals/latest`: hỏi được nhịp tim và SpO₂ gần nhất bằng giọng nói~~ *(xong tuần 46 T7)*
- [x] ~~Kiểm tra trọn đường với thiết bị thật: đeo Muse + H303, chạy `gateway.py --minutes 2`, thấy phiên tự hiện trên web~~ *(xong tuần 47 T2)*
- [x] ~~Ngắt Wi-Fi thật trên Pi, xác nhận phiên được gửi bù đúng một lần (bản giả lập đã đạt)~~ *(xong tuần 47 T3)*
- [x] ~~Kẹp YX110, xem số đo mới tự lên `GET /measurements`~~ *(xong tuần 47 T2)*
- [ ] Kiểm tra trọn vẹn phần tổng hợp hằng đêm với nhiều ngày dữ liệu *(code tính 2 ngày xong ở tuần 47 T4; cần test với phiên thật gửi muộn qua nửa đêm)*
- [x] ~~Lưu dữ liệu thô lên S3; tới lúc đó, dọn `sessions/` trên Pi định kỳ (khoảng 75 MB/giờ)~~ *(xong tuần 48 T4: 7 file thô đã lên S3, file `.jsonl` trên Pi tự xóa sau 2xx)*

## Cần quyết định
- [ ] Định nghĩa `overall_score` (hiện luôn bằng 0) *(đề xuất xong ở tuần 48 T2; chờ thầy góp ý)*
- [ ] Phạm vi phân giai đoạn giấc ngủ từ EEG *(đề xuất xong ở tuần 48 T2; chờ thầy góp ý)*
- [ ] Xác nhận cách chia 72 đặc trưng EEG

## Sửa nhỏ
- [x] ~~Gateway không ghi tóm tắt khi phiên không có nhịp tim (phiên thử HR = 0 lúc 15:58:29 ngày 28/10)~~ *(xong code + test và đã xóa phiên rác `20261117_222419` trên AWS ở tuần 48 T3)*
- [ ] Gộp số đo YX110 từng giây thành một lần đo (hiện khoảng 60 bản ghi mỗi phút)
- [ ] HRV 6.1 ms: nguyên nhân là RR của H303 lặp lại, chưa phải HRV thật. Cần RR từng nhịp thật (hoặc HRV từ PPG) thì mới hiện lại (tuần 46 T9)
- [x] ~~Prompt gửi trợ lý không chứa `undefined`/`NaN` khi thiếu huyết áp hoặc giấc ngủ (`app.js` dòng 206–208)~~ *(xong tuần 46 T8)*

## Từ audit 14/11
- [x] ~~Tổng hợp hằng đêm tính lại 2 ngày gần nhất, để phiên gửi bù sau 00:05 không bị bỏ sót (`daily.py`)~~ *(xong tuần 47 T4)*
- [x] ~~GitHub Pages báo DATA ERROR~~: Pages giờ chạy bằng dữ liệu mẫu (tuần 46 T10)
- [x] ~~`upload.py`: phiên bị server từ chối (4xx) đánh `sent=-1`, không gửi lại mỗi phút~~ *(xong tuần 48 T3)*
- [ ] Gateway ghi tạm tóm tắt phiên mỗi 5 phút, để mất điện không làm mất cả phiên
- [x] ~~CI kiểm tra 2 bản schema (`04_Data/schemas/` và `03_Code/02_aws-services/src/`) giống nhau~~ *(xong tuần 48 T3)*
- [ ] `GET /sessions`, `GET /measurements`: `limit` sai thì trả 400 thay vì làm Lambda sập

## Nếu còn thời gian
- [ ] ~~Đo lại pipeline giọng nói trên Raspberry Pi 4~~: bỏ, vì trợ lý chạy trên AWS (chốt 14/11, xem tuần 46 T6)
- [ ] ~~Đăng nhập người dùng (Cognito)~~: bỏ, GET mở công khai (chốt 22/11, tuần 47 T6)
- [ ] Cảnh báo bất thường
- [ ] CI/CD tự động deploy
- [ ] Ứng dụng di động dạng PWA (`03_Code/03_mobile-app/` đang trống)

/* ==========================================================================
   Health Hub — app.js
   Clinical Telemetry Dashboard + Voice Agent (Bilingual VI / EN)
   ========================================================================== */

// ========== I18N Dictionary (default: vi) ==========
const I18N = {
  vi: {
    pageTitle: 'Health Hub — Theo dõi Tín hiệu Sinh lý',
    'brand.sub': 'Theo dõi Sinh lý',
    'nav.label': 'Không gian làm việc',
    'nav.overview': 'Tổng quan',
    'nav.ecg': 'ECG',
    'nav.sleep': 'EEG & Giấc ngủ',
    'nav.vitals': 'Sinh hiệu',
    'nav.alerts': 'Cảnh báo',
    'sensors.label': 'Cảm biến kết nối',
    'sensor.muse2Desc': 'EEG 256 Hz · PPG',
    'sensor.h303Desc': 'Nhịp tim ECG',
    'sensor.yx110Desc': 'SpO₂ · Mạch (spot)',
    'sensor.idle': 'Chờ',
    'sensor.recorded': 'Đã ghi',
    'sensor.sample': 'Mẫu',
    'sensor.connect': 'Kết nối',
    'sensor.disconnect': 'Ngắt',
    'sensor.scanning': 'Đang tìm...',
    'sensor.live': 'Đang đo',
    'sensor.error': 'Lỗi',
    'sensor.connectAll': 'Đo liên tục (5p)',
    'sensor.stopSave': 'Dừng & Lưu',
    'sensor.recording': '{t} / {m}p',
    'sensor.recordingSaved': '{t} / {m}p · +{n}',
    'sensor.autoRollHint': 'Tự lưu mỗi 5 phút khi đang đo.',
    'sensor.awsHint': 'Bật chế độ Pi 4 để kết nối cảm biến BLE.',
    'sensor.switchPi': 'Chuyển Pi 4',
    'sensor.savedHint': 'Đã lưu phiên mới từ Pi 4.',
    'sensor.busy': '...',
    'profile.label': 'Hồ sơ người đo',
    'profile.maxhr': 'HR tối đa',
    'profile.rhr': 'HR nghỉ TB',
    'profile.subject': 'Đối tượng {id}',
    'profile.ageUnit': 'tuổi',
    'gender.male': 'Nam',
    'gender.female': 'Nữ',
    'gender.other': 'Khác',
    'sync.connecting': 'Đang kết nối...',
    'sync.sample': 'Dữ liệu mẫu',
    'sync.aws': 'Đồng bộ AWS · {n} phiên',
    'sync.piEdge': 'Pi 4 cục bộ · {n} phiên',
    'sync.voiceOff': 'Trợ lý tắt',
    'sync.error': 'Lỗi kết nối',
    'sync.piError': 'Không kết nối được Pi 4',
    'sync.refresh': 'Làm mới',
    'pi.voiceOn': 'Voice: Bật',
    'pi.voiceOff': 'Voice: Tắt',
    'pi.restart': 'Restart Pi',
    'pi.restarting': 'Đang khởi động lại Pi 4...',
    'pi.confirmRestart': 'Khởi động lại server Pi 4? (Phiên đo đang chạy sẽ được lưu trước khi restart.)',
    'mode.cfgTitle': 'Cấu hình địa chỉ Pi 4 (hiện tại: {url})',
    'mode.promptUrl': 'Nhập URL HTTPS/HTTP của Raspberry Pi 4 (để trống để dùng mặc định: {def}):',
    'mode.sameOrigin': 'cùng máy chủ hiện tại',
    'header.loading': 'ĐANG TẢI',
    'header.online': 'TRỰC TUYẾN',
    'header.piEdge': 'PI 4 CỤC BỘ',
    'header.demo': 'DỮ LIỆU MẪU',
    'header.error': 'LỖI DỮ LIỆU',
    'header.voice': 'Trợ lý giọng nói',
    'kpi.hr': 'Nhịp tim',
    'kpi.spo2': 'Oxy máu',
    'kpi.sessionsCount': 'Phiên đã ghi',
    'kpi.sessionsMeta': 'Tổng số phiên trong hệ thống',
    'unit.sessions': 'phiên',
    'kpi.sleepScore': 'Điểm giấc ngủ',
    'kpi.eegAlpha': 'Sóng Alpha',
    'kpi.waiting': 'Đang chờ dữ liệu',
    'kpi.noReadings': 'Chưa có số đo',
    'kpi.noSpo2': 'Chưa có số đo SpO₂',
    'kpi.noMuse': 'Chưa có phiên Muse 2',
    'kpi.dailyAvg': 'Trung bình ngày · {date}',
    'kpi.overnightSummary': 'Tổng hợp đêm qua',
    'kpi.sleepHours': 'Tổng thời gian ngủ: {h} giờ',
    'status.noData': 'Chưa có',
    'status.normal': 'Bình thường',
    'status.low': 'Thấp',
    'status.elevated': 'Cao',
    'status.mildLow': 'Thấp nhẹ',
    'status.critical': 'Nguy hiểm',
    'status.good': 'Tốt',
    'status.fair': 'Trung bình',
    'status.noSensor': 'Chưa có',
    'status.paused': 'Tạm ẩn',
    'hr.todayTitle': 'Nhịp tim trong ngày',
    'hr.todaySub': 'Nhật ký ngày ({date}) · ngưỡng nghỉ 60–100 bpm',
    'hr.sampleBadge': 'Mẫu 24h',
    'hr.dailyBadge': 'Theo ngày',
    'hr.trendTitle': 'Xu hướng nhịp tim theo phiên',
    'hr.trendSub': 'BPM trung bình các phiên AWS · nét đứt ngưỡng nghỉ 100 bpm',
    'hr.trendSubPi': 'BPM trung bình các phiên Pi 4 · nét đứt ngưỡng nghỉ 100 bpm',
    'hr.sessionsBadge': '{n} phiên',
    'hr.dataset': 'Nhịp tim (bpm)',
    'hr.upperRef': 'Ngưỡng nghỉ trên (100 bpm)',
    'snapshot.dailyTitle': 'Vận động trong ngày',
    'snapshot.dailySub': 'So với mục tiêu hằng ngày',
    'snapshot.sample': 'Mẫu',
    'snapshot.latestTitle': 'Phiên gần nhất',
    'snapshot.noSession': 'Chưa có phiên đo',
    'snapshot.duration': 'Thời lượng',
    'snapshot.avgHr': 'HR TB',
    'snapshot.spo2': 'SpO₂ TB',
    'snapshot.hrSource': 'Nguồn HR',
    'snapshot.archive': 'Lưu trữ thô',
    'snapshot.s3': 'S3 Gzip',
    'snapshot.pending': 'Đang chờ',
    'snapshot.noDevices': 'Không có thiết bị',
    'snapshot.eegTitle': 'Phổ EEG tương đối ({id})',
    'snapshot.activeMin': 'Phút vận động',
    'snapshot.calories': 'Calo',
    'sessions.title': 'Các phiên gần đây',
    'sessions.sub': 'Lưu tự động từ 1–3 cảm biến · bấm một dòng để xem chi tiết',
    'table.start': 'Thời gian',
    'table.type': 'Loại',
    'table.sensors': 'Cảm biến',
    'table.duration': 'Thời lượng',
    'table.hr': 'HR TB',
    'table.spo2': 'SpO₂',
    'table.archive': 'Lưu trữ',
    'table.loading': 'Đang tải các phiên đo...',
    'table.empty': 'Chưa có phiên đo nào',
    'table.inspectHint': 'Xem chi tiết phiên đo này',
    'insights.title': 'Đánh giá chung',
    'insights.sub': 'Tổng hợp trực tiếp từ số đo thực tế',
    'insights.sampleAi': 'AI mẫu',
    'insights.sessionAi': 'AI phiên đo',
    'insights.liveRules': 'Quy tắc trực tiếp',
    'insights.piModel': 'Mô hình Pi 4',
    'insights.askOllama': 'Tóm tắt Ollama',
    'insights.loadingLlm': 'Đang chạy Ollama...',
    'insights.llmPrefix': '<strong>Ollama (qwen2.5:0.5b):</strong> ',
    'insights.llmErrPrefix': '<strong>Ollama chưa sẵn sàng:</strong> ',
    'insights.hr': '<strong>Nhịp tim {hr} bpm ({st}):</strong> đo qua {dev} lúc {ts}.',
    'insights.spo2': '<strong>SpO₂ {sp}% ({st}):</strong> đo spot qua {dev} lúc {ts}.',
    'insights.archive': '<strong>Lưu trữ &amp; độ phủ:</strong> {s3}/{total} phiên đã sao lưu S3 gzip; {eeg} phiên có dữ liệu EEG Muse 2.',
    'insights.unmeasured': '<strong>Chỉ số chưa đo:</strong> HRV (H303 lặp RR ở 2 Hz) được ẩn để tránh hiển thị số giả.',
    'eeg.picker': 'Phiên đo:',
    'cmp.title': 'So với mức thường của bạn (các phiên trước)',
    'cmp.none': 'Chưa đủ phiên trước đó để so sánh',
    'cmp.hr': 'Nhịp tim',
    'hr.sessionTitle': 'Nhịp tim trong phiên',
    'eeg.hrOnly': 'Chỉ HR',
    'eeg.seriesTitle': 'Sóng não EEG qua đêm',
    'eeg.seriesSub': 'Công suất phổ tương đối theo thời gian ngủ',
    'eeg.seriesBadge': 'Chuỗi thời gian',
    'eeg.barTitle': 'Công suất EEG tương đối — {id}',
    'eeg.barTitleEmpty': 'Công suất EEG tương đối',
    'eeg.barSub': 'Trung bình 4 kênh Muse 2 (TP9, AF7, AF8, TP10) · chớp mắt vùng trán đẩy cao Delta',
    'eeg.barSubEmpty': 'Phiên này không đeo Muse 2 — chọn phiên có nhãn EEG phía trên',
    'eeg.noEeg': 'Không có EEG',
    'eeg.relPower': 'Công suất tương đối (%)',
    'eeg.tooltipRel': '{v}% công suất tương đối',
    'dist.sleepTitle': 'Phân bố giai đoạn ngủ',
    'dist.sleepSub': 'Tỷ trọng tổng thời gian ngủ',
    'dist.eegTitle': 'Thành phần dải tần',
    'dist.eegSub': 'Tỷ trọng 4 dải &amp; các tỉ số chính',
    'sleep.noticeTitle': 'Chưa thu phân giai đoạn giấc ngủ trên phiên chủ động',
    'sleep.noticeBody': 'Phiên thật hiện ghi nhận các trạng thái chủ động ngắn (thiền, tập trung, căng thẳng, vận động). Biểu đồ giấc ngủ (Hypnogram) chỉ hiển thị khi phiên có <code>state_blocks</code> (chế độ mẫu) hoặc dữ liệu giấc ngủ có nhãn PSG.',
    'hyp.title': 'Diễn biến giấc ngủ',
    'hyp.sub': 'Chuyển đổi các giai đoạn theo thời gian',
    'hyp.awake': 'Thức',
    'hyp.light': 'Ngủ nông',
    'hyp.deep': 'Ngủ sâu',
    'sleepVitals.title': 'Nhịp tim & HRV khi ngủ',
    'sleepVitals.sub': 'Biểu đồ hai trục trong phiên ngủ',
    'vitals.rhr': 'HR nghỉ / thấp nhất',
    'vitals.rhrDay': 'Tổng hợp ngày · {date}',
    'vitals.rhrNone': 'Chưa có tổng hợp ngày',
    'vitals.hrv': 'HRV trung bình',
    'vitals.hrvMeta': 'Tạm ẩn: H303 lặp RR ở 2 Hz',
    'vitals.spo2': 'SpO₂ gần nhất / TB',
    'vitals.spo2Latest': 'Đo spot gần nhất · {ts}',
    'vitals.pulse': 'Mạch YX110',
    'vitals.samples': 'Mẫu đo YX110',
    'vitals.spo2Range': 'Khoảng SpO₂: {min}–{max}%',
    'vitals.activity': 'Thời lượng vận động',
    'vitals.calUnit': 'kcal tiêu hao',
    'unit.min': 'phút',
    'unit.readings': 'mẫu',
    'ecg.hr': 'Nhịp tim ECG',
    'ecg.rhr': 'HR nghỉ / thấp nhất',
    'ecg.avg': 'Trung bình H303',
    'ecg.noH303': 'Chưa có phiên H303',
    'ecg.sessionsRange': '{min}–{max} bpm · {n} phiên',
    'spo2.title': 'Số đo SpO₂ (Yuwell YX110)',
    'spo2.sub': 'Gộp 1 giá trị mỗi phút · đường nét đứt ngưỡng 95%',
    'spo2.buckets': '{n} mốc phút',
    'spo2.readings': '{n} số đo',
    'spo2.none': 'Chưa có số đo',
    'spo2.threshold': 'Ngưỡng SpO₂ thấp (95%)',
    'zones.title': 'Vùng nhịp tim mục tiêu',
    'zones.sub': 'Thang tỷ lệ từ 0 đến nhịp tim tối đa ({max} bpm)',
    'zone.warmUp': 'Khởi động',
    'zone.fatBurn': 'Đốt mỡ',
    'zone.aerobic': 'Hiếu khí',
    'zone.anaerobic': 'Kỵ khí',
    'workouts.title': 'Buổi tập trong ngày',
    'workouts.sub': 'Các phiên vận động được ghi nhận',
    'workouts.empty': 'Chưa có buổi tập nào trong ngày này.',
    'workouts.avgHr': 'HR TB',
    'workouts.maxHr': 'HR tối đa',
    'alerts.title': 'Cảnh báo & Theo dõi ngưỡng',
    'alerts.sub': 'So sánh số đo mới nhất với ngưỡng cơ bản (HR 50–100 bpm, SpO₂ ≥ 95%)',
    'alerts.empty': 'Toàn bộ chỉ số đang theo dõi đều nằm trong ngưỡng bình thường.',
    'alerts.elevatedHr': 'Nhịp tim cao',
    'alerts.elevatedHrMsg': 'Số đo mới nhất là {bpm} bpm từ {dev} (vượt ngưỡng nghỉ trên 100 bpm).',
    'alerts.lowHr': 'Nhịp tim thấp',
    'alerts.lowHrMsg': 'Số đo mới nhất là {bpm} bpm từ {dev} (dưới 50 bpm).',
    'alerts.lowSpo2': 'SpO₂ thấp',
    'alerts.lowSpo2Msg': 'Số đo mới nhất là {pct}% từ {dev}. Vui lòng đo lại để xác nhận.',
    'alerts.tagLive': 'Trực tiếp',
    'alerts.tagSample': 'Mẫu',
    'alerts.tagSession': 'Phiên đo',
    'logs.title': 'Nhật ký sức khỏe bằng giọng nói',
    'logs.sub': 'Ghi chú có cấu trúc trích xuất từ hội thoại',
    'logs.subNoApi': 'API nhật ký giọng nói chưa được nối (chỉ hiển thị ở chế độ mẫu)',
    'logs.empty': 'Chưa có nhật ký giọng nói nào.',
    'type.meditation': 'Thiền',
    'type.focus': 'Tập trung',
    'type.stress': 'Căng thẳng',
    'type.workout': 'Tập luyện',
    'type.sleep': 'Giấc ngủ',
    'voice.title': 'Trợ lý giọng nói',
    'voice.live': 'Đang bật mic',
    'voice.offline': 'Sẵn sàng',
    'voice.welcome': 'Nhập câu hỏi hoặc chạm micro để hỏi về các chỉ số sức khỏe mới nhất.',
    'voice.hint1': '"Nhịp tim của tôi bao nhiêu?"',
    'voice.hint2': '"SpO2 hiện tại của tôi?"',
    'voice.hint3': '"Sóng Alpha EEG của tôi?"',
    'chat.placeholder': 'Nhập câu hỏi sức khỏe...',
    'chat.send': 'Gửi',
    'status.idle': 'Nhập câu hỏi hoặc bấm micro',
    'status.listening': 'Đang lắng nghe... hãy nói',
    'status.thinking': 'Đang xử lý câu hỏi...',
    'status.speaking': 'Trợ lý đang trả lời...',
    'status.noSpeech': 'Chưa nghe rõ, hãy nói lại...',
    'status.connectFail': 'Không kết nối được với trợ lý giọng nói',
    'status.connError': 'Lỗi kết nối trợ lý giọng nói',
    'status.micError': 'Lỗi truy cập micro: ',
    'status.audioFail': 'Không phát được âm thanh: ',
    'transcript.hint': 'Đang nghe... hãy nói gì đó',
    'transcript.you': 'Bạn:',
    'chat.cleared': 'Đã xóa hội thoại. Nhập câu hỏi hoặc chạm micro để hỏi lại.',
    'chat.errorPrefix': 'Lỗi: ',
  },
  en: {
    pageTitle: 'Health Hub — Physiological Telemetry',
    'brand.sub': 'Physiological Telemetry',
    'nav.label': 'Workspace',
    'nav.overview': 'Overview',
    'nav.ecg': 'ECG',
    'nav.sleep': 'EEG & Sleep',
    'nav.vitals': 'Vitals',
    'nav.alerts': 'Alerts',
    'sensors.label': 'Connected Sensors',
    'sensor.muse2Desc': 'EEG 256 Hz · PPG',
    'sensor.h303Desc': 'ECG Heart Rate',
    'sensor.yx110Desc': 'Spot SpO₂ · Pulse',
    'sensor.idle': 'Idle',
    'sensor.recorded': 'Recorded',
    'sensor.sample': 'Sample',
    'sensor.connect': 'Connect',
    'sensor.disconnect': 'Stop',
    'sensor.scanning': 'Scanning...',
    'sensor.live': 'Live',
    'sensor.error': 'Error',
    'sensor.connectAll': 'Auto 5m (All)',
    'sensor.stopSave': 'Stop & Save',
    'sensor.recording': '{t} / {m}m',
    'sensor.recordingSaved': '{t} / {m}m · +{n}',
    'sensor.autoRollHint': 'Auto-saves a session every 5 min.',
    'sensor.awsHint': 'Switch to Pi 4 mode to connect BLE sensors.',
    'sensor.switchPi': 'Switch to Pi 4',
    'sensor.savedHint': 'New session saved on Pi 4.',
    'sensor.busy': '...',
    'profile.label': 'Subject Profile',
    'profile.maxhr': 'Max HR',
    'profile.rhr': 'Resting HR',
    'profile.subject': 'Subject {id}',
    'profile.ageUnit': 'yrs',
    'gender.male': 'Male',
    'gender.female': 'Female',
    'gender.other': 'Other',
    'sync.connecting': 'Connecting...',
    'sync.sample': 'Sample dataset',
    'sync.aws': 'AWS synced · {n} sessions',
    'sync.piEdge': 'Pi 4 local · {n} sessions',
    'sync.voiceOff': 'Voice off',
    'sync.error': 'Connection error',
    'sync.piError': 'Pi 4 unreachable',
    'sync.refresh': 'Refresh',
    'pi.voiceOn': 'Voice: On',
    'pi.voiceOff': 'Voice: Off',
    'pi.restart': 'Restart Pi',
    'pi.restarting': 'Restarting Pi 4...',
    'pi.confirmRestart': 'Restart Pi 4 server? (Any active recording will be saved first.)',
    'mode.cfgTitle': 'Configure Pi 4 URL (current: {url})',
    'mode.promptUrl': 'Enter Raspberry Pi 4 HTTPS/HTTP URL (leave blank for default: {def}):',
    'mode.sameOrigin': 'current host',
    'header.loading': 'LOADING',
    'header.online': 'ONLINE',
    'header.piEdge': 'PI 4 EDGE',
    'header.demo': 'DEMO DATA',
    'header.error': 'DATA ERROR',
    'header.voice': 'Voice Assistant',
    'kpi.hr': 'Heart Rate',
    'kpi.spo2': 'Blood Oxygen',
    'kpi.sessionsCount': 'Recorded Sessions',
    'kpi.sessionsMeta': 'Total sessions recorded',
    'unit.sessions': 'sessions',
    'kpi.sleepScore': 'Sleep Score',
    'kpi.eegAlpha': 'EEG Alpha',
    'kpi.waiting': 'Waiting for data',
    'kpi.noReadings': 'No readings recorded',
    'kpi.noSpo2': 'No SpO₂ readings',
    'kpi.noMuse': 'No Muse 2 session',
    'kpi.dailyAvg': 'Daily average · {date}',
    'kpi.overnightSummary': 'Overnight summary',
    'kpi.sleepHours': '{h}h total sleep',
    'status.noData': 'No data',
    'status.normal': 'Normal',
    'status.low': 'Low',
    'status.elevated': 'Elevated',
    'status.mildLow': 'Mild Low',
    'status.critical': 'Critical',
    'status.good': 'Good',
    'status.fair': 'Fair',
    'status.noSensor': 'No sensor',
    'status.paused': 'Paused',
    'hr.todayTitle': 'Heart Rate Today',
    'hr.todaySub': 'Daily log ({date}) · normal resting guide 60–100 bpm',
    'hr.sampleBadge': 'Sample 24h',
    'hr.dailyBadge': 'Daily Log',
    'hr.trendTitle': 'Session Heart Rate Trend',
    'hr.trendSub': 'Mean BPM across recorded AWS sessions · dashed upper resting bound 100 bpm',
    'hr.trendSubPi': 'Mean BPM across local Pi 4 sessions · dashed upper resting bound 100 bpm',
    'hr.sessionsBadge': '{n} Sessions',
    'hr.dataset': 'Heart Rate (bpm)',
    'hr.upperRef': 'Resting Upper (100 bpm)',
    'snapshot.dailyTitle': 'Daily Activity',
    'snapshot.dailySub': 'Progress against daily targets',
    'snapshot.sample': 'Sample',
    'snapshot.latestTitle': 'Latest Session',
    'snapshot.noSession': 'No session recorded',
    'snapshot.duration': 'Duration',
    'snapshot.avgHr': 'Avg HR',
    'snapshot.spo2': 'Avg SpO₂',
    'snapshot.hrSource': 'HR Source',
    'snapshot.archive': 'Raw Archive',
    'snapshot.s3': 'S3 Gzip',
    'snapshot.pending': 'Pending',
    'snapshot.noDevices': 'No devices',
    'snapshot.eegTitle': 'EEG Relative Bands ({id})',
    'snapshot.activeMin': 'Active minutes',
    'snapshot.calories': 'Calories',
    'sessions.title': 'Recent Sessions',
    'sessions.sub': 'Auto-saved from any 1–3 sensors · click a row to inspect',
    'table.start': 'Start Time',
    'table.type': 'Type',
    'table.sensors': 'Sensors',
    'table.duration': 'Duration',
    'table.hr': 'Avg HR',
    'table.spo2': 'SpO₂',
    'table.archive': 'Archive',
    'table.loading': 'Loading sessions...',
    'table.empty': 'No sessions found',
    'table.inspectHint': 'Inspect this session',
    'insights.title': 'General Assessment',
    'insights.sub': 'Derived strictly from loaded metrics',
    'insights.sampleAi': 'Sample AI',
    'insights.sessionAi': 'Session AI',
    'insights.liveRules': 'Live Rules',
    'insights.piModel': 'Pi 4 Model',
    'insights.askOllama': 'Ollama Summary',
    'insights.loadingLlm': 'Running Ollama...',
    'insights.llmPrefix': '<strong>Ollama (qwen2.5:0.5b):</strong> ',
    'insights.llmErrPrefix': '<strong>Ollama unavailable:</strong> ',
    'insights.hr': '<strong>Heart Rate {hr} bpm ({st}):</strong> measured via {dev} at {ts}.',
    'insights.spo2': '<strong>SpO₂ {sp}% ({st}):</strong> spot reading via {dev} at {ts}.',
    'insights.archive': '<strong>Archive &amp; Coverage:</strong> {s3}/{total} sessions backed up to S3 gzip; {eeg} include Muse 2 EEG band summaries.',
    'insights.unmeasured': '<strong>Unmeasured Signal:</strong> HRV (H303 repeats RR at 2 Hz) is intentionally omitted to avoid fabricated data.',
    'eeg.picker': 'Session:',
    'cmp.title': 'Versus your usual (earlier sessions)',
    'cmp.none': 'Not enough earlier sessions to compare',
    'cmp.hr': 'Heart rate',
    'hr.sessionTitle': 'Heart rate during session',
    'eeg.hrOnly': 'HR only',
    'eeg.seriesTitle': 'Overnight EEG Brainwaves',
    'eeg.seriesSub': 'Relative spectral power trajectory over sleep',
    'eeg.seriesBadge': 'Time Series',
    'eeg.barTitle': 'EEG Relative Band Power — {id}',
    'eeg.barTitleEmpty': 'EEG Relative Band Power',
    'eeg.barSub': 'Mean of 4 Muse 2 channels (TP9, AF7, AF8, TP10) · note frontal blink elevates Delta',
    'eeg.barSubEmpty': 'Muse 2 was not worn during this session — select an EEG session above',
    'eeg.noEeg': 'No EEG',
    'eeg.relPower': 'Relative Power (%)',
    'eeg.tooltipRel': '{v}% relative power',
    'dist.sleepTitle': 'Sleep Stage Distribution',
    'dist.sleepSub': 'Share of total sleep duration',
    'dist.eegTitle': 'Spectral Composition',
    'dist.eegSub': '4-band share &amp; key ratios',
    'sleep.noticeTitle': 'Sleep staging is not collected on active sessions',
    'sleep.noticeBody': 'Live sessions record short active states (meditation, focus, stress, workout). Hypnogram and overnight stage distribution are only displayed when a session includes <code>state_blocks</code> (Demo mode) or PSG-labeled sleep data.',
    'hyp.title': 'Sleep Timeline',
    'hyp.sub': 'Stage transitions over session duration',
    'hyp.awake': 'Awake',
    'hyp.light': 'Light',
    'hyp.deep': 'Deep',
    'sleepVitals.title': 'Overnight Heart Rate & HRV',
    'sleepVitals.sub': 'Dual-axis trend during sleep session',
    'vitals.rhr': 'Resting / Lowest HR',
    'vitals.rhrDay': 'Day summary · {date}',
    'vitals.rhrNone': 'No daily record yet',
    'vitals.hrv': 'Average HRV',
    'vitals.hrvMeta': 'Hidden: H303 sends repeated RR at 2 Hz',
    'vitals.spo2': 'Latest / Avg SpO₂',
    'vitals.spo2Latest': 'Latest spot · {ts}',
    'vitals.pulse': 'YX110 Pulse',
    'vitals.samples': 'YX110 Readings',
    'vitals.spo2Range': 'SpO₂ range: {min}–{max}%',
    'vitals.activity': 'Activity Load',
    'vitals.calUnit': 'kcal burned',
    'unit.min': 'min',
    'unit.readings': 'samples',
    'ecg.hr': 'ECG Heart Rate',
    'ecg.rhr': 'Resting / Lowest HR',
    'ecg.avg': 'H303 Average',
    'ecg.noH303': 'No H303 session yet',
    'ecg.sessionsRange': '{min}–{max} bpm · {n} sessions',
    'spo2.title': 'SpO₂ Readings (Yuwell YX110)',
    'spo2.sub': 'Aggregated to 1 reading per minute · dashed clinical threshold at 95%',
    'spo2.buckets': '{n} min buckets',
    'spo2.readings': '{n} readings',
    'spo2.none': 'No readings',
    'spo2.threshold': 'Low SpO₂ Threshold (95%)',
    'zones.title': 'Target Heart Rate Zones',
    'zones.sub': 'Proportional scale from 0 to Max HR ({max} bpm)',
    'zone.warmUp': 'Warm-up',
    'zone.fatBurn': 'Fat burn',
    'zone.aerobic': 'Aerobic',
    'zone.anaerobic': 'Anaerobic',
    'workouts.title': "Today's Workouts",
    'workouts.sub': 'Detected active workout sessions',
    'workouts.empty': 'No workout sessions recorded for this day.',
    'workouts.avgHr': 'Avg HR',
    'workouts.maxHr': 'Max HR',
    'alerts.title': 'Clinical Alerts & Threshold Monitor',
    'alerts.sub': 'Evaluating live readings against clinical bounds (HR 50–100 bpm, SpO₂ ≥ 95%)',
    'alerts.empty': 'All monitored live vitals are within normal thresholds.',
    'alerts.elevatedHr': 'Elevated Heart Rate',
    'alerts.elevatedHrMsg': 'Latest reading is {bpm} bpm from {dev} (above resting upper bound 100 bpm).',
    'alerts.lowHr': 'Low Heart Rate',
    'alerts.lowHrMsg': 'Latest reading is {bpm} bpm from {dev} (below 50 bpm).',
    'alerts.lowSpo2': 'Low SpO₂',
    'alerts.lowSpo2Msg': 'Latest reading is {pct}% from {dev}. Repeat the spot reading to verify.',
    'alerts.tagLive': 'Live',
    'alerts.tagSample': 'Sample',
    'alerts.tagSession': 'Session',
    'logs.title': 'Voice Health Logs',
    'logs.sub': 'Structured notes captured from conversations',
    'logs.subNoApi': 'Voice health logging API is not connected yet (available in Demo mode)',
    'logs.empty': 'No structured voice logs recorded yet.',
    'type.meditation': 'Meditation',
    'type.focus': 'Focus',
    'type.stress': 'Stress',
    'type.workout': 'Workout',
    'type.sleep': 'Sleep',
    'voice.title': 'Voice Agent',
    'voice.live': 'Mic active',
    'voice.offline': 'Ready',
    'voice.welcome': 'Type a question or tap the mic to ask about your latest readings.',
    'voice.hint1': '"What is my heart rate?"',
    'voice.hint2': '"What is my SpO2?"',
    'voice.hint3': '"How is my EEG Alpha wave?"',
    'chat.placeholder': 'Type a health question...',
    'chat.send': 'Send',
    'status.idle': 'Type a question or tap mic',
    'status.listening': 'Listening... go ahead',
    'status.thinking': 'Processing your question...',
    'status.speaking': 'Assistant is replying...',
    'status.noSpeech': "Didn't catch that, try again...",
    'status.connectFail': 'Cannot connect to Voice Agent',
    'status.connError': 'Voice Agent connection error',
    'status.micError': 'Microphone access error: ',
    'status.audioFail': "Couldn't play audio: ",
    'transcript.hint': 'Listening... say something',
    'transcript.you': 'You:',
    'chat.cleared': 'Conversation cleared. Type a question or tap the mic again.',
    'chat.errorPrefix': 'Error: ',
  },
};

let currentLang = (() => {
  try {
    const saved = localStorage.getItem('health_dashboard_lang');
    return saved === 'en' ? 'en' : 'vi';
  } catch (_) {
    return 'vi';
  }
})();

function t(key, vars) {
  let s = I18N[currentLang]?.[key] ?? I18N.en[key] ?? key;
  if (vars) {
    Object.entries(vars).forEach(([k, v]) => { s = s.replaceAll(`{${k}}`, String(v)); });
  }
  return s;
}

// ========== DOM References ==========
const navBtns = document.querySelectorAll('.nav-btn');
const panels = document.querySelectorAll('.panel');
const chatPanel = document.getElementById('chat-panel');
const toggleChatBtn = document.getElementById('toggle-chat');
const closeChatBtn = document.getElementById('chat-close');
const chatArea = document.getElementById('chat');
const orb = document.getElementById('orb');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatSendBtn = document.getElementById('chat-send');
const statusText = document.getElementById('statusText');
const headerDate = document.getElementById('header-date');
const panelHeading = document.getElementById('panel-heading');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const themeToggle = document.getElementById('theme-toggle');
const refreshBtn = document.getElementById('refresh-btn');

// ========== State ==========
let profileData = null;
let vitalsData = null;
let sessionData = null;
let sessionsList = [];
let selectedSession = null;
let recentMeasurements = [];
let alertsData = null;
let latestData = null;
let edgeAnalysis = null;
let deviceStatus = null;
let piHealth = null;
let piCtrlBusy = false;
let devicePollTimer = null;
let lastLiveRefreshAt = 0;
let deviceBusy = new Set();
let activePanel = 'overview';
let loadState = 'loading'; // loading | online | demo | error
let voiceOff = false;
const charts = {};

const DEVICE_LABELS = {
  magene_h303: 'Magene H303',
  muse2: 'Muse 2',
  muse2_ppg: 'Muse 2 PPG',
  yuwell_yx110: 'Yuwell YX110',
  simulator: 'Simulator',
};

const BAND_COLORS = {
  delta: '#4f46e5',
  theta: '#0284c7',
  alpha: '#0d9488',
  beta: '#d97706',
};

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDevice(id) {
  if (!id) return currentLang === 'vi' ? 'Không rõ' : 'Unknown sensor';
  return DEVICE_LABELS[id] || id.replace(/_/g, ' ');
}

function formatSessionType(type) {
  if (!type || type === '—') return '—';
  const key = `type.${String(type).toLowerCase()}`;
  return I18N[currentLang][key] || (type.charAt(0).toUpperCase() + type.slice(1));
}

function formatVNTime(ts, withDate = true) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = currentLang === 'vi' ? 'vi-VN' : 'en-GB';
  const opts = withDate
    ? { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }
    : { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false };
  return d.toLocaleString(locale, opts);
}

function formatDuration(sec) {
  const s = Number(sec);
  if (!Number.isFinite(s) || s <= 0) return '—';
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    return `${h}h ${m}m`;
  }
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
}

function setPill(el, cls, label) {
  if (!el) return;
  el.className = `status-pill ${cls}`;
  el.textContent = label;
}

function hrStatus(bpm) {
  if (!Number.isFinite(bpm) || bpm <= 0) return { cls: 'neutral', label: t('status.noData') };
  if (bpm < 50) return { cls: 'warning', label: t('status.low') };
  if (bpm > 100) return { cls: 'warning', label: t('status.elevated') };
  return { cls: 'normal', label: t('status.normal') };
}

function spo2Status(pct) {
  if (!Number.isFinite(pct) || pct <= 0) return { cls: 'neutral', label: t('status.noData') };
  if (pct < 90) return { cls: 'critical', label: t('status.critical') };
  if (pct < 95) return { cls: 'warning', label: t('status.mildLow') };
  return { cls: 'normal', label: t('status.normal') };
}

function hasEegData(session) {
  const eeg = session?.summary_insights?.average_eeg;
  if (!eeg) return false;
  return (eeg.alpha || 0) + (eeg.beta || 0) + (eeg.theta || 0) + (eeg.delta || 0) > 0;
}

function aggregateSpo2PerMinute(items) {
  const map = new Map();
  [...items]
    .filter(m => m && m.timestamp && Number.isFinite(Number(m.spo2_pct)))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .forEach(m => map.set(m.timestamp.slice(0, 16), m));
  return [...map.values()];
}

// ========== Theme & Language Management ==========
function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  const moon = document.getElementById('theme-icon-moon');
  const sun = document.getElementById('theme-icon-sun');
  if (moon && sun) {
    moon.hidden = next === 'dark';
    sun.hidden = next === 'light';
  }
  themeToggle?.setAttribute('aria-label', next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  try { localStorage.setItem('health_dashboard_theme', next); } catch (_) { /* ignore */ }
}

function renderChatWelcome() {
  const welcome = document.getElementById('chat-welcome');
  if (!welcome) return;
  welcome.innerHTML = `
    <p>${esc(t('voice.welcome'))}</p>
    <div class="hint-chips">
      <span class="hint-chip">${esc(t('voice.hint1'))}</span>
      <span class="hint-chip">${esc(t('voice.hint2'))}</span>
      <span class="hint-chip">${esc(t('voice.hint3'))}</span>
    </div>`;
}

function updateStatusLabels() {
  const statusPill = document.getElementById('data-status-pill');
  const statusLabel = document.getElementById('agent-status-text');
  const syncDot = document.getElementById('sync-dot');
  const syncText = document.getElementById('sync-text');

  if (loadState === 'demo') {
    statusPill.className = 'status-pill warning';
    statusLabel.textContent = t('header.demo');
    syncDot.className = 'sync-dot demo';
    syncText.textContent = t('sync.sample') + (voiceOff ? ` · ${t('sync.voiceOff')}` : '');
  } else if (loadState === 'online') {
    const piMode = isPiMode();
    statusPill.className = 'status-pill normal';
    statusLabel.textContent = t(piMode ? 'header.piEdge' : 'header.online');
    syncDot.className = 'sync-dot online';
    syncText.textContent = t(piMode ? 'sync.piEdge' : 'sync.aws', { n: sessionsList.length }) + (voiceOff ? ` · ${t('sync.voiceOff')}` : '');
  } else if (loadState === 'error') {
    statusPill.className = 'status-pill critical';
    statusLabel.textContent = t('header.error');
    syncDot.className = 'sync-dot error';
    syncText.textContent = t(isPiMode() ? 'sync.piError' : 'sync.error');
  } else {
    statusPill.className = 'status-pill neutral';
    statusLabel.textContent = t('header.loading');
    syncDot.className = 'sync-dot';
    syncText.textContent = t('sync.connecting');
  }
}

function applyLanguage(lang, rerender = true) {
  currentLang = lang === 'en' ? 'en' : 'vi';
  document.documentElement.lang = currentLang;
  document.title = t('pageTitle');
  try { localStorage.setItem('health_dashboard_lang', currentLang); } catch (_) { /* ignore */ }

  document.querySelectorAll('#lang-toggle .lang-btn').forEach(btn => {
    const act = btn.dataset.lang === currentLang;
    btn.classList.toggle('active', act);
    btn.setAttribute('aria-pressed', String(act));
  });

  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });

  setHeaderDate();
  panelHeading.textContent = t(`nav.${activePanel}`);
  updateModeToggleUI();
  updateStatusLabels();
  updatePiPowerControls();
  renderChatWelcome();
  if (chatInput) {
    chatInput.placeholder = t('chat.placeholder');
    chatInput.setAttribute('aria-label', t('chat.placeholder'));
  }
  if (chatSendBtn) {
    chatSendBtn.title = t('chat.send');
    chatSendBtn.setAttribute('aria-label', t('chat.send'));
  }
  if (!agentRunning && !agentBusy) statusText.textContent = t('status.idle');
  setConnectionBadge(agentRunning);

  if (rerender && profileData) {
    renderProfile();
    updateConnectedSensors();
    rerenderCurrentView();
    updateAlertBadge();
    if (isPiMode()) {
      api(`/api/analysis?lang=${encodeURIComponent(currentLang)}`).then(res => {
        edgeAnalysis = res;
        if (activePanel === 'overview') renderInsights();
      }).catch(() => {});
    }
  }
}

function getChartTheme() {
  const s = getComputedStyle(document.documentElement);
  return {
    text: s.getPropertyValue('--text-muted').trim() || '#64748b',
    textStrong: s.getPropertyValue('--text-primary').trim() || '#0f172a',
    grid: s.getPropertyValue('--border').trim() || '#e2e8f0',
    tooltipBg: s.getPropertyValue('--bg-elevated').trim() || '#ffffff',
    tooltipBorder: s.getPropertyValue('--border-strong').trim() || '#cbd5e1',
    rose: s.getPropertyValue('--rose').trim() || '#e11d48',
    sky: s.getPropertyValue('--sky').trim() || '#0284c7',
    teal: s.getPropertyValue('--teal').trim() || '#0d9488',
    amber: s.getPropertyValue('--amber').trim() || '#d97706',
    indigo: s.getPropertyValue('--indigo').trim() || '#4f46e5',
    dark: document.documentElement.dataset.theme === 'dark',
  };
}

function destroyChart(key) {
  if (charts[key]) {
    charts[key].destroy();
    delete charts[key];
  }
}

function baseTooltip() {
  const ct = getChartTheme();
  return {
    backgroundColor: ct.tooltipBg,
    titleColor: ct.textStrong,
    bodyColor: ct.text,
    borderColor: ct.tooltipBorder,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 12 },
    bodyFont: { family: "'JetBrains Mono', monospace", size: 11.5 },
  };
}

// ========== Init ==========
applyTheme((() => {
  try { return localStorage.getItem('health_dashboard_theme') || 'light'; }
  catch (_) { return 'light'; }
})());

document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupChat();
  setupSidebar();
  applyLanguage(currentLang, false);
  updateModeToggleUI();

  document.querySelectorAll('#mode-toggle .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchBackendMode(btn.dataset.mode);
    });
  });

  ['muse2', 'h303', 'yx110'].forEach(dev => {
    document.getElementById(`btn-dev-${dev}`)?.addEventListener('click', () => {
      toggleDevice(dev);
    });
  });
  document.getElementById('btn-dev-toggle-all')?.addEventListener('click', toggleAllDevices);
  document.getElementById('btn-pi-voice-toggle')?.addEventListener('click', togglePiVoice);
  document.getElementById('btn-pi-restart')?.addEventListener('click', restartPiServer);

  document.getElementById('pi-url-btn')?.addEventListener('click', () => {
    const defLabel = DEFAULT_PI_URL || t('mode.sameOrigin');
    const val = window.prompt(t('mode.promptUrl', { def: defLabel }), customPiUrl || DEFAULT_PI_URL);
    if (val === null) return;
    const trimmed = val.trim();
    if (!trimmed) {
      customPiUrl = '';
      try { localStorage.removeItem('health_dashboard_pi_url'); } catch (_) { /* ignore */ }
    } else {
      const normalized = (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).replace(/\/+$/, '');
      customPiUrl = normalized;
      try { localStorage.setItem('health_dashboard_pi_url', normalized); } catch (_) { /* ignore */ }
    }
    switchBackendMode('pi4', true);
  });

  document.querySelectorAll('#lang-toggle .lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.lang === currentLang) return;
      stopAgent(); // also drops the text-chat socket: STT/LLM/TTS language is fixed per connection
      applyLanguage(btn.dataset.lang, true);
    });
  });

  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    rerenderCurrentView();
  });
  refreshBtn?.addEventListener('click', () => location.reload());

  await loadAllData();
  renderProfile();
  updateConnectedSensors();
  renderOverview();
  updateAlertBadge();
});

function setHeaderDate() {
  const now = new Date();
  headerDate.textContent = now.toLocaleDateString(currentLang === 'vi' ? 'vi-VN' : 'en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

// ========== Data Loading & Backend Mode Switching ==========
const AWS_API_URL = typeof API_URL !== 'undefined' ? API_URL : '';
const AWS_AGENT_URL = typeof AGENT_URL !== 'undefined' ? AGENT_URL : '';
const DEFAULT_PI_URL = typeof PI_EDGE_URL !== 'undefined' ? PI_EDGE_URL : '';
const DEFAULT_BACKEND_MODE = (typeof EDGE_MODE !== 'undefined' && EDGE_MODE === 'pi4') ? 'pi4' : 'aws';
const DEMO = typeof API_URL === 'undefined' && typeof EDGE_MODE === 'undefined';

let backendMode = (() => {
  try {
    const saved = localStorage.getItem('health_dashboard_mode');
    if (saved === 'aws' || saved === 'pi4') return saved;
  } catch (_) { /* ignore */ }
  return DEFAULT_BACKEND_MODE;
})();

let customPiUrl = (() => {
  try { return (localStorage.getItem('health_dashboard_pi_url') || '').trim(); }
  catch (_) { return ''; }
})();

let loadSeq = 0;

function isPiMode() { return !DEMO && backendMode === 'pi4'; }
function getPiBaseUrl() { return (customPiUrl || DEFAULT_PI_URL).replace(/\/+$/, ''); }
function getApiBase() { return isPiMode() ? getPiBaseUrl() : AWS_API_URL.replace(/\/+$/, ''); }
function getAgentBase() {
  if (isPiMode()) {
    const pi = getPiBaseUrl();
    return pi || location.origin;
  }
  return (AWS_AGENT_URL || location.origin).replace(/\/+$/, '');
}
function getAgentWsUrl() { return getAgentBase().replace(/^http/, 'ws') + '/ws'; }

const api = (path, timeoutMs = 6000) => fetch(`${getApiBase()}${path}`, {
  signal: AbortSignal.timeout(timeoutMs),
}).then(r => {
  if (!r.ok) throw new Error(`GET ${path} ${r.status}`);
  return r.json();
});

const postApi = (path, body = {}, timeoutMs = 8000) => fetch(`${getApiBase()}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(timeoutMs),
}).then(async r => {
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `POST ${path} ${r.status}`);
  return data;
});

function stopDevicePolling() {
  if (devicePollTimer) {
    clearInterval(devicePollTimer);
    devicePollTimer = null;
  }
}

function startDevicePolling() {
  stopDevicePolling();
  if (!isPiMode() || !deviceStatus?.running) return;
  devicePollTimer = setInterval(fetchDeviceStatus, 2000);
}

async function fetchDeviceStatus() {
  if (!isPiMode()) {
    stopDevicePolling();
    return;
  }
  const wasRunning = Boolean(deviceStatus?.running);
  const prevSaved = deviceStatus?.saved_sessions_count || 0;
  try {
    const next = await api('/api/devices', 4000);
    deviceStatus = next;
    updateConnectedSensors();
    if (wasRunning && !next.running) {
      stopDevicePolling();
      await refreshAfterSessionStop();
    } else if ((next.saved_sessions_count || 0) > prevSaved) {
      lastLiveRefreshAt = Date.now();
      await refreshAfterSessionStop();
    } else if (next.running && Date.now() - lastLiveRefreshAt >= 8000) {
      lastLiveRefreshAt = Date.now();
      await loadAllData();
      rerenderCurrentView();
      updateAlertBadge();
    } else if (!next.running) {
      stopDevicePolling();
    }
  } catch (_) {
    /* keep existing UI status on transient poll hiccup */
  }
}

async function refreshAfterSessionStop() {
  await loadAllData();
  renderProfile();
  updateConnectedSensors();
  rerenderCurrentView();
  updateAlertBadge();
}

async function toggleDevice(devKey) {
  if (!isPiMode() || deviceBusy.has(devKey)) return;
  const info = deviceStatus?.devices?.[devKey];
  const wasEnabled = Boolean(info?.enabled);
  const wasRunning = Boolean(deviceStatus?.running);
  deviceBusy.add(devKey);
  updateConnectedSensors();
  try {
    const next = wasEnabled
      ? await postApi('/api/devices/disconnect', { device: devKey })
      : await postApi('/api/devices/connect', { device: devKey, session_type: 'meditation', roll_minutes: 5 });
    deviceStatus = next;
    lastLiveRefreshAt = Date.now();
    if (next.running) startDevicePolling();
    else stopDevicePolling();
    if (wasRunning && !next.running) await refreshAfterSessionStop();
  } catch (e) {
    console.error('Device toggle failed:', e);
    const hint = document.getElementById('sensor-hint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = e.message;
    }
  } finally {
    deviceBusy.delete(devKey);
    updateConnectedSensors();
  }
}

async function toggleAllDevices() {
  if (!isPiMode() || deviceBusy.has('all')) return;
  const running = Boolean(deviceStatus?.running);
  deviceBusy.add('all');
  updateConnectedSensors();
  try {
    const next = running
      ? await postApi('/api/devices/disconnect', { device: 'all' })
      : await postApi('/api/devices/connect', { devices: ['muse2', 'h303', 'yx110'], session_type: 'meditation', roll_minutes: 5 });
    deviceStatus = next;
    lastLiveRefreshAt = Date.now();
    if (next.running) startDevicePolling();
    else stopDevicePolling();
    if (running && !next.running) await refreshAfterSessionStop();
  } catch (e) {
    console.error('Device batch toggle failed:', e);
    const hint = document.getElementById('sensor-hint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = e.message;
    }
  } finally {
    deviceBusy.delete('all');
    updateConnectedSensors();
  }
}

function setVoiceButtonVisible(visible) {
  if (toggleChatBtn) {
    toggleChatBtn.hidden = !visible;
    toggleChatBtn.style.display = visible ? '' : 'none';
  }
  if (!visible) {
    chatPanel?.classList.remove('open');
    toggleChatBtn?.classList.remove('active');
  }
}

function updatePiPowerControls() {
  const wrap = document.getElementById('pi-power-controls');
  const voiceBtn = document.getElementById('btn-pi-voice-toggle');
  const voiceLbl = document.getElementById('btn-pi-voice-label');
  const restartBtn = document.getElementById('btn-pi-restart');
  if (!wrap) return;
  const show = isPiMode() && loadState === 'online' && Boolean(piHealth);
  wrap.hidden = !show;
  if (!show) return;
  const isOn = Boolean(piHealth.voice_ready);
  if (voiceBtn) {
    voiceBtn.classList.toggle('is-on', isOn);
    voiceBtn.setAttribute('aria-pressed', String(isOn));
    voiceBtn.disabled = piCtrlBusy;
  }
  if (voiceLbl) voiceLbl.textContent = t(isOn ? 'pi.voiceOn' : 'pi.voiceOff');
  if (restartBtn) restartBtn.disabled = piCtrlBusy;
}

async function togglePiVoice() {
  if (!isPiMode() || piCtrlBusy || !piHealth) return;
  const target = !piHealth.voice_ready;
  piCtrlBusy = true;
  updatePiPowerControls();
  try {
    const res = await postApi('/api/voice/toggle', { enabled: target }, 25000);
    piHealth.voice_enabled = res.voice_enabled;
    piHealth.voice_ready = res.voice_ready;
    if (res.voice_ready) {
      voiceOff = false;
      setVoiceButtonVisible(true);
    } else {
      if (agentRunning) stopAgent();
      voiceOff = true;
      setVoiceButtonVisible(false);
    }
    updateStatusLabels();
  } catch (e) {
    console.error('Voice toggle failed:', e);
    const hint = document.getElementById('sensor-hint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = e.message;
    }
  } finally {
    piCtrlBusy = false;
    updatePiPowerControls();
  }
}

async function restartPiServer() {
  if (!isPiMode() || piCtrlBusy) return;
  if (!window.confirm(t('pi.confirmRestart'))) return;
  if (agentRunning) stopAgent();
  stopDevicePolling();
  piCtrlBusy = true;
  updatePiPowerControls();
  const syncText = document.getElementById('sync-text');
  if (syncText) syncText.textContent = t('pi.restarting');
  try {
    await postApi('/api/system/restart', {}, 5000);
  } catch (_) {
    /* server may close socket while exiting for systemd restart */
  }
  let back = false;
  for (let i = 0; i < 16; i++) {
    await new Promise(r => setTimeout(r, 1500));
    try {
      await api('/api/health', 2500);
      back = true;
      break;
    } catch (_) { /* still restarting */ }
  }
  piCtrlBusy = false;
  if (back) await refreshAfterSessionStop();
  else {
    loadState = 'error';
    updateStatusLabels();
    updatePiPowerControls();
  }
}

function updateModeToggleUI() {
  const wrap = document.getElementById('mode-toggle');
  if (!wrap) return;
  wrap.hidden = DEMO;
  wrap.querySelectorAll('.mode-btn').forEach(btn => {
    const act = btn.dataset.mode === backendMode;
    btn.classList.toggle('active', act);
    btn.setAttribute('aria-pressed', String(act));
  });
  const cfgBtn = document.getElementById('pi-url-btn');
  if (cfgBtn) {
    const label = t('mode.cfgTitle', { url: getPiBaseUrl() || t('mode.sameOrigin') });
    cfgBtn.title = label;
    cfgBtn.setAttribute('aria-label', label);
  }
}

async function switchBackendMode(nextMode, force = false) {
  const target = nextMode === 'pi4' ? 'pi4' : 'aws';
  if (!force && target === backendMode) return;
  if (agentRunning) stopAgent();
  stopDevicePolling();
  deviceStatus = null;
  piHealth = null;
  piCtrlBusy = false;
  deviceBusy.clear();
  backendMode = target;
  try { localStorage.setItem('health_dashboard_mode', backendMode); } catch (_) { /* ignore */ }
  edgeAnalysis = null;
  voiceOff = false;
  setVoiceButtonVisible(false);
  loadState = 'loading';
  updateModeToggleUI();
  updateStatusLabels();
  updatePiPowerControls();
  await loadAllData();
  renderProfile();
  updateConnectedSensors();
  rerenderCurrentView();
  updateAlertBadge();
}

function emptyVitals() {
  return {
    heart_rate_log: [],
    blood_oxygen_log: [],
    workout_sessions: [],
    activities: { active_minutes: 0, calories_burned_kcal: 0 },
    metadata: { date: '' },
    daily_summary: { sleep_summary: {} },
  };
}

function emptySession() {
  return {
    metadata: { session_id: '—', session_type: '—', duration_seconds: 0, devices: [] },
    summary_insights: { overall_score: 0, average_vitals: {}, average_eeg: {}, alerts: [], ai_summary_bullets: [] },
    cognitive_states: { state_blocks: [], state_distribution: {} },
    eeg_series: [],
    vitals_series: [],
  };
}

async function loadAllData() {
  const seq = ++loadSeq;
  const piMode = isPiMode();
  try {
    const [profile, vitals, sessionsResp, measurementsResp, alerts, latest, analysisResp, healthResp, devStatusResp] = await Promise.all([
      fetch('data/user_profile.json').then(r => r.json()),
      DEMO ? fetch('data/daily_vitals.json').then(r => r.json()) : api('/vitals/daily').catch(() => null),
      DEMO ? fetch('data/active_session.json').then(r => r.json()).then(s => [s]) : api('/sessions?limit=10'),
      DEMO ? Promise.resolve([]) : api('/measurements?limit=1000').catch(() => []),
      fetch('data/assistant_alerts.json').then(r => r.json()),
      DEMO ? Promise.resolve(null) : api('/vitals/latest').catch(() => null),
      piMode ? api(`/api/analysis?lang=${encodeURIComponent(currentLang)}`).catch(() => null) : Promise.resolve(null),
      piMode ? api('/api/health', 4500) : Promise.resolve(null),
      piMode ? api('/api/devices', 4000).catch(() => null) : Promise.resolve(null),
    ]);
    if (seq !== loadSeq) return;

    profileData = profile;
    const rawVitals = vitals || {};
    vitalsData = {
      heart_rate_log: [],
      blood_oxygen_log: [],
      workout_sessions: [],
      activities: { active_minutes: 0, calories_burned_kcal: 0 },
      metadata: { date: '' },
      ...rawVitals,
      daily_summary: { sleep_summary: {}, ...rawVitals.daily_summary },
    };

    sessionsList = (Array.isArray(sessionsResp) ? sessionsResp : []).map(s => ({
      eeg_series: [],
      vitals_series: [],
      ...s,
      metadata: { devices: [], ...s?.metadata },
      summary_insights: { alerts: [], ai_summary_bullets: [], average_vitals: {}, average_eeg: {}, ...s?.summary_insights },
      cognitive_states: { state_blocks: [], state_distribution: {}, ...s?.cognitive_states },
    }));

    sessionData = sessionsList[0] || emptySession();
    selectedSession = null; // each panel shows its latest session until the user picks one
    recentMeasurements = Array.isArray(measurementsResp) ? measurementsResp : [];
    alertsData = alerts;
    latestData = latest;
    edgeAnalysis = analysisResp;
    piHealth = healthResp;
    deviceStatus = devStatusResp;
    if (piMode && deviceStatus?.running) startDevicePolling();
    else stopDevicePolling();

    loadState = DEMO ? 'demo' : 'online';
    updateStatusLabels();
    updatePiPowerControls();

    const agentBase = getAgentBase();
    if (agentBase) {
      fetch(`${agentBase}/api/config`, { signal: AbortSignal.timeout(3000) })
        .then(r => {
          if (seq !== loadSeq) return;
          if (!r.ok) throw new Error(r.status);
          setVoiceButtonVisible(true);
          voiceOff = false;
          updateStatusLabels();
        })
        .catch(() => {
          if (seq !== loadSeq) return;
          setVoiceButtonVisible(false);
          voiceOff = true;
          updateStatusLabels();
        });
    } else {
      setVoiceButtonVisible(false);
      voiceOff = true;
      updateStatusLabels();
    }
  } catch (e) {
    if (seq !== loadSeq) return;
    console.error('Error loading data:', e);
    vitalsData = emptyVitals();
    sessionsList = [];
    sessionData = emptySession();
    selectedSession = null;
    recentMeasurements = [];
    latestData = null;
    edgeAnalysis = null;
    piHealth = null;
    deviceStatus = null;
    stopDevicePolling();
    setVoiceButtonVisible(false);
    voiceOff = true;
    loadState = 'error';
    updateStatusLabels();
    updatePiPowerControls();
  }
}

// ========== Navigation ==========
function switchPanel(target) {
  activePanel = target;
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.panel === target));
  panels.forEach(p => p.classList.toggle('active', p.id === `panel-${target}`));
  panelHeading.textContent = t(`nav.${target}`);
  renderSessionPicker(null); // hidden unless the panel below re-renders it

  if (target === 'overview') renderOverview();
  if (target === 'ecg') renderEcg();
  if (target === 'sleep') renderSleep();
  if (target === 'vitals') renderVitals();
  if (target === 'alerts') renderAlerts();

  if (window.innerWidth <= 900) {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
  }
}

function rerenderCurrentView() {
  switchPanel(activePanel);
}

function setupNavigation() {
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
  });
}

function setupSidebar() {
  const close = () => {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
  };
  menuToggle?.addEventListener('click', () => {
    const open = sidebar.classList.toggle('open');
    sidebarBackdrop.classList.toggle('open', open);
  });
  sidebarBackdrop?.addEventListener('click', close);
}

// ========== Connected Sensors (Sidebar) ==========
function formatElapsed(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function updateConnectedSensors() {
  const seen = new Set();
  sessionsList.forEach(s => (s.metadata?.devices || []).forEach(d => seen.add(d)));
  if (latestData?.heart_rate?.source_device) seen.add(latestData.heart_rate.source_device);
  if (latestData?.spo2?.source_device) seen.add(latestData.spo2.source_device);
  if (recentMeasurements.length > 0) seen.add('yuwell_yx110');
  if (DEMO) ['muse2', 'magene_h303', 'yuwell_yx110'].forEach(d => seen.add(d));

  const showPiControls = isPiMode() && loadState === 'online' && Boolean(deviceStatus);
  const ctrlWrap = document.getElementById('sensor-controls');
  const timerEl = document.getElementById('sensor-session-timer');
  const toggleAllBtn = document.getElementById('btn-dev-toggle-all');
  const hintEl = document.getElementById('sensor-hint');

  const map = [
    ['muse2', seen.has('muse2') || seen.has('muse2_ppg')],
    ['h303', seen.has('magene_h303')],
    ['yx110', seen.has('yuwell_yx110')],
  ];

  map.forEach(([id, recorded]) => {
    const row = document.getElementById(`sensor-${id}`);
    const st = document.getElementById(`sensor-${id}-state`);
    const btn = document.getElementById(`btn-dev-${id}`);
    if (!row) return;

    row.classList.toggle('is-pi', showPiControls);
    if (showPiControls) {
      const info = deviceStatus.devices?.[id] || { enabled: false, state: 'idle' };
      const state = info.state || 'idle';
      const enabled = Boolean(info.enabled);
      row.classList.toggle('live', state === 'connected');
      row.classList.toggle('scanning', state === 'scanning');
      row.classList.toggle('error', state === 'error');
      row.classList.toggle('active', state === 'connected' || (!enabled && recorded));
      if (st) {
        if (state === 'connected') st.textContent = t('sensor.live');
        else if (state === 'scanning') st.textContent = t('sensor.scanning');
        else if (state === 'error') st.textContent = t('sensor.error');
        else st.textContent = recorded ? t('sensor.recorded') : t('sensor.idle');
      }
      if (btn) {
        btn.hidden = false;
        btn.disabled = deviceBusy.has(id) || deviceBusy.has('all') || !deviceStatus.gateway_available;
        btn.classList.toggle('connected', enabled);
        btn.textContent = deviceBusy.has(id)
          ? t('sensor.busy')
          : t(enabled ? 'sensor.disconnect' : 'sensor.connect');
      }
    } else {
      row.classList.remove('live', 'scanning', 'error');
      row.classList.toggle('active', recorded);
      if (st) st.textContent = recorded ? t(DEMO ? 'sensor.sample' : 'sensor.recorded') : t('sensor.idle');
      if (btn) btn.hidden = true;
    }
  });

  if (ctrlWrap) ctrlWrap.hidden = !showPiControls;
  if (showPiControls) {
    const running = Boolean(deviceStatus.running);
    if (timerEl) {
      if (running) {
        const chunkSec = deviceStatus.chunk_elapsed_seconds ?? deviceStatus.elapsed_seconds ?? 0;
        const rollMin = deviceStatus.roll_minutes || 5;
        const savedN = deviceStatus.saved_sessions_count || 0;
        timerEl.textContent = savedN > 0
          ? t('sensor.recordingSaved', { t: formatElapsed(chunkSec), m: rollMin, n: savedN })
          : t('sensor.recording', { t: formatElapsed(chunkSec), m: rollMin });
      } else {
        timerEl.textContent = '';
      }
    }
    if (toggleAllBtn) {
      toggleAllBtn.disabled = deviceBusy.has('all') || !deviceStatus.gateway_available;
      toggleAllBtn.classList.toggle('running', running);
      toggleAllBtn.textContent = deviceBusy.has('all')
        ? t('sensor.busy')
        : t(running ? 'sensor.stopSave' : 'sensor.connectAll');
    }
    if (hintEl) {
      if (!running) {
        hintEl.hidden = false;
        hintEl.textContent = deviceStatus.last_session_msg || t('sensor.autoRollHint');
      } else {
        hintEl.hidden = true;
        hintEl.textContent = '';
      }
    }
  } else if (hintEl) {
    if (!DEMO && !isPiMode()) {
      hintEl.hidden = false;
      hintEl.innerHTML = `${esc(t('sensor.awsHint'))}<button type="button" class="sensor-hint-link" id="btn-hint-switch-pi">${esc(t('sensor.switchPi'))}</button>`;
      document.getElementById('btn-hint-switch-pi')?.addEventListener('click', () => switchBackendMode('pi4'));
    } else {
      hintEl.hidden = true;
      hintEl.textContent = '';
    }
  }
}

// ========== Profile ==========
function renderProfile() {
  if (!profileData) return;
  const d = profileData.demographics;
  const genderText = t(d.gender === 'male' ? 'gender.male' : d.gender === 'female' ? 'gender.female' : 'gender.other');
  document.getElementById('profile-name').textContent = t('profile.subject', { id: profileData.metadata.user_id.split('-').pop() });
  document.getElementById('profile-meta').textContent = `${d.age} ${t('profile.ageUnit')} · ${genderText} · ${d.height_cm} cm / ${d.weight_kg} kg`;
  document.getElementById('stat-bmi').textContent = d.calculated_metrics.bmi.toFixed(1);
  document.getElementById('stat-bmr').textContent = `${d.calculated_metrics.bmr_kcal} kcal`;
  document.getElementById('stat-maxhr').textContent = `${profileData.physiological_baselines.max_heart_rate} bpm`;
  const rhr = profileData.physiological_baselines.resting_heart_rate?.avg;
  document.getElementById('stat-rhr').textContent = rhr ? `${rhr} bpm` : '—';
}

// ========== Overview Panel ==========
function renderOverview() {
  if (!vitalsData || !sessionData) return;

  // 1. Heart Rate KPI
  const hrLog = vitalsData.heart_rate_log || [];
  const hrVal = !DEMO && latestData?.heart_rate?.bpm
    ? Number(latestData.heart_rate.bpm)
    : (hrLog.length ? Number(hrLog[hrLog.length - 1].bpm) : null);
  const hrMeta = !DEMO && latestData?.heart_rate
    ? `${formatDevice(latestData.heart_rate.source_device)} · ${formatVNTime(latestData.heart_rate.timestamp)}`
    : (hrLog.length ? `${formatDevice(hrLog[hrLog.length - 1].source_device)} · ${formatVNTime(hrLog[hrLog.length - 1].timestamp)}` : t('kpi.noReadings'));
  const hSt = hrStatus(hrVal);
  document.getElementById('ov-hr').textContent = hrVal ?? '—';
  document.getElementById('ov-hr-meta').textContent = hrMeta;
  setPill(document.getElementById('ov-hr-status'), hSt.cls, hSt.label);
  document.getElementById('stat-card-hr').classList.toggle('is-warning', hSt.cls === 'warning');

  // 2. SpO2 KPI
  const spo2Val = !DEMO && latestData?.spo2?.spo2_pct
    ? Number(latestData.spo2.spo2_pct)
    : (vitalsData.daily_summary?.average_blood_oxygen_pct ?? null);
  const spo2Meta = !DEMO && latestData?.spo2
    ? `${formatDevice(latestData.spo2.source_device)} · ${formatVNTime(latestData.spo2.timestamp)}`
    : (spo2Val != null ? t('kpi.dailyAvg', { date: vitalsData.metadata?.date || t('snapshot.sample') }) : t('kpi.noSpo2'));
  const sSt = spo2Status(spo2Val);
  document.getElementById('ov-spo2').textContent = spo2Val ?? '—';
  document.getElementById('ov-spo2-meta').textContent = spo2Meta;
  setPill(document.getElementById('ov-spo2-status'), sSt.cls, sSt.label);
  document.getElementById('stat-card-spo2').classList.toggle('is-critical', sSt.cls === 'critical');

  // 3. Sleep Score (Demo) OR Latest EEG Alpha (Live)
  const sleepSummary = vitalsData.daily_summary?.sleep_summary || {};
  const eegSession = sessionsList.find(hasEegData);
  if (sleepSummary.sleep_score) {
    const hrs = sleepSummary.total_sleep_seconds ? (sleepSummary.total_sleep_seconds / 3600).toFixed(1) : null;
    document.getElementById('ov-third-label').textContent = t('kpi.sleepScore');
    document.getElementById('ov-sleep').textContent = sleepSummary.sleep_score;
    document.getElementById('ov-third-unit').textContent = 'pts';
    document.getElementById('ov-third-meta').textContent = hrs ? t('kpi.sleepHours', { h: hrs }) : t('kpi.overnightSummary');
    setPill(document.getElementById('ov-third-status'), sleepSummary.sleep_score >= 75 ? 'normal' : 'warning', sleepSummary.sleep_score >= 75 ? t('status.good') : t('status.fair'));
  } else if (eegSession) {
    const alphaPct = (eegSession.summary_insights.average_eeg.alpha * 100).toFixed(1);
    document.getElementById('ov-third-label').textContent = t('kpi.eegAlpha');
    document.getElementById('ov-sleep').textContent = alphaPct;
    document.getElementById('ov-third-unit').textContent = '% rel';
    document.getElementById('ov-third-meta').textContent = `Muse 2 · ${formatVNTime(eegSession.metadata.timestamp_start)}`;
    setPill(document.getElementById('ov-third-status'), 'info', '8–12 Hz');
  } else {
    document.getElementById('ov-third-label').textContent = t('kpi.eegAlpha');
    document.getElementById('ov-sleep').textContent = '—';
    document.getElementById('ov-third-unit').textContent = '% rel';
    document.getElementById('ov-third-meta').textContent = t('kpi.noMuse');
    setPill(document.getElementById('ov-third-status'), 'neutral', t('status.noData'));
  }

  // 4. Recorded Sessions KPI
  document.getElementById('ov-score').textContent = sessionsList.length;
  setPill(
    document.getElementById('ov-score-status'),
    sessionsList.length > 0 ? 'info' : 'neutral',
    sessionsList.length > 0 ? (isPiMode() ? 'Pi 4' : 'AWS') : t('status.noData')
  );

  renderSessionSnapshot(eegSession || sessionData);
  renderRecentSessionsTable();
  renderInsights();
}

// ========== ECG Panel ==========
function renderEcg() {
  if (!vitalsData) return;
  const ds = vitalsData.daily_summary || {};
  const hrLog = vitalsData.heart_rate_log || [];
  const h303Sessions = sessionsList.filter(
    s => s.summary_insights?.average_vitals?.heart_rate_source === 'magene_h303'
      && Number(s.summary_insights?.average_vitals?.heart_rate_bpm) > 0
  );
  const h303Bpms = h303Sessions.map(s => Number(s.summary_insights.average_vitals.heart_rate_bpm));

  const latestH303 = h303Sessions[0];
  const ecgHrVal = latestH303
    ? Math.round(Number(latestH303.summary_insights.average_vitals.heart_rate_bpm))
    : (!DEMO && latestData?.heart_rate?.bpm
      ? Number(latestData.heart_rate.bpm)
      : (hrLog.length ? Number(hrLog[hrLog.length - 1].bpm) : null));
  const ecgHrMeta = latestH303
    ? `Magene H303 · ${formatVNTime(latestH303.metadata?.timestamp_start)}`
    : (!DEMO && latestData?.heart_rate
      ? `${formatDevice(latestData.heart_rate.source_device)} · ${formatVNTime(latestData.heart_rate.timestamp)}`
      : (hrLog.length ? `${formatDevice(hrLog[hrLog.length - 1].source_device)} · ${formatVNTime(hrLog[hrLog.length - 1].timestamp)}` : t('kpi.noReadings')));
  const eSt = hrStatus(ecgHrVal);
  document.getElementById('ecg-hr').textContent = ecgHrVal ?? '—';
  document.getElementById('ecg-hr-meta').textContent = ecgHrMeta;
  setPill(document.getElementById('ecg-hr-status'), eSt.cls, eSt.label);

  const rhrVal = ds.resting_heart_rate_bpm ?? (h303Bpms.length ? Math.round(Math.min(...h303Bpms)) : null);
  document.getElementById('ecg-rhr').textContent = rhrVal ?? '—';
  document.getElementById('ecg-rhr-meta').textContent = vitalsData.metadata?.date
    ? t('vitals.rhrDay', { date: vitalsData.metadata.date })
    : (h303Bpms.length ? 'Magene H303' : t('vitals.rhrNone'));

  if (h303Bpms.length) {
    const mean = Math.round(h303Bpms.reduce((a, b) => a + b, 0) / h303Bpms.length);
    document.getElementById('ecg-avg').textContent = mean;
    document.getElementById('ecg-avg-meta').textContent = t('ecg.sessionsRange', {
      min: Math.round(Math.min(...h303Bpms)),
      max: Math.round(Math.max(...h303Bpms)),
      n: h303Bpms.length,
    });
  } else {
    document.getElementById('ecg-avg').textContent = '—';
    document.getElementById('ecg-avg-meta').textContent = t('ecg.noH303');
  }

  // Live mode: the cards describe one session, not the day / all-session aggregates.
  const session = DEMO ? null : selectedSession || sessionsList[0];
  renderSessionPicker(session);
  document.getElementById('ecg-card-rhr').hidden = Boolean(session);
  document.getElementById('ecg-card-avg').hidden = Boolean(session);
  if (session) {
    const v = session.summary_insights.average_vitals;
    const bpm = Number(v.heart_rate_bpm) > 0 ? Math.round(Number(v.heart_rate_bpm)) : null;
    const st = hrStatus(bpm);
    document.getElementById('ecg-hr').textContent = bpm ?? '—';
    document.getElementById('ecg-hr-meta').textContent = `${formatDevice(v.heart_rate_source)} · ${formatVNTime(session.metadata.timestamp_start)} · ${formatDuration(session.metadata.duration_seconds)}`;
    setPill(document.getElementById('ecg-hr-status'), st.cls, st.label);
  }

  // shortcut: H303 RR repeats at a fixed 2 Hz, so session hrv_ms is not a real HRV (04_Data/gateway/session.py);
  // show it again once beat-to-beat RR or PPG HRV exists.
  document.getElementById('ecg-hrv').textContent = '--';

  renderHRDailyChart(session);
  renderHRZones();
}

function renderHRDailyChart(session) {
  destroyChart('hrDaily');
  const canvas = document.getElementById('chart-hr-daily');
  if (!canvas) return;
  const ct = getChartTheme();
  const hrLog = vitalsData.heart_rate_log || [];

  let labels = [];
  let values = [];
  let metas = [];

  // shortcut: uploaded sessions carry only averages, so without vitals_series the chart stays a
  // cross-session trend with the chosen session enlarged; upload a per-second series to plot inside one.
  const series = session?.vitals_series?.length >= 2 ? session.vitals_series : null;
  let picked = -1;

  if (series) {
    document.getElementById('hr-chart-title').textContent = t('hr.sessionTitle');
    document.getElementById('hr-chart-sub').textContent = formatVNTime(session.metadata.timestamp_start);
    document.getElementById('hr-chart-badge').textContent = formatDuration(session.metadata.duration_seconds);
    labels = series.map(d => d.timestamp);
    values = series.map(d => Number(d.heart_rate));
  } else if (!session && hrLog.length >= 2) {
    document.getElementById('hr-chart-title').textContent = t('hr.todayTitle');
    document.getElementById('hr-chart-sub').textContent = t('hr.todaySub', { date: vitalsData.metadata?.date || t('snapshot.sample') });
    document.getElementById('hr-chart-badge').textContent = DEMO ? t('hr.sampleBadge') : t('hr.dailyBadge');
    labels = hrLog.map(d => formatVNTime(d.timestamp, false));
    values = hrLog.map(d => Number(d.bpm));
    metas = hrLog.map(d => formatDevice(d.source_device));
  } else if (sessionsList.length > 0) {
    document.getElementById('hr-chart-title').textContent = t('hr.trendTitle');
    document.getElementById('hr-chart-sub').textContent = t(isPiMode() ? 'hr.trendSubPi' : 'hr.trendSub');
    document.getElementById('hr-chart-badge').textContent = t('hr.sessionsBadge', { n: sessionsList.length });
    const chronological = [...sessionsList].reverse();
    labels = chronological.map(s => formatVNTime(s.metadata?.timestamp_start, true));
    values = chronological.map(s => Number(s.summary_insights?.average_vitals?.heart_rate_bpm || 0));
    picked = chronological.indexOf(session);
    metas = chronological.map(s => `${formatSessionType(s.metadata?.session_type)} · ${formatDuration(s.metadata?.duration_seconds)} · ${formatDevice(s.summary_insights?.average_vitals?.heart_rate_source)}`);
  }

  const ref100 = labels.map(() => 100);
  charts.hrDaily = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: t('hr.dataset'),
          data: values,
          borderColor: ct.rose,
          backgroundColor: (c) => {
            const g = c.chart.ctx.createLinearGradient(0, 0, 0, c.chart.height);
            g.addColorStop(0, ct.dark ? 'rgba(251,113,133,0.22)' : 'rgba(225,29,72,0.12)');
            g.addColorStop(1, 'rgba(225,29,72,0)');
            return g;
          },
          fill: true,
          tension: 0.35,
          borderWidth: 2.2,
          pointRadius: values.map((_, i) => (i === picked ? 9 : (values.length > 20 ? 2.5 : 5))),
          pointHoverRadius: 7,
          pointBackgroundColor: ct.rose,
          pointBorderColor: ct.dark ? '#111827' : '#ffffff',
          pointBorderWidth: 2,
        },
        {
          label: t('hr.upperRef'),
          data: ref100,
          borderColor: ct.amber,
          borderDash: [5, 5],
          borderWidth: 1.25,
          pointRadius: 0,
          fill: false,
          tension: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: { color: ct.text, boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11, family: "'Plus Jakarta Sans', sans-serif" } },
        },
        tooltip: {
          ...baseTooltip(),
          callbacks: {
            afterBody: (items) => {
              const idx = items[0]?.dataIndex;
              return idx != null && metas[idx] ? metas[idx] : '';
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, maxTicksLimit: 8 } },
        y: { grid: { color: ct.grid }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, suggestedMin: 45, suggestedMax: 120 },
      },
    },
  });
}

function renderSessionSnapshot(targetSession) {
  const container = document.getElementById('session-snapshot');
  const activityWrap = document.getElementById('activity-wrap');
  const badge = document.getElementById('snapshot-badge');
  const title = document.getElementById('snapshot-title');
  const sub = document.getElementById('snapshot-sub');
  if (!container) return;

  const act = vitalsData.activities || {};
  const hasActivity = (act.active_minutes || 0) > 0 || (act.calories_burned_kcal || 0) > 0;

  if (DEMO && hasActivity) {
    title.textContent = t('snapshot.dailyTitle');
    sub.textContent = t('snapshot.dailySub');
    badge.textContent = t('snapshot.sample');
    container.innerHTML = '';
    activityWrap.hidden = false;
    renderActivityChart();
    return;
  }

  activityWrap.hidden = true;
  const latest = sessionData;
  const meta = latest?.metadata || {};
  const v = latest?.summary_insights?.average_vitals || {};
  title.textContent = t('snapshot.latestTitle');
  sub.textContent = meta.timestamp_start ? formatVNTime(meta.timestamp_start) : t('snapshot.noSession');
  badge.textContent = formatSessionType(meta.session_type);

  const devices = (meta.devices || []).map(d => `<span class="sensor-chip">${esc(formatDevice(d))}</span>`).join('')
    || `<span class="sensor-chip">${esc(t('snapshot.noDevices'))}</span>`;

  const eegSource = hasEegData(targetSession) ? targetSession : null;
  let eegHtml = '';
  if (eegSource) {
    const e = eegSource.summary_insights.average_eeg;
    const rows = [
      ['Delta', e.delta, BAND_COLORS.delta],
      ['Theta', e.theta, BAND_COLORS.theta],
      ['Alpha', e.alpha, BAND_COLORS.alpha],
      ['Beta', e.beta, BAND_COLORS.beta],
    ];
    eegHtml = `
      <div class="mini-eeg">
        <span class="mini-eeg-title">${esc(t('snapshot.eegTitle', { id: eegSource.metadata.session_id }))}</span>
        ${rows.map(([name, val, color]) => {
          const pct = Math.max(0, Math.min(100, (val || 0) * 100));
          return `
            <div class="mini-bar-row">
              <span class="mini-bar-label">${name}</span>
              <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
              <span class="mini-bar-val">${pct.toFixed(1)}%</span>
            </div>`;
        }).join('')}
      </div>`;
  }

  container.innerHTML = `
    <div class="snapshot-kv">
      <div class="snapshot-cell">
        <span class="snapshot-label">${esc(t('snapshot.duration'))}</span>
        <span class="snapshot-val">${esc(formatDuration(meta.duration_seconds))}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">${esc(t('snapshot.avgHr'))}</span>
        <span class="snapshot-val">${v.heart_rate_bpm ? `${esc(v.heart_rate_bpm)} bpm` : '—'}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">${esc(t('snapshot.spo2'))}</span>
        <span class="snapshot-val">${v.spo2_pct ? `${esc(v.spo2_pct)}%` : '—'}</span>
      </div>
      <div class="snapshot-cell">
        <span class="snapshot-label">${esc(t('snapshot.archive'))}</span>
        <span class="snapshot-val">${esc(meta.raw_data_s3_key ? t('snapshot.s3') : (isPiMode() && meta.session_id && meta.session_id !== '—' ? 'Pi 4' : t('snapshot.pending')))}</span>
      </div>
    </div>
    <div class="chip-row">${devices}</div>
    ${eegHtml}
  `;
}

function renderActivityChart() {
  destroyChart('activity');
  const canvas = document.getElementById('chart-activity');
  if (!canvas) return;
  const ct = getChartTheme();
  const a = vitalsData.activities || {};
  const goalMin = 60;
  const goalCal = 2500;

  charts.activity = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: [t('snapshot.activeMin'), t('snapshot.calories')],
      datasets: [{
        data: [
          Math.min(((a.active_minutes || 0) / goalMin) * 100, 100),
          Math.min(((a.calories_burned_kcal || 0) / goalCal) * 100, 100),
        ],
        backgroundColor: [ct.teal, ct.amber],
        borderWidth: 0,
        borderRadius: 5,
        spacing: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { ...baseTooltip(), callbacks: { label: c => `${c.label}: ${Number(c.raw).toFixed(0)}%` } },
      },
    },
  });

  document.getElementById('activity-stats').innerHTML = `
    <div class="activity-row"><span>${esc(t('snapshot.activeMin'))}</span><span class="mono"><strong>${a.active_minutes || 0}</strong> / ${goalMin}</span></div>
    <div class="activity-row"><span>${esc(t('snapshot.calories'))}</span><span class="mono"><strong>${(a.calories_burned_kcal || 0).toLocaleString()}</strong> / ${goalCal.toLocaleString()}</span></div>
  `;
}

function renderRecentSessionsTable() {
  const tbody = document.getElementById('recent-sessions-body');
  const badge = document.getElementById('sessions-count-badge');
  if (!tbody) return;

  badge.textContent = String(sessionsList.length);
  if (!sessionsList.length) {
    tbody.innerHTML = `<tr class="non-clickable"><td colspan="7" class="empty-cell">${esc(t('table.empty'))}</td></tr>`;
    return;
  }

  tbody.innerHTML = sessionsList.map((s, idx) => {
    const m = s.metadata || {};
    const si = s.summary_insights || {};
    const v = si.average_vitals || {};
    const hr = Number(v.heart_rate_bpm || 0);
    const spo2 = Number(v.spo2_pct || 0);
    const devices = (m.devices || []).map(d => d === 'magene_h303' ? 'H303' : d === 'muse2' ? 'Muse 2' : d === 'yuwell_yx110' ? 'YX110' : d).join(', ') || '—';
    const archive = m.raw_data_s3_key
      ? '<span class="status-pill normal">S3</span>'
      : (DEMO ? `<span class="status-pill neutral">${esc(t('snapshot.sample'))}</span>` : (isPiMode() ? '<span class="status-pill info">Pi 4</span>' : '<span class="status-pill neutral">—</span>'));
    return `
      <tr data-session-idx="${idx}" title="${esc(t('table.inspectHint'))}">
        <td class="mono">${esc(formatVNTime(m.timestamp_start))}</td>
        <td>${esc(formatSessionType(m.session_type))}</td>
        <td>${esc(devices)}</td>
        <td class="num">${esc(formatDuration(m.duration_seconds))}</td>
        <td class="num">${hr > 0 ? `${hr} bpm` : '—'}</td>
        <td class="num">${spo2 > 0 ? `${spo2}%` : '—'}</td>
        <td>${archive}</td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('tr[data-session-idx]').forEach(row => {
    row.addEventListener('click', () => {
      const idx = Number(row.dataset.sessionIdx);
      const s = sessionsList[idx];
      if (!s) return;
      selectedSession = s;
      if (hasEegData(s)) switchPanel('sleep');
      else if ((s.metadata?.devices || []).includes('magene_h303')) switchPanel('ecg');
      else switchPanel('vitals');
    });
  });
}

function renderInsights() {
  const list = document.getElementById('insight-list');
  const badge = document.getElementById('insights-badge');
  const actions = document.getElementById('insights-actions');
  if (!list) return;

  if (isPiMode() && actions) {
    actions.hidden = false;
    actions.innerHTML = `<button type="button" class="picker-chip" id="btn-ollama-summary" style="height:24px;padding:0 9px;font-size:10.5px">${esc(t('insights.askOllama'))}</button>`;
    const btn = document.getElementById('btn-ollama-summary');
    btn?.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = t('insights.loadingLlm');
      try {
        edgeAnalysis = await api(`/api/analysis?lang=${encodeURIComponent(currentLang)}&llm=1`);
        renderInsights();
      } catch (_) {
        btn.disabled = false;
        btn.textContent = t('insights.askOllama');
      }
    });
  } else if (actions) {
    actions.hidden = true;
    actions.innerHTML = '';
  }

  if (isPiMode() && edgeAnalysis?.bullets?.length) {
    badge.textContent = t('insights.piModel');
    const items = edgeAnalysis.bullets.map(b => esc(b));
    if (edgeAnalysis.llm_commentary) items.push(t('insights.llmPrefix') + esc(edgeAnalysis.llm_commentary));
    else if (edgeAnalysis.llm_error) items.push(t('insights.llmErrPrefix') + esc(edgeAnalysis.llm_error));
    list.innerHTML = items.map(html => `<li><span class="insight-bullet"></span><span>${html}</span></li>`).join('');
    return;
  }

  const bullets = sessionData?.summary_insights?.ai_summary_bullets || [];
  if (bullets.length > 0) {
    badge.textContent = t(DEMO ? 'insights.sampleAi' : 'insights.sessionAi');
    list.innerHTML = bullets.map(text => `<li><span class="insight-bullet"></span><span>${esc(text)}</span></li>`).join('');
    return;
  }

  badge.textContent = t('insights.liveRules');
  const items = [];
  if (latestData?.heart_rate?.bpm) {
    const hr = Number(latestData.heart_rate.bpm);
    items.push(t('insights.hr', {
      hr,
      st: esc(hrStatus(hr).label),
      dev: esc(formatDevice(latestData.heart_rate.source_device)),
      ts: esc(formatVNTime(latestData.heart_rate.timestamp)),
    }));
  }
  if (latestData?.spo2?.spo2_pct) {
    const sp = Number(latestData.spo2.spo2_pct);
    items.push(t('insights.spo2', {
      sp,
      st: esc(spo2Status(sp).label),
      dev: esc(formatDevice(latestData.spo2.source_device)),
      ts: esc(formatVNTime(latestData.spo2.timestamp)),
    }));
  }
  const eegCount = sessionsList.filter(hasEegData).length;
  const s3Count = sessionsList.filter(s => s.metadata?.raw_data_s3_key).length;
  if (sessionsList.length > 0) {
    items.push(t('insights.archive', { s3: s3Count, total: sessionsList.length, eeg: eegCount }));
  }
  items.push(t('insights.unmeasured'));
  list.innerHTML = items.map(html => `<li><span class="insight-bullet"></span><span>${html}</span></li>`).join('');
}

// ========== EEG & Sleep Panel ==========
function renderSleep() {
  const target = selectedSession || sessionsList.find(hasEegData) || sessionData || emptySession();
  renderSessionPicker(target);

  const hasSeries = (target.eeg_series || []).length > 0;
  const hasBlocks = (target.cognitive_states?.state_blocks || []).length > 0;
  const hasDist = Object.keys(target.cognitive_states?.state_distribution || {}).length > 0;

  document.getElementById('hypnogram-card').hidden = !hasBlocks;
  document.getElementById('sleep-vitals-card').hidden = (target.vitals_series || []).length === 0;
  document.getElementById('sleep-scope-notice').hidden = hasBlocks;

  if (hasSeries) renderEegSeriesChart(target);
  else renderEegBandBarChart(target);

  if (hasDist) {
    renderSleepDistChart(target);
    document.getElementById('eeg-ratios').hidden = true;
  } else {
    renderEegCompositionChart(target);
  }

  if (hasBlocks) renderHypnogram(target);
  if ((target.vitals_series || []).length > 0) renderSleepVitals(target);
}

function renderSessionPicker(active) {
  const bar = document.getElementById('session-picker');
  const chips = document.getElementById('session-chips');
  if (!bar || !chips) return;

  if (!active || DEMO || sessionsList.length <= 1) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  document.getElementById('session-compare').textContent = compareToBaseline(active);
  chips.innerHTML = sessionsList.map((s, idx) => {
    const isAct = s.metadata?.session_id === active.metadata?.session_id;
    const tag = hasEegData(s) ? 'EEG' : t('eeg.hrOnly');
    return `<button type="button" class="picker-chip${isAct ? ' active' : ''}" data-idx="${idx}">${esc(formatVNTime(s.metadata?.timestamp_start))} · ${esc(tag)}</button>`;
  }).join('');

  chips.querySelectorAll('.picker-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedSession = sessionsList[Number(btn.dataset.idx)];
      rerenderCurrentView();
    });
  });
}

// Numbers only: no activity labels, so no judgement about why a value differs.
function compareToBaseline(session) {
  const earlier = sessionsList.filter(s => Date.parse(s.metadata?.timestamp_start) < Date.parse(session.metadata?.timestamp_start));
  const vital = key => s => Number(s.summary_insights?.average_vitals?.[key]);
  const band = key => s => Number(s.summary_insights?.average_eeg?.[key]) * 100;
  const metrics = [
    [t('cmp.hr'), vital('heart_rate_bpm'), ' bpm'],
    ['SpO₂', vital('spo2_pct'), '%'],
    ...['delta', 'theta', 'alpha', 'beta'].map(k => [k[0].toUpperCase() + k.slice(1), band(k), '%']),
  ];
  const parts = metrics.map(([label, get, unit]) => {
    const now = get(session);
    const past = earlier.map(get).filter(v => v > 0);
    if (!(now > 0) || past.length < 2) return null; // one earlier value is not a "usual" level
    const diff = now - past.reduce((x, y) => x + y, 0) / past.length;
    return `${label} ${+now.toFixed(1)}${unit} (${diff >= 0 ? '+' : ''}${diff.toFixed(1)})`;
  }).filter(Boolean);
  return parts.length ? `${t('cmp.title')}: ${parts.join(' · ')}` : t('cmp.none');
}

// Spot readings taken while the session was running.
function sessionMeasurements(session) {
  const m = session.metadata || {};
  const start = Date.parse(m.timestamp_start);
  const end = Date.parse(m.timestamp_end) || start + (m.duration_seconds || 0) * 1000;
  return recentMeasurements.filter(x => Date.parse(x.timestamp) >= start && Date.parse(x.timestamp) <= end);
}

function renderEegSeriesChart(session) {
  destroyChart('eeg');
  const ct = getChartTheme();
  const eeg = session.eeg_series;
  document.getElementById('eeg-chart-title').textContent = t('eeg.seriesTitle');
  document.getElementById('eeg-chart-sub').textContent = t('eeg.seriesSub');
  document.getElementById('eeg-chart-badge').textContent = t('eeg.seriesBadge');

  const makeDs = (label, key, color) => ({
    label,
    data: eeg.map(d => d[key]),
    borderColor: color,
    backgroundColor: 'transparent',
    tension: 0.35,
    borderWidth: 2,
    pointRadius: 2.5,
    pointHoverRadius: 5,
  });

  charts.eeg = new Chart(document.getElementById('chart-eeg').getContext('2d'), {
    type: 'line',
    data: {
      labels: eeg.map(d => d.timestamp),
      datasets: [
        makeDs('Alpha (8–12 Hz)', 'alpha', BAND_COLORS.alpha),
        makeDs('Beta (12–30 Hz)', 'beta', BAND_COLORS.beta),
        makeDs('Theta (4–8 Hz)', 'theta', BAND_COLORS.theta),
        makeDs('Delta (1–4 Hz)', 'delta', BAND_COLORS.delta),
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', font: { size: 11.5 } } }, tooltip: baseTooltip() },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } } },
        y: { grid: { color: ct.grid }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, min: 0, max: 0.7 },
      },
    },
  });
}

function renderEegBandBarChart(session) {
  destroyChart('eeg');
  const ct = getChartTheme();
  const e = session.summary_insights?.average_eeg || {};
  const hasAny = hasEegData(session);
  document.getElementById('eeg-chart-title').textContent = hasAny
    ? t('eeg.barTitle', { id: session.metadata?.session_id })
    : t('eeg.barTitleEmpty');
  document.getElementById('eeg-chart-sub').textContent = hasAny ? t('eeg.barSub') : t('eeg.barSubEmpty');
  document.getElementById('eeg-chart-badge').textContent = hasAny ? 'Muse 2 · 256 Hz' : t('eeg.noEeg');

  const values = [((e.delta || 0) * 100), ((e.theta || 0) * 100), ((e.alpha || 0) * 100), ((e.beta || 0) * 100)];

  charts.eeg = new Chart(document.getElementById('chart-eeg').getContext('2d'), {
    type: 'bar',
    data: {
      labels: ['Delta (1–4 Hz)', 'Theta (4–8 Hz)', 'Alpha (8–12 Hz)', 'Beta (12–30 Hz)'],
      datasets: [{
        label: t('eeg.relPower'),
        data: values,
        backgroundColor: [BAND_COLORS.delta, BAND_COLORS.theta, BAND_COLORS.alpha, BAND_COLORS.beta],
        borderRadius: 6,
        maxBarThickness: 64,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { ...baseTooltip(), callbacks: { label: c => t('eeg.tooltipRel', { v: Number(c.raw).toFixed(2) }) } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.textStrong, font: { size: 12, weight: '500' } } },
        y: {
          grid: { color: ct.grid },
          ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, callback: v => `${v}%` },
          beginAtZero: true,
          suggestedMax: 80,
        },
      },
    },
  });
}

function renderSleepDistChart(session) {
  destroyChart('sleepDist');
  const ct = getChartTheme();
  const dist = session.cognitive_states.state_distribution;
  document.getElementById('dist-chart-title').textContent = t('dist.sleepTitle');
  document.getElementById('dist-chart-sub').textContent = t('dist.sleepSub');

  charts.sleepDist = new Chart(document.getElementById('chart-sleep-dist').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(dist),
      datasets: [{
        data: Object.values(dist).map(v => (v * 100).toFixed(1)),
        backgroundColor: ['#d97706', '#0284c7', '#4338ca', '#7c3aed'],
        borderWidth: 0,
        borderRadius: 5,
        spacing: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { position: 'bottom', labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', padding: 12, font: { size: 11.5 } } },
        tooltip: { ...baseTooltip(), callbacks: { label: c => `${c.label}: ${c.raw}%` } },
      },
    },
  });
}

function renderEegCompositionChart(session) {
  destroyChart('sleepDist');
  const ct = getChartTheme();
  const e = session.summary_insights?.average_eeg || {};
  const ratiosEl = document.getElementById('eeg-ratios');
  document.getElementById('dist-chart-title').textContent = t('dist.eegTitle');
  document.getElementById('dist-chart-sub').innerHTML = t('dist.eegSub');

  const vals = [e.delta || 0, e.theta || 0, e.alpha || 0, e.beta || 0];
  const sum = vals.reduce((a, b) => a + b, 0);

  charts.sleepDist = new Chart(document.getElementById('chart-sleep-dist').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Delta', 'Theta', 'Alpha', 'Beta'],
      datasets: [{
        data: sum > 0 ? vals.map(v => Number(((v / sum) * 100).toFixed(1))) : [1],
        backgroundColor: sum > 0 ? [BAND_COLORS.delta, BAND_COLORS.theta, BAND_COLORS.alpha, BAND_COLORS.beta] : [ct.grid],
        borderWidth: 0,
        borderRadius: 4,
        spacing: sum > 0 ? 3 : 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { display: sum > 0, position: 'bottom', labels: { color: ct.text, usePointStyle: true, pointStyle: 'circle', padding: 10, font: { size: 11.5 } } },
        tooltip: { enabled: sum > 0, ...baseTooltip(), callbacks: { label: c => `${c.label}: ${c.raw}%` } },
      },
    },
  });

  if (sum > 0) {
    ratiosEl.hidden = false;
    const fmt = (a, b) => (b > 0 ? (a / b).toFixed(2) : '—');
    ratiosEl.innerHTML = `
      <div class="ratio-cell"><span class="ratio-name">α / β</span><span class="ratio-val">${fmt(e.alpha, e.beta)}</span></div>
      <div class="ratio-cell"><span class="ratio-name">θ / α</span><span class="ratio-val">${fmt(e.theta, e.alpha)}</span></div>
      <div class="ratio-cell"><span class="ratio-name">θ / β</span><span class="ratio-val">${fmt(e.theta, e.beta)}</span></div>
    `;
  } else {
    ratiosEl.hidden = true;
  }
}

function renderHypnogram(session) {
  const canvas = document.getElementById('canvas-hypnogram');
  const blocks = session.cognitive_states?.state_blocks || [];
  if (!canvas || !blocks.length) return;
  const ct = getChartTheme();

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const W = rect.width;
  const H = rect.height;
  const padTop = 16;
  const padBottom = 32;
  const padLeft = 4;
  const padRight = 12;
  const chartW = W - padLeft - padRight;
  const chartH = H - padTop - padBottom;
  const totalDuration = blocks.reduce((s, b) => s + b.duration_seconds, 0);

  const stateLevel = { Awake: 0, REM: 1, Light: 2, Deep: 3 };
  const stateColors = { Awake: '#d97706', REM: '#7c3aed', Light: '#0284c7', Deep: '#4338ca' };
  const levelH = chartH / 3;
  const yForLevel = lvl => padTop + lvl * levelH;
  const xForTime = sec => padLeft + (sec / totalDuration) * chartW;

  ctx.strokeStyle = ct.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = yForLevel(i);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.stroke();
  }

  let elapsed = 0;
  const steps = blocks.map(b => {
    const x1 = xForTime(elapsed);
    const x2 = xForTime(elapsed + b.duration_seconds);
    elapsed += b.duration_seconds;
    return { x1, x2, y: yForLevel(stateLevel[b.state] ?? 2), state: b.state };
  });

  const bottomY = yForLevel(3) + 4;
  steps.forEach(s => {
    const g = ctx.createLinearGradient(0, s.y, 0, bottomY);
    g.addColorStop(0, `${stateColors[s.state] || '#0284c7'}30`);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(s.x1, s.y, s.x2 - s.x1, bottomY - s.y);
  });

  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  steps.forEach((s, i) => {
    ctx.strokeStyle = stateColors[s.state] || '#0284c7';
    ctx.beginPath();
    if (i > 0) ctx.moveTo(s.x1, steps[i - 1].y);
    else ctx.moveTo(s.x1, s.y);
    ctx.lineTo(s.x1, s.y);
    ctx.lineTo(s.x2, s.y);
    ctx.stroke();
  });

  ctx.fillStyle = ct.text;
  ctx.font = '10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const startMs = new Date(blocks[0].start_time).getTime();
  const totalMs = new Date(blocks[blocks.length - 1].end_time).getTime() - startMs;
  for (let i = 0; i <= 5; i++) {
    const frac = i / 5;
    const d = new Date(startMs + frac * totalMs);
    ctx.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, padLeft + frac * chartW, H - 8);
  }

  const summaryEl = document.getElementById('hypnogram-summary');
  const dist = session.cognitive_states.state_distribution || {};
  const totalSec = session.metadata.duration_seconds || totalDuration;
  summaryEl.innerHTML = [
    ['Awake', t('hyp.awake'), 'awake'],
    ['REM', 'REM', 'rem'],
    ['Light', t('hyp.light'), 'light'],
    ['Deep', t('hyp.deep'), 'deep'],
  ].map(([key, label, cls]) => {
    const pct = dist[key] || 0;
    const mins = Math.round(pct * totalSec / 60);
    const hrs = Math.floor(mins / 60);
    const timeStr = hrs > 0 ? `${hrs}h ${mins % 60}m` : `${mins}m`;
    return `
      <div class="hyp-summary-item">
        <span class="hyp-summary-dot ${cls}"></span>
        <div class="hyp-summary-text">
          <span class="hyp-summary-label">${esc(label)}</span>
          <span class="hyp-summary-value">${timeStr} (${(pct * 100).toFixed(0)}%)</span>
        </div>
      </div>`;
  }).join('');
}

function renderSleepVitals(session) {
  destroyChart('sleepVitals');
  const ct = getChartTheme();
  const vs = session.vitals_series || [];
  charts.sleepVitals = new Chart(document.getElementById('chart-sleep-vitals').getContext('2d'), {
    type: 'line',
    data: {
      labels: vs.map(d => d.timestamp),
      datasets: [
        { label: t('hr.dataset'), data: vs.map(d => d.heart_rate), borderColor: ct.rose, tension: 0.35, borderWidth: 2, pointRadius: 2.5, yAxisID: 'y' },
        { label: 'HRV (ms)', data: vs.map(d => d.hrv), borderColor: ct.sky, tension: 0.35, borderWidth: 2, pointRadius: 2.5, yAxisID: 'y1' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: ct.text, usePointStyle: true, font: { size: 11.5 } } }, tooltip: baseTooltip() },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 } } },
        y: { type: 'linear', position: 'left', grid: { color: ct.grid }, ticks: { color: ct.rose, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, title: { display: true, text: 'HR (bpm)', color: ct.rose } },
        y1: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, ticks: { color: ct.sky, font: { family: "'JetBrains Mono', monospace", size: 10.5 } }, title: { display: true, text: 'HRV (ms)', color: ct.sky } },
      },
    },
  });
}

// ========== Vitals Panel ==========
function renderVitals() {
  const ds = vitalsData?.daily_summary || {};
  const act = vitalsData?.activities || {};
  const spotLog = recentMeasurements.length ? recentMeasurements : (vitalsData?.blood_oxygen_log || []);

  const spo2Val = ds.average_blood_oxygen_pct ?? latestData?.spo2?.spo2_pct ?? null;
  document.getElementById('vt-spo2').textContent = spo2Val ?? '—';
  document.getElementById('vt-spo2-meta').textContent = ds.average_blood_oxygen_pct != null
    ? t('kpi.dailyAvg', { date: vitalsData.metadata?.date })
    : (latestData?.spo2 ? t('vitals.spo2Latest', { ts: formatVNTime(latestData.spo2.timestamp) }) : t('kpi.noSpo2'));

  const latestPulseItem = latestData?.spo2?.pulse_bpm
    ? latestData.spo2
    : spotLog.find(m => Number(m?.pulse_bpm) > 0);
  document.getElementById('vt-pulse').textContent = latestPulseItem?.pulse_bpm ? Math.round(Number(latestPulseItem.pulse_bpm)) : '—';
  document.getElementById('vt-pulse-meta').textContent = latestPulseItem?.timestamp
    ? `${formatDevice(latestPulseItem.source_device || 'yuwell_yx110')} · ${formatVNTime(latestPulseItem.timestamp)}`
    : 'Yuwell YX110';

  const spo2Vals = spotLog.map(m => Number(m?.spo2_pct)).filter(n => Number.isFinite(n) && n > 0);
  document.getElementById('vt-samples').textContent = spotLog.length;
  document.getElementById('vt-samples-meta').textContent = spo2Vals.length
    ? t('vitals.spo2Range', { min: Math.min(...spo2Vals), max: Math.max(...spo2Vals) })
    : t('kpi.noSpo2');

  document.getElementById('vt-active').textContent = act.active_minutes ?? 0;
  document.getElementById('vt-cal').textContent = (act.calories_burned_kcal ?? 0).toLocaleString();

  // Live mode: replace the daily values with the chosen session's.
  const session = DEMO ? null : selectedSession || sessionsList[0];
  renderSessionPicker(session);
  document.getElementById('vital-card-active').hidden = Boolean(session);
  document.getElementById('workouts-card').hidden = Boolean(session);
  let sessionLog = null;
  if (session) {
    sessionLog = sessionMeasurements(session);
    const v = session.summary_insights.average_vitals;
    const pulses = sessionLog.map(m => Number(m.pulse_bpm)).filter(n => n > 0);
    const vals = sessionLog.map(m => Number(m.spo2_pct)).filter(n => n > 0);
    const when = formatVNTime(session.metadata.timestamp_start);
    // Sessions uploaded without an SpO2 average can still have spot readings in their time window.
    const spo2 = v.spo2_pct ?? (vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : null);
    document.getElementById('vt-spo2').textContent = spo2 ?? '—';
    document.getElementById('vt-spo2-meta').textContent = spo2 ? when : t('kpi.noSpo2');
    document.getElementById('vt-pulse').textContent = pulses.length ? Math.round(pulses.reduce((x, y) => x + y, 0) / pulses.length) : '—';
    document.getElementById('vt-pulse-meta').textContent = `Yuwell YX110 · ${when}`;
    document.getElementById('vt-samples').textContent = sessionLog.length;
    document.getElementById('vt-samples-meta').textContent = vals.length
      ? t('vitals.spo2Range', { min: Math.min(...vals), max: Math.max(...vals) })
      : t('kpi.noSpo2');
  }

  renderSpO2Chart(sessionLog);
  renderWorkouts();
}

function renderHRZones() {
  const zones = profileData?.physiological_baselines?.target_heart_rate_zones;
  const maxHR = profileData?.physiological_baselines?.max_heart_rate || 195;
  const container = document.getElementById('hr-zones');
  if (!container || !zones) return;

  document.getElementById('hr-zones-sub').textContent = t('zones.sub', { max: maxHR });
  const cfg = [
    ['warm_up', t('zone.warmUp'), '#0284c7'],
    ['fat_burn', t('zone.fatBurn'), '#0d9488'],
    ['aerobic', t('zone.aerobic'), '#d97706'],
    ['anaerobic', t('zone.anaerobic'), '#e11d48'],
  ];
  container.innerHTML = cfg.map(([key, label, color]) => {
    const z = zones[key];
    const left = Math.max(0, (z.min / maxHR) * 100);
    const width = Math.max(2, ((z.max - z.min) / maxHR) * 100);
    return `
      <div class="hr-zone-row">
        <span class="hr-zone-label" style="color:${color}">${esc(label)}</span>
        <div class="hr-zone-bar-wrap">
          <div class="hr-zone-bar" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%;background:${color}"></div>
        </div>
        <span class="hr-zone-range">${z.min}–${z.max} bpm</span>
      </div>`;
  }).join('');
}

function renderSpO2Chart(sessionLog) {
  destroyChart('spo2');
  const canvas = document.getElementById('chart-spo2');
  if (!canvas) return;
  const ct = getChartTheme();

  let log = sessionLog ? aggregateSpo2PerMinute(sessionLog) : vitalsData?.blood_oxygen_log || [];
  const badge = document.getElementById('spo2-chart-badge');
  if (!sessionLog && !log.length && recentMeasurements.length > 0) {
    log = aggregateSpo2PerMinute(recentMeasurements);
    badge.textContent = t('spo2.buckets', { n: log.length });
  } else {
    badge.textContent = log.length ? t('spo2.readings', { n: log.length }) : t('spo2.none');
  }

  const labels = log.map(d => formatVNTime(d.timestamp, !DEMO));
  const values = log.map(d => Number(d.spo2_pct));
  const threshold = labels.map(() => 95);

  charts.spo2 = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'SpO₂ (%)',
          data: values,
          borderColor: ct.sky,
          backgroundColor: (c) => {
            const g = c.chart.ctx.createLinearGradient(0, 0, 0, c.chart.height);
            g.addColorStop(0, ct.dark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.14)');
            g.addColorStop(1, 'rgba(2,132,199,0)');
            return g;
          },
          fill: true,
          tension: 0.3,
          borderWidth: 2.2,
          pointRadius: 4.5,
          pointBackgroundColor: ct.sky,
          pointBorderColor: ct.dark ? '#111827' : '#ffffff',
          pointBorderWidth: 2,
          pointHoverRadius: 7,
        },
        {
          label: t('spo2.threshold'),
          data: threshold,
          borderColor: ct.amber,
          borderDash: [5, 5],
          borderWidth: 1.25,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', align: 'end', labels: { color: ct.text, usePointStyle: true, font: { size: 11 } } },
        tooltip: baseTooltip(),
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, maxTicksLimit: 8 } },
        y: { grid: { color: ct.grid }, ticks: { color: ct.text, font: { family: "'JetBrains Mono', monospace", size: 10.5 }, callback: v => `${v}%` }, min: 90, max: 100 },
      },
    },
  });
}

function renderWorkouts() {
  const container = document.getElementById('workout-list');
  const workouts = vitalsData?.workout_sessions || [];
  if (!container) return;

  if (!workouts.length) {
    container.innerHTML = `<div class="empty-state">${esc(t('workouts.empty'))}</div>`;
    return;
  }

  container.innerHTML = workouts.map(w => {
    const tStr = `${formatVNTime(w.timestamp_start, false)} – ${formatVNTime(w.timestamp_end, false)}`;
    const mins = Math.round((w.duration_seconds || 0) / 60);
    return `
      <div class="workout-item">
        <div class="workout-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>
          </svg>
        </div>
        <div class="workout-details">
          <div class="workout-name">${esc(w.type)}</div>
          <div class="workout-time">${esc(tStr)} · ${mins} ${esc(t('unit.min'))}</div>
        </div>
        <div class="workout-stats">
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--rose)">${w.average_heart_rate}</span><span class="workout-stat-label">${esc(t('workouts.avgHr'))}</span></div>
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--crit-text)">${w.max_heart_rate}</span><span class="workout-stat-label">${esc(t('workouts.maxHr'))}</span></div>
          <div class="workout-stat"><span class="workout-stat-val" style="color:var(--amber)">${w.calories_burned_kcal}</span><span class="workout-stat-label">kcal</span></div>
        </div>
      </div>`;
  }).join('');
}

// ========== Alerts Panel ==========
function collectAlerts() {
  const list = [];
  if (!DEMO) {
    if (latestData?.heart_rate?.bpm > 100) {
      list.push({
        type: t('alerts.elevatedHr'),
        severity: 'warning',
        message: t('alerts.elevatedHrMsg', { bpm: latestData.heart_rate.bpm, dev: formatDevice(latestData.heart_rate.source_device) }),
        timestamp: latestData.heart_rate.timestamp,
        tag: t('alerts.tagLive'),
      });
    } else if (latestData?.heart_rate?.bpm > 0 && latestData.heart_rate.bpm < 50) {
      list.push({
        type: t('alerts.lowHr'),
        severity: 'warning',
        message: t('alerts.lowHrMsg', { bpm: latestData.heart_rate.bpm, dev: formatDevice(latestData.heart_rate.source_device) }),
        timestamp: latestData.heart_rate.timestamp,
        tag: t('alerts.tagLive'),
      });
    }
    if (latestData?.spo2?.spo2_pct && latestData.spo2.spo2_pct < 95) {
      list.push({
        type: t('alerts.lowSpo2'),
        severity: latestData.spo2.spo2_pct < 90 ? 'critical' : 'warning',
        message: t('alerts.lowSpo2Msg', { pct: latestData.spo2.spo2_pct, dev: formatDevice(latestData.spo2.source_device) }),
        timestamp: latestData.spo2.timestamp,
        tag: t('alerts.tagLive'),
      });
    }
  }

  (sessionData?.summary_insights?.alerts || []).forEach(a => {
    list.push({
      type: a.type.replace(/_/g, ' '),
      severity: a.severity || 'info',
      message: a.message,
      timestamp: sessionData.metadata?.timestamp_start,
      tag: t(DEMO ? 'alerts.tagSample' : 'alerts.tagSession'),
    });
  });

  if (DEMO && alertsData?.proactive_alerts) {
    alertsData.proactive_alerts.forEach(a => {
      list.push({
        type: a.vital_type.replace(/_/g, ' '),
        severity: a.value < a.threshold ? 'warning' : 'info',
        message: a.alert_text,
        timestamp: a.timestamp,
        tag: a.call_status || t('alerts.tagSample'),
      });
    });
  }
  return list;
}

function updateAlertBadge() {
  const badge = document.getElementById('alert-badge');
  if (!badge) return;
  const count = collectAlerts().length;
  badge.textContent = String(count);
  badge.classList.toggle('has-alerts', count > 0);
}

function renderAlerts() {
  const container = document.getElementById('alerts-container');
  const logsContainer = document.getElementById('health-logs');
  const countBadge = document.getElementById('alerts-count-badge');
  const list = collectAlerts();
  countBadge.textContent = String(list.length);
  updateAlertBadge();

  if (!list.length) {
    container.innerHTML = `<div class="empty-state">${esc(t('alerts.empty'))}</div>`;
  } else {
    container.innerHTML = list.map(a => {
      const pillCls = a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info';
      const titleText = a.type ? a.type.charAt(0).toUpperCase() + a.type.slice(1) : '—';
      return `
        <div class="alert-item severity-${esc(a.severity)}">
          <div class="alert-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div class="alert-body">
            <div class="alert-head">
              <span class="alert-title">${esc(titleText)}</span>
              <span class="status-pill ${pillCls}">${esc(a.tag)}</span>
            </div>
            <div class="alert-message">${esc(a.message)}</div>
            <div class="alert-meta">${esc(formatVNTime(a.timestamp))}</div>
          </div>
        </div>`;
    }).join('');
  }

  const logs = DEMO ? (alertsData?.voice_health_logs || []) : [];
  if (!logs.length) {
    document.getElementById('logs-source-note').textContent = t(DEMO ? 'logs.sub' : 'logs.subNoApi');
    logsContainer.innerHTML = `<div class="empty-state">${esc(t('logs.empty'))}</div>`;
    return;
  }

  logsContainer.innerHTML = logs.map(log => `
    <div class="health-log-item">
      <span class="health-log-category">${esc(log.category)}</span>
      <span class="health-log-text">${esc(log.raw_statement)}</span>
    </div>`).join('');
}

// ========== Voice Agent Integration ==========
let agentWs = null;
let agentWsConnecting = null;
let agentAudioCtx = null;
let agentMicStream = null;
let agentWorkletNode = null;
let agentRunning = false;
let agentBusy = false;
let nextStartTime = 0;
let activeSources = [];
let shouldTransitionToListening = false;
let audioPending = false;
let playbackGen = 0;
let holdStatusUntil = 0;
let lastBubble = null;
let lastWho = null;

function setChatBusy(busy) {
  agentBusy = Boolean(busy);
  if (chatSendBtn) chatSendBtn.disabled = agentBusy;
}

function setupChat() {
  toggleChatBtn?.addEventListener('click', () => {
    const open = chatPanel.classList.toggle('open');
    toggleChatBtn.classList.toggle('active', open);
    if (open && window.innerWidth > 600) chatInput?.focus();
  });
  closeChatBtn?.addEventListener('click', () => {
    chatPanel.classList.remove('open');
    toggleChatBtn.classList.remove('active');
  });
  document.getElementById('chat-reset')?.addEventListener('click', clearAgentHistory);
  orb?.addEventListener('click', () => (agentRunning ? stopMicOnly() : startAgent()));
  chatForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    sendTextMessage();
  });
}

// Build factual system instruction (Prompt B) in the active language so small LLMs never fabricate missing values.
function buildSystemInstruction(lang = currentLang) {
  const isVi = lang === 'vi';
  const vn = ts => new Date(ts).toLocaleString(isVi ? 'vi-VN' : 'en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: isVi ? 'numeric' : 'short', hour: '2-digit', minute: '2-digit',
  });
  const { heart_rate: hr, spo2 } = latestData || {};

  if (isVi) {
    let prompt = 'Bạn là trợ lý sức khỏe thân thiện, trả lời ngắn gọn tối đa 2-3 câu bằng tiếng Việt. '
      + 'Không dùng markdown, emoji hay danh sách vì câu trả lời sẽ được đọc thành tiếng. '
      + 'Chỉ trả lời dựa trên các sự kiện sau. Tuyệt đối không bịa số liệu.\n\n';
    prompt += hr ? `Nhịp tim hiện tại: ${hr.bpm} bpm (${hr.source_device}, ${vn(hr.timestamp)} giờ Việt Nam).\n`
      : 'Nhịp tim hiện tại: chưa đo.\n';
    prompt += spo2 ? `Chỉ số SpO2 hiện tại: ${spo2.spo2_pct}% (${spo2.source_device}, ${vn(spo2.timestamp)} giờ Việt Nam).\n`
      : 'Chỉ số SpO2 hiện tại: chưa đo.\n';
    if (profileData) {
      const d = profileData.demographics;
      const g = d.gender === 'male' ? 'nam' : 'nữ';
      prompt += `Hồ sơ: ${d.age} tuổi, ${g}, ${d.height_cm} cm, ${d.weight_kg} kg, BMI = ${d.calculated_metrics.bmi}, BMR = ${d.calculated_metrics.bmr_kcal} kcal.\n`;
    }
    if (vitalsData) {
      const s = vitalsData.daily_summary || {};
      const facts = [];
      if (s.resting_heart_rate_bpm) facts.push(`nhịp tim nghỉ ${s.resting_heart_rate_bpm} bpm`);
      if (s.average_blood_oxygen_pct) facts.push(`SpO2 trung bình ${s.average_blood_oxygen_pct}%`);
      if (s.sleep_summary?.sleep_score) facts.push(`điểm giấc ngủ ${s.sleep_summary.sleep_score}/100 trong ${(s.sleep_summary.total_sleep_seconds / 3600).toFixed(1)} giờ`);
      if (vitalsData.activities?.active_minutes) facts.push(`${vitalsData.activities.active_minutes} phút vận động, ${vitalsData.activities.calories_burned_kcal} kcal`);
      if (!s.sleep_summary?.sleep_score) prompt += 'Giấc ngủ: chưa đo.\n';
      if (facts.length && vitalsData.metadata?.date) prompt += `Tổng hợp ngày ${vitalsData.metadata.date}: ${facts.join(', ')}.\n`;
    }
    if (sessionData?.summary_insights) {
      const insights = sessionData.summary_insights;
      if (insights.ai_summary_bullets?.length) prompt += `Phân tích: ${insights.ai_summary_bullets.join('. ')}.\n`;
      if (insights.alerts?.length) prompt += `Cảnh báo: ${insights.alerts.map(a => a.message).join('. ')}.\n`;
    }
    return prompt;
  }

  let prompt = 'You are an extremely friendly, warm health assistant that answers briefly (at most 2-3 sentences). '
    + 'You answer questions about the user\'s vital signs and health. '
    + 'Always reply in English. No markdown, emoji or lists, since the reply will be read aloud. '
    + 'Answer only from these facts. Never make up a number.\n\n';
  prompt += hr ? `Current heart rate: ${hr.bpm} bpm (${hr.source_device}, ${vn(hr.timestamp)} Vietnam time).\n`
    : 'Current heart rate: not measured.\n';
  prompt += spo2 ? `Current SpO2: ${spo2.spo2_pct}% (${spo2.source_device}, ${vn(spo2.timestamp)} Vietnam time).\n`
    : 'Current SpO2: not measured.\n';

  if (profileData) {
    const d = profileData.demographics;
    const gender = d.gender === 'male' ? 'male' : 'female';
    prompt += `User profile: ${d.age} years old, ${gender}, ${d.height_cm} cm, ${d.weight_kg} kg, `
      + `BMI = ${d.calculated_metrics.bmi}, BMR = ${d.calculated_metrics.bmr_kcal} kcal.\n`;
  }

  if (vitalsData) {
    const s = vitalsData.daily_summary || {};
    const facts = [];
    if (s.resting_heart_rate_bpm) facts.push(`resting heart rate ${s.resting_heart_rate_bpm} bpm`);
    if (s.average_blood_oxygen_pct) facts.push(`average SpO2 ${s.average_blood_oxygen_pct}%`);
    if (s.sleep_summary?.sleep_score) facts.push(`sleep score ${s.sleep_summary.sleep_score}/100 over ${(s.sleep_summary.total_sleep_seconds / 3600).toFixed(1)} h`);
    if (vitalsData.activities?.active_minutes) facts.push(`${vitalsData.activities.active_minutes} active minutes, ${vitalsData.activities.calories_burned_kcal} kcal`);
    if (!s.sleep_summary?.sleep_score) prompt += 'Sleep: not measured.\n';
    if (facts.length && vitalsData.metadata?.date) prompt += `Daily summary for ${vitalsData.metadata.date}: ${facts.join(', ')}.\n`;
  }

  if (sessionData?.summary_insights) {
    const insights = sessionData.summary_insights;
    if (insights.ai_summary_bullets?.length) prompt += `AI analysis: ${insights.ai_summary_bullets.join('. ')}.\n`;
    if (insights.alerts?.length) prompt += `Alerts: ${insights.alerts.map(a => a.message).join('. ')}.\n`;
  }

  if (DEMO && alertsData?.proactive_alerts) {
    const active = alertsData.proactive_alerts.filter(a => a.call_status !== 'resolved');
    if (active.length) prompt += `Proactive alerts: ${active.map(a => a.alert_text).join('. ')}.\n`;
  }

  return prompt;
}

const WORKLET_CODE = `
class DS extends AudioWorkletProcessor {
  constructor(){ super(); this.ratio = sampleRate/16000; this.buf=[]; this.pos=0; }
  process(inputs){
    const ch = inputs[0][0]; if(!ch) return true;
    for(let i=0;i<ch.length;i++) this.buf.push(ch[i]);
    const out=[];
    while(Math.floor(this.pos) < this.buf.length){ out.push(this.buf[Math.floor(this.pos)]); this.pos+=this.ratio; }
    const consumed=Math.floor(this.pos); this.buf=this.buf.slice(consumed); this.pos-=consumed;
    if(out.length){
      const i16=new Int16Array(out.length);
      for(let i=0;i<out.length;i++){ let s=Math.max(-1,Math.min(1,out[i])); i16[i]=s<0?s*0x8000:s*0x7fff; }
      this.port.postMessage(i16.buffer,[i16.buffer]);
    }
    return true;
  }
}
registerProcessor('ds', DS);`;

function ensureAgentWs() {
  if (agentWs && agentWs.readyState === WebSocket.OPEN) return Promise.resolve(agentWs);
  if (agentWsConnecting) return agentWsConnecting;

  const systemInstruction = buildSystemInstruction(currentLang);
  const ws = new WebSocket(`${getAgentWsUrl()}?system_instruction=${encodeURIComponent(systemInstruction)}&lang=${encodeURIComponent(currentLang)}`);
  ws.binaryType = 'arraybuffer';
  agentWs = ws;
  ws.onmessage = onAgentMessage;
  ws.onerror = (e) => {
    console.error('WebSocket error:', e);
    statusText.textContent = t('status.connError');
    setConnectionBadge(false);
  };

  const p = new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (agentWs === ws) agentWs = null;
      try { ws.close(); } catch (_) { /* ignore */ }
      reject(new Error('timeout'));
    }, 5000);
    ws.onopen = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ws);
    };
    ws.onclose = () => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(new Error('closed'));
      }
      if (agentWs === ws) agentWs = null;
      setChatBusy(false);
      if (agentRunning) stopMicOnly();
    };
  }).finally(() => {
    if (agentWsConnecting === p) agentWsConnecting = null;
  });
  agentWsConnecting = p;
  return p;
}

function unlockAudioContext() {
  if (!agentAudioCtx || agentAudioCtx.state === 'closed') {
    agentAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (agentAudioCtx.state === 'suspended') agentAudioCtx.resume().catch(() => {});
}

async function sendTextMessage() {
  const text = (chatInput?.value || '').trim();
  if (!text || agentBusy) return;
  stopAgentPlayback();
  unlockAudioContext(); // unlock inside submit gesture so delayed Piper WAV plays cleanly
  setChatBusy(true);
  setOrbState('thinking');
  try {
    const ws = await ensureAgentWs();
    ws.send(JSON.stringify({ type: 'text', text }));
    if (chatInput) chatInput.value = '';
  } catch (_) {
    setChatBusy(false);
    setOrbState(agentRunning ? 'listening' : 'idle');
    statusText.textContent = t('status.connectFail');
  }
}

async function startAgent() {
  stopAgentPlayback();
  try {
    agentMicStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    statusText.textContent = t('status.micError') + e.message;
    return;
  }

  try {
    await ensureAgentWs();
  } catch (_) {
    statusText.textContent = t('status.connectFail');
    if (agentMicStream) agentMicStream.getTracks().forEach(tr => tr.stop());
    agentMicStream = null;
    return;
  }

  if (agentAudioCtx) {
    try { agentAudioCtx.close(); } catch (_) { /* ignore */ }
  }
  agentAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (agentAudioCtx.state === 'suspended') await agentAudioCtx.resume();
  const blobURL = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }));
  await agentAudioCtx.audioWorklet.addModule(blobURL);

  const src = agentAudioCtx.createMediaStreamSource(agentMicStream);
  agentWorkletNode = new AudioWorkletNode(agentAudioCtx, 'ds');
  agentWorkletNode.port.onmessage = (e) => {
    if (agentWs && agentWs.readyState === 1) agentWs.send(e.data);
  };
  src.connect(agentWorkletNode);
  const sink = agentAudioCtx.createGain();
  sink.gain.value = 0;
  agentWorkletNode.connect(sink);
  sink.connect(agentAudioCtx.destination);

  agentRunning = true;
  setConnectionBadge(true);
  setOrbState('listening');
}

function stopMicOnly() {
  agentRunning = false;
  setConnectionBadge(false);
  if (agentWorkletNode) agentWorkletNode.disconnect();
  if (agentAudioCtx) agentAudioCtx.close();
  if (agentMicStream) agentMicStream.getTracks().forEach(tr => tr.stop());
  stopAgentPlayback();
  agentAudioCtx = agentMicStream = agentWorkletNode = null;
  if (!agentBusy) setOrbState('idle');
}

function stopAgent() {
  stopMicOnly();
  const ws = agentWs;
  agentWs = null;
  agentWsConnecting = null;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) ws.close();
  setChatBusy(false);
  setOrbState('idle');
  lastWho = null;
  lastBubble = null;
}

function stopAgentPlayback() {
  playbackGen++;
  audioPending = false;
  activeSources.forEach(src => { try { src.stop(); } catch (_) { /* ignore */ } });
  activeSources = [];
  nextStartTime = 0;
  shouldTransitionToListening = false;
}

async function playAudioMessage(mime, base64Data) {
  stopAgentPlayback();
  const gen = playbackGen;
  setOrbState('speaking');
  const finish = () => {
    if (gen !== playbackGen) return;
    if (!activeSources.length) {
      shouldTransitionToListening = false;
      setOrbState(agentRunning ? 'listening' : 'idle');
    }
  };
  const fallback = () => {
    if (gen !== playbackGen) return;
    const a = new Audio(`data:${mime};base64,${base64Data}`);
    a.onended = finish;
    a.play().catch(e => {
      statusText.textContent = t('status.audioFail') + e.message;
      finish();
    });
  };
  if (!agentAudioCtx || agentAudioCtx.state === 'closed') {
    fallback();
    return;
  }
  audioPending = true;
  try {
    if (agentAudioCtx.state === 'suspended') {
      await Promise.race([
        agentAudioCtx.resume().catch(() => {}),
        new Promise(r => setTimeout(r, 250)),
      ]);
    }
    if (gen !== playbackGen) return;
    if (agentAudioCtx.state !== 'running') {
      audioPending = false;
      fallback();
      return;
    }
    const raw = window.atob(base64Data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const audioBuf = await agentAudioCtx.decodeAudioData(bytes.buffer.slice(0));
    if (gen !== playbackGen) return;
    const source = agentAudioCtx.createBufferSource();
    source.buffer = audioBuf;
    source.connect(agentAudioCtx.destination);
    activeSources.push(source);
    source.onended = () => {
      activeSources = activeSources.filter(s => s !== source);
      finish();
    };
    audioPending = false;
    source.start();
  } catch (_) {
    audioPending = false;
    fallback();
  }
}

function playPCMChunk(base64Audio) {
  if (!agentAudioCtx) return;
  const ctx = agentAudioCtx;
  if (ctx.state === 'suspended') ctx.resume();
  try {
    const raw = window.atob(base64Audio);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const numSamples = bytes.length / 2;
    const f32 = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) f32[i] = view.getInt16(i * 2, true) / 32768.0;

    const audioBuf = ctx.createBuffer(1, numSamples, 24000);
    audioBuf.copyToChannel(f32, 0);
    const source = ctx.createBufferSource();
    source.buffer = audioBuf;
    source.connect(ctx.destination);
    const now = ctx.currentTime;
    if (nextStartTime < now) nextStartTime = now + 0.01;
    source.start(nextStartTime);
    activeSources.push(source);
    source.onended = () => {
      activeSources = activeSources.filter(s => s !== source);
      if (!activeSources.length) {
        if (shouldTransitionToListening) {
          shouldTransitionToListening = false;
          setOrbState(agentRunning ? 'listening' : 'idle');
        } else if (orb.classList.contains('speaking')) {
          setTimeout(() => {
            if (!activeSources.length && orb.classList.contains('speaking')) setOrbState(agentRunning ? 'listening' : 'idle');
          }, 150);
        }
      }
    };
    nextStartTime += audioBuf.duration;
  } catch (err) {
    console.error('Error playing audio chunk:', err);
  }
}

function addAgentBubble(text, who) {
  const d = document.createElement('div');
  d.className = `chat-bubble ${who === 'user' ? 'user-bubble' : 'bot-bubble'}`;
  d.textContent = text;
  chatArea.appendChild(d);
  chatArea.scrollTop = chatArea.scrollHeight;
  return d;
}

function handleTextChunk(text, who) {
  if (lastWho === who && lastBubble) {
    lastBubble.textContent += text;
    chatArea.scrollTop = chatArea.scrollHeight;
  } else {
    lastBubble = addAgentBubble(text, who);
    lastWho = who;
  }
}

function setOrbState(s) {
  orb.className = 'mic-orb';
  const transBox = document.getElementById('live-transcript');
  if (s === 'listening') {
    orb.classList.add('listening');
    if (Date.now() >= holdStatusUntil) statusText.textContent = t('status.listening');
    if (transBox && agentRunning) {
      transBox.style.display = 'flex';
      transBox.textContent = t('transcript.hint');
    }
  } else if (s === 'thinking') {
    orb.classList.add('thinking');
    statusText.textContent = t('status.thinking');
  } else if (s === 'speaking') {
    orb.classList.add('speaking');
    statusText.textContent = t('status.speaking');
    if (transBox) transBox.style.display = 'none';
  } else {
    statusText.textContent = t('status.idle');
    if (transBox) {
      transBox.style.display = 'none';
      transBox.textContent = '';
    }
  }
}

function setConnectionBadge(connected) {
  const badge = document.getElementById('chat-connection-badge');
  const text = document.getElementById('chat-connection-text');
  if (!badge || !text) return;
  badge.className = `chat-connection-badge ${connected ? 'connected' : 'disconnected'}`;
  text.textContent = t(connected ? 'voice.live' : 'voice.offline');
}

function onAgentMessage(ev) {
  const m = JSON.parse(ev.data);
  const transBox = document.getElementById('live-transcript');
  if (m.type === 'state') {
    if (m.value === 'listening') {
      setChatBusy(false);
      if (activeSources.length > 0 || audioPending) shouldTransitionToListening = true;
      else setOrbState(agentRunning ? 'listening' : 'idle');
    } else if (m.value === 'thinking') {
      setChatBusy(true);
      setOrbState('thinking');
    } else if (m.value === 'speaking') {
      setOrbState('speaking');
    } else if (m.value === 'loading') {
      if (!agentBusy) setOrbState('idle');
    } else {
      setOrbState(m.value);
    }
  } else if (m.type === 'user') {
    addAgentBubble(m.text, 'user');
    lastWho = lastBubble = null;
  } else if (m.type === 'bot') {
    addAgentBubble(m.text, 'bot');
    lastWho = lastBubble = null;
  } else if (m.type === 'user_chunk') {
    handleTextChunk(m.text, 'user');
    setOrbState('listening');
    shouldTransitionToListening = false;
    if (transBox) {
      transBox.style.display = 'flex';
      transBox.textContent = `${t('transcript.you')} "${m.text}"`;
    }
  } else if (m.type === 'bot_chunk') {
    handleTextChunk(m.text, 'bot');
    setOrbState('speaking');
    if (transBox) transBox.style.display = 'none';
  } else if (m.type === 'interrupt') {
    stopAgentPlayback();
    lastWho = lastBubble = null;
    setOrbState('listening');
  } else if (m.type === 'audio') {
    playAudioMessage(m.mime, m.data);
  } else if (m.type === 'audio_chunk') {
    playPCMChunk(m.data);
    setOrbState('speaking');
  } else if (m.type === 'no_speech') {
    holdStatusUntil = Date.now() + 2500;
    statusText.textContent = t('status.noSpeech');
  } else if (m.type === 'error') {
    setChatBusy(false);
    addAgentBubble(`${t('chat.errorPrefix')}${m.text}`, 'bot');
    setOrbState(agentRunning ? 'listening' : 'idle');
  }
}

function clearAgentHistory() {
  stopAgentPlayback();
  if (agentWs && agentWs.readyState === 1) agentWs.send('reset');
  chatArea.innerHTML = `<div class="meta-info"><p>${esc(t('chat.cleared'))}</p></div>`;
  lastWho = lastBubble = null;
}

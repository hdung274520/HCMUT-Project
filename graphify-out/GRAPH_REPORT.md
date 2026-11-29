# Graph Report - HCMUT-Project  (2026-11-29)

## Corpus Check
- 101 files · ~102,078 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: .jsonl 11, (none) 4, .csv 3)

## Summary
- 1783 nodes · 2483 edges · 146 communities (127 shown, 19 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.84)
- Token cost: 367,833 input · 0 output

## Graph Freshness
- Built from commit: `6c901490`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- decode.py
- Cloud API & Daily Vitals
- gateway.py
- Web Dashboard & Voice UI
- User Profile Data Model
- properties
- User Profile Data Model
- Telemetry JSON Schemas
- Telemetry JSON Schemas
- EEG Session Analysis
- EEG Reference Documentation
- EEG Session Analysis
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- server.py
- Bluetooth Sensor Acquisition
- properties
- llm.py
- Cloud API & Daily Vitals
- ttspy Component
- EEG Session Analysis
- Cloud API & Daily Vitals
- EEG Session Analysis
- Telemetry JSON Schemas
- Cloud API & Daily Vitals
- Web Dashboard & Voice UI
- bench_voice.py
- agentpy Component
- metadata
- EEG Session Analysis
- Syncope Component
- ttssurveyproviderspy Component
- EEG Session Analysis
- properties
- Ekg Artifact Component
- src/active_session_schema.json
- schemas/active_session_schema.json
- properties
- Cloud API & Daily Vitals
- EEG Session Analysis
- Cloud API & Daily Vitals
- runpy Component
- magene_h303/dashboard_server.py
- Cloud API & Daily Vitals
- test_upload.py
- Telemetry JSON Schemas
- Cloud API & Daily Vitals
- config.py
- Cloud API & Daily Vitals
- Telemetry JSON Schemas
- Cloud API & Daily Vitals
- properties
- properties
- EEG Session Analysis
- type
- EEG Session Analysis
- benchmark_w48.py
- environment
- assistantalertsjson Component
- EEG Session Analysis
- EEG Session Analysis
- Cloud API & Daily Vitals
- EEG Session Analysis
- Telemetry JSON Schemas
- Telemetry JSON Schemas
- Cloud API & Daily Vitals
- user_profile_schema.json
- Hyperventilation Component
- Alpha PSD figure (Muse 2, eyes open vs closed)
- Web Dashboard & Voice UI
- properties
- Telemetry JSON Schemas
- Phase 1 Project init Component
- Benign Sporadic Sleep Spi Component
- Epileptiform Discharges Component
- Periodic Discharges Component
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Concurrent BLE test Pi wifi-on (0 drops)
- Magene H303 dashboard pag Component
- Muse 2 dashboard page Component
- Telemetry JSON Schemas
- Telemetry JSON Schemas
- Telemetry JSON Schemas
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Cloud API & Daily Vitals
- Electrographic Seizure Component
- How to Write an EEG Report (How to Read an EEG)
- Health Hub Vitals page (DEMO data)
- CLI guide Component
- Phase 4 Data acquisition Component
- Index How to Read an EEG Component
- Brainstorm 11-06-2026 (image-only PDF)
- Web Dashboard & Voice UI
- Web Dashboard & Voice UI
- Web Dashboard & Voice UI
- Web Dashboard & Voice UI
- Web Dashboard & Voice UI
- Web Dashboard & Voice UI
- steps
- yuwell_yx110/dashboard_server.py
- height_cm
- weight_kg
- Events
- AGENTS.md
- summarize
- numpy
- BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2
- Session
- Properties
- BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2
- asyncio
- template.yaml
- AttributeDefinitions
- Properties
- plot_session.py
- 2. Đề xuất 3 phương án tính `overall_score` (thang 0–100) theo `session_type`
- TurnDetector
- properties
- properties
- PublicAccessBlockConfiguration
- stream
- test_origin.py
- Tuần 48: 23/11 – 29/11/2026
- GeminiSTT
- Outputs
- Yuwell YX110 BLE protocol: Proprietary ffe4 notifications, 0xFE packet with checksum
- Variables
- Auth
- Nightly
- argparse
- properties
- properties
- muse2/dashboard_server.py
- get
- Policies
- Function
- rr_intervals_ms
- rr_intervals_ms

## God Nodes (most connected - your core abstractions)
1. `How to Read an EEG (Jadeja, Cambridge)` - 22 edges
2. `main()` - 13 edges
3. `summarize()` - 12 edges
4. `main()` - 11 edges
5. `Session` - 11 edges
6. `stream()` - 11 edges
7. `get_llm()` - 11 edges
8. `get_tts()` - 11 edges
9. `resolve_system_prompt()` - 10 edges
10. `run_bench()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `4. Dọn dẹp mã nguồn, kiểm thử và CI (T3)` --references--> `save_summary()`  [INFERRED]
  02_Outputs/report/04_Report_Week48_2026-11-23_to_2026-11-29.md → 04_Data/gateway/gateway.py
- `Yuwell YX110 BLE protocol: Proprietary ffe4 notifications, 0xFE packet with checksum` --shares_data_with--> `SpotMeasurementsTable`  [INFERRED]
  04_Data/yuwell_yx110/README.md → 03_Code/02_aws-services/template.yaml
- `Device constraints` --rationale_for--> `Model Benchmark (STT/TTS/LLM)`  [INFERRED]
  device_constraints.yaml → 03_Code/01_audio-agent/README.md
- `T3. Dọn dẹp nhỏ ✅` --references--> `features_loop()`  [INFERRED]
  00_Tasks/09_2026-W48_23-11_to_29-11.md → 04_Data/gateway/gateway.py
- `T3. Dọn dẹp nhỏ ✅` --references--> `raw()`  [INFERRED]
  00_Tasks/09_2026-W48_23-11_to_29-11.md → 04_Data/gateway/gateway.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **STT/TTS/LLM benchmark harnesses** — 03_code_01_audio_agent_test_ui_index, 03_code_01_audio_agent_test_ui_test2, 03_code_01_audio_agent_test_ui_test3, 03_code_01_audio_agent_readme_model_benchmark [EXTRACTED 1.00]
- **EEG specific conditions chapters** — 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_12_1_pp_169_176_common_seizure_mimics_chapter, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_12_2_pp_177_186_seizures_chapter, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_12_3_pp_187_194_epilepsies_chapter, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_12_4_pp_195_213_epilepsy_syndromes_chapter, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_12_7_pp_230_238_status_epilepticus_chapter [EXTRACTED 1.00]
- **Phased project plan (phases 1-6)** — 00_tasks_01_2026_06_khoi_tao_du_an, 00_tasks_02_2026_07_08_voice_agent_va_web, 00_tasks_03_2026_09_doi_kien_truc, 00_tasks_04_2026_10_thu_nhan_du_lieu, 00_tasks_05_2026_10_gateway_va_aws, 00_tasks_06_2026_11_web_daily_vitals [EXTRACTED 1.00]
- **Per-device BLE sensor readers** — 04_data_magene_h303_readme_ble_protocol, 04_data_muse2_readme_ble_protocol, 04_data_yuwell_yx110_readme_ble_protocol [INFERRED 0.85]
- **EEG localization basics: polarity, montage, reference** — 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_10_2_pp_15_16_polarity_polarity, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_10_3_pp_17_22_montages_montages, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_10_4_pp_23_28_localization_phase_reversal, 01_documents_02_cambridge_core_how_to_read_an_eeg_31aug2025_10_5_pp_29_31_active_reference_active_reference [INFERRED 0.85]
- **Weekly tasks and reports cycle** — 00_tasks_07_2026_w46_09_11_to_15_11, 00_tasks_08_2026_w47_16_11_to_22_11, 02_outputs_report_01_report_week45_2026_09_01_to_2026_11_01, 02_outputs_report_02_report_week46_2026_11_09_to_2026_11_15, 00_tasks_99_backlog [INFERRED 0.85]
- **STT/TTS/LLM benchmark test pages** — 02_outputs_screenshots_test_ui_stt, 02_outputs_screenshots_test_ui_tts, 02_outputs_screenshots_test_ui_llm [INFERRED 0.95]

## Communities (146 total, 19 thin omitted)

### Community 0 - "decode.py"
Cohesion: 0.24
Nodes (6): decode(), decode_eeg(), decode_motion(), decode_ppg(), decode_telemetry(), encode_command()

### Community 1 - "Cloud API & Daily Vitals"
Cohesion: 0.06
Nodes (31): respond(), day_range(), handler(), latest_vitals(), query_day(), summarize(), handler(), create_raw_upload_url() (+23 more)

### Community 2 - "gateway.py"
Cohesion: 0.18
Nodes (13): T3. Dọn dẹp nhỏ ✅, 4. Dọn dẹp mã nguồn, kiểm thử và CI (T3), features_loop(), log(), make_on_yx110(), on_yx110(), now(), on_h303() (+5 more)

### Community 3 - "Web Dashboard & Voice UI"
Cohesion: 0.07
Nodes (43): activeSources, addAgentBubble(), api(), buildSystemInstruction(), chatArea, chatPanel, clearAgentHistory(), closeChatBtn (+35 more)

### Community 4 - "User Profile Data Model"
Cohesion: 0.05
Nodes (43): max, min, max, min, alpha, beta, delta, theta (+35 more)

### Community 5 - "properties"
Cohesion: 0.18
Nodes (11): type, properties, type, type, type, alpha, average_power_bands, beta (+3 more)

### Community 6 - "User Profile Data Model"
Cohesion: 0.05
Nodes (40): properties, type, properties, type, type, properties, required, type (+32 more)

### Community 7 - "Telemetry JSON Schemas"
Cohesion: 0.05
Nodes (38): allOf, description, type, description, type, type, description, type (+30 more)

### Community 8 - "Telemetry JSON Schemas"
Cohesion: 0.05
Nodes (38): allOf, description, type, description, type, type, description, type (+30 more)

### Community 9 - "EEG Session Analysis"
Cohesion: 0.05
Nodes (36): alpha, beta, delta, theta, diastolic_bp, heart_rate_bpm, heart_rate_source, hrv_ms (+28 more)

### Community 10 - "EEG Reference Documentation"
Cohesion: 0.07
Nodes (32): ii How to Read an EEG, iii How to Read an EEG, iv Copyright page, vi Dedication, vii Contents, viii Figure Contributions, x Foreword, xi Preface (+24 more)

### Community 11 - "EEG Session Analysis"
Cohesion: 0.10
Nodes (20): description, type, type, properties, devices, duration_seconds, raw_data_s3_key, session_id (+12 more)

### Community 12 - "Cloud API & Daily Vitals"
Cohesion: 0.09
Nodes (28): Phase 2: Voice agent and web, Benchmarked voice defaults (distil-whisper, qwen2.5, Piper), Phase 3: Architecture change, Phase 5: Gateway and AWS, Offline queue resend exactly once, Minimal vertical slice sensors->Pi->AWS->web, Phase 6: Web daily vitals, Week 46 tasks (+20 more)

### Community 13 - "Cloud API & Daily Vitals"
Cohesion: 0.08
Nodes (26): description, maximum, minimum, type, properties, required, type, properties (+18 more)

### Community 14 - "Cloud API & Daily Vitals"
Cohesion: 0.08
Nodes (26): description, maximum, minimum, type, properties, required, type, properties (+18 more)

### Community 15 - "server.py"
Cohesion: 0.12
Nodes (14): llm_test_log(), LLMTestLogRequest, LLMTestRequest, _log_llm_test(), _log_tts_test(), _log_turn(), _startup(), _synth() (+6 more)

### Community 16 - "Bluetooth Sensor Acquisition"
Cohesion: 0.15
Nodes (13): Voice agent docker-compose (Ollama + agent), Voice Agent README, Response Time Test Harness, TTS-Only Test Harness, LLM-Only Test Harness, SensorApi (API key REST), Health Dashboard page, CLAUDE.md project guide (+5 more)

### Community 17 - "properties"
Cohesion: 0.20
Nodes (10): maximum, minimum, type, type, properties, enum, type, age (+2 more)

### Community 18 - "llm.py"
Cohesion: 0.15
Nodes (8): ask(), BaseLLM, GeminiLLM, get_llm(), OllamaLLM, resolve_system_prompt(), _system_prompt(), _time_context()

### Community 19 - "Cloud API & Daily Vitals"
Cohesion: 0.10
Nodes (20): activities, active_minutes, calories_burned_kcal, diastolic, systolic, blood_oxygen_log, daily_summary, average_blood_oxygen_pct (+12 more)

### Community 20 - "ttspy Component"
Cohesion: 0.16
Nodes (6): BaseTTS, get_tts(), GTTSTTS, _load_silero_model(), PiperTTS, SileroTTS

### Community 21 - "EEG Session Analysis"
Cohesion: 0.10
Nodes (20): type, type, type, properties, diastolic, end_time, heart_rate, hrv (+12 more)

### Community 22 - "Cloud API & Daily Vitals"
Cohesion: 0.10
Nodes (20): type, type, type, properties, type, average_heart_rate, bpm, duration_seconds (+12 more)

### Community 23 - "EEG Session Analysis"
Cohesion: 0.10
Nodes (20): type, type, type, properties, diastolic, end_time, heart_rate, hrv (+12 more)

### Community 24 - "Telemetry JSON Schemas"
Cohesion: 0.10
Nodes (20): type, type, properties, alert_id, alert_text, raw_statement, text, threshold (+12 more)

### Community 25 - "Cloud API & Daily Vitals"
Cohesion: 0.10
Nodes (20): type, type, type, properties, type, average_heart_rate, bpm, duration_seconds (+12 more)

### Community 26 - "Web Dashboard & Voice UI"
Cohesion: 0.14
Nodes (11): LLM-Only Test Harness (Test 3) screenshot, logs/llm_test_times.csv, Response Time Test Harness (STT mic test) screenshot, Patient context + 24 test sentences (short/medium/long), logs/response_times.csv, TTS-Only Test Harness (Test 2) screenshot, logs/tts_test_times.csv, Unready TTS providers (MeloTTS, sherpa-onnx VITS, StyleTTS2, NeMo FastPitch, Matcha-TTS, Coqui VITS) (+3 more)

### Community 27 - "bench_voice.py"
Cohesion: 0.23
Nodes (5): main(), resample_to_16k(), run_bench(), synth_question_audio(), FasterWhisperSTT

### Community 28 - "agentpy Component"
Cohesion: 0.21
Nodes (5): decode_to_mono16k(), play_samples(), play_wav(), record_until_silence(), save_wav()

### Community 29 - "metadata"
Cohesion: 0.20
Nodes (10): properties, required, type, metadata, updated_at, user_id, format, type (+2 more)

### Community 30 - "EEG Session Analysis"
Cohesion: 0.10
Nodes (20): description, type, type, properties, devices, duration_seconds, raw_data_s3_key, session_id (+12 more)

### Community 31 - "Syncope Component"
Cohesion: 0.12
Nodes (16): Part III Specific Conditions (How to Read an EEG), Common Seizure Mimics (How to Read an EEG), Psychogenic Nonepileptic Seizures, Syncope, Seizures (How to Read an EEG), Focal Seizure, Generalized Seizure, Epilepsies (How to Read an EEG) (+8 more)

### Community 32 - "ttssurveyproviderspy Component"
Cohesion: 0.21
Nodes (8): _synth_espeak(), _synth_gtts(), _synth_kokoro(), _synth_mms(), _synth_piper(), _synth_silero(), synthesize(), _wav_bytes_from_float()

### Community 33 - "EEG Session Analysis"
Cohesion: 0.12
Nodes (16): properties, required, type, type, type, description, enum, type (+8 more)

### Community 34 - "properties"
Cohesion: 0.12
Nodes (16): properties, required, type, type, type, description, enum, type (+8 more)

### Community 35 - "Ekg Artifact Component"
Cohesion: 0.15
Nodes (14): EEG Common Artifacts (How to Read an EEG), Ekg Artifact, Electrode Pop Artifact, Eye Blink Artifact, Muscle Artifact, Band power features, Emotiv EPOC 14-channel dataset, Session/subject-independent protocols (+6 more)

### Community 36 - "src/active_session_schema.json"
Cohesion: 0.17
Nodes (11): description, type, required, type, properties, eeg_series, metadata, required (+3 more)

### Community 37 - "schemas/active_session_schema.json"
Cohesion: 0.17
Nodes (11): description, type, required, type, properties, eeg_series, metadata, required (+3 more)

### Community 38 - "properties"
Cohesion: 0.18
Nodes (11): items, type, maximum, minimum, type, ai_summary_bullets, overall_score, summary_insights (+3 more)

### Community 39 - "Cloud API & Daily Vitals"
Cohesion: 0.15
Nodes (13): description, format, type, pattern, type, properties, required, type (+5 more)

### Community 40 - "EEG Session Analysis"
Cohesion: 0.18
Nodes (11): items, type, maximum, minimum, type, ai_summary_bullets, overall_score, summary_insights (+3 more)

### Community 41 - "Cloud API & Daily Vitals"
Cohesion: 0.15
Nodes (13): description, format, type, pattern, type, properties, required, type (+5 more)

### Community 43 - "magene_h303/dashboard_server.py"
Cohesion: 0.20
Nodes (9): ble_loop(), handler(), broadcast(), find_device(), main(), parse_heart_rate(), serve_http(), __init__() (+1 more)

### Community 44 - "Cloud API & Daily Vitals"
Cohesion: 0.23
Nodes (12): items, type, items, type, required, type, properties, blood_oxygen_log (+4 more)

### Community 45 - "test_upload.py"
Cohesion: 0.10
Nodes (24): _http_error(), queue(), sent(), test_marks_saved_and_rejected(), fake_post(), test_offline_keeps_everything_unsent(), offline(), test_put_file_streams_gzip_to_http_server() (+16 more)

### Community 46 - "Telemetry JSON Schemas"
Cohesion: 0.23
Nodes (12): items, type, required, type, items, type, properties, interaction_log (+4 more)

### Community 47 - "Cloud API & Daily Vitals"
Cohesion: 0.23
Nodes (12): items, type, items, type, required, type, properties, blood_oxygen_log (+4 more)

### Community 48 - "config.py"
Cohesion: 0.14
Nodes (5): Config, detect_device_profile(), _env_or(), _pick(), resolve_whisper_model()

### Community 49 - "Cloud API & Daily Vitals"
Cohesion: 0.18
Nodes (11): minimum, type, description, properties, required, type, minimum, type (+3 more)

### Community 50 - "Telemetry JSON Schemas"
Cohesion: 0.18
Nodes (11): properties, required, type, metadata, session_id, timestamp, user_id, type (+3 more)

### Community 51 - "Cloud API & Daily Vitals"
Cohesion: 0.18
Nodes (11): minimum, type, description, properties, required, type, minimum, type (+3 more)

### Community 52 - "properties"
Cohesion: 0.22
Nodes (9): description, type, description, type, properties, type, alpha_dominant_rhythm_hz, baseline_sessions_completed (+1 more)

### Community 53 - "properties"
Cohesion: 0.29
Nodes (7): required, type, required, type, properties, demographics, eeg_baselines

### Community 54 - "EEG Session Analysis"
Cohesion: 0.25
Nodes (8): type, properties, required, type, cognitive_states, state_distribution, additionalProperties, type

### Community 55 - "type"
Cohesion: 0.18
Nodes (14): items, type, items, items, enum, required, type, alerts (+6 more)

### Community 56 - "EEG Session Analysis"
Cohesion: 0.25
Nodes (8): type, properties, required, type, cognitive_states, state_distribution, additionalProperties, type

### Community 57 - "benchmark_w48.py"
Cohesion: 0.06
Nodes (31): 1. Tập dữ liệu đầu vào (H303 + YX110, không có EEG), 2. Khảo sát các model có sẵn (lý thuyết & khả năng triển khai), 3.1. Nhóm mô hình chuỗi thời gian / phát hiện bất thường, 3.2. Nhóm mô hình LLM mở (chạy CPU `float32`, greedy, giới hạn 220 token trong benchmark), 3. Kết quả thực nghiệm trên dữ liệu thật H303 + YX110, 4. Báo cáo mẫu tốt nhất (kèm kiểm chứng thực tế), 5. Đề xuất kiến trúc chọn dùng để hỏi ý kiến thầy, Hai bộ kiểm thử (Suites A & B) (+23 more)

### Community 58 - "environment"
Cohesion: 0.07
Nodes (26): build, depends_on, environment, ports, restart, volumes, ALLOWED_ORIGINS, LLM_PROVIDER (+18 more)

### Community 59 - "assistantalertsjson Component"
Cohesion: 0.22
Nodes (8): interaction_log, metadata, session_id, timestamp, user_id, proactive_alerts, $schema, voice_health_logs

### Community 60 - "EEG Session Analysis"
Cohesion: 0.29
Nodes (7): properties, type, AF7, AF8, channels, TP10, TP9

### Community 61 - "EEG Session Analysis"
Cohesion: 0.29
Nodes (7): properties, type, AF7, AF8, channels, TP10, TP9

### Community 62 - "Cloud API & Daily Vitals"
Cohesion: 0.33
Nodes (5): description, required, $schema, title, type

### Community 63 - "EEG Session Analysis"
Cohesion: 0.18
Nodes (14): items, type, items, items, enum, required, type, alerts (+6 more)

### Community 64 - "Telemetry JSON Schemas"
Cohesion: 0.33
Nodes (5): description, required, $schema, title, type

### Community 65 - "Telemetry JSON Schemas"
Cohesion: 0.33
Nodes (6): properties, type, action_details, context_tokens_used, intent_detected, tool_called

### Community 66 - "Cloud API & Daily Vitals"
Cohesion: 0.33
Nodes (5): description, required, $schema, title, type

### Community 67 - "user_profile_schema.json"
Cohesion: 0.33
Nodes (5): description, required, $schema, title, type

### Community 68 - "Hyperventilation Component"
Cohesion: 0.50
Nodes (4): Activation Procedures (How to Read an EEG), Hyperventilation, Photic Stimulation, Sleep Deprivation

### Community 69 - "Alpha PSD figure (Muse 2, eyes open vs closed)"
Cohesion: 0.50
Nodes (4): Alpha PSD figure (Muse 2, eyes open vs closed), Alpha peak ~11 Hz at TP9/TP10 when eyes closed, Heart rate comparison figure (H303 vs YX110 vs Muse 2 PPG), Muse 2 PPG HR outliers (20 s window) vs agreeing H303/YX110

### Community 70 - "Web Dashboard & Voice UI"
Cohesion: 0.50
Nodes (4): Health Hub web dashboard screenshot, AI Insights - Sleep Analysis panel, Vital cards: HR, blood pressure, SpO2, sleep score, Voice assistant mic button

### Community 71 - "properties"
Cohesion: 0.33
Nodes (6): type, description, type, properties, bmi, bmr_kcal

### Community 72 - "Telemetry JSON Schemas"
Cohesion: 0.50
Nodes (4): type, additionalProperties, type, extracted_entities

### Community 73 - "Phase 1 Project init Component"
Cohesion: 0.67
Nodes (3): Phase 1: Project init, Conda guide, Conda environment.yml for audio agent

### Community 74 - "Benign Sporadic Sleep Spi Component"
Cohesion: 0.67
Nodes (3): Benign Sporadic Sleep Spikes, EEG Normal Variants (How to Read an EEG), Wicket Spikes

### Community 75 - "Epileptiform Discharges Component"
Cohesion: 0.67
Nodes (3): Sporadic Abnormalities (How to Read an EEG), Epileptiform Discharges, Focal Slowing

### Community 76 - "Periodic Discharges Component"
Cohesion: 0.67
Nodes (3): Repetitive Abnormalities (How to Read an EEG), Periodic Discharges, Rhythmic Delta Activity

### Community 77 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): session_id, description, type

### Community 78 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): source_device, enum, type

### Community 79 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): timestamp, format, type

### Community 80 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): timestamp_end, format, type

### Community 81 - "Concurrent BLE test Pi wifi-on (0 drops)"
Cohesion: 0.67
Nodes (3): Concurrent BLE test PC (muse2 1 drop), Pi Tailscale ping log during concurrent test, Concurrent BLE test Pi wifi-on (0 drops)

### Community 82 - "Magene H303 dashboard pag Component"
Cohesion: 0.67
Nodes (3): Magene H303 dashboard page, Magene H303 BLE reader README, Magene H303 BLE protocol: Heart Rate Service 0x180D / 0x2A37 with RR intervals

### Community 83 - "Muse 2 dashboard page Component"
Cohesion: 0.67
Nodes (3): Muse 2 dashboard page, Muse 2 BLE reader README, Muse 2 BLE protocol: Vendor service 0xFE8D, EEG 256Hz + PPG 64Hz, presets p50/p21

### Community 84 - "Telemetry JSON Schemas"
Cohesion: 0.67
Nodes (3): enum, type, call_status

### Community 85 - "Telemetry JSON Schemas"
Cohesion: 0.67
Nodes (3): enum, type, category

### Community 86 - "Telemetry JSON Schemas"
Cohesion: 0.67
Nodes (3): speaker, enum, type

### Community 87 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): session_id, description, type

### Community 88 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): source_device, enum, type

### Community 89 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): timestamp, format, type

### Community 90 - "Cloud API & Daily Vitals"
Cohesion: 0.67
Nodes (3): timestamp_end, format, type

### Community 105 - "steps"
Cohesion: 0.11
Nodes (17): jobs, validate, name, on, pull_request, push, branches, branches (+9 more)

### Community 106 - "yuwell_yx110/dashboard_server.py"
Cohesion: 0.24
Nodes (10): ble_loop(), make_handler(), handler(), broadcast(), find_device(), main(), parse_packet(), serve_http() (+2 more)

### Community 107 - "height_cm"
Cohesion: 0.50
Nodes (4): maximum, minimum, type, height_cm

### Community 108 - "weight_kg"
Cohesion: 0.50
Nodes (4): weight_kg, maximum, minimum, type

### Community 109 - "Events"
Cohesion: 0.25
Nodes (11): Properties, Properties, Type, CodeUri, Environment, Handler, Timeout, MeasurementsFunction (+3 more)

### Community 111 - "summarize"
Cohesion: 0.21
Nodes (8): main(), Queue, save_summary(), _mean(), summarize(), test_raw_ignores_packets_after_close(), test_save_summary_skips_zero_hr(), test_save_summary_writes_valid_hr()

### Community 112 - "numpy"
Cohesion: 0.16
Nodes (13): mean_bpm(), ppg_bpm(), samples(), ts(), _channel_features(), eeg_features(), hrv(), ppg_bpm() (+5 more)

### Community 113 - "BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2"
Cohesion: 0.13
Nodes (14): 1. Tóm tắt, 2. Thay đổi kiến trúc: web chính thức trên GitHub Pages, 3.1. Một phiên đo từ cảm biến tới trợ lý, 3.2. Ngắt Wi-Fi thật, 3. Kiểm tra trọn đường với thiết bị thật, 4. Tổng hợp hằng đêm không bỏ sót phiên gửi muộn, 5. Thời gian phản hồi của trợ lý, 6.1. Mở trợ lý ra Internet (+6 more)

### Community 114 - "Session"
Cohesion: 0.21
Nodes (4): _friendly_error(), Session, read_from_gemini(), ws_endpoint()

### Community 115 - "Properties"
Cohesion: 0.20
Nodes (16): Get, Latest, Post, RawUploadUrl, Properties, Type, Properties, Type (+8 more)

### Community 116 - "BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2"
Cohesion: 0.14
Nodes (14): 1. Tóm tắt, 2.1. Dữ liệu đầu vào và bộ mốc kiểm tra, 2.2. Khảo sát các model tiềm năng, 2.3. Kết quả đo thực tế, 2.4. Báo cáo mẫu và đề xuất lựa chọn (cần xin ý kiến thầy), 2. Khảo sát và thử nghiệm model cho H303 + YX110 (T1), 3.1. Định nghĩa `overall_score` (0–100), 3.2. Phạm vi phân giai đoạn giấc ngủ (+6 more)

### Community 117 - "asyncio"
Cohesion: 0.36
Nodes (4): llm_test(), find(), main(), run_device()

### Community 118 - "template.yaml"
Cohesion: 0.23
Nodes (11): AWSTemplateFormatVersion, DailyFunction nightly 00:05, Type, Type, Description, Resources, DailyFunction, DailyVitalsTable (+3 more)

### Community 119 - "AttributeDefinitions"
Cohesion: 0.23
Nodes (12): AttributeName, AttributeType, Properties, AttributeName, KeyType, AttributeDefinitions, BillingMode, KeySchema (+4 more)

### Community 120 - "Properties"
Cohesion: 0.17
Nodes (12): AllowHeaders, AllowMethods, AllowOrigin, ResponseParameters, DEFAULT_4XX, Cors, GatewayResponses, StageName (+4 more)

### Community 121 - "plot_session.py"
Cohesion: 0.28
Nodes (7): plot_alpha(), plot_heart_rate(), ppg_bpm(), psd(), samples(), save(), ts()

### Community 122 - "2. Đề xuất 3 phương án tính `overall_score` (thang 0–100) theo `session_type`"
Cohesion: 0.20
Nodes (9): 1. Kiểm kê các chỉ số thật đang có cho mỗi phiên, 2. Đề xuất 3 phương án tính `overall_score` (thang 0–100) theo `session_type`, 3. Phạm vi phân giai đoạn giấc ngủ (Sleep Staging), 4. Điểm cần xin ý kiến thầy, Bảng tính thử trên 4 phiên thật hợp lệ hiện có trên AWS (`session_type = meditation`), Phương án 1: Chỉ dùng sinh hiệu tim mạch & SpO₂ (Vitals-only — đề xuất cho Giai đoạn 1), Phương án 2: Hợp nhất đa cảm biến có trọng số theo `session_type` (Đề xuất cho Giai đoạn 2), Phương án 3: Chuẩn hóa cá nhân hóa theo Z-score của từng người dùng (Baseline Calibration) (+1 more)

### Community 124 - "properties"
Cohesion: 0.17
Nodes (12): type, properties, required, type, type, type, alpha, average_eeg (+4 more)

### Community 125 - "properties"
Cohesion: 0.17
Nodes (12): type, properties, required, type, type, type, alpha, average_eeg (+4 more)

### Community 126 - "PublicAccessBlockConfiguration"
Cohesion: 0.18
Nodes (11): ServerSideEncryptionConfiguration, BucketEncryption, PublicAccessBlockConfiguration, BlockPublicAcls, BlockPublicPolicy, IgnorePublicAcls, RestrictPublicBuckets, Properties (+3 more)

### Community 127 - "stream"
Cohesion: 0.27
Nodes (6): stream(), emit(), on_control(), on_sensor(), packet(), ControlReassembler

### Community 128 - "test_origin.py"
Cohesion: 0.29
Nodes (3): origin_ok(), test_origin_ok(), test_ws_rejects_unknown_origin()

### Community 129 - "Tuần 48: 23/11 – 29/11/2026"
Cohesion: 0.29
Nodes (6): Không nằm trong tuần này, T1. Tìm model có sẵn để detect bất thường nhịp tim, SpO₂ và viết report ✅, T2. Định nghĩa `overall_score`, chốt phạm vi phân giai đoạn giấc ngủ ✅, T4. Lưu dữ liệu thô lên S3 ✅, T5. Báo cáo tuần 48 ✅, Tuần 48: 23/11 – 29/11/2026

### Community 131 - "Outputs"
Cohesion: 0.29
Nodes (7): Value, Value, Outputs, ApiKeyId, ApiUrl, RawBucketName, Value

### Community 132 - "Yuwell YX110 BLE protocol: Proprietary ffe4 notifications, 0xFE packet with checksum"
Cohesion: 0.67
Nodes (3): Yuwell YX110 dashboard page, Yuwell YX110 BLE reader README, Yuwell YX110 BLE protocol: Proprietary ffe4 notifications, 0xFE packet with checksum

### Community 133 - "Variables"
Cohesion: 0.33
Nodes (6): Variables, DAILY_TABLE, RAW_BUCKET, SESSIONS_TABLE, SPOT_TABLE, TABLE_NAME

### Community 134 - "Auth"
Cohesion: 0.40
Nodes (5): AddApiKeyRequiredToCorsPreflight, ApiKeyRequired, UsagePlan, Auth, CreateUsagePlan

### Community 135 - "Nightly"
Cohesion: 0.40
Nodes (5): Nightly, Properties, Type, ScheduleExpression, ScheduleExpressionTimezone

### Community 136 - "argparse"
Cohesion: 0.27
Nodes (4): _download(), fetch_voice(), main(), setup.sh script

### Community 137 - "properties"
Cohesion: 0.20
Nodes (10): description, type, type, type, activity_state, age, gender, user_context (+2 more)

### Community 138 - "properties"
Cohesion: 0.20
Nodes (10): description, type, type, type, activity_state, age, gender, user_context (+2 more)

### Community 139 - "muse2/dashboard_server.py"
Cohesion: 0.36
Nodes (7): ble_loop(), broadcast(), find_device(), main(), serve_http(), __init__(), ws_handler()

### Community 141 - "get"
Cohesion: 0.31
Nodes (7): config(), index(), llm_models(), test2_ui(), test3_ui(), test_ui(), tts_providers()

### Community 142 - "Policies"
Cohesion: 0.29
Nodes (7): TableName, TableName, DynamoDBCrudPolicy, DynamoDBReadPolicy, S3WritePolicy, Policies, BucketName

### Community 143 - "Function"
Cohesion: 0.40
Nodes (5): MemorySize, Runtime, Timeout, Globals, Function

### Community 144 - "rr_intervals_ms"
Cohesion: 0.50
Nodes (4): rr_intervals_ms, description, items, type

### Community 145 - "rr_intervals_ms"
Cohesion: 0.50
Nodes (4): rr_intervals_ms, description, items, type

## Knowledge Gaps
- **89 isolated node(s):** `EEG Maturation Across Age`, `Describing a Foreground Abnormality`, `ii How to Read an EEG`, `iii How to Read an EEG`, `iv Copyright page` (+84 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 887 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Resources` connect `template.yaml` to `Properties`, `Events`, `PublicAccessBlockConfiguration`, `AttributeDefinitions`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **What connects `EEG Maturation Across Age`, `Describing a Foreground Abnormality`, `ii How to Read an EEG` to the rest of the system?**
  _89 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Cloud API & Daily Vitals` be split into smaller, more focused modules?**
  _Cohesion score 0.05593607305936073 - nodes in this community are weakly interconnected._
- **Why does `BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2` connect `BÁO CÁO TIẾN ĐỘ ĐỒ ÁN 2` to `Cloud API & Daily Vitals`, `gateway.py`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Should `Web Dashboard & Voice UI` be split into smaller, more focused modules?**
  _Cohesion score 0.07346938775510205 - nodes in this community are weakly interconnected._
- **Should `User Profile Data Model` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._
- **Should `User Profile Data Model` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
"""Unit tests for Raspberry Pi 4 edge analytics & local SQLite API helpers."""

from __future__ import annotations

import csv
import json
import sqlite3
import sys
import tempfile
import textwrap
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
DATA_DIR = REPO_ROOT / "03_Code" / "04_vitals-analysis" / "data"

sys.path.insert(0, str(HERE))
import health_analyzer as ha  # noqa: E402
import pi_server as ps  # noqa: E402


def _load_csv(path: Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class PiEdgeTests(unittest.TestCase):
    def test_suite_a_zero_false_alarms(self):
        sessions = json.loads((DATA_DIR / "aws_sessions_h303.json").read_text(encoding="utf-8"))
        measurements = _load_csv(DATA_DIR / "aws_measurements_yx110.csv")
        res = ha.detect_anomalies(sessions, measurements, enable_chronos=False)

        self.assertEqual(res["measurement_count"], 543)
        self.assertEqual(sum(res["point_flags"]), 0)
        self.assertEqual(res["episodes"], [])
        self.assertEqual(len(res["bad_sessions"]), 1)
        self.assertEqual(res["bad_sessions"][0]["session_id"], "20261117_222419")

    def test_suite_b_catches_all_six_events(self):
        sessions = json.loads((DATA_DIR / "aws_sessions_h303.json").read_text(encoding="utf-8"))
        rows = _load_csv(DATA_DIR / "aws_measurements_with_checkpoints.csv")
        labels = json.loads((DATA_DIR / "checkpoint_labels.json").read_text(encoding="utf-8"))

        res = ha.detect_anomalies(sessions, rows, enable_chronos=False)
        flags = res["point_flags"]
        y_true = [r["label"] == "anomaly" for r in rows]

        tp = sum(1 for p, y in zip(flags, y_true) if p and y)
        fp = sum(1 for p, y in zip(flags, y_true) if p and not y)
        fn = sum(1 for p, y in zip(flags, y_true) if not p and y)
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) else 0.0

        seg4_fp = sum(1 for r, p in zip(rows, flags) if int(r["segment_id"]) == 4 and p)
        self.assertEqual(seg4_fp, 0)

        hits = {
            cp["checkpoint_id"]: any(flags[cp["start_idx"]:cp["end_idx"] + 1])
            for cp in labels["injected_checkpoints"]
        }
        yx_detected = sum(
            1 for k in ("cp_tachycardia", "cp_severe_desat", "cp_bradycardia", "cp_mild_hypoxemia") if hits[k]
        ) + (1 if hits["cp_artifact_pulse"] and hits["cp_artifact_spo2"] else 0)
        total_events = yx_detected + (1 if res["bad_sessions"] else 0)

        self.assertEqual(total_events, 6, f"Missed checkpoint: {hits}")
        self.assertGreaterEqual(f1, 0.90, f"Expected F1 >= 0.90, got {f1:.3f} (tp={tp}, fp={fp}, fn={fn})")

    def test_overall_score_options(self):
        med = {
            "metadata": {"session_id": "s1", "session_type": "meditation", "duration_seconds": 180},
            "summary_insights": {
                "average_vitals": {"heart_rate_bpm": 66.4, "heart_rate_source": "magene_h303"},
                "average_eeg": {"alpha": 0.0824, "beta": 0.1868, "theta": 0.1882, "delta": 0.4407},
            },
        }
        sc = ha.compute_overall_score(med, spo2_mean=98.8)
        self.assertTrue(sc["valid"])
        self.assertTrue(sc["has_eeg"])
        self.assertEqual(sc["score_vitals"], 100)
        self.assertGreater(sc["score_multisensor"], 70)

        no_eeg = {
            "metadata": {"session_id": "s2", "session_type": "meditation", "duration_seconds": 180},
            "summary_insights": {
                "average_vitals": {"heart_rate_bpm": 64.0, "heart_rate_source": "magene_h303"},
                "average_eeg": {},
            },
        }
        sc_no = ha.compute_overall_score(no_eeg, spo2_mean=98.6)
        self.assertFalse(sc_no["has_eeg"])
        self.assertEqual(sc_no["score_multisensor"], 90)

        wk = {
            "metadata": {"session_id": "s3", "session_type": "workout", "duration_seconds": 1200},
            "summary_insights": {"average_vitals": {"heart_rate_bpm": 140.0}},
        }
        self.assertEqual(ha.compute_overall_score(wk, spo2_mean=98.0)["score_vitals"], 100)

        bad = {
            "metadata": {"session_id": "s0", "session_type": "meditation", "duration_seconds": 50},
            "summary_insights": {"average_vitals": {"heart_rate_bpm": 0.0}},
        }
        self.assertFalse(ha.compute_overall_score(bad)["valid"])
        self.assertEqual(ha.compute_overall_score(bad)["score_vitals"], 0)

        yx_sess = {
            "metadata": {"session_id": "s4", "session_type": "meditation", "duration_seconds": 300, "devices": ["yuwell_yx110"]},
            "summary_insights": {"average_vitals": {"heart_rate_bpm": 68.0, "heart_rate_source": "yuwell_yx110", "spo2_pct": 98.0}},
        }
        self.assertEqual(ha.compute_overall_score(yx_sess)["score_vitals"], 100)

    def test_generate_report_bilingual_and_llm_fallback(self):
        sessions = json.loads((DATA_DIR / "aws_sessions_h303.json").read_text(encoding="utf-8"))
        measurements = _load_csv(DATA_DIR / "aws_measurements_yx110.csv")

        r_vi = ha.generate_report(
            sessions, measurements, lang="vi", use_llm=True, ollama_host="http://127.0.0.1:1"
        )
        r_en = ha.generate_report(sessions, measurements, lang="en", use_llm=False)

        self.assertTrue(any("SpO₂" in b for b in r_vi["bullets"]))
        self.assertIsNone(r_vi["llm_commentary"])
        self.assertIsNotNone(r_vi["llm_error"])
        self.assertTrue(any("YX110 SpO₂" in b for b in r_en["bullets"]))
        joined = json.dumps({"vi": r_vi, "en": r_en}, ensure_ascii=False)
        self.assertNotIn("undefined", joined)
        self.assertNotIn("NaN", joined)

    def test_sqlite_local_api_helpers(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "queue.db"
            con = sqlite3.connect(db_path)
            con.execute(
                "CREATE TABLE queue (key TEXT PRIMARY KEY, kind TEXT, ts TEXT, payload TEXT, sent INTEGER DEFAULT 0)"
            )
            sess_ok = {
                "metadata": {
                    "session_id": "20261224_080000",
                    "session_type": "meditation",
                    "devices": ["magene_h303", "muse2"],
                    "timestamp_start": "2026-12-24T01:00:00+00:00",
                    "timestamp_end": "2026-12-24T01:03:00+00:00",
                    "duration_seconds": 180,
                },
                "summary_insights": {
                    "overall_score": 0,
                    "average_vitals": {"heart_rate_bpm": 66.0, "heart_rate_source": "magene_h303", "hrv_ms": 0},
                    "average_eeg": {"alpha": 0.08, "beta": 0.16, "theta": 0.18, "delta": 0.44},
                },
            }
            con.execute(
                "INSERT INTO queue (key, kind, ts, payload, sent) VALUES (?, 'session', ?, ?, 0)",
                ("session::20261224_080000", "2026-12-24T01:00:00+00:00", json.dumps(sess_ok)),
            )
            con.execute(
                "INSERT INTO queue (key, kind, ts, payload, sent) VALUES (?, 'spot', ?, ?, 0)",
                ("spot:yx110:t1", "2026-12-24T01:01:10+00:00", json.dumps({"source": "yuwell_yx110", "spo2_pct": 98, "pulse_bpm": 67})),
            )
            con.execute(
                "INSERT INTO queue (key, kind, ts, payload, sent) VALUES (?, 'spot', ?, ?, 0)",
                ("spot:yx110:t2", "2026-12-24T01:01:40+00:00", json.dumps({"source": "yuwell_yx110", "spo2_pct": 99, "pulse_bpm": 66})),
            )
            con.commit()
            con.close()

            sessions = ps.read_sessions(db_path, limit=10)
            self.assertEqual(len(sessions), 1)
            self.assertGreater(sessions[0]["summary_insights"]["overall_score"], 0)

            meas = ps.read_measurements(db_path, limit=10)
            self.assertEqual(len(meas), 2)
            self.assertEqual(meas[0]["spo2_pct"], 99)

            daily = ps.compute_daily_vitals(db_path)
            self.assertEqual(daily["metadata"]["date"], "2026-12-24")
            self.assertEqual(daily["daily_summary"]["resting_heart_rate_bpm"], 66)
            self.assertEqual(daily["daily_summary"]["average_blood_oxygen_pct"], 98.5)
            self.assertEqual(len(daily["blood_oxygen_log"]), 1)

            latest = ps.compute_latest_vitals(db_path)
            self.assertEqual(latest["heart_rate"]["bpm"], 66)
            self.assertEqual(latest["spo2"]["spo2_pct"], 99)

            con = sqlite3.connect(db_path)
            con.execute("DELETE FROM queue WHERE kind = 'session'")
            con.commit()
            con.close()
            latest_yx = ps.compute_latest_vitals(db_path)
            self.assertEqual(latest_yx["heart_rate"]["bpm"], 66)
            self.assertEqual(latest_yx["heart_rate"]["source_device"], "yuwell_yx110")

            # Orphan YX110 spot bursts become full schema-valid sessions automatically.
            synth = ps.read_sessions(db_path, limit=10)
            self.assertEqual(len(synth), 1)
            ys = synth[0]
            self.assertEqual(ys["metadata"]["devices"], ["yuwell_yx110"])
            self.assertEqual(ys["metadata"]["duration_seconds"], 30)
            yv = ys["summary_insights"]["average_vitals"]
            self.assertEqual(yv["heart_rate_source"], "yuwell_yx110")
            self.assertEqual(yv["heart_rate_bpm"], 66.5)
            self.assertEqual(yv["spo2_pct"], 98.5)
            self.assertGreater(ys["summary_insights"]["overall_score"], 0)
            import jsonschema
            schema = json.loads((REPO_ROOT / "04_Data" / "schemas" / "active_session_schema.json").read_text(encoding="utf-8"))
            jsonschema.validate(ys, schema)

        self.assertEqual(ps.validate_limit(None, 20, 100), 20)
        self.assertEqual(ps.validate_limit("500", 20, 100), 100)
        for bad in ("abc", "0", "-5"):
            with self.assertRaises(ValueError):
                ps.validate_limit(bad, 20, 100)

        self.assertTrue(ps.origin_allowed("https://dras.tailnet.ts.net", "dras.tailnet.ts.net"))
        self.assertTrue(ps.origin_allowed("http://192.168.1.50:8000", "192.168.1.50:8000"))
        self.assertFalse(ps.origin_allowed("http://evil.com", "dras.tailnet.ts.net"))
        self.assertTrue(ps.origin_allowed("https://custom.example", "dras.tailnet.ts.net", ["https://custom.example"]))
        self.assertTrue(
            ps.origin_allowed("https://hdung274520.github.io", "dras.taila9efcf.ts.net", ps.DEFAULT_ALLOWED_ORIGINS)
        )
        self.assertTrue(
            ps.origin_allowed("https://dras.taila9efcf.ts.net", "127.0.0.1:8000", ps.DEFAULT_ALLOWED_ORIGINS)
        )
        self.assertTrue(ps.origin_allowed("https://dras.taila9efcf.ts.net", "localhost:8000"))
        self.assertFalse(ps.origin_allowed("http://evil.com", "127.0.0.1:8000", ps.DEFAULT_ALLOWED_ORIGINS))
        self.assertIn("Request", ps.__dict__)
        self.assertIn("WebSocket", ps.__dict__)
        cfg_js = ps.build_dynamic_config_js()
        self.assertIn("const API_URL =", cfg_js)
        self.assertIn("const AGENT_URL =", cfg_js)
        self.assertIn("const PI_EDGE_URL = '';", cfg_js)
        self.assertIn("const EDGE_MODE = 'pi4';", cfg_js)

    def test_gateway_manager_live_control(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            fake_gw = tmp_dir / "gateway.py"
            fake_gw.write_text(
                textwrap.dedent(
                    """\
                    import sys
                    assert "--roll-minutes" in sys.argv, f"missing --roll-minutes in {sys.argv}"
                    print("11:00:00 [h303] scanning", flush=True)
                    print("11:00:00 [h303] connected", flush=True)
                    for line in sys.stdin:
                        parts = line.strip().split()
                        if not parts:
                            continue
                        cmd = parts[0]
                        if cmd == "connect" and len(parts) >= 2:
                            print(f"11:00:01 [{parts[1]}] connected", flush=True)
                            print("Session chunk_01 saved: 300 s, HR 72", flush=True)
                        elif cmd == "disconnect" and len(parts) >= 2:
                            print(f"11:00:02 [{parts[1]}] disconnected", flush=True)
                        elif cmd == "stop":
                            print("Session test_01 saved: 10 s, HR 72", flush=True)
                            break
                    """
                ),
                encoding="utf-8",
            )
            mgr = ps.GatewayManager(
                db_path=tmp_dir / "queue.db",
                gateway_dir=tmp_dir,
                gateway_python=sys.executable,
            )
            try:
                mgr.connect(["h303"])
                deadline = time.time() + 3.0
                while time.time() < deadline:
                    st = mgr.status()
                    if st["devices"]["h303"]["state"] == "connected":
                        break
                    time.sleep(0.05)
                st = mgr.status()
                self.assertTrue(st["running"])
                self.assertEqual(st["roll_minutes"], 5.0)
                self.assertEqual(st["devices"]["h303"]["state"], "connected")
                self.assertEqual(st["devices"]["muse2"]["state"], "idle")

                mgr.connect(["yx110"])
                deadline = time.time() + 3.0
                while time.time() < deadline:
                    st = mgr.status()
                    if st["devices"]["yx110"]["state"] == "connected" and st["saved_sessions_count"] >= 1:
                        break
                    time.sleep(0.05)
                st = mgr.status()
                self.assertTrue(st["running"])
                self.assertGreaterEqual(st["saved_sessions_count"], 1)
                self.assertEqual(st["devices"]["h303"]["state"], "connected")
                self.assertEqual(st["devices"]["yx110"]["state"], "connected")

                mgr.disconnect(["yx110"])
                deadline = time.time() + 3.0
                while time.time() < deadline:
                    st = mgr.status()
                    if st["devices"]["yx110"]["state"] == "idle":
                        break
                    time.sleep(0.05)
                st = mgr.status()
                self.assertEqual(st["devices"]["yx110"]["state"], "idle")
                self.assertEqual(st["devices"]["h303"]["state"], "connected")

                st = mgr.disconnect(None)
                self.assertFalse(st["running"])
                self.assertIn("Session test_01 saved", st["last_session_msg"])
            finally:
                mgr.stop()

    def test_voice_controller_toggle(self) -> None:
        vc = ps.VoiceController(
            initial_enabled=False,
            ollama_host="http://127.0.0.1:1",
            ollama_model="qwen2.5:0.5b",
            loader=lambda: {"CONFIG": object()},
        )
        st = vc.status()
        self.assertFalse(st["voice_enabled"])
        self.assertFalse(st["voice_ready"])

        st = vc.set_enabled(True)
        self.assertTrue(st["voice_enabled"])
        self.assertTrue(st["voice_ready"])

        st = vc.set_enabled(False)
        self.assertFalse(st["voice_enabled"])
        self.assertFalse(st["voice_ready"])

    def test_parse_ws_text_frame(self) -> None:
        self.assertEqual(ps.parse_ws_text_frame("reset"), ("reset", ""))
        self.assertEqual(ps.parse_ws_text_frame('{"type":"reset"}'), ("reset", ""))
        self.assertEqual(
            ps.parse_ws_text_frame('{"type":"text","text":"  Nhịp tim?  "}'),
            ("text", "Nhịp tim?"),
        )
        self.assertEqual(ps.parse_ws_text_frame("SpO2 hiện tại?"), ("text", "SpO2 hiện tại?"))
        self.assertEqual(ps.parse_ws_text_frame("   "), ("ignore", ""))
        self.assertEqual(ps.parse_ws_text_frame('{"type":"text","text":"   "}'), ("ignore", ""))
        self.assertEqual(ps.parse_ws_text_frame('{"type":"ping"}'), ("ignore", ""))
        kind, payload = ps.parse_ws_text_frame('{"type":"text","text":"' + "a" * 1200 + '"}')
        self.assertEqual(kind, "text")
        self.assertEqual(len(payload), 1000)


if __name__ == "__main__":
    unittest.main()

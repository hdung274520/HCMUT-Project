import gzip
import io
import json
import sqlite3
import threading
import urllib.error
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import jsonschema

import upload

SCHEMA = json.loads((Path(__file__).parent.parent / "schemas/spot_measurement_schema.json").read_text())
SPOT = {"source": "yuwell_yx110", "spo2_pct": 97, "pulse_bpm": 72, "pi_pct": 6.0}


def queue(*rows):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE queue (key TEXT PRIMARY KEY, kind TEXT, ts TEXT, payload TEXT, sent INTEGER DEFAULT 0)")
    db.executemany("INSERT INTO queue (key, kind, ts, payload) VALUES (?, ?, ?, ?)", rows)
    return db


def sent(db):
    return dict(db.execute("SELECT key, sent FROM queue"))


def _http_error(code, msg=b"bad"):
    return urllib.error.HTTPError("https://api.example/sessions", code, "err", {}, io.BytesIO(msg))


def test_spot_row_matches_schema():
    m = upload.to_measurement("spot:yx110:2026-10-29T10:00:00+00:00", "2026-10-29T10:00:00+00:00", json.dumps(SPOT))
    jsonschema.validate({**m, "user_id": "demo"}, SCHEMA)
    assert "pi_pct" not in m


def test_marks_saved_and_rejected(monkeypatch):
    posts = []

    def fake_post(path, body):
        posts.append(path)
        return {"saved": ["a"], "rejected": [{"measurement_id": "b", "error": "x"}]} if path == "/measurements" else {}

    monkeypatch.setattr(upload, "post", fake_post)
    db = queue(("s", "session", "t0", "{}"), ("a", "spot", "t1", json.dumps(SPOT)), ("b", "spot", "t2", json.dumps(SPOT)))
    upload.main(db)
    assert posts == ["/sessions", "/measurements"]
    assert sent(db) == {"s": 1, "a": 1, "b": -1}


def test_offline_keeps_everything_unsent(monkeypatch):
    def offline(path, body):
        raise OSError("timed out")

    monkeypatch.setattr(upload, "post", offline)
    db = queue(("s", "session", "t0", "{}"), ("a", "spot", "t1", json.dumps(SPOT)))
    upload.main(db)
    assert sent(db) == {"s": 0, "a": 0}


def test_session_4xx_marked_rejected_and_not_retried(monkeypatch, tmp_path):
    calls = []

    def reject_400(path, body):
        calls.append(path)
        raise _http_error(400, b'{"error": "schema"}')

    monkeypatch.setattr(upload, "post", reject_400)
    db = queue(("s_bad", "session", "t0", "{}"))
    upload.main(db, tmp_path)
    assert sent(db) == {"s_bad": -1}
    upload.main(db, tmp_path)
    assert calls == ["/sessions"]


def test_session_5xx_and_403_keep_unsent(monkeypatch, tmp_path):
    def server_err(path, body):
        raise _http_error(500, b"internal")

    monkeypatch.setattr(upload, "post", server_err)
    db = queue(("s1", "session", "t0", "{}"))
    upload.main(db, tmp_path)
    assert sent(db) == {"s1": 0}

    def forbidden(path, body):
        raise _http_error(403, b"forbidden")

    monkeypatch.setattr(upload, "post", forbidden)
    upload.main(db, tmp_path)
    assert sent(db) == {"s1": 0}


def test_raw_upload_compresses_uploads_and_deletes_local(monkeypatch, tmp_path):
    sid = "20261117_222516"
    raw_path = tmp_path / f"{sid}.jsonl"
    raw_lines = "\n".join(
        json.dumps({"t": f"2026-11-17T15:25:{i % 60:02d}+00:00", "device": "muse2",
                    "uuid": "273e0003", "raw_hex": "00" * 20})
        for i in range(400)
    ) + "\n"
    raw_path.write_text(raw_lines)
    session_payload = {"metadata": {"session_id": sid, "timestamp_start": "2026-11-17T15:25:16+00:00"}}

    posts = []
    uploaded_bytes = []

    def fake_post(path, body):
        posts.append((path, json.loads(body)))
        if path == "/sessions/raw-url":
            return {"upload_url": "https://s3.example/presigned", "s3_key": f"raw/demo/2026-11-17/{sid}.jsonl.gz"}
        return {}

    def fake_put(url, path, content_type="application/gzip"):
        assert url == "https://s3.example/presigned"
        data = path.read_bytes()
        uploaded_bytes.append(data)
        assert len(data) < raw_path.stat().st_size
        assert gzip.decompress(data).decode() == raw_lines
        return 200

    monkeypatch.setattr(upload, "post", fake_post)
    monkeypatch.setattr(upload, "put_file", fake_put)

    db = queue((f"session::{sid}", "session", "t0", json.dumps(session_payload)))
    db.execute("UPDATE queue SET sent = 1 WHERE key = ?", (f"session::{sid}",))
    upload.main(db, tmp_path)

    assert len(uploaded_bytes) == 1
    assert not raw_path.exists()
    assert not (tmp_path / f"{sid}.jsonl.gz").exists()
    assert posts == [
        ("/sessions/raw-url", {"session_id": sid}),
        ("/sessions", {"metadata": {"session_id": sid, "timestamp_start": "2026-11-17T15:25:16+00:00",
                                    "raw_data_s3_key": f"raw/demo/2026-11-17/{sid}.jsonl.gz"}}),
    ]


def test_raw_upload_keeps_local_file_on_s3_failure(monkeypatch, tmp_path):
    sid = "20261117_223808"
    raw_path = tmp_path / f"{sid}.jsonl"
    raw_path.write_text('{"t": "1"}\n')
    session_payload = {"metadata": {"session_id": sid, "timestamp_start": "2026-11-17T15:38:08+00:00"}}

    monkeypatch.setattr(upload, "post", lambda path, body: {"upload_url": "https://s3.example/p", "s3_key": "k"})
    monkeypatch.setattr(upload, "put_file", lambda url, path, content_type="application/gzip": (_ for _ in ()).throw(OSError("timeout")))

    db = queue((f"session::{sid}", "session", "t0", json.dumps(session_payload)))
    db.execute("UPDATE queue SET sent = 1 WHERE key = ?", (f"session::{sid}",))
    upload.main(db, tmp_path)

    assert raw_path.exists()


def test_raw_upload_skips_unsent_session(monkeypatch, tmp_path):
    sid = "20261117_223809"
    raw_path = tmp_path / f"{sid}.jsonl"
    raw_path.write_text('{"t": "1"}\n')
    session_payload = {"metadata": {"session_id": sid, "timestamp_start": "2026-11-17T15:38:09+00:00"}}

    calls = []

    def offline(path, body):
        calls.append(path)
        raise OSError("offline")

    monkeypatch.setattr(upload, "post", offline)
    db = queue((f"session::{sid}", "session", "t0", json.dumps(session_payload)))
    upload.main(db, tmp_path)

    assert calls == ["/sessions"]
    assert raw_path.exists()


def test_put_file_streams_gzip_to_http_server(tmp_path):
    received = {}

    class Handler(BaseHTTPRequestHandler):
        def do_PUT(self):
            length = int(self.headers["Content-Length"])
            received["body"] = self.rfile.read(length)
            received["content_type"] = self.headers["Content-Type"]
            self.send_response(200)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    try:
        raw_path = tmp_path / "demo.jsonl"
        raw_path.write_text("hello\n" * 100)
        gz_path = upload.compress_raw(raw_path)
        status = upload.put_file(f"http://127.0.0.1:{server.server_port}/obj", gz_path)
        assert status == 200
        assert received["content_type"] == "application/gzip"
        assert gzip.decompress(received["body"]).decode() == "hello\n" * 100
    finally:
        server.shutdown()
        server.server_close()


def test_raw_upload_does_not_repost_zero_hr_session(monkeypatch, tmp_path):
    sid = "20261117_222419"
    raw_path = tmp_path / f"{sid}.jsonl"
    raw_path.write_text('{"t": "1"}\n')
    session_payload = {
        "metadata": {"session_id": sid, "timestamp_start": "2026-11-17T15:24:19+00:00"},
        "summary_insights": {"average_vitals": {"heart_rate_bpm": 0}},
    }

    posts = []

    def fake_post(path, body):
        posts.append((path, json.loads(body)))
        return {"upload_url": "https://s3.example/p", "s3_key": f"raw/demo/2026-11-17/{sid}.jsonl.gz"}

    monkeypatch.setattr(upload, "post", fake_post)
    monkeypatch.setattr(upload, "put_file", lambda url, path, content_type="application/gzip": 200)

    db = queue((f"session::{sid}", "session", "t0", json.dumps(session_payload)))
    db.execute("UPDATE queue SET sent = 1 WHERE key = ?", (f"session::{sid}",))
    upload.main(db, tmp_path)

    assert not raw_path.exists()
    assert posts == [("/sessions/raw-url", {"session_id": sid})]

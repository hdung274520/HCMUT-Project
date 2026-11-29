import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "src"))
os.environ.setdefault("TABLE_NAME", "test")
os.environ.setdefault("RAW_BUCKET", "test-raw-bucket")
os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-1")

import sessions  # noqa: E402

VALID_SESSION = {
    "metadata": {
        "session_id": "20261117_222516",
        "session_type": "meditation",
        "devices": ["magene_h303", "muse2"],
        "timestamp_start": "2026-11-17T15:25:16+00:00",
        "timestamp_end": "2026-11-17T15:28:16+00:00",
        "duration_seconds": 180,
        "user_context": {},
    },
    "summary_insights": {
        "overall_score": 0,
        "average_vitals": {"heart_rate_bpm": 66.4, "hrv_ms": 8.3, "heart_rate_source": "magene_h303"},
        "average_eeg": {"alpha": 0.08, "beta": 0.19, "theta": 0.19, "delta": 0.44},
    },
    "cognitive_states": {"state_distribution": {}, "state_blocks": []},
}


class FakeTable:
    def __init__(self):
        self.items = []

    def put_item(self, Item):
        self.items.append(Item)


def test_post_session_valid_and_invalid(monkeypatch):
    table = FakeTable()
    monkeypatch.setattr(sessions, "table", table)

    resp = sessions.handler({"httpMethod": "POST", "resource": "/sessions", "body": json.dumps(VALID_SESSION)}, None)
    assert resp["statusCode"] == 201
    assert json.loads(resp["body"]) == {"session_id": "20261117_222516"}
    assert len(table.items) == 1

    bad = sessions.handler({"httpMethod": "POST", "resource": "/sessions", "body": "{}"}, None)
    assert bad["statusCode"] == 400


def test_raw_url_happy_path(monkeypatch):
    captured = {}

    class FakeS3:
        def generate_presigned_url(self, ClientMethod, Params, ExpiresIn):
            captured["method"] = ClientMethod
            captured["params"] = Params
            captured["expires_in"] = ExpiresIn
            return "https://s3.ap-southeast-1.amazonaws.com/test-raw-bucket/presigned"

    monkeypatch.setattr(sessions, "s3", FakeS3())
    monkeypatch.setattr(sessions, "RAW_BUCKET", "test-raw-bucket")

    resp = sessions.handler({
        "httpMethod": "POST",
        "resource": "/sessions/raw-url",
        "body": json.dumps({"session_id": "20261117_222516"}),
    }, None)
    assert resp["statusCode"] == 200
    body = json.loads(resp["body"])
    assert body == {
        "upload_url": "https://s3.ap-southeast-1.amazonaws.com/test-raw-bucket/presigned",
        "s3_key": "raw/demo/2026-11-17/20261117_222516.jsonl.gz",
        "expires_in": 900,
    }
    assert captured == {
        "method": "put_object",
        "params": {
            "Bucket": "test-raw-bucket",
            "Key": "raw/demo/2026-11-17/20261117_222516.jsonl.gz",
            "ContentType": "application/gzip",
        },
        "expires_in": 900,
    }


def test_raw_url_rejects_invalid_session_id():
    for bad_body in ["", "not json", "{}", json.dumps({"session_id": "../secret"}), json.dumps({"session_id": "a/b"})]:
        resp = sessions.handler({
            "httpMethod": "POST",
            "resource": "/sessions/raw-url",
            "body": bad_body,
        }, None)
        assert resp["statusCode"] == 400


def test_s3_client_uses_regional_sigv4():
    assert sessions.s3.meta.config.signature_version == "s3v4"
    assert "s3.ap-southeast-1.amazonaws.com" in sessions.s3.meta.endpoint_url

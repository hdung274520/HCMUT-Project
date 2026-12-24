"""Posts queued rows (sent=0) to AWS and marks them sent:
  session - one summary per POST /sessions (client 4xx rejections get sent=-1)
  spot    - YX110 readings, in batches of 100 to POST /measurements (rejected ones get sent=-1)
Then gzips each sent session's raw .jsonl, uploads it to S3 via POST /sessions/raw-url, and deletes
the local raw files only after S3 confirms 2xx.
Needs SENSORS_API and SENSORS_API_KEY in the environment (source ~/.sensors_env)."""

import gzip
import json
import os
import shutil
import sqlite3
import urllib.error
import urllib.request
from pathlib import Path

BATCH = 100
MAX_SPOTS = 1000  # shortcut: caps one cron run at 10 requests, a big backlog drains over several minutes
SESSIONS_DIR = Path(__file__).parent / "sessions"


def post(path, body):
    req = urllib.request.Request(f"{os.environ['SENSORS_API']}{path}", data=body.encode(), method="POST",
                                 headers={"Content-Type": "application/json",
                                          "x-api-key": os.environ["SENSORS_API_KEY"]})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.load(resp)


def put_file(url, path, content_type="application/gzip"):
    """Stream-PUT a binary file to a presigned S3 URL and return the HTTP status code."""
    size = path.stat().st_size
    with open(path, "rb") as f:
        req = urllib.request.Request(
            url, data=f, method="PUT",
            headers={"Content-Type": content_type, "Content-Length": str(size)},
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status


def compress_raw(raw_path):
    """Gzip raw_path atomically to <raw_path>.gz and return the compressed path."""
    gz_path = raw_path.with_suffix(raw_path.suffix + ".gz")
    tmp_path = raw_path.with_suffix(raw_path.suffix + ".gz.tmp")
    with open(raw_path, "rb") as src, gzip.open(tmp_path, "wb") as dst:
        shutil.copyfileobj(src, dst, length=65536)
    tmp_path.replace(gz_path)
    return gz_path


def to_measurement(key, ts, payload):
    """Queue row -> spot_measurement_schema.json (the server adds user_id). PI is dropped: the YX110 always says 6.0."""
    p = json.loads(payload)
    return {"measurement_id": key, "timestamp": ts, "type": "spo2", "source_device": p["source"],
            "spo2_pct": p["spo2_pct"], "pulse_bpm": p["pulse_bpm"]}


def upload_raw_files(db, sessions_dir):
    """Upload gzipped raw .jsonl files for sent sessions (sent=1) and delete local copies after S3 2xx."""
    sessions_dir = Path(sessions_dir)
    if not sessions_dir.exists():
        return
    for _key, payload in db.execute("SELECT key, payload FROM queue WHERE kind = 'session' AND sent = 1").fetchall():
        try:
            session = json.loads(payload)
            session_id = session["metadata"]["session_id"]
        except (ValueError, KeyError, TypeError):
            continue
        raw_path = sessions_dir / f"{session_id}.jsonl"
        gz_path = sessions_dir / f"{session_id}.jsonl.gz"
        if not raw_path.exists() and not gz_path.exists():
            continue
        if raw_path.exists() and (not gz_path.exists() or raw_path.stat().st_mtime > gz_path.stat().st_mtime):
            gz_path = compress_raw(raw_path)
        try:
            info = post("/sessions/raw-url", json.dumps({"session_id": session_id}))
        except urllib.error.HTTPError as exc:
            print("raw-url", session_id, exc.code, exc.read()[:300])
            continue
        except OSError as exc:
            print("offline:", exc)
            return
        try:
            status = put_file(info["upload_url"], gz_path)
        except urllib.error.HTTPError as exc:
            print("s3-put", session_id, exc.code, exc.read()[:300])
            continue
        except OSError as exc:
            print("offline:", exc)
            return
        if not (200 <= status < 300):
            print("s3-put", session_id, "unexpected status", status)
            continue

        raw_size = raw_path.stat().st_size if raw_path.exists() else None
        gz_size = gz_path.stat().st_size if gz_path.exists() else None
        raw_path.unlink(missing_ok=True)
        gz_path.unlink(missing_ok=True)
        # Skip re-POSTing legacy HR=0 summaries so deleted invalid sessions stay out of DynamoDB.
        if session.get("summary_insights", {}).get("average_vitals", {}).get("heart_rate_bpm", 1):
            try:
                session["metadata"]["raw_data_s3_key"] = info["s3_key"]
                post("/sessions", json.dumps(session))
            except Exception as exc:
                print("session-s3-key", session_id, exc)
        print(f"uploaded raw {session_id}: {raw_size} -> {gz_size} bytes -> {info['s3_key']}")


def main(db, sessions_dir=SESSIONS_DIR):
    for key, payload in db.execute("SELECT key, payload FROM queue WHERE kind = 'session' AND sent = 0").fetchall():
        try:
            post("/sessions", payload)
        except urllib.error.HTTPError as exc:
            print(key, exc.code, exc.read()[:300])
            # Client validation errors (except auth/rate-limit) cannot recover by retrying every minute.
            if 400 <= exc.code < 500 and exc.code not in (401, 403, 429):
                db.execute("UPDATE queue SET sent = -1 WHERE key = ?", (key,))
                db.commit()
            continue
        except OSError as exc:  # offline: try again next run
            print("offline:", exc)
            return
        db.execute("UPDATE queue SET sent = 1 WHERE key = ?", (key,))
        db.commit()
        print("sent", key)

    rows = db.execute("SELECT key, ts, payload FROM queue WHERE kind = 'spot' AND sent = 0 ORDER BY ts LIMIT ?",
                      (MAX_SPOTS,)).fetchall()
    for i in range(0, len(rows), BATCH):
        chunk = rows[i:i + BATCH]
        try:
            result = post("/measurements", json.dumps([to_measurement(*r) for r in chunk]))
        except urllib.error.HTTPError as exc:  # whole batch refused: keep it unsent, show why
            print("spot", exc.code, exc.read()[:300])
            return
        except OSError as exc:
            print("offline:", exc)
            return
        rejected = {r["measurement_id"] for r in result["rejected"]}
        db.executemany("UPDATE queue SET sent = ? WHERE key = ?", [(-1 if k in rejected else 1, k) for k, _, _ in chunk])
        db.commit()
        print(f"sent {len(chunk) - len(rejected)} spot readings", *result["rejected"])

    upload_raw_files(db, sessions_dir)


if __name__ == "__main__":
    if os.environ.get("SYNC_TO_AWS", "1").strip() == "0":
        print("SYNC_TO_AWS=0: standalone Pi mode, skipping AWS upload")
    else:
        main(sqlite3.connect(Path(__file__).parent / "queue.db"))

"""
One process on the Raspberry Pi that reads Muse 2, Magene H303 and Yuwell YX110
at the same time and writes, once per second, the features to an offline SQLite
queue (queue.db):
  eeg   - 72 EEG features over the last 4 s (see features.py)
  hr    - HR/HRV from the H303 RR intervals (last 60 s), and HR from Muse PPG
  spot  - SpO2 + pulse from the YX110, as it reports them
Each run is one session: every BLE notification goes to sessions/<id>.jsonl,
and on exit (timeout, Ctrl+C or SIGTERM) a summary in the shape of
active_session_schema.json goes to sessions/<id>_summary.json and the queue
(kind 'session').
Rows have a unique key, so re-inserting the same reading is a no-op; `sent`
stays 0 until the uploader (Milestone 2) posts them to AWS.

Usage (from 04_Data/gateway/):
    venv/bin/python gateway.py [--minutes N] [--type meditation]   # default: run until Ctrl+C
"""

import argparse
import asyncio
import importlib.util
import json
import os
import signal
import sqlite3
import sys
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

from bleak import BleakClient, BleakScanner

from features import EEG_HZ, PPG_HZ, clean_channels, eeg_features, hrv, ppg_bpm
from session import summarize

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "muse2"))
from decode import CONTROL_UUID, SENSORS, decode, encode_command  # noqa: E402


def _load(path, name):  # the three dashboards share a module name, so load by path
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


parse_heart_rate = _load(ROOT / "magene_h303/dashboard_server.py", "h303_server").parse_heart_rate
parse_yx110 = _load(ROOT / "yuwell_yx110/dashboard_server.py", "yx110_server").parse_packet

H303_ADDR, YX110_ADDR = "D9:94:F2:69:20:DE", "E4:15:E4:C8:E0:40"
HR_UUID, YX110_UUID = "00002a37-0000-1000-8000-00805f9b34fb", "0000ffe4-0000-1000-8000-00805f9b34fb"
CHANNELS = ("eeg_tp9", "eeg_af7", "eeg_af8", "eeg_tp10")
ALL_DEVICES = ("muse2", "h303", "yx110")


def parse_devices_arg(raw: str | None) -> list[str]:
    if not raw:
        return list(ALL_DEVICES)
    out = [d.strip().lower() for d in raw.split(",") if d.strip().lower() in ALL_DEVICES]
    return list(dict.fromkeys(out))

eeg = {c: deque(maxlen=EEG_HZ * 4) for c in CHANNELS}
ppg = deque(maxlen=PPG_HZ * 30)
rr = deque()  # (monotonic time, rr_ms)
h303_bpm = None
h303_last_seen = 0.0
SESSIONS_DIR = Path(__file__).parent / "sessions"
raw_file = None
devices = set()  # schema device names that connected during the session
active_devices = set()  # schema device names currently connected
collected = {"h303_bpm": [], "ppg_bpm": [], "rmssd_ms": [], "eeg": [], "yx110_pulse": [], "yx110_spo2": []}


def raw(device, uuid, data):
    if raw_file is None or raw_file.closed:
        return
    raw_file.write(json.dumps({"t": datetime.now(timezone.utc).isoformat(), "device": device,
                               "uuid": uuid, "raw_hex": bytes(data).hex()}) + "\n")


class Queue:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.execute("""CREATE TABLE IF NOT EXISTS queue (
            key TEXT PRIMARY KEY, kind TEXT, ts TEXT, payload TEXT, sent INTEGER DEFAULT 0)""")

    def put(self, kind, ts, payload, source=""):
        self.db.execute("INSERT OR IGNORE INTO queue (key, kind, ts, payload) VALUES (?, ?, ?, ?)",
                        (f"{kind}:{source}:{ts}", kind, ts, json.dumps(payload)))
        self.db.commit()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def log(key, msg):
    print(f"{time.strftime('%H:%M:%S')} [{key}] {msg}", flush=True)


def on_muse(characteristic, data):
    raw("muse2", characteristic.uuid, data)
    sensor = SENSORS.get(characteristic.uuid)
    if sensor in eeg:
        eeg[sensor].extend(decode(sensor, bytes(data))["samples_uv"])
    elif sensor == "ppg_infrared":
        ppg.extend(decode(sensor, bytes(data))["samples"])


def on_h303(characteristic, data):
    global h303_bpm, h303_last_seen
    raw("magene_h303", characteristic.uuid, data)
    r = parse_heart_rate(bytes(data))
    h303_bpm = r["pulse_bpm"]
    h303_last_seen = time.monotonic()
    rr.extend((h303_last_seen, v) for v in r["rr_ms"])


def make_on_yx110(q):
    def on_yx110(characteristic, data):
        raw("yuwell_yx110", characteristic.uuid, data)
        r = parse_yx110(bytes(data))
        if r and r["spo2_pct"] and r["pulse_bpm"]:
            collected["yx110_pulse"].append(r["pulse_bpm"])
            collected["yx110_spo2"].append(r["spo2_pct"])
            q.put("spot", now(), {"source": "yuwell_yx110", **r}, "yx110")
    return on_yx110


scan_lock = asyncio.Lock()  # BlueZ allows one active scan at a time


async def run_device(key, find, notify, on_connect=None):
    try:
        while True:
            log(key, "scanning")
            async with scan_lock:
                device = await find()
            if device is None:
                log(key, "not found, retrying")
                continue
            schema_name = {"h303": "magene_h303", "yx110": "yuwell_yx110"}.get(key, key)
            try:
                async with BleakClient(device) as client:
                    log(key, "connected")
                    devices.add(schema_name)
                    active_devices.add(schema_name)
                    for uuid, handler in notify.items():
                        await client.start_notify(uuid, handler)
                    if on_connect:
                        await on_connect(client)
                    while client.is_connected:
                        await asyncio.sleep(1)
                    log(key, "disconnected")
            except Exception as exc:
                log(key, f"error: {exc}")
            finally:
                active_devices.discard(schema_name)
            await asyncio.sleep(2)
    except asyncio.CancelledError:
        log(key, "disconnected")
        raise


async def start_muse(client):
    for cmd in ("h", "p50", "s", "d"):  # halt, EEG+PPG preset, status, start
        await client.write_gatt_char(CONTROL_UUID, encode_command(cmd), response=False)
        await asyncio.sleep(0.2)


def flush_session(q, session_type, state, reopen=True):
    """Close current raw log, save session summary, and optionally roll into a new chunk."""
    global raw_file
    old = raw_file
    raw_file = None
    if old and not old.closed:
        old.close()

    snap_collected = {k: list(v) for k, v in collected.items()}
    snap_devices = set(devices)
    for v in collected.values():
        v.clear()
    devices.clear()
    devices.update(active_devices)

    end = datetime.now(timezone.utc)
    summary = summarize(
        state["session_id"], session_type, state["start"], end, snap_devices,
        snap_collected["h303_bpm"], snap_collected["ppg_bpm"],
        snap_collected["rmssd_ms"], snap_collected["eeg"],
        snap_collected["yx110_pulse"], snap_collected["yx110_spo2"],
    )
    save_summary(q, SESSIONS_DIR, summary)

    if reopen:
        next_start = end
        next_id = f"{next_start.astimezone():%Y%m%d_%H%M%S}"
        if next_id == state["session_id"]:
            next_id = f"{next_id}_{int(next_start.microsecond // 1000):03d}"
        state["start"] = next_start
        state["mono"] = time.monotonic()
        state["session_id"] = next_id
        raw_file = open(SESSIONS_DIR / f"{next_id}.jsonl", "w")


async def features_loop(q, session_type="meditation", roll_seconds=0.0, state=None):
    while True:
        await asyncio.sleep(1)
        if raw_file and not raw_file.closed:
            raw_file.flush()
        ts = now()
        n = min(len(b) for b in eeg.values())
        if n >= EEG_HZ * 2:
            window = [list(b)[-n:] for b in eeg.values()]
            f = eeg_features(window)
            ok = clean_channels(window)  # noisy channels stay out of the session average, not out of the queue
            collected["eeg"].append([v if ok[i // 18] else None for i, v in enumerate(f)])
            q.put("eeg", ts, {"features": f}, "muse2")
        cutoff = time.monotonic() - 60
        while rr and rr[0][0] < cutoff:
            rr.popleft()
        fresh_h303 = h303_bpm if (h303_bpm and (time.monotonic() - h303_last_seen) <= 5.0) else None
        if (h := hrv([v for _, v in rr])) or fresh_h303:
            if fresh_h303:
                collected["h303_bpm"].append(fresh_h303)
            if h:
                collected["rmssd_ms"].append(h["rmssd_ms"])
            q.put("hr", ts, {"source": "magene_h303", "pulse_bpm": fresh_h303, **(h or {})}, "h303")
        if bpm := ppg_bpm(ppg):
            collected["ppg_bpm"].append(bpm)
            q.put("hr", ts, {"source": "muse2_ppg", "hr_bpm": bpm}, "muse2")
        if roll_seconds > 0 and state is not None and (time.monotonic() - state["mono"]) >= roll_seconds:
            flush_session(q, session_type, state, reopen=True)


def save_summary(q, sessions_dir, summary):
    """Persist summary JSON and enqueue upload when at least one sensor recorded valid data."""
    meta = summary["metadata"]
    vitals = summary["summary_insights"]["average_vitals"]
    hr = vitals["heart_rate_bpm"]
    spo2 = vitals.get("spo2_pct")
    has_eeg = any((summary["summary_insights"].get("average_eeg") or {}).values())
    if not hr and not spo2 and not has_eeg:
        print(f"Session {meta['session_id']} skipped: no heart rate ({meta['duration_seconds']} s)", flush=True)
        return False
    (sessions_dir / f"{meta['session_id']}_summary.json").write_text(json.dumps(summary, indent=2))
    q.put("session", meta["timestamp_start"], summary)
    extra = f", SpO2 {spo2}%" if spo2 else ""
    print(f"Session {meta['session_id']} saved: {meta['duration_seconds']} s, HR {hr}{extra}", flush=True)
    return True


async def main(minutes, session_type, enabled_devices=None, control=False, roll_minutes=0.0):
    global raw_file, h303_bpm, h303_last_seen
    for v in collected.values():
        v.clear()
    devices.clear()
    active_devices.clear()
    h303_bpm = None
    h303_last_seen = 0.0

    db_path = Path(os.environ.get("QUEUE_DB_PATH") or (Path(__file__).parent / "queue.db"))
    q = Queue(db_path)
    start = datetime.now(timezone.utc)
    session_id = f"{start.astimezone():%Y%m%d_%H%M%S}"
    state = {"start": start, "mono": time.monotonic(), "session_id": session_id}
    SESSIONS_DIR.mkdir(exist_ok=True)
    raw_file = open(SESSIONS_DIR / f"{session_id}.jsonl", "w")
    roll_seconds = max(0.0, float(roll_minutes) * 60.0)
    try:
        await run_all(
            q, minutes, enabled_devices=enabled_devices, control=control,
            session_type=session_type, roll_seconds=roll_seconds, state=state,
        )
    finally:
        flush_session(q, session_type, state, reopen=False)


async def run_all(q, minutes, enabled_devices=None, control=False,
                  session_type="meditation", roll_seconds=0.0, state=None):
    muse_notify = {u: on_muse for u in SENSORS} | {CONTROL_UUID: lambda *_: None}
    specs = {
        "muse2": (
            lambda: BleakScanner.find_device_by_filter(
                lambda d, _: bool(d.name and d.name.startswith("Muse")), timeout=20
            ),
            muse_notify,
            start_muse,
        ),
        "h303": (
            lambda: BleakScanner.find_device_by_address(H303_ADDR, timeout=20),
            {HR_UUID: on_h303},
            None,
        ),
        "yx110": (
            lambda: BleakScanner.find_device_by_address(YX110_ADDR, timeout=20),
            {YX110_UUID: make_on_yx110(q)},
            None,
        ),
    }
    device_tasks: dict[str, asyncio.Task] = {}

    def start_dev(key):
        if key not in specs:
            return
        existing = device_tasks.get(key)
        if existing and not existing.done():
            return
        find, notify, on_connect = specs[key]
        device_tasks[key] = asyncio.create_task(run_device(key, find, notify, on_connect))

    def stop_dev(key):
        task = device_tasks.pop(key, None)
        if task and not task.done():
            task.cancel()

    async def control_loop():
        while True:
            line = await asyncio.to_thread(sys.stdin.readline)
            if not line:
                break
            parts = line.strip().split()
            if not parts:
                continue
            cmd = parts[0].lower()
            if cmd == "stop":
                break
            if cmd == "connect" and len(parts) >= 2:
                start_dev(parts[1].lower())
            elif cmd == "disconnect" and len(parts) >= 2:
                stop_dev(parts[1].lower())

    feat_task = asyncio.create_task(features_loop(q, session_type=session_type, roll_seconds=roll_seconds, state=state))
    initial = enabled_devices if enabled_devices is not None else list(ALL_DEVICES)
    for k in initial:
        start_dev(k)

    try:
        if control:
            ctrl_task = asyncio.create_task(control_loop())
            if minutes:
                await asyncio.wait_for(ctrl_task, minutes * 60)
            else:
                await ctrl_task
        else:
            all_tasks = [feat_task, *device_tasks.values()]
            if minutes:
                await asyncio.wait_for(asyncio.gather(*all_tasks), minutes * 60)
            else:
                await asyncio.gather(*all_tasks)
    finally:
        pending = [feat_task, *device_tasks.values()]
        for task in pending:
            if not task.done():
                task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--minutes", type=float, default=0)
    parser.add_argument("--type", default="meditation",
                        choices=["sleep", "meditation", "focus", "stress", "workout"])
    parser.add_argument("--devices", default=",".join(ALL_DEVICES),
                        help="Comma-separated devices to connect: muse2,h303,yx110")
    parser.add_argument("--control", action="store_true",
                        help="Accept connect/disconnect/stop commands on stdin")
    parser.add_argument("--roll-minutes", type=float, default=0.0,
                        help="Auto-save session summary and roll over every N minutes (0 = disabled)")
    args = parser.parse_args()

    def stop(*_):  # pkill sends SIGTERM; turn it into Ctrl+C so the summary still gets written
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, stop)
    try:
        asyncio.run(main(args.minutes, args.type, parse_devices_arg(args.devices), args.control, args.roll_minutes))
    except (KeyboardInterrupt, TimeoutError):
        pass

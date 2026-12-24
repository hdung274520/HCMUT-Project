#!/usr/bin/env python3
"""All-in-One Raspberry Pi 4 Edge Server (SQLite API + Web Dashboard + Health Models + Voice Agent).

Serves 03_Code/03_web-app directly from the Pi 4 with zero AWS dependency by
reading ~/sensors/gateway/queue.db (or QUEUE_DB_PATH). Voice Agent (faster-whisper
tiny + Ollama qwen2.5:0.5b + Piper vi/en) is lazy-enabled when installed.

Usage:
    python3 pi_server.py
"""

from __future__ import annotations

import asyncio
import atexit
import base64
import gc
import json
import os
import re
import signal
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from collections import deque
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

try:
    from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import FileResponse, JSONResponse, Response
    from fastapi.staticfiles import StaticFiles
    _HAS_FASTAPI = True
except ImportError:
    FastAPI = HTTPException = Request = WebSocket = WebSocketDisconnect = Any  # type: ignore[misc,assignment]
    CORSMiddleware = FileResponse = JSONResponse = Response = StaticFiles = Any  # type: ignore[misc,assignment]
    _HAS_FASTAPI = False

from health_analyzer import chronos_available, compute_overall_score, generate_report

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
WEB_DIR = REPO_ROOT / "03_Code" / "03_web-app"
AUDIO_AGENT_DIR = REPO_ROOT / "03_Code" / "01_audio-agent"
DEFAULT_QUEUE_DB = REPO_ROOT / "04_Data" / "gateway" / "queue.db"
VN_TZ = timezone(timedelta(hours=7))
DEFAULT_AWS_API_URL = "https://odkhz8enzb.execute-api.ap-southeast-1.amazonaws.com/dev"
DEFAULT_AWS_AGENT_URL = "https://voice-agent.taila9efcf.ts.net"
DEFAULT_ALLOWED_ORIGINS = [
    "https://hdung274520.github.io",
    "https://dras.taila9efcf.ts.net",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
CORS_ORIGIN_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1|100\.\d+\.\d+\.\d+|"
    r"192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|[a-z0-9-]+\.tail[a-z0-9]+\.ts\.net)(:\d+)?$"
)
_CORS_ORIGIN_RE = re.compile(CORS_ORIGIN_REGEX)
VALID_DEVICES = ("muse2", "h303", "yx110")
VALID_SESSION_TYPES = ("sleep", "meditation", "focus", "stress", "workout")
DEFAULT_ROLL_MINUTES = 5.0
_DEV_LOG_RE = re.compile(r"\[(muse2|h303|yx110)\]\s+(.*)$", re.IGNORECASE)


class GatewayManager:
    """Manage a single gateway.py --control subprocess for live BLE device control."""

    def __init__(
        self,
        db_path: Path,
        gateway_dir: Path | None = None,
        gateway_python: str | None = None,
    ) -> None:
        self.db_path = Path(db_path)
        env_dir = os.environ.get("GATEWAY_DIR", "").strip()
        if gateway_dir is not None:
            self.gateway_dir = Path(gateway_dir)
        elif env_dir:
            self.gateway_dir = Path(env_dir)
        elif (self.db_path.parent / "gateway.py").exists():
            self.gateway_dir = self.db_path.parent
        else:
            self.gateway_dir = REPO_ROOT / "04_Data" / "gateway"

        env_py = os.environ.get("GATEWAY_PYTHON", "").strip()
        venv_py = self.gateway_dir / "venv" / "bin" / "python"
        if gateway_python is not None:
            self.gateway_python = str(gateway_python)
        elif env_py:
            self.gateway_python = env_py
        elif venv_py.exists():
            self.gateway_python = str(venv_py)
        else:
            self.gateway_python = sys.executable

        self._lock = threading.Lock()
        self._proc: subprocess.Popen[str] | None = None
        self._enabled: set[str] = set()
        self._states: dict[str, str] = {d: "idle" for d in VALID_DEVICES}
        self._last_event: dict[str, str] = {d: "" for d in VALID_DEVICES}
        self._logs: deque[str] = deque(maxlen=25)
        self._session_type = "meditation"
        self._started_at: float | None = None
        self._chunk_started_at: float | None = None
        self._roll_minutes: float = DEFAULT_ROLL_MINUTES
        self._saved_sessions_count: int = 0
        self._last_session_msg = ""

    def _is_running_unlocked(self) -> bool:
        return self._proc is not None and self._proc.poll() is None

    def _parse_line_unlocked(self, line: str) -> None:
        text = line.strip()
        if not text:
            return
        self._logs.append(text)
        if text.startswith("Session "):
            self._last_session_msg = text
            self._chunk_started_at = time.time()
            if " saved:" in text:
                self._saved_sessions_count += 1
            return
        m = _DEV_LOG_RE.search(text)
        if not m:
            return
        dev = m.group(1).lower()
        msg = m.group(2).strip()
        low = msg.lower()
        self._last_event[dev] = msg
        if "connected" in low and "disconnected" not in low:
            self._states[dev] = "connected"
        elif "error" in low:
            self._states[dev] = "error"
        elif "scanning" in low or "not found" in low:
            self._states[dev] = "scanning"
        elif "disconnected" in low:
            self._states[dev] = "scanning" if dev in self._enabled else "idle"

    def _reader_loop(self, proc: subprocess.Popen[str]) -> None:
        assert proc.stdout is not None
        try:
            for line in proc.stdout:
                with self._lock:
                    self._parse_line_unlocked(line)
        finally:
            try:
                proc.stdout.close()
            except OSError:
                pass
            with self._lock:
                if self._proc is proc:
                    self._proc = None
                    self._started_at = None
                    self._chunk_started_at = None
                    self._enabled.clear()
                    for dev in VALID_DEVICES:
                        if self._states[dev] != "error":
                            self._states[dev] = "idle"

    def _status_unlocked(self) -> dict[str, Any]:
        running = self._is_running_unlocked()
        elapsed = int(time.time() - self._started_at) if (running and self._started_at) else 0
        chunk_elapsed = int(time.time() - self._chunk_started_at) if (running and self._chunk_started_at) else 0
        return {
            "running": running,
            "gateway_available": (self.gateway_dir / "gateway.py").exists(),
            "session_type": self._session_type,
            "elapsed_seconds": elapsed,
            "chunk_elapsed_seconds": chunk_elapsed,
            "roll_minutes": self._roll_minutes,
            "saved_sessions_count": self._saved_sessions_count,
            "last_session_msg": self._last_session_msg,
            "devices": {
                d: {
                    "enabled": d in self._enabled if running else False,
                    "state": self._states[d] if running else "idle",
                    "last_event": self._last_event[d],
                }
                for d in VALID_DEVICES
            },
            "logs": list(self._logs),
        }

    def status(self) -> dict[str, Any]:
        with self._lock:
            return self._status_unlocked()

    def connect(
        self,
        devices: list[str],
        session_type: str = "meditation",
        roll_minutes: float = DEFAULT_ROLL_MINUTES,
    ) -> dict[str, Any]:
        ordered = list(dict.fromkeys(d.strip().lower() for d in devices if d and d.strip()))
        if not ordered or any(d not in VALID_DEVICES for d in ordered):
            raise ValueError(f"invalid devices (expected subset of {VALID_DEVICES})")
        if session_type not in VALID_SESSION_TYPES:
            raise ValueError(f"invalid session_type (expected one of {VALID_SESSION_TYPES})")
        roll = float(roll_minutes)
        if not (0.0 <= roll <= 120.0):
            raise ValueError("roll_minutes must be between 0 and 120")
        script = self.gateway_dir / "gateway.py"
        if not script.exists():
            raise FileNotFoundError(f"gateway.py not found at {script}")

        with self._lock:
            if not self._is_running_unlocked():
                self._session_type = session_type
                self._roll_minutes = roll
                self._saved_sessions_count = 0
                self._enabled = set(ordered)
                self._last_session_msg = ""
                for d in VALID_DEVICES:
                    self._states[d] = "scanning" if d in self._enabled else "idle"
                    self._last_event[d] = ""
                env = {**os.environ, "QUEUE_DB_PATH": str(self.db_path)}
                cmd = [
                    self.gateway_python,
                    "-u",
                    str(script),
                    "--type",
                    session_type,
                    "--devices",
                    ",".join(ordered),
                    "--control",
                ]
                if roll > 0:
                    cmd.extend(["--roll-minutes", str(roll)])
                proc = subprocess.Popen(
                    cmd,
                    cwd=str(self.gateway_dir),
                    env=env,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    bufsize=1,
                )
                self._proc = proc
                now_t = time.time()
                self._started_at = now_t
                self._chunk_started_at = now_t
                threading.Thread(target=self._reader_loop, args=(proc,), daemon=True).start()
            else:
                proc = self._proc
                assert proc is not None and proc.stdin is not None
                for d in ordered:
                    if d not in self._enabled:
                        self._enabled.add(d)
                        self._states[d] = "scanning"
                        try:
                            proc.stdin.write(f"connect {d}\n")
                            proc.stdin.flush()
                        except OSError:
                            pass
            return self._status_unlocked()

    def disconnect(self, devices: list[str] | None = None) -> dict[str, Any]:
        proc_to_stop: subprocess.Popen[str] | None = None
        with self._lock:
            if not self._is_running_unlocked():
                self._enabled.clear()
                for d in VALID_DEVICES:
                    self._states[d] = "idle"
                return self._status_unlocked()

            proc = self._proc
            assert proc is not None
            norm = [d.strip().lower() for d in (devices or []) if d and d.strip()]
            stop_all = not norm or "all" in norm
            if stop_all:
                self._enabled.clear()
                proc_to_stop = proc
            else:
                removed = [d for d in norm if d in VALID_DEVICES]
                for d in removed:
                    self._enabled.discard(d)
                    self._states[d] = "idle"
                if not self._enabled:
                    proc_to_stop = proc
                elif proc.stdin is not None:
                    for d in removed:
                        try:
                            proc.stdin.write(f"disconnect {d}\n")
                            proc.stdin.flush()
                        except OSError:
                            pass

            if proc_to_stop is None:
                return self._status_unlocked()

        # Stop subprocess outside self._lock so _reader_loop can drain final session summary.
        if proc_to_stop.stdin is not None:
            try:
                proc_to_stop.stdin.write("stop\n")
                proc_to_stop.stdin.flush()
            except OSError:
                pass
            finally:
                try:
                    proc_to_stop.stdin.close()
                except OSError:
                    pass
        try:
            proc_to_stop.wait(timeout=2.5)
        except subprocess.TimeoutExpired:
            try:
                proc_to_stop.terminate()
                proc_to_stop.wait(timeout=2.0)
            except subprocess.TimeoutExpired:
                proc_to_stop.kill()
                proc_to_stop.wait(timeout=1.0)
        # Allow reader thread to consume final stdout lines before returning status.
        deadline = time.time() + 0.5
        while time.time() < deadline:
            with self._lock:
                if self._proc is not proc_to_stop:
                    break
            time.sleep(0.02)
        with self._lock:
            if self._proc is proc_to_stop:
                self._proc = None
                self._started_at = None
                self._chunk_started_at = None
                self._enabled.clear()
            for d in VALID_DEVICES:
                self._states[d] = "idle"
            return self._status_unlocked()

    def stop(self) -> None:
        self.disconnect(None)


def _load_voice_mods() -> dict[str, Any]:
    """Import lean Pi 4 Voice Agent modules on demand."""
    _configure_pi_env()
    if str(AUDIO_AGENT_DIR) not in sys.path:
        sys.path.insert(0, str(AUDIO_AGENT_DIR))
    from src.config import CONFIG, resolve_whisper_model
    from src.llm import get_llm
    from src.stt import get_stt
    from src.tts import get_tts
    from src.vad import TurnDetector

    return {
        "CONFIG": CONFIG,
        "resolve_whisper_model": resolve_whisper_model,
        "get_llm": get_llm,
        "get_stt": get_stt,
        "get_tts": get_tts,
        "TurnDetector": TurnDetector,
    }


class VoiceController:
    """Toggle local Voice Agent (Whisper + Piper + Ollama) on/off to free Pi 4 RAM."""

    def __init__(
        self,
        initial_enabled: bool,
        ollama_host: str,
        ollama_model: str,
        loader=None,
    ) -> None:
        self._lock = threading.Lock()
        self.enabled = bool(initial_enabled)
        self.ollama_host = ollama_host.rstrip("/")
        self.ollama_model = ollama_model
        self._loader = loader or _load_voice_mods
        self.mods: dict[str, Any] = {}
        self.last_error = ""
        if self.enabled:
            self._ensure_loaded_unlocked()

    def _ensure_loaded_unlocked(self) -> bool:
        if self.mods:
            self.last_error = ""
            return True
        try:
            self.mods = self._loader()
            self.last_error = ""
            return bool(self.mods)
        except Exception as exc:
            self.mods = {}
            self.last_error = str(exc)
            print(f"[pi_server] Voice Agent disabled (missing deps: {exc})", flush=True)
            return False

    def status(self) -> dict[str, Any]:
        with self._lock:
            return {
                "voice_enabled": self.enabled,
                "voice_ready": bool(self.enabled and self.mods),
                "voice_error": self.last_error,
            }

    def set_enabled(self, enabled: bool) -> dict[str, Any]:
        with self._lock:
            if enabled:
                if not self._ensure_loaded_unlocked():
                    raise RuntimeError(self.last_error or "voice dependencies missing")
                self.enabled = True
                return {
                    "voice_enabled": True,
                    "voice_ready": bool(self.mods),
                    "voice_error": self.last_error,
                }
            self.enabled = False
            for mod_name, cache_attr in (("src.stt", "_WHISPER_CACHE"), ("src.tts", "_PIPER_CACHE")):
                mod = sys.modules.get(mod_name)
                cache = getattr(mod, cache_attr, None) if mod else None
                if isinstance(cache, dict):
                    cache.clear()
            gc.collect()
        # Best-effort unload of Ollama weights from RAM when Voice Agent is turned off.
        try:
            req = urllib.request.Request(
                f"{self.ollama_host}/api/generate",
                data=json.dumps({"model": self.ollama_model, "keep_alive": 0}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=2.0):
                pass
        except Exception:
            pass
        return self.status()


def build_dynamic_config_js(
    aws_api_url: str | None = None,
    aws_agent_url: str | None = None,
) -> str:
    """Return /config.js exposing both public AWS URLs and same-origin Pi 4 mode."""
    api_url = (
        aws_api_url
        if aws_api_url is not None
        else os.environ.get("AWS_API_URL", DEFAULT_AWS_API_URL)
    ).strip()
    agent_url = (
        aws_agent_url
        if aws_agent_url is not None
        else os.environ.get("AWS_AGENT_URL", DEFAULT_AWS_AGENT_URL)
    ).strip()
    return (
        f"const API_URL = {json.dumps(api_url)};\n"
        f"const AGENT_URL = {json.dumps(agent_url)};\n"
        "const PI_EDGE_URL = '';\n"
        "const EDGE_MODE = 'pi4';\n"
    )


def validate_limit(raw: str | None, default: int = 20, maximum: int = 500) -> int:
    """Parse a positive integer limit query parameter or raise ValueError."""
    if raw is None or raw == "":
        return default
    val = int(raw)
    if val <= 0:
        raise ValueError("limit must be a positive integer")
    return min(val, maximum)


def parse_ws_text_frame(raw: str) -> tuple[str, str]:
    """Parse a WebSocket text frame into ('reset'|'text'|'ignore', payload)."""
    s = (raw or "").strip()
    if not s:
        return ("ignore", "")
    if s == "reset":
        return ("reset", "")
    if s.startswith("{"):
        try:
            obj = json.loads(s)
        except ValueError:
            obj = None
        if isinstance(obj, dict):
            kind = obj.get("type")
            if kind == "reset":
                return ("reset", "")
            if kind == "text":
                msg = str(obj.get("text") or "").strip()[:1000]
                return ("text", msg) if msg else ("ignore", "")
            return ("ignore", "")
    return ("text", s[:1000])


def origin_allowed(origin: str | None, host: str | None, extra_origins: list[str] | None = None) -> bool:
    """Allow same-origin requests, Tailscale Serve / LAN origins, and explicitly listed origins."""
    if not origin:
        return False
    if extra_origins and origin in extra_origins:
        return True
    if _CORS_ORIGIN_RE.match(origin):
        return True
    if not host:
        return False
    parsed = urlparse(origin)
    if parsed.scheme not in ("http", "https"):
        return False
    return parsed.netloc.lower() == host.lower()


def _connect(db_path: Path) -> sqlite3.Connection | None:
    if not db_path.exists():
        return None
    con = sqlite3.connect(str(db_path), timeout=5.0)
    try:
        exists = con.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='queue'"
        ).fetchone()
        if not exists:
            con.close()
            return None
        return con
    except sqlite3.Error:
        con.close()
        return None


def _row_to_measurement(key: str, ts: str, payload_str: str) -> dict[str, Any] | None:
    try:
        p = json.loads(payload_str)
    except ValueError:
        return None
    spo2 = p.get("spo2_pct")
    pulse = p.get("pulse_bpm")
    if spo2 is None or pulse is None:
        return None
    return {
        "measurement_id": key,
        "user_id": "local",
        "timestamp": ts,
        "type": "spo2",
        "source_device": p.get("source") or "yuwell_yx110",
        "spo2_pct": spo2,
        "pulse_bpm": pulse,
    }


def _parse_iso_utc(ts_iso: str) -> datetime | None:
    if not ts_iso:
        return None
    try:
        dt = datetime.fromisoformat(str(ts_iso).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _synthesize_spot_sessions(
    spots: list[dict[str, Any]],
    real_sessions: list[dict[str, Any]],
    gap_seconds: int = 120,
) -> list[dict[str, Any]]:
    """Fold orphan YX110 spot bursts (not inside any saved session) into session dicts."""
    intervals: list[tuple[datetime, datetime]] = []
    for s in real_sessions:
        m = s.get("metadata") or {}
        st = _parse_iso_utc(str(m.get("timestamp_start", "")))
        en = _parse_iso_utc(str(m.get("timestamp_end", "")))
        if st and en:
            intervals.append((st - timedelta(seconds=1), en + timedelta(seconds=1)))

    dated = []
    for sp in spots:
        dt = _parse_iso_utc(str(sp.get("timestamp", "")))
        if dt is None:
            continue
        if any(lo <= dt <= hi for lo, hi in intervals):
            continue
        dated.append((dt, sp))
    dated.sort(key=lambda x: x[0])

    groups: list[list[tuple[datetime, dict[str, Any]]]] = []
    for dt, sp in dated:
        if not groups or (dt - groups[-1][-1][0]).total_seconds() > gap_seconds:
            groups.append([(dt, sp)])
        else:
            groups[-1].append((dt, sp))

    out: list[dict[str, Any]] = []
    for grp in groups:
        start_dt = grp[0][0]
        end_dt = grp[-1][0]
        pulses = [float(x[1]["pulse_bpm"]) for x in grp if x[1].get("pulse_bpm")]
        spo2s = [float(x[1]["spo2_pct"]) for x in grp if x[1].get("spo2_pct")]
        if not pulses and not spo2s:
            continue
        out.append({
            "metadata": {
                "session_id": start_dt.astimezone(VN_TZ).strftime("%Y%m%d_%H%M%S"),
                "session_type": "meditation",
                "devices": ["yuwell_yx110"],
                "timestamp_start": start_dt.isoformat(timespec="seconds"),
                "timestamp_end": end_dt.isoformat(timespec="seconds"),
                "duration_seconds": max(1, int((end_dt - start_dt).total_seconds())),
                "user_context": {},
            },
            "summary_insights": {
                "overall_score": 0,
                "average_vitals": {
                    "heart_rate_bpm": round(sum(pulses) / len(pulses), 1) if pulses else 0,
                    "hrv_ms": 0,
                    "heart_rate_source": "yuwell_yx110",
                    **({"spo2_pct": round(sum(spo2s) / len(spo2s), 1)} if spo2s else {}),
                },
                "average_eeg": {"alpha": 0, "beta": 0, "theta": 0, "delta": 0},
                "ai_summary_bullets": [],
            },
            "cognitive_states": {"state_distribution": {}, "state_blocks": []},
        })
    return out


def read_sessions(db_path: Path, limit: int = 20) -> list[dict[str, Any]]:
    """Read newest sessions from queue.db (folding orphan YX110 bursts) and fill missing overall_score."""
    path = Path(db_path)
    con = _connect(path)
    if con is None:
        return []
    try:
        rows = con.execute(
            "SELECT payload FROM queue WHERE kind = 'session' ORDER BY ts DESC LIMIT 500"
        ).fetchall()
    finally:
        con.close()

    real: list[dict[str, Any]] = []
    for (payload_str,) in rows:
        try:
            real.append(json.loads(payload_str))
        except ValueError:
            continue

    merged = real + _synthesize_spot_sessions(read_measurements(path, limit=5000), real)
    for sess in merged:
        si = sess.setdefault("summary_insights", {})
        if not si.get("overall_score"):
            si["overall_score"] = compute_overall_score(sess)["score_vitals"]
    merged.sort(key=lambda s: str((s.get("metadata") or {}).get("timestamp_start", "")), reverse=True)
    return merged[:limit]


def read_measurements(db_path: Path, limit: int = 60) -> list[dict[str, Any]]:
    """Read newest YX110 spot measurements from queue.db in spot_measurement_schema shape."""
    con = _connect(Path(db_path))
    if con is None:
        return []
    try:
        rows = con.execute(
            "SELECT key, ts, payload FROM queue WHERE kind = 'spot' ORDER BY ts DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        con.close()

    out = []
    for key, ts, payload_str in rows:
        rec = _row_to_measurement(key, ts, payload_str)
        if rec is not None:
            out.append(rec)
    return out


def _to_vn_date(ts_iso: str) -> date | None:
    try:
        dt = datetime.fromisoformat(str(ts_iso).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(VN_TZ).date()
    except ValueError:
        return None


def compute_daily_vitals(db_path: Path, day_str: str | None = None) -> dict[str, Any] | None:
    """Fold queue.db rows into a DailyVitals record using Vietnam (UTC+7) day boundaries."""
    target_day = date.fromisoformat(day_str) if day_str else None
    sessions = read_sessions(db_path, limit=500)
    spots = read_measurements(db_path, limit=5000)

    if target_day is None:
        dates = [
            d for d in (
                *(_to_vn_date(s.get("metadata", {}).get("timestamp_start", "")) for s in sessions),
                *(_to_vn_date(m.get("timestamp", "")) for m in spots),
            )
            if d is not None
        ]
        if not dates:
            return None
        target_day = max(dates)

    day_sessions = [
        s for s in sessions
        if _to_vn_date(s.get("metadata", {}).get("timestamp_start", "")) == target_day
    ]
    day_spots = [
        m for m in spots
        if _to_vn_date(m.get("timestamp", "")) == target_day and m.get("type") == "spo2"
    ]

    heart = [
        (s["metadata"]["timestamp_start"], s["summary_insights"]["average_vitals"])
        for s in day_sessions
        if s.get("summary_insights", {}).get("average_vitals", {}).get("heart_rate_bpm")
    ]
    if not heart and not day_spots:
        return None

    summary: dict[str, Any] = {}
    h303 = [v["heart_rate_bpm"] for _, v in heart if v.get("heart_rate_source") == "magene_h303"]
    if h303:
        summary["resting_heart_rate_bpm"] = int(round(min(h303)))
    if day_spots:
        summary["average_blood_oxygen_pct"] = round(
            sum(float(m["spo2_pct"]) for m in day_spots) / len(day_spots), 1
        )

    record: dict[str, Any] = {
        "metadata": {
            "user_id": "local",
            "date": target_day.isoformat(),
            "computed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        },
        "daily_summary": summary,
    }
    if heart:
        record["heart_rate_log"] = [
            {
                "timestamp": ts,
                "bpm": int(round(float(v["heart_rate_bpm"]))),
                "source_device": v.get("heart_rate_source", "magene_h303"),
            }
            for ts, v in sorted(heart, key=lambda x: x[0])
        ]
    if day_spots:
        last_per_min = {
            m["timestamp"][:16]: m for m in sorted(day_spots, key=lambda x: x["timestamp"])
        }
        record["blood_oxygen_log"] = [
            {
                "timestamp": m["timestamp"],
                "spo2_pct": m["spo2_pct"],
                "pulse_bpm": int(round(float(m["pulse_bpm"]))),
                "source_device": m["source_device"],
            }
            for m in last_per_min.values()
        ]
    return record


def compute_latest_vitals(db_path: Path) -> dict[str, Any]:
    """Return newest valid heart rate (HR > 0) and SpO2 reading with source and time."""
    recent_sessions = read_sessions(db_path, limit=10)
    recent_spots = read_measurements(db_path, limit=5)

    heart = next(
        (
            s for s in recent_sessions
            if s.get("summary_insights", {}).get("average_vitals", {}).get("heart_rate_bpm")
        ),
        None,
    )
    spot = recent_spots[0] if recent_spots else None
    hr_out = heart and {
        "bpm": int(round(float(heart["summary_insights"]["average_vitals"]["heart_rate_bpm"]))),
        "source_device": heart["summary_insights"]["average_vitals"].get("heart_rate_source", "magene_h303"),
        "timestamp": heart["metadata"]["timestamp_end"],
    }
    if hr_out is None and spot and spot.get("pulse_bpm"):
        hr_out = {
            "bpm": int(round(float(spot["pulse_bpm"]))),
            "source_device": spot["source_device"],
            "timestamp": spot["timestamp"],
        }
    return {
        "heart_rate": hr_out,
        "spo2": spot and {
            "spo2_pct": spot["spo2_pct"],
            "pulse_bpm": spot["pulse_bpm"],
            "source_device": spot["source_device"],
            "timestamp": spot["timestamp"],
        },
    }


def _configure_pi_env() -> None:
    """Set lean Pi 4 defaults before importing 03_Code/01_audio-agent/src."""
    os.environ.setdefault("MODE", "local")
    os.environ.setdefault("STT_PROVIDER", "faster_whisper")
    os.environ.setdefault("LLM_PROVIDER", "ollama")
    os.environ.setdefault("TTS_PROVIDER", "piper")
    os.environ.setdefault("WHISPER_MODEL", "tiny")
    os.environ.setdefault("WHISPER_MODEL_VI", "tiny")
    os.environ.setdefault("WHISPER_BEAM_SIZE", "1")
    os.environ.setdefault("OLLAMA_MODEL", "qwen2.5:0.5b")
    os.environ.setdefault("OMP_NUM_THREADS", "3")
    os.environ.setdefault("WHISPER_VAD_FILTER", "0")
    os.environ.setdefault("WHISPER_SINGLE_TEMP", "1")
    os.environ.setdefault("OLLAMA_NUM_PREDICT", "96")
    os.environ.setdefault("OLLAMA_NUM_CTX", "1024")


def create_app(db_path: Path | None = None, enable_voice: bool | None = None):
    """Build the FastAPI app serving local SQLite API, analytics, dashboard, and optional Voice Agent."""
    if not _HAS_FASTAPI:
        raise RuntimeError("fastapi is not installed")

    resolved_db = Path(db_path or os.environ.get("QUEUE_DB_PATH") or DEFAULT_QUEUE_DB)
    gateway_mgr = GatewayManager(resolved_db)
    atexit.register(gateway_mgr.stop)
    ollama_host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").strip()
    ollama_model = os.environ.get("OLLAMA_MODEL", "qwen2.5:0.5b").strip()
    env_origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    allowed_origins = list(dict.fromkeys(DEFAULT_ALLOWED_ORIGINS + env_origins))

    want_voice = (
        enable_voice
        if enable_voice is not None
        else os.environ.get("ENABLE_VOICE", "1").strip() != "0"
    )
    voice_ctrl = VoiceController(want_voice, ollama_host, ollama_model)
    active_ws: set[WebSocket] = set()

    app = FastAPI(title="Health Hub — Raspberry Pi 4 All-in-One Edge")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_origin_regex=CORS_ORIGIN_REGEX,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.get("/config.js")
    def dynamic_config() -> Response:
        return Response(
            build_dynamic_config_js(),
            media_type="application/javascript",
            headers={"Cache-Control": "no-cache"},
        )

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(WEB_DIR / "index.html", headers={"Cache-Control": "no-cache"})

    @app.get("/sessions")
    def get_sessions(limit: str | None = "20") -> list[dict[str, Any]]:
        try:
            lim = validate_limit(limit, default=20, maximum=200)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        return read_sessions(resolved_db, limit=lim)

    @app.get("/measurements")
    def get_measurements(limit: str | None = "60") -> list[dict[str, Any]]:
        try:
            lim = validate_limit(limit, default=60, maximum=2000)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        return read_measurements(resolved_db, limit=lim)

    @app.get("/vitals/daily")
    def get_daily(request: Request) -> dict[str, Any]:
        day_str = request.query_params.get("date")
        if day_str:
            try:
                date.fromisoformat(day_str)
            except ValueError:
                raise HTTPException(status_code=400, detail="invalid date (expected YYYY-MM-DD)")
        rec = compute_daily_vitals(resolved_db, day_str=day_str)
        if rec is None:
            raise HTTPException(status_code=404, detail="no daily vitals")
        return rec

    @app.get("/vitals/latest")
    def get_latest() -> dict[str, Any]:
        return compute_latest_vitals(resolved_db)

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        vs = voice_ctrl.status()
        return {
            "mode": "pi4-edge",
            "queue_db": str(resolved_db),
            "queue_exists": resolved_db.exists(),
            "sessions": len(read_sessions(resolved_db, limit=200)),
            "measurements": len(read_measurements(resolved_db, limit=2000)),
            "voice_enabled": vs["voice_enabled"],
            "voice_ready": vs["voice_ready"],
            "ollama_host": ollama_host,
            "ollama_model": ollama_model,
            "chronos_available": chronos_available(),
            "gateway_running": gateway_mgr.status()["running"],
        }

    @app.post("/api/voice/toggle")
    async def toggle_voice(request: Request) -> dict[str, Any]:
        _check_origin_if_present(request)
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="invalid JSON body")
        enabled = body.get("enabled")
        if not isinstance(enabled, bool):
            raise HTTPException(status_code=400, detail="expected boolean 'enabled'")
        try:
            st = await asyncio.to_thread(voice_ctrl.set_enabled, enabled)
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        if not enabled:
            for ws_conn in list(active_ws):
                try:
                    await ws_conn.close(code=1012)
                except Exception:
                    pass
        return st

    @app.post("/api/system/restart")
    async def restart_server(request: Request) -> dict[str, Any]:
        _check_origin_if_present(request)
        await asyncio.to_thread(gateway_mgr.stop)
        timer = threading.Timer(0.35, lambda: os.kill(os.getpid(), signal.SIGTERM))
        timer.daemon = True
        timer.start()
        return {"status": "restarting"}

    def _check_origin_if_present(request: Request) -> None:
        origin = request.headers.get("origin")
        host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        if origin and not origin_allowed(origin, host, allowed_origins):
            raise HTTPException(status_code=403, detail="origin not allowed")

    @app.get("/api/devices")
    def get_devices() -> dict[str, Any]:
        return gateway_mgr.status()

    @app.post("/api/devices/connect")
    async def connect_devices(request: Request) -> dict[str, Any]:
        _check_origin_if_present(request)
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="invalid JSON body")
        raw_devs = body.get("devices")
        if raw_devs is None and body.get("device"):
            raw_devs = [body["device"]]
        if not isinstance(raw_devs, list):
            raise HTTPException(status_code=400, detail="expected device or devices list")
        session_type = str(body.get("session_type") or "meditation")
        try:
            roll_minutes = float(body["roll_minutes"]) if body.get("roll_minutes") is not None else DEFAULT_ROLL_MINUTES
            return await asyncio.to_thread(gateway_mgr.connect, raw_devs, session_type, roll_minutes)
        except (ValueError, TypeError) as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        except FileNotFoundError as exc:
            raise HTTPException(status_code=503, detail=str(exc))

    @app.post("/api/devices/disconnect")
    async def disconnect_devices(request: Request) -> dict[str, Any]:
        _check_origin_if_present(request)
        raw_devs = None
        raw_body = await request.body()
        if raw_body:
            try:
                body = json.loads(raw_body)
            except Exception:
                raise HTTPException(status_code=400, detail="invalid JSON body")
            if body.get("devices") is not None:
                if not isinstance(body["devices"], list):
                    raise HTTPException(status_code=400, detail="expected devices list")
                raw_devs = body["devices"]
            elif body.get("device"):
                raw_devs = [body["device"]]
        return await asyncio.to_thread(gateway_mgr.disconnect, raw_devs)

    @app.get("/api/analysis")
    async def get_analysis(lang: str = "vi", llm: int = 0, chronos: int = 0) -> dict[str, Any]:
        sessions = read_sessions(resolved_db, limit=50)
        measurements = read_measurements(resolved_db, limit=600)
        enable_chronos = bool(chronos) or os.environ.get("ENABLE_CHRONOS", "0").strip() == "1"
        return await asyncio.to_thread(
            generate_report,
            sessions,
            measurements,
            lang="en" if lang == "en" else "vi",
            enable_chronos=enable_chronos,
            use_llm=bool(llm),
            ollama_host=ollama_host,
            ollama_model=ollama_model,
        )

    @app.post("/api/analysis")
    async def post_analysis(request: Request) -> dict[str, Any]:
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="invalid JSON body")
        sessions = body.get("sessions") or []
        measurements = body.get("measurements") or []
        lang = "en" if body.get("lang") == "en" else "vi"
        return await asyncio.to_thread(
            generate_report,
            sessions,
            measurements,
            lang=lang,
            enable_chronos=bool(body.get("chronos")),
            use_llm=bool(body.get("llm")),
            ollama_host=ollama_host,
            ollama_model=ollama_model,
        )

    @app.get("/api/config")
    def voice_config():
        vs = voice_ctrl.status()
        if not vs["voice_ready"]:
            return JSONResponse(status_code=503, content={"error": "voice agent not ready on Pi 4"})
        cfg = voice_ctrl.mods["CONFIG"]
        return {
            "mode": cfg.mode,
            "language": cfg.language,
            "languages": ["en", "vi"],
            "stt": cfg.stt_provider,
            "stt_model": cfg.whisper_model if cfg.stt_provider == "faster_whisper" else None,
            "stt_model_vi": cfg.whisper_model_vi if cfg.stt_provider == "faster_whisper" else None,
            "llm": cfg.llm_provider,
            "llm_model": cfg.ollama_model if cfg.llm_provider == "ollama" else cfg.gemini_model,
            "tts": cfg.tts_provider,
        }

    def _synth(text: str, tts) -> dict[str, str]:
        with tempfile.TemporaryDirectory() as tmp:
            out = tts.speak_to_file(text, Path(tmp) / "reply.wav")
            data = out.read_bytes()
            mime = "audio/mpeg" if out.suffix == ".mp3" else "audio/wav"
        return {"data": base64.b64encode(data).decode(), "mime": mime}

    @app.websocket("/ws")
    async def ws_endpoint(
        ws: WebSocket,
        system_instruction: str | None = None,
        lang: str | None = None,
        stt_model: str | None = None,
    ) -> None:
        if not (voice_ctrl.enabled and voice_ctrl.mods):
            await ws.close(code=1013)
            return
        voice_mods = voice_ctrl.mods
        ws_host = ws.headers.get("x-forwarded-host") or ws.headers.get("host")
        if not origin_allowed(ws.headers.get("origin"), ws_host, allowed_origins):
            await ws.close(code=1008)
            return
        await ws.accept()
        active_ws.add(ws)

        cfg = voice_mods["CONFIG"]
        sel_lang = lang if lang in ("en", "vi") else cfg.language
        task: asyncio.Task | None = None
        try:
            await ws.send_json({"type": "state", "value": "loading"})
            # Lazy-load STT/TTS on first voice turn so text-only chat connects immediately.
            stt = None
            tts = None
            llm = voice_mods["get_llm"](system_instruction, sel_lang)
            vad = voice_mods["TurnDetector"](
                aggressiveness=2,
                start_frames=5,
                end_silence_ms=650,
                min_rms=0.012,
            )
            model_name = stt_model or voice_mods["resolve_whisper_model"](sel_lang)

            await ws.send_json({"type": "ready", "stt_model": model_name})
            await ws.send_json({"type": "state", "value": "listening"})

            async def reply_turn(
                user_text: str, *, speak: bool, utt_s: float = 0.0, stt_s: float = 0.0
            ) -> None:
                nonlocal tts
                await ws.send_json({"type": "user", "text": user_text})
                t1 = time.perf_counter()
                try:
                    bot_text = (await asyncio.to_thread(llm.reply, user_text)).strip()
                except Exception:
                    bot_text = (
                        "Xin lỗi, Ollama đang bận hoặc chưa khởi động."
                        if sel_lang == "vi"
                        else "Sorry, Ollama is busy or not running."
                    )
                llm_s = time.perf_counter() - t1
                await ws.send_json({"type": "bot", "text": bot_text})
                tts_s = 0.0
                if speak and bot_text.strip(" .!?,"):
                    await ws.send_json({"type": "state", "value": "speaking"})
                    t2 = time.perf_counter()
                    if tts is None:
                        tts = await asyncio.to_thread(voice_mods["get_tts"], sel_lang)
                    audio_msg = await asyncio.to_thread(_synth, bot_text, tts)
                    tts_s = time.perf_counter() - t2
                    await ws.send_json({"type": "audio", **audio_msg})
                tag = (
                    f"[pi_voice] utt={utt_s:.2f}s stt={stt_s:.2f}s"
                    if utt_s > 0
                    else "[pi_text]"
                )
                print(
                    f"{tag} ({user_text!r}) llm={llm_s:.2f}s tts={tts_s:.2f}s",
                    flush=True,
                )
                await ws.send_json({
                    "type": "timing",
                    "stt_s": round(stt_s, 3),
                    "llm_s": round(llm_s, 3),
                    "tts_s": round(tts_s, 3),
                })

            async def handle_audio(audio) -> None:
                nonlocal stt
                utt_s = len(audio) / 16000.0
                try:
                    await ws.send_json({"type": "state", "value": "thinking"})
                    t0 = time.perf_counter()
                    if stt is None:
                        stt = await asyncio.to_thread(voice_mods["get_stt"], sel_lang, stt_model)
                    user_text = (await asyncio.to_thread(stt.transcribe, audio)).strip()
                    stt_s = time.perf_counter() - t0
                    if not user_text:
                        print(f"[pi_voice] utt={utt_s:.2f}s stt={stt_s:.2f}s -> empty", flush=True)
                        await ws.send_json({"type": "no_speech"})
                        return
                    await reply_turn(user_text, speak=True, utt_s=utt_s, stt_s=stt_s)
                except Exception as exc:
                    print(f"[pi_voice] error: {exc}", flush=True)
                    try:
                        await ws.send_json({"type": "error", "text": str(exc)})
                    except Exception:
                        pass
                finally:
                    try:
                        await ws.send_json({"type": "state", "value": "listening"})
                    except Exception:
                        pass

            async def handle_text(user_text: str) -> None:
                try:
                    await ws.send_json({"type": "state", "value": "thinking"})
                    await reply_turn(user_text, speak=True)
                except Exception as exc:
                    print(f"[pi_text] error: {exc}", flush=True)
                    try:
                        await ws.send_json({"type": "error", "text": str(exc)})
                    except Exception:
                        pass
                finally:
                    try:
                        await ws.send_json({"type": "state", "value": "listening"})
                    except Exception:
                        pass

            while True:
                event = await ws.receive()
                if event["type"] == "websocket.disconnect":
                    break
                if (data := event.get("bytes")) is not None:
                    for ev in vad.process(data):
                        if isinstance(ev, tuple) and ev[0] == "utterance":
                            if task and not task.done():
                                continue
                            task = asyncio.create_task(handle_audio(ev[1]))
                elif (raw_text := event.get("text")) is not None:
                    kind, payload = parse_ws_text_frame(raw_text)
                    if kind == "reset":
                        llm = voice_mods["get_llm"](system_instruction, sel_lang)
                        await ws.send_json({"type": "state", "value": "listening"})
                    elif kind == "text" and payload:
                        if task and not task.done():
                            continue
                        task = asyncio.create_task(handle_text(payload))
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            try:
                await ws.send_json({"type": "error", "text": str(exc)})
            except Exception:
                pass
        finally:
            active_ws.discard(ws)
            if task and not task.done():
                task.cancel()

    # Must stay last so /config.js, /sessions, /api/* and /ws match first.
    app.mount("/", StaticFiles(directory=str(WEB_DIR)), name="static")
    return app


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(create_app(), host="0.0.0.0", port=port)

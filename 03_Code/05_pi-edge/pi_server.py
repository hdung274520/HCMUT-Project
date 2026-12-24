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
import base64
import json
import os
import sqlite3
import sys
import tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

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
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
CORS_ORIGIN_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1|100\.\d+\.\d+\.\d+|"
    r"192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|[a-z0-9-]+\.tail[a-z0-9]+\.ts\.net)(:\d+)?$"
)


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


def origin_allowed(origin: str | None, host: str | None, extra_origins: list[str] | None = None) -> bool:
    """Allow same-origin requests (LAN / Tailscale Serve) and explicitly listed origins."""
    if not origin:
        return False
    if extra_origins and origin in extra_origins:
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


def read_sessions(db_path: Path, limit: int = 20) -> list[dict[str, Any]]:
    """Read newest sessions from queue.db and fill missing overall_score in memory."""
    con = _connect(Path(db_path))
    if con is None:
        return []
    try:
        rows = con.execute(
            "SELECT payload FROM queue WHERE kind = 'session' ORDER BY ts DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        con.close()

    out = []
    for (payload_str,) in rows:
        try:
            sess = json.loads(payload_str)
        except ValueError:
            continue
        si = sess.setdefault("summary_insights", {})
        if not si.get("overall_score"):
            sc = compute_overall_score(sess)
            si["overall_score"] = sc["score_vitals"]
        out.append(sess)
    return out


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
    return {
        "heart_rate": heart and {
            "bpm": int(round(float(heart["summary_insights"]["average_vitals"]["heart_rate_bpm"]))),
            "source_device": heart["summary_insights"]["average_vitals"].get("heart_rate_source", "magene_h303"),
            "timestamp": heart["metadata"]["timestamp_end"],
        },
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


def create_app(db_path: Path | None = None, enable_voice: bool | None = None):
    """Build the FastAPI app serving local SQLite API, analytics, dashboard, and optional Voice Agent."""
    from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import FileResponse, JSONResponse, Response
    from fastapi.staticfiles import StaticFiles

    resolved_db = Path(db_path or os.environ.get("QUEUE_DB_PATH") or DEFAULT_QUEUE_DB)
    ollama_host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").strip()
    ollama_model = os.environ.get("OLLAMA_MODEL", "qwen2.5:0.5b").strip()
    env_origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    allowed_origins = list(dict.fromkeys(DEFAULT_ALLOWED_ORIGINS + env_origins))

    want_voice = (
        enable_voice
        if enable_voice is not None
        else os.environ.get("ENABLE_VOICE", "1").strip() != "0"
    )
    voice_mods: dict[str, Any] = {}
    if want_voice:
        _configure_pi_env()
        if str(AUDIO_AGENT_DIR) not in sys.path:
            sys.path.insert(0, str(AUDIO_AGENT_DIR))
        try:
            from src.config import CONFIG, resolve_whisper_model
            from src.llm import get_llm
            from src.stt import get_stt
            from src.tts import get_tts
            from src.vad import TurnDetector

            voice_mods = {
                "CONFIG": CONFIG,
                "resolve_whisper_model": resolve_whisper_model,
                "get_llm": get_llm,
                "get_stt": get_stt,
                "get_tts": get_tts,
                "TurnDetector": TurnDetector,
            }
        except Exception as exc:
            print(f"[pi_server] Voice Agent disabled (missing deps: {exc})", flush=True)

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
    def get_daily(date_param: str | None = None, request: Request = None) -> dict[str, Any]:
        day_str = date_param or (request.query_params.get("date") if request else None)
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
        return {
            "mode": "pi4-edge",
            "queue_db": str(resolved_db),
            "queue_exists": resolved_db.exists(),
            "sessions": len(read_sessions(resolved_db, limit=200)),
            "measurements": len(read_measurements(resolved_db, limit=2000)),
            "voice_enabled": want_voice,
            "voice_ready": bool(voice_mods),
            "ollama_host": ollama_host,
            "ollama_model": ollama_model,
            "chronos_available": chronos_available(),
        }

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
        if not voice_mods:
            return JSONResponse(status_code=503, content={"error": "voice agent not ready on Pi 4"})
        cfg = voice_mods["CONFIG"]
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
        if not voice_mods:
            await ws.close(code=1013)
            return
        if not origin_allowed(ws.headers.get("origin"), ws.headers.get("host"), allowed_origins):
            await ws.close(code=1008)
            return
        await ws.accept()

        cfg = voice_mods["CONFIG"]
        sel_lang = lang if lang in ("en", "vi") else cfg.language
        task: asyncio.Task | None = None
        try:
            await ws.send_json({"type": "state", "value": "loading"})
            stt = await asyncio.to_thread(voice_mods["get_stt"], sel_lang, stt_model)
            tts = await asyncio.to_thread(voice_mods["get_tts"], sel_lang)
            llm = voice_mods["get_llm"](system_instruction, sel_lang)
            vad = voice_mods["TurnDetector"]()
            model_name = getattr(stt, "model_name", stt_model or voice_mods["resolve_whisper_model"](sel_lang))

            await ws.send_json({"type": "ready", "stt_model": model_name})
            await ws.send_json({"type": "state", "value": "listening"})

            async def handle(audio) -> None:
                try:
                    await ws.send_json({"type": "state", "value": "thinking"})
                    user_text = (await asyncio.to_thread(stt.transcribe, audio)).strip()
                    if not user_text:
                        return
                    await ws.send_json({"type": "user", "text": user_text})
                    try:
                        bot_text = (await asyncio.to_thread(llm.reply, user_text)).strip()
                    except Exception:
                        bot_text = (
                            "Xin lỗi, Ollama đang bận hoặc chưa khởi động."
                            if sel_lang == "vi"
                            else "Sorry, Ollama is busy or not running."
                        )
                    await ws.send_json({"type": "bot", "text": bot_text})
                    await ws.send_json({"type": "state", "value": "speaking"})
                    if bot_text.strip(" .!?,"):
                        audio_msg = await asyncio.to_thread(_synth, bot_text, tts)
                        await ws.send_json({"type": "audio", **audio_msg})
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
                            task = asyncio.create_task(handle(ev[1]))
                elif event.get("text") == "reset":
                    llm = voice_mods["get_llm"](system_instruction, sel_lang)
                    await ws.send_json({"type": "state", "value": "listening"})
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            try:
                await ws.send_json({"type": "error", "text": str(exc)})
            except Exception:
                pass
        finally:
            if task and not task.done():
                task.cancel()

    # Must stay last so /config.js, /sessions, /api/* and /ws match first.
    app.mount("/", StaticFiles(directory=str(WEB_DIR)), name="static")
    return app


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(create_app(), host="0.0.0.0", port=port)

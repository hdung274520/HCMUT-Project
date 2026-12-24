"""Lightweight physiological health analytics for Raspberry Pi 4 (4 GB RAM).

Tier 1 (default, pure Python, zero PyTorch):
  - Clinical-Thresholds + causal jump-guard anomaly detection (H303 + YX110)
  - Session overall_score (Week 48 T2 Option 1 Vitals-only & Option 2 Multisensor)
  - Deterministic bilingual report bullets (zero hallucination)

Tier 2 (optional, lazy-loaded when enable_chronos=True and torch+chronos installed):
  - Amazon Chronos-Bolt-Tiny 1-step quantile forecast residual unioned with Tier 1
  - Local Ollama commentary (qwen2.5:0.5b) over strictly verified facts JSON
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Any

VN_TZ = timezone(timedelta(hours=7))
_CHRONOS_PIPE = None


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def to_vn_str(ts_iso: str) -> str:
    if not ts_iso:
        return ""
    try:
        dt = datetime.fromisoformat(str(ts_iso).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(VN_TZ).strftime("%Y-%m-%d %H:%M:%S")
    except ValueError:
        return str(ts_iso)


def _parse_dt(ts_iso: str) -> datetime | None:
    if not ts_iso:
        return None
    try:
        dt = datetime.fromisoformat(str(ts_iso).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _normalize_session(raw: dict[str, Any]) -> dict[str, Any]:
    """Accept either active_session_schema dicts or flat Week 48 export dicts."""
    if "metadata" in raw and "summary_insights" in raw:
        m = raw.get("metadata") or {}
        si = raw.get("summary_insights") or {}
        v = si.get("average_vitals") or {}
        return {
            "session_id": str(m.get("session_id", "")),
            "session_type": str(m.get("session_type", "meditation")),
            "timestamp_start": str(m.get("timestamp_start", "")),
            "timestamp_end": str(m.get("timestamp_end", "")),
            "timestamp_start_vn": to_vn_str(str(m.get("timestamp_start", ""))),
            "duration_seconds": int(m.get("duration_seconds") or 0),
            "heart_rate_bpm": float(v.get("heart_rate_bpm") or 0.0),
            "heart_rate_source": str(v.get("heart_rate_source", "")),
            "spo2_pct": v.get("spo2_pct"),
            "devices": list(m.get("devices") or []),
            "average_eeg": dict(si.get("average_eeg") or {}),
            "raw_data_s3_key": m.get("raw_data_s3_key"),
        }
    return {
        "session_id": str(raw.get("session_id", "")),
        "session_type": str(raw.get("session_type", "meditation")),
        "timestamp_start": str(raw.get("timestamp_start_utc") or raw.get("timestamp_start") or ""),
        "timestamp_end": str(raw.get("timestamp_end_utc") or raw.get("timestamp_end") or ""),
        "timestamp_start_vn": str(raw.get("timestamp_start_vn") or to_vn_str(str(raw.get("timestamp_start_utc") or raw.get("timestamp_start") or ""))),
        "duration_seconds": int(raw.get("duration_seconds") or 0),
        "heart_rate_bpm": float(raw.get("heart_rate_bpm") or 0.0),
        "heart_rate_source": str(raw.get("heart_rate_source", "")),
        "devices": list(raw.get("devices") or (["magene_h303"] if raw.get("h303_connected") else [])),
        "average_eeg": dict(raw.get("average_eeg") or {}),
        "raw_data_s3_key": raw.get("raw_data_s3_key"),
    }


def _normalize_measurements(measurements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows = []
    for m in measurements or []:
        ts = str(m.get("timestamp") or m.get("timestamp_utc") or "")
        spo2 = m.get("spo2_pct")
        pulse = m.get("pulse_bpm")
        if spo2 is None or pulse is None:
            continue
        rows.append({
            "timestamp": ts,
            "timestamp_vn": str(m.get("timestamp_vn") or to_vn_str(ts)),
            "spo2_pct": int(round(float(spo2))),
            "pulse_bpm": int(round(float(pulse))),
            "source_device": str(m.get("source_device") or "yuwell_yx110"),
        })
    rows.sort(key=lambda r: r["timestamp"])

    seg_id = 0
    prev_dt: datetime | None = None
    for idx, r in enumerate(rows):
        dt = _parse_dt(r["timestamp"])
        if prev_dt is None or dt is None or (dt - prev_dt).total_seconds() > 30:
            seg_id += 1
        r["idx"] = idx
        r["segment_id"] = seg_id
        prev_dt = dt
    return rows


def chronos_available() -> bool:
    try:
        import chronos  # noqa: F401
        import torch  # noqa: F401
        return True
    except Exception:
        return False


def _get_chronos_pipeline():
    global _CHRONOS_PIPE
    if _CHRONOS_PIPE is None:
        import torch
        from chronos import ChronosBoltPipeline

        _CHRONOS_PIPE = ChronosBoltPipeline.from_pretrained(
            "amazon/chronos-bolt-tiny",
            device_map="cpu",
            dtype=torch.float32,
        )
    return _CHRONOS_PIPE


def _chronos_flags(rows: list[dict[str, Any]]) -> list[bool]:
    import torch

    pipe = _get_chronos_pipeline()
    flags = [False] * len(rows)
    min_ctx, max_ctx, batch_size = 10, 30, 64

    segments: dict[int, list[dict[str, Any]]] = {}
    for r in rows:
        segments.setdefault(r["segment_id"], []).append(r)

    for key, margin in (("pulse_bpm", 8.0), ("spo2_pct", 2.5)):
        contexts, indices, targets = [], [], []
        for grp in segments.values():
            vals = [float(r[key]) for r in grp]
            for j in range(min_ctx, len(vals)):
                contexts.append(torch.tensor(vals[max(0, j - max_ctx):j], dtype=torch.float32))
                indices.append(grp[j]["idx"])
                targets.append(vals[j])

        for start in range(0, len(contexts), batch_size):
            batch = contexts[start:start + batch_size]
            quantiles, _ = pipe.predict_quantiles(
                batch,
                prediction_length=1,
                quantile_levels=[0.1, 0.5, 0.9],
            )
            q_np = quantiles[:, 0, :].detach().cpu().numpy()
            for k in range(len(batch)):
                q10, q50, q90 = float(q_np[k, 0]), float(q_np[k, 1]), float(q_np[k, 2])
                y = targets[start + k]
                if (y < q10 or y > q90) and abs(y - q50) >= margin:
                    flags[indices[start + k]] = True
    return flags


def detect_anomalies(
    sessions: list[dict[str, Any]],
    measurements: list[dict[str, Any]],
    enable_chronos: bool = False,
) -> dict[str, Any]:
    """Detect HR/SpO2 anomalies using Clinical-Thresholds + Jump-Guard (+ optional Chronos-Bolt-Tiny)."""
    t0 = time.perf_counter()
    norm_sessions = [_normalize_session(s) for s in (sessions or [])]
    rows = _normalize_measurements(measurements or [])
    n = len(rows)

    point_flags = [False] * n
    reasons: list[set[str]] = [set() for _ in range(n)]

    prev_row: dict[str, Any] | None = None
    for r in rows:
        i = r["idx"]
        spo2 = r["spo2_pct"]
        pulse = r["pulse_bpm"]

        if spo2 < 90:
            reasons[i].add("severe_hypoxemia")
        elif spo2 < 95:
            reasons[i].add("hypoxemia")

        if pulse > 100:
            reasons[i].add("tachycardia")
        elif pulse < 50:
            reasons[i].add("bradycardia")

        if prev_row is not None and prev_row["segment_id"] == r["segment_id"]:
            if abs(pulse - prev_row["pulse_bpm"]) >= 25:
                reasons[i].add("pulse_jump")
            if abs(spo2 - prev_row["spo2_pct"]) >= 4:
                reasons[i].add("spo2_jump")

        if reasons[i]:
            point_flags[i] = True
        prev_row = r

    has_chronos = chronos_available()
    chronos_used = False
    if enable_chronos and has_chronos and n >= 11:
        try:
            c_flags = _chronos_flags(rows)
            for i, hit in enumerate(c_flags):
                if hit:
                    point_flags[i] = True
                    reasons[i].add("chronos_residual")
            chronos_used = True
        except Exception:
            chronos_used = False

    episodes = []
    cur = None
    for r in rows:
        i = r["idx"]
        if point_flags[i]:
            if cur is None or r["segment_id"] != cur["segment_id"] or i != cur["end_idx"] + 1:
                if cur is not None:
                    episodes.append(cur)
                cur = {
                    "segment_id": r["segment_id"],
                    "start_idx": i,
                    "end_idx": i,
                    "start_vn": r["timestamp_vn"],
                    "end_vn": r["timestamp_vn"],
                    "reasons": set(reasons[i]),
                    "spo2_min": r["spo2_pct"],
                    "spo2_max": r["spo2_pct"],
                    "pulse_min": r["pulse_bpm"],
                    "pulse_max": r["pulse_bpm"],
                }
            else:
                cur["end_idx"] = i
                cur["end_vn"] = r["timestamp_vn"]
                cur["reasons"].update(reasons[i])
                cur["spo2_min"] = min(cur["spo2_min"], r["spo2_pct"])
                cur["spo2_max"] = max(cur["spo2_max"], r["spo2_pct"])
                cur["pulse_min"] = min(cur["pulse_min"], r["pulse_bpm"])
                cur["pulse_max"] = max(cur["pulse_max"], r["pulse_bpm"])
        elif cur is not None:
            episodes.append(cur)
            cur = None
    if cur is not None:
        episodes.append(cur)

    for ep in episodes:
        ep["length"] = ep["end_idx"] - ep["start_idx"] + 1
        ep["classification"] = "transient_artifact" if ep["length"] <= 2 else "sustained_episode"
        ep["reasons"] = sorted(ep["reasons"])

    bad_sessions = [
        {
            "session_id": s["session_id"],
            "start_vn": s["timestamp_start_vn"],
            "duration_seconds": s["duration_seconds"],
            "heart_rate_bpm": s["heart_rate_bpm"],
        }
        for s in norm_sessions
        if s["heart_rate_bpm"] <= 0
    ]

    spo2_vals = [r["spo2_pct"] for r in rows]
    pulse_vals = [r["pulse_bpm"] for r in rows]
    detector_name = (
        "Clinical-Thresholds + Chronos-Bolt-Tiny"
        if chronos_used
        else "Clinical-Thresholds + Jump-Guard"
    )

    return {
        "detector": detector_name,
        "chronos_available": has_chronos,
        "chronos_used": chronos_used,
        "runtime_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        "point_flags": point_flags,
        "episodes": episodes,
        "bad_sessions": bad_sessions,
        "measurement_count": n,
        "session_count": len(norm_sessions),
        "spo2_range": [min(spo2_vals), max(spo2_vals)] if spo2_vals else None,
        "spo2_mean": round(sum(spo2_vals) / len(spo2_vals), 1) if spo2_vals else None,
        "pulse_range": [min(pulse_vals), max(pulse_vals)] if pulse_vals else None,
        "pulse_mean": round(sum(pulse_vals) / len(pulse_vals), 1) if pulse_vals else None,
    }


def compute_overall_score(
    session: dict[str, Any],
    spo2_mean: float | None = None,
    max_hr: int = 195,
) -> dict[str, Any]:
    """Compute Week 48 T2 Option 1 (Vitals-only) and Option 2 (Multisensor with EEG) scores."""
    s = _normalize_session(session)
    hr = s["heart_rate_bpm"]
    if hr <= 0:
        return {"valid": False, "score_vitals": 0, "score_multisensor": 0, "has_eeg": False}

    stype = s["session_type"]
    dur = s["duration_seconds"]
    eff_spo2 = spo2_mean if spo2_mean is not None else s.get("spo2_pct")
    has_spo2 = eff_spo2 is not None
    s_spo2 = 100.0 * clamp01((float(eff_spo2) - 90.0) / 8.0) if has_spo2 else None

    if stype == "workout":
        lo, hi = 0.55 * max_hr, 0.85 * max_hr
        if lo <= hr <= hi:
            s_hr = 100.0
        else:
            dist = (lo - hr) if hr < lo else (hr - hi)
            s_hr = 100.0 * clamp01(1.0 - dist / 30.0)
        s_dur = 100.0 * clamp01(dur / 1200.0)
        score_vitals = round(0.65 * s_hr + 0.20 * s_spo2 + 0.15 * s_dur) if has_spo2 else round(0.80 * s_hr + 0.20 * s_dur)
        return {
            "valid": True,
            "score_vitals": int(score_vitals),
            "score_multisensor": int(score_vitals),
            "has_eeg": False,
        }

    if stype == "focus":
        s_hr = 100.0 * clamp01(1.0 - max(0.0, hr - 75.0) / 35.0)
        s_dur = 100.0 * clamp01(dur / 300.0)
    elif stype == "stress":
        s_hr = 100.0 * clamp01(1.0 - max(0.0, hr - 70.0) / 25.0)
        s_dur = 100.0 * clamp01(dur / 180.0)
    else:  # meditation / sleep
        s_hr = 100.0 * clamp01(1.0 - max(0.0, hr - 68.0) / 32.0)
        s_dur = 100.0 * clamp01(dur / 180.0)

    score_vitals = round(0.50 * s_hr + 0.30 * s_spo2 + 0.20 * s_dur) if has_spo2 else round(0.70 * s_hr + 0.30 * s_dur)

    eeg = s["average_eeg"]
    alpha = float(eeg.get("alpha") or 0.0)
    beta = float(eeg.get("beta") or 0.0)
    theta = float(eeg.get("theta") or 0.0)
    has_eeg = (alpha + beta) > 0.0

    if not has_eeg:
        # Cap when EEG is missing so incomplete sessions do not outscore full multisensor sessions.
        return {
            "valid": True,
            "score_vitals": int(score_vitals),
            "score_multisensor": int(min(score_vitals, 90)),
            "has_eeg": False,
        }

    if stype == "focus":
        s_eeg = 100.0 * clamp01((beta / (alpha + theta + 1e-6)) / 1.20)
        weights = [(0.30, s_hr), (0.15, s_dur), (0.35, s_eeg)]
        if has_spo2:
            weights.append((0.20, s_spo2))
    elif stype == "stress":
        s_eeg = 100.0 * clamp01((alpha / (beta + 1e-6)) / 1.00)
        weights = [(0.40, s_hr), (0.40, s_eeg)]
        if has_spo2:
            weights.append((0.20, s_spo2))
    else:
        s_eeg = 100.0 * clamp01((alpha / (alpha + beta)) / 0.50)
        weights = [(0.35, s_hr), (0.15, s_dur), (0.30, s_eeg)]
        if has_spo2:
            weights.append((0.20, s_spo2))

    w_sum = sum(w for w, _ in weights)
    score_multi = round(sum(w * v for w, v in weights) / w_sum)
    return {
        "valid": True,
        "score_vitals": int(score_vitals),
        "score_multisensor": int(score_multi),
        "has_eeg": True,
    }


def ask_ollama_summary(
    facts: dict[str, Any],
    lang: str = "vi",
    ollama_host: str = "http://localhost:11434",
    ollama_model: str = "qwen2.5:0.5b",
    timeout: int = 45,
) -> tuple[str | None, str | None]:
    """Ask local Ollama for a brief narrative using strictly verified facts JSON."""
    is_vi = (lang or "vi") == "vi"
    system_msg = (
        "Bạn là trợ lý phân tích sức khỏe ngắn gọn. Chỉ dùng đúng các số liệu trong JSON, "
        "tuyệt đối không bịa số, trả lời tối đa 3 câu bằng tiếng Việt tự nhiên."
        if is_vi
        else "You are a concise health summary assistant. Use ONLY numbers from the provided JSON, "
        "never invent values, reply in at most 3 plain English sentences."
    )
    user_msg = (
        f"Tóm tắt dữ liệu sau:\n{json.dumps(facts, ensure_ascii=False)}"
        if is_vi
        else f"Summarize these verified metrics:\n{json.dumps(facts, ensure_ascii=False)}"
    )
    body = json.dumps({
        "model": ollama_model,
        "messages": [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": user_msg},
        ],
        "stream": False,
        "options": {"temperature": 0.2, "num_predict": 140},
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{ollama_host.rstrip('/')}/api/chat",
        data=body,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.load(resp)
            text = (data.get("message") or {}).get("content", "").strip()
            return (text or None), None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        return None, str(exc)


def generate_report(
    sessions: list[dict[str, Any]],
    measurements: list[dict[str, Any]],
    lang: str = "vi",
    enable_chronos: bool = False,
    use_llm: bool = False,
    ollama_host: str = "http://localhost:11434",
    ollama_model: str = "qwen2.5:0.5b",
) -> dict[str, Any]:
    """Generate deterministic anomaly report + scores (+ optional Ollama narrative)."""
    is_vi = (lang or "vi") == "vi"
    norm_sessions = [_normalize_session(s) for s in (sessions or [])]
    det = detect_anomalies(norm_sessions, measurements, enable_chronos=enable_chronos)

    valid_sessions = [s for s in norm_sessions if s["heart_rate_bpm"] > 0]
    spo2_mean = det["spo2_mean"]
    session_scores = [
        {
            "session_id": s["session_id"],
            "session_type": s["session_type"],
            "heart_rate_bpm": s["heart_rate_bpm"],
            **compute_overall_score(s, spo2_mean=spo2_mean),
        }
        for s in norm_sessions[:10]
    ]

    bullets: list[str] = []
    if is_vi:
        bullets.append(
            f"Đã phân tích {len(valid_sessions)} phiên hợp lệ (tổng {det['session_count']}) và "
            f"{det['measurement_count']} mẫu SpO₂/mạch bằng {det['detector']} ({det['runtime_ms']} ms)."
        )
        if valid_sessions:
            latest = valid_sessions[0]
            sc = compute_overall_score(latest, spo2_mean=spo2_mean)
            bullets.append(
                f"Phiên gần nhất ({latest['session_id']}): nhịp tim {latest['heart_rate_bpm']} bpm, "
                f"điểm overall_score = {sc['score_vitals']}/100 (Vitals-only)."
            )
        if det["spo2_range"]:
            bullets.append(
                f"SpO₂ YX110: {det['spo2_range'][0]}–{det['spo2_range'][1]}% (TB {det['spo2_mean']}%), "
                f"mạch {det['pulse_range'][0]}–{det['pulse_range'][1]} bpm (TB {det['pulse_mean']} bpm)."
            )
        if det["episodes"]:
            bullets.append(f"Phát hiện {len(det['episodes'])} đoạn bất thường trên chuỗi SpO₂/mạch.")
        else:
            bullets.append("Không phát hiện bất thường SpO₂/mạch trên dữ liệu hiện có.")
        if det["bad_sessions"]:
            ids = ", ".join(b["session_id"] for b in det["bad_sessions"])
            bullets.append(f"Có {len(det['bad_sessions'])} phiên lỗi HR=0 cần bỏ qua: {ids}.")
    else:
        bullets.append(
            f"Analyzed {len(valid_sessions)} valid sessions ({det['session_count']} total) and "
            f"{det['measurement_count']} SpO₂/pulse readings via {det['detector']} ({det['runtime_ms']} ms)."
        )
        if valid_sessions:
            latest = valid_sessions[0]
            sc = compute_overall_score(latest, spo2_mean=spo2_mean)
            bullets.append(
                f"Latest session ({latest['session_id']}): HR {latest['heart_rate_bpm']} bpm, "
                f"overall_score = {sc['score_vitals']}/100 (Vitals-only)."
            )
        if det["spo2_range"]:
            bullets.append(
                f"YX110 SpO₂: {det['spo2_range'][0]}–{det['spo2_range'][1]}% (mean {det['spo2_mean']}%), "
                f"pulse {det['pulse_range'][0]}–{det['pulse_range'][1]} bpm (mean {det['pulse_mean']} bpm)."
            )
        if det["episodes"]:
            bullets.append(f"Detected {len(det['episodes'])} anomaly episode(s) in SpO₂/pulse series.")
        else:
            bullets.append("No SpO₂/pulse anomalies detected in the current dataset.")
        if det["bad_sessions"]:
            ids = ", ".join(b["session_id"] for b in det["bad_sessions"])
            bullets.append(f"Found {len(det['bad_sessions'])} invalid HR=0 session(s): {ids}.")

    # Strip point_flags from HTTP report payload to keep responses small on Pi 4.
    facts = {
        "detector": det["detector"],
        "valid_sessions": len(valid_sessions),
        "invalid_sessions": det["bad_sessions"],
        "measurement_count": det["measurement_count"],
        "spo2_range_pct": det["spo2_range"],
        "spo2_mean_pct": det["spo2_mean"],
        "pulse_range_bpm": det["pulse_range"],
        "pulse_mean_bpm": det["pulse_mean"],
        "episodes": det["episodes"],
        "latest_score": session_scores[0] if session_scores else None,
    }

    llm_commentary = None
    llm_error = None
    if use_llm:
        llm_commentary, llm_error = ask_ollama_summary(
            facts, lang=lang, ollama_host=ollama_host, ollama_model=ollama_model
        )

    return {
        "detector": det["detector"],
        "chronos_available": det["chronos_available"],
        "chronos_used": det["chronos_used"],
        "runtime_ms": det["runtime_ms"],
        "session_scores": session_scores,
        "episodes": det["episodes"],
        "bad_sessions": det["bad_sessions"],
        "bullets": bullets,
        "facts": facts,
        "llm_commentary": llm_commentary,
        "llm_error": llm_error,
    }

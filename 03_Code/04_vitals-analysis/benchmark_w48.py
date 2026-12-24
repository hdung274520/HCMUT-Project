#!/usr/bin/env python3
"""Week 48 T1 Benchmark: Export real AWS H303 + YX110 data (without EEG),
evaluate 4 time-series/anomaly detectors and 3 open-weight LLMs on real &
checkpoint-augmented vitals, and save metrics, charts, and generated reports.
"""

from __future__ import annotations

import gc
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import torch
from chronos import ChronosBoltPipeline
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from transformers import AutoModelForCausalLM, AutoTokenizer

API_BASE = "https://odkhz8enzb.execute-api.ap-southeast-1.amazonaws.com/dev"
VN_TZ = timezone(timedelta(hours=7))

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[1]
DATA_DIR = SCRIPT_DIR / "data"
RESULTS_DIR = SCRIPT_DIR / "results"
FIGURES_DIR = REPO_ROOT / "02_Outputs" / "report" / "04_Report_Week48" / "figures"

FORBIDDEN_EEG_KEYS = ("average_eeg", "eeg_series", "cognitive_states", "alpha", "beta", "theta", "delta")

LLM_MODELS = [
    "Qwen/Qwen2.5-0.5B-Instruct",
    "Qwen/Qwen2.5-1.5B-Instruct",
    "HuggingFaceTB/SmolLM2-1.7B-Instruct",
]


def fetch_json(path: str):
    with urllib.request.urlopen(f"{API_BASE}{path}", timeout=20) as resp:
        return json.load(resp)


def to_vn_str(ts_iso: str) -> str:
    return datetime.fromisoformat(ts_iso).astimezone(VN_TZ).strftime("%Y-%m-%d %H:%M:%S")


def export_aws_data() -> tuple[list[dict], pd.DataFrame]:
    """T1.1: Fetch AWS /sessions and /measurements, strip all EEG fields, save CSV/JSON."""
    raw_sessions = fetch_json("/sessions?limit=200")
    raw_meas = fetch_json("/measurements?limit=2000")

    sessions_clean = []
    session_rows = []
    for s in sorted(raw_sessions, key=lambda x: x["metadata"]["timestamp_start"]):
        m = s["metadata"]
        v = s["summary_insights"]["average_vitals"]
        devices = [d for d in m.get("devices", []) if d == "magene_h303"]
        rec = {
            "session_id": m["session_id"],
            "session_type": m["session_type"],
            "timestamp_start_utc": m["timestamp_start"],
            "timestamp_end_utc": m["timestamp_end"],
            "timestamp_start_vn": to_vn_str(m["timestamp_start"]),
            "timestamp_end_vn": to_vn_str(m["timestamp_end"]),
            "duration_seconds": int(m["duration_seconds"]),
            "heart_rate_bpm": float(v.get("heart_rate_bpm", 0)),
            "heart_rate_source": v.get("heart_rate_source", ""),
            "hrv_ms_uncalibrated": float(v.get("hrv_ms", 0)),
            "h303_connected": "magene_h303" in devices,
        }
        sessions_clean.append(rec)
        session_rows.append(rec)

    df_sessions = pd.DataFrame(session_rows)

    meas_sorted = sorted(raw_meas, key=lambda x: x["timestamp"])
    meas_rows = []
    seg_id = 0
    prev_dt = None
    for m in meas_sorted:
        dt = datetime.fromisoformat(m["timestamp"])
        if prev_dt is None or (dt - prev_dt).total_seconds() > 30:
            seg_id += 1
            dt_sec = 0.0
        else:
            dt_sec = (dt - prev_dt).total_seconds()
        prev_dt = dt
        meas_rows.append({
            "idx": len(meas_rows),
            "segment_id": seg_id,
            "measurement_id": m["measurement_id"],
            "timestamp_utc": m["timestamp"],
            "timestamp_vn": to_vn_str(m["timestamp"]),
            "dt_sec": dt_sec,
            "source_device": m["source_device"],
            "spo2_pct": int(m["spo2_pct"]),
            "pulse_bpm": int(m["pulse_bpm"]),
        })

    df_meas = pd.DataFrame(meas_rows)

    # Assert strictly zero EEG keys/columns leaked into exported artifacts.
    sessions_text = json.dumps(sessions_clean)
    for bad in FORBIDDEN_EEG_KEYS:
        assert bad not in sessions_text, f"Forbidden EEG key {bad} found in session export"
        assert bad not in df_meas.columns, f"Forbidden EEG column {bad} found in measurement export"

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "aws_sessions_h303.json").write_text(json.dumps(sessions_clean, indent=2, ensure_ascii=False))
    df_sessions.to_csv(DATA_DIR / "aws_sessions_h303.csv", index=False)
    (DATA_DIR / "aws_measurements_yx110.json").write_text(json.dumps(meas_rows, indent=2, ensure_ascii=False))
    df_meas.to_csv(DATA_DIR / "aws_measurements_yx110.csv", index=False)

    return sessions_clean, df_meas


def build_suite_b(df_meas: pd.DataFrame) -> tuple[pd.DataFrame, list[dict]]:
    """T1.3: Inject 5 labeled YX110 anomaly checkpoints into real AWS data while keeping Seg 4 pure."""
    df = df_meas.copy()
    df["label"] = "normal"
    df["checkpoint_id"] = "normal"

    checkpoints = []

    def apply_patch(cp_id: str, cp_type: str, start_idx: int, spo2_vals=None, pulse_vals=None):
        n = len(spo2_vals) if spo2_vals is not None else len(pulse_vals)
        orig_spo2 = df.loc[start_idx:start_idx + n - 1, "spo2_pct"].tolist()
        orig_pulse = df.loc[start_idx:start_idx + n - 1, "pulse_bpm"].tolist()
        if spo2_vals is not None:
            df.loc[start_idx:start_idx + n - 1, "spo2_pct"] = spo2_vals
        if pulse_vals is not None:
            df.loc[start_idx:start_idx + n - 1, "pulse_bpm"] = pulse_vals
        df.loc[start_idx:start_idx + n - 1, "label"] = "anomaly"
        df.loc[start_idx:start_idx + n - 1, "checkpoint_id"] = cp_id
        checkpoints.append({
            "checkpoint_id": cp_id,
            "type": cp_type,
            "segment_id": int(df.loc[start_idx, "segment_id"]),
            "start_idx": int(start_idx),
            "end_idx": int(start_idx + n - 1),
            "length": int(n),
            "start_vn": df.loc[start_idx, "timestamp_vn"],
            "end_vn": df.loc[start_idx + n - 1, "timestamp_vn"],
            "original_spo2": orig_spo2,
            "original_pulse": orig_pulse,
            "injected_spo2": df.loc[start_idx:start_idx + n - 1, "spo2_pct"].tolist(),
            "injected_pulse": df.loc[start_idx:start_idx + n - 1, "pulse_bpm"].tolist(),
        })

    # Seg 1 (idx 0..59): single transient pulse spike
    apply_patch("cp_artifact_pulse", "transient_artifact", 45, pulse_vals=[165])
    # Seg 2 (idx 60..230): sustained tachycardia, severe desaturation, single transient SpO2 drop
    apply_patch("cp_tachycardia", "sustained_tachycardia", 100,
                pulse_vals=[118, 121, 124, 126, 128, 127, 125, 123, 120, 119])
    apply_patch("cp_severe_desat", "severe_hypoxemia", 150,
                spo2_vals=[89, 88, 87, 87, 88, 89],
                pulse_vals=[96, 98, 102, 104, 101, 97])
    apply_patch("cp_artifact_spo2", "transient_artifact", 210, spo2_vals=[82])
    # Seg 3 (idx 231..444): sustained bradycardia & mild/moderate hypoxemia
    apply_patch("cp_bradycardia", "sustained_bradycardia", 275,
                pulse_vals=[46, 44, 43, 42, 42, 43, 45, 46])
    apply_patch("cp_mild_hypoxemia", "mild_hypoxemia", 340,
                spo2_vals=[93, 92, 91, 91, 92, 92, 91, 91, 92, 93, 93, 94],
                pulse_vals=[92, 93, 94, 95, 96, 96, 95, 94, 93, 92, 92, 91])
    # Seg 4 (idx 445..542) stays untouched as normal resting control.

    df.to_csv(DATA_DIR / "aws_measurements_with_checkpoints.csv", index=False)
    (DATA_DIR / "checkpoint_labels.json").write_text(json.dumps({
        "normal_control_segment": {
            "segment_id": 4,
            "start_idx": 445,
            "end_idx": 542,
            "length": int((df["segment_id"] == 4).sum()),
        },
        "injected_checkpoints": checkpoints,
        "real_session_anomaly": {
            "session_id": "20261117_222419",
            "type": "sensor_no_hr",
            "heart_rate_bpm": 0.0,
            "duration_seconds": 50,
        },
    }, indent=2, ensure_ascii=False))
    return df, checkpoints


def add_segment_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute strictly per-segment finite differences and rolling dispersion."""
    out = df.copy()
    out["delta_spo2"] = out.groupby("segment_id")["spo2_pct"].diff().fillna(0.0)
    out["delta_pulse"] = out.groupby("segment_id")["pulse_bpm"].diff().fillna(0.0)
    out["roll_std_pulse_10s"] = (
        out.groupby("segment_id")["pulse_bpm"]
        .transform(lambda s: s.rolling(10, min_periods=2).std().fillna(0.0))
    )
    out["roll_std_spo2_10s"] = (
        out.groupby("segment_id")["spo2_pct"]
        .transform(lambda s: s.rolling(10, min_periods=2).std().fillna(0.0))
    )
    return out


def detect_clinical_rules_mad(df: pd.DataFrame, sessions: list[dict]) -> tuple[np.ndarray, dict]:
    """Rule-based clinical bounds + causal rolling MAD z-score + session HR=0 check."""
    t0 = time.perf_counter()
    feat = add_segment_features(df)
    n = len(feat)
    flags = np.zeros(n, dtype=bool)
    reasons = [""] * n

    for seg_id, grp in feat.groupby("segment_id"):
        idxs = grp.index.to_numpy()
        pulse = grp["pulse_bpm"].to_numpy(dtype=float)
        spo2 = grp["spo2_pct"].to_numpy(dtype=float)
        dpulse = grp["delta_pulse"].to_numpy(dtype=float)
        dspo2 = grp["delta_spo2"].to_numpy(dtype=float)

        for j, idx in enumerate(idxs):
            tags = []
            if spo2[j] < 90:
                tags.append("severe_hypoxemia")
            elif spo2[j] < 95:
                tags.append("hypoxemia")
            if pulse[j] > 100:
                tags.append("tachycardia")
            elif pulse[j] < 50:
                tags.append("bradycardia")
            if abs(dpulse[j]) >= 20:
                tags.append("pulse_jump")
            if abs(dspo2[j]) >= 4:
                tags.append("spo2_jump")

            if j >= 10:
                win_p = pulse[max(0, j - 30):j]
                med_p = np.median(win_p)
                mad_p = max(1.4826 * np.median(np.abs(win_p - med_p)), 1.5)
                if abs(pulse[j] - med_p) / mad_p > 4.5:
                    tags.append("pulse_mad_spike")

                win_s = spo2[max(0, j - 30):j]
                med_s = np.median(win_s)
                mad_s = max(1.4826 * np.median(np.abs(win_s - med_s)), 0.5)
                if abs(spo2[j] - med_s) / mad_s > 4.5:
                    tags.append("spo2_mad_spike")

            if tags:
                flags[idx] = True
                reasons[idx] = ",".join(sorted(set(tags)))

    episodes = []
    cur = None
    for idx in range(n):
        if flags[idx]:
            if cur is None or feat.loc[idx, "segment_id"] != cur["segment_id"] or idx != cur["end_idx"] + 1:
                if cur is not None:
                    episodes.append(cur)
                cur = {
                    "segment_id": int(feat.loc[idx, "segment_id"]),
                    "start_idx": int(idx),
                    "end_idx": int(idx),
                    "start_vn": feat.loc[idx, "timestamp_vn"],
                    "end_vn": feat.loc[idx, "timestamp_vn"],
                    "reasons": set(reasons[idx].split(",")),
                    "spo2_min": int(feat.loc[idx, "spo2_pct"]),
                    "spo2_max": int(feat.loc[idx, "spo2_pct"]),
                    "pulse_min": int(feat.loc[idx, "pulse_bpm"]),
                    "pulse_max": int(feat.loc[idx, "pulse_bpm"]),
                }
            else:
                cur["end_idx"] = int(idx)
                cur["end_vn"] = feat.loc[idx, "timestamp_vn"]
                cur["reasons"].update(reasons[idx].split(","))
                cur["spo2_min"] = min(cur["spo2_min"], int(feat.loc[idx, "spo2_pct"]))
                cur["spo2_max"] = max(cur["spo2_max"], int(feat.loc[idx, "spo2_pct"]))
                cur["pulse_min"] = min(cur["pulse_min"], int(feat.loc[idx, "pulse_bpm"]))
                cur["pulse_max"] = max(cur["pulse_max"], int(feat.loc[idx, "pulse_bpm"]))
        else:
            if cur is not None:
                episodes.append(cur)
                cur = None
    if cur is not None:
        episodes.append(cur)

    for ep in episodes:
        ep["length"] = ep["end_idx"] - ep["start_idx"] + 1
        ep["classification"] = "transient_artifact" if ep["length"] <= 2 else "sustained_episode"
        ep["reasons"] = sorted(ep["reasons"])

    bad_sessions = [s for s in sessions if s["heart_rate_bpm"] <= 0]
    elapsed = time.perf_counter() - t0
    return flags, {"runtime_s": round(elapsed, 4), "episodes": episodes, "bad_sessions": bad_sessions}


def detect_isolation_forest(df: pd.DataFrame) -> tuple[np.ndarray, dict]:
    t0 = time.perf_counter()
    feat = add_segment_features(df)
    cols = ["spo2_pct", "pulse_bpm", "delta_spo2", "delta_pulse", "roll_std_pulse_10s", "roll_std_spo2_10s"]
    X = StandardScaler().fit_transform(feat[cols].to_numpy(dtype=float))
    clf = IsolationForest(contamination=0.07, random_state=42, n_estimators=200)
    preds = clf.fit_predict(X)
    flags = preds == -1
    return flags, {"runtime_s": round(time.perf_counter() - t0, 4)}


def detect_lof(df: pd.DataFrame) -> tuple[np.ndarray, dict]:
    t0 = time.perf_counter()
    feat = add_segment_features(df)
    cols = ["spo2_pct", "pulse_bpm", "delta_spo2", "delta_pulse", "roll_std_pulse_10s", "roll_std_spo2_10s"]
    X = StandardScaler().fit_transform(feat[cols].to_numpy(dtype=float))
    clf = LocalOutlierFactor(n_neighbors=20, contamination=0.07)
    preds = clf.fit_predict(X)
    flags = preds == -1
    return flags, {"runtime_s": round(time.perf_counter() - t0, 4)}


def load_chronos_pipeline():
    t0 = time.perf_counter()
    pipe = ChronosBoltPipeline.from_pretrained(
        "amazon/chronos-bolt-tiny",
        device_map="cpu",
        dtype=torch.float32,
    )
    return pipe, time.perf_counter() - t0


def detect_chronos(df: pd.DataFrame, pipe: ChronosBoltPipeline) -> tuple[np.ndarray, dict]:
    """Causal sliding-window 1-step quantile forecast residual detector using Chronos-Bolt-Tiny."""
    t0 = time.perf_counter()
    flags = np.zeros(len(df), dtype=bool)
    min_ctx = 10
    max_ctx = 30
    batch_size = 64

    for col, margin in (("pulse_bpm", 8.0), ("spo2_pct", 2.5)):
        contexts = []
        target_indices = []
        target_values = []
        for _seg_id, grp in df.groupby("segment_id"):
            idxs = grp.index.to_numpy()
            vals = grp[col].to_numpy(dtype=np.float32)
            for j in range(min_ctx, len(vals)):
                ctx = vals[max(0, j - max_ctx):j]
                contexts.append(torch.tensor(ctx, dtype=torch.float32))
                target_indices.append(int(idxs[j]))
                target_values.append(float(vals[j]))

        for start in range(0, len(contexts), batch_size):
            batch_ctx = contexts[start:start + batch_size]
            quantiles, _mean = pipe.predict_quantiles(
                batch_ctx,
                prediction_length=1,
                quantile_levels=[0.1, 0.5, 0.9],
            )
            q_np = quantiles[:, 0, :].detach().cpu().numpy()
            for k in range(len(batch_ctx)):
                q10, q50, q90 = float(q_np[k, 0]), float(q_np[k, 1]), float(q_np[k, 2])
                y = target_values[start + k]
                idx = target_indices[start + k]
                if (y < q10 or y > q90) and abs(y - q50) >= margin:
                    flags[idx] = True

    return flags, {"runtime_s": round(time.perf_counter() - t0, 4)}


def score_detector(
    name: str,
    handles_session: bool,
    flags_a: np.ndarray,
    rt_a: float,
    df_b: pd.DataFrame,
    flags_b: np.ndarray,
    rt_b: float,
    checkpoints: list[dict],
) -> dict:
    y_true = (df_b["label"] == "anomaly").to_numpy()
    tp = int(np.sum(flags_b & y_true))
    fp = int(np.sum(flags_b & ~y_true))
    fn = int(np.sum(~flags_b & y_true))
    prec = tp / (tp + fp) if (tp + fp) else 0.0
    rec = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * prec * rec / (prec + rec) if (prec + rec) else 0.0

    # Evaluate the 5 YX110 checkpoint scenarios:
    # 4 sustained episodes + 1 combined transient-artifact scenario (both glitches flagged).
    sustained_ids = ["cp_tachycardia", "cp_severe_desat", "cp_bradycardia", "cp_mild_hypoxemia"]
    cp_hits = {}
    for cp in checkpoints:
        sl = slice(cp["start_idx"], cp["end_idx"] + 1)
        cp_hits[cp["checkpoint_id"]] = bool(np.any(flags_b[sl]))

    yx_events_detected = sum(1 for cid in sustained_ids if cp_hits[cid])
    both_artifacts = cp_hits["cp_artifact_pulse"] and cp_hits["cp_artifact_spo2"]
    if both_artifacts:
        yx_events_detected += 1

    seg4_mask = (df_b["segment_id"] == 4).to_numpy()
    seg4_fp = int(np.sum(flags_b[seg4_mask]))
    suite_a_fp = int(np.sum(flags_a))
    total_events_6 = yx_events_detected + (1 if handles_session else 0)

    return {
        "model": name,
        "handles_session_hr0": handles_session,
        "suite_a_false_alarms": suite_a_fp,
        "suite_a_false_alarm_pct": round(suite_a_fp / len(flags_a) * 100, 2),
        "suite_b_tp": tp,
        "suite_b_fp": fp,
        "suite_b_fn": fn,
        "suite_b_precision": round(prec, 3),
        "suite_b_recall": round(rec, 3),
        "suite_b_f1": round(f1, 3),
        "seg4_normal_false_alarms": seg4_fp,
        "yx110_events_detected_of_5": yx_events_detected,
        "total_events_detected_of_6": total_events_6,
        "checkpoint_hits": cp_hits,
        "runtime_suite_a_s": round(rt_a, 4),
        "runtime_suite_b_s": round(rt_b, 4),
    }


def build_compact_timeseries_prompt(sessions: list[dict], df_b: pd.DataFrame) -> tuple[str, set[float]]:
    """Build compact prompt for Standalone LLM anomaly detection (downsampled + critical peaks preserved)."""
    sampled_rows = []
    for seg_id, grp in df_b.groupby("segment_id"):
        idxs = grp.index.to_numpy()
        for pos, idx in enumerate(idxs):
            row = df_b.loc[idx]
            # Keep every 10th point plus any boundary/extreme point so anomalies appear in input without labeling them.
            if pos % 10 == 0 or pos == len(idxs) - 1 or row["spo2_pct"] <= 95 or row["pulse_bpm"] >= 100 or row["pulse_bpm"] <= 50:
                sampled_rows.append(
                    f"seg{int(row['segment_id'])} idx={int(idx)} {row['timestamp_vn']} spo2={int(row['spo2_pct'])}% pulse={int(row['pulse_bpm'])}bpm"
                )

    sess_lines = [
        f"- {s['session_id']} ({s['timestamp_start_vn']}): duration={s['duration_seconds']}s, HR={s['heart_rate_bpm']} bpm ({s['heart_rate_source']})"
        for s in sessions
    ]
    prompt = (
        "Analyze these real Magene H303 sessions and Yuwell YX110 SpO2/pulse measurements (NO EEG data).\n"
        "Sessions:\n" + "\n".join(sess_lines) + "\n\n"
        f"YX110 Measurements (selected samples out of {len(df_b)}):\n" + "\n".join(sampled_rows) + "\n\n"
        "Tasks:\n"
        "1. Detect any abnormal heart rate / pulse episodes (high >100 bpm, low <50 bpm, or HR=0), SpO2 < 95%, and single-second sensor glitches.\n"
        "2. Summarize trends across the 4 measurement segments.\n"
        "3. Write a concise clinical-style report (max 180 words) using ONLY numbers present in the data above. Do not invent any values."
    )
    allowed = build_allowed_numbers(sessions, df_b, [])
    return prompt, allowed


def build_verified_facts(sessions: list[dict], df: pd.DataFrame, det_info: dict) -> tuple[dict, set[float]]:
    """Deterministic facts package for Hybrid (Detector -> LLM Writer) mode."""
    seg_stats = []
    for seg_id, grp in df.groupby("segment_id"):
        seg_stats.append({
            "segment_id": int(seg_id),
            "start_vn": grp["timestamp_vn"].iloc[0],
            "end_vn": grp["timestamp_vn"].iloc[-1],
            "count": int(len(grp)),
            "spo2_min": int(grp["spo2_pct"].min()),
            "spo2_max": int(grp["spo2_pct"].max()),
            "spo2_mean": round(float(grp["spo2_pct"].mean()), 1),
            "pulse_min": int(grp["pulse_bpm"].min()),
            "pulse_max": int(grp["pulse_bpm"].max()),
            "pulse_mean": round(float(grp["pulse_bpm"].mean()), 1),
        })

    valid_sessions = [s for s in sessions if s["heart_rate_bpm"] > 0]
    bad_sessions = [s for s in sessions if s["heart_rate_bpm"] <= 0]

    facts = {
        "total_sessions": len(sessions),
        "valid_h303_sessions": [
            {
                "session_id": s["session_id"],
                "start_vn": s["timestamp_start_vn"],
                "duration_seconds": s["duration_seconds"],
                "heart_rate_bpm": s["heart_rate_bpm"],
            }
            for s in valid_sessions
        ],
        "invalid_sessions": [
            {
                "session_id": s["session_id"],
                "start_vn": s["timestamp_start_vn"],
                "duration_seconds": s["duration_seconds"],
                "heart_rate_bpm": s["heart_rate_bpm"],
                "issue": "HR=0 (aborted/sensor dropout)",
            }
            for s in bad_sessions
        ],
        "total_yx110_measurements": int(len(df)),
        "overall_spo2_range_pct": [int(df["spo2_pct"].min()), int(df["spo2_pct"].max())],
        "overall_spo2_mean_pct": round(float(df["spo2_pct"].mean()), 1),
        "overall_pulse_range_bpm": [int(df["pulse_bpm"].min()), int(df["pulse_bpm"].max())],
        "overall_pulse_mean_bpm": round(float(df["pulse_bpm"].mean()), 1),
        "segment_summaries": seg_stats,
        "detected_episodes": det_info["episodes"],
    }
    allowed = build_allowed_numbers(sessions, df, det_info["episodes"], seg_stats)
    return facts, allowed


def build_allowed_numbers(
    sessions: list[dict],
    df: pd.DataFrame,
    episodes: list[dict],
    seg_stats: list[dict] | None = None,
) -> set[float]:
    nums: set[float] = {
        0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 10.0, 30.0, 50.0, 90.0, 95.0, 100.0,
        2026.0, 10.0, 11.0, 17.0, 28.0, 303.0, 110.0,
        float(len(sessions)), float(len(df)),
    }
    for s in sessions:
        nums.add(float(s["duration_seconds"]))
        nums.add(float(s["heart_rate_bpm"]))
        nums.add(float(round(s["heart_rate_bpm"])))
        nums.add(float(round(s["heart_rate_bpm"], 1)))
        for tok in re.findall(r"\d+", s["timestamp_start_vn"] + " " + s["session_id"]):
            nums.add(float(int(tok)))
    for col in ("spo2_pct", "pulse_bpm", "segment_id"):
        for v in df[col].unique():
            nums.add(float(v))
    for ts in df["timestamp_vn"].iloc[::1].tolist():
        for tok in re.findall(r"\d+", ts):
            nums.add(float(int(tok)))
    nums.add(round(float(df["spo2_pct"].mean()), 1))
    nums.add(float(round(df["spo2_pct"].mean())))
    nums.add(round(float(df["pulse_bpm"].mean()), 1))
    nums.add(float(round(df["pulse_bpm"].mean())))
    for st in (seg_stats or []):
        for k, v in st.items():
            if isinstance(v, (int, float)):
                nums.add(float(v))
                nums.add(float(round(v)))
    for ep in episodes:
        for k in ("segment_id", "start_idx", "end_idx", "length", "spo2_min", "spo2_max", "pulse_min", "pulse_max"):
            nums.add(float(ep[k]))
    return nums


def build_hybrid_prompt(facts: dict, suite_name: str) -> str:
    return (
        f"Dataset: {suite_name} (Magene H303 + Yuwell YX110, NO EEG).\n"
        "Verified telemetry & anomaly detector JSON:\n"
        f"{json.dumps(facts, indent=2, ensure_ascii=False)}\n\n"
        "Write a concise, clear physiological monitoring report in English (max 180 words) covering:\n"
        "1) Overall summary of H303 sessions and YX110 SpO2/pulse measurements.\n"
        "2) Trends across segments.\n"
        "3) Specific anomalies detected (distinguishing sustained episodes, transient sensor artifacts, and HR=0 session; or explicitly state zero YX110 anomalies if detected_episodes is empty).\n"
        "4) Brief recommendation.\n"
        "Strict rule: Only state numbers that appear verbatim in the JSON above. Never invent or guess any number."
    )


def score_report_numbers(text: str, allowed: set[float]) -> dict:
    """Count numbers in generated text and flag any physiological/statistical numbers absent from allowed set."""
    # Strip identifiers like H303, YX110, SpO2, UTC+7, and markdown list bullets like '1. '
    cleaned = re.sub(r"\b(H303|YX110|SpO2|SpO₂|UTC\+7|2026\d{4}_\d{6})\b", " ", text)
    cleaned = re.sub(r"(?m)^\s*\d+[.)]\s+", "", cleaned)
    # Strip timestamp HH:MM(:SS) tokens only when matched inside verified timestamps, else check raw parts
    raw_nums = re.findall(r"\b\d+(?:\.\d+)?\b", cleaned)
    matched = 0
    unmatched = []
    for tok in raw_nums:
        val = float(tok)
        if any(abs(val - a) <= 0.15 for a in allowed):
            matched += 1
        else:
            unmatched.append(tok)
    return {
        "total_numbers": len(raw_nums),
        "matched_numbers": matched,
        "fabricated_numbers": unmatched,
        "fabricated_count": len(unmatched),
        "numeric_accuracy_pct": round(matched / len(raw_nums) * 100, 1) if raw_nums else 100.0,
    }


def score_events_in_report(text: str, suite_name: str) -> dict:
    low = text.lower()
    checks = {
        "mentions_hr0_session": ("20261117_222419" in low or "0 bpm" in low or "hr=0" in low or "hr = 0" in low or "heart rate of 0" in low or "heart rate 0" in low),
    }
    if suite_name == "Suite A":
        checks["states_normal_yx110"] = (
            "no anomal" in low or "zero" in low or "none" in low or "normal" in low or "within normal" in low
        ) and not ("tachycardia" in low and "detected" in low)
        return checks

    checks.update({
        "mentions_tachycardia": any(k in low for k in ("tachycardia", "128", "118", "elevated pulse", "high pulse")),
        "mentions_bradycardia": any(k in low for k in ("bradycardia", "42", "46", "low pulse")),
        "mentions_mild_hypoxemia": any(k in low for k in ("91%", "91", "93%", "hypoxemia", "below 95")),
        "mentions_severe_desat": any(k in low for k in ("87%", "87", "88%", "89%", "severe")),
        "mentions_artifacts": any(k in low for k in ("artifact", "transient", "glitch", "165", "82%", "spike")),
    })
    checks["events_found"] = sum(1 for v in checks.values() if v)
    checks["events_total"] = 6
    return checks


def run_llms(sessions: list[dict], df_a: pd.DataFrame, info_a: dict, df_b: pd.DataFrame, info_b: dict) -> dict:
    torch.set_num_threads(os.cpu_count() or 4)
    standalone_prompt, allowed_standalone = build_compact_timeseries_prompt(sessions, df_b)
    facts_a, allowed_a = build_verified_facts(sessions, df_a, info_a)
    facts_b, allowed_b = build_verified_facts(sessions, df_b, info_b)
    hybrid_prompt_a = build_hybrid_prompt(facts_a, "Suite A (Real Unmodified AWS Data)")
    hybrid_prompt_b = build_hybrid_prompt(facts_b, "Suite B (Real AWS Data + Anomaly Checkpoints)")

    all_reports = {}
    llm_summary = []

    for model_id in LLM_MODELS:
        print(f"[LLM] Loading {model_id}...", flush=True)
        t_load = time.perf_counter()
        tok = AutoTokenizer.from_pretrained(model_id)
        model = AutoModelForCausalLM.from_pretrained(model_id, dtype=torch.float32)
        model.eval()
        load_s = round(time.perf_counter() - t_load, 2)
        print(f"[LLM] Loaded {model_id} in {load_s}s", flush=True)

        model_results = {"load_s": load_s, "runs": {}}
        jobs = [
            ("standalone_suite_b", standalone_prompt, allowed_standalone, "Suite B"),
            ("hybrid_suite_a", hybrid_prompt_a, allowed_a, "Suite A"),
            ("hybrid_suite_b", hybrid_prompt_b, allowed_b, "Suite B"),
        ]
        for run_key, user_prompt, allowed, suite_lbl in jobs:
            messages = [
                {"role": "system", "content": "You are a precise clinical physiology data analyst. Follow instructions strictly and never fabricate numbers."},
                {"role": "user", "content": user_prompt},
            ]
            text_in = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tok(text_in, return_tensors="pt")
            t_gen = time.perf_counter()
            with torch.no_grad():
                out = model.generate(
                    **inputs,
                    max_new_tokens=220,
                    do_sample=False,
                    pad_token_id=tok.eos_token_id,
                )
            gen_s = round(time.perf_counter() - t_gen, 2)
            gen_ids = out[0][inputs["input_ids"].shape[1]:]
            reply = tok.decode(gen_ids, skip_special_tokens=True).strip()

            num_score = score_report_numbers(reply, allowed)
            evt_score = score_events_in_report(reply, suite_lbl)
            print(f"  [{model_id} | {run_key}] {gen_s}s | fab={num_score['fabricated_count']} | evt={evt_score}", flush=True)
            model_results["runs"][run_key] = {
                "gen_s": gen_s,
                "tokens_generated": int(len(gen_ids)),
                "report": reply,
                "numeric_score": num_score,
                "event_score": evt_score,
            }
            llm_summary.append({
                "model": model_id,
                "mode": run_key,
                "load_s": load_s,
                "gen_s": gen_s,
                "tokens_generated": int(len(gen_ids)),
                **num_score,
                "event_score": evt_score,
            })

        all_reports[model_id] = model_results
        del model, tok
        gc.collect()

    return {"summary": llm_summary, "reports": all_reports}


def plot_comparison(df_b: pd.DataFrame, flags_map: dict[str, np.ndarray], checkpoints: list[dict]) -> None:
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    x = df_b["idx"].to_numpy()

    fig, axes = plt.subplots(2, 1, figsize=(13, 7.5), sharex=True, gridspec_kw={"height_ratios": [1, 1]})
    colors = {
        "Clinical-Rules + MAD": "#16a34a",
        "Isolation Forest": "#ea580c",
        "Local Outlier Factor": "#9333ea",
        "Chronos-Bolt-Tiny": "#2563eb",
    }

    # Shade injected anomaly intervals and segment boundaries
    for seg_id, grp in df_b.groupby("segment_id"):
        if seg_id > 1:
            for ax in axes:
                ax.axvline(grp["idx"].iloc[0] - 0.5, color="#94a3b8", linestyle="--", linewidth=0.8)
    for cp in checkpoints:
        for ax in axes:
            ax.axvspan(cp["start_idx"] - 0.5, cp["end_idx"] + 0.5, color="#fecaca", alpha=0.45)

    axes[0].plot(x, df_b["pulse_bpm"], color="#0f172a", linewidth=1.2, label="Pulse (BPM)")
    axes[0].axhline(100, color="#dc2626", linestyle=":", linewidth=0.9, label="Thresholds (50 / 100 BPM)")
    axes[0].axhline(50, color="#dc2626", linestyle=":", linewidth=0.9)
    axes[0].set_ylabel("Pulse (BPM)")
    axes[0].set_title("Suite B (543 real YX110 rows + 6 labeled checkpoints): Pulse & SpO2 Anomaly Flags")

    axes[1].plot(x, df_b["spo2_pct"], color="#0f172a", linewidth=1.2, label="SpO2 (%)")
    axes[1].axhline(95, color="#dc2626", linestyle=":", linewidth=0.9, label="Threshold (< 95%)")
    axes[1].axhline(90, color="#991b1b", linestyle="-.", linewidth=0.8, label="Severe (< 90%)")
    axes[1].set_ylabel("SpO2 (%)")
    axes[1].set_xlabel("Chronological Sample Index (Segments 1-4 separated by dashed lines; Seg 4 = Normal Control)")

    offsets = [-4, -2, 2, 4]
    for (name, flags), dy in zip(flags_map.items(), offsets):
        idx_f = x[flags]
        axes[0].scatter(idx_f, df_b.loc[flags, "pulse_bpm"] + dy * 0.6, s=22, color=colors[name], label=f"{name} ({len(idx_f)} flags)", alpha=0.85, zorder=5)
        axes[1].scatter(idx_f, df_b.loc[flags, "spo2_pct"] + dy * 0.15, s=22, color=colors[name], alpha=0.85, zorder=5)

    axes[0].legend(loc="upper right", fontsize=8, ncol=2)
    axes[1].legend(loc="lower left", fontsize=8)
    axes[0].grid(alpha=0.25)
    axes[1].grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "anomaly_detection_comparison.png", dpi=160)
    plt.close(fig)


def main():
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    print("1. Exporting real AWS H303 + YX110 data (no EEG)...", flush=True)
    sessions, df_a = export_aws_data()
    print(f"   Exported {len(sessions)} sessions, {len(df_a)} YX110 measurements across {df_a['segment_id'].nunique()} segments.", flush=True)

    print("2. Building Suite B with 6 labeled anomaly checkpoints...", flush=True)
    df_b, checkpoints = build_suite_b(df_a)

    print("3. Loading Chronos-Bolt-Tiny & running 4 time-series detectors...", flush=True)
    chronos_pipe, chronos_load_s = load_chronos_pipeline()
    print(f"   Loaded amazon/chronos-bolt-tiny in {chronos_load_s:.2f}s", flush=True)

    flags_rule_a, info_rule_a = detect_clinical_rules_mad(df_a, sessions)
    flags_rule_b, info_rule_b = detect_clinical_rules_mad(df_b, sessions)

    flags_if_a, info_if_a = detect_isolation_forest(df_a)
    flags_if_b, info_if_b = detect_isolation_forest(df_b)

    flags_lof_a, info_lof_a = detect_lof(df_a)
    flags_lof_b, info_lof_b = detect_lof(df_b)

    flags_ch_a, info_ch_a = detect_chronos(df_a, chronos_pipe)
    flags_ch_b, info_ch_b = detect_chronos(df_b, chronos_pipe)

    del chronos_pipe
    gc.collect()

    detector_metrics = [
        score_detector("Clinical-Rules + Rolling-MAD", True, flags_rule_a, info_rule_a["runtime_s"], df_b, flags_rule_b, info_rule_b["runtime_s"], checkpoints),
        score_detector("Isolation Forest (sklearn)", False, flags_if_a, info_if_a["runtime_s"], df_b, flags_if_b, info_if_b["runtime_s"], checkpoints),
        score_detector("Local Outlier Factor (sklearn)", False, flags_lof_a, info_lof_a["runtime_s"], df_b, flags_lof_b, info_lof_b["runtime_s"], checkpoints),
        score_detector("Chronos-Bolt-Tiny (Amazon)", False, flags_ch_a, info_ch_a["runtime_s"], df_b, flags_ch_b, info_ch_b["runtime_s"], checkpoints),
    ]
    for row in detector_metrics:
        print("  [Detector]", row["model"], "| SuiteA_FP:", row["suite_a_false_alarms"], "| F1:", row["suite_b_f1"], "| Events:", row["total_events_detected_of_6"], "/6 | Seg4_FP:", row["seg4_normal_false_alarms"], flush=True)

    plot_comparison(
        df_b,
        {
            "Clinical-Rules + MAD": flags_rule_b,
            "Isolation Forest": flags_if_b,
            "Local Outlier Factor": flags_lof_b,
            "Chronos-Bolt-Tiny": flags_ch_b,
        },
        checkpoints,
    )

    print("4. Running 3 open-weight LLMs (Standalone & Hybrid modes)...", flush=True)
    llm_res = run_llms(sessions, df_a, info_rule_a, df_b, info_rule_b)

    metrics_bundle = {
        "generated_at": datetime.now(VN_TZ).isoformat(timespec="seconds"),
        "dataset": {
            "sessions_count": len(sessions),
            "measurements_count": len(df_a),
            "segments": int(df_a["segment_id"].nunique()),
            "suite_a_spo2_min": int(df_a["spo2_pct"].min()),
            "suite_a_spo2_max": int(df_a["spo2_pct"].max()),
            "suite_a_pulse_min": int(df_a["pulse_bpm"].min()),
            "suite_a_pulse_max": int(df_a["pulse_bpm"].max()),
            "suite_b_anomaly_points": int((df_b["label"] == "anomaly").sum()),
        },
        "chronos_load_s": round(chronos_load_s, 2),
        "detectors": detector_metrics,
        "clinical_episodes_suite_a": info_rule_a["episodes"],
        "clinical_episodes_suite_b": info_rule_b["episodes"],
        "llm_summary": llm_res["summary"],
    }
    (RESULTS_DIR / "benchmark_metrics.json").write_text(json.dumps(metrics_bundle, indent=2, ensure_ascii=False))
    (RESULTS_DIR / "generated_reports.json").write_text(json.dumps(llm_res["reports"], indent=2, ensure_ascii=False))
    print("DONE! Saved results to", RESULTS_DIR, flush=True)


if __name__ == "__main__":
    main()

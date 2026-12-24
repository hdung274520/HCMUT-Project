"""Builds the end-of-session summary in the shape of 04_Data/schemas/active_session_schema.json."""

import statistics

# Per-channel feature layout from features.py: indices 5..9 are relative delta, theta, alpha, beta, gamma.
REL = {"delta": 5, "theta": 6, "alpha": 7, "beta": 8}
PER_CHANNEL = 18


def _mean(values):
    return round(statistics.fmean(values), 1) if values else None


def summarize(session_id, session_type, start, end, devices, h303_bpm, ppg_bpm, rmssd_ms, eeg_rows,
              yx110_pulse=None, yx110_spo2=None):
    """start/end: aware datetimes. eeg_rows: lists of 72 features, None for a rejected channel. Returns a dict for POST /sessions."""
    if h303_bpm:
        hr_vals, hr_source = h303_bpm, "magene_h303"
    elif ppg_bpm:
        hr_vals, hr_source = ppg_bpm, "muse2_ppg"
    elif yx110_pulse:
        hr_vals, hr_source = yx110_pulse, "yuwell_yx110"
    else:
        hr_vals, hr_source = [], "muse2_ppg"
    vitals = {
        "heart_rate_bpm": _mean(hr_vals) or 0,
        # shortcut: H303 RR arrives at a fixed 2 Hz with repeated values, so this RMSSD is not
        # a true HRV yet; replace once beat-to-beat RR is confirmed or PPG HRV exists.
        "hrv_ms": _mean(rmssd_ms) or 0,
        "heart_rate_source": hr_source,
    }
    if yx110_spo2:
        vitals["spo2_pct"] = _mean(yx110_spo2)
    eeg = {}
    for band, i in REL.items():
        values = [v for row in eeg_rows for ch in range(4) if (v := row[ch * PER_CHANNEL + i]) is not None]
        eeg[band] = round(statistics.fmean(values), 4) if values else 0
    return {
        "metadata": {
            "session_id": session_id,
            "session_type": session_type,
            "devices": sorted(d for d in devices if d in ("muse2", "magene_h303", "yuwell_yx110")),
            "timestamp_start": start.isoformat(timespec="seconds"),
            "timestamp_end": end.isoformat(timespec="seconds"),
            "duration_seconds": int((end - start).total_seconds()),
            "user_context": {},
        },
        "summary_insights": {
            "overall_score": 0,  # shortcut: no scoring model yet, 0 = not computed
            "average_vitals": vitals,
            "average_eeg": eeg,
            "ai_summary_bullets": [],
        },
        "cognitive_states": {"state_distribution": {}, "state_blocks": []},
    }

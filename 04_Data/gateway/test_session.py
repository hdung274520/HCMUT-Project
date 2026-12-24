import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jsonschema

from session import summarize

SCHEMA = json.loads((Path(__file__).parent.parent / "schemas/active_session_schema.json").read_text())
START = datetime(2026, 10, 28, 14, 0, tzinfo=timezone.utc)


def test_summary_matches_schema_and_prefers_h303():
    s = summarize("x", "meditation", START, START + timedelta(minutes=10), {"muse2", "magene_h303", "yuwell_yx110"},
                  [70, 72], [60], [6.0], [[0.25] * 72], [74], [98, 99])
    jsonschema.validate(s, SCHEMA)
    v = s["summary_insights"]["average_vitals"]
    assert v["heart_rate_bpm"] == 71 and v["heart_rate_source"] == "magene_h303"
    assert v["spo2_pct"] == 98.5
    assert s["metadata"]["duration_seconds"] == 600
    assert s["metadata"]["devices"] == ["magene_h303", "muse2", "yuwell_yx110"]


def test_empty_session_still_valid():
    s = summarize("x", "focus", START, START, set(), [], [65], [], [])
    jsonschema.validate(s, SCHEMA)
    assert s["summary_insights"]["average_vitals"]["heart_rate_source"] == "muse2_ppg"


def test_yx110_only_session_valid():
    s = summarize("y", "meditation", START, START + timedelta(minutes=5), {"yuwell_yx110"},
                  [], [], [], [], [72, 74], [98, 99])
    jsonschema.validate(s, SCHEMA)
    v = s["summary_insights"]["average_vitals"]
    assert v["heart_rate_bpm"] == 73 and v["heart_rate_source"] == "yuwell_yx110"
    assert v["spo2_pct"] == 98.5
    assert s["metadata"]["devices"] == ["yuwell_yx110"]


def test_rejected_eeg_channels_stay_out_of_the_average():
    good, bad = [0.25] * 72, [None] * 18 + [0.25] * 54
    s = summarize("z", "focus", START, START, {"muse2"}, [70], [], [], [good, bad])
    assert s["summary_insights"]["average_eeg"]["alpha"] == 0.25
    s = summarize("z", "focus", START, START, {"muse2"}, [70], [], [], [[None] * 72])
    jsonschema.validate(s, SCHEMA)
    assert s["summary_insights"]["average_eeg"]["alpha"] == 0

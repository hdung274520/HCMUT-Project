import json

import numpy as np

import analyze_rest_math as a


def _packet(channel, values):
    bits = 0
    for v in values:
        bits = bits << 12 | int(round(v / 0.48828125)) + 2048
    uuid = next(u for u, s in a.SENSORS.items() if s == channel)
    return {"uuid": uuid, "raw_hex": (bytes(2) + bits.to_bytes(18, "big")).hex()}


def test_alpha_at_rest_beta_in_math_and_blink_rejected(tmp_path):
    rows, rng = [], np.random.default_rng(0)
    for phase, hz in [("settle", 10), ("rest", 10), ("math", 20), ("done", None)]:
        rows.append({"phase": phase})
        if hz is None:
            continue
        t = np.arange(12 * 640) / a.EEG_HZ  # 30 s
        for ch in a.CHANNELS:
            x = 20 * np.sin(2 * np.pi * hz * t) + rng.normal(0, 2, t.size)
            if phase == "rest" and ch == "eeg_af7":
                x[12 * a.EEG_HZ] = 800  # one blink
            rows += [_packet(ch, x[i:i + 12]) for i in range(0, t.size, 12)]
    path = tmp_path / "muse_x.jsonl"
    path.write_text("".join(json.dumps(r) + "\n" for r in rows) + '{"half')

    a.main(path)
    out = tmp_path / "results_muse_x"
    assert {p.name for p in out.iterdir()} == {"windows.csv", "blocks.csv", "comparison.png", "summary.md"}

    windows = list(a.windows(a.load_blocks(path)))
    assert len(windows) == 2 * 5 * 4  # 2 phases x 5 windows x 4 channels
    assert [(w["phase"], w["channel"]) for w in windows if not w["kept"]] == [("rest", "AF7")]
    blocks = a.summarize(windows)
    for group in a.GROUPS:
        (rest, math), = a.differences(blocks, group, "engagement")
        assert math > 1 > rest

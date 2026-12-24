"""
Compares "rest" with "mental arithmetic" in one recording made with record_rest_math.py,
using the gateway's own EEG features (../gateway/features.py).

Usage (needs numpy, scipy, matplotlib):
    python analyze_rest_math.py muse_X.jsonl [OUT_DIR]     # default: results_muse_X/ next to the file
Writes windows.csv, blocks.csv, comparison.png and summary.md.
"""

import csv
import json
import sys
from pathlib import Path

import numpy as np

from decode import SENSORS, decode_eeg

sys.path.insert(0, str(Path(__file__).parent.parent / "gateway"))
from features import EEG_HZ, eeg_features  # noqa: E402

CHANNELS = ("eeg_tp9", "eeg_af7", "eeg_af8", "eeg_tp10")
GROUPS = {"sau tai (TP9, TP10)": (0, 3), "trán (AF7, AF8)": (1, 2)}
METRICS = {"engagement": "Beta / (Alpha + Theta)", "theta_alpha": "Theta / Alpha"}
TRIM_S, WINDOW_S = 10, 4
# shortcut: fixed amplitude limit for blinks and movement, tune it if a clean recording loses many windows
MAX_UV = 150


def load_blocks(path):
    """[(phase, samples per channel)] in file order; packet loss is ignored."""
    blocks = []
    for line in open(path, encoding="utf-8"):
        try:
            row = json.loads(line)
        except ValueError:
            continue  # a half-written last line after a crash
        if "phase" in row:
            blocks.append((row["phase"], [[] for _ in CHANNELS]))
        elif blocks and SENSORS.get(row.get("uuid")) in CHANNELS:
            samples = decode_eeg(bytes.fromhex(row["raw_hex"]))["samples_uv"]
            blocks[-1][1][CHANNELS.index(SENSORS[row["uuid"]])].extend(samples)
    return blocks


def windows(blocks):
    """One row per 4 s window and channel of every rest/math block."""
    size, count = WINDOW_S * EEG_HZ, {"rest": 0, "math": 0}
    for phase, data in blocks:
        if phase not in count:
            continue
        count[phase] += 1
        n = min(len(c) for c in data)
        for start in range(TRIM_S * EEG_HZ, n - size + 1, size):
            w = np.array([c[start:start + size] for c in data])
            feats = np.reshape(eeg_features(w), (4, 18))
            for ch, name in enumerate(CHANNELS):
                delta, theta, alpha, beta = feats[ch, 5:9]
                spread = np.abs(w[ch] - np.median(w[ch])).max()
                yield {"pair": count[phase], "phase": phase, "channel": name[4:].upper(),
                       "start_s": start / EEG_HZ, "kept": int(0 < spread <= MAX_UV),
                       "delta": delta, "theta": theta, "alpha": alpha, "beta": beta,
                       "engagement": beta / (alpha + theta), "theta_alpha": theta / alpha}


def summarize(rows):
    """Median of the kept windows per (pair, phase, channel group)."""
    out = []
    for pair in sorted({r["pair"] for r in rows}):
        for phase in ("rest", "math"):
            for group, idx in GROUPS.items():
                names = [CHANNELS[i][4:].upper() for i in idx]
                sel = [r for r in rows if (r["pair"], r["phase"]) == (pair, phase) and r["channel"] in names]
                if not sel:
                    continue
                kept = [r for r in sel if r["kept"]]
                out.append({"pair": pair, "phase": phase, "group": group,
                            "windows": len(sel), "kept": len(kept),
                            **{m: float(np.median([r[m] for r in kept])) if kept else None for m in METRICS}})
    return out


def differences(blocks, group, metric):
    """[(rest, math)] for the pairs that have usable data in both phases."""
    value = {(b["pair"], b["phase"]): b[metric] for b in blocks if b["group"] == group}
    return [(value[p, "rest"], value[p, "math"]) for p in sorted({k[0] for k in value})
            if value.get((p, "rest")) is not None and value.get((p, "math")) is not None]


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8-sig") as f:  # BOM so Excel shows Vietnamese
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def plot(blocks, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(len(METRICS), len(GROUPS), figsize=(10, 7), squeeze=False)
    for i, (metric, label) in enumerate(METRICS.items()):
        for j, group in enumerate(GROUPS):
            ax, pairs = axes[i][j], differences(blocks, group, metric)
            x = np.arange(len(pairs))
            ax.bar(x - 0.2, [p[0] for p in pairs], 0.4, label="Nghỉ", color="#2a78d6")
            ax.bar(x + 0.2, [p[1] for p in pairs], 0.4, label="Tính nhẩm", color="#eb6834")
            ax.set_xticks(x, [f"Lượt {k + 1}" for k in x])
            ax.set_title(f"{label} – {group}", fontsize=11)
    axes[0][0].legend()
    fig.tight_layout()
    fig.savefig(path, dpi=150)


def report(source, rows, blocks, complete):
    lines = [f"# Nghỉ so với tính nhẩm – {source}", ""]
    if not complete:
        lines += ["**Cảnh báo: file không có mốc kết thúc, buổi đo chưa chạy hết.**", ""]
    rejected = 100 * (1 - sum(r["kept"] for r in rows) / len(rows))
    lines += [f"Cửa sổ {WINDOW_S} s, bỏ {TRIM_S} s đầu mỗi pha, loại cửa sổ lệch quá {MAX_UV} µV "
              f"khỏi trung vị: **{rejected:.1f}%** bị loại.", "",
              "| Chỉ số | Vùng | Nghỉ | Tính nhẩm | Số lượt tăng khi tính nhẩm |",
              "|---|---|---:|---:|---:|"]
    for metric, label in METRICS.items():
        for group in GROUPS:
            pairs = differences(blocks, group, metric)
            if not pairs:
                lines.append(f"| {label} | {group} | – | – | không đủ dữ liệu |")
                continue
            rest, math = (float(np.mean(v)) for v in zip(*pairs))
            up = sum(m > r for r, m in pairs)
            lines.append(f"| {label} | {group} | {rest:.3f} | {math:.3f} | {up}/{len(pairs)} |")
    lines += ["", "Giới hạn: một người, một buổi đo, rất ít lượt nên không kiểm định thống kê. "
                  "Chỉ kết luận được xu hướng trong buổi này."]
    return "\n".join(lines) + "\n"


def main(path, out_dir=None):
    path = Path(path)
    out_dir = Path(out_dir) if out_dir else path.parent / f"results_{path.stem}"
    loaded = load_blocks(path)
    rows = list(windows(loaded))
    if {r["phase"] for r in rows} != {"rest", "math"}:
        sys.exit("File chưa có đủ cả pha nghỉ và pha tính nhẩm (mỗi pha cần hơn 14 giây).")
    blocks = summarize(rows)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_csv(out_dir / "windows.csv", rows)
    write_csv(out_dir / "blocks.csv", blocks)
    plot(blocks, out_dir / "comparison.png")
    text = report(path.name, rows, blocks, complete=loaded[-1][0] == "done")
    (out_dir / "summary.md").write_text(text, encoding="utf-8")
    print(text, f"Kết quả ở: {out_dir}", sep="\n")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    main(*sys.argv[1:])

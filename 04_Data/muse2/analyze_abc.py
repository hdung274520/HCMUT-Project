"""
Compares the three phases of recordings made with Cuongfx/EEG_Software_MUSE2 (CSV with
Timestamp,TP9,AF7,AF8,TP10): A = relax, B = break, C = N-back game, using the same window
rules and EEG features as analyze_rest_math.py.

Usage (needs numpy, scipy, matplotlib):
    python analyze_abc.py OUT_DIR P300_..._A_B_C.csv [more.csv ...]
Writes phases.csv and abc.png.
"""

import sys
from pathlib import Path

import numpy as np

from analyze_rest_math import EEG_HZ, GROUPS, MAX_UV, TRIM_S, WINDOW_S, eeg_features, write_csv

PHASES = ("A thư giãn", "B nghỉ", "C N-back")
# shortcut: the files carry no markers; 5 min per phase was read off where the signal changes
PHASE_S = 300
METRICS = {"alpha": "Alpha tương đối", "engagement": "Beta / (Alpha + Theta)", "theta_alpha": "Theta / Alpha"}


def phase_rows(x, phase_s=PHASE_S):
    """x: (4, n) in uV. One row per (phase, channel group): medians of the kept windows."""
    size = WINDOW_S * EEG_HZ
    for p, phase in enumerate(PHASES):
        kept, total = {g: [] for g in GROUPS}, 0
        for start in range((p * phase_s + TRIM_S) * EEG_HZ, min((p + 1) * phase_s * EEG_HZ, x.shape[1]) - size + 1, size):
            w = x[:, start:start + size]
            feats = np.reshape(eeg_features(w), (4, 18))
            total += 1
            for group, channels in GROUPS.items():
                for ch in channels:
                    if 0 < np.abs(w[ch] - np.median(w[ch])).max() <= MAX_UV:
                        _, theta, alpha, beta = feats[ch, 5:9]
                        kept[group].append((alpha, beta / (alpha + theta), theta / alpha))
        for group, values in kept.items():
            if values:
                yield {"phase": phase, "group": group, "kept_pct": round(100 * len(values) / (2 * total), 1),
                       **dict(zip(METRICS, np.round(np.median(values, axis=0), 3).tolist()))}


def plot(rows, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    subjects = sorted({r["subject"] for r in rows})
    fig, axes = plt.subplots(len(METRICS), len(GROUPS), figsize=(10, 9), squeeze=False)
    for i, (metric, label) in enumerate(METRICS.items()):
        for j, group in enumerate(GROUPS):
            ax = axes[i][j]
            for k, (subject, color) in enumerate(zip(subjects, ("#2a78d6", "#eb6834", "#1baf7a", "#eda100"))):
                value = {r["phase"]: r[metric] for r in rows if r["subject"] == subject and r["group"] == group}
                ax.plot(PHASES, [value.get(p, np.nan) for p in PHASES], "os^D"[k % 4] + "-", color=color, label=subject)
            ax.set_title(f"{label} – {group}", fontsize=11)
            ax.set_ylim(bottom=0)
    axes[0][0].legend()
    fig.tight_layout()
    fig.savefig(path, dpi=150)


def main(out_dir, *files):
    rows = []
    for f in map(Path, files):
        if not f.stem.endswith("A_B_C"):
            sys.exit(f"{f.name}: chỉ hỗ trợ thứ tự pha A_B_C")
        x = np.loadtxt(f, delimiter=",", skiprows=1, usecols=(1, 2, 3, 4)).T
        rows += [{"subject": f.name.split("_")[0], **r} for r in phase_rows(x)]
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    write_csv(out / "phases.csv", rows)
    plot(rows, out / "abc.png")
    for r in rows:
        print(*r.values(), sep=" | ")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])

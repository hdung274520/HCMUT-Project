import numpy as np

import analyze_abc as a


def test_phases_are_cut_in_order():
    t = np.arange(30 * a.EEG_HZ) / a.EEG_HZ  # three 30 s phases: alpha, beta, theta
    x = np.concatenate([20 * np.sin(2 * np.pi * hz * t) for hz in (10, 20, 6)])
    rows = list(a.phase_rows(np.tile(x, (4, 1)), phase_s=30))
    behind = {r["phase"]: r for r in rows if r["group"].startswith("sau tai")}
    a_, b, c = (behind[p] for p in a.PHASES)
    assert a_["alpha"] > 0.9 and b["engagement"] > 10 and c["theta_alpha"] > 10
    assert all(r["kept_pct"] == 100 for r in rows)

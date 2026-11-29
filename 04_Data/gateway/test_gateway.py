from datetime import datetime, timedelta, timezone

import gateway
from session import summarize

START = datetime(2026, 11, 17, 15, 24, 19, tzinfo=timezone.utc)


def test_save_summary_skips_zero_hr(tmp_path):
    q = gateway.Queue(tmp_path / "queue.db")
    summary = summarize(
        "20261117_222419", "meditation", START, START + timedelta(seconds=50),
        {"muse2", "magene_h303"}, [], [], [], [],
    )
    assert gateway.save_summary(q, tmp_path, summary) is False
    assert not (tmp_path / "20261117_222419_summary.json").exists()
    assert q.db.execute("SELECT COUNT(*) FROM queue").fetchone()[0] == 0


def test_save_summary_writes_valid_hr(tmp_path):
    q = gateway.Queue(tmp_path / "queue.db")
    summary = summarize(
        "20261117_222516", "meditation", START, START + timedelta(minutes=3),
        {"magene_h303", "muse2"}, [66.4], [], [8.3], [],
    )
    assert gateway.save_summary(q, tmp_path, summary) is True
    assert (tmp_path / "20261117_222516_summary.json").exists()
    assert q.db.execute("SELECT kind, sent FROM queue").fetchall() == [("session", 0)]


def test_raw_ignores_packets_after_close(tmp_path, monkeypatch):
    monkeypatch.setattr(gateway, "raw_file", None)
    gateway.raw("muse2", "u", b"\x01\x02")

    raw_path = tmp_path / "session.jsonl"
    f = open(raw_path, "w")
    monkeypatch.setattr(gateway, "raw_file", f)
    gateway.raw("magene_h303", "00002a37", b"\x16\x4e")
    f.close()

    # Notifications arriving during bleak disconnect after file close must be ignored cleanly.
    gateway.raw("magene_h303", "00002a37", b"\x16\x4f")
    assert len(raw_path.read_text().splitlines()) == 1

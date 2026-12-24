"""
Ghi EEG tu Muse 2 cho thi nghiem "nghi" so voi "tinh nham" (khoang 13 phut).
Chi can dung file nay, khong can file nao khac trong du an.

    pip install bleak
    python record_rest_math.py

Xong se co file muse_<ngay_gio>.jsonl canh script: gui file do lai.
File luu goi BLE tho giong dinh dang cua gateway.py, them cac dong danh dau pha.
"""

import asyncio
import json
import statistics
import sys
from datetime import datetime, timezone
from pathlib import Path

from bleak import BleakClient, BleakScanner

UUID = "273e{:04x}-4c4d-454d-96be-f03bac821358"
CONTROL = UUID.format(0x0001)
EEG = {UUID.format(n): name for n, name in zip((3, 4, 5, 6), ("TP9", "AF7", "AF8", "TP10"))}
MATH_STARTS = (1000, 900, 800)
PHASES = [("settle", 60, "Ngoi yen, tha long, mo mat.")]
for start in MATH_STARTS:
    PHASES += [("rest", 120, "NGHI: mo mat nhin mot diem, khong nghi gi nhieu."),
               ("math", 120, f"TINH NHAM: {start} tru 7 lien tiep, tinh trong dau, KHONG noi, mo mat.")]

recent = {name: [] for name in EEG.values()}  # last samples per channel, for the signal check
packets = {name: 0 for name in EEG.values()}
out = None


def write(row):
    if out and not out.closed:
        out.write(json.dumps({"t": datetime.now(timezone.utc).isoformat(), **row}) + "\n")


def on_data(characteristic, data):
    write({"device": "muse2", "uuid": characteristic.uuid, "raw_hex": bytes(data).hex()})
    if name := EEG.get(characteristic.uuid):
        packets[name] += 1
        bits = int.from_bytes(data[2:20], "big")
        samples = [(((bits >> (132 - 12 * i)) & 0xFFF) - 2048) * 0.48828125 for i in range(12)]
        recent[name] = (recent[name] + samples)[-512:]  # 2 s


async def command(client, cmd):
    await client.write_gatt_char(CONTROL, bytes([len(cmd) + 1]) + cmd.encode() + b"\n", response=False)
    await asyncio.sleep(0.2)


async def check_signal(client):
    """Repeat until the user accepts the electrode contact."""
    while True:
        await asyncio.sleep(3)
        if not client.is_connected:
            sys.exit("Mat ket noi Muse. Chay lai script.")
        # shortcut: a fixed 100 uV spread marks a bad contact, tune if good signals get flagged
        report = [f"{name} {'OK' if len(x) > 100 and 0 < statistics.pstdev(x) < 100 else 'CHUA TOT'}"
                  for name, x in recent.items()]
        print("Tin hieu:", " | ".join(report))
        answer = await asyncio.to_thread(input, "Enter = bat dau do, k + Enter = kiem tra lai: ")
        if answer.strip().lower() != "k":
            return


async def main():
    global out
    print("Dang tim Muse (bat Muse, tat app Muse tren dien thoai)...")
    device = await BleakScanner.find_device_by_filter(
        lambda d, _: bool(d.name and d.name.startswith("Muse")), timeout=30)
    if not device:
        sys.exit("Khong tim thay Muse. Kiem tra Bluetooth va pin roi chay lai.")
    async with BleakClient(device) as client:
        for uuid in [CONTROL, *EEG]:
            await client.start_notify(uuid, on_data if uuid in EEG else lambda *_: None)
        for cmd in ("h", "p50", "s", "d"):
            await command(client, cmd)
        print("Da ket noi. Deo sat tran va sau tai, vuot toc ra khoi dien cuc.")
        await check_signal(client)

        path = Path(__file__).parent / f"muse_{datetime.now():%Y%m%d_%H%M%S}.jsonl"
        out = open(path, "w")
        try:
            for phase, seconds, text in PHASES:
                write({"phase": phase})
                print(f"\a\n>>> {text}  ({seconds} giay)", flush=True)
                for left in range(seconds, 0, -1):
                    if not client.is_connected:
                        sys.exit(f"\nMat ket noi giua chung. Chay lai tu dau (file do dang: {path.name}).")
                    print(f"\r    con {left:3d} s ", end="", flush=True)
                    await asyncio.sleep(1)
            write({"phase": "done"})
        finally:
            out.close()
        await command(client, "h")
    print(f"\a\n\nXONG. So goi EEG moi kenh: {packets}\nGui lai file: {path}")


if __name__ == "__main__":
    asyncio.run(main())

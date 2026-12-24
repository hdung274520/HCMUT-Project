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
import threading
import tkinter as tk
from datetime import datetime, timezone
from pathlib import Path

from bleak import BleakClient, BleakScanner

UUID = "273e{:04x}-4c4d-454d-96be-f03bac821358"
CONTROL = UUID.format(0x0001)
EEG = {UUID.format(n): name for n, name in zip((3, 4, 5, 6), ("TP9", "AF7", "AF8", "TP10"))}
PHASES = [("settle", 60, "CHUẨN BỊ", "Ngồi yên, thả lỏng, mở mắt.")]
for start in (1000, 900, 800):
    PHASES += [("rest", 120, "NGHỈ", "Mở mắt nhìn một điểm, không suy nghĩ gì nhiều."),
               ("math", 120, "TÍNH NHẨM", f"Lấy {start} trừ 7 liên tiếp. Tính trong đầu, KHÔNG nói, mở mắt.")]

GUIDE = """HƯỚNG DẪN
1. Sạc Muse 2, bật máy. Bật Bluetooth máy tính, tắt app Muse trên điện thoại.
2. Đeo Muse: điện cực trán áp sát da, hai đầu gọng nằm sau tai, vén tóc ra.
3. Chờ cả 4 ô bên dưới chuyển xanh. Ô đỏ: chỉnh lại gọng, lau da hoặc làm ẩm nhẹ điện cực.
4. Ngồi chỗ yên tĩnh, bấm "Bắt đầu đo" rồi làm theo chữ lớn (bíp = đổi pha).
     NGHỈ: mở mắt nhìn một điểm.    TÍNH NHẨM: trừ 7 liên tiếp trong đầu.
5. Trong lúc đo: không nói, không nhai, không nghiến răng, hạn chế cử động.
6. Khi hiện "XONG": gửi lại file muse_....jsonl theo đường dẫn trên màn hình."""

# Written by the BLE thread, read by the window.
state = {"title": "ĐANG TÌM MUSE...", "text": "Bật Muse và tắt app Muse trên điện thoại.",
         "left": None, "phase": None, "ready": False}
recent = {name: [] for name in EEG.values()}  # last 2 s per channel, for the signal check
start_pressed = threading.Event()
out = None


def write(row):
    if out and not out.closed:
        out.write(json.dumps({"t": datetime.now(timezone.utc).isoformat(), **row}) + "\n")


def on_data(characteristic, data):
    write({"device": "muse2", "uuid": characteristic.uuid, "raw_hex": bytes(data).hex()})
    if name := EEG.get(characteristic.uuid):
        bits = int.from_bytes(data[2:20], "big")
        samples = [(((bits >> (132 - 12 * i)) & 0xFFF) - 2048) * 0.48828125 for i in range(12)]
        recent[name] = (recent[name] + samples)[-512:]


def contact_ok(samples):
    # shortcut: a fixed 100 uV spread marks a bad contact, tune if good signals get flagged
    return len(samples) > 100 and 0 < statistics.pstdev(samples) < 100


async def command(client, cmd):
    await client.write_gatt_char(CONTROL, bytes([len(cmd) + 1]) + cmd.encode() + b"\n", response=False)
    await asyncio.sleep(0.2)


async def record():
    global out
    device = await BleakScanner.find_device_by_filter(
        lambda d, _: bool(d.name and d.name.startswith("Muse")), timeout=30)
    if not device:
        raise RuntimeError("Không tìm thấy Muse. Kiểm tra Bluetooth và pin, rồi mở lại.")
    async with BleakClient(device) as client:
        for uuid in [CONTROL, *EEG]:
            await client.start_notify(uuid, on_data if uuid in EEG else lambda *_: None)
        for cmd in ("h", "p50", "s", "d"):
            await command(client, cmd)
        state.update(title="ĐÃ KẾT NỐI", ready=True,
                     text="Đợi 4 ô tín hiệu chuyển xanh rồi bấm Bắt đầu.")
        while not start_pressed.is_set():
            if not client.is_connected:
                raise RuntimeError("Mất kết nối Muse. Mở lại chương trình.")
            await asyncio.sleep(0.2)

        path = Path(__file__).parent / f"muse_{datetime.now():%Y%m%d_%H%M%S}.jsonl"
        out = open(path, "w", buffering=1)
        try:
            for phase, seconds, title, text in PHASES:
                write({"phase": phase})
                state.update(title=title, text=text, phase=phase)
                for left in range(seconds, 0, -1):
                    if not client.is_connected:
                        raise RuntimeError(f"Mất kết nối giữa chừng. Đo lại từ đầu (bỏ file {path.name}).")
                    state["left"] = left
                    await asyncio.sleep(1)
            write({"phase": "done"})
        finally:
            out.close()
        await command(client, "h")
    state.update(title="XONG", text=f"Gửi lại file này:\n{path}", left=None, phase="done")


def ble_thread():  # a separate thread also keeps bleak working next to a GUI on Windows
    try:
        asyncio.run(record())
    except Exception as exc:
        state.update(title="LỖI", text=str(exc) or repr(exc), left=None, ready=False, phase="error")


def main():
    root = tk.Tk()
    root.title("Đo EEG - Muse 2")
    root.geometry("820x640")
    title = tk.Label(root, font=("Arial", 40, "bold"))
    title.pack(pady=(30, 10))
    text = tk.Label(root, font=("Arial", 17), wraplength=700, justify="center")
    text.pack(padx=20)
    guide = tk.Label(root, text=GUIDE, font=("Arial", 13), justify="left")
    guide.pack(padx=20, pady=(15, 0))
    clock = tk.Label(root, font=("Arial", 64))
    clock.pack(expand=True)

    def start():
        start_pressed.set()
        button.config(state="disabled")
        guide.pack_forget()  # leave only the current task on screen while recording

    button = tk.Button(root, text="Bắt đầu đo (13 phút)", font=("Arial", 16), command=start, state="disabled")
    button.pack(pady=10)
    row = tk.Frame(root)
    row.pack(pady=(0, 20))
    lights = {name: tk.Label(row, width=12, font=("Arial", 12), fg="white") for name in EEG.values()}
    for light in lights.values():
        light.pack(side="left", padx=4)

    shown = [None]  # phase already announced with a beep

    def refresh():
        title.config(text=state["title"])
        text.config(text=state["text"])
        left = state["left"]
        clock.config(text=f"{left // 60}:{left % 60:02d}" if left else "")
        for name, light in lights.items():
            ok = contact_ok(recent[name])
            light.config(text=f"{name}: {'tốt' if ok else 'chưa tốt'}", bg="#15803d" if ok else "#b91c1c")
        if state["ready"] and not start_pressed.is_set():
            button.config(state="normal")
        if state["phase"] != shown[0]:
            shown[0] = state["phase"]
            root.bell()
        root.after(200, refresh)

    threading.Thread(target=ble_thread, daemon=True).start()
    refresh()
    root.mainloop()


if __name__ == "__main__":
    main()

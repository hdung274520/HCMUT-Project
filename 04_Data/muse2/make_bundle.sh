#!/usr/bin/env bash
# Builds do_eeg.sh: one file for Ubuntu that installs everything and runs record_rest_math.py.
# Usage: bash make_bundle.sh [output]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$HERE/do_eeg.sh}"

{
  cat <<'HEADER'
#!/usr/bin/env bash
# Chay:  bash do_eeg.sh
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)/do_eeg_muse"
mkdir -p "$DIR"

if ! python3 -c 'import tkinter, venv, ensurepip' 2>/dev/null || ! command -v bluetoothctl >/dev/null; then
  echo "==> Cai goi he thong (go mat khau may, khi go khong hien ky tu)..."
  sudo apt-get update
  sudo apt-get install -y python3-venv python3-tk bluez
fi
if ! "$DIR/venv/bin/python" -c 'import bleak' 2>/dev/null; then
  echo "==> Cai thu vien Bluetooth cho Python (can Internet)..."
  python3 -m venv --clear "$DIR/venv"
  "$DIR/venv/bin/pip" install -q 'bleak>=0.21'
fi

cat > "$DIR/record_rest_math.py" <<'PYTHON_FILE'
HEADER
  cat "$HERE/record_rest_math.py"
  cat <<'FOOTER'
PYTHON_FILE
echo "==> Mo cua so do..."
exec "$DIR/venv/bin/python" "$DIR/record_rest_math.py"
FOOTER
} > "$OUT"
chmod +x "$OUT"
echo "Built $OUT"

#!/usr/bin/env bash
# Renders an HTML document to PDF using headless Google Chrome (macOS).
#
# Usage:
#   bash scripts/gen-pdf.sh [input.html] [output.pdf]
#
# With no arguments it regenerates the main guide. Paths may be relative to the
# current directory or absolute.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IN="${1:-$ROOT/docs/guia/winfidget-guia.html}"
OUT="${2:-$ROOT/docs/guia/WinFidget-Guia.pdf}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Resolve to absolute paths.
IN="$(cd "$(dirname "$IN")" && pwd)/$(basename "$IN")"
mkdir -p "$(dirname "$OUT")"
OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"

if [ ! -f "$IN" ]; then
  echo "Input HTML not found: $IN" >&2
  exit 1
fi

if [ ! -x "$CHROME" ]; then
  echo "Google Chrome not found at: $CHROME" >&2
  echo "Install Chrome, or open $IN and use Print > Save as PDF." >&2
  exit 1
fi

PROFILE="$(mktemp -d)"
rm -f "$OUT"

# Chrome's own stdout/stderr are sent to /dev/null so they never hold open this
# script's stdout pipe (which previously caused hangs when piped to grep).
"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --user-data-dir="$PROFILE" \
  --print-to-pdf="$OUT" \
  "file://$IN" >/dev/null 2>&1 &
CHROME_PID=$!

# Chrome --headless=new sometimes lingers after writing the file; wait for the
# PDF to appear, then stop the process.
for _ in $(seq 1 25); do
  if [ -s "$OUT" ]; then
    sleep 1
    break
  fi
  sleep 1
done
kill "$CHROME_PID" 2>/dev/null || true
pkill -P "$CHROME_PID" 2>/dev/null || true
rm -rf "$PROFILE" 2>/dev/null || true

if [ -s "$OUT" ]; then
  echo "Wrote $OUT"
else
  echo "Failed to write $OUT" >&2
  exit 1
fi

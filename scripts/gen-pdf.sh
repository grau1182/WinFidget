#!/usr/bin/env bash
# Regenerates docs/WinFidget-Guia.pdf from docs/winfidget-guia.html using
# headless Google Chrome (macOS). Run: bash scripts/gen-pdf.sh
set -euo pipefail

DIR="$(cd "$(dirname "$0")/../docs" && pwd)"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ ! -x "$CHROME" ]; then
  echo "Google Chrome not found at: $CHROME" >&2
  echo "Install Chrome or open docs/winfidget-guia.html and Print > Save as PDF." >&2
  exit 1
fi

"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --user-data-dir="/tmp/winfidget-chrome" \
  --print-to-pdf="$DIR/WinFidget-Guia.pdf" \
  "file://$DIR/winfidget-guia.html" &
CHROME_PID=$!

# Chrome --headless=new sometimes lingers after writing the file; wait for the
# PDF to appear, then stop the process.
for _ in $(seq 1 30); do
  if [ -s "$DIR/WinFidget-Guia.pdf" ]; then
    sleep 1
    break
  fi
  sleep 1
done
kill "$CHROME_PID" 2>/dev/null || true

echo "Wrote $DIR/WinFidget-Guia.pdf"

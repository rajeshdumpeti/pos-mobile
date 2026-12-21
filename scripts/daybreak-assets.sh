#!/usr/bin/env bash
# Renders the Daybreak app icon and splash PNGs (RD-M1) from assets/daybreak/source/*.svg.
# The SVGs are the artwork from docs/design/pro/source/main.html and launch.html.
# Uses a local Chrome in headless mode (no npm dependency). Not wired into app.json; RD-M2 does that.
#
#   scripts/daybreak-assets.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
SRC="assets/daybreak/source"
OUT="assets/daybreak"
WORK="$(mktemp -d)"
# Opaque icons are rendered on their own ground; the rest keep a transparent background.
TRANSPARENT="adaptive-foreground adaptive-monochrome splash-mark-light splash-mark-dark"

for svg in "$SRC"/*.svg; do
  name="$(basename "$svg" .svg)"
  page="$WORK/$name.html"
  printf '<!doctype html><html><body style="margin:0;background:transparent"><img src="file://%s" width="1024" height="1024" style="display:block"></body></html>' \
    "$PWD/$svg" > "$page"
  bg=()
  case " $TRANSPARENT " in *" $name "*) bg=(--default-background-color=00000000) ;; esac
  rm -rf "$WORK/profile"
  "$CHROME" --headless --disable-gpu --no-sandbox --user-data-dir="$WORK/profile" \
    --hide-scrollbars --force-device-scale-factor=1 --window-size=1024,1024 \
    ${bg[@]+"${bg[@]}"} --screenshot="$OUT/$name.png" "file://$page" >/dev/null 2>&1 &
  pid=$!
  for _ in $(seq 1 40); do [ -s "$OUT/$name.png" ] && break; sleep 0.5; done
  sleep 0.5
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  echo "rendered $OUT/$name.png"
done
rm -rf "$WORK"

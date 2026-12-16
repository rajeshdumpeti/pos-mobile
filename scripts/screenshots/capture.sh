#!/usr/bin/env bash
# RD-M0 screenshots. Needs: Maestro + Java 17 on PATH, a booted simulator with the dev client
# already open on the app's Welcome screen (signed out), the QA backend and seed.
#
#   POS_QA_EMAIL=... POS_QA_PASSWORD=... POS_API_URL=http://127.0.0.1:8001 \
#     scripts/screenshots/capture.sh <label> <simulator-udid>
#
# Runs every flow in .maestro/ in light, dark and largest text, saves
# <screen>--<state>--<light|dark|xl>.png into qa-output/redesign/<label>/ and zips it.
set -euo pipefail

label="${1:?usage: capture.sh <label> <simulator-udid>}"
udid="${2:?usage: capture.sh <label> <simulator-udid>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/qa-output/redesign/$label"

command -v maestro >/dev/null || { echo "Maestro is not installed."; exit 2; }
xcrun simctl list devices booted | grep -q "$udid" || { echo "Boot simulator $udid first."; exit 2; }
: "${POS_QA_EMAIL:?set POS_QA_EMAIL}" "${POS_QA_PASSWORD:?set POS_QA_PASSWORD}"

work="$root/qa-output/redesign/_work/$label-raw"
mkdir -p "$out" "$work"
node "$root/scripts/screenshots/seed.mjs"

# Same status bar every time so shots compare cleanly.
xcrun simctl status_bar "$udid" override --time "9:41" --batteryState charged --batteryLevel 100 \
  --cellularMode active --cellularBars 4 --wifiBars 3

run_mode() { # suffix appearance content-size
  xcrun simctl ui "$udid" appearance "$2"
  xcrun simctl ui "$udid" content_size "$3"
  maestro --device "$udid" test "$root/.maestro" \
    -e MODE="$1" -e EMAIL="$POS_QA_EMAIL" -e PASSWORD="$POS_QA_PASSWORD" \
    --test-output-dir "$work/$1"
  # Maestro files screenshots under <dir>/<run>/<flow>/takeScreenshot/. Collect them flat.
  find "$work/$1" -path '*takeScreenshot*' -name '*.png' -exec cp {} "$out/" \;
}

run_mode light light large
run_mode dark dark large
run_mode xl light accessibility-extra-extra-extra-large

xcrun simctl status_bar "$udid" clear
xcrun simctl ui "$udid" content_size large
xcrun simctl ui "$udid" appearance light
( cd "$root/qa-output/redesign" && rm -f "$label.zip" && zip -qr "$label.zip" "$label" -x "*.log" "*.json" "*.html" )
echo "Wrote $root/qa-output/redesign/$label.zip ($(ls "$out"/*.png | wc -l | tr -d ' ') images)"

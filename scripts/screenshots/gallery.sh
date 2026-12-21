#!/usr/bin/env bash
# Component gallery screenshots (RD-M1): every section, light and dark, plus the open sheet.
# Needs a booted simulator with the dev client, Metro running, the app signed in, and Maestro
# (its openLink accepts the "Open in POS?" prompt that iOS shows for custom-scheme links).
# The gallery is dev only: pos:///dev/component-gallery?mode=<light|dark|both>&section=<id>&y=<offset>&open=<1|picker>&focus=1
# (three slashes: with two, iOS reads "dev" as a host name and the route is not found).
#
#   [METRO_URL=http://127.0.0.1:8081] scripts/screenshots/gallery.sh <simulator-id> <output-dir>
#
# METRO_URL, when set, first points the dev client at that Metro server.
# iOS asks "Open in POS?" for every link opened from outside the app; the flow taps Open (by
# position, only while the prompt is showing). Maestro only saves screenshots inside its own
# output folder, so they are copied to <output-dir> afterwards.
#
# Taller sections are captured page by page with the `y` parameter. Pages the app scrolled past
# the end of come out identical to the page before, and are deleted afterwards.
set -euo pipefail
DEVICE="${1:?simulator id}"
OUT="$(mkdir -p "${2:?output dir}" && cd "$2" && pwd)"
SECTIONS="${SECTIONS-tokens buttons forms header lists coach rows states navigation feedback sheet icons}"
MODES="${MODES:-light dark}"
# Scroll offsets (points) per section; a trailing page past the end of the content is dropped.
offsets_for() {
  case "$1" in
    tokens) echo "0 640 1280 1920 2560 3200" ;;
    buttons) echo "0 640 1280" ;;
    forms) echo "0 640 1280 1920" ;;
    header) echo "0" ;;
    lists) echo "0 640 1280 1920" ;;
    states) echo "0 640" ;;
    coach) echo "0 640 1280 1920 2560" ;;
    rows) echo "0 640 1280" ;;
    navigation) echo "0 640 1280" ;;
    feedback) echo "0 640 1280 1920" ;;
    sheet | icons) echo "0 640" ;;
    *) echo "0 640 1280" ;;
  esac
}
WORK="$(mktemp -d)"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$PATH"

xcrun simctl status_bar "$DEVICE" override --time "9:41" --batteryState charged --batteryLevel 100 \
  --cellularMode active --cellularBars 4 --wifiBars 3

for mode in $MODES; do
  xcrun simctl ui "$DEVICE" appearance "$mode"
  flow="$WORK/gallery-$mode.yaml"
  {
    echo "appId: com.personaloperatingsystem.mobile"
    echo "---"
    accept_prompt() {
      echo "- runFlow:"
      echo "    when: { visible: \"Open in “POS”?\" }"
      echo "    commands:"
      echo "      - tapOn: { point: \"67%,54%\" }"
    }
    if [ -n "${METRO_URL:-}" ]; then
      encoded="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1],safe=""))' "$METRO_URL")"
      echo "- launchApp: { stopApp: true }"
      echo "- openLink: \"com.personaloperatingsystem.mobile://expo-development-client/?url=$encoded\""
      accept_prompt
      echo "- waitForAnimationToEnd: { timeout: 8000 }"
    fi
    step() { # <query> <file stem> <settle> <text that shows the page is up>
      echo "- openLink: \"pos:///dev/component-gallery?$1\""
      accept_prompt
      echo "- extendedWaitUntil: { visible: \"${4:-Component gallery}\", timeout: 30000 }"
      echo "- waitForAnimationToEnd: { timeout: ${3:-2500} }"
      echo "- waitForAnimationToEnd: { timeout: 1500 }"
      echo "- takeScreenshot: \"$2\""
    }
    for section in $SECTIONS; do
      page=0
      for y in $(offsets_for "$section"); do
        step "mode=$mode&section=$section&y=$y" "gallery--$section--$(printf '%02d' "$page")--$mode"
        page=$((page + 1))
      done
    done
    step "mode=$mode&section=forms&focus=1" "gallery--forms-focus--00--$mode" 3500
    step "mode=$mode&section=forms&open=picker" "gallery--picker-open--00--$mode" 4000 "Choose Plan date"
    step "mode=$mode&section=sheet&open=1" "gallery--sheet-open--00--$mode" 4000 "Add a task by voice"
  } > "$flow"
  maestro --device "$DEVICE" test "$flow" --test-output-dir "$WORK/out-$mode"
  find "$WORK/out-$mode" -path "*takeScreenshot*" -name "gallery--*.png" -exec cp {} "$OUT/" \;
done

# Drop pages that repeat the page before them (scrolled past the end).
for section in $SECTIONS; do
  for mode in $MODES; do
    prev=""
    for f in $(ls "$OUT"/gallery--"$section"--*--"$mode".png 2>/dev/null | sort); do
      hash="$(shasum "$f" | cut -d' ' -f1)"
      if [ "$hash" = "$prev" ]; then rm -f "$f"; else prev="$hash"; fi
    done
  done
done

xcrun simctl ui "$DEVICE" appearance light
xcrun simctl status_bar "$DEVICE" clear
rm -rf "$WORK"
echo "Wrote $(ls "$OUT" | wc -l | tr -d ' ') screenshots to $OUT"

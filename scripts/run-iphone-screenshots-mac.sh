#!/bin/bash
set -euo pipefail

run_dir=$1
device=$2
group=$3
shift 3
app_id=com.helio.cyberbless
app="$run_dir/DerivedData/Build/Products/Release-iphonesimulator/app.app"
version=${WBR_SCREENSHOT_VERSION:?Set the version of the installed capture build}
build_number=${WBR_SCREENSHOT_BUILD_NUMBER:?Set the number of the installed capture build}

case "$group" in
  medium) width=1206; height=2622 ;;
  large) width=1320; height=2868 ;;
  *) exit 2 ;;
esac
case "$(xcrun simctl list devices | grep -F "($device)")" in
  *"WBR-Locales-"*"-$group ($device)"*) ;;
  *) printf 'Expected a dedicated WBR-Locales simulator for %s\n' "$group" >&2; exit 2 ;;
esac
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")" = "$app_id"
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Info.plist")" = "$version"
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$app/Info.plist")" = "$build_number"
export JAVA_HOME=/opt/homebrew/opt/openjdk/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1

# Maestro 2.3 uses the same localhost XCTest port for single-flow runs.
lock="$run_dir/.capture-lock"
if ! mkdir "$lock"; then
  printf 'Another simulator capture is active in %s\n' "$run_dir" >&2
  exit 1
fi
trap 'rmdir "$lock"' EXIT

xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
xcrun simctl status_bar "$device" override --time '9:41' --dataNetwork wifi \
  --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
container=$(xcrun simctl get_app_container "$device" "$app_id" data)
storage="$container/Library/Application Support/$app_id/RCTAsyncLocalStorage_V1"
mkdir -p "$storage"
value_file=$(md5 -qs 'cyber-bless:personal:v1')

failed=0
for locale in "$@"; do
  input="$run_dir/ios-input/$locale"
  output="$run_dir/raw/$locale/$group"
  mkdir -p "$output"
  if test -s "$output/captured-at"; then continue; fi
  xcrun simctl terminate "$device" "$app_id" 2>/dev/null || true
  cp "$input/manifest.json" "$input/$value_file" "$storage/"
  xcrun simctl launch "$device" "$app_id" >/dev/null
  if maestro --device "$device" test -e CAPTURE_OUTPUT="$output" \
      --debug-output "$output/debug" "$input/capture.yaml" > "$output/maestro.log" 2>&1; then
    for view in 01-today 02-wishes 03-windchime 04-crane 05-world; do
      dimensions=$(sips -g pixelWidth -g pixelHeight "$output/$view.png" | awk '/pixelWidth:/ { w=$2 } /pixelHeight:/ { h=$2 } END { print w " " h }')
      if test "$dimensions" != "$width $height"; then
        printf '%s %s %s has unexpected dimensions %s\n' "$locale" "$group" "$view" "$dimensions" >&2
        failed=1
        continue 2
      fi
    done
    date -u +%Y-%m-%dT%H:%M:%SZ > "$output/captured-at"
    printf '%s %s captured\n' "$locale" "$group"
  else
    tail -35 "$output/maestro.log"
    failed=1
  fi
done
exit "$failed"

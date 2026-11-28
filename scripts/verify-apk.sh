#!/usr/bin/env bash
set -euo pipefail

APK_PATH="${1:-/home/mate/brain/release-artifacts/BrainTrain-v1.0.0-release.apk}"
BUILD_TOOLS="/home/mate/android-tools/android-sdk/build-tools/36.0.0"

if [[ ! -f "$APK_PATH" ]]; then
  echo "ERROR: APK not found at $APK_PATH" >&2
  exit 1
fi

echo "==> 1. Verifying APK signature with apksigner..."
"$BUILD_TOOLS/apksigner" verify --verbose "$APK_PATH"

echo "==> 2. Verifying APK manifest & metadata with aapt2..."
BADGING="$("$BUILD_TOOLS/aapt2" dump badging "$APK_PATH")"
echo "$BADGING" | head -n 20
echo "$BADGING" | grep -q "package: name='com.braintrain.app'"
echo "$BADGING" | grep -q "application-label:'BrainTrain'"

echo "==> 3. Verifying bundled web app assets inside APK..."
ZIP_LIST="$(unzip -l "$APK_PATH")"
echo "$ZIP_LIST" | grep -E "assets/public/(index\.html|assets/)"
echo "$ZIP_LIST" | grep -q "assets/public/index.html"
echo "$ZIP_LIST" | grep -q "assets/capacitor.config.json"

echo "ALL APK VERIFICATION CHECKS PASSED: $APK_PATH"

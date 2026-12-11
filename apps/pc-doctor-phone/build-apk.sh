#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

ANDROID_SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
if [ ! -d "$ANDROID_SDK" ]; then
  echo "Android SDK not found at $ANDROID_SDK" >&2
  exit 1
fi

PLATFORM_DIR="$(ls -d "$ANDROID_SDK"/platforms/android-3* 2>/dev/null | sort -V | tail -n 1)"
BUILD_TOOLS="$(ls -d "$ANDROID_SDK"/build-tools/* 2>/dev/null | sort -V | tail -n 1)"
ANDROID_JAR="$PLATFORM_DIR/android.jar"

echo "Using platform: $PLATFORM_DIR"
echo "Using build-tools: $BUILD_TOOLS"

rm -rf build dist
mkdir -p build/res build/classes build/dex dist

"$BUILD_TOOLS/aapt2" compile --dir res -o build/res/res.zip
"$BUILD_TOOLS/aapt2" link \
  -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml \
  -o build/unsigned.apk \
  build/res/res.zip

javac -source 11 -target 11 \
  -classpath "$ANDROID_JAR" \
  -d build/classes \
  src/ng/com/sovira/phonelink/*.java

CLASS_FILES="$(find build/classes -name '*.class')"
"$BUILD_TOOLS/d8" \
  --lib "$ANDROID_JAR" \
  --min-api 24 \
  --output build/dex \
  $CLASS_FILES

zip -j build/unsigned.apk build/dex/classes.dex

"$BUILD_TOOLS/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

KEYSTORE_PATH="build/sovira-release.jks"
keytool -genkeypair -v \
  -keystore "$KEYSTORE_PATH" \
  -alias sovira \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass sovira2026 -keypass sovira2026 \
  -dname "CN=Sovira Tech, OU=PC Doctor, O=Sovira, L=Lagos, ST=LA, C=NG"

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE_PATH" \
  --ks-key-alias sovira \
  --ks-pass pass:sovira2026 \
  --key-pass pass:sovira2026 \
  --out dist/Sovira-Phone-Link.apk \
  build/aligned.apk

"$BUILD_TOOLS/apksigner" verify dist/Sovira-Phone-Link.apk
ls -lh dist/Sovira-Phone-Link.apk

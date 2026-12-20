#!/bin/bash
# Builds the Android App Bundle (.aab) for Google Play on this Mac, signed with the upload key in signing/.
# What it needs (see ../README.md): the upload key (make-upload-key.sh), JDK 17, the Android SDK, Node 22, and the
# network for Gradle's first run (it downloads Gradle and the Android/React Native libraries, about 1–2 GB).
set -euo pipefail
APP="$(cd "$(dirname "$0")/../.." && pwd)"
SIGNING="${BLANCHE_SIGNING:-$APP/store/play/signing/upload.properties}"
[ -f "$SIGNING" ] || { echo "Geen upload key ($SIGNING): eerst store/play/make-upload-key.sh." >&2; exit 1; }

# JDK 17 for Gradle and the Android Gradle plugin: JAVA_HOME when it is 17 or newer, else the JDK 17 that Gradle
# provisioned on this Mac (~/.gradle/jdks), else stop.
GRADLE_JDK="$HOME/.gradle/jdks/eclipse_adoptium-17-aarch64-os_x.2/jdk-17.0.15+6/Contents/Home"
version() { "$1/bin/java" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -1; }
if [ -n "${JAVA_HOME:-}" ] && [ "$(version "$JAVA_HOME")" -ge 17 ] 2>/dev/null; then :;
elif [ -x "$GRADLE_JDK/bin/java" ]; then export JAVA_HOME="$GRADLE_JDK";
else echo "JDK 17 ontbreekt (zet JAVA_HOME op een JDK 17)." >&2; exit 1; fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
# Expo CLI 58 wants Node 22 or newer.
[ -d "$HOME/.nvm/versions/node/v22.23.4/bin" ] && export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"

cd "$APP"
# android/ is generated from app.json and the plugins; prebuild also rewrites the android/ios npm scripts, put back after.
cp package.json /tmp/blanche-app-package.json
EXPO_NO_TELEMETRY=1 CI=1 npx expo prebuild --platform android --no-install --clean
cp /tmp/blanche-app-package.json package.json
cd android
./gradlew bundleRelease
echo "Klaar: $APP/android/app/build/outputs/bundle/release/app-release.aab"

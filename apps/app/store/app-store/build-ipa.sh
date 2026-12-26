#!/bin/bash
# The iOS app for the App Store: expo prebuild -> pods -> archive -> IPA -> (with --upload) App Store Connect.
#
#   store/app-store/build-ipa.sh            makes apps/app/build/ipa/Blanche.ipa
#   store/app-store/build-ipa.sh --upload   makes it and uploads it to App Store Connect (TestFlight, then App Review)
#
# Signing (set up on this Mac on 23 Dec 2026, shared with Manaliza Pro, same Apple team XJ4335QPQP):
#   - keychain ~/Library/Keychains/manaliza-imza.keychain-db holds "Apple Distribution: ANKA ENTERPRISES LLC";
#     its password is the login Keychain item -a manaliza-pro -s manaliza-imza-keychain
#   - App Store profile "Blanche App Store" (asc.py, store/app-store/README.md)
#   - App Store Connect API key in the login Keychain (-a manaliza-pro): manaliza-asc-api-key (base64 .p8),
#     manaliza-asc-api-key-id, manaliza-asc-issuer-id
# Raise expo.version / expo.ios.buildNumber in app.json for every upload.
set -euo pipefail
cd "$(dirname "$0")/../.."   # apps/app
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8   # CocoaPods needs a UTF-8 locale
kc() { security find-generic-password -a manaliza-pro -s "$1" -w; }

UPLOAD=0
[ "${1:-}" = "--upload" ] && UPLOAD=1

KC="$HOME/Library/Keychains/manaliza-imza.keychain-db"
security unlock-keychain -p "$(kc manaliza-imza-keychain)" "$KC"

# expo prebuild rewrites the "ios"/"android" scripts in package.json: keep the file as it was.
cp package.json build-package.json.keep
# From a clean folder (it is generated and git-ignored), without questions: nothing of an older version stays behind.
CI=1 EXPO_NO_TELEMETRY=1 npx expo prebuild --platform ios --no-install --clean > build-prebuild.log 2>&1 || { mv build-package.json.keep package.json; tail -20 build-prebuild.log; exit 1; }
mv build-package.json.keep package.json
echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env.local
(cd ios && pod install > ../build-pods.log 2>&1) || { tail -30 build-pods.log; exit 1; }

rm -rf build/Blanche.xcarchive build/ipa
mkdir -p build
xcodebuild -workspace ios/Blanche.xcworkspace -scheme Blanche -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/Blanche.xcarchive \
  -xcconfig store/app-store/sign-appstore.xcconfig OTHER_CODE_SIGN_FLAGS="--keychain $KC" \
  archive > build/archive.log 2>&1 || { grep -E "error:|\*\* ARCHIVE FAILED" build/archive.log | sort -u | head -30; echo "archive failed: build/archive.log"; exit 1; }
xcodebuild -exportArchive -archivePath build/Blanche.xcarchive -exportPath build/ipa \
  -exportOptionsPlist store/app-store/ExportOptions.plist > build/export.log 2>&1 || { grep -E "error" build/export.log | head -20; echo "export failed: build/export.log"; exit 1; }
ls -la build/ipa/*.ipa

if [ $UPLOAD = 1 ]; then
  TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; chmod 700 "$TMP"
  KEY_ID=$(kc manaliza-asc-api-key-id); ISSUER=$(kc manaliza-asc-issuer-id)
  mkdir -p "$TMP/private_keys"
  kc manaliza-asc-api-key | base64 -d > "$TMP/private_keys/AuthKey_${KEY_ID}.p8"
  API_PRIVATE_KEYS_DIR="$TMP/private_keys" xcrun altool --validate-app -f build/ipa/Blanche.ipa -t ios --apiKey "$KEY_ID" --apiIssuer "$ISSUER" 2>&1 | tail -15
  API_PRIVATE_KEYS_DIR="$TMP/private_keys" xcrun altool --upload-app -f build/ipa/Blanche.ipa -t ios --apiKey "$KEY_ID" --apiIssuer "$ISSUER" 2>&1 | tail -15
fi

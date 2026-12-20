#!/bin/bash
# Makes Blanche's Android upload key, once: signing/upload-key.jks and signing/upload.properties (git-ignored), with a
# random password that is only written to upload.properties and never printed. Back both files up afterwards (see
# signing/README.md). Needs only keytool (any JDK; /usr/bin/keytool on this Mac).
set -euo pipefail
cd "$(dirname "$0")/signing"
if [ -e upload-key.jks ] || [ -e upload.properties ]; then
  echo "Er staat al een upload key in $(pwd); niets veranderd." >&2
  exit 1
fi
umask 077
BLANCHE_KEY_PASS="$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c 32)"
export BLANCHE_KEY_PASS
keytool -genkeypair -storetype PKCS12 -keystore upload-key.jks -alias blanche-upload -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=Blanche, O=Anka Enterprises, L=Nijmegen, C=NL" \
  -storepass:env BLANCHE_KEY_PASS -keypass:env BLANCHE_KEY_PASS >/dev/null
printf 'storeFile=upload-key.jks\nstorePassword=%s\nkeyAlias=blanche-upload\nkeyPassword=%s\n' "$BLANCHE_KEY_PASS" "$BLANCHE_KEY_PASS" > upload.properties
unset BLANCHE_KEY_PASS
chmod 600 upload-key.jks upload.properties
echo "Upload key gemaakt: $(pwd)/upload-key.jks (wachtwoord alleen in upload.properties). Maak er nu een back-up van."

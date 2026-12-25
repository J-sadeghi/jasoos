# Unpacks the permanent signing key from the GitHub secret ANDROID_SIGNING_KEY ("password:key in base64").
# Used by .github/workflows (Build Android APK):  . android/signing-key.sh
# The fingerprint is public information; the key itself must never be put in this repository.
EXPECTED="EF:E4:2C:CD:88:BA:9B:A6:42:85:EE:BE:16:85:2A:F2:96:45:13:6E:E0:4D:64:B0:06:F8:F1:27:6C:E2:6D:94"

stop() { echo "::error::$1"; exit 1; }

KEY=$(printf '%s' "${ANDROID_SIGNING_KEY:-}" | tr -d '[:space:]')
[ -n "$KEY" ] || stop "The secret ANDROID_SIGNING_KEY is missing. Add it in Settings > Secrets and variables > Actions."

export SIGNING_PASSWORD="${KEY%%:*}"
export SIGNING_STORE_FILE="${RUNNER_TEMP:-/tmp}/jasoos-signing.p12"
echo "::add-mask::$SIGNING_PASSWORD"
trap 'rm -f "$SIGNING_STORE_FILE"' EXIT
(umask 077; printf '%s' "${KEY#*:}" | base64 -d > "$SIGNING_STORE_FILE" 2>/dev/null) || stop "ANDROID_SIGNING_KEY is damaged. Copy the whole text of the key file again."

FOUND=$(keytool -list -v -keystore "$SIGNING_STORE_FILE" -storepass:env SIGNING_PASSWORD -alias jasoos 2>/dev/null | sed -n 's/.*SHA256: //p' | head -1) || true
[ -n "$FOUND" ] || stop "ANDROID_SIGNING_KEY is damaged. Copy the whole text of the key file again."
[ "$FOUND" = "$EXPECTED" ] || stop "ANDROID_SIGNING_KEY is a different key. Phones would refuse the update."
unset KEY ANDROID_SIGNING_KEY
echo "Signing key OK"

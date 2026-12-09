#!/usr/bin/env bash
# check-editor-assets.sh — Check that a site serves the ONLYOFFICE editor assets this build expects.
#
# Run it before deploying the office build (after the assets are prepared and mounted in nginx).
# Exits 1 if anything is missing, so it can gate a deploy job.
#
# Usage:
#   bash scripts/check-editor-assets.sh <site-origin> [asset-path]
#
# Examples:
#   bash scripts/check-editor-assets.sh https://www.a-rms.net
#   bash scripts/check-editor-assets.sh http://313.co.kr /office/v9.3.0-138

set -euo pipefail

ORIGIN="${1:?usage: $0 <site-origin> [asset-path]}"
HERE="$(cd "$(dirname "$0")" && pwd)"

# Default asset path = basePath (next.config.ts) + default APP_ROOT (utils/editor/utils.ts),
# so the check follows what the code will request.
if [ -n "${2:-}" ]; then
  ASSET_PATH="$2"
else
  base="$(sed -n 's/^const basePath = "\(.*\)";$/\1/p' "$HERE/../next.config.ts")"
  root="$(sed -n 's/.*NEXT_PUBLIC_APP_ROOT || "\(.*\)").*/\1/p' "$HERE/../utils/editor/utils.ts")"
  if [ -z "$base" ] || [ -z "$root" ]; then
    echo "✗ cannot read basePath / APP_ROOT from the source; pass the asset path as the 2nd argument" >&2
    exit 2
  fi
  ASSET_PATH="$base$root"
fi

URL="${ORIGIN%/}${ASSET_PATH}"
failed=0

check() { # check <path> [text the body must contain]
  local path="$1" needle="${2:-}" body code
  body="$(mktemp)"
  code="$(curl -sS -o "$body" -w '%{http_code}' --max-time 60 "$URL/$path" || true)"
  if [ "$code" != "200" ]; then
    echo "✗ $code  $path"
    failed=1
  elif [ -n "$needle" ] && ! grep -qF -- "$needle" "$body"; then
    echo "✗ 200  $path  (does not contain: $needle)"
    failed=1
  else
    echo "✓ 200  $path"
  fi
  rm -f "$body"
}

echo "→ $URL"
check web-apps/apps/api/documents/api.js '{{HASH_POSTFIX}}'   # the template, not a hash-substituted copy
check web-apps/apps/api/documents/preload.html
check web-apps/apps/documenteditor/main/index.html
check sdkjs/word/sdk-all-min.js
check sdkjs/common/AllFonts.js
check document_editor_service_worker.js
check themes.json '"themes"'
check dictionaries/en_US/en_US.aff
check dictionaries/en_US/en_US.dic

if [ "$failed" -ne 0 ]; then
  echo "✗ editor assets are not ready — do not deploy the office build" >&2
  exit 1
fi
echo "✓ editor assets OK"

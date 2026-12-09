#!/usr/bin/env bash
# prepare-editor-assets.sh — Build (or repair) the self-hosted ONLYOFFICE editor asset directory.
#
# The editor assets (web-apps, sdkjs, fonts, sdkjs-plugins, dictionaries; about 1.2 GB) are not in
# this repo. nginx serves them at <basePath><APP_ROOT>/ (utils/editor/utils.ts), e.g. /office/v9.3.0-138/.
# The directory must be named v<version>-<build>[-<rev>], matching the assets inside it.
#
# Usage:
#   bash scripts/prepare-editor-assets.sh <out-dir> <DS_VERSION>   # extract from the official image (needs docker)
#   bash scripts/prepare-editor-assets.sh --fix <dir>              # repair + verify an existing copy (no docker)
#
# Examples:
#   bash scripts/prepare-editor-assets.sh /nfs/allinone/nginx/office-assets/v9.3.0-138 9.3.0
#   bash scripts/prepare-editor-assets.sh --fix /nfs/allinone/nginx/office-assets/v9.3.0-138
#
# Do not copy the files out of a running DocumentServer container instead: at startup it rewrites
# api.js with a cache hash, and the editor iframe then points at <APP_ROOT>/9.3.0-<hash>/... (404).

set -euo pipefail

DS_DIR="/var/www/onlyoffice/documentserver"
PARTS=(fonts sdkjs web-apps sdkjs-plugins dictionaries)

CHANGED=0   # set by finalize when it had to modify the directory

die() { echo "✗ $*" >&2; exit 1; }

extract() {
  local out="$1" version="$2" tag="office-editor-assets:$2" cid part
  [ ! -e "$out" ] || die "$out already exists. Assets are served as immutable, so use a new directory name (or --fix)."

  # Reuse the Dockerfile's first stage: it generates AllFonts.js / themes.js without starting the
  # server, so api.js is still the template.
  docker build --target documentserver --build-arg "DS_VERSION=${version}" --tag "$tag" - \
    < "$(dirname "$0")/../Dockerfile"

  cid="$(docker create "$tag")"
  trap "docker rm $cid >/dev/null" EXIT   # expanded now: cid is local to this function

  # Copy into <out>.partial first, so a failed run never leaves a half-filled <out>.
  rm -rf "$out.partial"
  mkdir -p "$out.partial"
  for part in "${PARTS[@]}"; do
    docker cp "${cid}:${DS_DIR}/${part}" "$out.partial/${part}"
  done
  mv "$out.partial" "$out"
  echo "→ extracted from $tag (remove the image with: docker rmi $tag)"
}

finalize() {
  local dir="$1" api="$1/web-apps/apps/api/documents/api.js" part file build missing=()

  for part in "${PARTS[@]}"; do
    [ -d "$dir/$part" ] || missing+=("$part")
  done
  [ "${#missing[@]}" -eq 0 ] || die "missing in $dir: ${missing[*]} (copy them from ${DS_DIR} of the same image version)"

  # A full DocumentServer generates api.js from the template at startup; a static host serves the
  # template as-is (same as the Dockerfile).
  [ -f "$api.tpl" ] || die "missing $api.tpl"
  if ! cmp -s "$api.tpl" "$api"; then
    cp "$api.tpl" "$api.new" && mv -f "$api.new" "$api"
    echo "→ api.js replaced with api.js.tpl"
    CHANGED=1
  fi

  # The editors register ../../../../document_editor_service_worker.js, i.e. the asset root.
  if [ ! -f "$dir/document_editor_service_worker.js" ]; then
    cp "$dir/sdkjs/common/serviceworker/document_editor_service_worker.js" "$dir/"
    echo "→ document_editor_service_worker.js copied to the asset root"
    CHANGED=1
  fi

  # Every editor requests the custom UI theme list from the asset root.
  if [ ! -f "$dir/themes.json" ]; then
    printf '{ "themes": [{ "themes": [] }] }\n' > "$dir/themes.json"
    echo "→ themes.json created"
    CHANGED=1
  fi

  grep -qF '{{HASH_POSTFIX}}' "$api" || die "api.js has no {{HASH_POSTFIX}} placeholder (hash-substituted copy?)"
  for file in sdkjs/common/AllFonts.js sdkjs/slide/themes/themes.js dictionaries/en_US/en_US.aff dictionaries/en_US/en_US.dic; do
    [ -s "$dir/$file" ] || die "missing $dir/$file"
  done

  # The directory name is what browsers cache for a year, so it must say which build is inside.
  build="$(sed -n 's/.*Version: \([0-9.]*\) (build:\([0-9]*\)).*/v\1-\2/p' "$api" | head -n 1)"
  [ -n "$build" ] || die "cannot read the version/build from $api"
  case "$(basename "$dir")" in
    "$build" | "$build"-*) ;;
    *) die "$dir contains $build; name the directory $build (or $build-<rev>)" ;;
  esac

  chmod -R a+rX "$dir"
  # diff the MANIFEST.md5 of two environments to see whether their copies are the same.
  (cd "$dir" && find . -type f ! -name MANIFEST.md5 -print0 | sort -z | xargs -0 md5sum > MANIFEST.md5)
  echo "✓ $dir is ready ($build, $(wc -l < "$dir/MANIFEST.md5") files, MANIFEST.md5 written)"
}

if [ "${1:-}" = "--fix" ]; then
  [ -n "${2:-}" ] || die "usage: $0 --fix <dir>"
  [ -d "$2" ] || die "$2 is not a directory"
  finalize "$2"
  if [ "$CHANGED" -eq 1 ]; then
    echo "! Files were changed in place. If $2 is already being served, browsers that fetched the old" >&2
    echo "  files keep them (immutable cache) until a hard reload. For a served directory, prefer" >&2
    echo "  preparing a new one (e.g. $(basename "$2")-2) and raising APP_ROOT." >&2
  fi
else
  [ -n "${1:-}" ] && [ -n "${2:-}" ] || die "usage: $0 <out-dir> <DS_VERSION>  |  $0 --fix <dir>"
  extract "$1" "$2"
  finalize "$1"
fi

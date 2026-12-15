#!/bin/sh
set -eu

server="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
screenshots="$server/../app/store-screenshots/iphone-69"
media="$server/public/media"

command -v cwebp >/dev/null || { echo "cwebp is required" >&2; exit 1; }
mkdir -p "$media"
staging="$(mktemp -d "$server/.screenshots.XXXXXX")"
trap 'rm -f "$staging"/*.webp; rmdir "$staging"' EXIT

for source in "$screenshots"/*.png; do
  filename="${source##*/}"
  cwebp -quiet -q 86 -resize 600 0 "$source" -o "$staging/${filename%.png}.webp"
done

mv "$staging"/*.webp "$media/"

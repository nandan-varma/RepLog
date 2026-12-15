#!/usr/bin/env bash
# Regenerates every icon/splash asset in ../images from the SVG sources in this folder.
# Source of truth: mark*.svg (geometry lives in mark.svg; the other variants are recolours).
# Needs: resvg (brew install resvg) and sips (macOS). Run: bash app/assets/brand/render.sh
#
# Colours: ember accent (src/lib/settings.ts) and heroui-native --background tokens
#   dark  oklch(12% 0.005 285.823) = #060607   light oklch(0.9702 0 0) = #F5F5F5
set -euo pipefail
cd "$(dirname "$0")"
out=../images
r() { resvg --width "$3" --height "$3" "$1" "$2"; }

# iOS: light icon must have NO alpha. resvg always writes RGBA, so round-trip through
# JPEG q100 (sips drops the channel; flat colours make the loss invisible).
r icon.svg "$out/icon.png" 1024
sips -s format jpeg -s formatOptions 100 "$out/icon.png" --out "$out/.icon.jpg" >/dev/null
sips -s format png "$out/.icon.jpg" --out "$out/icon.png" >/dev/null
rm "$out/.icon.jpg"

r mark.svg "$out/ios-dark.png" 1024          # transparent, dark-theme colours
r mark-tinted.svg "$out/ios-tinted.png" 1024 # white at opacity steps on transparent

# Android adaptive (mark scaled to 84% so it sits inside the 66dp safe circle)
r android-fg.svg "$out/android-icon-foreground.png" 1024
r icon-bg-dark.svg "$out/android-icon-background.png" 1024
r android-mono.svg "$out/android-icon-monochrome.png" 1024

# Splash: mark only, transparent. Light theme uses the dark-ink mark.
r mark-light.svg "$out/splash-icon.png" 1024
r mark.svg "$out/splash-icon-dark.png" 1024

r icon.svg "$out/favicon.png" 256
echo "assets written to $out"

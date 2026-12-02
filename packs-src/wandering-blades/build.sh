#!/bin/sh
# Builds the Wandering Blades pack from its scripts: sprites into packs/wandering-blades, store pictures into packs/wandering-blades-store.
# Run from anywhere: packs-src/wandering-blades/build.sh
set -e
cd "$(dirname "$0")/../.."
OUT=packs/wandering-blades STORE=packs/wandering-blades-store SRC=packs-src/wandering-blades
rm -rf "$OUT" "$STORE"
for part in heroes monsters effects backdrop; do node forge.js "$SRC/$part.js" --out "$OUT" > /dev/null; done
node forge.js --pack "$OUT" --title "Wandering Blades" --note "Drawn by sprite scripts with Pixel Sprite Forge. The scripts were written with the help of AI." "$@"
mkdir -p "$STORE"
node forge.js "$SRC/showcase.js" --sprite screenshot --sheet "$STORE/screenshot.png" --scale 4 > /dev/null
node forge.js "$SRC/showcase.js" --sprite cast --sheet "$STORE/cast.png" --scale 3 > /dev/null
node forge.js "$SRC/showcase.js" --sprite cover --sheet "$STORE/cover.png" --scale 2 > /dev/null
cp "$STORE/cover.png" "$OUT/cover.png" # the hand-composed cover replaces the plain one --pack made
for unit in ronin twinblade lancer ranger sage golem; do cp "$OUT/$unit/gifs/${unit}_attack.gif" "$STORE/"; done # a few animations to show on the store page
echo "store pictures in $STORE: cover.png (630x500), screenshot.png (1280x720), cast.png, and six attack GIFs"

#!/bin/sh
# Builds "build/Pixel Sprite Forge.app" from macos.swift and the web files. Needs Xcode's command line tools.
# Install: ditto "build/Pixel Sprite Forge.app" "/Applications/Pixel Sprite Forge.app"
set -e
cd "$(dirname "$0")"
APP="build/Pixel Sprite Forge.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -swift-version 5 macos.swift -o "$APP/Contents/MacOS/PixelSpriteForge"
cp index.html core.js presets.js app.js level.js server.js gen.js hero-stage.png "$APP/Contents/Resources/"
# the free generator: forge.js runs the sprite scripts with the drawing kit
cp forge.js draw.js rig.js world.js ui.js "$APP/Contents/Resources/"
mkdir -p "$APP/Contents/Resources/sprites/examples"
cp sprites/*.js "$APP/Contents/Resources/sprites/"
cp sprites/examples/*.js "$APP/Contents/Resources/sprites/examples/"
# icon.png (1024px, made with Codex image generation) -> AppIcon.icns
SET="build/AppIcon.iconset"; rm -rf "$SET"; mkdir -p "$SET"
for n in 16 32 128 256 512; do
  sips -z $n $n icon.png --out "$SET/icon_${n}x${n}.png" >/dev/null
  sips -z $((n*2)) $((n*2)) icon.png --out "$SET/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o "$APP/Contents/Resources/AppIcon.icns"; rm -rf "$SET"
cat > "$APP/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Pixel Sprite Forge</string>
  <key>CFBundleIdentifier</key><string>local.pixel-sprite-forge</string>
  <key>CFBundleExecutable</key><string>PixelSpriteForge</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.1</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
  <!-- the window talks to its own server on this computer over plain http -->
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
EOF
if [ -z "$NOTARIZE" ]; then
  codesign --force --sign - "$APP"
  echo "built $APP"; exit
fi
# NOTARIZE=1: Developer ID + hardened runtime, then Apple notarization using the "notary" Keychain profile (override with NOTARY_PROFILE).
ID="${DEVELOPER_ID:-$(security find-identity -v -p codesigning | awk '/Developer ID Application/{print $2; exit}')}"
codesign --force --options runtime --timestamp --sign "$ID" "$APP"
ditto -c -k --keepParent "$APP" build/submission.zip
xcrun notarytool submit build/submission.zip --keychain-profile "${NOTARY_PROFILE:-notary}" --wait | tee build/notarization.log
grep -q "status: Accepted" build/notarization.log
xcrun stapler staple "$APP"
rm build/submission.zip
echo "built, notarized and stapled $APP"

#!/usr/bin/env bash
set -euo pipefail

# Builds and installs "Only Music.app" into ~/Applications/Only Music.app
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
APP_BUNDLE="${HOME}/Applications/Only Music.app"
CONTENTS_DIR="${APP_BUNDLE}/Contents"
MACOS_DIR="${CONTENTS_DIR}/MacOS"
RES_DIR="${CONTENTS_DIR}/Resources"
ICON_SRC="${APP_ROOT}/client/public/app-icon.png"

mkdir -p "${HOME}/Applications"
rm -rf "${APP_BUNDLE}"
mkdir -p "${MACOS_DIR}" "${RES_DIR}"

# Build macOS .icns icon from client/public/app-icon.png
if [[ -f "${ICON_SRC}" ]]; then
  ICONSET_DIR="$(mktemp -d)/AppIcon.iconset"
  mkdir -p "${ICONSET_DIR}"
  # The original web icon has generous outer padding. Crop it for the Mac
  # only, keeping the existing branding and web/mobile artwork unchanged.
  # This makes the rounded icon tile occupy roughly 82% of the 1024px canvas.
  MAC_ICON_SRC="$(dirname "${ICONSET_DIR}")/mac-icon.png"
  sips -z 1024 1024 "${ICON_SRC}" --out "${MAC_ICON_SRC}" >/dev/null
  sips -c 864 864 "${MAC_ICON_SRC}" >/dev/null
  sips -z 1024 1024 "${MAC_ICON_SRC}" >/dev/null
  for size in 16 32 128 256 512; do
    sips -s format png -z "${size}" "${size}" "${MAC_ICON_SRC}" --out "${ICONSET_DIR}/icon_${size}x${size}.png" >/dev/null
    double=$((size * 2))
    sips -s format png -z "${double}" "${double}" "${MAC_ICON_SRC}" --out "${ICONSET_DIR}/icon_${size}x${size}@2x.png" >/dev/null
  done
  # Prefer Apple's compiler; use PNG-backed ICNS chunks when iconutil is unavailable or fails.
  if ! iconutil -c icns "${ICONSET_DIR}" -o "${RES_DIR}/AppIcon.icns"; then
    node - "${ICONSET_DIR}" "${RES_DIR}/AppIcon.icns" <<'ICNS_FALLBACK'
const fs = require('node:fs');
const path = require('node:path');
const [iconset, output] = process.argv.slice(2);
const sizes = {
  icp4: 'icon_16x16.png', icp5: 'icon_32x32.png',
  icp6: 'icon_32x32@2x.png', ic07: 'icon_128x128.png',
  ic08: 'icon_256x256.png', ic09: 'icon_512x512.png',
  ic10: 'icon_512x512@2x.png', ic11: 'icon_16x16@2x.png',
  ic12: 'icon_32x32@2x.png', ic13: 'icon_128x128@2x.png',
  ic14: 'icon_256x256@2x.png',
};
function header(type, length) {
  const bytes = Buffer.alloc(8);
  bytes.write(type, 0, 'ascii');
  bytes.writeUInt32BE(length, 4);
  return bytes;
}
const chunks = Object.entries(sizes).map(([type, filename]) => {
  const png = fs.readFileSync(path.join(iconset, filename));
  return Buffer.concat([header(type, png.length + 8), png]);
});
const length = 8 + chunks.reduce((sum, chunk) => sum + chunk.length, 0);
fs.writeFileSync(output, Buffer.concat([header('icns', length), ...chunks]));
ICNS_FALLBACK
  fi
  rm -rf "$(dirname "${ICONSET_DIR}")"
fi

# Info.plist
cat > "${CONTENTS_DIR}/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>Only Music</string>
  <key>CFBundleDisplayName</key>
  <string>Only Music</string>
  <key>CFBundleIdentifier</key>
  <string>com.fungaiinc.onlymusic</string>
  <key>CFBundleVersion</key>
  <string>1.0.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleExecutable</key>
  <string>only-music-launcher</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

# Launcher executable
cat > "${MACOS_DIR}/only-music-launcher" <<EOF
#!/usr/bin/env bash
export PATH="${HOME}/.local/bin:/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:\${PATH}"

APP_ROOT="${APP_ROOT}"
SERVER_ENTRY="\${APP_ROOT}/server/dist/server/src/index.js"
URL="http://localhost:3001"
LOG_FILE="\${HOME}/Library/Logs/only-music.log"

mkdir -p "\${HOME}/Library/Logs"

# Start server if not already responding
if ! curl -sf "\${URL}/api/health" >/dev/null 2>&1; then
  NODE_BIN="\$(command -v node || true)"
  if [[ -z "\${NODE_BIN}" ]]; then
    osascript -e 'display dialog "Node.js was not found. Please install Node.js and try again." buttons {"OK"} with title "Only Music"'
    exit 1
  fi
  if [[ ! -f "\${SERVER_ENTRY}" ]]; then
    (cd "\${APP_ROOT}" && npm run build >>"\${LOG_FILE}" 2>&1)
  fi
  NODE_ENV=production nohup "\${NODE_BIN}" "\${SERVER_ENTRY}" >>"\${LOG_FILE}" 2>&1 </dev/null &
  for _ in \$(seq 1 30); do
    if curl -sf "\${URL}/api/health" >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

# Open in a standalone browser window if Chrome is installed, otherwise default browser
if [[ -d "/Applications/Google Chrome.app" ]]; then
  open -na "Google Chrome" --args --app="\${URL}"
else
  open "\${URL}"
fi
EOF

chmod +x "${MACOS_DIR}/only-music-launcher"
echo "Installed: ${APP_BUNDLE}"

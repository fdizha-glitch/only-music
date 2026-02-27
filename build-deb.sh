#!/bin/bash
# build-deb.sh — builds ytfzf-web_<version>_all.deb
# Usage: ./build-deb.sh
# Requires: dpkg-deb, nodejs, npm

set -euo pipefail

PACKAGE="ytfzf-web"
VERSION="$(node -p "require('./package.json').version")"
DEB_NAME="${PACKAGE}_${VERSION}_all"
STAGING="/tmp/${DEB_NAME}"
APP_DIR="${STAGING}/usr/lib/ytfzf-web"
RUNTIME_SERVER_DIR="/tmp/${DEB_NAME}_server_runtime"

# ─── Preflight ────────────────────────────────────────────────────────────────
echo "▶ Checking build requirements..."
for cmd in node npm dpkg-deb; do
    if ! command -v "$cmd" &>/dev/null; then
        echo "  ✗ Missing: $cmd"
        echo "    Install: sudo apt install nodejs npm dpkg"
        exit 1
    fi
done
echo "  ✓ node $(node --version)  npm $(npm --version)  dpkg-deb $(dpkg-deb --version | head -1)"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

# ─── Install deps & build ─────────────────────────────────────────────────────
echo ""
echo "▶ Installing dependencies..."
npm run install:all

echo ""
echo "▶ Building server (TypeScript)..."
npm run build --prefix server

echo ""
echo "▶ Building client (Vite)..."
npm run build --prefix client

echo ""
echo "▶ Preparing production server dependencies..."
rm -rf "${RUNTIME_SERVER_DIR}"
mkdir -p "${RUNTIME_SERVER_DIR}"
cp server/package.json server/package-lock.json "${RUNTIME_SERVER_DIR}/"
npm ci --omit=dev --no-fund --no-audit --prefix "${RUNTIME_SERVER_DIR}"

# ─── Stage files ──────────────────────────────────────────────────────────────
echo ""
echo "▶ Staging package files..."
rm -rf "${STAGING}"
mkdir -p "${APP_DIR}/server" "${APP_DIR}/client"

cp -r server/dist "${APP_DIR}/server/dist"
cp "${RUNTIME_SERVER_DIR}/package.json" "${APP_DIR}/server/package.json"
cp -r "${RUNTIME_SERVER_DIR}/node_modules" "${APP_DIR}/server/node_modules"
cp -r client/dist "${APP_DIR}/client/dist"
cp -r shared "${APP_DIR}/shared"

# Copy packaging skeleton (DEBIAN/, usr/bin/, usr/share/, etc.)
mkdir -p "${STAGING}/DEBIAN" "${STAGING}/usr"
cp -r packaging/DEBIAN/. "${STAGING}/DEBIAN/"
cp -r packaging/usr/. "${STAGING}/usr/"

# Set permissions required by dpkg
chmod 0755 "${STAGING}/DEBIAN/postinst"
chmod 0755 "${STAGING}/DEBIAN/prerm"
chmod 0755 "${STAGING}/DEBIAN/postrm"
chmod 0755 "${STAGING}/usr/bin/ytfzf-web"

# Update control file version
sed -i "s/^Version:.*/Version: ${VERSION}/" "${STAGING}/DEBIAN/control"

# ─── Build .deb ───────────────────────────────────────────────────────────────
echo ""
echo "▶ Building .deb package..."
dpkg-deb --build --root-owner-group "${STAGING}" "${SCRIPT_DIR}/${DEB_NAME}.deb"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Built: ${DEB_NAME}.deb"
echo "  Size:  $(du -sh "${SCRIPT_DIR}/${DEB_NAME}.deb" | cut -f1)"
echo ""
echo "  Install (use dpkg on Crostini/Debian — apt local install is unsupported):"
echo "    sudo dpkg -i ${DEB_NAME}.deb"
echo "    sudo apt -f install          # installs any missing dependencies"
echo ""
echo "  Uninstall:"
echo "    sudo apt remove ytfzf-web"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Cleanup staging
rm -rf "${STAGING}" "${RUNTIME_SERVER_DIR}"

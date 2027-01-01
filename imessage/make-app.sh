#!/bin/bash
set -eu
cd "$(dirname "$0")"
dest="Import Messages.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
cat > "$dest/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.wrapped.MessagesImporter</string>
<key>CFBundleName</key><string>Import Messages</string>
<key>CFBundleExecutable</key><string>Importer</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>3</string>
<key>CFBundleURLTypes</key><array><dict>
<key>CFBundleURLName</key><string>local.wrapped.MessagesImporter</string>
<key>CFBundleURLSchemes</key><array><string>imessage-wrapped</string></array>
</dict></array>
<key>NSContactsUsageDescription</key><string>Match numbers and emails to names in your offline message and call recaps. No address book is saved.</string>
</dict></plist>
PLIST
cp export.py "$dest/Resources/"
swiftc -target "$(uname -m)-apple-macosx13.0" -module-cache-path "${TMPDIR:-/private/tmp}/wrapped-swift-cache" -swift-version 5 Import.swift -o "$dest/MacOS/Importer"
codesign --force --sign - "Import Messages.app"
codesign --verify --strict "Import Messages.app"

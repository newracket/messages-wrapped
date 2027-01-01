#!/bin/bash
set -eu
shared_dir="$(cd "$(dirname "$0")" && pwd)"
dashboard_dir="$1"
app_name="$2"
bundle_id="$3"
scheme="$4"
recap_label="$5"
database_filename="$6"
database_folder="$7"
dest="$dashboard_dir/$app_name.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources"
recap_label="${recap_label//&/&amp;}"
cat > "$dest/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>$bundle_id</string>
<key>CFBundleName</key><string>$app_name</string>
<key>CFBundleExecutable</key><string>Importer</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>4</string>
<key>RecapLabel</key><string>$recap_label</string>
<key>DatabaseFilename</key><string>$database_filename</string>
<key>DatabaseFolder</key><string>$database_folder</string>
<key>CFBundleURLTypes</key><array><dict>
<key>CFBundleURLName</key><string>$bundle_id</string>
<key>CFBundleURLSchemes</key><array><string>$scheme</string></array>
</dict></array>
<key>NSContactsUsageDescription</key><string>Match local Contacts to names in your offline recap. No address book is saved.</string>
</dict></plist>
PLIST
plutil -lint "$dest/Info.plist"
cp "$dashboard_dir/export.py" "$dest/Resources/"
swiftc -target "$(uname -m)-apple-macosx13.0" -module-cache-path "${TMPDIR:-/private/tmp}/wrapped-swift-cache" -swift-version 5 "$shared_dir/Import.swift" -o "$dest/MacOS/Importer"
codesign --force --sign - "$dashboard_dir/$app_name.app"
codesign --verify --strict "$dashboard_dir/$app_name.app"

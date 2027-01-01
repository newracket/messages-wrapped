#!/bin/bash
set -eu
dashboard_dir="$(cd "$(dirname "$0")" && pwd)"
bash "$dashboard_dir/../shared/macos/make-app.sh" "$dashboard_dir" \
    "Import Calls" "local.wrapped.CallsImporter" "calls-wrapped" \
    "Calls & FaceTime" "CallHistory.storedata" "Library/Application Support/CallHistoryDB"

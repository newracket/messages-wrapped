#!/bin/bash
set -eu
dashboard_dir="$(cd "$(dirname "$0")" && pwd)"
bash "$dashboard_dir/../shared/macos/make-app.sh" "$dashboard_dir" \
    "Import Messages" "local.wrapped.MessagesImporter" "imessage-wrapped" \
    "iMessage" "chat.db" "Library/Messages"

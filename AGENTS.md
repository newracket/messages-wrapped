# Messages Wrapped repository guide

This repository contains three static, offline dashboards. `discord/index.html` is Discord, `imessage/index.html` is iMessage, and `calls/index.html` is Calls & FaceTime. Their shared header switcher uses relative links and works from local files. Keep that workflow intact.

## Helping someone set it up

1. Read the setup table and privacy section in [README.md](README.md). Ask which archive the person wants to use only if their request leaves that unclear. Check locally for the required tools and an existing import before asking them to obtain one.
2. Discord needs a user-provided, unzipped Discord data package. See the Discord section of the README for the exact layout and build command.
3. iMessage and Calls & FaceTime need macOS. Build the appropriate native importer with `bash imessage/make-app.sh` or `bash calls/make-app.sh`. See the [Messages guide](imessage/README.md) and the [calls guide](calls/README.md).
4. Build and open the requested dashboard when you have authorization. The native importer requires the user to approve privacy prompts when presented, and select whether to use Contacts. If no personal archive is available, verify iMessage or Calls with its fictional preview.
5. An import is complete when the expected `private/index.js` exists and the browser shows the intended dashboard with real data or a genuine empty-log message. Check file presence and page status without printing the import’s contents. Explain the available date coverage and the relevant metric definitions when reporting results.

## Data boundaries

- Treat exports, call logs, contact names, generated private files, and screenshots of personal stats as private. Keep them local. Never include them in commits, diagnostics, or synthetic fixtures. Do not copy them merely to develop or test changes.
- `data/`, `data.zip`, all `private/` directories, and optional `imessage/import/` and `calls/import/` inputs are ignored. Keep generated files beside their corresponding dashboard. A public repo or public static host should contain only source and fictional examples.
- The Mac importer uses a read-only SQLite source and a temporary SQLite snapshot. Calls and Messages have independent output directories and can be reimported independently. Calls exports store labels and metadata, without raw phone numbers or email addresses.

## Code map and verification

| Area | Entry points |
| --- | --- |
| Shared UI | `shared/dashboard.css`, `shared/analytics-theme.css`, `shared/components.js`, and the locally vendored Bootstrap stylesheet |
| Shared dashboard switcher and Back links | `shared/dashboard-switch.js`, `shared/dashboard-switch.css`, the three HTML headers |
| Shared message dashboards | `shared/messaging-ui.js`, `shared/messaging-archive.js`, and `shared/recap.js` |
| Discord archive and charts | `discord/build.py`, `discord/app.js`, `discord/stats.js` |
| Native Mac picker, read-only snapshot, Contacts, and local export | `shared/macos/`, platform `make-app.sh` scripts and `export.py` modules |
| iMessage charts and preview | `imessage/setup.js`, `imessage/app.js`, `imessage/stats.js`, `imessage/demo.py` |
| Phrase grouping and monthly leaders | `shared/phrase-groups.js`, `shared/monthly-leaders.js`, and each dashboard’s aggregation and navigation hooks |
| Calls & FaceTime recap | `calls/app.js`, `calls/style.css`; import through `calls/export.py` |

Run the following from the repository root. The checks use fictional records only.

```sh
(cd discord && node test-stats.js && python3 -m unittest test_chat_hours)
(cd imessage && node test-stats.js && python3 -m unittest test_import)
(cd calls && node --check app.js && python3 -m unittest test_import)
node --check shared/phrase-groups.js
node --check shared/monthly-leaders.js
```

On Mac, also build both apps with `bash imessage/make-app.sh` and `bash calls/make-app.sh` when changing the native importer. For navigation or UI changes, walk through the [browser audit stories](docs/ui-ux-audit.md) using fictional records. The in-app browser supports an isolated localhost test site. Open the local HTML pages directly when using your own data. GitHub hosts the source. Each populated recap is run locally.

# Calls & FaceTime Wrapped

This is a separate dashboard for local Apple call history. Open [index.html](index.html) or choose **Calls & FaceTime** in the dashboard switcher. **Try sample data** opens a fictional recap and needs no Apple permissions. Real imports replace the preview.

## Requirements and first import

- macOS with its Xcode Command Line Tools for building the importer, Python 3.9 or later, and a recent browser.
- A local Mac call log. On a Mac with Phone & FaceTime syncing enabled, that can include calls synced from other Apple devices. [Apple’s sync guide](https://support.apple.com/guide/icloud/sync-phone-and-facetime-data-with-icloud-mmc2662aa6e0/icloud)
- A local project folder. Keep the project’s private output out of shared or cloud-synced folders.

1. From the repository root, run `bash calls/make-app.sh`. If macOS lacks command-line tools, use `xcode-select --install` and finish the system installer before rerunning the build.
2. Open **Import Calls.app** in Finder inside `calls/`. This also lets macOS recognize the app so **Open Mac importer** can launch it from the dashboard. Click **Continue to Import**.
3. If asked for a folder, select `~/Library/Application Support/CallHistoryDB`. Press **Shift–Command–G** in the picker and paste the path to find it. Choose the folder so the importer can read the database and any SQLite companion files.
4. Choose **Use Contacts** to match local names and combine handles belonging to the same contact. For FaceTime, include the person’s FaceTime phone number or Apple Account email in their local contact card if it differs from their regular phone number. **Skip Contacts** uses numbered caller labels. The importer opens the call dashboard after saving the snapshot. Use the same steps whenever you want fresher stats.

## Manual database import

If the live database cannot be opened, use Finder to go to `~/Library/Application Support/CallHistoryDB`. Quit Phone and FaceTime first if they are open. Copy `CallHistory.storedata` and any matching `CallHistory.storedata-wal` and `CallHistory.storedata-shm` files together into `calls/import/`. The separate `CallHistoryTransactions` directory is outside this import. Leave the originals in place. The importer prefers that copy while it exists, so refresh the whole set before reimporting, or move the copy aside to use the live folder.

You can also import an existing copy with Python from the repository root. This route uses numbered caller labels and still requires access to the copy.

```sh
python3 calls/export.py calls/import/CallHistory.storedata --output calls/private
```

If Finder cannot read the folder, check that the Mac shows the desired calls in Phone or FaceTime and that macOS permits the importer to read the selected folder. An imported log can be empty, and history unavailable on that Mac cannot appear in the recap.

## Viewing callers and direction

- **Monthly** counts each person named in a call record once per call. A group record can count toward more than one person.
- **Direction** compares outgoing and incoming calls side by side using the other filters. **View calls** opens the relevant log.
- **Call log** shows the names of recorded group participants and lets you open the individual record. A record with just one remote participant is listed under that person, including when an older snapshot called it a group. A stored roster can include invitees and does not prove who joined.

## What the numbers mean

| Metric or control | Meaning |
| --- | --- |
| Year, From, and Through | The page starts with the newest available year. Custom dates include both endpoints in the browser’s local time zone. |
| Calls and active days | Each retained call record counts once, including unanswered and missed records. Duplicate records with the same Apple call ID and rows marked deleted are skipped. |
| Talk time and average answered call | Sum of logged durations and that sum divided by the number of answered records. These use recorded call durations. |
| Answered, missed, and unanswered | A positive recorded duration or a recorded answer counts as answered. A zero-duration incoming call flagged unanswered counts as missed. An unanswered outgoing call has its own category. Unknown statuses stay separate. |
| FaceTime and service breakdown | Video, audio, and FaceTime with unknown media type are grouped under **All FaceTime**. Phone and other call types have separate filters. |
| Top callers | Rank callers by total duration or number of calls. Click a caller to filter to that identity. Group records have their own labels. The **Call log** tab lists recorded remote participants where available. Find caller also matches those participant labels. The log does not establish who actually joined. |
| Activity and call log | Compare months, find the busiest date, weekday and hour, and page through calls after applying your filters. |

Call metadata comes from the local macOS call history database. The dashboard uses its recorded timestamps, durations, direction, and service fields. [Call history schema reference](https://kb.macfor.io/docs/communication/facetime/call-history)

## Privacy and files

The importer saves `calls/private/index.js`. It contains dates, durations, categories and caller labels in an unencrypted local file. Matched Contacts names may be visible in the dashboard. Raw addresses, audio, video, voicemail, and FaceTime links are left out of this recap. An optional copy in `calls/import/` is the original database and can include more personal information. Both folders are ignored by Git. To clear the local recap, close the dashboard and remove its generated private snapshot and any manual database copy you no longer need.

# iMessage Wrapped

On macOS, run `bash make-app.sh` from this directory to build **Import Messages.app**. The build needs the Xcode Command Line Tools. The importer uses Python 3.9 or later. Open the built app in Finder for the first import. You can also open [index.html](index.html) and try the clearly marked fictional preview before importing. Use the dashboard dropdown to switch to Discord or the independent [Calls & FaceTime recap](../calls/README.md).

## Setup

1. If your Desktop syncs with iCloud or another cloud service, move the entire `imessage` folder to a local-only location first. Keep the app next to the site.
2. Click **Import from Mac** on the site and approve opening the app. If the browser blocks it, double-click **Import Messages.app** in Finder. In the app, select **iMessage** and click **Continue to Import**. If prompted, click **Go to Messages folder**, then **Select**. You can also select `chat.db` directly.
3. Choose **Use Contacts** to request access to your address book for matching. **Skip Contacts** uses masked labels for individual addresses. Group titles, names in messages, links and other content may still identify people.
4. The importer opens the site after a successful import. To see newer messages, run it again. No background syncing occurs.

If macOS blocks the database, quit Messages. In Finder, use ⇧⌘G to open `~/Library/Messages`. Copy `chat.db` and the accompanying `chat.db-wal` and `chat.db-shm` files if present into the adjacent `import` folder. Never move or edit the originals. The importer prefers this copy until you remove it. Refresh all copied files together for a new snapshot.

## Privacy

The importer opens SQLite in read-only mode and queries message rows, attachment counts and chat membership. It does not copy attachment files. Apple Contacts supplies names, phone numbers and email addresses to the importer in memory. A complete address book is never written by the app. The local dashboard has no analytics or network dependency.

**The private folder contains unencrypted message text and chat labels.** The optional import folder may contain a full database. Keep both folders private. To remove a snapshot, remove only those generated files and any input copies inside this project, then close any open dashboard tabs. Review the summary image before sharing it. It omits names and message text. The on-screen recap can show chat names.

## Reading the results

In **Messages → Message similarity**, try a preset such as **I’m down** or **On my way**, or enter your own short phrase. The result shows matched sent messages, normalized variants and the chats where they occurred. The current filters apply, so a Received-only view has no eligible messages. Known English reply patterns match some paraphrases. Other searches mainly match wording changes and small typos.

- The dashboard uses the newest year available and favors iMessage. Choose **All services** or **SMS / RCS** for carrier messaging, including MMS. Filters include date, weekday, hours, direction, chat type, one or more chats, keyword, attachment, link, emoji, inline reply and Tapback. Calendar days use Pacific time.
- **Social** shows messages, words and active days per thread. Select a name to explore that chat. Contact matching uses normalized email addresses and numbers, including US/Canada +1 handling. Separate threads remain separate. Ambiguous or unmatched addresses use masked labels.
- **Rhythm** measures gaps between consecutive direct messages when the sender changes. A gap may span sleep, work or a new topic. It does not measure time spent in a chat. Gaps are available for both directions without content filters.
- Tapback additions are counted separately. Removal events are excluded. Attachment counts use links in the database. A message can have multiple attachments. Word counts exclude URLs and emoji. The top words list omits common words. The shareable summary respects filters.
- Coverage depends on local Messages sync. Older, deleted, unsynced or unsupported rows may be missing. The importer recognizes common plain and attributed text formats. Rows with no readable body may still contribute to counts. Apple can change the database schema.

## Maintenance

The app uses Python 3.9 or newer and the built-in macOS Contacts picker permissions. To rebuild it after changing the importer, run `bash make-app.sh` from this folder with Xcode command line tools installed. To import a local database without Contacts, run `python3 export.py /path/to/chat.db`. Tests use invented data and run with `python3 -m unittest test_import` and `node test-stats.js` (Node 18+). The fonts and artwork are reused from the local Discord project. Font licenses are in `assets`.

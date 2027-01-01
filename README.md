# Messages Wrapped

Choose **Discord**, **iMessage**, or **Calls & FaceTime** from the dashboard dropdown. Use **Back** to return after switching. Each dashboard is a local HTML page, and you can inspect its results without a server or an account login.

## Start here

```sh
git clone https://github.com/newracket/messages-wrapped.git
cd messages-wrapped
```

| Dashboard | What you need | First run |
| --- | --- | --- |
| [Discord](index.html) | A Discord data package, Python 3.11+, a recent browser | Unzip the export directly into `data/`, run `python3 build.py`, then open `index.html`. |
| [iMessage](imessage/index.html) | macOS, Xcode Command Line Tools, Python 3.9+ | Run `bash imessage/make-app.sh`. Open **Import Messages.app** in Finder, choose **iMessage**, then continue. [iMessage guide](imessage/README.md) |
| [Calls & FaceTime](calls/index.html) | The same macOS importer and call history available on your Mac | Open **Import Messages.app**, choose **Calls & FaceTime**, then continue. [Calls guide](calls/README.md) |

For Discord, put the export’s folders inside `data/` with their original names, so paths such as `data/Messages/` and `data/Activity/` are directly under it. Use the English JSON package layout described in the Discord guide below. The builder also reads account and server metadata under `data/Account/` and `data/Servers/`. On case-sensitive disks the folder names must match. Unzip the package locally and leave the original archive somewhere private.

For a quick preview, open iMessage or Calls & FaceTime and click **Try sample data**. These are fictional recaps. For an agent helping you install, test, or extend the project, start with [AGENTS.md](AGENTS.md).

**Keep generated recaps private.** The `data/`, `private/`, `imessage/import/`, and `calls/import/` folders can contain personal information and are ignored by Git. The source repository can be public while you run the populated dashboards on your own computer.

## Discord guide

## Exploring the archive

- Pick a year, all time or custom dates. Click **Filters** to combine Pacific dates, weekdays, hours, conversation type, servers, chats, text and message content. An end hour earlier than the start hour selects an overnight window. For example, 10 PM through 4:59 AM includes both late nights and early mornings on each selected date.
- Click a chart point, heatmap cell, hour, weekday, server or conversation to narrow the view. Remove a filter using its chip. Change the measure and interval above the chart.
- **Messages** includes a time capsule. Expand a message to read it. **Social** ranks conversations. **Voice** shows connections and speaking time. **Gaming** compares detected titles, days, launches and estimated minutes.
- **Messages → Message similarity** estimates how often you use phrases like “I’m down,” including alternate wording. Try a preset or enter a short phrase. The result shows frequent variants and the conversations where they appeared.
- **Social → Conversations** compares DMs, group chats and channels. Search by chat or server name, choose a conversation type and sort by words, messages, words per message, opens or voice time. Select a name for its most-used words and phrases in **Messages**. The activity chart also supports chat opens.
- **Play recap** follows the selection. Use the arrow keys to move and Space to pause. **Summary card** previews and saves a PNG locally.
- A keyword or content filter restricts results to matching sent messages. Voice records and reactions cannot be text-searched. Game records have no reliable conversation association. A server visit cannot be attributed to a specific chat.

## What the numbers mean

The project follows [Discord Checkpoint](https://support.discord.com/hc/en-us/articles/36415877391511-Discord-Checkpoint-2026) for its main categories. [Discord’s data package guide](https://support.discord.com/hc/en-us/articles/360004957991-Your-Discord-Data-Package) explains what the archive retains. Additional ideas came from [Discord Data Package Explorer](https://github.com/peterhanania/Discord-Package) and [10015 Discord Wrapped](https://10015.io/tools/discord-wrapped).

- Message counts use the sent transcripts once, without adding overlapping activity events. Deleted messages can be absent. Message days and streaks require a sent message. Year comparisons use matching calendar periods through the archive cutoff. Graphs include partial weeks at period boundaries.
- Emoji totals combine Unicode and Discord custom emoji in messages with additions from reporting logs. Unreadable reactions count in the total but cannot be ranked. Custom emoji are grouped by name. Word and phrase lists omit links, emoji and Discord markup. Common words are omitted from word rankings.
- Server days count distinct local dates with a recorded server view. Some former servers, apps and conversations lack names. Rankings of chats and words describe only what you sent.
- Conversation word totals count words and numbers in your sent messages after removing URLs, emoji and Discord markup. Common words contribute to totals but are omitted from top-word rankings. Words per message uses every sent message, including attachment-only messages.
- Message similarity scans short sent texts in the current filters. Its denominator is eligible short texts, up to 18 words and 140 normalized characters. It uses common English reply patterns, normalized spelling, and small typo edits. Counts are approximate. Searches run locally without downloading a model or uploading messages.
- Chat opens count recorded channel opens, excluding events marked as background, inactive or unfocused. Open records are sparse in the early years. A dash means no voice time was recorded. Text searches and message-content filters hide opens and voice time.
- Voice time uses reporting disconnect durations, excluding streams and merging overlapping time. Connections can include reconnects. Speaking and listening fields are only available on some connections and are prorated across hourly boundaries.
- Game days combine modeling launch events with recorded app closes and last-played updates. The most played ranking uses increases in the cumulative counters from app closes and the last available account total. Each increase is assigned to the observation date and hour. Timing is approximate, especially for sparse logs. A launch is a detection and may be repeated. Unnamed detections count toward days and launches.
- Event coverage varies across years. Zero means no matching records. These are independent estimates from one account, so they can differ from Discord's own recap and cannot establish platform-wide percentiles.

## Rebuilding

Use Python 3.11+ with access to the system time zone database. Replace the unzipped `data/` directory with a current Discord export using the same English JSON layout and run `python3 build.py`. The builder streams the large activity logs and uses `orjson` if installed. Keep old generated files private. Use a fresh output directory when switching accounts. Reopen the site after rebuilding. Existing saved PNGs are snapshots and must be saved again to update them.

The dashboard uses local DM Sans and Jersey 10 fonts with licenses in `assets/`. The original skyline and cat are already rendered. Regenerating them with `python3 art.py` requires Pillow. The browser computes statistics in a local worker. Run `node test-stats.js` with Node 18+ and `python3 -m unittest test_chat_hours` for synthetic checks.

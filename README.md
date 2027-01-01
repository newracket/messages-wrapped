# Messages Wrapped

Switch between the two offline recaps using the dashboard dropdown in the header. Use the **Back** link to return after switching.

- **Discord Wrapped** uses your Discord data package. Extract it to `data/`, run `python3 build.py`, and open [index.html](index.html).
- **iMessage Wrapped** uses the Messages history on your Mac. See the [iMessage setup guide](imessage/README.md) or open [the preview](imessage/index.html) and choose **Try sample data**.

**Keep your generated data private.** The `data/`, `private/`, and `imessage/import/` folders can contain message text, account activity, names, and other personal information. Git ignores them. Both dashboards run locally.

## Exploring the archive

- Pick a year, all time or custom dates. Click **Filters** to combine Pacific dates, weekdays, hours, conversation type, servers, chats, text and message content. An end hour earlier than the start hour selects an overnight window. For example, 10 PM through 4:59 AM includes both late nights and early mornings on each selected date.
- Click a chart point, heatmap cell, hour, weekday, server or conversation to narrow the view. Remove a filter using its chip. Change the measure and interval above the chart.
- **Messages** includes a time capsule. Expand a message to read it. **Social** ranks conversations. **Voice** shows connections and speaking time. **Gaming** compares detected titles, days, launches and estimated minutes.
- **Social → Conversations** compares DMs, group chats and channels. Search by chat or server name, choose a conversation type and sort by words, messages, words per message, opens or voice time. Select a name for its most-used words and phrases in **Messages**. The activity chart also supports chat opens.
- **Play recap** follows the selection. Use the arrow keys to move and Space to pause. **Summary card** previews and saves a PNG locally.
- A keyword or content filter restricts results to matching sent messages. Voice records and reactions cannot be text-searched. Game records have no reliable conversation association. A server visit cannot be attributed to a specific chat.

## What the numbers mean

The project follows [Discord Checkpoint](https://support.discord.com/hc/en-us/articles/36415877391511-Discord-Checkpoint-2026) for its main categories. [Discord’s data package guide](https://support.discord.com/hc/en-us/articles/360004957991-Your-Discord-Data-Package) explains what the archive retains. Additional ideas came from [Discord Data Package Explorer](https://github.com/peterhanania/Discord-Package) and [10015 Discord Wrapped](https://10015.io/tools/discord-wrapped).

- Message counts use the sent transcripts once, without adding overlapping activity events. Deleted messages can be absent. Message days and streaks require a sent message. Year comparisons use matching calendar periods through the archive cutoff. Graphs include partial weeks at period boundaries.
- Emoji totals combine Unicode and Discord custom emoji in messages with additions from reporting logs. Unreadable reactions count in the total but cannot be ranked. Custom emoji are grouped by name. Word and phrase lists omit links, emoji and Discord markup. Common words are omitted from word rankings.
- Server days count distinct local dates with a recorded server view. Some former servers, apps and conversations lack names. Rankings of chats and words describe only what you sent.
- Conversation word totals count words and numbers in your sent messages after removing URLs, emoji and Discord markup. Common words contribute to totals but are omitted from top-word rankings. Words per message uses every sent message, including attachment-only messages.
- Chat opens count recorded channel opens, excluding events marked as background, inactive or unfocused. Open records are sparse in the early years. A dash means no voice time was recorded. Text searches and message-content filters hide opens and voice time.
- Voice time uses reporting disconnect durations, excluding streams and merging overlapping time. Connections can include reconnects. Speaking and listening fields are only available on some connections and are prorated across hourly boundaries.
- Game days combine modeling launch events with recorded app closes and last-played updates. The most played ranking uses increases in the cumulative counters from app closes and the last available account total. Each increase is assigned to the observation date and hour. Timing is approximate, especially for sparse logs. A launch is a detection and may be repeated. Unnamed detections count toward days and launches.
- Event coverage varies across years. Zero means no matching records. These are independent estimates from one account, so they can differ from Discord's own recap and cannot establish platform-wide percentiles.

## Rebuilding

Use Python 3.11+ with access to the system time zone database. Replace the unzipped `data/` directory with a current Discord export using the same English JSON layout and run `python3 build.py`. The builder streams the large activity logs and uses `orjson` if installed. Keep old generated files private. Use a fresh output directory when switching accounts. Reopen the site after rebuilding. Existing saved PNGs are snapshots and must be saved again to update them.

The dashboard uses local DM Sans and Jersey 10 fonts with licenses in `assets/`. The original skyline and cat are already rendered. Regenerating them with `python3 art.py` requires Pillow. The browser computes statistics in a local worker. Run `node test-stats.js` with Node 18+ and `python3 -m unittest test_chat_hours` for synthetic checks.

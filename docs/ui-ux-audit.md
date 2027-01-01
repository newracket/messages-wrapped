# Messages Wrapped UI audit

## Method

Two subagents researched analytics layouts and reviewed the source. The browser walkthrough used ChatGPT’s in-app browser with an isolated loopback site, bundled fictional iMessage and Calls previews, and a generated Discord archive. The ready-state Calls fixture used invented direct and group records. Personal archives and the names in the user’s screenshot were outside the test site.

The visual system uses Bootstrap 5.3’s dark mode, button and form styles, and responsive gutters with one custom token set for the three dashboards. Chart.js remains bundled locally. The dashboards still open from the file system in normal use.

## User stories and results

| User story | What the walkthrough found | Change and retest |
| --- | --- | --- |
| As a Calls user, I can tell where the metrics end and the lower panels start. | The edge-to-edge cards in the reported screenshot reproduced at desktop width. The measured gap was **0 px** because each sibling grid spaced only its own children. | The dashboard now has one outer layout gap. The browser measured **14 px at 320 and 768 px** and **20 px at 1280 px**. The lower panel kept at least 15 px of internal padding. |
| As a Discord and iMessage user, I can find the same analysis in the same place. | The Discord Messages page put Conversations before phrase stats. iMessage put phrase stats before Activity and Conversations after reactions. | Both now show metrics, activity and habits, phrase groups and words, conversations, writing and links, then reactions. Walked both pages and checked the heading order. Source-specific tools retain their own panels. |
| As a first-time user, I can try a sample, close setup with the keyboard, and recognize a completed import. | Calls left its setup card above the sample. Native import and call-detail dialogs needed programmatic names. | Both Apple dashboards move setup out of the analysis view once a sample or archive loads. The shared dialogs have named headings. Opened setup and closed it with Enter on Back. Checked that a loaded fictional Calls archive shows **Update history**. The native permission and database import prompts were outside this browser audit. |
| As a message analyst, I can change a filter, open a monthly leader, and return to my previous view. | Discord and iMessage had copied archive loaders and presentation code. Back could lose focus when the control disappeared. | Applied a Discord DM filter, opened a monthly leader, and returned to Monthly with the filter intact. Repeated the monthly journey on iMessage. Back focuses the restored tab. Expanded a Discord phrase group using Enter and verified the alternate wording. |
| As a Calls user, I can keep track of active filters and compare incoming and outgoing activity. | Collapsing the filters hid the active direction. The live summary showed 32 incoming calls while the comparison contained all 48 calls in the fixture. A monthly drill-down could expand a partial range. | Filter chips and a count remain visible. Direction labels the incoming filter as log-only and reports the full comparison count. Verified a monthly drill-down preserved December 10–26. |
| As a keyboard user, I can open a call and return to the same record. | The call-detail dialog had no accessible name. | Opened an incoming record via Enter, inspected its named dialog, and confirmed closing it restored focus to the originating record. A fictional group record also showed its full roster at 320 px without page overflow. |
| As a phone user, I can reach every tab and read the content without scrolling the page sideways. | At 320 px, the message tab strip scrolled past some destinations. | Tabs wrap on narrow screens. Checked 320, 768 and 1280 px across the three dashboards. Monthly leaders remain available as buttons beneath or alongside the chart. |

The shared messaging code also covers conversation sorting, ranking rows, charts, summary PNG rendering, and recap playback. Opened the iMessage Summary card, checked that Save PNG became enabled, and opened and closed the recap.

## Design references

- [Grafana dashboard practices](https://grafana.com/docs/grafana-cloud/learn-and-build/visualizations/dashboards/build-dashboards/best-practices/) for a consistent hierarchy from overview to detail.
- [Bootstrap color modes](https://getbootstrap.com/docs/5.3/customize/color-modes/) and [grid gutters](https://getbootstrap.com/docs/5.3/layout/gutters/) for shared controls and spacing.
- [Carbon data-table guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) for discoverable sorting, filtering, and row actions.
- [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) for keyboard return and narrow layouts.

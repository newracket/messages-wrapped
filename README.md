# Messages Wrapped

Choose **Discord**, **iMessage**, or **Calls & FaceTime** from the dashboard dropdown. Use **Back** to return after switching. Each dashboard is a local HTML page, and you can inspect its results without a server or an account login.

## Start here

```sh
git clone https://github.com/newracket/messages-wrapped.git
cd messages-wrapped
```

| Dashboard | What you need | First run |
| --- | --- | --- |
| [Discord](discord/index.html) | A Discord data package, Python 3.11+, a recent browser | Unzip the export directly into `discord/data/`, run `python3 discord/build.py`, then open `discord/index.html`. |
| [iMessage](imessage/index.html) | macOS, Xcode Command Line Tools, Python 3.9+ | Run `bash imessage/make-app.sh`. Open **Import Messages.app** in Finder, then click **Continue to Import**. [iMessage guide](imessage/README.md) |
| [Calls & FaceTime](calls/index.html) | macOS, Xcode Command Line Tools, Python 3.9+ | Run `bash calls/make-app.sh`, then open **Import Calls.app** in the `calls` folder. [Calls guide](calls/README.md) |

For Discord, put the export’s folders inside `discord/data/` with their original names, so paths such as `discord/data/Messages/` and `discord/data/Activity/` resolve correctly. Use the English JSON package layout described in the [Discord guide](discord/README.md). The builder also reads account and server metadata under `discord/data/Account/` and `discord/data/Servers/`. On case-sensitive disks the folder names must match. Unzip the package locally and leave the original archive somewhere private.

For a quick preview, open iMessage or Calls & FaceTime and click **Try sample data**. These are fictional recaps. For an agent helping you install, test, or extend the project, start with [AGENTS.md](AGENTS.md).

**Keep generated recaps private.** The `discord/data/`, `private/`, `imessage/import/`, and `calls/import/` folders can contain personal information and are ignored by Git. The source repository can be public while you run the populated dashboards on your own computer.

## Repository layout

- `discord/` contains the Discord dashboard, builder, tests, assets and local Discord data.
- `imessage/` contains the iMessage dashboard, importer build entry point, message exporter and tests.
- `calls/` contains the Calls & FaceTime dashboard, importer build entry point, call exporter and tests.
- `shared/` contains the dashboard stylesheet, UI components, navigation, similarity engine and common Mac importer code.

Each generated recap stays in the `private/` directory of its own dashboard. Open the root `index.html` to start at Discord and use the header dropdown to switch.

"""Build the private, offline dashboard from the unzipped Discord package."""
import base64
import collections
import datetime as dt
import gzip
import json
import shutil
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    from orjson import loads
except ImportError:
    from json import loads

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
OUT = ROOT / 'private'
ZONE = ZoneInfo('America/Los_Angeles')


def read(path):
    return loads(path.read_bytes())


def local(second):
    # Wall time on a UTC-like axis lets the browser group Pacific hours on any device.
    instant = dt.datetime.fromtimestamp(second, ZONE)
    return int(second + instant.utcoffset().total_seconds())


def events(source, wanted):
    for path in sorted((DATA / 'Activity' / source).glob('*.json')):
        print('Reading', path.name, source, flush=True)
        with path.open('rb') as f:
            for raw in f:
                if not raw.strip():
                    continue
                if raw.startswith(b'{"event_type":"') and raw.split(b'"', 4)[3] not in wanted:
                    continue
                d = loads(raw)
                if d['event_type'].encode() in wanted:
                    yield d


def extract():
    # Use one source per event type. TNS and modeling repeat reporting events.
    guilds = read(DATA / 'Servers/index.json')
    channels = {}
    idx = read(DATA / 'Messages/index.json')
    for path in (DATA / 'Messages').glob('*/channel.json'):
        d = read(path)
        cid = str(d['id'])
        label = idx.get(cid) or ''
        if d['type'] in ('DM', 'GROUP_DM'):
            kind = 'dm' if d['type'] == 'DM' else 'group'
            title = d.get('name') or label.removeprefix('Direct Message with ')
            channels[cid] = [kind, title or 'Chat · ' + cid[-5:], '']
        else:
            g = d.get('guild') or {}
            gid = str(g.get('id') or '')
            if gid and g.get('name'):
                guilds[gid] = g['name']
            title = d.get('name') or label.partition(', ')[0] or 'Unknown channel'
            channels[cid] = ['server', title, gid]

    # Some channels have a name in a server export but no sent transcript.
    known_names = {str(ch['id']): ch.get('name')
                   for path in (DATA / 'Servers').glob('*/channels.json')
                   for ch in read(path) if isinstance(ch, dict) and 'id' in ch}
    seen = set()
    hourly_opens = collections.Counter()
    opened = {}
    info = {}
    views, reactions, calls, games, launches = set(), [], [], [], []
    app_names = collections.Counter()
    for source, wanted in [('reporting', {b'send_message', b'guild_viewed', b'add_reaction', b'channel_opened',
                                          b'voice_disconnect', b'application_closed'}),
                           ('modeling', {b'launch_game'})]:
        for d in events(source, wanted):
            t = d['event_type']
            cid = str(d.get('channel_id') or d.get('channel') or '')
            gid = str(d.get('guild_id') or '')
            if cid and gid:
                info[cid] = gid
            if t == 'send_message':
                continue
            uid = d.get('event_id')
            if uid and uid in seen:
                continue
            if uid:
                seen.add(uid)
            ts = dt.datetime.fromisoformat(d['timestamp'].strip('"')).timestamp()
            if t == 'channel_opened':
                # Earlier exports do not always include the app state.
                if not cid or d.get('client_app_state') in ('background', 'unfocused', 'inactive'):
                    continue
                kind = {'1': 'dm', '3': 'group'}.get(str(d.get('channel_type')), 'server' if gid else 'other')
                opened[cid] = [kind, known_names.get(cid) or 'Channel · ' + cid[-6:], gid]
                hourly_opens[local(ts)//3600*3600, cid] += 1
            elif t == 'guild_viewed':
                if gid:
                    views.add((local(ts)//3600*3600, gid))
            elif t in ('add_reaction', 'voice_disconnect'):
                if t == 'voice_disconnect' and d.get('context') == 'stream':
                    continue
                if cid not in channels:
                    kind = {'1': 'dm', '3': 'group'}.get(str(d.get('channel_type')), 'server' if gid else 'other')
                    channels[cid] = [kind, 'Channel · ' + cid[-5:], gid]
                if t == 'add_reaction':
                    name = d.get('emoji_name') or ''
                    reactions.append((local(ts), cid, name if '�' not in name else ''))
                else:
                    duration = float(d.get('duration') or 0)/1000
                    if duration > 0:
                        calls.append((ts-duration, ts, cid, float(d.get('duration_speaking') or 0),
                                      float(d.get('duration_listening') or 0)))
            elif t == 'launch_game':
                name = d.get('game')
                if d.get('is_launcher') or (name and name.lower() in
                    ('visual studio code', 'wallpaper_engine', 'wallpaper engine', 'minecraft launcher')):
                    continue
                if name and d.get('game_id'):
                    app_names[str(d['game_id']), name] += 1
                launches.append((local(ts), name or ''))
            elif t == 'application_closed':
                secs = int(d.get('activity_duration_s') or 0)
                total = d.get('total_duration_s')
                games.append((int(ts), str(d['application_id']), int(total) if total is not None else None, secs))
    for cid, channel in opened.items():
        channels.setdefault(cid, channel)
    named = {i: name for (i, name), count in reversed(app_names.most_common())}
    for cid, (kind, title, gid) in channels.items():
        if kind != 'server' or gid:
            continue
        gid = info.get(cid)
        fallback = (idx.get(cid) or '').partition(', ')[2]
        if not gid and fallback:
            gid = next((i for i, n in guilds.items() if n == fallback), 'old-' + fallback)
        if gid:
            channels[cid][2] = gid
            if fallback:
                guilds.setdefault(gid, fallback)
    return channels, guilds, views, reactions, calls, games, launches, named, hourly_opens


def intervals(start, end):
    # Split in real time so even daylight saving changes preserve total seconds.
    while start < end:
        stop = min(end, (start // 3600 + 1)*3600)
        yield local(start), round(stop-start, 3)
        start = stop


def build():
    OUT.mkdir(exist_ok=True)
    channels, guilds, views, reactions, calls, games, launches, named, hourly_opens = extract()
    years = collections.defaultdict(lambda: {k: [] for k in 'mrvgalh'})
    def add(k, ts, *values):
        y = dt.datetime.fromtimestamp(ts, dt.UTC).year
        years[y][k].append([ts, *values])

    ids = {cid: i for i,cid in enumerate(channels)}
    for path in (DATA / 'Messages').glob('*/messages.json'):
        cid = str(read(path.with_name('channel.json'))['id'])
        i = ids[cid]
        for m in read(path):
            ts = dt.datetime.fromisoformat(m['Timestamp']).replace(tzinfo=dt.UTC)
            add('m', local(ts.timestamp()), i, m['Contents'] or '', len((m['Attachments'] or '').split()))
    for (ts, cid), opens in hourly_opens.items():
        add('h', ts, ids[cid], opens)
    for ts, cid, name in reactions:
        add('r', ts, ids[cid], name)
    for ts, gid in views:
        add('a', ts, gid)
    last = 0
    for index,(start, end, cid, speaking, listening) in enumerate(sorted(calls)):
        # A reconnect can generate overlapping intervals. Count each second once.
        length = end-start
        for ts, seconds in intervals(max(start, last), end):
            add('v', ts, ids[cid], index, seconds, round(speaking*seconds/length, 2),
                round(listening*seconds/length, 2))
        last = max(end, last)
    # Discord's running totals include time omitted from the individual durations.
    # Assign increases to their observation, never synthesize a session start.
    high = collections.Counter()
    for index,(ts, app, total, secs) in enumerate(sorted(games, key=lambda g:g[0])):
        name = named.get(app, 'App · ' + app[-6:])
        delta = max(0, total-high[app]) if total is not None else secs
        high[app] += delta
        add('g', local(ts), name, index, delta)
    user = read(DATA / 'Account/user.json')
    for row in user.get('user_activity_application_statistics', []):
        app = str(row['application_id'])
        if app not in high or not row.get('last_played_at'):
            continue
        delta = int(row['total_duration']) - high[app]
        if delta > 0:
            ts = dt.datetime.fromisoformat(row['last_played_at']).timestamp()
            add('g', local(ts), named.get(app, 'App · ' + app[-6:]), -1, delta)
    for ts, name in launches:
        add('l', ts, name)
    ranges = {}
    for year, data in sorted(years.items()):
        for rows in data.values():
            rows.sort()
        times = [r[0] for rows in data.values() for r in rows]
        ranges[year] = [min(times),max(times)]
        payload = json.dumps(data, separators=(',', ':'),ensure_ascii=False).encode()
        packed = base64.b64encode(gzip.compress(payload, compresslevel=5, mtime=0)).decode()
        (OUT / f'{year}.js').write_text(f'loadYear({year},"{packed}")')
        print(year, {k:len(v) for k,v in data.items()}, 'voice minutes', round(sum(x[3] for x in data['v'])/60),
              'play hours', round(sum(x[3] for x in data['g'])/3600,1), flush=True)
    meta = dict(user=user['username'], channels=list(channels.values()), guilds=guilds, ranges=ranges)
    (OUT / 'index.js').write_text('window.archive=' + json.dumps(meta, separators=(',', ':')) + ';')
    shutil.copyfile(DATA / 'Account/avatar.png', OUT / 'avatar.png')
    print('Unmapped apps', len(set(app for _,app,_,_ in games)-named.keys()))


if __name__ == '__main__':
    build()

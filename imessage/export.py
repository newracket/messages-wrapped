"""Read only the local Messages database. No network access or third-party modules."""
import argparse
import base64
from collections import Counter, defaultdict
from datetime import datetime, timezone
import gzip
import json
import math
import os
from pathlib import Path
import plistlib
import re
import sqlite3
import sys
import tempfile
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
ZONE = ZoneInfo('America/Los_Angeles')
EPOCH = 978307200
TAPS = ['❤️', '👍', '👎', '😂', '‼️', '❓', 'Emoji', 'Sticker']


def instant(value):
    seconds = int(value or 0)
    for scale in (10**9, 10**6, 1000, 1):
        if abs(seconds) >= scale * 10**7:
            return EPOCH + seconds / scale
    return EPOCH + seconds


def normalize(handle):
    raw = str(handle or '').strip().lower()
    if '@' in raw:
        return raw
    number = re.sub(r'[^0-9]', '', raw)
    if len(number) == 11 and number[0] == '1':
        number = number[1:]
    return number if number and not re.search('[a-z]',raw) else raw


def body_text(blob):
    # Read only the first attributed string. Never instantiate archived classes.
    if not blob:
        return ''
    if blob.startswith(b'bplist'):
        try:
            objects = plistlib.loads(blob)['$objects']
            for obj in objects:
                if isinstance(obj,dict) and 'NS.string' in obj:
                    text=obj['NS.string']
                    if isinstance(text,plistlib.UID):
                        text=objects[text.data]
                    if isinstance(text,str):
                        return text
        except (KeyError,ValueError,IndexError,TypeError,plistlib.InvalidFileException):
            pass
        return ''
    match = re.search(rb'NSString.{0,32}?\x01\x2b', blob, re.S)
    if not match:
        return ''
    i = match.end()
    if i >= len(blob):
        return ''
    length = blob[i]
    i += 1
    if length in (0x81,0x82):
        size = 2 if length==0x81 else 4
        length = int.from_bytes(blob[i:i+size],'little')
        i += size
    if length > len(blob)-i:
        return ''
    try:
        return blob[i:i+length].decode('utf-8')
    except UnicodeDecodeError:
        return ''


def read_db(path):
    db = sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True,timeout=12)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA query_only=ON')
    db.execute('PRAGMA trusted_schema=OFF')
    db.execute('BEGIN')
    return db


def build(db, contacts, out):
    def cols(table):
        return {r[1] for r in db.execute('PRAGMA table_info('+table+')')}
    m,c=cols('message'),cols('chat')
    if not {'date','is_from_me','service'}<=m or not c:
        raise ValueError('Select the Messages chat.db database.')
    handles={r[0]:r[1] for r in db.execute('SELECT ROWID,id FROM handle')}
    labels=defaultdict(set)
    for entry in contacts:
        for key in entry['handles']:
            if normalize(key) and entry.get('name'):
                labels[normalize(key)].add(entry['name'])
    def label(value):
        v=normalize(value)
        if len(labels[v])==1:
            return next(iter(labels[v]))
        if '@' in v:
            return v[:2]+'•••@'+v.split('@')[-1]
        return '••• '+v[-4:] if v else 'Unknown'
    members=defaultdict(list)
    if cols('chat_handle_join'):
        for row in db.execute('SELECT chat_id,handle_id FROM chat_handle_join'):
            if row[1] in handles:
                members[row[0]].append(handles[row[1]])
    chat_info={}
    for row in db.execute('SELECT ROWID AS cid,* FROM chat'):
        cid=row['cid']
        people=members[cid]
        title=(row['display_name'] if 'display_name' in c else '') or ''
        group=len(people)>1 or ('style' in c and row['style']==43) or ('guid' in c and ';+;' in (row['guid'] or ''))
        if group:
            title=title or ', '.join(label(p) for p in people[:4])+(' +'+str(len(people)-4) if len(people)>4 else '')
        else:
            title=label(people[0] if people else row['chat_identifier'])
        chat_info[cid]=['group' if group else 'dm',title or 'Group '+str(cid)]
    files={}
    if cols('message_attachment_join'):
        files=dict(db.execute('SELECT message_id,COUNT(DISTINCT attachment_id) FROM message_attachment_join GROUP BY message_id'))
    fields='date text attributedBody is_from_me service associated_message_type associated_message_emoji item_type is_system_message is_sent is_deleted is_spam is_service_message date_retracted thread_originator_guid handle_id'.split()
    sql='SELECT m.ROWID AS mid,j.chat_id,'+','.join(('m.'+k if k in m else 'NULL AS '+k) for k in fields)+'''
        FROM message m JOIN chat_message_join j ON m.ROWID=j.message_id
        WHERE m.date > 0 AND lower(m.service) IN ('imessage','sms','rcs','mms')
        ORDER BY m.date, m.ROWID, j.chat_id'''
    byyear=defaultdict(list)
    ids={}
    chats=[]
    seen=set()
    missing=0
    for r in db.execute(sql):
        mid,cid=r['mid'],r['chat_id']
        if mid in seen or cid not in chat_info or any(r[k] for k in ('item_type','is_system_message','is_deleted','is_spam','is_service_message','date_retracted')):
            continue
        if r['is_from_me'] and r['is_sent']==0:
            continue
        seen.add(mid)
        kind=r['associated_message_type'] or 0
        if 3000<=kind<4000:
            continue
        tap=''
        if 2000<=kind<=2007:
            tap=r['associated_message_emoji'] or TAPS[kind-2000]
        elif kind not in (0,1000):
            continue
        text=''
        if not tap:
            text=(r['text'] or body_text(r['attributedBody'])).replace('\ufffc',' ').replace('\ufffd',' ').strip()
            if not text and not files.get(mid):
                missing+=1
        ts=instant(r['date'])
        local=datetime.fromtimestamp(ts,ZONE)
        if cid not in ids:
            ids[cid]=len(chats)
            chats.append(chat_info[cid][:])
        byyear[local.year].append([int(ts+local.utcoffset().total_seconds()),ids[cid],text,files.get(mid,0),
                                   int(r['is_from_me']),r['service'].lower(),tap,int(ts),bool(r['thread_originator_guid'])])
    if not byyear:
        raise ValueError('No supported messages found. Check the selected database and Messages sync.')
    # Disambiguate duplicate names without storing phone numbers or address books.
    freq=Counter(tuple(ch) for ch in chats)
    for i,ch in enumerate(chats):
        if freq[tuple(ch)]>1:
            ch[1]+=' · '+str(i+1)
    ranges={}
    out.mkdir(exist_ok=True,parents=True,mode=0o700)
    def save(name, data):
        temp=out/(name+'.part')
        temp.write_text(data,encoding='utf-8')
        temp.chmod(0o600)
        temp.replace(out/name)
    for year,rows in sorted(byyear.items()):
        rows.sort(key=lambda r:r[7])
        ranges[year]=[min(r[0] for r in rows),max(r[0] for r in rows)]
        payload=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()
        data=base64.b64encode(gzip.compress(payload,compresslevel=4,mtime=0)).decode()
        save(f'{year}.js',f'loadYear({year},"{data}")')
    meta=dict(channels=chats,ranges=ranges,missing=missing,hasIMessage=any(r[5]=='imessage' for r in byyear[max(byyear)]),matched=sum(len(labels[normalize(h)])==1 for h in set(handles.values())))
    save('index.js','window.archive='+json.dumps(meta)+';')
    for f in out.glob('[0-9][0-9][0-9][0-9].js'):
        if int(f.stem) not in ranges and f.read_bytes()[:9]==b'loadYear(':
            f.unlink()
    print(f'{len(chats)} conversations, {sum(map(len,byyear.values()))} messages and reactions. {meta["matched"]} contact handles matched.')


def build_calls(db, contacts, out):
    fields = {row[1].upper() for row in db.execute('PRAGMA table_info(ZCALLRECORD)')}
    required = {'ZDATE', 'ZDURATION', 'ZORIGINATED', 'ZANSWERED'}
    if not required <= fields:
        raise ValueError('Choose the CallHistory.storedata database.')
    optional = ['ZCALLTYPE', 'ZSERVICE_PROVIDER', 'ZCALL_CATEGORY', 'ZADDRESS',
                'ZPARTICIPANTGROUPUUID', 'ZUNIQUE_ID']
    columns = ', '.join(f if f in fields else f'NULL AS {f}' for f in optional)
    where = 'WHERE ZDELETIONDATE IS NULL OR ZDELETIONDATE = 0' if 'ZDELETIONDATE' in fields else ''
    records = db.execute(f'SELECT ZDATE, ZDURATION, ZORIGINATED, ZANSWERED, {columns}'
                         f' FROM ZCALLRECORD {where} ORDER BY ZDATE DESC')
    names = defaultdict(set)
    for contact in contacts:
        for handle in contact['handles']:
            if contact['name'] and normalize(handle):
                names[normalize(handle)].add(contact['name'])

    seen, people, labels, calls = set(), {}, [], []
    for date, duration, outgoing, answered, kind, provider, category, address, group, uid in records:
        if not isinstance(date, (float, int)) or not math.isfinite(date) or date <= 0:
            continue
        if uid and uid in seen:
            continue
        if uid:
            seen.add(uid)
        if kind == 8:
            service = 'video'
        elif kind == 16:
            service = 'audio'
        elif provider == 'com.apple.FaceTime' or category == 2:
            service = 'facetime'
        elif kind == 1 or provider == 'com.apple.Telephony' or category == 1:
            service = 'phone'
        else:
            service = 'other'
        valid_duration = isinstance(duration, (float, int)) and math.isfinite(duration) and duration > 0
        seconds = math.floor(duration) if valid_duration else 0
        direction = {0: 'incoming', 1: 'outgoing'}.get(outgoing, 'unknown')
        if valid_duration or answered == 1:
            status = 'answered'
        elif outgoing == 0 and answered == 0:
            status = 'missed'
        elif outgoing == 1 and answered == 0:
            status = 'unanswered'
        else:
            status = 'unknown'
        handle = normalize(re.sub(r'^(tel|mailto):', '', str(address or ''), flags=re.I))
        identity = ('group', group) if group else ('person', handle)
        if identity not in people:
            people[identity] = len(labels)
            if group:
                label = f'Group call {len(labels) + 1}'
            elif len(names[handle]) == 1:
                label = next(iter(names[handle]))
            else:
                label = f'Caller {len(labels) + 1}' if handle else 'Unknown caller'
            labels.append(label)
        calls.append([int(date + EPOCH), seconds, service, direction, status, people[identity]])

    out.mkdir(exist_ok=True, parents=True, mode=0o700)
    with tempfile.NamedTemporaryFile(dir=out, mode='w', encoding='utf-8', delete=False) as export:
        temporary = Path(export.name)
        try:
            export.write('window.callArchive=')
            json.dump({'calls': calls, 'labels': labels}, export, separators=(',', ':'))
            export.write(';')
            export.close()
            temporary.replace(out / 'index.js')
        finally:
            temporary.unlink(missing_ok=True)
    print(f'{len(calls)} call records imported.')


if __name__=='__main__':
    os.umask(0o077)
    parser=argparse.ArgumentParser()
    parser.add_argument('database', nargs='?', type=Path)
    parser.add_argument('--contacts-stdin', action='store_true')
    parser.add_argument('--calls', action='store_true')
    parser.add_argument('--output', type=Path)
    args=parser.parse_args()
    dashboard = ROOT.parent / 'calls' if args.calls else ROOT
    filename = 'CallHistory.storedata' if args.calls else 'chat.db'
    folder = 'Library/Application Support/CallHistoryDB' if args.calls else 'Library/Messages'
    copied = dashboard / 'import' / filename
    database = args.database or (copied if copied.is_file() else Path.home() / folder / filename)
    try:
        with read_db(database) as db:
            exporter = build_calls if args.calls else build
            exporter(db,json.load(sys.stdin) if args.contacts_stdin else [],args.output or dashboard / 'private')
    except (OSError,sqlite3.Error,ValueError) as error:
        sys.exit('Import unavailable. '+str(error))

"""Read local Apple call history and produce a private call recap."""
import argparse
from collections import defaultdict
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
EPOCH = 978307200


def normalize(handle):
    raw = str(handle or '').strip().lower()
    if '@' in raw:
        return raw
    number = re.sub(r'[^0-9]', '', raw)
    if len(number) == 11 and number[0] == '1':
        number = number[1:]
    return number if number and not re.search('[a-z]',raw) else raw


def read_db(path):
    db = sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True,timeout=12)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA query_only=ON')
    db.execute('PRAGMA trusted_schema=OFF')
    db.execute('BEGIN')
    return db


def call_participants(db):
    """Find the Core Data relation without assuming its generated numeric prefixes."""
    members = defaultdict(list)
    handle_fields = {row[1].upper() for row in db.execute('PRAGMA table_info(ZHANDLE)')}
    if not {'Z_PK', 'ZVALUE'} <= handle_fields:
        return members
    for (table,) in db.execute("SELECT name FROM sqlite_master WHERE type='table'"):
        if not re.fullmatch(r'Z_\d+REMOTEPARTICIPANTHANDLES', table, re.I):
            continue
        columns = [row[1] for row in db.execute(f'PRAGMA table_info({table})')]
        call_column = next((c for c in columns if re.fullmatch(r'Z_\d+REMOTEPARTICIPANTCALLS', c, re.I)), None)
        handle_column = next((c for c in columns if re.fullmatch(r'Z_\d+REMOTEPARTICIPANTHANDLES', c, re.I)), None)
        if call_column and handle_column:
            sql = f'SELECT j.{call_column}, h.ZVALUE FROM {table} j JOIN ZHANDLE h ON j.{handle_column}=h.Z_PK'
            for call, handle in db.execute(sql):
                if handle:
                    members[call].append(handle)
    return members


def build_calls(db, contacts, out):
    fields = {row[1].upper() for row in db.execute('PRAGMA table_info(ZCALLRECORD)')}
    required = {'ZDATE', 'ZDURATION', 'ZORIGINATED', 'ZANSWERED'}
    if not required <= fields:
        raise ValueError('Choose the CallHistory.storedata database.')
    optional = ['ZCALLTYPE', 'ZSERVICE_PROVIDER', 'ZCALL_CATEGORY', 'ZADDRESS',
                'ZPARTICIPANTGROUPUUID', 'ZUNIQUE_ID', 'Z_PK', 'ZNAME']
    columns = ', '.join(f if f in fields else f'NULL AS {f}' for f in optional)
    where = 'WHERE ZDELETIONDATE IS NULL OR ZDELETIONDATE = 0' if 'ZDELETIONDATE' in fields else ''
    records = db.execute(f'SELECT ZDATE, ZDURATION, ZORIGINATED, ZANSWERED, {columns}'
                         f' FROM ZCALLRECORD {where} ORDER BY ZDATE DESC')
    members = call_participants(db)
    contact_handles, contact_names = defaultdict(set), defaultdict(set)
    for index, contact in enumerate(contacts):
        if not contact['name']:
            continue
        contact_names[contact['name'].strip().casefold()].add(index)
        for handle in contact['handles']:
            if normalize(handle):
                contact_handles[normalize(handle)].add(index)

    seen, people, labels, calls = set(), {}, [], []

    def identify(address, stored_name=''):
        handle = normalize(re.sub(r'^(tel|mailto):', '', str(address or ''), flags=re.I))
        candidates = contact_handles[handle] or contact_names[str(stored_name or '').strip().casefold()]
        if len(candidates) == 1:
            index = next(iter(candidates))
            return ('contact', index), contacts[index]['name']
        return ('handle', handle), None if handle else 'Unknown caller'

    def label_id(identity, label=None):
        if identity not in people:
            people[identity] = len(labels)
            prefix = 'Group call' if identity[0] == 'group' else 'Caller'
            labels.append(label or f'{prefix} {len(labels) + 1}')
        return people[identity]

    for date, duration, outgoing, answered, kind, provider, category, address, group, uid, pk, stored_name in records:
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
        participants = dict(identify(handle) for handle in members[pk])
        if len(participants) > 1 or group and not participants:
            identity = ('group', tuple(sorted(participants, key=str)) if participants else group)
            identifier = label_id(identity)
            included = [label_id(person, label) for person, label in participants.items()]
        else:
            identity, label = identify(address, stored_name)
            if participants and (group or not address or identity[0] != 'contact'):
                person, person_label = next(iter(participants.items()))
                if group or not address or person[0] == 'contact':
                    identity, label = person, person_label
            identifier = label_id(identity, label)
            included = []
        calls.append([int(date + EPOCH), seconds, service, direction, status, identifier, included])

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
    parser.add_argument('--output', type=Path)
    args=parser.parse_args()
    copied = ROOT / 'import' / 'CallHistory.storedata'
    database = args.database or (copied if copied.is_file() else Path.home() / 'Library/Application Support/CallHistoryDB/CallHistory.storedata')
    try:
        with read_db(database) as db:
            build_calls(db,json.load(sys.stdin) if args.contacts_stdin else [],args.output or ROOT / 'private')
    except (OSError,sqlite3.Error,ValueError) as error:
        sys.exit('Import unavailable. '+str(error))

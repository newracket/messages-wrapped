import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from export import build_calls, read_db


class TestCallImporter(unittest.TestCase):
    def test_call_history(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source = root / 'CallHistory.storedata'
            writer = sqlite3.connect(source)
            writer.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE ZCALLRECORD (
                    ZDATE REAL, ZDURATION REAL, ZORIGINATED INTEGER, ZANSWERED INTEGER,
                    ZCALLTYPE INTEGER, ZADDRESS TEXT, ZUNIQUE_ID TEXT, ZDELETIONDATE REAL,
                    Z_PK INTEGER, ZPARTICIPANTGROUPUUID TEXT
                );
                INSERT INTO ZCALLRECORD VALUES
                    (800000004,90.7,1,0,8,'tel:+1 (555) 010-0222','a',NULL,1,NULL),
                    (800000004,90.7,1,0,8,'5550100222','a',NULL,2,NULL),
                    (800000003,0,0,0,16,'nobody@example.com','b',NULL,3,NULL),
                    (800000002,0,1,0,1,'nobody@example.com','c',NULL,4,NULL),
                    (800000001,25,0,1,1,'nobody@example.com','d',800000005,5,NULL),
                    (800000000,60,1,1,8,NULL,'group',NULL,6,'group-id'),
                    (799999999,15,1,1,16,'river@apple.example','alias',NULL,7,NULL),
                    (799999998,35,0,1,8,NULL,'one-participant',NULL,10,'second-group-id');
                CREATE TABLE ZHANDLE (Z_PK INTEGER PRIMARY KEY, ZVALUE TEXT);
                INSERT INTO ZHANDLE VALUES (8,'river@apple.example'), (9,'another@example.com');
                CREATE TABLE Z_7REMOTEPARTICIPANTHANDLES (Z_7REMOTEPARTICIPANTCALLS INTEGER, Z_3REMOTEPARTICIPANTHANDLES INTEGER);
                INSERT INTO Z_7REMOTEPARTICIPANTHANDLES VALUES (6,8),(6,9),(10,8);
            """)
            try:
                with read_db(source) as db:
                    out = root / 'private'
                    build_calls(db, [{'name': 'River', 'handles': ['5550100222', 'river@apple.example']}], out)
                export = (out / 'index.js').read_text()
                self.assertNotIn('nobody@example.com', export)
                self.assertNotIn('river@apple.example', export)
                data = json.loads(export.removeprefix('window.callArchive=').removesuffix(';'))
                self.assertEqual(data['labels'], ['River', 'Caller 2', 'Group call 3', 'Caller 4'])
                self.assertEqual([row[1:] for row in data['calls']], [
                    [90, 'video', 'outgoing', 'answered', 0, []],
                    [0, 'audio', 'incoming', 'missed', 1, []],
                    [0, 'phone', 'outgoing', 'unanswered', 1, []],
                    [60, 'video', 'outgoing', 'answered', 2, [0, 3]],
                    [15, 'audio', 'outgoing', 'answered', 0, []],
                    [35, 'video', 'incoming', 'answered', 0, []],
                ])
            finally:
                writer.close()

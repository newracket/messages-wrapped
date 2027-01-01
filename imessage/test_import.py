import base64
import gzip
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from export import build,build_calls,read_db,normalize,body_text,instant

def fixture(root):
    db=sqlite3.connect(root/'chat.db')
    db.executescript("""
    CREATE TABLE message(date INTEGER, text TEXT, attributedBody BLOB, is_from_me INTEGER, service TEXT, item_type INTEGER, associated_message_type INTEGER, is_sent INTEGER);
    CREATE TABLE chat(chat_identifier TEXT, display_name TEXT, style INTEGER);
    CREATE TABLE handle(id TEXT);
    CREATE TABLE chat_message_join(chat_id INTEGER,message_id INTEGER);
    CREATE TABLE chat_handle_join(chat_id INTEGER,handle_id INTEGER);
    CREATE TABLE message_attachment_join(message_id INTEGER,attachment_id INTEGER);
    INSERT INTO handle VALUES ('+15550100222'),('person@example.org');
    INSERT INTO chat VALUES ('+15550100222',NULL,45),('chat123','Picnic club',43);
    INSERT INTO chat_handle_join VALUES (1,1),(2,1),(2,2);
    INSERT INTO message_attachment_join VALUES (6,3),(6,4);
    """)
    for n,(chat,text,mine,service,kind) in enumerate([
        (1,'hello 🌼',1,'iMessage',0),(1,None,0,'iMessage',0),(1,'Tapback',0,'iMessage',2000),
        (1,'Removed',0,'iMessage',3000),(1,'hi',1,'SMS',0),(2,None,1,'iMessage',0),
        (2,'what time?',0,'iMessage',0),(2,'seven',1,'iMessage',0)],1):
        body=b'\x01\x84\x01\x01NSString\x01\x94\x84\x01+\x05hello' if n==2 else None
        db.execute('INSERT INTO message VALUES (?,?,?,?,?,0,?,1)',((800000000+60*n)*10**9,text,body,mine,service,kind))
        db.execute('INSERT INTO chat_message_join VALUES (?,?)',(chat,n))
    db.execute('INSERT INTO chat_message_join VALUES (1,1)')
    db.commit()
    db.close()
    return root/'chat.db'

class TestImporter(unittest.TestCase):
    def test_call_history(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source = root / 'CallHistory.storedata'
            writer = sqlite3.connect(source)
            writer.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE ZCALLRECORD (
                    ZDATE REAL, ZDURATION REAL, ZORIGINATED INTEGER, ZANSWERED INTEGER,
                    ZCALLTYPE INTEGER, ZADDRESS TEXT, ZUNIQUE_ID TEXT, ZDELETIONDATE REAL
                );
                INSERT INTO ZCALLRECORD VALUES
                    (800000004,90.7,1,0,8,'tel:+1 (555) 010-0222','a',NULL),
                    (800000004,90.7,1,0,8,'5550100222','a',NULL),
                    (800000003,0,0,0,16,'nobody@example.com','b',NULL),
                    (800000002,0,1,0,1,'nobody@example.com','c',NULL),
                    (800000001,25,0,1,1,'nobody@example.com','d',800000005);
            """)
            try:
                with read_db(source) as db:
                    out = root / 'private'
                    build_calls(db, [{'name': 'River', 'handles': ['5550100222']}], out)
                export = (out / 'index.js').read_text()
                self.assertNotIn('nobody@example.com', export)
                data = json.loads(export.removeprefix('window.callArchive=').removesuffix(';'))
                self.assertEqual(data['labels'], ['River', 'Caller 2'])
                self.assertEqual([row[1:] for row in data['calls']], [
                    [90, 'video', 'outgoing', 'answered', 0],
                    [0, 'audio', 'incoming', 'missed', 1],
                    [0, 'phone', 'outgoing', 'unanswered', 1],
                ])
            finally:
                writer.close()

    def test_local_database(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            source=fixture(root)
            raw=source.read_bytes()
            with read_db(source) as db:
                with self.assertRaises(sqlite3.OperationalError):
                    db.execute('DELETE FROM chat')
                build(db,[dict(name='River',handles=['(555) 010-0222'])],root/'out')
            self.assertEqual(raw,source.read_bytes())
            meta=json.loads((root/'out/index.js').read_text().split('=',1)[1][:-1])
            self.assertEqual(meta['channels'],[['dm','River'],['group','Picnic club']])
            js=(root/'out/2026.js').read_text()
            rows=json.loads(gzip.decompress(base64.b64decode(js.split('"')[1])))
            self.assertEqual(len(rows),7)
            self.assertEqual(rows[1][2],'hello')
            self.assertEqual(rows[2][6],'❤️')
            self.assertEqual(rows[3][5],'sms')
            self.assertEqual(rows[4][3],2)
    def test_formats(self):
        self.assertEqual(normalize('A@Example.com'),'a@example.com')
        self.assertEqual(instant(800000000),instant(800000000000000000))
        self.assertEqual(body_text(b'NSString\x01+\x81\x00\x01'+256*b'x'),'x'*256)
        self.assertEqual(body_text(b'bad'),'')

if __name__=='__main__':unittest.main()

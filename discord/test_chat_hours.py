import datetime as dt
import unittest
from unittest.mock import patch

import build


class HourlyOpensTest(unittest.TestCase):
    def test_opens_by_chat_and_pacific_hour(self):
        rows = [
            ('07:59:59', 'a', 'active'), ('08:00:00', 'a', 'focused'),
            ('08:20:00', 'a', None), ('08:21:00', 'b', 'active'),
            ('08:22:00', 'a', 'background'), ('08:23:00', 'a', 'unfocused'),
            ('08:24:00', 'a', 'inactive'), ('08:25:00', '', 'active'),
        ]
        events = [dict(event_type='channel_opened', timestamp=f'2026-01-01T{time}Z',
                       channel_id=cid, client_app_state=state) for time, cid, state in rows]
        with patch.object(build, 'DATA') as data, patch.object(build, 'read', return_value={}), \
                patch.object(build, 'events', side_effect=[events, []]):
            data.glob.return_value = []
            opens = build.extract()[-1]
        midnight = int(dt.datetime(2026, 1, 1, tzinfo=dt.UTC).timestamp())
        self.assertEqual(opens, {(midnight-3600, 'a'): 1, (midnight, 'a'): 2, (midnight, 'b'): 1})


if __name__ == '__main__':
    unittest.main()

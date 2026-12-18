import tempfile
import unittest
from pathlib import Path

import care
import manager
import registration
import server
import student
from demo_class import DemoClass


class DemoClassTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        path = Path(folder.name) / 'demo.sqlite3'
        server.setup(path, demo=False)
        cls.db = server.connect(path)
        cls.addClassCleanup(cls.db.close)
        teacher_pw, student_pw = DemoClass(cls.db).populate()

        def login(username, role, password):
            account = registration.authenticate(cls.db, dict(username=username, role=role, password=password))
            return server.public_user(account)

        cls.teacher = login('zjteacher', 'manager', teacher_pw)
        cls.students = [login(f'zj{i:02}', 'student', student_pw) for i in range(1, 6)]

    def test_group_and_sharing(self):
        state = manager.handle(self.db, self.teacher, 'GET', '/api/manage', {})
        self.assertEqual(state['group']['members'], 20)
        self.assertEqual([r['count'] for r in state['group']['activity']], [13, 11, 10, 8])
        self.assertCountEqual([r['status'] for r in state['inbox']], ['new', 'following', 'done'])
        with self.db:
            roster = care.handle(self.db, self.teacher, 'GET', '/api/care/manager', {})['roster']
        self.assertEqual({r['username'] for r in roster if r['until']}, {'zj01', 'zj02', 'zj03'})
        self.assertEqual([r['username'] for r in roster if r.get('flag_day')], ['zj03'])
        for user in self.students[3:]:
            with self.assertRaises(PermissionError), self.db:
                care.handle(self.db, self.teacher, 'POST', '/api/care/curve', {'student': user['id']})

    def test_student_examples(self):
        states = [student.handle(self.db, user, 'GET', '/api/student/overview', {}) for user in self.students]
        self.assertEqual([s['recommended'] for s in states], ['start', 'rest', 'settle', 'move', 'start'])
        self.assertEqual(len(states[1]['observations']), 28)
        self.assertTrue(all(len(s['cards']) == 3 for s in states))
        self.assertEqual(self.db.execute('SELECT count(*) FROM journal_entries WHERE width>0').fetchone()[0], 5)
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_second_load_does_not_replace_users(self):
        with self.assertRaises(ValueError):
            DemoClass(self.db).populate()
        self.assertEqual(self.db.execute('SELECT count(*) FROM users').fetchone()[0], 21)

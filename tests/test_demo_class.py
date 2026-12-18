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
        DemoClass(cls.db).populate()

        def login(username, role):
            account = registration.authenticate(cls.db, dict(username=username, role=role, password='123456789'))
            return server.public_user(account)

        cls.teacher = login('zjteacher', 'manager')
        cls.students = [login(f'zj{i:02}', 'student') for i in range(1, 6)]

    def test_shared_password_is_limited_to_seeded_accounts(self):
        for i in range(6, 21):
            data = dict(username=f'zj{i:02}', role='student', password='123456789')
            self.assertIsNotNone(registration.authenticate(self.db, data), data['username'])
        self.assertEqual(self.db.execute('SELECT count(DISTINCT salt) FROM users').fetchone()[0], 21)
        with self.assertRaisesRegex(ValueError, '密码长度'):
            registration.register(self.db, dict(username='new_student', role='student', name='新同学',
                                                gender='male', password='123456789'), demo=True)

    def test_shared_password_still_requires_matching_role_and_password(self):
        for username, role, wrong_role in [('zjteacher', 'manager', 'student'),
                                            ('zj01', 'student', 'manager')]:
            with self.subTest(username=username):
                wrong_portal = dict(username=username, role=wrong_role, password='123456789')
                wrong_password = dict(username=username, role=role, password='123456788')
                self.assertIsNone(registration.authenticate(self.db, wrong_portal))
                self.assertIsNone(registration.authenticate(self.db, wrong_password))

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

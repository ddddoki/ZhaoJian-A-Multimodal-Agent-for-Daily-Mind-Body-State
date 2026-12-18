"""Fictional class fixtures for the isolated, disposable --demo-class server."""

import base64
import secrets
from datetime import date, datetime, timedelta
from pathlib import Path

import campus
import care
import journal
import manager
import personal
import pet
import planner
import registration
import student
import wellness

COHORT = '照见演示班'
DEMO_PASSWORD = '123456789'
MEDIA = Path(__file__).resolve().parent / 'web' / 'media'
NAMES = (
    '许星禾', '陆子昂', '周雨桐', '方远舟', '苏小满',
    '姜知夏', '夏明川', '邓芷宁', '蒋欣雨', '罗昱辰',
    '唐一帆', '彭思源', '梁安然', '郑清越', '于景行',
    '乔念', '魏嘉树', '秦书瑶', '贺云开', '何沐晴',
)

# The first five students exercise different combinations of student features.
SCENARIOS = [
    dict(
        moods=[3, 4, 3, 2, 3, 4, 4], today=(4, 2, 4),
        word='开心', context='图书馆', need='迈出第一步', picture='study',
        story='把小组报告最难写的一段拆成了三个问题，第一段终于写完了。',
        preference='拆小任务后，我更容易开始。',
        event='项目交流', place='创新工坊', device='星环手环',
        method='窗前听一首歌', description='把耳机音量调低，听完一首熟悉的歌。',
    ),
    dict(
        moods=[4, 4, 3, 4, 3, 3, 3], today=(2, 3, 2),
        word='疲惫', context='实验室', need='歇一会儿', picture='window',
        story='昨天调试到很晚，今天读代码总是走神。试着离开屏幕看一会儿远处。',
        preference='连续学习后喜欢到窗边安静几分钟。',
        event='实验记录整理', place='实验室', device='晨光手表',
        method='看看远处', description='站在窗边找出三种绿色。',
    ),
    dict(
        moods=[4, 3, 4, 3, 2, 2, 2], today=(3, 5, 3),
        word='焦虑', context='教学楼', need='理清思绪', picture='dusk',
        story='答辩和两门考试排得很近，我担心准备不过来，想先把复习顺序排好。',
        preference='一次只聊一件事，先听我说完。',
        event='复习小组讨论', place='自习室', device='小雨手环',
        method='给事情排个序', description='写下手头最重要的两件事，圈出一件。',
    ),
    dict(
        moods=[3, 4, 4, 3, 3, 3, 2], today=(3, 3, 4),
        word='委屈', context='宿舍', need='有人听我说', picture='moon',
        story='和室友约好的小组分工临时变了。我想找个时间把昨天的误会说开。',
        preference='给我留一点时间组织语言。',
        event='羽毛球社训练', place='体育馆', device='运动手表',
        method='去操场散步', description='先沿着跑道慢慢走一小段。',
    ),
    dict(
        moods=[3, 3, 4, 3, 4, 4, 5], today=(5, 1, 5),
        word='期待', context='校园草地', need='迈出第一步', picture='meadow',
        story='把昨天的讨论整理成提纲，下午想约大家一起排练一遍。',
        preference='我喜欢先列清单，再决定今天做哪几项。',
        event='模拟答辩排练', place='研讨室 202', device=None,
        method='画一张便签', description='用简单的线条画下今天的天气。',
    ),
]
WEEK = (
    '和室友吃完晚饭，一起绕湖走了半圈。', '整理了书桌，找到了上周的笔记。',
    '试了新的自习座位。', '上午有两节课，中午留了一点空闲。',
    '给小组同学发了这周的进度。', '晚上整理了第二天需要的资料。',
)
NOTES = (
    '刚做完小组展示，心里轻松了些。', '中午在树下坐了一会儿。', '复习进度比原计划慢，先挑一道题做。',
    '把今天的笔记补齐了。', '早课起得有点早，准备午休。', '和朋友去操场走了一圈。',
    '图书馆找到了一本很有趣的书。', '社团活动结束，想早点回去休息。', '项目演示终于顺利跑通。',
    '晚上还有自习，先吃顿热饭。', '把下周的任务排了一遍。', '轮到我讲题了，有点紧张。',
    '在食堂碰到好久没见的朋友。', '今天做完了实验，想听会儿歌。', '下课去湖边吹了吹风。',
)


class DemoClass:
    def __init__(self, db):
        self.db = db

    def day(self, offset):
        return (self.now.date() + timedelta(days=offset)).isoformat()

    def post(self, user, module, route, **data):
        with self.db:
            result = module.handle(self.db, user, 'POST', '/api/' + route, data)
            if result is NotImplemented:
                raise ValueError(route)
            return result

    def seed_user(self, role, username, name, gender=None):
        # Only seed fictional users. Public registration keeps its normal length check.
        salt = secrets.token_hex(16)
        cohort = COHORT if role == 'manager' else ''
        with self.db:
            uid = self.db.execute(
                'INSERT INTO users(username,name,role,cohort,salt,password_hash,gender) VALUES(?,?,?,?,?,?,?)',
                (username, name, role, cohort, salt, registration.password_hash(DEMO_PASSWORD, salt), gender)
            ).lastrowid
        return dict(id=uid, name=name, username=username, gender=gender, role=role, cohort=cohort)

    def populate(self):
        # Never replace an existing class, its credentials or its history.
        if self.db.execute('SELECT 1 FROM users WHERE cohort=?', (COHORT,)).fetchone():
            raise ValueError('演示班已经存在')
        self.teacher = self.seed_user(role='manager', username='zjteacher', name='沈老师')
        students = []
        for n, name in enumerate(NAMES, 1):
            user = self.seed_user(role='student', username=f'zj{n:02}', name=name,
                                  gender='female' if n in (1, 3, 5, 6, 8, 9, 13, 14, 16, 18, 20) else 'male')
            self.post(self.teacher, care, 'care/invite', field='username', query=user['username'])
            invite = self.db.execute('SELECT id FROM care_invitations WHERE student=? AND teacher=?',
                                     (user['id'], self.teacher['id'])).fetchone()
            decision = self.post(user, care, 'care/decision', id=invite['id'], decision='accept')
            user['cohort'] = decision['cohort']
            students.append(user)

        self.now = datetime.now(care.TZ).replace(microsecond=0)
        self.event(self.teacher, 2, '期末互助答疑会', '14:00', '15:00', '活动', '研讨室 201')
        self.event(self.teacher, 5, '软件作品演示与交流', '15:00', '16:30', '活动', '创新工坊')
        self.post(self.teacher, campus, 'campus/board/resource/save', title='课程答疑与预约（演示）',
                  contact='周三下午在研讨室 201，或在班级与求助中联系沈老师。')
        for n, user in enumerate(students, 1):
            if n <= len(SCENARIOS):
                self.scenario(user, n, SCENARIOS[n - 1])
            else:
                self.class_history(user, n)
        self.support(students)

    def event(self, user, offset, title, start, end, kind, place):
        route = 'campus/board/event/save' if user['role'] == 'manager' else 'campus/save'
        self.post(user, campus, route, title=title, kind=kind, place=place,
                  starts=self.day(offset) + 'T' + start, ends=self.day(offset) + 'T' + end)

    def snapshot(self, user, stamp, energy, tension, recovery, mood, note):
        with self.db:
            return self.db.execute(
                'INSERT INTO snapshots(user_id,at,energy,tension,recovery,mood,note) VALUES(?,?,?,?,?,?,?)',
                (user['id'], stamp, energy, tension, recovery, mood, note)).lastrowid

    def card(self, user, source, key, note, stamp):
        self.post(user, student, 'student/card', source=source, source_id=key, note=note)
        with self.db:
            self.db.execute('UPDATE student_cards SET at=? WHERE user_id=? AND source=? AND source_id=?',
                            (stamp, user['id'], source, key))

    def class_history(self, user, n):
        # Distinct participants by rolling window: 13/11 and 10/8 (reports/cards).
        # Students 16–20 have older history only, preserving the anonymity threshold.
        ages = [17 + n % 4, 15]
        if n <= 15:
            ages.extend([13, 11 + n % 2, 9, 7])
        if n <= 13:
            ages.extend([6, 3 + n % 3, 1 + n % 2, 0])
        for ago in ages:
            stamp = int(self.now.timestamp()) - ago * 86400 - 60 * (20 + (29*n + 17*ago) % 245)
            note = NOTES[(n + ago) % len(NOTES)]
            key = self.snapshot(user, stamp, 2 + (n+ago) % 4, 1 + (n*3+ago) % 4,
                                2 + (n+2*ago) % 4, 2 + (2*n+ago) % 4, note)
            if ago >= 14 or (n <= 13 and ago in (7, 11, 12)) or (n <= 11 and ago in (0, 6)):
                self.card(user, 'snapshot', key, note, stamp + 75)

    def action_history(self, user, i, profile):
        for j, mood in enumerate(profile['moods']):
            # Keep today's last report on today's calendar date even at midnight.
            stamp = int(self.now.timestamp()) if j == 6 else int(
                (self.now - timedelta(days=6-j)).replace(hour=14, minute=20+i).timestamp())
            energy, tension, recovery = profile['today'] if j == 6 else (
                2 + (i+j) % 3, 2 + (i+2*j) % 3, 2 + (j+i*2) % 3)
            note = profile['story'] if j == 6 else WEEK[(j+i) % 6]
            self.snapshot(user, stamp, energy, tension, recovery, mood, note)
            if j not in (0, 2, 4, 5):
                continue
            kind = student.recommend(dict(energy=energy, tension=tension, recovery=recovery, mood=mood))
            feedback = ('有帮助', '没变化', '有帮助', '不适合我', '有帮助')[(j+i) % 5]
            with self.db:
                key = self.db.execute(
                    "INSERT INTO student_actions(user_id,kind,at,status,feedback,ended) VALUES(?,?,?,'done',?,?)",
                    (user['id'], kind, stamp+30, feedback, stamp+30+student.ACTIONS[kind][2])).lastrowid
            if j in (2, 5):
                text = {'有帮助': '试过之后轻松了一些，下次还可以试试。', '没变化': '暂时没什么变化，先记下来。',
                        '不适合我': '下次换个更适合自己的方法。'}[feedback]
                self.card(user, 'action', key, text, stamp+380)

    def readings(self, user, i, device):
        if device is None:
            self.post(user, student, 'student/observation', kind='步数（步）', value=5630)
            return
        device += '（模拟）'
        self.post(user, personal, 'data/bind', device=device)
        rows = ['time,metric,value']
        for j in range(7):
            tick = (self.now - timedelta(days=6-j)).isoformat()
            metrics = {
                'sleep_hours': [7.6, 7, 6.5, 7.2, 8, 7.4, 7.8][j] - [0, 1.7, 1, 0.3][i],
                'steps': [4300, 2800, 5000, 4800, 3200, 6100, 4700][j] + 380*i,
                'heart_rate': [75, 74, 78, 75, 72, 76, 73][j] + i*3,
                'hrv_ms': [42, 51, 48, 43, 55, 54, 50][j] - i*3,
            }
            rows.extend(f'{tick},{metric},{round(value, 1)}' for metric, value in metrics.items())
        self.post(user, personal, 'data/import', content='\n'.join(rows), device=device)

    def scenario(self, user, n, profile):
        self.action_history(user, n-1, profile)
        self.readings(user, n-1, profile['device'])
        self.post(user, student, 'student/memory', note=profile['preference'])
        picture = MEDIA / f"scene-{profile['picture']}.webp"
        entry = self.post(user, journal, 'journal/save', story=profile['story'], context=profile['context'],
                          words=[profile['word']], need=profile['need'], caption=profile['context']+' · 校园插画',
                          image=base64.b64encode(picture.read_bytes()).decode('ascii'))
        self.post(user, journal, 'journal/card', id=entry['id'], note=profile['story'])
        if n == 1:
            self.post(user, journal, 'journal/save', story='下次想把小组报告的开头改成一个问题。', state='draft')
            self.post(user, planner, 'plan/minute/start', entry=entry['id'])
            with self.db:
                self.db.execute('UPDATE minute_sessions SET started=started-125 WHERE owner=?', (user['id'],))
            self.post(user, planner, 'plan/minute/done', entry=entry['id'])
            self.post(user, campus, 'privacy/consent', enabled=True)
            self.post(user, campus, 'privacy/personalize', enabled=True)
            for ago in (59, 30, 1):
                self.post(user, campus, 'privacy/save', start_day=self.day(-ago),
                          end_day=self.day(4-ago) if ago > 4 else '', feeling='想早点休息，给自己留一点空闲。')
        if n in (1, 3, 5):
            today = date.today()  # Match student.handle's local experiment week.
            week = (today - timedelta(days=today.weekday())).isoformat()
            for _ in range(n // 2):
                self.post(user, student, 'student/experiment', change='swap', week=week)
            self.post(user, student, 'student/experiment', change='accept', week=week)
            if n == 1:
                self.post(user, student, 'student/experiment', change='complete', week=week,
                          reflection='听完一首歌，想起了操场上吹过来的风。')
        self.event(user, 0, profile['event'], '16:00', '17:15', '活动', profile['place'])
        self.event(user, 1, '数据结构', '08:00', '09:40', '课程', '教学楼 302')
        self.event(user, 3, '线性代数期末考试', '09:00', '11:00', '考试', '教学楼 510')
        if n in (1, 5):
            board = campus.handle(self.db, user, 'GET', '/api/campus/board', {})
            self.post(user, campus, 'campus/board/add', id=board['events'][0]['id'])
            self.post(user, planner, 'plan/generate')
        if n in (1, 3, 4):
            self.post(user, pet, 'pet/retention', keep=True)
            self.post(user, pet, 'pet/chat', text=profile['story'], use_ai=False)
        else:
            self.post(user, pet, 'pet/interact', action='wave')
        self.post(user, wellness, 'wellness/custom', category='其他', title=profile['method'],
                  description=profile['description'], seconds=120)

    def support(self, students):
        for n in (1, 2, 3, 5):
            user = students[n - 1]
            self.post(user, care, 'care/allow', teacher=self.teacher['id'], confirmed=True, days=14)
            if n == 5:
                self.post(user, care, 'care/revoke', teacher=self.teacher['id'])
        requests = [
            (1, '学业安排', '想确认一下作业提交的格式，已经收到说明。', 'done'),
            (4, '校园适应', '想约一次面谈，讨论宿舍作息和小组分工。', 'following'),
            (5, '其他事项', '排练场地已经借好，撤回这条申请。', 'revoked'),
            (3, '学业安排', '这周考试和答辩时间很近，能否帮我一起梳理一下复习计划？', 'new'),
        ]
        for n, topic, summary, state in requests:
            user = students[n - 1]
            share = self.post(user, manager, 'sharing/create', recipient=self.teacher['id'],
                              topic=topic, summary=summary, days=7)
            if state == 'revoked':
                self.post(user, manager, 'sharing/revoke', id=share['id'])
            elif state != 'new':
                self.post(self.teacher, manager, 'manage/detail', id=share['id'])
                self.post(self.teacher, manager, 'manage/status', id=share['id'], status=state)
        self.post(self.teacher, care, 'care/curve', student=students[0]['id'])

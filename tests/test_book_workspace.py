"""Exercise the student directory, shared schedule and dialogs on a disposable demo DB."""
from contextlib import closing
from datetime import timedelta
from http.server import ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
from threading import Event, Thread
import unittest
from unittest.mock import patch

import campus
import planner

if __package__:
    from . import test_student_home as home
else:
    import test_student_home as home


SCENARIO = """
<script type="module">
import {bookConfirm, bookNotice} from './book.js';
let progress = 'starting';
const report = body => fetch('/workspace-result', {method:'POST', body});
const timeout = setTimeout(() => report('Timed out ' + progress), 25000);
function until(selector) {
  progress = 'waiting for ' + selector;
  return new Promise(resolve => {
    const observer = new MutationObserver(check);
    function check() {
      const item = document.querySelector(selector);
      if (!item) return;
      observer.disconnect();
      resolve(item);
    }
    observer.observe(document.querySelector('#app'), {childList:true, subtree:true, attributes:true});
    check();
  });
}

const mainPages = ['student', 'journal', 'plan', 'vitals', 'care', 'profile'];
const sections = {plan:'campus', vitals:'privacy', care:'sharing', profile:'data'};
// Wait for content owned by each renderer, not just the shared page heading.
const ready = {
  journal: '[data-jform]', plan: 'time[datetime]', campus: '#camp-filter',
  vitals: '.vitals-grid :is(.vitals-empty,.vitals-chart)', care: '[data-consent]',
  sharing: 'section h2', data: '#deviceform', privacy: '[data-act="consent"]',
  profile: 'input[name="gender"]', student: '[data-sheet="contents"]',
};
function checkLinks(selector, pages) {
  const actual = Array.from(document.querySelectorAll(selector + ' a'), a => a.hash.slice(1));
  if (actual.join() !== pages.join()) throw Error('unexpected links in ' + selector + ': ' + actual);
}
function checkActive(nav, page) {
  const active = document.querySelectorAll(nav + ' a[aria-current="page"]');
  if (active.length !== 1 || active[0].hash !== '#' + page)
    throw Error('incorrect selection in ' + nav + ' for ' + page);
}
async function visit(nav, page, parent = page) {
  const link = document.querySelector(nav + ' a[href="#' + page + '"]');
  if (!link?.getClientRects().length) throw Error('missing link to ' + page + ' in ' + nav);
  link.click();
  await until('main#' + page + ' #view ' + ready[page]);
  if (location.hash !== '#' + page) throw Error('incorrect active page ' + page);
  checkActive('aside nav', parent);
}

function checkPlan() {
  progress = 'checking merged daily schedule';
  const slots = [...document.querySelectorAll('#plan .zp-slot')];
  const time = slot => slot.querySelector('.zp-time time').textContent.trim();
  const courses = slots.filter(slot => slot.dataset.progress === 'campus');
  const expected = [['00:00', '跨日活动', '学生活动中心'], ['10:00', '数据结构', '理教 203'], ['16:00', '大学英语', '文教 105']];
  if (courses.length !== expected.length || slots.length === courses.length)
    throw Error('incorrect set of campus events alongside personal actions');
  expected.forEach(([start, title, place], i) => {
    const course = courses[i];
    if (time(course) !== start || course.querySelector('.zp-task h3').innerText.trim() !== title ||
        !course.innerText.includes(place) || !course.getClientRects().length)
      throw Error('missing course details for ' + title);
  });
  const times = slots.map(time);
  if (times.join() !== [...times].sort().join()) throw Error('schedule out of order: ' + times);
}

try {
  (await until('[data-demo="lin"]')).click();
  progress = 'checking illustrated status dialog and icon feedback';
  const flower = await until('.bloom[data-mood="3"]');
  const point = {clientX:320,clientY:410};
  flower.dispatchEvent(new MouseEvent('click', {bubbles:true, detail:1, ...point}));
  const sheet = await until('.student-dialog[open]');
  if (!getComputedStyle(sheet.firstElementChild).backgroundImage.includes('scene-meadow.webp'))
    throw Error('missing status illustration');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const petals = [...document.querySelectorAll('body > .zj-petals')].at(-1);
    if (!petals?.childElementCount || (petals.showPopover && !petals.matches(':popover-open')))
      throw Error('missing icon particles above dialog');
    const bounds = petals.getBoundingClientRect();
    if (Math.abs(bounds.left-point.clientX)>1 || Math.abs(bounds.top-point.clientY)>1 ||
        getComputedStyle(petals).pointerEvents!=='none' || !sheet.contains(document.activeElement))
      throw Error('incorrect particle position or focus');
  }
  const dismissed = new Promise(resolve => sheet.addEventListener('close',resolve,{once:true}));
  sheet.querySelector('[data-cmd="close"]').click();
  await dismissed;
  (await until('[data-sheet="contents"]')).click();
  checkLinks('#contents[open] .index-nav', mainPages);
  for (const page of ['journal', 'plan', 'vitals', 'care', 'profile', 'student']) {
    await visit(page === 'journal' ? '#contents[open]' : 'aside nav', page);
    checkLinks('aside nav', mainPages);
    if (page === 'plan') checkPlan();
    const secondary = sections[page];
    if (secondary) {
      const title = document.querySelector('main h1').textContent;
      const tabs = 'nav.bk-subnav';
      checkLinks(tabs, [page, secondary]);
      checkActive(tabs, page);
      await visit(tabs, secondary, page);
      checkLinks(tabs, [page, secondary]);
      checkActive(tabs, secondary);
      if (document.querySelector('main h1').textContent !== title)
        throw Error('changed parent title on ' + secondary);
      await visit(tabs, page);
      checkActive(tabs, page);
    }
    if (page === 'journal') {
      progress = 'checking journal controls';
      const word = document.querySelector('[data-custom]');
      if (!word.labels[0]?.getClientRects().length) throw Error('missing visible feeling label');
      let picked = false;
      document.querySelector('[data-file]').addEventListener('click', e => {
        e.preventDefault();
        picked = true;
      }, {once:true});
      document.querySelector('button[data-pick]').click();
      if (!picked) throw Error('photo picker is disconnected');
      progress = 'checking companion panel';
      const launch = document.querySelector('.zj-pet-launch');
      const drawer = document.getElementById(launch.getAttribute('aria-controls'));
      launch.click();
      if (drawer.hidden || launch.getAttribute('aria-expanded') !== 'true' ||
          !drawer.querySelector('textarea') || drawer.querySelectorAll('[data-action]').length !== 4)
        throw Error('missing companion interaction');
      drawer.querySelector('.zj-pet-close').click();
      if (!drawer.hidden || launch.getAttribute('aria-expanded') !== 'false')
        throw Error('companion panel stayed open');
    }
    if (page === 'profile') {
      for (const theme of ['ice', 'dusk', 'lilac', '']) {
        document.querySelector('input[name="bg"][value="' + theme + '"]').click();
        if ((document.body.dataset.bg || '') !== theme) throw Error('theme failed ' + theme);
      }
    }
  }

  // Call the shared prompt directly. No destructive actions or messages are submitted.
  const message = '打开「<b>今天</b>」？';
  for (const [action, expected] of [['cancel',false], ['ok',true], ['dismiss',false]]) {
    progress = 'checking ' + action;
    const answer = bookConfirm(message, '打开');
    const box = document.querySelector('dialog[open]');
    if (box.querySelector('h2').textContent !== message) throw Error('prompt markup was parsed');
    if (action === 'dismiss') {
      // A script-generated Escape keydown cannot perform the browser's default action.
      // requestClose uses the native cancel path, like Escape.
      if (box.requestClose) box.requestClose();
      else box.close();
    } else {
      box.querySelector('button[value="' + action + '"]').click();
    }
    if ((await answer) !== expected || box.isConnected) throw Error('bad dialog result ' + action);
  }
  progress = 'checking notice';
  const notice = bookNotice('已完成');
  document.querySelector('dialog[open] button').click();
  if (!(await notice) || document.querySelector('dialog[open]')) throw Error('notice not dismissed');

  // Use the second demo account in this disposable database to check both the UI and a saved URL.
  document.querySelector('[data-logout]').click();
  const login = await until('#signin');
  login.elements.username.value = 'zhou';
  login.elements.password.value = 'ZhaojianDemo1';
  login.requestSubmit();
  (await until('[data-sheet="contents"]')).click();
  await visit('#contents[open]', 'vitals');
  if (document.querySelector('a[href="#privacy"]')) throw Error('cycle tab visible for zhou');
  progress = 'checking restricted cycle URL';
  const changed = new Promise(done => window.addEventListener('hashchange', done, {once:true}));
  location.hash = 'privacy';
  await changed;
  if (location.hash === '#privacy' || document.querySelector('main#privacy'))
    throw Error('cycle URL accessible for zhou');
  await until('main#student [data-sheet="contents"]');
  checkActive('aside nav', 'student');
  await report('PASS');
} catch (error) {
  await report('FAIL ' + progress + ': ' + error.message);
} finally {
  clearTimeout(timeout);
}
</script>
"""


class WorkspaceHandler(home.HomeHandler):
    def do_POST(self):
        if self.path != '/workspace-result':
            return super().do_POST()
        self.server.result = self.rfile.read(int(self.headers['Content-Length'])).decode()
        self.reply(200, {'ok': True})
        self.server.finished.set()


class BookWorkspaceTest(unittest.TestCase):
    def test_student_routes_and_dialog_results(self):
        browser = home.chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            database = Path(folder) / 'book.sqlite'
            home.server.setup(database, True)
            # Keep space for suggestions even when this test runs late at night.
            morning = planner.clock().replace(hour=8, minute=0, second=0, microsecond=0)
            with closing(home.server.connect(database)) as db, db:
                owner = db.execute("SELECT id FROM users WHERE username='lin'").fetchone()[0]
                # Of two events beginning yesterday, only the one ending after midnight belongs to today.
                yesterday = morning.date() - timedelta(days=1)
                for title, start, end in [('昨日活动', '21:00', '00:00'), ('跨日活动', '23:00', '01:00')]:
                    campus.campus(db, owner, 'POST', '/api/campus/save', {
                        'title': title, 'place': '学生活动中心', 'kind': '活动', 'allow_conflicts': True,
                        'starts': f'{yesterday}T{start}', 'ends': f'{morning.date()}T{end}',
                    })
                for offset, hour, title, place in (
                    (0, 16, '大学英语', '文教 105'),
                    (1, 11, '明天的课', '数理 106'),
                    (0, 10, '数据结构', '理教 203'),
                ):
                    day = morning.date() + timedelta(days=offset)
                    campus.campus(db, owner, 'POST', '/api/campus/save', {
                        'title': title, 'place': place, 'kind': '课程',
                        'starts': f'{day}T{hour}:00', 'ends': f'{day}T{hour}:45',
                    })
            with patch.object(planner, 'clock', return_value=morning), \
                    patch.object(home, 'SCENARIO', SCENARIO), ThreadingHTTPServer(
                ('127.0.0.1', 0), WorkspaceHandler
            ) as host:
                host.demo, host.dbfile = True, database
                host.finished = Event()
                thread = Thread(target=host.serve_forever, daemon=True)
                thread.start()
                try:
                    # A dialog's native close event needs a real rendering frame.
                    # A virtual-time DOM dump can exit before the event is delivered.
                    with subprocess.Popen([
                        browser, '--headless', '--disable-gpu', '--no-first-run',
                        '--disable-extensions', '--disable-background-networking',
                        '--user-data-dir=' + str(Path(folder) / 'browser'),
                        '--window-size=1366,900',
                        f'http://127.0.0.1:{host.server_port}/',
                    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as run:
                        try:
                            self.assertTrue(host.finished.wait(32), 'workspace check did not finish')
                            self.assertEqual(host.result, 'PASS')
                        finally:
                            run.terminate()
                finally:
                    host.shutdown()
                    thread.join()

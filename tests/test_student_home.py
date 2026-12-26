"""Exercise the real student homepage and form submissions against a disposable demo DB."""
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
import sqlite3
import subprocess
import tempfile
from threading import Thread
import unittest

import server

if __package__:
    from .test_pet_controls import chromium
else:
    from test_pet_controls import chromium


SCENARIO = """
<output></output>
<script type="module">
const output = document.querySelector('output');
// Observe the rendered state after each network request, not a fixed delay.
function until(selector) {
  output.textContent = 'waiting for ' + selector;
  return new Promise((resolve, reject) => {
    const check = () => {
      const error = document.querySelector('#app [role="alert"]:not(:empty)');
      const el = document.querySelector(selector);
      if (!error && !el) return;
      observer.disconnect();
      if (error) reject(Error(error.textContent));
      else resolve(el);
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, {childList:true, subtree:true, attributes:true});
    check();
  });
}
try {
  const student = await until('[data-demo="lin"]');
  document.querySelector('body > .zj-theme').click();
  await until('html[data-theme="night"]');
  student.click();
  const initial = '[data-cmd="start"][data-kind="start"]';
  await until(initial);
  const home = document.querySelector('.day-home');
  const theme = home.querySelector('.zj-theme');
  if(theme.ariaPressed !== 'true')throw Error('theme not carried into the book');
  theme.click();
  await until('html[data-theme="day"]');
  if(home.querySelectorAll('.scene').length!==3 || home.querySelectorAll('.bloom[data-mood]').length!==5)
    throw Error('missing chapter or mood flower');
  // Short scrolls used to snap straight back to the garden instead of moving.
  for (const fraction of [.1,.2,.7]) {
    const top=Math.round(innerHeight*fraction);
    window.scrollTo({top,behavior:'instant'});
    if(Math.abs(scrollY-top)>1)throw Error('story scroll snapped at '+fraction);
  }
  window.scrollTo({top:0,behavior:'instant'});
  home.querySelector('.book-index-btn').click();
  const contents = await until('#contents[open]');
  if(!contents.querySelector('.student-tabs') || !contents.querySelector('a[href="#plan"]'))
    throw Error('incomplete chapter menu');
  contents.querySelector('[data-turn="1"]').click();
  if(contents.open || home.dataset.chapter!=='1') throw Error('desk navigation failed');
  document.querySelector('[data-cmd="another"]').click();
  if (!home.isConnected || document.querySelector(initial)) throw Error('recommendation update failed');

  document.querySelector('.day-friend').click();
  (await until('#zj-pet-drawer:not([hidden]) .zj-pet-close')).click();
  if (document.querySelector('.day-friend').ariaExpanded !== 'false') throw Error('chat left open');

  home.querySelector('.day-study [data-turn="2"]').click();
  home.querySelector('[data-sheet="readings"]').click();
  const readings=await until('#readings[open]');
  readings.querySelector('.zj-quick>summary').click();
  if(!readings.open || !readings.querySelector('.zj-quick[open]')) throw Error('readings menu failed');
  readings.querySelector('[data-shut]').click();
  document.querySelector('[data-relax="疲惫"]').click();
  (await until('.relax-dialog[open] .relax-method button')).click();
  await until('.relax-practice [role="timer"]');
  document.querySelector('.relax-practice button').click();
  document.querySelector('.relax-actions .relax-main').click();
  if (document.querySelector('dialog[open]')) throw Error('relaxation left open');

  document.querySelector('.day-meta a').click();
  await until('#sharing .s-box');
  document.querySelector('.side-links a[href="#student"]').click();
  await until(initial);
  document.querySelector('[data-cmd="snapshot"][data-mood="4"]').click();
  const form = await until('dialog[open] form[data-form="snapshot"]');
  if (form.elements.mood.value !== '4') throw Error('mood was not preselected');
  if (document.querySelector('.zj-petals')) throw Error('reduced motion showed particles');
  for (const [key, value] of Object.entries({energy:2, tension:3, recovery:5})) {
    form.querySelector('[name="' + key + '"][value="' + value + '"]').click();
  }
  form.querySelector('button[type="submit"]').click();
  const start = await until('.day-study [data-cmd="start"][data-kind="rest"]');
  document.querySelector('.day-lake [data-turn="1"]').click();
  start.click();
  const timer = await until('.day-study [data-clock]');
  const mini = await until('.book-tools .zj-countdown');
  if(!mini.textContent.includes(timer.textContent)) throw Error('desk clock mismatch');
  mini.click();
  const desk = timer.closest('.day-study');
  // Settle the scroll before giving feedback, independent of smooth scrolling.
  desk.scrollIntoView({block:'start', behavior:'instant'});
  const deskY = scrollY;
  desk.querySelector('[data-cmd="feedback"]').click();
  const feedback = await until('dialog[open] form[data-form="finish"]');
  feedback.elements.feedback.value = '有帮助';
  feedback.querySelector('button').click();
  const record = '[data-cmd="check"][data-source="action"]';
  const next = await until('.day-study [data-cmd="start"], ' + record);
  if (!next.closest('.day-study') || next.disabled || document.querySelector('dialog[open], [data-clock], .zj-countdown'))
    throw Error('feedback did not return to the desk ready for another action');
  if (!deskY || Math.abs(scrollY - deskY)>1) throw Error('feedback changed scroll position');
  const story = desk.closest('.day-home');
  if (!desk.isConnected || story.dataset.chapter !== '1' || !next.closest('.day-study').isSameNode(desk))
    throw Error('feedback replaced the desk or changed the active chapter');
  if (!story.parentElement.querySelector('.day-status')?.textContent.includes('反馈已保存'))
    throw Error('missing confirmation after saving feedback');
  story.querySelector('.book-index-btn').click();
  (await until('#contents[open] [data-section="行动"]')).click();
  const saved = await until(record);
  if (!saved.closest('.student-row').textContent.includes('有帮助'))
    throw Error('saved feedback missing from action history');
  output.textContent = 'PASS';
} catch (error) {
  output.textContent = 'FAIL ' + error.message;
}
</script>
"""


class HomeHandler(server.Handler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/':
            return super().do_GET()
        page = (server.WEB / 'index.html').read_text(encoding='utf-8')
        page = page.replace('</body>', SCENARIO + '</body>')
        self.reply(200, page.encode(), 'text/html; charset=utf-8')


class StudentHomeTest(unittest.TestCase):
    def test_mood_snapshot_recommendation_and_feedback(self):
        browser = chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory() as folder:
            database = Path(folder) / 'demo.sqlite'
            server.setup(database, True)
            with ThreadingHTTPServer(('127.0.0.1', 0), HomeHandler) as host:
                host.demo = True
                host.dbfile = database
                thread = Thread(target=host.serve_forever, daemon=True)
                thread.start()
                try:
                    run = subprocess.run([
                        browser, '--headless', '--disable-gpu', '--no-first-run',
                        '--disable-extensions', '--disable-background-networking',
                        '--user-data-dir=' + str(Path(folder) / 'browser'),
                        # Complete chapter navigation before measuring the desk's scroll position.
                        '--force-prefers-reduced-motion', '--virtual-time-budget=5000', '--dump-dom',
                        f'http://127.0.0.1:{host.server_port}/',
                    ], capture_output=True, encoding='utf-8', errors='replace', timeout=30)
                finally:
                    host.shutdown()
                    thread.join()
            self.assertEqual(run.returncode, 0, run.stderr[-800:])
            result = run.stdout.partition('<output>')[2].partition('</output>')[0]
            self.assertEqual(result, 'PASS', result or run.stderr[-800:])
            with closing(sqlite3.connect(database)) as db:
                self.assertEqual(db.execute(
                    'SELECT energy, tension, recovery, mood FROM snapshots'
                ).fetchall(), [(2, 3, 5, 4)])
                self.assertEqual(db.execute(
                    'SELECT kind, status, feedback FROM student_actions'
                ).fetchall(), [('rest', 'done', '有帮助')])

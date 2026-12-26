"""Keep the rejected time editable, then save a correction against a temporary plan."""
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
from threading import Thread
import unittest
from unittest.mock import patch

import campus
import planner

if __package__:
    from . import test_student_home as home
else:
    import test_student_home as home


SCENARIO = """
<output></output>
<script type="module">
const output = document.querySelector('output');
function until(selector) {
  output.textContent = 'waiting for ' + selector;
  return new Promise(resolve => {
    const observer = new MutationObserver(check);
    function check() {
      const node = document.querySelector(selector);
      if (!node) return;
      observer.disconnect();
      resolve(node);
    }
    observer.observe(document.querySelector('#app'), {childList:true, subtree:true, attributes:true});
    check();
  });
}
try {
  (await until('[data-demo="lin"]')).click();
  await until('.day-home');
  location.hash = 'plan';
  (await until('[data-generate]')).click();
  const change = await until('[data-change]');
  const row = '[data-plan-item="' + change.dataset.change + '"]';
  change.click();
  const input = await until('.zp-move input');
  input.value = '17:00';
  input.form.requestSubmit();
  const error = await until('.zp-move [role="alert"]:not(:empty)');
  if (!error.textContent.includes('空档') || input.value !== '17:00' ||
      document.activeElement !== input || input.getAttribute('aria-invalid') !== 'true')
    throw Error('lost invalid value, focus or conflict explanation');
  const bar = document.querySelector('.tabbar').getBoundingClientRect();
  const bounds = error.getBoundingClientRect();
  if (!bounds.height || bounds.top < 0 || bounds.bottom > (bar.height ? bar.top : innerHeight))
    throw Error('error hidden outside the usable viewport');
  input.value = '17:25';
  input.dispatchEvent(new Event('input', {bubbles:true}));
  if (error.textContent || input.hasAttribute('aria-invalid')) throw Error('stale error');
  input.form.requestSubmit();
  await until(row + ' [data-change][aria-expanded="false"]');
  if (document.querySelector(row + ' time').textContent !== '17:25') throw Error('retry failed');
  location.hash = 'student';
  if (!(await until('.day-study')).textContent.includes('17:25')) throw Error('stale desk');
  output.textContent = 'PASS';
} catch (err) {
  output.textContent = 'FAIL ' + err.message;
}
</script>
"""


class PlanMoveUITest(unittest.TestCase):
    def test_retry_overlap(self):
        browser = home.chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            database = Path(folder) / 'plan.sqlite'
            home.server.setup(database, True)
            now = planner.clock().replace(hour=16, minute=2, second=0, microsecond=0)
            with closing(home.server.connect(database)) as db, db:
                owner = db.execute("SELECT id FROM users WHERE username='lin'").fetchone()[0]
                campus.campus(db, owner, 'POST', '/api/campus/save', {
                    'title': '复习小组讨论', 'kind': '活动', 'place': '自习室',
                    'starts': f'{now.date()}T16:00', 'ends': f'{now.date()}T17:15',
                })
            with patch.object(planner, 'clock', return_value=now), \
                    patch.object(home, 'SCENARIO', SCENARIO), \
                    ThreadingHTTPServer(('127.0.0.1', 0), home.HomeHandler) as host:
                host.demo, host.dbfile = True, database
                thread = Thread(target=host.serve_forever, daemon=True)
                thread.start()
                try:
                    run = subprocess.run([
                        browser, '--headless', '--disable-gpu', '--no-first-run',
                        '--disable-extensions', '--disable-background-networking',
                        '--force-prefers-reduced-motion', '--window-size=390,680',
                        '--user-data-dir=' + str(Path(folder) / 'browser'),
                        '--virtual-time-budget=5000', '--dump-dom',
                        f'http://127.0.0.1:{host.server_port}/',
                    ], capture_output=True, encoding='utf-8', errors='replace', timeout=30)
                finally:
                    host.shutdown()
                    thread.join()
            self.assertEqual(run.returncode, 0, run.stderr[-800:])
            result = run.stdout.partition('<output>')[2].partition('</output>')[0]
            self.assertEqual(result, 'PASS', result or run.stderr[-800:])

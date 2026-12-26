"""Exercise wearable CSV preview, replacement and confirmed import on a disposable DB."""
from contextlib import closing
from datetime import datetime
from http.server import ThreadingHTTPServer
from pathlib import Path
import sqlite3
import subprocess
import tempfile
from threading import Event, Thread
import unittest
from unittest.mock import patch

if __package__:
    from . import test_student_home as home
    from .test_book_workspace import WorkspaceHandler
else:
    import test_student_home as home
    from test_book_workspace import WorkspaceHandler


SCENARIO = r"""
<script type="module">
const get = selector => document.querySelector(selector);
const check = (ok, message) => { if (!ok) throw Error(message); };
const report = body => fetch('/workspace-result', {method:'POST', body});
let progress = 'loading';
const timeout = setTimeout(() => report('Timed out ' + progress), 18000);
function until(selector) {
  progress = 'waiting for ' + selector;
  return new Promise(resolve => {
    const observer = new MutationObserver(check);
    function check() {
      const node = get(selector);
      if (!node) return;
      observer.disconnect();
      resolve(node);
    }
    observer.observe(document.body, {childList:true, subtree:true, attributes:true});
    check();
  });
}
function choose(...rows) {
  const content = ['\uFEFFtime,metric,value', ...rows].join('\r\n');
  const files = new DataTransfer();
  // A corrected file often keeps its original name.
  files.items.add(new File([content], 'watch.csv', {type:'text/csv'}));
  const input = get('#csv');
  input.files = files.files;
  input.dispatchEvent(new Event('change', {bubbles:true}));
  check(!get('#save') && !get('#result').textContent && !get('[data-file-error]').textContent,
        'previous file still previewed');
}
async function preview() {
  get('#preview').click();
  await until('#preview:not(:disabled)');
  const error = get('[data-file-error]').textContent;
  check(!error, 'unexpected preview error: ' + error);
  return get('#result').textContent;
}
try {
  (await until('[data-demo="lin"]')).click();
  await until('.day-home');
  location.hash = 'data';
  (await until('#device-name')).value = '演示手表';
  get('#bind').click();
  await until('#csv');

  choose('2024-02-29T00:05:00+08:00,steps,0', '',
         '2024-01-01T09:30:00Z,steps,', '2024-01-01T09:30:00Z,sleep_hours,   ', '',
         '2024-01-01T09:30:00,steps,23', '2023-02-29T09:30:00+08:00,steps,99',
         '2024-02-29T24:00:00Z,steps,12');
  const problems = await preview();
  check(!get('#save') && get('.data-validation'), 'invalid file offered for import');
  for (const [line, reason] of [[4,'数值格式'], [5,'数值格式'], [7,'请填写带时区'],
                               [8,'日期或时间不存在'], [9,'日期或时间不存在']]) {
    check(problems.includes('第 ' + line + ' 行：' + reason),
          'incorrect source line or reason: ' + problems);
  }
  check((problems.match(/第 \d+ 行/g) || []).length === 5, 'unexpected extra error: ' + problems);

  choose('2024-01-01T12:00:00Z,steps,250');
  check((await preview()).includes('250') && get('#save'), 'missing first preview');
  choose('2024-01-02T12:00:00Z,steps,251');

  // Delay a real preview response until the selection changes again.
  const request = window.fetch;
  let release, ready;
  const held = new Promise(resolve => { release = resolve; });
  const received = new Promise(resolve => { ready = resolve; });
  window.fetch = async (...args) => {
    const response = await request(...args);
    if (response.url.includes('/api/data/preview')) {
      ready();
      await held;
    }
    return response;
  };
  progress = 'waiting for the preview response';
  get('#preview').click();
  await received;
  choose('2024-02-29T00:05:00+08:00,steps,0', '',
         '2024-03-01T03:04:05Z,sleep_hours,7.5', '2024-02-28T23:59:59-04:00,heart_rate,68');
  window.fetch = request;
  release();
  await until('#preview:not(:disabled)');
  check(!get('#save') && !get('#result').textContent, 'stale response restored the old preview');

  const summary = await preview();
  check(get('#save') && summary.includes('共 3 条') && !summary.includes('251'), 'wrong preview: ' + summary);
  get('#save').click();
  await until('#csv:not(:disabled)');
  check(get('#result strong')?.textContent === '3' && !get('#save'),
        'import failed: ' + get('#result').textContent + get('[data-file-error]').textContent);
  await report('PASS');
} catch (err) {
  await report('FAIL ' + err.message);
} finally {
  clearTimeout(timeout);
}
</script>
"""


class CSVPreviewUITest(unittest.TestCase):
    def test_validate_replace_and_import(self):
        browser = home.chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            database = Path(folder) / 'csv.sqlite'
            home.server.setup(database, True)
            with patch.object(home, 'SCENARIO', SCENARIO), \
                    ThreadingHTTPServer(('127.0.0.1', 0), WorkspaceHandler) as host:
                host.demo, host.dbfile = True, database
                host.finished = Event()
                thread = Thread(target=host.serve_forever, daemon=True)
                thread.start()
                try:
                    with subprocess.Popen([
                        browser, '--headless', '--disable-gpu', '--no-first-run',
                        '--disable-extensions', '--disable-background-networking',
                        '--force-prefers-reduced-motion', '--window-size=1280,720',
                        '--user-data-dir=' + str(Path(folder) / 'browser'),
                        f'http://127.0.0.1:{host.server_port}/',
                    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as run:
                        try:
                            self.assertTrue(host.finished.wait(25), 'CSV check did not finish')
                            self.assertEqual(host.result, 'PASS')
                        finally:
                            run.terminate()
                finally:
                    host.shutdown()
                    thread.join()
            # Only the explicitly confirmed file should reach the database.
            with closing(sqlite3.connect(database)) as db:
                records = db.execute(
                    'SELECT at, kind, value, source FROM student_observations ORDER BY id'
                ).fetchall()
            self.assertEqual(records, [
                (int(datetime.fromisoformat(stamp).timestamp()), kind, value, '设备文件：演示手表')
                for stamp, kind, value in [
                    ('2024-02-29T00:05:00+08:00', '步数（步）', 0),
                    ('2024-03-01T03:04:05+00:00', '睡眠（小时）', 7.5),
                    ('2024-02-28T23:59:59-04:00', '心率（次/分）', 68),
                ]
            ])

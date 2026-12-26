"""Check unsaved journal navigation in the real frontend with a disposable account."""
from http.server import ThreadingHTTPServer
from pathlib import Path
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


SCENARIO = """
<script type="module">
let progress = 'loading';
const report = body => fetch('/workspace-result', {method:'POST', body});
const timeout = setTimeout(() => report('Timed out ' + progress), 18000);
const get = selector => document.querySelector(selector);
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
async function answer(value) {
  const button = await until('.bk-confirm[open] [value=' + value + ']');
  const closed = new Promise(resolve => button.closest('dialog').addEventListener('close', resolve, {once:true}));
  button.click();
  await closed;
}
const guarded = () => !window.dispatchEvent(new Event('beforeunload', {cancelable:true}));
try {
  (await until('[data-demo="lin"]')).click();
  await until('.day-home');
  location.hash = 'journal';
  const story = await until('#j-story');
  if (guarded()) throw Error('clean entry should not block a refresh');
  get('[data-word="平静"]').click();
  get('[data-word="平静"]').click();
  if (guarded()) throw Error('a reverted edit should not block a refresh');
  const files = new DataTransfer();
  const image = await (await fetch('/media/scene-study.webp')).blob();
  files.items.add(new File([image], 'study.webp', {type:'image/webp'}));
  get('[data-file]').files = files.files;
  get('[data-file]').dispatchEvent(new Event('change'));
  if (!guarded()) throw Error('unprotected during photo preparation');
  const photo = await until('[data-photo-preview] img');
  if (!guarded()) throw Error('photo alone did not protect the draft');
  story.value = '还没有写完';
  story.dispatchEvent(new Event('input'));
  const plan = '.side-links a[href="#plan"]';
  function preserved() {
    if (location.hash !== '#journal' || get('#j-story') !== story || story.value !== '还没有写完' ||
        get('[data-photo-preview] img') !== photo || !guarded()) throw Error('lost unsaved entry');
  }
  for (const selector of [plan, '[data-logout]', '[data-new]']) {
    get(selector).click();
    await answer('cancel');
    preserved();
  }
  history.back();
  await until('.bk-confirm[open]');
  const restored = new Promise(resolve => window.addEventListener('hashchange', resolve, {once:true}));
  await answer('cancel');
  await restored;
  preserved();
  get('[data-draft]').scrollIntoView({block:'center',behavior:'instant'});
  get('[data-draft]').click();
  await until('[data-detail-photo] img');
  const box = get('[data-j-msg]').getBoundingClientRect();
  if (guarded() || box.top < -1 || box.bottom > innerHeight) throw Error('draft saved but UI stale');
  get(plan).click();
  await until('.zp-board');
  location.hash = 'journal';
  (await until('[data-word="平静"]')).click();
  get(plan).click();
  await answer('ok');
  await until('.zp-board');
  if (guarded() || location.hash !== '#plan') throw Error('discard failed');
  await report('PASS');
} catch (err) {
  await report('FAIL ' + err.message);
} finally {
  clearTimeout(timeout);
}
</script>
"""


class JournalLeaveTest(unittest.TestCase):
    def test_keep_or_discard_unfinished_entry(self):
        browser = home.chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            database = Path(folder) / 'journal.sqlite'
            home.server.setup(database, True)
            with patch.object(home, 'SCENARIO', SCENARIO), \
                    ThreadingHTTPServer(('127.0.0.1', 0), WorkspaceHandler) as host:
                host.demo, host.dbfile = True, database
                host.finished = Event()
                thread = Thread(target=host.serve_forever, daemon=True)
                thread.start()
                try:
                    # Real frame delivery is needed for native dialog close and image decoding.
                    with subprocess.Popen([
                        browser, '--headless', '--disable-gpu', '--no-first-run',
                        '--disable-extensions', '--disable-background-networking',
                        '--force-prefers-reduced-motion', '--window-size=1280,720',
                        '--user-data-dir=' + str(Path(folder) / 'browser'),
                        f'http://127.0.0.1:{host.server_port}/',
                    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as run:
                        try:
                            self.assertTrue(host.finished.wait(25), 'journal check did not finish')
                            self.assertEqual(host.result, 'PASS')
                        finally:
                            run.terminate()
                finally:
                    host.shutdown()
                    thread.join()

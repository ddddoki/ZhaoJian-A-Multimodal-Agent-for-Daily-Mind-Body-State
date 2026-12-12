"""Exercise the login page in an isolated browser with an in-memory API."""
from http.server import ThreadingHTTPServer
import subprocess
import tempfile
from threading import Thread
import unittest

if __package__:
    from .test_student_home import HomeHandler, chromium
else:
    from test_student_home import HomeHandler, chromium


SCENARIO = """
<!doctype html><meta charset="utf-8">
<div id="app"></div><output></output>
<script type="module">
import {renderAuth} from './auth.js';

const root = document.querySelector('#app');
const get = selector => root.querySelector(selector);
const output = document.querySelector('output');
const check = (ok, why) => { if (!ok) throw Error(why); };
let last, loggedIn;
async function api(path, body) {
  last = {path, ...body};
  if (path === '/api/demo/invite') return {invite:'demo-invite', cohort:'演示班'};
  if (body.username === 'retry') throw Error('请重试');
  return {user:{role:body.role}};
}
const mount = demo => renderAuth(root, {api, demo, onLogin:user => { loggedIn = user.role; }});
// Let the resolved or rejected mock requests run their continuations.
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

try {
  mount(true);
  for (const [role, demo] of Object.entries({student:'lin', manager:'chen', operator:'ops'})) {
    get('[data-role="' + role + '"]').click();
    get('[data-demo="' + demo + '"]').click();
    await settle();
    check(last.path === '/api/login' && last.username === demo && loggedIn === role, 'demo ' + role);
    get('[data-switch]').click();
    const form = get('#signup');
    const student = role === 'student';
    check(form && !get('[data-demo]'), 'signup ' + role);
    check(!!form.elements.gender === student && !!form.elements.invite === !student, 'fields ' + role);
    form.elements.name.value = '测试姓名';
    form.elements.username.value = 'bad@name';
    check(!form.elements.username.checkValidity(), 'username accepts unsupported characters');
    form.elements.username.value = 'test-user_1';
    form.elements.password.value = 'signup-sample';
    check(!form.checkValidity(), 'missing required gender or invitation');
    if (student) {
      form.elements.gender.value = 'female';
    } else {
      get('[data-invite]').click();
      await settle();
      check(last.path === '/api/demo/invite' && last.role === role, 'invitation ' + role);
    }
    form.requestSubmit();
    await settle();
    check(last.path === '/api/register' && last.role === role, 'registration ' + role);
    check(student ? last.gender === 'female' : last.invite === 'demo-invite', 'signup data ' + role);
    get('[data-switch]').click();
    check(get('#signin') && get('[data-demo="' + demo + '"]'), 'return to login ' + role);
  }

  mount(false);
  check(!get('[data-demo]'), 'demo login outside demo mode');
  get('[data-role="manager"]').click();
  get('[data-switch]').click();
  check(get('[name="invite"]') && !get('[data-invite]'), 'demo invitation outside demo mode');
  get('[data-switch]').click();
  const form = get('#signin');
  const {username, password} = form.elements;
  username.value = 'retry';
  password.value = 'sample-only';
  for (const type of ['text', 'password']) {
    get('[data-reveal]').click();
    check(password.type === type && password.value === 'sample-only', 'password visibility');
  }
  loggedIn = null;
  const submit = form.querySelector('button[type="submit"]');
  submit.click();
  await settle();
  check(!loggedIn && get('[role="alert"]').textContent.includes('请重试'), 'login error');
  check(form.isConnected && !submit.disabled && username.value === 'retry' &&
        password.value === 'sample-only', 'login retry');
  username.value = 'new-account';
  submit.click();
  await settle();
  check(last.username === 'new-account' && loggedIn === 'manager', 'login after retry');
  output.textContent = 'PASS';
} catch (error) {
  output.textContent = 'FAIL ' + error.message;
}
</script>
"""


class AuthHandler(HomeHandler):
    def do_GET(self):
        if self.path == '/':
            return self.reply(200, SCENARIO.encode(), 'text/html; charset=utf-8')
        return super().do_GET()


class AuthUITest(unittest.TestCase):
    def test_roles_registration_and_retry(self):
        browser = chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder, \
                ThreadingHTTPServer(('127.0.0.1', 0), AuthHandler) as host:
            thread = Thread(target=host.serve_forever, daemon=True)
            thread.start()
            try:
                run = subprocess.run([
                    browser, '--headless', '--disable-gpu', '--no-first-run',
                    '--disable-extensions', '--disable-background-networking',
                    '--blink-settings=imagesEnabled=false',
                    '--user-data-dir=' + folder, '--virtual-time-budget=3000', '--dump-dom',
                    f'http://127.0.0.1:{host.server_port}/',
                ], capture_output=True, encoding='utf-8', errors='replace', timeout=30)
            finally:
                host.shutdown()
                thread.join()
            self.assertEqual(run.returncode, 0, run.stderr[-800:])
            result = run.stdout.partition('<output>')[2].partition('</output>')[0]
            self.assertEqual(result, 'PASS', result or run.stderr[-800:])

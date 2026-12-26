"""Teacher and student visibility changes with a deterministic, in-memory API."""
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
import {renderManager,renderSharing} from './manager.js';

const root=document.querySelector('#app');
const get=selector=>root.querySelector(selector);
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
function hidden(value){
  Object.defineProperty(document,'hidden',{value,configurable:true});
  document.dispatchEvent(new Event('visibilitychange'));
}

const share={id:'one',student_name:'演示学生',recipient_name:'演示老师',topic:'学业安排',
             summary:'仅授权摘要',created:'2026-01-01',expires:'2099-01-01',status:'new',active:true};
let inbox=[share], pending, reads=0, revoked=false;
async function api(path){
  if(path==='/api/manage')return {cohort:'演示班',inbox,group:{suppressed:true,minimum:5}};
  if(path==='/api/manage/detail'){reads++;return pending||share;}
  if(path==='/api/sharing')return {shares:[{...share}],topics:['学业安排'],recipients:[{id:1,name:'演示老师'}]};
  if(path==='/api/sharing/revoke'){revoked=true;return {ok:true};}
  throw Error('unexpected endpoint: '+path);
}
const ctx={escape:String,api,refresh:()=>renderManager(root,ctx)};
try{
  hidden(false);
  await renderManager(root,ctx);
  get('[data-open]').click();
  await settle();
  check(get('[data-detail] .s-copy').textContent===share.summary,'missing summary');
  hidden(true);
  check(!root.textContent.includes(share.summary),'summary persisted when hidden');
  inbox=[];
  hidden(false);
  await settle();
  check(!get('[data-card]')&&get('.staff-count').textContent==='0','revocation missing on return');

  hidden(true);
  inbox=[share];
  hidden(false);
  await settle();
  let release;
  pending=new Promise(resolve=>{release=resolve;});
  get('[data-open]').click();
  hidden(true);
  release(share);
  await settle();
  check(!get('[data-detail] .s-copy'),'late response exposed hidden summary');
  hidden(false);
  await settle();
  check(reads===2&&!get('[data-detail] .s-copy'),'return must not log a new view');

  await renderSharing(root,ctx);
  get('textarea').value='还没发出的第二条请求';
  get('form').requestSubmit();
  hidden(true);
  share.status='following';
  share.last_view='2026-01-02';
  hidden(false);
  await settle();
  check(get('.s-badge').textContent==='跟进中'&&get('.s-list').textContent.includes('最近查看'),'stale share');
  get('[data-revoke]').click();
  await settle();
  check(revoked&&get('.s-badge').textContent==='已撤回','missing revoked state');
  check(!get('[data-preview]').hidden&&get('[data-preview] .s-copy').textContent==='还没发出的第二条请求','preview lost');
  document.querySelector('output').textContent='PASS';
}catch(e){document.querySelector('output').textContent='FAIL '+e.message;}
</script>
"""


class SharingHandler(HomeHandler):
    def do_GET(self):
        if self.path == '/':
            return self.reply(200, SCENARIO.encode(), 'text/html; charset=utf-8')
        return super().do_GET()


class SharingUI(unittest.TestCase):
    def test_private_summary_visibility_and_pending_draft(self):
        browser = chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder, \
                ThreadingHTTPServer(('127.0.0.1', 0), SharingHandler) as host:
            thread = Thread(target=host.serve_forever, daemon=True)
            thread.start()
            try:
                run = subprocess.run([
                    browser, '--headless', '--disable-gpu', '--no-first-run',
                    '--disable-extensions', '--disable-background-networking',
                    '--user-data-dir=' + folder, '--virtual-time-budget=3000', '--dump-dom',
                    f'http://127.0.0.1:{host.server_port}/',
                ], capture_output=True, encoding='utf-8', errors='replace', timeout=30)
            finally:
                host.shutdown()
                thread.join()
        self.assertEqual(run.returncode, 0, run.stderr[-800:])
        result = run.stdout.partition('<output>')[2].partition('</output>')[0]
        self.assertEqual(result, 'PASS', result or run.stderr[-800:])

"""Exercise the drawer's actual DOM event bubbling in a local Chromium browser."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


def chromium():
    for name in ('chromium', 'chromium-browser', 'google-chrome', 'msedge'):
        if path := shutil.which(name):
            return path
    for env, relative in (
        ('ProgramFiles', 'Google/Chrome/Application/chrome.exe'),
        ('ProgramFiles(x86)', 'Microsoft/Edge/Application/msedge.exe'),
    ):
        if folder := os.environ.get(env):
            path = Path(folder) / relative
            if path.is_file():
                return str(path)
    return None


SCENARIO = """
const mount = document.querySelector('main');
const status = document.querySelector('output');
const actions = [];
const messages = [];
const api = async (path, body) => {
  if (path === '/api/ai/status') return {text: null};
  if (path === '/api/pet/interact') actions.push(body.action);
  if (path === '/api/pet/chat') {
    messages.push(body);
    return {text:'我在听', source:'离线陪伴', mood:'listening'};
  }
  return {mood:'calm', memories:[]};
};
try {
  await mountPet(mount, {api, escape: String});
  const pet = mount.querySelector('.zj-pet');
  const drawer = pet.querySelector('section');
  const initial = pet.dataset.edge;
  pet.querySelector('.zj-pet-launch').click();
  for (const selector of ['textarea', 'label.zj-pet-question', 'summary', '[data-tickle]',
                          '[data-action="wave"]', '[data-action="stretch"]', '[data-action="rest"]']) {
    const control = drawer.querySelector(selector);
    if (!control) throw Error('missing ' + selector);
    control.click();
    await Promise.resolve();
    if (pet.dataset.edge !== initial) throw Error('unexpected switch on ' + selector);
  }
  if (actions.join(',') !== 'pat,wave,stretch,rest') throw Error('actions: ' + actions);
  if (drawer.querySelector('[name="mode"]') || drawer.querySelectorAll('textarea').length !== 1)
    throw Error('expected a single chat input');
  for (const text of ['今天心里有点乱', '我先做什么？']) {
    drawer.querySelector('textarea').value = text;
    drawer.querySelector('.zj-send').click();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  if (messages.length !== 2 || messages.some(m => 'mode' in m || m.use_ai) ||
      messages[1].history[0]?.content !== messages[0].text || messages[1].history[1]?.content !== '我在听')
    throw Error('chat lost context or forced a mode');
  const swap = [...drawer.querySelectorAll('button')].find(b => b.textContent === '换边');
  swap.click();
  if (pet.dataset.edge === initial) throw Error('explicit switch failed');
  drawer.querySelector('.zj-pet-close').click();
  if (!drawer.hidden || pet.dataset.edge === initial) throw Error('close changed position');
  const launcher = pet.querySelector('.zj-pet-launch');
  const area = pet.getBoundingClientRect();
  const from = launcher.getBoundingClientRect();
  const targetX = area.left + (area.width - from.width) * 0.4;
  const targetY = area.top + (area.height - from.height) * 0.3;
  // Programmatic pointer events have no native capture; deliver the sequence to the launcher.
  launcher.setPointerCapture = () => {};
  const point = (type, x, y) => launcher.dispatchEvent(new PointerEvent(type, {
    bubbles:true, pointerId:3, isPrimary:true, button:0, clientX:x+5, clientY:y+5,
  }));
  point('pointerdown', from.left, from.top);
  point('pointermove', targetX, targetY);
  point('pointerup', targetX, targetY);
  launcher.dispatchEvent(new MouseEvent('click', {bubbles:true, detail:1}));
  if (!drawer.hidden) throw Error('drag opened the panel');
  const verifyPosition = element => {
    const rect = element.getBoundingClientRect();
    if (Math.abs(rect.left-targetX)>2 || Math.abs(rect.top-targetY)>2)
      throw Error('lost two-dimensional position');
  };
  verifyPosition(launcher);
  mount.replaceChildren();
  await mountPet(mount, {api, escape:String});
  verifyPosition(mount.querySelector('.zj-pet-launch'));
  status.textContent = 'PASS';
} catch (error) {
  status.textContent = 'FAIL ' + error.message;
}
"""


class PetControlTest(unittest.TestCase):
    def test_drawer_controls_and_free_drag(self):
        browser = chromium()
        if not browser:
            self.skipTest('A local Chrome, Edge or Chromium browser is required')
        module = (ROOT / 'web' / 'pet.js').read_text(encoding='utf-8').replace('export async function mountPet', 'async function mountPet', 1)
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            page = work / 'test.html'
            styles = ''.join((ROOT / 'web' / name).read_text(encoding='utf-8')
                             for name in ('pet.css', 'spaces.css'))
            page.write_text('<meta charset="utf-8"><style>' + styles + '</style>'
                            '<main id="pet-layer"></main><output></output>'
                            '<script>' + module + '\n;(async () => {' + SCENARIO + '})();</script>', encoding='utf-8')
            run = subprocess.run(
                [browser, '--headless', '--disable-gpu', '--no-first-run',
                 '--disable-extensions', '--disable-background-networking',
                 '--user-data-dir=' + str(work / 'browser'), '--virtual-time-budget=3000', '--dump-dom', page.as_uri()],
                capture_output=True, encoding='utf-8', errors='replace', timeout=30,
            )
            self.assertEqual(run.returncode, 0, run.stderr[-800:])
            start = run.stdout.find('<output>')
            self.assertTrue(run.stdout[start:].startswith('<output>PASS</output>'), run.stdout[start:start+100])

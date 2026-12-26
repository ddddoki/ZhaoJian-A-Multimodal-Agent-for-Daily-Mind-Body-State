const html = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const night = () => html.dataset.theme === 'night';

export function themeButton() {
  return `<button type="button" class="zj-theme" aria-label="夜间模式" aria-pressed="${night()}"
    title="切换日夜主题">
    <svg aria-hidden="true" viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <g class="daylight"><circle cx="14" cy="15" r="6" fill="#ffca58"/><path d="M14 3v3m0 18v3M2 15h3m18 0h3M6 7l2 2m12 12 2 2M6 23l2-2m12-12 2-2"/></g>
      <g class="moonlight"><path d="M32 4a11 11 0 1 0 8 17A12 12 0 0 1 32 4Z" fill="#ffe294"/><path d="m38 7 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" stroke-width="1" fill="#fff5c4"/></g>
      <path d="M4 24Q8 18 16 23T30 23T43 24" stroke-width="1.5"/>
    </svg>
  </button>`;
}

function setTheme(value) {
  html.dataset.theme = value;
  document.querySelector('meta[name="theme-color"]').content = night() ? '#102637' : '#fff8e5';
  for (const btn of document.querySelectorAll('.zj-theme')) btn.setAttribute('aria-pressed',night());
}
let turning;
function switchTheme() {
  if (turning) return;
  const value = night() ? 'day' : 'night';
  const apply = () => {
    setTheme(value);
    try { localStorage.setItem('zj-theme',value); } catch { /* In-memory theme. */ }
  };
  if (!document.startViewTransition || still.matches || document.hidden) return apply();
  // A moving seam reflects the light at the fold. Only the viewport is captured.
  const seam = document.createElement('div');
  seam.className = 'zj-seam';
  document.body.append(seam);
  const transition = document.startViewTransition(apply);
  turning = transition.finished.finally(() => { seam.remove(); turning = null; });
}

const saved = {
  '/api/care/invite':'邀请已发送', '/api/care/decision':'已处理班级邀请',
  '/api/care/revoke':'授权已撤回','/api/care/follow':'跟进已记录',
  '/api/campus/save':'日程已保存','/api/campus/board/add':'公告已发布',
  '/api/campus/import/confirm':'日程已导入','/api/data/bind':'设备已绑定',
  '/api/data/unbind':'设备已解绑','/api/data/import':'数据已导入',
  '/api/ops/draft':'草稿已保存','/api/ops/publish':'新版本已发布',
  '/api/ops/rollback':'版本已回退','/api/journal/card':'已收进成长卡册',
  '/api/profile':'资料已保存','/api/privacy/save':'记录已保存',
  '/api/sharing/create':'请求已发送','/api/sharing/revoke':'共享已撤回'
};

export function confirmWrite(path,data) {
  const message = saved[path] || (path === '/api/journal/save' && data?.state === 'published' && '手记已保存');
  if (message) notify(message);
}

let lastNotice, dismiss;
export function notify(message,before) {
  clearTimeout(dismiss);
  lastNotice?.remove();
  const note = document.createElement('div');
  lastNotice = note;
  note.className = 'zj-notice' + (before ? ' day-status' : '');
  note.setAttribute('role','status');
  note.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"><path d="M21 12a9 9 0 1 1-5-8M8 11l4 4 9-10"/></svg><span></span>';
  if (before) before.before(note);
  else document.body.append(note);
  note.lastElementChild.textContent = message;
  dismiss = setTimeout(() => {
    if (still.matches || !note.isConnected) return note.remove();
    const exit = note.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.55 .7',translate:'0 -14px'}],
      {duration:190,easing:'ease-in'});
    exit.onfinish = exit.oncancel = () => note.remove();
  },2600);
}

// Save confirmations are local to the component. Icon bursts use viewport
// coordinates so replacing a view or opening a modal cannot hide them.
export function scatter(parent, x, y) {
  if (still.matches || !parent.isConnected) return;
  const burst = document.createElement('div');
  burst.setAttribute('aria-hidden','true');
  burst.className = 'zj-petals';
  burst.style.cssText = 'left:'+x+'px;top:'+y+'px';
  const onScreen = parent === document.body;
  if (onScreen) {
    const previous = document.querySelectorAll('body > .zj-petals');
    if (previous.length >= 3) previous[0].remove();
    // A manual popover paints above a native modal without focusing or
    // dismissing it. Older browsers still get a fixed, non-interactive layer.
    if (burst.showPopover) burst.popover = 'manual';
  }
  parent.append(burst);
  if (onScreen) burst.showPopover?.();
  for (let i=0; i<14; i++) {
    const flake = document.createElement('i');
    burst.append(flake);
    const angle = i * 2.4, r = 46 + (i*29)%66;
    const dx = Math.cos(angle)*r, dy = Math.sin(angle)*r;
    flake.animate([
      {transform:'scale(.32)',opacity:0},
      {transform:`translate(${dx*.34}px,${dy*.34-8}px) scale(1.12)`,opacity:1,offset:.19},
      {transform:`translate(${dx*.85}px,${dy*.85-12}px) rotate(${i*21}deg)`,opacity:1,offset:.62},
      {transform:`translate(${dx}px,${dy+14}px) rotate(${i*32}deg) scale(.25)`,opacity:0}
    ],{duration:740+(i%5)*50,delay:i*5,easing:'ease-out',fill:'both'});
  }
  setTimeout(() => burst.remove(),1050);
}

function iconFeedback(event) {
  if (still.matches) return;
  // Listen for the radio itself, not both the label and its forwarded click.
  const control = event.target.closest('button,a[href],.day-rating input');
  if (!control) return;
  const icon = control.querySelector('.bloom-head,.paper-star,.zj-specimen') ||
    control.querySelector('svg,img,canvas');
  const rating = control.closest('.day-rating label');
  if (!icon && !rating && !control.matches('[data-turn],[data-shut],[data-close],[data-cmd="close"],.zj-pet-close')) return;
  let x = event.clientX, y = event.clientY;
  if (!event.detail) {
    // Keyboard activation and an upward flower pull have no pointer position.
    const rect = (rating || icon || control).getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    x = rect.left + rect.width/2;
    y = rect.top + rect.height/2;
  }
  const show = () => scatter(document.body,x,y);
  if (turning) turning.then(show);
  else show();
}

document.body.insertAdjacentHTML('beforeend', themeButton());
document.addEventListener('click',event => {
  if (event.target.closest('.zj-theme')) switchTheme();
  iconFeedback(event);
});
window.addEventListener('storage',event => {
  if (event.key === 'zj-theme') setTheme(event.newValue === 'night' ? 'night' : 'day');
});

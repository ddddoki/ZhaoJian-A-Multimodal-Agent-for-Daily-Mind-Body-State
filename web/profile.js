import {bookConfirm} from './book.js';
const BG_KEY = 'zhaojian.bg';
const BG_THEMES = [
  {key:'',   label:'湖光 · 默认', desc:'奶油色纸张，搭配浅绿湖光。'},
  {key:'ice',   label:'蓝白 · 简约', desc:'清晨的浅蓝色方格纸。'},
  {key:'dusk',  label:'黄昏 · 温暖', desc:'晚霞映在暖橙色纸面上。'},
  {key:'lilac', label:'粉紫 · 柔和', desc:'淡淡的粉紫色方格纸。'},
];

export function applyBg(value) {
  const selected = BG_THEMES.map(t => t.key).includes(value) ? value : '';
  try {
    if (selected) { localStorage.setItem(BG_KEY, selected); document.body.setAttribute('data-bg', selected); }
    else          { localStorage.removeItem(BG_KEY); document.body.removeAttribute('data-bg'); }
  } catch {/* 存储不可用时仍允许临时切换 */}
  return selected;
}

export async function renderProfile(root, ctx) {
  if (!document.querySelector('link[data-profile-style]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/profile.css';
    link.dataset.profileStyle = '';
    document.head.append(link);
  }
  const {user, api, escape: esc} = ctx;
  const profile = await api('/api/profile');
  const known = ['female', 'male'].includes(user.gender);
  const options = [['female', '女生'], ['male', '男生']];
  const currentBg = (() => { try { return localStorage.getItem(BG_KEY) || ''; } catch { return ''; } })();
  root.innerHTML = `<div class="profile-page">
    <section class="card"><h2>我的资料</h2><p>${esc(user.name)} · ${esc(user.username)}</p>
    <form><fieldset class="profile-options"><legend>性别</legend>
    ${options.map(([value,label])=>`<label><input type="radio" name="gender" value="${value}" ${user.gender===value?'checked':''} required> ${label}</label>`).join('')}</fieldset>
    <p class="muted">${known?'仅自己可见。更正资料后，经期记录需要重新授权。':'请由本人补全学生资料。女生可以在「健康趋势」的「经期与授权」中决定是否开始记录。'}</p>
    <button type="submit" class="primary">保存资料</button></form><p role="status"></p></section>
    <section class="card"><h2>背景外观</h2><p class="muted">选择一套预设背景，刷新后也会保留。切换后立即预览。</p>
    <div class="bg-options">
    ${BG_THEMES.map(t=>`<label class="bg-option" data-bg="${t.key}">
      <input type="radio" name="bg" value="${t.key}" ${currentBg===t.key?'checked':''}>
      <span><strong>${esc(t.label)}</strong><small>${esc(t.desc)}</small></span>
    </label>`).join('')}
    </div></section>
    ${profile.has_cycle_history?'<details class="card"><summary>清除个人历史健康记录</summary><p>将删除本人保存的全部经期记录与经期授权。删除后无法恢复。</p><button type="button" data-clear>清除历史经期记录</button></details>':''}</div>`;
  const form = root.querySelector('form');
  const status = root.querySelector('[role="status"]');
  form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector('button');
    const gender = new FormData(form).get('gender');
    button.disabled = true;
    try {
      await api('/api/profile/gender', {gender});
      await ctx.reloadUser();
      const latest = document.querySelector('.profile-page [role="status"]');
      if (latest) latest.textContent = '资料已保存。';
    } catch (error) {status.textContent = error.message;}
    finally {button.disabled = false;}
  };
  for (const option of root.querySelectorAll('.bg-option')) {
    option.addEventListener('change', () => {
      applyBg(option.dataset.bg);
      for (const other of root.querySelectorAll('.bg-option')) other.classList.toggle('selected', other===option);
    });
  }
  const clear = root.querySelector('[data-clear]');
  if (!clear) return;
  clear.onclick = async () => {
    if (!await bookConfirm('确认永久清除你的全部历史经期记录与授权？','永久清除')) return;
    clear.disabled = true;
    try {
      await api('/api/profile/clear-cycle', {confirm:true});
      clear.closest('details').remove();
      status.textContent = '历史经期记录与授权已清除。';
    } catch (error) {status.textContent = error.message;}
    finally {clear.disabled = false;}
  };
}

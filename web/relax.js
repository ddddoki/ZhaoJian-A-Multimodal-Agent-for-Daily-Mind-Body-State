const mine = '我的方法';
// Ink and two-colour fills keep the category labels legible without emoji fonts.
const emblems = {
  '压力大': '<path d="M3 13c3.2-3.8 7.2-1.4 10.8-2.6 2.8-.9 2.4-5.7-.3-5.9-1.4-.1-2.5.7-2.9 2M3 17c6.8-5.3 14.7 2.4 19.4-5" fill="none"/><path fill="#a1d4a4" d="M12 18c5.3-2.6 10.3.6 14.2 0-3.6 7-9.8 7.3-14.2 0Z"/><path d="m9 20 7.8-.4"/>',
  '心情低落': '<path fill="#b4ddef" d="M7 17c-7 .4-7-9 .2-8.6 1.6-7.2 13-7.5 14.4 1.5C28 9.9 28 17 22 17Z"/><path d="m8 20-1 3m13-3-1 3m-5-3-1 5"/>',
  '疲惫': '<path fill="#ffac80" d="M4 11h16v4c0 11-16 11-16 0Z"/><path d="M20 12c8-2 7 7-.4 6M3 24h19M9 8c3-2-3-3 0-6m6 6c3-2-3-3 0-6" fill="none"/>',
  '焦虑不安': '<path d="M14 1v3M4 5l2 2m18-2-2 2M1 14h3m20 0h3" fill="none"/><circle cx="14" cy="14" r="7" fill="#ffcb5f"/><path fill="#a4d7ce" d="M3 19c4-1 6-3 11-1s7 2 11 1M3 24c4-1 6-3 11-1s7 2 11 1"/>',
  '睡不着': '<path fill="#ffe79c" d="M14 3A11 11 0 1 0 25 17 11 11 0 0 1 14 3Z"/><path fill="#ffbf63" d="m21 2 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>',
  [mine]: '<path fill="#83cbc0" d="M5 3h18v22H6c-3 0-3-1.6-3-4V6c0-1.8.4-3 2-3Z"/><path fill="#fff8dc" d="M6 21h16v4H6a2 2 0 1 1 0-4Z"/><path fill="#ffcf63" d="M10 3h7v11l-3.5-2.5L10 14Z"/>',
};
const emblem = name => `<svg aria-hidden="true" viewBox="0 0 28 28" width="24" height="24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round">${emblems[name] || emblems[mine]}</svg>`;
const star = `<svg class="relax-star" aria-hidden="true" width="24" height="24" viewBox="0 0 100 100" stroke="#193543" stroke-width="3.6" stroke-linejoin="round">
  <path d="M48 5 64 33 95 36 72 60 77 92 49 77 17 91 24 59 3 35 35 32Z" fill="#ffdc69"/>
  <path d="M48 5 50 53 64 33M95 36 50 53 72 60M77 92 50 53 49 77M17 91 50 53 24 59M3 35 50 53 35 32" stroke-width="1.5" fill="#f7a44d"/>
  <path d="m47 14-8 22-25 3 27 1Z" fill="#fff6c7" stroke="none"/>
</svg>`;

function duration(seconds) {
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return seconds + ' 秒';
  return seconds % 60 ? minutes + ' 分 ' + seconds % 60 + ' 秒' : minutes + ' 分钟';
}

export function openRelax({root, api, escape: esc, presets, custom, category}) {
  if (root.querySelector('.relax-dialog[open]')) return;
  const categories = [...presets.map(p => p.category), mine];
  let selected = categories.includes(category) ? category : categories[0];
  let timer;
  const dialog = document.createElement('dialog');
  dialog.className = 'relax-dialog';
  dialog.setAttribute('aria-labelledby', 'relax-title');
  dialog.innerHTML = `
    <header>
      <h2 id="relax-title">放松一下</h2>
      <button type="button" data-close aria-label="关闭放松练习">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </header>
    <div class="relax-body"></div>
    <p role="alert"></p>`;
  const body = dialog.querySelector('.relax-body');
  const error = dialog.querySelector('[role="alert"]');
  const close = () => dialog.close();
  dialog.querySelector('[data-close]').onclick = close;
  dialog.addEventListener('close', () => {
    clearInterval(timer);
    dialog.remove();
  }, {once: true});
  root.append(dialog);

  function render(html, focus) {
    error.textContent = '';
    body.innerHTML = html;
    dialog.scrollTop = 0;
    if (dialog.open) body.querySelector(focus)?.focus({preventScroll: true});
  }

  async function pending(operation) {
    const previous = document.activeElement;
    const buttons = body.querySelectorAll('button');
    buttons.forEach(button => button.disabled = true);
    error.textContent = '';
    try {
      await operation();
    } catch (e) {
      error.textContent = e.message || '暂时无法连接，请稍后再试。';
      error.scrollIntoView({block: 'nearest'});
    } finally {
      buttons.forEach(button => button.disabled = false);
      if (dialog.open && body.contains(previous)) previous.focus({preventScroll: true});
    }
  }

  function showMethods(message = '') {
    const methods = selected === mine ? custom : presets.find(p => p.category === selected).methods;
    render(`
      <div class="relax-categories" role="group" aria-label="选择分类">
        ${categories.map(name => `<button type="button" aria-pressed="${selected === name}">${emblem(name)}${esc(name)}</button>`).join('')}
      </div>
      ${message ? `<p role="status">${esc(message)}</p>` : ''}
      ${methods.map(method => `
        <div class="relax-method">
          <h3>${esc(method.title)}</h3>
          <p>${esc(method.description)}</p>
          <button type="button" aria-label="开始${esc(method.title)}，${duration(method.seconds)}">开始 ${duration(method.seconds)}</button>
        </div>`).join('') || `<div class="relax-empty">
          <img src="/media/first-step.webp" width="110" height="80" alt="">
          <div><h3>还没有保存的方法</h3>
          <p>写下一件让你放松的小事，下次就能直接开始。</p></div>
        </div>`}
      <button class="relax-add" type="button"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M2 9h14M9 2v14" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>
      </svg>添加自己的方法</button>`, '[aria-pressed="true"]');
    body.querySelectorAll('.relax-categories button').forEach((button, index) => {
      button.onclick = () => {
        selected = categories[index];
        showMethods();
      };
    });
    body.querySelectorAll('.relax-method button').forEach((button, index) => {
      const method = methods[index];
      button.onclick = () => pending(async () => {
        const id = selected === mine ? 'custom_' + method.id : method.id;
        await api('/api/wellness/use', {id, category: method.category || selected});
        if (dialog.open && dialog.isConnected) practice(method);
      });
    });
    body.querySelector('.relax-add').onclick = addMethod;
  }

  function addMethod() {
    render(`
      <form>
        <label>方法名称<input required name="title" maxlength="60" placeholder="例如，听一首老歌"></label>
        <label>怎么做<textarea required name="description" maxlength="200" rows="3" placeholder="写下简单的步骤"></textarea></label>
        <div class="relax-fields">
          <label>分类<select name="category">
            ${['其他', ...presets.map(p => p.category)].map(c => `<option${c === selected ? ' selected' : ''}>${esc(c)}</option>`).join('')}
          </select></label>
          <label>时长（30 至 900 秒）<input name="seconds" type="number" min="30" max="900" value="120" required></label>
        </div>
        <div class="relax-actions"><button type="button">返回</button><button type="submit">保存方法</button></div>
      </form>`, 'input');
    const form = body.querySelector('form');
    form.querySelector('button').onclick = () => showMethods();
    form.onsubmit = e => {
      e.preventDefault();
      e.stopPropagation();
      const data = Object.fromEntries(new FormData(form));
      pending(async () => {
        await api('/api/wellness/custom', {...data, seconds: Number(data.seconds)});
        selected = mine;
        try {
          const updated = await api('/api/wellness/custom');
          custom.splice(0, custom.length, ...updated);
        } catch {
          if (dialog.open) showMethods('已保存。暂时无法更新列表，请刷新页面查看。');
          return;
        }
        if (dialog.open) showMethods('已保存到我的方法。');
      });
    };
  }

  function practice(method) {
    const finish = () => {
      clearInterval(timer);
      render(`<div class="relax-practice relax-done">${star}<h3 role="status">练习已结束</h3>
        <div class="relax-actions"><button type="button">换个方法</button>
        <button type="button" class="relax-main">完成</button></div></div>`, '.relax-main');
      body.querySelector('button').onclick = () => showMethods();
      body.querySelector('.relax-main').onclick = close;
    };
    render(`<div class="relax-practice"><h3>${esc(method.title)}</h3><p>${esc(method.description)}</p>
      <strong role="timer" aria-label="剩余时间"></strong>
      <div class="relax-track" aria-hidden="true">${star}</div>
      <button type="button" class="relax-main">结束练习</button></div>`, 'button');
    body.querySelector('button').onclick = finish;
    const clock = body.querySelector('[role="timer"]');
    const track = body.querySelector('.relax-track');
    const end = Date.now() + method.seconds * 1000;
    const tick = () => {
      if (!dialog.open || !dialog.isConnected) return clearInterval(timer);
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) return finish();
      track.style.setProperty('--elapsed', (1 - left / method.seconds) * 100 + '%');
      clock.textContent = [Math.floor(left / 60), left % 60].map(n => String(n).padStart(2, '0')).join(':');
    };
    timer = setInterval(tick, 500);
    tick();
  }

  showMethods();
  dialog.showModal();
  body.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
}

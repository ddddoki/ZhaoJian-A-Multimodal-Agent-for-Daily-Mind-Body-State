import {flowerRow,plantFlowers} from './flowers.js';
import {bindAmbience} from './field-audio.js';
import {themeButton} from './motion.js';
import {wildlife,plane,bindChapters} from './chapters.js';

const paths = {
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
  timer:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pen:'<path d="m15 5 4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15zM13 20h7"/>',
  play:'<path fill="currentColor" d="M6 4.8a1 1 0 0 1 1.5-.9l13 7.2a1 1 0 0 1 0 1.8l-13 7.2a1 1 0 0 1-1.5-.9z"/>',
  chevron:'<path d="m9 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  spark:'<path d="M10 4c1.4 6.1 2.9 7.6 9 9-6.1 1.4-7.6 2.9-9 9-1.4-6.1-2.9-7.6-9-9 6.1-1.4 7.6-2.9 9-9Z"/><path d="M19 1v6m-3-3h6"/>',
  heart:'<path d="M12 21C-6 10 5-2 12 7c7-9 18 3 0 14Z"/>',
  pulse:'<path d="M2 12h5l3-9 4 18 3-9h5"/>',
};
export const glyph = key => `<svg aria-hidden="true" class="day-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;

const chapters=['心情花园','窗边书桌','晚风湖畔'];
const minutes=s=>s%60?`${Math.floor(s/60)||''}${s>=60?' 分 ':''}${s%60} 秒`:`${s/60} 分钟`;

function controls({user,escape:esc,brand,groupHTML}){
  return `<header class="book-tools">
    <button class="book-logo" data-turn="0" aria-label="照见，回到心情花园">${brand}</button>
    ${themeButton()}
    <button class="book-sound" data-ambience aria-pressed="false" aria-label="开启环境音">
      <svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <path d="M4 14v4"/><path d="M10 8v16"/><path d="M16 4v24"/><path d="M22 10v12"/><path d="M28 14v4"/>
        <path class="sound-off" d="M5 28L27 4" stroke="#fff9e7" stroke-width="6"/><path class="sound-off" d="M5 28L27 4"/>
      </svg>
    </button>
    <button class="book-index-btn" data-sheet="contents" aria-haspopup="dialog">
      <svg aria-hidden="true" width="21" height="18" viewBox="0 0 21 18" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round"><path d="M2 3L19 2.7M2 9H19M2 15l12-.25"/></svg>目录
    </button>
  </header>
  <dialog class="story-sheet contents" id="contents" aria-label="照见目录">
    <header><h2>目录</h2><button data-shut aria-label="关闭目录">×</button></header>
    <div class="book-pages">${chapters.map((name,i)=>`<button data-turn="${i}"><b>0${i+1}</b>${name}</button>`).join('')}</div>
    <div data-menu-tabs></div>
    <div class="index-nav">${groupHTML}</div>
    <div class="index-account"><strong>${esc(user.name)}</strong><a href="#sharing">${glyph('heart')}寻求支持</a><button data-book-logout>退出登录</button></div>
  </dialog>
  <div class="story-rail" role="group" aria-label="章节">
    ${chapters.map((name,i)=>`<button data-turn="${i}" title="${name}" aria-label="第${'一二三'[i]}章 · ${name}" ${i===0?'aria-current="step"':''}><i></i></button>`).join('')}
  </div>
  <button class="day-friend" data-cmd="chat" aria-label="和小照聊聊">
    <span class="day-bubble">和小照聊聊</span>
  </button>`;
}

function spread(number) {
  const [wide,portrait] = [['meadow','garden'],['study','window'],['dusk','moon']][number];
  return `<picture class="scene-plate" aria-hidden="true" ${number===0?'data-enter-media':''}>
    <source media="(max-aspect-ratio: 9/10)" srcset="/media/scene-${portrait}.webp">
    <img src="/media/scene-${wide}.webp" alt="" ${number===0?'fetchpriority="high"':'decoding="async" fetchpriority="low"'} width="1672" height="941">
  </picture>${wildlife(number)}`;
}

function chapter(i){
  const line=`<svg aria-hidden="true" viewBox="0 0 80 18" fill="none" stroke="currentColor" stroke-width="1.1">
    <path d="M2 9Q26 8 60 9"/><path d="M66 2Q67 8 73 9Q67 10 66 16Q65 10 59 9Q65 8 66 2Z" fill="#f5b747"/>
    <circle cx="78" cy="9" r="1" fill="currentColor"/></svg>`;
  return `<div class="chapter-name">${line}<span>第${'一二三'[i]}章<em>·</em>${chapters[i]}</span>${line}</div>`;
}

function turn(i){
  return `<button class="turn-page" data-turn="${i}">
    <span>${i?'下一章':'回到'}<b>${chapters[i]}</b></span>
    <svg viewBox="0 0 44 23" width="38" height="20" aria-hidden="true">
      <path fill="#ffefc7" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" d="M3 3L22 11L41 3L22 21Z"/>
    </svg></button>`;
}

function greeting(user,esc) {
  const hour=new Date().getHours();
  const when=hour<5?'夜深了':hour<11?'早上好':hour<14?'中午好':hour<18?'下午好':'晚上好';
  const name=esc(user.name||'同学');
  return `<section class="hero scene day-lake" data-enter aria-labelledby="day-title" tabindex="-1">
    ${spread(0)}
    <div class="day-hello">
      ${chapter(0)}
      <h1 id="day-title" data-enter-whole><span>${when}，${name}</span></h1>
      <p>轻点或向上拉一朵花，记下此刻的心情</p>
    </div>
    <div class="day-moods" role="group" aria-label="选择心情，记录状态">${flowerRow}</div>
    <div class="day-links">
      <button data-cmd="snapshot">${glyph('pulse')}记录状态</button>
      <a href="#journal">${glyph('pen')}写手记</a>
    </div>
    ${turn(1)}
  </section>`;
}

function plan(dayPlan,esc){
  const suggested=!dayPlan.items.length;
  const picks=(suggested?dayPlan.suggested:dayPlan.items.filter(i=>i.status==='planned')).slice(0,3);
  const rows=picks.map(i=>`<li><time>${esc(i.time)}</time><strong>${esc(i.title)}${i.conflict?' · 时间冲突':''}</strong><small>${esc(i.duration)} 分钟</small></li>`).join('');
  return `<section class="book-leaf day-plan">
    <header><h2>${glyph('calendar')}今日安排</h2><a href="#plan">查看规划${glyph('chevron')}</a></header>
    ${rows?`<ol>${rows}</ol>${suggested?'<small>建议时段，确认后加入规划</small>':''}`:
      `<p>${suggested?'今天没有可建议的空闲时段。':'今天的规划都处理好了。'}</p>`}
  </section>`;
}

export const actionArt={start:'first-step',settle:'settle',rest:'rest',move:'move'};
export function renderAction(state,active,actionKey,esc){
  const kind=active?.kind||actionKey;
  const item=state.catalog[kind];
  const art=actionArt[kind];
  return `<section class="book-leaf day-action">
    <header><h2>${glyph('spark')}${active?'进行中的行动':'推荐行动'}</h2>
      ${!active&&Object.keys(state.catalog).length>1?`<button data-cmd="another">${plane}换一个</button>`:''}
    </header>
    <div class="day-task">
      <div><div class="day-item"><h3>${esc(item.title)}</h3><small>${glyph('timer')}${minutes(item.seconds)}</small></div>
        <p>${esc(item.description)}</p>
        ${active?`<div class="day-count" data-clock role="timer"></div><div class="day-controls"><button data-cmd="feedback" class="primary">结束并反馈</button>
        <button data-cmd="cancel">退出行动</button></div>`:
        `<button class="primary btn" data-cmd="start" data-kind="${esc(kind)}">${glyph('play')}开始行动</button>`}
      </div>
      ${art?`<img src="/media/${art}.webp" alt="" width="220" height="160" decoding="async">`:''}
    </div>
  </section>`;
}


function starlight(presets){
  if(!Array.isArray(presets))return `<div class="retry-relax">放松练习暂时无法加载<button data-cmd="retry">重新加载</button></div>`;
  const outline='M47 7L63 34L94 36L70 58L76 91L48 75L18 90L25 58L3 35L35 32Z';
  const sky=`<svg class="star-trail" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 500 100">
    <path d="M50 57 L150 21 L250 46 L350 10 L450 49" fill="none" stroke="#fffbd9" stroke-width="2.5" stroke-dasharray="3 4"/>
  </svg>`;
  return `<div class="constellation">${sky}${presets.map((c,i)=>`
    <button data-relax="${c.category}" style="--level:${[57,21,46,10,49][i]??30}%;--delay:-${i*.72}s">
      <svg class="paper-star" aria-hidden="true" viewBox="0 0 100 100" stroke="#273448" stroke-linejoin="round">
          <path d="${outline}" transform="translate(0 4)" stroke="none" fill="#292638" opacity=".42"/>
          <path d="${outline}" stroke-width="2.3" fill="#ffdc69"/>
        <path d="M47 7L49 51L63 34M94 36L49 51L70 58M76 91L49 51L48 75M18 90L49 51L25 58M3 35L49 51L35 32" fill="#f7a44d" stroke-width=".8"/>
        <path d="M47 14L39 36L14 39L41 40Z" fill="#fff6c7" stroke="none"/>
      </svg>
      <span>${c.category}</span>
    </button>`).join('')}</div>`;
}

export function renderToday({ctx,state,active,actionKey,dayPlan,journal,campus,classCare,presets,quick}){
  const {escape:esc,user}=ctx;
  const entry=journal.entries.find(e=>e.state==='published')||journal.entries[0];
  const story=entry?.story||entry?.caption||entry?.words?.join('、');
  return `<div class="day-home">
    ${controls(ctx)}
    ${greeting(user,esc)}
    <section class="scene day-study" aria-label="窗边书桌" tabindex="-1">
      ${spread(1)}
      ${chapter(1)}
      <div class="open-book">
        ${renderAction(state,active,actionKey,esc)}
        ${plan(dayPlan,esc)}
      </div>
      ${classCare.invitations.length?`<a class="day-alert" href="#care">班级邀请（${classCare.invitations.length}）${glyph('chevron')}</a>`:''}
      ${campus.hints.length?`<button class="day-campus" data-sheet="bulletin">校园日程${glyph('chevron')}</button>
      <dialog class="story-sheet bulletin" id="bulletin" aria-label="校园日程"><header><h2>校园日程</h2><button data-shut aria-label="关闭日程">×</button></header>
        ${campus.hints.map(h=>`<p>${esc(h)}</p>`).join('')}<a href="#campus">查看校园日程</a>
      </dialog>`:''}
      ${turn(2)}
    </section>
    <section class="scene day-dusk" aria-labelledby="dusk-title" tabindex="-1">
      ${spread(2)}
      <div class="day-hello">
        ${chapter(2)}
        <h2 id="dusk-title">放松一下</h2>
        <p>选一颗星，听听身体的声音</p>
      </div>
      ${starlight(presets)}
      <div class="lake-actions">
        ${presets?`<button data-relax="我的方法">${glyph('heart')}我的方法</button>`:''}
        <button data-sheet="notes">${glyph('pen')}心情手记</button>
        <button data-sheet="readings">${glyph('pulse')}身体线索</button>
      </div>
      ${turn(0)}
    </section>
    <dialog class="story-sheet" id="notes" aria-label="心情手记">
      <header><h2>心情手记</h2><button data-shut aria-label="关闭手记">×</button></header>
      <p>${entry?esc(story?story.slice(0,96)+(story.length>96?'…':''):'留下一张照片。'):'今天有什么事，值得为自己记下来？'}</p>
      <a href="#journal">打开手记${glyph('chevron')}</a>
    </dialog>
    <dialog class="story-sheet" id="readings" aria-label="身体线索">
      <header><h2>身体线索</h2><button data-shut aria-label="关闭身体线索">×</button></header>
      ${quick}<a href="#data">设备与数据${glyph('chevron')}</a>
    </dialog>
  </div>`;
}

export function activateLake(root){
  const home=root.querySelector('.day-home');
  const lake=home.querySelector('.day-lake');
  plantFlowers(lake);
  bindAmbience(home.querySelector('[data-ambience]'));
  home.querySelector('[data-menu-tabs]').append(root.querySelector('.day-bar'));
  home.querySelector('[data-book-logout]').onclick=()=>document.querySelector('.sidebar [data-logout]').click();
  const pet=document.querySelector('#pet-layer .zj-pet-launch .zj-specimen');
  const friend=home.querySelector('.day-friend');
  if(pet){
    // Transfer the live 3D canvas through companion.refresh(), never clone it.
    const portrait=pet.cloneNode(false);
    portrait.append(pet.querySelector('img').cloneNode());
    friend.append(portrait);
    friend.setAttribute('aria-controls','zj-pet-drawer');
    friend.setAttribute('aria-expanded',pet.parentElement.getAttribute('aria-expanded'));
  }else friend.remove();
  if(lake.dataset.enter!=='off'){
    import('./assets/motion/motion.js').then(({refresh})=>refresh()).catch(e=>console.warn('入场动画未加载',e));
  }
  bindChapters(home);
}

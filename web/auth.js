import {plane, wildlife} from './chapters.js';

const profiles = {
  student: {name:'学生', demo:'lin', tip:'写下心情，看看今天的安排。', display:'怎么称呼你'},
  manager: {name:'管理', demo:'chen', tip:'查看班级日程，回应学生的求助。', display:'工作人员姓名'},
  operator: {name:'运营', demo:'ops', tip:'编辑陪伴行动，审核发布内容。', display:'运营人员姓名'}
};

const drawings = {
  student:'<path fill="#96cfbb" d="M6 10v6q6 4 12 0v-6"/><path fill="#ffe3a1" d="M1 8l11-5 11 5-11 5z"/><path d="M21 9v7m-1 3 1-3 1 3"/>',
  manager:'<rect fill="#fffcf0" x="4.5" y="4" width="15" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1" fill="#9bd2bd"/><path d="m8 11 1.5 1.5 3-3M15 11h1M8 17h8"/>',
  operator:'<path fill="#a8d5c9" d="m6 14 2 7h4l-2-7"/><path fill="#f9a87d" d="M17 3 8 7v7l9 4z"/><path fill="#fff8df" d="M8 7H5a3.5 3.5 0 0 0 0 7h3z"/><path d="M20 7l1-1m-1 5h2m-2 3 1 1"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  lock:'<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M7.5 10V7a4.5 4.5 0 1 1 9 0v3M12 14.5v2.3"/>',
  eye:'<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  hidden:'<path d="m3 3 18 18M5 8l-3 4q8 11 16 4M9 5q8-1 13 7l-2 2M10 10a3 3 0 0 0 4 4"/>',
  ticket:'<path fill="#ffe6a7" d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4Z"/><path d="M15 7v1m0 3v2m0 3v1M6 12h5"/>',
  star:'<path fill="#ffcd57" d="M12 1q1 10 11 11-10 1-11 11Q11 13 1 12 11 11 12 1Z"/>'
};
const icon = name => `<svg class="za-icon" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${drawings[name]}</svg>`;

function cover(brand){
  return `<div class="za-land" aria-hidden="true">
    <picture>
      <source media="(max-width: 860px) and (orientation: portrait)" srcset="/media/scene-garden.webp">
      <img class="za-landscape" src="/media/scene-meadow.webp" alt="" fetchpriority="high" width="1672" height="941">
    </picture>
    ${wildlife(0)}
  </div>
  <div class="za-logo">${brand||'照见'}</div>
  <div class="za-cover">
    <div class="za-inscription">
      <span class="za-prologue">${icon('star')}序章 · 初见${icon('star')}</span>
      <h1>照见<span>此刻<svg viewBox="0 0 180 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 12Q75 -2 178 6L171 14Q92 10 9 20Z" fill="#ffbe45"/>
        <path d="M5 17Q90 4 176 9" fill="none" stroke="#a95831" stroke-width="1.6" stroke-linecap="round"/>
      </svg></span>的自己</h1>
      <p>拍下今天，写下心情。让小照陪你走一段。</p>
    </div>
    <div class="za-friend" aria-hidden="true">
      <img src="/media/xiaozhao.webp" alt="" width="464" height="464" draggable="false">
      ${icon('star')}${icon('star')}
    </div>
  </div>`;
}

function extraFields(person,staff){
  return `<div class="za-row">
    <label for="za-name">${person.display}</label>
    <input id="za-name" name="name" maxlength="60" autocomplete="name" placeholder="${staff?'填写姓名':'填写称呼或昵称'}" required>
  </div>
  ${staff?'':`<fieldset class="za-gender">
    <legend>性别</legend>
    <div><label><input type="radio" name="gender" value="female" required>女生</label>
      <label><input type="radio" name="gender" value="male" required>男生</label></div>
    <small>仅自己可见，可在个人资料中更正。</small>
  </fieldset>`}`;
}

function invitation(person,demo){
  return `<div class="za-row za-invite">
    <div><label for="za-invite">${person.name}邀请码</label>
      ${demo?'<button class="za-link" type="button" data-invite>填入演示邀请码</button>':''}</div>
    <input id="za-invite" name="invite" maxlength="128" autocomplete="off" aria-describedby="za-invite-hint" placeholder="输入一次性邀请码" required>
    <small id="za-invite-hint" role="status">请向项目负责人获取邀请码，注册后自动加入对应班级。</small>
  </div>`;
}

export function renderAuth(root,{api,demo,onLogin,brand}){
  let role='student';
  let signup=false;
  let pending=false;
  root.innerHTML=`<main class="z-auth">
    ${cover(brand)}
    <section class="za-pane" aria-labelledby="za-title">
      <span class="za-ribbon" aria-hidden="true">${icon('star')}</span>
      <div class="za-content"></div>
    </section>
  </main>`;
  const page=root.querySelector('.z-auth');
  const area=page.querySelector('.za-content');
  // Keep the sign-in scene lightweight. Its animation is a local render of the same 3D mascot.
  let animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{if(localStorage.getItem('zj-mascot-motion')==='off')animate=false;}catch{}
  if(animate){
    const friend=page.querySelector('.za-friend img');
    const loop=new Image();
    loop.onload=()=>{if(friend.isConnected)friend.src=loop.src;};
    loop.src='/media/xiaozhao-loop.webp';
  }
  async function request(path,body,button){
    pending=true;
    area.setAttribute('aria-busy','true');
    area.querySelectorAll('button').forEach(b=>b.disabled=true);
    area.querySelector('[role="alert"]').textContent='';
    button.classList.add('za-wait');
    try{return await api(path,body);}
    finally{
      pending=false;
      button.classList.remove('za-wait');
      area.removeAttribute('aria-busy');
      area.querySelectorAll('button').forEach(b=>b.disabled=false);
    }
  }
  function showError(err){
    const alert=area.querySelector('[role="alert"]');
    if(!alert?.isConnected)return;
    alert.textContent=err.message||'暂时无法连接，请稍后再试。';
    alert.focus();
  }
  async function loginDemo(event){
    if(pending)return;
    try{
      const result=await request('/api/login',{username:profiles[role].demo,password:'ZhaojianDemo1',role},event.currentTarget);
      await onLogin(result.user);
    }catch(err){showError(err);}
  }
  function paint(focus){
    const person=profiles[role];
    const staff=role!=='student';
    page.classList.toggle('za-signup',signup);
    area.innerHTML=`<header class="za-heading">
        <h2 id="za-title">${signup?'创建'+person.name+'账号':'欢迎来到照见'}</h2>
        <p>${signup&&!staff?'注册后可在「班级与求助」接受邀请。':person.tip}</p>
      </header>
      <div class="za-roles" role="group" aria-label="选择账号身份">
        ${Object.entries(profiles).map(([key,p])=>`<button type="button" aria-pressed="${key===role}" data-role="${key}">${icon(key)}${p.name}端</button>`).join('')}
      </div>
      <form class="za-form" id="${signup?'signup':'signin'}">
        ${signup?extraFields(person,staff):''}
        <div class="za-row">
          <label for="za-username">账号</label>
          <div class="za-control">${icon('user')}
            <input id="za-username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false"
              ${signup?'pattern="[A-Za-z0-9_.\\-]{3,40}" maxlength="40" minlength="3" title="3 至 40 个英文字母、数字、点、短横线或下划线" placeholder="3–40 个字母、数字或 . _ -"':'placeholder="输入账号"'} required>
          </div>
        </div>
        <div class="za-row">
          <label for="za-password">密码</label>
          <div class="za-control">${icon('lock')}
            <input type="password" id="za-password" name="password" autocomplete="${signup?'new-password':'current-password'}" maxlength="256"
              ${signup?'minlength="10" placeholder="设置至少 10 位密码"':'placeholder="输入密码"'} required>
            <button type="button" data-reveal aria-label="显示密码" aria-controls="za-password">${icon('eye')}</button>
          </div>
        </div>
        ${signup&&staff?invitation(person,demo):''}
        <div class="za-error" role="alert" tabindex="-1"></div>
        <button class="za-submit" type="submit">${signup?'注册并进入':'登录'}${person.name}端 ${plane}</button>
      </form>
      <p class="za-switch">${signup?'已有账号？':'第一次使用？'}<button type="button" class="za-link" data-switch>${signup?'返回登录':'注册'+person.name+'账号'}</button></p>
      ${demo&&!signup?`<div class="za-demo">
        <button type="button" data-demo="${person.demo}">${icon('ticket')}以${person.name}身份体验<span aria-hidden="true">→</span></button>
        <small>演示账号共用，请填写虚构信息。</small>
      </div>`:''}`;
    area.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{
      if(pending||role===b.dataset.role)return;
      role=b.dataset.role;
      paint('role');
    });
    area.querySelector('[data-switch]').onclick=()=>{if(!pending){signup=!signup;paint('form');}};
    area.querySelector('[data-demo]')?.addEventListener('click',loginDemo);
    const form=area.querySelector('form');
    const reveal=form.querySelector('[data-reveal]');
    reveal.onclick=()=>{
      const field=form.elements.password;
      const show=field.type==='password';
      field.type=show?'text':'password';
      reveal.setAttribute('aria-label',show?'隐藏密码':'显示密码');
      reveal.innerHTML=icon(show?'hidden':'eye');
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      if(pending)return;
      const body={...Object.fromEntries(new FormData(form)),role};
      try{
        const result=await request(signup?'/api/register':'/api/login',body,form.querySelector('[type=submit]'));
        await onLogin(result.user);
      }catch(err){showError(err);}
    };
    area.querySelector('[data-invite]')?.addEventListener('click',async event=>{
      try{
        const result=await request('/api/demo/invite',{role},event.currentTarget);
        form.elements.invite.value=result.invite;
        area.querySelector('#za-invite-hint').textContent=`已填入${result.cohort}的一次性演示邀请，一小时内有效。`;
      }catch(err){showError(err);}
    });
    if(focus==='role')area.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    if(focus==='form')form.querySelector('input').focus();
  }
  paint();
}

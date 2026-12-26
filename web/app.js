import {renderPlan} from './planner.js';
import {renderProfile, applyBg} from './profile.js';
import {renderCareStudent,renderCareManager} from './care.js';
import {renderAuth} from './auth.js';
import {themeButton,confirmWrite} from './motion.js';
import {renderJournal} from './journal.js';
import {mountPet} from './pet.js';
import {createCompanion} from './assets/xiaozhao/companion.js';
import {renderOps} from './ops.js';
import {renderData} from './data.js';
import {renderVitals} from './vitals.js';
import {renderStudent} from './student.js';
import {renderCampus,renderPrivacy,renderCampusAdmin} from './campus.js';
import {renderManager,renderSharing} from './manager.js';
import {bookHeading,bookIcon,bookNotice} from './book.js';
const app=document.querySelector('#app');
let user=null, demo=false, desktopPet=false, generation=0;
let leaveGuard=null;
function protectDraft(event){
  event.preventDefault();
  event.returnValue=true;
}
function setLeaveGuard(ask){
  if(!ask){
    leaveGuard=null;
    window.removeEventListener('beforeunload',protectDraft);
  }else if(!leaveGuard){
    leaveGuard={ask,url:location.href,entry:window.navigation?.currentEntry};
    window.addEventListener('beforeunload',protectDraft);
  }
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,data){
  const key='zhaojian.tab-session';
  const currentUser=user;
  const token=sessionStorage.getItem(key);
  const headers=token?{'X-Zhaojian-Session':token}:{};
  const url=new URL(path,location.origin);
  url.searchParams.set('_request',crypto.randomUUID());
  const options={cache:'no-store',headers};
  if(data!==undefined){
    options.method='POST';
    headers['Content-Type']='application/json';
    options.body=JSON.stringify(data);
  }
  const response=await fetch(url,options);
  const result=await response.json();
  if(!response.ok){
    if(response.status===401 && user && user===currentUser && token===sessionStorage.getItem(key)){
      sessionStorage.removeItem(key);user=null;loginPage();
    }
    throw new Error(result.error||'请求失败');
  }
  if(result.tab_session)sessionStorage.setItem(key,result.tab_session);
  if(path==='/api/logout')sessionStorage.removeItem(key);
  if(data!==undefined && currentUser && currentUser===user)confirmWrite(path,data);
  return result;
}
const art={sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M17.8 6.2 20 4"/>',student:'<path d="m3 11 9-8 9 8v9H3z"/><path d="M9 20v-7h6v7"/>',journal:'<rect x="2" y="6" width="20" height="15" rx="3"/><path d="m6 6 2-3h7l2 3"/><circle cx="12" cy="13" r="4"/>',campus:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h3m3 0h3"/>',sharing:'<path d="M4 5h16v12h-9l-5 4v-4H4z"/><path d="M8 9h8m-8 4h5"/>',privacy:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',data:'<path d="M3 12h4l2-6 4 12 2-6h6"/>',ops:'<path d="M5 4h14v16H5zM8 9h8m-8 4h8m-8 4h5"/>',manage:'<path d="M3 20h18M5 17v-6h3v6m3 0V4h3v13m3 0v-9h3v9"/>',publish:'<path d="m3 10 14-5v14L3 14zm3 5 2 5h3l-2-5m11-6 2-1"/>'};
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[k]}</svg>`;
const brand='<img class="zj-wordmark" src="/media/zhaojian.webp" width="540" height="225" alt="照见">';
const roleTitle={student:'学生空间',manager:'管理空间',operator:'运营空间'};
Object.assign(art,{
  vitals:'<path d="M3 3v18h18M6 15l5-6 4 3 6-8"/>',
  plan:'<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 3v3m8-3v3M8 11l1.5 1.5L12 10m2 2h3m-9 4h9"/>',
  care:'<path d="M3 11h4l2-4 3 9 3-6 2 2h4"/><path d="M4 17c2 2 5 3.5 8 5 3-1.5 6-3 8-5"/>',
  profile:'<circle cx="12" cy="8" r="3.6"/><path d="M4 20c.7-4.5 3.4-6.5 8-6.5s7.3 2 8 6.5"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
});
const pages={
  student:['今日',renderStudent], journal:['照一照 · 心情手记',renderJournal],
  plan:['一日规划',renderPlan], campus:['校园日程',renderCampus],
  sharing:['求助与共享',renderSharing], care:['班级与授权',renderCareStudent],
  privacy:['经期与授权',renderPrivacy], profile:['基本资料',renderProfile],
  data:['设备与数据',renderData], vitals:['趋势概览',renderVitals],
  ops:['行动库',renderOps], manage:['管理工作台',renderManager],
  roster:['班级与关怀',renderCareManager],publish:['校园公告',renderCampusAdmin]
};
art.roster=art.care;
const compact={student:'今日',journal:'照一照',plan:'规划',manage:'工作台',roster:'班级',publish:'公告',ops:'行动库'};
const sectionNames={
  student:'首页',journal:'心情手记',plan:'规划与日程',
  vitals:'健康趋势',care:'班级与求助',profile:'个人资料'
};

// Only build links for permitted views. A saved URL and the navigation follow
// the same access rules, including after a student updates their profile.
function sectionViews(key,account){
  if(account.role!=='student')return [key];
  switch(key){
    case 'plan':return ['plan','campus'];
    case 'vitals':return account.gender==='female'?['vitals','privacy']:['vitals'];
    case 'care':return ['care','sharing'];
    case 'profile':return ['profile','data'];
    default:return [key];
  }
}
let petOwner=null, companion=null;
function clearPet(){
  companion?.dispose();
  companion=null;
  petOwner=null;
  document.querySelector('#pet-layer')?.replaceChildren();
}
function groupsFor(account){
  if(account.role==='manager')return [['班级工作',['manage','roster','publish']]];
  if(account.role==='operator')return [['内容运营',['ops']]];
  return [['日常',['student','journal','plan']],['我的空间',['vitals','care','profile']]];
}
function loginPage(){
  setLeaveGuard(null);
  clearPet();
  renderAuth(app,{api,demo,brand,onLogin:async logged=>{
    user=logged;
    const first={operator:'ops',manager:'manage',student:'student'}[user.role];
    history.replaceState(null,'','#'+first);
    await render();
  }});
}
async function reloadUser(){
  const session=await api('/api/session');
  user=session.user;demo=session.demo;desktopPet=session.desktop_pet===true;
  await render();
}
function navLink(key,selected,short=false){
  const label=sectionNames[key]||pages[key][0];
  const picture=user.role==='student'?bookIcon(key):icon(key);
  return `<a href="#${key}" ${key===selected?'aria-current="page"':''}>${picture}<span class="nav-name">${short?compact[key]:label}</span></a>`;
}
function studentHeading(section,views,selected,date){
  if(section==='student')return '';
  const title=sectionNames[section];
  const cover=bookHeading(section,date,title);
  if(views.length<2)return cover;
  const tabs=views.map(key=>`<a href="#${key}" ${key===selected?'aria-current="page"':''}>${bookIcon(key)}${pages[key][0]}</a>`).join('');
  return `${cover}<nav class="bk-subnav" aria-label="${title}">${tabs}</nav>`;
}
async function render(){
  if(!user){loginPage();return;}
  setLeaveGuard(null);
  const ticket=++generation,groups=groupsFor(user),keys=groups.flatMap(([,items])=>items);
  const wanted=location.hash.slice(1);
  const section=keys.find(key=>sectionViews(key,user).includes(wanted))||keys[0];
  const views=sectionViews(section,user);
  const selected=views.includes(wanted)?wanted:section;
  const switchingView=document.activeElement?.closest('.bk-subnav');
  if(wanted!==selected)history.replaceState(null,'','#'+selected);
  const shortcuts=groups[0][1];
  const hasMore=keys.length>shortcuts.length;
  const date=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  const groupHTML=groups.map(([name,items])=>`<div class="nav-group"><div class="group-title">${name}</div>${items.map(key=>navLink(key,section)).join('')}</div>`).join('');
  const viewTag=selected==='student'?'section':'div';
  const student=user.role==='student';
  const switchingPage=app.firstElementChild?.dataset.page!==selected;
  const perch=student?'<span class="bk-perch" aria-hidden="true"></span>':'';
  const heading=student
    ? studentHeading(section,views,selected,date)
    : `<header class="workspace-head"><span><i class="live-dot" aria-hidden="true"></i>${roleTitle[user.role]}<span class="crumb-sep" aria-hidden="true">/</span><b>${pages[selected][0]}</b></span><time>${date}</time></header>`;
  const who=`<strong>${escape(user.name)}</strong><small>${escape(user.cohort)||'尚未加入班级'}</small>`;
  app.innerHTML=`<div class="shell${student?' is-book':''}" data-role="${user.role}" data-page="${selected}">
    ${student?`<a class="day-skip" href="#${selected}">跳至主要内容</a>`:''}
    <aside class="sidebar"><div class="brand">${brand}${student?themeButton():''}</div><nav class="side-links" aria-label="工作区">${groupHTML}</nav>${perch}
    <div class="account"><span class="avatar" aria-hidden="true">${escape(Array.from(user.name||'照')[0])}</span><div class="account-name">${who}</div><button data-logout>退出</button></div></aside>
    <main class="workspace" id="${selected}" tabindex="-1">${heading}<${viewTag} id="view"></${viewTag}></main>
    <nav class="tabbar" aria-label="快捷导航">${shortcuts.map(key=>navLink(key,section,true)).join('')}${hasMore?`<button id="nav-more" aria-haspopup="dialog" aria-controls="space-menu">${bookIcon('more')}<span>更多</span></button>`:''}${perch}</nav>
    ${hasMore?`<dialog id="space-menu" aria-label="我的空间"><div class="sheet-head"><h2>我的空间</h2><button data-close aria-label="关闭菜单">×</button></div><div class="more-links">${groups[1][1].map(key=>navLink(key,section)).join('')}</div></dialog>`:''}
    </div>`;
  if(switchingView)app.querySelector('.bk-subnav [aria-current]')?.focus({preventScroll:true});
  app.querySelector('.day-skip')?.addEventListener('click',event=>{
    event.preventDefault();
    app.querySelector('.workspace').focus();
  });
  if(selected==='student'){
    app.querySelectorAll('nav a[href="#student"]').forEach(link=>link.addEventListener('click',event=>{
      event.preventDefault();
      const home=app.querySelector('[data-section="今日"]');
      if(home&&!home.matches('[aria-current]'))home.click();
      window.scrollTo(0,0);
    }));
  }
  const sheet=app.querySelector('#space-menu');
  if(sheet){
    const more=app.querySelector('#nav-more');
    if(!shortcuts.includes(section))more.classList.add('selected');
    more.onclick=()=>sheet.showModal();
    sheet.querySelector('[data-close]').onclick=()=>sheet.close();
    sheet.addEventListener('click',event=>{if(event.target===sheet||event.target.closest('a'))sheet.close();});
  }
  app.querySelector('[data-logout]').onclick=async()=>{
    if(leaveGuard && !await leaveGuard.ask())return;
    try{await api('/api/logout',{});user=null;history.replaceState(null,'',location.pathname);loginPage();}
    catch(e){if(student)await bookNotice(e.message);else alert(e.message);}
  };
  const root=app.querySelector('#view');
  const ctx={api,escape,user,date,brand,groupHTML,reloadUser,desktopPet,refresh:()=>ticket===generation?render():Promise.resolve(),navigate:key=>{location.hash=key;}};
  ctx.setLeaveGuard=ask=>{if(ticket===generation && root.isConnected)setLeaveGuard(ask);};
  const layer=document.querySelector('#pet-layer');
  if(user.role==='student'&&petOwner!==user.id){
    clearPet();
    petOwner=user.id;
    const mount=document.createElement('div');layer.replaceChildren(mount);
    companion=createCompanion(mount);
    mountPet(mount,{...ctx,companion}).catch(()=>{if(mount.isConnected)clearPet();});
  }else if(user.role!=='student'){
    clearPet();
  }
  ctx.companion=companion;
  try{await pages[selected][1](root,ctx);}
  catch(e){
    if(ticket===generation&&user){
      root.innerHTML=`<section class="card"><h2>暂时无法打开这一页</h2><p>${escape(e.message)}</p><button>重新加载</button></section>`;
      root.querySelector('button').onclick=render;
    }
  }finally{
    if(ticket===generation){
      // Mark only the current page nodes. A form repaint is not a new page.
      if(student && switchingPage)root.querySelectorAll(':scope > :is(div,section):not(.student-module)')
        .forEach(page=>page.classList.add('zj-arrive'));
      companion?.refresh();
    }
  }
}
function showRoute(){
  window.scrollTo(0,0);
  render();
}
// Ordinary links can be stopped before the browser changes the URL or scrolls.
app.addEventListener('click',async event=>{
  const guard=leaveGuard;
  if(!guard || event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  const link=event.target.closest('a[href^="#"]');
  if(!link || link.target || link.hash===location.hash)return;
  event.preventDefault();
  if(!await guard.ask() || guard!==leaveGuard)return;
  history.pushState(null,'',link.hash);
  showRoute();
});
window.addEventListener('hashchange',async event=>{
  if(event.newURL!==location.href)return;
  const guard=leaveGuard;
  if(guard){
    if(location.href===guard.url)return;
    const leave=await guard.ask();
    if(guard!==leaveGuard || event.newURL!==location.href)return;
    if(!leave){
      // On Back/Forward, return to the original entry without replacing the
      // destination or remounting the editor with its in-memory photo.
      const old=guard.entry;
      if(old && old.index>=0 && old.index!==window.navigation.currentEntry.index){
        history.go(old.index-window.navigation.currentEntry.index);
      }else history.replaceState(history.state,'',guard.url);
      return;
    }
  }
  showRoute();
});
applyBg();  /* 应用已保存的预设背景（刷新后保留） */
try{await reloadUser();}
catch(e){app.textContent='无法连接照见服务，请确认启动窗口仍在运行后刷新。';}

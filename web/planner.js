import {notify,scatter} from './motion.js';

const route='/api/plan';
const progressLabel={planned:'待进行',done:'已完成',skipped:'已跳过'};
const artwork={start:'first-step',sort:'first-step',pause:'rest',notice:'move',wrap:'settle',connect:'settle'};

function historyText(state){
  if(!state.samples)return '近两周还没有已发布手记，先从通用的轻量行动试起。';
  if(state.samples<3)return `近两周有 ${state.samples} 篇手记。可参考的记录还少，今天先试试适合你的一项。`;
  return `参考近两周最近 ${state.samples} 篇手记里的需要、感受词和你标为有帮助的行动。`;
}

function describeChoices(ctx,items){
  return items.map(i=>`<li><time>${ctx.escape(i.time)}</time><span>${ctx.escape(i.title)}</span><small>${i.duration} 分钟</small></li>`).join('');
}

export async function mountAfterJournal(node,ctx,entry){
  const load=()=>ctx.api(route+'/minute',{entry});
  try{
    let [action,plan]=await Promise.all([load(),ctx.api(route)]);
    if(!node.isConnected)return;
    const esc=ctx.escape;
    let clock;
    function draw(){
      if(clock)clearInterval(clock);
      const items=plan.items.length?plan.items.filter(i=>i.status==='planned'):plan.suggested;
      node.innerHTML=`<section class="zp-after"><div class="zp-minute"><small>此刻 · 1 分钟</small><h3>${esc(action.title)}</h3><p>${esc(action.description)}</p><p class="zp-note">${esc(action.reason)}</p>
        <div class="zp-buttons">${action.done?'<strong>这一分钟已完成 ✓</strong>':action.started?'<output data-timer></output><button type="button" data-minute="done">记录完成</button><button type="button" data-minute="stop" class="zp-quiet">结束计时</button>':'<button class="zp-primary" type="button" data-minute="start">开始 1 分钟</button>'}</div></div>
        <div class="zp-day"><small>接下来 · 今日规划</small><h3>${plan.items.length?'今天已保存的安排':'今天可以这样安排'}</h3><p class="zp-note">${esc(historyText(plan))}</p>
        ${items.length?`<ul class="zp-preview">${describeChoices(ctx,items)}</ul>`:`<p>${plan.items.length?'今天已经没有待进行的安排。':'今天的建议时段已结束或排满，先把剩下的时间留给自己。'}</p>`}
        <a href="#plan">查看与调整今日规划 <span aria-hidden="true">↗</span></a></div><p class="zp-alert" role="status"></p></section>`;
      if(!action.done && action.started){
        const adjusted=(Date.now()/1000)-action.now;
        const tick=()=>{
          if(!node.isConnected){clearInterval(clock);return;}
          const left=Math.max(0,60-Math.floor(Date.now()/1000-adjusted-action.started));
          node.querySelector('[data-timer]').textContent=left?`还剩 ${left} 秒`:'一分钟到了';
          node.querySelector('[data-minute="done"]').disabled=!!left;
          if(left===0)clearInterval(clock);
        };
        clock=setInterval(tick,250);tick();
      }
      for(const button of node.querySelectorAll('[data-minute]'))button.onclick=async()=>{
        button.disabled=true;
        try{action=await ctx.api(route+'/minute/'+button.dataset.minute,{entry});if(node.isConnected)draw();}
        catch(error){if(node.isConnected)node.querySelector('[role=status]').textContent=error.message;button.disabled=false;}
      };
    }
    draw();
  }catch(error){if(node.isConnected)node.textContent='暂时无法读取行动建议：'+error.message;}
}

// Campus timestamps are local calendar strings. Use the planner's campus day
// even when the browser is in a different time zone.
async function campusSlots(state,ctx){
  if(!state.classes)return [];
  const {day}=state;
  try{
    const {events}=await ctx.api('/api/campus');
    return events.filter(e=>e.starts.slice(0,10)<=day && e.ends>day+'T00:00').map(e=>({
      ...e, campus:true, time:e.starts.slice(0,10)<day?'00:00':e.starts.slice(11,16)
    }));
  }catch{
    return null; // A calendar outage should not prevent editing the daily plan.
  }
}

export async function renderPlan(root,ctx){
  let state=await ctx.api(route);if(!root.isConnected)return;
  let campus=await campusSlots(state,ctx);if(!root.isConnected)return;
  const esc=ctx.escape;let message='',editing=null,busy=false;
  async function update(path,data,notice){
    if(busy)return;busy=true;
    let saved=false;
    const controls=root.querySelectorAll('button:enabled,.zp-move input:enabled');
    controls.forEach(control=>control.disabled=true);
    try{
      state=await ctx.api(route+'/'+path,data);message=notice;editing=null;
      saved=true;
      if(root.isConnected)campus=await campusSlots(state,ctx);
    }
    catch(error){message=error.message;}
    finally{
      controls.forEach(control=>control.disabled=false);
      busy=false;
    }
    if(!root.isConnected)return;
    if(path==='move'){
      // Preserve the attempted time and its editor when the server rejects a slot.
      if(!saved){
        const form=root.querySelector('.zp-move');
        form.querySelector('[role=alert]').textContent=message;
        const input=form.elements.time;
        input.setAttribute('aria-invalid','true');
        input.focus({preventScroll:true});
        form.scrollIntoView({block:'nearest'});
        return;
      }
      notify('已调整至 '+data.time);
    }
    draw();
    const row=data.id && root.querySelector(`[data-plan-item="${data.id}"]`);
    if(!row){
      root.querySelector('[data-generate]')?.focus({preventScroll:true});
      return;
    }
    // Keep keyboard navigation at the edited time even when the list reorders.
    const control=row.querySelector('.zp-move input,[data-change]:not([aria-expanded=true])') || row;
    control.focus({preventScroll:true});
    if(path==='move')control.scrollIntoView({block:'nearest'});
    if(saved && data.status==='done'){
      scatter(row,row.querySelector('.zp-time').offsetWidth,36);
    }
  }
  function slot(item){
    const id=item.id, editable=item.status==='planned', moving=editable&&editing===id;
    const art=artwork[item.kind];
    return `<article class="zp-slot" data-progress="${esc(item.status||'suggested')}" ${id?`data-plan-item="${id}" tabindex="-1"`:''}>
      <div class="zp-time"><time>${esc(item.time)}</time><span>${item.duration} 分钟</span></div>
      <div class="zp-task">
        <div class="zp-heading"><h3>${esc(item.title)}</h3>${item.status?`<small>${progressLabel[item.status]}</small>`:''}</div>
        <p>${esc(item.description)}</p>
        ${item.status?`<p class="zp-note">${esc(item.reason)}</p>`:''}
        ${item.conflict && editable?'<p class="zp-attn">课表已经变化，这项安排与校园事务重叠。</p>':''}
        ${item.past&&editable?'<p class="zp-note">这个时段已过。可以补记完成、调整或跳过。</p>':''}
        ${editable?`<div class="zp-buttons"><button data-done="${id}" class="zp-primary">已完成</button><button data-change="${id}" aria-expanded="${moving}">换时段</button><button data-skip="${id}" class="zp-quiet">跳过</button></div>`:''}
        ${moving?`<form class="zp-move" data-form="${id}">
          <label>新的开始时间<input type="time" name="time" required value="${esc(item.time)}" min="07:30" max="22:29" aria-describedby="zp-move-error"></label>
          <button>保存时间</button>
          <p id="zp-move-error" class="zp-alert" role="alert"></p>
        </form>`:''}
      </div>
      ${art?`<img class="zp-sketch" src="/media/${art}.webp" width="220" height="160" decoding="async" alt="">`:''}
    </article>`;
  }
  function campusSlot(event){
    const endTime=event.ends.slice(0,10)>state.day?event.ends.slice(5,16).replace('T',' '):event.ends.slice(11,16);
    const continued=event.starts.slice(0,10)<state.day;
    return `<article class="zp-slot" data-progress="campus">
      <div class="zp-time"><time>${esc(event.time)}</time><span>${esc(event.kind)}</span></div>
      <div class="zp-task">
        <div class="zp-heading"><h3>${esc(event.title)}</h3><small>校园日程</small></div>
        <p>${continued?'跨天 · ':''}${esc(endTime)} 结束${event.place?' · '+esc(event.place):''}</p>
      </div>
    </article>`;
  }
  function draw(){
    const saved=state.items.length>0;
    const slots=saved?state.items:state.suggested;
    const timeline=[...(campus||[]),...slots].sort((a,b)=>a.time.localeCompare(b.time));
    const campusSummary=campus===null?'校园日程暂时未加载，可打开课表重试。'
      :campus.length?`${campus.length} 项校园日程`:'暂无校园日程';
    const [,month,day]=state.day.split('-');
    root.innerHTML=`<div class="zp-page"><div class="zp-board">
      <header class="zp-intro">
        <time class="zp-calendar" datetime="${esc(state.day)}" aria-label="${esc(state.day)} 校园时间"><span>${Number(month)} 月</span><b>${esc(day)}</b></time>
        <div class="zp-heading"><h2>今日安排</h2>
          ${slots.length?`<span>${saved?'行动 '+state.items.filter(i=>i.status==='done').length+' / '+state.items.length+' 已完成':'行动待采纳'}</span>`:''}
        </div>
        <p>${esc(historyText(state))}</p>
      </header>
      <div class="zp-window"><p class="zp-note">行动时段 ${esc(state.window)} · ${campusSummary}</p><a href="#campus">管理课表 <span aria-hidden="true">↗</span></a></div>
      ${timeline.map(item=>item.campus?campusSlot(item):slot(item)).join('')}
      ${slots.length?'':'<p class="zp-none">今天剩余的时段已排满或结束，暂时没有合适的行动空档。</p>'}
      <div class="zp-footer">${saved||state.suggested.length?`<button class="zp-primary" data-generate>${saved?'按最新记录重新安排待办':'采用今日规划'}</button>`:''}
      ${saved?'<small>已完成、跳过和手动改时的安排会保留。</small>':''}</div><p role="status" class="zp-alert">${esc(message)}</p></div></div>`;
    const btn=root.querySelector('[data-generate]');if(btn)btn.onclick=()=>update('generate',{},'今日规划已保存。');
    root.querySelectorAll('[data-change]').forEach(b=>b.onclick=()=>{
      const id=Number(b.dataset.change);
      message='';
      editing=editing===id?null:id;
      draw();
      const control=root.querySelector(editing?'.zp-move input':`[data-change="${id}"]`);
      control?.focus({preventScroll:true});
      (control?.form || control)?.scrollIntoView({block:'nearest'});
    });
    for(const [attr,status] of [['done','done'],['skip','skipped']])root.querySelectorAll('[data-'+attr+']').forEach(b=>b.onclick=()=>update('status',{id:Number(b.dataset[attr]),status},'已更新。'));
    const form=root.querySelector('.zp-move');
    if(form){
      const input=form.elements.time;
      input.oninput=()=>{
        input.removeAttribute('aria-invalid');
        form.querySelector('[role=alert]').textContent='';
      };
      form.onsubmit=e=>{
        e.preventDefault();
        update('move',{id:Number(form.dataset.form),time:input.value},'');
      };
    }
  }
  draw();
}

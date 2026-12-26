const statusNames={new:'待回应',following:'跟进中',done:'已完成'};
const day=value=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const style=`<style>
.support-space{display:grid;gap:18px;color:#203e35}.support-space h1,.support-space h2,.support-space h3,.support-space p{margin:0}.support-space h1{font-size:clamp(26px,4vw,40px);letter-spacing:-.05em}.support-space h2{font-size:21px}.support-space .s-hero,.support-space .s-box{border:1px solid #d8e3d9;border-radius:20px;padding:clamp(16px,3vw,28px);background:#fffefa}.support-space .s-hero{background:#e8f0e6;display:grid;gap:9px}.support-space .s-box,.support-space form,.support-space .s-list{display:grid;gap:14px}.support-space .s-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}.support-space label{display:grid;gap:7px;font-size:14px;font-weight:600}.support-space small,.support-space .s-help{color:#54695e;font-size:14px;line-height:1.65}.support-space select,.support-space textarea{font:inherit;color:inherit;background:#fff;border:1px solid #cbd9cc;border-radius:10px;padding:10px;width:100%;box-sizing:border-box}.support-space textarea{resize:vertical;min-height:85px}.support-space button{font:inherit;font-size:14px;cursor:pointer;border:1px solid #bfd1c1;background:white;color:#28483a;padding:9px 16px;border-radius:999px}.support-space button:disabled{opacity:.5;cursor:wait}.support-space button.s-main{color:white;background:#315c49;border-color:#315c49}.support-space .s-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.support-space .s-card{border:1px solid #dbe4db;border-radius:13px;padding:14px;display:grid;gap:9px}.support-space .s-badge{background:#e6eee3;color:#385442;padding:3px 9px;border-radius:20px;font-size:12px}.support-space .s-copy{white-space:pre-wrap;overflow-wrap:anywhere}.support-space .s-error{color:#922d26}.support-space .s-stat{font-size:26px;font-weight:650}.support-space .s-row.end{justify-content:flex-end}.support-space [hidden]{display:none!important}
</style>`;
function mount(root){root.innerHTML=`${style}<div class="support-space"><p role="status">正在读取…</p></div>`;return root.querySelector('.support-space');}
function action(view,button,op){return async()=>{button.disabled=true;const error=view.querySelector('[data-error]');if(error)error.textContent='';try{await op();}catch(e){if(error)error.textContent=e.message;}finally{button.disabled=false;}};}
const errorLine='<p class="s-error" role="alert" data-error></p>';
// Other tabs can change permissions. Drop private details before the tab is
// hidden, and recheck on return without polling an idle inbox.
function watchVisibility(view,onReturn,onHide=()=>{}){
  function change(){
    if(!view.isConnected)return;
    if(document.hidden)onHide();else onReturn();
  }
  document.addEventListener('visibilitychange',change);
  const observer=new MutationObserver(()=>{
    if(view.isConnected)return;
    observer.disconnect();
    document.removeEventListener('visibilitychange',change);
    onHide();
  });
  observer.observe(document.querySelector('#app'),{childList:true,subtree:true});
}
export async function renderSharing(root,ctx){
  const view=mount(root),esc=ctx.escape;const state=await ctx.api('/api/sharing');if(!view.isConnected)return;
  view.innerHTML=`<header class="s-hero"><p>选择一位校内负责人，把希望得到的帮助写给对方。</p></header>${errorLine}<section class="s-box"><h2>写一条支持请求</h2>${state.recipients.length?`<form><div class="s-grid"><label>接收人<select name="recipient">${state.recipients.map(r=>`<option value="${Number(r.id)}">${esc(r.name)}</option>`).join('')}</select></label><label>主题<select name="topic">${state.topics.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><label>共享期限<select name="days"><option value="1">1 天</option><option value="3" selected>3 天</option><option value="7">7 天</option></select></label></div><label>给对方的摘要<textarea name="summary" required maxlength="400" placeholder="例如：我想约个时间，一起梳理下周的考试安排。"></textarea></label><div class="s-row"><button class="s-main" type="submit">预览共享内容</button></div></form><div data-preview hidden></div>`:'<p>本班还没有配置负责人，暂时无法发送请求。</p>'}</section><section class="s-box"><h2>我的共享记录</h2><div class="s-list"></div></section>`;
  const form=view.querySelector('form');if(form){form.onsubmit=e=>{e.preventDefault();const fd=new FormData(form);const draft={topic:fd.get('topic'),summary:fd.get('summary').trim(),days:Number(fd.get('days')),recipient:Number(fd.get('recipient'))};if(!draft.summary){view.querySelector('[data-error]').textContent='请先写一点希望分享的内容。';return;}const preview=view.querySelector('[data-preview]');form.hidden=true;preview.hidden=false;
    preview.innerHTML=`<div class="s-card"><h3>发送前确认</h3><p>将向 <b>${esc(state.recipients.find(r=>r.id===draft.recipient).name)}</b> 共享你的姓名、主题和以下摘要，期限 ${draft.days} 天。</p><strong>${esc(draft.topic)}</strong><p class="s-copy">${esc(draft.summary)}</p><small>桌宠对话、经期记录和课表不会随请求发送。你可以随时撤回访问权限。</small><div class="s-row"><button data-edit>返回修改</button><button class="s-main" data-send>确认发送</button></div></div>`;
    preview.querySelector('[data-edit]').onclick=()=>{preview.hidden=true;form.hidden=false;};const send=preview.querySelector('[data-send]');send.onclick=action(view,send,async()=>{await ctx.api('/api/sharing/create',draft);await ctx.refresh();});};}
  const list=view.querySelector('.s-list');
  let revision=0;
  function showShares(shares){
    state.shares=shares;
    list.innerHTML=shares.map(s=>`<article class="s-card"><div class="s-row"><strong>${esc(s.topic)}</strong><span class="s-badge">${s.revoked?'已撤回':s.active?statusNames[s.status]:'已到期'}</span></div><p class="s-copy">${esc(s.summary)}</p><small>${esc(s.recipient_name)} · ${day(s.expires)} 到期${s.last_view?` · 最近查看 ${day(s.last_view)}`:''}</small>${s.active?`<div><button data-revoke="${esc(s.id)}">撤回共享</button></div>`:''}</article>`).join('')||'<p class="s-help">还没有发出过支持请求。</p>';
    for(const btn of list.querySelectorAll('[data-revoke]'))btn.onclick=action(view,btn,async()=>{
      const id=btn.dataset.revoke;
      await ctx.api('/api/sharing/revoke',{id});
      revision++;
      showShares(state.shares.map(s=>s.id===id?{...s,active:false,revoked:true}:s));
    });
  }
  showShares(state.shares);
  // A status change must not discard a draft or an unsent preview.
  watchVisibility(view,async()=>{
    const request=++revision;
    try{
      const fresh=await ctx.api('/api/sharing');
      if(request===revision&&view.isConnected&&!document.hidden)showShares(fresh.shares);
    }catch(err){
      if(request===revision&&view.isConnected)view.querySelector('[data-error]').textContent=err.message;
    }
  });

}
export async function renderManager(root,ctx){
  const view=mount(root),esc=ctx.escape;const state=await ctx.api('/api/manage');if(!view.isConnected)return;
  const items=state.inbox,group=state.group;
  const metrics=group.suppressed
    ? `<p class="s-help">该班级未达到 ${group.minimum} 人的匿名展示门槛，群体指标已隐藏。</p>`
    : `<div class="s-grid">
        <div class="s-enrolled"><small>班级学生</small><strong class="s-stat">${group.members}</strong></div>
        ${(group.activity||[]).map(w=>`<div class="s-metric">
          <small>${esc(w.label)}</small>
          <strong class="s-stat">${w.count===null?'—':w.count}</strong>
          ${w.count===null?'<small>样本不足</small>':`<span class="s-bar" aria-hidden="true"><i style="--share:${w.count/group.members}"></i></span>`}
        </div>`).join('')}
      </div>`;
  view.innerHTML=`
    <header class="s-hero">
      <h1>学生支持工作台</h1><p>${esc(state.cohort)} · 负责人视图</p>
      <a class="roster-link" href="#roster">邀请学生与查看授权曲线 <span aria-hidden="true">→</span></a>
    </header>${errorLine}
    <section class="s-box"><h2>班级概览</h2>${metrics}</section>
    <section class="s-box">
      <h2>收到的支持请求 <span class="staff-count">${items.length}</span></h2>
      <p class="s-help">仅显示学生发给你的有效请求。查看授权摘要会留下访问记录。</p>
      <div class="s-list">${items.map((s,i)=>`
        <article class="s-card" data-card="${esc(s.id)}">
          <div class="s-row">
            <strong>支持请求 ${i+1}</strong>
            <span class="s-badge" data-status="${esc(s.status)}">${statusNames[s.status]}</span>
          </div>
          <small>${day(s.created)} 提交 · ${day(s.expires)} 到期</small>
          <div><button data-open="${esc(s.id)}" aria-expanded="false">查看授权摘要</button></div>
          <div data-detail></div>
        </article>`).join('')||'<p>当前没有有效的支持请求。</p>'}
      </div>
    </section>`;
  let guard,revision=0;
  function setExpanded(trigger,expanded){
    trigger.setAttribute('aria-expanded',String(expanded));
    trigger.textContent=expanded?'收起授权摘要':'查看授权摘要';
  }
  function closeDetail(){
    revision++;
    clearTimeout(guard);
    const trigger=view.querySelector('[data-open][aria-expanded=true]');
    if(!trigger)return;
    const slot=trigger.closest('article').querySelector('[data-detail]');
    setExpanded(trigger,false);
    if(!document.hidden&&slot.contains(document.activeElement))trigger.focus({preventScroll:true});
    slot.replaceChildren();
  }
  watchVisibility(view,ctx.refresh,closeDetail);
  for(const btn of view.querySelectorAll('[data-open]'))btn.onclick=action(view,btn,async()=>{
    const expanded=btn.getAttribute('aria-expanded')==='true';
    closeDetail();
    if(expanded||document.hidden)return;
    const request=revision,id=btn.dataset.open;
    const current=()=>view.isConnected&&!document.hidden&&revision===request;
    const detail=await ctx.api('/api/manage/detail',{id});
    if(!current())return;
    const slot=btn.closest('article').querySelector('[data-detail]');
    slot.innerHTML=`<div class="s-card"><h3>${esc(detail.student_name)} · ${esc(detail.topic)}</h3><p class="s-copy">${esc(detail.summary)}</p><label>处理状态<select>${Object.entries(statusNames).map(([v,n])=>`<option value="${v}" ${detail.status===v?'selected':''}>${n}</option>`).join('')}</select></label><div class="s-row"><button data-close>收起</button><button class="s-main" data-update>保存状态</button></div></div>`;
    setExpanded(btn,true);
    slot.querySelector('select').focus({preventScroll:true});
    slot.scrollIntoView({block:'nearest'});
    slot.querySelector('[data-close]').onclick=closeDetail;
    const update=slot.querySelector('[data-update]');
    update.onclick=action(view,update,async()=>{
      try{await ctx.api('/api/manage/status',{id,status:slot.querySelector('select').value});}
      finally{if(current())closeDetail();}
      if(view.isConnected&&!document.hidden)await ctx.refresh();
    });
    // Check only the anonymous inbox. Reopening the detail would log a new view.
    const expires=Date.parse(detail.expires);
    async function checkAccess(){
      if(!current())return;
      if(Date.now()>=expires){closeDetail();await ctx.refresh();return;}
      try{
        const fresh=await ctx.api('/api/manage');
        if(!current())return;
        if(!fresh.inbox.some(x=>x.id===id)){closeDetail();await ctx.refresh();return;}
        schedule();
      }catch{if(current())closeDetail();}
    }
    function schedule(){
      guard=setTimeout(checkAccess,Math.min(5000,Math.max(0,expires-Date.now())));
    }
    schedule();
  });
}

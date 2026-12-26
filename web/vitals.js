/* 照见 · 手表数据可视化 + 心理健康关联页（需求1）
 * 读取学生观测记录（observations），绘制近期趋势图，
 * 并展示与四维状态（能量/紧绷/恢复/心情）的关联说明。
 */
const vitalsCss = `
.vitals-page { max-width: 1100px; margin: 0 auto; }
.vitals-page h1 { font-size: clamp(1.8rem, 3.8vw, 2.6rem); margin: 0 0 8px; letter-spacing: -.035em; }
.vitals-page .vitals-sub { margin: 0 0 24px; color: #526d64; }
.vitals-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 16px; }
.vitals-card { padding: 22px; }
.vitals-card h2 { margin: 0 0 12px; font: 700 1.15rem/1.4 'Songti SC','Noto Serif SC','STSong',SimSun,serif; }
.vitals-chart { width: 100%; height: 160px; overflow: visible; margin-bottom: 10px; }
.vitals-chart text { font-size: 9px; fill: #4a6c60; }
.vitals-mean { font-size: .88rem; color: #285547; margin: 6px 0; }
.vitals-range { font-size: .78rem; color: #5b756b; margin: 0 0 10px; }
.vitals-empty { grid-column: 1/-1; padding: 36px 0; text-align: center; color: #5b756b; }
@media (max-width: 760px) { .vitals-card { padding: 16px; } }`;

const KINDS = {
  '睡眠（小时）': { label: '睡眠', unit: '小时', color: '#2e7d6b', low: 0, high: 12, avg: 7.2, range: '6.5–8.0 小时为健康范围', link: '睡眠不足会导致能量降低、紧绷度上升，恢复能力下降。' },
  '步数（步）':   { label: '步数', unit: '步',  color: '#3f8e7b', low: 0, high: 20000, avg: 6500, range: '4,000–8,000 步为日常活动范围', link: '日步数偏低常与心情低落相关，适度的日常活动有助于维持能量水平。' },
  '心率（次/分）':   { label: '心率', unit: '次/分', color: '#c46b4f', low: 45, high: 200, avg: 72, range: '60–100 次/分为静息正常范围', link: '心率持续偏高可能与压力、焦虑或睡眠不足有关。静息心率越低通常代表恢复越好。' },
  'HRV（毫秒）':   { label: 'HRV', unit: '毫秒', color: '#5c7da0', low: 10, high: 200, avg: 45, range: '30–65 毫秒为常见范围', link: 'HRV 偏低时身体紧绷度较高、恢复不足；HRV 升高表示身体处于放松恢复状态。' },
};

// The overview arrives in insertion order. Imported samples may be older.
function buildChart(pts,meta,index){
  const values=pts.map(p=>Number(p.value));
  const mean=values.reduce((a,b)=>a+b,0)/values.length;
  const min=Math.min(...values), max=Math.max(...values);
  const y=v=>max===min ? 58 : 100-(v-min)/(max-min)*84;
  const x=i=>pts.length===1 ? 165 : 12+i/(pts.length-1)*306;
  const dates=pts.map(p=>new Date(p.at*1000));
  const day=d=>(d.getMonth()+1)+'/'+d.getDate();
  const readings=dates.map((d,i)=>({
    date:day(d)+' '+d.toTimeString().slice(0,5),
    value:values[i].toLocaleString('zh-CN')+' '+meta.unit,
  }));
  const vertices=values.map((v,i)=>`${x(i)},${y(v)}`).join(' ');
  const fillId='vitals-fill-'+index;
  const html=`<section class="card vitals-card" style="--trace:${meta.color}">
    <div class="vitals-heading"><h2>${meta.label}</h2><div class="vitals-reading"><span></span> <b></b></div></div>
    <svg class="vitals-chart" viewBox="0 0 330 116" aria-label="${meta.label}记录" ${pts.length>1?`role="slider" tabindex="0" aria-valuemin="1" aria-valuemax="${pts.length}"`:'role="img"'}>
      <defs><linearGradient id="${fillId}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <line x1="10" x2="320" y1="${y(mean)}" y2="${y(mean)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".66"/>
      <g class="vitals-track">
        ${pts.length>1?`<polygon points="12,115 ${vertices} 318,115" fill="url(#${fillId})"/>
        <polyline points="${vertices}" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round"/>`:''}
        ${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3.25" fill="currentColor"/>`).join('')}
        <g class="vitals-point"><path d="M0 4 V116" stroke="currentColor" stroke-dasharray="2 3"/><circle r="5.25" fill="var(--leaf)" stroke="currentColor" stroke-width="3"/></g>
      </g>
    </svg>
    <div class="vitals-axis" aria-hidden="true"><span>${day(dates[0])}</span><span>${pts.length} 条记录</span>${pts.length>1?`<span>${day(dates.at(-1))}</span>`:''}</div>
    <p class="vitals-mean">近期均值 <strong>${mean.toFixed(1)} ${meta.unit}</strong></p>
    <p class="vitals-range">参考范围 · ${meta.range}</p>
    <details><summary>与心理状态的关联</summary><p>${meta.link}</p></details>
  </section>`;
  function bind(card){
    const svg=card.querySelector('svg'), marker=svg.querySelector('.vitals-point');
    const date=card.querySelector('.vitals-reading span'), value=card.querySelector('.vitals-reading b');
    let active=-1;
    function select(i){
      if(active===i)return;
      active=i;
      const r=readings[i];
      date.textContent=r.date;
      value.textContent=r.value;
      marker.setAttribute('transform',`translate(${x(i)} ${y(values[i])})`);
      if(pts.length===1)return;
      svg.setAttribute('aria-valuenow',i+1);
      svg.setAttribute('aria-valuetext',r.date+'，'+r.value);
    }
    select(pts.length-1);
    if(pts.length===1)return;
    svg.onkeydown=e=>{
      const target={ArrowLeft:active-1,ArrowDown:active-1,ArrowUp:active+1,ArrowRight:active+1,Home:0,End:pts.length-1}[e.key];
      if(typeof target!=='number')return;
      e.preventDefault();
      select(Math.max(0,Math.min(pts.length-1,target)));
    };
    svg.onpointerdown=svg.onpointermove=e=>{
      const rect=svg.getBoundingClientRect();
      const fraction=((e.clientX-rect.left)/rect.width*330-12)/306;
      select(Math.round(Math.max(0,Math.min(1,fraction))*(pts.length-1)));
    };
  }
  return {html,bind};
}

export async function renderVitals(root, ctx) {
  if (!document.querySelector('style[data-vitals-style]')) {
    const style = document.createElement('style');
    style.textContent = vitalsCss;
    style.dataset.vitalsStyle = '';
    document.head.append(style);
  }
  root.innerHTML = '<div class="vitals-page"><div class="data-loading"><span class="spinner" aria-hidden="true"></span><p>正在读取健康数据…</p></div></div>';

  let school;
  try {
    school = await ctx.api('/api/student/overview');
  } catch (e) {
    root.innerHTML = `<section class="card" style="max-width:720px;margin:0 auto"><h2>无法读取健康数据</h2><p>${ctx.escape(e.message)}</p></section>`;
    return;
  }
  if (!root.isConnected) return;

  const observations = school.observations || [];
  const grouped = {};
  for (const o of observations) { (grouped[o.kind] = grouped[o.kind] || []).push(o); }

  const charts=[];
  for (const [kind, meta] of Object.entries(KINDS)) {
    const pts = (grouped[kind] || []).sort((a,b)=>a.at-b.at).slice(-14);
    if (!pts.length) continue;
    charts.push(buildChart(pts,meta,charts.length));
  }

  let cards=charts.map(chart=>chart.html).join('');
  if (!cards) {
    cards = `<div class="vitals-empty"><p>还没有穿戴数据记录。</p><p style="font-size:.88rem">到「个人资料」的<a href="#data">设备与数据</a>导入 CSV，或从首页目录的「个人线索」手动记录。</p></div>`;
  }

  root.innerHTML = `<div class="vitals-page">
    ${charts.length?'<p class="vitals-sub">虚线是近期均值。轻触折线或按左右方向键，查看每次记录。</p>':''}
    <div class="vitals-grid">${cards}</div>
  </div>`;
  root.querySelectorAll('.vitals-card').forEach((card,index)=>charts[index].bind(card));
}

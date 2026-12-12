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

  let cards = '';
  for (const [kind, meta] of Object.entries(KINDS)) {
    const pts = (grouped[kind] || []).slice(-14);
    if (!pts.length) continue;
    const values = pts.map(p => p.value);
    const avg = values.reduce((a,b)=>a+b,0) / values.length;
    const times = pts.map(p => {
      const d = new Date(p.at * 1000);
      return `${d.getDate()}/${d.getMonth()+1}`;
    });
    const minV = Math.max(0, Math.min(...values) - 1);
    const maxV = Math.max(...values) + 1;
    const range = maxV - minV || 1;
    const xScale = (i) => 40 + (i / Math.max(1, pts.length - 1)) * 230;
    const yScale = (v) => 30 + (1 - (v - minV) / range) * 110;
    const poly = pts.map((p,i) => `${xScale(i)},${yScale(p.value)}`).join(' ');
    const points = pts.map((p,i) => `<circle cx="${xScale(i)}" cy="${yScale(p.value)}" r="3.5" fill="${meta.color}"><title>${times[i]} · ${p.value} ${meta.unit}</title></circle>`).join('');
    const avgY = yScale(avg);
    const avgLine = `<line x1="37" y1="${avgY}" x2="278" y2="${avgY}" stroke="${meta.color}" stroke-dasharray="4,3" stroke-width="1.2"/>`;
    cards += `<section class="card vitals-card">
      <h2>${meta.label}</h2>
      <svg class="vitals-chart" viewBox="0 0 286 155" aria-label="近期${meta.label}趋势" role="img">
        <polyline points="${poly}" fill="none" stroke="${meta.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${points}
        ${avgLine}
      </svg>
      <p class="vitals-mean">近期均值 <strong>${avg.toFixed(1)} ${meta.unit}</strong></p>
      <p class="vitals-range">预测健康范围：${meta.range}</p>
      <details><summary>与心理状态的关联</summary><p style="font-size:.85rem;color:#48665b;line-height:1.7">${meta.link}</p></details>
    </section>`;
  }

  if (!cards) {
    cards = `<div class="vitals-empty"><p>还没有穿戴数据记录。</p><p style="font-size:.88rem">到「个人资料」的<a href="#data">设备与数据</a>导入 CSV，或从首页目录的「个人线索」手动记录。</p></div>`;
  }

  root.innerHTML = `<div class="vitals-page">
    <p class="vitals-sub">你的手表数据展示近期变化，并标注与身体和心理状态的关联。</p>
    <div class="vitals-grid">${cards}</div>
  </div>`;
}

import {mountInputs} from './inputs.js';

const css = `
.data-page { max-width: 1060px; margin: 0 auto; }
.data-page h1 { font-size: clamp(1.8rem, 3.8vw, 2.6rem); margin: 0 0 18px; letter-spacing: -.035em; }

/* 全局 loading */
.data-loading { display: grid; place-items: center; gap: 14px; min-height: 240px; }
.data-loading p { margin: 0; color: #526d64; font-size: .95rem; }
.data-loading .spinner { width: 32px; height: 32px; border: 3px solid #b5cfc7; border-top-color: #19554b; border-radius: 50%; animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 设备登记引导 */
.data-guide { padding: 10px 14px; background: #eaf4ed; border-radius: 12px; font-size: .88rem; color: #34574c; line-height: 1.65; margin-bottom: 14px; }

/* 双栏数据页面 */
.data-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.data-card { padding: 22px; }

/* 预览与校验共用区域 */
.data-page #result:not(:empty) { margin-top: 14px; overflow-wrap: anywhere; }
.data-page #deviceform pre { white-space: pre-wrap; overflow-wrap: anywhere; }
.data-page #deviceform input[type=file] { max-width: 100%; }
.data-validation { padding: 14px 16px; border: 1px solid #e6c27c; border-radius: 14px; background: #fff9ea; color: #6c4525; font-size: .88rem; line-height: 1.7; }
.data-validation h3 { margin: 0 0 6px; font-size: .98rem; color: #864c1d; }
.data-preview { padding: 14px 16px; border: 1px solid #bcd6c7; border-radius: 14px; background: #f0f8f1; }

/* 错误提示条 */
.data-error { margin: 10px 0 0; color: #9a4129; font-size: .88rem; }
.data-error:empty { display: none; }

@media (max-width: 760px) {
  .data-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .data-card { padding: 16px; }
}`;

/* CSV 前端校验辅助函数：把后端之前笼统的“第 N 行无效”细分为四类报错。 */

const METRICS = {
  steps:       {label:'步数',   unit:'步',     min:0,     max:100000},
  heart_rate:  {label:'心率',   unit:'次/分',  min:20,    max:300},
  sleep_hours: {label:'睡眠',   unit:'小时',   min:0,     max:24},
  hrv_ms:      {label:'HRV',    unit:'毫秒',   min:0,     max:1000},
};

function parseCSVContent(content) {
  /* 返回 { header, rows }, rows 中每项 { n, columns, time, metric, value }
     n 为出现在源文件中的行号（第一行数据 = 2）。
     若表头不符合 [time,metric,value] 则抛 InvalidHeader。 */
  const lines = content.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  if (!content.trim()) throw new Error('CSV 为空或无法解析。');
  const header = lines[0].split(',');
  if (header.length !== 3 || header.join('|') !== 'time|metric|value') {
    throw new Error('表头应为 time,metric,value');
  }
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const parts = lines[i].split(',');
    rows.push({n:i+1, columns:parts.length, time:parts[0], metric:parts[1], value:parts[2]});
  }
  return { header, rows };
}

function validateRow(row) {
  /* 返回一行错误数组，若无错误则空数组。
     优先级：时间 → 指标 → 数值 → 未来时间。 */
  const errors = [];

  if (row.columns !== 3) return ['每行应有时间、指标、数值三列'];
  // Validate the calendar date before applying the offset. UTC can be a different day.
  const date = row.time.slice(0,10);
  const time = Date.parse(row.time);
  if (!/T.+(?:Z|[+-]\d{2}:?\d{2})$/.test(row.time))
    return ['请填写带时区的时间，例如 2026-01-09T08:10:00+08:00'];
  if (!/T(?:[01]\d|2[0-3]):/.test(row.time) || !Number.isFinite(time) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0,10) !== date)
    return ['日期或时间不存在，请核对年月日和时分秒'];

  /* 指标校验 */
  const meta = Object.hasOwn(METRICS,row.metric) ? METRICS[row.metric] : null;
  if (!meta) {
    errors.push(`不支持的指标 ${row.metric}，可用：${Object.keys(METRICS).join(' / ')}`);
    return errors;
  }

  /* 数值校验 */
  const val = Number(row.value);
  if (!row.value.trim() || !Number.isFinite(val)) {
    errors.push('数值格式不正确，应为数字');
  } else if (val < meta.min || val > meta.max) {
    errors.push(`数值超出范围，${meta.label}（${row.metric}）应为 ${meta.min}–${meta.max} ${meta.unit}`);
  }

  /* 未来时间 */
  if (time > Date.now()) errors.push('不能导入未来的时间');

  return errors;
}

export async function renderData(root,ctx){
  if (!document.querySelector('style[data-data-style]')) {
    const style = document.createElement('style');
    style.textContent = css;
    style.dataset.dataStyle = '';
    document.head.append(style);
  }
  /* 全局 loading  */
  root.innerHTML = `<div class="data-page"><div class="data-loading"><span class="spinner" aria-label="正在加载" aria-hidden="true"></span><p>正在读取设备数据…</p></div></div>`;

  let device;
  try {
    device = await ctx.api('/api/data/device');
  } catch(e) {
    root.innerHTML = `<div class="data-page"><section class="card"><h2>暂时无法读取设备数据</h2><p>${ctx.escape(e.message)}</p><button id="retry">重新加载</button></section></div>`;
    const retry = root.querySelector('#retry');
    if(retry) retry.onclick = () => renderData(root,ctx);
    return;
  }

  const hasDevice = !!device.device;

  root.innerHTML = `
    <div class="data-page">
      <div class="data-grid">
        <section class="card data-card">
          <h2>穿戴数据</h2>
          <p>导入健康应用导出的 CSV。数据进入学生端的观测记录，标注原设备和采集时间。</p>
          <div id="deviceform"></div>
          <div id="result" role="status" aria-live="polite"></div>
          <p class="data-error" role="alert" data-file-error></p>
        </section>
        <section class="card data-card">
          <h2>我的数据副本</h2>
          <p>导出自己的自评、行动、成长卡、校园事务、健康记录和共享事项。文件可能含私人信息，请自行保管。</p>
          <button id="export">下载 JSON</button>
          <hr>
          <details><summary>清空我的记录</summary>
            <p>删除本账号的上述记录和授权，撤销全部登录会话。账号仍可重新登录。</p>
            <label>输入「清空我的数据」<input id="confirm-text" autocomplete="off"></label>
            <button id="clear">确认清空</button>
          </details>
        </section>
      </div>
      <p class="data-error" role="alert" data-error></p>
    </div>`;

  const find   = s=>root.querySelector(s);
  const error  = t=>{ const el = find('[data-error]'); if(el) el.textContent = t; };
  const result = (html)=>{ const el = find('#result'); if(el) el.innerHTML = html; };
  const btnLoading = (button, label = '处理中…') => {
    button.disabled = true;
    const oldText = button.textContent;
    button.setAttribute('data-old-text', oldText);
    button.textContent = label;
  };
  const btnRestore = button => {
    button.disabled = false;
    const old = button.getAttribute('data-old-text');
    if (old !== null) { button.textContent = old; button.removeAttribute('data-old-text'); }
  };

  /* 设备登记区 */
  if (!hasDevice) {
    const form = find('#deviceform');
    form.innerHTML = `
      <p class="data-guide">使用穿戴数据前，需要先登记一台设备（理论上一人一设备）。<br>登记后即可导入 CSV 表格。最多 180 KB，字段为 <code>time,metric,value</code>。</p>
      <label>设备名称 <input id="device-name" maxlength="40" placeholder="例如：我的运动手表"></label>
      <button id="bind">登记设备</button>
    `;
    const bind = find('#bind');
    bind.onclick = async () => {
      error('');
      btnLoading(bind, '正在登记…');
      try {
        await ctx.api('/api/data/bind', {device: find('#device-name').value});
        await ctx.refresh();
      } catch(e) {
        error(e.message);
        btnRestore(bind);
      }
    };
  } else {
    const form = find('#deviceform');
    form.innerHTML = `
      <p>当前设备 · <b>${ctx.escape(device.device)}</b></p>
      <details>
        <summary>查看 CSV 格式</summary>
        <pre>time,metric,value\n2026-01-09T08:10:00+08:00,steps,450</pre>
        <p>指标支持 steps、heart_rate、sleep_hours、hrv_ms。时间须含时区。</p>
      </details>
      <label>选择 CSV 文件 <input type="file" accept=".csv,text/csv" id="csv"></label>
      <button id="preview">预览文件</button>
      <button id="unbind">解除设备登记</button>
    `;
    let staged = '';
    const csv = find('#csv');
    const error = message => { find('[data-file-error]').textContent = message; };
    csv.onchange = () => {
      staged = '';
      result('');
      error('');
    };

    /* 预览与前端细校验 */
    const previewBtn = find('#preview');
    previewBtn.onclick = async () => {
      staged = '';
      result('');
      error('');
      const file = csv.files[0];
      if (!file || file.size > 180000) {
        error('请选择 180 KB 以内的 CSV 文件');
        return;
      }
      btnLoading(previewBtn, '正在解析…');
      let content;
      try {
        content = await file.text();
        if (csv.files[0] !== file) {
          btnRestore(previewBtn);
          return;
        }
      } catch {
        if (csv.files[0] === file) error('无法读取文件内容');
        btnRestore(previewBtn);
        return;
      }

      /* 表头校验 */
      let parsed;
      try {
        parsed = parseCSVContent(content);
      } catch(e) {
        error(e.message);
        btnRestore(previewBtn);
        return;
      }

      /* 逐行校验 */
      const rowErrors = [];
      for (const row of parsed.rows) {
        const errs = validateRow(row);
        if (errs.length) rowErrors.push({ n: row.n, errors: errs });
      }

      if (rowErrors.length) {
        const lines = rowErrors.slice(0, 12).map(r =>
          `第 ${r.n} 行：${ctx.escape(r.errors.join('；'))}`
        ).join('<br>');
        const more = rowErrors.length > 12 ? `<br>（共 ${rowErrors.length} 行有误，已显示前 12 行）` : '';
        result(`<div class="data-validation"><h3>发现问题</h3><p>${lines}${more}</p><p>修正后重新选择文件即可。</p></div>`);
        btnRestore(previewBtn);
        return;
      }

      /* 前端校验通过，交给后端预览 */
      try {
        const backendResult = await ctx.api('/api/data/preview', {content});
        if (csv.files[0] !== file) return;
        staged = content;
        result(`<div class="data-preview"><h3>预览结果</h3><p>共 ${backendResult.count} 条${backendResult.sample?.length ? '，示例：' + backendResult.sample.map(s=>`${ctx.escape(s.kind)} ${s.value}`).join('、') : ''}</p><button id="save" class="primary">授权导入这些观测</button></div>`);
        const save = find('#save');
        if (save) save.onclick = async () => {
          error('');
          btnLoading(save, '正在导入…');
          csv.disabled = previewBtn.disabled = true;
          try {
            const done = await ctx.api('/api/data/import', {content: staged, device: device.device});
            result(`<p>导入完成：新增 <strong>${done.saved}</strong> 条${done.duplicates ? '，已跳过 ' + done.duplicates + ' 条重复记录' : ''}。</p>`);
            staged = '';
          } catch(e) {
            error(e.message);
            btnRestore(save);
          } finally {
            csv.disabled = previewBtn.disabled = false;
          }
        };
      } catch(e) {
        if (csv.files[0] === file) error(e.message);
      } finally {
        btnRestore(previewBtn);
      }
    };

    /* 解除设备登记 */
    const unbind = find('#unbind');
    unbind.onclick = async () => {
      error('');
      btnLoading(unbind, '正在解除…');
      try {
        await ctx.api('/api/data/unbind', {});
        await ctx.refresh();
      } catch(e) {
        error(e.message);
        btnRestore(unbind);
      }
    };
  }

  /* 导出 */
  const exportBtn = find('#export');
  if (exportBtn) exportBtn.onclick = async () => {
    error('');
    btnLoading(exportBtn, '正在导出…');
    try {
      const result = await ctx.api('/api/data/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type: 'application/json'}));
      const a = document.createElement('a');
      a.href = url; a.download = '照见-我的数据.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch(e) {
      error(e.message);
    } finally {
      btnRestore(exportBtn);
    }
  };

  /* 清空记录 */
  const clearBtn = find('#clear');
  if (clearBtn) clearBtn.onclick = async () => {
    error('');
    btnLoading(clearBtn, '正在清空…');
    try {
      await ctx.api('/api/data/clear', {confirm: find('#confirm-text').value});
      location.reload();
    } catch(e) {
      error(e.message);
      btnRestore(clearBtn);
    }
  };

  mountInputs(root);
}

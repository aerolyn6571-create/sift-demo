// SIFT 拾序 · 通知托管（双列清晰小卡片：突出时间与提交渠道，奖励降权，先确认再托管留痕）
const NOTICE_CUSTODY_UI = (() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let data = null;
  let error = '';
  let busy = false;
  let draftText = '';
  let draftSource = '';
  let refineTimer = null;

  function scheduleRefinePoll() {
    clearTimeout(refineTimer);
    const hasRefining = !!(data?.pending?.some((x) => x.aiRefining) || data?.custody?.some((x) => x.aiRefining));
    if (!hasRefining) return;
    refineTimer = setTimeout(async () => {
      try {
        const fresh = await req('');
        const prev = JSON.stringify(data?.pending);
        data = fresh;
        const r = typeof currentRoute === 'function' ? currentRoute().name : '';
        const typing = document.activeElement?.id === 'notice-text-input';
        if ((r === 'notices' || r === 'touxian') && !typing && prev !== JSON.stringify(fresh?.pending)) {
          const v = document.getElementById('view');
          if (v) v.innerHTML = render();
        }
        renderInAppBanner(fresh);
        scheduleRefinePoll();
      } catch {}
    }, 2000);
  }

  async function req(path, options = {}) {
    const r = await fetch('/api/notices' + path, {
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      ...options,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || '操作暂未完成');
    return j;
  }

  function fmtTime(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
      return String(iso).slice(5, 16);
    }
  }

  function shortDay(d) {
    const s = String(d || '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return s;
    const year = Number(m[1]);
    const base = `${Number(m[2])}月${Number(m[3])}日`;
    // 跨年时补上年份：只写「12月20日」容易把明年的截止误读成今年。
    const shanghaiYear = new Date(Date.now() + 8 * 3600 * 1000).getUTCFullYear();
    return year === shanghaiYear ? base : `${year}年${base}`;
  }

  function safeUrl(v) {
    try {
      const u = new URL(v);
      return /^https?:$/.test(u.protocol) ? esc(u.href) : '';
    } catch {
      return '';
    }
  }

  function linkLabel(url, index) {
    const s = String(url || '').toLowerCase();
    if (s.includes('mp.weixin.qq.com')) return '查看推文 ↗';
    if (s.includes('wjx.') || s.includes('wenjuan') || s.includes('jinshuju') || s.includes('docs.qq.com/form')) return '打开问卷 ↗';
    if (s.includes('feishu') || s.includes('wps')) return '在线文档/表单 ↗';
    return index === 0 ? '直达入口 ↗' : `入口 ${index + 1} ↗`;
  }

  function renderLinks(links) {
    const valid = (links || []).filter((u) => safeUrl(u));
    if (!valid.length) return '';
    return `<div class="nc-channel-links">${valid.map((u, i) => `<a class="nc-link-btn" href="${safeUrl(u)}" target="_blank" rel="noopener noreferrer">${esc(linkLabel(u, i))}</a>`).join('')}</div>`;
  }

  // Only show hard pitfalls / formatting rules prominently (never cut mid-word, never waste space on rewards!)
  function pickMustKnow(item) {
    const raw = (item.keyHighlights || []).map((h) => String(h || '').trim()).filter(Boolean);
    const filtered = raw.filter((h) => !/^(?:激励|二课创新创业学分|综测学分激励|奖项|面向对象)/.test(h) && !/学分激励|可得.*学分/.test(h));
    const warn = filtered.find((h) => /⚠️|避坑|黑名单|无效|格式|命名|Word|PDF|仅.*次/.test(h)) || filtered[0];
    if (!warn) return '';
    return warn.replace(/^(?:避坑警告|避坑|⚠️\s*避坑|⚠️|规则|格式要求严格)[：:\s]*/g, '').trim();
  }

  function timeDisplay(item) {
    if (item.deadline?.date) {
      const main = `${shortDay(item.deadline.date)}${item.deadline.time ? ' ' + item.deadline.time : ''}`;
      const left = item.daysUntilDeadline === 0
        ? '今天'
        : item.daysUntilDeadline === 1
          ? '明天'
          : item.daysUntilDeadline > 1
            ? `${item.daysUntilDeadline} 天后`
            : '';
      return { main, left, hasDate: true };
    }
    return { main: '原文未写明具体时间', left: '需核实', hasDate: false };
  }

  function renderKeyInfo(item) {
    const t = timeDisplay(item);
    const channel = item.channel || '详见群内最新入口';
    return `
      <div class="nc-key-box">
        <div class="nc-key-row is-time">
          <span class="nc-key-label">时间</span>
          <strong class="nc-key-val">${esc(t.main)}</strong>
          ${t.left ? `<span class="nc-key-left">${esc(t.left)}</span>` : ''}
        </div>
        <div class="nc-key-row is-channel">
          <span class="nc-key-label">渠道</span>
          <div class="nc-channel-wrap">
            <strong class="nc-key-val">${esc(channel)}</strong>
            ${renderLinks(item.links)}
          </div>
        </div>
      </div>`;
  }

  function renderInAppBanner(viewData) {
    const host = document.getElementById('inapp-reminders');
    if (!host) return;
    const active = viewData || data;
    const list = active?.inAppReminders || [];
    if (!list.length) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    const top = list[0];
    const t = timeDisplay(top);
    const more = list.length > 1 ? ` · 共 ${list.length} 条` : '';
    host.hidden = false;
    host.innerHTML = `
      <div class="inapp-banner" role="region" aria-label="站内到点提醒">
        <div class="inapp-banner-main">
          <div class="inapp-banner-eyebrow">
            <span class="live-dot"></span>
            <strong>到点提醒${esc(more)}</strong>
            <span>时间：${esc(t.main)}</span>
            ${top.channel ? `<span>· 渠道：${esc(top.channel)}</span>` : ''}
          </div>
          <div class="inapp-banner-title">${esc(top.title)}</div>
          <div class="inapp-banner-step">${esc(top.firstStep)}</div>
        </div>
        <div class="inapp-banner-actions">
          <button type="button" class="btn primary sm" data-notice-act="ack-goto" data-id="${esc(top.id)}">去处理</button>
          <button type="button" class="btn sm" data-notice-act="snooze" data-id="${esc(top.id)}" data-days="1">推迟 1 天</button>
          <a class="btn sm ghost" href="#/notices">详情</a>
        </div>
      </div>`;
  }

  function renderPendingCard(item) {
    const mustKnow = pickMustKnow(item);
    return `
      <article class="panel nc-card is-pending" data-notice-card="${esc(item.id)}">
        <div class="nc-card-body">
          <div class="nc-top">
            <span class="nc-badge is-pending">待确认提醒日</span>
            ${item.aiRefining ? '<span class="nc-reward-mini">精修中…</span>' : item.rewardNote ? `<span class="nc-reward-mini">${esc(item.rewardNote)}</span>` : ''}
            <button type="button" class="nc-close" title="丢弃" aria-label="丢弃" data-notice-act="remove" data-id="${esc(item.id)}">×</button>
          </div>
          <h3 class="nc-title">${esc(item.title)}</h3>
          ${renderKeyInfo(item)}
          ${mustKnow ? `<div class="nc-warn-line">⚠️ ${esc(mustKnow)}</div>` : ''}
          <p class="nc-action">${esc(item.firstStep)}</p>
          <div class="nc-confirm-row">
            <label class="nc-date-wrap" title="选择站内提醒日期">
              <span>提醒日</span>
              <input type="date" class="nc-date" data-notice-date-input="${esc(item.id)}" value="${esc(item.suggestedRemindDate || data?.today || '')}">
            </label>
            <div class="nc-btns">
              <button type="button" class="btn primary sm" data-notice-act="confirm" data-id="${esc(item.id)}">确认托管</button>
              <button type="button" class="btn sm" data-notice-act="confirm-today" data-id="${esc(item.id)}">今天做</button>
            </div>
          </div>
          <div class="nc-foot">
            <span class="nc-trace">${item.timingReason ? esc(item.timingReason) : ''}</span>
            <details class="nc-more">
              <summary>修改 / 原文</summary>
              <div class="nc-more-body">
                <input type="text" class="custody-input" data-notice-step-input="${esc(item.id)}" value="${esc(item.firstStep)}" placeholder="微调第一步行动">
                <pre>${esc(item.rawText)}</pre>
              </div>
            </details>
          </div>
        </div>
      </article>`;
  }

  function renderDueCard(item, { compact = false } = {}) {
    const mustKnow = pickMustKnow(item);
    const steps = item.steps || [];
    return `
      <article class="panel nc-card is-due" data-notice-card="${esc(item.id)}">
        <div class="nc-card-body">
          <div class="nc-top">
            <span class="nc-badge is-due"><span class="live-dot"></span>今天提醒</span>
            ${item.rewardNote ? `<span class="nc-reward-mini">${esc(item.rewardNote)}</span>` : ''}
          </div>
          <h3 class="nc-title">${esc(item.title)}</h3>
          ${renderKeyInfo(item)}
          ${mustKnow ? `<div class="nc-warn-line">⚠️ ${esc(mustKnow)}</div>` : ''}
          ${steps.length ? `<div class="micro-steps nc-steps">${steps.map((text, idx) => `<label><input type="checkbox" data-notice-step-check="${esc(item.id)}" data-step-index="${idx}" ${item.checkedSteps?.[String(idx)] ? 'checked' : ''}><span>${esc(text)}</span></label>`).join('')}</div>` : `<p class="nc-action">${esc(item.firstStep)}</p>`}
          <div class="nc-btns" style="margin-top:8px">
            <button type="button" class="btn primary sm" data-notice-act="complete" data-id="${esc(item.id)}">完成</button>
            <button type="button" class="btn sm" data-notice-act="snooze" data-id="${esc(item.id)}" data-days="1">推迟 1 天</button>
            <a class="btn sm ghost" href="/api/notices/${encodeURIComponent(item.id)}/calendar.ics">日历</a>
            ${compact ? '<a class="btn sm ghost" href="#/notices">托管页</a>' : `<button type="button" class="btn sm ghost" data-notice-act="remove" data-id="${esc(item.id)}">删除</button>`}
          </div>
          <div class="nc-foot">
            <span class="nc-trace">${esc(fmtTime(item.deliveredAt))} 送达</span>
            <details class="nc-more"><summary>原文</summary><div class="nc-more-body"><pre>${esc(item.rawText)}</pre></div></details>
          </div>
        </div>
      </article>`;
  }

  function renderCustodyCard(item) {
    const remindBadge = item.daysUntilRemind > 0
      ? `${item.daysUntilRemind} 天后提醒 · ${shortDay(item.remindDate)}`
      : `${shortDay(item.remindDate)} 提醒`;
    const mustKnow = pickMustKnow(item);
    return `
      <article class="panel nc-card is-held" data-notice-card="${esc(item.id)}">
        <div class="nc-card-body">
          <div class="nc-top">
            <span class="nc-badge is-held">✓ ${esc(remindBadge)}</span>
            ${item.rewardNote ? `<span class="nc-reward-mini">${esc(item.rewardNote)}</span>` : ''}
          </div>
          <h3 class="nc-title">${esc(item.title)}</h3>
          ${renderKeyInfo(item)}
          ${mustKnow ? `<div class="nc-warn-line">⚠️ ${esc(mustKnow)}</div>` : ''}
          <p class="nc-action">${esc(item.firstStep)}</p>
          <div class="nc-foot">
            <span class="nc-trace">${esc(fmtTime(item.confirmedAt))} 已记下</span>
            <details class="nc-more">
              <summary>改期 / 原文</summary>
              <div class="nc-more-body">
                <div class="nc-edit-inline">
                  <input type="date" class="nc-date" data-notice-date-input="${esc(item.id)}" value="${esc(item.remindDate || '')}">
                  <button type="button" class="btn sm" data-notice-act="confirm" data-id="${esc(item.id)}">保存日期</button>
                  <button type="button" class="btn sm" data-notice-act="confirm-today" data-id="${esc(item.id)}">提前到今天</button>
                  <a class="btn sm ghost" href="/api/notices/${encodeURIComponent(item.id)}/calendar.ics">日历</a>
                  <button type="button" class="btn sm ghost" data-notice-act="remove" data-id="${esc(item.id)}">撤回</button>
                </div>
                <pre>${esc(item.rawText)}</pre>
              </div>
            </details>
          </div>
        </div>
      </article>`;
  }

  function render() {
    const d = data;
    const samples = d?.samples || [];
    const counts = d?.counts || { pending: 0, due: 0, custody: 0, completed: 0 };

    const pendingSection = d?.pending?.length
      ? `<section class="custody-section">
          <div class="section-head">
            <h2>待确认 <span class="custody-count-tag">${d.pending.length}</span></h2>
            <span class="section-note">确认日期后才开始计时，不会直接塞进「今天要做」</span>
          </div>
          <div class="nc-grid">${d.pending.map(renderPendingCard).join('')}</div>
        </section>`
      : '';

    const dueSection = d?.due?.length
      ? `<section class="custody-section">
          <div class="section-head">
            <h2>今天到点 <span class="custody-count-tag">${d.due.length}</span></h2>
            <span class="section-note">已同步到「今天要做」与站内提醒条</span>
          </div>
          <div class="nc-grid">${d.due.map((it) => renderDueCard(it)).join('')}</div>
        </section>`
      : '';

    const heldSection = `
      <section class="custody-section">
        <div class="section-head">
          <h2>已记下 · 等待提醒 <span class="custody-count-tag">${counts.custody}</span></h2>
          <span class="section-note">未到日期不打扰，到点站内递送到手边</span>
        </div>
        ${d?.custody?.length
          ? `<div class="nc-grid">${d.custody.map(renderCustodyCard).join('')}</div>`
          : `<div class="panel"><div class="panel-body"><p class="hintline" style="margin:0">暂无等待提醒的通知。在上方粘贴群消息并确认提醒日期后，会排成两列清晰卡片记在这里。</p></div></div>`}
      </section>`;

    const receiptsSection = d?.receipts?.length
      ? `<details class="panel custody-receipts">
          <summary><b>托管留痕回执</b><span>${d.receipts.length} 条</span></summary>
          <div class="panel-body">
            <ul class="custody-receipt-list">
              ${d.receipts.slice(0, 20).map((r) => `<li><span class="custody-receipt-time">${esc(fmtTime(r.at))}</span><span class="custody-receipt-msg">${esc(r.message)}</span></li>`).join('')}
            </ul>
          </div>
        </details>`
      : '';

    const completedSection = d?.completed?.length
      ? `<details class="panel custody-receipts" data-ui-key="notices-completed">
          <summary><b>已完成归档</b><span>${d.completed.length} 条 · 可随时恢复</span></summary>
          <div class="panel-body">
            ${d.completed.map((it) => `<div class="custody-done-row"><div><b>${esc(it.title)}</b><small>${esc(fmtTime(it.completedAt))}</small></div><button type="button" class="btn sm" data-notice-act="restore" data-id="${esc(it.id)}">恢复到今天</button></div>`).join('')}
          </div>
        </details>`
      : '';

    return `
      <div class="page-head">
        <div>
          <h1 class="page-title">通知托管</h1>
          <p class="page-sub">粘贴群通知（支持一次粘多条）→ 锁定时间与提交渠道 → 到点站内提醒你。</p>
        </div>
      </div>

      <section class="panel custody-composer">
        <div class="panel-body">
          <div class="custody-composer-head">
            ${samples.length ? `<div class="custody-samples"><span class="custody-samples-label">快速体验 · 点一下填入示例：</span>${samples.map((s, idx) => `<button type="button" class="custody-sample-chip ${idx === 0 ? 'is-primary' : ''}" data-notice-sample="${esc(s.id)}">+ ${esc(s.label)}</button>`).join('')}</div>` : '<div></div>'}
            <label class="btn sm">导入文本<input type="file" id="notice-file-input" accept=".txt,.md,.json,text/plain" hidden></label>
          </div>
          <div class="custody-composer-fields">
            <textarea id="notice-text-input" rows="3" class="custody-textarea" placeholder="把微信群 / QQ 群通知直接粘贴到这里（可一次粘多条，自动拆成两列小卡片）…">${esc(draftText)}</textarea>
          </div>
          ${error ? `<p class="decision-warning" role="alert">${esc(error)}</p>` : ''}
          <div class="opp-actions">
            <button type="button" class="btn primary" data-notice-act="extract" ${busy ? 'disabled' : ''}>${busy ? '<span class="spin"></span> 正在拆条提炼…' : '提炼成小卡片'}</button>
            ${draftText ? '<button type="button" class="btn ghost sm" data-notice-act="clear-draft">清空</button>' : ''}
          </div>
        </div>
      </section>

      ${pendingSection}
      ${dueSection}
      ${heldSection}
      ${receiptsSection}
      ${completedSection}
    `;
  }

  function renderTodayDue(viewData) {
    const due = viewData?.due || [];
    if (!due.length) return '';
    return `<section class="today-core-actions"><h2>通知托管 · 到点提醒 · ${due.length}</h2><div class="nc-grid">${due.map((it) => renderDueCard(it, { compact: true })).join('')}</div></section>`;
  }

  function renderTodayHeld(viewData) {
    const held = viewData?.custody || [];
    const pending = viewData?.pending || [];
    if (!held.length && !pending.length) return '';
    return `
      <details class="panel quiet-watching" open>
        <summary>通知托管 · ${held.length} 条记着中${pending.length ? ` · ${pending.length} 条待确认` : ''}</summary>
        <div class="panel-body">
          ${pending.map((x) => `<div class="quiet-watch-row"><div><b>${esc(x.title)}</b><small>待确认提醒日（建议 ${esc(shortDay(x.suggestedRemindDate))}）</small></div><div class="attention-actions"><a class="btn primary sm" href="#/notices">去确认</a></div></div>`).join('')}
          ${held.map((x) => `<div class="quiet-watch-row"><div><b>${esc(x.title)}</b><small>✓ ${x.daysUntilRemind > 0 ? `${x.daysUntilRemind} 天后提醒（${esc(shortDay(x.remindDate))}）` : `${esc(shortDay(x.remindDate))} 提醒`} · ${esc(x.channel || x.firstStep)}</small></div><div class="attention-actions"><a class="btn sm ghost" href="#/notices">改期</a></div></div>`).join('')}
        </div>
      </details>`;
  }

  function renderTodayCompleted(viewData) {
    const done = viewData?.completed || [];
    if (!done.length) return '';
    return done.map((it) => {
      const t = timeDisplay(it);
      return `<div class="quiet-watch-row">
        <div>
          <b>${esc(it.title)}</b>
          <small>通知托管 · ${esc(fmtTime(it.completedAt))} 已完成${t.main && t.main !== '未写明时间' ? ` · ${esc(t.main)}` : ''}${it.channel ? ` · ${esc(it.channel)}` : ''}</small>
          ${it.rawText ? `<details class="nc-more" style="margin-top:6px"><summary>查看原文</summary><div class="nc-more-body"><pre>${esc(it.rawText)}</pre></div></details>` : ''}
        </div>
        <div class="attention-actions">
          <button type="button" class="btn sm" data-notice-act="restore" data-id="${esc(it.id)}">恢复到今天</button>
        </div>
      </div>`;
    }).join('');
  }

  async function load() {
    try {
      data = await req('');
      error = '';
    } catch (e) {
      error = e.message;
    }
    renderInAppBanner(data);
    scheduleRefinePoll();
    return data;
  }

  async function mount() {
    await load();
    const r = typeof currentRoute === 'function' ? currentRoute().name : '';
    if (r === 'notices' || r === 'touxian') {
      const v = document.getElementById('view');
      if (v) v.innerHTML = render();
    }
    if (typeof renderChrome === 'function') renderChrome();
  }

  async function syncAllViews() {
    if (typeof TODAY_UI !== 'undefined' && TODAY_UI?.load) {
      try { await TODAY_UI.load(); } catch {}
    }
    renderInAppBanner(data || TODAY_UI?.data?.noticeCustody);
    const r = typeof currentRoute === 'function' ? currentRoute().name : '';
    if (r === 'notices' || r === 'touxian') {
      const v = document.getElementById('view');
      if (v) v.innerHTML = render();
    } else if (r === 'workbench' && typeof TODAY_UI !== 'undefined') {
      TODAY_UI.renderCurrent();
    }
    if (typeof renderChrome === 'function') renderChrome();
  }

  document.addEventListener('input', (e) => {
    if (e.target?.id === 'notice-text-input') draftText = e.target.value;
    if (e.target?.id === 'notice-source-input') draftSource = e.target.value;
  });

  document.addEventListener('change', async (e) => {
    if (e.target?.id === 'notice-file-input') {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const raw = await file.text();
        let text = raw;
        if (file.name.endsWith('.json')) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) text = parsed.map((m) => [m.sender || m.from, m.content || m.text || m.message].filter(Boolean).join('：')).join('\n');
            else if (Array.isArray(parsed.messages)) text = parsed.messages.map((m) => [m.sender || m.from, m.content || m.text].filter(Boolean).join('：')).join('\n');
          } catch {}
        }
        draftText = text.slice(0, 6000);
        if (!draftSource) draftSource = file.name.replace(/\.[^.]+$/, '');
        const v = document.getElementById('view');
        if (v) v.innerHTML = render();
        if (typeof toast === 'function') toast(`已载入「${file.name}」，点「提炼成小卡片」即可`);
      } catch (err) {
        if (typeof toast === 'function') toast('读取文件失败：' + err.message);
      }
      return;
    }

    const stepBox = e.target?.closest?.('[data-notice-step-check]');
    if (stepBox) {
      const id = stepBox.dataset.noticeStepCheck;
      const idx = stepBox.dataset.stepIndex;
      try {
        const res = await req(`/${encodeURIComponent(id)}/steps/${encodeURIComponent(idx)}`, {
          method: 'POST',
          body: JSON.stringify({ checked: stepBox.checked }),
        });
        data = res.view;
        await syncAllViews();
      } catch (err) {
        stepBox.checked = !stepBox.checked;
        if (typeof toast === 'function') toast('保存步骤失败：' + err.message);
      }
    }
  });

  document.addEventListener('click', async (e) => {
    const sampleBtn = e.target.closest?.('[data-notice-sample]');
    if (sampleBtn) {
      const sample = (data?.samples || []).find((s) => s.id === sampleBtn.dataset.noticeSample);
      if (sample) {
        draftText = sample.text;
        draftSource = sample.sourceLabel;
        error = '';
        const v = document.getElementById('view');
        if (v) v.innerHTML = render();
        const extractBtn = document.querySelector('[data-notice-act="extract"]');
        if (extractBtn) {
          extractBtn.classList.add('is-pulse');
          setTimeout(() => extractBtn.classList.remove('is-pulse'), 1500);
          extractBtn.focus();
        }
        if (typeof toast === 'function') toast('已填入示例群公告，点下方「提炼成小卡片」开始拆解', { duration: 3000 });
      }
      return;
    }

    const btn = e.target.closest?.('[data-notice-act]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.noticeAct;
    const id = btn.dataset.id;

    if (act === 'clear-draft') {
      draftText = '';
      draftSource = '';
      error = '';
      const v = document.getElementById('view');
      if (v) v.innerHTML = render();
      return;
    }

    btn.disabled = true;
    try {
      if (act === 'extract') {
        const textEl = document.getElementById('notice-text-input');
        draftText = textEl ? textEl.value : draftText;
        busy = true;
        error = '';
        const v = document.getElementById('view');
        if (v) v.innerHTML = render();
        const res = await req('/extract', { method: 'POST', body: JSON.stringify({ text: draftText, sourceLabel: draftSource }) });
        data = res.view;
        draftText = '';
        draftSource = '';
        const n = res.count || (res.items?.length || 1);
        scheduleRefinePoll();
        if (typeof toast === 'function') toast(n > 1 ? `已拆出 ${n} 张小卡片，请确认提醒日` : '已生成小卡片，请确认提醒日', { duration: 3500 });
      } else if (act === 'confirm' || act === 'confirm-today') {
        const card = btn.closest('[data-notice-card]') || document;
        const dateInput = card.querySelector(`[data-notice-date-input="${CSS.escape(id)}"]`);
        const stepInput = card.querySelector(`[data-notice-step-input="${CSS.escape(id)}"]`);
        const remindDate = act === 'confirm-today' ? (data?.today || '') : (dateInput?.value || '');
        const firstStep = stepInput ? stepInput.value : undefined;
        const res = await req(`/${encodeURIComponent(id)}/confirm`, {
          method: 'POST',
          body: JSON.stringify({ remindDate, firstStep }),
        });
        data = res.view;
        if (typeof toast === 'function') {
          toast(res.item.status === 'due'
            ? '已转入「今天要做」并触发站内提醒'
            : `已记下，将在 ${shortDay(res.item.remindDate)} 提醒你`, { duration: 3200 });
        }
      } else if (act === 'snooze') {
        const days = Number(btn.dataset.days || 1);
        const res = await req(`/${encodeURIComponent(id)}/snooze`, { method: 'POST', body: JSON.stringify({ days }) });
        data = res.view;
        if (typeof toast === 'function') toast(`已推迟至 ${shortDay(res.item.remindDate)}`);
      } else if (act === 'ack-goto') {
        const res = await req(`/${encodeURIComponent(id)}/ack`, { method: 'POST', body: '{}' });
        data = res.view;
        location.hash = '#/workbench';
      } else if (act === 'complete') {
        const res = await req(`/${encodeURIComponent(id)}/complete`, { method: 'POST', body: '{}' });
        data = res.view;
        if (typeof TODAY_UI !== 'undefined' && TODAY_UI) TODAY_UI._revealArchive = true;
        if (typeof toast === 'function') {
          toast('已移入页面底部「已完成归档」', {
            label: '撤销',
            duration: 5000,
            onAction: async () => {
              try {
                const r = await req(`/${encodeURIComponent(id)}/restore`, { method: 'POST', body: '{}' });
                data = r.view;
                await syncAllViews();
                toast('已撤销归档，恢复到列表', { duration: 2200 });
              } catch (err) {
                toast('撤销失败：' + err.message);
              }
            },
          });
        }
      } else if (act === 'restore') {
        const res = await req(`/${encodeURIComponent(id)}/restore`, { method: 'POST', body: '{}' });
        data = res.view;
        if (typeof toast === 'function') toast('已恢复到列表');
      } else if (act === 'remove') {
        const res = await req(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
        data = res.view;
        if (typeof toast === 'function') toast('已移除');
      }
      error = '';
      await syncAllViews();
    } catch (err) {
      error = err.message;
      if (typeof toast === 'function') toast(err.message);
      await syncAllViews();
    } finally {
      busy = false;
      btn.disabled = false;
    }
  });

  return {
    get data() { return data; },
    setData(v) { data = v; renderInAppBanner(v); },
    render,
    renderInAppBanner,
    renderTodayDue,
    renderTodayHeld,
    renderTodayCompleted,
    load,
    mount,
  };
})();

const TOUXIAN_UI = NOTICE_CUSTODY_UI;

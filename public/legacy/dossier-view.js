// public/dossier-view.js —— 机会资料包（用户主动触发，不主动生成）
//
// 入口有两处：
//   1 卡片上的「整理资料」链接（由原卡片操作栏渲染）
//   2 直接访问 #/dossier/x~<id>
// 页面只做两件事：拉 /api/dossier/<id>、把结果排成可核对的一页；另有复制 Markdown。
window.DOSSIER_UI = Object.freeze({
  esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  target(arg) {
    const raw = String(arg || '');
    const id = decodeURIComponent(raw.includes('~') ? raw.split('~').pop() : raw);
    return id && id !== 'null' ? id : null;
  },
  shell(id) {
    return `<div class="page-head"><div><h1 class="page-title">资料包</h1><p class="page-sub">只整理已经抓到的原文；没读到的部分标为需核实，不做推断。</p></div></div><div data-dossier-body data-id="${this.esc(id || '')}"><p role="status">正在整理这一条的资料…</p></div>`;
  },
  render(arg) {
    const id = this.target(arg);
    if (!id) return `<div class="page-head"><div><h1 class="page-title">资料包</h1></div></div><p>没有指定是哪一条机会。请回到机会中心，点某张卡片上的「整理资料」。</p>`;
    setTimeout(() => { void this.load(id, {attachments:true}); }, 0);
    return this.shell(id).replace('data-dossier-body ', 'data-dossier-body data-kind="'+(String(arg).startsWith('career~')?'career':'contest')+'" ');
  },
  rowsTable(rows) {
    return rows.map(r => `<p><b>${this.esc(r.label)}</b>：${this.esc(r.value)}</p>`).join('');
  },
  listItems(items, emptyText) {
    if (!items || !items.length) return `<p class="hintline">${this.esc(emptyText || '这一节没有从原文读到内容。')}</p>`;
    return `<ul>${items.map(i => `<li>${this.esc(i.text)}${i.quote ? `<br><small>${this.esc(i.quote)}</small>` : ''}</li>`).join('')}</ul>`;
  },
  paragraphs(list, emptyText) {
    if (!list || !list.length) return `<p class="hintline">${this.esc(emptyText || '原文未涉及。')}</p>`;
    return list.map(x => `<p>${this.esc(x)}</p>`).join('');
  },
  body(d) {
    const e = this.esc;
    const sections = (d.sections || []).map(s => {
      let inner = '';
      if (s.rows?.length) inner = this.rowsTable(s.rows);
      else if (s.items?.length) inner = this.listItems(s.items);
      else inner = this.paragraphs(s.paragraphs);
      return `<details class="panel" ${['timeline', 'qualification'].includes(s.key) ? 'open' : ''}><summary>${e(s.title)}</summary><div class="panel-body">${inner}</div></details>`;
    }).join('');
    const origin = d.body ? `<details class="panel"><summary>原文摘录</summary><div class="panel-body"><pre class="career-evidence">${e(d.body.slice(0, 3000))}</pre></div></details>` : '';
    return `<div class="panel"><div class="panel-body"><h2>${e(d.title)}</h2><p>${e(d.summary)}</p><p class="hintline">${e(d.countNote)} · ${e(d.evidenceNote)}${d.url ? ` · <a href="${e(d.url)}" target="_blank" rel="noopener">打开原文</a>` : ''}</p><div class="attention-actions"><button class="btn sm" data-dossier-attach>抓取附件（报名表 / 材料清单）</button><button class="btn sm ghost" data-dossier-copy>复制 Markdown</button><a class="btn sm ghost" href="#/opportunities">回机会中心</a></div></div></div>${sections}${origin}`;
  },
  async load(id, opts = {}) {
    const box = document.querySelector('[data-dossier-body]');
    if (!box) return;
    const params=new URLSearchParams({kind:box.dataset.kind||'contest'});if(opts.attachments)params.set('attachments','1');if(opts.refresh)params.set('refresh','1');const qs='?'+params;
    try {
      const res = await fetch('/api/dossier/' + encodeURIComponent(id) + qs, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || '资料整理失败');
      box.innerHTML = this.body(data);
      box.dataset.markdown = data.markdown || '';return true;
    } catch (e) {
      box.innerHTML = `<div class="panel"><div class="panel-body"><p>${this.esc(e.message)}</p><p class="hintline">如果这条机会刚刚被来源停用或合并，资料包不会凭空生成。</p><a class="btn" href="#/opportunities">回机会中心</a></div></div>`;return false;
    }
  },

});

document.addEventListener('click', async event => {
  const attach = event.target.closest?.('[data-dossier-attach]');
  if (attach) {
    const box = document.querySelector('[data-dossier-body]');
    if (!box) return;
    const id = box.dataset.id;
    if (!id) return;
    attach.disabled = true;
    const old = attach.textContent;
    attach.textContent = '正在抓取附件…';
    const keep = box.innerHTML;
    box.innerHTML = '<p role="status">正在下载并解析附件，PDF / Word / Excel 需要几秒…</p>';
    try {
      const loaded=await window.DOSSIER_UI.load(id, { attachments: true, refresh: true });
      toast(loaded?'附件读取结束，请核对每个附件的解析状态':'附件未读到，请查看页面说明');
    } catch (e) {
      box.innerHTML = keep;
      toast('附件抓取失败：' + e.message);
    }
    return;
  }
  const button = event.target.closest?.('[data-dossier-copy]');
  if (!button) return;
  const box = document.querySelector('[data-dossier-body]');
  const text = box?.dataset.markdown || '';
  if (!text) { toast('还没有可复制的内容'); return; }
  try {
    await navigator.clipboard.writeText(text);
    toast('已复制 Markdown，可直接粘到文档里');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
    toast('已复制');
  }
});


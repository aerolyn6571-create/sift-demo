// 拾序 SIFT · 在线交互演示版「30 秒闭环体验导览 + 实时逐源巡检变动面板」
import {
  getIgnoredOpportunities,
  restoreIgnoredOpportunity,
  runSimulatedOfficialRound,
  type LiveScanOutcome,
} from './mockService';

const DONE_KEY = 'sift.demo.tour.done.v2';
const DISMISS_KEY = 'sift.demo.tour.dismiss.v2';

type StepKey = 'scan' | 'ignore' | 'notice';

function readDone(): Record<StepKey, boolean> {
  try {
    const raw = JSON.parse(localStorage.getItem(DONE_KEY) || '{}');
    return { scan: !!raw.scan, ignore: !!raw.ignore, notice: !!raw.notice };
  } catch {
    return { scan: false, ignore: false, notice: false };
  }
}

function saveDone(d: Record<StepKey, boolean>): void {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(d));
  } catch {
    // ignore
  }
}

function esc(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

let scanning = false;

function injectStyles(): void {
  if (document.getElementById('sift-live-demo-style')) return;
  const style = document.createElement('style');
  style.id = 'sift-live-demo-style';
  style.textContent = `
    .sift-tour-strip {
      margin: 0 0 14px;
      padding: 12px 16px;
      border-radius: 14px;
      background: linear-gradient(135deg, #f4f7f4 0%, #fbfaf7 100%);
      border: 1px solid rgba(47, 94, 78, 0.22);
      box-shadow: 0 4px 16px rgba(31, 58, 48, 0.05);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sift-tour-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .sift-tour-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13.5px;
      font-weight: 700;
      color: #214036;
    }
    .sift-tour-pill {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #24493c;
      color: #f4f8f5;
    }
    .sift-tour-sub {
      font-size: 12px;
      color: #5d6c66;
      font-weight: 400;
    }
    .sift-tour-close {
      appearance: none;
      border: none;
      background: transparent;
      color: #7c8a84;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .sift-tour-close:hover { background: rgba(36,73,60,0.08); color: #214036; }
    .sift-tour-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .sift-tour-btn {
      appearance: none;
      border: 1px solid rgba(47, 94, 78, 0.24);
      background: #ffffff;
      color: #24493c;
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.16s ease;
    }
    .sift-tour-btn:hover {
      border-color: #24493c;
      background: #f1f6f3;
      transform: translateY(-1px);
    }
    .sift-tour-btn.primary {
      background: #24493c;
      border-color: #24493c;
      color: #ffffff;
      box-shadow: 0 3px 10px rgba(36, 73, 60, 0.18);
    }
    .sift-tour-btn.primary:hover {
      background: #1b392e;
    }
    .sift-tour-btn.is-done {
      border-color: rgba(47, 107, 79, 0.35);
      background: #edf5f0;
      color: #255a42;
    }
    .sift-tour-btn:disabled {
      opacity: 0.65;
      cursor: wait;
    }

    .sift-live-scan {
      margin: 0 0 16px;
      border-radius: 14px;
      background: #13211d;
      color: #edf3ef;
      border: 1px solid #28423a;
      box-shadow: 0 10px 28px rgba(13, 25, 21, 0.18);
      overflow: hidden;
    }
    .sift-live-scan-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-bottom: 1px solid rgba(140, 232, 178, 0.16);
      font-size: 13px;
      font-weight: 700;
    }
    .sift-live-scan-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sift-live-pulse {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #8ce8b2;
      box-shadow: 0 0 10px rgba(140, 232, 178, 0.85);
      animation: siftPulse 1.1s infinite ease-in-out;
    }
    @keyframes siftPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.82); }
    }
    .sift-live-scan-body {
      padding: 12px 16px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sift-live-steps {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12.5px;
    }
    .sift-live-step {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      opacity: 0;
      transform: translateY(4px);
      transition: all 0.24s ease;
    }
    .sift-live-step.show {
      opacity: 1;
      transform: translateY(0);
    }
    .sift-live-step .st-tag {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .sift-live-step .st-tag.ok { background: rgba(140,232,178,0.14); color: #8ce8b2; }
    .sift-live-step .st-tag.change { background: rgba(250, 204, 21, 0.2); color: #fde047; }
    .sift-live-step .st-tag.error { background: rgba(248, 113, 113, 0.22); color: #fca5a5; }
    .sift-live-step .st-src { font-weight: 600; color: #f5faf7; flex-shrink: 0; }
    .sift-live-step .st-txt { color: #b7c8c0; }

    .sift-live-results {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 10px;
      margin-top: 4px;
    }
    .sift-live-card {
      padding: 11px 13px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(140, 232, 178, 0.2);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .sift-live-card.kind-deadline { border-color: rgba(250, 204, 21, 0.45); }
    .sift-live-card.kind-error { border-color: rgba(248, 113, 113, 0.45); }
    .sift-live-card-k { font-size: 11px; color: #8ce8b2; font-weight: 700; }
    .sift-live-card.kind-deadline .sift-live-card-k { color: #fde047; }
    .sift-live-card.kind-error .sift-live-card-k { color: #fca5a5; }
    .sift-live-card-t { font-size: 13px; font-weight: 700; color: #ffffff; line-height: 1.4; }
    .sift-live-card-d { font-size: 12px; color: #bdd0c6; line-height: 1.5; }
    .sift-live-card-a {
      margin-top: auto;
      padding-top: 4px;
      font-size: 12px;
      font-weight: 700;
      color: #8ce8b2;
      text-decoration: none;
    }
    .sift-live-card-a:hover { text-decoration: underline; }
    .sift-live-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding-top: 4px;
      font-size: 12px;
      color: #93aba0;
    }
    .sift-live-foot-btns { display: flex; gap: 8px; flex-wrap: wrap; }
    .sift-live-mini-btn {
      appearance: none;
      border: 1px solid rgba(140, 232, 178, 0.35);
      background: rgba(140, 232, 178, 0.12);
      color: #e9f9ef;
      border-radius: 8px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .sift-live-mini-btn:hover { background: rgba(140, 232, 178, 0.24); }
    .sift-live-mini-btn.ghost {
      border-color: rgba(255,255,255,0.18);
      background: transparent;
      color: #b7c8c0;
    }
    .sift-spot-ring {
      outline: 2.5px solid #24493c !important;
      outline-offset: 3px;
      box-shadow: 0 0 0 6px rgba(47, 94, 78, 0.18) !important;
      transition: all 0.25s ease;
    }
    .sift-ignored-bin {
      margin: 18px 0 48px;
      border-radius: 14px;
      background: #faf9f5;
      border: 1px dashed rgba(47, 94, 78, 0.3);
      overflow: hidden;
    }
    .sift-ignored-bin > summary {
      list-style: none;
      cursor: pointer;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
      font-weight: 600;
      color: #2f5246;
      user-select: none;
    }
    .sift-ignored-bin > summary::-webkit-details-marker { display: none; }
    .sift-ignored-bin > summary:hover { background: rgba(47, 94, 78, 0.05); }
    .sift-ignored-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .sift-ignored-count {
      background: #24493c;
      color: #ffffff;
      border-radius: 999px;
      padding: 1px 8px;
      font-size: 11.5px;
      font-weight: 700;
    }
    .sift-ignored-hint {
      font-size: 12px;
      font-weight: 400;
      color: #6a7872;
    }
    .sift-ignored-list {
      border-top: 1px solid rgba(47, 94, 78, 0.14);
      padding: 8px 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sift-ignored-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 9px 12px;
      border-radius: 10px;
      background: #ffffff;
      border: 1px solid rgba(36, 73, 60, 0.12);
    }
    .sift-ignored-meta { min-width: 0; }
    .sift-ignored-title {
      font-size: 13px;
      font-weight: 600;
      color: #1f2d28;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .sift-ignored-kind {
      font-size: 11px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 6px;
      background: #eef3f0;
      color: #35594c;
    }
    .sift-ignored-sub {
      font-size: 12px;
      color: #6c7a74;
      margin-top: 2px;
    }
    .sift-restore-btn {
      appearance: none;
      border: 1px solid #24493c;
      background: #ffffff;
      color: #24493c;
      border-radius: 8px;
      padding: 5px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .sift-restore-btn:hover {
      background: #24493c;
      color: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

async function refreshLegacyApp(): Promise<void> {
  const w = window as any;
  try {
    if (typeof w.loadState === 'function') await w.loadState();
    if (w.TODAY_UI && typeof w.TODAY_UI.load === 'function') await w.TODAY_UI.load(true);
    if (w.NOTICE_CUSTODY_UI && typeof w.NOTICE_CUSTODY_UI.load === 'function') await w.NOTICE_CUSTODY_UI.load(true);
    if (typeof w.CAREER_DATA !== 'undefined') w.CAREER_DATA = null;
    if (typeof w.OPP_DATA !== 'undefined') w.OPP_DATA = null;
    if (typeof w.render === 'function') await w.render();
    if (typeof w.renderChrome === 'function') w.renderChrome();
  } catch {
    // ignore non-fatal UI refresh race
  }
}

function getOrCreateHost(): HTMLElement | null {
  const main = document.querySelector('main.main');
  const view = document.getElementById('view');
  if (!main || !view) return null;
  let host = document.getElementById('sift-demo-interactive-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'sift-demo-interactive-host';
    main.insertBefore(host, view);
  }
  return host;
}

function renderTourStrip(): void {
  if (sessionStorage.getItem(DISMISS_KEY) === '1') return;
  const host = getOrCreateHost();
  if (!host) return;
  let strip = document.getElementById('sift-tour-strip');
  if (!strip) {
    strip = document.createElement('section');
    strip.id = 'sift-tour-strip';
    strip.className = 'sift-tour-strip';
    host.prepend(strip);
  }
  const done = readDone();
  const count = [done.scan, done.ignore, done.notice].filter(Boolean).length;
  strip.innerHTML = `
    <div class="sift-tour-head">
      <div class="sift-tour-title">
        <span class="sift-tour-pill">${count}/3</span>
        <span>30 秒体验拾序核心闭环</span>
        <span class="sift-tour-sub">点击下方动作，实时触发官网变动、自动递补与群通知拆卡</span>
      </div>
      <button type="button" class="sift-tour-close" data-demo-tour="dismiss" title="收起引导条">×</button>
    </div>
    <div class="sift-tour-actions">
      <button type="button" class="sift-tour-btn ${done.scan ? 'is-done' : 'primary'}" data-demo-tour="scan" ${scanning ? 'disabled' : ''}>
        ${done.scan ? '✓' : '⚡'} ${scanning ? '正在逐源巡检官网…' : done.scan ? '再触发一轮官网变动' : '① 模拟官网巡检（触发新变动）'}
      </button>
      <button type="button" class="sift-tour-btn ${done.ignore ? 'is-done' : ''}" data-demo-tour="ignore">
        ${done.ignore ? '✓' : '②'} 机会筛选：点「暂不考虑」自动递补
      </button>
      <button type="button" class="sift-tour-btn ${done.notice ? 'is-done' : ''}" data-demo-tour="notice">
        ${done.notice ? '✓' : '③'} 通知托管：群消息一键拆双截止+避坑
      </button>
      <button type="button" class="sift-tour-btn" data-demo-tour="sources">
        ◎ 查看 8 个监控官网与回执
      </button>
    </div>
  `;
}

function markStepDone(key: StepKey): void {
  const done = readDone();
  if (!done[key]) {
    done[key] = true;
    saveDone(done);
    renderTourStrip();
  }
}

export async function triggerLiveOfficialScan(): Promise<void> {
  if (scanning) return;
  scanning = true;
  renderTourStrip();

  const host = getOrCreateHost();
  if (!host) {
    scanning = false;
    return;
  }

  let box = document.getElementById('sift-live-scan-box');
  if (!box) {
    box = document.createElement('section');
    box.id = 'sift-live-scan-box';
    box.className = 'sift-live-scan';
    host.appendChild(box);
  }

  const outcome: LiveScanOutcome = runSimulatedOfficialRound();
  const roundLabel =
    outcome.round === 1
      ? '第 1 轮实时巡检 · 捕获 2 处官网变动 + 1 处超时异常'
      : outcome.round === 2
        ? '第 2 轮实时巡检 · 捕获 2 处新变动（答辩日程 + 外企新岗）'
        : '第 3 轮实时巡检 · 无实质变动静默对照';

  box.innerHTML = `
    <div class="sift-live-scan-head">
      <div class="sift-live-scan-left">
        <span class="sift-live-pulse" id="sift-scan-dot"></span>
        <span id="sift-scan-title">正在后台逐条巡检 ${outcome.checkedCount} 个官网与招聘源…</span>
      </div>
      <button type="button" class="sift-live-mini-btn ghost" data-demo-scan="close">收起</button>
    </div>
    <div class="sift-live-scan-body">
      <div class="sift-live-steps" id="sift-scan-steps">
        ${outcome.steps
          .map(
            (st, idx) => `
          <div class="sift-live-step" data-step-idx="${idx}">
            <span class="st-tag ${st.badge}">${st.badge === 'change' ? '发现变动' : st.badge === 'error' ? '读取超时' : '无变动'}</span>
            <span class="st-src">${esc(st.sourceName)}</span>
            <span class="st-txt">${esc(st.text)}</span>
          </div>`
          )
          .join('')}
      </div>
      <div class="sift-live-results" id="sift-scan-results" hidden></div>
      <div class="sift-live-foot" id="sift-scan-foot" hidden>
        <span>全部结果已写入「执行回执」并同步更新页面状态（绝不代投、不越权）</span>
        <div class="sift-live-foot-btns">
          <button type="button" class="sift-live-mini-btn" data-demo-tour="scan">再跑下一轮巡检（看不同变动）</button>
          <a class="sift-live-mini-btn ghost" href="#/receipts" style="text-decoration:none">查看执行回执 →</a>
        </div>
      </div>
    </div>
  `;

  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const stepNodes = Array.from(box.querySelectorAll<HTMLElement>('.sift-live-step'));
  for (let i = 0; i < stepNodes.length; i++) {
    await new Promise((r) => setTimeout(r, 460));
    stepNodes[i].classList.add('show');
  }
  await new Promise((r) => setTimeout(r, 320));

  const titleEl = document.getElementById('sift-scan-title');
  if (titleEl) titleEl.textContent = roundLabel;

  const resEl = document.getElementById('sift-scan-results');
  if (resEl) {
    resEl.hidden = false;
    resEl.innerHTML = outcome.changes
      .map(
        (c) => `
      <div class="sift-live-card kind-${c.kind}">
        <div class="sift-live-card-k">${esc(c.sourceName)}</div>
        <div class="sift-live-card-t">${esc(c.title)}</div>
        <div class="sift-live-card-d">${esc(c.detail)}</div>
        <a class="sift-live-card-a" href="${esc(c.href)}">${esc(c.cta)}</a>
      </div>`
      )
      .join('');
  }
  const footEl = document.getElementById('sift-scan-foot');
  if (footEl) footEl.hidden = false;

  scanning = false;
  markStepDone('scan');
  await refreshLegacyApp();
}

function spotlightSelector(selector: string): void {
  let tries = 0;
  const poll = () => {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('sift-spot-ring');
      setTimeout(() => el.classList.remove('sift-spot-ring'), 2800);
      return;
    }
    if (++tries < 20) setTimeout(poll, 120);
  };
  poll();
}

function renderIgnoredBin(): void {
  const main = document.querySelector('main.main');
  if (!main) return;
  const hash = window.location.hash || '#/opportunities';
  const onOpp = hash.startsWith('#/opportunities') || hash === '#/' || hash === '#';
  const existing = document.getElementById('sift-ignored-bin');
  const items = getIgnoredOpportunities();

  if (!onOpp || !items.length) {
    existing?.remove();
    return;
  }

  let box = existing as HTMLDetailsElement | null;
  const wasOpen = box ? box.open : false;
  if (!box) {
    box = document.createElement('details');
    box.id = 'sift-ignored-bin';
    box.className = 'sift-ignored-bin';
    main.appendChild(box);
  }
  box.open = wasOpen;
  box.innerHTML = `
    <summary>
      <span class="sift-ignored-pill">
        <span>已暂不考虑 / 降频列表</span>
        <span class="sift-ignored-count">${items.length}</span>
      </span>
      <span class="sift-ignored-hint">点开可随时一键捡回，不丢机会 ▾</span>
    </summary>
    <div class="sift-ignored-list">
      ${items
        .map(
          (item) => `
        <div class="sift-ignored-row">
          <div class="sift-ignored-meta">
            <div class="sift-ignored-title">
              <span class="sift-ignored-kind">${item.kind === 'career' ? '实习' : '竞赛'}</span>
              <span>${esc(item.title)}</span>
            </div>
            <div class="sift-ignored-sub">${esc(item.subtitle)} · 已降频暂缓</div>
          </div>
          <button type="button" class="sift-restore-btn" data-demo-restore-kind="${item.kind}" data-demo-restore-id="${esc(item.id)}">
            捡回列表
          </button>
        </div>`
        )
        .join('')}
    </div>
  `;
}

export function installLiveDemoUi(): void {
  injectStyles();

  // Mount tour strip & ignored restore bin once DOM is ready
  const boot = () => {
    renderTourStrip();
    renderIgnoredBin();
    // Enhance top live-status button label so it's immediately inviting
    const liveBtn = document.querySelector<HTMLButtonElement>('#live-status [data-act="tick"]');
    if (liveBtn && !liveBtn.dataset.enhanced) {
      liveBtn.dataset.enhanced = '1';
      liveBtn.textContent = '⚡ 模拟官网变动 · 立即核对';
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  setTimeout(boot, 800);
  window.addEventListener('hashchange', () => setTimeout(renderIgnoredBin, 120));

  // Intercept clicks in capture phase for live scan & interactive walkthrough
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      // 0. Restore ignored opportunity button
      const restoreBtn = target.closest<HTMLElement>('[data-demo-restore-id]');
      if (restoreBtn) {
        const kind = restoreBtn.dataset.demoRestoreKind as 'career' | 'contest';
        const id = restoreBtn.dataset.demoRestoreId || '';
        const title = restoreIgnoredOpportunity(kind, id);
        renderIgnoredBin();
        void refreshLegacyApp();
        const toastFn = (window as any).toast;
        if (typeof toastFn === 'function') {
          toastFn(`已捡回「${title}」，已恢复正常推荐频率`, { duration: 3000 });
        }
        return;
      }

      // 1. Tour strip buttons
      const tourBtn = target.closest<HTMLElement>('[data-demo-tour]');
      if (tourBtn) {
        const act = tourBtn.dataset.demoTour;
        if (act === 'dismiss') {
          sessionStorage.setItem(DISMISS_KEY, '1');
          document.getElementById('sift-tour-strip')?.remove();
        } else if (act === 'scan') {
          void triggerLiveOfficialScan();
        } else if (act === 'ignore') {
          window.location.hash = '#/opportunities';
          spotlightSelector('[data-today-action="ignore"], button[data-action="ignore"]');
        } else if (act === 'notice') {
          window.location.hash = '#/notices';
          spotlightSelector('[data-notice-sample], .notice-sample-btn');
        } else if (act === 'sources') {
          window.location.hash = '#/sources';
        }
        return;
      }

      // 2. Close live scan panel
      if (target.closest('[data-demo-scan="close"]')) {
        document.getElementById('sift-live-scan-box')?.remove();
        return;
      }

      // 3. Intercept ALL 「立即核对 / 立即核对全部官网」 clicks so they run the live multi-change scan!
      const tickBtn = target.closest<HTMLElement>('[data-act="tick"]');
      if (tickBtn) {
        event.preventDefault();
        event.stopImmediatePropagation();
        void triggerLiveOfficialScan();
        return;
      }

      // 4. Track step completion & refresh ignored restore bin when user clicks 「暂不考虑」
      const clickedBtn = target.closest<HTMLElement>('button, a');
      const isIgnoreClick =
        !!target.closest('[data-today-action="ignore"], [data-career-act="ignored"], [data-act="ignore"]') ||
        (clickedBtn?.textContent?.trim() === '暂不考虑');
      if (isIgnoreClick) {
        markStepDone('ignore');
        setTimeout(renderIgnoredBin, 220);
        setTimeout(renderIgnoredBin, 700);
      }
      if (target.closest('[data-notice-extract], [data-notice-confirm], [data-notice-sample]')) {
        markStepDone('notice');
      }
    },
    true
  );
}

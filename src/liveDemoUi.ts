// 拾序 SIFT · 在线交互演示版「极简单行导览条 + 紧凑右下黑色巡检浮卡 + 暂不考虑回收区」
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
  return String(s || '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c)
  );
}

let scanning = false;

function injectStyles(): void {
  const prev = document.getElementById('sift-live-demo-style');
  if (prev) prev.remove();
  const style = document.createElement('style');
  style.id = 'sift-live-demo-style';
  style.textContent = `
    /* ===== 1. 与 .view 完全对齐的极简单行体验导览条 ===== */
    #sift-demo-interactive-host {
      max-width: 1080px;
      margin: 8px auto 0;
      padding: 0 34px;
      box-sizing: border-box;
    }
    .sift-tour-strip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.88);
      border: 1px solid rgba(44, 90, 77, 0.16);
      box-shadow: 0 2px 10px rgba(24, 34, 29, 0.04);
      box-sizing: border-box;
    }
    .sift-tour-meta {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      flex-shrink: 0;
      font-size: 12.5px;
      font-weight: 700;
      color: #214036;
      white-space: nowrap;
    }
    .sift-tour-pill {
      font-size: 11px;
      font-weight: 700;
      padding: 1px 7px;
      border-radius: 999px;
      background: #24493c;
      color: #f4f8f5;
      font-variant-numeric: tabular-nums;
    }
    .sift-tour-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .sift-tour-actions::-webkit-scrollbar { display: none; }
    .sift-tour-btn {
      appearance: none;
      border: 1px solid rgba(44, 90, 77, 0.2);
      background: #ffffff;
      color: #24493c;
      border-radius: 8px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .sift-tour-btn:hover {
      border-color: #24493c;
      background: #f1f6f3;
    }
    .sift-tour-btn.primary {
      background: #24493c;
      border-color: #24493c;
      color: #ffffff;
    }
    .sift-tour-btn.primary:hover { background: #1b392e; }
    .sift-tour-btn.is-done {
      border-color: rgba(47, 107, 79, 0.32);
      background: #edf5f0;
      color: #255a42;
    }
    .sift-tour-btn:disabled { opacity: 0.65; cursor: wait; }
    .sift-tour-close {
      appearance: none;
      border: none;
      background: transparent;
      color: #84928c;
      cursor: pointer;
      font-size: 15px;
      line-height: 1;
      padding: 3px 6px;
      border-radius: 6px;
      flex-shrink: 0;
    }
    .sift-tour-close:hover { background: rgba(36, 73, 60, 0.08); color: #214036; }

    /* ===== 2. 紧凑精致的右下角黑色实时巡检浮卡（绝不把主页面顶飞） ===== */
    .sift-live-scan {
      position: fixed;
      right: 22px;
      bottom: 62px;
      z-index: 960;
      width: min(448px, calc(100vw - 32px));
      max-height: min(68vh, 520px);
      display: flex;
      flex-direction: column;
      border-radius: 14px;
      background: rgba(16, 28, 24, 0.97);
      backdrop-filter: blur(12px);
      color: #edf3ef;
      border: 1px solid rgba(140, 232, 178, 0.24);
      box-shadow: 0 18px 48px rgba(8, 17, 14, 0.34), 0 2px 10px rgba(8, 17, 14, 0.16);
      overflow: hidden;
      animation: siftFloatIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes siftFloatIn {
      from { opacity: 0; transform: translateY(12px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .sift-live-scan-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 11px 14px;
      border-bottom: 1px solid rgba(140, 232, 178, 0.14);
      font-size: 12.5px;
      font-weight: 700;
      flex-shrink: 0;
    }
    .sift-live-scan-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .sift-live-scan-left span:last-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sift-live-pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #8ce8b2;
      box-shadow: 0 0 8px rgba(140, 232, 178, 0.85);
      flex-shrink: 0;
      animation: siftPulse 1.1s infinite ease-in-out;
    }
    .sift-live-pulse.done { animation: none; }
    @keyframes siftPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.8); }
    }
    .sift-live-scan-body {
      padding: 10px 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      overflow-y: auto;
    }
    .sift-live-steps {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
    }
    .sift-live-steps.compact {
      display: none;
    }
    .sift-live-step {
      display: flex;
      align-items: baseline;
      gap: 7px;
      padding: 5px 8px;
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.045);
      opacity: 0;
      transform: translateY(4px);
      transition: all 0.22s ease;
    }
    .sift-live-step.show { opacity: 1; transform: translateY(0); }
    .sift-live-step .st-tag {
      font-size: 10.5px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .sift-live-step .st-tag.ok { background: rgba(140, 232, 178, 0.14); color: #8ce8b2; }
    .sift-live-step .st-tag.change { background: rgba(250, 204, 21, 0.2); color: #fde047; }
    .sift-live-step .st-tag.error { background: rgba(248, 113, 113, 0.22); color: #fca5a5; }
    .sift-live-step .st-src { font-weight: 600; color: #f5faf7; flex-shrink: 0; }
    .sift-live-step .st-txt { color: #b7c8c0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .sift-live-results {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .sift-live-card {
      padding: 9px 11px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.055);
      border: 1px solid rgba(140, 232, 178, 0.18);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sift-live-card.kind-deadline { border-color: rgba(250, 204, 21, 0.42); }
    .sift-live-card.kind-error { border-color: rgba(248, 113, 113, 0.42); }
    .sift-live-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .sift-live-card-k { font-size: 11px; color: #8ce8b2; font-weight: 700; }
    .sift-live-card.kind-deadline .sift-live-card-k { color: #fde047; }
    .sift-live-card.kind-error .sift-live-card-k { color: #fca5a5; }
    .sift-live-card-t { font-size: 12.5px; font-weight: 700; color: #ffffff; line-height: 1.38; }
    .sift-live-card-d { font-size: 11.5px; color: #b8cbc1; line-height: 1.45; }
    .sift-live-card-a {
      font-size: 11.5px;
      font-weight: 700;
      color: #8ce8b2;
      text-decoration: none;
      white-space: nowrap;
    }
    .sift-live-card-a:hover { text-decoration: underline; }
    .sift-live-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 4px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .sift-live-mini-btn {
      appearance: none;
      border: 1px solid rgba(140, 232, 178, 0.34);
      background: rgba(140, 232, 178, 0.14);
      color: #e9f9ef;
      border-radius: 7px;
      padding: 4px 10px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      text-decoration: none;
    }
    .sift-live-mini-btn:hover { background: rgba(140, 232, 178, 0.25); }
    .sift-live-mini-btn.ghost {
      border-color: rgba(255, 255, 255, 0.16);
      background: transparent;
      color: #b7c8c0;
    }
    .sift-live-mini-btn.ghost:hover { color: #ffffff; background: rgba(255, 255, 255, 0.08); }

    .sift-spot-ring {
      outline: 2.5px solid #24493c !important;
      outline-offset: 3px;
      box-shadow: 0 0 0 6px rgba(47, 94, 78, 0.18) !important;
      transition: all 0.25s ease;
    }

    /* ===== 3. 与 .view 完全对齐的「暂不考虑」可捡回折叠区 ===== */
    .sift-ignored-wrap {
      max-width: 1080px;
      margin: -48px auto 72px;
      padding: 0 34px;
      box-sizing: border-box;
    }
    .sift-ignored-bin {
      border-radius: 12px;
      background: #faf9f5;
      border: 1px dashed rgba(47, 94, 78, 0.3);
      overflow: hidden;
    }
    .sift-ignored-bin > summary {
      list-style: none;
      cursor: pointer;
      padding: 11px 15px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 13px;
      font-weight: 600;
      color: #2f5246;
      user-select: none;
    }
    .sift-ignored-bin > summary::-webkit-details-marker { display: none; }
    .sift-ignored-bin > summary:hover { background: rgba(47, 94, 78, 0.05); }
    .sift-ignored-pill { display: inline-flex; align-items: center; gap: 6px; }
    .sift-ignored-count {
      background: #24493c;
      color: #ffffff;
      border-radius: 999px;
      padding: 1px 8px;
      font-size: 11.5px;
      font-weight: 700;
    }
    .sift-ignored-hint { font-size: 12px; font-weight: 400; color: #6a7872; }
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
    .sift-ignored-sub { font-size: 12px; color: #6c7a74; margin-top: 2px; }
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
    .sift-restore-btn:hover { background: #24493c; color: #ffffff; }

    /* ===== 4. 手机端深度适配：零溢边、零拥挤 ===== */
    @media (max-width: 720px) {
      #sift-demo-interactive-host {
        padding: 0 14px;
        margin-top: 6px;
      }
      .sift-tour-strip {
        padding: 7px 10px;
        gap: 8px;
      }
      .sift-tour-label { display: none; }
      .sift-live-scan {
        left: 10px;
        right: 10px;
        bottom: 58px;
        width: auto;
        max-height: 60vh;
        border-radius: 14px;
      }
      .sift-ignored-wrap {
        padding: 0 14px;
        margin: -36px auto 84px;
      }
      .sift-ignored-row {
        flex-direction: column;
        align-items: flex-start;
      }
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
    <div class="sift-tour-meta">
      <span class="sift-tour-pill">${count}/3</span>
      <span class="sift-tour-label">体验闭环</span>
    </div>
    <div class="sift-tour-actions">
      <button type="button" class="sift-tour-btn ${done.scan ? 'is-done' : 'primary'}" data-demo-tour="scan" ${scanning ? 'disabled' : ''}>
        ${scanning ? '巡检中…' : done.scan ? '✓ 再模拟变动' : '⚡ 模拟官网变动'}
      </button>
      <button type="button" class="sift-tour-btn ${done.ignore ? 'is-done' : ''}" data-demo-tour="ignore">
        ${done.ignore ? '✓' : '②'} 暂不考虑
      </button>
      <button type="button" class="sift-tour-btn ${done.notice ? 'is-done' : ''}" data-demo-tour="notice">
        ${done.notice ? '✓' : '③'} 群通知拆卡
      </button>
      <button type="button" class="sift-tour-btn" data-demo-tour="sources">
        ◎ 8 个监控官网
      </button>
    </div>
    <button type="button" class="sift-tour-close" data-demo-tour="dismiss" title="收起">×</button>
  `;
}

function markStepDone(key: StepKey): void {
  const done = readDone();
  done[key] = true;
  saveDone(done);
  renderTourStrip();
}

export async function triggerLiveOfficialScan(): Promise<void> {
  if (scanning) return;
  scanning = true;
  renderTourStrip();

  let box = document.getElementById('sift-live-scan-box');
  if (!box) {
    box = document.createElement('aside');
    box.id = 'sift-live-scan-box';
    box.className = 'sift-live-scan';
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }

  const outcome: LiveScanOutcome = runSimulatedOfficialRound();
  const roundLabel =
    outcome.round === 1
      ? '第 1 轮巡检 · 捕获 2 变动 + 1 超时'
      : outcome.round === 2
        ? '第 2 轮巡检 · 捕获 2 处新变动'
        : '第 3 轮巡检 · 无变动静默对照';

  box.innerHTML = `
    <div class="sift-live-scan-head">
      <div class="sift-live-scan-left">
        <span class="sift-live-pulse" id="sift-scan-dot"></span>
        <span id="sift-scan-title">正在逐源巡检 ${outcome.checkedCount} 个官网…</span>
      </div>
      <button type="button" class="sift-live-mini-btn ghost" data-demo-scan="close">收起</button>
    </div>
    <div class="sift-live-scan-body">
      <div class="sift-live-steps" id="sift-scan-steps">
        ${outcome.steps
          .map(
            (st, idx) => `
          <div class="sift-live-step" data-step-idx="${idx}">
            <span class="st-tag ${st.badge}">${st.badge === 'change' ? '发现变动' : st.badge === 'error' ? '超时' : '无变动'}</span>
            <span class="st-src">${esc(st.sourceName)}</span>
            <span class="st-txt">${esc(st.text)}</span>
          </div>`
          )
          .join('')}
      </div>
      <div class="sift-live-results" id="sift-scan-results" hidden></div>
      <div class="sift-live-foot" id="sift-scan-foot" hidden>
        <button type="button" class="sift-live-mini-btn" data-demo-tour="scan">再跑下一轮巡检</button>
        <a class="sift-live-mini-btn ghost" href="#/receipts">查看执行回执 →</a>
      </div>
    </div>
  `;

  const stepNodes = Array.from(box.querySelectorAll<HTMLElement>('.sift-live-step'));
  for (let i = 0; i < stepNodes.length; i++) {
    await new Promise((r) => setTimeout(r, 380));
    stepNodes[i].classList.add('show');
  }
  await new Promise((r) => setTimeout(r, 260));

  const dotEl = document.getElementById('sift-scan-dot');
  if (dotEl) dotEl.classList.add('done');

  const titleEl = document.getElementById('sift-scan-title');
  if (titleEl) titleEl.textContent = roundLabel;

  // Collapse raw scanning log once result cards appear so the floating card stays super crisp & compact!
  const stepsEl = document.getElementById('sift-scan-steps');
  if (stepsEl) stepsEl.classList.add('compact');

  const resEl = document.getElementById('sift-scan-results');
  if (resEl) {
    resEl.hidden = false;
    resEl.innerHTML = outcome.changes
      .map(
        (c) => `
      <div class="sift-live-card kind-${c.kind}">
        <div class="sift-live-card-top">
          <span class="sift-live-card-k">${esc(c.sourceName)}</span>
          <a class="sift-live-card-a" href="${esc(c.href)}">${esc(c.cta)}</a>
        </div>
        <div class="sift-live-card-t">${esc(c.title)}</div>
        <div class="sift-live-card-d">${esc(c.detail)}</div>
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
  const existingWrap = document.getElementById('sift-ignored-wrap');
  const items = getIgnoredOpportunities();

  if (!onOpp || !items.length) {
    existingWrap?.remove();
    return;
  }

  let wrap = existingWrap;
  let box = document.getElementById('sift-ignored-bin') as HTMLDetailsElement | null;
  const wasOpen = box ? box.open : false;
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'sift-ignored-wrap';
    wrap.className = 'sift-ignored-wrap';
    box = document.createElement('details');
    box.id = 'sift-ignored-bin';
    box.className = 'sift-ignored-bin';
    wrap.appendChild(box);
    main.appendChild(wrap);
  }
  if (!box) return;
  box.open = wasOpen;
  box.innerHTML = `
    <summary>
      <span class="sift-ignored-pill">
        <span>已暂不考虑 / 降频列表</span>
        <span class="sift-ignored-count">${items.length}</span>
      </span>
      <span class="sift-ignored-hint">点开随时一键捡回 ▾</span>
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

  const boot = () => {
    renderTourStrip();
    renderIgnoredBin();
    const liveBtn = document.querySelector<HTMLButtonElement>('#live-status [data-act="tick"]');
    if (liveBtn && !liveBtn.dataset.enhanced) {
      liveBtn.dataset.enhanced = '1';
      liveBtn.textContent = '⚡ 模拟官网变动';
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  setTimeout(boot, 800);
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#/receipts/filtered') {
      window.location.hash = '#/receipts';
    }
    setTimeout(renderIgnoredBin, 120);
  });

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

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

      if (target.closest('[data-demo-scan="close"]')) {
        document.getElementById('sift-live-scan-box')?.remove();
        return;
      }

      const tickBtn = target.closest<HTMLElement>('[data-act="tick"]');
      if (tickBtn) {
        event.preventDefault();
        event.stopImmediatePropagation();
        void triggerLiveOfficialScan();
        return;
      }

      const clickedBtn = target.closest<HTMLElement>('button, a');
      const isIgnoreClick =
        !!target.closest('[data-today-action="ignore"], [data-career-act="ignored"], [data-act="ignore"]') ||
        clickedBtn?.textContent?.trim() === '暂不考虑';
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

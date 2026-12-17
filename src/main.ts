// 拾序 SIFT · 纯前端在线演示版启动入口
import { installMockFetch, resetDemoState } from './mockService';
import { installLiveDemoUi } from './liveDemoUi';

// 1. 必须在加载 19 个传统前端脚本前安装纯前端 fetch 拦截器
installMockFetch();
installLiveDemoUi();

// 2. 演示态默认跳过首次阻塞式欢迎弹窗（HR 仍可随时从侧栏「更多 → 上手引导」主动体验 5 步导览）
try {
  if (!localStorage.getItem('sift.guide.welcome.20261125')) {
    localStorage.setItem('sift.guide.welcome.20261125', 'skip');
  }
} catch {
  // ignore storage errors
}

// 3. 默认直达「机会中心」展示真实内容，并提供公网加载期间的路由兜底避免竞态报错
if (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#') {
  window.location.hash = '#/opportunities';
}
if (typeof (window as any).currentRoute !== 'function') {
  (window as any).currentRoute = () => {
    const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    return { name: parts[0] || 'opportunities', arg: parts[1] || null };
  };
}

// 4. 拦截演示卡片中的外链点击（查看原文 / 打开原文 / 官方入口），优雅说明 SIFT 权限边界
document.addEventListener(
  'click',
  (event) => {
    const target = event.target as HTMLElement | null;
    const link = target?.closest?.('a[target="_blank"][href]') as HTMLAnchorElement | null;
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(href)) return;
    // 只拦截演示态外链，向面试官清晰传达「仅辅助筛选与备考，绝不越权代投」原则
    event.preventDefault();
    event.stopImmediatePropagation();
    const toastFn = (window as any).toast;
    if (typeof toastFn === 'function') {
      toastFn('演示态说明：拾序 SIFT 仅辅助筛选与备考，保留人工决策与官方投递，绝不越权代投。', {
        duration: 4200,
      });
    }
  },
  true
);

// 5. 重置演示：桌面右下角，以及手机菜单里的同一动作
function resetDemo(): void {
  resetDemoState();
  window.location.hash = '#/opportunities';
  window.location.reload();
}
document.querySelectorAll('.sift-demo-reset').forEach((btn) => {
  btn.addEventListener('click', resetDemo);
});

// 5b. 手机顶栏：主视图横滑，其余入口收进菜单，避免把「更多」列表留在会裁切 fixed 的滚动容器里
const NARROW_QUERY = '(max-width: 760px)';
const PRIMARY_ROUTES = new Set(['workbench', 'opportunities', 'notices', 'profile']);

function isNarrow(): boolean {
  return window.matchMedia(NARROW_QUERY).matches;
}

function placeMobileMenu(): void {
  const list = document.getElementById('nav-more-list');
  const sheet = document.getElementById('mobile-sheet');
  const more = document.getElementById('nav-more');
  if (!list || !sheet || !more) return;
  if (isNarrow()) {
    if (list.parentElement !== sheet) sheet.appendChild(list);
  } else if (list.parentElement !== more) {
    more.appendChild(list);
  }
}

function closeMobileMenu(): void {
  const box = document.getElementById('nav-more');
  if (!box?.classList.contains('open')) return;
  box.classList.remove('open');
  document.getElementById('nav-more-btn')?.setAttribute('aria-expanded', 'false');
  document.getElementById('mobile-menu-trigger')?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('mobile-nav-open');
}

function currentRouteName(): string {
  const name = (location.hash || '#/opportunities').replace(/^#\//, '').split(/[/?]/)[0] || 'opportunities';
  return name === 'contests' ? 'opportunities' : name;
}

function syncMobileRouteChip(): void {
  const trigger = document.getElementById('mobile-menu-trigger');
  trigger?.classList.toggle('has-active', !PRIMARY_ROUTES.has(currentRouteName()));
}

function scrollActiveTab(): void {
  if (!isNarrow()) return;
  const nav = document.querySelector<HTMLElement>('.rail > .nav');
  const active = nav?.querySelector<HTMLElement>(':scope > a.active');
  if (!nav || !active) return;
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  const pad = 6;
  if (activeRect.left < navRect.left + pad) {
    nav.scrollBy({ left: activeRect.left - navRect.left - pad });
  } else if (activeRect.right > navRect.right - pad) {
    nav.scrollBy({ left: activeRect.right - navRect.right + pad });
  }
}

placeMobileMenu();
syncMobileRouteChip();
window.addEventListener('resize', () => {
  placeMobileMenu();
  if (!isNarrow()) document.body.classList.remove('mobile-nav-open');
  syncMobileRouteChip();
});
window.addEventListener('hashchange', () => {
  syncMobileRouteChip();
  window.setTimeout(scrollActiveTab, 80);
});
window.setTimeout(scrollActiveTab, 600);
document.addEventListener('click', (event) => {
  if (!isNarrow() || !document.body.classList.contains('mobile-nav-open')) return;
  const target = event.target as Element | null;
  if (!target) return;
  if (target.closest('#nav-more-list, #mobile-menu-trigger, #nav-more-btn')) return;
  closeMobileMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMobileMenu();
});

// 6. 按 SIFT v2.1.15 原版精确顺序依次加载 19 个界面模块脚本
const LEGACY_SCRIPTS = [
  'action-view.js',
  'result-views.js',
  'contest-view.js',
  'user-profile.js',
  'system-monitor-view.js',
  'dossier-view.js',
  'activity-view.js',
  'today-view.js',
  'career-view.js',
  'job-platform-view.js',
  'opportunity-view.js',
  'local-workspace.js',
  'guided-tour.js',
  'touxian-ui.js',
  'runtime-status.js',
  'opportunity-organizer.js',
  'app.js',
  'ui-affordances.js',
  'compact-card-layout.js',
];

async function bootLegacyUi() {
  for (const file of LEGACY_SCRIPTS) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL(`./legacy/${file}`, window.location.href).href;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`加载演示脚本失败: ${file}`));
      document.body.appendChild(s);
    });
  }
}

void bootLegacyUi().then(() => {
  const w = window as unknown as { render?: (...args: unknown[]) => unknown };
  const orig = w.render;
  if (typeof orig === 'function') {
    w.render = async function (...args: unknown[]) {
      const result = await orig.apply(this, args);
      syncMobileRouteChip();
      scrollActiveTab();
      return result;
    };
  }
  syncMobileRouteChip();
  scrollActiveTab();
}).catch((err) => {
  console.error('[SIFT Demo] 启动失败:', err);
  const view = document.getElementById('view');
  if (view) {
    view.innerHTML = `<div class="panel"><div class="panel-body"><strong>演示版加载遇到异常</strong><p>${String(
      err?.message || err
    )}</p></div></div>`;
  }
});

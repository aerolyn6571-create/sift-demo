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

// 5. 绑定右下角「重置演示」按钮
const resetBtn = document.getElementById('sift-demo-reset');
if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    resetDemoState();
    window.location.hash = '#/opportunities';
    window.location.reload();
  });
}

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

void bootLegacyUi().catch((err) => {
  console.error('[SIFT Demo] 启动失败:', err);
  const view = document.getElementById('view');
  if (view) {
    view.innerHTML = `<div class="panel"><div class="panel-body"><strong>演示版加载遇到异常</strong><p>${String(
      err?.message || err
    )}</p></div></div>`;
  }
});

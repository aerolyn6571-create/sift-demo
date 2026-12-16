// 拾序 SIFT · 纯前端 fetch 拦截与状态管理引擎（零后端、localStorage 持久化）
import {
  createInitialDemoState,
  GOVERNANCE_DATA,
  NOTICE_SAMPLES,
  TODAY_STR,
  type DemoState,
} from './mockData';

const STORAGE_KEY = 'sift.demo.state.v3';

let state: DemoState = loadDemoState();

function loadDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.jobs) && Array.isArray(parsed.sources)) {
        return {
          feedBatchIndex: 1,
          feedOffset: 0,
          tasteWeights: {},
          ...parsed,
        } as DemoState;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createInitialDemoState();
}

function saveDemoState(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function resetDemoState(): void {
  state = createInitialDemoState();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('sift.demo.tour.done.v2');
    sessionStorage.removeItem('sift.demo.tour.dismiss.v2');
    localStorage.removeItem('sift.opportunity.presentation.v1');
    sessionStorage.removeItem('sift.opportunity.folds');
  } catch {
    // ignore
  }
  saveDemoState();
}

export interface IgnoredOpportunityItem {
  kind: 'career' | 'contest';
  id: string;
  title: string;
  subtitle: string;
  ignoredAt: string;
}

export function getIgnoredOpportunities(): IgnoredOpportunityItem[] {
  const out: IgnoredOpportunityItem[] = [];
  for (const job of state.jobs) {
    const saved = state.attentionActions[`career:${job.id}`];
    if (saved?.ignoredAt) {
      out.push({
        kind: 'career',
        id: job.id,
        title: job.title,
        subtitle: [job.company, job.location, job.salary].filter(Boolean).join(' · '),
        ignoredAt: saved.ignoredAt,
      });
    }
  }
  for (const c of state.contests) {
    const saved = state.attentionActions[`contest:${c.id}`];
    if (saved?.ignoredAt) {
      out.push({
        kind: 'contest',
        id: c.id,
        title: c.analysis?.title || c.title,
        subtitle: c.sourceName || '竞赛目录',
        ignoredAt: saved.ignoredAt,
      });
    }
  }
  return out.sort((a, b) => Date.parse(b.ignoredAt) - Date.parse(a.ignoredAt));
}

export function restoreIgnoredOpportunity(kind: 'career' | 'contest', id: string): string {
  const key = `${kind}:${id}`;
  const cur = state.attentionActions[key];
  const item = (kind === 'career' ? state.jobs : state.contests).find((x) => x.id === id);
  const title = item?.analysis?.title || item?.title || id;
  if (cur) {
    cur.ignoredAt = null;
    state.attentionActions[key] = cur;
    addReceipt('恢复查看', 'restore', `已从「暂不考虑」捡回「${title}」，并清零同类降频计数。`, {
      status: 'changed',
      changed: true,
      findings: 0,
    });
    saveDemoState();
  }
  return title;
}

function addReceipt(
  sourceName: string,
  kind: string,
  summary: string,
  opts: {
    sourceId?: string;
    status?: 'changed' | 'unchanged' | 'fetch_failed' | 'batch' | 'baseline' | 'ok' | 'error';
    trigger?: 'manual' | 'scheduled';
    changed?: boolean;
    addedCount?: number;
    removedCount?: number;
    findings?: number;
    notifyOk?: boolean;
    aiUsed?: boolean;
    aiModel?: string;
    error?: string;
    boundary?: string;
  } = {}
): void {
  const now = new Date().toISOString();
  const normalizedStatus =
    opts.status === 'ok'
      ? opts.changed === false
        ? 'unchanged'
        : 'changed'
      : opts.status === 'error'
        ? 'fetch_failed'
        : opts.status || (opts.changed === false ? 'unchanged' : 'changed');
  state.receipts.unshift({
    runId: `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sourceId: opts.sourceId || kind,
    sourceName,
    kind,
    trigger: opts.trigger || 'manual',
    status: normalizedStatus,
    changed: opts.changed ?? normalizedStatus === 'changed',
    addedCount: opts.addedCount ?? (normalizedStatus === 'changed' ? 1 : 0),
    removedCount: opts.removedCount ?? 0,
    findings: opts.findings ?? (normalizedStatus === 'changed' ? 1 : 0),
    notify: opts.notifyOk ? { ok: true } : null,
    aiUsed: opts.aiUsed ?? normalizedStatus === 'changed',
    aiModel: opts.aiModel ?? (normalizedStatus === 'changed' ? 'Built-in AI' : ''),
    summary,
    error: opts.error || null,
    startedAt: now,
    endedAt: now,
    durationMs: Math.floor(240 + Math.random() * 680),
    boundary: opts.boundary || '仅限本机演示状态更新，未执行任何外部代投或越权写入',
  });
  if (state.receipts.length > 60) state.receipts.length = 60;
}

function isoOffsetDaysLocal(days: number): string {
  return new Date(Date.now() + days * 86400_000 + 8 * 3600_000).toISOString().slice(0, 10);
}

export interface LiveChangeItem {
  id: string;
  kind: 'deadline' | 'job' | 'error' | 'silent';
  sourceName: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
}

export interface LiveScanOutcome {
  round: number;
  checkedCount: number;
  changes: LiveChangeItem[];
  steps: Array<{ sourceName: string; badge: 'ok' | 'change' | 'error'; text: string }>;
  silentOnly: boolean;
}

export function runSimulatedOfficialRound(): LiveScanOutcome {
  const now = new Date().toISOString();
  const today = TODAY_STR();
  state.lastTickAt = now;
  state.tickCount += 1;
  state.simulationRound = ((state.simulationRound || 0) % 3) + 1;
  const round = state.simulationRound;

  for (const s of state.sources) {
    s.lastCheckAt = now;
    if (s.health === 'ok') s.lastSuccessAt = now;
  }

  const changes: LiveChangeItem[] = [];
  const steps: Array<{ sourceName: string; badge: 'ok' | 'change' | 'error'; text: string }> = [];
  const school = state.profile.school || '本校';

  if (round === 1) {
    const d2 = isoOffsetDaysLocal(2);
    // Change 1: 大创截止突发提前 + 新增签字页 PDF 要求
    const ncss = state.sources.find((s) => s.id === 'src-ncss');
    if (ncss) {
      ncss.extraction = {
        status: 'ready',
        at: now,
        note: '⚡ 刚刚检测到 1 处重要变动（截止日期提前 + 新增签名页要求）',
        items: [
          {
            title: `【刚刚变动】2026 大创校级立项院系初审提前至 ${d2} 17:00，新增指导教师手写签字 PDF 要求`,
            url: 'https://cy.ncss.cn/demo-change-r1',
            kinds: ['紧急变更', '截止提前'],
            publishedAt: today,
            opportunityLabel: '⚡ 截止提前至 2 天后',
            bodyRead: true,
          },
          ...(ncss.extraction?.items || []).filter((x: any) => !String(x.title).includes('刚刚变动')),
        ],
      };
    }

    const dachuang = state.contests.find((c) => c.id === 'contest-dachuang') || state.contests[0];
    if (dachuang) {
      dachuang.days = 2;
      dachuang.deadline = { date: d2, raw: `${d2} 17:00（官网刚提前）` };
      dachuang.analysis = {
        ...(dachuang.analysis || {}),
        reason: `⚡ 刚刚巡检发现官网更新：院系初审截止由 5 天后提前至 ${d2} 17:00，且新增「须附指导教师手写签字扫描页 PDF」要求！`,
      };
      state.attentionActions[`contest:${dachuang.id}`] = {
        ...(state.attentionActions[`contest:${dachuang.id}`] || {}),
        followed: true,
        watched: true,
        ignoredAt: null,
        progressDay: today,
        preparationId: `prep-live-r1-${Date.now().toString(36)}`,
        acknowledged: [],
        watchState: {
          lastCheckAt: now,
          timeline: { label: `⚡ 刚刚检测到官网变动：初审截止提前至 ${d2} 17:00` },
        },
        steps: { s1: { checked: false }, s2: { checked: false }, s3: { checked: false } },
      };
    }

    // Add urgent notice banner so top reminder bar lights up immediately
    if (!state.noticeItems.some((n) => n.id === 'notice-live-r1')) {
      state.noticeItems.unshift({
        id: 'notice-live-r1',
        title: '⚡ 官网变动：2026 大创院系初审提前 3 天（新增导师签字 PDF）',
        source: '全国大学生创业服务网 · 自动巡检捕获',
        status: 'custody',
        forceToday: true,
        deadline: { date: d2, time: '17:00', raw: `${d2} 17:00` },
        daysUntilDeadline: 2,
        remindDate: today,
        channel: '学院双创邮箱 dachuang@edu.cn（PDF 含导师签字页）',
        links: ['https://cy.ncss.cn/'],
        keyHighlights: [
          `⚡ 官网变动对比：原截止 ${isoOffsetDaysLocal(5)} → 新截止 ${d2} 17:00（提前 3 天）`,
          '⚠️ 新增硬要求：申报书末页必须附指导教师手写签字扫描件，缺页直接退回',
        ],
        rawText: `官网变动监测捕获：2026 年大创校级立项院系初审截止提前至 ${d2} 17:00，并新增指导教师手写签字扫描页 PDF 要求。`,
        createdAt: now,
        confirmedAt: now,
        completedAt: null,
      });
    }

    // Change 2: High-match remote AI job newly discovered
    if (!state.jobs.some((j) => j.id === 'job-live-new-1')) {
      state.jobs.unshift({
        id: 'job-live-new-1',
        title: '⚡ [刚巡检发现] AI 产品体验与评测实习生（大模型应用 · 远程）',
        company: '星尘智能 · AI Agent 产品团队',
        location: '远程办公 · 不限城市',
        salary: '220-300元/天（支持远程转正）',
        sourceId: 'platform-shixiseng',
        sourceName: '实习僧 · 刚刚巡检发现',
        url: 'https://www.shixiseng.com/intern/demo-live-ai-pm',
        publishedAt: today,
        body: '【工作内容】\n1. 深度体验公司 AI 工作流产品，梳理真实用户卡点并输出交互体验优化方案。\n2. 搭建核心场景评测集，对比多模型输出质量，推动产品迭代。\n3. 协助撰写产品更新日志与小红书/即刻产品体验案例。\n【任职要求】\n本科在校生（大一至大三均可，专业不限），有独立 AI 作品集或在线 Demo 优先，每周可远程投入 3 天以上。',
        relevance: {
          tier: { tier: 'fit', label: '⚡ 刚刚巡检发现 · 高度匹配', note: '刚刚由后台巡检新捕获：明确欢迎有独立 AI 作品集的低年级学生，支持远程' },
          matchedCities: ['远程'],
          remoteHit: true,
          matches: ['AI产品', '交互体验', '用户研究', '远程'],
          directionHits: 4,
          cityMatch: true,
        },
        ai: {
          reason: '这是刚刚巡检捕获的新上架远程高匹配岗位：不限年级、明确写着「有独立 AI 作品集或在线 Demo 优先」，你的拾序 SIFT 项目直接对口核心考察点。',
          profileQuotes: ['关注方向：AI产品、内容运营、市场调研', '偏好：远程优先 · 正在打磨独立 AI 工作台作品'],
          gaps: ['建议随简历附上 70 秒交互体验视频 + 在线 Demo 链接，能直接拉开与普通简历的差距。'],
          todaySteps: [
            '把「拾序 SIFT」的 3 个核心交互设计决策（反焦虑降噪、群通知拆卡、权限边界）整理成 1 页产品复盘。',
            '准备好在线 Demo 链接与体验视频，核对官方渠道在招状态后由本人自主投递。',
            '预设 2 个面试高频追问：为什么不做自动代投？无后端 Demo 如何验证核心价值？',
          ],
          todaySummary: '刚刚巡检捕获的高匹配 AI 产品远程岗，极度看重独立 AI 作品集与体验洞察。',
        },
        skillBreakdown: {
          skills: [
            { label: 'AI 产品体验拆解', priority: 'required', description: '从真实使用链路发现体验卡点并输出可落地改版方案', quote: '梳理真实用户卡点并输出交互体验优化方案' },
            { label: 'AI 评测与迭代', priority: 'required', description: '构造核心场景用例对比模型表现，反哺 Prompt 与交互', quote: '搭建核心场景评测集，对比多模型输出质量' },
            { label: 'AI 工具工作流', priority: 'required', description: '熟悉主流大模型工具并有独立落地作品', quote: '有独立 AI 作品集或在线 Demo 优先' },
          ],
          note: '刚刚由巡检引擎自动解析提炼。',
        },
        assessment: { eligible: true, state: 'ok', conditions: [], notes: [] },
      });
    }

    // Ensure timeout source is in error state for transparent failure demonstration
    const badSrc = state.sources.find((s) => s.id === 'src-gba-timeout');
    if (badSrc) {
      badSrc.health = 'error';
      badSrc.error = 'Request timeout after 15000ms（演示异常源：可点击「一键重试全部异常」体验自动恢复）';
      badSrc.lastError = '对方网站响应超时（15000ms），本次未读取完成；可前往「异常与重试」一键恢复。';
    }

    addReceipt('省级学科竞赛联合信息网（示例异常源）', 'source-check', '读取超时（15000ms），已显式暴露异常并保留重试入口，绝不伪装成“无变化”。', {
      sourceId: 'src-gba-timeout',
      status: 'fetch_failed',
      trigger: 'manual',
      changed: false,
      findings: 0,
      aiUsed: false,
      error: 'Request timeout after 15000ms',
    });
    addReceipt('实习僧公开实习频道（按画像精选）', 'career-scan', '⚡ 发现 1 条高匹配远程新岗《AI 产品体验与评测实习生（220-300/天）》，已置顶到机会中心。', {
      sourceId: 'src-shixiseng',
      status: 'changed',
      trigger: 'manual',
      addedCount: 5,
      removedCount: 0,
      findings: 1,
      notifyOk: true,
    });
    addReceipt('全国大学生创业服务网（国创赛/大创）', 'source-check', `⚡ 发现高风险变动：2026 大创初审截止提前至 ${d2} 17:00 且新增导师签字 PDF 要求，已自动顶入「今天要做」。`, {
      sourceId: 'src-ncss',
      status: 'changed',
      trigger: 'manual',
      addedCount: 3,
      removedCount: 1,
      findings: 1,
      notifyOk: true,
    });
    addReceipt(`（本轮汇总）${state.sources.length} 个监控官网`, 'batch', `本轮手动核对 ${state.sources.length} 个官网：发现 2 处重要变动（大创截止提前 + 新 AI 远程岗）、1 个超时异常，其余无变动静默跳过。`, {
      sourceId: 'batch',
      status: 'batch',
      trigger: 'manual',
      addedCount: 8,
      removedCount: 1,
      findings: 2,
      notifyOk: true,
    });

    steps.push(
      { sourceName: `${school}教务处通知公告`, badge: 'ok', text: '哈希一致 · 无变动（静默跳过）' },
      { sourceName: '全国大学生创业服务网', badge: 'change', text: `⚡ 发现变动：大创初审截止提前至 ${d2}，新增签字页 PDF` },
      { sourceName: '实习僧 AI 精选频道', badge: 'change', text: '⚡ 发现新岗：AI 产品体验与评测实习生（远程 220-300/天）' },
      { sourceName: '省级学科竞赛联合信息网', badge: 'error', text: '⚠️ 读取超时 15s · 已转入「异常与重试」待恢复' }
    );
    changes.push(
      {
        id: 'chg-r1-1',
        kind: 'deadline',
        sourceName: '全国大学生创业服务网',
        title: `2026 大创初审截止提前至 ${d2} 17:00`,
        detail: '新增硬要求：申报书末页必须附指导教师手写签字 PDF。已自动顶入「今天要做」与顶部提醒！',
        href: '#/workbench',
        cta: '去「今天要做」处理 →',
      },
      {
        id: 'chg-r1-2',
        kind: 'job',
        sourceName: '实习僧公开频道',
        title: '新上架高匹配远程岗：AI 产品体验与评测实习生',
        detail: '220-300元/天 · 不限年级 · 明确欢迎有独立 AI 作品集的学生，已置顶到「机会中心」！',
        href: '#/opportunities',
        cta: '去「机会中心」看 AI 解读 →',
      },
      {
        id: 'chg-r1-3',
        kind: 'error',
        sourceName: '省级学科竞赛联合信息网',
        title: '读取超时（15000ms）· 失败透明不吞错',
        detail: '未伪装成“无变化”，已完整写入红色失败回执并提供一键重试恢复入口。',
        href: '#/system',
        cta: '去「异常与重试」体验恢复 →',
      }
    );
  } else if (round === 2) {
    const d3 = isoOffsetDaysLocal(3);
    const cssc = state.sources.find((s) => s.id === 'src-cssc');
    if (cssc) {
      cssc.extraction = {
        status: 'ready',
        at: now,
        note: '⚡ 刚刚检测到校赛答辩时间表与 PPT 提交截止更新',
        items: [
          {
            title: `【刚刚变动】第十六届正大杯市调大赛校赛答辩 PPT 提交截止 ${d3} 20:00`,
            url: 'https://www.china-cssc.org/demo-change-r2',
            kinds: ['赛程变动', '材料提交'],
            publishedAt: today,
            opportunityLabel: '⚡ 3 天后截止',
            bodyRead: true,
          },
          ...(cssc.extraction?.items || []).filter((x: any) => !String(x.title).includes('刚刚变动')),
        ],
      };
    }

    if (!state.noticeItems.some((n) => n.id === 'notice-live-r2')) {
      state.noticeItems.unshift({
        id: 'notice-live-r2',
        title: '⚡ 官网变动：正大杯市调大赛公布校赛答辩时间与 PPT 截止',
        source: '全国市调大赛官网 · 自动巡检捕获',
        status: 'custody',
        forceToday: true,
        deadline: { date: d3, time: '20:00', raw: `${d3} 20:00` },
        daysUntilDeadline: 3,
        remindDate: today,
        channel: '校赛组委会指定网盘与报名系统同步提交',
        links: ['https://www.china-cssc.org/'],
        keyHighlights: [
          `⚡ 官网新公告：校赛答辩 PPT（16:9 PDF 版）须于 ${d3} 20:00 前上传`,
          '⚠️ 避坑：超时未传视为自动放弃答辩资格，每组展示限时 6 分钟',
        ],
        rawText: `正大杯市调大赛官网刚刚发布校赛答辩时间表：各参赛队须于 ${d3} 20:00 前上传 16:9 PDF 答辩稿。`,
        createdAt: now,
        confirmedAt: now,
        completedAt: null,
      });
    }

    if (!state.jobs.some((j) => j.id === 'job-live-new-2')) {
      state.jobs.unshift({
        id: 'job-live-new-2',
        title: '⚡ [刚巡检发现] 海外 AI 商业分析与市场研究实习生（欧洲外企 · 远程）',
        company: 'NordicPulse AI · 亚太增长团队',
        location: '全远程 · 上海/深圳/香港优先',
        salary: '200-280元/天（英语工作环境）',
        sourceId: 'platform-shixiseng',
        sourceName: '实习僧 · 刚刚巡检发现',
        url: 'https://www.shixiseng.com/intern/demo-live-eu-ba',
        publishedAt: today,
        body: '【工作内容】\n1. 调研欧美与亚太 AI 效率工具竞品定价、增长漏斗与用户反馈。\n2. 用结构化图表输出双周市场研究简报，支持欧洲总部产品决策。\n【任职要求】\n本科在校生，英语读写流畅，对商业分析、AI 产品与海外运营有热情，支持每周远程 3-4 天。',
        relevance: {
          tier: { tier: 'fit', label: '⚡ 刚刚巡检发现 · 国际化远程', note: '欧洲外企背景 + 远程办公 + 商业分析与 AI 竞品研究方向完全契合' },
          matchedCities: ['远程', '上海', '深圳'],
          remoteHit: true,
          matches: ['市场调研', 'AI产品', '商业分析', '海外运营'],
          directionHits: 4,
          cityMatch: true,
        },
        ai: {
          reason: '刚刚巡检捕获的欧洲外企远程研究岗：兼顾 AI 产品竞品拆解、商业分析与国际化英语工作流，非常契合你的长期外企发展目标。',
          profileQuotes: ['关注方向：AI产品、市场调研', '偏好：远程友好、注重真实业务产出'],
          gaps: ['面试可能涉及 5 分钟英文自我介绍与 1 个海外 AI 产品竞品分析案例。'],
          todaySteps: [
            '选 1 款海外 AI 效率产品（如 Linear / Notion AI），做一页英文版《核心卖点 + 定价拆解》。',
            '准备 90 秒英文项目介绍，重点讲清楚你独立从 0 到 1 设计「拾序 SIFT」的痛点验证过程。',
            '核对官方投递渠道并由本人自主投递。',
          ],
          todaySummary: '刚捕获的欧洲外企远程 AI 商业分析实习，兼顾商业洞察与英语实战。',
        },
        skillBreakdown: {
          skills: [
            { label: '市场调研与洞察', priority: 'required', description: '海外竞品定价、增长策略与用户反馈拆解', quote: '调研欧美与亚太 AI 效率工具竞品定价与增长漏斗' },
            { label: '商业分析与图表表达', priority: 'required', description: '将零散信息转化为高层可读的结构化结论', quote: '输出双周市场研究简报，支持总部产品决策' },
            { label: '英语读写与跨文化沟通', priority: 'required', description: '阅读英文一手资料与日常英文文档协作', quote: '英语读写流畅，欧洲总部协作环境' },
          ],
          note: '刚刚由巡检引擎自动解析提炼。',
        },
        assessment: { eligible: true, state: 'ok', conditions: [], notes: [] },
      });
    }

    addReceipt('全国大学生市场调查与分析大赛官网', 'source-check', `⚡ 发现新变动：公布校赛答辩时间表，PPT 提交截止 ${d3} 20:00，已推送提醒。`, {
      sourceId: 'src-cssc',
      status: 'changed',
      trigger: 'manual',
      addedCount: 2,
      removedCount: 0,
      findings: 1,
      notifyOk: true,
    });
    addReceipt('实习僧公开实习频道（按画像精选）', 'career-scan', '⚡ 发现新岗：《海外 AI 商业分析与市场研究实习生（欧洲外企 · 远程）》，已置顶到机会中心。', {
      sourceId: 'src-shixiseng',
      status: 'changed',
      trigger: 'manual',
      addedCount: 4,
      removedCount: 0,
      findings: 1,
      notifyOk: true,
    });
    addReceipt(`（本轮汇总）${state.sources.length} 个监控官网`, 'batch', `第 2 轮核对完成：新增 2 处重要变动（正大杯答辩截止 + 外企 AI 商业分析远程岗），已全部留痕。`, {
      sourceId: 'batch',
      status: 'batch',
      trigger: 'manual',
      addedCount: 6,
      removedCount: 0,
      findings: 2,
      notifyOk: true,
    });

    steps.push(
      { sourceName: `${school}创新创业学院`, badge: 'ok', text: '哈希一致 · 无变动（静默跳过）' },
      { sourceName: '全国市调大赛官网（正大杯）', badge: 'change', text: `⚡ 发现变动：公布校赛答辩时间表，PPT 截止 ${d3} 20:00` },
      { sourceName: '实习僧 AI 精选频道', badge: 'change', text: '⚡ 发现新岗：欧洲外企 AI 商业分析实习生（全远程）' },
      { sourceName: '计算机设计大赛官网', badge: 'ok', text: '哈希一致 · 无变动（静默跳过）' }
    );
    changes.push(
      {
        id: 'chg-r2-1',
        kind: 'deadline',
        sourceName: '全国市调大赛官网（正大杯）',
        title: `公布校赛答辩时间表 · PPT 截止 ${d3} 20:00`,
        detail: '须提交 16:9 PDF 答辩稿，超时视为放弃。已自动推送到「今天要做」与顶部提醒条！',
        href: '#/workbench',
        cta: '去「今天要做」看提醒 →',
      },
      {
        id: 'chg-r2-2',
        kind: 'job',
        sourceName: '实习僧公开频道',
        title: '新上架外企远程岗：AI 商业分析与市场研究实习生',
        detail: '200-280元/天 · 欧洲外企团队 · 全远程，已置顶到「机会中心」！',
        href: '#/opportunities',
        cta: '去「机会中心」查看 →',
      }
    );
  } else {
    // Round 3: Anti-anxiety silent round — proves SIFT does NOT spam when nothing changed!
    addReceipt(`（本轮汇总）${state.sources.length} 个监控官网`, 'batch', `本轮巡检 ${state.sources.length} 个官网均无实质变化：静默留痕、不弹多余提醒，避免打扰你。`, {
      sourceId: 'batch',
      status: 'unchanged',
      trigger: 'manual',
      changed: false,
      addedCount: 0,
      removedCount: 0,
      findings: 0,
      aiUsed: false,
    });
    steps.push(
      { sourceName: `${school}教务处 / 双创学院`, badge: 'ok', text: '正文指纹一致 · 无变化' },
      { sourceName: '全国大创网 / 市调大赛官网', badge: 'ok', text: '正文指纹一致 · 无变化' },
      { sourceName: '实习僧 AI 精选频道', badge: 'ok', text: '暂无新增高匹配岗位 · 静默留痕' }
    );
    changes.push({
      id: 'chg-r3-silent',
      kind: 'silent',
      sourceName: '反焦虑降噪对照',
      title: '本轮全部官网无实质变动 · 静默留痕不打扰',
      detail: '拾序的核心原则：有变动立刻推给你，没变动绝不制造红点焦虑，只把本次巡检写入回执可查。',
      href: '#/receipts',
      cta: '去「执行回执」核对记录 →',
    });
  }

  saveDemoState();
  return {
    round,
    checkedCount: state.sources.length,
    changes,
    steps,
    silentOnly: round === 3,
  };
}

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const target = Date.parse(`${dateStr}T00:00:00+08:00`);
  const today = Date.parse(`${TODAY_STR()}T00:00:00+08:00`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return null;
  return Math.round((target - today) / 86400_000);
}

function defaultStepsForItem(kind: string, item: any): Array<{ id: string; text: string }> {
  if (kind === 'career' && Array.isArray(item.ai?.todaySteps) && item.ai.todaySteps.length) {
    return item.ai.todaySteps.map((text: string, idx: number) => ({ id: `s${idx + 1}`, text }));
  }
  const title = item.analysis?.title || item.title || '该机会';
  const grade = state.profile.grade || '在校';
  if (kind === 'career') {
    const topSkills = (item.skillBreakdown?.skills || []).slice(0, 2).map((s: any) => s.label).join('、') || '核心能力';
    return [
      { id: 's1', text: `对照「${title}」JD，梳理你在 ${topSkills} 上已有的作品或可快速补齐的小练习。` },
      { id: 's2', text: `核对是否接受${grade}年级及每周到岗/远程安排，未注明条件先标为待确认。` },
      { id: 's3', text: '准备 1 页针对该岗位的作品亮点摘要，确认官方在招状态后由本人自主投递。' },
    ];
  }
  return [
    { id: 's1', text: `通读「${title}」官方通知原文，核对参赛资格、跨院组队与指导教师要求。` },
    { id: 's2', text: '对照截止日期倒排 3 个里程碑（选题定稿 → 材料润色 → PDF 最终核对）。' },
    { id: 's3', text: '确认提交渠道与文件命名规范，提前 24 小时由本人登录官网完成报名。' },
  ];
}

function buildNoticeCustodyPayload() {
  const today = TODAY_STR();
  const pending: any[] = [];
  const due: any[] = [];
  const custody: any[] = [];
  const completed: any[] = [];

  for (const raw of state.noticeItems) {
    const item = {
      ...raw,
      daysUntilDeadline: raw.deadline?.date ? daysUntil(raw.deadline.date) : null,
    };
    if (item.status === 'completed') {
      completed.push(item);
    } else if (item.status === 'pending') {
      pending.push(item);
    } else {
      const isDue =
        item.forceToday ||
        (item.remindDate && item.remindDate <= today) ||
        (item.daysUntilDeadline !== null && item.daysUntilDeadline <= 2);
      if (isDue) due.push(item);
      else custody.push(item);
    }
  }

  const inAppReminders = due.map((x) => ({
    id: x.id,
    title: x.title,
    deadline: x.deadline,
    daysUntilDeadline: x.daysUntilDeadline,
    channel: x.channel,
    source: x.source,
  }));

  return {
    today,
    pending,
    due,
    custody,
    completed,
    inAppReminders,
    samples: NOTICE_SAMPLES,
    counts: {
      pending: pending.length,
      due: due.length,
      custody: custody.length,
      completed: completed.length,
    },
  };
}

function buildTodayPayload() {
  const today = TODAY_STR();
  const items: any[] = [];
  const watching: any[] = [];
  const completed: any[] = [];

  const allEntries: Array<{ kind: 'career' | 'contest'; item: any }> = [
    ...state.jobs.map((item) => ({ kind: 'career' as const, item })),
    ...state.contests.map((item) => ({ kind: 'contest' as const, item })),
  ];

  for (const { kind, item } of allEntries) {
    const key = `${kind}:${item.id}`;
    const saved = state.attentionActions[key];
    if (!saved) continue;
    if (saved.ignoredAt) continue;

    const baseSteps = defaultStepsForItem(kind, item);
    const steps = baseSteps.map((s) => ({
      ...s,
      checked: !!saved.steps?.[s.id]?.checked,
    }));
    const allChecked = steps.length > 0 && steps.every((s) => s.checked);
    const inToday = saved.preparationId
      ? !saved.acknowledged?.includes(`manual:${saved.preparationId}`)
      : saved.progressDay === today;

    const entry = {
      id: key,
      kind,
      itemId: item.id,
      scope: kind === 'career' ? '实习' : '竞赛',
      sourceName: item.company || item.sourceName || '',
      title: item.analysis?.title || item.title,
      url: item.url,
      watched: saved.watched === true,
      timeline: saved.watchState?.timeline || {
        label: kind === 'career' ? '在招中 · 后台持续盯盘' : '时间已同步 · 持续监控中',
      },
      watchStatus: saved.watchState || { lastCheckAt: state.lastTickAt },
      deadline:
        item.deadline?.date
          ? { ...item.deadline, days: daysUntil(item.deadline.date) ?? item.days ?? 10 }
          : null,
      reasons: inToday
        ? [{ type: 'manual', label: '你主动加入的准备清单' }]
        : saved.watched
          ? [{ type: 'watch', label: '后台静默盯盘中' }]
          : [],
      aiSummary: item.ai?.todaySummary || item.analysis?.personalFit?.reason || '',
      aiCustomized: true,
      steps,
    };

    if (allChecked) {
      completed.push(entry);
      if (saved.watched) watching.push(entry);
    } else if (inToday) {
      items.push(entry);
    } else if (saved.watched) {
      watching.push(entry);
    }
  }

  const failedSources = state.sources.filter((s) => s.enabled !== false && s.health === 'error');
  if (failedSources.length) {
    items.push({
      id: 'source-failures:all',
      kind: 'source-failures',
      itemId: 'all',
      scope: '官网监控',
      title: `${failedSources.length} 个监控官网读取异常`,
      sources: failedSources,
      reasons: [{ type: 'error', label: '需要重试或前往官网核实' }],
      steps: [],
    });
  }

  return {
    items,
    watching,
    completed,
    attention: { actions: state.attentionActions },
    noticeCustody: buildNoticeCustodyPayload(),
    reading: {
      indexed: state.localLoaded ? state.localDocs.length : 0,
      registered: state.localLoaded ? state.localDocs.length : 0,
    },
    retryBatch: null,
    legacyCandidates: [],
  };
}

function computeSkillOverview(jobs: any[]) {
  const map = new Map<string, { label: string; count: number; description: string }>();
  const active = jobs.filter((j) => !state.attentionActions[`career:${j.id}`]?.ignoredAt);
  for (const job of active) {
    const seen = new Set<string>();
    for (const s of job.skillBreakdown?.skills || []) {
      if (seen.has(s.label)) continue;
      seen.add(s.label);
      const prev = map.get(s.label);
      if (prev) prev.count += 1;
      else map.set(s.label, { label: s.label, count: 1, description: s.description || '' });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((x) => ({ ...x, total: active.length || 1 }));
}

function buildThrottleRules(kind: 'career' | 'contest') {
  const counts = new Map<string, number>();
  const list = kind === 'career' ? state.jobs : state.contests;
  for (const item of list) {
    const a = state.attentionActions[`${kind}:${item.id}`];
    if (!a?.ignoredAt) continue;
    const label =
      (item.relevance?.matches?.[0] || (kind === 'career' ? item.company : item.sourceName) || '同类机会') + '类机会';
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts.entries()].map(([label, count]) => ({ label, count }));
}

function decorateWithAttention(kind: 'career' | 'contest', item: any) {
  const saved = state.attentionActions[`${kind}:${item.id}`] || {};
  return {
    ...item,
    attention: {
      ...(item.attention || {}),
      followed: !!saved.followed,
      watched: !!saved.watched,
      ignoredAt: saved.ignoredAt || null,
      reduced: !!saved.ignoredAt,
      progress: saved.progressDay === TODAY_STR(),
      preparationId: saved.preparationId || null,
      acknowledged: saved.acknowledged || [],
    },
  };
}

function extractDemoJobTags(job: any): Array<{ key: string; label: string }> {
  const tags: Array<{ key: string; label: string }> = [];
  const seen = new Set<string>();
  const add = (key: string, label: string) => {
    if (!key || !label || seen.has(key)) return;
    seen.add(key);
    tags.push({ key, label });
  };
  if (job?.relevance?.remoteHit || /远程|居家/.test(String(job?.location || '') + ' ' + String(job?.title || ''))) {
    add('remote:yes', '支持远程');
  }
  for (const s of (job?.skillBreakdown?.skills || []).slice(0, 2)) {
    if (s?.label) add(`skill:${s.label}`, s.label);
  }
  for (const m of (job?.relevance?.matches || []).slice(0, 2)) {
    if (m) add(`dir:${m}`, m);
  }
  return tags.slice(0, 4);
}

function applyDemoTasteSignal(job: any, action: string): void {
  if (!job) return;
  state.tasteWeights = state.tasteWeights || {};
  const deltaMap: Record<string, number> = {
    advance: 5,
    watch: 3,
    follow: 3,
    ignore: -4,
    unfollow: -3,
  };
  const tags = extractDemoJobTags(job);
  if (action === 'restore') {
    for (const t of tags) {
      const prev = state.tasteWeights[t.key];
      if (prev && prev.score < 0) {
        delete state.tasteWeights[t.key];
      }
    }
    return;
  }
  const delta = deltaMap[action];
  if (!delta) return;
  for (const t of tags) {
    const prev = state.tasteWeights[t.key] || { label: t.label, score: 0 };
    const nextScore = Math.max(-16, Math.min(20, Math.round((prev.score + delta) * 10) / 10));
    if (Math.abs(nextScore) < 0.2) delete state.tasteWeights[t.key];
    else state.tasteWeights[t.key] = { label: t.label, score: nextScore };
  }
}

function scoreDemoJobTaste(job: any): number {
  const weights = state.tasteWeights || {};
  let score = 0;
  for (const t of extractDemoJobTags(job)) {
    const w = weights[t.key];
    if (w) score += w.score;
  }
  return score;
}

function buildDemoFeedSummary(totalPool: number, shownCount: number) {
  const weights = Object.entries(state.tasteWeights || {}).map(([key, v]) => ({
    key,
    label: v.label,
    score: v.score,
  }));
  const likes = weights
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  const avoids = weights
    .filter((x) => x.score <= -2)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4);
  const offset = Math.max(0, state.feedOffset || 0);
  const unseenCount = Math.max(0, totalPool - Math.min(totalPool, offset + shownCount));
  return {
    batchIndex: state.feedBatchIndex || 1,
    unseenCount,
    totalPool,
    pendingAI: 0,
    likes,
    avoids,
  };
}

function buildCareerPayload() {
  const decorated = state.jobs.map((j) => {
    const base = decorateWithAttention('career', j);
    return {
      ...base,
      ai: base.ai ? { mode: 'model', ...base.ai } : null,
    };
  });
  const candidates = decorated
    .filter((j) => !j.attention.ignoredAt)
    .sort((a, b) => {
      const aLive = String(a.id).startsWith('job-live-') ? 1 : 0;
      const bLive = String(b.id).startsWith('job-live-') ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      return scoreDemoJobTaste(b) - scoreDemoJobTaste(a);
    });
  const rules = buildThrottleRules('career');
  const reducedCount = decorated.filter((j) => j.attention.ignoredAt).length;

  const poolLen = candidates.length;
  const safeOffset = poolLen > 0 ? (state.feedOffset || 0) % poolLen : 0;
  const picked: any[] = [];
  for (let i = 0; i < Math.min(4, poolLen); i += 1) {
    const item = candidates[(safeOffset + i) % poolLen];
    picked.push(i === 3 ? { ...item, feedMeta: { slot: 'explore' } } : { ...item, feedMeta: { slot: 'match' } });
  }

  const shixisengJobs = candidates.filter((j) => j.sourceId === 'platform-shixiseng');
  const zhilianJobs = candidates.filter((j) => j.sourceId === 'platform-zhilian');
  const officialJobs = candidates.filter((j) => !String(j.sourceId || '').startsWith('platform-'));

  return {
    profile: state.profile,
    profileConfirmedAt: state.profileConfirmedAt,
    running: false,
    paused: state.paused || state.careerPaused,
    ownPaused: state.careerPaused,
    globalPaused: state.paused,
    lastRefreshedAt: state.lastTickAt,
    run: { total: 4, completed: 4, failed: 0, endedAt: state.lastTickAt, interrupted: false },
    counts: { read: decorated.length, conflicts: 0 },
    scope: '在线演示版已预置 9 个脱敏示例岗位与技能拆解，支持「换一批」「偏好记忆」与「暂不考虑一键捡回」；完整后台自动巡检依托 Floatboat 客户端本地执行。',
    jobs: decorated,
    candidates,
    focus: picked[0] || candidates[0] || null,
    topCandidates: picked,
    feed: buildDemoFeedSummary(poolLen, picked.length),
    dailyGroups: [],
    skillOverview: computeSkillOverview(state.jobs),
    feedback: { reduced: reducedCount, rules },
    model: {
      configured: true,
      consent: true,
      hostConnected: true,
      source: 'floatboat-host',
      provider: 'Floatboat 内置 AI（演示态）',
    },
    sources: [
      {
        id: 'platform-shixiseng',
        name: '实习僧公开实习频道',
        url: 'https://www.shixiseng.com/',
        status: 'ok',
        coverage: `已精选 ${shixisengJobs.length} 个匹配岗位`,
        lastSuccessAt: state.lastTickAt,
      },
      {
        id: 'platform-zhilian',
        name: '智联招聘实习频道',
        url: 'https://www.zhaopin.com/',
        status: 'ok',
        coverage: `已读取 ${zhilianJobs.length} 个匹配岗位`,
        lastSuccessAt: state.lastTickAt,
      },
      {
        id: 'official',
        name: '高校就业网与企业直招官网',
        url: 'https://career.fudan.edu.cn/',
        status: 'ok',
        coverage: `已读取 ${officialJobs.length} 个能力蓝图岗位`,
        lastSuccessAt: state.lastTickAt,
      },
    ],
    profileReview: { needed: false, running: false },
  };
}

function buildOpportunitiesPayload() {
  const decorated = state.contests.map((c) => decorateWithAttention('contest', c));
  const rules = buildThrottleRules('contest');
  const reducedCount = decorated.filter((c) => c.attention.ignoredAt).length;

  return {
    profile: state.profile,
    profileReady: true,
    identityConfirmed: true,
    modelReady: true,
    hostModelConnected: true,
    allowModel: true,
    paused: state.paused,
    desktopEnabled: true,
    notices: decorated,
    topCandidates: decorated.filter((c) => c.state === 'recommended' && !c.attention.ignoredAt),
    liveFeed: state.liveFeed,
    reminders: [],
    collectionErrors: [],
    queueCount: 0,
    daily: { calls: 2 },
    aiProgress: {
      completed: decorated.length,
      total: decorated.length,
      failed: 0,
      provider: 'Floatboat 内置 AI（演示态）',
      lastAt: state.lastTickAt,
      latestTitle: decorated[0]?.title || '2026 大创校级立项',
    },
    run: { running: false, endedAt: state.lastTickAt, error: null },
    feedback: { reduced: reducedCount, rules },
    profileReview: { needed: false, running: false },
  };
}

function buildLibraryPayload(query = '', category = '') {
  const docs = state.localLoaded ? state.localDocs : [];
  const q = String(query || '').trim().toLowerCase();

  const relatedForDoc = (doc: any) => {
    const rel: any[] = [];
    const tags: string[] = doc.tags || [];
    for (const j of state.jobs) {
      const hit = tags.find((t) => (j.relevance?.matches || []).some((m: string) => m.includes(t) || t.includes(m)));
      if (hit) {
        const inToday = !!state.attentionActions[`career:${j.id}`]?.preparationId;
        rel.push({
          title: j.title,
          href: inToday ? '#/workbench' : '#/opportunities',
          location: inToday ? '今天要做' : '机会中心',
          basis: `文件名/已有摘要命中「${hit}」（仅可能相关，不构成资格证明）`,
        });
      }
      if (rel.length >= 2) break;
    }
    for (const c of state.contests) {
      const hit = tags.find((t) => (c.relevance?.matches || []).some((m: string) => m.includes(t) || t.includes(m)));
      if (hit) {
        rel.push({
          title: c.analysis?.title || c.title,
          href: '#/opportunities/contests',
          location: '机会中心',
          basis: `已有摘要命中「${hit}」（仅作备考参考）`,
        });
      }
      if (rel.length >= 4) break;
    }
    return rel;
  };

  const items = docs
    .filter((d) => (!category || d.category === category) && (!q || `${d.name} ${d.excerpt} ${(d.tags || []).join(' ')}`.toLowerCase().includes(q)))
    .map((d) => ({ ...d, related: relatedForDoc(d) }));

  const topicMap = new Map<string, { tag: string; count: number; files: Array<{ name: string; basis: string }> }>();
  for (const d of docs) {
    for (const t of d.tags || []) {
      const cur = topicMap.get(t) || { tag: t, count: 0, files: [] };
      cur.count += 1;
      cur.files.push({ name: d.name, basis: '正文摘要' });
      topicMap.set(t, cur);
    }
  }
  const topics = [...topicMap.values()]
    .filter((t) => t.count >= 2)
    .map((t) => ({
      ...t,
      adopted: state.adoptedTopics.includes(t.tag) || (state.profile.interests || []).includes(t.tag),
    }));

  return {
    items,
    total: docs.length,
    query: q,
    category: category || '',
    categories: [
      { key: 'contest', label: '竞赛' },
      { key: 'course', label: '课程' },
      { key: 'template', label: '材料模板' },
    ],
    topics,
  };
}

function buildStatePayload() {
  const sources = state.sources.map((s) => ({
    ...s,
    mode: s.mode || 'production',
    network: s.network || 'public',
    intervalMinutes: s.intervalMinutes ?? s.intervalMin ?? 60,
  }));
  const enabledCount = sources.filter((s) => s.enabled !== false).length;
  return {
    setupCompleted: state.setupCompleted,
    demoMode: false,
    policy: { discoveryAutoAdd: false },
    settings: {
      intervalMinutes: 30,
      paused: state.paused,
      desktopEnabled: true,
      notify: { minConfidence: 0.6 },
    },
    platformLabel: '在线交互演示版（浏览器沙箱）',
    runtime: { node: 'Interactive Live Demo v2.2', portable: true },
    status: {
      counts: {
        monitoringSince: new Date(Date.now() - 3 * 3600_000).toISOString(),
        checks: state.receipts.length + 18,
        runs: state.receipts.length + 18,
        batches: state.tickCount,
        enabledSources: enabledCount,
      },
      notifyEnabled: true,
      notify: {
        available: true,
        label: '站内实时变动提醒 + 桌面推送（演示态模拟）',
        note: '检测到官网截止变更或新机会时自动置顶提示，无变动静默跳过',
      },
      scheduler: {
        running: true,
        active: true,
        alive: true,
        pid: 10240,
        paused: state.paused,
        backgroundRunning: true,
        lastTickAt: state.lastTickAt,
        nextCheckInMs: 1800_000,
        ticks: state.tickCount,
        tickCount: state.tickCount,
        siteProgress: {
          running: false,
          completed: sources.length,
          total: sources.length,
          changed: 2,
          failed: sources.filter((s) => s.health === 'error').length,
          items: sources.map((s) => ({
            id: s.id,
            name: s.name,
            status: s.health === 'error' ? 'failed' : 'completed',
            phase: s.health === 'error' ? '最近一次读取超时' : '最近一次读取成功',
          })),
        },
      },
      sources,
    },
    receipts: state.receipts,
    filtered: state.filtered,
    findings: [],
    scan: {
      running: false,
      manifestCount: state.localLoaded ? state.localDocs.length : 0,
      docCount: state.localLoaded ? state.localDocs.length : 0,
      volumes: [{ path: 'C:\\', label: 'C 盘（演示沙箱）' }],
      focusDirs: state.localLoaded
        ? [{ id: 'demo-dir', path: 'C:\\SIFT-Demo-Sandbox', label: '脱敏示例资料夹' }]
        : [],
      reading: { reason: '演示态只读 4 份内置脱敏示例文档，不触碰本机硬盘。' },
    },
    notices: buildNoticeCustodyPayload(),
    library: buildLibraryPayload(),
    profile: state.profile,
  };
}

function parseNoticeText(rawText: string, sourceLabel: string) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return [];

  // Split multi-notice messages like 【通知一】... 【通知二】...
  const blocks = cleaned
    .split(/(?=(?:【通知[一二三四五1-5]】|通知[一二三四五1-5][：:]))/g)
    .map((s) => s.trim())
    .filter(Boolean);
  const segments = blocks.length > 1 ? blocks : [cleaned];

  const today = TODAY_STR();
  const year = Number(today.slice(0, 4));

  return segments.map((seg, idx) => {
    const lines = seg
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    // Extract clean title
    let title = (lines[0] || '群通知事项')
      .replace(/^@所有人\s*/g, '')
      .replace(/^【(?:通知[一二三四五1-5]|紧急提醒|重要通知)】\s*/g, '')
      .replace(/^[📢⏰⚠️✨🔔📌🔥]+\s*/g, '')
      .replace(/^关于(?:提交|开展|举办)?/, '')
      .slice(0, 44);
    if (!title) title = `群通知事项 ${idx + 1}`;

    // Extract dates (supports YYYY-MM-DD, YYYY年M月D日, M月D日, 明天)
    const dateMatches: Array<{ date: string; time: string }> = [];
    const isoRe = /(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}:\d{2}))?/g;
    let m: RegExpExecArray | null;
    while ((m = isoRe.exec(seg))) {
      dateMatches.push({
        date: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
        time: m[4] || '',
      });
    }
    if (!dateMatches.length) {
      const cnRe = /(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号](?:\s*(\d{1,2}:\d{2}))?/g;
      while ((m = cnRe.exec(seg))) {
        const y = m[1] ? Number(m[1]) : year;
        dateMatches.push({
          date: `${y}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
          time: m[4] || '',
        });
      }
    }
    if (!dateMatches.length && /明天/.test(seg)) {
      const tmr = new Date(Date.now() + 86400_000 + 8 * 3600_000).toISOString().slice(0, 10);
      const tm = seg.match(/(\d{1,2}:\d{2})/)?.[1] || '18:00';
      dateMatches.push({ date: tmr, time: tm });
    }

    const primary = dateMatches[0] || null;
    const links = [...seg.matchAll(/https?:\/\/[^\s，。；！）\)]+/g)].map((x) => x[0]);

    // Extract channel
    let channel = '详见通知正文渠道';
    if (/邮箱\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+)/.test(seg)) {
      const email = seg.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+)/)?.[1];
      channel = `发送至指定邮箱 ${email}${links.length ? ' + 在线平台填报' : ''}`;
    } else if (/小程序/.test(seg)) {
      const app = seg.match(/[“"「]([^”"」]{2,16})[”"」]小程序/)?.[1];
      channel = app ? `“${app}”小程序在线提交` : '指定小程序在线提交';
    } else if (/问卷|表单/.test(seg)) {
      channel = '在线问卷 / 表单提交';
    } else if (/平台|系统/.test(seg)) {
      channel = '校内官方管理平台网报';
    } else if (/报告厅|教室|礼堂/.test(seg)) {
      const place = seg.match(/([\u4e00-\u9fa5]{2,14}(?:报告厅|教室|礼堂)[^\s，。]*)/)?.[1];
      channel = place ? `线下地点：${place}` : '线下活动现场';
    }

    // Extract pitfalls
    const keyHighlights: string[] = [];
    if (dateMatches.length >= 2) {
      keyHighlights.push(
        `⚠️ 双截止注意：首轮截止 ${dateMatches[0].date}${dateMatches[0].time ? ' ' + dateMatches[0].time : ''}；二轮截止 ${dateMatches[1].date}${dateMatches[1].time ? ' ' + dateMatches[1].time : ''}`
      );
    }
    for (const line of lines) {
      if (/⚠️|避坑|必须|PDF|Word|退回|逾期|不接受补交|命名格式|影响/.test(line)) {
        keyHighlights.push(line.replace(/^[0-9️⃣⚠️\s]+/, '').slice(0, 96));
      }
    }
    if (!keyHighlights.length) {
      keyHighlights.push('建议在截止前 24 小时完成提交，避免临近系统拥堵。');
    }

    const dLeft = primary ? daysUntil(primary.date) : null;
    const remindDate = primary
      ? dLeft !== null && dLeft <= 2
        ? today
        : new Date(Date.parse(`${primary.date}T00:00:00+08:00`) - 2 * 86400_000).toISOString().slice(0, 10)
      : today;

    return {
      id: `notice-${Date.now().toString(36)}-${idx}`,
      title,
      source: sourceLabel || '群聊通知',
      status: 'pending',
      deadline: primary ? { date: primary.date, time: primary.time, raw: `${primary.date} ${primary.time}`.trim() } : null,
      daysUntilDeadline: dLeft,
      remindDate,
      channel,
      links,
      keyHighlights: keyHighlights.slice(0, 3),
      rawText: seg,
      createdAt: new Date().toISOString(),
      confirmedAt: null,
      completedAt: null,
    };
  });
}

function jsonRes(body: any, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function textRes(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function handleMockApi(url: URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method || 'GET').toUpperCase();
  const path = url.pathname;
  let body: any = {};
  if (init?.body && typeof init.body === 'string') {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = {};
    }
  }

  // 1. State & Governance & Brief & Audit
  if (path === '/api/state') {
    return jsonRes(buildStatePayload());
  }
  if (path === '/api/governance') {
    return jsonRes(GOVERNANCE_DATA);
  }
  if (path === '/api/brief' || path === '/api/brief/summarize') {
    return jsonRes({
      summary: '后台巡检正常，近期已为你筛出 6 个匹配岗位、4 项赛事及 1 条托管通知。',
      items: [],
    });
  }
  if (path === '/api/audit') {
    return jsonRes({ ok: true, items: state.receipts });
  }

  // 2. Profile & School Sources
  if (path === '/api/user-profile' || path === '/api/profile') {
    if (method === 'GET') {
      return jsonRes({
        profile: state.profile,
        confirmedAt: state.profileConfirmedAt,
        allowModel: true,
        hostModelConnected: true,
        schoolDiscovery: {
          status: 'ready',
          message: `已同步「${state.profile.school || '本校'}」教务处、双创学院与就业服务中心官网。`,
          missing: [],
        },
      });
    }
    if (method === 'POST') {
      const nextProfile = body.profile || body;
      const oldSchool = state.profile.school;
      state.profile = {
        ...state.profile,
        ...nextProfile,
        directions: nextProfile.interests || nextProfile.directions || state.profile.directions,
      };
      state.profileConfirmedAt = new Date().toISOString();

      // Update school source labels dynamically when school changes!
      if (state.profile.school && state.profile.school !== oldSchool) {
        const sc = state.profile.school;
        for (const s of state.sources) {
          if (s.id === 'src-school-jwc') {
            s.name = `${sc}教务处通知公告`;
            s.schoolSource = { school: sc, label: '教务处' };
          }
          if (s.id === 'src-school-cxcy') {
            s.name = `${sc}创新创业学院官网`;
            s.schoolSource = { school: sc, label: '创新创业学院' };
          }
          if (s.id === 'src-school-career') {
            s.name = `${sc}学生就业指导中心`;
            s.schoolSource = { school: sc, label: '就业指导中心' };
          }
        }
        addReceipt(
          `学校官网自动发现 · ${sc}`,
          'school-discovery',
          `检测到你切换学校为「${sc}」，已自动匹配并挂载该校教务、双创与就业 3 个官方通知源。`,
          { status: 'changed', addedCount: 3, findings: 1 }
        );
      } else {
        addReceipt('个人资料更新', 'profile-update', `已更新个人画像（${state.profile.school} · ${state.profile.major} · ${state.profile.grade}），并同步重算机会匹配度。`, { status: 'changed' });
      }
      saveDemoState();
      return jsonRes({
        profile: state.profile,
        confirmedAt: state.profileConfirmedAt,
        allowModel: true,
        hostModelConnected: true,
        schoolDiscovery: {
          status: 'ready',
          message: `已为「${state.profile.school}」自动匹配 3 个本校官网源并加入巡检。`,
          missing: [],
        },
      });
    }
  }
  if (path === '/api/school-sources' || path === '/api/school-sources/retry') {
    addReceipt(`本校官网核验 · ${state.profile.school}`, 'school-discovery', `已完成「${state.profile.school}」教务与双创官网可用性核验。`);
    saveDemoState();
    return jsonRes({
      status: 'ready',
      message: `已核验「${state.profile.school}」3 个官方栏目，均可正常读取。`,
      missing: [],
    });
  }
  if (path === '/api/setup/complete' || path === '/api/onboarding/complete' || path === '/api/onboarding/demo') {
    state.setupCompleted = true;
    saveDemoState();
    return jsonRes({ ok: true, setupCompleted: true });
  }

  // 3. Career (Internships)
  if (path === '/api/career') {
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/feed/next' && method === 'POST') {
    const activeCount = state.jobs.filter((j) => !state.attentionActions[`career:${j.id}`]?.ignoredAt).length;
    const nextOffset = (state.feedOffset || 0) + 4;
    const wrapped = activeCount > 0 && nextOffset >= activeCount;
    state.feedOffset = wrapped ? 0 : nextOffset;
    state.feedBatchIndex = wrapped ? 1 : (state.feedBatchIndex || 1) + 1;
    addReceipt(
      '实习推流换一批',
      'career-feed-next',
      wrapped
        ? '已轮完当前池内岗位，开启新一轮 4 岗精选（3 精准 + 1 探索）。'
        : `已切换至今日第 ${state.feedBatchIndex} 批（3 精准 + 1 探索），持续按你的偏好权重排序。`,
      { status: 'changed', findings: 0 }
    );
    saveDemoState();
    return jsonRes({
      ok: true,
      wrapped,
      batchIndex: state.feedBatchIndex,
      pendingAI: 0,
      data: buildCareerPayload(),
    });
  }
  const tasteRemoveMatch = path.match(/^\/api\/career\/taste\/(.+)$/);
  if (tasteRemoveMatch && method === 'DELETE') {
    const key = decodeURIComponent(tasteRemoveMatch[1]);
    if (state.tasteWeights && state.tasteWeights[key]) {
      delete state.tasteWeights[key];
      saveDemoState();
    }
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/taste/reset' && method === 'POST') {
    state.tasteWeights = {};
    state.feedOffset = 0;
    state.feedBatchIndex = 1;
    addReceipt('偏好记忆重置', 'career-taste-reset', '已清空实习推流偏好记忆，恢复默认画像匹配排序。', {
      status: 'changed',
      findings: 0,
    });
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/profile') {
    state.profile = { ...state.profile, ...(body.profile || {}) };
    state.profileConfirmedAt = new Date().toISOString();
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/refresh') {
    state.lastTickAt = new Date().toISOString();
    addReceipt('实习机会中心', 'career-refresh', '已按当前个人画像完成新一轮公开岗位复核与技能拆解。');
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/pause') {
    state.careerPaused = !!body.paused;
    addReceipt('实习检查调度', 'career-pause', state.careerPaused ? '已暂停实习岗位自动检查。' : '已恢复实习岗位自动检查。');
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/model') {
    addReceipt('AI 深度解读设置', 'model-config', '已确认开启内置 AI 深度解读引擎（演示态模拟）。');
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (path === '/api/career/import' && method === 'POST') {
    const rawBody = String(body.body || '').trim();
    const title = String(body.title || '').trim() || rawBody.split(/\r?\n/)[0]?.slice(0, 32) || '手动导入的实习岗位';
    const skills = [
      { label: '岗位核心职责', priority: 'required', description: '从粘贴 JD 自动提炼的核心能力要求', quote: rawBody.slice(0, 60) || title },
      { label: 'AI 提效与协作', priority: 'preferred', description: '结合你当前画像整理的加分方向', quote: '可复用现有作品集与结构化表达优势' },
    ];
    const newJob = {
      id: `job-manual-${Date.now().toString(36)}`,
      title,
      company: '手动导入岗位',
      location: '见 JD 原文',
      salary: '见 JD 原文',
      sourceId: 'official',
      sourceName: '手动导入 JD',
      url: body.url || 'https://www.shixiseng.com/demo-manual',
      publishedAt: TODAY_STR(),
      body: rawBody || title,
      relevance: {
        tier: { tier: 'fit', label: '手动导入 · 已解析', note: '已自动提取核心技能并并入能力看板' },
        matchedCities: ['远程'],
        remoteHit: /远程|居家/.test(rawBody),
        matches: ['手动导入', 'AI产品'],
        directionHits: 2,
        cityMatch: true,
      },
      ai: {
        reason: '已按你的个人画像完成手动 JD 拆解，建议优先对照前 2 项核心技能准备 1 页针对性样例。',
        profileQuotes: [`当前画像：${state.profile.school} · ${state.profile.major}`],
        gaps: [],
      },
      skillBreakdown: { skills, note: '提炼自你粘贴的 JD 正文。' },
      assessment: { eligible: true, state: 'ok', conditions: [], notes: [] },
    };
    state.jobs.unshift(newJob);
    addReceipt('手动导入岗位', 'career-import', `已解析并入池「${title}」，提炼 ${skills.length} 项核心技能。`);
    saveDemoState();
    return jsonRes({ ok: true, job: newJob, skills });
  }
  if (/^\/api\/career\/[^/]+\/analyze$/.test(path)) {
    const id = decodeURIComponent(path.split('/')[3]);
    const job = state.jobs.find((j) => j.id === id);
    addReceipt('AI 岗位深度解读', 'career-analyze', `已用当前画像重新深度解读「${job?.title || id}」，更新匹配依据与备考建议。`);
    saveDemoState();
    return jsonRes(buildCareerPayload());
  }
  if (/^\/api\/career\/[^/]+\/(action|feedback)$/.test(path)) {
    const id = decodeURIComponent(path.split('/')[3]);
    if (path.endsWith('/action') && body.status) {
      const key = `career:${id}`;
      state.attentionActions[key] = {
        ...(state.attentionActions[key] || {}),
        followed: body.status === 'followed',
        ignoredAt: body.status === 'ignored' ? new Date().toISOString() : null,
      };
      saveDemoState();
    }
    return jsonRes(buildCareerPayload());
  }

  // 4. Job Platforms
  if (path === '/api/job-platforms') {
    return jsonRes({
      platforms: state.jobPlatforms,
      paused: state.paused,
      browsers: [{ id: 'chrome', label: 'Google Chrome（演示态模拟）' }],
      activeBrowser: { id: 'chrome', label: 'Google Chrome（演示态模拟）' },
      selectedBrowser: 'chrome',
    });
  }
  if (path === '/api/job-platforms/browser') {
    return jsonRes({
      platforms: state.jobPlatforms,
      browsers: [{ id: 'chrome', label: 'Google Chrome（演示态模拟）' }],
      activeBrowser: { id: 'chrome', label: 'Google Chrome（演示态模拟）' },
      selectedBrowser: body.browser || 'chrome',
    });
  }
  if (/^\/api\/job-platforms\/[^/]+\/(open|confirm|disable-auto)$/.test(path)) {
    const id = decodeURIComponent(path.split('/')[3]);
    const act = path.split('/')[4];
    const plat = state.jobPlatforms.find((p) => p.id === id);
    if (plat) {
      if (act === 'confirm') {
        plat.status = 'readable';
        plat.lastSuccessAt = new Date().toISOString();
        addReceipt(`招聘平台扫描 · ${plat.name}`, 'platform-scan', `演示态模拟按当前画像完成「${plat.name}」岗位精选（已匹配 ${plat.count} 岗）。`);
      } else if (act === 'disable-auto') {
        plat.autoRead = false;
      }
      saveDemoState();
    }
    return jsonRes({
      ok: true,
      note: '演示态说明：在线版使用预置脱敏岗位展示扫描效果；完整本地扫码直连依托 Floatboat 客户端运行。',
    });
  }

  // 5. Opportunities (Contests)
  if (path === '/api/opportunities') {
    return jsonRes(buildOpportunitiesPayload());
  }
  if (path === '/api/opportunities/refresh' || path === '/api/opportunities/profile') {
    state.lastTickAt = new Date().toISOString();
    addReceipt('竞赛机会中心', 'contest-refresh', '已完成本校与全国赛事官网的最新通知核对。');
    saveDemoState();
    return jsonRes(buildOpportunitiesPayload());
  }
  if (/^\/api\/opportunities\/[^/]+/.test(path)) {
    addReceipt('竞赛核对更新', 'contest-action', '已更新竞赛核对状态并记录到回执日志。');
    saveDemoState();
    return jsonRes(buildOpportunitiesPayload());
  }
  if (path === '/api/contest-reference/watch') {
    const refTitle = body.title || '官网赛事通知';
    const refUrl = body.url || 'https://cy.ncss.cn/';
    const existing = state.contests.find((c) => c.url === refUrl);
    const id = existing ? existing.id : `contest-ref-${Date.now().toString(36)}`;
    if (!existing) {
      state.contests.unshift({
        id,
        title: refTitle,
        sourceName: '官网实时最新通知',
        url: refUrl,
        state: 'recommended',
        days: 14,
        deadline: null,
        relevance: { matches: ['创新创业'] },
        analysis: { aiUsed: true, title: refTitle, eligibility: 'match', reason: '已按你的要求加入后台持续盯盘。' },
      });
    }
    state.attentionActions[`contest:${id}`] = {
      ...(state.attentionActions[`contest:${id}`] || {}),
      followed: true,
      watched: true,
      watchState: { lastCheckAt: new Date().toISOString(), timeline: { label: '官网实时盯盘中 · 有变动自动提醒' } },
    };
    addReceipt('赛事官网盯盘', 'watch', `已开启对「${refTitle}」的持续盯盘，后续有延期或新通知将自动置顶提醒。`);
    saveDemoState();
    return jsonRes({ ok: true, today: buildTodayPayload() });
  }

  // 6. Today & Attention Actions & Steps
  if (path === '/api/today') {
    return jsonRes(buildTodayPayload());
  }
  if (path === '/api/today/watch/recheck') {
    const key = body.key;
    if (key && state.attentionActions[key]) {
      state.attentionActions[key].watchState = {
        ...(state.attentionActions[key].watchState || {}),
        lastCheckAt: new Date().toISOString(),
      };
    }
    state.lastTickAt = new Date().toISOString();
    addReceipt('盯盘即时核对', 'watch-recheck', `已完成单项官网原文比对（${key || '已盯事务'}），当前状态与上次一致，无漏报。`);
    saveDemoState();
    return jsonRes({ ok: true, today: buildTodayPayload() });
  }
  const todayActionMatch = path.match(/^\/api\/today\/(career|contest|case)\/([^/]+)\/action$/);
  if (todayActionMatch && method === 'POST') {
    const kind = todayActionMatch[1] as 'career' | 'contest';
    const id = decodeURIComponent(todayActionMatch[2]);
    const key = `${kind}:${id}`;
    const action = body.action;
    const item = (kind === 'career' ? state.jobs : state.contests).find((x) => x.id === id);
    const title = item?.analysis?.title || item?.title || id;
    const cur = state.attentionActions[key] || { steps: {}, acknowledged: [] };
    const now = new Date().toISOString();

    if (action === 'watch') {
      cur.followed = true;
      cur.watched = true;
      cur.ignoredAt = null;
      cur.watchState = { lastCheckAt: now, timeline: { label: '已开启后台盯盘 · 有变动自动提醒' } };
      addReceipt('机会盯盘', 'watch', `已将「${title}」加入「正在盯与已关注」并开启静默盯盘。`);
    } else if (action === 'unwatch') {
      cur.watched = false;
      addReceipt('取消盯盘', 'unwatch', `已停止对「${title}」的后台盯盘，历史记录仍保留。`);
    } else if (action === 'advance') {
      cur.followed = true;
      cur.ignoredAt = null;
      cur.progressDay = TODAY_STR();
      cur.preparationId = `prep-${Date.now().toString(36)}`;
      cur.acknowledged = [];
      cur.steps = { s1: { checked: false }, s2: { checked: false }, s3: { checked: false } };
      addReceipt('加入今日要做', 'advance', `已为「${title}」生成 3 步定制准备清单并同步至「今天要做」。`);
    } else if (action === 'ignore') {
      cur.ignoredAt = now;
      cur.followed = false;
      cur.watched = false;
      cur.progressDay = null;
      cur.preparationId = null;
      addReceipt('偏好降频', 'ignore', `已暂缓「${title}」，同类机会自动触发降频规则（可随时恢复查看）。`);
    } else if (action === 'restore') {
      cur.ignoredAt = null;
      addReceipt('恢复查看', 'restore', `已恢复「${title}」并清零同类降频计数。`);
    } else if (action === 'follow') {
      cur.followed = true;
      cur.ignoredAt = null;
    } else if (action === 'unfollow') {
      cur.followed = false;
      cur.watched = false;
      cur.progressDay = null;
      cur.preparationId = null;
      addReceipt('取消关注', 'unfollow', `已取消关注「${title}」。`);
    }

    state.attentionActions[key] = cur;
    if (kind === 'career' && item) {
      applyDemoTasteSignal(item, action);
    }
    saveDemoState();
    return jsonRes({ ok: true, state: cur, today: buildTodayPayload() });
  }

  const stepMatch = path.match(/^\/api\/today\/(career|contest|case)\/([^/]+)\/steps\/([^/]+)$/);
  if (stepMatch && method === 'POST') {
    const kind = stepMatch[1] as 'career' | 'contest';
    const id = decodeURIComponent(stepMatch[2]);
    const stepId = decodeURIComponent(stepMatch[3]);
    const key = `${kind}:${id}`;
    const cur = state.attentionActions[key] || { steps: {}, acknowledged: [] };
    cur.steps = { ...(cur.steps || {}), [stepId]: { checked: !!body.checked, at: new Date().toISOString() } };
    const item = (kind === 'career' ? state.jobs : state.contests).find((x) => x.id === id);
    const title = item?.analysis?.title || item?.title || id;
    const baseSteps = item ? defaultStepsForItem(kind, item) : [];
    const allDone = baseSteps.length > 0 && baseSteps.every((s) => cur.steps?.[s.id]?.checked);
    if (allDone && cur.preparationId) {
      cur.acknowledged = [...new Set([...(cur.acknowledged || []), `manual:${cur.preparationId}`])];
      addReceipt('今日事项完成', 'today-complete', `已完成「${title}」全部准备步骤，自动移入页面底部「已完成归档」。`);
    } else if (!body.checked && cur.preparationId) {
      cur.acknowledged = (cur.acknowledged || []).filter((x: string) => x !== `manual:${cur.preparationId}`);
      addReceipt('撤销完成', 'today-undo', `已撤销「${title}」的归档状态，恢复到「今天要做」。`);
    }
    state.attentionActions[key] = cur;
    saveDemoState();
    return jsonRes({ ok: true, state: cur, today: buildTodayPayload() });
  }

  // 7. Notice Custody (/api/notices, /api/notices/extract, /api/notices/:id/*)
  if (path === '/api/notices') {
    if (method === 'GET') {
      return jsonRes(buildNoticeCustodyPayload());
    }
  }
  if ((path === '/api/notices/extract' || path === '/api/notices') && method === 'POST') {
    const srcLabel = body.sourceLabel || body.source || '群聊通知';
    const parsed = parseNoticeText(body.text || '', srcLabel);
    if (!parsed.length) return jsonRes({ error: '请先粘贴一段群通知或点上方示例按钮' }, 400);
    state.noticeItems = [...parsed, ...state.noticeItems];
    addReceipt(
      `通知托管 · ${srcLabel}`,
      'notice-extract',
      `已从粘贴文本提炼出 ${parsed.length} 张结构化提醒卡片（含截止时间、提交渠道与避坑规则），待你确认托管。`
    );
    saveDemoState();
    const view = buildNoticeCustodyPayload();
    return jsonRes({ ok: true, count: parsed.length, items: parsed, created: parsed, view, ...view });
  }
  const noticeStepMatch = path.match(/^\/api\/notices\/([^/]+)\/steps\/([^/]+)$/);
  if (noticeStepMatch && method === 'POST') {
    const id = decodeURIComponent(noticeStepMatch[1]);
    const stepIdx = Number(noticeStepMatch[2]);
    const target = state.noticeItems.find((x) => x.id === id);
    if (!target) return jsonRes({ error: '未找到该条通知' }, 404);
    if (Array.isArray(target.steps) && target.steps[stepIdx]) {
      target.steps[stepIdx].checked = !!body.checked;
    }
    saveDemoState();
    const view = buildNoticeCustodyPayload();
    return jsonRes({ ok: true, item: target, view });
  }
  const noticeActMatch = path.match(/^\/api\/notices\/([^/]+)(?:\/(confirm|complete|reopen|snooze|done|dismiss))?$/);
  if (noticeActMatch) {
    const id = decodeURIComponent(noticeActMatch[1]);
    const act = noticeActMatch[2] || '';
    const idx = state.noticeItems.findIndex((x) => x.id === id);
    if (idx === -1) return jsonRes({ error: '未找到该条通知' }, 404);
    const target = state.noticeItems[idx];

    if (method === 'DELETE' || act === 'dismiss') {
      state.noticeItems.splice(idx, 1);
      addReceipt('通知托管', 'notice-delete', `已删除通知卡片「${target.title}」。`);
      saveDemoState();
      const view = buildNoticeCustodyPayload();
      return jsonRes({ ok: true, view, ...view });
    }
    if (act === 'confirm') {
      target.status = 'custody';
      target.confirmedAt = new Date().toISOString();
      if (body.remindDate) target.remindDate = body.remindDate;
      if (body.firstStep) target.firstStep = body.firstStep;
      if (body.today || (body.remindDate && body.remindDate <= TODAY_STR())) target.forceToday = true;
      addReceipt(
        '通知托管确认',
        'notice-confirm',
        target.forceToday
          ? `已确认并将「${target.title}」立刻递入「今天要做」。`
          : `已确认托管「${target.title}」，将于提醒日（${target.remindDate || '临近截止'}）自动浮现到「今天要做」。`
      );
      saveDemoState();
      const view = buildNoticeCustodyPayload();
      return jsonRes({ ok: true, item: target, view, ...view });
    }
    if (act === 'complete' || act === 'done') {
      target.status = 'completed';
      target.completedAt = new Date().toISOString();
      addReceipt('通知事项完成', 'notice-complete', `已将托管通知「${target.title}」标记完成并收入归档。`);
      saveDemoState();
      const view = buildNoticeCustodyPayload();
      return jsonRes({ ok: true, item: target, view, ...view });
    }
    if (act === 'reopen') {
      target.status = 'custody';
      target.completedAt = null;
      addReceipt('通知恢复', 'notice-reopen', `已恢复托管通知「${target.title}」。`);
      saveDemoState();
      const view = buildNoticeCustodyPayload();
      return jsonRes({ ok: true, item: target, view, ...view });
    }
    if (act === 'snooze') {
      target.forceToday = false;
      target.remindDate = new Date(Date.now() + 86400_000 + 8 * 3600_000).toISOString().slice(0, 10);
      saveDemoState();
      const view = buildNoticeCustodyPayload();
      return jsonRes({ ok: true, item: target, view, ...view });
    }
  }

  // 8. Sources & Scheduler Tick & Retry Failed & Single Check
  if (path === '/api/scheduler/tick') {
    const outcome = runSimulatedOfficialRound();
    return jsonRes({
      ok: true,
      checked: outcome.checkedCount,
      checkedAt: state.lastTickAt,
      outcome,
      status: buildStatePayload().status,
    });
  }
  if (path === '/api/sources/retry-failed') {
    const failed = state.sources.filter((s) => s.health === 'error');
    const now = new Date().toISOString();
    const batchItems = failed.map((s) => {
      s.health = 'ok';
      s.error = null;
      s.lastError = null;
      s.lastCheckAt = now;
      s.lastSuccessAt = now;
      s.extraction = {
        status: 'ready',
        at: now,
        note: '✓ 重连成功 · 已恢复正常监控并建立最新正文指纹',
        items: [
          {
            title: '2026 年省级大学生学科竞赛联合目录与申报指引（重连后已读到正文）',
            url: s.url,
            kinds: ['省级竞赛'],
            publishedAt: TODAY_STR(),
            opportunityLabel: '已恢复读取',
            bodyRead: true,
          },
        ],
      };
      return { id: s.id, name: s.name, status: 'succeeded', runId: `retry-${Date.now().toString(36)}` };
    });
    if (failed.length) {
      addReceipt(
        '异常官网一键重试',
        'retry-failed',
        `已自动重试 ${failed.length} 个超时来源（${failed.map((x) => x.name).join('、')}），全部恢复正常读取。`,
        { status: 'changed', addedCount: 1, findings: 0, notifyOk: true }
      );
      saveDemoState();
    }
    return jsonRes({ ok: true, batch: { id: `batch-${Date.now().toString(36)}`, status: 'succeeded', items: batchItems } });
  }
  if (path === '/api/sources/retry-failed/status') {
    return jsonRes({ batch: null });
  }
  const sourceCheckMatch = path.match(/^\/api\/sources\/([^/]+)\/check$/);
  if (sourceCheckMatch && method === 'POST') {
    const id = decodeURIComponent(sourceCheckMatch[1]);
    const target = state.sources.find((s) => s.id === id);
    const now = new Date().toISOString();
    if (target) {
      const wasError = target.health === 'error';
      target.health = 'ok';
      target.error = null;
      target.lastError = null;
      target.lastCheckAt = now;
      target.lastSuccessAt = now;
      if (wasError) {
        target.extraction = {
          status: 'ready',
          at: now,
          note: '✓ 单源即时核对成功，已恢复正常监控',
          items: [
            {
              title: '2026 年省级大学生学科竞赛联合目录与申报指引',
              url: target.url,
              kinds: ['省级竞赛'],
              publishedAt: TODAY_STR(),
              opportunityLabel: '已恢复读取',
              bodyRead: true,
            },
          ],
        };
      }
      addReceipt(
        target.name,
        'source-check',
        wasError ? '单源重连核对成功，已恢复正常监控并建立正文快照。' : '即时单源核对完成：正文指纹与上次一致，无新增变动。',
        { sourceId: target.id, status: wasError ? 'changed' : 'unchanged', trigger: 'manual', changed: wasError, findings: 0 }
      );
      saveDemoState();
      return jsonRes({ ok: true, status: wasError ? 'baseline' : 'unchanged', source: target });
    }
    return jsonRes({ ok: true, status: 'unchanged' });
  }
  const sourceOneMatch = path.match(/^\/api\/sources\/([^/]+)$/);
  if (sourceOneMatch) {
    const id = decodeURIComponent(sourceOneMatch[1]);
    const idx = state.sources.findIndex((s) => s.id === id);
    if (idx !== -1) {
      if (method === 'DELETE') {
        const removed = state.sources.splice(idx, 1)[0];
        addReceipt(removed.name, 'source-delete', `已停止并移出官网监控源「${removed.name}」。`, { status: 'unchanged' });
        saveDemoState();
        return jsonRes({ ok: true });
      }
      if (method === 'PATCH' || method === 'PUT' || method === 'POST') {
        Object.assign(state.sources[idx], body);
        saveDemoState();
        return jsonRes({ ok: true, source: state.sources[idx] });
      }
    }
  }
  if (path === '/api/real-sources') {
    const healthy = state.sources.filter((s) => s.enabled !== false && s.health === 'ok');
    const excluded = state.sources
      .filter((s) => s.health === 'error')
      .map((s) => ({ name: s.name, reason: '最近一次读取超时，等待一键重试' }));
    return jsonRes({
      summary: { totalChecks: state.tickCount * healthy.length + 24 },
      excluded,
      sources: healthy.map((s, idx) => ({
        id: s.id,
        name: s.name,
        url: s.url,
        network: 'public',
        enabled: true,
        unchangedStreak: Math.max(2, 9 - idx),
        checkCount: state.tickCount + 8 - idx,
        lastHttpStatus: 200,
        lastBytes: 18420 + idx * 3120,
        lastFetchMs: 320 + idx * 75,
        lastSuccessAt: s.lastSuccessAt,
        recent: [
          { at: new Date(Date.now() - 4 * 3600_000).toISOString(), tag: 'baseline', httpStatus: 200, bytes: 18100 },
          { at: new Date(Date.now() - 3 * 3600_000).toISOString(), tag: 'unchanged', httpStatus: 200, bytes: 18100 },
          { at: new Date(Date.now() - 2 * 3600_000).toISOString(), tag: idx === 0 || idx === 3 ? 'changed' : 'unchanged', httpStatus: 200, bytes: 18420 },
          { at: new Date(Date.now() - 1 * 3600_000).toISOString(), tag: 'unchanged', httpStatus: 200, bytes: 18420 },
          { at: s.lastSuccessAt, tag: 'unchanged', httpStatus: 200, bytes: 18420 },
        ],
        snapshot: {
          at: s.lastSuccessAt,
          chars: 1420 + idx * 210,
          file: `data/snapshots/${s.id}.txt`,
          excerpt: s.extraction?.items?.[0]?.title || s.note || '公开官方通知栏目原文快照',
        },
      })),
    });
  }
  if (path === '/api/sources') {
    if (method === 'GET') return jsonRes({ sources: state.sources });
    if (method === 'POST') {
      const newSrc = {
        id: `src-custom-${Date.now().toString(36)}`,
        name: body.name || body.url || '新增关注官网',
        url: body.url || 'https://example.edu.cn/',
        category: body.category || '自定义官网',
        mode: 'production',
        network: 'public',
        enabled: true,
        health: 'ok',
        lastCheckAt: new Date().toISOString(),
        lastSuccessAt: new Date().toISOString(),
        intervalMin: Number(body.intervalMinutes) || 30,
        intervalMinutes: Number(body.intervalMinutes) || 30,
        note: '用户手动添加的官网监控源',
        extraction: {
          status: 'ready',
          at: new Date().toISOString(),
          note: '已建立原文基线，后续有新公告将自动提醒',
          items: [
            {
              title: `${body.name || '该官网'}最新公告栏（已建立基线）`,
              url: body.url || 'https://example.edu.cn/',
              kinds: ['官方通知'],
              publishedAt: TODAY_STR(),
              opportunityLabel: '监控中',
              bodyRead: true,
            },
          ],
        },
      };
      state.sources.unshift(newSrc);
      addReceipt('新增监控官网', 'source-add', `已将「${newSrc.name}」加入自动巡检列表并建立基线。`, { status: 'baseline', addedCount: 1, findings: 0 });
      saveDemoState();
      return jsonRes({ ok: true, id: newSrc.id, source: newSrc });
    }
  }
  if (path === '/api/sources/resolve') {
    const q = String(body.query || '').trim() || '高校教务处';
    const isUrl = /^https?:\/\//i.test(q);
    return jsonRes({
      query: q,
      kind: isUrl ? 'url' : 'alias',
      usable: 1,
      candidates: [
        {
          name: isUrl ? q.replace(/^https?:\/\//, '').split('/')[0] : `${q} · 官方通知公告栏`,
          url: isUrl ? q : `https://www.edu.cn/demo/${encodeURIComponent(q)}`,
          recommended: true,
          exists: false,
          verdict: { level: 'ok', label: '正文可读' },
          probe: { ok: true, httpStatus: 200, chars: 1680, ms: 420, title: `${q} 通知公告` },
        },
      ],
      note: '已探测到官方通知栏目且正文可读，已为你自动加入监控列表。',
    });
  }
  const restoreFilteredMatch = path.match(/^\/api\/receipts\/([^/]+)\/restore$/);
  if (restoreFilteredMatch && method === 'POST') {
    const runId = decodeURIComponent(restoreFilteredMatch[1]);
    const item = state.filtered.find((f) => f.runId === runId);
    if (item) {
      item.restoredFindingId = `restored-${Date.now().toString(36)}`;
      state.noticeItems.unshift({
        id: `notice-restored-${Date.now().toString(36)}`,
        title: `【已捞回】${item.title}`,
        source: `${item.sourceName} · 人工复核捞回`,
        status: 'custody',
        forceToday: true,
        deadline: { date: isoOffsetDaysLocal(4), time: '18:00', raw: `${isoOffsetDaysLocal(4)} 18:00` },
        daysUntilDeadline: 4,
        remindDate: TODAY_STR(),
        channel: '见原公告通知入口',
        links: [],
        keyHighlights: ['你手动将这条已过滤变化标记为重要，已移入「今天要做」待确认。'],
        rawText: item.aiReason || item.title,
        createdAt: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
        completedAt: null,
      });
      addReceipt('人工复核捞回', 'filtered-restore', `你手动捞回了「${item.title}」，已转入「今天要做」并记录纠偏偏好。`, { status: 'changed', findings: 1 });
      saveDemoState();
    }
    return jsonRes({ ok: true });
  }
  const receiptDetailMatch = path.match(/^\/api\/receipts\/([^/]+)$/);
  if (receiptDetailMatch && method === 'GET') {
    const runId = decodeURIComponent(receiptDetailMatch[1]);
    const rec = state.receipts.find((r) => r.runId === runId) || state.filtered.find((f) => f.runId === runId);
    if (rec) return jsonRes({ receipt: rec, ...rec });
    return jsonRes({ error: '未找到该条回执' }, 404);
  }

  // 9. Local Workspace (/api/library, /api/local-content, /api/focus-dirs/demo, etc.)
  if (path === '/api/library') {
    return jsonRes(buildLibraryPayload(url.searchParams.get('q') || '', url.searchParams.get('category') || ''));
  }
  if (path === '/api/local-content') {
    const id = url.searchParams.get('id') || '';
    const doc = state.localDocs.find((d) => d.id === id);
    if (!doc) return textRes('未找到该演示文档。', 404);
    return textRes(doc.content || doc.excerpt || '');
  }
  if (path === '/api/local-assets/resolve') {
    const id = url.searchParams.get('id') || '';
    const doc = state.localDocs.find((d) => d.id === id) || state.localDocs[0];
    if (!doc) return jsonRes({ error: '未找到该演示文档' }, 404);
    return jsonRes({
      id: doc.id,
      name: doc.name,
      path: doc.path,
      ext: doc.ext,
      size: doc.size,
      mode: 'text',
      url: `/api/local-content?id=${encodeURIComponent(doc.id)}`,
      contentUrl: `/api/local-content?id=${encodeURIComponent(doc.id)}`,
      text: doc.content || doc.excerpt || '',
    });
  }
  if (path === '/api/local-assets') {
    return jsonRes({ items: [], total: 0 });
  }
  if (path === '/api/focus-dirs/demo') {
    state.localLoaded = true;
    addReceipt('本地资料沙箱', 'local-demo', '已载入 4 份脱敏示例文档并完成只读索引（不触碰私人磁盘）。');
    saveDemoState();
    return jsonRes({ ok: true, files: state.localDocs.map((d) => d.name) });
  }
  if (path === '/api/dirs/pick') {
    state.localLoaded = true;
    saveDemoState();
    return jsonRes({
      cancelled: false,
      path: 'C:\\SIFT-Demo-Sandbox',
      note: '在线演示版已自动为你挂载 4 份脱敏示例文档；本机真实文件夹选择依托 Floatboat 客户端运行。',
    });
  }
  if (path === '/api/focus-dirs' || path === '/api/focus-dirs/recommend') {
    if (method === 'GET') {
      return jsonRes({
        dirs: state.localLoaded ? [{ id: 'demo-dir', path: 'C:\\SIFT-Demo-Sandbox', label: '脱敏示例资料夹' }] : [],
        recommended: [{ path: 'C:\\SIFT-Demo-Sandbox', label: '脱敏示例资料夹', exists: true, added: state.localLoaded }],
      });
    }
    state.localLoaded = true;
    saveDemoState();
    return jsonRes({ ok: true });
  }
  if (path.startsWith('/api/focus-dirs/') && method === 'DELETE') {
    state.localLoaded = false;
    saveDemoState();
    return jsonRes({ ok: true });
  }
  if (path === '/api/local-context/interest') {
    const tag = String(body.tag || '').trim();
    if (tag) {
      if (!state.adoptedTopics.includes(tag)) state.adoptedTopics.push(tag);
      if (!(state.profile.interests || []).includes(tag)) {
        state.profile.interests = [...(state.profile.interests || []), tag];
        state.profile.directions = state.profile.interests;
      }
      addReceipt('本地资料线索采纳', 'local-interest', `已将文档高频主题「${tag}」采纳为个人关注方向，后续推荐将自动加权。`);
      saveDemoState();
    }
    return jsonRes({ ok: true, message: `已将「${tag}」采纳为你的关注方向` });
  }
  if (path === '/api/scan' || path === '/api/scan/options' || path === '/api/scan/start' || path === '/api/scan/stop') {
    return jsonRes({
      running: false,
      stats: { manifestCount: state.localLoaded ? state.localDocs.length : 0, docCount: state.localLoaded ? state.localDocs.length : 0 },
    });
  }

  // 10. Open URL / Settings / Misc
  if (path === '/api/open-url') {
    return jsonRes({ ok: true, demo: true });
  }
  if (path === '/api/notify/test') {
    addReceipt('桌面提醒测试', 'notify-test', '演示态站内提醒通道畅通（完整 Windows 系统弹窗依托 Floatboat 运行）。');
    saveDemoState();
    return jsonRes({ ok: true });
  }
  if (path === '/api/settings') {
    if (method === 'POST' && typeof body.paused === 'boolean') {
      state.paused = body.paused;
      saveDemoState();
    }
    return jsonRes({ paused: state.paused, desktopEnabled: true });
  }
  if (path === '/api/data/purge') {
    resetDemoState();
    return jsonRes({ ok: true });
  }
  if (path.startsWith('/api/discover')) {
    return jsonRes({ items: [], running: false });
  }

  // Fallback for any other non-critical endpoint
  return jsonRes({ ok: true });
}

export function installMockFetch(): void {
  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    let url: URL;
    try {
      url = new URL(rawUrl, window.location.href);
    } catch {
      return nativeFetch(input, init);
    }

    // Rewrite legacy static assets to work cleanly on both root (Vercel) and subpath (GitHub Pages)
    if (url.pathname.includes('/api/sift-static/contest-catalog.json')) {
      return nativeFetch(new URL('./legacy/contest-catalog.json', window.location.href).href, init);
    }
    if (url.pathname.startsWith('/legacy/')) {
      const rel = '.' + url.pathname;
      return nativeFetch(new URL(rel, window.location.href).href, init);
    }

    // Intercept all /api/* requests in pure-frontend demo mode
    if (url.pathname.startsWith('/api/')) {
      return handleMockApi(url, init);
    }

    return nativeFetch(input, init);
  };
}

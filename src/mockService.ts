// 拾序 SIFT · 纯前端 fetch 拦截与状态管理引擎（零后端、localStorage 持久化）
import {
  createInitialDemoState,
  GOVERNANCE_DATA,
  NOTICE_SAMPLES,
  TODAY_STR,
  type DemoState,
} from './mockData';

const STORAGE_KEY = 'sift.demo.state.v1';

let state: DemoState = loadDemoState();

function loadDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.jobs) && Array.isArray(parsed.sources)) {
        return parsed as DemoState;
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
    localStorage.removeItem('sift.opportunity.presentation.v1');
    sessionStorage.removeItem('sift.opportunity.folds');
  } catch {
    // ignore
  }
  saveDemoState();
}

function addReceipt(
  sourceName: string,
  kind: string,
  summary: string,
  opts: { sourceId?: string; status?: 'ok' | 'error'; changed?: boolean; error?: string; boundary?: string } = {}
): void {
  const now = new Date().toISOString();
  state.receipts.unshift({
    runId: `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sourceId: opts.sourceId || kind,
    sourceName,
    kind,
    status: opts.status || 'ok',
    changed: opts.changed ?? true,
    summary,
    error: opts.error || null,
    startedAt: now,
    endedAt: now,
    durationMs: Math.floor(120 + Math.random() * 480),
    boundary: opts.boundary || '仅限本机演示状态更新，未执行任何外部代投或越权写入',
  });
  if (state.receipts.length > 60) state.receipts.length = 60;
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

function buildCareerPayload() {
  const today = TODAY_STR();
  const decorated = state.jobs.map((j) => decorateWithAttention('career', j));
  const candidates = decorated.filter((j) => !j.attention.ignoredAt);
  const rules = buildThrottleRules('career');
  const reducedCount = decorated.filter((j) => j.attention.ignoredAt).length;

  const shixisengJobs = candidates.filter((j) => j.sourceId === 'shixiseng');
  const zhilianJobs = candidates.filter((j) => j.sourceId === 'zhilian');
  const officialJobs = candidates.filter((j) => j.sourceId === 'official');

  const dailyGroups = [
    { id: 'shixiseng', name: '实习僧（首选直连）', day: today, jobs: shixisengJobs },
    { id: 'zhilian', name: '智联招聘（备选）', day: today, jobs: zhilianJobs },
    { id: 'official', name: '公开官网渠道', day: today, jobs: officialJobs },
  ];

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
    scope: '在线演示版已预置脱敏示例岗位与技能拆解；完整后台自动巡检依托 Floatboat 客户端本地执行。',
    jobs: decorated,
    candidates,
    focus: candidates[0] || null,
    topCandidates: candidates.slice(0, 4),
    dailyGroups,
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
        id: 'shixiseng',
        name: '实习僧公开实习频道',
        url: 'https://www.shixiseng.com/',
        status: 'ok',
        coverage: `已精选 ${shixisengJobs.length} 个匹配岗位`,
        lastSuccessAt: state.lastTickAt,
      },
      {
        id: 'zhilian',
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
    mode: s.mode || 'real',
    intervalMinutes: s.intervalMinutes ?? s.intervalMin ?? 60,
  }));
  return {
    setupCompleted: state.setupCompleted,
    settings: {
      intervalMinutes: 30,
      paused: state.paused,
      desktopEnabled: true,
    },
    platformLabel: '在线交互演示版（浏览器沙箱）',
    runtime: { node: 'Static Demo v2.1.15', portable: true },
    status: {
      counts: {
        monitoringSince: new Date(Date.now() - 3 * 3600_000).toISOString(),
        checks: state.receipts.length + 12,
        runs: state.receipts.length + 12,
        batches: state.tickCount,
      },
      scheduler: {
        paused: state.paused,
        backgroundRunning: true,
        lastTickAt: state.lastTickAt,
        nextCheckInMs: 1800_000,
        ticks: state.tickCount,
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
          if (s.id === 'src-school-jwc') s.name = `${sc}教务处通知公告`;
          if (s.id === 'src-school-cxcy') s.name = `${sc}创新创业学院官网`;
          if (s.id === 'src-school-career') s.name = `${sc}学生就业指导中心`;
        }
        addReceipt(
          `学校官网自动发现 · ${sc}`,
          'school-discovery',
          `检测到你切换学校为「${sc}」，已自动匹配并挂载该校教务、双创与就业 3 个官方通知源。`
        );
      } else {
        addReceipt('个人资料更新', 'profile-update', `已更新个人画像（${state.profile.school} · ${state.profile.major} · ${state.profile.grade}），并同步重算机会匹配度。`);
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

  // 8. Sources & Scheduler Tick & Retry Failed
  if (path === '/api/scheduler/tick') {
    state.lastTickAt = new Date().toISOString();
    state.tickCount += 1;
    for (const s of state.sources) {
      s.lastCheckAt = state.lastTickAt;
      if (s.health === 'ok') s.lastSuccessAt = state.lastTickAt;
    }
    const okCount = state.sources.filter((s) => s.health === 'ok').length;
    addReceipt(
      '全量官网巡检（手动立即核对）',
      'manual-tick',
      `本轮共核对 ${state.sources.length} 个关注官网：${okCount} 个读取正常，无遗漏新通知。`
    );
    saveDemoState();
    return jsonRes({ ok: true, checked: state.sources.length, checkedAt: state.lastTickAt, status: buildStatePayload().status });
  }
  if (path === '/api/sources/retry-failed') {
    const failed = state.sources.filter((s) => s.health === 'error');
    const now = new Date().toISOString();
    const batchItems = failed.map((s) => {
      s.health = 'ok';
      s.error = null;
      s.lastCheckAt = now;
      s.lastSuccessAt = now;
      return { id: s.id, name: s.name, status: 'succeeded', runId: `retry-${Date.now().toString(36)}` };
    });
    if (failed.length) {
      addReceipt(
        '异常官网一键重试',
        'retry-failed',
        `已自动重试 ${failed.length} 个超时来源（${failed.map((x) => x.name).join('、')}），全部恢复正常读取。`
      );
      saveDemoState();
    }
    return jsonRes({ ok: true, batch: { id: `batch-${Date.now().toString(36)}`, status: 'succeeded', items: batchItems } });
  }
  if (path === '/api/sources/retry-failed/status') {
    return jsonRes({ batch: null });
  }
  if (path === '/api/sources' || path === '/api/real-sources') {
    if (method === 'GET') return jsonRes({ sources: state.sources });
    if (method === 'POST') {
      const newSrc = {
        id: `src-custom-${Date.now().toString(36)}`,
        name: body.name || body.url || '新增关注官网',
        url: body.url || 'https://example.edu.cn/',
        category: body.category || 'school',
        enabled: true,
        health: 'ok',
        lastCheckAt: new Date().toISOString(),
        lastSuccessAt: new Date().toISOString(),
        intervalMin: 60,
        note: '用户手动添加的官网监控源',
      };
      state.sources.unshift(newSrc);
      addReceipt('新增监控官网', 'source-add', `已将「${newSrc.name}」加入自动巡检列表。`);
      saveDemoState();
      return jsonRes({ ok: true, source: newSrc });
    }
  }
  if (path === '/api/sources/resolve') {
    const q = String(body.query || '').trim() || '高校教务处';
    return jsonRes({
      candidates: [
        { name: `${q}官方通知公告栏`, url: 'https://jwc.edu.cn/demo-resolved', category: 'school', note: '演示态智能识别候选地址' },
      ],
      note: '已为你找到官方通知入口候选，确认后即可加入监控。',
    });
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

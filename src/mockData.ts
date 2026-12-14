// 拾序 SIFT · 纯前端在线演示版模拟数据源（脱敏、自洽、零后端依赖）

export interface DemoState {
  profile: Record<string, any>;
  profileConfirmedAt: string;
  setupCompleted: boolean;
  jobs: any[];
  contests: any[];
  liveFeed: any[];
  sources: any[];
  jobPlatforms: any[];
  attentionActions: Record<string, any>;
  noticeItems: any[];
  receipts: any[];
  filtered: any[];
  localDocs: any[];
  localLoaded: boolean;
  adoptedTopics: string[];
  paused: boolean;
  careerPaused: boolean;
  lastTickAt: string;
  tickCount: number;
}

function isoOffsetDays(days: number): string {
  const d = new Date(Date.now() + days * 86400_000 + 8 * 3600_000);
  return d.toISOString().slice(0, 10);
}

function isoAgoMinutes(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

export const TODAY_STR = (): string => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);

export const NOTICE_SAMPLES = [
  {
    id: 'dachuang-emoji',
    label: '试试示例群公告 · 大创申报（双截止+避坑）',
    source: '学院创新创业通知群',
    sourceLabel: '学院创新创业通知群',
    text: `@所有人 📢 2026年大学生创新创业训练计划（大创）校级立项申报启动！
⏰ 重要时间节点（千万别记错）：
1️⃣ 院系初审材料提交截止：${isoOffsetDays(5)} 17:00 前，发送至学院双创邮箱 dachuang@edu.cn（命名格式：学号-姓名-项目名称，必须交 PDF 版，Word 退回不审！）
2️⃣ 学校教务系统网报截止：${isoOffsetDays(12)} 23:59，登录双创管理平台 https://cy.ncss.cn 填写立项表。
⚠️ 避坑提醒：每人限主持 1 项，跨学院组队须由负责人所在学院统一报送；逾期系统自动关闭，不接受补交！
✨ 立项后可获 2 个创新创业二课学分，省级以上另有经费支持。`,
  },
  {
    id: 'two-notices',
    label: '一次粘两条群通知（自动拆 2 卡）',
    source: '年级通知群',
    sourceLabel: '年级通知群',
    text: `【通知一】关于提交本学期素质拓展学分认定材料的通知：请各位同学于 ${isoOffsetDays(3)} 18:00 前在“智慧学工”小程序上传证书扫描件，逾期计入下学期。

【通知二】2026 粤港澳大湾区 AI 应用创新赛宣讲会暨组队交流：${isoOffsetDays(7)} 19:30 在学术报告厅二楼举行，需提前填写报名问卷 https://www.wjx.cn/vm/demo-sift.aspx 占座。`,
  },
  {
    id: 'tomorrow-urgent',
    label: '明天截止的材料提交（站内立刻提醒）',
    source: '班委群',
    sourceLabel: '班委群',
    text: `【紧急提醒】各位同学，本学期创新实践课程选题确认表必须在明天（${isoOffsetDays(1)}）16:00 前提交至教务处在线表单 https://docs.qq.com/form/demo-sift ，未提交将影响本学期平时成绩，请互相转告！`,
  },
];

export const GOVERNANCE_DATA = {
  actions: [
    {
      level: 'auto',
      name: '公开官网定时巡检与去重',
      detail: '仅读取你勾选的高校教务、双创及公开赛事/招聘页，记录原文变化与时间线，不修改任何外部页面。',
    },
    {
      level: 'auto',
      name: '群通知结构化提炼与截止拆解',
      detail: '从你主动粘贴的通知文本中提取截止时间、提交渠道与避坑规则，先生成待确认卡片，由你确认后再托管。',
    },
    {
      level: 'authorized',
      name: '结合个人画像做 AI 匹配与 3 步备考建议',
      detail: '仅在你确认个人资料并勾选授权后，将公开岗位/赛事与你的阶段、方向对照，生成可核验的匹配依据。',
    },
    {
      level: 'authorized',
      name: '授权目录内本地文档只读索引',
      detail: '只在你显式选择的文件夹内做本地检索与主题关联，不扫描全盘，不将原文件上传至第三方服务器。',
    },
    {
      level: 'recommend',
      name: '机会筛选、降频与今日行动清单',
      detail: '所有推荐均可点「暂不考虑」触发同类降频（1 次暂缓 1 天，3 次降频 7 天），且绝不吞掉已盯盘提醒。',
    },
    {
      level: 'forbidden',
      name: '严禁自动代投简历 / 自动替你报名',
      detail: '拾序 SIFT 严格保留人工决策与官方投递边界，绝不代填表单、绝不代发简历、绝不替用户做外部提交。',
    },
    {
      level: 'forbidden',
      name: '严禁私自读取未授权文件或删除本地资料',
      detail: '不触碰你未选择的磁盘目录，不对本机文件执行任何写入、移动或删除操作。',
    },
  ],
  identity: {
    name: '拾序 SIFT（在线交互演示版）',
    runsAs: '纯前端浏览器沙箱模拟运行（完整后台盯盘与定时巡检依托 Floatboat 客户端本地执行）',
    canAccess: [
      '浏览器本地 localStorage 演示状态（可随时点击右下角「重置演示」清空）',
      '内置脱敏示例岗位、赛事目录、示例群通知与 4 份脱敏示例文档',
    ],
    cannotAccess: [
      '你的真实电脑文件系统、浏览器 Cookie 或外部招聘账号',
      '自动代投、自动报名或向任何外部网站提交数据',
    ],
    llm: { label: '内置 AI 解读引擎（演示态模拟）' },
    llmNote: '在 Floatboat 客户端内自动接入内置模型，无需自备 API Key',
  },
  receiptFields: [
    '执行时间与任务编号（runId），精确到秒且按时间倒序留痕',
    '来源名称与操作类型（自动巡检 / 手动核对 / 盯盘变动 / 通知托管 / 偏好降频）',
    '可读状态与结果摘要（正常、有变动、异常原因或已过滤理由）',
    '权限边界校验结论（确认未触发越权投递或未授权写入）',
  ],
};

export function createInitialDemoState(): DemoState {
  const now = new Date().toISOString();
  const today = TODAY_STR();

  return {
    profile: {
      name: '林溪（示例）',
      school: '复旦大学',
      major: '新闻传播学',
      grade: '大一',
      education: '本科',
      college: '新闻学院',
      campus: '邯郸校区',
      graduationYear: 2029,
      interests: ['AI产品', '内容运营', '市场调研', '创新创业'],
      directions: ['AI产品', '内容运营', '市场调研', '创新创业'],
      cities: ['上海', '广州', '深圳', '远程'],
      goals: '看懂 AI 产品、内容运营与增长岗的高频能力要求，积累可展示作品并追踪适合低年级参加的创新竞赛',
      remotePreferred: true,
      paidPreferred: true,
      europeanPreferred: false,
      daysPerWeek: 3,
      hoursPerDay: 2,
      monthsAvailable: 4,
      english: 'CET-4 备考，口语良好',
      availabilityNotes: '课余与周末可投入，支持长期远程协作，寒暑假时间充裕',
      skills: 'AI 工具工作流，文案与内容策划，市场调研，Excel，原型与交互体验',
      experiences: '院级新媒体社团内容组核心成员，独立完成过 10+ 篇校园专题推文与活动复盘',
      projects: '正在独立打磨 AI 效率工作台「拾序 SIFT」及校园大创市场调研课题',
      hasInternship: false,
      teamPreference: '愿意组队',
      watchKeywords: ['大创', 'AI', '实习', '截止', '申报'],
      preferredMaxMonths: 6,
    },
    profileConfirmedAt: isoAgoMinutes(45),
    setupCompleted: true,
    paused: false,
    careerPaused: false,
    lastTickAt: isoAgoMinutes(6),
    tickCount: 14,

    jobs: [
      {
        id: 'job-ai-growth',
        title: 'AI 商业运营与用户增长实习生（远程）',
        company: '深度智见大模型（DeepInsight AI）',
        location: '远程办公 · 不限城市',
        salary: '150-250元/天（优秀者有月度奖金）',
        sourceId: 'shixiseng',
        sourceName: '实习僧',
        url: 'https://www.shixiseng.com/intern/demo-deepinsight-ai',
        publishedAt: today,
        body: '【你要做什么】\n1. 市场研究与用户洞察：研究 AI 人才市场、求职者需求与行业趋势。\n2. 内容营销与用户增长：研究小红书优质内容、热门选题，参与文案撰写与图文制作。\n3. 经营数据分析：分析内容流量、咨询与转化数据，识别业务瓶颈。\n4. AI 应用与效率创新：利用大模型优化调研、内容生产与业务流程。\n【我们希望你】\n本科及以上在校生，专业不限，对 AI、商业、产品或创新创业有浓厚兴趣；善于使用 AI 工具，有独立思考能力，每周可投入 2-5 天，支持远程实习。',
        relevance: {
          tier: { tier: 'fit', label: '高度匹配 · 远程友好', note: '专业不限、明确鼓励用 AI 工具提效且支持每周 2-5 天远程，与你当前阶段高度契合' },
          matchedCities: ['远程'],
          remoteHit: true,
          matches: ['AI产品', '内容运营', '市场调研', '小红书'],
          directionHits: 4,
          cityMatch: true,
        },
        ai: {
          reason: '专业不限且接受每周 2-5 天远程，非常看重「用 AI 解决真实业务问题」与小红书增长实操，正好能放大你的 AI 工具工作流与内容策划优势。',
          profileQuotes: ['关注方向：AI产品、内容运营、市场调研', '偏好：支持长期远程，每周可投入 3 天'],
          gaps: ['可提前准备 1 份针对 AI 垂直赛道的爆款选题拆解样例，面试时直接展示商业洞察力。'],
          todaySteps: [
            '对照「AI 商业运营」JD，把你用 AI 搭建工作流/做调研的实操经历浓缩成 3 条量化成果，替换泛泛的社团描述。',
            '挑 3 篇小红书 AI 赛道高赞笔记，写一页《选题钩子 + 转化路径拆解》作为作品集附件。',
            '确认自己每周稳定可投入的 3 个时段，核对官方渠道在招状态后由本人决定是否投递。',
          ],
          todaySummary: '该岗由大厂 AI 背景创始人直带且不限年级，重点考察 AI 提效落地与增长思维，建议先补一页小红书拆解样例。',
        },
        skillBreakdown: {
          skills: [
            { label: 'AI 工具工作流', priority: 'required', description: '用大模型优化市场调研、内容生产与数据分析流程', quote: '善于使用 AI 工具，愿意探索新的工作方法' },
            { label: '小红书内容增长', priority: 'required', description: '热门选题策划、图文制作与评论区转化洞察', quote: '研究小红书优质内容、热门选题及用户反馈' },
            { label: '市场调研与洞察', priority: 'required', description: '竞品拆解、用户痛点访谈与商业机会提炼', quote: '研究 AI 人才市场、求职者需求及竞争机构' },
            { label: '经营数据分析', priority: 'preferred', description: '追踪流量、咨询与转化漏斗，定位业务瓶颈', quote: '分析内容流量、客户咨询、销售转化数据' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'grade', label: '年级要求', status: 'met', quote: '本科及以上在校生，专业不限' },
            { field: 'days', label: '每周出勤', status: 'met', quote: '每周 2~5 天，远程实习，时段可协商' },
            { field: 'months', label: '实习周期', status: 'met', quote: '预计 2~3 个月，表现优秀可长期合作' },
          ],
          notes: ['支持 100% 远程办公，适合课余弹性安排'],
        },
      },
      {
        id: 'job-ai-ux',
        title: 'UX 产品体验设计实习生｜AI 产品方向（远程）',
        company: '完美跃迁 AI（Perfects.AI）',
        location: '上海 · 支持远程',
        salary: '200-300元/天',
        sourceId: 'shixiseng',
        sourceName: '实习僧',
        url: 'https://www.shixiseng.com/intern/demo-perfects-ai-ux',
        publishedAt: today,
        body: '【岗位职责】\n1. 参与 AI Agent 产品的核心交互流程设计与体验走查，打磨自然、克制的人机协同界面。\n2. 收集真实用户反馈，输出可用性问题清单与信息架构优化方案。\n3. 协助产品经理完成原型验证与版本迭代验收。\n【任职要求】\n1. 对 AI 产品体验有敏锐直觉，有完整 AI 应用/工具从 0 到 1 设计或评测经历者优先。\n2. 熟悉 Figma 或主流原型/前端协作方式，表达清晰，能独立推进小模块优化。',
        relevance: {
          tier: { tier: 'fit', label: '高度匹配 · 作品集加分', note: '明确偏好有 AI Agent 体验打磨经历的同学，你的工作台设计经验可直接作为核心证明' },
          matchedCities: ['上海', '远程'],
          remoteHit: true,
          matches: ['AI产品', 'UX体验', '原型设计'],
          directionHits: 3,
          cityMatch: true,
        },
        ai: {
          reason: '聚焦 AI Agent 交互与可用性走查，极度看重「做过真实 AI 产品体验迭代」的案例，你的项目经历能形成降维打击。',
          profileQuotes: ['项目经历：独立打磨 AI 效率工作台「拾序 SIFT」', '希望城市：上海 / 远程'],
          gaps: ['建议把产品迭代前后的 3 组界面对比截图（问题 → 改版思路 → 结果）整理成 1 页体验复盘。'],
          todaySteps: [
            '从你的 AI 项目中挑选 2 个最典型的交互改版前后对比（如信息层级降噪、引导动线闭环），做成 1 页案例卡。',
            '体验 2 款主流 AI Agent 产品（如 Cursor / Perplexity），记录 3 条具体 UX 痛点与改进建议。',
            '核对每周远程协作沟通时段，确认官网在招状态后自主决策投递。',
          ],
          todaySummary: '该岗看重真实 AI 产品的体验直觉与迭代复盘能力，把你的改版对比做成 1 页案例卡最提分。',
        },
        skillBreakdown: {
          skills: [
            { label: 'AI 产品体验拆解', priority: 'required', description: '梳理人机协同交互路径，发现并收敛体验断点', quote: '参与 AI Agent 产品核心交互流程设计与体验走查' },
            { label: '可用性测试与用户洞察', priority: 'required', description: '从用户卡点提炼可执行的信息架构优化方案', quote: '收集真实用户反馈，输出可用性问题清单' },
            { label: '原型验证与产品协同', priority: 'preferred', description: '能用 Figma 或可交互 Demo 快速验证设计方案', quote: '协助产品经理完成原型验证与版本迭代验收' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'grade', label: '年级要求', status: 'met', quote: '本科及以上在校生，重作品不唯年级' },
            { field: 'days', label: '每周出勤', status: 'met', quote: '每周 3 天及以上，支持远程' },
          ],
          notes: ['附上在线交互 Demo 链接会大幅提升初筛通过率'],
        },
      },
      {
        id: 'job-ai-content',
        title: 'AI 科技内容实习生（远程）',
        company: '36氪',
        location: '北京 · 支持远程',
        salary: '150-200元/天',
        sourceId: 'shixiseng',
        sourceName: '实习僧',
        url: 'https://www.shixiseng.com/intern/demo-36kr-ai-content',
        publishedAt: isoOffsetDays(-1),
        body: '【岗位职责】\n1. 追踪海内外大模型、AI Agent 与消费级 AI 应用前沿动态，协助完成选题策划与资料核实。\n2. 参与行业深度稿件、工具评测与创投人物访谈的整理与撰写。\n【任职要求】\n1. 新闻传播、经管或理工科背景均可，对 AI 行业保持高敏度。\n2. 文字表达扎实、逻辑清晰，具备快速检索英文一手信源并提炼观点的能力。',
        relevance: {
          tier: { tier: 'fit', label: '专业对口 · 品牌背书强', note: '新闻传播背景 + AI 行业敏锐度的黄金交叉口，头部科技媒体背书含金量高' },
          matchedCities: ['远程'],
          remoteHit: true,
          matches: ['内容运营', 'AI产品', '新闻传播'],
          directionHits: 3,
          cityMatch: true,
        },
        ai: {
          reason: '与你的新闻传播专业和 AI 兴趣高度重合，头部科技媒体实习能迅速建立行业人脉与作品背书。',
          profileQuotes: ['专业：新闻传播学', '经历：独立完成 10+ 篇校园专题推文'],
          gaps: ['建议准备 1 篇 800-1200 字的 AI 工具/产品深度评测样稿，证明你能把复杂技术讲清楚。'],
          todaySteps: [
            '挑 1 个近期热门 AI 应用（如 AI Agent 效率工具），写一篇 800 字「功能拆解 + 商业观察」试稿。',
            '整理你过往发表过阅读量或反馈最好的 2 篇长文链接，附 1 句写作思路说明。',
            '核对每周交稿节奏与远程沟通要求，确认后决定是否投递。',
          ],
          todaySummary: '头部科技媒体看重「一手信源检索 + 清晰拆解 AI 产品」的能力，带 1 篇 AI 评测样稿最稳妥。',
        },
        skillBreakdown: {
          skills: [
            { label: 'AI 行业选题策划', priority: 'required', description: '追踪海内外大模型与 Agent 趋势，捕捉高价值议题', quote: '追踪海内外大模型、AI Agent 前沿动态' },
            { label: '深度文案与结构化表达', priority: 'required', description: '将复杂技术产品转化为逻辑清晰的评测或深度稿', quote: '文字表达扎实、逻辑清晰，参与工具评测撰写' },
            { label: '一手信源检索与核实', priority: 'preferred', description: '快速阅读官方发布与英文资料，保证事实准确', quote: '具备快速检索英文一手信源并提炼观点的能力' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'major', label: '专业背景', status: 'met', quote: '新闻传播、经管或理工科背景均可' },
            { field: 'days', label: '远程协作', status: 'met', quote: '支持远程实习，按选题排期交付' },
          ],
          notes: ['建议投递时直接附上 1-2 篇 AI 主题原创作品链接'],
        },
      },
      {
        id: 'job-overseas-ops',
        title: '海外社媒内容运营实习生（远程）',
        company: '哇喂科技',
        location: '广州 · 支持远程',
        salary: '150-200元/天',
        sourceId: 'shixiseng',
        sourceName: '实习僧',
        url: 'https://www.shixiseng.com/intern/demo-wawei-overseas',
        publishedAt: isoOffsetDays(-1),
        body: '【岗位职责】\n1. 协助运营品牌海外社媒账号（TikTok / Instagram / YouTube Shorts），策划短视频脚本与图文选题。\n2. 借助 AI 生成与剪辑工具提升素材产出效率，追踪曝光、互动与粉丝增长数据。\n【任职要求】\n1. 网感好、熟悉海外社媒内容生态，具备良好英语读写能力。\n2. 有短视频剪辑或社媒账号起号经验者优先，支持居家远程。',
        relevance: {
          tier: { tier: 'benchmark', label: '拓展参考 · 广州/远程', note: '结合内容策划与 AI 提效的出海增长岗，适合锻炼跨文化网感与数据复盘' },
          matchedCities: ['广州', '远程'],
          remoteHit: true,
          matches: ['内容运营', '海外社媒', 'AI 工具工作流'],
          directionHits: 2,
          cityMatch: true,
        },
        ai: {
          reason: '既贴合广州本地又支持远程，将你的内容策划能力与 AI 多模态提效工具结合，适合低年级快速积累真实增长数据。',
          profileQuotes: ['希望城市：广州 / 远程', '英语情况：口语良好'],
          gaps: ['可提前拆解 3 条 TikTok 爆款产品短视频的前 3 秒钩子，准备英文脚本样例。'],
          todaySteps: [
            '挑 1 个出海消费品或 AI 工具账号，拆解其近 5 条高赞 TikTok 视频的开头 3 秒钩子与互动话术。',
            '用 AI 辅助生成 1 份 30 秒英文短视频分镜脚本，作为运营网感证明。',
            '确认英语书面沟通与周出勤天数要求。',
          ],
          todaySummary: '海外社媒岗看重前 3 秒网感与数据复盘习惯，带 1 份短视频脚本拆解即可脱颖而出。',
        },
        skillBreakdown: {
          skills: [
            { label: '海外社媒运营', priority: 'required', description: '熟悉 TikTok / IG 内容机制与互动增长玩法', quote: '协助运营品牌海外社媒账号，策划短视频脚本' },
            { label: 'AI 内容生产提效', priority: 'preferred', description: '运用 AI 辅助文案、分镜与素材批量制作', quote: '借助 AI 生成与剪辑工具提升素材产出效率' },
            { label: '英语读写与网感', priority: 'required', description: '能撰写自然地道的英文社媒贴文与评论互动', quote: '具备良好英语读写能力，熟悉海外内容生态' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'days', label: '出勤方式', status: 'met', quote: '支持居家远程，每周 3 天以上' },
          ],
          notes: ['广州本地团队，暑期可按需切换线下交流'],
        },
      },
      {
        id: 'job-remote-bd',
        title: '商务拓展与市场调研实习生（新加坡公司·远程）',
        company: '华志企业咨询',
        location: '居家办公 · 远程',
        salary: '150-200元/天',
        sourceId: 'zhilian',
        sourceName: '智联招聘',
        url: 'https://www.zhaopin.com/demo-huazhi-bd',
        publishedAt: isoOffsetDays(-2),
        body: '【工作内容】\n1. 调研潜在客户、合作伙伴、市场及业务机会。\n2. 协助准备提案、演示文稿及销售资料，整理潜在客户与 BD 活动记录。\n3. 协助市场调研并关注行业竞争对手动态。\n【岗位信息】\n1. 新加坡公司，100% 居家办公。\n2. 实习时间及安排可进一步沟通，表现良好可延长或考虑转正。',
        relevance: {
          tier: { tier: 'benchmark', label: '远程拓展 · 弹性安排', note: '跨国远程协作与结构化调研训练，时间高度弹性，适合低年级积累商业视野' },
          matchedCities: ['远程'],
          remoteHit: true,
          matches: ['市场调研', '商务拓展', '远程'],
          directionHits: 2,
          cityMatch: true,
        },
        ai: {
          reason: '100% 居家办公且实习安排可协商，核心锻炼潜在客户调研、提案 PPT 与结构化跟进能力，对商业分析与产品方向均有迁移价值。',
          profileQuotes: ['关注方向：市场调研', '技能：Excel，演示与表达'],
          gaps: ['建议提前准备 1 份用表格/看板管理潜在客户调研清单的示例，体现做事有条理。'],
          todaySteps: [
            '用 Excel 或飞书多维表格搭 1 份「行业潜在合作伙伴调研追踪表」模板，展示你的结构化组织力。',
            '复盘 1 次你独立推进并汇报结果的校园调研/项目经历，准备 2 分钟自我介绍。',
            '核对远程跨时区沟通要求与周投入时长。',
          ],
          todaySummary: '新加坡远程 BD 岗重视靠谱度、信息检索与清晰汇报，带一份结构化调研表模板很加分。',
        },
        skillBreakdown: {
          skills: [
            { label: '市场调研与洞察', priority: 'required', description: '系统收集目标行业、客户与竞品动态信息', quote: '调研潜在客户、合作伙伴、市场及业务机会' },
            { label: '商业提案与文档整理', priority: 'required', description: '制作清晰专业的演示文稿并维护客户跟进记录', quote: '协助准备提案、演示文稿及销售资料' },
            { label: '沟通协作与独立推进', priority: 'required', description: '远程环境下及时同步进度与跨团队跟进', quote: '能够独立完成任务，并及时向团队汇报进度' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'days', label: '办公方式', status: 'met', quote: '新加坡公司，居家办公，实习时间可协商' },
          ],
          notes: ['跨国远程实践经历对后续申请外企或咨询岗有加分'],
        },
      },
      {
        id: 'job-data-python',
        title: 'AI 产品数据与策略实习生',
        company: '星河智算科技',
        location: '深圳 / 广州',
        salary: '200-260元/天',
        sourceId: 'official',
        sourceName: '企业官网直招',
        url: 'https://careers.demo-xinghe.ai/intern/data-strategy',
        publishedAt: isoOffsetDays(-2),
        body: '【岗位职责】\n1. 协助 AI 应用产品团队建立用户留存、功能渗透与提示词效果评测指标体系。\n2. 使用 Python / SQL 进行日常数据提取与可视化看板搭建，输出业务优化建议。\n【任职要求】\n1. 计算机、数据科学、统计学或对数据分析有扎实积累的在校生。\n2. 熟悉 Python 或 SQL，具备良好逻辑思维与产品意识。',
        relevance: {
          tier: { tier: 'benchmark', label: '能力蓝图 · 数据进阶', note: '大一大二先看清数据策略岗的高频硬技能（SQL/Python/指标拆解），提前按图补齐' },
          matchedCities: ['深圳', '广州'],
          remoteHit: false,
          matches: ['AI产品', '数据分析', 'Python'],
          directionHits: 2,
          cityMatch: true,
        },
        ai: {
          reason: '典型的 AI 产品数据策略岗，现阶段可作为「能力蓝图」参考：补齐 SQL 基础与指标拆解后，暑期可直接冲刺。',
          profileQuotes: ['希望城市：广州、深圳', '关注方向：AI产品'],
          gaps: ['当前画像尚未标注 SQL / Python 数据分析项目，建议先做一个小型留存看板练习补齐。'],
          todaySteps: [
            '对照 JD 列出 SQL 常用查询与指标拆解（留存、转化、功能渗透率）的 3 个待学知识点。',
            '拿 1 份公开数据集做一页可视化分析结论，验证自己的数据叙事能力。',
            '标记为暑期冲刺参考，暂不急于投递。',
          ],
          todaySummary: '适合作为低年级「能力蓝图」，先按 JD 高频技能补齐 SQL 与指标体系，暑期再冲刺。',
        },
        skillBreakdown: {
          skills: [
            { label: '经营数据分析', priority: 'required', description: '搭建留存、渗透与转化指标体系并定位原因', quote: '建立用户留存、功能渗透与效果评测指标体系' },
            { label: 'Python / SQL 数据处理', priority: 'required', description: '日常取数、清洗与自动化可视化看板', quote: '使用 Python / SQL 进行日常数据提取与看板搭建' },
            { label: 'AI 产品体验拆解', priority: 'preferred', description: '结合评测数据反推 AI 提示词与交互优化', quote: '提示词效果评测指标体系，输出业务优化建议' },
          ],
          note: '技能点提炼自公开 JD 原文，仅作备考与能力对齐参考。',
        },
        assessment: {
          eligible: true,
          state: 'ok',
          conditions: [
            { field: 'city', label: '工作地点', status: 'met', quote: '深圳 / 广州' },
            { field: 'skills', label: '技术工具', status: 'unknown', quote: '熟悉 Python 或 SQL（待核实当前掌握度）' },
          ],
          notes: ['大一大二建议先按技能清单做 1 个小作品'],
        },
      },
    ],

    contests: [
      {
        id: 'contest-dachuang-2026',
        title: '2026 年国家级大学生创新创业训练计划（大创）校级立项',
        sourceName: '教务处与双创学院官网',
        url: 'https://cy.ncss.cn/demo-dachuang-2026',
        state: 'recommended',
        days: 12,
        deadline: { date: isoOffsetDays(12), time: '23:59', purpose: 'registration', at: isoOffsetDays(12) + 'T23:59:00+08:00' },
        relevance: { matches: ['创新创业', 'AI产品', '市场调研'] },
        analysis: {
          aiUsed: true,
          title: '2026 年大学生创新创业训练计划（大创）校级立项',
          eligibility: 'match',
          reason: '大一/大二在校本科生均可申报，适合把你正在做的 AI 工具或调研课题正式立项，拿经费与结项背书。',
          evidenceQuote: '面向全日制普通本科在校生，鼓励跨学科组建 3-5 人团队申报创新训练或创业实践项目。',
          personalFit: {
            reason: '低年级立项周期充裕，且你的「拾序 SIFT」或校园调研想法可直接复用为立项核心方案。',
            userEvidence: [{ quote: '年级：大一 · 方向：创新创业、AI产品' }],
            officialQuote: '全日制本科在校生均可作为负责人申报，立项周期 1 年。',
          },
          timeInvestment: { reason: '前期仅需 3-5 天打磨申报书与找指导老师，投入产出比极高。' },
          requirements: [
            { requirement: '在校本科生身份', status: 'met', quote: '全日制普通本科在校生' },
            { requirement: '指导教师确认', status: 'unknown', quote: '需联系 1 名校内中级及以上职称教师指导' },
          ],
        },
        body: '2026 年度大学生创新创业训练计划校级立项正式启动。请各团队于院系初审前完成立项申请书 PDF 定稿，并按期在全国大创平台填报。',
      },
      {
        id: 'contest-internet-plus',
        title: '中国国际大学生创新大赛（2026）高教主赛道校赛预通知',
        sourceName: '全国大学生创业服务网',
        url: 'https://cy.ncss.cn/demo-internet-plus-2026',
        state: 'recommended',
        days: 26,
        deadline: { date: isoOffsetDays(26), time: '18:00', purpose: 'registration', at: isoOffsetDays(26) + 'T18:00:00+08:00' },
        relevance: { matches: ['创新创业', 'AI产品', '内容运营'] },
        analysis: {
          aiUsed: true,
          title: '中国国际大学生创新大赛（2026）校赛预通知',
          eligibility: 'match',
          reason: '教育部认可度最高的 A 类双创赛事，高教主赛道本科生创意组非常适合展示已跑通的 AI 产品原型。',
          evidenceQuote: '高教主赛道下设本科生创意组，面向尚未注册公司但已有产品原型或服务方案的本科生团队。',
          personalFit: {
            reason: '你已有可交互产品原型与清晰痛点场景，报本科生创意组比纯 PPT 团队优势明显。',
            userEvidence: [{ quote: '项目：独立打磨 AI 效率工作台' }],
            officialQuote: '本科生创意组要求项目具有较好的创意和较为成型的产品原型或服务模式。',
          },
          timeInvestment: { reason: '需准备 15 页路演 PPT 与商业计划书，建议与大创材料一鱼两吃。' },
          requirements: [
            { requirement: '本科生创意组资格', status: 'met', quote: '参赛团队负责人须为全日制本科在校生' },
          ],
        },
        body: '中国国际大学生创新大赛校赛预通知已发布，欢迎有 AI 应用、数字文创或社会服务原型的团队提前备赛。',
      },
      {
        id: 'contest-market-research',
        title: '第十六届全国大学生市场调查与分析大赛校级选拔赛',
        sourceName: '正大杯市调大赛官网',
        url: 'https://www.china-cssc.org/demo-market-2026',
        state: 'recommended',
        days: 19,
        deadline: { date: isoOffsetDays(19), time: '17:00', purpose: 'registration', at: isoOffsetDays(19) + 'T17:00:00+08:00' },
        relevance: { matches: ['市场调研', '内容运营', '商业分析'] },
        analysis: {
          aiUsed: true,
          title: '全国大学生市场调查与分析大赛（正大杯）校级选拔',
          eligibility: 'match',
          reason: '商科/新传/文理通用的高含金量调研赛事，产出的调研报告可直接作为商业分析或运营实习的作品集。',
          evidenceQuote: '不限专业，个人先通过知识赛网考，再 3-5 人组队完成企业命题或自选主题市场调研报告。',
          personalFit: {
            reason: '与你关注的「市场调研」方向 100% 契合，且低年级参赛容易在组队中承担问卷设计与洞察撰写核心角色。',
            userEvidence: [{ quote: '关注方向：市场调研、内容运营' }],
            officialQuote: '全日制在校本科生不限年级与专业均可报名知识赛。',
          },
          timeInvestment: { reason: '网考仅需 2 小时刷题准备，后续团队报告周期约 1 个月。' },
          requirements: [
            { requirement: '专业与年级限制', status: 'met', quote: '本科生不限年级、不限专业' },
          ],
        },
        body: '正大杯全国大学生市场调查与分析大赛本科组报名通道已开放，含个人知识赛与团队实践赛两阶段。',
      },
      {
        id: 'contest-computer-design',
        title: '中国大学生计算机设计大赛（人工智能应用与数媒交互类）',
        sourceName: '中国大学生计算机设计大赛官网',
        url: 'https://jsjds.blcu.edu.cn/demo-2026',
        state: 'uncertain',
        days: 34,
        deadline: { date: isoOffsetDays(34), time: '20:00', purpose: 'submission', at: isoOffsetDays(34) + 'T20:00:00+08:00' },
        relevance: { matches: ['AI产品', '内容运营', '交互设计'] },
        analysis: {
          aiUsed: true,
          title: '中国大学生计算机设计大赛（数媒与 AI 应用类）',
          eligibility: 'uncertain',
          reason: '包含信息可视化、微课与 AI 应用赛道，非计算机专业亦可跨院组队，但需核对本校今年分配的校赛名额。',
          evidenceQuote: '部分赛道允许非计算机专业学生跨学科组队申报，具体以本校教务处校赛细则为准。',
          personalFit: {
            reason: '若你与 1 名技术同学组队，可将 AI 产品前端交互与可视化叙事作为核心亮点参赛。',
            userEvidence: [{ quote: '意愿：愿意组队 · 技能：原型与交互体验' }],
            officialQuote: '建议提前核对本校本年度承办学院与作品提交限项。',
          },
          timeInvestment: { reason: '需提交可运行作品 + 演示视频，适合有现成原型时顺带冲奖。' },
          requirements: [
            { requirement: '校内限项与跨院组队规则', status: 'unknown', quote: '以本校教务处校级选拔通知为准' },
          ],
        },
        body: '中国大学生计算机设计大赛面向全国普通高校本科生开放，涵盖软件应用、数媒设计、人工智能应用等大类。',
      },
    ],

    liveFeed: [
      {
        id: 'live-1',
        title: '关于开展 2026 年本科生创新创业训练计划（大创）校级立项申报的通知',
        sourceName: '本校教务处与双创学院',
        url: 'https://cy.ncss.cn/demo-school-dachuang',
        publishedAt: today,
        updatedAt: isoAgoMinutes(6),
        isSchool: true,
      },
      {
        id: 'live-2',
        title: '中国国际大学生创新大赛（2026）校级选拔赛项目征集公告',
        sourceName: '本校创新创业学院',
        url: 'https://cy.ncss.cn/demo-school-cxcys',
        publishedAt: isoOffsetDays(-1),
        updatedAt: isoAgoMinutes(18),
        isSchool: true,
      },
      {
        id: 'live-3',
        title: '第十六届“正大杯”全国大学生市场调查与分析大赛本科组报名启动',
        sourceName: '全国市调大赛官网',
        url: 'https://www.china-cssc.org/demo-live-3',
        publishedAt: isoOffsetDays(-2),
        updatedAt: isoAgoMinutes(40),
        isSchool: false,
      },
      {
        id: 'live-4',
        title: '第十四届“赢在广州”暨粤港澳大湾区大学生创业大赛报名通知',
        sourceName: '大湾区双创赛事官网',
        url: 'https://hrssgz.gov.cn/demo-yingzaiguangzhou',
        publishedAt: isoOffsetDays(-3),
        updatedAt: isoAgoMinutes(55),
        isSchool: false,
      },
    ],

    sources: [
      {
        id: 'src-school-jwc',
        name: '本校教务处通知公告',
        url: 'https://jwc.fudan.edu.cn/',
        category: 'school',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(6),
        lastSuccessAt: isoAgoMinutes(6),
        intervalMin: 60,
        note: '自动巡检大创、学科竞赛、学分认定与推免政策更新',
      },
      {
        id: 'src-school-cxcy',
        name: '本校创新创业学院官网',
        url: 'https://cxcy.fudan.edu.cn/',
        category: 'school',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(6),
        lastSuccessAt: isoAgoMinutes(6),
        intervalMin: 60,
        note: '盯盘校级双创赛事、路演宣讲与孵化项目征集',
      },
      {
        id: 'src-school-career',
        name: '本校学生职业发展教育服务中心',
        url: 'https://career.fudan.edu.cn/',
        category: 'school',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(8),
        lastSuccessAt: isoAgoMinutes(8),
        intervalMin: 60,
        note: '同步校招宣讲会与名企实习内推公告',
      },
      {
        id: 'src-ncss',
        name: '全国大学生创业服务网（国创赛/大创）',
        url: 'https://cy.ncss.cn/',
        category: 'contest',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(6),
        lastSuccessAt: isoAgoMinutes(6),
        intervalMin: 120,
        note: '中国国际大学生创新大赛与国家级大创官方报名平台',
      },
      {
        id: 'src-cssc',
        name: '全国大学生市场调查与分析大赛官网',
        url: 'https://www.china-cssc.org/',
        category: 'contest',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(10),
        lastSuccessAt: isoAgoMinutes(10),
        intervalMin: 120,
        note: '正大杯市调大赛全国通知与赛程更新',
      },
      {
        id: 'src-jsjds',
        name: '中国大学生计算机设计大赛官网',
        url: 'https://jsjds.blcu.edu.cn/',
        category: 'contest',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(12),
        lastSuccessAt: isoAgoMinutes(12),
        intervalMin: 180,
        note: '人工智能应用与数媒交互类赛项通知',
      },
      {
        id: 'src-shixiseng',
        name: '实习僧公开实习频道（按画像精选）',
        url: 'https://www.shixiseng.com/',
        category: 'career',
        enabled: true,
        health: 'ok',
        lastCheckAt: isoAgoMinutes(6),
        lastSuccessAt: isoAgoMinutes(6),
        intervalMin: 60,
        note: '按当前画像筛出前 4 个高匹配远程/实习岗位',
      },
      {
        id: 'src-gba-timeout',
        name: '省级学科竞赛联合信息网（示例异常源）',
        url: 'https://edu.gd.gov.cn/demo-timeout',
        category: 'contest',
        enabled: true,
        health: 'error',
        lastCheckAt: isoAgoMinutes(9),
        lastSuccessAt: isoAgoMinutes(180),
        intervalMin: 120,
        error: 'Request timeout after 15000ms（演示异常源：可点击「一键重试全部异常」体验自动恢复）',
        note: '用于演示异常告警与一键重试留痕机制',
      },
    ],

    jobPlatforms: [
      {
        id: 'shixiseng',
        name: '实习僧',
        status: 'readable',
        running: false,
        autoRead: true,
        count: 4,
        lastSuccessAt: isoAgoMinutes(6),
      },
      {
        id: 'zhilian',
        name: '智联招聘',
        status: 'readable',
        running: false,
        autoRead: false,
        count: 1,
        lastSuccessAt: isoAgoMinutes(22),
      },
    ],

    attentionActions: {
      'career:job-ai-growth': {
        followed: true,
        watched: true,
        progressDay: today,
        preparationId: 'prep-initial-growth',
        acknowledged: [],
        watchState: {
          lastCheckAt: isoAgoMinutes(6),
          timeline: { label: '在招中 · 后台持续盯盘（每小时核对一次）' },
        },
        steps: {
          s1: { checked: false },
          s2: { checked: false },
          s3: { checked: false },
        },
      },
      'career:job-ai-ux': {
        followed: true,
        watched: true,
        progressDay: null,
        preparationId: null,
        acknowledged: [],
        watchState: {
          lastCheckAt: isoAgoMinutes(6),
          timeline: { label: '在招中 · 静默盯盘中（有变动再提醒）' },
        },
        steps: {},
      },
    },

    noticeItems: [
      {
        id: 'notice-held-demo-1',
        title: '中国国际大学生创新大赛（2026）校赛商业计划书初稿提交',
        source: '双创学院通知群',
        status: 'custody',
        deadline: { date: isoOffsetDays(9), time: '17:00', raw: `${isoOffsetDays(9)} 17:00` },
        daysUntilDeadline: 9,
        remindDate: isoOffsetDays(6),
        channel: '创新创业管理平台（PDF 版，≤20MB）',
        links: ['https://cy.ncss.cn/'],
        keyHighlights: ['⚠️ 避坑：必须转为 PDF 上传，文件名按“学院-负责人-项目名”规范，超时系统自动锁定'],
        rawText: `请各入围团队于 ${isoOffsetDays(9)} 17:00 前登录创新创业管理平台提交商业计划书初稿（PDF 版，≤20MB），命名格式：学院-负责人-项目名。`,
        createdAt: isoAgoMinutes(90),
        confirmedAt: isoAgoMinutes(88),
        completedAt: null,
      },
    ],

    receipts: [
      {
        runId: 'run-demo-005',
        sourceId: 'src-shixiseng',
        sourceName: '实习僧公开实习频道',
        kind: 'career-scan',
        status: 'ok',
        changed: true,
        summary: '按当前画像完成岗位核对，精选 4 个高匹配 AI 产品/内容运营远程实习并提取核心技能。',
        startedAt: isoAgoMinutes(6),
        endedAt: isoAgoMinutes(6),
        durationMs: 1420,
        boundary: '仅只读抓取与技能拆解，未执行任何外部投递',
      },
      {
        runId: 'run-demo-004',
        sourceId: 'src-school-jwc',
        sourceName: '本校教务处通知公告',
        kind: 'source-check',
        status: 'ok',
        changed: true,
        summary: '发现 1 条新通知《2026 年本科生创新创业训练计划（大创）校级立项申报》，已同步至机会中心。',
        startedAt: isoAgoMinutes(12),
        endedAt: isoAgoMinutes(12),
        durationMs: 890,
        boundary: '仅只读比对公开页面指纹，保留原文链接',
      },
      {
        runId: 'run-demo-003',
        sourceId: 'src-gba-timeout',
        sourceName: '省级学科竞赛联合信息网（示例异常源）',
        kind: 'source-check',
        status: 'error',
        changed: false,
        summary: '读取超时（15000ms），已保留上次有效记录并转入「异常与重试」待一键恢复。',
        error: 'Request timeout after 15000ms',
        startedAt: isoAgoMinutes(15),
        endedAt: isoAgoMinutes(15),
        durationMs: 15004,
        boundary: '异常显式告警，绝不静默吞错',
      },
      {
        runId: 'run-demo-002',
        sourceId: 'notice-custody',
        sourceName: '通知托管 · 双创学院通知群',
        kind: 'notice-confirm',
        status: 'ok',
        changed: true,
        summary: '已按你的确认托管「中国国际大学生创新大赛初稿提交」，将于截止前 3 天自动递入「今天要做」。',
        startedAt: isoAgoMinutes(88),
        endedAt: isoAgoMinutes(88),
        durationMs: 210,
        boundary: '先确认后托管，所有提醒留痕可撤销',
      },
      {
        runId: 'run-demo-001',
        sourceId: 'src-ncss',
        sourceName: '全国大学生创业服务网',
        kind: 'source-check',
        status: 'ok',
        changed: false,
        summary: '常规巡检完成，页面无实质变动，静默记录不打扰。',
        startedAt: isoAgoMinutes(120),
        endedAt: isoAgoMinutes(120),
        durationMs: 640,
        boundary: '无变化静默留痕，减少信息噪音',
      },
    ],

    filtered: [
      {
        runId: 'flt-demo-001',
        sourceId: 'src-school-jwc',
        sourceName: '本校教务处通知公告',
        title: '关于 2026 年春季学期教室多媒体设备例行检修的通知',
        reason: '属于常规后勤维护通知，与你的实习、竞赛及大创申报方向无关，已自动过滤不推送。',
        diff: '新增公告条目：2026 春季学期第三教学楼多媒体例行检修安排',
        startedAt: isoAgoMinutes(35),
      },
      {
        runId: 'flt-demo-002',
        sourceId: 'src-school-career',
        sourceName: '本校学生职业发展教育服务中心',
        title: '某传统制造企业 2026 届博士后科研工作站招聘启事',
        reason: '学历门槛为博士（当前画像：本科大一），存在明确硬条件冲突，已过滤减少干扰。',
        diff: '要求：国内外知名高校博士研究生毕业，全职进站两年',
        startedAt: isoAgoMinutes(62),
      },
    ],

    localDocs: [
      {
        id: 'doc-demo-1',
        name: '2026本科生创新创业训练计划_大创申报书草稿.txt',
        path: 'C:\\SIFT-Demo-Sandbox\\2026本科生创新创业训练计划_大创申报书草稿.txt',
        ext: '.txt',
        category: 'contest',
        size: 4820,
        mtime: now,
        readingStage: 'indexed',
        tags: ['创新创业', 'AI产品', '市场调研'],
        excerpt: '项目名称：拾序 SIFT —— 面向高校学生的反焦虑 AI 机会筛选与行动工作台。核心解决大学生在实习招聘、双创竞赛与群通知中的信息过载与错过截止痛点……',
        content: `项目名称：拾序 SIFT —— 面向高校学生的反焦虑 AI 机会筛选与行动工作台\n\n一、项目背景与痛点\n大学生同时面对教务网、双创网、实习平台与数十个课程/通知微信群，重要截止信息极易被淹没，而传统聚合工具只堆砌列表，反而加剧信息焦虑。\n\n二、核心方案\n1. 先看画像再筛选：按学校、专业、年级与远程偏好精准匹配，并把高频岗位拆解为可执行的技能蓝图。\n2. 群通知结构化托管：一键粘贴凌乱群公告，自动提取双截止时间、提交渠道与避坑规则。\n3. 边界清晰、可核验：坚持只读盯盘与人工决策，严禁越权代投简历或自动替报名。\n\n三、阶段计划\n- 第 1 阶段：完成在线交互 Demo 与首批 30 名高校种子用户访谈。\n- 第 2 阶段：迭代低年级能力蓝图与本地资料主题关联。`,
      },
      {
        id: 'doc-demo-2',
        name: 'AI产品与增长实习_个人简历与作品集要点.md',
        path: 'C:\\SIFT-Demo-Sandbox\\AI产品与增长实习_个人简历与作品集要点.md',
        ext: '.md',
        category: 'template',
        size: 3640,
        mtime: now,
        readingStage: 'indexed',
        tags: ['AI产品', '内容运营', '市场调研'],
        excerpt: '定位：AI 产品运营 / 内容增长 / UX 体验方向实习生。核心卖点：具备从 0 到 1 独立定义痛点、完成 AI 协同交互设计并跑通在线 Demo 的实操闭环……',
        content: `# 个人简历与作品集亮点备忘\n\n## 核心定位\n- AI 产品 / 商业运营 / AI 内容策划 / UX 体验设计实习生\n\n## 代表项目：拾序 SIFT（独立主导）\n- 洞察高校学生“信息多但不知道今天该做什么”的核心痛点，设计 5 模块闭环工作台。\n- 建立“反焦虑降噪 + 权限边界透明 + 执行回执可追溯”三项产品原则。\n- 通过多轮真实用户走查，迭代优化卡片信息层级、双截止避坑提取与 3 步定制备考建议。\n\n## 面试准备清单\n1. 提前发给面试官在线交互 Demo 链接，3 分钟内可亲手点完闭环。\n2. 准备 1 份小红书 AI 垂直赛道的选题拆解案例卡。`,
      },
      {
        id: 'doc-demo-3',
        name: '小红书AI效率赛道_内容选题与用户增长复盘笔记.txt',
        path: 'C:\\SIFT-Demo-Sandbox\\小红书AI效率赛道_内容选题与用户增长复盘笔记.txt',
        ext: '.txt',
        category: 'course',
        size: 2950,
        mtime: now,
        readingStage: 'indexed',
        tags: ['内容运营', '市场调研'],
        excerpt: '拆解 20 篇 AI 效率工具高赞笔记发现：首图对比（痛点前 vs 解决后）+ 评论区“求模板/求链接”引导，点击率平均提升 2.3 倍……',
        content: `小红书 AI 效率赛道内容复盘笔记\n\n1. 爆款标题公式\n- 痛点场景 + 反常识解法（例：“大一不想盲目海投？我用 AI 把 50 个 JD 拆成了 4 项核心能力”）\n\n2. 转化路径观察\n- 展示真实可操作的界面截图或 15 秒录屏，比纯文字推荐收藏率高 3 倍以上。\n- 结尾留下清晰的互动钩子，收集用户真实需求反哺产品迭代。`,
      },
      {
        id: 'doc-demo-4',
        name: '市场调研与用户访谈_校园信息过载问卷提纲.md',
        path: 'C:\\SIFT-Demo-Sandbox\\市场调研与用户访谈_校园信息过载问卷提纲.md',
        ext: '.md',
        category: 'course',
        size: 2480,
        mtime: now,
        readingStage: 'indexed',
        tags: ['市场调研', '创新创业'],
        excerpt: '面向 120 名大一至大三学生的调研提纲：重点验证“最怕漏掉哪类通知”“为什么收藏了实习却迟迟没准备”两项核心假设……',
        content: `# 校园信息过载调研问卷提纲\n\n1. 你目前平均加入多少个学院/课程/竞赛通知群？\n2. 过去一学期是否曾因为群消息刷屏而错过报名或材料提交截止？\n3. 面对大厂或创业公司实习 JD，你最大的卡点是：\n   - A. 看不懂到底缺哪些核心能力\n   - B. 不知道大一大二能不能投\n   - C. 收藏了很多但不知道今天第一步做什么`,
      },
    ],
    localLoaded: true,
    adoptedTopics: ['AI产品'],
  };
}

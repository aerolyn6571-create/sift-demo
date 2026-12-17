let CAREER_SKILL_FILTER='',CAREER_SKILL_EXPAND=false,CAREER_QUICK_FILTER='all',CAREER_SKILL_EXPLAIN=false;
function shortSkillLabel(label){
 const known={'市场调研与洞察':'市场调研','经营数据分析':'数据分析','AI 产品体验拆解':'AI产品','英语读写与网感':'英语读写','AI 工具工作流':'AI工具','可用性测试与用户洞察':'可用性','小红书内容增长':'内容增长','AI 行业选题策划':'选题策划','海外社媒运营':'社媒运营','Python / SQL 数据处理':'Python/SQL'};
 if(known[label])return known[label];
 const head=String(label||'').split(/[与和／/]/)[0].trim();
 return head.length>6?head.slice(0,6):head||label;
}
const CAREER_UI=Object.freeze({
 esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));},
 url(value){try{const u=new URL(value);return u.protocol==='https:'?this.esc(u.href):'';}catch{return '';}},
 date(value){return value?this.esc(new Date(value).toLocaleString('zh-CN')):'尚无记录';},
 tabs(){return `<div class="opp-tabs"><a class="active" href="#/opportunities">实习</a><a href="#/opportunities/contests">竞赛</a><a href="#/opportunities/all">赛事目录</a></div>`;},
 render(data,{error='',draft=null,platforms=null,platformError=''}={}){
  const e=this.esc.bind(this),head=`<div class="page-head"><div><h1 class="page-title">机会中心</h1>${SYSTEM_UI.introduction()}</div></div>${this.tabs()}`;
  if(error)return head+`<div class="panel"><div class="panel-body"><b>实习记录暂时没读到</b><p>${e(error)}</p><button class="btn" data-career-act="refresh">重新读取</button></div></div>`;
  if(!data)return head+`<div class="panel"><div class="panel-body" role="status">正在读取你的画像与实习机会…</div></div>`;
  const removedJobs=data.jobs||[];
  const original=data;data={...data,jobs:data.jobs.filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)),candidates:data.candidates.filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j))};data.focus=data.candidates.find(j=>j.id===original.focus?.id)||data.candidates[0]||null;
  const p=draft||data.profile||{},r=data.run||{},working=data.running&&!data.paused;
  const status=data.paused?'实习检查已暂停':working?data.activity?.phase==='model'?'正在结合你的经历核对岗位':'正在查找和读取官方岗位':!data.profileConfirmedAt?'先确认本人画像':r.endedAt?r.interrupted?'上次检查中断，已保留结果':r.failed?'本轮部分渠道未读到':'本轮检查已结束':'等待首轮检查';
  const progress=`<div class="opp-progress career-progress ${working?'is-working':''}" role="status" aria-live="polite" aria-busy="${working}"><div class="opp-progress-heading"><strong>${e(status)}</strong><span>${r.total?`本轮已检查 ${r.completed||0} / ${r.total} 个渠道`:'尚未发起检查'}</span></div>${r.total?`<progress max="${r.total}" value="${r.completed||0}" aria-label="已检查的招聘渠道数"></progress>`:''}<div class="opp-progress-note"><span>${e(working?data.activity?.title||'正在读取公开岗位':`累计读到 ${data.counts.read} 项实习 · ${r.failed||0} 个渠道本轮失败`)}</span><span>${r.endedAt?'最近完成 '+this.date(r.endedAt):'检查过程会自动更新'}</span></div></div>`;
  const profile=this.profile(p,data);
  const focus=data.focus;
  const active=`<section class="section career-primary"><div class="section-head"><h2 class="section-title">先看这一项</h2><span class="section-note">一次推进一个小目标</span></div>${progress}${focus?this.card(focus,p,{focus:true}):`<div class="panel"><div class="panel-body"><strong>${working?'正在按你的情况查找':'暂时还没有条件可核对的候选'}</strong><p>${!data.profileConfirmedAt?'确认画像后，系统会开始检查下面列出的官方渠道。':data.counts.conflicts?'已读岗位中有明确的条件冲突，详见下方；不会为了凑数推荐。':'这不表示没有适合你的岗位；未读到的来源和缺口会保留在下方。'}</p>${data.profileConfirmedAt?`<button class="btn primary" data-career-act="run" ${working||data.paused?'disabled':''}>检查实习机会</button>`:''}</div></div>`}</section>`;
  const others=data.candidates.filter(j=>j.id!==focus?.id);
  const candidates=others.length?`<details class="panel career-more" data-ui-key="career-others"><summary><b>其他可考虑的岗位</b><span>${others.length} 项 · 先完成上面一步即可</span></summary><div class="panel-body">${others.slice(0,12).map(j=>this.card(j,p)).join('')}${others.length>12?`<p>共 ${others.length} 项，先显示 12 项，避免同时铺开。</p>`:''}</div></details>`:'';
  const selectedIds=new Set([...(data.topCandidates||[]),...(data.dailyGroups||[]).flatMap(g=>g.jobs)].map(j=>j.id));
  const archived=data.jobs.filter(j=>!selectedIds.has(j.id)&&!j.relevance?.technicalMismatch&&!j.relevance?.blocked&&!j.relevance?.nonOpportunity&&j.assessment?.eligible!==false&&!j.attention?.ignoredAt&&!j.attention?.reduced&&(!data.profileConfirmedAt||!j.relevance||((!j.relevance.cityMismatch||j.relevance.directionHits>0||j.relevance.majorExplicit)&&(j.relevance.majorStatus==='met'||j.relevance.directionHits>0||j.relevance.titleHits>0||j.relevance.mainHits>0||j.relevance.bodyHits>0||j.relevance.cityMatch))));
  const filteredOut=Math.max(0,data.jobs.filter(j=>!selectedIds.has(j.id)).length-archived.length);
  const history=archived.length?`<details class="panel career-more" data-ui-key="career-history"><summary><b>其余符合你身份的岗位</b><span>${archived.length} 项${filteredOut?` · 已自动筛除 ${filteredOut} 个不符岗位`:''}</span></summary><div class="panel-body"><div class="content-card-grid">${archived.slice(0,16).map(j=>this.card(j,p)).join('')}</div>${archived.length>16?`<p class="hintline">仅显示匹配度靠前的 16 项，其余可在调整城市或方向后刷新。</p>`:''}</div></details>`:'';
  const sources=`<details class="panel career-more" data-ui-key="career-sources"><summary><b>来源与检查记录</b><span>${data.sources.filter(s=>['ok','channel','partial'].includes(s.status)).length} 个最近可读 · ${data.sources.filter(s=>s.status==='error').length} 个异常</span></summary><div class="panel-body">${progress}<p class="hintline">${e(data.scope)}</p>${data.sources.map(s=>`<div class="career-source"><div><b>${e(s.name)}</b><p>${e({ok:'已读取本页岗位',partial:'部分详情未完成',channel:'已读到官方渠道，尚无具体岗位',reading:'本轮正在读取',error:'本轮读取未成功'}[s.status]||'等待首次读取')}</p><small>${e(s.coverage||'尚未核实当前招聘内容')}${s.lastSuccessAt?' · 最近成功 '+this.date(s.lastSuccessAt):''}</small>${s.error?`<p class="decision-warning">${e(s.error)}</p>`:''}${(s.errors||[]).map(x=>`<p class="hintline">${e(x.title)}：${e(x.error)}</p>`).join('')}</div><a class="btn" href="${this.url(s.url)}" target="_blank" rel="noopener noreferrer">官方入口 ↗</a></div>`).join('')}<p class="hintline">后台运行且未暂停时，约每小时检查一轮；关机、休眠或断网会中断，不承诺补回期间所有变化。新岗位只做推荐，点“帮我盯着”后后台静默检查，有变动或临近关键日期再提醒；点“今日要做”可立即生成具体准备步骤并加入今天要做。</p><div class="opp-actions"><button class="btn" data-career-act="run" ${data.running||data.paused?'disabled':''}>现在检查一次</button><button class="btn" data-career-act="pause" ${data.globalPaused?'disabled':''}>${data.ownPaused?'恢复实习检查':'暂停实习检查'}</button></div>${data.globalPaused?'<p>全局监控已暂停，请从原监控入口恢复。</p>':''}</div></details>`;
  const hostReady=!!data.model?.hostConnected;
  const aiReady=!!(data.model?.configured&&data.model?.consent);
  const model=`<details class="panel career-more" id="career-model-settings" data-ui-key="career-model"><summary><b>AI 深度解读设置</b><span>${e(aiReady?data.model.provider||'AI 已开启':hostReady?'Floatboat 内置 AI 已就绪（无需自备 Key）':'尚未配置，当前使用规则匹配')}</span></summary><div class="panel-body">${hostReady?`<div class="home-next" style="margin-top:0"><p><strong>已连接 Floatboat 内置 AI</strong>：直接使用 Floatboat 客户端内置模型，无需填写任何个人 API Key。</p>${aiReady?`<p class="hintline" style="margin:6px 0 0">当前已开启 AI 深度解读，实习与竞赛共用。</p>`:`<button type="button" class="btn primary sm" style="margin-top:8px" data-career-act="enable-host-ai">一键开启 Floatboat 内置 AI</button>`}</div><details class="setup-optional" style="margin-top:12px"><summary>可选：改用本人 DeepSeek API Key（离线或脱离 Floatboat 时使用）</summary><div class="setup-optional-body"><div class="field"><label for="career-api-key">DeepSeek API Key</label><input id="career-api-key" type="password" autocomplete="new-password" placeholder="粘贴 sk-... 密钥"></div><label class="opp-check"><input type="checkbox" id="career-own-key" checked>允许结合我的资料和公开岗位原文进行 AI 解读</label><button class="btn sm" data-career-act="model">保存个人 Key</button></div></details>`:`<p>在 Floatboat 中打开时会自动接入内置 AI（无需自备 Key）；若在离线预览中体验，也可临时填入本机 DeepSeek API Key（密钥只保存在本机）。</p><div class="field"><label for="career-api-key">DeepSeek API Key</label><input id="career-api-key" type="password" autocomplete="new-password" placeholder="粘贴 sk-... 密钥"></div><label class="opp-check"><input type="checkbox" id="career-own-key" checked>允许结合我的资料和公开岗位原文进行 AI 解读</label><button class="btn primary sm" data-career-act="model">保存并开启</button>`}</div></details>`;
  const platformPanel=typeof JOB_PLATFORM_UI!=='undefined'?JOB_PLATFORM_UI.render(platforms,platformError):'';
  const followingHtml=TODAY_UI.following('career',data.jobs,p);
  const hasFollowing=!followingHtml.includes('is-empty-following');
  if(CAREER_SKILL_FILTER&&!(data.skillOverview||[]).some(s=>s.label===CAREER_SKILL_FILTER)){CAREER_SKILL_FILTER='';CAREER_SKILL_EXPAND=false;}
  const skillMatched=CAREER_SKILL_FILTER?(data.candidates||[]).filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)&&(j.skillBreakdown?.skills||[]).some(s=>s.label===CAREER_SKILL_FILTER)):[];
  const skillTags=(data.skillOverview||[]).slice(0,6).map(s=>`<button type="button" class="skill-tag ${CAREER_SKILL_FILTER===s.label?'is-active':''}" data-skill-filter="${e(s.label)}" title="${e(s.label)} · ${s.count}/${s.total} 岗">${e(shortSkillLabel(s.label))}</button>`).join('');
  const skillFilterBar=CAREER_SKILL_FILTER?`<div class="skill-filter-bar"><span>已筛选「<b>${e(shortSkillLabel(CAREER_SKILL_FILTER))}</b>」· ${skillMatched.length} 岗</span><div style="display:flex;gap:10px;align-items:center;flex-shrink:0">${skillMatched.length>4?`<button type="button" class="btn sm" data-skill-expand="${CAREER_SKILL_EXPAND?'0':'1'}">${CAREER_SKILL_EXPAND?'收起':'全部'}</button>`:''}<button type="button" class="linkbtn" data-skill-clear="1">取消</button></div></div>`:'';
  const skillExplain=CAREER_SKILL_EXPLAIN?`<div class="skill-hero-grid">${data.skillOverview.slice(0,6).map(s=>`<button type="button" class="skill-hero-item ${CAREER_SKILL_FILTER===s.label?'is-active':''}" data-skill-filter="${e(s.label)}" title="点击筛选要求这项能力的岗位"><div class="skill-hero-top"><strong>${e(s.label)}</strong><span class="skill-hero-count">${s.count}/${s.total}</span></div>${s.description?`<p>${e(s.description)}</p>`:''}</button>`).join('')}</div>`:'';
  const skillHero=data.skillOverview?.length
   ? `<section class="panel skill-hero skill-hero-compact"><div class="skill-hero-head"><h2>核心能力</h2><div class="skill-tag-row">${skillTags}</div><button type="button" class="btn sm ghost" data-skill-explain="${CAREER_SKILL_EXPLAIN?'0':'1'}">${CAREER_SKILL_EXPLAIN?'收起说明':'展开说明'}</button></div>${skillFilterBar}${skillExplain}</section>`
   : '';
  const platList=platforms?.platforms||[];
  const platActive=platList.filter(p=>['readable','partial'].includes(p.status)).length;
  const platScan=platList.filter(p=>p.running||p.status==='reading').length;
  const platBadge=platScan?`扫描 ${platScan}`:platActive?`已连 ${platActive} 个`:'未连接';
  const followN=(followingHtml.match(/正在盯 · (\d+) 项/)||[])[1]||'0';
  const mobilePills=`<div class="opp-mobile-pills"><button type="button" class="opp-mobile-pill" data-opp-pill="job-platforms-panel" aria-expanded="false"><span>平台</span><span class="opp-mobile-pill-badge">${e(platBadge)}</span></button>${hasFollowing?`<button type="button" class="opp-mobile-pill" data-opp-pill="following-career" aria-expanded="false"><span>正在盯</span><span class="opp-mobile-pill-badge">${followN} 项</span></button>`:''}</div>`;
  return head+USER_PROFILE_UI.reviewNotice(data,'career')+`<div class="opp-lead">${mobilePills}<div class="opportunity-context">${profile}${platformPanel}</div>`+skillHero+`<div class="following-slot" data-following-slot="career">${hasFollowing?followingHtml:''}</div></div>`+(data.localContext?.status==='error'?`<p class="hintline" role="status">本地资料关联暂未完成：${e(data.localContext.error)}。</p>`:'')+this.dailyBoard(data,p,platforms)+this.reduced(data,p)+history+discoveredOpportunities('internships')+OPPORTUNITY_ORGANIZER.archive('career',removedJobs,'岗位卡片')+`<div class="career-admin-row">${sources}${model}</div>`+`<p class="career-page-footnote">岗位信息与核心技能提取自公开招聘原文，具体资格与报酬以官网为准。</p>`;
 },
 reducedItems(data){
  return (data?.jobs||[]).filter(j=>(j.attention?.reduced||j.attention?.ignoredAt||j.action==='ignored')&&j.sourceEnabled!==false&&!['followed','submitted'].includes(j.action));
 },
 reduced(data,p){
  const e=this.esc.bind(this),items=this.reducedItems(data);
  const rules=data.feedback?.rules||[];
  if(!items.length&&!rules.length)return '';
  const dots=n=>[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('');
  const ruleBox=rules.length?`<div class="throttle-rules"><div class="throttle-head"><b>自动降频机制实时状态</b><span>点 1 次「暂不考虑」暂缓 1 天，同类满 3 次降频静默 7 天（绝不吞掉已盯盘提醒）；点「捡回列表」即刻清零</span></div>${rules.map(r=>`<div class="throttle-rule-row"><b>${e(r.label)}</b><span class="throttle-dots">${dots(Math.min(3,r.count))}</span><span class="throttle-state ${r.count>=3?'is-deep':''}">已忽略 ${r.count}/3 次 · ${r.count>=3?'已降频 7 天':'已暂缓 1 天'}</span></div>`).join('')}</div>`:'';
  const rows=items.slice(0,20).map(j=>{
   const sub=[j.company,j.location,j.salary].filter(Boolean).join(' · ')||'公开实习岗位';
   const stateTag=j.attention?.ignoredAt?'已暂不考虑':'同类已降频';
   const href=this.url(j.url||j.sourceUrl);
   return `<div class="reduced-bin-row"><div class="reduced-bin-meta"><div class="reduced-bin-title"><span class="reduced-bin-kind">实习</span><span>${e(j.title||'实习岗位')}</span></div><div class="reduced-bin-sub">${e(sub)} · ${stateTag}</div></div><div class="reduced-bin-actions">${href?`<a class="btn sm ghost" href="${href}" target="_blank" rel="noopener noreferrer">原文</a>`:''}<button type="button" class="btn sm reduced-restore-btn" data-today-kind="career" data-today-id="${e(j.id)}" data-today-action="restore">捡回列表</button></div></div>`;
  }).join('');
  return `<details class="panel reduced-bin" id="career-reduced-bin" data-ui-key="career-reduced-bin"><summary><span class="reduced-bin-pill"><span>已暂不考虑 / 降频列表</span><span class="reduced-bin-count">${items.length}</span></span><span class="reduced-bin-hint">${rules.length?`${rules.length} 类降频生效中 · `:''}点开随时一键捡回 ▾</span></summary><div class="panel-body">${ruleBox}${items.length?`<div class="reduced-bin-list">${rows}</div>`:'<p class="hintline" style="margin:0">当前暂无被忽略的岗位卡片。</p>'}</div></details>`;
 },
 dailyBoard(data,p,platforms){
  const e=this.esc.bind(this),groups=OPPORTUNITY_ORGANIZER.groupOrder(data.dailyGroups||[]),ready=groups.map(g=>({...g,jobs:g.jobs.filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)&&!j.attention?.reduced)}));
  const isRemoteJob=j=>!!(j.relevance?.remoteHit||/远程|居家|线上办公|remote/i.test((j.location||'')+' '+(j.title||'')));
  const isCityHit=j=>!!(j.relevance?.cityMatch||j.relevance?.matchedCities?.length);
  const matchesQuick=j=>CAREER_QUICK_FILTER==='remote'?isRemoteJob(j):CAREER_QUICK_FILTER==='city'?isCityHit(j):CAREER_QUICK_FILTER==='shixiseng'?j.sourceId==='platform-shixiseng':CAREER_QUICK_FILTER==='zhilian'?j.sourceId==='platform-zhilian':CAREER_QUICK_FILTER==='official'?!String(j.sourceId||'').startsWith('platform-'):true;
  const quickPool=(data.candidates||[]).filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)&&j.ai?.mode==='model'&&!j.ai.error);
  const remoteCount=quickPool.filter(isRemoteJob).length;
  const cityCount=quickPool.filter(isCityHit).length;
  const sxsCount=quickPool.filter(j=>j.sourceId==='platform-shixiseng').length;
  const zlCount=quickPool.filter(j=>j.sourceId==='platform-zhilian').length;
  const officialCount=quickPool.filter(j=>!String(j.sourceId||'').startsWith('platform-')).length;
  const userCities=(Array.isArray(p.cities)?p.cities:[]).filter(Boolean).slice(0,2);
  const quickTabs=[{id:'all',label:`全部（${quickPool.length}）`}];
  if(p.remotePreferred||remoteCount>0)quickTabs.push({id:'remote',label:`支持远程（${remoteCount}）`});
  if(userCities.length&&cityCount>0)quickTabs.push({id:'city',label:`命中城市·${userCities.join('/')}（${cityCount}）`});
  if(sxsCount>0)quickTabs.push({id:'shixiseng',label:`实习僧（${sxsCount}）`});
  if(zlCount>0)quickTabs.push({id:'zhilian',label:`智联招聘（${zlCount}）`});
  if(officialCount>0)quickTabs.push({id:'official',label:`企业官网（${officialCount}）`});
  if(!quickTabs.some(t=>t.id===CAREER_QUICK_FILTER))CAREER_QUICK_FILTER='all';
  const quickFilterBar=quickPool.length>0&&quickTabs.length>1?`<div class="career-quick-filter" role="group" aria-label="按当前画像快捷筛选">${quickTabs.map(t=>`<button type="button" class="quick-filter-pill ${CAREER_QUICK_FILTER===t.id?'is-active':''}" data-career-quick="${t.id}">${e(t.label)}</button>`).join('')}</div>`:'';
  const rawTop=(CAREER_QUICK_FILTER==='all'?(data.topCandidates||[]):quickPool.filter(matchesQuick)).filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)).slice(0,CAREER_QUICK_FILTER==='all'?4:8);
  const allSkillMatches=CAREER_SKILL_FILTER?(data.candidates||[]).filter(j=>OPPORTUNITY_ORGANIZER.visible('career',j)&&(j.skillBreakdown?.skills||[]).some(s=>s.label===CAREER_SKILL_FILTER)):[];
  const top=CAREER_SKILL_FILTER?allSkillMatches.slice(0,CAREER_SKILL_EXPAND?24:4):rawTop;
  const displayTop=top;
  const flatGrid=list=>`<div class="content-card-grid">${list.map(j=>TODAY_UI.opportunity('career',j,p)).join('')}</div>`;
  const topIds=new Set(displayTop.map(j=>j.id));
  const platformAvailable=ready.filter(g=>g.id!=='official'&&g.jobs.length);
  const empty=ready.filter(g=>g.id!=='official'&&!g.jobs.length);
  const saved=[];
  const pMap=new Map((platforms?.platforms||[]).map(x=>[x.id,x]));
  const pLabels=typeof JOB_PLATFORM_UI!=='undefined'?JOB_PLATFORM_UI.labels:{};
  const r=data.run||{},setupDone=typeof S==='undefined'||S?.setupCompleted!==false,profileDone=!!data.profileConfirmedAt;
  const crawling=!!(data.running||(typeof S!=='undefined'&&S?.status?.scheduler?.siteProgress?.running)||(!r.endedAt&&setupDone&&profileDone&&!data.paused));
  const budgetReached=data.aiPilot?.remaining===0;
  const emptyState=!profileDone
   ? `<div class="panel cold-start-card"><div class="panel-body"><strong>第一步：先填一下你的身份，马上出对口岗位</strong><p class="hintline">填完学校、专业和关注方向后，系统会立刻为你匹配岗位、提炼核心能力要求。</p><a class="btn primary sm" href="#/profile">去填写个人资料 →</a></div></div>`
   : !setupDone
    ? `<div class="panel cold-start-card"><div class="panel-body"><strong>还差最后一步：确认开启监控，约 15 秒拉出首批岗位</strong><p class="hintline">开启后系统会自动巡检公开官网和招聘渠道，抓到结果后本页自动弹出，不用手动刷新。</p><a class="btn primary sm" href="#/setup">去确认开启监控 →</a></div></div>`
    : budgetReached
     ? `<div class="panel cold-start-card"><div class="panel-body"><strong>当前画像的自动解读已到今日上限</strong><p class="hintline">已有成功解读会继续保留；未完成的候选尚待 AI 核对，可展开岗位逐条重新解读。此状态不代表没有匹配岗位。</p></div></div>`
    : crawling
     ? `<div class="panel cold-start-card is-crawling" role="status" aria-live="polite"><div class="panel-body"><div class="cold-start-head"><span class="live-dot"></span><strong>正在按你的身份拉取首批岗位（约 15～30 秒，抓到即自动显示）</strong></div><p class="hintline">${r.total?`已检查 ${r.completed||0} / ${r.total} 个招聘渠道${data.activity?.title?' · 正在读取：'+e(data.activity.title):''}`:'正在连接招聘官网，你可以先逛别的页面，抓到后会自动出现在这里。'}</p>${r.total?`<progress max="${r.total}" value="${r.completed||0}" aria-label="首批岗位拉取进度"></progress>`:''}</div></div>`
     : `<div class="panel cold-start-card"><div class="panel-body"><strong>候选岗位尚待完成 AI 解读</strong><p class="hintline">后台会继续分析候选；这里仅展示已经成功核对的结果，未完成分析不等于不匹配。</p><div class="opp-actions"><button class="btn primary sm" data-career-act="run">重新检查岗位</button><a class="btn sm" href="#/profile">调整关注方向</a></div></div></div>`;
  const domesticIds=typeof JOB_PLATFORM_UI!=='undefined'?JOB_PLATFORM_UI.domesticIds:['shixiseng','zhilian'];
  const globalIds=typeof JOB_PLATFORM_UI!=='undefined'?JOB_PLATFORM_UI.globalIds:[];
  const renderPlatformRow=g=>{
   const st=pMap.get(g.id),running=!!st?.running||st?.status==='reading',waiting=st?.status==='waiting_for_user';
   const prog=running&&st?.activity?.total?` ${Number(st.activity.done||0)}/${Number(st.activity.total)}`:'';
   const note=running?(st?.activity?.title||`正在按你的画像自动扫描岗位${prog}`):st?.error?st.error:(pLabels[st?.status]||'只需登录一次，系统自动按画像扫描并精选 4 个岗位');
   const btns=running
    ? `<button class="btn primary sm" disabled><span class="spin"></span> 正在扫描${e(prog)}…</button>`
    : waiting
     ? `<button class="btn primary sm" data-platform-act="confirm" data-id="${e(g.id)}">我已登录，立即扫描</button><button class="btn sm" data-platform-act="open" data-id="${e(g.id)}">重新打开</button>`
     : `<button class="btn primary sm" data-platform-act="open" data-id="${e(g.id)}">登录并自动扫描</button>`;
   return `<div class="quiet-platform-entry ${running?'is-reading':''}"><div><b>${running?'<span class="live-dot"></span>':''}${e(g.name)}</b><small class="${st?.error?'decision-warning':running?'platform-live-note':'hintline'}">${e(note)}</small></div><div class="quiet-platform-actions">${btns}</div></div>`;
  };
  const emptyDomestic=domesticIds.map(id=>empty.find(g=>g.id===id)).filter(Boolean);
  const emptyGlobal=[...globalIds.map(id=>empty.find(g=>g.id===id)).filter(Boolean),...empty.filter(g=>!domesticIds.includes(g.id)&&!globalIds.includes(g.id))];
  const freshAt=data.lastRefreshedAt&&Number.isFinite(Date.parse(data.lastRefreshedAt))?new Date(data.lastRefreshedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
  const feed=data.feed||{};
  const tasteLikes=feed.likes||[],tasteAvoids=feed.avoids||[];
  const tasteBar=(!CAREER_SKILL_FILTER&&(tasteLikes.length||tasteAvoids.length))
   ? `<div class="career-taste-bar" role="region" aria-label="推流偏好记忆"><span class="taste-bar-title">推流已记住的偏好</span><div class="taste-chips">${tasteLikes.map(x=>`<span class="taste-chip is-like">${e(x.label)} <b>+${x.score}</b><button type="button" class="taste-x" data-career-act="taste-remove" data-key="${e(x.key)}" aria-label="移除偏好 ${e(x.label)}">×</button></span>`).join('')}${tasteAvoids.map(x=>`<span class="taste-chip is-avoid">减少·${e(x.label)} <b>${x.score}</b><button type="button" class="taste-x" data-career-act="taste-remove" data-key="${e(x.key)}" aria-label="移除降权 ${e(x.label)}">×</button></span>`).join('')}</div><button type="button" class="linkbtn taste-reset" data-career-act="taste-reset">重置偏好</button></div>`
   : '';
  const canRotate=!CAREER_SKILL_FILTER&&((feed.totalPool||0)>displayTop.length||(feed.pendingAI||0)>0);
  const batchMeta=[feed.batchIndex?`第 ${feed.batchIndex} 批（3精准+1探索）`:'',feed.unseenCount>0?`池内剩余 ${feed.unseenCount} 岗未看`:'',freshAt?`更新于 ${freshAt}`:''].filter(Boolean).join(' · ');
  const platformSection=platformAvailable.length?`<section class="section platform-priority-section"><div class="section-head"><h2>已连接平台</h2><span class="section-note">每平台 4 岗</span></div>${platformAvailable.map(g=>`<section class="daily-platform" data-daily-platform="${e(g.id)}"><div class="section-head"><h3>${e(g.name)}</h3><span>${g.jobs.length}/4</span></div>${flatGrid(g.jobs)}</section>`).join('')}</section>`:'';
  const reducedCount=this.reducedItems(data).length;
  const reducedJumpBtn=reducedCount>0?`<button type="button" class="btn sm ghost reduced-jump-pill" data-jump-reduced="career-reduced-bin">已暂不考虑（${reducedCount}）↓</button>`:'';
  const topSection=(displayTop.length||CAREER_QUICK_FILTER!=='all')?`<section class="profile-top-three"><div class="section-head career-feed-head"><div><h2>${CAREER_SKILL_FILTER&&top.length?`「${e(shortSkillLabel(CAREER_SKILL_FILTER))}」· ${top.length} 岗`:CAREER_QUICK_FILTER==='all'?`今日精选 · ${displayTop.length}`:`筛选 · ${displayTop.length}`}</h2>${batchMeta?`<span class="section-note">${e(batchMeta)}</span>`:''}</div><div class="career-feed-actions">${reducedJumpBtn}${canRotate&&CAREER_QUICK_FILTER==='all'?`<button type="button" class="btn sm" data-career-act="feed-next">换一批</button>`:''}</div></div>${quickFilterBar}${tasteBar}${displayTop.length?flatGrid(displayTop):`<div class="panel"><div class="panel-body"><p class="hintline" style="margin:0">这个筛选下暂无岗位。</p></div></div>`}</section>`:'';
  return `<section class="daily-board">${topSection}${platformSection}${saved.length?flatGrid(saved):!platformAvailable.length&&!displayTop.length?emptyState:''}</section>`;
 },
 smallCard(job,p){return TODAY_UI.opportunity('career',job,p);},
 profile(p,data){return USER_PROFILE_UI.summary(p,data.profileConfirmedAt);},

 card(job,p){return TODAY_UI.opportunity('career',job,p);},
});
globalThis.document?.addEventListener('click',event=>{
 const quickBtn=event.target.closest?.('[data-career-quick]');
 const clearBtn=event.target.closest?.('[data-skill-clear]');
 const expandBtn=event.target.closest?.('[data-skill-expand]');
 const filterBtn=event.target.closest?.('[data-skill-filter]');
 const explainBtn=event.target.closest?.('[data-skill-explain]');
 if(!quickBtn&&!clearBtn&&!expandBtn&&!filterBtn&&!explainBtn)return;
 event.preventDefault();
 if(quickBtn){
  CAREER_QUICK_FILTER=quickBtn.dataset.careerQuick||'all';
 }else if(clearBtn){
  CAREER_SKILL_FILTER='';CAREER_SKILL_EXPAND=false;
 }else if(expandBtn){
  CAREER_SKILL_EXPAND=expandBtn.dataset.skillExpand==='1';
 }else if(filterBtn){
  const next=filterBtn.dataset.skillFilter||'';
  if(CAREER_SKILL_FILTER===next){CAREER_SKILL_FILTER='';CAREER_SKILL_EXPAND=false;}
  else{CAREER_SKILL_FILTER=next;CAREER_SKILL_EXPAND=false;}
 }else if(explainBtn){
  CAREER_SKILL_EXPLAIN=explainBtn.dataset.skillExplain==='1';
 }
 const viewEl=document.getElementById('view');
 if(viewEl&&typeof CAREER_DATA!=='undefined'&&CAREER_DATA){
  viewEl.innerHTML=CAREER_UI.render(CAREER_DATA,{error:typeof CAREER_ERROR!=='undefined'?CAREER_ERROR:'',draft:typeof CAREER_DRAFT!=='undefined'?CAREER_DRAFT:null,platforms:typeof PLATFORM_DATA!=='undefined'?PLATFORM_DATA:null,platformError:typeof PLATFORM_ERROR!=='undefined'?PLATFORM_ERROR:''});
  if(CAREER_SKILL_FILTER&&(filterBtn||expandBtn))document.querySelector('.profile-top-three')?.scrollIntoView({behavior:'smooth',block:'nearest'});
 }else if(typeof render==='function'){
  void render();
 }
});
document.addEventListener('click', event => {
 const pill = event.target.closest?.('[data-opp-pill]');
 if (!pill) return;
 event.preventDefault();
 const key = pill.dataset.oppPill;
 const panel = key === 'job-platforms-panel' ? document.getElementById(key) : document.querySelector(`[data-ui-key="${key}"]`);
 if (!panel) return;
 panel.open = !panel.open;
 pill.setAttribute('aria-expanded', String(panel.open));
});

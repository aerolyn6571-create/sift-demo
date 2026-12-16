const OPPORTUNITY_UI = Object.freeze({

  esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));},

  brief(s,n=90){const text=String(s||'');return text.length>n?text.slice(0,n)+'…':text;},
  progress(data){
    const p=data.aiProgress||{},a=p.activity,done=Number(p.completed)||0,total=Number(p.total)||0;
    const count=`按当前画像已核对 ${done} / ${total} 条通知`;
    const active=!!data.run?.running&&!data.paused;
    let title=data.paused?'检查已暂停':active?a?.currentProfile===false?'画像已更新，正在切换核对任务':a?.phase==='analyzing'?'正在按你的画像核对机会':'正在查找和读取机会':data.run?.budgetLimited?'首批限量核对已结束':done<total?'等待首批核对':'本轮核对已完成';
    const detail=data.paused?'恢复后继续处理，已保存结果仍可查看。':active?a?.currentProfile===false?'上一任务返回后，会按新画像重新核对。':a?.phase==='analyzing'?`本批 ${a.count||0} 条正在等待AI结果，结果会陆续显示。`:`正在读取：${this.brief(a?.title||'公开通知',34)}`:data.run?.error?'最近一批核对未成功，可逐条重新核对。':p.failed?`${p.failed} 条核对未成功，可手动重试。`:done<total?'新通知会继续分批核对；未核对内容不补位推荐。':'本轮限额内已完成；需要时可逐条重新核对。';
    const last=p.lastAt?`最近完成 ${new Date(p.lastAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}`:'尚未完成当前画像的首批核对';
    return `<div class="opp-progress ${active?'is-working':''}" role="status" aria-live="polite" aria-busy="${active}"><div class="opp-progress-heading"><strong>${this.esc(title)}</strong><span>${this.esc(count)}</span></div>${total?`<progress value="${Math.min(done,total)}" max="${total}" aria-label="按当前画像已核对的通知数">${done}/${total}</progress>`:''}<div class="opp-progress-note"><span>${this.esc(detail)}</span><span>${this.esc(last)}</span></div></div>`;
  },
  siteProgress(status){
    if(!status?.scheduler)return '';
    const esc=this.esc,s=status.scheduler,p=s.siteProgress||{},sites=(status.sources||[]).filter(x=>x.enabled!==false),active=p.active||[];
    const failed=sites.filter(x=>['error','stale'].includes(x.health)),never=sites.filter(x=>x.health==='never'),read=sites.length-failed.length-never.length;
    const live=!!p.running&&!s.paused,pendingRequest=!!s.requested&&!live;const completed=pendingRequest?0:Number(p.completed)||0,total=pendingRequest?0:Number(p.total)||0;
    const title=s.paused?'网站检查已暂停':s.requested&&!live?'已发出检查请求，等待后台开始':live?'正在检查网站动态':total&&completed===total?'本轮网站检查已结束':'等待下一轮网站检查';
    const names=active.map(x=>this.brief(x.name,24)+' · '+(x.phase||'正在读取')).join('；');
    const next=s.nextCheckInMs==null?'按各网站的检查周期运行':`下一轮约 ${Math.max(1,Math.ceil(s.nextCheckInMs/60000))} 分钟内`;
    const last=sites.map(x=>x.lastCheckAt).filter(Boolean).sort().pop();
    const items=(p.items?.length?p.items:sites.map(x=>({id:x.id,name:x.name,status:['error','stale'].includes(x.health)?'failed':x.lastSuccessAt?'completed':'waiting'})));
    return `<section class="opp-progress site-progress ${live?'is-working':''}" role="status" aria-live="polite" aria-busy="${live||!!s.requested}"><div class="opp-progress-heading"><strong>${esc(title)}</strong><span>${total?`本轮已完成 ${completed} / ${total} 个`:`已关注 ${sites.length} 个网站`}</span></div>${total?`<progress value="${completed}" max="${total}" aria-label="本轮已完成网站检查数">${completed}/${total}</progress>`:''}<div class="opp-progress-note"><span>${esc(live?names:next)}</span><span>${total?`本轮发现变化 ${p.changed||0} 个 · 失败 ${p.failed||0} 个`:`最近可读 ${read} 个 · 异常 ${failed.length} 个 · 未读取 ${never.length} 个`}</span></div><details class="site-progress-details" data-ui-key="site-progress-details" data-ui-label="查看网站进度"><summary><span>${last?'最近检查 '+esc(new Date(last).toLocaleTimeString('zh-CN')):'尚无网站检查记录'}</span></summary><div class="site-progress-grid">${items.map(x=>`<div class="site-progress-item ${esc(x.status)}"><span class="site-progress-dot"></span><span>${esc(x.name)}<small>${esc(x.phase||{waiting:'等待检查',running:'正在读取',completed:'最近一次读取成功',failed:'最近一次读取失败'}[x.status]||'状态待确认')}</small></span></div>`).join('')}</div><p class="hintline">进度按完成的检查计数；失败单独列出，不算读取成功。网站无变化也会留下检查回执。</p><a class="btn" href="#/sources">查看来源与失败原因</a></details></section>`;
  },
  url(s){try {const u=new URL(s);return /^https?:$/.test(u.protocol)?this.esc(u.href):'';}catch{return '';}},

  fold({key,title,count,description,preview='',body,defaultOpen=false,folds={}}){

    const open=typeof folds[key]==='boolean'?folds[key]:defaultOpen;

    return `<details class="panel opp-fold opp-fold-${key}" data-opp-fold="${key}" ${open?'open':''}><summary><span class="opp-fold-copy"><span class="opp-fold-title">${this.esc(title)}<span class="opp-fold-count">${count} 条</span></span><span class="opp-fold-description">${this.esc(description)}</span>${preview?`<span class="opp-fold-preview">${this.esc(preview)}</span>`:''}</span><span class="opp-fold-control" aria-hidden="true"><span class="opp-fold-expand">展开查看</span><span class="opp-fold-collapse">收起内容</span></span></summary><div class="panel-body">${body}</div></details>`;

  },

  render({data,catalog,sources=[],tab='recommended',filter={},draft=null,error='',folds={},siteStatus=null}){

    const esc=this.esc;const originalEntries=data?.notices||[];const entries=originalEntries.filter(n=>OPPORTUNITY_ORGANIZER.visible('contest',n));const recommended=entries.filter(n=>n.state==='recommended');

    const references=CONTEST_UI.research(catalog,data?.profile||{});const liveItems=data?.liveFeed||[];const contestCount=new Set([...entries.filter(n=>n.state==='recommended'||n.state==='uncertain'&&n.analysis?.aiUsed&&!n.analysis.error&&!n.stale).map(n=>n.url),...liveItems.map(n=>n.url),...(catalog?.research?.items||[]).map(n=>n.url)]).size;
    const uncertain=entries.filter(n=>n.state==='uncertain');const pending=entries.filter(n=>n.state==='pending');

    const head=`<div class="page-head opp-page-head"><div><h1 class="page-title">机会中心</h1>${SYSTEM_UI.introduction()}</div></div>

      <div class="opp-tabs"><a href="#/opportunities">实习</a><a class="${tab==='all'?'':'active'}" href="#/opportunities/contests">竞赛 · ${contestCount}</a><a class="${tab==='all'?'active':''}" href="#/opportunities/all">赛事目录${catalog?' · '+catalog.entries.length:''}</a></div>`;

    if(tab==='all')return head+CONTEST_UI.render(catalog,sources,filter,{embedded:true});

    if(error)return head+`<div class="panel"><div class="panel-body"><strong>推荐记录暂时没有读到</strong><p>不能据此判断没有适合你的比赛。请刷新重试，或先浏览全部赛事。</p><button class="btn" data-act="opp-refresh-view">重新读取</button></div></div>`;

    if(!data)return head+'<div class="panel"><div class="panel-body">正在读取推荐与提醒记录…</div></div>';

    const p=draft||data.profile||{};
    const profileKnown=data.identityConfirmed||!!(CAREER_DATA?.profileConfirmedAt&&['school','major','grade'].every(k=>CAREER_DATA.profile?.[k]===p[k]));

    const followingHtml=TODAY_UI.following('contest',data.notices||[],p);
    const hasFollowing=!followingHtml.includes('is-empty-following');
    const profile=USER_PROFILE_UI.reviewNotice(data,'contest')+USER_PROFILE_UI.summary(p,profileKnown)+`<div class="following-slot" data-following-slot="contest">${hasFollowing?followingHtml:''}</div>`;

    const liveTime=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
    const watchedUrls=new Set([...(TODAY_UI.data?.watching||[]),...(TODAY_UI.data?.items||[])].filter(x=>x.watched&&x.url).map(x=>x.url));
    const liveFeedSection=liveItems.length?`<section class="section live-feed-section"><div class="section-head"><h2 class="section-title">官网实时最新赛事与校内通知 · ${liveItems.length} 条</h2><span class="section-note">直接同步自监控中的本校与全国官网（非静态目录）</span></div><div class="content-card-grid">${liveItems.map(it=>{const href=this.url(it.url),isW=!!(href&&watchedUrls.has(it.url)),showTitle=typeof TODAY_UI!=='undefined'&&TODAY_UI.cleanTitle?TODAY_UI.cleanTitle(it.title,it.title):it.title;return `<article class="panel career-card-compact"><div class="panel-body"><div class="career-card-top"><span class="tier-pill ${it.isSchool?'tier-fit':'tier-benchmark'}">${it.isSchool?'本校官网':'赛事官网'}</span><span class="career-card-meta">${esc(it.sourceName)}${it.publishedAt?' · 发布 '+esc(it.publishedAt):liveTime(it.updatedAt)?' · 更新于 '+esc(liveTime(it.updatedAt)):''}</span></div><h2>${esc(showTitle)}</h2><div class="attention-actions">${href?`<button class="btn primary sm ${isW?'is-added':''}" data-reference-watch="${href}" data-reference-title="${esc(it.title)}" ${isW?'disabled':''}>${isW?'✓ 正在盯':'帮我盯着'}</button><a class="btn sm" href="${href}" target="_blank" rel="noopener noreferrer">打开原文</a>`:''}</div></div></article>`;}).join('')}</div></section>`:'';

    if(!data.profileReady||data.modelReady===false){
      const openReferences=CONTEST_UI.research(catalog,p,{open:!liveItems.length});
      const hostReady=!!data.hostModelConnected;
      const inlineModel=!profileKnown?'':`<details class="setup-optional" id="contest-model-settings"><summary>${hostReady?'可选：改用个人 DeepSeek API Key（当前已连接 Floatboat 内置 AI，无需填写）':'填写本人 DeepSeek API Key（在 Floatboat 客户端内会自动接入内置 AI）'}</summary><div class="setup-optional-body"><div class="field"><label for="career-api-key">本人 DeepSeek API Key</label><input id="career-api-key" type="password" autocomplete="new-password" placeholder="粘贴 sk-... 密钥（不上传、不写入代码）"></div><label class="opp-check" style="margin:8px 0 12px;display:flex;gap:8px;align-items:center"><input type="checkbox" id="career-own-key" checked>允许结合我的资料核对公开赛事与岗位</label><button type="button" class="btn primary sm" data-career-act="model">保存并开启 AI 核对</button></div></details>`;
      const primaryAction=!profileKnown
        ? '<a class="btn primary sm" href="#/profile">填写个人资料 →</a>'
        : hostReady
          ? '<button type="button" class="btn primary sm" data-career-act="enable-host-ai">一键开启 Floatboat 内置 AI 核对</button>'
          : '<button type="button" class="btn primary sm" data-open-panel="contest-model-settings">开启 AI 竞赛核对 →</button>';
      const aiCta=`<section class="panel skill-hero"><div class="skill-hero-head"><div><h2>按你的专业自动筛选竞赛</h2><p class="skill-hero-sub">${!profileKnown?'先填写学校、专业和年级，系统会优先拉取本校教务与双创通知。':hostReady?'已连接 Floatboat 内置 AI（无需自备 Key），一键开启即可逐条核对参赛资格、截止日期和投入性价比。':'下方已实时同步监控官网的最新通知；在 Floatboat 内可直接启用内置 AI，离线也可配置本机 Key。'}</p></div><div class="opp-actions" style="margin:0">${primaryAction}<a class="btn sm" href="#/opportunities/all">浏览全部 ${catalog?.entries?.length||144} 项赛事目录</a></div></div>${inlineModel}</section>`;
      return head+profile+aiCta+liveFeedSection+openReferences+discoveredOpportunities('contests')+this.reduced(data,p);
    }

    const seenReminders=new Set();

    const activeReminders=(data.reminders||[]).filter(r=>{

      const n=recommended.find(n=>n.id===r.noticeId&&n.deadline?.at===r.deadline.at&&n.deadline?.purpose===r.deadline.purpose);

      if(!n||seenReminders.has(n.id))return false;seenReminders.add(n.id);return true;

    });

    const urgent=recommended.filter(n=>n.days!==null&&n.days<=14);

    const notifyLine=data.desktopEnabled?'确认关注或标记已报名后，才会在期限临近时尝试Windows系统通知；电脑和程序需要运行，系统设置可能影响显示。':'桌面提醒已关闭，提醒记录仍保留在这里。';

    const reminders=activeReminders.length?`<section class="section"><div class="section-head"><h2 class="section-title">截止提醒</h2><span class="section-note">14、7、3、1天及当天分阶段，同阶段不重复</span></div>${activeReminders.slice(0,8).map(r=>`<div class="panel opp-reminder"><div class="panel-body"><strong>${esc(r.title)}</strong><p>${esc(r.deadline.purpose==='registration'?'报名':'提交')}期限：${esc(r.deadline.date)}${r.deadline.time?' '+esc(r.deadline.time):'（原文未注明具体时刻）'} · ${r.stage}天阶段提醒</p><span class="hintline">${r.desktop?.ok?'系统已接收桌面提醒，是否显示取决于系统设置':r.desktop?'桌面提醒未成功：'+esc(r.desktop.error||'通道不可用'):'提醒已保存在本页'} · ${esc(new Date(r.pageAt).toLocaleString('zh-CN'))}</span></div></div>`).join('')}<div class="hintline">当前有效提醒共 ${activeReminders.length} 条，上方显示最近 ${Math.min(8,activeReminders.length)} 条。</div></section>`:'';

    const cardItems=(data.topCandidates||[]).slice(0,4); const qualificationItems=uncertain.filter(n=>!cardItems.some(c=>c.id===n.id));const cards=cardItems.length?TODAY_UI.grouped('contest',cardItems,p,n=>this.card(n,folds)):'';

    const archived=entries.filter(n=>['ignored','expired','unmatched'].includes(n.state));

    const collectionErrors=data.collectionErrors||[];

    const qualification=qualificationItems.length?this.fold({key:'qualification',title:'需要你确认资格',count:qualificationItems.length,description:'资格尚不确定，先看要求再决定。',preview:qualificationItems[0].analysis?.title||qualificationItems[0].title,defaultOpen:false,folds,body:qualificationItems.slice(0,8).map(n=>this.card(n,folds)).join('')+`<p class="hintline">共 ${qualificationItems.length} 条，此处显示前 ${Math.min(8,qualificationItems.length)} 条。</p>`}):'';

    const pendingFold=pending.length||data.queueCount||collectionErrors.length?this.fold({key:'pending',title:'AI待核对',count:pending.length,description:`${pending.length} 条通知正文待AI核对，${data.queueCount||0} 个通知链接待读取。后台分批继续核对，每个画像每天自动最多24条，失败后退避重试；未核对内容不作为推荐。`,preview:pending[0]?'例如：'+pending[0].title:collectionErrors.length?'有来源暂时读取失败，点开查看原因。':'通知正文尚待读取。',defaultOpen:false,folds,body:pending.slice(0,8).map(n=>`<div class="opp-pending-item"><strong>${esc(n.title)}</strong><p>${esc(n.analysis?.error||n.fetchError||'已收集通知，尚未完成当前画像与正文的AI核对。')}</p>${this.history(n)}<div class="opp-actions">${this.url(n.url)?`<a href="${this.url(n.url)}" target="_blank" rel="noopener noreferrer">查看来源</a>`:''}<button class="btn" data-act="opp-analyze" data-id="${esc(n.id)}" ${data.run?.running||data.paused?'disabled':''}>重新核对</button></div></div>`).join('')+collectionErrors.slice(0,8).map(e=>`<p>${esc(e.name||e.url)}：${esc(e.error)}</p>`).join('')+`<p class="hintline">共 ${pending.length} 条正文待核对，此处显示前 ${Math.min(8,pending.length)} 条；读取异常共 ${collectionErrors.length} 条，显示前 ${Math.min(8,collectionErrors.length)} 条。</p><a href="#/opportunities/all">浏览全部赛事</a>`}):'';

    const archiveFold=this.fold({key:'archive',title:'暂不推荐与已忽略',count:archived.length,description:'包含已过期、不匹配和你已忽略的通知。记录保留，点开可以查看。',preview:archived[0]?`${archived[0].title} · ${ {ignored:'已忽略',expired:'已过期',unmatched:'不匹配/非参赛通知'}[archived[0].state]}`:'目前没有这类记录。',folds,body:archived.slice(0,20).map(n=>this.card(n,folds)+(n.state==='ignored'?`<button class="linkbtn" data-act="opp-status" data-id="${esc(n.id)}" data-status="none">恢复核对</button>`:'')).join('')||'<p>暂无记录。</p>'});

    const runtime=`<details class="panel opp-runtime" data-ui-label="查看状态"><summary><b>检查与提醒设置</b><span class="hint">${data.run?.running?'正在核对通知':data.paused?'后台已暂停':'新通知持续分批核对'}</span></summary><div class="panel-body"><p class="hintline">${data.run?.endedAt?'最近核对 '+esc(new Date(data.run.endedAt).toLocaleString('zh-CN')):'尚无本轮核对完成记录'} · 当天已发起 ${data.daily?.calls||0} 批AI核对，每个画像每天自动最多核对24条，新通知继续排队；单条可手动重核。</p><p>${notifyLine}</p><div class="opp-actions"><button class="btn" data-act="notify-test">测试桌面提醒</button><a class="btn" href="#/opportunities/legacy">历史机会与来源建议</a></div></div></details>`;
    const progress=data.aiProgress||{};
    const aiStatus=progress.completed?`<div class="opp-ai-record"><strong>AI已核对 ${progress.completed} / ${progress.total} 条通知</strong><p>${esc(progress.provider||'已配置模型')} · ${esc(new Date(progress.lastAt).toLocaleString('zh-CN'))}${progress.failed?' · '+progress.failed+' 条核对失败':''}</p><p>最近核对：${esc(progress.latestTitle||'公开赛事通知')}</p><div class="opp-actions"><button class="btn" data-act="opp-show-results">查看核对结果</button></div></div>`:'';
    const reducedCount=this.reducedItems(data).length;
    const reducedJumpBtn=reducedCount>0?`<button type="button" class="btn sm ghost reduced-jump-pill" data-jump-reduced="contest-reduced-bin">已暂不考虑（${reducedCount}）↓</button>`:'';
    const recommendationSection=`<section class="section opp-recommendations" aria-labelledby="opp-recommendations-title"><div class="section-head career-feed-head"><div><h2 class="section-title" id="opp-recommendations-title">按画像核对的竞赛${cardItems.length?`<span class="opp-recommendation-count">${cardItems.length} 项</span>`:''}</h2><span class="section-note">${data.paused?'后台已暂停，以下是已保存的推荐':urgent.length?`${urgent.length} 项在 14 天内截止`:'优先显示临近期限与高匹配赛事'}</span></div><div class="career-feed-actions">${reducedJumpBtn}</div></div>${data.run?.running?`<div class="opp-progress-pair">${this.siteProgress(siteStatus)}${this.progress(data)}</div>`:''}${cards||`<div class="empty opp-empty"><strong>${data.run?.running?'正在为你筛选竞赛':'暂时还没有通过核对的推荐'}</strong><span>${uncertain.length?`有 ${uncertain.length} 项赛事待确认资格，可点下方展开查看。`:pending.length?'合适的赛事会陆续显示，你也可以先看下方常见通用赛事参考。':'有合适的新赛事时，会自动更新在这里。'}</span><a class="btn" href="#/opportunities/all">浏览赛事目录</a></div>`}</section>`;
    const background=`<details class="panel opp-background" data-ui-label="查看详情" data-opp-fold="background" ${folds.background?'open':''}><summary><b>AI 核对与官网巡检详情</b><span class="hint">${data.paused?'后台已暂停':data.run?.running?'后台正在核对':pending.length?`${pending.length} 条待核对`:'查看处理记录'}${collectionErrors.length?` · ${collectionErrors.length} 处来源待恢复`:''}</span></summary><div class="panel-body">${!data.run?.running?`<div class="opp-progress-pair">${this.siteProgress(siteStatus)}${this.progress(data)}</div>`:''}${data.paused?'<p class="decision-warning" role="status">后台已暂停，期间不检查新通知或发送提醒。</p>':''}${data.run?.error?`<p class="decision-warning" role="alert">本轮未完成：${esc(data.run.error)}。</p>`:''}${collectionErrors.length?`<p class="decision-warning">${collectionErrors.length} 处来源暂未读到，已保留上次记录；详情在下方“AI待核对”中。</p>`:''}${aiStatus}${pendingFold}${archiveFold}${runtime}<div class="opp-actions"><button class="btn" data-act="opp-run" ${data.run?.running||data.paused?'disabled':''}>${data.run?.running?'正在核对…':'手动检查一次'}</button><a class="btn" href="#/sources">管理关注网站</a></div></div></details>`;
    return head+profile+recommendationSection+this.reduced(data,p)+liveFeedSection+reminders+qualification+references+discoveredOpportunities('contests')+OPPORTUNITY_ORGANIZER.archive('contest',originalEntries,'竞赛卡片')+background;

  },

  history(n){
    const records=[...(n.analysisHistory||[]),...(n.stale&&n.analysis?[n.analysis]:[])];
    if(!records.length)return '';
    return `<details class="opp-history"><summary>历史判断 · ${records.length} 版（不作为当前推荐）</summary>${records.map(a=>`<div class="opp-evidence"><b>${this.esc(a.at||'时间未记录')} · v${a.version||1}</b><p>${this.esc(a.error||a.reason||'旧判断')}</p>${this.personal(a)}</div>`).join('')}</details>`;
  },
  personal(a){
    const esc=this.esc;if(a.version!==2||a.error)return '';
    const labels={high:'高',medium:'中',low:'低',unknown:'待核实'};
    const facts={name:'机会名称',type:'机会类型',organizer:'主办方',audience:'适用对象',team:'团队要求',method:'参与方式',materials:'所需材料',skills:'能力要求',publishedAt:'发布时间',updatedAt:'更新时间'};
    return `<section class="opp-personal"><p><b>参与资格：</b>${esc({match:'符合已核实条件',mismatch:'不符合',uncertain:'暂不确定'}[a.eligibility]||'暂不确定')}<br><b>个人匹配：</b>${labels[a.personalFit?.level]||'待核实'} · ${esc(a.personalFit?.reason)}</p>
      <p><b>能力差距与准备：</b>${a.gaps?.length?a.gaps.map(g=>esc(({missing:'已有明确差距',unknown:'待核实',preparation:'建议准备'}[g.kind]||'待核实')+'：'+g.detail)).join('；'):'尚未确认差距，不能视为没有差距'}</p>
      <p><b>时间与投入：</b>${esc(a.timeInvestment?.reason||'资料不足，待核实')}</p>
      <p><b>潜在价值：</b>${a.potentialValue?.length?a.potentialValue.map(v=>esc(v.detail)).join('；'):'依据不足，尚未确认'}</p>
      <p class="hintline">${esc(a.localMaterialUsage||'本次未使用本地资料正文')}</p>
      <details><summary>查看个人判断证据与机会信息</summary><div class="opp-conditions"><p><b>用户依据：</b>${(a.personalFit?.userEvidence||[]).map(e=>esc(e.field+'：'+e.quote)).join('；')||'未提供'}</p><p><b>官方依据：</b>${esc(a.personalFit?.officialQuote||'未确认')}</p>${(a.gaps||[]).map(g=>`<p>差距依据：${esc(g.officialQuote)}；用户依据：${esc(g.userQuote||'未知')}</p>`).join('')}${(a.potentialValue||[]).map(v=>`<p>价值依据：${esc(v.officialQuote)}；用户目标：${esc(v.userQuote)}</p>`).join('')}<p>时间依据：${esc(a.timeInvestment?.officialQuote||'官方投入要求未明确')}；用户安排：${esc(a.timeInvestment?.userQuote||'未知')}</p>${Object.entries(facts).map(([k,label])=>`<p>${label}：${esc(a.opportunity?.[k]?.value||'未知/待核实')}${a.opportunity?.[k]?.quote?'<br>原文：'+esc(a.opportunity[k].quote):''}</p>`).join('')}<p>输入快照：${a.inputSnapshot?'已保存本次画像和公开原文，可按核对编号复查':'此旧记录没有完整输入快照'} · ${esc(a.runId||'未记录')}</p></div></details></section>`;
  },
  actionKit(n){
    const esc=this.esc,p=n.actionPlan||{},a=n.analysis||{};
    const dateUnconfirmed=n.state==='recommended'&&!n.deadline;
    const primary=dateUnconfirmed?{url:n.url,label:'先核对本届报名时间',kind:'official'}:p.primary?.url&&this.url(p.primary.url)?p.primary:{url:n.url,label:'先打开正式通知',kind:'official'};
    const resources=(p.resources||[]).filter(r=>this.url(r.url));
    const steps=dateUnconfirmed?['这项机会与画像相关，但尚未确认本届报名是否仍开放。先查看官方日期，确认后再决定参与。']:[p.instruction||a.nextSteps?.[0]||'先查看正式通知，确认参与条件。',...(n.state==='recommended'&&!n.stale?(a.nextSteps||[]).slice(1):[])];
    return `<section class="opp-action-kit"><h3>接下来这样做</h3>${ACTION_UI.steps(steps)}<div class="opp-actions">${this.url(primary.url)?`<a class="btn primary" href="${this.url(primary.url)}" target="_blank" rel="noopener noreferrer">${esc(primary.label)}</a>`:''}${resources.map(r=>`<a class="btn" href="${this.url(r.url)}" target="_blank" rel="noopener noreferrer">${esc(this.brief(r.text||'打开官方附件',32))}</a>`).join('')}</div>${p.materials?`<p><b>需要准备：</b>${esc(p.materials)}</p>`:''}${dateUnconfirmed?'<p class="hintline">报名开放状态待核实，暂不建议直接报名或缴费。</p>':p.missing?`<p class="hintline">${esc(p.missing)}</p>`:''}</section>${ACTION_UI.files(p.files||[],{note:'已有记录明确关联的文件，可打开原文件核实。'})}`;

  },
  feedback(n){return `<details class="opp-feedback" data-ui-label="反馈问题"><summary>这条建议有问题？</summary><label>问题类型<select class="notice-feedback-kind" aria-label="反馈问题类型"><option value="eligibility">资格判断不对</option><option value="deadline">日期不对</option><option value="link">链接打不开</option><option value="irrelevant">与我的目标无关</option><option value="other">其他问题</option></select></label><textarea class="notice-feedback-detail" maxlength="800" rows="2" aria-label="反馈说明" placeholder="可选：指出哪一处不对"></textarea><button class="btn" data-act="opp-feedback" data-id="${this.esc(n.id)}">提交反馈</button><p class="hintline">核实后用于改进；反馈不会自动改写官方规则。</p></details>`;},
  reducedItems(data){
    return (data?.notices||[]).filter(n=>(n.attention?.reduced||n.attention?.ignoredAt||n.action?.status==='ignored')&&n.sourceEnabled!==false&&!n.tracking);
  },
  reduced(data,p){
    const esc=this.esc.bind(this),items=this.reducedItems(data);
    const rules=data.feedback?.rules||[];
    if(!items.length&&!rules.length)return '';
    const dots=n=>[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('');
    const ruleBox=rules.length?`<div class="throttle-rules"><div class="throttle-head"><b>自动降频机制实时状态</b><span>点 1 次「暂不考虑」暂缓 1 天，同类满 3 次降频静默 7 天（不影响已盯盘截止提醒）；点「捡回列表」即刻清零</span></div>${rules.map(r=>`<div class="throttle-rule-row"><b>${esc(r.label)}</b><span class="throttle-dots">${dots(Math.min(3,r.count))}</span><span class="throttle-state ${r.count>=3?'is-deep':''}">已忽略 ${r.count}/3 次 · ${r.count>=3?'已降频 7 天':'已暂缓 1 天'}</span></div>`).join('')}</div>`:'';
    const rows=items.slice(0,20).map(n=>{
      const title=typeof TODAY_UI!=='undefined'&&TODAY_UI.cleanTitle?TODAY_UI.cleanTitle(n.analysis?.title||n.title,n.title):n.analysis?.title||n.title;
      const sub=[n.sourceName||'竞赛官网',n.deadline?.date?`截止 ${n.deadline.date}`:''].filter(Boolean).join(' · ');
      const stateTag=n.attention?.ignoredAt||n.action?.status==='ignored'?'已暂不考虑':'同类已降频';
      const href=this.url(n.url||n.sourceUrl);
      return `<div class="reduced-bin-row"><div class="reduced-bin-meta"><div class="reduced-bin-title"><span class="reduced-bin-kind">竞赛</span><span>${esc(title||'竞赛通知')}</span></div><div class="reduced-bin-sub">${esc(sub)} · ${stateTag}</div></div><div class="reduced-bin-actions">${href?`<a class="btn sm ghost" href="${href}" target="_blank" rel="noopener noreferrer">原文</a>`:''}<button type="button" class="btn sm reduced-restore-btn" data-today-kind="contest" data-today-id="${esc(n.id)}" data-today-action="restore">捡回列表</button></div></div>`;
    }).join('');
    return `<details class="panel reduced-bin" id="contest-reduced-bin" data-ui-key="contest-reduced-bin"><summary><span class="reduced-bin-pill"><span>已暂不考虑 / 降频列表</span><span class="reduced-bin-count">${items.length}</span></span><span class="reduced-bin-hint">${rules.length?`${rules.length} 类降频生效中 · `:''}点开随时一键捡回 ▾</span></summary><div class="panel-body">${ruleBox}${items.length?`<div class="reduced-bin-list">${rows}</div>`:'<p class="hintline" style="margin:0">当前暂无被忽略的竞赛卡片。</p>'}</div></details>`;
  },
  card(n,folds={}){return TODAY_UI.opportunity('contest',n,OPP_DATA?.profile||{},this.personal(n.stale?{}:n.analysis||{})+this.history(n)+this.feedback(n));},
});

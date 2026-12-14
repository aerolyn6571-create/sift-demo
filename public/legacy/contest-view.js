// 学校竞赛目录与当前来源的只读展示；不创建来源、不写授权、不触发模型。

const CONTEST_UI = Object.freeze({

  key(url) { try { const u=new URL(url);u.hash='';return u.href; } catch {return '';} },

  source(entry,sources) { return entry.url ? (sources||[]).find(s=>this.key(s.url)===this.key(entry.url)) : null; },

  status(entry,sources) {

    if(!entry.url) return {code:'unresolved',label:'官网待核实'};

    const s=this.source(entry,sources);

    if(!s){
      const p=entry.probe||{},reason=String(p.reason||'');
      const label=p.ok?'尚未接入自动检查':p.kind==='parse_incomplete'?'需浏览器读取正文':/CERT|TLS/.test(reason)?'网站证书异常':/403/.test(reason)?'网站限制自动访问':/404/.test(reason)?'原入口失效，待核实':p.kind==='timeout'?'读取超时，待重试':p.kind==='http_5xx'?'网站服务异常':'入口尚待核实';
      return {code:'blocked',label};
    }

    if(s.enabled===false) return {code:'paused',label:'已暂停'};

    if(['error','stale'].includes(s.health)||s.extraction?.status==='failed'||s.extraction?.chars===0||s.lastChars===0||['network','timeout','http_4xx','http_5xx','too_large','unsupported_type','fetch_failed','parse_incomplete','error'].includes(s.lastStatus)) return {code:'blocked',label:'读取异常'};

    if(!s.lastSuccessAt) return {code:'pending',label:'等待首次检查'};

    return {code:'connected',label:s.lastStatus==='read_pending'?'已读到正文，变化待核对':'已接入，有读取记录'};

  },

  stats(entries,sources) {

    const counts={total:entries.length,connected:0,blocked:0,unresolved:0,pending:0,paused:0};

    for(const e of entries)counts[this.status(e,sources).code]++;

    counts.sourceCount=new Set(entries.filter(e=>this.source(e,sources)).map(e=>this.source(e,sources).id)).size;

    return counts;

  },

  kindLabel(kind) {return {contest:'赛事官网',organizer:'主办方通知入口',campus:'校方相关通知',notice:'本届官方通知',platform:'官方指定平台',unresolved:'尚无可靠入口'}[kind]||'待核实';},

  research(catalog,profile={},options={}) {
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const safe=s=>{try{return /^https?:$/.test(new URL(s).protocol)?esc(s):'';}catch{return '';}};
    const items=catalog?.research?.items||[];
    if(!items.length)return '';
    const who=[profile.school,profile.major,profile.grade].filter(Boolean).join(' · ');
    return `<details class="panel researched-contests" data-ui-key="contest-reference-final" data-ui-label="查看这${items.length}项赛事" ${options.open?'open':''}><summary><span class="research-heading"><b class="research-title">常见通用竞赛参考 · ${items.length} 项</b><span class="research-description">各专业通用的高含金量全国赛事，点「帮我盯着」可自动跟踪最新通知</span></span></summary><div class="panel-body">${who?`<p class="hintline">当前身份：${esc(who)} · 具体参赛资格与截止日期以各赛事官网本届通知为准。</p>`:''}<div class="content-card-grid">${items.map(item=>`<article class="panel career-card-compact"><div class="panel-body"><h3>${esc(item.name)}</h3><p class="career-takeaway"><strong>${esc(item.value)}</strong></p><p class="hintline">${esc(item.status)} · ${esc(item.effort)}</p><p class="hintline"><b>建议：</b>${esc(item.next)}</p><div class="opp-actions">${safe(item.url)?`<button class="btn primary sm" data-reference-watch="${safe(item.url)}">帮我盯着</button>`:''}${safe(item.url)?`<a class="btn sm" href="${safe(item.url)}" target="_blank" rel="noopener noreferrer">查看官网</a>`:''}</div><details class="opportunity-full-proof" data-ui-label="查看核实依据"><summary>来源依据</summary>${(item.evidence||[]).filter(e=>safe(e.url)).map(e=>`<p><a href="${safe(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.label)}</a></p>`).join('')}</details></div></article>`).join('')}</div></div></details>`;
  },

  readingOrder(entry,sources){
    const s=this.source(entry,sources),status=this.status(entry,sources);
    if(status.code==='connected'&&(s?.lastChars>=40||s?.extraction?.chars>=40||s?.extraction?.stage==='body'))return 0;
    if(status.code==='connected')return 1;
    if(status.code==='pending')return 2;
    if(status.code==='paused')return 3;
    if(status.code==='blocked')return 4;
    return 5;
  },
  render(catalog,sources,filter={},options={}) {

    const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    const safe=url=>{try {return /^https?:$/.test(new URL(url).protocol)?escape(url):'';}catch{return '';}};

    const school=String((typeof USER_PROFILE_UI!=='undefined'?USER_PROFILE_UI.state?.profile?.school:'')||(typeof S!=='undefined'?S?.profile?.school:'')||'').trim();

    const isGduf=/广东金融学院|广金/.test(school);

    if(!catalog)return `<div class="page-head"><h1 class="page-title">${isGduf?'学校赛事目录':'常见赛事目录'}</h1></div><div class="panel"><div class="panel-body">正在读取赛事清单…</div></div>`;

    const entries=catalog.entries||[];const stats=this.stats(entries,sources);

    const q=String(filter.query||'').trim().toLowerCase();

    const rows=entries.filter(e=>(!q||[e.name,e.organizer,isGduf?e.campusUnit:'',e.category,e.level].join(' ').toLowerCase().includes(q))&&(!filter.status||filter.status==='all'||this.status(e,sources).code===filter.status)).sort((a,b)=>this.readingOrder(a,sources)-this.readingOrder(b,sources)||Number(a.id)-Number(b.id));

    const pageSize=24;const pages=Math.max(1,Math.ceil(rows.length/pageSize));const page=Math.min(Math.max(0,Number(filter.page)||0),pages-1);const items=rows.slice(page*pageSize,(page+1)*pageSize);

    const option=(code,label)=>`<option value="${code}" ${filter.status===code?'selected':''}>${label}</option>`;

    return `${options.embedded?'':`<div class="page-head"><div><h1 class="page-title">${isGduf?'学校赛事目录':'常见赛事目录'}</h1><div class="page-sub">收录 ${entries.length} 项全国与高校常见竞赛官方入口，按可读状态排序。</div></div><div class="head-actions"><a class="btn" href="#/cards">查看网站动态</a><a class="btn" href="#/sources">管理关注网站</a></div></div>`}

      
      <p class="contest-intro">已收录 ${entries.length} 项全国与高校常见竞赛官方入口；适合你的机会会出现在“竞赛”。</p>
      <div class="panel"><div class="panel-body"><div class="form-row contest-search"><input id="contest-query" class="wide" type="search" value="${escape(filter.query||'')}" placeholder="${isGduf?'搜索赛事名称、主办方或学院':'搜索赛事名称、主办方或类别'}"><button class="btn" data-act="contest-search">搜索</button><select id="contest-status" aria-label="筛选接入状态">${option('all','全部状态')}${option('connected','已成功读取')}${option('blocked','需其他读取方式 / 待处理')}${option('unresolved','官网待核实')}${option('pending','等待首次检查')}${option('paused','已暂停')}</select></div><div class="hintline" role="status">共 ${rows.length} 项，本页 ${items.length} 项 · 第 ${page+1}/${pages} 页。</div></div></div>

      <div class="contest-list">${items.map((e,idx)=>{

        const st=this.status(e,sources);const s=this.source(e,sources);const site=e.homepage||e.url;

        const note=st.code==='blocked' ? (s?.lastError?.message||s?.lastError||e.probe?.reason||e.note) : e.note;

        const seq=page*pageSize+idx+1;

        const subLine=isGduf?`校内归口：${escape(e.campusUnit)} · ${escape(this.kindLabel(e.kind))}`:`主办方：${escape(e.organizer||'见官方通知')} · ${escape(this.kindLabel(e.kind))}`;

        return `<article class="panel contest-card"><div class="panel-body"><div class="contest-card-head"><div><div class="hintline">#${seq} · ${escape(e.level)} · ${escape(e.category)}</div><h2>${escape(e.name)}</h2></div><span class="badge ${st.code==='connected'?'opp':st.code==='unresolved'?'neutral':'medium'}">${st.label}</span></div><p class="contest-owner">${subLine}</p>${note?`<p class="hintline">${escape(String(note))}</p>`:''}<div class="contest-links">${safe(site)?`<a class="btn primary" href="${safe(site)}" target="_blank" rel="noopener noreferrer">${e.homepage||e.kind==='contest'?'打开赛事官网':'查看官方通知'}</a>`:''}${e.homepage&&safe(e.url)?`<a href="${safe(e.url)}" target="_blank" rel="noopener noreferrer">监控中的官方通知 ↗</a>`:''}${s?`<a class="btn" href="#/sources">读取记录${s.lastSuccessAt?' · '+escape(new Date(s.lastSuccessAt).toLocaleString('zh-CN')):''}</a>`:''}</div><details class="contest-details"><summary>主办单位与核实依据</summary><p>主办单位：${escape(e.organizer)}</p>${isGduf?`<p>目录第 ${e.page} 页，原序号 ${escape(e.pdfNumber)}${e.id===96?'（原文重复编号，未漏项）':''}。</p>`:''}${(e.evidence||[]).filter(safe).map(url=>`<a href="${safe(url)}" target="_blank" rel="noopener noreferrer">核实来源 ↗</a>`).join(' · ')}<p>核实于 ${escape(catalog.verifiedAt)}。资格、截止时间和材料要求以本届正式通知为准。</p></details></div></article>`;

      }).join('')||'<div class="empty"><strong>没有符合条件的项目</strong><span>换一个关键词或选择全部状态。</span></div>'}</div>

      <div class="contest-pages"><button class="btn" data-act="contest-page" data-page="${page-1}" ${page===0?'disabled':''}>上一页</button><span>第 ${page+1}/${pages} 页</span><button class="btn" data-act="contest-page" data-page="${page+1}" ${page+1>=pages?'disabled':''}>下一页</button></div>
      <details class="panel contest-connections" data-ui-key="catalog-connections" data-ui-label="查看接入情况"><summary><b>网站读取与目录来源</b><span class="hint">${stats.connected} 项有读取记录 · ${stats.blocked+stats.pending+stats.paused} 项需其他读取方式 · ${stats.unresolved} 项官网待核实</span></summary><div class="panel-body">      <div class="contest-stats"><div><strong>${stats.total}</strong><span>目录项目</span></div><div><strong>${stats.connected}</strong><span>有成功读取记录</span></div><div><strong>${stats.blocked+stats.pending+stats.paused}</strong><span>需其他读取方式或处理入口</span></div><div><strong>${stats.unresolved}</strong><span>官网待核实</span></div></div>

      <div class="hintline contest-scope">共关联 ${stats.sourceCount} 个官网入口；具体报名时间与资格以当届官网通知为准。</div>


<a class="btn" href="#/sources">管理关注网站</a></div></details>`;

  },

});


globalThis.document?.addEventListener('click',async event=>{const button=event.target.closest?.('[data-reference-watch]');if(!button||button.disabled)return;button.disabled=true;button.textContent='保存中…';try{const result=await api('/api/contest-reference/watch',{method:'POST',body:JSON.stringify({url:button.dataset.referenceWatch,title:button.dataset.referenceTitle||''})});TODAY_UI.applyResponse(result,'contest',result.id);button.textContent='✓ 正在盯';button.classList.add('is-added');toast('已交给系统静默盯着，有变动或临近关键日期再提醒。',{duration:2500});}catch(e){button.disabled=false;button.textContent='帮我盯着';toast('未能加入：'+e.message);}});

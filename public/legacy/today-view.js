// Today contains due actions; the opportunity screens own discovery and the full following list.
window.TODAY_UI={
 data:null,
 esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 url(s){try{if(String(s).startsWith('#/'))return this.esc(s);const u=new URL(s);return /^https?:$/.test(u.protocol)?this.esc(u.href):'';}catch{return '';}},
 async load(){const r=await fetch('/api/today');const d=await r.json();if(!r.ok)throw Error(d.error||'行动列表未读取成功');this.data=d;
  if(!this.legacyChecked){this.legacyChecked=true;let legacy={};try{legacy=JSON.parse(localStorage.getItem('sift.opportunity.presentation.v1')||'{}');}catch(e){this.legacyWarning='旧浏览器标记未解析，原内容已保留';}
   let imported=0;
   for(const [key,value] of Object.entries(legacy)){if(!key.startsWith('case:')||!value?.followed||value.removed)continue;
    const parts=key.slice(5).split('|'),candidates=(d.legacyCandidates||[]).filter(c=>c.id===key.slice(5)||parts[0]==='event-v2'&&c.sourceId===parts[1]&&(!parts[2]||c.url===parts[2]));
    if(candidates.length!==1){this.legacyWarning='部分旧关注标记需要核对，浏览器原记录已保留';continue;}
    const c=candidates[0];if(d.attention?.actions?.['case:'+c.id])continue;
    const response=await fetch('/api/today/case/'+encodeURIComponent(c.id)+'/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'follow'})});
    if(response.ok)imported++;else this.legacyWarning='旧关注暂未同步，浏览器原记录已保留';
   }
   if(imported){const response=await fetch('/api/today');if(!response.ok)throw Error('旧关注已保留，当前列表未刷新');this.data=await response.json();}
  }
  return this.data;},
 inFlight:0,
 isBusy(){return this.inFlight>0||Date.now()<(document.querySelector('#toast')?._actionPendingUntil||0);},
 applyResponse(response,kind,id){
  if(response.today)this.data={...(this.data||{}),...response.today};
  if(response.state&&kind&&id){const attention=this.data.attention||{actions:{}};this.data.attention={...attention,actions:{...attention.actions,[kind+':'+id]:response.state}};}
  renderChrome();
 },
 async refreshOpportunities(){
  const platformBefore=JSON.stringify(PLATFORM_DATA);const contest=!!currentRoute().arg,before=JSON.stringify(contest?[OPP_DATA?.notices,OPP_DATA?.profileReview,OPP_DATA?.run]:[CAREER_DATA?.jobs,CAREER_DATA?.topCandidates,CAREER_DATA?.dailyGroups,CAREER_DATA?.profileReview,CAREER_DATA?.running,CAREER_DATA?.run]);
  const [response,,platformResponse]=await Promise.all([fetch(contest?'/api/opportunities':'/api/career'),this.load(),fetch('/api/job-platforms')]);if(platformResponse.ok)PLATFORM_DATA=await platformResponse.json();
  if(!response.ok)throw Error('机会记录未能更新');
  const data=await response.json();if(contest)OPP_DATA=data;else CAREER_DATA=data;
  return platformBefore!==JSON.stringify(PLATFORM_DATA)||before!==JSON.stringify(contest?[OPP_DATA?.notices,OPP_DATA?.profileReview,OPP_DATA?.run]:[CAREER_DATA?.jobs,CAREER_DATA?.topCandidates,CAREER_DATA?.dailyGroups,CAREER_DATA?.profileReview,CAREER_DATA?.running,CAREER_DATA?.run]);
 },
 syncFollowingSummary(kind){
  const slot=document.querySelector(`[data-following-slot="${kind}"]`);
  const items=kind==='career'?(typeof CAREER_DATA!=='undefined'?CAREER_DATA?.jobs||[]:[]):(typeof OPP_DATA!=='undefined'?OPP_DATA?.notices||[]:[]);
  const profile=kind==='career'?(typeof CAREER_DATA!=='undefined'?CAREER_DATA?.profile||{}:{}):(typeof OPP_DATA!=='undefined'?OPP_DATA?.profile||{}:{});
  if(slot){
   const prevBox=slot.querySelector(`[data-ui-key="following-${kind}"]`);
   const wasOpen=!!prevBox?.open;
   const html=this.following(kind,items,profile);
   const hasItems=!html.includes('is-empty-following');
   slot.innerHTML=hasItems?html:'';
   const nextBox=slot.querySelector(`[data-ui-key="following-${kind}"]`);
   if(nextBox){
    if(wasOpen)nextBox.open=true;
    nextBox.classList.add('is-just-updated');
    setTimeout(()=>nextBox.classList.remove('is-just-updated'),1500);
   }
   return;
  }
  const box=document.querySelector(`[data-ui-key="following-${kind}"]`);if(!box)return;
  const count=items.filter(n=>{const saved=this.data?.attention?.actions?.[kind+':'+n.id];return saved?.followed??(n.tracking||n.action==='followed'||['following','registered'].includes(n.action?.status)||n.attention?.followed);}).length;
  const summary=box.querySelector(':scope > summary');
  if(summary){const copy=summary.querySelector('.ui-disclosure-copy')||summary;copy.textContent=`正在盯与已关注（${count} 项）`;}
  const watchBtn=document.querySelector('[data-opp-pill="following-career"]');if(watchBtn)watchBtn.textContent=`正在盯（${count} 项）`;
  box.classList.toggle('is-empty-following',count===0);
 },
 updateControls(kind,id,state){
  for(const button of document.querySelectorAll('[data-today-action]')){
   if(button.dataset.todayKind!==kind||button.dataset.todayId!==id)continue;
   if(button.dataset.todayAction==='advance'){
    const added=state.preparationId?!state.acknowledged?.includes('manual:'+state.preparationId):state.progressDay===new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    button.textContent=added?'✓ 已加入今日':'今日要做';button.classList.toggle('is-added',added);button.disabled=added;button.setAttribute('aria-pressed',String(added));
   }else if(['watch','unwatch'].includes(button.dataset.todayAction)){
    button.dataset.todayAction=state.watched?'unwatch':'watch';button.textContent=state.watched?'取消盯盘':'盯盘';button.classList.toggle('is-added',!!state.watched);button.disabled=false;
   }else if(['follow','unfollow'].includes(button.dataset.todayAction)){
    button.dataset.todayAction=state.followed?'unfollow':'follow';button.textContent=state.followed?'已关注':'关注';button.setAttribute('aria-pressed',String(!!state.followed));button.disabled=false;
   }
  }
  this.syncFollowingSummary(kind);
 },
 async collapse(card){
  if(!card?.isConnected)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,parent=card.parentElement;
  card.style.maxHeight=card.getBoundingClientRect().height+'px';card.style.overflow='hidden';
  if(!reduced){await new Promise(requestAnimationFrame);card.classList.add('is-leaving');await new Promise(r=>setTimeout(r,200));}
  const positions=new Map([...parent.children].filter(x=>x!==card).map(x=>[x,x.getBoundingClientRect()]));
  card.hidden=true;
  if(!reduced)for(const [element,before] of positions){const after=element.getBoundingClientRect();const dx=before.left-after.left,dy=before.top-after.top;if(dx||dy)element.animate?.([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],{duration:180,easing:'ease-out'});}
 },
 restoreCard(card){
  if(!card?.isConnected)return false;
  card.hidden=false;card.classList.remove('is-leaving');card.style.maxHeight='';card.style.overflow='';
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)card.animate?.([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
  return true;
 },
 renderCurrent(){
  const name=currentRoute().name;if(name==='workbench')document.querySelector('#view').innerHTML=this.render();else if(name==='system')document.querySelector('#view').innerHTML=SYSTEM_UI.render();
  renderChrome();
 },
 async finishEntry(entry,card){
  const finished=this.data?.completed?.some(x=>x.id===entry.id)||this.data?.watching?.some(x=>x.id===entry.id&&entry.steps.every(s=>this.data.attention?.actions?.[entry.id]?.steps?.[s.id]?.checked));
  const watched=this.data?.items?.find(x=>x.id===entry.id&&x.watched);
  if(watched){this.renderCurrent();toast('本次核对已记录，继续帮你盯后续变动。',{duration:2000});return;}
  if(finished){
   this._revealArchive=true;
   await this.collapse(card);this.renderCurrent();
   const undoStep=(entry.steps||[]).at(-1);
   toast('已移入页面底部「已完成归档」',undoStep?{label:'撤销',duration:5000,onAction:async()=>{
    TODAY_UI.inFlight++;
    try{
     const r=await api(`/api/today/${entry.kind}/${encodeURIComponent(entry.itemId)}/steps/${undoStep.id}`,{method:'POST',body:JSON.stringify({checked:false})});
     TODAY_UI.applyResponse(r);TODAY_UI.renderCurrent();toast('已撤销完成，恢复到今天要做',{duration:2200});
    }catch(err){toast('撤销失败：'+err.message);}finally{TODAY_UI.inFlight--;}
   }}:{duration:3000});
  }
  else{this.renderCurrent();toast('步骤已保存，原通知仍需核实。',{duration:2000});}
 },
 controls(kind,item){
  const saved=this.data?.attention?.actions?.[kind+':'+item.id],a={...item.attention,...saved},watching=a.watched===true,progress=a.preparationId?!a.acknowledged?.includes('manual:'+a.preparationId):a.progressDay===new Date(Date.now()+8*3600000).toISOString().slice(0,10)||item.attention?.progress;
  const attrs=`data-today-kind="${kind}" data-today-id="${this.esc(item.id)}"`,entry=[...(this.data?.items||[]),...(this.data?.watching||[])].find(x=>x.id===kind+':'+item.id);
  return (watching?`<p class="watch-time-badge">${this.esc(entry?.timeline?.label||saved?.watchState?.timeline?.label||'时间待官网公布 · 持续监控中')}</p>`:'')+`<div class="attention-actions"><button class="btn primary ${watching?'is-added':''}" ${attrs} data-today-action="${watching?'unwatch':'watch'}" title="${watching?'点击停止盯住这个事务':'后台静默盯盘，有变动或临近关键日期再提醒'}">${watching?'取消盯盘':'盯盘'}</button><button class="btn ${progress?'is-added':''}" ${attrs} data-today-action="advance" ${progress?'disabled':''}>${progress?'✓ 已加入今日':'今日要做'}</button><button class="btn ghost" ${attrs} data-today-action="ignore">${a.ignoredAt?'已暂缓':'暂不考虑'}</button>${this.url(item.url||item.evidence?.url||item.sourceUrl)?`<a class="btn" href="${this.url(item.url||item.evidence?.url||item.sourceUrl)}" target="_blank" rel="noopener">查看原文</a>`:''}</div>${a.reduced||a.ignoredAt||a.feedbackApplied?`<p class="hintline">同类推荐已降频，正在盯的事务仍保留提醒。<button class="linkbtn" ${attrs} data-today-action="restore">恢复查看</button></p>`:''}`;
 },
 skills(item){
  const e=this.esc,info=item.skillBreakdown;
  if(!info)return '<section class="job-skills"><h3>岗位能力拆解</h3><p class="hintline">岗位正文尚未读全，暂不能提炼技能要求。</p></section>';
  const row=s=>`<li><span class="pill">${e(s.label)}</span><span>${e(s.description)}<small>${e(s.priority==='preferred'?'优先项':s.priority==='required'?'原文明确要求':'正文提及')} · 依据：${e(s.quote)}</small></span></li>`;
  return `<section class="job-skills"><h3>核心技能 / 岗位能力拆解</h3><ul>${info.skills.slice(0,4).map(row).join('')}</ul>${info.skills.length>4?`<details><summary>其余${info.skills.length-4}项技能</summary><ul>${info.skills.slice(4).map(row).join('')}</ul></details>`:''}<p class="hintline">${e(info.note)}</p></section>`;
 },
 cleanTitle(raw,fallback='竞赛通知'){
  let s=String(raw||fallback).trim();
  s=s.replace(/\s*[-–—|｜_]\s*(?:[^-–—|｜_]{2,32}(?:网站|官网|门户网站|政府门户网站|官方报名平台|报名平台|教务处|学生处|团委|新闻网|信息网|首页|频道|在线)|中华人民共和国[^-–—|｜]{2,24})\s*$/g,'').trim();
  const m=s.match(/^(?:[^关于]{2,24})?关于(?:举办|开展|组织|启动|征集)?(.{8,48}?)(?:活动)?(?:的?(?:通知|公告|启事|方案|预通知))$/);
  if(m&&/(?:大赛|竞赛|比赛|挑战赛|创新创业|杯|赛|计划|论坛|征集|评选)/.test(m[1]))s=m[1].trim();
  return s||fallback;
 },
 opportunity(kind,item,profile={},details=''){
  const e=this.esc,a=kind==='contest'&&item.stale?{}:item.analysis||{},job=item.assessment||{},ai=item.ai&&!item.ai.error?item.ai:null;
  const conditions=kind==='career'?job.conditions||[]:a.requirements||[];
  const evidence=(a.personalFit?.userEvidence||[]).map(x=>x.quote).concat(ai?.profileQuotes||[]);
  if(!evidence.length)for(const c of conditions.filter(x=>x.status==='met'))if(profile[({days:'daysPerWeek',months:'monthsAvailable'})[c.field]||c.field])evidence.push(`${c.label||c.field}：${profile[({days:'daysPerWeek',months:'monthsAvailable'})[c.field]||c.field]}`);
  const quote=a.personalFit?.officialQuote||a.evidenceQuote||conditions.find(x=>x.quote)?.quote||item.evidence?.quote||job.evidence||item.changeSummary||'';
  const eligibility=kind==='career'?(job.state==='conflict'?'存在明确条件冲突':conditions.some(c=>c.status==='unknown')?'部分条件待核实':job.eligible?'未发现明确硬条件冲突':'条件待核实'):({match:'符合已核实条件',mismatch:'存在明确条件冲突',uncertain:'资格待核实'}[a.eligibility]||'资格待核实');
  const why=ai?.reason||(!a.error&&a.personalFit?.reason)||(!a.error&&a.reason)||(kind==='career'?'原文条件候选，个人目标契合度尚待进一步核对。':'来自你关注的来源，尚不能据此认定适合参与。');
  const value=(!a.error&&a.timeInvestment?.reason)||(!a.error&&a.potentialValue?.map(x=>x.detail).join('；'))||(ai?.gaps?.length?ai.gaps.join('；'):job.notes?.length?job.notes.join('；'):'准备时间、材料与费用信息不足，投入价值待确认。');
  const identity=evidence.length?evidence.join('；'):'尚无足够的本人画像依据，不强行关联经历或资料。';
  const title=kind==='case'?OPPORTUNITY_ORGANIZER.title(item,S?.findings||[]):item.analysis?.title||item.opportunityTitle||item.articleTitle||item.title;
  const meta=kind==='career'?[item.company,item.location,item.salary?`标注报酬：${item.salary}`:'报酬待核实'].filter(Boolean).join(' · '):item.deadline&&(typeof item.deadline==='string'||item.deadline.date)?`期限：${item.deadline.date||item.deadline}`:'';
  if(kind==='career'){
   const tier=item.relevance?.tier||{tier:'fit',label:'现阶段参考',note:'先看懂日常职责与核心技能要求'};
   const skills=(item.skillBreakdown?.skills||[]).slice(0,3);
   const matchBits=[];
   if(item.relevance?.matchedCities?.length)matchBits.push('命中城市：'+item.relevance.matchedCities.join('/'));
   else if(item.relevance?.remoteHit)matchBits.push('支持远程');
   if(item.relevance?.matches?.length)matchBits.push('相关词：'+item.relevance.matches.slice(0,3).join('、'));
   const crisp=text=>{const s=String(text||'').replace(/\s+/g,' ').trim();const bit=s.split(/[。！？]/)[0]||s;return bit.length>36?bit.slice(0,36)+'…':bit;};
   const takeaway=crisp(ai?.reason||matchBits[0]||tier.label||tier.note);
   const shortMeta=[item.company,item.location,item.salary||''].filter(Boolean).join(' · ');
   const savedNote=item.stale?'<p class="hintline">官网当前复查未完成，展示上次成功读取与 AI 解读，当前在招状态待核实。</p>':'';
   const retryNote=item.lastAIError?`<p class="hintline">最近重新解读未完成，保留上次成功结果：${e(item.lastAIError)}</p>`:'';
   const fullSkills=skills.length?`<div class="career-detail-skills"><b>原文提取的技能依据</b><ul>${(item.skillBreakdown?.skills||[]).map(s=>`<li><b>${e(s.label)}</b>（${e(s.priority==='preferred'?'优先项':s.priority==='required'?'明确要求':'提及')}）：${e(s.quote)}</li>`).join('')}</ul></div>`:'';
   const exploreTag=item.feedMeta?.slot==='explore'?'<span class="tier-pill tier-explore" title="3 精准 + 1 探索：防信息茧房，偶尔帮你拓宽视野">探索推荐</span>':'';
   return `<article class="panel opp-card attention-opportunity career-card-compact" data-opportunity-id="${e(item.id)}" data-opportunity-kind="career"><div class="panel-body"><div class="career-card-top"><span class="tier-pill tier-${e(tier.tier)}">${e(tier.label)}</span>${ai?'<span class="tier-pill tier-ai">AI 已解读</span>':''}${exploreTag}<span class="career-card-meta">${e(shortMeta||'公开实习岗位')}</span></div><h2>${e(title||'实习岗位')}</h2>${skills.length?`<ol class="career-skill-list">${skills.map(s=>`<li>${e(s.label)}</li>`).join('')}</ol>`:''}<p class="career-takeaway">${e(takeaway)}</p>${savedNote}${retryNote}${this.controls('career',item)}<details class="opportunity-full-proof" data-proof-job="${e(item.id)}"><summary>完整要求、原文与技能依据</summary>${fullSkills}${conditions.map(c=>`<p>${e(c.label||c.requirement)}：${e({met:'符合这项条件',not_met:'不符合这项条件',unknown:'待确认'}[c.status]||'待核实')}<br>${e(c.quote)}</p>`).join('')}${item.body?`<pre class="career-evidence">${e(item.body)}</pre>`:''}<div class="opp-actions"><button class="btn sm" data-career-act="analyze" data-id="${e(item.id)}">用 AI 重新解读</button></div>${details}</details></div></article>`;
  }
  if(kind==='contest'){
   const eligTone=a.eligibility==='match'?'fit':a.eligibility==='mismatch'?'warn':'benchmark';
   const eligShort={match:'符合参赛条件',mismatch:'条件存在冲突',uncertain:'资格待核实'}[a.eligibility]||'资格待核实';
   const cleanTitle=this.cleanTitle(title||item.sourceName||'竞赛通知','竞赛通知');
   const rawSrc=String(item.sourceName||'').trim();
   const compactSrc=rawSrc&&cleanTitle&&rawSrc.includes(cleanTitle.slice(0,12))?(rawSrc.split(/\s*[·•]\s*/)[0]||'赛事目录'):rawSrc;
   const topMeta=[meta,compactSrc].filter(Boolean).join(' · ');
   const kws=(item.relevance?.matches||[]).slice(0,4);
   const hasValue=!a.error&&(a.timeInvestment?.reason||a.potentialValue?.length);
   const shortWhy=(!a.error&&(a.personalFit?.reason||a.reason))||(kws.length?`命中你的方向词：${kws.join('、')}。点开原文核对本届参赛要求与截止日期。`:'来自你关注的竞赛官网，先看清参赛条件与截止时间再决定是否投入。');
   return `<article class="panel opp-card attention-opportunity career-card-compact" data-opportunity-id="${e(item.id)}" data-opportunity-kind="contest"><div class="panel-body"><div class="career-card-top"><span class="tier-pill tier-${eligTone}">${e(eligShort)}</span>${a.aiUsed&&!a.error?'<span class="tier-pill tier-ai">AI 已核对</span>':''}${topMeta?`<span class="career-card-meta">${e(topMeta)}</span>`:''}</div><h2>${e(cleanTitle)}</h2>${kws.length?`<div class="career-skill-pills">${kws.map(k=>`<span class="pill">${e(k)}</span>`).join('')}</div>`:''}<p class="career-takeaway">${e(shortWhy)}${hasValue?' '+e(value):''}</p>${this.controls('contest',item)}<details class="opportunity-full-proof"><summary>完整要求、原文与核对依据</summary><div class="opportunity-judgment"><p><b>画像依据</b>${e(identity)}</p><p><b>原文依据</b>${e(quote||'尚未取得可引用的正文依据，请先查看原文。')}</p><p><b>能否参加</b>${e(eligibility)}</p><p><b>投入价值</b>${e(value)}</p></div>${conditions.map(c=>`<p>${e(c.label||c.requirement)}：${e({met:'符合这项条件',not_met:'不符合这项条件',unknown:'待确认'}[c.status]||'待核实')}<br>${e(c.quote)}</p>`).join('')}${item.body?`<pre class="career-evidence">${e(item.body)}</pre>`:''}<div class="opp-actions"><button class="btn sm" data-act="opp-status" data-id="${e(item.id)}" data-status="${item.action?.status==='registered'?'following':'registered'}">${item.action?.status==='registered'?'撤销已报名标记':'我已自行报名（仅记录）'}</button><button class="btn sm" data-act="opp-analyze" data-id="${e(item.id)}">重新核对</button></div>${item.sourceRecords?.length?`<p>合并来源（原记录均保留）：</p>${item.sourceRecords.map(r=>`<p><a href="${this.url(r.url)}" target="_blank" rel="noopener">${e(r.title)}</a></p>`).join('')}`:''}${details}</details></div></article>`;
  }
  return `<article class="panel opp-card attention-opportunity" data-opportunity-id="${e(item.id)}" data-opportunity-kind="${kind}"><div class="panel-body"><div class="hintline">${e(kind==='career'?'实习':kind==='contest'?'竞赛':'来源变化')} · ${ai||a.aiUsed&&!a.error?'已有AI核对记录':'原文条件 / 待核实'}</div><h2>${e(title||item.sourceName||'具体事项待核实')}</h2>${meta?`<p class="hintline">${e(meta)}</p>`:''}${item.groupNote?`<p class="hintline">${e(item.groupNote)}</p>`:''}${kind==='career'?this.skills(item):''}${item.relevance?.matches?.length?`<p class="hintline">当前画像关键词：${e(item.relevance.matches.join('、'))}（原文线索，不是资格证明）</p>`:''}${item.localTopicMatches?.length?`<p class="local-match-note hintline">资料主题线索：${e(item.localTopicMatches.join('、'))}（基于文件名/已有摘要，不是能力或资格证明）</p>`:''}<div class="opportunity-judgment"><p><b>为什么给你看</b>${e(why)}<small>画像依据：${e(identity)}</small><small>原文依据：${e(quote||'尚未取得可引用的正文依据，请先查看原文。')}</small></p><p><b>能否参加</b>${e(eligibility)}</p><p><b>是否值得投入</b>${e(value)}</p></div>${this.controls(kind,item)}<details class="opportunity-full-proof"><summary>完整要求与依据</summary>${conditions.map(c=>`<p>${e(c.label||c.requirement)}：${e({met:'符合这项条件',not_met:'不符合这项条件',unknown:'待确认'}[c.status]||'待核实')}<br>${e(c.quote)}</p>`).join('')}${item.body?`<pre class="career-evidence">${e(item.body)}</pre>`:''}${kind==='contest'?`<button class="btn" data-act="opp-status" data-id="${e(item.id)}" data-status="${item.action?.status==='registered'?'following':'registered'}">${item.action?.status==='registered'?'撤销已报名标记':'我已自行报名（仅记录）'}</button>`:''}${item.sourceRecords?.length?`<p>合并来源（原记录均保留）：</p>${item.sourceRecords.map(r=>`<p><a href="${this.url(r.url)}" target="_blank" rel="noopener">${e(r.title)}</a></p>`).join('')}`:''}${kind==='career'?`<button class="btn" data-career-act="analyze" data-id="${e(item.id)}">重新核对</button>`:kind==='contest'?`<button class="btn" data-act="opp-analyze" data-id="${e(item.id)}">重新核对</button>`:''}${details}</details></div></article>`;
 },
 following(kind,items,profile,label='正在盯与已关注'){
  const todayDay=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const followed=items.filter(n=>{const saved=this.data?.attention?.actions?.[kind+':'+n.id];return saved?.followed??(n.tracking||n.action==='followed'||['following','registered'].includes(n.action?.status)||n.attention?.followed);});
  let watchCount=0,todayCount=0;
  for(const n of followed){
   const saved=this.data?.attention?.actions?.[kind+':'+n.id],a={...n.attention,...saved};
   if(a.watched===true)watchCount++;
   if(a.preparationId?!a.acknowledged?.includes('manual:'+a.preparationId):a.progressDay===todayDay||n.attention?.progress)todayCount++;
  }
  const bits=[watchCount?`后台盯盘 ${watchCount} 项`:'',todayCount?`已入今日要做 ${todayCount} 项`:''].filter(Boolean).join(' · ');
  const summaryHtml=followed.length
   ? `<span class="following-mobile-label">正在盯 · ${followed.length} 项</span><span class="following-head-title">${this.esc(label)}（${followed.length} 项）</span><span class="following-meta">${this.esc(bits?`${bits} · 已同步至「今天要做」`:'已同步至「今天要做」')}</span>`
   : `<span class="following-mobile-label">正在盯 · 0</span>${this.esc(label)} · 0`;
  return `<details class="panel attention-following ${followed.length?'':'is-empty-following'}" data-ui-key="following-${kind}"><summary>${summaryHtml}</summary><div class="panel-body">${followed.length?`<div class="following-bar-foot"><span>这里显示你当前选择持续跟进的事项；取消盯盘会移出这里，已有准备清单仍在「今天要做」。</span><a class="btn sm primary" href="#/workbench">去今天要做查看 →</a></div><div class="content-card-grid">${followed.map(n=>this.opportunity(kind,n,profile)).join('')}</div>`:'<p class="hintline">点“帮我盯着”后静默监控；有变动或临近关键日期再提醒。</p>'}</div></details>`;
 },
 grouped(kind,items,profile,render){
  const groups=new Map(),seen=new Set();
  for(const item of items){if(seen.has(item.id))continue;seen.add(item.id);const topic=item.attention?.topic||item.id;if(!groups.has(topic))groups.set(topic,[]);groups.get(topic).push(item);}
  const card=render||((n)=>this.opportunity(kind,n,profile));
  return `<div class="content-card-grid">${[...groups.entries()].map(([topic,list])=>list.slice(0,2).map(card).join('')+(list.length>2?`<details class="panel attention-similar"><summary>同类机会 · ${this.esc(topic.split(':').slice(1).join(':')||list[0].title)} · 另${list.length-2}项</summary><div class="panel-body"><div class="content-card-grid">${list.slice(2).map(card).join('')}</div></div></details>`:'')).join('')}</div>`;
 },
 actionItems(){
  return (this.data?.items||[]).filter(x=>!['model','source-failures'].includes(x.kind)&&!(x.reasons?.length&&x.reasons.every(r=>r.type==='configuration')));
 },
 retry(batch,{compact=false}={}){
  if(!batch)return '';
  const e=this.esc,labels={waiting:'等待',running:'检查中',succeeded:'成功',failed:'失败',partial:'部分失败',interrupted:'已中断',empty:'无需重试'};
  const row=x=>`<div class="retry-source"><b>${e(x.name)}</b><span>${e(labels[x.status]||x.status)}</span>${x.error?`<p>${e(x.error)}</p>`:''}${x.runId?`<a href="#/receipts/${encodeURIComponent(x.runId)}">查看本次回执</a>`:''}</div>`;
  const items=batch.items||[],successes=items.filter(x=>x.status==='succeeded'),failures=items.filter(x=>x.status==='failed');
  const finished=successes.length+failures.length,running=items.find(x=>x.status==='running');
  const summary=`<strong>本次重试：${e(labels[batch.status]||batch.status)}</strong>`;
  const links=failures.filter(x=>x.runId).slice(0,3).map(x=>`<a href="#/receipts/${encodeURIComponent(x.runId)}">查看本次回执 · ${e(x.name)}</a>`).join('');
  return `<div class="retry-progress ${compact?'retry-compact':''}" role="status" aria-live="polite">${summary}${compact?`<p class="hintline">已检查 ${finished}/${items.length} · 成功 ${successes.length} · 失败 ${failures.length}${running?' · 正在检查 '+e(running.name):''}</p><div class="retry-receipt-links">${links}</div>${successes.length?`<details class="retry-successes"><summary>成功明细（${successes.length}）</summary>${successes.map(row).join('')}</details>`:''}`:items.map(row).join('')}${batch.error?`<p>${e(batch.error)}</p>`:''}${batch.id?`<a href="#/receipts/${encodeURIComponent(batch.id)}">查看整批回执</a>`:''}</div>`;
 },
 historyItems(){
  const current=[...(this.data?.completed||[])],seen=new Set([...current,...this.actionItems()].map(x=>x.id));
  for(const [key,saved] of Object.entries(this.data?.attention?.actions||{})){
   if(seen.has(key)||!saved.acknowledged?.length||!Object.values(saved.steps||{}).some(step=>step.checked))continue;
   const split=key.indexOf(':'),kind=key.slice(0,split),id=key.slice(split+1);if(!['career','contest','case'].includes(kind))continue;
   const item=(kind==='career'?CAREER_DATA?.jobs:kind==='contest'?OPP_DATA?.notices:this.data?.legacyCandidates)?.find(x=>x.id===id);
   current.push({id:key,kind,itemId:id,title:item?.analysis?.title||item?.title||'已完成的核对事项',url:item?.url||item?.sourceUrl||null,scope:kind==='career'?'实习':kind==='contest'?'竞赛':'核对',historyOnly:true});seen.add(key);
  }
  return current;
 },
 async loadHistoryMetadata(){
  if(!Object.values(this.data?.attention?.actions||{}).some(x=>x.acknowledged?.length))return;
  const requests=[];
  if(!CAREER_DATA)requests.push(api('/api/career').then(value=>CAREER_DATA=value));
  if(!OPP_DATA)requests.push(api('/api/opportunities').then(value=>OPP_DATA=value));
  await Promise.all(requests);
 },
 taskCard(x,{history=false}={}){
  if(x.historyOnly)return `<article class="panel today-action"><div class="panel-body"><div class="hintline">${this.esc(x.scope)} · 已完成准备</div><h2>${this.esc(x.title)}</h2><button class="btn sm" data-today-action="advance" data-today-kind="${x.kind}" data-today-id="${this.esc(x.itemId)}">再次加入今日</button></div></article>`;
  const e=this.esc,steps=x.steps||[],recheck=x.reasons.some(r=>r.type==='recheck');
  const aiBrief=x.aiSummary?`<div class="today-ai-brief"><strong>${x.aiCustomized?'建议':'背景'}</strong><span>${e(x.aiSummary)}</span></div>`:'';
  const displayTitle=x.kind==='contest'?this.cleanTitle(x.title,x.title):x.title;
  const crisp=text=>{const s=String(text||'').replace(/\s+/g,' ').trim();const bit=s.split(/[。！？]/)[0]||s;return bit.length>42?bit.slice(0,42)+'…':bit;};
  const reasons=x.reasons.filter(r=>r.type!=='watch');
  const lead=reasons[0];
  const reasonText=r=>r.type==='recheck'?'请打开官网确认最新通知。':r.label;
  const leadLine=lead?`<p class="today-reason">${e(crisp(reasonText(lead)))}</p>`:'';
  const diffHtml=r=>r.diff?`<div class="watch-change-diff"><div><small>原状态</small><p>${e(r.diff.before)}</p></div><span aria-hidden="true">→</span><div><small>新变动</small><p>${e(r.diff.after)}</p></div></div><a class="linkbtn" href="#/receipts/${encodeURIComponent(r.diff.runId)}">查看变动回执</a>`:'';
  const stepsHtml=steps.length?`<div class="micro-steps">${steps.map(step=>`<label><input type="checkbox" data-micro-kind="${x.kind}" data-micro-id="${e(x.itemId)}" data-micro-step="${e(step.id)}" ${step.checked?'checked':''}><span>${e(step.text)}</span></label>`).join('')}</div>`:'';
  const extra=[
   x.watched?`<p class="watch-time-badge">${e(x.timeline?.label||'持续监控中')}</p>${x.watchStatus?.error?'<p class="hintline">上次读取未完成。</p>':''}<small>最近核对：${e(x.watchStatus?.lastCheckAt?new Date(x.watchStatus.lastCheckAt).toLocaleString('zh-CN'):'等待首次读取')}</small>`:'',
   lead?diffHtml(lead):'',
   reasons.slice(1).map(r=>`<p class="today-reason">${e(reasonText(r))}</p>${diffHtml(r)}`).join(''),
   x.deadline?`<p class="hintline">截止日期 ${e(x.deadline.date)}${x.deadline.time?' '+e(x.deadline.time):''}</p>`:'',
   aiBrief,
   stepsHtml
  ].filter(Boolean).join('');
  const extraLabel=x.reasons.some(r=>r.type==='change')?'查看变动':steps.length?`准备清单 · ${steps.length}`:'补充说明';
  const actions=`<div class="attention-actions">${!history&&steps.length?`<button class="btn primary" data-today-complete="${e(x.id)}">${x.watched?'已核对':'标记完成'}</button>`:''}${history&&steps.length?`<button class="btn sm" data-today-undo="${e(x.id)}">撤销完成</button>`:''}${this.url(x.url)?`<a class="btn" href="${this.url(x.url)}" target="_blank" rel="noopener">原文</a>`:''}<button class="btn ghost" data-today-kind="${x.kind}" data-today-id="${e(x.itemId)}" data-today-action="${x.watched?'unwatch':'unfollow'}">${x.watched?'不再盯':'不再关注'}</button>${x.watched?`<button class="btn" data-today-watch-check="${e(x.id)}">核对官网</button>`:''}</div>`;
  return `<article class="panel today-action ${x.reasons.some(r=>r.type==='change')?'watch-change-card':''}" data-today-entry="${e(x.id)}"><div class="panel-body"><div class="hintline">${e(x.scope)}${x.sourceName?' · '+e(x.sourceName):''}${x.deadline?' · '+e(x.deadline.days===0?'今天截止':x.deadline.days+'天后截止'):''}</div><h2>${e(displayTitle)}</h2>${leadLine}${actions}${extra?`<details class="today-more"><summary>${extraLabel}</summary>${extra}</details>`:''}</div></article>`;
 },
 render(){
  const d=this.data,tasks=this.actionItems(),history=this.historyItems();
  const nc=d?.noticeCustody||null,ncDoneCount=nc?.completed?.length||0,totalDone=history.length+ncDoneCount;
  const head=`<div class="page-head"><div><h1 class="page-title">今天要做</h1></div><button type="button" class="btn sm ghost" data-today-jump-archive>归档（${totalDone}）</button></div>`;
  if(!d)return head+'<p role="status">正在读取今天的行动与提醒…</p>';
  const changed=tasks.filter(x=>x.reasons.some(r=>r.type==='change')),actions=tasks.filter(x=>!changed.includes(x)),quiet=d.watching||[];
  const ncDueHtml=typeof NOTICE_CUSTODY_UI!=='undefined'?NOTICE_CUSTODY_UI.renderTodayDue(nc):'',ncHeldHtml=typeof NOTICE_CUSTODY_UI!=='undefined'?NOTICE_CUSTODY_UI.renderTodayHeld(nc):'',ncDoneHtml=typeof NOTICE_CUSTODY_UI!=='undefined'&&NOTICE_CUSTODY_UI.renderTodayCompleted?NOTICE_CUSTODY_UI.renderTodayCompleted(nc):'';
  const hasDueNotices=!!(nc?.due?.length),heldNoticeCount=nc?.custody?.length||0;
  const latestCheck=quiet.map(x=>x.watchStatus?.lastCheckAt).filter(Boolean).sort().pop();
  const latestCheckText=latestCheck?new Date(latestCheck).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
  const empty=(quiet.length||heldNoticeCount)
   ? `<div class="today-empty"><svg class="today-empty-art" viewBox="0 0 160 120" fill="none" aria-hidden="true"><rect x="43" y="18" width="76" height="88" rx="12" stroke="currentColor" stroke-width="3"/><path d="M63 18v-5h36v5M64 45h35M64 61h25M64 77h20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="115" cy="88" r="20" fill="var(--surface)" stroke="currentColor" stroke-width="3"/><path d="m106 88 6 6 12-13" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>今天很安心，暂无需你紧急处理的事</h2><p class="hintline">${quiet.length?`后台正在帮你盯着 ${quiet.length} 个机会${latestCheckText?`（最近核对 ${this.esc(latestCheckText)}）`:''}`:''}${quiet.length&&heldNoticeCount?'；':''}${heldNoticeCount?`另有 ${heldNoticeCount} 条托管通知已稳稳记下，未到提醒日今天不用你管`:''}，安心忙眼前的事就行。</p><div class="opp-actions" style="justify-content:center"><a class="btn today-empty-cta" href="#/opportunities">去机会中心看看 →</a><a class="btn ghost today-empty-cta" href="#/notices">去通知托管</a></div></div>`
   : `<div class="today-empty"><svg class="today-empty-art" viewBox="0 0 160 120" fill="none" aria-hidden="true"><rect x="43" y="18" width="76" height="88" rx="12" stroke="currentColor" stroke-width="3"/><path d="M63 18v-5h36v5M64 45h35M64 61h25M64 77h20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="115" cy="88" r="20" fill="var(--surface)" stroke="currentColor" stroke-width="3"/><path d="m106 88 6 6 12-13" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>还没有交给 SIFT 盯任何机会或通知</h2><p class="hintline">去机会中心挑 1～2 个感兴趣的实习/竞赛点「帮我盯着」，或到「通知托管」粘贴群通知，到点前安心不打扰，到点递到手边。</p><div class="opp-actions" style="justify-content:center"><a class="btn primary today-empty-cta" href="#/opportunities">去机会中心挑一个盯着 →</a><a class="btn today-empty-cta" href="#/notices">去托管一条群通知</a></div></div>`;
  const section=(title,items)=>items.length?`<section class="today-core-actions"><h2>${title} · ${items.length}</h2><div class="content-card-grid today-action-grid">${items.map(x=>this.taskCard(x)).join('')}</div></section>`:'';
  const watching=quiet.length?`<details class="panel quiet-watching"><summary>静默盯盘 · ${quiet.length}</summary><div class="panel-body">${quiet.map(x=>`<div class="quiet-watch-row"><div><b>${this.esc(x.title)}</b><small>${this.esc(x.timeline?.label||'持续监控中')}</small></div><div class="attention-actions"><button class="btn sm" data-today-action="advance" data-today-kind="${x.kind}" data-today-id="${this.esc(x.itemId)}">今日要做</button><button class="btn sm ghost" data-today-action="unwatch" data-today-kind="${x.kind}" data-today-id="${this.esc(x.itemId)}">不再盯</button></div></div>`).join('')}</div></details>`:'';
  const openArchive=!!this._revealArchive;
  const archivePanel=`<details id="today-history" class="panel today-history" data-ui-key="today-history" ${openArchive?'open':''}><summary>已完成归档（${totalDone}）${totalDone?'· 点击随时查看或恢复':'· 暂无已完成项'}</summary><div class="panel-body">${totalDone?`${ncDoneHtml}${history.length?`<div class="content-card-grid" ${ncDoneHtml?'style="margin-top:12px"':''}>${history.map(x=>this.taskCard(x,{history:true})).join('')}</div>`:''}`:'<p class="hintline" style="margin:0">在上方点「完成」或「标记完成」的事项都会收在这里，随时可以查看原文或一键恢复。</p>'}</div></details>`;
  return head+(tasks.length||hasDueNotices?ncDueHtml+section('官网变动提醒',changed)+section('需要你动手的',actions):empty)+watching+ncHeldHtml+archivePanel;
 }
};

// Persist at the existing API before reporting success; update only the affected surface.
document.addEventListener('click',event=>{
 const jump=event.target.closest?.('[data-today-jump-archive]');
 if(jump){
  const box=document.getElementById('today-history');
  if(box){box.open=true;TODAY_UI._revealArchive=true;box.scrollIntoView({behavior:'smooth',block:'start'});}
  return;
 }
 const jumpReduced=event.target.closest?.('[data-jump-reduced]');
 if(jumpReduced){
  const target=document.getElementById(jumpReduced.dataset.jumpReduced||'');
  if(target){target.open=true;target.scrollIntoView({behavior:'smooth',block:'center'});}
 }
});
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-today-action],[data-today-retry],[data-today-complete],[data-today-undo],[data-today-watch-check]');if(!button||button.disabled)return;
 const original=button.textContent,kind=button.dataset.todayKind,id=button.dataset.todayId,card=button.closest('article');
 button.disabled=true;TODAY_UI.inFlight++;
 try{
  if(button.hasAttribute('data-today-watch-check')){
   const key=button.dataset.todayWatchCheck,previous=TODAY_UI.data?.attention?.actions?.[key]?.watchState?.lastCheckAt;
   window.SIFT_WAIT?.start('正在实时拉取官网原文并比对变动','预计 5～15 秒','发现延期或新要求会立刻置顶展示。');
   try{
    await api('/api/today/watch/recheck',{method:'POST',body:JSON.stringify({key})});button.textContent='核对中…';
    for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));await TODAY_UI.load();if(TODAY_UI.data?.attention?.actions?.[key]?.watchState?.lastCheckAt!==previous)break;}
    TODAY_UI.renderCurrent();toast('官网核对已完成，状态已更新。');
   }finally{window.SIFT_WAIT?.stop();}
  }else if(button.hasAttribute('data-today-retry')){
   window.SIFT_WAIT?.start('正在逐个重试异常官网','预计 10～30 秒','完成后会自动更新正常与失败清单。');
   try{
    await api('/api/sources/retry-failed',{method:'POST',body:'{}'});await TODAY_UI.load();TODAY_UI.renderCurrent();
    const start=Date.now();while(Date.now()-start<180000){const r=await api('/api/sources/retry-failed/status');if(!r.batch||r.batch.status!=='running')break;await new Promise(r=>setTimeout(r,1200));await TODAY_UI.load();TODAY_UI.renderCurrent();}
    await TODAY_UI.load();TODAY_UI.renderCurrent();
   }finally{window.SIFT_WAIT?.stop();}
  }else if(button.hasAttribute('data-today-complete')){
   const entry=TODAY_UI.actionItems().find(x=>x.id===button.dataset.todayComplete);if(!entry)throw Error('该事项已更新，请重新查看。');
   button.textContent='保存中…';
   for(const step of entry.steps.filter(s=>!s.checked)){const response=await api(`/api/today/${entry.kind}/${encodeURIComponent(entry.itemId)}/steps/${step.id}`,{method:'POST',body:JSON.stringify({checked:true})});TODAY_UI.applyResponse(response);}
   await TODAY_UI.finishEntry(entry,card);
  }else if(button.hasAttribute('data-today-undo')){
   const entry=(TODAY_UI.data?.completed||[]).find(x=>x.id===button.dataset.todayUndo);if(!entry)throw Error('该事项已更新，请重新查看。');
   const undoStep=(entry.steps||[]).at(-1);if(!undoStep)throw Error('未找到可撤销的步骤');
   button.textContent='恢复中…';
   const response=await api(`/api/today/${entry.kind}/${encodeURIComponent(entry.itemId)}/steps/${undoStep.id}`,{method:'POST',body:JSON.stringify({checked:false})});
   TODAY_UI.applyResponse(response);TODAY_UI.renderCurrent();toast('已撤销完成，恢复到今天要做',{duration:2200});
  }else{
   const action=button.dataset.todayAction;button.textContent=action==='advance'?'加入中…':'保存中…';
   const response=await api(`/api/today/${kind}/${encodeURIComponent(id)}/action`,{method:'POST',body:JSON.stringify({action})});
   TODAY_UI.applyResponse(response,kind,id);TODAY_UI.updateControls(kind,id,response.state);
   if(action==='watch')toast('已收入上方「正在盯与已关注」并开启后台盯盘；想马上推进可点「今日要做」。',{label:'去今天要做查看 →',href:'#/workbench',duration:4000});
   else if(action==='advance')toast('已加入「今天要做」并同步到上方「正在盯与已关注」。',{label:'立即去看看 →',href:'#/workbench',duration:3200});
   else if(action==='ignore'){
    button.textContent=original;button.disabled=false;await TODAY_UI.collapse(card);
    toast('已移出推荐并自动递补，同类机会已降频（可在下方「已暂不考虑」随时捡回）。',{label:'撤销',duration:4200,onAction:async()=>{
     TODAY_UI.inFlight++;try{const r=await api(`/api/today/${kind}/${encodeURIComponent(id)}/action`,{method:'POST',body:JSON.stringify({action:'restore'})});TODAY_UI.applyResponse(r,kind,id);await TODAY_UI.refreshOpportunities();if(typeof render==='function')await render();else if(!TODAY_UI.restoreCard(card))location.reload();toast('已捡回该机会，并恢复正常推荐频率。',{duration:2400});}finally{TODAY_UI.inFlight--;}
    }});
   }else{if(action==='unfollow')await TODAY_UI.collapse(card);toast({unwatch:'已取消盯盘，并从上方列表移出；岗位和已有准备清单保留。',follow:'已关注，可在机会中心“已关注”查看。',unfollow:'已不再关注，同类推荐已减少；原记录保留。',restore:'已捡回列表，并恢复正常推荐频率。'}[action]||'已保存',{duration:2400});if(currentRoute().name==='workbench')TODAY_UI.renderCurrent();}
   if(currentRoute().name==='workbench'&&action==='advance')TODAY_UI.renderCurrent();
   if(currentRoute().name==='opportunities')void TODAY_UI.refreshOpportunities().then(()=>{TODAY_UI.syncFollowingSummary(kind);if(['restore','ignore'].includes(action)&&typeof render==='function')void render();}).catch(e=>console.warn('机会数据稍后重核：',e.message));
  }
 }catch(e){toast('操作未完成：'+e.message);button.textContent=original;button.disabled=false;}
 finally{TODAY_UI.inFlight--;if(['保存中…','加入中…','正在核对…','恢复中…'].includes(button.textContent)){button.textContent=original;button.disabled=false;}else if(!button.classList.contains('is-added')||['watch','unwatch'].includes(button.dataset.todayAction))button.disabled=false;}
});
let _microStepChain=Promise.resolve();
document.addEventListener('change',event=>{
 const box=event.target;if(!box.matches?.('[data-micro-step]'))return;
 const entry=[...TODAY_UI.actionItems(),...(TODAY_UI.data?.completed||[])].find(x=>x.itemId===box.dataset.microId&&x.kind===box.dataset.microKind);
 if(!entry)return;const checked=box.checked,card=box.closest('article'),kind=box.dataset.microKind,id=box.dataset.microId,step=box.dataset.microStep;
 box.disabled=true;TODAY_UI.inFlight++;
 _microStepChain=_microStepChain.then(async()=>{
  try{
   const response=await api(`/api/today/${kind}/${encodeURIComponent(id)}/steps/${step}`,{method:'POST',body:JSON.stringify({checked})});TODAY_UI.applyResponse(response);
   if(checked&&(TODAY_UI.data.completed?.some(x=>x.id===entry.id)||TODAY_UI.data.watching?.some(x=>x.id===entry.id&&x.steps?.length&&x.steps.every(s=>s.checked))))await TODAY_UI.finishEntry(entry,card);
   else if(!checked&&TODAY_UI.actionItems().some(x=>x.id===entry.id))TODAY_UI.renderCurrent();
  }catch(e){if(box.isConnected)box.checked=!checked;toast('步骤未保存：'+e.message);}finally{if(box.isConnected)box.disabled=false;TODAY_UI.inFlight--;}
 });
});

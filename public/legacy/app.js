/* SIFT 前端 · 无构建、无框架。

   设计意图：首页回答四个问题 —— 有没有重要问题 / 哪件最急 / Agent 是否真的在工作 / 我下一步做什么。 */



const $ = (s, r = document) => r.querySelector(s);

let S = null;

let timer = null;

let busy = new Set();

// 自动刷新连续失败次数。>=2 时状态条改说"数据可能是旧的"，

// 而不是让用户盯着过期数字做决定（原来这里被 catch{} 吞掉了）。

let pollFailures = 0;
let lastStateResponseAt = null;



// 站点识别状态放在模块级：loadState() 是 `S = await api(...)` 整体替换，

// 挂在 S 上的临时状态每 10 秒就会被自动刷新清掉（用户选到一半候选列表就没了）。

let SRC_QUERY = '';   // 输入框里的原话，重绘后回填

let RESOLVE = null;   // { query, kind, candidates, note, loading }

let CONTEST_CATALOG = null;

let CONTEST_ERROR = '';

let CONTEST_FILTER = { query:'', status:'all', page:0 };

let OPP_DATA=null, OPP_ERROR='', OPP_DRAFT=null;
let CAREER_DATA=null,CAREER_ERROR='',CAREER_DRAFT=null;
window.SIFT_WAIT=(()=>{
 let timer=null,activeTask=null;
 const escHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function ensureTicker(){
  if(timer)return;
  timer=setInterval(()=>{
   const nodes=document.querySelectorAll('[data-wait-since]');
   if(!nodes.length)return;
   const now=Date.now();
   for(const el of nodes){
    const since=Number(el.dataset.waitSince)||now;
    const sec=Math.max(0,Math.floor((now-since)/1000));
    el.textContent=`已用 ${sec} 秒`;
   }
  },1000);
 }
 function html(title,eta='预计 5～15 秒',since=Date.now(),detail=''){
  ensureTicker();
  const sec=Math.max(0,Math.floor((Date.now()-since)/1000));
  return `<div class="live-wait-bar" role="status" aria-live="polite"><div class="live-wait-top"><span class="live-wait-dot"></span><strong>${escHtml(title)}</strong><span class="live-wait-meta">${escHtml(eta)} · <span data-wait-since="${since}">已用 ${sec} 秒</span></span></div>${detail?`<p class="live-wait-detail">${escHtml(detail)}</p>`:''}<div class="live-wait-rail"><span></span></div></div>`;
 }
 function start(title,eta='预计 5～15 秒',detail=''){
  activeTask={title,eta,detail,since:Date.now()};
  let host=document.getElementById('global-live-wait');
  if(!host){
   const live=document.getElementById('live-status');
   host=document.createElement('div');host.id='global-live-wait';host.className='global-live-wait';
   if(live?.parentNode)live.parentNode.insertBefore(host,live.nextSibling);else document.body.prepend(host);
  }
  host.innerHTML=html(title,eta,activeTask.since,detail);
  host.hidden=false;
 }
 function stop(){
  activeTask=null;
  const host=document.getElementById('global-live-wait');
  if(host){host.innerHTML='';host.hidden=true;}
 }
 return {html,start,stop};
})();
let PLATFORM_DATA=null,PLATFORM_ERROR='';
let REVIEW_RESULT=null,REVIEW_FORM={before:'',after:'',material:'',background:'',sampleId:''},REVIEW_BUSY=false;
let CARD_FILTER='',CARDS_CACHE=null;
document.addEventListener('click',event=>{
 const openBtn=event.target?.closest?.('[data-open-panel]');
 if(!openBtn)return;
 const target=document.getElementById(openBtn.dataset.openPanel);
 if(target){
  if('open' in target)target.open=true;
  target.scrollIntoView({behavior:'smooth',block:'center'});
  target.querySelector('input')?.focus();
 }
});
document.addEventListener('click',async event=>{
 if(window.parent===window&&!/Electron|Floatboat/i.test(navigator.userAgent||''))return;
 const link=event.target?.closest?.('a[target="_blank"][href]');
 if(!link||!/^https?:\/\//i.test(link.getAttribute('href')||''))return;
 event.preventDefault();
 try{
  await api('/api/open-url',{method:'POST',body:JSON.stringify({url:link.href})});
  toast('已在浏览器中打开原文',{duration:2000});
 }catch{
  window.open(link.href,'_blank','noopener,noreferrer');
 }
});
document.addEventListener('change',async event=>{
 const sel=event.target?.closest?.('[data-platform-browser]');if(!sel)return;
 sel.disabled=true;
 try{
  PLATFORM_DATA=await api('/api/job-platforms/browser',{method:'POST',body:JSON.stringify({browser:sel.value})});
  const label=PLATFORM_DATA?.activeBrowser?.label||'系统默认浏览器';
  toast(`已切换登录浏览器：${label}`,{duration:3000});
  await render();
 }catch(error){
  toast('切换浏览器未完成：'+error.message,{duration:4000});
 }finally{sel.disabled=false;}
});
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-platform-act]');if(!button||button.disabled)return;
 const originalText=button.textContent;button.disabled=true;
 const id=encodeURIComponent(button.dataset.id),action=button.dataset.platformAct;
 if(action==='open')button.innerHTML='<span class="spin"></span> 正在打开…';
 try{
  if(action==='open'){
   const res=await api('/api/job-platforms/'+id+'/open',{method:'POST',body:JSON.stringify({readOnClose:true})});
   toast(res.note||'已打开专用窗口：登录完直接关闭弹窗即可后台自动扫描（无需最小化挂着）',{duration:6000});
  }
  else if(action==='confirm'||action==='current'){await api('/api/job-platforms/'+id+'/confirm',{method:'POST',body:JSON.stringify({confirm:true,autoRead:!!button.closest('.platform-entry')?.querySelector('.platform-auto')?.checked,currentOnly:action==='current'})});toast('已开始按你的画像自动扫描该平台岗位，实时进度会显示在卡片上（完成后精选 4 岗）',{duration:4000});}
  else if(action==='disable-auto'){await api('/api/job-platforms/'+id+'/disable-auto',{method:'POST',body:'{}'});toast('本平台自动检查已停用');}
  try{PLATFORM_DATA=await api('/api/job-platforms');}catch{}
  try{CAREER_DATA=await api('/api/career');}catch{}
  await render();renderChrome();
 }catch(error){
  toast('平台操作未完成：'+error.message,{duration:5000});
  button.textContent=originalText;button.disabled=false;
  try{PLATFORM_DATA=await api('/api/job-platforms');await render();}catch{}
 }
});
document.addEventListener('input',event=>{
 const key=event.target?.dataset?.careerField;if(!key)return;
 CAREER_DRAFT={...(CAREER_DRAFT||CAREER_DATA?.profile||{}),[key]:event.target.value};
});
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-career-act]');if(!button||button.disabled)return;
 const action=button.dataset.careerAct;button.disabled=true;
 try{
  if(action==='profile'){
   const profile={...(CAREER_DRAFT||CAREER_DATA?.profile||{})};
   for(const input of document.querySelectorAll('[data-career-field]'))profile[input.dataset.careerField]=input.value;
   profile.cities=String(profile.cities||'').split(/[,，、]/).map(s=>s.trim()).filter(Boolean);profile.directions=String(profile.directions||'').split(/[,，、]/).map(s=>s.trim()).filter(Boolean);
   profile.remotePreferred=!!$('#career-remote')?.checked;profile.paidPreferred=!!$('#career-paid')?.checked;profile.europeanPreferred=!!$('#career-european')?.checked;
   CAREER_DATA=await api('/api/career/profile',{method:'POST',body:JSON.stringify({profile,confirm:!!$('#career-confirm')?.checked,allowModel:!!CAREER_DATA?.model?.consent})});CAREER_DRAFT=null;toast('已按本人画像开始检查');
  }else if(action==='import-manual'){
   const titleEl=$('#manual-job-title'),urlEl=$('#manual-job-url'),bodyEl=$('#manual-job-body'),statusEl=$('#manual-job-status');
   const payload={title:titleEl?.value||'',url:urlEl?.value||'',body:bodyEl?.value||''};
   if(statusEl)statusEl.textContent='正在解析岗位并提炼核心能力…';
   const r=await api('/api/career/import',{method:'POST',body:JSON.stringify(payload)});
   if(titleEl)titleEl.value='';if(urlEl)urlEl.value='';if(bodyEl)bodyEl.value='';
   CAREER_DATA=await api('/api/career');
   toast(`已入池「${r.job.title}」（提取 ${r.skills.length} 项技能），已并入能力看板与匹配排序`,{duration:4500});
  }else if(action==='feed-next'){
   const res=await api('/api/career/feed/next',{method:'POST',body:'{}'});
   CAREER_DATA=res.data||await api('/api/career');
   toast(res.wrapped?'已轮完当前池内岗位，为你开启新一轮 4 岗精选':`已切到今日第 ${res.batchIndex} 批（3 精准 + 1 探索）`,{duration:3200});
  }else if(action==='taste-remove'){
   CAREER_DATA=await api('/api/career/taste/'+encodeURIComponent(button.dataset.key||''),{method:'DELETE'});
   toast('已移除该条推流偏好，下次换批立即生效',{duration:2400});
  }else if(action==='taste-reset'){
   CAREER_DATA=await api('/api/career/taste/reset',{method:'POST',body:'{}'});
   toast('已清空推流偏好记忆，恢复默认画像排序',{duration:2400});
  }else if(action==='review-profile'){SIFT_WAIT.start('正在按新身份重新核对前 3 个重点岗位','预计 10～25 秒','完成后页面会自动刷新结果');try{await api('/api/career/refresh',{method:'POST',body:JSON.stringify({reviewProfile:true})});toast('已开始按新身份核对前 3 条，结果会自动更新');}finally{setTimeout(()=>SIFT_WAIT.stop(),4000);}}
  else if(action==='analyze'){SIFT_WAIT.start('正在用 AI 深度解读这条岗位','预计 8～20 秒','解读完成后卡片会自动更新');try{await api('/api/career/'+encodeURIComponent(button.dataset.id)+'/analyze',{method:'POST',body:'{}'});toast('已开始解读这条岗位，稍候自动刷新');}finally{setTimeout(()=>SIFT_WAIT.stop(),3500);}}
  else if(action==='run'){SIFT_WAIT.start('正在重新拉取公开招聘岗位','预计 15～30 秒','抓到新岗位后本页会自动刷新');try{await api('/api/career/refresh',{method:'POST',body:'{}'});toast('已启动岗位检查，抓到后自动更新');}finally{setTimeout(()=>SIFT_WAIT.stop(),4500);}}
  else if(action==='pause'){CAREER_DATA=await api('/api/career/pause',{method:'POST',body:JSON.stringify({paused:!CAREER_DATA?.ownPaused})});toast(CAREER_DATA.ownPaused?'实习检查已暂停':'实习检查已恢复');if(!CAREER_DATA.paused)await api('/api/career/refresh',{method:'POST',body:'{}'});}
  else if(action==='enable-host-ai'){
   await api('/api/career/model',{method:'POST',body:JSON.stringify({useHost:true,allowProfile:true})});CAREER_DATA=null;OPP_DATA=null;toast('已开启 Floatboat 内置 AI（无需自备 Key），正在同步解读实习与竞赛');
  }else if(action==='model'){
   const input=$('#career-api-key');await api('/api/career/model',{method:'POST',body:JSON.stringify({apiKey:input?.value||'',confirmOwned:!!$('#career-own-key')?.checked,allowProfile:!!$('#career-own-key')?.checked})});if(input)input.value='';CAREER_DATA=null;OPP_DATA=null;toast('本人额度已保存，实习与竞赛 AI 核对已同步开启');
  }else if(['followed','ignored','submitted','none'].includes(action)){CAREER_DATA=await api('/api/career/'+encodeURIComponent(button.dataset.id)+'/action',{method:'POST',body:JSON.stringify({status:action})});toast(action==='followed'?'已关注，保留在机会中心；今天推进或关键提醒才进入今天要做':action==='none'?'已取消关注':action==='submitted'?'已记录你的投递标记，尚无企业回执':'处理状态已保存');}
  else if(action==='feedback'){const detail=button.closest('.career-feedback')?.querySelector('textarea')?.value||'';await api('/api/career/'+encodeURIComponent(button.dataset.id)+'/feedback',{method:'POST',body:JSON.stringify({detail})});toast('已记录，待核实；不会当作已经改进的证明');}
  await render();
 }catch(error){toast(error.message);button.disabled=false;}
});
let WEBSITE_CHECK_REQUESTED=false;
function websiteStatus(){return S?.status?{...S.status,scheduler:{...S.status.scheduler,requested:WEBSITE_CHECK_REQUESTED}}:null;}
function websiteProgress(){return typeof OPPORTUNITY_UI!=='undefined'?OPPORTUNITY_UI.siteProgress(websiteStatus()):'';}

const LOCAL_BROWSER={type:'documents',drive:'',category:'',dir:'',q:'',selected:null,page:0};

let LOCAL_LIBRARY=null,LOCAL_LIBRARY_ERROR='',LOCAL_SEARCH_REQUEST=0;
async function searchLocalLibrary(){
 const query=LOCAL_BROWSER.q,token=++LOCAL_SEARCH_REQUEST;
 try{const value=await api('/api/library?limit=10000&q='+encodeURIComponent(query)+'&category='+encodeURIComponent(LOCAL_BROWSER.category));if(token!==LOCAL_SEARCH_REQUEST||query!==LOCAL_BROWSER.q||currentRoute().name!=='local')return;
  LOCAL_LIBRARY=value;LOCAL_LIBRARY_ERROR='';const focus=document.activeElement?.id==='ws-q',caret=document.getElementById('ws-q')?.selectionStart;
  $('#view').innerHTML=viewLocalWorkspace();if(focus){const field=document.getElementById('ws-q');field?.focus();if(caret!=null)field?.setSelectionRange?.(caret,caret);}
 }catch(e){if(token!==LOCAL_SEARCH_REQUEST||query!==LOCAL_BROWSER.q)return;LOCAL_LIBRARY_ERROR=e.message;if(currentRoute().name==='local')$('#view').innerHTML=viewLocalWorkspace();}
}
let localSearchTimer;
document.addEventListener('input',event=>{if(event.target.id!=='ws-q'||LOCAL_BROWSER.type!=='documents')return;LOCAL_BROWSER.q=event.target.value;LOCAL_BROWSER.page=0;clearTimeout(localSearchTimer);localSearchTimer=setTimeout(searchLocalLibrary,250);});
document.addEventListener('click',async event=>{const button=event.target.closest?.('[data-local-interest]');if(!button)return;button.disabled=true;
 try{const result=await api('/api/local-context/interest',{method:'POST',body:JSON.stringify({tag:button.dataset.localInterest,confirm:true})});toast(result.message);button.textContent='已采纳';}catch(e){button.disabled=false;toast('未采纳：'+e.message);}
});
let LOCAL_MEDIA=null,LOCAL_MEDIA_ERROR='',LOCAL_MEDIA_LOADING=false,LOCAL_MEDIA_REQUEST=0;
async function loadLocalMedia(){
 const token=++LOCAL_MEDIA_REQUEST,f={...LOCAL_BROWSER};
 if(f.type==='documents')return;
 LOCAL_MEDIA_LOADING=true;LOCAL_MEDIA_ERROR='';
 try{const data=await api('/api/local-assets?'+new URLSearchParams({type:f.type,q:f.q,drive:f.drive,offset:String(f.page*60),limit:'60'}));if(token===LOCAL_MEDIA_REQUEST)LOCAL_MEDIA=data;}catch(e){if(token===LOCAL_MEDIA_REQUEST){LOCAL_MEDIA=null;LOCAL_MEDIA_ERROR=e.message;}}
 finally{if(token===LOCAL_MEDIA_REQUEST){LOCAL_MEDIA_LOADING=false;if(currentRoute().name==='local')$('#view').innerHTML=viewLocalWorkspace();}}
}

const OPP_FOLDS=(()=>{try{const saved=JSON.parse(sessionStorage.getItem('sift.opportunity.folds')||'{}');return Object.fromEntries(['qualification','pending','archive','background'].filter(k=>typeof saved?.[k]==='boolean').map(k=>[k,saved[k]]));}catch{return {};}})();

document.addEventListener('toggle',event=>{

 const details=event.target,key=details?.dataset?.oppFold;

 if(!details?.isConnected||!(['qualification','pending','archive','background'].includes(key)||key?.startsWith('advice-')))return;

 OPP_FOLDS[key]=details.open;

 try{sessionStorage.setItem('sift.opportunity.folds',JSON.stringify(OPP_FOLDS));}catch{}

},true);



document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-act="opp-show-results"]');
 if(!button)return;
 event.stopImmediatePropagation();
 const recommended=document.querySelector('.section .opp-card');
 if(recommended){recommended.querySelector('.opp-advice').open=true;recommended.scrollIntoView({behavior:'smooth',block:'start'});return;}
 const details=document.querySelector('.opp-fold-qualification')||document.querySelector('.opp-fold-archive');
 if(details){details.open=true;details.scrollIntoView({behavior:'smooth',block:'start'});}
 else document.querySelector('.opp-card')?.scrollIntoView({behavior:'smooth',block:'start'});
});

function viewOpportunities(arg=null) {

  if(arg==='legacy') return viewLegacyOpportunities();
  if(!arg)return CAREER_UI.render(CAREER_DATA,{error:CAREER_ERROR,draft:CAREER_DRAFT,platforms:PLATFORM_DATA,platformError:PLATFORM_ERROR});

  const tab=arg==='all'?'all':'recommended';

  if(tab==='all'&&CONTEST_ERROR)return `<div class="page-head"><h1 class="page-title">机会中心</h1></div><div class="panel"><div class="panel-body">赛事目录暂未读到，不能据此判断目录为空。<button class="btn" data-act="contest-retry">重新读取</button></div></div>`;

  return OPPORTUNITY_UI.render({data:OPP_DATA,catalog:CONTEST_CATALOG,sources:S?.status?.sources||[],tab,filter:CONTEST_FILTER,draft:OPP_DRAFT,error:OPP_ERROR,folds:OPP_FOLDS,siteStatus:websiteStatus()});

}



function viewContests() {

  if(CONTEST_ERROR) return `<div class="page-head"><h1 class="page-title">学校赛事目录</h1></div><div class="panel"><div class="panel-body">赛事目录读取失败，暂时无法判断接入数量。<button class="btn" data-act="contest-retry">重新读取</button></div></div>`;

  return viewOpportunities('all');

}



// 离场小结的起点：本次加载时读上一次的访问时间，然后立刻写入当前时间。

// 只在加载时做一次 —— 否则每 10 秒的自动刷新会把"你离开了多久"重置掉。

const AWAY_SINCE = (() => {

  try {

    const v = Number(localStorage.getItem('sift.lastVisit') || 0);

    localStorage.setItem('sift.lastVisit', String(Date.now()));

    return v || null;

  } catch {

    return null;

  }

})();



/* ---------------- 基础 ---------------- */



const esc = (s) =>

  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);



function rel(iso) {

  if (!iso) return '从未';

  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);

  if (isNaN(d)) return '—';

  if (d < 0) return '刚刚';

  if (d < 60) return `${d} 秒前`;

  if (d < 3600) return `${Math.floor(d / 60)} 分钟前`;

  if (d < 86400) return `${Math.floor(d / 3600)} 小时前`;

  return `${Math.floor(d / 86400)} 天前`;

}

const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString('zh-CN', { hour12: false }) : '—');

const dtime = (iso) => (iso ? new Date(iso).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-') : '—');

const dur = (ms) => (ms == null ? '—' : ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} 秒` : `${Math.round(ms / 60000)} 分钟`);



/** 长路径默认缩短，完整路径放 title 里，旁边还有一个复制按钮 —— 缩短是为了读得下去，不是藏起来 */

function shortPath(p, keep = 46) {

  const s = String(p || '');

  return s.length > keep ? `…${s.slice(-keep)}` : s || '—';

}



function toast(msg,options={}) {
 const t=$('#toast');clearTimeout(t._h);t.replaceChildren(document.createTextNode(String(msg)));
 const duration=options.duration??2600;
 const hide=()=>{t.classList.remove('show');t._actionPendingUntil=0;};
 const schedule=()=>{clearTimeout(t._h);t._h=setTimeout(hide,duration);};
 if(options.label){
  const button=document.createElement(options.href?'a':'button');button.textContent=options.label;button.className='toast-action';
  if(options.href)button.href=options.href;else button.type='button';
  button.addEventListener('click',async()=>{clearTimeout(t._h);hide();if(options.onAction)try{await options.onAction();}catch(e){toast('操作未完成：'+e.message);}}, {once:true});
  t.append(button);t._actionPendingUntil=Date.now()+duration+250;
  t.onpointerenter=t.onfocusin=()=>{clearTimeout(t._h);t._actionPendingUntil=Date.now()+60000;};
  t.onpointerleave=t.onfocusout=()=>{t._actionPendingUntil=Date.now()+duration+250;schedule();};
 }else{t._actionPendingUntil=0;t.onpointerenter=t.onpointerleave=t.onfocusin=t.onfocusout=null;}
 t.classList.add('show');schedule();return {close:hide};
}


/**

 * 首检结果 → 人话。

 * 接口返回 200 只代表"请求成功"，不代表"这个地址能读"。

 * 之前添加来源时不看这个结果，404 也会弹"基线已建立"（体验报告 P0-1）。

 */

function checkOutcome(r) {

  const raw = (r.error && r.error.message) || '';

  // fetch 层的原始错误（TypeError: fetch failed）对用户没有意义，翻译成人话

  const why = raw

    ? /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|timeout|aborted|socket/i.test(raw)

      ? '（连不上这个地址，可能写错了，也可能需要校园网或登录）'

      : `：${String(raw).slice(0, 80)}`

    : '';

  switch (r.status) {

    case 'baseline':

    case 'rebaseline':

      return '已建立基线，下次有变化会通知你';

    case 'unchanged':

      return '检查完成：内容无变化';

    case 'changed':

      return `发现 ${(r.findings || []).length} 条变化，已放到「今天要做」`;

    case 'change_not_substantive':

      return '检测到变化，但判断为不影响你（理由在执行回执里）';

    case 'fetch_failed':

      return `这个地址打不开${why}。确认它对外可访问吗？`;

    case 'parse_incomplete':

      return '能打开，但没读到正文（可能纯前端渲染，或需要登录）';

    case 'unsupported_type':

      return '这个地址不是网页（PDF/图片暂时盯不了）';

    default:

      return `检查结果：${r.status || '未知'}`;

  }

}



async function api(path, opts = {}) {

  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });

  const txt = await res.text();

  let data;

  try {

    data = JSON.parse(txt);

  } catch {

    throw new Error(txt.slice(0, 120) || `HTTP ${res.status}`);

  }

  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

  return data;

}



/**

 * 拉一次状态。

 *

 * slim=true 时不取 localFiles 与 audit —— 这两块只有"本地资料"和"权限"两页要用，

 * 却占了整包一半以上（测评 3.10：288KB × 每 10 秒 = 开一天 2.5GB）。

 * 那两页各自有接口（/api/local-files、/api/audit），切过去时按需取。

 *

 * 另外：整包替换 S 会顺手清掉前端自己的临时数据（分页、搜索结果、识别结果），

 * 所以以 _ 开头的字段要原样搬过去 —— 否则每 10 秒清一次，用户看到的东西会闪没。

 */

async function loadState({ slim = false } = {}) {

  const next = await api(slim ? '/api/state?slim=1' : '/api/state');
  lastStateResponseAt = new Date().toISOString();

  if (S) {

    for (const k of Object.keys(S)) {

      if (!k.startsWith('_')) continue;

      if (next[k] === undefined) next[k] = S[k];

    }

  }

  S = next;

  renderChrome();

}



/* ---------------- 顶部与侧栏状态 ---------------- */



function renderChrome() {

  const st = S.status;

  const sched = st.scheduler;

  const paused = sched.paused;

  // 授权前心跳是 0（调度器有意不发请求）。这里不能显示"第 0 次心跳"——

  // 那会让用户以为程序坏了，实际上是它在等你点同意。

  const waiting = S.setupCompleted === false;

  const bad = st.sources.filter((s) => ['error', 'stale', 'never'].includes(s.health));

  const dotCls = waiting ? 'idle' : paused ? 'idle' : bad.length ? 'warn' : 'ok';

  const {stale,offline,responseAt}=RUNTIME_STATUS.connection(sched,{failures:pollFailures,receivedAt:lastStateResponseAt});
  const enabledSites = st.sources.filter(s=>s.enabled!==false);
  const siteProblems = enabledSites.filter(s=>['error','stale','never'].includes(s.health));

  $('#mini-status').innerHTML = `<span class="dot ${stale || offline ? 'warn' : dotCls}"></span>${

    waiting ? '等待你确认授权' : paused ? '检查已暂停' : stale ? '连不上后台' : offline ? '后台响应已中断' : `运行中 · ${rel(responseAt)}响应`

  }`;

  $('#mini-meta').textContent = waiting

    ? '授权前不会读取文件，也不会访问任何网址'

    : stale

      ? `自动刷新连续失败 ${pollFailures} 次，页面上的数字可能是旧的`

      : offline

      ? '后台未运行（以下为磁盘上的历史状态）'

      : SYSTEM_UI.summary();
  $('#mini-status').title=`进程 ${sched.pid??'未知'} · 累计 ${sched.tickCount||0} 轮检查 · 最近接口响应 ${responseAt||'尚未收到'} · 最近检查开始 ${sched.lastTickAt||'尚未开始'}`;

  // 徽标跟"今天有几件事"用同一个口径，否则侧栏 6 与标题 3 并存，用户会以为坏了（P2-13）

  // Only user actions and meaningful reminders count; operations stay in the system page.

  const nc=TODAY_UI.data?.noticeCustody||NOTICE_CUSTODY_UI.data||null;
  const openCount=TODAY_UI.actionItems().length+(nc?.due?.length||0);
  $('#nav-open').textContent = String(openCount);
  $('#nav-open').classList.toggle('is-zero',openCount===0);

  const noticesEl = $('#nav-notices');
  if (noticesEl) {
    const badgeNum = (nc?.counts?.due||0) + (nc?.counts?.pending||0) || (nc?.counts?.custody||0);
    noticesEl.textContent = badgeNum ? String(badgeNum) : '';
    noticesEl.classList.toggle('is-zero', badgeNum === 0);
  }
  if (typeof NOTICE_CUSTODY_UI !== 'undefined' && nc) NOTICE_CUSTODY_UI.renderInAppBanner(nc);

  // 机会中心提到一级之后也要有数字，否则它仍然是个"看不见的入口"

  const oppEl = $('#nav-opp');

  if (oppEl) {

    const n=RESULT_UI.liveCases(S.cases?.cases||[],st.sources||[]).filter(c=>OPPORTUNITY_ORGANIZER.kind(c,S.findings||[])&&OPPORTUNITY_ORGANIZER.visible('case',c)).length;

    oppEl.textContent = n ? n : '';

  }

}



/* ---------------- 复用组件 ---------------- */



const sevLabel = { high: '高风险', medium: '需确认', low: '一般变化' };

const catLabel = { risk: '风险', change: '变化', opportunity: '机会' };



function statusBadge(f) {

  const map = {

    new: ['brand', '新发现'],

    confirm_pending: ['medium', '待确认'],

    verified: ['neutral', '已核实'],

    handled: ['opp', '已处理'],

    ignored: ['neutral', '暂不处理'],

  };

  const [cls, txt] = map[f.status] || ['neutral', f.status];

  return `<span class="badge ${cls}">${txt}</span>`;

}



function findingCard(f, opts = {}) {

  const cls = f.category === 'opportunity' ? 'opp' : f.severity;

  const conflictCount = (f.conflicts || []).length + (f.gaps || []).length;

  const strip =

    conflictCount && f.status !== 'handled'

      ? `<div class="conflict-strip"><span class="cl">与本地材料冲突</span><span>${

          esc((f.conflicts || [])[0]?.note || (f.gaps || [])[0]?.note || '')

        }${conflictCount > 1 ? ` 等 ${conflictCount} 处` : ''}</span></div>`

      : '';

  return `<article class="card ${cls} clickable" data-nav="#/finding/${f.id}">

    <div class="card-inner">

      <div class="card-top">

        <span class="badge ${f.category === 'opportunity' ? 'opp' : f.severity}">${

          f.category === 'opportunity' ? '机会' : sevLabel[f.severity] || f.severity

        }</span>

        ${statusBadge(f)}

        ${f.aiDegraded ? '<span class="badge neutral" title="本轮未使用语义模型或模型降级">规则判定</span>' : ''}

        <span class="card-meta" style="margin-left:auto">

          <span>${esc(f.sourceName)}</span><span class="sep">·</span><span>${rel(f.detectedAt)}</span>

        </span>

      </div>

      <h3 class="card-title">${esc(f.title)}</h3>

      <div class="card-meta">

        <span>${f.notifyLevel === 'immediate' ? '立即提醒' : f.notifyLevel === 'pending' ? '待确认' : '进入摘要'}</span>

        <span class="sep">·</span><span>置信度 ${Math.round((f.confidence || 0) * 100)}%</span>

        <span class="sep">·</span><span>${esc(f.aiProvider || '')}</span>

        ${f.localRefs?.length ? `<span class="sep">·</span><span>关联 ${f.localRefs.length} 份本地资料</span>` : ''}

      </div>

      ${f.changeSummary ? `<p class="card-body">${esc(f.changeSummary)}</p>` : ''}

      ${strip}

      <div class="card-actions">

        <button class="btn sm" data-nav="#/finding/${f.id}">查看证据与操作指南</button>

        ${

          f.category === 'opportunity' && f.status !== 'handled'

            ? `<button class="btn sm primary" data-act="accept-opp" data-id="${f.id}">加入监控</button>

               <button class="btn sm" data-act="status" data-id="${f.id}" data-status="ignored">忽略</button>`

            : ''

        }

        ${f.status === 'confirm_pending' && f.category !== 'opportunity' ? `<button class="btn sm" data-act="status" data-id="${f.id}" data-status="verified">标记已核实</button>` : ''}

        ${f.status === 'handled' && f.createdSourceId ? '<span class="badge opp">已加入监控</span>' : ''}

        <span class="arrow">›</span>

      </div>

    </div>

  </article>`;

}



/** 把毫秒说成人话 */

function fmtGap(ms) {

  if (!ms || ms < 0) return '—';

  const m = Math.floor(ms / 60000);

  if (m < 1) return '不到 1 分钟';

  if (m < 60) return `${m} 分钟`;

  const h = Math.floor(m / 60);

  if (h < 24) return `${h} 小时 ${m % 60} 分`;

  return `${Math.floor(h / 24)} 天 ${h % 24} 小时`;

}



/**

 * 离场小结：「你不在的这段时间发生了什么」。

 * 这是"不在场"这个命题在界面上唯一一句自证，数据全在 receipts / findings 里，成本极低。

 */

function awaySummary() {

  if (!AWAY_SINCE) return '';

  const since = AWAY_SINCE;

  const gapMs = Date.now() - since;

  if (gapMs < 5 * 60000) return ''; // 刚离开几分钟，没必要打扰



  const runs = (S.receipts || []).filter((r) => Date.parse(r.startedAt) >= since);

  const checks = runs.filter((r) => r.status !== 'batch').length;

  const failed = runs.filter((r) => ['fetch_failed', 'parse_incomplete', 'unsupported_type'].includes(r.status)).length;

  const newFindings = (S.findings || []).filter((f) => Date.parse(f.detectedAt) >= since && !f.userOverride).length;

  const notified = (S.findings || []).filter((f) => f.notifiedAt && Date.parse(f.notifiedAt) >= since).length;

  const batches = runs.filter((r) => r.status === 'batch').length;

  const rounds = batches || Math.max(1, Math.ceil(checks / Math.max(1, S.status.counts.enabledSources || 1)));



  return `<div class="away">

    <div class="away-k">你不在的这段时间</div>

    <div class="away-v">

      <b>${fmtGap(gapMs)}</b>里，它检查了 <b>${checks}</b> 次（约 ${rounds} 轮）

      ${failed ? `，<span style="color:var(--high)">${failed} 次检查失败</span>` : '，没有检查失败'}

      ，新增 <b>${newFindings}</b> 条发现${notified ? `，推送了 <b>${notified}</b> 条桌面通知` : ''}。

    </div>

    <a class="away-link" href="#/receipts">查看这期间的完整回执 →</a>

  </div>`;

}



function emptyBox(title, desc, compact = false) {

  if (compact) return `<div class="empty compact"><strong>${esc(title)}</strong><span>${esc(desc)}</span></div>`;

  return `<div class="empty"><strong>${esc(title)}</strong>${esc(desc)}</div>`;

}



/* ---------------- 工作台 ---------------- */



/* ---------------- 提示条：可收起、有事说事、给出下一步 ----------------

 * 上一版的"运行异常"是一条红色长句，把十几个来源名和同一句原因糊在一起：

 * 不能关、不用说怎么解决、也看不出哪些是真失败哪些只是这段时间没检查。

 * 这里改成：按原因分组的短卡，长名单折叠，右侧一个 ×（情况变化后会再出现），

 * 下面永远有一条"去哪儿处理"。收起的记录只存在本地 localStorage，脏不了库。

 */

const NOTICE_KEY = 'sift.notice.dismissed';



function noticeMap() {

  try {

    return JSON.parse(localStorage.getItem(NOTICE_KEY) || '{}') || {};

  } catch {

    return {};

  }

}



/** 签名一变（新失败、恢复了、换了原因），收起的提示自动重新出现 */

function noticeHidden(key, sig) {

  return noticeMap()[key] === sig;

}



function noticeDismiss(key, sig) {

  const m = noticeMap();

  m[key] = sig;

  try {

    localStorage.setItem(NOTICE_KEY, JSON.stringify(m));

  } catch {}

}



/**

 * 一张提示卡。body 允许传已转义的 HTML 片段。

 * @param {{key:string,sig:string,tone:'high'|'mid'|'neutral',tag:string,lead:string,body?:string,actions?:string,more?:string}} o

 */

function noticeCard(o) {

  if (noticeHidden(o.key, o.sig)) return '';

  return `<section class="notice ${o.tone}">

    <div class="notice-bar">

      <span class="notice-tag">${esc(o.tag)}</span>

      <span class="notice-lead">${o.lead}</span>

      <button class="notice-x" data-act="notice-close" data-notice="${esc(o.key)}" data-sig="${esc(o.sig)}"

        title="先收起；情况有变化会自动再出现">×</button>

    </div>

    ${o.body || ''}

    ${o.actions ? `<div class="notice-act">${o.actions}</div>` : ''}

    ${o.more || ''}

  </section>`;

}



/** 失败原因 → 人话 + 该怎么办。同一句话只说一次，别在名单里重复 N 遍 */

const HEALTH_TEXT = {

  error: { group: '连续失败', hint: '多半是地址失效或站点改版：去关注网站点「立即检查」看具体报错，必要时换个地址' },

  stale: { group: '超过两个周期没成功', hint: '可能只是这段时间关机、断网或站点慢：点一次检查就能确认现在通不通' },

  never: { group: '还没成功读到过内容', hint: '这个源从建好起就没读到过：地址或栏目可能不对' },

};



/** 把一组成员压成"甲、乙 等 12 个"，别把十几个名字铺满一屏 */

function nameList(items, keep = 2) {

  const names = items.map((s) => esc(s.name || '未命名来源'));

  if (names.length <= keep) return names.join('、');

  return `${names.slice(0, keep).join('、')} 等 ${names.length} 个`;

}



/** 来源检查没跑通：按原因分组 + 折叠全名单 + 处理入口 */

function sourceProblemNotice(problems) {

  // 故障演示源是故意制造的，混进来只会让真正的失败被淹掉

  const real = problems.filter((p) => p.mode !== 'test');

  const fake = problems.filter((p) => p.mode === 'test');

  const groups = ['error', 'stale', 'never']

    .map((k) => ({ key: k, items: real.filter((p) => p.health === k) }))

    .filter((g) => g.items.length);



  if (!real.length && !fake.length) return '';



  const sig = [...problems.map((p) => `${p.id || p.name}:${p.health}`), `test:${fake.length}`].sort().join('|');

  const total = real.length;

  const hasError = real.some((p) => p.health === 'error');

  const tone = hasError ? 'high' : 'mid';

  const tag = hasError ? '检查失败' : '暂时没检查到';



  const lead = total

    ? `<b>${total} 个来源</b>这一轮没能正常读到内容 —— 它们现在是什么状态未知，不等于已经查过、也不等于没变化。`

    : '只有故障演示源处于失败状态（故意制造，用来验证报警链路），真实来源不受影响。';



  const body = groups.length

    ? `<div class="notice-groups">${groups

        .map(

          (g) =>

            `<div class="notice-g"><b>${HEALTH_TEXT[g.key].group} · ${g.items.length}</b>

              <span>${nameList(g.items)}</span>

              <em>${esc(HEALTH_TEXT[g.key].hint)}</em></div>`

        )

        .join('')}</div>`

    : '';



  const actions = [

    total ? '<button class="btn sm" data-act="tick">现在重跑一轮检查</button>' : '',

    '<a class="btn sm ghost" href="#/sources">去关注网站逐条看 →</a>',

  ]

    .filter(Boolean)

    .join('');



  const rows = real.length

    ? `<div class="notice-rows">${real

        .map(

          (p) =>

            `<div class="notice-row">

              <span class="nr-name">${esc(p.name || '未命名来源')}</span>

              <span class="chip">${esc(HEALTH_TEXT[p.health]?.group || '检查失败')}</span>

              ${p.lastError ? `<span class="nr-err mono">${esc(String(p.lastError).slice(0, 60))}</span>` : ''}

              <button class="btn sm ghost" data-act="check" data-id="${esc(p.id)}">立即检查</button>

            </div>`

        )

        .join('')}</div>`

    : '';

  const fakeNote = fake.length

    ? `<div class="notice-foot">另有 ${fake.length} 个故障演示源处于失败状态，是故意制造的，可忽略。</div>`

    : '';



  // 首屏只留一行：折叠起来，不占版面；要处理的时候展开就是完整清单

  const more = `<details class="notice-more"><summary>展开：哪几个、怎么办（${real.length}）</summary>

      ${body}${rows}${fakeNote}

      <div class="notice-act">${actions}</div>

    </details>`;



  return noticeCard({ key: 'sources', sig, tone, tag, lead, more });

}



/** 工作台与事项页共用的告警条：两边必须说同一套话，否则一处改了一处没改 */

function workbenchAlerts(st, problems, hasBaselineProblem, { skipNext = false } = {}) {

  // 首屏只留"要你做决定的"；中断/归档/通知通道这类状态收进「运行情况」

  const alerts = [];

  const add = (html, quiet = false) => alerts.push({ html, quiet });

  const scanning = !!(S.scan && S.scan.running);



  // 首次体验：把"授权 / 画像 / 资料 / 基线"四条合成一条，按依赖顺序只显示当前该做的那一件。

  // 一次堆五条，用户读到的不是"它开始工作了"，而是"我做错了五件事"（体验报告 P1-6）。

  const nextSteps = [

    S.setupCompleted === false && {

      tone: 'brand',

      text: '确认授权（约 30 秒）。确认之后它才开始读你的文件，之前什么都不会读。',

      href: '#/setup',

      link: '去确认 →',

    },

    S.profileEmpty && {

      tone: 'mid',

      text: '告诉我你在盯什么（学校、专业、关注的事）。留着不填也能用，但"这跟你有什么关系"会说不清。',

      href: '#/profile',

      link: '填写个人资料 →',

    },

    localDocs().count === 0 && !scanning && {

      tone: 'mid',

      text: '还没有读到任何资料，所以"你的材料和通知是否冲突"这一层等于没开。',

      href: '#/local',

      link: '去读一份资料 →',

    },

    hasBaselineProblem && {

      tone: 'mid',

      text: `${hasBaselineProblem} 个关注网站还没跑过第一次检查。在跑之前，「没有发现」不代表「没有变化」。`,

      href: '#/sources',

      link: '看关注网站 →',

    },

  ].filter(Boolean);



  if (nextSteps.length && !skipNext) {

    const s = nextSteps[0];

    add(`<div class="conflict-strip tone-${s.tone}">

        <span class="cl">下一步</span>

        <span>${esc(s.text)}　<a href="${s.href}">${esc(s.link)}</a></span>

      </div>`);

  }



  // 正在索引：让用户知道"它现在在干活"，而不是盯着一个空列表

  if (scanning) {

    const j = S.scan.job || {};

    add(`<div class="conflict-strip tone-brand">

        <span class="cl">正在索引</span>

        <span>${

          j.phase === 'walk'

            ? `正在登记这台电脑上的文件：已发现 <b>${fmtNum(j.discovered || 0)}</b> 个（只记文件名，不读正文）`

            : `正在读重点目录里的正文：<b>${fmtNum(j.pendingDone || 0)} / ${fmtNum(j.pendingTotal || 0)}</b>`

        }。索引跑完前，关联判断会偏保守。<a href="#/local">看进度 →</a></span>

      </div>`);

  }



  // R-50：发现超过显示上限时不能静默丢历史

  if (S.archive && S.archive.findingsDropped > 0) {

    add(

      noticeCard({

        key: 'archive',

        sig: `dropped:${S.archive.findingsDropped}:${S.archive.lastAt || ''}`,

        tone: 'neutral',

        tag: '已归档',

        lead: `共 ${fmtNum(S.archive.findingsDropped)} 条较早的发现超出显示上限（最多保留 500 条），已归档不再展示。

          最近的仍在列表里，历史文件仍在 <span class="mono">data/receipts/</span>。`,

      }),

      true

    );

  }



  // 通知通道不可用：绝不能假装推送了

  if (st.notify && st.notify.available === false) {

    add(

      noticeCard({

        key: 'notify',

        sig: `notify:${st.notify.reason || st.notify.label || 'unavailable'}`,

        tone: 'high',

        tag: '提醒通道不可用',

        lead: `这台机器上没有找到可用的桌面通知通道（${esc(st.notify.reason || st.notify.label || '')}）。

          发现仍然会生成，但<b>只在本页显示</b>，你不在电脑前收不到。`,

        actions: '<a class="btn sm ghost" href="#/sources">看提醒通道设置 →</a>',

      }),

      true

    );

  }



  // 上次运行中断

  if (st.lastGap && st.lastGap.ms > 60000) {

    add(

      noticeCard({

        key: 'gap',

        sig: `gap:${st.lastGap.from}:${st.lastGap.to}`,

        tone: 'mid',

        tag: '上次运行中断',

        lead: `${fmtGap(st.lastGap.ms)}（${clock(st.lastGap.from)} → ${clock(st.lastGap.to)}）。可能是关机、休眠或进程被结束。

          <b>中断期间的状态未知，不等于没有变化</b>；已按补检重新检查过一轮。`,

        actions: '<button class="btn sm ghost" data-act="tick">现在再查一轮</button>',

      }),

      true

    );

  }



  // 来源没检查成功：分组 + 可收起 + 给处理入口，而不是一条红色长句糊满屏

  const srcNotice = sourceProblemNotice(problems);

  if (srcNotice) add(srcNotice);

  return alerts;

}



/** 首屏：只取不折叠的；折叠的进「运行情况」 */

const topAlerts = (list) => list.filter((a) => !a.quiet).map((a) => a.html).join('');

const quietAlerts = (list) => list.filter((a) => a.quiet).map((a) => a.html).join('');



/* ---------------- 事项卡（首屏，D3） ---------------- */



function discoveredOpportunities(kind) {
 const all=RESULT_UI.liveCases(S?.cases?.cases||[],S?.status?.sources||[]).filter(c=>OPPORTUNITY_ORGANIZER.kind(c,S.findings||[])===kind);
 const state=c=>TODAY_UI.data?.attention?.actions?.['case:'+c.id]||{};
 const paused=all.filter(c=>state(c).ignoredAt&&!state(c).followed&&OPPORTUNITY_ORGANIZER.visible('case',c));
 const visible=all.filter(c=>!paused.includes(c)&&OPPORTUNITY_ORGANIZER.visible('case',c));
 const label=kind==='contests'?'竞赛':'实习';
 const followed=all.filter(c=>state(c).followed);
 const following=followed.length?TODAY_UI.following('case',followed,S.profile,'已关注的来源事项'):'';
 const sorted=ACTION_UI.sortTasks(visible.map(item=>({item}))).map(x=>x.item);
 const named=sorted.filter(c=>OPPORTUNITY_ORGANIZER.identified(c,S.findings||[])),unresolved=sorted.filter(c=>!named.includes(c));
 const archiveHtml=OPPORTUNITY_ORGANIZER.archive('case',all,label+'卡片');
 if(!named.length&&!unresolved.length&&!paused.length&&!archiveHtml)return following;
 return following+`<section class="organizer-section">${named.length?`<div class="section-head"><h2>新发现的${label} · ${named.length}</h2><span class="section-note">来自监控官网的新增机会</span></div>${TODAY_UI.grouped('case',named.slice(0,3),S.profile)}`:''}${named.length>3?`<details class="panel" data-ui-key="discoveries-${kind}"><summary>其余 ${named.length-3} 条发现</summary><div class="panel-body">${TODAY_UI.grouped('case',named.slice(3),S.profile)}</div></details>`:''}${unresolved.length?`<details class="panel" data-ui-key="unresolved-discoveries-${kind}"><summary>来源有变化，具体${label}尚待核实 · ${unresolved.length}</summary><div class="panel-body"><p class="hintline">尚未识别到具体活动或岗位，不能据此认定有可报名机会。</p>${TODAY_UI.grouped('case',unresolved,S.profile)}</div></details>`:''}${paused.length?`<details class="panel"><summary>暂不考虑的来源事项 · ${paused.length}</summary><div class="panel-body">${TODAY_UI.grouped('case',paused,S.profile)}</div></details>`:''}${archiveHtml}</section>`;
}

function todayCollections(){
 const all=RESULT_UI.liveCases(S?.cases?.cases||[],S?.status?.sources||[]);
 const records=RESULT_UI.realReviews(S?._reviewContext?.reviews||[]);
 return {jobs:OPPORTUNITY_ORGANIZER.followedJobs(CAREER_DATA),contests:(OPP_DATA?.notices||[]).filter(n=>['following','registered'].includes(n.action?.status)&&OPPORTUNITY_ORGANIZER.visible('contest',n)),cases:all.filter(c=>OPPORTUNITY_ORGANIZER.today(c)),reviews:records.filter(r=>['action_required','needs_confirmation'].includes(r.status)&&OPPORTUNITY_ORGANIZER.visible('review',r)),imported:S?._touxianTasks||[]};
}

function caseCard(c) {

  const sev = c.severity === 'high' ? 'high' : c.severity === 'medium' ? 'medium' : 'low';

  // 徽标只留给两种需要一眼分辨的情况，其余靠卡片左侧色条表达，避免每张卡都顶一排标签

  const badge =

    !OPPORTUNITY_ORGANIZER.today(c)
      ? '<span class="badge neutral">待核实</span>'
      : c.category === 'opportunity'

      ? '<span class="badge opp">机会</span>'

      : c.severity === 'high'

        ? '<span class="badge high">要处理</span>'

        : '';



  const dl = c.deadline || {};

  // 历史轮次只折叠成一行：卡面永远只有一个"最新要求"，否则用户只能猜（P0-2）

  const history = (dl.history || []).length

    ? `<div class="case-hist">此前 ${dl.history.length} 次变化：${dl.history.map((x) => esc(x)).join(' → ')} · 卡上按最近一次算</div>`

    : '';

  const elsewhere = dl.newerElsewhere

    ? `<div class="case-hist" style="color:#7a5a12">另一个来源《${esc(dl.newerElsewhere.sourceName)}》${rel(

        dl.newerElsewhere.at

      )}写的是 <b>${esc(dl.newerElsewhere.current)}</b>，比这条新 —— <a href="#/feed" style="color:#7a5a12">去核对哪条作数 →</a></div>`

    : '';

  const deadlineBlock = dl.current

    ? `<div class="case-row">

        <span class="case-k">截止日</span>

        <span class="case-v">最新要求 <b>${esc(dl.current)}</b>${

          dl.previous && dl.previous.length

            ? `　<span style="color:var(--muted)">你材料里写的是 <s>${dl.previous.map((x) => esc(x)).join(' / ')}</s></span>`

            : ''

        }</span>

      </div>${history}${elsewhere}`

    : `<div class="case-row"><span class="case-k">截止日</span><span class="case-v" style="color:var(--muted)">来源这次没有写明确日期</span></div>${elsewhere}`;



  const checklist = (c.checklist || []).length

    ? `<div class="case-row">

        <span class="case-k">要交的清单</span>

        <span class="case-v"><ul class="case-list">${c.checklist

          .map(

            (i) =>

              `<li><span class="badge ${i.kind === 'missing' ? 'medium' : 'neutral'}">${

                i.kind === 'missing' ? '缺项' : '本轮新增'

              }</span> ${esc(i.text)}</li>`

          )

          .join('')}</ul></span>

      </div>`

    : '';



  const edits = (c.edits || []).length

    ? `<div class="case-row">

        <span class="case-k">去改这里</span>

        <span class="case-v">${c.edits

          .map(

            (e, i) => `<div class="case-edit">

            <div class="ce-head"><b>${esc(e.file)}</b>${

              e.locator ? `<span class="chip">${esc(e.locator)}</span>` : ''

            }<span class="chip">把「${esc(e.matchedRaw || e.from)}」改成「${esc(e.styledTo || e.to)}」</span>${

              e.truncated ? '<span class="chip" style="color:var(--muted)">原文已截断</span>' : ''

            }</div>

            <div class="ce-orig"><s>${esc(e.original)}</s></div>

            <div class="ce-new">${esc(e.suggested)}</div>

            <button class="btn sm ghost" data-act="copy" data-text="${esc(e.suggested)}" data-i="${i}">复制这句</button>

          </div>`

          )

          .join('')}</span>

      </div>`

    : c.editUnavailable

      ? // 有冲突却给不出替换建议：把原因说出来，而不是让这一行凭空消失

        `<div class="case-row">

        <span class="case-k">去改这里</span>

        <span class="case-v" style="color:var(--muted)">这条冲突对应你的一份材料，但${esc(

          c.editUnavailable

        )}。可以打开「看证据」自己核对原句。</span>

      </div>`

      : '';



  const findings=(S.findings||[]).filter(f=>(c.evidence?.findingIds||[]).includes(f.id));
  const actions=findings.flatMap(f=>f.actions||[]);
  const fallback=c.evidence?.url?'打开正式通知，核对本届参与条件、报名时间和材料要求。':'先查看原始依据，核实这条要求是否适用于你。';
  const resources=ACTION_UI.caseFiles(c,S.findings||[],S.localFiles||[]);
  const guidance=ACTION_UI.steps(actions.length?actions:[fallback]);
  return `<article class="card case-card ${sev}" id="task-${esc(c.id)}">

    <div class="card-inner">

      <div class="card-top">

        ${badge}

        <span class="case-src">${esc(c.sourceName || '')}</span>

        <span class="case-time">${rel(c.detectedAt)}</span>

      </div>

      <h3 class="case-title">${esc(OPPORTUNITY_ORGANIZER.title(c,S.findings||[]))}</h3>
      <p class="case-change">${esc(c.title)}${OPPORTUNITY_ORGANIZER.kind(c,S.findings||[])==='contests'&&/^(检测到|发现来源)/.test(c.title)?' · 具体赛事与参与条件尚待核实':''}</p>

      ${deadlineBlock}

      <div class="home-next"><p><b>下一步：</b>${esc(actions[0]||fallback)}</p></div>
      <details class="case-detail" data-ui-key="case-advice-${esc(c.id)}" data-ui-label="查看处理步骤"><summary>处理步骤与材料要求</summary><div class="inline-advice-body">${guidance}${checklist}${edits}${!checklist&&!edits?'<p class="hintline">尚未确认具体材料清单或可直接修改的内容，请按正式通知逐项核对。</p>':''}</div></details>
      ${resources.length?`<details data-ui-key="case-files-${esc(c.id)}"><summary>相关资料 · ${resources.length} 份</summary>${ACTION_UI.files(resources,{note:'对应发现明确引用的资料，未核对全部本地文件。'})}</details>`:''}

      <div class="case-foot">

        <span class="hint">${

          c.progress && c.progress.total > 1

            ? `${c.progress.total} 条变化 · 已处理 ${c.progress.resolved}/${c.progress.total}`

            : '1 条变化'

        }</span>

        <span class="case-links">

          ${OPPORTUNITY_ORGANIZER.controls('case',c,{follow:true})}
          ${OPPORTUNITY_ORGANIZER.today(c)?`<button class="btn sm" data-act="case-done" data-id="${esc(c.id)}">我已处理</button>`:''}

          <a href="#/finding/${c.evidence.findingIds[0]}" style="color:var(--brand)">查看依据</a>

          ${c.evidence.url ? `<a href="${esc(c.evidence.url)}" target="_blank" rel="noopener" style="color:var(--brand)">打开来源</a>` : ''}

          

        </span>

      </div>

    </div>

  </article>`;

}



/**

 * 首次上手的三步。按依赖顺序排：没确认授权之前读不到任何东西，

 * 读不到资料就没有"跟你的材料对不对得上"这一层。

 * 只在一条都没结果时用，且只把当前该做的那一步做成按钮，其余降权 ——

 * 一次堆四条初始化警告，用户读到的不是"它开始工作了"，而是"我做错了四件事"。

 */

function prepSteps() {

  const scanning = !!(S.scan && S.scan.running);

  return [

    {

      key: 'auth',

      done: S.setupCompleted !== false,

      text: '确认授权（约 30 秒）。确认之后它才开始读你的文件，之前什么都不会读。',

      href: '#/setup',

      link: '去确认',

    },

    {

      key: 'profile',

      done: !S.profileEmpty,

      text: '告诉我你在盯什么（学校、专业、关注的事）。不填也能用，但"这跟你有什么关系"会说不清。',

      href: '#/local',

      link: '让它先读一份资料猜',

    },

    {

      key: 'docs',

      done: localDocs().count > 0 || scanning,

      text: '还没有读到任何资料，所以"你的材料和通知是否冲突"这一层等于没开。',

      href: '#/local',

      link: '去读一份资料',

    },

  ];

}



/** 准备区：只说"现在做哪一步"，其余两步列成小字，不抢位置 */

function prepPanel(steps) {

  const idx = steps.findIndex((s) => !s.done);

  if (idx < 0) return '';

  const cur = steps[idx];

  const rest = steps

    .map((s, i) =>

      i === idx

        ? ''

        : `<span class="prep-item ${s.done ? 'done' : ''}">${s.done ? '✓' : '○'} 第 ${i + 1} 步 ${

            s.done ? '已完成' : `<a href="${s.href}">${esc(s.link)}</a>`

          }</span>`

    )

    .join('');

  return `<div class="panel prep">

    <div class="panel-head"><h3>先用 ${steps.length} 步把它跑起来</h3>

      <span class="hint">现在是第 ${idx + 1} 步，其余两步不急</span></div>

    <div class="panel-body">

      <div class="prep-now">

        <span class="badge brand">第 ${idx + 1} 步</span>

        <span class="prep-text">${esc(cur.text)}</span>

        <a class="btn primary sm" href="${cur.href}">${esc(cur.link)}</a>

      </div>

      <div class="prep-rest">${rest}</div>

    </div>

  </div>`;

}



/**

 * 准备都做完了、但还一次检查都没跑过：这时页面不能只剩一个标题。

 * 唯一该做的事就是"跑一轮"，给一个按钮，别让用户自己猜下一步在哪。

 */

function firstRunPanel() {

  return `<div class="panel prep">

    <div class="panel-head"><h3>还差最后一步：跑一次检查</h3>

      <span class="hint">跑完这一轮，结果才会出现在这里</span></div>

    <div class="panel-body">

      <div class="prep-now">

        <span class="badge brand">待开始</span>

        <span class="prep-text">授权和资料目录都已经就绪。点一次检查，它才会去看这些来源现在是什么样。</span>

        <button class="btn primary sm" data-act="tick">现在跑一轮</button>

      </div>

      <div class="prep-rest"><span class="prep-item"><a href="#/sources">先确认来源地址有没有写错</a></span></div>

    </div>

  </div>`;

}



/**

 * 这份资料是不是这台电脑写的。

 * 有标记就看标记（confirmed），没标记就看登记的目录能不能用（suspected）——

 * 老库、别人压的包都没有标记，所以这种时候只能说"看起来"。

 * 两个按钮都是用户主动点的，程序自己永远不搬、不删、不重置。

 */

function machineNotice() {

  const m = S.machine || {};

  if (!m.foreign) return '';

  const confirmed = m.foreign === 'confirmed';

  const from = m.storedPlatform === 'win32' ? 'Windows' : m.storedPlatform === 'darwin' ? 'macOS' : m.storedPlatform || '';

  const lead = confirmed

    ? `这份资料是<b>另一台电脑</b>写的${from ? `（${esc(from)}` : '（'}${m.storedAt ? `，记录于 ${dtime(m.storedAt)}` : ''}）。

       页面上的资料、发现、授权都来自那台电脑，<b>这台电脑自己的文件还一份都没登记</b>。`

    : '这份资料<b>看起来不是这台电脑产生的</b>：库里登记的目录在这台电脑上都用不了。也可能只是移动硬盘没接上。';

  const body = `<div class="notice-groups"><div class="notice-g">

      <span>${

        confirmed

          ? '要是这就是你自己的旧电脑：点「继续用」，这批资料就记到当前机器名下，<b>一个文件都不动</b>。'

          : '要是目录只是暂时没接上（移动硬盘、网络盘）：接上后刷新即可，不必切换。'

      }</span>

      <em>要不是你的资料：点「另存并重新开始」——旧库整体挪进 data/旧机器-&lt;时间&gt;/ 保留，不删任何东西；

        然后重新授权，它会索引这台电脑自己的文件。</em>

    </div></div>`;

  return noticeCard({

    key: 'machine',

    sig: `machine:${m.foreign}:${m.storedAt || ''}:${m.storedPlatform || ''}`,

    tone: 'mid',

    tag: confirmed ? '另一台电脑的资料' : '资料可能不属于本机',

    lead,

    body,

    actions: [

      '<button class="btn sm" data-act="machine-adopt">这就是我的旧电脑，继续用</button>',

      '<button class="btn sm ghost" data-act="machine-takeover">不是我的，另存并重新开始</button>',

    ].join(''),

  });

}



function homeReviewCard(record) {
 const finding=record.result?.findings?.[0],origins=record.input?.origin||[],actions=(record.result?.findings||[]).flatMap(f=>f.actions||[]),uncertainties=(record.result?.findings||[]).flatMap(f=>f.uncertainties||[]);
 const target='review-advice-'+record.runId;
 const preview=(value,max=82)=>String(value||'').length>max?String(value).slice(0,max)+'…':String(value||'');
 const files=origins.concat((record.result?.findings||[]).flatMap(f=>f.localRefs||[]));
 const linked=record.relatedMaterials;
 const eventName=(linked?.files||origins).find(f=>/竞赛|大赛|挑战赛/.test(f.name||''))?.name;
 const displayTitle=eventName?.replace(/ · 作品提交指南\.pdf$/, '').replace(/\.pdf$/i,'')||RESULT_UI.title(record);
 const links=ACTION_UI.links([record.input?.before,record.input?.after,record.input?.material]);
 const priority=ACTION_UI.priority(record);
 return `<article class="home-task panel" id="task-${esc(record.runId)}"><div class="panel-body"><div class="home-task-meta"><span>${record.input?.kind==='local_compare'?'资料核对':'通知核对'}</span><span class="badge ${priority.bucket===0?'high':'medium'}">${esc(priority.label)}</span><span class="badge medium">建议需核实</span></div><h2>${esc(displayTitle)}</h2>${displayTitle!==RESULT_UI.title(record)?`<p class="case-change">${esc(RESULT_UI.title(record))}</p>`:''}
 <div class="home-next"><p><b>先做这件事：</b>${esc(preview(actions[0]||'查看原文，确认这项要求是否影响你的准备。'))}</p></div>${uncertainties[0]?`<p class="decision-warning">需核实：${esc(preview(uncertainties[0],82))}</p>`:''}
 <details class="home-advice" id="${esc(target)}" data-ui-key="${esc(target)}" data-ui-label="查看处理步骤"><summary><b>处理步骤</b><span class="hint">${actions.length} 项建议</span></summary>${ACTION_UI.steps(actions)}${links|| (actions.some(a=>/提交页面|报名入口/.test(a))?'<p class="hintline">原资料未确认对应提交网址，请先打开下方资料核实入口。</p>':'')}</details>
 <details class="home-files" data-ui-key="review-files-${esc(record.runId)}"><summary>相关资料 · ${(linked?.files||files).length} 份</summary>${linked?ACTION_UI.files(linked.files,{title:'本次活动的指南与模板',note:'你指出的正式资料；模板不代表已填写，提交状态待核实。'}):ACTION_UI.files(files,{title:'这件事用到的本地资料',note:'本次核对的输入资料，可直接打开原文件。'})}</details>
 <details class="home-proof" data-ui-key="review-proof-${esc(record.runId)}" data-ui-label="查看依据"><summary><b>原文依据与不确定项</b></summary>${linked?ACTION_UI.files(files,{title:'此前这次判断的输入资料',note:'这是原始核对记录的输入；保留用于追溯，不代表已比较所有本地文件。'}):''}<p>${esc(finding?.evidenceQuote||record.result?.reasonIfNot||'尚无完整原文依据')}</p>${uncertainties.length?`<p class="decision-warning">仍需核实：${uncertainties.map(esc).join('；')}</p>`:''}<p class="hint">核对于 ${dtime(record.endedAt)}，内容来自已保存记录。</p></details>
 <div class="home-task-foot">${OPPORTUNITY_ORGANIZER.controls('review',record)}</div></div></article>`;
}

function viewCases(){return TODAY_UI.render();}


function viewAIReview() {

 const ctx=S._reviewContext || {}, p=ctx.provider || {};

 const labels={action_required:'需要核对',no_action:'本次无需新增行动',needs_confirmation:'信息不足，需要确认',needs_evidence:'模型引用未通过核对，暂不采纳',model_unavailable:'AI未完成，当前只有规则对照'};

 const selected=currentRoute().arg;

 const real=RESULT_UI.realReviews(ctx.reviews || []);

 const r=(ctx.reviews || []).find(x=>x.runId===selected) || REVIEW_RESULT || real[0] || null;

 const f=REVIEW_FORM;

 return `${SYSTEM_UI.header('receipts')}<div class="head-actions" style="margin:-6px 0 14px"><a class="btn sm" href="#/receipts">← 返回巡检记录</a></div>

 ${real.length?`<div class="review-history">${real.map(x=>`<a class="btn ${r?.runId===x.runId?'primary':''}" href="#/ai-review/${esc(x.runId)}">${esc(RESULT_UI.title(x))}</a>`).join('')}</div>`:''}

 ${r ? `<section class="panel"><div class="panel-body"><h2>${esc(RESULT_UI.title(r))}</h2><p class="hint">${esc(labels[r.status] || '核对结果')}</p>

 <details class="review-runtime"><summary>核对时间、模型与结果状态</summary><p>${r.input?.kind === 'local_compare'?'真实本机资料对照 · ':r.isSample?'人工样本验证 · ':''}${r.aiUsed?'已实际调用模型':'没有完成模型判断'} · ${esc(r.aiModel)} · ${dtime(r.endedAt)}</p></details>

 ${r.error?`<p class="review-warning">${esc(r.error)}</p>`:''}

 ${r.status==='needs_evidence'?`<p class="review-warning">${esc((r.result.validation?.issues || []).join('；'))}</p>`:''}

 ${!r.aiUsed?'<p>下面的规则结果不是AI判断。请核对模型配置、余额及连接后再试。</p>':''}

 ${r.input?.kind === 'local_compare' ? '<p class="hint">以下对照两份本机资料，不代表原文件或公告被替换、更新。</p>' : `<p>${esc(r.result.changeSummary || '')}</p>`}

 ${r.status==='no_action'?`<p><b>原因：</b>${esc(r.result.reasonIfNot || '')}</p>`:''}

 ${r.aiUsed && r.status!=='needs_evidence' ? (r.result.findings || []).map(x=>`<article class="review-finding"><h3>${esc(RESULT_UI.title({result:{findings:[x]}}))}</h3><p><b>与你的关系：</b>${esc(x.whyRelated)}</p><blockquote>${esc(x.evidenceQuote)}</blockquote><div class="hint">以上为输入原文证据；下列处理动作是模型建议。</div>${(x.localRefs || []).map(d=>`<p><b>材料：</b>${esc(d.name)} · ${esc(d.reason)}${d.quote?`<blockquote>${esc(d.quote)}</blockquote>`:''}</p>`).join('')}${ACTION_UI.steps(x.actions||[])}${(x.uncertainties || []).length?`<p class="review-warning">需要核实：${x.uncertainties.map(esc).join('；')}</p>`:''}</article>`).join('') : ''}

 <details><summary>对照：不调用模型时，规则会得到什么</summary><p>${esc(r.ruleComparison.reasonIfNot || '')}</p>${(r.ruleComparison.findings || []).map(x=>`<p>${esc(x.title)}：${esc(x.whyRelated)}</p>`).join('')}</details>

 ${ACTION_UI.files(r.input?.origin||[],{title:'本次核对的原文件'})}

 <p class="hint">核对编号 ${esc(r.runId)} · ${r.materialCount}份主动提供的材料 · 已留存结果和执行回执。不会替你修改文件或提交报名。</p>

 <a class="btn sm" href="/api/reviews/${esc(r.runId)}" target="_blank" rel="noopener">查看/保存本次结果JSON</a></div></section>` : '<div class="panel"><div class="panel-body">尚未核对。先填写原文或载入人工样本，再明确确认并运行。</div></div>'}

 <details class="manual-review panel" ${REVIEW_BUSY || f.sampleId ? 'open' : ''}><summary>额外核对一份材料（可选工具）</summary><div class="panel-body">

 <p>只有需要你主动提供新内容时才使用。当前模型：${esc(p.label || '读取中')}。</p>

 <label>与你有关的背景<textarea id="review-background" rows="2" maxlength="1200">${esc(f.background)}</textarea></label>

 <div class="review-columns"><label>变化前的通知原文<textarea id="review-before" rows="4" maxlength="10000">${esc(f.before)}</textarea></label><label>变化后的通知原文<textarea id="review-after" rows="4" maxlength="10000">${esc(f.after)}</textarea></label></div>

 <label>允许核对的准备材料摘录<textarea id="review-material" rows="3" maxlength="4000">${esc(f.material)}</textarea></label>

 <p class="hint">只发送本次填写的内容，不会自动把整盘资料发给模型。粘贴原文的在线来源未核实。</p>

 <label><input type="checkbox" id="review-consent"> 确认将以上内容发送给当前模型进行一次核对</label>

 <p><button class="btn primary" data-act="review-run" ${REVIEW_BUSY?'disabled':''}>${REVIEW_BUSY?'正在核对，请勿重复提交':'核对这份新内容'}</button></p>

 <details><summary>人工测试样本与开发验证记录</summary><p class="hint">以下只用于验证功能，不是你的真实待办。载入不调用模型，提交才会调用。</p>${(ctx.samples || []).map(x=>`<button class="btn sm" data-act="review-sample" data-id="${esc(x.id)}" ${REVIEW_BUSY?'disabled':''}>${esc(x.label)}</button>`).join(' ')}<p>${(ctx.reviews || []).filter(x=>x.isSample).map(x=>`<button class="btn sm ghost" data-act="review-open" data-id="${esc(x.runId)}">人工记录 · ${esc(labels[x.status] || x.status)}</button>`).join(' ')}</p></details>

 </div></details>`;

}



function viewLibrary() {

  const L = S._library || { total: 0, categories: [], items: [] };

  const q = S._libQuery || '';

  const cat = S._libCat || '';

  const cats = L.categories || [];

  const item = (x) => `<div class="lib-item">

    <div class="li-head">

      <span class="li-name">${esc(x.name)}</span>

      ${x.deadline ? `<span class="chip ${x.deadline.overdue ? 'warn' : ''}">${x.deadline.overdue ? '已过 ' : ''}${esc(x.deadline.raw)}</span>` : ''}

      <span class="chip">${esc((cats.find((c) => c.key === x.category) || {}).label || '其他')}</span>

    </div>

    <div class="li-path mono">${esc(x.path)}</div>

    ${x.excerpt ? `<div class="li-ex">${esc(x.excerpt)}</div>` : ''}

  </div>`;



  return `

  <div class="page-head">

    <div>

      <h1 class="page-title">资料夹</h1>

      <div class="page-sub">把你电脑里的资料按 课程 / 竞赛 / 材料模板 / 通知 归好，快到期的排前面。全部来自本地索引摘要，不复制、不移动你的原文件。</div>

    </div>

  </div>

  <div class="panel">

    <div class="panel-body">

      <div class="form-row" style="margin-bottom:10px">

        <input type="text" id="lib-q" class="wide" placeholder="按文件名或路径搜索…" value="${esc(q)}">

        <button class="btn sm" data-act="lib-search">搜索</button>

        <button class="btn sm ghost" data-act="lib-all">全部</button>

      </div>

      <div class="lib-tabs">

        ${cats

          .map(

            (c) =>

              `<button class="btn sm ${cat === c.key ? 'primary' : 'ghost'}" data-act="lib-cat" data-cat="${c.key}">${esc(

                c.label

              )} ${c.count}</button>`

          )

          .join('')}

      </div>

      <div class="hintline" style="margin-top:8px">

        共 ${fmtNum(L.total)} 份符合当前条件。分类靠文件名与摘要里的关键词，分不出来的如实放进「其他」——那是个结果，不是失败。

      </div>

    </div>

  </div>

  <div class="panel">

    <div class="panel-body tight">

      ${(L.items || []).length ? L.items.map(item).join('') : emptyBox('这一类暂时没有资料', '换个分类或清掉搜索词看看。', true)}

    </div>

  </div>`;

}



function viewFeed() {

  const st = S.status;

  const fs = S.findings;

  const open = fs.filter((f) => ['new', 'confirm_pending'].includes(f.status));

  const high = open.filter((f) => f.severity === 'high' && f.category !== 'opportunity');

  const pending = open.filter((f) => f.notifyLevel === 'pending' || f.status === 'confirm_pending');

  const digest = fs.filter((f) => f.notifyLevel === 'digest' && f.status !== 'handled' && f.status !== 'ignored');

  // 工作台只放"还需要你决策"的机会；已加入监控的回到机会中心去看

  const opps = fs.filter((f) => f.category === 'opportunity' && ['new', 'confirm_pending'].includes(f.status));

  const acceptedOpps = fs.filter((f) => f.category === 'opportunity' && f.status === 'handled');

  // 还没跑过第一次检查的源归入"下一步"，不该在首检之前就报红（体验报告 P1-6）

  const problems = st.sources.filter((s) => ['error', 'stale'].includes(s.health) || (s.health === 'never' && s.lastCheckAt));

  // 只统计"还没跑过首次检查"的源；已有明确失败状态的源归入下方"运行异常"，不要混为一谈

  const hasBaselineProblem = st.sources.filter((s) => !s.baselineAt && (s.lastStatus === 'pending_baseline' || !s.lastStatus)).length;



  const minutes = Math.ceil((st.scheduler.nextCheckInMs ?? 0) / 60000);



  const statusbar = `

  <div class="statusbar">

    <div class="sb-cell">

      <span class="sb-k">Agent 状态</span>

      <span class="sb-v"><span class="dot ${st.scheduler.paused ? 'idle' : 'ok'}"></span>${

        st.scheduler.paused ? '已暂停' : '后台运行中'

      }</span>

    </div>

    <div class="sb-cell">

      <span class="sb-k">最近一次检查</span>

      <span class="sb-v dim">${

        st.scheduler.checkingDetail

          ? `正在检查《${esc(String(st.scheduler.checkingDetail.name || '').slice(0, 12))}》${

              st.scheduler.checkingDetail.total ? `（第 ${st.scheduler.checkingDetail.checked}/${st.scheduler.checkingDetail.total} 个）` : ''

            }`

          : st.sources.filter((s) => s.lastSuccessAt).length

          ? rel(

              st.sources

                .filter((s) => s.lastSuccessAt)

                .map((s) => s.lastSuccessAt)

                .sort()

                .pop()

            )

          : '尚未开始'

      }</span>

    </div>

    <div class="sb-cell">

      <span class="sb-k">下一轮</span>

      <span class="sb-v dim">${st.scheduler.nextCheckInMs == null ? '—' : `${minutes} 分钟内`}</span>

    </div>

    <div class="sb-cell">

      <span class="sb-k">语义判断</span>

      <span class="sb-v dim">${esc(st.llm.label)}</span>

    </div>

    <div class="sb-cell">

      <span class="sb-k">关注网站 / 本地资料</span>

      <span class="sb-v dim">${st.counts.enabledSources} 个源 · ${localDocs().count} 份可读${

        S.scan && S.scan.running ? '（索引中）' : ''

      }</span>

    </div>

    <div class="sb-cell" style="margin-left:auto">

      <button class="btn sm" data-act="toggle-pause">${st.scheduler.paused ? '恢复监控' : '暂停监控'}</button>

    </div>

  </div>`;



  const alerts = workbenchAlerts(st, problems, hasBaselineProblem);



  return `

  <div class="page-head">

    <div>

      <h1 class="page-title">事件流</h1>

      <div class="page-sub">原始发现，按风险排序。第一屏的「事项」是把这里同一件事的多条并成一张卡；这里保留全部，一条不藏。</div>

    </div>

    <div class="head-actions">

      <button class="btn" data-act="tick">手动跑一轮检查</button>

      <button class="btn primary" data-nav="#/sources">管理关注网站</button>

    </div>

  </div>

  ${S.brief && S.brief.headline

    ? `<a class="brief-strip" href="#/brief">

        <span class="bs-k">今日简报</span>

        <span class="bs-v">${esc(S.brief.headline)}</span>

        <span class="bs-a">看整理 →</span>

      </a>`

    : ''}

  ${awaySummary()}

  ${topAlerts(alerts)}

  ${quietAlerts(alerts) ? `<details class="run-info"><summary>运行情况</summary>${quietAlerts(alerts)}</details>` : ''}



  <section class="section">

    <div class="section-head">

      <h2 class="section-title">需要你现在处理</h2>

      <span class="section-note">${

        high.length ? `${high.length} 条高风险，均有来源原文与本地材料冲突证据` : problems.length ? '部分来源未读到，结论不完整' : '已完成检查中暂无高风险'

      }</span>

      <span class="section-line"></span>

    </div>

    ${high.length ? high.map((f) => findingCard(f)).join('') : emptyBox(problems.length ? '暂时无法确认是否有遗漏' : '已检查内容中暂无高风险', problems.length ? `${problems.length} 个来源尚未正常读到。点击上方「手动跑一轮检查」重试，已保存的历史记录保留。` : '这是已完成检查的结果，机会推荐请到机会中心查看。')}

  </section>



  <section class="section">

    <div class="section-head">

      <h2 class="section-title">待确认</h2>

      <span class="section-note">影响尚不明确，已按你的要求"宁可多报，不得漏报"保留</span>

      <span class="section-line"></span>

    </div>

    ${

      pending.filter((f) => !high.includes(f)).length

        ? pending

            .filter((f) => !high.includes(f))

            .map((f) => findingCard(f))

            .join('')

        : emptyBox('没有待确认事项', '来源发生变化时会先落到这里，不会静默过滤。', true)

    }

  </section>



  <section class="section">

    <div class="section-head">

      <h2 class="section-title">一般变化</h2>

      <span class="section-note">低风险，进入摘要</span>

      <span class="section-line"></span>

    </div>

    ${digest.length ? digest.map((f) => findingCard(f)).join('') : emptyBox('暂无一般变化', '低风险变化会进入摘要，不打断你。', true)}

  </section>



  <section class="section">

    <div class="section-head">

      <h2 class="section-title">新机会</h2>

      <span class="section-note">只推荐，不自动加入监控</span>

      <span class="section-line"></span>

    </div>

    ${opps.length ? opps.map((f) => findingCard(f)).join('') : emptyBox('暂未发现新机会', 'Agent 会在每次检查时留意与你专业、年级相关的公告。', true)}

    ${acceptedOpps.length ? `<div class="empty compact"><strong>已加入监控 ${acceptedOpps.length} 个</strong><span><a href="#/opportunities" style="color:var(--brand)">去机会中心查看 →</a></span></div>` : ''}

  </section>



  <div class="page-foot">${statusbar}</div>

  `;

}



/* ---------------- 发现详情 ---------------- */



function viewFinding(id) {

  const f = S.findings.find((x) => x.id === id);

  if (!f) return emptyBox('找不到这条发现', '它可能已被删除。');

  const r = S.receipts.find((x) => x.runId === f.runId);



  const conflictPanel =

    f.conflictResolvedAt

      ? `<div class="panel">

      <div class="panel-head"><h3>与本地材料的冲突：已消除</h3><span class="hint">${dtime(f.conflictResolvedAt)}</span></div>

      <div class="panel-body">

        <p style="margin:0;font-size:13px;color:var(--ink-2)">

          Agent 在最近一轮复核中发现：你说的那些本地材料已经更新，<b>原本的日期/清单冲突不再成立</b>。

          这说明这条建议你确实处理过了 —— 冲突记录仍保留在下方，方便回溯。

        </p>

      </div>

      ${(f.conflicts || [])

        .map(

          (c) => `<ul class="filelist"><li><div class="fname" style="opacity:.6">${esc(c.file)}<span class="badge neutral">历史冲突</span></div>

          <div class="freason">${esc(c.note)}</div></li></ul>`

        )

        .join('')}

    </div>`

      : (f.conflicts || []).length || (f.gaps || []).length

      ? `<div class="panel">

      <div class="panel-head"><h3>与本地材料的冲突（程序逐字比对，非推测）</h3><span class="hint">${(f.conflicts || []).length + (f.gaps || []).length} 处</span></div>

      <ul class="filelist">

        ${(f.conflicts || [])

          .map(

            (c) => `<li><div class="fname">${esc(c.file)}<span class="badge high">日期冲突</span>${

              c.locator ? `<span class="badge brand">${esc(c.locator)}</span>` : ''

            }</div>

            <div class="freason">${esc(c.note)}</div>

            ${

              c.locatorText

                ? `<div class="fex">该段原文：${esc(c.locatorText)}</div>`

                : c.locatorUnavailable

                  ? `<div class="floc muted">${esc(c.locatorUnavailable)}</div>`

                  : ''

            }</li>`

          )

          .join('')}

        ${(f.gaps || [])

          .map(

            (g) => `<li><div class="fname">${esc((g.files || [])[0] || '')}${(g.fileCount || 1) > 1 ? ` 等 ${g.fileCount} 份` : ''}<span class="badge medium">清单缺项</span></div>

            <div class="freason">${esc(g.note)}</div></li>`

          )

          .join('')}

      </ul>

    </div>`

      : '';



  // 多变更块：一次改了两处（例如同时改截止日期和材料清单），详情页要能逐块对照

  const blocks =

    (f.changeBlocks && f.changeBlocks.length

      ? f.changeBlocks

      : f.beforeText || f.afterText

        ? [{ removed: [f.beforeText || ''], added: [f.afterText || ''] }]

        : []

    ).filter((b) => (b.removed || []).length || (b.added || []).length);



  const diffPanel = blocks.length

    ? `<div class="panel">

        <div class="panel-head"><h3>变化前后对比</h3><span class="hint">${blocks.length} 处变更，来自快照比对</span></div>

        ${blocks

          .map(

            (b, i) => `<div class="diffbox"${i ? ' style="border-top:1px solid var(--hairline-2)"' : ''}>

          <div class="before"><span class="difflabel">变更块 ${i + 1} · 变化前</span>${esc(

            (b.removed || []).filter(Boolean).join('\n') || '（无对应旧文本）'

          )}</div>

          <div class="after"><span class="difflabel">变更块 ${i + 1} · 变化后</span>${esc(

            (b.added || []).filter(Boolean).join('\n') || '（无对应新文本）'

          )}</div>

        </div>`

          )

          .join('')}

      </div>`

    : '';



  const strongRefs = f.localRefs || [];
  const associationNotice=f.associationReview?.rejectedCount?`<p class="decision-warning">${f.associationReview.rejectedCount} 份旧关联缺少同一事项的正文证据，已停止作为处理依据。原记录仍保留。</p>`:"";

  const weakRefs = f.weakRefs || [];

  const weakBlock = weakRefs.length

    ? `<div class="panel-body" style="border-top:1px solid var(--hairline-2);background:var(--surface-2)">

        <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">正文检索候选（尚未经AI确认，不作为已关联资料）</div>

        ${weakRefs

          .map(

            (r) => `<div style="font-size:12.3px;color:var(--ink-2);padding:3px 0">

            ${esc(r.name)} <span style="color:var(--muted)">· 正文共同提到：${esc((r.retrieval?.anchors||[]).slice(0,3).join("、")||"依据不足")}</span><details><summary>查看检索依据</summary><p>正文关键项命中 ${r.retrieval?.matchedTerms||0} / ${r.retrieval?.queryTerms||0}；用于检索排序，不是相关概率。文件名不参与计分，仍需AI核实是否为同一事项。</p><blockquote>${esc(r.excerpt||"")}</blockquote></details></div>`

          )

          .join('')}

      </div>`

    : '';



  const localPanel = strongRefs.length

    ? `<div class="panel">

        <div class="panel-head"><h3>关联的本地资料</h3><span class="hint">只读索引，原文件未被修改</span></div>

        <ul class="filelist">

          ${strongRefs

            .map(

              (r) => `<li>

              <div class="fname">${esc(r.name)}${r.hasConflict ? '<span class="badge high">存在冲突</span>' : '<span class="badge neutral">模型点名</span>'}${

                r.locator ? `<span class="badge brand">${esc(r.locator)}</span>` : ''

              }</div>

              <div class="freason">${esc(r.reason || '')}</div>

              ${

                r.locator

                  ? `<div class="floc">待改位置：${esc(r.locator)}${

                      r.locatorText ? `｜该段原文「${esc(r.locatorText)}」` : ''

                    }</div>`

                  : r.locatorUnavailable

                    ? `<div class="floc muted">${esc(r.locatorUnavailable)}</div>`

                    : ''

              }

              ${r.excerpt ? `<div class="fex">${esc(r.excerpt)}</div>` : ''}

            </li>`

            )

            .join('')}

        </ul>

        ${weakBlock}

      </div>`

    : `<div class="panel">

        <div class="panel-head"><h3>关联的本地资料</h3><span class="hint">尚未确认</span></div>

        <div class="panel-body" style="color:var(--ink-2);font-size:13px">

          <b>尚未确认与本次变化有直接关系的本地资料。</b>

          候选仍需正文证据和AI核实；不能据此判断你没有准备或材料已过期。

        </div>

        ${weakBlock}

      </div>`;



  return `

  <div class="detail-head">

    <div class="crumb"><a href="#/workbench">工作台</a> / ${esc(catLabel[f.category] || '')} / <span class="mono">${esc(f.id)}</span></div>

    <div class="detail-tags">

      <span class="badge ${f.category === 'opportunity' ? 'opp' : f.severity}">${sevLabel[f.severity] || f.severity}</span>

      ${statusBadge(f)}

      <span class="badge neutral">置信度 ${Math.round((f.confidence || 0) * 100)}%</span>

      ${f.aiDegraded ? '<span class="badge neutral">规则判定（未用语义模型）</span>' : `<span class="badge brand">${esc(f.aiProvider || '')}</span>`}

      ${f.userOverride ? '<span class="badge medium">由你重新捞回</span>' : ''}

      ${f.conflictResolvedAt ? '<span class="badge opp">与本地材料的冲突已消除</span>' : ''}

      ${f.notifiedAt ? '<span class="badge brand">已推送桌面通知</span>' : ''}

    </div>

    <h1 class="detail-title">${esc(f.title)}</h1>

    <div class="card-meta">

      <span>来源：${esc(f.sourceName)}</span><span class="sep">·</span>

      <span>发现于 ${dtime(f.detectedAt)}（${rel(f.detectedAt)}）</span>

      ${f.seenCount > 1 ? `<span class="sep">·</span><span>已重复出现 ${f.seenCount} 次（未重复提醒）</span>` : ''}

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>发生了什么</h3></div>

    <div class="panel-body">

      <p style="margin:0 0 10px;font-size:13.5px;color:var(--ink-2)">${esc(f.changeSummary)}</p>

      <dl class="kv">

        <dt>官方来源</dt><dd><a href="${esc(f.sourceUrl)}" target="_blank" rel="noopener" style="color:var(--brand);border-bottom:1px dotted #a9c3b9">${esc(f.sourceUrl)}</a></dd>

        <dt>检查时间</dt><dd>${dtime(f.detectedAt)}</dd>

        <dt>来源模式</dt><dd>${f.sourceMode === 'demo' ? '演示源（可由本机真实改写，用于稳定验证检测链路）' : '真实公网来源'}</dd>

      </dl>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>官方依据（原文逐字）</h3><span class="hint">判断只依据这段原文</span></div>

    <div class="panel-body"><div class="quote">${esc(f.evidenceQuote || '（模型未给出原文片段）')}</div></div>

  </div>



  ${conflictPanel}

  ${diffPanel}



  <div class="panel">

    <div class="panel-head"><h3>为什么与你有关</h3></div>

    <div class="panel-body"><p style="margin:0;font-size:13.2px;color:var(--ink-2)">${esc(f.whyRelated || '—')}</p></div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>下一步该做什么</h3><span class="hint">具体动作，不是"请及时关注"</span></div>

    <div class="panel-body" style="padding-top:2px;padding-bottom:4px">

      <ol class="steps">${(f.actions || []).map((a) => `<li>${esc(a)}</li>`).join('') || '<li>暂无建议动作</li>'}</ol>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>已经确认的 / 仍然不确定的</h3></div>

    <div class="panel-body" style="display:grid;grid-template-columns:1fr 1fr;gap:18px">

      <div>

        <div style="font-size:11.5px;color:var(--ok);font-weight:600;margin-bottom:5px">已确认</div>

        <div style="font-size:12.8px;color:var(--ink-2)">来源页面在该时间点确实存在上述原文（已保存快照与哈希）</div>

        ${(f.conflicts || []).length ? '<div style="font-size:12.8px;color:var(--ink-2);margin-top:4px">本地材料中的对应日期已逐字比对</div>' : ''}

      </div>

      <div>

        <div style="font-size:11.5px;color:var(--mid);font-weight:600;margin-bottom:5px">不确定</div>

        ${(f.uncertainties || []).map((u) => `<div style="font-size:12.8px;color:var(--ink-2)">${esc(u)}</div>`).join('') || '<div style="font-size:12.8px;color:var(--ink-2)">本条判断未标注额外不确定项。但"本地材料是否已按新要求更新"属于你的实际状态，Agent 无法核实，仍需你本人确认。</div>'}

      </div>

    </div>

  </div>



  ${associationNotice}${localPanel}



  <div class="panel">

    <div class="panel-head"><h3>Agent 这次实际做了什么</h3><span class="hint">执行回执 ${esc(f.runId)}</span></div>

    <div class="panel-body tight">

      ${

        r

          ? `<ul class="timeline">${(r.phases || [])

              .map((p) => `<li><span class="t">${clock(p.at)}</span><span class="ph">${esc(p.phase)}</span><span class="nt">${esc(p.note)}</span></li>`)

              .join('')}</ul>`

          : '<div class="panel-body" style="color:var(--muted)">回执记录未找到</div>'

      }

      <div style="padding:10px 14px;border-top:1px solid var(--hairline-2)">

        <a class="btn sm" href="#/receipts/${esc(f.runId)}">查看完整回执</a>

      </div>

    </div>

  </div>



  <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">

    ${

      f.category === 'opportunity' && f.status !== 'handled'

        ? `<button class="btn primary" data-act="accept-opp" data-id="${f.id}">加入持续监控（需你确认）</button>

           <button class="btn" data-act="status" data-id="${f.id}" data-status="ignored">忽略这个机会</button>`

        : ''

    }

    <button class="btn ${f.category === 'opportunity' ? '' : 'primary'}" data-act="status" data-id="${f.id}" data-status="verified">我已核实这条</button>

    <button class="btn" data-act="status" data-id="${f.id}" data-status="handled">已处理</button>

    <button class="btn" data-act="status" data-id="${f.id}" data-status="ignored">暂不处理</button>

    <button class="btn" data-act="view-back">返回上一页</button><a class="btn ghost" href="#/workbench">今天要做</a>

  </div>`;

}



/* ---------------- 机会中心 ---------------- */



/**

 * 这条能不能报名？只看来源原文里出现过的词，不看模型的匹配理由。

 * 分不清就写"待核实"—— 把获奖喜讯说成"正在开放报名"是最容易让人白跑一趟的错。

 */

function oppJoinability(f) {

  const text = [f.title, f.changeSummary, f.evidenceQuote].join(' ');

  const applying = /报名|招募|选拔|征集|申报|参赛|申请|开放/.test(text);

  const result = /喜讯|获奖|荣获|结果公示|名单公示|拟推荐|表彰|颁奖|获奖名单/.test(text);

  if (result) return { tone: 'warn', label: '获奖/结果类 · 是否能参与待核实', hint: '这是结果或喜讯，不是报名入口，别当成正在开放的机会。' };

  if (applying) return { tone: 'ok', label: '原文提到报名/选拔', hint: '可能可参与，点开原文确认截止时间与报名渠道。' };

  return { tone: 'unknown', label: '是否可参与待核实', hint: '正文还没取全，报名条件与渠道都未确认。' };

}



function opportunityCard(f) {

  const url = f.opportunityUrl || f.sourceUrl || '';

  const accepted = f.status === 'handled' && f.createdSourceId;

  const join = oppJoinability(f);

  const next = (f.actions || [])[0] || '打开原始来源，确认这件事跟你有没有关系';

  return `<article class="card opp">

    <div class="card-inner">

      <div class="card-top">

        <span class="badge opp">机会</span>

        ${accepted ? '<span class="badge opp">已加入监控</span>' : '<span class="badge medium">待你决定</span>'}

        <span class="badge ${join.tone === 'warn' ? 'medium' : 'neutral'}">${esc(join.label)}</span>

        <span class="card-meta" style="margin-left:auto">

          <span>${esc(f.sourceName)}</span><span class="sep">·</span><span>${rel(f.detectedAt)}</span>

        </span>

      </div>

      <h3 class="card-title">${esc(f.title)}</h3>

      <dl class="kv" style="margin-top:8px">

        <dt>是什么</dt><dd>${esc(f.changeSummary || f.evidenceQuote || '来源只给了一个标题，正文还没取到')}</dd>

        <dt>期限</dt><dd>${

          /截止|报名时间|\d{1,2}\s*月\s*\d{1,2}\s*日/.test(String(f.evidenceQuote || ''))

            ? esc(f.evidenceQuote)

            : '<span style="color:var(--muted)">来源原文没写明确日期，未确认</span>'

        }</dd>

        <dt>面向谁</dt><dd><span style="color:var(--muted)">来源未写明年级/专业限制，未确认</span></dd>

        <dt>现在能做什么</dt><dd>${esc(next)}</dd>

      </dl>

      <div class="conflict-strip" style="background:var(--surface-2);border-color:var(--hairline);color:var(--ink-2)">

        <span class="cl">可参与性</span><span>${esc(join.hint)}</span>

      </div>

      <details class="opp-more">

        <summary>为什么推给你 · 还有哪些不确定</summary>

        <div class="hintline" style="margin-top:6px">匹配理由：${esc(f.whyRelated || '未标注')}</div>

        <div class="hintline">不确定项：${(f.uncertainties || []).map((u) => esc(u)).join('；') || '未标注额外不确定项'}</div>

        <div class="hintline">原文地址：<a href="${esc(url)}" target="_blank" rel="noopener" style="color:var(--brand);word-break:break-all">${esc(url)}</a></div>

      </details>

      ${

        accepted

          ? `<div class="conflict-strip" style="background:var(--opp-soft);border-color:#cfe8de;color:#1d6b53">

              <span class="cl">已加入</span><span>已建立基线，后续变化会照常进入工作台。</span></div>`

          : ''

      }

      <div class="card-actions">

        <button class="btn sm" data-nav="#/finding/${f.id}">查看完整证据</button>

        ${

          accepted

            ? ''

            : `<button class="btn sm primary" data-act="accept-opp" data-id="${f.id}">加入监控</button>

               <button class="btn sm" data-act="status" data-id="${f.id}" data-status="ignored">忽略</button>`

        }

      </div>

    </div>

  </article>`;

}







function viewLegacyOpportunities() {

  const opps = S.findings.filter((f) => f.category === 'opportunity');

  const pending = opps.filter((f) => f.status === 'confirm_pending' || f.status === 'new');

  const accepted = opps.filter((f) => f.status === 'handled' && f.createdSourceId);

  const sources = S.status?.sources || [];

  const official = sources.filter(s => s.mode === 'production');

  const enabled = official.filter(s => s.enabled !== false);

  const checked = enabled.filter(s => s.lastSuccessAt);

  const profileReady = !!(S.profile?.school || S.profile?.college || S.profile?.major);

  const disc = S._discovery;

  const candidates = (disc?.pending || []).filter(c => !sources.some(s => s.url === c.url));

  const autoAdd = S.policy?.discoveryAutoAdd === true;

  return `

  <div class="page-head">

    <div><h1 class="page-title">机会中心</h1>

    <div class="page-sub">查看新机会和建议新增的官网栏目。已接入官网的通知在「网站动态」里。</div></div>

    <div class="head-actions"><a class="btn" href="#/contests">查看学校赛事目录</a><a class="btn" href="#/cards">查看网站动态</a><a class="btn primary" href="#/sources">查看全部关注网站</a></div>

  </div>

  <div class="panel"><div class="panel-body">

    <strong>已接入 ${official.length} 个官网页面，${enabled.length} 个已开启监控</strong>

    <p style="margin:8px 0">其中 ${checked.length} 个有成功读取记录。这里统计的是已添加的网址，不代表整个网站的每篇文章都已检查。</p>

    <div class="hintline">${!profileReady

      ? '尚未填写学校、学院或专业，定时寻找新栏目尚未启动；已有官网仍按原周期检查。可在关注网站页填写关注背景。'

      : disc?.at ? `最近寻找新栏目：${rel(disc.at)}。这项任务按独立周期运行，不是每次官网检查都会执行。`

      : '已填写关注背景，但目前没有寻找新栏目的运行记录；可到关注网站页手动寻找。'}</div>

  </div></div>

  ${

    pending.length

      ? `<section class="section" style="margin-top:0">

          <div class="section-head"><h2 class="section-title">等你确认</h2>

          <span class="section-note">${pending.length} 个，未确认前不会进入监控</span><span class="section-line"></span></div>

          ${pending.map(opportunityCard).join('')}

        </section>`

      : emptyBox('当前没有待确认的机会记录', '这不代表官网没有通知或你没有可参加的活动。先查看已有的网站动态，再根据报名条件判断。')

  }

  <section class="section">

    <div class="section-head"><h2 class="section-title">建议新增的官网栏目</h2><span class="section-line"></span></div>

    ${S._discoveryError ? '<div class="hintline">候选栏目读取失败，暂时无法确认是否有新推荐。请刷新重试。</div>'

      : !disc ? '<div class="hintline">正在读取候选栏目…</div>'

      : candidates.length ? candidates.map(c => `<div class="panel"><div class="panel-body">

        <strong>${esc(c.name || c.url)}</strong><p>${esc(c.why || '请先查看原文，确认是否与你有关。')}</p>

        <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">查看栏目原文</a>

        <button class="btn sm primary" data-act="discover-accept" data-url="${esc(c.url)}" data-name="${esc(c.name)}">加入监控</button>

        <button class="btn sm" data-act="discover-dismiss" data-url="${esc(c.url)}">忽略</button>

      </div></div>`).join('')

      : `<div class="hintline">${disc.at ? '最近一次寻找没有留下待确认的新栏目。' : '尚无寻找新栏目的运行记录。'} <a href="#/sources">到关注网站页查看或手动寻找 →</a></div>`}

  </section>

  ${

    accepted.length

      ? `<section class="section">

          <div class="section-head"><h2 class="section-title">你已加入监控的机会</h2><span class="section-line"></span></div>

          ${accepted.map(opportunityCard).join('')}

        </section>`

      : ''

  }

  <div class="panel" style="margin-top:18px">

    <div class="panel-head"><h3>新来源的加入方式</h3></div>

    <div class="panel-body"><p style="margin:0;font-size:13px;color:var(--ink-2)">

      ${autoAdd ? '当前已开启高置信候选自动加入；其余候选仍等你确认。' : '当前只推荐新来源，点击「加入监控」后才会开始检查。'}

      可在关注网站页查看和调整原有开关。

    </p></div>

  </div>`;

}



/* ---------------- 首次引导（R-10） ---------------- */



function viewSetup() {

  const done = S.setupCompleted;

  const p = S.profile || {};

  const who = [p.school, p.major, p.grade].filter(Boolean).join(' · ');

  const focusCount = (S.focusDirs || []).length;

  return `

  <div class="page-head">

    <div><h1 class="page-title">开启你的个人工作台</h1>

    <div class="page-sub">${who ? `已记住你的身份（${esc(who)}）。` : ''}确认下面三点后，SIFT 就开始替你盯官网、整理机会。</div></div>

  </div>

  <section class="panel setup-card">

    <div class="panel-body">

      <ul class="setup-points">

        <li><strong>自动盯公开官网</strong><span>定时帮你看学校官网、大赛官网和公开招聘页，有变动或临近截止再提醒。</span></li>

        <li><strong>不乱扫你的电脑</strong><span>不会自动扫描硬盘；只有你以后主动添加的文件夹，才会只读分析。</span></li>

        <li><strong>绝不替你乱操作</strong><span>不修改或删除原文件，不代报名、不代投递；随时可以暂停或一键清空数据。</span></li>

      </ul>

      <div class="setup-consent-box">

        <label class="setup-consent-label">

          <input type="checkbox" id="setup-consent" ${done ? 'checked' : ''}>

          <span>我已了解：允许 SIFT 在后台定时检查公开官网，并按我的资料筛选机会</span>

        </label>

        <div class="setup-actions">

          <button class="btn primary" data-act="finish-setup">${done ? '已完成，进入机会中心 →' : '开启监控，进入机会中心 →'}</button>

          <a class="btn ghost" href="#/opportunities">稍后再说</a>

        </div>

        <p id="setup-consent-error" class="profile-save-error" role="alert"></p>

      </div>

      <details class="setup-optional">

        <summary>以后想让 SIFT 对照我的简历或笔记？（可选，当前已设 ${focusCount} 个目录）</summary>

        <div class="setup-optional-body">

          <p class="hintline">现在可以跳过，以后随时在左侧「本地资料」里挑一个文件夹授权即可。</p>

          <div class="setup-actions">

            <button class="btn sm" data-act="focus-recommend">快捷设为「文稿 / 桌面 / 下载」</button>

            <a class="btn sm ghost" href="#/local/settings">手动挑文件夹</a>

          </div>

        </div>

      </details>

    </div>

  </section>`;

}



/* ---------------- 首次上手：30 秒看懂它在干什么 ---------------- */



// 例子跑一次的结果放模块级：loadState() 会整体替换 S

let WELCOME_RUN = null;



function welcomeResultPanel() {

  const r = WELCOME_RUN;

  if (!r) return '';



  if (r.loading) {

    return `<div class="wr-box">

      <div class="wr-title"><span class="spin"></span> 正在真的跑一遍…</div>

      <ol class="wr-steps">

        <li>改写本机那个示例网页（真实的文件写入）</li>

        <li>用 HTTP 抓下来，跟上一版逐行比对</li>

        <li>判断这次改动值不值得提醒你</li>

      </ol>

      <div class="hintline">这一步不是动画。页面上会留下真实的快照和回执，等下你能点进去看。</div>

    </div>`;

  }



  if (r.error) {

    return `<div class="wr-box bad">

      <div class="wr-title">这次没跑通</div>

      <div class="wr-body">${esc(r.error)}</div>

      <div class="hintline">常见原因是本机演示页没被创建（第一次启动才会建）。可以再试一次，或者直接去「关注网站」加一个你真正要盯的网站。</div>

    </div>`;

  }



  const d = r.data || {};

  const f = (d.findings || [])[0];

  const dur = d.durMs ? `${(d.durMs / 1000).toFixed(1)} 秒` : '—';



  return `<div class="wr-box">

    <div class="wr-title">刚刚真的发生了一遍</div>

    <ol class="wr-steps done">

      <li>示例网页的截止日期被改写：<b>${esc(

        (d.deadline && d.deadline.raw) || '11 月 20 日'

      )}</b>（旧的写的是 11 月 15 日）</li>

      <li>它抓到了这次改动：新增 <b>${d.addedCount ?? '—'}</b> 行、删除 <b>${d.removedCount ?? '—'}</b> 行</li>

      <li>${

        f

          ? `它的判断：<b>${esc(f.title)}</b>`

          : '这一轮它判断<b>不值得打扰你</b>——不是每次改动都该弹提醒，这也是它在工作'

      }</li>

    </ol>

    <div class="wr-meta">

      用时 ${esc(dur)} · 判断方式：${esc(d.aiUsed ? d.aiLabel || '模型' : '本机规则（还没配模型，所以不外发任何内容）')}

      · 来源标注为「示例」，随时可删

    </div>

    <div class="welcome-actions">

      ${

        f

          ? `<a class="btn primary" href="#/finding/${esc(f.id)}">看这条发现的证据 →</a>`

          : ''

      }

      <button class="btn ${f ? '' : 'primary'}" data-act="onboard-done">我知道它怎么工作了，开始用</button>

    </div>

  </div>`;

}



function viewWelcome() {

  const hasUserSources = ((S.onboarding && S.onboarding.userSources) || 0) > 0;



  return `

  <div class="welcome">

    <div class="welcome-hero">

      <div class="welcome-kicker">SIFT 拾序</div>

      <h1 class="welcome-title">它替你盯着外面，变了就告诉你</h1>

      <p class="welcome-sub">

        你指定几个网页——学院通知、学校官网、考试院公告。它按周期去看，

        内容一变就抓下原文逐行比对，然后告诉你三件事：

        <b>改了什么</b>、<b>跟你有没有关系</b>、<b>你哪份材料要跟着改</b>。

      </p>

      <p class="welcome-sub2">

        它还会把页面上的公告、竞赛、公示整理成<b>信息卡</b>——包括那些早就挂在那里、你一直没看见的。

        填好关注背景后，它会自己去找你同站点里还该盯哪些栏目。

      </p>

    </div>



    <div class="welcome-steps">

      <div class="wstep"><b>1</b><span>按设置的周期检查<br>你指定的网页</span></div>

      <div class="wstep"><b>2</b><span>变了就抓原文<br>逐行比对差异</span></div>

      <div class="wstep"><b>3</b><span>整理成信息卡<br>告诉你该做什么</span></div>

    </div>



    <div class="tour-intro"><strong>第一次用？跟着页面走一遍</strong><p>从机会中心填写画像、选择网站和资料，到今天要做查看关注，再到更多查回执，8步带你找到。可随时返回或跳过。</p><button class="btn primary lg" data-act="guide-start">开始逐页引导（约1分钟）</button><span>只浏览入口，不替你修改任何设置</span></div>



    ${welcomeResultPanel()}



    ${

      WELCOME_RUN

        ? ''

        : `<div class="welcome-actions">

      <button class="btn lg" data-act="onboard-demo">额外体验：运行本机示例</button>

      <button class="btn lg" data-act="onboard-start">我自己来，直接开始</button>

    </div>

    <div class="hintline" style="text-align:center;margin-top:8px">

      例子用的是本机一个真实可改写的网页，全程真实抓取与比对，跑完可以删掉，不会碰你的文件。

    </div>`

    }



    <details class="welcome-fineprint">

      <summary>它不会做什么（点开看）</summary>

      <ul>

        <li>不改、不删你的原文件；正文读取以授权为准。使用云端模型时，已获允许的必要摘录可能发往云端，具体范围请看权限说明</li>

        <li>不替你写材料、不自动报名、不代为提交</li>

        <li>不登录任何需要账号的页面；抓不到就如实报"抓不到"，不会假装"没有变化"</li>

        <li>关掉浏览器它还在跑（后台是常驻进程）；关掉电脑它就停，恢复后会补做检查</li>

      </ul>

      <div class="hintline">

        更细的权限边界在 <a href="#/governance" style="color:var(--brand)">权限与身份</a> 页，每条都对应代码里的一个事实。

      </div>

    </details>

  </div>`;

}



/* ---------------- 信息卡：抓到的信息整理成一张卡 ---------------- */



const CARD_FILTERS = [

  { key: '', label: '全部' },

  { key: 'new', label: '待判断' },

  { key: 'useful', label: '留着看' },

  { key: 'acted', label: '待处理' },

  { key: 'irrelevant', label: '已忽略' },

];



function cardItem(c) {

  const superseded = c.status === 'superseded';

  const judged = c.status !== 'new';

  const statusLabel =

    { useful: '留着看', irrelevant: '已忽略', acted: '待处理', superseded: '已被更新替代' }[c.status] || '';

  const tags = (c.tags || []);

  const sourceGroup=RESULT_UI.cardGroup(c,S.status?.sources || []);

  const displayAction=RESULT_UI.cardAction(c,S.status?.sources || []);

  const dueChip = (d, isMain) =>

    d ? `<span class="ic-due${isMain ? '' : ' other'}">${d.stage ? `${esc(d.stage)} ` : ''}${esc(d.raw)}</span>` : '';



  return `<article class="icard ${judged ? 'judged' : ''} ${superseded ? 'superseded' : ''}">

    <div class="ic-head">

      ${dueChip(c.deadline, true)}

      ${(c.otherDeadlines || []).map((d) => dueChip(d, false)).join('')}

      ${tags

        .filter((t) => t !== '有截止日期')

        .slice(0, 3)

        .map((t) => `<span class="ic-tag">${esc(t)}</span>`)

        .join('')}

      <span class="hint">${sourceGroup==='demo'?'演示内容':sourceGroup==='news'?'资讯报道，非报名通知':sourceGroup==='history'?'历史版本':'网站原文'}</span>

      ${judged ? `<span class="ic-status">${esc(statusLabel)}</span>` : ''}

    </div>



    <h3 class="ic-q">${esc(c.question)}</h3>

    ${

      superseded

        ? `<div class="ic-superseded-note">

        这条已被后来的更新替代${c.supersededFrom && c.supersededTo ? `（${esc(c.supersededFrom)} → ${esc(c.supersededTo)}）` : ''}，

        别再按旧的办了。下面留作历史记录。

      </div>`

        : ''

    }

    ${c.summary?`<p class="ic-sum">${esc(c.summary.length>120?c.summary.slice(0,120)+'…':c.summary)}</p>`:''}<details class="ic-proof"><summary>全文与依据</summary>${c.summary?`<p>${esc(c.summary)}</p>`:''}

    ${(c.points || []).length ? `<ul class="ic-points">${c.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}



    <div class="ic-why"><span>提取依据</span>${esc(sourceGroup==='news'?'这是资讯报道，尚未确认有可参与的报名入口':c.why || '')}${

      !superseded && displayAction ? `　·　${esc(displayAction)}` : ''

    }</div>



    </details><div class="ic-foot">

      <span class="ic-src">${esc(c.sourceName || '')}${c.createdAt ? ` · ${rel(c.createdAt)}` : ''}</span>

      <div class="ic-links">
        ${superseded ? '' : `<div class="ic-decisions" role="group" aria-label="通知处理方式">${[
          ['useful', '留着看'], ['acted', '待处理'], ['irrelevant', '忽略']
        ].map(([status, label]) => `<button class="btn sm ic-choice" data-act="card-judge" data-id="${esc(c.id)}" data-status="${c.status === status ? 'new' : status}" aria-pressed="${c.status === status}" title="${c.status === status ? '再次点击取消' : label}">${label}</button>`).join('')}</div>`}
        ${c.status === 'acted' ? `<a class="btn sm" href="#/workbench">去今天要做 →</a>` : ''}
        ${c.sourceUrl ? `<a class="btn sm ic-open" href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">打开原文</a>` : ''}
      </div>

    </div>

  </article>`;

}



function monitorHeader(activeTab) {
  const srcCount = (S.status?.sources || []).filter((s) => s.mode === 'production' && s.enabled !== false).length;
  const sub = activeTab === 'sources'
    ? `管理 SIFT 在后台替你盯的 ${srcCount} 个学校与大赛官网；点开任意官网可直接看它最新抓到的公告，精选机会请看「机会中心」。`
    : '历史原始抓取卡片归档（精选与实时机会已统一汇总到「机会中心」）。';
  return `<div class="page-head opp-page-head">
    <div><h1 class="page-title">${activeTab === 'sources' ? '官网监控' : '历史原始卡片归档'}</h1><div class="page-sub">${sub}</div></div>
    <div class="head-actions">${activeTab === 'cards' ? '<a class="btn" href="#/sources">← 返回官网监控</a>' : ''}<button class="btn primary" data-act="tick" ${WEBSITE_CHECK_REQUESTED ? 'disabled' : ''}>${WEBSITE_CHECK_REQUESTED ? '检查进行中…' : '立即核对全部官网'}</button></div>
  </div>`;
}

function viewCards() {

 const data=CARDS_CACHE || S._cards || {total:0,counts:{},items:[]}, filter=CARD_FILTER || '';

 const cardTime=c=>{const ts=Date.parse(c?.publishedAt||c?.createdAt||c?.updatedAt||'');return Number.isFinite(ts)?ts:0;};

 const items=[...(data.items || [])].sort((a,b)=>cardTime(b)-cardTime(a));

 const counts=data.counts || {}, sources=S.status?.sources || [];

 const groups={notice:[],news:[],demo:[],history:[]};

 for(const item of items) groups[RESULT_UI.cardGroup(item,sources)].push(item);

 const realSources=sources.filter(x=>!['demo','test'].includes(x.mode));

 const extra=(key,label,description)=>groups[key].length?`<details class="notice-extra"><summary>${esc(label)}（${groups[key].length}条）</summary><p class="hint">${esc(description)}</p><div class="cards-grid">${groups[key].map(cardItem).join('')}</div></details>`:'';

 const checking=!!(S.status?.scheduler?.siteProgress?.running||WEBSITE_CHECK_REQUESTED);

 return `${monitorHeader('cards')}
 ${checking?websiteProgress():''}

 <div class="cards-overview"><p>${realSources.length} 个监控官网 · 按时间由近到远显示 ${items.length} / ${data.total||0} 条原始公告</p><a class="btn sm" href="#/opportunities">去机会中心看精选 →</a></div><div class="cards-filters">${CARD_FILTERS.map(f=>`<button class="btn ${filter===f.key?'primary':'ghost'}" data-act="card-filter" data-key="${f.key}">${f.key?esc(f.label):'全部'} ${f.key?counts[f.key]||0:data.total||0}</button>`).join('')}</div><details class="cards-scope"><summary>公告来源与分类说明</summary><p>来自 ${realSources.length} 个真实官网；按抓取/发布时间由近到远排列。喜报资讯与历史版本单独折叠。</p></details>

 ${groups.notice.length?`<div class="cards-grid">${groups.notice.map(cardItem).join('')}</div>`:emptyBox('当前筛选下没有新的原始公告','可以在「盯盘网址」添加你关心的官网，或点右上角核对最新动态。',true)}

 ${extra('news','资讯与喜报','原文是报道或成果消息，不能仅凭分类判定存在可报名机会。')}

 ${extra('demo','演示与测试通知','用于验证功能，不代表你的真实截止日期或待办。')}

 ${extra('history','历史通知版本','保留原有记录和状态，不当成当前新要求。')}

 <details class="run-info"><summary>检查来源与运行情况</summary><button class="btn" data-act="tick">手动检查已有来源</button><a class="btn ghost" href="#/receipts">执行回执</a></details>`;

}



/* ---------------- 关注网站 ---------------- */



function healthCell(s) {

  const map = {

    ok: ['ok', '正常'],

    warn: ['warn', '需留意'],

    error: ['bad', '检查失败'],

    stale: ['warn', '超期未检查'],

    never: ['bad', '从未成功'],

    disabled: ['idle', '已停用'],

  };

  const [cls, txt] = map[s.health] || ['idle', s.health];

  return `<span class="health ${cls}"><span class="dot ${cls === 'ok' ? '' : cls === 'bad' ? 'bad' : cls === 'warn' ? 'warn' : 'idle'}"></span>${txt}</span>`;

}



function sourceExtraction(s){
 const x=s.extraction;if(!x)return '<p class="hintline">尚未解析 · 点击立即检查读取公告</p>';
 if(x.status==='fetching')return '<p class="hintline" role="status">正在首次读取与解析…</p>';
 if(x.status==='authorization_required')return '<p class="hintline">等待确认网站读取授权</p>';
 if(x.status==='failed')return '<p class="source-error">本次解析未完成：'+esc(x.error)+'</p>';
 const items=x.items||[];return '<details class="source-extraction"><summary>'+esc(items.length?'已提取 '+items.length+' 条公告 / 机会':'已读取，暂未识别到明确公告')+'</summary><p class="hintline">'+esc(x.note||'')+' · '+dtime(x.at)+'</p>'+items.map(n=>'<div class="source-notice"><a href="'+TODAY_UI.url(n.url)+'" target="_blank" rel="noopener">'+esc(n.title)+'</a><small>'+esc(n.kinds?.join(' / ')||'公告')+' · '+esc(n.publishedAt||'日期未注明')+' · '+esc(n.opportunityLabel||'开放状态待核实')+' · '+(n.bodyRead?'已读取本页正文':'列表信息，详情待核实')+'</small></div>').join('')+'</details>';
}
function sourceRow(s) {
 const modeBadge=s.mode==='demo'?'<span class="badge neutral">演示</span>':s.mode==='test'?'<span class="badge medium">测试</span>':s.network&&s.network!=='public'?`<span class="badge medium">${esc(NET_LABEL[s.network]||'非公网')}地址</span>`:'<span class="badge brand">公网</span>';
 const host=String(s.url||'').replace(/^https?:\/\//,'').split('/')[0];
 return `<tr><td><div class="source-name">${esc(s.name)} ${modeBadge}</div><div class="source-host">${esc(host)}</div>${s.lastError?`<div class="source-error">${esc(s.lastError)}</div>`:''}</td><td class="source-category">${esc(s.category||'—')}</td><td class="num">${s.intervalMinutes} 分钟</td><td class="num">${s.lastSuccessAt?dtime(s.lastSuccessAt):'未成功读取'}</td><td>${healthCell(s)}</td><td><div class="source-actions"><button class="btn sm" data-act="check" data-id="${esc(s.id)}">立即检查</button><details class="source-more" data-ui-label="管理"><summary>网站设置</summary><div class="source-manage"><p class="source-full-url">${esc(s.url)}</p><p>${esc(s.category||'未分类')}</p><button class="btn sm" data-act="edit-source" data-id="${esc(s.id)}">编辑网站</button><button class="btn sm" data-act="toggle-source" data-id="${esc(s.id)}" data-enabled="${s.enabled}">${s.enabled?'暂停关注':'恢复关注'}</button><button class="btn sm ghost" data-act="del-source" data-id="${esc(s.id)}" data-name="${esc(s.name)}">删除网站</button></div></details></div></td></tr><tr class="source-announcement-row"><td colspan="6">${sourceExtraction(s)}</td></tr>`;
}

const STREAK_LABEL = {

  unchanged: '无变化',
  read_pending: '已读到正文，变化待核对',

  changed: '有变化',

  baseline: '建基线',

  failed: '检查失败',

  pending: '待检查',

};



// 地址实际所在的网络。标签（mode）是我们自己打的，网络性质是事实 —— 两者不能混。

const NET_LABEL = { loopback: '本机', private: '内网', public: '公网', unknown: '未知' };



function realSourcePanel() {

  const r = S._realSources;

  if (!r) return '';

  const list = (r.sources || []).filter((s) => s.enabled !== false);

  if (!list.length) return '';

  const sum = r.summary || {};

  const cell = (s) => {

    const bar = (s.recent || [])

      .map(

        (x) =>

          `<i class="streakbar-i ${x.tag}" title="${esc(dtime(x.at))}｜${esc(STREAK_LABEL[x.tag] || x.tag)}${

            x.httpStatus ? `｜HTTP ${x.httpStatus}` : ''

          }${x.bytes ? `｜${x.bytes} 字节` : ''}"></i>`

      )

      .join('');

    const lastRun = (s.recent || [])[(s.recent || []).length - 1];

    return `<div class="realcard">

      <div class="realcard-top">

        <div style="min-width:0">

          <div class="realname">${esc(s.name)}<span class="badge brand">${esc(NET_LABEL[s.network] || '公网')}</span></div>

          <div class="mono realurl">${esc(s.url)}</div>

        </div>

        <div class="realstreak">

          <b>${s.unchangedStreak || 0}</b><span>连续未变化</span>

        </div>

      </div>

      ${

        bar

          ? `<div class="streakbar">${bar}</div>

        <div class="streaklegend">左 → 右为时间顺序　

          <span><i class="streakbar-i unchanged"></i>哈希一致</span>

          <span><i class="streakbar-i changed"></i>有变化</span>

          <span><i class="streakbar-i baseline"></i>建基线</span>

          <span><i class="streakbar-i failed"></i>抓取失败</span>

        </div>`

          : `<div class="hintline">还没有回执：它还没被检查过，或刚加入。</div>`

      }

      <div class="realmeta">

        累计检查 <b>${s.checkCount || 0}</b> 次

        ${s.lastHttpStatus ? `· 最近 HTTP ${s.lastHttpStatus}` : ''}

        ${s.lastBytes ? `· ${s.lastBytes} 字节` : ''}

        ${s.lastFetchMs != null ? `· ${s.lastFetchMs} ms` : ''}

        ${s.lastSuccessAt ? `· 上次成功 ${dtime(s.lastSuccessAt)}` : ''}

      </div>

      ${

        s.snapshot

          ? `<div class="hintline">本机存着它的原文快照：${dtime(s.snapshot.at)}，${s.snapshot.chars} 字 · <span class="mono">${esc(

              s.snapshot.file

            )}</span></div>

          <div class="snapquote">${esc(s.snapshot.excerpt || '')}</div>`

          : ''

      }

      <div class="realactions">

        <button class="btn sm" data-act="check" data-id="${esc(s.id)}">当场再检查一次</button>

        ${

          lastRun

            ? `<a class="btn sm ghost" href="#/receipts/${esc(lastRun.runId || '')}">看最近这条回执</a>`

            : ''

        }

      </div>

    </div>`;

  };



  // 证据最强的两个放在最前面："连续未变化"最多的，才是最有说服力的对照

  const sorted = [...list].sort((a, b) => (b.unchangedStreak || 0) - (a.unchangedStreak || 0));

  const head = sorted.slice(0, 2);

  const rest = sorted.slice(2);

  return `<div class="panel">

    <div class="panel-head">

      <h3>真实公网源对照</h3>

      <span class="hint">${list.length} 个不受我们控制的站点 · 累计 ${sum.totalChecks || 0} 次真实抓取</span>

    </div>

    <div class="panel-body">

      <div class="hintline" style="margin-bottom:12px">

        演示页是本机可改写的受控源，所以还要另一半证据：这些站点和我们无关，每次都用真实 HTTP 抓取，

        <b>只有正文哈希一致才记为"无变化"</b>；抓到的原文快照留在本机，可以逐字核对。

      </div>

      ${head.map(cell).join('')}

      ${

        rest.length

          ? `<div class="realmores">

        <div class="realmores-k">其余 ${rest.length} 个真实来源（同样是真实抓取，未展开快照）</div>

        ${rest

          .map(

            (s) => `<div class="realmini">

            <span class="realmini-name">${esc(s.name)}</span>

            <span class="mono realmini-url">${esc(s.url)}</span>

            <span class="realmini-num">连续 ${s.unchangedStreak || 0} 次未变化</span>

            <span class="hintline">${s.lastHttpStatus ? `HTTP ${s.lastHttpStatus} · ` : ''}${

              s.lastBytes ? `${s.lastBytes} B · ` : ''

            }累计 ${s.checkCount || 0} 次</span>

          </div>`

          )

          .join('')}

      </div>`

          : ''

      }

      ${

        (r.excluded || []).length

          ? `<div class="hintline" style="margin-top:10px">另有 ${(r.excluded || []).length} 个源未计入对照：${(r.excluded || [])

              .map((x) => `${esc(x.name)}（${esc(x.reason)}）`)

              .join('；')}。它的失败记录仍在下面的来源列表里。</div>`

          : ''

      }

      <div class="hintline" style="margin-top:8px">数字取自本地回执文件 <span class="mono">data/receipts/*.jsonl</span>，每行一次真实抓取，不是界面上的装饰。</div>

    </div>

  </div>`;

}



/* ---------------- 站点识别结果面板（"央视网" → 可监控地址） ---------------- */



function resolveRow(c) {

  const p = c.probe || null;

  const level = (c.verdict && c.verdict.level) || (p && p.ok ? 'ok' : 'bad');

  const meta = [];

  if (p && p.httpStatus) meta.push(`HTTP ${p.httpStatus}`);

  if (p && p.ok) meta.push(`${p.chars} 字`);

  if (p && p.ms != null) meta.push(`${p.ms}ms`);



  let detail;

  if (!p) detail = '还没探测';

  else if (p.ok) detail = p.title ? `标题「${p.title.slice(0, 30)}」` : '标题为空';

  else detail = p.error || '打不开';



  const action =

    RESOLVE.adding === c.url

      ? '<span class="badge neutral">加入中…</span>'

      : c.exists

        ? '<span class="badge opp">监控中</span>'

        : !p || !p.ok

          ? '<span class="badge high">不可添加</span>'

          : `<button class="btn sm primary" data-act="resolve-add" data-url="${esc(c.url)}" data-name="${esc(c.name)}"${

              c.recommended ? ' title="内置目录推荐项"' : ''

            }>加入</button>`;



  return `<div class="resolve-row ${esc(level)}">

    ${c.recommended ? '<span class="badge opp">推荐</span>' : '<span class="badge-dot"></span>'}

    <div class="resolve-main">

      <div class="resolve-name">${esc(c.name)}</div>

      <div class="mono resolve-url">${esc(c.url)}</div>

    </div>

    <div class="resolve-probe">

      <div>${esc(meta.join(' · '))}${level === 'warn' ? ` <span class="probe-warn">${esc((c.verdict && c.verdict.label) || '正文偏少')}</span>` : ''}</div>

      <div class="probe-detail">${esc(detail)}</div>

    </div>

    ${action}

  </div>`;

}



function resolvePanel() {

  const r = RESOLVE;

  if (!r) return '';



  if (r.loading) {

    return `<div class="resolve-box">${SIFT_WAIT.html(`正在查找「${r.query}」的官方页面并检测可读性`, '预计 8～20 秒', r.startedAt || Date.now(), '系统会逐个核实候选官网是否可访问、正文是否完整，请稍候。')}</div>`;

  }



  const kindLabel =

    { alias: '按站点名匹配', url: '按你给的网址', domain: '按域名处理', unknown: '没认出来' }[r.kind] || '';

  const rows = (r.candidates || []).map(resolveRow).join('');

  const sugs = (r.suggestions || []).length

    ? `<div class="resolve-sug">名字相近的还有：${r.suggestions

        .map((s) => `<button class="linkbtn" data-act="resolve-try" data-q="${esc(s.name)}">${esc(s.name)}</button>`)

        .join(' · ')}</div>`

    : '';



  return `<div class="resolve-box">

    <div class="resolve-head">

      <span class="resolve-q">${esc(r.query)}</span>

      <span class="resolve-kind">${esc(kindLabel)}</span>

      <span class="hint" style="margin-left:auto">${

        (r.candidates || []).length ? `探测 ${r.candidates.length} 个页面 · ${r.usable || 0} 个可添加` : ''

      }</span>

    </div>

    ${

      r.justAdded

        ? `<div class="resolve-done">已开始监控「${esc(r.justAdded.name)}」· ${esc(r.justAdded.outcome)}。

            <span>想换成别的栏目，在下面点「加入」即可。</span></div>`

        : ''

    }

    ${r.error ? `<div class="resolve-fail">${esc(r.error)}</div>` : ''}

    ${r.note ? `<div class="hintline" style="margin-bottom:8px">${esc(r.note)}</div>` : ''}

    ${rows}

    ${sugs}

    ${

      (r.candidates || []).length

        ? `<div class="hintline" style="margin-top:8px">

      探测数字是刚才真实抓取的结果，不是估计值。加入后还需要一次检查才会建立基线。

    </div>`

        : ''

    }

  </div>`;

}



/** 只重画识别面板，不整页重绘 —— 否则输入框里的字会被冲掉 */

function paintResolve() {

  const box = $('#src-resolve');

  if (box) box.innerHTML = resolvePanel();

}



async function doResolve(query, { autoAdd = true } = {}) {

  SRC_QUERY = query;

  const input = $('#src-url');

  if (input) input.value = query;

  RESOLVE = { query, loading: true, startedAt: Date.now(), candidates: [], note: '', suggestions: [] };

  paintResolve();

  try {

    const r = await api('/api/sources/resolve', { method: 'POST', body: JSON.stringify({ query }) });

    RESOLVE = r;

  } catch (e) {

    RESOLVE = {

      query,

      kind: 'unknown',

      candidates: [],

      usable: 0,

      note: '识别失败：' + e.message,

      suggestions: [],

    };

    paintResolve();

    return;

  }

  paintResolve();



  // 识别出明确目标就直接开始监控：用户输入"央视网"，意思是要盯它，不是要一份清单。

  // 只加推荐项，且只在它真的抓得通、之前没加过时才加 —— 不猜、不重复、不越权。

  if (!autoAdd) return;

  const auto = (RESOLVE.candidates || []).find((c) => c.recommended && c.probe && c.probe.ok && !c.exists);

  if (!auto) return;



  RESOLVE.adding = auto.url;

  paintResolve();

  try {

    const intervalMinutes = Number($('#src-interval')?.value) || 30;

    const s = await api('/api/sources', {

      method: 'POST',

      body: JSON.stringify({ url: auto.url, name: auto.name, intervalMinutes }),

    });

    const r = await api(`/api/sources/${s.id}/check`, { method: 'POST' });

    auto.exists = true;

    RESOLVE.justAdded = { name: auto.name, outcome: checkOutcome(r) };

    delete RESOLVE.adding;

    toast(`已开始监控「${auto.name}」· ${checkOutcome(r)}`);

    paintResolve();

    await refresh(); // 列表要能看到新源；RESOLVE 在模块级，重绘后面板还在

  } catch (e) {

    delete RESOLVE.adding;

    RESOLVE.error = '自动加入失败：' + e.message + '（可以在下面手动点「加入」）';

    paintResolve();

  }

}



function viewSources() {

  const st = S.status;

  const p = S.profile;

  const school=st.sources.filter(s=>s.mode==='production'&&s.schoolSource?.school===p.school&&s.enabled!==false);
  const retired=st.sources.filter(s=>s.mode==='production'&&s.schoolSource&&(s.schoolSource.school!==p.school||s.enabled===false));
  const real = st.sources.filter((s) => s.mode === 'production'&&!s.schoolSource);

  const probe = st.sources.filter((s) => s.mode === 'test');

  const demo = st.sources.filter((s) => s.mode === 'demo');

  const showDemo = S.demoMode !== false;

  const notify = st.notify || {};

  // 出问题的排最前面：用户打开这一页只想确认"有没有正常在盯"

  const failing = st.sources.filter((s) => s.enabled !== false && ['error', 'stale'].includes(s.health));



  // 添加来源放在最上面（T05）：新用户来这一页，第一件事通常是"加一个"，而不是读设置

  const addPanel = `

  <section class="panel add-source-hero" id="src-add-panel">

    <div class="panel-body">

      <div class="add-source-head">

        <h2>添加你想让 SIFT 盯着的网站</h2>

        <p>输入任意学校学院官网、大赛公告页或考证网站（输名称或直接贴网址都行），SIFT 会自动解析正文、按周期帮你盯变动。</p>

      </div>

      <div class="add-source-bar">

        <input type="text" id="src-url" class="add-source-input" value="${esc(SRC_QUERY)}"

          placeholder="例如：中山大学教务处、蓝桥杯官网，或直接粘贴 https://…">

        <label class="add-source-interval" title="自动检查频率"><span>每</span><input type="number" id="src-interval" value="${S.settings.intervalMinutes}" min="1"><span>分钟</span></label>

        <button class="btn primary add-source-btn" data-act="add-source">解析并加入监控</button>

      </div>

      <div id="src-add-wait"></div>

      <div id="src-resolve">${resolvePanel()}</div>

    </div>

  </section>`;



  const checking = !!(S.status?.scheduler?.siteProgress?.running || WEBSITE_CHECK_REQUESTED);

  return `

  ${monitorHeader('sources')}



  ${addPanel}
  ${USER_PROFILE_UI.schoolNotice()}
  ${checking ? websiteProgress() : ''}
  ${school.length?`<section class="panel"><div class="panel-head"><h3>当前学校专属源 · ${esc(p.school)}</h3><span>${school.length} 个已监控栏目</span></div><div class="panel-body tight"><table class="source-table"><thead><tr><th>来源</th><th>类别</th><th>周期</th><th>上次成功</th><th>状态</th><th></th></tr></thead><tbody>${school.map(sourceRow).join('')}</tbody></table></div></section>`:''}
  ${retired.length?`<details class="panel"><summary>已暂停的旧学校来源 · ${retired.length}</summary><div class="panel-body tight"><table class="source-table"><tbody>${retired.map(sourceRow).join('')}</tbody></table></div></details>`:''}



  <div class="panel">

    <div class="panel-head">

      <h3>其他关注的网站</h3>

      <span class="hint">${real.length} 个真实来源${showDemo && demo.length ? ` · ${demo.length} 个演示来源` : ''}${probe.length ? ` · ${probe.length} 个故障演示` : ''}</span>

    </div>

    ${

      failing.length

        ? `<div class="panel-body" style="border-bottom:1px solid var(--hairline-2);padding-bottom:8px">

            <div class="conflict-strip tone-high" style="margin:0">

              <span class="cl">需要处理</span>

              <span>${failing.length} 个来源没在正常工作：${failing

                .slice(0, 3)

                .map((s) => `<b>${esc(s.name)}</b>`)

                .join('、')}${failing.length > 3 ? ` 等 ${failing.length} 个` : ''}。失败原因写在各行名称下面。</span>

            </div>

          </div>`

        : ''

    }

    <div class="panel-body tight">

      <div class="srcgroup"><h4>竞赛与其他公共来源</h4><span>学校专属通知源在上方单独显示</span></div>

      <table class="source-table">

        <thead><tr><th>来源</th><th>类别</th><th>周期</th><th>上次成功</th><th>状态</th><th></th></tr></thead>

        <tbody>${real.map(sourceRow).join('') || '<tr><td colspan="6" style="color:var(--muted)">还没有真实来源</td></tr>'}</tbody>

      </table>

    </div>



    <details class="fold-in">

      <summary>技术证据：连续未变化次数、HTTP 字节数、快照路径</summary>

      <div class="panel-body">

        ${

          probe.length

            ? `<div class="hintline" style="margin-bottom:8px">另有 ${probe.length} 个故障演示源（${probe

                .map((x) => esc(x.name))

                .join('、')}）：故意指向不存在的页面，用来验证"抓不到时如实报错"，不计入真实来源。</div>`

            : ''

        }

        ${realSourcePanel() || '<div class="hintline">还没有真实公网来源的技术证据。</div>'}

      </div>

    </details>



    ${

      showDemo && demo.length

        ? `<details class="fold-in">

      <summary>受控演示来源（${demo.length}）· 本机可改写的页面，用来验证检测链路</summary>

      <div class="panel-body tight">

        <table class="source-table">

          <thead><tr><th>来源</th><th>类别</th><th>周期</th><th>上次成功</th><th>状态</th><th></th></tr></thead>

          <tbody>${demo.map(sourceRow).join('')}</tbody>

        </table>

      </div>

    </details>`

        : showDemo

          ? ''

          : `<div class="panel-body" style="border-top:1px solid var(--hairline-2)"><div class="hintline" style="margin:0">演示来源已隐藏（演示模式关闭，数据仍保留，随时可恢复显示）。</div></div>`

    }

  </div>



  ${(() => {

    const disc = S._discovery || {};

    const pend = disc.pending || [];

    const auto = disc.autoAdded || [];

    const seeds = disc.seeds || [];

    return `<details class="panel fold">

    <summary><b>让它自己找新来源</b><span class="hint">按你的侧写推荐同站点的栏目，你点了才加入</span></summary>

    <div class="panel-head">

      <h3>根据你的侧写，这些栏目可能值得盯</h3>

      <span class="hint">${disc.at ? `上次整理 ${rel(disc.at)}` : '还没整理过'}</span>

      <div class="form-row" style="margin:0 0 0 auto">

        <button class="btn sm" data-act="discover-run">让它再找一轮</button>

      </div>

    </div>

    <div class="panel-body">

      ${

        seeds.length

          ? `<div class="hintline" style="margin-bottom:8px">从你已经信得过的站点往外走一层：${seeds

              .map((x) => `<b>${esc(x.name)}</b>`)

              .join('、')}</div>`

          : `<div class="hintline" style="margin-bottom:8px">还没有真实公网来源可以做种子。先加一个你自己常看的院系官网，它才能往外走。</div>`

      }

      ${

        auto.length

          ? `<div class="disc-auto">

          <div class="disc-k">已按侧写自动加入（可撤销）</div>

          ${auto

            .map(

              (a) => `<div class="disc-row">

              <span class="badge opp">自动</span>

              <span class="disc-name">${esc(a.name)}</span>

              <span class="mono disc-url">${esc(a.url)}</span>

              <button class="btn sm" data-act="del-source" data-id="${esc(a.id)}" data-name="${esc(a.name)}">撤销</button>

            </div>`

            )

            .join('')}

        </div>`

          : ''

      }

      ${

        pend.length

          ? `<div class="disc-k" style="margin-top:10px">等你确认（${pend.length}）</div>

        ${pend

          .map(

            (c) => `<div class="disc-row">

            <span class="badge ${c.confidence === 'medium' ? 'medium' : 'neutral'}">${

              c.confidence === 'medium' ? '较可能' : '待定'

            }</span>

            <span class="disc-name">${esc(c.name)}</span>

            <span class="mono disc-url">${esc(c.url)}</span>

            <span class="disc-why">${esc(c.why || '')}${

              c.probe && c.probe.ok ? ` · 可解析 ${c.probe.chars} 字` : ''

            }</span>

            <button class="btn sm primary" data-act="discover-accept" data-url="${esc(c.url)}" data-name="${esc(c.name)}">加入</button>

            <button class="btn sm ghost" data-act="discover-dismiss" data-url="${esc(c.url)}">忽略</button>

          </div>`

          )

          .join('')}`

          : `<div class="hintline">${disc.at ? '没有新的候选了。' : '让它找一轮，看看同域里还有哪些栏目。'}</div>`

      }

      <div class="hintline" style="margin-top:10px">${

        S.policy && S.policy.discoveryAutoAdd

          ? `自动加入的口径：${esc(disc.rule || '同域直链 + 栏目名明确 + 探测到正文 + 与侧写相关，四条全中，单轮最多 3 个。')}`

          : '筛选口径：同站点直链 + 栏目名明确（通知/竞赛/教务/奖助）+ 探测到正文 ≥200 字 + 与你的侧写相关。符合的会出现在「等你确认」里，<b>你点了才加入</b>，程序不会自己加。'

      }</div>

    </div>

  </details>`;

  })()}



  <details class="panel fold">

    <summary><b>提醒通道</b><span class="hint">${notify.available === true ? '当前可用' : notify.available === false ? '当前不可用，收不到推送' : '探测中'}</span></summary>

    <div class="panel-head"><h3>提醒通道</h3><span class="hint">高风险发现靠它送达，而不是靠你打开本页</span></div>

    <div class="panel-body">

      <dl class="kv">

        <dt>当前通道</dt>

        <dd>${

          notify.available === true

            ? `<span class="badge opp">可用</span> ${esc(notify.label || '')}${notify.note ? `<div class="hintline">${esc(notify.note)}</div>` : ''}`

            : notify.available === false

              ? `<span class="badge high">不可用</span> ${esc(notify.reason || notify.label || '')}<div class="hintline">不可用时发现仍会生成，但只在本页显示，你不在电脑前收不到。</div>`

              : `<span class="badge neutral">探测中</span>`

        }</dd>

        <dt>立即提醒条件</dt>

        <dd>风险等级 = 高，且置信度 ≥ ${Math.round(((S.settings.notify?.minConfidence ?? 0.6) * 100))}% 时立即推送；机会类进「待确认」，低风险进摘要。<span class="hintline">同一条发现只推送一次；推送结果会写进执行回执的 notify 阶段。</span></dd>

      </dl>

      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">

        <button class="btn" data-act="notify-test">发一条测试通知</button>

        <button class="btn" data-act="toggle-notify">${st.notifyEnabled ? '关闭桌面通知' : '开启桌面通知'}</button>

      </div>

    </div>

  </details>



  <details class="panel fold">

    <summary><b>检查周期与自动扩展</b><span class="hint">低频设置，改一次就够</span></summary>

    <div class="panel-head"><h3>监控设置</h3></div>

    <div class="panel-body">

      <div class="grid2">

        <div class="field">

          <label>全局默认检查周期（分钟）</label>

          <div class="form-row" style="margin:0">

            <input type="number" id="global-interval" value="${S.settings.intervalMinutes}" min="1" max="1440" style="width:110px">

            <button class="btn sm" data-act="save-interval">保存</button>

          </div>

          <div class="hintline">新建来源默认使用这个周期；单个来源可以单独设置。</div>

        </div>

        <div class="field">

          <label>演示模式</label>

          <div class="form-row" style="margin:0">

            <button class="btn sm" data-act="toggle-demo">${showDemo ? '关闭（只显示真实来源）' : '开启（显示演示来源）'}</button>

          </div>

          <div class="hintline">演示来源不会被删除，只是不在列表里出现。比赛材料里"真实"与"演示"应当分开计数。</div>

        </div>

        <div class="field">

          <label>发现新来源时</label>

          <div class="form-row" style="margin:0">

            <button class="btn sm" data-act="toggle-auto-add">${

              (S.settings && S.settings.discovery && S.settings.discovery.autoAdd) ? '当前：高置信自动加入（点此改为只推荐）' : '当前：只推荐，等你确认（点此开启自动加入）'

            }</button>

          </div>

          <div class="hintline">

            ${(S.settings && S.settings.discovery && S.settings.discovery.autoAdd)

              ? '现在是开着：填好关注背景后，它会自己去找同站点里可能相关的栏目，四条全中才加，单轮最多 3 个。加错了在上面「已按侧写自动加入」里一键撤销。'

              : '现在是关着（默认）：它仍会自己去找候选，但只放进「等你确认」，<b>你点了才加入</b>，程序不会自己扩大监控范围。想让它自动加，点上面的按钮。'}

          </div>

        </div>

      </div>

    </div>

  </details>



  ${USER_PROFILE_UI.summary(p)}



  ${

    showDemo

      ? `<details class="panel fold">

    <summary><b>演示模式 · 制造一次变化</b><span class="hint">只在演示 / 录屏时用</span></summary>

    <div class="panel-head"><h3>演示模式 · 制造一次变化</h3><span class="badge medium" style="margin-left:auto">仅演示时使用</span></div>

    <div class="panel-body">

      <p style="margin:0 0 10px;font-size:12.8px;color:var(--ink-2)">

        点击后，本机会真实改写演示源页面（一个真实的 HTTP 页面），调度器下一次检查时会抓到真实的字节差异。

        <b>这不是伪造监控结果</b> —— 页面内容确实变了，抓取、比对、关联、判断全部真实执行，只是源是受控的。

        关闭上面的「演示模式」开关可以整块隐藏。

      </p>

      <div class="form-row" style="margin:0">

        <select id="demo-page">

          <option value="notice">职规赛补充通知（截止日期 + 材料要求）</option>

          <option value="contest">竞赛公告栏（新机会）</option>

          <option value="news">学院新闻（负例：无关变化）</option>

          <option value="card">一卡通通知（无本地资料对照）</option>

        </select>

        <button class="btn" data-act="demo-publish">改写并立即检查</button>

      </div>

    </div>

  </details>`

      : ''

  }`;

}



/* ---------------- 执行回执 ---------------- */



const runStatusLabel = {

  baseline: ['neutral', '建立基线'],

  unchanged: ['neutral', '无变化'],
  read_pending: ['medium','已读到正文，变化待核对'],

  changed: ['opp', '发现变化'],

  change_not_substantive: ['neutral', '判定非实质'],

  duplicate_change: ['neutral', '重复变化（已去重）'],

  fetch_failed: ['high', '抓取失败'],

  parse_incomplete: ['medium', '解析不完整'],

};



let receiptsTab = 'all'; // all | filtered



// 本地资料页的检索状态（搜索词 + 当前页数据）。放模块级，避免每次刷新丢输入。

let LOCAL = { q: '', items: null, total: 0 };



function viewReceipts() {

  const st = S.status;

  const filtered = S.filtered || [];

  const list = S.receipts || [];



  const tabs = `<div class="tabs">

    <button class="${receiptsTab === 'all' ? 'on' : ''}" data-act="rc-tab" data-tab="all">检查记录</button>

    <button class="${receiptsTab === 'filtered' ? 'on' : ''}" data-act="rc-tab" data-tab="filtered">

      已过滤的变化${filtered.length ? `（${filtered.length}）` : ''}

    </button>

  </div>`;



  const filteredPanel = `

  <div class="panel">

    <div class="panel-head"><h3>被判定为"非实质变化"的记录</h3><span class="hint">不打扰你，但不藏起来</span></div>

    <div class="panel-body" style="padding-bottom:2px">

      <p style="margin:0;font-size:12.8px;color:var(--ink-2)">

        AI 认为这些变化与你无关，所以没有生成发现、没有推送提醒。但<b>差异原文和判断理由都留着</b>——

        如果你觉得它判错了，可以点"我认为这条重要"，它会立刻变成一条待处理发现。

      </p>

    </div>

    ${

      filtered.length

        ? `<div class="panel-body tight" style="border-top:1px solid var(--hairline-2)">

        ${filtered

          .map(

            (r) => `<div style="padding:12px 14px;border-bottom:1px solid var(--hairline-2)">

          <div class="card-top" style="margin-bottom:4px">

            <span class="badge neutral">已过滤</span>

            <span class="card-meta" style="margin-left:auto">${esc(r.sourceName)} · ${dtime(r.startedAt)}</span>

          </div>

          ${

            (r.hunks || []).length

              ? `<div class="diffbox" style="border:1px solid var(--hairline-2);border-radius:6px;overflow:hidden">

                  <div class="before"><span class="difflabel">新增的原文（被过滤）</span>${esc(

                    (r.hunks[0].added || []).join('\n') || '（无新增，只有减少）'

                  )}</div>

                  <div class="after"><span class="difflabel">消失的原文</span>${esc(

                    (r.hunks[0].removed || []).join('\n') || '（无）'

                  )}</div>

                </div>`

              : '<div class="hintline">这条记录没有保存差异原文（早期版本的回执）</div>'

          }

          <div style="margin-top:6px;font-size:12.5px;color:var(--ink-2)"><b>判断理由：</b>${esc(r.aiReason || '（未记录）')}</div>

          <div style="margin-top:8px;display:flex;gap:8px;align-items:center">

            <button class="btn sm" data-act="restore" data-run="${esc(r.runId)}">我认为这条重要</button>

            <a class="btn sm ghost" href="#/receipts/${esc(r.runId)}">查看完整回执</a>

            ${r.restoredFindingId ? '<span class="badge opp">已捞回</span>' : ''}

          </div>

        </div>`

          )

          .join('')}

      </div>`

        : '<div class="panel-body" style="color:var(--muted);font-size:13px">暂无被过滤的变化记录。</div>'

    }

  </div>`;



  const allPanel = `

  <div class="panel">

    <div class="panel-head"><h3>检查记录</h3><span class="hint">最近 ${list.length} 条，含每轮汇总</span></div>

    <div class="panel-body tight">

      <table>

        <thead><tr><th>时间</th><th>来源</th><th>触发</th><th>结果</th><th>变化</th><th>发现</th><th>通知</th><th>模型</th><th></th></tr></thead>

        <tbody>

        ${list

          .map((r) => {

            const isBatch = r.status === 'batch' || r.kind === 'batch';

            const [cls, txt] = isBatch ? ['brand', '本轮汇总'] : runStatusLabel[r.status] || ['neutral', r.status];

            return `<tr${isBatch ? ' style="background:var(--surface-2)"' : ''}>

            <td class="num">${dtime(r.startedAt)}</td>

            <td>${esc(r.sourceName)}${r.catchUp ? ' <span class="badge medium">补检</span>' : ''}</td>

            <td class="num">${r.trigger === 'manual' ? '手动' : '定时'}</td>

            <td><span class="badge ${cls}">${txt}</span></td>

            <td class="num">${

              r.addedCount || r.removedCount

                ? `<span style="color:#2f6b4f">+${r.addedCount || 0}</span> / <span style="color:#ae3b2a">-${r.removedCount || 0}</span>`

                : '—'

            }</td>

            <td class="num">${r.findings || 0}</td>

            <td class="num">${

              r.notify

                ? r.notify.ok

                  ? '<span class="health ok">已推送</span>'

                  : '<span class="health bad">失败</span>'

                : '—'

            }</td>

            <td class="num">${r.aiUsed ? esc(r.aiModel || '') : '未调用'}</td>

            <td style="text-align:right"><a class="btn sm" href="#/receipts/${esc(r.runId)}">详情</a></td>

          </tr>`;

          })

          .join('')}

        </tbody>

      </table>

    </div>

  </div>`;



  return `${SYSTEM_UI.header('receipts')}

  <div class="statusbar" style="margin-bottom:16px">

    <div class="sb-cell"><span class="sb-k">持续监控</span><span class="sb-v">${st.counts.monitoringSince ? dur(Date.now() - Date.parse(st.counts.monitoringSince)) : '运行中'}</span></div>

    <div class="sb-cell"><span class="sb-k">官网核对</span><span class="sb-v">${st.counts.checks ?? st.counts.runs} 次</span></div>

    <div class="sb-cell"><span class="sb-k">整轮巡检</span><span class="sb-v">${st.counts.batches ?? 0} 轮</span></div>

    <div class="sb-cell"><span class="sb-k">已过滤噪音</span><span class="sb-v dim">${filtered.length} 条</span></div>

  </div>

  <div class="tabs">

    <button class="${receiptsTab === 'all' ? 'on' : ''}" data-act="rc-tab" data-tab="all">巡检记录</button>

    <button class="${receiptsTab === 'filtered' ? 'on' : ''}" data-act="rc-tab" data-tab="filtered">已过滤变化${filtered.length ? `（${filtered.length}）` : ''}</button>

    <a class="btn sm ghost" href="#/ai-review" style="margin-left:auto">AI 核对记录与工具 →</a>

  </div>

  ${receiptsTab === 'filtered' ? filteredPanel : allPanel}`;

}



function viewReceipt(runId) {

  const detail = S._receiptDetail;

  // The recent index is capped; a direct receipt link can refer to older JSONL evidence.
  const r = S.receipts.find((x) => x.runId === runId) || (detail?.runId===runId?detail:null);

  if (!r) return emptyBox('找不到这条回执', '');

  const [cls, txt] = runStatusLabel[r.status] || ['neutral', r.status];

  const d = detail && detail.runId === runId ? detail : null;

  if(d?.type==='watch_check')return `<div class="page-head"><div><h1 class="page-title">事务官网核对回执</h1><p>${esc(d.title||d.itemKey)} · ${esc(d.status==='changed'?'发现正文变动':d.status==='baseline'?'首次读取，已建立基线':d.status==='fetch_failed'?'本次读取未完成':'本次正文未变化')}</p></div><a class="btn" href="#/workbench">返回今天要做</a></div><section class="panel"><div class="panel-body">${d.error?`<p>${esc(SYSTEM_UI.errorText(d.error.message))}</p><details><summary>具体原因</summary><pre>${esc(d.error.message)}</pre></details>`:''}${d.change?`<div class="watch-change-diff"><div><small>原状态</small><p>${esc(d.change.before)}</p></div><span>→</span><div><small>新变动</small><p>${esc(d.change.after)}</p></div></div>`:''}${TODAY_UI.url(d.url)?`<a class="btn" href="${TODAY_UI.url(d.url)}" target="_blank" rel="noopener">查看官网原文</a>`:''}<p class="hintline">${esc(d.startedAt)} → ${esc(d.endedAt)} · 本次使用正文差异比较，未调用AI。</p></div></section>`;
  if(d?.type==='school_discovery')return `<div class="page-head"><div><h1 class="page-title">学校官网寻源回执</h1><p>${esc(d.school||'')} · ${esc(d.status)}</p></div><a class="btn" href="#/sources">返回关注网站</a></div><section class="panel"><div class="panel-body">${d.error?`<p>${esc(d.error.message)}</p>`:''}<p>已接入 ${Number(d.connected)||0} 个；本次新增 ${Number(d.added)||0} 个。</p>${(d.sources||[]).map(s=>`<p>${esc(s.name)} · HTTP ${esc(s.httpStatus)} · ${esc(s.chars)}字<br><a href="${TODAY_UI.url(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a></p>`).join('')}${(d.missing||[]).map(s=>`<p>${esc(s.label)}：${esc(s.reason)}</p>`).join('')}</div></section>`;

  if(d?.type==='source_retry_batch')return `<div class="page-head"><div><h1 class="page-title">失败来源重试回执</h1><div class="page-sub">${esc(runId)} · ${clock(d.startedAt)} → ${clock(d.endedAt)}</div></div><a class="btn" href="#/workbench">返回今天要做</a></div><div class="panel"><div class="panel-body">${TODAY_UI.retry({...d,id:null})}</div></div>`;

  return `

  <div class="detail-head">

    <div class="crumb"><a href="#/receipts">执行回执</a> / <span class="mono">${esc(runId)}</span></div>

    <h1 class="detail-title" style="font-size:20px">${esc(r.sourceName)}</h1>

    <div class="detail-tags">

      <span class="badge ${cls}">${txt}</span>

      <span class="badge neutral">${r.trigger === 'manual' ? '手动触发' : '定时触发'}</span>

      <span class="badge neutral">PID ${d?.pid ?? '—'}</span>

      <span class="badge neutral">${d?.aiProvider ? esc(d.aiModel || d.aiProvider) : '未调用模型'}</span>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>本次任务</h3></div>

    <div class="panel-body">

      <dl class="kv">

        <dt>开始 / 结束</dt><dd>${clock(r.startedAt)} → ${clock(r.endedAt)}</dd>

        <dt>目标地址</dt><dd class="mono">${esc(d?.sourceUrl || '')}</dd>

        <dt>HTTP / 体积</dt><dd>${d?.httpStatus ?? '—'} · ${d?.bytes ? d.bytes + ' B' : '—'} · 可解析正文 ${d?.parseChars ?? '—'} 字</dd>

        <dt>是否变化</dt><dd>${d?.changed == null ? '未进入比较' : d.changed ? `是（新增 ${d.addedCount} 行 / 移除 ${d.removedCount} 行）` : '否'}</dd>

        <dt>AI 判断</dt><dd>${d?.aiProvider ? `${esc(d.aiProvider)} · ${esc(d.aiModel || '')}${d.aiDegraded ? '（降级）' : ''}${d.aiError ? ' · ' + esc(d.aiError) : ''}` : '未调用'}</dd>

        <dt>失败原因</dt><dd>${d?.error ? `<span style="color:var(--high)">${esc(d.error.kind)}：${esc(d.error.message)}</span>` : '无'}</dd>

        ${d?.aiReason ? `<dt>为何不算实质变化</dt><dd>${esc(d.aiReason)}</dd>` : ''}

      </dl>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>逐步过程</h3></div>

    <div class="panel-body tight">

      <ul class="timeline">

        ${(d?.phases || []).map((p) => `<li><span class="t">${clock(p.at)}</span><span class="ph">${esc(p.phase)}</span><span class="nt">${esc(p.note)}</span></li>`).join('') || '<li style="grid-column:1/-1;color:var(--muted)">加载中…</li>'}

      </ul>

    </div>

  </div>



  ${

    d?.hunks?.length

      ? `<div class="panel">

      <div class="panel-head"><h3>差异原文</h3><span class="hint">${d.hunks.length} 处变更块</span></div>

      ${d.hunks

        .map(

          (h, i) => `<div class="diffbox">

          <div class="before"><span class="difflabel">变更块 ${i + 1} · 消失的原文</span>${esc((h.removed || []).join('\n') || '（无）')}</div>

          <div class="after"><span class="difflabel">变更块 ${i + 1} · 新出现的原文</span>${esc((h.added || []).join('\n') || '（无）')}</div>

        </div>`

        )

        .join('')}

    </div>`

      : ''

  }



  ${

    d?.findings?.length

      ? `<div class="panel"><div class="panel-head"><h3>本次产出的发现</h3></div><ul class="filelist">

      ${d.findings.map((f) => `<li><div class="fname">${esc(f.title)}<span class="badge ${f.severity}">${sevLabel[f.severity]}</span></div>

      <div class="freason"><a href="#/finding/${esc(f.id)}" style="color:var(--brand)">查看详情 →</a></div></li>`).join('')}

    </ul></div>`

      : ''

  }`;

}



/* ---------------- 本地资料 ---------------- */



function fmtNum(n) {

  const v = Number(n) || 0;

  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

}



/**

 * B16：本地资料的展示口径。

 * 判断时用的是"全盘索引 + 升级前的目录索引"合并去重后的文件；

 * 只展示全盘数会出现"页面说 0 份可读，其实刚拿其中一份对过冲突"。

 */

function localDocs() {

  const L = S.localStats || {};

  return {

    count: L.mergedCount != null ? L.mergedCount : L.docCount || 0,

    scanOnly: L.docCount || 0,

    legacy: L.legacyCount || 0,

    hasLegacy: !!L.hasLegacy,

  };

}



/* ---------------- 索引状态：一处判断，三处引用 ----------------

 * 之前工作台、本地资料、索引设置各写一套，只看 lastScanAt 就说"索引就绪"。

 * 但那个时间戳只证明"某次开始过"：中断、手动停止、进程被结束后都没有结束标记，

 * 页面上仍显示"就绪"，用户会以为这台电脑这一轮已经查过了。

 */

const SCAN_STATE = {

  running: { label: '正在索引', tone: 'medium' },

  done: { label: '上次已完成', tone: 'opp' },

  stopped: { label: '已停止', tone: 'neutral' },

  interrupted: { label: '上次中断', tone: 'medium' },

  unknown: { label: '状态未知', tone: 'neutral' },

  never: { label: '尚未开始', tone: 'neutral' },

};



/** @returns {{key:string,label:string,tone:string,at:string|null,last:string|null,scan:object}} */

function scanStatus() {

  const scan = S.scan || {};

  const last = scan.lastState || null;

  let key;

  if (scan.running) key = 'running';

  else if (!scan.lastScanAt) key = 'never';

  else if (last === 'done') key = 'done';

  else if (last === 'stopped' || last === 'cancelled') key = 'stopped';

  else if (last === 'interrupted') key = 'interrupted';

  // lastState='running' 但进程已不在，或老库根本没这个字段：说不清就是说不清

  else key = 'unknown';

  const meta = SCAN_STATE[key];

  return { key, label: meta.label, tone: meta.tone, at: scan.lastScanAt || null, last, scan };

}



/** 状态后面那句解释：为什么不能凭时间戳说"已完成" */

function scanStatusNote(s = scanStatus()) {

  if (s.key === 'running') return '这一轮还没跑完，下面的数字是进行中的，不是最终结果。';

  if (s.key === 'never') return '还没在这台电脑上跑过索引。';

  if (s.key === 'done') return `上次跑完是 ${rel(s.at)}。`;

  if (s.key === 'stopped') return `上次是手动停止的（${dtime(s.at)}）：停在那之后的部分没有登记，也不会自动补。`;

  if (s.key === 'interrupted') return `上次没有跑完（${dtime(s.at)} 中断）：已登记的部分保留着，下次接着用。`;

  return `有 ${dtime(s.at)} 的记录，但没留下"跑完"的标记 —— 只能说明那时开始过，不能说明这台电脑这一轮完成了。`;

}



/** 数字统一出口：取不到就写"—"，不拿 0 冒充"没有" */

const numOr = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : fmtNum(n));



/**

 * 库里登记的目录，当前系统格式对不上的有几条。

 * 只比路径写法（Windows 的 C:\ / \\NAS 与 posix 的 /），不去猜文件是否存在 ——

 * 前端没有资格判断磁盘，也不该因为格式不同就宣布"这是别人的库"。

 * @returns {number|null} null = 平台信息缺失，无从判断

 */

function foreignPathCount() {

  const platform = S.platform || '';

  if (!platform) return null;

  const paths = [];

  for (const d of [...(S.dirs || []), ...(S.focusDirs || []), ...((S.scan && S.scan.focusDirs) || [])]) {

    const p = typeof d === 'string' ? d : d && d.path;

    if (p) paths.push(String(p));

  }

  const winStyle = (p) => /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\');

  const posixStyle = (p) => p.startsWith('/');

  const mineWin = platform === 'win32';

  let n = 0;

  for (const p of new Set(paths)) {

    if (mineWin ? posixStyle(p) : winStyle(p)) n++;

  }

  return n;

}



/**

 * 本地资料工作区（T04）：左选范围、中看列表、右看摘要。

 * 数据只用现有接口：/api/library 已经带 category / deadline / excerpt，

 * 不新增文件读取接口，也不假装这里有完整磁盘树 —— 左栏的目录分组来自"已加载的结果"。

 */

function viewLocalWorkspace() {

 const status=scanStatus();

 return LOCAL_WORKSPACE_UI.render({library:LOCAL_LIBRARY,error:LOCAL_LIBRARY_ERROR,scan:{...(S.scan||{}),reading:S.localStats?.reading},filters:LOCAL_BROWSER,mediaData:LOCAL_MEDIA,mediaError:LOCAL_MEDIA_ERROR,mediaLoading:LOCAL_MEDIA_LOADING,scanLabel:status.label,scanNote:scanStatusNote(status),foreign:foreignPathCount(),recommendedDirs:S._recommendedDirs?.candidates||[],focusDirs:S.scan?.focusDirs||[]});

}



function viewLocal(arg) {

  return arg === 'settings' ? viewLocalSettings() : viewLocalWorkspace();

}



function viewLocalSettings() {

  const scan = S.scan || {};

  const job = scan.job || null;

  const running = !!scan.running;

  const p = S._persona || null;

  const exclusions = S.exclusions || [];

  const opts = scan.options || {};



  /* ---------- 1. 索引状态 ---------- */

  const ss = scanStatus();

  const stateBadge = `<span class="badge ${ss.tone}">${esc(ss.label)}</span>`;



  const volChips = (scan.volumes || [])

    .map(

      (v) =>

        `<span class="chip" title="${esc(v.path)}">${esc(v.label)} <span class="chip-dim">${esc(v.kind === 'root' ? '系统盘' : v.kind === 'drive' ? '磁盘' : '外接卷')}</span></span>`

    )

    .join('');



  // 扫描分两个阶段：先登记（walk），再抽正文（extract）。混成一个进度条会骗人。

  const phase = job && job.phase;

  const pct =

    phase === 'walk'

      ? 12

      : phase === 'extract'

        ? 20 + Math.round((job.pendingDone / Math.max(1, job.pendingTotal)) * 75)

        : 95;

  const progress = running && job

    ? `<div class="bar"><i style="width:${Math.min(100, pct)}%"></i></div>

       <div class="hintline" style="margin-top:6px">

         ${

           phase === 'walk'

             ? `第 1 步 · 正在登记文件：已发现 <b>${fmtNum(job.discovered)}</b> 个

                ${job.docFound ? `（其中文档 ${fmtNum(job.docFound)} 份）` : ''}`

             : `第 2 步 · 正在读正文：<b>${fmtNum(job.pendingDone)} / ${fmtNum(job.pendingTotal)}</b>

                （已抽取 ${fmtNum(job.extracted)} 份 ${job.reused ? `· 复用 ${fmtNum(job.reused)} 份` : ''}）`

         }

         ${job.errors ? `· <span style="color:var(--high)">${job.errors} 个位置无权限或读取失败</span>` : ''}

         <div class="mono" style="margin-top:3px;opacity:.75;word-break:break-all">${esc(job.currentPath || '…')}</div>

       </div>`

    : '';



  const scanNotes = [];

  // F01：这一行必须常驻、必须是真实数字。用户随时要知道"它现在在读多少"，

  // 并且下一句就告诉他怎么撤 —— 看得见是能力，撤得掉才是信任。

  scanNotes.push(

    `当前在读：<b>${fmtNum((scan.focusDirs || []).length)}</b> 个重点目录 / <b>${fmtNum(scan.docCount || 0)}</b> 份正文；` +

      `已登记 <b>${fmtNum(scan.manifestCount || 0)}</b> 个文件（只记路径，不读内容）。` +

      `想撤：删掉重点目录，或点下面的「停止索引」。`

  );

  if (job && job.capped) scanNotes.push('已达单次登记上限（25 万个文件），剩余部分未登记。可按目录排除后重扫。');

  if ((scan.unreadDocs || 0) > 0) {

    scanNotes.push(`有 ${fmtNum(scan.unreadDocs)} 份文件因配额已满<b>未读正文</b>（文档上限 ${fmtNum(scan.docQuota)}、文本上限 ${fmtNum(scan.textQuota)}）。`);

  }

  if (ss.key === 'interrupted') {

    scanNotes.push(`上次索引<b>没有跑完</b>（${rel(scan.interruptedAt || ss.at)} 中断）。已登记的部分保留着，下次会接着复用。`);

  }

  // F06：用户按的停止和"崩溃中断"必须分开说，否则他会以为程序不听话

  if (ss.key === 'stopped') {

    scanNotes.push('上次索引是<b>你亲手停止的</b>，不会自动重跑。想继续就点「开始索引」，它会接着复用已登记的部分。');

  }

  if ((scan.focusDirs || []).length === 0) {

    scanNotes.push('<b>还没有指定重点目录</b> —— 现在只登记文件名，一份正文都不会读。');

  }

  if (ss.key === 'done' || ss.key === 'stopped' || ss.key === 'interrupted') {

    scanNotes.push(`上次跑到：${dtime(ss.at)}，用时 ${fmtGap(scan.lastScanMs || 0)}。`);

  }

  if (ss.key === 'unknown') {

    scanNotes.push(`库里留着 ${dtime(ss.at)} 的时间戳，但<b>没有"跑完"的记录</b>（多半是进程被关掉）。这一条只能说明那时开始过。`);

  }

  if (ss.key === 'never') {

    scanNotes.push('还没有跑过索引。授权确认后它会自动开始；也可以点下面的按钮立刻开始。');

  }



  /* ---------- 2. 侧写 ---------- */

  const d = (p && p.draft) || (S.persona && S.persona.draft) || {};

  const conf = (p && p.confidence) || (S.persona && S.persona.confidence) || 'none';

  const confLabel =

    conf === 'high' ? '依据充分' : conf === 'medium' ? '部分字段可推断' : conf === 'low' ? '线索较少' : '暂无依据';



  // 侧写猜的学校和用户手填的不一致时，必须把两个都摆出来（P0-3）：

  // 静默显示一个错值，用户很难发现，而它会被拿去驱动自动拓展

  const mySchool = String((S.profile && S.profile.school) || '').trim();

  const guesses = (p && p.schoolGuess) || null;

  const hasDraft = !!(d.school || d.college || d.major || d.grade || d.className || (d.interests || []).length || guesses);



  const guessNote = guesses

    ? `<div class="conflict-strip" style="background:var(--mid-soft);border-color:#f0e3c4;color:#7a5a12">

        <span class="cl">学校没敢填</span>

        <span>只有 <b>${guesses.hits}</b> 份文件提到「${esc(guesses.value)}」，不足 5 份，可能只是下载来的教材或别人的资料。

        这一栏先空着 —— 你自己填一句就行，程序不会猜。</span>

      </div>`

    : '';



  const draftRows = [

    ['学校', d.school],

    ['学院', d.college],

    ['专业', d.major],

    ['年级', d.grade],

    ['班级', d.className],

  ]

    .filter(([, v]) => v)

    .map(([k, v]) => {

      if (k === '学校' && mySchool && v !== mySchool) {

        return `<div class="ps-row"><span class="ps-k">学校</span><span class="ps-v">

          你填的是 <b>${esc(mySchool)}</b>；侧写从文件名里读到的是 ${esc(v)}（依据见下）。

          <b>以你填的为准</b>，它不会覆盖你的设置。</span></div>`;

      }

      return `<div class="ps-row"><span class="ps-k">${k}</span><span class="ps-v">${esc(v)}</span></div>`;

    })

    .join('');



  const evidenceList = ((p && p.evidence) || []).length

    ? `<div class="ps-evidence">

        <div class="ps-ev-title">依据（每条都能点开源文件）</div>

        ${p.evidence

          .map(

            (e) => `<div class="ps-ev">

            <div class="ps-ev-head"><b>${esc(e.label)}</b> → ${esc(e.value)}<span class="ps-ev-hits">${esc(e.how)}</span></div>

            <div class="ps-ev-files">${(e.files || []).map((f) => `<span class="ps-file">${esc(f)}</span>`).join('')}</div>

          </div>`

          )

          .join('')}

      </div>`

    : '';



  const signals = ((p && p.signals) || [])

    .map(

      (g) => `<div class="ps-sig">

      <div class="ps-sig-k">${esc(g.label)}</div>

      <div class="ps-sig-v">${g.values.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</div>

    </div>`

    )

    .join('');



  const recent = ((p && p.recentFiles) || [])

    .map(

      (f) => `<div class="ps-recent"><span class="ps-recent-n">${esc(f.name)}</span><span class="ps-recent-d">${rel(f.mtime)}</span></div>`

    )

    .join('');



  const personaCard = `

  <div class="panel">

    <div class="panel-head">

      <h3>关于这台电脑的主人</h3>

      <span class="hint">由本机统计得出，没有调用任何模型</span>

      <span class="badge ${conf === 'high' ? 'opp' : conf === 'medium' ? 'medium' : 'neutral'}" style="margin-left:auto">${confLabel}</span>

    </div>

    <div class="panel-body">

      ${

        !hasDraft

          ? `<p style="margin:0;font-size:13px;color:var(--ink-2)">${

              running

                ? '索引还在跑，跑完会自动生成侧写。不用等它 —— 先把上面那件事做完也行。'

                : '索引里还没有可读文档，暂时给不出侧写。'

            }</p>`

          : `

        <p style="margin:0 0 10px;font-size:13px;color:var(--ink-2)">

          它从你的文件名和目录结构里读到这些，<b>每一条都附了依据</b>。不对的可以直接改，或者干脆不用。

        </p>

        ${guessNote}

        <div class="ps-grid">

          <div class="ps-draft">${draftRows}

            ${

              (d.interests || []).length

                ? `<div class="ps-row"><span class="ps-k">可能关注</span><span class="ps-v">${d.interests

                    .map((x) => `<span class="chip">${esc(x)}</span>`)

                    .join('')}</span></div>`

                : ''

            }

          </div>

          ${signals ? `<div class="ps-signals">${signals}</div>` : ''}

        </div>

        ${evidenceList}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">

          <button class="btn primary sm" data-act="persona-apply">用这份侧写填好关注背景</button>

          <button class="btn sm" data-act="persona-refine">让模型写一段话</button>

          <span class="hintline" style="margin:0">润色只发送文件名和统计，不发送任何正文。</span>

        </div>

        <div id="persona-text" style="margin-top:10px"></div>

        ${recent ? `<div class="ps-recent-wrap"><div class="ps-ev-title">最近改动</div>${recent}</div>` : ''}

      `

      }

    </div>

  </div>`;



  /* ---------- 3. 排除项 ---------- */

  const exRows = exclusions.length

    ? exclusions

        .map(

          (x) => `<tr>

        <td><span class="badge ${x.type === 'ext' ? 'neutral' : 'brand'}">${x.type === 'ext' ? '扩展名' : '目录'}</span></td>

        <td class="mono">${esc(x.value)}</td>

        <td class="num">${rel(x.createdAt)}</td>

        <td style="text-align:right"><button class="btn sm" data-act="del-exclusion" data-id="${x.id}">恢复索引</button></td>

      </tr>`

        )

        .join('')

    : '<tr><td colspan="4" style="color:var(--muted);font-size:12.8px">没有排除项 —— 当前仅扫描你主动添加的重点文件夹。</td></tr>';



  return `

  <div class="page-head">

    <div><h1 class="page-title">索引设置</h1>

    <div class="page-sub">先选允许读取正文的文件夹，文件登记与隐私范围在高级设置中调整。</div></div>

    <div class="head-actions">

      ${running ? '<button class="btn" data-act="scan-stop">停止索引</button>' : `<button class="btn primary" data-act="scan-start">${scan.lastScanAt ? '增量重扫' : '开始索引'}</button>`}

      <a class="btn ghost" href="#/local">← 回到本地资料</a>

    </div>

  </div>



<p class="local-settings-status">${stateBadge} · 已登记 ${fmtNum(scan.manifestCount)} 个文件 · 已读正文 ${fmtNum(localDocs().count)} 份 · ${scan.lastScanAt ? "最近扫描 "+rel(scan.lastScanAt) : "尚未扫描"}</p>
  <div class="panel local-focus">

    <div class="panel-head">

      <h3>重点正文目录</h3>

      <span class="hint">由你选择本机文件夹，随时添加或移除；只解析这些目录，设置仅在本工作台保存</span>

    </div>

    <div class="panel-body tight">

      <table>

        <thead><tr><th>目录</th><th>来源</th><th>加入时间</th><th></th></tr></thead>

        <tbody>

          ${

            (scan.focusDirs || []).length

              ? scan.focusDirs

                  .map(

                    (f) => `<tr>

              <td><div style="font-weight:500">${esc(f.label)}</div><div class="mono" style="font-size:10.5px">${esc(f.path)}</div></td>

              <td><span class="badge ${f.source === 'user' ? 'brand' : 'neutral'}">${

                f.source === 'user' ? '你添加的' : f.source === 'seed' ? '演示数据' : '侧写推断'

              }</span></td>

              <td class="num">${rel(f.addedAt)}</td>

              <td style="text-align:right"><button class="btn sm" data-act="focus-remove" data-id="${f.id}" data-name="${esc(

                f.label

              )}">移除</button></td>

            </tr>`

                  )

                  .join('')

              : '<tr><td colspan="4" style="color:var(--muted);font-size:12.8px">还没有重点目录 —— 未授权文件夹前，不会扫描电脑磁盘或读取任何本地文件。</td></tr>'

          }

        </tbody>

      </table>

    </div>

    <div class="panel-body" style="border-top:1px solid var(--hairline-2)">

      <div class="form-row">

        <input type="text" id="focus-path" class="wide" placeholder="选择文件夹或输入本机文件夹路径（不预填）">

        <button class="btn" data-act="browse-focus">浏览…</button>

        <button class="btn primary" data-act="focus-add">添加并读取正文</button>
        <button class="btn" data-act="focus-refresh">重读已选目录</button>

      </div>

      ${

        (scan.docDirTop || []).length

          ? `<div style="margin-top:10px">

          <div class="disc-k">扫描发现这些文件夹里文档最多，可以一键加进来</div>

          ${(scan.docDirTop || [])

            .filter((d) => !(scan.focusDirs || []).some((f) => d.path.startsWith(f.path)))

            .slice(0, 4)

            .map(

              (d) => `<div class="disc-row">

              <span class="disc-name">${esc(d.path.split('/').slice(-2).join('/'))}</span>

              <span class="disc-why">${d.count} 份文档</span>

              <button class="btn sm" data-act="focus-add-suggest" data-path="${esc(d.path)}">加入</button>

            </div>`

            )

            .join('')}

        </div>`

          : ''

      }

      <div class="hintline">${scan.pdfExtract ? 'PDF 解析已开启：' : 'PDF 解析已关闭：'}字体缺映射的 PDF 会如实标为"未解析"，不会交半截乱码。</div>

    </div>

  </div>



<details class="panel local-advanced" data-ui-key="local-advanced-final"><summary>高级设置与隐私说明 ▾</summary><div class="panel-body">      <div class="opt-row">

        <label class="opt"><input type="checkbox" data-act="scan-opt" data-key="pdfExtract" ${scan.pdfExtract ? 'checked' : ''}>

          读取 PDF 正文</label>

        <label class="opt"><input type="checkbox" data-act="scan-opt" data-key="includeAppData" ${opts.includeAppData ? 'checked' : ''}>

          登记应用数据文件夹</label>

        <label class="opt"><input type="checkbox" data-act="scan-opt" data-key="includeSystemDirs" ${opts.includeSystemDirs ? 'checked' : ''}>

          连系统目录一起登记</label>

        <label class="opt"><input type="checkbox" data-act="scan-opt" data-key="autoRescan" ${opts.autoRescan ? 'checked' : ''}>

          每 6 小时自动增量重扫</label>

      </div>

      <div class="hintline">

        默认不扫这两块：里面是系统与应用缓存，几万个文件，几乎不含文档。微信 / QQ 的聊天记录库也在 <span class="mono">~/Library</span> 下，

        所以默认不会被读到；确实需要连它一起索引，勾上左边第一项。

      </div>

  ${personaCard}



  <div class="panel">

    <div class="panel-head"><h3>排除项</h3><span class="hint">这是你唯一需要介入的地方：不想让它读的，从这里划掉</span></div>

    <div class="panel-body tight">

      <table>

        <thead><tr><th>类型</th><th>值</th><th>加入时间</th><th></th></tr></thead>

        <tbody>${exRows}</tbody>

      </table>

    </div>

    <div class="panel-body" style="border-top:1px solid var(--hairline-2)">

      <div class="form-row">

        <input type="text" id="ex-dir" class="wide" placeholder="要排除的文件夹完整路径，例如 ~/私人">

        <button class="btn" data-act="browse-dir">浏览…</button>

        <button class="btn" data-act="add-exclusion" data-type="dir">排除这个目录</button>

      </div>

      <div class="form-row" style="margin-top:8px">

        <input type="text" id="ex-ext" placeholder="扩展名，例如 .pdf" style="width:180px">

        <button class="btn" data-act="add-exclusion" data-type="ext">排除这种格式</button>

        <span class="hintline" style="margin:0">排除项立即生效：下一轮扫描不再读取，已有索引记录也会被移出检索层。</span>

      </div>

      <div id="browse-box"></div>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>正文读取与隐私范围</h3></div>

    <div class="panel-body">

      <p style="margin:0;font-size:12.8px;color:var(--ink-2);line-height:1.85">

        <b>扫描范围</b>：仅扫描你主动添加的重点文件夹（未选择文件夹时不扫描电脑磁盘）。<br>

        <b>读正文的范围</b>：<span class="mono">.txt .md .csv .tsv .json .log .rtf .html .xml .yml .yaml .ini .tex .ipynb</span>、

        <span class="mono">.docx .pptx .xlsx</span>、<span class="mono">.doc .ppt .xls</span>（旧格式在 Windows 上不支持，会标出来）。<br>

        <b>只登记不读的</b>：图片 ${fmtNum(scan.unsupported?.media || 0)} 份、压缩包 ${fmtNum(

          scan.unsupported?.archive || 0

        )} 份、其他 ${fmtNum(scan.unsupported?.other || 0)} 份。<br>

        <b>PDF</b>：${scan.pdfExtract ? '已开启解析' : '已关闭解析'}；本轮有 ${fmtNum(

          scan.unsupported?.pdfUnparsed || 0

        )} 份读不出正文（扫描件或缺字体映射，已如实计数，没有交半截乱码）。<br>

        <b>为什么不全读</b>：不是隐私考虑，是"读得越多、越准"在这里不成立 —— 几万个缓存碎片会让关联判断变糊，还会拖慢每轮检查。

      </p>

      ${

        ((p && p.sensitiveFiles) || []).length

          ? `<div class="conflict-strip" style="margin-top:10px;background:var(--surface-2);border-color:var(--hairline);color:var(--ink-2)">

          <span class="cl">提示</span>

          <span>索引里出现了 ${p.sensitiveFiles.length} 个看起来属于证件 / 财务 / 凭据类别的文件。它们<b>照样会被索引</b>，

          但发给模型前会被出境闸替换成占位符。想彻底不读，把它们所在的目录加到上面的排除项里。</span>

        </div>`

          : ''

      }

    </div>

  </div></div></details>`;

}



/* ---------------- 权限与身份 ---------------- */



function viewGovernance() {

  const g = S._gov || { actions: [], identity: {}, receiptFields: [] };

  const lv = { auto: ['lv-auto', '自动'], authorized: ['lv-authorized', '授权后'], recommend: ['lv-recommend', '仅推荐'], forbidden: ['lv-forbidden', '禁止'] };

  return `${SYSTEM_UI.header('governance')}

  <div class="panel">

    <div class="panel-head"><h3>SIFT 会做什么、绝不做什么</h3><span class="hint">权限清单</span></div>

    <div class="panel-body">

      <div class="gov-grid">

        ${g.actions

          .map((a) => {

            const [cls, txt] = lv[a.level] || ['lv-auto', a.level];

            return `<div class="gov-item"><span class="gov-lv ${cls}">${txt}</span>

            <div><div class="gov-name">${esc(a.name)}</div><div class="gov-detail">${esc(a.detail)}</div></div></div>`;

          })

          .join('')}

      </div>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>运行与数据存放</h3></div>

    <div class="panel-body">

      <dl class="kv">

        <dt>身份</dt><dd>${esc(g.identity.name || '')} —— ${esc(g.identity.runsAs || '')}</dd>

        <dt>运行状态</dt><dd>本机后台服务运行中</dd>

        <dt>数据存储</dt><dd>本机独立数据区（不自动上传云端，可随时一键清空）</dd>

        <dt>允许访问</dt><dd>${(g.identity.canAccess || []).map((x) => `<div>· ${esc(x)}</div>`).join('')}</dd>

        <dt>禁止访问</dt><dd>${(g.identity.cannotAccess || []).map((x) => `<div style="color:var(--high)">· ${esc(x)}</div>`).join('')}</dd>

        <dt>当前模型</dt><dd>${esc(g.identity.llm?.label || '')}　<span style="color:var(--muted)">${esc(g.identity.llmNote || '')}</span></dd>

        <dt>运行环境</dt><dd>${

          S.platformLabel || '本机'

        } · Node ${esc((S.runtime && S.runtime.node) || '—')}${

          S.runtime && S.runtime.portable

            ? '<span class="badge neutral" style="margin-left:6px">使用随包自带的运行时</span>'

            : ''

        }</dd>

      </dl>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>证 · 你怎么确认它真的做了工作</h3></div>

    <div class="panel-body">

      <p style="margin:0 0 8px;font-size:13px;color:var(--ink-2)">每轮监控都会生成一条可追溯回执，至少包含：</p>

      <ol class="steps">${(g.receiptFields || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>

      <a class="btn sm" href="#/receipts" style="margin-top:8px">查看真实回执记录</a>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>提醒通道</h3><span class="hint">"高风险立即提醒"到底通不通，看这里</span></div>

    <div class="panel-body">

      <dl class="kv">

        <dt>当前通道</dt>

        <dd>${

          (S.status.notify || {}).available === true

            ? `<span class="badge opp">可用</span> ${esc(S.status.notify.label || '')}`

            : (S.status.notify || {}).available === false

              ? `<span class="badge high">不可用</span> ${esc(S.status.notify.reason || S.status.notify.label || '')}`

              : '<span class="badge neutral">探测中</span>'

        }</dd>

        <dt>推送条件</dt><dd>风险等级为「高」且置信度达标时立即推送；同一条发现只推一次；失败不影响发现生成，但会在回执里留痕。</dd>

        <dt>关键限制</dt><dd style="color:var(--mid)">${

          esc((S.policy && S.policy.notifyLimitation) || '人离开这台电脑时无法送达；发现仍会生成，只是你收不到那一声响')

        }</dd>

      </dl>

      <div style="margin-top:10px"><button class="btn" data-act="notify-test">发一条测试通知</button></div>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>删除它生成的本地数据</h3><span class="hint">不可恢复</span></div>

    <div class="panel-body">

      <p style="margin:0 0 10px;font-size:13px;color:var(--ink-2)">

        清空<b>快照、索引、执行回执、模型调用记录、全部发现</b>；

        保留你配置的关注网站、授权目录与关注背景（那些是"你设的"，不是"它产生的"）。

      </p>

      <button class="btn" data-act="purge" style="border-color:#f2d9d4;color:var(--high)">清空本地数据…</button>

    </div>

  </div>



  <div class="panel">

    <div class="panel-head"><h3>数据出境回执</h3><span class="hint">每次调用模型，都记下发了什么</span></div>

    <div class="panel-body tight">

      ${

        (S.audit || []).length

          ? S.audit

              .map(

                (a) => `<div class="audit-item">

          <div class="audit-top">

            <span class="badge ${(a.provider?.kind || a.provider) === 'cloud' ? 'medium' : (a.provider?.kind || a.provider) === 'local' ? 'opp' : 'neutral'}">${

                  (a.provider?.kind || a.provider) === 'cloud' ? '云端模型' : (a.provider?.kind || a.provider) === 'local' ? '本机模型' : '未调用模型'

                }</span>

            <span class="mono">${esc(a.model || a.provider?.label || '-')}</span>

            <span class="card-meta">${dtime(a.at)}</span>

            <span class="card-meta">${a.ok ? '调用成功' : `<span style="color:var(--high)">调用失败</span>`}</span>

            ${a.sentChars ? `<span class="card-meta">发送 ${a.sentChars} 字</span>` : ''}

            ${a.ms ? `<span class="card-meta">${a.ms} ms</span>` : ''}

          </div>

          ${a.note ? `<div style="font-size:12px;color:var(--ink-2)">${esc(a.note)}</div>` : ''}

          ${a.error ? `<div style="font-size:12px;color:var(--high)">${esc(a.error)}</div>` : ''}

          ${a.sentPreview ? `<div class="audit-prev">${esc(a.sentPreview)}</div>` : ''}

        </div>`

              )

              .join('')

          : '<div class="panel-body" style="color:var(--muted)">暂无模型调用记录。</div>'

      }

    </div>

  </div>`;

}



/* ---------------- 简报 ---------------- */



function viewBrief() {

  const b = S._brief;

  const st = S.status;

  if (!b) {

    return `<div class="page-head"><div><h1 class="page-title">简报</h1>

    <div class="page-sub">正在整理…</div></div></div>`;

  }

  const s = b.stats;

  const cell = (k, v, extra = '') =>

    `<div class="bignum"><div class="bignum-v">${v}</div><div class="bignum-k">${k}</div>${

      extra ? `<div class="hintline" style="margin-top:2px">${extra}</div>` : ''

    }</div>`;



  const sectionBlock = (sec) => {

    const head = `<div class="section-head" style="margin-top:16px">

      <h2 class="section-title">${esc(sec.title)}</h2>

      <span class="section-note">${esc(sec.hint || '')}</span><span class="section-line"></span>

    </div>`;

    let body = '';

    if (sec.key === 'decide' || sec.key === 'opportunity') {

      body = sec.items

        .map(

          (it) => `<div class="brief-item">

          <div class="brief-t"><span class="badge ${it.severity === 'high' ? 'high' : it.severity === 'medium' ? 'medium' : 'neutral'}">${

            it.severity ? (it.severity === 'high' ? '高风险' : it.severity === 'medium' ? '需确认' : '低') : '机会'

          }</span>

          <a href="#/finding/${it.id}" class="brief-link">${esc(it.title)}</a></div>

          <div class="brief-d">${esc(it.summary || it.why || '')}</div>

          <div class="brief-m">${esc(it.source || '')}${it.detectedAt ? ` · ${rel(it.detectedAt)}` : ''}</div>

        </div>`

        )

        .join('');

    } else if (sec.key === 'material') {

      body = sec.items

        .map(

          (it) => `<div class="brief-item">

          <div class="brief-t"><a href="#/finding/${it.id}" class="brief-link">${esc(it.title)}</a></div>

          ${it.items.slice(0, 4).map((x) => `<div class="brief-d">· ${esc(x)}</div>`).join('')}

          ${it.files.length ? `<div class="brief-m">涉及：${it.files.map((f) => esc(f)).join('、')}</div>` : ''}

        </div>`

        )

        .join('');

    } else if (sec.key === 'local') {

      body = sec.items

        .map(

          (it) => `<div class="brief-item" style="padding:5px 0">

          <div class="brief-d" style="margin:0">${esc(it.name)}<span class="brief-m" style="display:inline;margin-left:8px">${rel(it.mtime)}</span></div>

        </div>`

        )

        .join('');

    } else if (sec.key === 'health') {

      body = sec.items

        .map(

          (it) => `<div class="brief-item" style="padding:5px 0">

          <div class="brief-d" style="margin:0"><b>${esc(it.name)}</b> —— <span style="color:var(--high)">${

            it.lastError || (it.health === 'stale' ? '超过两个周期没成功检查' : '检查失败')

          }</span></div>

        </div>`

        )

        .join('');

    }

    return head + body;

  };



  return `

  <div class="page-head">

    <div><h1 class="page-title">简报</h1>

    <div class="page-sub">最近 ${b.windowHours} 小时，它看了什么、挡掉了什么、你手头有什么在动。</div></div>

    <div class="head-actions">

      <button class="btn" data-act="brief-run">重新整理</button>

      <button class="btn primary" data-act="brief-ai">让它写一段读给我听</button>

    </div>

  </div>



  <div class="panel">

    <div class="panel-body">

      <div class="brief-headline">${esc(b.headline)}</div>

      <div class="bignum-row" style="margin-top:14px">

        ${cell('检查次数', fmtNum(s.checks), `${s.rounds} 轮`)}

        ${cell('检测到变化', fmtNum(s.changedRuns), s.failed ? `<span style="color:var(--high)">${s.failed} 次失败</span>` : '无失败')}

        ${cell('挡掉无关', fmtNum(s.filteredOut), '没打扰你')}

        ${cell('待处理', fmtNum(s.openFindings), s.highOpen ? `<span style="color:var(--high)">${s.highOpen} 条高风险</span>` : '')}

        ${cell('本地文档', fmtNum(s.localDocs), s.scanning ? '索引中' : '只读')}

      </div>

      <div class="hintline" style="margin-top:10px">

        上面这些数字全部由本机统计，可以逐条对到「执行回执」。下面那段话（如果生成了）才来自模型。

      </div>

      <div id="brief-text" style="margin-top:10px"></div>

    </div>

  </div>



  ${b.sections.map(sectionBlock).join('') || '<div class="panel"><div class="panel-body" style="color:var(--muted);font-size:13px">这段时间没什么值得说的 —— 没有需要你处理的事，也没有被挡掉的噪声。</div></div>'}



  ${

    b.quiet.count

      ? `<div class="panel" style="margin-top:16px">

      <div class="panel-head"><h3>它替你挡掉的 ${b.quiet.count} 条</h3><span class="hint">不打扰，但不藏起来</span></div>

      <div class="panel-body">

        ${

          b.quiet.latest

            ? `<div style="font-size:12.8px;color:var(--ink-2)"><b>${esc(b.quiet.latest.source)}</b> · ${rel(

                b.quiet.latest.at

              )}<div style="margin-top:5px">判断理由：${esc(b.quiet.latest.reason || '（未记录）')}</div></div>`

            : ''

        }

        <div style="margin-top:9px"><a class="btn sm ghost" href="#/receipts/filtered">去看差异原文 →</a></div>

      </div>

    </div>`

      : ''

  }



  <div class="panel" style="margin-top:16px">

    <div class="panel-head"><h3>它的整理口径</h3></div>

    <div class="panel-body">

      <p style="margin:0;font-size:12.8px;color:var(--ink-2);line-height:1.85">

        · <b>需要你处理</b>：风险类且还没确认的发现，按风险与时间排序；<br>

        · <b>你的材料可能要改</b>：通知里的日期/清单与本地文件逐字比对后的冲突，能指到具体文件名；<br>

        · <b>机会</b>：新竞赛/申报，未确认前不进监控；<br>

        · <b>你手头最近在动的东西</b>：来自本地索引，只读；<br>

        · <b>有来源在出问题</b>：失败如实列出，不会伪造成"无变化"。

      </p>

    </div>

  </div>`;

}



/** 简报页"重新整理"：丢掉缓存后重取 */

function localDeleteBrief() {

  S._brief = null;

}



/* ---------------- 渲染与路由 ---------------- */



// 低频入口默认收起。但当前页如果在组里，必须自动展开 —— 否则用户点进来会"找不到自己在哪"。

// 机会中心已提到一级导航：它是"我能不能报上名"的入口，藏在"更多"里等于没有。

const MORE_ROUTES = ['local', 'library', 'sources', 'cards', 'welcome'];
const SYSTEM_ROUTES = ['system', 'receipts', 'ai-review', 'brief', 'feed', 'governance'];
let navMoreLastRoute = null;



function syncNavMore(routeName) {

  const box = document.getElementById('nav-more');

  if (!box) return;

  let remembered = true;

  try {

    remembered = localStorage.getItem('sift.navMore') !== '0';

  } catch {}

  const changedRoute = navMoreLastRoute !== routeName;
  const narrow = window.matchMedia('(max-width: 760px)').matches;
  const systemMenu = document.getElementById('system-monitor-menu');
  if (changedRoute && SYSTEM_ROUTES.includes(routeName) && systemMenu && !narrow) systemMenu.open = true;
  // Phone: don't auto-expand the sheet over the workspace. Desktop keeps the remembered sidebar group.
  const shouldOpen = narrow
    ? (changedRoute ? false : box.classList.contains('open'))
    : (changedRoute ? MORE_ROUTES.includes(routeName) || remembered : box.classList.contains('open'));
  navMoreLastRoute = routeName;

  box.classList.toggle('open', shouldOpen);
  const expanded = String(shouldOpen);
  document.getElementById('nav-more-btn')?.setAttribute('aria-expanded', expanded);
  document.getElementById('mobile-menu-trigger')?.setAttribute('aria-expanded', expanded);
  document.body.classList.toggle('mobile-nav-open', narrow && shouldOpen);

  const secondary = MORE_ROUTES.includes(routeName) || SYSTEM_ROUTES.includes(routeName);
  box.classList.toggle('has-active', secondary);
  document.getElementById('mobile-menu-trigger')?.classList.toggle('has-active', secondary);

}



function currentRoute() {

  const h = (location.hash || '#/opportunities').split('?')[0];

  const parts = h.replace(/^#\//, '').split('/');

  if(parts[0]==='contests')return {name:'opportunities',arg:'all'};

  return { name: parts[0] || 'opportunities', arg: parts[1] || null };

}



/**

 * 真正的分发逻辑。任何一页渲染抛出（模板拼错、字段缺失、数据形状变了），

 * 都不该让整个内容区变成空白 —— 外面那层 render() 负责兜住。

 */

function buildView(name, arg) {

  if (name === 'profile') return USER_PROFILE_UI.render();

  if (name === 'notices' || name === 'touxian') return NOTICE_CUSTODY_UI.render();
  if (name === 'contests') return viewContests();

  if (name === 'ai-review') return viewAIReview();

  if (name === 'brief') return viewBrief();

  if (name === 'workbench') return viewCases();
  if (name === 'system') return SYSTEM_UI.render();
  if (name === 'dossier') return DOSSIER_UI.render(arg);

  if (name === 'feed') return viewFeed();

  if (name === 'library') return viewLibrary();

  if (name === 'finding') return viewFinding(arg);

  if (name === 'opportunities') return viewOpportunities(arg);

  if (name === 'sources') return viewSources();

  if (name === 'cards') return viewCards();

  if (name === 'receipts') {

    if (arg === 'filtered') {

      receiptsTab = 'filtered';

      return viewReceipts();

    }

    return arg ? viewReceipt(arg) : viewReceipts();

  }

  if (name === 'local') return viewLocal(arg);

  if (name === 'governance') return viewGovernance();

  if (name === 'setup') return viewSetup();

  if (name === 'welcome') return viewWelcome();

  return viewCases();

}



/**

 * 渲染失败时给人看的东西。

 * 白屏是最难解释的状态 —— 用户分不清"没变化"和"程序坏了"。

 * 所以这里说三件事：哪一页、后台还在跑、怎么重来；技术细节放下面供截图。

 */

function renderFailure(name, err) {

  const msg = (err && err.message) || String(err || '未知错误');

  return `<div class="panel">

    <div class="panel-head"><h3>这个页面没能显示</h3><span class="hint">后台监控未受影响</span></div>

    <div class="panel-body">

      <p style="margin:0 0 10px;color:var(--ink-2);font-size:13px;line-height:1.7">

        页面「${esc(name)}」在渲染时出错了。你的监控、数据、回执都还在，只是这一屏没画出来。

      </p>

      <div class="mono" style="font-size:12px;color:var(--high);background:var(--surface-2);border:1px solid var(--hairline);border-radius:6px;padding:10px;line-height:1.6;word-break:break-all">${esc(

        msg

      )}</div>

      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">

        <button class="btn primary" data-act="reload-page">重新加载这一页</button>

        <a class="btn ghost" href="#/workbench">回到今天要做</a>

      </div>

      <div class="hintline" style="margin-top:12px">完整调用栈在浏览器控制台（F12 → Console），搜 <span class="mono">[SIFT]</span> 就能找到。</div>

    </div>

  </div>`;

}



/** 渲染一页：先算出 HTML（失败给一张错误卡，而不是白屏），再补需要额外请求的部分。 */

async function render() {

  const { name, arg } = currentRoute();

  try {

    document.querySelectorAll('.rail [data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === (name === 'library' ? 'local' : name === 'cards' ? 'sources' : name === 'ai-review' ? 'receipts' : name)));
    document.getElementById('view')?.classList.toggle('opportunities-wide', name === 'opportunities');

    syncNavMore(name);
    window.siftSyncNav?.();

  } catch (e) {

    console.warn('[SIFT] 导航高亮失败', e);

  }



  let html;

  try {

    html = buildView(name, arg);

  } catch (e) {

    console.error(`[SIFT] 页面渲染失败：${name}`, e);

    html = renderFailure(name, e);

  }

  $('#view').innerHTML = html;



  try {

    await renderExtras(name, arg);

  } catch (e) {

    console.error(`[SIFT] 页面数据补充失败：${name}`, e);

  }

}



/** 先给壳、再补数据的部分：卡片、回执详情、资料夹、简报、关注网站、本地资料。 */

async function renderExtras(name, arg) {
  if(name==='notices'||name==='touxian'){await NOTICE_CUSTODY_UI.mount();return;}

  if(name === 'contests') {

    if(!CONTEST_CATALOG) {

      try { CONTEST_CATALOG=await api('/api/sift-static/contest-catalog.json?v=20261117');CONTEST_ERROR=''; }

      catch(e) { CONTEST_ERROR=e.message; }

    }

    if(currentRoute().name==='contests') $('#view').innerHTML=viewContests();

    return;

  }

  if (name === 'opportunities') {
    await TODAY_UI.load();

    if(arg==='legacy') {

      try {S._discovery=await api('/api/discover');S._discoveryError=false;}catch(e){S._discoveryError=true;}

    } else {

      const results=await Promise.allSettled([api('/api/opportunities'),CONTEST_CATALOG?Promise.resolve(CONTEST_CATALOG):api('/api/sift-static/contest-catalog.json?v=20261117'),api('/api/career'),api('/api/job-platforms')]);

      if(results[0].status==='fulfilled'){OPP_DATA=results[0].value;OPP_ERROR='';}else OPP_ERROR=results[0].reason.message;

      if(results[1].status==='fulfilled'){CONTEST_CATALOG=results[1].value;CONTEST_ERROR='';}else CONTEST_ERROR=results[1].reason.message;
      if(results[2].status==='fulfilled'){CAREER_DATA=results[2].value;CAREER_ERROR='';}else CAREER_ERROR=results[2].reason.message;
      if(results[3].status==='fulfilled'){PLATFORM_DATA=results[3].value;PLATFORM_ERROR='';}else PLATFORM_ERROR=results[3].reason.message;

    }

    if(currentRoute().name==='opportunities'&&currentRoute().arg===arg&&!TODAY_UI.isBusy()) $('#view').innerHTML=viewOpportunities(arg);

    return;

  }

  if (name === 'profile') {
    try { await USER_PROFILE_UI.load(); if(currentRoute().name==='profile') $('#view').innerHTML=USER_PROFILE_UI.render(); }
    catch(e) { $('#view').innerHTML=renderFailure(name,e); }
    return;
  }

  if (name === 'system') {
    try{await TODAY_UI.load();if(currentRoute().name==='system')$('#view').innerHTML=SYSTEM_UI.render();renderChrome();}catch(e){toast('监控状态暂未读到：'+e.message);}
    return;
  }
  if (name === 'workbench') {
    try {await TODAY_UI.load();await TODAY_UI.loadHistoryMetadata();if(currentRoute().name==='workbench'&&!TODAY_UI.isBusy())$('#view').innerHTML=TODAY_UI.render();renderChrome();}
    catch(e){$('#view').innerHTML=renderFailure(name,e);}
    return;
  }

  if (name === 'ai-review') {

    try { S._reviewContext=await api('/api/reviews'); $('#view').innerHTML=viewAIReview(); }

    catch(e) { toast('核对记录读取失败：'+e.message); }

    return;

  }

  if (name === 'cards') {

    try {

      const qs = new URLSearchParams();

      if (CARD_FILTER) qs.set('status', CARD_FILTER);

      CARDS_CACHE = await api(`/api/cards?${qs.toString()}`);
      S._cards = CARDS_CACHE;

      if (currentRoute().name === 'cards') $('#view').innerHTML = viewCards();

    } catch (e) {

      $('#view').innerHTML = `<div class="panel"><div class="panel-body" style="color:var(--high)">信息卡加载失败：${esc(

        e.message

      )}</div></div>`;

    }

  }



  if (name === 'receipts' && arg) {

    try {

      S._receiptDetail = await api(`/api/receipts/${arg}`);

      $('#view').innerHTML = viewReceipt(arg);

    } catch (e) {

      console.warn('[SIFT] 回执详情加载失败', e);

      // 壳已经画出来了，这里只补一条提示：让用户知道看到的是上一次的内容

      const v = $('#view');

      if (v) v.insertAdjacentHTML('afterbegin', `<div class="hintline" style="color:var(--high);margin:0 0 10px">回执详情没取到：${esc(e.message)}（下面显示的是上一次的内容）</div>`);

    }

  }

  if (name === 'governance') {

    try {

      const [gov, audit] = await Promise.all([

        api('/api/governance'),

        api('/api/audit').catch(() => null),

      ]);

      S._gov = gov;

      if (Array.isArray(audit)) S.audit = audit;

      if (currentRoute().name === 'governance') $('#view').innerHTML = viewGovernance();

    } catch (e) {

      console.warn('[SIFT] 权限页数据加载失败', e);

      // 壳已经画出来了，这里只补一条提示：让用户知道看到的是上一次的内容

      const v = $('#view');

      if (v && currentRoute().name === 'governance') v.insertAdjacentHTML('afterbegin', `<div class="hintline" style="color:var(--high);margin:0 0 10px">权限页数据没取到：${esc(e.message)}（下面显示的是上一次的内容）</div>`);

    }

  }

  if (name === 'library') {

    try {

      const qs = new URLSearchParams();

      if (S._libQuery) qs.set('q', S._libQuery);

      if (S._libCat) qs.set('category', S._libCat);

      S._library = await api(`/api/library?${qs.toString()}`);

      if (currentRoute().name === 'library') $('#view').innerHTML = viewLibrary();

    } catch (e) {

      if (currentRoute().name === 'library') $('#view').innerHTML = `<div class="panel"><div class="panel-body" style="color:var(--high)">资料夹加载失败：${esc(e.message)}</div></div>`;

    }

  }

  if (name === 'brief') {

    try {

      S._brief = await api('/api/brief?hours=24');

      if (currentRoute().name === 'brief') $('#view').innerHTML = viewBrief();

    } catch (e) {

      if (currentRoute().name === 'brief') $('#view').innerHTML = `<div class="panel"><div class="panel-body" style="color:var(--high)">简报加载失败：${esc(

        e.message

      )}</div></div>`;

    }

  }

  if (name === 'sources') {

    try {

      const [disc, real] = await Promise.all([

        api('/api/discover').catch(() => null),

        api('/api/real-sources').catch(() => null),

      ]);

      if (disc) S._discovery = disc;

      if (real) S._realSources = real;

      $('#view').innerHTML = viewSources();

    } catch (e) {

      console.warn('[SIFT] 关注网站数据加载失败', e);

      // 壳已经画出来了，这里只补一条提示：让用户知道看到的是上一次的内容

      const v = $('#view');

      if (v) v.insertAdjacentHTML('afterbegin', `<div class="hintline" style="color:var(--high);margin:0 0 10px">关注网站数据没取到：${esc(e.message)}（下面显示的是上一次的内容）</div>`);

    }

  }

  if (name === 'local' || name === 'setup') {

    // 侧写与文档列表单独取：/api/state 每 10 秒刷新一次，不该背着 1 万条文档

    try {

      const wantLibrary = name === 'local' && arg !== 'settings';

      const [persona, page, lib, recDirs] = await Promise.all([

        api('/api/persona').catch(() => null),

        api(`/api/local-files?q=${encodeURIComponent(LOCAL.q || '')}&limit=300`).catch(() => null),

        // 工作区要的是"带分类和摘要的那一份"，接口早就有了，不用新造

        wantLibrary

          ? api('/api/library?limit=10000&q='+encodeURIComponent(LOCAL_BROWSER.q)).catch(() => null)

          : Promise.resolve(null),

        wantLibrary
          ? api('/api/focus-dirs/recommend').catch(() => null)
          : Promise.resolve(null),

      ]);

      if (recDirs) S._recommendedDirs = recDirs;

      if (persona) S._persona = persona;

      if (wantLibrary&&(!lib||lib.query===(LOCAL_BROWSER.q||'').trim()&&lib.category===(LOCAL_BROWSER.category||''))) { LOCAL_LIBRARY_ERROR=lib?'':'资料列表刷新失败'; if(lib)LOCAL_LIBRARY=lib; }

      if (lib) {

        S._library = lib;

        S._libError = null;

      } else if (name === 'local' && arg !== 'settings') {

        // 上一次的结果留着给用户看，但要标明"这是上次的"，不能冒充刚刚读到的

        S._libError = '这次请求没有返回资料列表';

      }

      if (page) {

        S._localPage = page;

        LOCAL.items = page.items;

        LOCAL.total = page.total;

        if (page.scan && page.scan.job) S._scanTick = Date.now();

      }

      if(wantLibrary&&LOCAL_BROWSER.type!=='documents')await loadLocalMedia();
      $('#view').innerHTML = name === 'local' ? viewLocal(arg) : viewSetup();

    } catch (e) {

      console.warn('[SIFT] 本地资料加载失败', e);

      // 壳已经画出来了，这里只补一条提示：让用户知道看到的是上一次的内容

      const v = $('#view');

      if (v) v.insertAdjacentHTML('afterbegin', `<div class="hintline" style="color:var(--high);margin:0 0 10px">本地资料没取到：${esc(e.message)}（下面显示的是上一次的内容）</div>`);

    }

  }

}



/* ---------------- 交互 ---------------- */



document.addEventListener('click', async (e) => {

  const navEl = e.target.closest('[data-nav]');

  if (navEl) {

    e.preventDefault();

    location.hash = navEl.dataset.nav;

    return;

  }



  const btn = e.target.closest('[data-act]');

  if (!btn) return;

  const act = btn.dataset.act;

  const id = btn.dataset.id;



  // 渲染失败那张卡上的按钮：重新取一次状态再画。放在最前面，因为这时状态可能已经是坏的。

  if (act === 'reload-page') {

    try {

      await refresh();

      toast('已重新加载');

    } catch (e) {

      toast('还是失败：' + e.message);

    }

    return;

  }



  // 收起一条提示：只记在本地，情况变了（签名不同）会自动再出现

  if (act === 'notice-close') {

    noticeDismiss(btn.dataset.notice || '', btn.dataset.sig || '');

    try {

      await render();

    } catch {}

    return;

  }



  // 这份资料确实是我自己的旧电脑：只改标记，不动文件

  if (act === 'machine-adopt') {

    try {

      await api('/api/machine/adopt', { method: 'POST' });

      toast('已记为这台电脑的资料，一个文件都没动');

      await refresh();

    } catch (e) {

      toast('没成功：' + e.message);

    }

    return;

  }



  // 不是我的资料：用户明确要求"另存旧库 + 重新开始"才走这一步

  if (act === 'machine-takeover') {

    const ask =

      typeof confirm === 'function'

        ? confirm(

            '会把当前 data 里的库（db.json、索引、回执、快照、日志）整体移到 data/旧机器-<时间>/ 保留，\n' +

              '然后新建空库，重新走一遍授权，索引这台电脑自己的资料。\n\n' +

              '不删除任何文件。继续？'

          )

        : true;

    if (!ask) return;

    try {

      const r = await api('/api/machine/takeover', { method: 'POST' });

      toast(`旧库已另存：${r.archivedTo || 'data/旧机器-*'}，接下来选你自己的资料目录`);

      location.hash = '#/setup';

      await refresh();

    } catch (e) {

      toast('没成功：' + e.message);

    }

    return;

  }



  if (act === 'toggle-pause') {

    const paused = S.status.scheduler.paused;

    await api(`/api/scheduler/${paused ? 'resume' : 'pause'}`, { method: 'POST' });

    toast(paused ? '监控已恢复' : '监控已暂停');

    await refresh();

  }



  // 事项卡里的"复制这句"：只把建议替换句放进剪贴板，不替用户改文件

  if (act === 'copy') {

    const text = btn.dataset.text || '';

    try {

      await navigator.clipboard.writeText(text);

      toast('已复制。粘进你的文档前，自己再核一遍这句。');

    } catch {

      toast('这个浏览器不让直接复制，请手动选中那句话');

    }

    return;

  }



  if (act === 'review-open') {

    const record=(S._reviewContext?.reviews || []).find(x=>x.runId===id);

    if (record && !REVIEW_BUSY) { REVIEW_RESULT=record; const target='#/ai-review/'+record.runId; if(location.hash!==target) location.hash=target; else await render(); }

    return;

  }

  if (act === 'review-sample') {

    const sample=(S._reviewContext?.samples || []).find(x=>x.id===id);

    if (sample && !REVIEW_BUSY) { REVIEW_FORM={before:sample.before,after:sample.after,material:sample.material,background:sample.background,sampleId:sample.id}; REVIEW_RESULT=null; await render(); }

    return;

  }

  if (act === 'review-run') {

    if (REVIEW_BUSY) return;

    if (!document.querySelector('#review-consent')?.checked) { toast('请先确认本次模型使用的内容'); return; }

    for (const k of ['before','after','material','background']) REVIEW_FORM[k]=document.querySelector('#review-'+k)?.value || '';

    REVIEW_BUSY=true; $('#view').innerHTML=viewAIReview();

    try { REVIEW_RESULT=await api('/api/reviews',{method:'POST',body:JSON.stringify({...REVIEW_FORM,allowModel:true})}); location.hash='#/ai-review/'+REVIEW_RESULT.runId; }

    catch(e) { toast('本次没有完成：'+e.message); }

    finally { REVIEW_BUSY=false; await render(); }

    return;

  }



  if (act === 'lib-search') {

    S._libQuery = ($('#lib-q') || {}).value || '';

    await render();

    return;

  }

  if (act === 'lib-all') {

    S._libQuery = '';

    S._libCat = '';

    await render();

    return;

  }

  if (act === 'lib-cat') {

    S._libCat = btn.dataset.cat || '';

    await render();

    return;

  }



  /* ---- 本地资料工作区：分类 / 目录 / 选中 / 搜索 ---- */

  if (['ws-type','ws-drive','ws-topic','ws-folder','ws-select','ws-search','ws-page','ws-clear'].includes(act)) {

    const f=LOCAL_BROWSER;

    if(act==='ws-type'){f.type=btn.dataset.value;f.drive='';f.dir='';f.category='';}

    if(act==='ws-drive'){f.drive=btn.dataset.value;f.dir='';}

    if(act==='ws-topic'){f.category=btn.dataset.value;f.type='documents';f.dir='';}

    if(act==='ws-folder'){f.dir=btn.dataset.value;f.type='documents';}

    if(act==='ws-select')f.selected=id||null;

    if(act==='ws-search')f.q=($('#ws-q')?.value||'').trim();
    if(f.type==='documents'&&['ws-search','ws-clear','ws-topic'].includes(act)){if(act==='ws-clear')Object.assign(f,{drive:'',category:'',dir:'',q:''});f.page=0;await searchLocalLibrary();return;}

    if(act==='ws-clear')Object.assign(f,{type:'documents',drive:'',category:'',dir:'',q:''});

    if(act!=='ws-select')f.selected=null;

    f.page=act==='ws-page'?Math.max(0,Number(btn.dataset.value)||0):act==='ws-select'?f.page:0;

    if(f.type!=='documents'&&act!=='ws-select'){LOCAL_MEDIA=null;LOCAL_MEDIA_LOADING=true;}
    $('#view').innerHTML=viewLocalWorkspace();
    if(act==='ws-select'&&typeof window.SIFT_OPEN_LOCAL_PREVIEW==='function')window.SIFT_OPEN_LOCAL_PREVIEW(btn);
    if(f.type!=='documents'&&act!=='ws-select')await loadLocalMedia();

    return;

  }

  if (act === 'copy-path') {

    try {

      await navigator.clipboard.writeText(btn.dataset.path || '');

      toast('完整路径已复制');

    } catch {

      toast('这个浏览器不让直接复制，请手动选中那段路径');

    }

    return;

  }



  if (act === 'tick') {
    if(WEBSITE_CHECK_REQUESTED)return;
    WEBSITE_CHECK_REQUESTED=true;

    const prevHtml = btn.innerHTML;
    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 检查中…';
    await render();

    try {

      const r = await api('/api/scheduler/tick', { method: 'POST' });

      toast(r.skipped === 'busy' ? '上一轮还没跑完' : `已检查 ${r.checked || 0} 个到期来源`);

    } catch (e) {

      toast('检查失败：' + e.message);

    } finally {

      WEBSITE_CHECK_REQUESTED=false;
      btn.disabled = false;
      btn.innerHTML = prevHtml;

    }

    await refresh();

  }



  if (act === 'accept-opp') {

    const f = S.findings.find((x) => x.id === id);

    const target = f?.opportunityUrl || f?.sourceUrl || '';

    if (!confirm(`把「${f?.title || ''}」加入持续监控？\n\n将新增关注网站：\n${target}\n\n之后会按周期自动检查这个地址。`)) return;

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 加入中…';

    try {

      const r = await api(`/api/findings/${id}/accept-opportunity`, { method: 'POST', body: JSON.stringify({}) });

      toast(r.created ? `已加入并建立基线（可解析 ${r.baselineChars || 0} 字）` : '该地址已在监控中');

      await refresh();

      location.hash = '#/sources';

    } catch (e) {

      toast('加入失败：' + e.message);

      btn.disabled = false;

      btn.textContent = '加入监控';

    }

  }



  if (act === 'status') {

    await api(`/api/findings/${id}/status`, { method: 'POST', body: JSON.stringify({ status: btn.dataset.status }) });

    toast('状态已更新');

    await refresh();

  }



  // 事项卡闭环：一次把这件事下的所有变化标为处理完，卡片随之消失（P1-7）

  if (act === 'case-done') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 标记中…';

    try {

      const r = await api(`/api/cases/${id}/status`, { method: 'POST', body: JSON.stringify({ status: 'handled' }) });

      toast(`已标为处理完（${r.updated} 条变化）。标错了可以在「事件流」里改回来。`);

      await refresh();

    } catch (e) {

      btn.disabled = false;

      btn.textContent = '我改好了';

      toast('没标上：' + e.message);

    }

  }



  if (act === 'check') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span>';

    try {

      const r = await api(`/api/sources/${id}/check`, { method: 'POST' });

      toast(checkOutcome(r));

    } catch (e) {

      toast('检查失败：' + e.message);

    }

    await refresh();

  }



  if (act === 'toggle-source') {

    await api(`/api/sources/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled: btn.dataset.enabled !== 'true' }) });

    await refresh();

  }



  /* ---- 信息卡 ---- */



  if (act === 'card-filter') {

    CARD_FILTER = btn.dataset.key || '';

    await render();

  }



  if (act === 'card-judge') {

    const status = btn.dataset.status;

    if (!status) return;

    btn.disabled = true;

    try {

      await api(`/api/cards/${btn.dataset.id}/judge`, {

        method: 'POST',

        body: JSON.stringify({ status }),

      });

      const word = { useful: '留着看', irrelevant: '忽略', acted: '待处理' }[status] || status;

      if (status === 'acted') toast('已标为「待处理」，你可以直接打开原文核对或去今天要做安排行动。', { label: '去今天要做 →', href: '#/workbench', duration: 3500 });
      else toast(status === 'new' ? '已取消标记' : `已标为「${word}」`);

      const qs = new URLSearchParams();
      if (CARD_FILTER) qs.set('status', CARD_FILTER);
      CARDS_CACHE = await api(`/api/cards?${qs.toString()}`);
      S._cards = CARDS_CACHE;
      if (currentRoute().name === 'cards') $('#view').innerHTML = viewCards();

    } catch (e) {

      toast('标记失败：' + e.message);

      btn.disabled = false;

    }

  }



  /* ---- 首次上手：看一个例子 / 直接开始 ---- */



  if (act === 'onboard-demo') {

    WELCOME_RUN = { loading: true };

    $('#view').innerHTML = viewWelcome();

    try {

      const data = await api('/api/onboarding/demo', { method: 'POST', body: JSON.stringify({}) });

      WELCOME_RUN = { data };

    } catch (e) {

      WELCOME_RUN = { error: e.message };

    }

    $('#view').innerHTML = viewWelcome();

    // 侧栏的"今天要做"角标要跟着变（这次真的产生了一条发现）

    loadState().catch(() => {});

  }



  if (act === 'onboard-done' || act === 'onboard-start') {

    const via = act === 'onboard-done' ? 'demo' : 'self';

    btn.disabled = true;

    try {

      await api('/api/onboarding/complete', { method: 'POST', body: JSON.stringify({ via }) });

    } catch (e) {

      toast('记录失败：' + e.message);

    }

    WELCOME_RUN = null;

    await refresh();

    location.hash = via === 'demo' ? '#/workbench' : '#/sources';

  }



  if (act === 'add-source') {

    const raw = $('#src-url').value.trim();

    const intervalMinutes = Number($('#src-interval').value) || 30;

    if (!raw) return toast('请填写站点名或网址');

    SRC_QUERY = raw;



    // 已经是完整网址：不必多绕一步，直接添加并建基线（与原行为一致）

    if (/^https?:\/\//i.test(raw)) {

      btn.disabled = true;

      btn.textContent = '解析中…';

      const waitBox = $('#src-add-wait');
      if (waitBox) waitBox.innerHTML = SIFT_WAIT.html('正在连接并解析网站正文', '预计 5～15 秒', Date.now(), '解析完成后会自动加入下方盯盘列表并抓取最新公告。');

      try {

        const s = await api('/api/sources', { method: 'POST', body: JSON.stringify({ url: raw, intervalMinutes }) });

        toast(s.firstCheck?.status==='queued'?'已加入监控，正在整理首批公告，稍候自动显示。':'已加入列表；确认开启监控后将自动读取。');

        SRC_QUERY = '';

        RESOLVE = null;

        await refresh();

      } catch (e) {

        if (waitBox) waitBox.innerHTML = '';

        toast('添加失败：' + e.message);

        btn.disabled = false;

        btn.textContent = '解析并加入监控';

      }

      return;

    }



    // 中文站名 / 裸域名：先识别成候选页面，探测通过后再让用户点加入

    await doResolve(raw);

  }



  if (act === 'resolve-add') {

    const url = btn.dataset.url;

    const name = btn.dataset.name || url;

    const intervalMinutes = Number($('#src-interval')?.value) || 30;

    btn.disabled = true;

    btn.textContent = '解析中…';

    SIFT_WAIT.start(`正在加入「${name}」并抓取首批公告`, '预计 5～12 秒', '完成后会自动刷新列表。');

    try {

      const s = await api('/api/sources', { method: 'POST', body: JSON.stringify({ url, name, intervalMinutes }) });

      const r = await api(`/api/sources/${s.id}/check`, { method: 'POST' });

      SIFT_WAIT.stop();

      toast(`已加入监控 · ${checkOutcome(r)}`);

      SRC_QUERY = '';

      RESOLVE = null;

      await refresh();

    } catch (e) {

      SIFT_WAIT.stop();

      toast('添加失败：' + e.message);

      btn.disabled = false;

      btn.textContent = '加入';

    }

  }



  if (act === 'resolve-try') {

    await doResolve(btn.dataset.q || '');

  }



  if (act === 'add-dir') {

    const p = $('#dir-path').value.trim();

    if (!p) return toast('请填写目录绝对路径');

    try {

      const r = await api('/api/dirs', { method: 'POST', body: JSON.stringify({ path: p }) });

      toast(`已授权并索引 ${r.index.files} 个文件，其中 ${r.index.ok} 个可解析`);

      await refresh();

    } catch (e) {

      toast('授权失败：' + e.message);

    }

  }



  if (act === 'reindex') {

    btn.disabled = true;

    try {

      const r = await api(`/api/dirs/${id}/reindex`, { method: 'POST' });

      toast(`重新索引完成：${r.files} 个文件，${r.ok} 个可解析`);

    } catch (e) {

      toast('索引失败：' + e.message);

    }

    await refresh();

  }



  if (act === 'revoke-dir') {

    if (!confirm('撤销授权后，该目录的文件索引会被删除，Agent 不再读取它。确认？')) return;

    await api(`/api/dirs/${id}`, { method: 'DELETE' });

    toast('已撤销授权并清除索引');

    await refresh();

  }



  if (act === 'demo-publish') {

    const page = ($('#demo-page') && $('#demo-page').value) || 'notice';

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 改写中…';

    try {

      await api('/api/demo/publish', { method: 'POST', body: JSON.stringify({ page }) });

      const pages = await api('/api/demo/pages');

      const p = pages.find((x) => x.key === page);

      toast('演示页已真实改写，正在触发检查…');

      if (p && p.sourceId) {

        await api(`/api/sources/${p.sourceId}/check`, { method: 'POST' });

      }

      await refresh();

      toast('检查完成，请看工作台');

    } catch (e) {

      toast('操作失败：' + e.message);

      btn.disabled = false;

    }

  }



  if (act === 'discover-run') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 正在找…';

    try {

      const r = await api('/api/discover/run', { method: 'POST', body: JSON.stringify({}) });

      // 没自动加有两种原因：开关关着，或者候选不满足条件。不能都说成"不满足条件"——

      // 那会让人以为程序在挑，其实是它在等你点头。

      const autoOn = !!(S.policy && S.policy.discoveryAutoAdd);

      toast(

        r.autoAdded.length

          ? `已自动加入 ${r.autoAdded.length} 个栏目，另有 ${r.pending} 个等你确认`

          : r.pending

            ? autoOn

              ? `找到 ${r.pending} 个候选，都还不满足自动加入的条件，已放进「等你确认」`

              : `找到 ${r.pending} 个候选，已放进「等你确认」（当前只推荐，不会自己加）`

            : '这一轮没有新候选'

      );

      await refresh();

    } catch (e) {

      toast('扩展失败：' + e.message);

      btn.disabled = false;

      btn.textContent = '让它再找一轮';

    }

  }



  if (act === 'discover-accept') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span>';

    try {

      const r = await api('/api/discover/accept', {

        method: 'POST',

        body: JSON.stringify({ url: btn.dataset.url, name: btn.dataset.name }),

      });

      toast(

        r.baseline && r.baseline.status === 'baseline'

          ? `已加入并建立基线（可解析 ${r.baseline.chars || 0} 字）`

          : '已加入，首次检查结果见来源状态'

      );

      await refresh();

    } catch (e) {

      toast('加入失败：' + e.message);

      btn.disabled = false;

    }

  }



  if (act === 'discover-dismiss') {

    await api('/api/discover/dismiss', { method: 'POST', body: JSON.stringify({ url: btn.dataset.url }) });

    toast('已忽略这个候选');

    await refresh();

  }



  if (act === 'brief-run') {

    localDeleteBrief();

    await render();

  }



  if (act === 'brief-ai') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 生成中…';

    const box = $('#brief-text');

    if (box) box.innerHTML = '<div class="hintline">正在请求模型（只发送统计与条目标题，不含正文）…</div>';

    try {

      const r = await api('/api/brief/summarize', { method: 'POST', body: JSON.stringify({}) });

      if (box) {

        box.innerHTML = `<div class="ps-text">${esc(r.text)}</div>

          <div class="hintline">${esc(r.provider.label)} 生成 · 发送 ${r.sentChars} 字 · ${r.ms} ms</div>`;

      }

      toast('已生成');

    } catch (e) {

      if (box) box.innerHTML = `<div class="hintline" style="color:var(--high)">${esc(e.message)}</div>`;

      toast('生成失败');

    }

    btn.disabled = false;

    btn.textContent = '让它写一段读给我听';

  }



  if (act === 'focus-add' || act === 'focus-add-suggest') {

    const input = $('#focus-path');

    const path = act === 'focus-add-suggest' ? btn.dataset.path : ((input && input.value) || '').trim();

    if (!path) return toast('请填写要读取正文的文件夹');

    try {

      const added = await api('/api/focus-dirs', { method: 'POST', body: JSON.stringify({ path }) });

      if (input) input.value = '';

      LOCAL_LIBRARY = null;
      LOCAL_MEDIA = null;

      toast(added.scan?.refused?'目录已保存；'+added.scan.refused:'目录已保存，正在读取正文；若已有索引在运行，请结束后点重读已选目录');

      await refresh();

    } catch (e) {

      toast('添加失败：' + e.message);

    }

  }



  if(act==='focus-refresh'){
    try{await api('/api/scan/start',{method:'POST',body:JSON.stringify({reason:'focus-refresh',focusOnly:true})});LOCAL_LIBRARY=null;LOCAL_MEDIA=null;toast('正在重读你选定的目录');await refresh();}catch(e){toast(e.message);}
  }

  if (act === 'focus-remove') {

    if (!confirm(`移出重点目录「${btn.dataset.name}」？\n\n它的正文与文件登记会从检索里一并移除。`)) return;

    await api(`/api/focus-dirs/${btn.dataset.id}`, { method: 'DELETE' });

    LOCAL_LIBRARY = null;
    LOCAL_MEDIA = null;

    toast('已移出');

    await refresh();

  }



  if (act === 'browse-focus') {

    const input = $('#focus-path');

    const seed = (input && input.value.trim()) || '';

    try {

      const t = await api(`/api/scan/tree?path=${encodeURIComponent(seed)}`);

      const box = $('#browse-box') || (() => {

        const d = document.createElement('div');

        d.id = 'browse-box';

        $('#focus-path').parentElement.appendChild(d);

        return d;

      })();

      box.innerHTML = `<div class="tree">

        <div class="tree-head">

          <button class="btn sm ghost" data-act="browse-focus-up" data-path="${esc(t.parent || '')}" ${t.parent ? '' : 'disabled'}>↑ 上一层</button>

          <span class="mono" style="font-size:11px">${esc(t.path)}</span>

          <button class="btn sm primary" data-act="focus-add-explicit" data-path="${esc(t.path)}">就用这个目录</button>

        </div>

        <div class="tree-list">

          ${

            t.dirs

              .map(

                (d) => `<div class="tree-item ${d.skipped ? 'dim' : ''}">

              <button class="btn sm ghost" data-act="browse-focus-into" data-path="${esc(d.path)}">进入</button>

              <span class="tree-name">${esc(d.name)}</span>

              <span class="tree-cnt">${d.entries < 0 ? '无权限' : d.entries + ' 项'}${d.focused ? ' · 已重点' : ''}</span>

              <button class="btn sm" data-act="focus-add-explicit" data-path="${esc(d.path)}">设为重点</button>

            </div>`

              )

              .join('') || '<div class="hintline">这个目录下没有子文件夹</div>'

          }

        </div>

      </div>`;

    } catch (e) {

      toast(e.message);

    }

  }



  if (act === 'browse-focus-into' || act === 'browse-focus-up') {

    const input = $('#focus-path');

    if (input) input.value = btn.dataset.path;

    document.querySelector('[data-act="browse-focus"]').click();

    return;

  }



  if (act === 'focus-add-explicit') {

    try {

      const added = await api('/api/focus-dirs', { method: 'POST', body: JSON.stringify({ path: btn.dataset.path }) });

      toast(added.scan?.refused?'目录已保存；'+added.scan.refused:'目录已保存，正在读取正文；进度可在资料设置查看');

      await refresh();

    } catch (e) {

      toast('添加失败：' + e.message);

    }

  }



  if (act === 'scan-start') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 正在启动…';

    try {

      await api('/api/scan/start', { method: 'POST', body: JSON.stringify({ reason: 'manual', focusOnly: true }) });

      LOCAL_LIBRARY = null;
      LOCAL_MEDIA = null;

      toast('已开始读取你选择的重点目录。它会边扫边出结果，随时可以停。');

      await refresh();

    } catch (e) {

      toast('启动失败：' + e.message);

      btn.disabled = false;

    }

  }



  if (act === 'scan-stop') {

    try {

      const r = await api('/api/scan/stop', { method: 'POST' });

      toast(r.ok ? '已请求停止。已扫到的部分保留。' : r.reason);

      await refresh();

    } catch (e) {

      toast('停止失败：' + e.message);

    }

  }



  if (act === 'scan-opt') {

    const key = btn.dataset.key;

    try {

      await api('/api/scan/options', { method: 'PATCH', body: JSON.stringify({ [key]: !!btn.checked }) });

      toast('设置已保存，下一轮扫描生效');

      await refresh();

    } catch (e) {

      toast('保存失败：' + e.message);

    }

  }



  if (act === 'add-exclusion') {

    const type = btn.dataset.type;

    const input = type === 'ext' ? $('#ex-ext') : $('#ex-dir');

    const value = ((input && input.value) || '').trim();

    if (!value) return toast(type === 'ext' ? '请填写扩展名，例如 .pdf' : '请填写要排除的目录路径');

    try {

      await api('/api/exclusions', { method: 'POST', body: JSON.stringify({ type, value }) });

      if (input) input.value = '';

      toast('已加入排除项');

      await refresh();

    } catch (e) {

      toast('添加失败：' + e.message);

    }

  }



  if (act === 'del-exclusion') {

    await api(`/api/exclusions/${btn.dataset.id}`, { method: 'DELETE' });

    toast('已恢复索引');

    await refresh();

  }



  if (act === 'exclude-dir') {

    const full = btn.dataset.path || '';

    const idx = Math.max(full.lastIndexOf('/'), full.lastIndexOf('\\'));

    const dir = idx > 0 ? full.slice(0, idx) : full;

    if (!confirm(`把下面这个目录排除出索引？\n\n${dir}\n\n它和它的子目录都不会再被读取；已有索引记录会被移出检索层。`)) return;

    try {

      await api('/api/exclusions', { method: 'POST', body: JSON.stringify({ type: 'dir', value: dir }) });

      toast('已排除：' + dir);

      await refresh();

    } catch (e) {

      toast('排除失败：' + e.message);

    }

  }



  if (act === 'browse-dir') {

    const box = $('#browse-box');

    const seed = ($('#ex-dir') && $('#ex-dir').value.trim()) || '';

    box.innerHTML = '<div class="hintline">正在读取目录…</div>';

    try {

      const t = await api(`/api/scan/tree?path=${encodeURIComponent(seed)}`);

      box.innerHTML = `<div class="tree">

        <div class="tree-head">

          <button class="btn sm ghost" data-act="browse-up" data-path="${esc(t.parent || '')}" ${t.parent ? '' : 'disabled'}>↑ 上一层</button>

          <span class="mono" style="font-size:11px">${esc(t.path)}</span>

        </div>

        <div class="tree-list">

          ${

            t.dirs

              .map(

                (d) => `<div class="tree-item ${d.skipped ? 'dim' : ''}">

              <button class="btn sm ghost" data-act="browse-into" data-path="${esc(d.path)}">进入</button>

              <span class="tree-name">${esc(d.name)}</span>

              <span class="tree-cnt">${d.entries < 0 ? '无权限' : d.entries + ' 项'}</span>

              <button class="btn sm" data-act="exclude-this" data-path="${esc(d.path)}">排除</button>

            </div>`

              )

              .join('') || '<div class="hintline">这个目录下没有子文件夹</div>'

          }

        </div>

      </div>`;

    } catch (e) {

      box.innerHTML = `<div class="hintline" style="color:var(--high)">${esc(e.message)}</div>`;

    }

  }



  if (act === 'browse-into') {

    const input = $('#ex-dir');

    if (input) input.value = btn.dataset.path;

    document.querySelector('[data-act="browse-dir"]').click();

    return;

  }



  if (act === 'browse-up') {

    const input = $('#ex-dir');

    if (input) input.value = btn.dataset.path;

    document.querySelector('[data-act="browse-dir"]').click();

    return;

  }



  if (act === 'exclude-this') {

    const dir = btn.dataset.path;

    if (!confirm(`把下面这个目录排除出索引？\n\n${dir}`)) return;

    try {

      await api('/api/exclusions', { method: 'POST', body: JSON.stringify({ type: 'dir', value: dir }) });

      toast('已排除：' + dir);

      await refresh();

    } catch (e) {

      toast('排除失败：' + e.message);

    }

  }



  if (act === 'local-search') {

    LOCAL.q = ($('#local-q') && $('#local-q').value.trim()) || '';

    await render();

  }



  if (act === 'persona-apply') {

    try {

      const r = await api('/api/persona/apply', { method: 'POST', body: JSON.stringify({}) });

      // 不给用户看 interests / watchKeywords 这种变量名

      const names = { school: '学校', college: '学院', major: '专业', grade: '年级', className: '班级', interests: '关注方向', watchKeywords: '关注关键词' };

      toast(

        r.filled.length

          ? `已填入：${r.filled.map((k) => names[k] || k).join('、')}`

          : '关注背景已经是这些内容了'

      );

      await refresh();

    } catch (e) {

      toast('填入失败：' + e.message);

    }

  }



  if (act === 'persona-refine') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 生成中…';

    const box = $('#persona-text');

    if (box) box.innerHTML = '<div class="hintline">正在请求模型（只发送文件名与统计）…</div>';

    try {

      const r = await api('/api/persona/refine', { method: 'POST', body: JSON.stringify({}) });

      if (box) {

        box.innerHTML = `<div class="ps-text">${esc(r.text)}</div>

          <div class="hintline">${esc(r.provider.label)} 生成 · 发送 ${r.sentChars} 字 · ${r.ms} ms · 只含文件名与统计，不含正文</div>`;

      }

      toast('已生成');

    } catch (e) {

      if (box) box.innerHTML = `<div class="hintline" style="color:var(--high)">${esc(e.message)}</div>`;

      toast('生成失败');

    }

    btn.disabled = false;

    btn.textContent = '让模型写一段话';

  }



  if (act === 'rc-tab') {

    receiptsTab = btn.dataset.tab;

    location.hash = btn.dataset.tab === 'filtered' ? '#/receipts/filtered' : '#/receipts';

    await render();

  }



  if (act === 'restore') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span>';

    try {

      const r = await api(`/api/filtered/${btn.dataset.run}/restore`, { method: 'POST' });

      toast(r.created ? '已重新捞回，去工作台看' : '这条已经捞回过了');

      await refresh();

      location.hash = '#/workbench';

    } catch (e) {

      toast('捞回失败：' + e.message);

      btn.disabled = false;

    }

  }



  if (act === 'pick-dir') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 等待选择…';

    try {

      const r = await api('/api/dirs/pick', { method: 'POST' });

      if (r.cancelled) {

        toast('已取消');

      } else if (r.fence && !r.fence.ok) {

        toast('这个位置不能用：' + r.fence.reason);

      } else {

        $('#dir-path').value = r.path;

        toast('已选择，点「授权并索引」继续');

      }

    } catch (e) {

      toast(e.message || '当前系统不支持选择器，请手动粘贴路径');

    }

    btn.disabled = false;

    btn.textContent = '选择文件夹…';

  }



  if (act === 'focus-recommend') {

    btn.disabled = true;

    const label = btn.textContent;

    btn.innerHTML = '<span class="spin"></span> 正在设置…';

    try {

      const r = await api('/api/focus-dirs/recommend', { method: 'POST', body: JSON.stringify({}) });

      const added = r.added || [];

      const skipped = r.skipped || [];

      if (added.length) {

        toast(`已设为可读：${added.map((a) => a.label).join('、')}`);

      } else {

        toast(skipped.length ? `没有可设置的文件夹：${skipped[0].reason}` : '这些文件夹已经设为可读了');

      }

      await refresh();

    } catch (e) {

      toast(e.message || '设置失败');

      btn.disabled = false;

      btn.textContent = label;

    }

    return;

  }



  if (act === 'purge') {

    const typed = prompt(

      '这会清空：快照、索引、执行回执、模型调用记录、全部发现。\n保留：关注网站、授权目录、关注背景。\n\n不可恢复。确认请输入 DELETE：'

    );

    if (typed !== 'DELETE') return toast('已取消');

    try {

      const r = await api('/api/data/purge', { method: 'POST', body: JSON.stringify({ confirm: 'DELETE' }) });

      toast(`已清空：发现 ${r.removed.findings} 条、快照 ${r.removed.snapshots} 份、回执 ${r.removed.runs} 条`);

      await refresh();

    } catch (e) {

      toast('清空失败：' + e.message);

    }

  }



  if (act === 'save-profile') {

    const split = (v) =>

      String(v || '')

        .split(/[，,、;；]/)

        .map((x) => x.trim())

        .filter(Boolean);

    const payload = {

      school: $('#pf-school')?.value.trim() || '',

      college: $('#pf-college')?.value.trim() || '',

      major: $('#pf-major')?.value.trim() || '',

      grade: $('#pf-grade')?.value.trim() || '',

      className: $('#pf-className')?.value.trim() || '',

      interests: split($('#pf-interests')?.value),

      watchKeywords: split($('#pf-keywords')?.value),

    };

    try {

      await api('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) });

      toast('已保存。下一次检查就会用这个背景判断。');

      await refresh();

    } catch (e) {

      toast('保存失败：' + e.message);

    }

  }



  if (act === 'save-interval') {

    const v = Number($('#global-interval').value);

    if (!v || v < 1) return toast('请输入大于 0 的分钟数');

    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ intervalMinutes: v }) });

    toast(`全局默认周期已改为 ${v} 分钟`);

    await refresh();

  }



  if (act === 'toggle-demo') {

    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ demoMode: !(S.demoMode !== false) }) });

    toast(S.demoMode !== false ? '已隐藏演示来源（数据保留）' : '已显示演示来源');

    await refresh();

  }



  if (act === 'toggle-auto-add') {

    const now = !!(S.settings && S.settings.discovery && S.settings.discovery.autoAdd);

    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ discovery: { autoAdd: !now } }) });

    toast(now ? '已改为「只推荐」：新来源一律等你确认' : '已开启自动加入：仅高置信候选，单轮最多 3 个');

    await refresh();

  }



  if (act === 'toggle-notify') {

    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ notify: { desktop: !S.status.notifyEnabled } }) });

    toast(S.status.notifyEnabled ? '已关闭桌面通知' : '已开启桌面通知');

    await refresh();

  }



  if (act === 'notify-test') {

    btn.disabled = true;

    btn.innerHTML = '<span class="spin"></span> 发送中…';

    try {

      const r = await api('/api/notify/test', { method: 'POST' });

      if (r.result.ok) toast(`已通过「${r.result.label}」发送，看看右上角`);

      else toast('发送失败：' + (r.result.error || '通道不可用'));

      await refresh();

    } catch (e) {

      toast('发送失败：' + e.message);

      btn.disabled = false;

    }

  }



  if (act === 'edit-source') {

    const s = S.status.sources.find((x) => x.id === btn.dataset.id);

    if (!s) return;

    const name = prompt('来源名称：', s.name);

    if (name === null) return;

    const category = prompt('类型（例如：学院官方通知 / 竞赛公告 / 未分类）：', s.category || '');

    if (category === null) return;

    const interval = prompt('检查周期（分钟）：', String(s.intervalMinutes));

    if (interval === null) return;

    await api(`/api/sources/${s.id}`, {

      method: 'PATCH',

      body: JSON.stringify({

        name: name.trim() || s.name,

        category: category.trim() || s.category,

        intervalMinutes: Number(interval) || s.intervalMinutes,

      }),

    });

    toast('已更新');

    await refresh();

  }



  if (act === 'del-source') {

    const ok = confirm(

      `删除来源「${btn.dataset.name}」？\n\n它会被从监控列表移除，之后不再检查。\n已经生成的发现和执行回执会保留。`

    );

    if (!ok) return;

    await api(`/api/sources/${btn.dataset.id}`, { method: 'DELETE' });

    toast('已删除。历史发现仍保留。');

    await refresh();

  }



  if (act === 'finish-setup') {

    const consent = $('#setup-consent')?.checked;

    const errBox = $('#setup-consent-error');

    if (errBox) errBox.textContent = '';

    if (!consent) {

      if (errBox) errBox.textContent = '请先勾选上面的确认框后再开启监控';

      $('#setup-consent')?.focus();

      return toast('请先勾选上面的确认框');

    }

    try {

      await api('/api/setup/complete', { method: 'POST', body: JSON.stringify({ consent: true }) });

      toast('已确认，开始使用');

      // 必须先刷新 S 再判断：授权完成前 onboarding.needed 还是 false，

      // 拿旧快照判断会把人直接丢回空看板。

      await refresh();

      location.hash = '#/opportunities';

      await render();

    } catch (e) {

      toast('未能完成：' + e.message);

    }

  }

});



async function refresh() {

  try {

    await loadState();

    await render();

  } catch (e) {

    console.error(e);

  }

}



const ROUTE_SCROLL=new Map();let ROUTE_ACTIVE=location.hash;
window.addEventListener('scroll',()=>ROUTE_SCROLL.set(ROUTE_ACTIVE,window.scrollY),{passive:true});
window.addEventListener('hashchange', async () => {
  // 浏览器前进/后退时自动关闭残留弹层，防止遮罩卡住页面；引导自身切步时放行
  const tourStepping = !!(window.SIFT_TOUR?.active && window.SIFT_TOUR.activeRoute === location.hash);
  if (!tourStepping) {
    if (window.SIFT_TOUR && typeof window.SIFT_TOUR.dismiss === 'function') { try { window.SIFT_TOUR.dismiss(); } catch {} }
    for (const dialog of document.querySelectorAll('dialog[open]')) { try { dialog.close(); } catch {} }
    const stray = document.querySelectorAll('[aria-modal="true"]');
    if (stray.length) {
      stray.forEach(el => el.remove());
      document.querySelectorAll('.sift-tour-shade, .modal-shade, .shade').forEach(el => el.remove());
      const appEl = document.querySelector('.app'); if (appEl) appEl.inert = false;
    }
  }
  ROUTE_ACTIVE=location.hash;
  const scroll=ROUTE_SCROLL.get(ROUTE_ACTIVE)||0;
  await render();
  window.scrollTo(0,scroll);
});



(async function init() {

  if(!location.hash||location.hash==='#/'||location.hash==='#'){history.replaceState(null,'',location.pathname+location.search+'#/opportunities');ROUTE_ACTIVE=location.hash;}
  await refresh();

  let sharedProfileKnown=false;
  try {
    const shared=await USER_PROFILE_UI.load();
    sharedProfileKnown=!!shared.confirmedAt;
    if(!shared.confirmedAt&&!location.hash){location.hash='#/profile';return;}
  }catch(e){console.warn('个人资料暂时未读到：',e.message);}


  // 首次启动（未完成授权确认）直接落在引导页，而不是让人以为"已经在正常工作"

  if (S && S.setupCompleted === false && !location.hash) {

    location.hash = '#/setup';

    return;

  }

  // 授权完不等于会用。新用户先看一屏"30 秒看懂"，而不是一整套看板 ——

  // 一上来摊开 9 个菜单和一堆术语，只会让人找不到"这跟我有什么关系"。

  if (S && S.onboarding && S.onboarding.needed && !location.hash && !sharedProfileKnown) {

    location.hash = '#/welcome';

    return;

  }

  clearInterval(timer);

  timer = setInterval(async () => {

    // 只在页面可见时自动刷新，避免在后台空转

    if (document.hidden) return;

    try {

      await loadState({ slim: true });

      pollFailures = 0;

      const { name } = currentRoute();

      // 正在往输入框里打字时不整页重绘：重绘会清掉已输入的字符、也会丢焦点。

      // 只更新侧栏状态，等用户离开输入框后下一轮自然恢复。

      if(TODAY_UI.isBusy()){renderChrome();return;}
      const typing = document.activeElement && ['src-url', 'local-q', 'lib-q', 'ws-q', 'contest-query', 'notice-text-input', 'notice-source-input', 'local-onboard-path'].includes(document.activeElement.id);

      if (typing || document.activeElement?.closest('.ws') || document.activeElement?.closest('.opp-profile') || document.activeElement?.closest('.custody-composer') || document.activeElement?.closest('.custody-card') || (document.activeElement?.matches('input,textarea,select')&&document.activeElement?.closest('.career-more,.quiet-platforms')) || document.activeElement?.closest('.career-feedback') || REVIEW_BUSY) {

        renderChrome();

        return;

      }

      if(name==='opportunities'){if(await TODAY_UI.refreshOpportunities()){const r=currentRoute();if(r.name==='opportunities'&&!TODAY_UI.isBusy())$('#view').innerHTML=viewOpportunities(r.arg);renderChrome();}else renderChrome();}
      else if(name==='workbench'){const before=JSON.stringify([TODAY_UI.actionItems(),TODAY_UI.data?.completed,TODAY_UI.data?.noticeCustody]);await TODAY_UI.load();if(before!==JSON.stringify([TODAY_UI.actionItems(),TODAY_UI.data?.completed,TODAY_UI.data?.noticeCustody]))TODAY_UI.renderCurrent();else renderChrome();}
      else if (['system', 'sources', 'cards', 'receipts', 'local', 'library', 'contests'].includes(name)) await render();

      else renderChrome();

    } catch (e) {

      // 原来这里是空的：后台挂了、接口 500、JSON 解析失败，页面都装作一切正常。

      // 连续失败两次就把状态条改成"数据可能是旧的"，而不是让用户看着过期数字做决定。

      pollFailures++;

      console.warn(`[SIFT] 自动刷新失败（连续 ${pollFailures} 次）`, e);

      try {

        renderChrome();

      } catch {}

    }

  }, 3000);

})();



// 输入框内容存一份：页面上别处触发重绘时，能把用户已经打的字填回去

document.addEventListener('input', (e) => {

  if (e.target && e.target.id === 'src-url') SRC_QUERY = e.target.value;

  if(e.target?.id === 'contest-query') CONTEST_FILTER.query=e.target.value;

});



document.addEventListener('change',e=>{

  if(e.target?.id==='contest-status') {CONTEST_FILTER.status=e.target.value;CONTEST_FILTER.page=0;$('#view').innerHTML=viewContests();}

});



function saveOpportunityDraft(event) {

 const target=event.target;if(!target?.id?.startsWith('opp-'))return;

 const key=target.id.startsWith('opp-pf-')?target.id.slice(7):{'opp-confirm':'confirm','opp-allow-model':'allowModel'}[target.id];

 if(!key&&!target.id.startsWith('opp-ctx-'))return;

 if(!OPP_DRAFT)OPP_DRAFT={...OPP_DATA?.profile,confirm:!!OPP_DATA?.identityConfirmed,allowModel:!!(OPP_DATA?.identityConfirmed&&OPP_DATA?.allowModel)};

 if(target.id.startsWith('opp-ctx-'))OPP_DRAFT.opportunityContext={...(OPP_DRAFT.opportunityContext||{}),[target.id.slice(8)]:target.value};else OPP_DRAFT[key]=target.type==='checkbox'?target.checked:target.value;

}

document.addEventListener('input',saveOpportunityDraft);

document.addEventListener('change',saveOpportunityDraft);

document.addEventListener('click',async e=>{

 const button=e.target.closest?.('[data-act]');if(!button||button.disabled)return;

 const act=button.dataset.act;if(!act.startsWith('opp-'))return;

 if(act==='opp-copy-resource'){try{await navigator.clipboard.writeText(button.dataset.path||'');toast('已复制文件路径');}catch{toast('复制未成功，请在本地资料页复制路径');}return;}
 if(act==='opp-feedback'){
  const card=button.closest('.opp-card');button.disabled=true;
  try{await api('/api/opportunities/'+encodeURIComponent(button.dataset.id)+'/feedback',{method:'POST',body:JSON.stringify({kind:card.querySelector('.notice-feedback-kind').value,detail:card.querySelector('.notice-feedback-detail').value})});toast('反馈已记录，核实后用于改进');}
  catch(error){toast(error.message);}finally{button.disabled=false;}return;
 }

 button.disabled=true;

 try {

  if(act==='opp-save-profile') {

   const body=Object.fromEntries(['school','college','major','grade','education'].map(k=>[k,document.getElementById('opp-pf-'+k)?.value.trim()||'']));

   body.interests=(document.getElementById('opp-pf-interests')?.value||'').split(/[,，、]/).map(s=>s.trim()).filter(Boolean);

   body.opportunityContext=Object.fromEntries(['campus','skills','experiences','goals','currentProjects','availability','opportunityTypes','teamPreference'].map(k=>[k,document.getElementById('opp-ctx-'+k)?.value.trim()||'']));
   body.confirm=!!document.getElementById('opp-confirm')?.checked;body.allowModel=!!document.getElementById('opp-allow-model')?.checked;

   OPP_DATA=await api('/api/opportunities/profile',{method:'POST',body:JSON.stringify(body)});OPP_DRAFT=null;await loadState();toast(body.allowModel?'身份已保存，开始核对公开赛事通知':'身份已保存，AI推荐暂未开启');

  }

  if(act==='opp-review-profile'){await api('/api/opportunities/refresh',{method:'POST',body:JSON.stringify({reviewProfile:true})});toast('已按新身份核对本板块前三条，结果会自动更新');}
  if(act==='opp-analyze'){await api('/api/opportunities/'+encodeURIComponent(button.dataset.id)+'/analyze',{method:'POST',body:'{}'});toast('已请求核对这一条，结果会自动更新');}
  if(act==='opp-run') {await api('/api/opportunities/refresh',{method:'POST',body:'{}'});toast('已开始检查，结果会自动更新');}

  if(act==='opp-status') {OPP_DATA=await api('/api/opportunities/'+button.dataset.id+'/status',{method:'POST',body:JSON.stringify({status:button.dataset.status})});toast('已更新，不会替你报名或提交');}

  await render();

 }catch(error){toast(error.message);button.disabled=false;}

});



document.addEventListener('click',async e=>{

  const button=e.target.closest?.('[data-act]');if(!button || button.disabled)return;

  const act=button.dataset.act;

  if(act==='contest-page') {CONTEST_FILTER.page=Number(button.dataset.page)||0;$('#view').innerHTML=viewContests();window.scrollTo(0,0);}

  if(act==='contest-search') {CONTEST_FILTER.page=0;$('#view').innerHTML=viewContests();}

  if(act==='contest-retry') {CONTEST_CATALOG=null;CONTEST_ERROR='';await render();}

});



// 搜索框：回车即搜（资料夹的搜索框原来只有点按钮才有反应）

document.addEventListener('keydown', (e) => {

  if (e.key !== 'Enter' || !e.target) return;

  const act = { 'local-q': 'local-search', 'lib-q': 'lib-search', 'src-url': 'add-source', 'contest-query':'contest-search', 'ws-q':'ws-search' }[e.target.id];

  if (!act) return;

  e.preventDefault();

  document.querySelector(`[data-act="${act}"]`)?.click();

});



/* 侧栏「更多」：默认收起，点开记住状态。

   注意不放进 render —— 元素是静态的，绑一次就够，反复绑定会叠加。 */

document.addEventListener('click', (e) => {

  const btn = e.target.closest && e.target.closest('#nav-more-btn, #mobile-menu-trigger');

  if (!btn) return;

  e.preventDefault();

  const box = document.getElementById('nav-more');

  if (!box) return;

  const open = box.classList.toggle('open');
  const expanded = String(open);
  document.getElementById('nav-more-btn')?.setAttribute('aria-expanded', expanded);
  document.getElementById('mobile-menu-trigger')?.setAttribute('aria-expanded', expanded);
  const narrow = window.matchMedia('(max-width: 760px)').matches;
  document.body.classList.toggle('mobile-nav-open', narrow && open);
  if (!narrow) {
    try { localStorage.setItem('sift.navMore', open ? '1' : '0'); } catch {}
  }

});



// 表单草稿只在本次浏览器内保存，切换记录不清掉正在编辑的输入。

document.addEventListener('input', e => {

 const key = {'review-before':'before','review-after':'after','review-material':'material','review-background':'background'}[e.target?.id];

 if(key) REVIEW_FORM[key]=e.target.value;

});



// Presentation only. Existing same-origin APIs own monitoring, retries and receipts.
window.SYSTEM_UI=Object.freeze({
 esc:value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 sites(){return (S?.status?.sources||[]).filter(s=>s.enabled!==false);},
 errorText(value){
  const text=String(value||'');
  if(/CERT_HAS_EXPIRED|证书.*过期/i.test(text))return '对方网站安全证书已过期，暂无法自动获取，可前往官网核实。';
  if(/CERT|证书|SSL|TLS/i.test(text))return '对方网站的安全连接暂时无法确认，可稍后重试或前往官网核实。';
  if(/timeout|超时|aborted/i.test(text))return '对方网站响应较慢，本次未读取完成，可稍后重试。';
  if(/403|401|登录|校验/.test(text))return '该页面需要登录或访问验证，请前往官网查看。';
  if(/404/.test(text))return '原页面暂时找不到了，请核实官网是否更换了地址。';
  return '暂时无法自动获取该网站的内容，可稍后重试或前往官网核实。';
 },
 summary(){
  if(S?.setupCompleted===false)return '等待你确认监控授权';
  const sites=this.sites(),good=sites.filter(s=>s.health==='ok').length,failed=sites.filter(s=>['error','stale'].includes(s.health)).length,unknown=sites.length-good-failed;
  return `${good}/${sites.length} 正常${failed?' · '+failed+' 异常':''}${unknown?' · '+unknown+' 待检查':''}`;
 },
 introduction(){
  const sites=this.sites().filter(s=>s.mode!=='demo'),count=sites.length;
  const start=S?.setupCompleted===false?`已为你准备 ${count} 个官网来源，确认开启监控后自动巡检`:S?.status?.scheduler?.paused?`已关注 ${count} 个官网，当前自动监控已暂停`:S?.status?.scheduler?.backgroundRunning===false?`已关注 ${count} 个官网，当前自动监控未运行`:`正在为你自动监控 ${count} 个官网，按当前身份筛选实习与竞赛`;
  return `<p class="opportunity-introduction">${this.esc(start)}。</p>`;
 },
 header(activeTab='system'){
  const subs={
   system:'查看自动监控健康状态；有网站超时或读取失败时，可直接一键重试或打开官网核实。',
   receipts:'记录后台每次自动巡检、内容变动与 AI 核对的时间线，确保不漏报、可追溯。',
   governance:'清楚列出 SIFT 会自动做什么、绝不做什么，以及数据存放在哪里。'
  };
  return `<div class="page-head opp-page-head"><div><h1 class="page-title">运行与回执</h1><div class="page-sub">${this.esc(subs[activeTab]||subs.system)}</div></div></div>
  <div class="opp-tabs">
   <a class="${activeTab==='system'?'active':''}" href="#/system">异常与重试</a>
   <a class="${activeTab==='receipts'?'active':''}" href="#/receipts">执行回执</a>
   <a class="${activeTab==='governance'?'active':''}" href="#/governance">权限边界</a>
  </div>`;
 },
 render(){
  const e=this.esc,d=TODAY_UI.data,failures=(d?.items||[]).find(x=>x.kind==='source-failures')?.sources||[],config=(d?.items||[]).filter(x=>x.kind==='model');
  const sites=this.sites(),good=sites.filter(s=>s.health==='ok').length,failedCount=sites.filter(s=>['error','stale'].includes(s.health)).length;
  const stats=`<div class="statusbar" style="margin-bottom:18px"><div class="sb-cell"><span class="sb-k">监控官网</span><span class="sb-v">${sites.length} 个</span></div><div class="sb-cell"><span class="sb-k">读取正常</span><span class="sb-v">${good} 个</span></div><div class="sb-cell"><span class="sb-k">需要处理</span><span class="sb-v ${failedCount?'':'dim'}">${failedCount} 个</span></div></div>`;
  const sources=failures.map(s=>`<article class="panel system-source"><div class="panel-body"><h2>${e(s.name)}</h2><p>${e(this.errorText(s.error))}</p>${TODAY_UI.url(s.url)?`<a class="btn sm" href="${TODAY_UI.url(s.url)}" target="_blank" rel="noopener">前往官网查看</a>`:''}<details class="system-technical"><summary>错误详情</summary><pre>${e(s.error)}</pre></details></div></article>`).join('');
  return this.header('system')+stats+(!d?'<p role="status">正在读取监控状态…</p>':`<section class="system-sources"><div class="section-head"><h2>需要处理的异常网站</h2>${failures.length?`<button class="btn primary sm" data-today-retry ${d.retryBatch?.status==='running'?'disabled':''}>${d.retryBatch?.status==='running'?'正在重新获取…':'一键重试全部异常'}</button>`:''}</div>${sources||'<div class="panel"><div class="panel-body"><p style="margin:0">当前全部监控官网均读取正常，没有待处理异常。</p></div></div>'}</section>${d.retryBatch?`<details class="panel system-batch"><summary>最近一次重试记录</summary><div class="panel-body">${TODAY_UI.retry(d.retryBatch,{compact:true})}</div></details>`:''}<details class="panel system-settings"><summary>AI 额度与本地资料状态</summary><div class="panel-body">${config.map(x=>`<p>${e(x.title)}，配置本机 AI Key 后可开启深度解读。</p>`).join('')}<div class="opp-actions"><button class="btn sm" data-system-model-settings>配置 AI Key</button><a class="btn sm" href="#/local/settings">管理本地文件夹</a></div><p class="hintline">本地已索引 ${d.reading?.indexed??0} 份文档（已登记 ${d.reading?.registered??0} 个文件）。</p></div></details>`);
 }
});

document.addEventListener('click',async event=>{
 if(!event.target.closest?.('[data-system-model-settings]'))return;
 location.hash='#/opportunities';
 for(let i=0;i<40;i++){
  const settings=document.querySelector('#career-model-settings');
  if(settings){settings.open=true;settings.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});settings.querySelector('#career-api-key')?.focus();return;}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 toast('模型设置暂未载入，请在机会中心稍后重试。');
});

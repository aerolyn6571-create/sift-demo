// Presentation of existing actions/evidence. Opening a local file never submits it to AI.
const ACTION_UI=Object.freeze({
 esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));},
 priority(item,now=Date.now()){
  const explicit=item.relatedMaterials?.deadline||item.deadline||{};
  const candidates=[explicit.at,explicit.date,explicit.current,...(item.result?.findings||[]).flatMap(f=>(f.conflicts||[]).map(c=>c.sourceDate))].filter(Boolean);
  const value=candidates.find(x=>/^(20\d{2})[-年]\d{1,2}[-月]\d{1,2}/.test(String(x)));
  const severity=item.severity||item.result?.findings?.[0]?.severity||'low';
  const unknown={bucket:3,label:'时间待核实',at:null,severity,source:null};if(!value)return unknown;
  const m=/^(20\d{2})[-年](\d{1,2})[-月](\d{1,2})日?/.exec(String(value));if(!m)return unknown;
  let date=`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  if(new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toISOString().slice(0,10)!==date)return unknown;
  let time=explicit.time||(/T(\d{2}:\d{2})/.exec(String(value))||[])[1]||null;
  if(/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(String(value))&&Number.isFinite(Date.parse(value))){const china=new Date(Date.parse(value)+8*3600000).toISOString();date=china.slice(0,10);time=china.slice(11,16);}
  if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return unknown;
  const at=Date.parse(date+'T'+(time?time+':00':'23:59:59')+'+08:00');
  const today=new Date(now+8*3600000).toISOString().slice(0,10),days=Math.round((Date.parse(date+'T12:00:00+08:00')-Date.parse(today+'T12:00:00+08:00'))/86400000);
  const overdue=at<now,bucket=overdue?2:days===0?0:1;
  const label=overdue?'已逾期 · '+date+(time?' '+time:''):days===0?'今天截止'+(time?' · '+time:' · 具体时刻待确认'):days===1?'明天截止'+(time?' · '+time:''):days+'天后截止 · '+date+(time?' '+time:'');
  return {bucket,label,at,severity,source:explicit.source==='user_confirmed'?'用户确认的最新日期':'已记录的明确日期'};
 },
 sortTasks(items,now=Date.now()){
  const rank={high:3,medium:2,low:1};
  return items.map((x,index)=>({...x,priority:this.priority(x.item,now),index})).sort((a,b)=>a.priority.bucket-b.priority.bucket||(a.priority.at!==null&&b.priority.at!==null?(a.priority.bucket===2?b.priority.at-a.priority.at:a.priority.at-b.priority.at):0)||(rank[b.priority.severity]||0)-(rank[a.priority.severity]||0)||a.index-b.index);
 },
 url(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!/^(?:localhost|127\.|0\.|\[::1\])/i.test(u.hostname)?this.esc(u.href):'';}catch{return '';}},
 steps(actions){const list=[...new Set((actions||[]).filter(x=>typeof x==='string'&&x.trim()))];return list.length?`<ol class="action-steps">${list.map((s,i)=>`<li><span class="action-step-number" aria-hidden="true">${i+1}</span><div>${this.esc(s)}</div></li>`).join('')}</ol>`:'<p class="hintline">还没有足够依据给出具体处理步骤，请先核对正式通知。</p>';},
 links(texts){const urls=[...new Set((texts||[]).flatMap(t=>String(t||'').match(/https?:\/\/[^\s<>"）)，。；]+/g)||[]))].filter(u=>this.url(u)).slice(0,6);return urls.length?`<div class="opp-actions">${urls.map(u=>`<a class="btn" href="${this.url(u)}" target="_blank" rel="noopener noreferrer">打开资料中的网页 · ${this.esc(new URL(u).hostname)}</a>`).join('')}</div>`:'';},
 files(files,{title='相关本地资料',note=''}={}){
  const seen=new Set(),items=(files||[]).filter(f=>{const key=f.path||f.absPath||f.id;if(!key||seen.has(key))return false;seen.add(key);return true;});
  if(!items.length)return '';
  return `<section class="action-files"><h3>${this.esc(title)} <span>${items.length} 份</span></h3>${note?`<p class="hintline">${this.esc(note)}</p>`:''}${items.map(f=>`<div class="action-file"><div><strong>${this.esc(f.name||f.relPath||f.path?.split(/[\\/]/).pop()||'本地文件')}</strong>${f.reason?`<p>${this.esc(f.reason)}</p>`:''}${f.quote?`<blockquote>${this.esc(f.quote)}</blockquote>`:''}${f.path||f.absPath?`<div class="action-file-path">${this.esc(f.path||f.absPath)}</div>`:''}</div><div class="opp-actions"><button class="btn" data-act="local-preview" data-path="${this.esc(f.path||f.absPath||'')}" data-file-id="${this.esc(f.id||'')}">打开资料</button>${f.path||f.absPath?`<button class="btn ghost" data-act="copy-path" data-path="${this.esc(f.path||f.absPath)}">复制路径</button>`:''}</div></div>`).join('')}</section>`;
 },
 caseFiles(c,findings=[],files=[]){
  const selected=findings.filter(f=>(c.evidence?.findingIds||[]).includes(f.id));
  return selected.flatMap(f=>(f.localRefs||[]).map(ref=>{const known=files.find(x=>(ref.fileId||ref.id)&&x.id===(ref.fileId||ref.id));return known?{...known,...ref}:ref;}));
 }
});

if(typeof document!=='undefined')(()=>{
 let dialog=null,serial=0;
 const esc=ACTION_UI.esc;
 async function preview(button){
  const token=++serial;
  if(!dialog){dialog=document.createElement('dialog');dialog.className='local-preview-dialog';document.body.append(dialog);dialog.addEventListener('close',()=>{serial++;dialog.innerHTML='';});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});}
  dialog.innerHTML='<header><strong>打开本地资料</strong><button class="btn" data-act="close-local-preview">关闭，回到原处</button></header><p role="status">正在读取已登记的文件…</p>';
  if(!dialog.open)dialog.showModal();
  try{
   const params=new URLSearchParams(button.dataset.path?{path:button.dataset.path}:{id:button.dataset.fileId});
   const response=await fetch('/api/local-assets/resolve?'+params),item=await response.json();
   if(!response.ok)throw new Error(item.error||'暂时无法打开这份文件。');
   if(token!==serial||!dialog.open)return;
   const source=item.contentUrl;
   dialog.innerHTML=`<header><strong>${esc(item.name)}</strong><button class="btn" data-act="close-local-preview">关闭，回到原处</button></header><p class="action-file-path">${esc(item.path)}</p><div class="local-preview-body">${item.mode==='image'?`<img src="${esc(source)}" alt="${esc(item.name)}">`:item.mode==='pdf'?`<iframe src="${esc(source)}" title="${esc(item.name)}"></iframe>`:item.mode==='text'?'<pre role="status">正在读取原文件…</pre>':'<p>此格式请下载后用电脑上的软件打开。原文件不会被修改。</p>'}</div><footer><a class="btn" href="${esc(source)}&download=1" download>下载原文件</a><button class="btn" data-act="copy-path" data-path="${esc(item.path)}">复制路径</button><span class="hintline">仅在本机查看，不会发送给模型。</span></footer>`;
   const image=dialog.querySelector('img');if(image)image.onerror=()=>{if(token===serial)dialog.querySelector('.local-preview-body').innerHTML='<p role="alert">原图片无法读取或浏览器不支持该格式，可复制路径到电脑上核实。</p>';};
   if(item.mode==='text'){
    const r=await fetch(source);const text=await r.text();if(token!==serial||!dialog.open)return;
    if(!r.ok)throw new Error((()=>{try{return JSON.parse(text).error;}catch{return '原文件暂时无法读取。';}})());
    dialog.querySelector('pre').textContent=text.slice(0,300000);if(text.length>300000)dialog.querySelector('pre').append('\n\n（预览已截断，完整内容请下载查看。）');
   }
  }catch(e){if(token===serial&&dialog.open){const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=e.message;dialog.replaceChildren(dialog.querySelector('header'),p);}}
 }
 window.SIFT_OPEN_LOCAL_PREVIEW=preview;
 document.addEventListener('click',e=>{
  const button=e.target.closest?.('[data-act]');if(!button)return;
  if(button.dataset.act==='local-preview'){e.preventDefault();e.stopImmediatePropagation();preview(button);}
  if(button.dataset.act==='close-local-preview'){e.preventDefault();dialog?.close();}
  if(button.dataset.act==='inline-advice'){
   e.preventDefault();e.stopImmediatePropagation();const details=document.getElementById(button.dataset.target);if(!details)return;
   details.open=!details.open;button.textContent=details.open?'收起处理步骤':'查看处理建议';if(details.open)details.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  if(button.dataset.act==='view-back'){e.preventDefault();window.siftGoBack?window.siftGoBack():location.assign('#/opportunities');}
 });
 document.addEventListener('error',e=>{const img=e.target;if(!img?.matches?.('.local-media-preview'))return;img.hidden=true;const message=document.createElement('p');message.className='hintline';message.setAttribute('role','alert');message.textContent='原图片暂时无法读取。可点“放大查看”核实，或复制路径到电脑上打开。';img.parentElement.append(message);},true);
})();

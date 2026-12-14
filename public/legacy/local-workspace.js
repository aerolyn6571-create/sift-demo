// 仅使用已有资料列表和扫描统计，不读取新文件、不改变权限。
const LOCAL_WORKSPACE_UI=Object.freeze({
 esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));},
 matches(x,q){return !q||String(q).normalize('NFKC').toLowerCase().trim().split(/[\s,，、]+/).every(k=>[x.name,x.path,x.excerpt,...(x.tags||[])].join(' ').normalize('NFKC').toLowerCase().includes(k));},
 icon(kind){const paths={documents:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>',images:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',audio:'<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',video:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4z"/>',disk:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18M7 16h1M11 16h1"/>'};return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]||paths.documents}</svg>`;},
 normalize(p){return String(p||'').replace(/\\/g,'/').replace(/\/$/,'').toLowerCase();},
 under(p,root){const a=this.normalize(p),b=this.normalize(root);return a===b||a.startsWith(b+'/');},
 groups:[{key:'documents',name:'文档与文本',icon:'▤'},{key:'images',name:'图片',icon:'▧',exts:['.png','.jpg','.jpeg','.gif','.webp','.bmp','.svg','.heic','.tif','.tiff']},{key:'audio',name:'音频',icon:'♫',exts:['.mp3','.wav','.m4a','.aac','.flac','.ogg','.wma']},{key:'video',name:'视频',icon:'▷',exts:['.mp4','.mov','.avi','.mkv','.wmv','.webm','.m4v']}],
 render({library,error='',scan={},filters={},scanLabel='状态尚未读取',scanNote='',foreign=0,mediaData=null,mediaError='',mediaLoading=false,recommendedDirs=[],focusDirs=[]}){
  const esc=this.esc,f=filters,media=f.type&&f.type!=='documents',group=this.groups.find(g=>g.key===f.type)||this.groups[0];
  const head=`<div class="page-head"><div><h1 class="page-title">本地资料</h1><div class="page-sub">选一个存放课程、简历或竞赛资料的文件夹，就能按主题归类、搜正文并关联机会。</div></div><div class="head-actions"><button type="button" class="btn primary" data-local-pick-dir>+ 选择文件夹</button><button class="btn" data-act="reload-page">刷新资料</button><a class="btn" href="#/local/settings">资料设置</a></div></div>`;
  if(!library)return head+`<div class="panel"><div class="panel-body">${error?'资料列表暂时没读到，请刷新重试；不能据此判断没有文件。':'正在读取已有资料…'}</div></div>`;
  const fileOrder=x=>/\.(pdf|docx?|pptx?|xlsx?|odt|rtf)$/i.test(x.ext||x.name)?0:/\.(txt|md|csv)$/i.test(x.ext||x.name)?1:2;
  const all=[...(library.items||[])].sort((a,b)=>fileOrder(a)-fileOrder(b)||String(b.mtime||'').localeCompare(String(a.mtime||''))),volumes=scan.volumes||[],cats=library.categories||[];
  const isFreshEmpty=!media&&all.length===0&&!f.q&&!f.drive&&!f.category&&!f.dir;
  if(isFreshEmpty){
   const running=!!scan.running,job=scan.job||{};
   const rawRecs=(recommendedDirs||[]).filter(c=>c.exists);
   const labelCounts=rawRecs.reduce((m,c)=>{const k=c.label||c.path;m[k]=(m[k]||0)+1;return m;},{});
   const seenPaths=new Set();
   const validRecs=rawRecs.filter(c=>{const k=this.normalize(c.path);if(seenPaths.has(k))return false;seenPaths.add(k);return true;}).map(c=>{const base=c.label||c.path;const drive=/^[a-z]:/i.test(c.path)?c.path.slice(0,2).toUpperCase():'';return {...c,displayLabel:labelCounts[base]>1&&drive?`${base} (${drive})`:base};});
   const currentDirs=focusDirs?.length?focusDirs:(scan.focusDirs||[]);
   const progressBox=running
    ? `<div class="panel cold-start-card is-crawling" role="status" aria-live="polite" style="margin-bottom:14px"><div class="panel-body"><div class="cold-start-head"><span class="live-dot"></span><strong>正在扫描你指定的本地文件夹…</strong></div><p class="hintline">${job.phase==='extract'?`正在读取文档正文：${Number(job.pendingDone||0)} / ${Number(job.pendingTotal||0)} 份（已提取 ${Number(job.extracted||0)} 份）`:`正在登记文件：已发现 ${Number(job.discovered||0)} 个${job.docFound?`（文档 ${Number(job.docFound)} 份）`:''}`}</p></div></div>`
    : '';
   const emptyReason=currentDirs.length&&!running
    ? `<div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:#f8f7f3;border:1px solid #e4e0d7">
       <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <strong style="font-size:14px">已添加 ${currentDirs.length} 个文件夹，但里面暂未找到 PDF / Word / PPT / TXT 等文档</strong>
        <button type="button" class="btn sm" data-local-start-scan>重新扫描</button>
       </div>
       <p class="hintline" style="margin:6px 0 8px">当前扫描目录：${currentDirs.map(d=>`<span>${esc(d.label||d.path)}</span>${d.id?` <button type="button" class="linkbtn" data-local-remove-dir="${esc(d.id)}" style="font-size:12px">移除</button>`:''}`).join(' · ')}。请点上方「从电脑选择文件夹…」挑你真正放课件、简历或竞赛材料的目录。</p>
      </div>`
    : '';
   return head+progressBox+`<section class="panel local-onboard-card"><div class="panel-body">
    <h2 style="margin:0 0 6px;font-size:17px">把放资料的文件夹指给 SIFT</h2>
    <p class="hintline" style="margin:0 0 14px">支持 PDF、Word、PPT、Excel、TXT/Markdown（只读你选的文件夹，不翻全盘）。</p>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:14px">
     <button type="button" class="btn primary" data-local-pick-dir ${running?'disabled':''}>从电脑选择文件夹…</button>
     <button type="button" class="btn" data-local-demo-dir ${running?'disabled':''}>载入脱敏示例资料夹（快速体验）</button>
     ${validRecs.map(c=>`<button type="button" class="local-dir-chip ${c.added?'is-added':''}" data-local-quick-add="${esc(c.path)}" data-local-quick-label="${esc(c.displayLabel||c.label||'')}" ${c.added||running?'disabled':''}><span>${c.added?'✓ 已添加':'+ 快速添加'}</span><strong>${esc(c.displayLabel||c.label||c.path)}</strong></button>`).join('')}
    </div>
    <details style="margin-top:4px"><summary class="hintline" style="cursor:pointer">或者手动粘贴文件夹路径</summary><div class="local-onboard-custom" style="margin-top:8px"><input id="local-onboard-path" type="text" placeholder="例如 D:\\竞赛资料"><button type="button" class="btn sm" data-local-custom-add ${running?'disabled':''}>添加并扫描</button></div></details>
    ${emptyReason}
   </div></section>`;
  }
  const shown=all.filter(x=>(!f.drive||this.under(x.path,f.drive))&&(!f.dir||this.under(x.path,f.dir))&&(!f.category||x.category===f.category)&&(!f.q||library.query===String(f.q).trim()||this.matches(x,f.q)));
  const page=Math.min(Math.max(0,f.page||0),Math.max(0,Math.ceil(shown.length/80)-1)),rows=shown.slice(page*80,(page+1)*80);
  const selected=shown.find(x=>x.id===f.selected)||rows[0];
  const parent=p=>String(p||'').replace(/[\\/][^\\/]+$/,'');
  const scoped=all.filter(x=>(!f.drive||this.under(x.path,f.drive))&&(!f.q||library.query===String(f.q).trim()||this.matches(x,f.q)));
  const dirs=[...new Set(scoped.map(x=>parent(x.path)))].slice(0,10);
  const btn=(act,value,label,on,extra='')=>`<button class="ws-cat ${on?'on':''}" data-act="${act}" data-value="${esc(value)}" ${on?'aria-pressed="true"':'aria-pressed="false"'}><span>${label}</span>${extra}</button>`;
  const types=this.groups.map(g=>btn('ws-type',g.key,`<i class="local-kind-icon" aria-hidden="true">${this.icon(g.key)}</i>${g.name}`,(f.type||'documents')===g.key)).join('');
  const drives=volumes.map(v=>btn('ws-drive',v.path,`<i class="local-kind-icon" aria-hidden="true">${this.icon('disk')}</i>${esc(/^[a-z]:/i.test(v.path)?v.path.slice(0,2).toUpperCase()+' 盘':v.label||v.path)}`,f.drive===v.path,media?'':`<b>${all.filter(x=>this.under(x.path,v.path)).length}</b>`)).join('');
  const categories=[{key:'',label:'全部主题'},...cats].map(c=>btn('ws-topic',c.key,esc(c.label),!media&&(f.category||'')===c.key)).join('');
  const left=`<aside class="ws-col ws-left"><div class="ws-h">文件类型</div>${types}<div class="ws-h local-nav-heading">我的电脑</div>${btn('ws-drive','', '全部磁盘',!f.drive)}${drives||'<p class="hintline">暂未读到磁盘信息。</p>'}<p class="local-nav-note">盘内数字为已加载的文档记录数；正文读取状态另标。</p><details class="local-topics" ${f.category?'open':''}><summary>按主题细分 <span>竞赛、课程等</span></summary>${categories}</details></aside>`;
  const status=`<div data-local-progress role="status" aria-live="polite"></div><details class="local-status" data-ui-label="查看统计"><summary><span class="status-dot"></span>资料读取状态 <span class="hint">${esc(scanLabel)}</span></summary><p>${esc(scanNote)}</p><p>文件登记 ${Number.isFinite(scan.manifestCount)?scan.manifestCount.toLocaleString():'—'} 个；本地正文索引 ${Number.isFinite(scan.docCount)?scan.docCount.toLocaleString():'—'} 份。登记、读取正文和实际参与AI分析是不同状态。</p>${scan.reading?.reason?`<p>${esc(scan.reading.reason)}</p>`:''}<p>记录来自现有索引，不能只凭历史记录判断是否已在本机检查。<a href="#/local/settings">检查扫描设置</a></p></details>`;
  let center,right;
  if(media){
   const data=mediaData||{items:[],total:0},items=data.items||[],selected=items.find(x=>x.id===f.selected)||items[0],pages=Math.max(1,Math.ceil(data.total/60));
   center=`<section class="ws-col ws-mid"><div class="ws-toolbar"><input id="ws-q" type="search" value="${esc(f.q||'')}" placeholder="搜索${group.name}名称或路径"><button class="btn" data-act="ws-search">搜索</button></div><div class="local-list-heading"><strong>${esc(group.name)}${f.drive?' · '+esc(f.drive.slice(0,2).toUpperCase())+' 盘':''}</strong><span>${mediaLoading?'读取中…':data.total+' 个已登记文件 · 点击条目直接打开'}</span></div>${mediaError?`<p class="decision-warning" role="alert">${esc(mediaError)}<button class="btn" data-act="ws-search">重试读取</button></p>`:''}<div class="ws-list">${items.map(x=>`<button class="ws-row ${selected?.id===x.id?'on':''}" data-act="ws-select" data-id="${esc(x.id)}" data-file-id="${esc(x.id)}" data-path="${esc(x.path)}" title="点击直接打开原文件"><span class="ws-row-name"><i class="local-kind-icon">${this.icon(f.type)}</i>${esc(x.name)}</span><span class="ws-row-meta">${esc(x.ext)} · ${Math.round(x.size/1024).toLocaleString()} KB<span class="local-drive-tag">${esc(/^[a-z]:/i.test(x.path)?x.path.slice(0,2).toUpperCase()+' 盘':'本地')}</span></span></button>`).join('')||`<div class="empty">${mediaLoading?'正在读取现有登记记录…':mediaError?'暂时未读取到列表。':'现有登记记录中，没有符合这个筛选的文件；不代表磁盘上没有。'}</div>`}</div><div class="local-pagination"><button class="btn sm" data-act="ws-page" data-value="${Math.max(0,f.page-1)}" ${f.page===0?'disabled':''}>上一页</button><span>第 ${f.page+1}/${pages} 页</span><button class="btn sm" data-act="ws-page" data-value="${f.page+1}" ${(f.page+1)*60>=data.total?'disabled':''}>下一页</button></div><p class="local-nav-note">来自已有文件登记。打开文件不代表正文参与了AI判断。</p></section>`;
   right=`<aside class="ws-col ws-right">${selected?`<div class="ws-detail-name">${esc(selected.name)}</div>${selected.mode==='image'?`<button class="local-image-open" data-act="local-preview" data-file-id="${esc(selected.id)}" aria-label="放大查看${esc(selected.name)}"><img class="local-media-preview" src="/api/local-content?id=${encodeURIComponent(selected.id)}" alt="${esc(selected.name)}"></button>`:'<p class="hintline">点击中间列表条目即可直接打开或下载。</p>'}<div class="ws-path-title">文件位置</div><div class="ws-path">${esc(selected.path)}</div><div class="opp-actions ws-detail-actions"><button class="btn sm" data-act="copy-path" data-path="${esc(selected.path)}">复制路径</button></div><p class="local-nav-note">原文件只在本机打开，不发送给模型。</p>`:'<p class="hintline">选择文件后查看。</p>'}</aside>`;

  }else{
   const catLabel=x=>cats.find(c=>c.key===x)?.label||'其他';
   center=`<section class="ws-col ws-mid"><div class="ws-toolbar"><input id="ws-q" type="search" value="${esc(f.q||'')}" placeholder="搜索关键词、主题或文件名"><button class="btn" data-act="ws-search">搜索</button></div><div class="local-list-heading"><strong>${f.drive?esc(f.drive.slice(0,2).toUpperCase())+' 盘 · ':''}${esc(f.category?catLabel(f.category):'文档与文本')}</strong><span>${shown.length} 份符合筛选 · 点击条目直接打开</span></div>${f.drive||f.q||f.category||f.dir?'<button class="linkbtn local-clear" data-act="ws-clear">清除筛选，查看全部资料</button>':''}<div class="ws-list">${rows.map(x=>`<button class="ws-row ${selected?.id===x.id?'on':''}" data-act="ws-select" data-id="${esc(x.id)}" data-file-id="${esc(x.id)}" data-path="${esc(x.path)}" title="点击直接打开原文件"><span class="ws-row-name"><i class="local-kind-icon" aria-hidden="true">${this.icon('documents')}</i>${esc(x.name)}</span><span class="ws-row-meta"><span class="chip">${esc(catLabel(x.category))}</span>${x.tags?.length?`<span>${esc(x.tags.join(" · "))}</span>`:""}${x.related?.length?`<span class="local-relation-count">${x.related.some(r=>r.location==='今天要做')?'关联今日事项':'可能关联'} ${x.related.length}项</span>`:""}<span>${esc(x.ext||'文件')} · ${esc(String(x.mtime||'').slice(0,10))}</span><span class="local-drive-tag">${esc(/^[a-z]:/i.test(x.path)?x.path.slice(0,2).toUpperCase()+' 盘':'本地')}</span></span></button>`).join('')||'<div class="empty">当前筛选中没有可检索资料。可以清除筛选或到资料设置检查正文读取范围；这不代表磁盘上没有文件。</div>'}</div><div class="local-pagination"><button class="btn sm" data-act="ws-page" data-value="${page-1}" ${page===0?'disabled':''}>上一页</button><span>第 ${page+1} / ${Math.max(1,Math.ceil(shown.length/80))} 页</span><button class="btn sm" data-act="ws-page" data-value="${page+1}" ${(page+1)*80>=shown.length?'disabled':''}>下一页</button></div><p class="local-nav-note">当前加载 ${all.length} / ${library.total} 份可检索资料。${library.total>all.length?'尚有未加载的资料，当前筛选不涵盖它们。':''}</p></section>`;
   right=`<aside class="ws-col ws-right">${selected?`<div class="ws-detail-name">${esc(selected.name)}</div><p class="local-nav-note">${esc(catLabel(selected.category))} · ${esc(selected.ext||'文件')}</p><div class="ws-path-title">文件位置</div><div class="ws-path">${esc(selected.path)}</div><div class="opp-actions ws-detail-actions"><button class="btn sm" data-act="copy-path" data-path="${esc(selected.path)}">复制路径</button></div>${selected.tags?.length?`<div class="skill-tags">${selected.tags.map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</div>`:''}<p class="local-nav-note">${selected.readingStage==='indexed'?'正文已有索引；不代表已经参与AI判断。':'仅文件登记；没有读取正文，也未发送给模型。'}</p>${selected.related?.length?`<div class="ws-path-title">可能关联的事项</div><ul class="local-related">${selected.related.map(x=>`<li><a href="${esc(x.href)}">${esc(x.title)}</a><small>${esc(x.location)} · ${esc(x.basis)}</small></li>`).join('')}</ul>`:'<p class="local-nav-note">当前没有足够主题依据关联具体机会。</p>'}<div class="ws-path-title">已保存的摘要</div><div class="ws-excerpt">${esc(selected.excerpt?selected.excerpt.length>150?selected.excerpt.slice(0,150)+'…':selected.excerpt:'尚无可显示的摘要。')}</div>${selected.excerpt?.length>150?`<details class="local-full-excerpt"><summary>完整摘要</summary><div class="ws-excerpt">${esc(selected.excerpt)}</div></details>`:''}<p class="local-nav-note">这里是已保存的摘要；点击中间列表条目即可直接打开原文件查看。</p>`:'<div class="empty">选择一份资料，查看位置和摘要。</div>'}</aside>`;
  }
  return head+(error?'<p class="hintline">本次刷新失败，下方保留上次读取的数据。请刷新重试。</p>':'')+(foreign?`<p class="hintline"><b>要核对</b>登记目录里有 ${foreign} 条是其他系统的路径写法，请确认这些目录在这台电脑上是什么位置。</p>`:'')+status+(library.topics?.length?`<details class="panel local-topic-hints"><summary>资料里的关注线索 · ${library.topics.length}个主题</summary><div class="panel-body"><p class="hintline">来自已授权的文件登记和保存摘要，不读取新正文，不代表你有这些技能。近90天至少两份资料出现的主题才辅助排序；采纳后才写入你确认的关注方向。</p>${library.topics.map(t=>`<div class="local-topic-row"><span><b>${esc(t.tag)}</b> · ${t.count}份资料<small>${(t.files||[]).map(x=>esc(x.name)+'（'+esc(x.basis)+'）').join('、')}</small></span><button class="btn sm" data-local-interest="${esc(t.tag)}" ${t.adopted?'disabled':''}>${t.adopted?'已采纳':'采纳为关注方向'}</button></div>`).join('')}</div></details>`:'')+(library.contextError?`<p role="alert" class="hintline">资料关联未加载：${esc(library.contextError)}</p>`:'')+`<div class="ws local-workspace ">${left}${center}${right}</div>`;
 }
});

globalThis.document?.addEventListener('click',async event=>{
 const demoBtn=event.target.closest?.('[data-local-demo-dir]');
 if(demoBtn&&!demoBtn.disabled){
  const orig=demoBtn.textContent;demoBtn.disabled=true;demoBtn.textContent='正在生成并扫描…';
  try{
   const res=await api('/api/focus-dirs/demo',{method:'POST',body:'{}'});
   if(typeof toast==='function')toast(`已生成 ${res.files?.length||4} 份脱敏示例文档（隔离沙箱，不触碰私人盘），正在本地只读扫描…`,{duration:4200});
   for(let i=0;i<18;i++){
    await new Promise(r=>setTimeout(r,350));
    try{const st=await api('/api/scan');if(!st?.running&&(st?.stats?.docCount||0)>0)break;}catch{}
   }
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('载入示例资料夹失败：'+err.message,{duration:4500});demoBtn.textContent=orig;demoBtn.disabled=false;}
  return;
 }
 const pick=event.target.closest?.('[data-local-pick-dir]');
 if(pick&&!pick.disabled){
  const orig=pick.textContent;pick.disabled=true;pick.textContent='等待选择文件夹…';
  try{
   const chosen=await api('/api/dirs/pick',{method:'POST',body:'{}'});
   if(chosen?.cancelled||!chosen?.path){pick.textContent=orig;pick.disabled=false;return;}
   await api('/api/focus-dirs',{method:'POST',body:JSON.stringify({path:chosen.path,source:'user'})});
   if(typeof toast==='function')toast(`已添加「${chosen.path}」并开始扫描，完成后自动显示资料`,{duration:4000});
   for(let i=0;i<14;i++){
    await new Promise(r=>setTimeout(r,400));
    try{const st=await api('/api/scan');if(!st?.running)break;}catch{}
   }
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('选择文件夹失败：'+err.message,{duration:4500});pick.textContent=orig;pick.disabled=false;}
  return;
 }
 const rem=event.target.closest?.('[data-local-remove-dir]');
 if(rem&&!rem.disabled){
  rem.disabled=true;
  try{
   await api('/api/focus-dirs/'+encodeURIComponent(rem.dataset.localRemoveDir),{method:'DELETE'});
   if(typeof toast==='function')toast('已移除该文件夹');
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('移除失败：'+err.message);rem.disabled=false;}
  return;
 }
 const quick=event.target.closest?.('[data-local-quick-add]');
 if(quick&&!quick.disabled){
  const dirPath=quick.dataset.localQuickAdd,label=quick.dataset.localQuickLabel||'';
  quick.disabled=true;
  try{
   await api('/api/focus-dirs',{method:'POST',body:JSON.stringify({path:dirPath,label,source:'recommend'})});
   if(typeof toast==='function')toast(`已添加「${label||dirPath}」并开始扫描，扫完后本页自动显示资料`,{duration:4000});
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('添加目录失败：'+err.message);quick.disabled=false;}
  return;
 }
 const custom=event.target.closest?.('[data-local-custom-add]');
 if(custom&&!custom.disabled){
  const input=document.getElementById('local-onboard-path'),dirPath=String(input?.value||'').trim();
  if(!dirPath){if(typeof toast==='function')toast('请先粘贴或输入一个本机文件夹路径');input?.focus();return;}
  custom.disabled=true;
  try{
   await api('/api/focus-dirs',{method:'POST',body:JSON.stringify({path:dirPath,source:'user'})});
   if(input)input.value='';
   if(typeof toast==='function')toast('已添加文件夹并开始扫描，完成后自动切出文件列表',{duration:4000});
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('添加目录失败：'+err.message);custom.disabled=false;}
  return;
 }
 const startBtn=event.target.closest?.('[data-local-start-scan]');
 if(startBtn&&!startBtn.disabled){
  startBtn.disabled=true;
  try{
   await api('/api/scan/start',{method:'POST',body:JSON.stringify({focusOnly:true})});
   if(typeof toast==='function')toast('已开始扫描你指定的文件夹');
   if(typeof loadState==='function')await loadState({slim:true});
   if(typeof render==='function')await render();
  }catch(err){if(typeof toast==='function')toast('启动扫描失败：'+err.message);startBtn.disabled=false;}
 }
});

// Local presentation preferences only. Never edits findings, sources, files or AI evidence.
const OPPORTUNITY_ORGANIZER = (() => {
 const storageKey='sift.opportunity.presentation.v1';
 let preferences={};
 try{preferences=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{}
 if(!preferences||typeof preferences!=='object'||Array.isArray(preferences))preferences={};
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function key(kind,item){
  // A new monitoring batch can change a case ID. Keep the choice attached to the
  // same named event/source, without silencing other events on that source.
  const identity=kind==='case'&&item.sourceId?['event-v2',item.sourceId,item.evidence?.url||'',title(item)].join('|'):String(item.id||item.runId);
  return kind+':'+identity;
 }
 function state(kind,item){return preferences[key(kind,item)]||preferences[kind+':'+String(item.id||item.runId)]||{};}
 function set(kind,id,action){
  const k=kind+':'+id,before=preferences[k]||{};
  const next=action==='removed'?{...before,removed:true}:action==='restore'?{...before,removed:false}:action==='followed'?{removed:false,followed:true}:action==='unfollowed'?{...before,followed:false}:{};
  // Persist before updating the visible state: a storage failure must not look successful.
  const updated={...preferences,[k]:next};localStorage.setItem(storageKey,JSON.stringify(updated));preferences=updated;
 }
 function kind(c,findings=[]){
  const linked=findings.filter(f=>(c.evidence?.findingIds||[]).includes(f.id));
  const primary=[c.title,...linked.flatMap(f=>[f.articleTitle,f.opportunityTitle])].filter(Boolean).join(' ');
  // Event identity wins over incidental job/"practice" words in a change summary.
  if(/竞赛|比赛|大赛|参赛|挑战赛|赛道/.test(primary))return 'contests';
  if(/实习|招聘|internship|intern\b|岗位|求职/i.test(primary+' '+c.sourceName))return 'internships';
  if(/赛事目录|竞赛|比赛|大赛|参赛|挑战赛|赛道/.test(c.sourceName||'')||c.category==='opportunity')return 'contests';
  return null;
 }
 function title(c,findings=[]){
  const linked=findings.filter(f=>(c.evidence?.findingIds||[]).includes(f.id));
  const actual=linked.flatMap(f=>[f.opportunityTitle,f.articleTitle]).find(t=>t&&!/^(检测到|发现来源|来源内容)/.test(t));
  if(actual)return actual;
  if(c.title&&!/^(检测到来源|检测到内容|发现来源)/.test(c.title))return c.title.replace(/^新增/, '');
  return String(c.sourceName||'来源动态').replace(/^赛事目录\s*[·•：:]\s*/, '').replace(/-文章-.*$/, '');
 }
 function today(c){const s=state('case',c);return !!s.followed&&!s.removed;}
 function identified(c,findings=[]){
  const name=title(c,findings);
  return kind(c,findings)==='internships'?/实习|招聘|internship|intern\b|岗位/i.test(name):/竞赛|比赛|大赛|挑战赛|辩论赛|杯/.test(name);
 }
 function visible(kind,item){return !state(kind,item).removed;}
 function controls(type,item,{follow=false}={}){
  if(follow&&type==='case')return TODAY_UI.controls('case',item);
  const id=esc(item.id||item.runId),s=state(type,item),preference=esc(key(type,item).slice(type.length+1));
  return `<div class="organizer-actions">${follow?`<button class="btn sm ${s.followed?'':'primary'}" data-organizer="${s.followed?'unfollowed':'followed'}" data-kind="${type}" data-id="${id}" data-preference="${preference}">${s.followed?'不再关注':'关注并加入待办'}</button>`:''}<button class="linkbtn" data-organizer="removed" data-kind="${type}" data-id="${id}" data-preference="${preference}">移除卡片</button></div>`;
 }
 function archive(type,items,label){const removed=items.filter(x=>x.sourceEnabled!==false&&!visible(type,x));return removed.length?`<details class="panel organizer-archive" data-ui-key="removed-${type}"><summary>已移除的${esc(label)} · ${removed.length}</summary><div class="panel-body"><p class="hintline">仅在本浏览器隐藏卡片，原始依据和文件仍保留；恢复不改变关注状态。</p>${removed.map(x=>`<div class="organizer-restore"><b>${esc(type==='case'?title(x):x.title||x.runId)}</b><button class="btn sm" data-organizer="restore" data-kind="${type}" data-id="${esc(x.id||x.runId)}" data-preference="${esc(key(type,x).slice(type.length+1))}">恢复卡片</button></div>`).join('')}</div></details>`:'';}
 function groupOrder(groups){return (groups||[]).map((g,i)=>({...g,_order:i})).sort((a,b)=>(a.id==='shixiseng'?-1:b.id==='shixiseng'?1:0)||Number(!a.jobs?.length)-Number(!b.jobs?.length)||a._order-b._order);}
 function followedJobs(data){return (data?.jobs||[]).filter(j=>j.action==='followed'&&visible('career',j));}
 function taskKind(entry){
  if(entry.kind==='job')return 'internships';
  if(entry.kind==='contest')return 'contests';
  const item=entry.item||{},names=[item.title,item.sourceName,...(item.result?.findings||[]).map(f=>f.title),...(item.input?.origin||[]).map(f=>f.name),...(item.relatedMaterials?.files||[]).map(f=>f.name)].filter(Boolean).join(' ');
  const contest=/竞赛|比赛|大赛|挑战赛|参赛|赛事目录/.test(names),intern=/实习|招聘|求职|岗位|internship/i.test(names);
  if(contest&&!intern)return 'contests';
  if(intern&&!contest)return 'internships';
  return 'other';
 }
 return Object.freeze({state,set,kind,title,identified,today,visible,controls,archive,esc,groupOrder,followedJobs,taskKind});
})();

// Keep back navigation inside SIFT, with a safe fallback for a direct detail-page link.
(() => {
 let previous=[],returning=false;
 window.addEventListener('hashchange',e=>{
  if(returning){returning=false;return;}
  const old=new URL(e.oldURL).hash||'#/workbench';if(old!==location.hash)previous.push(old);
 });
 window.siftGoBack=()=>{const route=previous.pop();returning=!!route;location.hash=route||'#/opportunities';};
 document.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-organizer]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  try{
   // Unfollowing a job uses its existing persisted backend action, never the whole source.
   if(b.dataset.organizer==='unfollow-career'){
    CAREER_DATA=await api('/api/career/'+encodeURIComponent(b.dataset.id)+'/action',{method:'POST',body:JSON.stringify({status:'none'})});
   }else OPPORTUNITY_ORGANIZER.set(b.dataset.kind,b.dataset.preference||b.dataset.id,b.dataset.organizer);
   await render();renderChrome();toast(b.dataset.organizer==='removed'?'卡片已移除，可在本页底部恢复':'已保存');
  }catch(error){toast('未能保存：'+error.message);}
 });
 document.addEventListener('toggle',e=>{
  const d=e.target;if(!d.matches?.('.nav-group'))return;
  try{localStorage.setItem('sift.nav.group.'+d.id,d.open?'1':'0');}catch{}
 },true);
 let navRoute=null;
 window.siftSyncNav=()=>{
  const changed=navRoute!==location.hash;
  document.querySelectorAll('.nav-group').forEach(d=>{
   if(changed&&d.querySelector('a.active'))d.open=true;
   else if(navRoute===null){try{const saved=localStorage.getItem('sift.nav.group.'+d.id);if(saved!==null)d.open=saved==='1';}catch{}}
  });
  navRoute=location.hash;
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-fold-all]');if(!b)return;
  const open=b.dataset.foldAll==='open';
  document.querySelectorAll('#view details').forEach(d=>d.open=open);
 });
})();

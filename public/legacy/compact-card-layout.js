// Presentation only: group existing result cards; all original delegated actions remain intact.
(() => {
 const root=document.getElementById('view');if(!root)return;
 const selector='.case-card,.home-task,.career-card,.daily-job-card,.opp-card,.contest-card,.icard,.followed-card,.file-card';
 const observer=new MutationObserver(layout);
 function layout(){
  observer.disconnect();
  try{
   const parents=new Set([...root.querySelectorAll(selector)].map(card=>card.parentElement));
   for(const parent of parents){
    if(parent.matches('.content-card-grid,.daily-job-grid,.task-grid-item')||parent.closest('.content-card-grid,.daily-job-grid'))continue;
    let group=null;
    for(const node of [...parent.children]){
     if(node.matches(selector)){
      if(!group){group=document.createElement('div');group.className='content-card-grid';parent.insertBefore(group,node);}
      group.append(node);
     }else group=null;
    }
   }
   root.querySelectorAll(selector).forEach(card=>{
    card.classList.add('compact-content-card');
    if(card.matches('.home-task')&&!card.dataset.compactSummary){
     const body=card.querySelector(':scope > .panel-body'),parts=body?[...body.children].filter(n=>n.matches('details')):[];
     if(parts.length){
      const detail=document.createElement('details');detail.className='compact-summary';detail.dataset.uiKey='task-detail-'+card.id;
      const summary=document.createElement('summary');summary.textContent='查看详情';detail.append(summary);body.insertBefore(detail,parts[0]);
      parts.forEach(p=>{p.open=true;p.classList.add('compact-inner-detail');detail.append(p);});
      const footer=body.querySelector(':scope > .home-task-foot');if(footer)detail.append(footer);
     }
     card.dataset.compactSummary='1';
    }
    for(const row of card.querySelectorAll('.case-links,.contest-links,.career-actions,.card-actions')){
     if(row.closest('details')||row.dataset.compactActions)return;
     const buttons=[...row.children].filter(n=>n.matches('button,a'));
     if(buttons.length<=2)continue;
     const priority=b=>/follow|关注|详情|查看依据|打开资料|打开赛事|打开原文|打开来源/.test(b.textContent+' '+(b.dataset.careerAct||''));
     const kept=buttons.filter(priority).slice(0,2);if(kept.length<2)kept.push(...buttons.filter(b=>!kept.includes(b)).slice(0,2-kept.length));
     const extras=buttons.filter(b=>!kept.includes(b));
     if(extras.length){const more=document.createElement('details');more.className='compact-more-actions';const summary=document.createElement('summary');summary.textContent='更多操作';more.append(summary);extras.forEach(b=>more.append(b));row.append(more);}
     row.dataset.compactActions='1';
    }
   });
  }finally{observer.observe(root,{childList:true,subtree:true});}
 }
 layout();
})();

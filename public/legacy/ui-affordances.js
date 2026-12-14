// Presentation only: native details stay keyboard-accessible; no API or persistence writes.
(() => {
  const root=document.getElementById('view');if(!root)return;
  const opened=new Map();
  function paint(details){
    const summary=details.querySelector(':scope > summary');if(!summary)return;
    const control=summary.querySelector(':scope > .ui-disclosure-action');
    if(control){const label=details.open?'收起':(details.dataset.uiLabel||'展开查看');if(control.textContent!==label)control.textContent=label;}
    if(details.classList.contains('home-advice'))root.querySelectorAll('[data-act="inline-advice"]').forEach(button=>{if(button.dataset.target===details.id)button.textContent=details.open?'收起处理步骤':'查看处理建议';});
  }
  function enhance(){
    const route=location.hash.split('/').slice(0,2).join('/');
    root.querySelectorAll('details').forEach((details,index)=>{
      if(details.dataset.uiEnhanced)return;
      const summary=details.querySelector(':scope > summary');if(!summary)return;
      details.dataset.uiEnhanced='true';
      const key=details.dataset.uiKey||route+'|'+index+'|'+summary.textContent.trim();details.dataset.uiKey=key;
      // Opportunity folds already preserve their open state through the existing controller.
      if(!details.dataset.oppFold&&opened.has(key))details.open=opened.get(key);
      if(!summary.querySelector('.opp-fold-control')){
        const copy=document.createElement('span');copy.className='ui-disclosure-copy';
        while(summary.firstChild)copy.append(summary.firstChild);
        const action=document.createElement('span');action.className='ui-disclosure-action';action.setAttribute('aria-hidden','true');
        summary.append(copy,action);
      }
      summary.classList.add('ui-disclosure');paint(details);
    });
  }
  root.addEventListener('toggle',event=>{
    const details=event.target;if(details.tagName!=='DETAILS')return;
    if(details.dataset.uiKey)opened.set(details.dataset.uiKey,details.open);
    paint(details);
  },true);
  // Existing pages render both synchronously and after data arrives; enhance both paths.
  new MutationObserver(enhance).observe(root,{childList:true,subtree:true});
  enhance();
})();

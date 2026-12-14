// Read-only live status; navigation resolves one stable kind/id from local-material links.
(() => {
  let polling=false,focusHash='',resolving=false;
  const time=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('zh-CN'):'等待首次核对';
  async function poll(){
    if(polling||document.hidden)return;polling=true;
    const node=document.querySelector('#live-status'),label=node?.querySelector('[data-live-label]'),button=node?.querySelector('[data-live-check]');
    try{
      const response=await fetch('/api/state?slim=1',{signal:AbortSignal.timeout(6000)});if(!response.ok)throw Error('状态读取失败');
      const state=await response.json(),scheduler=state.status?.scheduler||{},sources=(state.status?.sources||[]).filter(s=>s.enabled!==false&&s.mode!=='demo');
      const live=state.setupCompleted&&scheduler.running&&!scheduler.paused;
      const prog=scheduler.siteProgress||{};
      const checking=!!(scheduler.checking||prog.running);
      const latest=sources.map(s=>s.lastCheckAt).filter(Boolean).sort().at(-1);
      const shortTime=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'待首次核对';
      if(label){
        if(!state.setupCompleted)label.innerHTML=`等待监控授权 · 活跃源 ${sources.length} · <a class="live-setup-link" href="#/setup">去确认授权 →</a>`;
        else if(checking){
          const left=prog.total?Math.max(3,Math.round((prog.total-(prog.completed||0))*0.45)):20;
          label.textContent=`正在核对官网${prog.total?` ${prog.completed||0}/${prog.total}`:''} · 预计约 ${left} 秒`;
        }
        else label.textContent=`${scheduler.paused?'监控已暂停':live?'监控运行中':'监控未运行'} · 最近核对 ${shortTime(latest)} · 活跃源 ${sources.length}`;
      }
      node?.classList.toggle('is-live',!!live);node?.classList.toggle('is-checking',checking);node?.classList.remove('is-stale');
      if(button){
        const busy=!state.setupCompleted||scheduler.paused||checking;
        button.disabled=busy;
        if(!checking&&button.textContent.includes('检查中'))button.textContent='立即核对';
      }
      const progress=document.querySelector('[data-local-progress]');
      if(progress){const r=await fetch('/api/scan',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('扫描进度读取失败');const scan=await r.json(),job=scan.job||{};
        progress.replaceChildren();if(scan.running){const text=document.createElement('span');text.textContent=`正在扫描 · 已发现 ${job.discovered||0} 个文件 · 正文已读 ${job.extracted||0} 份 · 已复用 ${job.reused||0} 份${job.pendingTotal?' · 待处理 '+(job.pendingDone||0)+'/'+job.pendingTotal:''}`;progress.append(text);const bar=document.createElement('progress');if(job.pendingTotal){bar.max=job.pendingTotal;bar.value=job.pendingDone||0;}progress.append(bar);}
      }
    }catch(error){if(label)label.textContent='连接暂时中断，未确认本轮状态';node?.classList.remove('is-live');node?.classList.add('is-stale');if(button)button.disabled=true;}
    finally{polling=false;}
  }
  function findTarget(kind,id){return [...document.querySelectorAll('[data-today-entry],[data-opportunity-id]')].find(el=>el.dataset.todayEntry===kind+':'+id||(el.dataset.opportunityId===id&&el.dataset.opportunityKind===kind));}
  async function focusLinked(){
    const hash=location.hash,raw=new URLSearchParams(hash.split('?')[1]||'').get('focus');if(!raw||resolving)return;
    const split=raw.indexOf(':'),kind=raw.slice(0,split),id=raw.slice(split+1);if(split<0||!['career','contest'].includes(kind))return;
    const existing=findTarget(kind,id);
    if(focusHash===hash&&existing?.classList.contains('linked-highlight'))return;
    resolving=true;
    try{
      for(let i=0;i<40&&!findTarget(kind,id);i++){if(location.hash!==hash)return;await new Promise(r=>setTimeout(r,100));}
      let target=findTarget(kind,id);
      if(!target){
        const response=await fetch(kind==='career'?'/api/career':'/api/opportunities');if(!response.ok)throw Error('关联事项暂未读取到');const data=await response.json(),item=(kind==='career'?data.jobs:data.notices)?.find(x=>x.id===id);
        if(location.hash!==hash)return;
        if(!item){
          if(kind==='contest'){const refBox=document.querySelector('.researched-contests');if(refBox){refBox.open=true;refBox.scrollIntoView({behavior:'auto',block:'start'});}}
          toast('关联事项已不在当前来源中，请检查来源是否被停用。');focusHash=hash;return;
        }
        const prev=document.querySelector('section[data-linked-result]');if(prev)prev.remove();
        const section=document.createElement('section');section.dataset.linkedResult='1';section.innerHTML=TODAY_UI.opportunity(kind,item,data.profile||{});document.querySelector('#view').prepend(section);target=findTarget(kind,id);
      }
      if(!target){focusHash=hash;return;}
      for(let parent=target.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
      target.classList.add('linked-highlight');target.setAttribute('tabindex','-1');
      requestAnimationFrame(()=>{
        if(!target.isConnected)return;
        target.focus({preventScroll:true});
        target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
      });
      focusHash=hash;
    }catch(error){toast('关联事项暂时无法打开：'+error.message);}finally{resolving=false;}
  }
  window.addEventListener('hashchange',()=>{focusHash='';void focusLinked();void poll();});
  document.addEventListener('click',event=>{if(event.target.closest?.('.local-related a')){focusHash='';setTimeout(()=>void focusLinked(),0);}});
  setInterval(()=>{void poll();void focusLinked();},2500);
  void poll();void focusLinked();
})();

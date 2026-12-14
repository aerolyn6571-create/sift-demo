// 仅浏览已有页面。引导不提交表单、不授权、不扫描、不调用模型。
window.SIFT_TOUR=(()=>{
 const steps=[
  {route:'#/profile',target:'.rail [data-route="profile"]',title:'先填一次个人资料',body:'填好学校、专业、年级和关注方向，SIFT 会自动对接本校官网，按你的阶段挑出最对口的实习与竞赛。',action:'只需填一次，随时可以在左侧「个人资料」更新。'},
  {route:'#/opportunities',target:'.rail [data-route="opportunities"]',title:'在「机会中心」挑实习与竞赛',body:'自动匹配 4 个代表岗位与核心能力要求；连上招聘平台后只需登录一次，系统自动按画像扫描并精选 4 岗。',action:'看到感兴趣的机会，点「帮我盯着」交由后台静默盯盘。'},
  {route:'#/notices',target:'.rail [data-route="notices"]',title:'在「通知托管」托付群通知',body:'把微信或 QQ 群里的长消息直接粘进来（可一次粘多条），SIFT 自动拆出时间与提交渠道，先由你确认提醒日，绝不擅自塞满今天。',action:'确认日期后稳稳记着并留痕，到点再通过站内消息递到手边。'},
  {route:'#/workbench',target:'.rail [data-route="workbench"]',title:'回来只看「今天要做」',body:'没到提醒日、官网无变动的事，SIFT 在后台安静替你记着不打扰；只有出现变动、临近截止或到点提醒时，才会出现在这里。',action:'上方处理今天该动手的事项，下方随时查看正在替你盯着与记着的留痕清单。'},
  {route:'#/receipts',target:'#system-monitor-menu',title:'一切有据可查，随时看回执',body:'每次自动巡检、托管确认、站内递送和权限边界都有带时间戳的真实记录；本地资料与官网监控在左侧「更多」里随时可管。',action:'点左下角「运行与回执」可随时核对每一步动作。'}
 ];
 let active=false,index=0,origin='',trigger=null,box=null,shade=null,observer=null,token=0;
 let marked=null,opened=new Map(),raf=0,welcomeOpen=false,profilePromptOpen=false,welcomeObserver=null,welcomeRequest=0;
 const welcomeKey='sift.guide.welcome.20261125';
 let welcomeAnswered=false;
 try{welcomeAnswered=!!localStorage.getItem(welcomeKey);}catch{}
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function hasProfile(){
  return !!((typeof USER_PROFILE_UI!=='undefined'&&USER_PROFILE_UI.state?.confirmedAt)||(typeof CAREER_DATA!=='undefined'&&CAREER_DATA?.profileConfirmedAt)||(typeof S!=='undefined'&&S?.profile?.confirmedAt));
 }
 function closeProfilePrompt(goProfile=false){
  if(!profilePromptOpen)return;
  profilePromptOpen=false;
  document.querySelector('.app').inert=false;box?.remove();shade?.remove();box=null;shade=null;
  if(goProfile){location.hash='#/profile';return;}
  if(trigger?.isConnected)trigger.focus({preventScroll:true});
 }
 async function maybePromptProfile(){
  if(active||welcomeOpen||profilePromptOpen||location.hash==='#/profile')return;
  if(typeof USER_PROFILE_UI!=='undefined'){try{await USER_PROFILE_UI.load();}catch{}}
  if(hasProfile()||active||welcomeOpen||profilePromptOpen||location.hash==='#/profile')return;
  if(document.querySelector('[aria-modal="true"]'))return;
  profilePromptOpen=true;
  shade=document.createElement('div');shade.className='sift-tour-shade';shade.setAttribute('aria-hidden','true');
  box=document.createElement('section');box.id='sift-profile-prompt';box.className='sift-tour-dialog sift-tour-welcome';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','sift-profile-prompt-title');box.setAttribute('aria-describedby','sift-profile-prompt-desc');
  box.innerHTML='<h2 id="sift-profile-prompt-title">先填一下你的个人资料吧</h2><p id="sift-profile-prompt-desc">填一次学校、专业和关注方向，SIFT 就能自动找齐本校官网，按你的阶段筛出最对口的实习与竞赛；也可以先用脱敏示例身份一键体验。</p><div class="tour-controls"><button class="btn ghost" data-profile-prompt="later">稍后再填</button><button class="btn" data-profile-prompt="demo">一键体验示例身份</button><button class="btn primary" data-profile-prompt="go">去填写资料 →</button></div>';
  document.body.append(shade,box);document.querySelector('.app').inert=true;box.querySelector('[data-profile-prompt=go]').focus({preventScroll:true});
 }
 async function answerWelcome(begin){
  if(!welcomeOpen)return;
  const request=++welcomeRequest;
  if(begin&&!document.querySelector('#view')?.childElementCount){
   const button=box.querySelector('[data-tour=accept]');button.disabled=true;button.textContent='正在连接页面…';
   for(let i=0;i<150&&!document.querySelector('#view')?.childElementCount;i++){if(!welcomeOpen||request!==welcomeRequest)return;await new Promise(r=>setTimeout(r,100));}
   if(!welcomeOpen||request!==welcomeRequest)return;
   if(!document.querySelector('#view')?.childElementCount){const note=box.querySelector('.tour-browse-note');if(note)note.textContent='页面暂未加载完成，请检查后台状态，稍后重试或先自己看看。';button.disabled=false;button.textContent='重试开始引导';return;}
  }
  welcomeAnswered=true;welcomeOpen=false;
  try{localStorage.setItem(welcomeKey,begin?'start':'skip');}catch{}
  document.querySelector('.app').inert=false;box?.remove();shade?.remove();box=null;shade=null;
  if(begin)requestAnimationFrame(()=>start());else setTimeout(()=>{void maybePromptProfile();},60);
 }
 function offerWelcome(){
  if(welcomeAnswered||welcomeOpen||active)return true;
  if(!document.querySelector('#view')||document.querySelector('[aria-modal="true"]'))return false;
  trigger=document.activeElement;welcomeOpen=true;
  shade=document.createElement('div');shade.className='sift-tour-shade';shade.setAttribute('aria-hidden','true');
  box=document.createElement('section');box.id='sift-tour-welcome';box.className='sift-tour-dialog sift-tour-welcome';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','sift-welcome-title');box.setAttribute('aria-describedby','sift-welcome-description');
  box.innerHTML='<h2 id="sift-welcome-title">需要先看一遍上手引导吗？</h2><p id="sift-welcome-description">5 步快速了解主要入口（约 30 秒），随时可跳过。</p><p class="tour-browse-note">之后可从左侧「更多 → 上手引导」随时重看。</p><div class="tour-controls"><button class="btn" data-tour="decline">先自己看看</button><button class="btn primary" data-tour="accept">开始引导</button></div>';
  document.body.append(shade,box);document.querySelector('.app').inert=true;box.querySelector('[data-tour=accept]').focus({preventScroll:true});
  return true;
 }
 function clearMark(){marked?.classList.remove('sift-tour-target');marked=null;if(shade)shade.style.clipPath='';}
 function position(scroll=false){
  if(!active||!box)return;clearMark();
  const target=document.querySelector(steps[index].target);
  if(target){
   for(let d=target.closest('details');d;d=d.parentElement?.closest('details')){if(!opened.has(d))opened.set(d,d.open);d.open=true;}
   marked=target;target.classList.add('sift-tour-target');
   if(scroll&&!target.closest('.rail'))target.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  box.style.right='auto';box.style.bottom='auto';
  const w=box.offsetWidth,h=box.offsetHeight,pad=20,gap=18;
  const clampX=x=>Math.max(pad,Math.min(x,innerWidth-w-pad));
  const clampY=y=>Math.max(pad,Math.min(y,innerHeight-h-pad));
  const headRect=document.querySelector('#view .page-head')?.getBoundingClientRect();
  const safeTop=headRect&&headRect.bottom>0&&headRect.bottom<innerHeight-h-pad?Math.round(headRect.bottom+14):pad;
  const candidates=rect=>{
   const sides=[{left:rect.right+gap,top:clampY(Math.max(rect.top-12,safeTop))},{left:rect.left-w-gap,top:clampY(Math.max(rect.top-12,safeTop))}];
   const vertical=[{left:clampX(rect.left),top:rect.bottom+gap},{left:clampX(rect.left),top:rect.top-h-gap}];
   return target?.closest('.rail')?[...sides,...vertical]:[...vertical,...sides];
  };
  const fits=p=>p.left>=pad&&p.left+w<=innerWidth-pad&&p.top>=pad&&p.top+h<=innerHeight-pad;
  let rect=target?.getBoundingClientRect(),place=rect&&candidates(rect).find(fits);
  if(shade){
   if(rect&&rect.width>0&&rect.height>0){
    const p=6,l=Math.max(0,Math.round(rect.left-p)),t=Math.max(0,Math.round(rect.top-p)),r=Math.min(innerWidth,Math.round(rect.right+p)),b=Math.min(innerHeight,Math.round(rect.bottom+p));
    shade.style.clipPath=`polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${r}px ${t}px, ${r}px ${b}px, ${l}px ${b}px, ${l}px ${t}px)`;
   }else{
    shade.style.clipPath='';
   }
  }
  place=place||(rect?{left:rect.right+gap,top:clampY(rect.top)}:{left:Math.max(pad,Math.round((innerWidth-w)/2)),top:Math.max(pad,Math.round((innerHeight-h)/3))});
  box.style.left=clampX(place.left)+'px';box.style.top=clampY(place.top)+'px';
 }
 function refresh(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>position());}
 async function show(next){
  const current=++token;index=next;clearMark();const step=steps[index];
  box.innerHTML=`<div class="tour-top"><span>认识 SIFT · ${index+1} / ${steps.length}</span><button class="tour-close" data-tour="skip" aria-label="退出引导">×</button></div><h2 id="sift-tour-title">${esc(step.title)}</h2><p id="sift-tour-description">${esc(step.body)}</p><div class="tour-action"><strong>你可以这样做</strong><p>${esc(step.action)}</p></div><div class="tour-controls"><button class="linkbtn" data-tour="skip">先跳过</button><button class="btn" data-tour="back" ${index===0?'disabled':''}>上一步</button><button class="btn primary" data-tour="next">${index===steps.length-1?'开始使用':'下一步'}</button></div>`;
  box.querySelector('[data-tour=next]').focus({preventScroll:true});
  if(location.hash!==step.route){
   location.hash=step.route;
   if(typeof render==='function'){try{await render();}catch{}}
  }
  for(let i=0;i<25;i++){
   if(!active||current!==token)return;
   const target=document.querySelector(step.target);
   if(target&&location.hash===step.route){position(true);return;}
   await new Promise(r=>setTimeout(r,60));
  }
  if(active&&current===token)position(false);
 }
 function stop(restore=true,promptProfile=true){
  if(!active)return;active=false;++token;observer?.disconnect();cancelAnimationFrame(raf);clearMark();
  for(const [d,wasOpen] of opened)if(d.isConnected)d.open=wasOpen;opened.clear();
  document.querySelector('.app').inert=false;box?.remove();shade?.remove();box=null;shade=null;
  if(restore&&origin&&location.hash!==origin)location.hash=origin;
  if(promptProfile){setTimeout(()=>{void maybePromptProfile();},80);return;}
  if(trigger?.isConnected)trigger.focus({preventScroll:true});
 }
 function start(button){
  if(profilePromptOpen)closeProfilePrompt(false);
  if(welcomeOpen){answerWelcome(true);return;}
  if(active)return;origin=location.hash||'#/opportunities';trigger=button||document.activeElement;
  shade=document.createElement('div');shade.className='sift-tour-shade';shade.setAttribute('aria-hidden','true');
  box=document.createElement('section');box.className='sift-tour-dialog';box.id='sift-tour';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','sift-tour-title');box.setAttribute('aria-describedby','sift-tour-description');
  document.body.append(shade,box);document.querySelector('.app').inert=true;active=true;
  observer=new MutationObserver(refresh);observer.observe(document.querySelector('#view'),{childList:true,subtree:true});show(0);
 }
 document.addEventListener('click',e=>{
  const pp=e.target.closest?.('[data-profile-prompt]');if(pp&&profilePromptOpen){e.preventDefault();if(pp.dataset.profilePrompt==='demo'&&typeof USER_PROFILE_UI!=='undefined'&&USER_PROFILE_UI.applyDemoPreset){pp.disabled=true;pp.textContent='载入中…';USER_PROFILE_UI.applyDemoPreset('sysu-cs').catch(err=>{if(typeof toast==='function')toast(err.message||'载入失败');pp.disabled=false;pp.textContent='一键体验示例身份';});return;}closeProfilePrompt(pp.dataset.profilePrompt==='go');return;}
  const begin=e.target.closest?.('[data-act=guide-start]');if(begin){e.preventDefault();e.stopImmediatePropagation();start(begin);return;}
  const control=e.target.closest?.('[data-tour]');if(!control||control.disabled)return;
  if(welcomeOpen){if(control.dataset.tour==='accept')answerWelcome(true);if(control.dataset.tour==='decline')answerWelcome(false);return;}
  if(!active)return;
  if(control.dataset.tour==='skip')stop(true,true);
  if(control.dataset.tour==='back'&&index>0)show(index-1);
  if(control.dataset.tour==='next'){if(index===steps.length-1)stop(false,true);else show(index+1);}
 },true);
 document.addEventListener('keydown',e=>{
  if(!active&&!welcomeOpen&&!profilePromptOpen)return;
  if(profilePromptOpen&&e.key==='Escape'){e.preventDefault();closeProfilePrompt(false);return;}
  if(welcomeOpen&&e.key==='Escape'){e.preventDefault();answerWelcome(false);return;}
  if(e.key==='Escape'){e.preventDefault();stop(true,true);return;}
  if(e.key==='Tab'){
   const buttons=[...box.querySelectorAll('button:not(:disabled)')],first=buttons[0],last=buttons.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
 },true);
 function dismiss(){
  if(active)stop(false,false);
  if(welcomeOpen){welcomeOpen=false;document.querySelector('.app').inert=false;box?.remove();shade?.remove();box=null;shade=null;}
  if(profilePromptOpen)closeProfilePrompt(false);
 }
 window.addEventListener('resize',refresh);window.addEventListener('scroll',refresh,true);
 window.addEventListener('hashchange',()=>{if(active&&location.hash!==steps[index].route)stop(false,false);});
 if(!welcomeAnswered){welcomeObserver=new MutationObserver(()=>{if(offerWelcome())welcomeObserver.disconnect();});welcomeObserver.observe(document.querySelector('#view'),{childList:true,subtree:true});setTimeout(()=>{if(offerWelcome())welcomeObserver?.disconnect();},0);}
 return {start,stop,dismiss,refresh,get active(){return active;},get activeRoute(){return active?(steps[index]?.route||''):'';},get step(){return index;},get welcomeOpen(){return welcomeOpen;},get total(){return steps.length;}};
})();

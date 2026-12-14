// One editable profile; all suggestions are local options, never confirmed facts.
window.USER_PROFILE_UI={
 state:null,draft:null,options:null,loading:null,schoolState:null,
 demoPresets:[
  {
   id:'sysu-cs',
   short:'中山大学 · 计算机大二',
   tag:'理工科示例',
   summary:'AI / 后端开发 · 深圳/广州',
   profile:{
    name:'陈远（示例）',
    school:'中山大学',
    major:'计算机科学与技术',
    grade:'大二',
    education:'本科',
    college:'计算机学院',
    campus:'广州东校园',
    graduationYear:2028,
    interests:['人工智能','后端开发','数据建模','创新创业'],
    cities:['深圳','广州','上海'],
    goals:'看懂大厂 AI 与后端实习高频能力要求，准备暑期实习和创新创业类竞赛',
    remotePreferred:false,
    paidPreferred:true,
    europeanPreferred:false,
    daysPerWeek:3,
    hoursPerDay:2,
    monthsAvailable:6,
    english:'CET-6',
    availabilityNotes:'工作日晚上及周末可投入，寒暑假可全职实习',
    skills:'Python，SQL，Go，Git，Linux',
    experiences:'院学生会技术部成员，协助维护学院活动报名页',
    projects:'做过校园课程通知解析小工具与简易 RAG 知识库课程项目',
    hasInternship:false,
    teamPreference:'愿意组队',
    watchKeywords:['大创','报名','材料提交','实习'],
    preferredMaxMonths:6
   }
  },
  {
   id:'fudan-comm',
   short:'复旦大学 · 新闻传播大一',
   tag:'文商科示例',
   summary:'产品 / 内容运营 · 上海/杭州',
   profile:{
    name:'林溪（示例）',
    school:'复旦大学',
    major:'新闻传播学',
    grade:'大一',
    education:'本科',
    college:'新闻学院',
    campus:'邯郸校区',
    graduationYear:2029,
    interests:['产品运营','内容运营','市场调研','创新创业'],
    cities:['上海','杭州','北京'],
    goals:'大一先看懂产品与内容运营岗位的高频能力要求，积累校园作品并追踪适合低年级参加的竞赛',
    remotePreferred:true,
    paidPreferred:true,
    europeanPreferred:false,
    daysPerWeek:2,
    hoursPerDay:2,
    monthsAvailable:4,
    english:'CET-4 备考，口语良好',
    availabilityNotes:'课余与周末可投入，寒暑假时间充裕',
    skills:'文案与写作，内容运营，Excel，演示与表达',
    experiences:'加入院级新媒体社团，协助排版和撰写校园活动推文',
    projects:'正在准备大一创新创业与校园市场调研小课题',
    hasInternship:false,
    teamPreference:'愿意组队',
    watchKeywords:['实习','征集','申报','截止'],
    preferredMaxMonths:6
   }
  }
 ],
 async applyDemoPreset(presetId){
  const preset=this.demoPresets.find(x=>x.id===presetId)||this.demoPresets[0];
  if(!preset)return;
  const response=await fetch('/api/user-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:preset.profile,confirm:true,allowModel:true})});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'载入示例身份失败，请重试');
  this.state=result;this.schoolState=result.schoolDiscovery;this.draft=null;
  if(typeof S!=='undefined'&&S?.setupCompleted===false){
   try{await fetch('/api/setup/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true})});}catch{}
  }
  if(typeof CAREER_DATA!=='undefined')CAREER_DATA=null;
  if(typeof OPP_DATA!=='undefined')OPP_DATA=null;
  if(typeof CAREER_SKILL_FILTER!=='undefined')CAREER_SKILL_FILTER='';
  if(typeof SIFT_TOUR!=='undefined'&&SIFT_TOUR?.dismiss)SIFT_TOUR.dismiss();
  if(typeof loadState==='function')await loadState();
  fetch('/api/career/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({collectOnly:false})}).catch(()=>{});
  if(typeof toast==='function')toast(`已载入「${preset.short}」并开启官网监控，正在为你筛选匹配机会`,{duration:4200});
  if(location.hash==='#/opportunities'){if(typeof render==='function')await render();}
  else location.hash='#/opportunities';
 },
 schoolNotice(){
  const s=this.schoolState||this.state?.schoolDiscovery;
  if(!s||s.status==='idle')return '<div data-school-discovery></div>';
  const e=this.esc;
  if(s.status==='running'){
   const since=s.startedAt&&Number.isFinite(Date.parse(s.startedAt))?Date.parse(s.startedAt):Date.now();
   const bar=typeof SIFT_WAIT!=='undefined'?SIFT_WAIT.html(s.message||'正在检索并验证本校官方通知栏目','预计 15～30 秒',since,'系统正在逐一核实教务、双创、就业、学工与国际交流等官网，可先浏览其他页面，完成后自动提示。'):`<strong>${e(s.message)}</strong>`;
   return `<section class="panel school-discovery-notice" data-school-discovery role="status"><div class="panel-body">${bar}</div></section>`;
  }
  const canMore=['ready','partial','failed'].includes(s.status);
  const btnText=s.status==='failed'?'重新寻找本校官网':'寻找更多本校官网';
  return `<section class="panel school-discovery-notice" data-school-discovery role="status"><div class="panel-body"><strong>${e(s.message)}</strong>${s.missing?.length?`<small>待补充栏目：${s.missing.map(x=>e(x.label)).join('、')}</small>`:''}${canMore?`<button class="btn sm" data-school-retry>${btnText}</button>`:''}</div></section>`;
 },
 esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));},
 async load(){
  if(this.loading)return this.loading;
  this.loading=(async()=>{const r=await fetch('/api/user-profile');const d=await r.json();if(!r.ok)throw Error(d.error||'资料暂时未读到');this.state=d;return d})().finally(()=>this.loading=null);
  return this.loading;
 },
 summary(profile={},confirmed=null){
  const p=this.state?.profile||profile,known=confirmed??this.state?.confirmedAt??p.confirmedAt;
  const basics=[p.school,p.major,p.grade].filter(Boolean).join(' · ');
  const extra=[...(Array.isArray(p.directions)?p.directions:Array.isArray(p.interests)?p.interests:[])].filter(Boolean).slice(0,2).join(' / ');
  return `<section class="panel shared-profile-summary ${known?'':'is-unfilled'}"><div><strong>${known?'当前身份':'第一步 · 填写个人资料'}</strong><span>${this.esc(basics?(extra?basics+' · '+extra:basics):'填一次学校、专业和关注方向，实习与竞赛就能精准匹配')}</span></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${known?'':`<button type="button" class="btn sm" data-profile-demo="sysu-cs">一键体验示例身份</button>`}<a class="btn ${known?'sm':'primary'}" href="#/profile">${known?'修改资料':'去填写 →'}</a></div></section>`;
 },
 reviewNotice(data,kind){
  const state=data.profileReview||{};if(!state.needed&&!state.running)return '';
  const running=state.running||data.running||data.run?.running,allowed=kind==='career'?data.model?.configured&&data.model?.consent:data.modelReady&&data.allowModel;
  return `<section class="panel profile-review-notice" role="status" aria-live="polite"><div class="panel-body"><strong>画像已更新 · 当前为${this.esc(data.profile?.grade||'新身份')}</strong><p>${running?'正在按当前身份核对前三条，请稍候。':'旧身份的AI结论不再作为当前推荐；点击后只核对本板块前三条。'}</p><button class="btn primary" data-${kind==='career'?'career-act="review-profile"':'act="opp-review-profile"'} ${running||data.paused||!allowed?'disabled':''}>${running?'正在重新核对…':'按新身份重新核对前三条'}</button>${data.paused?'<p class="hintline">检查已暂停，恢复后可重新核对。</p>':!allowed?'<p class="hintline">请先配置模型并确认AI使用授权。</p>':''}</div></section>`;
 },
 render(){
  if(!this.state)return '<div class="page-head"><h1 class="page-title">个人资料</h1></div><p role="status">正在读取已保存的信息…</p>';
  const p={...this.state.profile,...this.draft},e=this.esc.bind(this);
  const field=(key,label,{required=false,type='text',placeholder='',hint='',suggest=false,multiple=false,min,max}={})=>`<div class="field"><label for="upf-${key}">${label}${required?' <span class="profile-required">*</span>':''}</label><input id="upf-${key}" name="${key}" data-profile-field="${key}" ${suggest?`data-profile-suggest="${key}" role="combobox" aria-autocomplete="list" aria-controls="upf-options-${key}" aria-expanded="false" autocomplete="off"`:''} ${multiple?'data-profile-multiple="true"':''} type="${type}" ${required?'required':''} ${min!==undefined?`min="${min}"`:''} ${max!==undefined?`max="${max}"`:''} ${type==='number'?'step="any"':''} maxlength="2200" value="${e(Array.isArray(p[key])?p[key].join('，'):p[key]??'')}" placeholder="${e(placeholder)}">${suggest?`<div id="upf-options-${key}" class="profile-suggestions" role="listbox" hidden></div>`:''}${hint?`<small>${e(hint)}</small>`:''}</div>`;
  const text=(key,label,placeholder)=>`<div class="field"><label for="upf-${key}">${label}</label><textarea id="upf-${key}" name="${key}" data-profile-field="${key}" rows="2" maxlength="2200" placeholder="${e(placeholder)}">${e(p[key]||'')}</textarea></div>`;
  const demoBar=`<section class="panel" style="margin-bottom:14px;border-color:rgba(47,94,78,.28);background:linear-gradient(135deg,rgba(47,94,78,.055),rgba(255,255,255,.94))"><div class="panel-body" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap"><div style="min-width:220px;flex:1"><div style="font-size:12px;font-weight:700;color:var(--accent,#2f5e4e);letter-spacing:.02em;margin-bottom:3px">快速体验 · 脱敏示例身份</div><div style="font-size:13px;color:var(--ink-2,#4d5652)">无需手动填写：点选任一脱敏身份即可自动建档、开启官网监控并跳转查看筛选结果；随时切换可验证换学校/换专业泛化重筛。</div></div><div style="display:flex;gap:8px;flex-wrap:wrap">${this.demoPresets.map(x=>`<button type="button" class="btn ${p.school===x.profile.school&&p.major===x.profile.major?'primary':''} sm" data-profile-demo="${e(x.id)}" title="${e(x.summary)}">${p.school===x.profile.school&&p.major===x.profile.major?'✓ ':''}${e(x.short)}</button>`).join('')}</div></div></section>`;
  return `<div class="page-head"><div><h1 class="page-title">个人资料</h1><div class="page-sub">${this.state.confirmedAt?'已在全项目共用，需要时再修改。':'先填四项，其余信息可稍后补充；也可点下方脱敏示例一键体验。'}</div></div></div>
   ${demoBar}
   <form id="shared-profile-form" class="shared-profile-form">
    <section class="panel profile-basics"><div class="panel-body"><h2>你目前的身份</h2><div class="grid2">
     ${field('school','学校',{required:true,suggest:true,placeholder:'输入校名、简称或拼音'})}
     ${field('major','专业',{required:true,suggest:true,placeholder:'输入专业名称，如：计算机、金融'})}
     ${field('grade','年级',{required:true,suggest:true,placeholder:'如：大一、研一'})}
     <div class="field"><label for="upf-education">在读层次 <span class="profile-required">*</span></label><select id="upf-education" name="education" data-profile-field="education" required><option value="">请选择</option>${['专科','本科','硕士','博士'].map(x=>`<option value="${x}" ${p.education===x?'selected':''}>${x}</option>`).join('')}</select></div>
    </div><details class="profile-optional"><summary>学院、校区与毕业年份（选填）</summary><div class="grid2">${field('college','学院',{placeholder:'如：金融学院'})}${field('campus','校区',{placeholder:'如：广州校本部'})}${field('graduationYear','毕业年份',{type:'number',min:2000,max:2100,placeholder:'如：2030'})}</div></details></div></section>
    <section class="panel"><div class="panel-body"><h2>你想找什么机会 <span>选填</span></h2><div class="grid2">
     ${field('interests','关注方向',{suggest:true,multiple:true,placeholder:'如：外贸、数据分析、数学建模',hint:'多个方向用逗号隔开'})}
     ${field('cities','希望工作的城市',{suggest:true,multiple:true,placeholder:'如：深圳、上海，也可写不限'})}
    </div>${text('goals','目标与期望','希望尝试什么岗位或比赛，有什么特别看重的条件')}
    <div class="profile-preferences"><label><input name="remotePreferred" type="checkbox" ${p.remotePreferred===true?'checked':''}>优先远程</label><label><input name="paidPreferred" type="checkbox" ${p.paidPreferred!==false?'checked':''}>优先有偿</label><label><input name="europeanPreferred" type="checkbox" ${p.europeanPreferred===true?'checked':''}>优先欧系外企</label></div>
    </div></section>
    <details class="panel profile-extras" ${['english','skills','experiences','projects','availabilityNotes'].some(k=>p[k])?'open':''}><summary>可用时间与已有经历 <span>选填，让推荐更准确</span></summary><div class="panel-body"><div class="grid2">
     ${field('daysPerWeek','每周可投入天数',{type:'number',min:1,max:7,placeholder:'如：3'})}${field('hoursPerDay','每天可用小时',{type:'number',min:0,max:24,placeholder:'如：2'})}${field('monthsAvailable','能持续几个月',{type:'number',min:1,max:36,placeholder:'如：6'})}${field('english','英语情况',{suggest:true,multiple:true,placeholder:'如：四六级、雅思或口语水平'})}
    </div>${text('availabilityNotes','时间安排或限制','如：工作日晚上、周末可用')}
    ${field('skills','已掌握或正在学的技能',{suggest:true,multiple:true,placeholder:'如：Excel、Python、英语口语，用逗号隔开'})}
    ${text('experiences','做过的事情','社团、学生工作、活动或实习经历，没有可留空')}${text('projects','参与过的项目','简述做过的课程项目或作品，暂无可留空')}
    <div class="field"><label for="upf-hasInternship">是否有正式实习经历</label><select id="upf-hasInternship" name="hasInternship" data-profile-field="hasInternship"><option value="">暂不填写</option><option value="false" ${p.hasInternship===false?'selected':''}>没有</option><option value="true" ${p.hasInternship===true?'selected':''}>有</option></select></div>
    <details class="profile-optional"><summary>竞赛与通知偏好（选填）</summary><div class="grid2">${field('teamPreference','竞赛参与方式',{suggest:true,placeholder:'如：愿意组队'})}${field('watchKeywords','关注的通知关键词',{suggest:true,multiple:true,placeholder:'如：报名、材料提交'})}${field('className','班级',{placeholder:'选填'})}${field('preferredMaxMonths','倾向的最长实习月数',{type:'number',min:1,max:36,placeholder:'如：6'})}</div></details>
    </div></details>
    <div class="profile-save panel"><label><input name="confirm" type="checkbox" required ${this.state.confirmedAt?'checked':''}>确认以上为我的真实情况</label><label><input name="allowModel" type="checkbox" ${this.state.allowModel||(this.state.hostModelConnected&&!this.state.confirmedAt)?'checked':''}>允许使用 ${this.state.hostModelConnected?'Floatboat 内置 AI（无需自备 Key）':'Floatboat 内置 AI 或本人配置的模型'}结合上述资料分析岗位与竞赛</label><p>修改学校或专业后，会自动同步本校官网来源。</p><button class="btn primary" type="submit">${this.state.confirmedAt?'保存修改':'保存并开始使用'}</button><p class="profile-save-error" role="alert"></p></div>
   </form><p class="profile-catalog-note">高校与专业联想参考教育部公开名录，也可自由输入。</p>`;
 },
 async catalog(){if(!this.options){const r=await fetch('/legacy/user-profile-options.json');if(!r.ok)throw Error('填写联想暂不可用，可直接输入');this.options=await r.json()}return this.options;},
 async suggest(input){
  const key=input.dataset.profileSuggest;if(!key)return;
  const value=input.value,parts=value.split(/[,，、;；]/),q=parts.at(-1).trim().toLowerCase(),prefix=input.dataset.profileMultiple&&parts.length>1?parts.slice(0,-1).join('，')+'，':'';
  const options=await this.catalog();if(input.value!==value||!input.isConnected||document.activeElement!==input)return;
  const e=this.esc.bind(this);let data=options[key]||[];
  if(!q&&['interests','skills'].includes(key)){
   const context=[document.getElementById('upf-major')?.value,document.getElementById('upf-interests')?.value].filter(Boolean).join(' ');
   const preferred=(options.contexts||[]).filter(x=>new RegExp(x.match).test(context)).flatMap(x=>x[key]||[]);
   if(preferred.length)data=[...preferred,...data.filter(x=>!preferred.includes(typeof x==='string'?x:x.name))];
  }
  const matches=data.map(item=>typeof item==='string'?{name:item,search:item.toLowerCase()}:item).map(item=>({...item,rank:!q?3:item.name===q?0:item.name.toLowerCase().startsWith(q)?1:(item.search||'').startsWith(q)?2:item.name.toLowerCase().includes(q)||(item.search||'').split('|').some(s=>s.startsWith(q))?3:99})).filter(x=>x.rank<99).sort((a,b)=>a.rank-b.rank).slice(0,10);
  const box=document.getElementById('upf-options-'+key);
  box.innerHTML=matches.map((x,i)=>`<button type="button" role="option" aria-selected="false" tabindex="-1" id="upf-option-${key}-${i}" data-profile-value="${e(prefix+x.name)}" data-profile-target="${input.id}"><span>${e(x.name)}</span>${x.hint?`<small>${e(x.hint)}</small>`:''}</button>`).join('');
  box.hidden=!matches.length||(!q&&['school','major','cities'].includes(key));input.setAttribute('aria-expanded',String(!box.hidden));input.removeAttribute('aria-activedescendant');
 },
 close(input){const box=document.getElementById(input.getAttribute('aria-controls'));if(box)box.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');},
 choose(option){
  const input=document.getElementById(option.dataset.profileTarget);if(!input)return;
  input.value=option.dataset.profileValue;
  this.draft={...this.draft,[input.dataset.profileField]:input.value};this.close(input);input.focus();
 }
};
document.addEventListener('input',event=>{
 const input=event.target;if(!input.closest?.('#shared-profile-form'))return;
 if(input.dataset.profileField)USER_PROFILE_UI.draft={...USER_PROFILE_UI.draft,[input.dataset.profileField]:input.value};
 if(input.dataset.profileSuggest&&!event.isComposing)USER_PROFILE_UI.suggest(input).catch(()=>{});
});
document.addEventListener('compositionend',event=>{if(event.target.dataset?.profileSuggest)USER_PROFILE_UI.suggest(event.target).catch(()=>{});});
document.addEventListener('focusin',event=>{if(event.target.dataset?.profileSuggest)USER_PROFILE_UI.suggest(event.target).catch(()=>{});});
document.addEventListener('focusout',event=>{
 const input=event.target;if(!input.dataset?.profileSuggest)return;
 const box=document.getElementById(input.getAttribute('aria-controls'));
 if(event.relatedTarget&&box?.contains(event.relatedTarget))return;
 setTimeout(()=>{if(document.activeElement!==input&&!box?.contains(document.activeElement))USER_PROFILE_UI.close(input);},120);
});
document.addEventListener('pointerdown',event=>{const option=event.target.closest?.('[data-profile-value]');if(option){event.preventDefault();USER_PROFILE_UI.choose(option);}});
document.addEventListener('click',event=>{const option=event.target.closest?.('[data-profile-value]');if(option){event.preventDefault();USER_PROFILE_UI.choose(option);}});
document.addEventListener('keydown',event=>{
 const input=event.target;if(!input.dataset?.profileSuggest||event.isComposing)return;
 const box=document.getElementById(input.getAttribute('aria-controls'));if(!box||box.hidden)return;
 if(event.key==='Escape'){USER_PROFILE_UI.close(input);event.preventDefault();return;}
 const options=[...box.querySelectorAll('[role=option]')],active=options.findIndex(x=>x.getAttribute('aria-selected')==='true');
 if(['ArrowDown','ArrowUp'].includes(event.key)){
  event.preventDefault();const index=active<0?(event.key==='ArrowDown'?0:options.length-1):(active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
  options.forEach((x,i)=>x.setAttribute('aria-selected',String(i===index)));input.setAttribute('aria-activedescendant',options[index].id);options[index].scrollIntoView({block:'nearest'});
 }else if(event.key==='Enter'&&active>=0){event.preventDefault();USER_PROFILE_UI.choose(options[active]);}
});
document.addEventListener('submit',async event=>{
 const form=event.target;if(form.id!=='shared-profile-form')return;event.preventDefault();
 const button=form.querySelector('[type=submit]'),error=form.querySelector('[role=alert]');
 error.textContent='';
 const fields=new FormData(form);
 const missing=[];
 if(!String(fields.get('school')||'').trim())missing.push('学校');
 if(!String(fields.get('major')||'').trim())missing.push('专业');
 if(!String(fields.get('grade')||'').trim())missing.push('年级');
 if(!String(fields.get('education')||'').trim())missing.push('在读层次');
 if(missing.length){error.textContent='请先填写：'+missing.join('、');toast(error.textContent);form.reportValidity();return;}
 if(!fields.has('confirm')){error.textContent='请先勾选「确认以上为我的真实情况」后再保存';toast(error.textContent);form.querySelector('input[name="confirm"]')?.focus();return;}
 if(!form.reportValidity())return;
 button.disabled=true;
 try{
  const profile={...USER_PROFILE_UI.state.profile,...USER_PROFILE_UI.draft};
  for(const input of form.querySelectorAll('[data-profile-field]'))profile[input.dataset.profileField]=input.value;
  profile.hasInternship=fields.get('hasInternship')===''?null:fields.get('hasInternship')==='true';
  for(const k of ['remotePreferred','paidPreferred','europeanPreferred'])profile[k]=fields.has(k);
  const response=await fetch('/api/user-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,confirm:fields.has('confirm'),allowModel:fields.has('allowModel')})});
  const result=await response.json();if(!response.ok)throw Error(result.error||'保存未成功，请重试');
  USER_PROFILE_UI.state=result;USER_PROFILE_UI.schoolState=result.schoolDiscovery;USER_PROFILE_UI.draft=null;
  if(typeof CAREER_DATA!=='undefined')CAREER_DATA=null;if(typeof OPP_DATA!=='undefined')OPP_DATA=null;if(typeof CAREER_SKILL_FILTER!=='undefined')CAREER_SKILL_FILTER='';
  await loadState();toast(result.schoolDiscovery?.status==='running'?'资料已保存，正在自动寻找新学校官网':'已保存，实习、竞赛和网站分析共用');location.hash=S.setupCompleted===false?'#/setup':'#/opportunities';
 }catch(e){error.textContent=e.message;button.disabled=false;}
});

let schoolNoticeBusy=false;
setInterval(async()=>{
 if(document.hidden||schoolNoticeBusy)return;
 const previous=USER_PROFILE_UI.schoolState||USER_PROFILE_UI.state?.schoolDiscovery;
 if(currentRoute().name!=='sources'&&!['running','awaiting_authorization','awaiting_resume'].includes(previous?.status))return;
 schoolNoticeBusy=true;
 try{const r=await fetch('/api/school-sources');if(!r.ok)throw Error('寻源状态 HTTP '+r.status);const state=await r.json();
  if(JSON.stringify(state)!==JSON.stringify(previous)){
   USER_PROFILE_UI.schoolState=state;
   for(const n of document.querySelectorAll('[data-school-discovery]'))n.outerHTML=USER_PROFILE_UI.schoolNotice();
   const finished=previous?.status==='running'&&state.status!=='running';
   if(finished)toast(state.message,{label:'查看学校来源 →',href:'#/sources',duration:3500});
   if(currentRoute().name==='sources'){await loadState();if(currentRoute().name==='sources'&&!TODAY_UI.isBusy())await render();}
  }
 }catch(e){console.warn('学校寻源状态暂未更新：'+e.message);}finally{schoolNoticeBusy=false;}
},2500);
document.addEventListener('click',async event=>{
 const demoBtn=event.target.closest?.('[data-profile-demo]');
 if(demoBtn&&!demoBtn.disabled){
  event.preventDefault();
  const orig=demoBtn.textContent;demoBtn.disabled=true;demoBtn.textContent='正在载入并开启监控…';
  try{
   await USER_PROFILE_UI.applyDemoPreset(demoBtn.dataset.profileDemo);
  }catch(e){
   if(typeof toast==='function')toast(e.message||'载入失败');
   demoBtn.textContent=orig;demoBtn.disabled=false;
  }
  return;
 }
 const b=event.target.closest?.('[data-school-retry]');if(!b||b.disabled)return;b.disabled=true;try{const result=await api('/api/school-sources/retry',{method:'POST',body:'{}'});USER_PROFILE_UI.schoolState=result;for(const n of document.querySelectorAll('[data-school-discovery]'))n.outerHTML=USER_PROFILE_UI.schoolNotice();}catch(e){toast(e.message);b.disabled=false;}
});

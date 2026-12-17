const JOB_PLATFORM_UI=Object.freeze({
 domesticIds:['shixiseng','zhilian'],
 globalIds:[],
 labels:{not_connected:'尚未连接',waiting_for_user:'登录完直接关掉弹窗即可自动后台扫描（无需最小化挂着），或点左侧按钮',ready_to_check:'已登录，准备按画像自动扫描',reading:'正在按画像自动扫描岗位',readable:'已自动精选匹配岗位',partial:'已自动精选部分岗位',verification_required:'遇到平台安全验证，需本人完成',login_required:'需要本人登录',error:'本次未扫描成功'},
 card(p,data){
  const e=CAREER_UI.esc.bind(CAREER_UI),labels=this.labels;
  const active=['readable','partial'].includes(p.status);
  const running=!!p.running||p.status==='reading';
  const progressText=running&&p.activity?.total?` · ${Number(p.activity.done||0)}/${Number(p.activity.total)}`:'';
  const waiting=p.status==='waiting_for_user';
  const actions=running
   ? `<button class="btn primary sm" disabled><span class="spin"></span> 正在自动扫描${e(progressText)}…</button>`
   : waiting
    ? `<button class="btn primary sm" data-platform-act="confirm" data-id="${e(p.id)}" ${data.paused?'disabled':''}>我已登录，立即扫描</button><button class="btn sm" data-platform-act="open" data-id="${e(p.id)}">重新打开窗口</button>`
    : active
     ? `<button class="btn primary sm" data-platform-act="confirm" data-id="${e(p.id)}" ${data.paused?'disabled':''}>重新自动扫描</button><button class="btn sm" data-platform-act="open" data-id="${e(p.id)}">重新登录</button>`
     : `<button class="btn primary sm" data-platform-act="open" data-id="${e(p.id)}">登录并自动扫描</button><button class="btn sm" data-platform-act="confirm" data-id="${e(p.id)}" ${data.paused?'disabled':''}>我已登录，立即扫描</button>`;
  return `<div class="platform-entry platform-card ${active?'is-connected':''} ${running?'is-reading':''}" data-platform="${e(p.id)}">
   <div class="platform-card-head">
    <div><b>${e(p.name)}</b>${p.id==='shixiseng'?'<span class="pill">首选 · 实习直连</span>':p.id==='zhilian'?'<span class="pill">备选</span>':''}${p.kind==='freelance'?'<span class="pill">自由接单</span>':''}</div>
    <span class="platform-status-tag ${active?'is-ok':''} ${running?'is-reading':''}" role="status">${running?'<span class="live-dot"></span>':''}${e(labels[p.status||'not_connected']||'状态待核实')}${e(progressText)}</span>
   </div>
   ${running&&p.activity?.title?`<div class="platform-live-note" role="status">${e(p.activity.title)}</div>`:''}
   ${p.lastSuccessAt?`<div class="platform-card-meta">最近扫描 ${CAREER_UI.date(p.lastSuccessAt)} · 已读取 ${p.count||0} 项并按画像精选 4 岗</div>`:''}
   ${p.error?`<p class="decision-warning platform-card-err">${e(p.error)}</p>`:''}
   <div class="platform-card-actions">${actions}</div>
   <label class="opp-check platform-card-check"><input type="checkbox" class="platform-auto" ${p.autoRead?'checked':''}>每日自动扫描（按画像精选 4 个岗位）</label>${p.autoRead?`<button class="linkbtn" data-platform-act="disable-auto" data-id="${e(p.id)}">停用自动扫描</button>`:''}
  </div>`;
 },
 browserPicker(data,slot='main'){
  const e=CAREER_UI.esc.bind(CAREER_UI),list=data?.browsers||[];
  if(!list.length){
   const tip=data?.hostPlatform==='darwin'?'未检测到 Chrome / Edge / Arc / Brave（macOS 自带 Safari 暂不支持自动读页，安装任一浏览器后即可一键扫描，也可先用下方粘贴岗位兜底）':'未检测到 Chrome / Edge 等 Chromium 内核浏览器，安装后即可自动扫描，也可先用下方粘贴岗位兜底。';
   return `<div class="platform-browser-bar"><span class="hintline">${e(tip)}</span></div>`;
  }
  const selected=data?.selectedBrowser||'',active=data?.activeBrowser,selectId=`platform-browser-select-${slot}`;
  const opts=[`<option value="" ${!selected?'selected':''}>自动选择（优先 Chrome，当前：${e(active?.label||list[0].label)}）</option>`,...list.map(b=>`<option value="${e(b.id)}" ${selected===b.id?'selected':''}>${e(b.label)}</option>`)].join('');
  return `<div class="platform-browser-bar"><label for="${e(selectId)}">登录窗口使用浏览器</label><select id="${e(selectId)}" data-platform-browser>${opts}</select></div>`;
 },
 render(data,error=''){
 const e=CAREER_UI.esc.bind(CAREER_UI);
 if(error)return `<div class="panel"><div class="panel-body">招聘平台状态这次未读到：${e(error)}</div></div>`;
 if(!data)return '';
 const byId=new Map((data.platforms||[]).map(p=>[p.id,p]));
 const domestic=this.domesticIds.map(id=>byId.get(id)).filter(Boolean);
 const global=this.globalIds.map(id=>byId.get(id)).filter(Boolean);
 const others=(data.platforms||[]).filter(p=>!this.domesticIds.includes(p.id)&&!this.globalIds.includes(p.id));
 const activeCount=(data.platforms||[]).filter(p=>['readable','partial'].includes(p.status)).length;
 const scanningCount=(data.platforms||[]).filter(p=>p.running||p.status==='reading').length;
 const manualBox=`<details class="manual-job-fallback"><summary>导入其他平台岗位：粘贴任意 JD 文字或链接（BOSS / 领英 / 牛客 / 官网通用）</summary><div class="manual-job-import">
  <div class="manual-job-fields">
   <input id="manual-job-title" type="text" placeholder="岗位名称（选填，不填自动从正文第一行识别）">
   <input id="manual-job-url" type="url" placeholder="岗位链接（选填，https://...）">
   <textarea id="manual-job-body" rows="4" placeholder="复制粘贴岗位描述（JD 正文：工作内容、任职要求、城市、薪资等）…"></textarea>
  </div>
  <div class="opp-actions"><button type="button" class="btn sm" data-career-act="import-manual">解析并加入岗位池</button><span id="manual-job-status" class="hintline" role="status"></span></div>
 </div></details>`;
 const allCards=[...domestic,...global,...others];
 const statusPill=scanningCount
  ? `<b>平台</b><span class="platform-entry-pill is-reading">正在扫描 ${scanningCount} 个</span>`
  : activeCount
   ? `<span class="status-count-label">平台（已连接 ${activeCount} 个）</span>`
   : `<b>平台</b><span class="platform-entry-pill">点此连接</span>`;
 const mobilePlat=scanningCount?`平台（扫描 ${scanningCount}）`:activeCount?`平台（已连 ${activeCount} 个）`:'平台（未连接）';
 return `<details class="panel career-more platform-connect-highlight" id="job-platforms-panel" data-ui-key="job-platforms" data-ui-label="${activeCount?'管理':'连接'}" ${scanningCount?'open':''}><summary><span class="status-pill-label-mobile">${mobilePlat}</span><span class="status-pill-label-desktop">${statusPill}</span></summary><div class="panel-body">${this.browserPicker(data)}<p class="hintline platform-scope-note">登录后关掉弹窗即可，后台按画像扫描。</p><div class="platform-col-list">${allCards.map(p=>this.card(p,data)).join('')}</div>${manualBox}</div></details>`;
 }
});

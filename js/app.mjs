import {examInfo} from './exams.mjs';
import {releaseAI,aiSettings,toggleAI,aiActions,aiPanel,askAI} from './advice.mjs';
import {reviewEntry,repeatAlerts,warmReview} from './review.mjs';
import {html,raw} from './html.mjs';
import {goals,goalValue,goalView,progressView,sentenceView,hintView,pending,sameAnswers,worksheet} from './practice.mjs';
import {unpack} from './pack.mjs';
import {roundFor,rounds,allCards,installVocab,vocabQuiz,summarizeVocab,cleanVocabSession} from './vocab-coach.mjs';
import {categories,tasksFor,cleanProgress,updateProgress,correctionMatches,contextQuiz,diagnosis,transferLesson,mergeProgress} from './remediation.mjs';
import {topics,levels,compile,filterSets,createIndex} from './data.mjs';
import {grade,words,liveIssue} from './grade.mjs';
import {read,save,deferSave,flushDeferred,warnStorage,watchStorage,answers,cleanNotes,cleanRecords,stats,profile,profiles,nameProfile,switchProfile} from './store.mjs';
import {timeline,dashboard,personalTip} from './insights.mjs';
import {icon as I} from './icons.mjs';
import {esc,examStrip,sourceLinks,references,analysis,versions,contrast,points,drillView} from './feedback.mjs';
import {cleanSamples,feedback,fit,prioritize} from './learning.mjs';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(3,'0');
const date=t=>t?new Date(t).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'}):'';
const frame=()=>window.scrollTo(0,0);
const pages=['practice','bank','review','notes','profile'];
const main=$('main'), dialog=$('dialog');
const liveTimers=[];
const emptyFilter=()=>({query:'',topic:'',level:'',state:'',kind:''});
const store={
  data:{
    db:undefined,
    records:undefined,
    notes:undefined,
    samples:cleanSamples(read('samples',[])),
    learn:read('learn',true)!==false,
    live:read('live',false)===true,
    goal:3,
    attempts:[],
    repairProgress:{},
    storageWarned:false,
    offline:false
  },
  session:{
    q:undefined,
    draft:undefined,
    lastDraft:undefined,
    temporaryDraft:undefined,
    report:undefined,
    choices:{},
    showRefs:false,
    steps:[0,0],
    endTime:0,
    queue:[],
    timer:0,
    quickAnswers:{},
    quizPage:{},
    reviewList:false,
    writeTimer:undefined
  },
  route:{
    screen:undefined,
    page:0,
    filters:emptyFilter(),
    noteQuery:'',
    noteTab:'all',
    searchNotes:undefined,
    reviewTab:'review',
    previewBank:false,
    filterTimer:undefined
  },
  modal:{
    drill:undefined,
    repairSession:null,
    vocabSession:null,
    checkSession:undefined,
    incoming:undefined,
    toastTimer:undefined
  }
};
const {data:learner,session:run,route:view,modal:panelState}=store;
const font=()=>document.documentElement.dataset.size=read('large',false)?'large':'normal';
const theme=()=>document.documentElement.dataset.theme=read('theme','auto');
font();theme();

for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=I(el.dataset.icon,20);
function toast(message) {
  clearTimeout(panelState.toastTimer);
  $('notice').textContent=message;$('notice').hidden=false;
  panelState.toastTimer=setTimeout(()=>$('notice').hidden=true,3000);
}
function warn(){
  if(learner.storageWarned)return;
  learner.storageWarned=true;
  const alert=document.createElement('div');
  alert.className='alert';alert.textContent='瀏覽器無法儲存，關頁後可能遺失作答。建議立即到設定匯出備份。';
  document.querySelector('header').after(alert);
}
warnStorage(warn);
function openDialog(title,body) {
  dialog.innerHTML=html`<div class="between"><h2 id="dialog-title">${title}</h2><button class="round" data-do="close" aria-label="關閉">${raw(I('close'))}</button></div>${raw(body)}`;
  if(!dialog.open){
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
  }
  dialog.scrollTop=0;
}
function closeDialog(){if(dialog.close)dialog.close();else dialog.removeAttribute('open')}
// A failed comparison must not overwrite a saved result or count as a wrong answer.
function assess(question,values,decisions,back=''){
  try{return grade(question,values,decisions)}
  catch(error){
    console.error('本機批改無法完成',error.name);
    openDialog('本機比對未完成',`<p>已保留作答，這次不計分。請重新送出批改。</p>
      ${back?`<button class="btn outline" data-do="${back}">回到作答</button>`:''}`);
    return null;
  }
}
dialog.addEventListener('click',e=>{
  if(e.target===dialog && (e.clientX<dialog.getBoundingClientRect().left || e.clientX>dialog.getBoundingClientRect().right)) closeDialog();
});
function go(name){
  if(location.hash==='#'+name)route();else location.hash=name;
}
function persist(){save('records',learner.records);status()}
function syncLearner(key,value){
  if(key==='records')learner.records=value;
  if(key==='notes'){learner.notes=value;view.searchNotes=null}
  if(key==='attempts')learner.attempts=value;
  if(key==='repairProgress')learner.repairProgress=value;
  if(key==='vocabSession'){
    panelState.vocabSession=value;
    if(dialog.open&&dialog.querySelector('[data-do="vocabPick"]'))renderVocab();
  }
  if(view.screen==='review')review();
  if(view.screen==='notes'&&key==='notes')notebook();
  if(view.screen==='bank'&&key==='records')list();
  if(view.screen==='profile')main.innerHTML=dashboard(profile().name,learner.attempts,learner.records,learner.db);
  status();
}
function record(){return learner.records[run.q.id]??={}}
function status(){
  const s=stats(learner.records);
  const n=Object.values(learner.records).filter(pending).length;
  $('redot').hidden=!(s.review||n);
  if($('goal'))$('goal').innerHTML=goalView(s.today,learner.goal);
  if($('completion'))$('completion').innerHTML=progressView(learner.db,learner.attempts,s);
  if($('pendingLink')){
    $('pendingLink').hidden=!n;
    $('pendingLink').querySelector('small').textContent=n+' 組';
  }
  const strip=main.querySelector('.examStrip');
  if(strip)strip.outerHTML=examStrip(learner.db.sets,run.q,learner.records);
  if($('saveQ')) {
    const active=!!record().saved;
    $('saveQ').setAttribute('aria-pressed',active);
    $('saveQ').setAttribute('aria-label',active?'取消收藏':'收藏本題');
    $('saveQ').title=$('saveQ').getAttribute('aria-label');
  }
}
function loadProfile(){
  releaseAI();
  learner.goal=goalValue(read('goal',3));
  learner.records=cleanRecords(read('records',{}),learner.db);learner.notes=cleanNotes(read('notes',[]));
  warmReview(learner.records,learner.db);
  learner.repairProgress=cleanProgress(read('repairProgress',{}));panelState.repairSession=null;panelState.vocabSession=cleanVocabSession(read('vocabSession',null));
  learner.attempts=timeline(read('attempts',[]),learner.records,learner.db);
  learner.samples=cleanSamples(read('samples',[]));learner.learn=read('learn',true)!==false;
  learner.live=read('live',false)===true;
  view.searchNotes=null;view.noteQuery='';view.noteTab='all';view.reviewTab='review';view.filters=emptyFilter();
  panelState.incoming=null;panelState.checkSession=null;run.queue=[];run.reviewList=false;panelState.drill=null;
  run.q=learner.db.byId.get(read('current',''))||learner.db.sets[0];restoreDraft();
  const timed=read('clock',null);
  if(timed?.id===run.q.id&&Number.isSafeInteger(timed.end)&&timed.end>Date.now()&&timed.end<=Date.now()+480000){
    run.endTime=timed.end;tick();
  }
  theme();font();
  if($('avatar')){
    $('avatar').textContent=Array.from(profile().name)[0];
    $('avatar').title=profile().name+' · 切換本機帳號';
  }
}
function accounts(){
  openDialog('本機帳號',`<p>每個帳號分開保存作答、草稿、筆記和學習紀錄。這是本機分身，沒有密碼保護，也不會跨裝置同步。</p>
    <div class="accountList">${profiles().map(p=>`<button class="account" data-do="switchUser" data-id="${p.id}" aria-pressed="${p.id===profile().id}"><span class="avatar">${esc(Array.from(p.name)[0])}</span>${esc(p.name)}${I(p.id===profile().id?'checkring':'next',18)}</button>`).join('')}</div>
    <label class="field">暱稱<input id="nickname" maxlength="24" placeholder="輸入新的暱稱" autocomplete="off"></label>
    <p id="accountError" role="alert"></p>
    <div class="row"><button class="btn primary" data-do="createUser">${I('plus',16)}建立帳號</button>
    <button class="btn outline" data-do="renameUser">修改目前暱稱</button></div>`);
}
function changeUser(id,create){
  flush();
  if(id){
    if(id===profile().id){closeDialog();return}
    if(!switchProfile(id))return;
  }else{
    const message=nameProfile($('nickname').value,create);
    if(message){$('accountError').textContent=message;return}
    if(!create){
      if($('avatar')){$('avatar').textContent=Array.from(profile().name)[0];$('avatar').title=profile().name}
      closeDialog();if(view.screen==='profile')route();return;
    }
  }
  clearTimeout(run.timer);run.endTime=0;closeDialog();loadProfile();go('profile');
}
function flush() {
  clearTimeout(run.writeTimer);
  flushDeferred();
  const raw=JSON.stringify(run.draft);
  if(run.q&&run.draft&&(raw!==run.lastDraft||run.temporaryDraft)){
    run.temporaryDraft=!save('draft.'+run.q.id,{...run.draft,when:Date.now()}).ok;
    run.lastDraft=raw;
  }
  draftStatus();
}
function restoreDraft() {
  
  const data=read('draft.'+run.q.id,{});
  run.draft={a:answers(data?.a),help:!!data?.help,submitted:data?.submitted};
  run.lastDraft=JSON.stringify(run.draft);run.temporaryDraft=false;
  run.choices={};run.report=null;run.steps=[0,0];run.showRefs=false;run.quickAnswers={};run.quizPage={};
}
function select(id,blank=false){
  releaseAI();
  if(!learner.db.byId.has(id))return;
  flush();stopTimer();run.q=learner.db.byId.get(id);save('current',id);restoreDraft();
  if(blank || (run.reviewList && run.queue.length && !pending(record()) && record().last && run.draft.a.every((a,i)=>a===record().last.a[i]))){
    run.draft={a:['',''],help:false};flush()
  }
  go('practice');
}
function advance(random=false) {
  let pool=run.queue.map(id=>learner.db.byId.get(id)).filter(Boolean);
  if(!pool.length)pool=learner.db.sets;
  if(pool.length===1&&pool[0]===run.q){toast('這份清單只有一組，已切回全部題庫。');run.queue=[];pool=learner.db.sets}
  const rest=pool.filter(x=>x!==run.q);
  const fresh=rest.filter(x=>!learner.records[x.id]?.done);
  if(random){
    const list=fresh.length?fresh:rest;
    select(list[Math.floor(Math.random()*list.length)].id);
  }else select(pool[(pool.indexOf(run.q)+1)%pool.length].id);
}
function route() {
  releaseAI();
  flush();clearTimeout(view.filterTimer);
  const opening=view.screen===undefined;
  view.screen=location.hash.slice(1);
  const openVocab=view.screen==='vocab';
  if(view.screen==='pending'){view.reviewTab='pending';view.screen='review'}
  if(view.screen==='exams'||view.screen==='featured'){
    view.filters={...emptyFilter(),kind:view.screen==='exams'?'exam':'featured'};view.screen='bank';
  }
  const target=/^exam-(\d{3})$/.exec(view.screen);
  if(target&&learner.db.byId.has('exam'+target[1])){
    const next=learner.db.byId.get('exam'+target[1]);
    if(run.q!==next){stopTimer();run.q=next;save('current',run.q.id);restoreDraft()}
    run.queue=learner.db.sets.filter(x=>x.exam).map(x=>x.id);run.reviewList=false;view.screen='practice';
  }
  if(!pages.includes(view.screen))view.screen='practice';
  main.dataset.page=view.screen;
  for(const a of $('nav').children){
    if(a.dataset.page===view.screen)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  view.page=0;
  const y=opening&&restoreBank();
  if(view.screen==='practice')practice();
  if(view.screen==='bank')bank();
  if(view.screen==='review')review();
  if(view.screen==='notes')notebook();
  if(view.screen==='profile')main.innerHTML=dashboard(profile().name,learner.attempts,learner.records,learner.db);
  if(openVocab){history.replaceState(null,'','#practice');vocabStart()}
  status();if(Number.isFinite(y))window.scrollTo(0,y);else frame();
}
function preflight(i){
  clearTimeout(liveTimers[i]);
  const box=$('live'+i);
  if(!box)return;
  box.textContent='';
  if(!learner.live||run.endTime||run.report)return;
  liveTimers[i]=setTimeout(()=>{
    if(!box.isConnected||run.endTime||run.report||!learner.live)return;
    const issue=liveIssue(run.q.items[i],run.draft.a[i]);
    if(issue)box.textContent='先檢查「'+issue.orig+'」 · '+issue.why;
  },550);
}
function hint(i) {
  return run.endTime?'':hintView(run.q.items[i],i,run.steps[i]);
}
function timeControls(){
  return `<button class="quiet" data-do="timer" id="timer" aria-label="${run.endTime?'停止計時':'計時練習'}">${I('clock',18)}<span id="clock">${run.endTime?timeString():'計時'}</span>${run.endTime?I('close',15):''}</button>
    <button class="quiet" data-do="shuffle" aria-label="隨機換題" title="隨機換題">${I('shuffle',18)}<span>換題</span></button>
    <button id="saveQ" class="round" data-do="save" aria-label="收藏本題">${I('bookmark',20)}</button>`;
}
function practice() {
  const count=Object.values(learner.records).filter(pending).length;
  main.innerHTML=`<header class="landscape">
      <div class="bannerText">
        <div class="kicker" lang="en">GSAT ENGLISH</div>
        <h1>中譯英練習</h1>
        <div class="row bannerTools"><div id="goal"></div>${run.endTime?'':`<a class="newSets" href="#featured">本期新題 ${I('arrow',16)}</a>`}</div>
      </div>
    </header>
    ${run.queue.length?`<div class="between filterbar">${run.reviewList?'複習清單':run.q.exam&&run.queue.every(id=>learner.db.byId.get(id)?.exam)?'歷屆原題':run.queue.every(id=>learner.db.byId.get(id)?.featured)?'本期新題':'篩選結果'}　${run.queue.indexOf(run.q.id)+1} / ${run.queue.length}<button class="link" data-do="all">退出清單 ${I('close',15)}</button></div>`:''}
    <div class="columns"><div class="left"><article class="paper panel">
      <div class="between paperhead">
        <div class="row titleline"><span class="qid">#${pad(run.q.no)}</span><h2>${esc(run.q.title)}</h2></div>
        <div class="row controls">${timeControls()}</div>
      </div>
      <div class="meta"><span class="tag">${I('books',15)}${topics[run.q.topic]}</span>${run.q.exam?'':`<span class="level lvl${levels.indexOf(run.q.level)}"><i></i>${run.q.level}</span>`}<span>${run.q.featured?'新題 · 仿擬題':run.q.label}</span><span>共 8 分</span></div>
      <div id="resume"></div>
      ${run.q.items.map((item,i)=>sentenceView(item,i,run.draft.a[i],words(run.draft.a[i]).length,run.steps[i],run.endTime,hint(i))).join('')}
      <div class="actions"><button data-do="refs" class="quiet" ${run.endTime?'disabled':''} aria-expanded="${run.showRefs}">${I('book')}參考答案</button>
      <button data-do="next" class="btn outline">下一組 ${I('next',16)}</button>
      <button data-do="grade" class="btn primary" title="Ctrl / ⌘ + Enter">${I('send',18)}送出批改</button></div>
      ${run.endTime?'':sourceLinks(run.q)}
    </article>
    <div class="underpaper between"><small id="draftState" role="status"></small>
      ${run.endTime?'':`<button class="quiet" data-do="print">${I('print',16)}列印空白題本</button>`}</div>
    <div id="results"></div></div>
    <aside>
      <section class="panel" id="completion"></section>
      <section class="panel coach"><h2>${I('sparkle',20)}本題考點</h2>
        ${run.endTime?'<p>計時中，完成批改後開放提示與解答。</p>':run.q.items.map((item,i)=>`<button class="topicline" data-do="lesson" data-tag="${item.lesson.id}"><span>${i+1}</span>${item.lesson.title}${I('next',17)}</button>`).join('')}
      </section>
      ${run.endTime?'':`<section class="panel more">${examStrip(learner.db.sets,run.q,learner.records)}
        <button class="topicline vocab" data-do="vocabStart">${I('abc',21)}詞彙練習<small>${vocabMeter()}</small>${I('next',16)}</button>
        <button class="topicline" id="pendingLink" data-do="pending" ${count?'':'hidden'}>${I('redo')}待核對<small>${count} 組</small>${I('next',16)}</button>
      </section>`}
      <button class="quiet local" data-do="settings">${I('cloud',17)}<span id="offline">${learner.offline?'離線可用':'本機批改'}</span> · 作答保存在此裝置</button>
    </aside></div>`;
  status();renderResults();draftStatus();
}
function draftStatus(writing=false){
  if(!$('draftState'))return;
  const filled=run.draft.a.some(a=>a.trim());
  $('draftState').textContent=learner.storageWarned?'無法儲存，請匯出備份':run.temporaryDraft?'草稿暫存於本頁':filled?(writing?'儲存中…':'已儲存至本機'):'每句 4 分，可單句送出';
}
function resumeBar(){
  const el=$('resume');
  if(!el)return;
  if(!run.report&&!run.endTime&&run.draft.help&&!run.draft.submitted){
    el.innerHTML=`<div class="between resume"><small>已看解答，本次不計入均分</small><button class="link" data-do="retry">重新練習</button></div>`;
    return;
  }
  const entry=learner.records[run.q.id]?.last;
  el.innerHTML=run.endTime||run.report||!entry||(!pending(learner.records[run.q.id])&&!sameAnswers(run.draft.a,entry))?'':`<div class="between resume">
    <button class="link" data-do="inspect" data-id="${run.q.id}">${I('redo',16)}${entry.score==null?'繼續核對上次作答':'查看上次批改'} ${I('next',15)}</button>
    <button class="link" data-do="retry">重新練習</button></div>`;
}
function metadata(q){
  return '<span>'+topics[q.topic]+'　·　'+(q.year?q.label:q.level)+'　·　'+q.items[0].lesson.title+'</span>';
}
function timeString(){
  const remain=Math.max(0,Math.ceil((run.endTime-Date.now())/1000));
  return String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');
}
function tick(){
  clearTimeout(run.timer);
  if(!run.endTime||document.hidden)return;
  if(Date.now()>=run.endTime){
    stopTimer();if(view.screen==='practice')practice();
    toast('時間到，已保留答案。你可以繼續寫或送出批改。');return;
  }
  if($('clock'))$('clock').textContent=timeString();
  run.timer=setTimeout(tick,Math.min(1000,run.endTime-Date.now()));
}
function stopTimer(){clearTimeout(run.timer);if(run.endTime)save('clock',null);run.endTime=0}
function timeMenu(){
  if(run.endTime){stopTimer();practice();return}
  openDialog('計時練習',`<p>選擇這一組的作答時間。計時期間隱藏提示與解答，時間到會保留草稿，不自動交卷。重新整理後會接續倒數，換題會停止計時。</p>
    <div class="row">${[4,6,8].map(n=>`<button data-do="start" data-i="${n}" class="btn ${n===6?'primary':'outline'}">${n} 分鐘</button>`).join('')}</div>`);
}
function micro(l){
  const n=run.quizPage[l.id]||0,x=l.quizzes[n];
  const answered=run.quickAnswers[l.id+n], ready=answered==='good';
  const order=(run.q.no+l.id.length+n)%2?['good','bad']:['bad','good'];
  return `<section class="quiz"><div class="between"><h3>考點快練　${n+1} / 2</h3>
    <button class="link" data-do="swapQuiz" data-tag="${l.id}">換一題 ${I('next',15)}</button></div>
    <p class="en" lang="en">${esc(x.before)}<strong>${ready?esc(x.good):'____'}</strong>${esc(x.after)}</p>
    <div class="row">${order.map(k=>`<button class="pick" data-do="quiz" data-tag="${l.id}" data-v="${k}" aria-pressed="${answered===k}" ${ready?'disabled':''}>${esc(x[k])}</button>`).join('')}</div>
    <div role="status">${answered?`<p class="${ready?'good':'bad'}">${ready?'答對了。':'再想想。'}${l.rule}</p>`:''}</div></section>`;
}
function refreshQuiz(tag) {
  const l=learner.db.lessons.get(tag);
  if(dialog.open&&$('lessonQuiz'))$('lessonQuiz').innerHTML=micro(l);
  if($('micro')&&run.report&&run.report.tags[0]===tag)$('micro').innerHTML=micro(l);
}
function nextPractice(lesson){
  const key=lesson.id;
  const candidates=learner.db.sets.filter(x=>x!==run.q&&x.items.some(item=>item.lesson.id===key));
  const next=candidates.find(x=>!learner.records[x.id]?.done)||candidates[0];
  if(!next)return '';
  return `<div class="follow"><small>同考點再練 · ${lesson.title}</small><button class="link" data-do="jump" data-id="${next.id}">#${pad(next.no)} ${next.title} ${I('arrow',16)}</button></div>`;
}

function repairPanel(){
 const tasks=tasksFor(run.q,run.report);
 if(!tasks.length)return '';
 const done=tasks.filter(t=>learner.repairProgress[t.key]?.stage===4).length;
 return '<section class="assist"><h3>錯誤補強 · '+done+' / '+tasks.length+' 已完成</h3><p>先修正錯處，再做語境選擇、同考點新句翻譯，最後重譯原句。所有階段通過才記錄完成，不改原考卷分數。</p>'+tasks.map(t=>'<div class="between"><small>'+esc((learner.db.lessons.get(t.tag)?.title||t.code)+' · '+(t.orig||t.desc))+'</small><button class="link" data-do="repairStart" data-i="'+t.i+'" data-key="'+esc(t.issueId)+'">'+(learner.repairProgress[t.key]?.stage===4?'已完成／重練':'繼續 '+(learner.repairProgress[t.key]?.stage||0)+'/4')+'</button></div>').join('')+'</section>';
}
function savedRepairTasks(){
 const list=[];
 for(const [id,rec] of Object.entries(learner.records)){
   const question=learner.db.byId.get(id),entry=rec.wrong;
   if(!rec.review||!question||!entry?.a)continue;
   for(const task of reviewEntry(question,entry).tasks)list.push({question,task,when:entry.when||0});
 }
 return list.sort((a,b)=>(learner.repairProgress[a.task.key]?.stage===4)-(learner.repairProgress[b.task.key]?.stage===4)||b.when-a.when);
}
function repairOverview(){
 const entries=Object.values(learner.repairProgress),tasks=savedRepairTasks();
 if(!entries.length&&!tasks.length)return '';
 const active=tasks.filter(x=>learner.repairProgress[x.task.key]?.stage!==4);
 return '<section class="panel block"><h3>錯誤補強紀錄</h3><p>'+entries.filter(v=>v.stage===4).length+' 個已通過四階段；'+active.length+' 個待補強。</p>'+active.slice(0,12).map(({question,task})=>'<div class="between"><small>#'+pad(question.no)+' '+esc(question.title)+' · '+esc(task.orig||task.desc||task.code)+'</small><button class="link" data-do="repairSaved" data-id="'+esc(question.id)+'" data-i="'+task.i+'" data-key="'+esc(task.issueId)+'">繼續 '+(learner.repairProgress[task.key]?.stage||0)+'/4</button></div>').join('')+(active.length>12?'<small>先列最近 12 項，其他可回原題補強。</small>':'')+'</section>';
}
function openRepair(question,task){
 if(task.legacy&&learner.repairProgress[task.legacy]&&!learner.repairProgress[task.key]){
   learner.repairProgress[task.key]=learner.repairProgress[task.legacy];delete learner.repairProgress[task.legacy];
   save('repairProgress',learner.repairProgress);
 }
 const lesson=learner.db.lessons.get(task.tag)||question.items[task.i].lesson;
 panelState.repairSession={task,lesson,transfer:transferLesson(task,learner.db.lessons,lesson),item:question.items[task.i],quiz:contextQuiz(task,lesson),feedback:'',answer:'',selected:null};
 renderRepair();
}
function repairStart({i,key}){
 if(!run.report)return;
 const tasks=tasksFor(run.q,run.report);
 const task=tasks.find(t=>t.i===Number(i)&&t.issueId===key);
 if(task)openRepair(run.q,task);
}
function repairSaved({id,i,key}){
 const question=learner.db.byId.get(id),entry=learner.records[id]?.wrong;
 if(!question||!entry)return;
 const result=grade(question,entry.a,entry.choices||{});
 const task=tasksFor(question,result).find(t=>t.i===Number(i)&&t.issueId===key);
 if(task)openRepair(question,task);
}
function repairState(){return learner.repairProgress[panelState.repairSession.task.key]||{stage:0,tries:0}}

function vocabExplanation(quiz){
 if(!quiz.details)return '';
 const alt=quiz.paraphrase?html`<p class="en" lang="en">${quiz.prompt.replace('_____',quiz.options[quiz.correct])}</p>
   <details class="free"><summary>自由譯法 · 換句話說</summary><p class="en" lang="en">${quiz.paraphrase}</p></details>`:'';
 const ref=quiz.reference?.split('-');
 const source=ref?html`<details><summary>歷屆解題方法 · ${ref[0]} 學測第 ${ref[1]} 題</summary>
   <p>${quiz.link}</p><a class="link" href="${examInfo(ref[0]).paper}" rel="noreferrer" target="_blank">大考中心原卷 · 第 1 頁 ↗</a></details>`:'';
 const options=quiz.details.map((o,i)=>html`<details ${i===quiz.correct?'open':''}>
   <summary>${String.fromCharCode(65+i)}. ${o.word} ${o.pos||''} ${o.meaning||''} ${o.level?'L'+o.level:''} ${o.headword&&o.headword!==o.word?'（原形 '+o.headword+'）':''} · ${o.type}</summary>
   <p>${o.why}</p><p class="en" lang="en">${o.example}</p><p>${o.translation}</p></details>`).join('');
 return html`<section class="assist"><h3>線索與選項解析</h3><p>${quiz.zh}</p>${raw(alt)}<p>${quiz.clue}</p>
   ${raw(options)}<p>核心搭配　${quiz.collocations.join('／')}</p><p>近義辨析　${quiz.contrast}</p>
   ${raw(source)}<small>自擬題，非歷屆。詞級依原題庫與學測英文詞典的原形詞條。</small></section>`;
}
function vocabStart(){
 if(run.endTime)return;
 panelState.vocabSession??=cleanVocabSession({});
 renderVocab();
}
function vocabMeter(){
 return Object.keys(panelState.vocabSession?.answers||{}).length+' / '+allCards.length+' 題';
}
function renderVocab(){
 const s=panelState.vocabSession;if(!s)return;
 const cards=roundFor(s),summary=summarizeVocab(s.answers,cards);
 const meter=main.querySelector('.vocab small');
 if(meter)meter.textContent=vocabMeter();
 let body='<p class="muted">自擬題，非歷屆 · 不計入中譯英成績</p>'+
  '<label>選擇回合 <select id="vocabSet">'+rounds.map((r,i)=>'<option value="'+i+'" '+(i===s.round?'selected':'')+'>第 '+(i+1)+' 回 · '+summarizeVocab(s.answers,r).answered+' / '+r.length+'</option>').join('')+'</select></label>';
 if(s.index>=cards.length){
   body+='<div class="score"><b>'+summary.score+'</b> / '+cards.length+'</div><p>'+esc(summary.weaknesses.length?'優先補強：'+summary.weaknesses.map(x=>x[0]+' × '+x[1]).join('、'):'本回全部答對。')+'</p>';
   body+=cards.filter(q=>s.answers[q.id]!==q.correct).map(q=>'<button class="link" data-do="vocabReview" data-id="'+esc(q.id)+'">複習 '+esc(q.options[q.correct][0])+'</button>').join('')+'<div class="row"><button class="btn primary" data-do="vocabReset">重練本回</button><button class="btn outline" data-do="close">完成</button></div>';
 }else{
   const q=vocabQuiz(cards[s.index]),pick=s.answers[q.id],done=Number.isInteger(pick);
   body+='<h3>第 '+(s.index+1)+' / '+cards.length+' 題</h3><p class="en" lang="en">'+esc(q.prompt)+'</p><div class="row">'+q.options.map((o,j)=>'<button class="pick" data-do="vocabPick" data-i="'+j+'" aria-pressed="'+(pick===j)+'" '+(done?'disabled':'')+'>'+esc(String.fromCharCode(65+j)+'. '+o)+'</button>').join('')+'</div>';
   if(!done)body+='<details><summary>需要一點提示？</summary>找出空格所在子句的主詞和動詞，再看空格前後有哪些搭配或轉折線索。</details>';
   if(done)body+='<p class="'+(pick===q.correct?'good':'bad')+'">'+(pick===q.correct?'答對':'答錯')+' · 正解 '+esc(q.options[q.correct])+'</p>'+vocabExplanation(q)+'<button class="btn primary" data-do="vocabNext">'+(summary.answered===cards.length?'查看本回診斷':'下一題')+'</button>';
 }
 openDialog('詞彙練習 · 共 '+rounds.length+' 回',body);
}
function vocabPick({i}){
 const s=panelState.vocabSession,q=s&&roundFor(s)[s.index],n=Number(i);
 if(!q||Number.isInteger(s.answers[q.id])||!Number.isInteger(n)||n<0||n>=q.options.length)return;
 s.answers[q.id]=n;save('vocabSession',s);renderVocab();
}
function vocabNext(){
 panelState.vocabSession=cleanVocabSession(panelState.vocabSession);
 save('vocabSession',panelState.vocabSession);renderVocab();
}
function vocabReset(){
 for(const q of roundFor(panelState.vocabSession))delete panelState.vocabSession.answers[q.id];
 vocabNext();
}
function vocabReview({id}){
 const q=allCards.find(q=>q.id===id);
 if(q)openDialog('詞彙錯題解析',vocabExplanation(vocabQuiz(q))+'<button class="btn primary" data-do="vocabStart">返回診斷</button>');
}

function renderRepair(){
 if(!panelState.repairSession)return;
 const {task,lesson,quiz,feedback,answer,selected}=panelState.repairSession,s=repairState(),d=diagnosis({teacherCode:task.code,why:task.why},lesson);
 const stageNames=['錯處修正','語境辨析','新句遷移','原句重測'];
 let body='<p class="muted">中譯英名師 × 英文名師 · 仿擬補強，不計入原題均分</p><progress max="4" value="'+s.stage+'"></progress><p>'+s.stage+' / 4 階段完成 · 作答 '+s.tries+' 次</p>';
 if(s.stage===4){body+='<div class="assist"><h3>已完成學習閉環</h3><p>你已通過錯處修正、語境辨析、新句遷移和原句重測。原考卷成績不會被覆寫。</p></div><button class="btn primary" data-do="close">完成</button><button class="link" data-do="repairReset">重新練習</button>';openDialog('錯誤補強',body);return}
 body+='<h3>第 '+(s.stage+1)+' 階段 · '+stageNames[s.stage]+'</h3>';
 if(s.stage===0){
   body+='<div class="assist"><b>'+esc(d.title)+'</b><p>'+esc(d.rule)+'</p><p>'+esc(d.reason)+'</p></div>';
   if(task.semantic)body+='<p>'+esc(task.zh)+'</p><p>重新翻譯整句，尤其注意：'+esc(task.desc||'中文語意完整性')+'</p>';
   else body+='<p>原句：'+esc(task.sentence.slice(0,task.pos))+'<strong class="diffChip">['+esc(task.orig||'缺漏')+']</strong>'+esc(task.sentence.slice(task.pos+task.orig.length))+'</p><p>請只填入括號內的正確替換文字。若應刪除，留空提交。</p>';
 }else if(s.stage===1){
   body+='<p class="muted">'+esc(quiz.source)+'</p><p class="en" lang="en">'+esc(quiz.prompt)+'</p>'+(quiz.details?'':'<p>'+esc(quiz.zh)+'</p>')+'<div class="row">'+quiz.options.map((o,j)=>'<button class="pick" data-do="repairQuiz" data-i="'+j+'" aria-pressed="'+(selected===j)+'">'+esc(o)+'</button>').join('')+'</div>';
 }else{
   const target=s.stage===2?panelState.repairSession.transfer.drill:panelState.repairSession.item;
   body+='<p>'+esc(target.zh)+'</p><p class="muted">'+(s.stage===2?'用同一考點翻譯新的句子。':'不看參考答案，重新翻譯原句。')+'</p>';
 }
 if(s.stage!==1)body+='<textarea id="repairAnswer" rows="3" lang="en" maxlength="700" aria-label="補強作答" autocorrect="off" spellcheck="false">'+esc(answer||'')+'</textarea><button class="btn primary" data-do="repairSubmit">送出檢查</button>';
 if(feedback)body+='<div class="assist" role="status"><p>'+esc(feedback)+'</p></div>';
 if(panelState.repairSession.vocabExplained&&s.stage>=2)body+=vocabExplanation(quiz);
 if(s.stage!==1)body+='<details><summary>卡住了？看考點提示</summary><p>'+esc(s.stage===2?panelState.repairSession.transfer.rule:lesson.rule)+'</p></details>';
 openDialog('錯誤補強',body);
}
function finishRepair(success,message){
 const key=panelState.repairSession.task.key;
 learner.repairProgress=updateProgress(learner.repairProgress,key,success);save('repairProgress',learner.repairProgress);
 panelState.repairSession.feedback=message;panelState.repairSession.selected=null;
 if(success)panelState.repairSession.answer='';
 renderRepair();if(run.report&&view.screen==='practice')renderResults();else if(view.screen==='review')review();
}
function repairSubmit(){
 if(!panelState.repairSession||repairState().stage===1||repairState().stage===4)return;
 const s=repairState().stage,t=panelState.repairSession.task,input=$('repairAnswer').value;
 panelState.repairSession.answer=input;
 if(s===0&&!t.semantic){
   const ok=correctionMatches(t,input);
   if(!ok&&input.trim().split(/\s+/).length>1&&grade({items:[panelState.repairSession.item]},[input]).score===4){
     panelState.repairSession.feedback='已辨識到完整正確句子，本關只需填入高亮破洞的修正字詞即可過關。';
     renderRepair();$('repairAnswer').select();return;
   }
   finishRepair(ok,ok?'修正正確。下一步用不同語境確認觀念。':'尚未符合指定修正。請看規則及原句；這是局部修正練習，不代表其他自由譯法錯誤。');return;
 }
 const item=s===2?panelState.repairSession.transfer.drill:panelState.repairSession.item;
 if(!input.trim()){panelState.repairSession.feedback='請先輸入英文譯文。';renderRepair();return}
 const result=assess({items:[item]},[input],{},'resumeRepair');
 if(!result)return;
 const p=result.parts[0],ok=p.score===4&&!p.missing;
 const errors=p.marks.filter(m=>m.cost).map(m=>m.orig+' → '+m.fix+'：'+m.why);
 const clues=p.checks.map(c=>c.desc+'：'+c.detail);
 const message=ok?'此句 4/4，進入下一階段。':(p.missing?'暫估 ':'得分 ')+p.estimate+'/4。'+
   [p.automaticZero?'請用英文作答。':p.estimateNote,...errors,...clues].filter(Boolean).join('；')+' 請再試一次。';
 finishRepair(ok,message);
}
function repairQuiz({i}){
 if(!panelState.repairSession||repairState().stage!==1)return;
 const quiz=panelState.repairSession.quiz,j=Number(i);if(!Number.isInteger(j)||!quiz.options[j])return;
 const ok=j===quiz.correct;
 const reason=quiz.why[j];if(ok&&quiz.details)panelState.repairSession.vocabExplained=true;
 finishRepair(ok,(ok?'答對。':'再試一次。')+reason+(ok?' 選項辨析：'+quiz.options.map((o,k)=>o+'：'+quiz.why[k]).join('；'):''));
}
function repairReset(){
 if(!panelState.repairSession)return;
 delete learner.repairProgress[panelState.repairSession.task.key];save('repairProgress',learner.repairProgress);panelState.repairSession.answer='';panelState.repairSession.feedback='';panelState.repairSession.vocabExplained=false;renderRepair();if(run.report&&view.screen==='practice')renderResults();else if(view.screen==='review')review();
}

function coachPanel() {
  const lesson=learner.db.lessons.get(run.report.tags[0]);
  const counts=new Map(run.report.errors);
  const tags=[...new Set([lesson.id,...run.report.tags])].slice(0,2);
  return `<div class="between"><h2>${I('sparkle')} 本機教練</h2><small id="aiNote">依本次作答</small></div>
   ${repairPanel()}
   <button class="btn outline wide" data-do="vocabStart">英文名師 · 詞彙練習</button>
   ${counts.size?`<p>${[...counts].map(([t,n])=>learner.db.lessons.get(t).title+' × '+n).join('　')}</p>`:''}
   <div class="assist"><b>${counts.size?'先練 · ':''}${lesson.title}</b><p>${lesson.rule}</p></div>
   ${personalTip(learner.attempts,run.report,lesson)}
   <div class="row sources"><small>複習重點</small>${tags.map(t=>`<button class="link" data-do="lesson" data-tag="${t}">${learner.db.lessons.get(t).title}</button>`).join('')}</div>
   <div class="drillOffer"><small>單句練習 · 仿擬題</small><p>${esc(lesson.drill.zh)}</p>
     <button class="btn primary" data-do="drill" data-tag="${lesson.id}">${I('pen',16)}試著翻這一句</button></div>
   <details><summary>再做兩題選擇練習</summary><div id="micro">${micro(lesson)}</div></details>${nextPractice(lesson)}`;
}
function scoreSummary(r){
  return `<div class="scoreSummary${r.missing?' pending':''}">
    <div class="score" role="status"><b>${r.estimate}</b> / ${r.max} 分
      <small>${r.help?'已看解答 · ':''}${r.missing?'離線暫估 · '+r.missing+' 處待核對':'離線估分'}</small></div>
    ${r.full?`<div class="split">${r.parts.map((p,i)=>`<div>第 ${i+1} 句 <b>${p.missing?'暫估 ':''}${p.estimate} / 4</b>
      <progress aria-label="第 ${i+1} 句${p.missing?'暫估':'得分'}" value="${p.estimate}" max="4"></progress></div>`).join('')}</div>`:''}
    </div>`;
}
function renderResults() {
  const out=$('results');if(!out)return;
  let result='';
  resumeBar();
  if(run.report){
    const r=run.report, review=record().review;
    result=`<section class="panel block" id="grade" tabindex="-1">
      <div class="between"><h2>${r.full?'雙句批改':'單句練習'}</h2>
      <button data-do="wrong" class="mini" aria-pressed="${!!review}">${I(review?'check':'plus',15)}${review?'已加入錯題':'加入錯題'}</button></div>
      ${scoreSummary(r)}
      ${repeatAlerts(learner.records,learner.db)}
      ${r.estimate<=r.max/2?`<div class="callout">先做一件事　找出中文裡「誰做什麼」，用英文寫出主詞和動詞，再補細節。</div>`:''}
      <p class="muted">${r.missing?'已依原意與句構暫估。遇到不同譯法，請對照下方說明，核對完成後才計入均分。':'本站提供離線估分。一般錯誤扣 0.5 分，同字同錯只扣一次。'}${r.full?'':'單句不計入完成組數。'}</p>
      <div class="row resultLinks">
        ${r.missing?`<button class="link" data-do="outstanding">前往待核對處 ${I('next',15)}</button>`:''}
        <button class="link" data-do="reveal">${I('book',16)}參考與自由譯法</button>
        <button class="link" data-do="coach">${I('target',16)}考點快練</button>
      </div>
      ${r.parts.map((p,i)=>analysis(p,i,run.q.items[i])+aiPanel(p,i,run.endTime)).join('')}
      ${Object.keys(r.codeCounts||{}).length?`<p class="muted">本次失分　${Object.entries(r.codeCounts).map(([k,n])=>esc(categories[k]?.[0]||k)+' × '+n).join('、')}</p>`:''}
      <div class="row"><button class="btn outline" data-do="retry">${I('redo')}重新練習</button><button class="btn primary" data-do="next">下一組 ${I('arrow')}</button></div>
    </section><section id="coachResult" class="panel block">${coachPanel()}</section>`;
  }
  out.innerHTML=result+(run.showRefs?references(run.q):'');
  if(run.report&&!run.showRefs)out.insertAdjacentHTML('beforeend','<button data-do="refs" class="btn outline wide">'+I('book')+'看解答與自由譯法</button>');
  const button=main.querySelector('.actions [data-do="refs"]');
  if(button)button.setAttribute('aria-expanded',run.showRefs);
}
function saveResult(recheck=false,item=run.q,r=run.report,a=run.draft.a,decisions=run.choices){
  const rec=learner.records[item.id]??={};
  r.when??=Date.now();
  if(rec.last?.when>r.when&&(!r.full||rec.done)){
    toast('另一分頁已有較新的作答，保留最新紀錄。');return;
  }
  const entry={a:a.slice(),choices:{...decisions},when:r.when,score:r.score,estimate:r.estimate,tags:r.tags.slice(0,8),errors:r.errors,help:r.help};
  reviewEntry(item,entry,r);
  if(r.full || !rec.done)rec.last=entry;
  if(r.full){
    learner.attempts=timeline(learner.attempts,learner.records,learner.db);save('attempts',learner.attempts);
  }
  if(r.full) rec.done=true;
  const error=r.parts.some(p=>p.zero||p.marks.some(m=>m.cost)||p.checks.some(c=>c.cost));
  if(error){
    let changed=false;
    for(const task of tasksFor(item,r)){
      const old=learner.repairProgress[task.key];
      if(old?.stage===4&&r.when>old.when){delete learner.repairProgress[task.key];changed=true}
    }
    if(changed)save('repairProgress',learner.repairProgress);
    if(!rec.review)r.autoAdded=true;
    entry.autoAdded=!!r.autoAdded;rec.review=true;rec.wrong=entry;
  }else if(recheck && r.autoAdded){
    rec.review=false;delete rec.wrong;r.autoAdded=false;
  }
  persist();
}
function submit(){
  if(!run.draft.a.some(a=>a.trim())){toast('先寫下你的英文翻譯。');$('ans0').focus();return}
  if(run.endTime){stopTimer();practice()}
  document.activeElement.blur();flush();
  const last=record().last;
  const existing=run.report||(run.draft.submitted===last?.when&&sameAnswers(run.draft.a,last)?last:null);
  const help=existing?.help??run.draft.help,when=existing?.when;
  if(!run.report&&existing)run.choices={...existing.choices};
  const result=assess(run.q,run.draft.a,run.choices);
  if(!result)return;
  run.report=Object.assign(result,{help,when,autoAdded:existing?.autoAdded});
  if(learner.learn)prioritize(run.report,run.q,fit(learner.samples));
  if(run.report.full){run.showRefs=true;run.draft.help=true}
  preflight(0);preflight(1);saveResult();run.draft.submitted=run.report.when;flush();renderResults();
  $('grade').focus({preventScroll:true});$('grade').scrollIntoView({block:'start'});
}
function decide(item,a,current,previous,{key,v}){
  const decisions={...current};
  if(v)decisions[key]=v;else delete decisions[key];
  const result=assess(item,a,decisions);
  if(!result)return;
  const i=Number(key[0]),part=previous.parts[i];
  const check=part.checks.find(c=>c.id===key);
  if(learner.learn&&check&&!previous.help){
    learner.samples=feedback(learner.samples,item,i,part,check,v);deferSave('samples',learner.samples);
  }
  const {help,autoAdded,when}=previous;
  for(const [j,p] of result.parts.entries()){
    const order=previous.parts[j].checks.map(c=>c.id);
    p.checks.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
  }
  return {decisions,result:Object.assign(result,{help,autoAdded,when})};
}
function regrade(el) {
  const top=el.getBoundingClientRect().top,key=el.dataset.key;
  const updated=decide(run.q,run.draft.a,run.choices,run.report,el.dataset);
  if(!updated)return;
  run.choices=updated.decisions;run.report=updated.result;
  saveResult(true);renderResults();
  const replace=main.querySelector(`[data-key="${key}"][aria-pressed=true]`)||main.querySelector(`[data-key="${key}"]`);
  if(replace){
    window.scrollBy(0,replace.getBoundingClientRect().top-top);
    replace.focus({preventScroll:true});
  }
  if(!run.report.missing)toast('本次估分 '+run.report.score+' / '+run.report.max);
}
// Reopen the latest submission without replacing a newer draft or counting another attempt.
function inspect({id}){
  const item=learner.db.byId.get(id),entry=learner.records[id]?.last;
  if(!item||!entry)return;
  const result=assess(item,entry.a,entry.choices);
  if(!result)return;
  panelState.checkSession={item,entry,result};
  inspection();
}
function inspection(){
  const {item,entry,result:r}=panelState.checkSession;
  openDialog(item.title,`<small>${date(entry.when)} · ${entry.help?'曾查看解答':'未先查看解答'} · 保存原作答日期</small>
    ${scoreSummary(r)}
    ${r.missing?`<p>同義改寫可以保留。每次選擇會更新這筆紀錄，草稿不受影響。</p>`:''}
    ${r.parts.map((part,i)=>analysis(part,i,item.items[i],false,true)).join('')}
    <details><summary>對照參考答案</summary>${item.items.map((x,i)=>r.parts[i].text?`<h3>第 ${i+1} 句</h3>${versions(x)}${points(x)}`:'').join('')}</details>
    ${entry.score!==r.score?`<div class="callout">新版規則的估分與原紀錄不同，確認後才會更新。<button class="link" data-do="applyGrade">套用這次估分 ${I('check',16)}</button></div>`:''}
    <div class="between"><button class="btn outline" data-do="again" data-id="${item.id}">重新練習</button>
    <button class="btn primary" data-do="close">完成</button></div>`);
}
function inspectDecide(data,button){
  const {item,entry,result}=panelState.checkSession;
  if(learner.records[item.id]?.last!==entry)return;
  const top=button?.getBoundingClientRect().top;
  const prior={...result,help:entry.help,when:entry.when,autoAdded:entry.autoAdded};
  const updated=button?decide(item,entry.a,entry.choices,prior,data):{decisions:entry.choices,result:prior};
  if(!updated)return;
  saveResult(true,item,updated.result,entry.a,updated.decisions);
  panelState.checkSession={item,result:updated.result,entry:learner.records[item.id].last};
  if(run.q===item&&run.report?.when===entry.when){
    run.report=updated.result;run.choices=updated.decisions;
  }
  if(view.screen==='review')review();
  if(view.screen==='practice')renderResults();
  inspection();
  if(!button)return;
  const replacement=dialog.querySelector(`[data-key="${data.key}"][data-v="${data.v?'':entry.choices[data.key]}"]`)
    ||dialog.querySelector(`[data-key="${data.key}"]`);
  if(replacement){
    dialog.scrollTop+=replacement.getBoundingClientRect().top-top;
    replacement.focus({preventScroll:true});
  }
}
const PAGE=12;
function selectHtml(id,title,opts,value) {
  return `<select id="${id}" aria-label="${title}"><option value="">${title}</option>${Object.entries(opts).map(([k,v])=>`<option value="${k}" ${value===k?'selected':''}>${v}</option>`).join('')}</select>`;
}
function searchBox(query,placeholder) {
  return `<label class="search">${I('search')}<input type="search" aria-label="搜尋" id="search" maxlength="80" value="${esc(query)}" placeholder="${placeholder}"></label>`;
}
// Restore the bank only on reload of that view. A direct exam link must
// never inherit a prior filter, and unrelated pages need no scroll writes.
function rememberBank(){
  if(view.screen==='bank'&&location.hash==='#bank')deferSave('prefs',{...view.filters,page:view.page,y:window.scrollY});
}
function restoreBank(){
  if(location.hash!=='#bank')return;
  const saved=read('prefs',null);
  if(!saved)return;
  if(typeof saved.query==='string')view.filters.query=saved.query.slice(0,80);
  const fields={state:['done','new','review','saved'],kind:['featured','mock','source','exam'],topic:Object.keys(topics),level:levels};
  for(const [key,allowed] of Object.entries(fields))if(allowed.includes(saved[key]))view.filters[key]=saved[key];
  if(Number.isInteger(saved.page)&&saved.page>=0)view.page=saved.page;
  return saved.y;
}
function bank(){
  main.innerHTML=`<div class="between heading"><h1>練習題庫</h1><div class="row"><button class="quiet" data-do="reset">清除篩選</button><button class="btn outline" data-do="print">${I('print',17)}列印題本</button></div></div>
    <div class="row categories">${tabs({'':'全部','featured':'本期新題','exam':'歷屆原題','mock':'仿擬題','source':'原檔示例'},view.filters.kind||'','category')}</div>
    <div class="filter">${searchBox(view.filters.query,'搜尋年度、#題號、單字或考點')}
    ${selectHtml('topic','全部主題',topics,view.filters.topic)}
    ${view.filters.kind==='exam'?'<select id="level" disabled aria-label="歷屆原題"><option>歷屆原題</option></select>':selectHtml('level','全部難度',Object.fromEntries(levels.map(l=>[l,l])),view.filters.level)}
    ${selectHtml('state','全部狀態',{new:'未完成',done:'已完成',saved:'收藏',review:'錯題'},view.filters.state)}</div>
    <div id="list"></div>`;list();
}
function tabs(items,active,action){
  return `<div class="row tabs">${Object.entries(items).map(([k,v])=>`<button class="pick" data-do="${action}" data-v="${k}" aria-pressed="${active===k}">${v}</button>`).join('')}</div>`;
}
function priorities(){
  const counts=new Map();
  for(const r of Object.values(learner.records)){
    for(const [tag,n] of r.last?.errors||[])counts.set(tag,(counts.get(tag)||0)+n);
  }
  const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,2);
  return top.length?`<section class="panel priorities"><div><b>優先複習</b><small>依每組最近一次的錯誤統計</small></div>
    <div class="row">${top.map(([tag,n])=>`<button class="pick" data-do="lesson" data-tag="${tag}">${learner.db.lessons.get(tag).title} × ${n} ${I('arrow',15)}</button>`).join('')}</div></section>`:'';
}
function review(){
  const s=stats(learner.records),n=Object.values(learner.records).filter(pending).length;
  main.innerHTML=`<div class="between heading"><h1>複習紀錄</h1><button data-do="help" class="quiet">估分說明 ${I('help',17)}</button></div>
  <div class="panel counters">${[[s.today,'今天完成'],[s.done,'累計完成'],[s.average,'每題最近均分 / 8'],[s.review,'待複習']].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
  <a class="link statsLink" href="#profile">${I('chart',16)}檢視個人錯誤與主題表現 ${I('next',15)}</a>
  ${repeatAlerts(learner.records,learner.db)}
  ${tabs({review:'錯題本',pending:'待核對'+(n?' '+n:''),saved:'收藏',last:'作答紀錄'},view.reviewTab,'reviewTab')}<div id="list"></div>
  ${view.reviewTab==='review'?priorities()+repairOverview():''}
  ${run.endTime?'':'<button class="btn outline wide" data-do="vocabStart">英文名師 · 詞彙練習與錯因診斷</button>'}`;
  list();
}
function pool(){
  if(view.screen==='bank')return filterSets(learner.db.sets,view.filters.query,view.filters.topic,view.filters.level,view.filters.state,learner.records,view.filters.kind);
  return learner.db.sets.filter(x=>view.reviewTab==='pending'?pending(learner.records[x.id]):learner.records[x.id]?.[view.reviewTab]).sort((a,b)=>(learner.records[b.id]?.last?.when||0)-(learner.records[a.id]?.last?.when||0));
}
function paginate(n) {
  return n<=PAGE?'':`<div class="row paging"><button class="btn outline" data-do="page" data-i="-1" ${view.page===0?'disabled':''}>上一頁</button><span>${view.page+1} / ${Math.ceil(n/PAGE)}</span><button class="btn outline" data-do="page" data-i="1" ${(view.page+1)*PAGE>=n?'disabled':''}>下一頁</button></div>`;
}
function list(){
  const items=pool(),reviewing=view.screen==='review';
  if(view.page*PAGE>=items.length)view.page=0;
  rememberBank();
  const rows=items.slice(view.page*PAGE,view.page*PAGE+PAGE).map(x=>{
    const r=learner.records[x.id]||{},entry=view.reviewTab==='review'?r.wrong??r.last:r.last;
    return `<section class="listrow">
      <button data-do="${reviewing&&view.reviewTab==='pending'?'inspect':'select'}" data-id="${x.id}" class="opener">
      <span class="qid">#${pad(x.no)}</span><span class="listname"><b>${x.title}</b><small>${metadata(x)} ${x.source?' · 原檔':''}</small>
      ${!reviewing&&view.previewBank?`<span class="bankPreview">${x.items.map((a,i)=>`<span>${i+1}. ${esc(a.zh)}</span>`).join('')}</span>`:''}</span>
      ${reviewing&&entry?`<small>${date(entry.when)}<br>${entry.score==null&&entry.estimate==null?'待確認':(entry.score==null?'暫估 ':'')+(entry.score??entry.estimate)+' / '+(entry.a.every(a=>a.trim())?8:4)}</small>`:r.done?`<span class="good">${I('checkring',18)}</span>`:''}</button>
      ${reviewing&&entry?`<button data-do="${view.reviewTab==='review'?'past':'inspect'}" data-id="${x.id}" class="mini">${view.reviewTab!=='review'&&entry.score==null?'核對':'回顧'}</button>`:''}
      <button data-do="${reviewing&&view.reviewTab==='review'?'master':'star'}" data-id="${x.id}" class="round" title="${reviewing&&view.reviewTab==='review'?'已掌握':'切換收藏'}" aria-label="${reviewing&&view.reviewTab==='review'?'從錯題本移除':'切換收藏'}" aria-pressed="${reviewing&&view.reviewTab==='review'?false:!!r.saved}">${I(reviewing&&view.reviewTab==='review'?'check':'bookmark')}</button></section>`;
  }).join('');
  $('list').innerHTML=`<div class="between listhead"><span class="row"><span role="status">共 ${items.length} 組</span>
      ${!reviewing&&rows?`<button class="link" data-do="previewBank" aria-pressed="${view.previewBank}">${I('book',16)}${view.previewBank?'收起題目':'預覽題目'}</button>`:''}</span>
    ${rows?`<button class="link" data-do="${reviewing&&view.reviewTab==='pending'?'inspect':'select'}" data-id="${items[view.page*PAGE].id}">${reviewing?(view.reviewTab==='pending'?'繼續核對':'開始複習'):'從這裡開始'} ${I('arrow')}</button>`:''}</div>
    <div class="panel">${rows||`<div class="empty">${I('book',30)}<p>${!reviewing?'找不到符合的題目，試試縮短關鍵字。':view.reviewTab==='pending'?'目前沒有待核對的作答。自由改寫未被辨識時，可來這裡繼續核對。':view.reviewTab==='review'?'還沒有待複習的題目。批改時可加入錯題本。':view.reviewTab==='saved'?'按下題目旁的書籤即可收藏。':'完成批改後，這裡會保留每組最近一次的作答。'}</p><a href="#practice" class="link">回到練習 ${I('arrow')}</a></div>`}</div>${paginate(items.length)}`;
}
function past(id){
  const data=learner.records[id], entry=view.reviewTab==='review'?data.wrong??data.last:data.last;
  const item=learner.db.byId.get(id),result=assess(item,entry.a,entry.choices);
  if(!result)return;
  openDialog(item.title,`<p>${date(entry.when)} · ${entry.help?'曾查看解答':'未查看解答'} · ${result.missing?'暫估 ':''}${result.estimate} / ${result.max}</p>${item.items.map((x,i)=>{
    const p=result.parts[i];return `<div class="compare"><b>${esc(x.zh)}</b><p class="en answer">${esc(p.text)||'未作答'}</p>
    ${p.minimal!==p.text?`<div class="version">最小修改</div><p class="en">${esc(p.minimal)}</p>`:''}
    ${p.marks.filter(e=>!e.waived).map(e=>`<p>${esc(e.code)} · ${esc(e.why)}</p>`).join('')}
    ${p.zero?'<p>整句未達意</p>':p.checks.filter(e=>e.state!=='ok').map(e=>`<p>${e.state?'已標記':'待確認'} · ${esc(e.desc)}</p>`).join('')}
    ${versions(x)}${points(x)}</div>`;
  }).join('')}<button class="btn primary" data-do="again" data-id="${id}">重新練習</button>`);
}
function notebook(){
  main.innerHTML=`<div class="between heading"><h1>學習筆記</h1><button class="btn primary" data-do="add">${I('plus')}新增筆記</button></div>
    ${searchBox(view.noteQuery,'搜尋文法、搭配詞、翻譯片語或自己的筆記')}
    ${tabs({all:'全部',lesson:'考點 '+learner.db.lessons.size,phrase:'例句 '+learner.db.sets.length*2,mine:'我的 '+learner.notes.length},view.noteTab,'noteTab')}<div id="list"></div>`;
  noteList();
}
function makeIndex(){
  const docs=[
    ...learner.notes.map((n,i)=>({...n,i,kind:'mine'})),
    ...[...learner.db.lessons.values()].map(l=>({title:l.title,text:[l.rule,l.example,l.contrast.bad,l.contrast.fix,l.drill.zh].join(' '),kind:'lesson',l})),
    ...learner.db.sets.flatMap(x=>x.items.map(item=>({title:item.zh,text:[item.basic,item.advanced,item.free,...item.more,item.alternative.to,item.note].join(' '),kind:'phrase',item,q:x})))
  ];
  const idx=createIndex(docs);
  const entry={docs,search:idx.search,ready:false};
  // Assemble short batches after the first notebook render instead of blocking a keystroke.
  function build(){
    if(view.searchNotes!==entry)return;
    if(view.screen!=='notes'){entry.resume=build;return}
    const start=performance.now();
    do {
      if(idx.build(8)){
        entry.ready=true;
        if(view.noteQuery.trim())noteList();
        return;
      }
    }while(performance.now()-start<4);
    setTimeout(build,8);
  }
  setTimeout(build,16);
  return entry;
}
function noteList() {
  view.searchNotes??=makeIndex();
  if(view.searchNotes.resume){setTimeout(view.searchNotes.resume,0);view.searchNotes.resume=null}
  const key=view.noteQuery.trim().toLowerCase();
  const entries=!key?view.searchNotes.docs:view.searchNotes.ready?view.searchNotes.search(view.noteQuery,600):
    view.searchNotes.docs.filter(n=>(n.title+' '+n.text).toLowerCase().includes(key));
  const results=entries.filter(n=>view.noteTab==='all'||view.noteTab===n.kind);
  const cards=results.slice(view.page*PAGE,view.page*PAGE+PAGE).map((n,i)=>{
    const controls=n.kind==='lesson'?`<button class="link" data-do="lesson" data-tag="${n.l.id}">考點小測 ${I('arrow')}</button>`:
      n.kind==='phrase'?`<button class="link" data-do="jump" data-id="${n.q.id}">前往第 ${pad(n.q.no)} 組 ${I('arrow')}</button>`:`<button class="link" data-do="add" data-i="${n.i}">編輯筆記</button>`;
    return `<details class="note" ${view.noteQuery.trim()&&i===0?'open':''}><summary><small>${{mine:'我的筆記',lesson:'考點',phrase:'例句'}[n.kind]}</small>${esc(n.title)}</summary>
      ${n.kind==='phrase'?versions(n.item)+points(n.item):n.kind==='lesson'?`<p>${esc(n.l.rule)}</p>${contrast(n.l)}<p class="en">${esc(n.l.example)}</p>`:`<p class="preserve">${esc(n.text)}</p>`}
      ${controls}</details>`;
  }).join('');
  $('list').innerHTML=`<div class="listhead" role="status">共 ${results.length} 筆</div><div class="panel">${cards||'<div class="empty">還沒有符合的筆記。</div>'}</div>${paginate(results.length)}`;
}
function keepSentence({i}){
  const item=run.q.items[i],p=run.report.parts[i];
  const fixes=[...p.marks,...p.checks].filter(c=>c.cost).map(c=>
    (c.orig?c.orig+' → '+(c.fix||'刪除'):c.desc||'句尾')+'　'+(c.why||c.detail));
  const text=[item.zh,'我的譯文　'+p.text,...fixes,'參考譯文　'+item.basic,item.note].join('\n\n');
  editNote(-1,{title:`#${pad(run.q.no)} ${run.q.title} · 第 ${Number(i)+1} 句`,text:text.slice(0,1600)});
}
function editNote(i,seed){
  const note=learner.notes[i]||seed;
  openDialog(i>=0?'編輯筆記':'新增筆記',`<label class="field">標題<input id="nt" maxlength="60" value="${esc(note?.title||'')}" placeholder="例如，容易混淆的動詞"></label>
  <label class="field">內容<textarea id="nx" maxlength="1600" rows="6" placeholder="記下例句或老師的提醒…">${esc(note?.text||'')}</textarea></label>
  <p class="muted">筆記只參與本機搜尋，不會更動批改規則。</p><div class="between">
  <button class="btn primary" data-do="storeNote" data-id="${note?.id||''}">儲存</button>
  ${i>=0?`<button class="quiet danger" data-do="deleteNote" data-id="${note.id}">刪除筆記</button>`:''}</div><small id="ntStatus"></small>`);
}
function finishNote(){
  save('notes',learner.notes);view.searchNotes=null;view.noteQuery='';view.noteTab='mine';view.page=0;closeDialog();if(view.screen==='notes')notebook();else toast('已存到「筆記」的「我的」');
}
function lesson(tag){
  const l=learner.db.lessons.get(tag);if(!l)return;
  openDialog(l.title,`<p>${esc(l.rule)}</p>${contrast(l)}<p class="en" lang="en">${esc(l.example)}</p>
  <button class="btn primary" data-do="drill" data-tag="${tag}">${I('pen',16)}練習單句翻譯</button>
  <div id="lessonQuiz">${micro(l)}</div>
  ${learner.db.sets.some(s=>s.items.some(x=>x.lesson.id===tag))?`<button data-do="related" data-tag="${tag}" class="link">搜尋相關題目 ${I('arrow')}</button>`:''}`);
}
function showDrill(revise=false){
  openDialog(panelState.drill.lesson.title,drillView(panelState.drill.lesson,panelState.drill.part));
  if(!panelState.drill.part){
    $('drillAnswer').value=revise?panelState.drill.text:'';
    $('drillAnswer').focus({preventScroll:true});
  }
}
function gradeDrill(choice){
  if(!choice){
    const text=$('drillAnswer').value.trim();
    if(!text){
      $('drillError').textContent='請先寫下你的英文翻譯。';$('drillAnswer').focus();return;
    }
    panelState.drill.text=text;
  }else if(choice.v)panelState.drill.choices[choice.key]=choice.v;
  else delete panelState.drill.choices[choice.key];
  const result=assess({items:[panelState.drill.lesson.drill]},[panelState.drill.text],panelState.drill.choices,'drillEdit');
  if(!result)return;
  panelState.drill.part=result.parts[0];
  showDrill();
  if(choice)dialog.querySelector('[data-key="'+choice.key+'"]')?.focus();
}
function help(){
  openDialog('使用說明',`<h3>先試著寫兩句</h3><p>每組包含兩句相關的中文。可以只批改一句，完成兩句才計入組數。鍵盤可用 Ctrl 或 ⌘ 加 Enter 送出。換題會保留草稿。點「今日目標」可調整每天的練習量。在題庫篩選後可列印空白題本。</p>
    <h3>怎麼看估分</h3><p>每句 4 分，一般錯誤扣 0.5 分，最低 0 分。同組同一拼字或文法錯誤只扣一次，句首小寫與標點不當也各只扣一次。若疑似漏掉整段會暫扣 1 分，嚴重偏離暫估最高 1.5 分。這兩項是本站的練習尺度，需要確認才會算進成績。系統比對參考與自由譯法、替換說法、常見拼法和部分文法規則，無法完整理解自由翻譯。</p>
    <p>遇到未辨識的說法，先核對語意、時態和句型。離開後可從「複習」的「待核對」繼續最近一次作答，保留原作答日期。正確改寫請選「意思相符」，誤判可選「保留原寫法」。重疊的同一處漏譯只需標一次。估分供自我練習，並非正式閱卷結果。</p>
    <h3>自由翻譯怎麼估分</h3><p>系統只在本機比對本題的譯法、詞形、同義片語、語序和意群。找不到對應內容時，暫估可能偏低。點開「對照用詞與語序」查看差異。待核對的估分不列入均分，也不會把差異直接記為錯誤。</p>
    <h3>針對錯誤再練</h3><p>本機教練會推薦一道單句翻譯，先自行作答，再看修正和雙版本。也能從學習筆記的 96 個考點開始。單句快練不寫入題組紀錄。</p><h3>進度與複習</h3><p>每組保留最近一次雙句作答與最近一次錯題。確認扣分會加入錯題本，已掌握時按勾移除。均分只採計已核對且作答前未查看解答的完整組別，各組計一次。查看提示不影響紀錄。</p>
    <h3>題目來源</h3><p>收錄 112～115 學測原題、${learner.db.sets.filter(x=>x.kind==='mock').length} 組仿擬題與 2 組原檔示例。輸入 115 找年度，輸入 #115 找題號。題目旁可開啟大考中心的評分原則，本站譯文與考點供練習使用。</p>`);
}
function settings(){
  openDialog('設定',`<div class="between setting"><label for="theme">外觀</label>${selectHtml('theme','跟隨系統',{light:'淺色',dark:'深色'},read('theme','auto'))}</div>
  <label class="between setting">加大題目與作答文字<input type="checkbox" id="large" ${read('large',false)?'checked':''}></label>
  <h3>本機教練</h3>
  <label class="between setting">打字時提醒拼字與文法<input type="checkbox" id="live" ${learner.live?'checked':''}></label>
  <small>停筆後只提醒一處，不先給解答。計時練習時關閉。</small>
  <label class="between setting">依核對紀錄調整提醒順序<input type="checkbox" id="learn" ${learner.learn?'checked':''}></label>
  <p>依固定優先規則及最近 240 筆明確核對結果安排複習順序；不使用 AI 或訓練模型，不影響分數。</p>
  <div class="between"><small id="sampleCount">已記錄 ${learner.samples.length} 筆</small><button class="link" data-do="clearSamples" ${!learner.samples.length?'disabled':''}>重設學習紀錄</button></div>
  ${aiSettings()}
  ${$('offlineBank')?'':'<a class="link" download href="./yixi-offline.html">下載單檔離線版</a>'}
  <h3>學習資料</h3><p>練習紀錄保存在本機。作答與批改皆在裝置內處理，不會上傳。備份含作答、收藏、筆記、草稿、每日目標與補強、詞彙進度。提醒排序的核對紀錄僅留在本裝置。</p>
  <div class="row"><button class="btn outline" data-do="export">${I('download')}匯出備份</button>
  <button class="btn outline" data-do="import">匯入備份</button><input type="file" id="file" accept=".json,application/json" hidden></div>
  <small id="importInfo"></small>`);
}
function backup() {
  flush();
  const drafts={};
  for(const x of learner.db.sets) {
    const d=read('draft.'+x.id,null);
    if(d?.a?.some?.(a=>a))drafts[x.id]=d;
  }
  const blob=new Blob([JSON.stringify({app:'yixi/1',records:cleanRecords(learner.records,learner.db),notes:learner.notes,drafts,attempts:learner.attempts,repairProgress:learner.repairProgress,goal:learner.goal,vocabSession:panelState.vocabSession})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='yixi-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function importFile(file){
  if(!file)return;
  const owner=profile().id;
  try {
    if(file.size>4e6)throw Error();
    const data=JSON.parse(await file.text());
    if(profile().id!==owner)return;
    if(data?.app!=='yixi/1'||!data.records||!Array.isArray(data.notes))throw Error();
    panelState.incoming={records:cleanRecords(data.records,learner.db),notes:cleanNotes(data.notes),drafts:data.drafts,attempts:timeline(data.attempts,{},learner.db),repairProgress:cleanProgress(data.repairProgress),goal:data.goal,vocab:cleanVocabSession(data.vocabSession)};
    openDialog('合併備份',`<p>讀到 ${Object.keys(panelState.incoming.records).length} 組紀錄、${panelState.incoming.notes.length} 筆筆記。重複作答保留較新版本，收藏和錯題合併，保留本機已有的草稿、目標與詞彙進度。筆記上限 200 筆。</p><button class="btn primary" data-do="merge">確認合併</button>`);
  }catch{if($('importInfo'))$('importInfo').textContent='無法讀取，請選擇從譯習室匯出的 JSON 備份。'}
}
function merge() {
  flush();
  for(const {id} of learner.db.sets){
    const r=panelState.incoming.records[id],d=panelState.incoming.drafts?.[id];
    if(r){
      const local=learner.records[id]??={};
      for (const key of ['done','saved','review'])local[key]=!!(r[key]||local[key]);
      for(const key of ['last','wrong']){
        if(!r[key])continue;
        const old=local[key],fresh=r[key],both=fresh.a.every(a=>a.trim()),prior=old?.a.every(a=>a.trim());
        if(!old||(key==='last'&&both&&!prior)||((key!=='last'||both||!prior)&&fresh.when>old.when))local[key]=fresh;
      }
    }
    if(d && !answers(read('draft.'+id,{})?.a).some(a=>a.trim()))save('draft.'+id,{a:answers(d.a),help:!!d.help,submitted:Number.isSafeInteger(d.submitted)?d.submitted:undefined,when:Date.now()});
  }
  for(const note of panelState.incoming.notes){
    const i=learner.notes.findIndex(n=>n.id===note.id);
    if(i>=0){if(note.when>learner.notes[i].when)learner.notes[i]=note}
    else if(learner.notes.length<200&&!learner.notes.some(x=>x.title===note.title&&x.text===note.text))learner.notes.push(note);
  }
  learner.attempts=timeline([...panelState.incoming.attempts,...learner.attempts],learner.records,learner.db);save('attempts',learner.attempts);
  learner.repairProgress=mergeProgress(learner.repairProgress,panelState.incoming.repairProgress);save('repairProgress',learner.repairProgress);
  if(panelState.incoming.vocab){panelState.vocabSession=cleanVocabSession({...panelState.vocabSession,round:panelState.vocabSession?.round??panelState.incoming.vocab.round,answers:{...panelState.incoming.vocab.answers,...panelState.vocabSession?.answers}});save('vocabSession',panelState.vocabSession)}
  if(goals.includes(panelState.incoming.goal)&&!read('goal',0)){learner.goal=panelState.incoming.goal;save('goal',learner.goal)}
  save('notes',learner.notes);view.searchNotes=null;panelState.incoming=null;persist();restoreDraft();closeDialog();route();toast('已合併備份');
}
function toggleBookmark(id) {
  const rec=learner.records[id]??={};rec.saved=!rec.saved;persist();
  if(view.screen!=='practice')list();
  toast(rec.saved?'已收藏，可到複習查看':'已取消收藏');
}
function toggleHint(i,fold){
  if(run.endTime)return;
  run.steps[i]=fold||run.steps[i]===2?0:run.steps[i]+1;
  $('hint'+i).innerHTML=hint(i);
  const btn=main.querySelector('.tip[data-i="'+i+'"]');
  btn.innerHTML=I('lamp',16)+' 提示'+(run.steps[i]?' '+run.steps[i]+'/2':'');btn.setAttribute('aria-expanded',run.steps[i]>0);
}
function refs(){
  if(run.endTime)return;
  run.showRefs=!run.showRefs;
  if(run.showRefs){run.draft.help=true;flush()}
  renderResults();
  if(run.showRefs)$('refs').scrollIntoView({block:'start'});else if(!run.report)frame();
}
function retry(id){
  const saved=id===run.q.id?run.draft.a:answers(read('draft.'+id,{})?.a);
  if(saved.some(a=>a.trim())&&!saved.every((a,i)=>a===learner.records[id]?.last?.a[i])&&!dialog.open){
    openDialog('重新練習',`<p>將清除此組目前的草稿，保留之前的作答紀錄。</p><button data-do="confirmRetry" data-id="${id}" class="btn primary">清除草稿並重練</button>`);return;
  }
  select(id,true);
}
function setGoal(){
  openDialog('每日目標',`<p>每天想練幾組？兩句都送出就算完成，同一天重練同一組只算一次。</p>
    <div class="row">${goals.map(n=>`<button class="pick" data-do="saveGoal" data-i="${n}" aria-pressed="${n===learner.goal}">${n} 組</button>`).join('')}</div>`);
}
function printMenu(){
  const list=view.screen==='bank'?pool():[run.q];
  if(!list.length)return toast('請先選擇題目。');
  openDialog('列印空白題本',`<p>只列印中文題目與手寫空格，保留原題號。可在列印時另存 PDF。</p>
    ${view.screen==='bank'?`<p>目前篩選到 ${list.length} 組，請選擇列印範圍。</p>
      <div class="row">
        <label>從第 <input id="printStart" type="number" min="1" max="${list.length}" value="${view.page*PAGE+1}"></label>
        <label>到第 <input id="printEnd" type="number" min="1" max="${list.length}" value="${Math.min((view.page+1)*PAGE,list.length)}"></label>
      </div><p class="bad" id="printError" role="status"></p>`:`<p>#${pad(run.q.no)}　${esc(run.q.title)}</p><p>要一次列印多組，可以到「題庫」篩選後列印。</p>`}
    <button class="btn primary" data-do="printNow">${I('print')}列印</button>`);
}
function printNow(){
  let list=[run.q];
  if($('printStart')){
    const start=$('printStart').valueAsNumber,end=$('printEnd').valueAsNumber;
    list=pool();
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||start>end||end>list.length){
      $('printError').textContent='請輸入 1 到 '+list.length+' 之間的整數，結束組別不可小於起始組別。';return;
    }
    list=list.slice(start-1,end);
  }
  closeDialog();
  $('sheet')?.remove();
  const paper=document.createElement('div');
  paper.id='sheet';paper.innerHTML='<h1>譯習室　學測英文中譯英</h1>'+worksheet(list);
  document.body.append(paper);
  window.addEventListener('afterprint',()=>paper.remove(),{once:true});
  window.print();
}
const actions={
  ...aiActions,aiCheck:({i},button)=>askAI(button,run.q.items[i],run.report?.parts[i],run.endTime),
  goal:setGoal,saveGoal:({i})=>{learner.goal=goalValue(Number(i));save('goal',learner.goal);closeDialog();status()},
  print:printMenu,printNow,reload:()=>{flush();if(!learner.storageWarned)location.reload();else settings()},
  inspect,inspectDecide,applyGrade:()=>inspectDecide(),pending:()=>go('pending'),
  accounts,createUser:()=>changeUser(null,true),renameUser:()=>changeUser(null,false),switchUser:({id})=>changeUser(id),
  topicPractice:({id})=>{view.filters={...emptyFilter(),topic:id};go('bank')},
  close:closeDialog,settings,help,refs,grade:submit,next:()=>advance(),shuffle:()=>advance(true),save:()=>toggleBookmark(run.q.id),
  timer:timeMenu, start:({i})=>{releaseAI();closeDialog();flush();restoreDraft();run.endTime=Date.now()+i*60000;save('clock',{id:run.q.id,end:run.endTime});practice();tick()},
  tip:({i})=>toggleHint(+i,false),fold:({i})=>toggleHint(+i,true),
  outstanding:()=>{const target=main.querySelector('.uncertain[data-open=true]');target?.scrollIntoView({block:'center'});target?.querySelector('button')?.focus({preventScroll:true})},
  coach:()=>$('coachResult')?.scrollIntoView({block:'start'}),
  reveal:()=>{if(!run.showRefs)refs();else $('refs')?.scrollIntoView({block:'start'})},
  repairStart,repairSaved,repairSubmit,repairQuiz,repairReset,resumeRepair:renderRepair,vocabStart,vocabPick,vocabNext,vocabReset,vocabReview,
  drill:({tag})=>{
    const lesson=learner.db.lessons.get(tag);
    if(!lesson)return;
    panelState.drill={lesson,step:0,choices:{}};showDrill();
  },
  drillTip:()=>{
    const l=panelState.drill.lesson;
    $('drillHint').innerHTML=`<div class="callout">${esc(l.rule)}${panelState.drill.step?`<p class="en">${esc(l.drill.parts[0])} …</p>`:''}</div>`;
    if(panelState.drill.step++)$('drillTip').hidden=true;else $('drillTip').textContent='看句首提示';
  },
  drillGrade:()=>gradeDrill(),drillDecide:data=>gradeDrill(data),
  drillEdit:()=>{panelState.drill.step=0;panelState.drill.part=null;panelState.drill.choices={};showDrill(true)},
  lesson:({tag})=>lesson(tag),quiz:({tag,v})=>{
    run.quickAnswers[tag+(run.quizPage[tag]||0)]=v;
    refreshQuiz(tag);
  },
  swapQuiz:({tag})=>{run.quizPage[tag]=1-(run.quizPage[tag]||0);refreshQuiz(tag)},
  related:({tag})=>{closeDialog();view.filters={query:learner.db.lessons.get(tag).title,topic:'',level:'',state:''};go('bank')},
  decide:(_,el)=>regrade(el),focus:({i})=>{$('ans'+i).focus();$('ans'+i).scrollIntoView({block:'center'})},
  wrong:()=>{run.report.autoAdded=false;const r=record();r.review=!r.review;if(r.last?.when===run.report.when)r.last.autoAdded=false;if(r.review)r.wrong={a:run.draft.a.slice(),choices:{...run.choices},tags:run.report.tags,errors:run.report.errors,when:Date.now(),score:run.report.score,estimate:run.report.estimate,help:run.report.help};persist();renderResults();toast(r.review?'已加入錯題本':'已移出錯題本')},
  master:({id})=>{learner.records[id].review=false;persist();list();toast('已移出錯題本，仍可於紀錄中回顧')},
  previewBank:()=>{view.previewBank=!view.previewBank;list();main.querySelector('[data-do=previewBank]').focus({preventScroll:true})},
  reset:()=>{view.page=0;view.filters=emptyFilter();history.replaceState(null,'','#bank');bank()},
  category:({v})=>{view.page=0;view.filters={...emptyFilter(),kind:v};history.replaceState(null,'','#'+(v==='featured'?'featured':v==='exam'?'exams':'bank'));bank()},
  rubric:()=>{run.draft.help=true;flush()},
  page:({i})=>{view.page+=Number(i);view.screen==='notes'?noteList():list();frame()},
  select:({id})=>{run.queue=pool().map(x=>x.id);run.reviewList=view.screen==='review';if(run.queue.length===learner.db.sets.length&&!run.reviewList)run.queue=[];select(id)},
  all:()=>{run.queue=[];run.reviewList=false;go('practice')},jump:({id})=>{run.queue=[];select(id)},
  past:({id})=>past(id),again:({id})=>{closeDialog();run.queue=[];retry(id)},retry:()=>retry(run.q.id),confirmRetry:({id})=>{closeDialog();select(id,true)},
  star:({id})=>toggleBookmark(id),reviewTab:({v})=>{view.reviewTab=v;view.page=0;history.replaceState(null,'',v==='pending'?'#pending':'#review');review()},
  keepSentence,noteTab:({v})=>{view.noteTab=v;view.page=0;notebook()},add:({i})=>editNote(Number(i)),
  storeNote:({id})=>{
    const i=learner.notes.findIndex(n=>n.id===id);
    const note={title:$('nt').value.trim(),text:$('nx').value.trim(),id:id||crypto.randomUUID(),when:Date.now()};
    if(!note.title||!note.text){$('ntStatus').textContent='請填寫標題與內容。';return}
    if(learner.notes.some((prior,j)=>j!==+i&&prior.title===note.title&&prior.text===note.text)){$('ntStatus').textContent='已經有相同的筆記。';return}
    if(+i<0&&learner.notes.length>=200){$('ntStatus').textContent='已達 200 筆，請先整理筆記。';return}
    if(+i<0)learner.notes.unshift(note);else learner.notes[+i]=note;finishNote();
  },
  deleteNote:({id})=>openDialog('刪除這則筆記？',`<p>${esc(learner.notes.find(n=>n.id===id)?.title||'')}</p><button class="btn outline danger" data-do="confirmDelete" data-id="${esc(id)}">確認刪除</button>`),
  confirmDelete:({id})=>{learner.notes=learner.notes.filter(n=>n.id!==id);finishNote()},
  clearSamples:()=>openDialog('重設學習紀錄',`<p>將清除 ${learner.samples.length} 筆用於提醒排序的資料，保留作答、錯題與筆記。</p><button class="btn outline" data-do="confirmClear">確認重設</button>`),
  confirmClear:()=>{learner.samples=[];save('samples',learner.samples);settings()},
  export:backup,import:()=>$('file').click(),merge,
};
// UI actions own validation, scoped writes and the affected view refresh.
function dispatch(el){
  const name=el?.dataset.do;
  if(!el||el.disabled||!learner.db||!Object.hasOwn(actions,name))return;
  return actions[name](el.dataset,el);
}
document.addEventListener('click',e=>{
  if(e.target.closest('.skip')){e.preventDefault();main.focus();return}
  const el=e.target.closest('[data-do]');
  dispatch(el);
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='ans0'||el.id==='ans1'){
    const i=+el.id[3];run.draft.a[i]=el.value;delete run.draft.submitted;
    if(run.report||run.showRefs){run.report=null;run.choices={};run.showRefs=false;renderResults()}
    if(!e.isComposing)preflight(i);
    const count=words(el.value).length;
    $('words'+i).textContent=el.value.length>=700?'已達 700 字元':count+(count===1?' word':' words');
    draftStatus(true);if($('resume')?.childElementCount||run.draft.help)resumeBar();clearTimeout(run.writeTimer);run.writeTimer=setTimeout(flush,300);
  }else if(el.id==='search'){
    if(view.screen==='bank'){view.filters.query=el.value;view.page=0;rememberBank()}else view.noteQuery=el.value;
    clearTimeout(view.filterTimer);view.filterTimer=setTimeout(()=>{view.page=0;if(view.screen==='bank')list();if(view.screen==='notes')noteList()},130);
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(['topic','level','state'].includes(el.id)){view.filters[el.id]=el.value;view.page=0;list()}
  if(el.id==='aiToggle'){toggleAI(el.checked);if(view.screen==='practice')renderResults()}
  if(el.id==='vocabSet'){panelState.vocabSession.round=Number(el.value);vocabNext()}
  if(el.id==='live'){learner.live=el.checked;save('live',learner.live);preflight(0);preflight(1)}
  if(el.id==='learn'){learner.learn=el.checked;save('learn',learner.learn)}
  if(el.id==='large'){save('large',el.checked);font()}
  if(el.id==='theme'){save('theme',el.value||'auto');theme()}
  if(el.id==='file')importFile(el.files[0]);
});
document.addEventListener('keydown',e=>{
  if(dialog.open&&e.target.id==='repairAnswer'&&!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();repairSubmit();return}
  if(dialog.open&&e.target.id==='drillAnswer'&&!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();gradeDrill();return}
  if(!dialog.open && view.screen==='practice'&& !e.isComposing&&!e.repeat && (e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();submit()}
});
async function init() {
  // The portable HTML includes the same bank as the Pages release.
  const embedded=$('offlineBank');
  learner.offline=!!embedded;
  const bundled=embedded&&JSON.parse(embedded.textContent);
  async function asset(key){
    const r=await fetch('bank/'+key);if(!r.ok)throw Error(key);
    return key==='core.yx'?new Uint8Array(await r.arrayBuffer()):r.text();
  }
  const [packed,vocab]=bundled?[Uint8Array.from(atob(bundled.packed),c=>c.charCodeAt(0)),bundled.vocab]:await Promise.all([asset('core.yx'),asset('vocab.txt')]);
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(unpack(packed)));
  installVocab(vocab,data.words);
  learner.db=compile(data);
  watchStorage({records:x=>cleanRecords(x,learner.db),notes:cleanNotes,repairProgress:cleanProgress,
    attempts:x=>timeline(x,{},learner.db),vocabSession:cleanVocabSession},syncLearner);
  loadProfile();
  window.addEventListener('hashchange',route);
  window.addEventListener('scroll',rememberBank,{passive:true});
  window.addEventListener('pagehide',()=>{flush();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();clearTimeout(run.timer)}else tick()});
  route();
  if(!embedded&&'serviceWorker' in navigator) {
    try{
      const prior=navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(prior&&!learner.storageWarned)$('refresh').hidden=false;
      });
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;learner.offline=true;
      if($('offline'))$('offline').textContent='離線可用';
    }catch{/* Practice does not depend on the cache. */}
  }
}
init().catch(e=>{
  console.error(e);
  main.innerHTML='<section class="panel block"><h2>題庫尚未載入</h2><p>請確認網路連線後重新整理。</p><a class="link" href="./">重新載入</a></section>';
});

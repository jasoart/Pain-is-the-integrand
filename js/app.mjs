import {customPage,customReview,customReport,customScores} from './custom.mjs';
import {goals,goalValue,goalView,progressView,sentenceView,hintView,pending,sameAnswers,worksheet} from './practice.mjs';
import {vocabRound,vocabQuiz,summarizeVocab,cleanVocabSession} from './vocab-coach.mjs';
import {categories,tasksFor,cleanProgress,updateProgress,correctionMatches,contextQuiz,diagnosis,transferLesson,mergeProgress} from './remediation.mjs';
import {topics,levels,files,compile,filterSets,createIndex} from './data.mjs';
import {grade,words,liveIssue} from './grade.mjs';
import {read,save,warnStorage,answers,cleanNotes,cleanRecords,stats,profile,profiles,nameProfile,switchProfile} from './store.mjs';
import {timeline,dashboard,personalTip} from './insights.mjs';
import {icon as I} from './icons.mjs';
import {esc,examStrip,sourceLinks,references,analysis,versions,contrast,points,drillView,reviewPanel} from './feedback.mjs';
import {cleanSamples,feedback,fit,prioritize} from './learning.mjs';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(3,'0');
const date=t=>t?new Date(t).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'}):'';
const frame=()=>window.scrollTo(0,0);
const pages=['practice','bank','review','notes','profile','custom'];
const main=$('main'), dialog=$('dialog');
let db,q,records,notes,draft,screen,report,choices={},showRefs=false,steps=[0,0],reviewTab='review',searchNotes,offline=false;
let toastTimer,writeTimer,filterTimer,storageWarned=false;
const liveTimers=[];
let live=read('live',false)===true;
let timer=0,endTime=0,page=0,goal=3;
const emptyFilter=()=>({query:'',topic:'',level:'',state:'',kind:''});
let samples=cleanSamples(read('samples',[])),learn=read('learn',true)!==false;
let filters=emptyFilter(),noteQuery='',noteTab='all';
let queue=[],quickAnswers={},quizPage={},reviewList=false;
let customParts;
let drill,attempts=[],repairProgress={},repairSession=null,vocabSession=null;
const font=()=>document.documentElement.dataset.size=read('large',false)?'large':'normal';
const theme=()=>document.documentElement.dataset.theme=read('theme','auto');
font();theme();

for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=I(el.dataset.icon,20);
function toast(message) {
  clearTimeout(toastTimer);
  $('notice').textContent=message;$('notice').hidden=false;
  toastTimer=setTimeout(()=>$('notice').hidden=true,3000);
}
function warn(){
  if(storageWarned)return;
  storageWarned=true;
  const alert=document.createElement('div');
  alert.className='alert';alert.textContent='瀏覽器無法儲存，這次變更可能在關頁後消失。請到設定匯出備份。';
  document.querySelector('header').after(alert);
}
warnStorage(warn);
function openDialog(title,body) {
  dialog.innerHTML=`<div class="between"><h2 id="dialog-title">${title}</h2><button class="round" data-do="close" aria-label="關閉">${I('close')}</button></div>${body}`;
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
    const parts=question.items.map((_,i)=>({text:values[i]?.trim()||'',checks:[]}));
    openDialog('本機比對未完成',`<p>已保留作答，這次不計分。可以重試或用 ChatGPT 複核。</p>
      ${reviewPanel(question,parts)}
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
function persist(){save('records',records);status()}
function record(){return records[q.id]??={}}
function status(){
  const s=stats(records);
  const n=Object.values(records).filter(pending).length;
  $('redot').hidden=!(s.review||n);
  if($('goal'))$('goal').innerHTML=goalView(s.today,goal);
  if($('completion'))$('completion').innerHTML=progressView(db,attempts,s);
  if($('pendingLink')){
    $('pendingLink').hidden=!n;
    $('pendingLink').querySelector('small').textContent=n+' 組';
  }
  const strip=main.querySelector('.examStrip');
  if(strip)strip.outerHTML=examStrip(db.sets,q,records);
  if($('saveQ')) {
    const active=!!record().saved;
    $('saveQ').setAttribute('aria-pressed',active);
    $('saveQ').setAttribute('aria-label',active?'取消收藏':'收藏本題');
    $('saveQ').title=$('saveQ').getAttribute('aria-label');
  }
}
function loadProfile(){
  goal=goalValue(read('goal',3));
  records=cleanRecords(read('records',{}),db);notes=cleanNotes(read('notes',[]));
  repairProgress=cleanProgress(read('repairProgress',{}));repairSession=null;vocabSession=cleanVocabSession(read('vocabSession',null));
  attempts=timeline(read('attempts',[]),records,db);
  samples=cleanSamples(read('samples',[]));learn=read('learn',true)!==false;
  live=read('live',false)===true;
  searchNotes=null;noteQuery='';noteTab='all';reviewTab='review';filters=emptyFilter();
  incoming=null;checkSession=null;queue=[];reviewList=false;drill=null;
  q=db.byId.get(read('current',''))||db.sets[0];restoreDraft();
  const timed=read('clock',null);
  if(timed?.id===q.id&&Number.isSafeInteger(timed.end)&&timed.end>Date.now()&&timed.end<=Date.now()+480000){
    endTime=timed.end;tick();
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
      closeDialog();if(screen==='profile')route();return;
    }
  }
  clearTimeout(timer);endTime=0;closeDialog();loadProfile();go('profile');
}
function flush() {
  clearTimeout(writeTimer);
  if(q&&draft)save('draft.'+q.id,draft);
  draftStatus();
}
function restoreDraft() {
  
  const data=read('draft.'+q.id,{});
  draft={a:answers(data?.a),help:!!data?.help,submitted:data?.submitted};
  choices={};report=null;steps=[0,0];showRefs=false;quickAnswers={};quizPage={};
}
function select(id,blank=false){
  if(!db.byId.has(id))return;
  flush();stopTimer();q=db.byId.get(id);save('current',id);restoreDraft();
  if(blank || (reviewList && queue.length && !pending(record()) && record().last && draft.a.every((a,i)=>a===record().last.a[i]))){
    draft={a:['',''],help:false};flush()
  }
  go('practice');
}
function advance(random=false) {
  let pool=queue.map(id=>db.byId.get(id)).filter(Boolean);
  if(!pool.length)pool=db.sets;
  if(pool.length===1&&pool[0]===q){toast('這份清單只有一組，已切回全部題庫。');queue=[];pool=db.sets}
  const rest=pool.filter(x=>x!==q);
  const fresh=rest.filter(x=>!records[x.id]?.done);
  if(random){
    const list=fresh.length?fresh:rest;
    select(list[Math.floor(Math.random()*list.length)].id);
  }else select(pool[(pool.indexOf(q)+1)%pool.length].id);
}
function route() {
  flush();clearTimeout(filterTimer);
  screen=location.hash.slice(1);
  if(screen==='pending'){reviewTab='pending';screen='review'}
  if(screen==='exams'||screen==='featured'){
    filters={...emptyFilter(),kind:screen==='exams'?'exam':'featured'};screen='bank';
  }
  const target=/^exam-(\d{3})$/.exec(screen);
  if(target&&db.byId.has('exam'+target[1])){
    const next=db.byId.get('exam'+target[1]);
    if(q!==next){stopTimer();q=next;save('current',q.id);restoreDraft()}
    queue=db.sets.filter(x=>x.exam).map(x=>x.id);reviewList=false;screen='practice';
  }
  if(!pages.includes(screen))screen='practice';
  main.dataset.page=screen;
  for(const a of $('nav').children){
    if(a.dataset.page===screen)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  page=0;
  if(screen==='practice')practice();
  if(screen==='bank')bank();
  if(screen==='custom'){customParts=null;main.innerHTML=customPage()}
  if(screen==='review')review();
  if(screen==='notes')notebook();
  if(screen==='profile')main.innerHTML=dashboard(profile().name,attempts,records,db);
  status();frame();
}
function preflight(i){
  clearTimeout(liveTimers[i]);
  const box=$('live'+i);
  if(!box)return;
  box.textContent='';
  if(!live||endTime||report)return;
  liveTimers[i]=setTimeout(()=>{
    if(!box.isConnected||endTime||report||!live)return;
    const issue=liveIssue(q.items[i],draft.a[i]);
    if(issue)box.textContent='先檢查「'+issue.orig+'」 · '+issue.why;
  },550);
}
function hint(i) {
  return endTime?'':hintView(q.items[i],i,steps[i]);
}
function timeControls(){
  return `<button class="quiet" data-do="timer" id="timer" aria-label="${endTime?'停止計時':'計時練習'}">${I('clock',18)}<span id="clock">${endTime?timeString():'計時'}</span>${endTime?I('close',15):''}</button>
    <button class="quiet" data-do="shuffle" aria-label="隨機換題" title="隨機換題">${I('shuffle',18)}<span>換題</span></button>
    <button id="saveQ" class="round" data-do="save" aria-label="收藏本題">${I('bookmark',20)}</button>`;
}
function practice() {
  const count=Object.values(records).filter(pending).length;
  main.innerHTML=`<header class="landscape">
      <div class="bannerText">
        <div class="kicker" lang="en">GSAT ENGLISH</div>
        <h1>中譯英練習</h1>
        <div class="row bannerTools"><div id="goal"></div>${endTime?'':`<a class="newSets" href="#featured">本期新題 ${I('arrow',16)}</a>`}</div>
      </div>
    </header>
    ${queue.length?`<div class="between filterbar">${reviewList?'複習清單':q.exam&&queue.every(id=>db.byId.get(id)?.exam)?'歷屆原題':queue.every(id=>db.byId.get(id)?.featured)?'本期新題':'篩選結果'}　${queue.indexOf(q.id)+1} / ${queue.length}<button class="link" data-do="all">退出清單 ${I('close',15)}</button></div>`:''}
    <div class="columns"><div class="left"><article class="paper panel">
      <div class="between paperhead">
        <div class="row titleline"><span class="qid">#${pad(q.no)}</span><h2>${esc(q.title)}</h2></div>
        <div class="row controls">${timeControls()}</div>
      </div>
      <div class="meta"><span class="tag">${I('books',15)}${topics[q.topic]}</span>${q.exam?'':`<span class="level lvl${levels.indexOf(q.level)}"><i></i>${q.level}</span>`}<span>${q.featured?'新題 · 仿擬題':q.label}</span><span>共 8 分</span></div>
      <div id="resume"></div>
      ${q.items.map((item,i)=>sentenceView(item,i,draft.a[i],words(draft.a[i]).length,steps[i],endTime,hint(i))).join('')}
      <div class="actions"><button data-do="refs" class="quiet" ${endTime?'disabled':''} aria-expanded="${showRefs}">${I('book')}參考答案</button>
      <button data-do="next" class="btn outline">下一組 ${I('next',16)}</button>
      <button data-do="grade" class="btn primary" title="Ctrl / ⌘ + Enter">${I('send',18)}送出批改</button></div>
      ${endTime?'':sourceLinks(q)}
    </article>
    <div class="underpaper between"><small id="draftState" role="status"></small>
      ${endTime?'':`<button class="quiet" data-do="print">${I('print',16)}列印題本</button>`}</div>
    <div id="results"></div></div>
    <aside>
      <section class="panel" id="completion"></section>
      <section class="panel coach"><h2>${I('sparkle',20)}本題考點</h2>
        ${endTime?'<p>計時中，完成批改後開放提示與解答。</p>':q.items.map((item,i)=>`<button class="topicline" data-do="lesson" data-tag="${item.lesson.id}"><span>${i+1}</span>${item.lesson.title}${I('next',17)}</button>`).join('')}
      </section>
      ${endTime?'':`<section class="panel more">${examStrip(db.sets,q,records)}
        <button class="topicline vocab" data-do="vocabStart">${I('abc',21)}詞彙練習<small>${Object.keys(vocabSession?.answers||{}).length} / 10 題</small>${I('next',16)}</button>
        <button class="topicline" id="pendingLink" data-do="pending" ${count?'':'hidden'}>${I('redo')}待核對<small>${count} 組</small>${I('next',16)}</button>
      </section>`}
      <button class="quiet local" data-do="settings">${I('cloud',17)}<span id="offline">${offline?'離線可用':'本機批改'}</span> · 作答保存在此裝置</button>
    </aside></div>`;
  status();renderResults();draftStatus();
}
function draftStatus(writing=false){
  if(!$('draftState'))return;
  const filled=draft.a.some(a=>a.trim());
  $('draftState').textContent=storageWarned?'無法儲存，請匯出備份':filled?(writing?'儲存中…':'已儲存至本機'):'每句 4 分，可單句送出';
}
function resumeBar(){
  const el=$('resume');
  if(!el)return;
  if(!report&&!endTime&&draft.help&&!draft.submitted){
    el.innerHTML=`<div class="between resume"><small>已看解答，本次不計入均分</small><button class="link" data-do="retry">重新練習</button></div>`;
    return;
  }
  const entry=records[q.id]?.last;
  el.innerHTML=endTime||report||!entry||(!pending(records[q.id])&&!sameAnswers(draft.a,entry))?'':`<div class="between resume">
    <button class="link" data-do="inspect" data-id="${q.id}">${I('redo',16)}${entry.score==null?'繼續核對上次作答':'查看上次批改'} ${I('next',15)}</button>
    <button class="link" data-do="retry">重新練習</button></div>`;
}
function metadata(q){
  return '<span>'+topics[q.topic]+'　·　'+(q.year?q.label:q.level)+'　·　'+q.items[0].lesson.title+'</span>';
}
function timeString(){
  const remain=Math.max(0,Math.ceil((endTime-Date.now())/1000));
  return String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');
}
function tick(){
  clearTimeout(timer);
  if(!endTime||document.hidden)return;
  if(Date.now()>=endTime){
    stopTimer();if(screen==='practice')practice();
    toast('時間到，已保留答案。你可以繼續寫或送出批改。');return;
  }
  if($('clock'))$('clock').textContent=timeString();
  timer=setTimeout(tick,Math.min(1000,endTime-Date.now()));
}
function stopTimer(){clearTimeout(timer);if(endTime)save('clock',null);endTime=0}
function timeMenu(){
  if(endTime){stopTimer();practice();return}
  openDialog('計時練習',`<p>選擇這一組的作答時間。計時期間隱藏提示與解答，時間到會保留草稿，不自動交卷。重新整理後會接續倒數，換題會停止計時。</p>
    <div class="row">${[4,6,8].map(n=>`<button data-do="start" data-i="${n}" class="btn ${n===6?'primary':'outline'}">${n} 分鐘</button>`).join('')}</div>`);
}
function micro(l){
  const n=quizPage[l.id]||0,x=l.quizzes[n];
  const answered=quickAnswers[l.id+n], ready=answered==='good';
  const order=(q.no+l.id.length+n)%2?['good','bad']:['bad','good'];
  return `<section class="quiz"><div class="between"><h3>考點快練　${n+1} / 2</h3>
    <button class="link" data-do="swapQuiz" data-tag="${l.id}">換一題 ${I('next',15)}</button></div>
    <p class="en" lang="en">${esc(x.before)}<strong>${ready?esc(x.good):'____'}</strong>${esc(x.after)}</p>
    <div class="row">${order.map(k=>`<button class="pick" data-do="quiz" data-tag="${l.id}" data-v="${k}" aria-pressed="${answered===k}" ${ready?'disabled':''}>${esc(x[k])}</button>`).join('')}</div>
    <div role="status">${answered?`<p class="${ready?'good':'bad'}">${ready?'答對了。':'再想想。'}${l.rule}</p>`:''}</div></section>`;
}
function refreshQuiz(tag) {
  const l=db.lessons.get(tag);
  if(dialog.open&&$('lessonQuiz'))$('lessonQuiz').innerHTML=micro(l);
  if($('micro')&&report&&report.tags[0]===tag)$('micro').innerHTML=micro(l);
}
function nextPractice(lesson){
  const key=lesson.id;
  const candidates=db.sets.filter(x=>x!==q&&x.items.some(item=>item.lesson.id===key));
  const next=candidates.find(x=>!records[x.id]?.done)||candidates[0];
  if(!next)return '';
  return `<div class="follow"><small>同考點再練 · ${lesson.title}</small><button class="link" data-do="jump" data-id="${next.id}">#${pad(next.no)} ${next.title} ${I('arrow',16)}</button></div>`;
}

function repairPanel(){
 const tasks=tasksFor(q,report);
 if(!tasks.length)return '';
 const done=tasks.filter(t=>repairProgress[t.key]?.stage===4).length;
 return '<section class="assist"><h3>錯誤補強 · '+done+' / '+tasks.length+' 已完成</h3><p>先修正錯處，再做語境選擇、同考點新句翻譯，最後重譯原句。所有階段通過才記錄完成，不改原考卷分數。</p>'+tasks.map(t=>'<div class="between"><small>'+esc((db.lessons.get(t.tag)?.title||t.code)+' · '+(t.orig||t.desc))+'</small><button class="link" data-do="repairStart" data-i="'+t.i+'" data-key="'+esc(t.issueId)+'">'+(repairProgress[t.key]?.stage===4?'已完成／重練':'繼續 '+(repairProgress[t.key]?.stage||0)+'/4')+'</button></div>').join('')+'</section>';
}
function savedRepairTasks(){
 const list=[];
 for(const [id,rec] of Object.entries(records)){
   const question=db.byId.get(id),entry=rec.wrong;
   if(!rec.review||!question||!entry?.a)continue;
   const result=grade(question,entry.a,entry.choices||{});
   for(const task of tasksFor(question,result))list.push({question,task,when:entry.when||0});
 }
 return list.sort((a,b)=>(repairProgress[a.task.key]?.stage===4)-(repairProgress[b.task.key]?.stage===4)||b.when-a.when);
}
function repairOverview(){
 const entries=Object.values(repairProgress),tasks=savedRepairTasks();
 if(!entries.length&&!tasks.length)return '';
 const active=tasks.filter(x=>repairProgress[x.task.key]?.stage!==4);
 return '<section class="panel block"><h3>錯誤補強紀錄</h3><p>'+entries.filter(v=>v.stage===4).length+' 個已通過四階段；'+active.length+' 個待補強。</p>'+active.slice(0,12).map(({question,task})=>'<div class="between"><small>#'+pad(question.no)+' '+esc(question.title)+' · '+esc(task.orig||task.desc||task.code)+'</small><button class="link" data-do="repairSaved" data-id="'+esc(question.id)+'" data-i="'+task.i+'" data-key="'+esc(task.issueId)+'">繼續 '+(repairProgress[task.key]?.stage||0)+'/4</button></div>').join('')+(active.length>12?'<small>先列最近 12 項，其他可回原題補強。</small>':'')+'</section>';
}
function openRepair(question,task){
 const lesson=db.lessons.get(task.tag)||question.items[task.i].lesson;
 repairSession={task,lesson,transfer:transferLesson(task,db.lessons,lesson),item:question.items[task.i],quiz:contextQuiz(task,lesson),feedback:'',answer:'',selected:null};
 renderRepair();
}
function repairStart({i,key}){
 if(!report)return;
 const tasks=tasksFor(q,report);
 let task=tasks.find(t=>t.i===Number(i)&&t.issueId===key);
 if(!task){
   const issue=report.parts[Number(i)]?.marks.find(m=>m.id===key);
   if(issue)task=tasks.find(t=>t.i===Number(i)&&t.orig===issue.orig&&t.fix===issue.fix&&t.code===(issue.teacherCode||issue.code));
 }
 if(task)openRepair(q,task);
}
function repairSaved({id,i,key}){
 const question=db.byId.get(id),entry=records[id]?.wrong;
 if(!question||!entry)return;
 const result=grade(question,entry.a,entry.choices||{});
 const task=tasksFor(question,result).find(t=>t.i===Number(i)&&t.issueId===key);
 if(task)openRepair(question,task);
}
function repairState(){return repairProgress[repairSession.task.key]||{stage:0,tries:0}}

function vocabExplanation(quiz){
 if(!quiz.details)return '';
 return '<section class="assist"><h3>線索與選項解析</h3><p>'+esc(quiz.clue)+'</p><p>'+esc(quiz.zh)+'</p>'+quiz.details.map((o,i)=>'<details '+(i===quiz.correct?'open':'')+'><summary>'+esc(String.fromCharCode(65+i)+'. '+o.word+(o.pos?' · '+o.pos+' '+o.meaning:'')+(o.level?' · L'+o.level+(o.headword!==o.word?'（原形 '+o.headword+'）':''):'')+' · '+o.type)+'</summary><p>'+esc(o.why)+'</p><p class="en" lang="en">'+esc(o.example)+'</p><p>'+esc(o.translation)+'</p></details>').join('')+'<p>核心搭配：'+esc(quiz.collocations.join('／'))+'</p><p>近義辨析：'+esc(quiz.contrast)+'</p><small>歷屆關聯：'+esc(quiz.link||'搭配補強（無歷屆題號）')+'；詞彙級別若有標示，查自 KB1，題目及例句均為自擬。</small></section>';
}
function vocabStart(){
 if(endTime)return;
 if(!vocabSession)vocabSession={index:0,answers:{}};
 renderVocab();
}
function renderVocab(){
 const s=vocabSession;if(!s)return;
 const summary=summarizeVocab(s.answers);
 const meter=main.querySelector('.vocab small');
 if(meter)meter.textContent=summary.answered+' / 10 題';
 let body='<p class="muted">英文名師 · 自擬學測詞彙題 · 不計入中譯英成績</p>';
 if(s.index>=vocabRound.length){
   body+='<div class="score"><b>'+summary.score+'</b> / 10</div><p>'+esc(summary.weaknesses.length?'優先補強：'+summary.weaknesses.map(x=>x[0]+' × '+x[1]).join('、'):'本回全部答對。')+'</p>';
   body+=vocabRound.filter(q=>s.answers[q.id]!==q.correct).map(q=>'<button class="link" data-do="vocabReview" data-id="'+q.id+'">複習 '+esc(q.options[q.correct][0])+'</button>').join('')+'<div class="row"><button class="btn primary" data-do="vocabReset">重新練習</button><button class="btn outline" data-do="close">完成</button></div>';
 }else{
   const q=vocabQuiz(vocabRound[s.index]),pick=s.answers[q.id],done=Number.isInteger(pick);
   body+='<h3>第 '+(s.index+1)+' / 10 題</h3><p class="en" lang="en">'+esc(q.prompt)+'</p><div class="row">'+q.options.map((o,j)=>'<button class="pick" data-do="vocabPick" data-i="'+j+'" aria-pressed="'+(pick===j)+'" '+(done?'disabled':'')+'>'+esc(String.fromCharCode(65+j)+'. '+o)+'</button>').join('')+'</div>';
   if(done)body+='<p class="'+(pick===q.correct?'good':'bad')+'">'+(pick===q.correct?'答對':'答錯')+' · 正解 '+esc(q.options[q.correct])+'</p>'+vocabExplanation(q)+'<button class="btn primary" data-do="vocabNext">'+(s.index===9?'查看本回診斷':'下一題')+'</button>';
 }
 openDialog('英文名師｜詞彙練習',body);
}
function vocabPick({i}){
 const s=vocabSession,q=s&&vocabRound[s.index],n=Number(i);
 if(!q||Number.isInteger(s.answers[q.id])||!Number.isInteger(n)||n<0||n>=4)return;
 s.answers[q.id]=n;save('vocabSession',s);renderVocab();
}
function vocabNext(){if(vocabSession&&Number.isInteger(vocabSession.answers[vocabRound[vocabSession.index]?.id])){vocabSession.index++;save('vocabSession',vocabSession);renderVocab()}}
function vocabReset(){vocabSession={index:0,answers:{}};save('vocabSession',vocabSession);renderVocab()}
function vocabReview({id}){const q=vocabRound.find(q=>q.id===id);if(q)openDialog('詞彙錯題解析',vocabExplanation(vocabQuiz(q))+'<button class="btn primary" data-do="vocabStart">返回診斷</button>')}

function renderRepair(){
 if(!repairSession)return;
 const {task,lesson,quiz,feedback,answer,selected}=repairSession,s=repairState(),d=diagnosis({teacherCode:task.code,why:task.why},lesson);
 const stageNames=['錯處修正','語境辨析','新句遷移','原句重測'];
 let body='<p class="muted">中譯英名師 × 英文名師 · 仿擬補強，不計入原題均分</p><progress max="4" value="'+s.stage+'"></progress><p>'+s.stage+' / 4 階段完成 · 作答 '+s.tries+' 次</p>';
 if(s.stage===4){body+='<div class="assist"><h3>已完成學習閉環</h3><p>你已通過錯處修正、語境辨析、新句遷移和原句重測。原考卷成績不會被覆寫。</p></div><button class="btn primary" data-do="close">完成</button><button class="link" data-do="repairReset">重新練習</button>';openDialog('錯誤補強',body);return}
 body+='<h3>第 '+(s.stage+1)+' 階段 · '+stageNames[s.stage]+'</h3>';
 if(s.stage===0){
   body+='<div class="assist"><b>'+esc(d.title)+'</b><p>'+esc(d.rule)+'</p><p>'+esc(d.reason)+'</p></div>';
   if(task.semantic)body+='<p>'+esc(task.zh)+'</p><p>重新翻譯整句，尤其注意：'+esc(task.desc||'中文語意完整性')+'</p>';
   else body+='<p>原句：'+esc(task.sentence.slice(0,task.pos))+'<strong>['+esc(task.orig||'缺漏')+']</strong>'+esc(task.sentence.slice(task.pos+task.orig.length))+'</p><p>請只填入括號內的正確替換文字。若應刪除，留空提交。</p>';
 }else if(s.stage===1){
   body+='<p class="muted">'+esc(quiz.source)+'</p><p class="en" lang="en">'+esc(quiz.prompt)+'</p>'+(quiz.details?'':'<p>'+esc(quiz.zh)+'</p>')+'<div class="row">'+quiz.options.map((o,j)=>'<button class="pick" data-do="repairQuiz" data-i="'+j+'" aria-pressed="'+(selected===j)+'">'+esc(o)+'</button>').join('')+'</div>';
 }else{
   const target=s.stage===2?repairSession.transfer.drill:repairSession.item;
   body+='<p>'+esc(target.zh)+'</p><p class="muted">'+(s.stage===2?'用同一考點翻譯新的句子。':'不看參考答案，重新翻譯原句。')+'</p>';
 }
 if(s.stage!==1)body+='<textarea id="repairAnswer" rows="3" lang="en" maxlength="700" aria-label="補強作答" autocorrect="off" spellcheck="false">'+esc(answer||'')+'</textarea><button class="btn primary" data-do="repairSubmit">送出檢查</button>';
 if(feedback)body+='<div class="assist" role="status"><p>'+esc(feedback)+'</p></div>';
 if(repairSession.review)body+=repairSession.review;
 if(repairSession.vocabExplained&&s.stage>=2)body+=vocabExplanation(quiz);
 if(s.stage!==1)body+='<details><summary>卡住了？看考點提示</summary><p>'+esc(s.stage===2?repairSession.transfer.rule:lesson.rule)+'</p></details>';
 openDialog('錯誤補強',body);
}
function finishRepair(success,message){
 const key=repairSession.task.key;
 repairProgress=updateProgress(repairProgress,key,success);save('repairProgress',repairProgress);
 repairSession.feedback=message;repairSession.selected=null;
 if(success)repairSession.answer='';
 renderRepair();if(report&&screen==='practice')renderResults();else if(screen==='review')review();
}
function repairSubmit(){
 if(!repairSession||repairState().stage===1||repairState().stage===4)return;
 const s=repairState().stage,t=repairSession.task,input=$('repairAnswer').value;
 repairSession.answer=input;repairSession.review='';
 if(s===0&&!t.semantic){
   const ok=correctionMatches(t,input);
   finishRepair(ok,ok?'修正正確。下一步用不同語境確認觀念。':'尚未符合指定修正。請看規則及原句；這是局部修正練習，不代表其他自由譯法錯誤。');return;
 }
 const item=s===2?repairSession.transfer.drill:repairSession.item;
 if(!/[a-z]/i.test(input)){repairSession.feedback='請先輸入英文譯文。';renderRepair();return}
 const result=assess({items:[item]},[input],{},'resumeRepair');
 if(!result)return;
 const p=result.parts[0],ok=p.score===4&&!p.missing;
 if(!ok)repairSession.review=reviewPanel({items:[item]},[p]);
 const errors=p.marks.filter(m=>m.cost).map(m=>m.orig+' → '+m.fix+'：'+m.why);
 const message=ok?'此句 4/4，進入下一階段。':errors.length?errors.join('；')+'。請重新作答。':p.missing?'這個譯法尚未被離線規則辨識，不判錯；可再用其他譯法或用 ChatGPT 複核。尚不標記精熟。':'目前 '+p.score+'/4，請依原句語意重新翻譯。';
 finishRepair(ok,message);
}
function repairQuiz({i}){
 if(!repairSession||repairState().stage!==1)return;
 const quiz=repairSession.quiz,j=Number(i);if(!Number.isInteger(j)||!quiz.options[j])return;
 const ok=j===quiz.correct;
 const reason=quiz.why[j];if(ok&&quiz.details)repairSession.vocabExplained=true;
 finishRepair(ok,(ok?'答對。':'再試一次。')+reason+(ok?' 選項辨析：'+quiz.options.map((o,k)=>o+'：'+quiz.why[k]).join('；'):''));
}
function repairReset(){
 if(!repairSession)return;
 delete repairProgress[repairSession.task.key];save('repairProgress',repairProgress);repairSession.answer='';repairSession.feedback='';repairSession.vocabExplained=false;renderRepair();if(report&&screen==='practice')renderResults();else if(screen==='review')review();
}

function coachPanel() {
  const lesson=db.lessons.get(report.tags[0]);
  const counts=new Map(report.errors);
  const tags=[...new Set([lesson.id,...report.tags])].slice(0,2);
  return `<div class="between"><h2>${I('sparkle')} 本機教練</h2><small id="aiNote">依本次作答</small></div>
   ${repairPanel()}
   <button class="btn outline wide" data-do="vocabStart">英文名師 · 10 題詞彙練習</button>
   ${counts.size?`<p>${[...counts].map(([t,n])=>db.lessons.get(t).title+' × '+n).join('　')}</p>`:''}
   <div class="assist"><b>${counts.size?'先練 · ':''}${lesson.title}</b><p>${lesson.rule}</p></div>
   ${personalTip(attempts,report,lesson)}
   <div class="row sources"><small>複習重點</small>${tags.map(t=>`<button class="link" data-do="lesson" data-tag="${t}">${db.lessons.get(t).title}</button>`).join('')}</div>
   <div class="drillOffer"><small>單句練習 · 仿擬題</small><p>${esc(lesson.drill.zh)}</p>
     <button class="btn primary" data-do="drill" data-tag="${lesson.id}">${I('pen',16)}試著翻這一句</button></div>
   <details><summary>再做兩題選擇練習</summary><div id="micro">${micro(lesson)}</div></details>${nextPractice(lesson)}`;
}
function scoreSummary(r){
  return `<div class="scoreSummary${r.missing?' pending':''}">
    <div class="score" role="status">${r.missing?`<b>${r.missing}</b> 處待核對`:`<b>${r.score}</b> / ${r.max} 分`}
      <small>${r.help?'已看解答 · ':''}${r.missing?`暫估 ${r.range[0]}–${r.range[1]} / ${r.max} 分`:'練習估分'}</small></div>
    ${r.full?`<div class="split">${r.parts.map((p,i)=>`<div>第 ${i+1} 句 <b>${p.score==null?p.range[0]+'–'+p.range[1]+' / 4':p.score+' / 4'}</b>
      <progress aria-label="第 ${i+1} 句${p.score==null?'估分下限':'得分'}" value="${p.range[0]}" max="4"></progress></div>`).join('')}</div>`:''}
    </div>`;
}
function renderResults() {
  const out=$('results');if(!out)return;
  let result='';
  resumeBar();
  if(report){
    const r=report, review=record().review;
    result=`<section class="panel block" id="grade" tabindex="-1">
      <div class="between"><h2>${r.full?'雙句批改':'單句練習'}</h2>
      <button data-do="wrong" class="mini" aria-pressed="${!!review}">${I(review?'check':'plus',15)}${review?'已加入錯題':'加入錯題'}</button></div>
      ${scoreSummary(r)}
      ${r.score!=null&&r.score<=r.max/2?`<div class="callout">先做一件事　找出中文裡「誰做什麼」，用英文寫出主詞和動詞，再補細節。</div>`:''}
      <p class="muted">${r.missing?'區間依待核對項目試算。請逐項確認，或用 ChatGPT 複核後回來選擇。':'本站提供離線估分。一般錯誤扣 0.5 分，同字同錯只扣一次。'}${r.full?'':'單句不計入完成組數。'}</p>
      <div class="row resultLinks">
        ${r.missing?`<button class="link" data-do="outstanding">前往待核對處 ${I('next',15)}</button>`:''}
        <button class="link" data-do="reveal">${I('book',16)}雙版本譯文</button>
        <button class="link" data-do="coach">${I('target',16)}考點快練</button>
      </div>
      ${reviewPanel(q,r.parts)}
      ${r.parts.map((p,i)=>analysis(p,i,q.items[i])).join('')}
      ${Object.keys(r.codeCounts||{}).length?`<p class="muted">本次失分　${Object.entries(r.codeCounts).map(([k,n])=>esc(categories[k]?.[0]||k)+' × '+n).join('、')}</p>`:''}
      <div class="row"><button class="btn outline" data-do="retry">${I('redo')}重新練習</button><button class="btn primary" data-do="next">下一組 ${I('arrow')}</button></div>
    </section><section id="coachResult" class="panel block">${coachPanel()}</section>`;
  }
  out.innerHTML=result+(showRefs?references(q):'');
  if(report&&!showRefs)out.insertAdjacentHTML('beforeend','<button data-do="refs" class="btn outline wide">'+I('book')+'看雙版本解答</button>');
  const button=main.querySelector('.actions [data-do="refs"]');
  if(button)button.setAttribute('aria-expanded',showRefs);
}
function saveResult(recheck=false,item=q,r=report,a=draft.a,decisions=choices){
  const rec=records[item.id]??={};
  r.when??=Date.now();
  const entry={a:a.slice(),choices:{...decisions},when:r.when,score:r.score,tags:r.tags.slice(0,8),errors:r.errors,help:r.help};
  if(r.full || !rec.done)rec.last=entry;
  if(r.full){
    attempts=timeline(attempts,records,db);save('attempts',attempts);
  }
  if(r.full) rec.done=true;
  const error=r.parts.some(p=>p.zero||p.marks.some(m=>m.cost)||p.checks.some(c=>c.cost));
  if(error){
    let changed=false;
    for(const task of tasksFor(item,r)){
      const old=repairProgress[task.key];
      if(old?.stage===4&&r.when>old.when){delete repairProgress[task.key];changed=true}
    }
    if(changed)save('repairProgress',repairProgress);
    if(!rec.review)r.autoAdded=true;
    entry.autoAdded=!!r.autoAdded;rec.review=true;rec.wrong=entry;
  }else if(recheck && r.autoAdded){
    rec.review=false;delete rec.wrong;r.autoAdded=false;
  }
  persist();
}
function submit(){
  if(!draft.a.some(a=>a.trim())){toast('先寫下你的英文翻譯。');$('ans0').focus();return}
  if(draft.a.some(a=>a.trim()&&!/[a-z]/i.test(a))){toast('請使用英文作答。');return}
  if(endTime){stopTimer();practice()}
  document.activeElement.blur();flush();
  const last=record().last;
  const existing=report||(draft.submitted===last?.when&&sameAnswers(draft.a,last)?last:null);
  const help=existing?.help??draft.help,when=existing?.when;
  if(!report&&existing)choices={...existing.choices};
  const result=assess(q,draft.a,choices);
  if(!result)return;
  report=Object.assign(result,{help,when,autoAdded:existing?.autoAdded});
  if(learn)prioritize(report,q,fit(samples));
  if(report.full){showRefs=true;draft.help=true}
  preflight(0);preflight(1);saveResult();draft.submitted=report.when;flush();renderResults();
  $('grade').focus({preventScroll:true});$('grade').scrollIntoView({block:'start'});
}
function decide(item,a,current,previous,{key,v}){
  const decisions={...current};
  if(v)decisions[key]=v;else delete decisions[key];
  const result=assess(item,a,decisions);
  if(!result)return;
  const i=Number(key[0]),part=previous.parts[i];
  const check=part.checks.find(c=>c.id===key);
  if(learn&&check&&!previous.help){
    samples=feedback(samples,item,i,part,check,v);save('samples',samples);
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
  const updated=decide(q,draft.a,choices,report,el.dataset);
  if(!updated)return;
  choices=updated.decisions;report=updated.result;
  saveResult(true);renderResults();
  const replace=main.querySelector(`[data-key="${key}"][aria-pressed=true]`)||main.querySelector(`[data-key="${key}"]`);
  if(replace){
    window.scrollBy(0,replace.getBoundingClientRect().top-top);
    replace.focus({preventScroll:true});
  }
  if(!report.missing)toast('本次估分 '+report.score+' / '+report.max);
}
// Reopen the latest submission without replacing a newer draft or counting another attempt.
let checkSession;
function inspect({id}){
  const item=db.byId.get(id),entry=records[id]?.last;
  if(!item||!entry)return;
  const result=assess(item,entry.a,entry.choices);
  if(!result)return;
  checkSession={item,entry,result};
  inspection();
}
function inspection(){
  const {item,entry,result:r}=checkSession;
  openDialog(esc(item.title),`<small>${date(entry.when)} · ${entry.help?'曾查看解答':'未先查看解答'} · 保存原作答日期</small>
    ${scoreSummary(r)}
    ${r.missing?`<p>同義改寫可以保留。每次選擇會更新這筆紀錄，草稿不受影響。</p>`:''}
    ${reviewPanel(item,r.parts)}
    ${r.parts.map((part,i)=>analysis(part,i,item.items[i],false,true)).join('')}
    <details><summary>對照參考答案</summary>${item.items.map((x,i)=>r.parts[i].text?`<h3>第 ${i+1} 句</h3>${versions(x)}${points(x)}`:'').join('')}</details>
    ${entry.score!==r.score?`<div class="callout">新版規則的估分與原紀錄不同，確認後才會更新。<button class="link" data-do="applyGrade">套用這次估分 ${I('check',16)}</button></div>`:''}
    <div class="between"><button class="btn outline" data-do="again" data-id="${item.id}">重新練習</button>
    <button class="btn primary" data-do="close">完成</button></div>`);
}
function inspectDecide(data,button){
  const {item,entry,result}=checkSession;
  if(records[item.id]?.last!==entry)return;
  const top=button?.getBoundingClientRect().top;
  const prior={...result,help:entry.help,when:entry.when,autoAdded:entry.autoAdded};
  const updated=button?decide(item,entry.a,entry.choices,prior,data):{decisions:entry.choices,result:prior};
  if(!updated)return;
  saveResult(true,item,updated.result,entry.a,updated.decisions);
  checkSession={item,result:updated.result,entry:records[item.id].last};
  if(q===item&&report?.when===entry.when){
    report=updated.result;choices=updated.decisions;
  }
  if(screen==='review')review();
  if(screen==='practice')renderResults();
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
let previewBank=false;
function bank(){
  main.innerHTML=`<div class="between heading"><h1>練習題庫</h1><div class="row"><button class="quiet" data-do="reset">清除篩選</button><button class="btn outline" data-do="print">${I('print',17)}列印題本</button></div></div>
    <div class="row categories">${tabs({'':'全部','featured':'本期新題','exam':'歷屆原題','mock':'仿擬題','source':'原檔示例'},filters.kind||'','category')}</div>
    <div class="filter">${searchBox(filters.query,'搜尋年度、#題號、單字或考點')}
    ${selectHtml('topic','全部主題',topics,filters.topic)}
    ${filters.kind==='exam'?'<select id="level" disabled aria-label="歷屆原題"><option>歷屆原題</option></select>':selectHtml('level','全部難度',Object.fromEntries(levels.map(l=>[l,l])),filters.level)}
    ${selectHtml('state','全部狀態',{new:'未完成',done:'已完成',saved:'收藏',review:'錯題'},filters.state)}</div>
    <div id="list"></div>`;list();
}
function tabs(items,active,action){
  return `<div class="row tabs">${Object.entries(items).map(([k,v])=>`<button class="pick" data-do="${action}" data-v="${k}" aria-pressed="${active===k}">${v}</button>`).join('')}</div>`;
}
function priorities(){
  const counts=new Map();
  for(const r of Object.values(records)){
    for(const [tag,n] of r.last?.errors||[])counts.set(tag,(counts.get(tag)||0)+n);
  }
  const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,2);
  return top.length?`<section class="panel priorities"><div><b>優先複習</b><small>依每組最近一次的錯誤統計</small></div>
    <div class="row">${top.map(([tag,n])=>`<button class="pick" data-do="lesson" data-tag="${tag}">${db.lessons.get(tag).title} × ${n} ${I('arrow',15)}</button>`).join('')}</div></section>`:'';
}
function review(){
  const s=stats(records),n=Object.values(records).filter(pending).length;
  main.innerHTML=`<div class="between heading"><h1>複習紀錄</h1><button data-do="help" class="quiet">估分說明 ${I('help',17)}</button></div>
  <div class="panel counters">${[[s.today,'今天完成'],[s.done,'累計完成'],[s.average,'每題最近均分 / 8'],[s.review,'待複習']].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
  <a class="link statsLink" href="#profile">${I('chart',16)}檢視個人錯誤與主題表現 ${I('next',15)}</a>
  ${tabs({review:'錯題本',pending:'待核對'+(n?' '+n:''),saved:'收藏',last:'作答紀錄'},reviewTab,'reviewTab')}<div id="list"></div>
  ${reviewTab==='review'?priorities()+repairOverview():''}
  ${endTime?'':'<button class="btn outline wide" data-do="vocabStart">英文名師 · 詞彙練習與錯因診斷</button>'}`;
  list();
}
function pool(){
  if(screen==='bank')return filterSets(db.sets,filters.query,filters.topic,filters.level,filters.state,records,filters.kind);
  return db.sets.filter(x=>reviewTab==='pending'?pending(records[x.id]):records[x.id]?.[reviewTab]).sort((a,b)=>(records[b.id]?.last?.when||0)-(records[a.id]?.last?.when||0));
}
function paginate(n) {
  return n<=PAGE?'':`<div class="row paging"><button class="btn outline" data-do="page" data-i="-1" ${page===0?'disabled':''}>上一頁</button><span>${page+1} / ${Math.ceil(n/PAGE)}</span><button class="btn outline" data-do="page" data-i="1" ${(page+1)*PAGE>=n?'disabled':''}>下一頁</button></div>`;
}
function list(){
  const items=pool(),reviewing=screen==='review';
  if(page*PAGE>=items.length)page=0;
  const rows=items.slice(page*PAGE,page*PAGE+PAGE).map(x=>{
    const r=records[x.id]||{},entry=reviewTab==='review'?r.wrong??r.last:r.last;
    return `<section class="listrow">
      <button data-do="${reviewing&&reviewTab==='pending'?'inspect':'select'}" data-id="${x.id}" class="opener">
      <span class="qid">#${pad(x.no)}</span><span class="listname"><b>${x.title}</b><small>${metadata(x)} ${x.source?' · 原檔':''}</small>
      ${!reviewing&&previewBank?`<span class="bankPreview">${x.items.map((a,i)=>`<span>${i+1}. ${esc(a.zh)}</span>`).join('')}</span>`:''}</span>
      ${reviewing&&entry?`<small>${date(entry.when)}<br>${entry.score==null?'待確認':entry.score+' / '+(entry.a.every(a=>a.trim())?8:4)}</small>`:r.done?`<span class="good">${I('checkring',18)}</span>`:''}</button>
      ${reviewing&&entry?`<button data-do="${reviewTab==='review'?'past':'inspect'}" data-id="${x.id}" class="mini">${reviewTab!=='review'&&entry.score==null?'核對':'回顧'}</button>`:''}
      <button data-do="${reviewing&&reviewTab==='review'?'master':'star'}" data-id="${x.id}" class="round" title="${reviewing&&reviewTab==='review'?'已掌握':'切換收藏'}" aria-label="${reviewing&&reviewTab==='review'?'從錯題本移除':'切換收藏'}" aria-pressed="${reviewing&&reviewTab==='review'?false:!!r.saved}">${I(reviewing&&reviewTab==='review'?'check':'bookmark')}</button></section>`;
  }).join('');
  $('list').innerHTML=`<div class="between listhead"><span class="row"><span role="status">共 ${items.length} 組</span>
      ${!reviewing&&rows?`<button class="link" data-do="previewBank" aria-pressed="${previewBank}">${I('book',16)}${previewBank?'收起題目':'預覽題目'}</button>`:''}</span>
    ${rows?`<button class="link" data-do="${reviewing&&reviewTab==='pending'?'inspect':'select'}" data-id="${items[page*PAGE].id}">${reviewing?(reviewTab==='pending'?'繼續核對':'開始複習'):'從這裡開始'} ${I('arrow')}</button>`:''}</div>
    <div class="panel">${rows||`<div class="empty">${I('book',30)}<p>${!reviewing?'找不到符合的題目，試試縮短關鍵字。':reviewTab==='pending'?'目前沒有待核對的作答。自由改寫未被辨識時，可來這裡繼續核對。':reviewTab==='review'?'還沒有待複習的題目。批改時可加入錯題本。':reviewTab==='saved'?'按下題目旁的書籤即可收藏。':'完成批改後，這裡會保留每組最近一次的作答。'}</p><a href="#practice" class="link">回到練習 ${I('arrow')}</a></div>`}</div>${paginate(items.length)}`;
}
function past(id){
  const data=records[id], entry=reviewTab==='review'?data.wrong??data.last:data.last;
  const item=db.byId.get(id),result=assess(item,entry.a,entry.choices);
  if(!result)return;
  openDialog(item.title,`<p>${date(entry.when)} · ${entry.help?'曾查看解答':'未查看解答'} · ${result.score==null?'待核對':result.score+' / '+result.max}</p>${reviewPanel(item,result.parts)}${item.items.map((x,i)=>{
    const p=result.parts[i];return `<div class="compare"><b>${x.zh}</b><p class="en answer">${esc(p.text)||'未作答'}</p>
    ${p.minimal!==p.text?`<div class="version">最小修改</div><p class="en">${esc(p.minimal)}</p>`:''}
    ${p.marks.filter(e=>!e.waived).map(e=>`<p>${e.code} · ${e.why}</p>`).join('')}
    ${p.zero?'<p>整句未達意</p>':p.checks.filter(e=>e.state!=='ok').map(e=>`<p>${e.state?'已標記':'待確認'} · ${esc(e.desc)}</p>`).join('')}
    ${versions(x)}${points(x)}</div>`;
  }).join('')}<button class="btn primary" data-do="again" data-id="${id}">重新練習</button>`);
}
function notebook(){
  main.innerHTML=`<div class="between heading"><h1>學習筆記</h1><button class="btn primary" data-do="add">${I('plus')}新增筆記</button></div>
    ${searchBox(noteQuery,'搜尋文法、搭配詞、翻譯片語或自己的筆記')}
    ${tabs({all:'全部',lesson:'考點 '+db.lessons.size,phrase:'例句 '+db.sets.length*2,mine:'我的 '+notes.length},noteTab,'noteTab')}<div id="list"></div>`;
  noteList();
}
function makeIndex(){
  const docs=[
    ...notes.map((n,i)=>({...n,i,kind:'mine'})),
    ...[...db.lessons.values()].map(l=>({title:l.title,text:[l.rule,l.example,l.contrast.bad,l.contrast.fix,l.drill.zh].join(' '),kind:'lesson',l})),
    ...db.sets.flatMap(x=>x.items.map(item=>({title:item.zh,text:[item.basic,item.advanced,item.alternative.to,item.note].join(' '),kind:'phrase',item,q:x})))
  ];
  const idx=createIndex(docs);
  const entry={docs,search:idx.search,ready:false};
  // Assemble short batches after the first notebook render instead of blocking a keystroke.
  function build(){
    if(searchNotes!==entry)return;
    if(screen!=='notes'){entry.resume=build;return}
    const start=performance.now();
    do {
      if(idx.build(8)){
        entry.ready=true;
        if(noteQuery.trim())noteList();
        return;
      }
    }while(performance.now()-start<4);
    setTimeout(build,8);
  }
  setTimeout(build,16);
  return entry;
}
function noteList() {
  searchNotes??=makeIndex();
  if(searchNotes.resume){setTimeout(searchNotes.resume,0);searchNotes.resume=null}
  const key=noteQuery.trim().toLowerCase();
  const entries=!key?searchNotes.docs:searchNotes.ready?searchNotes.search(noteQuery,600):
    searchNotes.docs.filter(n=>(n.title+' '+n.text).toLowerCase().includes(key));
  const results=entries.filter(n=>noteTab==='all'||noteTab===n.kind);
  const cards=results.slice(page*PAGE,page*PAGE+PAGE).map((n,i)=>{
    const controls=n.kind==='lesson'?`<button class="link" data-do="lesson" data-tag="${n.l.id}">考點小測 ${I('arrow')}</button>`:
      n.kind==='phrase'?`<button class="link" data-do="jump" data-id="${n.q.id}">前往第 ${pad(n.q.no)} 組 ${I('arrow')}</button>`:`<button class="link" data-do="add" data-i="${n.i}">編輯筆記</button>`;
    return `<details class="note" ${noteQuery.trim()&&i===0?'open':''}><summary><small>${{mine:'我的筆記',lesson:'考點',phrase:'例句'}[n.kind]}</small>${esc(n.title)}</summary>
      ${n.kind==='phrase'?versions(n.item)+points(n.item):n.kind==='lesson'?`<p>${n.l.rule}</p>${contrast(n.l)}<p class="en">${esc(n.l.example)}</p>`:`<p class="preserve">${esc(n.text)}</p>`}
      ${controls}</details>`;
  }).join('');
  $('list').innerHTML=`<div class="listhead" role="status">共 ${results.length} 筆</div><div class="panel">${cards||'<div class="empty">還沒有符合的筆記。</div>'}</div>${paginate(results.length)}`;
}
function keepSentence({i}){
  const item=q.items[i],p=report.parts[i];
  const fixes=[...p.marks,...p.checks].filter(c=>c.cost).map(c=>
    (c.orig?c.orig+' → '+(c.fix||'刪除'):c.desc||'句尾')+'　'+(c.why||c.detail));
  const text=[item.zh,'我的譯文　'+p.text,...fixes,'參考譯文　'+item.basic,item.note].join('\n\n');
  editNote(-1,{title:`#${pad(q.no)} ${q.title} · 第 ${Number(i)+1} 句`,text:text.slice(0,1600)});
}
function editNote(i,seed){
  const note=notes[i]||seed;
  openDialog(i>=0?'編輯筆記':'新增筆記',`<label class="field">標題<input id="nt" maxlength="60" value="${esc(note?.title||'')}" placeholder="例如，容易混淆的動詞"></label>
  <label class="field">內容<textarea id="nx" maxlength="1600" rows="6" placeholder="記下例句或老師的提醒…">${esc(note?.text||'')}</textarea></label>
  <p class="muted">筆記只參與本機搜尋，不會更動批改規則。</p><div class="between">
  <button class="btn primary" data-do="storeNote" data-i="${i>=0?i:-1}">儲存</button>
  ${i>=0?`<button class="quiet danger" data-do="deleteNote" data-i="${i}">刪除筆記</button>`:''}</div><small id="ntStatus"></small>`);
}
function finishNote(){
  save('notes',notes);searchNotes=null;noteQuery='';noteTab='mine';page=0;closeDialog();if(screen==='notes')notebook();else toast('已存到「筆記」的「我的」');
}
function lesson(tag){
  const l=db.lessons.get(tag);if(!l)return;
  openDialog(l.title,`<p>${l.rule}</p>${contrast(l)}<p class="en" lang="en">${esc(l.example)}</p>
  <button class="btn primary" data-do="drill" data-tag="${tag}">${I('pen',16)}練習單句翻譯</button>
  <div id="lessonQuiz">${micro(l)}</div>
  ${db.sets.some(s=>s.items.some(x=>x.lesson.id===tag))?`<button data-do="related" data-tag="${tag}" class="link">搜尋相關題目 ${I('arrow')}</button>`:''}`);
}
function showDrill(revise=false){
  openDialog(drill.lesson.title,drillView(drill.lesson,drill.part,drill.review));
  if(!drill.part){
    $('drillAnswer').value=revise?drill.text:'';
    $('drillAnswer').focus({preventScroll:true});
  }
}
function gradeDrill(choice){
  if(!choice){
    const text=$('drillAnswer').value.trim();
    if(!/[a-z]/i.test(text)){
      $('drillError').textContent='請先寫下你的英文翻譯。';$('drillAnswer').focus();return;
    }
    drill.text=text;
  }else if(choice.v)drill.choices[choice.key]=choice.v;
  else delete drill.choices[choice.key];
  drill.review=null;
  const result=assess({items:[drill.lesson.drill]},[drill.text],drill.choices,'drillEdit');
  if(!result)return;
  drill.part=result.parts[0];
  showDrill();
  if(choice)dialog.querySelector('[data-key="'+choice.key+'"]')?.focus();
}
async function copyReview(_,button){
  const panel=button.closest('.handoff'),field=panel.querySelector('textarea'),message=panel.querySelector('[role="status"]');
  try{await navigator.clipboard.writeText(field.value);message.textContent='已複製提示詞。請在 ChatGPT 貼上並送出。'}
  catch{panel.querySelector('details').open=true;field.focus();field.select();message.textContent='已選取文字，請使用裝置的複製功能。'}
}
function help(){
  openDialog('使用說明',`<h3>先試著寫兩句</h3><p>每組包含兩句相關的中文。可以只批改一句，完成兩句才計入組數。鍵盤可用 Ctrl 或 ⌘ 加 Enter 送出。換題會保留草稿。點「今日目標」可調整每天的練習量。在題庫篩選後可列印空白題本。</p>
    <h3>怎麼看估分</h3><p>每句 4 分，一般錯誤扣 0.5 分，最低 0 分。同組同一拼字或文法錯誤只扣一次，句首小寫與標點不當也各只扣一次。整段漏譯扣 1 分、嚴重偏離最高 1.5 分是本站的自評選項，須自行選取。系統比對雙版本譯文、替換說法、常見拼法和部分文法規則，無法完整理解自由翻譯。</p>
    <p>遇到未辨識的說法，先核對語意、時態和句型。離開後可從「複習」的「待核對」繼續最近一次作答，保留原作答日期。正確改寫請選「意思相符」，誤判可選「保留原寫法」。重疊的同一處漏譯只需標一次。估分供自我練習，並非正式閱卷結果。</p>
    <h3>用 ChatGPT 複核</h3><p>展開批改結果中的「用 ChatGPT 複核」，點「複製提示詞」，再點「開啟 ChatGPT」，貼上並送出即可。一般對話就能使用。提示詞會請 ChatGPT 逐句評分、解釋扣分、示範兩種譯法並出一道微練習。送出前可預覽內容。回覆不會自動改分，請回來自行核對。</p>
    <h3>針對錯誤再練</h3><p>本機教練會推薦一道單句翻譯，先自行作答，再看修正和雙版本。也能從學習筆記的 96 個考點開始。單句快練不寫入題組紀錄。</p><h3>進度與複習</h3><p>每組保留最近一次雙句作答與最近一次錯題。確認扣分會加入錯題本，已掌握時按勾移除。均分只採計已核對且作答前未查看解答的完整組別，各組計一次。查看提示不影響紀錄。</p>
    <h3>題目來源</h3><p>收錄 112～115 學測原題、${db.sets.filter(x=>x.kind==='mock').length} 組仿擬題與 2 組原檔示例。輸入 115 找年度，輸入 #115 找題號。題目旁可開啟大考中心的評分原則，本站譯文與考點供練習使用。</p>`);
}
function settings(){
  openDialog('設定',`<div class="between setting"><label for="theme">外觀</label>${selectHtml('theme','跟隨系統',{light:'淺色',dark:'深色'},read('theme','auto'))}</div>
  <label class="between setting">加大題目與作答文字<input type="checkbox" id="large" ${read('large',false)?'checked':''}></label>
  <h3>本機教練</h3>
  <label class="between setting">打字時提醒拼字與文法<input type="checkbox" id="live" ${live?'checked':''}></label>
  <small>停筆後只提醒一處，不先給解答。計時練習時關閉。</small>
  <label class="between setting">依核對紀錄調整提醒順序<input type="checkbox" id="learn" ${learn?'checked':''}></label>
  <p>依固定優先規則及最近 240 筆明確核對結果安排複習順序；不使用 AI 或訓練模型，不影響分數。</p>
  <div class="between"><small id="sampleCount">已記錄 ${samples.length} 筆</small><button class="link" data-do="clearSamples" ${!samples.length?'disabled':''}>重設學習紀錄</button></div>
  <h3>學習資料</h3><p>練習紀錄保存在本機。ChatGPT 複核會開啟空白對話，網址不含作答，你可以自行決定是否貼上。備份含作答、收藏、筆記、草稿、每日目標與補強、詞彙進度。提醒排序的核對紀錄僅留在本裝置。</p>
  <div class="row"><button class="btn outline" data-do="export">${I('download')}匯出備份</button>
  <button class="btn outline" data-do="import">匯入備份</button><input type="file" id="file" accept=".json,application/json" hidden></div>
  <small id="importInfo"></small>`);
}
function backup() {
  flush();
  const drafts={};
  for(const x of db.sets) {
    const d=read('draft.'+x.id,null);
    if(d?.a?.some?.(a=>a))drafts[x.id]=d;
  }
  const blob=new Blob([JSON.stringify({app:'yixi/1',records,notes,drafts,attempts,repairProgress,goal,vocabSession})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='yixi-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
let incoming;
async function importFile(file){
  if(!file)return;
  const owner=profile().id;
  try {
    if(file.size>4e6)throw Error();
    const data=JSON.parse(await file.text());
    if(profile().id!==owner)return;
    if(data?.app!=='yixi/1'||!data.records||!Array.isArray(data.notes))throw Error();
    incoming={records:cleanRecords(data.records,db),notes:cleanNotes(data.notes),drafts:data.drafts,attempts:timeline(data.attempts,{},db),repairProgress:cleanProgress(data.repairProgress),goal:data.goal,vocab:cleanVocabSession(data.vocabSession)};
    openDialog('合併備份',`<p>讀到 ${Object.keys(incoming.records).length} 組紀錄、${incoming.notes.length} 筆筆記。重複作答保留較新版本，收藏和錯題合併，保留本機已有的草稿、目標與詞彙進度。筆記上限 200 筆。</p><button class="btn primary" data-do="merge">確認合併</button>`);
  }catch{if($('importInfo'))$('importInfo').textContent='無法讀取，請選擇從譯習室匯出的 JSON 備份。'}
}
function merge() {
  flush();
  for(const {id} of db.sets){
    const r=incoming.records[id],d=incoming.drafts?.[id];
    if(r){
      const local=records[id]??={};
      for (const key of ['done','saved','review'])local[key]=!!(r[key]||local[key]);
      for(const key of ['last','wrong']){
        if(!r[key])continue;
        const old=local[key],fresh=r[key],both=fresh.a.every(a=>a.trim()),prior=old?.a.every(a=>a.trim());
        if(!old||(key==='last'&&both&&!prior)||((key!=='last'||both||!prior)&&fresh.when>old.when))local[key]=fresh;
      }
    }
    if(d && !answers(read('draft.'+id,{})?.a).some(a=>a.trim()))save('draft.'+id,{a:answers(d.a),help:!!d.help,submitted:Number.isSafeInteger(d.submitted)?d.submitted:undefined});
  }
  for(const note of incoming.notes)if(notes.length<200&&!notes.some(x=>x.title===note.title&&x.text===note.text))notes.push(note);
  attempts=timeline([...incoming.attempts,...attempts],records,db);save('attempts',attempts);
  repairProgress=mergeProgress(repairProgress,incoming.repairProgress);save('repairProgress',repairProgress);
  if(incoming.vocab&&!vocabSession){vocabSession=incoming.vocab;save('vocabSession',vocabSession)}
  if(goals.includes(incoming.goal)&&!read('goal',0)){goal=incoming.goal;save('goal',goal)}
  save('notes',notes);searchNotes=null;incoming=null;persist();restoreDraft();closeDialog();route();toast('已合併備份');
}
function toggleBookmark(id) {
  const rec=records[id]??={};rec.saved=!rec.saved;persist();
  if(screen!=='practice')list();
  toast(rec.saved?'已收藏，可到複習查看':'已取消收藏');
}
function toggleHint(i,fold){
  if(endTime)return;
  steps[i]=fold||steps[i]===2?0:steps[i]+1;
  $('hint'+i).innerHTML=hint(i);
  const btn=main.querySelector('.tip[data-i="'+i+'"]');
  btn.innerHTML=I('lamp',16)+' 提示'+(steps[i]?' '+steps[i]+'/2':'');btn.setAttribute('aria-expanded',steps[i]>0);
}
function refs(){
  if(endTime)return;
  showRefs=!showRefs;
  if(showRefs){draft.help=true;flush()}
  renderResults();
  if(showRefs)$('refs').scrollIntoView({block:'start'});else if(!report)frame();
}
function retry(id){
  const saved=id===q.id?draft.a:answers(read('draft.'+id,{})?.a);
  if(saved.some(a=>a.trim())&&!saved.every((a,i)=>a===records[id]?.last?.a[i])&&!dialog.open){
    openDialog('重新練習',`<p>將清除此組目前的草稿，保留之前的作答紀錄。</p><button data-do="confirmRetry" data-id="${id}" class="btn primary">清除草稿並重練</button>`);return;
  }
  select(id,true);
}
function setGoal(){
  openDialog('每日目標',`<p>每天想練幾組？兩句都送出就算完成，同一天重練同一組只算一次。</p>
    <div class="row">${goals.map(n=>`<button class="pick" data-do="saveGoal" data-i="${n}" aria-pressed="${n===goal}">${n} 組</button>`).join('')}</div>`);
}
function printMenu(){
  const list=screen==='bank'?pool():[q];
  if(!list.length)return toast('請先選擇題目。');
  openDialog('列印空白題本',`<p>只列印中文題目與手寫空格，保留原題號。可在列印時另存 PDF。</p>
    ${screen==='bank'?`<p>目前篩選到 ${list.length} 組，請選擇列印範圍。</p>
      <div class="row">
        <label>從第 <input id="printStart" type="number" min="1" max="${list.length}" value="${page*PAGE+1}"></label>
        <label>到第 <input id="printEnd" type="number" min="1" max="${list.length}" value="${Math.min((page+1)*PAGE,list.length)}"></label>
      </div><p class="bad" id="printError" role="status"></p>`:`<p>#${pad(q.no)}　${esc(q.title)}</p><p>要一次列印多組，可以到「題庫」篩選後列印。</p>`}
    <p class="muted">列印答案會將範圍內的題目標記為已看解答。</p>
    <div class="row"><button class="btn primary" data-do="printNow">${I('print')}列印題目</button>
    <button class="btn outline" data-do="printNow" data-v="answers" ${endTime?'disabled':''}>列印答案</button></div>`);
}
function printNow({v}){
  let list=[q];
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
  const withAnswers=v==='answers'&&!endTime;
  if(withAnswers){
    for(const item of list){
      if(item===q)draft.help=true;
      else{
        const key='draft.'+item.id;
        save(key,{...read(key,{}),help:true});
      }
    }
    flush();
  }
  paper.id='sheet';paper.innerHTML='<h1>譯習室　學測英文中譯英'+(withAnswers?'參考答案':'')+'</h1>'+worksheet(list,withAnswers);
  document.body.append(paper);
  window.addEventListener('afterprint',()=>paper.remove(),{once:true});
  window.print();
}
const actions={
  goal:setGoal,saveGoal:({i})=>{goal=goalValue(Number(i));save('goal',goal);closeDialog();status()},
  print:printMenu,printNow,reload:()=>{flush();if(!storageWarned)location.reload();else settings()},
  inspect,inspectDecide,applyGrade:()=>inspectDecide(),pending:()=>go('pending'),
  accounts,createUser:()=>changeUser(null,true),renameUser:()=>changeUser(null,false),switchUser:({id})=>changeUser(id),
  topicPractice:({id})=>{filters={...emptyFilter(),topic:id};go('bank')},
  close:closeDialog,settings,help,refs,grade:submit,next:()=>advance(),shuffle:()=>advance(true),save:()=>toggleBookmark(q.id),
  timer:timeMenu, start:({i})=>{closeDialog();flush();restoreDraft();endTime=Date.now()+i*60000;save('clock',{id:q.id,end:endTime});practice();tick()},
  tip:({i})=>toggleHint(+i,false),fold:({i})=>toggleHint(+i,true),
  outstanding:()=>{const target=main.querySelector('.uncertain[data-open=true]');target?.scrollIntoView({block:'center'});target?.querySelector('button')?.focus({preventScroll:true})},
  coach:()=>$('coachResult')?.scrollIntoView({block:'start'}),
  reveal:()=>{if(!showRefs)refs();else $('refs')?.scrollIntoView({block:'start'})},
  copyReview,repairStart,repairSaved,repairSubmit,repairQuiz,repairReset,resumeRepair:renderRepair,vocabStart,vocabPick,vocabNext,vocabReset,vocabReview,
  drill:({tag})=>{
    const lesson=db.lessons.get(tag);
    if(!lesson)return;
    drill={lesson,step:0,choices:{}};showDrill();
  },
  drillTip:()=>{
    const l=drill.lesson;
    $('drillHint').innerHTML=`<div class="callout">${esc(l.rule)}${drill.step?`<p class="en">${esc(l.drill.parts[0])} …</p>`:''}</div>`;
    if(drill.step++)$('drillTip').hidden=true;else $('drillTip').textContent='看句首提示';
  },
  drillGrade:()=>gradeDrill(),drillDecide:data=>gradeDrill(data),
  drillEdit:()=>{drill.step=0;drill.part=null;drill.choices={};showDrill(true)},
  lesson:({tag})=>lesson(tag),quiz:({tag,v})=>{
    quickAnswers[tag+(quizPage[tag]||0)]=v;
    refreshQuiz(tag);
  },
  swapQuiz:({tag})=>{quizPage[tag]=1-(quizPage[tag]||0);refreshQuiz(tag)},
  related:({tag})=>{closeDialog();filters={query:db.lessons.get(tag).title,topic:'',level:'',state:''};go('bank')},
  decide:(_,el)=>regrade(el),focus:({i})=>{$('ans'+i).focus();$('ans'+i).scrollIntoView({block:'center'})},
  wrong:()=>{report.autoAdded=false;const r=record();r.review=!r.review;if(r.last?.when===report.when)r.last.autoAdded=false;if(r.review)r.wrong={a:draft.a.slice(),choices:{...choices},tags:report.tags,errors:report.errors,when:Date.now(),score:report.score,help:report.help};persist();renderResults();toast(r.review?'已加入錯題本':'已移出錯題本')},
  master:({id})=>{records[id].review=false;persist();list();toast('已移出錯題本，仍可於紀錄中回顧')},
  previewBank:()=>{previewBank=!previewBank;list();main.querySelector('[data-do=previewBank]').focus({preventScroll:true})},
  reset:()=>{page=0;filters=emptyFilter();history.replaceState(null,'','#bank');bank()},
  category:({v})=>{page=0;filters={...emptyFilter(),kind:v};history.replaceState(null,'','#'+(v==='featured'?'featured':v==='exam'?'exams':'bank'));bank()},
  rubric:()=>{draft.help=true;flush()},
  page:({i})=>{page+=Number(i);screen==='notes'?noteList():list();frame()},
  select:({id})=>{queue=pool().map(x=>x.id);reviewList=screen==='review';if(queue.length===db.sets.length&&!reviewList)queue=[];select(id)},
  all:()=>{queue=[];reviewList=false;go('practice')},jump:({id})=>{queue=[];select(id)},
  past:({id})=>past(id),again:({id})=>{closeDialog();queue=[];retry(id)},retry:()=>retry(q.id),confirmRetry:({id})=>{closeDialog();select(id,true)},
  star:({id})=>toggleBookmark(id),reviewTab:({v})=>{reviewTab=v;page=0;history.replaceState(null,'',v==='pending'?'#pending':'#review');review()},
  keepSentence,noteTab:({v})=>{noteTab=v;page=0;notebook()},add:({i})=>editNote(Number(i)),
  storeNote:({i})=>{
    const note={title:$('nt').value.trim(),text:$('nx').value.trim()};
    if(!note.title||!note.text){$('ntStatus').textContent='請填寫標題與內容。';return}
    if(notes.some((prior,j)=>j!==+i&&prior.title===note.title&&prior.text===note.text)){$('ntStatus').textContent='已經有相同的筆記。';return}
    if(+i<0&&notes.length>=200){$('ntStatus').textContent='已達 200 筆，請先整理筆記。';return}
    if(+i<0)notes.unshift(note);else notes[+i]=note;finishNote();
  },
  deleteNote:({i})=>openDialog('刪除這則筆記？',`<p>${esc(notes[i].title)}</p><button class="btn outline danger" data-do="confirmDelete" data-i="${i}">確認刪除</button>`),
  confirmDelete:({i})=>{notes.splice(+i,1);finishNote()},
  clearSamples:()=>openDialog('重設學習紀錄',`<p>將清除 ${samples.length} 筆用於提醒排序的資料，保留作答、錯題與筆記。</p><button class="btn outline" data-do="confirmClear">確認重設</button>`),
  confirmClear:()=>{samples=[];save('samples',samples);settings()},
  export:backup,import:()=>$('file').click(),merge,
};
document.addEventListener('click',e=>{
  if(e.target.closest('.skip')){e.preventDefault();main.focus();return}
  const el=e.target.closest('[data-do]');
  if(el&&!el.disabled&&db&&Object.hasOwn(actions,el.dataset.do))actions[el.dataset.do](el.dataset,el);
});
main.addEventListener('submit',e=>{
  if(!['customInput','customMark'].includes(e.target.id))return;
  e.preventDefault();
  const data=new FormData(e.target);
  if(e.target.id==='customInput'){
    const rows=[0,1].map(i=>({zh:data.get('zh'+i).trim(),text:data.get('en'+i).trim()}));
    let result;
    try{result=customReview(rows)}
    catch(error){$('customError').textContent=error.message;return}
    customParts=result.parts;
    $('customError').textContent='';
    $('customOutput').innerHTML=customReport(result);
    $('customResult').focus();
    return;
  }
  const scores=customScores(customParts,data);
  const active=scores.filter(s=>s!==null);
  $('customScore').textContent='自評 '+active.reduce((sum,s)=>sum+s,0)+' / '+active.length*4+' 分（'+
    scores.map((s,i)=>s!==null?'第 '+(i+1)+' 句 '+s+' / 4':'').filter(Boolean).join('，')+'）';
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.form?.id==='customInput'){
    $('customError').textContent='';$('customOutput').replaceChildren();customParts=null;
  }else if(el.form?.id==='customMark'){
    $('customScore').textContent='';
  }else if(el.id==='ans0'||el.id==='ans1'){
    const i=+el.id[3];draft.a[i]=el.value;delete draft.submitted;
    if(report||showRefs){report=null;choices={};showRefs=false;renderResults()}
    if(!e.isComposing)preflight(i);
    const count=words(el.value).length;
    $('words'+i).textContent=el.value.length>=700?'已達 700 字元':count+(count===1?' word':' words');
    draftStatus(true);if($('resume')?.childElementCount||draft.help)resumeBar();clearTimeout(writeTimer);writeTimer=setTimeout(flush,320);
  }else if(el.id==='repairAnswer'&&repairSession?.review){
    repairSession.review='';dialog.querySelector('.teacher')?.remove();
  }else if(el.id==='search'){
    if(screen==='bank')filters.query=el.value;else noteQuery=el.value;
    clearTimeout(filterTimer);filterTimer=setTimeout(()=>{page=0;if(screen==='bank')list();if(screen==='notes')noteList()},130);
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(['topic','level','state'].includes(el.id)){filters[el.id]=el.value;page=0;list()}
  if(el.id==='live'){live=el.checked;save('live',live);preflight(0);preflight(1)}
  if(el.id==='learn'){learn=el.checked;save('learn',learn)}
  if(el.id==='large'){save('large',el.checked);font()}
  if(el.id==='theme'){save('theme',el.value||'auto');theme()}
  if(el.id==='file')importFile(el.files[0]);
});
document.addEventListener('keydown',e=>{
  if(dialog.open&&e.target.id==='repairAnswer'&&!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();repairSubmit();return}
  if(dialog.open&&e.target.id==='drillAnswer'&&!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();gradeDrill();return}
  if(!dialog.open && screen==='practice'&& !e.isComposing&&!e.repeat && (e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();submit()}
});
async function init() {
  const data=await Promise.all(files.map(async key=>{
    const r=await fetch('bank/'+key+'.txt');if(!r.ok)throw new Error(key);
    return [key,await r.text()];
  }));
  db=compile(Object.fromEntries(data));
  loadProfile();
  window.addEventListener('hashchange',route);
  window.addEventListener('pagehide',()=>{flush();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();clearTimeout(timer)}else tick()});
  route();
  if('serviceWorker' in navigator) {
    try{
      const prior=navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(prior&&!storageWarned)$('refresh').hidden=false;
      });
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;offline=true;
      if($('offline'))$('offline').textContent='離線可用';
    }catch{/* Practice does not depend on the cache. */}
  }
}
init().catch(e=>{
  console.error(e);
  main.innerHTML='<section class="panel block"><h2>題庫尚未載入</h2><p>請確認網路連線後重新整理。</p><a class="link" href="./">重新載入</a></section>';
});

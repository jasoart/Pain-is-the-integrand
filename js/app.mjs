import {topics,levels,files,compile,filterSets,createIndex} from './data.mjs';
import {grade,words} from './grade.mjs';
import {read,save,warnStorage,answers,cleanNotes,cleanRecords,stats} from './store.mjs';
import {icon as I} from './icons.mjs';
import {ai} from './coach.mjs';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>String(n).padStart(3,'0');
const date=t=>t?new Date(t).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'}):'';
const frame=()=>window.scrollTo(0,0);
const pages=['practice','bank','review','notes'];
const main=$('main'), dialog=$('dialog');
let db,q,records,notes,draft,screen,report,choices={},showRefs=false,steps=[0,0],reviewTab='review',searchNotes,offline=false;
let toastTimer,writeTimer,filterTimer,storageWarned=false,aiTicket=0,coachTag='';
let timer=0,endTime=0,page=0;
let filters={query:'',topic:'',level:'',state:''},noteQuery='',noteTab='all';
let queue=[],quickAnswers={},quizPage={},reviewList=false;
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
  $('redot').hidden=!s.review;
  if($('completion')) $('completion').innerHTML=progress(s);
  if($('saveQ')) {
    const active=!!record().saved;
    $('saveQ').setAttribute('aria-pressed',active);
    $('saveQ').setAttribute('aria-label',active?'取消收藏':'收藏本題');
    $('saveQ').title=$('saveQ').getAttribute('aria-label');
  }
}
function progress(s) {
  return `<div class="between"><h2>練習進度</h2><span class="today">今日 ${s.today} 組</span></div>
    <div class="amount"><b>${s.done}</b> / ${db.sets.length} 組</div>
    <progress value="${s.done}" max="${db.sets.length}" aria-label="練習進度"></progress>
    <img width="360" height="140" src="hills.svg" alt="">`;
}
function flush() {
  clearTimeout(writeTimer);
  if(q&&draft)save('draft.'+q.id,draft);
}
function restoreDraft() {
  const data=read('draft.'+q.id,{});
  draft={a:answers(data?.a),help:!!data?.help};
  choices={};report=null;steps=[0,0];showRefs=false;quickAnswers={};quizPage={};aiTicket++;
}
function select(id,blank=false){
  if(!db.byId.has(id))return;
  flush();stopTimer();q=db.byId.get(id);save('current',id);restoreDraft();
  if(blank || (reviewList && queue.length && record().last && draft.a.every((a,i)=>a===record().last.a[i]))){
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
  if(!pages.includes(screen))screen='practice';
  for(const a of $('nav').children){
    if(a.dataset.page===screen)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  page=0;
  if(screen==='practice')practice();
  if(screen==='bank')bank();
  if(screen==='review')review();
  if(screen==='notes')notebook();
  status();frame();
}
function question(item,i){
  const count=words(draft.a[i]).length;
  return `<section class="sentence">
    <label for="ans${i}" class="prompt"><span>${i+1}</span><span>${item.zh}</span></label>
    <div class="write">
      <textarea autocapitalize="sentences" autocorrect="off" spellcheck="false" autocomplete="off" lang="en" id="ans${i}" maxlength="700" rows="3" placeholder="在這裡輸入英文翻譯…">${esc(draft.a[i])}</textarea>
      <div class="between"><small id="words${i}">${count} ${count===1?'word':'words'}</small>
        <button data-do="tip" data-i="${i}" class="mini tip" aria-expanded="${steps[i]>0}" ${endTime?'disabled':''}>${I('lamp',16)} 提示${steps[i]?' '+steps[i]+'/2':''}</button>
      </div>
    </div><div class="hint" id="hint${i}">${hint(i)}</div>
    </section>`;
}
function hint(i) {
  if(!steps[i]||endTime)return '';
  const item=q.items[i];
  return `<div class="callout"><b>${item.lesson.title}</b><p>${item.lesson.rule}</p>
    ${steps[i]===2?`<p class="en">${esc(item.parts[0])} …</p>`:`<button class="link" data-do="tip" data-i="${i}">看句首提示 ${I('next',15)}</button>`}
    <button class="link right" data-do="fold" data-i="${i}">收起</button></div>`;
}
function timeControls(){
  return `<button class="btn outline" data-do="timer" id="timer" ${endTime?'aria-label="停止計時"':''}>${I('clock')}<span id="clock">${endTime?timeString():'計時練習'}</span>${endTime?I('close',15):''}</button>
    <button class="btn outline" data-do="shuffle">${I('shuffle')}隨機換題</button>`;
}
function practice() {
  main.innerHTML=`<div class="between heading"><div class="row"><h1>中譯英練習</h1><span class="context">學測英文</span></div>
      <div class="row controls">${timeControls()}</div></div>
    ${queue.length?`<div class="between filterbar">${reviewList?'複習清單':'篩選結果'}　${queue.indexOf(q.id)+1} / ${queue.length}<button class="link" data-do="all">退出清單 ${I('close',15)}</button></div>`:''}
    <div class="columns"><div class="left"><article class="paper panel">
      <div class="between paperhead"><div class="row titleline"><span class="qid">#${pad(q.no)}</span><h2>${q.title}</h2></div>
      <button id="saveQ" class="round" data-do="save" aria-label="收藏本題">${I('bookmark',21)}</button></div>
      <div class="meta"><span class="tag">${topics[q.topic]}</span><span class="level lvl${levels.indexOf(q.level)}"><i></i>${q.level}</span><span>${q.source?'原檔示例':'仿擬題'}</span><span>共 8 分</span></div>
      ${q.items.map(question).join('')}
      <div class="actions"><button data-do="refs" class="quiet" ${endTime?'disabled':''} aria-expanded="${showRefs}">${I('book')}參考答案</button>
      <button data-do="next" class="btn outline">下一組 ${I('next',16)}</button>
      <button data-do="grade" class="btn primary" title="Ctrl / ⌘ + Enter">${I('send',18)}送出批改</button></div>
    </article>
    <div id="results"></div></div>
    <aside>
      <section class="panel scenic" id="completion">${progress(stats(records))}</section>
      <section class="panel coach"><div class="row"><span class="spark">${I('sparkle',20)}</span><h2>本機教練</h2>
        <button class="mini connected" data-do="settings" id="aiState">${ai.ready?'AI 就緒':'輕量模式'}</button></div>
        ${endTime?'<p>計時中，完成批改後開放提示與解答。</p>':`<p>本題考點</p>${q.items.map((item,i)=>`<button class="topicline" data-do="lesson" data-tag="${item.lesson.id}"><span>${i+1}</span>${item.lesson.title}${I('next',17)}</button>`).join('')}`}
        <div class="assist" id="advice"></div>
      </section>
      <button class="quiet local" data-do="settings">${I('cloud',17)}<span id="offline">${offline?'離線可用':'本機批改'}</span> · 作答只存於這部裝置</button>
    </aside></div>`;
  status();renderResults();
}
function metadata(q){
  return '<span>'+topics[q.topic]+'　·　'+q.level+'　·　'+q.items[0].lesson.title+'</span>';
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
function stopTimer(){clearTimeout(timer);endTime=0}
function timeMenu(){
  if(endTime){stopTimer();practice();return}
  openDialog('計時練習',`<p>選擇這一組的作答時間。計時期間隱藏提示與解答，時間到會保留草稿，不自動交卷。換題或重新載入會停止計時。</p>
    <div class="row">${[4,6,8].map(n=>`<button data-do="start" data-i="${n}" class="btn ${n===6?'primary':'outline'}">${n} 分鐘</button>`).join('')}</div>`);
}
function references() {
  return `<section class="panel block" id="refs" tabindex="-1">
    <div class="between"><h2>參考答案</h2><button class="round" aria-label="收起參考答案" data-do="refs">${I('close')}</button></div>
    ${q.items.map((x,i)=>`<section class="compare"><h3>第 ${i+1} 句</h3>
      <div class="version">穩健版</div><p class="en" lang="en">${esc(x.basic)}</p>
      <div class="version gold">進階版</div><p class="en" lang="en">${esc(x.advanced)}</p>
      <details><summary>拆解句子與考點</summary>
      <div class="chunks">${x.parts.map((p,k)=>`<div><small>${x.chunks[k]}</small><p lang="en">${esc(p)}</p></div>`).join('')}</div>
      <div class="assist"><b>${x.lesson.title}</b> · ${x.lesson.rule}</div></details></section>`).join('')}
    <p class="muted">能完整傳達原意的其他譯法也可以成立。</p></section>`;
}
function analysis(p,i) {
  if(!p.text)return `<section class="compare"><h3>第 ${i+1} 句尚未作答</h3><button class="link" data-do="focus" data-i="${i}">回去補寫 ${I('arrow')}</button></section>`;
  const corrections=p.marks.map(e=>`<div class="issue">
     <div class="between"><small>第 ${e.pos+1} 字元 · ${e.code}</small><b>${e.waived?'已保留':e.repeat?'同錯免扣':'−0.5'}</b></div>
     <p class="en"><del>${esc(e.orig)||'句尾'}</del> → <strong>${esc(e.fix)}</strong></p>
     <div>${e.why} <button class="link" data-do="decide" data-key="${e.id}" data-v="${e.waived?'':'ok'}">${e.waived?'恢復扣分':'保留原寫法'}</button></div></div>`).join('');
  return `<section class="compare">
    <div class="between"><h3>第 ${i+1} 句</h3><strong>${p.score==null?'待核對':p.score+' / 4'}</strong></div>
    <p class="en answer" lang="en">${esc(p.text)}</p>
    ${p.found.length?`<div class="found">${I('checkring',17)}<span>${p.same?'內容符合參考譯法':'找到相關用詞'} · ${p.found.join('、')}</span></div>`:''}
    ${corrections}
    ${p.minimal!==p.text?`<div class="version">最小修改</div><p class="en" lang="en">${esc(p.minimal)}</p>`:''}
    ${p.zero?'':p.checks.map(c=>`<div class="uncertain"><b>${esc(c.desc)}</b><p>${esc(c.detail)}</p>
      <div class="row">${['ok','miss'].map((v,k)=>`<button class="pick" data-do="decide" data-key="${c.id}" data-v="${c.state===v?'':v}" aria-pressed="${c.state===v}">${k?'漏譯或有誤 −0.5':'意思相符'}</button>`).join('')}</div></div>`).join('')}
    ${p.checks.length?`<button data-do="decide" data-key="${i}z" data-v="${p.zero?'':'miss'}" class="link edit right">${p.zero?'恢復分項核對':'整句未達意，記 0 分'}</button>`:''}
    <button class="link edit" data-do="focus" data-i="${i}">${I('pen',15)}修改第 ${i+1} 句</button>
  </section>`;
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
  if($('micro')&&report&&(coachTag||report.tags[0])===tag)$('micro').innerHTML=micro(l);
}
function nextPractice(lesson){
  const key=lesson.id;
  const candidates=db.sets.filter(x=>x!==q&&x.items.some(item=>item.lesson.id===key));
  const next=candidates.find(x=>!records[x.id]?.done)||candidates[0];
  if(!next)return '';
  return `<div class="follow"><small>同考點再練 · ${lesson.title}</small><button class="link" data-do="jump" data-id="${next.id}">#${pad(next.no)} ${next.title} ${I('arrow',16)}</button></div>`;
}
function coachPanel() {
  const lesson=db.lessons.get(coachTag||report.tags[0]);
  const counts=new Map();
  for (const p of report.parts) for(const e of p.marks) if(e.cost)counts.set(e.tag,(counts.get(e.tag)||0)+1);
  const tags=report.tags.slice(0,3);
  return `<div class="between"><h2>${I('sparkle')} 本機教練</h2><small id="aiNote">${coachTag?'AI 選題':'依本次作答'}</small></div>
   ${counts.size?`<p>${[...counts].map(([t,n])=>db.lessons.get(t).title+' × '+n).join('　')}</p>`:''}
   <div class="assist"><b>${lesson.title}</b><p>${lesson.rule}</p></div>
   <div class="row sources"><small>考點來源</small>${tags.map(t=>`<button class="link" data-do="lesson" data-tag="${t}">${db.lessons.get(t).title}</button>`).join('')}</div>
   <div id="micro">${micro(lesson)}</div>${nextPractice(lesson)}
   ${ai.ready&&tags.length>1?'<button class="link" data-do="choose" id="choose">用本機 AI 再選考點</button>':''}`;
}
function renderResults() {
  const out=$('results');if(!out)return;
  let result='';
  if($('advice'))$('advice').textContent=report?(report.missing?'逐項核對尚未辨識的內容，同義譯法可保留。':'已完成批改，可以用考點快練複習本次考點。'):'先找出每句的主詞和動詞，再補上時間、地點或原因。';
  if(report){
    const r=report, review=record().review;
    result=`<section class="panel block" id="grade" tabindex="-1">
      <div class="between"><h2>${r.full?'雙句批改':'單句練習'}</h2>
      <button data-do="wrong" class="mini" aria-pressed="${!!review}">${I(review?'check':'plus',15)}${review?'已加入錯題':'加入錯題'}</button></div>
      <div class="score" role="status">${r.missing?`<b>${r.missing}</b> 處待核對`:`<b>${r.score}</b> / ${r.max} 分`}<small>${report.help?'已看解答 · ':''}練習估分</small></div>
      <p class="muted">${r.missing?'同義改寫不扣分。請逐項核對原意、時態與語序，確認後才會顯示估分。':'本機能辨識部分常見錯誤，仍需自行確認整句語意與文法。'}${r.full?'':'單句不計入完成組數。'}</p>
      ${r.parts.map(analysis).join('')}
      <div class="row"><button class="btn outline" data-do="retry">${I('redo')}重新練習</button><button class="btn primary" data-do="next">下一組 ${I('arrow')}</button></div>
    </section><section id="coachResult" class="panel block">${coachPanel()}</section>`;
  }
  out.innerHTML=result+(showRefs?references():'');
  if(report&&!showRefs)out.insertAdjacentHTML('beforeend','<button data-do="refs" class="btn outline wide">'+I('book')+'看雙版本解答</button>');
  const button=main.querySelector('.actions [data-do="refs"]');
  if(button)button.setAttribute('aria-expanded',showRefs);
}
function saveResult(recheck=false){
  const rec=record(),r=report;
  const entry={a:draft.a.slice(),choices:{...choices},when:Date.now(),score:r.score,tags:r.tags.slice(0,8),help:report.help};
  if(r.full || !rec.done)rec.last=entry;
  if(r.full) rec.done=true;
  const error=r.parts.some(p=>p.zero||p.marks.some(m=>m.cost)||p.checks.some(c=>c.cost));
  if(error){
    if(!rec.review)report.autoAdded=true;
    rec.review=true;rec.wrong=entry;
  }else if(recheck && report.autoAdded){
    rec.review=false;delete rec.wrong;report.autoAdded=false;
  }
  persist();
}
function submit(){
  if(!draft.a.some(a=>a.trim())){toast('先寫下你的英文翻譯。');$('ans0').focus();return}
  if(draft.a.some(a=>a.trim()&&!/[a-z]/i.test(a))){toast('請使用英文作答。');return}
  if(endTime){stopTimer();practice()}
  document.activeElement.blur();flush();
  report=grade(q,draft.a,choices);report.help=draft.help;coachTag='';aiTicket++;
  saveResult();renderResults();
  $('grade').focus({preventScroll:true});$('grade').scrollIntoView({block:'start'});
  if(ai.ready)choose();
}
async function choose(){
  const ids=report?.tags.slice(0,3);
  if(!ids || ids.length<2||!ai.ready)return;
  const ticket=++aiTicket;
  const candidates=ids.map(t=>db.lessons.get(t));
  if($('aiNote'))$('aiNote').textContent='AI 選題中…';
  if($('choose'))$('choose').disabled=true;
  // The model sees only topic IDs, counts and authored rules. It cannot see or rewrite student data.
  const evidence=candidates.map(l=>({title:l.title,rule:l.rule.slice(0,58),errors:report.parts.flatMap(p=>p.marks).filter(m=>m.tag===l.id&&m.cost).length,topic:q.items.some(x=>x.lesson.id===l.id)}));
  const index=await ai.rank(evidence);
  if(ticket!==aiTicket || !$('coachResult'))return;
  coachTag=index>=0?ids[index]:'';
  $('coachResult').innerHTML=coachPanel();
}
function regrade(el) {
  const top=el.getBoundingClientRect().top,key=el.dataset.key;
  if(el.dataset.v)choices[key]=el.dataset.v;else delete choices[key];
  const {help,autoAdded}=report;report=grade(q,draft.a,choices);Object.assign(report,{help,autoAdded});coachTag='';aiTicket++;
  saveResult(true);renderResults();
  const replace=main.querySelector('[data-key="'+key+'"]');
  if(replace)window.scrollBy(0,replace.getBoundingClientRect().top-top);
  if(!report.missing)toast('本次估分 '+report.score+' / '+report.max);
}
const PAGE=12;
function selectHtml(id,title,opts,value) {
  return `<select id="${id}" aria-label="${title}"><option value="">${title}</option>${Object.entries(opts).map(([k,v])=>`<option value="${k}" ${value===k?'selected':''}>${v}</option>`).join('')}</select>`;
}
function searchBox(query,placeholder) {
  return `<label class="search">${I('search')}<input type="search" aria-label="搜尋" id="search" maxlength="80" value="${esc(query)}" placeholder="${placeholder}"></label>`;
}
function bank(){
  main.innerHTML=`<div class="between heading"><h1>練習題庫</h1><button class="btn outline" data-do="reset">清除篩選</button></div>
    <div class="filter">${searchBox(filters.query,'搜尋題號、單字或考點')}
    ${selectHtml('topic','全部主題',topics,filters.topic)}
    ${selectHtml('level','全部難度',Object.fromEntries(levels.map(l=>[l,l])),filters.level)}
    ${selectHtml('state','全部狀態',{new:'未完成',done:'已完成',saved:'收藏',review:'錯題'},filters.state)}</div>
    <div id="list"></div>`;list();
}
function tabs(items,active,action){
  return `<div class="row tabs">${Object.entries(items).map(([k,v])=>`<button class="pick" data-do="${action}" data-v="${k}" aria-pressed="${active===k}">${v}</button>`).join('')}</div>`;
}
function review(){
  const s=stats(records);
  main.innerHTML=`<div class="between heading"><h1>複習紀錄</h1><button data-do="help" class="quiet">估分說明 ${I('help',17)}</button></div>
  <div class="panel counters">${[[s.today,'今天完成'],[s.done,'累計完成'],[s.average,'獨立作答均分 / 8'],[s.review,'待複習']].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
  ${tabs({review:'錯題本',saved:'我的收藏',last:'作答紀錄'},reviewTab,'reviewTab')}<div id="list"></div>`;
  list();
}
function pool(){
  if(screen==='bank')return filterSets(db.sets,filters.query,filters.topic,filters.level,filters.state,records);
  return db.sets.filter(x=>records[x.id]?.[reviewTab]).sort((a,b)=>(records[b.id]?.last?.when||0)-(records[a.id]?.last?.when||0));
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
      <button data-do="select" data-id="${x.id}" class="opener">
      <span class="qid">#${pad(x.no)}</span><span class="listname"><b>${x.title}</b><small>${metadata(x)} ${x.source?' · 原檔':''}</small></span>
      ${reviewing&&entry?`<small>${date(entry.when)}<br>${entry.score==null?'待確認':entry.score+' / '+(entry.a.every(a=>a.trim())?8:4)}</small>`:r.done?`<span class="good">${I('checkring',18)}</span>`:''}</button>
      ${reviewing&&entry?`<button data-do="past" data-id="${x.id}" class="mini">回顧</button>`:''}
      <button data-do="${reviewing&&reviewTab==='review'?'master':'star'}" data-id="${x.id}" class="round" title="${reviewing&&reviewTab==='review'?'已掌握':'切換收藏'}" aria-label="${reviewing&&reviewTab==='review'?'從錯題本移除':'切換收藏'}" aria-pressed="${reviewing&&reviewTab==='review'?false:!!r.saved}">${I(reviewing&&reviewTab==='review'?'check':'bookmark')}</button></section>`;
  }).join('');
  $('list').innerHTML=`<div class="between listhead"><span role="status">共 ${items.length} 組</span>
    ${rows?`<button class="link" data-do="select" data-id="${items[0].id}">${reviewing?'開始複習':'從這裡開始'} ${I('arrow')}</button>`:''}</div>
    <div class="panel">${rows||`<div class="empty">${I('book',30)}<p>${!reviewing?'找不到符合的題目，試試縮短關鍵字。':reviewTab==='review'?'還沒有待複習的題目。批改時可加入錯題本。':reviewTab==='saved'?'按下題目旁的書籤即可收藏。':'完成批改後，這裡會保留每組最近一次的作答。'}</p><a href="#practice" class="link">回到練習 ${I('arrow')}</a></div>`}</div>${paginate(items.length)}`;
}
function past(id){
  const data=records[id], entry=reviewTab==='review'?data.wrong??data.last:data.last;
  const item=db.byId.get(id), result=grade(item,entry.a,entry.choices);
  openDialog(item.title,`<p>${date(entry.when)} · ${entry.help?'曾查看解答':'未查看解答'} · ${result.score==null?'待核對':result.score+' / '+result.max}</p>${item.items.map((x,i)=>{
    const p=result.parts[i];return `<div class="compare"><b>${x.zh}</b><p class="en answer">${esc(p.text)||'未作答'}</p>
    ${p.minimal!==p.text?`<div class="version">最小修改</div><p class="en">${esc(p.minimal)}</p>`:''}
    ${p.marks.filter(e=>!e.waived).map(e=>`<p>${e.code} · ${e.why}</p>`).join('')}
    ${p.zero?'<p>整句未達意</p>':p.checks.filter(e=>e.state!=='ok').map(e=>`<p>${e.state?'已標記':'待確認'} · ${esc(e.desc)}</p>`).join('')}
    <div class="version">穩健版</div><p class="en">${esc(x.basic)}</p><div class="version gold">進階版</div><p class="en">${esc(x.advanced)}</p></div>`;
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
    ...[...db.lessons.values()].map(l=>({title:l.title,text:l.rule+' '+l.example,kind:'lesson',l})),
    ...db.sets.flatMap(x=>x.items.map(item=>({title:item.zh,text:item.basic+' '+item.advanced,kind:'phrase',item,q:x})))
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
      ${n.kind==='phrase'?`<p class="en">${esc(n.item.basic)}</p><p class="en">${esc(n.item.advanced)}</p>`:n.kind==='lesson'?`<p>${n.l.rule}</p><p class="en">${esc(n.l.example)}</p>`:`<p class="preserve">${esc(n.text)}</p>`}
      ${controls}</details>`;
  }).join('');
  $('list').innerHTML=`<div class="listhead" role="status">共 ${results.length} 筆</div><div class="panel">${cards||'<div class="empty">還沒有符合的筆記。</div>'}</div>${paginate(results.length)}`;
}
function editNote(i){
  const note=notes[i];
  openDialog(note?'編輯筆記':'新增筆記',`<label class="field">標題<input id="nt" maxlength="60" value="${esc(note?.title||'')}" placeholder="例如，容易混淆的動詞"></label>
  <label class="field">內容<textarea id="nx" maxlength="1600" rows="6" placeholder="記下例句或老師的提醒…">${esc(note?.text||'')}</textarea></label>
  <p class="muted">筆記只參與本機搜尋，不會更動批改規則。</p><div class="between">
  <button class="btn primary" data-do="storeNote" data-i="${note?i:-1}">儲存</button>
  ${note?`<button class="quiet danger" data-do="deleteNote" data-i="${i}">刪除筆記</button>`:''}</div><small id="ntStatus"></small>`);
}
function finishNote(){
  save('notes',notes);searchNotes=null;noteQuery='';noteTab='mine';page=0;closeDialog();notebook();
}
function lesson(tag){
  const l=db.lessons.get(tag);if(!l)return;
  openDialog(l.title,`<p>${l.rule}</p>
  <div id="lessonQuiz">${micro(l)}</div>
  ${db.sets.some(s=>s.items.some(x=>x.lesson.id===tag))?`<button data-do="related" data-tag="${tag}" class="link">搜尋相關題目 ${I('arrow')}</button>`:''}`);
}
function help(){
  openDialog('使用說明',`<h3>先試著寫兩句</h3><p>每組包含兩句相關的中文。可以只批改一句，完成兩句才計入組數。鍵盤可用 Ctrl 或 ⌘ 加 Enter 送出。換題會保留草稿。</p>
    <h3>怎麼看估分</h3><p>每句 4 分，明確錯誤每處扣 0.5 分，最低 0 分。同組同字同錯只扣一次。系統比對兩版譯文、常見拼法和部分文法規則，無法完整理解自由翻譯。</p>
    <p>遇到未辨識的說法，先核對語意、時態和句型。正確改寫請選「意思相符」，誤判可選「保留原寫法」。重疊的同一處漏譯只需標一次。估分供自我練習，並非正式閱卷結果。</p>
    <h3>進度與複習</h3><p>每組保留最近一次雙句作答與最近一次錯題。確認扣分會加入錯題本，已掌握時按勾移除。均分只採計已核對且作答前未查看解答的完整組別，各組計一次。查看提示不影響紀錄。</p>
    <h3>題目來源</h3><p>120 組自編仿擬題，另有 2 組沿用原始檔案的中文示例。兩版譯文與考點均供學習參考，並非官方解答。</p>`);
}
function aiStatus() {
  if($('aiState'))$('aiState').textContent=ai.ready?'AI 就緒':'輕量模式';
  if($('aiStatus'))$('aiStatus').textContent=ai.message;
  if($('model'))$('model').textContent=ai.running?(ai.ready?'卸載並釋放記憶體':'取消載入'):'選用 Qwen 0.5B';
}
function settings(){
  openDialog('設定',`<div class="between setting"><label for="theme">外觀</label>${selectHtml('theme','跟隨系統',{light:'淺色',dark:'深色'},read('theme','auto'))}</div>
  <label class="between setting">加大題目與作答文字<input type="checkbox" id="large" ${read('large',false)?'checked':''}></label>
  <h3>本機教練</h3><p>預設使用離線規則與本機教材，手機建議維持輕量模式。作答和筆記不會上傳。</p>
  <details><summary>選用進階模型</summary>
    <p>使用 WebGPU 載入 Qwen2.5 0.5B。首次會從外部下載數百 MB，運作期間需要額外記憶體。僅在有多個候選考點時，依題目類型和錯誤次數選擇練習，不生成答案或更改分數。閒置後會停止運作。</p>
    <button class="btn outline" id="model" data-do="model">選用 Qwen 0.5B</button>
    <p id="aiStatus" role="status"></p></details>
  <h3>學習資料</h3><p>資料儲存在本機瀏覽器中。清除網站資料或更換裝置前請先匯出，備份包含作答、收藏、筆記與草稿。</p>
  <div class="row"><button class="btn outline" data-do="export">${I('download')}匯出備份</button>
  <button class="btn outline" data-do="import">匯入備份</button><input type="file" id="file" accept=".json,application/json" hidden></div>
  <small id="importInfo"></small>`);
  aiStatus();
}
function backup() {
  flush();
  const drafts={};
  for(const x of db.sets) {
    const d=read('draft.'+x.id,null);
    if(d?.a?.some?.(a=>a))drafts[x.id]=d;
  }
  const blob=new Blob([JSON.stringify({app:'yixi/1',records,notes,drafts})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='yixi-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
let incoming;
async function importFile(file){
  if(!file)return;
  try {
    if(file.size>4e6)throw Error();
    const data=JSON.parse(await file.text());
    if(data?.app!=='yixi/1'||!data.records||!Array.isArray(data.notes))throw Error();
    incoming={records:cleanRecords(data.records,db),notes:cleanNotes(data.notes),drafts:data.drafts};
    openDialog('合併備份',`<p>讀到 ${Object.keys(incoming.records).length} 組紀錄、${incoming.notes.length} 筆筆記。重複作答保留較新版本，收藏和錯題合併，保留本機已有的草稿。筆記上限 200 筆。</p><button class="btn primary" data-do="merge">確認合併</button>`);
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
    if(d && !answers(read('draft.'+id,{})?.a).some(a=>a.trim()))save('draft.'+id,{a:answers(d.a),help:!!d.help});
  }
  for(const note of incoming.notes)if(notes.length<200&&!notes.some(x=>x.title===note.title&&x.text===note.text))notes.push(note);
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
const actions={
  close:closeDialog,settings,help,refs,grade:submit,next:()=>advance(),shuffle:()=>advance(true),save:()=>toggleBookmark(q.id),
  timer:timeMenu, start:({i})=>{closeDialog();flush();restoreDraft();endTime=Date.now()+i*60000;practice();tick()},
  tip:({i})=>toggleHint(+i,false),fold:({i})=>toggleHint(+i,true),
  lesson:({tag})=>lesson(tag),quiz:({tag,v})=>{
    quickAnswers[tag+(quizPage[tag]||0)]=v;
    refreshQuiz(tag);
  },
  swapQuiz:({tag})=>{quizPage[tag]=1-(quizPage[tag]||0);refreshQuiz(tag)},
  related:({tag})=>{closeDialog();filters={query:db.lessons.get(tag).title,topic:'',level:'',state:''};go('bank')},
  decide:(_,el)=>regrade(el),focus:({i})=>{$('ans'+i).focus();$('ans'+i).scrollIntoView({block:'center'})},
  wrong:()=>{report.autoAdded=false;const r=record();r.review=!r.review;if(r.review)r.wrong={a:draft.a.slice(),choices:{...choices},tags:report.tags,when:Date.now(),score:report.score,help:report.help};persist();renderResults();toast(r.review?'已加入錯題本':'已移出錯題本')},
  master:({id})=>{records[id].review=false;persist();list();toast('已移出錯題本，仍可於紀錄中回顧')},
  reset:()=>{page=0;filters={query:'',topic:'',level:'',state:''};bank()},
  page:({i})=>{page+=Number(i);screen==='notes'?noteList():list();frame()},
  select:({id})=>{queue=pool().map(x=>x.id);reviewList=screen==='review';if(queue.length===db.sets.length&&!reviewList)queue=[];select(id)},
  all:()=>{queue=[];practice()},jump:({id})=>{queue=[];select(id)},
  past:({id})=>past(id),again:({id})=>{closeDialog();queue=[];retry(id)},retry:()=>retry(q.id),confirmRetry:({id})=>{closeDialog();select(id,true)},
  star:({id})=>toggleBookmark(id),reviewTab:({v})=>{reviewTab=v;page=0;review()},
  noteTab:({v})=>{noteTab=v;page=0;notebook()},add:({i})=>editNote(Number(i)),
  storeNote:({i})=>{
    const note={title:$('nt').value.trim(),text:$('nx').value.trim()};
    if(!note.title||!note.text){$('ntStatus').textContent='請填寫標題與內容。';return}
    if(+i<0&&notes.length>=200){$('ntStatus').textContent='已達 200 筆，請先整理筆記。';return}
    if(+i<0)notes.unshift(note);else notes[+i]=note;finishNote();
  },
  deleteNote:({i})=>openDialog('刪除這則筆記？',`<p>${esc(notes[i].title)}</p><button class="btn outline danger" data-do="confirmDelete" data-i="${i}">確認刪除</button>`),
  confirmDelete:({i})=>{notes.splice(+i,1);finishNote()},
  export:backup,import:()=>$('file').click(),merge,
  model:()=>{if(ai.running)ai.stop();else ai.start()},choose
};
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(el&&!el.disabled && typeof actions[el.dataset.do]==='function')actions[el.dataset.do](el.dataset,el);
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='ans0'||el.id==='ans1'){
    const i=+el.id[3];draft.a[i]=el.value;
    if(report||showRefs){report=null;choices={};showRefs=false;aiTicket++;renderResults()}
    const count=words(el.value).length;
    $('words'+i).textContent=el.value.length>=700?'已達 700 字元':count+(count===1?' word':' words');
    clearTimeout(writeTimer);writeTimer=setTimeout(flush,320);
  }else if(el.id==='search'){
    if(screen==='bank')filters.query=el.value;else noteQuery=el.value;
    clearTimeout(filterTimer);filterTimer=setTimeout(()=>{page=0;if(screen==='bank')list();if(screen==='notes')noteList()},130);
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(['topic','level','state'].includes(el.id)){filters[el.id]=el.value;page=0;list()}
  if(el.id==='large'){save('large',el.checked);font()}
  if(el.id==='theme'){save('theme',el.value||'auto');theme()}
  if(el.id==='file')importFile(el.files[0]);
});
document.addEventListener('keydown',e=>{
  if(!dialog.open && screen==='practice'&& !e.isComposing && (e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();submit()}
});
async function init() {
  const data=await Promise.all(files.map(async key=>{
    const r=await fetch('bank/'+key+'.txt');if(!r.ok)throw new Error(key);
    return [key,await r.text()];
  }));
  db=compile(Object.fromEntries(data));
  records=cleanRecords(read('records',{}),db);notes=cleanNotes(read('notes',[]));
  q=db.byId.get(read('current',''))||db.sets[0];restoreDraft();
  ai.onChange=aiStatus;
  window.addEventListener('hashchange',route);
  window.addEventListener('pagehide',()=>{flush();if(ai.running)ai.stop()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();clearTimeout(timer)}else tick()});
  route();
  if('serviceWorker' in navigator) {
    try{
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

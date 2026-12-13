import {icon as I} from './icons.mjs';
import {reviewHint} from './inference.mjs';
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function examStrip(sets,current,records){
  return `<div class="examStrip">
    <a class="link" href="#exams">${I('book',17)} 歷屆原題</a>
    <div class="years">${sets.filter(x=>x.exam).map(x=>
      `<a href="#exam-${x.year}" aria-label="練習 ${x.year} 學測${records[x.id]?.done?'，已完成':''}" ${x===current?'aria-current="true"':''}>${x.year}${records[x.id]?.done?'<i></i>':''}</a>`).join('')}</div>
  </div>`;
}
export function sourceLinks(q) {
  if(!q.exam)return '';
  return `<div class="official"><b>大考中心 · ${q.year} 學年度</b>
    <a href="${q.exam.paper}#page=12" target="_blank" rel="noopener noreferrer">試卷 ↗</a>
    <a href="${q.exam.rubric}#page=2" target="_blank" rel="noopener noreferrer" data-do="rubric">評分原則 ↗</a></div>`;
}
export function contrast(lesson){
  const {bad,fix,why}=lesson.contrast;
  return `<div class="assist contrast"><b>常見錯法與修正</b>
    <p lang="en"><del>${esc(bad)}</del> → <strong>${esc(fix)}</strong></p>
    <p>${esc(why)}</p></div>`;
}
export function versions(x){
  return `<div class="version">穩健版</div><p class="en" lang="en">${esc(x.basic)}</p>
    <div class="version gold">進階版</div><p class="en" lang="en">${esc(x.advanced)}</p>`;
}
export function points(x){
  const {from,to}=x.alternative;
  return `<div class="assist points"><b>解題重點 · ${esc(x.lesson.title)}</b>
    <p>${esc(x.note)}</p>
    <p><strong>換個說法</strong>　這句的 <span lang="en">${esc(from)}</span> 也能寫成 <span lang="en">${esc(to)}</span>。</p>
    <details><summary>看替換後的完整句子</summary><p class="en" lang="en">${esc(x.alternative.sentence)}</p></details>
  </div>`;
}
export function references(q) {
  return `<section class="panel block" id="refs" tabindex="-1">
    <div class="between"><h2>參考答案</h2><button class="round" aria-label="收起參考答案" data-do="refs">${I('close')}</button></div>
    <small>本站示範譯法 · 其他達意、通順的寫法也可以成立。</small>
    ${q.items.map((x,i)=>`<section class="compare"><h3>第 ${i+1} 句</h3>
      <p class="muted">${esc(x.zh)}</p>${versions(x)}${points(x)}
      <details><summary>拆解句子與常見錯法</summary>
      <div class="chunks">${x.parts.map((p,k)=>`<div><small>${esc(x.chunks[k])}</small><p lang="en">${esc(p)}</p></div>`).join('')}</div>
      <p>${esc(x.lesson.rule)}</p>${contrast(x.lesson)}
      <button class="link edit" data-do="lesson" data-tag="${x.lesson.id}">練習這個考點 ${I('next',15)}</button></details></section>`).join('')}
    ${sourceLinks(q)}</section>`;
}

function costLabel(e,p){
  if(e.waived)return '已保留';
  if(p.zero)return '整句已記 0 分';
  if(e.repeat)return '同錯免扣';
  if(e.capped)return '已扣滿';
  return '−'+e.cost;
}
function correction(e,p,action){
  return `<div class="issue">
    <div class="between"><small>第 ${e.pos+1} 字元 · ${e.code}</small><b>${costLabel(e,p)}</b></div>
    <p class="en"><del>${esc(e.orig)||'句尾'}</del> → <strong>${esc(e.fix)}</strong></p>
    <div>${esc(e.why)} ${p.zero?'':`<button class="link" data-do="${action}" data-key="${e.id}" data-v="${e.waived?'':'ok'}">${e.waived?'恢復扣分':'保留原寫法'}</button>`}</div></div>`;
}
function check(c,p,hints,first,action){
  const hint=hints?.[c.id];
  return `<div class="uncertain">
    <div class="between"><small>${c.code} · ${c.state==='ok'?'已確認達意':c.state?'已確認有誤':first?'優先核對':'待核對'}</small>
      <b>${c.state==='miss'?costLabel(c,p):''}</b></div>
    <b>${esc(c.desc)}</b>
    <p>${c.code==='M1'&&!c.desc.startsWith('核對')?'可對照這段譯法　':''}${esc(c.detail)}</p>
    <div class="aiHint" id="${action==='decide'?'ai':'drillAi'}-${c.id}">${hint!=null&&!c.state?'Gemini 建議 · '+esc(reviewHint(hint,c)):''}</div>
    <div class="row">${['ok','miss'].map((v,k)=>`<button class="pick" data-do="${action}" data-key="${c.id}" data-v="${c.state===v?'':v}" aria-pressed="${c.state===v}">${k?'漏譯或有誤':'意思相符'}</button>`).join('')}</div></div>`;
}
export function analysis(p,i,hints,drill=false){
  if(!p.text)return `<section class="compare"><h3>第 ${i+1} 句尚未作答</h3><button class="link" data-do="focus" data-i="${i}">回去補寫 ${I('arrow')}</button></section>`;
  const first=p.checks.find(c=>!c.state);
  const action=drill?'drillDecide':'decide';
  const labels=[p.strength,!p.zero&&!p.same&&p.found.length?'找到相關用詞 · '+p.found.join('、'):''].filter(Boolean);
  return `<section class="compare">
    <div class="between"><h3>${drill?'單句批改':'第 '+(i+1)+' 句'}</h3><strong>${p.score==null?'待核對':p.score+' / 4'}</strong></div>
    <p class="en answer" lang="en">${esc(p.text)}</p>
    <div class="aiHint" id="${drill?'drillAi':'ai'}-${i}whole">${hints?.[i+'whole']!=null?'Gemini 複核 · '+esc(reviewHint(hints[i+'whole'])):''}</div>
    ${labels[0]?`<div class="found">${I('checkring',17)}<span>${esc(labels[0])}</span></div>`:''}
    ${p.score!=null&&p.deduction&&!p.zero?`<p class="muted">4 − ${p.deduction*2} × 0.5 ＝ ${p.score} 分</p>`:''}
    ${p.zero?'<p class="bad">整句未達意 · 已自行記為 0 分</p>':''}
    ${p.zero?'':p.checks.map(c=>check(c,p,hints,c===first&&p.missing>1,action)).join('')}
    ${p.marks.map(e=>correction(e,p,action)).join('')}
    ${!p.zero&&p.minimal!==p.text?`<div class="version">最小修改</div><p class="en" lang="en">${esc(p.minimal)}</p>${p.checks.some(c=>c.state!=='ok')?'<small>僅列可定位的修正，另請檢查上方語意。</small>':''}`:''}
    ${p.checks.length?`<button data-do="${action}" data-key="${i}z" data-v="${p.zero?'':'miss'}" class="link edit">${p.zero?'恢復分項核對':'整句未達意，記 0 分'}</button>`:''}
    ${drill?'':`<button class="link edit" data-do="focus" data-i="${i}">${I('pen',15)}修改第 ${i+1} 句</button>`}
  </section>`;
}

// Standalone writing practice has its own controls and never writes to the
// two-sentence report or the learner's stored grades.
export function drillView(lesson,part,review){
  const item=lesson.drill;
  return `<p class="muted">仿擬題 · 單句練習，不計入均分</p>
    <div class="drillPrompt">${esc(item.zh)}</div>
    ${part?`<button class="btn outline wide" data-do="drillGemini">${I("sparkle",16)}用 Gemini 批改</button>
      ${geminiSummary(review)}${analysis(part,0,review?.hints,true)}
      ${versions(item)}${contrast(lesson)}
      <button class="btn outline wide" data-do="drillEdit">${I('pen',16)}再寫一次</button>`:
      `<textarea id="drillAnswer" rows="3" lang="en" maxlength="700" aria-label="單句英譯" placeholder="試著翻成英文…" autocorrect="off" spellcheck="false"></textarea>
      <p class="bad" id="drillError" role="status"></p>
      <div class="between"><button class="link" data-do="drillTip" id="drillTip">${I('lamp',16)}給我提示</button>
      <button class="btn primary" data-do="drillGrade">批改這一句</button></div>
      <div id="drillHint" role="status"></div>`}`;
}

// Plain text preview. Copying requires a separate click. No network request.
export function reviewText(q,parts){
  const rows=[
    '@學測中譯英名師 請按學測中譯英標準批改我有作答的句子，保留達意的改寫。請逐處解釋扣分、示範最小修改，並給我一題同考點的單句練習。',
    q.label+' · '+q.title
  ];
  q.items.forEach((item,i)=>{
    rows.push('','第 '+(i+1)+' 句　'+item.zh,'我的譯文　'+(parts[i].text||'（尚未作答）'));
    if(!parts[i].text)return;
    const targets=parts[i].checks.filter(c=>!c.state).map(c=>c.desc);
    if(targets.length)rows.push('我想核對　'+targets.join('、'));
  });
  return rows.join('\n');
}

export function geminiSummary(review){
  if(!review)return '';
  return `<div class="assist" role="status"><b>${esc(review.estimate||'已載入 Gemini 建議')}</b>
    <p>依貼回的內容整理，僅供比對。保留本機估分與個人紀錄。</p></div>`;
}

import {html,raw,esc} from './html.mjs';
export {esc};
import {diagnosis,repairId} from './remediation.mjs';
import {icon as I} from './icons.mjs';
export function examStrip(sets,current,records){
  return `<div class="examStrip">
    <a class="link" href="#exams">${I('book',19)} 歷屆原題 ${I('next',16)}</a>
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
export function freeVersions(template,more=[]){
 if(!template)return '';
 const matches=[...template.matchAll(/\[([^\]]+)\]/g)];
 const lines=matches.reduce((lines,m)=>lines.flatMap(line=>m[1].split('|').map(x=>line.replace(m[0],x))).slice(0,8),[template]);
 lines.push(...more);
 return html`<details class="free"><summary>自由譯法 · ${lines.length} 種說法</summary>${raw(lines.map(line=>html`<p class="en" lang="en">${line}</p>`).join(''))}</details>`;
}
export function versions(x){
  return `<div class="version">穩健版</div><p class="en" lang="en">${esc(x.basic)}</p>
    <div class="version gold">進階版</div><p class="en" lang="en">${esc(x.advanced)}</p>${freeVersions(x.free,x.more)}`;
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
      <details><summary>按意群練習回想</summary>
      <p class="muted">試著口譯每一段，再點中文核對穩健版的寫法。</p>
      <div class="chunks">${x.parts.map((p,k)=>`<details><summary>${esc(x.chunks[k])}</summary><p class="en" lang="en">${esc(p)}</p></details>`).join('')}</div>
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
  const d=diagnosis(e);
  return `<div class="issue">
    <div class="between"><small>第 ${e.pos+1} 字元 · ${esc(e.teacherCode||e.code)}</small><b>${costLabel(e,p)}</b></div>
    <p class="en"><del>${esc(e.orig)||'句尾'}</del> → <strong>${esc(e.fix)}</strong></p>
    <p><strong>${esc(d.title)}：</strong>${esc(e.why)}</p>
    <details><summary>為什麼錯？如何避免？</summary><p>${esc(d.rule)}</p><p>${esc(d.tip)}</p><p>本處修正：<span lang="en">${esc(e.orig)||'（缺漏）'} → ${esc(e.fix)||'（刪除）'}</span></p></details>
    ${action==='decide'&&!e.waived&&!p.zero&&(e.cost||e.repeat)?`<button class="btn outline" data-do="repairStart" data-i="${e.id[0]}" data-key="${esc(repairId(e))}">針對這個錯誤再練</button>`:''}
    <div>${p.zero?'':`<button class="link" data-do="${action}" data-key="${e.id}" data-v="${e.waived?'':'ok'}">${e.waived?'恢復扣分':'保留原寫法'}</button>`}</div></div>`;
}
function check(c,p,hints,first,action){
  const spelling=c.teacherCode==='SP';
  const labels=spelling?['保留原字','確認拼錯（−0.5）']:[c.teacherCode==='M'?'意思相符':'保留寫法','一般錯誤（−0.5）','整段漏譯（−1）'];
  return `<div class="uncertain" data-open="${!c.state}">
    <div class="between"><small>${Number.isInteger(c.pos)?'第 '+(c.pos+1)+' 字元 · ':''}${esc(c.teacherCode||c.code)} · ${c.state==='ok'?'已確認保留':c.state?'已確認有誤':first?'優先核對':'待核對'}</small>
      <b>${['miss','major'].includes(c.state)?costLabel(c,p):!c.state?(c.estimateCost?'暫扣 '+c.estimateCost:'暫不扣'):''}</b></div>
    <b>${esc(c.desc)}</b>
    <p>${c.code==='M1'&&!c.desc.startsWith('核對')?'可對照這段譯法　':''}${esc(c.detail)}</p>
    ${action==='decide'&&['miss','major'].includes(c.state)?`<button class="btn outline" data-do="repairStart" data-i="${c.id[0]}" data-key="${esc(repairId(c))}">補強這個${spelling?'拼字':c.teacherCode==='M'?'語意':'句型'}錯誤</button>`:''}
    <div class="row">${(c.majorEligible?['ok','miss','major']:['ok','miss']).map((v,k)=>`<button class="pick" data-do="${action}" data-key="${c.id}" data-v="${c.state===v?'':v}" aria-pressed="${c.state===v}">${labels[k]}</button>`).join('')}</div></div>`;
}
// Offsets refer to the submitted text. Never mark guesses, waived spans, or HTML.
export function markedAnswer(part){
  if(/[<>]/.test(part.text))return esc(part.text);
  let html='',cursor=0;
  const spans=[...part.marks,...part.checks].filter(m=>m.cost&&m.orig&&Number.isInteger(m.pos));
  for(const {pos,orig} of spans.sort((a,b)=>a.pos-b.pos)){
    if(pos<cursor||part.text.slice(pos,pos+orig.length)!==orig)continue;
    html+=esc(part.text.slice(cursor,pos))+'<mark>'+esc(orig)+'</mark>';
    cursor=pos+orig.length;
  }
  return html+esc(part.text.slice(cursor));
}

export function analysis(p,i,hints,drill=false,history=false){
  if(history&&!p.text)return '';
  if(!p.text)return `<section class="compare"><h3>第 ${i+1} 句尚未作答</h3><button class="link" data-do="focus" data-i="${i}">回去補寫 ${I('arrow')}</button></section>`;
  const first=p.checks.find(c=>!c.state);
  const action=history?'inspectDecide':drill?'drillDecide':'decide';
  const labels=[p.strength,!p.zero&&!p.same&&p.found.length?'找到相關用詞 · '+p.found.join('、'):''].filter(Boolean);
  const displayed=new Set([hints?.basic,hints?.advanced,hints?.alternative?.sentence]);
  const equivalents=hints?p.plan?.accepted.filter(sentence=>!displayed.has(sentence)):[];
  return `<section class="compare">
    <div class="between"><h3>${drill?'單句批改':'第 '+(i+1)+' 句'}</h3><strong>${(p.missing?'暫估 ':'')+p.estimate+' / 4'}</strong></div>
    ${!drill&&hints?.zh?`<p class="muted">${esc(hints.zh)}</p>`:''}
    <p class="en answer" lang="en">${markedAnswer(p)}</p>
    ${labels[0]?`<div class="found">${I('checkring',17)}<span>${esc(labels[0])}</span></div>`:''}
    ${p.missing?`<p class="muted">${esc(p.estimateNote)}</p>`:''}
    ${p.gaps?.length?`<details class="alignment" ${p.missing?'open':''}><summary>對照用詞與語序</summary>
      <p>依最接近的一種譯法對齊，已統一大小寫、縮寫與部分拼法。差異可能是合理改寫。詞意是否等價？搭配詞、主詞與主被動是否一致？</p>
      <div><b>你的用詞</b><b>本題參考用詞</b>
      ${p.gaps.map(g=>`<span class="diffChip" lang="en">${esc(g.actual)||'—'}</span><span class="diffChip reference" lang="en">${esc(g.target)||'—'}</span>`).join('')}</div>
    </details>`:''}
    ${p.same&&p.score===4?'<p class="good">本句已通過逐題批改，語意完整。</p>':''}
    ${p.score!=null&&p.deduction&&!p.zero&&!p.severe?`<p class="muted">4 − ${p.deduction} ＝ ${p.score} 分（只計有效扣分）</p>`:''}
    ${p.automaticZero?'<p class="bad">找不到英文字母，本句 0 分。試著用英文寫出主詞和動詞，再補上其他內容。</p>':p.zero?'<p class="bad">整句未達意 · 已自行記為 0 分</p>':''}${p.severe?'<p class="bad">嚴重偏離原意：本句最高 1.5 分（教學估分）</p>':''}
    ${p.zero?'':p.checks.map(c=>check(c,p,hints,c===first&&p.missing>1,action)).join('')}
    ${p.marks.map(e=>correction(e,p,action)).join('')}
    ${!p.zero&&p.minimal!==p.text?`<div class="version">最小修改</div><p class="en" lang="en">${esc(p.minimal)}</p>${p.checks.some(c=>c.state!=='ok'&&c.teacherCode!=='SP')?'<small>僅列可定位的修正，另請檢查上方語意。</small>':''}`:''}
    ${p.checks.length?`<button data-do="${action}" data-key="${i}z" data-v="${p.zero?'':'miss'}" class="link edit">${p.zero?'恢復分項核對':'整句未達意，記 0 分'}</button>`:''}
    ${p.checks.length&&!p.zero?`<button data-do="${action}" data-key="${i}z" data-v="${p.severe?'':'major'}" class="link edit">${p.severe?'取消嚴重偏離上限':'多數語意偏離（最高 1.5 分）'}</button>`:''}
    ${p.plan?`<p class="lessonNote"><b>${esc(p.plan.focus.split('：')[0])}</b>　${esc(p.plan.note)}</p>
    <details><summary>查看本句評分重點</summary><p>${esc(p.plan.focus)}</p>${p.plan.units.map(u=>`<p><b>${esc(u.source)}</b> — <span lang="en">${esc(u.example)}</span>（${esc(u.kind)}；整段漏譯核對建議 ${u.recommended} 分，合理改寫不扣）</p>`).join('')}<p>依序檢查語意、句構、時態語態、名詞、搭配、拼字標點。參考譯法並非唯一答案。</p><p>本題有 ${p.plan.accepted.length} 種基礎比對譯法，另支援自由改寫、${p.plan.scoped.length} 個限定錯法，另有 ${p.plan.qualifiers?.length||0} 個語意限定詞核對點。</p>${p.plan.vocab?.length?`<p>參考譯文詞彙（查表確認；不作扣分依據）：${p.plan.vocab.map(v=>`${esc(v.word)} ${esc(v.pos)} L${v.level}`).join('、')}</p>`:''}<p>用字診斷：語意、搭配、及物性與受詞、詞形、近義強度與語氣。</p></details>`:''}
    ${hints?.swaps?.length?`<details><summary>本句可替換的片語</summary>${hints.swaps.slice().reverse().map(s=>`<p lang="en">${esc(s.from)} → ${esc(s.to)}</p>`).join('')}</details>`:''}
    ${equivalents?.length?`<details><summary>看本句其他可接受的譯法</summary><ul>${equivalents.map(sentence=>`<li class="en" lang="en">${esc(sentence)}</li>`).join('')}</ul></details>`:''}
    ${drill||history?'':`<div class="between">
      <button class="link edit" data-do="focus" data-i="${i}">${I('pen',15)}修改第 ${i+1} 句</button>
      <button class="link edit" data-do="keepSentence" data-i="${i}">${I('notebook',15)}存成筆記</button>
    </div>`}
  </section>`;
}

// Standalone writing practice has its own controls and never writes to the
// two-sentence report or the learner's stored grades.
export function drillView(lesson,part){
  const item=lesson.drill;
  return `<p class="muted">仿擬題 · 單句練習，不計入均分</p>
    <div class="drillPrompt">${esc(item.zh)}</div>
    ${part?`${analysis(part,0,item,true)}
      ${versions(item)}${contrast(lesson)}
      <button class="btn outline wide" data-do="drillEdit">${I('pen',16)}再寫一次</button>`:
      `<textarea id="drillAnswer" rows="3" lang="en" maxlength="700" aria-label="單句英譯" placeholder="試著翻成英文…" autocorrect="off" spellcheck="false"></textarea>
      <p class="bad" id="drillError" role="status"></p>
      <div class="between"><button class="link" data-do="drillTip" id="drillTip">${I('lamp',16)}給我提示</button>
      <button class="btn primary" data-do="drillGrade">批改這一句</button></div>
      <div id="drillHint" role="status"></div>`}`;
}

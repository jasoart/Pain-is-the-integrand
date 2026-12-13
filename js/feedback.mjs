import {icon as I} from './icons.mjs';
import {advice} from './inference.mjs';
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
export function references(q) {
  return `<section class="panel block" id="refs" tabindex="-1">
    <div class="between"><h2>參考答案</h2><button class="round" aria-label="收起參考答案" data-do="refs">${I('close')}</button></div>
    <small>本站示範譯法 · 其他達意、通順的寫法也可以成立。</small>
    ${q.items.map((x,i)=>`<section class="compare"><h3>第 ${i+1} 句</h3>
      <div class="version">穩健版</div><p class="en" lang="en">${esc(x.basic)}</p>
      <div class="version gold">進階版</div><p class="en" lang="en">${esc(x.advanced)}</p>
      ${x.note?`<div class="assist"><b>解題重點</b><p>${esc(x.note)}</p></div>`:''}
      <details><summary>拆解句子與考點</summary>
      <div class="chunks">${x.parts.map((p,k)=>`<div><small>${esc(x.chunks[k])}</small><p lang="en">${esc(p)}</p></div>`).join('')}</div>
      <div class="assist"><b>${x.lesson.title}</b> · ${x.lesson.rule}</div></details></section>`).join('')}
    ${sourceLinks(q)}</section>`;
}

function costLabel(e,p){
  if(e.waived)return '已保留';
  if(p.zero)return '整句已記 0 分';
  if(e.repeat)return '同錯免扣';
  if(e.capped)return '已扣滿';
  return '−'+e.cost;
}
function correction(e,p){
  return `<div class="issue">
    <div class="between"><small>第 ${e.pos+1} 字元 · ${e.code}</small><b>${costLabel(e,p)}</b></div>
    <p class="en"><del>${esc(e.orig)||'句尾'}</del> → <strong>${esc(e.fix)}</strong></p>
    <div>${esc(e.why)} ${p.zero?'':`<button class="link" data-do="decide" data-key="${e.id}" data-v="${e.waived?'':'ok'}">${e.waived?'恢復扣分':'保留原寫法'}</button>`}</div></div>`;
}
function check(c,p,hints,first){
  const hint=hints?.[c.id];
  return `<div class="uncertain">
    <div class="between"><small>${c.code} · ${c.state==='ok'?'已確認達意':c.state?'已確認有誤':first?'優先核對':'待核對'}</small>
      <b>${c.state==='miss'?costLabel(c,p):''}</b></div>
    <b>${esc(c.desc)}</b>
    <p>${c.code==='M1'&&!c.desc.startsWith('核對')?'可對照這段譯法　':''}${esc(c.detail)}</p>
    <div class="aiHint" id="ai-${c.id}">${hint!=null?'本機 AI · '+advice[hint]:''}</div>
    <div class="row">${['ok','miss'].map((v,k)=>`<button class="pick" data-do="decide" data-key="${c.id}" data-v="${c.state===v?'':v}" aria-pressed="${c.state===v}">${k?'漏譯或有誤':'意思相符'}</button>`).join('')}</div></div>`;
}
export function analysis(p,i,hints){
  if(!p.text)return `<section class="compare"><h3>第 ${i+1} 句尚未作答</h3><button class="link" data-do="focus" data-i="${i}">回去補寫 ${I('arrow')}</button></section>`;
  const first=p.checks.find(c=>!c.state);
  return `<section class="compare">
    <div class="between"><h3>第 ${i+1} 句</h3><strong>${p.score==null?'待核對':p.score+' / 4'}</strong></div>
    <p class="en answer" lang="en">${esc(p.text)}</p>
    ${p.found.length&&!p.zero?`<div class="found">${I('checkring',17)}<span>${p.same?(p.deduction?'修正後符合參考譯法':'符合參考譯法'):'找到相關用詞'} · ${esc(p.found.join('、'))}</span></div>`:''}
    ${p.zero?'<p class="bad">整句未達意 · 已自行記為 0 分</p>':''}
    ${p.marks.map(e=>correction(e,p)).join('')}
    ${p.minimal!==p.text?`<div class="version">最小修改</div><p class="en" lang="en">${esc(p.minimal)}</p>`:''}
    ${p.zero?'':p.checks.map(c=>check(c,p,hints,c===first&&p.missing>1)).join('')}
    ${p.checks.length?`<button data-do="decide" data-key="${i}z" data-v="${p.zero?'':'miss'}" class="link edit right">${p.zero?'恢復分項核對':'整句未達意，記 0 分'}</button>`:''}
    <button class="link edit" data-do="focus" data-i="${i}">${I('pen',15)}修改第 ${i+1} 句</button>
  </section>`;
}

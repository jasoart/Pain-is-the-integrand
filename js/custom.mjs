import {universalIssues} from './grade.mjs';
import {scoreFor} from './teacher-rules.mjs';
import {esc,reviewPanel} from './feedback.mjs';

export function customReview(rows){
  if(!rows.some(row=>row.text))throw Error('請至少寫一句英文譯文。');
  for(const {zh,text} of rows){
    if((zh||text)&&!/[\u3400-\u9fff]/.test(zh))throw Error('請為每句填入中文原題。');
  }
  const items=rows[1]?.zh||rows[1]?.text?rows:rows.slice(0,1);
  const parts=items.map(({zh,text})=>({text,checks:[],marks:text?universalIssues(text,zh):[]}));
  return {items,parts};
}

export function customScores(parts,data){
  const seen=new Set();
  return parts.map(({text,marks},i)=>{
    if(!text)return null;
    const extras=Number(data.get('extra'+i));
    let deduction=Number.isInteger(extras)&&extras>=0&&extras<=8?extras/2:0;
    for(const [j,mark] of marks.entries()){
      if(data.has('issue'+i+'-'+j)&&!seen.has(mark.key)&&deduction<4){
        deduction+=.5;
        seen.add(mark.key);
      }
    }
    return scoreFor(deduction);
  });
}

export function customPage(){
  return `<div class="heading"><h1>自訂題批改</h1></div>
    <form id="customInput" class="panel block">
      <p>一句 4 分，兩句共 8 分。</p>
      ${[0,1].map(i=>`<fieldset><legend>第 ${i+1} 句${i?'（選填）':''}</legend>
        <label>中文原題<textarea name="zh${i}" rows="2" maxlength="500"></textarea></label>
        <label>英文譯文<textarea name="en${i}" rows="3" lang="en" maxlength="700" spellcheck="false"></textarea></label>
      </fieldset>`).join('')}
      <button class="btn primary" type="submit">檢查譯文</button>
      <p class="bad" id="customError" role="alert"></p>
    </form>
    <div id="customOutput"></div>`;
}

export function customReport({items,parts}){
  const question={items,title:'自訂中譯英'};
  return `<section class="panel block" id="customResult" tabindex="-1">
    <h2>核對與計分</h2>
    <p>勾選確認的錯誤。每處扣 0.5 分，同字同錯只扣一次。</p>
    ${reviewPanel(question,parts)}
    <form id="customMark">
      ${parts.map((p,i)=>p.text?`<fieldset>
        <legend>第 ${i+1} 句</legend>
        <p>${esc(items[i].zh)}</p><p class="en answer" lang="en">${esc(p.text)}</p>
        ${p.marks.length?p.marks.map((m,j)=>`<label class="customIssue">
          <input type="checkbox" name="issue${i}-${j}">
          <span><span lang="en">${esc(m.orig||'句尾')} → ${esc(m.fix||'刪除')}</span>
          <small>第 ${m.pos+1} 字元 · ${esc(m.teacherCode)} · ${esc(m.why)}</small></span></label>`).join(''):'<p class="muted">請核對語意與用字。</p>'}
        <details><summary>語意與句構核對清單</summary>
          <ul><li>確認人物、動作、對象、因果、否定、時間與數量。</li>
          <li>核對主詞、動詞、受詞或補語、時態語態及搭配。</li>
          <li>達意的同義改寫可保留。</li></ul>
        </details>
        <label>其他確認的錯誤（同一錯誤只輸入一次）
          <input name="extra${i}" type="number" min="0" max="8" step="1" value="0" required>
        </label>
      </fieldset>`:'').join('')}
      <button class="btn primary" type="submit">確認自評分數</button>
      <p id="customScore" role="status"></p>
    </form>
  </section>`;
}

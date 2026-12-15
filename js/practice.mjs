import {icon as I} from './icons.mjs';
import {esc,keyLine} from './feedback.mjs';
import {insights} from './insights.mjs';
import {dateKey} from './store.mjs';

export const goals=[1,2,3,5,10];
export const goalValue=value=>goals.includes(value)?value:3;
export const pending=r=>Boolean(r?.last && r.last.score==null);
export const sameAnswers=(a,entry)=>a.every((answer,i)=>answer===entry?.a[i]);
export function goalView(today,goal){
  return `<button class="goal" data-do="goal" title="設定每日目標">
    ${I(today>=goal?'checkring':'target',18)} ${today>=goal?'今日達標':'今日目標'}
    <b>${today} / ${goal} 組</b>${I('pen',14)}
  </button>`;
}
export function progressView(db,attempts,s){
  const {week,streak}=insights(attempts,db);
  const current=dateKey();
  return `<div class="between"><h2>${I('chart',20)}練習進度</h2>
    <a class="link" href="#profile">學習統計 ${I('next',14)}</a></div>
    <div class="between tally"><span>已完成 <b>${s.done}</b> / ${db.sets.length} 組</span><span class="streak">${I('flame',17)}連續 ${streak} 天</span></div>
    <progress value="${s.done}" max="${db.sets.length}" aria-label="題庫完成進度"></progress>
    <div class="weekDots" aria-label="最近七天的雙句練習">${week.map(d=>{
      const [y,m,day]=d.key.split('-').map(Number);
      const label=`${m} 月 ${day} 日，練習 ${d.count} 次`;
      return `<span title="${label}" aria-label="${label}" class="${d.count?'studied':''}" ${d.key===current?'aria-current="date"':''}>
        ${d.key===current?'今':'日一二三四五六'[new Date(y,m-1,day).getDay()]}<i>${d.count?I('check',15):day}</i></span>`;
    }).join('')}</div>`;
}
export function sentenceView(item,i,answer,count,step,timed,hint){
  return `<section class="sentence">
    <div class="ask"><label for="ans${i}" class="prompt"><span>${i+1}</span><span>${esc(item.zh)}</span></label>
      ${timed?'<small>4 分</small>':`<button data-do="tip" data-i="${i}" class="mini tip" aria-controls="hint${i}" aria-expanded="${step>0}">${I('lamp',16)} 提示${step?' '+step+'/2':''}</button>`}
    </div>
    <div class="hint" id="hint${i}">${hint}</div>
    <div class="write">
      <textarea autocapitalize="sentences" autocorrect="off" spellcheck="false" autocomplete="off" lang="en" id="ans${i}" maxlength="700" rows="3" placeholder="輸入第 ${i+1} 句英文翻譯…">${esc(answer)}</textarea>
      <small id="words${i}">${count} ${count===1?'word':'words'}</small>
    </div><div class="live" id="live${i}" role="status"></div>
    </section>`;
}

export function hintView(item,i,step){
  if(!step)return '';
  const next=step===2
    ? `<p class="en" lang="en">${esc(item.parts[0])} …</p><button class="link" data-do="reveal">對照完整譯文 ${I('book',15)}</button>`
    : `<button class="link" data-do="tip" data-i="${i}">看句首提示 ${I('next',15)}</button>`;
  return `<div class="callout">
    <b>${esc(item.lesson.title)}</b><p>${esc(item.lesson.rule)}</p>
    <div class="segments">${item.chunks.map(c=>`<span>${esc(c)}</span>`).join('')}</div>
    ${next}<button class="link right" data-do="fold" data-i="${i}">收起</button>
  </div>`;
}

// Build a separate paper copy from the public prompts only.
export function worksheet(sets,withAnswers=false){
  return sets.map(q=>`<article><h2>#${String(q.no).padStart(3,'0')}　${esc(q.title)}<small>${esc(q.label)}${withAnswers?'':'　　得分　　／ 8'}</small></h2>
    ${q.items.map((item,i)=>`<p>${i+1}. ${esc(item.zh)}</p>${withAnswers?
      `<p>穩健版　<span lang="en">${esc(item.basic)}</span></p><p>進階版　<span lang="en">${esc(item.advanced)}</span></p>
      ${item.official?.templates.map(line=>`<p>大考中心　<span lang="en">${keyLine(line)}</span></p>`).join('')||''}`:'<i></i><i></i><i></i>'}`).join('')}
  </article>`).join('');
}

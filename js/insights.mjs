import {dateKey} from './store.mjs';
import {grade} from './grade.mjs';
import {topics} from './data.mjs';
import {esc} from './feedback.mjs';
import {icon as I} from './icons.mjs';

// Count one attempt per submission, even if its review takes several edits.
// Keep no answer text in the timeline. Actual examples come from saved work.
export function timeline(rows,records,db){
  const unique=new Map(),now=Date.now();
  function put(row){
    if(!db.byId.has(row?.id)||!Number.isSafeInteger(row.when)||row.when<=0||row.when>now+86400000)return;
    const {id,when,score}=row;
    const errors=Array.isArray(row.errors)?row.errors.filter(pair=>Array.isArray(pair)&&db.lessons.has(pair[0])&&
      Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=16).slice(0,16).map(([tag,n])=>[tag,n]):[];
    unique.set(id+'/'+when,{id,when,help:!!row.help,errors,
      score:typeof score==='number'&&score>=0&&score<=8&&Number.isInteger(score*2)?score:null});
  }
  if(Array.isArray(rows))rows.slice(-2000).forEach(put);
  for(const [id,r] of Object.entries(records))if(r.last?.a?.every(a=>a.trim()))put({...r.last,id});
  return [...unique.values()].sort((a,b)=>a.when-b.when).slice(-1000);
}
const mean=rows=>rows.length?(rows.reduce((n,r)=>n+r.score,0)/rows.length).toFixed(1):'—';
export function insights(rows,db,now=new Date()){
  const days=new Map(),areas=new Map(),mistakes=new Map();
  const independent=rows.filter(r=>!r.help&&r.score!=null);
  const day=offset=>{
    const d=new Date(now);d.setDate(d.getDate()-offset);return dateKey(d);
  };
  for(const r of rows){
    const key=dateKey(new Date(r.when));
    days.set(key,(days.get(key)||0)+1);
    if(r.score==null||r.help)continue;
    const topic=db.byId.get(r.id)?.topic;
    if(!areas.has(topic))areas.set(topic,[]);
    areas.get(topic).push(r);
    for(const [tag,n] of r.errors){
      const point=mistakes.get(tag)||{tag,times:0,count:0};
      point.count+=n;point.times++;mistakes.set(tag,point);
    }
  }
  const week=Array.from({length:7},(_,i)=>({key:day(6-i),count:days.get(day(6-i))||0}));
  let streak=0,offset=days.has(day(0))?0:1;
  while(days.has(day(offset++)))streak++;
  const breakdown=Object.entries(topics).map(([id,title])=>{
    const attempts=areas.get(id)||[];
    return {id,title,score:mean(attempts),count:attempts.length};
  });
  const weak=[...mistakes.values()].sort((a,b)=>b.times-a.times||b.count-a.count);
  return {week,streak,breakdown,weak,average:mean(independent),count:independent.length,
    perfect:independent.filter(r=>r.score===8).length,pending:rows.filter(r=>r.score==null).length};
}

function example(records,tag,db){
  const recent=Object.entries(records).sort((a,b)=>(b[1].last?.when||0)-(a[1].last?.when||0));
  for(const [id,r] of recent){
    const q=db.byId.get(id);
    if(!q)continue;
    for(const entry of [r.last,r.wrong]){
      if(!entry?.errors?.some(([key])=>tag===key))continue;
      const report=grade(q,entry.a,entry.choices);
      for(const [i,part] of report.parts.entries()){
        const mark=part.marks.find(m=>m.cost&&m.tag===tag);
        const check=part.checks.find(c=>c.cost&&c.tag===tag);
        if(!mark&&!check)continue;
        return `<div class="ownError"><small>你在〈${esc(q.title)}〉第 ${i+1} 句的紀錄</small>
          ${mark?`<p><del>${esc(mark.orig)||'句尾'}</del> → <strong>${esc(mark.fix)}</strong></p>
          <p>${esc(mark.why)}</p>`:`<p>${esc(check.desc)} · ${esc(check.detail)}</p>`}
          <button class="link" data-do="jump" data-id="${id}">回到這一組 ${I('arrow',15)}</button></div>`;
      }
    }
  }
  return '';
}
export function personalTip(rows,report,lesson){
  const prior=rows.filter(r=>!r.help&&r.score!=null&&r.when!==report.when&&r.errors.some(([tag])=>tag===lesson.id));
  if(!prior.length)return '';
  const now=report.errors.some(([tag])=>tag===lesson.id);
  return `<p class="reflection">你之前有 ${prior.length} 次獨立作答在「${esc(lesson.title)}」失分。${now?'這次也出現相同考點，先把修改後的片語念一遍，再試下面的單句。':report.missing?'核對時也留意這個考點。':'這次這個考點沒有扣分。'}</p>`;
}

export function dashboard(name,rows,records,db){
  const s=insights(rows,db),done=db.sets.filter(x=>records[x.id]?.done).length;
  const resumable=Object.values(records).filter(r=>r.last&&r.last.score==null).length;
  const sum=s.week.reduce((n,d)=>n+d.count,0),max=Math.max(1,...s.week.map(d=>d.count));
  const weak=s.weak.slice(0,2);
  const related=x=>x.items.some(i=>i.lesson.id===weak[0]?.tag);
  const next=db.sets.find(x=>related(x)&&!records[x.id]?.done)||db.sets.find(x=>records[x.id]?.review)||db.sets.find(x=>!records[x.id]?.done)||db.sets[0];
  return `<div class="between heading"><h1>個人學習</h1><button class="btn outline" data-do="accounts">切換帳號 ${I('next',15)}</button></div>
    <section class="profileHero panel">
      <div class="heroCopy"><small>本機帳號</small><h2>${esc(name)}</h2>
        <p>已完成 ${done} / ${db.sets.length} 組　·　連續練習 ${s.streak} 天</p>
        <progress value="${done}" max="${db.sets.length}" aria-label="題庫完成組數"></progress>
        <button class="btn primary" data-do="jump" data-id="${next.id}">${I('pen',17)}${weak.length&&related(next)?'加強練習':'接著練習'}　${esc(next.title)} ${I('arrow',16)}</button>
      </div>
      <div class="week"><div class="between"><b>最近七天</b><small>${sum} 次雙句練習</small></div>
        <div class="bars">${s.week.map(d=>`<div title="${d.key} · ${d.count} 次"><b>${d.count}</b>
           <i style="height:${Math.round(d.count/max*78)+4}px" class="${d.count?'filled':''}"></i>
           <small>${d.key.slice(5).replace('-','/')}</small></div>`).join('')}</div></div>
    </section>
    <div class="panel counters metrics">${[[s.average,'獨立均分 / 8'],[s.count,'獨立練習'],[s.perfect,'滿分次數'],[resumable,'待核對組數']].map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
    ${resumable?`<a href="#pending" class="link statsLink">${I('redo',16)}繼續核對 ${resumable} 組作答 ${I('next',15)}</a>`:''}
    <div class="dashboard">
      <section class="panel block"><div class="row"><span class="spark">${I('target')}</span><h2>優先加強</h2></div>
      ${weak.map(({tag,times,count})=>{
        const l=db.lessons.get(tag);
        return `<article class="weak"><div class="between"><b>${esc(l.title)}</b><small>${times} 次作答 · 共扣 ${count*.5} 分</small></div>
          <p>${esc(l.rule)}</p>${example(records,tag,db)}
          <button class="link" data-do="drill" data-tag="${tag}">練習單句翻譯 ${I('next',16)}</button></article>`;
      }).join('')||`<p class="muted">${s.count?'已核對的獨立作答沒有記錄到分類錯誤。':'完成一組雙句、核對所有疑義後，就能從這裡複習最常失分的考點。'}</p>
         <a class="link" href="#exams">從歷屆題開始 ${I('arrow',16)}</a>`}
      </section>
      <section class="panel block"><div class="row"><span class="spark">${I('chart')}</span><h2>五大主題表現</h2></div>
        ${s.breakdown.map(t=>`<button class="area" data-do="topicPractice" data-id="${t.id}"><b>${t.title}</b><span>${t.count} 次</span>
          <strong>${t.score} / 8　${I('next',14)}</strong><progress value="${Number(t.score)||0}" max="8" aria-label="${t.title}平均"></progress></button>`).join('')}
      </section>
    </div>
    <p class="muted footnote">保留最近 1,000 次雙句練習。均分與弱點只統計沒先看解答、已完成核對的作答。舊紀錄從各題最近一次雙句作答起算。</p>`;
}

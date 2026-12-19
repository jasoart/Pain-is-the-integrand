import {grade} from './grade.mjs';
import {tasksFor,categories} from './remediation.mjs';
import {html} from './html.mjs';

// Retain summaries, not full graded sentences or grading plans.
const cache=new Map();
let pendingWarmup;
export function reviewEntry(question,entry,result){
 const snapshot=JSON.stringify([entry.when,entry.choices,entry.a]);
 const previous=cache.get(question.id);
 if(previous?.snapshot===snapshot)return previous;
 result??=grade(question,entry.a,entry.choices||{});
 const codes=new Set(result.parts.flatMap(p=>p.marks.filter(m=>m.cost&&m.source==='L1').map(m=>m.teacherCode)));
 const summary={snapshot,codes,tasks:tasksFor(question,result)};
 cache.set(question.id,summary);
 return summary;
}
export function repeatAlerts(records,db){
 const counts=new Map();
 const recent=Object.entries(records).filter(([,r])=>r.last).sort((a,b)=>b[1].last.when-a[1].last.when).slice(0,15);
 for(const [id,{last}] of recent){
   for(const code of reviewEntry(db.byId.get(id),last).codes)counts.set(code,(counts.get(code)||0)+1);
 }
 const labels=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,2)
   .map(([code,n])=>(categories[code]?.[0]||code)+' · '+n+' 題');
 return labels.length?html`<p class="callout">近 15 題反覆失分　${labels.join('、')}</p>`:'';
}
export function warmReview(records,db){
 clearTimeout(pendingWarmup);
 cache.clear();
 const queue=Object.entries(records).filter(([,r])=>r.review&&r.wrong);
 const run=()=>{
   const start=performance.now();
   while(queue.length&&performance.now()-start<8){
     const [id,r]=queue.pop();
     if(r.review&&r.wrong)reviewEntry(db.byId.get(id),r.wrong);
   }
   if(queue.length)pendingWarmup=setTimeout(run,20);
 };
 pendingWarmup=setTimeout(run,60);
}

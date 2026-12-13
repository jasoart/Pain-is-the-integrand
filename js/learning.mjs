// A bounded logistic model ranks checks, never grades them. Each explicit
// decision replaces the same exercise/slot. Replaying it is cheap and lets
// a learner undo a label without leaving a gradient behind.
const limit=240;
const initial=[-1.2,0.95,0.75,0.35,0.8,1.2,1.3,0.5,0.4];
const dot=(w,x)=>w.reduce((sum,v,i)=>sum+x[i]*v,0);
const sigmoid=z=>1/(1+Math.exp(-z));
const size=s=>(s.match(/[a-z0-9]+/gi)||[]).length;
export function features(item,part,check){
  const len=size(part.minimal),ref=Math.max(1,size(item.basic));
  return [1,1-Math.min(1,len/ref),Number(check.code==='M1')*(1-check.coverage),
    Number(check.code==='M2'),Number(check.code==='T3'),Number(check.code==='M3'),
    Number(check.code==='M4'||check.code==='M5'),Math.min(1,part.marks.length/3),
    Number(!!item.year)];
}
export function cleanSamples(data){
  return Array.isArray(data)?data.slice(-limit).filter(s=>
    typeof s?.key==='string' && /^[a-z]+\d{1,3}\/[01]u(?:[0-9](?:x[1-9])?|sense|polarity|han|tense|extra)$/.test(s.key) &&
    (s.y===0||s.y===1) && Array.isArray(s.x)&&s.x.length===initial.length &&
    s.x.every(v=>Number.isFinite(v)&&v>=0&&v<=1)).map(({key,x,y})=>({key,x,y})):[];
}
export function feedback(rows,q,i,part,c,value){
  const key=q.id+'/'+c.id;
  const rest=rows.filter(r=>r.key!==key);
  if(value==='ok'||value==='miss')rest.push({key,x:features(q.items[i],part,c),y:Number(value==='miss')});
  return rest.slice(-limit);
}
export function fit(rows){
  const w=[...initial];
  for(const {x,y} of cleanSamples(rows)){
    const residual=y-sigmoid(dot(w,x));
    for(let i=0;i<w.length;i++)w[i]+=0.24*(residual*x[i]-0.025*(w[i]-initial[i]));
  }
  return (item,part,check)=>sigmoid(dot(w,features(item,part,check)));
}
export function prioritize(report,question,model){
  for(const [i,part] of report.parts.entries()){
    const priority=c=>model(question.items[i],part,c);
    part.checks.sort((a,b)=>priority(b)-priority(a));
  }
}

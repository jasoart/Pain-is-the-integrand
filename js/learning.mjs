// Fixed priority rules plus explicit review-history counts; no fitted weights or AI model.
const limit=240;
const initial=[-1.2,0.95,0.75,0.35,0.8,1.2,1.3,0.5,0.4];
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
    typeof s?.key==='string' && /^[a-z]+\d{1,3}\/[01]u(?:[0-9](?:x[1-9])?|sense[0-3]?|spell|polarity|han|tense|extra|qual\d{1,2})$/.test(s.key) &&
    (s.y===0||s.y===1) && Array.isArray(s.x)&&s.x.length===initial.length &&
    s.x.every(v=>Number.isFinite(v)&&v>=0&&v<=1)).map(({key,x,y})=>({key,x,y})):[];
}
export function feedback(rows,q,i,part,c,value){
  const key=q.id+'/'+c.id;
  const rest=rows.filter(r=>r.key!==key);
  if(['ok','miss','major'].includes(value))rest.push({key,x:features(q.items[i],part,c),y:Number(value!=='ok')});
  return rest.slice(-limit);
}
export function fit(rows){
  const history=cleanSamples(rows);
  return (item,part,check)=>{
    const x=features(item,part,check);
    const base=0.25+0.2*x[2]+0.15*x[5]+0.1*x[4]+0.1*x[6]+0.05*x[1];
    const similar=history.filter(r=>[2,3,4,5,6].every(i=>Math.abs(r.x[i]-x[i])<0.25));
    const correction=similar.length?0.2*similar.reduce((s,r)=>s+(r.y?1:-1),0)/similar.length:0;
    return Math.min(1,Math.max(0,base+correction));
  };
}
export function prioritize(report,question,model){
  for(const [i,part] of report.parts.entries()){
    const priority=c=>model(question.items[i],part,c);
    part.checks.sort((a,b)=>priority(b)-priority(a));
  }
}

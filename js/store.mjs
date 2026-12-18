// Test frames have their own session-only records and never access the learner's history.
const preview=new URLSearchParams(globalThis.location?.search).get('preview');
const isolated=['320','390','430'].includes(preview);
const storage=()=>isolated?sessionStorage:localStorage;
export const prefix='yixi.translation.v1.'+(isolated?'test.'+preview+'.':'');
const directory=prefix+'profiles';
// Existing unprefixed records belong to the original learner. Profile IDs,
// not nicknames, form storage keys. Keep each open tab bound to its learner.
const original={id:'main',name:'我的帳號'};
let accounts=[original],current=original;
try{
  const data=JSON.parse(storage().getItem(directory)||'null');
  if(Array.isArray(data?.list)){
    const seen=new Set();
    const list=data.list.filter(p=>p&&/^(main|p[a-z0-9]{8,40})$/.test(p.id)&&typeof p.id==='string'&&
      typeof p.name==='string'&&p.name.trim()&&p.name.length<=24&&!seen.has(p.id)&&seen.add(p.id));
    if(seen.has('main'))accounts=list;
    current=accounts.find(p=>p.id===data.active)||accounts[0];
  }
}catch{/* Private browsing may deny storage. */}
export const profile=()=>({...current});
export const profiles=()=>accounts.map(p=>({...p}));
const keyFor=key=>prefix+(current.id==='main'?'':'profile.'+current.id+'.')+key;
function writeProfiles(){
  try{storage().setItem(directory,JSON.stringify({active:current.id,list:accounts}))}
  catch{onError()}
}
export function switchProfile(id){
  const next=accounts.find(p=>p.id===id);
  if(!next)return false;
  current=next;writeProfiles();return true;
}
export function nameProfile(value,create=false){
  const name=String(value).trim().replace(/\s+/g,' ');
  if(!name||name.length>24)return '請輸入 1～24 個字元的暱稱。';
  if(accounts.some(p=>(create||p.id!==current.id)&&p.name.toLowerCase()===name.toLowerCase()))return '這個暱稱已在使用。';
  if(create){
    const id='p'+crypto.randomUUID().replaceAll('-','');
    current={id,name};accounts.push(current);
  }else current.name=name;
  writeProfiles();return '';
}
let onError=()=>{};
export function warnStorage(fn){ onError=fn }
const tmp=new Map();
export function read(key,fallback) {
  const address=keyFor(key);
  if(tmp.has(address))return tmp.get(address);
  try {return JSON.parse(storage().getItem(address))??fallback}
  catch {onError();return fallback}
}
export function save(key,value){
  const address=keyFor(key);
  tmp.set(address,value);
  try {storage().setItem(address,JSON.stringify(value))}
  catch {onError()}
}
const clip=(str,n)=>typeof str==='string'?str.slice(0,n):'';
export const answers=x=>[clip(x?.[0],700),clip(x?.[1],700)];
export const dateKey=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
export function cleanNotes(items) {
  if(!Array.isArray(items))return [];
  return items.slice(0,200).map(o=>({title:clip(o?.title,60).trim(),text:clip(o?.text,1600).trim()})).filter(o=>o.title&&o.text);
}
export function cleanRecords(obj,db) {
  const records={};
  if(!obj || typeof obj!=='object')return records;
  for(const {id} of db.sets) {
    if(!Object.prototype.hasOwnProperty.call(obj,id))continue;
    const r=obj[id];
    if(!r||typeof r!=='object')continue;
    const record={saved:!!r.saved,review:!!r.review,done:!!r.done};
    for(const name of ['last','wrong']){
      const entry=r[name];
      if(!entry||!Array.isArray(entry.a))continue;
      const choices={};
      for(const [key,v] of Object.entries(entry.choices||{})){
        if(/^[01](z|e\d{1,3}|u(\d(?:x[1-9])?|sense[0-3]?|spell|han|polarity|extra|tense|qual\d{1,2}))$/.test(key)&&(['ok','miss'].includes(v)||(v==='major'&&/^[01]u\d$/.test(key))||(v==='severe'&&/^[01]z$/.test(key))))choices[key]=v;
      }
      const a=answers(entry.a);
      if(!a.some(t=>t.trim()))continue;
      record[name]={a,choices,autoAdded:!!entry.autoAdded,when:Number.isSafeInteger(entry.when)&&entry.when>0&&entry.when<=Date.now()+86400000?entry.when:0,
        tags:Array.isArray(entry.tags)?entry.tags.filter(t=>db.lessons.has(t)).slice(0,8):[],
        errors:Array.isArray(entry.errors)?entry.errors.filter(row=>Array.isArray(row)&&db.lessons.has(row[0])&&Number.isInteger(row[1])&&row[1]>0&&row[1]<=16).slice(0,16).map(([tag,n])=>[tag,n]):[],
        estimate:Number.isFinite(entry.estimate)&&entry.estimate>=0&&entry.estimate<=(a.every(v=>v.trim())?8:4)?entry.estimate:null,
        score:Number.isFinite(entry.score)&&entry.score>=0&&entry.score<=8?entry.score:null,help:!!entry.help};
    }
    if(!record.last)record.done=false;
    records[id]=record;
  }
  return records;
}
export function stats(records) {
  let done=0,today=0,review=0,saved=0,total=0,scored=0;
  const key=dateKey();
  for(const r of Object.values(records)){
    if(r.done)done++;
    if(r.review)review++;
    if(r.saved)saved++;
    if(r.last?.a.every(a=>a.trim()) && r.last.when && dateKey(new Date(r.last.when))===key)today++;
    if(r.last?.a.every(a=>a.trim()) && r.last.score!=null && !r.last.help){scored++;total+=r.last.score}
  }
  return {done,today,review,saved,average:scored?(total/scored).toFixed(1):'—'};
}

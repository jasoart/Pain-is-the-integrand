// Test frames have their own session-only records and never access the learner's history.
const preview=new URLSearchParams(globalThis.location?.search).get('preview');
const isolated=preview!==null;
const storage=()=>isolated?sessionStorage:localStorage;
export const prefix='yixi.translation.v1.'+(isolated?'test.'+encodeURIComponent(preview)+'.':'');
const directory=prefix+'profiles';
// Existing unprefixed records belong to the original learner. Profile IDs,
// not nicknames, form storage keys. Keep each open tab bound to its learner.
const original={id:'main',name:'我的帳號'};
let accounts=[original],current=original;
function directoryList(data){
  if(!Array.isArray(data?.list))return [];
  const seen=new Set();
  return data.list.filter(p=>p&&/^(main|p[a-z0-9]{8,40})$/.test(p.id)&&typeof p.id==='string'&&
    typeof p.name==='string'&&p.name.trim()&&p.name.length<=24&&!seen.has(p.id)&&seen.add(p.id));
}
try{
  const data=JSON.parse(storage().getItem(directory)||'null');
  const list=directoryList(data);
  if(list.some(p=>p.id==='main')){
    accounts=list;
    current=accounts.find(p=>p.id===data.active)||accounts[0];
  }
}catch{/* Private browsing may deny storage. */}
export const profile=()=>({...current});
export const profiles=()=>accounts.map(p=>({...p}));
const keyFor=key=>prefix+(current.id==='main'?'':'profile.'+current.id+'.')+key;
function refreshProfiles(){
  const raw=disk(directory);
  snapshots.set(directory,raw);
  const list=new Map(accounts.map(p=>[p.id,p]));
  for(const p of directoryList(parse(pending.get(directory)??raw)))list.set(p.id,p);
  accounts=[...list.values()];
  current=list.get(current.id);
}
function writeProfiles(){
  save('profiles',{active:current.id,list:accounts});
}
export function switchProfile(id){
  flushDeferred();
  refreshProfiles();
  const next=accounts.find(p=>p.id===id);
  if(!next)return false;
  current=next;writeProfiles();return true;
}
export function nameProfile(value,create=false){
  flushDeferred();
  refreshProfiles();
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
const snapshots=new Map(), pending=new Map();
const encode=JSON.stringify;
function disk(key){
  try{return storage().getItem(key)}
  catch{onError();return null}
}
function parse(text){
  try{return JSON.parse(text)}
  catch{return null}
}
export function read(key,fallback) {
  const address=keyFor(key);
  const raw=disk(address);
  snapshots.set(address,raw);
  return parse(pending.get(address)??raw)??fallback;
}
// Only reclaim dated drafts and the regenerable local ranking history.
function reclaim(store){
  const start=keyFor('draft.');
  for(let i=store.length-1;i>=0;i--){
    const key=store.key(i);
    if(!key?.startsWith(start))continue;
    const when=parse(store.getItem(key))?.when;
    if(when>0&&when<Date.now()-604800000){
      store.removeItem(key);snapshots.delete(key);
    }
  }
  const key=keyFor('samples'),list=parse(store.getItem(key));
  if(Array.isArray(list)&&list.length>120){
    const raw=encode(list.slice(-120));
    store.setItem(key,raw);snapshots.set(key,raw);
  }
}
export function safeWrite(store,key,raw,onReclaim){
  if(snapshots.get(key)===raw)return {ok:true,skipped:true};
  const put=()=>{store.setItem(key,raw);snapshots.set(key,raw)};
  try{put();return {ok:true}}
  catch(error){
    if(![22,1014].includes(error.code)&&!['QuotaExceededError','NS_ERROR_DOM_QUOTA_REACHED'].includes(error.name))return {ok:false,reason:'storage-blocked'};
    if(onReclaim){
      try{onReclaim(store)}catch{/* A failed cleanup must not prevent a retry. */}
      try{put();return {ok:true,reclaimed:true}}catch{}
    }
    return {ok:false,reason:'quota'};
  }
}

// A three-way merge keeps remote changes when this tab did not edit a field.
// The previous snapshot also distinguishes a deliberate reset from a new row.
function mergeMap(base,local,remote){
  const out=Object.assign(Object.create(null),remote);
  for(const key of new Set([...Object.keys(base),...Object.keys(local)])){
    const prev=base[key],a=local[key],b=remote[key];
    if(a?.when!==b?.when&&a&&b){out[key]=a.when>b.when?a:b;continue}
    if(encode(a)===encode(prev))continue;
    if(a===undefined){if(encode(b)===encode(prev))delete out[key]}
    else out[key]=a;
  }
  return {...out};
}
function reconcile(key,prior,local,remote){
  const clean=cleaners[key],base=clean(parse(prior)),other=clean(parse(remote));
  if(key==='records'){
    // A submission never deletes another question. Keep both even if two tabs
    // read the same base and their setItem calls run before either event.
    for(const [id,row] of Object.entries(local)){
      const right=other[id];
      if(!right){other[id]=row;continue}
      const merged=mergeMap(base[id]||{saved:false,review:false,done:false},row,right);
      if(row.done!==right.done&&row.last&&right.last)merged.last=(row.done?row:right).last;
      other[id]=merged;
    }
    return clean(other);
  }
  if(key==='vocabSession'){
    if(!local||!other)return local||other;
    return clean({...local,answers:mergeMap(base?.answers||{},local.answers,other.answers)});
  }
  if(key==='notes'||key==='attempts'){
    const rows=list=>Object.fromEntries(list.map(x=>[key==='notes'?x.id:x.id+'/'+x.when,x]));
    const keep=key==='attempts'?rows(local):{};
    const merged=Object.values({...keep,...mergeMap(rows(base),rows(local),rows(other))});
    return clean(merged.sort((a,b)=>(key==='notes'?b.when-a.when:a.when-b.when)||a.id.localeCompare(b.id)));
  }
  return clean(mergeMap(base,local,other));
}

let cleaners={},notify=()=>{};
function write(address,raw,quiet){
  let result;
  try{result=safeWrite(storage(),address,raw,reclaim)}
  catch{result={ok:false,reason:'storage-blocked'}}
  if(result.ok)pending.delete(address);
  else{
    pending.set(address,raw);
    if(!quiet)onError();
  }
  return result;
}
const deferred=new Map();
let deferTimer;
export function deferSave(key,value){
  deferred.set(key,value);
  clearTimeout(deferTimer);
  deferTimer=setTimeout(flushDeferred,300);
}
export function flushDeferred(){
  clearTimeout(deferTimer);
  for(const [key,value] of deferred)save(key,value);
  deferred.clear();
}
export function save(key,value){
  deferred.delete(key);
  const address=key==='profiles'?directory:keyFor(key);
  let changed=false;
  if(Object.hasOwn(cleaners,key)){
    value=cleaners[key](value);
    const raw=disk(address),prior=snapshots.get(address);
    if(raw!==prior&&raw!=null){
      value=reconcile(key,prior,value,raw);
      changed=true;
    }
    snapshots.set(address,raw);
  }
  const result=write(address,encode(value),key.startsWith('draft.')||key==='samples'||key==='prefs');
  if(changed)notify(key,value);
  return result;
}
export function watchStorage(schema,fn){
  cleaners=schema;notify=fn;
  globalThis.addEventListener('storage',handleStorageEvent);
}
export function handleStorageEvent(event){
  const start=keyFor(''),address=event.key;
  if(address===directory){refreshProfiles();return}
  if(!address?.startsWith(start))return;
  const key=address.slice(start.length);
  if(key.startsWith('profile.')||key.startsWith('test.'))return;
  try{if(event.storageArea&&event.storageArea!==storage())return}catch{return}
  // Events can be delivered out of order. Always consult the latest disk image.
  const raw=disk(address),local=pending.get(address)??snapshots.get(address);
  snapshots.set(address,raw);
  if(raw===local||!Object.hasOwn(cleaners,key))return;
  let value=cleaners[key](parse(raw));
  if(raw!=null&&local!=null&&(local!==event.oldValue||key==='records'||key==='attempts')){
    value=reconcile(key,event.oldValue,cleaners[key](parse(local)),raw);
    write(address,encode(value));
  }
  notify(key,value);
}
const clip=(str,n)=>typeof str==='string'?str.slice(0,n):'';
export const answers=x=>[clip(x?.[0],700),clip(x?.[1],700)];
export const dateKey=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
export function cleanNotes(items) {
  if(!Array.isArray(items))return [];
  return items.slice(0,200).map(o=>{
    const title=clip(o?.title,60).trim(),text=clip(o?.text,1600).trim();
    // Both tabs see the same stable id for a note created before ids existed.
    let id=clip(o?.id,48);
    if(!/^[a-z0-9-]+$/i.test(id)){
      let hash=0;
      for(const c of title+'\n'+text)hash=Math.imul(hash,31)+c.codePointAt(0)|0;
      id='old'+hash;
    }
    return {title,text,id,when:Number.isSafeInteger(o?.when)&&o.when>0&&o.when<Date.now()+86400000?o.when:0};
  }).filter(o=>o.title&&o.text);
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
        if(/^[01]z$/.test(key)&&v==='severe')choices[key]='major';
        else if(/^[01](z|e\d{1,3}|u(\d(?:x[1-9])?|sense[0-3]?|spell|han|polarity|extra|tense|qual\d{1,2}))$/.test(key)&&(['ok','miss'].includes(v)||(v==='major'&&/^[01](z|u\d)$/.test(key))))choices[key]=v;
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

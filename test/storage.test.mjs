import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanProgress} from '../js/remediation.mjs';

const db={sets:[{id:'a'},{id:'b'}],lessons:new Map()};
const record=when=>({done:true,last:{a:['First.','Second.'],when,score:8}});
const key='yixi.translation.v1.';
let id=0;
function environment(t){
  const data=new Map(),writes=[];
  const store={
    get length(){return data.size},
    key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,
    setItem(k,v){data.set(k,v);writes.push(k)},
    removeItem:k=>data.delete(k)
  };
  for(const [k,value] of Object.entries({localStorage:store,addEventListener:()=>{}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
  }
  return {data,writes,store};
}
async function tab(notify=()=>{}){
  const m=await import('../js/store.mjs?test='+ ++id);
  m.watchStorage({records:x=>m.cleanRecords(x,db),notes:m.cleanNotes,repairProgress:cleanProgress,
    attempts:x=>x||[],vocabSession:x=>x},notify);
  return m;
}

test('scoped dirty check, bounded choices and no transient scoring fields on disk',async t=>{
  const {data,writes}=environment(t),m=await tab();
  const r=record(11);
  r.repeatAlerts=['X'];r.last.aiAdvice='X';
  r.last.choices={'0e1':'ok','0u1':'miss','0u2':'major','0z':'severe','0e2':'major','1u2':'AI',hidden:'miss'};
  m.save('records',{a:r});
  assert.ok(m.save('records',{a:r}).skipped);
  m.save('draft.a',{a:['new','']});
  assert.deepEqual(writes,[key+'records',key+'draft.a']);
  const json=data.get(key+'records');
  assert.doesNotMatch(json,/aiAdvice|repeatAlerts|severe/);
  assert.deepEqual(JSON.parse(json).a.last.choices,{'0e1':'ok','0u1':'miss','0u2':'major','0z':'major'});
});

test('quota reclaim trims only dated drafts and disposable samples for this learner, retries once',async t=>{
  const {data,store}=environment(t),m=await tab();
  const put=store.setItem;
  const old=JSON.stringify({when:1});
  data.set(key+'draft.old',old);
  data.set(key+'draft.legacy','{}');
  data.set(key+'draft.new',JSON.stringify({when:Date.now()}));
  data.set(key+'profile.p12345678.draft.old',old);
  data.set(key+'notes','[{"text":"keep"}]');
  data.set(key+'samples',JSON.stringify(Array.from({length:240},(_,i)=>i)));
  let attempts=0;
  store.setItem=(k,v)=>{
    if(k===key+'records'&&!attempts++)throw new DOMException('full','QuotaExceededError');
    put(k,v);
  };
  assert.ok(m.save('records',{a:record(100)}).reclaimed);
  assert.equal(attempts,2);
  assert.ok(!data.has(key+'draft.old'));
  for(const k of ['draft.new','draft.legacy','profile.p12345678.draft.old','notes','records'])assert.ok(data.has(key+k));
  assert.equal(m.read('samples').length,120);
  assert.equal(m.read('samples')[0],120);
});

test('memory fallback survives repeated failures and critical writes request a backup',async t=>{
  const {store}=environment(t),m=await tab();
  let warnings=0;
  m.warnStorage(()=>warnings++);
  const put=store.setItem;
  store.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
  assert.equal(m.save('draft.b',{a:['in progress','']}).reason,'quota');
  assert.equal(warnings,0);
  assert.equal(m.read('draft.b').a[0],'in progress');
  assert.equal(m.save('records',{a:record(50)}).reason,'quota');
  assert.equal(warnings,1);
  assert.equal(m.read('records').a.last.when,50);
  store.setItem=put;
  assert.ok(m.save('records',{a:record(50)}).ok);
  assert.ok(store.getItem(key+'records'));
});

test('two tabs preserve concurrent submissions before storage events and ignore another account',async t=>{
  const {data,store}=environment(t),seen={};
  const a=await tab((k,v)=>seen[k]=v),b=await tab();
  const x=a.read('records',{}),y=b.read('records',{});
  x.a=record(16);a.save('records',x);
  const oldValue=data.get(key+'records');
  y.b=record(20);b.save('records',y);
  a.handleStorageEvent({key:key+'profile.p12345678.records',storageArea:store});
  assert.deepEqual(seen,{});
  a.handleStorageEvent({key:key+'records',oldValue,storageArea:store});
  assert.equal(seen.records.a.last.when,16);
  assert.equal(seen.records.b.last.when,20);
  const z=b.read('records');
  z.a=record(30);b.save('records',z);
  seen.records.a=record(22);seen.records.b.saved=true;
  a.save('records',seen.records);
  assert.equal(a.read('records').a.last.when,30);
  assert.equal(a.read('records').b.saved,true);
});

test('merge notes, repairs, attempts and vocabulary per entry, retaining explicit resets',async t=>{
  environment(t);
  const a=await tab(),b=await tab();
  const note=(id,when)=>({title:id,text:'t',id,when});
  const step=when=>({stage:1,tries:1,when});
  a.save('notes',[note('x',10)]);
  b.read('notes');
  a.save('notes',[note('x',15),note('y',16)]);
  b.save('notes',[note('x',11),note('z',20)]);
  assert.deepEqual(a.read('notes'),[note('z',20),note('y',16),note('x',15)]);
  a.save('repairProgress',{x:step(12)});
  b.read('repairProgress');
  a.save('repairProgress',{x:step(15),y:step(20)});
  b.save('repairProgress',{x:step(13),z:step(30)});
  assert.deepEqual(a.read('repairProgress'),{x:step(15),y:step(20),z:step(30)});
  b.save('repairProgress',{x:step(15),y:step(20)});
  a.save('repairProgress',{x:step(15),y:step(21),z:step(30)});
  assert.deepEqual(b.read('repairProgress'),{x:step(15),y:step(21)});
  a.save('attempts',[{id:'a',when:1}]);b.save('attempts',[{id:'b',when:2}]);
  assert.equal(a.read('attempts').length,2);
  a.save('vocabSession',{answers:{credit:0}});b.save('vocabSession',{answers:{take:1}});
  assert.deepEqual(a.read('vocabSession').answers,{credit:0,take:1});
});

test('simultaneous writes on stale snapshots converge, then a recheck updates the same attempt',async t=>{
  const {data,writes}=environment(t),a=await tab(),b=await tab();
  const race=(k,x,y)=>{
    const address=key+k;
    a.save(k,x);
    const first=data.get(address);
    // Model both pages reading an empty image before either setItem reaches its peer.
    data.delete(address);
    b.save(k,y);
    const second=data.get(address);
    a.handleStorageEvent({key:address,oldValue:first,newValue:second});
    b.handleStorageEvent({key:address,oldValue:second,newValue:data.get(address)});
    return JSON.parse(data.get(address));
  };
  const rows=race('records',{a:record(1)},{b:record(2)});
  assert.deepEqual(Object.keys(rows),['a','b']);
  const attempts=race('attempts',[{id:'a',when:1,score:null}],[{id:'b',when:2,score:7}]);
  assert.equal(attempts.length,2);
  const oldValue=data.get(key+'attempts');
  attempts.find(x=>x.id==='a').score=8;
  a.save('attempts',attempts);
  const n=writes.length;
  b.handleStorageEvent({key:key+'attempts',oldValue,newValue:data.get(key+'attempts')});
  assert.equal(writes.length,n);
  assert.equal(b.read('attempts').find(x=>x.id==='a').score,8);
});

test('preview invocations stay in a session-only namespace',async t=>{
  const {data}=environment(t);
  const preview=new Map();
  for(const [k,value] of Object.entries({location:{search:'?preview=390'},sessionStorage:{
    getItem:k=>preview.get(k)??null,setItem:(k,v)=>preview.set(k,v)
  }})){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
  }
  const m=await tab();
  m.save('records',{a:record(1)});
  assert.equal(data.size,0);
  assert.ok(preview.has(key+'test.390.records'));
});

test('debounced writes coalesce, flush before a profile switch and respect a later reset',async t=>{
  const {data,writes}=environment(t),m=await tab();
  m.deferSave('samples',[1]);
  m.deferSave('samples',[1,2]);
  m.deferSave('prefs',{page:2});
  assert.deepEqual(writes,[]);
  m.flushDeferred();
  assert.deepEqual(writes,[key+'samples',key+'prefs']);
  assert.deepEqual(m.read('samples'),[1,2]);
  m.deferSave('samples',[1,2,3]);
  m.save('samples',[]);
  m.deferSave('prefs',{page:4});
  assert.equal(m.nameProfile('Other learner',true),'');
  assert.deepEqual(JSON.parse(data.get(key+'samples')),[]);
  assert.deepEqual(JSON.parse(data.get(key+'prefs')),{page:4});
  assert.equal(m.read('prefs',null),null);
  m.deferSave('prefs',{page:5});
  await new Promise(resolve=>setTimeout(resolve,350));
  assert.deepEqual(m.read('prefs'),{page:5});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {timeline,insights,dashboard,personalTip} from '../js/insights.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const db=compile(Object.fromEntries(files.map(k=>[k,read('bank/'+k+'.txt')])));
const exam=db.byId.get('exam115'),answers=exam.items.map(i=>i.basic);
const when=ago=>{const d=new Date();d.setDate(d.getDate()-ago);return d.getTime()};

test('legacy device data remains on main and profiles isolate all learner storage',async t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const data=new Map([['yixi.translation.v1.current',JSON.stringify('exam112')]]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)
  }});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage});
  const first=await import('../js/store.mjs?user1');
  assert.equal(first.read('current'),'exam112');
  const keys=['notes','records','samples','draft.exam112','attempts','theme','autoNano'];
  keys.forEach(k=>first.save(k,'one'));
  assert.ok(first.nameProfile('   ',true));
  assert.equal(first.nameProfile('New learner',true),'');
  const id=first.profile().id;
  assert.ok(id.startsWith('p'));
  assert.ok(first.nameProfile('new learner',true));
  assert.equal(first.nameProfile('Student'),'');
  assert.equal(first.profiles().length,2);
  for(const key of keys){assert.equal(first.read(key,null),null);first.save(key,'two')}
  const again=await import('../js/store.mjs?user2');
  assert.equal(again.profile().name,'Student');
  assert.equal(again.switchProfile('../main'),false);
  for(const key of keys)assert.equal(again.read(key),'two');
  first.switchProfile('main');
  for(const key of keys)assert.equal(first.read(key),'one');
  assert.equal(again.profile().id,id);
  assert.equal(again.read('records'),'two');
});

test('timeline updates one attempt and excludes assisted or pending grades from averages',()=>{
  const today=when(0),rec={exam115:{last:{when:today,score:7.5,a:answers,errors:[['perfect',1]],help:false}}};
  const rows=timeline([
    {when:when(1),id:'exam115',score:8},{when:today,id:'exam115',score:null},
    {when:when(3),id:'life2',score:0,help:true},{when:when(4),id:'life3',score:null},
    {when:today,id:'bad',score:8},{when:-1,id:'exam114',score:8}
  ],rec,db);
  assert.equal(rows.length,4);
  assert.doesNotMatch(JSON.stringify(rows),/English teachers/);
  const s=insights(rows,db);
  assert.equal(s.count,2);assert.equal(s.pending,1);assert.equal(s.perfect,1);
  assert.equal(s.average,'7.8');assert.equal(s.streak,2);
  assert.deepEqual(s.weak,[{tag:'perfect',count:1,times:1}]);
  assert.deepEqual(s.week.map(d=>d.count),[0,0,1,1,0,1,1]);
  assert.equal(s.breakdown.find(a=>a.id==='school').score,'7.8');
  assert.equal(s.breakdown.find(a=>a.id==='life').score,'—');
  const tip=when=>personalTip(rows,{when,errors:[['perfect',1]]},db.lessons.get('perfect'));
  assert.equal(tip(today),'');assert.match(tip(today+1000),/1 次/);
  assert.equal(timeline([...rows,...rows],rec,db).length,4);
  assert.equal(timeline(Array.from({length:1300},(_,i)=>({id:'school0',when:today-i,score:0})),{},db).length,1000);
});

test('personal feedback points back to an actual error and escapes profile names',()=>{
  const a=[answers[0].replace('have increased','increased'),answers[1]];
  const {score,errors}=grade(exam,a);
  const records={exam115:{done:true,last:{a,when:when(1),score,help:false,errors}}};
  const html=dashboard('<img src=x>',timeline([],records,db),records,db);
  assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);
  assert.match(html,/have increased/);assert.match(html,/課堂上的英語活動/);
  assert.match(html,/五大主題表現/);assert.match(html,/共扣 0.5 分/);
});




test('static app does not expose a public key, load remote scripts or call remote inference',()=>{
  const html=read('index.html'),sw=read('sw.js');
  assert.match(html,/connect-src 'self'/);
  assert.match(html,/script-src 'self'/);
  for(const [,path] of sw.matchAll(/'([a-z0-9./]+\.(?:mjs|html|txt))'/g)){
    const content=read(path);
    assert.doesNotMatch(content,/generativelanguage\.googleapis|cdn\.jsdelivr|x-goog-api-key|:generateContent|(?:AQ\.|AIza)[a-zA-Z0-9_-]{28,}/);
  }
});


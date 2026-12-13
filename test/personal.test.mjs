import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {timeline,insights,dashboard,personalTip} from '../js/insights.mjs';
import {reviewInput,reviewRequest,transfer,importedHints,mobileReview} from '../js/inference.mjs';
import {parseResult,schemaFor} from '../js/model.mjs';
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

test('Nano reviews all known answers and drills with English targets only',()=>{
  for(const q of [...db.sets,...[...db.lessons.values()].map(l=>({items:[l.drill]}))]){
    const r=grade(q,q.items.map(i=>i.basic));
    r.parts.forEach((p,i)=>{
      const job=reviewInput(q.items[i],p,{complete:true,previous:q.items[i-1]});
      assert.deepEqual(job.ids,['whole']);
      const req=reviewRequest(job.payload);
      assert.doesNotMatch(req.input,/[\u3400-\u9fff]/);
      assert.equal(JSON.parse(req.input).answer,q.items[i].basic);
      assert.deepEqual(req.responseConstraint.required,['c0']);
    });
  }
  const r=grade(exam,[answers[0],answers[1].replace('various listening and ','')]);
  const job=reviewInput(exam.items[1],r.parts[1],{complete:true,previous:exam.items[0]});
  const {input}=reviewRequest(job.payload);
  assert.equal(JSON.parse(input).context,answers[0]);
  assert.deepEqual(Object.values(JSON.parse(input).targets),['both listening and speaking','a variety of activities']);
  assert.equal(r.score,null);
});

test('model replies reject duplicates, foreign properties, decimals and executable content',()=>{
  for(const v of ['{"c0":1,"c0":2}','{"c0":8}','{"c0":"2"}','{"c0":2.0}','{"c1":1}','{"c0":3,"score":8}',
    '{"c0":2,"__proto__":1}','<svg>','[]','{"c0":-1}','{"c0":null}'])assert.equal(parseResult(v,1),null);
  assert.deepEqual(parseResult(' { "c1": 4, "c0": 0 } ',2),[0,4]);
  for(const n of [0,-1,9,2.5,Infinity])assert.throws(()=>schemaFor(n));
});

test('manual Gemini handoff is tied to this review and cannot change grades or import prose',()=>{
  const r=grade(exam,[answers[0],answers[1].replace('various listening and ','')]);
  const before=JSON.stringify(r);
  const job=transfer({...exam,notes:'PRIVATE'},r,'test-token');
  assert.doesNotMatch(job.request,/PRIVATE/);
  const checks=Object.fromEntries(job.keys.map(k=>[k,1]));
  const reply=JSON.stringify({token:'test-token',checks});
  assert.deepEqual(importedHints(reply,job),checks);
  for(const bad of [reply.replace('test-token','wrong'),reply.replace(':1',':8'),reply.replace(':1',':"hi"'),
    reply.replace('0whole','stale'),reply.replace('{','{"extra":1,'),'prose'+reply,reply+'<script>'])assert.equal(importedHints(bad,job),null);
  assert.equal(JSON.stringify(r),before);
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

test('whole mobile reply uses only this task and computes a separate estimate',()=>{
  const r=grade(exam,answers), job=transfer(exam,r,'session-1');
  const checks={'0whole':1,'1whole':2};
  const json=JSON.stringify({token:job.token,checks});
  const text='回饋\n扣分處數 1 2\n```json\n'+json+'\n```';
  assert.deepEqual(mobileReview(text,job),{hints:checks,estimate:'Gemini 估分 6.5 / 8　第 1 句 3.5 分、第 2 句 3 分'});
  assert.equal(mobileReview(json,job).estimate,'');
  for(const bad of ['9 3','2','3 3 3','1.5 2','-2 0'])assert.equal(mobileReview(text.replace('1 2',bad),job).estimate,'');
  for(const bad of [text+text,text+'<b>',text.replace('session-1','another'),text.replace(':2',':5'),'x'.repeat(16001)+text])assert.equal(mobileReview(bad,job),null);
  assert.equal(r.score,8);
});
test('each single-sentence exercise and a second-only response transfer on their own',()=>{
  const tasks=[...db.lessons.values()].map(l=>[{items:[l.drill]},[l.drill.basic]]);
  tasks.push([exam,['',answers[1]]]);
  for(const [q,a] of tasks){
    const job=transfer(q,grade(q,a),'only');
    const line=a.length;
    assert.deepEqual(job.lines,[line]);
    const reply='扣分處數 1\n'+JSON.stringify({token:job.token,checks:{[(line-1)+'whole']:1}});
    assert.equal(mobileReview(reply,job).estimate,'Gemini 估分 3.5 / 4');
  }
});

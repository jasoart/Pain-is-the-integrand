import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {compile,files,topics,levels,indexSearch,filterSets} from '../js/data.mjs';
import {grade,words} from '../js/grade.mjs';
import {cleanRecords,cleanNotes,stats,read,save,warnStorage} from '../js/store.mjs';

const file=x=>new URL('../'+x,import.meta.url);
const raw=Object.fromEntries(files.map(f=>[f,readFileSync(file('bank/'+f+'.txt'),'utf8')]));
const db=compile(raw), {sets,lessons}=db;
const q=sets[0], sample=q.items.map(i=>i.basic);
const resolve=(a,v='ok')=>{
  const c=Object.fromEntries(grade(q,a).parts.flatMap(p=>p.checks.map(m=>[m.id,v])));
  return grade(q,a,c);
};
test('255 balanced mocks, 4 past exams and 2 source examples',()=>{
  assert.equal(sets.length,261);assert.equal(db.byId.size,261);
  assert.equal(new Set(sets.map(q=>q.title)).size,261);
  assert.equal(new Set(sets.flatMap(q=>q.items.map(x=>x.zh))).size,522);
  for(const topic of Object.keys(topics)) for(const level of levels)
    assert.equal(sets.filter(q=>q.kind==='mock'&&q.topic===topic&&q.level===level).length,17);
  assert.equal(sets.filter(q=>q.source).length,2);
});
test('new mock titles require a valid difficulty without exposing it in the title',()=>{
  assert.equal(db.byId.get('school48').title,'午休時的鳥巢');
  for(const header of ['午休時的鳥巢','午休時的鳥巢|未知','午休時的鳥巢|基礎|進階'])
    assert.throws(()=>compile({...raw,school:raw.school.replace('午休時的鳥巢|基礎',header)}),/標題或難度/);
});
test('featured sets span all themes and levels and remain filterable',()=>{
  const featured=filterSets(sets,'','','','',{},'featured');
  assert.deepEqual(featured,sets.slice(246));
  for(const topic of Object.keys(topics))for(const level of levels)
    assert.equal(filterSets(sets,'',topic,level,'',{},'featured').length,1);
  assert.equal(filterSets(sets,'#247','','','new',{school48:{done:true}},'featured').length,0);
});

test('96 lesson cards have two distinct drills each, 192 unique examples in total',()=>{
  assert.equal(lessons.size,96);
  const examples=new Set();
  for(const l of lessons.values()){
    assert.equal(l.quizzes.length,2);assert.ok(l.rule&&l.title);
    for(const x of l.quizzes){
      assert.ok(x.good&&x.bad);assert.notEqual(x.good,x.bad);assert.doesNotMatch(x.example,/[[\]]/);
      examples.add(x.example);
    }
  }
  assert.equal(examples.size,192);
});
test('all 1044 translations and 522 mixed pairs pass, with valid aligned segments',()=>{
  for (const s of sets) {
    for(const x of s.items){
      assert.match(x.zh,/。$/);assert.ok(x.parts.length>=2);assert.equal(x.parts.length,x.chunks.length);
      assert.ok(x.parts.every(p=>p.trim()));assert.ok(x.chunks.every(Boolean));
      assert.notEqual(x.basic,x.advanced);
      for(const ref of [x.basic,x.advanced]){
        assert.match(ref,/^[A-Z].*[.]$/);assert.doesNotMatch(ref,/ {2}|[|/]/);
      }
    }
    for(const a of [s.items.map(x=>x.basic),s.items.map(x=>x.advanced),
      [s.items[0].basic,s.items[1].advanced],[s.items[0].advanced,s.items[1].basic]]){
      const result=grade(s,a);assert.equal(result.score,8,s.title);assert.equal(result.missing,0);
    }
  }
});
test('one sentence is not an eight point result, missing work has no grade',()=>{
  assert.equal(grade(q,['','']).score,null);
  const r=grade(q,[sample[0],'']);assert.equal(r.score,4);assert.equal(r.max,4);assert.equal(r.full,false);
  assert.equal(r.parts[1].score,null);
});
test('minimal changes preserve the rest of the sentence',()=>{
  const r=grade(q,['last month, our shcool set up a book exchange shelf at the library entrance',sample[1].replace('can leave','can to leave')]);
  assert.equal(r.score,6);assert.deepEqual(r.parts.map(p=>p.minimal),sample);
  assert.deepEqual(r.parts[0].marks.map(m=>m.code),['C2','S1','P2']);
});
test('repeat errors charged once, waived errors become chargeable if repeated elsewhere',()=>{
  const a=sample.map(t=>t.slice(0,-1));
  const r=grade(q,a);
  assert.equal(r.score,7.5);assert.equal(r.parts[1].marks[0].repeat,true);
  assert.equal(grade(q,a,{'0e0':'ok'}).parts[1].marks[0].cost,.5);
  const r2=resolve(['We should to leave.','They should to take books.']);
  assert.equal(r2.score,7.5);assert.ok(r2.parts[1].marks[0].repeat);
});
test('negative reversal, word lists and unseen paraphrases stay unscored until confirmed',()=>{
  for(const s of ['Our school did not set up a book exchange shelf at the library entrance last month.',
    'Last month school library entrance book exchange shelf set up our at.', 'hello', '校園 test.', 'hello'.repeat(140)]) {
    const r=grade(q,[s,sample[1]]);
    assert.equal(r.score,null,s);assert.ok(r.missing>0);
  }
  const a=['A swap shelf went up by the school library door last month.',sample[1]];
  assert.equal(resolve(a).score,8);assert.ok(resolve(a,'miss').score<8);
});
test('regional spellings, common synonyms and optional that',()=>{
  assert.deepEqual(words('neighbours recognised favourite colour'),words('neighbors recognised favorite color'));
  assert.deepEqual(words('I can’t.'),words('I cannot.'));
  const peer=db.byId.get('source1');
  assert.equal(grade(peer,['',peer.items[1].basic.replace('stick to','stand by')]).score,4);
  const home=sets.find(x=>x.title==='約好的晨跑');
  assert.equal(grade(home,[home.items[0].basic.replace('that I would','I would'),'']).score,4);
  const i=sets.find(x=>x.title==='選課的代價');
  assert.equal(grade(i,['',i.items[1].basic.replace('that paying','paying')]).score,4);
});
test('article checks use pronunciation, not just first letters',()=>{
  for(const s of ['A university is here.','An hour ago.','A useful book.','An honest student.','A European country.','An umbrella.','A one-way street.','An apple.']){
    assert.equal(grade(q,[s,'']).parts[0].marks.length,0,s);
  }
  assert.equal(grade(q,['A apple.','']).parts[0].marks[0].code,'N1');
});
test('deduction cannot cross the sentence floor',()=>{
  assert.equal(grade(q,['Test.',sample[1]],{'0z':'miss'}).score,4);
  const r=resolve(['i recieved advices from freinds at a apple shcool becuase thier libary seperate alot definately about the goverment',sample[1]],'miss');
  assert.equal(r.score,4);assert.equal(r.parts[1].score,4);
});
test('question text, topics, tags, and saved states are searchable',()=>{
  assert.ok(filterSets(sets,'關係子句','','','',{}).length>1);
  assert.equal(filterSets(sets,'','','','saved',{school0:{saved:true}})[0].id,'school0');
  assert.equal(filterSets(sets,'','tech','基礎','',{}).length,17);
  assert.equal(filterSets(sets,'羅東','','','',{})[0].id,'local0');
  const search=indexSearch(sets.flatMap(q=>q.items.map(x=>({title:x.zh,text:x.basic}))));
  assert.match(search('同儕壓力')[0].text,/peer pressure/);
});
test('backup validation ignores extra IDs and clamps text, invalid scores and choice keys',()=>{
  const r=cleanRecords({unknown:{done:true},school0:{last:{a:['A'.repeat(1000),'word'],score:42,choices:{'0e0':'ok',html:'evil'}}}},db);
  assert.deepEqual(Object.keys(r),['school0']);assert.equal(r.school0.last.a[0].length,700);
  assert.equal(r.school0.last.score,null);assert.deepEqual(r.school0.last.choices,{'0e0':'ok'});
  assert.equal(cleanNotes([{},null,{title:'Hi',text:'test'}]).length,1);
  assert.equal(stats({x:{last:{a:sample,score:8,help:true}}}).average,'—');
});
test('storage rejection still leaves a usable session',()=>{
  let called=false;warnStorage(()=>{called=true});
  save('test-key','test');assert.equal(read('test-key'),'test');assert.ok(called);
});
test('offline cache covers every dependency and is under the size budget',()=>{
  const sw=readFileSync(file('sw.js'),'utf8');
  const assets=[...sw.split('const ASSETS=[')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  let bytes=0,compressed=0;
  for(const f of new Set(assets)){
    assert.ok(existsSync(file(f)),f);
    const b=readFileSync(file(f));bytes+=b.length;compressed+=gzipSync(b).length;
  }
  for(const f of files)assert.ok(assets.includes('bank/'+f+'.txt'));
  // Keep a separate bound on the application shell as the authored corpus grows.
  const materials=files.map(f=>readFileSync(file('bank/'+f+'.txt')).length).reduce((a,b)=>a+b,0);
  // 522 explanations, 96 writing drills and their per-sentence phrase sets.
  assert.ok(materials<302000);
  // Includes the offline profile, per-prompt lattice, vocabulary lookup and
  // four-stage remedial exercises. Allow for 15 new sets and vector artwork.
  assert.ok(bytes-materials<280000);
  assert.ok(bytes<582000);
  assert.ok(compressed<248000);
  console.log({files:new Set(assets).size,bytes,compressed});
});
test('targeted constructions are corrected without rewriting acceptable alternatives',()=>{
  for(const [left,right] of [
    ['Let us to read.','Let us read.'],
    ['One of my friend has a bike.','One of my friends has a bike.'],
    ['Our school offer lunch.','Our school offers lunch.'],
    ['She is responsible of feeding the cat.','She is responsible for feeding the cat.'],
    ['We look forward to meet him.','We look forward to meeting him.'],
    ['We met in order to help them.','We met in order to help them.']
  ])assert.equal(grade(q,[left,'']).parts[0].minimal,right);
  const answer=sample[0].replace('entrance','door');
  const r=grade(q,[answer,'']).parts[0];
  assert.equal(r.score,null);assert.equal(r.checks[0].cost,0);
  assert.match(r.checks[0].detail,/entrance/);
});
test('exact phrase retrieval discards unrelated single-character matches',()=>{
  const docs=sets.flatMap(q=>q.items.map(i=>({title:i.zh,text:i.basic+' '+i.advanced})));
  const search=indexSearch(docs);
  assert.equal(search('同儕壓力',100).length,1);
  assert.equal(filterSets(sets,'#003','','','',{})[0].id,'local0');
  assert.ok(filterSets(sets,'假設語氣','','','',{}).length>=6);
});
test('service worker can serve the project and all offline dependencies without a network',async()=>{
  const {runInNewContext}=await import('node:vm');
  const scope='https://example.org/practice/';
  const cached=new Map(),events={};
  const self={registration:{scope},clients:{claim(){}},addEventListener:(k,f)=>{events[k]=f}};
  const caches={
    async open(){return {async addAll(requests){
      for(const req of requests){
        const f=req.url.slice(scope.length);
        assert.ok(existsSync(file(f)),f);
        cached.set(req.url,readFileSync(file(f),'utf8'));
      }
    }}},
    async keys(){return ['unrelated-app']},
    async match(k){return cached.get(k)}
  };
  const fetch=()=>{throw Error('No network')};
  runInNewContext(readFileSync(file('sw.js'),'utf8'),{self,caches,URL,Request,fetch});
  let promise;
  for(const e of ['install','activate']){
    events[e]({waitUntil:p=>{promise=p}});await promise;
  }
  async function offline(url){
    let res;events.fetch({request:new Request(url),respondWith:p=>{res=p}});return res;
  }
  assert.match(await offline(scope),/譯習室/);
  assert.equal(await offline(scope+'?preview=320#exam-115'),cached.get(scope+'index.html'));
  assert.equal(await offline(scope+'index.html#practice'),cached.get(scope+'index.html'));
  for(const [url,data] of cached)assert.equal(await offline(url),data);
  assert.equal(await offline(scope+'other.txt'),undefined);
  assert.equal(await offline('https://example.org/elsewhere/index.html'),undefined);
});

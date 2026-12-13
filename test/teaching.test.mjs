import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files,filterSets} from '../js/data.mjs';
import {grade,liveIssue} from '../js/grade.mjs';
import {drillView,reviewText,references,analysis} from '../js/feedback.mjs';
import {reviewInput,reviewRequest,reviewHint} from '../js/inference.mjs';
import {cleanRecords} from '../js/store.mjs';
import {cleanSamples,feedback} from '../js/learning.mjs';

const raw=Object.fromEntries(files.map(f=>[f,readFileSync(new URL('../bank/'+f+'.txt',import.meta.url),'utf8')]));
const db=compile(raw);
const exam=db.byId.get('exam115');
const basics=q=>q.items.map(x=>x.basic);
const example=(item,s)=>grade({items:[item]},[s]).parts[0];

test('every sentence has a distinct explanation and a complete, scoped alternate',()=>{
  const unique=new Set();
  for(const q of db.sets){
    const html=references(q),alternates=q.items.map(x=>x.alternative.sentence);
    for(const [i,item] of q.items.entries()){
      const {from,to,sentence}=item.alternative;
      assert.match(item.note,/。$/);
      unique.add(item.note);
      assert.equal(sentence,item.basic.replace(from,to));
      assert.notEqual(sentence,item.basic);
      assert.notEqual(sentence,item.advanced);
      assert.match(sentence,/^[A-Z].*\.$/);
      assert.doesNotMatch(sentence,/ {2}|[|/<>]/);
      assert.ok(html.includes(item.note));
      assert.ok(html.includes(sentence));
      assert.equal(liveIssue(item,sentence),null);
      const mixed=basics(q);
      mixed[i]=sentence;
      assert.equal(grade(q,mixed).score,8);
      // Preserving the replacement while adding a contradictory word is not a match.
      mixed[i]='Never '+sentence;
      assert.equal(grade(q,mixed).score,null);
    }
    assert.equal(grade(q,alternates).score,8);
  }
  assert.equal(unique.size,492);
  assert.ok(filterSets(db.sets,'according to their level','','','',{}).includes(exam));
});

test('bad alignment, truncated teaching files and orphan records fail during compilation',()=>{
  for(const data of [
    {teaching:raw.teaching.replace('at the library entrance>','no such phrase>')},
    {teaching:raw.teaching.split('\n').slice(1).join('\n')},
    {teaching:raw.teaching+'bad0|a>b|c>d|解說一。|解說二。\n'},
    {guides:raw.guides.split('\n').slice(1).join('\n')},
    {guides:raw.guides+'\n'+raw.guides.split('\n')[0]}
  ])assert.throws(()=>compile({...raw,...data}),/解題|替換|練習|考點/);
});

test('96 original writing prompts wait for an answer, accept both versions and pinpoint the contrasting error',()=>{
  const originals=new Set(db.sets.flatMap(q=>q.items.map(x=>x.zh)));
  const prompts=new Set();
  for(const lesson of db.lessons.values()){
    const item=lesson.drill,{bad,fix,why}=lesson.contrast;
    assert.ok(!originals.has(item.zh));
    prompts.add(item.zh);
    assert.equal(item.parts.length,item.chunks.length);
    assert.match(item.zh,/。$/);
    assert.notEqual(item.basic,item.advanced);
    const hidden=drillView(lesson);
    assert.ok(hidden.includes(item.zh));
    assert.ok(!hidden.includes(item.basic)&&!hidden.includes(item.advanced));
    assert.doesNotMatch(hidden,/穩健版|進階版|扣分/);
    for(const text of [item.basic,item.advanced]){
      const result=grade({items:[item]},[text]);
      assert.equal(result.score,4);
      assert.equal(result.full,false);
      assert.equal(result.missing,0);
      assert.match(text,/^[A-Z].*[.]$/);
    }
    const wrong=item.basic.replace(fix,bad);
    const p=example(item,wrong);
    assert.equal(p.score,3.5,lesson.id);
    assert.equal(p.minimal,item.basic);
    assert.equal(p.marks.length,1);
    const [m]=p.marks;
    assert.equal(p.text.slice(m.pos,m.pos+m.orig.length),m.orig);
    assert.equal(m.cost,.5);
    assert.ok(m.why&&why&&db.lessons.has(m.tag));
    const view=drillView(lesson,p);
    assert.match(view,/穩健版/);
    assert.match(view,/進階版/);
    assert.match(view,/drillDecide/);
    assert.doesNotMatch(view,/data-do="decide"|id="ai-|data-do="focus"/);
  }
  assert.equal(prompts.size,96);
});

test('an illustrative error never becomes a global substitution',()=>{
  for(const [id,s] of [['past','I return books every week.'],['present','They take the bus.'],
    ['only','We can solve this problem.'],['thanks','Thanks for your help.'],
    ['question','Where is the exit?'],['take','I spent ten minutes walking home.']]){
    const p=example(db.lessons.get(id).drill,s);
    assert.deepEqual(p.marks,[]);
    assert.equal(p.minimal,s);
  }
});

test('review payloads for all 492 prompts contain aligned evidence and stay within the input bound',()=>{
  for(const q of db.sets)for(const [i,item] of q.items.entries()){
    const p=example(item,'I am unsure.');
    const job=reviewInput({...item,secret:'unrelated'},p,{previous:q.items[i-1],notes:'private'});
    const payload=job.payload;
    assert.deepEqual(payload.equivalent,[item.alternative.from,item.alternative.to]);
    assert.equal(payload.note,item.note);
    assert.equal(payload.previousSource,q.items[i-1]?.zh);
    assert.equal(payload.guidance.topic,item.lesson.title);
    assert.equal(payload.focus.length,job.ids.length);
    assert.ok(payload.focus.some(f=>item.parts.includes(f.example)));
    const json=reviewRequest(payload).input;
    assert.doesNotMatch(json,/unrelated|private/);
    assert.ok(Buffer.byteLength(json)<=1800);
    const long=reviewInput(item,{...p,minimal:'z'.repeat(400)});
    assert.ok(long);
    assert.ok(Buffer.byteLength(reviewRequest(long.payload).input)<=1800);
    assert.doesNotMatch(json,/[\u3400-\u9fff]/);
    assert.equal(JSON.parse(json).answer,p.minimal);
    assert.ok(JSON.parse(json).renderings.includes(item.advanced));
  }
});

test('two missing concepts in one chunk are independent, reversible and survive import',()=>{
  const answers=basics(exam);
  answers[1]=answers[1].replace('various listening and ','');
  const r=grade(exam,answers),p=r.parts[1];
  const [a,b]=p.checks;
  assert.equal(r.missing,2);
  assert.notEqual(a.id,b.id);
  assert.equal(a.chunk,b.chunk);
  assert.equal(r.score,null);
  const job=reviewInput(exam.items[1],p,{previous:exam.items[0]});
  assert.deepEqual(job.payload.focus.map(f=>f.meaning),['聽、說','多樣']);
  assert.ok(job.payload.focus.every(f=>f.check&&f.example));
  assert.equal(job.payload.guidance.topic,'平行結構');
  assert.match(reviewHint(2,b),/多樣/);
  const choices={[a.id]:'miss',[b.id]:'miss'};
  assert.equal(grade(exam,answers,choices).score,7);
  choices[a.id]='ok';
  assert.equal(grade(exam,answers,choices).score,7.5);
  const cleaned=cleanRecords({exam115:{last:{a:answers,choices}}},db);
  assert.deepEqual(cleaned.exam115.last.choices,choices);
  const samples=feedback([],exam,1,p,b,'miss');
  assert.deepEqual(cleanSamples(samples),samples);
  assert.equal(samples.length,1);
  delete choices[b.id];
  const pending=grade(exam,answers,choices).parts[1];
  assert.deepEqual(reviewInput(exam.items[1],pending).ids,[b.id]);
  assert.equal(pending.score,null);
});

test('new exam qualifiers prompt specific questions without an automatic deduction',()=>{
  for(const [year,i,omit,meaning] of [
    [115,0,' in class','課堂上'],[114,0,' and creativity','創意'],
    [114,0,'imagination and ','想像'],[114,1,'science fiction ','科幻'],
    [113,0,'famous ','著名'],[113,1,'culture and ','文化'],[113,1,'good ','好的選舉結果'],
    [112,1,'should ','應該']
  ]){
    const q=db.byId.get('exam'+year),answers=basics(q);
    answers[i]=answers[i].replace(omit,'');
    const part=grade(q,answers).parts[i];
    assert.equal(part.score,null,meaning);
    assert.ok(part.checks.some(c=>c.desc.includes(meaning)&&!c.cost),meaning);
    assert.ok(part.checks.every(c=>db.lessons.has(c.tag)));
  }
});

test('grammar feedback is minimal, fixes the correct word and respects valid infinitives',()=>{
  const x=exam.items[0];
  for(const [wrong,correct] of [
    ['She suggested us to start early.','She suggested that we start early.'],
    ['They allowed us leave early.','They allowed us to leave early.'],
    ['You had better to go.','You had better go.'],
    ['The film is worth to see.','The film is worth seeing.'],
    ['I have difficulty to get up.','I have difficulty getting up.'],
    ['They have trouble to concentrate.','They have trouble concentrating.'],
    ['Each classes has a leader.','Each class has a leader.'],
    ['I am used to get up early.','I am used to getting up early.']
  ]){
    const p=example(x,wrong);
    assert.equal(p.minimal,correct);
    assert.equal(p.marks.length,1);
  }
  for(const text of ['I stopped to read the sign.','I stopped reading.',
    'This software is used to work from home.','I used to get up early.',
    'The family allowed us use of the car.','Each family has a story.','They suggested that we start early.']){
    assert.deepEqual(example(x,text).marks,[],text);
  }
});

test('a local review preview includes original answers only, never other records or the reference answers',()=>{
  const answers=['I see <img src=x> today.',''];
  const r=grade(exam,answers);
  const text=reviewText({...exam,notes:'student secrets'},r.parts);
  assert.ok(text.includes(answers[0]));
  assert.ok(text.includes(exam.items[0].zh));
  assert.match(text,/尚未作答/);
  assert.ok(!text.includes(exam.items[0].basic));
  assert.doesNotMatch(text,/student secrets/);
  assert.doesNotMatch(analysis(r.parts[0],0,{}),/<img/);
  assert.doesNotMatch(drillView(db.lessons.get('past'),r.parts[0]),/<img/);
  assert.equal(r.score,null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {analysis} from '../js/feedback.mjs';
import {cleanRecords,stats} from '../js/store.mjs';
import {categories} from '../js/remediation.mjs';

const bank=Object.fromEntries(files.map(key=>[key,readFileSync(new URL('../bank/'+key+'.txt',import.meta.url),'utf8')]));
const db=compile(bank);
const items=[...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)];
const school=db.byId.get('school0');
const single=(item,text)=>grade({items:[item]},[text]).parts[0];

test('all 618 prompts support scoped combinations, diagnoses and unseen input offline',()=>{
  assert.equal(items.length,618);
  for(const item of items){
    const {id,scoped}=item.plan;
    assert.ok(scoped.length&&item.swaps.length,id);
    assert.ok(scoped.every(r=>r.why&&db.lessons.has(r.tag)),id);
    if(item.contrast)assert.ok(Object.hasOwn(categories,item.contrast.code),id);
    const combined=item.swaps.reduce((s,r)=>s.slice(0,r.pos)+r.to+s.slice(r.end),item.basic);
    assert.equal(single(item,combined).estimate,4,id);
    const p=single(item,'Zqxvb yzqxb.');
    assert.equal(p.estimate,0,id);
    assert.equal(p.score,null);
    assert.ok(p.estimateNote&&p.checks.length,id);
    assert.match(analysis(p,0,item),/暫估 0 \/ 4/);
    assert.ok(!p.checks.some(c=>c.cost));
  }
});

test('only the intended sentence gets credit, including rewording and errors',()=>{
  const answers=['Last month, our school installed a book swap shelf at the entrance to the library.',
    'Students may drop off books that they have read and take one that appeals to them.'];
  assert.equal(grade(school,answers).score,8);
  assert.ok(grade(school,answers.toReversed()).estimate<4);
  const bad=answers[1].replace('may drop','may drops');
  const r=grade(school,[answers[0],bad]);
  assert.equal(r.estimate,7.5);
  assert.equal(r.parts[1].minimal,answers[1]);
  assert.equal(r.parts[1].marks[0].teacherCode,'F');
});

test('unconfirmed estimates reflect content, sequence, polarity and scope',()=>{
  const evaluate=text=>single(school.items[0],text);
  for(const text of ['Xyz.', 'My cat likes to eat fish.', '這裡是中文。', '123?!', '🎈']){
    assert.equal(evaluate(text).estimate,0,text);
  }
  assert.equal(evaluate('').estimate,null);
  assert.equal(evaluate('昨天').score,0);
  assert.ok(evaluate('Last month.').estimate<=1.5);
  const list=evaluate('Last month school library entrance book exchange shelf set up our at.');
  assert.ok(list.estimate<=1.5);
  assert.match(list.estimateNote,/順序/);
  const switched=evaluate('The library set up a book exchange shelf at our school entrance last month.');
  assert.match(switched.checks[0].detail,/互換/);
  assert.ok(switched.estimate<4);
  const negated=evaluate(school.items[0].basic.replace('set up','did not set up'));
  assert.equal(negated.estimate,3.5);
  assert.equal(negated.checks[0].code,'M3');
  assert.equal(negated.score,null);
  const repeated=evaluate(school.items[0].basic.repeat(3));
  assert.ok(repeated.estimate<=1.5);
});

test('multiple distinct detail changes have positions, reversible estimates and persistent choices',()=>{
  const q=db.byId.get('school1');
  const a=['Every evening, our class spends 20 hours reading the newspaper.',q.items[1].basic];
  const r=grade(q,a);
  assert.equal(r.estimate,6.5);
  assert.equal(r.score,null);
  const checks=r.parts[0].checks;
  assert.deepEqual(checks.map(c=>c.orig),['evening','20','hours']);
  for(const c of checks)assert.equal(a[0].slice(c.pos,c.pos+c.orig.length),c.orig);
  const choices=Object.fromEntries(checks.map(c=>[c.id,'miss']));
  const records=cleanRecords({school1:{done:true,last:{a,estimate:r.estimate,choices}}},db);
  assert.equal(stats(records).average,'—');
  assert.equal(records.school1.last.estimate,6.5);
  const confirmed=grade(q,a,records.school1.last.choices);
  assert.equal(confirmed.score,r.estimate);
  assert.equal(confirmed.parts[0].minimal,q.items[0].basic.replace('ten','10'));
  assert.equal(grade(q,a,{[checks[1].id]:'ok'}).estimate,7);
  const exam=db.byId.get('exam115').items[0];
  const pair=single(exam,exam.basic.replace('teachers','students').replace('increased','decreased'));
  assert.equal(pair.estimate,3);
  assert.match(pair.checks[0].desc,/人物身分/);
  assert.match(pair.checks[1].desc,/比較方向/);
});

test('repeated suspected spelling costs once, including when sentence two is confirmed first',()=>{
  const q=db.byId.get('exam115');
  const a=q.items.map(x=>x.basic.replace('English','Englsih'));
  const r=grade(q,a);
  assert.equal(r.estimate,7.5);
  assert.equal(grade(q,a,{[r.parts[1].checks[0].id]:'miss'}).estimate,7.5);
});

test('invalid substitution and contrast sets fail closed',()=>{
  for(const [key,edit] of [
    ['school-swaps',s=>s.replace('set up>','made up>')],
    ['school-swaps',s=>s.replace('set up>installed','set up>installed|set>placed')],
    ['school-swaps',s=>s+s],
    ['other-swaps',s=>s.slice(s.indexOf('\n')+1)],
    ['contrasts',s=>s.replace('Even though','Though nobody')]
  ])assert.throws(()=>compile({...bank,[key]:edit(bank[key])}),/替換|錯例/);
});

test('a local grammar contrast explains the exact point without rewriting an unconfirmed answer',()=>{
  const item=school.items[0];
  for(const [from,to,code,tip] of [
    ['a book','book','A','冠詞'],['at the','in the','P','介系詞']
  ]){
    const text=item.basic.replace(from,to),p=single(item,text);
    assert.equal(p.estimate,3.5);
    assert.equal(p.checks[0].teacherCode,code);
    assert.ok(p.checks[0].desc.includes(tip));
    assert.equal(p.minimal,text);
    assert.equal(grade(school,[text],{[p.checks[0].id]:'ok'}).score,4);
  }
});

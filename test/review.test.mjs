import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {analysis,drillView} from '../js/feedback.mjs';
import {cleanRecords} from '../js/store.mjs';
import {cleanSamples,feedback} from '../js/learning.mjs';

const db=compile(Object.fromEntries(files.map(f=>[f,readFileSync(new URL('../bank/'+f+'.txt',import.meta.url),'utf8')])));
const q=db.byId.get('exam115');
const [first,second]=q.items.map(x=>x.basic);
test('reports are self-contained and escape submitted text',()=>{
  const text='A+B & 100% #1? "It’s fine" / 中文 😊\n</textarea><img src=x>&q=other';
  const r=grade(q,[text,'']);
  const html=analysis(r.parts[0],0,q.items[0]);
  assert.match(html,/&lt;img/);
  assert.doesNotMatch(html,/<img|<a |clipboard|<textarea|onclick|window\.open/);
  assert.ok(!html.includes(second));
  assert.match(analysis(r.parts[1],1,q.items[1]),/尚未作答/);
  const bundle=readFileSync(new URL('../release.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(bundle,/chatgpt|copyReview|複製提示詞|clipboard|api\.openai/i);
});

test('two independent omissions are both estimated before confirmation',()=>{
  const answers=[first,second.replace('various listening and ','')];
  const r=grade(q,answers),checks=r.parts[1].checks;
  assert.equal(checks.length,2);
  assert.ok(checks.every(c=>!c.majorEligible&&c.estimateCost===.5));
  assert.deepEqual(r.range,[7,8]);
  assert.equal(r.estimate,7);
  const next=grade(q,answers,{[checks[0].id]:'ok'});
  assert.equal(next.estimate,7.5);
  assert.equal(next.missing,1);
  assert.equal(next.score,null);
});

test('a single drill grades locally, including new wording and long submissions',()=>{
  const lesson=db.lessons.get('past'),item=lesson.drill;
  for(const text of [item.basic,'Here is my own translation.','A'+'詞'.repeat(699)]){
    const p=grade({items:[item]},[text]).parts[0];
    const html=drillView(lesson,p);
    assert.ok(html.includes(item.zh)&&html.includes(text)&&html.includes(p.estimate+' / 4'));
    assert.doesNotMatch(html,/<a |undefined|尚未作答|第 2 句/);
  }
});

test('a near spelling match is one reversible question, never a second omission penalty',()=>{
  const a=[first,second.replace('speaking','spekaing')];
  const pending=grade(q,a),p=pending.parts[1],[c]=p.checks;
  assert.equal(pending.score,null);
  assert.equal(pending.missing,1);
  assert.equal(c.teacherCode,'SP');
  assert.equal(c.cost,0);
  assert.equal(c.majorEligible,false);
  assert.match(c.detail,/speaking/);
  assert.equal(p.minimal,a[1]);
  assert.equal(grade(q,a,{[c.id]:'ok'}).score,8);
  const choices={[c.id]:'miss'};
  const confirmed=grade(q,a,choices);
  assert.equal(confirmed.score,7.5);
  assert.equal(confirmed.parts[1].minimal,second);
  assert.equal(confirmed.tags[0],'spell');
  assert.deepEqual(cleanRecords({exam115:{last:{a,choices}}},db).exam115.last.choices,choices);
  assert.equal(cleanSamples(feedback([],q,1,p,c,'miss')).length,1);
  for(const s of [second.replace('speaking','reading'),second.replace('students','student'),a[1]+' 中文',a[1].replace('They','They never')]){
    const result=grade(q,[first,s]);
    assert.notEqual(result.score,8);
    assert.ok(result.parts[1].checks.every(x=>x.teacherCode!=='SP'));
  }
});

test('the same confirmed spelling slip across two sentences costs only half a point',()=>{
  const a=[first,second].map(s=>s.replaceAll('English','Englsih'));
  // Keep a single mismatch in each sentence.
  a[0]=a[0].replace('Englsih','English');
  const pending=grade(q,a);
  const choices=Object.fromEntries(pending.parts.map(p=>[p.checks[0].id,'miss']));
  const r=grade(q,a,choices);
  assert.equal(r.score,7.5);
  assert.equal(r.parts[1].checks[0].repeat,true);
  assert.deepEqual(r.parts.map(p=>p.minimal),[first,second]);
});

test('spacing and line breaks never move correction spans or hide scoped errors',()=>{
  for(const item of [...db.sets.flatMap(s=>s.items),...[...db.lessons.values()].map(l=>l.drill)]){
    for(const rule of item.plan.scoped){
      const text=rule.wrong.replaceAll(' ','  \n');
      const p=grade({items:[item]},[text]).parts[0];
      assert.equal(p.score,3.5,item.plan.id+' '+text);
      assert.equal(p.marks.length,1);
      const [mark]=p.marks;
      assert.equal(text.slice(mark.pos,mark.pos+mark.orig.length),mark.orig);
      assert.equal(p.minimal.replace(/\s+/g,' '),rule.wrong.slice(0,rule.pos)+rule.fix+rule.wrong.slice(rule.pos+rule.original.length));
    }
  }
});

test('outer quotes, lowercase starts and mixed punctuation do not block two independent repairs',()=>{
  const bad=second.replace('They','they').replace(' into ','  to  ').replace('based on','based\nof').slice(0,-1);
  const a=['“'+first.slice(0,-1)+'”',bad+'。'];
  const r=grade(q,a);
  assert.equal(r.score,6);
  assert.equal(r.parts[0].minimal,'“'+first+'”');
  assert.equal(r.parts[1].minimal,second.replace(' into ','  into  ').replace('based on','based\non'));
  assert.equal(r.parts[1].marks.find(m=>m.code==='P2').repeat,true);
  for(const p of r.parts)for(const m of p.marks)assert.equal(p.text.slice(m.pos,m.pos+m.orig.length),m.orig);
});

test('limited paraphrases and optional object relatives never erase required subjects or change polarity',()=>{
  const school=db.byId.get('school0'),basic=school.items[1].basic;
  for(const relative of ['that','which']){
    const rewritten=basic.replace('books they','books '+relative+' they');
    assert.equal(grade(school,['Our school set up a book exchange shelf at the library entrance last month.',rewritten]).score,8);
  }
  assert.equal(grade(school,['',basic.replace('that interests','interests')]).score,null);
  const a=['Currently, more and more high school English teachers have increased the proportion of English they use in class.',
    'They split students into different groups according to their level of English and organise a wide range of listening and speaking activities.'];
  assert.equal(grade(q,a).score,8);
  assert.equal(grade(q,[a[0].replace('have increased','have not increased'),a[1]]).score,null);
  const cleft=db.lessons.get('cleft').drill;
  assert.ok(cleft.basic.includes(' that '));
  assert.equal(grade({items:[cleft]},[cleft.basic.replace(' that ',' ')]).score,null);
});

test('a standalone second exam sentence cannot trigger the first sentence tense hint',()=>{
  const p=grade({items:[q.items[1]]},[second.replace('conduct','run')]).parts[0];
  assert.ok(p.missing>0);
  assert.ok(p.checks.every(c=>c.code!=='T3'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {reviewPanel,reviewText,drillView} from '../js/feedback.mjs';
import {cleanRecords} from '../js/store.mjs';
import {cleanSamples,feedback} from '../js/learning.mjs';

const db=compile(Object.fromEntries(files.map(f=>[f,readFileSync(new URL('../bank/'+f+'.txt',import.meta.url),'utf8')])));
const q=db.byId.get('exam115');
const [first,second]=q.items.map(x=>x.basic);
const teacher='https://chatgpt.com/plugins';
const chat='https://chatgpt.com/';
const links=html=>[...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')));
const link=html=>links(html)[0];
const preview=html=>html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1].replace(/&(?:amp|lt|gt|quot|#39|#x27);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&#x27;':"'"})[m]);

test('blank ChatGPT link requires plugin selection and preview preserves delimiters',()=>{
  const text='A+B & 100% #1? "It’s fine" / 中文 😊\n</textarea><img src=x>&q=other';
  const r=grade(q,[text,'']);
  const input={...q,notes:'SECRET',profile:'SECRET',attempts:['SECRET']};
  const html=reviewPanel(input,r.parts),url=link(html);
  assert.equal(url.origin+url.pathname,chat);
  const prompt=preview(html);
  assert.match(prompt,/批改前外掛審查｜必須先執行/);
  assert.match(prompt,/實際查閱其 KB01 評分規格/);
  assert.match(prompt,/審查 A｜未選取、無法確認選取或尚未啟用/);
  assert.match(prompt,/審查 B｜已選取但無法實際讀取 KB01/);
  assert.match(prompt,/審查 C｜確認外掛已選取且 KB01 實際讀取成功/);
  assert.match(prompt,/不分析、不給分、不提供答案或一般複核/);
  assert.match(prompt,/必須重新執行審查/);
  assert.match(prompt,/不可只憑使用者確認判定成功/);
  assert.match(prompt,/直接沿用同一對話的原題與作答/);
  assert.match(prompt,/不可拆成逐字扣分/);
  assert.match(prompt,/M 語意、STR 句構/);
  assert.ok(html.includes('href="'+teacher+'"'));
  assert.match(html,/用 @ 或外掛選單選取/);
  assert.match(html,/確認選取後才貼上/);
  assert.equal(url.href,chat);
  assert.equal(links(html)[1].href,teacher);
  assert.doesNotMatch(html,/hints=|plugin:gpt-|chatgpt\.com\/g\//);
  assert.equal(prompt,reviewText(input,r.parts));
  assert.ok(prompt.includes(text));
  assert.match(prompt,/尚未作答/);
  assert.match(prompt,/只評已作答的一句/);
  assert.match(html,/target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/<img|SECRET|onclick|window\.open/);
  assert.ok(!html.includes(first)&&!html.includes(second));
  assert.match(html,/data-do="copyReview"/);
  assert.equal(reviewPanel(q,grade(q,['','']).parts),'');
});

test('review includes both actual answers, but only outstanding checks and no reference hints',()=>{
  const answers=[first.replace('Nowadays','Now'),second.replace('various listening and ','')];
  const r=grade(q,answers),checks=r.parts[1].checks;
  assert.equal(checks.length,2);
  assert.ok(checks.every(c=>!c.majorEligible));
  assert.deepEqual(r.range,[7,8]);
  const next=grade(q,answers,{[checks[0].id]:'ok'});
  const prompt=preview(reviewPanel(q,next.parts));
  assert.match(prompt,/滿分 8 分/);
  assert.ok(q.items.every(i=>prompt.includes(i.zh)));
  assert.ok(answers.every(a=>prompt.includes(a)));
  assert.ok(!prompt.includes(checks[0].desc)&&prompt.includes(checks[1].desc));
  assert.ok(!prompt.includes(first)&&!prompt.includes(second));
  assert.doesNotMatch(reviewText(q,grade(q,answers,{'1z':'miss'}).parts),/待核對　/);
});

test('long answers retain a full preview and plain ChatGPT page',()=>{
  const answers=['A'+'字'.repeat(699),'B'+'詞'.repeat(699)];
  const html=reviewPanel(q,grade(q,answers).parts);
  assert.equal(link(html).href,chat);
  assert.equal(links(html)[1].href,teacher);
  assert.ok(html.includes('href="'+teacher+'"'));
  assert.ok(answers.every(a=>html.includes(a)));
  assert.match(html,/<details open>/);
  const clipped=grade(q,['Example\uD83D','']);
  assert.ok(preview(reviewPanel(q,clipped.parts)).includes('Example\uFFFD'));
});

test('one-sentence practice uses its own prompt and only offers the link after an uncertain attempt',()=>{
  const lesson=db.lessons.get('past'),item=lesson.drill;
  const part=s=>grade({items:[item]},[s]).parts[0];
  assert.ok(!drillView(lesson).includes(teacher));
  assert.ok(!drillView(lesson,part(item.basic)).includes(teacher));
  const text='Here is my own translation.';
  const prompt=preview(drillView(lesson,part(text)));
  assert.ok(prompt.includes(item.zh)&&prompt.includes(text));
  assert.ok(!prompt.includes(q.items[0].zh));
  assert.doesNotMatch(prompt,/undefined|尚未作答|第 2 句/);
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

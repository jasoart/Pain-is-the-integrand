import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {choiceCost,scoreFor} from '../js/teacher-rules.mjs';
const db=compile(Object.fromEntries(files.map(k=>[k,readFileSync(new URL('../bank/'+k+'.txt',import.meta.url),'utf8')])));
test('all 522 bank sentences and 96 drills have distinct grading plans',()=>{
 const items=[...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)];
 assert.equal(items.length,618);assert.equal(new Set(items.map(i=>i.plan.id)).size,618);
 for(const i of items){assert.equal(i.plan.units.length,i.chunks.length);assert.ok(i.plan.focus);assert.equal(grade({items:[i]},[i.basic]).score,4);assert.equal(grade({items:[i]},[i.advanced]).score,4);}
});
test('KB01 weighted errors and lower and upper bounds',()=>{
 assert.equal(choiceCost('miss',true),.5);assert.equal(choiceCost('major',true),1);assert.equal(choiceCost('major',false),0);assert.equal(scoreFor(8),0);assert.equal(scoreFor(0,true),1.5);
});
test('free paraphrase is never penalized only because it is not a reference',()=>{
 const q=db.sets[0],r=grade(q,['I might choose another way to say it.','']);
 assert.equal(r.score,null);assert.ok(r.parts[0].checks.length);assert.ok(r.parts[0].checks.every(c=>c.cost===0));
});

test('scoped errors identify a specific wrong span',()=>{
 const items=[...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)];let count=0;
 for(const item of items)for(const rule of item.plan.scoped){count++;const p=grade({items:[item]},[rule.wrong]).parts[0];assert.ok(p.marks.some(m=>m.cost>0),rule.wrong);assert.notEqual(p.minimal,p.text);}
 assert.ok(count>100);
});
test('linked noun and verb agreement has one root deduction',()=>{
 const p=grade({items:[db.sets[0].items[0]]},['Many senior high school has increased the number of activities.']).parts[0];const marks=p.marks.filter(m=>m.orig.includes('school'));assert.equal(marks.length,1);assert.equal(marks[0].cost,.5);assert.equal(marks[0].fix,'schools have');
});

test('every multi-segment prompt has scoped omission checks',()=>{for(const q of db.sets)for(const i of q.items){assert.equal(i.plan.omissions.length,i.parts.length>1?i.parts.length:0);}});


test('per-prompt lattice repairs two separate errors in one response',()=>{
 const i=db.byId.get('exam115').items[1],a=i.basic.replace('into different','to different').replace('based on','based of');
 const p=grade({items:[i]},[a]).parts[0];assert.equal(p.minimal,i.basic);assert.equal(p.score,3);assert.equal(p.marks.filter(m=>m.cost).length,2);
});
test('additional complete historical paraphrases and all scoped accepted alternatives remain valid',()=>{
 for(const item of [...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)])for(const a of item.plan.accepted)assert.equal(grade({items:[item]},[a]).score,4,a);
});
test('pending marks show bounded review range without assigning a grade',()=>{
 const r=grade(db.sets[0],['I am not sure.','']);assert.equal(r.score,null);assert.ok(r.range[0]>=0&&r.range[1]<=4&&r.range[0]<=r.range[1]);
});


test('repeated same error in two positions is charged only once',()=>{
 const item=db.byId.get('life13').items[1];const a=item.basic.replaceAll('it is','it are');const p=grade({items:[item]},[a]).parts[0];assert.equal(p.minimal,item.basic);assert.equal(p.score,3.5);assert.equal(p.marks.filter(m=>m.cost).length,1);
});
test('ambiguous spans with an identical repair do not block two clear corrections',()=>{
 const item=db.byId.get('tech20').items[1];const a='It are easy of us to forget that some problems worth solving take time to think through.';const p=grade({items:[item]},[a]).parts[0];assert.equal(p.minimal,item.basic);assert.equal(p.score,3);
});


test('morning run paraphrase with surrounding quotation marks scores full marks',()=>{
 const q=db.byId.get('life0');for(const s of ['Last week, I promised to keep my friend company on his morning runs every day.','"Last week, I promised to keep my friend company on his morning runs every day."']){const r=grade(q,[s,'']);assert.equal(r.score,4);assert.equal(r.missing,0);}
 const wrong=grade(q,['Next week, I promised to keep my friend company on his morning runs every day.','']);assert.notEqual(wrong.score,4);
});

 test('extra sentence break requires review',()=>{const item=db.byId.get('life0').items[0],p=grade({items:[item]},[item.basic.replace('Last week','Last. week')]).parts[0];assert.equal(p.score,null);assert.ok(p.checks.some(c=>c.id==='0uextra'));});

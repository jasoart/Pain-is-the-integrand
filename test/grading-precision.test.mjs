import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade,liveIssue} from '../js/grade.mjs';
import {cleanRecords} from '../js/store.mjs';

const db=compile(Object.fromEntries(files.map(name=>[name,readFileSync(new URL('../bank/'+name+'.txt',import.meta.url),'utf8')])));
const set=id=>db.byId.get(id);
const part=text=>grade(set('school0'),[text]).parts[0];

test('a quantity accepts equivalent digits, including at the start, without treating pronouns as numbers',()=>{
  for(const [id,index,version,from,to] of [
    ['school1',0,'basic','ten','10'],['school5',0,'basic','two','2'],
    ['world0',0,'advanced','Three','3'],['life10',0,'basic','fifty','50']
  ]){
    const item=set(id).items[index],text=item[version].replace(from,to);
    assert.notEqual(text,item[version]);
    assert.equal(grade({items:[item]},[text]).score,4,text);
  }
  assert.equal(grade(set('school0'),['',set('school0').items[1].basic.replace('one','1')]).score,null);
});

test('a changed quantity, time or comparison is a single reversible check with the submitted span',()=>{
  for(const [id,from,to,kind,fix] of [
    ['school1','ten','20','數量','10'],['school1','minutes','hours','時間','minutes'],
    ['life0','Last','Next','時間','Last'],['exam115','increased','decreased','比較方向','increased']
  ]){
    const q=set(id),a=q.items.map(item=>item.basic);
    a[0]=a[0].replace(from,to).replaceAll(' ',' \n ');
    const pending=grade(q,a),p=pending.parts[0],[c]=p.checks;
    assert.equal(pending.score,null);
    assert.equal(pending.missing,1);
    assert.deepEqual(pending.range,[7.5,8]);
    assert.ok(c.desc.includes(kind)&&c.desc.includes(to));
    assert.equal(c.teacherCode,'M');
    assert.equal(c.orig,to);
    assert.equal(p.text.slice(c.pos,c.pos+c.orig.length),to);
    assert.equal(p.minimal,a[0]);
    assert.equal(grade(q,a,{[c.id]:'ok'}).score,8);
    const choices={[c.id]:'miss'};
    const confirmed=grade(q,a,choices);
    assert.equal(confirmed.score,7.5);
    assert.equal(confirmed.parts[0].minimal,a[0].replace(to,fix));
    assert.deepEqual(cleanRecords({[id]:{last:{a,choices}}},db)[id].last.choices,choices);
  }
});

test('plural possessives survive normalization and missing apostrophes no longer earn full marks',()=>{
  for(const [id,from,owner] of [['school4',"classmates'",'classmates'],['exam115','their',"the students"]]){
    const q=set(id),text=q.items[1].basic.replace(from,owner);
    const p=grade(q,['',text]).parts[1];
    assert.equal(p.score,3.5);
    assert.equal(p.marks[0].teacherCode,'N');
    assert.equal(p.minimal,text.replace(owner,owner+"'"));
    assert.equal(grade(q,['',p.minimal.replace("'","’")]).score,4);
  }
});

test('scoped inflections combine and restore the same reference without rewriting other words',()=>{
  const q=set('school0'),ref=q.items[1].basic;
  const wrong=ref.replace('can leave','can leaves').replace('they have','they has');
  const p=grade(q,['',wrong]).parts[1];
  assert.equal(p.minimal,ref);
  assert.deepEqual(p.marks.map(m=>m.teacherCode),['F','SV']);
  assert.equal(p.score,3);
  for(const [id,index,from,to,code] of [
    ['school1',0,'minutes','minute','N'],['school1',1,'helps','help','SV'],
    ['life1',0,'makes','make','SV'],['world3',0,'we live','we lives','SV']
  ]){
    const item=set(id).items[index];
    const result=grade({items:[item]},[item.basic.replace(from,to)]).parts[0];
    assert.equal(result.minimal,item.basic);
    assert.equal(result.score,3.5);
    assert.equal(result.marks[0].teacherCode,code);
  }
});

test('free translations keep embedded nouns, coordinated subjects, separate time clauses and purpose infinitives',()=>{
  for(const text of [
    'Helping students is a good idea.', 'One way to help people is to listen.',
    'My friend and I are happy.', 'She and he have finished.',
    'They have finished the work they started yesterday.',
    'I have visited a museum in the last week.', 'They have opened a new school since last year.',
    'We do what we can to help others.', 'I did everything I could to help him.',
    'Because it rained, so many people stayed home.'
  ]){
    assert.deepEqual(part(text).marks,[],text);
    assert.equal(liveIssue(set('school0').items[0],text),null,text);
  }
  for(const [wrong,correct] of [
    ['We didn’t went home.','We didn’t go home.'],['It does not means that.','It does not mean that.'],
    ['I cannot makes it.','I cannot make it.'],['He and I can to go.','He and I can go.'],
    ['Yesterday I have met her.','Yesterday I met her.'],['They have visited the school last year.','They visited the school last year.'],
    ['Because it rained, so we stayed home.','Because it rained, we stayed home.']
  ])assert.equal(part(wrong).minimal,correct,wrong);
});

test('new questions explain local grammar mistakes without changing the rest of the answer',()=>{
  for(const [id,i,original,wrong] of [
    ['school48',0,'takes','take'],['school49',0,'has doubled','have doubled'],
    ['school50',0,'whether we had','whether had we'],['school50',1,'did we realize','we realized'],
    ['tech48',1,'the fruit comes','does the fruit come'],['tech49',0,"customers'","customers"],
    ['world48',1,'they can','can they'],['world49',1,'hitting','hit'],
    ['world50',1,'depends on','depends of'],['local48',1,'let us try','let us to try'],
    ['local50',0,'Hsinchu','hsinchu'],['life48',1,'to look','look'],
    ['life50',0,'that I realized','I realized']
  ]){
    const item=set(id).items[i],answer=item.basic.replace(original,wrong);
    const p=grade({items:[item]},[answer]).parts[0];
    assert.equal(p.minimal,item.basic,id);
    assert.equal(p.score,3.5,id);
    assert.ok(p.marks[0].why&&db.lessons.has(p.marks[0].tag));
  }
});

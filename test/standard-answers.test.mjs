import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';

const bank=Object.fromEntries(files.map(name=>[
  name,readFileSync(new URL('../bank/'+name+'.txt',import.meta.url),'utf8')
]));
const {sets,lessons,byId}=compile(bank);
const references=item=>[item.basic,item.advanced,item.alternative?.sentence].filter(Boolean);
const copied=sentence=>'  “'+sentence.replaceAll("'",'’').replace(' ','\n  ')+'”  ';

test('every standard and alternate answer can complete its own question in a mixed pair',()=>{
  for(const q of sets){
    for(const first of references(q.items[0])){
      for(const second of references(q.items[1])){
        const label=q.id+' / '+first+' / '+second;
        const result=grade(q,[copied(first),copied(second)]);
        assert.equal(result.score,8,label);
        assert.equal(result.missing,0,label);
        assert.deepEqual(result.parts.map(part=>part.score),[4,4],label);
        assert.deepEqual(result.parts.map(part=>part.checks),[[],[]],label);
      }
    }
  }
});

test('both standard answers can complete each lesson writing drill',()=>{
  for(const lesson of lessons.values()){
    const q={items:[lesson.drill]};
    for(const answer of references(lesson.drill)){
      const label=lesson.id+' / '+answer;
      const result=grade(q,[copied(answer)]);
      assert.equal(result.score,4,label);
      assert.equal(result.max,4,label);
      assert.equal(result.missing,0,label);
      assert.deepEqual(result.parts[0].checks,[],label);
    }
  }
});

test('an accepted sentence boundary belongs to its own answer and location',()=>{
  const parts=['We set up a bookshelf,','and students began borrowing books.'];
  const item={
    zh:'我們搭起書架，學生開始借書。',
    chunks:['我們搭起書架，','學生開始借書。'],
    parts,
    basic:parts.join(' '),
    advanced:'We put up a bookshelf; students started borrowing books.',
    lesson:lessons.get('parallel')
  };
  const q={items:[item]};
  for(const answer of references(item)) assert.equal(grade(q,[answer]).score,4,answer);

  for(const answer of [
    'We set. up a bookshelf, and students began borrowing books.',
    'We put up; a bookshelf students started borrowing books.'
  ]){
    const result=grade(q,[answer]);
    assert.equal(result.score,null,answer);
    assert.equal(result.parts[0].marks.length,0,answer);
    assert.ok(result.parts[0].checks.some(check=>check.id==='0uextra'),answer);
  }
});

test('a number written with digits still expresses the reference quantity',()=>{
  for(const [id,phrase,correct,wrong,fix] of [
    ['world4','a hundred',['one hundred','100'],'101','100'],
    ['world44','ten thousand',['10000','10,000'],'10,001','10,000']
  ]){
    const q=byId.get(id);
    const original=q.items[0].basic;
    for(const digits of correct){
      const answer=original.replace(phrase,digits);
      assert.equal(grade(q,[answer]).score,4,answer);
    }
    const changed=original.replace(phrase,wrong);
    const result=grade(q,[changed]);
    assert.equal(result.score,null,changed);
    const check=result.parts[0].checks.find(check=>check.desc.includes('數量'));
    assert.ok(check,changed);
    assert.equal(check.pos,changed.indexOf(wrong));
    assert.equal(check.orig,wrong);
    assert.equal(check.fix,fix);
  }
});

test('each question accepts suitable combinations while preserving timing and quantity',()=>{
  const examples=[
    ['school1',0,'Our class spends ten minutes reading the newspaper each morning.'],
    ['school13',1,'The moment the teacher confirms the new date, they will immediately inform all the parents.'],
    ['local13',1,'Each time I visit, I film my grandmother cooking so our family recipes can be passed down.'],
    ['life0',1,'In spite of wanting a bit more sleep this morning, I arrived at the park on time.']
  ];
  for(const [id,index,answer] of examples){
    const answers=['',''];
    answers[index]=answer;
    assert.equal(grade(byId.get(id),answers).score,4,answer);
  }

  const changes=[
    ['school1',0,'Our class spends eleven minutes reading the newspaper each morning.'],
    ['school13',1,'The moment the teacher will confirm the new date, they will immediately inform all the parents.'],
    ['life0',0,'I promised my friend I would jog with him each morning last week.']
  ];
  for(const [id,index,answer] of changes){
    const answers=['',''];
    answers[index]=answer;
    assert.notEqual(grade(byId.get(id),answers).score,4,answer);
  }
});

test('past exam variants preserve the details and the grammar of the full sentence',()=>{
  const exam115=byId.get('exam115');
  const group='They group students by their level of English and organize a range of activities for listening and speaking.';
  const result=grade(exam115,['',group]);
  assert.equal(result.score,4);
  assert.equal(result.missing,0);

  const exam114=byId.get('exam114');
  const full='One after another, the amazing things that were once shown in science fiction films are now becoming real.';
  const reduced=full.replace('that were ','');
  for(const answer of [full,reduced]) assert.equal(grade(exam114,['',answer]).score,4,answer);

  for(const answer of [
    full.replace('were ',''),
    full.replace('science fiction','historical'),
    'The '+full.split(', the ')[1]
  ]){
    const result=grade(exam114,['',answer]);
    assert.equal(result.score,null,answer);
    assert.ok(result.parts[1].checks.length,answer);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade,words} from '../js/grade.mjs';
import {GLOBAL_SYN,slotMatcher,normalizeSyntax} from '../js/global-syn.mjs';
import {matchLattice} from '../js/precision.mjs';
import {lintUniversal} from '../js/lint-universal.mjs';

const raw=Object.fromEntries(files.map(k=>[k,readFileSync(new URL('../bank/'+k+'.txt',import.meta.url),'utf8')]));
const db=compile(raw,{validateAll:true});
const items=new Map([...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)].map(i=>[i.plan.id,i]));
const assess=(item,s)=>grade({items:[item]},[s]).parts[0];

test('plan is built only on access, reused, and omitted from JSON',()=>{
  const item=compile(raw).sets[0].items[0];
  assert.equal(typeof Object.getOwnPropertyDescriptor(item,'plan').get,'function');
  assert.ok(!Object.keys(item).includes('plan'));
  assert.strictEqual(item.plan,item.plan);
  assert.equal(items.size,618);
  assert.equal([...items.values()].flatMap(i=>i.more).length,40);
  assert.equal([...items.values()].reduce((n,item)=>n+item.plan.scoped.length,0),6391);
  for(const free of [raw.free+raw.free,raw.free.replace(/\[[^\]]+\]/,'[broken|]'),raw.free.slice(raw.free.indexOf('\n')+1)])
    assert.throws(()=>compile({...raw,free}),/自由譯法/);
});

test('all authored free variants are valid without bypassing grammar checks',()=>{
  function* variants(sentence){
    const slot=sentence.match(/\[([^\]]+)\]/);
    if(!slot){yield sentence;return}
    for(const text of slot[1].split('|'))yield* variants(sentence.replace(slot[0],text));
  }
  for(const item of items.values()){
    const candidates=new Set(variants(item.free));
    assert.ok(candidates.size>=2,item.plan.id);
    for(const s of [...candidates,...item.more]){
      assert.ok(!item.plan.accepted.includes(s),s);
      assert.deepEqual(lintUniversal(s,item),[],s);
      assert.equal(assess(item,s).score,4,s);
    }
  }
});

test('variable-length slots preserve boundaries, apostrophes and order',()=>{
  const matches=slotMatcher("Teachers' [answers|answers to questions] [matter|are important]; students listen.",words);
  assert.ok(matches("Teachers’ answers to questions are important; students listen."));
  assert.ok(matches("Teachers' answers matter; students listen."));
  for(const wrong of ["Teachers answers matter; students listen.","Teachers' answers questions matter; students listen.",
    "Teachers' answers matter students listen.","Teachers' matter answers; students listen."])assert.ok(!matches(wrong),wrong);
});

test('100 constructed regression prompts, separate from the authored free templates',()=>{
  // Baseline ea0af17: 46 already accepted, 54 pending, no errors.
  // Targeted synthetic cases, not a performance estimate on student work.
  const lines=readFileSync(new URL('paraphrases.txt',import.meta.url),'utf8').trim().split('\n');
  assert.equal(new Set(lines.map(s=>s.split('|')[0])).size,100);
  assert.ok(GLOBAL_SYN.length>=60&&GLOBAL_SYN.length<=80);
  for(const line of lines){
    const [id,s]=line.split('|');
    assert.equal(assess(items.get(id),s).score,4,line);
  }
});

test('scope, polarity, purpose, number and action order cannot be normalized away',()=>{
  for(const [id,s] of [
    ['school1:1','Our class spends eleven minutes reading the paper each morning.'],
    ['school0:1','Our school did not put up a book exchange shelf at the library entrance last month.'],
    ['school0:2','Students can leave books they have read and take one interests them.'],
    ['exam115:2','They divide students to different groups based on their English ability and conduct various speaking and listening activities.'],
    ['exam113:2','Except for praying for good election results, they also hope to show respect for local customs and culture.'],
    ['exam112:1','History has repeatedly shown that war can cause to truly horrific disasters.'],
    ['life0:1','I promised my friend I would jog with him each morning last week.']
  ])assert.notEqual(assess(items.get(id),s).score,4,s);
  for(const [a,b] of [
    ['we have improved greatly','we have greatly improved'],
    ['they have already left','they have left already'],
    ['in order to help my sister','to help my sister']
  ])assert.equal(normalizeSyntax(a),normalizeSyntax(b));
  for(const [a,b] of [
    ['we have improved greatly','we have improved'],
    ['in order to me','to me'],['they eat and sleep','they sleep and eat'],
    ['they use it at the same time each day','they use it simultaneously each day'],
    ['they have greatly improved','they have improved'],
    ['it was i that did it','it was i did it']
  ])assert.notEqual(normalizeSyntax(a),normalizeSyntax(b));
});

test('fewest lattice edits win and two equally good target sentences remain ambiguous',()=>{
  const entry=(reference,...pairs)=>({reference,rules:pairs.map(([pos,original,fix])=>({pos,original,fix}))});
  const many=entry('abcdef.',[0,'x','a'],[1,'y','b']);
  const one=entry('azcdef.',[0,'xy','az']);
  const other=entry('bbcdef.',[0,'xy','bb']);
  assert.deepEqual(matchLattice('xycdef.',[many,one]).map(e=>e.fix),['az']);
  assert.equal(matchLattice('xycdef.',[many,one,other]),null);
});

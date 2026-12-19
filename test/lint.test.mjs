import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {lintUniversal} from '../js/lint-universal.mjs';
import {planFor} from '../js/teacher-rules.mjs';

const db=compile(Object.fromEntries(files.map(f=>[f,readFileSync(new URL('../bank/'+f+'.txt',import.meta.url),'utf8')])));
const sample=db.byId.get('school0').items[0];
function prompt(zh,basic){
  return {...sample,zh,basic,advanced:basic,parts:[basic],chunks:[zh],swaps:[],alternative:null,
    plan:{id:'demo:1',units:[{source:zh}],accepted:[basic]}};
}
test('universal rules never flag a known valid translation, even without the exact-match shortcut',()=>{
  const items=[...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)];
  for(const item of items)for(const sentence of planFor(item).accepted)
    assert.deepEqual(lintUniversal(sentence,item),[],sentence);
});

test('known issues are corrected locally with one deduction and no pending checks',()=>{
  for(const [id,zh,basic,from,to] of [
    ['L1_COMMA_SPLICE','他病了，所以留在家裡。','He was ill; therefore, he stayed home.',';',','],
    ['L1_COMMA_SPLICE','下雨了，我們決定待在家。','It rained; we decided to stay home.',';',','],
    ['L1_DOUBLE_SUBJ','學習游泳可以拯救生命。','Learning to swim can save lives.','swim','swim, it'],
    ['L1_ART_AN','我們需要網路連線。','We need an internet connection.','an','a'],
    ['L1_PLURAL_VS','他們也想幫忙。','They also want to help.','want','wants'],
    ['L1_PARALLEL_GAP','透過閱讀和寫作，我們能進步。','By reading and writing, we can improve.','writing','write'],
    ['CF_VERIFY_SEARCH','我們應該查證報導。','We should verify the report.','verify','search for'],
    ['CF_BESIDES_EXCEPT','除了做飯，他們也洗碗。','Besides cooking, they also wash the dishes.','Besides','Except for'],
    ['CF_DATA_IDENTITY','保護個人資料。','Protect your personal information.','information','identity'],
    ['CF_MARKET_MARKETING','這是全球最大的消費市場。',"This is the world's largest consumer market.",'consumer market','marketing'],
    ['CF_URGENT_EMERGENCY','今天收到一則緊急訊息。','I received an urgent message today.','urgent','emergency'],
    ['CF_RESPECT_FOR','他們表達對傳統的尊重。','They show respect for tradition.','for','to'],
    ['CF_SALES_DATA','我們核對銷售數據。','We checked the sales data.','data','number']
  ]){
    const answer=basic.replace(from,to);
    const p=grade({items:[prompt(zh,basic)]},[answer]).parts[0];
    assert.equal(p.marks.length,1,answer);
    assert.equal(p.marks[0].ruleId,id);
    assert.equal(p.marks[0].source,'L1');
    assert.equal(p.minimal,basic);
    assert.equal(p.missing,0,answer);
    assert.equal(p.score,3.5);
  }
});

test('Chinese context, pronunciation, clause scope and covered spans constrain the detectors',()=>{
  for(const text of [
    'A university, a useful book, a unique place, a uniform, a European city, a one-way street, a once-common practice, a UFO and a USB drive.',
    'An hour, an honest person, an honorable guest, an heir and an MBA.',
    'He, therefore, decided to go home.', 'When learning to swim, it is important to stay calm.',
    'They always study hard.', 'We sometimes go together.', 'They perhaps want tea.',
    'By reading, we learn, and they learn by writing.', 'By selling food and drink, they earn extra money.',
    'If the weather is fine, we can walk home.', 'They search for personal identity.',
    'With respect to this issue, we must listen.'
  ])assert.deepEqual(lintUniversal(text,{zh:'對文化的尊重'}),[],text);
  for(const [zh,text] of [
    ['保護個人資料與身分。','personal identity'],['消費市場與行銷。','marketing'],
    ['尋找資料來查證。','search for'],['除了他以外。','except for']
  ])assert.deepEqual(lintUniversal(text,{zh}),[]);
  assert.deepEqual(lintUniversal('They also wants tea.',{},[{start:10,end:15}]),[]);
});

test('word positions survive whitespace normalization and the same error costs once per paper',()=>{
  const item=prompt('他們必須查證消息。','They must verify the news.');
  const first='They  must\nsearch   for the news.',second='They must search for the news.';
  const q={items:[item,item]},r=grade(q,[first,second]);
  const [a,b]=r.parts.map(p=>p.marks[0]);
  assert.equal(first.slice(a.start,a.end),'search   for');
  assert.equal(a.orig,first.slice(a.pos,a.end));
  assert.equal(a.key,b.key);
  assert.notEqual(a.stableKey,b.stableKey);
  assert.equal(a.stableKey,grade(q,[second]).parts[0].marks[0].stableKey);
  assert.equal(b.repeat,true);
  assert.equal(r.score,7.5);
  assert.equal(grade(q,[first,second],{[a.id]:'ok'}).parts[1].marks[0].cost,.5);
});

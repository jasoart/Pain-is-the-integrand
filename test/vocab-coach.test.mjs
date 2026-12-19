import {readFileSync as readBank} from 'node:fs';
import {installVocab} from '../js/vocab-coach.mjs';
installVocab(...['vocab','words'].map(k=>readBank(new URL('../bank/'+k+'.txt',import.meta.url),'utf8')));
import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabRound,vocabQuiz,targetedVocab,summarizeVocab,cleanVocabSession} from '../js/vocab-coach.mjs';
test('KB3 round structure and exact lookup metadata',()=>{
 const counts={};for(const q of vocabRound){counts[q.pos]=(counts[q.pos]||0)+1;assert.equal(q.options.length,4);assert.ok(q.prompt.split(/\s+/).length>=15);assert.ok(q.prompt.split(/\s+/).length<=30);for(const o of q.options){assert.ok(o[6]>=2&&o[6]<=5);assert.ok(o[4]&&o[5]&&o[3]);}assert.equal(q.options[q.correct][2],'正解');}assert.deepEqual(counts,{'n.':3,'adj.':3,'v.':3,'adv.':1});assert.equal(vocabRound[3].pos,'adv.');
});
test('targeted practice and independent score',()=>{assert.equal(targetedVocab({code:'P',orig:'devote for',fix:'devote to'}).id,'devote');assert.equal(targetedVocab({code:'SP',orig:'devtoe',fix:'devote'}),null);const a=Object.fromEntries(vocabRound.map(q=>[q.id,q.correct]));assert.equal(summarizeVocab(a).score,10);a.credit=0;assert.deepEqual(summarizeVocab(a).weaknesses,[['搭配錯誤',1]]);assert.equal(vocabQuiz(vocabRound[0]).details.length,4);});

test('saved vocabulary session validates progress',()=>{assert.deepEqual(cleanVocabSession({index:99,answers:{credit:1,devote:0}}),{round:0,index:1,answers:{credit:1,devote:0}});assert.equal(vocabQuiz(vocabRound[2]).details[0].headword,'devote');});

import {allCards,rounds} from '../js/vocab-coach.mjs';
import {examInfo} from '../js/exams.mjs';
test('every authored round has ten unique contextual questions, translations and source pointers',()=>{
 assert.equal(allCards.length,110);
 assert.equal(new Set(allCards.map(q=>q.id)).size,110);
 assert.equal(new Set(allCards.map(q=>q.prompt)).size,110);
 for(const cards of rounds){
   assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(cards,q=>q.pos)).map(([k,list])=>[k,list.length])),{'n.':3,'adj.':3,'v.':3,'adv.':1});
   assert.ok(cards.find(q=>q.kind.includes('字形')||q.kind.includes('過去分詞')));
   for(const q of cards){
     const n=q.prompt.split(/\s+/).length;
     assert.ok(n>=15&&n<=30,q.id);
     assert.equal(q.prompt.split('_____').length,2);
     const quiz=vocabQuiz(q);
     assert.ok(q.paraphrase && !q.paraphrase.includes('_____') && q.paraphrase!==q.prompt.replace('_____',quiz.options[quiz.correct]));
     assert.ok(q.paraphrase.endsWith('.'));
     assert.equal(new Set(quiz.options).size,4);
     assert.equal(quiz.details.filter(d=>d.type==='正解').length,1);
     assert.equal(quiz.details[q.correct].type,'正解');
     assert.equal(q.collocations.length,3);
     assert.ok(q.clue&&q.contrast&&q.zh&&q.link);
     assert.match(q.reference,/^11[2-5]-(?:[1-9]|10)$/);
     assert.ok(examInfo(q.reference.split('-')[0]).paper.endsWith('.pdf'));
     for(const d of quiz.details){
       assert.ok(d.level>=2&&d.level<=5&&d.why&&d.translation&&d.meaning&&d.example&&!d.example.includes('_____'));
     }
   }
 }
});
test('sparse answers persist across rounds, unknown IDs and invalid picks are discarded',()=>{
 const q=rounds.at(-1),id=q[2].id;
 const sparse=cleanVocabSession({round:10,index:9,answers:{credit:1,devote:2,zzz:1,[id]:0,[q[5].id]:4}});
 assert.deepEqual(sparse,{round:10,index:0,answers:{credit:1,devote:2,[id]:0}});
 assert.equal(summarizeVocab(sparse.answers,q).answered,1);
});

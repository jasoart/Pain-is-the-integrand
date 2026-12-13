import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabRound,vocabQuiz,targetedVocab,summarizeVocab,cleanVocabSession} from '../js/vocab-coach.mjs';
test('KB3 round structure and exact lookup metadata',()=>{
 const counts={};for(const q of vocabRound){counts[q.pos]=(counts[q.pos]||0)+1;assert.equal(q.options.length,4);assert.ok(q.prompt.split(/\s+/).length>=15);assert.ok(q.prompt.split(/\s+/).length<=30);for(const o of q.options){assert.ok(o[6]>=2&&o[6]<=5);assert.ok(o[4]&&o[5]&&o[3]);}assert.equal(q.options[q.correct][2],'正解');}assert.deepEqual(counts,{'n.':3,'adj.':3,'v.':3,'adv.':1});assert.equal(vocabRound[3].pos,'adv.');
});
test('targeted practice and independent score',()=>{assert.equal(targetedVocab({code:'P',orig:'devote for',fix:'devote to'}).id,'devote');assert.equal(targetedVocab({code:'SP',orig:'devtoe',fix:'devote'}),null);const a=Object.fromEntries(vocabRound.map(q=>[q.id,q.correct]));assert.equal(summarizeVocab(a).score,10);a.credit=0;assert.deepEqual(summarizeVocab(a).weaknesses,[['搭配錯誤',1]]);assert.equal(vocabQuiz(vocabRound[0]).details.length,4);});

test('saved vocabulary session validates progress',()=>{assert.deepEqual(cleanVocabSession({index:99,answers:{credit:1,devote:0}}),{index:1,answers:{credit:1}});assert.equal(vocabQuiz(vocabRound[2]).details[0].headword,'devote');});

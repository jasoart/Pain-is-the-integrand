import {readFileSync as readBank} from 'node:fs';
import {installVocab} from '../js/vocab-coach.mjs';
installVocab(...['vocab','words'].map(k=>readBank(new URL('../bank/'+k+'.txt',import.meta.url),'utf8')));
import test from 'node:test';
import assert from 'node:assert/strict';
import {tasksFor,contextQuiz,correctionMatches,cleanProgress,updateProgress,diagnosis,mergeProgress} from '../js/remediation.mjs';
test('four stages advance only when passed and stay bounded',()=>{
 let p={};for(const v of [false,true,false,true,true,true,true])p=updateProgress(p,'life0:0:F',v);
 assert.equal(p['life0:0:F'].stage,4);assert.equal(p['life0:0:F'].tries,7);
 assert.deepEqual(cleanProgress({x:{stage:99,tries:0,when:1}}),{});
});
test('actual deducted error yields one targeted task and case is enforced for capitalization',()=>{
 const q={id:'exam115',items:[{zh:'分組',lesson:{id:'divide'}}]};
 const r={parts:[{text:'divide students to groups',marks:[{id:'0e0',orig:'to',fix:'into',pos:16,cost:.5,code:'P',tag:'divide',why:'分組'}],checks:[]}]};
 const [t]=tasksFor(q,r);assert.ok(t);assert.equal(t.code,'P');assert.equal(correctionMatches(t,'into'),true);assert.equal(correctionMatches(t,'for'),false);
 const x=contextQuiz(t,{quizzes:[{good:'into',bad:'to',before:'divide',after:' groups'}],contrast:{why:'分組'},rule:'divide into'});assert.equal(x.options.length,4);assert.equal(x.options[x.correct],'into');assert.equal(x.why.length,4);
 assert.equal(correctionMatches({fix:'English',code:'CAP'},'english'),false);assert.equal(diagnosis(t).title,'介系詞');
});

 test('backup merges latest progress',()=>{const a={x:{stage:1,tries:1,when:10}},b={x:{stage:3,tries:4,when:20},y:{stage:2,tries:2,when:5}};assert.deepEqual(mergeProgress(a,b),b);});

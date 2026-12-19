import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {unpack} from '../js/pack.mjs';
import {html,raw} from '../js/html.mjs';
import {compile} from '../js/data.mjs';
import {repeatAlerts,reviewEntry} from '../js/review.mjs';
import {repairId} from '../js/remediation.mjs';
import {grade} from '../js/grade.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const bank=JSON.parse(new TextDecoder().decode(unpack(read('bank/core.yx'))));
const db=compile(bank);
test('lossless bank codec supports arbitrary byte values and UTF-8',()=>{
 for(const str of ['中譯英🖋️','a'.repeat(10000),'[甲|乙]\n'.repeat(500),Array.from({length:5000},(_,i)=>String.fromCharCode(i)).join('')]){
   const input=new TextEncoder().encode(str);
   assert.deepEqual(unpack(unpack(input,true)),input);
 }
});
test('raw markup is explicit and correction IDs do not depend on offsets',()=>{
 const message='<em>\'&"';
 assert.equal(html`<div>${message}${raw('<br>')}</div>`,'<div>&lt;em&gt;&#39;&amp;&quot;<br></div>');
 const a={orig:'  They   wants',code:'SV',ruleId:'L1_PLURAL_VS',id:'0e1',pos:24};
 assert.equal(repairId(a),repairId({...a,id:'0e4',orig:'they wants',pos:2}));
});
test('repeat alerts use recent distinct submissions without mutating or persisting diagnostics',()=>{
 const records={};
 for(const q of db.sets.slice(0,2)){
   const last={when:q.no,a:['They also wants food.','']};
   records[q.id]={last};
   const result=grade(q,last.a);
   const saved=reviewEntry(q,last,result);
   assert.equal(saved,reviewEntry(q,last));
   assert.ok(saved.codes.has('SV'));
 }
 const snapshot=JSON.stringify(records);
 assert.match(repeatAlerts(records,db),/2 題/);
 assert.equal(JSON.stringify(records),snapshot);
 for(const q of db.sets.slice(2,17))records[q.id]={last:{when:q.no,a:[q.items[0].basic,'']}};
 assert.equal(repeatAlerts(records,db),'');
});
test('optional runtime and model downloads excluded from the core',()=>{
 assert.doesNotMatch(String(read('sw.js')),/vendor|ai\/|transformers|huggingface/);
 assert.doesNotMatch(String(read('release.mjs')),/AutoModelForCausalLM|onnx-community/);
});

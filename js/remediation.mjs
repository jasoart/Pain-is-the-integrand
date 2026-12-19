import {targetedVocab,vocabCases} from './vocab-coach.mjs';
// Complementary teaching modules: translation teacher KB01/04 for correction
// and transfer; English teacher KB3 for contextual collocations and distractors.
// These are authored exercises, not official exam items or live AI calls.
export const categories=Object.freeze({
 M:['語意','先把中文拆成主體、動作、修飾、目的與結果。','不要只因與參考答案不同就改寫；確認原意是否完整。'],
 STR:['句構','先找主要動詞，再用連接詞或從屬句連接其他動作。','檢查兩個獨立句是否缺少連接方式。'],
 T:['時態','由中文時間線索判斷時間，不以單一時態強制所有譯文。','先找時間，再選動詞型態。'],
 V:['語態','判斷主詞是動作發出者或承受者。','被動通常用 be + p.p.；不及物動詞不能硬加被動。'],
 SV:['主動詞一致','找主詞核心，判斷單複數，再檢查每個並列動詞。','不要只看最靠近動詞的名詞。'],
 N:['名詞','先判斷可數性，再看數量詞和單複數。','many + 複數；much + 不可數；連動錯誤只扣一次。'],
 A:['冠詞','區分泛指、特指、單數可數名詞與開頭發音。','a/an 依發音，不依字母。'],
 P:['介系詞','記整組搭配，不逐字翻中文介系詞。','先定位支配介系詞的動詞、名詞或形容詞。'],
 F:['動詞型態／詞性','先判斷句法位置，再選 to V、V-ing、原形或分詞。','不同動詞的受詞型態不能互換。'],
 W:['用字與搭配','判斷語意、及物性、受詞、搭配與語氣。','近義詞不是所有語境都可互換。'],
 PR:['代名詞','確認代名詞的先行詞、數量與主受格。','避免指向不明或任意更換人稱。'],
 ORD:['語序','確認主幹、修飾語位置及倒裝條件。','不要因合理的語序變化就扣分。'],
 SP:['拼字','找出錯拼字的正確字形，並在語境中重寫。','英美拼字均可；不同字義的形近字另看語境。'],
 CAP:['大小寫','句首、I、專有名詞及語言名稱須大寫。','每句大小寫最多扣一次。'],
 PUNC:['標點','用英文標點區分句子與子句。','短句首副詞片語後逗號可省略，不強制扣分。']
});
export function diagnosis(issue,lesson){
 const code=issue.teacherCode||issue.code||'M';
 const [title,rule,tip]=categories[code]||categories.M;
 return {title,rule,tip,reason:issue.why||issue.detail||'',lesson:lesson?.title||'',contrast:lesson?.contrast||null};
}
export function contextQuiz(task,lesson){
 const text=[task.orig,task.fix,task.why,task.desc].filter(Boolean).join(' ');
 const rich=targetedVocab(task);if(rich)return rich;
 const hit=['P','W','F','T','M'].includes(task.code)?vocabCases.find(x=>x.re.test(text)):null;
 if(hit)return hit;
 // For localized errors, contrast the actual written form with its correction.
 if(!task.semantic&&task.orig!==task.fix&&task.sentence&&Number.isInteger(task.pos)){
   const correct=task.fix||'（刪除）',wrong=task.orig||'（不填）';
   const opts=task.key.length%2?[wrong,correct]:[correct,wrong];
   return {prompt:task.sentence.slice(0,task.pos)+'_____'+task.sentence.slice(task.pos+task.orig.length),options:opts,correct:opts.indexOf(correct),why:opts.map(o=>o===correct?'正確修正：'+task.why:'此處保留原錯法：'+task.why),zh:'原句局部辨析；下一關才是新句遷移。',source:'中譯英名師 · 實際錯處辨析'};
 }
 const x=lesson.quizzes[0];
 const opts=[x.good,x.bad];
 // Stable rotation keeps the correct answer from always occupying first place.
 if(task.key.length%2)opts.reverse();
 return {prompt:x.before+'_____'+x.after,options:opts,correct:opts.indexOf(x.good),why:opts.map(o=>o===x.good?lesson.rule:lesson.contrast.why),zh:lesson.title,source:'中譯英名師 · 文法考點'};
}
export function repairId(issue){
 const code=issue.teacherCode||issue.code;
 const span=String(issue.orig||issue.desc||'').trim().replace(/\s+/g,' ');
 const rule=issue.ruleId||[issue.tag,issue.code,issue.fix||issue.detail].join('/');
 return [code,rule.slice(0,190),code==='CAP'?span:span.toLowerCase()].join(':').slice(0,480);
}
export function tasksFor(q,report){
 const tasks=[];
 for(const [i,p] of report.parts.entries()){
   if(!p.text)continue;
   for(const issue of [...p.marks.filter(m=>!m.waived&&(m.cost||m.repeat)),...p.checks.filter(c=>['miss','major'].includes(c.state))]){
     const semantic=!Object.hasOwn(issue,'orig');
     const legacy=q.id+':'+i+':'+[issue.teacherCode||issue.code,issue.orig||issue.desc,issue.fix||issue.detail].join('|').slice(0,450);
     const issueId=repairId(issue),key=q.id+':'+i+':'+issueId;
     if(tasks.some(t=>t.key===key))continue;
     tasks.push({key,legacy,qid:q.id,i,issueId,tag:issue.tag||q.items[i].lesson.id,code:issue.teacherCode||issue.code,semantic,orig:issue.orig||'',fix:issue.fix||'',pos:issue.pos??0,why:issue.why||issue.detail||'',desc:issue.desc||'',sentence:p.text,zh:q.items[i].zh});
   }
   if(p.zero&&!tasks.some(t=>t.i===i))tasks.push({key:q.id+':'+i+':zero',qid:q.id,i,issueId:i+'z',tag:'strategy',code:'M',semantic:true,orig:'',fix:'',pos:0,why:'重新依中文語意單位組成完整主句。',desc:'整句未達意',sentence:p.text,zh:q.items[i].zh});
 }
 return tasks;
}
export function cleanProgress(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 return Object.fromEntries(Object.entries(raw).filter(([k,v])=>k.length<=520&&v&&Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=4&&Number.isInteger(v.tries)&&v.tries>=0&&v.tries<=999&&Number.isFinite(v.when)).sort((a,b)=>b[1].when-a[1].when).slice(0,800).map(([k,v])=>[k,{stage:v.stage,tries:v.tries,when:v.when}]));
}
export function updateProgress(raw,key,success){
 const progress=cleanProgress(raw),old=progress[key]||{stage:0,tries:0,when:0};
 progress[key]={stage:Math.min(4,old.stage+Number(success)),tries:Math.min(999,old.tries+1),when:Date.now()};
 return cleanProgress(progress);
}
export function correctionMatches(task,input){
 const normalize=s=>String(s).trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
 const a=normalize(input),b=normalize(task.fix);
 // capitalization and punctuation must be practiced exactly.
 if(['CAP','PUNC'].includes(task.code))return a===b;
 return a.toLowerCase()===b.toLowerCase();
}

export function transferLesson(task,lessons,defaultLesson){
 const fallback={M:'strategy',STR:'strategy',T:'past',V:'passive',SV:'agreement',N:'few',A:'article',P:'divide',F:'allow',W:'cause',PR:'strategy',ORD:'question',SP:'spell',CAP:'form',PUNC:'form'};
 if(['SP','CAP','PUNC','A','SV','V'].includes(task.code))return lessons.get(fallback[task.code])||defaultLesson;
 return lessons.get(task.tag)||lessons.get(fallback[task.code])||defaultLesson;
}
export function mergeProgress(local,imported){
 const a=cleanProgress(local),b=cleanProgress(imported);for(const [k,v] of Object.entries(b))if(!a[k]||v.when>a[k].when)a[k]=v;return cleanProgress(a);
}

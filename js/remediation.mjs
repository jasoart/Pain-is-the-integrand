import {targetedVocab} from './vocab-coach.mjs';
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
const vocabCases=[
 {re:/company|陪伴|陪他|陪朋友/i,tag:'promise',prompt:'My brother felt lonely at the hospital, so I stayed to keep him _____.',options:['company','business','group','team'],correct:0,why:['keep someone company 表示陪伴某人。','business 表示商業或事務，不構成此搭配。','group 表示群體，不構成 keep someone group。','team 表示團隊，不構成此搭配。'],zh:'哥哥住院覺得孤單，所以我留下來陪他。'},
 {re:/divide|分組|into different|into groups/i,tag:'divide',prompt:'The teacher divided the class _____ four groups for the discussion.',options:['to','into','with','from'],correct:1,why:['divide A to B 不是分組搭配。','divide A into B 表示把整體分成數部分。','with 表伴隨，不表示分成。','from 表來源或分離，不用於此分組結構。'],zh:'老師將班級分成四組進行討論。'},
 {re:/based on|based of|according to|according with/i,tag:'divide',prompt:'The students were assigned to groups based _____ their English proficiency.',options:['on','of','at','for'],correct:0,why:['based on 表示以某事為依據。','of 不接 based 表依據。','at 表位置或時間點，不合搭配。','for 表目的或對象，不合搭配。'],zh:'學生依英語能力分組。'},
 {re:/respect for|respect of|respect on|尊重/i,tag:'respect',prompt:'Visitors should show respect _____ local traditions.',options:['at','of','for','by'],correct:2,why:['at 不表示尊重的對象。','show respect of 不是此處搭配。','show respect for + 對象。','by 表方法或施動者，不合句意。'],zh:'訪客應尊重當地傳統。'},
 {re:/participate|take part in|join online|參與/i,tag:'strategy',prompt:'Students are encouraged to participate _____ community activities.',options:['with','for','to','in'],correct:3,why:['with 表伴隨，不是 participate 的活動搭配。','for 不接活動受詞於此結構。','to 不接活動受詞於此結構。','participate in + 活動。'],zh:'學生受到鼓勵參與社區活動。'},
 {re:/lead to|cause to|result in|導致/i,tag:'cause',prompt:'A lack of sleep may lead _____ poor concentration in class.',options:['of','to','with','at'],correct:1,why:['of 不接 lead 表因果。','lead to + 結果，表示導致。','with 不接結果於此結構。','at 不表示因果。'],zh:'睡眠不足可能導致上課注意力不集中。'},
 {re:/encourage|鼓勵/i,tag:'allow',prompt:'The program encourages students _____ their ideas clearly.',options:['express','expressing','to express','expressed'],correct:2,why:['encourage + O 後不能直接接原形。','此結構不接 V-ing。','encourage + O + to V。','過去分詞不能表這裡的主動行為。'],zh:'這項計畫鼓勵學生清楚表達想法。'},
 {re:/promise|答應|承諾/i,tag:'promise',prompt:'I promised my sister that I _____ help her the following morning.',options:['would','have','am','did'],correct:0,why:['would 可表從過去看未來的承諾。','have 後應接過去分詞，且不合時間。','am 不能直接接 help。','did 表過去動作，不表示當時的未來。'],zh:'我答應妹妹隔天早上會幫她。'}
];
const legacyTeaching=[["lonely / stayed","keep someone company／enjoy someone's company／in the company of","company 可表示陪伴，也可表示公司。",["I stayed to keep her company.|我留下來陪她。","He runs a small business.|他經營小生意。","The group met after class.|小組下課後集合。","Our team won the match.|我們的隊伍贏得比賽。"]],["divided the class / four groups","divide A into B／split A into B／divide the work among people","into 表分組結果；among 表分配給多個人。",["She walked to school.|她走路上學。","Divide the cake into six pieces.|把蛋糕分成六塊。","He worked with a friend.|他和朋友一起工作。","She returned from school.|她從學校回來。"]],["assigned to groups / English proficiency","based on evidence／based on ability／according to ability","based on 以某事為依據；according to 可指依據或引述。",["The report is based on facts.|報告以事實為基礎。","A cup of tea is on the table.|一杯茶在桌上。","We met at the station.|我們在車站見面。","This gift is for you.|這份禮物是給你的。"]],["show respect / local traditions","show respect for／have respect for／respect local customs","名詞 respect 常接 for；動詞 respect 直接接受詞。",["Meet me at the gate.|在大門見我。","The roof of the house is red.|房子的屋頂是紅色的。","Show respect for other cultures.|尊重其他文化。","The book was written by a student.|這本書由學生撰寫。"]],["participate / community activities","participate in activities／take part in a contest／join a club","participate in 接活動；join 可直接接團體。",["I went with my sister.|我和妹妹一起去。","She studied for the test.|她為考試讀書。","We walked to the park.|我們走到公園。","They participate in school events.|他們參與校內活動。"]],["lack of sleep / poor concentration","lead to problems／result in changes／result from a cause","lead to 和 result in 引出結果；result from 引出原因。",["A piece of cake is enough.|一塊蛋糕就夠了。","Stress can lead to headaches.|壓力可能導致頭痛。","I agree with you.|我同意你。","She looked at the picture.|她看著圖片。"]],["encourages / students / ideas","encourage someone to V／allow someone to V／enable someone to V","encourage + O + to V；let + O + 原形。",["Please express your opinion.|請表達你的意見。","She enjoys expressing her ideas.|她喜歡表達自己的想法。","Teachers encourage us to express our ideas.|老師鼓勵我們表達自己的想法。","He expressed his gratitude.|他表達了感謝。"]],["promised / following morning","promise to V／promise someone that ...／keep a promise","過去的承諾可用 would 表當時的未來；promise to V 也可。",["She said she would return.|她說她會回來。","I have finished my work.|我已完成工作。","I am ready to help.|我準備好幫忙。","I did my homework yesterday.|我昨天做了作業。"]]];
function enrichLegacy(hit){const [clue,collocations,contrast,examples]=legacyTeaching[vocabCases.indexOf(hit)];return {...hit,clue,collocations:collocations.split('／'),contrast,source:'英文名師 · 搭配／語境仿擬',details:hit.options.map((word,i)=>({word,why:hit.why[i],type:i===hit.correct?'正解':'搭配／句法不合',example:examples[i].split('|')[0],translation:examples[i].split('|')[1]}))};}
export function diagnosis(issue,lesson){
 const code=issue.teacherCode||issue.code||'M';
 const [title,rule,tip]=categories[code]||categories.M;
 return {title,rule,tip,reason:issue.why||issue.detail||'',lesson:lesson?.title||'',contrast:lesson?.contrast||null};
}
export function contextQuiz(task,lesson){
 const text=[task.orig,task.fix,task.why,task.desc].filter(Boolean).join(' ');
 const rich=targetedVocab(task);if(rich)return rich;
 const hit=['P','W','F','T','M'].includes(task.code)?vocabCases.find(x=>x.re.test(text)):null;
 if(hit)return enrichLegacy(hit);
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
export function tasksFor(q,report){
 const tasks=[];
 for(const [i,p] of report.parts.entries()){
   if(!p.text)continue;
   for(const issue of [...p.marks.filter(m=>!m.waived&&(m.cost||m.repeat)),...p.checks.filter(c=>['miss','major'].includes(c.state))]){
     const semantic=!Object.hasOwn(issue,'orig');
     const key=q.id+':'+i+':'+[issue.teacherCode||issue.code,issue.orig||issue.desc,issue.fix||issue.detail].join('|').slice(0,450);
     if(tasks.some(t=>t.key===key))continue;
     tasks.push({key,qid:q.id,i,issueId:issue.id,tag:issue.tag||q.items[i].lesson.id,code:issue.teacherCode||issue.code,semantic,orig:issue.orig||'',fix:issue.fix||'',pos:issue.pos??0,why:issue.why||issue.detail||'',desc:issue.desc||'',sentence:p.text,zh:q.items[i].zh});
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

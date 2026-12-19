// Original CEEC booklets, printed page 1. References describe the
// reasoning pattern only. Question wording and options are independently written.
const techniques={
 '112-8':'用 and 後的結果反推前面動作，再核對受詞。',
 '112-10':'從 in fact 看前後語意，分辨副詞的功能。',
 '113-5':'先讀動詞後的名詞，再檢查整個動詞搭配。',
 '113-6':'用分號後的對比確認形容詞描述的條件。',
 '113-7':'用 take … for 的搭配與實際做事的人交叉判斷。',
 '113-9':'先找行動目的，再確認名詞及其後接介系詞。',
 '113-10':'用不能自選組員的情境，推斷動作發生的方式。',
 '114-4':'並列的形容詞提供語氣線索，並核對修飾對象。',
 '114-5':'從後續修改的動作，反推前面名詞所指的事物。',
 '114-7':'看程度形容詞能否修飾抽象名詞。',
 '115-1':'從排程造成的結果，反推形容詞必須表達的特性。',
 '115-3':'由後面的應徵者回推能吸引他們的事物。',
 '115-4':'判斷副詞修飾的動作，再比對預期與結果。',
 '115-5':'看 of 後的受詞，再用健康飲食的語境檢查名詞搭配。',
 '115-7':'題幹以 devoted himself to 為線索，注意 to 後的結構。',
 '115-8':'先看動詞受詞是否為人，再讀後面補充的動作。',
 '115-10':'題幹出現 prevent … from happening，from 後接動名詞。'
};
// Keep original question IDs stable. Extra sets share a lexicon, so each
// distractor can illustrate its own usage with an independent translated stem.
export let vocabRound=[],vocabCases=[],rounds=[],allCards=[];
export function installVocab(text,extra){
 const data=JSON.parse(text);
 vocabRound=data.vocabRound;
 vocabCases=data.rows.map(row=>({...row,re:new RegExp(row.re,'i')}));
 rounds=[vocabRound];
 const rows=extra.trim().split('\n').filter(Boolean).map(line=>line.split('|'));
 const index=new Map(rows.map(r=>[r[8]+r[0],r]));
 const form=(w,pos,ending)=>pos!=='v.'||ending==='base'?w:ending==='s'?w+'s':w.replace(/e?$/,'ed');
 for(const [word,,prompt,zh,clue,chunks,contrast,others,pos,,slot,why,reference,ending,paraphrase] of rows){
   const correct=Number(slot),words=others.split(',');
   words.splice(correct,0,word);
   const options=words.map((w,i)=>{
     const [,meaning,example,translation,,usage,,,,level]=index.get(pos+w);
     const label=form(w,pos,ending),reason=why.split('/')[i-(i>correct?1:0)];
     const category=/接|搭配|介系詞|及物|受詞|修飾/.test(reason)?'搭配錯誤':/相反|違反|反義/.test(reason)?'語意相反':'語境不合';
     return [label,meaning,i===correct?'正解':category,
       i===correct?clue:reason+'。常見搭配為 '+usage.split(',')[0]+'。',
       example.replace('_____',form(w,pos,index.get(pos+w)[13])),translation,Number(level),w];
   });
   if(rounds.at(-1).length===vocabRound.length)rounds.push([]);
   rounds.at(-1).push({id:pos+word,match:word,pos,reference,paraphrase,kind:pos==='v.'&&ending==='pp'?'搭配與過去分詞':'語境與搭配',prompt,zh,clue,collocations:chunks.split(','),contrast,options,correct});
 }
 allCards=rounds.flat();
 for(const card of allCards){
   if(!techniques[card.reference])throw Error('詞彙題考點缺漏 '+card.id);
   card.link=techniques[card.reference];
   card.pattern=new RegExp('\\b(?:'+card.match+'|'+card.options[card.correct][0]+')\\b','i');
 }
}
export const roundFor=s=>rounds[s?.round]||vocabRound;
export function cleanVocabSession(raw){
 if(!raw||typeof raw!=='object')return null;
 const answers={};
 for(const q of allCards){
   const pick=raw.answers?.[q.id];
   if(!Number.isInteger(pick)||pick<0||pick>=q.options.length)continue;
   answers[q.id]=pick;
 }
 const round=Number.isInteger(raw.round)&&rounds[raw.round]?raw.round:0;
 const cards=rounds[round],first=cards.findIndex(q=>!(q.id in answers));
 return {round,index:first<0?cards.length:first,answers};
}
export function vocabQuiz(card){
 return {...card,source:'英文名師 · 自擬詞彙題（非歷屆）',options:card.options.map(o=>o[0]),why:card.options.map(o=>o[3]),details:card.options.map(o=>({word:o[0],meaning:o[1],type:o[2],why:o[3],example:o[4],translation:o[5],level:o[6],headword:o[7]||o[0],pos:card.pos}))};
}
export function targetedVocab(task){
 if(!['P','W','F','M'].includes(task.code))return null;
 const local=task.sentence?.slice(Math.max(0,(task.pos||0)-32),(task.pos||0)+(task.orig||'').length+24)||'';
 const explicit=[task.orig,task.fix,task.why,task.desc].filter(Boolean).join(' ');
 const card=allCards.find(q=>q.pattern.test(explicit))||allCards.find(q=>['P','W'].includes(task.code)&&q.pattern.test(local));
 return card?vocabQuiz(card):null;
}
export function summarizeVocab(answers,cards=vocabRound){
 const groups={};let score=0,answered=0;
 for(const q of cards){const i=answers[q.id];if(!Number.isInteger(i)||i<0||i>=4)continue;answered++;if(i===q.correct)score++;else{const k=q.options[i][2];groups[k]=(groups[k]||0)+1}}
 return {score,answered,weaknesses:Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,2)};
}

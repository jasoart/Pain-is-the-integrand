// Per-prompt deterministic rubric. Teaching estimates, not official scores.
// Sources: 學測中譯英名師 KB01/03/08; 英文名師 KB3 (word usage and collocations).
export const rubricVersion='teacher-rules-1';
export const teacherCodes=Object.freeze({M1:'M',M2:'M',M3:'M',M4:'M',M5:'M',T1:'T',T2:'T',T3:'T',T4:'T',V1:'F',V2:'F',V3:'SV',V4:'F',V5:'F',V6:'SV',V7:'F',V8:'F',V9:'STR',V10:'F',V11:'F',V12:'F',V13:'F',V14:'F',N1:'A',N2:'N',N3:'N',N4:'N',N5:'N',P1:'P',P2:'PUNC',P3:'P',P4:'P',P5:'P',P6:'P',P7:'P',P8:'W',C1:'CAP',C2:'CAP',C3:'CAP',S1:'SP',S2:'SP',A1:'F',G1:'STR'});
export const stages=Object.freeze(['語意','句構','時態語態','名詞與代名詞','介系詞與搭配','拼字與標點']);
export function makePlan(item,id){
  if(!item?.chunks?.length||item.chunks.length!==item.parts?.length||!item.lesson)throw Error('評分規則缺少對齊資料 '+id);
  const units=item.chunks.map((source,i)=>{
    const clean=source.replace(/[，。！？、；：]$/,'').trim();
    const kind=/^(?:近年來|去年|昨天|每天|今天|上個月|在過去|有時|每當|每逢|如今|現在|最近|首先|事實上|其實)$/.test(clean)?'時間／頻率':/^(?:為了|以便|以免|因此|結果|所以|藉由|只為)/.test(clean)?'目的／結果':/^(?:很|非常|極為|甚至|僅|只有|也|仍然)/.test(clean)?'程度／範圍':'主要語意或修飾';
    return {id:id+':'+i,source:clean,example:item.parts[i],kind,majorEligible:kind!=='程度／範圍'&&kind!=='時間／頻率'};
  });
  return {id,version:rubricVersion,units,focus:item.lesson.title+'：'+item.lesson.rule,note:item.note||item.lesson.contrast?.why||'',accepted:[item.basic,item.advanced,item.alternative?.sentence].filter(Boolean),stages};
}
export function planFor(item){return item.plan||makePlan(item,item.year?item.year+':'+item.index:'single')}
export function choiceCost(state,majorEligible){return state==='miss'?.5:state==='major'&&majorEligible?1:0}
export function scoreFor(deduction,severe=false){return Math.min(severe?1.5:4,Math.max(0,4-deduction))}

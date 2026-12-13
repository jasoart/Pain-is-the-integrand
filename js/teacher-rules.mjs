import {vocabulary} from './vocab-levels.mjs';
// Per-prompt deterministic rubric. Teaching estimates, not official scores.
// Sources: 學測中譯英名師 KB01/03/08; 英文名師 KB3 (word usage and collocations).
export const rubricVersion='teacher-rules-1';
export const teacherCodes=Object.freeze({M1:'M',M2:'M',M3:'M',M4:'M',M5:'M',T1:'T',T2:'T',T3:'T',T4:'T',V1:'F',V2:'F',V3:'SV',V4:'F',V5:'F',V6:'SV',V7:'F',V8:'F',V9:'STR',V10:'F',V11:'F',V12:'F',V13:'F',V14:'F',N1:'A',N2:'N',N3:'N',N4:'N',N5:'N',P1:'P',P2:'PUNC',P3:'P',P4:'P',P5:'P',P6:'P',P7:'P',P8:'W',C1:'CAP',C2:'CAP',C3:'CAP',S1:'SP',S2:'SP',A1:'F',G1:'STR'});
export const stages=Object.freeze(['語意','句構','時態語態','名詞與代名詞','介系詞與搭配','拼字與標點']);
// Create exact, item-specific error variants only from accepted translations.
function scopedVariants(accepted){
  const specs=[
    [/\b(?:encourag(?:e|es|ed)|allow(?:s|ed)?|enable(?:s|d)?|remind(?:s|ed)?|ask(?:s|ed)?|persuad(?:e|es|ed)) (?:us|them|me|him|her|you|students|people|children|teachers) (to [a-z]+)\b/gi,m=>m[1].slice(3),'F','allow','受詞後接 to + 原形動詞。'],
    [/\b(?:decid(?:e|es|ed)|hope(?:s|d)?|plan(?:s|ned)?|promis(?:e|es|ed)|manag(?:e|es|ed)|refus(?:e|es|ed)) (to [a-z]+)\b/gi,m=>m[1].slice(3),'F','purpose','此動詞後接另一個動作時用不定詞。'],
    [/\b(?:divide|divides|divided|dividing) [a-z ]{1,42} (into) (?=(?:different|several|small|two|three|four|groups)\b)/gi,'to','P','divide','分組使用 divide ... into。'],
    [/\b(?:participate|participates|participated|participating) (in) (?=[a-z]+)/gi,'to','P','strategy','參與活動使用 participate in。'],
    [/\b(?:depend|depends|depended|depending|rely|relies|relied|relying|focus|focuses|focused|focusing) (on) (?=[a-z]+)/gi,'of','P','strategy','此搭配使用 on。'],
    [/\b(?:interested|successful) (in) (?=[a-z]+)/gi,'on','P','strategy','此處固定介系詞為 in。'],
    [/\b(?:responsible|famous|thankful) (for) (?=[a-z]+)/gi,'of','P','strategy','此處搭配 for。'],
    [/\b(?:afraid|proud|aware|capable) (of) (?=[a-z]+)/gi,'for','P','strategy','此處搭配 of。'],
    [/\b(?:similar|according) (to) (?=[a-z]+)/gi,'with','P','strategy','此處搭配 to。'],
    [/\b(?:respect) (for) (?=[a-z]+)/gi,'of','P','respect','此處表示對某人事物的尊重，使用 respect for。'],
    [/\b(?:can|could|may|might|must|should|will|would) (?:not )?(be|have|do|go|make|take|use|help|keep|learn|read|write|protect|reduce|improve|give|find|visit|choose|save|bring|know|understand|see|speak|work|study)\b/gi,m=>'to '+m[1],'F','modal','情態助動詞後面直接用原形動詞。'],
    [/\b(?:have|has|had) (?:already )?(gone|seen|written|taken|chosen|given|grown|known|broken|begun|done)\b/gi,m=>({gone:'went',seen:'saw',written:'wrote',taken:'took',chosen:'chose',given:'gave',grown:'grew',known:'knew',broken:'broke',begun:'began',done:'did'})[m[1].toLowerCase()],'T','perfect','完成式後用過去分詞。'],
    [/\b(?:in addition to|instead of|look forward to|without) (doing|going|seeing|taking|keeping|using|reading|writing|learning|speaking|helping|visiting|making|sharing|protecting|reducing)\b/gi,m=>({doing:'do',going:'go',seeing:'see',taking:'take',keeping:'keep',using:'use',reading:'read',writing:'write',learning:'learn',speaking:'speak',helping:'help',visiting:'visit',making:'make',sharing:'share',protecting:'protect',reducing:'reduce'})[m[1].toLowerCase()],'F','by','介系詞後接動作使用 V-ing。']
  ];
  const result=[], known=new Set(accepted.map(s=>s.trim().toLowerCase()));
  for(const example of accepted)for(const [re,bad,code,tag,why] of specs){
    for(const match of example.matchAll(new RegExp(re.source,re.flags+'d'))){
      const fix=match[1],pos=match.indices[1][0],original=typeof bad==='function'?bad(match):bad;
      const wrong=example.slice(0,pos)+original+example.slice(pos+fix.length);
      if(wrong===example||known.has(wrong.toLowerCase())||result.some(x=>x.wrong===wrong))continue;
      result.push({wrong,pos,original,fix,code,tag,why});
    }
  }
  return result;
}
export function makePlan(item,id){
  if(!item?.chunks?.length||item.chunks.length!==item.parts?.length||!item.lesson)throw Error('評分規則缺少對齊資料 '+id);
  const units=item.chunks.map((source,i)=>{
    const clean=source.replace(/[，。！？、；：]$/,'').trim();
    const kind=/^(?:近年來|去年|昨天|每天|今天|上個月|在過去|有時|每當|每逢|如今|現在|最近|首先|事實上|其實)$/.test(clean)?'時間／頻率':/^(?:為了|以便|以免|因此|結果|所以|藉由|只為)/.test(clean)?'目的／結果':/^(?:很|非常|極為|甚至|僅|只有|也|仍然)/.test(clean)?'程度／範圍':'主要語意或修飾';
    return {id:id+':'+i,source:clean,example:item.parts[i],kind,majorEligible:kind!=='程度／範圍'&&kind!=='時間／頻率'};
  });
  const accepted=[item.basic,item.advanced,item.alternative?.sentence].filter(Boolean);
  const vocab=[...new Set((item.basic+' '+item.advanced).toLowerCase().match(/[a-z]+/g)||[])].filter(w=>Object.hasOwn(vocabulary,w)).sort((a,b)=>vocabulary[b][1]-vocabulary[a][1]||b.length-a.length).slice(0,4).map(word=>({word,pos:vocabulary[word][0],level:vocabulary[word][1]}));
  return {id,version:rubricVersion,units,focus:item.lesson.title+'：'+item.lesson.rule,note:item.note||item.lesson.contrast?.why||'',accepted,stages,vocab,scoped:scopedVariants(accepted)};
}
export function planFor(item){return item.plan||makePlan(item,item.year?item.year+':'+item.index:'single')}
export function choiceCost(state,majorEligible){return state==='miss'?.5:state==='major'&&majorEligible?1:0}
export function scoreFor(deduction,severe=false){return Math.min(severe?1.5:4,Math.max(0,4-deduction))}

import {acceptedFor,additionalErrors,compileLattice,qualifierPlans} from './precision.mjs';
import {vocabulary} from './vocab-levels.mjs';
// Per-prompt deterministic rubric. Teaching estimates, not official scores.
// Sources: 學測中譯英名師 KB01/03/08; 英文名師 KB3 (word usage and collocations).
export const rubricVersion='teacher-rules-6';
export const teacherCodes=Object.freeze({M1:'M',M2:'M',M3:'M',M4:'M',M5:'M',T1:'T',T2:'T',T3:'T',T4:'T',V1:'F',V2:'F',V3:'SV',V4:'F',V5:'F',V6:'SV',V7:'F',V8:'F',V9:'STR',V10:'F',V11:'F',V12:'F',V13:'F',V14:'F',N1:'A',N2:'N',N3:'N',N4:'N',N5:'N',P1:'P',P2:'PUNC',P3:'P',P4:'P',P5:'P',P6:'P',P7:'P',P8:'W',C1:'CAP',C2:'CAP',C3:'CAP',S1:'SP',S2:'SP',A1:'F',G1:'STR'});
export const stages=Object.freeze(['語意','句構','時態語態','名詞與代名詞','介系詞與搭配','拼字與標點']);
// KB01/03: classify authored contrasts by their diagnosed root.
export const lessonError=Object.freeze({past:'T',present:'SV',perfect:'T',pastPerfect:'T',passive:'V',progressive:'T',part:'STR',reduced:'F',relative:'STR',where:'STR',what:'STR',whether:'STR',question:'ORD',time:'T',if:'T',would:'T',until:'ORD',only:'ORD',cleft:'STR',as:'STR',while:'STR',although:'STR',even:'STR',however:'STR',because:'STR',thanks:'P',why:'STR',soResult:'STR',so:'STR',purpose:'F',both:'STR',contrast:'STR',partial:'M',necessarily:'M',mean:'F',more:'STR',compare:'F',equal:'STR',super:'F',one:'N',number:'SV',few:'N',uncount:'N',agreement:'SV',parallel:'F',gerund:'F',let:'F',make:'F',allow:'F',help:'F',keep:'F',find:'F',prevent:'P',ask:'F',suggest:'F',avoid:'F',remember:'F',stop:'F',promise:'T',borrow:'W',spend:'F',take:'W',used:'F',with:'F',without:'F',instead:'F',besides:'F',worth:'F',difficulty:'F',enough:'ORD',willing:'F',able:'F',remind:'P',surprise:'F',expect:'F',notice:'F',modal:'F',noLonger:'ORD',best:'F',by:'F',there:'STR',lie:'P',imperative:'STR',form:'CAP',article:'A',spell:'SP',strategy:'STR',mixed:'T',divide:'P',respect:'P',progress:'N',sight:'F',cause:'W',unless:'STR',degree:'F',sequence:'M'});
// Create exact, item-specific error variants only from accepted translations.
function scopedVariants(accepted,item){
  const specs=[
    [/\b(I am|he is|she is|it is|we are|they are|you are)\b/gi,m=>({ 'i am':'I is','he is':'he are','she is':'she are','it is':'it are','we are':'we is','they are':'they is','you are':'you is'})[m[1].toLowerCase()],'SV','agreement','主詞與 be 動詞須一致。'],
    [/\b(he has|she has|it has|we have|they have|I have|you have)\b(?!\s+to\b)/gi,m=>({'he has':'he have','she has':'she have','it has':'it have','we have':'we has','they have':'they has','i have':'I has','you have':'you has'})[m[1].toLowerCase()],'SV','agreement','主詞與 have/has 須一致。'],
    [/\b(?:many|several|various|a few|different|one of the) (schools|students|teachers|activities|countries|problems|reasons|groups|books|friends|visitors|children|people|ways|members|ideas|rules|skills|events|places|choices|lessons|questions|hours|minutes|days|years)\b/gi,m=>({activities:'activity',countries:'country',children:'child',people:'person',choices:'choice'})[m[1].toLowerCase()]||m[1].slice(0,-1),'N','few','數量詞修飾的可數名詞須為複數。'],
    [/\b(?:every|each) (student|teacher|school|child|day|year|person|member|friend|group|question|lesson|book|rule|problem|activity|visitor|family|country)\b/gi,m=>({child:'children',person:'persons',activity:'activities',family:'families',country:'countries'})[m[1].toLowerCase()]||m[1]+'s','N','agreement','each/every 後接單數可數名詞。'],
    [/\b(?:in order|be able|is able|are able|was able|were able|would like) (to [a-z]+)\b/gi,m=>m[1].slice(3),'F','purpose','此句型接 to + 原形動詞。'],
    [/\b(?:enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finishes|finished|consider|considers|considered) (reading|writing|learning|studying|walking|running|swimming|shopping|playing|watching|using|making|taking|helping|doing|going|seeing|eating|speaking|visiting|working|sharing|buying|spending|driving|choosing)\b/gi,m=>'to '+({reading:'read',writing:'write',learning:'learn',studying:'study',walking:'walk',running:'run',swimming:'swim',shopping:'shop',playing:'play',watching:'watch',using:'use',making:'make',taking:'take',helping:'help',doing:'do',going:'go',seeing:'see',eating:'eat',speaking:'speak',visiting:'visit',working:'work',sharing:'share',buying:'buy',spending:'spend',driving:'drive',choosing:'choose'})[m[1].toLowerCase()],'F','avoid','此動詞後接動作時使用 V-ing。'],
    [/\b(?:prevent|prevents|prevented|stop|stops|stopped|protect|protects|protected) (?:us|them|me|him|her|you|students|people|children|animals) (from) (?=[a-z]+ing\b)/gi,'to','P','prevent','此處使用 prevent/stop/protect ... from。'],
    [/\b(?:the number of) [a-z ]{1,35} (is|has)\b/gi,m=>m[1].toLowerCase()==='is'?'are':'have','SV','number','the number of 的主詞核心是單數 number。'],
    [/\b(?:a number of) [a-z ]{1,35} (are|have)\b/gi,m=>m[1].toLowerCase()==='are'?'is':'has','SV','number','a number of 後的複數名詞決定動詞。'],
    [/\b(?:should|could|would|might|may|must) (have) (?=(?:been|done|gone|seen|taken|written|given|known|made|had|told|found|left|saved|helped)\b)/gi,'had','F','modal','助動詞後用 have 原形，再接過去分詞。'],
    [/\b(?:the) (best|worst|greatest|largest|smallest|highest|lowest|biggest|easiest|hardest|longest|shortest|fastest)\b/gi,m=>'most '+m[1],'F','super','最高級不重複加 most。'],
    [/\b(?:more|less|better|worse|larger|smaller|greater|higher|lower|longer|shorter|faster|easier|harder) (than)\b/gi,'then','SP','compare','比較級使用 than；then 表時間順序。'],
    [/\b(?:let|lets|made|make|makes) (?:us|them|me|him|her|you|students|people|children) (go|do|use|keep|read|write|take|leave|learn|decide|wait|play|choose|work|feel|think|speak|understand)\b/gi,m=>'to '+m[1],'F','make','主動使役後接受詞與原形動詞。'],
    [/\b(?:based|focused) (on) (?=[a-z]+)/gi,'of','P','strategy','此處搭配 on。'],
    [/\b(?:consist|consists|consisted) (of) (?=[a-z]+)/gi,'in','P','strategy','表示由成員組成使用 consist of。'],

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
  if(/近年來/.test(item.zh))specs.push([/\b(have (?:encouraged|increased|started|developed|improved|changed|created|become))\b/gi,m=>m[1].slice(5).replace(/encouraged$/,'encourage').replace(/increased$/,'increase').replace(/started$/,'start').replace(/developed$/,'develop').replace(/improved$/,'improve').replace(/changed$/,'change').replace(/created$/,'create'),'T','perfect','近年來描述延續至今的變化，應使用現在完成式。']);
  const result=[], known=new Set(accepted.map(s=>s.trim().toLowerCase()));
  for(const example of accepted)for(const [re,bad,code,tag,why] of specs){
    for(const match of example.matchAll(new RegExp(re.source,re.flags+'d'))){
      const fix=match[1],pos=match.indices[1][0];let original=typeof bad==='function'?bad(match):bad;
      if(typeof original!=='string'||!original)continue;
      if(/^[A-Z]/.test(fix)&&/^[a-z]/.test(original))original=original[0].toUpperCase()+original.slice(1);
      const wrong=example.slice(0,pos)+original+example.slice(pos+fix.length);
      if(wrong===example||known.has(wrong.toLowerCase())||result.some(x=>x.wrong===wrong))continue;
      result.push({wrong,pos,original,fix,code,tag,why});
    }
  }
  // Reuse only the actual lesson contrast if it aligns uniquely in this exact prompt.
  const c=item.lesson?.contrast;
  if(c?.fix&&c.bad)for(const example of accepted){
    const pos=example.indexOf(c.fix);
    if(pos<0||pos!==example.lastIndexOf(c.fix))continue;
    const wrong=example.slice(0,pos)+c.bad+example.slice(pos+c.fix.length);
    if(known.has(wrong.toLowerCase())||result.some(x=>x.wrong===wrong))continue;
    result.push({wrong,pos,original:c.bad,fix:c.fix,code:lessonError[item.lesson.id]||'STR',tag:item.lesson.id,why:c.why});
  }
  return result;
}
export function makePlan(item,id){
  if(!item?.chunks?.length||item.chunks.length!==item.parts?.length||!item.lesson)throw Error('評分規則缺少對齊資料 '+id);
  const units=item.chunks.map((source,i)=>{
    const clean=source.replace(/[，。！？、；：]$/,'').trim();
    const kind=/^(?:近年來|去年|昨天|每天|今天|上個月|在過去|有時|每當|每逢|如今|現在|最近|首先|事實上|其實)$/.test(clean)?'時間／頻率':/^(?:為了|以便|以免|因此|結果|所以|藉由|只為)/.test(clean)?'目的／結果':/^(?:很|非常|極為|甚至|僅|只有|也|仍然)/.test(clean)?'程度／範圍':'主要語意或修飾';
    const minor=kind==='程度／範圍'||kind==='時間／頻率'||/^(?:今天早上|昨天晚上|去年夏天|上週|上星期|每天早上|每週|每年|在週末|在課堂上|在學校|有時候|不久前|最近|到目前為止|事實上|其實|然而|因此|此外|例如)$/.test(clean);
    return {id:id+':'+i,source:clean,example:item.parts[i],kind,majorEligible:!minor,recommended:minor?.5:1};
  });
  // Apply right-to-left so earlier offsets never shift. Only compose the
  // non-overlapping substitutions written and checked together for this item.
  const replacements=[...(item.swaps||[])];
  if(item.alternative){
    const {from,to}=item.alternative,pos=item.basic.indexOf(from);
    replacements.push({from,to,pos,end:pos+from.length});
  }
  const rewrites=[{sentence:item.basic,start:item.basic.length}];
  for(const {pos,end,to} of replacements.sort((a,b)=>b.pos-a.pos)){
    const compatible=rewrites.filter(r=>r.start>=end);
    for(const {sentence} of compatible){
      rewrites.push({start:pos,sentence:sentence.slice(0,pos)+to+sentence.slice(end)});
    }
  }
  const accepted=[...new Set([...acceptedFor(item,id),...rewrites.map(r=>r.sentence)])];
  if(item.contrast&&accepted.includes(item.contrast.wrong))throw Error('錯例與接受譯法重複 '+id);
  const scoped=[...scopedVariants(accepted,item),...additionalErrors(accepted),...(item.contrast?[item.contrast]:[])].filter((r,i,arr)=>arr.findIndex(x=>x.wrong===r.wrong&&x.pos===r.pos&&x.fix===r.fix)===i);
  const vocab=[...new Set((item.basic+' '+item.advanced).toLowerCase().match(/[a-z]+/g)||[])].filter(w=>Object.hasOwn(vocabulary,w)).sort((a,b)=>vocabulary[b][1]-vocabulary[a][1]||b.length-a.length).slice(0,4).map(word=>({word,pos:vocabulary[word][0],level:vocabulary[word][1]}));
  return {id,version:rubricVersion,units,focus:item.lesson.title+'：'+item.lesson.rule,note:item.note||item.lesson.contrast?.why||'',accepted,stages,vocab,scoped,lattice:compileLattice(accepted,scoped),qualifiers:qualifierPlans(item),omissions:units.map((u,j)=>({unit:j,example:item.parts.filter((_,k)=>k!==j).join(' ').trim()})).filter(x=>x.example)};
}
export function planFor(item){return item.plan||makePlan(item,item.year?item.year+':'+item.index:'single')}
export function choiceCost(state,majorEligible){return state==='miss'?.5:state==='major'&&majorEligible?1:0}
export function scoreFor(deduction,severe=false){return Math.min(severe?1.5:4,Math.max(0,4-deduction))}

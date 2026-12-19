import {slotMatcher,normalizeSyntax} from './global-syn.mjs';
import {lintUniversal} from './lint-universal.mjs';
import {compareTranslation,estimatePart,contextCheck} from './evidence.mjs';
import {matchLattice,baseVerb} from './precision.mjs';
import {matchesExam,examCues} from './exams.mjs';
import {constructions} from './rubric.mjs';
import {planFor,teacherCodes,choiceCost,scoreFor,lessonError} from './teacher-rules.mjs';

const variants = new Map();
for(const line of [
  'color colour','center centre','organize organise','apologize apologise','neighbor neighbour','neighborhood neighbourhood',
  'favorite favourite','behavior behaviour','traveling travelling','traveled travelled','traveler traveller','theater theatre',
  'recognize recognise','realize realise','harbor harbour','meter metre','kilometer kilometre','practice practise','program programme',
  'travelers travellers','canceled cancelled','canceling cancelling','recognized recognised','organized organised',
  'favorable favourable','judgment judgement','defense defence','analyze analyse','realized realised',
  'honor honour','honored honoured','labour labor','flavor flavour','gray grey','license licence','learned learnt','toward towards',
  'practiced practised','practicing practising','recognizing recognising','organizing organising','digitized digitised',
  'memorize memorise','summarizing summarising','hospitalized hospitalised','specialize specialise','apologizing apologising',
  'colored coloured','aging ageing','defenseless defenceless','emphasize emphasise','fulfill fulfil'
]) {
  const [a,b]=line.split(' '); variants.set(b,a); variants.set(b+'s',a+'s');
}
const contraction = new Map(Object.entries({
  "won't":'will not', "can't":'can not',cannot:'can not',"shan't":'shall not',
  "i'm":'i am',"let's":'let us',"it's":'it is',"that's":'that is'
}));
export function words(input) {
  // Preserve possessive s' before a noun. Dropping this apostrophe can
  // otherwise make "my classmates applause" an exact, full-credit match.
  return (input.toLowerCase().normalize('NFKC').replace(/[’‘]/g,"'").match(/\b\d{1,3}(?:,\d{3})+\b|[a-z0-9]+(?:'[a-z]+)*(?:(?<=s)'(?=\s+[a-z]))?/g)||[])
    .flatMap(w=>(variants.get(w)||contraction.get(w)||w.replaceAll(',','').replace(/n't$/,' not').replace(/'ve$/,' have').replace(/'re$/,' are').replace(/'ll$/,' will')).split(' '));
}
const alias = new Map();
for(const line of [
  'ability skill proficiency','famous well-known renowned','election vote','movie film','carry conduct hold organize','disaster catastrophe',
  'progress advance advancement development','creativity inventiveness','human mankind humanity','goal aim objective','result outcome',
  'repeatedly again','show demonstrate prove','conflict disagreement','cause lead bring','ensure guarantee secure','divide group split',
  'set establish installed placed added built put created opened introduced','shared sharing exchange swap trading','school campus',
  'entrance gate doorway door','student pupil classmate learner','can may could','leave drop donate give','take pick choose select get',
  'read finished completed','interest interests interested like enjoy appealing attractive fascinating intriguing engaging',
  'smartphone phone mobile cellphone','jog run jogging running','people individual person','resident local citizen',
  'use utilize using','joy pleasure happiness delight','picture photo photograph image','nowadays currently today now',
  'thanks gratitude appreciation','actually fact indeed','sometimes occasionally times','pet pets','keeping raising owning having keep raise own',
  'short brief temporary','lifelong lifetime','commitment promise responsibility','ignore neglect forget overlook',
  'principle belief value','face faced facing confront confronted','stick stand hold adhere maintain follow uphold',
  'pleasing please happy satisfy delight','learn study','pressure influence','help assist support','decide choose decided chose',
  'garbage rubbish trash waste','protect preserve conserve','children child kids kid','station stop','various different diverse',
  'important essential vital','often frequently','suggestion advice tip','provide supply offer give','shop store','practicing practising training',
  'because since as due','although though despite','only simply just merely','every each','way method approach',
  'do does did done doing','was is be were are been','have has had','go gone went going','give gave given giving',
  'make made making','get got gotten getting','take took taken taking','write wrote written writing','see seen saw seeing',
  'begin started start began begun','bring brought','tell told','think thought','build built','feel felt','hear heard',
  'meet met','come came','buy bought purchase','find found','pay paid','know knew known','say said','leave left','keep kept',
  'run ran running','sit sat','hold held','become became','spend spent','grow grew grown','break broken broke','send sent','win won'
]){
  const row=line.split(' ');
  for(const w of row)alias.set(w,new Set([...(alias.get(w)||[]),...row]));
}
const stop=new Set('the a an this these those that and or of to for at by on in from with as it its his her our their my your i we me they he she them us you who which what there'.split(' '));
function forms(w) {
  const s=new Set([w]);
  if(w.endsWith("'s"))s.add(w.slice(0,-2));
  if(w.endsWith("s'"))s.add(w.slice(0,-1));
  if(w.length>3 && w.endsWith('s'))s.add(w.slice(0,-1));
  if(w.endsWith('ies'))s.add(w.slice(0,-3)+'y');
  if(w.endsWith('es'))s.add(w.slice(0,-2));
  if(w.endsWith('ing')){s.add(w.slice(0,-3));s.add(w.slice(0,-3)+'e')}
  if(w.endsWith('ed')){s.add(w.slice(0,-2));s.add(w.slice(0,-1))}
  return s;
}
const typo = {
  percentge:'percentage',precentage:'percentage',precent:'percent',langugae:'language',proficency:'proficiency',
  activites:'activities',activitiy:'activity',listenting:'listening',speeking:'speaking',speacking:'speaking',varoius:'various',
  imaginitation:'imagination',imagnation:'imagination',creativty:'creativity',techonology:'technology',tecnology:'technology',
  technolgy:'technology',technoligical:'technological',sience:'science',politicans:'politicians',politican:'politician',
  elction:'election',eletion:'election',cultrue:'culture',histroy:'history',diasters:'disasters',disaters:'disasters',
  persue:'pursue',pursure:'pursue',acheive:'achieve',recieved:'received',recieveing:'receiving',remeber:'remember',
  sucess:'success',oppertunity:'opportunity',travell:'travel',responsable:'responsible',
  studens:'students',studnets:'students',shcool:'school',libary:'library',libarary:'library',bookself:'bookshelf',
  intersting:'interesting',intresting:'interesting',intrest:'interest',foward:'forward',alot:'a lot',everytime:'every time',
  goverment:'government',enviroment:'environment',enviornment:'environment',becuase:'because',freind:'friend',freinds:'friends',
  diffrent:'different',definately:'definitely',recieve:'receive',seperate:'separate',responsiblity:'responsibility',
  thier:'their',belive:'believe',beacuse:'because',pepole:'people',preasure:'pressure',committment:'commitment',langauge:'language',
  occured:'occurred',untill:'until',tommorow:'tomorrow',writting:'writing',useing:'using',knowed:'knew',teached:'taught',
  setted:'set',choosed:'chose',buyed:'bought',brang:'brought',runned:'ran',teh:'the',libray:'library',studnet:'student',wich:'which',intrests:'interests',happend:'happened',beautifull:'beautiful',becouse:'because',informations:'information',advices:'advice',equipments:'equipment',homeworks:'homework'
};
const preserveCase=(x,y)=>/^[A-Z]/.test(x)?y[0].toUpperCase()+y.slice(1):y;
const irregularPast={went:'go',came:'come',forgot:'forget',gave:'give',grew:'grow',knew:'know',spent:'spend',threw:'throw',wrote:'write',made:'make',took:'take',did:'do',ate:'eat',met:'meet',brought:'bring',got:'get',became:'become',wore:'wear',chose:'choose',told:'tell',ran:'run',had:'have'};
const beVerbs={is:'be',are:'be',was:'be',were:'be',has:'have',had:'have',does:'do',goes:'go',went:'go',makes:'make',made:'make',takes:'take',took:'take',learns:'learn',uses:'use',helps:'help',keeps:'keep',leaves:'leave',gets:'get',giving:'give',gave:'give',says:'say',sees:'see',becomes:'become',brings:'bring',avoids:'avoid',knows:'know',finds:'find',tries:'try',spends:'spend',eats:'eat',wants:'want',needs:'need',thinks:'think',cares:'care'};
// Detect on a single-spaced copy but always mark and repair the submitted text.
// Offsets are UTF-16 indices, like textarea selections and String.slice().
function edits(source,exact,item,sentIdx=item.index){
  if(!/ {2}|[^\S ]/.test(source))return detectEdits(source,exact,item,sentIdx);
  let s='';
  const offsets=[];
  for(const m of source.matchAll(/\s+|\S/g)){
    offsets.push(m.index);
    s+=/\s/.test(m[0])?' ':m[0];
  }
  offsets.push(source.length);
  return detectEdits(s,exact,item,sentIdx).map(e=>{
    const pos=offsets[e.pos],end=offsets[e.pos+e.orig.length];
    return {...e,pos,orig:source.slice(pos,end),...(e.source==='L1'?{start:pos,end}:{})};
  });
}

function detectEdits(s,exact,item,sentIdx) {
  const out=[];
  const quoted=/^"[^"]+"$|^“[^”]+”$/.test(s);
  function add(pos,orig,fix,code,tag,why,token=orig.toLowerCase()) {
    if(out.some(e=>e.pos<pos+orig.length && pos<e.pos+e.orig.length))return;
    const category=teacherCodes[code]||code;
    // A function word alone cannot identify a repeated error. Keep the governing
    // construction (e.g. divide ... into versus based on).
    const prefix=s.slice(0,pos).match(/[a-z]+(?:\s+[a-z]+){0,3}\s*$/i)?.[0]?.trim().toLowerCase()||'';
    const head=prefix.split(/\s+/).filter(Boolean).slice(-3).join(' ');
    const prep=category==='P'||category==='W';
    // All punctuation faults share one allowance, including different endings.
    // Identical words can be distinct errors in different constructions.
    const key=category==='PUNC'?'PUNC':prep?[category,tag,token,fix.toLowerCase(),head].join(':'):[category,tag,token].join(':');
    out.push({pos,orig,fix,code,tag,why,key});
  }
  function scan(re,cb) {for(const match of s.matchAll(re))cb(match)}
  if(!exact) {
    // Initial case, outer quotes and terminal punctuation have their own checks.
    // Do not let these hide a known grammar error elsewhere in the sentence.
    const probe=(quoted?s.slice(1,-1):s).replace(/^[a-z]/,v=>v.toUpperCase()).replace(/[。！？,;:；!?]$/,'.');
    const compound=matchLattice(probe,planFor(item).lattice||[]);
    if(compound?.length && (compound.length>1||probe!==s)){
      for(const e of compound){
        const pos=e.pos+Number(quoted);
        const orig=s.slice(pos,pos+e.orig.length);
        const fix=e.pos===0&&/^[a-z]/.test(orig)?e.fix[0].toLowerCase()+e.fix.slice(1):e.fix;
        add(pos,orig,fix,e.code,e.tag,e.why);
      }
    }else{
    // The authored contrast belongs to this exercise and meaning only. Never
    // search for short fragments such as "take" as errors in free translation.
    if(item.practice){
      const {bad,fix,why}=item.lesson.contrast;
      const wrong=item.basic.replace(fix,bad);
      if(s===wrong||s+'.'===wrong){
        const tag=item.lesson.id;
        const code=tag==='form'?'C3':tag==='spell'?'S1':lessonError[tag]||'STR';
        add(item.basic.indexOf(fix),bad,fix,code,tag,why);
      }
    }
    const contrast=item.lesson?.contrast;
    if(contrast?.bad&&contrast.fix&&item.basic.indexOf(contrast.fix)>=0&&item.basic.indexOf(contrast.fix)===item.basic.lastIndexOf(contrast.fix)){
      const wrong=item.basic.replace(contrast.fix,()=>contrast.bad);
      if(s===wrong||s+'.'===wrong){
        const tag=item.lesson.id, code=lessonError[tag]||'STR';
        add(item.basic.indexOf(contrast.fix),contrast.bad,contrast.fix,code,tag,contrast.why);
      }
    }
    constructions(item,scan,add);
    for(const rule of planFor(item).scoped||[]){
      if(s===rule.wrong||s+'.'===rule.wrong)add(rule.pos,rule.original,rule.fix,rule.code,rule.tag,rule.why);
    }
    scan(/\b(can|could|would|will|might|should|may|must|shall)(?:\s+not|n['’]t)?\s+to(?=\s+[a-z])/gi,m=>{
      // In "do what we can to help", to introduces a separate purpose.
      if(/\b(?:what|whatever|all|anything|everything|as \w+ as) (?:\w+ ){1,3}$/i.test(s.slice(0,m.index)))return;
      add(m.index,m[0],m[0].replace(/\s+to$/i,''),'V1','modal','情態助動詞後面直接接原形動詞。',m[1].toLowerCase()+' to');
    });
    scan(/\b(?:can|should|will|must|could|might|would|may|shall)(?:\s+not|n['’]t)?\s+([a-z]+)\b/gi,m=>{
      const v=m[1].toLowerCase();
      if(Object.prototype.hasOwnProperty.call(beVerbs,v)) add(m.index+m[0].length-v.length,m[1],beVerbs[v],'V2','modal','助動詞後的動詞要用原形。');
    });
    scan(/\b(?:(?:do|does|did)(?: not|n['’]t)|cannot|can['’]t|won['’]t) ([a-z]+)\b/gi,m=>{
      const v=m[1].toLowerCase();
      const fix=baseVerb(v)||(Object.hasOwn(irregularPast,v)?irregularPast[v]:null);
      if(fix)add(m.index+m[0].length-v.length,m[1],fix,'F','modal','否定句已有助動詞，後面的主要動詞要用原形。');
    });
    scan(/\b([a-z]+)\b/gi,m=>{
      const w=m[0].toLowerCase();
      if(!Object.prototype.hasOwnProperty.call(typo,w))return;
      const noun=['informations','advices','equipments','homeworks'].includes(w);
      add(m.index,w===m[0]?w:m[0],preserveCase(m[0],typo[w]),noun?'N2':'S1',noun?'uncount':'spell',noun?'這裡用不可數名詞，不加複數字尾。':'核對這個字的拼法或不規則變化。');
    });
    scan(/\b(the|a|an|to|of|we|you|i|they|have|is|are|and|or|can|should|in|on|for)\s+\1\b/gi,m=>
      add(m.index,m[0],m[1],'S2','spell','此處有連續重複的字。'));
    scan(/\b(they|we|you|students|people|children|he|she|it|everyone|i)\s+(is|are|am|has|have|does|do)\b/gi,m=>{
      const subject=m[1].toLowerCase(), verb=m[2].toLowerCase();
      const before=s.slice(0,m.index);
      if(/\b(?:of|for|to|with|among|and|or|nor)\s+$/i.test(before))return;
      // A nearby noun need not be the subject ("Helping people is ...",
      // "The best way to teach students is ..."). Only infer the subject
      // when we can see the start of the noun phrase and its clause.
      if(['students','children','people','everyone'].includes(subject)&&
        !/(?:^|[,;:] )(?:the |many |most |some |all |these |those |our |my |their )?(?:(?:high )?school |young )?$/i.test(before))return;
      if(subject==='it' && !/^it\b/i.test(s.slice(0,m.index+2)))return;
      const single=['he','she','it','everyone'].includes(subject);
      const fix=/^ha/.test(verb)?(single?'has':'have'):/^do/.test(verb)?(single?'does':'do'):single?'is':subject==='i'?'am':'are';
      if(fix!==verb && !/\b(if|wish|that|suggest|essential|important|let)\b/i.test(s.slice(0,m.index)))add(m.index+m[0].length-verb.length,m[2],fix,'V3','agreement','檢查主詞與現在式動詞的單複數。',m[0].toLowerCase());
    });
    scan(/\b(discuss(?:ed|ing|es)?|enter(?:ed|ing|s)?)\s+(about|into)\s+(?=the (?:issue|problem|topic|room|school|building|classroom)\b)/gi,m=>{
      if(/^disc/i.test(m[1])!==/^about$/i.test(m[2]))return;
      add(m.index,m[0].trim(),m[1],'P1','strategy','這裡的動詞能直接接受詞，不必再加介系詞。');
    });
    scan(/\b(let|lets|made|make|makes)\s+(us|them|him|her|students|me|you)\s+to\s+(?=go|do|use|keep|read|write|take|leave|learn|decide|wait|play|choose|work)\b/gi,m=>
      add(m.index,m[0].trim(),m[1]+' '+m[2],'V5',m[1].toLowerCase().startsWith('let')?'let':'make','主動使役用法後面接受詞和原形動詞，省去 to。'));
    scan(/\b(one of (?:the |my |our |his |her |your |their )?)(student|classmate|friend|book|teacher|neighbor|reason|member|parent|school|problem|rule|visitor|day)\b(?=\s+(?:is|has|was|will|had|can|who|that|in|from|to|at)\b|[.,!?])/gi,m=>
      add(m.index+m[1].length,m[2],m[2]+'s','N3','one','one of 表示群體中的一個，後面的名詞要用複數。'));
    scan(/\b(be|am|is|are|was|were) responsible (of|to) (?=(?:taking|doing|keeping|helping|feeding|making|cleaning)\b)/gi,m=>
      add(m.index,m[0].trim(),m[1]+' responsible for','P3','by','對某件事負責可寫 be responsible for＋名詞或動名詞。'));
    scan(/\b(everyone|every student|each student|my father|my mother|our school) (want|need|take|get|give|offer|provide|ask|keep|like|enjoy|use|make|open)\b/gi,m=>{
      if(m.index!==0||/^(?:please|to) /i.test(s))return;
      add(m.index+m[1].length+1,m[2],m[2]+'s','V6','agreement','主詞是第三人稱單數，現在簡單式動詞要加 s。',m[0].toLowerCase());
    });
    scan(/\b(in order to|look forward to|instead of|in addition to|without|by) (read|learn|work|visit|play|eat|study|do|watch|walk|travel|help|wait|buy|meet)\b(?= (?:it|us|them|him|her|me|my|your|our|the|a|an|this|these|books|food|english|music)\b)/gi,m=>{
      if(m[1].toLowerCase()==='in order to')return;
      const tag=({'instead of':'instead','in addition to':'besides','without':'without'})[m[1].toLowerCase()]||'by';
      add(m.index+m[1].length+1,m[2],m[2]+'ing','V7',tag,'介系詞後面表達動作時，動詞用 V-ing。',m[0].toLowerCase());
    });
    scan(/^(?:(?:last (?:week|month|year)|yesterday),? )?((?:we|they|he|she|our school|i) (?:has|have) (?:set up|started|opened|visited|joined|met|built|left|moved|decided|finished))\b/gi,m=>{
      // A past date in another clause, a possessive or a period extending
      // to the present ("in the last week") does not fix the verb's tense.
      const tail=s.slice(m[0].length);
      const atStart=m[0]!==m[1];
      if(!atStart&&(!/ (?:last (?:week|month|year)|yesterday)[.!?]?$/i.test(tail)||
          /[,;:]|\b(?:i|we|he|she|they|you|it was|since|before|after|until|when|that|who|which|as|and|but|in|over|during|for|within|the last)\b/i.test(tail)))return;
      add(m[0].length-m[1].length,m[1],m[1].replace(/ (?:has|have) /i,' '),'T1','past','明確結束的過去時間通常搭配簡單過去式。');
    });
    }
    const id=planFor(item).id.split(':')[0];
    for(const e of lintUniversal(s,{zh:item.zh,id,sentIdx},out)){
      // Adapt design labels to the existing 15 teaching categories (V = voice).
      e.code=({A:'N1',S:'STR',V:'SV'})[e.code]||e.code;
      out.push(e);
    }
  }
  const first=s.search(/[a-zA-Z0-9]/);
  if(first>=0 && /[a-z]/.test(s[first])){
    // A spelling fix and the initial capital can share a starting offset.
    out.push({pos:first,orig:s[first],fix:s[first].toUpperCase(),code:'C2',tag:'form',why:'句首字母要大寫。',key:'C2:initial'});
  }
  scan(/\bi\b/g,m=>{if(m.index!==first)add(m.index,'i','I','C1','form','人稱代名詞 I 要大寫。')});
  scan(/\b(english|taiwan|taipei|canada|japan|luodong|yilan|tainan|hsinchu|taiwanese|japanese|vietnamese|chinese|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/g,m=>{
    if(m.index!==first)add(m.index,m[0],preserveCase('A',m[0]),'C3','form','語言、國名、地名或星期名稱的第一個字母要大寫。');
  });
  scan(/[，、](?=\s*\w)|[。](?=\s*\w)|,{2,}|\.{2}(?!\.)/g,m=>add(m.index,m[0],/^[。\.]/.test(m[0])?'.':',','P2','form','請確認英文標點，並避免重複。',/[，、。]/.test(m[0])?'fullwidth':'duplicate'));
  const body=quoted?s.slice(0,-1):s;
  if(body && !/[.!?]["'”’)]*$/.test(body)) {
    const tail=/[。，！？,;:；]$/.test(body)?body.slice(-1):'';
    add(body.length-tail.length,tail,'.','P2','form','句尾需要英文標點。');
  }
  return out.sort((a,b)=>a.pos-b.pos||Number(b.code==='C2')-Number(a.code==='C2'));
}
// Accept "10 minutes" as well as "ten minutes", but keep "one" as a
// pronoun distinct from the numeral 1 in phrases like "one that interests".
const numbers='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
for(const [i,w] of ['thirty','forty','fifty','sixty','seventy','eighty','ninety'].entries())numbers[30+i*10]=w;
function cleanSentence(s) {
  return words(s).join(' ')
    .replace(/\b(?:[2-9]|[1-9]\d|1(?= (?:hour|minute|day|week|year|kilometer|meter)\b))\b/g,n=>numbers[n]||n)
    .replace(/\b(?:ten thousand|(?:a|one) hundred)\b/g,n=>n==='ten thousand'?'10000':'100')
    .replace(/\b(think|thought|know|knew|realize|realized|hope|hoped|say|said|notice|noticed|learn|learned|remember|understand|sure|guarantee|mean|means) that (?=(?:i|we|she|he|they|it|the|our|you)\b)/g,'$1 ')
    .replace(/\b(promised|taught|told|reminded) (him|her|me|us|them|my friend) that (?=(?:i|we|she|he|they|it|the|our|you|paying)\b)/g,'$1 $2 ')
    .replace(/\bset up a (?:book sharing|shared book|book exchange) shelf\b/g,'set up a book exchange shelf')
    .replace(/\bstick to (?:our|their) (?:own )?principles\b/g,m=>m.replace('own ',''))
    .replace(/\b(?:stand by|hold on to|adhere to) (our|their) principles\b/g,'stick to $1 principles')
    .replace(/\b(?:in fact|actually)\b/g,'actually').trim();
}

function sentenceBoundaries(s){
  // Terminal punctuation is scored separately. Internal breaks must appear
  // in the same place as in the particular accepted sentence we matched.
  const body=s.normalize('NFKC').replace(/[…。]/g,x=>x==='…'?'...':'.').replace(/[.!?]["'”’)]*\s*$/,'');
  return Array.from(body.matchAll(/[.!?;:]+/g),m=>cleanSentence(body.slice(0,m.index))+m[0]).join('|');
}

const referenceMatchers=new WeakMap();
function referenceMatcher(item,plan){
  if(referenceMatchers.has(plan))return referenceMatchers.get(plan);
  const byWords=new Map();
  for(const example of [...plan.accepted,...(item.more||[])]){
    const key=cleanSentence(example);
    if(!byWords.has(key))byWords.set(key,new Set());
    byWords.get(key).add(sentenceBoundaries(example));
  }
  // Compile on the first L0 miss, without adding any inferred answers to
  // the evidence used by omission, typo and grammar diagnostics.
  let free,normalized;
  const matches=(source,key=cleanSentence(source))=>{
    const boundaries=sentenceBoundaries(source);
    if(byWords.get(key)?.has(boundaries)||(!boundaries&&matchesExam(item,key)))return true;
    if(!key||source.length>700)return false;
    if(item.free&&(free??=slotMatcher(item.free,words))(source))return true;
    if(boundaries)return false;
    if(!normalized){
      normalized=new Set([...byWords].filter(([,b])=>b.has('')).map(([k])=>normalizeSyntax(k)));
      // Normalize each authored alternative of a single slot. Multiple slots
      // stay on the finite-state path above, without a Cartesian expansion.
      const slots=item.free?.match(/\[[^\]]+\]/g);
      if(slots?.length===1)for(const phrase of slots[0].slice(1,-1).split('|')){
        const text=item.free.replace(slots[0],()=>phrase);
        if(!sentenceBoundaries(text))normalized.add(normalizeSyntax(cleanSentence(text)));
      }
    }
    return normalized.has(normalizeSyntax(key));
  };
  const matcher={byWords,matches};
  referenceMatchers.set(plan,matcher);
  return matcher;
}
// A changed number or time can hide inside an otherwise well-matched
// meaning unit. Ask ONE specific question only if the rest matches a full
// reference. Do not diagnose a whole new translation by keyword counts.
function singleDifferences(input,accepted){
  const tokens=input.split(' ');
  const pairs=[];
  for(const reference of accepted){
    const ref=reference.split(' ');
    if(ref.length!==tokens.length)continue;
    const k=ref.findIndex((w,i)=>w!==tokens[i]);
    if(k<0||ref.some((w,i)=>i!==k&&w!==tokens[i]))continue;
    pairs.push([tokens[k],ref[k]]);
  }
  return pairs;
}
function meaningChange(pairs){
  const quantity=w=>/^\d+$/.test(w)?Number(w):numbers.indexOf(w);
  const timing=/^(?:last|next|this|yesterday|today|tomorrow|after|before|earlier|later|morning|afternoon|evening|night|minutes?|hours?|days?|weeks?|months?|years?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/;
  const role=/^(?:teachers?|students?|pupils?|parents?|visitors?|residents?|customers?|children|adults?|volunteers?|workers?|friends?|politicians?)$/;
  const opposites=[[/^more$/,/^(?:less|fewer)$/],[/^increase[sd]?$/,/^(?:decrease|reduce)[sd]?$/],[/^higher$/,/^lower$/],[/^longer$/,/^shorter$/],[/^better$/,/^worse$/]];
  for(const [a,b] of pairs){
    const reverse=[[/^different$/,/^(?:same|identical)$/],[/^always$/,/^never$/],[/^accepts?$/,/^rejects?$/],[/^allows?$/,/^(?:forbids?|bans?)$/]];
    const label=quantity(a)>=0&&quantity(b)>=0&&quantity(a)!==quantity(b)?'數量'
      :timing.test(a)&&timing.test(b)&&a.replace(/s$/,'')!==b.replace(/s$/,'')?'時間'
      :role.test(a)&&role.test(b)&&a.replace(/s$/,'')!==b.replace(/s$/,'')&&![a,b].every(w=>/^(?:pupils?|students?)$/.test(w))?'人物身分'
      :reverse.some(([x,y])=>x.test(a)&&y.test(b)||x.test(b)&&y.test(a))?'相反語意'
      :opposites.some(([up,down])=>up.test(a)&&down.test(b)||up.test(b)&&down.test(a))?'比較方向':'';
    if(label)return {label,a,b};
  }
}
// Multiple changed details are independent only if every other word is in
// place, and all equally close references agree on the same targets.
function alignedChanges(input,references){
  const tokens=input.split(' ');
  let best=Infinity,changes=[];
  for(const sentence of references){
    const ref=sentence.split(' ');
    if(ref.length!==tokens.length)continue;
    const pairs=ref.flatMap((w,i)=>w===tokens[i]?[]:[[tokens[i],w]]);
    if(pairs.length>best||pairs.length>4||pairs.length>tokens.length/3)continue;
    if(pairs.length<2)return [];
    const candidates=pairs.map(pair=>meaningChange([pair]));
    if(best===pairs.length||candidates.some(c=>!c||tokens.filter(t=>t===c.a).length>1||tokens.includes(c.b))){
      changes=[];
    }else changes=candidates;
    best=pairs.length;
  }
  return changes;
}

// One possible spelling slip in an otherwise recognized sentence. A real word
// can also be one letter away, so offer a check, never a silent correction.
function spellingCandidate(pairs){
  let candidate;
  for(const [a,b] of pairs){
    if(!/^[a-z]{5,}$/.test(a)||!/^[a-z]{5,}$/.test(b)||Math.abs(a.length-b.length)>1)continue;
    let j=0;
    while(a[j]===b[j])j++;
    // Keep changes in inflection (e.g. singular vs plural) for grammar review.
    const swap=a[j]===b[j+1]&&a[j+1]===b[j]&&a.slice(j+2)===b.slice(j+2);
    const inside=j>0&&j<Math.min(a.length,b.length)-1&&
      a.slice(j+Number(a.length>=b.length))===b.slice(j+Number(b.length>=a.length));
    if(!swap&&!inside)continue;
    if(candidate)return null;
    candidate={word:a,suggestion:b};
  }
  return candidate;
}

// A short local contrast gives context without assuming that a different translation is wrong.
function closeVariant(answer, references){
  const a=answer.split(' ');
  for (const [version,ref] of references){
    const b=ref.split(' ');
    let start=0,end=0;
    while(start<a.length && start<b.length && a[start]===b[start])start++;
    while(end<a.length-start&&end<b.length-start&&a[a.length-1-end]===b[b.length-1-end])end++;
    if(start+end<Math.min(6,b.length-1) || Math.max(a.length,b.length)-start-end>4)continue;
    const span=t=>t.slice(start,t.length-end).join(' ');
    const written=span(a),expected=span(b);
    if(!written&&!expected)continue;
    const location=start?'「'+a[start-1]+'」後':'句首';
    const how=/^(?:every|all|each|only|both|even|always|often|still|already|first|also|again|nearly|almost|more|less|most|just)\b/.test(expected)
      ?'檢查範圍、次數或程度有沒有改變。'
      :/^(?:can|should|could|may|must|might|will|would)$/.test(expected)?'檢查能力、意願或可能性的語氣。'
      :/^(?:was|were|is|are|have|had|has|did|been)\b/.test(expected)?'核對時間、主詞和主被動關係。':'檢查這個位置的語意和文法。';
    return {desc:'核對'+location+(written?'的「'+written+'」':'是否漏譯'),
      detail:version+(expected?'在這裡用「'+expected+'」。':'這裡沒有額外用字。')+how+'達意且合乎文法就能保留。'};
  }
}
function relatedWords(token){
  const result=forms(token);
  for(const form of [...result])for(const other of alias.get(form)||[])result.add(other);
  return result;
}

function analyze(item,answer,i,choices,seen) {
  const plan=planFor(item);
  const text=answer.trim().slice(0,700);
  if(text&&!/[a-z]/i.test(text.normalize('NFKC'))){
    return {text,minimal:text,plan,score:0,range:[0,0],deduction:4,automaticZero:true,zero:true,
      found:[],checks:[],marks:[],missing:0,tags:['strategy']};
  }
  const base=cleanSentence(item.basic), adv=cleanSentence(item.advanced);
  const raw=cleanSentence(text);
  const alt=item.alternative&&cleanSentence(item.alternative.sentence);
  const {byWords:accepted,matches}=referenceMatcher(item,plan);
  const match=matches(text,raw);
  const list=text?edits(text,match,item,i):[];
  const marks=list.map((e,j)=>{
    const id=i+'e'+j;
    return {...e,id,teacherCode:teacherCodes[e.code]||e.code,waived:choices[id]==='ok',cost:.5};
  });
  let minimal=text;
  for (const e of [...marks].reverse()) {
    if(e.waived) continue;
    let fix=e.fix;
    if(e.code==='C2')fix=minimal[e.pos].toUpperCase();
    if(e.pos===0 && /^\p{Lu}/u.test(text))fix=preserveCase(text,fix);
    minimal=minimal.slice(0,e.pos)+fix+minimal.slice(e.pos+e.orig.length);
  }
  const stable=cleanSentence(minimal);
  const boundaries=sentenceBoundaries(minimal);
  const extraSymbols=/[^a-zA-Z0-9\s.,!'’‘"“”()?:;\-–—]/.test(minimal.normalize('NFKC'));
  const known=matches(minimal,stable);
  const same=!extraSymbols&&known;
  const structuralPunctuation=!known&&(accepted.has(stable)||matchesExam(item,stable));
  const near=text&&!same&&!structuralPunctuation&&!boundaries&&!extraSymbols&&!marks.some(m=>m.waived)&&singleDifferences(stable,accepted.keys());
  const changes=near&&!near.length?alignedChanges(stable,accepted.keys()):[];
  const change=near&&meaningChange(near);
  const spelling=near&&!change&&spellingCandidate(near);
  const evidence=text&&!same?compareTranslation(stable,accepted.keys(),relatedWords):null;
  const vocab=new Set(words(minimal).flatMap(w=>[...relatedWords(w)]));
  const has=token=>[...forms(token)].some(form=>vocab.has(form));
  const found=[], checks=[];
  const omitted=new Set((plan.omissions||[]).filter(v=>cleanSentence(v.example)===stable).map(v=>v.unit));
  const qualifierHits=!item.year&&!same?(plan.qualifiers||[]).filter(v=>cleanSentence(v.without)===stable):[];
  function ask(id,desc,detail,coverage=0,focusTag,chunk,wholeUnit=false) {
    const key=i+'u'+id;
    const code=/^sense[0-3]?$/.test(id)?'M2':({polarity:'M3',han:'M4',tense:'T3',extra:'M5',spell:'S1'})[id]||'M1';
    const tag=focusTag||({polarity:'contrast',han:'strategy',tense:'perfect',extra:'form'})[id]||item.lesson.id;
    const majorEligible=wholeUnit&&plan.units[chunk]?.majorEligible===true;
    const selected=choices[key];
    const state=['ok','miss'].includes(selected)||(selected==='major'&&majorEligible)?selected:'';
    const check={id:key,code,teacherCode:teacherCodes[code]||code,tag,desc,detail,chunk,coverage,majorEligible,state,cost:choiceCost(state,majorEligible)};
    checks.push(check);
    return check;
  }
  function askDifference(change,id){
    const word=change?change.a:spelling.word;
    const suggestion=change?change.b:spelling.suggestion;
    const n=change?numbers.indexOf(word):-1;
    const grouped=/^\d{4,}$/.test(word)?Number(word).toLocaleString('en-US'):'';
    const re=new RegExp('\\b(?:'+word+(n>=0?'|'+n:grouped?'|'+grouped:'')+')\\b','gi');
    const hits=[...text.matchAll(re)];
    const shown=hits.length===1?hits[0][0]:word;
    const check=change
      ?ask(id,'核對'+change.label+'「'+shown+'」','原題「'+item.zh+'」的參考寫法用 '+suggestion+'。請確認「'+shown+'」表達的'+change.label+'是否符合原意。',1,change.label==='比較方向'?'compare':'strategy')
      :ask('spell','核對「'+shown+'」的拼字','這裡可能想寫 '+suggestion+'。請對照原文，若選字和拼法都正確就保留。',1,'spell');
    if(spelling)check.key='SP:spell:'+word+':'+suggestion;
    if(hits.length===1&&minimal.match(re)?.length===1){
      const pos=hits[0].index,orig=hits[0][0];
      const numericSuggestion=numbers.includes(suggestion)?numbers.indexOf(suggestion):Number(suggestion);
      const replacement=/^\d[\d,]*$/.test(orig)&&Number.isFinite(numericSuggestion)
        ?orig.includes(',')?numericSuggestion.toLocaleString('en-US'):String(numericSuggestion)
        :suggestion;
      const weekday=/^(?:mon|tues|wednes|thurs|fri|satur|sun)day$/.test(replacement);
      const fix=preserveCase(weekday?'A':minimal.match(re)[0],replacement);
      Object.assign(check,{pos,orig,fix,why:change?check.detail:'確認過的拼字修正為 '+fix+'。'});
      if(check.state==='miss')minimal=minimal.replace(re,fix);
    }
  }
  if(changes.length)changes.forEach((entry,n)=>askDifference(entry,'sense'+n));
  else if(change||spelling)askDifference(change,'sense');
  else if(text) {
    item.parts.forEach((part,k)=>{
      // Recognize locally authored phrases even in otherwise new answers.
      let example=part;
      for(const {from,to} of item.swaps||[]){
        if(part.includes(from)&&(' '+stable+' ').includes(' '+cleanSentence(to)+' ')){
          example=example.replace(from,()=>to);
        }
      }
      const important=words(example).filter(t=>!stop.has(t));
      const matching=important.filter(has);
      const label=plan.units[k].source;
      const coverage=matching.length/Math.max(1,important.length);
      const cues=!same&&item.year&&coverage>=.5?examCues(item,k,stable):[];
      if(cues.length)for(const c of cues)ask(c.slot?k+'x'+c.slot:k,c.desc,c.detail,coverage,c.tag,k);
      else if(!same&&omitted.has(k)){
        ask(k,label,part+'。其餘部分符合穩健版，請核對這段是否漏譯。',coverage,undefined,k,true).omitted=true;
      }
      else if(same||coverage>=.65)found.push(label);
      else {
        const gap=important.filter(t=>!has(t));
        const detail=part+'。'+(gap.length?'請核對「'+gap.join('、')+'」所表達的內容。':'請核對這一段的主詞或指涉對象。')+'同義改寫可以保留。';
        ask(k,label,detail,coverage,undefined,k,true).broad=true;
      }
    });
    if(!same){
      if(structuralPunctuation)ask('extra','句子斷點與標點','字詞符合接受譯法。請核對句中句號、分號或冒號的位置，確認主詞、動詞和子句仍然完整；合法分句可保留。',1,'form');
      for(const v of qualifierHits){
        // Exact removal from the reference: replace a broad chunk alert with
        // the more precise modifier alert, not a second deduction.
        const broad=checks.findIndex(c=>c.chunk===v.chunk&&c.id===i+'u'+v.chunk&&!c.state);
        if(broad>=0)checks.splice(broad,1);
        if(!checks.some(c=>c.chunk===v.chunk))ask('qual'+v.id,'核對「'+v.label+'」','原題「'+v.source+'」中的'+v.kind+'須保留，例如 '+v.phrase+'。若用其他方式傳達相同意思，可選意思相符。',1,v.tag,v.chunk);
      }
      const neg=t=>/\b(?:not|never|no|without|neither|nor|nothing|nobody)\b/.test(t);
      if(neg(base)===neg(adv)&&neg(stable)!==neg(base)) {
        ask('polarity','肯定與否定','請核對原句的語氣。若用反義詞表達相同意思，可以保留。');
      }
      if(/[\u3400-\u9fff]/.test(text))ask('han','英文作答','句中仍有中文，請確認是否漏譯。');
      if(!checks.length && item.year===115 && item.index===0 && !/\b(?:have|has)\b/.test(stable)){
        ask('tense','「已經增加」的時態','本題看的是到目前為止的改變，檢查 have increased 或相等的現在完成式。');
      }
      if(!checks.length && plan.id==='school0:2' && stable.endsWith('take one interests them')){
        const c=ask('sense','核對 one 後面的關係代名詞','books (that) they have read 裡有主詞 they，受詞 that 可以省略。one that interests them 裡的 that 是 interests 的主詞，要保留，也可用 which。',1,'relative');
        c.teacherCode='STR';
      }
      if(!checks.length && extraSymbols){
        ask('extra','額外符號','確認句子裡沒有誤植的符號或其他文字。');
      }
      const context=!checks.length&&contextCheck(evidence);
      if(context){
        const c=ask('sense',context.desc,context.detail,1,context.tag);
        c.teacherCode=context.code;
      }
      if(!checks.length){
        const versions=[['穩健版',base],['進階版',adv]];
        if(alt)versions.push(['替換譯法',alt]);
        const contrast=closeVariant(stable,versions);
        const c=ask('sense',contrast?.desc||'整句語意、時態與語序',
          evidence.attention||contrast?.detail||'請核對主詞、動作和時間。字詞相符無法保證整句正確。');
        if(evidence.attention)c.teacherCode='ORD';
      }
    }
  }
  const zero=!!text && !same && choices[i+'z']==='miss';
  const severe=!!text&&!same&&['severe','major'].includes(choices[i+'z']);
  const missing=zero?0:checks.filter(c=>!c.state).length;
  // Deduplicate only deductions actually applied. A zeroed sentence must
  // not consume the other sentence's allowance for the same error.
  let deduction=0;
  const formCategories=new Set();
  for(const e of [...marks,...checks]){
    if(e.key)e.repeat=seen.has(e.key);
    if(e.repeat||e.waived||zero)e.cost=0;
    if(!e.cost)continue;
    const category=['CAP','PUNC'].includes(e.teacherCode)?e.teacherCode:null;
    if(category&&formCategories.has(category)){e.cost=0;e.repeat=true;continue}
    if(deduction===4){e.cost=0;e.capped=true;continue}
    if(e.key)seen.add(e.key);
    if(category)formCategories.add(category);
    e.cost=Math.min(e.cost,4-deduction);
    deduction+=e.cost;
  }
  const score=zero ? 0 : (!text || missing) ? null : scoreFor(deduction,severe);
  const range=!text?null:zero?[0,0]:[scoreFor(deduction+checks.filter(c=>!c.state&&!c.repeat).reduce((n,c)=>n+(c.majorEligible?1:.5),0),severe),scoreFor(deduction,severe)];
  const used=marks.filter(m=>!m.waived);
  // Point to words the student actually wrote, even if another clause is pending.
  const hit=item.parts.map((s,k)=>[s,k]).filter(([s])=>words(s).length>=2&&text.includes(s))
    .sort((a,b)=>b[0].length-a[0].length)[0];
  const swap=same&&item.swaps?.find(s=>text.includes(s.to)&&!item.basic.includes(s.to));
  const strength=zero?'':same&&plan.id==='life0:1'&&/\bkeep my friend company\b/i.test(text)?'keep someone company 表示陪伴某人；on his morning runs 表示陪他晨跑，every day 保留每天的頻率。本句意思完整。':alt&&raw===alt&&text.includes(item.alternative.to)?'你用「'+item.alternative.to+'」表達「'+item.alternative.from+'」，這裡可以互換。'
    :swap?'你用「'+swap.to+'」表達「'+swap.from+'」，在這句裡意思相符。'
    :hit?'你寫的「'+hit[0]+'」對應「'+item.chunks[hit[1]].replace(/[，。]$/,'')+'」。'
    :same&&!marks.length?'這句保留了原意，句型也符合可接受的譯法。':'';
  const part={text,found,checks,zero,severe,plan,marks,minimal,score,range,missing,same,strength,deduction:zero?4:deduction, tags:[...used.map(e=>e.tag),item.lesson.id]};
  if(missing)part.evidence=evidence;
  return part;
}

// Do not diagnose missing punctuation or the word still being typed.
export function liveIssue(item,input){
  const s=input.trimStart().slice(0,700);
  if(!s)return null;
  const {matches}=referenceMatcher(item,planFor(item));
  return edits(s,matches(s.trimEnd()),item).find(e=>e.code!=='P2'&&e.pos+e.orig.length<s.length)||null;
}

export function grade(q,answers,choices={}) {
  const seen=new Set();
  const parts=q.items.map((item,i)=>analyze(item,answers[i]||'',i,choices,seen));
  // Apply estimates after committed charges, even if sentence two was
  // confirmed first. A pending spelling slip must not count twice.
  for(const p of parts){
    Object.assign(p,estimatePart(p,p.evidence,seen));
    if(p.missing){
      p.gaps=[...p.evidence.gaps,...p.evidence.differences];
      p.range[0]=Math.min(p.range[0],p.estimate);
    }
  }
  const active=parts.filter(p=>p.text);
  const full=active.length===2;
  const missing=active.reduce((n,p)=>n+p.missing,0);
  const score=missing||!active.length?null:active.reduce((n,p)=>n+p.score,0);
  const counts=new Map();
  for(const p of active){
    if(p.zero)counts.set('strategy',(counts.get('strategy')||0)+1);
    for(const m of [...p.marks,...p.checks])if(m.cost)counts.set(m.tag,(counts.get(m.tag)||0)+1);
  }
  const errors=[...counts].sort((a,b)=>b[1]-a[1]);
  const codeCounts={};for(const p of active)for(const e of [...p.marks,...p.checks])if(e.cost){const c=e.teacherCode||e.code;codeCounts[c]=(codeCounts[c]||0)+1;}
  const tags=[...new Set([...errors.map(([tag])=>tag),...active.flatMap(p=>p.checks.filter(c=>!c.state).map(c=>c.tag)),...active.map(p=>p.tags.at(-1))])];
  const range=active.length?[active.reduce((n,p)=>n+p.range[0],0),active.reduce((n,p)=>n+p.range[1],0)]:null;
  const estimate=active.length?active.reduce((n,p)=>n+p.estimate,0):null;
  return {parts,missing,score,estimate,range,full,tags,errors,codeCounts,max:active.length*4};
}

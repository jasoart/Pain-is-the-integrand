const variants = new Map();
for(const line of [
  'color colour','center centre','organize organise','apologize apologise','neighbor neighbour','neighborhood neighbourhood',
  'favorite favourite','behavior behaviour','traveling travelling','traveled travelled','traveler traveller','theater theatre',
  'recognize recognise','realize realise','harbor harbour','meter metre','kilometer kilometre','practice practise','program programme',
  'honor honour','labour labor','flavor flavour','gray grey','license licence','learned learnt','toward towards'
]) {
  const [a,b]=line.split(' '); variants.set(b,a); variants.set(b+'s',a+'s');
}
const contraction = new Map(Object.entries({
  "won't":'will not', "can't":'can not',cannot:'can not',"shan't":'shall not',
  "i'm":'i am',"let's":'let us',"it's":'it is',"that's":'that is'
}));
export function words(input) {
  return (input.toLowerCase().normalize('NFKC').replace(/[’‘]/g,"'").match(/[a-z0-9]+(?:'[a-z]+)*/g)||[])
    .flatMap(w=>(variants.get(w)||contraction.get(w)||w.replace(/n't$/,' not').replace(/'ve$/,' have').replace(/'re$/,' are').replace(/'ll$/,' will')).split(' '));
}
const alias = new Map();
for(const line of [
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
  if(w.length>3 && w.endsWith('s'))s.add(w.slice(0,-1));
  if(w.endsWith('ies'))s.add(w.slice(0,-3)+'y');
  if(w.endsWith('es'))s.add(w.slice(0,-2));
  if(w.endsWith('ing')){s.add(w.slice(0,-3));s.add(w.slice(0,-3)+'e')}
  if(w.endsWith('ed')){s.add(w.slice(0,-2));s.add(w.slice(0,-1))}
  return s;
}
const typo = {
  studens:'students',studnets:'students',shcool:'school',libary:'library',libarary:'library',bookself:'bookshelf',
  intersting:'interesting',intresting:'interesting',intrest:'interest',foward:'forward',alot:'a lot',everytime:'every time',
  goverment:'government',enviroment:'environment',enviornment:'environment',becuase:'because',freind:'friend',freinds:'friends',
  diffrent:'different',definately:'definitely',recieve:'receive',seperate:'separate',responsiblity:'responsibility',
  thier:'their',belive:'believe',beacuse:'because',pepole:'people',preasure:'pressure',committment:'commitment',langauge:'language',
  occured:'occurred',untill:'until',tommorow:'tomorrow',writting:'writing',useing:'using',knowed:'knew',teached:'taught',
  setted:'set',choosed:'chose',buyed:'bought',brang:'brought',runned:'ran',teh:'the',libray:'library',studnet:'student',wich:'which',intrests:'interests',happend:'happened',beautifull:'beautiful',becouse:'because',informations:'information',advices:'advice',equipments:'equipment',homeworks:'homework'
};
const preserveCase=(x,y)=>/^[A-Z]/.test(x)?y[0].toUpperCase()+y.slice(1):y;
const beVerbs={is:'be',are:'be',was:'be',were:'be',has:'have',had:'have',does:'do',goes:'go',went:'go',makes:'make',made:'make',takes:'take',took:'take',learns:'learn',uses:'use',helps:'help',keeps:'keep',leaves:'leave',gets:'get',giving:'give',gave:'give',says:'say',sees:'see',becomes:'become',brings:'bring',avoids:'avoid',knows:'know',finds:'find',tries:'try',spends:'spend',eats:'eat',wants:'want',needs:'need',thinks:'think',cares:'care'};
// Each edit carries original offsets. Rebuild from right to left, never by rewriting arbitrary prose.
function edits(s,exact) {
  const out=[];
  function add(pos,orig,fix,code,tag,why,token=orig.toLowerCase()) {
    if(out.some(e=>e.pos<pos+orig.length && pos<e.pos+e.orig.length))return;
    out.push({pos,orig,fix,code,tag,why,key:code+':'+token});
  }
  function scan(re,cb) {for(const match of s.matchAll(re))cb(match)}
  if(!exact) {
    scan(/\b(can|could|would|will|might|should|may|must|shall)(?:\s+not|n['’]t)?\s+to(?=\s+[a-z])/gi,m=>
      add(m.index,m[0],m[0].replace(/\s+to$/i,''),'V1','modal','情態助動詞後面直接接原形動詞。',m[1].toLowerCase()+' to'));
    scan(/\b(?:can|should|will|must|could|might|would|may|shall)(?:\s+not|n['’]t)?\s+([a-z]+)\b/gi,m=>{
      const v=m[1].toLowerCase();
      if(Object.prototype.hasOwnProperty.call(beVerbs,v)) add(m.index+m[0].length-v.length,m[1],beVerbs[v],'V2','modal','助動詞後的動詞要用原形。');
    });
    scan(/\b(a|an)\s+([a-z]+)\b/gi,m=>{
      const w=m[2];
      if(/^[A-Z]/.test(w)||/^(?:herb|historic|one|once|eu|ouija|honou?r|united|uni|use|u[ks]|ut|usu|heir|hour|honest)/i.test(w) &&
        !/^(?:one$|once$|euro|honou?r|university|unit$|uniform|unique|united|user|useful|use$|usual|heir|hour|honest)/i.test(w))return;
      if(/^u/.test(w)&&!/^university|^unit$|^uniform|^unique|^united|^user|^useful|^use$|^usual|^umbrella|^unusual/.test(w))return;
      const consonant=/^(?:one$|once$|euro|university|unit$|uniform|unique|united|user|useful|use$|usual)/i.test(w);
      const target=!consonant && /^(?:[aeiou]|honou?r|heir|hour|honest)/i.test(w)?'an':'a';
      if(target!==m[1].toLowerCase()) add(m.index,m[1],preserveCase(m[1],target),'N1','article','依下一個字的開頭發音選擇 a 或 an。',m[0].toLowerCase());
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
      if(subject==='it' && !/^it\b/i.test(s.slice(0,m.index+2)))return;
      const single=['he','she','it','everyone'].includes(subject);
      const fix=/^ha/.test(verb)?(single?'has':'have'):/^do/.test(verb)?(single?'does':'do'):single?'is':subject==='i'?'am':'are';
      if(fix!==verb && !/\b(if|wish|that|suggest|essential|important|let)\b/i.test(s.slice(0,m.index)))add(m.index+m[0].length-verb.length,m[2],fix,'V3','agreement','檢查主詞與現在式動詞的單複數。',m[0].toLowerCase());
    });
    scan(/\b(discuss(?:ed|ing|es)?|enter(?:ed|ing|s)?)\s+(about|into)\s+(?=the (?:issue|problem|topic|room|school|building|classroom)\b)/gi,m=>{
      if(/^disc/i.test(m[1])!==/^about$/i.test(m[2]))return;
      add(m.index,m[0].trim(),m[1],'P1','strategy','這裡的動詞能直接接受詞，不必再加介系詞。');
    });
    scan(/\b(enjoy(?:ed|s)?|avoid(?:ed|s)?|finish(?:ed|es)?|mind(?:ed|s)?)\s+to\s+(read|walk|play|eat|help|watch|work|learn|do|travel|listen|talk|visit|wait|buy|spend|go|study)\b/gi,m=>
      add(m.index,m[0],m[1]+' '+m[2]+'ing','V4','avoid','這個動詞後接另一個動作時要用動名詞。'));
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
    scan(/\b(last (?:week|month|year)|yesterday)\b/gi,()=>{
      const m=s.match(/\b(we|they|he|she|our school|i)\s+(?:has|have)\s+(set up|started|opened|visited|joined|met|built|left|moved|decided|finished)\b/i);
      if(m&&!/since|before|after|until|[;.].+\b/i.test(s.replace(/\.$/,'')))add(m.index,m[0],m[1]+' '+m[2],'T1','past','明確結束的過去時間通常搭配簡單過去式。');
    });
  }
  scan(/\bi\b/g,m=>add(m.index,'i','I','C1','form','人稱代名詞 I 要大寫。'));
  const first=s.search(/[a-zA-Z]/);
  if(first>=0 && /[a-z]/.test(s[first]))add(first,s[first],s[first].toUpperCase(),'C2','form','句首字母要大寫。',s.slice(first).split(/\W/)[0]);
  if(s && !/[.!?]["'”’)]*$/.test(s)) {
    const tail=/[。，！？,;:；]$/.test(s)?s.slice(-1):'';
    add(s.length-tail.length,tail,'.','P2','form','句尾需要英文標點。','end');
  }
  return out.sort((a,b)=>a.pos-b.pos);
}
function cleanSentence(s) {
  return words(s).join(' ')
    .replace(/\b(think|thought|know|knew|realize|realized|hope|hoped|say|said|notice|noticed|learn|learned|remember|understand|sure|guarantee|mean|means) that (?=(?:i|we|she|he|they|it|the|our|you)\b)/g,'$1 ')
    .replace(/\b(promised|taught|told|reminded) (him|her|me|us|them|my friend) that (?=(?:i|we|she|he|they|it|the|our|you|paying)\b)/g,'$1 $2 ')
    .replace(/\bset up a (?:book sharing|shared book|book exchange) shelf\b/g,'set up a book exchange shelf')
    .replace(/\bstick to (?:our|their) (?:own )?principles\b/g,m=>m.replace('own ',''))
    .replace(/\b(?:stand by|hold on to|adhere to) (our|their) principles\b/g,'stick to $1 principles')
    .replace(/\b(?:in fact|actually)\b/g,'actually').trim();
}
// A short local contrast gives context without assuming that a different translation is wrong.
function closeVariant(answer, references){
  const a=answer.split(' ');
  for (const [version,ref] of references){
    const b=ref.split(' ');
    let start=0,end=0;
    while(start<a.length && start<b.length && a[start]===b[start])start++;
    while(end<a.length-start&&end<b.length-start&&a[a.length-1-end]===b[b.length-1-end])end++;
    if(start+end<6 || Math.max(a.length,b.length)-start-end>3)continue;
    const span=t=>t.slice(start,t.length-end).join(' ')||'（省略）';
    return {desc:'核對「'+span(a)+'」',detail:version+'在這裡用「'+span(b)+'」。若意思和文法都正確，可以保留你的用法。'};
  }
}
function analyze(item,answer,i,choices,seen) {
  const text=answer.trim().slice(0,700);
  const base=cleanSentence(item.basic), adv=cleanSentence(item.advanced);
  const raw=cleanSentence(text);
  const match=raw===base || raw===adv;
  const list=edits(text,match);
  const marks=list.map((e,j)=>{
    const id=i+'e'+j, waived=choices[id]==='ok', repeat=seen.has(e.key);
    if(!waived)seen.add(e.key);
    return {...e,id,repeat,waived,cost:repeat||waived?0:.5};
  });
  let minimal=text;
  for (const e of [...marks].reverse()) {
    if(e.waived) continue;
    let fix=e.fix;
    if(e.pos===0 && /^\p{Lu}/u.test(text))fix=preserveCase(text,fix);
    minimal=minimal.slice(0,e.pos)+fix+minimal.slice(e.pos+e.orig.length);
  }
  const stable=cleanSentence(minimal);
  const same=(stable===base || stable===adv) && !/[\u3400-\u9fff]/.test(text);
  const vocab=new Set();
  for(const token of words(minimal)){
    for(const form of forms(token)){
      vocab.add(form);
      for(const other of alias.get(form)||[])vocab.add(other);
    }
  }
  const has=token=>[...forms(token)].some(form=>vocab.has(form));
  const found=[], checks=[];
  function ask(id,desc,detail) {
    const key=i+'u'+id;
    checks.push({id:key,desc,detail,state:choices[key]||'',cost:choices[key]==='miss'?.5:0});
  }
  if(text) {
    item.parts.forEach((part,k)=>{
      const important=words(part).filter(t=>!stop.has(t));
      const matching=important.filter(has);
      const label=item.chunks[k].replace(/[，。]$/,'');
      if(same || (important.length && matching.length>=Math.ceil(important.length*.65)))found.push(label);
      else ask(k,label,part);
    });
    if(!same){
      const neg=t=>/\b(?:not|never|no|without|neither|nor|nothing|nobody)\b/.test(t);
      if(neg(base)===neg(adv)&&neg(stable)!==neg(base)) {
        ask('polarity','肯定與否定','請核對原句的語氣。若用反義詞表達相同意思，可以保留。');
      }
      if(/[\u3400-\u9fff]/.test(text))ask('han','英文作答','句中仍有中文，請確認是否漏譯。');
      if(!checks.length){
        const contrast=closeVariant(stable,[['穩健版',base],['進階版',adv]]);
        ask('sense',contrast?.desc||'整句語意、時態與語序',contrast?.detail||'關鍵字相符，請核對主詞、動作和時間。字詞相符無法保證整句正確。');
      }
    }
  }
  const zero=!!text && !same && choices[i+'z']==='miss';
  const missing=zero?0:checks.filter(c=>!c.state).length;
  const deduction=[...marks,...checks].reduce((n,e)=>n+e.cost,0);
  const score=zero ? 0 : (!text || missing) ? null : Math.max(0,4-deduction);
  const used=marks.filter(m=>!m.waived);
  return {text,found,checks,zero,marks,minimal,score,missing,same, tags:[...used.map(e=>e.tag),item.lesson.id]};
}

export function grade(q,answers,choices={}) {
  const seen=new Set();
  const parts=q.items.map((item,i)=>analyze(item,answers[i]||'',i,choices,seen));
  const active=parts.filter(p=>p.text);
  const full=active.length===2;
  const missing=active.reduce((n,p)=>n+p.missing,0);
  const score=missing||!active.length?null:active.reduce((n,p)=>n+p.score,0);
  const tags=Array.from(new Set([...active.flatMap(p=>p.marks.filter(m=>!m.waived).map(m=>m.tag)),
    ...active.filter(p=>p.checks.some(c=>c.state!=='ok')).map(p=>p.tags[p.tags.length-1]),...active.map(p=>p.tags[p.tags.length-1])]));
  return {parts,missing,score,full,tags,max:active.length*4};
}

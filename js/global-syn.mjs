// Each row is a complete construction or a phrase governed by a lexical
// context. Number, tense and object selection are part of the slot.
// Do not add isolated modals, quantifiers or unrestricted "by"/"through".
export const GLOBAL_SYN=[];
function group(slotType,rows,left='\\b',right='\\b'){
  for(const alternatives of rows){
    const forms=alternatives.split('|');
    GLOBAL_SYN.push({slotType,forms,re:new RegExp(left+'(?:'+alternatives+')'+right,'g')});
  }
}
group('time',[
  'each morning|every morning','each day|every day','each week|every week',
  'each weekend|every weekend','each month|every month','each year|every year',
  'each night|every night','each evening|every evening','each afternoon|every afternoon',
  'in recent years|over the last few years|over the past few years',
  'again and again|time and again|time after time|over and over again|repeatedly',
  'one by one|one after another|one at a time'
]);
group('front',[
  'even though|although|though','in spite of|despite','for example|for instance',
  'sometimes|at times|occasionally','nowadays|currently|these days',
  'as a result|consequently|therefore','each time|every time|whenever',
  'in addition to|besides|apart from'
],'^','(?= )');
group('noun',[
  'train station|railway station','cell phones|mobile phones|cellphones',
  'my younger sister|my little sister',
  'my younger brother|my little brother','personal data|personal information',
  'the entire campus|the whole campus','the entire class|the whole class',
  'daily lives|everyday lives','public transportation|public transport',
  'a chance to|an opportunity to',
  'the chance to|the opportunity to','opportunities to|chances to',
  'local residents|local inhabitants','the library entrance|the entrance to the library',
  'high school english teachers|senior high school english teachers','science fiction films|science fiction movies',
  'advances in technology|technological advances',
  'around the world|across the globe|throughout the world|all over the world',
  'a large number of|a great number of','the main reason|the primary reason',
  'the main purpose|the primary purpose','a variety of|a range of',
  'an increasing number of|a growing number of'
]);
group('plural',[
  'more and more|an increasing number of'
],'\\b','(?= (?:students|people|children|teachers|schools|families|residents|high school teachers|high school english teachers)\\b)');
group('predicate',[
  'look for|search for','take part in|participate in','focus on|concentrate on',
  'make use of|use',
  'take care of|look after','wash the dishes|do the dishes',
  'return to|go back to','get to the station|reach the station',
  'take pictures|take photos|take photographs',
  'find it hard to|find it difficult to','find it hard for|find it difficult for',
  'take a walk|go for a walk','protect the environment|safeguard the environment'
],'(?<=\\b(?:to|could|can|should|would|may|might|must|will|we|they|i|you) )');
group('complement',[
  'decided to|made the decision to','often|frequently',
  'finds it hard to|finds it difficult to',
  'found it hard to|found it difficult to','it is hard to|it is difficult to',
  'it was hard to|it was difficult to','it is hard for|it is difficult for',
  'it was hard for|it was difficult for','with the help of|with the aid of',
  'taking pictures|taking photos|taking photographs','the people who|those who'
]);
group('duration',['over the past|over the last|in the past'],
  '\\b','(?= (?:[a-z]+|[0-9]+) (?:days|months|weeks|years)\\b)');
group('result',['cause|lead to|result in|bring about'],
  '(?<=\\b(?:can|may|could|might|will|would) )',
  '(?= (?:disasters|terrible|devastating|serious|severe|problems|damage|extremely|very|truly|great|a lot of)\\b)');
group('predicate',['turn off|switch off','turn on|switch on'],
  '(?<=\\b(?:to|can|will|should|must|we|they|you|i) )',
  '(?= (?:the |their |our |my |your )?(?:lights?|oven|air conditioner|phone|computer|microphones?)\\b)');
group('object',['advances in technology|technological progress'],'(?<=\\b(?:behind|drives|driving) )');
group('object',['put up|set up|installed'],
  '(?<=\\b(?:our school|we|school|was) )',
  '(?= a (?:book (?:exchange|swap|sharing) shelf|shared bookshelf|shelf for exchanging books)\\b)');
group('concurrent',['at the same time|simultaneously'],'(?<=\\b(?:talk|speak|talking|speaking) )');
group('degree',['greatly|significantly|dramatically'],
  '\\b','(?= (?:improve|reduce|increase|improved|reduced|increased)\\b)');

// Only these coordinated terms are commutative. Never sort arbitrary verbs,
// sequenced actions, asymmetric noun phrases or a clause's subject/object.
const pairs=['imagination and creativity','culture and traditions','culture and customs',
  'cultures and traditions','listening and speaking','clean and warm',
  'schoolwork and club activities','when and where','safe and convenient'];
const reverse=new Map(pairs.map(p=>[p.split(' and ').reverse().join(' and '),p]));
const pair=new RegExp('\\b(?:'+[...reverse.keys()].join('|')+')\\b','g');
const time='(?:last (?:month|week|year|night|summer)|yesterday|each (?:day|morning|week|weekend|year)|in recent years)';
const initial=new RegExp('^('+time+') (.+)$');
const other=/\b(?:and|or|as|if|but|because|before|after|since|while|that|when|where|who|which|whether|said|thought|told|asked|noticed|promised|reported|believed|expected|to (?!the (?:library|station|park|store)\b))\b/;

export function normalizeSyntax(key){
  let s=key
    .replace(/\b(books|things|objects|one|paper|button|route|articles|stories|shelf|devices) which (?=\w)/g,'$1 that ')
    .replace(/\b(books|stories|picture|paper|articles|button|route|one) that (?=(?:they have (?:read|finished)|they (?:find|are)|we have never challenged|you consider|i carry|students had written|readers can press|a navigation app identifies)\b)/g,'$1 ')
    .replace(/\b(ensure|suggested|decided|discovered|discover|assumed|expect|check|forget|keep in mind|proposed|promised my teammates) that (?=(?:i|he|she|we|you|they|it|a|my|every|each|everyone|all|the)\b)/g,'$1 ')
    .replace(/\bso that (?=(?:i|we|he|she|it|they|you) (?:can|could|may|might|will|would)\b)/g,'so ')
    .replace(/^in order to (?=(?:help|make|keep|improve|avoid|protect|encourage|save|reduce|prevent|solve|see|welcome|give|find|learn|show|understand|raise|cut|get|promote|celebrate|reach|meet|support|increase|attract|provide|remind|take|allow|stop|record|observe|compare|thank|buy|study|use)\b)/,'to ')
    .replace(/\b(to|we|they|i|you|can|may|should|must|will) make sure (?:that )?(?=(?:i|he|she|we|you|they|it|a|my|every|each|everyone|all|the)\b)/g,'$1 ensure ')
    .replace(/\b(help(?:s|ed)? (?:us|them|him|her|students|people|children|me)) to (?=[a-z])/g,'$1 ')
    .replace(/\b(has|have|had) (increased|changed|improved|reduced|risen|grown|decreased) (greatly|significantly|dramatically)\b/g,'$1 $3 $2')
    .replace(/\b(has|have|had) (increased|changed|improved|reduced|finished|started|seen|learned|left|done) already$/,'$1 already $2')
    .replace(/\b(we|i|they|you|he|she) (often|sometimes|usually|always|still|already) (can|could|should|will|would|have|has|had|are|is|was|were) (?=(?:been|[a-z]+ed|made|seen|gone|taken|done|read|had|begun|given|[a-z]+ing)\b)/g,'$1 $3 $2 ');
  for(const {re,forms} of GLOBAL_SYN)s=s.replace(re,forms[0]);
  if(!/\b(?:first|then|later|before|after|respectively|followed by)\b/.test(s))s=s.replace(pair,p=>reverse.get(p));
  const m=initial.exec(s);
  if(m&&!other.test(m[2]))s=m[2]+' '+m[1];
  return s;
}

// Finite token positions, not a Cartesian product. A prefix alternative
// may also be the first token of a longer valid path. Keep both live.
export function slotMatcher(template,words){
  // A possessive before a slot still has a following noun. Give the
  // shared tokenizer that one-token lookahead on internal chunks.
  const tokens=s=>s.split(/([.!?;:]+)/).flatMap((p,i)=>i%2?[p]:words(p));
  const chunkTokens=s=>/s['’]\s*$/.test(s)?tokens(s+' x').slice(0,-1):tokens(s);
  const body=s=>s.replace(/[.!?]["'”’)]*\s*$/,'');
  const groups=body(template).split(/(\[[^\]]+\])/).filter(Boolean).map(chunk=>
    (chunk.startsWith('[')?chunk.slice(1,-1).split('|'):[chunk]).map(chunkTokens));
  return source=>{
    const actual=tokens(body(source));
    let offsets=new Set([0]);
    for(const choices of groups){
      const next=new Set();
      for(const offset of offsets)for(const phrase of choices){
        if(phrase.every((token,j)=>actual[offset+j]===token))next.add(offset+phrase.length);
      }
      if(!next.size)return false;
      offsets=next;
    }
    return offsets.has(actual.length);
  };
}

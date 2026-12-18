// KB01-03: bounded, deterministic matching against an individual prompt.
// Never infer a grammar penalty from a word overlap or a missing keyword.
const authored={
 'school0:1':[
   'Last month, we set up a shelf for exchanging books at the entrance to our school library.',
   'Last month, our school put a bookshelf for sharing books at the entrance to the library.',
   'Our school installed a book swap shelf at the entrance to the library last month.',
   'A book-sharing shelf was installed at the entrance to our school library last month.',
   'Last month, our school set up a shared bookshelf at the entrance to the library.',
   'Last month, our school set up a shared bookshelf at the library entrance.',
   'Our school put up a book-sharing shelf at the entrance to the library last month.',
   'Last month, a book exchange shelf was set up at the entrance to our school library.',
   'Our school set up a book exchange shelf at the library entrance last month.',
   'Last month, our school put up a bookshelf for exchanging books at the entrance to the library.'
 ],
 'school0:2':[
   'Students can leave the books they have read and take one they are interested in.',
   'Students can leave books they have read and take one they are interested in.',
   'Students can leave books they have already read and take one that interests them.',
   'Students can leave books they have read and take one that they find interesting.',
   'Students can leave books they have read and take a book that interests them.',
   'Students can drop off books they have read and pick up one that interests them.',
   'Students can leave books they have already read and take a book that interests them.',
   'Students can drop off books they have read and pick up one they are interested in.'
 ],
 'tech0:1':[
   'Nowadays, many people use their smartphones to record their daily lives.',
   'Many people now use their cell phones to document their daily lives.',
   'Many people use their phones to record their daily lives today.'
 ],
 'local0:1':[
   'Every weekend, many local residents go jogging in Luodong Sports Park.',
   'Many residents jog in Luodong Sports Park every weekend.',
   'Many residents go jogging in Luodong Sports Park every weekend.'
 ],
 'local0:2':['To me, running along the lake is a good way to start the day.','For me, jogging by the lake is a great way to start my day.'],
 'tech0:2':['However, if we only focus on taking photos, we might miss the beautiful scenery right in front of us.'],
 'world0:1':['Our school has installed three more drinking fountains to reduce plastic waste.'],
 'world0:2':['Students can now refill their water bottles whenever they want and no longer need to buy bottled water.'],
 'life0:1':[
 'Last week, I promised to keep my friend company on his morning runs every day.',
 'Last week, I promised my friend that I would run with him every morning.',
 'Last week, I promised to go jogging with my friend every morning.',
 'I promised my friend last week that I would accompany him on his daily morning runs.',
 'Last week, I promised to join my friend for a run every morning.',
 'Last week, I promised my friend I would jog with him every morning.',
 'I promised last week to keep my friend company on his daily morning runs.',
 'Last week, I promised to run with my friend each morning.',
 'I made a promise last week to go running with my friend every morning.',
 ],
 'life0:2':[
 'Even though I really wanted to sleep a little longer today, I still arrived at the park on time.',
 'Though I wanted to get a little more sleep today, I made it to the park on time.',
 'Despite really wanting to sleep a little longer today, I still reached the park on time.',
 'I really wanted to sleep a little longer today, but I still got to the park on time.'
 ],
 'exam115:1':[
   'An increasing number of high school English teachers have now increased the proportion of English they use in class.',
   'More and more high school English teachers have increased the percentage of class time they spend speaking English.',
   'More and more high school English teachers have already increased the proportion of English they use in the classroom.',
   'Currently, an increasing number of senior high school English teachers have raised the percentage of English they use in class.',
   'Nowadays, a growing number of high school English teachers have increased the proportion of their classroom instruction conducted in English.'
 ],
 'exam115:2':[
   'They group their students by English proficiency and conduct a variety of listening and speaking activities.',
   'They divide their students into groups according to their English proficiency and have them do various listening and speaking activities.',
   'They group students according to their English proficiency and organize a wide range of listening and speaking activities.',
   'They split students into different groups according to their English ability and carry out a variety of listening and speaking activities.',
   'They organize students into different groups according to their level of English and hold diverse listening and speaking activities.'
 ],
 'exam114:1':[
   'Human imagination and creativity are the greatest driving force behind advances in technology.',
   'Human imagination and creativity are the most powerful forces driving technological advancement.',
   'The greatest driving force behind advances in technology is human imagination and creativity.',
   'No other force drives technological progress more than human imagination and creativity.'
 ],
 'exam114:2':[
   'One by one, the amazing things that once appeared in science fiction movies are now becoming a reality.',
   'Wonderful objects once featured in science fiction films are now turning into reality one after another.',
   'Amazing things that used to appear in science fiction films are now becoming real one by one.',
   'The magical objects once depicted in science fiction movies are now becoming real one at a time.'
 ],
 'exam113:1':[
   'Whenever election season rolls around, we always see politicians visiting famous temples all over the country.',
   'Every election season, politicians can always be seen visiting well-known temples in various places.',
   'Whenever elections come around, we always see politicians visiting famous temples across the country.',
   'Politicians are always seen to visit famous temples in different places during each election season.'
 ],
 'exam113:2':[
   'In addition to praying for good election results, they also hope to show their respect for local culture and traditions.',
   'Apart from praying for favorable election results, they also wish to show respect for local culture and traditions.',
   'Besides praying for good election results, they also hope to express their respect for local culture and customs.'
 ],
 'exam112:1':[
   'Time and again, history has shown that war can have devastating consequences.',
   'History has repeatedly demonstrated that wars can bring about utterly devastating disasters.',
   'History proves again and again that wars can result in extremely terrible disasters.',
   'History has shown repeatedly that war can cause truly dreadful disasters.'
 ],
 'exam112:2':[
   'Everyone should strive to avoid conflict and maintain world peace.',
   'All human beings ought to pursue the goals of avoiding conflicts and ensuring world peace.',
   'The prevention of conflicts and the maintenance of world peace should be goals pursued by all people.',
   'Avoiding conflicts and securing world peace should be goals for everyone to pursue.'
 ],
 'source0:1':['To keep a pet is not a brief experience in life but a lifelong commitment to an animal.','Owning a pet is not a temporary life experience but a lifetime commitment to an animal.'],
 'source0:2':['While we enjoy the pleasure our pets bring us, we should not neglect our duty to take good care of them.','As we enjoy the joy our pets bring us, we should remember our responsibility to care for them well.'],
 'source1:1':['Sometimes we do things against our wishes simply to please our friends.','At times, we do certain things against our will just to make our friends happy.'],
 'source1:2':['In fact, we should learn to uphold our principles when facing peer pressure.','Actually, when faced with peer pressure, we should learn to stick to our principles.']
};
// Each replacement preserves construction and meaning in this specific full sentence.
// Do not replace isolated words such as "can", "must", "only" or "all".
const equivalents=[
 // Only omit object relatives with a separate subject. "One that interests
 // them" and emphatic clefts must keep their subject or linking word.
 [/\b(books|[Ss]tories|picture|paper|articles|button|route) that (?=(?:they have (?:read|finished)|we have never challenged|you consider|I carry|students had written|readers can press|a navigation app identifies)\b)/g,'$1 '],
 [/\bbooks (they have (?:read|finished))\b/g,'books that $1'],
 [/\bbooks (they have (?:read|finished))\b/g,'books which $1'],
 [/\bso that (?=(?:I|we|you|they|he|she|everyone|our family recipes|customers|wildlife|shy students|generations to come) (?:can|could|will|would|may|might)\b)/g,'so '],
 [/\b(learned|noticed|realized|suggested|discovered|discover|assumed|find|expect|check|ensure|decided|guarantee|mean|make sure|forget|keep in mind|Admitting|proposed|insists|promised my teammates|told him) that (?=(?:I|he|she|we|you|they|it|a|my|every|each|everyone|all|the)\b)/g,'$1 '],
 [/^Although /,'Even though '],
 [/^Even though /,'Although '],
 [/\bevery morning\b/g,'each morning'],
 [/\beach morning\b/g,'every morning'],
 [/\bevery day\b/g,'each day'],
 [/\beach day\b/g,'every day'],
 [/\bgo running with\b/g,'go jogging with'],
 [/\bgot to the park on time\b/g,'arrived at the park on time'],
 [/\barrived at the park on time\b/g,'reached the park on time'],
 [/\b(to|will|would|can|could|should|must) make use of\b/g,'$1 use'],
 [/\b(to|will|would|can|could|should|must) take part in\b/g,'$1 participate in'],
 [/\b(to|will|would|can|could|should|must) participate in\b/g,'$1 take part in'],
 [/\b(to|will|would|can|could|should|must) put off\b/g,'$1 postpone'],
 [/\b(to|will|would|can|could|should|must) look for\b/g,'$1 search for'],
 [/\b(to|will|would|can|could|should|must) help (us|them|him|her|students|people) to\b/g,'$1 help $2'],

 [/^In order to /,'To '],
 [/\b in order to (?=[a-z])/g,' to '],
 [/^For example,/,'For instance,'],
 [/^For instance,/,'For example,'],
 [/^In fact,/,'Actually,'],
 [/^Actually,/,'In fact,'],
 [/\baccording to their English proficiency\b/g,'based on their English proficiency'],
 [/\ba variety of (?=[a-z])/g,'a range of '],
 [/\bcarry out (research|activities|experiments|a plan|the plan)\b/g,'conduct $1'],
 [/\bconduct (research|experiments|activities)\b/g,'carry out $1'],
 [/\bmake sure that\b/g,'ensure that'],
 [/\bso as to (?=[a-z])/g,'in order to '],
 [/\btime and again\b/g,'again and again'],
 [/\bmore and more (?=people|students|teachers|schools|families|visitors|countries|children|residents)\b/g,'an increasing number of '],
 [/\bin different parts of the world\b/g,'in various parts of the world'],
 [/\baround the world\b/g,'throughout the world'],
 [/\bone by one\b/g,'one after another'],
 [/\bnowadays\b/g,'currently'],
 [/\bNowadays\b/g,'Currently'],
 [/\bwell-known\b/g,'famous'],
 [/\bin the classroom\b/g,'in class']
];

// These alternatives are evaluated against a complete translation for this
// item. The Chinese cue disambiguates uses such as additive "besides".
const localEquivalents=[
 [/每次|每當|每逢|每一回/,/\b(?:every time|each time|whenever)(?= (?:[a-z]+ ){1,}[a-z])/i,['every time','each time','whenever']],
 [/一[^，。；]{1,22}(?:，)?(?:就|便|立刻|馬上)/,/\b(?:as soon as|the moment)(?= [a-z])/i,['as soon as','the moment']],
 [/雖然|儘管|即使|縱使/,/^(?:although|even though|though)(?= )/i,['although','even though','though']],
 [/雖然|儘管|即使|縱使/,/\b(?:despite|in spite of)(?= [a-z])/i,['despite','in spite of']],
 [/除了.+(?:還|也)/,/^(?:besides|in addition to)(?= [a-z])/i,['besides','in addition to']],
 [/因此|所以|結果|這樣一來/,/^(?:as a result|consequently|therefore)(?=, )/i,['as a result','consequently','therefore']],
 [/有時|偶爾/,/^(?:sometimes|occasionally|at times)(?=[, ])/i,['sometimes','occasionally','at times']],
 [/一再|反覆|一次又一次/,/\b(?:time and again|again and again|time after time)\b/i,['time and again','again and again','time after time']],
 [/逐一|一個接一個/,/\b(?:one by one|one after another|one at a time)\b/i,['one by one','one after another','one at a time']]
];

// Moving an initial time phrase is safe in a simple main clause. A second
// clause or an infinitive can change which event the time phrase describes.
const movableTime=[
 [/^上個月[，,]$/,/^Last month, /],
 [/^上(?:週|星期)[，,]$/,/^Last week, /],
 [/^昨晚[，,]$/,/^Last night, /],
 [/^昨天[，,]$/,/^Yesterday, /],
 [/^每到週末[，,]$/,/^(?:Every weekend|Each weekend), /],
 [/^每天早上[，,]$/,/^(?:Every morning|Each morning), /],
 [/^每天[，,]$/,/^(?:Every day|Each day), /]
];
const otherClause=/[,:;!?]|\b(?:and|or|but|as|if|because|before|after|while|since|that|where|when|which|who|to|said|thought|told|asked|promised|believed|expected|reported|mentioned|noticed|suggested)\b/i;

function localRewrites(item,reference){
 const candidates=[];
 for(const [cue,pattern,phrases] of localEquivalents){
   if(!cue.test(item.zh))continue;
   const match=pattern.exec(reference);
   if(!match)continue;
   for(const phrase of phrases){
     const word=/^[A-Z]/.test(match[0])?phrase[0].toUpperCase()+phrase.slice(1):phrase;
     candidates.push(reference.slice(0,match.index)+word+reference.slice(match.index+match[0].length));
   }
 }
 for(const [cue,front] of movableTime){
   if(!cue.test(item.chunks[0]))continue;
   const prefix=front.exec(reference);
   if(!prefix)continue;
   const clause=reference.slice(prefix[0].length);
   if(!/^[a-z]/i.test(clause)||!/\.$/.test(clause)||otherClause.test(clause))continue;
   const time=prefix[0].slice(0,-2).toLowerCase();
   candidates.push(clause[0].toUpperCase()+clause.slice(1,-1)+' '+time+'.');
 }
 return candidates;
}

export function acceptedFor(item,id){
 const base=[item.basic,item.advanced,item.alternative?.sentence].filter(Boolean);
 const extra=authored[id]||[];
 const out=new Set([...base,...extra]);
 // Generate one scoped swap at a time; no cross-prompt substitutions.
 for(const s of [...out])for(const [re,repl] of equivalents){
   const t=s.replace(re,repl);
   if(t!==s)out.add(t);
 }
 const first=[...out];for(const s of first){for(const [re,repl] of equivalents){if(out.size>=18)break;const v=s.replace(re,repl);if(v!==s)out.add(v)}if(out.size>=18)break}
 // Keep the older candidates and allow a pair of independently safe rewrites.
 const limit=out.size+12;
 let frontier=[...out];
 for(let round=0;round<2&&frontier.length;round++){
   const next=[];
   for(const reference of frontier)for(const candidate of localRewrites(item,reference)){
     if(out.has(candidate))continue;
     out.add(candidate);
     if(out.size>=limit)return [...out];
     next.push(candidate);
   }
   frontier=next;
 }
 return [...out];
}
// Additional context-bound mistakes. Each rule is generated only when its
// correct pattern occurs in this prompt's reference. A match is not a guess.
const expansions=[

 [/\b(?:a|an|the) (information|advice|equipment|furniture|homework|traffic|knowledge|progress|evidence|luggage|weather)\b/gi,m=>m[1]+'s','N','uncount','這裡是不可數名詞，不加複數字尾。'],
 [/\b(much) (?:information|advice|homework|equipment|traffic|knowledge|progress|evidence)\b/gi,()=> 'many','N','uncount','不可數名詞用 much，不用 many。'],
 [/\b(?:a piece of|some|useful|valuable|enough|more|the) (information|advice|equipment|homework|furniture|luggage)\b/gi,m=>m[1]+'s','N','uncount','這裡是不可數名詞，不加 s。'],
 [/\b(?:the|a|an) (most [a-z]+) (?=[a-z])/gi,m=>m[1]+'est','F','super','most 與最高級字尾不能疊用。'],
 [/\b(?:It|it) (is|was) (?:important|necessary|essential|difficult|easy|possible|impossible) for (?:us|them|me|him|her|you|students|people|children)\b/g,m=>m[1]==='is'?'are':'were','SV','agreement','虛主詞 it 配單數動詞。'],
 [/\b(?:is|was|are|were) (?:important|necessary|essential|difficult|easy|possible|impossible) (for) (?:us|them|me|him|her|you|students|people|children) to\b/gi,()=> 'of','P','purpose','描述做某事的難易或必要性用 for + 人 + to V。'],
 [/\b(?:is|was|are|were) (said|reported|believed|considered|expected) to\b/gi,m=>({said:'say',reported:'report',believed:'believe',considered:'consider',expected:'expect'})[m[1].toLowerCase()],'V','passive','此處被動結構須用過去分詞。'],
 [/\b(?:is|are|was|were) (required|allowed|encouraged|invited|asked|forced|expected) to\b/gi,m=>({required:'require',allowed:'allow',encouraged:'encourage',invited:'invite',asked:'ask',forced:'force',expected:'expect'})[m[1].toLowerCase()],'V','passive','被動語態 be 後接過去分詞。'],
 [/\b(?:is|are|was|were) (built|made|used|given|taken|written|chosen|seen|known|held|sold|taught|found) (?:by|in|for|to|as|at)\b/gi,m=>({built:'build',made:'make',used:'use',given:'give',taken:'take',written:'write',chosen:'choose',seen:'see',known:'know',held:'hold',sold:'sell',taught:'teach',found:'find'})[m[1].toLowerCase()],'V','passive','被動語態 be 後接過去分詞。'],
 [/\b(?:be|is|are|was|were) good (at) (?=[a-z]+)/gi,()=> 'in','P','strategy','擅長某項活動用 be good at。'],
 [/\b(?:be|is|are|was|were) satisfied (with) (?=[a-z]+)/gi,()=> 'of','P','strategy','對某事滿意使用 satisfied with。'],
 [/\b(?:suffer|suffers|suffered|benefit|benefits|benefited) (from) (?=[a-z]+)/gi,()=> 'of','P','strategy','此處固定搭配使用 from。'],
 [/\b(?:contribute|contributes|contributed|contributing) (to) (?=[a-z]+)/gi,()=> 'for','P','strategy','貢獻或促成某事用 contribute to。'],
 [/\b(?:pay|pays|paid|paying) attention (to) (?=[a-z]+)/gi,()=> 'on','P','strategy','注意某事用 pay attention to。'],
 [/\b(?:apologize|apologizes|apologized|apologizing) (to) (?:him|her|them|us|you|me)\b/gi,()=> 'for','P','strategy','向某人道歉用 apologize to 人。'],
 [/\b(?:look|looks|looked|looking) forward (to) (?=[a-z]+)/gi,()=> 'for','P','strategy','期待某事用 look forward to。'],
 [/\b(?:in addition to|besides) (learning|reading|working|studying|helping|doing|using|visiting|praying|taking|playing|sharing)\b/gi,m=>({learning:'learn',reading:'read',working:'work',studying:'study',helping:'help',doing:'do',using:'use',visiting:'visit',praying:'pray',taking:'take',playing:'play',sharing:'share'})[m[1].toLowerCase()],'F','besides','介系詞後接動作時用 V-ing。'],
 [/\b(?:had better|would rather) (go|do|study|stay|leave|work|help|read|write|take|choose|wait|try|make|use)\b/gi,m=>'to '+m[1],'F','best','had better / would rather 後接原形動詞。'],
 [/\b(?:worth) (reading|watching|visiting|learning|trying|doing|seeing|considering|exploring|solving|saving|sharing)\b/gi,m=>'to '+({reading:'read',watching:'watch',visiting:'visit',learning:'learn',trying:'try',doing:'do',seeing:'see',considering:'consider',exploring:'explore',solving:'solve',saving:'save',sharing:'share'})[m[1].toLowerCase()],'F','worth','worth 後接動名詞。'],
 [/\b(?:look forward to|be used to|is used to|are used to|was used to|were used to) (getting|going|taking|working|living|studying|speaking|reading|writing|doing)\b/gi,m=>({getting:'get',going:'go',taking:'take',working:'work',living:'live',studying:'study',speaking:'speak',reading:'read',writing:'write',doing:'do'})[m[1].toLowerCase()],'F','used','這裡的 to 是介系詞，後接 V-ing。'],
 [/\b(?:the reason) (?:is|was) (that) (?=[a-z]+)/gi,()=> 'because','STR','why','the reason is that 後接說明原因的子句。'],
 [/\b(?:the place|the city|the town|the village) (where) (?=[a-z]+)/gi,()=> 'which','STR','where','這個關係子句缺地點副詞，使用 where。'],
 [/\b(?:the more|the less|the better|the harder|the longer|the earlier) [^,.!?]+,\s*(the) (?=more|less|better|worse|harder|longer|earlier|higher|lower)/gi,()=> 'a','STR','more','雙重比較級兩邊都用 the。'],
 [/\b(?:not only) [^,.!?]+ (but also) (?=[a-z]+)/gi,()=> 'and also','STR','both','此處對等連接使用 not only ... but also。']
];
// Remove constructions whose grammaticality can legitimately depend on
// broader context: "and also", reason is because, adjective choice, etc.
// Generate inflection errors only at known verb positions in this translation.
// Restrict the lexicon so adverbs after can/should (e.g. "still") and nouns
// after do are not mistaken for verbs.
const verbs='allow ask avoid become borrow bring buy cause change choose come conduct decide divide do drop encourage enjoy ensure express find follow forget get give go guarantee have help hold improve increase join keep know learn leave let like listen live make mean meet miss need notice offer organize participate play practice prevent produce protect provide raise reach read reduce remember respect return run save see share show speak spend start stay study take teach tell think try understand use visit wait want watch work write'.split(' ');
const third=v=>({have:'has',go:'goes',do:'does'})[v]||v.replace(/([^aeiou])y$/,'$1ie').replace(/(ch|sh|ss)$/,'$1e')+'s';
const singular=new Map(verbs.map(v=>[third(v),v]));
export const baseVerb=word=>singular.get(word);
const afterAuxiliary=new RegExp('\\b(?:did not|does not|do not|(?:can|could|may|might|must|should|will|would)(?: not)?) ('+verbs.join('|')+')\\b','gi');
const precise=[
 // Indirect questions and inversion: only apply to a complete reference match.
 [/\bwhich farm (the fruit comes) from\b/g,()=> 'does the fruit come','ORD','question','find out 後接間接問句，主詞 the fruit 在動詞 comes 前，不加 does。'],
 [/\bwhere (they can) spend the night\b/g,()=> 'can they','ORD','question','tell 後面說明可以在哪裡過夜，用直述語序 they can。'],
 [/\bwhether (we had) measured\b/g,()=> 'had we','ORD','whether','whether 引導的名詞子句用直述語序，主詞 we 放在 had 前。'],
 [/^Only then (did we realize)\b/g,()=> 'we realized','ORD','only','Only then 放在句首要倒裝。用 did 表示過去，主要動詞用原形 realize。'],
 [/^It was not until [^,.]+ (that I realized)\b/g,()=> 'I realized','STR','until','It was not until ... that ... 用 that 引出當時才發生的事。'],
 [/\b(?:prevent|keep) (?:birds|him) from (hitting|scaring)\b/g,m=>m[1]==='hitting'?'hit':'scare','F','prevent','from 是介系詞，後面要用動名詞。'],
 [/\bremind her (to look) both ways\b/g,()=> 'look','F','remind','remind someone to do something 表示提醒某人做某事。'],
 [/\blet us (try) a small piece\b/g,()=> 'to try','F','let','let 是使役動詞，受詞 us 後面直接用原形 try。'],
 [/\bdepend(?:s)? (on) how many\b/g,()=> 'of','P','strategy','表示「取決於」用 depend on，再接 how many 引導的子句。'],
 [afterAuxiliary,m=>third(m[1].toLowerCase()),'F','modal','人稱或時態由助動詞表達，後面的主要動詞要用原形。'],
 [/\b(?:he|she|it|everyone|my (?:father|mother|friend)|our (?:biology )?teacher|this habit|each sign) ([a-z]+s)\b/gi,m=>singular.get(m[1].toLowerCase()),'SV','agreement','這裡的主詞是第三人稱單數，現在簡單式的動詞要用單數形式。'],
 [/\b(?:we|they|you|I) ([a-z]+)\b/gi,m=>verbs.includes(m[1].toLowerCase())?third(m[1].toLowerCase()):null,'SV','agreement','主詞是 I、you、we 或 they，一般動詞的現在簡單式不用第三人稱單數字尾。'],
 [/\b((?:classmates|residents|opponents|students|employees|customers|diners)') (?=[a-z])/gi,m=>m[1].slice(0,-1),'N','strategy','這裡表示所屬關係。以 s 結尾的複數名詞在 s 後加撇號。'],
 [/\b(?:two|three|four|five|ten|twenty|thirty|fifty) (?:more |fewer |exchange )?(minutes|years|weeks|hours|days|times|groups|languages|students|schools|countries|meters|pairs)\b/gi,m=>m[1]==='countries'?'country':m[1].slice(0,-1),'N','few','這裡的數量大於一，後面的可數名詞需要複數形式。'],
 [/\bone that (interests) them\b/g,()=> 'interest','SV','agreement','that 指單數 one，關係子句裡的動詞也用單數 interests。'],
 [/\bbooks (?:that |which )?they have (read) and take\b/g,()=> 'read them','STR','relative','read 的受詞已由先行詞 books 表達，句尾不再加 them。'],
 [/\b(?:have|has) (?:already )?(increased|installed|raised|changed|improved|developed|started|finished)\b/gi,m=>m[1].replace(/(?<=install|start|finish)ed$|d$/i,''),'T','perfect','完成式用 have 或 has 加過去分詞。這裡要保留動詞的過去分詞字尾。'],
 [/\b(?:listening and) (speaking) activities\b/g,()=> 'speak','F','parallel','兩項都是活動名稱，listening 與 speaking 的形式要一致。'],
 [/\b(English teachers) have (?:already )?increased\b/g,()=> 'English teacher','N','few','這裡指多位英文老師，修飾 teachers 的 English 維持原形。'],
 [/\b(?:decides?|decided|hopes?|hoped|plans?|planned|promises?|promised|agrees?|agreed|expects?|expected|learns?|learned|wants?|wanted|refuses?|refused) (to (?:go|do|use|keep|visit|learn|study|help|read|write|speak|work|make|take|join|share|protect|improve|reduce|choose|leave|save|find|start|finish|be|have))\b/gi,m=>m[1].slice(3),'F','purpose','此動詞後接另一個動作時用 to + 原形動詞。'],
 [/\b(?:different) (from) (?=[a-z]+)/gi,()=> 'of','P','strategy','表示與某事物不同可用 different from。'],
 [/\b(?:concentrate|concentrates|concentrated|concentrating) (on) (?=[a-z]+)/gi,()=> 'in','P','strategy','專注於某事用 concentrate on。'],
 [/\b(?:in response) (to) (?=[a-z]+)/gi,()=> 'for','P','strategy','回應某事使用 in response to。'],
 [/\b(?:in charge) (of) (?=[a-z]+)/gi,()=> 'for','P','strategy','負責某事使用 in charge of。'],
 [/\b(?:in terms) (of) (?=[a-z]+)/gi,()=> 'for','P','strategy','就某方面而言使用 in terms of。'],
 [/\b(?:at the age) (of) (?=\d|[a-z])/gi,()=> 'in','P','strategy','在某個年齡用 at the age of。'],
 [/\b(?:thank|thanks|thanked|thanking|blame|blames|blamed|blaming) (?:us|them|me|him|her|you|students|people) (for) (?=[a-z]+ing\b)/gi,()=> 'to','P','strategy','thank/blame 人 for 事情。'],
 [/\b(?:provide|provides|provided|providing) (?:us|them|me|him|her|you|students|people|children|visitors) (with) (?=[a-z]+)/gi,()=> 'of','P','strategy','provide 人 with 物。'],
 [/\b(?:arrive|arrives|arrived|arriving) (at) (?:the|a|our|their|my) (?:park|station|airport|school|office|hotel|library)\b/gi,()=> 'to','P','strategy','抵達具體地點用 arrive at。'],
 [/\b(?:arrive|arrives|arrived|arriving) (in) (?:Taipei|Taiwan|Japan|London|Paris|China|Canada|Yilan)\b/g,()=> 'to','P','strategy','抵達城市或國家用 arrive in。'],
 [/\b(?:very|really|quite) (interested) in\b/gi,()=> 'interesting','F','strategy','描述人的感受用 interested；interesting 表示引起興趣。'],
 [/\b(much|far|even) (?=(?:better|worse|cheaper|easier|harder|larger|smaller|more|less) than\b)/gi,()=> 'very','F','compare','比較級可用 much/far/even 加強；不用 very 修飾比較級。'],
 [/\b(?:should|must|can|could|may|might|will|would) (be) (?:replaced|introduced|enforced|protected|used|made|built|given|seen|known|changed|improved|required|allowed)\b/gi,()=> 'is','V','passive','情態助動詞後用原形 be，再接過去分詞。'],
 [/\b(?:is|are|was|were) (becoming|changing|increasing|growing|developing|getting|improving|learning|working|studying)\b/gi,m=>({becoming:'become',changing:'change',increasing:'increase',growing:'grow',developing:'develop',getting:'get',improving:'improve',learning:'learn',working:'work',studying:'study'})[m[1].toLowerCase()],'T','progressive','進行式使用 be + V-ing。'],
 [/\b(?:many|several|different|various|a few) (opportunities|communities|families|cities|responsibilities|experiences|methods|resources|opinions|traditions|customs|solutions)\b/gi,m=>({opportunities:'opportunity',communities:'community',families:'family',cities:'city',responsibilities:'responsibility'})[m[1].toLowerCase()]||m[1].slice(0,-1),'N','few','此處數量詞後需複數可數名詞。']
];
const safeExpansions=expansions.filter((_,i)=>![0,3,19,20,21,23].includes(i)).concat([
 [/\b(a) (?=book|student|teacher|school|group|friend|problem|decision|good|great|new|small|large|long|short|big|different|beautiful|useful|university|unique|young|wonderful|safe|simple|difficult|clear|strong|public|local|special|common|personal|healthy|real|single|whole|world|day|year|week|month|place|plan|chance|choice|way|reason|goal|lesson|language|picture|photo)\b/gi,()=> 'an','A','article','冠詞依後方單字的發音選擇，此處使用 a。'],
 [/\b(an) (?=apple|idea|animal|activity|event|example|experience|opportunity|important|interesting|excellent|easy|old|ordinary|unusual|umbrella|honest|hour|English|effort|environment|answer|article|adult|exercise|accident|advantage|effect|issue|organization)\b/gi,()=> 'a','A','article','冠詞依後方單字的發音選擇，此處使用 an。'],
 [/\b(?:have|has|had) (been) (?:working|learning|studying|waiting|living|using|trying|doing|taking|helping|making)\b/gi,()=> 'be','T','perfect','完成進行式使用 have/has/had been + V-ing。'],
 [/\b(?:be|is|are|was|were) (able) to\b/gi,()=> 'ability','F','able','be able to 後接原形動詞，able 是形容詞。'],
 [/\b(?:be|is|are|was|were) (willing) to\b/gi,()=> 'will','F','willing','be willing to 表示意願，使用 willing。'],
 [/\b(?:the) (first|second|third) (?=time|day|week|year|step|place|thing|person|student)\b/gi,m=>({first:'one',second:'two',third:'three'})[m[1].toLowerCase()],'F','strategy','此處需要序數，而不是基數。'],
]);
export function additionalErrors(accepted){
 const out=[];
 for(const reference of accepted)for(const [re,make,code,tag,why] of [...safeExpansions,...precise]){
  for(const m of reference.matchAll(new RegExp(re.source,re.flags+'d'))){
   const pos=m.indices[1][0],fix=m[1];let original=make(m);
   if(!original||original===fix)continue;
   if(/^[A-Z]/.test(fix))original=original[0].toUpperCase()+original.slice(1);
   const wrong=reference.slice(0,pos)+original+reference.slice(pos+fix.length);
   if(!accepted.includes(wrong))out.push({wrong,pos,original,fix,code,tag,why});
  }
 }
 return out;
}
// A reference lattice: match unchanged text exactly, or a known wrong span.
// This handles 2-4 independent errors without expanding all combinations.
export function compileLattice(accepted,scoped){
 const by=new Map(accepted.map(s=>[s,[]]));
 for(const rule of scoped){
   if(!rule.original||!rule.fix)continue;
   const reference=rule.wrong.slice(0,rule.pos)+rule.fix+rule.wrong.slice(rule.pos+rule.original.length);
   if(by.has(reference))by.get(reference).push(rule);
 }
 return [...by].map(([reference,rules])=>({reference,rules}));
}
export function matchLattice(text,lattice,max=4){
 if(!text||text.length>700)return null;
 const candidates=[];
 // Strip only the terminal period to allow the existing punctuation checker.
 const input=text.endsWith('.')?text.slice(0,-1):text;
 for(const {reference,rules} of lattice){
   const ref=reference.endsWith('.')?reference.slice(0,-1):reference;
   if(input===ref)continue;
   const at=new Map();
   for(const r of rules){
     if(r.pos+r.fix.length>ref.length)continue;
     if(!at.has(r.pos))at.set(r.pos,[]);
     at.get(r.pos).push(r);
   }
   const stack=[{p:0,q:0,edits:[]}],seen=new Set();
   let visited=0;
   while(stack.length&&visited++<2500){
     const {p,q,edits}=stack.pop();
     const key=p+':'+q+':'+edits.map(e=>e.pos+':'+e.orig+':'+e.fix).join('|');
     if(seen.has(key))continue;seen.add(key);
     if(p===ref.length&&q===input.length){if(edits.length)candidates.push(edits);continue}
     if(p>=ref.length||q>=input.length)continue;
     if(edits.length<max)for(const r of at.get(p)||[]){
       if(input.startsWith(r.original,q))stack.push({p:p+r.fix.length,q:q+r.original.length,edits:[...edits,{pos:q,orig:r.original,fix:r.fix,code:r.code,tag:r.tag,why:r.why}]});
     }
     if(ref[p]===input[q])stack.push({p:p+1,q:q+1,edits});
   }
 }
 if(!candidates.length)return null;
 candidates.sort((a,b)=>a.length-b.length);
 const best=candidates[0];
 const corrected=es=>[...es].sort((a,b)=>b.pos-a.pos).reduce((s,e)=>s.slice(0,e.pos)+e.fix+s.slice(e.pos+e.orig.length),input);
 const target=corrected(best);
 const equallyGood=candidates.filter(es=>es.length===best.length);
 // Different corrected sentences are ambiguous. When spans differ but the
 // correction is identical, prefer smaller, more specific spans.
 if(equallyGood.some(es=>corrected(es)!==target))return null;
 return equallyGood.sort((a,b)=>a.reduce((n,e)=>n+e.orig.length+e.fix.length,0)-b.reduce((n,e)=>n+e.orig.length+e.fix.length,0))[0];
}
const qualifierSpecs=[
 ['每次／每逢',/每次|每逢|每當|每一回/,/\b(?:every time|whenever|each time)\b/i,'頻率','sequence'],
 ['每天',/每天|每日/,/\b(?:every day|each day|daily)\b/i,'頻率','present'],
 ['一再',/一再|反覆|一次又一次/,/\b(?:repeatedly|time and again|again and again|over and over)\b/i,'頻率','sequence'],
 ['逐一',/逐一|一個接一個/,/\b(?:one by one|one after another|one at a time)\b/i,'順序','sequence'],
 ['已經',/已經|早已/,/\balready\b/i,'時間','perfect'],
 ['仍然',/仍然|依然|還是/,/\bstill\b/i,'時間','noLonger'],
 ['甚至',/甚至/,/\beven\b/i,'程度','degree'],
 ['只有／僅',/只有|僅僅|只要|只需|只為|只是/,/\b(?:only|merely|simply|just)\b/i,'範圍','degree'],
 ['至少',/至少/,/\bat least\b/i,'範圍','degree'],
 ['至多',/至多|最多/,/\bat most\b/i,'範圍','degree'],
 ['幾乎',/幾乎/,/\b(?:almost|nearly)\b/i,'程度','degree'],
 ['總是',/總是|總會|永遠/,/\balways\b/i,'頻率','present'],
 ['經常',/常常|時常|經常|往往/,/\b(?:often|frequently)\b/i,'頻率','present'],
 ['有時',/有時|偶爾/,/\b(?:sometimes|occasionally|at times)\b/i,'頻率','present'],
 ['非常／極為',/非常|極為|十分|相當/,/\b(?:very|extremely|quite|truly|especially|particularly)\b/i,'程度','degree'],
 ['兩者皆',/兩者|兩個都|兩者都|兩種都/,/\bboth\b/i,'範圍','parallel'],
 ['所有',/所有|每個人|每一個/,/\b(?:all|everyone|everybody|every)\b/i,'範圍','few'],
 ['首先',/首先|先要|先應|應先/,/\bfirst\b/i,'順序','sequence'],
 ['再次',/再次|再度|重新/,/\bagain\b/i,'頻率','sequence'],
 ['更多',/更多|更少/,/\b(?:more|less|fewer)\b/i,'數量','compare']
];
export function qualifierPlans(item){
 const out=[];
 item.chunks.forEach((zh,chunk)=>{
   const ref=item.parts[chunk];
   for(const [label,zhRe,enRe,kind,tag] of qualifierSpecs){
     if(!zhRe.test(zh))continue;
     const m=ref.match(enRe);
     if(!m)continue;
     const pos=item.basic.indexOf(ref);
     if(pos<0)continue;
     const start=pos+m.index;
     const without=(item.basic.slice(0,start)+item.basic.slice(start+m[0].length)).replace(/\s{2,}/g,' ').replace(/\s+([,.!?])/g,'$1').trim();
     if(without===item.basic)continue;
     out.push({id:out.length,chunk,label,kind,tag,source:zh,phrase:m[0],without});
   }
 });
 return out;
}

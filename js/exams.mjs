// URLs point to CEEC. All variant matchers are local.
const sources={
  "112": [
    "https://www.ceec.edu.tw/files/file_pool/1/0n045359274947649605/02-112學測英文試卷.pdf",
    "https://www.ceec.edu.tw/files/file_pool/1/0n049421311322447606/03-112學測英文非選擇題參考答案與評分原則.pdf"
  ],
  "113": [
    "https://www.ceec.edu.tw/files/file_pool/1/0o051427482769341323/02-113學測英文科定稿.pdf",
    "https://www.ceec.edu.tw/files/file_pool/1/0o051427944026947323/03-113學測英文考科非選擇題參考答案與評分原則.pdf"
  ],
  "114": [
    "https://www.ceec.edu.tw/files/file_pool/1/0p056425554473267580/02-114學測英文試題.pdf",
    "https://www.ceec.edu.tw/files/file_pool/1/0p055378620142741052/03-114學測英文考科非選擇題參考答案與評分原則.pdf"
  ],
  "115": [
    "https://www.ceec.edu.tw/files/file_pool/1/0q054532302653501476/02-115學測英文試卷.pdf",
    "https://www.ceec.edu.tw/files/file_pool/1/0q054335046832331817/115學測英文考科非選擇題參考答案與評分原則.pdf"
  ]
};
export function examInfo(year){
  const [paper,rubric]=sources[year];
  return {year,paper,rubric};
}

// Full-sentence patterns only. Do not replace words across unrelated prompts.
const sentence=(...parts)=>new RegExp('^'+parts.join(' ')+'$');
const film='(?:science fiction|sci fi) (?:films|movies)';
const objects='(?:the )?(?:amazing|fantastic|magical|wonderful) (?:objects|things|items)';
const shown='(?:shown|seen|featured|depicted)';
const fromFilm=`(?:(?:that|which) were )?(?:once ${shown} in ${film}|${shown} in ${film} in the past)`;
const growingReal='are now (?:becoming (?:a reality|reality|real)|turning into reality)';
const inOrder='(?:one by one|one after (?:another|the other)|one at a time)';
const accepted={
  115:[
    [sentence('(?:(?:now|nowadays|today|currently|these days) )?(?:more and more|an increasing number of|a growing number of)',
      '(?:senior )?high school english teachers have (?:(?:already|now) )?(?:increased|raised)',
      'the (?:percentage|proportion|share) of (?:english use|using english|english used|english (?:that )?they (?:use|speak)|time spent using english|time (?:that )?they (?:spend using|use) english)',
      'in (?:class|the classroom|(?:their )?classes)')],
    [sentence('they (?:(?:divide|split) (?:their |the )?students into (?:different )?groups|group (?:their |the )?students)',
      "(?:based on|according to|by) (?:(?:their|the students') )?(?:english (?:ability|proficiency|level)|level of english(?: proficiency)?|proficiency in english)",
      'and (?:conduct|carry out|organize|hold) (?:various|diverse|a (?:wide )?(?:variety|range) of)',
      '(?:(?:listening and speaking|speaking and listening) activities|activities for (?:listening and speaking|speaking and listening))')]
  ],
  114:[
    [sentence("(?:human|mankind's|humanity's) imagination and creativity are",
      'the (?:greatest|biggest|strongest|most powerful) driving (?:forces?|power) (?:behind|for|of)',
      '(?:technological (?:progress|advances|advancement|advance)|advances? in technology)'),
    sentence('the (?:greatest|biggest|strongest|most powerful) driving force behind',
      '(?:technological (?:progress|advances|advancement)|advances? in technology)',
      "is (?:human|mankind's|humanity's) imagination and creativity")],
    [sentence(objects, `(?:that|which) (?:appeared in ${film} in the past|(?:once appeared|used to appear) in ${film})`,growingReal,inOrder),
    sentence(objects,fromFilm,growingReal,inOrder),
    sentence(inOrder,objects,fromFilm,growingReal)]
  ],
  113:[
    [sentence('(?:every election season|during (?:the |every )?election season|whenever election season (?:comes(?: around)?|arrives)|at election time)',
      '(?:we (?:can )?(?:always|invariably) see politicians visit(?:ing)?|politicians (?:are always|can always be) seen visiting)',
      '(?:famous|well known|renowned) temples',
      '(?:in (?:various|different) (?:places|areas|parts of the country)|(?:across|throughout|all over) the country)')],
    [sentence('(?:besides|apart from|aside from|in addition to) praying for',
      '(?:(?:good|favorable) election results|a (?:good|favorable) election outcome|(?:good|favorable) results in the election)',
      'they (?:also )?(?:hope|wish) to (?:show|demonstrate|express) (?:their )?respect for local culture and (?:customs|traditions)')]
  ],
  112:[
    [sentence('(?:history (?:has (?:shown|proven|proved|demonstrated) (?:time and again|time and time again|repeatedly)|has repeatedly (?:shown|proved|proven|demonstrated)|repeatedly (?:shows|proves|demonstrates)|(?:shows|proves|demonstrates) (?:time and again|repeatedly))|(?:time and again|time and time again|repeatedly) history has (?:shown|proven|proved|demonstrated))',
      '(?:that )?(?:wars? (?:can |will )(?:cause|lead to|bring about)|wars (?:cause|lead to|bring about)|war (?:causes|leads to|brings about))',
      '(?:(?:extremely|very|truly|exceptionally) (?:terrible|horrible|horrific) disasters|(?:horrific|devastating|catastrophic) disasters)')],
    [/^(?:avoiding|preventing) conflicts? and (?:ensuring|safeguarding|preserving) (?:world|global) peace (?:should|ought to) be (?:the goal|(?:the )?goals) (?:(?:that |which )?all (?:people|human beings|humans) (?:should )?(?:pursue|strive for)|for everyone to pursue)$/,
    /^(?:everyone|all (?:people|human beings|humans)) (?:should|ought to) strive to (?:avoid|prevent) conflicts? and (?:ensure|safeguard|preserve) (?:world|global) peace$/]
  ]
};
export function matchesExam(item,text){
  return accepted[item.year]?.[item.index]?.some(pattern=>pattern.test(text))??false;
}

// A word match in most of a phrase can hide the missing qualifier.
// Point back to the source chunk and let the learner confirm alternatives.
const cues={
  '115.0':[
    [0,/\b(more and more|growing number|increasing number|rising number|increasingly|ever more)\b/,'越來越多','比較的是老師的人數。可用 more and more 或 a growing number of。','number'],
    [2,/\b(percentage|proportion|share|fraction|percent)\b/,'百分比','檢查是否說明英文使用的比例，例如 the percentage of English use。','strategy'],
    [2,/\b(class|classes|classroom|classrooms|lessons?|teaching)\b/,'課堂上','核對使用英文的場合，可寫 in class 或 in the classroom。','strategy']
  ],
  '115.1':[
    [1,/\b(ability|abilities|proficiency|levels?|skills?|command|fluen\w+|competence)\b/,'依英語能力','分組之外還要交代依據，例如 based on their English proficiency。','divide'],
    [1,/\b(groups?|grouped|grouping|divide\w*|split\w*|teams?|categor\w*)\b/,'分組','請確認有說明如何分組，例如 divide students into groups。','divide'],
    [2,/\b(listen\w*|aural)\b.*\b(speak\w*|oral)\b|\b(speak\w*|oral)\b.*\b(listen\w*|aural)\b/,'聽、說','兩種活動都要有對應的意思，例如 listening and speaking activities。','parallel'],
    [2,/\b(various|variety|diverse|different(?! groups?)|range|kinds|types|varied)\b/,'多樣','檢查是否表達活動的多樣性，例如 a variety of。','few']
  ],
  '114.0':[
    [0,/\b(creativ\w*|inventive\w*|ingenuity|innovation)\b/,'創意','想像力和創意都要保留。可用 imagination and creativity。','parallel'],
    [0,/\b(imagin\w*|fantasy)\b/,'想像','除創意之外，還要有想像的意思，例如 imagination。','parallel'],
    [1,/\b(greatest|strongest|biggest|largest|most|nothing|no other|leading|primary|foremost|chief|main)\b/,'最大','原句比較所有驅動力，可用 the greatest 或同等的最高程度。','super']
  ],
  '114.1':[
    [0,/\b(science fiction|sci fi|scifi|sf)\b/,'科幻','檢查電影的類型，science fiction 和 sci-fi 都能用。','strategy'],
    [1,/\b(one (by|after) (one|another|the other)|one at a time|in succession|successively)\b/,'逐一','檢查有沒有帶出一件接一件的意思，例如 one by one。','sequence']
  ],
  '113.0':[
    [0,/\b(each|every|whenever|always|invariably)\b/,'每逢、總會','確認句子有反覆發生的意思，可用 every election season。','present'],
    [2,/\b(different|various|many|around|across|throughout|everywhere|nationwide|countrywide|all over)\b/,'各地','除了「著名」，還要帶出地點分散的意思，例如 in different places。','strategy'],
    [2,/\b(famous|well known|renowned|noted|prominent|popular|celebrated)\b/,'著名','檢查是否說明廟宇很有名，可用 famous 或 well-known。','strategy']
  ],
  '113.1':[
    [2,/\b(customs?|traditions?|practices?)\b/,'習俗','檢查是否同時表達了文化與習俗，例如 local culture and customs。','parallel'],
    [2,/\b(cultur\w*|heritage)\b/,'文化','檢查是否有表達在地文化，可用 local culture。','parallel'],
    [0,/\b(good|great|favorable|positive|successful|success|victory|win\w*|desirable|desired)\b/,'好的選舉結果','原句有對結果的期待，例如 favorable election results。','strategy']
  ],
  '112.0':[
    [0,/\b(again|repeatedly|repeated|often|countless|over and over|many times|time after time|repeated occasions)\b/,'一再','完成式本身沒有反覆發生的意思。可用 repeatedly 或 time and again。','sequence'],
    [2,/\b(extremely|very|truly|terribly|incredibly|utterly|exceptionally|immensely|unimaginably|particularly|horrific|devastating|catastrophic)\b/,'極為','terrible 可表達「可怕」，還要核對「極為」的程度，例如 extremely terrible。若已用強烈措辭達意，也可保留。','degree']
  ],
  '112.1':[
    [1,/\b(should|ought|must|need|duty|supposed|responsibility)\b/,'應該','這句帶有勸勉語氣，請確認有用 should 或相等的說法。','modal'],
    [0,/\b(world|worldwide|global|international|earth|globe)\b/,'世界和平','確認和平的範圍，例如 world peace 或 global peace。','strategy'],
    [2,/\b(all|everyone|everybody|every|humanity|mankind|humankind)\b/,'所有人類','請核對目標適用的對象，例如 all people 或 all of humanity。','strategy']
  ]
};
export function examCues(item,k,text){
  const aims=cues[item.year+'.'+item.index]||[];
  return aims.filter(([index])=>index===k).flatMap(([,pattern,meaning,detail,tag],n)=>
    pattern.test(text)?[]:[{slot:n,desc:'核對「'+meaning+'」',detail,tag}]);
}

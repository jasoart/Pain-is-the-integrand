// URLs point to CEEC. All teaching notes and variant matchers are local.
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
const notes={
  115:[
    '「已經增加」強調到現在的改變。主詞 teachers 是複數，用 have increased。百分比可寫 the percentage of English use。',
    '分組用 divide A into B，依據用 based on 或 according to。聽、說兩種活動都要譯出，後半可用並列動詞或分詞構句。'
  ],
  114:[
    '「最大」要有最高程度。可用 the greatest driving force，或用 Nothing ... more than ... 改寫。注意 progress 通常不可數。',
    '用 appeared 交代過去，用 are now becoming 呈現正在發生的改變。one by one 才有「逐一」的意思。'
  ],
  113:[
    '「每逢」可用 every election season。see 後接人和原形動詞或 V-ing，改被動可寫 be seen visiting。',
    'besides 和 in addition to 表示另有目的，後接 praying。注意 pray for 與 show respect for 的搭配。'
  ],
  112:[
    '「一再」可用 repeatedly 或 time and again。cause 可直接接 disasters，lead 後要保留 to。',
    '把 avoiding 和 ensuring 並列作主詞。也可用人作主詞，但仍要譯出 should、所有人和追求的目標。'
  ]
};
export function examInfo(year){
  const [paper,rubric]=sources[year];
  return {year,paper,rubric,notes:notes[year]};
}

// Full-sentence patterns only. Do not replace words across unrelated prompts.
const accepted={
  115:[
    /^(?:now|nowadays|today|currently) (?:more and more|an increasing number of|a growing number of) (?:senior )?high school english teachers have (?:already )?(?:increased|raised) the (?:percentage|proportion) of (?:english use|using english|english used|time spent using english|time (?:that )?they (?:spend using|use) english) in (?:class|the classroom)$/,
    /^they divide (?:their |the )?students into different groups (?:based on|according to) (?:their|the students) (?:english (?:ability|proficiency|level)|level of english proficiency|proficiency in english) and (?:conduct|carry out|organize|hold) (?:various|diverse|a variety of|a range of) listening and speaking activities$/
  ],
  114:[
    /^(?:human|mankind's) imagination and creativity (?:are|is) the (?:greatest|biggest|strongest|most powerful) driving (?:force|power) (?:behind|for|of) technological (?:progress|advances|advancement|advance)$/,
    /^(?:the )?(?:amazing|fantastic|magical|wonderful) (?:objects|things|items) (?:that|which) (?:appeared in (?:science fiction|sci fi) (?:films|movies) in the past|(?:once appeared|used to appear) in (?:science fiction|sci fi) (?:films|movies)) are now becoming (?:a reality|reality|real) one by one$/
  ],
  113:[
    /^(?:every election season|during (?:the )?election season|whenever election season comes(?: around)?) (?:we (?:can )?always see politicians visit(?:ing)?|politicians (?:are always|can always be) seen visiting) (?:famous|well known) temples (?:in (?:various|different) (?:places|areas)|across the country|throughout the country)$/,
    /^(?:besides|apart from|aside from|in addition to) praying for (?:good|favorable) election results they (?:also )?hope to (?:show|demonstrate) (?:their )?respect (?:for|to) local culture and customs$/
  ],
  112:[
    /^history (?:has (?:shown|proven|proved) (?:time and again|time and time again|repeatedly)|has repeatedly (?:shown|proved|proven)|repeatedly (?:shows|proves)|(?:shows|proves) (?:time and again|repeatedly)) (?:that )?(?:wars? (?:can |will )|wars )(?:cause|lead to|bring about) (?:extremely|very|truly) (?:terrible|horrible|horrific) disasters$/,
    /^avoiding conflicts? and ensuring world peace should be (?:the goal|(?:the )?goals) (?:that |which )?all (?:people|human beings|humans) (?:should )?(?:pursue|strive for)$/
  ]
};
export function matchesExam(item,text){
  return !!accepted[item.year]?.[item.index]?.test(text);
}

// A word match in most of a phrase can hide the missing qualifier.
// Point back to the source chunk and let the learner confirm alternatives.
const cues={
  '115.0':[
    [0,/\b(more and more|growing number|increasing number|rising number|increasingly|ever more)\b/,'越來越多','比較的是老師的人數。可用 more and more 或 a growing number of。','number'],
    [2,/\b(percentage|proportion|share|fraction|percent)\b/,'百分比','檢查是否說明英文使用的比例，例如 the percentage of English use。','strategy']
  ],
  '115.1':[
    [1,/\b(ability|abilities|proficiency|levels?|skills?|command|fluen\w+|competence)\b/,'依英語能力','分組之外還要交代依據，例如 based on their English proficiency。','divide'],
    [2,/\b(listen\w*|aural)\b.*\b(speak\w*|oral)\b|\b(speak\w*|oral)\b.*\b(listen\w*|aural)\b/,'聽、說','兩種活動都要有對應的意思，例如 listening and speaking activities。','parallel'],
    [2,/\b(various|variety|diverse|different(?! groups?)|range|kinds|types|varied)\b/,'多樣','檢查是否表達活動的多樣性，例如 a variety of。','few']
  ],
  '114.0':[
    [1,/\b(greatest|strongest|biggest|largest|most|nothing|no other|leading|primary|foremost|chief|main)\b/,'最大','原句比較所有驅動力，可用 the greatest 或同等的最高程度。','super']
  ],
  '114.1':[
    [1,/\b(one (by|after) (one|another|the other)|one at a time|in succession|successively)\b/,'逐一','檢查有沒有帶出一件接一件的意思，例如 one by one。','sequence']
  ],
  '113.0':[
    [0,/\b(each|every|whenever|always|invariably)\b/,'每逢、總會','確認句子有反覆發生的意思，可用 every election season。','present'],
    [2,/\b(different|various|many|around|across|throughout|everywhere|nationwide|countrywide|all over)\b/,'各地','除了「著名」，還要帶出地點分散的意思，例如 in different places。','strategy']
  ],
  '113.1':[
    [2,/\b(customs?|traditions?|practices?)\b/,'習俗','檢查是否同時表達了文化與習俗，例如 local culture and customs。','parallel']
  ],
  '112.0':[
    [0,/\b(again|repeatedly|repeated|often|countless|over and over|many times|time after time|repeated occasions)\b/,'一再','完成式本身沒有反覆發生的意思。可用 repeatedly 或 time and again。','sequence'],
    [2,/\b(extremely|very|truly|terribly|incredibly|utterly|exceptionally|immensely|unimaginably|particularly|horrific|devastating|catastrophic)\b/,'極為','terrible 可表達「可怕」，還要核對「極為」的程度，例如 extremely terrible。若已用強烈措辭達意，也可保留。','degree']
  ],
  '112.1':[
    [0,/\b(world|worldwide|global|international|earth|globe)\b/,'世界和平','確認和平的範圍，例如 world peace 或 global peace。','strategy'],
    [2,/\b(all|everyone|everybody|every|humanity|mankind|humankind)\b/,'所有人類','請核對目標適用的對象，例如 all people 或 all of humanity。','strategy']
  ]
};
export function examCue(item,k,text){
  const found=cues[item.year+'.'+item.index]?.find(([index,pattern])=>k===index&&!pattern.test(text));
  if(found){
    const [,,meaning,detail,tag]=found;
    return {desc:'核對「'+meaning+'」',detail,tag};
  }
}

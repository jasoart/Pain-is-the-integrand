import {detectors} from './rules-catalog.mjs';
// Only flag a narrow, correctable construction. A missing keyword by itself
// is never sufficient evidence for a deduction.
export function constructions(item, scan, add){
  function rule(pattern, fix, code, tag, why) {
    scan(pattern,m=>{
      const original=m[1],pos=m.indices[1][0];
      const replacement=typeof fix==='function'?fix(m):fix;
      add(pos,original,replacement,code,tag,why);
    });
  }
  rule(/^(?:[Tt]he number of|[Ii]n recent years, the number of) (?:students|people|teachers|visitors|cars|books|tourists|residents) (are|have)\b/dgi,
    m=>m[1].toLowerCase()==='are'?'is':'has','V3','number','數量作主詞時，動詞和 number 一致。');
  rule(/^(?:nowadays,? |today,? |now,? )?(?:more and more )?(?:(?:senior )?high school )?(?:english teachers|teachers|visitors|tourists|residents|politicians) (has|is) (?:already )?(?:increased|made|seen|become|taken|learned|found|changed|started)\b/dgi,
    m=>m[1].toLowerCase()==='has'?'have':'are','V3','agreement','主詞為複數，請檢查助動詞的單複數。');
  // KB01: a noun error causing agreement errors is one root deduction.
  rule(/\b(?:many|several|a few) (?:(?:senior |junior )?high )?((school|student|teacher|activity|country|problem|reason|disaster|group|book|friend|visitor|child) (has|is|was))\b/dgi,
    m=>(m[2].toLowerCase()==='child'?'children':m[2].replace(/y$/i,'ie')+'s')+' '+({has:'have',is:'are',was:'were'})[m[3].toLowerCase()],'N','few','複數量詞後的名詞須用複數；助動詞是連動修正，不另扣。');
  // KB01/03 red lines: restrict to contexts with a clear correction.
  rule(/\b((?:[Tt]here) (?:have|has)) (?=(?:many|several|some|a lot of) (?:people|students|books|reasons|ways|problems)\b)/dg,
    m=>m[1].replace(/(?:have|has)$/,'are'),'STR','there','存在句使用 there be；此處名詞為複數。');
  rule(/\b((?:I am|we are|they are|he is|she is) agree)\b/dgi,m=>m[1].replace(/ (?:am|are|is) /i,' ').replace(/^(he|she) agree$/i,'$1 agrees'),'STR','strategy','agree 是一般動詞，不直接接在 be 動詞後。');
  if(/喜歡|喜愛|愛好/.test(item.zh))rule(/\b((?:I am|we are|they are|he is|she is) very like)\b/dgi,m=>m[1].replace(/very like$/i,'very fond of'),'STR','strategy','此處表示喜歡，使用 like 或 be fond of。');
  rule(/^(?:Although|Though|Even though) [^,.!?]+,\s*(but )(?=\w)/dgi,'','STR','although','讓步連接詞與 but 不重疊。');
  rule(/^Because [^,.!?]+,\s*(so )(?=(?:i|we|they|he|she|it|you|the|my|our|their|everyone|nobody)\b)/dgi,'','STR','because','原因子句與 so 不重疊。');
  rule(/\b(?:many|several|a few) (school|student|teacher|activity|country|problem|reason|disaster|group|book|friend|visitor|child)\b(?=\s+(?:has|have|is|are|can|will|should|may|need|want|in|at|and|or)\b|[.,!?]|$)/dgi,
    m=>m[1].toLowerCase()==='child'?'children':m[1].replace(/y$/i,'ie')+'s','N','few','many、several、a few 後接複數可數名詞。');
  rule(/\b(?:decide|decides|decided|hope|hopes|hoped|plan|plans|planned|promise|promised|manage|managed) (keep|go|visit|leave|help|study|learn|make|use|take|join|write|buy|choose|solve|protect|reduce|start|finish)\b(?=\s+(?:a|an|the|my|our|their|his|her|some|more|it|them|us)\b|[.!?])/dgi,
    m=>'to '+m[1],'F','purpose','此動詞後若接另一個動作，使用 to 加原形動詞。');
  rule(/\b((?:join|joins|joined) online learning)\b/dgi,m=>({join:'take part in',joins:'takes part in',joined:'took part in'})[m[1].split(' ')[0].toLowerCase()]+' online learning','W','strategy','參與線上學習使用 take part in 或 participate in。');
  rule(/\b((?:more|most) (?:better|worse|greater|easier))\b/dgi,m=>m[1].split(' ')[1],'F','compare','比較級前不再加 more 或 most。');
  rule(/\b((?:more|most) (?:best|worst|greatest|easiest|biggest|strongest|longest|highest))\b/dgi,m=>m[1].split(' ')[1],'F','super','這個字已是最高級，不再加 more 或 most。');
  const participle={went:'gone',saw:'seen',wrote:'written',took:'taken',chose:'chosen',gave:'given',grew:'grown',knew:'known',broke:'broken',began:'begun',did:'done'};
  rule(/\b(?:have|has|had) (?:already )?(went|saw|wrote|took|chose|gave|grew|knew|broke|began|did)\b/dgi,
    m=>participle[m[1].toLowerCase()],'T2','perfect','完成式用 have、has 或 had 加過去分詞。');
  rule(/\b(?:in addition to|besides|by|without|instead of) (pray|divide|use|make|take|share|write|give|save|protect|reduce|keep|show|avoid|listen|speak|practice|improve)\b(?= (?:for|to|english|the|a|an|this|that|money|time|people|students|our|their|your|his|her|more|less|them|it|respect|conflict)\b)/dgi,
    m=>m[1].replace(/e$/i,'')+'ing','V7','by','介系詞後若接動作，動詞需改成 V-ing。');
  rule(/\b(?:many|several|various|into different) (activity|group|student|teacher|classmate|politician|visitor|temple|country|custom|disaster|object|movie)\b(?=[.!?,]|$)/dgi,
    m=>m[1].replace(/y$/i,'ie')+'s','N4','few','這裡指多個可數的人或事物，請用複數名詞。');
  rule(/\b(?:make|makes|made|making|much|great|technological) (progresses)\b/dgi,'progress','N2','progress','表示進步的 progress 是不可數名詞。');
  rule(/\b(?:spend|spent|spends) (?:more time|less time|time|an hour|two hours) (to (?:read|help|play|learn|study|watch|practice|write|make|use))\b/dgi,
    m=>m[1].slice(3).replace(/e$/i,'')+'ing','V8','spend','花時間做某事用 spend time V-ing。');
  rule(/\b(?:should|could|can|would|will|must|may) (causes|leads|reduces|increases|improves|creates|provides|changes|saves|shows|visits|protects|ensures|divides)\b/dgi,
    m=>m[1].slice(0,-1),'V2','modal','助動詞後用原形動詞，去掉第三人稱單數字尾。');
  rule(/\b(?:depend|depends|rely|relies) (of|in) (?=whether|the weather|the number|one another|each other)/dgi,
    'on','P4','whether','表示「取決於、依賴」用 depend on 或 rely on。');
  rule(/\b(?:look forward to|in addition to|besides) (see|visit|meet) (?=you|her|him|my|us|them|old)\b/dgi,
    m=>m[1]+'ing','V7','besides','這裡後接名詞或動名詞。');
  for(const entry of detectors)rule(...entry);
  // Limit each correction to a construction with a clear reading. Do not
  // conflate "stop to read" with "stop reading" or "used to" with "be used to".
  rule(/\b(?:suggest|suggests|suggested) ((?:us|them|me|him|her|you) to) (?=(?:leave|take|go|visit|study|start|use|choose|bring|make|wait|try|do|read|write|divide|vote|join)\b)/dgi,
    m=>'that '+({us:'we',them:'they',me:'I',him:'he',her:'she',you:'you'})[m[1].split(' ')[0].toLowerCase()],
    'V10','suggest','用 suggest that 加主詞和原形動詞。若不需要指定動作者，也可以直接接動名詞。');
  const toGerund=m=>m[1].slice(3).replace(/^get$/i,'gett').replace(/(?<!e)e$/i,'')+'ing';
  rule(/\b(?:have|has|had|having) (?:great |some |no )?(?:difficulty|trouble) (to (?:read|understand|remember|find|concentrate|get|learn|use|speak|talk|fall|follow|attend|solve))\b/dgi,
    toGerund,
    'V14','difficulty','表示做某事有困難可用 have difficulty 加動名詞。');
  if(item.year===115 && item.index===0){
    rule(/\b(?:high school )?english teachers (increase|increased|have increase) the (?:percentage|proportion)\b/dgi,
      'have increased','T3','perfect','本題的「已經增加」要表達到現在的改變，複數 teachers 用 have increased。');
  }
  if(item.year===115 && item.index===1){
    rule(/\b(?:according|based) (with|by) (?:the |their )?(?:english|level)\b/dgi,
      m=>/^according/i.test(m[0])?'to':'on','P6','divide','依據能力分組可用 according to 或 based on。');
    rule(/\b(?:according to|based on) the (students) (?=English (?:ability|proficiency|level)\b)/dgi,
      "students'",'N','strategy','要表達「學生的英語能力」，在複數 students 後加撇號，也可以用 their。');
    rule(/\b(listen and speak) activities\b/dgi,'listening and speaking','V9','parallel','修飾 activities 的兩個活動名稱用 listening 和 speaking。');
  }
  if(item.year===114 && item.index===1){
    rule(/\b(?:that|which) (appear) in (?:science[- ]fiction|sci-fi) (?:movies|films) in the past\b/dgi,
      'appeared','T1','past','in the past 指過去，描述當時出現的物件用 appeared。');
    rule(/\b(?:are now|are gradually|are) (become) (?:a reality|reality|real)\b/dgi,
      'becoming','T4','progressive','正逐一成真要表達進行中的變化，are 後用 becoming。');
  }
  if(item.year===113 && item.index===0){
    rule(/\bsee politicians (to visit)\b/dgi,'visit','V5','sight','see＋人後可用 visit 或 visiting，中間不加 to。');
  }
  if(item.year===112 && item.index===0){
    rule(/\b(?:can |will )?(cause to|lead)(?= (?:very |extremely |truly )?(?:terrible|horrible|horrific) disasters)\b/dgi,
      m=>m[1].toLowerCase()==='lead'?'lead to':'cause','P8','cause','cause 接名詞，lead 則需加 to 才能表示造成。');
  }
  if(item.year===112 && item.index===1){
    rule(/\bavoiding conflicts? and (ensure) world peace\b/dgi,
      'ensuring','V9','parallel','and 連接兩個動名詞片語，用 avoiding 與 ensuring。');
  }
}

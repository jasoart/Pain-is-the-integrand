// Only flag a narrow, correctable construction. A missing keyword by itself
// is never sufficient evidence for a deduction.
export function constructions(item, scan, add){
  function rule(pattern, fix, code, tag, why) {
    scan(new RegExp(pattern.source,pattern.flags+'d'),m=>{
      const original=m[1],pos=m.indices[1][0];
      const replacement=typeof fix==='function'?fix(m):fix;
      add(pos,original,replacement,code,tag,why);
    });
  }
  rule(/^(?:[Tt]he number of|[Ii]n recent years, the number of) (?:students|people|teachers|visitors|cars|books|tourists|residents) (are|have)\b/gi,
    m=>m[1].toLowerCase()==='are'?'is':'has','V3','number','數量作主詞時，動詞和 number 一致。');
  rule(/^(?:nowadays,? |today,? |now,? )?(?:more and more )?(?:(?:senior )?high school )?(?:english teachers|teachers|visitors|tourists|residents|politicians) (has|is) (?:already )?(?:increased|made|seen|become|taken|learned|found|changed|started)\b/gi,
    m=>m[1].toLowerCase()==='has'?'have':'are','V3','agreement','主詞為複數，請檢查助動詞的單複數。');
  // KB01: a noun error causing agreement errors is one root deduction.
  rule(/\b(?:many|several|a few) (?:(?:senior |junior )?high )?((school|student|teacher|activity|country|problem|reason|disaster|group|book|friend|visitor|child) (has|is|was))\b/gi,
    m=>(m[2].toLowerCase()==='child'?'children':m[2].replace(/y$/i,'ie')+'s')+' '+({has:'have',is:'are',was:'were'})[m[3].toLowerCase()],'N','few','複數量詞後的名詞須用複數；助動詞是連動修正，不另扣。');
  // KB01/03 red lines: restrict to contexts with a clear correction.
  rule(/\b((?:[Tt]here) (?:have|has)) (?=(?:many|several|some|a lot of) (?:people|students|books|reasons|ways|problems)\b)/g,
    m=>m[1].replace(/(?:have|has)$/,'are'),'STR','there','存在句使用 there be；此處名詞為複數。');
  rule(/\b((?:I am|we are|they are|he is|she is) agree)\b/gi,m=>m[1].replace(/ (?:am|are|is) /i,' ').replace(/^(he|she) agree$/i,'$1 agrees'),'STR','strategy','agree 是一般動詞，不直接接在 be 動詞後。');
  if(/喜歡|喜愛|愛好/.test(item.zh))rule(/\b((?:I am|we are|they are|he is|she is) very like)\b/gi,m=>m[1].replace(/very like$/i,'very fond of'),'STR','strategy','此處表示喜歡，使用 like 或 be fond of。');
  rule(/^(?:Although|Though|Even though) [^,.!?]+,\s*(but )(?=\w)/gi,'','STR','although','讓步連接詞與 but 不重疊。');
  rule(/^Because [^,.!?]+,\s*(so )(?=(?:i|we|they|he|she|it|you|the|my|our|their|everyone|nobody)\b)/gi,'','STR','because','原因子句與 so 不重疊。');
  rule(/\b(?:many|several|a few) (school|student|teacher|activity|country|problem|reason|disaster|group|book|friend|visitor|child)\b(?=\s+(?:has|have|is|are|can|will|should|may|need|want|in|at|and|or)\b|[.,!?]|$)/gi,
    m=>m[1].toLowerCase()==='child'?'children':m[1].replace(/y$/i,'ie')+'s','N','few','many、several、a few 後接複數可數名詞。');
  rule(/\b(?:decide|decides|decided|hope|hopes|hoped|plan|plans|planned|promise|promised|manage|managed) (keep|go|visit|leave|help|study|learn|make|use|take|join|write|buy|choose|solve|protect|reduce|start|finish)\b(?=\s+(?:a|an|the|my|our|their|his|her|some|more|it|them|us)\b|[.!?])/gi,
    m=>'to '+m[1],'F','purpose','此動詞後若接另一個動作，使用 to 加原形動詞。');
  rule(/\b(?:encourage|encourages|encouraged|allow|allows|allowed|enable|enables|enabled|remind|reminded) (?:us|them|me|him|her|you|students|people) (express|participate|practice|protect|reduce|improve|explore|keep|help|share|work|study)\b/gi,
    m=>'to '+m[1],'F','allow','受詞後用 to 加原形動詞。');
  rule(/\b(?:divide|divides|divided|dividing) (?:the |their )?(?:students|people|members|class) (to|in) (?:several |different |small |three |four |two )?groups\b/gi,'into','P','divide','把整體分成組別使用 divide A into B。');
  rule(/\b(?:show|shows|showed|demonstrate|demonstrated) (?:their |our |his |her )?respect (of|on) (?=(?:local|the|different|other)\b)/gi,'for','P','respect','展現對某事物的尊重用 respect for。');
  rule(/\b((?:join|joins|joined) online learning)\b/gi,m=>({join:'take part in',joins:'takes part in',joined:'took part in'})[m[1].split(' ')[0].toLowerCase()]+' online learning','W','strategy','參與線上學習使用 take part in 或 participate in。');
  rule(/\b((?:more|most) (?:better|worse|greater|easier))\b/gi,m=>m[1].split(' ')[1],'F','compare','比較級前不再加 more 或 most。');
  rule(/\b((?:more|most) (?:best|worst|greatest|easiest|biggest|strongest|longest|highest))\b/gi,m=>m[1].split(' ')[1],'F','super','這個字已是最高級，不再加 more 或 most。');
  const participle={went:'gone',saw:'seen',wrote:'written',took:'taken',chose:'chosen',gave:'given',grew:'grown',knew:'known',broke:'broken',began:'begun',did:'done'};
  rule(/\b(?:have|has|had) (?:already )?(went|saw|wrote|took|chose|gave|grew|knew|broke|began|did)\b/gi,
    m=>participle[m[1].toLowerCase()],'T2','perfect','完成式用 have、has 或 had 加過去分詞。');
  rule(/\b(?:in addition to|besides|by|without|instead of) (pray|divide|use|make|take|share|write|give|save|protect|reduce|keep|show|avoid|listen|speak|practice|improve)\b(?= (?:for|to|english|the|a|an|this|that|money|time|people|students|our|their|your|his|her|more|less|them|it|respect|conflict)\b)/gi,
    m=>m[1].replace(/e$/i,'')+'ing','V7','by','介系詞後若接動作，動詞需改成 V-ing。');
  rule(/\b(?:enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finished) (to (?:use|make|take|write|give|share|save|drive|swim|run|shop|dance|ride))\b/gi,
    m=>m[1].slice(3).replace(/^(?:swim|run|shop)$/i,v=>v+v.at(-1)).replace(/e$/i,'')+'ing','V4','avoid','這個動詞的受詞要用動名詞。');
  rule(/\b(?:many|several|various|into different) (activity|group|student|teacher|classmate|politician|visitor|temple|country|custom|disaster|object|movie)\b(?=[.!?,]|$)/gi,
    m=>m[1].replace(/y$/i,'ie')+'s','N4','few','這裡指多個可數的人或事物，請用複數名詞。');
  rule(/\b(?:make|makes|made|making|much|great|technological) (progresses)\b/gi,'progress','N2','progress','表示進步的 progress 是不可數名詞。');
  rule(/\b(?:spend|spent|spends) (?:more time|less time|time|an hour|two hours) (to (?:read|help|play|learn|study|watch|practice|write|make|use))\b/gi,
    m=>m[1].slice(3).replace(/e$/i,'')+'ing','V8','spend','花時間做某事用 spend time V-ing。');
  rule(/\b(?:should|could|can|would|will|must|may) (causes|leads|reduces|increases|improves|creates|provides|changes|saves|shows|visits|protects|ensures|divides)\b/gi,
    m=>m[1].slice(0,-1),'V2','modal','助動詞後用原形動詞，去掉第三人稱單數字尾。');
  rule(/\b(?:I am|we are|they are|he is|she is|I was|we were|they were|he was|she was|I got|we got) used to (use|work|live|read|study|speak|play|eat|walk|ride|take|write)\b(?= (?:in|at|on|a|the|my|our|their|every|english|alone)\b)/gi,
    m=>m[1].replace(/e$/i,'')+'ing','V7','used','人習慣做某事用 be used to V-ing，過去習慣則用 used to V。');
  rule(/\b(?:depend|depends|rely|relies) (of|in) (?=whether|the weather|the number|one another|each other)/gi,
    'on','P4','whether','表示「取決於、依賴」用 depend on 或 rely on。');
  rule(/\b(?:look forward to|in addition to|besides) (see|visit|meet) (?=you|her|him|my|us|them|old)\b/gi,
    m=>m[1]+'ing','V7','besides','這裡後接名詞或動名詞。');
  // Limit each correction to a construction with a clear reading. Do not
  // conflate "stop to read" with "stop reading" or "used to" with "be used to".
  rule(/\b(?:suggest|suggests|suggested) ((?:us|them|me|him|her|you) to) (?=(?:leave|take|go|visit|study|start|use|choose|bring|make|wait|try|do|read|write|divide|vote|join)\b)/gi,
    m=>'that '+({us:'we',them:'they',me:'I',him:'he',her:'she',you:'you'})[m[1].split(' ')[0].toLowerCase()],
    'V10','suggest','用 suggest that 加主詞和原形動詞。若不需要指定動作者，也可以直接接動名詞。');
  rule(/\b(?:allow|allows|allowed|enable|enables|enabled|encourage|encourages|encouraged|asked|reminded) (?:us|them|me|him|her|you|students|visitors) (choose|leave|visit|take|learn|study|ask|use|go|read|join|watch|enter|stay|speak|arrive|bring)\b(?!\s+of\b)/gi,
    m=>'to '+m[1],'V11','allow','先寫出做事的人，再用 to 加原形動詞說明動作。');
  rule(/\b(?:had better|would rather)(?: not)? (to (?:go|leave|study|stay|visit|help|buy|see|play|return|take|start|ask|wait|do|try|walk))\b/gi,
    m=>m[1].slice(3),'V12','best','had better 和 would rather 後面直接接原形動詞。');
  const toGerund=m=>m[1].slice(3).replace(/^get$/i,'gett').replace(/(?<!e)e$/i,'')+'ing';
  rule(/\b(?:is|are|was|were) (?:well )?worth (to (?:read|watch|visit|discuss|keep|learn|try|do|see|consider|explore|solve|save|share))\b/gi,
    toGerund,'V13','worth','worth 後用動名詞。若要接不定詞，可另用 worthwhile。');
  rule(/\b(?:have|has|had|having) (?:great |some |no )?(?:difficulty|trouble) (to (?:read|understand|remember|find|concentrate|get|learn|use|speak|talk|fall|follow|attend|solve))\b/gi,
    toGerund,
    'V14','difficulty','表示做某事有困難可用 have difficulty 加動名詞。');
  rule(/\b(?:every|each) (students|teachers|persons|schools|days|years|classes|families|cities|children)\b(?!\s*['’])/gi,
    m=>({children:'child',families:'family',cities:'city',classes:'class'})[m[1].toLowerCase()]||m[1].slice(0,-1),
    'N5','agreement','every 或 each 直接修飾一個可數名詞時，名詞用單數。');
  rule(/\b(?:I am|I was|he is|he was|she is|she was|we are|we were|they are|they were) used to (get up|go to school|take the bus|work from home|go to bed)\b/gi,
    m=>m[1].replace(/^\w+/,v=>v.replace(/^get$/i,'gett').replace(/e$/i,'')+'ing'),
    'V7','used','表達已經習慣某個動作，用 be used to 加動名詞。');
  if(item.year===115 && item.index===0){
    rule(/\b(?:high school )?english teachers (increase|increased|have increase) the (?:percentage|proportion)\b/gi,
      'have increased','T3','perfect','本題的「已經增加」要表達到現在的改變，複數 teachers 用 have increased。');
  }
  if(item.year===115 && item.index===1){
    rule(/\b(?:according to|based on) the (students) (?=English (?:ability|proficiency|level)\b)/gi,
      "students'",'N','strategy','要表達「學生的英語能力」，在複數 students 後加撇號，也可以用 their。');
    rule(/\b(?:divide|divides|dividing|divided) (?:the |their )?students (to|in) (?:different |several )?groups\b/gi,
      'into','P5','divide','把學生分成不同組別，用 divide students into groups。');
    rule(/\b(?:according|based) (with|by) (?:the |their )?(?:english|level)\b/gi,
      m=>/^according/i.test(m[0])?'to':'on','P6','divide','依據能力分組可用 according to 或 based on。');
    rule(/\b(listen and speak) activities\b/gi,'listening and speaking','V9','parallel','修飾 activities 的兩個活動名稱用 listening 和 speaking。');
  }
  if(item.year===114 && item.index===1){
    rule(/\b(?:that|which) (appear) in (?:science[- ]fiction|sci-fi) (?:movies|films) in the past\b/gi,
      'appeared','T1','past','in the past 指過去，描述當時出現的物件用 appeared。');
    rule(/\b(?:are now|are gradually|are) (become) (?:a reality|reality|real)\b/gi,
      'becoming','T4','progressive','正逐一成真要表達進行中的變化，are 後用 becoming。');
  }
  if(item.year===113 && item.index===0){
    rule(/\bsee politicians (to visit)\b/gi,'visit','V5','sight','see＋人後可用 visit 或 visiting，中間不加 to。');
  }
  if(item.year===113 && item.index===1){
    rule(/\b(?:show|demonstrate) (?:their )?respect (of|on) (?:the )?local culture\b/gi,
      'for','P7','respect','展現對文化的尊重可用 show respect for local culture。');
  }
  if(item.year===112 && item.index===0){
    rule(/\b(?:can |will )?(cause to|lead)(?= (?:very |extremely |truly )?(?:terrible|horrible|horrific) disasters)\b/gi,
      m=>m[1].toLowerCase()==='lead'?'lead to':'cause','P8','cause','cause 接名詞，lead 則需加 to 才能表示造成。');
  }
  if(item.year===112 && item.index===1){
    rule(/\bavoiding conflicts? and (ensure) world peace\b/gi,
      'ensuring','V9','parallel','and 連接兩個動名詞片語，用 avoiding 與 ensuring。');
  }
}

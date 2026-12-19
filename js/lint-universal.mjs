import {baseVerb} from './precision.mjs';

// Use *one* grammatical replacement in the minimum edit, not a slash list.
// Only the Chinese prompt licenses these sense-specific corrections.
export const CONFUSABLES=[
  {id:'CF_VERIFY_SEARCH',code:'W',zh:/查證|核實/,unless:/搜尋|尋找/,bad:/\bsearch(es|ing|ed)? for\b/gi,
    fix:m=>({es:'verifies',ing:'verifying',ed:'verified'})[m[1]?.toLowerCase()]||'verify',why:'search for 是尋找，查證內容要用 verify。'},
  {id:'CF_BESIDES_EXCEPT',code:'P',zh:/除了[^。！？]{1,30}(?:也|還)/,bad:/\bexcept for\b/gi,
    fix:'besides',why:'except for 表排除，這裡還要加上一項，用 besides。',tag:'besides'},
  {id:'CF_DATA_IDENTITY',code:'W',zh:/個人資料|個資/,unless:/身[分份]/,bad:/\bpersonal identity\b/gi,
    fix:'personal information',why:'identity 指身分，個人資料用 personal information 或 personal data。'},
  {id:'CF_MARKET_MARKETING',code:'W',zh:/消費市場/,unless:/行銷/,bad:/\b(?:consumer )?marketing\b/gi,
    fix:'consumer market',why:'marketing 是行銷，消費市場用 consumer market。'},
  {id:'CF_URGENT_EMERGENCY',code:'W',zh:/緊急訊息|急件/,unless:/危難|災害|急救/,bad:/\bemergency(?= messages?\b)/gi,
    fix:'urgent',why:'訊息需要儘快處理可用 urgent，emergency 多指突發危難。'},
  {id:'CF_RESPECT_FOR',code:'P',zh:/對[^，。]{1,16}尊重/,bad:/\brespect to\b/gi,
    fix:'respect for',why:'名詞 respect 表示對事物的尊重，後接 for。',tag:'respect'},
  {id:'CF_SALES_DATA',code:'W',zh:/銷售數據/,bad:/\bsales number\b/gi,
    fix:'sales data',why:'整體銷售數據可用 sales data 或 sales figures。'}
];

function article(word){
  if(/^(?:MBA|MRI|FBI|USB|UFO|AI|ID|URL|EU|US|UK|UN|IT)$/.test(word))return /^[MFIA]/.test(word)?'an':'a';
  if(/^[A-Z]{2}/.test(word)||/^(?:herb|historic|ouija)/i.test(word))return;
  if(/^(?:one$|once$|euro|univ|unit|uniform|unique|union|user|use|usual|util|ufo|usb)/i.test(word))return 'a';
  if(/^u/i.test(word)&&!/^u(?:mb|n|p|rg|rban)/i.test(word))return;
  return /^(?:[aeiou]|honou?r|heir|hour|honest)/i.test(word)?'an':'a';
}

// Require a subject immediately followed by a recognizable finite verb.
// An introductory dependent clause or a parenthetical adverb is insufficient.
const clause=/^(?:i|you|we|he|she|they|it|there|this|that|people|students|children|teachers|technology|social media|fake news|information|misinformation|(?:the|our|many|some|my|their|more and more) [a-z]+(?: [a-z]+){0,2}) (?:(?:[a-z]+ly|often|also|always|sometimes|still) )?(?:am|is|are|was|were|have|has|had|can|could|will|would|should|must|may|might|did|do|does|went|got|took|made|left|ran|saw|felt|became|spread|increase|decrease|provide|grow|bring|[a-z]+ed|go|work|want|need|study|like|play|live|know|use|think|help|make|spend|learn|enjoy|read|feel|cause|prefer|become|save|hope|agree|love|try|take|give|find|see|rely|depend)s?\b/i;
export function lintUniversal(s,{zh='',id='',sentIdx=0}={},covered=[]){
  const out=[];
  function mark(start,orig,fix,ruleId,code,tag,why,span=orig){
    const end=start+orig.length;
    if(covered.some(e=>start<(e.end??e.pos+e.orig.length)&&(e.start??e.pos)<end)
      ||out.some(e=>start<e.end&&e.start<end))return;
    if(/^[A-Z]/.test(orig)&&fix)fix=fix[0].toUpperCase()+fix.slice(1);
    const token=span.toLowerCase();
    const key=code==='PUNC'?'PUNC':ruleId+':'+token;
    out.push({start,end,pos:start,orig,fix,ruleId,code,tag,why,source:'L1',key,
      stableKey:[id,sentIdx,code,ruleId,token].join(':')});
  }
  for(const r of CONFUSABLES){
    if(!r.zh.test(zh)||r.unless?.test(zh))continue;
    for(const m of s.matchAll(r.bad)){
      if(r.tag==='respect'&&/\b(?:with|in|pays?|paid|paying|due) $/i.test(s.slice(0,m.index)))continue;
      if(r.id==='CF_VERIFY_SEARCH'&&/\b(?:verif\w+|fact-check\w*)\b/i.test(s))continue;
      mark(m.index,m[0],typeof r.fix==='string'?r.fix:r.fix(m),r.id,r.code,r.tag||'strategy',r.why);
    }
  }
  for(const m of s.matchAll(/\b(an?) ([a-z]+)\b/gi)){
    const fix=article(m[2]);
    if(fix&&fix!==m[1].toLowerCase())mark(m.index,m[1],fix,'L1_ART_AN','A','article','依下一個字的開頭發音選擇 a 或 an。',m[0]);
  }
  for(const m of s.matchAll(/\b(?:we|you|they) (?:(?:always|sometimes|perhaps|also|never|even|still|often|usually|really|already|just|seldom|rarely|only|ever|now|[a-z]+ly) ){0,2}([a-z]+s)\b/gi)){
    const w=m[1].toLowerCase(),fix=baseVerb(w)||({is:'are',was:'were',hopes:'hope',likes:'like',says:'say',seems:'seem',eats:'eat'})[w];
    if(fix)mark(m.index+m[0].length-w.length,m[1],fix,'L1_PLURAL_VS','V','agreement','we、you、they 後用複數動詞，插入副詞不影響主詞。');
  }
  for(const m of s.matchAll(/^(?:learning|reading|studying|playing|doing|understanding|exercising|eating|practicing|sharing|protecting|saving|recycling) [^,;.!?]{1,100}(, it) (?=(?:can|will|may|might|could|is|helps|makes)\b)/gi)){
    if(!/\b(?:if|when|while|after|before|because)\b/i.test(m[0]))
      mark(m[0].length-1-m[1].length,m[1],'','L1_DOUBLE_SUBJ','S','gerund','動名詞片語已是主詞，刪去逗號和多出的 it。');
  }
  for(const m of s.matchAll(/,(?: (?:therefore|however|thus|otherwise),?)? /gi)){
    const before=s.slice(0,m.index).split(/[,;.!?] */).at(-1);
    const after=s.slice(m.index+m[0].length);
    // Correlatives and fronted time clauses can also contain two finite verbs.
    if(/^(?:the (?:first|last|next|only|one|second|third) time|the moment)\b|\b(?:that|if|when|while|after|before|whether|who|which|although) /i.test(before)
      ||(/^the /i.test(before)&&/^the (?:more|less|\w+er) /i.test(after)))continue;
    if(clause.test(before)&&clause.test(after))
      mark(m.index,',',';','L1_COMMA_SPLICE','PUNC','form','前後各是完整子句，逗號改成分號。');
  }
  for(const m of s.matchAll(/\b(?:by|without|instead of|in addition to|besides|enjoys?|avoids?) [a-z]+ing(?: [a-z]+){0,6} and (learn|write|read|practice|speak|listen|teach|play|eat|drink|save|use|make|take|give|help|improve|exercise|reduce|recycle|protect|share|avoid|ensure|encourage|promote|develop|study|keep|walk|watch|do|solve|prevent|increase|provide|respect|understand|collect|turn|choose|buy|bring|go)\b/gi)){
    if(/\b(?:to|can|could|will|should|must) \w+\b|\b(?:food and drink|health and exercise|love and respect)\b/i.test(m[0]))continue;
    mark(m.index+m[0].length-m[1].length,m[1],m[1].replace(/e$/i,'')+'ing','L1_PARALLEL_GAP','F','parallel','and 連接兩個並列動作，後者也用動名詞。');
  }
  return out;
}

// A scoped generator only corrupts a known reference. Its companion
// detector is narrower: in free writing it must stand on grammar alone.
// d is compiled once by each literal, including position group 1.
export const withIndices=re=>re.hasIndices?re:new RegExp(re.source,re.flags+'d');
const pair=(code,tag,why,example,detect)=>({
 example:[...example,code,tag,why],detect:[...detect,code,tag,why]
});
export const avoid=pair('F','avoid','此動詞後接動作時使用 V-ing。',
 [/\b(?:enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finishes|finished|consider|considers|considered) (reading|writing|learning|studying|walking|running|swimming|shopping|playing|watching|using|making|taking|helping|doing|going|seeing|eating|speaking|visiting|working|sharing|buying|spending|driving|choosing)\b/gi,m=>'to '+({reading:'read',writing:'write',learning:'learn',studying:'study',walking:'walk',running:'run',swimming:'swim',shopping:'shop',playing:'play',watching:'watch',using:'use',making:'make',taking:'take',helping:'help',doing:'do',going:'go',seeing:'see',eating:'eat',speaking:'speak',visiting:'visit',working:'work',sharing:'share',buying:'buy',spending:'spend',driving:'drive',choosing:'choose'})[m[1].toLowerCase()]],
 [/\b(?:enjoy(?:ed|s)?|avoid(?:ed|s)?|finish(?:ed|es)?|mind(?:ed|s)?) (to (?:use|make|take|write|give|share|save|drive|swim|run|shop|dance|ride|read|walk|play|eat|help|watch|work|learn|do|travel|listen|talk|visit|wait|buy|spend|go|study))\b/dgi,m=>m[1].slice(3).replace(/^(?:swim|run|shop)$/i,v=>v+v.at(-1)).replace(/e$/i,'')+'ing']);
export const allow=pair('F','allow','受詞後接 to + 原形動詞。',
 [/\b(?:encourag(?:e|es|ed)|allow(?:s|ed)?|enable(?:s|d)?|remind(?:s|ed)?|ask(?:s|ed)?|persuad(?:e|es|ed)) (?:us|them|me|him|her|you|students|people|children|teachers) (to [a-z]+)\b/gi,m=>m[1].slice(3)],
 [/\b(?:encourag(?:e|es|ed)|allow(?:s|ed)?|enable(?:s|d)?|remind(?:s|ed)?|asked) (?:us|them|me|him|her|you|students|people|visitors) (express|participate|practice|protect|reduce|improve|explore|keep|help|share|work|study|choose|leave|visit|take|learn|ask|use|go|read|join|watch|enter|stay|speak|arrive|bring)\b(?!\s+of\b)/dgi,m=>'to '+m[1]]);
export const divide=pair('P','divide','分組使用 divide ... into。',
 [/\b(?:divide|divides|divided|dividing) [a-z ]{1,42} (into) (?=(?:different|several|small|two|three|four|groups)\b)/gi,'to'],
 [/\b(?:divide|divides|divided|dividing) (?:the |their )?(?:students|people|members|class) (to|in) (?:several |different |small |three |four |two )?groups\b/dgi,'into']);
export const respect=pair('P','respect','此處表示對某人事物的尊重，使用 respect for。',
 [/\b(?:respect) (for) (?=[a-z]+)/gi,'of'],
 [/\b(?:show|shows|showed|demonstrate|demonstrated) (?:their |our |his |her )?respect (of|on) (?=(?:local|the|different|other)\b)/dgi,'for']);
export const agreement=pair('N','agreement','each/every 後接單數可數名詞。',
 [/\b(?:every|each) (student|teacher|school|child|day|year|person|member|friend|group|question|lesson|book|rule|problem|activity|visitor|family|country)\b/gi,m=>({child:'children',person:'persons',activity:'activities',family:'families',country:'countries'})[m[1].toLowerCase()]||m[1]+'s'],
 [/\b(?:every|each) (students|teachers|persons|schools|days|years|classes|families|cities|children)\b(?!\s*['’])/dgi,m=>({children:'child',families:'family',cities:'city',classes:'class'})[m[1].toLowerCase()]||m[1].slice(0,-1)]);
export const best=pair('F','best','had better / would rather 後接原形動詞。',
 [/\b(?:had better|would rather) (go|do|study|stay|leave|work|help|read|write|take|choose|wait|try|make|use)\b/gi,m=>'to '+m[1]],
 [/\b(?:had better|would rather)(?: not)? (to (?:go|leave|study|stay|visit|help|buy|see|play|return|take|start|ask|wait|do|try|walk))\b/dgi,m=>m[1].slice(3)]);
export const worth=pair('F','worth','worth 後接動名詞。',
 [/\b(?:worth) (reading|watching|visiting|learning|trying|doing|seeing|considering|exploring|solving|saving|sharing)\b/gi,m=>'to '+({reading:'read',watching:'watch',visiting:'visit',learning:'learn',trying:'try',doing:'do',seeing:'see',considering:'consider',exploring:'explore',solving:'solve',saving:'save',sharing:'share'})[m[1].toLowerCase()]],
 [/\b(?:is|are|was|were) (?:well )?worth (to (?:read|watch|visit|discuss|keep|learn|try|do|see|consider|explore|solve|save|share))\b/dgi,m=>m[1].slice(3).replace(/(?<!e)e$/i,'')+'ing']);

// For people accustomed to an activity. Keep passive descriptions of
// a tool's purpose (e.g. 'is used to work') out of this detector.
const used=[/\b(?:I am|we are|they are|he is|she is|I was|we were|they were|he was|she was|I got|we got) used to (get up|go to school|take the bus|work from home|go to bed|(?:use|work|live|read|study|speak|play|eat|walk|ride|take|write)(?= (?:in|at|on|a|the|my|our|their|every|english|alone)\b))\b/dgi,
 m=>m[1].replace(/^\w+/,v=>v.replace(/^get$/i,'gett').replace(/e$/i,'')+'ing'),'F','used','人習慣做某事用 be used to V-ing，過去習慣則用 used to V。'];
export const detectors=[allow,divide,respect,avoid,best,worth,agreement].map(r=>r.detect).concat([used]);

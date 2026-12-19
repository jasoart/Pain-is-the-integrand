// Offline editorial audit. Run after "npm run build" and after each manual
// change to the bank or rule set. JSON goes to stdout, test logs to stderr.
//   node scripts/expand-paraphrases.mjs > candidates.json
//   node scripts/expand-paraphrases.mjs --report-only  # no release checks
// Nothing here edits an answer or grants credit for an unreviewed proposal.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';

const root=new URL('../',import.meta.url);
const reportOnly=process.argv.includes('--report-only');
if(process.argv.slice(2).some(arg=>arg!=='--report-only')){
  throw Error('Usage: node scripts/expand-paraphrases.mjs [--report-only]');
}

// Never promote a suggestion automatically. In particular, even an apparent
// synonym can change register, agency, temporal scope or collocation.
const rules={
  voice:[
    [/^Our teacher asked us to /,'We were asked by our teacher to '],
    [/^Our teacher (?:allows|permits) us to /,'We are allowed by our teacher to '],
    [/^My teacher gave me (two pieces of advice)\.$/,'I was given $1 by my teacher.'],
    [/^We can solve this problem /,'This problem can be solved by us '],
    [/^I sent my (younger|little) sister (an? [a-z]+ postcard) /,'My $1 sister received $2 from me '],
    [/^We will (cancel|call off) the picnic /,(_,verb)=>'The picnic will be '+(verb==='cancel'?'canceled':'called off')+' by us '],
    [/^Last month, our school set up a book exchange shelf /,'Last month, a book exchange shelf was set up by our school '],
    [/^Our school has installed three more drinking fountains /,'Three more drinking fountains have been installed by our school '],
    [/^It is difficult for (?:us|me) to /,s=>s.includes(' us ')?'We find it difficult to ':'I find it difficult to ']
  ],
  simpler:[
    [/\bparticipate in\b/,'take part in'],
    [/\bmade an error\b/,'made a mistake'],
    [/\b(?:utilize|make use of)\b/,'use'],
    [/\bpurchase new clothes\b/,'buy new clothes'],
    [/\bassist (?:us|them|me) in ([a-z]+ing)\b/,s=>s.replace('assist','help')],
    [/\ban opportunity to\b/,'a chance to'],
    [/\bthe opportunity to\b/,'the chance to'],
    [/\bfind it difficult to\b/,'find it hard to'],
    [/\bis difficult for\b/,'is hard for'],
    [/\bfrequently\b/,'often'],
    [/\bapproximately (?=\d)/,'about '],
    [/\bindividuals who\b/,'people who'],
    [/\bthe entire (campus|class|book|article)\b/,'the whole $1'],
    [/\b(we can|we should|they can|we must) ensure that /i,'$1 make sure that '],
    [/\bcommenced (work|working)\b/,'started $1']
  ],
  connector:[
    [/^Although /,'Even though '],
    [/^Even though /,'Though '],
    [/^In spite of /,'Despite '],
    [/^Besides (?=\w+ing )/,'In addition to '],
    [/^In addition to (?=\w+ing )/,'Besides '],
    [/^As soon as /,'The moment '],
    [/^Whenever /,'Each time '],
    [/^Each time /,'Every time '],
    [/^Therefore, /,'As a result, '],
    [/^For example, /,'For instance, '],
    [/^In order to /,'To '],
    [/^By (?=(?:watching|reading|listening|studying|working|using) [^,.]+, )/,'Through '],
    [/\baccording to their English (ability|proficiency)\b/,'based on their English $1'],
    [/\bwith the help of\b/,'with the aid of']
  ],
  order:[
    // Move only an introductory adjunct of one simple clause. Retain I
    // and proper names when capitalizing the newly initial subject.
    [/^(Yesterday(?: afternoon)?|Last (?:week|month|summer|year)|Every (?:morning|day|week|weekend|evening|month|year)), (?!.*\b(?:that|if|while|when|and|or|as|after|before|since|because|who|asked|told|promised|decided|said|watched|saw|to (?!a food bank))\b)([^.,:;!?]+)\.$/,
      (_,time,clause)=>clause[0].toUpperCase()+clause.slice(1)+' '+time.toLowerCase()+'.'],
    [/\b(has|had|have) (greatly|significantly) (improved|increased|decreased)\.$/,'$1 $3 $2.'],
    [/\b(has|had|have) already (left|finished|started|gone)\.$/,'$1 $2 already.'],
    [/\bimagination and creativity\b/,'creativity and imagination'],
    [/\b(?:culture and customs|culture and traditions)\b/,s=>s.split(' and ').reverse().join(' and ')],
    [/\blistening and speaking activities\b/,'speaking and listening activities'],
    [/\bclean and warm\b/,'warm and clean'],
    [/\bwhen and where\b/,'where and when'],
    [/\bschoolwork and club activities\b/,'club activities and schoolwork']
  ],
  nominalization:[
    [/\bdecided to (?=[a-z]+ )/,'made the decision to '],
    [/\bmade a decision to /,'decided to '],
    [/\bmade a promise to (?=(?:help|keep|teach|return|visit|go|join|take) )/,'promised to '],
    [/\bpromised to (?=(?:help|keep|teach|return|visit|go|join|take) )/,'made a promise to '],
    [/\bpromised (him|her|my friend) that /,'made a promise to $1 that '],
    [/\bmade an effort to /,'tried hard to '],
    [/\bexpressed (?:his|her|their) gratitude to /,'thanked '],
    [/\bapologized to (him|her|them|me) for /,'offered $1 an apology for '],
    [/\bhave difficulty (understanding|finding|reading|attending)\b/,(_,verb)=>'find it difficult to '+verb.slice(0,-3)],
    [/\bmade a suggestion\b/,'suggested an idea']
  ]
};

const bank=Object.fromEntries(files.map(k=>[k,readFileSync(new URL('bank/'+k+'.txt',root),'utf8')]));
const db=compile(bank,{validateAll:true});
const items=[...db.sets.flatMap(q=>q.items),...[...db.lessons.values()].map(l=>l.drill)];
const summary=Object.fromEntries(Object.keys(rules).map(k=>[k,{accepted:0,review:0,pending:0}]));
const review=[],clusters=new Map();
for(const item of items){
  const id=item.plan.id;
  const sources=[item.basic,item.advanced,item.alternative?.sentence,item.free.replace(/\[([^|\]]+)\|[^\]]+\]/g,'$1')];
  const seen=new Set();
  for(const source of sources.filter(Boolean)){
    for(const [dimension,variants] of Object.entries(rules)){
      if(dimension==='order'&&/\b(?:first|then|later|respectively|followed by)\b/i.test(source))continue;
      for(const [pattern,replacement] of variants){
        const match=pattern.exec(source);
        if(!match)continue;
        // One change at a time, so a failure has exactly one candidate cause.
        const sentence=source.replace(pattern,replacement);
        if(sentence===source||seen.has(sentence))continue;
        seen.add(sentence);
        const p=grade({items:[item]},[sentence]).parts[0];
        const count=summary[dimension];
        const proposal={id,zh:item.zh,source,sentence};
        // A corrected minimal sentence can be "same" even when a mark
        // was required. Such cases must still go to a human reviewer.
        if(p.marks.length||(!p.same&&!p.missing)){
          count.review++;
          review.push({...proposal,dimension,marks:p.marks.map(m=>({code:m.teacherCode,orig:m.orig,fix:m.fix,why:m.why}))});
        }else if(p.same){
          count.accepted++;
        }else{
          count.pending++;
          const from=match[0],to=sentence.slice(match.index,match.index+from.length+sentence.length-source.length);
          const key=JSON.stringify([dimension,from,to]);
          if(!clusters.has(key))clusters.set(key,{dimension,from,to,examples:[],questions:new Set()});
          const group=clusters.get(key);
          group.questions.add(id.replace(/:[12]$/,''));
          group.examples.push(proposal);
        }
      }
    }
  }
}

const suggestions={global:[],local:[]};
for(const {questions,...group} of clusters.values()){
  const structural=['voice','order'].includes(group.dimension);
  const scope=questions.size>=3&&!structural?'global':'local';
  suggestions[scope].push({...group,questionCount:questions.size,
    target:scope==='global'?'GLOBAL_SYN':structural?'skeleton':'slot'});
}
if(!reportOnly){
  // The release check includes the locked build, core sizes, scoped errors,
  // confusables, all standard answer pairs, writing drills and free slots.
  execFileSync('npm',['run','check'],{cwd:fileURLToPath(root),stdio:['ignore',2,2],
    env:{...process.env,npm_config_offline:'true'}});
}
console.log(JSON.stringify({gate:reportOnly?'skipped':'passed',
  requiresEditorialReview:true,summary,review,suggestions},null,2));

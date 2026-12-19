import {examInfo} from './exams.mjs';
import {makePlan} from './teacher-rules.mjs';
export const topics = { school:'校園教育', tech:'科技創意', local:'在地文化', world:'全球議題', life:'生活與承諾' };
export const levels = ['基礎','進階','挑戰'];
const groups = [...Object.keys(topics), 'source', 'exams'];
const swapFiles=[...Object.keys(topics),'other'].map(name=>name+'-swaps');
export const files = [...groups, 'lessons', 'guides', 'teaching', 'contrasts', 'free', 'more', ...swapFiles];
const lines = t => t.trim().split(/\r?\n/);
const norm = t => t.toLowerCase().replace(/[\s，。！？、'’\-]/g, '');
const searchTerms={
  mixed:'假設語氣 混合條件句',would:'假設語氣 與過去事實相反 第三類條件句',if:'假設語氣 條件句',modal:'助動詞',
  question:'名詞子句 間接問句',where:'關係子句 關係副詞',what:'間接問句 名詞子句',
  both:'not only but also 不僅而且 平行',part:'分詞構句',reduced:'分詞構句 簡化關係子句',
  until:'否定倒裝 not until',agreement:'主動詞一致',more:'雙重比較級',perfect:'現在完成式',
  with:'with o oc 附帶狀況',purpose:'so that in order to',time:'時間副詞子句'
};
export function compile(raw,{validateAll=false}={}) {
  const extra=new Map(),free=new Map();
  for(const line of lines(raw.more)){
    const [id,text,...rest]=line.split('|');
    const versions=extra.get(id)||[];
    if(rest.length||!text||!id||versions.includes(text))throw Error('增補譯法錯誤 '+id);
    versions.push(text);
    extra.set(id,versions);
  }
  for(const line of lines(raw.free)){
    const cut=line.indexOf('|'),id=line.slice(0,cut),sentence=line.slice(cut+1);
    if(cut<=0||free.has(id)||!sentence||/[|[\]]/.test(sentence.replace(/\[[^|[\]]+(?:\|[^|[\]]+)+\]/g,'')))
      throw Error('自由譯法格式錯誤 '+id);
    free.set(id,sentence);
  }
  // Each substitution belongs to one specific sentence and one exact span.
  const substitutions=new Map();
  for(const key of swapFiles)for(const line of lines(raw[key])){
    const [id,...rules]=line.split('|');
    if(!id||!rules.length||rules.length>4||substitutions.has(id))throw Error('替換資料格式錯誤 '+id);
    substitutions.set(id,rules);
  }
  const contrasts=new Map();
  for(const line of lines(raw.contrasts)){
    const [id,fix,original,code,tag,why,...extra]=line.split('|');
    if(!id||!fix||!original||fix===original||!code||!why||!tag||extra.length||contrasts.has(id))
      throw Error('錯例資料格式錯誤 '+id);
    contrasts.set(id,{original,fix,code,tag,why});
  }
  function prepare(item,id){
    const rules=substitutions.get(id);
    if(!rules)throw Error('缺少替換資料 '+id);
    substitutions.delete(id);
    const swaps=[];
    for(const rule of rules){
      const [from,to,...extra]=rule.split('>');
      const pos=item.basic.indexOf(from),end=pos+from.length;
      if(!from||!to||from===to||extra.length||pos<0||pos!==item.basic.lastIndexOf(from)||
          /[a-z0-9]/i.test(item.basic.charAt(pos-1)+item.basic.charAt(end))||
          swaps.some(s=>s.pos<end&&s.end>pos))throw Error('替換未對齊 '+id+' '+rule);
      swaps.push({from,to,pos,end});
    }
    item.swaps=swaps.sort((a,b)=>b.pos-a.pos);
    const contrast=contrasts.get(id);
    if(contrast){
      const {fix,original,tag}=contrast,pos=item.basic.indexOf(fix);
      if(!lessons.has(tag)||pos<0||pos!==item.basic.lastIndexOf(fix))throw Error('錯例未對齊 '+id);
      item.contrast={...contrast,pos,wrong:item.basic.replace(fix,()=>original)};
      contrasts.delete(id);
    }
    item.more=extra.get(id)||[];extra.delete(id);
    item.free=free.get(id);
    if(!free.delete(id))throw Error('缺少自由譯法 '+id);
    // Keep the public .plan API. Reading or grading one item never prepares
    // its neighbours, and serializing a question cannot trigger compilation.
    let plan;
    Object.defineProperty(item,'plan',{get:()=>plan??=makePlan(item,id)});
    if(validateAll)void item.plan;
  }
  function drill(quiz) {
    const [,before, good, bad, after] = quiz.match(/^(.*?)\[([^\]/]+)\/([^\]]+)\](.*)$/);
    return {before,good,bad,after,example:before+good+after};
  }
  const lessons=new Map(lines(raw.lessons).map(line=>{
    const [id,title,rule,a,b]=line.split('|');
    const quizzes=[drill(b||a),drill(a)];
    return [id,{id,title,rule,example:quizzes[1].example,quizzes}];
  }));
  const sets = [];
  const examCount=lines(raw.exams).length/3;
  function parse(s) {
    const [zh, en, advanced, id] = s.split('|');
    const parts = en.split('/').map(c=>c.trim());
    const chunks = zh.split('/');
    if(!lessons.has(id) || chunks.length !== parts.length) throw new Error('教材格式錯誤 '+zh);
    return {zh:chunks.join(''), basic:parts.join(' '), parts, chunks, advanced, lesson:lessons.get(id)};
  }
  // Keep teaching examples outside the numbered sets and the learner's history.
  for(const line of lines(raw.guides)){
    const [id,bad,fix,why,zh,en,advanced,...extra]=line.split('|');
    const lesson=lessons.get(id);
    if(!lesson||lesson.drill||extra.length||!bad||!fix||!why||!advanced||bad===fix)throw Error('考點補充格式錯誤 '+id);
    const example=parse([zh,en,advanced,id].join('|'));
    const start=example.basic.indexOf(fix);
    if(start<0||start!==example.basic.lastIndexOf(fix))throw Error('例句無法對齊 '+id);
    lesson.contrast={bad,fix,why};
    // A shallow copy avoids a circular lesson → exercise → lesson structure.
    lesson.drill={...example,lesson:{...lesson},practice:true};
    prepare(lesson.drill,'drill:'+id);
  }
  if([...lessons.values()].some(l=>!l.drill))throw Error('缺少單句練習');
  const teaching=new Map();
  for(const line of lines(raw.teaching)){
    const [id,a,b,first,second,...extra]=line.split('|');
    if(!a||!b||!first||!second||extra.length||teaching.has(id))throw Error('解題資料格式錯誤 '+id);
    teaching.set(id,{phrases:[a,b],notes:[first,second]});
  }
  for (const key of groups) {
    const data = lines(raw[key]);
    if(data.length%3)throw new Error('題組缺行 '+key);
    for (let i=0; i<data.length; i+=3) {
      const source=key==='source', actual=key==='exams', n=i/3;
      // Legacy mocks were arranged in blocks of eight per level. New titles
      // carry an explicit difficulty so they can be appended without renumbering.
      const header=data[i].split('|');
      const [year,topic,title]=actual?header:[0,source?'life':key,header[0]];
      const legacyLevel=n<48?levels[Math.floor(n/8)%levels.length]:undefined;
      const level=actual?'歷屆':source?'進階':header[1]??legacyLevel;
      if(!title||header.length>(actual?3:source?1:2)||(!actual&&!levels.includes(level)))
        throw Error('題組標題或難度錯誤 '+data[i]);
      const q={id:actual?'exam'+year:key+n,title,source,topic,year:Number(year),level,
        items:[parse(data[i+1]),parse(data[i+2])]};
      // A substitution is approved only within this one complete sentence.
      q.items.forEach((item,j)=>{
        const guide=teaching.get(q.id);
        const [from,to,...extra]=(guide?.phrases[j]||'').split('>');
        const pos=item.basic.indexOf(from);
        if(!from||!to||extra.length||pos<0||pos!==item.basic.lastIndexOf(from)||from===to||
          /[a-z]/i.test(item.basic.charAt(pos-1)+item.basic.charAt(pos+from.length)))throw Error('替換未對齊 '+q.id+' '+j);
        item.alternative={from,to,sentence:item.basic.replace(from,()=>to)};
        item.note=guide.notes[j];
      });
      teaching.delete(q.id);
      if(actual){
        q.exam=examInfo(q.year);
        q.items.forEach((item,index)=>Object.assign(item,{year:q.year,index}));
      }
      q.items.forEach((item,j)=>prepare(item,q.id+':'+(j+1)));
      q.kind=source?'source':actual?'exam':'mock';
      q.featured=q.kind==='mock'&&n>=48&&n<=50;
      q.label=source?'原檔示例':actual?year+' 學測原題':'仿擬題';
      q.search = norm([q.title,topics[q.topic],q.level,q.label,actual?'歷屆原題 '+year+'學年度':'',
        ...q.items.flatMap(x=>[x.zh,x.basic,x.advanced,x.alternative.to,x.lesson.title,x.lesson.rule,x.note||'',searchTerms[x.lesson.id]||''])].join(' '));
      // Keep the original 120 mock pairs and two source examples at #001–122.
      const order=n*5+Object.keys(topics).indexOf(topic);
      q.no=1+(source?120+n:actual?122+n:order<120?order:order+2+examCount);
      sets.push(q);
    }
  }
  if(teaching.size)throw Error('解題資料題號不存在');
  if(extra.size)throw Error('未知增補譯法');
  if(free.size)throw Error('自由譯法題號不存在');
  if(contrasts.size)throw Error('錯例題號不存在');
  if(substitutions.size)throw Error('替換題號不存在');
  sets.sort((a,b)=>a.no-b.no);
  return {sets, lessons, byId:new Map(sets.map(q=>[q.id,q]))};
}
export function filterSets(sets, query, topic, level, state, records, kind='') {
  const terms = query.toLowerCase().trim().split(/\s+/).map(norm);
  const no=/^#?\d{1,3}$/.test(query.trim())?Number(query.trim().replace('#','')):0;
  const year=no && !query.trim().startsWith('#') && !['mock','featured'].includes(kind) && sets.some(x=>x.year===no);
  return sets.filter(q=> (!kind||kind===q.kind||(kind==='featured'&&q.featured)) && (!topic||topic===q.topic) && (!level||level===q.level) &&
    (!state || (state==='new'?!records[q.id]?.done:!!records[q.id]?.[state])) && (no?(year?q.year===no:q.no===no):terms.every(w=>q.search.includes(w))));
}

// Sparse, local BM25 index. Build only on first use or after a note edit.
function tokens(text) {
  const out=[];
  for(const part of text.toLowerCase().match(/[a-z0-9']+|[\u3400-\u9fff]+/g)||[]){
    if(/^[a-z0-9']/.test(part)){out.push(part);continue}
    for(let i=0;i<part.length;i++){
      out.push(part[i]);
      if(i+1<part.length) out.push(part.slice(i,i+2));
    }
  }
  return out;
}
export function createIndex(docs) {
  const posts=new Map(), lens=[];
  let avg=1;
  function append(d,i) {
    const words=tokens(d.title+' '+d.title+' '+d.text);
    lens.push(words.length);
    for(const w of words){
      if(!posts.has(w)) posts.set(w, new Map());
      const row=posts.get(w);
      row.set(i,(row.get(i)||0)+1);
    }
  }
  function build(limit=Infinity) {
    const end=Math.min(docs.length,lens.length+limit);
    while(lens.length<end)append(docs[lens.length],lens.length);
    if(end!==docs.length)return false;
    avg=lens.reduce((a,b)=>a+b,0)/lens.length||1;
    return true;
  }
  function search(q,k=4){
    const score=new Map(),matches=new Map();
    const all=[...new Set(tokens(q.slice(0,400)))];
    // Avoid returning dozens of documents just because they share one Han character.
    const strong=all.filter(w=>w.length>1 && !['the','of','to','in','and','on','at','for','an','is','be'].includes(w));
    const terms=strong.length?strong:all;
    for(const w of terms) {
      const row=posts.get(w);
      if(!row)continue;
      const idf=Math.log(1+(docs.length-row.size+.5)/(row.size+.5));
      for(const [i,f] of row) {
        matches.set(i,(matches.get(i)||0)+1);
        score.set(i,(score.get(i)||0)+idf*f*2.2/(f+1.2*(.25+.75*lens[i]/avg)));
      }
    }
    const threshold=Math.max(1,Math.ceil(terms.length*.55));
    const exact=q.trim().toLowerCase();
    for(const [i,n] of score){
      if(matches.get(i)<threshold)score.delete(i);
      else if((docs[i].title+' '+docs[i].text).toLowerCase().includes(exact))score.set(i,n+50);
    }
    return [...score].sort((a,b)=>b[1]-a[1]).slice(0,k).map(([i])=>docs[i]);
  }
  return {build,search};
}
export function indexSearch(docs){
  const index=createIndex(docs);index.build();return index.search;
}

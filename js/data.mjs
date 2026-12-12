export const topics = { school:'校園教育', tech:'科技創意', local:'在地文化', world:'全球議題', life:'生活與承諾' };
export const levels = ['基礎','進階','挑戰'];
export const files = [...Object.keys(topics), 'source', 'lessons'];
const lines = t => t.trim().split(/\r?\n/);
const norm = t => t.toLowerCase().replace(/[\s，。！？、'’\-]/g, '');
export function compile(raw) {
  const lessons = new Map(lines(raw.lessons).map(line => {
    const [id, title, rule, quiz] = line.split('|');
    const [,before, good, bad, after] = quiz.match(/^(.*?)\[([^\]/]+)\/([^\]]+)\](.*)$/);
    return [id,{id,title,rule,before,good,bad,after,example:before+good+after}];
  }));
  const sets = [];
  function parse(s) {
    const [zh, en, advanced, id] = s.split('|');
    const parts = en.split('/').map(c=>c.trim());
    const chunks = zh.split('/');
    if(!lessons.has(id) || chunks.length !== parts.length) throw new Error('教材格式錯誤 '+zh);
    return {zh:chunks.join(''), basic:parts.join(' '), parts, chunks, advanced, lesson:lessons.get(id)};
  }
  for (const topic of files.slice(0,-1)) {
    const data = lines(raw[topic]);
    for (let i=0; i<data.length; i+=3) {
      const source = topic==='source', n=i/3;
      const q={id:topic+n,title:data[i],source,topic:source?'life':topic,
        level:levels[source?1:Math.floor(n/8)],items:[parse(data[i+1]),parse(data[i+2])]};
      q.search = norm([q.title,topics[q.topic],q.level,source?'原檔示例':'仿擬題',
        ...q.items.flatMap(x=>[x.zh,x.basic,x.advanced,x.lesson.title,x.lesson.rule])].join(' '));
      sets.push(q);
    }
  }
  // Interleave contexts without changing IDs when the order changes.
  const rank=q=>q.source?10000+Number(q.id.slice(6)):Number(q.id.slice(q.topic.length))*5+Object.keys(topics).indexOf(q.topic);
  sets.sort((a,b)=>rank(a)-rank(b)).forEach((q,i)=>{q.no=i+1});
  return {sets, lessons, byId:new Map(sets.map(q=>[q.id,q]))};
}
export function filterSets(sets, query, topic, level, state, records) {
  const terms = query.toLowerCase().trim().split(/\s+/).map(norm);
  return sets.filter(q=> (!topic||topic===q.topic) && (!level||level===q.level) &&
    (!state || (state==='new'?!records[q.id]?.done:!!records[q.id]?.[state])) && terms.every(w=>q.search.includes(w)));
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
export function indexSearch(docs) {
  const posts=new Map(), lens=[];
  for(const [i,d] of docs.entries()) {
    const words=tokens(d.title+' '+d.title+' '+d.text);
    lens.push(words.length);
    for(const w of words){
      if(!posts.has(w)) posts.set(w, new Map());
      const row=posts.get(w);
      row.set(i,(row.get(i)||0)+1);
    }
  }
  const avg=lens.reduce((a,b)=>a+b,0)/lens.length||1;
  return (q,k=4)=>{
    const score=new Map();
    for(const w of new Set(tokens(q.slice(0,400)))) {
      const row=posts.get(w);
      if(!row)continue;
      const idf=Math.log(1+(docs.length-row.size+.5)/(row.size+.5));
      for(const [i,f] of row) score.set(i,(score.get(i)||0)+idf*f*2.2/(f+1.2*(.25+.75*lens[i]/avg))*(w.length===1?.22:1));
    }
    return [...score].sort((a,b)=>b[1]-a[1]).slice(0,k).map(([i])=>docs[i]);
  };
}
export function readChoice(value,n) {
  const text=String(value).trim();
  return /^[1-3]$/.test(text) && +text<=n ? +text-1 : -1;
}

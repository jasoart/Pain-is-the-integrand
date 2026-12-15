import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files,filterSets,topics} from '../js/data.mjs';
import {grade,liveIssue} from '../js/grade.mjs';
import {cleanSamples,fit,feedback,prioritize} from '../js/learning.mjs';
import {analysis,examStrip,references} from '../js/feedback.mjs';
import {cleanRecords} from '../js/store.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const db=compile(Object.fromEntries(files.map(f=>[f,read('bank/'+f+'.txt')])));
const exam=year=>db.byId.get('exam'+year);
const basic=q=>q.items.map(x=>x.basic);
const q=exam(115);
const search=(query,kind)=>filterSets(db.sets,query,'','','',{},kind);

test('stable old IDs, display numbers and distinct exam searches',()=>{
  db.sets.forEach((s,i)=>assert.equal(s.no,i+1));
  db.sets.filter(s=>s.kind==='mock').forEach((s,i)=>{
    assert.equal(s.id,Object.keys(topics)[i%5]+Math.floor(i/5));
    assert.equal(s.no,i<120?i+1:i+7);
    const level=i<240?Math.floor(i/40)%3:Math.floor((i-240)/5);
    assert.equal(s.level,['基礎','進階','挑戰'][level]);
  });
  assert.deepEqual(db.sets.slice(120,122).map(s=>s.id),['source0','source1']);
  assert.deepEqual(search('','exam').map(s=>s.year),[115,114,113,112]);
  assert.equal(search('','mock').length,255);
  for(let y=112;y<=115;y++){
    assert.deepEqual(search(String(y)),[exam(y)]);
    assert.deepEqual(search('#'+y),[db.sets[y-1]]);
    assert.equal(search(y+'學年度')[0],exam(y));
    assert.equal(exam(y).items.length,2);
    for(const key of ['paper','rubric']){
      const u=new URL(exam(y).exam[key]);
      assert.equal(u.hostname,'www.ceec.edu.tw');
      assert.ok(decodeURI(u.pathname).includes(y+'學'));
    }
    assert.ok(exam(y).items.every(i=>i.note&&i.year===y));
  }
  assert.deepEqual(q.items.map(i=>i.zh),[
    '現在越來越多高中英文老師已經增加在課堂上使用英文的百分比。',
    '他們將學生依英語能力分成不同組別，進行多樣的聽、說活動。']);
});

test('115 accepted wording combinations score without manual checks',()=>{
  for(const opening of ['Now','Nowadays'])for(const use of ['English use','using English'])
  for(const ability of ['ability','proficiency'])for(const variety of ['various','diverse','a variety of']){
    const r=grade(q,[
      opening+', more and more senior high school English teachers have increased the percentage of '+use+' in class.',
      'They divide students into different groups based on their English '+ability+' and conduct '+variety+' listening and speaking activities.'
    ]);
    assert.equal(r.score,8);
  }
});
test('112–114 meaning-preserving rewrites including British spelling',()=>{
  const answers=[
    ['History has repeatedly proven that war can lead to extremely horrible disasters.',
      'Avoiding conflicts and ensuring world peace should be the goal all human beings pursue.'],
    ['During election season, politicians can always be seen visiting well-known temples across the country.',
      'In addition to praying for favourable election results, they also hope to show their respect for local culture and customs.'],
    ['Human imagination and creativity are the strongest driving force for technological advancement.',
      'Fantastic things which once appeared in sci-fi films are now becoming real one by one.']
  ];
  answers.forEach((a,i)=>assert.equal(grade(exam(i+112),a).score,8));
});
test('past exam corrections point at the exact span and restore the intended construction',()=>{
  for(const [year,index,from,to,tag] of [
    [115,0,'have increased','increased','perfect'],[115,0,'have increased','has increased','agreement'],
    [115,1,'into','to','divide'],[115,1,'listening and speaking','listen and speak','parallel'],
    [114,0,'greatest','most greatest','super'],[114,1,'appeared','appear','past'],[114,1,'becoming','become','progressive'],
    [113,0,'visit','to visit','sight'],[113,1,'respect for','respect of','respect'],
    [112,0,'cause','cause to','cause'],[112,1,'ensuring','ensure','parallel']
  ]){
    const s=exam(year),a=basic(s);
    a[index]=a[index].replace(from,to);
    const r=grade(s,a),p=r.parts[index];
    assert.equal(r.score,7.5,a[index]);
    assert.equal(p.minimal,s.items[index].basic);
    const [m]=p.marks;
    assert.equal(m.tag,tag);
    assert.equal(p.text.slice(m.pos,m.pos+m.orig.length),m.orig);
    assert.equal(m.cost,.5);
    assert.ok(m.why&&m.code&&db.lessons.has(m.tag));
  }
});
test('capitalization and punctuation each count once over both sentences',()=>{
  const a=basic(q).map(s=>s[0].toLowerCase()+s.slice(1,-1));
  const r=grade(q,a);
  assert.equal(r.score,7);
  assert.deepEqual(r.parts.map(p=>p.minimal),basic(q));
  assert.deepEqual(r.parts.map(p=>p.deduction),[1,0]);
  assert.ok(r.parts[1].marks.every(m=>m.repeat));
  const recheck=grade(q,a,{'0e0':'ok','0e1':'ok'});
  assert.deepEqual(recheck.parts.map(p=>p.deduction),[0,1]);
  assert.equal(grade(q,['students has a book','they have it'],{'0z':'miss'}).parts[1].deduction,1);
});
test('floor and repeated spelling give auditable totals, never extra negative points',()=>{
  const first='studens recieve seperate advices becuase thier shcool libary goverment tommorow knowed alot';
  const r=grade(q,[first,'They miss the shcool.']);
  assert.ok(r.parts[0].minimal.startsWith('Students receive separate advice'));
  assert.equal(r.parts[0].deduction,4);
  assert.equal(r.parts[0].marks.reduce((n,m)=>n+m.cost,0),4);
  assert.ok(r.parts[0].marks.some(m=>m.capped));
  assert.ok(r.parts[1].marks.find(m=>m.orig==='shcool').repeat);
});
test('no out-of-context penalties for valid constructions',()=>{
  for(const s of ['The number of students has increased.','The number of teachers has increased.',
    'The book is used to teach English.','They are used to walking home.',
    'A number of visitors have arrived.','They will be ready to help.',
    'If I had known, I would have told you.', 'They enjoy swimming at the beach.']){
    assert.deepEqual(grade(q,[s,'']).parts[0].marks,[],s);
  }
});
test('new checks keep distinct gerunds, participles and plural corrections',()=>{
  for(const [s,expected] of [
    ['They enjoy to swim.','They enjoy swimming.'],['We have wrote it down.','We have written it down.'],
    ['I am used to live in a city.','I am used to living in a city.'],
    ['The number of students have risen.','The number of students has risen.'],
    ['They offer various activity.','They offer various activities.'],
    ['They can causes trouble.','They can cause trouble.'],['She speaks english.','She speaks English.']
  ])assert.equal(grade(q,[s,'']).parts[0].minimal,expected,s);
});
test('uncertain, contradictory and incomplete answers never get automatic full marks',()=>{
  for(const [i,from,to] of [[0,'have increased','have not increased'],[0,'increased','reduced'],[0,'English teachers','English students'],[1,'and speaking',''],[1,'different','identical'],[1,'They','The students'],[1,'groups','groups 甲']]){
    const a=basic(q);a[i]=a[i].replace(from,to);
    const r=grade(q,a);assert.equal(r.score,null);assert.ok(r.missing>0);
  }
  const p=grade(q,[basic(q)[0].replace('have increased','have not increased'),'']).parts[0];
  assert.ok(p.checks.some(c=>c.code==='M3'));
});

test('personal model learns only from a confirmed choice and undo restores the prior',()=>{
  const r=grade(q,['I will not do this.',basic(q)[1]]),part=r.parts[0],check=part.checks[0];
  const prediction=rows=>fit(rows)(q.items[0],part,check);
  const ok=feedback([],q,0,part,check,'ok'),miss=feedback(ok,q,0,part,check,'miss');
  assert.equal(miss.length,1);
  assert.ok(prediction(ok)<prediction([])&&prediction([])<prediction(miss));
  assert.deepEqual(feedback(miss,q,0,part,check,''),[]);
  assert.doesNotMatch(JSON.stringify(ok),/I will|English|teachers/);
  assert.deepEqual(cleanSamples([{key:'bad',x:[1],y:1},...miss]),miss);
  assert.equal(cleanSamples(Array(900).fill(ok[0])).length,240);
  const before=r.parts.flatMap(p=>p.checks.map(c=>c.id)).sort();
  prioritize(r,q,fit(miss));
  assert.deepEqual(r.parts.flatMap(p=>p.checks.map(c=>c.id)).sort(),before);
  assert.equal(r.score,null);
  assert.ok(r.parts.flatMap(p=>p.checks).every(c=>c.state===''&&c.cost===0));
});
test('review and reference HTML keeps student text escaped and exposes the correct official links',()=>{
  const r=grade(q,['<img src=x> "Hello".',basic(q)[1]]);
  const html=analysis(r.parts[0],0,{});
  assert.ok(html.includes('&lt;img'));assert.doesNotMatch(html,/<img/);
  for(const s of search('','exam')){
    const refs=references(s);
    assert.match(refs,/穩健版/);assert.match(refs,/進階版/);assert.match(refs,/解題重點/);
    assert.ok(refs.includes(s.exam.rubric+'#page=2'));
    assert.ok(refs.includes(s.exam.paper+'#page=12'));
    assert.ok(examStrip(db.sets,s,{}).includes('#exam-'+s.year));
  }
});
test('backups validate new choices and lesson counts',()=>{
  const entry={a:basic(q),choices:{'0utense':'miss','1uextra':'ok'},errors:[['perfect',1],['evil',2],['form',-1],['agree',1000],null]};
  const rec=cleanRecords({exam115:{last:entry}},db).exam115;
  assert.deepEqual(rec.last.choices,entry.choices);
  assert.deepEqual(rec.last.errors,[['perfect',1]]);
});
test('cache manifest includes every imported local module',()=>{
  const sw=read('sw.js');
  for(const [,file] of sw.matchAll(/'(js\/[^']+\.mjs)'/g)){
    for(const [,dep] of read(file).matchAll(/(?:from |URL\()'\.\/([^']+\.mjs)'/g))
      assert.ok(sw.includes("'js/"+dep+"'"),dep);
  }
});

test('live assistance defers an unfinished word and never gives a premature punctuation reminder',()=>{
  assert.equal(liveIssue(q.items[0],'My shcool'),null);
  assert.equal(liveIssue(q.items[0],'My shcool ' ).code,'S1');
  assert.equal(liveIssue(q.items[0],'They should to go').code,'V1');
  assert.equal(liveIssue(q.items[0],'They should go '),null);
  for(const s of db.sets)for(const x of s.items){
    assert.equal(liveIssue(x,x.basic),null);
    assert.equal(liveIssue(x,x.advanced),null);
  }
});

test('partially matching phrases get a precise, reversible qualifier check',()=>{
  for(const [year,i,omit,label,tag] of [
    [112,0,'extremely ','極為','degree'],[112,0,'time and again ','一再','sequence'],
    [112,1,'all ','所有人類','strategy'],[113,1,' and customs','習俗','parallel'],
    [114,0,'greatest ','最大','super'],[114,1,' one by one','逐一','sequence'],
    [115,0,'more and more ','越來越多','number'],[115,1,'and speaking ','聽、說','parallel'],
    [115,1,'various ','多樣','few']
  ]){
    const s=exam(year),a=basic(s);a[i]=a[i].replace(omit,'');
    const r=grade(s,a);
    assert.equal(r.score,null,label);
    const c=r.parts[i].checks.find(x=>x.desc.includes(label));
    assert.ok(c,label);assert.equal(c.tag,tag);assert.ok(db.lessons.has(c.tag));
    assert.equal(c.cost,0);
    assert.equal(grade(s,a,{[c.id]:'ok'}).score,8);
    const confirmed=grade(s,a,{[c.id]:'miss'});
    assert.equal(confirmed.score,7.5);assert.equal(confirmed.tags[0],tag);
  }
});

test('every full-credit CEEC alternative from the four published answer keys scores four points',()=>{
  const official=db.sets.filter(q=>q.exam).flatMap(q=>q.items);
  assert.equal(official.length,8);
  assert.equal(official.reduce((sum,item)=>sum+item.official.answers.length,0),136);
  for(const item of official){
    for(const answer of item.official.answers){
      assert.equal(grade({items:[item]},[answer]).score,4,answer);
    }
  }
});

test('two omitted qualifiers get distinct, reversible checks',()=>{
  const item=db.byId.get('source1').items[0];
  const text=item.basic.replace(/^Sometimes we/,'We').replace(' just ',' ');
  const p=grade({items:[item]},[text]).parts[0];
  assert.equal(p.score,null);
  assert.deepEqual(p.checks.map(c=>c.desc),['核對「有時」','核對「只有／僅」']);
  const choices=Object.fromEntries(p.checks.map(c=>[c.id,'miss']));
  assert.equal(grade({items:[item]},[text],choices).score,3);
});

test('sentence-initial and proper noun capitalization have distinct deductions',()=>{
  const answers=basic(q).map(s=>s[0].toLowerCase()+s.slice(1).replaceAll('English','english'));
  const r=grade(q,answers);
  assert.equal(r.score,7);
  assert.deepEqual(r.parts.map(p=>p.deduction),[1,0]);
});

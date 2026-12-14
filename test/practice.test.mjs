import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,files} from '../js/data.mjs';
import {grade} from '../js/grade.mjs';
import {analysis,markedAnswer,references} from '../js/feedback.mjs';
import {goalValue,goalView,progressView,hintView,pending,sameAnswers,worksheet} from '../js/practice.mjs';
import {stats,cleanRecords} from '../js/store.mjs';
import {timeline} from '../js/insights.mjs';

const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const db=compile(Object.fromEntries(files.map(key=>[key,read('bank/'+key+'.txt')])));
const school=db.byId.get('school0'),exam=db.byId.get('exam115');
const sample=school.items.map(i=>i.basic);

test('goal progress counts distinct complete sets and uses local calendar days',()=>{
  const when=Date.now(),r={done:true,last:{when,a:sample,score:8}};
  const records={school0:r,tech0:{last:{...r.last,a:['Test.','']}}};
  const s=stats(records);
  assert.equal(s.today,1);
  assert.equal(goalValue(10),10);
  for(const v of [0,11,'1',NaN,[],null])assert.equal(goalValue(v),3);
  assert.match(goalView(s.today,1),/今日達標/);
  const week=progressView(db,timeline([],records,db),s);
  assert.equal((week.match(/class="studied"/g)||[]).length,1);
  assert.equal((week.match(/aria-label="[^"]+月 [^"]+日/g)||[]).length,7);
});

test('pending and same-answer state survive a backup without mistaking zero for a missing score',()=>{
  const history={school0:{last:{a:sample,score:null,autoAdded:true}}};
  const saved=cleanRecords(history,db).school0;
  assert.ok(pending(saved)&&saved.last.autoAdded);
  assert.ok(sameAnswers(sample,saved.last));
  assert.ok(!sameAnswers(['Newer draft.',''],saved.last));
  saved.last.score=0;
  assert.ok(!pending(saved)&&!pending({})&&!pending());
});

test('each prompt supports source chunks, a first phrase and a post-answer recall exercise',()=>{
  for(const q of db.sets){
    const html=references(q);
    for(const [i,item] of q.items.entries()){
      assert.equal(hintView(item,i,0),'');
      const first=hintView(item,i,1),second=hintView(item,i,2);
      for(const part of item.chunks)assert.ok(first.includes(part));
      assert.ok(!first.includes(item.basic)&&!second.includes(item.basic));
      assert.ok(second.includes(item.parts[0]));
      assert.ok(html.includes('按意群練習回想'));
    }
  }
});

test('a blank worksheet contains only selected public prompts',()=>{
  const html=worksheet([{...exam,notes:['PRIVATE'],draft:{a:['DRAFT']}}]);
  assert.ok(html.includes('#123')&&html.includes('115 學測原題'));
  for(const x of exam.items){
    assert.ok(html.includes(x.zh));
    assert.ok(!html.includes(x.basic)&&!html.includes(x.advanced));
  }
  assert.doesNotMatch(html,/PRIVATE|DRAFT|共享書架/);
  assert.equal((html.match(/<i>/g)||[]).length,6);
});

test('context-specific phrasing is accepted while missing subject relatives require a check',()=>{
  const r=grade(school,['Last month, our school set up a shared bookshelf at the entrance to the library.',
    'Students can leave books they have read and take one they are interested in.']);
  assert.equal(r.score,8);
  const gap=grade(school,['',sample[1].replace('that interests','interests')]);
  assert.equal(gap.score,null);
  assert.match(gap.parts[1].checks[0].detail,/主詞/);
  assert.equal(gap.parts[1].checks[0].teacherCode,'STR');
  const wrong=grade(school,[sample[0],sample[1].replace('interests','interest')]);
  assert.equal(wrong.score,7.5);
  assert.equal(wrong.parts[1].minimal,sample[1]);
  assert.equal(grade(school,[sample[0].replace('set up','did not set up'),sample[1]]).score,null);
});

test('minimal edits are highlighted only when actually charged and stay escaped',()=>{
  const bad=sample[0].replace('school','shcool');
  const p=grade(school,[bad,'']).parts[0];
  assert.match(markedAnswer(p),/<mark>shcool<\/mark>/);
  const retained=grade(school,[bad,''],{[p.marks[0].id]:'ok'}).parts[0];
  assert.doesNotMatch(markedAnswer(retained),/<mark>/);
  const html=analysis(grade(school,['<em>test</em>','']).parts[0],0,school.items[0]);
  assert.ok(html.includes('&lt;em&gt;')&&!html.includes('<em>'));
  assert.ok(html.includes(school.items[0].zh)&&html.includes('keepSentence'));
});

test('past-paper variants retain tense, agreement and coordinated activity names',()=>{
  const a=['More and more high school English teachers have increased the percentage of class time they spend speaking English.',
    'They group their students by English proficiency and conduct a variety of listening and speaking activities.'];
  assert.equal(grade(exam,a).score,8);
  const r=grade(exam,[a[0].replace('teachers','teacher'),a[1].replace('speaking','speak')]);
  assert.equal(r.score,7);
  assert.deepEqual(r.parts.map(p=>p.minimal),a);
});

test('Pages entry points and service worker use one complete versioned local release',()=>{
  const sw=read('sw.js'),page=read('index.html');
  const manifest=JSON.parse(read('app.webmanifest'));
  const stamp=sw.match(/VERSION=PREFIX\+'([0-9a-f]{12})'/)[1];
  for(const f of ['style.css','release.mjs']){
    assert.ok(page.includes(f+'?v='+stamp));
    assert.ok(sw.includes("'"+f+"'"));
  }
  assert.equal(manifest.scope,'./');
  assert.ok(sw.includes("'app.webmanifest'")&&sw.includes("'"+manifest.icons[0].src+"'"));
  assert.equal(manifest.start_url,'./#practice');
  assert.doesNotMatch(read('release.mjs'),/from\s*['"]\.\/.+\.mjs['"]/);
});

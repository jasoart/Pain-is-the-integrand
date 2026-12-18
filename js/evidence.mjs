// Keep open-ended estimates separate from the confirmed record. A matched token
// is evidence, never a proof that the learner used it in the right role.
import {scoreFor} from './teacher-rules.mjs';

const grammar=new Set('the a an this these those that and or of to for at by on in from with as it its his her our their my your i we me they he she them us you who which what there am is are was were be been being do does did have has had can could may might must will would should shall'.split(' '));
const content=w=>!grammar.has(w);
const weight=w=>content(w)?3:1;

// Weighted longest common subsequence. One occurrence can support a reference
// word only once. Keep the gaps to explain omissions and changes in word order.
function align(ref,input,related){
  const width=input.length+1;
  const dp=new Uint16Array((ref.length+1)*width);
  const step=new Uint8Array(dp.length);
  let total=0;
  for(let i=1;i<=ref.length;i++){
    const word=ref[i-1],value=weight(word);
    total+=value;
    for(let j=1;j<width;j++){
      const at=i*width+j;
      const gain=word===input[j-1]?value:content(word)&&related[j-1].has(word)?2:0;
      const diagonal=dp[at-width-1]+gain;
      if(gain&&diagonal>=Math.max(dp[at-1],dp[at-width])){
        dp[at]=diagonal;step[at]=1;
      }else if(dp[at-1]>dp[at-width]){
        dp[at]=dp[at-1];step[at]=2;
      }else dp[at]=dp[at-width];
    }
  }
  const pairs=[];
  for(let i=ref.length,j=input.length;i&&j;){
    const move=step[i*width+j];
    if(move===1)pairs.push([--i,--j]);
    else if(move===2)j--;
    else i--;
  }
  return {pairs:pairs.reverse(),ref,rank:dp.at(-1)/(total+input.reduce((s,w)=>s+weight(w),0))};
}

export function compareTranslation(stable,references,relatedWords){
  const input=stable.split(' ').filter(Boolean);
  const related=input.map(relatedWords);
  let best;
  for(const sentence of references){
    const row=align(sentence.split(' '),input,related);
    if(!best||row.rank>best.rank)best=row;
  }
  const {ref,pairs}=best;
  const count=pairs.filter(([i])=>content(ref[i])).length;
  const expected=ref.filter(content).length,written=input.filter(content).length;
  const gaps=[];
  let a=0,b=0;
  for(const [i,j] of [...pairs,[ref.length,input.length]]){
    if(i>a||j>b)gaps.push({target:ref.slice(a,i).join(' '),actual:input.slice(b,j).join(' ')});
    a=i+1;b=j+1;
  }
  const matches=new Set(pairs.map(([i])=>i));
  const reordered=ref.filter((w,i)=>!matches.has(i)&&content(w)&&input.includes(w));
  const reversed=gaps.length===2&&gaps.every(g=>g.actual&&g.target)&&
    gaps[0].target===gaps[1].actual&&gaps[1].target===gaps[0].actual;
  const overlap=ref.filter(w=>content(w)&&input.includes(w)).length;
  const scrambled=expected>=3&&overlap>=expected*.8&&
    (count<=overlap*.65||(gaps.length>=4&&reordered.length>=3&&count<=overlap*.75));
  const fragment=expected>=3&&written<=expected*.35;
  const extra=written>Math.max(5,expected*1.8)&&count<.55*written;
  let limit=4,reason='';
  if(!written||(!count&&expected)){
    limit=0;reason='找不到能連到原題的主要內容詞。先對照動作和對象，若用了其他譯法，請逐段核對。';
  }else if(scrambled||extra||fragment||count<expected*.35){
    limit=1.5;
    reason=scrambled?'多個關鍵字順序不同。先核對誰做了什麼，再看是否用了被動或倒裝。':
      extra?'有大段文字無法對應原題，請檢查是否加譯或重複貼上。':
      '只找到部分原意，請先補齊主詞、動作與對象，再檢查時間和條件。';
  }
  let attention='';
  if(reversed)attention='「'+gaps[0].target+'」與「'+gaps[1].target+'」的位置互換。請核對動作的發出者和對象是否顛倒。';
  else if(reordered.length)attention='對照「'+reordered.slice(0,3).join('、')+'」的位置，確認修飾對象和語序。';
  const differences=pairs.filter(([i,j])=>ref[i]!==input[j]).map(([i,j])=>({target:ref[i],actual:input[j]}));
  return {limit,reason,attention,gaps,expected,count,differences};
}

export function estimatePart(part,evidence,estimatedKeys){
  if(!part.missing)return {estimate:part.score};
  let deduction=part.deduction;
  for(const c of part.checks){
    if(c.state)continue;
    // A broad chunk can have little literal overlap even when another complete
    // version explains the wording. Prefer that evidence over a keyword miss.
    const supported=c.broad&&evidence.count===evidence.expected&&!evidence.gaps.length;
    const major=c.majorEligible&&(c.omitted||(!c.coverage&&evidence.count<evidence.expected*.65));
    const cost=supported||c.repeat||(c.key&&estimatedKeys.has(c.key))?0:major?1:.5;
    c.estimateCost=Math.min(cost,4-deduction);
    deduction+=c.estimateCost;
    if(c.key&&c.estimateCost)estimatedKeys.add(c.key);
  }
  const override=part.checks.some(c=>c.state==='ok'&&Number.isInteger(c.chunk));
  const limit=override?4:evidence.limit;
  const estimate=Math.min(limit,scoreFor(deduction,part.severe));
  const estimateNote=limit<4?
    evidence.reason+(limit===0?' 暫估 0 分。':' 暫以 1.5 分為上限。'):
    '已確認扣分 '+part.deduction+'，待核對項暫扣 '+(deduction-part.deduction)+'。';
  return {estimate,estimateNote};
}

// Only explain a grammatical contrast if the surrounding sentence aligns.
// Alternative wording remains reversible, even for a one-word difference.
export function contextCheck({gaps,differences,attention,limit}){
  if(attention||limit<4||gaps.length+differences.length!==1)return;
  const [{target,actual}]=[...gaps,...differences];
  const both=re=>re.test(target)&&(!actual||re.test(actual));
  const contrast=(code,tag,title,why)=>({code,tag,desc:'核對'+title,
    detail:(actual?'你用「'+actual+'」，':'')+'本題其中一種寫法在這裡用「'+target+'」。'+why});
  if(both(/^(?:a|an|the)$/))return contrast('A','article','冠詞',
    '單數可數名詞通常要有限定詞。首次提到可用 a 或 an，雙方都知道是哪一個時用 the。');
  if(both(/^(?:in|at|on|for|by|from|to|into|with|of|about|against|through)$/))
    return contrast('P','strategy','介系詞','先看前面的動詞或名詞，再判斷位置、方向或對象。若改用了另一組正確搭配，請保留。');
  if(both(/^(?:will|would|can|could|may|might|must|should)$/))
    return contrast('M','modal','情態助動詞','檢查原題表達的是可能、能力、意願還是義務，助動詞後接原形。');
  if(both(/^(?:is|are|am|was|were|have|has|had|been|be|do|does|did)$/))
    return contrast('T','agreement','動詞與時態','找出主詞的單複數，並查看動作發生的時間。完成式用 have 的適當形式加過去分詞。');
  if(/^[a-z]+$/.test(target)&&/^[a-z]+$/.test(actual)&&
    ([actual+'s',actual+'es'].includes(target)||[target+'s',target+'es'].includes(actual)))
    return contrast('F','agreement','字尾變化','若是可數名詞，要看數量。若是一般動詞，現在簡單式第三人稱單數才加 -s 或 -es。');
}

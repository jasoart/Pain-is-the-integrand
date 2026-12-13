import {readChoice} from './data.mjs';
import {readReview} from './inference.mjs';
let worker,pending,watchdog,idle,seq=0;
function refresh(){ai.onChange?.()}
function release(result){
  clearTimeout(watchdog);
  const job=pending;pending=null;
  if(job)job.resolve(result??job.fallback);
}
function stop(reason='已停止。繼續使用輕量模式。'){
  clearTimeout(idle);release();worker?.terminate();worker=null;seq++;
  ai.running=false;ai.ready=false;ai.message=reason;refresh();
}
function fail(){stop('無法載入或回應逾時，已切回輕量模式。')}
function rest(){
  clearTimeout(idle);idle=setTimeout(()=>stop('閒置五分鐘，已釋放模型。'),300000);
}
function start(size='0.5'){
  if(ai.running)return;
  if(!globalThis.navigator?.gpu || !globalThis.Worker || !globalThis.isSecureContext){
    ai.message='此環境無法使用 WebGPU 模型。所有題目和基本批改仍可使用。';refresh();return;
  }
  try{
    worker=new Worker(new URL('./model.mjs',import.meta.url),{type:'module'});
    ai.running=true;ai.size=size==='1.5'?'1.5':'0.5';ai.message='正在檢查 WebGPU 與模型…';refresh();
    const instance=worker;
    worker.onmessage=({data})=>{
      if(instance!==worker||data.seq!==seq)return;
      if(data.type==='error')return fail();
      if(data.type==='unsupported')return stop('裝置缺少 WebGPU 或 shader-f16。仍可使用離線批改。');
      if(data.type==='progress')ai.message='正在載入模型 '+Math.min(100,Math.max(0,Math.round(data.progress*100)))+'%';
      if(data.type==='ready'){
        ai.ready=true;ai.message='Qwen '+ai.size+'B 已就緒，閒置五分鐘後自動停止。';
        clearTimeout(watchdog);rest();
      }
      if(pending&&data.type===pending.type){
        release(data.type==='review'?readReview(data.answer,pending.count):readChoice(data.answer,pending.count));
        rest();
      }
      refresh();
    };
    worker.onerror=()=>{if(instance===worker)fail()};
    watchdog=setTimeout(fail,300000);
    worker.postMessage({type:'load',seq:++seq,size:ai.size});
  }catch{fail()}
}
function request(type,body,count,fallback){
  if(!ai.ready||pending)return Promise.resolve(fallback);
  clearTimeout(idle);
  return new Promise(resolve=>{
    pending={resolve,type,count,fallback};watchdog=setTimeout(fail,type==='review'?35000:14000);
    try {worker.postMessage({type,seq:++seq,...body})}catch{fail()}
  });
}
function rank(evidence) {
  if(!Array.isArray(evidence)||evidence.length<2||evidence.length>3)return Promise.resolve(-1);
  return request('rank',{evidence},evidence.length,-1);
}
function review(payload){
  const n=payload?.focus?.length;
  if(!Number.isInteger(n)||n<1||n>6)return Promise.resolve(null);
  return request('review',{payload},n,null);
}
export const ai={ready:false,running:false,message:'尚未載入。',start,stop,rank,review};

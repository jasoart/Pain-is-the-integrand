import {readChoice} from './data.mjs';
let worker,wait,watchdog,idle,seq=0;
function refresh(){ai.onChange?.()}
function release(value=-1){
  clearTimeout(watchdog);
  if(wait){wait(value);wait=null}
}
function stop(reason='已停止。繼續使用輕量模式。'){
  clearTimeout(idle);release();worker?.terminate();worker=null;seq++;
  ai.running=false;ai.ready=false;ai.message=reason;refresh();
}
function fail(){stop('無法載入或回應逾時，已切回輕量模式。')}
function rest(){
  clearTimeout(idle);idle=setTimeout(()=>stop('閒置五分鐘，已釋放模型。'),300000);
}
function start(){
  if(ai.running)return;
  if(!globalThis.navigator?.gpu || !globalThis.Worker || !globalThis.isSecureContext){
    ai.message='此環境無法使用 WebGPU 模型。所有題目和基本批改仍可使用。';refresh();return;
  }
  try{
    worker=new Worker(new URL('./model.mjs',import.meta.url),{type:'module'});
    ai.running=true;ai.message='正在檢查 WebGPU 與模型…';refresh();
    const instance=worker;
    worker.onmessage=({data})=>{
      if(instance!==worker)return;
      if(data.type==='error')return fail();
      if(data.type==='progress')ai.message='正在載入模型 '+Math.min(100,Math.max(0,Math.round(data.progress*100)))+'%';
      if(data.type==='ready'){ai.ready=true;ai.message='已就緒，閒置五分鐘後自動停止。';clearTimeout(watchdog);rest()}
      if(data.type==='choice'&&data.seq===seq){release(readChoice(data.answer,ai.limit));rest()}
      refresh();
    };
    worker.onerror=fail;watchdog=setTimeout(fail,240000);
    worker.postMessage({type:'load'});
  }catch{fail()}
}
function rank(evidence) {
  if(!ai.ready||wait||!Array.isArray(evidence)||evidence.length<2||evidence.length>3)return Promise.resolve(-1);
  clearTimeout(idle);
  return new Promise(resolve=>{
    wait=resolve;ai.limit=evidence.length;watchdog=setTimeout(fail,14000);
    try {worker.postMessage({type:'rank',seq:++seq,evidence})}catch{fail()}
  });
}
export const ai={ready:false,running:false,message:'尚未載入。',start,stop,rank};

// Loaded after opt-in only. The worker is the sole owner of model/GPU resources.
let worker, pending, timer, serial=0;
const unavailable='這個裝置無法使用 WebGPU 半精度運算，請用離線差異卡核對。';
const abort=()=>new DOMException('已停止本機複核。','AbortError');

export async function probe(){
  if(typeof Worker==='undefined'||globalThis.location?.protocol==='file:')return false;
  try{
    const adapter=await globalThis.navigator?.gpu?.requestAdapter();
    return !!adapter?.features.has('shader-f16')&&!adapter.isFallbackAdapter;
  }catch{return false}
}

function stop(error){
  serial++;
  clearTimeout(timer);
  worker?.terminate();
  worker=undefined;
  pending?.reject(error);
  pending=undefined;
}

export function release(){stop(abort())}
export async function clear(){
  release();
  if(!globalThis.caches)throw Error('這個瀏覽器無法管理模型快取。');
  return caches.delete('transformers-cache');
}
globalThis.addEventListener?.('pagehide',release);
globalThis.document?.addEventListener('visibilitychange',()=>{
  if(document.hidden)release();
});

function idle(){
  clearTimeout(timer);
  timer=setTimeout(()=>stop(Error('本機複核已閒置 90 秒，已釋放記憶體。')),90000);
}

function start(){
  const w=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
  w.onmessage=({data})=>{
    if(w!==worker||!pending||data.jobId!==pending.id)return;
    idle();
    if(data.progress)return pending.progress?.(data.progress);
    if(data.error)return stop(Error(data.error));
    pending.resolve(data.result);
    pending=undefined;
  };
  w.onerror=w.onmessageerror=()=>{
    if(w===worker)stop(Error('本機複核無法啟動，請改用差異卡。'));
  };
  return w;
}

export async function review({zh,basic,note,text,check},progress){
  // A newer request supersedes a previous one even during a hardware probe.
  if(pending)release();
  clearTimeout(timer);
  const id=++serial;
  const supported=await probe();
  if(id!==serial||globalThis.document?.hidden)throw abort();
  if(!supported){release();throw Error(unavailable)}
  const desktop=navigator.deviceMemory>=8&&!/Android|Mobile|iPad|iPhone/i.test(navigator.userAgent);
  worker??=start();
  return new Promise((resolve,reject)=>{
    pending={id,resolve,reject,progress};
    idle();
    try{worker.postMessage({jobId:id,desktop,input:{zh,basic,note,text,check}})}
    catch{stop(Error('無法讀取本題內容，請使用離線差異卡。'))}
  });
}

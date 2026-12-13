import {instructions,options,parseResult} from './model.mjs';
import {reviewRequest} from './inference.mjs';

let root,controller,epoch=0;
const jobs=new Set();
const refresh=()=>ai.onChange?.();
const release=session=>{try{session?.destroy()}catch{/* already destroyed */}};
function state(phase,message){
  Object.assign(ai,{phase,message,ready:phase==='ready',running:['checking','loading','ready'].includes(phase)});
  refresh();
}
function stop(message='已關閉 Gemini Nano，仍可使用教材批改。'){
  epoch++;
  controller?.abort();controller=null;
  for(const job of jobs)job.abort();
  release(root);root=null;
  state('off',message);
}
const unsupported='此瀏覽器未提供 Gemini Nano，已使用本機教材批改。可在支援的電腦版 Chrome 開啟。';
async function start(download=false){
  if(ai.running)return;
  const api=globalThis.LanguageModel;
  if(!globalThis.isSecureContext||!api?.availability||!api?.create||
      /\b(?:Edg|EdgA|OPR)\//.test(globalThis.navigator?.userAgent||'')){
    state('unsupported',unsupported);return;
  }
  const id=++epoch;
  const ctl=controller=new AbortController();
  const timer=setTimeout(()=>{if(epoch===id)stop('模型準備逾時，請檢查儲存空間與連線。')},download?600000:90000);
  try{
    // On an explicit download click, call create in the gesture itself.
    if(!download){
      state('checking','正在檢查瀏覽器的本機模型…');
      const status=await api.availability(options);
      if(id!==epoch)return;
      if(status==='downloadable'){
        state('downloadable','首次使用需下載瀏覽器模型。完成後再次開啟會自動檢查並啟用。');return;
      }
      if(status!=='available'&&status!=='downloading'){state('unsupported',unsupported);return}
    }
    state('loading','正在準備 Gemini Nano…');
    const session=await api.create({...options,signal:ctl.signal,
      initialPrompts:[{role:'system',content:instructions}],
      monitor:m=>m.addEventListener('downloadprogress',event=>{
        if(epoch===id&&Number.isFinite(event.loaded))state('loading','下載進度 '+Math.round(Math.max(0,Math.min(1,event.loaded))*100)+'%');
      })});
    if(id!==epoch){release(session);return}
    root=session;state('ready','Gemini Nano 已就緒，送出後會逐句核對。');
  }catch{
    if(id===epoch)state('downloadable','無法自動開啟，請檢查瀏覽器權限或重新啟用。');
  }finally{clearTimeout(timer)}
}
async function review(payload){
  const n=payload?.focus?.length;
  if(!root||!ai.ready||!Number.isInteger(n)||n<1||n>8)return null;
  const id=epoch,ctl=new AbortController();
  jobs.add(ctl);
  let session;
  const timer=setTimeout(()=>ctl.abort(),30000);
  const interrupted=new Promise(resolve=>ctl.signal.addEventListener('abort',()=>resolve(null),{once:true}));
  try{
    const task=async()=>{
      const {input,responseConstraint}=reviewRequest(payload);
      session=await root.clone({signal:ctl.signal});
      if(ctl.signal.aborted||epoch!==id){release(session);return null}
      const text=await session.prompt(input,{responseConstraint,signal:ctl.signal});
      return id===epoch&&!ctl.signal.aborted?parseResult(text,n):null;
    };
    return await Promise.race([task(),interrupted]);
  }catch{return null}
  finally{clearTimeout(timer);jobs.delete(ctl);release(session)}
}
export const ai={phase:'off',ready:false,running:false,message:'尚未檢查裝置。',start,stop,review};

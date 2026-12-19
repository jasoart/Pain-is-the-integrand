import {html,raw} from './html.mjs';
import {read,save} from './store.mjs';

const portable=!!document.getElementById('offlineBank');
const available=()=>!portable&&read('ai',false)===true;
let bridge,epoch=0,status='';
const load=async()=>bridge??=await import('./ai/bridge.mjs');
export function releaseAI(){
 epoch++;bridge?.release();status='';
}
function notify(text){
 status=text;
 const box=document.getElementById('aiStatus');
 if(box)box.textContent=text;
 const progress=document.getElementById('aiProgress'),percent=text.match(/(\d+)%/);
 if(progress){progress.hidden=!percent;progress.value=Number(percent?.[1]||0)}
}
export function aiSettings(){
 if(portable)return '';
 return html`<section class="aiBox"><label class="between setting">本機 AI 複核<input type="checkbox" id="aiToggle" ${available()?'checked':''}></label>
 <small>限支援 WebGPU 的裝置。開啟後，在待核對處按「本機 AI 複核」才會下載模型（手機約 600 MB、桌機約 1.1 GB，另需執行檔）。建議使用 Wi-Fi。譯文留在本機，建議須自行確認。</small>
 <div class="row"><button class="link" data-do="aiRelease">立即釋放記憶體</button><button class="link" data-do="aiClear">清除模型快取</button></div>
 <progress id="aiProgress" max="100" hidden></progress><small id="aiStatus" role="status">${status}</small></section>`;
}
export async function toggleAI(enabled){
 releaseAI();save('ai',enabled);
 if(!enabled)return notify('已關閉。');
 const current=epoch;
 notify('正在檢查 WebGPU…');
 try{
   const ready=await (await load()).probe();
   if(current===epoch)notify(ready?'可在待核對處選擇本機複核。':'裝置不支援 WebGPU 半精度運算，請用離線差異卡。');
 }catch{if(current===epoch)notify('無法啟動，請使用差異卡。')}
}
export const aiActions={
 aiRelease(){releaseAI();notify('已釋放記憶體。')},
 async aiClear(){
   releaseAI();
   try{await (await load()).clear();notify('已清除模型快取。')}
   catch{notify('無法清除，請檢查瀏覽器的網站資料設定。')}
 }
};
const eligible=(part,timed)=>!timed&&part?.missing>0&&!part.zero&&available();
export function aiPanel(part,i,timed){
 if(!eligible(part,timed))return '';
 return html`<aside class="aiBox"><button class="link" data-do="aiCheck" data-i="${i}">本機 AI 複核</button><div role="status"></div></aside>`;
}
export async function askAI(button,item,part,timed){
 if(!eligible(part,timed))return;
 const current=++epoch,box=button.nextElementSibling;
 const live=()=>current===epoch&&box.isConnected&&!document.hidden;
 const progress=text=>{if(live()){box.textContent=text;notify(text)}};
 const checks=part.checks.filter(c=>!c.state);
 button.disabled=true;
 progress('檢查本機支援…');
 try{
   const api=await load();
   if(!live())return;
   const {verdict,fix,why,choice}=await api.review({
     zh:item.zh,basic:item.basic,note:item.note,text:part.text,
     check:checks.map(c=>c.desc+' '+c.detail).join('、')
   },progress);
   if(!live())return;
   notify('本次複核已完成。');
   const action=choice&&checks.length===1?html`<button class="pick" data-do="decide" data-key="${checks[0].id}" data-v="${choice}">${choice==='ok'?'確認保留':'確認扣 0.5 分'}</button>`:'';
   box.innerHTML=html`<b class="aiBadge">AI 建議 · ${verdict}</b><p>${fix}</p><p>${why}</p><small>請先核對。AI 可能有誤，不會自動改分。</small>${raw(action)}`;
 }catch(error){
   const text=error.name==='AbortError'?'已停止複核。':error.message;
   box.textContent=text;if(live())notify(text);
 }finally{button.disabled=false}
}

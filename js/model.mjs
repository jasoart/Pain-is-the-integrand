import {reviewRequest} from './inference.mjs';
let engine;
const send=(type,seq,extra={})=>self.postMessage({type,seq,...extra});
self.onmessage=async({data})=>{
  const {type,seq}=data;
  try{
    if(type==='load'){
      const adapter=await navigator.gpu?.requestAdapter();
      if(!adapter?.features.has('shader-f16'))return send('unsupported',seq);
      const w=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js');
      const id='Qwen2.5-'+(data.size==='1.5'?'1.5':'0.5')+'B-Instruct-q4f16_1-MLC';
      engine=await w.CreateMLCEngine(id,{
        appConfig:{...w.prebuiltAppConfig,cacheBackend:'indexeddb'},
        initProgressCallback:p=>send('progress',seq,{progress:p.progress})
      },{context_window_size:1536});
      send('ready',seq);return;
    }
    if(!engine||!['rank','review'].includes(type))return;
    const request=type==='review'?reviewRequest(data.payload):{
      messages:[
        {role:'system',content:'挑出最值得練習的一項。優先考慮錯誤次數，再考慮本題考點。僅輸出候選編號。'},
        {role:'user',content:data.evidence.map((x,i)=>(i+1)+'. '+x.title+'，錯誤 '+x.errors+' 次，本題考點：'+(x.topic?'是':'否')+'。'+x.rule).join('\n')}
      ],temperature:0,max_tokens:3,stream:false,
      response_format:{type:'grammar',grammar:'root ::= [1-'+data.evidence.length+']\n'}
    };
    const result=await engine.chat.completions.create(request);
    send(type,seq,{answer:result.choices[0].message.content});
  }catch{send('error',seq)}
};

let engine;
self.onmessage=async({data})=>{
  try{
    if(data.type==='load'){
      const adapter=await navigator.gpu?.requestAdapter();
      if(!adapter?.features.has('shader-f16'))throw Error('WebGPU');
      const w=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.78/+esm');
      engine=await w.CreateMLCEngine('Qwen2.5-0.5B-Instruct-q4f16_1-MLC',{
        appConfig:{...w.prebuiltAppConfig,useIndexedDBCache:true},
        initProgressCallback:p=>postMessage({type:'progress',progress:p.progress})
      },{context_window_size:1024});
      postMessage({type:'ready'});return;
    }
    if(data.type!=='rank'||!engine)return;
    const result=await engine.chat.completions.create({
      messages:[
        {role:'system',content:'你是英文翻譯教練。請只從下列考點挑出最值得練習的一項。先考慮實際錯誤次數，再考慮本題考點。只輸出候選編號的一個阿拉伯數字。'},
        {role:'user',content:data.evidence.map((x,i)=>(i+1)+'. '+x.title+'，錯誤 '+x.errors+' 次，本題考點：'+(x.topic?'是':'否')+'。'+x.rule).join('\n')}
      ],temperature:0,max_tokens:3,stream:false
    });
    postMessage({type:'choice',seq:data.seq,answer:result.choices[0].message.content});
  }catch{postMessage({type:'error'})}
};

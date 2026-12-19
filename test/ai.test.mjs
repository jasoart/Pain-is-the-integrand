import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configure,createReviewer,parseAdvice} from '../ai/worker.mjs';

const sample={zh:'我每天讀報。',basic:'I read the newspaper every day.',text:'I read the paper daily.',check:'每一天',note:'頻率副詞'};
const valid='判定：可接受\n修正：無\n說明：daily 表示每天。';
const environment=()=>({backends:{onnx:{wasm:{}}}});

test('device selection pins text-only files and excludes third-party runtime and student data',async t=>{
  const log=[];
  t.mock.method(globalThis,'fetch',(url,options)=>log.push({url,options}));
  for(const desktop of [false,true]){
    const env=environment();
    const spec=configure(env,desktop);
    const wasm=env.backends.onnx.wasm;
    assert.equal(wasm.numThreads,1);
    for(const [ext,url] of Object.entries(wasm.wasmPaths))
      assert.equal(url,new URL('../ai/vendor/ort-wasm-simd-threaded.asyncify.'+ext,import.meta.url).href);
    assert.equal(spec.dtype,desktop?'q4':'q4f16');
    const base='https://huggingface.co/'+spec.id+'/resolve/'+spec.revision+'/';
    assert.match(spec.revision,/^[a-f0-9]{40}$/);
    for(const path of ['tokenizer_config.json','tokenizer.json','config.json','generation_config.json',
      ...(desktop?['onnx/model_q4.onnx']:['onnx/embed_tokens_q4f16.onnx','onnx/decoder_model_merged_q4f16.onnx_data'])]){
      await env.fetch(base+path,{headers:new Headers({authorization:sample.text})});
      const {url,options}=log.at(-1);
      assert.equal(url,base+path);
      assert.equal(options.credentials,'omit');
      assert.equal(options.referrerPolicy,'no-referrer');
      assert.equal([...options.headers].length,0);
    }
    for(const bad of [base+'onnx/vision_encoder_q4f16.onnx',base+'config.json?q=answer',base+'../config.json','https://other.example/tokenizer.json'])
      assert.throws(()=>env.fetch(bad));
    assert.throws(()=>env.fetch(base+'config.json',{method:'POST',body:sample.text}));
  }
});

test('token budget preserves student text, loads the model once and decodes only the completion',async()=>{
  let requested=0,calls=0;
  const tokenizer={
    apply_chat_template(messages,options){
      const content=messages.at(-1).content;
      assert.equal(options.enable_thinking,false);
      assert.ok(content.includes(sample.text));
      return {input_ids:{dims:[1,content.includes('重點')?300:content.length]}};
    },
    decode(ids){assert.deepEqual(ids,[21n]);return valid}
  };
  const runtime={env:environment(),AutoTokenizer:{from_pretrained:async()=>tokenizer},
    AutoModelForCausalLM:{async from_pretrained(id,options){
      requested++;
      assert.match(id,/Qwen3\.5-0\.8B/);
      assert.equal(options.device,'webgpu');
      assert.equal(options.dtype,'q4f16');
      options.progress_callback({status:'progress',progress:61.4,file:'onnx/decoder_model_merged_q4f16.onnx'});
      return {async generate(params){
        calls++;
        assert.equal(params.max_new_tokens,140);
        assert.equal(params.do_sample,false);
        return {tolist:()=>[[...Array(params.input_ids.dims[1]).fill(3n),21n]]};
      }};
    }}};
  const review=createReviewer(runtime,false);
  const messages=[],progress=x=>messages.push(x);
  assert.equal((await review({...sample,text:sample.text.repeat(30)},progress)).choice,'');
  assert.equal(requested,0);
  for(let i=0;i<2;i++)assert.equal((await review(sample,progress)).choice,'ok');
  assert.equal(requested,1);
  assert.equal(calls,2);
  assert.match(messages[0],/61%/);
});

test('ambiguous or malformed model output never recommends a choice',()=>{
  assert.equal(parseAdvice(valid).choice,'ok');
  assert.equal(parseAdvice('判定：需修正\n修正：daily\n說明：漏掉頻率。').choice,'miss');
  for(const raw of [valid+'\n第四行',valid.replace('可接受','待核對'),valid.replace('無','<script>'),'判定：可接受',''])
    assert.equal(parseAdvice(raw).choice,'');
});

test('worker requests are gated, isolated by job ID, cancelled on hide and terminated when idle',async t=>{
  const doc=new EventTarget(),workers=[];
  const mockGlobal=(name,value)=>{
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  };
  const features=new Set(),nav={gpu:{requestAdapter:async()=>({features})},deviceMemory:8,userAgent:'desktop'};
  mockGlobal('document',doc);
  mockGlobal('navigator',nav);
  mockGlobal('Worker',class {
    constructor(url,options){assert.match(url.pathname,/\/ai\/worker\.mjs$/);assert.equal(options.type,'module');workers.push(this)}
    terminate(){this.terminated=true}
    postMessage(payload){this.last=payload}
    send(content){this.onmessage({data:{jobId:this.last.jobId,...content}})}
  });
  mockGlobal('caches',{delete:name=>name});
  const bridge=await import('../ai/bridge.mjs');
  assert.equal(await bridge.probe(),false);
  await assert.rejects(bridge.review(sample),/WebGPU/);
  assert.equal(workers.length,0);
  features.add('shader-f16');
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const first=bridge.review({...sample,extra:'excluded'});
  await tick();
  const w=workers[0];
  assert.equal(w.last.desktop,true);
  assert.deepEqual(w.last.input,sample);
  const cancelled=assert.rejects(first,{name:'AbortError'});
  const notes=[];
  const second=bridge.review(sample,v=>notes.push(v));
  await cancelled;
  await tick();
  assert.ok(w.terminated);
  const current=workers[1];
  current.send({jobId:w.last.jobId,progress:'stale'});
  w.send({result:'stale'});
  current.send({progress:'60%'});
  current.send({result:parseAdvice(valid)});
  assert.deepEqual(notes,['60%']);
  assert.equal((await second).choice,'ok');
  const hidden=bridge.review(sample);
  await tick();
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  await assert.rejects(hidden,{name:'AbortError'});
  assert.ok(current.terminated);
  doc.hidden=false;
  let fire;
  mockGlobal('setTimeout',(fn,ms)=>{assert.equal(ms,90000);fire=fn;return 1});
  nav.userAgent='iPhone';
  const idle=bridge.review(sample);
  await tick();
  const mobile=workers.at(-1);
  assert.equal(mobile.last.desktop,false);
  mobile.send({result:parseAdvice(valid)});
  await idle;
  fire();
  assert.ok(mobile.terminated);
  assert.equal(await bridge.clear(),'transformers-cache');
});

test('the optional browser bundle registers both Qwen variants and selects local ONNX files',async()=>{
  const {Worker}=await import('node:worker_threads');
  const {once}=await import('node:events');
  const thread=new Worker(new URL('./runtime-worker.mjs',import.meta.url));
  assert.deepEqual(await once(thread,'exit'),[0]);
});

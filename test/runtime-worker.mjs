// Exercise the real browser entry point in an isolated JS environment.
import assert from 'node:assert/strict';
import {configure} from '../ai/worker.mjs';
globalThis.self=globalThis;
globalThis.process=undefined;
const {env,AutoModelForCausalLM,AutoTokenizer}=await import('../ai/vendor/transformers.min.js');
assert.equal(typeof AutoTokenizer.from_pretrained,'function');
const [models]=AutoModelForCausalLM.MODEL_CLASS_MAPPINGS;
assert.deepEqual(Object.fromEntries(models),{
  qwen3:'Qwen3ForCausalLM', qwen3_5:'Qwen3_5ForCausalLM', qwen3_5_text:'Qwen3_5ForCausalLM'
});
for(const desktop of [true,false]){
  configure(env,desktop);
  for(const path of Object.values(env.backends.onnx.wasm.wasmPaths))
    assert.ok(path.startsWith(new URL('../ai/vendor/',import.meta.url).href));
}

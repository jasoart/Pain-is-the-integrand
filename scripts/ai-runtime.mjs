// Rebuild the optional browser runtime separately from the offline core.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';
import assert from 'node:assert/strict';

const source = readFileSync(process.argv[2], 'utf8');
assert.equal(createHash('sha256').update(source).digest('hex'),
  'f9e04d8c2f7839e32b0b6cf8f63ae1d0e13b06b453fddffdb9a1f595a4c733b1',
  'Expected @huggingface/transformers 4.3.2 dist/transformers.js');

// Keep the native image-text architecture mapping as well as its text-only
// subclass. The library consults both to choose Qwen3.5's decoder inputs.
const start = source.indexOf('var MODEL_MAPPING_NAMES_ENCODER_ONLY =');
const end = source.indexOf('var MODEL_CLASS_TYPE_MAPPING =', start);
const classes = new Set();
const maps = source.slice(start, end).replace(/new Map\((\[[\s\S]*?\])\);/g, (_, entries) => {
  const keep = JSON.parse(entries.replace(/\/\/[^\n]*/g, '')).filter(([model]) => ['qwen3','qwen3_5','qwen3_5_text'].includes(model));
  for (const [, name] of keep) classes.add(name);
  return 'new Map(' + JSON.stringify(keep) + ');';
});
assert.deepEqual(classes, new Set(['Qwen3Model', 'Qwen3ForCausalLM', 'Qwen3_5ForCausalLM', 'Qwen3_5ForConditionalGeneration']));
const subset = (source.slice(0,start) + maps + source.slice(end))
  .replace(/__export\(models_exports, \{[\s\S]*?\n\}\);/, () =>
    '__export(models_exports, {' + [...classes].map(name => name + ': () => ' + name).join(',') + '});')
  .replace(/var CUSTOM_MAPPING = \[[\s\S]*?\n\];/, 'var CUSTOM_MAPPING = [];')
  .replace(/\nexport \{[\s\S]*?\n\};/, '\nexport { env, AutoTokenizer, AutoModelForCausalLM };');
const { code } = await transform(subset, {
  minify:true, treeShaking:true, format:'esm', target:'es2022', legalComments:'inline',
  banner:'/*! Modified Transformers.js 4.3.2 | Qwen3 and Qwen3.5 registry only | see LICENSE-transformers */'
});
for (const name of classes) assert.ok(code.includes(name), name);
writeFileSync(new URL('../ai/vendor/transformers.min.js',import.meta.url),code);

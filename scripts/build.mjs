// Pages serves the repository root. Keep the sources editable and the release reproducible.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=path=>readFileSync(path,'utf8');
function emit(path,text){
  if(process.argv.includes('--check')){
    if(read(path)!==text)throw Error(path+' is out of date. Run npm run build.');
  }else writeFileSync(path,text);
}
const result=await build({entryPoints:['js/app.mjs'],format:'esm',target:'es2022',bundle:true,
  charset:'utf8',minify:true,write:false,legalComments:'none'});
const script=result.outputFiles[0].text;
emit('release.mjs',script);
const worker=read('sw.js');
const assets=[...worker.split('const ASSETS=[')[1].split('];')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]);
const hash=createHash('sha256');
for(const file of assets)if(file!=='index.html')hash.update(file).update(readFileSync(file));
hash.update(read('index.html').replace(/\?v=[a-f0-9]+/g,''));
const stamp=hash.digest('hex').slice(0,12);
emit('index.html',read('index.html').replace(/(style\.css|release\.mjs)(?:\?v=[a-f0-9]+)?"/g,'$1?v='+stamp+'"'));
emit('sw.js',worker.replace(/const VERSION=PREFIX\+'[^']+';/,"const VERSION=PREFIX+'"+stamp+"';"));

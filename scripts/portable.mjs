// Package the same release for file:// with no initial fetch or service worker.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';


const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const svg=path=>'data:image/svg+xml;base64,'+Buffer.from(read(path)).toString('base64');
const css=read('style.css').replaceAll('hills.svg',svg('hills.svg'));
const bank=JSON.stringify({packed:readFileSync(new URL('../bank/core.yx',import.meta.url)).toString('base64'),vocab:read('bank/vocab.txt')}).replaceAll('<','\\u003c');
const code=read('release.mjs').replace(/<\/script/gi,'<\\/script');
const digest=createHash('sha256').update(code).digest('base64');
const page=read('index.html')
  .replace(/  <link rel="manifest"[^>]*>/,'')
  .replaceAll('mark.svg',svg('mark.svg'))
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>
    '<script id="offlineBank" type="application/json">'+bank+'</script>\n  <script type="module">'+code+'</script>')
  .replace(/default-src 'self';.*?style-src/, "default-src 'none'; script-src 'sha256-"+digest+"'; connect-src 'none'; img-src data:; style-src");
const output=new URL('../yixi-offline.html',import.meta.url);
if(Buffer.byteLength(page)>582000||gzipSync(page).length>248000)throw Error('單檔超出體積預算');
if(process.argv.includes('--check')){
  if(readFileSync(output,'utf8')!==page)throw Error('單檔離線版需要更新');
}else writeFileSync(output,page);

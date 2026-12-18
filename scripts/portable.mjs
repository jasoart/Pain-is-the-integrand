// Package the same release for file:// with no initial fetch or service worker.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {files} from '../js/data.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const svg=path=>'data:image/svg+xml;base64,'+Buffer.from(read(path)).toString('base64');
const css=read('style.css').replaceAll('hills.svg',svg('hills.svg'));
const bank=JSON.stringify(files.map(key=>[key,read('bank/'+key+'.txt')])).replaceAll('<','\\u003c');
const code=read('release.mjs').replace(/<\/script/gi,'<\\/script');
const digest=createHash('sha256').update(code).digest('base64');
const page=read('index.html')
  .replace(/<link rel="manifest"[^>]*>/,'')
  .replaceAll('mark.svg',svg('mark.svg'))
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>
    '<script id="offlineBank" type="application/json">'+bank+'</script>\n  <script type="module">'+code+'</script>')
  .replace(/default-src 'self';.*?style-src/, "default-src 'none'; script-src 'sha256-"+digest+"'; connect-src 'none'; img-src data:; style-src");
writeFileSync(new URL('../yixi-offline.html',import.meta.url),page);

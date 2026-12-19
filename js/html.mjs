// Only mark literal markup and already escaped component output as trusted.
const safe=Symbol();
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const raw=value=>({[safe]:String(value)});
export function html(strings,...args){
 return args.reduce((s,value,i)=>s+(value?.[safe]??esc(value??'').replaceAll("'",'&#39;'))+strings[i+1],strings[0]);
}

// Shared bytewise range codec for authored UTF-8 text. Use the suffix of
// previous bytes as a context. An escape falls back to a shorter suffix.
// The encoder is used only at build time. Counts and memory are bounded.
export function unpack(input,encode=false){
 const n=encode?input.length:new DataView(input.buffer,input.byteOffset).getUint32(0);
 if(!n||n>1500000)throw Error('題庫大小異常');
 const data=encode?input:new Uint8Array(n),out=[n>>>24,n>>16&255,n>>8&255,n&255];
 let lo=0,hi=0xffffffff,pos=4,x=0;
 const next=()=>input[pos++]||0;
 if(!encode)for(let i=0;i<4;i++)x=x*256+next();
 function consume(a,b,total){
   const width=hi-lo+1;
   hi=lo+Math.floor(b*width/total)-1;
   lo+=Math.floor(a*width/total);
   while((lo^hi)>>>24===0||hi-lo<65535){
     if((lo^hi)>>>24!==0)hi=(lo|65535)>>>0;
     if(encode)out.push(lo>>>24);
     else x=((x<<8)|next())>>>0;
     hi=(hi<<8|255)>>>0;lo=lo<<8>>>0;
   }
 }
 const slots=1<<19,heads=new Uint32Array(slots),keys=new Int32Array(slots),
 link=new Uint32Array(n*4+1),symbol=new Uint8Array(link.length),freq=new Uint8Array(link.length),
 exclude=new Uint32Array(256),ctx=new Uint32Array(4);
 let used=0;
 for(let i=0;i<n;i++){
   let key=1,d=0,stop=-1,c=data[i];

   for(let j=1;j<=Math.min(i,8);j++){
     key=Math.imul(key^data[i-j],16777619);
     if(j===1||j===2||j===4||j===8){
       const h=(key^key>>>16)&(slots-1);
       if(keys[h]!==key){heads[h]=0;keys[h]=key}
       ctx[d++]=h;
     }
   }
   for(let k=d-1;k>=0;k--){
     const first=heads[ctx[k]];
     if(!first)continue;
     // A unique successor is common for long contexts.
     if(!link[first]){
       const s=symbol[first];
       if(exclude[s]===i+1)continue;
       exclude[s]=i+1;
       const total=freq[first]*2;
       if(encode?s===c:x<lo+Math.floor((hi-lo+1)*(total-1)/total)){
         consume(0,total-1,total);c=s;stop=k;break;
       }
       consume(total-1,total,total);continue;
     }
     let total=0;
     for(let p=first;p;p=link[p])if(exclude[symbol[p]]!==i+1){
       total+=freq[p]*2;
     }
     if(!total)continue;
     const target=Math.floor(((x-lo+1)*total-1)/(hi-lo+1));
     let a=0;
     for(let p=first;p;p=link[p]){
       const s=symbol[p];if(exclude[s]===i+1)continue;
       exclude[s]=i+1;
       const b=a+freq[p]*2-1;
       if(encode?s===c:target<b){
         consume(a,b,total);c=s;stop=k;break;
       }
       a=b;
     }
     if(stop>=0)break;
     consume(a,total,total);
   }
   if(stop<0){
     if(!encode)c=Math.floor(((x-lo+1)*256-1)/(hi-lo+1));
     consume(c,c+1,256);
   }
   data[i]=c;
   for(let k=d-1;k>=Math.max(stop,0);k--){
     const h=ctx[k];
     let p=heads[h],prev=0;
     while(p&&symbol[p]!==c){prev=p;p=link[p]}
     if(!p){p=++used;symbol[p]=c}
     else if(prev)link[prev]=link[p];
     if(p!==heads[h]){link[p]=heads[h];heads[h]=p}
     if(freq[p]<255)freq[p]++;
   }
 }
 if(encode)return Uint8Array.from([...out,lo>>>24,lo>>16&255,lo>>8&255,lo&255]);
 return data;
}

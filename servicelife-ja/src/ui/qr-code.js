// A QR code (Model 2, byte mode, error correction M, versions 1–10) drawn here, with no outside library or request,
// after Project Nayuki's QR Code generator (MIT, https://www.nayuki.io/page/qr-code-generator-library ).
const ECC=[0,10,16,26,18,24,16,18,22,22,26],BLOCKS=[0,1,1,1,2,2,4,4,4,5,5];
const rawModules=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
const dataCodewords=v=>Math.floor(rawModules(v)/8)-ECC[v]*BLOCKS[v];
const bit=(x,i)=>((x>>>i)&1)!==0;
function mul(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;}
function divisor(deg){const r=Array(deg).fill(0);r[deg-1]=1;let root=1;for(let i=0;i<deg;i++){for(let j=0;j<deg;j++){r[j]=mul(r[j],root);if(j+1<deg)r[j]^=r[j+1];}root=mul(root,2);}return r;}
function remainder(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>{r[i]^=mul(c,f);});}return r;}
const MASKS=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,x=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,
 (x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];

// The modules, rows of true (dark) / false.
export function qrMatrix(text){
 const bytes=[...new TextEncoder().encode(text)];
 let v=1;while(v<=10&&4+(v<10?8:16)+bytes.length*8>dataCodewords(v)*8)v++;
 if(v>10)throw new Error('QRコードに入れる文字が長すぎます');
 const cap=dataCodewords(v)*8,bits=[];const put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1);};
 put(4,4);put(bytes.length,v<10?8:16);bytes.forEach(b=>put(b,8));
 put(0,Math.min(4,cap-bits.length));put(0,(8-bits.length%8)%8);
 for(let p=0xEC;bits.length<cap;p^=0xEC^0x11)put(p,8);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));
 const nb=BLOCKS[v],ecl=ECC[v],raw=Math.floor(rawModules(v)/8),nShort=nb-raw%nb,shortLen=Math.floor(raw/nb),div=divisor(ecl),blocks=[];
 for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+shortLen-ecl+(i<nShort?0:1));k+=d.length;const e=remainder(d,div);if(i<nShort)d.push(0);blocks.push(d.concat(e));}
 const cw=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==shortLen-ecl||j>=nShort)cw.push(b[i]);});
 const size=v*4+17,m=Array.from({length:size},()=>Array(size).fill(false)),fixed=Array.from({length:size},()=>Array(size).fill(false));
 const set=(x,y,d)=>{m[y][x]=d;fixed[y][x]=true;};
 for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy,d=Math.max(Math.abs(dx),Math.abs(dy));if(x>=0&&x<size&&y>=0&&y<size)set(x,y,d!==2&&d!==4);}
 const align=[];if(v>1){const n=Math.floor(v/7)+2,step=Math.ceil((v*4+4)/(n*2-2))*2;align.push(6);for(let p=size-7;align.length<n;p-=step)align.splice(1,0,p);}
 align.forEach((a,i)=>align.forEach((b,j)=>{if(i===0&&j===0||i===0&&j===align.length-1||i===align.length-1&&j===0)return;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(a+dx,b+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}));
 const format=mask=>{const d=mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const f=((d<<10)|r)^0x5412;
  for(let i=0;i<=5;i++)set(8,i,bit(f,i));set(8,7,bit(f,6));set(8,8,bit(f,7));set(7,8,bit(f,8));for(let i=9;i<15;i++)set(14-i,8,bit(f,i));
  for(let i=0;i<8;i++)set(size-1-i,8,bit(f,i));for(let i=8;i<15;i++)set(8,size-15+i,bit(f,i));set(8,size-8,true);};
 format(0);
 if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const f=v<<12|r;for(let i=0;i<18;i++){const a=size-11+i%3,b=Math.floor(i/3);set(a,b,bit(f,i));set(b,a,bit(f,i));}}
 let i=0;
 for(let right=size-1;right>=1;right-=2){if(right===6)right=5;
  for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,y=((right+1)&2)===0?size-1-vert:vert;
   if(!fixed[y][x]&&i<cw.length*8){m[y][x]=bit(cw[i>>>3],7-(i&7));i++;}}}
 const flip=k=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fixed[y][x]&&MASKS[k](x,y))m[y][x]=!m[y][x];};
 let best=0,low=Infinity;
 for(let k=0;k<8;k++){flip(k);format(k);const p=penalty(m);if(p<low){low=p;best=k;}flip(k);}
 flip(best);format(best);
 return m;
}
// Long runs, 2×2 blocks and the dark share (the finder-like rule is left out: any mask reads, this only picks a clean one).
function penalty(m){
 const n=m.length;let p=0,dark=0;
 for(let a=0;a<n;a++)for(const line of [m[a],m.map(r=>r[a])]){let run=1;for(let b=1;b<=n;b++){if(b<n&&line[b]===line[b-1])run++;else{if(run>=5)p+=run-2;run=1;}}}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){if(m[y][x])dark++;if(x<n-1&&y<n-1&&m[y][x]===m[y][x+1]&&m[y][x]===m[y+1][x]&&m[y][x]===m[y+1][x+1])p+=3;}
 return p+Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10;
}
// An SVG of the code with its quiet zone (4 modules), drawn as one path.
export function qrSvg(text,label){
 const m=qrMatrix(text),n=m.length+8,ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+n+' '+n);svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.setAttribute('shape-rendering','crispEdges');
 const bg=document.createElementNS(ns,'rect');bg.setAttribute('width',n);bg.setAttribute('height',n);bg.setAttribute('fill','#fff');
 let d='';m.forEach((row,y)=>row.forEach((on,x)=>{if(on)d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';}));
 const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill','#000');
 svg.append(bg,path);return svg;
}

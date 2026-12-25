// A QR code drawn here, with nothing from outside (ISO/IEC 18004): the bytes of a link, error correction M (15% may be dirty or
// folded, as on a flyer), versions 1 to 10 (213 bytes at most), the smallest that holds it. qr(text) → rows of true (black) and false.
const EC=[0,10,16,26,18,24,16,18,22,22,26],BLOCKS=[0,[[1,16]],[[1,28]],[[1,44]],[[2,32]],[[2,43]],[[4,27]],[[4,31]],[[2,38],[2,39]],[[3,36],[2,37]],[[4,43],[1,44]]];
const ALIGN=[0,[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
const EXP=[],LOG=[];for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x=x<<1^(x&128?0x11d:0);}
const mul=(a,b)=>a&&b?EXP[(LOG[a]+LOG[b])%255]:0;
// The check words of one block (Reed–Solomon).
function checkWords(data,n){
 let g=[1];for(let i=0;i<n;i++){const next=Array(g.length+1).fill(0);g.forEach((c,j)=>{next[j]^=c;next[j+1]^=mul(c,EXP[i]);});g=next;}
 const rest=[...data,...Array(n).fill(0)];
 for(let i=0;i<data.length;i++){const c=rest[i];if(c)g.forEach((v,j)=>{rest[i+j]^=mul(v,c);});}
 return rest.slice(data.length);
}
const MASKS=[(r,c)=>(r+c)%2===0,r=>r%2===0,(r,c)=>c%3===0,(r,c)=>(r+c)%3===0,(r,c)=>((r>>1)+Math.floor(c/3))%2===0,(r,c)=>r*c%2+r*c%3===0,(r,c)=>(r*c%2+r*c%3)%2===0,(r,c)=>((r+c)%2+r*c%3)%2===0];
const remainder=(v,poly,bits)=>{let d=v<<bits;const top=31-Math.clz32(poly);for(let i=31-Math.clz32(d);d&&i>=top;i=31-Math.clz32(d))d^=poly<<(i-top);return v<<bits|d;};
// How hard a pattern is to read: long runs, blocks of one colour, shapes like the corner marks, too much of one colour.
function hardness(m){
 const n=m.length;let p=0,black=0;const lines=[...m,...m.map((_,c)=>m.map(r=>r[c]))];
 for(const l of lines){let run=1;for(let i=1;i<=n;i++){if(i<n&&l[i]===l[i-1])run++;else{if(run>=5)p+=run-2;run=1;}}
  const s=l.map(v=>v?1:0).join('');for(const x of ['10111010000','00001011101'])for(let i=s.indexOf(x);i>=0;i=s.indexOf(x,i+1))p+=40;}
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(m[r][c])black++;if(r<n-1&&c<n-1&&m[r][c]===m[r][c+1]&&m[r][c]===m[r+1][c]&&m[r][c]===m[r+1][c+1])p+=3;}
 return p+Math.floor(Math.abs(black*20-n*n*10)/(n*n))*10;
}
export function qr(text){
 const bytes=[...new TextEncoder().encode(text)],room=v=>BLOCKS[v].reduce((n,[k,d])=>n+k*d,0),head=v=>v<10?8:16;
 const v=[1,2,3,4,5,6,7,8,9,10].find(v=>4+head(v)+bytes.length*8<=room(v)*8);if(!v)throw new Error('too long');
 const bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>i&1);};
 put(4,4);put(bytes.length,head(v));bytes.forEach(b=>put(b,8));put(0,Math.min(4,room(v)*8-bits.length));while(bits.length%8)bits.push(0);
 const words=[];for(let i=0;i<bits.length;i+=8)words.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;words.length<room(v);i++)words.push(i%2?17:236);
 const data=[];let at=0;for(const [k,d] of BLOCKS[v])for(let i=0;i<k;i++){data.push(words.slice(at,at+d));at+=d;}
 const checks=data.map(d=>checkWords(d,EC[v])),stream=[];
 for(let i=0;i<Math.max(...data.map(d=>d.length));i++)for(const d of data)if(i<d.length)stream.push(d[i]);
 for(let i=0;i<EC[v];i++)for(const c of checks)stream.push(c[i]);
 // The fixed marks (null: free for the data).
 const n=17+4*v,m=Array.from({length:n},()=>Array(n).fill(null)),set=(r,c,x)=>{if(r>=0&&c>=0&&r<n&&c<n)m[r][c]=x;};
 for(const [R,C] of [[0,0],[0,n-7],[n-7,0]])for(let r=-1;r<8;r++)for(let c=-1;c<8;c++){const d=Math.max(Math.abs(r-3),Math.abs(c-3));set(R+r,C+c,d<2||d===3);}
 for(const r of ALIGN[v])for(const c of ALIGN[v])if(m[r][c]===null)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)set(r+i,c+j,Math.max(Math.abs(i),Math.abs(j))!==1);
 for(let i=8;i<n-8;i++){m[6][i]=i%2===0;m[i][6]=i%2===0;}
 const format=(g,mask)=>{const f=remainder(mask,0x537,10)^0x5412,b=i=>!!(f>>i&1);
  for(let i=0;i<15;i++){g[i<6?i:i<8?i+1:n-15+i][8]=b(i);g[8][i<8?n-1-i:i<9?7:14-i]=b(i);}g[n-8][8]=true;};
 format(m,0);
 if(v>6){const w=remainder(v,0x1f25,12);for(let i=0;i<18;i++){const b=!!(w>>i&1),a=Math.floor(i/3),c=i%3+n-11;m[a][c]=b;m[c][a]=b;}}
 const spots=[];for(let c=n-1,up=true;c>0;c-=2,up=!up){if(c===6)c--;for(let i=0;i<n;i++){const r=up?n-1-i:i;for(const x of [c,c-1])if(m[r][x]===null)spots.push([r,x]);}}
 const all=MASKS.map((mask,k)=>{const g=m.map(r=>[...r]);spots.forEach(([r,c],i)=>{g[r][c]=!!((stream[i>>3]??0)>>(7-i%8)&1)!==mask(r,c);});format(g,k);return g;});
 return all.map(g=>[hardness(g),g]).sort((a,b)=>a[0]-b[0])[0][1];
}
// The same as a PNG with its white margin of four squares (data:), size: pixels of one square.
export function qrPng(text,size=16){
 const m=qr(text),n=m.length+8,c=document.createElement('canvas');c.width=c.height=n*size;const x=c.getContext('2d');
 x.fillStyle='#fff';x.fillRect(0,0,n*size,n*size);x.fillStyle='#000';m.forEach((r,i)=>r.forEach((on,j)=>{if(on)x.fillRect((j+4)*size,(i+4)*size,size,size);}));
 return c.toDataURL('image/png');
}

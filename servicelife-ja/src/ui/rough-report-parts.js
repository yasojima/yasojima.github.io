import {el,button} from './elements.js';
import {clipText,infoTip} from './rough-settings-view.js';

// The look of 集計レポート (2026-12-16, the six pictures the owner chose): white boxes with one thin line, a strip of five numbers that
// lead the box under them, charts with their numbers on them, and light tables. Only drawing: every number comes from
// rough-reports-view.js. Styles in rough-report.css; sizes 11・12・13・14・18px only (rough-scale.css).
//
// Colours by meaning, the same in every tab: 売上 blue, 経費 orange, 人件費 purple, 決済の手数料 ochre, 利益 teal. The paler
// steps of age (未収金) go from blue to dark red. A name and a number always stand beside a colour.
// Low to high along a line or a bar: one family, light to deep. The height sets the colour. No pink (現場の人が使う画面).
// Red is kept for what is over its line: past the due date, below zero, far above everyone's average.
const AGES=['#9CCFCB','#DB4531','#C23424','#9E2418','#76150D'];
const PALS={
 1:{heat:['#F7CE73','#F4B03E','#EF8C2B','#E3700E'],kinds:['#E8741E','#2F7F93','#E9A820','#8A5A34','#5FA8D3'],dawn:['#F3C871','#F2AE3C','#EF9226','#E77A12'],card:['#3B4650','#20282E'],glow:['#ffdca3','#ffe9c4','#e3ecef'],soft:'#fbe2b6',sales:'#EF8C2B',cost:'#46545F',staff:'#E9B44C',star:'#E3700E',end:'#46545F'},
 2:{heat:['#B3A8F6','#9385F0','#7363E6','#4D3FC6'],kinds:['#5B4BD6','#E59A1C','#2F8FA8','#A27BEF','#B4552D'],dawn:['#A89CF4','#8576EE','#6352DE','#4334B8'],card:['#5A49D8','#372A9C'],glow:['#d9d3ff','#cfd9ff','#cdebf5'],soft:'#d9d3fb',sales:'#6C5CE7',cost:'#E9A53A',staff:'#A396F2',star:'#4334B8',end:'#4334B8'},
 3:{heat:['#8CCFCB','#4DB3B0','#1F9493','#0D6E77'],kinds:['#07908C','#E8912D','#3F4447','#8DB83C','#A65E2E'],dawn:['#8FD0CB','#46AFAD','#1B8F91','#0C6A74'],card:['#EE9A35','#DB701D'],glow:['#ffe3bd','#c9ebe7','#d5e8f2'],soft:'#c7e6e3',sales:'#1F9493',cost:'#EE9A35',staff:'#6FBDB9',star:'#EE8A2A',end:'#EE8A2A'}};
const PAL=PALS[new URLSearchParams(location.hash.split('?')[1]||'').get('p')]||PALS[3];
for(const [k,v] of Object.entries({a:PAL.sales,b:PAL.star,card1:PAL.card[0],card2:PAL.card[1],g1:PAL.glow[0],g2:PAL.glow[1],g3:PAL.glow[2]}))document.documentElement.style.setProperty('--rx-'+k,v);
export const AGE_HUE=AGES;
export const HEAT=PAL.heat;
// Things side by side (services and so on), in this order (checked for colour blindness, ΔE 14.1).
export const KINDS=PAL.kinds;
export const look=()=>new URLSearchParams(location.hash.split('?')[1]||'').get('g')||'1';
export const TONE={sales:PAL.sales,soft:PAL.soft,cost:PAL.cost,staff:PAL.staff,fee:KINDS[4],third:KINDS[2],profit:PAL.sales,grey:'#b9c3ce',warn:'#F2BE4E',late:AGES[2],bad:AGES[4],minus:'#c62828'};
const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs={},...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!=null)n.setAttribute(k,v);n.append(...kids.flat(Infinity).filter(x=>x!=null));return n;};
const word=(x,y,text,cls='',anchor='middle')=>svg('text',{x,y,'text-anchor':anchor,class:cls},text);
const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls});

// A chart drawn at the width it has, and again when that changes, so its words are never stretched. draw(width) → svg.
// draw may also return [svg, …the dark cards kept on it]; its second argument is the card under the pointer.
function sized(height,draw,label){
 const node=el('div',{class:'rx-chart',role:'img','aria-label':label,style:'height:'+height+'px'}),tip=bubble();let was=0;
 const watch=new ResizeObserver(()=>{if(!node.isConnected)return watch.disconnect();const w=Math.floor(node.clientWidth);if(w<40||w===was)return;was=w;tip.hide();node.replaceChildren(...[draw(w,tip)].flat().filter(Boolean),tip.node);});
 requestAnimationFrame(()=>watch.observe(node));return node;
}
// A round top for an axis of four steps.
function topOf(max){if(!(max>0))return 4;const raw=max/4,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw);return s*4;}
// The marks of an axis from 0: three to five round whole steps, ending as near over the highest as they can.
function ticksOf(max){
 if(!(max>3))return [0,1,2,3];const p=10**Math.floor(Math.log10(max/3));let best=null;
 for(const step of [.5,1,2,2.5,5,10].map(x=>x*p).filter(Number.isInteger)){const n=Math.ceil(max/step-1e-9);if(n>=3&&n<=5&&(!best||step*n<best[0]*best[1]))best=[step,n];}
 return Array.from({length:best[1]+1},(_,i)=>best[0]*i);
}
// The words of a money scale: $5,000, $20k, $1.5M.
export const moneyAxis=v=>v>=1e6?'$'+Math.round(v/1e4)/100+'M':v>=1e4?'$'+Math.round(v/100)/10+'k':'$'+Math.round(v).toLocaleString('en-US');
// A soft line through points [[x, y]] from left to right. It passes through every one and never goes above or below the two it
// joins (Fritsch–Carlson), so a running sum never seems to fall and no month seems higher than it was.
function curve(P){
 const n=P.length;if(n<2)return n?'M'+P[0].map(v=>v.toFixed(1)).join(' '):'';
 const dx=[],d=[],m=[];for(let i=0;i<n-1;i++){dx[i]=P[i+1][0]-P[i][0];d[i]=(P[i+1][1]-P[i][1])/dx[i];}
 for(let i=0;i<n;i++)m[i]=i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:3*(dx[i-1]+dx[i])/((2*dx[i]+dx[i-1])/d[i-1]+(dx[i]+2*dx[i-1])/d[i]);
 for(const [e,i] of [[0,0],[n-1,n-2]])if(Math.abs(m[e])>3*Math.abs(d[i]))m[e]=3*d[i];
 const f=v=>v.toFixed(1);let out='M'+f(P[0][0])+' '+f(P[0][1]);
 for(let i=0;i<n-1;i++){const h=dx[i]/3;out+='C'+[P[i][0]+h,P[i][1]+m[i]*h,P[i+1][0]-h,P[i+1][1]-m[i+1]*h,P[i+1][0],P[i+1][1]].map(f).join(' ');}
 return out;
}
// The colour under a line, thinner towards the foot.
let fades=0;
function fade(color,top=.24){const id='rx-fade-'+(++fades);return [svg('defs',{},svg('linearGradient',{id,x1:0,y1:0,x2:0,y2:1},svg('stop',{offset:'0','stop-color':color,'stop-opacity':top}),svg('stop',{offset:'1','stop-color':color,'stop-opacity':0}))),'url(#'+id+')'];}
const heat=(top,foot)=>{const id='rx-heat-'+(++fades);return [svg('defs',{},svg('linearGradient',{id,gradientUnits:'userSpaceOnUse',x1:0,y1:foot,x2:0,y2:top},HEAT.map((c,i)=>svg('stop',{offset:[0,.35,.7,1][i],'stop-color':c})))),'url(#'+id+')'];};
const mist=(top,foot)=>{const id='rx-mist-'+(++fades);return [svg('defs',{},svg('linearGradient',{id,gradientUnits:'userSpaceOnUse',x1:0,y1:foot,x2:0,y2:top},[[0,HEAT[0],0],[.4,HEAT[1],.09],[.7,HEAT[2],.17],[1,HEAT[3],.3]].map(([o,c,a])=>svg('stop',{offset:o,'stop-color':c,'stop-opacity':a})))),'url(#'+id+')'];};
// Along the days: pale where the period starts, full at the point it has come to.
const DAWN=[[0,PAL.dawn[0],.28],[.3,PAL.dawn[1],.75],[.7,PAL.dawn[2],1],[1,PAL.dawn[3],1]];
const dawn=(from,to)=>{const id='rx-dawn-'+(++fades);return [svg('defs',{},svg('linearGradient',{id,gradientUnits:'userSpaceOnUse',x1:from,y1:0,x2:Math.max(to,from+1),y2:0},DAWN.map(([o,c,a])=>svg('stop',{offset:o,'stop-color':c,'stop-opacity':a})))),'url(#'+id+')'];};
const dawnAt=t=>{t=Math.max(0,Math.min(1,t));const i=t<=.3?0:t<=.7?1:2,[o,c]=DAWN[i],[q,e]=DAWN[i+1],f=(t-o)/(q-o),h=x=>[1,3,5].map(k=>parseInt(x.slice(k,k+2),16)),a=h(c),b=h(e);return '#'+a.map((v,k)=>Math.round(v+(b[k]-v)*f).toString(16).padStart(2,'0')).join('');};
// The light under the line, thinner towards the foot.
const veil=(top,foot)=>{const g='rx-veil-'+(++fades),m='rx-mask-'+fades;return [svg('defs',{},svg('linearGradient',{id:g,gradientUnits:'userSpaceOnUse',x1:0,y1:top,x2:0,y2:foot},svg('stop',{offset:0,'stop-color':'#fff','stop-opacity':.42}),svg('stop',{offset:1,'stop-color':'#fff','stop-opacity':0})),svg('mask',{id:m,maskUnits:'userSpaceOnUse',x:0,y:0,width:4000,height:2000},svg('rect',{width:4000,height:2000,fill:`url(#${g})`}))),'url(#'+m+')'];};
const beam=(x,y0,y1)=>svg('line',{x1:x,y1:y0,x2:x+.01,y2:y1,class:'rx-beam'});
const lit=(x,y,c)=>[svg('circle',{cx:x,cy:y,r:24,fill:c,'fill-opacity':.10}),svg('circle',{cx:x,cy:y,r:15,fill:c,'fill-opacity':.2}),svg('circle',{cx:x,cy:y,r:7,fill:c,class:'rx-star'})];
const pour=(c,to=.28,top=1)=>{const id='rx-pour-'+(++fades);return [svg('defs',{},svg('linearGradient',{id,x1:0,y1:0,x2:0,y2:1},svg('stop',{offset:0,'stop-color':c,'stop-opacity':top}),svg('stop',{offset:1,'stop-color':c,'stop-opacity':to}))),'url(#'+id+')'];};
const aura=node=>{node.classList.add('is-aura');return node;};
// The colour a height has on that scale (0–1).
function heatAt(t){const o=[0,.35,.7,1],i=t<=.35?0:t<=.7?1:2,f=Math.max(0,Math.min(1,(t-o[i])/(o[i+1]-o[i]))),h=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)),a=h(HEAT[i]),b=h(HEAT[i+1]);return '#'+a.map((v,k)=>Math.round(v+(b[k]-v)*f).toString(16).padStart(2,'0')).join('');}
// The small dark card. pin: kept on the chart, over one point. bubble: under the pointer; rows [[label, value, colour]].
const pin=(x,y,text,W,cls='')=>{const n=el('span',{class:'rx-pin'+(cls?' '+cls:''),'aria-hidden':'true',style:`left:${x}px;top:${y}px`,text});
 // Near an edge the card stays inside; its point stays on x.
 if(W)requestAnimationFrame(()=>{const half=n.offsetWidth/2,to=Math.max(half,Math.min(W-half,x));if(half&&to!==x){n.style.left=to+'px';n.style.setProperty('--at',x-to+'px');}});return n;};
function bubble(){
 const node=el('span',{class:'rx-bubble','aria-hidden':'true'});node.hidden=true;
 return {node,hide(){node.hidden=true;},
  show(x,y,title,rows,side=0,above=0){
   node.replaceChildren(el('small',{text:title}),...rows.filter(Boolean).map(([label,value,color])=>el('span',{},color?el('i',{style:'--c:'+color}):null,label?el('em',{text:label}):null,el('b',{text:value}))));node.hidden=false;
   const box=node.parentElement,W=box.clientWidth,H=box.clientHeight,w=node.offsetWidth,h=node.offsetHeight;
   node.style.left=(side?(x+side+w>W?Math.max(0,x-side-w):x+side):Math.max(0,Math.min(W-w,x-w/2)))+'px';node.style.top=Math.max(-above,Math.min(H-h,side?y:y-h-8))+'px';
  }};
}

// --- Boxes ---
export const heading=(title,{tip,right=[],tag='h3'}={})=>el('div',{class:'rx-head'},el(tag,{},title,tip?infoTip(tip,(typeof title==='string'?title:'この表')+'の説明'):null),right.length?el('span',{class:'rx-right'},right.filter(Boolean)):null);
export const box=(title,opts={},...kids)=>el('article',{class:'rx-box rx-pad '+(opts.cls||'')},heading(title,opts),...kids.filter(Boolean));
export const more=(text,go)=>typeof go==='string'?el('a',{class:'rx-more',href:go,text}):button(text,go,{class:'rx-more'});
export const key=items=>el('span',{class:'rx-key'},items.filter(Boolean).map(([text,color,kind])=>el('span',{},el('i',{class:kind?'is-'+kind:'',style:'--c:'+color}),text)));
export const row=(cls,...kids)=>el('div',{class:'rx-row '+cls},kids.filter(Boolean));
export const note=(label,value,cls='')=>el('p',{class:'rx-note '+cls},el('span',{},label),el('b',{},value));

// The strip of numbers: the one pressed leads the box under it. cells: [{k, label, period, value, minus, move (▲ 13%), sub}].
// A cell with wide (a share, 1 by default) gets that much of the strip, for a name that would be cut.
export function hero(cells,on,press,...panel){
 return el('section',{class:'rx-box rx-hero'},el('div',{class:'rx-strip',role:'tablist','aria-label':'数字の種類',style:'--n:'+cells.length+(cells.some(c=>c.wide)?';grid-template-columns:'+cells.map(c=>'minmax(0,'+(c.wide||1)+'fr)').join(' '):'')},cells.map(c=>
  button([el('span',{class:'rx-cell-name'},c.label,c.period?el('i',{text:c.period}):null),el('b',{class:c.minus?'is-minus':'',text:c.value}),el('span',{class:'rx-cell-sub'},c.move?el('em',{text:c.move}):null,el('small',{text:c.sub||' '}))],()=>press(c.k),
   {class:'rx-cell'+(c.k===on?' is-on':''),role:'tab','aria-selected':String(c.k===on),title:c.label+' '+c.value+(c.move?'　'+c.move:'')+(c.sub?'　'+c.sub:'')}))),...panel.flat().filter(Boolean));
}
export const panel=(title,opts,...kids)=>el('div',{class:'rx-pad '+(opts?.cls||'')},heading(title,opts||{}),...kids.filter(Boolean));
export const halves=(a,b)=>el('div',{class:'rx-halves'},a,b);

// --- Rankings and shares ---
// A name, its number and a share over a bar. items [{label, value, text, side, color, open, title}].
// A service keeps one colour in every chart, whoever and whichever month is shown.
const SERVICES=['不用品回収 2トン車','不用品回収 1トン車','エアコンの取り外し・取り付け','不用品回収 軽トラ','ハウスクリーニング 2寝室'];
export const serviceColor=s=>{let i=SERVICES.indexOf(s);if(i<0)i=SERVICES.push(s)-1;return KINDS[i]||TONE.grey;};
// The parts of one whole as a ring, the whole in its middle, the names and numbers under it. items as shares().
export function ring(items,{total,word:say=''}={}){
 const sum=items.reduce((n,x)=>n+Math.max(0,x.value),0),r=62,C=2*Math.PI*r,gap=items.filter(x=>x.value>0).length>1?5:0;let at=0;
 return el('div',{class:'rx-ringbox'},el('div',{class:'rx-donut',role:'img','aria-label':say+' '+total},svg('svg',{viewBox:'0 0 148 148',width:148,height:148,'aria-hidden':'true'},svg('circle',{cx:74,cy:74,r,class:'rx-ring-bed'}),
   sum?items.filter(x=>x.value>0).map(x=>{const len=x.value/sum*C,seg=svg('circle',{cx:74,cy:74,r,class:'rx-ring-part',stroke:x.color,'stroke-dasharray':`${Math.max(1,len-gap)} ${C}`,'stroke-dashoffset':-at-gap/2,transform:'rotate(-90 74 74)'},svg('title',{},x.label+' '+x.text));at+=len;return seg;}):null),
   el('span',{},el('small',{text:say}),el('b',{text:total}))),el('div',{class:'rx-names'},items.map(x=>[el('i',{style:'--c:'+x.color}),x.open&&x.value?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),el('b',{text:x.text}),el('small',{text:x.side??''})])));
}
// From many to few: each step as wide as its count, its number in it, its name and share beside. items [{label, value, text, side, open, title}].
export function funnel(items){
 const top=Math.max(1,...items.map(x=>x.value)),n=items.length,W=138,H=48,none=!items.some(x=>x.value),cut=i=>1-i*.7/n,w=i=>none?W*cut(i):Math.max(20,items[i].value/top*W),low=i=>i<n-1?Math.min(w(i),Math.max(w(i+1),w(i)*.6)):w(i)*.66;
 return el('div',{class:'rx-funnel'},svg('svg',{viewBox:`0 -9 ${W} ${n*H+18}`,width:W,height:n*H+18,'aria-hidden':'true'},[...items.keys()].reverse().map(i=>{const a=w(i),b=low(i),y=i*H,h=H-4,ra=Math.max(3,a*.06),rb=Math.max(2,b*.06),l=(W-a)/2,m=(W-b)/2,c=items[i].value?dawnAt(.32+i*.68/Math.max(1,n-1)):'#dfe3e6',id='rx-fun-'+(++fades);
   return svg('g',{},svg('defs',{},svg('linearGradient',{id,x1:0,y1:0,x2:1,y2:0},svg('stop',{offset:0,'stop-color':c}),svg('stop',{offset:.42,'stop-color':c,'stop-opacity':.7}),svg('stop',{offset:1,'stop-color':c}))),
    svg('path',{d:`M${l} ${y}C${l+(m-l)*.25} ${y+h*.5} ${m} ${y+h*.55} ${m} ${y+h}A${b/2} ${rb} 0 0 0 ${m+b} ${y+h}C${m+b} ${y+h*.55} ${l+a-(m-l)*.25} ${y+h*.5} ${l+a} ${y}A${a/2} ${ra} 0 0 1 ${l} ${y}Z`,fill:`url(#${id})`}),svg('ellipse',{cx:W/2,cy:y,rx:a/2,ry:ra,fill:c,'fill-opacity':i?.55:.9}),svg('ellipse',{cx:W/2,cy:y,rx:a/2-3,ry:Math.max(1,ra-2),fill:'#fff','fill-opacity':.28}));})),
  el('div',{class:'rx-funnel-names',style:'--h:'+H+'px'},items.map(x=>el('div',x.title?{title:x.title}:{},x.open?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),el('b',{text:x.text}),el('small',{text:x.side??''})))));
}
export function ranks(items,{max,empty='この期間の記録はありません。'}={}){
 const top=max||Math.max(0,...items.map(x=>Math.abs(x.value)))||1;
 return items.length?el('div',{class:'rx-ranks'},items.map(x=>el('div',{class:'rx-rank',...(x.title?{title:x.title}:{})},x.open?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),
  el('b',{class:x.value<0?'is-minus':'',text:x.text}),el('small',{text:x.side??''}),el('i',{style:`--v:${Math.max(x.value?1:0,Math.abs(x.value)/top*100)}%;--c:${x.value<0?TONE.minus:x.color||TONE.sales}`})))):el('p',{class:'rx-empty',text:empty});
}
// Numbers alone, one under another: the rest between two charts. items [{label, text, side, color (a dot), open, title, bad}].
export function amounts(items,{empty='この期間の記録はありません。'}={}){
 return items.length?el('div',{class:'rx-figures'},items.map(x=>el('div',{class:x.bad?'is-bad':'',...(x.title?{title:x.title}:{})},x.color?el('i',{style:'--c:'+x.color}):null,x.open&&x.value?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),el('b',{class:x.value<0?'is-minus':'',text:x.text}),el('small',{text:x.side??''})))):el('p',{class:'rx-empty',text:empty});
}
// Two or three numbers side by side.
export const pair=items=>el('div',{class:'rx-pair'},items.map(x=>el('div',{},el('small',{text:x.label}),el('b',{},x.open&&x.value?button(x.text,x.open,{class:'rx-link'}):x.text),el('small',{text:x.side??''}))));
// The parts of one whole as one bar, their names and numbers under it. items [{label, value, text, side, color, open}].
export function shares(items){
 const total=items.reduce((n,x)=>n+Math.max(0,x.value),0);
 return el('div',{class:'rx-shares'},el('div',{class:'rx-seg','aria-hidden':'true'},total?items.filter(x=>x.value>0).map(x=>el('i',{style:`--c:${x.color};flex:${x.value/total*100} 0 0`,title:x.label+' '+x.text})):el('i',{style:'--c:#eef1f4;flex:1'})),
  el('div',{class:'rx-names'},items.map(x=>[el('i',{style:'--c:'+x.color}),x.open&&x.value?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),el('b',{text:x.text}),el('small',{text:x.side??(total?Math.round(x.value/total*100)+'%':'—')})])));
}

// --- Charts ---
// How the period adds up, over the one before (the pale line behind). now, was: the running sums, one a day (now may stop at today);
// names: each day's words; short: the axis's; tags: the two periods' names; fmt: the exact number; axis: the short one.
export function upLine({now,was,names,short,tags,fmt,axis,height=232}){
 // The numbers on the line are never shortened to $19.8k: whole dollars, the cents in the card.
 const say=v=>fmt(v).includes('.')?fmt(Math.round(v)).replace(/\.00$/,''):fmt(v);
 const n=Math.max(names.length,was?.length||0,2),max=topOf(Math.max(0,...now,...(was||[]))),L=30,T=54,B=30;
 return aura(sized(height,(W,tip)=>{
  const R=88,H=height,x=i=>L+i*(W-L-R)/(n-1),y=v=>T+(H-T-B)*(1-v/max),at=v=>v.map((q,i)=>[x(i),y(Math.max(0,q))]);
  const last=now.length-1,step=Math.max(1,Math.round((names.length-1)/5)),marks=[...new Set([...Array(6)].map((_,i)=>i*step).filter(i=>i<names.length-Math.ceil(step/2)).concat(names.length-1))];
  const foot=y(0),end=Math.max(0,last),[dawnDefs,ink]=dawn(x(0),x(end)),[veilDefs,mask]=veil(last>=0?y(Math.max(...now)):0,foot),inkAt=i=>dawnAt(end?i/end:1);
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},dawnDefs,veilDefs,marks.map(i=>beam(x(i),T-30,foot)),was?.length>1?svg('path',{d:curve(at(was)),class:'rx-was'}):null,
   last>0?svg('g',{class:'rx-draw'},svg('path',{d:curve(at(now))+`L${x(last)} ${foot}L${x(0)} ${foot}Z`,fill:ink,mask}),svg('path',{d:curve(at(now)),class:'rx-glow',stroke:ink}),svg('path',{d:curve(at(now)),class:'rx-flow',stroke:ink})):null,
   marks.map(i=>word(x(i),H-9,short[i],'is-name')));
  if(was?.length)out.append(word(x(was.length-1)+12,y(was.at(-1))+4+(last===n-1&&Math.abs(y(was.at(-1))-y(now[last]))<9?14:0),say(was.at(-1)),'','start'));
  const ny=last>=0?y(now[last]):0;
  // The sum so far at each day named under the line, where there is room before the last.
  const mid=marks.filter(i=>i>0&&i<last&&x(last)-x(i)>74);
  if(last>=0)out.append(...mid.map(i=>svg('circle',{cx:x(i),cy:y(now[i]),r:4.5,class:'rx-knot',stroke:inkAt(i),fill:'#fff'})),...lit(x(last),ny,inkAt(last)));
  // The day under the pointer, its two sums in the card.
  const spot=svg('g',{class:'rx-spot'});out.append(spot);
  const show=e=>{const b=out.getBoundingClientRect(),i=Math.max(0,Math.min(names.length-1,Math.round((e.clientX-b.left-L)/((W-L-R)/(n-1))))),cx=x(i),k=was?Math.min(i,was.length-1):-1;
   spot.replaceChildren(line(cx,T,cx,y(0),'rx-cross'),...(k>=0&&k===i?[svg('circle',{cx,cy:y(was[k]),r:4,class:'rx-dot is-was'})]:[]),...(i<=last?[svg('circle',{cx,cy:y(now[i]),r:5,class:'rx-dot'})]:[]));
   tip.show(cx,T,names[i]+'まで',[i<=last?[tags[0],fmt(now[i]),dawnAt(1)]:null,was?.length?[tags[1],fmt(was[k]),'#b9c3ce']:null],14);};
  out.addEventListener('pointermove',show);out.addEventListener('pointerleave',()=>{spot.replaceChildren();tip.hide();});
  return [out,...mid.map(i=>pin(x(i),y(now[i])-9,say(now[i]),W,'is-soft')),last>=0?pin(x(last),ny-19,say(now[last]),W,'is-lead'):null];
 },tags[0]+' '+(now.length?fmt(now.at(-1)):'—')+(was?.length?'、'+tags[1]+' '+fmt(was.at(-1)):'')));
}
// One number by the month as a soft line over its fading colour, deeper under the period chosen. items [{label, title, value (null:
// no record, so no point, and the line stops there), text, on: in the period chosen}]: every point carries its number, the last one
// chosen in the dark card.
export function wave(items,{height=212,axis,color=TONE.sales,lead=true}={}){
 const ticks=ticksOf(Math.max(0,...items.map(x=>x.value??0))),max=ticks.at(-1),L=44,R=54,T=66,B=30,has=i=>items[i]?.value!=null,chosen=lead?items.findLastIndex((x,i)=>x.on&&has(i)):-1;
 return aura(sized(height,(W,tip)=>{
  const H=height,n=items.length,gap=(W-L-R)/Math.max(1,n-1),x=i=>n>1?L+i*gap:(L+W-R)/2,y=v=>T+(H-T-B)*(1-Math.max(0,v)/max),P=items.map((m,i)=>[x(i),y(m.value??0)]);
  // The months in a row that have a record, each its own line.
  const runs=[];items.forEach((m,i)=>{if(has(i))has(i-1)?runs.at(-1).push(i):runs.push([i]);});
  const foot=y(0),long=runs.filter(r=>r.length>1),of=r=>r.map(i=>P[i]),pins=[],begin=items.findIndex((m,i)=>has(i)),end=Math.max(begin,items.findLastIndex((m,i)=>has(i))),ink=i=>dawnAt(end>begin?(i-begin)/(end-begin):1);
  const [dawnDefs,stroke]=dawn(x(Math.max(0,begin)),x(Math.max(0,end))),[veilDefs,mask]=veil(Math.min(foot-1,...P.filter((_,i)=>has(i)).map(p=>p[1])),foot);
  const marks=[...long.map(r=>svg('g',{class:'rx-draw'},svg('path',{d:curve(of(r))+`L${P[r.at(-1)][0]} ${foot}L${P[r[0]][0]} ${foot}Z`,fill:stroke,mask}),svg('path',{d:curve(of(r)),class:'rx-glow',stroke}),svg('path',{d:curve(of(r)),class:'rx-flow',stroke}))),
   ...items.flatMap((m,i)=>!has(i)?[]:i===chosen?lit(x(i),P[i][1],ink(i)):[svg('circle',{cx:x(i),cy:P[i][1],r:4.5,class:'rx-knot',stroke:ink(i),fill:'#fff'})])];
  // Every top has its number, above the one before it where the two would touch; the one chosen in the dark card.
  const said=[];
  items.forEach((m,i)=>{if(has(i)){const low=i!==chosen&&has(i-1)&&has(i+1)&&P[i-1][1]<P[i][1]-14&&P[i+1][1]<P[i][1]-14&&P[i][1]+36<foot,half=m.text.length*3.7,hit=t=>said.some(s=>Math.abs(s[0]-x(i))<s[2]+half&&Math.abs(s[1]-t)<14);let top=P[i][1]+(low?32:i===chosen?-19:-9);if(!low&&i!==chosen)for(const d of [0,-14,-28])if(!hit(top+d)){top+=d;break;}said.push([x(i),top,half]);pins.push(pin(x(i),top,m.text,W,i===chosen?'is-lead':low?'is-soft is-low':'is-soft'));}});
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},dawnDefs,veilDefs,items.map((m,i)=>beam(x(i),T-34,foot)),marks,items.map((m,i)=>has(i)?null:word(x(i),foot-8,m.text)),items.map((m,i)=>word(i||n<2||gap-(m.label.length+items[1].label.length)*3.4>10?Math.max(m.label.length*3.6+3,x(i)):Math.max(m.label.length*3.6+3,x(i)-10),H-9,m.label,m.on?'is-strong':'is-name')));
  const spot=svg('g',{class:'rx-spot'});out.append(spot);
  out.addEventListener('pointermove',e=>{const b=out.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.round((e.clientX-b.left-L)/gap)));spot.replaceChildren(line(x(i),T,x(i),y(0),'rx-cross'),...(has(i)?[svg('circle',{cx:x(i),cy:P[i][1],r:6,class:'rx-dot',style:'fill:'+ink(i)})]:[]));tip.show(x(i),T,items[i].label,[['',items[i].title||items[i].text,ink(i)]],30);});
  out.addEventListener('pointerleave',()=>{spot.replaceChildren();tip.hide();});
  return [out,...pins];
 },items.map(x=>x.label+' '+x.text).join('、')));
}
// The people (or things) side by side: the number, its bar, what stands under it. items [{node, name, value, text, full, on (the most:
// the full colour, its number in the dark card), was, wasText, open, title}]; was: the period before, the pale bar behind.
// Among many, a long number is said shorter (axis: $123.5k); the card and the table have it whole.
export function columns(items,{axis,nowName='',wasName='',height=164}={}){
 const max=Math.max(1e-9,...items.map(x=>Math.max(x.value,x.was||0))),kind=look(),face=kind==='1'?32:0,most=Math.max(1e-9,...items.map(x=>x.value)),room=height-44-face,px=v=>Math.max(v>0?2:0,Math.round(v/max*room)),tip=bubble();
 const node=el('div',{class:'rx-cols is-aura is-look1',style:`--n:${items.length};--h:${height}px`},
  items.map(x=>{
   const h=px(x.value),c=heatAt(x.value/most),parts=(kind==='2'&&x.parts||[]).filter(p=>p.value>0),sum=parts.reduce((n,p)=>n+p.value,0)||1;
   const fill=kind==='2'&&parts.length?el('i',{class:'is-parts',style:`height:${h}px`},parts.map(p=>el('s',{style:`flex:${p.value/sum*100} 0 0;background:${p.color}`}))):el('i',{style:`height:${h}px;background:${kind==='3'?`linear-gradient(${c},${c}14)`:`linear-gradient(${c},color-mix(in srgb,${c} 30%,#fff))`}`});
   const words=items.length>14&&x.text.length>7?axis(x.value):x.text,[avatar,...rest]=x.foot;
   const b=button([el('span',{class:'rx-col-bars'},kind==='3'?el('u',{class:'is-track',style:`height:${room}px`}):x.was!=null&&kind==='1'?el('u',{style:`height:${px(x.was)}px`}):null,fill,face?el('span',{class:'rx-col-face',style:`bottom:${h-6}px`},avatar):null,el('b',{class:(x.on?'rx-pin is-lead':'')+(x.value<0?' is-minus':''),style:`bottom:${h+face+(x.on?12:3)}px`,text:words})),...(face?rest:x.foot)],x.open,{class:'rx-colbtn'+(x.on?' is-on':'')+(x.cls?' '+x.cls:''),'aria-label':x.title});
   const show=()=>{const r=b.getBoundingClientRect(),o=node.getBoundingClientRect();tip.show(r.left-o.left+r.width/2,height-px(Math.max(x.value,x.was||0))-(x.on?36:18),x.name,[[x.was!=null?nowName:'',x.full,c],x.was!=null?[wasName,x.wasText,'#c9d3dc']:null],0,72);};
   b.addEventListener('pointerenter',e=>e.pointerType==='mouse'&&show());b.addEventListener('pointerleave',tip.hide);b.addEventListener('focus',()=>b.matches(':focus-visible')&&show());b.addEventListener('blur',tip.hide);return b;}),tip.node);
 return node;
}
// Upright bars with their numbers. items [{label, title, bars: [{value, color, text, plan (a paler part on top), back (the period
// before: the wider pale bar behind the first)}]}]; many bars show the numbers of the highest, the rest on the pointer.
// lead: the bar whose number is the light ('best', or 'last' for the month it has come to).
// lead: 'best' the highest has the tag, 'last' the last one, 'at' the one at `at` (today: even at 0), 'none' no one; on: its label is in bold.
// all: among many, each bar above 0 has its number where there is room, the peaks and valleys first.
export function upright(items,{height=220,wide=46,lead='best',at=-1,all=false}={}){
 const many=items.length>14,sum=b=>b.value+(b.plan||0),max=Math.max(0,...items.flatMap(x=>x.bars.map(sum)))||1;
 const best=items.reduce((m,x,i)=>x.bars[0].value>(items[m]?.bars[0].value??0)?i:m,0),star=lead==='at'?at:lead==='last'?items.length-1:lead==='none'?-1:best,every=Math.ceil(items.length/16);
 return aura(sized(height,(W,tip)=>{
  const H=height,base=H-30,L=16,g=(W-2*L)/Math.max(1,items.length),y=v=>base-v/max*(base-58),pins=[],taken=[];
  // parts [{value, color, label}]: what one bar is made of, the first at the foot.
  const pile=(X,w,b)=>{let sofar=0;const list=b.parts.filter(p=>p.value>0);return list.map((p,k)=>{const from=sofar;sofar+=p.value;return bar(X,w,from,sofar,p.color,'rx-part',k<list.length-1);});};
  const bar=(X,w,from,to,color,cls,flat)=>{const t=y(to),h=y(from)-t,r=flat?0:Math.min(w/2,h,many?7:11);return h>0.4?svg('path',{d:`M${X} ${y(from)}v${-(h-r)}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}v${h-r}z`,fill:color,class:cls}):null;};
  const X=items.map((x,i)=>{const back=x.bars.find(b=>b.back),front=x.bars.filter(b=>!b.back),k=front.length,gap=many?1:5,w=Math.min(back?wide*.7:wide/(k>1?1.35:1),(g*(many?.6:.62)-gap*(k-1))/k);return {back,front,gap,w,from:L+i*g+(g-w*k-gap*(k-1))/2,mid:L+i*g+g/2};});
  const topY=b=>y(sum(b))-9,starX=X[star]?X[star].from+X[star].w/2:0,shine=lead==='at'?!!X[star]?.front[0]:X[star]?.front[0]?.value>0;
  if(shine)pins.push(pin(starX,y(sum(X[star].front[0]))-9,X[star].front[0].text,W,'is-lead'+(X[star].front[0].bad?' is-bad':'')));
  // Among many: the next highest too, where their numbers have room.
  if(many&&!all){if(shine)taken.push(starX);items.map((x,i)=>i).filter(i=>i!==star&&X[i].front[0].value>max*.45).sort((a,b)=>X[b].front[0].value-X[a].front[0].value).forEach(i=>{const at=X[i].mid;if(taken.length<7&&taken.every(t=>Math.abs(t-at)>74)){taken.push(at);pins.push(pin(at,y(sum(X[i].front[0]))-3,X[i].front[0].text,W,'is-soft'));}});}
  if(many&&all){const v=i=>X[i]?.front[0]?.value??0,room=(a,b)=>(a.length+b.length)*4+18,put=[];if(shine)put.push([starX,X[star].front[0].text]);
   const ext=i=>(v(i)>=v(i-1)&&v(i)>=v(i+1))||(v(i)<=v(i-1)&&v(i)<=v(i+1));
   items.map((x,i)=>i).filter(i=>i!==star&&v(i)>0).sort((a,b)=>(ext(b)-ext(a))||(v(b)-v(a))).forEach(i=>{const at=X[i].mid,t=X[i].front[0].text;if(put.every(([px,pt])=>Math.abs(px-at)>room(pt,t))){put.push([at,t]);pins.push(pin(at,y(sum(X[i].front[0]))-3,t,W,'is-soft'));}});}
  const wordsOf=(x,i)=>{const {back,front,gap,w,from,mid}=X[i],bw=w+Math.min(12,g*(many?.24:.2)),none=!many&&front.every(b=>!sum(b));
   const texts=many?[]:none?[{x:mid,y:base-10,text:front[0].text,cls:''}]:front.map((b,j)=>({x:from+j*(w+gap)+w/2,y:topY(b),text:b.text,cls:j?'is-name':'is-strong'})).filter((t,j)=>!(i===star&&shine&&!j));
   if(texts.length>1&&!none){const a=texts[0],b=texts[1],need=(a.text.length+b.text.length)*3.8+8;if(Math.abs(a.y-b.y)<15&&b.x-a.x<need){const push=(need-(b.x-a.x))/2;a.x-=push;b.x+=push;}}
   // The number beside the one in the tag steps clear of the tag, where they are at the same height.
   if(i===star&&shine&&!many&&texts[0]){const t=texts[0],py=y(sum(front[0]))-9,clear=starX+front[0].text.length*4+25+t.text.length*3.6;if(t.y>py-50&&t.y<py+4&&t.x<clear)t.x=clear;}
   if(!many&&back)texts.push({x:mid+bw/2+8,y:Math.min(base-6,topY(back)+16),text:back.text,cls:'',side:'start'});
   return texts;};
  // No two numbers on each other, none on another bar, none past the edge: it steps aside, then up, then over its month's first; where there is no room it is left to the tip.
  const words=items.map(wordsOf),half=t=>t.text.length*(t.cls==='is-name'?3.6:4.1),shut=[];
  if(!many){const hit=t=>shut.some(b=>t.x+half(t)>b[0]&&t.x-half(t)<b[1]&&t.y+3>b[2]&&t.y-13<b[3]);
   if(shine){const p=X[star].front[0],n=p.text.length*4+15,py=y(sum(p))-9;shut.push([starX-n,starX+n,py-34,py]);}
   X.forEach(c=>c.front.forEach((b,j)=>{if(sum(b)>0)shut.push([c.from+j*(c.w+c.gap)+1,c.from+j*(c.w+c.gap)+c.w-1,y(sum(b)),base]);}));
   for(const lead of [true,false])words.forEach((ts,i)=>{words[i]=ts.filter(t=>{if(t.side||(t.cls!=='is-name')!==lead)return true;const h=half(t),x0=t.x,y0=t.y;
    const top=ts[0]!==t&&ts[0].cls!=='is-name'?[[ts[0].x-x0,ts[0].y-13-y0],[ts[0].x-x0+8,ts[0].y-13-y0],[ts[0].x-x0-8,ts[0].y-13-y0]]:[];
    for(const [dx,dy] of [[0,0],[6,0],[12,0],[18,0],[-6,0],[0,-13],[8,-13],[-8,-13],[0,-26],...top]){t.x=Math.min(W-h-2,Math.max(h+2,x0+dx));t.y=y0+dy;if(t.y>10&&!hit(t)){shut.push([t.x-h,t.x+h,t.y-10,t.y]);return true;}}return false;});});}
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},items.map((x,i)=>{const {back,front,gap,w,from,mid}=X[i],bw=w+Math.min(12,g*(many?.24:.2)),texts=words[i];
   const col=svg('g',{class:'rx-col'+(i===star&&shine?' is-star':'')},svg('rect',{x:L+i*g,y:0,width:g,height:base,rx:8,class:'rx-hit'}),back?bar(mid-bw/2,bw,0,back.value,'#e9ecee','rx-back'):null,
    front.flatMap((b,j)=>{if(b.parts)return pile(from+j*(w+gap),w,b);const [defs,fill]=pour(b.bad&&b.color===TONE.cost?TONE.minus:!j&&i===star&&b.color===TONE.sales?PAL.star:b.color,b.bad?.82:.28);return [defs,bar(from+j*(w+gap),w,0,b.value,fill,'rx-pour',!!b.plan&&b.value>0),b.plan?bar(from+j*(w+gap),w,b.value,sum(b),b.planColor||TONE.soft):null];}),
    texts.map(t=>word(t.x,t.y,t.text,t.cls+' is-clear',t.side||'middle')),i%every===0?word(i||!items[1]||g-(x.label.length+items[1].label.length)*3.4>10?mid:Math.max(x.label.length*3.6+3,mid-10),H-10,x.label,x.on||i===star&&lead==='last'?'is-strong':'is-name'):null);
   const [head,...rest]=(x.title||x.label+'：'+x.bars.map(b=>b.text).join('・')).split('：'),lines=rest.join('：').split('・'),inks=x.bars.flatMap(b=>b.plan?[b.color,b.planColor||TONE.soft]:[b.color]);
   col.addEventListener('pointerenter',()=>tip.show(mid,Math.min(...x.bars.map(topY)),head,x.rows||lines.map((t,j)=>['',t,inks[j]])));col.addEventListener('pointerleave',tip.hide);
   return col;}));
  return [out,...pins];
 },items.map(x=>x.title||x.label+' '+x.bars.map(b=>b.text).join('・')).join('、')));
}
// From the first number down to what is left. items [{label, value (always the amount itself), kind ('start'|'minus'|'end'), color, text, sub, good: below 0 is not a loss (a refund of GST)}].
export function steps(items,{height=262}={}){
 let run=0;const list=items.map(x=>{const a=x.kind==='minus'?run:0,b=x.kind==='minus'?run-x.value:x.value;run=x.kind==='end'?run:b;return {...x,a,b,hi:Math.max(a,b),lo:Math.min(a,b),run:b};});
 const max=Math.max(0,...list.map(x=>x.hi)),min=Math.min(0,...list.map(x=>x.lo)),range=max-min||1,foot=items.some(x=>x.sub)?48:30;
 return aura(sized(height,W=>{
  const H=height,L=10,y=v=>52+(H-52-foot-6)*(max-v)/range,g=(W-2*L)/list.length,w=Math.min(84,g*.62),pins=[];
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},min<0?line(L,y(0),W-L,y(0),'rx-zero'):null,list.map((x,i)=>{const X=L+i*g+(g-w)/2,t=y(x.hi),h=Math.max(x.value?4:0,y(x.lo)-t),bad=x.value<0&&!x.good,c=bad?'#CF4030':x.kind==='end'?PAL.end:x.color,[defs,fill]=pour(c,bad?.78:x.kind==='minus'?.55:.32),n=list[i+1];
    if(x.kind==='end')pins.push(pin(X+w/2,t-10,x.text,W,'is-lead'+(bad?' is-bad':'')));
    // What is left flows on to the next step.
    const [bd,band]=n?pour(x.color,0,.2):[null,null],ny=n?y(x.run):0;
    return svg('g',{},svg('title',{},x.label+' '+x.text+(x.sub?'（'+x.sub+'）':'')),bd,n?svg('path',{d:`M${X+w} ${ny}H${X+g}V${Math.min(ny+30,H-foot)}H${X+w}Z`,fill:band}):null,defs,svg('rect',{x:X,y:t,width:w,height:h,rx:Math.min(10,h/2),fill,class:'rx-pour'}),
     x.kind==='end'?null:word(X+w/2,t-9,x.text,'is-strong is-clear'),word(X+w/2,H-foot+20,x.label,x.kind==='end'?'is-strong':'is-name'),x.sub?word(X+w/2,H-foot+37,x.sub):null);}));
  return [out,...pins];
 },items.map(x=>x.label+' '+x.text).join('、')));
}
// A few counts by the month, each a soft line named at its end. months [label]; series [{label, color, values}].
export function trends(months,series,{height=212,unit='回'}={}){
 const max=topOf(Math.max(4,...series.flatMap(s=>s.values)));
 return aura(sized(height,(W,tip)=>{
  const H=height,L=30,R=104,T=26,B=44,x=i=>L+i*(W-L-R)/Math.max(1,months.length-1),y=v=>T+(H-T-B)*(1-v/max);
  // The names at the ends keep a line apart.
  const ends=series.map((s,i)=>({i,y:y(s.values.at(-1))})).sort((a,b)=>a.y-b.y);ends.forEach((e,k)=>{if(k&&e.y-ends[k-1].y<16)e.y=ends[k-1].y+16;});const over=ends.at(-1).y-y(0);if(over>0)ends.forEach(e=>{e.y-=over;});
  const P=series.map(s=>s.values.map((v,i)=>[x(i),y(v)])),n=months.length-1;
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},months.map((m,i)=>beam(x(i),T-12,y(0))),
   months.map((m,i)=>word(x(i),H-9,m,'is-name')),n>0?series.map((s,k)=>{const [defs,fill]=fade(s.color,.16);return [defs,svg('path',{d:curve(P[k])+`L${x(n)} ${y(0)}L${x(0)} ${y(0)}Z`,fill})];}):null,
   series.map((s,k)=>[svg('path',{d:curve(P[k]),class:'rx-glow',stroke:s.color}),svg('path',{d:curve(P[k]),class:'rx-flow',stroke:s.color})]),series.map((s,k)=>P[k].map((q,i)=>i===n?lit(q[0],q[1],s.color):svg('circle',{cx:q[0],cy:q[1],r:4,class:'rx-knot',stroke:s.color,fill:'#fff'}))),
   ends.map(e=>word(W-R+22,e.y+4,series[e.i].label+' '+series[e.i].values.at(-1),'is-strong','start')),numbersOn());
  // Every point but the last (named at the end) has its number, above it or under it; the peaks and valleys first, and none on another.
  function numbersOn(){const said=[],out=[],list=[];series.forEach((s,k)=>s.values.forEach((v,i)=>{if(i<n){const a=s.values[i-1]??v,b=s.values[i+1]??v;list.push({k,i,v,ext:(v>=a&&v>=b)||(v<=a&&v<=b)});}}));
   list.sort((p,q)=>(q.ext-p.ext)||(q.v-p.v)).forEach(o=>{const [px,py]=P[o.k][o.i],t=String(o.v),h=t.length*3.6+5;for(const dy of [-9,17]){const ty=py+dy;if(ty<12||ty>y(0)+18)continue;if(said.every(([sx,sy,sh])=>Math.abs(sx-px)>sh+h||Math.abs(sy-ty)>12)&&P.every(l=>l.every(([qx,qy])=>Math.abs(qx-px)>h+5||ty<qy-5||ty-10>qy+5))){said.push([px,ty,h]);out.push(word(px,ty,t,'is-name is-clear'));break;}}});return out;}
  // The month under the pointer, every line's number in the card.
  const spot=svg('g',{class:'rx-spot'});out.append(spot);
  out.addEventListener('pointermove',e=>{const b=out.getBoundingClientRect(),i=Math.max(0,Math.min(n,Math.round((e.clientX-b.left-L)/((W-L-R)/Math.max(1,n)))));
   spot.replaceChildren(line(x(i),T,x(i),y(0),'rx-cross'),...series.map((s,k)=>svg('circle',{cx:x(i),cy:P[k][i][1],r:5,fill:s.color,class:'rx-mark'})));tip.show(x(i),T,months[i],series.map(s=>[s.label,s.values[i]+unit,s.color]),14);});
  out.addEventListener('pointerleave',()=>{spot.replaceChildren();tip.hide();});return out;
 },series.map(s=>s.label+'：'+months.map((m,i)=>m+' '+s.values[i]+unit).join('、')).join('。')));
}
// ひし形: one person on four counts against everyone's average (dashed). axes [{label, text}] (up, right, down, left); values, avg 0–1. 0 sits on
// a small diamond in the middle, so the shape stays one.
export function diamond(axes,values,avg,{height=196,bad=false}={}){
 return aura(sized(height,W=>{const cx=W/2,cy=height/2-2,r=Math.min(height/2-32,W/2-96),lift=v=>.1+.9*Math.max(0,Math.min(1,v||0)),at=(v,i)=>[[cx,cy-r*v],[cx+r*v,cy],[cx,cy+r*v],[cx-r*v,cy]][i],poly=(vs,f=lift)=>vs.map((v,i)=>at(f(v),i).join(',')).join(' ');
  return svg('svg',{viewBox:`0 0 ${W} ${height}`,width:W,height},[1,.55].map(v=>svg('polygon',{points:poly([v,v,v,v],x=>x),class:'rx-ring'})),line(cx,cy-r,cx,cy+r,'rx-rule'),line(cx-r,cy,cx+r,cy,'rx-rule'),svg('polygon',{points:poly(values),class:'rx-shape'+(bad?' is-bad':'')}),svg('polygon',{points:poly(avg),class:'rx-was'}),
   word(cx,cy-r-10,axes[0].label+' '+axes[0].text,'is-name'),word(cx+r+10,cy+4,axes[1].label+' '+axes[1].text,'is-name','start'),word(cx,cy+r+20,axes[2].label+' '+axes[2].text,'is-name'),word(cx-r-10,cy+4,axes[3].label+' '+axes[3].text,'is-name','end'));
 },axes.map(a=>a.label+' '+a.text).join('、')));
}

// --- Tables ---
// heads [[text or a th, class, width]]; rows: tr; foot: tr. min: the width under which the table scrolls in its box, the first column staying.
export function sheet(heads,rows,{foot,empty='この期間の記録はありません。',min=0,keep=false}={}){
 return el('div',{class:'rx-scroll'},el('table',{class:'rx-table'+(keep?' is-kept':''),style:min?'min-width:'+min+'px':''},
  el('colgroup',{},heads.map(h=>el('col',h[2]?{style:'width:'+h[2]+'px'}:{}))),
  el('thead',{},el('tr',{},heads.map(([t,cls])=>t instanceof Node?t:el('th',{scope:'col',class:cls||'',text:t})))),
  el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'is-none',text:empty}))),foot?el('tfoot',{},foot):null));
}
// A table's box: its name or the switch of tables on the left, its buttons on the right.
export const listBox=(title,{tip,right,cls=''}={},...kids)=>el('article',{class:'rx-box rx-list '+cls},heading(title,{tip,right}),...kids.filter(Boolean));
// A bar inside a cell, the number after it; mark: a tick (the plan).
export const inBar=(value,max,text,{color=TONE.sales,mark=null,width=130}={})=>el('span',{class:'rx-inbar'},el('span',{style:'width:'+width+'px'},el('i',{style:`width:${Math.max(value?1:0,Math.min(100,Math.abs(value)/(max||1)*100))}%;background:${value<0?TONE.minus:color}`}),mark!=null?el('u',{style:`left:${Math.min(100,mark/(max||1)*100)}%`}):null),el('b',{class:value<0?'is-minus':'',text}));

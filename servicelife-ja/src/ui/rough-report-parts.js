import {el,button} from './elements.js';
import {clipText,infoTip} from './rough-settings-view.js';

// The look of 集計レポート (2026-12-16, the six pictures the owner chose): white boxes with one thin line, a strip of five numbers that
// lead the box under them, charts with their numbers on them, and light tables. Only drawing: every number comes from
// rough-reports-view.js. Styles in rough-report.css; sizes 11・12・13・14・18px only (rough-scale.css).
//
// Colours by meaning, the same in every tab: 売上 blue, 経費 orange, 人件費 purple, 決済の手数料 ochre, 利益 teal. The paler
// steps of age (未収金) go from blue to dark red. A name and a number always stand beside a colour.
export const TONE={sales:'#2f6fd0',soft:'#9dbde9',cost:'#e0803a',staff:'#7a5cc7',fee:'#d6a01d',profit:'#12937f',grey:'#b9c3ce',warn:'#f0b04a',late:'#c9561f',bad:'#b03a12',minus:'#c62828'};
const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs={},...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!=null)n.setAttribute(k,v);n.append(...kids.flat().filter(x=>x!=null));return n;};
const word=(x,y,text,cls='',anchor='middle')=>svg('text',{x,y,'text-anchor':anchor,class:cls},text);
const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls});

// A chart drawn at the width it has, and again when that changes, so its words are never stretched. draw(width) → svg.
function sized(height,draw,label){
 const node=el('div',{class:'rx-chart',role:'img','aria-label':label,style:'height:'+height+'px'});let was=0;
 const watch=new ResizeObserver(()=>{if(!node.isConnected)return watch.disconnect();const w=Math.floor(node.clientWidth);if(w<40||w===was)return;was=w;node.replaceChildren(draw(w));});
 requestAnimationFrame(()=>watch.observe(node));return node;
}
// A round top for an axis of four steps.
function topOf(max){if(!(max>0))return 4;const raw=max/4,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw);return s*4;}

// --- Boxes ---
export const heading=(title,{tip,right=[],tag='h3'}={})=>el('div',{class:'rx-head'},el(tag,{},title,tip?infoTip(tip,(typeof title==='string'?title:'この表')+'の説明'):null),right.length?el('span',{class:'rx-right'},right.filter(Boolean)):null);
export const box=(title,opts={},...kids)=>el('article',{class:'rx-box rx-pad '+(opts.cls||'')},heading(title,opts),...kids.filter(Boolean));
export const more=(text,go)=>typeof go==='string'?el('a',{class:'rx-more',href:go,text}):button(text,go,{class:'rx-more'});
export const key=items=>el('span',{class:'rx-key'},items.filter(Boolean).map(([text,color,kind])=>el('span',{},el('i',{class:kind?'is-'+kind:'',style:'--c:'+color}),text)));
export const row=(cls,...kids)=>el('div',{class:'rx-row '+cls},kids.filter(Boolean));
export const note=(label,value,cls='')=>el('p',{class:'rx-note '+cls},el('span',{},label),el('b',{},value));

// The strip of numbers: the one pressed leads the box under it. cells: [{k, label, period, value, minus, move (▲ 13%), sub}].
export function hero(cells,on,press,...panel){
 return el('section',{class:'rx-box rx-hero'},el('div',{class:'rx-strip',role:'tablist','aria-label':'数字の種類',style:'--n:'+cells.length},cells.map(c=>
  button([el('span',{class:'rx-cell-name'},c.label,c.period?el('i',{text:c.period}):null),el('b',{class:c.minus?'is-minus':'',text:c.value}),el('span',{class:'rx-cell-sub'},c.move?el('em',{text:c.move}):null,el('small',{text:c.sub||' '}))],()=>press(c.k),
   {class:'rx-cell'+(c.k===on?' is-on':''),role:'tab','aria-selected':String(c.k===on),title:c.label+' '+c.value+(c.move?'　'+c.move:'')+(c.sub?'　'+c.sub:'')}))),...panel.flat().filter(Boolean));
}
export const panel=(title,opts,...kids)=>el('div',{class:'rx-pad '+(opts?.cls||'')},heading(title,opts||{}),...kids.filter(Boolean));
export const halves=(a,b)=>el('div',{class:'rx-halves'},a,b);

// --- Rankings and shares ---
// A name, its number and a share over a bar. items [{label, value, text, side, color, open, title}].
export function ranks(items,{max,empty='この期間の記録はありません。'}={}){
 const top=max||Math.max(0,...items.map(x=>Math.abs(x.value)))||1;
 return items.length?el('div',{class:'rx-ranks'},items.map(x=>el('div',{class:'rx-rank',...(x.title?{title:x.title}:{})},x.open?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),
  el('b',{class:x.value<0?'is-minus':'',text:x.text}),el('small',{text:x.side??''}),el('i',{style:`--v:${Math.max(x.value?1:0,Math.abs(x.value)/top*100)}%;--c:${x.value<0?TONE.minus:x.color||TONE.sales}`})))):el('p',{class:'rx-empty',text:empty});
}
// The parts of one whole as one bar, their names and numbers under it. items [{label, value, text, side, color, open}].
export function shares(items){
 const total=items.reduce((n,x)=>n+Math.max(0,x.value),0);
 return el('div',{class:'rx-shares'},el('div',{class:'rx-seg','aria-hidden':'true'},total?items.filter(x=>x.value>0).map(x=>el('i',{style:`--c:${x.color};flex:${x.value/total*100} 0 0`,title:x.label+' '+x.text})):el('i',{style:'--c:#eef1f4;flex:1'})),
  el('div',{class:'rx-names'},items.map(x=>[el('i',{style:'--c:'+x.color}),x.open&&x.value?button(x.label,x.open,{class:'rx-link',title:x.label}):clipText(x.label),el('b',{text:x.text}),el('small',{text:x.side??(total?Math.round(x.value/total*100)+'%':'—')})])));
}

// --- Charts ---
// How the period adds up, over the one before (dashed). now, was: the running sums, one a day (now may stop at today); names: each
// day's words; short: the axis's; tags: the two periods' names; fmt: the exact number; axis: the short one.
export function upLine({now,was,names,short,tags,fmt,axis,height=232}){
 const n=Math.max(names.length,was?.length||0,2),max=topOf(Math.max(0,...now,...(was||[]))),L=52,T=12,B=22;
 return sized(height,W=>{
  const R=66,H=height,x=i=>L+i*(W-L-R)/(n-1),y=v=>T+(H-T-B)*(1-v/max),path=v=>v.map((q,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(Math.max(0,q)).toFixed(1)).join('');
  const last=now.length-1,step=Math.max(1,Math.round((names.length-1)/5)),marks=[...new Set([...Array(6)].map((_,i)=>i*step).filter(i=>i<names.length-Math.ceil(step/2)).concat(names.length-1))];
  const out=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},[0,1,2,3,4].flatMap(i=>[line(L,y(max*i/4),W-R,y(max*i/4),i?'rx-rule':'rx-base'),word(L-8,y(max*i/4)+4,axis(max*i/4),'','end')]),
   last>=0?svg('path',{d:path(now)+`L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`,class:'rx-area'}):null,was?svg('path',{d:path(was),class:'rx-was'}):null,last>=0?svg('path',{d:path(now),class:'rx-now'}):null,
   marks.map(i=>word(x(i),H-5,short[i])));
  if(was?.length){const py=y(was.at(-1)),ny=last===n-1?y(now[last]):-99;out.append(word(W-R+10,(Math.abs(py-ny)<15?ny+(py>=ny?15:-15):py)+4,axis(was.at(-1)),'','start'));}
  if(last>=0)out.append(svg('circle',{cx:x(last),cy:y(now[last]),r:5,class:'rx-dot'}),word(x(last)+10,y(now[last])+4,axis(now[last]),'is-strong','start'));
  // The day under the pointer, its two sums in a card.
  const spot=svg('g',{class:'rx-spot'});out.append(spot);
  const show=e=>{const b=out.getBoundingClientRect(),i=Math.max(0,Math.min(names.length-1,Math.round((e.clientX-b.left-L)/((W-L-R)/(n-1))))),cx=x(i),w=176,left=cx-w-12<L?cx+12:cx-w-12;
   const lines=[i<=last?[tags[0],fmt(now[i]),'is-strong']:null,was?[tags[1],fmt(was[Math.min(i,was.length-1)]),'']:null].filter(Boolean);
   spot.replaceChildren(line(cx,T,cx,y(0),'rx-cross'),...(i<=last?[svg('circle',{cx,cy:y(now[i]),r:5,class:'rx-dot'})]:[]),svg('rect',{x:left,y:T+2,width:w,height:28+lines.length*18,rx:10,class:'rx-card'}),word(left+12,T+20,names[i]+'まで','','start'),
    ...lines.flatMap(([a,b2,c],k)=>[word(left+12,T+39+k*18,a,c,'start'),word(left+w-12,T+39+k*18,b2,c,'end')]));};
  out.addEventListener('pointermove',show);out.addEventListener('pointerleave',()=>spot.replaceChildren());return out;
 },tags[0]+' '+(now.length?fmt(now.at(-1)):'—')+(was?.length?'、'+tags[1]+' '+fmt(was.at(-1)):''));
}
// Upright bars with their numbers. items [{label, title, bars: [{value, color, text, plan (a paler part on top)}]}]; many bars show only
// the number of the highest, the rest on the pointer.
export function upright(items,{height=220,wide=46}={}){
 const many=items.length>14,max=Math.max(0,...items.flatMap(x=>x.bars.map(b=>b.value+(b.plan||0))))||1;
 const best=items.reduce((m,x,i)=>x.bars[0].value>(items[m]?.bars[0].value??0)?i:m,0),every=Math.ceil(items.length/16);
 return sized(height,W=>{
  const H=height,base=H-26,g=W/Math.max(1,items.length),y=v=>base-v/max*(H-54);
  const bar=(X,w,from,to,color)=>{const t=y(to),h=y(from)-t,r=Math.min(many?2:5,h,w/2);return h>0.4?svg('path',{d:`M${X} ${y(from)}v${-(h-r)}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}v${h-r}z`,fill:color}):null;};
  return svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},line(0,base,W,base,'rx-base'),items.map((x,i)=>{const k=x.bars.length,gap=many?1:4,w=Math.min(wide/(k>1?1.35:1),(g*(many?.78:.66)-gap*(k-1))/k),from=i*g+(g-w*k-gap*(k-1))/2;
   const texts=many?null:x.bars.map((b,j)=>({x:from+j*(w+gap)+w/2,y:y(b.value+(b.plan||0))-8,text:b.text}));
   // Two numbers side by side: the second stays clear of the first.
   if(texts?.length>1){const a=texts[0],b=texts[1],need=(a.text.length+b.text.length)*3.6+6;if(Math.abs(a.y-b.y)<14&&b.x-a.x<need){const push=(need-(b.x-a.x))/2;a.x-=push;b.x+=push;}}
   return svg('g',{class:'rx-col'},svg('title',{},x.title||x.label+'：'+x.bars.map(b=>b.text).join('・')),svg('rect',{x:i*g,y:0,width:g,height:base,class:'rx-hit'}),
    x.bars.flatMap((b,j)=>[bar(from+j*(w+gap),w,0,b.value,b.color),b.plan?bar(from+j*(w+gap),w,b.value,b.value+b.plan,b.planColor||TONE.soft):null]),
    texts?texts.map((t,j)=>word(t.x,t.y,t.text,j?'':'is-strong')):i===best&&x.bars[0].value?word(Math.max(34,Math.min(W-34,from+w/2)),y(x.bars[0].value+(x.bars[0].plan||0))-8,x.bars[0].text,'is-strong'):null,
    i%every===0?word(i*g+g/2,H-8,x.label,'is-name'):null);}));
 },items.map(x=>x.title||x.label+' '+x.bars.map(b=>b.text).join('・')).join('、'));
}
// From the first number down to what is left. items [{label, value (always the amount itself), kind ('start'|'minus'|'end'), color, text, sub, good: below 0 is not a loss (a refund of GST)}].
export function steps(items,{height=250}={}){
 let run=0;const list=items.map(x=>{const a=x.kind==='minus'?run:0,b=x.kind==='minus'?run-x.value:x.value;run=x.kind==='end'?run:b;return {...x,a,b,hi:Math.max(a,b),lo:Math.min(a,b),run:b};});
 const max=Math.max(0,...list.map(x=>x.hi)),min=Math.min(0,...list.map(x=>x.lo)),range=max-min||1,foot=items.some(x=>x.sub)?42:26;
 return sized(height,W=>{
  const H=height,y=v=>24+(H-24-foot-4)*(max-v)/range,g=W/list.length,w=Math.min(112,g*.68);
  return svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},line(0,y(0),W,y(0),'rx-base'),list.map((x,i)=>{const X=i*g+(g-w)/2,t=y(x.hi),h=Math.max(x.value?3:0,y(x.lo)-t);
   return svg('g',{},svg('title',{},x.label+' '+x.text+(x.sub?'（'+x.sub+'）':'')),i<list.length-1?line(X+w,y(x.run),X+g,y(x.run),'rx-join'):null,svg('rect',{x:X,y:t,width:w,height:h,rx:Math.min(5,h/2),fill:x.value<0&&!x.good?TONE.minus:x.color}),
    word(X+w/2,t-8,x.text,'is-strong'+(x.kind==='end'&&x.value<0&&!x.good?' is-minus':'')),word(X+w/2,H-foot+18,x.label,'is-name'),x.sub?word(X+w/2,H-foot+34,x.sub):null);}));
 },items.map(x=>x.label+' '+x.text).join('、'));
}
// A few counts by the month, each line named at its end. months [label]; series [{label, color, values}].
export function trends(months,series,{height=212,unit='回'}={}){
 const max=topOf(Math.max(4,...series.flatMap(s=>s.values)));
 return sized(height,W=>{
  const H=height,L=34,R=96,T=14,B=26,x=i=>L+i*(W-L-R)/Math.max(1,months.length-1),y=v=>T+(H-T-B)*(1-v/max);
  // The names at the ends keep a line apart.
  const ends=series.map((s,i)=>({i,y:y(s.values.at(-1))})).sort((a,b)=>a.y-b.y);ends.forEach((e,k)=>{if(k&&e.y-ends[k-1].y<16)e.y=ends[k-1].y+16;});const over=ends.at(-1).y-y(0);if(over>0)ends.forEach(e=>{e.y-=over;});
  return svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H},[0,1,2,3,4].flatMap(i=>[line(L,y(max*i/4),W-R,y(max*i/4),i?'rx-rule':'rx-base'),word(L-8,y(max*i/4)+4,String(max*i/4),'','end')]),
   months.map((m,i)=>word(x(i),H-6,m,'is-name')),series.map(s=>svg('path',{d:s.values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(''),class:'rx-line',stroke:s.color})),
   series.flatMap(s=>s.values.map((v,i)=>svg('circle',{cx:x(i),cy:y(v),r:4,fill:s.color,class:'rx-mark'},svg('title',{},months[i]+'：'+s.label+' '+v+unit)))),ends.map(e=>word(W-R+12,e.y+4,series[e.i].label+' '+series[e.i].values.at(-1),'is-strong','start')));
 },series.map(s=>s.label+'：'+months.map((m,i)=>m+' '+s.values[i]+unit).join('、')).join('。'));
}
// ひし形: one person on four counts against everyone's average (dashed). axes [{label, text}] (up, right, down, left); values, avg 0–1. 0 sits on
// a small diamond in the middle, so the shape stays one.
export function diamond(axes,values,avg,height=196){
 return sized(height,W=>{const cx=W/2,cy=height/2-2,r=height/2-32,lift=v=>.1+.9*Math.max(0,Math.min(1,v||0)),at=(v,i)=>[[cx,cy-r*v],[cx+r*v,cy],[cx,cy+r*v],[cx-r*v,cy]][i],poly=(vs,f=lift)=>vs.map((v,i)=>at(f(v),i).join(',')).join(' ');
  return svg('svg',{viewBox:`0 0 ${W} ${height}`,width:W,height},[1,.55].map(v=>svg('polygon',{points:poly([v,v,v,v],x=>x),class:'rx-ring'})),line(cx,cy-r,cx,cy+r,'rx-rule'),line(cx-r,cy,cx+r,cy,'rx-rule'),svg('polygon',{points:poly(values),class:'rx-shape'}),svg('polygon',{points:poly(avg),class:'rx-was'}),
   word(cx,cy-r-10,axes[0].label+' '+axes[0].text,'is-name'),word(cx+r+10,cy+4,axes[1].label+' '+axes[1].text,'is-name','start'),word(cx,cy+r+20,axes[2].label+' '+axes[2].text,'is-name'),word(cx-r-10,cy+4,axes[3].label+' '+axes[3].text,'is-name','end'));
 },axes.map(a=>a.label+' '+a.text).join('、'));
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

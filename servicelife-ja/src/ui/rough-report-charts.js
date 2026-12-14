import {el} from './elements.js';
import {clipText} from './rough-settings-view.js';

// The charts of 集計レポート (2026-12-15 本人「グラフっていうのは使い方によってはめちゃくちゃ見やすくなる…それプラス補助役として
// テキストでの数字」): plain SVG and boxes, no outside chart library. The chart leads; a short sentence with the numbers sits beside
// or under it. No 3D, glow, gradient or gauge.
//
// Colours by meaning (one place, the same in every tab): checked for colour blindness (protan ΔE 9.1, normal ΔE 19.8 between
// neighbours). Red is only for a minus. The lighter colours are always shown with their name and number beside them.
// 勤怠・チップ・GST are not money of the business's own (or not money at all): a quiet slate, apart from the five.
export const MEANING={売上:'#3a76c4',経費:'#e3803f',人件費:'#7a5cc7',決済の手数料:'#d6a01d',利益:'#17a088',入金:'#3a76c4',勤怠:'#5b7083',チップ:'#5b7083',GST:'#5b7083'};
export const SERIES=['#3a76c4','#e3803f','#17a088','#d6a01d','#d9739e','#7a5cc7'];
export const OTHER='#b9c0c8',MINUS='#c62828';
// The colour of the i-th item of a breakdown (fixed order, never cycled: past the sixth, the rest are その他).
export const colorAt=i=>SERIES[i]||OTHER;
const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs={},...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!=null)n.setAttribute(k,v);n.append(...kids.flat().filter(x=>x!=null));return n;};
const tip=(text)=>svg('title',{},text);
const pctOf=(v,total)=>total>0?Math.round(v/total*1000)/10:0;

// Folds a breakdown to at most 6 items, the rest as その他 (largest first). items: [{label, value, color?}].
export function fold(items,keep=6){
 const list=items.filter(x=>x.value>0.004).sort((a,b)=>b.value-a.value);
 if(list.length<=keep)return list;
 const rest=list.slice(keep-1);return [...list.slice(0,keep-1),{label:'その他',value:rest.reduce((n,x)=>n+x.value,0),color:OTHER}];
}

// ドーナツ: the parts of one whole, the whole in the middle. items [{label, value, color, text (the number to show)}];
// center {label, value}. size: the outside width in px.
export function donut(items,center,{size=180,fmt=v=>String(v)}={}){
 const total=items.reduce((n,x)=>n+Math.max(0,x.value),0),r=size/2,w=Math.round(size*0.16),R=r-2,ri=R-w;
 const g=svg('svg',{viewBox:`0 0 ${size} ${size}`,width:size,height:size,class:'rough-donut',role:'img','aria-label':items.map(x=>x.label+' '+(x.text??fmt(x.value))).join('、')});
 if(!total)g.append(svg('circle',{cx:r,cy:r,r:(R+ri)/2,fill:'none',stroke:'#eceff1','stroke-width':w}));
 let a=-Math.PI/2;
 for(const x of items){if(x.value<=0)continue;const da=x.value/total*Math.PI*2,b=a+da;
  const p=(ang,rad)=>[r+rad*Math.cos(ang),r+rad*Math.sin(ang)];const big=da>Math.PI?1:0;
  const [x1,y1]=p(a,R),[x2,y2]=p(b-0.0001,R),[x3,y3]=p(b-0.0001,ri),[x4,y4]=p(a,ri);
  g.append(svg('path',{d:`M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${ri} ${ri} 0 ${big} 0 ${x4} ${y4}Z`,fill:x.color,stroke:'#fff','stroke-width':2,class:'rough-donut-part'},tip(x.label+'：'+(x.text??fmt(x.value))+'（'+pctOf(x.value,total)+'%）')));
  a=b;}
 const mid=el('div',{class:'rough-donut-mid'},el('small',{text:center.label}),el('strong',{class:center.minus?'is-minus':'',text:center.value}));
 return el('div',{class:'rough-donut-box',style:`width:${size}px;height:${size}px`},g,mid);
}
// The names beside a donut: a mark of the colour, the name, the number and its share.
export function legend(items,{fmt=v=>String(v),share=true,of=items}={}){
 const total=of.reduce((n,x)=>n+Math.max(0,x.value),0);
 return el('ul',{class:'rough-legend'},items.map(x=>el('li',{},el('span',{class:'rough-legend-mark',style:'background:'+x.color}),el('span',{class:'rough-legend-name'},clipText(x.label)),
  el('strong',{class:x.minus?'is-minus':'',text:x.text??fmt(x.value)}),share?el('span',{class:'rough-legend-pct',text:total?pctOf(x.value,total)+'%':'—'}):null)));
}

// 横の棒: one item per row, the name on the left, the number at the end of its bar. items [{label, value, color, text, prev
// (the period before, a thin grey bar under it), minus, open}].
export function hbars(items,{fmt=v=>String(v),label=130}={}){
 const max=Math.max(0,...items.map(x=>Math.max(Math.abs(x.value),Math.abs(x.prev||0))))||1;
 const key=items.some(x=>x.prev!=null)?el('div',{class:'rough-hbar-key'},el('span',{class:'is-now',text:'この期間'}),el('span',{class:'is-prev',text:'前の期間'})):null;
 return el('div',{class:'rough-hbars',style:'--label:'+label+'px'},key,items.map(x=>{const w=v=>Math.min(100,Math.max(v?1:0,Math.abs(v)/max*100));
  const name=x.open?el('button',{type:'button',class:'rough-hbar-name rough-rep-open',onclick:x.open,title:x.label},x.label):el('span',{class:'rough-hbar-name'},clipText(x.label));
  return el('div',{class:'rough-hbar',title:x.label+'：'+(x.text??fmt(x.value))+(x.prev!=null?'（前の期間 '+(x.prevText??fmt(x.prev))+'）':'')},name,
   el('span',{class:'rough-hbar-track'},el('span',{class:'rough-hbar-line'},el('span',{class:'rough-hbar-fill',style:`width:calc((100% - var(--num,140px)) * ${w(x.value)/100});background:${x.value<0||x.minus?MINUS:x.color||SERIES[0]}`}),
    el('span',{class:'rough-hbar-num'+(x.value<0||x.minus?' is-minus':''),text:x.text??fmt(x.value)})),
    x.prev!=null?el('span',{class:'rough-hbar-line is-prev'},el('span',{class:'rough-hbar-fill',style:`width:calc((100% - var(--num,140px)) * ${w(x.prev)/100})`})):null));}));
}

// ひし形（くもの巣）: one person (or one thing) on a few measures, each measure 0–1 (its share of the largest), against the
// average (grey, dashed). axes [{label, text}], values [0..1], avg [0..1].
export function radar(axes,values,avg,{size=240,color=SERIES[0],labels=true}={}){
 const n=axes.length,pad=labels?64:6,r=size/2-pad,c=size/2,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [c+r*v*Math.cos(a),c+r*v*Math.sin(a)];};
 const lift=v=>0.14+0.86*Math.max(0,Math.min(1,v||0)); // 0 sits on a small diamond at the middle, so the shape stays a diamond
 const poly=vs=>vs.map((v,i)=>pt(i,lift(v)).map(z=>z.toFixed(1)).join(',')).join(' ');
 const g=svg('svg',{viewBox:`0 0 ${size} ${size}`,width:size,height:size,class:'rough-radar',role:'img','aria-label':axes.map((a,i)=>a.label+' '+(a.text??'')).join('、')});
 for(const v of [1/3,2/3,1])g.append(svg('polygon',{points:axes.map((_,i)=>pt(i,v).join(',')).join(' '),class:'rough-radar-ring'}));
 axes.forEach((a,i)=>{const [x,y]=pt(i,1);g.append(svg('line',{x1:c,y1:c,x2:x,y2:y,class:'rough-radar-axis'}));
  if(labels){const [lx,ly]=pt(i,1.18);g.append(svg('text',{x:lx,y:ly,class:'rough-radar-label','text-anchor':Math.abs(lx-c)<4?'middle':lx>c?'start':'end','dominant-baseline':Math.abs(ly-c)<4?'middle':ly>c?'hanging':'auto'},a.label+(a.text!=null?' '+a.text:'')));}});
 if(avg)g.append(svg('polygon',{points:poly(avg),class:'rough-radar-avg'},tip('全員の平均')));
 g.append(svg('polygon',{points:poly(values),class:'rough-radar-shape',style:`fill:${color};stroke:${color}`},tip(axes.map((a,i)=>a.label+' '+(a.text??'')).join('・'))));
 values.forEach((v,i)=>{const [x,y]=pt(i,lift(v));g.append(svg('circle',{cx:x,cy:y,r:3,fill:color,stroke:'#fff','stroke-width':1.5}));});
 return g;
}

// A small line of a series (a sparkline), for the small cards (案D).
export function spark(values,color=SERIES[0]){
 const w=240,h=44,max=Math.max(0,...values),min=Math.min(0,...values),range=max-min||1,step=w/Math.max(1,values.length-1);
 const y=v=>(h-3-(v-min)/range*(h-6)).toFixed(1),pts=values.map((v,i)=>(i*step).toFixed(1)+','+y(v)).join(' ');
 return svg('svg',{viewBox:`0 0 ${w} ${h}`,preserveAspectRatio:'none',class:'rough-spark','aria-hidden':'true'},
  svg('polyline',{points:pts,fill:'none',stroke:color,'stroke-width':2,'vector-effect':'non-scaling-stroke','stroke-linejoin':'round'}));
}
// This period against the one before, as two short bars (for a figure without a series, 案D).
export function pair(now,was,{color=SERIES[0],nowText,wasText}={}){
 const max=Math.max(Math.abs(now||0),Math.abs(was||0))||1,w=v=>Math.max(v?2:0,Math.abs(v||0)/max*100);
 return el('div',{class:'rough-pair'},
  el('span',{class:'rough-pair-row'},el('small',{text:'この期間'}),el('span',{class:'rough-pair-track'},el('span',{class:'rough-pair-fill',style:`width:${w(now)}%;background:${now<0?MINUS:color}`})),el('span',{class:'rough-pair-num',text:nowText??''})),
  was==null?null:el('span',{class:'rough-pair-row is-prev'},el('small',{text:'前の期間'}),el('span',{class:'rough-pair-track'},el('span',{class:'rough-pair-fill',style:`width:${w(was)}%`})),el('span',{class:'rough-pair-num',text:wasText??''})));
}
// 縦の棒 for a few things in order (the ageing of bills, as Xero's 「Invoices owed to you」): the number on top of each bar,
// the name under it. items [{label, value, color, text}].
export function vbars(items,{fmt=v=>String(v)}={}){
 const max=Math.max(0,...items.map(x=>Math.abs(x.value)))||1;
 return el('div',{class:'rough-vbars',role:'img','aria-label':items.map(x=>x.label+' '+(x.text??fmt(x.value))).join('、')},items.map(x=>el('div',{class:'rough-vbar',title:x.label+'：'+(x.text??fmt(x.value))},
  el('span',{class:'rough-vbar-col'},el('span',{class:'rough-vbar-num',text:x.text??fmt(x.value)}),el('span',{class:'rough-vbar-fill',style:`height:${Math.max(x.value?2:0,Math.abs(x.value)/max*82)}%;background:${x.color||SERIES[0]}`})),
  el('small',{class:'rough-vbar-name',text:x.label}))));
}

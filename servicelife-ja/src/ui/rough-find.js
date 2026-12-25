import {wrongDate} from './rough-date.js';
import {el,button,icon} from './elements.js';
import {asList} from './rough-switch.js';
import {frame} from './rough-steady.js';
import {field} from './rough-settings-view.js';
import {plainDialog} from './rough-customers-parts.js';

// 検索: the one window of a list that finds rows by conditions and picks what the table shows (2026-12-25 本人「必要なものを検索したい」).
// One part for every list: a screen gives its conditions (rows) and its columns (cols); this file knows neither customers nor bookings.
// A condition is one line, its name on the left and what is typed on the right (the search form of the 本人's own back office). The columns
// follow Housecall Pro's 「Select columns to view」 with its 「Deselect all」:
// https://help.housecallpro.com/en/articles/7939775-creating-reports-from-the-customer-list
//
// rows: [{kind,label,tip,...}], each reading and writing its own keys of one flat object of values:
//  text   key                              words, any part of the text
//  days   keys:[from,to]                   dates
//  range  keys:[min,max], before・after     numbers, with the unit before ($) or after (回) each box
//  one    key, options:[[value,label]]     one of a list
//  many   key, options, mode, also         ticks, in the panel of openBox. mode {key,options}: how the ticks are asked for (the first one
//                                          unless chosen; '' while nothing is ticked). also {key,label}: one more tick, on its own
//  own    make(values)→{node,read()}, on(values)   the screen's own control
// Every choice is the same closed box, 「指定しない ⌄」, that opens when pressed (経費's; 2026-12-25 本人): no switches in this window.
// col: the column a condition is about; using the condition ticks it, so what was searched for is seen in the table.
// cols: {list:[{key,label,fixed}], shown:[keys], first:[keys]}. fixed: always shown.

const NONE='指定しない';
const has=v=>Array.isArray(v)?v.length>0:v!==''&&v!=null&&v!==false;
const used=(r,v)=>r.on?r.on(v):r.kind==='days'||r.kind==='range'?r.keys.some(k=>has(v[k])):r.kind==='many'?has(v[r.key])&&(!r.mode?.key||has(v[r.mode.key]))||!!r.also&&!!v[r.also.key]:has(v[r.key]);
// How many conditions are on.
export const findCount=(rows,values)=>rows.filter(r=>used(r,values)).length;

// The button that opens the window, with how many conditions are on. say(n) writes the number.
export function findButton(open){
 const n=el('span',{class:'rough-find-count',hidden:true}),node=button([icon('funnel-dollar'),el('span',{text:'検索'}),n],open,{class:'rough-side rough-find-open','aria-haspopup':'dialog'});
 return {node,say(x){n.textContent=String(x);n.hidden=!x;node.classList.toggle('is-on',!!x);node.setAttribute('aria-label','条件を決めて検索'+(x?'（条件 '+x+'つ）':''));}};
}

// 一括選択・一括解除 for the ticks in box (those that can be ticked).
// first: the ticks 一括選択 takes, when it is not all of them (the states, not every place in them).
export function allTicks(box,name,first=''){
 const set=on=>()=>{for(const x of box().querySelectorAll('input[type=checkbox]:not(:disabled)'+(on?first:'')))if(x.checked!==on){x.checked=on;x.dispatchEvent(new Event('change',{bubbles:true}));}};
 return el('span',{class:'rough-find-all'},button('一括選択',set(true),{'aria-label':name+'を一括選択'}),button('一括解除',set(false),{'aria-label':name+'を一括解除'}));
}
const tick=(name,value,label,on,off=false)=>{const x=el('input',{type:'checkbox',name,value});x.checked=on;x.disabled=off;return el('label',{class:'rough-check'},x,el('span',{text:label}));};
const pick=(name,options,now)=>{const x=asList(el('select',{'aria-label':name},options.map(([v,l])=>el('option',{value:v},l))));x.value=now??'';return x;};
// The closed box of a condition with several answers: what is ticked in it, or 指定しない. A press opens panel under it, in the top layer so
// the window does not cut it; a press outside, a scroll of the window or Esc closes it. words(): what is chosen, a word each.
export function openBox(name,panel,words){
 const say=el('span',{class:'rough-clip'}),face=button([say],()=>shut?shut():show(),{class:'rough-find-face','aria-haspopup':'dialog','aria-expanded':'false'});
 const pop=el('div',{class:'rough-find-pop',role:'dialog','aria-label':name,popover:'manual',tabindex:'-1'},panel),box=el('div',{class:'rough-find-box'},face,pop);let shut=null;
 const sync=()=>{const w=words();say.textContent=w.join('・')||NONE;face.title=w.join('・');face.setAttribute('aria-label',name+'：'+say.textContent);};
 function show(){
  pop.showPopover();face.setAttribute('aria-expanded','true');
  const f=frame(),r=box.getBoundingClientRect(),below=f.bottom-8-r.bottom-4,above=r.top-4-f.top-8,under=below>=Math.min(pop.scrollHeight*f.scale,240)||below>=above;
  Object.assign(pop.style,{width:r.width/f.scale+'px',maxHeight:Math.min(320,(under?below:above)/f.scale)+'px',scale:f.scale===1?'':String(f.scale)});
  Object.assign(pop.style,{left:r.left+'px',top:(under?r.bottom+4:r.top-4-pop.offsetHeight*f.scale)+'px'});
  const away=e=>{if(!box.contains(e.target))shut();},moved=e=>{if(!pop.contains(e.target))shut();};
  addEventListener('pointerdown',away,true);addEventListener('scroll',moved,true);addEventListener('resize',moved);
  shut=()=>{removeEventListener('pointerdown',away,true);removeEventListener('scroll',moved,true);removeEventListener('resize',moved);shut=null;face.setAttribute('aria-expanded','false');if(pop.isConnected)pop.hidePopover();};
 }
 box.addEventListener('change',sync);
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&shut&&!e.isComposing){e.preventDefault();e.stopPropagation();shut();face.focus();}});
 box.addEventListener('focusout',e=>{if(shut&&e.relatedTarget&&!box.contains(e.relatedTarget))shut();});
 sync();return box;
}
// A number: full-width digits (a Japanese input method), commas and $ are taken; '' when empty, null when it is not a number.
const number=t=>{const v=t.normalize('NFKC').replace(/[\s,$]/g,'');return v===''?'':/^\d+(\.\d+)?$/.test(v)?v:null;};

// Each condition's control: {node, read() → its values, or {error}}.
const MAKE={
 text(r,v){const x=el('input',{type:'text',value:v[r.key]||'',autocomplete:'off','aria-label':r.label});return {node:x,read:()=>({[r.key]:x.value.trim()})};},
 days(r,v){const [a,b]=r.keys.map((k,i)=>el('input',{type:'date',value:v[k]||'','aria-label':r.label+(i?'の終わり':'の始まり')}));
  return {node:el('div',{class:'rough-find-pair'},a,el('span',{text:'〜'}),b),read:()=>a.value&&b.value&&a.value>b.value?{error:'始まりの日を、終わりの日より前にしてください。'}:{[r.keys[0]]:a.value,[r.keys[1]]:b.value}};},
 range(r,v){const [a,b]=r.keys.map((k,i)=>el('input',{type:'text',inputmode:'numeric',value:v[k]??'',autocomplete:'off','aria-label':r.label+(i?'の上限':'の下限')}));
  const box=x=>el('span',{class:'rough-find-number'},r.before?el('span',{text:r.before}):null,x,r.after?el('span',{text:r.after}):null);
  return {node:el('div',{class:'rough-find-pair'},box(a),el('span',{text:'〜'}),box(b)),read(){const lo=number(a.value),hi=number(b.value);
   return lo===null||hi===null?{error:'数字だけを入れてください。'}:lo!==''&&hi!==''&&Number(lo)>Number(hi)?{error:'左に小さい数、右に大きい数を入れてください。'}:{[r.keys[0]]:lo,[r.keys[1]]:hi};}};},
 one(r,v){const x=pick(r.label,r.options,v[r.key]);return {node:x,read:()=>({[r.key]:x.value})};},
 many(r,v){
  const list=el('div',{class:'rough-find-ticks'},r.options.map(([k,l])=>tick(r.key,k,l,(v[r.key]||[]).includes(k)))),m=r.mode,on=()=>[...list.querySelectorAll('input:checked')].map(x=>x.value);
  const ways=m?el('div',{class:'rough-find-ways',role:'radiogroup','aria-label':r.label},m.options.map(([k,l],i)=>{const x=el('input',{type:'radio',name:m.key,value:k});x.checked=v[m.key]?v[m.key]===k:!i;return el('label',{class:'rough-check'},x,el('span',{text:l}));})):null;
  const also=r.also?tick(r.also.key,'on',r.also.label,!!v[r.also.key]):null,way=()=>ways.querySelector('input:checked').value;
  const words=()=>{const w=on().map(k=>r.options.find(([x])=>x===k)[1]);if(w.length&&m&&way()!==m.options[0][0])w[w.length-1]+='（'+m.options.find(([k])=>k===way())[1]+'）';return [...w,...(also?.firstChild.checked?[r.also.label]:[])];};
  return {node:openBox(r.label,el('div',{},ways,allTicks(()=>list,r.label),list,also?el('div',{class:'rough-find-also'},also):null),words),
   read:()=>{const now=on();return {[r.key]:now,...(m?{[m.key]:now.length?way():''}:{}),...(r.also?{[r.also.key]:also.firstChild.checked}:{})};}};},
 own(r,v){return r.make(v);}
};

// onFind(values,columns): the conditions and the ticked columns, once 「検索」 is pressed. blank: the values with no condition.
export function findDialog({tip,rows,values,blank,cols=null,onFind}){
 const body=el('div',{class:'rough-find'});let made=[],grid=null;
 // Columns ticked by a condition go off again when the condition is taken back.
 const byRow=new Set();
 const boxOf=k=>grid?.querySelector('input[value="'+k+'"]');
 const follow=()=>{for(const k of new Set(made.map(x=>x.r.col).filter(Boolean))){const x=boxOf(k);if(!x||x.disabled)continue;
  const on=made.some(({r,c})=>{if(r.col!==k)return false;const v=c.read();return !v.error&&used(r,v);});
  if(on&&!x.checked&&!byRow.has(k)){x.checked=true;byRow.add(k);}else if(!on&&byRow.delete(k))x.checked=false;}};
 function draw(v,shown){
  byRow.clear();
  made=rows.map(r=>{const c=MAKE[r.kind](r,v),box=field(r.label,c.node,0,null,r.tip||'');box.classList.add('is-'+r.kind);return {r,c,box};});
  grid=cols?el('div',{class:'rough-find-cols'},cols.list.map(c=>tick('col',c.key,c.label,!!c.fixed||shown.includes(c.key),!!c.fixed))):null;
  body.replaceChildren(el('div',{class:'rough-find-rows'},made.map(x=>x.box)),
   ...(cols?[el('div',{class:'rough-find-colhead'},el('h3',{text:'表に出す項目'}),allTicks(()=>grid,'表に出す項目')),grid]:[]));
 }
 draw(values,cols?.shown||[]);
 body.addEventListener('change',e=>{if(e.target.name==='col')byRow.delete(e.target.value);else follow();});
 const go=close=>{
  if(wrongDate(body))return;
  let bad=null;const out={};
  for(const {c,box} of made){const v=c.read();box.setError(v.error||'');if(v.error)bad||=box;else Object.assign(out,v);}
  if(bad){bad.scrollIntoView({block:'center'});bad.querySelector('input:not([type=date])')?.focus();return;}
  follow();const picked=grid?[...grid.querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value):null;
  close();onFind({...structuredClone(blank),...out},picked);};
 let shut;
 const node=plainDialog('検索',tip,body,close=>{shut=close;return [
  el('span',{class:'rough-foot-left'},button('初期設定に戻す',()=>{draw(structuredClone(blank),cols?.first||[]);body.closest('.dialog-body').scrollTop=0;})),
  button('キャンセル',close),button([icon('search'),' 検索'],()=>go(close),{class:'primary'})];},640);
 node.classList.add('rough-find-dialog');
 // Enter in a box finds, as in every search box; while a Japanese word is being chosen it does not.
 body.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&e.target.matches('input:not([type=checkbox],[type=radio])')&&!e.target.closest('.rough-date')){e.preventDefault();go(shut);}});
 body.querySelector('input[type=text]')?.focus();
 return node;
}
// A table scrolled sideways under its kept left columns: a column whose words begin under them shows neither head nor cells,
// so no end of a word stands beside the kept ones. Its borders stay; it comes back as soon as its words are clear.
export function clearEdge(scroller){
 const t=scroller.querySelector('table');let starts=null,wide=0;
 const wordsLeft=c=>{const r=document.createRange();r.selectNodeContents(c);const x=r.getBoundingClientRect();return x.width?x.left-c.getBoundingClientRect().left:Infinity;};
 const paint=()=>{
  const heads=[...t.tHead.rows[0].cells],box=heads.map(h=>h.getBoundingClientRect()),kept=heads.map(h=>getComputedStyle(h).position==='sticky');
  if(!kept.includes(true))return;
  if(!starts||wide!==t.offsetWidth){wide=t.offsetWidth;const rows=[...t.rows].filter(x=>x.cells.length===heads.length);starts=heads.map((_,i)=>Math.min(...rows.map(x=>wordsLeft(x.cells[i]))));}
  const under=heads.map((_,i)=>!kept[i]&&box.some((k,j)=>kept[j]&&box[i].left+starts[i]<k.right-1&&box[i].right>k.left+1));
  for(const x of t.rows)if(x.cells.length===heads.length)under.forEach((u,i)=>x.cells[i].classList.toggle('is-under',u));
 };
 scroller.addEventListener('scroll',paint,{passive:true});
 new ResizeObserver(()=>scroller.scrollLeft&&paint()).observe(scroller);
 return scroller;
}
// The conditions on, in words, each with the keys it is kept in (to take it off): 「予約日時：12/1〜12/7」. year: the sample's
// own year (not the browser's clock), left out of the dates.
export function findWords(rows,values,year){
 const md=d=>{const [y,m,x]=d.split('-').map(Number);return (y===year?'':y+'/')+m+'/'+x;};
 const out=[];
 for(const r of rows){
  if(r.kind==='own'||!used(r,values))continue;
  if(r.kind==='days'||r.kind==='range'){const [a,b]=r.keys.map(k=>values[k]),w=v=>v===''||v==null?'':r.kind==='days'?md(v):(r.before||'')+Number(v).toLocaleString('en-AU')+(r.after||'');
   out.push({text:r.label+'：'+(a!==''&&a===b?w(a):w(a)+'〜'+w(b)),keys:r.keys});}
  else if(r.kind==='many'){const name=v=>r.options.find(([k])=>k===v)?.[1]||v;
   if(has(values[r.key]))out.push({text:r.label+'：'+values[r.key].map(name).join('・'),keys:[r.key,...(r.mode?.key?[r.mode.key]:[])]});
   if(r.also&&values[r.also.key])out.push({text:r.also.label,keys:[r.also.key]});}
  else out.push({text:r.label+'：'+(r.options?r.options.find(([k])=>k===values[r.key])?.[1]||values[r.key]:values[r.key]),keys:[r.key]});
 }
 return out;
}
// Beside 「検索」: the first condition on and how many more; a press lists them, a press on one takes it off, and すべて外す all (顧客名簿's).
// words() → findWords; wipe(keys); menu: the menu of the list (openMenu).
export function findConditions(words,wipe,menu){
 const node=button('',e=>{const xs=words();menu('使っている条件',[...xs.map(x=>({text:[el('span',{class:'rough-clip',text:x.text}),el('span',{class:'rough-cs-condx','aria-hidden':'true',text:'×'})],fn:()=>wipe(x.keys)})),...(xs.length>1?[{text:'すべて外す',fn:()=>wipe(xs.flatMap(x=>x.keys))}]:[])],e.currentTarget);document.querySelector('.rough-bk-menu')?.classList.add('rough-cs-condmenu');},{class:'rough-side rough-cs-clear','aria-haspopup':'menu','aria-expanded':'false'});
 return {node,say(){const on=words();node.hidden=!on.length;if(!on.length)return;
  node.replaceChildren(el('span',{class:'rough-clip',text:on[0].text}),...(on.length>1?[el('b',{text:'+'+(on.length-1)})]:[]),icon('caret-down'));node.title=on.map(x=>x.text).join('\n');node.setAttribute('aria-label','使っている条件：'+on.map(x=>x.text).join('、'));}};
}

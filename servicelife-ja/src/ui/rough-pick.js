import {el,button,icon} from './elements.js';
import {popupFrame} from './rough-settings-view.js';

// A pulldown in the second row of a screen, choosing what the row's labels then count: 「● 全員 20人 ⌄」 (勤怠管理's シフト:
// everyone, 日勤・夜勤, each 分類) or 「● 承認 ⌄」 (対応が必要: 承認・履歴). One choice at a time, in parts with a small head each
// (2026-12-21 本人: the list on the left says where and who, the labels on its right what of them). The panel is the one of
// rough-filter-chip.js. sections() gives the parts now: [{head, items:[{v, label, count}]}]; a part with no items is left out.
// lead: a word standing before the choice (「表示 週 ⌄」, viewPick), with no dot; the choice then in bold.
// plain: no dot (a list of ways to see, not of people). badge: a number shown as a small round on the box (records to check), 0 hides it.
export function pickBox(aria,sections,now,set,{lead='',plain=false,badge=null}={}){
 const word=el('span',{class:'rough-who-pick-word'}),num=el('strong',{class:'rough-who-pick-num'}),round=badge?el('b',{class:'rough-who-pick-badge'}):null;
 const node=button([lead||plain?null:el('i',{class:'rough-who-pick-dot','aria-hidden':'true'}),word,num,round,icon('chevron-down')].filter(Boolean),()=>panel?shut():show(),{class:'rough-who-pick'+(lead?' is-lead':''),'aria-haspopup':'listbox','aria-expanded':'false'});
 // now: the value, or a function giving it (the screen's own state, read each time it is drawn).
 let panel=null,value=typeof now==='function'?now():now;
 const all=()=>sections().flatMap(x=>x.items);
 const mark=()=>{if(typeof now==='function')value=now();const on=all().find(x=>x.v===value)||all()[0];if(on&&on.v!==value)value=on.v;if(lead){word.textContent=lead;num.textContent=on?.label||'';num.hidden=false;}else{word.textContent=on?.label||'';num.textContent=on?.count??'';num.hidden=on?.count==null;}
  const n=badge?badge():0;if(round){round.textContent=n||'';round.hidden=!n||on?.count!=null;}
  node.setAttribute('aria-label',aria+'：'+(on?.label||'')+(on?.count!=null?' '+on.count:'')+(n&&round&&!round.hidden?'（'+n+'件）':''));};
 function shut(){if(!panel)return;panel.remove();panel=null;node.setAttribute('aria-expanded','false');removeEventListener('pointerdown',outside,true);removeEventListener('keydown',keys,true);removeEventListener('resize',shut);removeEventListener('scroll',away,true);}
 const outside=e=>{if(!panel.contains(e.target)&&!node.contains(e.target))shut();},away=e=>{if(!panel?.contains(e.target))shut();};
 const keys=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut();node.focus();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const list=[...panel.querySelectorAll('button')],i=list.indexOf(document.activeElement);if(!list.length)return;e.preventDefault();list[(i+(e.key==='ArrowDown'?1:list.length-1))%list.length].focus();}};
 function show(){
  const parts=sections().filter(x=>x.items.length);
  panel=el('div',{class:'rough-chip-panel rough-who-pick-panel',role:'listbox','aria-label':aria},...parts.flatMap(x=>[x.head?el('p',{class:'rough-who-pick-head',text:x.head}):null,
   ...x.items.map(it=>button([el('span',{class:'rough-clip',text:it.label}),it.count!=null?el('b',{text:it.count}):null],()=>{value=it.v;shut();node.focus();set(it.v);mark();},
    {role:'option','aria-selected':String(it.v===value),class:it.v===value?'is-on':''}))]).filter(Boolean));
  document.body.append(panel);node.setAttribute('aria-expanded','true');
  const f=popupFrame(),r=f.at(node.getBoundingClientRect()),top=r.bottom+6;
  panel.style.left=Math.max(8,Math.min(r.left,f.w-8-panel.offsetWidth))+'px';panel.style.top=top+'px';panel.style.maxHeight=Math.max(160,f.h-top-12)+'px';
  addEventListener('pointerdown',outside,true);addEventListener('keydown',keys,true);addEventListener('resize',shut);addEventListener('scroll',away,true);
  (panel.querySelector('.is-on')||panel.querySelector('button'))?.focus();
 }
 mark();return Object.assign(node,{shut,mark});
}
// 「表示 週 ⌄」 (2026-12-21 本人 案2): the lengths a table can be seen by (日・週・月度 …), chosen from a short list instead of a switch,
// so the row keeps one width whatever the length. list: [[value, word]].
export const viewPick=(list,now,set,aria='表示する期間',lead='表示')=>pickBox(aria,()=>[{items:list.map(([v,label])=>({v,label}))}],now,set,{lead});

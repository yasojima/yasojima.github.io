import {el,button,icon} from './elements.js';
import {openMenu} from './rough-bookings-view.js';
import {switchGroup} from './rough-topbar.js';

// Two kinds of switch, told apart at a glance (2026-12-19 本人「同じスイッチだと分かりづらい…右上のスイッチは固定の UI…左下のやつは
// その打刻だけのものだから、いわゆる変動型」): the grey switchGroup changes the whole section and stays the same on every tab;
// partSwitch changes only what stands inside one tab, and is a white box with the chosen one in a green frame.
// Two or three words share one width, so 週 and 月度 have the same place to press and the same frame (2026-12-19 本人「文字の数が違うから、
// 下のホバーも変わってくる…揃えてあげた方が使いやすい」). A longer row keeps each word's own width.
export function partSwitch(list,now,set,aria){
 let v=now;const words=list.map(([k,t])=>{const w=el('span',{text:t});w.dataset.k=k;return w;});
 const b=button([el('span',{class:'rough-pick-words'},...words),icon('chevron-down')],()=>openMenu(aria,list.map(([k,t])=>({text:t,check:k===v,fn:()=>{if(k!==v)set(k);}})),b),{class:'rough-pick-view','aria-haspopup':'menu','aria-expanded':'false'});
 b.mark=k=>{v=k;for(const w of words){w.hidden=false;w.classList.toggle('is-off',w.dataset.k!==k);w.setAttribute('aria-hidden',String(w.dataset.k!==k));}};b.mark(now);return b;
}
// The line between the period and the switch beside it.
export const partBar=()=>el('span',{class:'rough-part-bar','aria-hidden':'true'});

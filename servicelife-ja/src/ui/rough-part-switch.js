import {el} from './elements.js';
import {switchGroup} from './rough-topbar.js';

// Two kinds of switch, told apart at a glance (2026-12-19 本人「同じスイッチだと分かりづらい…右上のスイッチは固定の UI…左下のやつは
// その打刻だけのものだから、いわゆる変動型」): the grey round switchGroup changes the whole section and stays the same on every tab;
// partSwitch changes only what stands inside one tab, and is plain words with a green line under the chosen one.
export function partSwitch(list,now,set,aria){const node=switchGroup(list,now,set,aria);node.classList.add('is-part');return node;}
// The line between the period and the switch beside it.
export const partBar=()=>el('span',{class:'rough-part-bar','aria-hidden':'true'});
// The period in a place as wide as its longest words, so ‹ 今日 › and the switch stay where they are from a day to a month
// (2026-12-16 本人「スイッチの座標が変わるのがちょっと使いづらい」).
export const periodSlot=(btn,longest)=>el('span',{class:'rough-period-slot'},btn,el('span',{class:'rough-period-ghost','aria-hidden':'true',text:longest}));

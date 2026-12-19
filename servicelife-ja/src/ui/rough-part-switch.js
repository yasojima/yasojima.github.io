import {el} from './elements.js';
import {switchGroup} from './rough-topbar.js';

// Two kinds of switch, told apart at a glance (2026-12-19 本人「同じスイッチだと分かりづらい…右上のスイッチは固定の UI…左下のやつは
// その打刻だけのものだから、いわゆる変動型」): the grey switchGroup changes the whole section and stays the same on every tab;
// partSwitch changes only what stands inside one tab, and is a white box with the chosen one in a green frame.
// Two or three words share one width, so 週 and 月度 have the same place to press and the same frame (2026-12-19 本人「文字の数が違うから、
// 下のホバーも変わってくる…揃えてあげた方が使いやすい」). A longer row keeps each word's own width.
export function partSwitch(list,now,set,aria){const node=switchGroup(list,now,set,aria);node.classList.add('is-part');if(list.length<4)node.classList.add('is-even');return node;}
// The line between the period and the switch beside it.
export const partBar=()=>el('span',{class:'rough-part-bar','aria-hidden':'true'});

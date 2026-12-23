import {el,button,icon} from './elements.js';

// The row above a calendar-like table, one part for 予約スケジュール and 勤怠管理 (2026-12-15 本人: the same thing is one
// common part on every screen, the same font, size, weight, height, frame and movement; only where it sits may differ).
// Styles in rough-topbar.css. Every piece is as tall as 予約一覧's filter boxes.

// A switch of views (月・週・日 …): one of them on.
export function switchGroup(list,now,set,aria){
 const btns=list.map(([v,t])=>{const b=button(t,()=>set(v),{class:'rough-top-segbtn',role:'tab'});b.dataset.v=v;return b;});
 const node=el('span',{class:'rough-top-seg',role:'tablist','aria-label':aria},...btns);
 const mark=v=>{for(const b of btns){const on=b.dataset.v===v;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',String(on));}};
 mark(now);node.mark=mark;return node;
}

// ‹ 今日 ›: step back, back to today, step on (as Jobber and Google Calendar).
// now: the middle button's word; null where today has no meaning of its own.
export const stepButtons=(move,now='今日')=>[
 button(icon('chevron-left'),()=>move(-1),{class:'rough-top-btn rough-top-step','aria-label':'前へ',title:'前へ'}),
 ...(now?[button(now,()=>move(0),{class:'rough-top-btn'})]:[]),
 button(icon('chevron-right'),()=>move(1),{class:'rough-top-btn rough-top-step','aria-label':'次へ',title:'次へ'})];

// The shown period, a button in the same frame as 今日 so it is plainly pressable (2026-12-15 本人「うまくできんのかできない
// のかわかんない境目のラインだから見ててすごいイライラする」), the words in title (filled in by the screen) and ⌄. It opens a
// month to pick a day from (rough-day-picker.js). Jobber's schedule shows the month as bold words with ⌄ that open a date picker.
export const periodButton=(title,open)=>{title.classList.add('rough-top-range');
 return button([title,icon('chevron-down')],()=>open(),{class:'rough-top-btn rough-top-period','aria-haspopup':'dialog','aria-label':'日付を選ぶ'});};

// The shown period as the row's heading (2026-12-21 本人 案2, as Jobber's timesheets and ServiceLife): bold words with a small ⌄ and no box,
// the head of the row, ‹ › and the way back to now after it. It opens the same month to pick a day from (rough-day-picker.js).
export const periodHeading=(title,open)=>{title.classList.add('rough-top-range');
 return button([title,icon('chevron-down')],()=>open(),{class:'rough-top-heading','aria-haspopup':'dialog','aria-label':'日付を選ぶ'});};
// The row's small drawn marks (Jobber's timesheets: ⌄ and ← →), one stroke in the ink of the words: the period's heading and its
// arrows, dressed so (集計レポート; 勤怠管理 draws the same marks itself).
const MARKS={dn:'<svg width="10" height="6" viewBox="0 0 10 6"><path d="m1 1 4 4 4-4"/></svg>',
 l:'<svg width="13" height="12" viewBox="0 0 13 12"><path d="M12 6H1.5M6.5 1 1.5 6l5 5"/></svg>',r:'<svg width="13" height="12" viewBox="0 0 13 12"><path d="M1 6h10.5M6.5 1l5 5-5 5"/></svg>'};
const mark=k=>{const s=el('span',{class:'rough-top-mark','aria-hidden':'true'});s.innerHTML=MARKS[k];return s;};
export function markSteps(head,back,next){head.querySelector('.fa-chevron-down')?.replaceWith(mark('dn'));back.replaceChildren(mark('l'));next.replaceChildren(mark('r'));}

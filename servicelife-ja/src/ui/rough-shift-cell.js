import {el,button} from './elements.js';

// One square of 勤怠管理's 週 and 月度: the shift alone (2026-12-18 本人「この勤怠管理はあくまでもシフトだからね、メインは」; the punches
// are in 出退勤). The shift's time on top, how the person was under it (遅刻・欠勤・調整中), in the colour of the labels above the table.
// p: dayModel's plan. A day off asked for in シフトの提出 (休み希望) says so until the period is decided; the others are empty.
export function shiftCell(p,open){
 const gone=['absent','sick','noshow'].includes(p.state),none=p.state==='ask'&&!p.plain;
 const kind=p.state==='work'?'plan':p.state==='off'&&p.closed?'closed':p.state;
 const wish=p.state==='off'&&p.wish,top=wish?'休み希望':p.state==='leave'?'休暇':p.state==='off'?(p.closed?p.text:''):none?'休み':p.plain,under=gone?p.text:p.under||'';
 const say=[p.draft&&kind==='plan'&&'確定前',p.changed&&kind!=='leave'&&'この日だけ変更'].filter(Boolean).join('・');
 const inner=[el('span',{class:'rough-board-top'},top||(p.add?'＋':'')),under?el('span',{class:'rough-board-under',text:under}):null],cls='rough-board-cell is-'+kind+(p.draft&&kind==='plan'?' is-draft':'')+(wish?' is-wish':'');
 return open?button(inner,e=>open(e.currentTarget),{class:cls,'aria-label':p.aria+(p.changed?'（この日だけ変更）':''),title:say||null}):el('span',{class:cls,'aria-label':p.aria},inner);
}

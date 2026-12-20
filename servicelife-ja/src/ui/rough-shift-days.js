import {WORK_KIND,partName,ymd,shiftState,dayKey,baseShift,wall} from './rough-staff.js';
import {askById,leaveKind} from './rough-shift-submit.js';

// The words for days and times, and the 休暇 of a day, shared by 勤怠管理 (rough-shift-view.js) and 集計レポート's 締め
// (rough-payroll.js).
export const WEEK='日月火水木金土';
export const pad=n=>String(n).padStart(2,'0');
export const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
export const head=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
export const md=s=>Number(s.slice(5,7))+'/'+Number(s.slice(8,10));
// A time on the 24-hour clock: a night shift's 29:00 is written 5:00 (rough-staff.js keeps it past 24:00).
export const time=s=>wall(s).replace(/^0/,'');
export const toMin=t=>+t.slice(0,2)*60+ +t.slice(3,5);
export const hoursOf=s=>s?Math.max(0,toMin(s.to)-toMin(s.from))/60:0;
// A length of time, written 8h 32m in every language (2026-12-18 本人「時間を H で、分が…省略文字」), as Deputy and Connecteam do.
export const hoursText=h=>{const m=Math.round(Math.abs(h)*60),r=m%60;return m<60?m+'m':Math.floor(m/60)+'h'+(r?'\u00a0'+pad(r)+'m':'');};
export const pieceName=x=>x.kind==='work'?WORK_KIND:partName(x);
export const hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
export const mondayOf=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
export const datesOf=([a,b])=>{const out=[];for(const d=new Date(a);d<=b;d.setDate(d.getDate()+1))out.push(ymd(d));return out;};
// The 休暇 (approved leave) on a day: {kind, hours}, hours being the shift the person would have worked (the 初期設定), for the
// payroll software to pay the leave by (Deputy sends approved leave to the payroll the same way). null when none.
export const leaveOn=(who,d)=>{const own=shiftState.days[dayKey(who,d)];if(!own?.leave)return null;const a=askById(own.leave),s=baseShift(who,d);
 return {kind:a?leaveKind(a):'休暇',hours:s?(toMin(s.to)-toMin(s.from))/60:null};};

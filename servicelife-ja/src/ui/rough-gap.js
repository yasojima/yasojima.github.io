import {shiftState,keepShifts,paidMinutes} from './rough-staff.js';
import {plannedShift,todayNow} from './rough-shift-submit.js';
import {toMin,hoursText} from './rough-shift-days.js';

// The minutes between the shift and the punches: 早出 (clocked in before it starts) and 残業 (clocked out after it ends), each never more than the day's 稼働時間, read from
// the punches as 早退 is (rough-early.js), so nobody enters them; a few minutes either way are not counted (Deputy's variance, set
// by the business). Times only: what they are paid at is for the payroll software. A day with no shift, or still open, has none.
// From how many minutes they count is one answer for the business, in 設定 › 勤怠管理. The days gone by keep the answer they had:
// gapPast = [{until, n}], oldest first, each for the days before its until.
export const GAP_CHOICES=[1,5,10,15,30];
export const gapFrom=(date=todayNow())=>{const was=date<todayNow()?(shiftState.gapPast||[]).find(x=>date<x.until)?.n:0,n=was||shiftState.gapFrom;return GAP_CHOICES.includes(n)?n:15;};
export function setGapFrom(n){
 const today=todayNow(),was=gapFrom();if(n===was)return;
 const list=shiftState.gapPast||=[],last=list.at(-1);
 if(last?.until!==today)list.push({until:today,n:was});else if(last.n===n)list.pop();
 shiftState.gapFrom=n;keepShifts();
}
const counted=(n,date)=>n>=gapFrom(date)?n:0;
export function beforeMin(who,date,p,today){
 const s=p&&plannedShift(who,date,today);return s&&s.to>s.from?counted(Math.min(toMin(s.from)-toMin(p.from),p.to?paidMinutes(p):Infinity),date):0;
}
export function overMin(who,date,p,today){
 if(!p?.to)return 0;
 const s=plannedShift(who,date,today);return s&&s.to>s.from?counted(Math.min(toMin(p.to)-toMin(s.to),paidMinutes(p)),date):0;
}
export const lengthText=m=>hoursText(m/60);

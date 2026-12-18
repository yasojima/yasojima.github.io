import {shiftState,keepShifts} from './rough-staff.js';
import {plannedShift} from './rough-shift-submit.js';
import {toMin,hoursText} from './rough-shift-days.js';

// The minutes between the shift and the punches: 早出 (clocked in before it starts) and 残業 (clocked out after it ends), read from
// the punches as 早退 is (rough-early.js), so nobody enters them; a few minutes either way are not counted (Deputy's variance, set
// by the business). Times only: what they are paid at is for the payroll software. A day with no shift, or still open, has none.
// From how many minutes they count is one answer for the business, in 設定 › 勤怠管理.
export const GAP_CHOICES=[1,5,10,15,30];
export const gapFrom=()=>GAP_CHOICES.includes(shiftState.gapFrom)?shiftState.gapFrom:15;
export function setGapFrom(n){shiftState.gapFrom=n;keepShifts();}
const counted=n=>n>=gapFrom()?n:0;
export function beforeMin(who,date,p,today){
 const s=p&&plannedShift(who,date,today);return s&&s.to>s.from?counted(toMin(s.from)-toMin(p.from)):0;
}
export function overMin(who,date,p,today){
 if(!p?.to)return 0;
 const s=plannedShift(who,date,today);return s&&s.to>s.from?counted(toMin(p.to)-toMin(s.to)):0;
}
export const lengthText=m=>hoursText(m/60);

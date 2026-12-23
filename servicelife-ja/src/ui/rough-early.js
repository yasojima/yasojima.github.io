import {plannedShift} from './rough-shift-submit.js';
import {UNPAID_KIND} from './rough-staff.js';
import {toMin} from './rough-shift-days.js';
import {gapFrom} from './rough-gap.js';

// 早退: the minutes between the clock-out and the end of the shift, as freee's and HRMOS's 早退時間. A day with no shift, or
// still open, has none; never more than the shift itself. Read from the punches, so nobody marks it. A clock-out only a few minutes early is not one (Deputy's
// variance before a timesheet is flagged); from how many is the business's answer (rough-gap.js).
export const EARLY_FROM=15;
export function earlyMin(who,date,p,today){
 if(!p?.to)return 0;
 const s=plannedShift(who,date,today);
 const n=s&&s.to>s.from?Math.min(toMin(s.to)-toMin(p.to),toMin(s.to)-toMin(s.from)):0;
 return n>=gapFrom(date)?n:0;
}
// 中抜け and 戻る, in order; the one still open has no 戻る.
export const awaysOf=p=>[...(p?.parts||[]).filter(x=>x.kind===UNPAID_KIND&&x.to>p.from&&(!p.to||x.from<p.to)).map(x=>[x.from,x.to]),
 ...(p?.run?.kind===UNPAID_KIND?[[p.run.from,'']]:[])].sort((a,b)=>a[0].localeCompare(b[0]));

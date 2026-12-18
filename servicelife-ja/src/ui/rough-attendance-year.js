import {STAFF,nameOf,dayKey,payPeriodOf,shiftState,punchOf,paidMinutes} from './rough-staff.js';
import {datesIn,cameShift} from './rough-shift-submit.js';
import {trendOf} from './rough-attendance.js';

// 勤怠 by the month, in one place for 勤怠管理's 年 and 集計レポート's 折れ線, so the two say the same numbers (2026-12-16 本人「要約した
// その要点の部分だけを表示させる」). One number a person a month, as RotaCloud's year of leave has
// (https://help.rotacloud.com/en/articles/9375309-how-do-i-see-my-requested-and-approved-holiday ). Late, absent, no-show and
// sick come from trendOf; the days from the shifts (cameShift); the hours from the punches where there are any, else the shift; today's once clocked out.
// A month is the pay period ending in it (給与の締め日; the end of the month when none is set), as 月度.
const pad=n=>String(n).padStart(2,'0');
const toMin=t=>+t.slice(0,2)*60+ +t.slice(3,5);
// [key, word, unit, low: the fewest is marked too]. Where 0 is the usual, the fewest says nothing (only the most is marked).
export const YEAR_KINDS=[['days','出勤日数','日',true],['hours','稼働時間','時間',true],['late','遅刻','回'],['absent','当欠','回'],['noshow','無欠','回'],['sick','病欠','回'],['leave','休暇','日']];
// A month (1–12): {year, month, from, to, state: done・now (not over yet)・next}.
export function monthOf(year,month,today){
 const [from,to]=payPeriodOf(year+'-'+pad(month)+'-01');
 return {year,month,from,to,state:to<today?'done':from<=today?'now':'next'};
}
export const monthsOf=(year,today)=>[...Array(12)].map((_,i)=>monthOf(year,i+1,today));
// The last n months that are over, oldest first; skip: that many before them.
export function lastMonths(n,today,skip=0){
 const now=payPeriodOf(today)[1],end=+now.slice(0,4)*12+ +now.slice(5,7)-1-skip; // the month before this one, counted from year 0 (0 = January)
 return [...Array(n)].map((_,i)=>{const k=end-n+i;return monthOf(Math.floor(k/12),k%12+1,today);});
}
// One person's numbers of a month, up to today; null for a month to come.
export function monthCount(who,m,today){
 if(m.state==='next')return null;
 const to=m.to<today?m.to:today,t=trendOf(who,m.from,to);let days=0,mins=0,leave=0;
 for(const d of datesIn(m.from,to)){const s=cameShift(who,d,today);const p=punchOf(who,d);if(p?.to)mins+=paidMinutes(p);else if(s&&d<today)mins+=Math.max(0,toMin(s.to)-toMin(s.from));if(s)days++;else if(shiftState.days[dayKey(who,d)]?.leave)leave++;}
 return {days,hours:mins/60,late:t.late,absent:t.absent,noshow:t.noshow,sick:t.sick,leave};
}
// Which months to mark (2026-12-16 本人「最小値はこれ、最大値はこれ」): 'max', 'min' or '' for each. Every month equal to the most (or
// the fewest) is marked. Nothing is marked for a row of 0, nor where the fewest is marked too but there are no two months to
// compare; there the month not over yet is left out (it would always be the fewest).
export function marksOf(values,months,low){
 const at=values.map((v,i)=>v!=null&&(!low||months[i].state==='done')),list=values.filter((_,i)=>at[i]);
 const max=Math.max(0,...list),min=Math.min(...list);
 if(!max||low&&(list.length<2||max===min))return values.map(()=>'');
 return values.map((v,i)=>!at[i]?'':v===max?'max':low&&v===min?'min':'');
}
// 増えている・減っている (集計レポート): everyone's count of one kind over the last n months against the n before them. A
// difference of 1 can be chance, so only GAP or more is said. {now, before (the months), line (the months drawn), all:
// {now, was, line}, people: [{who, now, was, line, dir: up・down・''}]}.
export const GAP=2;
export function movement(kind,n,today){
 const now=lastMonths(n,today),before=lastMonths(n,today,n),line=lastMonths(Math.max(12,n*2),today),key=m=>m.year*12+m.month,first=key(now[0]),old=key(before[0]);
 const people=STAFF.map(p=>{const v=line.map(m=>trendOf(p.id,m.from,m.to)[kind]);let a=0,b=0;line.forEach((m,i)=>{if(key(m)>=first)a+=v[i];else if(key(m)>=old)b+=v[i];});
  return {who:nameOf(p.id),now:a,was:b,line:v,dir:a-b>=GAP?'up':b-a>=GAP?'down':''};});
 const sum=k=>people.reduce((t,p)=>t+p[k],0),all={now:sum('now'),was:sum('was'),line:line.map((_,i)=>people.reduce((t,p)=>t+p.line[i],0))};
 return {now,before,line,all:{...all,dir:all.now-all.was>=GAP?'up':all.was-all.now>=GAP?'down':''},people};
}

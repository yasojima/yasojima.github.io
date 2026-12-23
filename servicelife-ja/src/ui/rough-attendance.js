import {shiftState,STAFF,idOf,nameOf,shiftOf,markOf,ymd,formerPeople,goneName} from './rough-staff.js';
import {datesIn,fixAsks,submitOn} from './rough-shift-submit.js';

// 勤怠の傾向 (2026-12-14 本人「遅刻をどれだけ何分…無断欠勤が何人…提出したシフトを変更しがちなのは誰…その人の習性とかが分かると
// 管理しやすい」): each person's lates, absences and the like over a period, as Deputy's Attendance and absence report counts
// no-shows and lates per person (https://help.deputy.com/hc/en-au/articles/9849035622927). Counted only from what is already
// kept: the marks put on the days (遅刻・当日欠勤・無断欠勤), the shifts handed in (rough-shift-submit.js) and the 打刻の修正の申請.
// Approved leave (休暇) and 病欠 (sick, its own number) are not counted in 休んだ割合: in Australia, treating a person worse for taking the leave the law gives them (sick
// leave and the like) can be adverse action under the Fair Work Act. 集計レポート's 「勤怠」 and スキマくんAI read only this, so
// they say the same numbers. 勤怠管理 keeps to the shifts; the counting is 集計レポート's (2026-12-14 本人「集計を取るものなんだから」).
export const TREND_SPANS=[[1,'直近1か月'],[3,'直近3か月'],[6,'直近6か月'],[12,'直近1年']];
export const TREND_SPAN=3;
// The days counted: from the same day so many months before, to the day before today (today is not over yet).
export function spanOf(months,today){
 const end=new Date(today+'T12:00');end.setDate(end.getDate()-1);
 const start=new Date(today+'T12:00');start.setMonth(start.getMonth()-months);
 return [ymd(start),ymd(end)];
}
// One person's numbers from 'from' to 'to' ('YYYY-MM-DD').
export function trendOf(who,from,to){
 const id=idOf(who),out={id,who:nameOf(id),days:0,late:0,lateMin:0,absent:0,sick:0,noshow:0,subLate:0,subFix:0,punchFix:0};
 for(const d of datesIn(from,to)){
  if(!shiftOf(id,d))continue;out.days++;
  const m=markOf(id,d);if(!m)continue;
  if(m.kind==='late'){out.late++;out.lateMin+=m.min||0;}else out[m.kind]++;
 }
 for(const [start,list] of Object.entries(shiftState.subs||{})){
  if(start<from||start>to)continue;const s=list[id];if(!s||s.by!==id&&!s.fixes)continue;
  if(s.late)out.subLate++;out.subFix+=(s.fixes||[]).filter(f=>f.by===id).length;
 }
 out.punchFix=fixAsks().filter(f=>f.who===id&&f.state!=='drop'&&from<=f.date&&f.date<=to).length;
 out.off=out.absent+out.noshow;
 out.offRate=out.days?out.off/out.days:0;
 return out;
}
// Everyone on the staff list, and those taken off it who had shifts in the days counted (as （削除済み）), with the same numbers.
export const trendAll=(from,to)=>[...STAFF.map(p=>trendOf(p.id,from,to)),...formerPeople().map(p=>({...trendOf(p.id,from,to),who:goneName(p.id),former:true})).filter(t=>t.days)];
// The rows shown (the screen's dialog, and the words スキマくんAI answers with). The shift submission rows only for a
// business that has it on.
export const pct=r=>Math.round(r*100)+'%';
export function trendRows(t){
 return [['シフトの日数',t.days+'日'],['遅刻',t.late+'回'+(t.late?'（合計'+t.lateMin+'分）':'')],['当日欠勤',t.absent+'回'],['無断欠勤',t.noshow+'回'],
  ['欠勤の割合',t.days?pct(t.offRate):'—'],
  ...(submitOn()?[['シフト提出の遅れ',t.subLate+'回'],['シフト提出後の変更',t.subFix+'回']]:[]),['打刻の修正の申請',t.punchFix+'回']];
}
export const TREND_TIP=['この人の勤怠の記録を、選んだ期間で数えます。','',
 '・シフトの日数：シフトが入っていた日の数です。',
 '・遅刻：管理者が「遅刻」を付けた日の数と、遅れた分の合計です。',
 '・当日欠勤・無断欠勤：管理者が付けた日の数です。',
 '・欠勤の割合：シフトが入っていた日のうち、当日欠勤か無断欠勤だった日の割合です。',
 '・シフト提出の遅れ：締め切りの後に出した回数です。',
 '・シフト提出後の変更：出したシフトを、締め切りまでに変えた回数です。',
 '・打刻の修正の申請：出勤・退勤の押し忘れなどで、申請した回数です。','',
 '承認した休暇と「病欠」は数えません。','オーストラリアでは、法律で認められた休み（病気の休みなど）を理由に不利に扱うと、違法になるおそれがあるためです。'].join('\n');

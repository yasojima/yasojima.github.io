// The staff and their work times (勤怠), shared by 勤怠, 予約一覧 (who can be assigned at a
// booked time), 社内チャット and 経費. In production the staff come from 設定 › 利用者と権限 and
// the times are kept on the server. Sample rows only, kept in this browser tab.
import {el} from './elements.js';
import {TODAY} from './rough-assets.js';
import {roughOn} from './rough-mode.js';
import {busyPunches,busyDays} from './rough-map-sample.js';
import {pastMarks,pastLeaveDays,PUNCHED_FROM} from './rough-staff-past.js';
const STORE='sukimakun-preview-shifts-12';
const pad=n=>String(n).padStart(2,'0');
const ymdOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// notify: the phone app's
// notifications, as of the last time the app was opened (null = on).
// pays: how the person is paid (時給 hour・日当 day・月給 month) and the amount, each with the day it applies from (from:
// 'YYYY-MM-DD', the company's date; null = from the start), oldest first. A change applies from its day, as pay rates do
// in Xero and Jobber: the days before keep the pay they had (集計レポートの人件費, 予約の作業時間). payOn gives a day's pay.
// role and dept: the role (利用者と権限) and 部署. All of these are edited in 設定 › スタッフとチーム.
// group: the person's 分類 (rough-groups.js), on 勤怠管理's table and in 目標人数. A 分類 can be left off the shifts (inShift); there is no
// such switch for one person (2026-12-19・12-20 本人).
// id: the person's own number (in production, the server's). 勤怠 keeps the records by it, so a new name, or someone
// with the name of a person removed, never takes another person's records.
// Half of the samples have a picture of their own (drawn for the sample, nobody real), the rest the grey figure, as a real business
// would (2026-12-19 本人「何個かアイコンを混ぜて、なんかそれっぽいリアルな感じ」).
const pic=n=>new URL('./icons/staff-'+n+'.png',import.meta.url).href;
const STAFF_SAMPLE=[
 {id:'U-0001',name:'Alex Morgan',photo:pic('alex'),role:'company_admin',dept:'全社共通',group:'site',notify:null,pays:[{from:null,how:'hour',rate:36}]},
 {id:'U-0002',name:'Priya Nair',photo:pic('priya'),role:'company_admin',dept:'営業部',group:'site',notify:null,pays:[{from:null,how:'hour',rate:34}]},
 {id:'U-0003',name:'Marcus Bell',photo:pic('marcus'),role:'technician',dept:'',group:'site',notify:'2026-12-07',pays:[{from:null,how:'day',rate:260}]},
 {id:'U-0004',name:'Kevin Doyle',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:30}]},
 {id:'U-0005',name:'Jordan Rivera',role:'csr',dept:'経理部',group:'office',notify:null,pays:[{from:null,how:'month',rate:5200}]},
 // A larger business's staff too (20 in all), so every screen is seen at the size it has to hold (2026-12-13 本人「15人とか
 // 20人とかっていう大規模になった場合どうなるか」), as 予約一覧 shows 25 bookings.
 {id:'U-0006',name:'Liam Walker',photo:pic('liam'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:32}]},
 {id:'U-0007',name:'Olivia Chen',photo:pic('olivia'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:31}]},
 {id:'U-0008',name:'Noah Patel',photo:pic('noah'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'day',rate:250}]},
 {id:'U-0009',name:'Mia Thompson',photo:pic('mia'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:30}]},
 {id:'U-0010',name:'Ethan Brooks',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:33}]},
 {id:'U-0011',name:'Ava Nguyen',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:30}]},
 {id:'U-0012',name:'Lucas Reid',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'day',rate:240}]},
 {id:'U-0013',name:'Chloe Martin',photo:pic('chloe'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:31}]},
 {id:'U-0014',name:'Jack Wilson',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:29}]},
 {id:'U-0015',name:'Grace Kim',photo:pic('grace'),role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:30}]},
 {id:'U-0016',name:'Henry Scott',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:32}]},
 {id:'U-0017',name:'Zoe Clarke',role:'technician',dept:'',group:'site',notify:null,pays:[{from:null,how:'hour',rate:29}]},
 {id:'U-0018',name:'Oscar Hughes',photo:pic('oscar'),role:'csr',dept:'営業部',group:'office',notify:null,pays:[{from:null,how:'month',rate:4800}]},
 {id:'U-0019',name:'Ruby Evans',role:'csr',dept:'経理部',group:'office',notify:null,pays:[{from:null,how:'hour',rate:30}]},
 {id:'U-0020',name:'Leo Turner',role:'csr',dept:'営業部',group:'office',notify:null,pays:[{from:null,how:'month',rate:5000}]},
];
// チーム (the people sent out together): 予約一覧 assigns a team like one person, 経費 can name one.
const TEAMS_SAMPLE={'Aチーム':['Alex Morgan','Marcus Bell'],'Bチーム':['Priya Nair','Marcus Bell'],'Cチーム':['Alex Morgan','Priya Nair','Marcus Bell']};
const ROSTER='sukimakun-preview-staff-2';
const roster=(()=>{try{return JSON.parse(sessionStorage.getItem(ROSTER));}catch{return null;}})();
// Changed in place, so every screen that imported them sees the change. Written only when changed.
// A roster kept before the samples had pictures gets them (photo is '' once one was taken off).
for(const p of roster?.staff||[])if(p.photo===undefined){const was=STAFF_SAMPLE.find(x=>x.id===p.id&&x.name===p.name);if(was?.photo)p.photo=was.photo;}
// A roster kept from when the group was one of two has it by its name.
for(const p of roster?.staff||[])if(p.group===undefined){p.group=p.field===false?'office':'site';delete p.field;}
export const STAFF=roster?.staff||structuredClone(STAFF_SAMPLE);
export const TEAMS=roster?.teams||structuredClone(TEAMS_SAMPLE);
// 年金（super）: the part the business pays on top of the pay, as a % of it, one rate for the business (設定 › スタッフとチーム).
// Australia's employers pay the super guarantee on the earnings: 12% from 1 July 2025 (ATO, Super guarantee percentage,
// https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee , read 2026-12-12;
// 仕様書/国別の接続方法.md AU 8). Jobber counts a person's hourly cost with the wages, benefits and taxes
// (https://help.getjobber.com/hc/en-us/articles/14343244961175-Job-Costing ). 集計レポートの人件費 reads costOn.
// Kept as a person's pay is: list = [{from, rate}], each from its day on (from null: from the start), so the days before a change keep the %
// they had, and one the law sets for a day to come can be put in ahead.
const extraFresh=()=>({list:[{from:null,rate:12}]});
export const PAY_EXTRA=roster?.extra?.list?roster.extra:roster?.extra?{list:[{from:null,rate:roster.extra.super}]}:extraFresh();
export const payExtra=(day=TODAY)=>Math.max(0,Number(PAY_EXTRA.list.filter(x=>x.from==null||x.from<=day).at(-1)?.rate)||0);
// The changes still to come, the next first.
export const payExtraNext=()=>PAY_EXTRA.list.filter(x=>x.from>TODAY);
export function setPayExtra(rate,from,moves=false){PAY_EXTRA.list=startFrom(PAY_EXTRA.list,{from,rate},(x,y)=>x.rate===y.rate,moves);}
// A list of what applies from a day on ([{from, …}], from null: from the start) with next put in it. The same as what is already in effect
// that day: with moves (the day itself was chosen) its start goes to next.from, else nothing changes. The same as one still to come: that one starts
// earlier. A value in effect from the start has no day to move.
function startFrom(list,next,same,moves){
 const day=x=>x.from??'',tidy=l=>[...l].sort((x,y)=>day(x).localeCompare(day(y))).filter((x,i,all)=>!i||!same(x,all[i-1]));
 const all=tidy(list),at=all.filter(x=>day(x)<=day(next)).at(-1);let rest=all.filter(x=>day(x)!==day(next));
 if(at&&same(at,next)){if(!moves||at.from==null)return all;rest=rest.filter(x=>x!==at);}
 else{const later=all.find(x=>day(x)>day(next)&&same(x,next));if(later)rest=rest.filter(x=>day(x)<day(next)||day(x)>day(later));}
 return tidy([...rest,next]);
}
// Time types inside a day's work (Jobber's time tracking labels: Driving, Office, Supplies, Break, and up to 6 of the business's
// own, Timesheets › Settings › Timers › Add label; https://help.getjobber.com/en/articles/track-time-categories-and-breaks/ ):
// [key, name], one after another as Jobber's timers (starting one stops the one running). The rest of the day is 勤務 (General).
// Break is unpaid, as in Jobber: it is not in the hours worked or the pay. Every other type is paid. Changed in 設定 ›
// スタッフとチーム; a name changed applies to the time recorded after it (Jobber: "Renaming applies to new entries only"), as
// each piece keeps the name it was recorded with. A type used in a record cannot be deleted (the records are kept).
const KINDS_SAMPLE=[['drive','移動'],['office','事務'],['supplies','仕入れ'],['break','休憩']];
export const PART_KINDS=roster?.kinds||structuredClone(KINDS_SAMPLE);
export const UNPAID_KIND='break',ADDED_KINDS_MAX=6;
export const addedKinds=()=>PART_KINDS.filter(([k])=>!KINDS_SAMPLE.some(([v])=>v===k)).length;
const keepStaffQuiet=()=>{try{sessionStorage.setItem(ROSTER,JSON.stringify({staff:STAFF,teams:TEAMS,extra:PAY_EXTRA,kinds:PART_KINDS}));}catch{/* kept until reload */}};
export const keepStaff=()=>{if(keepPast())saveShifts();keepStaffQuiet();dispatchEvent(new Event('rough-staff'));};
export const PAY_HOW={hour:'時給',day:'日当',month:'月給'};
const S=(from,to)=>({from,to});
// The usual week, Sunday first (getDay order). null = 休み. The samples name the person; they are kept by ID (below).
const USUAL={
 'Alex Morgan':[null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','12:00')],
 'Priya Nair':[null,S('08:00','17:00'),S('08:00','17:00'),null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00')],
 'Marcus Bell':[null,null,S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30')],
 'Kevin Doyle':[null,S('09:00','15:00'),null,S('09:00','15:00'),null,S('09:00','15:00'),null],
 'Jordan Rivera':[null,S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),null],
 'Liam Walker':[null,S('07:00','15:30'),S('07:00','15:30'),S('07:00','15:30'),S('07:00','15:30'),S('07:00','15:30'),null],
 'Olivia Chen':[null,null,S('08:00','16:30'),S('08:00','16:30'),S('08:00','16:30'),S('08:00','16:30'),S('08:00','16:30')],
 'Noah Patel':[S('08:00','14:00'),S('08:00','17:00'),S('08:00','17:00'),null,S('08:00','17:00'),S('08:00','17:00'),null],
 'Mia Thompson':[null,S('09:00','17:30'),null,S('09:00','17:30'),S('09:00','17:30'),null,S('09:00','17:30')],
 'Ethan Brooks':[null,S('07:30','16:00'),S('07:30','16:00'),S('07:30','16:00'),S('07:30','16:00'),S('07:30','16:00'),null],
 'Ava Nguyen':[null,S('10:00','16:00'),S('10:00','16:00'),S('10:00','16:00'),null,null,S('08:00','14:00')],
 'Lucas Reid':[null,S('07:00','15:30'),null,S('07:00','15:30'),S('07:00','15:30'),S('07:00','15:30'),S('07:00','12:00')],
 'Chloe Martin':[null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),null,null],
 'Jack Wilson':[null,null,S('12:00','20:00'),S('12:00','20:00'),S('12:00','20:00'),S('12:00','20:00'),S('09:00','15:00')],
 'Grace Kim':[null,S('08:30','15:00'),S('08:30','15:00'),null,S('08:30','15:00'),S('08:30','15:00'),null],
 'Henry Scott':[null,S('07:00','16:00'),S('07:00','16:00'),S('07:00','16:00'),null,S('07:00','16:00'),S('07:00','16:00')],
 'Zoe Clarke':[null,null,null,S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00')],
 'Oscar Hughes':[null,S('08:30','17:00'),S('08:30','17:00'),S('08:30','17:00'),S('08:30','17:00'),S('08:30','17:00'),null],
 'Ruby Evans':[null,S('09:00','15:00'),null,S('09:00','15:00'),null,S('09:00','15:00'),null],
 'Leo Turner':[null,S('08:00','16:30'),S('08:00','16:30'),S('08:00','16:30'),S('08:00','16:30'),null,null],
};
// 初期設定 (each person's default shift: the staff set their own, 管理者権限以上 anyone's). Three ways to say the days off, as
// the big ones do: by weekday (the usual week above, Jobber's and Homebase's working hours by day), a run of days on and off
// from a start day (Deputy's "Repeat for set pattern", e.g. 4 on 2 off; https://whatsnew.deputy.com/build-basic-shift-patterns-in-the-schedule-1Bdmso ),
// and set days of the month on top of either (Connecteam's monthly repeat by date; https://help.connecteam.com/en/articles/5839157-recurring-unavailability ).
// A day the month does not have (31 in a 30-day month) is no day off that month, as the calendar rule RFC 5545 3.3.10 skips
// a date that does not exist (https://datatracker.ietf.org/doc/html/rfc5545 ). The rest is put in by hand on a day.
// pattern[id] = {how:'week'|'cycle', on, off (days), start ('YYYY-MM-DD'), from, to (the cycle's working hours), monthly:[days]}.
// The samples: Alex off on Sundays only, Priya on Sundays and Wednesdays, Marcus on Sundays, Mondays and the 15th, Jordan 3 on 1 off.
const PATTERN={'Marcus Bell':{how:'week',monthly:[15]},'Jordan Rivera':{how:'cycle',on:3,off:1,start:'2026-11-23',from:'09:00',to:'17:00',monthly:[]}};
const dayGap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
// The default shift of a day from a pattern and a usual week (Sunday first): {from,to} or null (off).
export function planOn(p,week,date){
 const d=new Date(date+'T12:00');
 if((p?.monthly||[]).includes(d.getDate()))return null;
 if(p?.how==='cycle'&&p.start){const n=p.on+p.off,k=((dayGap(p.start,date)%n)+n)%n;return k<p.on?{from:p.from,to:p.to}:null;}
 return week?.[d.getDay()]||null;
}
// A day off asked for after the bookings were assigned, so the screens show what that looks like.
const worksOn=(n,d)=>!!planOn(PATTERN[n],USUAL[n],d);
// Night shifts (20:00〜翌5:00, kept as 29:00), on days the person works anyway, so 勤怠管理's 時間帯 (日勤・夜勤) and the night views can be
// tried on the sample: this week from tomorrow and the next. The day's count and 目標・差 stay as they were.
const N=S('20:00','29:00'),NIGHTS=[['Jack Wilson',['2026-12-08','2026-12-09','2026-12-10','2026-12-15','2026-12-16','2026-12-17']],
 ['Henry Scott',['2026-12-11','2026-12-12','2026-12-18','2026-12-19']],['Zoe Clarke',['2026-12-10','2026-12-11','2026-12-17','2026-12-18']]];
const DAYS=busyDays({...Object.fromEntries(NIGHTS.flatMap(([n,ds])=>ds.map(d=>[n+'|'+d,{...N}]))),'Marcus Bell|2026-12-11':{off:true,leave:'K-1'},...Object.fromEntries(pastLeaveDays(worksOn).map(([n,d,id])=>[n+'|'+d,{off:true,leave:id}]))});
// 遅刻・当日欠勤・無断欠勤 (2026-12-13 本人): what happened on a day, put on it by 管理者権限以上, the day's shift kept as it was.
// Copied from When I Work's attendance notices (Clocked in late, No show, Absence; a manager reports an absence on a shift,
// also for a past one: https://help.wheniwork.com/articles/attendance-notices-computer ,
// https://help.wheniwork.com/articles/how-tracking-absences-works ), Sling's Mark as no show・Mark as sick callout on the shift
// (https://support.getsling.com/schedules/how-can-i-mark-a-shift-as-no-show ) and Tanda's (Workforce.com) No Shows: a no-show
// counts as 0 hours, is not paid, and cannot be put on a day with a clocked time; the Attendance report counts them
// (https://help.workforce.com/en/articles/16051364-no-shows-feature ). marks[day key] = {kind: late・absent・sick・noshow or null (taken
// off), min (遅刻の分), edits: [{t, by, prev, next ({kind, min} or null), why}]}: the history is kept as the other corrections.
// The samples: Priya off tomorrow (a booking of hers and of Cチーム that day), Jordan not come today, Alex 30 minutes late
// tomorrow (still there at the start of Cチーム's booking).
const MARK_SAMPLE=[['Priya Nair','2026-12-08','absent',0,+new Date(2026,11,7,17,20),'水道の修理に立ち会うため、明日は休むと本人から電話がありました。'],
 ['Henry Scott','2026-12-08','sick',0,+new Date(2026,11,7,18,5),'熱が出たため、明日は休むと本人から電話がありました。'],
 ['Jordan Rivera','2026-12-07','noshow',0,+new Date(2026,11,7,10,30),'連絡がなく、電話にも出ませんでした。'],
 ['Alex Morgan','2026-12-08','late',30,+new Date(2026,11,7,16,40),'車の点検のため、30分遅れると本人から連絡がありました。'],
 // The days of this pay period before today, so 勤怠管理's 月度 and its numbers are not all 0 (20 people, as a large business).
 ['Lucas Reid','2026-12-02','late',15,+new Date(2026,11,2,8,20),'電車が遅れたと本人から連絡がありました。'],
 ['Oscar Hughes','2026-12-02','late',10,+new Date(2026,11,2,9,15),'寝坊したと本人から連絡がありました。'],
 ['Mia Thompson','2026-12-02','sick',0,+new Date(2026,11,2,6,50),'体調不良のため休むと本人から連絡がありました。'],
 ['Lucas Reid','2026-12-03','late',20,+new Date(2026,11,3,8,25),'道が混んでいたと本人から連絡がありました。'],
 ['Ethan Brooks','2026-12-03','noshow',0,+new Date(2026,11,3,10,0),'連絡がなく、電話にも出ませんでした。'],
 ['Noah Patel','2026-12-04','late',25,+new Date(2026,11,4,8,30),'子どもの送りで遅れると本人から連絡がありました。'],
 ['Chloe Martin','2026-12-03','absent',0,+new Date(2026,11,3,7,0),'家族の看病のため休むと本人から連絡がありました。']];
// The weeks before (2026-09-07 to 11-22, before the two weeks of punches), so 勤怠の傾向 (rough-attendance.js) has something to
// count for the larger samples: a few people late, off or not come, each on days they had a shift (not on Sunday, the sample
// company's 定休日: the rule of 設定 is set only after this file is read).
const HISTORY_MARKS=(()=>{
 const out=[],why={late:'遅れると本人から連絡がありました。',absent:'急な用事のため休むと本人から連絡がありました。',noshow:'連絡がなく、電話にも出ませんでした。'};
 const plan={'Jordan Rivera':[['late',20],['noshow'],['late',35],['absent'],['late',15],['noshow'],['absent'],['late',40]],
  'Lucas Reid':[['late',10],['late',15],['late',25],['late',10],['late',20],['late',15]],
  'Mia Thompson':[['absent'],['absent'],['absent'],['absent']],
  'Ethan Brooks':[['late',30],['absent']],'Chloe Martin':[['noshow'],['late',15]],'Noah Patel':[['late',10]],'Grace Kim':[['absent']]};
 for(const [n,list] of Object.entries(plan)){
  const days=[];for(const d=new Date(2026,8,7,12);d<new Date(2026,10,23);d.setDate(d.getDate()+1)){const k=ymdOf(d);if(d.getDay()&&worksOn(n,k)&&!DAYS[n+'|'+k])days.push(k);}
  list.forEach(([kind,min],i)=>{const date=days[Math.floor((i+0.5)*days.length/list.length)];const d=new Date(date+'T07:30');
   out.push([n,date,kind,min||0,+d-(kind==='absent'?36e5*13:0),(kind==='late'?min+'分':'')+why[kind]]);});
 }
 return out;
})();
const MARKS=Object.fromEntries([...pastMarks(worksOn),...HISTORY_MARKS,...MARK_SAMPLE].map(([n,d,kind,min,t,why])=>{const next={kind,...(min?{min}:{})};return [n+'|'+d,{...next,edits:[{t,by:'Alex Morgan',prev:null,next,why}]}];}));
// Actual work (出勤・退勤), pressed on the dashboard (in the app, its first screen). The two weeks before the
// sample's today follow the usual week, a few minutes off; the first is approved and paid, the second approved for two.
const PUNCHES=(()=>{
 const out={},nudge=(t,n)=>{const m=+t.slice(0,2)*60+ +t.slice(3,5)+n;return pad(Math.floor(m/60))+':'+pad(m%60);};
 const paid={t:+new Date(2026,11,1,10,0),by:'Alex Morgan'},ok={t:+new Date(2026,11,7,9,0),by:'Alex Morgan'};
 for(const d=new Date(PUNCHED_FROM+'T12:00');d<new Date(2026,11,7);d.setDate(d.getDate()+1)){const date=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  Object.entries(USUAL).forEach(([n,week],i)=>{const s=d.getDay()&&planOn(PATTERN[n],week,date);if(!s)return;/* not on Sunday, the sample company's 定休日 */const j=(d.getDate()*7+i*3)%11-5;
   // A day marked 当日欠勤・無断欠勤 has no record; a day marked 遅刻 starts when the person came.
   const mk=MARKS[n+'|'+date];if(mk&&mk.kind!=='late')return;
   const from=mk?nudge(s.from,mk.min+Math.abs(j)%3):nudge(s.from,j),to=nudge(s.to,(j*3)%13);
   // The lunch break only on a day that runs through it (not on a half-day Saturday ending at noon).
   const p={from,to,parts:from<'12:00'&&to>'12:30'?[{kind:'break',from:'12:00',to:'12:30'}]:[]};
   if(date<'2026-11-30'){p.ok={t:paid.t-36e5,by:paid.by};p.paid={...paid};p.edits=[{t:p.ok.t,by:p.ok.by,kind:'approve'},{t:paid.t,by:paid.by,kind:'paid'}];}
   else if(n==='Alex Morgan'||n==='Priya Nair'){p.ok={...ok};p.edits=[{...ok,kind:'approve'}];}
   out[n+'|'+date]=p;});}
 // Three days someone left early, and some days of 早出 and 残業 (勤怠管理's 出退勤).
 for(const [k,to] of [['Olivia Chen|2026-12-02','14:30'],['Noah Patel|2026-12-03','15:45'],['Ava Nguyen|2026-12-04','13:30']])if(out[k])out[k].to=to;
 for(const [k,from,to] of [['Liam Walker|2026-12-01','','16:42'],['Ethan Brooks|2026-12-02','05:48',''],['Alex Morgan|2026-12-03','','18:25'],['Marcus Bell|2026-12-04','06:30','17:50'],['Priya Nair|2026-12-04','','17:38']]){const p=out[k];if(p){if(from)p.from=from;if(to)p.to=to;}}
 return busyPunches({...out,'Alex Morgan|2026-12-07':{from:'07:56',to:'17:08',parts:[{kind:'drive',from:'07:56',to:'08:30'},{kind:'break',from:'12:00',to:'12:30'}]},'Priya Nair|2026-12-07':{from:'08:03',to:'17:12'},'Kevin Doyle|2026-12-07':{from:'09:01',to:''}});
})();
// シフトの提出 (rough-shift-submit.js): the business's setting, the wishes handed in per period (subs[from][id]) and the periods
// decided (decided: [{from, to, at, by, days:{id:{date: shift|null}}}]; days null = to be filled from the defaults once, the
// sample's week decided before). The sample: every week from Monday, handed in by 17:00 on the Monday before (the sample's
// today); the week of the sample's
// today was decided on 4 December; for the next one Alex, Priya and Jordan have handed in, Kevin and Marcus not yet.
const SAMPLE_ID=Object.fromEntries(STAFF_SAMPLE.map(p=>[p.name,p.id]));
const SUBMIT={on:true,every:'week',weekday:1,first:null,before:7,at:'17:00'};
const DECIDED=[{from:'2026-12-07',to:'2026-12-13',at:+new Date(2026,11,4,17,0),by:'Alex Morgan',days:null}];
// The weekly periods handed in before (2026-09-07 to 11-30), kept only for the people 勤怠の傾向 counts something for: handed in
// late (late) and corrected after handing in (fixes, before the deadline). The days of those weeks are not kept (days: null).
const SUBS_PAST=(()=>{
 const out={},late={'Jordan Rivera':[0,2,4,7,10],'Lucas Reid':[3,9],'Mia Thompson':[6],'Noah Patel':[11]},fix={'Ava Nguyen':[[1,1],[4,2],[8,1],[11,1]],'Mia Thompson':[[2,1],[6,1],[9,1]]};
 const put=(n,w)=>{const from=ymdOf(new Date(2026,8,7+7*w,12));return ((out[from]||={})[SAMPLE_ID[n]]||={t:+new Date(2026,8,7+7*w-9,20),by:SAMPLE_ID[n],late:false,days:null,note:''});};
 for(const [n,ws] of Object.entries(late))for(const w of ws){const x=put(n,w);x.late=true;x.t+=36e5*24*3;}
 for(const [n,ws] of Object.entries(fix))for(const [w,k] of ws){const x=put(n,w);x.fixes=[...Array(k)].map((_,i)=>({t:x.t+36e5*(5+i*20),by:SAMPLE_ID[n]}));}
 return out;
})();
const SUBS=(()=>{const week=n=>Object.fromEntries([...Array(7)].map((_,i)=>{const d=new Date(2026,11,14+i,12),k=ymdOf(d);return [k,planOn(PATTERN[n],USUAL[n],k)];}));
 const priya=week('Priya Nair');priya['2026-12-19']=null;
 return {'2026-12-14':{[SAMPLE_ID['Alex Morgan']]:{t:+new Date(2026,11,5,10,12),by:SAMPLE_ID['Alex Morgan'],late:false,days:week('Alex Morgan'),note:''},
  [SAMPLE_ID['Priya Nair']]:{t:+new Date(2026,11,6,21,40),by:SAMPLE_ID['Priya Nair'],late:false,days:priya,note:'19日は家族の用事のため休みたいです'},
  [SAMPLE_ID['Jordan Rivera']]:{t:+new Date(2026,11,7,8,30),by:SAMPLE_ID['Jordan Rivera'],late:false,days:week('Jordan Rivera'),note:''}},...SUBS_PAST};})();
const fresh=()=>({usual:structuredClone(USUAL),days:structuredClone(DAYS),marks:structuredClone(MARKS),punches:structuredClone(PUNCHES),pattern:structuredClone(PATTERN),submit:structuredClone(SUBMIT),decided:structuredClone(DECIDED),subs:structuredClone(SUBS)});
export const shiftState=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
function saveShifts(){try{sessionStorage.setItem(STORE,JSON.stringify(shiftState));}catch{/* kept until reload */}}
export const keepShifts=()=>{keepPast();saveShifts();dispatchEvent(new Event('rough-shifts'));};
// The days gone by keep the 初期設定 and the 分類 they had, whatever is changed later: past[id] = [{until, week, pattern, group, out}], oldest
// first, each in effect on the days before its until ('YYYY-MM-DD'). Every save compares the settings with those last saved (set[id]);
// what differs puts the ones before on the record until today, so no screen that changes a setting has to do it. Changed again the same
// day, the record stays the one before today's changes. A person added has no shift before the day they were added.
// out: the 分類 was not on 勤怠管理's shifts (設定), so the person had no shift.
const groupOff=g=>shiftState.groups?.find(x=>x.id===g)?.shift===false;
const settingOf=p=>{const w=shiftState.usual[p.id],x=shiftState.pattern?.[p.id];return {week:w||Array(7).fill(null),pattern:x&&(x.how==='cycle'||x.monthly?.length)?x:null,group:p.group||'',...(groupOff(p.group)?{out:true}:{})};};
function keepPast(){
 const first=!shiftState.set,set=shiftState.set||={},past=shiftState.past||={};let moved=first;
 for(const p of STAFF){const now=settingOf(p),was=set[p.id],text=JSON.stringify(now);if(was&&JSON.stringify(was)===text)continue;
  moved=true;set[p.id]=JSON.parse(text);if(first)continue;
  const list=past[p.id]||=[],last=list.at(-1);
  if(last?.until!==TODAY)list.push({until:TODAY,...(was||{week:Array(7).fill(null),pattern:null,group:''})});
  else{const {until,...x}=last;if(JSON.stringify(x)===text)list.pop();}}
 for(const id of Object.keys(set))if(!STAFF.some(p=>p.id===id)){delete set[id];moved=true;}
 return moved;
}
const settingAt=(id,date)=>date<TODAY?(shiftState.past?.[id]||[]).find(x=>date<x.until):undefined;
// 給与の締め日 (2026-12-15 本人「シンプルに毎月何日から何日が締め日っていう風に」): 毎月◯日締め, 0 for 末日 or a day 1〜28 (the
// days every month has, as ジョブカン and KING OF TIME offer). The pay period runs from the day after one cutoff to the next: 10日締め
// is 11日〜翌月10日. One place for 勤怠管理 (締めの期間, the 月 of 締め, シフトの提出's 1か月ごと); 集計レポート's sales stay 1日〜末日.
// Changed, the period holding that day ends as it was and the next one is the first of the new form: pastClose = [{until, close}], oldest first,
// each for the days before its until (a first day of a period). payClose: the one set last, which may still be to begin.
const closeOf=v=>{const n=Number(v)||0;return n>=1&&n<=28?n:0;};
export const payClose=()=>closeOf(shiftState.payClose);
export const pastCloses=()=>(shiftState.pastClose||[]).map(x=>({...x}));
const nextDay=(date,n=1)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return ymd(d);};
// The first period from a day on. Its end is moved on by one when it would end in the month the period before it ended in, so each month has
// one period (月度 is named by the month it ends in).
const firstPay=(start,close)=>{const end=plainPay(start,close)[1];return [start,end.slice(0,7)===nextDay(start,-1).slice(0,7)?plainPay(nextDay(end),close)[1]:end];};
// The pay period holding a day ('YYYY-MM-DD'): [from, to]. close, past: by this cutoff and the ones before it (a pastClose as it was), in
// place of the ones kept.
export function payPeriodOf(date,close=payClose(),past=shiftState.pastClose){
 const list=past||[],i=list.findIndex(x=>date<x.until),at=i<0?list.length:i,c=closeOf(i<0?close:list[i].close),start=list[at-1]?.until;
 const first=start?firstPay(start,c):null;return first&&date<=first[1]?first:plainPay(date,c);
}
// The day a cutoff set today begins, and the first period it makes.
const closeStart=()=>{const next=shiftState.pastClose?.at(-1);return next?.until>TODAY?next.until:nextDay(payPeriodOf(TODAY)[1]);};
export const payNext=close=>firstPay(closeStart(),closeOf(close));
// The day the cutoff set last begins, '' once it has.
export const payCloseFrom=()=>{const until=shiftState.pastClose?.at(-1)?.until;return until>TODAY?until:'';};
export function setPayClose(close){
 const now=payClose(),next=closeOf(close),list=shiftState.pastClose||=[],last=list.at(-1);if(now===next)return;
 if(last?.until>TODAY){if(closeOf(last.close)===next)list.pop();}else list.push({until:closeStart(),close:now});
 shiftState.payClose=next;
}
function plainPay(date,close){
 const d=new Date(date+'T12:00'),y=d.getFullYear(),m=d.getMonth();
 if(!close)return [ymd(new Date(y,m,1,12)),ymd(new Date(y,m+1,0,12))];
 const end=d.getDate()>close?m+1:m;
 return [ymd(new Date(y,end-1,close+1,12)),ymd(new Date(y,end,close,12))];
}
// Records kept by name (the samples, and a tab opened before the IDs) move to the person's ID once. A removed person
// keeps their name in shiftState.former[id] = {name, pays, at, group}.
const isId=k=>/^U-\d+$/.test(k);
// The pay on a day ('YYYY-MM-DD'): the last one applying from that day or before. null before the first.
const payIn=(pays,day)=>{const x=(pays||[]).filter(y=>y.from==null||y.from<=day).at(-1);return x?{how:x.how,rate:x.rate}:null;};
// p.pay reads the pay as of today (shown in 設定, and read where only today's pay is wanted). Not kept: pays is.
const withPay=p=>Object.defineProperty(p,'pay',{get(){return payIn(this.pays,TODAY);},configurable:true,enumerable:false});
export const payOn=(who,day)=>{const id=idOf(who);return payIn((STAFF.find(p=>p.id===id)||shiftState.former?.[id])?.pays,day);};
// What a day's pay costs the business: the pay with 年金（super）on top ({how, rate, cost: rate × (1 + super %)}). null: no pay.
export const costOn=(who,day)=>{const p=payOn(who,day);return p?{...p,cost:Math.round((Number(p.rate)||0)*(100+payExtra(day)))/100}:null;};
// A pay set from a day: a pay already starting that day is replaced (startFrom).
export function setPay(p,how,rate,from,moves=false){
 const was=JSON.stringify(p.pays||[]);p.pays=startFrom(p.pays||[],{from,how,rate},(x,y)=>x.how===y.how&&Number(x.rate)===Number(y.rate),moves);
 return JSON.stringify(p.pays)!==was;
}
// The changes of a person's pay still to come, the next first.
export const payNextOf=p=>(p?.pays||[]).filter(x=>x.from>TODAY);
// Whether a change of the pay or of 年金 would change what a day already paid (支払い済み) costs. change is run and put back.
export function paidCostMoves(change,back){
 const paid=Object.entries(shiftState.punches||{}).filter(([,p])=>p.paid).map(([k])=>k.split('|')),read=()=>JSON.stringify(paid.map(([who,d])=>costOn(who,d)));
 const was=read();change();const now=read();back();return was!==now;
}
// A person added in 設定 (the pay applies from the day chosen there).
export const addStaff=p=>{STAFF.push(withPay(p));return p;};
const dayOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const highestId=()=>Math.max(0,...[...STAFF_SAMPLE,...STAFF].map(x=>Number(String(x.id||'').slice(2))||0),...Object.keys(shiftState.former||{}).filter(isId).map(k=>Number(k.slice(2))));
let lastId=highestId();
export const newStaffId=()=>'U-'+String(++lastId).padStart(4,'0');
// Moves what is kept by name to the IDs; true when something moved.
function toIds(){
 let moved=false;const old=shiftState.former||{},taken=id=>STAFF.some(x=>x.id===id),sampleId=n=>STAFF_SAMPLE.find(x=>x.name===n)?.id;
 // A name removed and then given to someone new (the old form kept both under the name): the sample's ID stays with the
 // person removed, the new person gets a new one, and the days up to the removal stay with the person removed.
 for(const p of STAFF)if(!p.id){const id=sampleId(p.name);p.id=id&&!old[p.name]&&!taken(id)?id:newStaffId();moved=true;}
 const gone=new Map();
 const former=Object.fromEntries(Object.entries(old).map(([k,v])=>{if(isId(k))return [k,v];moved=true;const id=sampleId(k)&&!taken(sampleId(k))?sampleId(k):newStaffId();gone.set(k,{id,until:v.at!=null?dayOf(v.at):null});return [id,{name:k,...v}];}));
 const ids=new Map(STAFF.map(p=>[p.name,p.id]));
 // The usual week (no date) stays with the person removed: the new person with that name starts with an empty week.
 const idFor=(n,date)=>{const g=gone.get(n);if(g&&(!ids.has(n)||date==null||g.until==null||date<=g.until))return g.id;if(!ids.has(n)){const id=newStaffId();ids.set(n,id);former[id]={name:n,pays:[],at:null};}return ids.get(n);};
 const rekey=(list,byDay)=>Object.fromEntries(Object.entries(list||{}).map(([k,v])=>{const cut=k.indexOf('|'),who=byDay?k.slice(0,cut):k;if(isId(who))return [k,v];moved=true;return [idFor(who,byDay?k.slice(cut+1):null)+(byDay?k.slice(cut):''),v];}));
 Object.assign(shiftState,{usual:rekey(shiftState.usual),days:rekey(shiftState.days,true),punches:rekey(shiftState.punches,true),pattern:rekey(shiftState.pattern)});
 if(shiftState.marks)shiftState.marks=rekey(shiftState.marks,true);
 shiftState.former=former;
 // A tab opened before the pay history kept one pay: it becomes the pay from the start.
 for(const p of [...STAFF,...Object.values(former)])if(!p.pays){p.pays=p.pay?[{from:null,how:p.pay.how,rate:p.pay.rate}]:[];delete p.pay;moved=true;}
 for(const p of [...STAFF,...Object.values(former)])withPay(p);
 return moved;
}
// A tab kept from before シフトの提出 and the 初期設定 gets the samples of them (the staff by their sample IDs).
function addMissing(){
 let added=false;const byId=o=>Object.fromEntries(Object.entries(o).map(([n,v])=>[idOf(n),v]));
 if(!shiftState.pattern){shiftState.pattern=byId(structuredClone(PATTERN));added=true;}
 if(!shiftState.marks){shiftState.marks=Object.fromEntries(Object.entries(structuredClone(MARKS)).map(([k,v])=>[idOf(k.split('|')[0])+'|'+k.split('|')[1],v]));added=true;}
 for(const k of ['submit','decided','subs'])if(!shiftState[k]){shiftState[k]=structuredClone({submit:SUBMIT,decided:DECIDED,subs:SUBS}[k]);added=true;}
 return added;
}
if(toIds()&&roughOn()){try{sessionStorage.setItem(STORE,JSON.stringify(shiftState));}catch{/* kept until reload */}keepStaffQuiet();}
// 「見本を最初に戻す」 (rough-sample-reset): the staff, teams and work times start again as the samples (the colours and photos
// with them). Changed in place, as the screens hold them.
addEventListener('rough-sample-reset',()=>{
 try{sessionStorage.removeItem(ROSTER);sessionStorage.removeItem(STORE);sessionStorage.removeItem(CLOCK);}catch{/* nothing kept */}
 clockFrom=null;
 STAFF.splice(0,STAFF.length,...structuredClone(STAFF_SAMPLE));
 PART_KINDS.splice(0,PART_KINDS.length,...structuredClone(KINDS_SAMPLE));Object.assign(PAY_EXTRA,extraFresh());
 for(const k of Object.keys(TEAMS))delete TEAMS[k];Object.assign(TEAMS,structuredClone(TEAMS_SAMPLE));
 for(const k of Object.keys(shiftState))delete shiftState[k];Object.assign(shiftState,fresh());
 lastId=highestId();toIds();fillDecided();keepPast();
 dispatchEvent(new Event('rough-staff'));dispatchEvent(new Event('rough-shifts'));
});
// A person's ID from their name or ID. A removed person is found by the name they had (the one removed last), unless
// someone on the staff list now has it.
export const idOf=who=>STAFF.find(p=>p.id===who)?.id||STAFF.find(p=>p.name===who)?.id||(shiftState.former?.[who]?who:Object.entries(shiftState.former||{}).filter(([,f])=>f.name===who).map(([k])=>k).at(-1))||who;
export const nameOf=who=>STAFF.find(p=>p.id===who)?.name||shiftState.former?.[who]?.name||STAFF_SAMPLE.find(p=>p.id===who)?.name||who;
// What 勤怠 keeps of a removed person: {name, pays, at} (集計レポート counts their 人件費 from it).
export const formerOf=who=>shiftState.former?.[idOf(who)]||null;
// The key of one person's day, and their usual week (made empty for a person added since).
export const dayKey=(who,date)=>idOf(who)+'|'+date;
export const usualWeek=who=>{const k=idOf(who);return shiftState.usual[k]||(shiftState.usual[k]=Array(7).fill(null));};
// A one-person business: the number of registered staff decides it, as in production (no switch, 2026-12-13 本人).
export const soloStaff=()=>STAFF.length===1;
// The people shown: a one-person business shows only that person (the signed-in one, else the first).
export const people=(me='')=>{const all=STAFF.map(s=>s.name);return soloStaff()?[all.includes(me)?me:all[0]]:all;};
export const staffInfo=name=>STAFF.find(s=>s.name===name);
// No. (勤怠's tables, 2026-12-13 本人): the person's place on the list, which is the order they were registered in (addStaff
// puts a new person last), 1 first. Counted again when someone is removed, so the numbers stay 1, 2, 3… and the last one is
// the number of staff (the big ones number no rows; their Employee ID or Payroll ID is typed by hand for the payroll, so it
// is not this). The person's own ID (U-0003) stays the same apart from it. null: removed.
export const staffNo=who=>{const i=STAFF.findIndex(p=>p.id===idOf(who));return i<0?null:i+1;};

// The round icon (アバター) of a person, for 社内チャット and any screen that shows who. The photo chosen in
// 設定 › スタッフとチーム, or the grey figure when there is none (2026-12-19 本人「画像とか載せなかった人に関しては、グレー配色で、
// ノーイメージとか…無難なやつ」); the person's colour is for 予約スケジュール. Kept in this one place so
// every screen shows the same face. size: the width in px. photo: only to show a photo not saved yet.
// Each person's colour (Jobber's Calendar colors: a colour assigned to a team member, Settings › Schedule; help.getjobber.com/
// en/articles/calendar-colors/). Chosen in 設定 › スタッフとチーム; until chosen, the colour of the person's place on the list
// (予約スケジュール's former order). Green and red are left out: they say a state (done) and a warning on every screen.
export const STAFF_COLORS=[['#1565c0','青'],['#7b1fa2','紫'],['#00838f','青緑'],['#e65100','オレンジ'],['#ad1457','赤紫'],['#5d4037','茶'],['#283593','紺'],['#827717','オリーブ']];
const colorAt=i=>STAFF_COLORS[((i%STAFF_COLORS.length)+STAFF_COLORS.length)%STAFF_COLORS.length][0];
// The colour of a person (by name or ID), or of a team (its member last on the list, as 予約スケジュール showed it). '' for nobody.
export function staffColor(who){
 if(!who)return '';const members=TEAMS[who];
 if(members){const idx=members.map(n=>STAFF.findIndex(p=>p.name===n)).filter(i=>i>=0);return idx.length?staffColor(STAFF[Math.max(...idx)].name):'';}
 const i=STAFF.findIndex(p=>p.name===who||p.id===who);if(i<0)return '';const c=STAFF[i].color;return STAFF_COLORS.some(([v])=>v===c)?c:colorAt(i);
}
// 「見本を最初に戻す」: each person back to the colour of their place on the list.
export const resetStaffColors=()=>{if(!STAFF.some(p=>p.color))return;for(const p of STAFF)delete p.color;keepStaff();};
export const colorName=c=>STAFF_COLORS.find(([v])=>v===c)?.[1]||'';
// The control that picks a colour (設定 › スタッフとチーム): {node, read() → '#rrggbb'}. A colour already used by another
// person is marked, not refused (two people may share one, as in Jobber). colors: the ones to pick from.
export function colorPicker(current,usedBy=()=>[],colors=STAFF_COLORS){
 let value=colors.some(([v])=>v===current)?current:colors[0][0];
 // The hidden box carries the choice, so a dialog's 「入力した内容は、まだ保存されていません」 sees it changed.
 const node=el('div',{class:'rough-color-pick',role:'radiogroup','aria-label':'色'}),box=el('input',{type:'hidden',value});
 const draw=()=>node.replaceChildren(box,...colors.map(([v,label])=>{const who=usedBy(v);
  return el('button',{type:'button',role:'radio','aria-checked':String(v===value),class:'rough-color-chip'+(v===value?' is-on':''),style:'--chip:'+v,title:label+(who.length?'（'+who.join('・')+'）':''),'aria-label':label+(who.length?'（'+who.join('・')+'が使用中）':''),onclick:()=>{value=v;box.value=v;draw();}});}));
 draw();return {node,read:()=>value};
}
export const initialsOf=n=>String(n||'').split(/\s+/).filter(Boolean).map(x=>[...x][0]).join('').slice(0,2).toUpperCase();
// A person's face: their colour. A name not on the list (a removed person) a colour of its letters, from the same colours.
export const avatarColor=n=>staffColor(n)||colorAt([...String(n||'')].reduce((a,c)=>a+c.charCodeAt(0),0));
const SVG='http://www.w3.org/2000/svg';
function noPhoto(){
 const svg=document.createElementNS(SVG,'svg'),head=document.createElementNS(SVG,'circle'),body=document.createElementNS(SVG,'path');
 svg.setAttribute('viewBox','0 0 40 40');for(const [k,v] of [['cx',20],['cy',15.5],['r',7]])head.setAttribute(k,v);
 body.setAttribute('d','M20 25.5c-8.2 0-14 4.6-14 10.5V40h28v-4c0-5.9-5.8-10.5-14-10.5z');svg.append(head,body);return svg;
}
export function staffAvatar(name,size=32,photo=staffInfo(name)?.photo){
 const box=el('span',{class:'rough-avatar'+(photo?' has-photo':''),'aria-hidden':'true',style:'--avatar:'+size+'px'});
 if(photo)box.append(el('img',{src:photo,alt:''}));else box.append(noPhoto());
 return box;
}
// A photo chosen from a phone, tablet or computer: the middle square, made small (160px JPEG, a few KB),
// so one for every staff member costs little room. In production the server keeps this small copy only.
// Read as data: (not blob:), which the page's CSP allows for images.
const PHOTO_SIZE=160,PHOTO_MAX=20*1024*1024;
export function photoFromFile(file){
 return new Promise((ok,fail)=>{
  if(!file||!/^image\//.test(file.type))return fail(new Error('type'));
  if(file.size>PHOTO_MAX)return fail(new Error('size'));
  const reader=new FileReader();reader.onerror=()=>fail(new Error('read'));
  reader.onload=()=>{const img=new Image();img.onerror=()=>fail(new Error('read'));
   img.onload=()=>{const w=img.naturalWidth,h=img.naturalHeight,s=Math.min(w,h);if(!s)return fail(new Error('read'));
    const c=document.createElement('canvas');c.width=c.height=PHOTO_SIZE;const g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,PHOTO_SIZE,PHOTO_SIZE);g.imageSmoothingQuality='high';
    g.drawImage(img,(w-s)/2,(h-s)/2,s,s,0,0,PHOTO_SIZE,PHOTO_SIZE);ok(c.toDataURL('image/jpeg',0.85));};
   img.src=reader.result;};
  reader.readAsDataURL(file);
 });
}
export const PHOTO_ERRORS={type:'画像のファイルを選んでください。',size:'20MBまでの画像を選んでください。',read:'この画像は読み込めませんでした。JPEG・PNGの画像を選んでください。'};
// A person's 初期設定 (a person with none has the usual week only) and the shift it gives on a day.
export const patternOf=who=>shiftState.pattern?.[idOf(who)]||{how:'week',monthly:[]};
// The company's day off (定休日・臨時休業 in 設定 › 会社情報): everyone is off without asking (2026-12-13 本人), as a closed day
// on Deputy and Homebase. 設定 hands its rule in (it reads this file, so it cannot be read from here); '' when open.
// The days gone by keep the days off they had, as the 初期設定 (keepPast): pastShut = [{until, regular, closures}], oldest first; shut: the ones
// last saved. shutNow: the days off as set now; shutOf: the word of a day by any of them.
let closedRule=()=>'',shutNow=null,shutOf=null;
export const setClosedRule=(f,now,of)=>{closedRule=f;shutNow=now;shutOf=of;};
const shutAt=date=>date<TODAY?(shiftState.pastShut||[]).find(x=>date<x.until):undefined;
export const closedDay=date=>{const d=new Date(date+'T12:00'),was=shutOf&&shutAt(date);return was?shutOf(d,was.regular,was.closures):closedRule(d);};
const plainShut=({regular,closures})=>{const sorted=l=>l.map(x=>JSON.stringify(x)).sort().map(x=>JSON.parse(x));
 return {regular:sorted(regular.map(r=>({mode:r.mode,days:[...r.days].sort(),weeks:[...(r.weeks||[])].sort(),base:r.base||''}))),closures:sorted(closures.map(c=>({from:c.from,to:c.to})))};};
// Called at every save of 設定.
export function keepShut(){
 const now=plainShut(shutNow()),was=shiftState.shut,text=JSON.stringify(now);if(was&&JSON.stringify(was)===text)return;
 shiftState.shut=now;if(!was)return;
 const list=shiftState.pastShut||=[],last=list.at(-1);
 if(last?.until!==TODAY)list.push({until:TODAY,...was});
 else{const {until,...x}=last;if(JSON.stringify(x)===text)list.pop();}
 keepShifts();
}
// The 初期設定's shift on a day, the company's day off not looked at.
export const usualShift=(who,date)=>{const id=idOf(who),was=settingAt(id,date);return was?planOn(was.pattern,was.week,date):planOn(patternOf(who),shiftState.usual[id],date);};
export const defaultShift=(who,date)=>closedDay(date)?null:usualShift(who,date);
// The 分類 a person was in on a day (its id; rough-groups.js groupIdAt reads it).
export const groupAt=(who,date)=>{const id=idOf(who);return settingAt(id,date)?.group||(STAFF.find(p=>p.id===id)||shiftState.former?.[id])?.group||STAFF_SAMPLE.find(p=>p.id===id)?.group||'';};
// The shift of a day, one order for every screen: 0. a 休暇 (leaveIdOn) 1. the day's own change 2. the company's day off 3. the decided period's
// 4. what the person handed in for a period not decided yet 5. the 初期設定. shiftOf gives it; dayShift is 2 to 5; baseShift leaves 4 out.
// rough-shift-submit.js hands in the rule of 4 (it reads this file); undefined where nothing was handed in.
let wishRule=()=>undefined;
export const setWishRule=f=>{wishRule=f;};
// A decided period keeps the shifts it was decided with, so a 初期設定 changed later changes only the days not decided yet.
export const decidedOn=date=>(shiftState.decided||[]).find(d=>d.from<=date&&date<=d.to)||null;
export function baseShift(who,date){
 if(closedDay(date))return null;
 const d=decidedOn(date),k=idOf(who),kept=d?.days?.[k];
 return kept&&date in kept?kept[date]:defaultShift(who,date);
}
export const dayShift=(who,date)=>{const wish=wishRule(who,date);return wish===undefined?baseShift(who,date):wish;};
// The decided periods filled from the defaults (the sample's, read once on opening).
export function fillDecided(){
 let filled=false;
 for(const d of shiftState.decided||[])if(!d.days){d.days={};for(const p of STAFF){const out=d.days[p.id]={};for(const x=new Date(d.from+'T12:00');ymdOf(x)<=d.to;x.setDate(x.getDate()+1))out[ymdOf(x)]=usualShift(p.id,ymdOf(x));}filled=true;}
 return filled;
}
if((addMissing()|fillDecided()|keepPast())&&roughOn()){try{sessionStorage.setItem(STORE,JSON.stringify(shiftState));}catch{/* kept until reload */}}
// Whether a person's 分類 is on 勤怠管理's shifts. Off it they have no shift from today on; the days before stay as they were counted.
export const inShift=who=>{const id=idOf(who);return !groupOff(STAFF.find(p=>p.id===id)?.group);};
// The same on a day: a day gone by keeps what it was then (keepPast).
export const inShiftOn=(who,date)=>{const id=idOf(who),was=settingAt(id,date);return was?!was.out:STAFF.some(p=>p.id===id)?inShift(id):!shiftState.former?.[id]?.out;};
// The day's own change on the table: {from, to} or {off: true}. over: the 休暇 (ids) it was put over. null: none.
export const ownDay=(who,date)=>{const own=shiftState.days[dayKey(who,date)];return own&&!own.leave?own:null;};
// The shift the person has on a day, or would have but for a 休暇.
export const workday=(who,date)=>{if(!inShiftOn(who,date)||date>leftOn(who))return null;const own=ownDay(who,date);return own?own.off?null:own:dayShift(who,date);};
// 休暇 is kept as its first and last day (the ask, approved) and the days of it are read here, by every screen: the days between with a
// shift but for it, as the shifts and the days off of the company stand now (a day gone by, as they stood then). So a day the company closes since is
// 定休日 and one with a shift since is 休暇. A day put back to 出勤 on the table after it (own.over) stays so.
// rough-shift-submit.js hands in the asks (it reads this file). days[key].leave: a 休暇 kept day by day (the samples), read when its ask is not found.
let leaveRule=()=>[];
export const setLeaveRule=f=>{leaveRule=f;};
export const leavesOver=(who,date)=>leaveRule(idOf(who),date).map(a=>a.id);
export function leaveIdOn(who,date){
 const own=shiftState.days[dayKey(who,date)],id=leavesOver(who,date).find(x=>!own?.over?.includes(x))||own?.leave;
 return id&&workday(who,date)?id:'';
}
// A 休暇 the business pays for on a day (every kind but 無給の休暇): its shift, or null. 人件費 counts it (Deputy costs approved leave).
export const paidLeaveOn=(who,date)=>{const id=leaveIdOn(who,date);return id&&leaveRule(idOf(who),date).find(a=>a.id===id)?.kind!=='unpaid'?workday(who,date):null;};
// The shift of one person on one day ('YYYY-MM-DD'), in the order above. Someone taken off
// the staff list has theirs up to the day they were taken off.
export const shiftOf=(who,date)=>leaveIdOn(who,date)?null:workday(who,date);
// 遅刻・当日欠勤・無断欠勤 of a day: {kind, min} or null. MARK_NAME: the words of each (the dialog); markText: the word on the week.
// 病欠 is apart from 当日欠勤 (2026-12-16 本人「当欠と病欠は別だよっていう事業所もある…風邪だったら…しょうがないねっていう場合も」;
// Sling: sick callout apart from no show; 7shifts: Sick a flag of its own): not worked that day, but not counted with the absences.
export const MARK_NAME={late:'遅刻',absent:'当日欠勤',sick:'病欠',noshow:'無断欠勤'};
export const markOf=(who,date)=>{const m=shiftState.marks?.[dayKey(who,date)];return m?.kind?{kind:m.kind,...(m.kind==='late'?{min:m.min||0}:{})}:null;};
export const markText=m=>!m?'':m.kind==='late'?'遅刻 '+(m.min<60?m.min+'m':Math.floor(m.min/60)+'h'+(m.min%60?'\u00a0'+pad(m.min%60)+'m':'')):MARK_NAME[m.kind];
export const markEdits=(who,date)=>shiftState.marks?.[dayKey(who,date)]?.edits||[];
// Puts a mark on a day, or takes it off (next null), with the reason; the earlier one stays in the history.
export function setMark(who,date,next,why,by,t){
 const k=dayKey(who,date),was=shiftState.marks?.[k],prev=markOf(who,date);
 (shiftState.marks||={})[k]={...(next||{kind:null}),edits:[...(was?.edits||[]),{t,by,prev,next,why}]};keepShifts();
}
// Someone at work was not absent: a punch or a record read from a file takes 当日欠勤・病欠・無断欠勤 off the day (遅刻 stays), with a line of
// 勤怠の履歴. Gives the mark taken off, or null.
export function cameAfterAll(who,date,why,by,t){const m=markOf(who,date);if(!m||m.kind==='late')return null;setMark(who,date,null,why,by,t);return m;}
const punchedIn=(who,date,time)=>cameAfterAll(who,date,'出勤の打刻があったため',nameOf(who),+new Date(date+'T'+wall(time))+(time>='24:00'?864e5:0));
// A shift into the next morning is kept past 24:00 on the day it starts ({from:'20:00',to:'29:00'}: 5:00 the next day), as 打刻くん
// keeps a night's punches (rough-kiosk.js) and as Personio and 7shifts count a night shift on the day it began (2026-12-21 本人). So the
// times compare as words and the minutes add up; only the screen writes them on a 24-hour clock (wall).
const addMin=(t,n)=>{const m=Math.min(48*60,+t.slice(0,2)*60+ +t.slice(3,5)+n);return pad(Math.floor(m/60))+':'+pad(m%60);};
export const plus24=t=>pad(+t.slice(0,2)+24)+t.slice(2,5);
export const wall=t=>t&&+t.slice(0,2)>=24?pad(+t.slice(0,2)-24)+t.slice(2,5):t;
// Whether a time after midnight ('00:20') is still inside the night shift that began on date.
export const nightOf=(who,date,time)=>{const s=shiftOf(who,date);return isOvernight(s)&&plus24(time)<s.to;};
// A first punch after midnight that is a late start of the night before (date), kept there as 24:20. Not when that night is marked 当日欠勤・病欠・
// 無断欠勤 (a 休暇 leaves no shift), nor from an hour before the person's next shift, as someone early for it.
const NEXT_EARLY=60;
export const lateForNight=(who,date,time)=>{const m=markOf(who,date),d=new Date(date+'T12:00');d.setDate(d.getDate()+1);const n=shiftOf(who,ymd(d)),min=t=>+t.slice(0,2)*60+ +t.slice(3,5);
 return nightOf(who,date,time)&&(!m||m.kind==='late')&&!(n&&min(time)>=min(n.from)-NEXT_EARLY);};
// The end as typed ('05:00') after the start ('20:00') is the next day's: kept as '29:00'.
export const overnightTo=(from,to)=>from&&to&&to<=from?plus24(to):to;
export const isOvernight=s=>!!s?.to&&s.to>'24:00';
// 夜勤: a shift into the next day, or one starting at 18:00 or later (the shift's time decides it, not a setting on the person).
export const isNight=s=>!!s&&(isOvernight(s)||s.from>='18:00');
const prevDay=date=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()-1);return ymd(d);};
// The time a person is there on a day: the shift, from the time they come when late; none when absent (当日欠勤・病欠・無断欠勤).
// 予約一覧 offers people by it, and the hours planned count by it.
export function workShift(who,date){
 const s=shiftOf(who,date),m=markOf(who,date);
 if(!s||!m)return s;if(m.kind!=='late')return null;
 const from=addMin(s.from,m.min);return from<s.to?{...s,from}:null;
}
// Why a person cannot go to a booking at a time ('YYYY-MM-DD', 'HH:MM'), as 勤怠 has it now, or null: {kind: absent・sick・noshow・
// leave (休暇の申請を承認した休暇)・off (休み: the day changed, or the 初期設定), min and at (遅刻: the time they come) for late}.
// Late only when they come after the start. out: the shift (from, to) does not take in the job from time to end, as when its hours
// were changed after the booking was given to them; the same measure as workingFor. 予約一覧, ダッシュボード and the bell say it (担当の変更が必要).
export function awayAt(who,date,time,end=''){
 if(time&&end&&end<=time)end=plus24(end);
 // The small hours: the night shift begun the day before may hold them.
 if(time&&+time.slice(0,2)<24){const p=prevDay(date),ps=shiftOf(who,p);if(isOvernight(ps)&&plus24(time)<ps.to&&!awayAt(who,p,plus24(time),end&&plus24(end)))return null;}
 const s=shiftOf(who,date),m=markOf(who,date);
 if(!s)return {kind:leaveIdOn(who,date)?'leave':'off'};
 if(m&&m.kind!=='late')return {kind:m.kind};
 if(time&&(s.from>time||(end?end>s.to:time>=s.to)))return {kind:'out',from:s.from,to:s.to};
 if(m){const at=addMin(s.from,m.min);if(time&&at>time)return {kind:'late',min:m.min,at};}
 return null;
}
export const AWAY_WORD={absent:'当日欠勤',sick:'病欠',noshow:'無断欠勤',leave:'休暇',off:'休み',late:'遅刻',out:'時間外'};
// Staff working at that moment ('YYYY-MM-DDTHH:MM'): 予約一覧 offers only these people.
export function workingAt(at){
 if(!at)return [];
 const date=at.slice(0,10),time=at.slice(11,16),late=plus24(time),before=prevDay(date);
 return STAFF.map(s=>s.name).filter(n=>{const s=workShift(n,date),p=workShift(n,before);return s&&s.from<=time&&time<s.to||isOvernight(p)&&late<p.to;});
}
// Staff working the whole of a job: from its start ('YYYY-MM-DDTHH:MM') for its length in hours (Jobber and Housecall
// Pro offer the people free for the visit's whole length). A job past midnight is held by a night shift (to past 24:00); a job in the
// small hours by the night shift begun the day before.
export function workingFor(at,hours=0){
 if(!at)return [];
 const date=at.slice(0,10),from=at.slice(11,16),m=Number(from.slice(0,2))*60+Number(from.slice(3,5))+Math.round(hours*60);
 if(m>48*60)return [];
 const to=pad(Math.floor(m/60))+':'+pad(m%60),fits=(s,a,b)=>s&&s.from<=a&&(hours?b<=s.to:a<s.to),before=prevDay(date);
 return STAFF.map(s=>s.name).filter(n=>fits(workShift(n,date),from,to)||m<=24*60&&fits(workShift(n,before),plus24(from),plus24(to)));
}
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The actual start and end of work that day ({from,to}; to is '' while working). Fair Work: time records are kept for
// 7 years, also after the person leaves, and changed only to correct a mistake. So nothing here deletes one: a
// correction keeps what it was, who changed it, when and why (edits), and the records of a removed person stay.
export const punchOf=(who,date)=>(shiftState.punches||{})[dayKey(who,date)]||null;
export const KEEP_YEARS=7;
// The pieces of a day (parts:[{kind, from, to, name}] by the types above, PART_KINDS) and the time on a booking (kind 'job',
// with its 受付番号 no and the cost per hour it was recorded at, rate). The rest of the day is 勤務 (General).
export const WORK_KIND='勤務',JOB_KIND='作業';
export const kindLabel=k=>k==='work'?WORK_KIND:k==='job'?JOB_KIND:PART_KINDS.find(([v])=>v===k)?.[1]||'';
// The name a piece shows: the one it was recorded with (a type renamed later keeps the old name on the old time).
export const partName=x=>x.kind==='job'?JOB_KIND+(x.no?'（'+x.no+'）':''):x.name||kindLabel(x.kind)||'—';
// The days whose record uses a type (a piece, or its timer running): a type in use is not deleted.
export const kindUses=k=>Object.values(shiftState.punches||{}).filter(p=>(p.parts||[]).some(x=>x.kind===k)||p.run?.kind===k).length;
const mins=t=>+t.slice(0,2)*60+ +t.slice(3,5);
// The pieces as far as they fall inside the day (a piece outside 出勤〜退勤 is not time worked nor a break taken).
const inDay=p=>(p?.parts||[]).map(x=>({...x,from:p.from&&x.from<p.from?p.from:x.from,to:p.to&&x.to>p.to?p.to:x.to})).filter(x=>x.to>x.from);
export const breakMinutes=p=>inDay(p).filter(x=>x.kind===UNPAID_KIND).reduce((n,x)=>n+mins(x.to)-mins(x.from),0);
export const paidMinutes=p=>p&&p.to?Math.max(0,mins(p.to)-mins(p.from)-breakMinutes(p)):0;
// The day cut into its pieces in time order, 勤務 filling the gaps: [{kind ('work' or a PART_KINDS key), from, to}].
export function piecesOf(p){
 if(!p||!p.to)return [];
 const out=[];let at=p.from;
 for(const x of inDay(p).sort((a,b)=>a.from.localeCompare(b.from))){if(x.from>at)out.push({kind:'work',from:at,to:x.from});out.push({...x});at=x.to;}
 if(at<p.to)out.push({kind:'work',from:at,to:p.to});
 return out;
}
// Approved (Jobber's Approve Timesheets, https://help.getjobber.com/hc/en-us/articles/115009614247-Approving-Time-Sheets):
// locked for the staff; 管理者 still corrects it and it stays approved (the screen only lets 管理者 in), the change in the
// history. Paid (Jobber's Confirm Payroll, Mark Paid, https://help.getjobber.com/en/articles/confirm-payroll/): marks the
// approved days as paid outside スキマくん, unapproved days approved first, and it cannot be undone. Jobber corrects a paid
// entry by deleting it and entering it again (a new entry, not approved or paid); a record is never deleted here
// (Fair Work), so the correction does the same in place: the day is no longer approved or paid, the old one in the
// history (reopen). p.ok / p.paid = {t, by}.
// A timer running on the day (run) goes on while the day is still open; given an end, it stops there.
export function fixPunch(who,date,next,why,by,t){
 shiftState.punches=shiftState.punches||{};const k=dayKey(who,date),p=shiftState.punches[k];
 const keep=x=>({from:x.from,to:x.to,...(x.parts?.length?{parts:structuredClone(x.parts)}:{})});
 const reopen=!!p?.paid,still=p?.ok&&!reopen?{ok:p.ok}:{};
 const nx={...next,parts:[...(next.parts||[])]},run=p?.run;
 if(run&&nx.to){const x={run,parts:nx.parts};closeRun(x,who,date,nx.to);nx.parts=x.parts;}
 shiftState.punches[k]={...keep(nx),...(run&&!nx.to?{run}:{}),...still,edits:[...(p?.edits||[]),{t,by,prev:p?keep(p):null,next:keep(nx),why,...(reopen?{reopen:'paid'}:p?.ok?{approved:true}:{})}]};
 keepShifts();return shiftState.punches[k];
}
const mark=(p,t,by,kind,extra={})=>{p.edits=[...(p.edits||[]),{t,by,kind,...extra}];};
export function approvePunch(who,date,by,t){const p=punchOf(who,date);if(!p||!p.to||p.ok)return false;p.ok={t,by};mark(p,t,by,'approve');return true;}
export function payPunch(who,date,by,t){const p=punchOf(who,date);if(!p||!p.to||p.paid)return false;if(!p.ok)approvePunch(who,date,by,t);p.paid={t,by};mark(p,t,by,'paid');return true;}
// The next time to write in a record's history: never before its last entry.
export const nextStamp=(p,now)=>Math.max(now,...(p?.edits||[]).map(e=>e.t+6e4));
// Taking someone off the staff list keeps, with 勤怠 (kept KEEP_YEARS), the pay they had (all of it, with its days) and
// when they were taken off, so 集計レポート still counts the 人件費 of the days they worked
// (shiftState.former[id] = {name, pays, group, at, out}).
export function removeStaff(p,t){
 shiftState.former={...(shiftState.former||{}),[p.id]:withPay({name:p.name,pays:structuredClone(p.pays||[]),group:p.group,at:t,...(groupOff(p.group)?{out:true}:{})})};
 STAFF.splice(STAFF.indexOf(p),1);keepShifts();keepStaff();
}
// People no longer on the staff list whose work is still on record: their IDs (nameOf gives the name they had).
export const formerStaff=()=>[...new Set(Object.keys(shiftState.punches||{}).map(k=>k.split('|')[0]))].filter(id=>!STAFF.some(s=>s.id===id));
// Everyone taken off the staff list ({id, name}), with work on record or not: the numbers of the days before keep them. leftOn: the last
// day counted ('9999' for someone still on the list, or when the day is not known).
export const formerPeople=()=>[...new Set([...formerStaff(),...Object.keys(shiftState.former||{})])].filter(id=>!STAFF.some(s=>s.id===id)).map(id=>({id,name:nameOf(id)}));
export const leftOn=who=>{const id=idOf(who),at=STAFF.some(p=>p.id===id)?null:shiftState.former?.[id]?.at;return at==null?'9999':dayOf(at);};
export const goneName=id=>nameOf(id)+'（削除済み）';
export function punch(who,date,time){
 shiftState.punches=shiftState.punches||{};const k=dayKey(who,date),p=shiftState.punches[k];
 if(!p){shiftState.punches[k]={from:time,to:''};punchedIn(who,date,time);}else if(!p.to&&!p.ok){closeRun(p,who,date,time);p.to=time<p.from?p.from:time;}
 keepShifts();return shiftState.punches[k];
}
// 人件費 per hour on a day ('YYYY-MM-DD'): the person's pay that day with 年金（super）on top (costOn). 日当 and 月給 are worked
// out per hour at the full-time week of 38 hours over 5 days (Fair Work's National Employment Standards:
// https://www.fairwork.gov.au/employment-conditions/hours-of-work-breaks-and-rosters/hours-of-work ). 予約の作業時間 and the
// timers on a booking count with it (Jobber's Job costing: labour at the cost per hour).
export const hourlyCostOn=(who,day)=>{const p=costOn(who,day);return !p?0:p.how==='hour'?p.cost:p.how==='day'?p.cost/7.6:p.cost*12/52/38;};
// Timers (Jobber's Timesheets: 出勤 starts the General timer; a visit timer started on a booking stops it and counts the
// time on that booking; stopping it starts General again; only one timer runs at once. 管理者権限以上 starts and stops anyone's
// from the web. https://help.getjobber.com/en/articles/timesheets/ , https://help.getjobber.com/hc/en-us/articles/7447924360855 ).
// The timer running now on a day still open: run = {kind ('job' with no, or a type of PART_KINDS with the name it starts with),
// from}. None: 勤務. A stopped timer becomes a piece of the day (parts), so 勤怠, the CSV and the booking read the same record.
export const runOf=(who,date)=>{const p=punchOf(who,date);return p&&!p.to?p.run||null:null;};
function closeRun(p,who,date,at){
 const x=p.run;if(!x)return;delete p.run;
 if(at<=x.from)return;
 p.parts=[...(p.parts||[]),{kind:x.kind,from:x.from,to:at,...(x.kind==='job'?{no:x.no,rate:hourlyCostOn(who,date)}:{name:x.name})}].sort((a,b)=>a.from.localeCompare(b.from));
}
// The earliest a new timer may start: after the start of work, the pieces already recorded and the timer running.
export const timerFloor=(who,date)=>{const p=punchOf(who,date);if(!p)return '00:00';return [p.from,...(p.parts||[]).map(x=>x.to),p.run?.from||''].sort().at(-1);};
// Starts a timer at at ('HH:MM'): kind 'work' (勤務), 'job' (with the 受付番号 no) or a type. Starts the day's work when it has
// not started (as a timer started before clocking in does). null when the day's work is over.
export function startTimer(who,date,kind,no,at){
 shiftState.punches=shiftState.punches||{};const k=dayKey(who,date);let p=shiftState.punches[k];
 if(p?.to)return null;
 if(!p){p=shiftState.punches[k]={from:at,to:''};punchedIn(who,date,at);}
 closeRun(p,who,date,at);
 if(kind!=='work')p.run={kind,...(kind==='job'?{no}:{name:kindLabel(kind)}),from:at};
 keepShifts();return p;
}
// Puts a day's record back as it was (an operation taken back at once); nothing when it was changed since.
export function putPunch(who,date,was,now){
 const k=dayKey(who,date);if(JSON.stringify(shiftState.punches?.[k]||null)!==JSON.stringify(now))return false;
 if(was)shiftState.punches[k]=was;else delete shiftState.punches[k];keepShifts();return true;
}
export function stopTimer(who,date,at){const p=punchOf(who,date);if(!p||p.to||!p.run)return null;const x=p.run;closeRun(p,who,date,at<x.from?x.from:at);keepShifts();return x;}
// The time on a booking (受付番号 no) in the records: [{who (ID), date, from, to ('' while its timer runs), rate}].
export function jobTimes(no){
 const out=[];
 for(const [k,p] of Object.entries(shiftState.punches||{})){const [who,date]=k.split('|');
  for(const x of p.parts||[])if(x.kind==='job'&&x.no===no)out.push({who,date,from:x.from,to:x.to,rate:x.rate});
  if(!p.to&&p.run?.kind==='job'&&p.run.no===no)out.push({who,date,from:p.run.from,to:'',rate:null});}
 return out.sort((a,b)=>(a.date+a.from).localeCompare(b.date+b.from));
}
// The sample's clock: the sample's now (base, ms) goes on as real time passes from the first time this tab asked (kept in the
// tab, so a reload does not turn it back), never past 23:59 of that day. 出勤・退勤 and the timers read it.
const CLOCK='sukimakun-preview-clock-1';
let clockFrom=null;
const clockStart=()=>{if(clockFrom)return clockFrom;try{clockFrom=Number(sessionStorage.getItem(CLOCK))||0;}catch{/* none kept */}
 if(!clockFrom){clockFrom=Date.now();if(roughOn())try{sessionStorage.setItem(CLOCK,String(clockFrom));}catch{/* this load only */}}return clockFrom;};
// The same clock as ms, for what is written with a full time (the customer's notes, statements, files).
export const clockMs=base=>{const end=new Date(base).setHours(23,59,0,0);return Math.min(end,base+Math.max(0,Date.now()-clockStart()));};
export const clockHM=base=>{const d=new Date(base),m=Math.min(23*60+59,d.getHours()*60+d.getMinutes()+Math.max(0,Math.floor((Date.now()-clockStart())/6e4)));return pad(Math.floor(m/60))+':'+pad(m%60);};
// Days and hours worked between two dates ('YYYY-MM-DD'): the pressed times (実績) where there are
// any (less the unpaid breaks), otherwise the planned shift (予定), up to the sample's today; planned only after it.
// A day of 欠勤・無断欠勤 with no record is not worked; a 遅刻 day without one counts from the time they came (workShift).
// A day of paid 休暇 counts with its shift; one worked too, with the longer of the two (half a day worked, the rest 休暇), so no hour is
// counted twice. hours is not rounded: the money made from it is, once, at the end.
// came: only the days with a record, today's still open too, as 締め counts them. real: the hours on those records (稼働時間: the same
// number on 出退勤, 締め, 集計レポート and スタッフの成績).
export function workedBetween(who,from,to,today){
 let days=0,minutes=0,actual=0,came=0,real=0;
 const m=t=>+t.slice(0,2)*60+ +t.slice(3,5);
 for(const d=new Date(from+'T12:00');ymd(d)<=to;d.setDate(d.getDate()+1)){
  const date=ymd(d),p=punchOf(who,date),lv=paidLeaveOn(who,date),s=lv||workShift(who,date),plan=s?m(s.to)-m(s.from):0;if(p&&date<=today)came++;
  if(p&&p.to&&date<=today){const done=paidMinutes(p);days++;real+=done;minutes+=lv?Math.max(done,plan):done;actual++;}
  else if(s){days++;minutes+=plan;}
 }
 return {days,hours:minutes/60,actual,came,real:real/60};
}

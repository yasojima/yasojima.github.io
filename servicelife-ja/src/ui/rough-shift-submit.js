import {BELL} from './rough-bell-kinds.js';
import {markEdits,shiftState,keepShifts,STAFF,idOf,nameOf,defaultShift,usualShift,setWishRule,setLeaveRule,ownDay,leaveIdOn,ymd,soloStaff,decidedOn,dayKey,shiftOf,markOf,closedDay,payPeriodOf,payClose,pastCloses,wall} from './rough-staff.js';
import {goalGroups,goalState,goalOn,anyGoal} from './rough-goals.js';
import {groupPeople,siteGroup} from './rough-groups.js';
import {submits,patternAsks} from './rough-shift-rules.js';
import {pastLeaves} from './rough-staff-past.js';
import {NOW} from './rough-bookings-view.js';
import {dayText} from './rough-shift-days.js';
import {nowHM} from './rough-timers.js';
import {routeHash} from '../core/router.js';

// シフトの提出 (2026-12-13 本人): a business that turns it on in 設定 › 勤怠管理 has its staff hand in their shifts for each
// period (1・2・3週間 from a weekday, or a month: the pay period of 給与の締め日) by a deadline some days before it starts (ダイニー's 作成周期 and
// 締め切り「シフトの始まりの何日前」, Eitje's and Shiftbase's days before the period; 運用記録/20261213_シフトの提出の調査).
// The form starts filled with the person's 初期設定, so a person with nothing to change hands it in as it is. Late is still
// handed in, marked (Airシフト: handing in after the deadline is allowed); 管理者権限以上 puts one in for anyone and corrects it
// (弥生勤怠 Next: 管理者 enters the wishes of those who have not). Until 管理者 decides the period (予定を決める, the big ones'
// publish), the shifts are what was handed in, else the 初期設定, on every screen (shiftOf); after it, changes go through 休暇の申請.
// A one-person business has none of this (the one handing in is the one deciding).
export const EVERY=[['week','1週間分',1],['2week','2週間分',2],['3week','3週間分',3],['month','1か月分',0]];
const WEEK='日月火水木金土';
export const BEFORE_MAX=14;
// The time of the deadline (2026-12-23 本人): after the second reminder (15:00), every 30 minutes. A setting kept without one is 17:00.
export const CLOSE_AT='17:00';
export const CLOSE_TIMES=[...Array(16)].map((_,i)=>String(16+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00'));
const timeOf=s=>s.at||CLOSE_AT;
const dayAdd=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ymd(d);};
const gap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
export const submitSetting=()=>shiftState.submit||(shiftState.submit={on:false,every:'week',weekday:1,first:null,before:3,at:CLOSE_AT});
export const submitOn=()=>!soloStaff()&&!!submitSetting().on;
export const todayNow=()=>ymd(new Date(NOW));
// Periods of 2 or 3 weeks count from a first day (chosen in 設定; until then the Monday 2026-01-05 moved to the weekday chosen).
// One begun after another form (start) counts from its first day when that is the weekday chosen, so the first period is a whole one.
const anchorOf=s=>s.first||(s.start&&new Date(s.start+'T12:00').getDay()===s.weekday?s.start:dayAdd('2026-01-05',((s.weekday-1)%7+7)%7));
const plainPeriod=(date,s)=>{
 if(s.every==='month')return payPeriodOf(date,s.close,s.closes);
 const weeks=EVERY.find(([k])=>k===s.every)?.[2]||1,dow=new Date(date+'T12:00').getDay();
 let from=dayAdd(date,-((dow-s.weekday+7)%7));
 if(weeks>1){const n=Math.floor(gap(anchorOf(s),from)/7),off=((n%weeks)+weeks)%weeks;from=dayAdd(from,-7*off);}
 return [from,dayAdd(from,weeks*7-1)];
};
// The form of the periods (every・weekday・first・before・at, and 給与の締め日 for a month) changed in 設定 begins after the period being handed in, so what
// is handed in and what is decided keep their days: past = [{until, …the form before}], oldest first, each for the days before its until.
// The first period of a new form starts on its until, so it may be a short one. closes: the cutoffs before that one as they stood (pastClose), since a
// cutoff changed again before it begins takes the place of the one in pastClose, and the period handed in would be cut by days it never had.
const formOf=(s,close=payClose())=>({every:s.every,weekday:s.every==='month'?1:s.weekday,first:['2week','3week'].includes(s.every)?s.first||null:null,before:s.before,at:timeOf(s),close:s.every==='month'?close:0,closes:s.every==='month'?pastCloses():undefined});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const formAt=date=>{const s=submitSetting(),list=s.past||[],i=list.findIndex(x=>date<x.until);
 return i<0?{...formOf(s),start:list.at(-1)?.until}:{...list[i],start:list[i-1]?.until,end:dayAdd(list[i].until,-1)};};
// The period holding a day: [from, to] ('YYYY-MM-DD'). s: a form of its own, in place of the one kept.
export function periodOf(date,s){
 if(s)return plainPeriod(date,s);
 const f=formAt(date),[a,b]=plainPeriod(date,f);return [f.start>a?f.start:a,f.end<b?f.end:b];
}
// The day a form changed now begins: after the period being handed in, the days handed in (turned off since, too) and the days decided.
// null: nothing of these is ahead, so it begins with the first period to come.
export function formFrom(today=todayNow()){
 const subs=Object.values(shiftState.subs||{}).flatMap(l=>Object.values(l)).flatMap(x=>Object.keys(x.days||{}));
 const end=[submitOn()?openPeriod(today)?.to:'',...(shiftState.decided||[]).map(d=>d.to),...subs,...(submitSetting().past||[]).map(x=>dayAdd(x.until,-1))].filter(Boolean).sort().at(-1);
 return end>today?dayAdd(end,1):null;
}
// Runs a change of the setting (or of 給与の締め日), the form before it kept for the days up to formFrom. Changed again before the new one
// begins, only the new one is replaced; put back as it was, nothing is left of the change.
export function changeForm(change){
 const was=formOf(submitSetting()),from=formFrom();change();keepForm(was,from);keepShifts();
}
function keepForm(was,from){
 const s=submitSetting(),now=formOf(s);
 if(from&&!same(was,now)){const list=s.past||=[],last=list.at(-1);
  if(last?.until!==from)list.push({until:from,...was});else{const {until,...x}=last;if(same({...now,...x,at:timeOf(x)},now))list.pop();}}
}
// due, at: its deadline, when the setting is being turned on (the period may still be of the form before).
// The period handed in next with the setting x: the one now when its form is the same, else the first of the new form.
export function nextWith(x,today=todayNow()){
 if(x.on&&!submitSetting().on){const keep=JSON.stringify(submitSetting());putSubmit(x,today);const o=openPeriod(today),due=o&&deadlineOf(o.from),at=o&&closeAt(o.from);shiftState.submit=JSON.parse(keep);return o&&{...o,due,at};}
 const from=formFrom(today);
 if(same(formOf(x),formOf(submitSetting())))return openPeriod(today);
 if(from)return {from,to:plainPeriod(from,{...x,start:from})[1]};
 let [f,t]=plainPeriod(dayAdd(today,1),x);if(f<=today)[f,t]=plainPeriod(dayAdd(t,1),x);return {from:f,to:t};
}
// シフトの提出 saved in 設定. Turned on when the deadline of the period to hand in has gone by, it starts with the first period still in time (begin:
// its first day; the periods before it are not handed in).
function putSubmit(x,today){
 const s=submitSetting(),was=formOf(s),from=formFrom(today),on=x.on&&!s.on;Object.assign(s,x);keepForm(was,from);
 if(!on)return;
 delete s.begin;let o=openPeriod(today);for(let i=0;i<60&&o&&late(o.from,today);i++){s.begin=dayAdd(o.to,1);o=openPeriod(today);}
}
export function setSubmit(x,today=todayNow()){putSubmit(x,today);keepShifts();}
export const datesIn=(from,to)=>{const out=[];for(let d=from;d<=to;d=dayAdd(d,1))out.push(d);return out;};
// The deadline: a time (closeAt) of the day so many days before the period starts. Those who have not handed in are reminded twice on that
// day, at 9:00 and at 15:00 (2026-12-23 本人); 管理者 is told who is left once the deadline has passed.
export const deadlineOf=(from,s=formAt(from))=>dayAdd(from,-s.before);
export const closeAt=(from,s=formAt(from))=>timeOf(s);
export const REMIND_AT='09:00',REMIND_AGAIN='15:00';
// 「12月7日（月）17:00」 for the windows; the bell says 本日 with the time alone.
export const closeText=from=>dayText(deadlineOf(from))+closeAt(from).replace(/^0/,'');
export const decidedPeriod=from=>(shiftState.decided||[]).find(d=>d.from===from)||null;
const begins=()=>submitSetting().begin||'';
// The period handed in now: the first one starting after today that is not decided yet (late ones stay until decided).
export function openPeriod(today=todayNow()){
 let [f,t]=periodOf(dayAdd(today,1));if(f<=today)[f,t]=periodOf(dayAdd(t,1));
 for(let i=0;i<60;i++){const d=decidedOn(f);if(!d&&f>=begins())return {from:f,to:t};f=dayAdd(d?d.to:t,1);t=periodOf(f)[1];}
 return null;
}
// A day still in the open period (the days 休暇の申請 leaves to シフトの提出, so a day has one way to ask, not two).
// A time of a day that has not come yet ('HH:MM', past 24:00 the next day's).
export const notYet=(date,t)=>{const m=x=>+x.slice(0,2)*60+ +x.slice(3,5);return !!t&&m(t)>gap(date,todayNow())*1440+m(nowHM());};
export const inOpen=(date,today=todayNow())=>{if(!submitOn())return false;const o=openPeriod(today);return !!o&&o.from<=date&&date<=o.to;};
// A day of a period not decided yet (shown as a draft on 勤怠).
export const undecided=(date,today=todayNow())=>submitOn()&&date>today&&date>=begins()&&!decidedOn(date)&&periodOf(date)[0]>today;
export const subOf=(who,from)=>shiftState.subs?.[from]?.[idOf(who)]||null;
// What a person handed in that holds a day not decided yet (シフトの提出 turned off since, too): it is read until the period is decided.
export const wishSub=(who,date)=>{if(decidedOn(date))return null;const id=idOf(who);return Object.values(shiftState.subs||{}).map(l=>l[id]).find(s=>s?.days&&date in s.days)||null;};
// What they wished for the day: a shift, null (休み希望), or undefined (nothing handed in, or the company's day off).
export const wishOf=(who,date)=>closedDay(date)?undefined:wishSub(who,date)?.days[date];
setWishRule(wishOf);
// What a person handed in for a day, still said once the period is decided or the day changed: {day: the shift or null, off: 休み希望, note};
// null when nothing was. Their own words (mine) stand before what 管理者 put in for them.
export function handedOn(who,date){
 if(closedDay(date))return null;
 const id=idOf(who),done=decidedOn(date),has=s=>done&&s?.mine||s?.days||{},sub=Object.values(shiftState.subs||{}).map(l=>l[id]).find(s=>date in has(s));if(!sub)return null;
 const day=has(sub)[date];return {day,off:day===null&&(done?.off?.[id]?done.off[id].includes(date):!!defaultShift(who,date)),note:sub.note||''};
}
// 休み希望: a day off handed in where the 初期設定 has a shift (a day off anyway is only 休み).
export const wishedOff=(who,date)=>!ownDay(who,date)&&!leaveIdOn(who,date)&&wishOf(who,date)===null&&!!defaultShift(who,date);
// Past the deadline: its day and its time (at 17:00, handed in is late).
const late=(from,today,clock=nowHM())=>{const d=deadlineOf(from);return today>d||today===d&&clock>=closeAt(from);};
export const isLate=(from,today=todayNow())=>late(from,today);
// The state of a person's period: done (handed in), late (handed in after the deadline), proxy (put in by 管理者), wait (not yet,
// before the deadline), over (not yet, the deadline gone).
export function stateOf(who,from,today=todayNow()){
 const s=subOf(who,from);if(s)return s.by!==idOf(who)?'proxy':s.late?'late':'done';
 return late(from,today)?'over':'wait';
}
export const STATE={done:['提出済み','green'],late:['遅れて提出','orange'],proxy:['代わりに入力','grey'],wait:['未提出','orange'],over:['未提出','red']};
// Hands in (or corrects) one person's period. by: who did it (the person, or 管理者 for them). mine: the days as the person last handed them
// in, kept when 管理者 corrects them (askedOff reads it).
export function handIn(who,from,days,note,by,t,today=todayNow()){
 const id=idOf(who),list=(shiftState.subs||={})[from]||={},{mine,...was}=list[id]||{};
 const had='t' in was,own=idOf(by)===id?null:mine||(had&&[was,...(was.fixes||[])].some(x=>x.by===id)?was.days:null);
 list[id]=had?{...was,...(own?{mine:own}:{}),days,note,fixes:[...(was.fixes||[]),{t,by:idOf(by)}],...(idOf(by)===id?{late:was.late||late(from,today)}:{})}:{t,by:idOf(by),late:late(from,today),days,note};
 keepShifts();return list[id];
}
// 予定を決める: every person's days of the period as handed in, the others' as their 初期設定; kept, so a 初期設定 changed later
// leaves them as they are. The company's day off is not written into them: taken away later, the day is as handed in, or the 初期設定.
export function decide(from,to,by,t){
 const days={};for(const p of STAFF){const s=subOf(p.id,from),out=days[p.id]={};for(const d of datesIn(from,to))out[d]=s&&d in s.days?s.days[d]:usualShift(p.id,d);}
 const off=Object.fromEntries(STAFF.map(p=>[p.id,askedOff(p.id,from)]).filter(([,l])=>l.length));
 (shiftState.decided||=[]).push({from,to,at:t,by,days,off});keepShifts();
}
// The days off a person asked for in a period (休み希望: a day their 初期設定 has a shift).
const askedOff=(id,from)=>{const s=subOf(id,from),days=s?.mine||s?.days||{};return Object.keys(days).filter(d=>days[d]===null&&!!defaultShift(id,d)).sort();};
// The bell, to the person: a day off asked for that turned into 出勤 once the period is decided, or changed so after it (2026-12-23 本人).
// Nothing before that, as it may still change. One line a period, gone when the days are off again or have passed; a day answered on
// 休暇の申請 too is told there (declinedFor). It says no one's fault, and where to go on.
export function wishBellItems(me,role){
 if(soloStaff())return [];
 const id=idOf(me),today=todayNow(),no=declinedFor(me);
 return (shiftState.decided||[]).flatMap(p=>{
  const days=(p.off?.[id]||[]).filter(d=>shiftOf(id,d)&&!no.some(a=>a.from<=d&&d<=a.to)),next=days.find(d=>d>=today);if(!next)return [];
  return [{kind:BELL.wish,text:days.slice(0,3).map(dayText).join('・')+(days.length>3?' ほか'+(days.length-3)+'日':'')+'は、出勤になりました。難しい時は、管理者にご相談ください。',color:'grey',again:true,href:WEEK_HREF(role,id,next),id:'wish|'+p.from,level:days.length,guess:p.at}];});
}
export const people=()=>STAFF.map(p=>p.id);
// Those to hand in and not yet (the ones who hand in none, rough-shift-rules.js, are not waited for).
export const missing=(from,today=todayNow())=>people().filter(submits).filter(id=>['wait','over'].includes(stateOf(id,from,today)));
// Those asked to hand in, and how many of them have (the ones 管理者 put in for counted too): 勤怠管理's 「提出済み 3/20人」 and its list.
export const askedToSubmit=()=>people().filter(submits);
export const submittedCount=(from,today=todayNow())=>askedToSubmit().length-missing(from,today).length;
// The days handed in that are not as the 初期設定 (its days off and 休暇 are not asked for, so not counted).
export const changedDays=(who,from)=>{const s=subOf(who,from);if(!s?.days)return 0;const form=x=>x?x.from+x.to:'';
 return Object.keys(s.days).filter(d=>!closedDay(d)&&!leaveIdOn(who,d)&&form(s.days[d])!==form(defaultShift(who,d))).length;};
// Which of the two reminders of the deadline's day is on now: 0 none, 1 from 9:00, 2 from 15:00.
const reminderNow=(from,today=todayNow(),clock=nowHM())=>today!==deadlineOf(from)||clock<REMIND_AT?0:clock<REMIND_AGAIN?1:2;
const md=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();};
export const mdw=s=>md(s)+'（'+WEEK[new Date(s+'T12:00').getDay()]+'）';
export const periodShort=o=>md(o.from)+'〜'+md(o.to);
export const SUBMIT_HREF=(role,open)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',show:'submit',...(open?{open:'1'}:{})}));
// The bell's lines (no mail: the bell only; the phone app's notifications later). To the person who has not handed in, 管理者 too: on the
// deadline's day from 9:00, again from 15:00 (another line, so unread again though the first was opened), and in red once it has passed.
// id: the line's mark once opened (rough-bell-read.js: read, it stands in grey and is not counted); t: when it came.
export function shiftBellItems(me,role){
 if(!submitOn())return [];
 const today=todayNow(),o=openPeriod(today);if(!o)return [];
 const over=late(o.from,today),nth=over?0:reminderNow(o.from,today),out=[],meId=idOf(me),close=closeAt(o.from).replace(/^0/,''),closed=+new Date(deadlineOf(o.from)+'T'+closeAt(o.from));
 if((over||nth)&&STAFF.some(p=>p.id===meId)&&submits(meId)&&!subOf(meId,o.from))out.push(over
  ?{kind:BELL.submit.over,text:'締め切り（'+closeText(o.from)+'）を過ぎています。早めにご提出ください。',href:SUBMIT_HREF(role,true),late:true,id:'submit|'+o.from+'|'+meId+'|over',t:closed}
  :{kind:BELL.submit.due,text:'締め切りは本日'+close+'です。それまでにご提出をお願いいたします。',href:SUBMIT_HREF(role,true),id:'submit|'+o.from+'|'+meId+'|'+nth,t:+new Date(deadlineOf(o.from)+'T'+(nth===1?REMIND_AT:REMIND_AGAIN))});
 return out;
}
// To 管理者権限以上, once the deadline has passed: who is left, until all have handed in or the period is decided.
function leftItems(me,role){
 if(role!=='company_admin'||!submitOn())return [];
 const today=todayNow(),o=openPeriod(today);if(!o||!late(o.from,today))return [];
 const list=missing(o.from,today),rest=list.length-3;
 return !list.length?[]:[{kind:BELL.unsubmitted,text:'シフトの提出の締め切りを過ぎましたが、以下のスタッフが未提出のままです。',sub:list.slice(0,3).map(nameOf).join('、')+(rest>0?' ほか'+rest+'人':''),href:SUBMIT_HREF(role),late:true,again:true,id:'submit|'+o.from+'|'+idOf(me)+'|left',t:+new Date(deadlineOf(o.from)+'T'+closeAt(o.from))}];
}
// What 管理者権限以上 has to put right on 勤怠管理 (2026-12-23 本人): the days short of people, those who have not handed in and 打刻の修正
// asked for. In 対応が必要 (rough-chores.js), so on the dashboard and the bell alike until it is put right.
export const shiftChores=(me,role)=>[...shortBellItems(role),...leftItems(me,role),...fixAskItems(role)].map(x=>({...x,since:x.t,first:true,label:'勤怠管理で開く'}));
// 打刻の修正の申請 (2026-12-13 本人「打刻忘れの場合に関しては、申請できるようにした方がいい」「管理者権限以上の人がして、で、
// 時間だけ…直す」; freee勤怠管理Plus・ダイニー: the person asks with the times and a message, the manager approves or declines).
// {id, who, date, from, to, why, t, state: wait・ok・no・drop, by, byId, at, note}. Approving puts the times on the record by
// fixPunch, the reason going into its history; the person's own record is never changed by the person.
// The ones answered before (approved), so 勤怠の傾向 has the people who often forget to press.
const FIX_PAST=[['Kevin Doyle','2026-10-02'],['Kevin Doyle','2026-10-23'],['Kevin Doyle','2026-11-13'],['Liam Walker','2026-09-18'],['Liam Walker','2026-11-06'],['Jordan Rivera','2026-10-15']]
 .map(([n,date],i)=>({id:'P-'+(i+2),who:idOf(n),date,from:'08:00',to:'17:00',why:'退勤を押し忘れました。',t:+new Date(date+'T20:00'),state:'ok',by:'Alex Morgan',byId:idOf('Alex Morgan'),at:+new Date(date+'T21:00')}));
export const fixAsks=()=>shiftState.fixes||(shiftState.fixes=[{id:'P-1',who:idOf('Kevin Doyle'),date:'2026-12-04',from:'08:00',to:'17:05',
 why:'出勤を押し忘れて、現場に着いてから押しました。8時には倉庫に来ていました（Marcusさんと一緒）。',t:+new Date(2026,11,7,8,15),state:'wait'},
 {id:'P-8',who:idOf('Kevin Doyle'),date:'2026-12-03',from:'08:30',to:'15:00',why:'退勤を押すのが遅れました。15時には現場を出ていました。',t:+new Date(2026,11,3,18,0),state:'no',by:'Alex Morgan',byId:idOf('Alex Morgan'),at:+new Date(2026,11,4,10,0),seen:true},...FIX_PAST]);
export const fixAskOn=(who,date)=>fixAsks().find(f=>f.state==='wait'&&f.who===idOf(who)&&f.date===date)||null;
// The asks waiting for 管理者's answer, of every kind (2026-12-21 本人: 勤怠管理's 対応が必要 lists them together): 休暇の申請, 打刻の修正 and
// 初期設定の変更, of the people on the staff now. 対応が必要's number, its 承認 list and the bell's lines read this one list. Each id says its
// kind (K- 休暇, P- 打刻の修正, S- 初期設定の変更). {type, id, who, t, item}.
export const ASK_TYPES=[['leave','休暇'],['fix','打刻の修正'],['pattern','初期設定の変更']];
export function waitingAsks(){
 const on=who=>STAFF.some(p=>p.id===who);
 return [...asks().filter(a=>a.state==='wait'&&on(a.who)).map(a=>({type:'leave',id:a.id,who:a.who,t:a.t,item:a})),
  ...fixAsks().filter(f=>f.state==='wait'&&on(f.who)).map(f=>({type:'fix',id:f.id,who:f.who,t:f.t,item:f})),
  ...patternAsks().filter(a=>a.state==='wait'&&on(a.who)).map(a=>({type:'pattern',id:a.id,who:a.who,t:a.t,item:a}))];
}
// Kept one release for a page still holding the old bell (they now open 対応が必要).
export const FIX_HREF=(role,who,date)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',day:date,who,view:'done'}));
export const fixBellItems=()=>[];
// 管理者権限以上: 打刻の修正 waiting (shiftChores), and 初期設定の変更 (the bell's お知らせ), each opening its row on 勤怠管理's 対応が必要
// (休暇の申請 is told on 社内チャット's card).
// id: with what is asked, so an ask sent again or put right comes as a new line, unread.
const askLine=(id,t,...what)=>({id:['ask',id,t,JSON.stringify(what)].join('|'),t});
const asked=(role,type)=>role==='company_admin'&&!soloStaff()?waitingAsks().filter(x=>x.type===type):[];
const fixAskItems=role=>asked(role,'fix').map(({id,who,t,item})=>({kind:BELL.punchAsk,text:nameOf(who)+'さん：'+dayText(item.date)+' '+hm(item.from)+'–'+hm(item.to),href:ASKS_HREF(role,'',id),...askLine(id,t,item.date,item.from,item.to,item.note)}));
export const askBellItems=role=>asked(role,'pattern').map(({id,who,t,item})=>({kind:BELL.patternAsk,text:nameOf(who)+'さんが、シフトの初期設定の変更を申請しています',href:ASKS_HREF(role,'',id),...askLine(id,t,item)}));
// 人員の不足 (管理者権限以上, red): each day short within the days set, opening its week; in the words of the table's foot
// (目標・出勤・−○人). brief: with the day as tables write it, for the one line of the dashboard's 詳細.
export const shortBellItems=(role)=>role==='company_admin'?shortDays().map(x=>{const say='：'+x.label+' 目標 '+x.min+'人・出勤 '+x.count+'人（−'+(x.min-x.count)+'人）';return {kind:BELL.short,text:dayText(x.date)+say,brief:mdw(x.date)+say,href:WEEK_HREF(role,'',x.date),late:true,id:'short|'+x.date+'|'+x.g,level:x.min-x.count,guess:shortSince(x)};}):[];

// 人員の不足 (2026-12-13 本人「絶対に何人は必要だよっていうのが、各事業所によって…それを下回った場合…右上の鈴で通知」): the days
// short of their 目標人数 (rough-goals.js), from today to the days set ahead. Counted: the staff with a shift that day, 遅刻 counted,
// 当日欠勤・病欠・無断欠勤 not; 定休日・臨時休業 not warned.
export const NEED_DAYS=[1,2,3,5,7,14];
// The shift shown for a day (勤怠管理's table) is the one every screen reads.
export const plannedShift=(who,date)=>shiftOf(who,date);
// The time a person comes on a day: the shift shown, from the time they come when late; none on 当日欠勤・病欠・無断欠勤, or when
// they come after it ends. 勤怠管理's 出勤の人数 and hours, 予約スケジュール's 出勤◯人 and the bell's 人数が足りません all count by
// this one, so they say the same number.
const addMin=(t,n)=>{const m=Math.min(48*60,+t.slice(0,2)*60+ +t.slice(3,5)+n);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
export const cameShift=(who,date,today=todayNow())=>{const s=plannedShift(who,date,today),m=s?markOf(who,date):null;if(!m)return s;if(m.kind!=='late')return null;const from=addMin(s.from,m.min);return from<s.to?{...s,from}:null;};
export const groupOn=(date,g)=>groupPeople(g,date).filter(p=>cameShift(p.id,date)).length;
// 予約スケジュール's 出勤○人: the people who go out to the bookings (現場).
export const fieldOn=date=>groupOn(date,siteGroup().id);
// The groups short on a day: [{date, g, label, count, min}] ([] when none is short, the day is closed, or nothing is set).
export const shortOn=date=>{if(soloStaff()||closedDay(date))return [];
 return goalGroups().map(([g,label])=>({date,g,label,count:groupOn(date,g),min:goalOn(date,g)})).filter(x=>x.count<x.min);};
// When a day came to be short: the day came within the days watched (9:00), or a person was marked off it after that.
const shortSince=x=>Math.max(+new Date(dayAdd(x.date,-goalState().before)+'T'+REMIND_AT),...groupPeople(x.g,x.date).map(p=>markEdits(p.id,x.date).at(-1)?.t||0));
export const shortDays=(today=todayNow())=>soloStaff()||!anyGoal()?[]:[...Array(goalState().before+1)].flatMap((_,i)=>shortOn(dayAdd(today,i)));
// 休暇の申請 (time off asked for): {id, who (staff ID), from, to ('YYYY-MM-DD'), note, t, state: wait・ok・no・drop, by (name),
// byId, at, why (取り消しの理由, may be ''), seen (the person has opened the line about it on the bell)}. Kept with the shifts.
// Deputy's leave and Connecteam's time off (Jobber has none): 管理者 approves or declines (取り消し; Deputy, Homebase and
// Connecteam: Decline), with a note to the person on the decline (Deputy: the comment goes to the team member; Connecteam: the
// manager's note); the person takes back their own while it waits (取り下げ; Homebase: Cancel). 勤怠 shows them on its 申請 page.
// The kinds of 休暇 (Deputy's leave types; Homebase's time off types), the ones Australia's National Employment Standards name
// (https://www.fairwork.gov.au/leave ): a day off of the shift is not asked for (シフトの提出・初期設定・定休日, 2026-12-13 本人).
export const LEAVE_KINDS=[['annual','有給休暇'],['personal','病気・介護の休暇'],['compassionate','忌引きの休暇'],['long','長期勤続休暇'],['unpaid','無給の休暇']];
export const leaveKind=a=>(LEAVE_KINDS.find(([k])=>k===a?.kind)||LEAVE_KINDS[0])[1];
export const ASK_STATE={wait:['調整中','orange'],ok:['承認済み','green'],no:['取り消し','grey'],drop:['取り下げ','grey']};
// The samples (made again after 「見本を最初に戻す」): asks only for the week decided, as the next week is handed in (シフトの提出).
function seedAsks(){
 const alex=idOf('Alex Morgan');
 shiftState.asks=[
  {id:'K-1',who:idOf('Marcus Bell'),from:'2026-12-11',to:'2026-12-11',kind:'annual',note:'子どもの学校の行事のため',t:+new Date(2026,11,4,18,20),state:'ok',by:'Alex Morgan',byId:alex,at:+new Date(2026,11,5,9,10)},
  {id:'K-2',who:idOf('Kevin Doyle'),from:'2026-12-11',to:'2026-12-11',kind:'personal',note:'通院のため',t:+new Date(2026,11,6,20,5),state:'wait'},
  {id:'K-3',who:idOf('Priya Nair'),from:'2026-12-10',to:'2026-12-11',kind:'annual',note:'家族の用事',t:+new Date(2026,11,7,7,40),state:'wait'},
  {id:'K-4',who:idOf('Jordan Rivera'),from:'2026-12-09',to:'2026-12-09',kind:'annual',note:'私用のため',t:+new Date(2026,11,3,12,0),state:'no',by:'Alex Morgan',byId:alex,at:+new Date(2026,11,4,9,30),why:'この日は月末の締めの作業があるため、別の日でお願いします。',seen:false},
  ...pastLeaves().map(({name,...a})=>({...a,who:idOf(name),note:'',t:+new Date(a.from+'T09:00')-14*864e5,state:'ok',by:'Alex Morgan',byId:alex,at:+new Date(a.from+'T09:00')-13*864e5}))];
 const k=dayKey('Marcus Bell','2026-12-11');if(shiftState.days[k]?.off)shiftState.days[k].leave='K-1';
 return shiftState.asks;
}
export const asks=()=>shiftState.asks||seedAsks();
setLeaveRule((id,date)=>asks().filter(a=>a.state==='ok'&&a.who===id&&a.from<=date&&date<=a.to));
export const askById=id=>asks().find(a=>a.id===id)||null;
export const askOn=(who,date)=>asks().find(a=>a.state==='wait'&&a.who===idOf(who)&&a.from<=date&&date<=a.to)||null;
// The days of a 休暇: short in the chat's cards and the CSV; as every window, notice and bell line of 勤怠 says a day (12月11日（金）).
export const askDays=a=>a.from===a.to?mdw(a.from):mdw(a.from)+'〜'+mdw(a.to);
export const askDates=a=>a.from===a.to?dayText(a.from):dayText(a.from)+'〜'+dayText(a.to);
// The days of an ask the person was to work (the others are off anyway).
export const askWork=a=>datesIn(a.from,a.to).filter(d=>shiftOf(a.who,d));
// 勤怠管理's 対応が必要 (show=asks; 担当スタッフ's 申請): id, the ask's row, shown and marked (one answered: 管理者権限以上 see it in 履歴).
export const ASKS_HREF=(role,list='',id='')=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',show:'asks',...(id?{id}:{})}));
// The list an ask is on (its state; one taken back is on none, so the page opens on 調整中).
export const listOf=a=>['wait','ok','no'].includes(a.state)?a.state:'wait';
// 「チャットで相談」 (rough-chores.js leaveChatHref) talks with the other person: 管理者, the person who asked; the person who
// asked, whoever answered it.
export const askOther=(a,me)=>idOf(me)===a.who?a.byId||(a.by?idOf(a.by):''):a.who;
// The person's asks declined: a line each on their bell (お知らせ), in grey once opened (seen), a month long.
export const declinedFor=me=>soloStaff()?[]:asks().filter(a=>a.state==='no'&&a.who===idOf(me));
export const markSeen=(a,on=true)=>{if(!!a.seen===on)return;a.seen=on;keepShifts();};

// 社内チャット's cards of 勤怠 (rough-chat-cards.js), so the one reading knows which thing is meant without asking (2026-12-13 本人
// 「受け手が聞き直さなくても、なるほどね、この件ね」): a day of a person (id 'U-0003|2026-12-08': their shift that day) or a period
// handed in (id 'U-0003|2026-12-14~2026-12-20'). Opening one shows that day on the week, or the period on the 申請 page.
const hm=t=>wall(t).replace(/^0/,'');
export const shiftText=s=>s?hm(s.from)+'–'+hm(s.to):'休み';
export function shiftRef(id){
 const [who,when]=String(id).split('|');if(!who||!when||!STAFF.some(p=>p.id===who)&&!shiftState.former?.[who])return null;
 if(when.includes('~')){const [from,to]=when.split('~');return {who,from,to,period:true,sub:subOf(who,from)};}
 return {who,date:when,shift:shiftOf(who,when)};
}
export const WEEK_HREF=(role,who,date)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',day:date,who}));
// 「用事を貼る」 adds one's own: the asks waiting and the ones answered for days to come, the period to hand in, and the next 7 days.
export function shiftPicks(me,today=todayNow()){
 if(soloStaff()||!STAFF.some(p=>p.id===idOf(me)))return [];
 const id=idOf(me),out=[];
 for(const a of asks())if(a.who===id&&(a.state==='wait'||['ok','no'].includes(a.state)&&a.to>=today))out.push({kind:'休暇の申請',text:askDays(a)+'・'+ASK_STATE[a.state][0],ref:{type:'leave',id:a.id}});
 const o=submitOn()&&submits(id)?openPeriod(today):null;
 if(o)out.push({kind:'シフトの提出',text:periodShort(o)+'・'+(subOf(id,o.from)?'提出済み':'未提出'),ref:{type:'shift',id:id+'|'+o.from+'~'+o.to}});
 for(const d of datesIn(dayAdd(today,1),dayAdd(today,7)))out.push({kind:'シフト',text:mdw(d)+' '+shiftText(shiftOf(id,d)),ref:{type:'shift',id:id+'|'+d}});
 return out;
}

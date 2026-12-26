import {headInfo} from './rough-head.js';
import {BELL,pressing,STATE} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {toast,clipText,roughDialog,closedOn,withTip,infoTip,takesUpfront} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as bookings from './rough-bookings-view.js';
import {sampleBookings,needsAction,statusOf,whoOn,teamOf,NOW,lengthOf,scheduleDrop,unassignBooking,isArchived} from './rough-bookings-view.js';
import {STAFF,TEAMS,workShift,awayAt,AWAY_WORD,soloStaff,staffColor,wall,plus24,isOvernight,clockMs,ymd as dayOf} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {routeHash} from '../core/router.js';
import {fieldOn} from './rough-shift-submit.js';
import {onSite,groupPeople,siteGroup} from './rough-groups.js';
import {pickPeriod} from './rough-day-picker.js';
import {stepButtons,periodButton} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {periodTitle} from './rough-period.js';
import {openBeside} from './rough-beside.js';
import {filterChip} from './rough-filter-chip.js';
import {keepOnLeave} from './rough-form-page.js';
import {columnEdge} from './rough-edge.js';
import {workNow} from './rough-visits.js';
import {openVisit,faces,spanText} from './rough-visit-card.js';
import {newWindow} from './rough-new-booking.js';
import {KINDS,hiddenKinds,keepHidden,itemsBetween,itemLine,itemCard,openItem,moveItem,canMove} from './rough-cal-items.js';

// A person's day not worked, in the words of 勤怠管理 (当日欠勤・無断欠勤・休暇・休み).
const awayWord=(who,date)=>AWAY_WORD[awayAt(who,date)?.kind]||'休み';
// 予約スケジュール: the same bookings as 予約一覧, by month, by week (a column per day) or by day (a column per person, 割り当て未確定
// first), with the hours down the left, as Jobber's schedule (2026-12-16 本人: what each booking is must be plain from its card, as
// Jobber shows it). A card carries the time, the customer, the address, who goes with the vehicle, and the state, on a light ground of the
// colour of who goes (Jobber's calendar colours), the time and the name strong and the rest quiet; pressed, it opens the whole summary beside it (rough-visit-card.js, Jobber's
// pop-up), and 予約を開く goes to the booking. White is the business hours, outside them muted, as in Jobber.
// The office drags a booking to change its date and time (by day also who goes; by month the date only, keeping the time), pulls
// its lower edge to change its length, and puts it back on 日時未確定の予約 to take its date off. Every drop opens 予約一覧's own
// dialog, filled in, so the same checks and mails apply. 担当 and 状態 narrow what is shown (Jobber's Team and Status filters).
// 満了 stops new bookings from the booking form for a day, a morning/afternoon or an hour of the business hours; the bookings
// already made stay. A day off (定休日・臨時休業 in 設定 › 会社情報) wins over 満了 and cannot be made 満了.
// An empty time pressed makes a booking, a タスク or a 社内の予定 there (Jobber: press the schedule to create). What has no time that day
// (Jobber's Anytime) is at the top of the day; tasks, events and reminders come from rough-cal-items.js.
// The time runs from an hour before 営業時間 opens to an hour after it closes (more only when a visit shown lies outside).
const STORE='sukimakun-preview-full-1';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const hm=h=>Math.floor(h)+':'+pad(Math.round(h%1*60));
const FULL_FIRST=['2026-12-12|13','2026-12-12|14','2026-12-12|15','2026-12-12|16','2026-12-12|17','2026-12-12|18'];
const full=new Set((()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||FULL_FIRST;}catch{return [];}})());
const keepFull=()=>{try{sessionStorage.setItem(STORE,JSON.stringify([...full]));}catch{/* kept until reload */}};
// 「見本を最初に戻す」 (rough-sample-reset): 満了 starts again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}full.clear();for(const k of FULL_FIRST)full.add(k);});
const STATE_CLASS={offered:'is-waiting',unpaid:'is-waiting',fixed:'is-done',done:'is-finished'};
const STATE_TEXT={offered:STATE.offered,unpaid:STATE.unpaid,fixed:STATE.fixed,done:STATE.done};
const involves=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
const STEP=30;
const DRAGGABLE=new Set(['offered','unpaid','fixed']);
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
// In the month view a week is at least MONTH_ROW high and grows with its visits, so none is hidden (Jobber's month view).
const MONTH_ROW=76;
// The head of a column, the hours' column, one hour, and the narrowest column of a day and of a person (its name in full) and the
// narrowest card where visits overlap: the columns then go on sideways.
const HEAD_WEEK=44,ANY_H=22,ANY_ROWS=2,TIME_W=44,HOUR_H=80,DAY_MIN=118,WHO_MIN=140,CARD_MIN=108;
const BOX_MIN=360;
// 日時未確定の予約: the narrowest (under SIDE_SLIM 希望 stands on a line of its own, so the dates are not cut), the widest, and the room always left to the table.
const SIDE_MIN=150,SIDE_SLIM=196,SIDE_MAX=420,TABLE_MIN=420;
// 重ねて表示: how far a card laid over another stands to its right.
const LAP_STEP=14;
// 土日を隠す (Jobber: Hide weekends), kept on this device.
const WEEKEND='sukimakun-cal-no-weekend';
const noWeekend=()=>{try{return localStorage.getItem(WEEKEND)==='1';}catch{return false;}};
const keepWeekend=off=>{try{off?localStorage.setItem(WEEKEND,'1'):localStorage.removeItem(WEEKEND);}catch{/* kept until reload */}};
// How 日 lies (people across, or down with the hours across) and how visits at the same time are put (side by side, or laid over each
// other), and the order of 日時未確定の予約 (Jobber's day layout, appointment layout and unscheduled sort), kept on this device.
const LOOK='sukimakun-cal-look',lookOf=()=>{try{return {day:'',lap:'',sort:'old',...JSON.parse(localStorage.getItem(LOOK)||'{}')};}catch{return {day:'',lap:'',sort:'old'};}};
const keepLook=x=>{try{localStorage.setItem(LOOK,JSON.stringify(x));}catch{/* kept until reload */}};
const SORTS=[['old','受付の古い順',(a,b)=>a.got-b.got],['new','受付の新しい順',(a,b)=>b.got-a.got],['wish','希望の日が近い順',(a,b)=>(firstWish(a)||'9').localeCompare(firstWish(b)||'9')||a.got-b.got],['name','お客様の名前順',(a,b)=>a.name.localeCompare(b.name)]];
const firstWish=b=>(b.slots||[]).map(x=>x.at).sort()[0];
const anytime=v=>!v.whole&&v.at.slice(11,16)==='00:00';
// Past midnight, it is cut at 0:00 as in Google Calendar: the rest (whole: the visit itself) stands on the day after. Counted once, on its first day.
const untilNext=v=>{const over=anytime(v)?0:hourOf(v)+v.len-24;if(over<=0)return [v];const d=new Date(v.at.slice(0,10)+'T12:00');d.setDate(d.getDate()+1);return [v,{...v,at:ymd(d)+'T00:00',len:over,whole:v}];};
// A visit of a 定期 still to be made: shown and counted as a booking, with nothing on it to do or to move.
const PLANNED='定期の予定';
const isCounted=v=>v.b&&!v.survey&&!v.whole;
// By day with the hours across: the people's column, an hour's width and a row's height.
const ROW_WHO=150,HOUR_W=104,ROW_H=72;
const isWeekend=d=>[0,6].includes(d.getDay());
// 営業時間 of 設定 › 会社情報, read through the module as 集計 does (whole hours; a half hour counts as the hour it starts).
const hoursOf=()=>{const h=settings.businessHours?.()||{start:'09:00',end:'18:00'},at=t=>+String(t).slice(0,2)+(+String(t).slice(3,5)||0)/60;
 const open=Math.floor(at(h.start)),close=Math.ceil(at(h.end));return close>open&&open>=0?{open,close}:{open:9,close:18};};
// For finding a time (rough-free-times.js): the business hours.
export const openHours=()=>{const h=settings.businessHours(),at=t=>+t.slice(0,2)+t.slice(3,5)/60,open=at(h.start),close=at(h.end);return close>open?{open,close}:{open:9,close:18};};
// 満了 by number (設定 › 会社情報 「同じ時間帯に受ける予約」, 2026-12-26 本人): a visit takes its hours and 「作業完了から次の予約まで」 after them, and the time
// where that many of them meet is full. Every screen and スキマくんAI ask here, so the answer is one. Counted: a day the vendor has fixed
// (its booking waits for the payment, is fixed or done), the added days agreed to, and a 下見. Not counted: a wish, a day waiting for the
// customer's answer, a booking called off, and a visit of no hour (時間未定). Counted too: the visits of a 定期 still to be made (plannedVisits). Read afresh each time, so nothing has to be told of a change.
// On the day itself 到着 and 作業を完了 decide (2026-12-26 本人, as a hotel's check-in and check-out). Not arrived past its start: taken to the
// day's closing. From 到着: the time of the work from then on. Past its end without 作業を完了: to now. From 作業を完了 on it is that time.
// Each day of several has its own (dayDone).
// The end is given to the 10 minutes below when it is under 5 past them (12:52 → 12:50), never to before the work ends (endsAt); startsOn
// takes the rest up (11:28 → 11:30). Done here, so no screen calls the time offered full.
const endsAt=(done,gap)=>{const t=Math.round(done*60+gap),down=t-t%10;return (t%10<5&&down>=Math.round(done*60)?down:t)/60;};
const dayOn=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return ymd(d);};
const onDay=(date,t)=>{const d=new Date(t);return Math.round((new Date(ymd(d)+'T12:00')-new Date(date+'T12:00'))/864e5)*24+d.getHours()+d.getMinutes()/60;};
function takenOn(date,except=''){
 const {gap}=settings.intake(),now=clockMs(NOW),today=ymd(new Date(now)),out=[],near=new Set([dayOn(date,-1),date]);
 for(const b of sampleBookings()){
  if(b.status==='cancelled'||b.no===except)continue;
  const s=statusOf(b),visits=[...(b.at&&['unpaid','fixed','done'].includes(s)?[[b.at,lengthOf(b)]]:[]),...(s==='pick'?[]:(b.extra||[]).filter(x=>x.ok).map(x=>[x.at,lengthOf(b)]))].filter(([at])=>at.slice(11,16)!=='00:00');
  // Finished on a day before (earlier than booked): the days left are free.
  for(const [at,len] of visits){const end=bookings.dayDone(b,at)||b.fieldDone;if(near.has(at.slice(0,10))&&!(end&&ymd(new Date(end.t))<at.slice(0,10))){
   // Of two visits on one day, 到着 and 作業を完了 are of the one that starts nearest.
   const mine=t=>ymd(new Date(t))===at.slice(0,10)&&!visits.some(([o])=>o!==at&&o.slice(0,10)===at.slice(0,10)&&Math.abs(new Date(o)-t)<Math.abs(new Date(at)-t));
   const from=onDay(date,at),here=(b.arrived||[]).map(x=>x.t).filter(mine).sort((p,q)=>p-q)[0],done=end&&(end!==b.fieldDone?ymd(new Date(end.t))===at.slice(0,10):mine(end.t))?onDay(date,end.t):null;
   const live=at.slice(0,10)===today&&s!=='done'&&!end,t=onDay(date,now);let to=done??(here?onDay(date,here):from)+len;
   if(live&&!here&&t>=from)to=Math.max(endsAt(to,gap),onDay(date,new Date(today+'T00:00'))+hoursOf().close);
   else to=endsAt(live&&here&&t>to?t:to,gap);
   if(to>from)out.push([from,to]);}}
  if(b.survey&&near.has(b.survey.at.slice(0,10))&&b.survey.at.slice(11,16)!=='00:00'){const from=onDay(date,b.survey.at);out.push([from,endsAt(from+(b.survey.len||1),gap)]);}
 }
 for(const x of bookings.plannedVisits(dayOn(date,-1),date))if(x.at.slice(11,16)!=='00:00'){const from=onDay(date,x.at);out.push([from,endsAt(from+x.len,gap)]);}
 return out;
}
const joined=list=>{const out=[];for(const [a,z] of list.sort((p,q)=>p[0]-q[0])){const x=out.at(-1);if(x&&a<=x[1]+1e-6)x[1]=Math.max(x[1],z);else out.push([a,z]);}return out;};
// Where the number is reached on a day, as [from, to] in hours. except: a booking left out (moved, it does not stand in its own way).
const reached=(date,except)=>{const list=takenOn(date,except),{limit}=settings.intake(),cuts=[...new Set(list.flat())].sort((p,q)=>p-q);
 return joined(cuts.slice(0,-1).map((a,i)=>[a,cuts[i+1]]).filter(([a,z])=>list.filter(x=>x[0]<=a&&x[1]>=z).length>=limit));};
// The hours stopped by hand and by the number, inside 営業時間.
const inHours=list=>{const {open,close}=hoursOf();return list.map(([a,z])=>[Math.max(a,open),Math.min(z,close)]).filter(([a,z])=>z-a>1e-6);};
const byHand=date=>inHours([...Array(24).keys()].filter(h=>full.has(date+'|'+h)).map(h=>[h,h+1])),byNumber=(date,except)=>inHours(reached(date,except));
const fullOn=date=>joined([...byHand(date),...byNumber(date)]);
// The full times a job of from..to runs into, joined. By hand only the job itself counts; by number the time after it too. except: its own number.
export const fullsAt=(date,from,to,except='')=>{const meets=(list,end)=>list.filter(([a,z])=>a<end-1e-6&&z>from+1e-6);
 const hit=[...meets(byHand(date),to),...meets(byNumber(date,except),to+settings.intake().gap/60)];return hit.length?joined([...byHand(date),...byNumber(date,except)]).filter(([a,z])=>hit.some(x=>x[0]>=a-1e-6&&x[1]<=z+1e-6)):[];};
export const fullIn=(date,from,to,except='')=>fullsAt(date,from,to,except).length>0;
// The times the booking form offers for a job of len hours: every 「予約フォームの時刻の間隔」 from the opening, and the first one
// after the bookings before it, to 10 minutes; not past, done by the closing. A day off is the caller's.
// One taken up to its 10 minutes is left out when a time of the interval between is free: 11:15, not 11:15 and 11:20.
// 「予約を受ける最短の日」 (Jobber's Earliest availability, https://help.getjobber.com/en/articles/online-booking/ ): the first day the form gives,
// so many days of business after today, the days off not counted. The form's own rule: 満了 and what the vendor sets by hand do not ask it.
export const firstOnForm=()=>{let date=ymd(new Date(clockMs(NOW))),left=settings.intake().lead;for(let i=0;left>0&&i<400;i++){date=dayOn(date,1);if(!closedOn(new Date(date+'T12:00')))left--;}return date;};
export const startsOn=(date,len)=>{if(date<firstOnForm())return [];const {open,close}=openHours(),{step}=settings.intake(),now=onDay(date,clockMs(NOW)),at=new Set(),free=m=>{const h=m/60;return h>=open&&h>now&&h+len<=close+1e-6&&!fullIn(date,h,h+len);};
 for(let m=open*60;m<close*60;m+=step)if(free(Math.round(m)))at.add(Math.round(m));const every=[...at];
 for(const [,z] of byNumber(date)){const end=Math.round(z*60),m=Math.ceil(end/10)*10;if(free(m)&&!every.some(g=>g>=end&&g<m))at.add(m);}
 return [...at].sort((p,q)=>p-q).map(m=>m/60);};
const hourOf=v=>+v.at.slice(11,13)+(+v.at.slice(14,16))/60;
const dayLabel=d=>(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';
const wishText=at=>{const d=new Date(at.slice(0,10)+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+at.slice(11,16).replace(/^0/,'');};

const HEAD_TIP=()=>'いつ・誰が・どこへ行くかを見て、日時と担当を決める画面です。\n予約一覧と同じ予約が出ます。\n\n・左：日時未確定の予約\n・右：日時が確定した予約'+(vendorSetting('recurring')==='on'?'\n・定期の予定：定期のお客様の、これから来る回':'')+'\n\nふだんは、左の予約を右の表へ置いて、日時を確定します。\nカードを押すと、予約の要約が開きます。';
// 日時未確定の予約: how one is given its date. What follows a wished time is as the vendor is paid (支払いの時期).
const sideTip=n=>(n?'今は、日時未確定の予約が'+n+'件あります。':'今は、日時未確定の予約はありません。\n新しい予約が入ると、ここに並びます。')+'\n\n① 予約をつかんで、右の表へ運びます。\n週と日の表では、オレンジの枠がお客様の希望の日時です。\n② 置きたい日時で離します。\n③ 開いた小窓で確かめて、右下の緑のボタンを押します。\n\n・希望の日時に置いた時：'+(takesUpfront()?'お客様の支払いを待ちます。':'予約が確定します。')+'\n・違う日時に置いた時：お客様の返事を待ちます。\n\nお客様へのメールは、10分後に送ります。';
// まとめて変更, while choosing.
const pickTip=()=>'今は、変える予約を選んでいます。\n\n① 変える予約を、カレンダーで押します。\nもう一度押すと、外れます。\n② 下の「変更」を押します。\n③ 開いた小窓で、'+(soloStaff()?'日付':'日付と担当')+'を決めて、「変更」を押します。\n\n選んだ予約が、まとめて変わります。\n変えられない予約は、そのまま残り、理由が出ます。\n\n「やめる」を押すと、何も変わりません。';
// What is shown (月・週・日, the day, the week's first day, 担当 and 状態) is kept on this entry of the browser's history, not in the address, as
// 予約一覧 and 経費 do: 戻る and a reload come back to it, while the left menu and links start a new entry and open as before.
const HIST='sukimakunCalendar';
const OWN_TIP='自分が行く予約を、日と時間ごとに見る画面です。\n\nカードを押すと、住所や電話番号が見られます。\n\n現場に着いたら、予約を開いて「到着」を押します。\n押すまで、その予約の分は、その日の次の予約を受けません。';
export function roughCalendarView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-cal'});
 const from0=query.get('date')?new Date(query.get('date')+'T12:00'):new Date(NOW);
 let start=monday(from0),day=new Date(from0),view=['day','month'].includes(query.get('view'))?query.get('view'):'week',dragging=null,onlyWho=new Set(),onlyState=new Set(),picked=null,hideEnds=noWeekend(),look=lookOf(),hide=hiddenKinds();
 // The rows shown (first:00 to last:00), their height, and the hours the booking form offers (営業時間).
 let first=8,last=19,row=HOUR_H,bookHours=[9,10,11,12,13,14,15,16,17],painted='',shownWeek='',pulled=false;
 day.setHours(12,0,0,0);
 const kept=history.state?.[HIST];
 if(kept){view=kept.view;day=new Date(kept.day+'T12:00');start=new Date(kept.start+'T12:00');}
 // The address without the assistant's mark, which goes once it is open: on another one (leaving this screen) nothing is written.
 const address=()=>{const [path,q]=location.hash.split('?'),rest=new URLSearchParams(q);rest.delete('ai');return path+'?'+rest;},here=address();
 const keepShown=()=>{if(node.isConnected&&address()===here)history.replaceState({...history.state,[HIST]:{view,day:ymd(day),start:ymd(start),who:[...onlyWho],state:[...onlyState]}},'');};
 // Leaving with a window open is asked about first (rough-settings-view.js), and that clears the mark: 「いいえ」 stays here, so it is written again.
 const stayed=()=>setTimeout(keepShown,50);addEventListener('popstate',stayed);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('span',{class:'rough-cal-title'}),side=el('aside',{class:'rough-cal-side',id:'rough-cal-side','aria-label':'日時未確定の予約'});
 const scroller=el('div',{class:'rough-cal-scroll'},grid);
 // More days (or people) to the right: a soft shade at the edge, as the last column is not cut.
 const body=el('div',{class:'rough-cal-body'},side,scroller),shade=()=>body.classList.toggle('has-more',scroller.scrollLeft+scroller.clientWidth<scroller.scrollWidth-2);
 scroller.addEventListener('scroll',shade,{passive:true});
 const sideCount=el('span',{class:'rough-cal-count'}),sideInfo=el('span',{class:'rough-cal-sideinfo'});
 const setLook=x=>{look={...look,...x};keepLook(look);shownWeek='';paint();};
 const sortBtn=button('⇅',()=>bookings.openMenu('日時未確定の予約の並び',SORTS.map(([k,text])=>({text,check:look.sort===k,fn:()=>setLook({sort:k})})),sortBtn),{class:'rough-cal-sort','aria-label':'日時未確定の予約の並び','aria-haspopup':'menu','aria-expanded':'false',title:'並び順'});
 const sideHead=el('h2',{class:'rough-cal-sidebtn'},el('span',{class:'rough-cal-sidename',text:'日時未確定の予約'}),sideInfo,sideCount,sortBtn);
 const legend=el('div',{class:'rough-cal-legend'});
 const ghost=el('div',{class:'rough-cal-ghost',hidden:true});
 // The shown range is also the button that opens a month under it to pick a day from (rough-topbar.js and rough-day-picker.js, shared with
 // 勤怠管理). The month lines up with the left of what holds the button, so it has a place of its own in the row.
 const titleBtn=periodButton(title,()=>pickDate()),titleSlot=el('span',{class:'rough-cal-when'},titleBtn);
 const rows=()=>[...Array(last-first).keys()].map(i=>first+i);
 // Visits on a date: the booked time and the dates added (日時を追加) the customer agreed to, and a 下見 (the
 // booking's b.survey, set in 予約一覧) on its own day and length.
 function visits(){
  const out=[];
  for(const b of sampleBookings()){
   if(b.status==='cancelled')continue;
   if(b.survey&&(office||involves(b.survey.staff,me)))out.push({b,at:b.survey.at,staff:b.survey.staff,car:'',first:true,survey:true,len:b.survey.len||1});
   if(statusOf(b)==='pick'||!b.at)continue;
   // Each date by who goes on it (a two-day job can have another person on the second day), as visitsOfDay of rough-visits.js.
   if(office||involves(b.staff,me))out.push({b,at:b.at,staff:b.staff,car:b.car,first:true,len:lengthOf(b)});
   if(Array.isArray(b.extra))for(const x of b.extra.filter(x=>x.ok&&(office||involves(x.staff,me))))out.push({b,at:x.at,staff:x.staff,car:b.car,first:false,len:lengthOf(b)});
  }
  const at=n=>{const d=new Date(view==='week'?start:day);d.setDate(d.getDate()+n);return ymd(d);};
  for(const x of bookings.plannedVisits(at(-45),at(45)))if(office||involves(x.staff,me))out.push({...x,first:true,planned:true});
  return out.filter(isShown);
 }
 // Tasks, events and reminders around what is shown; 状態 is of bookings, so with one chosen they step aside.
 function things(){
  if(onlyState.size||picked)return [];
  const at=n=>{const d=new Date(view==='week'?start:day);d.setDate(d.getDate()+n);return ymd(d);};
  return itemsBetween(at(-45),at(45),{me,role,hide}).filter(v=>!onlyWho.size||v.item.type==='event'||[...onlyWho].some(w=>w?v.staff===w||(teamOf(w)||[]).includes(v.staff):!v.staff));
 }
 // 担当 and 状態 chosen above. A person also shows the visits of their teams; a 下見 is a state of its own.
 const stateOf=v=>v.survey?'survey':v.planned?'planned':statusOf(v.b);
 const isShown=v=>(!onlyWho.size||[...onlyWho].some(w=>w?v.staff===w||involves(v.staff,w):!v.staff))&&(!onlyState.size||onlyState.has(stateOf(v))||onlyState.has('need')&&office&&!v.planned&&needsAction().some(n=>n.b===v.b));
 // 営業時間 with an hour either side; a visit shown outside that adds rows for this week (or day) only, so none is hidden.
 function rowsFor(list){
  const {open,close}=hoursOf();bookHours=[...Array(close-open).keys()].map(i=>open+i);
  first=Math.max(0,open-1);last=Math.min(24,close+1);
  for(const v of list){const f=hourOf(v);first=Math.min(first,Math.floor(f));last=Math.min(24,Math.max(last,Math.ceil(f+v.len)));}
 }
 // The page's own height (the 画面サイズ preview box when it is on), so the table ends at the bottom of the first screen.
 function screen(){
  const root=document.documentElement,app=document.getElementById('app');
  if(root.classList.contains('vp-sim')&&app){const cs=getComputedStyle(root);return {h:parseFloat(cs.getPropertyValue('--vp-height'))||innerHeight,scale:parseFloat(cs.getPropertyValue('--vp-scale'))||1,top:app.getBoundingClientRect().top,scrolled:app.scrollTop};}
  return {h:innerHeight,scale:1,top:0,scrolled:scrollY};
 }
 // The box's height: from where it starts to the key of the colours under it (measured, as it may take two lines), 8px above the bottom.
 function fitBox(){
  if(!node.isConnected)return 503;
  const s=screen(),top=(scroller.getBoundingClientRect().top-s.top)/s.scale+s.scrolled;
  let h=Math.max(BOX_MIN,Math.floor(s.h-top-16-legend.offsetHeight));scroller.style.height=side.style.height=h+'px';
  const over=(node.getBoundingClientRect().bottom-s.top)/s.scale+s.scrolled-s.h;if(over>0&&h>BOX_MIN){h=Math.max(BOX_MIN,h-over);scroller.style.height=side.style.height=h+'px';}
  return h;
 }
 // 満了 of one day, beside what was pressed: the hours of 営業時間 to stop, by the day, the half day or the hour. Nothing changes until 保存.
 function openFull(d,anchor){
  // booked: the hours the number has filled whole. They stay black whatever is pressed; a half day or the day takes them along, so they stay
  // stopped should a booking go.
  const date=ymd(d),was=bookHours.filter(h=>full.has(date+'|'+h)),pick=new Set(was),taken=byNumber(date),booked=new Set(bookHours.filter(h=>taken.some(([a,z])=>a<=h&&z>=h+1))),black=h=>pick.has(h)||booked.has(h);
  const kept=el('input',{type:'hidden'}),quick=el('div',{class:'rough-wk-quick',role:'group','aria-label':'まとめて選ぶ'}),each=el('div',{class:'rough-wk-hours',role:'group','aria-label':'1時間ごと'});
  const halves=[['終日',bookHours],['午前',bookHours.filter(h=>h<12)],['午後',bookHours.filter(h=>h>=12)]].filter(([,hours])=>hours.length);
  const draw=()=>{kept.value=[...pick].sort((a,b)=>a-b).join();
   for(const [i,[,hours]] of halves.entries())quick.children[i].setAttribute('aria-pressed',String(hours.every(black)));
   bookHours.forEach((h,i)=>each.children[i].setAttribute('aria-pressed',String(black(h))));};
  quick.append(...halves.map(([label,hours])=>button(label,()=>{const on=hours.every(black);for(const h of hours)on?pick.delete(h):pick.add(h);draw();},hours.every(h=>booked.has(h))?{disabled:true}:{})));
  each.append(...bookHours.map(h=>button(h+':00',()=>{pick.has(h)?pick.delete(h):pick.add(h);draw();},booked.has(h)?{disabled:true}:{})));
  draw();
  openBeside(anchor,()=>roughDialog((d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）の受付を変更',el('div',{class:'rough-form'},kept,quick,each,null),
   {tip:(was.length||booked.size?'黒い時間は、今、新しい予約を止めています（満了）。':taken.length?'今は、黒い時間はありません。':'今は、営業時間の全部で、新しい予約を受けています。')+'\n\n① 止める時間を押して、黒くします。\n受付に戻す時は、もう一度押します。\n② 「保存」を押します。\n\n黒い時間は、予約フォームで選べなくなります。\n決まっている予約は変わりません。\n\n'+(taken.length?ranges(taken)+'は、受ける件数まで予約が入ったので、自動で満了になっています。\n'+(booked.size?'斜めの線が入った時間は、':'')+'ここでは受付に戻せません。\n受付に戻す時は、設定の会社情報で「同じ時間帯に受ける予約」の件数を増やします。\n予約が減った時は、自動で戻ります。\n\n':'')+(date===ymd(new Date(NOW))?'始まりの時刻を過ぎた予約は、「到着」を押すまで、営業時間の終わりまで続く予約として数えます。\n「到着」を押すと、次に受けられる時刻が決まります。\n\n':'')+'休みの日は、設定の会社情報で決めます。',onSave(){
    const added=[...pick].some(h=>!was.includes(h)),opened=was.some(h=>!pick.has(h));
    for(const h of bookHours)pick.has(h)?full.add(date+'|'+h):full.delete(date+'|'+h);
    keepFull();paint();if(added||opened)toast(added&&opened?'満了の時間を変えました':added?'満了にしました':'満了を解除しました');}}));
 }
 // The month to pick a day from (rough-day-picker.js): a day opens the view in use at that day: by week the 7 days from it (2026-12-15 本人「6日から
 // 始まる週。それを9からにしたいって場合もあるじゃんね」), by day that day, by month its month.
 function pickDate(){
  const shown=view==='day'?[ymd(day)]:view==='week'?[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return ymd(d);}):null;
  pickPeriod({under:titleBtn,at:()=>view==='week'?start:day,today:ymd(new Date(NOW)),
   now:()=>({word:{day:'今日',week:'今週',month:'今月'}[view],at:view==='week'?monday(NOW):new Date(NOW)}),
   isShown:d=>shown?shown.includes(ymd(d)):d.getFullYear()===day.getFullYear()&&d.getMonth()===day.getMonth(),
   pick:d=>{day=d;day.setHours(12,0,0,0);start=view==='week'?new Date(day):monday(day);paint();}});
 }
 // 担当 and 状態 in the room they have: first without their arrows, then 状態 as a number; a person's name stays.
 function fitChips(){
  if(!stateChip.isConnected)return;const cut=()=>stateChip.isCut()||!!whoChip?.isCut(),box=stateChip.parentNode;whoChip?.mark();stateChip.mark();box.classList.remove('is-tight');
  if(cut())box.classList.add('is-tight');if(cut()&&onlyState.size)stateChip.count();
 }
 function paint(){draw();shade();fitChips();keepShown();}
 function draw(){
  const seven=[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;}),days=hideEnds?seven.filter(d=>!isWeekend(d)):seven;
  title.textContent=periodTitle(ymd(start),ymd(seven[6]));
  const all=[...visits(),...things()].flatMap(v=>view==='month'?[v]:untilNext(v)),need=needsAction();
  paintSide();paintLegend();
  grid.className='rough-cal-grid is-'+view+(office?'':' is-staff')+(hideEnds&&view==='month'?' is-five':'')+(picked?' is-picking':'');
  const shown=view==='day'?[ymd(day)]:view==='week'?days.map(ymd):[];
  rowsFor(all.filter(v=>shown.includes(v.at.slice(0,10))&&!anytime(v)));
  fitBox();grid.style.gridTemplateColumns='';painted=sizeKey();
  if(view==='month')return paintMonth(all,need);
  if(view==='day')return paintDay(all,need);
  const on=days.map(d=>all.filter(v=>v.at.slice(0,10)===ymd(d))),of=on.map(list=>laneOut(list.filter(v=>!anytime(v)))),tops=on.map(list=>list.filter(anytime)),now=ymd(new Date(NOW));topRows(tops);
  columns(of,days.map((d,i)=>weekDay(d,of[i],need,tops[i])),ymd(start)+days.length,days.findIndex(d=>ymd(d)===now));
 }
 // What has no time, at the top of each day (Jobber's Anytime): two lines, and a day with more has one and 「ほか○件」. That, or 「終日」 at the
 // left, opens every day's; open, six lines and the rest by scrolling. No such day, no row.
 let anyOpen=false,anyMore=false;
 const openAny=()=>{anyOpen=!anyOpen;paint();};
 function topRows(tops){const most=Math.max(0,...tops.map(x=>x.length)),n=Math.min(anyOpen?6:ANY_ROWS,most),h=n?n*ANY_H+4:0;anyMore=most>ANY_ROWS;grid.style.setProperty('--wk-any',h+'px');grid.style.setProperty('--wk-head',HEAD_WEEK+h+'px');grid.classList.toggle('has-any',!!n);}
 function topLines(list,need,date,who,all=anyOpen){
  const cut=!all&&list.length>ANY_ROWS,late=v=>v.item?!!v.item.late:facts(v,need).need.length>0,rank=v=>late(v)?0:v.item?.done?2:1;
  // The one left in sight is the most pressing.
  const [one,...rest]=cut?[...list].sort((a,b)=>rank(a)-rank(b)):[];
  const box=el('div',{class:'rough-wk-any'},...(cut?[one]:list).map(v=>topLine(v,need)),cut?button('ほか'+rest.length+'件',openAny,{class:'rough-wk-more'+(rest.some(late)?' is-late':''),title:rest.map(v=>v.item?v.item.text:v.b.name).join('\n')}):null);
  if(office)dropTop(box,date,who);return box;
 }
 function topLine(v,need){
  if(v.item){const n=itemLine(v);itemOpens(n,v);return n;}
  const x=facts(v,need),n=el('div',{class:'rough-wk-chip is-visit '+x.kind+(x.drag?' is-drag':''),draggable:x.drag&&!picked?'true':'false',style:x.who?'--who:'+x.who:'',title:'時間未定'},x.need.length?alertMark('b',x.need,{'aria-hidden':'true'}):null,nameOf(x.b));
  opens(n,v,x);return n;
 }
 // A task, an event or a reminder: pressed, what it is; dragged, moved at once (with 元に戻す).
 function itemOpens(n,v,drag=true){
  n.addEventListener('click',e=>{e.stopPropagation();openItem(n,v,{me,role,paint});});
  if(drag&&office&&canMove(v,me,role)){n.draggable=true;n.classList.add('is-drag');n.addEventListener('dragstart',e=>{dragging={v,len:v.len,...heldAt(e),...(anytime(v)?{}:{from:hourOf(v)})};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',v.item.text);setTimeout(()=>grid.classList.add('is-holding'),0);});}
 }
 function dropTop(box,date,who){
  const ok=()=>dragging?.v;
  box.addEventListener('dragover',e=>{if(!ok())return;e.preventDefault();box.classList.add('is-over');});box.addEventListener('dragleave',()=>box.classList.remove('is-over'));
  box.addEventListener('drop',e=>{if(!ok())return;e.preventDefault();const d=dragging;endDrag();moveItem(d.v,date+'T00:00',who,{paint});});
 }
 // When not every column has room, each is as wide as in a week with nothing at the same time (the ones that fit then fill the row), and only
 // a day with visits side by side is wider: an empty day is never stretched, and the next day shows as far as there is room.
 function widths(mins,min){
  const room=scroller.clientWidth-TIME_W;if(mins.reduce((a,b)=>a+b,0)<=room)return mins.map(w=>`minmax(${w}px,${w}fr)`).join(' ');
  const usual=room/Math.max(1,Math.floor(room/min));return mins.map(w=>Math.max(w,usual)+'px').join(' ');
 }
 // A card too short for all it says loses the air between its lines, then the least needed first (drops, in card()); the summary has them all.
 const drops=new WeakMap(),covers=new WeakMap();
 function fitCards(){
  for(const c of grid.querySelectorAll('.rough-wk-card')){const list=[...drops.get(c)||[]],room=Math.min(c.clientHeight+1,covers.get(c)||1e4),
   // What it says must end before its own foot, and in 重ねて表示 before the card laid over it.
   over=()=>{const said=[...c.children].filter(n=>!n.matches('.rough-wk-edge')).at(-1);return said.offsetTop+said.offsetHeight>room||c.scrollHeight>c.clientHeight+1;};
   // A long time (22:30〜翌10:30) takes two lines on a card with the height for it.
   const time=c.querySelector('.is-time'),wide=()=>time&&time.scrollWidth>time.clientWidth;
   if(wide()&&room>=70)time.classList.add('is-long');
   if(list.length&&over())c.classList.add('is-snug');
   if(list.length&&over())c.classList.add('is-tight');
   while(list.length&&over()){const n=list.shift(),crew=n.closest('.is-crew');n.remove();if(crew&&!crew.children.length)crew.remove();if(n.classList.contains('is-need'))c.querySelector('.is-time')?.append(el('b',{class:'rough-wk-flag '+n.firstChild.className,'aria-hidden':'true',title:n.firstChild.title,text:n.firstChild.textContent}));}
   // The red mark stays in sight on a low card: the dot of the state gives way to it (the card's colour still says it).
   if(wide())time.classList.add('is-full');
   if(covers.has(c)&&over())c.classList.add('is-one');}
 }
 // The hours and the columns beside them, kept where they were scrolled to while the same ones are shown.
 function columns(of,nodes,key,at){
  const kept=shownWeek===key?[scroller.scrollLeft,scroller.scrollTop]:null,least=view==='day'?WHO_MIN:DAY_MIN;
  grid.style.gridTemplateColumns=TIME_W+'px '+widths(of.map(list=>Math.max(least,...list.map(p=>look.lap?(p.group.n>1?p.group.x+CARD_MIN+8:0):p.group.n*CARD_MIN+8))),least);
  grid.replaceChildren(el('div',{class:'rough-wk-times'},el('div',{class:'rough-wk-head'},anyMore?button(['終日',icon('chevron-down')],openAny,{class:'rough-wk-anyname','aria-expanded':String(anyOpen)}):el('span',{class:'rough-wk-anyname',text:'終日'})),el('div',{class:'rough-wk-hourlist','aria-hidden':'true'},...rows().map(h=>el('span',{class:bookHours.includes(h)?'':'is-off',style:'height:'+row+'px',text:h+':00'})))),
   ...nodes);
  fitCards();
  // It opens at its first working hour (or an earlier visit), and at today when today is further right than the screen shows.
  if(!scroller.isConnected)return;
  if(kept){[scroller.scrollLeft,scroller.scrollTop]=kept;return;}
  shownWeek=key;const t=grid.children[at+1];
  scroller.scrollLeft=t&&t!==grid.children[0]&&t.offsetLeft+t.offsetWidth>scroller.clientWidth?t.offsetLeft-TIME_W:0;
  scroller.scrollTop=(Math.min(bookHours[0]??first,...of.flat().filter(p=>!p.v.whole).map(p=>Math.floor(p.from)))-first)*row;
 }
 // One day of the week: its head (the date, pressed for that day by person; the counts; whether it takes bookings), then the
 // hours with the visits at their times. The button for 満了 opens the window of the whole day's hours.
 function weekDay(d,placed,need,top){
  const date=ymd(d),closed=closedOn(d),count=[...placed.map(p=>p.v),...top].filter(isCounted).length,working=fieldOn(date);
  const on=fullOn(date),all=on.length===1&&on[0][0]<=bookHours[0]&&on[0][1]>=bookHours.at(-1)+1,word=all?'満了':on.length?'一部満了':'受付中',cls=all?' is-full':on.length?' is-part':'';
  const pill=closed?null:office?button(word,()=>openFull(d,pill),{class:'rough-wk-state'+cls,'aria-label':dayLabel(d)+'の受付：'+word,...(on.length&&!all?{title:ranges(on)+' 満了'}:{})}):on.length?el('span',{class:'rough-wk-state is-word'+cls,text:word}):null;
  const body=el('div',{class:'rough-wk-body',style:'grid-auto-rows:'+row+'px','data-date':date},...cells(date,closed),...placed.map(p=>card(p,need)));
  if(office){dropOn(body,date,undefined);pressOn(body,date,closed);}
  return el('div',{class:'rough-wk-day'+(date===ymd(new Date(NOW))?' is-today':'')+(closed?' is-closed':'')},
   el('div',{class:'rough-wk-head'},
    el('div',{class:'rough-wk-date'},button([el('strong',{text:String(d.getDate())}),el('span',{text:WEEK[d.getDay()]})],()=>{day=new Date(d);setView('day',true);},{'aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
     closed?el('span',{class:'is-off'},clipText(closed)):pill),
    el('div',{class:'rough-wk-meta'},closed&&office?el('a',{class:'rough-wk-set',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}):null,closed&&!count?null:withTip(el('b',{text:count+'件'}),'予約 '+count+'件（下見は数えません）'),closed||soloStaff()?null:el('span',{text:'出勤'+working+'人'})),topLines(top,need,date)),
   body);
 }
 const ranges=list=>list.map(([a,z])=>hm(a)+'〜'+hm(z)).join('・');
 // The hour cells of a track or a column: outside 営業時間 muted (as Jobber does), a day off and the hours a person does not work grey.
 // An hour full only in part has the part drawn on it (--a to --z of the hour).
 function cells(date,closed,off){
  const fulls=closed?[]:fullOn(date);
  return rows().map(h=>{const part=fulls.map(([a,z])=>[Math.max(a,h),Math.min(z,h+1)]).filter(([a,z])=>z-a>1e-6),on=part.some(([a,z])=>z-a>1-1e-6),biz=bookHours.includes(h),out=off?.(h);
   return el('div',{class:'rough-cal-cell'+(on&&biz?' is-full':'')+(closed||out?' is-closed':biz?'':' is-off'),title:closed||(out?'勤務時間外':biz?on?'満了':part.length?ranges(part)+' 満了':'':'営業時間外')},
    ...(on?[]:part.map(([a,z])=>el('i',{class:'rough-cal-part','aria-hidden':'true',style:'--a:'+(a-h)+';--z:'+(z-h)}))));});
 }
 // Groups of visits that overlap, each visit in a lane of its group (a group on its own takes the whole width).
 function laneOut(list){
  const out=[],lanes=[];let group=null,until=-1;
  for(const v of [...list].sort((a,b)=>a.at.localeCompare(b.at))){const from=hourOf(v),to=from+v.len;
   if(from>=until){group={n:0};lanes.length=0;}
   until=Math.max(until,to);
   let lane=lanes.findIndex(e=>e<=from);if(lane<0){lane=lanes.length;lanes.push(to);}else lanes[lane]=to;
   // 重ねて表示: over the ones still going on, a step to the right; beside one that starts within the same half hour, as its time and name
   // would be hidden. cover is when the next one starts over it: what a card says ends there.
   const under=out.filter(p=>p.group===group&&p.from+p.v.len>from),x=Math.max(0,...under.map(p=>p.x+(from-p.from<.5?CARD_MIN:LAP_STEP)));
   for(const p of under)if(from-p.from<.5)p.edge=Math.min(p.edge??x,x);else p.cover??=from;
   group.x=Math.max(group.x||0,x);group.n=Math.max(group.n,lanes.length);out.push({v,from,lane,group,x});}
  return out;
 }
 // The red mark of what must be done: 「!」, and how many when more than one; pointed at, all their names.
 const alertMark=(tag,list,attrs={})=>el(tag,{title:list.map(n=>n.kind).join('・'),...attrs,class:((attrs.class||'')+(list.length>1?' is-many':'')).trim(),text:'!'+(list.length>1?list.length:'')});
 // Past its payment day, the booking is red in 予約一覧 while the reminder is still out; 対応が必要 takes it up only once there is something to do.
 const payPast=(b,need)=>bookings.stateOf(b)[0]===BELL.payLate&&!need.some(n=>n.b===b&&n.kind===BELL.payLate)?[{b,kind:BELL.payLate,text:'決済の期日を過ぎたため、催促メールを自動で送信しました。',step:'pay'}]:[];
 // What a booking shows, in its card, the month's line and its summary.
 function facts(v,need){
  const b=v.b,s=v.planned?'fixed':statusOf(b),from=hourOf(v);
  // A 下見 is told apart by its words and dashed edge; its state reads as in 予約一覧.
  const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):(STATE_CLASS[s]||'')+(s==='fixed'&&!v.staff&&!soloStaff()?' is-fixed-open':''),state=v.planned?PLANNED:workNow(b,v.at,v.survey?'survey':v.first?'work':'extra')?.word||(v.survey?(b.survey.done?STATE.surveyDone:STATE.survey):STATE_TEXT[s]||'');
  // Of a booking with 追加の日時, who goes is said of one of its days (away.t; key: that of an added one); a day completed waits for none of it.
  const elsewhere=n=>n.away?n.away.t!==+new Date(v.at):n.kind===BELL.assign&&(n.key||b.at)!==v.at,over=!v.survey&&!!bookings.dayDone(b,v.at),mine=office&&!v.planned?pressing([...need.filter(n=>n.b===b&&!(over&&(n.away||[BELL.assign,BELL.workLate].includes(n.kind)))),...payPast(b,need)],elsewhere):[];
  return {b,from,kind,state:state+(v.first?'':'（追加の日時）'),need:mine,drag:office&&!v.survey&&!v.planned&&v.first&&DRAGGABLE.has(s),who:staffColor(soloStaff()?STAFF[0].name:v.staff),range:spanText(from,v.len),
   car:v.car&&v.car!=='none'?v.car.replace(/（.*$/,''):'',place:[bookings.makeParts.areaOf(b.address),(b.address||'').split(',')[0].trim()].filter(Boolean)};
 }
 // Pressed (or Enter on the name): the summary beside it. A drag or a pulled edge is not a press.
 function opens(node,v,x){
  node.addEventListener('click',e=>{if(pulled){pulled=false;return;}e.preventDefault();if(picked)return pick(node,v,x);
   // One still to be made has no booking of its own: the newest of its 定期 opens.
   const b=x.b,own=v.planned?{b,at:b.at,staff:b.staff,car:b.car,first:true,len:lengthOf(b)}:v,y=v.planned?facts(own,needsAction()):x;openVisit(node,{b,x:y,v:own,need:y.need,office,paint});});
  if(x.drag)node.addEventListener('dragstart',e=>startDrag(e,x.b,lengthOf(x.b),!!x.b.at));
 }
 // まとめて変更 (Jobber's 「Reschedule & reassign」): while choosing, a press takes a booking in or out; the line under the calendar
 // has what to change. Only a booking that can be dragged can be chosen.
 function pick(node,v,x){
  if(!x.drag)return toast('この予約は、まとめて変更できません');
  picked.has(x.b.no)?picked.delete(x.b.no):picked.add(x.b.no);for(const n of [node,...grid.querySelectorAll('[data-no="'+x.b.no+'"]')])n.classList.toggle('is-picked',picked.has(x.b.no));paintLegend();
 }
 const choose=on=>{picked=on?new Set():null;paint();};
 const many=()=>bookings.scheduleMany?.([...picked],date=>closedOn(new Date(date+'T12:00')),()=>{picked=null;paint();});
 const nameOf=b=>button(el('span',{class:'rough-clip',text:b.name}),()=>{},{class:'rough-wk-name','aria-label':b.name+' 様の予約の要約を開く'});
 // A visit: the time (the dot, or ✓, is its state) and the customer strong, then smaller and quiet, a little apart: the address; who goes and
 // the vehicle (on one line where there is room); and last what must be done in red, or the state in words. Names and addresses go on to a second line, as in Jobber.
 // 重ねて表示: each later one laid over the one before, a step to the right; the ones that start together side by side.
 const besides=p=>p.edge?`width:${p.edge-p.x-2}px`:'right:3px';
 const spot=p=>look.lap&&p.group.n>1?`left:${3+p.x}px;${besides(p)};z-index:${2+Math.round(p.x/LAP_STEP)}`:`left:calc(3px + ${p.lane}*(100% - 4px)/${p.group.n});width:calc((100% - 4px)/${p.group.n} - 2px)`;
 function card(p,need,across=false){
  const v=p.v;if(v.item)return thing(p,across);
  const w=v.whole||v,x=facts(w,need),b=x.b,clip=text=>el('span',{class:'rough-clip',text}),line=(cls,...c)=>el('div',{class:'rough-wk-line '+cls},...c);
  const height=across?ROW_H-4:Math.min(v.len,last-p.from)*row-2,bare=!v.staff&&x.need[0]?.kind===BELL.assign;
  const [area,street]=x.place.length>1?x.place:['',x.place[0]],streetOf=street?el('span',{text:street}):null,place=street?line('is-place',area?el('span',{text:area}):null,streetOf):null;
  const who=soloStaff()||bare||across?null:line('is-who'+(v.staff?'':' is-none'),v.staff?faces(v.staff,16,2):null,el('span',{text:v.staff||STATE.noWho})),car=x.car?line('is-car',icon('truck'),clip(x.car)):null;
  const state=x.need.length?line('is-need',alertMark('i',x.need,{'aria-hidden':'true'}),el('span',{text:x.need[0].kind})):line('is-state',el('span',{text:x.state})),site=b.site?line('is-site',icon('phone'),el('span',{},el('span',{text:'現場の連絡先：'}),' ',el('span',{text:b.site.name}))):null;
  const node=el('div',{class:'rough-wk-card '+x.kind+(x.drag?' is-drag':'')+(picked?.has(b.no)?' is-picked':'')+(x.drag?'':' is-fixed')+(height<56||across?' is-short':''),draggable:x.drag&&!picked&&!v.whole?'true':'false',...(x.drag?{'data-no':b.no}:{}),
   style:(across?lie(p):`top:${(p.from-first)*row+1}px;height:${height}px;`+spot(p))+(x.who?';--who:'+x.who:'')},line('is-time',el('i',{class:'rough-wk-dot','aria-hidden':'true',text:x.kind.includes('is-finished')?'✓':''}),el('span',{text:x.range})),line('is-name',nameOf(b)),place,who||car?line('is-crew',who,car):null,state,site);
  drops.set(node,[site,area?streetOf:null,car,place,who,state].filter(Boolean));
  if(look.lap&&!across&&p.cover!=null)covers.set(node,(p.cover-p.from)*row-1);
  opens(node,w,x);if(x.drag&&!picked&&!across&&hourOf(v)+v.len<=24)node.append(edge(node,w,v.whole?24-x.from:0));
  return node;
 }
 const lie=p=>`left:${(p.from-first)*HOUR_W+1}px;width:${Math.min(p.v.len,last-p.from)*HOUR_W-3}px;top:${p.lane*ROW_H+2}px;height:${ROW_H-4}px`;
 function thing(p,across){
  const v=p.v,w=v.whole||v,height=across?ROW_H-4:Math.min(v.len,last-p.from)*row-2,n=itemCard(v,{text:v.item.type==='event'?spanText(hourOf(w),w.len):hm(hourOf(w)),tall:height>=44||across});
  n.style.cssText=across?lie(p):`top:${(p.from-first)*row+1}px;height:${height}px;`+spot(p);itemOpens(n,w,!v.whole);return n;
 }
 // The lower edge, pulled up or down by half hours; let go, 予約一覧 checks and saves the new length. before: the hours of it on the day
 // before (the card is the rest, after midnight).
 function edge(node,v,before){
  const at=el('span',{class:'rough-wk-edge',title:'引っぱると、所要時間が変わります'});
  at.addEventListener('pointerdown',e=>{
   if(e.button)return;e.preventDefault();e.stopPropagation();node.draggable=false;pulled=true;at.setPointerCapture(e.pointerId);
   const y=e.clientY,scale=node.getBoundingClientRect().height/node.offsetHeight||1,time=node.querySelector('.is-time>span'),was=time.textContent,from=hourOf(v),most=before?before+last:last-from;let len=v.len;
   const go=m=>{len=Math.max(before+.5,Math.min(most,Math.round((v.len+(m.clientY-y)/scale/row)*2)/2));node.style.height=(len-before)*row-2+'px';time.textContent=spanText(from,len);node.classList.add('is-pulled');};
   const end=()=>{at.removeEventListener('pointermove',go);node.classList.remove('is-pulled');node.draggable=!before;setTimeout(()=>{pulled=false;},0);
    if(len===v.len){time.textContent=was;node.style.height=(v.len-before)*row-2+'px';return;}bookings.scheduleLength?.(v.b.no,len,paint);};
   at.addEventListener('pointermove',go);at.addEventListener('lostpointercapture',end,{once:true});});
  return at;
 }
 // While a booking is held in the week, the cards step back and the dates its customer wished for show in their places.
 function showWishes(){
  if(!dragging||view==='month'||!grid.isConnected)return;
  grid.classList.add('is-holding');const held=sampleBookings().find(b=>b.no===dragging.no);
  if(held&&statusOf(held)==='pick')for(const w of held.slots||[])for(const body of grid.querySelectorAll('.rough-wk-body[data-date="'+w.at.slice(0,10)+'"]'))body.append(el('div',{class:'rough-wk-wish',style:`top:${(hourOf(w)-first)*row}px;height:${dragging.len*row-2}px`,text:'希望 '+w.at.slice(11,16).replace(/^0/,'')}));
 }
 // By day: a column for 割り当て未確定, then each team and person with a visit, then the others at work who go out to bookings (現場, as
 // 出勤○人), as Jobber's vertical day view. The hours a person does not work are grey.
 function paintDay(all,need){
  const date=ymd(day),closed=closedOn(day);title.textContent=dayLabel(day);
  const here=all.filter(v=>v.at.slice(0,10)===date),mine=here.filter(v=>v.item?.type!=='event'),both=here.filter(v=>v.item?.type==='event'),busy=n=>mine.some(v=>v.staff===n),asked=n=>!onlyWho.size||onlyWho.has(n)||[...onlyWho].some(w=>(teamOf(n)||[]).includes(w));
  const site=groupPeople(siteGroup().id,date).map(s=>s.name),out=new Set(site),people=[...new Set([...STAFF.map(s=>s.name),...site])].filter(n=>office||n===me).filter(n=>busy(n)||out.has(n)&&workShift(n,date));
  const solo=soloStaff(),whos=solo?[STAFF[0].name]:[...(office&&(!onlyWho.size||onlyWho.has(''))?['']:[]),...Object.keys(TEAMS).filter(busy),...people.filter(busy),...people.filter(n=>!busy(n)&&asked(n))];
  if(!whos.length)return grid.replaceChildren(el('p',{class:'rough-cal-none rough-cal-dayempty',text:'この日の予定はありません'}));
  // A 社内の予定 is everyone's, so it stands in every column.
  const on=whos.map(who=>[...(solo?mine:mine.filter(v=>(v.staff||'')===who)),...both]),of=on.map(list=>laneOut(list.filter(v=>!anytime(v)))),tops=on.map(list=>list.filter(anytime));
  if(look.day)return acrossDay(whos,date,closed,of,tops,need);topRows(tops);
  columns(of,whos.map((who,i)=>personDay(who,date,closed,of[i],need,tops[i])),date+whos.length,-1);
 }
 // 日, the hours across (Jobber's horizontal day): a row per person, so many people are seen at once.
 function acrossDay(whos,date,closed,of,tops,need){
  const any=tops.some(x=>x.length),key='across'+date+whos.length+any,kept=shownWeek===key?[scroller.scrollLeft,scroller.scrollTop]:null,wide=(last-first)*HOUR_W;
  grid.classList.add('is-across');grid.style.gridTemplateColumns=ROW_WHO+'px '+(any?'150px ':'')+wide+'px';
  grid.replaceChildren(el('div',{class:'rough-ac-corner'}),...(any?[el('div',{class:'rough-ac-top',text:'終日'})]:[]),el('div',{class:'rough-ac-top is-hours','aria-hidden':'true'},...rows().map(h=>el('span',{class:bookHours.includes(h)?'':'is-off',style:'width:'+HOUR_W+'px',text:h+':00'}))),
   ...whos.flatMap((who,i)=>{const team=teamOf(who),sh=who&&!team?workShift(who,date):null,n=Math.max(1,...of[i].map(p=>p.group.n));
    const body=el('div',{class:'rough-wk-body is-across',style:`height:${n*ROW_H}px;grid-template-columns:repeat(${last-first},${HOUR_W}px)`,'data-date':date},...cells(date,closed,offOf(who,date)),...of[i].map(p=>card(p,need,true)));
    if(office){const to=soloStaff()?undefined:who;dropOn(body,date,to,true);pressOn(body,date,closed,to,true);}
    return [el('div',{class:'rough-ac-who'},team?null:faces(who,24),el('div',{},el('strong',{class:'rough-clip',text:who||STATE.noWho}),el('span',{class:'rough-clip',text:!who?'':team?team.join('・'):sh?shiftWords(sh):awayWord(who,date)}))),...(any?[el('div',{class:'rough-ac-any'},topLines(tops[i],need,date,soloStaff()?undefined:who,true))]:[]),body];}));
  if(!scroller.isConnected)return;
  fitCards();
  // 終日 stands before the hours, so with one it opens from the left end.
  if(kept)[scroller.scrollLeft,scroller.scrollTop]=kept;else{shownWeek=key;scroller.scrollLeft=any?0:(Math.min(bookHours[0]??first,...of.flat().filter(p=>!p.v.whole).map(p=>Math.floor(p.from)))-first)*HOUR_W;scroller.scrollTop=0;}
 }
 // The hours a person does not work (a team and 割り当て未確定 have none of their own).
 // A night shift goes on into the next morning (kept past 24:00, rough-staff.js): its small hours are worked on the day after.
 const dayBefore=date=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()-1);return dayOf(d);};
 const offOf=(who,date)=>{if(!who||teamOf(who))return null;const sh=workShift(who,date),pr=workShift(who,dayBefore(date));
  return h=>{const t=pad(h)+':00';return !(sh&&t>=sh.from.padStart(5,'0')&&t<sh.to.padStart(5,'0'))&&!(isOvernight(pr)&&plus24(t)<pr.to);};};
 const shiftWords=sh=>wall(sh.from).replace(/^0/,'')+'〜'+(isOvernight(sh)?'翌':'')+wall(sh.to).replace(/^0/,'');
 function personDay(who,date,closed,placed,need,top){
  const team=teamOf(who),sh=who&&!team?workShift(who,date):null;
  const body=el('div',{class:'rough-wk-body',style:'grid-auto-rows:'+row+'px','data-date':date},...cells(date,closed,offOf(who,date)),...placed.map(p=>card(p,need)));
  if(office){const to=soloStaff()?undefined:who;dropOn(body,date,to);pressOn(body,date,closed,to);}
  const count=[...placed.map(p=>p.v),...top].filter(isCounted).length;
  return el('div',{class:'rough-wk-day'+(closed?' is-closed':'')},
   el('div',{class:'rough-wk-head is-who'},el('div',{class:'rough-wk-date'},team?null:faces(who,20),el('strong',{class:'rough-clip',text:who||STATE.noWho})),
    el('div',{class:'rough-wk-meta'},count?withTip(el('b',{text:count+'件'}),'予約 '+count+'件（下見は数えません）'):null,clipText(!who?'':team?team.join('・'):sh?'出勤 '+shiftWords(sh):awayWord(who,date))),topLines(top,need,date,soloStaff()?undefined:who)),body);
 }
 // By month (Jobber's and Housecall Pro's Month view): Monday-first weeks of the month of `day`. A day shows the count of
 // bookings (下見 not counted, as in the week) and every visit in time order; its date opens that day by person. A booking dragged to another day keeps its time (Jobber moves the date only in the month view).
 function paintMonth(all,need){
  const first=new Date(day.getFullYear(),day.getMonth(),1,12),from=monday(first),today=ymd(new Date(NOW));
  title.textContent=first.getFullYear()+'年'+(first.getMonth()+1)+'月';
  const weeks=Math.ceil(((+first-+from)/864e5+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7);
  const heads=(hideEnds?[...WEEK.slice(1,6)]:[...WEEK.slice(1),WEEK[0]]).map(w=>el('div',{class:'rough-cal-mweek',text:w}));
  grid.style.setProperty('--cal-mrow',Math.max(MONTH_ROW,Math.floor((scroller.clientHeight-32)/weeks))+'px');
  const cells=[...Array(weeks*7).keys()].filter(i=>!hideEnds||i%7<5).map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);
   const date=ymd(d),closed=closedOn(d),mine=all.filter(v=>v.at.slice(0,10)===date).sort((a,b)=>a.at.localeCompare(b.at));
   const count=mine.filter(v=>v.b&&!v.survey).length,dayFull=bookHours.every(h=>full.has(date+'|'+h)),open=()=>{day=new Date(d);setView('day',true);};
   const c=el('div',{class:'rough-cal-mday'+(d.getMonth()!==first.getMonth()?' is-other':'')+(date===today?' is-today':'')+(closed?' is-closed':'')},
    el('div',{class:'rough-cal-mhead'},
     button(el('strong',{text:String(d.getDate())}),open,{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
     closed?el('span',{class:'rough-cal-closed'},clipText(closed)):null,count?el('span',{class:'rough-cal-meta',text:'予約'+count+'件'}):null,
     !closed&&dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    mine.length?el('ul',{class:'rough-cal-mlist'},mine.map(v=>monthItem(v,need))):null);
   if(office){dropOnDay(c,date);c.addEventListener('click',e=>{if(e.target.closest('.rough-cal-mitem,button,.rough-wk-chip'))return;make(date,undefined,c,closed);});}return c;});
  grid.style.gridTemplateColumns='';grid.replaceChildren(...heads,...cells);
 }
 // One visit in a month's day: its time and customer on the colour of who goes, the red 「!」 at the end; pressed, the summary.
 function monthItem(v,need){
  if(v.item){const n=itemLine(v),li=el('li',{},n);itemOpens(n,v);return li;}
  const x=facts(v,need),time=anytime(v)?'未定':v.at.slice(11,16).replace(/^0/,'')+(v.planned?'（予定）':v.first?'':'（追加）');
  const li=el('li',{class:'rough-cal-mitem '+x.kind+(x.drag?' is-drag':' is-fixed')+(picked?.has(x.b.no)?' is-picked':''),draggable:x.drag&&!picked?'true':'false',...(x.who?{style:'--who:'+x.who}:{})},
   x.need.length?alertMark('span',x.need,{class:'rough-cal-mneed',role:'note','aria-label':x.need.map(n=>n.kind).join('・')}):null,el('span',{class:'rough-cal-mtime',text:time}),nameOf(x.b));
  opens(li,v,x);return li;
 }
 // A day of the month as a drop place: the time stays the booking's own; a booking with no date yet takes the customer's
 // wished time on that day, else the time of their first wish (the dialog that opens lets the office change it).
 function dropOnDay(c,date){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();c.classList.add('is-over');});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))c.classList.remove('is-over');});
  c.addEventListener('drop',e=>{e.preventDefault();c.classList.remove('is-over');const d=dragging;dragging=null;if(!d)return;
   if(d.v)return moveItem(d.v,date+'T'+d.v.at.slice(11,16),undefined,{paint});
   const b=sampleBookings().find(x=>x.no===d.no);if(!b)return;
   const wish=(b.slots||[]).find(x=>x.at.slice(0,10)===date)||(b.slots||[])[0];
   const at=date+'T'+(b.at?b.at.slice(11,16):wish?wish.at.slice(11,16):'09:00');
   if(b.at&&b.at.slice(0,10)===date)return;
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(settings.shutDay(shut)+'には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,undefined,paint);});
 }
 const weekend=off=>{hideEnds=off;keepWeekend(off);paint();};
 // The keys of the cards' looks.
 function paintLegend(){
  legend.classList.toggle('is-picking',!!picked);
  if(picked)return legend.replaceChildren(el('strong',{text:'選んだ予約 '+picked.size+'件'}),infoTip(pickTip(),'まとめて変更の説明'),
   el('span',{class:'rough-cal-pickacts'},button('変更',many,{class:'rough-side',...(picked.size?{}:{disabled:true})}),button('やめる',()=>choose(false),{class:'rough-side'})));
  legend.replaceChildren(...[['is-done',STATE.fixed+'（担当の色）'],['is-waiting',STATE.offered+'・'+STATE.unpaid],['is-finished',STATE.done],['is-survey','下見'],['is-full','満了']].map(([c,t])=>el('span',{class:'rough-cal-key '+c},el('i',{'aria-hidden':'true'}),t)),...(hideEnds&&view!=='day'?[button('土日を隠しています（出す）',()=>weekend(false),{class:'rough-cal-ends'})]:[]));
 }
 // 日時未確定の予約: the bookings with no date yet, oldest request first; each is dragged onto a time. Each shows the customer
 // (the link to the booking), the service and each wished date and time on its own line; the 受付番号 is in the note on hover.
 // A long list scrolls on its own. A booking with a date, dragged here, gives its date up (日時を取り消す).
 function paintSide(){
  if(!office){side.hidden=sideHead.hidden=true;return;}
  const list=sampleBookings().filter(b=>statusOf(b)==='pick'&&b.status!=='cancelled'&&!isArchived(b)).sort((SORTS.find(x=>x[0]===look.sort)||SORTS[0])[2]);
  sideCount.textContent=String(list.length);sideInfo.replaceChildren(infoTip(sideTip(list.length),'日時未確定の予約の説明'));const need=needsAction();
  side.replaceChildren(
   list.length?el('ul',{class:'rough-cal-wait'},list.map(b=>{const wishes=(b.slots||[]).map(x=>wishText(x.at));
    const li=el('li',{class:'rough-cal-waititem',draggable:'true'},
     el('div',{class:'rough-cal-line is-name'},nameOf(b)),
     el('div',{class:'rough-cal-line is-sub'},el('span',{class:'rough-clip',text:b.service})),
     ...(wishes.length?[]:[el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead is-rest',text:'希望'}),el('span',{text:'希望の日時なし'}))]),
     ...wishes.map((w,i)=>el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead'+(i?' is-rest':''),text:'希望'}),el('span',{class:'rough-clip',text:w}))));
    li.addEventListener('click',e=>{e.preventDefault();openVisit(li,{b,x:{kind:'is-waiting',state:bookings.stateOf(b)[0]},need:pressing(need.filter(n=>n.b===b)),office,paint});});
    li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));return li;})):el('p',{class:'rough-cal-none',text:'日時未確定の予約はありません。'}));
 }
 function startDrag(e,b,len,dated=false){dragging={no:b.no,len,dated,...heldAt(e),...(b.at&&!anytime(b)?{from:hourOf(b)}:{})};side.classList.toggle('is-target',dated);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.no);setTimeout(showWishes,0);}
 // Where on the card the hand took it: the time is that of the card's top (its left end with the hours across), not of the pointer, as in Google Calendar.
 const heldAt=e=>{const r=e.currentTarget.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 // The place under the pointer (less what is held), to the nearest half hour, or the time it already has (from: 9:15) when hardly moved; the booking's length is shown as the shadow.
 const slotAt=(c,e,across=false,fit=Math.round,held={x:0,y:0})=>{const span=last-first,r=c.getBoundingClientRect(),at=(across?(e.clientX-held.x-r.left)/r.width:(e.clientY-held.y-r.top)/r.height)*span*60,own=Math.round((held.from-first)*60);return Math.abs(at-own)<STEP/2?own:Math.max(0,Math.min(span*60-STEP,fit(at/STEP)*STEP));};
 function showGhost(c,m,across){const span=last-first,len=Math.min(dragging.len,span-m/60),at=first+m/60;ghost.hidden=false;
  Object.assign(ghost.style,across?{top:'2px',height:ROW_H-4+'px',left:m/60*HOUR_W+'px',right:'auto',width:len*HOUR_W-4+'px'}:{top:(m/60*row)+'px',height:(len*row-4)+'px',left:'',right:'',width:''});ghost.textContent=spanText(at,dragging.len);if(ghost.parentNode!==c)c.append(ghost);}
 function dropOn(c,date,who,across=false){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();showGhost(c,slotAt(c,e,across,Math.round,dragging),across);});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))ghost.hidden=true;});
  c.addEventListener('drop',e=>{e.preventDefault();ghost.hidden=true;const d=dragging,m=d?slotAt(c,e,across,Math.round,d):0;endDrag();if(!d)return;
   const at=date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60);
   if(d.v)return moveItem(d.v,at,who,{paint});
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(settings.shutDay(shut)+'には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   // On 割り当て未確定 at the time it already has: 予約一覧's 「割り当てを解除」, with its confirmation, undo and limits.
   const b=sampleBookings().find(x=>x.no===d.no);
   if(who===''&&b?.staff&&at===b.at){if(!unassignBooking(d.no,paint))toast('この予約の割り当ては解除できません');return;}
   scheduleDrop(d.no,at,who,paint);});
 }
 // An empty time pressed: 新しく作る with that day, time and person. The time under the pointer shows first.
 const hint=el('div',{class:'rough-wk-hint','aria-hidden':'true',hidden:true});
 // Left for the page of 予約を作る: the hours on show come back too.
 keepOnLeave('/calendar/',()=>({calendarAt:[scroller.scrollLeft,scroller.scrollTop]}));const placed=history.state?.calendarAt;
 function make(at,who,anchor,closed){
  if(picked)return;if(closed)return toast(settings.shutDay(closed)+'には作れません');
  const timed=at.length>10;if(timed?+new Date(at)<NOW:at<ymd(new Date(NOW)))return toast('過ぎた時間には作れません');
  newWindow({at,who:who||'',kinds:true,me,role,anchor,paint});
 }
 function pressOn(c,date,closed,who,across=false){
  const free=e=>!dragging&&!picked&&!closed&&e.target.classList.contains('rough-cal-cell'),timeOf=e=>{const m=slotAt(c,e,across,Math.floor);return [m,date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60)];};
  c.addEventListener('pointermove',e=>{if(hint.classList.contains('is-opened'))return;if(e.pointerType!=='mouse'||!free(e)||+new Date(timeOf(e)[1])<NOW)return hint.hidden=true;lay(timeOf(e)[0]);});
  c.addEventListener('pointerleave',()=>{if(!hint.classList.contains('is-opened'))hint.hidden=true;});
  const lay=m=>{Object.assign(hint.style,across?{top:'2px',height:ROW_H-4+'px',left:m/60*HOUR_W+'px',right:'auto',width:HOUR_W/2-2+'px'}:{top:m/60*row+1+'px',height:row/2-2+'px',left:'',right:'',width:''});hint.textContent='＋ '+hm(first+m/60);hint.hidden=false;if(hint.parentNode!==c)c.append(hint);};
  c.addEventListener('click',e=>{if(pulled||!e.target.classList.contains('rough-cal-cell'))return;const [m,at]=timeOf(e);if(!closed&&!picked&&+new Date(at)>=NOW)lay(m);make(at,who,hint.hidden?c:hint,closed);});
 }
 const endDrag=()=>{dragging=null;ghost.hidden=true;side.classList.remove('is-target','is-over');grid.classList.remove('is-holding');grid.querySelectorAll('.rough-wk-wish').forEach(x=>x.remove());};addEventListener('dragend',endDrag);
 const inWeek=t=>+start<=+t&&+t<+start+7*864e5,inMonth=t=>new Date(t).getFullYear()===day.getFullYear()&&new Date(t).getMonth()===day.getMonth();
 const move=n=>{if(n===0){start=monday(NOW);day=new Date(NOW);day.setHours(12,0,0,0);}else if(view==='day'){day=new Date(day);day.setDate(day.getDate()+n);}else if(view==='month'){day=new Date(day.getFullYear(),day.getMonth()+n,1,12);}else{start=new Date(start);start.setDate(start.getDate()+n*7);}paint();};
 // The day the new view opens on: today when the old view shows it, else the old view's first day (or the day itself).
 const setView=(v,keep=false)=>{if(!keep){const t=new Date(NOW);day=view==='week'?(inWeek(t)?t:new Date(start)):view==='month'&&inMonth(t)?t:new Date(day);day.setHours(12,0,0,0);}view=v;start=monday(day);views.mark(view);paint();};
 const views=partSwitch([['month','月'],['week','週'],['day','日']],view,v=>setView(v),'表示'),[back,now,next]=stepButtons(n=>move(n));
 // 担当 and 状態, as Jobber's Team and Status above its schedule. 担当スタッフ sees only their own visits, so only 状態.
 // A person, a team or a state that is no longer there is left out of what comes back.
 const still=(list,was=[])=>was.filter(v=>list().some(x=>x.v===v));
 const whoList=()=>[{v:'',label:STATE.noWho},...Object.keys(TEAMS).map(t=>({v:t,label:t,face:faces(t,20,3)})),...STAFF.filter(s=>onSite(s)||sampleBookings().some(b=>whoOn(b).includes(s.name))).map(s=>({v:s.name,label:s.name,face:faces(s.name,20)}))];
 if(office&&!soloStaff())onlyWho=new Set(still(whoList,kept?.who));
 const whoChip=office&&!soloStaff()?filterChip('割り当て',whoList,w=>{onlyWho=w;paint();},{find:true,on:onlyWho}):null;
 const stateList=()=>[...(office?[{v:'need',label:'対応が必要'}]:[]),{v:'offered',label:STATE.offered},{v:'unpaid',label:STATE.unpaid},{v:'fixed',label:STATE.fixed},{v:'done',label:STATE.done},{v:'survey',label:'下見'},...(vendorSetting('recurring')==='on'?[{v:'planned',label:PLANNED}]:[])];
 onlyState=new Set(still(stateList,kept?.state));
 const stateChip=filterChip('対応状況',stateList,w=>{onlyState=w;paint();},{on:onlyState});
 const moreBtn=button(icon('ellipsis-h'),()=>bookings.openMenu('予約スケジュールの操作',[{text:'まとめて変更',check:!!picked,fn:()=>choose(!picked)},{text:'土日を隠す',check:hideEnds,fn:()=>weekend(!hideEnds)},{text:'日の表示で、時間を左から右に並べる',check:!!look.day,fn:()=>setLook({day:look.day?'':'across'})},{text:'同じ時間の予約を重ねて表示',check:!!look.lap,fn:()=>setLook({lap:look.lap?'':'lap'})},...KINDS.filter(([k])=>k!=='reminder'||role==='company_admin').map(([k,t])=>({text:t+'を表示',check:!hide.has(k),fn:()=>{hide.has(k)?hide.delete(k):hide.add(k);keepHidden(hide);paint();}}))],moreBtn),{class:'rough-chip-filter rough-cal-more2','aria-label':'ほかの操作','aria-haspopup':'menu','aria-expanded':'false',title:'ほかの操作'});
 side.addEventListener('dragover',e=>{if(!dragging?.dated)return;e.preventDefault();side.classList.add('is-over');});
 side.addEventListener('dragleave',e=>{if(!side.contains(e.relatedTarget))side.classList.remove('is-over');});
 side.addEventListener('drop',e=>{const d=dragging;if(!d?.dated)return;e.preventDefault();endDrag();bookings.scheduleUnset?.(d.no,paint);});
 node.append(el('div',{class:'rough-cal-bar'},sideHead,back,titleSlot,next,now,views,el('span',{class:'rough-cal-filters'},whoChip,stateChip,office?moreBtn:null)),
  body,
  legend);
 paint();
 // The size the table was laid out for; when the page or the left menu changes it, the rows and lanes are laid out again.
 function sizeKey(){const s=screen();return [s.h,node.clientWidth,scroller.clientWidth,legend.offsetHeight].join('|');}
 let waiting=0;const relayout=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(()=>{if(node.isConnected&&sizeKey()!==painted)paint();});};
 const watch=new ResizeObserver(relayout);
 // The line between 日時未確定の予約 and the table (14番): the table is laid out again for the room it has. The width kept from before is not a
 // move by hand, so the table opens where it does without one.
 if(office){let held=false;
  const edge=columnEdge(side,{name:'日時未確定の予約',key:'sukimakun-cal-side-w',min:SIDE_MIN,max:()=>Math.max(SIDE_MIN,Math.min(SIDE_MAX,body.clientWidth-TABLE_MIN)),
   set:w=>{w==null?body.style.removeProperty('--cal-side'):body.style.setProperty('--cal-side',w+'px');body.classList.toggle('is-slim',!!w&&w<SIDE_SLIM);if(!held)shownWeek='';relayout();}});
  for(const e of ['pointerdown','keydown'])edge.addEventListener(e,()=>{held=true;},{capture:true});body.append(edge);}
 const EVENTS=['vendor-settings','rough-shifts','rough-tasks','rough-events'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));addEventListener('resize',relayout);
 return {title:'予約スケジュール',titleIcon:'calendar-alt',headTip:headInfo(office?HEAD_TIP():OWN_TIP,'予約スケジュールの説明'),node,...(office?{add:()=>newWindow({kinds:true,me,role,paint}),addLabel:'新規作成'}:{}),refresh:()=>paint(),mount(){watch.observe(node);paint();if(placed)[scroller.scrollLeft,scroller.scrollTop]=placed;},
  dispose(){whoChip?.shut();stateChip.shut();watch.disconnect();cancelAnimationFrame(waiting);EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('resize',relayout);removeEventListener('dragend',endDrag);removeEventListener('popstate',stayed);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

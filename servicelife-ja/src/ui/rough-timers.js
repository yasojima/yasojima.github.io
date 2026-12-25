// The timers of a day's work, as Jobber's Timesheets (https://help.getjobber.com/en/articles/timesheets/ ,
// https://help.getjobber.com/hc/en-us/articles/7447924360855-Timers-and-Timesheets-in-the-Jobber-App ,
// https://help.getjobber.com/hc/en-us/articles/40508431059351-Track-Breaks-and-Review-Timesheets ): 出勤 starts 勤務
// (Jobber's General); a timer on a booking (作業) or of a time type (移動・休憩…) stops the one running; stopping a booking's
// timer goes back to 勤務; 退勤 stops everything. One person's own timers are on ダッシュボード and on the booking;
// 管理者権限以上 starts and stops anyone's on 勤怠 (Jobber: "You can start a timer for any team member from Timesheets") and on
// the booking's 作業時間 (Jobber's crew: the team members assigned to that visit). The records are kept in rough-staff.js.
import {el,button} from './elements.js';
import {toast,confirmPopup} from './rough-settings-view.js';
import {sampleBookings,heldTimes,teamOf,NOW,statusOf} from './rough-bookings-view.js';
import {punchOf,runOf,startTimer,stopTimer,clockHM,timerFloor,PART_KINDS,WORK_KIND,JOB_KIND,partName,nameOf,ymd,wall,plus24,shiftOf,isNight,isOvernight,lateForNight} from './rough-staff.js';

const pad=n=>String(n).padStart(2,'0');
const time=s=>wall(s).replace(/^0/,'');
const hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
export const nowHM=()=>clockHM(NOW);
export const todayOf=()=>ymd(new Date(NOW));
const dayBefore=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-1);return ymd(d);};
// The day a punch goes to: today, or the day before while its work (a night) is still open and today has none, or while a night shift of
// that day has not ended and the person comes late for it, after midnight (lateForNight).
// One place for 打刻くん and 勤怠管理's 今日の打刻 (a 管理者 pressing for someone).
export function punchDay(name){const n={hm:nowHM(),day:todayOf()},y=dayBefore(n.day),py=punchOf(name,y);
 if(!punchOf(name,n.day)&&(py?!py.to:lateForNight(name,y,n.hm)))return {day:y,at:plus24(n.hm),night:true};return {day:n.day,at:n.hm,night:false};}
// The same for the timers (a booking, the dashboard), except a day's work of yesterday left open (退勤 forgotten): only 打刻くん and 代わりに打刻
// close it, as they say whose day it is; a timer pressed this morning is today's.
export function workDay(who){const n=punchDay(who),p=n.night?punchOf(who,n.day):null;
 return p&&!isNight(p)&&!isOvernight(shiftOf(who,n.day))?{day:todayOf(),at:nowHM(),night:false}:n;}
// The person's times on bookings that day (alone or in a team): the booked date, an added date and a 下見 still to come.
export const bookingsOf=(who,date)=>sampleBookings().flatMap(b=>heldTimes(b).filter(h=>h.who&&ymd(new Date(h.from))===date&&(teamOf(h.who)||[h.who]).includes(nameOf(who)))
 .map(h=>({b,from:h.from,len:h.len||1,kind:b.survey&&!b.survey.done&&+new Date(b.survey.at)===h.from?'（下見）':b.at&&+new Date(b.at)===h.from?'':'（追加）'}))).sort((x,y)=>x.from-y.from);
// The bookings a person may time that day: their visits not finished yet (Jobber: a visit timer starts from a scheduled visit,
// and not again once the visit is complete), one line each.
export const jobsOn=(who,date)=>[...new Map(bookingsOf(who,date).filter(x=>statusOf(x.b)!=='done').map(x=>[x.b.no,x])).values()];
// The minutes between two 'HH:MM' as 0:42.
export const spanText=(from,to)=>{const m=Math.max(0,+to.slice(0,2)*60+ +to.slice(3,5)-(+from.slice(0,2)*60+ +from.slice(3,5)));return Math.floor(m/60)+':'+pad(m%60);};
// The time a timer has run so far (0:42), going on while it is on screen (one clock for every such place). day: the day its record is on, so a
// night's is counted past midnight.
let ticking=0;
const nowOn=day=>day&&day<todayOf()?plus24(nowHM()):nowHM();
export function elapsed(from,day=''){
 const node=el('span',{class:'rough-timer-elapsed','data-from':from,'data-day':day,text:spanText(from,nowOn(day))});
 if(!ticking)ticking=setInterval(()=>{const list=document.querySelectorAll('.rough-timer-elapsed[data-from]');if(!list.length){clearInterval(ticking);ticking=0;return;}
  list.forEach(x=>{x.textContent=spanText(x.dataset.from,nowOn(x.dataset.day));});},15e3);
 return node;
}
// Where a person is now: {state: off・done・work・run, key (the choice running), name, since (its time), text (the two in one line)}.
export function timerNow(who,date=workDay(who).day){
 const p=punchOf(who,date),at=(name,since)=>({name,since,text:name+(since?'（'+since+'）':'')});
 if(!p)return {state:'off',key:'',...at('未開始','')};
 if(p.to)return {state:'done',key:'',...at('退勤済み',time(p.from)+' 〜 '+time(p.to))};
 const r=runOf(who,date);
 if(r)return {state:'run',key:r.kind==='job'?'job:'+r.no:r.kind,...at(partName(r),time(r.from)+' から')};
 return {state:'work',key:'work',...at(WORK_KIND,time(timerFloor(who,date))+' から')};
}
const parse=key=>key.startsWith('job:')?['job',key.slice(4)]:[key,''];
const keyName=(who,date,key)=>{const [kind,no]=parse(key);return kind==='work'?WORK_KIND:kind==='job'?JOB_KIND+'（'+no+'）':partName({kind});};
// The choice of what to time next: 勤務, the person's bookings that day, then the time types (設定 › 勤怠管理).
export function timerChoice(who,date,current){
 const jobs=jobsOn(who,date);
 const s=el('select',{'aria-label':'タイマーの種類'},el('option',{value:'work',text:WORK_KIND}),
  jobs.length?el('optgroup',{label:JOB_KIND},jobs.map(x=>el('option',{value:'job:'+x.b.no,text:hm(x.from)+' '+x.b.no+' '+x.b.name+x.kind}))):null,
  el('optgroup',{label:'作業以外'},PART_KINDS.map(([v,l])=>el('option',{value:v,text:l}))));
 s.value=[...s.options].some(o=>o.value===current)?current:'work';
 return s;
}
// Starts a timer (key: 'work', 'job:受付番号' or a type) at at. Before the day's work has started, asks first and starts it.
// mine: the person is the one signed in.
export async function startFor(who,key,{at=workDay(who).at,date=workDay(who).day,mine=true,quiet=false}={}){
 const p=punchOf(who,date),name=keyName(who,date,key),[kind,no]=parse(key);
 if(p?.to){toast(nameOf(who)+'：今日の勤務は終わっています');return false;}
 if(!p&&!await confirmPopup('まだ出勤していません',[(mine?'':nameOf(who)+'は、')+'今日は、まだ出勤していません。',kind==='work'?'出勤を記録します（'+time(at)+'）。':'出勤を記録して、'+name+'のタイマーを始めます（'+time(at)+'）。'],{go:true,tip:'タイマーは、今日の勤務の中で使います。\n出勤すると、勤怠管理に今日の勤務が入ります。\n終える時は、ダッシュボードの「退勤」を押します。'}))return false;
 startTimer(who,date,kind,no,at);
 if(!quiet)toast((mine?'':nameOf(who)+'：')+(kind!=='work'?name+'のタイマーを始めました':p?'勤務に戻しました':'出勤しました')+'（'+time(at)+'）');return true;
}
// Stops the timer running (back to 勤務). The time it counted is said in the message.
export function stopFor(who,{at=workDay(who).at,date=workDay(who).day,mine=true}={}){
 const x=stopTimer(who,date,at);if(!x)return false;
 toast((mine?'':nameOf(who)+'：')+partName(x)+'のタイマーを止めました（'+time(x.from)+' 〜 '+time(at<x.from?x.from:at)+'、'+spanText(x.from,at)+'）');return true;
}
// A choice and its 開始 (choosing and starting are two controls). 開始 waits until something other than what runs is chosen.
// at: reads the start time chosen beside it ('' when it is not right: nothing starts); when: that time's box, put before 開始.
export function timerControls(who,{date=workDay(who).day,mine=true,at=null,when=null,done=()=>{}}={}){
 const now=timerNow(who,date),pick=timerChoice(who,date,now.key);
 const go=button('開始',async()=>{const t=at?at():workDay(who).at;if(!t)return;if(await startFor(who,pick.value,{date,mine,at:t}))done();},{class:'primary rough-timer-go','aria-label':(mine?'':nameOf(who)+'の')+'タイマーを開始'});
 const sync=()=>{go.disabled=pick.value===now.key;};pick.addEventListener('change',sync);sync();
 return el('span',{class:'rough-timer-pick'},pick,when,go);
}

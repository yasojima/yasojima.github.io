import {BELL,STATE} from './rough-bell-kinds.js';
import {sampleBookings,NOW_AT,statusOf,teamOf,lengthOf,workLate,surveyLate,workVisits,dayDone} from './rough-bookings-view.js';
import {ymd,clockMs,punchOf,runOf,shiftOf,workday,markOf,soloStaff,STAFF} from './rough-staff.js';

// What each person does now and what state each visit is in: one place, read by 地図, ダッシュボード, the booking's page and 予約スケジュール.
// It comes from what was pressed (向かっています, 到着, 作業を完了) and 勤怠's records, and only of whoever is on the booking now.
const ms=(date,hm)=>+new Date(date+'T00:00')+(+hm.slice(0,2)*60+ +hm.slice(3,5))*6e4,dayOf=t=>ymd(new Date(t));
export const nowMs=()=>clockMs(NOW_AT);
const todayOf=()=>dayOf(NOW_AT);
// A one-person business: that person goes to every booking.
const solo=()=>soloStaff()?STAFF[0].name:'';
export const goes=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
const finishedUp=b=>statusOf(b)==='done',finished=b=>finishedUp(b)||!!b.fieldDone;
// Completed on a date of several: what they pressed there before that is over.
const left=(b,name,t)=>workVisits(b).some(v=>dayDone(b,v.at)?.t>=t&&goes(v.staff||solo(),name));
// Who a 「向かっています」 is about: whoever goes, also when 管理者 pressed it for them.
export const goerOf=m=>m.goer||m.who;
export const waysOf=(b,name,date)=>(b.mails||[]).filter(m=>m.type==='day-of'&&goes(goerOf(m),name)&&dayOf(m.t)===date);
// When the customer was told they get there.
export const toldOf=m=>m?.mins?m.t+m.mins*6e4:null;
const goersOn=(b,date)=>[b.at?.slice(0,10)===date?b.staff||solo():'',...(Array.isArray(b.extra)?b.extra:[]).filter(x=>x.ok&&x.at.slice(0,10)===date).map(x=>x.staff),b.survey&&!b.survey.done&&b.survey.at.slice(0,10)===date?b.survey.staff:''].filter(Boolean);

// A person now: {kind, base (the booking they came to and have not left, also while 中抜け or already on the way to the next), coming (the one they are on the way to), way (its
// 「向かっています」), run}. Of several 「向かっています」 the last counts, and arriving at another booking (or a timer started there) ends it. A
// booking they came to is left only by arriving at another, by 作業を完了 or by 退勤: 「向かっています」 for the next is often sent while finishing.
export function personNow(name,date=todayOf(),now=nowMs()){
 const p=punchOf(name,date),run=runOf(name,date),mark=markOf(name,date),shift=shiftOf(name,date)||workday(name,date),live=date===todayOf(),out=p?.to?ms(date,p.to):0;
 const steps=[],own=b=>!['cancelled','offered'].includes(statusOf(b))&&goersOn(b,date).some(w=>goes(w,name));
 if(live)for(const b of sampleBookings()){
  for(const a of b.arrived||[])if(a.who===name&&dayOf(a.t)===date&&!left(b,name,a.t))steps.push({kind:'here',b,t:a.t,own:own(b)});
  if(own(b)&&!finished(b))for(const m of waysOf(b,name,date).filter(m=>!left(b,name,m.t)))steps.push({kind:'way',b,t:m.t,way:m,own:true});
 }
 const since=steps.sort((x,y)=>x.t-y.t).filter(s=>s.t>out),last=since.at(-1),here=since.findLast(s=>s.kind==='here'),job=run?.kind==='job'?sampleBookings().find(b=>b.no===run.no):null;
 let base=null,coming=null,way=null;
 const timed=!!job&&own(job)&&!finished(job)&&!left(job,name,ms(date,run.from));
 if(timed)base=job;else if(here?.own&&!finished(here.b))base=here.b;
 if(last?.kind==='way'&&last.b!==base&&!(timed&&last.t<ms(date,run.from))){coming=last.b;way=last.way;}
 const off=mark&&mark.kind!=='late'||!shift;
 // 退勤 ends all of it.
 if(p?.to)base=coming=way=null;
 const kind=!p?off?'away':live&&now<ms(date,shift.from)?'before':'none':p.to||!live?'left':run?.kind==='break'?'break':coming||run?.kind==='drive'?'moving':base?job===base?'work':'here':'idle';
 return {kind,base,coming,way,run,punch:p,shift,mark,live};
}

// When the last of those who go on a day went home (退勤), once the visit has begun or one of them has been there. null: one of them is still at work, or none has clocked in.
const goersOf=who=>who?teamOf(who)||[who]:[];
function wentHome(b,at,who,now){
 const date=at.slice(0,10),names=goersOf(who),ps=names.map(n=>punchOf(n,date)).filter(Boolean);
 if(date!==todayOf()||!ps.length||ps.some(p=>!p.to))return null;
 return +new Date(at)<=now||(b.arrived||[]).some(a=>names.includes(a.who)&&dayOf(a.t)===date)?Math.max(...ps.map(p=>ms(date,p.to))):null;}
const daysOf=b=>[{at:b.at,staff:b.staff||solo()},...(Array.isArray(b.extra)?b.extra:[]).filter(x=>x.ok)].sort((x,y)=>x.at.localeCompare(y.at));
// Everyone went home on its last day without 作業を完了: {t (when), who}. 予約一覧 calls it 作業未完了 from then on, not only from the next morning.
export function leftUndone(b,now=nowMs()){
 if(!b.at||b.fieldDone||statusOf(b)!=='fixed')return null;const last=daysOf(b).at(-1),t=wentHome(b,last.at,last.staff,now);return t?{t,who:last.staff}:null;}

// The state of a visit: {key, word, color}. key: done・now (someone is there)・coming・late (its time is over: 作業の遅れ・下見の遅れ while they are still at work; 作業未完了 once
// they went home without 作業を完了)・wait (not settled with the customer)・plan. A team is at work once one of them is there.
const read=(key,word,color)=>({key,word,color});
// Past its time: 作業の遅れ・下見の遅れ (Jobber's Late) until 予約一覧 turns it into 作業未完了・下見未完了 the next morning, by its own rule.
const late=(b,survey)=>read('late',survey?(surveyLate(b)?BELL.surveyLate:'下見の遅れ'):workLate(b)?BELL.workLate:'作業の遅れ','red');
export function visitNow(b,at,kind='work',now=nowMs()){
 const date=at.slice(0,10),s=statusOf(b),survey=kind==='survey';
 if(survey&&b.survey.done)return read('done',STATE.surveyDone,'green');
 if(!survey&&s!=='done'&&dayDone(b,at))return read('done',STATE.done,'green');
 if(!survey){if(s==='done')return read('done',STATE.done,'green');if(b.fieldDone)return read('done',BELL.workDone,'green');}
 const who=survey?b.survey.staff:kind==='extra'?(b.extra||[]).find(x=>x.at===at)?.staff:b.staff||solo(),names=date===todayOf()?goersOf(who):[],on=names.map(n=>personNow(n,date,now));
 if(on.some(x=>x.base===b))return read('now',STATE.working,'green');
 if(survey)return +new Date(at)+(b.survey.len||1)*36e5<now?late(b,true):read('plan',STATE.survey,'grey');
 if(s==='offered')return read('wait',STATE.offered,'grey');
 if(on.some(x=>x.coming===b))return read('coming',STATE.moving,'orange');
 if(s==='fixed'&&wentHome(b,at,who,now))return daysOf(b).at(-1).at.slice(0,10)>date?read('plan',STATE.fixed,'grey'):read('late',BELL.workLate,'red');
 if(s==='unpaid')return read('plan',STATE.unpaid,'grey');
 return at.slice(11,16)!=='00:00'&&+new Date(at)+lengthOf(b)*36e5<now?late(b):read('plan','これから','grey');
}
// What is said of a visit today where its status usually stands: the work itself, once it has begun or should have ended, until the office has closed it. null: nothing to say.
export function workNow(b,at,kind='work'){
 if(kind!=='survey'&&b.status!=='cancelled'&&statusOf(b)!=='done'&&dayDone(b,at))return visitNow(b,at,kind);
 if(!at||at.slice(0,10)!==todayOf()||b.status==='cancelled')return null;const x=visitNow(b,at,kind);return ['now','coming','late'].includes(x.key)||b.fieldDone&&!finishedUp(b)?x:null;}

// The visits of a day (作業・追加の日時・下見): this person's, or everyone's for 管理者権限以上 (Jobber: unassigned work last).
export function visitsOfDay(date,me='',admin=true){
 const rows=[],mine=w=>admin||goes(w,me);
 for(const b of sampleBookings()){
  if(b.status==='cancelled')continue;
  if(b.survey&&b.survey.at.slice(0,10)===date&&mine(b.survey.staff))rows.push({b,at:b.survey.at,kind:'survey',who:b.survey.staff});
  if(!b.at)continue;
  if(b.at.slice(0,10)===date&&mine(b.staff))rows.push({b,at:b.at,kind:'work',who:b.staff});
  if(Array.isArray(b.extra))for(const x of b.extra)if(x.ok&&x.at.slice(0,10)===date&&mine(x.staff))rows.push({b,at:x.at,kind:'extra',who:x.staff});
 }
 return rows.sort((a,b)=>(!a.who-!b.who)||a.at.localeCompare(b.at));
}

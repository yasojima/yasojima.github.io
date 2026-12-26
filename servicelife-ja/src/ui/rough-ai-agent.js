// スキマくんAI in the page: the app's own lists at the time of asking, what this person may do,
// and the screens' own save rules, for the agent and its checker. What the model reads and what code
// checks is in rough-ai-core.js and rough-ai-check.js (also run by the test bench
// 試作/20261128_セクション統合/ai-eval). Nothing is saved here: the assistant shows the draft and a
// person presses the button that saves it.
import {askModel,logCheck,logMissed} from '../core/test-ai.js';
import {helpTopics,inMenu} from './rough-help-data.js';
import {STAFF,people,ymd as staffDay} from './rough-staff.js';
import {TREND_SPAN,spanOf,trendAll,trendOf} from './rough-attendance.js';
import {submitOn,cameShift,handIn,todayNow} from './rough-shift-submit.js';
import {idOf,shiftState,keepShifts} from './rough-staff.js';
import {shiftBook} from './rough-ai-shift-book.js';
import * as expenses from './rough-expenses-view.js';
import {sampleBookings,NOW,CARS} from './rough-bookings-view.js';
import * as taskStore from './rough-tasks.js';
import {work} from './rough-work-store.js';
import {companySnapshot,servicePrices,companyDay,gstIncluded} from './rough-settings-view.js';
import {profitOf,rangeOf,before,periodNumbers,owedNow,visitsOn,spentByKind,duesNow,payDaysOf,saleDay} from './rough-reports-view.js';
import {mediumName} from './rough-ads.js';
import {dmId,canSeeRoom} from './rough-chat-store.js';
import {involves,opensBookings,isAdmin} from './rough-chores.js';
import {roughOpens} from './rough-menu.js';
import {assets,dueState,licenceProblems,saveLicence,canEditLicence,files,keepAssets} from './rough-assets.js';
import {ACTS} from './rough-ai-acts.js';
import {makeAgent} from './rough-ai-core.js';
import {JOBS} from './rough-ai-core.js';
export {OUT_OF_SCOPE} from './rough-ai-core.js';
// What this person can ask for: nothing of シフトの提出 where it is not used, and no list of the others for one's own shifts only.
// Whose bookings this person may see: the same for an answer and for a card drawn again.
export const maySee=(b,me,role)=>opensBookings(role)||involves(b,me);
export const jobsFor=role=>JOBS.map(j=>j[0]!=='shift'?j:[j[0],submitOn()?j[1]:'シフトの確認',[submitOn()?'来週のシフトを出したい。〇日は休みたい':'',isAdmin(role)&&!solo()?'〇〇さんのシフトを教えて':'私のシフトを教えて',submitOn()&&isAdmin(role)?'未提出のシフトを教えて':''].filter(Boolean).reduce((s,x)=>s+(s==='例：'?'':'／')+x,'例：')]);

const {solo,tasks}=taskStore;
// --- The numbers of 集計レポート and its 定期送信 (日報・週報・月報・年報), for the AI's answers ---
// 2026-12-12 本人「レポートの数字とAIの答えが食い違う懸念は、完全に潰す」: every number is periodNumbers'
// (the same function as the reports and their mails); nothing is counted again here. The lists are the
// bookings behind a number (periodNumbers' own rows), and the checker answers only when they add up to it.
const ymd=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}/.test(t)?t.slice(0,10):companyDay(+new Date(t));
const cal=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
const bk=b=>({no:b.no,name:b.name});
function reportOf(from,to,role){
 const n=periodNumbers(from,to),F=n.F;
 const pays=F.pays.map(x=>({...bk(x.b),day:ymd(x.t),how:x.how,sum:x.sum}));
 const cancels=n.cancels.map(x=>({no:x.no,name:x.name,day:ymd(x.t),sum:x.sum})),tips=n.tips.map(x=>({no:x.no,name:x.name,day:ymd(x.t),how:x.how,sum:x.sum}));
 return {from,to,sales:n.sales,collected:n.collected,booked:n.booked,done:n.done,avg:n.avg,cancelN:n.cancelN,cancelSum:n.cancelSum,refundN:n.refundN,refundSum:n.refundSum,
  tipN:n.tipN,tipSum:n.tipSum,adAsked:n.adAsked,adJobs:n.adJobs,adRevenue:n.adRevenue,adCost:n.adCost,spent:n.spent,staff:n.staff,fees:n.fees,profit:n.profit,payDays:n.payDays,payDaysN:payDaysOf(from,to).n,
  lists:{collected:pays,refund:pays.filter(x=>x.how==='返金').map(x=>({...x,sum:-x.sum})),booked:F.booked.map(b=>({...bk(b),day:ymd(b.at||b.got)})),done:F.done.map(b=>({...bk(b),day:saleDay(b)})),cancel:cancels,tip:tips,
   ad:n.media.filter(r=>r.k).map(r=>({medium:mediumName(r.k),asked:r.list.length,jobs:r.jobs.length,revenue:r.revenue,cost:r.cost}))},
  // チップの人ごと: only for 管理者権限以上, as the チップ tab of 集計レポート.
  tipBy:isAdmin(role)?n.tipBy.map(x=>({who:x.who,company:x.company,own:x.own,sum:x.sum})):null};
}
// 未払い of the mails (送る時点): 集計レポートの owedNow. due: the bill's due date, or none before it is billed.
const unpaid=()=>owedNow().list.map(x=>({no:x.no,name:x.name,sum:x.sum,due:x.due||''}));
// お金の期日, now (集計レポートの duesNow, as the 日報 and the dashboard): 請求書の期日切れ・1日以内 (late, soon) and, apart,
// the payment asked before the work (payLate, paySoon). sum: what is still to be paid.
const dues=()=>{const d=duesNow(),m=x=>({no:x.b.no,bill:x.no,name:x.b.name,sum:x.sum,due:x.due!=null?ymd(x.due):''});
 return {late:d.late.map(m),soon:d.soon.map(m),payLate:d.payLate.map(m),paySoon:d.paySoon.map(m)};};
// The visits of a day, the same as on 予約スケジュール and in 日報の「明日の予定」 (visitsOn), and whether this person sees one there.
const dayVisits=day=>visitsOn(day).map(v=>({no:v.b.no,at:v.at,kind:v.kind}));
const seesVisit=(v,me,role)=>visitsOn(v.at.slice(0,10),opensBookings(role)?'':me).some(x=>x.b.no===v.no&&x.at===v.at&&x.kind===v.kind);
// 上半期・下半期: the halves of the financial year of rough-country.js (as the 定期送信's), the latest one of
// that name that has begun; the half before is the six months before it.
function rangeWith(k){
 if(k!=='half1'&&k!=='half2')return rangeOf(k);
 const [fy]=rangeOf('fy'),[y,m]=fy.split('-').map(Number),s=m-1,today=rangeOf('today')[0];
 if(k==='half1')return [cal(y,s,1),cal(y,s+6,0)];
 return today>=cal(y,s+6,1)?[cal(y,s+6,1),cal(y,s+12,0)]:[cal(y-1,s+6,1),cal(y,s,0)];
}
const beforeWith=(k,from,to)=>{if(k!=='half1'&&k!=='half2')return before(k,from,to);const [y,m]=from.split('-').map(Number);return [cal(y,m-7,1),cal(y,m-1,0)];};
// The chat a task goes to, the same as a task given in 社内チャット: one's own in 現場 (マイチャット
// for one person), someone else's in the chat with them.
export const roomFor=(me,who)=>solo()?'me':!who||who===me?'genba':dmId(me,who);
// now: the sample's today (the screens' 今日). clock: the real time, shown in the company's time zone.
// rules: the screens' save rules, when they lend them (経費の追加・タスクの追加); not written again here.
const context=(me,role)=>({now:NOW,clock:Date.now(),timezone:companySnapshot().timezone,solo:solo(),staff:STAFF.map(s=>s.name),kinds:expenses.KINDS,pays:expenses.PAYS,cars:CARS,routes:work.routes,
 bookings:sampleBookings().map(b=>({no:b.no,name:b.name,at:b.at||'',service:b.service,address:b.address||'',media:(b.media||[]).map(m=>({kind:m.kind}))})),
 // シフト (rough-ai-shift.js): the days, the states and the counts as 勤怠管理 has them.
 shiftBook:shiftBook(me,role),
 tasks:tasks().map(t=>({id:t.id,text:t.text,who:taskStore.personName(t.who),by:taskStore.personName(t.by),due:t.due||'',time:t.time||'',done:!!t.done})),
 shiftsOn:(day,who)=>people(who).map(x=>({who:x,...(cameShift(x,day)||{})})).filter(s=>s.from),expenseTotal:expenses.expenseTotal,roomFor,
 // The prices of 設定「サービスと料金」 and the money of 集計レポート, from their own parts (the same numbers as the screens).
 prices:servicePrices(),money:(from,to)=>{const p=profitOf(from,to);return {sales:p.sales,spent:p.spent,staff:p.staff,fees:p.fees,profit:p.profit};},
 // With GST applied for, 売上・経費・人件費・利益 are before tax (as the reports and their mails say).
 gstOn:gstIncluded(),byKind:spentByKind,range:rangeWith,before:beforeWith,
 report:(from,to)=>reportOf(from,to,role),unpaid,dues,dayVisits,
 // 勤怠の傾向 (rough-attendance.js, the same numbers as 集計レポート's 「勤怠」): 管理者権限以上 only, as that tab is shown
 // only to them. Approved leave is not in it (Fair Work Act, 国別の別紙 AU 8).
 attendance:isAdmin(role)?{months:TREND_SPAN,span:m=>spanOf(m,staffDay(new Date(NOW))),all:trendAll,one:trendOf,submit:submitOn()}:null,
 // ヘルプ (the same list as the help page), and the how-to questions it did not answer, kept for its upkeep.
 help:helpTopics(inMenu,isAdmin(role),role!=='technician'),missed:logMissed,
 // 資格・許可証 (the acts read and check them: rough-ai-acts.js).
 licences:assets.licences.map(l=>({id:l.id,who:l.who,name:l.name,number:l.number||'',due:l.due||'',file:l.file||''})),dueState,
 can:{seeBooking:no=>{const b=sampleBookings().find(x=>x.no===no);return !!b&&maySee(b,me,role);},seeVisit:v=>seesVisit(v,me,role),
  giveTask:who=>taskStore.canGiveTasks(role)||who===me,expense:roughOpens(role,'/expenses/'),room:id=>canSeeRoom(id,me,role),
  act:(kind,v)=>!!ACT_CAN[kind]?.(v,me,role),
  // 集計レポート is in this person's menu (the menu follows the role).
  tipPeople:isAdmin(role),
  reports:[...document.querySelectorAll('nav.menu a')].some(a=>(a.getAttribute('href')||'').replace(/^#[a-z_]*/,'')==='/reports/')},
 rules:{expense:expenses.expenseProblems,task:taskStore.taskProblems,licence:licenceProblems}});
const agent=makeAgent(context,askModel,logCheck);
// image: a receipt photo as JPEG base64 (optional). prev: the turn before ({text, answer, done}), so
// 「違う」, the details after a choice and changes to a draft are read with it.
// Resolves to {ok:false, reason} or {ok:true, job, ...}.
export const ask=(text,me,image='',prev=null,role='company_admin',doc='')=>agent.ask(text,me,image,prev,role,doc);

// Who may do an act, by the screens' own permission rules.
const ACT_CAN={licence:(v,me,role)=>roughOpens(role,'/licenses/')&&canEditLicence(role,me,v.who,taskStore.solo()),
 // One's own; 管理者権限以上 puts one in for someone (代わりに入力).
 shift:(v,me,role)=>roughOpens(role,'/tech-team/')&&(isAdmin(role)||idOf(v.who)===idOf(me))};
// The person said yes (「こちらでよろしいですか」→「いいよ」, or pressed はい) to an act's evidence: the AI saves it
// for them with the screen's own save, after its save rules and the permission once more (the data may
// have changed since the draft). file: the paper attached in the panel (kept in this page only).
// Resolves to {ok:true, ref:{type,id}, before} (before: what to put back with 取り消す) or {ok:false, reason}.
export const ACT_SAVE={
 licence(d,me,role,file=null){
  const l=assets.licences.find(x=>x.id===d.id);if(!l)return {ok:false,reason:'この資格・免許は、もうありません。'};
  const next=ACTS.licence.values(l,d),bad=licenceProblems(next);
  if(bad.length)return {ok:false,reason:bad[0][1]};
  if(!ACT_CAN.licence(next,me,role))return {ok:false,reason:ACTS.licence.denied};
  const before={number:l.number||'',due:l.due||'',file:l.file||'',url:files.get(l.id)||null};
  saveLicence(l,next,file);return {ok:true,ref:{type:'licence',id:l.id},before};
 },
 // シフトを提出: the screen's own handIn, with the days off of the company and 休暇 left as they were kept (as its window does).
 shift(d,me,role){
  const c={shiftBook:shiftBook(me,role)},f=ACTS.shift.find(c,d.id),stop=ACTS.shift.stop(c,f,d);
  if(stop)return {ok:false,reason:stop};
  if(!ACT_CAN.shift(d,me,role))return {ok:false,reason:ACTS.shift.denied};
  const miss=ACTS.shift.missing(f,d);if(miss.length)return {ok:false,reason:'まだ'+miss.join('・')+'が分かりません。'};
  const id=idOf(d.who),was=shiftState.subs?.[d.from]?.[id]||null,days={};
  for(const x of f.days){if(!x.shut)days[x.day]=d.days[x.day]??null;else if(was?.days&&x.day in was.days)days[x.day]=was.days[x.day];}
  const before={from:d.from,was:was?structuredClone(was):null};
  handIn(d.who,d.from,days,d.note||'',me,NOW,todayNow());
  before.after=JSON.stringify(shiftState.subs[d.from][id]);
  return {ok:true,ref:{type:'shift',id:id+'|'+d.from+'~'+d.to},before};
 },
};
// 取り消す after the AI saved: what was there before goes back, through the same save and permission.
export const ACT_UNDO={
 licence(ref,before,me,role){
  const l=assets.licences.find(x=>x.id===ref.id);if(!l)return {ok:false,reason:'この資格・免許は、もうありません。'};
  const next={who:l.who,name:l.name,number:before.number,due:before.due};
  if(!ACT_CAN.licence(next,me,role))return {ok:false,reason:ACTS.licence.denied};
  saveLicence(l,next);
  const now=files.get(l.id);if(now&&now!==before.url)URL.revokeObjectURL(now.url);
  if(before.url)files.set(l.id,before.url);else files.delete(l.id);
  if(before.file)l.file=before.file;else delete l.file;
  keepAssets();return {ok:true,ref};
 },
 // シフトの提出: as it was before (handed in before, or not yet), only while the period is still taken.
 shift(ref,before,me,role){
  const [id]=ref.id.split('|'),who=STAFF.find(p=>p.id===id)?.name||id,b=shiftBook(me,role);
  if(!b.open||b.open.from!==before.from)return {ok:false,reason:'この期間のシフトは、もう受け付けていないため、取り消せません。'};
  if(!ACT_CAN.shift({who},me,role))return {ok:false,reason:ACTS.shift.denied};
  const list=(shiftState.subs||={})[before.from]||={};
  // Someone changed it on 勤怠管理 since: that is not taken back with it.
  if(JSON.stringify(list[id])!==before.after)return {ok:false,reason:'提出した後に、このシフトが勤怠管理で変わったため、取り消せません。直す時は、勤怠管理で直してください。'};
  if(before.was)list[id]=before.was;else delete list[id];
  keepShifts();return {ok:true,ref,handed:!!before.was};
 },
 // A task: removed as 社内チャット removes it, only by those who may delete tasks there.
 task(ref,before,me,role){
  const t=taskStore.taskById(ref.id);if(!t)return {ok:false,reason:'このタスクは、もうありません。'};
  if(!taskStore.canDeleteTask(t,me,role))return {ok:false,reason:'タスクの削除は、今の権限ではできません。社内チャットで管理者に頼んでください。'};
  taskStore.removeTask(t);return {ok:true,ref};
 },
};
// May this person take it back (the 取り消す button is shown only then).
export const canUndo=(ref,me,role)=>ref.type==='task'?!!(t=>t&&taskStore.canDeleteTask(t,me,role))(taskStore.taskById(ref.id)):['licence','shift'].includes(ref.type);

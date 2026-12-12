// スキマくんAI in the page: the app's own lists at the time of asking, what this person may do,
// and the screens' own save rules, for the agent and its checker. What the model reads and what code
// checks is in rough-ai-core.js and rough-ai-check.js (also run by the test bench
// 試作/20261128_セクション統合/ai-eval). Nothing is saved here: the assistant shows the draft and a
// person presses the button that saves it.
import {askModel,logCheck,logMissed} from '../core/test-ai.js';
import {helpTopics,inMenu} from './rough-help-data.js';
import {STAFF,shiftOf,people} from './rough-staff.js';
import * as expenses from './rough-expenses-view.js';
import {sampleBookings,NOW,CARS,amount,taken,dueOf,allTips} from './rough-bookings-view.js';
import * as taskStore from './rough-tasks.js';
import {work} from './rough-work-store.js';
import {companySnapshot,servicePrices,companyDay} from './rough-settings-view.js';
import {profitOf,rangeOf,before,periodNumbers} from './rough-reports-view.js';
import {mediumName} from './rough-ads.js';
import {dmId,canSeeRoom} from './rough-chat-store.js';
import {involves,opensBookings,isAdmin} from './rough-chores.js';
import {roughOpens} from './rough-menu.js';
import {assets,dueState,licenceProblems,saveLicence,canEditLicence,files,keepAssets} from './rough-assets.js';
import {ACTS} from './rough-ai-acts.js';
import {makeAgent} from './rough-ai-core.js';
export {JOBS,OUT_OF_SCOPE} from './rough-ai-core.js';

const {solo,tasks}=taskStore;
// --- The numbers of 集計レポート and its 定期送信 (日報・週報・月報・年報), for the AI's answers ---
// 2026-12-12 本人「レポートの数字とAIの答えが食い違う懸念は、完全に潰す」: every number is periodNumbers'
// (the same function as the reports and their mails); nothing is counted again here. The lists are the
// bookings behind a number, and the checker answers only when they add up to it.
const ymd=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}/.test(t)?t.slice(0,10):companyDay(+new Date(t));
const inRange=(t,from,to)=>{if(t==null)return false;const d=ymd(t);return d>=from&&d<=to;};
const r2=n=>Math.round(n*100)/100;
const cal=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
const bk=b=>({no:b.no,name:b.name});
function reportOf(from,to,role){
 const n=periodNumbers(from,to),F=n.F;
 const pays=F.pays.map(x=>({...bk(x.b),day:ymd(x.t),how:x.how,sum:x.sum}));
 // キャンセル and チップ are counted inside periodNumbers without their lists: the same choice of bookings
 // (the day of 取り消し, the day of the tip), checked against its count and sum below.
 const cancels=sampleBookings().filter(b=>b.status==='cancelled'&&inRange(b.cancelAt,from,to)).map(b=>({...bk(b),day:ymd(b.cancelAt),sum:amount(b)}));
 const tips=allTips().filter(x=>inRange(x.t,from,to)).map(x=>({...bk(x.b),day:ymd(x.t),how:x.how||'',sum:x.sum}));
 return {from,to,sales:n.sales,collected:n.collected,booked:n.booked,done:n.done,avg:n.avg,cancelN:n.cancelN,cancelSum:n.cancelSum,refundN:n.refundN,refundSum:n.refundSum,
  tipN:n.tipN,tipSum:n.tipSum,adAsked:n.adAsked,adJobs:n.adJobs,adRevenue:n.adRevenue,adCost:n.adCost,spent:n.spent,staff:n.staff,profit:n.profit,
  lists:{collected:pays,refund:pays.filter(x=>x.how==='返金').map(x=>({...x,sum:-x.sum})),booked:F.booked.map(b=>({...bk(b),day:ymd(b.at||b.got)})),done:F.done.map(b=>({...bk(b),day:ymd(b.at)})),cancel:cancels,tip:tips,
   ad:n.media.filter(r=>r.k).map(r=>({medium:mediumName(r.k),asked:r.list.length,jobs:r.jobs.length,revenue:r.revenue,cost:r.cost}))},
  // チップの人ごと: only for 管理者権限以上, as the チップ tab of 集計レポート.
  tipBy:isAdmin(role)?n.tipBy.map(x=>({who:x.who,company:x.company,own:x.own,sum:x.sum})):null};
}
// 未払い of the mails (送る時点): finished, not yet paid, not written off (集計レポートの owed; until that
// file exports it, the same rule here). due: the bill's due date, or none before it is billed.
const owedOf=b=>b.status==='done'&&!!b.at&&!b.paid&&!b.bad?Math.max(0,r2(amount(b)-taken(b)+(b.refunded||0))):0;
const unpaid=()=>sampleBookings().map(b=>({...bk(b),sum:owedOf(b),due:dueOf(b)!=null?ymd(dueOf(b)):''})).filter(x=>x.sum>0).sort((x,y)=>y.sum-x.sum);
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
// rules: the screens' save rules, when they lend them (経費の申請・タスクの追加); not written again here.
const context=(me,role)=>({now:NOW,clock:Date.now(),timezone:companySnapshot().timezone,solo:solo(),staff:STAFF.map(s=>s.name),kinds:expenses.KINDS,pays:expenses.PAYS,cars:CARS,routes:work.routes,
 bookings:sampleBookings().map(b=>({no:b.no,name:b.name,at:b.at||'',service:b.service,address:b.address||'',...(b.status==='cancelled'?{cancelled:true}:{})})),
 tasks:tasks().map(t=>({id:t.id,text:t.text,who:taskStore.personName(t.who),by:taskStore.personName(t.by),due:t.due||'',time:t.time||'',done:!!t.done})),
 shiftsOn:(day,who)=>people(who).map(x=>({who:x,...(shiftOf(x,day)||{})})).filter(s=>s.from),expenseTotal:expenses.expenseTotal,roomFor,
 // The prices of 設定「サービスと料金」 and the money of 集計レポート, from their own parts (the same numbers as the screens).
 prices:servicePrices(),money:(from,to)=>{const p=profitOf(from,to);return {sales:p.sales,spent:p.spent,staff:p.staff,profit:p.profit};},
 byKind:expenses.expenseByKind,range:rangeWith,before:beforeWith,
 report:(from,to)=>reportOf(from,to,role),unpaid,
 // ヘルプ (the same list as the help page), and the how-to questions it did not answer, kept for its upkeep.
 help:helpTopics(inMenu,isAdmin(role)),missed:logMissed,
 // 資格・許可証 (the acts read and check them: rough-ai-acts.js).
 licences:assets.licences.map(l=>({id:l.id,who:l.who,name:l.name,number:l.number||'',due:l.due||'',file:l.file||''})),dueState,
 can:{seeBooking:no=>{const b=sampleBookings().find(x=>x.no===no);return !!b&&(opensBookings(role)||involves(b,me));},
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
const ACT_CAN={licence:(v,me,role)=>roughOpens(role,'/licenses/')&&canEditLicence(role,me,v.who,taskStore.solo())};
// The person said yes (「これでいいですか」→「いいよ」, or pressed はい) to an act's evidence: the AI saves it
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
 // A task: removed as 社内チャット removes it, only by those who may delete tasks there.
 task(ref,before,me,role){
  const t=taskStore.taskById(ref.id);if(!t)return {ok:false,reason:'このタスクは、もうありません。'};
  if(!taskStore.canDeleteTask(t,me,role))return {ok:false,reason:'タスクの削除は、今の権限ではできません。社内チャットで管理者に頼んでください。'};
  taskStore.removeTask(t);return {ok:true,ref};
 },
};
// May this person take it back (the 取り消す button is shown only then).
export const canUndo=(ref,me,role)=>ref.type==='task'?!!(t=>t&&taskStore.canDeleteTask(t,me,role))(taskStore.taskById(ref.id)):ref.type==='licence';

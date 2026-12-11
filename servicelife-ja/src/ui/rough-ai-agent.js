// スキマくんAI in the page: the app's own lists at the time of asking, what this person may do,
// and the screens' own save rules, for the agent and its checker. What the model reads and what code
// checks is in rough-ai-core.js and rough-ai-check.js (also run by the test bench
// 試作/20261128_セクション統合/ai-eval). Nothing is saved here: the assistant shows the draft and a
// person presses the button that saves it.
import {askModel,logCheck,logMissed} from '../core/test-ai.js';
import {helpTopics} from './rough-help-data.js';
import {STAFF,shiftOf,people} from './rough-staff.js';
import * as expenses from './rough-expenses-view.js';
import {sampleBookings,NOW,CARS} from './rough-bookings-view.js';
import * as taskStore from './rough-tasks.js';
import {work} from './rough-work-store.js';
import {companySnapshot,servicePrices} from './rough-settings-view.js';
import {profitOf,rangeOf,before} from './rough-reports-view.js';
import {dmId,canSeeRoom} from './rough-chat-store.js';
import {involves,opensBookings} from './rough-chores.js';
import {roughOpens} from './rough-menu.js';
import {assets,dueState,licenceProblems,saveLicence,canEditLicence,files,keepAssets} from './rough-assets.js';
import {ACTS} from './rough-ai-acts.js';
import {makeAgent} from './rough-ai-core.js';
export {JOBS,OUT_OF_SCOPE} from './rough-ai-core.js';

const {solo,tasks}=taskStore;
// The chat a task goes to, the same as a task given in 社内チャット: one's own in 現場 (マイチャット
// for one person), someone else's in the chat with them.
export const roomFor=(me,who)=>solo()?'me':!who||who===me?'genba':dmId(me,who);
// now: the sample's today (the screens' 今日). clock: the real time, shown in the company's time zone.
// rules: the screens' save rules, when they lend them (経費の申請・タスクの追加); not written again here.
const context=(me,role)=>({now:NOW,clock:Date.now(),timezone:companySnapshot().timezone,solo:solo(),staff:STAFF.map(s=>s.name),kinds:expenses.KINDS,pays:expenses.PAYS,cars:CARS,routes:work.routes,
 bookings:sampleBookings().map(b=>({no:b.no,name:b.name,at:b.at||'',service:b.service,address:b.address||''})),
 tasks:tasks().map(t=>({id:t.id,text:t.text,who:taskStore.personName(t.who),by:taskStore.personName(t.by),due:t.due||'',time:t.time||'',done:!!t.done})),
 shiftsOn:(day,who)=>people(who).map(x=>({who:x,...(shiftOf(x,day)||{})})).filter(s=>s.from),expenseTotal:expenses.expenseTotal,roomFor,
 // The prices of 設定「サービスと料金」 and the money of 集計レポート, from their own parts (the same numbers as the screens).
 prices:servicePrices(),money:(from,to)=>{const p=profitOf(from,to);return {sales:p.sales,spent:p.spent,staff:p.staff,profit:p.profit};},
 byKind:expenses.expenseByKind,range:rangeOf,before,
 // ヘルプ (the same list as the help page), and the how-to questions it did not answer, kept for its upkeep.
 help:helpTopics(),missed:logMissed,
 // 資格・許可証 (the acts read and check them: rough-ai-acts.js).
 licences:assets.licences.map(l=>({id:l.id,who:l.who,name:l.name,number:l.number||'',due:l.due||'',file:l.file||''})),dueState,
 can:{seeBooking:no=>{const b=sampleBookings().find(x=>x.no===no);return !!b&&(opensBookings(role)||involves(b,me));},
  giveTask:who=>taskStore.canGiveTasks(role)||who===me,expense:roughOpens(role,'/expenses/'),room:id=>canSeeRoom(id,me,role),
  act:(kind,v)=>!!ACT_CAN[kind]?.(v,me,role),
  // 集計レポート is in this person's menu (the menu follows the role).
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

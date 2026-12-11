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
 can:{seeBooking:no=>{const b=sampleBookings().find(x=>x.no===no);return !!b&&(opensBookings(role)||involves(b,me));},
  giveTask:who=>taskStore.canGiveTasks(role)||who===me,expense:roughOpens(role,'/expenses/'),room:id=>canSeeRoom(id,me,role),
  // 集計レポート is in this person's menu (the menu follows the role).
  reports:[...document.querySelectorAll('nav.menu a')].some(a=>(a.getAttribute('href')||'').replace(/^#[a-z_]*/,'')==='/reports/')},
 rules:{expense:expenses.expenseProblems,task:taskStore.taskProblems}});
const agent=makeAgent(context,askModel,logCheck);
// image: a receipt photo as JPEG base64 (optional). prev: the turn before ({text, answer, done}), so
// 「違う」, the details after a choice and changes to a draft are read with it.
// Resolves to {ok:false, reason} or {ok:true, job, ...}.
export const ask=(text,me,image='',prev=null,role='company_admin')=>agent.ask(text,me,image,prev,role);

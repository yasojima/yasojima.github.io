// Tasks (made in 社内チャット) and reminders (made on the dashboard), shared by both
// screens so a task is entered once and shows in both places. Sample rows only,
// kept in this browser tab; nothing is saved on a server.
import {postMessage,T,roomKey} from './rough-chat-store.js';
import {NOW} from './rough-bookings-view.js';
import {idOf,nameOf,soloStaff} from './rough-staff.js';
import {roughOn} from './rough-mode.js';
const STORE='sukimakun-preview-tasks-8';
const TASKS=[
 {id:'t1',text:'Henry Wrightさんの不用品回収：前日までに、運び出す品物をお客様に写真で確かめる',who:'Marcus Bell',by:'Priya Nair',due:'2026-12-07',room:'genba',done:false,ref:{type:'booking',id:'R-0000001009'},media:[{kind:'photo',subject:'boxes'}],at:T('12-07 17:05')},
 {id:'t2',text:'2トン車のタイヤの点検を予約する',who:'Alex Morgan',by:'Marcus Bell',due:'2026-12-10',room:'genba',done:false,at:T('12-06 09:10')},
 {id:'t3',text:'年末年始の休みを、予約フォームとホームページに出す',who:'Alex Morgan',by:'Alex Morgan',due:'2026-12-12',room:'all',done:false,at:T('12-05 17:40'),files:[{id:'seed-f2',name:'年末年始の営業日のお知らせ.pdf',size:98304,type:'application/pdf'}]},
 {id:'t5',text:'1トン車の荷台のロープを買い足す',who:'Marcus Bell',by:'Alex Morgan',due:'2026-12-05',room:'genba',done:false,doing:true,at:T('10-02 08:30')},
 {id:'t4',text:'Grace Kingさんの処分費の領収書を経費に入れる',who:'Priya Nair',by:'Alex Morgan',due:'2026-12-06',room:'office',done:true,at:T('12-06 10:00'),files:[{id:'seed-f1',name:'処分費の領収書_Grace King様.pdf',size:188416,type:'application/pdf'}]},
 // As many as a busy team has at once, so the list is seen as it will be used.
 {id:'t6',text:'Hannah Leeさんの階段と冷蔵庫の写真を、予約に足す',who:'Kevin Doyle',by:'Priya Nair',due:'2026-12-10',room:'genba',done:false,doing:true,ref:{type:'booking',id:'R-0000001029'},at:T('12-07 17:26')},
 {id:'t7',text:'11月分の処分費の請求書を、まとめて確かめる',who:'Jordan Rivera',by:'Priya Nair',due:'2026-12-09',room:'office',done:false,doing:true,at:T('12-04 15:20')},
 {id:'t8',text:'倉庫の棚を空けて、毛布をまとめて置く',who:'Liam Walker',by:'Marcus Bell',due:'2026-12-11',room:'genba',done:false,at:T('12-06 09:30')},
 {id:'t9',text:'台車の車輪を取り替える',who:'Kevin Doyle',by:'Marcus Bell',due:'2026-12-14',room:'genba',done:false,at:T('12-06 09:35')},
 {id:'t10',text:'制服の注文の数を聞いて、まとめる',who:'Olivia Chen',by:'Priya Nair',due:'2026-12-16',room:'all',done:false,at:T('12-05 18:10')},
 {id:'t11',text:'車両の保険の見積もりを、2社から取る',who:'Priya Nair',by:'Alex Morgan',due:'2026-12-18',room:'office',done:false,at:T('12-04 11:00')},
 {id:'t12',text:'マットレスのカバーの残りを数える',who:'Liam Walker',by:'Jordan Rivera',due:'',room:'all',done:false,at:T('12-03 09:10')},
 {id:'t13',text:'下見に持っていく巻き尺を2本買う',who:'Kevin Doyle',by:'Marcus Bell',due:'2026-12-03',room:'genba',done:true,at:T('12-01 08:40'),doneBy:'Kevin Doyle',doneAt:T('12-02 16:10')},
 {id:'t14',text:'倉庫の鍵の番号を変える',who:'Jordan Rivera',by:'Alex Morgan',due:'2026-12-01',room:'office',done:true,at:T('11-27 10:00'),doneBy:'Jordan Rivera',doneAt:T('11-30 09:20')},
];
// A one-person business: everything sits in マイチャット (room 'me'), with no 担当 or 頼んだ人.
const SOLO=[
 {id:'s1',text:'1トン車の荷台のロープを買い足す',who:'',due:'2026-12-05',room:'me',done:false,at:T('12-04 08:00')},
 {id:'s2',text:'2トン車のタイヤの点検を予約する',who:'',due:'2026-12-10',room:'me',done:false,at:T('12-05 08:00')},
 {id:'s3',text:'年末年始の休みを、予約フォームとホームページに出す',who:'',due:'2026-12-12',room:'me',done:false,at:T('12-06 08:00')},
];
const REMINDERS=[
 {id:'r1',text:'週の売上と予約の数を確認する',due:'2026-12-07',repeat:'week',done:[]},
 {id:'r2',text:'車両保険の更新',due:'2026-12-15',repeat:'year',done:[]},
 {id:'r3',text:'1トン車の登録（Rego）の更新',due:'2026-12-20',repeat:'year',done:[]},
 {id:'r4',text:'月末の経費の締め',due:'2026-12-31',repeat:'month',done:[]},
];
// A task keeps its people by their number (ID: 担当 who, 頼んだ人 by, 完了した人 doneBy), so a new name, or a new person with
// the name of one removed, never takes another person's tasks. The samples name the person; a tab kept before the
// numbers did too: both move to the number when read.
const PEOPLE_KEYS=['who','by','doneBy'],isId=x=>/^U-\d+$/.test(x||'');
// Its chat too: a 1:1 chat is named by the two numbers (rough-chat-store.js).
const byId=t=>{for(const k of PEOPLE_KEYS)if(t[k]&&!isId(t[k]))t[k]=idOf(t[k]);t.room=roomKey(t.room);return t;};
const fresh=()=>({tasks:structuredClone([...TASKS,...SOLO]).map(byId),reminders:structuredClone(REMINDERS),next:20});
let state=(()=>{try{const s=JSON.parse(sessionStorage.getItem(STORE));if(s)s.tasks.forEach(byId);return s||fresh();}catch{return fresh();}})();
// The screens pass a person by name (the signed-in sample person, a name chosen in a list); these compare and show by number.
export const samePerson=(a,b)=>!!a&&!!b&&idOf(a)===idOf(b);
export const personName=x=>x?nameOf(x):'';
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}dispatchEvent(new Event('rough-tasks'));};
// The sample's tasks are kept from the first time they are read, as the chat's messages are (rough-chat-store.js), and kept
// again as soon as a tab kept before the numbers has moved to them.
const keepMoved=()=>{if(!roughOn())return;try{const v=JSON.stringify(state);if(sessionStorage.getItem(STORE)!==v)sessionStorage.setItem(STORE,v);}catch{/* kept until reload */}};
keepMoved();
// 「見本を最初に戻す」 (rough-sample-reset): the tasks and reminders start again, kept again as when first read.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}state=fresh();keepMoved();dispatchEvent(new Event('rough-tasks'));});
export const solo=()=>soloStaff();
// The tasks of the current pattern (1人 or 複数).
export const tasks=()=>state.tasks.filter(t=>(t.room==='me')===solo());
export const taskById=id=>state.tasks.find(t=>t.id===id);
// Who may do what with a task, as the big tools do (調査：運用記録/20261210_社内チャットの競合調査):
// the office (会社管理者・顧客対応) sees, changes, completes and deletes every task and gives tasks to
// anyone (Housecall Pro・ServiceTitan); 担当スタッフ sees the tasks given to them or made by them,
// makes tasks only for themselves (Workyard) and cannot delete (Housecall Pro). The person it is
// given to and the person who asked may complete it (Chatwork). A one-person business does everything.
export const office=role=>solo()||role==='company_admin'||role==='csr';
export const canSeeTask=(t,me,role)=>office(role)||samePerson(t.who,me)||samePerson(t.by,me);
export const canGiveTasks=role=>office(role);
export const canEditTask=(t,me,role)=>office(role)||samePerson(t.by,me);
export const canCompleteTask=(t,me,role)=>office(role)||samePerson(t.who,me)||samePerson(t.by,me);
export const canDeleteTask=(t,me,role)=>office(role);
// What stops a task from being saved, as [field, message] pairs (none when it can be saved). The task form and
// スキマくんAI's check use this one rule. one: a one-person business, where a task has no assignee. was: the day the task had before it
// was changed; that one may stay, however old.
export const taskProblems=({text,people=[],due='',time='',was=''},one=solo())=>[
 !String(text||'').trim()&&['text','タスクの内容を入力してください。'],
 !one&&!people.filter(Boolean).length&&['people','担当者を選んでください。'],
 due&&(!/^\d{4}-\d{2}-\d{2}$/.test(due)?['due','期日が正しくありません。']:due!==was&&due<ymd(new Date(NOW))&&['due','過ぎた日は選べません。']),
 time&&!due&&['time','時刻は、期日と一緒に選んでください。'],
].filter(Boolean);
// A new task goes into the chat's timeline as a message carrying its card (Chatwork), calling the
// person it is given to, so it reaches them in 自分宛て (Housecall Pro: the person given a task is
// told, not when giving it to oneself). Several people get one task each (Chatwork・Connecteam).
// due '' = 期限なし; time '' = no time (Chatwork: 期限なし・日付・時間).
// files: images and PDFs put on the task ({id,name,size,type}); media: the sample's stand-in photos.
// A task is kept (本人「タスクは永久保存」), with its files, after its chat messages are gone.
export function giveTasks({text,people,due='',time='',room,by,ref=null,msg='',files=[],media=[]}){
 room=roomKey(room);
 return people.map(name=>{
  const who=name?idOf(name):'',from=by?idOf(by):'';
  const t={id:newId('t'),done:false,by:from,who,room,text,due,...(time?{time}:{}),...(ref?{ref}:{}),...(msg?{msg}:{}),...(files.length?{files:structuredClone(files)}:{}),...(media.length?{media:structuredClone(media)}:{})};
  saveTask(t);
  t.at=postMessage(room,by,(who&&who!==from?'@'+nameOf(who)+' タスクをお願いします。':'追加しました。'),{type:'task',id:t.id},{to:who&&who!==from?[who]:[]}).t;saveTask(t);
  return t;
 });
}
// Done (or back to not done). Finishing tells the person who asked, in the same chat (Chatwork:
// the chat is told when a task is done; Connecteam: the creator is told).
export function setTaskDone(t,me,done){
 t.done=done;
 if(done){delete t.doing;const ask=t.by&&!samePerson(t.by,me);t.doneBy=solo()?'':idOf(me);t.doneAt=postMessage(t.room,solo()?'':me,(ask?'@'+nameOf(t.by)+' ':'')+'タスクを完了しました。',{type:'task',id:t.id},{to:ask?[t.by]:[]}).t;}
 else{delete t.doneBy;delete t.doneAt;}
 saveTask(t);
}
// Where a task stands, one of three (2026-12-25 本人 18番): 未対応・対応中・完了. done stays the one mark of 完了 the other screens
// read; doing is 対応中 while it is not done. Every screen reads taskState and changes it with setTaskState (完了 through setTaskDone,
// which tells the person who asked).
export const TASK_STATES=[['todo','未対応'],['doing','対応中'],['done','完了']];
export const taskState=t=>t.done?'done':t.doing?'doing':'todo';
export const stateName=t=>TASK_STATES.find(([k])=>k===taskState(t))[1];
export function setTaskState(t,me,to){
 if(to===taskState(t))return;
 if(to==='doing')t.doing=true;else delete t.doing;
 if((to==='done')!==t.done)setTaskDone(t,me,to==='done');else saveTask(t);
}
// 期限切れ: not done and its day has passed (the sample's today is NOW).
export const isLate=t=>!t.done&&!!t.due&&t.due<ymd(new Date(NOW));
// The order of the tasks in 一覧 (本人 2026-12-10「一番上から、期限切れのもの。で、
// その下に、最新のもの。だから一番下が古いやつ」): late ones first (the earliest day first), then the
// newest made first.
export const taskOrder=(a,b)=>isLate(a)!==isLate(b)?(isLate(a)?-1:1):isLate(a)?((a.due+(a.time||''))<(b.due+(b.time||''))?-1:1):(b.at||0)-(a.at||0);
// 更新: read what is kept again (the server, in production).
export function reloadTasks(){const raw=sessionStorage.getItem(STORE);if(raw!==null){state=JSON.parse(raw);state.tasks.forEach(byId);keepMoved();}}
export const reminders=()=>state.reminders;
export const newId=p=>p+(state.next++);
export function saveTask(t){if(!state.tasks.includes(t))state.tasks.push(t);keep();}
export function removeTask(t){state.tasks=state.tasks.filter(x=>x!==t);keep();}
export function saveReminder(r){if(!state.reminders.includes(r))state.reminders.push(r);keep();}
export function removeReminder(r){state.reminders=state.reminders.filter(x=>x!==r);keep();}
export const REPEATS=[['none','なし'],['week','毎週'],['month','毎月'],['year','毎年']];
export const repeatLabel=v=>REPEATS.find(([k])=>k===v)?.[1]||'なし';

// Dates are kept as 'YYYY-MM-DD'.
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const step=(s,repeat)=>{const d=new Date(s+'T12:00');if(repeat==='week')d.setDate(d.getDate()+7);else if(repeat==='month')d.setMonth(d.getMonth()+1);else d.setFullYear(d.getFullYear()+1);return ymd(d);};
// Each date a reminder falls on between from and to (inclusive), with whether it was ticked off that day.
export function reminderDates(r,from,to){
 const out=[];let d=r.due;
 for(let i=0;d<=to&&i<400;i++){if(d>=from)out.push({date:d,done:r.done.includes(d)});if(r.repeat==='none')break;d=step(d,r.repeat);}
 return out;
}
// The next date that is not ticked off yet.
export function nextReminder(r){let d=r.due;for(let i=0;i<400&&r.done.includes(d);i++){if(r.repeat==='none')return null;d=step(d,r.repeat);}return d;}
export function tickReminder(r,date,on){r.done=on?[...new Set([...r.done,date])]:r.done.filter(x=>x!==date);keep();}

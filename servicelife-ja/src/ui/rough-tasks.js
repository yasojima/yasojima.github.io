// Tasks (made in 社内チャット) and reminders (made on the dashboard), shared by both
// screens so a task is entered once and shows in both places. Sample rows only,
// kept in this browser tab; nothing is saved on a server.
import {vendorSetting} from '../core/vendor-settings.js';
const STORE='sukimakun-preview-tasks-3';
const TASKS=[
 {id:'t1',text:'Henry Wrightさんの引っ越し：前日までに段ボール10枚を届ける',who:'Marcus Bell',by:'Priya Nair',due:'2026-12-07',room:'genba',done:false},
 {id:'t2',text:'2トン車のタイヤの点検を予約する',who:'Alex Morgan',by:'Marcus Bell',due:'2026-12-10',room:'genba',done:false},
 {id:'t3',text:'年末年始の休みを、予約フォームとホームページに出す',who:'Alex Morgan',by:'Alex Morgan',due:'2026-12-12',room:'all',done:false},
 {id:'t5',text:'1トン車の荷台のロープを買い足す',who:'Marcus Bell',by:'Alex Morgan',due:'2026-12-05',room:'genba',done:false},
 {id:'t4',text:'Grace Kingさんの処分費の領収書を経費に入れる',who:'Priya Nair',by:'Alex Morgan',due:'2026-12-06',room:'office',done:true},
];
// A one-person business: everything sits in マイチャット (room 'me'), with no 担当 or 依頼者.
const SOLO=[
 {id:'s1',text:'1トン車の荷台のロープを買い足す',who:'',due:'2026-12-05',room:'me',done:false},
 {id:'s2',text:'2トン車のタイヤの点検を予約する',who:'',due:'2026-12-10',room:'me',done:false},
 {id:'s3',text:'年末年始の休みを、予約フォームとホームページに出す',who:'',due:'2026-12-12',room:'me',done:false},
];
const REMINDERS=[
 {id:'r1',text:'週の売上と予約の数を確認する',due:'2026-12-07',repeat:'week',done:[]},
 {id:'r2',text:'車両保険の更新',due:'2026-12-15',repeat:'year',done:[]},
 {id:'r3',text:'1トン車の登録（Rego）の更新',due:'2026-12-20',repeat:'year',done:[]},
 {id:'r4',text:'月末の経費の締め',due:'2026-12-31',repeat:'month',done:[]},
];
const fresh=()=>({tasks:structuredClone([...TASKS,...SOLO]),reminders:structuredClone(REMINDERS),next:10});
let state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}dispatchEvent(new Event('rough-tasks'));};
export const solo=()=>vendorSetting('staff')==='solo';
// The tasks of the current pattern (1人 or 複数).
export const tasks=()=>state.tasks.filter(t=>(t.room==='me')===solo());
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

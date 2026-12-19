// What 予約スケジュール shows beside the bookings (Jobber's schedule: tasks, events and reminders with the visits): the タスク of
// 社内チャット, the 社内の予定 and the ダッシュボード's リマインダー. Each is the same one as on its own screen, so done here is done there.
import {el,button,icon} from './elements.js';
import {roughDialog,toast,undoToast,askDelete} from './rough-settings-view.js';
import {openBeside} from './rough-beside.js';
import {tasks,canSeeTask,canCompleteTask,canEditTask,canDeleteTask,personName,setTaskDone,saveTask,removeTask,isLate,reminders,reminderDates,tickReminder,repeatLabel} from './rough-tasks.js';
import {eventsBetween,eventPast,saveEvent,removeEvent} from './rough-events.js';
import {editItem} from './rough-new-booking.js';
import {staffAvatar,soloStaff,idOf} from './rough-staff.js';
import * as bookings from './rough-bookings-view.js';

export const KINDS=[['task','タスク'],['event','社内の予定'],['reminder','リマインダー']];
const ICON={task:'clipboard-check',event:'users',reminder:'bell'};
// The kinds shown, kept on this device.
const OFF='sukimakun-cal-hide';
export const hiddenKinds=()=>{try{return new Set((localStorage.getItem(OFF)||'').split(',').filter(Boolean));}catch{return new Set();}};
export const keepHidden=set=>{try{localStorage.setItem(OFF,[...set].join());}catch{/* kept until reload */}};

// {item:{type,text,done,…}, at, staff, len} between two days, as the calendar places a visit. T00:00 is a day with no time.
export function itemsBetween(from,to,{me,role,hide}){
 const out=[],add=(item,date,time,len,staff='')=>out.push({item,at:date+'T'+(time||'00:00'),staff,car:'',first:true,len});
 if(!hide.has('event'))for(const {e,date} of eventsBetween(from,to))add({type:'event',e,date,text:e.text,done:eventPast(e,date)},date,e.time,e.len);
 if(!hide.has('task'))for(const t of tasks())if(t.due&&t.due>=from&&t.due<=to&&canSeeTask(t,me,role))add({type:'task',t,text:t.text,done:t.done,late:isLate(t)},t.due,t.time,.5,t.who?personName(t.who):'');
 if(!hide.has('reminder')&&role==='company_admin')for(const r of reminders())for(const x of reminderDates(r,from,to))add({type:'reminder',r,date:x.date,text:r.text,done:x.done},x.date,'',1);
 return out;
}
export const canMove=(v,me,role)=>v.item.type==='task'?!v.item.done&&canEditTask(v.item.t,me,role):v.item.type==='event'&&role!=='technician';
const look=v=>'is-item is-'+v.item.type+(v.item.done?' is-past':'')+(v.item.late?' is-late':'');
const mark=v=>v.item.done?el('i',{class:'rough-item-done','aria-hidden':'true',text:'✓'}):icon(ICON[v.item.type]);
// The line at the top of a day, or in a month's day.
export const itemLine=v=>button([mark(v),el('span',{class:'rough-clip',text:(v.at.slice(11)==='00:00'?'':v.at.slice(11,16).replace(/^0/,'')+' ')+v.item.text})],()=>{},{class:'rough-wk-chip '+look(v),title:v.item.text+(v.staff?'（'+v.staff+'）':'')});
// The card at its time.
export const itemCard=(v,range)=>el('div',{class:'rough-wk-card '+look(v)},el('div',{class:'rough-wk-line is-name'},mark(v),el('span',{class:'rough-clip',text:v.item.text,title:v.item.text})),
 ...(v.len>.5||range.tall?[el('div',{class:'rough-wk-line is-sub'},v.staff&&!soloStaff()?staffAvatar(v.staff,16):null,el('span',{class:'rough-clip',text:range.text+(v.staff&&!soloStaff()?'　'+v.staff:'')}))]:[]));

// Pressed: what it is, 完了, 編集 and 削除, beside it.
export function openItem(anchor,v,{me,role,paint}){
 const x=v.item,row=(k,...c)=>[el('dt',{text:k}),el('dd',{},...c)],day=bookings.when(v.at).replace('時間未定','');let box=null;
 const act=(text,fn)=>button(text,()=>{box.close();fn();},{class:'rough-side'}),acts=[];let body;
 if(x.type==='task'){const t=x.t,b=t.ref?.type==='booking'&&bookings.sampleBookings().find(y=>y.no===t.ref.id);
  body=[...row('期限',el('strong',{class:x.late?'is-none':'',text:day+(x.late?'（期限切れ）':'')})),...(v.staff&&!soloStaff()?row('担当',el('span',{class:'rough-visit-who'},staffAvatar(v.staff,22),el('strong',{text:v.staff}))):[]),...(t.by&&!soloStaff()?row('頼んだ人',personName(t.by)):[]),
   ...(b?row('予約',el('a',{href:bookings.bookingHref(b.no),text:b.name+' 様（'+b.no+'）'})):[])];
  if(canCompleteTask(t,me,role))acts.push(act(t.done?'未完了に戻す':'完了',()=>{setTaskDone(t,me,!t.done);paint();toast(t.done?'タスクを完了しました':'未完了に戻しました');}));
  if(canEditTask(t,me,role))acts.push(act('編集',()=>editItem(anchor,{task:t,me,paint})));
  if(canDeleteTask(t,me,role))acts.push(act('削除',async()=>{if(!await askDelete(t.text,'',null,'タスク'))return;removeTask(t);paint();toast('タスクを削除しました');}));
 }else if(x.type==='event'){const e=x.e;
  body=[...row('日時',el('strong',{text:day}),e.time?el('span',{class:'is-sub',text:e.len+'時間'}):null),...row('くり返し',repeatLabel(e.repeat)),...row('対象','全員'),...(e.note?row('メモ',e.note):[])];
  if(role!=='technician')acts.push(act('編集',()=>editItem(anchor,{event:e,me,paint})),act('削除',async()=>{if(!await askDelete(e.text,e.repeat!=='none'?'くり返しの予定は、全部の回が消えます。':'',null,'予定'))return;removeEvent(e);paint();toast('社内の予定を削除しました');}));
 }else{const r=x.r;
  body=[...row('日付',el('strong',{text:day})),...row('くり返し',repeatLabel(r.repeat))];
  acts.push(act(x.done?'未完了に戻す':'完了',()=>{tickReminder(r,x.date,!x.done);paint();}));}
 const name=KINDS.find(k=>k[0]===x.type)[1];
 return openBeside(anchor,()=>roughDialog(x.text,el('div',{class:'rough-visit rough-item'},el('div',{class:'rough-visit-state is-'+x.type},mark(v),el('strong',{text:name+(x.done?x.type==='event'?'（終了）':'（完了）':'')})),el('dl',{},...body),acts.length?el('div',{class:'rough-visit-acts'},...acts):null),{}),b=>{box=b;b.classList.add('is-visit');});
}
// Dragged to another day, time or person. One of a repeated 予定 is changed by 編集, as it moves them all.
export function moveItem(v,at,who,{paint}){
 const x=v.item,date=at.slice(0,10),time=at.slice(11,16)==='00:00'?'':at.slice(11,16);
 if(x.type==='event'){const e=x.e;if(e.repeat!=='none')return toast('くり返す予定は、押して「編集」から変えてください');
  const was={date:e.date,time:e.time};saveEvent(Object.assign(e,{date,time}));paint();return undoToast('社内の予定を '+bookings.when(at)+' に移しました',{onUndo:()=>{saveEvent(Object.assign(e,was));paint();}});}
 const t=x.t,was={due:t.due,time:t.time,who:t.who};Object.assign(t,{due:date,time});if(who&&!bookings.teamOf(who))t.who=idOf(who);saveTask(t);paint();
 undoToast('タスクを '+bookings.when(at)+' に移しました',{onUndo:()=>{saveTask(Object.assign(t,was));paint();}});
}

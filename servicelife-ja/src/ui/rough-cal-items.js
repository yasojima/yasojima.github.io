// What 予約スケジュール shows beside the bookings (Jobber's schedule: tasks, events and reminders with the visits): the タスク of
// 社内チャット, the 社内の予定 and the ダッシュボード's リマインダー. Each is the same one as on its own screen, so done here is done there.
import {el,button,icon} from './elements.js';
import {roughDialog,toast,undoToast,askDelete} from './rough-settings-view.js';
import {openBeside} from './rough-beside.js';
import {tasks,canSeeTask,canCompleteTask,canEditTask,canDeleteTask,personName,setTaskDone,saveTask,removeTask,taskById,isLate,taskProblems,reminders,reminderDates,tickReminder,repeatLabel} from './rough-tasks.js';
import {eventsBetween,eventPast,saveEvent,removeEvent} from './rough-events.js';
import {editItem} from './rough-new-booking.js';
import {opensBookings,workHref} from './rough-chores.js';
import {staffAvatar,soloStaff,idOf} from './rough-staff.js';
import {hoursText} from './rough-visit-card.js';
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

// How it is moved: by hand on the calendar, at once; one of a repeated 予定 by 編集.
const moveTip=(x,day,at)=>x.type==='event'&&x.e.repeat!=='none'?'今は、くり返す予定です。\n\n① 「編集」を押します。\n② 日付や時刻を変えて、「保存」を押します。\n\n全部の回が変わります。'
 :'今は、'+day.trim()+(at.slice(11,16)==='00:00'?'の、時刻を決めていない':'の')+(x.type==='task'?'タスク':'予定')+'です。\n\n① カレンダーでつかんで、別の日時へ運びます。\n② 離すと、すぐに移ります。\n\n週と日の表では、「終日」に置くと時刻がなくなります。\n間違えた時は、右下に出る「元に戻す」を押します。';
// Pressed: what it is, 完了, 編集 and 削除, beside it.
export function openItem(anchor,v,{me,role,paint}){
 const x=v.item,row=(k,...c)=>[el('dt',{text:k}),el('dd',{},...c)],day=bookings.when(v.at).replace('時間未定','');let box=null;
 const act=(text,fn)=>button(text,()=>{box.close();fn();},{class:'rough-side'}),acts=[];let body;
 if(x.type==='task'){const t=x.t,b=t.ref?.type==='booking'&&bookings.sampleBookings().find(y=>y.no===t.ref.id);
  body=[...row('期日',el('strong',{class:x.late?'is-none':'',text:day+(x.late?'（期日切れ）':'')})),...(v.staff&&!soloStaff()?row('担当',el('span',{class:'rough-visit-who'},staffAvatar(v.staff,22),el('strong',{text:v.staff}))):[]),...(t.by&&!soloStaff()?row('頼んだ人',personName(t.by)):[]),
   ...(b?row('予約',opensBookings(role)||bookings.staffOpens(b,me)?el('a',{href:workHref(role,b.no),text:b.name+' 様（'+b.no+'）'}):b.name+' 様（'+b.no+'）'):[])];
  if(canCompleteTask(t,me,role))acts.push(act(t.done?'未対応に戻す':'完了にする',()=>{setTaskDone(t,me,!t.done);paint();toast(t.done?'タスクを完了にしました':'未対応に戻しました');}));
  if(canEditTask(t,me,role))acts.push(act('編集',()=>editItem(anchor,{task:t,me,paint})));
  if(canDeleteTask(t,me,role))acts.push(act('削除',async()=>{if(!await askDelete(t.text,'',null,'タスク'))return;removeTask(t);paint();toast('タスクを削除しました');}));
 }else if(x.type==='event'){const e=x.e;
  body=[...row('日時',el('strong',{text:day}),e.time?el('span',{class:'is-sub is-len',text:hoursText(e.len)}):null),...row('くり返し',repeatLabel(e.repeat)),...row('対象','全員'),...(e.note?row('メモ',e.note):[])];
  if(role!=='technician')acts.push(act('編集',()=>editItem(anchor,{event:e,me,paint})),act('削除',async()=>{if(!await askDelete(e.text,e.repeat!=='none'?'くり返しの予定は、全部の回が消えます。':'',null,'予定'))return;removeEvent(e);paint();toast('社内の予定を削除しました');}));
 }else{const r=x.r;
  body=[...row('日付',el('strong',{text:day})),...row('くり返し',repeatLabel(r.repeat))];
  acts.push(act(x.done?'未対応に戻す':'完了にする',()=>{tickReminder(r,x.date,!x.done);paint();}));}
 const name=KINDS.find(k=>k[0]===x.type)[1];
 return openBeside(anchor,()=>roughDialog(x.text,el('div',{class:'rough-visit rough-item'},el('div',{class:'rough-visit-state is-'+x.type},mark(v),el('strong',{text:name+(x.done?x.type==='event'?'（終了）':'（完了）':'')})),el('dl',{},...body),acts.length?el('div',{class:'rough-visit-acts'},...acts):null),canMove(v,me,role)?{tip:moveTip(x,day,v.at)}:{}),b=>{box=b;b.classList.add('is-visit');});
}
// 元に戻す puts back only what that move changed, on the item as it is now: a day and time or a person changed again since stay, and one
// deleted since is not made again, nor a 予定 made to repeat since moved. is: the values the move gave; was: those before it.
const GROUPS=[['due','date','time'],['who']];
function takeBack(now,is,was,save,paint){
 const back=now?GROUPS.map(g=>g.filter(k=>k in is)).filter(g=>g.length&&g.every(k=>(now[k]||'')===(is[k]||''))).flat():[];
 if(!back.length)return toast('この後に操作したため、元に戻せません');
 for(const k of back)now[k]=was[k];save(now);paint();
}
// Dragged to another day, time or person; put back where it was, nothing is said. One of a repeated 予定 is changed by 編集, as it moves them all.
export function moveItem(v,at,who,{paint}){
 const x=v.item,date=at.slice(0,10),time=at.slice(11,16)==='00:00'?'':at.slice(11,16),to=x.type==='task'&&who&&!bookings.teamOf(who)?idOf(who):'';
 if(at===v.at&&(!to||to===x.t.who))return;
 if(x.type==='event'){const e=x.e;if(e.repeat!=='none')return toast('くり返す予定は、押して「編集」から変えてください');
  const was={date:e.date,time:e.time},is={date,time};saveEvent(Object.assign(e,is));paint();
  return undoToast('社内の予定を '+bookings.when(at)+' に移しました',{onUndo:()=>takeBack(eventsBetween(date,date).find(y=>y.e.id===e.id&&y.e.repeat==='none')?.e,is,was,saveEvent,paint)});}
 const t=x.t,is={...(at!==v.at?{due:date,time}:{}),...(to&&to!==t.who?{who:to}:{})},was={due:t.due,time:t.time,who:t.who},wrong=is.due&&taskProblems({text:t.text,due:date,was:t.due},true)[0];if(wrong)return toast(wrong[1]);saveTask(Object.assign(t,is));paint();
 undoToast('タスクを '+bookings.when(at)+' に移しました',{onUndo:()=>takeBack(taskById(t.id),is,was,saveTask,paint)});
}

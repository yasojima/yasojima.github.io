// The days of the tasks on a month (Monday first, as Chatwork's タスク管理), from the list of 社内チャット: who has how many tasks not
// done yet on each day. A press on a day shows that day's tasks in the list.
import {el,button} from './elements.js';
import {roughDialog} from './rough-settings-view.js';
import {isLate,personName} from './rough-tasks.js';
import {line,monthDays,weekNames,ymd} from './rough-chat-parts.js';
import {staffAvatar} from './rough-staff.js';

const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日';};
// ctx: now(), tasks() (those the list shows now, not done, with a day), pick(day).
export function openTaskCalendar(ctx){
 const now=new Date(ctx.now()),today=ymd(now);let month=[now.getFullYear(),now.getMonth()];
 const body=el('div',{class:'rough-tb-main'});
 const dialog=roughDialog('タスクのカレンダー',body,{width:'min(980px, 96vw)',ask:false,tip:'完了していないタスクが、期日の日に並んでいます。\n一覧で絞り込んでいる時は、その分だけです。\n\n日か名前を押すと、一覧がその日の期日だけになります。\n元に戻す時は、一覧の期日を「すべての期日」にします。'});dialog.classList.add('rough-chatwin');
 const pick=day=>{dialog.close();ctx.pick(day);};
 function paint(){
  const [y,m]=month,todo=ctx.tasks();
  const cell=d=>{const here=todo.filter(t=>t.due===d.date),names=[...new Set(here.map(t=>personName(t.who)))];
   return el('div',{class:'rough-tb-day'+(d.inMonth?'':' is-out')+(d.date===today?' is-today':'')},
    button(String(d.day),()=>pick(d.date),{class:'rough-tb-daynum','aria-label':dayText(d.date)+'のタスク'}),
    ...names.map(n=>{const x=here.filter(t=>personName(t.who)===n),late=x.some(isLate);
     return button([n?staffAvatar(n,18):'',el('span',{text:n||'自分'}),el('b',{text:x.length+'件'})],()=>pick(d.date),{class:'rough-tb-chip'+(late?' is-late':''),'aria-label':dayText(d.date)+' '+(n||'自分')+' '+x.length+'件'});}));};
  body.replaceChildren(el('div',{class:'rough-tb-calbar'},
    button(line('left'),()=>{month=m?[y,m-1]:[y-1,11];paint();},{class:'rough-icon-button','aria-label':'前の月'}),
    button('今日',()=>{month=[now.getFullYear(),now.getMonth()];paint();},{class:'rough-tb-today'}),
    button(line('right'),()=>{month=m===11?[y+1,0]:[y,m+1];paint();},{class:'rough-icon-button','aria-label':'次の月'}),
    el('strong',{text:y+'年'+(m+1)+'月'})),
   el('div',{class:'rough-tb-cal'},...weekNames(1).map(w=>el('span',{class:'rough-tb-wk',text:w})),...monthDays(y,m,1).map(cell)));
 }
 paint();return dialog;
}

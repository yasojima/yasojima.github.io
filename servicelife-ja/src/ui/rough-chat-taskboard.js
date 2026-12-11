// タスク管理 (Chatwork's, 本人 2026-12-10「さっきの右側のやつが、全体的に表示されますよっていうやつ」):
// the tasks of every chat in one big window. 自分のタスク／依頼したタスク on the left (it folds),
// リスト／カレンダー, the filters チャット・依頼者（依頼したタスクでは担当者）・期限 and フィルタをリセット.
// The list is 未完了／完了済み in the order of the right side (late ones first, then the newest).
// The calendar (Monday first, as Chatwork's) shows the days with a 期限 of the tasks not done yet,
// as who and how many; a press shows those tasks in the list. Chatwork's official pages say only
// 「タスクの期日をカレンダー上でひと目で確認できる」, so what a press does is the draft's choice.
import {el,button} from './elements.js';
import {roughDialog} from './rough-settings-view.js';
import {tasks,canSeeTask,isLate,taskOrder,samePerson,personName} from './rough-tasks.js';
import {line,monthDays,weekNames,ymd} from './rough-chat-parts.js';
import {staffAvatar} from './rough-staff.js';

const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日';};
const DUES=[['','期限を選択'],['late','期限切れ'],['today','今日まで'],['week','今週中'],['none','期限なし']];

// ctx: me, role, one, now(), label(room), taskCard(task) (the same card as on the right side),
// form({task,onClose}) (the same task form).
export function openTaskBoard(ctx){
 const now=new Date(ctx.now()),today=ymd(now);
 let who='mine',view='list',done=false,room='',person='',dueF='',dayF='',form=null,month=[now.getFullYear(),now.getMonth()];
 const visible=()=>tasks().filter(t=>canSeeTask(t,ctx.me,ctx.role));
 const mine=()=>visible().filter(t=>ctx.one||samePerson(t.who,ctx.me));
 const asked=()=>ctx.one?[]:visible().filter(t=>samePerson(t.by,ctx.me)&&!samePerson(t.who,ctx.me));
 const base=()=>who==='mine'?mine():asked();
 // The other person on a task: who asked (自分のタスク) or who it is given to (依頼したタスク).
 const other=t=>personName(who==='mine'?t.by:t.who);
 const weekEnd=()=>{const d=new Date(now);d.setDate(d.getDate()+(7-d.getDay())%7);return ymd(d);};
 const inDue=t=>!dueF||(dueF==='late'?isLate(t):dueF==='none'?!t.due:!!t.due&&t.due<=(dueF==='today'?today:weekEnd()));
 const filtered=()=>base().filter(t=>(!room||t.room===room)&&(!person||other(t)===person)&&inDue(t));
 const nav=el('nav',{class:'rough-tb-nav','aria-label':'タスクの種類'}),main=el('div',{class:'rough-tb-main'}),body=el('div',{class:'rough-tb'},nav,main);
 const dialog=roughDialog('タスク管理',body,{width:'min(1080px, 96vw)',ask:false});dialog.classList.add('rough-chatwin','is-taskboard');
 const navBtn=(v,label,ic,n)=>button([line(ic),el('span',{text:label}),el('small',{text:String(n)})],()=>{who=v;person='';dayF='';form=null;paint();},{class:'rough-tb-navbtn'+(who===v?' is-on':''),'aria-current':who===v?'true':'false','aria-label':label+' '+n+'件'});
 const select=(label,opts,value,set)=>{const s=el('select',{'aria-label':label},opts.map(([v,l])=>el('option',{value:v},l)));s.value=value;s.addEventListener('change',()=>{set(s.value);paint();});return s;};
 function paintList(list){
  const open=list.filter(t=>!t.done).sort(taskOrder),closed=list.filter(t=>t.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
  const shown=(done?closed:open).filter(t=>!dayF||t.due===dayF);
  return [el('div',{class:'rough-tb-listbar'},
    el('div',{class:'rough-tb-seg',role:'group','aria-label':'未完了と完了済み'},...[[false,'未完了',open],[true,'完了済み',closed]].map(([v,l,x])=>button(l+'（'+x.filter(t=>!dayF||t.due===dayF).length+'）',()=>{done=v;paint();},{class:done===v?'is-on':'','aria-pressed':String(done===v)}))),
    form?'':button([line('plus'),' タスクを追加'],()=>{form=ctx.form({onClose:()=>{form=null;paint();}});paint();form.focusText?.();},{class:'rough-tb-add'})),
   form||'',
   el('ul',{class:'rough-chat-tasklist rough-tb-list'},shown.length?shown.map(t=>ctx.taskCard(t)):el('li',{class:'rough-chat-empty',text:done?'完了済みのタスクはありません。':'未完了のタスクはありません。'}))];
 }
 function paintCalendar(list){
  const [y,m]=month,days=monthDays(y,m,1),todo=list.filter(t=>!t.done&&t.due);
  const cell=d=>{const here=todo.filter(t=>t.due===d.date),groups=[...new Set(here.map(other))];
   return el('div',{class:'rough-tb-day'+(d.inMonth?'':' is-out')+(d.date===today?' is-today':'')},
    button(String(d.day),()=>{view='list';dayF=d.date;done=false;paint();},{class:'rough-tb-daynum','aria-label':dayText(d.date)+'のタスク'}),
    ...groups.map(n=>{const x=here.filter(t=>other(t)===n),late=x.some(isLate);
     return button([n?staffAvatar(n,18):'',el('span',{text:(n||'自分')}),el('b',{text:x.length+'件'})],()=>{view='list';dayF=d.date;person=n;done=false;paint();},{class:'rough-tb-chip'+(late?' is-late':''),'aria-label':dayText(d.date)+' '+(n||'自分')+' '+x.length+'件'});}));};
  return [el('div',{class:'rough-tb-calbar'},
    button(line('left'),()=>{month=m?[y,m-1]:[y-1,11];paint();},{class:'rough-icon-button','aria-label':'前の月'}),
    button('今日',()=>{month=[now.getFullYear(),now.getMonth()];paint();},{class:'rough-tb-today'}),
    button(line('right'),()=>{month=m===11?[y+1,0]:[y,m+1];paint();},{class:'rough-icon-button','aria-label':'次の月'}),
    el('strong',{text:y+'年'+(m+1)+'月'}),el('span',{class:'rough-tb-note',text:'期限が設定されている未完了タスクのみ表示されています'})),
   el('div',{class:'rough-tb-cal'},...weekNames(1).map(w=>el('span',{class:'rough-tb-wk',text:w})),...days.map(cell))];
 }
 function paint(){
  nav.replaceChildren(button(line('fold'),()=>body.classList.toggle('is-folded'),{class:'rough-icon-button rough-tb-fold','aria-label':'左の一覧を畳む・広げる','data-tip':'畳む・広げる'}),
   navBtn('mine','自分のタスク','person',mine().filter(t=>!t.done).length),ctx.one?'':navBtn('asked','依頼したタスク','task',asked().filter(t=>!t.done).length));
  const list=filtered(),rooms=[...new Set(base().map(t=>t.room))],people=[...new Set(base().map(other))].filter(Boolean).sort();
  main.replaceChildren(
   el('div',{class:'rough-tb-top'},el('h3',{text:who==='mine'?'自分のタスク':'依頼したタスク'}),
    el('div',{class:'rough-tb-seg',role:'group','aria-label':'リストとカレンダー'},...[['list','リスト','list'],['calendar','カレンダー','calendar']].map(([v,l,ic])=>button([line(ic),' '+l],()=>{view=v;paint();},{class:view===v?'is-on':'','aria-pressed':String(view===v)})))),
   el('div',{class:'rough-tb-filters'},
    select('チャットを選択',[['','チャットを選択'],...rooms.map(r=>[r,ctx.label(r)])],room,v=>{room=v;}),
    ctx.one?'':select(who==='mine'?'依頼者を選択':'担当者を選択',[['',who==='mine'?'依頼者を選択':'担当者を選択'],...people.map(n=>[n,n])],person,v=>{person=v;}),
    select('期限を選択',DUES,dueF,v=>{dueF=v;}),
    dayF?el('span',{class:'rough-tb-daychip'},el('span',{text:dayText(dayF)}),button(line('x'),()=>{dayF='';paint();},{class:'rough-icon-button','aria-label':'日の絞り込みを外す',title:'外す'})):'',
    button('フィルタをリセット',()=>{room='';person='';dueF='';dayF='';paint();},{class:'rough-tb-reset'})),
   ...(view==='list'?paintList(list):paintCalendar(list)));
 }
 // Opening a task's chat from a card closes the window.
 body.addEventListener('click',e=>{if(e.target.closest('.rough-chat-taskroom'))dialog.close();});
 const EVENTS=['rough-tasks','rough-chat','rough-staff'],onChange=()=>{if(dialog.isConnected)paint();};EVENTS.forEach(e=>addEventListener(e,onChange));
 dialog.addEventListener('close',()=>EVENTS.forEach(e=>removeEventListener(e,onChange)),{once:true});
 paint();
 return {node:dialog,edit(t){form=ctx.form({task:t,onClose:()=>{form=null;paint();}});view='list';paint();form.focusText?.();}};
}

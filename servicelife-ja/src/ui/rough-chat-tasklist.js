// 「一覧」 of 社内チャット (2026-12-25 本人 18番), after Backlog's list of issues: every task a line (状態・内容・担当・頼んだ人・期日),
// the states over it one press apart, and a line pressed opens the list on the left and what was said about the task on the right.
// The tasks are the one set of rough-tasks.js and the talk is the chat's own (taskTalk), so the chat, this list and the dashboard
// always show the same thing. Screens with their source in 運用記録/20261225_全画面の監査/社内チャット.md.
import {el,button,icon} from './elements.js';
import {searchBox} from './rough-search.js';
import {partSwitch} from './rough-part-switch.js';
import {clipText,toast,askDelete} from './rough-settings-view.js';
import {tasks,canSeeTask,canEditTask,canCompleteTask,canDeleteTask,isLate,taskOrder,samePerson,personName,removeTask,TASK_STATES,taskState,setTaskState,office} from './rough-tasks.js';
import {bookingChip,dueText,fileStrip,taskDot} from './rough-chat-cards.js';
import {MORE_HEAD,moreButton,moreCell} from './rough-due-parts.js';
import {ymd,WEEK} from './rough-chat-parts.js';
import {staffAvatar} from './rough-staff.js';
import {columnEdge} from './rough-edge.js';
import {openTaskCalendar} from './rough-chat-calendar.js';

const SIZE=25;
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const DUES=[['','すべての期日'],['late','期日切れ'],['today','今日まで'],['week','今週中'],['none','期日なし']];
// As 予約一覧 writes a date in a list: month and day each in the room of two figures, so the marks stand in line. Late: red, with ！.
function dueCell(t){
 if(!t.due)return el('span',{class:'rough-tl-nodue',text:'—'});
 const d=new Date(t.due+'T12:00'),n=v=>el('span',{class:'rough-bk-num',text:String(v)}),late=isLate(t);
 return el('span',{class:'rough-bk-listwhen'+(late?' rough-tl-late':''),'aria-label':dueText(t)+(late?' 期日切れ':'')},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）',t.time?el('span',{text:t.time.replace(/^0/,'')}):'',late?' ！':'');
}
const person=name=>name?el('span',{class:'rough-tl-who'},staffAvatar(name,22),clipText(name)):'—';

// ctx: me, role, one, now(), label(room), inRoom(task,room), open(task), close(), edit(task), goChat(task), main (the talk and the message
// box, lent by the chat). now shown: ctx.opened().
export function taskList(ctx){
 const {me,role,one}=ctx,view={q:'',state:'all',who:'',room:'',due:'',page:1};
 const today=()=>ymd(new Date(ctx.now())),weekEnd=()=>{const d=new Date(ctx.now());d.setDate(d.getDate()+(7-d.getDay())%7);return ymd(d);};
 const visible=()=>tasks().filter(t=>canSeeTask(t,me,role));
 const weekStart=()=>{const d=new Date(ctx.now());d.setDate(d.getDate()-(d.getDay()+6)%7);return ymd(d);};
 // 今日まで・今週中: the late ones too, as they still wait; of the finished, only those of the day or the week itself.
 const upTo=(t,from,to)=>!!t.due&&t.due<=to&&(!t.done||t.due>=from);
 const inDue=t=>!view.due||(view.due==='late'?isLate(t):view.due==='none'?!t.due:view.due==='today'?upTo(t,today(),today()):view.due==='week'?upTo(t,weekStart(),weekEnd()):t.due===view.due);
 const inWho=t=>!view.who||(view.who==='mine'?samePerson(t.who,me):view.who==='asked'?samePerson(t.by,me):samePerson(t.who,view.who));
 const found=()=>visible().filter(t=>inWho(t)&&(!view.room||ctx.inRoom(t,view.room))&&(!view.q||[t.text,personName(t.who),personName(t.by)].join(' ').toLowerCase().includes(view.q)));
 // The late ones first, then the newest made (2026-12-10 本人); the finished stand under them, the last finished first.
 const order=(a,b)=>a.done!==b.done?(a.done?1:-1):a.done?(b.doneAt||b.at||0)-(a.doneAt||a.at||0):taskOrder(a,b);
 const change=(k,v)=>{view[k]=v;view.page=1;paint();};
 const select=(label,opts,k)=>{const s=el('select',{'aria-label':label},opts.map(([v,l])=>el('option',{value:v},l)));s.value=view[k];if(s.selectedIndex<0)s.value='';s.addEventListener('change',()=>change(k,s.value));return s;};
 const find=el('input',{type:'search',placeholder:'タスクを検索','aria-label':'タスクを検索'});find.addEventListener('input',()=>change('q',find.value.trim().toLowerCase()));
 const picks=el('span',{class:'rough-tl-picks'});
 const cal=button(icon('calendar-alt'),()=>openTaskCalendar({now:ctx.now,tasks:()=>found().filter(t=>!t.done&&t.due),pick:day=>{view.state='open';change('due',day);}}),{class:'rough-icon-button rough-tl-cal','aria-label':'カレンダーで見る',title:'カレンダーで見る'});
 const bar=el('div',{class:'filters rough-exp-filters rough-tl-bar',role:'search','aria-label':'タスクを探す'},searchBox(find),picks,cal);
 const list=el('div',{class:'rough-tl-scroll'}),foot=el('div',{class:'rough-bk-foot rough-tl-foot'}),paneHead=el('header',{class:'rough-tl-head'}),pane=el('section',{class:'rough-tl-pane','aria-label':'タスクのやり取り'},paneHead);
 const left=el('div',{class:'rough-tl-list'},list,foot),box=el('div',{class:'rough-tl-box'},left,pane);
 left.append(columnEdge(left,{name:'一覧',key:'sukimakun-chat-tasklist-w',min:190,max:()=>Math.min(560,box.clientWidth-360),set:w=>w==null?box.style.removeProperty('--tl-list'):box.style.setProperty('--tl-list',w+'px')}));
 const node=el('div',{class:'rough-tl'},bar,box);

 const canState=t=>canCompleteTask(t,me,role);
 const move=(t,to)=>{setTaskState(t,me,to);toast('タスクを「'+TASK_STATES.find(([k])=>k===to)[1]+'」にしました');};
 async function drop(t){if(!await askDelete(t.text,'',null,'タスク'))return;removeTask(t);toast('タスクを削除しました');}
 const edits=t=>[...(canEditTask(t,me,role)?[{text:'編集',fn:()=>ctx.edit(t)}]:[]),...(canDeleteTask(t,me,role)?[{text:'削除',cls:'is-refund',fn:()=>drop(t)}]:[])];
 const acts=t=>[...(canState(t)?TASK_STATES.filter(([k])=>k!==taskState(t)).map(([k,l])=>({text:'「'+l+'」にする',fn:()=>move(t,k)})):[]),...edits(t)];
 const opener=t=>button(t.text,()=>ctx.open(t),{class:'rough-tl-text',title:t.text});

 const HEAD=[['状態','c-state'],['内容',''],...(one?[]:[['担当','c-who'],['頼んだ人','c-who']]),['期日','c-due'],MORE_HEAD];
 const table=rows=>el('table',{class:'booking-table rough-tl-table'},el('thead',{},el('tr',{},HEAD.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),
  el('tbody',{},rows.length?rows.map(t=>el('tr',{class:t.done?'is-done':'',onclick:e=>{if(!e.target.closest('button,a'))ctx.open(t);}},
   el('td',{class:'c-state'},taskDot(t)),el('td',{},opener(t)),...(one?[]:[el('td',{},person(personName(t.who))),el('td',{},person(personName(t.by)||me))]),el('td',{},dueCell(t)),moreCell(t.text,acts(t))))
   :el('tr',{},el('td',{colspan:HEAD.length,class:'empty',text:'この条件のタスクはありません。'}))));
 // Beside an opened task the list keeps what tells the tasks apart: the words, then the state and the day.
 const slim=(rows,now)=>el('ul',{class:'rough-tl-slim'},rows.length?rows.map(t=>el('li',{},button([el('span',{class:'rough-tl-slimtext',text:t.text}),el('span',{class:'rough-tl-slimsub'},taskDot(t),dueCell(t))],()=>ctx.open(t),{class:'rough-tl-item'+(t===now?' is-on':'')+(t.done?' is-done':''),title:t.text,'aria-current':String(t===now)}))):el('li',{class:'rough-chat-empty',text:'この条件のタスクはありません。'}));

 function paintHead(t){
  const fact=(name,...what)=>el('span',{class:'rough-tl-fact'},el('small',{text:name}),...what),menu=edits(t);
  const now=canState(t)?partSwitch(TASK_STATES,taskState(t),to=>move(t,to),'このタスクの状態'):taskDot(t);
  paneHead.replaceChildren(
   el('div',{class:'rough-tl-title'},button(icon('arrow-left'),ctx.close,{class:'rough-icon-button rough-tl-back','aria-label':'一覧に戻る',title:'一覧に戻る'}),el('h2',{text:t.text}),now,menu.length?moreButton(t.text,menu):''),
   el('div',{class:'rough-tl-facts'},...(one?[]:[fact('担当',person(personName(t.who))),fact('頼んだ人',person(personName(t.by)||me))]),
    fact('期日',el('span',{class:isLate(t)?'rough-tl-late':'',text:dueText(t)+(isLate(t)?' ！':'')})),
    ctx.canRoom(t.room)?fact('チャット',button(ctx.label(t.room),()=>ctx.goChat(t),{class:'rough-tl-link'})):'',
    t.ref?.type==='booking'?bookingChip(t.ref.id,role):''),fileStrip(t));
 }
 function paint(){
  const all=found().filter(inDue),rows=all.filter(t=>view.state==='all'||(view.state==='open'?!t.done:taskState(t)===view.state)).sort(order),now=ctx.opened();
  const pages=Math.max(1,Math.ceil(rows.length/SIZE));view.page=Math.min(Math.max(1,view.page),pages);
  const shown=rows.slice((view.page-1)*SIZE,view.page*SIZE),people=[...new Set(visible().map(t=>personName(t.who)))].filter(Boolean).sort();
  picks.replaceChildren(select('タスクの状態',[['all','すべての状態'],['open','完了以外'],...TASK_STATES],'state'),...(one?[]:[select('人',[['','すべての人'],['mine','自分が担当'],['asked','自分が頼んだ'],...(office(role)?people.filter(n=>!samePerson(n,me)).map(n=>[n,n]):[])],'who'),
    select('チャット',[['','すべてのチャット'],...[...new Set([...visible().map(t=>t.room),...(view.room?[view.room]:[])])].map(r=>[r,ctx.label(r)])],'room')]),
   select('期日',[...DUES,...(view.due&&!DUES.some(([k])=>k===view.due)?[[view.due,dayText(view.due)]]:[])],'due'));
  const top=list.scrollTop;list.replaceChildren(now?slim(shown,now):table(shown));list.scrollTop=top;
  const go=n=>{view.page=n;list.scrollTop=0;paint();};
  foot.replaceChildren(...(pages>1?[button('‹ 前へ',()=>go(view.page-1),{disabled:view.page<=1}),el('span',{text:view.page+'／'+pages+'ページ'}),button('次へ ›',()=>go(view.page+1),{disabled:view.page>=pages})]:[]),el('div',{class:'count',role:'status',text:'全'+rows.length+'件'}));
  box.classList.toggle('is-open',!!now);pane.hidden=!now;if(now)paintHead(now);
 }
 // The tasks not done yet of one chat, as many as the number over that chat ('' for a business of one person: all its tasks).
 const only=room=>{Object.assign(view,{q:'',state:'open',who:'',room,due:'',page:1});find.value='';paint();};
 return {node,pane,paint,only,showOpened:()=>list.querySelector('.is-on')?.scrollIntoView({block:'nearest'})};
}

import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {needsAction,bookingHref,when,sampleBookings,NOW} from './rough-bookings-view.js';
import {tasks,saveTask,reminders,saveReminder,removeReminder,reminderDates,nextReminder,tickReminder,newId,REPEATS,repeatLabel} from './rough-tasks.js';

// Dashboard rough: what needs action now (対応が必要), what is due today / this week /
// this month / this year (予約・タスク・リマインダー), and the reminders themselves.
// After every section is built, each section's own items are gathered here.
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateCell=s=>{const d=new Date(s+'T12:00'),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const PERIODS=[['day','今日'],['week','今週'],['month','今月'],['year','今年']];
function range(p){
 const d=new Date(NOW);d.setHours(12,0,0,0);
 if(p==='day')return [ymd(d),ymd(d)];
 if(p==='week'){const a=new Date(d);a.setDate(a.getDate()-((a.getDay()+6)%7));const b=new Date(a);b.setDate(b.getDate()+6);return [ymd(a),ymd(b)];}
 if(p==='month')return [ymd(new Date(d.getFullYear(),d.getMonth(),1,12)),ymd(new Date(d.getFullYear(),d.getMonth()+1,0,12))];
 return [d.getFullYear()+'-01-01',d.getFullYear()+'-12-31'];
}

function reminderDialog(r){
 const text=el('input',{type:'text'}),due=el('input',{type:'date'}),repeat=el('select',{},REPEATS.map(([v,l])=>el('option',{value:v},l)));
 text.value=r?.text||'';due.value=r?nextReminder(r)||r.due:ymd(new Date(NOW));repeat.value=r?.repeat||'none';
 const fText=field('内容',text,440),fDue=field('期日',due,200);
 roughDialog(r?'リマインダーを編集':'リマインダーを追加',el('div',{class:'rough-form'},fText,fDue,field('繰り返し',repeat,200)),{width:520,saveLabel:'リマインダーを保存',tip:'期日になると、ダッシュボードの「やること」に出ます。\n繰り返しにすると、済んだ後に次の期日で出てきます。',onSave(){
  [fText,fDue].forEach(f=>f.setError(''));
  if(!text.value.trim()){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
  if(!due.value){fDue.setError('期日を入れてください。');due.focus();return '入力を確認してください。';}
  const next={text:text.value.trim(),due:due.value,repeat:repeat.value};
  if(r){Object.assign(r,next,{done:r.done.filter(x=>x<due.value)});saveReminder(r);}else saveReminder({id:newId('r'),done:[],...next});
  toast(r?'リマインダーを変更しました':'リマインダーを追加しました');}});
}

export function roughTodoView(){
 const node=el('section',{class:'dashboard-content rough-todo rough-tool'}),tbody=el('tbody');
 let period='week';
 const tabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'期間'}),dueBody=el('tbody'),remList=el('ul',{class:'rough-dash-rems'});
 function paint(){
  const items=needsAction();
  tbody.replaceChildren(...items.map(({b,kind,text})=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:kind})),el('td',{text:b.no}),el('td',{},clipText(b.name)),el('td',{text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),el('td',{},clipText(text)),
   el('td',{},el('a',{class:'rough-todo-open',href:bookingHref(b.no),text:'予約一覧で開く'})))));
  if(!items.length)tbody.append(el('tr',{},el('td',{colspan:6,class:'empty',text:'対応が必要な予約はありません。'})));
  tabs.replaceChildren(...PERIODS.map(([v,l])=>button(l,()=>{period=v;paint();},{class:'rough-dash-tab'+(v===period?' is-on':''),role:'tab','aria-selected':String(v===period)})));
  // 期日を過ぎて済んでいないタスク・リマインダーは、どの期間でも上に出す。
  const [from,to]=range(period),today=range('day')[0],rows=[];
  for(const b of sampleBookings())if(b.status!=='cancelled'&&b.at&&b.at.slice(0,10)>=from&&b.at.slice(0,10)<=to)rows.push({date:b.at.slice(0,10),kind:'予約',text:b.at.slice(11,16).replace(/^0/,'')+'　'+b.name+'　'+b.service,href:bookingHref(b.no)});
  for(const t of tasks())if(!t.done&&t.due&&t.due<=to&&(t.due>=from||t.due<today))rows.push({date:t.due,kind:'タスク',text:t.text+(t.who?'（'+t.who+'）':''),late:t.due<today,check:()=>{t.done=true;saveTask(t);toast('タスクを完了にしました');}});
  for(const r of reminders())for(const x of reminderDates(r,'2000-01-01',to))if(!x.done&&(x.date>=from||x.date<today))rows.push({date:x.date,kind:'リマインダー',text:r.text,late:x.date<today,check:()=>{tickReminder(r,x.date,true);toast('リマインダーを済みにしました');}});
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind));
  dueBody.replaceChildren(...rows.map(r=>el('tr',{class:r.late?'is-late':''},
   el('td',{class:'rough-dash-check'},r.check?el('input',{type:'checkbox','aria-label':'済みにする：'+r.text,onchange:r.check}):null),
   el('td',{},r.late?el('span',{class:'rough-dash-late'},'！ ',dateCell(r.date)):dateCell(r.date)),el('td',{text:r.kind}),
   el('td',{},r.href?el('a',{href:r.href},clipText(r.text)):clipText(r.text)))));
  if(!rows.length)dueBody.append(el('tr',{},el('td',{colspan:4,class:'empty',text:'この期間のやることはありません。'})));
  remList.replaceChildren(...reminders().map(r=>{const next=nextReminder(r);return el('li',{},
   el('div',{class:'rough-dash-rembody'},button(r.text,()=>reminderDialog(r),{class:'rough-chat-tasktext','aria-label':'リマインダーを編集：'+r.text}),
    el('div',{class:'rough-chat-taskmeta'},el('span',{text:next?'次：'+dayText(next):'済み'}),el('span',{text:'繰り返し：'+repeatLabel(r.repeat)}))),
   button(icon('trash'),async()=>{if(!await askDelete(r.text))return;removeReminder(r);toast('リマインダーを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'リマインダーを削除',title:'リマインダーを削除'}));}));
  if(!reminders().length)remList.append(el('li',{class:'rough-chat-empty',text:'リマインダーはありません。'}));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：ダッシュボード'})),
  el('article',{class:'dashboard-card rough-todo-card'},el('h3',{},icon('bell'),' 対応が必要'),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-todo-table'},el('thead',{},el('tr',{},['内容','受付番号','お客様','予約日時','詳しく',''].map(text=>el('th',{scope:'col',text})))),tbody))),
  el('div',{class:'dashboard-two rough-dash-two'},
   el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('clipboard-check'),' やること'),tabs),
    el('div',{class:'table-scroll rough-dash-scroll'},el('table',{class:'booking-table rough-dash-table'},el('thead',{},el('tr',{},['','日付','種類','内容'].map(text=>el('th',{scope:'col',text})))),dueBody))),
   el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('clock'),' リマインダー'),button([icon('plus'),' リマインダーを追加'],()=>reminderDialog(null),{class:'primary'})),remList)));
 paint();
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);addEventListener('rough-tasks',onChange);
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node,mount(){},dispose(){removeEventListener('vendor-settings',onChange);removeEventListener('rough-tasks',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

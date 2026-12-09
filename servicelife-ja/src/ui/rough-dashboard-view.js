import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup} from './rough-settings-view.js';
import {needsAction,bookingHref,when,sampleBookings,NOW,teamOf,money} from './rough-bookings-view.js';
import {expenseAlerts,expenseHref,askHref} from './rough-expenses-view.js';
import {soloStaff,staffInfo,shiftOf,punchOf,punch} from './rough-staff.js';
import {vehicleAlerts,licenceAlerts,docAlerts,vehicleHref} from './rough-assets.js';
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

// Bookings this person goes to (alone or in a team).
const involves=(b,me)=>!!b.staff&&(b.staff===me||(teamOf(b.staff)||[]).includes(me));
export function roughTodoView(me='',role='company_admin'){
 const admin=role==='company_admin'||soloStaff();
 const myBookings=()=>sampleBookings().filter(b=>admin||involves(b,me));
 const myTasks=()=>tasks().filter(t=>admin||t.who===me);
 const kpis=el('div',{class:'dashboard-kpis rough-dash-kpis'});
 // 勤務開始・勤務終了 (in the app, the top of its first screen). The phone app also checks its
 // notifications here; the sample shows that check with the person's last known state.
 const work=el('article',{class:'dashboard-card rough-dash-work'});
 async function press(){
  const date=range('day')[0],p=punchOf(me,date),now=new Date(NOW),hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  if(!p&&staffInfo(me)?.notify&&!await confirmPopup('スマホの通知がオフです',['このままでは、キャンセルや日時の変更の知らせが届きません。','通知をオンにしてから始めてください（アプリでは、ここから通知の設定を開きます）。'],{go:true}))return;
  if(p&&!await confirmPopup('勤務を終了しますか？',['今日の勤務：'+p.from+' 〜 '+hm],{go:true}))return;
  punch(me,date,hm);toast(p?'勤務を終了しました（'+hm+'）':'勤務を開始しました（'+hm+'）');
 }
 function paintWork(){
  const date=range('day')[0],s=shiftOf(me,date),p=punchOf(me,date);
  work.replaceChildren(el('h3',{},icon('clock'),' 勤務'),
   el('div',{class:'rough-dash-worknow'},el('strong',{text:p?(p.to?'勤務終了（'+p.from+' 〜 '+p.to+'）':'勤務中（'+p.from+' から）'):'まだ始めていません'}),el('span',{text:'今日の予定：'+(s?s.from+' 〜 '+s.to:'休み')})),
   p&&p.to?'':button(p?'勤務終了':'勤務開始',press,{class:p?'rough-work-end':'primary'}));
 }
 const node=el('section',{class:'dashboard-content rough-todo rough-tool'}),tbody=el('tbody');
 let period='week';
 const tabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'期間'}),dueBody=el('tbody'),remList=el('ul',{class:'rough-dash-rems'});
 function paint(){
  const items=needsAction().filter(({b})=>admin||involves(b,me)),money2=expenseAlerts(me,role);
  // Due dates of vehicles, licences and the business's papers (6・3・1 months before, and overdue).
  const dues=[...(admin?vehicleAlerts().map(a=>({kind:'車両の期限',text:a.text,href:vehicleHref(a.v.id),label:'車両の整備で開く'})):[]),
   ...licenceAlerts(admin?null:me).map(a=>({kind:'資格の期限',text:a.text,href:'#/licenses/?rough=1',label:'資格・許可証で開く'})),
   ...(role==='company_admin'?docAlerts().map(a=>({kind:'書類の期限',text:a.text,href:'#/company-documents/?rough=1',label:'登録書類で開く'})):[])];
  tbody.replaceChildren(...items.map(({b,kind,text})=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:kind})),el('td',{text:b.no}),el('td',{},clipText(b.name)),el('td',{text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),el('td',{},clipText(text)),
   el('td',{},el('a',{class:'rough-todo-open',href:bookingHref(b.no),text:'予約一覧で開く'})))),
   ...money2.map(x=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:x.kind})),el('td',{text:'—'}),el('td',{text:'—'}),el('td',{text:'—'}),el('td',{},clipText(x.text)),
    el('td',{},el('span',{class:'rough-todo-acts'},el('a',{class:'rough-todo-open',href:expenseHref(x.id),text:'経費で開く'}),el('a',{class:'rough-todo-open',href:askHref(x,me,role),text:'チャットで聞く'}))))),
   ...dues.map(x=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:x.kind})),el('td',{text:'—'}),el('td',{text:'—'}),el('td',{text:'—'}),el('td',{},clipText(x.text)),
    el('td',{},el('a',{class:'rough-todo-open',href:x.href,text:x.label})))));
  paintWork();
  // The numbers of each section, each opening that screen.
  const day0=range('day')[0],[mf,mt]=range('month');
  // Same as 集計レポート: money received this month, less refunds made this month.
  const inMonth=p=>{const d=ymd(new Date(p.t));return d>=mf&&d<=mt;};
  const sales=sampleBookings().reduce((n,b)=>n+(b.pays||[]).filter(inMonth).reduce((m,p)=>m+p.sum,0)-(b.refunds||[]).filter(inMonth).reduce((m,r)=>m+r.sum,0),0);
  const late=myTasks().filter(t=>!t.done&&t.due&&t.due<day0).length;
  kpis.replaceChildren(...[
   ['今日の予約',myBookings().filter(b=>b.status!=='cancelled'&&b.at&&b.at.slice(0,10)===day0).length+'件','#/appointments/?rough=1'],
   admin?['今月の売上',money(Math.round(sales*100)/100),'#/reports/?rough=1']:null,
   ['対応が必要',(items.length+money2.length+dues.length)+'件',null],
   soloStaff()?null:[admin?'確認待ちの経費':'修正を頼まれた経費',money2.length+'件','#/expenses/?rough=1'],
   ['期日を過ぎたタスク',late+'件','#/chat/?rough=1'],
  ].filter(Boolean).map(([k,v,href])=>href?el('a',{class:'dashboard-kpi rough-dash-kpi',href},el('small',{text:k}),el('strong',{text:v})):el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v}))));
  if(!items.length&&!money2.length&&!dues.length)tbody.append(el('tr',{},el('td',{colspan:6,class:'empty',text:'対応が必要な予約はありません。'})));
  tabs.replaceChildren(...PERIODS.map(([v,l])=>button(l,()=>{period=v;paint();},{class:'rough-dash-tab'+(v===period?' is-on':''),role:'tab','aria-selected':String(v===period)})));
  // 期日を過ぎて済んでいないタスク・リマインダーは、どの期間でも上に出す。
  const [from,to]=range(period),today=range('day')[0],rows=[];
  for(const b of myBookings())if(b.status!=='cancelled'&&b.at&&b.at.slice(0,10)>=from&&b.at.slice(0,10)<=to)rows.push({date:b.at.slice(0,10),kind:'予約',text:b.at.slice(11,16).replace(/^0/,'')+'　'+b.name+'　'+b.service,href:bookingHref(b.no)});
  for(const t of myTasks())if(!t.done&&t.due&&t.due<=to&&(t.due>=from||t.due<today))rows.push({date:t.due,kind:'タスク',text:t.text+(t.who?'（'+t.who+'）':''),late:t.due<today,check:()=>{t.done=true;saveTask(t);toast('タスクを完了にしました');}});
  // Reminders are the business's (insurance, rego, month end): shown to 管理者権限以上.
  if(admin)for(const r of reminders())for(const x of reminderDates(r,'2000-01-01',to))if(!x.done&&(x.date>=from||x.date<today))rows.push({date:x.date,kind:'リマインダー',text:r.text,late:x.date<today,check:()=>{tickReminder(r,x.date,true);toast('リマインダーを済みにしました');}});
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
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：ダッシュボード'})),me?work:null,kpis,
  el('article',{class:'dashboard-card rough-todo-card'},el('h3',{},icon('bell'),' 対応が必要'),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-todo-table'},el('thead',{},el('tr',{},['内容','受付番号','お客様','予約日時','詳しく',''].map(text=>el('th',{scope:'col',text})))),tbody))),
  el('div',{class:'dashboard-two rough-dash-two'+(admin?'':' is-one')},
   el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('clipboard-check'),' やること'),tabs),
    el('div',{class:'table-scroll rough-dash-scroll'},el('table',{class:'booking-table rough-dash-table'},el('thead',{},el('tr',{},['','日付','種類','内容'].map(text=>el('th',{scope:'col',text})))),dueBody))),
   !admin?null:el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('clock'),' リマインダー'),button([icon('plus'),' リマインダーを追加'],()=>reminderDialog(null),{class:'primary'})),remList)));
 paint();
 const EVENTS=['vendor-settings','rough-tasks','rough-expenses','rough-shifts','rough-assets'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node,mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

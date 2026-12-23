import {el,button,icon} from './elements.js';
import {sw} from './rough-switch.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup} from './rough-settings-view.js';
import {bookingHref,when,sampleBookings,NOW,money,moneyDues,dueSpan,dueDot,seriesEnds,statusOf,teamOf,placeLink,staffBookingPage,staffOpens,memoCell,lengthOf} from './rough-bookings-view.js';
import {soloStaff,staffInfo,inShift,shiftOf,punchOf,punch,runOf,partName,wall} from './rough-staff.js';
import {timerNow,timerControls,workDay} from './rough-timers.js';
import {chores,involves,isAdmin,opensBookings,workHref} from './rough-chores.js';
import {tasks,reminders,saveReminder,removeReminder,reminderDates,nextReminder,tickReminder,newId,REPEATS,repeatLabel,canCompleteTask,setTaskDone,samePerson,personName} from './rough-tasks.js';
import {unreadToMe} from './rough-chat-store.js';
import {figures,rangeOf,duesNow} from './rough-reports-view.js';
import {staffNotices,markRead} from './rough-staff-notices.js';
import {routeHash} from '../core/router.js';
import {setBellRead,moneyId} from './rough-bell-read.js';

// Dashboard rough. At the top, 今日やること: today's work, with 勤務開始・勤務終了 in its head (Housecall Pro's clock in above
// Open Work), today's visits in time order (Jobber's Home "Up next"), and the tasks and reminders of today and past their day.
// Below: the numbers, 対応が必要 (Jobber's To do), お金の期日, what comes after today (やること), and the reminders.
// It took the place of 本日の予定 (2026-12-12 本人「サイドバーにはいらない」): nothing shows in two places.
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateCell=s=>{const d=new Date(s+'T12:00'),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
// Today is in 今日やること; these tabs show what comes after it.
const PERIODS=[['week','今週'],['month','今月'],['year','今年']];
const hm=s=>s.slice(11,16).replace(/^0/,'');
// 担当スタッフ has no 予約一覧: a booking they go to opens here (?no=, rough-chores.js workHref), showing only the work
// (rough-bookings-view.js staffBookingPage: 向かっています, 作業を終了, the checklist, the photos).
function bookingHere(me,role,no){
 const page=staffBookingPage(no,me),back=el('p',{class:'rough-bk-links'},el('a',{href:routeHash(role,'/dashboard/',new URLSearchParams({rough:'1'})),text:'ダッシュボードに戻る'}));
 const node=el('section',{class:'bookings-content rough-bookings rough-dash-booking'},back,page||el('p',{class:'rough-bk-later',text:'受付番号 '+no+' の予約は、あなたの担当ではないため開けません。'}));
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node,mount(){},dispose(){document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}
// The state of a visit today, as Jobber's Home cards (completed・active・to go, and late when its end has passed).
const goes=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
function visitState(b,at,kind){
 if(kind==='survey')return b.survey.done?['下見の終了','green']:+new Date(at)+(b.survey.len||1)*36e5<NOW?['下見の終了がまだ','red']:['下見の予定','grey'];
 const s=statusOf(b);
 if(s==='done')return ['作業終了','green'];
 if(b.fieldDone)return ['作業終了の確認','green'];
 if(s==='offered')return ['お客様の返事待ち','grey'];
 if(s==='unpaid')return ['支払い待ち','grey'];
 if((b.mails||[]).some(m=>m.type==='day-of'&&ymd(new Date(m.t))===at.slice(0,10)))return ['向かっています','orange'];
 if(+new Date(at)+lengthOf(b)*36e5<NOW)return ['作業終了がまだ','red'];
 return ['これから','grey'];
}
// Today's visits (作業・追加の日時・下見): this person's, or everyone's for 管理者権限以上 (Jobber: unassigned work last).
function todayVisits(me,admin){
 const today=ymd(new Date(NOW)),rows=[],mine=w=>admin||goes(w,me);
 for(const b of sampleBookings()){
  if(b.status==='cancelled')continue;
  if(b.survey&&b.survey.at.slice(0,10)===today&&mine(b.survey.staff))rows.push({b,at:b.survey.at,kind:'survey',who:b.survey.staff});
  if(!b.at)continue;
  if(b.at.slice(0,10)===today&&mine(b.staff))rows.push({b,at:b.at,kind:'work',who:b.staff});
  if(Array.isArray(b.extra))for(const x of b.extra)if(x.ok&&x.at.slice(0,10)===today&&mine(x.staff))rows.push({b,at:x.at,kind:'extra',who:x.staff});
 }
 return rows.sort((a,b)=>(!a.who-!b.who)||a.at.localeCompare(b.at));
}
// 今日の予定が変わりました: the unread changes to this person's times today (Jobber: Today's schedule changed).
function todayChanges(me){
 const list=staffNotices(me).filter(n=>n.today&&!n.read);
 if(!list.length)return null;
 return el('div',{class:'rough-myday-notice',role:'status'},
  el('div',{class:'rough-myday-noticehead'},el('strong',{text:'今日の予定が変わりました（'+list.length+'件）'}),button('確認しました',()=>markRead(list.map(n=>n.id)),{class:'rough-myday-seen'})),
  el('ul',{},list.map(n=>el('li',{},el('span',{class:'rough-bk-dot is-'+n.color},n.label),clipText(n.text)))));
}
const SHOWN=6;
function range(p){
 const d=new Date(NOW);d.setHours(12,0,0,0);
 if(p==='day')return [ymd(d),ymd(d)];
 if(p==='week'){const a=new Date(d);a.setDate(a.getDate()-((a.getDay()+6)%7));const b=new Date(a);b.setDate(b.getDate()+6);return [ymd(a),ymd(b)];}
 if(p==='month')return [ymd(new Date(d.getFullYear(),d.getMonth(),1,12)),ymd(new Date(d.getFullYear(),d.getMonth()+1,0,12))];
 return [d.getFullYear()+'-01-01',d.getFullYear()+'-12-31'];
}

function reminderDialog(r){
 const text=el('input',{type:'text'}),due=el('input',{type:'date'}),repeat=sw(el('select',{},REPEATS.map(([v,l])=>el('option',{value:v},l))));
 text.value=r?.text||'';due.value=r?nextReminder(r)||r.due:ymd(new Date(NOW));repeat.value=r?.repeat||'none';
 const fText=field('内容',text,600),fDue=field('期日',due,600);
 roughDialog(r?'リマインダーを編集':'リマインダーを追加',el('div',{class:'rough-form'},fText,el('div',{class:'root-setting-row'},fDue,field('くり返し',repeat,600))),{width:520,saveLabel:r?'保存':'追加',tip:'期日の日から、ダッシュボードの「今日やること」に出ます（その前は「この先のやること」）。\nくり返しを選ぶと、済みにした後、次の期日にまた出ます。',onSave(){
  [fText,fDue].forEach(f=>f.setError(''));
  if(!text.value.trim()){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
  if(!due.value){fDue.setError('期日を入れてください。');due.focus();return '入力を確認してください。';}
  const next={text:text.value.trim(),due:due.value,repeat:repeat.value};
  if(r){Object.assign(r,next,{done:r.done.filter(x=>x<due.value)});saveReminder(r);}else saveReminder({id:newId('r'),done:[],...next});
  toast(r?'リマインダーを変更しました':'リマインダーを追加しました');}});
}

export function roughTodoView(me='',role='company_admin',query=new URLSearchParams()){
 if(query.get('no')&&!opensBookings(role))return bookingHere(me,role,query.get('no'));
 const admin=isAdmin(role),team=!soloStaff();
 const myBookings=()=>sampleBookings().filter(b=>admin||involves(b,me));
 const myTasks=()=>tasks().filter(t=>admin||samePerson(t.who,me));
 const kpis=el('div',{class:'dashboard-kpis rough-dash-kpis'});
 // 今日やること. Its head carries 勤務開始・勤務終了 (in the app, the top of its first screen). The phone app also checks its
 // notifications here; the sample shows that check with the person's last known state.
 const today=el('article',{class:'dashboard-card rough-dash-today'}),visitBody=el('tbody'),todayBody=el('tbody'),more=el('div',{class:'rough-dash-more'});
 let all=false;
 async function press(){
  // The day the punch goes to, a night's the day it began: one place with 打刻くん (workDay).
  const {day:date,at}=workDay(me),p=punchOf(me,date),hm2=wall(at),run=runOf(me,date);
  if(!p&&staffInfo(me)?.notify&&!await confirmPopup('スマホの通知がオフです',['このままでは、キャンセルや日時の変更の知らせが届きません。','通知をオンにしてから始めてください（アプリでは、ここから通知の設定を開きます）。'],{go:true}))return;
  if(p&&!await confirmPopup('勤務を終了',['今日の勤務：'+wall(p.from)+' 〜 '+hm2,...(run?['動いている「'+partName(run)+'」のタイマーも止まります。']:[])],{go:true}))return;
  punch(me,date,at);toast(p?'勤務を終了しました（'+hm2+'）':'勤務を開始しました（'+hm2+'）');
 }
 const workNode=()=>{
  if(!me)return null;
  const {day:date}=workDay(me),s=shiftOf(me,date),p=punchOf(me,date),open=p&&!p.to;
  // While working: the timer running now (勤務, 作業 on a booking, 移動…), and the choice of the next one (Jobber's Track time).
  return el('div',{class:'rough-dash-work'},el('div',{class:'rough-dash-worknow'},el('strong',{text:p?(p.to?'勤務終了（'+wall(p.from)+' 〜 '+wall(p.to)+'）':'勤務中（'+wall(p.from)+' から）'):'まだ始めていません'}),el('span',{text:open?'今：'+timerNow(me,date).text:'今日の勤務：'+(s?s.from+' 〜 '+wall(s.to):inShift(me)?'休み':'シフトなし')})),
   open?timerControls(me,{date}):null,p&&p.to?null:button(p?'勤務終了':'勤務開始',press,{class:p?'rough-work-end':'primary'}));
 };
 const notice=el('div',{class:'rough-myday-noticeslot'});
 const visitHead=['時刻','状態','受付番号',...(admin&&team?['担当']:[]),'お客様',...(admin?['サービス']:[]),'現場',...(admin?[]:['現場の連絡先','電話']),'メモ'];
 function paintToday(){
  notice.replaceChildren(...[todayChanges(me)].filter(Boolean));
  const list=todayVisits(me,admin),shown=all?list:list.slice(0,SHOWN);
  visitBody.replaceChildren(...shown.map(({b,at,kind,who})=>{const [st,color]=visitState(b,at,kind),contact=b.site?[b.site.name,b.site.phone]:[b.name,b.phone];
   return el('tr',{},el('td',{text:hm(at)+(kind==='extra'?'（追加）':kind==='survey'?'（下見）':'')}),el('td',{},el('span',{class:'rough-bk-dot is-'+color},st)),
    el('td',{},el('a',{href:workHref(role,b.no),text:b.no})),
    ...(admin&&team?[el('td',{},who?clipText(who):el('span',{class:'rough-dash-over',text:'未割り当て'}))]:[]),
    el('td',{},clipText(b.name)),...(admin?[el('td',{},clipText(b.service))]:[]),
    el('td',{},placeLink(b.address.split(',').slice(0,2).join(','),'現場')),
    ...(admin?[]:[el('td',{},clipText(contact[0])),el('td',{},el('a',{href:'tel:'+contact[1].replace(/\s/g,''),text:contact[1]}))]),
    // 顧客名簿のメモ (Jobber's linked notes), last as its length changes.
    el('td',{},memoCell(b)||'—'));}));
  if(!list.length)visitBody.append(el('tr',{},el('td',{colspan:visitHead.length,class:'empty',text:admin?'今日の訪問はありません。':'今日、あなたが行く予約はありません。'})));
  more.replaceChildren(...(list.length>SHOWN?[button(all?'少なく表示':'すべて表示（'+list.length+'件）',()=>{all=!all;paintToday();},{class:'rough-dash-moreb'})]:[]));
  // The tasks and reminders of today, and those past their day and not done (red ！), ticked off here.
  const rows=dueRows(ymd(new Date(NOW)),ymd(new Date(NOW)),true);
  todayBody.replaceChildren(...rows.map(dueRow));
  today.replaceChildren(...[el('div',{class:'rough-dash-head'},el('h3',{},icon('clipboard-check'),' 今日やること',el('span',{class:'rough-dash-date',text:dayText(ymd(new Date(NOW)))})),workNode()),notice,
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-dash-visits'+(admin?' is-office':'')+(admin&&team?' is-team':'')},el('thead',{},el('tr',{},visitHead.map(text=>el('th',{scope:'col',text})))),visitBody)),more,
   rows.length?el('table',{class:'booking-table rough-dash-table rough-dash-todaytasks'},el('thead',{},el('tr',{},['','期日','種類','タスク・リマインダー'].map(text=>el('th',{scope:'col',text})))),todayBody):null].filter(Boolean));
 }
 // Tasks, reminders, the end of a 定期, and (withBookings) the bookings, from from to to; late: also those past their day.
 function dueRows(from,to,late,withBookings=false){
  const day0=ymd(new Date(NOW)),rows=[];
  if(withBookings)for(const b of myBookings())if(b.status!=='cancelled'&&b.at&&b.at.slice(0,10)>=from&&b.at.slice(0,10)<=to)rows.push({date:b.at.slice(0,10),kind:'予約',text:hm(b.at)+'　'+b.name+'　'+b.service,href:opensBookings(role)||staffOpens(b,me)?workHref(role,b.no):null});
  // The same tasks as 社内チャット (rough-tasks.js); finishing one here tells the chat, as it does there.
  for(const t of myTasks())if(!t.done&&t.due&&t.due<=to&&(t.due>=from||late&&t.due<day0))rows.push({date:t.due,kind:'タスク',text:(t.time?t.time.replace(/^0/,'')+'　':'')+t.text+(t.who?'（'+personName(t.who)+'）':''),late:t.due<day0,
   href:t.ref?.type==='booking'?workHref(role,t.ref.id):null,check:canCompleteTask(t,me,role)?()=>{setTaskDone(t,me,true);toast('タスクを完了にしました');}:null});
  // 定期の終わり: on its end day, and from 30 days before it as a note to ask the customer whether to go on (Jobber: Ending within 30 days).
  if(admin)for(const x of seriesEnds()){const soon=ymd(new Date(new Date(x.until+'T12:00').getTime()-30*864e5));if(x.until>=from&&x.until<=to||!late&&day0>=soon&&x.until>day0&&x.until>=from)rows.push({date:x.until,kind:'定期の終わり',text:x.b.name+'　'+x.every+'の定期が、この日で終わります',href:bookingHref(x.b.no)});}
  // Reminders are the business's (insurance, rego, month end): shown to 管理者権限以上.
  if(admin)for(const r of reminders())for(const x of reminderDates(r,'2000-01-01',to))if(!x.done&&(x.date>=from||late&&x.date<day0))rows.push({date:x.date,kind:'リマインダー',text:r.text,late:x.date<day0,check:()=>{tickReminder(r,x.date,true);toast('リマインダーを済みにしました');}});
  return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind));
 }
 const dueRow=r=>el('tr',{class:r.late?'is-late':''},
  el('td',{class:'rough-dash-check'},r.check?el('input',{type:'checkbox','aria-label':'済みにする：'+r.text,onchange:r.check}):null),
  el('td',{},r.late?el('span',{class:'rough-dash-late'},'！ ',dateCell(r.date)):dateCell(r.date)),el('td',{text:r.kind}),
  el('td',{},r.href?el('a',{href:r.href},clipText(r.text)):clipText(r.text)));
 const node=el('section',{class:'dashboard-content rough-todo rough-tool'}),tbody=el('tbody'),moneyBody=el('tbody');
 let period='week';
 const tabs=el('div',{class:'rough-top-seg',role:'tablist','aria-label':'期間'}),dueBody=el('tbody'),remList=el('ul',{class:'rough-dash-rems'});
 function paint(){
  paintToday();
  // 用事 (rough-chores.js): bookings, 勤怠, expenses, and the due dates of vehicles, licences and papers.
  // Each row opens the thing (「チャットで相談」 is only for talking with one person, as 勤怠 has it: 2026-12-13 本人).
  // 人員の不足・シフトの未提出・打刻の修正の申請・備品の不足 (first) stand on top: the bookings below are in 予約一覧's order, far longer than the screen.
  const found=chores(me,role),list=[...found.filter(x=>x.first),...found.filter(x=>!x.first)],money2=list.filter(x=>x.ref?.type==='expense');
  // 担当の替えが必要 (rough-bookings-view.js awayBookings, the bell's too): its day is the time it is about. Any row opened here is read
  // on the bell as well, and stays here until it is put right.
  const atOf=x=>x.away?when(new Date(x.away.t)):x.b?(x.b.at?when(x.b.at):x.b.slots?.length?'候補 '+x.b.slots.length+'件':'日時未確定'):'—';
  tbody.replaceChildren(...list.map(x=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:x.kind})),el('td',{text:x.b?.no||'—'}),el('td',{},x.b?clipText(x.b.name):'—'),el('td',{text:atOf(x)}),el('td',{},clipText((x.brief||x.text)+(x.sub?'　'+x.sub:''))),
   el('td',{},el('span',{class:'rough-todo-acts'},el('a',{class:'rough-todo-open',href:x.href,text:x.label,onclick:()=>setBellRead(me,role,x.id,true)}))))));
  // お金の期日: what customers still owe with a deadline, past it first, then the nearest (Jobber: Past due・Awaiting payment).
  // 集計レポートの duesNow: 請求書 as the 請求書 tab counts them (late the day after the due day), 支払い (asked before the work) apart.
  // Opened here, its lines about money are read on the bell too.
  const openedMoney=no=>{for(const id of [...list.filter(x=>x.b?.no===no&&/期日切れ/.test(x.kind)).map(x=>x.id),...moneyDues().filter(d=>d.b.no===no).map(moneyId)])setBellRead(me,role,id,true);};
  const due=admin?duesNow():{all:[],late:[],payLate:[]},dues=due.all;
  moneyBody.replaceChildren(...[...dues.filter(d=>d.late),...dues.filter(d=>!d.late)].map(d=>el('tr',{},el('td',{},dueDot(d)),el('td',{text:d.kind}),el('td',{},el('a',{href:bookingHref(d.b.no),text:d.b.no,onclick:()=>openedMoney(d.b.no)})),el('td',{},clipText(d.b.name)),
   el('td',{class:'is-num',text:money(d.sum)}),el('td',{text:when(new Date(d.due))}),el('td',{class:d.late?'rough-dash-over':'',text:!d.late&&d.due<=NOW?'今日まで':dueSpan(d)}))));
  if(!dues.length)moneyBody.append(el('tr',{},el('td',{colspan:7,class:'empty',text:'期日のある未払いはありません。'})));
  // The numbers of each section, each opening that screen.
  const day0=ymd(new Date(NOW));
  // 集計レポートの「売上」の今月（作業終了の確定金額とキャンセル料、GSTを申請している業者はGST抜き）: the same function as there.
  const sales=figures(...rangeOf('month')).sales;
  const late=myTasks().filter(t=>!t.done&&t.due&&t.due<day0).length;
  kpis.replaceChildren(...[
   ['今日の予約',myBookings().filter(b=>b.status!=='cancelled'&&b.at&&b.at.slice(0,10)===day0).length+'件',opensBookings(role)?'#/appointments/?rough=1':null],
   admin?['今月の売上',money(Math.round(sales*100)/100),'#/reports/?rough=1']:null,
   ['対応が必要',list.length+'件',null],
   admin?['期日切れの請求書',due.late.length+'件',null]:null,
   admin&&due.payLate.length?['支払いの期日切れ',due.payLate.length+'件',null]:null,
   soloStaff()?null:[admin?'確認待ちの経費':'修正を頼まれた経費',money2.length+'件','#/expenses/?rough=1'],
   ['期日を過ぎたタスク',late+'件','#/chat/?rough=1&board=tasks'],
   soloStaff()?null:['自分宛ての未読',unreadToMe(me,role)+'件','#/chat/?rough=1&tab=to'],
  ].filter(Boolean).map(([k,v,href])=>href?el('a',{class:'dashboard-kpi rough-dash-kpi',href},el('small',{text:k}),el('strong',{text:v})):el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v}))));
  if(!list.length)tbody.append(el('tr',{},el('td',{colspan:6,class:'empty',text:'対応が必要なことはありません。'})));
  tabs.replaceChildren(...PERIODS.map(([v,l])=>button(l,()=>{period=v;paint();},{class:'rough-top-segbtn'+(v===period?' is-on':''),role:'tab','aria-selected':String(v===period)})));
  // やること: from tomorrow to the end of the period (today and what is past its day are in 今日やること above).
  const to=range(period)[1],tomorrow=ymd(new Date(new Date(day0+'T12:00').getTime()+864e5));
  const rows=tomorrow<=to?dueRows(tomorrow,to,false,true):[];
  dueBody.replaceChildren(...rows.map(dueRow));
  if(!rows.length)dueBody.append(el('tr',{},el('td',{colspan:4,class:'empty',text:'明日からこの期間の終わりまで、やることはありません。'})));
  remList.replaceChildren(...reminders().map(r=>{const next=nextReminder(r);return el('li',{},
   el('div',{class:'rough-dash-rembody'},button(r.text,()=>reminderDialog(r),{class:'rough-chat-tasktext','aria-label':'リマインダーを編集：'+r.text}),
    el('div',{class:'rough-chat-taskmeta'},el('span',{text:next?'次：'+dayText(next):'済み'}),el('span',{text:'くり返し：'+repeatLabel(r.repeat)}))),
   button(icon('trash'),async()=>{if(!await askDelete(r.text,'',null,'リマインダー'))return;removeReminder(r);toast('リマインダーを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'リマインダーを削除',title:'リマインダーを削除'}));}));
  if(!reminders().length)remList.append(el('li',{class:'rough-chat-empty',text:'リマインダーはありません。'}));
 }
 node.append(...[today,kpis,
  el('article',{class:'dashboard-card rough-todo-card'},el('h3',{},icon('bell'),' 対応が必要'),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-todo-table is-needs'},el('thead',{},el('tr',{},['内容','受付番号','お客様','予約日時','詳細',''].map(text=>el('th',{scope:'col',text})))),tbody))),
  !admin?null:el('article',{class:'dashboard-card rough-todo-card'},el('h3',{},icon('credit-card'),' お金の期日'),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-todo-table rough-dash-money'},el('thead',{},el('tr',{},['状態','内容','受付番号','お客様','金額','期日','期日まで'].map((text,i)=>el('th',{scope:'col',class:i===4?'is-num':'',text})))),moneyBody))),
  el('div',{class:'dashboard-two rough-dash-two'+(admin?'':' is-one')},
   el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('calendar-alt'),' この先のやること'),tabs),
    el('div',{class:'table-scroll rough-dash-scroll'},el('table',{class:'booking-table rough-dash-table'},el('thead',{},el('tr',{},['','日付','種類','内容'].map(text=>el('th',{scope:'col',text})))),dueBody))),
   !admin?null:el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},icon('clock'),' リマインダー'),button([icon('plus'),' リマインダーを追加'],()=>reminderDialog(null),{class:'primary'})),remList))].filter(Boolean));
 paint();
 const EVENTS=['vendor-settings','rough-tasks','rough-expenses','rough-shifts','rough-assets','rough-supplies','rough-chat','rough-staff-notices'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node,refresh:onChange,mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

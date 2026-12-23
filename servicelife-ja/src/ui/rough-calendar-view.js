import {BELL} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {toast,clipText,roughDialog,closedOn,withTip} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as bookings from './rough-bookings-view.js';
import {sampleBookings,needsAction,statusOf,whoOn,teamOf,NOW,lengthOf,scheduleDrop,isArchived} from './rough-bookings-view.js';
import {STAFF,TEAMS,workShift,awayAt,AWAY_WORD,soloStaff,staffColor,wall,plus24,isOvernight,ymd as dayOf} from './rough-staff.js';
import {routeHash} from '../core/router.js';
import {fieldOn} from './rough-shift-submit.js';
import {onSite,groupPeople,siteGroup} from './rough-groups.js';
import {pickDay} from './rough-day-picker.js';
import {stepButtons,periodButton} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {periodTitle} from './rough-period.js';
import {openBeside} from './rough-beside.js';
import {filterChip} from './rough-filter-chip.js';
import {openVisit,faces} from './rough-visit-card.js';
import {newWindow} from './rough-new-booking.js';
import {KINDS,hiddenKinds,keepHidden,itemsBetween,itemLine,itemCard,openItem,moveItem,canMove} from './rough-cal-items.js';

// A person's day not worked, in the words of 勤怠管理 (当日欠勤・無断欠勤・休暇・休み).
const awayWord=(who,date)=>AWAY_WORD[awayAt(who,date)?.kind]||'休み';
// 予約スケジュール: the same bookings as 予約一覧, by month, by week (a column per day) or by day (a column per person, 割り当てなし
// first), with the hours down the left, as Jobber's schedule (2026-12-16 本人: what each booking is must be plain from its card, as
// Jobber shows it). A card carries the time, the customer, the address, who goes with the vehicle, and the state, on a light ground of the
// colour of who goes (Jobber's calendar colours); pressed, it opens the whole summary beside it (rough-visit-card.js, Jobber's
// pop-up), and 予約を開く goes to the booking. White is the business hours, outside them muted, as in Jobber.
// The office drags a booking to change its date and time (by day also who goes; by month the date only, keeping the time), pulls
// its lower edge to change its length, and puts it back on 日時を決める予約 to take its date off. Every drop opens 予約一覧's own
// dialog, filled in, so the same checks and mails apply. 担当 and 状態 narrow what is shown (Jobber's Team and Status filters).
// 満了 stops new bookings from the booking form for a day, a morning/afternoon or an hour of the business hours; the bookings
// already made stay. A day off (定休日・臨時休業 in 設定 › 会社情報) wins over 満了 and cannot be made 満了.
// An empty time pressed makes a booking, a タスク or a 社内の予定 there (Jobber: press the schedule to create). What has no time that day
// (Jobber's Anytime) is at the top of the day; tasks, events and reminders come from rough-cal-items.js.
// The time runs from an hour before 営業時間 opens to an hour after it closes (more only when a visit shown lies outside).
const STORE='sukimakun-preview-full-1';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const hm=h=>Math.floor(h)+':'+pad(Math.round(h%1*60));
const FULL_FIRST=['2026-12-12|13','2026-12-12|14','2026-12-12|15','2026-12-12|16','2026-12-12|17','2026-12-12|18'];
const full=new Set((()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||FULL_FIRST;}catch{return [];}})());
const keepFull=()=>{try{sessionStorage.setItem(STORE,JSON.stringify([...full]));}catch{/* kept until reload */}};
// 「見本を最初に戻す」 (rough-sample-reset): 満了 starts again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}full.clear();for(const k of FULL_FIRST)full.add(k);});
const STATE_CLASS={offered:'is-waiting',unpaid:'is-waiting',fixed:'is-done',done:'is-finished'};
const STATE_TEXT={offered:'お客様の返事待ち',unpaid:'お客様の支払い待ち',fixed:'予約確定',done:'作業終了'};
const involves=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
const areaOf=a=>(a||'').split(',')[1]?.trim()||'';
const STEP=30;
const DRAGGABLE=new Set(['offered','unpaid','fixed']);
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
// In the month view a week is at least MONTH_ROW high and grows with its visits, so none is hidden (Jobber's month view).
const MONTH_ROW=76;
// The head of a column, the hours' column, one hour (a visit of an hour and a half shows every line), and the narrowest column and
// the narrowest card where visits overlap: the columns then go on sideways.
const HEAD_WEEK=62,TIME_W=44,HOUR_H=80,DAY_MIN=130,CARD_MIN=102;
const BOX_MIN=360;
// 土日を隠す (Jobber: Hide weekends), kept on this device.
const WEEKEND='sukimakun-cal-no-weekend';
const noWeekend=()=>{try{return localStorage.getItem(WEEKEND)==='1';}catch{return false;}};
const keepWeekend=off=>{try{off?localStorage.setItem(WEEKEND,'1'):localStorage.removeItem(WEEKEND);}catch{/* kept until reload */}};
// How 日 lies (people across, or down with the hours across) and how visits at the same time are put (side by side, or laid over each
// other), and the order of 日時を決める予約 (Jobber's day layout, appointment layout and unscheduled sort), kept on this device.
const LOOK='sukimakun-cal-look',lookOf=()=>{try{return {day:'',lap:'',sort:'old',...JSON.parse(localStorage.getItem(LOOK)||'{}')};}catch{return {day:'',lap:'',sort:'old'};}};
const keepLook=x=>{try{localStorage.setItem(LOOK,JSON.stringify(x));}catch{/* kept until reload */}};
const SORTS=[['old','受付の古い順',(a,b)=>a.got-b.got],['new','受付の新しい順',(a,b)=>b.got-a.got],['wish','希望の日が近い順',(a,b)=>(firstWish(a)||'9').localeCompare(firstWish(b)||'9')||a.got-b.got],['name','お客様の名前順',(a,b)=>a.name.localeCompare(b.name)]];
const firstWish=b=>(b.slots||[]).map(x=>x.at).sort()[0];
const anytime=v=>v.at.slice(11,16)==='00:00';
// By day with the hours across: the people's column, an hour's width and a row's height.
const ROW_WHO=150,HOUR_W=104,ROW_H=72;
const isWeekend=d=>[0,6].includes(d.getDay());
// 営業時間 of 設定 › 会社情報, read through the module as 集計 does (whole hours; a half hour counts as the hour it starts).
const hoursOf=()=>{const h=settings.businessHours?.()||{start:'09:00',end:'18:00'},at=t=>+String(t).slice(0,2)+(+String(t).slice(3,5)||0)/60;
 const open=Math.floor(at(h.start)),close=Math.ceil(at(h.end));return close>open&&open>=0?{open,close}:{open:9,close:18};};
// For finding a time (rough-free-times.js): the business hours, and whether 満了 stops any hour of a job that day.
export const openHours=hoursOf;
export const fullIn=(date,from,to)=>{for(let h=Math.floor(from);h<to;h++)if(full.has(date+'|'+h))return true;return false;};
const hourOf=v=>+v.at.slice(11,13)+(+v.at.slice(14,16))/60;
const dayLabel=d=>(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';
const wishText=at=>{const d=new Date(at.slice(0,10)+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+at.slice(11,16).replace(/^0/,'');};

export function roughCalendarView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-cal'});
 const from0=query.get('date')?new Date(query.get('date')+'T12:00'):new Date(NOW);
 let start=monday(from0),day=new Date(from0),view=['day','month'].includes(query.get('view'))?query.get('view'):'week',dragging=null,onlyWho=new Set(),onlyState=new Set(),picked=null,hideEnds=noWeekend(),look=lookOf(),hide=hiddenKinds();
 // The rows shown (first:00 to last:00), their height, and the hours the booking form offers (営業時間).
 let first=8,last=19,row=HOUR_H,bookHours=[9,10,11,12,13,14,15,16,17],painted='',shownWeek='',pulled=false;
 day.setHours(12,0,0,0);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('span',{class:'rough-cal-title'}),side=el('aside',{class:'rough-cal-side',id:'rough-cal-side','aria-label':'日時を決める予約'});
 const scroller=el('div',{class:'rough-cal-scroll'},grid);
 const sideCount=el('span',{class:'rough-cal-count'});
 const setLook=x=>{look={...look,...x};keepLook(look);shownWeek='';paint();};
 const sortBtn=button('⇅',()=>bookings.openMenu('日時を決める予約の並び',SORTS.map(([k,text])=>({text,check:look.sort===k,fn:()=>setLook({sort:k})})),sortBtn),{class:'rough-cal-sort','aria-label':'日時を決める予約の並び','aria-haspopup':'menu','aria-expanded':'false',title:'並び順'});
 const sideHead=el('h2',{class:'rough-cal-sidebtn'},el('span',{class:'rough-cal-sidename',text:'日時を決める予約'}),sideCount,sortBtn);
 const legend=el('div',{class:'rough-cal-legend'});
 const ghost=el('div',{class:'rough-cal-ghost',hidden:true});
 // The shown range is also the button that opens a month to pick a day from (rough-topbar.js and rough-day-picker.js, shared with 勤怠管理).
 const titleBtn=periodButton(title,()=>pickDate());
 const rows=()=>[...Array(last-first).keys()].map(i=>first+i);
 // Visits on a date: the booked time and the dates added (日時を追加) the customer agreed to, and a 下見 (the
 // booking's b.survey, set in 予約一覧) on its own day and length.
 function visits(){
  const out=[];
  for(const b of sampleBookings()){
   if(b.status==='cancelled')continue;
   if(b.survey&&(office||involves(b.survey.staff,me)))out.push({b,at:b.survey.at,staff:b.survey.staff,car:'',first:true,survey:true,len:b.survey.len||1});
   if(statusOf(b)==='pick'||!b.at)continue;
   if(!office&&!involves(b.staff,me))continue;
   out.push({b,at:b.at,staff:b.staff,car:b.car,first:true,len:lengthOf(b)});
   if(Array.isArray(b.extra))for(const x of b.extra.filter(x=>x.ok))out.push({b,at:x.at,staff:x.staff,car:b.car,first:false,len:lengthOf(b)});
  }
  return out.filter(isShown);
 }
 // Tasks, events and reminders around what is shown; 状態 is of bookings, so with one chosen they step aside.
 function things(){
  if(onlyState.size||picked)return [];
  const at=n=>{const d=new Date(view==='week'?start:day);d.setDate(d.getDate()+n);return ymd(d);};
  return itemsBetween(at(-45),at(45),{me,role,hide}).filter(v=>!onlyWho.size||v.item.type==='event'||[...onlyWho].some(w=>w?v.staff===w||(teamOf(w)||[]).includes(v.staff):!v.staff));
 }
 // 担当 and 状態 chosen above. A person also shows the visits of their teams; a 下見 is a state of its own.
 const stateOf=v=>v.survey?'survey':statusOf(v.b);
 const isShown=v=>(!onlyWho.size||[...onlyWho].some(w=>w?v.staff===w||involves(v.staff,w):!v.staff))&&(!onlyState.size||onlyState.has(stateOf(v))||onlyState.has('need')&&office&&needsAction().some(n=>n.b===v.b));
 // 営業時間 with an hour either side; a visit shown outside that adds rows for this week (or day) only, so none is hidden.
 function rowsFor(list){
  const {open,close}=hoursOf();bookHours=[...Array(close-open).keys()].map(i=>open+i);
  first=Math.max(0,open-1);last=Math.min(24,close+1);
  for(const v of list){const f=hourOf(v);first=Math.min(first,Math.floor(f));last=Math.min(24,Math.max(last,Math.ceil(f+v.len)));}
 }
 // The page's own height (the 画面サイズ preview box when it is on), so the table ends at the bottom of the first screen.
 function screen(){
  const root=document.documentElement,app=document.getElementById('app');
  if(root.classList.contains('vp-sim')&&app){const cs=getComputedStyle(root);return {h:parseFloat(cs.getPropertyValue('--vp-height'))||innerHeight,scale:parseFloat(cs.getPropertyValue('--vp-scale'))||1,top:app.getBoundingClientRect().top,scrolled:app.scrollTop};}
  return {h:innerHeight,scale:1,top:0,scrolled:scrollY};
 }
 // The box's height: from where it starts to the key of the colours under it (measured, as it may take two lines), 8px above the bottom.
 function fitBox(){
  if(!node.isConnected)return 503;
  const s=screen(),top=(scroller.getBoundingClientRect().top-s.top)/s.scale+s.scrolled;
  let h=Math.max(BOX_MIN,Math.floor(s.h-top-16-legend.offsetHeight));scroller.style.height=side.style.height=h+'px';
  const over=(node.getBoundingClientRect().bottom-s.top)/s.scale+s.scrolled-s.h;if(over>0&&h>BOX_MIN){h=Math.max(BOX_MIN,h-over);scroller.style.height=side.style.height=h+'px';}
  return h;
 }
 // 満了 of one day, beside what was pressed: the hours of 営業時間 to stop, by the day, the half day or the hour. Nothing changes until 保存.
 function openFull(d,anchor){
  const date=ymd(d),was=bookHours.filter(h=>full.has(date+'|'+h)),pick=new Set(was);
  const kept=el('input',{type:'hidden'}),quick=el('div',{class:'rough-wk-quick',role:'group','aria-label':'まとめて選ぶ'}),each=el('div',{class:'rough-wk-hours',role:'group','aria-label':'1時間ごと'});
  const halves=[['1日',bookHours],['午前',bookHours.filter(h=>h<12)],['午後',bookHours.filter(h=>h>=12)]].filter(([,hours])=>hours.length);
  const draw=()=>{kept.value=[...pick].sort((a,b)=>a-b).join();
   for(const [i,[,hours]] of halves.entries())quick.children[i].setAttribute('aria-pressed',String(hours.every(h=>pick.has(h))));
   bookHours.forEach((h,i)=>each.children[i].setAttribute('aria-pressed',String(pick.has(h))));};
  quick.append(...halves.map(([label,hours])=>button(label,()=>{const on=hours.every(h=>pick.has(h));for(const h of hours)on?pick.delete(h):pick.add(h);draw();})));
  each.append(...bookHours.map(h=>button(h+':00',()=>{pick.has(h)?pick.delete(h):pick.add(h);draw();})));
  draw();
  openBeside(anchor,()=>roughDialog((d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）の受付を変更',el('div',{class:'rough-form'},kept,quick,each,null),
   {tip:'黒い時間が満了です。\n予約フォームで選べなくなります。\n\n満了は、新しい予約を止めるだけです。\n決まっている予約は変わりません。\n\n休みの日（定休日・臨時休業）は、設定の会社情報で決めます。',onSave(){
    const added=[...pick].some(h=>!was.includes(h)),opened=was.some(h=>!pick.has(h));
    for(const h of bookHours)pick.has(h)?full.add(date+'|'+h):full.delete(date+'|'+h);
    keepFull();paint();if(added||opened)toast(added&&opened?'満了の時間を変えました':added?'満了にしました':'満了を解除しました');}}));
 }
 // The month to pick a day from (rough-day-picker.js): a day opens the view in use at that day: by week the 7 days from it (2026-12-15 本人「6日から
 // 始まる週。それを9からにしたいって場合もあるじゃんね」), by day that day, by month its month.
 function pickDate(){
  const shown=view==='day'?[ymd(day)]:view==='week'?[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return ymd(d);}):null;
  pickDay({at:view==='week'?start:day,today:ymd(new Date(NOW)),back:titleBtn,
   isShown:d=>shown?shown.includes(ymd(d)):d.getFullYear()===day.getFullYear()&&d.getMonth()===day.getMonth(),
   pick:d=>{day=d;day.setHours(12,0,0,0);start=view==='week'?new Date(day):monday(day);paint();}});
 }
 function paint(){
  const seven=[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;}),days=hideEnds?seven.filter(d=>!isWeekend(d)):seven;
  title.textContent=periodTitle(ymd(start),ymd(seven[6]));
  const all=[...visits(),...things()],need=needsAction();
  paintSide();paintLegend();
  grid.className='rough-cal-grid is-'+view+(office?'':' is-staff')+(hideEnds&&view==='month'?' is-five':'')+(picked?' is-picking':'');
  const shown=view==='day'?[ymd(day)]:view==='week'?days.map(ymd):[];
  rowsFor(all.filter(v=>shown.includes(v.at.slice(0,10))&&!anytime(v)));
  fitBox();grid.style.gridTemplateColumns='';painted=sizeKey();
  if(view==='month')return paintMonth(all,need);
  if(view==='day')return paintDay(all,need);
  const on=days.map(d=>all.filter(v=>v.at.slice(0,10)===ymd(d))),of=on.map(list=>laneOut(list.filter(v=>!anytime(v)))),tops=on.map(list=>list.filter(anytime)),now=ymd(new Date(NOW));topRows(tops);
  columns(of,days.map((d,i)=>weekDay(d,of[i],need,tops[i])),ymd(start)+days.length,days.findIndex(d=>ymd(d)===now));
 }
 // What has no time, at the top of each day: up to three lines, the rest by scrolling. No such day, no row.
 function topRows(tops){const n=Math.min(3,Math.max(0,...tops.map(x=>x.length)));grid.style.setProperty('--wk-any',n?n*23+6+'px':'0px');grid.style.setProperty('--wk-head',HEAD_WEEK+(n?n*23+6:0)+'px');grid.classList.toggle('has-any',!!n);}
 const topLines=(list,need,date,who)=>{const box=el('div',{class:'rough-wk-any'},...list.map(v=>topLine(v,need)));if(office)dropTop(box,date,who);return box;};
 function topLine(v,need){
  if(v.item){const n=itemLine(v);itemOpens(n,v);return n;}
  const x=facts(v,need),n=el('div',{class:'rough-wk-chip is-visit '+x.kind+(x.drag?' is-drag':''),draggable:x.drag&&!picked?'true':'false',style:x.who?'--who:'+x.who:'',title:'時間未定'},x.need.length?el('b',{'aria-hidden':'true',text:'!'}):null,nameOf(x.b));
  opens(n,v,x);return n;
 }
 // A task, an event or a reminder: pressed, what it is; dragged, moved at once (with 元に戻す).
 function itemOpens(n,v){
  n.addEventListener('click',e=>{e.stopPropagation();openItem(n,v,{me,role,paint});});
  if(office&&canMove(v,me,role)){n.draggable=true;n.classList.add('is-drag');n.addEventListener('dragstart',e=>{dragging={v,len:v.len};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',v.item.text);setTimeout(()=>grid.classList.add('is-holding'),0);});}
 }
 function dropTop(box,date,who){
  const ok=()=>dragging?.v;
  box.addEventListener('dragover',e=>{if(!ok())return;e.preventDefault();box.classList.add('is-over');});box.addEventListener('dragleave',()=>box.classList.remove('is-over'));
  box.addEventListener('drop',e=>{if(!ok())return;e.preventDefault();const d=dragging;endDrag();moveItem(d.v,date+'T00:00',who,{paint});});
 }
 // The hours and the columns beside them, kept where they were scrolled to while the same ones are shown.
 function columns(of,nodes,key,at){
  const kept=shownWeek===key?[scroller.scrollLeft,scroller.scrollTop]:null;
  grid.style.gridTemplateColumns=TIME_W+'px '+of.map(list=>{const n=Math.max(DAY_MIN,...look.lap?[]:list.map(p=>p.group.n*CARD_MIN+8));return `minmax(${n}px,${n}fr)`;}).join(' ');
  grid.replaceChildren(el('div',{class:'rough-wk-times','aria-hidden':'true'},el('div',{class:'rough-wk-head'},el('span',{class:'rough-wk-anyname',text:'終日'})),el('div',{class:'rough-wk-hourlist'},...rows().map(h=>el('span',{class:bookHours.includes(h)?'':'is-off',style:'height:'+row+'px',text:h+':00'})))),
   ...nodes);
  // It opens at its first working hour (or an earlier visit), and at today when today is further right than the screen shows.
  if(!scroller.isConnected)return;
  if(kept){[scroller.scrollLeft,scroller.scrollTop]=kept;return;}
  shownWeek=key;const t=grid.children[at+1];
  scroller.scrollLeft=t&&t!==grid.children[0]&&t.offsetLeft+t.offsetWidth>scroller.clientWidth?t.offsetLeft-TIME_W:0;
  scroller.scrollTop=(Math.min(bookHours[0]??first,...of.flat().map(p=>Math.floor(p.from)))-first)*row;
 }
 // One day of the week: its head (the date, pressed for that day by person; the counts; whether it takes bookings), then the
 // hours with the visits at their times. The button for 満了 opens the window of the whole day's hours.
 function weekDay(d,placed,need,top){
  const date=ymd(d),closed=closedOn(d),count=[...placed.map(p=>p.v),...top].filter(v=>v.b&&!v.survey).length,working=fieldOn(date);
  const on=bookHours.filter(h=>full.has(date+'|'+h)),all=on.length>0&&on.length===bookHours.length,word=all?'満了':on.length?'一部満了':'受付中',cls=all?' is-full':on.length?' is-part':'';
  const pill=closed?null:office?button(word,()=>openFull(d,pill),{class:'rough-wk-state'+cls,'aria-label':dayLabel(d)+'の受付：'+word,...(on.length&&!all?{title:ranges(on)+' 満了'}:{})}):on.length?el('span',{class:'rough-wk-state is-word'+cls,text:word}):null;
  const body=el('div',{class:'rough-wk-body',style:'grid-auto-rows:'+row+'px','data-date':date},...cells(date,closed),...placed.map(p=>card(p,need)));
  if(office){dropOn(body,date,undefined);pressOn(body,date,closed);}
  return el('div',{class:'rough-wk-day'+(date===ymd(new Date(NOW))?' is-today':'')+(closed?' is-closed':'')},
   el('div',{class:'rough-wk-head'},
    el('div',{class:'rough-wk-date'},button([el('strong',{text:String(d.getDate())}),el('span',{text:WEEK[d.getDay()]})],()=>{day=new Date(d);setView('day',true);},{'aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),closed&&!count?null:withTip(el('b',{text:count+'件'}),'予約 '+count+'件（下見は数えません）')),
    el('div',{class:'rough-wk-meta'},closed?el('span',{class:'is-off'},clipText(closed)):soloStaff()?el('span'):el('span',{text:'出勤'+working+'人'}),
     closed&&office?el('a',{class:'rough-wk-set',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}):pill),topLines(top,need,date)),
   body);
 }
 // 13:00〜15:00・17:00〜18:00 for the hours 13, 14 and 17.
 const ranges=hours=>{const out=[];for(const h of hours){const x=out[out.length-1];if(x&&x[1]===h)x[1]=h+1;else out.push([h,h+1]);}return out.map(([a,b])=>a+':00〜'+b+':00').join('・');};
 // The hour cells of a track or a column: outside 営業時間 muted (as Jobber does), a day off and the hours a person does not work grey.
 function cells(date,closed,off){
  return rows().map(h=>{const on=full.has(date+'|'+h),biz=bookHours.includes(h),out=off?.(h);
   return el('div',{class:'rough-cal-cell'+(on&&biz?' is-full':'')+(closed||out?' is-closed':biz?'':' is-off'),title:closed||(out?'勤務時間外':biz?on?'満了':'':'営業時間外')});});
 }
 // Groups of visits that overlap, each visit in a lane of its group (a group on its own takes the whole width).
 function laneOut(list){
  const out=[],lanes=[];let group=null,until=-1;
  for(const v of [...list].sort((a,b)=>a.at.localeCompare(b.at))){const from=hourOf(v),to=from+v.len;
   if(from>=until){group={n:0};lanes.length=0;}
   until=Math.max(until,to);
   let lane=lanes.findIndex(e=>e<=from);if(lane<0){lane=lanes.length;lanes.push(to);}else lanes[lane]=to;
   group.n=Math.max(group.n,lanes.length);out.push({v,from,lane,group});}
  return out;
 }
 // What a booking shows, in its card, the month's line and its summary.
 function facts(v,need){
  const b=v.b,s=statusOf(b),from=hourOf(v);
  // A 下見 is told apart by its words and dashed edge; its state reads as in 予約一覧.
  const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):(STATE_CLASS[s]||'')+(s==='fixed'&&!v.staff&&!soloStaff()?' is-fixed-open':''),state=v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'';
  const mine=office?need.filter(n=>n.b===b):[];
  return {b,from,kind,state:state+(v.first?'':'（追加の日時）'),need:mine,drag:office&&!v.survey&&v.first&&DRAGGABLE.has(s),who:staffColor(soloStaff()?STAFF[0].name:v.staff),range:v.at.slice(11,16).replace(/^0/,'')+'〜'+hm(from+v.len),
   car:v.car&&v.car!=='none'?v.car.replace(/（.*$/,''):'',place:[areaOf(b.address),(b.address||'').split(',')[0].trim()].filter(Boolean).join('・')};
 }
 // Pressed (or Enter on the name): the summary beside it. A drag or a pulled edge is not a press.
 function opens(node,v,x){
  node.addEventListener('click',e=>{if(pulled){pulled=false;return;}e.preventDefault();if(picked)return pick(node,v,x);openVisit(node,{b:x.b,x,v,need:x.need,office,paint});});
  if(x.drag)node.addEventListener('dragstart',e=>startDrag(e,x.b,lengthOf(x.b),!!x.b.at));
 }
 // まとめて変更 (Jobber's 「Reschedule & reassign」): while choosing, a press takes a booking in or out; the line under the calendar
 // has what to change. Only a booking that can be dragged can be chosen.
 function pick(node,v,x){
  if(!x.drag)return toast('この予約は、まとめて変更できません');
  picked.has(x.b.no)?picked.delete(x.b.no):picked.add(x.b.no);node.classList.toggle('is-picked',picked.has(x.b.no));paintLegend();
 }
 const choose=on=>{picked=on?new Set():null;paint();};
 const many=what=>bookings.scheduleMany?.([...picked],what,date=>closedOn(new Date(date+'T12:00')),()=>{picked=null;paint();});
 const nameOf=b=>button(el('span',{class:'rough-clip',text:b.name}),()=>{},{class:'rough-wk-name','aria-label':b.name+' 様の予約の要約を開く'});
 // A visit: the time, the customer, the address, who goes and the vehicle, the state (in red, what must be done), always in this
 // order, at its time and as long as it. A short visit shows fewer, from the address; the summary has them all.
 // 重ねて表示: each later one laid over the one before, a step to the right.
 const spot=p=>look.lap&&p.group.n>1?`left:calc(3px + ${p.lane}*min(22px,(100% - 70px)/${p.group.n}));right:3px;z-index:${2+p.lane}`:`left:calc(3px + ${p.lane}*(100% - 4px)/${p.group.n});width:calc((100% - 4px)/${p.group.n} - 2px)`;
 function card(p,need,across=false){
  const v=p.v;if(v.item)return thing(p,across);
  const x=facts(v,need),b=x.b,clip=text=>el('span',{class:'rough-clip',text}),line=(cls,...c)=>el('div',{class:'rough-wk-line '+cls},...c);
  const height=across?ROW_H-4:Math.min(v.len,last-p.from)*row-2,solo=soloStaff(),slots=Math.floor((height-8-36)/17);
  const state=x.need.length?line('is-need',el('i',{'aria-hidden':'true',text:'!'}),clip(x.need[0].kind)):line('is-state',el('i',{'aria-hidden':'true',text:x.kind.includes('is-finished')?'✓':''}),clip(x.state.replace(/^お客様の/,'')));
  const bare=!v.staff&&x.need[0]?.kind===BELL.assign;
  const who=solo||bare||across?null:line('is-who'+(v.staff?'':' is-none'),v.staff?faces(v.staff,16,2):null,clip(v.staff||'割り当てなし')),car=x.car?line('is-sub',icon('truck'),clip(x.car)):null;
  // With something to do, the state gives its place up first.
  const more=x.need.length?line('is-state',el('i',{'aria-hidden':'true'}),clip(x.state.replace(/^お客様の/,''))):null;
  const site=b.site?line('is-sub',icon('phone'),clip(b.site.name)):null,place=line('is-sub',clip(x.place)),rest=[place,who,car,more,state,site].filter(Boolean);
  for(const n of [site,more,car,place,who])if(n&&rest.length>slots)rest.splice(rest.indexOf(n),1);
  const node=el('div',{class:'rough-wk-card '+x.kind+(x.drag?' is-drag':'')+(picked?.has(b.no)?' is-picked':'')+(x.drag?'':' is-fixed'),draggable:x.drag&&!picked?'true':'false',
   style:(across?lie(p):`top:${(p.from-first)*row+1}px;height:${height}px;`+spot(p))+(x.who?';--who:'+x.who:'')},line('is-time',el('span',{text:x.range})),line('is-name',nameOf(b)),...rest.slice(0,Math.max(0,slots)));
  opens(node,v,x);if(x.drag&&!picked&&!across)node.append(edge(node,v,p.from));
  return node;
 }
 const lie=p=>`left:${(p.from-first)*HOUR_W+1}px;width:${Math.min(p.v.len,last-p.from)*HOUR_W-3}px;top:${p.lane*ROW_H+2}px;height:${ROW_H-4}px`;
 function thing(p,across){
  const v=p.v,height=across?ROW_H-4:Math.min(v.len,last-p.from)*row-2,n=itemCard(v,{text:v.at.slice(11,16).replace(/^0/,'')+(v.item.type==='event'?'〜'+hm(p.from+v.len):''),tall:height>=44||across});
  n.style.cssText=across?lie(p):`top:${(p.from-first)*row+1}px;height:${height}px;`+spot(p);itemOpens(n,v);return n;
 }
 // The lower edge, pulled up or down by half hours; let go, 予約一覧 checks and saves the new length.
 function edge(node,v,from){
  const at=el('span',{class:'rough-wk-edge',title:'引っぱると、所要時間が変わります'});
  at.addEventListener('pointerdown',e=>{
   if(e.button)return;e.preventDefault();e.stopPropagation();node.draggable=false;pulled=true;at.setPointerCapture(e.pointerId);
   const y=e.clientY,scale=node.getBoundingClientRect().height/node.offsetHeight||1,time=node.querySelector('.is-time>span'),was=time.textContent;let len=v.len;
   const go=m=>{len=Math.max(.5,Math.min(last-from,Math.round((v.len+(m.clientY-y)/scale/row)*2)/2));node.style.height=len*row-2+'px';time.textContent=hm(from)+'〜'+hm(from+len);node.classList.add('is-pulled');};
   const end=()=>{at.removeEventListener('pointermove',go);node.classList.remove('is-pulled');node.draggable=true;setTimeout(()=>{pulled=false;},0);
    if(len===v.len){time.textContent=was;node.style.height=v.len*row-2+'px';return;}bookings.scheduleLength?.(v.b.no,len,paint);};
   at.addEventListener('pointermove',go);at.addEventListener('lostpointercapture',end,{once:true});});
  return at;
 }
 // While a booking is held in the week, the cards step back and the dates its customer wished for show in their places.
 function showWishes(){
  if(!dragging||view==='month'||!grid.isConnected)return;
  grid.classList.add('is-holding');const held=sampleBookings().find(b=>b.no===dragging.no);
  if(held&&statusOf(held)==='pick')for(const w of held.slots||[])for(const body of grid.querySelectorAll('.rough-wk-body[data-date="'+w.at.slice(0,10)+'"]'))body.append(el('div',{class:'rough-wk-wish',style:`top:${(hourOf(w)-first)*row}px;height:${dragging.len*row-2}px`,text:'希望 '+w.at.slice(11,16).replace(/^0/,'')}));
 }
 // By day: a column for 割り当てなし, then each team and person with a visit, then the others at work who go out to bookings (現場, as
 // 出勤○人), as Jobber's vertical day view. The hours a person does not work are grey.
 function paintDay(all,need){
  const date=ymd(day),closed=closedOn(day);title.textContent=dayLabel(day);
  const here=all.filter(v=>v.at.slice(0,10)===date),mine=here.filter(v=>v.item?.type!=='event'),both=here.filter(v=>v.item?.type==='event'),busy=n=>mine.some(v=>v.staff===n),asked=n=>!onlyWho.size||onlyWho.has(n)||[...onlyWho].some(w=>(teamOf(n)||[]).includes(w));
  const site=groupPeople(siteGroup().id,date).map(s=>s.name),out=new Set(site),people=[...new Set([...STAFF.map(s=>s.name),...site])].filter(n=>office||n===me).filter(n=>busy(n)||out.has(n)&&workShift(n,date));
  const solo=soloStaff(),whos=solo?[STAFF[0].name]:[...(office&&(!onlyWho.size||onlyWho.has(''))?['']:[]),...Object.keys(TEAMS).filter(busy),...people.filter(busy),...people.filter(n=>!busy(n)&&asked(n))];
  if(!whos.length)return grid.replaceChildren(el('p',{class:'rough-cal-none rough-cal-dayempty',text:'この日の予定はありません'}));
  // A 社内の予定 is everyone's, so it stands in every column.
  const on=whos.map(who=>[...(solo?mine:mine.filter(v=>(v.staff||'')===who)),...both]),of=on.map(list=>laneOut(list.filter(v=>!anytime(v)))),tops=on.map(list=>list.filter(anytime));
  if(look.day)return acrossDay(whos,date,closed,of,tops,need);topRows(tops);
  columns(of,whos.map((who,i)=>personDay(who,date,closed,of[i],need,tops[i])),date+whos.length,-1);
 }
 // 日, the hours across (Jobber's horizontal day): a row per person, so many people are seen at once.
 function acrossDay(whos,date,closed,of,tops,need){
  const any=tops.some(x=>x.length),key='across'+date+whos.length,kept=shownWeek===key?[scroller.scrollLeft,scroller.scrollTop]:null,wide=(last-first)*HOUR_W;
  grid.classList.add('is-across');grid.style.gridTemplateColumns=ROW_WHO+'px '+(any?'150px ':'')+wide+'px';
  grid.replaceChildren(el('div',{class:'rough-ac-corner'}),...(any?[el('div',{class:'rough-ac-top',text:'終日'})]:[]),el('div',{class:'rough-ac-top is-hours','aria-hidden':'true'},...rows().map(h=>el('span',{class:bookHours.includes(h)?'':'is-off',style:'width:'+HOUR_W+'px',text:h+':00'}))),
   ...whos.flatMap((who,i)=>{const team=teamOf(who),sh=who&&!team?workShift(who,date):null,n=Math.max(1,...of[i].map(p=>p.group.n));
    const body=el('div',{class:'rough-wk-body is-across',style:`height:${n*ROW_H}px;grid-template-columns:repeat(${last-first},${HOUR_W}px)`,'data-date':date},...cells(date,closed,offOf(who,date)),...of[i].map(p=>card(p,need,true)));
    if(office){const to=soloStaff()?undefined:who;dropOn(body,date,to,true);pressOn(body,date,closed,to,true);}
    return [el('div',{class:'rough-ac-who'},team?null:faces(who,24),el('div',{},el('strong',{class:'rough-clip',text:who||'割り当てなし'}),el('span',{class:'rough-clip',text:!who?'担当がまだ':team?team.join('・'):sh?shiftWords(sh):awayWord(who,date)}))),...(any?[el('div',{class:'rough-ac-any'},topLines(tops[i],need,date,who))]:[]),body];}));
  if(!scroller.isConnected)return;
  if(kept)[scroller.scrollLeft,scroller.scrollTop]=kept;else{shownWeek=key;scroller.scrollLeft=(Math.min(bookHours[0]??first,...of.flat().map(p=>Math.floor(p.from)))-first)*HOUR_W;scroller.scrollTop=0;}
 }
 // The hours a person does not work (a team and 割り当てなし have none of their own).
 // A night shift goes on into the next morning (kept past 24:00, rough-staff.js): its small hours are worked on the day after.
 const dayBefore=date=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()-1);return dayOf(d);};
 const offOf=(who,date)=>{if(!who||teamOf(who))return null;const sh=workShift(who,date),pr=workShift(who,dayBefore(date));
  return h=>{const t=pad(h)+':00';return !(sh&&t>=sh.from.padStart(5,'0')&&t<sh.to.padStart(5,'0'))&&!(isOvernight(pr)&&plus24(t)<pr.to);};};
 const shiftWords=sh=>wall(sh.from).replace(/^0/,'')+'〜'+(isOvernight(sh)?'翌':'')+wall(sh.to).replace(/^0/,'');
 function personDay(who,date,closed,placed,need,top){
  const team=teamOf(who),sh=who&&!team?workShift(who,date):null;
  const body=el('div',{class:'rough-wk-body',style:'grid-auto-rows:'+row+'px','data-date':date},...cells(date,closed,offOf(who,date)),...placed.map(p=>card(p,need)));
  if(office){const to=soloStaff()?undefined:who;dropOn(body,date,to);pressOn(body,date,closed,to);}
  const count=[...placed.map(p=>p.v),...top].filter(v=>v.b).length;
  return el('div',{class:'rough-wk-day'+(closed?' is-closed':'')},
   el('div',{class:'rough-wk-head is-who'},el('div',{class:'rough-wk-date'},team?null:faces(who,22),el('strong',{class:'rough-clip',text:who||'割り当てなし'}),el('b',{text:count?count+'件':''})),
    el('div',{class:'rough-wk-meta'},clipText(!who?'担当がまだの予約':team?team.join('・'):sh?'出勤 '+shiftWords(sh):awayWord(who,date))),topLines(top,need,date,who)),body);
 }
 // By month (Jobber's and Housecall Pro's Month view): Monday-first weeks of the month of `day`. A day shows the count of
 // bookings (下見 not counted, as in the week) and every visit in time order; its date opens that day by person. A booking dragged to another day keeps its time (Jobber moves the date only in the month view).
 function paintMonth(all,need){
  const first=new Date(day.getFullYear(),day.getMonth(),1,12),from=monday(first),today=ymd(new Date(NOW));
  title.textContent=first.getFullYear()+'年'+(first.getMonth()+1)+'月';
  const weeks=Math.ceil(((+first-+from)/864e5+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7);
  const heads=(hideEnds?[...WEEK.slice(1,6)]:[...WEEK.slice(1),WEEK[0]]).map(w=>el('div',{class:'rough-cal-mweek',text:w}));
  grid.style.setProperty('--cal-mrow',Math.max(MONTH_ROW,Math.floor((scroller.clientHeight-32)/weeks))+'px');
  const cells=[...Array(weeks*7).keys()].filter(i=>!hideEnds||i%7<5).map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);
   const date=ymd(d),closed=closedOn(d),mine=all.filter(v=>v.at.slice(0,10)===date).sort((a,b)=>a.at.localeCompare(b.at));
   const count=mine.filter(v=>v.b&&!v.survey).length,dayFull=bookHours.every(h=>full.has(date+'|'+h)),open=()=>{day=new Date(d);setView('day',true);};
   const c=el('div',{class:'rough-cal-mday'+(d.getMonth()!==first.getMonth()?' is-other':'')+(date===today?' is-today':'')+(closed?' is-closed':'')},
    el('div',{class:'rough-cal-mhead'},
     button(el('strong',{text:String(d.getDate())}),open,{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
     closed?el('span',{class:'rough-cal-closed',text:closed}):count?el('span',{class:'rough-cal-meta',text:'予約'+count+'件'}):null,
     !closed&&dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    mine.length?el('ul',{class:'rough-cal-mlist'},mine.map(v=>monthItem(v,need))):null);
   if(office){dropOnDay(c,date);c.addEventListener('click',e=>{if(e.target.closest('.rough-cal-mitem,button,.rough-wk-chip'))return;make(date,undefined,c,closed);});}return c;});
  grid.style.gridTemplateColumns='';grid.replaceChildren(...heads,...cells);
 }
 // One visit in a month's day: its time and customer on the colour of who goes, the red 「!」 at the end; pressed, the summary.
 function monthItem(v,need){
  if(v.item){const n=itemLine(v),li=el('li',{},n);itemOpens(n,v);return li;}
  const x=facts(v,need),time=anytime(v)?'未定':v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）');
  const li=el('li',{class:'rough-cal-mitem '+x.kind+(x.drag?' is-drag':' is-fixed')+(picked?.has(x.b.no)?' is-picked':''),draggable:x.drag&&!picked?'true':'false',...(x.who?{style:'--who:'+x.who}:{})},
   x.need.length?el('span',{class:'rough-cal-mneed',role:'note','aria-label':x.need[0].kind,title:x.need[0].kind,text:'!'}):null,el('span',{class:'rough-cal-mtime',text:time}),nameOf(x.b));
  opens(li,v,x);return li;
 }
 // A day of the month as a drop place: the time stays the booking's own; a booking with no date yet takes the customer's
 // wished time on that day, else the time of their first wish (the dialog that opens lets the office change it).
 function dropOnDay(c,date){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();c.classList.add('is-over');});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))c.classList.remove('is-over');});
  c.addEventListener('drop',e=>{e.preventDefault();c.classList.remove('is-over');const d=dragging;dragging=null;if(!d)return;
   if(d.v)return moveItem(d.v,date+'T'+d.v.at.slice(11,16),undefined,{paint});
   const b=sampleBookings().find(x=>x.no===d.no);if(!b)return;
   const wish=(b.slots||[]).find(x=>x.at.slice(0,10)===date)||(b.slots||[])[0];
   const at=date+'T'+(b.at?b.at.slice(11,16):wish?wish.at.slice(11,16):'09:00');
   if(b.at&&b.at.slice(0,10)===date)return;
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(shut+'の日には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,undefined,paint);});
 }
 const weekend=off=>{hideEnds=off;keepWeekend(off);paint();};
 // The keys of the cards' looks.
 function paintLegend(){
  legend.classList.toggle('is-picking',!!picked);
  if(picked)return legend.replaceChildren(el('strong',{text:'選んだ予約 '+picked.size+'件'}),el('span',{text:picked.size?'':'変える予約を、カレンダーで押してください'}),
   el('span',{class:'rough-cal-pickacts'},...(soloStaff()?[]:[button('担当を変更',()=>many('staff'),{class:'rough-side',...(picked.size?{}:{disabled:true})})]),button('日付を変更',()=>many('date'),{class:'rough-side',...(picked.size?{}:{disabled:true})}),button('やめる',()=>choose(false),{class:'rough-side'})));
  legend.replaceChildren(...[['is-done','予約確定（担当の色）'],['is-waiting','返事待ち・支払い待ち'],['is-finished','作業終了'],['is-survey','下見'],['is-full','満了']].map(([c,t])=>el('span',{class:'rough-cal-key '+c},el('i',{'aria-hidden':'true'}),t)),...(hideEnds&&view!=='day'?[button('土日を隠しています（出す）',()=>weekend(false),{class:'rough-cal-ends'})]:[]));
 }
 // 日時を決める予約: the bookings with no date yet, oldest request first; each is dragged onto a time. Each shows the customer
 // (the link to the booking), the service and each wished date and time on its own line; the 受付番号 is in the note on hover.
 // A long list scrolls on its own. A booking with a date, dragged here, gives its date up (日時を取り消す).
 function paintSide(){
  if(!office){side.hidden=sideHead.hidden=true;return;}
  const list=sampleBookings().filter(b=>statusOf(b)==='pick'&&b.status!=='cancelled'&&!isArchived(b)).sort((SORTS.find(x=>x[0]===look.sort)||SORTS[0])[2]);
  sideCount.textContent=String(list.length);const need=needsAction();
  side.replaceChildren(
   list.length?el('ul',{class:'rough-cal-wait'},list.map(b=>{const wishes=(b.slots||[]).map(x=>wishText(x.at));
    const li=el('li',{class:'rough-cal-waititem',draggable:'true'},
     el('div',{class:'rough-cal-line is-name'},nameOf(b)),
     el('div',{class:'rough-cal-line is-sub'},el('span',{class:'rough-clip',text:b.service})),
     ...(wishes.length?[]:[el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead'}),el('span',{text:'希望の日時なし'}))]),
     ...wishes.map((w,i)=>el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead',text:i?'':'希望'}),el('span',{class:'rough-clip',text:w}))));
    li.addEventListener('click',e=>{e.preventDefault();openVisit(li,{b,x:{kind:'is-waiting',state:'日時を決める'},need:need.filter(n=>n.b===b),office,paint});});
    li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));return li;})):el('p',{class:'rough-cal-none',text:'日時を決める予約はありません。'}));
 }
 function startDrag(e,b,len,dated=false){dragging={no:b.no,len,dated};side.classList.toggle('is-target',dated);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.no);setTimeout(showWishes,0);}
 // The place under the pointer, to the nearest half hour; the booking's length is shown as the shadow.
 const slotAt=(c,e,across=false,fit=Math.round)=>{const span=last-first,r=c.getBoundingClientRect();return Math.max(0,Math.min(span*60-STEP,fit((across?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height)*span*60/STEP)*STEP));};
 function showGhost(c,m,across){const span=last-first,len=Math.min(dragging.len,span-m/60),at=first+m/60;ghost.hidden=false;
  Object.assign(ghost.style,across?{top:'2px',height:ROW_H-4+'px',left:m/60*HOUR_W+'px',right:'auto',width:len*HOUR_W-4+'px'}:{top:(m/60*row)+'px',height:(len*row-4)+'px',left:'',right:'',width:''});ghost.textContent=hm(at)+'〜'+hm(at+dragging.len);if(ghost.parentNode!==c)c.append(ghost);}
 function dropOn(c,date,who,across=false){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();showGhost(c,slotAt(c,e,across),across);});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))ghost.hidden=true;});
  c.addEventListener('drop',e=>{e.preventDefault();ghost.hidden=true;const d=dragging,m=slotAt(c,e,across);endDrag();if(!d)return;
   const at=date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60);
   if(d.v)return moveItem(d.v,at,who,{paint});
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(shut+'の日には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,who,paint);});
 }
 // An empty time pressed: 新しく作る with that day, time and person. The time under the pointer shows first.
 const hint=el('div',{class:'rough-wk-hint','aria-hidden':'true',hidden:true});
 function make(at,who,anchor,closed){
  if(picked)return;if(closed)return toast(closed+'の日には作れません');
  const timed=at.length>10;if(timed?+new Date(at)<NOW:at<ymd(new Date(NOW)))return toast('過ぎた時間には作れません');
  newWindow({at,who:who||'',kinds:true,me,role,anchor,paint});
 }
 function pressOn(c,date,closed,who,across=false){
  const free=e=>!dragging&&!picked&&!closed&&e.target.classList.contains('rough-cal-cell'),timeOf=e=>{const m=slotAt(c,e,across,Math.floor);return [m,date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60)];};
  c.addEventListener('pointermove',e=>{if(hint.classList.contains('is-opened'))return;if(e.pointerType!=='mouse'||!free(e)||+new Date(timeOf(e)[1])<NOW)return hint.hidden=true;lay(timeOf(e)[0]);});
  c.addEventListener('pointerleave',()=>{if(!hint.classList.contains('is-opened'))hint.hidden=true;});
  const lay=m=>{Object.assign(hint.style,across?{top:'2px',height:ROW_H-4+'px',left:m/60*HOUR_W+'px',right:'auto',width:HOUR_W/2-2+'px'}:{top:m/60*row+1+'px',height:row/2-2+'px',left:'',right:'',width:''});hint.textContent='＋ '+hm(first+m/60);hint.hidden=false;if(hint.parentNode!==c)c.append(hint);};
  c.addEventListener('click',e=>{if(pulled||!e.target.classList.contains('rough-cal-cell'))return;const [m,at]=timeOf(e);if(!closed&&!picked&&+new Date(at)>=NOW)lay(m);make(at,who,hint.hidden?c:hint,closed);});
 }
 const endDrag=()=>{dragging=null;ghost.hidden=true;side.classList.remove('is-target','is-over');grid.classList.remove('is-holding');grid.querySelectorAll('.rough-wk-wish').forEach(x=>x.remove());};addEventListener('dragend',endDrag);
 const inWeek=t=>+start<=+t&&+t<+start+7*864e5,inMonth=t=>new Date(t).getFullYear()===day.getFullYear()&&new Date(t).getMonth()===day.getMonth();
 const move=n=>{if(n===0){start=monday(NOW);day=new Date(NOW);day.setHours(12,0,0,0);}else if(view==='day'){day=new Date(day);day.setDate(day.getDate()+n);}else if(view==='month'){day=new Date(day.getFullYear(),day.getMonth()+n,1,12);}else{start=new Date(start);start.setDate(start.getDate()+n*7);}paint();};
 // The day the new view opens on: today when the old view shows it, else the old view's first day (or the day itself).
 const setView=(v,keep=false)=>{if(!keep){const t=new Date(NOW);day=view==='week'?(inWeek(t)?t:new Date(start)):view==='month'&&inMonth(t)?t:new Date(day);day.setHours(12,0,0,0);}view=v;start=monday(day);views.mark(view);paint();};
 const views=partSwitch([['month','月'],['week','週'],['day','日']],view,v=>setView(v),'表示'),[back,now,next]=stepButtons(n=>move(n));
 // 担当 and 状態, as Jobber's Team and Status above its schedule. 担当スタッフ sees only their own visits, so only 状態.
 const whoChip=office&&!soloStaff()?filterChip('担当',()=>[{v:'',label:'割り当てなし'},...Object.keys(TEAMS).map(t=>({v:t,label:t,face:faces(t,20,3)})),...STAFF.filter(s=>onSite(s)||sampleBookings().some(b=>whoOn(b).includes(s.name))).map(s=>({v:s.name,label:s.name,face:faces(s.name,20)}))],w=>{onlyWho=w;paint();},{find:true}):null;
 const stateChip=filterChip('状態',()=>[...(office?[{v:'need',label:'対応が必要'}]:[]),{v:'offered',label:'返事待ち'},{v:'unpaid',label:'支払い待ち'},{v:'fixed',label:'予約確定'},{v:'done',label:'作業終了'},{v:'survey',label:'下見'}],w=>{onlyState=w;paint();});
 const moreBtn=button(icon('ellipsis-h'),()=>bookings.openMenu('予約スケジュールの操作',[{text:'まとめて変更',check:!!picked,fn:()=>choose(!picked)},{text:'土日を隠す',check:hideEnds,fn:()=>weekend(!hideEnds)},{text:'「日」の表で、時間を横に並べる',check:!!look.day,fn:()=>setLook({day:look.day?'':'across'})},{text:'同じ時間の予約を重ねて表示',check:!!look.lap,fn:()=>setLook({lap:look.lap?'':'lap'})},...KINDS.filter(([k])=>k!=='reminder'||role==='company_admin').map(([k,t])=>({text:t+'を表示',check:!hide.has(k),fn:()=>{hide.has(k)?hide.delete(k):hide.add(k);keepHidden(hide);paint();}}))],moreBtn),{class:'rough-chip-filter rough-cal-more2','aria-label':'ほかの操作','aria-haspopup':'menu','aria-expanded':'false',title:'ほかの操作'});
 side.addEventListener('dragover',e=>{if(!dragging?.dated)return;e.preventDefault();side.classList.add('is-over');});
 side.addEventListener('dragleave',e=>{if(!side.contains(e.relatedTarget))side.classList.remove('is-over');});
 side.addEventListener('drop',e=>{const d=dragging;if(!d?.dated)return;e.preventDefault();endDrag();bookings.scheduleUnset?.(d.no,paint);});
 node.append(el('div',{class:'rough-cal-bar'},sideHead,back,titleBtn,next,now,views,el('span',{class:'rough-cal-filters'},whoChip,stateChip,office?moreBtn:null)),
  el('div',{class:'rough-cal-body'},side,scroller),
  legend);
 paint();
 // The size the table was laid out for; when the page or the left menu changes it, the rows and lanes are laid out again.
 function sizeKey(){const s=screen();return [s.h,node.clientWidth,scroller.clientWidth,legend.offsetHeight].join('|');}
 let waiting=0;const relayout=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(()=>{if(node.isConnected&&sizeKey()!==painted)paint();});};
 const watch=new ResizeObserver(relayout);
 const EVENTS=['vendor-settings','rough-shifts','rough-tasks','rough-events'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));addEventListener('resize',relayout);
 return {title:'予約スケジュール',titleIcon:'calendar-alt',node,...(office?{add:()=>newWindow({kinds:true,me,role,paint}),addLabel:'新しく作る'}:{}),refresh:()=>paint(),mount(){watch.observe(node);paint();},
  dispose(){whoChip?.shut();stateChip.shut();watch.disconnect();cancelAnimationFrame(waiting);EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('resize',relayout);removeEventListener('dragend',endDrag);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

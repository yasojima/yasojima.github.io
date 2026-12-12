import {el,button,icon,select} from './elements.js';
import {toast,clipText,confirmPopup,closedOn,withTip} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import {sampleBookings,bookingHref,needsAction,statusOf,teamOf,NOW,lengthOf,scheduleDrop,isArchived,reqMark,reqTipLine} from './rough-bookings-view.js';
import {STAFF,TEAMS,shiftOf,soloStaff,staffAvatar,staffColor} from './rough-staff.js';
import {routeHash} from '../core/router.js';

// Rough of 予約スケジュール: the same bookings as 予約一覧, by month, by week (days side by side, time down) or by day (one row
// per person or team, with 割り当てなし first, time across: the dispatch board of ServiceM8, ServiceTitan, Tradify, Fergus
// and Housecall Pro, and Jobber's horizontal day view). The office drags a booking to change its
// date and time (and, by day, who goes; by month, the date only, keeping the time, as Jobber's month view does); a booking
// with no date yet waits in the side list (opened and folded from the button above it, remembered on this device) and is
// dragged onto a time. Every drop opens 予約一覧's own dialog (日時を決める・他の日時を提案・日時を変更・割り当て), filled
// in, so the same checks and mails apply. Each booking carries the colour of who goes on its left edge only (Jobber's
// calendar colours), so the state colours stay as they are.
// 満了 stops new bookings from the booking form for a day, a morning/afternoon or an hour of the business hours; the bookings
// already made stay. A day off (定休日・臨時休業 in 設定 › 会社情報) wins over 満了 and cannot be made 満了.
// The rows run from an hour before 営業時間 opens to an hour after it closes (more only when a visit shown lies outside);
// the hours outside are muted, as in Jobber. The table scrolls inside its own box, so the days' heads stay on top, and its
// rows are as tall as fits 営業時間 in that box (Jobber zooms the schedule to the business hours).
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
// 日時を決める予約 folded or open, kept on this device like the left menu.
const SIDE_STORE='sukimakun-cal-side-folded';
const sideFolded=()=>{try{return localStorage.getItem(SIDE_STORE)==='1';}catch{return false;}};
const keepSide=folded=>{try{folded?localStorage.setItem(SIDE_STORE,'1'):localStorage.removeItem(SIDE_STORE);}catch{/* kept until reload */}};
// In the month view the weeks share the box's height (at least MONTH_ROW each); a day shows the visits that fit, in time
// order, and 「ほか ○件」 for the rest (Jobber's and Google Calendar's month views).
const MONTH_HEAD=30,MONTH_ROW=76,ITEM=18,ITEM_GAP=2,MORE=18;
// The round icon in the day's heads: the person's face (their colour, unless it is a photo), so the head and the edges match.
const face=who=>staffAvatar(who,22);
// The days' heads have one height, so the date, the counts and 満了 sit at the same place on every day (a day off too).
const HEAD_DAY=50,TIMES=52;
// 見比べる案 (review only, kept for this tab): the same functions in four looks, each after a big player's screen.
//  a: the look so far (the state's colour, the person's colour on the left edge).
//  b: Housecall Pro and Jobber (the box filled with the person's colour; the name first, then the area and the time).
//  c: Google Calendar (a white page with few lines, the weekday over a large date, pale boxes; by day a column per person).
//  d: ServiceM8's dispatch board (a thick band of the person's colour, the state as a label on the first line, short heads).
const PLAN_STORE='sukimakun-cal-plan';
const PLANS=[['a','案A：今の形'],['b','案B：Housecall Pro・Jobber 風（担当の色で塗る）'],['c','案C：Google カレンダー風（白い面・日は担当ごとの列）'],['d','案D：ServiceM8 の配車ボード風（太い担当の帯と状態の札）']];
// The days' heads by 案: [office, field staff] heights (field staff have no 満了 line).
const HEADS={a:[76,48],b:[76,48],c:[88,64],d:[58,32]};
const STATE_SHORT={offered:'返事',unpaid:'未払',fixed:'確定',done:'終了'};
// By day: the names' column, the height of one line of visits in a person's row (time, name and area), the hours' row, and
// the narrowest hour before the board scrolls sideways (the business hours fit the width, as on the dispatch boards).
const NAME_W=150,LANE_H=58,HOURS_H=30,HOUR_MIN=56;
// Visits that overlap stand side by side, each at least MIN_LANE wide (the time and a short name stay readable). When a week's
// day is too narrow for all of them, the rest become 「+○」 in a strip on the right, which opens that day by person.
const MIN_LANE=72,GUTTER=26,ROW_MIN=40,ROW_MAX=46,BOX_MIN=360;
// 営業時間 of 設定 › 会社情報, read through the module as 集計 does (whole hours; a half hour counts as the hour it starts).
const hoursOf=()=>{const h=settings.businessHours?.()||{start:'09:00',end:'18:00'},at=t=>+String(t).slice(0,2)+(+String(t).slice(3,5)||0)/60;
 const open=Math.floor(at(h.start)),close=Math.ceil(at(h.end));return close>open&&open>=0?{open,close}:{open:9,close:18};};
const hourOf=v=>+v.at.slice(11,13)+(+v.at.slice(14,16))/60;
const dayLabel=d=>(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';
const wishText=at=>{const d=new Date(at.slice(0,10)+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+at.slice(11,16).replace(/^0/,'');};

export function roughCalendarView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-cal'});
 const from0=query.get('date')?new Date(query.get('date')+'T12:00'):new Date(NOW);
 let plan=(()=>{try{const p=sessionStorage.getItem(PLAN_STORE);return PLANS.some(([v])=>v===p)?p:'a';}catch{return 'a';}})(),start=monday(from0),day=new Date(from0),view=['day','month'].includes(query.get('view'))?query.get('view'):'week',dragging=null,folded=sideFolded();
 // The rows shown (first:00 to last:00), their height, and the hours the booking form offers (営業時間).
 let first=8,last=19,row=42,boxH=503,bookHours=[9,10,11,12,13,14,15,16,17],painted='';
 day.setHours(12,0,0,0);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('span',{class:'rough-cal-title'}),side=el('aside',{class:'rough-cal-side',id:'rough-cal-side','aria-label':'日時を決める予約'});
 const scroller=el('div',{class:'rough-cal-scroll'},grid);
 const sideCount=el('span',{class:'rough-cal-count'}),sideArrow=el('span',{class:'rough-cal-arrow','aria-hidden':'true'});
 const sideBtn=button([el('span',{class:'rough-cal-sidename',text:'日時を決める予約'}),sideCount,sideArrow],()=>{folded=!folded;keepSide(folded);paint();sideBtn.blur();},{class:'rough-cal-sidebtn','aria-controls':'rough-cal-side'});
 const legend=el('div',{class:'rough-cal-legend'});
 const ghost=el('div',{class:'rough-cal-ghost',hidden:true});
 // The shown range is also the button that opens the year (Jobber: the month and year at the top open a date picker).
 const titleBtn=button([title,icon('chevron-down')],()=>pickDate(),{class:'rough-cal-titlebtn','aria-haspopup':'dialog','aria-label':'日付を選ぶ'});
 const rows=()=>[...Array(last-first).keys()].map(i=>first+i);
 // By day the time runs across (a row per person), except in 案C (a column per person, as Google Calendar and Jobber's
 // first day view).
 const across=()=>view==='day'&&plan!=='c';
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
  return out;
 }
 // 営業時間 with an hour either side; a visit shown outside that adds rows for this week (or day) only, so none is hidden.
 function rowsFor(list){
  const {open,close}=hoursOf();bookHours=[...Array(close-open).keys()].map(i=>open+i);
  first=Math.max(0,open-1);last=Math.min(24,close+1);
  for(const v of list){const f=hourOf(v);first=Math.min(first,Math.floor(f));last=Math.min(24,Math.max(last,Math.ceil(f+v.len)));}
 }
 // The page's own height (the 画面サイズ preview box when it is on), so the table ends at the bottom of the first screen.
 function screen(){
  const root=document.documentElement,app=document.getElementById('app');
  if(root.classList.contains('vp-sim')&&app){const cs=getComputedStyle(root);return {h:parseFloat(cs.getPropertyValue('--vp-height'))||innerHeight,scale:parseFloat(cs.getPropertyValue('--vp-scale'))||1,top:app.getBoundingClientRect().top,scrolled:app.scrollTop,full:()=>app.scrollHeight};}
  return {h:innerHeight,scale:1,top:0,scrolled:scrollY,full:()=>root.scrollHeight};
 }
 // The box's height: from where it starts (measured, as the legend may take two lines) to 8px above the bottom.
 function fitBox(){
  if(!node.isConnected)return 503;
  const s=screen(),top=(scroller.getBoundingClientRect().top-s.top)/s.scale+s.scrolled;
  let h=Math.max(BOX_MIN,Math.floor(s.h-top-8));scroller.style.height=side.style.height=h+'px';
  const over=s.full()-s.h;if(over>0&&h>BOX_MIN){h=Math.max(BOX_MIN,h-over);scroller.style.height=side.style.height=h+'px';}
  return h;
 }
 async function setFull(date,hours,on){
  const reason=closedOn(new Date(date+'T12:00'));if(reason)return;
  const d=new Date(date+'T12:00');
  const span=hours.length===bookHours.length?'1日':hours.length===1?hours[0]+':00〜'+(hours[0]+1)+':00':hours[0]+':00〜'+(hours[hours.length-1]+1)+':00';
  const opens=on?[]:hours.filter(h=>full.has(date+'|'+h));
  if(!await confirmPopup(on?'満了にしますか？':'満了を解除しますか？',[dayLabel(d)+' '+span,on?'予約フォームで、この時間を選べなくなります。決まっている予約は変わりません。':'次の時間が、予約フォームで選べるようになります：'+opens.map(h=>h+':00').join('・')],{go:true,tip:'満了は、新しい予約を止めるだけです。\n休みの日（定休日・臨時休業）は、設定の会社情報で決めます。'}))return;
  for(const h of hours)on?full.add(date+'|'+h):full.delete(date+'|'+h);
  keepFull();paint();toast(on?'満了にしました':'満了を解除しました');
 }
 // The year at a glance (Google Calendar's Year view): January to December, each month's days Monday first (as the month
 // view), the days of the months either side faint. Today is the green circle and the days now shown are shaded. A day
 // opens the view in use (month, week or day) at that day. Only to look and move, so Esc and a press outside close it
 // without asking. Days with bookings are not marked (neither Jobber's date picker nor Google's year view marks them).
 function pickDate(){
  const shown=view==='day'?[ymd(day)]:view==='week'?[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return ymd(d);}):null;
  const isShown=d=>shown?shown.includes(ymd(d)):d.getFullYear()===day.getFullYear()&&d.getMonth()===day.getMonth();
  const today=ymd(new Date(NOW));let year=(view==='week'?start:day).getFullYear();
  const yearText=el('strong',{class:'rough-cal-year'}),months=el('div',{class:'rough-cal-months'});
  const go=d=>{day=new Date(d);day.setHours(12,0,0,0);start=monday(day);dlg.close();paint();};
  const month=m=>{const first=new Date(year,m,1,12),from=monday(first);
   return el('section',{class:'rough-cal-pmonth','aria-label':(m+1)+'月'},el('h3',{text:(m+1)+'月'}),
    el('div',{class:'rough-cal-pdays'},...[...WEEK.slice(1),WEEK[0]].map(w=>el('span',{class:'rough-cal-pweek',text:w})),
     ...[...Array(42).keys()].map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);const own=d.getMonth()===m,on=own&&isShown(d);
      return button(String(d.getDate()),()=>go(d),{class:'rough-cal-pday'+(own?'':' is-other')+(ymd(d)===today?' is-today':'')+(on?' is-shown':''),'aria-label':d.getFullYear()+'年'+dayLabel(d)+(ymd(d)===today?'（今日）':''),...(on?{'aria-current':'date'}:{})});})));};
  const draw=()=>{yearText.textContent=year+'年';months.replaceChildren(...[...Array(12).keys()].map(month));};
  const dlg=el('dialog',{class:'dialog rough-dialog rough-cal-picker','aria-label':'日付を選ぶ'},
   el('header',{},button(icon('chevron-left'),()=>{year--;draw();},{class:'rough-side','aria-label':'前の年'}),yearText,button(icon('chevron-right'),()=>{year++;draw();},{class:'rough-side','aria-label':'次の年'}),
    button('×',()=>dlg.close(),{class:'close','aria-label':'閉じる'})),months);
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
  dlg.addEventListener('close',()=>{dlg.remove();titleBtn.blur();},{once:true});
  draw();document.body.append(dlg);dlg.showModal();
 }
 function paint(){
  const days=[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
  const end=days[6];title.textContent=(start.getMonth()+1)+'月'+start.getDate()+'日 〜 '+(end.getMonth()+1)+'月'+end.getDate()+'日';
  const all=visits(),need=new Set(needsAction().map(x=>x.b.no));
  paintSide();paintLegend(all);
  grid.className='rough-cal-grid is-'+(view==='day'&&!across()?'daycol':view)+(office?'':' is-staff');
  const shown=view==='day'?[ymd(day)]:view==='week'?days.map(ymd):[];
  rowsFor(all.filter(v=>shown.includes(v.at.slice(0,10))));
  node.className='bookings-content rough-tool rough-cal is-plan-'+plan;
  const h=boxH=fitBox(),head=view==='day'?HEAD_DAY:HEADS[plan][office?0:1];
  row=Math.max(ROW_MIN,Math.min(ROW_MAX,Math.floor((h-2-head)/(bookHours.length+1))));
  grid.style.setProperty('--cal-row',row+'px');grid.style.setProperty('--cal-head',head+'px');
  // On a tall screen the rows stop growing (ROW_MAX): the box then ends with the table, not with a blank space below it.
  const used=head+(last-first)*row+2;if((view==='week'||view==='day'&&!across())&&used<h)scroller.style.height=side.style.height=used+'px';
  grid.style.minWidth='';
  painted=sizeKey();
  if(view==='day')return across()?paintDay(all,need):paintDayCols(all,need);
  if(view==='month')return paintMonth(all,need);
  const today=ymd(new Date(NOW));
  const heads=days.map(d=>{const date=ymd(d),closed=closedOn(d),count=all.filter(v=>!v.survey&&v.at.slice(0,10)===date).length;
   const working=STAFF.filter(s=>s.field&&shiftOf(s.name,date)).length,dayFull=bookHours.every(h=>full.has(date+'|'+h)),am=bookHours.filter(h=>h<12),pm=bookHours.filter(h=>h>=12);
   const toggle=(label,hours)=>{const on=hours.length>0&&hours.every(h=>full.has(date+'|'+h));return button(label,()=>setFull(date,hours,!on),{class:'rough-cal-full'+(on?' is-on':''),'aria-pressed':String(on),disabled:!hours.length});};
   // 案D puts the counts beside the date on one line, so they are short there (the full words are in the note).
   const counts=(plan==='d'?[count+'件',soloStaff()?'':working+'人']:['予約'+count+'件',soloStaff()?'':'出勤'+working+'人']).concat(!office&&dayFull?['満了']:[]).filter(Boolean).join(' ');
   return el('div',{class:'rough-cal-head'+(date===today?' is-today':'')+(closed?' is-closed':'')},
    button(plan==='c'?[el('span',{text:WEEK[d.getDay()]}),el('strong',{text:String(d.getDate())})]:plan==='d'?[el('strong',{text:String(d.getDate())}),el('span',{text:'（'+WEEK[d.getDay()]+'）'})]:[el('strong',{text:(d.getMonth()+1)+'/'+d.getDate()}),el('span',{text:'（'+WEEK[d.getDay()]+'）'})],()=>{day=new Date(d);setView('day',true);},{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
    (m=>plan==='d'&&!closed?withTip(m,['予約'+count+'件',soloStaff()?'':'出勤'+working+'人'].filter(Boolean).join('　')):m)(el('div',{class:'rough-cal-meta'+(closed?' is-closed':'')},clipText(closed||counts))),
    !office?null:closed?el('div',{class:'rough-cal-fulls'},el('a',{class:'rough-cal-dayoff',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}))
     :el('div',{class:'rough-cal-fulls',role:'group','aria-label':'満了'},toggle('1日',bookHours),toggle('午前',am),toggle('午後',pm)));});
  const colW=scroller.clientWidth?(scroller.clientWidth-TIMES)/7:107;
  const cols=days.map(d=>{const date=ymd(d),closed=closedOn(d);
   const c=el('div',{class:'rough-cal-col'+(closed?' is-closed':'')},...cells(date,closed,null));
   placeIn(c,date,all.filter(v=>v.at.slice(0,10)===date),need,colW);
   if(office)dropOn(c,date,undefined);return c;});
  grid.style.gridTemplateColumns='';grid.replaceChildren(el('div',{class:'rough-cal-corner'}),...heads,times(),...cols);
 }
 const times=()=>el('div',{class:'rough-cal-times'},rows().map(h=>el('div',{class:'rough-cal-time'+(bookHours.includes(h)?'':' is-off'),text:h+':00'})));
 // The hour cells of a column: outside 営業時間 muted (as Jobber does), a day off grey; by week the office presses an hour of
 // 営業時間 to make it 満了. `off(h)` (by day) greys the hours a person does not work.
 function cells(date,closed,off){
  const d=new Date(date+'T12:00');
  return rows().map(h=>{const on=full.has(date+'|'+h),biz=bookHours.includes(h),out=off?.(h);
   return el('div',{class:'rough-cal-cell'+(on&&biz?' is-full':'')+(closed||out?' is-closed':biz?'':' is-off'),title:closed||(out?'勤務の時間の外':biz?(off?'':on?'満了（押すと解除）':'押すと、この1時間を満了にします'):'営業時間の外')},
    off||!biz||closed?null:office?button(on?'満了':'',()=>setFull(date,[h],!on),{class:'rough-cal-hour','aria-label':(d.getMonth()+1)+'/'+d.getDate()+' '+h+':00 '+(on?'満了を解除':'満了にする')}):on?el('span',{class:'rough-cal-hour',text:'満了'}):null);});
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
 // Puts a column's visits in place. A group with more visits than fit at MIN_LANE shows the lanes that fit and 「+○」 at the
 // time of the rest, in a strip on the right (pressed, the day by person opens, where every visit is shown).
 function placeIn(c,date,list,need,colW){
  const hidden=[];
  for(const p of laneOut(list)){const n=p.group.n,all=n<=Math.floor((colW-4)/MIN_LANE);
   const fit=all?n:Math.max(1,Math.floor((colW-4-GUTTER)/MIN_LANE));
   if(p.lane>=fit){hidden.push(p);continue;}
   c.append(block(p.v,p.from,p.lane,fit,all?0:GUTTER,need));}
  const chips=[];
  for(const p of hidden){const top=(p.from-first)*row,prev=chips[chips.length-1];
   if(prev&&top-prev.top<24)prev.list.push(p);else chips.push({top,list:[p]});}
  for(const x of chips){const d=new Date(date+'T12:00'),n=x.list.length;
   c.append(withTip(button('+'+n,()=>{day=d;setView('day',true);},{class:'rough-cal-plus',style:`top:${x.top+2}px`,'aria-label':'ほか'+n+'件（'+dayLabel(d)+'を担当別で見る）'}),
    'ほか '+n+'件\n'+x.list.map(p=>'・'+p.v.at.slice(11,16).replace(/^0/,'')+'　'+p.v.b.name).join('\n')+'\n\n押すと、この日を担当別で見ます。'));}
 }
 // One booking block. Every block has the same lines in the same order: the time (with 下見 and the red 「!」 at the line's
 // end), the customer (the link to the booking), the area, who goes and the car (by day, the car; the column is the person),
 // the site contact, the state. A short block shows the first lines; the rest, with the 受付番号, is in the note on hover.
 function block(v,from,lane,lanes,gutter,need){
  const b=v.b,s=statusOf(b),top=(from-first)*row;
  // A 下見 is told apart by its 「下見」 tag and dashed edge; its state reads as in 予約一覧.
  const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):STATE_CLASS[s]||'',state=v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'';
  const drag=office&&!v.survey&&v.first&&DRAGGABLE.has(s),who=staffColor(v.staff),urgent=need.has(b.no)&&office;
  const time=v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）'),staff=(v.staff||'割り当てなし')+(v.car&&v.car!=='none'?'・'+v.car:'');
  const line=(text,cls='')=>el('div',{class:'rough-cal-line '+cls},el('span',{class:'rough-clip',text}));
  const len=Math.min(v.len,last-from),height=across()?LANE_H-4:row*len-4,fits=Math.max(1,Math.floor((height-5)/16));
  const range=time.replace(/（追加）$/,'')+'〜'+hm(from+v.len)+(v.first?'':'（追加）');
  const mark=()=>urgent?el('span',{class:'rough-cal-mneed',role:'note','aria-label':'対応が必要です',text:'!'}):null,tag=()=>v.survey?el('span',{class:'rough-cal-tag',text:'下見'}):null;
  // 指名: the star before the name (the requested appointment's mark), with 仮 while the person's work then is not decided.
  const star=()=>v.survey?null:reqMark(b,{tag:true,tip:false});
  const name=(...x)=>el('div',{class:'rough-cal-line is-name'},...x.slice(0,-1),el('a',{class:'rough-clip',href:bookingHref(b.no),text:b.name,draggable:'false'}),x[x.length-1]);
  const area=areaOf(b.address)?line(areaOf(b.address),'is-sub'):null,who2=view==='day'?(v.car&&v.car!=='none'?line(v.car,'is-sub'):null):line(staff,'is-sub');
  const site=b.site?el('div',{class:'rough-cal-line is-sub','aria-label':'現場の連絡先'},icon('phone'),el('span',{class:'rough-clip',text:b.site.name+'　'+b.site.phone})):null;
  const at=(text,...x)=>el('div',{class:'rough-cal-line is-time'},el('span',{class:'rough-cal-at',text}),...x);
  // Each 案 keeps one order for every block (the same item at the same place).
  const order={
   a:()=>[at(time,tag(),mark()),name(star(),null),area,who2,site,line(state,'is-sub')],
   b:()=>[name(star(),mark()),area,at(range,tag()),line(state,'is-sub is-state'),who2,site],
   c:()=>[name(el('i',{class:'rough-cal-dot','aria-hidden':'true'}),star(),mark()),at(range,tag()),area,who2,site,line(state,'is-sub')],
   d:()=>[at(time,tag(),el('span',{class:'rough-cal-chip '+(kind||''),text:v.survey?(b.survey.done?'済':'予定'):STATE_SHORT[s]||''}),mark()),name(star(),null),area,who2,site]};
  const lines=order[plan]().filter(Boolean).slice(0,fits);
  // Only whole lines: a line that would be cut in half is left to the note.
  // By day the time runs across: the block starts at its time and is as long as the visit; overlapping visits stack in lines.
  const place=across()?`left:calc(${(from-first)/(last-first)*100}% + 2px);width:calc(${len/(last-first)*100}% - 4px);top:${2+lane*LANE_H}px;height:${height}px`
   :`top:${top}px;height:${height}px;left:calc(${lane}*(100% - ${gutter}px)/${lanes} + 2px);width:calc((100% - ${gutter}px)/${lanes} - 4px)`;
  const node=el('div',{class:'rough-cal-event '+kind+(drag?' is-drag':''),style:place+(who?';--who:'+who:''),draggable:drag?'true':'false'},...lines);
  withTip(node,[b.no,time.replace(/（追加）$/,'')+'〜'+hm(from+v.len)+(v.first?'':'（追加の日時）')+(v.survey?'　下見':''),b.name+(areaOf(b.address)?'・'+areaOf(b.address):''),'担当：'+staff,...(v.survey?[]:reqTipLine(b)),
   ...(b.site?['現場の連絡先：'+b.site.name+'　'+b.site.phone]:[]),state,...(urgent?['対応が必要です']:[]),...(drag?['','ドラッグで日時'+(view==='day'?'・担当':'')+'を変えられます']:[])].join('\n'));
  if(drag)node.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));
  return node;
 }
 // By day (the dispatch board): a row for 割り当てなし, then each team with a visit that day, then each person at work or with a
// visit (field staff only); the time runs across and 営業時間 fits the width. A person's hours off work are grey. Visits that
// overlap in a row stack in lines and the row grows, so none is hidden (Fergus: rows expand to show overlapping events).
 function paintDay(all,need){
  const date=ymd(day),closed=closedOn(day),today=ymd(new Date(NOW)),span=last-first;
  title.textContent=dayLabel(day);
  const mine=all.filter(v=>v.at.slice(0,10)===date);
  const teams=Object.keys(TEAMS).filter(t=>mine.some(v=>v.staff===t));
  const people=STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>office||n===me).filter(n=>shiftOf(n,date)||mine.some(v=>v.staff===n));
  const whos=[...(office?['']:[]),...teams,...people];
  const count=mine.filter(v=>!v.survey).length,working=STAFF.filter(s=>s.field&&shiftOf(s.name,date)).length;
  const out=[el('div',{class:'rough-cal-corner rough-cal-daymeta'+(closed?' is-closed':'')},clipText(closed||['予約'+count+'件',soloStaff()?'':'出勤'+working+'人'].filter(Boolean).join(' '))),
   el('div',{class:'rough-cal-hours'},...rows().map(h=>el('div',{class:'rough-cal-time'+(bookHours.includes(h)?'':' is-off'),text:h+':00'})))];
  for(const who of whos){
   const sh=who&&!teamOf(who)?shiftOf(who,date):null,placed=laneOut(mine.filter(v=>(v.staff||'')===who)),lines=Math.max(1,...placed.map(p=>p.group.n));
   const off=who&&!teamOf(who)?h=>{const t=pad(h)+':00';return !sh||t<sh.from.padStart(5,'0')||t>=sh.to.padStart(5,'0');}:()=>false;
   out.push(el('div',{class:'rough-cal-head rough-cal-who'+(date===today?' is-today':'')+(closed?' is-closed':''),...(staffColor(who)?{style:'--who:'+staffColor(who)}:{})},
    el('div',{class:'rough-cal-whoname'},who&&!teamOf(who)?face(who):null,el('strong',{text:who||'割り当てなし'})),
    el('div',{class:'rough-cal-meta'},clipText(!who?'日時だけ決まった予約':teamOf(who)?teamOf(who).join('・'):sh?'出勤 '+sh.from+'〜'+sh.to:'休み'))));
   const track=el('div',{class:'rough-cal-track'+(closed?' is-closed':''),style:`height:${lines*LANE_H+4}px`},...cells(date,closed,off));
   for(const p of placed)track.append(block(p.v,p.from,p.lane,lines,0,need));
   if(office)dropOn(track,date,who);out.push(track);}
  if(!whos.length)out.push(el('p',{class:'rough-cal-none rough-cal-dayempty',text:'この日の予定はありません'}));
  grid.style.gridTemplateColumns=NAME_W+'px minmax(0,1fr)';grid.style.minWidth=(NAME_W+span*HOUR_MIN)+'px';
  grid.replaceChildren(...out);
 }
 // 案C by day: a column per person (Google Calendar's people side by side, Jobber's first day view), time down as in the
 // week; a person's column is as wide as their overlapping visits need side by side, so none is hidden.
 function paintDayCols(all,need){
  const date=ymd(day),closed=closedOn(day),today=ymd(new Date(NOW));
  title.textContent=dayLabel(day);
  const mine=all.filter(v=>v.at.slice(0,10)===date);
  const teams=Object.keys(TEAMS).filter(t=>mine.some(v=>v.staff===t));
  const people=STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>office||n===me).filter(n=>shiftOf(n,date)||mine.some(v=>v.staff===n));
  const cols=[...(office?['']:[]),...teams,...people];
  const head=who=>{const sh=who&&!teamOf(who)?shiftOf(who,date):null;
   return el('div',{class:'rough-cal-head rough-cal-who'+(date===today?' is-today':'')+(closed?' is-closed':''),...(staffColor(who)?{style:'--who:'+staffColor(who)}:{})},
    el('div',{class:'rough-cal-whoname'},who&&!teamOf(who)?face(who):null,el('strong',{text:who||'割り当てなし'})),
    el('div',{class:'rough-cal-meta'},clipText(!who?'日時だけ決まった予約':teamOf(who)?teamOf(who).join('・'):sh?'出勤 '+sh.from+'〜'+sh.to:'休み')));};
  const widths=cols.map(who=>Math.max(150,Math.max(0,...laneOut(mine.filter(v=>(v.staff||'')===who)).map(p=>p.group.n))*MIN_LANE+4));
  const col=who=>{const sh=who&&!teamOf(who)?shiftOf(who,date):null;
   const off=who&&!teamOf(who)?h=>{const t=pad(h)+':00';return !sh||t<sh.from.padStart(5,'0')||t>=sh.to.padStart(5,'0');}:()=>false;
   const c=el('div',{class:'rough-cal-col'+(closed?' is-closed':'')},...cells(date,closed,off));
   placeIn(c,date,mine.filter(v=>(v.staff||'')===who),need,Infinity);
   if(office)dropOn(c,date,who);return c;};
  grid.style.gridTemplateColumns=TIMES+'px '+widths.map(w=>'minmax('+w+'px,1fr)').join(' ');
  grid.replaceChildren(el('div',{class:'rough-cal-corner'}),...cols.map(head),times(),...cols.map(col));
 }
 // By month (Jobber's and Housecall Pro's Month view): Monday-first weeks of the month of `day`. A day shows the count of
 // bookings (下見 not counted, as in the week), its first few visits in time order and 「ほか ○件」; its date and 「ほか」
 // open that day by person. A booking dragged to another day keeps its time (Jobber moves the date only in the month view).
 function paintMonth(all,need){
  const first=new Date(day.getFullYear(),day.getMonth(),1,12),from=monday(first),today=ymd(new Date(NOW));
  title.textContent=first.getFullYear()+'年'+(first.getMonth()+1)+'月';
  const weeks=Math.ceil(((+first-+from)/864e5+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7);
  const heads=[...WEEK.slice(1),WEEK[0]].map(w=>el('div',{class:'rough-cal-mweek',text:w}));
  // A day: 4px above and below, its head (20px), then the visits; when they do not all fit, the last place is 「ほか ○件」.
  const rowH=Math.max(MONTH_ROW,Math.floor((boxH-2-MONTH_HEAD)/weeks)),room=rowH-8-20-3,fits=n=>Math.floor((n+ITEM_GAP)/(ITEM+ITEM_GAP));
  grid.style.setProperty('--cal-mrow',rowH+'px');
  const cells=[...Array(weeks*7).keys()].map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);
   const date=ymd(d),closed=closedOn(d),mine=all.filter(v=>v.at.slice(0,10)===date).sort((a,b)=>a.at.localeCompare(b.at));
   const shown=mine.length<=fits(room)?mine.length:Math.max(0,fits(room-MORE-3));
   const count=mine.filter(v=>!v.survey).length,dayFull=bookHours.every(h=>full.has(date+'|'+h)),open=()=>{day=new Date(d);setView('day',true);};
   const c=el('div',{class:'rough-cal-mday'+(d.getMonth()!==first.getMonth()?' is-other':'')+(date===today?' is-today':'')+(closed?' is-closed':'')},
    el('div',{class:'rough-cal-mhead'},
     button(el('strong',{text:String(d.getDate())}),open,{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
     closed?el('span',{class:'rough-cal-closed',text:closed}):count?el('span',{class:'rough-cal-meta',text:'予約'+count+'件'}):null,
     !closed&&dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    mine.length?el('ul',{class:'rough-cal-mlist'},mine.slice(0,shown).map(v=>monthItem(v,need))):null,
    mine.length>shown?button('ほか '+(mine.length-shown)+'件',open,{class:'rough-cal-more'}):null);
   if(office)dropOnDay(c,date);return c;});
  grid.style.gridTemplateColumns='';grid.replaceChildren(...heads,...cells);
 }
 // One visit in a month's day: its time and customer, coloured like its block, the red 「!」 at the end (as in the week).
 function monthItem(v,need){
  const b=v.b,s=statusOf(b),drag=office&&!v.survey&&v.first&&DRAGGABLE.has(s),who=staffColor(v.staff),urgent=need.has(b.no)&&office;
  const kind=v.survey?(b.survey.done?'is-finished':'is-waiting')+' is-survey':STATE_CLASS[s]||'';
  const time=v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）');
  const li=el('li',{class:'rough-cal-mitem '+kind+(drag?' is-drag':''),draggable:drag?'true':'false',...(who?{style:'--who:'+who}:{})},
   el('i',{class:'rough-cal-dot','aria-hidden':'true'}),el('span',{class:'rough-cal-mtime',text:time}),v.survey?el('span',{class:'rough-cal-tag',text:'下見'}):null,
   v.survey?null:reqMark(b,{tip:false}),el('a',{href:bookingHref(b.no),text:b.name,draggable:'false'}),
   urgent?el('span',{class:'rough-cal-mneed',role:'note','aria-label':'対応が必要です',text:'!'}):null);
  withTip(li,[b.no,time+(v.survey?'　下見':'')+'　'+b.name,'担当：'+(v.staff||'割り当てなし'),...(v.survey?[]:reqTipLine(b)),v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'',...(urgent?['対応が必要です']:[]),...(drag?['','ドラッグで日付を変えられます']:[])].join('\n'));
  if(drag)li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));
  return li;
 }
 // A day of the month as a drop place: the time stays the booking's own; a booking with no date yet takes the customer's
 // wished time on that day, else the time of their first wish (the dialog that opens lets the office change it).
 function dropOnDay(c,date){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();c.classList.add('is-over');});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))c.classList.remove('is-over');});
  c.addEventListener('drop',e=>{e.preventDefault();c.classList.remove('is-over');const d=dragging;dragging=null;if(!d)return;
   const b=sampleBookings().find(x=>x.no===d.no);if(!b)return;
   const wish=(b.slots||[]).find(x=>x.at.slice(0,10)===date)||(b.slots||[])[0];
   const at=date+'T'+(b.at?b.at.slice(11,16):wish?wish.at.slice(11,16):'09:00');
   if(b.at&&b.at.slice(0,10)===date)return;
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(shut+'の日には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,undefined,paint);});
 }
 // The keys: the states, and (when more than one person goes out) each person's colour, as on the left edge of a booking.
 function paintLegend(all){
  const staff=office&&!soloStaff()?STAFF.filter(s=>s.field||all.some(v=>v.staff===s.name)).map(s=>s.name):[];
  legend.replaceChildren(...[['is-waiting','お客様の返事待ち・支払い待ち'],['is-done','予約確定'],['is-finished','作業終了'],['is-survey','下見'],['is-full','満了']].map(([c,t])=>el('span',{class:'rough-cal-key '+c},el('i',{'aria-hidden':'true'}),t)),
   ...staff.length?[el('span',{class:'rough-cal-keys',role:'group','aria-label':'担当の色'},el('span',{class:'rough-cal-keyhead',text:'担当：'}),...staff.map(n=>el('span',{class:'rough-cal-key is-who',style:'--who:'+staffColor(n)},el('i',{'aria-hidden':'true'}),n)))]:[]);
 }
 // 日時を決める予約: the bookings with no date yet, oldest request first; each is dragged onto a time. Each shows the customer
 // (the link to the booking), the service and each wished date and time on its own line; the 受付番号 is in the note on hover.
 // The button above the list (its heading) folds it away, so the days get the width; the count stays on the button.
 function paintSide(){
  if(!office){side.hidden=true;sideBtn.hidden=true;return;}
  const list=sampleBookings().filter(b=>statusOf(b)==='pick'&&b.status!=='cancelled'&&!isArchived(b)).sort((a,b)=>a.got-b.got);
  sideBtn.hidden=false;sideCount.textContent=String(list.length);sideArrow.textContent=folded?'›':'‹';
  sideBtn.setAttribute('aria-expanded',String(!folded));sideBtn.title=folded?'一覧を開く':'一覧を畳む';
  side.hidden=folded;
  side.replaceChildren(
   list.length?el('ul',{class:'rough-cal-wait'},list.map(b=>{const wishes=(b.slots||[]).map(x=>wishText(x.at));
    const li=withTip(el('li',{class:'rough-cal-waititem',draggable:'true'},
     el('div',{class:'rough-cal-line is-name'},reqMark(b,{tip:false}),el('a',{class:'rough-clip',href:bookingHref(b.no),text:b.name,draggable:'false'})),
     el('div',{class:'rough-cal-line is-sub'},el('span',{class:'rough-clip',text:b.service})),
     ...wishes.map((w,i)=>el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead',text:i?'':'希望'}),el('span',{class:'rough-clip',text:w})))),
     [b.no,b.name,b.service,...reqTipLine(b),...wishes.map((w,i)=>'希望'+(i+1)+'：'+w),'','カレンダーの時間の枠へドラッグして、日時を決めます。'].join('\n'));
    li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));return li;})):el('p',{class:'rough-cal-none',text:'ありません'}));
 }
 function startDrag(e,b,len){dragging={no:b.no,len};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.no);}
 // The place under the pointer, to the nearest half hour; the booking's length is shown as the shadow.
 // By day the place is read across the row (the time runs across), else down the column.
 const slotAt=(c,e)=>{const span=last-first,r=c.getBoundingClientRect(),f=across()?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height;let m=Math.round(f*span*60/STEP)*STEP;m=Math.max(0,Math.min(span*60-STEP,m));return m;};
 function showGhost(c,m){const span=last-first,len=Math.min(dragging.len,span-m/60);ghost.hidden=false;
  Object.assign(ghost.style,across()?{left:`calc(${m/60/span*100}% + 2px)`,width:`calc(${len/span*100}% - 4px)`,right:'auto',top:'2px',height:(LANE_H-4)+'px'}:{left:'',width:'',right:'',top:(m/60*row)+'px',height:(len*row-4)+'px'});
  ghost.textContent=pad(first+Math.floor(m/60))+':'+pad(m%60);if(ghost.parentNode!==c)c.append(ghost);}
 function dropOn(c,date,who){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();showGhost(c,slotAt(c,e));});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))ghost.hidden=true;});
  c.addEventListener('drop',e=>{e.preventDefault();ghost.hidden=true;const d=dragging;dragging=null;if(!d)return;
   const m=slotAt(c,e),at=date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60);
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(shut+'の日には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,who,paint);});
 }
 const endDrag=()=>{dragging=null;ghost.hidden=true;};addEventListener('dragend',endDrag);
 const inWeek=t=>+start<=+t&&+t<+start+7*864e5,inMonth=t=>new Date(t).getFullYear()===day.getFullYear()&&new Date(t).getMonth()===day.getMonth();
 const move=n=>{if(view==='day'){day=new Date(day);day.setDate(day.getDate()+n);}else if(view==='month'){day=new Date(day.getFullYear(),day.getMonth()+n,1,12);}else{start=new Date(start);start.setDate(start.getDate()+n*7);}paint();};
 // The day the new view opens on: today when the old view shows it, else the old view's first day (or the day itself).
 const setView=(v,keep=false)=>{if(!keep){const t=new Date(NOW);day=view==='week'?(inWeek(t)?t:new Date(start)):view==='month'&&inMonth(t)?t:new Date(day);day.setHours(12,0,0,0);}view=v;start=monday(day);for(const x of viewBtns)x.setAttribute('aria-pressed',String(x.dataset.v===view));paint();};
 const viewBtns=[['month','月'],['week','週'],['day','日']].map(([v,t])=>{const x=button(t,()=>setView(v),{class:'rough-cal-view','aria-pressed':String(v===view)});x.dataset.v=v;return x;});
 node.append(el('div',{class:'rough-cal-bar'},sideBtn,el('span',{class:'rough-cal-views',role:'group','aria-label':'表示'},...viewBtns),button(icon('chevron-left'),()=>move(-1),{class:'rough-side','aria-label':'前へ'}),button('今日',()=>{start=monday(NOW);day=new Date(NOW);day.setHours(12,0,0,0);paint();},{class:'rough-side'}),button(icon('chevron-right'),()=>move(1),{class:'rough-side','aria-label':'次へ'}),titleBtn),
  legend,
  el('div',{class:'rough-cal-body'},side,scroller));
 paint();
 // The size the table was laid out for; when the page or the left menu changes it, the rows and lanes are laid out again.
 function sizeKey(){const s=screen();return [s.h,node.clientWidth,scroller.clientWidth,legend.offsetHeight].join('|');}
 let waiting=0;const relayout=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(()=>{if(node.isConnected&&sizeKey()!==painted)paint();});};
 const watch=new ResizeObserver(relayout);
 // The review-only switch lives in the left menu under 業者の設定（確認用）, as on 予約一覧, so the page shows as it really will.
 const planSelect=select('見比べる案',PLANS.map(([value,label])=>({value,label})),plan,v=>{plan=v;try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}paint();});
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'予約スケジュールの見本（確認用）'},el('div',{class:'menu-group',text:'予約スケジュールの見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planSelect));
 const EVENTS=['vendor-settings','rough-shifts'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));addEventListener('resize',relayout);
 // draft: the page's head shows the small 「確認用の叩き台」 mark (app.js), so the page itself shows as it really will.
 return {title:'予約スケジュール',titleIcon:'calendar-alt',draft:true,node,mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);watch.observe(node);paint();},
  dispose(){tools.remove();watch.disconnect();cancelAnimationFrame(waiting);EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('resize',relayout);removeEventListener('dragend',endDrag);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

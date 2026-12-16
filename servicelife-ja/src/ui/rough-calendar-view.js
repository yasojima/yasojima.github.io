import {el,button,icon} from './elements.js';
import {toast,clipText,roughDialog,closedOn,withTip} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import {sampleBookings,bookingHref,needsAction,statusOf,teamOf,NOW,lengthOf,scheduleDrop,isArchived} from './rough-bookings-view.js';
import {STAFF,TEAMS,workShift,awayAt,AWAY_WORD,soloStaff,staffAvatar,staffColor} from './rough-staff.js';
import {routeHash} from '../core/router.js';
import {groupOn} from './rough-shift-submit.js';
import {pickDay} from './rough-day-picker.js';
import {switchGroup,stepButtons,periodButton} from './rough-topbar.js';
import {periodTitle} from './rough-period.js';
import {openBeside} from './rough-beside.js';

// A person's day not worked, in the words of 勤怠管理 (当日欠勤・無断欠勤・休暇・休み).
const awayWord=(who,date)=>AWAY_WORD[awayAt(who,date)?.kind]||'休み';
// 予約スケジュール: the same bookings as 予約一覧, by month, by week (a column per day beside the hours, each booking a card at its
// time and as long as the visit, as Google Calendar's and Jobber's week; the cards' look adopted 2026-12-16, the hours always
// shown and the days wide enough to read, moved sideways, 2026-12-16 本人) or by day (one row per person or team, with 割り当てなし first, time across: the
// dispatch board of ServiceM8, ServiceTitan, Tradify, Fergus and Housecall Pro, and Jobber's horizontal day view). The office
// drags a booking to change its date and time (and, by day, who goes; by month, the date only, keeping the time, as Jobber's
// month view does); by week the place dropped on is the day and the time. A booking with no date yet waits in the side list (opened and folded from the button above it, remembered
// on this device) and is dragged the same way. Every drop opens 予約一覧's own dialog (日時を決める・他の日時を提案・日時を変更・
// 割り当て), filled in, so the same checks and mails apply. Each booking carries the colour of who goes on its left edge only
// (Jobber's calendar colours), with the name in words, so the state colours stay as they are.
// 満了 stops new bookings from the booking form for a day, a morning/afternoon or an hour of the business hours; the bookings
// already made stay. A day off (定休日・臨時休業 in 設定 › 会社情報) wins over 満了 and cannot be made 満了.
// By day the time runs from an hour before 営業時間 opens to an hour after it closes (more only when a visit shown lies outside);
// the hours outside are muted, as in Jobber. The cards scroll inside their own box, so the days' heads stay on top.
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
// By week: the head of a day, the hours' column, one hour (a visit of an hour and a half shows every line but the site contact),
// and the narrowest day and the narrowest card where visits overlap: the days then go on sideways.
const HEAD_WEEK=62,TIME_W=44,HOUR_H=64,DAY_MIN=140,CARD_MIN=102;
// By day: the names' column, the height of one line of visits in a person's row (time, name and area), the hours' row, and
// the narrowest hour before the board scrolls sideways (the business hours fit the width, as on the dispatch boards).
const NAME_W=150,LANE_H=58,HOURS_H=30,HOUR_MIN=56;
const BOX_MIN=360;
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
 let start=monday(from0),day=new Date(from0),view=['day','month'].includes(query.get('view'))?query.get('view'):'week',dragging=null,folded=sideFolded();
 // The rows shown (first:00 to last:00), their height, and the hours the booking form offers (営業時間).
 let first=8,last=19,row=42,boxH=503,bookHours=[9,10,11,12,13,14,15,16,17],painted='',shownWeek='';
 day.setHours(12,0,0,0);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('span',{class:'rough-cal-title'}),side=el('aside',{class:'rough-cal-side',id:'rough-cal-side','aria-label':'日時を決める予約'});
 const scroller=el('div',{class:'rough-cal-scroll'},grid);
 const sideCount=el('span',{class:'rough-cal-count'}),sideArrow=el('span',{class:'rough-cal-arrow','aria-hidden':'true'});
 const sideBtn=button([el('span',{class:'rough-cal-sidename',text:'日時を決める予約'}),sideCount,sideArrow],()=>{folded=!folded;keepSide(folded);paint();sideBtn.blur();},{class:'rough-cal-sidebtn','aria-controls':'rough-cal-side'});
 const legend=el('div',{class:'rough-cal-legend'});
 const ghost=el('div',{class:'rough-cal-ghost',hidden:true});
 // The shown range is also the button that opens a month to pick a day from (rough-topbar.js and rough-day-picker.js, shared with 勤怠管理).
 const titleBtn=periodButton(title,()=>pickDate());
 const rows=()=>[...Array(last-first).keys()].map(i=>first+i);
 // By day the time runs across (a row per person); in the week's hours it runs down.
 const across=()=>view==='day';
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
 // The box's height: from where it starts to the key of the colours under it (measured, as it may take two lines), 8px above the bottom.
 function fitBox(){
  if(!node.isConnected)return 503;
  const s=screen(),top=(scroller.getBoundingClientRect().top-s.top)/s.scale+s.scrolled;
  let h=Math.max(BOX_MIN,Math.floor(s.h-top-16-legend.offsetHeight));scroller.style.height=side.style.height=h+'px';
  const over=s.full()-s.h;if(over>0&&h>BOX_MIN){h=Math.max(BOX_MIN,h-over);scroller.style.height=side.style.height=h+'px';}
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
  openBeside(anchor,()=>roughDialog((d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）の受付',el('div',{class:'rough-form'},kept,quick,each,el('p',{class:'rough-wk-note',text:'黒い時間は満了です。予約フォームで選べなくなります。'})),
   {tip:'満了は、新しい予約を止めるだけです。\n決まっている予約は変わりません。\n\n休みの日（定休日・臨時休業）は、設定の会社情報で決めます。',onSave(){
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
  const days=[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
  title.textContent=periodTitle(ymd(start),ymd(days[6]));
  const all=visits(),need=new Set(needsAction().map(x=>x.b.no));
  paintSide();paintLegend(all);
  grid.className='rough-cal-grid is-'+view+(office?'':' is-staff');
  const shown=view==='day'?[ymd(day)]:view==='week'?days.map(ymd):[];
  rowsFor(all.filter(v=>shown.includes(v.at.slice(0,10))));
  boxH=fitBox();grid.style.minWidth=grid.style.gridTemplateColumns='';
  painted=sizeKey();
  if(view==='day')return paintDay(all,need);
  if(view==='month')return paintMonth(all,need);
  grid.style.setProperty('--wk-head',HEAD_WEEK+'px');row=HOUR_H;
  const of=days.map(d=>laneOut(all.filter(v=>v.at.slice(0,10)===ymd(d)))),now=ymd(new Date(NOW));
  const kept=shownWeek===ymd(start)?[scroller.scrollLeft,scroller.scrollTop]:null;
  grid.style.gridTemplateColumns=TIME_W+'px '+of.map(list=>{const n=Math.max(DAY_MIN,...list.map(p=>p.group.n*CARD_MIN+8));return `minmax(${n}px,${n}fr)`;}).join(' ');
  grid.replaceChildren(el('div',{class:'rough-wk-times','aria-hidden':'true'},el('div',{class:'rough-wk-head'}),el('div',{class:'rough-wk-hourlist'},...rows().map(h=>el('span',{class:bookHours.includes(h)?'':'is-off',style:'height:'+row+'px',text:h+':00'})))),
   ...days.map((d,i)=>weekDay(d,of[i],need)));
  // A week opens at its first working hour (or an earlier visit), and at today when today is further right than the screen shows.
  if(!scroller.isConnected)return;
  if(kept){[scroller.scrollLeft,scroller.scrollTop]=kept;return;}
  shownWeek=ymd(start);const t=grid.children[days.findIndex(d=>ymd(d)===now)+1];
  scroller.scrollLeft=t&&t!==grid.children[0]&&t.offsetLeft+t.offsetWidth>scroller.clientWidth?t.offsetLeft-TIME_W-6:0;
  scroller.scrollTop=(Math.min(bookHours[0]??first,...of.flat().map(p=>Math.floor(p.from)))-first)*row;
 }
 // One day of the week: its head (the date, pressed for that day by person; the counts; whether it takes bookings), then the
 // hours with the visits at their times. The button for 満了 opens the window of the whole day's hours.
 function weekDay(d,placed,need){
  const date=ymd(d),closed=closedOn(d),count=placed.filter(p=>!p.v.survey).length,working=groupOn(date,'site');
  const on=bookHours.filter(h=>full.has(date+'|'+h)),all=on.length>0&&on.length===bookHours.length,word=all?'満了':on.length?'一部満了':'受付中',cls=all?' is-full':on.length?' is-part':'';
  const pill=closed?null:office?button(word,()=>openFull(d,pill),{class:'rough-wk-state'+cls,'aria-label':dayLabel(d)+'の受付：'+word,...(on.length&&!all?{title:ranges(on)+' 満了'}:{})}):on.length?el('span',{class:'rough-wk-state is-word'+cls,text:word}):null;
  const body=el('div',{class:'rough-wk-body',style:'grid-auto-rows:'+row+'px','data-date':date},...cells(date,closed),...placed.map(p=>card(p,need)));
  if(office)dropOn(body,date,undefined);
  return el('div',{class:'rough-wk-day'+(date===ymd(new Date(NOW))?' is-today':'')+(closed?' is-closed':'')},
   el('div',{class:'rough-wk-head'},
    el('div',{class:'rough-wk-date'},button([el('strong',{text:String(d.getDate())}),el('span',{text:WEEK[d.getDay()]})],()=>{day=new Date(d);setView('day',true);},{'aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),closed&&!count?null:withTip(el('b',{text:count+'件'}),'予約 '+count+'件（下見は数えません）')),
    el('div',{class:'rough-wk-meta'},closed?el('span',{class:'is-off'},clipText(closed)):soloStaff()?el('span'):el('span',{text:'出勤'+working+'人'}),
     closed&&office?el('a',{class:'rough-wk-set',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}):pill)),
   body);
 }
 // 13:00〜15:00・17:00〜18:00 for the hours 13, 14 and 17.
 const ranges=hours=>{const out=[];for(const h of hours){const x=out[out.length-1];if(x&&x[1]===h)x[1]=h+1;else out.push([h,h+1]);}return out.map(([a,b])=>a+':00〜'+b+':00').join('・');};
 // The hour cells of a track or a column: outside 営業時間 muted (as Jobber does), a day off and the hours a person does not work grey.
 function cells(date,closed,off){
  return rows().map(h=>{const on=full.has(date+'|'+h),biz=bookHours.includes(h),out=off?.(h);
   return el('div',{class:'rough-cal-cell'+(on&&biz?' is-full':'')+(closed||out?' is-closed':biz?'':' is-off'),title:closed||(out?'勤務の時間の外':biz?on?'満了':'':'営業時間の外')});});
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
 // What a booking shows, in the week's card, the day's block and the note on hover.
 function facts(v,need){
  const b=v.b,s=statusOf(b),from=hourOf(v);
  // A 下見 is told apart by its words and dashed edge; its state reads as in 予約一覧.
  const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):STATE_CLASS[s]||'',state=v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'';
  const drag=office&&!v.survey&&v.first&&DRAGGABLE.has(s),who=staffColor(v.staff),urgent=need.has(b.no)&&office;
  const range=v.at.slice(11,16).replace(/^0/,'')+'〜'+hm(from+v.len),car=v.car&&v.car!=='none'?v.car:'',area=areaOf(b.address),staff=v.staff||'割り当てなし';
  const tip=[b.no,range+(v.first?'':'（追加の日時）')+(v.survey?'　下見':''),b.name+(area?'・'+area:''),'担当：'+staff+(car?'・'+car:''),
   ...(b.site?['現場の連絡先：'+b.site.name+'　'+b.site.phone]:[]),state,...(urgent?['対応が必要です']:[]),...(drag?['','ドラッグで日時'+(view==='day'?'・担当':'')+'を変えられます']:[])].join('\n');
  return {b,from,kind,state,drag,who,urgent,range,car,area,staff,tip};
 }
 const needMark=()=>el('span',{class:'rough-cal-mneed',role:'note','aria-label':'対応が必要です',text:'!'});
 // A visit in the week: the time, the customer (the link to the booking), the area and the car, who goes, the site contact, the
 // state, always in this order, at its time and as long as it. A short visit shows fewer: first the contact goes (its phone mark
 // stays beside who goes), then the place, then who goes and the state share a line; the note on hover has them all.
 function card(p,need){
  const v=p.v,x=facts(v,need),b=x.b,line=(cls,...c)=>el('div',{class:'rough-wk-line '+cls},...c),clip=text=>el('span',{class:'rough-clip',text});
  const height=Math.min(v.len,last-p.from)*row-2,place=[x.area,x.car].filter(Boolean).join('・'),solo=soloStaff();
  const time=el('span',{text:x.range}),name=el('a',{class:'rough-clip',href:bookingHref(b.no),text:b.name,draggable:'false'}),mark=x.urgent?needMark():null;
  const whoCls='is-who'+(v.staff?'':' is-none'),state=[el('i',{'aria-hidden':'true'}),clip(x.state.replace(/^お客様の/,'')+(v.first?'':'（追加）'))],phone=()=>b.site?icon('phone'):null;
  const slots=Math.floor((height-8-34)/16),full=[place?1:0,solo?0:1,b.site?1:0,1].reduce((a,n)=>a+n,0),noContact=full-(b.site?1:0),noPlace=noContact-(place?1:0);
  const lines=height<42?[line('is-time',el('span',{text:v.at.slice(11,16).replace(/^0/,'')}),name,mark)]:[line('is-time',time,mark),line('is-name',name),
   ...(slots<1?[]:slots<noPlace?[solo?line('is-state',...state):p.group.n>1?line('is-state '+whoCls,state[0],clip(x.staff)):line('is-state',el('span',{class:'rough-clip rough-wk-one '+whoCls,text:x.staff}),...state)]:[
    place&&slots>=noContact?line('is-sub',clip(place)):null,
    solo?null:line(whoCls,clip(x.staff),slots<full?phone():null),
    b.site&&slots>=full?line('is-sub',phone(),clip(b.site.name+'　'+b.site.phone)):null,
    line('is-state',...state)])].filter(Boolean);
  const node=el('div',{class:'rough-wk-card '+x.kind+(x.drag?' is-drag':''),draggable:x.drag?'true':'false',
   style:`top:${(p.from-first)*row+1}px;height:${height}px;left:calc(3px + ${p.lane}*(100% - 4px)/${p.group.n});width:calc((100% - 4px)/${p.group.n} - 2px)`+(x.who?';--who:'+x.who:'')},...lines);
  withTip(node,x.tip);if(x.drag)node.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));
  return node;
 }
 // While a booking is held in the week, the cards step back and the dates its customer wished for show in their places.
 function showWishes(){
  if(!dragging||view!=='week'||!grid.isConnected)return;
  grid.classList.add('is-holding');const held=sampleBookings().find(b=>b.no===dragging.no);
  if(statusOf(held)==='pick')for(const w of held.slots||[])grid.querySelector('.rough-wk-body[data-date="'+w.at.slice(0,10)+'"]')?.append(el('div',{class:'rough-wk-wish',style:`top:${(hourOf(w)-first)*row}px;height:${dragging.len*row-2}px`,text:'希望 '+w.at.slice(11,16).replace(/^0/,'')}));
 }
 // One booking in the day's row, every one with the same lines in the same order: the time (with 下見 and the red 「!」 at the
 // line's end), the customer (the link to the booking), the area, the car, the site contact, the state. Only whole lines that
 // fit are shown; the rest, with the 受付番号, is in the note on hover. The block starts at its time and is as long as the visit;
 // overlapping visits stack in lines.
 function block(v,from,lane,need){
  const x=facts(v,need),b=x.b,height=LANE_H-4,fits=Math.max(1,Math.floor((height-5)/16)),len=Math.min(v.len,last-from);
  const line=(text,cls='')=>el('div',{class:'rough-cal-line '+cls},el('span',{class:'rough-clip',text}));
  const lines=[el('div',{class:'rough-cal-line is-time'},el('span',{class:'rough-cal-at',text:v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）')}),v.survey?el('span',{class:'rough-cal-tag',text:'下見'}):null,x.urgent?needMark():null),
   el('div',{class:'rough-cal-line is-name'},el('a',{class:'rough-clip',href:bookingHref(b.no),text:b.name,draggable:'false'})),
   x.area?line(x.area,'is-sub'):null,x.car?line(x.car,'is-sub'):null,
   b.site?el('div',{class:'rough-cal-line is-sub','aria-label':'現場の連絡先'},icon('phone'),el('span',{class:'rough-clip',text:b.site.name+'　'+b.site.phone})):null,line(x.state,'is-sub')].filter(Boolean).slice(0,fits);
  const node=el('div',{class:'rough-cal-event '+x.kind+(x.drag?' is-drag':''),style:`left:calc(${(from-first)/(last-first)*100}% + 2px);width:calc(${len/(last-first)*100}% - 4px);top:${2+lane*LANE_H}px;height:${height}px`+(x.who?';--who:'+x.who:''),draggable:x.drag?'true':'false'},...lines);
  withTip(node,x.tip);if(x.drag)node.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));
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
  const people=STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>office||n===me).filter(n=>workShift(n,date)||mine.some(v=>v.staff===n));
  const whos=[...(office?['']:[]),...teams,...people];
  const count=mine.filter(v=>!v.survey).length,working=groupOn(date,'site');
  const out=[el('div',{class:'rough-cal-corner rough-cal-daymeta'+(closed?' is-closed':'')},clipText(closed||['予約'+count+'件',soloStaff()?'':'出勤'+working+'人'].filter(Boolean).join(' '))),
   el('div',{class:'rough-cal-hours'},...rows().map(h=>el('div',{class:'rough-cal-time'+(bookHours.includes(h)?'':' is-off'),text:h+':00'})))];
  for(const who of whos){
   const sh=who&&!teamOf(who)?workShift(who,date):null,placed=laneOut(mine.filter(v=>(v.staff||'')===who)),lines=Math.max(1,...placed.map(p=>p.group.n));
   const off=who&&!teamOf(who)?h=>{const t=pad(h)+':00';return !sh||t<sh.from.padStart(5,'0')||t>=sh.to.padStart(5,'0');}:()=>false;
   out.push(el('div',{class:'rough-cal-head rough-cal-who'+(date===today?' is-today':'')+(closed?' is-closed':''),...(staffColor(who)?{style:'--who:'+staffColor(who)}:{})},
    el('div',{class:'rough-cal-whoname'},who&&!teamOf(who)?face(who):null,el('strong',{text:who||'割り当てなし'})),
    el('div',{class:'rough-cal-meta'},clipText(!who?'日時だけ決まった予約':teamOf(who)?teamOf(who).join('・'):sh?'出勤 '+sh.from+'〜'+sh.to:awayWord(who,date)))));
   const track=el('div',{class:'rough-cal-track'+(closed?' is-closed':''),style:`height:${lines*LANE_H+4}px`},...cells(date,closed,off));
   for(const p of placed)track.append(block(p.v,p.from,p.lane,need));
   if(office)dropOn(track,date,who);out.push(track);}
  if(!whos.length)out.push(el('p',{class:'rough-cal-none rough-cal-dayempty',text:'この日の予定はありません'}));
  grid.style.gridTemplateColumns=NAME_W+'px minmax(0,1fr)';grid.style.minWidth=(NAME_W+span*HOUR_MIN)+'px';
  grid.replaceChildren(...out);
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
   el('a',{href:bookingHref(b.no),text:b.name,draggable:'false'}),
   urgent?el('span',{class:'rough-cal-mneed',role:'note','aria-label':'対応が必要です',text:'!'}):null);
  withTip(li,[b.no,time+(v.survey?'　下見':'')+'　'+b.name,'担当：'+(v.staff||'割り当てなし'),v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'',...(urgent?['対応が必要です']:[]),...(drag?['','ドラッグで日付を変えられます']:[])].join('\n'));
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
     el('div',{class:'rough-cal-line is-name'},el('a',{class:'rough-clip',href:bookingHref(b.no),text:b.name,draggable:'false'})),
     el('div',{class:'rough-cal-line is-sub'},el('span',{class:'rough-clip',text:b.service})),
     ...wishes.map((w,i)=>el('div',{class:'rough-cal-line is-wish'},el('span',{class:'rough-cal-wishhead',text:i?'':'希望'}),el('span',{class:'rough-clip',text:w})))),
     [b.no,b.name,b.service,...wishes.map((w,i)=>'希望'+(i+1)+'：'+w),'','カレンダーへドラッグして、日時を決めます。'].join('\n'));
    li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));return li;})):el('p',{class:'rough-cal-none',text:'ありません'}));
 }
 function startDrag(e,b,len){dragging={no:b.no,len};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.no);setTimeout(showWishes,0);}
 // The place under the pointer, to the nearest half hour; the booking's length is shown as the shadow.
 // By day the place is read across the row (the time runs across), else down the column.
 const slotAt=(c,e)=>{const span=last-first,r=c.getBoundingClientRect(),f=across()?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height;let m=Math.round(f*span*60/STEP)*STEP;m=Math.max(0,Math.min(span*60-STEP,m));return m;};
 function showGhost(c,m){const span=last-first,len=Math.min(dragging.len,span-m/60);ghost.hidden=false;
  Object.assign(ghost.style,across()?{left:`calc(${m/60/span*100}% + 2px)`,width:`calc(${len/span*100}% - 4px)`,right:'auto',top:'2px',height:(LANE_H-4)+'px'}:{left:'',width:'',right:'',top:(m/60*row)+'px',height:(len*row-4)+'px'});
  const at=first+m/60;ghost.textContent=across()?hm(at):hm(at)+'〜'+hm(at+dragging.len);if(ghost.parentNode!==c)c.append(ghost);}
 function dropOn(c,date,who){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();showGhost(c,slotAt(c,e));});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))ghost.hidden=true;});
  c.addEventListener('drop',e=>{e.preventDefault();ghost.hidden=true;const d=dragging,m=slotAt(c,e);endDrag();if(!d)return;
   const at=date+'T'+pad(first+Math.floor(m/60))+':'+pad(m%60);
   const shut=closedOn(new Date(date+'T12:00'));if(shut)return toast(shut+'の日には置けません');
   if(+new Date(at)<NOW)return toast('過ぎた時間には置けません');
   scheduleDrop(d.no,at,who,paint);});
 }
 const endDrag=()=>{dragging=null;ghost.hidden=true;grid.classList.remove('is-holding');grid.querySelectorAll('.rough-wk-wish').forEach(x=>x.remove());};addEventListener('dragend',endDrag);
 const inWeek=t=>+start<=+t&&+t<+start+7*864e5,inMonth=t=>new Date(t).getFullYear()===day.getFullYear()&&new Date(t).getMonth()===day.getMonth();
 const move=n=>{if(n===0){start=monday(NOW);day=new Date(NOW);day.setHours(12,0,0,0);}else if(view==='day'){day=new Date(day);day.setDate(day.getDate()+n);}else if(view==='month'){day=new Date(day.getFullYear(),day.getMonth()+n,1,12);}else{start=new Date(start);start.setDate(start.getDate()+n*7);}paint();};
 // The day the new view opens on: today when the old view shows it, else the old view's first day (or the day itself).
 const setView=(v,keep=false)=>{if(!keep){const t=new Date(NOW);day=view==='week'?(inWeek(t)?t:new Date(start)):view==='month'&&inMonth(t)?t:new Date(day);day.setHours(12,0,0,0);}view=v;start=monday(day);views.mark(view);paint();};
 const views=switchGroup([['month','月'],['week','週'],['day','日']],view,v=>setView(v),'表示');
 node.append(el('div',{class:'rough-cal-bar'},sideBtn,views,...stepButtons(move),titleBtn),
  el('div',{class:'rough-cal-body'},side,scroller),
  legend);
 paint();
 // The size the table was laid out for; when the page or the left menu changes it, the rows and lanes are laid out again.
 function sizeKey(){const s=screen();return [s.h,node.clientWidth,scroller.clientWidth,legend.offsetHeight].join('|');}
 let waiting=0;const relayout=()=>{cancelAnimationFrame(waiting);waiting=requestAnimationFrame(()=>{if(node.isConnected&&sizeKey()!==painted)paint();});};
 const watch=new ResizeObserver(relayout);
 const EVENTS=['vendor-settings','rough-shifts'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));addEventListener('resize',relayout);
 return {title:'予約スケジュール',titleIcon:'calendar-alt',node,refresh:()=>paint(),mount(){watch.observe(node);paint();},
  dispose(){watch.disconnect();cancelAnimationFrame(waiting);EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('resize',relayout);removeEventListener('dragend',endDrag);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

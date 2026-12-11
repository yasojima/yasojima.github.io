import {el,button,icon} from './elements.js';
import {toast,clipText,confirmPopup,closedOn} from './rough-settings-view.js';
import {sampleBookings,bookingHref,needsAction,statusOf,teamOf,NOW,lengthOf,scheduleDrop,isArchived} from './rough-bookings-view.js';
import {STAFF,TEAMS,shiftOf,soloStaff,staffAvatar} from './rough-staff.js';
import {routeHash} from '../core/router.js';

// Rough of 予約スケジュール: the same bookings as 予約一覧, by month, by week (days side by side) or by day (one column per
// person or team, with 割り当てなし first), like Jobber's and Housecall Pro's schedule. The office drags a booking to change its
// date and time (and, by day, who goes; by month, the date only, keeping the time, as Jobber's month view does); a booking
// with no date yet waits in the side list (opened and folded from the button above it, remembered on this device) and is
// dragged onto a time. Every drop opens 予約一覧's own dialog (日時を決める・他の日時を提案・日時を変更・割り当て), filled
// in, so the same checks and mails apply. Each booking carries the colour of who goes on its left edge only (Jobber's
// calendar colours), so the state colours stay as they are.
// 満了 stops new bookings from the booking form for a day, a morning/afternoon or an hour; the bookings
// already made stay. A day off (定休日・臨時休業 in 設定 › 会社情報) wins over 満了 and cannot be made 満了.
const STORE='sukimakun-preview-full-1';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The rows run from FIRST:00 to LAST:00 (the last row is LAST-1 o'clock); a visit going past LAST is cut there.
const FIRST=7,LAST=19,ROW=46;
const HOURS=[...Array(LAST-FIRST).keys()].map(i=>FIRST+i);
const full=new Set((()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||['2026-12-12|13','2026-12-12|14','2026-12-12|15','2026-12-12|16','2026-12-12|17','2026-12-12|18'];}catch{return [];}})());
const keepFull=()=>{try{sessionStorage.setItem(STORE,JSON.stringify([...full]));}catch{/* kept until reload */}};
const STATE_CLASS={offered:'is-waiting',unpaid:'is-waiting',fixed:'is-done',done:'is-finished'};
const STATE_TEXT={offered:'お客様の返事待ち',unpaid:'お客様の支払い待ち',fixed:'予約確定',done:'作業終了'};
const involves=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
const areaOf=a=>(a||'').split(',')[1]?.trim()||'';
const STEP=30;
const DRAGGABLE=new Set(['offered','unpaid','fixed']);
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
// A person's colour, by their place in the staff list (in production each vendor picks it in 設定 › スタッフとチーム). A team,
// like a visit with several people in Jobber, takes the colour of the member lowest in the list. Green and red are left out:
// they are the state and warning colours.
const COLORS=['#1565c0','#7b1fa2','#00838f','#e65100','#ad1457','#5d4037','#283593','#827717'];
const colorOf=who=>{if(!who)return '';const idx=(teamOf(who)||[who]).map(n=>STAFF.findIndex(s=>s.name===n)).filter(i=>i>=0);return idx.length?COLORS[Math.max(...idx)%COLORS.length]:'';};
// 日時を決める予約 folded or open, kept on this device like the left menu.
const SIDE_STORE='sukimakun-cal-side-folded';
const sideFolded=()=>{try{return localStorage.getItem(SIDE_STORE)==='1';}catch{return false;}};
const keepSide=folded=>{try{folded?localStorage.setItem(SIDE_STORE,'1'):localStorage.removeItem(SIDE_STORE);}catch{/* kept until reload */}};
// In the month view a day shows its first few visits, then 「ほか ○件」.
const MONTH_SHOWN=3;
// The round icon in the day's heads takes the person's calendar colour (unless it is a photo), so the head and the edges match.
const face=who=>{const a=staffAvatar(who,22);if(!a.classList.contains('has-photo'))a.style.background=colorOf(who);return a;};

export function roughCalendarView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-cal'});
 const from0=query.get('date')?new Date(query.get('date')+'T12:00'):new Date(NOW);
 let start=monday(from0),day=new Date(from0),view=['day','month'].includes(query.get('view'))?query.get('view'):'week',dragging=null,folded=sideFolded();
 day.setHours(12,0,0,0);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('strong',{class:'rough-cal-title'}),side=el('aside',{class:'rough-cal-side',id:'rough-cal-side','aria-label':'日時を決める予約'});
 const sideCount=el('span',{class:'rough-cal-count'}),sideArrow=el('span',{class:'rough-cal-arrow','aria-hidden':'true'});
 const sideBtn=button([el('span',{class:'rough-cal-sidename',text:'日時を決める予約'}),sideCount,sideArrow],()=>{folded=!folded;keepSide(folded);paintSide();sideBtn.blur();},{class:'rough-cal-sidebtn','aria-controls':'rough-cal-side'});
 const legend=el('div',{class:'rough-cal-legend'});
 const ghost=el('div',{class:'rough-cal-ghost',hidden:true});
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
 async function setFull(date,hours,on){
  const reason=closedOn(new Date(date+'T12:00'));if(reason)return;
  const d=new Date(date+'T12:00'),label=(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';
  const span=hours.length===HOURS.length?'1日':hours.length===1?hours[0]+':00〜'+(hours[0]+1)+':00':hours[0]+':00〜'+(hours[hours.length-1]+1)+':00';
  const opens=on?[]:hours.filter(h=>full.has(date+'|'+h));
  if(!await confirmPopup(on?'満了にしますか？':'満了を解除しますか？',[label+' '+span,on?'予約フォームで、この時間を選べなくなります。決まっている予約は変わりません。':'次の時間が、予約フォームで選べるようになります：'+opens.map(h=>h+':00').join('・')],{go:true,tip:'満了は、新しい予約を止めるだけです。\n休みの日（定休日・臨時休業）は、設定の会社情報で決めます。'}))return;
  for(const h of hours)on?full.add(date+'|'+h):full.delete(date+'|'+h);
  keepFull();paint();toast(on?'満了にしました':'満了を解除しました');
 }
 function paint(){
  const days=[...Array(7).keys()].map(i=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
  const end=days[6];title.textContent=(start.getMonth()+1)+'月'+start.getDate()+'日 〜 '+(end.getMonth()+1)+'月'+end.getDate()+'日';
  const all=visits(),need=new Set(needsAction().map(x=>x.b.no));
  paintSide();paintLegend(all);
  grid.className='rough-cal-grid is-'+view;
  if(view==='day')return paintDay(all,need);
  if(view==='month')return paintMonth(all,need);
  const today=ymd(new Date(NOW));
  const heads=days.map(d=>{const date=ymd(d),closed=closedOn(d),count=all.filter(v=>!v.survey&&v.at.slice(0,10)===date).length;
   const working=STAFF.filter(s=>s.field&&shiftOf(s.name,date)).length,dayFull=HOURS.every(h=>full.has(date+'|'+h)),am=HOURS.filter(h=>h<12),pm=HOURS.filter(h=>h>=12);
   const toggle=(label,hours)=>{const on=hours.every(h=>full.has(date+'|'+h));return button(label,()=>setFull(date,hours,!on),{class:'rough-cal-full'+(on?' is-on':''),'aria-pressed':String(on),disabled:!!closed||!office});};
   return el('div',{class:'rough-cal-head'+(date===today?' is-today':'')+(closed?' is-closed':'')},
    button([el('strong',{text:(d.getMonth()+1)+'/'+d.getDate()}),el('span',{text:'（'+WEEK[d.getDay()]+'）'})],()=>{day=new Date(d);setView('day',true);},{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
    closed?el('div',{class:'rough-cal-closed'},el('span',{text:closed}),office?el('a',{href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}):null)
     :el('div',{class:'rough-cal-meta'},el('span',{text:'予約 '+count+'件'}),soloStaff()?null:el('span',{text:'出勤 '+working+'人'}),dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    closed||!office?null:el('div',{class:'rough-cal-fulls',role:'group','aria-label':'満了'},el('small',{text:'満了'}),toggle('1日',HOURS),toggle('午前',am),toggle('午後',pm)));});
  const times=el('div',{class:'rough-cal-times'},HOURS.map(h=>el('div',{class:'rough-cal-time',text:h+':00'})));
  const cols=days.map(d=>{const date=ymd(d),closed=closedOn(d);
   const cells=HOURS.map(h=>{const on=full.has(date+'|'+h);return el('div',{class:'rough-cal-cell'+(on?' is-full':'')+(closed?' is-closed':''),title:closed?closed:on?'満了（押すと解除）':'押すと、この1時間を満了にします'},
    office&&!closed?button(on?'満了':'',()=>setFull(date,[h],!on),{class:'rough-cal-hour','aria-label':(d.getMonth()+1)+'/'+d.getDate()+' '+h+':00 '+(on?'満了を解除':'満了にする')}):on?el('span',{class:'rough-cal-hour',text:'満了'}):null);});
   const {placed,lanes}=laneOut(all.filter(v=>v.at.slice(0,10)===date));
   const c=el('div',{class:'rough-cal-col'+(closed?' is-closed':'')},...cells,...placed.map(({v,from,lane})=>block(v,from,lane,lanes.length,need)));
   if(office)dropOn(c,date,undefined);return c;});

  grid.style.gridTemplateColumns='';grid.replaceChildren(el('div',{class:'rough-cal-corner'}),...heads,times,...cols);
 }
 // One booking block; by day, `lanes` is 1 (each column is one person).
 function block(v,from,lane,lanes,need){
  const b=v.b,s=statusOf(b),top=Math.max(0,(from-FIRST)*ROW);
  // A 下見 is told apart by its 「下見」 tag and dashed edge; its state reads as in 予約一覧.
  const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):STATE_CLASS[s]||'',state=v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'';
  const drag=office&&!v.survey&&v.first&&DRAGGABLE.has(s),who=colorOf(v.staff);
  const node=el('div',{class:'rough-cal-event '+kind+(drag?' is-drag':''),style:`top:${top}px;height:${ROW*Math.min(v.len,LAST-from)-4}px;left:calc(${lane}*100%/${lanes} + 2px);width:calc(100%/${lanes} - 4px)`+(who?';--who:'+who:''),draggable:drag?'true':'false',title:drag?'ドラッグで日時'+(view==='day'?'・担当':'')+'を変えられます':''},
   need.has(b.no)&&office?el('span',{class:'rough-cal-need',role:'note',text:'対応が必要です'}):null,
   el('div',{class:'rough-cal-line'},el('i',{class:'rough-cal-dot','aria-hidden':'true'}),el('span',{text:v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）')}),v.survey?el('span',{class:'rough-cal-tag',text:'下見'}):null,el('a',{href:bookingHref(b.no),text:b.no,draggable:'false'})),
   el('div',{class:'rough-cal-line'},clipText(b.name+'・'+areaOf(b.address))),
   view==='day'?null:el('div',{class:'rough-cal-line is-sub'},clipText((v.staff||'割り当てなし')+(v.car&&v.car!=='none'?'・'+v.car:''))),
   view==='day'&&v.car&&v.car!=='none'?el('div',{class:'rough-cal-line is-sub'},clipText(v.car)):null,
   b.site?el('div',{class:'rough-cal-line is-sub','aria-label':'現場の連絡先'},icon('phone'),clipText(b.site.name+'　'+b.site.phone)):null,
   el('div',{class:'rough-cal-line is-sub'},clipText(state)));
  if(drag)node.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));
  return node;
 }
 // Side by side when visits overlap.
 function laneOut(list){const lanes=[];return {placed:list.sort((a,b)=>a.at.localeCompare(b.at)).map(v=>{const from=+v.at.slice(11,13)+(+v.at.slice(14,16))/60,to=from+v.len;let lane=lanes.findIndex(e=>e<=from);if(lane<0){lane=lanes.length;lanes.push(to);}else lanes[lane]=to;return {v,from,lane};}),lanes};}
 // By day: 割り当てなし, then each team or person with a visit that day or at work (field staff only).
 function paintDay(all,need){
  const date=ymd(day),closed=closedOn(day),today=ymd(new Date(NOW));
  title.textContent=(day.getMonth()+1)+'月'+day.getDate()+'日（'+WEEK[day.getDay()]+'）';
  const mine=all.filter(v=>v.at.slice(0,10)===date);
  const teams=Object.keys(TEAMS).filter(t=>mine.some(v=>v.staff===t));
  const people=STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>office||n===me).filter(n=>shiftOf(n,date)||mine.some(v=>v.staff===n));
  const cols=[...(office?['']:[]),...teams,...people];
  const head=who=>{const sh=who&&!teamOf(who)?shiftOf(who,date):null;
   return el('div',{class:'rough-cal-head rough-cal-who'+(date===today?' is-today':'')+(closed?' is-closed':''),...(colorOf(who)?{style:'--who:'+colorOf(who)}:{})},
    el('div',{class:'rough-cal-whoname'},who&&!teamOf(who)?face(who):null,el('strong',{text:who||'割り当てなし'})),
    el('div',{class:'rough-cal-meta'},el('span',{text:!who?'日時だけ決まった予約':teamOf(who)?teamOf(who).join('・'):sh?'出勤 '+sh.from+'〜'+sh.to:'休み'})));};
  const col=who=>{const sh=who&&!teamOf(who)?shiftOf(who,date):null;
   const cells=HOURS.map(h=>{const t=pad(h)+':00',off=who&&!teamOf(who)&&(!sh||t<sh.from.padStart(5,'0')||t>=sh.to.padStart(5,'0'));
    return el('div',{class:'rough-cal-cell'+(full.has(date+'|'+h)?' is-full':'')+(closed||off?' is-closed':''),title:closed||(off?'勤務の時間の外':'')});});
   const {placed,lanes}=laneOut(mine.filter(v=>(v.staff||'')===who));
   const c=el('div',{class:'rough-cal-col'+(closed?' is-closed':'')},...cells,...placed.map(({v,from,lane})=>block(v,from,lane,lanes.length,need)));
   if(office)dropOn(c,date,who);return c;};
  const times=el('div',{class:'rough-cal-times'},HOURS.map(h=>el('div',{class:'rough-cal-time',text:h+':00'})));
  grid.style.gridTemplateColumns='52px repeat('+cols.length+',minmax(150px,1fr))';
  grid.replaceChildren(el('div',{class:'rough-cal-corner'}),...cols.map(head),times,...cols.map(col));
 }
 // By month (Jobber's and Housecall Pro's Month view): Monday-first weeks of the month of `day`. A day shows the count of
 // bookings (下見 not counted, as in the week), its first few visits in time order and 「ほか ○件」; its date and 「ほか」
 // open that day by person. A booking dragged to another day keeps its time (Jobber moves the date only in the month view).
 function paintMonth(all,need){
  const first=new Date(day.getFullYear(),day.getMonth(),1,12),from=monday(first),today=ymd(new Date(NOW));
  title.textContent=first.getFullYear()+'年'+(first.getMonth()+1)+'月';
  const weeks=Math.ceil(((+first-+from)/864e5+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7);
  const heads=[...WEEK.slice(1),WEEK[0]].map(w=>el('div',{class:'rough-cal-mweek',text:w}));
  const cells=[...Array(weeks*7).keys()].map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);
   const date=ymd(d),closed=closedOn(d),mine=all.filter(v=>v.at.slice(0,10)===date).sort((a,b)=>a.at.localeCompare(b.at));
   const count=mine.filter(v=>!v.survey).length,dayFull=HOURS.every(h=>full.has(date+'|'+h)),open=()=>{day=new Date(d);setView('day',true);};
   const c=el('div',{class:'rough-cal-mday'+(d.getMonth()!==first.getMonth()?' is-other':'')+(date===today?' is-today':'')+(closed?' is-closed':'')},
    el('div',{class:'rough-cal-mhead'},
     button(el('strong',{text:String(d.getDate())}),open,{class:'rough-cal-date','aria-label':(d.getMonth()+1)+'月'+d.getDate()+'日を担当別で見る'}),
     closed?el('span',{class:'rough-cal-closed',text:closed}):count?el('span',{class:'rough-cal-meta',text:'予約 '+count+'件'}):null,
     !closed&&dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    mine.length?el('ul',{class:'rough-cal-mlist'},mine.slice(0,MONTH_SHOWN).map(v=>monthItem(v,need))):null,
    mine.length>MONTH_SHOWN?button('ほか '+(mine.length-MONTH_SHOWN)+'件',open,{class:'rough-cal-more'}):null);
   if(office)dropOnDay(c,date);return c;});
  grid.style.gridTemplateColumns='';grid.replaceChildren(...heads,...cells);
 }
 // One visit in a month's day: its time and customer, coloured like its block, the 受付番号 behind the name.
 function monthItem(v,need){
  const b=v.b,s=statusOf(b),drag=office&&!v.survey&&v.first&&DRAGGABLE.has(s),who=colorOf(v.staff);
  const kind=v.survey?(b.survey.done?'is-finished':'is-waiting')+' is-survey':STATE_CLASS[s]||'';
  const time=v.at.slice(11,16).replace(/^0/,'')+(v.survey?'（下見）':v.first?'':'（追加）');
  const li=el('li',{class:'rough-cal-mitem '+kind+(drag?' is-drag':''),draggable:drag?'true':'false',...(who?{style:'--who:'+who}:{}),
   title:b.no+'　'+b.name+'　'+(v.staff||'割り当てなし')+'　'+(v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'')+(drag?'\nドラッグで日付を変えられます':'')},
   need.has(b.no)&&office?el('span',{class:'rough-cal-mneed',role:'note','aria-label':'対応が必要です',text:'!'}):null,
   el('span',{class:'rough-cal-mtime',text:time}),
   el('a',{href:bookingHref(b.no),text:b.name,draggable:'false'}));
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
   ...staff.length?[el('span',{class:'rough-cal-keys',role:'group','aria-label':'担当の色'},el('span',{class:'rough-cal-keyhead',text:'担当：'}),...staff.map(n=>el('span',{class:'rough-cal-key is-who',style:'--who:'+colorOf(n)},el('i',{'aria-hidden':'true'}),n)))]:[]);
 }
 // 日時を決める予約: the bookings with no date yet, oldest request first; each is dragged onto a time.
 // The button above the list (its heading) folds it away, so the days get the width; the count stays on the button.
 function paintSide(){
  if(!office){side.hidden=true;sideBtn.hidden=true;return;}
  const list=sampleBookings().filter(b=>statusOf(b)==='pick'&&b.status!=='cancelled'&&!isArchived(b)).sort((a,b)=>a.got-b.got);
  sideBtn.hidden=false;sideCount.textContent=String(list.length);sideArrow.textContent=folded?'›':'‹';
  sideBtn.setAttribute('aria-expanded',String(!folded));sideBtn.title=folded?'一覧を開く':'一覧を畳む';
  side.hidden=folded;
  side.replaceChildren(
   list.length?el('ul',{class:'rough-cal-wait'},list.map(b=>{
    const li=el('li',{class:'rough-cal-waititem',draggable:'true',title:'カレンダーの時間の枠へドラッグして、日時を決めます'},
     el('div',{class:'rough-cal-line'},el('a',{href:bookingHref(b.no),text:b.no,draggable:'false'})),
     el('div',{class:'rough-cal-line'},clipText(b.name)),
     el('div',{class:'rough-cal-line is-sub'},clipText(b.service)),
     el('div',{class:'rough-cal-line is-sub'},clipText('希望：'+(b.slots||[]).map(x=>(+x.at.slice(5,7))+'/'+(+x.at.slice(8,10))+' '+x.at.slice(11,16).replace(/^0/,'')).join('・'))));
    li.addEventListener('dragstart',e=>startDrag(e,b,lengthOf(b)));return li;})):el('p',{class:'rough-cal-none',text:'ありません'}));
 }
 function startDrag(e,b,len){dragging={no:b.no,len};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.no);}
 // The place under the pointer, to the nearest half hour; the booking's length is shown as the shadow.
 const slotAt=(c,e)=>{const r=c.getBoundingClientRect(),y=(e.clientY-r.top)/(r.height/(HOURS.length*ROW));let m=Math.round(y/ROW*60/STEP)*STEP;m=Math.max(0,Math.min((LAST-FIRST)*60-STEP,m));return m;};
 function dropOn(c,date,who){
  c.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();const m=slotAt(c,e);ghost.hidden=false;ghost.style.top=(m/60*ROW)+'px';ghost.style.height=(Math.min(dragging.len,(LAST-FIRST)-m/60)*ROW-4)+'px';ghost.textContent=pad(FIRST+Math.floor(m/60))+':'+pad(m%60);if(ghost.parentNode!==c)c.append(ghost);});
  c.addEventListener('dragleave',e=>{if(!c.contains(e.relatedTarget))ghost.hidden=true;});
  c.addEventListener('drop',e=>{e.preventDefault();ghost.hidden=true;const d=dragging;dragging=null;if(!d)return;
   const m=slotAt(c,e),at=date+'T'+pad(FIRST+Math.floor(m/60))+':'+pad(m%60);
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
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：予約スケジュール'})),
  el('div',{class:'rough-cal-bar'},sideBtn,el('span',{class:'rough-cal-views',role:'group','aria-label':'表示'},...viewBtns),button(icon('chevron-left'),()=>move(-1),{class:'rough-side','aria-label':'前へ'}),button('今日',()=>{start=monday(NOW);day=new Date(NOW);day.setHours(12,0,0,0);paint();},{class:'rough-side'}),button(icon('chevron-right'),()=>move(1),{class:'rough-side','aria-label':'次へ'}),title),
  legend,
  el('div',{class:'rough-cal-body'},side,el('div',{class:'rough-cal-scroll'},grid)));
 paint();
 const EVENTS=['vendor-settings','rough-shifts'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'予約スケジュール',titleIcon:'calendar-alt',node,mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('dragend',endDrag);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

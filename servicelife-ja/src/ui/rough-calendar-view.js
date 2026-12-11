import {el,button,icon} from './elements.js';
import {toast,clipText,confirmPopup,closedOn} from './rough-settings-view.js';
import {sampleBookings,bookingHref,needsAction,statusOf,teamOf,NOW,lengthOf} from './rough-bookings-view.js';
import {STAFF,shiftOf,soloStaff} from './rough-staff.js';
import {routeHash} from '../core/router.js';

// Rough of 予約スケジュール: the same bookings as 予約一覧, shown by day and hour (like Google Calendar).
// Only shown here: dates, staff and vehicles are set and changed in 予約一覧 (受付番号 opens the booking).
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
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};

export function roughCalendarView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-cal'});
 let start=monday(query.get('date')?new Date(query.get('date')+'T12:00'):NOW);
 const grid=el('div',{class:'rough-cal-grid'}),title=el('strong',{class:'rough-cal-title'}),pending=el('p',{class:'rough-cal-pending'});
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
  const waiting=sampleBookings().filter(b=>statusOf(b)==='pick'&&b.status!=='cancelled').length;
  pending.replaceChildren(office&&waiting?el('span',{},'日時を決める予約が '+waiting+' 件あります（候補の日時はカレンダーに載せません）。',el('a',{href:'#/dashboard/?rough=1',text:'ダッシュボードの「対応が必要」で見る'})):'');
  const today=ymd(new Date(NOW));
  const heads=days.map(d=>{const date=ymd(d),closed=closedOn(d),count=all.filter(v=>!v.survey&&v.at.slice(0,10)===date).length;
   const working=STAFF.filter(s=>s.field&&shiftOf(s.name,date)).length,dayFull=HOURS.every(h=>full.has(date+'|'+h)),am=HOURS.filter(h=>h<12),pm=HOURS.filter(h=>h>=12);
   const toggle=(label,hours)=>{const on=hours.every(h=>full.has(date+'|'+h));return button(label,()=>setFull(date,hours,!on),{class:'rough-cal-full'+(on?' is-on':''),'aria-pressed':String(on),disabled:!!closed||!office});};
   return el('div',{class:'rough-cal-head'+(date===today?' is-today':'')+(closed?' is-closed':'')},
    el('div',{class:'rough-cal-date'},el('strong',{text:(d.getMonth()+1)+'/'+d.getDate()}),el('span',{text:'（'+WEEK[d.getDay()]+'）'})),
    closed?el('div',{class:'rough-cal-closed'},el('span',{text:closed}),office?el('a',{href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'company',tab:'holidays'})),text:'休日を設定'}):null)
     :el('div',{class:'rough-cal-meta'},el('span',{text:'予約 '+count+'件'}),soloStaff()?null:el('span',{text:'出勤 '+working+'人'}),dayFull?el('span',{class:'rough-cal-fulltag',text:'満了'}):null),
    closed||!office?null:el('div',{class:'rough-cal-fulls',role:'group','aria-label':'満了'},el('small',{text:'満了'}),toggle('1日',HOURS),toggle('午前',am),toggle('午後',pm)));});
  const times=el('div',{class:'rough-cal-times'},HOURS.map(h=>el('div',{class:'rough-cal-time',text:h+':00'})));
  const cols=days.map(d=>{const date=ymd(d),closed=closedOn(d);
   const cells=HOURS.map(h=>{const on=full.has(date+'|'+h);return el('div',{class:'rough-cal-cell'+(on?' is-full':'')+(closed?' is-closed':''),title:closed?closed:on?'満了（押すと解除）':'押すと、この1時間を満了にします'},
    office&&!closed?button(on?'満了':'',()=>setFull(date,[h],!on),{class:'rough-cal-hour','aria-label':(d.getMonth()+1)+'/'+d.getDate()+' '+h+':00 '+(on?'満了を解除':'満了にする')}):on?el('span',{class:'rough-cal-hour',text:'満了'}):null);});
   const blocks=all.filter(v=>v.at.slice(0,10)===date).sort((a,b)=>a.at.localeCompare(b.at));
   // Overlapping visits sit side by side.
   const lanes=[];const placed=blocks.map(v=>{const from=+v.at.slice(11,13)+(+v.at.slice(14,16))/60,to=from+v.len;let lane=lanes.findIndex(e=>e<=from);if(lane<0){lane=lanes.length;lanes.push(to);}else lanes[lane]=to;return {v,from,lane};});
   return el('div',{class:'rough-cal-col'+(closed?' is-closed':'')},...cells,...placed.map(({v,from,lane})=>{const b=v.b,s=statusOf(b),top=Math.max(0,(from-FIRST)*ROW);
    // A 下見 is told apart by its 「下見」 tag and dashed edge; its state reads as in 予約一覧.
    const kind=v.survey?'is-survey '+(b.survey.done?'is-finished':'is-waiting'):STATE_CLASS[s]||'',state=v.survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[s]||'';
    return el('div',{class:'rough-cal-event '+kind,style:`top:${top}px;height:${ROW*Math.min(v.len,LAST-from)-4}px;left:calc(${lane}*100%/${lanes.length} + 2px);width:calc(100%/${lanes.length} - 4px)`},
     need.has(b.no)&&office?el('span',{class:'rough-cal-need',role:'note',text:'対応が必要です'}):null,
     el('div',{class:'rough-cal-line'},el('i',{class:'rough-cal-dot','aria-hidden':'true'}),el('span',{text:v.at.slice(11,16).replace(/^0/,'')+(v.first?'':'（追加）')}),v.survey?el('span',{class:'rough-cal-tag',text:'下見'}):null,el('a',{href:bookingHref(b.no),text:b.no})),
     el('div',{class:'rough-cal-line'},clipText(b.name+'・'+areaOf(b.address))),
     el('div',{class:'rough-cal-line is-sub'},clipText((v.staff||'割り当てなし')+(v.car&&v.car!=='none'?'・'+v.car:''))),
     b.site?el('div',{class:'rough-cal-line is-sub','aria-label':'現場の連絡先'},icon('phone'),clipText(b.site.name+'　'+b.site.phone)):null,
     el('div',{class:'rough-cal-line is-sub'},clipText(state)));}));});
  grid.replaceChildren(el('div',{class:'rough-cal-corner'}),...heads,times,...cols);
 }
 const move=n=>{start=new Date(start);start.setDate(start.getDate()+n*7);paint();};
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：予約スケジュール'})),
  el('div',{class:'rough-cal-bar'},button(icon('chevron-left'),()=>move(-1),{class:'rough-side','aria-label':'前の週'}),button('今週',()=>{start=monday(NOW);paint();},{class:'rough-side'}),button(icon('chevron-right'),()=>move(1),{class:'rough-side','aria-label':'次の週'}),title,
   el('span',{class:'rough-cal-legend'},...[['is-waiting','お客様の返事待ち・支払い待ち'],['is-done','予約確定'],['is-finished','作業終了'],['is-survey','下見'],['is-full','満了']].map(([c,t])=>el('span',{class:'rough-cal-key '+c},el('i',{'aria-hidden':'true'}),t)))),
  pending,el('div',{class:'rough-cal-scroll'},grid));
 paint();
 const EVENTS=['vendor-settings','rough-shifts'],onChange=()=>paint();EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'予約スケジュール',titleIcon:'calendar-alt',node,mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

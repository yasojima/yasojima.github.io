import {el,button,icon} from './elements.js';

// The button that opens it is rough-topbar.js's periodButton.

// The year at a glance (Google Calendar's Year view), in one place for 予約スケジュール and 勤怠管理, so the same date at the
// top does the same everywhere (2026-12-12 本人「2026年12月っていうところをタップすると、その年間の1月から12月までのやつが
// 見れて」; 2026-12-15 本人「タップしたら年間のカレンダーが出るようにって依頼しなかったっけ？」): January to December, each
// month's days Monday first, the days of the months either side faint. Today is the green circle and the days now shown
// are shaded. A day calls pick(date) and closes. Only to look and move, so Esc and a press outside close it without asking.
// Days with bookings are not marked (neither Jobber's date picker nor Google's year view marks them).
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const dayLabel=d=>(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';

// year: the year opened first; today: 'YYYY-MM-DD'; isShown(date): a day now shown (shaded); pick(date): move there;
// back: the button to give the focus back to when it closes.
export function pickYear({year,today,isShown,pick,back}){
 const thisYear=Number(today.slice(0,4)),now=button('今年',()=>{year=thisYear;draw();},{class:'rough-side'});
 const yearText=el('strong',{class:'rough-cal-year'}),months=el('div',{class:'rough-cal-months'});
 const go=d=>{dlg.close();pick(new Date(d));};
 const month=m=>{const from=monday(new Date(year,m,1,12));
  return el('section',{class:'rough-cal-pmonth','aria-label':(m+1)+'月'},el('h3',{text:(m+1)+'月'}),
   el('div',{class:'rough-cal-pdays'},...[...WEEK.slice(1),WEEK[0]].map(w=>el('span',{class:'rough-cal-pweek',text:w})),
    ...[...Array(42).keys()].map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);const own=d.getMonth()===m,on=own&&isShown(d);
     return button(String(d.getDate()),()=>go(d),{class:'rough-cal-pday'+(own?'':' is-other')+(ymd(d)===today?' is-today':'')+(on?' is-shown':''),'aria-label':d.getFullYear()+'年'+dayLabel(d)+(ymd(d)===today?'（今日）':''),...(on?{'aria-current':'date'}:{})});})));};
 const draw=()=>{yearText.textContent=year+'年';now.disabled=year===thisYear;months.replaceChildren(...[...Array(12).keys()].map(month));};
 const dlg=el('dialog',{class:'dialog rough-dialog rough-cal-picker','aria-label':'日付を選ぶ'},
  el('header',{},button(icon('chevron-left'),()=>{year--;draw();},{class:'rough-side','aria-label':'前の年'}),now,button(icon('chevron-right'),()=>{year++;draw();},{class:'rough-side','aria-label':'次の年'}),yearText,
   button('×',()=>dlg.close(),{class:'close','aria-label':'閉じる'})),months);
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
 dlg.addEventListener('close',()=>{dlg.remove();back?.blur();},{once:true});
 draw();document.body.append(dlg);dlg.showModal();
}

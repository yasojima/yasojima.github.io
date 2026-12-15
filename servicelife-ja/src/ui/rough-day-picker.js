import {el,button,icon} from './elements.js';

// One month to pick a day from, opened by the shown period at the top of 予約スケジュール and 勤怠管理 (rough-topbar.js's periodButton),
// as Jobber's date picker (2026-12-16 本人: a panel of twelve months that only moves and picks a day is too much 「こんなパネル
// みたいなのにする必要ないじゃん」; the year itself is 勤怠管理's 年). Monday first; today in its green, the days now shown shaded.
// A day calls pick(date) and closes. Only to look and move, so Esc and a press outside close it without asking.
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const monday=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const dayLabel=d=>d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';

// at: a day of the month opened first; today: 'YYYY-MM-DD'; isShown(date): a day now shown (shaded); pick(date): move there;
// back: the button to give the focus back to when it closes.
export function pickDay({at,today,isShown,pick,back}){
 let y=at.getFullYear(),m=at.getMonth();const [ty,tm]=[+today.slice(0,4),+today.slice(5,7)-1];
 const title=el('strong',{class:'rough-day-title'}),days=el('div',{class:'rough-day-grid'});
 const move=n=>()=>{const d=new Date(y,m+n,1,12);y=d.getFullYear();m=d.getMonth();draw();};
 const now=button('今月',()=>{y=ty;m=tm;draw();},{class:'rough-side'});
 const step=(name,n,label)=>button(icon(name),move(n),{class:'rough-side rough-day-step','aria-label':label,title:label});
 const draw=()=>{title.textContent=y+'年'+(m+1)+'月';now.disabled=y===ty&&m===tm;const from=monday(new Date(y,m,1,12));
  days.replaceChildren(...[...WEEK.slice(1),WEEK[0]].map(w=>el('span',{class:'rough-day-week',text:w})),...[...Array(42).keys()].map(i=>{const d=new Date(from);d.setDate(d.getDate()+i);const on=isShown(d),is=ymd(d)===today;
   return button(String(d.getDate()),()=>{dlg.close();pick(new Date(d));},{class:'rough-day-day'+(d.getMonth()===m?'':' is-other')+(is?' is-today':'')+(on?' is-shown':''),'aria-label':dayLabel(d)+(is?'（今日）':''),...(on?{'aria-current':'date'}:{})});}));};
 const dlg=el('dialog',{class:'dialog rough-dialog rough-day-picker','aria-label':'日付を選ぶ'},
  el('header',{},title,button('×',()=>dlg.close(),{class:'close','aria-label':'閉じる'})),
  el('div',{class:'rough-day-steps'},step('angle-double-left',-12,'前の年'),step('chevron-left',-1,'前の月'),now,step('chevron-right',1,'次の月'),step('angle-double-right',12,'次の年')),days);
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
 dlg.addEventListener('close',()=>{dlg.remove();back?.blur();},{once:true});
 draw();document.body.append(dlg);dlg.showModal();
}

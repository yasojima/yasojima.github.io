import {el,button,icon} from './elements.js';
import {asSwitch} from './rough-switch.js';
import {frame} from './rough-steady.js';

// One month to pick a day from, opened by the shown period at the top of 予約スケジュール and 勤怠管理 (rough-topbar.js's periodButton),
// as Jobber's date picker (2026-12-16 本人: a panel of twelve months that only moves and picks a day is too much 「こんなパネル
// みたいなのにする必要ないじゃん」). Monday first; today in its green, the days now shown shaded.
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

// The period itself, picked under its words on 勤怠管理 (2026-12-19 本人: the row shows only the date; the rest is kept in it):
// how long a time to see (spans), a month to press a day in, and behind the month's name the twelve of the year.
// under: the period's button; at(): a day now shown; span(): the length now seen; setSpan(v): see it by v, the window stays;
// toToday(): whether 今日に戻る stands at the foot (only where one day is seen at a time).
export function pickPeriod({under,at,today,isShown,spans=[],span,setSpan,pick,toToday}){
 let y,m,year=false;const show=()=>{const d=at();y=d.getFullYear();m=d.getMonth();};show();
 const title=button('',()=>{year=!year;draw();},{class:'rough-pick-title'}),body=el('div'),foot=el('footer');
 const step=(name,n,word)=>button(icon(name),()=>{const d=new Date(y,m+(year?12*n:n),1,12);y=d.getFullYear();m=d.getMonth();draw();},{class:'rough-pick-step','aria-label':word,title:word});
 const go=d=>{dlg.close();pick(d);};
 const days=()=>{const from=monday(new Date(y,m,1,12)),day=i=>{const d=new Date(from);d.setDate(d.getDate()+i);return d;};
  return el('div',{class:'rough-pick-days'},...[...WEEK.slice(1),WEEK[0]].map(w=>el('small',{text:w})),...[...Array(42).keys()].map(i=>{const d=day(i),on=isShown(d),is=ymd(d)===today;
   return button(el('span',{text:d.getDate()}),()=>go(d),{class:(d.getMonth()===m?'':'is-other')+(is?' is-today':'')+(on?' is-shown':'')+(on&&!isShown(day(i-1))?' is-from':'')+(on&&!isShown(day(i+1))?' is-to':''),'aria-label':dayLabel(d)+(is?'（今日）':''),...(on?{'aria-current':'date'}:{})});}));};
 const months=()=>el('div',{class:'rough-pick-months'},...[...Array(12).keys()].map(i=>button((i+1)+'月',()=>{m=i;year=false;draw();},{class:(today.startsWith(y+'-'+pad(i+1))?'is-today':'')+(i===m?' is-shown':'')})));
 const draw=()=>{title.replaceChildren(y+'年'+(year?'':(m+1)+'月'),icon('chevron-down'));title.setAttribute('aria-expanded',String(year));body.replaceChildren(year?months():days());
  foot.replaceChildren(button('今日に戻る',()=>go(new Date(today+'T12:00')),{class:'rough-pick-today'}));foot.hidden=!toToday();};
 const list=el('select',{'aria-label':'表示する期間'},spans.map(([v,l])=>el('option',{value:v},l))),way=el('div',{class:'rough-pick-span'},list);
 const dlg=el('dialog',{class:'dialog rough-dialog is-beside rough-pick','aria-label':'期間を選ぶ',tabindex:'-1'},...(spans.length?[way]:[]),
  el('div',{class:'rough-pick-head'},title,step('chevron-left',-1,'前へ'),step('chevron-right',1,'次へ')),body,foot);
 if(spans.length){list.value=span();asSwitch(list,'表示する期間');list.addEventListener('change',()=>{setSpan(list.value);show();year=false;draw();});}
 dlg.addEventListener('click',e=>{const r=dlg.getBoundingClientRect();if(e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close();});
 dlg.addEventListener('close',()=>{under.classList.remove('is-opened');dlg.remove();under.blur();},{once:true});
 draw();document.body.append(dlg);dlg.showModal();dlg.focus();under.classList.add('is-opened');
 const f=frame(),r=under.getBoundingClientRect(),row=under.parentElement.getBoundingClientRect(),w=dlg.offsetWidth*f.scale,gap=12*f.scale;
 dlg.style.left=Math.max(f.left+gap,Math.min(row.left+8*f.scale,f.right-gap-w))+'px';dlg.style.top=r.bottom+4*f.scale+'px';
}

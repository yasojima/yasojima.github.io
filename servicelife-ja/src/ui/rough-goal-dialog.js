import {el,button} from './elements.js';
import {sw} from './rough-switch.js';
import {countBox} from './rough-count.js';
import {toast,roughDialog,confirmPopup,infoTip,clipText} from './rough-settings-view.js';
import {TODAY} from './rough-assets.js';
import {NEED_DAYS} from './rough-shift-submit.js';
import {goalState,goalGroups,weekGoals,setWeekGoals,clearGoals,anyGoal,closedWeekday} from './rough-goals.js';

// 目標人数を設定 (rough-goals.js): the people each day of the week needs, and how many days ahead the bell warns of a day short.
// Opened from 設定 › 勤怠管理 alone, as a rule of the whole business; one day's own number is changed on 勤怠管理's table
// (2026-12-20 本人「大枠を設定のセクションから」). 一括設定 fills every open day at once, 個別設定 is one weekday.
export const WEEK_ORDER=[1,2,3,4,5,6,0],beforeText=n=>n===1?'前日から':n+'日前から';
const WEEKDAYS='日月火水木金土';
const pick=(options,value,label)=>{const s=el('select',{'aria-label':label},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return sw(s);};

export function goalWeekDialog(draw){
 const groups=goalGroups(),now=weekGoals(TODAY),open=WEEK_ORDER.filter(w=>!closedWeekday(w,TODAY));
 const days=Object.fromEntries(open.map(w=>[w,groups.map(([g,t])=>countBox(now[g][w]||'',WEEKDAYS[w]+'曜日の'+t))]));
 const all=groups.map(([,t])=>countBox('','一括設定：'+t));
 const fill=button('全部の曜日に入れる',()=>{all.forEach((x,i)=>{if(x.value!=='')open.forEach(w=>{days[w][i].value=Number(x.value)||'';});x.value='';});sync();},{class:'rough-side'});
 const before=pick(NEED_DAYS.map(n=>[String(n),beforeText(n)]),String(goalState().before),'お知らせ通知');
 function sync(){fill.disabled=all.every(x=>x.value==='');notice.hidden=!Object.values(days).flat().some(x=>Number(x.value));}
 const line=(head,cells,cls='')=>el('div',{class:'rough-goal-line'+cls},el('span',{class:'rough-goal-day'},head),cells);
 const notice=line(['お知らせ通知',infoTip('何日前から、足りない日を知らせるかです。\n・前日から：今日と明日の分\n・3日前から：今日から3日後までの分\n\n足りない日は、管理者の通知（ベル）に赤で出ます。\n定休日・臨時休業の日は知らせません。','お知らせ通知の説明')],before,' is-notice');
 const body=el('div',{class:'rough-form rough-goal-form',style:'--goal-cols:'+groups.length},
  line('',groups.map(([,t])=>clipText(t,'rough-goal-head')),' is-head'),
  el('div',{class:'rough-goal-all'},line('一括設定',all.map(x=>x.node)),line('',fill,' is-fill')),
  line('個別設定',null,' is-part'),
  ...WEEK_ORDER.map(w=>days[w]?line(WEEKDAYS[w]+'曜日',days[w].map(x=>x.node),' is-week'):line(WEEKDAYS[w]+'曜日',groups.map(()=>el('span',{text:'定休日'})),' is-week is-closed')),notice);
 for(const t of ['input','change'])body.addEventListener(t,sync);sync();
 const wipe=button('リセット',async()=>{
  if(!await confirmPopup('目標人数をリセット',['毎週の目標と、その日だけ変えた目標を、全部消しますか？','消すと復元できません。過ぎた日の目標は残ります。']))return;
  clearGoals(TODAY);node.close();draw();toast('目標人数をリセットしました');},{class:'rough-side'});
 wipe.disabled=!anyGoal();
 const node=roughDialog('目標人数を設定',body,{width:Math.max(480,172+104*groups.length),left:wipe,saveLabel:'保存',tip:'1日に何人の出勤が必要かを、曜日ごとに決めます。\n一度決めると、次の週からも同じ人数が入ります。\n遅刻の人は数え、当日欠勤・病欠・無断欠勤の人は数えません。\n\n・一括設定：人数を入れて「全部の曜日に入れる」を押すと、どの曜日も同じ人数になります。\n・個別設定：土曜日だけ多くする時など、曜日ごとに変えます。\n空けておくと、その曜日の目標はありません。\n\n忙しい日など、その日だけ変える時は、勤怠管理のシフトの表の一番下の「…」を押します。\nその日だけ変えた人数は、ここを変えても残ります。\n過ぎた日の目標は変わりません。',onSave(){
  groups.forEach(([g],i)=>open.forEach(w=>{now[g][w]=Number(days[w][i].value)||0;}));
  setWeekGoals(now,Number(before.value),TODAY);draw();toast('目標人数を保存しました');}});
}

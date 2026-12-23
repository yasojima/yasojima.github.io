import {el,button,icon} from './elements.js';
import {documentLink} from '../core/local-files.js';
import {toast,clipText,confirmPopup,infoTip} from './rough-settings-view.js';
import {NOW} from './rough-bookings-view.js';
import {keepShifts,people,shiftOf,punchOf,ymd,nameOf,idOf,JOB_KIND,UNPAID_KIND,paidMinutes,breakMinutes,piecesOf,approvePunch,payPunch,nextStamp,staffNo,payPeriodOf,markOf,markText,markEdits} from './rough-staff.js';
import {periodShort,fixAsks} from './rough-shift-submit.js';
import {listFace} from './rough-face.js';
import {pickPeriod} from './rough-day-picker.js';
import {stepButtons,periodHeading,markSteps} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {dayText,toMin,hoursText,pieceName,mondayOf,datesOf,leaveOn,formerWith} from './rough-shift-days.js';

// 締め, in 集計レポート's 勤務時間 (2026-12-16 本人「締め作業…その勤怠のポイントで、こことここをピックアップし、集計レポートの方で…
// アウトプットする」): the hours of a pay period for each person, approved, marked paid, and written out as CSV for the payroll or
// accounting software. Jobber does the first two on Timesheets and exports from Reports; here all three are in one place, and
// 勤怠管理 keeps only the days themselves (日・週・月度・年・記録・申請).
// 承認と締め: the pay period (週・2週・月). Fortnights count from a Monday (the sample's; in production the company's
// first pay day), so every fortnight is the same two weeks. 月 is the pay period of 給与の締め日 (設定 › 勤怠管理; 10日締め:
// 11日〜翌月10日).
const PERIODS=[['week','週'],['fortnight','2週'],['month','月']];
const FORTNIGHT_FROM='2026-01-05';
function periodOf(kind,base){
 if(kind==='month'){const [a,b]=payPeriodOf(ymd(base));return [new Date(a+'T12:00'),new Date(b+'T12:00')];}
 const a=mondayOf(base);
 if(kind==='fortnight'&&Math.round((a-new Date(FORTNIGHT_FROM+'T12:00'))/(7*864e5))%2)a.setDate(a.getDate()-7);
 const b=new Date(a);b.setDate(b.getDate()+(kind==='fortnight'?13:6));return [a,b];
}
// One person's period: the days with a record up to today (as 勤怠管理's 日数), the hours of the finished ones, the 休暇 in it, and where they are.
function sheetOf(who,dates,today){
 const r={who,days:0,mins:0,brk:0,leave:dates.filter(d=>leaveOn(who,d)).length,wait:0,ok:0,paid:0,open:0};
 for(const d of dates){if(d>today)break;const p=punchOf(who,d);if(!p)continue;r.days++;if(!p.to){r.open++;continue;}
  const m=paidMinutes(p);r.mins+=m;r.brk+=breakMinutes(p);
  if(p.paid)r.paid++;else if(p.ok)r.ok++;else r.wait++;}
 return r;
}
const STATE_OF=r=>r.wait?['未承認','orange']:r.ok?['承認済み','green']:r.paid?['支払い済み','green']:r.open?['勤務中','grey']:['勤務なし','grey'];
const csvCell=v=>{const s=String(v??''),t=/^[=+@\-\t\r]/.test(s)?"'"+s:s;return /[",\n\r]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;};
// CSV for the payroll or accounting software (Jobber's Timesheets report): one line per piece of a day, each with its time type.
// Hours only, no pay: the wages, tax, super and overtime are worked out in the payroll software (Jobber doesn't process payroll).
// 勤怠の記録 and its reason at the end (Tanda's Shift Report: No Show and No Show Reason; https://help.workforce.com/en/articles/16051364-no-shows-feature ):
// 遅刻 on each line of the day; a day of 当日欠勤・病欠・無断欠勤 one line of 0 hours and 0 pay (not worked).
// 開始・終了 are the real date and time (Jobber's Timesheets export: Start and End with the date), so a night shift's end past 24:00
// ('29:00' kept inside) is written as the next day's 05:00, which payroll software and spreadsheets read. 日付 stays the day work began.
const stampAt=(d,t)=>{const m=toMin(t),day=new Date(d+'T12:00');day.setDate(day.getDate()+Math.floor(m/1440));const r=m%1440;
 return ymd(day)+' '+String(Math.floor(r/60)).padStart(2,'0')+':'+String(r%60).padStart(2,'0');};
const markWhy=(who,d)=>markEdits(who,d).at(-1)?.why||'';
function exportCsv(list,dates,today,range){
 const heads=['スタッフID','スタッフ','日付','種類','開始','終了','時間','状態','受付番号','遅刻・欠勤','遅刻・欠勤の理由'],lines=[heads];
 for(const who of list)for(const d of dates){if(d>today&&!leaveOn(who,d))continue;const p=punchOf(who,d),mk=shiftOf(who,d)?markOf(who,d):null,mkCells=mk?[markText(mk).replace(/^欠勤$/,'当日欠勤'),markWhy(who,d)]:['',''];
  const lv=leaveOn(who,d);if(lv){lines.push([idOf(who),nameOf(who),d,'休暇（'+lv.kind+'）','','',lv.hours==null?'':lv.hours.toFixed(2),'承認済み','','','']);if(!p?.to)continue;}
  if(!p&&mk&&mk.kind!=='late'){lines.push([idOf(who),nameOf(who),d,'勤務なし','','','0.00','','',...mkCells]);continue;}
  if(!p?.to)continue;
  const st=p.paid?'支払い済み':p.ok?'承認済み':'未承認';
  for(const x of piecesOf(p)){const m=toMin(x.to)-toMin(x.from),unpaid=x.kind===UNPAID_KIND;
   lines.push([idOf(who),nameOf(who),d,(x.kind==='job'?JOB_KIND:pieceName(x))+(unpaid?'（払わない）':''),stampAt(d,x.from),stampAt(d,x.to),(m/60).toFixed(2),st,x.kind==='job'?x.no:'',...mkCells]);}}
 if(lines.length<2){toast('この期間に、書き出す勤務の記録はありません');return;}
 const blob=new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
 const a=documentLink(el('a',{download:'勤怠_'+range[0]+'_'+range[1]+'.csv'}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast((lines.length-1)+'行をCSVに書き出しました');
}
const whoText=list=>list.length===1?nameOf(list[0]):nameOf(list[0])+'ほか'+(list.length-1)+'人';

// Jobber's Approve Timesheets and Confirm Payroll on one table: tick the staff, then 承認 or 支払い済みにする. draw() → {heading, back, next, now:
// the period's row as 勤怠管理's (the period as the heading, ← → and the way back to now), lengths: 週・2週・月 for the row's right end, csv,
// tools: the row over the table, node: the table}; paint: the page draws again.
export function payrollPanel({me='',paint}){
 const picked=new Set(),name=me,label=el('span');let period='month',base=new Date(NOW),dates=[];
 const nextTo=(ends,n)=>{const d=new Date(ends[n>0?1:0]+'T12:00');d.setDate(d.getDate()+n);return d;};
 const move=n=>{picked.clear();if(n===0)base=new Date(NOW);else if(period==='month')base=nextTo(periodOf('month',base).map(ymd),n);else base.setDate(base.getDate()+n*(period==='week'?7:14));paint();};
 // The month under the heading, as 勤怠管理's (pickPeriod), with the way back to the period holding today.
 const nowWord=()=>({week:'今週',fortnight:'今の2週',month:'今月'})[period];
 const rangeBtn=periodHeading(label,()=>pickPeriod({under:rangeBtn,at:()=>new Date(dates[0]+'T12:00'),today:ymd(new Date(NOW)),now:()=>({word:nowWord(),at:new Date(NOW)}),isShown:d=>dates.includes(ymd(d)),pick:d=>{picked.clear();base=d;paint();}}));
 function draw(){
  const today=ymd(new Date(NOW));dates=datesOf(periodOf(period,base));const ends=[dates[0],dates.at(-1)];
  label.textContent=periodShort({from:ends[0],to:ends[1]});
  const list=[...people(name),...formerWith(dates,punchOf)];
  const sheets=list.map(w=>sheetOf(w,dates,today)),can=r=>r.wait+r.ok+r.paid>0;
  for(const w of [...picked])if(!sheets.some(r=>r.who===w&&can(r)))picked.delete(w);
  const chosen=()=>sheets.filter(r=>picked.has(r.who));
  const all=el('input',{type:'checkbox','aria-label':'すべて選ぶ'});all.checked=sheets.some(can)&&sheets.filter(can).every(r=>picked.has(r.who));all.disabled=!sheets.some(can);
  all.addEventListener('change',()=>{sheets.filter(can).forEach(r=>all.checked?picked.add(r.who):picked.delete(r.who));paint();});
  const rangeText=dayText(ends[0])+'〜'+dayText(ends[1]);
  // A 打刻の修正 not answered yet is said before the days are approved or paid.
  const fixLeft=act=>{const n=fixAsks().filter(f=>f.state==='wait'&&chosen().some(r=>idOf(r.who)===f.who)&&ends[0]<=f.date&&f.date<=ends[1]).length;return n?['打刻の修正の申請が'+n+'件残っています。このまま'+act+'しますか？']:[];};
  const approve=button('承認',async()=>{const rs=chosen().filter(r=>r.wait),n=rs.reduce((a,r)=>a+r.wait,0),open=chosen().some(r=>r.open);
   if(!await confirmPopup('勤務の記録を承認',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の勤務の記録（'+n+'日分）を承認します。','承認した記録は、管理者だけが直せます。',...(open?['勤務中の記録は、勤務が終わってから承認します。']:[]),...fixLeft('承認')],
    {go:true,tip:'記録が正しいことを確かめてから承認します。\n承認した記録は、スタッフは直せません。\n管理者は、勤怠管理の「出退勤」で、その日の行を押して直せます（承認済みのまま、直したことが履歴に残ります）。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)approvePunch(r.who,d,name,nextStamp(p,NOW));}
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+n+'日分の勤務の記録を承認しました');},{class:'primary'});
  const pay=button('支払い済みにする',async()=>{const rs=chosen().filter(r=>r.wait||r.ok),n=rs.reduce((a,r)=>a+r.wait+r.ok,0),wait=rs.reduce((a,r)=>a+r.wait,0);
   if(!await confirmPopup('勤務の記録を支払い済みにする',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の勤務（'+n+'日分）を支払い済みにします。',...(wait?['未承認の'+wait+'日分も、承認してから支払い済みにします。']:[]),'まとめて元に戻すことはできません。',...fixLeft('支払い済みに')],
    {tip:'給料を払った後に押します。\nスキマくんからは、給料を払いません。\n支払い済みは、まとめて元に戻せません。\n\n誤りが見つかった時：\n1. 勤怠管理の「出退勤」で、その日の行を押して、記録を直します（承認と支払い済みが外れ、履歴に残ります）。\n2. もう一度承認して、支払い済みにします。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)payPunch(r.who,d,name,nextStamp(p,NOW));}
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+n+'日分を支払い済みにしました');},{class:'primary'});
  approve.disabled=!chosen().some(r=>r.wait);pay.disabled=!chosen().some(r=>r.wait||r.ok);
  const csv=button([icon('file-csv'),' CSV'],()=>exportCsv(list,dates,today,ends),{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力'});
  const lengths=partSwitch(PERIODS,period,v=>{period=v;picked.clear();paint();},'締めの期間');
  const tools=[el('span',{class:'rough-pay-picked',text:picked.size?picked.size+'人を選んでいます':'承認・支払い済みにするスタッフを選んでください'}),approve,pay,
   infoTip('1. 期間の勤務の記録を確かめて、スタッフを選んで「承認」を押します。\n2. 給料を払った後に「支払い済みにする」を押します。\n3. 給与ソフト・会計ソフトに入れる時は「CSV」を押します。\n\n稼働時間に、休憩（払わない時間）は入りません。\n当日欠勤・病欠・無断欠勤の日は、働いた日に入りません（CSVには、「遅刻・欠勤」の列に入り、時間は0で出ます）。\n給与と残業は、事業所の週・月度で数えます。\n休暇は、承認した休暇の日数です（期間の先の日も入ります）。CSVには、休暇の種類と、その日のいつものシフトの時間で出ます。\n\nスキマくんは給料を計算しません。\n給料・税金・年金（super）・残業の割増は、CSVを入れた給与ソフトか、税理士・会計士の方で計算します。\n\nCSVは、1日を勤務の内訳ごとの行に分けて、時間だけを出します（期間の全員）。\n\n1日ごとの出勤・中抜け・戻る・退勤は、勤怠管理の「出退勤」で見ます。\nチップは、となりの「チップ」で見て、渡した印を付けます。','締めの説明')];
  const pick=r=>{const box=el('input',{type:'checkbox','aria-label':nameOf(r.who)+'を選ぶ'});box.checked=picked.has(r.who);box.disabled=!can(r);box.addEventListener('change',()=>{box.checked?picked.add(r.who):picked.delete(r.who);paint();});return box;};
  const gone=w=>!people(name).includes(w);
  const node=el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-pay-table'},
   el('thead',{},el('tr',{},el('th',{scope:'col',class:'rough-pay-no',text:'No.'}),el('th',{scope:'col',class:'is-pick'},all),el('th',{scope:'col',text:'スタッフ'}),el('th',{scope:'col',text:'状態'}),el('th',{scope:'col',class:'is-num',text:'勤務日数'}),el('th',{scope:'col',class:'is-num',text:'稼働時間'}),el('th',{scope:'col',class:'is-num',text:'休憩'}),el('th',{scope:'col',class:'is-num',text:'休暇'}))),
   el('tbody',{},sheets.map(r=>{const [t,c]=STATE_OF(r);
    return el('tr',{},el('td',{class:'rough-pay-no',text:String(staffNo(r.who)??'—')}),el('td',{class:'is-pick'},pick(r)),el('th',{scope:'row'},el('div',{class:'rough-pay-name'},listFace(nameOf(r.who)),clipText(nameOf(r.who)),gone(r.who)?el('span',{class:'rough-shift-tag',text:'削除済み'}):null)),
     el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{class:'is-num',text:r.days?r.days+'日':'—'}),el('td',{class:'is-num',text:r.mins?hoursText(r.mins/60):'—'}),el('td',{class:'is-num',text:r.brk?hoursText(r.brk/60):'—'}),
     el('td',{class:'is-num',text:r.leave?r.leave+'日':'—'}));}).concat(sheets.length?[]:[el('tr',{},el('td',{colspan:'8',class:'rough-bk-linesempty',text:'スタッフがいません。'}))]))));
  const [back,now,next]=stepButtons(move,nowWord());markSteps(rangeBtn,back,next);
  return {heading:rangeBtn,back,next,now,lengths,csv,tools,node};
 }
 return {draw};
}

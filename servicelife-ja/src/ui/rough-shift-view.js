import {el,button,icon} from './elements.js';
import {documentLink} from '../core/local-files.js';
import {toast,roughDialog,field,clipText,confirmPopup,infoTip,money} from './rough-settings-view.js';
import {sampleBookings,teamOf,NOW,heldTimes,tipPayouts,payTips,tipDialog,tipOpen,staffOpens,bookingHref,keepPapers} from './rough-bookings-view.js';
import {shiftState,keepShifts,people,staffInfo,shiftOf,punchOf,ymd,fixPunch,formerStaff,KEEP_YEARS,nameOf,idOf,dayKey,usualWeek,
 PART_KINDS,WORK_KIND,paidMinutes,breakMinutes,piecesOf,approvePunch,payPunch,nextStamp,payOn,PAY_HOW} from './rough-staff.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). 予約一覧 offers only the people working at
// the booked time (rough-staff.js). 管理者権限以上 edits everyone; other staff see only their own row.
// 承認と締め follows Jobber's Timesheets: approve a period's records (locked for the staff; 管理者 still corrects them),
// mark them paid (Confirm Payroll), and write the hours and the tips out as CSV for the payroll or accounting software.
// チップ: the week's bookings each person went to, with their part of the tips (rough-bookings-view.js keeps the tips): what the
// company hands them (渡す額, split as Housecall Pro's Job splits) apart from what they took themself (本人の申告).
const WEEK='日月火水木金土';
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const head=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
const time=s=>s.replace(/^0/,'');
const hoursOf=s=>{if(!s)return 0;const [a,b]=[s.from,s.to].map(t=>{const [h,m]=t.split(':').map(Number);return h*60+m;});return Math.max(0,b-a)/60;};
const hoursText=h=>(Math.round(h*10)/10)+'時間';
const KIND_NAME=Object.fromEntries([['work',WORK_KIND],...PART_KINDS]);
// The person's times on bookings that day (alone or in a team): the booked date, an added date and a 下見 still to come.
const bookingsOf=(who,date)=>sampleBookings().flatMap(b=>heldTimes(b).filter(h=>h.who&&ymd(new Date(h.from))===date&&(teamOf(h.who)||[h.who]).includes(who))
 .map(h=>({b,from:h.from,kind:b.survey&&!b.survey.done&&+new Date(b.survey.at)===h.from?'（下見）':b.at&&+new Date(b.at)===h.from?'':'（追加）'}))).sort((x,y)=>x.from-y.from);
const hm=t=>{const d=new Date(t);return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const mondayOf=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=v;return x;};
const choice=(options,value)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return s;};
const usualOf=(who,date)=>usualWeek(who)[new Date(date+'T12:00').getDay()]||null;

function dayDialog(who,date,redraw){
 const now=shiftOf(who,date),usual=usualOf(who,date);
 const work=choice([['on','出勤'],['off','休み']],now?'on':'off');
 const from=timeInput(now?.from||usual?.from||'09:00'),to=timeInput(now?.to||usual?.to||'18:00');
 const fFrom=field('開始',from,140),fTo=field('終了',to,140),times=el('div',{class:'root-setting-row'},fFrom,fTo);
 const list=bookingsOf(who,date),warn=el('p',{class:'rough-shift-alert',role:'alert'});
 const sync=()=>{times.hidden=work.value==='off';warn.hidden=!(work.value==='off'&&list.length);warn.textContent='！ この日は予約が'+new Set(list.map(x=>x.b)).size+'件あります。予約一覧で割り当てを変えてください。';};
 work.addEventListener('change',sync);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who}),'　'+dayText(date)),field('出勤',work,140),times,warn,
  el('div',{class:'rough-shift-day'},el('h4',{text:'この日の予約'}),list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+'　'+b.service+kind)))):el('p',{text:'この日の予約はありません。'})));
 sync();
 roughDialog('シフトを編集',body,{width:480,saveLabel:'シフトを保存',tip:'この日だけのシフトです。\nいつもの勤務は、名前の横の鉛筆から変えます。\n予約一覧で割り当てる時は、この時間に出勤している人だけを選べます。',onSave(){
  fTo.setError('');
  if(work.value==='on'&&!(from.value&&to.value&&to.value>from.value)){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  const next=work.value==='off'?{off:true}:{from:from.value,to:to.value},same=JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  if(same)delete shiftState.days[dayKey(who,date)];else shiftState.days[dayKey(who,date)]=next;
  keepShifts();redraw();toast(who+'：'+dayText(date)+'のシフトを保存しました');}});
}
function usualDialog(who,redraw){
 const rows=[1,2,3,4,5,6,0].map(i=>{const s=usualWeek(who)[i],box=el('input',{type:'checkbox'});box.checked=!!s;
  const from=timeInput(s?.from||'09:00'),to=timeInput(s?.to||'18:00'),sync=()=>{from.disabled=to.disabled=!box.checked;};box.addEventListener('change',sync);sync();
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),from,el('span',{text:'〜'}),to)};});
 roughDialog('いつもの勤務を編集',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who})),...rows.map(r=>r.node)),{width:480,saveLabel:'いつもの勤務を保存',tip:'毎週くり返す勤務です。\nチェックを外した曜日は、休みになります。\n1日だけ変える時は、表のその日を押します（その日の変更が優先されます）。',onSave(){
  const bad=rows.find(r=>r.box.checked&&!(r.from.value&&r.to.value&&r.to.value>r.from.value));
  if(bad){bad.to.focus();return WEEK[bad.i]+'曜日の終了は、開始より後にしてください。';}
  rows.forEach(r=>{usualWeek(who)[r.i]=r.box.checked?{from:r.from.value,to:r.to.value}:null;});
  keepShifts();redraw();toast(who+'：いつもの勤務を保存しました');}});
}
// 実績: 管理者 corrects a day's start and end (or adds a day not pressed), with the reason; the record is never removed.
const span=p=>p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):'記録なし';
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const partsText=p=>(p?.parts||[]).map(x=>KIND_NAME[x.kind]+' '+time(x.from)+'–'+time(x.to)).join('、');
// One line of the history: a correction (prev → next, why), or the approval taken on or off, or paid.
function historyLine(e){
 const what=e.kind==='approve'?'承認':e.kind==='paid'?'支払い済み':e.kind==='unapprove'?(e.paid?'承認を外す（支払い済みも外す）':'承認を外す')
  :span(e.prev)+' → '+span(e.next)+(partsText(e.prev)!==partsText(e.next)?'・時間の種類を変更':'')+(e.reopen?'・支払い済みと承認が外れる':e.approved?'・承認済みのまま':'')+'（'+e.why+'）';
 return el('li',{},el('span',{class:'rough-shift-at',text:stamp(e.t)}),clipText(e.by+'　'+what));
}
const historyBox=edits=>edits.length?el('div',{class:'rough-shift-day'},el('h4',{text:'履歴'}),el('ul',{},edits.map(historyLine))):null;
// The time types of the day (移動・事務・仕入れ・休憩), one row each; the rest of the day is 勤務.
function partsEditor(parts,startOf){
 const list=el('div',{class:'rough-shift-parts'}),rows=[];
 // A new row starts where the last one ended (else at the start of work), 30 minutes long, as 移動 (the most common).
 const later=t=>{const m=Math.min(+t.slice(0,2)*60+ +t.slice(3,5)+30,23*60+59);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
 const add=x=>{const at=x?.from||[...rows].sort((a,b)=>a.to.value.localeCompare(b.to.value)).at(-1)?.to.value||startOf()||'09:00';
  const kind=choice(PART_KINDS,x?.kind||'drive'),from=timeInput(at),to=timeInput(x?.to||later(at));
  const r={kind,from,to,node:null};r.node=el('div',{class:'rough-shift-part'},kind,from,el('span',{text:'〜'}),to,
   button('×',()=>{rows.splice(rows.indexOf(r),1);r.node.remove();},{class:'rough-icon-button','aria-label':'この行を外す',title:'この行を外す'}));
  rows.push(r);list.append(r.node);return r;};
 (parts||[]).forEach(add);
 const more=button('＋ 追加',()=>add(null).kind.focus(),{class:'rough-side rough-shift-addpart'});
 return {node:el('div',{},list,more),value:()=>rows.map(r=>({kind:r.kind.value,from:r.from.value,to:r.to.value})).sort((a,b)=>a.from.localeCompare(b.from)),first:()=>rows[0]};
}
const PUNCH_TIP='勤務の記録は、打刻の誤りを正す時だけ直します。\n前の記録・直した人・日時・理由は、履歴に残ります。\n勤務の記録は消せません。\n\n・承認済みの記録：管理者が直せます。承認済みのままです。\n・支払い済みの記録：直すと、承認と支払い済みが外れます。もう一度承認して、支払い済みにしてください（Jobberの、消して入れ直すのと同じです）。\n\n時間の種類：\n・移動・事務・仕入れ：働いた時間に入ります。\n・休憩：払わない時間です。働いた時間と金額に入りません。\n・どれにも入らない時間は「勤務」です。\n\nオーストラリアでは、勤務の記録を'+KEEP_YEARS+'年残す決まりです（Fair Work）。\nスタッフを削除しても、記録は残ります。';
function punchDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date);
 const from=timeInput(p?.from||s?.from||'09:00'),to=timeInput(p?p.to:s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：勤務終了を押し忘れたため、本人に確かめて直しました。'});
 const fFrom=field('開始',from,140),fTo=field('終了',to,140),parts=partsEditor(p?.parts,()=>from.value),fParts=field('時間の種類',parts.node,440),fWhy=field('直す理由',why,440);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),lockNote(p),el('div',{class:'root-setting-row'},fFrom,fTo),fParts,fWhy,historyBox(p?.edits||[]));
 roughDialog(p?'勤務の記録を直す':'勤務の記録を足す',body,{width:480,saveLabel:p?'記録を直す':'記録を足す',tip:PUNCH_TIP,onSave(){
  [fFrom,fTo,fParts,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(to.value&&to.value<=from.value){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  if(!to.value&&date<today){fTo.setError('終了を入れてください。');to.focus();return '入力を確認してください。';}
  const list=parts.value(),end=to.value||'23:59';
  const bad=list.findIndex((x,i)=>!(x.from&&x.to&&x.from<x.to)||x.from<from.value||x.to>end||i&&x.from<list[i-1].to);
  if(bad>=0){fParts.setError(list[bad].from&&list[bad].to&&list[bad].from<list[bad].to?'時間の種類は、開始と終了の間に、重ならないように入れてください。':'時間の種類の終了は、開始より後にしてください。');parts.first()?.kind.focus();return '入力を確認してください。';}
  if(p&&p.from===from.value&&p.to===to.value&&partsText(p)===partsText({parts:list})){fFrom.setError('記録が変わっていません。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('直す理由を入れてください。');why.focus();return '入力を確認してください。';}
  fixPunch(who,date,{from:from.value,to:to.value,parts:list},why.value.trim(),me,nextStamp(p,NOW));
  redraw();toast(nameOf(who)+'：'+dayText(date)+'の勤務の記録を'+(p?'直しました':'足しました'));}});
}
// Jobber's banner on an approved entry: 承認済み (corrected, it stays approved) or 支払い済み (corrected, it is taken off).
function lockNote(p){
 if(!p?.ok)return null;
 const text=p.paid?'支払い済み：'+p.paid.by+'（'+stamp(p.paid.t)+'）。直すと、承認と支払い済みが外れます。':'承認済み：'+p.ok.by+'（'+stamp(p.ok.t)+'）。直しても、承認済みのままです。';
 return el('p',{class:'rough-shift-lock'+(p.paid?' is-paid':''),role:'note'},icon('clipboard-check'),text);
}
// The phone app's notifications were off the last time this person opened it.
const muted=who=>{const at=staffInfo(who)?.notify;if(!at)return null;const d=new Date(at+'T12:00');
 return el('span',{class:'rough-shift-muted',title:'最後にアプリを開いた時（'+(d.getMonth()+1)+'/'+d.getDate()+'）、スマホの通知がオフでした','aria-label':'スマホの通知がオフ'},icon('bell'),'オフ');};

// 承認と締め: the pay period (週・2週・月). Fortnights count from a Monday (the sample's; in production the company's
// first pay day), so every fortnight is the same two weeks.
const PERIODS=[['week','週'],['fortnight','2週'],['month','月']];
const FORTNIGHT_FROM='2026-01-05';
function periodOf(kind,base){
 if(kind==='month')return [new Date(base.getFullYear(),base.getMonth(),1,12),new Date(base.getFullYear(),base.getMonth()+1,0,12)];
 const a=mondayOf(base);
 if(kind==='fortnight'&&Math.round((a-new Date(FORTNIGHT_FROM+'T12:00'))/(7*864e5))%2)a.setDate(a.getDate()-7);
 const b=new Date(a);b.setDate(b.getDate()+(kind==='fortnight'?13:6));return [a,b];
}
// One person's part of each tip on the dates ('YYYY-MM-DD'), up to today (tips are kept by name): kind 'company' (渡す額) or
// 'own' (本人の申告), as tipPayouts gives them.
const tipsFor=(who,dates,today)=>{const name=nameOf(who),to=dates.at(-1)<today?dates.at(-1):today;return dates[0]>to?[]:tipPayouts(dates[0],to).filter(x=>x.who===name);};
const tipSum=(list,kind)=>list.reduce((n,x)=>n+(x.kind===kind?x.sum:0),0);
const datesOf=([a,b])=>{const out=[];for(const d=new Date(a);d<=b;d.setDate(d.getDate()+1))out.push(ymd(d));return out;};
const money2=n=>(Math.round(n*100)/100).toFixed(2);
// A day's pay: 時給 × the hours (breaks not paid), 日当 for a day worked; 月給 is not counted by the day (null).
const dayPay=(pay,m)=>!pay?0:pay.how==='hour'?m/60*pay.rate:pay.how==='day'?pay.rate:null;
// One person's period: the finished records up to today, their hours and pay, and where they are.
function sheetOf(who,dates,today){
 const tips=tipsFor(who,dates,today);
 const r={who,days:0,mins:0,brk:0,amount:0,monthly:false,wait:0,ok:0,paid:0,open:0,tipPay:tipSum(tips,'company'),tipOwn:tipSum(tips,'own'),tipDue:tips.filter(x=>x.kind==='company'&&!x.paid).length};
 for(const d of dates){if(d>today)break;const p=punchOf(who,d);if(!p)continue;if(!p.to){r.open++;continue;}
  const m=paidMinutes(p),x=dayPay(payOn(who,d),m);r.days++;r.mins+=m;r.brk+=breakMinutes(p);if(x==null)r.monthly=true;else r.amount+=x;
  if(p.paid)r.paid++;else if(p.ok)r.ok++;else r.wait++;}
 return r;
}
const STATE_OF=r=>r.wait?['未承認','orange']:r.ok?['承認済み','green']:r.paid?['支払い済み','grey']:r.open?['勤務中','grey']:r.tipDue?['チップのみ','grey']:['記録なし','grey'];
const csvCell=v=>{const s=String(v??''),t=/^[=+@\-\t\r]/.test(s)?"'"+s:s;return /[",\n\r]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;};
// CSV for the payroll or accounting software (Jobber's Timesheets report): one line per piece of a day, each with its time type.
function exportCsv(list,dates,today,range){
 const heads=['スタッフ番号','スタッフ','日付','種類','開始','終了','時間','払い方','単価','金額','状態','受付番号','受け取り方法'],lines=[heads];
 for(const who of list)for(const d of dates){if(d>today)break;const p=punchOf(who,d);if(!p?.to)continue;
  const pay=payOn(who,d),st=p.paid?'支払い済み':p.ok?'承認済み':'未承認';let dayDone=false;
  for(const x of piecesOf(p)){const m=(+x.to.slice(0,2)*60+ +x.to.slice(3))-(+x.from.slice(0,2)*60+ +x.from.slice(3)),unpaid=x.kind==='break';
   const amount=!pay||unpaid?(unpaid?'0.00':''):pay.how==='hour'?money2(m/60*pay.rate):pay.how==='day'&&!dayDone?(dayDone=true,money2(pay.rate)):'';
   lines.push([idOf(who),nameOf(who),d,KIND_NAME[x.kind]+(unpaid?'（払わない）':''),x.from,x.to,(m/60).toFixed(2),pay?PAY_HOW[pay.how]:'',pay?money2(pay.rate):'',amount,st,'','']);}}
 // The tips after the hours, one line for each person's part: 渡す額 (the company's, paid with the wages) apart from
 // 本人の受け取り・申告 (taken by the person themself; not paid by the company, for the payroll's papers).
 for(const who of list)for(const x of tipsFor(who,dates,today))lines.push([idOf(who),nameOf(who),x.day,x.kind==='own'?'チップ（本人の受け取り・申告）':'チップ（渡す額）','','','','','',money2(x.sum),x.kind==='own'?'申告':x.paid?'支払い済み':'未払い',x.no,x.how]);
 if(lines.length<2){toast('この期間に、書き出す勤務の記録はありません');return;}
 const blob=new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
 const a=documentLink(el('a',{download:'勤怠_'+range[0]+'_'+range[1]+'.csv'}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast((lines.length-1)+'行をCSVに書き出しました');
}
const whoText=list=>list.length===1?nameOf(list[0]):nameOf(list[0])+'ほか'+(list.length-1)+'人';

export function roughShiftView(name='',role='company_admin'){
 const admin=role==='company_admin';
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 let monday=mondayOf(NOW),mode='plan',period='week',base=new Date(NOW);const picked=new Set();
 const label=el('strong',{class:'rough-shift-range'}),grid=el('div',{class:'table-scroll'}),bar=el('div',{class:'rough-shift-bar'}),tools=el('div',{class:'rough-shift-tools'});
 const move=n=>{if(mode==='close'){picked.clear();if(n===0)base=new Date(NOW);else if(period==='month')base=new Date(base.getFullYear(),base.getMonth()+n,1,12);else base.setDate(base.getDate()+n*(period==='week'?7:14));}
  else if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);paint();};
 // 予定 (the shifts), 実績 (勤務開始・勤務終了 pressed on the dashboard), or 承認と締め (管理者 only), one at a time.
 const modes=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'表示'});
 // Staff other than 管理者 see only their own row and cannot change it.
 function paint(){
  const today=ymd(new Date(NOW)),close=admin&&mode==='close';
  modes.replaceChildren(...[['plan','予定'],['done','実績'],['tips','チップ'],...(admin?[['close','承認と締め']]:[])].map(([v,l])=>button(l,()=>{mode=v;picked.clear();paint();},{class:'rough-dash-tab'+(v===mode?' is-on':''),role:'tab','aria-selected':String(v===mode)})));
  const kinds=close?el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'期間'},PERIODS.map(([v,l])=>button(l,()=>{period=v;picked.clear();paint();},{class:'rough-dash-tab'+(v===period?' is-on':''),role:'tab','aria-selected':String(v===period)}))):null;
  const unit=close?{week:'週',fortnight:'2週',month:'月'}[period]:'週',now=close?{week:'今週',fortnight:'今の2週',month:'今月'}[period]:'今週';
  bar.replaceChildren(...(kinds?[kinds]:[]),button('‹ 前の'+unit,()=>move(-1),{class:'rough-side'}),button(now,()=>move(0),{class:'rough-side'}),button('次の'+unit+' ›',()=>move(1),{class:'rough-side'}),label,modes);
  if(close)return paintClose(today);
  tools.replaceChildren();
  const days=[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);});
  if(mode==='tips')return paintTips(days,today);
  // 実績 also shows the people removed from the staff list who worked that week (their records stay).
  const gone=admin&&mode==='done'?formerStaff().filter(n=>days.some(d=>punchOf(n,d))):[];
  const rows=()=>admin?[...people(name),...gone]:[name];
  label.textContent=dayText(days[0])+' 〜 '+dayText(days[6]);
  const actual=(who,date)=>{const p=punchOf(who,date),s=shiftOf(who,date);
   const text=p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):date>today||!s?'—':'記録なし',cls='rough-shift-cell'+(p?'':' is-off')+(!p&&s&&date<=today?' is-missing':'')+(p?.edits?.some(e=>!e.kind)?' is-changed':'')+(p?.paid?' is-paid':p?.ok?' is-approved':'');
   const aria=nameOf(who)+' '+dayText(date)+'の勤務の記録：'+text+(p?.paid?'（支払い済み）':p?.ok?'（承認済み）':'');
   return el('td',{class:date===today?'is-today':''},admin&&date<=today?button(text,()=>punchDialog(who,date,today,name,paint),{class:cls,'aria-label':aria}):el('span',{class:cls+' is-view','aria-label':aria,text}));};
  const hoursDone=who=>days.reduce((n,d)=>n+paidMinutes(punchOf(who,d))/60,0);
  const cell=(who,date)=>{if(mode==='done')return actual(who,date);const s=shiftOf(who,date),busy=bookingsOf(who,date).length,changed=!!shiftState.days[dayKey(who,date)];
   const text=s?time(s.from)+'–'+time(s.to):busy?'！ 予約あり':'休み',cls='rough-shift-cell'+(s?'':busy?' is-alert':' is-off')+(changed?' is-changed':''),aria=who+' '+dayText(date)+'：'+(s?text:busy?'休み（予約あり）':'休み');
   return el('td',{class:date===today?'is-today':''},admin?button(text,()=>dayDialog(who,date,paint),{class:cls,'aria-label':aria}):el('span',{class:cls+' is-view','aria-label':aria,text}));};
  const nameCell=who=>gone.includes(who)?el('div',{class:'rough-shift-name'},clipText(nameOf(who)),el('span',{class:'rough-shift-tag',text:'削除済み'})):el('div',{class:'rough-shift-name'},clipText(who),staffInfo(who)?.field===false?el('span',{class:'rough-shift-tag',text:'事務'}):null,muted(who),
   admin?button(icon('edit'),()=>usualDialog(who,paint),{class:'rough-icon-button','aria-label':who+'のいつもの勤務を編集',title:'いつもの勤務を編集'}):null);
  grid.replaceChildren(el('table',{class:'booking-table rough-shift-table'},
   el('thead',{},el('tr',{},el('th',{scope:'col',text:'スタッフ'}),...days.map(d=>el('th',{scope:'col',class:d===today?'is-today':'',text:head(d)})),el('th',{scope:'col',class:'is-num',text:'週の合計'}))),
   el('tbody',{},rows().map(who=>el('tr',{},el('th',{scope:'row'},nameCell(who)),
     ...days.map(d=>cell(who,d)),el('td',{class:'is-num',text:hoursText(mode==='done'?hoursDone(who):days.reduce((n,d)=>n+hoursOf(shiftOf(who,d)),0))})))),
   rows().length<2?'':el('tfoot',{},el('tr',{},el('th',{scope:'row',text:'出勤の人数'}),...days.map(d=>el('td',{class:d===today?'is-today':'',text:rows().filter(w=>mode==='done'?punchOf(w,d):shiftOf(w,d)).length+'人'})),el('td',{})))));
 }
 // チップ: the week's bookings whose work has started (staff: those they went to), with the tips on each (staff: their part):
 // 渡す額 (the company's, split among the people) apart from 申告 (taken by the person themself), and 記録 on each row.
 function paintTips(days,today){
  label.textContent=dayText(days[0])+' 〜 '+dayText(days[6]);
  const list=sampleBookings().filter(b=>tipOpen(b)&&days.includes(b.at.slice(0,10))&&(admin||staffOpens(b,name))).sort((x,y)=>+new Date(x.at)-+new Date(y.at));
  const parts=tipPayouts().filter(x=>admin||x.who===name),partOf=(b,kind)=>parts.reduce((n,x)=>n+(x.b===b&&x.kind===kind?x.sum:0),0);
  const done=()=>{keepPapers();paint();};
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:'受け取ったチップは、その予約の＋から記録します。'}),infoTip('お客様から受け取ったチップです。売上とは分けて数えます。\n\n・渡すチップ：業者が受け取ったチップ（決済リンク・店頭のカード・業者が預かった現金）を、担当のスタッフに分けた額です。給料と一緒に渡します。\n・申告チップ：スタッフが直接受け取ったチップです。本人のもので、記録は任意です。\n\n'+(admin?'金額は、その予約のチップの合計です。\n分け方は、予約の「受け取り」のチップの鉛筆から直せます。\n':'金額は、あなたの分です。\n')+'「承認と締め」の表とCSVに、スタッフごとに分けて出ます。','チップの説明'));
  const sumOf=kind=>list.reduce((n,b)=>n+partOf(b,kind),0),cash=v=>v>0.004?money(v):'—';
  grid.replaceChildren(el('table',{class:'booking-table rough-shift-close rough-shift-tips'},
   el('thead',{},el('tr',{},el('th',{scope:'col',text:'予約日時'}),el('th',{scope:'col',text:'受付番号'}),el('th',{scope:'col',class:'is-num',text:'渡すチップ'}),el('th',{scope:'col',class:'is-num',text:'申告チップ'}),el('th',{scope:'col',class:'is-pick'}),el('th',{scope:'col',text:'担当'}),el('th',{scope:'col',text:'お客様'}))),
   el('tbody',{},list.length?list.map(b=>el('tr',{},el('td',{text:head(b.at.slice(0,10))+' '+time(b.at.slice(11,16))}),el('td',{},admin?el('a',{href:bookingHref(b.no),text:b.no}):el('span',{text:b.no})),
    el('td',{class:'is-num',text:cash(partOf(b,'company'))}),el('td',{class:'is-num',text:cash(partOf(b,'own'))}),el('td',{class:'is-pick'},button(icon('plus'),()=>tipDialog(b,name,admin,done),{class:'rough-icon-button','aria-label':'受付番号 '+b.no+'のチップを記録',title:'チップを記録'})),
    el('td',{},clipText(b.staff)),el('td',{},clipText(b.name+' 様')))):[el('tr',{},el('td',{colspan:'7',class:'rough-bk-linesempty',text:'この週に、チップを記録できる予約はありません。'}))]),
   list.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:'2',text:'週の合計'}),el('td',{class:'is-num',text:cash(sumOf('company'))}),el('td',{class:'is-num',text:cash(sumOf('own'))}),el('td',{colspan:'3'}))):''));
 }
 // Jobber's Approve Timesheets and Confirm Payroll on one table: tick the staff, then 承認 or 支払い済みにする.
 function paintClose(today){
  const range=periodOf(period,base),dates=datesOf(range),ends=[dates[0],dates.at(-1)];
  label.textContent=dayText(ends[0])+' 〜 '+dayText(ends[1]);
  const list=[...people(name),...formerStaff().filter(id=>dates.some(d=>punchOf(id,d)))];
  const sheets=list.map(w=>sheetOf(w,dates,today)),can=r=>r.days>0||r.tipDue>0;
  for(const w of [...picked])if(!sheets.some(r=>r.who===w&&can(r)))picked.delete(w);
  const chosen=()=>sheets.filter(r=>picked.has(r.who));
  const all=el('input',{type:'checkbox','aria-label':'すべて選ぶ'});all.checked=sheets.some(can)&&sheets.filter(can).every(r=>picked.has(r.who));all.disabled=!sheets.some(can);
  all.addEventListener('change',()=>{sheets.filter(can).forEach(r=>all.checked?picked.add(r.who):picked.delete(r.who));paint();});
  const rangeText=dayText(ends[0])+'〜'+dayText(ends[1]);
  const approve=button('承認',async()=>{const rs=chosen().filter(r=>r.wait),n=rs.reduce((a,r)=>a+r.wait,0),open=chosen().some(r=>r.open);
   if(!await confirmPopup('承認の確認',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の勤務の記録（'+n+'日分）を承認します。','承認した記録は、管理者だけが直せます。',...(open?['勤務中の記録は、勤務が終わってから承認します。']:[])],
    {go:true,tip:'記録が正しいことを確かめてから承認します。\n承認した記録は、スタッフは直せません。\n管理者は、実績のその日を押して直せます（承認済みのまま、直したことが履歴に残ります）。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)approvePunch(r.who,d,name,nextStamp(p,NOW));}
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+n+'日分の勤務の記録を承認しました');},{class:'primary'});
  const pay=button('支払い済みにする',async()=>{const rs=chosen().filter(r=>r.wait||r.ok||r.tipDue),n=rs.reduce((a,r)=>a+r.wait+r.ok,0),wait=rs.reduce((a,r)=>a+r.wait,0),tip=rs.reduce((a,r)=>a+(r.tipDue?r.tipPay:0),0);
   if(!await confirmPopup('支払い済みの確認',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の'+(n?'勤務（'+n+'日分）':'')+(n&&tip?'と':'')+(tip?'チップ（渡す額 '+money(tip)+'）':'')+'を支払い済みにします。',...(wait?['未承認の'+wait+'日分も、承認してから支払い済みにします。']:[]),...(tip?['チップの分け方は、この後は変えられません。']:[]),'まとめて元に戻すことはできません。'],
    {tip:'給料を払った後に押します。\nスキマくんからは、給料を払いません。\n支払い済みは、まとめて元に戻せません。\n\n誤りが見つかった時：\n1. 実績のその日を押して、記録を直します（承認と支払い済みが外れ、履歴に残ります）。\n2. もう一度承認して、支払い済みにします。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)payPunch(r.who,d,name,nextStamp(p,NOW));}
   payTips(rs.map(r=>nameOf(r.who)),ends[0],ends[1]<today?ends[1]:today,name,NOW);
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+(n?n+'日分':'チップ')+'を支払い済みにしました');},{class:'primary'});
  approve.disabled=!chosen().some(r=>r.wait);pay.disabled=!chosen().some(r=>r.wait||r.ok||r.tipDue);
  const csv=button('CSVを出力',()=>exportCsv(list,dates,today,ends),{class:'rough-side'});
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:picked.size?picked.size+'人を選んでいます':'承認・支払い済みにするスタッフを選んでください'}),approve,pay,csv,
   infoTip('Jobberと同じ流れです。\n1. 期間の勤務の記録を確かめて、スタッフを選んで「承認」を押します。\n2. 給料を払った後に「支払い済みにする」を押します。\n3. 給与ソフト・会計ソフトに入れる時は「CSVを出力」を押します。\n\n働いた時間に、休憩（払わない時間）は入りません。\n金額は、時給は時間×時給、日当は勤務した日の数です。月給は、日ごとには数えません（—）。\n期間の途中で給与を変えた時は、その日からの給与で数えます。\n\nCSVは、1日を時間の種類ごとの行に分けて出します（期間の全員）。\n\nチップは2つに分けます。\n・渡すチップ：業者が受け取ったチップを分けた額です。支払い済みにすると、分け方が固まります。\n・申告チップ：スタッフが直接受け取ったチップです。業者は払いません。給与の書類で使う時のために出します。','承認と締めの説明'));
  const pick=r=>{const box=el('input',{type:'checkbox','aria-label':nameOf(r.who)+'を選ぶ'});box.checked=picked.has(r.who);box.disabled=!can(r);box.addEventListener('change',()=>{box.checked?picked.add(r.who):picked.delete(r.who);paint();});return box;};
  const gone=w=>!people(name).includes(w);
  grid.replaceChildren(el('table',{class:'booking-table rough-shift-close'},
   el('thead',{},el('tr',{},el('th',{scope:'col',class:'is-pick'},all),el('th',{scope:'col',text:'スタッフ'}),el('th',{scope:'col',text:'状態'}),el('th',{scope:'col',class:'is-num',text:'勤務日数'}),el('th',{scope:'col',class:'is-num',text:'働いた時間'}),el('th',{scope:'col',class:'is-num',text:'休憩'}),el('th',{scope:'col',text:'払い方'}),el('th',{scope:'col',class:'is-num',text:'単価'}),el('th',{scope:'col',class:'is-num',text:'金額'}),el('th',{scope:'col',class:'is-num',text:'渡すチップ'}),el('th',{scope:'col',class:'is-num',text:'申告チップ'}))),
   el('tbody',{},sheets.map(r=>{const [t,c]=STATE_OF(r),p=payOn(r.who,ends[1]<today?ends[1]:today);
    return el('tr',{},el('td',{class:'is-pick'},pick(r)),el('th',{scope:'row'},el('div',{class:'rough-shift-name'},clipText(nameOf(r.who)),gone(r.who)?el('span',{class:'rough-shift-tag',text:'削除済み'}):null)),
     el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{class:'is-num',text:r.days?r.days+'日':'—'}),el('td',{class:'is-num',text:r.days?hoursText(r.mins/60):'—'}),el('td',{class:'is-num',text:r.brk?hoursText(r.brk/60):'—'}),
     el('td',{text:p?PAY_HOW[p.how]:'—'}),el('td',{class:'is-num',text:p?money(p.rate):'—'}),el('td',{class:'is-num',text:!r.days||r.monthly&&!r.amount?'—':money(r.amount)}),el('td',{class:'is-num',text:r.tipPay>0.004?money(r.tipPay):'—'}),el('td',{class:'is-num',text:r.tipOwn>0.004?money(r.tipOwn):'—'}));}))));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：勤怠'}),admin?null:el('span',{text:'自分の勤務だけが出ます。変える時は管理者に伝えます。'})),bar,tools,grid);
 paint();
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);addEventListener('rough-shifts',onChange);
 return {title:'勤怠',titleIcon:'calendar-alt',node,mount(){},dispose(){removeEventListener('vendor-settings',onChange);removeEventListener('rough-shifts',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

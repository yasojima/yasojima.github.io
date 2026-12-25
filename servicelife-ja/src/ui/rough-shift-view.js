import {headInfo} from './rough-head.js';
import {partSwitch} from './rough-part-switch.js';
import {searchBox} from './rough-search.js';
import {pickBox} from './rough-pick.js';
import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {dateBox,timeBox,followDay} from './rough-date.js';
import {toast,roughDialog,saveFace,field,clipText,confirmPopup,askLeave,infoTip,withTip} from './rough-settings-view.js';
import {NOW,bookingHref,awayBookings,openMenu,listWhen,staffOpens} from './rough-bookings-view.js';
import {opensBookings,workHref} from './rough-chores.js';
import {shiftState,keepShifts,people,staffInfo,shiftOf,punchOf,ymd,fixPunch,workday,KEEP_YEARS,nameOf,idOf,dayKey,usualWeek,soloStaff,staffAvatar,staffColor,
 PART_KINDS,WORK_KIND,JOB_KIND,UNPAID_KIND,kindLabel,partName,hourlyCostOn,timerFloor,punch,runOf,paidMinutes,breakMinutes,piecesOf,nextStamp,staffNo,payPeriodOf,
 wall,plus24,overnightTo,isOvernight,isNight,nightOf} from './rough-staff.js';
import {bookingsOf,timerNow,timerControls,nowHM,todayOf} from './rough-timers.js';
import {listFace} from './rough-face.js';
import {formerPeople,closedDay,inShift,ownDay,leaveIdOn,leavesOver,defaultShift,baseShift,patternOf,planOn,decidedOn,STAFF,markOf,markText,setMark,MARK_NAME} from './rough-staff.js';
import {submitOn,openPeriod,inOpen,undecided,wishOf,handedOn,wishedOff,notYet,subOf,stateOf,STATE,handIn,decide,datesIn,isLate,closeText,missing,askedToSubmit,submittedCount,periodShort,
 asks,askOn,askDates,askWork,askById,LEAVE_KINDS,leaveKind,fixAsks,fixAskOn,plannedShift,cameShift,groupOn,waitingAsks,ASK_TYPES,ASK_STATE} from './rough-shift-submit.js';
import {groups,groupById,groupEver,groupsEver,groupOffOn,groupIdAt,onShifts} from './rough-groups.js';
import {countBox} from './rough-count.js';
import {goalOn,baseGoal,goalChanged,setGoal,goalState,weekGoals,setWeekGoals} from './rough-goals.js';
import {trendOf,trendAll} from './rough-attendance.js';
import {patternNeedsOk,submits,setSubmits,patternAsks,patternAskOf,askPattern} from './rough-shift-rules.js';
import {adjustOn,adjustOfAsk,adjustBy,adjustHref,canAdjust,askAdjust,endAdjust,dayRef,seeAdjust,adjustRef} from './rough-adjust.js';
import {KIOSK_WORD,DAKOKU,photoButton,punchState,punchNow,PUNCH_DONE} from './rough-kiosk.js';
import {dakokuLink} from './dakoku-app.js';
import {pickPeriod} from './rough-day-picker.js';
import {earlyMin,awaysOf} from './rough-early.js';
import {beforeMin,overMin,gapFrom,lengthText} from './rough-gap.js';
import {switchGroup,stepButtons,periodHeading} from './rough-topbar.js';
import {boardDay,dayLine,besideCell,SHORT} from './rough-shift-board.js';
import {shiftCell} from './rough-shift-cell.js';
import {submitsPanel} from './rough-shift-submits.js';
import {logRows,logOn,logTable} from './rough-attendance-log.js';
import {csvButton} from './rough-csv.js';
import {csvItems} from './rough-shift-csv.js';
import {listPager} from './rough-pager.js';
import {WEEK,pad,dayText,head,md,time,toMin,hoursOf,hoursText,pieceName,hm,mondayOf,datesOf,leaveOn,formerWith} from './rough-shift-days.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). 予約一覧 offers only the people working at
// the booked time (rough-staff.js). 管理者権限以上 edits everyone; other staff see only their own row.
// 休暇の申請 follows Deputy's leave and Connecteam's time off (Jobber has none): a person asks for days off, 管理者 approves
// or declines (取り消し); an approved day is off (休み), so 予約一覧 no longer offers the person then. The asks and シフトの提出
// are on a page of their own (申請, as When I Work's Time Off Requests and Homebase's Team › Time Off › Requests), reached from
// the tab or from the numbers above the week (2026-12-13 本人: the week stays as tall as the staff list).
// The pay period's 締め (承認・支払い済み・CSV) and the tips are in 集計レポート (rough-payroll.js; 2026-12-16 本人「勤怠はあくまでも
// シフトとか…そこの必要な情報だけをピックアップさせて、集計の方で関連付け」).
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=wall(v||'');return x;};
// 夜勤 (2026-12-21 本人): an end before the start is the next day's, kept past 24:00 (rough-staff.js). The end's label says 「翌日 12/11（金）」 and the
// line under the times how long it is and which day it counts on, so the 5:00 typed is read as the next morning.
// The period in the row's heading (2026-12-22 本人 v3: 記号を減らす): 12/7〜12/13, 12/1〜12/31, one day 12/7 月. 勤怠管理 only; the other
// screens keep periodTitle (rough-period.js).
const shiftTitle=(from,to)=>{const md=d=>{const x=new Date(d+'T12:00');return (x.getMonth()+1)+'/'+x.getDate();};
 return from===to?md(from)+'\u00a0'+'日月火水木金土'[new Date(from+'T12:00').getDay()]:md(from)+'〜'+md(to);};
// The row's small drawn marks (Jobber's timesheets: ⌄ and ← →), one stroke in the ink of the words.
const SHIFT_MARKS={dn:'<svg width="10" height="6" viewBox="0 0 10 6"><path d="m1 1 4 4 4-4"/></svg>',
 l:'<svg width="13" height="12" viewBox="0 0 13 12"><path d="M12 6H1.5M6.5 1 1.5 6l5 5"/></svg>',r:'<svg width="13" height="12" viewBox="0 0 13 12"><path d="M1 6h10.5M6.5 1l5 5-5 5"/></svg>'};
const shiftMark=k=>{const s=el('span',{class:'rough-shift-mark','aria-hidden':'true'});s.innerHTML=SHIFT_MARKS[k];return s;};
// A pulldown of the second row as a round label (v2, Jobber's 「Group | All staff」): its word, a thin line, then the choice.
const shiftPill=(node,word)=>{node.classList.add('rough-shift-pill');node.prepend(el('span',{class:'rough-shift-pilllab',text:word}),el('i',{class:'rough-shift-pillsep','aria-hidden':'true'}));return node;};
// 週・月度 (日・3か月 on the others) in one grey switch at the row's right end (v2), every choice as wide as the widest.
const spanSwitch=(list,now,set)=>partSwitch(list,now,set,'表示する期間');
const LONG_MIN=16*60;
const nextOf=date=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+1);return ymd(d);};
const lenWords=m=>Math.floor(m/60)+'時間'+(m%60?m%60+'分':'');
const lenOf=(from,to)=>toMin(overnightTo(from,to))-toMin(from);
// up: the start as kept, past 24:00 when it is the next morning's (nightStart).
function nightHint(fTo,from,to,date,up=t=>t){
 const tag=el('span',{class:'rough-shift-nexttag',hidden:true}),line=el('p',{class:'rough-shift-nightline',hidden:true});
 fTo.querySelector('label')?.append(tag);
 const sync=()=>{const next=up(from.value)>='24:00',on=!!(from.value&&to.value&&(next||to.value<from.value));tag.hidden=line.hidden=!on;
  if(on){tag.textContent=date?'翌日 '+head(nextOf(date)):'翌日';line.textContent=lenWords(lenOf(from.value,to.value))+(date?'（'+(next?'開始も翌日です。':'')+dayText(date).replace(/（.）$/,'')+'の勤務に入ります）':'（始めた日の勤務に入ります）');}};
 for(const x of [from,to])x.addEventListener('input',sync),x.addEventListener('change',sync);sync();
 return {line,sync};
}
// A record's times as typed, kept on the day the work began: on a night shift, a start in the small hours (someone late for it, 打刻くん's
// nightOf) is the next morning's, and so is its end.
const nightStart=(who,date,t)=>t&&(punchOf(who,date)?.from>='24:00'&&t<'12:00'||nightOf(who,date,t))?plus24(t):t;
const nightEnd=(start,from,to)=>to&&start>='24:00'?plus24(overnightTo(from,to)):overnightTo(from,to);
// A shift over 16 hours (9:00〜8:00) is asked about once before it is saved, as a slip of the keys is likelier than such a day.
const okLong=async list=>{const long=list.filter(([f,t])=>f&&t&&t!==f&&lenOf(f,t)>LONG_MIN);if(!long.length)return true;
 return confirmPopup('長い勤務を保存',[...long.map(([f,t,d])=>(d?d+'：':'')+time(f)+'〜'+(t<f?'翌日 ':'')+time(t)+'（'+lenWords(lenOf(f,t))+'）'),'16時間を超えています。このまま保存しますか？'],{go:true});};
// A night shift may not run into the next day's shift, nor a shift start before the night before has ended.
// of: what the days are read by; word: what the next day's is called (the records of 出退勤: punchOf, 記録).
function clashNight(who,date,s,of=plannedShift,word='シフト'){
 if(!s)return '';const next=of(who,nextOf(date)),d=new Date(date+'T12:00');d.setDate(d.getDate()-1);const prev=of(who,ymd(d));
 if(isOvernight(s)&&next&&plus24(next.from)<s.to)return '翌日 '+dayText(nextOf(date))+'の'+word+' '+time(next.from)+'–'+(next.to?time(next.to):'勤務中')+' と重なっています。';
 if(isOvernight(prev)&&plus24(s.from)<prev.to)return '前の日 '+dayText(ymd(d))+'の夜勤 '+time(prev.from)+'–'+time(prev.to)+' と重なっています。';
 return '';}
// A day's record as typed (打刻の修正 of 管理者 and of the person): no time that has not come yet, nor one another day's record holds already.
// [the field, the words], or null.
const recordStop=(who,date,from,to)=>notYet(date,from)?['from',NOT_YET]:notYet(date,to)?['to',NOT_YET]:(c=>c?['to',c]:null)(clashNight(who,date,{from,to},punchOf,'記録'));
const NOT_YET='まだ来ていない時刻です。';
const choice=(options,value,short)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return sw(s,short);};
// The days of a 休暇 in a narrow window: a line may break between the two days, not inside one.
const askDays=a=>askDates(a).split(/(?<=〜)/).flatMap((t,i)=>[...(i?[el('wbr')]:[]),el('span',{class:'rough-shift-days',text:t})]);
const between=(from,to)=>datesOf([new Date(from+'T12:00'),new Date(to+'T12:00')]);

// A waiting leave: the bookings to be given to someone else once it is approved, one count for the list and the approval. An answered one: those still to do.
const askBooked=a=>a.state==='wait'?newAway(()=>{a.state='ok';},()=>{a.state='wait';}):new Set(between(a.from,a.to).flatMap(d=>bookingsOf(a.who,d).map(x=>x.b)).filter(b=>b.status!=='done')).size;
// The bookings a change in 勤怠 would leave with someone off or late (予約一覧's 担当の変更が必要): the change is tried, counted
// and put back, so this counts as 予約一覧, the dashboard and the bell will (teams, a one-person business, a late start).
// change is run and put back; undo: what it changed outside those kept here (an ask).
function newAwayList(change,undo=()=>{}){
 // Each person away on each time of a booking, with why: a booking counts when someone on it is newly away (or for a new reason).
 const keys=()=>awayBookings().flatMap(x=>x.away.map(y=>[x.b.no,x.t,x.part,y.name,y.kind,y.min||0].join('|')));
 const was=new Set(keys()),keep=JSON.stringify({days:shiftState.days,marks:shiftState.marks||{},usual:shiftState.usual,pattern:shiftState.pattern||{}});
 change();const fresh=new Set(keys().filter(k=>!was.has(k)).map(k=>k.split('|')[0])),list=awayBookings().filter((x,i,all)=>fresh.has(x.b.no)&&all.findIndex(y=>y.b===x.b)===i).sort((x,y)=>x.t-y.t);
 Object.assign(shiftState,JSON.parse(keep));undo();return list;
}
const newAway=(change,undo)=>newAwayList(change,undo).length;
// Said once, before the change is saved (2026-12-13 本人: 勤怠 does not stop it; the booking is changed on 予約一覧 by hand).
const AWAY_TIP='今は、働けなくなる時間に、予約が割り当てられています。\n保存しても、予約の担当は変わりません。\n\n① 受付番号を押します（この変更も保存されます）。\n② 開いた予約で、担当を替えます。\n\n担当を替えると、「担当の変更が必要」の知らせが消えます。\n後で替える時は、通知（ベル）かダッシュボードで、その知らせを押します。';
// A one-person business has no one else to give the booking to: its date is changed.
const AWAY_TIP_SOLO='今は、働けなくなる時間に、予約が入っています。\n保存しても、予約日時は変わりません。\n\n① 受付番号を押します（この変更も保存されます）。\n② 開いた予約で、日時を変えます。\n\n日時を変えると、「予約日時の変更が必要」の知らせが消えます。\n後で変える時は、通知（ベル）かダッシュボードで、その知らせを押します。';
// The bookings stand in it as on the day's window (the time and the name, the number under them): a number saves the change and opens the booking on the card where the person is
// changed (2026-12-19 本人「必要なところを抽出して、もうすぐいける」). The answer is false, true, or {go} (where to, once saved).
const awayRow=(x,no)=>el('li',{class:'is-booking'},el('span',{class:'rough-shift-at'},listWhen(ymd(new Date(x.t))+'T'+hm(x.t).padStart(5,'0'))),clipText(x.b.name+(x.part==='survey'?'（下見）':x.part==='extra'?'（追加）':'')),no);
async function okAway(list,extra=[]){
 if(!list.length)return true;
 let go='';const rows=list.map(x=>awayRow(x,
  el('a',{href:bookingHref(x.b.no,x.step),text:x.b.no,'aria-label':'保存して、受付番号 '+x.b.no+' の割り当てを開く',onclick:e=>{e.preventDefault();go=bookingHref(x.b.no,x.step);e.currentTarget.closest('dialog').querySelector('.rough-yes').click();}})));
 const ok=await confirmPopup('割り当て済みの予約が'+list.length+'件あります',[...extra,soloStaff()?'受付番号を押すと、予約の詳細をご確認いただけます。':'受付番号を押すと、割り当てられている詳細をご確認いただけます。'],
  {go:true,tip:soloStaff()?AWAY_TIP_SOLO:AWAY_TIP,extra:el('div',{class:'rough-shift-day rough-away-list'},el('ul',list.length>4?{class:'is-long',tabindex:'0','aria-label':'割り当て済みの予約'}:{},rows))});
 return ok&&go?{go}:ok;
}
// After the window that saved is closed, so leaving the screen asks nothing.
const goAfter=ok=>{if(ok?.go)setTimeout(()=>{closeAll();location.hash=ok.go;},0);};
// An ask approved, in the words of 削除の確認 (2026-12-19 本人「本当に承認しますか？承認すると元に戻せません」), with the bookings it leaves
// without the person (n). There is no way to take an approval back; the days after it are changed on the table.
const okApprove=(what,tip,list=[],extra=[])=>{const n=list.length;return confirmPopup('申請を承認',[what+'を、本当に承認しますか？','承認すると元に戻せません。',...extra,...(n?['この期間に割り当て済みの予約が'+n+'件あります。',soloStaff()?'予約一覧で予約日時を変えてください。':'予約一覧で担当を替えてください。']:[])],
 {tip,extra:n?el('div',{class:'rough-shift-day rough-away-list'},el('ul',n>4?{class:'is-long',tabindex:'0','aria-label':'割り当て済みの予約'}:{},list.map(x=>awayRow(x,el('span',{class:'rough-away-no',text:x.b.no}))))):null});};
// 遅刻・当日欠勤・病欠・無断欠勤 (2026-12-13・16 本人): on a day with a shift, up to tomorrow (When I Work: an absence is reported within the
// 24 hours before the shift, or after it). 遅刻 in minutes, 15 at first, up and down by 15, any number typed.
// 取り消す of an ask, in its own window: red, as every 取り消し (CLAUDE.md 6: 赤＝取り消し).
const dropButton=node=>{const b=node.querySelector('footer button.primary');b.className='rough-yes is-drop';b.replaceChildren('取り消す');};
const MARK_TIP='① 上で、遅刻は「出勤」、欠勤は「休み」を押します。\n② ここで、当てはまる物を選びます。\n③ 理由を書いて、「保存」を押します。\n\n・遅刻：遅れた時間（分）も入れます。\n・当欠（当日欠勤）：休むと連絡があった日\n・病欠：病気で休んだ日（当欠の回数に入りません）\n・無欠（無断欠勤）：連絡がなく来なかった日\n\n遅刻や欠勤を付けても、シフトはそのまま残ります。\n欠勤の日は、稼働時間と給与に入りません。\n\nふつうの休みは、「なし」のままにします。\n打刻がある日は、欠勤にできません。';
const STEP_MIN=15,MAX_MIN=480;

// The windows over the table closed at once, without asking (an answer was given, or the talk goes on in the chat).
const closeAll=()=>document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.dispatchEvent(new Event('close')));
// The day pressed on the table (2026-12-16 本人「9時から15時とかのマスをタップしました…チャットで相談とか…入力フォームがあって、調整して
// くれませんかみたいなのを、一言入力した上で保存をする」): the shift, a 休暇の申請 waiting answered here too, and a request to move the day.
const ADJUST_TIP='この日のシフトを動かせるか、本人に聞く時に使います。\n聞いただけでは、シフトは変わりません。\n\n① 「する」を選び、ひとこと書きます。\n② 「保存」を押します。\n\n本人の通知（ベル）と個別のチャットに届き、表は「調整中」になります。\nシフトを直すか「調整を終える」を押すと、「調整中」は消えます。\n\n保存する前に話したい時は、左下の「チャットで相談」を押します。';
// 出勤 asks for the hours and 遅刻; 休み for how the person was away (2026-12-19 本人「当欠から無欠までは、休みのスイッチを入れた時にだけ」).
// away: opened on 休み (欠勤にする of 出退勤).
function dayDialog(who,date,redraw,today,me,role,away=false){
 // now: the day as the table shows it (on a period not decided yet, what the person handed in).
 const now=plannedShift(who,date,today),usual=baseShift(who,date),own=ownDay(who,date),leaveId=leaveIdOn(who,date),ask=askOn(who,date),handed=leaveId?null:handedOn(who,date);
 // A day of 休暇 put to 出勤 starts from the shift it has but for the leave (a night shift, what was handed in), not the 初期設定.
 const start=now||(leaveId?workday(who,date):null)||usual,from=timeInput(start?.from||'09:00'),to=timeInput(start?.to||'18:00');
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),night=nightHint(fTo,from,to,date),times=el('div',{class:'rough-shift-times'},el('div',{class:'root-setting-row'},fFrom,fTo),night.line);
 const list=bookingsOf(who,date);
 // Not after tomorrow. 当欠・病欠・無欠 stand on a shift (which stays as it was), so a day that had none is only 休み.
 const was=now?markOf(who,date):null,gone=!!was&&was.kind!=='late',tomorrow=ymd(new Date(new Date(today+'T12:00').getTime()+864e5)),markable=date<=tomorrow;
 const work=choice([['on','出勤'],['off','休み']],now&&!gone&&!away?'on':'off');
 const kindsOf=on=>[['','なし'],...Object.entries(MARK_NAME).filter(([k])=>on===(k==='late'))];
 const mark=choice(kindsOf(work.value==='on'),was?.kind||'',SHORT);mark.setAttribute('aria-label','遅刻・欠勤');
 const min=el('input',{type:'number',min:'1',max:String(MAX_MIN),step:'1',inputmode:'numeric','aria-label':'遅れた時間（分）'});min.value=String(was?.kind==='late'?was.min:STEP_MIN);
 const bump=n=>{const v=Math.round(Number(min.value))||0,next=n>0?Math.floor(v/STEP_MIN)*STEP_MIN+STEP_MIN:Math.ceil(v/STEP_MIN)*STEP_MIN-STEP_MIN;min.value=String(Math.min(MAX_MIN,Math.max(STEP_MIN,next)));min.dispatchEvent(new Event('input',{bubbles:true}));};
 const minBox=el('div',{class:'rough-shift-min'},button('−',()=>bump(-1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分減らす'}),min,el('span',{text:'分'}),button('＋',()=>bump(1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分増やす'}));
 const why=el('textarea',{rows:'2',placeholder:'例：体調不良のため、朝に本人から電話がありました。'});
 const fMark=field('遅刻・欠勤',mark,600,'','今は、'+(was?'「'+MARK_NAME[was.kind]+'」が付いています。':'遅刻も欠勤も付いていません。')+'\n\n'+MARK_TIP+(gone?'\n\n「なし」に戻すと、欠勤を付ける前のシフトに戻ります。':'')),fMin=field('遅れた時間',minBox,600),fWhy=field('理由',why,600);
 const markRows=el('div',{class:'rough-shift-markbox'},el('div',{class:'root-setting-row'},fMark,fMin),fWhy);
 const markNow=()=>mark.value?{kind:mark.value,...(mark.value==='late'?{min:Math.round(Number(min.value))}:{})}:null;
 const markChanged=()=>JSON.stringify(markNow())!==JSON.stringify(was);
 const sync=()=>{const off=work.value==='off';times.hidden=off;markRows.hidden=!markable||off&&!now;fMin.hidden=mark.value!=='late';fWhy.hidden=!markChanged();};
 work.addEventListener('change',()=>{const on=work.value==='on';mark.replaceChildren(...choice(kindsOf(on),'').childNodes);mark.value=was&&on===!gone?was.kind:'';sync();});mark.addEventListener('change',sync);min.addEventListener('input',sync);
 const adj=adjustOn(who,date),can=canAdjust(who,date,today,me),say=el('textarea',{rows:'2',placeholder:'例：この日は人数が足りているので、12日（土）に移れますか？'});
 // The words are asked for only when a move is asked for (2026-12-19 本人「調整依頼をする場合だけ、その入力フォームが表示される」); it
 // stands last, so nothing under it moves as it opens.
 const asking=choice([['','しない'],['on','する']],''),fSay=field('内容',say,600);asking.setAttribute('aria-label','調整の依頼');fSay.hidden=true;
 const sayText=()=>asking.value?say.value.trim():'';
 asking.addEventListener('change',()=>{fSay.hidden=!asking.value;fSay.setError('');if(asking.value){say.focus({preventScroll:true});fSay.scrollIntoView({block:'nearest'});}});
 // The number opens the booking on the card where the person is changed: 割り当て, 下見 or 追加の日時.
 const stepOf=kind=>kind.includes('下見')?'survey':kind.includes('追加')?'date':'fixed';
 const openBooking=async (no,step)=>{if(shiftNow()!==shiftWas&&!await askLeave('シフトの変更を保存せずに、予約を開きますか？'))return;closeAll();location.hash=bookingHref(no,step);};
 const answered=()=>{redraw();closeAll();},leave=leaveId?askById(leaveId):null;
 const note=ask?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note is-ask'},'休暇の申請：'+leaveKind(ask)+'　',...askDays(ask),ask.note?'（'+ask.note+'）':''),
   el('span',{class:'rough-shift-acts'},button('取り消し',()=>declineDialog(ask,me,role,answered)),button('承認',()=>approveAsk(ask,me,answered),{class:'primary'})))
  :leaveId?el('p',{class:'rough-shift-note'},(leave?.added?'管理者が追加した休暇です':'申請を承認した休暇です')+(leave?'（'+leaveKind(leave)+'）':'')+'。')
  :handed?el('p',{class:'rough-shift-note is-ask'},'シフトの提出：'+(handed.day?time(handed.day.from)+'–'+time(handed.day.to):handed.off?'休み希望':'休み')+(handed.note?'（'+handed.note+'）':'')):null;
 const openLog=async()=>{if(shiftNow()!==shiftWas&&!await askLeave('シフトの変更を保存せずに、勤怠の履歴を開きますか？'))return;closeAll();dispatchEvent(new CustomEvent('rough-attendance-log',{detail:{who,date}}));};
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)),note,
  adj?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:'調整中：'}),adj.text+'　'+adjustBy(adj)),el('span',{class:'rough-shift-acts'},button('調整を終える',()=>{endAdjust(who,date);keepShifts();answered();toast(nameOf(who)+'：'+dayText(date)+'の調整を終えました');},{class:'rough-side'}))):null,
  field('出勤 or 休み',work,600),times,markRows,
  el('div',{class:'rough-shift-day'},el('h4',{text:'割り当てた予約'}),list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{class:'is-booking'},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+kind),el('a',{href:bookingHref(b.no,stepOf(kind)),text:b.no,'aria-label':'受付番号 '+b.no+' の割り当てを開く',onclick:e=>{e.preventDefault();openBooking(b.no,stepOf(kind));}})))):el('p',{text:'—','aria-label':'なし'})),
  el('div',{class:'rough-shift-day'},el('h4',{text:'勤怠の履歴'}),logOn(who,date).length?button('開く',openLog,{class:'rough-side rough-shift-openlog','aria-label':'この日の勤怠の履歴を開く'}):el('p',{text:'—','aria-label':'なし'})),
  ...(can?[field('調整の依頼',asking,600,'',ADJUST_TIP),fSay]:[]));
 sync();
 const shiftNow=()=>[work.value,from.value,to.value,mark.value,min.value,why.value].join('|'),shiftWas=shiftNow();
 const chat=can?button('チャットで相談',async()=>{if(shiftNow()!==shiftWas&&!await askLeave('シフトの変更を保存せずに、チャットを開きますか？'))return;
  const text=sayText();closeAll();location.hash=adjustHref(dayRef(who,date),who,me,role,text);},{class:'rough-side'}):null;
 roughDialog('シフトを編集',body,{width:480,left:chat,saveLabel:'保存',tip:'今は、'+(leaveId?'休暇':gone?MARK_NAME[was.kind]:now?time(now.from)+'–'+time(now.to)+'の出勤':'休み')+'の日です。\n\n① 「出勤」か「休み」を押します。\n② 出勤の日は、開始と終了を入れます。\n③ 「保存」を押します。\n\nこの日のシフトだけが変わります。\n予約の担当に選べるのは、この時間に出勤している人だけです。\n\n夜勤は、終了に翌朝の時刻を入れます。\n毎週の形を変える時は、表の右の「…」の「シフトの初期設定」を押します。',async onSave(){
  [fTo,fMin,fWhy,fMark,fSay].forEach(f=>f.setError(''));
  // The field and the red words under it are brought into sight, once the line at the window's top has come in.
  const stop=(f,text,x)=>{f.setError(text);x.focus({preventScroll:true});setTimeout(()=>f.scrollIntoView({block:'nearest'}),0);return '入力を確認してください。';};
  if(work.value==='on'&&!(from.value&&to.value)){(from.value?fTo:fFrom).setError((from.value?'終了':'開始')+'を入れてください。');(from.value?to:from).focus();return '入力を確認してください。';}
  if(work.value==='on'&&to.value===from.value){fTo.setError('終了は開始と違う時刻にしてください。');to.focus();return '入力を確認してください。';}
  const clash=work.value==='on'?clashNight(who,date,{from:from.value,to:overnightTo(from.value,to.value)}):'';if(clash){fTo.setError(clash);to.focus();return '入力を確認してください。';}
  // Away on a day with a shift: the shift stays, the mark says how (当日欠勤・病欠・無断欠勤).
  // The absence taken off (なし again): the shift it stood on is the day's, as before the absence.
  const off=work.value==='off',missed=off&&!!mark.value,back=off&&gone&&!mark.value;
  // A day inside a 休暇 is kept as the day's own change, whatever it is, over the leave (rough-staff.js leaveIdOn).
  const over=leavesOver(who,date),next={...(missed||back?{from:now.from,to:now.to}:off?{off:true}:{from:from.value,to:overnightTo(from.value,to.value)}),...(over.length?{over}:{})},
   // A day answered against what the person handed in is kept as the day's own change, the usual hours too, so the wish does not come back.
   same=!over.length&&wishOf(who,date)===undefined&&JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  const marking=!markRows.hidden&&markChanged(),m=marking?markNow():null;
  if(marking&&m?.kind==='late'&&!(m.min>=1&&m.min<=MAX_MIN))return stop(fMin,'1〜'+MAX_MIN+'分にしてください。',min);
  if(marking&&m&&m.kind!=='late'&&punchOf(who,date))return stop(fMark,'この日は勤務の記録（打刻）があります。来ていた時は「遅刻」にするか、出退勤で記録を直してください。',mark);
  if(marking&&!why.value.trim())return stop(fWhy,'理由を入れてください。',why);
  const text=sayText(),still=JSON.stringify(next.off?null:{from:next.from,to:next.to})===JSON.stringify(now?{from:now.from,to:now.to}:null);
  if(asking.value&&!text)return stop(fSay,'内容を入れてください。',say);
  if(!marking&&still){if(!text)return 'シフトが変わっていません。';askAdjust(who,date,me,text);redraw();toast(nameOf(who)+'：'+dayText(date)+'の調整の依頼を送りました');return;}
  if(!off&&!await okLong([[from.value,to.value]]))return false;
  const lifting=!!leaveId&&!next.off;if(lifting&&!await okLift(leave,date))return false;
  const k=dayKey(who,date),apply=()=>{if(same)delete shiftState.days[k];else shiftState.days[k]=next;if(marking)(shiftState.marks||={})[k]={...(m||{kind:null})};};
  const ok=await okAway(newAwayList(apply));if(!ok)return false;
  if(same)delete shiftState.days[k];else shiftState.days[k]=next;
  if(lifting)leaveBack(leaveId,who,date,me);
  // The leave gone with it, the day needs no change of its own to be the usual one.
  if(over.length&&!leavesOver(who,date).length&&shiftState.days[k]&&wishOf(who,date)===undefined&&JSON.stringify(next.off?null:{from:next.from,to:next.to})===JSON.stringify(baseShift(who,date)))delete shiftState.days[k];
  if(marking)setMark(who,date,m,why.value.trim(),nameOf(me),NOW);
  if(!still)endAdjust(who,date);
  if(text)askAdjust(who,date,me,text);
  keepShifts();redraw();toast(nameOf(who)+'：'+dayText(date)+(back?'の'+MARK_NAME[was.kind]+'を外し、シフトを'+time(now.from)+'–'+time(now.to)+'に戻しました':lifting?'の休暇を取り消し、シフトを保存しました':marking?'の'+(m?MARK_NAME[m.kind]+'を保存しました':'遅刻・欠勤の記録を外し'+(still?'ました':'、シフトを保存しました')):'のシフトを保存しました'));goAfter(ok);}});
}
// A day of 休暇 put back to work on the table: when no day of the leave is left, the leave is taken off (取り消し, by whom and when, into
// 履歴 and the person's bell), so 承認済み no longer counts it; with days left it stays approved for those.
// back: taken off after it was given, so the bell says the day is 出勤 (rough-bell.js).
const lastLeaveDay=(a,date)=>!datesIn(a.from,a.to).some(d=>d!==date&&leaveIdOn(a.who,d)===a.id);
// Asked before it is done, saying only what happens: the person is told when the last day of the leave goes.
const okLift=(a,date)=>confirmPopup('休暇を取り消す',['この日の休暇を取り消します。',...(a?.state!=='ok'?[]:!lastLeaveDay(a,date)?['この休暇のほかの日は、そのまま残ります。']:soloStaff()?[]:['本人に知らせが届きます。'])]);
function leaveBack(id,who,date,me){
 const a=askById(id);if(!a||a.state!=='ok'||!lastLeaveDay(a,date))return;
 for(const d of datesIn(a.from,a.to))if(shiftState.days[dayKey(who,d)]?.leave===a.id)delete shiftState.days[dayKey(who,d)];
 Object.assign(a,{state:'no',back:true,by:nameOf(me),byId:idOf(me),at:NOW,why:'シフトの表で出勤に戻しました。',seen:false});
}
// The person's own day, only to read (担当スタッフ・顧客対応): the same window beside the square, with the same parts in the same order as 管理者's.
// A request of 管理者 to move the day is answered from here too, in their 1:1 chat.
function ownDayDialog(who,date,role,words){
 const ask=askOn(who,date),adj=adjustOn(who,date),list=bookingsOf(who,date),leave=askById(leaveIdOn(who,date));
 const part=(title,...inner)=>el('div',{class:'rough-shift-day'},el('h4',{text:title}),...inner);
 const chat=adj?button('チャットで相談',()=>{closeAll();location.hash=adjustHref(adjustRef(who,date),adj.byId,who,role).replace('&adjust=1','');},{class:'rough-side'}):null;
 const box=roughDialog('シフト',el('div',{class:'rough-form rough-shift-own'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)),
  part('シフト',el('p',{},el('strong',{text:words+(leave?'（'+leaveKind(leave)+'）':'')}))),
  ...(ask?[part('休暇の申請',el('p',{},leaveKind(ask)+'　',...askDays(ask),'（調整中）'),ask.note?el('p',{text:ask.note}):null)]:[]),
  ...(adj?[part('調整の依頼',el('p',{text:adj.text}),el('p',{class:'is-by',text:adjustBy(adj)}))]:[]),
  part('割り当てられた予約',list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{class:'is-booking'},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+kind),
   opensBookings(role)||staffOpens(b,nameOf(who))?el('a',{href:workHref(role,b.no),text:b.no,onclick:()=>closeAll()}):el('span',{class:'is-no',text:b.no})))):el('p',{text:'—','aria-label':'なし'}))),
  {width:480,left:chat,tip:'この日の、自分のシフトと予約を見る小窓です。\nシフトを変えられるのは、管理者だけです。\n\n変えてほしい時：\n・有給休暇や長い休み：画面の一番上の「休暇を申請」を押します。'+(submitOn()&&submits(who)?'\n・次の期間の休み：「シフトを提出」で「休み希望」にします。':'')+'\n・そのほか：社内チャットで管理者に相談します。'});
 // Read once closed: the table is drawn again then, and the window stands beside its square until that.
 if(adj)box.addEventListener('close',()=>seeAdjust(who,date),{once:true});
}
// 初期設定 (the person's default shift; the staff set their own, 管理者権限以上 anyone's). The days off said one of two ways, by
// weekday (each with its hours, as Jobber's and Homebase's working hours by day) or as a run of days on and off from a start
// day (Deputy's set pattern), and set days of the month on top (Connecteam). Kept in rough-staff.js with the usual week.
const PATTERN_TIP=(form,asking)=>'今の形は、「'+form+'」です。\n\n① 「休みの決め方」を選びます。\n② 働く日と時間を入れます。\n③ 下の「これからの14日」で形を確かめます。\n④ 「'+(asking?'申請':'保存')+'」を押します。\n\n・曜日で決める：チェックを外した曜日が休みです。\n・勤務と休みのくり返し：「3日働いて1日休む」のように、始める日から順に回ります。\n・毎月休む日：毎月、同じ日にちを休みにします。どちらの決め方とも一緒に使えます。\n\n'+(asking?'管理者が承認すると、新しい形になります。\nそれまでは、今の形のままです。\n返事は、通知（ベル）に届きます。':'今日から先のシフトが、新しい形になります。');
const PATTERN_REST='\n下の薄い日は、変わらない日です（シフトを確定した日や、提出した希望がある日など）。\n1日だけ休みにする時は、表のその日を押します。';
const OWN_PATTERN_REST=()=>'\n下の薄い日は、変わらない日です（シフトが確定した日や、提出した希望がある日など）。\n1日だけ休みたい時は、「休暇を申請」'+(submitOn()?'か「シフトを提出」':'')+'で頼みます。';
// 設定 › 勤怠管理 「承認が要る」: the staff ask for a change of their own, 管理者 answers it. 管理者's own window: シフトの提出, person by person.
const SUBMITS_TIP='・提出する：締め切りの前に、未提出の知らせが届きます。\n・提出しない：知らせは届かず、シフトは初期設定の形で確定します。\n\n毎週決まった日に働く人は、「提出しない」にします。\nその人の休みは、「休暇を申請」から申請します。';
// The 初期設定 said in a line: the days off, or the run of days, and the days of the month.
function patternText(p,week){
 const off=[1,2,3,4,5,6,0].filter(i=>!week[i]).map(i=>WEEK[i]),month=(p?.monthly||[]).length?'毎月'+p.monthly.join('・')+'日':'';
 return p?.how==='cycle'?[p.on+'勤'+p.off+'休（'+md(p.start)+'から、'+time(p.from)+'–'+time(p.to)+'）',month&&month+'が休み'].filter(Boolean).join('・'):'休み：'+([off.length?off.join('・')+'曜日':'',month].filter(Boolean).join('・')||'なし');
}
// The groups opened at the foot of the week's table, kept on this device. Until someone presses, both are shut.
const FOOT_STORE='sukimakun-shift-foot';let footNow=null;
const footKept=()=>{try{const v=localStorage.getItem(FOOT_STORE);return v===null||v==='1'?null:v;}catch{return footNow;}};
const keepFoot=groups=>{footNow=groups.join();try{localStorage.setItem(FOOT_STORE,footNow);}catch{/* kept until reload */}};
// The second row's choices of each person, on this device (rough-shift-view's whoF, picks, kinds).
const LOOK_STORE='sukimakun-shift-look';
const lookAll=()=>{try{return JSON.parse(localStorage.getItem(LOOK_STORE))||{};}catch{return {};}};
const lookOf=me=>lookAll()[idOf(me)]||{};
const keepLook=(me,v)=>{try{localStorage.setItem(LOOK_STORE,JSON.stringify({...lookAll(),[idOf(me)]:v}));}catch{/* kept until reload */}};
const nextDays=today=>[...Array(14)].map((_,i)=>{const d=new Date(today+'T12:00');d.setDate(d.getDate()+i);return ymd(d);});
// The days a change of 初期設定 leaves as they are: decided, handed in, changed for the day, or on 休暇.
const keptDay=(who,d)=>!!ownDay(who,d)||!!leaveIdOn(who,d)||!!decidedOn(d)||wishOf(who,d)!==undefined;
// 14 days of a 初期設定; was: the days that differ from it are marked. A day the change does not reach stands pale, with its shift as it is now.
const previewDays=(who,days,planOf,was=null)=>el('div',{class:'rough-shift-preview-days'},days.map(d=>{const kept=keptDay(who,d),v=kept?shiftOf(who,d):planOf(d),moved=!kept&&was&&JSON.stringify(v)!==JSON.stringify(was(d));
 return el('span',{class:'rough-shift-preview-day'+(v?'':' is-off')+(kept?' is-kept':'')+(moved?' is-moved':'')},el('span',{class:'rough-shift-preview-date',text:head(d)}),el('span',{text:v?time(v.from)+'–'+time(v.to):'休み'}));}));
// The days not decided yet that would become off with a booking on them (today and the 60 days after).
const patternClash=(who,p,week,today)=>[...Array(61)].map((_,i)=>{const d=new Date(today+'T12:00');d.setDate(d.getDate()+i);return ymd(d);})
 .filter(d=>!keptDay(who,d)&&defaultShift(who,d)&&!planOn(p,week,d)&&bookingsOf(who,d).length);
const clashText=list=>list.slice(0,3).map(head).join('・')+(list.length>3?' ほか'+(list.length-3)+'日':'');
const putPattern=(who,p,week)=>{week.forEach((s,i)=>{usualWeek(who)[i]=s;});(shiftState.pattern||={})[idOf(who)]=p;};
// 管理者 answers a change asked for: the form now and the form asked side by side, the days that change marked.
// The first day a change of 初期設定 would reach: the days decided stay as they are whatever the answer.
const patternStart=today=>datesIn(today,nextDays(nextDays(nextDays(today).at(-1)).at(-1)).at(-1)).find(d=>!decidedOn(d))||today;
// 取り消し of a change asked for, from its window or from its row on 対応が必要.
function declinePattern(a,me,redraw){
 const why=el('textarea',{rows:'3',placeholder:'例：土曜日の人数が足りないため、今の形でお願いします。'});
 const node=roughDialog('申請を取り消す',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(a.who)})),field('理由（任意）',why,600)),{width:480,quietOnTop:true,saveLabel:'取り消す',tip:'今は、返事を待っている申請です。\n\n① 理由を書きます（空欄でもかまいません）。\n② 「取り消す」を押します。\n\nシフトの初期設定は、今の形のままです。\n理由は、申請した人の通知（ベル）に届きます。',
  onSave(){Object.assign(a,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,seen:false,why:why.value.trim()});setTimeout(()=>{keepShifts();closeAll();redraw();toast(nameOf(a.who)+'：シフトの初期設定の変更を取り消しました');},0);}});
 dropButton(node);
}
// 取り消し of an 打刻の修正 asked for: the record stays as it was; the answer, with the reason (why2: why is the person's own), goes back
// to the person's bell.
function declineFix(f,me,redraw){
 const why=el('textarea',{rows:'3',placeholder:'例：現場の作業記録と時間が合わないため、確かめてからもう一度申請してください。'});
 const node=roughDialog('申請を取り消す',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(f.who)}),'　'+dayText(f.date)),
  el('p',{class:'rough-shift-note',text:'申請の時間：'+time(f.from)+'–'+time(f.to)}),field('理由（任意）',why,600)),{width:480,quietOnTop:true,saveLabel:'取り消す',tip:'今は、返事を待っている申請です。\n\n① 理由を書きます（空欄でもかまいません）。\n② 「取り消す」を押します。\n\n勤務の記録は、今のままです。\n理由は、申請した人の通知（ベル）に届きます。',
  onSave(){Object.assign(f,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,why2:why.value.trim(),seen:false});setTimeout(()=>{keepShifts();closeAll();redraw();toast(nameOf(f.who)+'：打刻の修正の申請を取り消しました');},0);}});
 dropButton(node);
}
function patternAskDialog(a,me,today,redraw){
 const start=patternStart(today);
 const who=a.who,days=nextDays(start),now=d=>planOn(patternOf(who),usualWeek(who),d),next=d=>planOn(a.pattern,a.week,d);
 const done=word=>{keepShifts();closeAll();redraw();toast(nameOf(who)+'：シフトの初期設定の変更を'+word);};
 const answer=(state,more={})=>Object.assign(a,{state,by:nameOf(me),byId:idOf(me),at:NOW,seen:false,...more});
 const approve=async()=>{const clash=patternClash(who,a.pattern,a.week,today),apply=()=>putPattern(who,structuredClone(a.pattern),structuredClone(a.week)),list=newAwayList(apply),n=list.length;
  if(!await okApprove(nameOf(who)+'のシフトの初期設定の変更','今は、前の形のままです。\n「はい」を押すと、申請の形になります。\n\n変わるのは、シフトが確定していない日だけです。\n1日だけ変えた日は、変わりません。',list,n&&clash.length?[clashText(clash)+'が休みになります。']:[]))return;
  apply();answer('ok');done('承認しました');};
 const decline=()=>declinePattern(a,me,redraw);
 roughDialog('シフトの初期設定の変更を承認',el('div',{class:'rough-form'},
  el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:nameOf(who)}),'　'+stamp(a.t)+'に申請'),el('span',{class:'rough-shift-acts'},button('取り消し',decline),button('承認',approve,{class:'primary'}))),
  el('div',{class:'rough-shift-preview'},el('h4',{text:'今の形　'+patternText(patternOf(who),usualWeek(who))}),previewDays(who,days,now)),
  el('div',{class:'rough-shift-preview'},el('h4',{text:'申請の形　'+patternText(a.pattern,a.week)}),previewDays(who,days,next,now))),
  {width:600,tip:'今の形と申請の形を、14日分ずつ並べています。\n青い枠は変わる日、薄い日は変わらない日です。\n\n① 2つの形を見比べます。\n② 「承認」か「取り消し」を押します。\n\n・承認：シフトが確定していない日から、申請の形になります。\n・取り消し：今の形のままです。理由を書けます。\n\n返事は、申請した人の通知（ベル）に届きます。\n承認が要るかどうかは、設定の「勤怠管理」で決めます。'});
}
const numBox=(v,label)=>{const x=el('input',{type:'number',min:'1',max:'14',step:'1',inputmode:'numeric','aria-label':label});x.value=String(v);return x;};
function patternDialog(who,me,admin,today,redraw){
 // asking: the person's own change goes to 管理者 first; one waiting is shown as it was asked, to correct or take back.
 const asking=!admin&&patternNeedsOk(),ask=admin?null:patternAskOf(who),p=ask?.pattern||patternOf(who),weekOf=ask?.week||usualWeek(who);
 const last=admin||ask?null:patternAsks().filter(a=>a.who===idOf(who)&&a.state!=='drop').at(-1);
 const how=choice([['week','曜日で決める（毎週）'],['cycle','勤務と休みのくり返し（○勤○休）']],p.how==='cycle'?'cycle':'week');
 const rows=[1,2,3,4,5,6,0].map(i=>{const s=weekOf[i],box=el('input',{type:'checkbox'});box.checked=!!s;
  const from=timeInput(s?.from||'09:00'),to=timeInput(s?.to||'18:00'),sync=()=>{from.disabled=to.disabled=!box.checked;};from.setAttribute('aria-label',WEEK[i]+'曜日の開始');to.setAttribute('aria-label',WEEK[i]+'曜日の終了');box.addEventListener('change',sync);sync();
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),timeBox(from),el('span',{text:'〜'}),timeBox(to))};});
 const fWeek=field('曜日と時間',el('div',{class:'rough-shift-usuals'},rows.map(r=>r.node)),600);
 const on=numBox(p.on||3,'勤務の日数'),off=numBox(p.off||1,'休みの日数'),start=el('input',{type:'date'});start.value=p.start||today;
 const cFrom=timeInput(p.from||'09:00'),cTo=timeInput(p.to||'17:00');
 const fOn=field('勤務の日数',on,600),fOff=field('休みの日数',off,600),fStart=field('始める日',start,600),fCTo=field('終了',cTo,600),cNight=nightHint(fCTo,cFrom,cTo,null);
 const cycleBox=el('div',{},el('div',{class:'root-setting-row'},fOn,fOff,fStart),el('div',{class:'root-setting-row'},field('開始',cFrom,600),fCTo,el('div',{class:'root-setting-field','aria-hidden':'true',style:'--field-width:600px'})),cNight.line);
 const monthly=new Set(p.monthly||[]);
 const days=[...Array(31)].map((_,i)=>{const n=i+1,b=el('input',{type:'checkbox',value:String(n),'aria-label':'毎月'+n+'日'});b.checked=monthly.has(n);return el('label',{class:'rough-shift-mday'},b,el('span',{text:String(n)}));});
 const fMonth=field('毎月休む日（任意）',el('div',{class:'rough-shift-mdays'},days),600);
 const preview=el('div',{class:'rough-shift-preview','aria-label':'これから14日の形'});
 const read=()=>({how:how.value,on:Math.round(Number(on.value)),off:Math.round(Number(off.value)),start:start.value,from:cFrom.value,to:overnightTo(cFrom.value,cTo.value),
  monthly:days.map(x=>x.querySelector('input')).filter(b=>b.checked).map(b=>Number(b.value))});
 const week=()=>{const w=Array(7).fill(null);rows.forEach(r=>{if(r.box.checked)w[r.i]={from:r.from.value,to:overnightTo(r.from.value,r.to.value)};});return w;};
 const valid=x=>x.how!=='cycle'||x.on>=1&&x.on<=14&&x.off>=1&&x.off<=14&&!!x.start;
 const next=nextDays(today);
 const sync=()=>{const x=read();fWeek.hidden=x.how!=='week';cycleBox.hidden=x.how!=='cycle';
  preview.replaceChildren(el('h4',{text:'これからの14日'}),previewDays(who,next,d=>valid(x)?planOn(x,week(),d):null));};
 const turns=admin&&submitOn()?choice([['on','提出する'],['off','提出しない']],submits(who)?'on':'off'):null;
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)})),
  ask?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:'調整中：'}),stamp(ask.t)+'に申請した形です。'),el('span',{class:'rough-shift-acts'},button('取り下げ',async()=>{
   if(!await confirmPopup('申請を取り下げる',['シフトの初期設定の変更の申請を取り下げます。']))return;
   Object.assign(ask,{state:'drop',at:NOW});keepShifts();closeAll();redraw();toast('シフトの初期設定の変更の申請を取り下げました');}))):null,
  last?.state==='no'?el('p',{class:'rough-shift-note',text:'前の申請は取り消されました（'+last.by+'・'+stamp(last.at)+'）'+(last.why?'：'+last.why:'')}):null,
  turns?el('div',{class:'root-setting-row'},field('休みの決め方',how,600),field('シフトの提出',turns,600,'',SUBMITS_TIP)):field('休みの決め方',how,600),fWeek,cycleBox,fMonth,preview);
 body.addEventListener('change',sync);body.addEventListener('input',sync);sync();
 roughDialog('シフトの初期設定を変更',body,{width:600,saveLabel:asking?'申請':'保存',tip:PATTERN_TIP(patternText(patternOf(who),usualWeek(who)),asking)+(admin?PATTERN_REST:OWN_PATTERN_REST()),async onSave(){
  [fWeek,fOn,fOff,fStart,fCTo].forEach(f=>f.setError(''));const x=read();
  if(x.how==='week'){const bad=rows.find(r=>r.box.checked&&!(r.from.value&&r.to.value&&r.to.value!==r.from.value));
   if(bad){fWeek.setError(WEEK[bad.i]+'曜日の'+(bad.from.value&&bad.to.value?'終了は、開始と違う時刻にしてください。':'開始と終了を入れてください。'));bad.to.focus();return '入力を確認してください。';}}
  else{
   if(!(x.on>=1&&x.on<=14)){fOn.setError('1〜14の日数にしてください。');on.focus();return '入力を確認してください。';}
   if(!(x.off>=1&&x.off<=14)){fOff.setError('1〜14の日数にしてください。');off.focus();return '入力を確認してください。';}
   if(!x.start){fStart.setError('始める日を選んでください。');start.focus();return '入力を確認してください。';}
   if(!(x.from&&x.to&&cTo.value!==cFrom.value)){fCTo.setError(x.from&&x.to?'終了は開始と違う時刻にしてください。':'開始と終了を入れてください。');cTo.focus();return '入力を確認してください。';}}
  // A night shift may not run into the next day's (the same as one day's, clashNight): the week goes round, Sunday into Monday.
  if(x.how==='week'){const w=week(),hit=rows.find(r=>{const s1=w[r.i],s2=w[(r.i+1)%7];return isOvernight(s1)&&s2&&plus24(s2.from)<s1.to;});
   if(hit){const nx=(hit.i+1)%7;fWeek.setError(WEEK[hit.i]+'曜日の夜勤（'+time(hit.from.value)+'–'+time(hit.to.value)+'）が、'+WEEK[nx]+'曜日のシフト（'+time(w[nx].from)+'–'+time(w[nx].to)+'）と重なっています。');hit.to.focus();return '入力を確認してください。';}}
  else if(x.on>=2&&isOvernight(x)&&plus24(x.from)<x.to){fCTo.setError('夜勤が、次の勤務の日のシフト（'+time(x.from)+'〜）と重なっています。');cTo.focus();return '入力を確認してください。';}
  if(!await okLong(x.how==='cycle'?[[cFrom.value,cTo.value]]:rows.filter(r=>r.box.checked).map(r=>[r.from.value,r.to.value,WEEK[r.i]+'曜日'])))return false;
  const w=week(),clash=patternClash(who,x,w,today),list=clashText(clash);
  if(clash.length&&!admin)return '予約が入っている日は、休みにできません（'+list+'）。管理者に伝えてください。';
  const asked=x.how==='cycle'?{how:'cycle',on:x.on,off:x.off,start:x.start,from:x.from,to:x.to,monthly:x.monthly}:{how:'week',monthly:x.monthly},apply=()=>putPattern(who,asked,w);
  if(asking){
   if(next.concat(datesIn(next.at(-1),ymd(new Date(new Date(next.at(-1)+'T12:00').getTime()+31*864e5)))).every(d=>JSON.stringify(planOn(asked,w,d))===JSON.stringify(planOn(patternOf(who),usualWeek(who),d))))return 'シフトの初期設定が変わっていません。';
   askPattern(who,{pattern:asked,week:w},{pattern:patternOf(who),week:usualWeek(who)},NOW);redraw();toast('シフトの初期設定の変更を申請しました');return;}
  const ok=!admin||await okAway(newAwayList(apply),clash.length?[list+'が休みになります。']:[]);if(!ok)return false;
  apply();if(turns)setSubmits(who,turns.value==='on');
  keepShifts();redraw();toast(nameOf(who)+'：シフトの初期設定を保存しました');}});
}
// シフトの提出 (rough-shift-submit.js): the period's days, one row each, filled with what was handed in, else the 初期設定. A person
// with nothing to change hands it in as it is (初期設定で提出). 管理者 puts one in for someone, or corrects one (handIn by).
const SUBMIT_TIP=had=>'今は、'+(had?'前に提出した':'初期設定の')+'形が入っています。\n\n① 違う日だけ、時間を直します。\n② 休みたい日は「休み希望」にします。\n③ 右下の「提出」を押します（何も直さない時は「初期設定で提出」）。\n\n働ける日と時間が、管理者に届きます。\n締め切りまでは、何度でも出し直せます。\n締め切りの後に出すと、「遅れて提出」の印が付きます。\n\n有給休暇や長い休みは、「休暇を申請」から申請します。\nシフトが確定した後に休みたい時は、管理者に相談します。';
// 管理者 putting one in for someone (saved by 「保存」), or their own (「提出」).
const SUBMIT_FOR_TIP=(had,go)=>'今は、'+(had?'前に提出した':'初期設定の')+'形が入っています。\n\n① 違う日だけ、時間を直します。\n② 休みたい日は「休み希望」にします。\n③ 右下の「'+go+'」を押します（何も直さない時は「初期設定で提出」）。\n\n「提出済み」の人数に入ります。\nシフトを確定するまでは、何度でも直せます。';
function submitDialog(who,o,me,today,redraw,admin=false){
 const sub=subOf(who,o.from),self=idOf(who)===idOf(me),dates=datesIn(o.from,o.to),late=isLate(o.from,today);let pay;
 const rows=dates.map(d=>{const shut=closedDay(d)||(leaveIdOn(who,d)?'休暇':''),def=shut?null:defaultShift(who,d),v=!shut&&sub&&d in sub.days?sub.days[d]:def;
  const work=choice([['on','出勤'],['off','休み希望']],v?'on':'off'),from=timeInput(v?.from||def?.from||'09:00'),to=timeInput(v?.to||def?.to||'17:00');
  work.setAttribute('aria-label',dayText(d)+'：出勤・休み希望');from.setAttribute('aria-label',dayText(d)+'の開始');to.setAttribute('aria-label',dayText(d)+'の終了');
  const sync=()=>{from.hidden=to.hidden=dash.hidden=work.value==='off';},dash=el('span',{text:'〜'});work.addEventListener('change',sync);sync();
  // The company's day off and a day of 休暇 are not asked for.
  return {d,shut,def,work,from,to,node:el('div',{class:'rough-shift-subrow'},el('span',{class:'rough-shift-subday',text:head(d)}),...(shut?[el('span',{class:'rough-shift-subshut',text:shut})]:[work,timeBox(from),dash,timeBox(to)]))};});
 const note=el('textarea',{rows:'2',placeholder:'例：19日は家族の用事のため休みたいです'});note.value=sub?.note||'';
 const fRows=field('日と時間',el('div',{class:'rough-shift-subrows'},rows.map(r=>r.node)),600),fNote=field('メモ（任意）',note,600);
 const value=r=>r.work.value==='off'?null:{from:r.from.value,to:overnightTo(r.from.value,r.to.value)};
 const asDefault=()=>rows.every(r=>JSON.stringify(value(r))===JSON.stringify(r.def?{from:r.def.from,to:r.def.to}:null));
 const lines=[el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(o.from)+' 〜 '+dayText(o.to)),
  el('p',{class:'rough-shift-note'},'締め切り：'+closeText(o.from)+(sub?'　提出：'+stamp(sub.t):'')),
  // The pay period(s) the days fall in, counted with the days as the form has them now.
  (pay=payLine(who,today,dates,()=>Object.fromEntries(rows.map(r=>[r.d,value(r)])),admin)).node,
  late&&self&&!sub?el('p',{class:'rough-shift-alert',role:'alert'},'！ 締め切りを過ぎています。このまま提出すると、「遅れて提出」と表示されます。'):null];
 const reset=button('初期設定に戻す',()=>{rows.forEach(r=>{r.work.value=r.def?'on':'off';if(r.def){r.from.value=r.def.from;r.to.value=r.def.to;}r.work.dispatchEvent(new Event('change'));});label();pay.draw();},{class:'rough-side'});
 const node=roughDialog(self?'シフトを提出':'シフトを代わりに入力',el('div',{class:'rough-form'},...lines.filter(Boolean),fRows,fNote),{width:560,left:reset,saveLabel:'提出',tip:admin?SUBMIT_FOR_TIP(!!sub,self?'提出':'保存'):SUBMIT_TIP(!!sub),async onSave(){
  fRows.setError('');
  const bad=rows.find(r=>r.work.value==='on'&&!(r.from.value&&r.to.value&&r.to.value!==r.from.value));
  if(bad){fRows.setError(head(bad.d)+'の'+(bad.from.value&&bad.to.value?'終了は、開始と違う時刻にしてください。':'開始と終了を入れてください。'));bad.to.focus();return '入力を確認してください。';}
  // A night into the next day's row of the same form.
  const run=rows.findIndex((r,i)=>{const v=value(r),n=rows[i+1]&&value(rows[i+1]);return v&&n&&isOvernight(v)&&plus24(n.from)<v.to;});
  if(run>=0){fRows.setError(head(rows[run].d)+'の夜勤が、翌日のシフトと重なっています。');rows[run].to.focus();return '入力を確認してください。';}
  if(!await okLong(rows.filter(r=>r.work.value==='on').map(r=>[r.from.value,r.to.value,dayText(r.d)])))return false;
  // Such a day is left as it was handed in before (or out), so it does not turn into 休み希望 once the day is open again.
  const days=Object.fromEntries(rows.filter(r=>!r.shut||sub&&r.d in sub.days).map(r=>[r.d,r.shut?sub.days[r.d]:value(r)]));
  handIn(who,o.from,days,note.value.trim(),me,NOW,today);redraw();
  toast(self?'シフトを提出しました（'+dayText(o.from)+'〜）':nameOf(who)+'：シフトを代わりに入力しました');}});
 // The button says what it hands in: as it is (the 初期設定), or as changed.
 const save=node.querySelector('footer button.primary');
 function label(){save.replaceChildren(...saveFace(asDefault()&&!note.value.trim()?'初期設定で提出':self?'提出':'保存'));}
 node.addEventListener('change',()=>{label();pay.draw();});node.addEventListener('input',label);label();
}
async function decidePeriod(o,me,today,redraw){
 const left=missing(o.from,today).length,before=!isLate(o.from,today);
 if(!await confirmPopup('シフトを確定',[dayText(o.from)+'〜'+dayText(o.to)+'のシフトを確定します。',left?'まだ提出していない'+left+'人は、初期設定の形で確定します。':'全員の提出した形で確定します。',...(before?['！ まだ締め切り（'+closeText(o.from)+'）の前です。']:[])],
  {go:true,tip:'今は、まだ確定していないので、表のマスが点線です。\n\n「はい」を押すと、次の形で確定します。\n・提出した人：提出した形\n・まだの人と、提出しない人：初期設定の形\n\n確定したシフトが、予約の担当を選ぶ時の候補になります。\n確定は取り消せませんが、表のその日を押すと、1日ずつ変えられます。\n後で初期設定を変えても、この期間は変わりません。'}))return;
 decide(o.from,o.to,me,NOW);redraw();toast(dayText(o.from)+'〜'+dayText(o.to)+'のシフトを確定しました');
}
// Why a 休暇 has no day to stand on: all its days have one already, or are days off.
const noLeaveDay=a=>datesIn(a.from,a.to).some(d=>leaveIdOn(a.who,d))?'この期間は、すでに休暇が入っています。':'この期間は、もともと休みです。';
// The days of a 休暇 with a punch on them, said before it is put in; not stopped (half a day worked, the rest 休暇).
const workedLines=a=>{const ds=askWork(a).filter(d=>punchOf(a.who,d));return ds.length?[ds.map(dayText).join('・')+'は、勤務の記録（打刻）があります。']:[];};
const WORKED_LINES=no=>'今は、休暇にする日に、勤務の記録（打刻）があります。\n\n・途中まで働いて、残りを休暇にする日：「はい」を押します。\n・1日働いた日：「いいえ」を押して、'+no;
const WORKED_CSV='\n\n「締め」のCSVには、勤務の時間と休暇の時間の両方が出ます。\n給与ソフトで、二重に払わないように確かめてください。',WORKED_TIP=WORKED_LINES('日付を直します。')+WORKED_CSV;
const WORKED_TIP_OWN=WORKED_LINES('日付を直します。');
// A person asks for days off (Deputy: Request leave; Connecteam: Request time off, with a note for the manager).
function askDialog(me,today,redraw){
 const kind=choice(LEAVE_KINDS,'annual'),from=el('input',{type:'date',min:today}),to=el('input',{type:'date',min:today}),note=el('textarea',{rows:'3',placeholder:'例：家族の旅行のため'});
 from.value=to.value='';followDay(from,to);
 const fKind=field('種類',kind,600),fFrom=field('最初の日',from,600),fTo=field('最後の日',to,600),fNote=field('メモ（任意）',note,600);
 roughDialog('休暇を申請',el('div',{class:'rough-form'},fKind,el('div',{class:'root-setting-row'},fFrom,fTo),fNote),{width:480,saveLabel:'申請',tip:'有給休暇や長い休みを、管理者に申請します。\n\n① 種類を選びます。\n② 最初の日と最後の日を入れます（1日だけの時は、同じ日）。\n③ 「申請」を押します。\n\n管理者が承認すると、その日が休暇になります。\n返事を待つ間は、上の「申請」から取り下げられます。\n\nふだんの休みに、申請はいりません。'+(submitOn()&&submits(me)?'\nシフトが確定する前の休みは、「シフトを提出」で「休み希望」にします。':''),async onSave(){
  [fFrom,fTo].forEach(f=>f.setError(''));
  if(!from.value||from.value<today){fFrom.setError(from.value?'今日より前の日は申請できません。':'最初の日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){fTo.setError('最後の日は、最初の日と同じか後にしてください。');to.focus();return '入力を確認してください。';}
  if(between(from.value,to.value).length>31){fTo.setError('1回の申請は31日までです。');to.focus();return '入力を確認してください。';}
  // A day of the period handed in now is asked through シフトの提出 (休み希望), so a day has one way, not two.
  const open=submits(me)?between(from.value,to.value).filter(d=>inOpen(d,today)):[];
  if(open.length){fFrom.setError(dayText(open[0])+(open.length>1?'〜'+dayText(open.at(-1)):'')+'は、まだシフトが確定していません。「シフトを提出」で休み希望にしてください。');from.focus();return '入力を確認してください。';}
  const a={id:'K-'+(Math.max(0,...asks().map(x=>+String(x.id).slice(2)||0))+1),who:idOf(me),kind:kind.value,from:from.value,to:to.value,note:note.value.trim(),t:NOW,state:'wait'};
  if(!askWork(a).length){fFrom.setError(noLeaveDay(a));from.focus();return '入力を確認してください。';}
  if(asks().some(x=>x.state==='wait'&&x.who===a.who&&x.from<=a.to&&a.from<=x.to)){fFrom.setError('この期間には、調整中の休暇の申請があります。');from.focus();return '入力を確認してください。';}
  const worked=workedLines(a);if(worked.length&&!await confirmPopup('休暇を申請',[...worked,'このまま休暇を申請しますか？'],{go:true,tip:WORKED_TIP_OWN}))return false;
  asks().push(a);keepShifts();redraw();toast(leaveKind(a)+'を申請しました（'+askDates(a)+'）');}});
}
// 管理者権限以上 put a leave in themselves, for anyone and for themselves, with no ask to answer (2026-12-19 本人「一律で、もう全員、管理者権限以上の
// ある人…使わなきゃいいだけ」; When I Work and Deputy: a manager adds time off for a person). who: the person of the row, or ''.
function leaveDialog(who,me,today,redraw){
 const one=soloStaff(),person=asList(el('select',{},el('option',{value:''},'選んでください'),STAFF.map(p=>el('option',{value:p.id},p.name))));person.value=one?STAFF[0].id:who?idOf(who):'';
 const kind=choice(LEAVE_KINDS,'annual'),from=el('input',{type:'date',min:today}),to=el('input',{type:'date',min:today}),note=el('textarea',{rows:'2',placeholder:'例：家族の旅行のため'});
 followDay(from,to);
 const fWho=field('スタッフ',person,600),fKind=field('種類',kind,600),fFrom=field('最初の日',from,600),fTo=field('最後の日',to,600),fNote=field('メモ（任意）',note,600);
 roughDialog('休暇を追加',el('div',{class:'rough-form'},one?null:fWho,fKind,el('div',{class:'root-setting-row'},fFrom,fTo),fNote),{width:480,saveLabel:'追加',tip:(one?'自分の休暇を入れます。':'申請を待たずに、休暇を入れます。\n電話などで頼まれた時に使います。')+'\n\n① '+(one?'':'スタッフと、')+'休暇の種類を選びます。\n② 最初の日と最後の日を入れます（1日だけの時は、同じ日）。\n③ 「追加」を押します。\n\nその日はすぐに休暇になり、予約の担当の候補から外れます。\n\nふだんの休みは、シフトの表のその日を押して「休み」にします。',async onSave(){
  [fWho,fFrom,fTo].forEach(f=>f.setError(''));
  if(!person.value){fWho.setError('スタッフを選んでください。');person.focus();return '入力を確認してください。';}
  if(!from.value||from.value<today){fFrom.setError(from.value?'今日より前の日には入れられません。':'最初の日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){fTo.setError('最後の日は、最初の日と同じか後にしてください。');to.focus();return '入力を確認してください。';}
  if(between(from.value,to.value).length>31){fTo.setError('1回に入れられるのは31日までです。');to.focus();return '入力を確認してください。';}
  const a={id:'K-'+(Math.max(0,...asks().map(x=>+String(x.id).slice(2)||0))+1),who:person.value,kind:kind.value,from:from.value,to:to.value,note:note.value.trim(),t:NOW,state:'ok',added:true,by:nameOf(me),byId:idOf(me),at:NOW};
  if(asks().some(x=>x.state==='wait'&&x.who===a.who&&x.from<=a.to&&a.from<=x.to)){fFrom.setError('この期間には、調整中の休暇の申請があります。「要対応」の「承認」で返事をしてください。');from.focus();return '入力を確認してください。';}
  if(!askWork(a).length){fFrom.setError(noLeaveDay(a));from.focus();return '入力を確認してください。';}
  const worked=workedLines(a);if(worked.length&&!await confirmPopup('休暇を追加',[...worked,'このまま休暇を追加しますか？'],{go:true,tip:WORKED_TIP}))return false;
  const ok=await okAway(newAwayList(()=>asks().push(a),()=>asks().splice(asks().indexOf(a),1)));
  if(!ok)return false;
  endAdjusts(a);asks().push(a);keepShifts();redraw();toast(nameOf(a.who)+'：'+askDates(a)+'の'+leaveKind(a)+'を追加しました');goAfter(ok);}});
}
// A leave given answers the 調整の依頼 open on its days.
function endAdjusts(a){for(const d of between(a.from,a.to))endAdjust(a.who,d);}
async function approveAsk(a,me,redraw){
 const days=askWork(a),list=newAwayList(()=>{a.state='ok';},()=>{a.state='wait';});
 // No day of it is worked any more: 定休日・臨時休業 since it was asked, or a day off by the shifts.
 const none=days.length?[]:[datesIn(a.from,a.to).every(closedDay)?'この期間は、全部の日が休業です。':noLeaveDay(a)],worked=workedLines(a);
 if(!await okApprove(nameOf(a.who)+'の'+askDates(a)+'の'+leaveKind(a),'今は、返事を待っている申請です。\n「はい」を押すと、勤務の日（'+days.length+'日分）が休暇になります。\nその日は、予約の担当の候補から外れます。'+(list.length?'\n\n割り当て済みの予約は、承認した後に担当を替えます。\n① 通知（ベル）かダッシュボードの「担当の変更が必要」を押します。\n② 開いた予約で、担当を替えます。\n\n担当を替えると、「担当の変更が必要」は消えます。':'')+(worked.length?'\n\n'+WORKED_LINES('申請した人に確かめます。')+WORKED_CSV:''),list,[...none,...worked]))return;
 endAdjusts(a);
 Object.assign(a,{state:'ok',by:nameOf(me),byId:idOf(me),at:NOW});keepShifts();redraw();
 toast(nameOf(a.who)+'：'+askDates(a)+'の休暇の申請を承認しました');
}
// 取り消し (Deputy, Homebase, Connecteam: Decline): the reason may be left empty (Connecteam's manager note; Deputy asks for
// one). The person sees it on the bell. 「チャットで相談」 (the side step at the bottom left) opens the 1:1 chat without declining,
// the reason written so far in the box to send, so it can be talked over first (2026-12-13 本人):
// choosing to talk and declining are two things (2026-12-08 本人「選択は選択、保存は保存」).
const DECLINE_TIP='今は、返事を待っている申請です。\n\n① 理由を書きます（空欄でもかまいません）。\n② 「取り消す」を押します。\n\nシフトは、今のままです。\n理由は、申請した人の通知（ベル）に届きます。\n\nほかの日を相談する時：\n① 左下の「チャットで相談」を押します。\n② 申請のカードと理由が入ったチャットが開くので、そのまま送ります。\n\n相談している間、申請は「調整中」のまま残ります。';
function declineDialog(a,me,role,redraw){
 const why=el('textarea',{rows:'3',placeholder:'例：この日は月末の締めの作業があるため、別の日でお願いします。'});
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(a.who)}),'　'+askDates(a)),
  a.note?el('p',{class:'rough-shift-note',text:'メモ：'+a.note}):null,field('理由（任意）',why,600));
 const chat=button('チャットで相談',async()=>{
  // The reason goes on to the chat, so the window is let go at once (its close event would come after the hash change and ask).
  const say=why.value.trim();closeAll();location.hash=adjustHref({type:'leave',id:a.id},a.who,me,role,say);},{class:'rough-side'});
 const node=roughDialog('申請を取り消す',body,{width:480,left:chat,quietOnTop:true,saveLabel:'取り消す',tip:DECLINE_TIP,onSave(){
  Object.assign(a,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,why:why.value.trim(),seen:false});keepShifts();redraw();
  toast(nameOf(a.who)+'：'+askDates(a)+'の休暇の申請を取り消しました');}});
 dropButton(node);
}
async function dropAsk(a,redraw){
 if(!await confirmPopup('申請を取り下げる',[askDates(a)+'の休暇の申請を取り下げます。','もう一度休む時は、申請し直します。']))return;
 Object.assign(a,{state:'drop',at:NOW});keepShifts();redraw();toast('休暇の申請を取り下げました（'+askDates(a)+'）');
}
// 実績: 管理者 corrects a day's start and end (or adds a day not pressed), with the reason; the record is never removed.
const span=p=>p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):'打刻なし';
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
const partsText=p=>(p?.parts||[]).map(x=>partName(x)+' '+time(x.from)+'–'+time(x.to)).join('、');
// One line of the history: a correction (prev → next, why), or the approval taken on or off, or paid.
function historyLine(e){
 const what=e.kind==='import'?'CSVの取り込み（'+(e.file||'CSV')+'）':e.kind==='approve'?'承認':e.kind==='paid'?'支払い済み':e.kind==='unapprove'?(e.paid?'承認を外す（支払い済みも外す）':'承認を外す')
  :span(e.prev)+' → '+span(e.next)+(partsText(e.prev)!==partsText(e.next)?'・種類を変更':'')+(e.reopen?'・支払い済みと承認が外れる':e.approved?'・承認済みのまま':'')+'（'+e.why+'）';
 return el('li',{},el('span',{class:'rough-shift-at',text:stamp(e.t)}),clipText(e.by+'　'+what));
}
// The punches made on 打刻くん (rough-kiosk.js, dakoku-app.js), kept on the day as they were pressed, with the photos taken then.
const kioskBox=(p,who,date)=>p?.kiosk?.length?el('div',{class:'rough-shift-day'},el('h4',{class:'rough-kiosk-boxhead'},DAKOKU+'で打刻',photoButton(who,date,p)),el('ul',{},p.kiosk.map(k=>el('li',{},el('span',{class:'rough-shift-at',text:time(k.at)}),(k.night?'夜勤・':'')+KIOSK_WORD[k.a]+(k.photo?'':'（写真なし）'))))):null;
const historyBox=edits=>edits.length?el('div',{class:'rough-shift-day'},el('h4',{text:'履歴'}),el('ul',{},edits.map(historyLine))):null;
// The pieces of the day, one row each: the time types (設定 › 勤怠管理) and the time on the person's bookings that day
// (作業, as the timers record it). The rest of the day is 勤務. A row kept as it was keeps the name and the cost per hour it was
// recorded with; a new 作業 row counts at the pay of that day.
function partsEditor(parts,startOf,who,date){
 const list=el('div',{class:'rough-shift-parts'}),rows=[];
 const keyOf=x=>x.kind==='job'?'job:'+x.no:x.kind;
 const jobs=[...new Set([...bookingsOf(who,date).map(x=>x.b.no),...(parts||[]).filter(x=>x.kind==='job').map(x=>x.no)])];
 const options=[...PART_KINDS,...jobs.map(no=>['job:'+no,JOB_KIND+'（'+no+'）'])];
 // A new row starts where the last one ended (else at the start of work), 30 minutes long, as the first type (移動, the most common).
 const later=t=>{const m=(toMin(t)+30)%(24*60);return pad(Math.floor(m/60))+':'+pad(m%60);};
 const add=x=>{const at=x?.from||[...rows].sort((a,b)=>a.to.value.localeCompare(b.to.value)).at(-1)?.to.value||startOf()||'09:00';
  // A row recorded under a type's old name shows that name (it keeps it while its type stays).
  const kind=choice(options.map(([v,l])=>x?.name&&keyOf(x)===v?[v,x.name]:[v,l]),x?keyOf(x):options[0]?.[0]||UNPAID_KIND),from=timeInput(at),to=timeInput(x?.to||later(at));
  const r={kind,from,to,orig:x,node:null};r.node=el('div',{class:'rough-shift-part'},kind,timeBox(from),el('span',{text:'〜'}),timeBox(to),
   button('×',()=>{rows.splice(rows.indexOf(r),1);r.node.remove();},{class:'rough-icon-button','aria-label':'この行を外す',title:'この行を外す'}));
  rows.push(r);list.append(r.node);return r;};
 (parts||[]).forEach(add);
 const more=button('＋ 追加',()=>add(null).kind.focus(),{class:'rough-side rough-shift-addpart'});
 const valueOf=r=>{const v=r.kind.value,job=v.startsWith('job:'),k=job?'job':v,o=r.orig&&keyOf(r.orig)===v?r.orig:null;
  // On a night (the day's start in the evening), a time before the start is the next morning's; an end before its piece's start too.
  const start=startOf(),a=start&&r.from.value&&r.from.value<start?plus24(r.from.value):r.from.value,b=r.to.value&&r.to.value<=r.from.value&&r.to.value!==r.from.value?plus24(r.to.value):a>r.from.value&&r.to.value?plus24(r.to.value):r.to.value;
  return {kind:k,from:a,to:b,...(job?{no:v.slice(4),rate:o?.rate??hourlyCostOn(who,date)}:{name:o?.name||kindLabel(k)})};};
 return {node:el('div',{},list,more),value:()=>rows.map(valueOf).sort((a,b)=>a.from.localeCompare(b.from)),first:()=>rows[0]};
}
const MISSED_TIP='今は、シフトがあるのに、出勤の打刻がない日です。\n本人に確かめて、どちらかを選びます。\n\n・働いていた時：開始・終了と理由を入れて、「追加」を押します。\n・来なかった時：左下の「欠勤にする」を押します。\n\nどちらかを終えると、「打刻なし」は消えます。';
const APPROVE_USE='今は、打刻の修正の申請に、返事を待っている日です。\n\n① 開始・終了に入っている、申請の時間を確かめます。\n② 「承認して直す」を押します。\n\n勤務の記録が、申請の時間に直ります。\n直さない時は、左下の「申請を取り消す」を押します。';
// The day's record as the row says it: the times, else the absence put on the day.
const absence=(who,date)=>{const m=markOf(who,date);return m&&m.kind!=='late'?m:null;};
const recordNow=(who,date)=>{const p=punchOf(who,date),m=p?null:absence(who,date);return m?MARK_NAME[m.kind]:span(p);};
const punchTip=(who,date,p,ask,missed,gone)=>[ask?APPROVE_USE:missed?MISSED_TIP
 :p?'今の記録は、「'+recordNow(who,date)+'」です。\n\n① 正しい開始・終了と、種類の時間を入れます。\n② 理由を書きます。\n③ 「保存」を押します。\n\n稼働時間と給与は、直した時間で計算します。'
 :'今は、'+(gone?MARK_NAME[gone.kind]+'にした日です。':'勤務の記録がない日です。')+'\n\n① 実際に働いた開始・終了を入れます。\n② 理由を書きます。\n③ 「追加」を押します。\n\n稼働時間と給与に、この日の分が入ります。',
 gone?MARK_NAME[gone.kind]+'の印は、自動で外れます。':'',p||ask?'直す前の時刻・直した人・理由は、履歴に残ります。'+(ask?'':'\n記録を消すことはできません。'):'',
 p?.paid?'支払い済みの記録を直すと、承認と支払い済みが外れます。\n集計レポートの「締め」で、もう一度付けます。':'',p&&!ask?'勤務の記録は、スタッフを削除しても'+KEEP_YEARS+'年残ります。':''].filter(Boolean).join('\n\n');
const KIND_TIP=()=>'休憩や移動など、勤務の中の時間を分けて入れます。\n\n・'+kindLabel(UNPAID_KIND)+'：稼働時間と給与に入りません。\n・作業（受付番号）：その予約の作業時間にも入ります。\n・ほかの種類：稼働時間に入ります。\n\n種類は、設定の「勤怠管理」の「勤務の内訳」で足せます。';
function punchDialog(who,date,today,me,redraw,role){
 const p=punchOf(who,date),s=shiftOf(who,date),ask=fixAskOn(who,date),gone=absence(who,date);
 const from=timeInput(ask?.from||p?.from||s?.from||'09:00'),to=timeInput(ask?ask.to:p?p.to:s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：退勤を押し忘れたため、本人に確かめて直しました。'});
 if(ask)why.value='打刻の修正の申請：'+ask.why;
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),night=nightHint(fTo,from,to,date,t=>nightStart(who,date,t)),parts=partsEditor(p?.parts,()=>nightStart(who,date,from.value),who,date),fParts=field('種類',parts.node,600,'',KIND_TIP()),fWhy=field('理由',why,600);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+recordNow(who,date)),lockNote(p),p||s?dayLine(who,date,s,date===today?nowHM():''):null,
  ask?el('p',{class:'rough-shift-fixask'},el('strong',{text:'打刻の修正の申請（'+stamp(ask.t)+'）'}),el('span',{text:'申請の時間：'+time(ask.from)+'–'+time(ask.to)}),el('span',{text:'理由：'+ask.why})):null,
  el('div',{class:'root-setting-row'},fFrom,fTo),night.line,fParts,fWhy,kioskBox(p,who,date),historyBox(p?.edits||[]));
 // The request declined (取り消す, the word of 休暇の申請 too): the record stays as it was; the reason goes back to the person.
 const decline=ask?button('申請を取り消す',()=>declineFix(ask,me,redraw),{class:'rough-side'}):null;
 // 打刻なし (a shift, no clock-in): add the times the person worked, or record the day as 当日欠勤・病欠・無断欠勤 (When I Work:
 // Create time entry or Report Absence; Homebase: Add hours as scheduled or a no-show).
 const missed=!p&&!!s&&!markOf(who,date)&&date<=today;
 const absentBtn=missed?button('欠勤にする',()=>{node.dispatchEvent(new Event('close'));dayDialog(who,date,redraw,today,me,role,true);},{class:'rough-side'}):null;
 const node=roughDialog(ask?'打刻の修正を承認':p?'勤務の記録を直す':'勤務の記録を追加',body,{width:580,left:decline||absentBtn,saveLabel:ask?'承認して直す':p?'保存':'追加',tip:punchTip(who,date,p,ask,missed,gone),async onSave(){
  [fFrom,fTo,fParts,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(to.value&&to.value===from.value){fTo.setError('終了は開始と違う時刻にしてください。');to.focus();return '入力を確認してください。';}
  if(!to.value&&date<today){fTo.setError('終了を入れてください。');to.focus();return '入力を確認してください。';}
  const fromV=nightStart(who,date,from.value),toV=nightEnd(fromV,from.value,to.value),list=parts.value(),end=toV||(fromV>='24:00'?'47:59':'23:59');
  const stop=recordStop(who,date,fromV,toV);if(stop){(stop[0]==='from'?fFrom:fTo).setError(stop[1]);(stop[0]==='from'?from:to).focus();return '入力を確認してください。';}
  if(list.some(x=>notYet(date,x.to))){fParts.setError(NOT_YET);parts.first()?.kind.focus();return '入力を確認してください。';}
  const bad=list.findIndex((x,i)=>!(x.from&&x.to&&x.from<x.to)||x.from<fromV||x.to>end||i&&x.from<list[i-1].to);
  if(bad>=0){fParts.setError(list[bad].from&&list[bad].to&&list[bad].from<list[bad].to?'種類の時間は、開始と終了の間に、重ならないように入れてください。':'種類の終了は、開始より後にしてください。');parts.first()?.kind.focus();return '入力を確認してください。';}
  // A timer still running stays after the pieces; an end given stops it there, so the end comes after its start.
  const run=runOf(who,date);
  if(run&&toV&&toV<=run.from){fTo.setError('終了は、動いているタイマー（'+partName(run)+'、'+time(run.from)+' から）より後にしてください。');to.focus();return '入力を確認してください。';}
  if(run&&!to.value&&list.some(x=>x.to>run.from)){fParts.setError('種類の時間は、動いているタイマー（'+partName(run)+'、'+time(run.from)+' から）より前に入れてください。');parts.first()?.kind.focus();return '入力を確認してください。';}
  if(p&&p.from===fromV&&p.to===toV&&partsText(p)===partsText({parts:list})){fFrom.setError('記録が変わっていません。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('理由を入れてください。');why.focus();return '入力を確認してください。';}
  if(toV&&!await okLong([[from.value,to.value]]))return false;
  const marks=p?.kiosk;fixPunch(who,date,{from:fromV,to:toV,parts:list},why.value.trim(),me,nextStamp(p,NOW));
  if(marks){punchOf(who,date).kiosk=marks;keepShifts();}
  // Someone who worked was not absent: the mark goes (the counts read the marks), kept in 履歴 with the same reason.
  if(gone)setMark(who,date,null,why.value.trim(),nameOf(me),NOW);
  if(ask)Object.assign(ask,{state:'ok',by:nameOf(me),byId:idOf(me),at:NOW,seen:false});
  redraw();toast(nameOf(who)+'：'+dayText(date)+'の勤務の記録を'+(ask?'申請のとおりに直し':p?'直し':'追加し')+(gone?'、'+MARK_NAME[gone.kind]+'を外しました':'ました'));}});
}
// 打刻の修正を申請 (the person's own day, not paid yet): the times it should have been and why; 管理者権限以上 approves it
// (punchDialog). One request waits per day; asking again changes it, 申請を取り下げる takes it back.
const FIX_TIP=now=>'今の記録は、「'+now+'」です。\n打刻を忘れた時や、押し間違えた時に使います。\n\n① 正しい時間を入れます。\n② 理由を書きます（例：一緒にいた人、現場に着いた時刻）。\n③ 「申請」を押します。\n\n管理者が承認すると、記録が直ります。\n直した記録には「修正」の印が付き、履歴に残ります。\n返事を待つ間は、もう一度開くと、申請を直すことも取り下げることもできます。';
function fixAskDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date),ask=fixAskOn(who,date);
 const from=timeInput(ask?.from||p?.from||s?.from||'09:00'),to=timeInput(ask?ask.to:p?.to||s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：出勤を押し忘れました。8時には倉庫に来ていました。'});
 if(ask)why.value=ask.why;
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),night=nightHint(fTo,from,to,date,t=>nightStart(who,date,t)),fWhy=field('理由',why,600);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+recordNow(who,date)),p||s?dayLine(who,date,s,date===today?nowHM():''):null,el('div',{class:'root-setting-row'},fFrom,fTo),night.line,fWhy);
 const drop=ask?button('申請を取り下げる',async()=>{if(!await confirmPopup('申請を取り下げる',[dayText(date)+'の打刻の修正の申請を取り下げます。']))return;
  ask.state='drop';keepShifts();node.dispatchEvent(new Event('close'));redraw();toast('打刻の修正の申請を取り下げました');},{class:'rough-side'}):null;
 const node=roughDialog('打刻の修正を申請',body,{width:520,left:drop,saveLabel:ask?'申請を直す':'申請',tip:FIX_TIP(recordNow(who,date)),async onSave(){
  [fFrom,fTo,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value===from.value){fTo.setError(to.value?'終了は開始と違う時刻にしてください。':'終了を入れてください。');to.focus();return '入力を確認してください。';}
  const fromV=nightStart(who,date,from.value),toV=nightEnd(fromV,from.value,to.value),stop=recordStop(who,date,fromV,toV);
  if(stop){(stop[0]==='from'?fFrom:fTo).setError(stop[1]);(stop[0]==='from'?from:to).focus();return '入力を確認してください。';}
  if(p&&p.from===fromV&&p.to===toV){fFrom.setError('今の記録と同じ時間です。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('理由を入れてください。');why.focus();return '入力を確認してください。';}
  if(!await okLong([[from.value,to.value]]))return false;
  const x={from:fromV,to:toV,why:why.value.trim(),t:NOW};
  if(ask)Object.assign(ask,x);else fixAsks().push({id:'P-'+(fixAsks().length+1),who:idOf(who),date,...x,state:'wait'});
  keepShifts();redraw();toast(ask?'打刻の修正の申請を直しました':'打刻の修正を申請しました');}});
}
// Jobber's banner on an approved entry: 承認済み (corrected, it stays approved) or 支払い済み (corrected, it is taken off).
function lockNote(p){
 if(!p?.ok)return null;
 const text=p.paid?'支払い済み：'+p.paid.by+'（'+stamp(p.paid.t)+'）。直すと、承認と支払い済みが外れます。':'承認済み：'+p.ok.by+'（'+stamp(p.ok.t)+'）。直しても、承認済みのままです。';
 return el('p',{class:'rough-shift-lock'+(p.paid?' is-paid':''),role:'note'},icon('clipboard-check'),text);
}
// The phone app's notifications were off the last time this person opened it: a red bell with a line through it, right of the
// name (as 社内チャット marks a chat whose 通知 are off), so it covers neither the face nor the name.
const muted=who=>{const at=staffInfo(nameOf(who))?.notify;if(!at)return null;const d=new Date(at+'T12:00'),text='最後にアプリを開いた時（'+(d.getMonth()+1)+'/'+d.getDate()+'）、スマホの通知がオフでした。\n予定の変更が届かないことがあります。';
 return withTip(el('span',{class:'rough-shift-muted',role:'img','aria-label':'スマホの通知がオフ'},icon('bell-slash')),text);};

// The name of a pay period: the month its cutoff falls in (ジョブカン's 月度: 10日締めの12月度 is 11/11〜12/10,
// https://jobcan.zendesk.com/hc/ja/articles/12090844418201 ).
const payName=to=>(Number(to.slice(5,7)))+'月度';
// A person's pay period (給与の締め日) holding the day at (2026-12-15 本人「あと何回出ればいいかとかさ…あとプラス2日ぐらい休むかな
// とかさ、そういうのは考えられるようになる」): 出勤 (the days worked up to today, today's started shift too) and their hours,
// 予定 (the shifts still to come: from tomorrow, and today's when not started; not a day marked 欠勤・無断欠勤), and both together.
// over: {date: shift|null} counted instead of the kept days (a form being filled in).
function payCount(who,today,at=today,over={}){
 const [from,to]=payPeriodOf(at);let done=0,mins=0,plan=0;
 for(const d of datesIn(from,to)){const p=d<=today?punchOf(who,d):null;
  if(p){done++;mins+=paidMinutes(p);continue;}
  if(d<today)continue;
  const s=d in over?over[d]:plannedShift(who,d,today),mk=s?markOf(who,d):null;if(s&&!(mk&&mk.kind!=='late'))plan++;}
 return {from,to,done,mins,plan};
}
// 「12月度（11/11〜12/10）　出勤 7日・32.9時間　予定 1日（合わせて 8日）」: the hours only where there is room.
const payText=(c,hours=true,dates=true)=>payName(c.to)+(dates?'（'+periodShort(c)+'）　':'の')+'出勤 '+c.done+'日'+(hours?'・'+hoursText(c.mins/60):'')+'　予定 '+c.plan+'日（合わせて '+(c.done+c.plan)+'日）';
const PRESS_TIP='スタッフの代わりに、今の時刻で打刻します。\nスマホを忘れた時や、DAKOKUKUNが使えない時に使います。\n\n右下のボタンを押すと、すぐに記録されます。\n出退勤の表には、「代わりに打刻」と出ます。写真は付きません。\n\n時刻を直す時は、表のその日の行を押します。';
const payTip=admin=>'給与の締めの期間の日数です。\n\n・出勤：今日までに働いた日（勤務中の今日も入ります）\n・予定：これから働く日\n・合わせて：出勤と予定の合計\n\n稼働時間に、休憩は入りません。\n締め日は、'+(admin?'設定の「勤怠管理」で決めます。':'事業所が決めています。');
// The pay period line of a shift form, worked out again as the form changes (read: the days the form holds now).
function payLine(who,today,dates,read,admin){
 const box=el('div',{class:'rough-shift-paysum is-form'});
 const draw=()=>{const over=read(),ats=[...new Set(dates.map(d=>payPeriodOf(d)[0]))];
  box.replaceChildren(el('div',{},ats.map(at=>el('p',{},payText(payCount(who,today,at,over),false)))),infoTip(payTip(admin),'締めの期間の説明'));};
 draw();return {node:box,draw};
}
// 記録の一覧's 確認 choice (作業時間の記録's 確認条件: Stale, Zero-duration, Needs review).
const CHECKS=[['','すべての記録'],['need','確認が必要な記録（すべて）'],['missing','打刻なし'],['stale','16時間を超えて勤務中'],['zero','0分の記録'],['ask','調整中'],['before','早出した日'],['over','残業した日'],['late','遅刻した日'],['early','早退した日']];

export function roughShiftView(name='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin';
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 // list: the list on the 申請 page (wait・ok・no・missing). find: the name searched, kept while the tabs change. mark: the ask
 // opened from its card (社内チャット), its row marked.
 // planSpan: the shifts' 週 or 月度; doneSpan: the punches' 日, 週 or 月度.
 let planSpan=admin?'week':'pay',doneSpan=admin&&!soloStaff()?'day':'pay',payAt=ymd(new Date(NOW)),kindF='',checkF='',monday=mondayOf(NOW),mode='plan',dayAt=ymd(new Date(NOW)),find='',mark='',markDay='';
 // The second row (2026-12-21 本人「左の選ぶ欄で、どこを・誰を見るか」「右の札で、その中の何を見るか」): whoF, the people of シフト (all, day, night,
 // g:分類); picks, the labels chosen there (any number, a person shown when one of them fits); kinds, the kinds chosen on 対応が必要.
 // Kept for this person on this device (the name searched is not).
 const kept=lookOf(name);let whoF=kept.who||'all';const picks=new Set(kept.picks||[]),kinds=new Set(kept.kinds||[]),logPicks=new Set(kept.logs||[]),uses={...(kept.uses||{})};
 let mineLog=false;
 const keepNow=()=>keepLook(name,{who:whoF,picks:[...picks],kinds:[...kinds],logs:[...logPicks],uses});
 // 履歴 has a day of its own, so シフト and 出退勤 stay where they were: logAt (and findWas, the name searched there), seen by 日・月度・3か月 (three pay periods); logPicks: the labels added.
 let logSpan='quarter',logAt=ymd(new Date(NOW)),findWas='';
 // The days a link asks for (show=log's from・to) when they are none of the three lengths: logSpan 'range', from logAt to logTo. ‹ › go by as
 // many days; 今日 or a day picked is back to 3か月.
 let logTo='';
 // Come from a day's 勤怠の履歴 › 開く (2026-12-21 PM): every line of that person's day, the labels added kept but not applied (faded)
 // until the name or the day is left, or a label is added or taken off.
 let logFocus=null;
 const logPager=listPager('sukimakun-rough-shift-log-size',()=>paint());
 const label=el('span'),grid=el('div',{class:'rough-shift-grid'}),bar=el('div',{class:'rough-shift-bar'}),tools=el('div',{class:'rough-shift-tools'});
 // Row 1 in three parts, so that typing in the search is never cut by drawing again; under the table, マスの見方.
 const ownRow=el('div',{class:'rough-shift-ownrow'}),ctl=el('div',{class:'rough-shift-ctl'}),rowEnd=el('div',{class:'rough-shift-end'}),foot=el('div',{class:'rough-shift-foot'});
 // The numbers of the week shown (2026-12-13 本人「KPIカードみたいな…タップしたら、その次のページで、その詳細」): the
 // dashboard's cards, each opening its list on the 申請 page.
 const kpis=el('div',{class:'dashboard-kpis rough-dash-kpis rough-shift-kpis'});
 // What a card's short word stands for (its title).
 const CARD_FULL={late:'遅刻',absent:'当日欠勤',noshow:'無断欠勤',missing:'シフトが未提出',leave:'休暇の申請',fix:'打刻の修正の申請',pattern:'初期設定の変更の申請'};
 // What the section is for, on every tab but 出退勤 (doneTip). The steps stand where they are done: the labels' window, シフトを確定, the day's window.
 const SOLO_TIP='自分の働く日と、打刻した時刻を管理する画面です。\n\n・出退勤：打刻した時刻と、稼働時間を確かめます。\n・シフト：働く日と時間を決めます。\n・履歴：遅刻や休暇などの記録と、理由を見返します。\n\n月ごとの合計は、集計レポートの「スタッフ」で見ます。';
 const HEAD_TIP='スタッフの勤務を、予定から打刻までまとめて管理する画面です。\n\n・出退勤：打刻した時刻と、稼働時間を確かめます。\n・シフト：だれが、いつ働くかを決めます。\n・要対応：休暇や打刻の修正などの申請に、返事をします。\n\nふだんは、先のシフトを決めておき、当日は出退勤を確かめます。\nシフトに入っている人が、予約の担当を選ぶ時の候補になります。\n\n1人ずつの回数や月ごとの合計は、集計レポートの「スタッフ」で見ます。';
 const OWN_TIP='自分のシフトと打刻を見て、休みを申請する画面です。\n\n・出退勤：打刻した時刻と、稼働時間を確かめます。\n・シフト：働く日と時間を見ます。\n・申請：出した申請と、その返事を見ます。\n\n休みたい時は、画面の一番上の「休暇を申請」を押します。'+(submitOn()&&submits(name)?'\n次の期間の働ける日は、「シフトを提出」で出します。':'')+'\n\n「シフト」では、その期間の遅刻と欠勤の回数も出ます。\n休暇と「病欠」は、欠勤に数えません。';
 // Beside the page's name, so the three cards under it stay side by side with no gap (2026-12-16 本人).
 // The ⓘ beside the page's name is only the outline, on every tab (2026-12-25 本人: every section has one); 出退勤's also says what its words mean.
 const countTip=headInfo(!admin?OWN_TIP:soloStaff()?SOLO_TIP:HEAD_TIP,'勤怠管理の説明'),headTip=el('span',{class:'rough-head-tip'},countTip);
 // 名前で検索: the same box as 予約一覧's, rows narrowed as one types (Deputy's schedule has a name search). 管理者 only (the
 // others see their own row), and not for a one-person business. Kept in the page, so typing keeps the cursor.
 const search=el('input',{type:'search',placeholder:'名前で検索','aria-label':'スタッフの名前で検索',autocomplete:'off'});
 search.addEventListener('input',()=>{find=search.value;logPager.first();paint();});
 // The shown period opens a month to pick a day from, as on 予約スケジュール (rough-day-picker.js, the same part). By week, the 7 days from the day
 // pressed (2026-12-15 本人「9を押したら…勝手に調整される…だったらクリックさせんなよ」), ‹ › 7 days on from there;
 // by 日 the day itself; by 月度 the period that holds it. onScreen: the days now shown, shaded.
 // 週・月度 (日・3か月 on the others) are chosen from 「表示 ⌄」 at the row's right (2026-12-21 本人 案2); after ‹ › the way back to now in the length
 // shown (今日・今週・今月度). Seen by another length, the place kept is today if it was on the screen, or the day last looked at.
 let onScreen=[];
 const spansNow=()=>mode==='log'?LOG_SPANS:mode==='done'?doneSpans(soloStaff()):mode==='plan'||mode==='asks'&&!admin&&mineLog?PLAN_SPANS:[];
 const setSpan=v=>{const now=ymd(new Date(NOW)),at=onScreen.includes(now)?now:mode==='log'?onScreen.at(-1):onScreen[0];
  if(mode==='log'){logSpan=v;logAt=at;logPager.first();}
  else{if(mode==='done')doneSpan=v;else planSpan=v;if(v==='day')dayAt=at;else if(v==='pay')payAt=at;else monday=mondayOf(new Date(at+'T12:00'));}
  mark=markDay='';paint();};
 const rangeBtn=periodHeading(label,()=>pickPeriod({under:rangeBtn,at:()=>new Date((long()||quarter()?onScreen.at(-1):onScreen[0])+'T12:00'),today:ymd(new Date(NOW)),
  // The way back to now, in the length shown: 日・3か月 today, 週 this week from its Monday, 月度 the pay period holding today.
  now:()=>{const t=new Date(NOW);return {word:nowWord(),at:daily()||quarter()||ranged()||long()?t:mondayOf(t)};},
  isShown:d=>onScreen.includes(ymd(d)),
  pick:d=>{if(mode==='log'){if(ranged())logSpan='quarter';logAt=ymd(d);logPager.first();}else if(daily())dayAt=ymd(d);else if(long())payAt=ymd(d);else{monday=new Date(d);monday.setHours(12,0,0,0);}mark=markDay='';paint();}}));
 // 記録: the time types and the records to look at, as 作業時間の記録 had (種類・確認条件).
 // The same quiet boxes as シフト's 「全員 20人 ⌄」 (2026-12-21 PM): 並べ方 and 確認. The records to check are counted on the 確認 box (a small
 // round) and beside 確認が必要な記録 in its list, instead of words in the row, so the row fits.
 let needNow=0;
 const kindList=()=>[['',doneSpan==='day'?'1人1行':'1日ごと'],['each','1件ずつ（すべて）'],...[['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS].map(([v,l])=>[v,'1件ずつ：'+l])];
 const kindSel=shiftPill(pickBox('並べ方',()=>[{items:kindList().map(([v,label])=>({v,label}))}],()=>kindF,v=>{kindF=v;paint();},{plain:true}),'並べ方');
 const checkSel=shiftPill(pickBox('確認',()=>[{items:CHECKS.map(([v,label])=>({v,label,count:v==='need'&&needNow?needNow+'件':undefined}))}],()=>checkF,v=>{checkF=v;paint();},{plain:true,badge:()=>needNow}),'確認');
 // 履歴: one item, in the same place as 出退勤's boxes. The coloured labels count the people of シフト, so they are not here
 // (2026-12-19 本人「この部分って関係ないもんね。全体に関係するものだから」).
 // 履歴's labels (2026-12-21 本人「同じセクション内だったら、操作方法が同じ方が分かりやすい」): the same ＋ as 承認's, kept apart from them.
 const LOG_LABELS=[['late','遅刻'],['absent','当欠'],['sick','病欠'],['noshow','無欠'],['leave','休暇'],['fix','打刻の修正'],['pattern','初期設定の変更'],['adjust','調整の依頼'],['import','CSVの取り込み']];
 const logSel=el('span',{class:'rough-shift-logpicks'});
 const filters=el('div',{class:'filters rough-shift-filters',role:'search','aria-label':'勤務の記録を絞り込む'},logSel,kindSel,checkSel,tools);
 // One row (2026-12-21 本人 案2「日付のやつが起点になっちゃってる」): on the left the period as the row's heading, ‹ › and the way back to now;
 // on the right, quiet boxes of one look: what to see (the pulldown and its labels, 出退勤's lists), 表示 (the length), the search. The table
 // starts right under it. The section's switch stands in the page's head, beside its name.
 const findBox=searchBox(search),[before,today0,after]=stepButtons(n=>move(n)),viewSlot=el('span',{class:'rough-shift-spans'}),subSlot=el('span',{class:'rough-shift-subs',hidden:''});
 // Two rows (2026-12-22 本人 v3, Jobber's timesheets): the period, ← → and the way back to now, the length at the right end; under them what to
 // see (the round labels, 札, ＋) and at the right end the search.
 const row1=el('div',{class:'rough-shift-row1'}),row2=el('div',{class:'rough-shift-row2'}),askAdd=el('span',{class:'rough-shift-askadd',hidden:''});
 rangeBtn.querySelector('.fa-chevron-down')?.replaceWith(shiftMark('dn'));before.replaceChildren(shiftMark('l'));after.replaceChildren(shiftMark('r'));
 today0.classList.add('rough-shift-now');ctl.append(rangeBtn,before,after,today0);row1.append(ctl,subSlot,viewSlot,askAdd);row2.append(kpis,filters,findBox);bar.append(row1,row2);
 // 日・3か月 今日, 週 今週, 月度 今月度: the same words as the month's own button.
 const nowWord=()=>daily()||quarter()||ranged()?'今日':long()?'今月度':'今週';
 // All three words stand in the box, one shown: it keeps the widest one's width in any language, so ‹ › after it stand still.
 const NOW_WORDS=['今日','今週','今月度'];
 const hits=who=>{const q=find.trim().toLowerCase();return !q||nameOf(who).toLowerCase().includes(q);};
 // What the table shows now: the shifts' period or the punches'. 申請 goes by the week.
 const spanNow=()=>mode==='log'?logSpan:mode==='done'?doneSpan:mode==='plan'||mode==='asks'&&!admin&&mineLog?planSpan:'week';
 // 週 or 月度 : the pay period of 給与の締め日, every day of it in one table (2026-12-15 本人「締め日内で、今自分が何日出勤しているか
 // っていうのがわかる」).
 const long=()=>spanNow()==='pay';
 // 日 (出退勤 only; 2026-12-18 本人「日々っていうのは、いらないんだよね。シフトは」): one day, a line a person.
 const daily=()=>spanNow()==='day';
 const quarter=()=>spanNow()==='quarter',ranged=()=>spanNow()==='range';
 const back=(at,n)=>{let p=payPeriodOf(at);for(;n>0;n--){const d=new Date(p[0]+'T12:00');d.setDate(d.getDate()-1);p=payPeriodOf(ymd(d));}return p;};
 const logEnds=()=>daily()?[logAt,logAt]:ranged()?[logAt,logTo]:quarter()?[back(logAt,2)[0],payPeriodOf(logAt)[1]]:payPeriodOf(logAt);
 const nextTo=(ends,n)=>{const d=new Date(ends[n>0?1:0]+'T12:00');d.setDate(d.getDate()+n);return d;};
 const move=n=>{if(ranged()&&n){const by=d=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n*onScreen.length);return ymd(x);};logAt=by(logAt);logTo=by(logTo);logPager.first();}
  else if(mode==='log'){if(ranged())logSpan='quarter';logAt=n===0?ymd(new Date(NOW)):ymd(nextTo(logEnds(),n));
   // 3か月 goes on by its own length, so no month is seen twice or missed.
   if(n>0&&quarter())for(let i=0;i<2;i++)logAt=ymd(nextTo(payPeriodOf(logAt),1));logPager.first();}
  else if(daily())dayAt=n===0?ymd(new Date(NOW)):ymd(nextTo([dayAt,dayAt],n));
  else if(long())payAt=n===0?ymd(new Date(NOW)):ymd(nextTo(payPeriodOf(payAt),n));
  else if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);mark=markDay='';paint();};
 // 予定 (the shifts), 実績 (出勤・退勤 pressed on the dashboard), 申請 (休暇の申請 and シフトの提出), 
 // one at a time.
 const tabs=switchGroup;
 // One sheet that holds the bar, the numbers and the table. 勤怠管理 is the shifts (週・月度・承認); the punches stand apart in 出退勤,
 // and the sums of both are 集計レポート's (2026-12-18 本人「出退勤はあくまでも打刻」「何かしらのデータを取りたいのであれば…集計レポート」).
 // 承認 for those who answer the asks, 申請 for those who make them (同 本人「承認っていう名目の方が分かりやすくない？」).
 const sheet=el('div',{class:'rough-board'});
 // 対応が必要 (2026-12-21 本人): every ask waiting for an answer, 休暇・打刻の修正・初期設定の変更 (waitingAsks, the one list the bell reads too).
 const waiting=()=>waitingAsks();
 // The switch says 要対応, as long as シフト (2026-12-21 本人「最初から要対応のつもり」); elsewhere (ダッシュボード・予約一覧・鈴・
 // 社内チャットのカード) it stays 対応が必要, the same meaning.
 const asksWord=()=>{if(!admin)return '申請';const n=waiting().length;return n?['要対応',el('b',{class:'rough-shift-waiting','aria-label':'調整中 '+n+'件',text:n})]:'要対応';};
 // The section's own switch, the same on every tab; the periods each tab can be seen by stand beside the date (spansNow).
 // 出退勤・シフト・要対応 in one switch beside the page's name (2026-12-21 本人 案2, as ServiceLife's head). 承認 and 履歴 are in 要対応,
 // chosen by the pulldown at the start of its tools. A one-person business has no asks: シフト and 履歴.
 const boardViews=solo=>[[['done','出退勤']],[['plan','シフト'],...(solo?admin?[['log','履歴']]:[]:[['asks',asksWord()]])]];
 const switchNow=()=>mode==='log'&&!soloStaff()?'asks':mode;
 const setMine=v=>{mineLog=v==='log';mode='asks';mark='';paint();};
 const setNeed=v=>{if(v==='log'&&mode!=='log')findWas=find;else if(v!=='log'&&mode==='log')find=search.value=findWas;mode=v;mark=markDay='';paint();};
 // 対応が必要 opens on 承認 while an ask waits, else on 履歴.
 const goBoard=v=>{if(v==='asks'&&!admin&&mode!=='asks'){mineLog=false;return setMine(myAsks([]).length?'asks':'log');}
  if(v==='asks'&&admin&&!soloStaff()&&mode!=='asks'&&mode!=='log')v=waiting().length?'asks':'log';if(v==='asks'&&mode==='log'&&admin)v='log';setNeed(v);};
 const needPick=shiftPill(pickBox(admin?'要対応の表示':'申請の表示',()=>[{items:[{v:'asks',label:admin?'承認':'申請'},{v:'log',label:'履歴'}]}],()=>admin?mode==='log'?'log':'asks':mineLog?'log':'asks',v=>admin?setNeed(v):setMine(v)),'表示');
 const PLAN_SPANS=[['week','週'],['pay','月度']];
 // 日 only where there is more than one person to list.
 const doneSpans=solo=>[...(admin&&!solo?[['day','日']]:[]),['week','週'],['pay','月度']];
 const LOG_SPANS=[['day','日'],['pay','月度'],['quarter','3か月']];
 // 「開く」 of a shift's window: that person's lines of that day; 月度 and 3か月 then show the same person over a longer time.
 const goLog=(who,d)=>{if(mode!=='log')findWas=find;mode='log';logSpan='day';logAt=d;find=search.value=soloStaff()?'':nameOf(who);logFocus={find,at:d,span:logSpan};logPager.first();paint();};
 const focusNow=()=>{if(logFocus&&!(mode==='log'&&logSpan===logFocus.span&&logAt===logFocus.at&&find===logFocus.find))logFocus=null;return !!logFocus;};
 // A link to one person's 履歴 (show=log): the days from・to, or 3か月 as it opens. id: two people of one name are not mixed.
 const openLogOf=(who,from,to)=>{const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&ymd(new Date(d+'T12:00'))===d;findWas=find;mode='log';
  if(day(from)&&day(to)&&from<=to){logAt=to;logSpan=from===to?'day':['pay','quarter'].find(v=>{logSpan=v;return logEnds().join()===from+','+to;})||'range';if(ranged()){logAt=from;logTo=to;}}
  find=search.value=soloStaff()?'':nameOf(who);logFocus={find,at:logAt,span:logSpan,id:soloStaff()?'':who};logPager.first();};
 // From a shift's window to that day's punches, its row marked.
 const goPunches=(who,d)=>{mode='done';doneSpan=admin&&!soloStaff()?'day':'week';dayAt=d;monday=mondayOf(new Date(d+'T12:00'));kindF=checkF='';markDay=idOf(who)+'|'+d;paint();
  // The row brought into the table's own window; the page itself stays at its top.
  const row=grid.querySelector('tr.is-marked'),box=row?.closest('.table-scroll');if(box)box.scrollTop=row.offsetTop-box.clientHeight/2;};
 // Staff other than 管理者 see only their own row and cannot change it.
 function paint(){
  const today=ymd(new Date(NOW)),solo=soloStaff();
  if(solo&&mode==='asks')mode='plan';
  const o=submitOn()&&(admin||submits(name))?openPeriod(today):null;
  node.className='dashboard-content rough-tool rough-shift is-board is-cards is-'+mode;
  const listing=mode==='done';if(listing&&!doneSpans(solo).some(([v])=>v===doneSpan))doneSpan='pay';
  // The person's own steps (担当スタッフ): ask for days off, and hand in the next period. Used from every tab, so they stand at the top of the page, where 管理者 has DAKOKUKUN.
  const own=!admin&&!solo?[button([icon('plus'),' 休暇を申請'],()=>askDialog(name,today,paint),{class:'primary'}),
   ...(o?[button([icon('paper-plane'),' '+(subOf(name,o.from)?'提出を直す':'シフトを提出')],()=>submitDialog(name,o,name,today,paint),{class:'primary'})]:[])]:[];
  ownRow.replaceChildren(...own);rowEnd.replaceChildren(tabs(boardViews(solo).flat(),switchNow(),goBoard,'勤怠管理の表示'));
  // 表示 keeps its place where a tab has no length to choose (承認), so the search beside it stands still.
  const spans=spansNow();viewSlot.classList.toggle('is-blank',!spans.length);viewSlot.replaceChildren(spanSwitch(spans.length?spans:[['week','週']],spanNow(),setSpan));
  const days=mode==='log'?datesIn(...logEnds()):daily()?[dayAt]:long()?datesIn(...payPeriodOf(payAt)):[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);});
  onScreen=days;
  const log=mode==='log'?logFound(days):null;
  if(pickerOpen&&(mode!==pickerMode||solo))shutPicker();
  kpis.replaceChildren(...(!listing&&!log&&!solo?cards(days,today,o):[]));
  // 承認's 休暇を追加 at the first row's right end, over the search: 承認 has no length to choose, whose place this is.
  const adding=admin&&mode==='asks'&&!solo;askAdd.hidden=!adding;askAdd.replaceChildren(...(adding?[button([icon('plus'),' 休暇を追加'],()=>leaveDialog('',name,today,paint),{class:'primary rough-shift-addleave'})]:[]));
  kpis.hidden=listing||!kpis.childElementCount;headTip.replaceChildren(listing?doneTip(days.at(-1)):countTip);
  findBox.hidden=!admin||solo;
  paintSubs(days,today,o);
  filters.hidden=!listing&&!log;logSel.hidden=!log;
  logSel.replaceChildren(...(log?labelRow({id:'log',set:logPicks,labels:LOG_LABELS,count:k=>log.filter(r=>r.k===k).length+'件',paused:focusNow()}):[]));kindSel.hidden=checkSel.hidden=!listing;
  // 対応が必要's pulldown stands first in whichever second row is shown (承認: the labels; 履歴: the item box).
  needPick.mark();needPick.hidden=!(!solo&&(admin?mode==='asks'||mode==='log':mode==='asks'));if(!needPick.hidden&&log)filters.prepend(needPick);
  // 承認 lists every ask waiting, whatever the period: the date says so, its arrows not pressable.
  const allSpan=mode==='asks'&&(admin||!mineLog);for(const b of [before,after,rangeBtn,today0])b.disabled=allSpan;today0.replaceChildren(...NOW_WORDS.map(w=>el('span',{class:w===nowWord()?'is-on':'',text:w})));today0.setAttribute('aria-label',nowWord());for(const b of [today0,before,after])b.classList.toggle('is-blank',allSpan);
  if(listing){
   if(!kindList().some(([v])=>v===kindF))kindF='';kindSel.mark();checkSel.mark();}
  foot.replaceChildren();
  tools.replaceChildren();
  label.textContent=allSpan?'全部の期間':shiftTitle(days[0],days.at(-1));
  if(log)return paintLog(log);
  if(mode==='asks')return admin?paintNeeds(today):paintMine(days,today);
  if(listing)return daily()&&!kindF?paintDay(dayAt,today):paintRecords(days,today);
  paintWeek(days,today);
 }
 // 履歴: the lines of the days shown for the names searched, then those of the item chosen.
 function logFound(days){const from=days[0],to=days.at(-1);const id=focusNow()?logFocus.id:'';return logRows().filter(r=>r.date<=to&&r.to>=from&&(id?r.who===id:hits(r.who)));}
 function paintLog(found){
  const rows=found.filter(r=>focusNow()||!logPicks.size||logPicks.has(r.k));
  grid.replaceChildren(logTable(logPager.cut(rows),who=>{find=search.value=nameOf(who);logPager.first();paint();},find.trim()||logPicks.size&&!logFocus?'該当する記録はありません。':'この期間に、理由を書いた記録はありません。',{heads:whoHeads(),cells:(who,node)=>whoCells(who,false,node),banded}));
  foot.replaceChildren(logPager.node);
 }
 // The second row (2026-12-21 本人「左の選ぶ欄で、どこを・誰を見るか」→「右の札で、その中の何を見るか（いくつでも組み合わせる）」→「名前で検索で
 // 1人に」). シフト: the pulldown (全員, 日勤・夜勤, each 分類, with their numbers), then 遅刻・当欠・無欠・未提出, each the people of the
 // pulldown with one in the days shown (Connecteam's Attendance puts the count of the people late at the top; Deputy's Attendance and
 // absence report its numbers above the people). Pressed (管理者権限以上), only those people stand on the table, any number of labels
 // together (a person with one of them), × or a second press taking one off. A label counts people, so its number is the rows left.
 // 担当スタッフ: their own numbers, not pressable. A label at 0 keeps its place.
 const ATT=[['late','遅刻'],['absent','当欠'],['noshow','無欠']],PLAN_PICKS=[...ATT.map(([k])=>k),'missing'];
 // Those on the table: 出退勤 everyone, as the punches are of everyone; the shifts those whose 分類 is on them (設定).
 // Those taken off the staff list stand on the days gone by they had a shift or a 休暇 on (出退勤: or a punch), by their IDs.
 const staffNow=()=>{const all=admin?people(name):[name];return mode==='done'?all:onShifts(all,mode==='plan'?onScreen:[]);};
 const goneOn=days=>{const now=ymd(new Date(NOW));return !admin||!['plan','done'].includes(mode)?[]:formerWith(days,(id,d)=>d<=now&&shiftOf(id,d)||mode==='done'&&punchOf(id,d));};
 const roster=()=>[...staffNow(),...(mode==='plan'?goneOn(onScreen):[])];
 const headCount=()=>roster().length;
 // 日勤・夜勤 from the shifts of the days shown (2026-12-21 本人「スイッチの権限を特設する必要がなく」): a person with both is in both.
 const bandOf=s=>isNight(s)?'night':'day';
 const bandsOf=(w,days,today)=>new Set(days.map(d=>plannedShift(w,d,today)).filter(Boolean).map(bandOf));
 const anyNight=(days,today)=>roster().some(w=>bandsOf(w,days,today).has('night'));
 const whoNow=(days,today)=>{const v=whoF;if(v==='night'||v==='day')return anyNight(days,today)?v:'all';if(v.startsWith('g:'))return roster().some(w=>'g:'+teamOf(w)===v)?v:'all';return 'all';};
 const basePeople=(days,today)=>{const v=whoNow(days,today),all=roster();
  return v==='all'?all:v.startsWith('g:')?all.filter(w=>'g:'+teamOf(w)===v):all.filter(w=>bandsOf(w,days,today).has(v));};
 // The people a label picks (ids) among those of the pulldown; on 日勤・夜勤 only the days of that time count.
 function pickedOf(k,days,today,o,list=basePeople(days,today)){
  const v=whoNow(days,today),band=v==='day'||v==='night'?v:'';
  if(k==='missing')return new Set(o&&o.from<=days.at(-1)&&days[0]<=o.to?missing(o.from,today).filter(id=>list.some(w=>idOf(w)===id)):[]);
  return new Set(list.filter(w=>days.some(d=>{const s=shiftOf(w,d);return s&&(!band||bandOf(s)===band)&&markOf(w,d)?.kind===k;})).map(idOf));
 }
 // The people on シフト's table now: those of the pulldown, and of the labels chosen when any.
 function shownIds(days,today,o){const list=basePeople(days,today),ids=new Set(list.map(idOf));if(!picks.size)return ids;
  const out=new Set();for(const k of picks)for(const id of pickedOf(k,days,today,o,list))out.add(id);return out;}
 const chip=(k,l,v,{on=false,press=null,hot=false}={})=>{const cls='dashboard-kpi rough-dash-kpi rough-shift-kpi is-'+k+(on?' is-on':''),
  inner=[el('small',{text:l}),el('strong',{class:hot?'is-hot':''},v),on?el('i',{class:'rough-shift-kpix','aria-hidden':'true',text:'×'}):null];
  return press?button(inner,press,{class:cls,'aria-pressed':String(on),title:on?CARD_FULL[k]+'を外す':CARD_FULL[k]+'だけを表示'}):el('div',{class:cls,title:CARD_FULL[k]},inner);};
 // 予約一覧's words for the people of each part of the pulldown.
 function whoPick(days,today){
  const all=roster(),night=anyNight(days,today),count=l=>l.length+'人';
  const parts=[{items:[{v:'all',label:'全員',count:count(all)}]},
   {head:'時間帯',items:night?[['day','日勤'],['night','夜勤']].map(([v,label])=>({v,label,count:count(all.filter(w=>bandsOf(w,days,today).has(v)))})):[]},
   {head:'分類',items:groupsEver().map(x=>({v:'g:'+x.id,label:x.name,list:all.filter(w=>teamOf(w)===x.id)})).filter(x=>x.list.length).map(({v,label,list})=>({v,label,count:count(list)}))}];
  return shiftPill(pickBox('表示するスタッフ',()=>parts,()=>whoNow(days,today),v=>{whoF=v;mark='';keepNow();paint();}),'分類');
 }
 // シフト's labels (2026-12-21 本人「表示件数イコール必要なスタッフ」): as a shop's filters, a label added stays until its own × takes it
 // off, opened again or on another period (Shopify's admin: Add filter, chosen ones as removable tags, Clear all;
 // https://polaris.shopify.com/components/filters ). The table shows the people of any label added. ＋ opens 「札を選ぶ」 beneath it:
 // 札 (every label) and よく使う札 (the ones this person added most on this device), ticked to add at once.
 const labelsNow=o=>[...ATT,...(submitOn()?[['missing','未提出']]:[])];
 // One part for every row of labels (シフト and 対応が必要, 2026-12-21 本人「その方が分かりやすい」): rows({set, labels:[[k,label]],
 // count:k=>'n人'}) gives the labels added (each with its ×), ＋ and すべて外す. The labels of both rows are kept in one map of uses
 // (their keys differ), so よく使う札 is each row's own.
 let pickerOpen=false,pickerNode=null,pickerFocus='',pickerMode='';
 const useKey=(id,k)=>(id?id+':':'')+k;
 const setLabels=(spec,ks,on)=>{const {set,id=''}=spec;for(const k of ks){if(on&&!set.has(k)){set.add(k);uses[useKey(id,k)]=(uses[useKey(id,k)]||0)+1;}else if(!on)set.delete(k);}mark='';if(id==='log'){logFocus=null;logPager.first();}keepNow();paint();};
 const shutPicker=()=>{pickerOpen=false;pickerNode?.remove();pickerNode=null;removeEventListener('pointerdown',awayPicker,true);removeEventListener('keydown',escPicker,true);removeEventListener('resize',shutPicker);removeEventListener('scroll',scrollPicker,true);pickerFocus='';};
 const scrollPicker=e=>{if(!pickerNode?.contains(e.target))shutPicker();};
 const awayPicker=e=>{if(!pickerNode||pickerNode.contains(e.target)||e.target.closest?.('.rough-shift-addpick'))return;shutPicker();};
 const escPicker=e=>{if(e.key==='Escape'){e.stopPropagation();shutPicker();node.querySelector('.rough-shift-addpick')?.focus();}};
 // The steps of the labels: what is on the table now, how to narrow it, what is left.
 const pickTip=({set,id='',tip=''})=>{const what=id==='log'?'記録':set===kinds?'申請':'スタッフ';
  return '今は、'+(set.size&&!(id==='log'&&focusNow())?'札に当てはまる'+what+'だけが並んでいます。':what+'が'+(set===picks?'全員':'全部')+'並んでいます。')+'\n\n① 見たい札にチェックを入れます。\n② 元に戻す時は、足した札の右上の×を押します。\n\nどれかの札に当てはまる'+what+'だけが、表に残ります。\n足した札は、次に開いた時も残ります。'+tip;};
 function drawPicker(spec,plus){
  const {set,labels,count,id=''}=spec,u=k=>uses[useKey(id,k)]||0,often=labels.filter(([k])=>u(k)>0).sort((a,b)=>u(b[0])-u(a[0]));
  const part=(head,items)=>el('section',{class:'rough-pickset'},el('div',{class:'rough-pickset-head'},el('span',{text:head}),button('すべて選択',()=>setLabels(spec,items.map(([k])=>k),true),{class:'rough-pickset-all',disabled:items.every(([k])=>set.has(k))})),
   el('div',{class:'rough-pickset-grid'},items.map(([k,l])=>{const box=el('input',{type:'checkbox'});box.checked=set.has(k);box.dataset.k=k;
    box.addEventListener('change',()=>{pickerFocus=k;setLabels(spec,[k],box.checked);});
    return el('label',{class:'rough-pickset-item is-'+k},box,el('i',{class:'rough-pickset-dot','aria-hidden':'true'}),el('span',{class:'rough-pickset-name',text:l}),el('b',{text:count(k)}));})));
  const panel=el('div',{class:'rough-pickpanel'+(id?' is-'+id:''),role:'dialog','aria-label':'札を選ぶ'},
   el('header',{},el('strong',{},'札を選ぶ',infoTip(pickTip(spec),'札を選ぶの説明')),button('×',()=>{shutPicker();plus.focus();},{class:'rough-pickpanel-x','aria-label':'閉じる'})),
   part('札',labels),often.length?part('よく使う札',often):null);
  const r=plus.getBoundingClientRect();Object.assign(panel.style,{left:Math.round(r.left)+'px',top:Math.round(r.bottom+6)+'px'});
  pickerNode?.remove();pickerNode=panel;document.body.append(panel);
  const over=panel.getBoundingClientRect().right-innerWidth+8;if(over>0)panel.style.left=Math.round(r.left-over)+'px';
  if(pickerFocus)panel.querySelector('input[data-k="'+pickerFocus+'"]')?.focus();
 }
 function openPicker(spec,plus){if(pickerOpen)return shutPicker();pickerOpen=true;pickerMode=mode;drawPicker(spec,plus);
  addEventListener('pointerdown',awayPicker,true);addEventListener('keydown',escPicker,true);addEventListener('resize',shutPicker);addEventListener('scroll',scrollPicker,true);pickerNode.querySelector('input')?.focus();}
 function labelRow(spec){
  const {set,labels,count,paused=false}=spec;for(const k of [...set])if(!labels.some(([v])=>v===k))set.delete(k);
  // paused: kept, faded and not pressable, while 履歴 shows a day opened from its cell whole.
  const added=labels.filter(([k])=>set.has(k)).map(([k,l])=>{const t=count(k);
   return el('span',{class:'rough-shift-added'+(paused?' is-paused':''),title:paused?(logSpan==='day'?'この日':'この人')+'の記録を全部出しています。種類で絞る時は、名前か日付の絞り込みを外してください。':null},chip(k,l,t,{hot:parseInt(t,10)>0}),button('×',()=>setLabels(spec,[k],false),{class:'rough-shift-addedx','aria-label':l+'を外す',title:l+'を外す',disabled:paused}));});
  const plus=button('＋',()=>openPicker(spec,plus),{class:'rough-shift-addpick','aria-label':'絞り込みを追加',title:'絞り込みを追加','aria-haspopup':'dialog'});
  if(pickerOpen)queueMicrotask(()=>plus.isConnected?drawPicker(spec,plus):shutPicker());
  return [...added,plus,set.size>1?button('すべて外す',()=>setLabels(spec,[...set],false),{class:'rough-shift-clearpicks'}):null].filter(Boolean);
 }
 function cards(days,today,o){
  const from=days[0],to=days.at(-1);
  if(mode==='asks')return [needPick,...askChips(admin?waiting():myAsks(days))];
  if(!admin){const mine=trendOf(name,from,to),open=o&&o.from<=to&&from<=o.to&&submits(name)&&!subOf(name,o.from)?1:0;
   return [...ATT.map(([k,l])=>chip(k,l,mine[k]+'回',{hot:mine[k]>0})),...(o?[chip('missing','未提出',open+'件',{hot:open>0})]:[])];}
  const list=basePeople(days,today);
  const tip='\n\n・数字：左の「分類」で選んだスタッフのうち、当てはまる人数\n・当欠：休むと連絡があった欠勤\n・無欠：連絡のない欠勤'+(submitOn()?'\n・未提出：提出を受け付けている期間に、まだ出していない人':'')+(anyNight(days,today)?'\n・夜勤（左の「分類」）：0時をまたぐか、18時以降に始まるシフト':'')+'\n\n休暇と「病欠」は、欠勤に数えません。';
  const row=labelRow({set:picks,tip,labels:labelsNow(o),count:k=>pickedOf(k,days,today,o,list).size+'人'});
  return [whoPick(days,today),...row].filter(Boolean);
 }
 // シフトの提出 at the first row's right, left of the length (2026-12-23 本人; 管理者権限以上): 「提出済み 3/20人」 opening its list, and シフトを確定.
 // Only while the period handed in now is on the screen (named on the button where other days are shown too), so none out of sight is decided;
 // a period decided already says so in their place.
 let subsOpen=false,subBtn=null;
 const subsPanel=submitsPanel({people:()=>groupsEver().flatMap(g=>askedToSubmit().filter(w=>teamOf(w)===g.id)),edit:who=>{const t=ymd(new Date(NOW)),o=openPeriod(t);if(o)submitDialog(who,o,name,t,paint,admin);},
  under:()=>subBtn,right:()=>viewSlot,onShut:()=>{subsOpen=false;subBtn?.setAttribute('aria-expanded','false');}});
 const drawSubs=()=>{const t=ymd(new Date(NOW)),o=openPeriod(t);if(o&&subBtn){subsPanel.draw(o,t);subBtn.setAttribute('aria-expanded','true');}};
 function paintSubs(days,today,o){
  const from=days[0],to=days.at(-1),on=admin&&mode==='plan'&&submitOn(),here=on&&o&&o.from<=to&&from<=o.to,decided=on&&!here&&(shiftState.decided||[]).some(d=>d.from<=to&&from<=d.to);
  subBtn=here?button([el('span',{text:'提出済み'}),el('span',{text:submittedCount(o.from,today)+'/'+askedToSubmit().length+'人'}),shiftMark('dn')],()=>{if(subsPanel.isOpen())return subsPanel.shut();subsOpen=true;drawSubs();},{class:'rough-shift-subbtn','aria-haspopup':'dialog','aria-expanded':'false'}):null;
  subSlot.hidden=!here&&!decided;
  subSlot.replaceChildren(...(here?[subBtn,button('シフトを確定'+(from<o.from||o.to<to?'（'+periodShort(o)+'）':''),()=>decidePeriod(o,name,today,paint),{class:'primary rough-shift-decide'})]
   :decided?[withTip(el('span',{class:'rough-bk-dot is-green rough-shift-decided',text:'確定済み'}),'この期間のシフトは、確定しています。'+(o?'\n次の期間（'+periodShort(o)+'）は、その期間を開くと確定できます。':''))]:[]));
  if(!subsOpen)return;
  if(!here)subsPanel.shut();else if(node.isConnected)drawSubs();
 }
 // 対応が必要's labels: 休暇・打刻の修正・初期設定の変更, each the asks of its kind (0 keeps its place), chosen as シフト's are.
 const askChips=list=>labelRow({set:kinds,labels:ASK_TYPES,count:k=>list.filter(x=>x.type===k).length+'件'});
 // What one person's day shows (予定 or 実績), the same in every look: its state, words and what pressing it opens.
 function dayModel(who,date,today,as=mode){
  if(as==='done'){const p=punchOf(who,date),s=shiftOf(who,date),mk=s?markOf(who,date):null,gone=!p&&mk&&mk.kind!=='late'&&date<=today;
   const fx=fixAskOn(who,date),own=idOf(who)===idOf(name);
   // 打刻なし: a shift and no clock-in, once its start has passed (When I Work shows Missed Clock In from the shift's start,
   // https://help.wheniwork.com/articles/attendance-notices-computer ); before it, the person is only not there yet.
   const missed=!p&&!gone&&!!s&&(date<today||date===today&&nowHM()>=s.from);
   const state=fx?'ask':p?(p.to?'work':'open'):gone?mk.kind:missed?'missing':'none',text=fx?'調整中':p?span(p):gone?markText(mk):missed?'打刻なし':'—';
   return {who,date,state,text,punch:p?time(p.from)+'–'+(p.to?time(p.to):''):'',from:p?.from,to:p?(p.to||(date===today?hm(NOW).padStart(5,'0'):p.from)):null,plan:s,fixed:!!p?.edits?.some(e=>!e.kind),ok:!!p?.ok,paid:!!p?.paid,
    aria:nameOf(who)+' '+dayText(date)+'の勤務の記録：'+text+(fx?'（打刻の修正が調整中）':'')+(p?.paid?'（支払い済み）':p?.ok?'（承認済み）':''),
    open:date>today?null:admin?()=>punchDialog(who,date,today,name,paint,role):own&&!p?.paid&&(p?.to||s)?()=>fixAskDialog(who,date,today,name,paint):null};}
  const own=ownDay(who,date),onLeave=!!leaveIdOn(who,date),draft=!own&&!onLeave&&undecided(date,today),wish=draft?wishOf(who,date):undefined,asked=wishedOff(who,date),here=staffInfo(nameOf(who))?.id===idOf(who)&&(date<today||inShift(who));
  // 勤怠 says only how the person was (2026-12-13 本人): a day off is 休み whatever was booked on it (予約一覧 asks for the
  // change, 担当の変更が必要), and 遅刻・欠勤・無断欠勤 show over the shift, which stays as it was.
  const s=shownShift(who,date,today),books=bookingsOf(who,date),ask=askOn(who,date),mk=s?markOf(who,date):null,shut=!own&&closedDay(date),adj=date>=today&&here?adjustOn(who,date):null;
  const state=s&&mk?mk.kind:adj||s&&ask?'ask':s?'work':onLeave?'leave':'off';
  const text={work:s&&time(s.from)+'–'+time(s.to),late:s&&time(s.from)+'–'+time(s.to),absent:markText(mk),sick:markText(mk),noshow:markText(mk),ask:s?time(s.from)+'–'+time(s.to):'休み',leave:'休暇',off:shut||(asked?'休み希望':'休み')}[state];
  const lateFrom=mk?.kind==='late'&&s?(m=>pad(Math.floor(m/60))+':'+pad(m%60))(Math.min(toMin(s.to),toMin(s.from)+mk.min)):null;
  // Under the shift, in small words: how late, or what is waited for (the shift stays in sight, 2026-12-16 本人「もともとシフトが何時から
  // 何時に入っていて、それに対して遅刻が何分なのか」).
  const under=state==='late'?markText(mk):state==='ask'?'調整中':'';
  return {who,date,state,text,under,plain:s?time(s.from)+'–'+time(s.to):'',from:lateFrom||s?.from,to:s?.to,books,wish:state==='off'&&asked,changed:!!own||onLeave,draft,closed:!!shut,
   aria:nameOf(who)+' '+dayText(date)+'：'+(s?time(s.from)+'–'+time(s.to)+(mk?'（'+(mk.kind==='late'?'遅刻'+mk.min+'分':MARK_NAME[mk.kind])+'）':'')+(adj||ask?'（調整中）':''):onLeave?'休暇':asked?'休み希望':'休み')+(draft?(wish===undefined?'（まだ確定していません）':'（提出した希望）'):''),add:admin&&here,open:admin?here?()=>dayDialog(who,date,paint,today,name,role):null:idOf(who)===idOf(name)&&(state!=='off'||books.length||ask)?()=>ownDayDialog(who,date,role,(s?time(s.from)+'–'+time(s.to):text)+(s&&mk?'　'+markText(mk):'')):null};
 }
 // 予定 of a day not decided yet (シフトの提出): what the person handed in, else their 初期設定 (shiftOf). The day's own change first.
 const shownShift=plannedShift;
 const nameLine=who=>el('span',{class:'rough-shift-nameline'},clipText(nameOf(who)),muted(who));
 const face=(who,gone)=>el('div',{class:'rough-shift-name'},el('span',{class:'rough-shift-face'},listFace(nameOf(who))),nameLine(who),
  ...(gone?[el('span',{class:'rough-shift-tag',text:'削除済み'})]:[]));
 // The grey gear (a phone's settings gear, 2026-12-13 本人): the person's 初期設定.
 // No. (rough-staff.js: the order registered, counted again when someone is removed); a removed person has none.
 // Only on the lists of everyone (管理者, and not a one-person business): the others see their own row alone.
 const numbered=()=>admin&&!soloStaff();
 const noCell=who=>numbered()?el('td',{class:'rough-shift-no',text:String(staffNo(who)??'—')}):null;
 // Who the row is of, the same two columns at the left of every table here (No., then the face and the name), so the faces stay where they
 // are whatever tab or period is pressed (2026-12-20 本人「アイコン…ページ内タブをそれぞれタップするたびにずれん」). Their widths: .rough-shift-no
 // and .rough-shift-who in rough-shift.css. Above the rows stands a band of one height: the team, the day or the month.
 const whoHeads=()=>[numbered()?el('th',{scope:'col',class:'rough-shift-no',text:'No.'}):null,el('th',{scope:'col',class:'rough-shift-who',text:'スタッフ'})];
 const whoCells=(who,gone,node=face(who,gone))=>[noCell(who),el('th',{scope:'row',class:'rough-shift-who'},node)];
 // A group's name and colour (rough-groups.js), by its id; 'gone': the staff removed.
 const groupWord=k=>k==='gone'?'削除したスタッフ':groupEver(k).name,groupTint=k=>'--grp:'+(k==='gone'?'#9e9e9e':groupEver(k).color);
 const band=(t,count,span,k='')=>el('tr',{class:'rough-shift-group '+(k?'is-group':'is-plain'),...(k?{style:groupTint(k)}:{})},el('th',{scope:'rowgroup',colspan:String(span)},el('span',{class:'rough-shift-grouplabel'},el('span',{class:'rough-shift-groupname',text:t}),el('span',{class:'rough-shift-groupcount',text:count}))));
 const twoTeams=()=>admin&&new Set(people(name).map(w=>teamOf(w))).size>1;
 // The 分類 a person stands under: on days all gone by, the one of the last of them.
 const teamOf=who=>groupIdAt(who,['plan','done'].includes(mode)?onScreen.at(-1):'')||groupIdAt(who);
 const banded=(rows,keyOf,wordOf,unit,span,draw,team=false)=>{const m=new Map();for(const x of rows){const k=keyOf(x);m.has(k)?m.get(k).push(x):m.set(k,[x]);}return [...m].flatMap(([k,l])=>[band(wordOf(k),l.length+unit,span,team?k:''),...l.map(draw)]);};
 const NONE='該当するスタッフはいません。';
 const noneRow=(n,text=NONE)=>el('tr',{},el('td',{colspan:String(n),class:'rough-bk-linesempty',text}));
 // 操作 (the row's end), as on 予約一覧 and 顧客名簿 (2026-12-15 本人「設定のところを他のセクションと同じように操作に揃えて」):
 // the 「…」 opens the row's menu (openMenu, the same one); シフトの初期設定 is in it.
 // シフトの提出 put in for someone (代わりに入力), while a period is handed in: from the row, as its list on 承認 is gone (its place is to come).
 const rowActs=who=>{const today=ymd(new Date(NOW)),o=admin&&submitOn()&&submits(who)?openPeriod(today):null;
  return [...(admin&&patternAskOf(who)?[{text:'初期設定の変更の申請（調整中）',fn:()=>patternAskDialog(patternAskOf(who),name,today,paint)}]:[]),{text:'シフトの初期設定',fn:()=>patternDialog(who,name,admin,today,paint)},
   ...(o?[{text:subOf(who,o.from)?'シフトの提出を直す':'シフトを代わりに入力',fn:()=>submitDialog(who,o,name,today,paint,admin)}]:[]),...(admin?[{text:'休暇を追加',fn:()=>leaveDialog(who,name,today,paint)}]:[])];};
 const actBtn=who=>button(icon('ellipsis-h'),e=>openMenu(nameOf(who)+'の操作',rowActs(who),e.currentTarget),{class:'rough-icon-button rough-bk-more'+(patternAskOf(who)?' has-ask':''),'aria-label':nameOf(who)+'の操作'+(patternAskOf(who)?'（初期設定の変更が調整中）':''),'aria-haspopup':'menu','aria-expanded':'false',title:'操作'});
 // The people of the week: those on the list (管理者: everyone; the others: themself), and in 実績 those removed who
 // worked that week. Grouped as 現場 (assigned to bookings), 事務 and 削除したスタッフ, as Deputy groups by area.
 function groupsOf(days){
  const gone=goneOn(days).filter(hits),list=admin?staffNow().filter(hits):staffNow();
  // [the group's id ('gone' for those removed, '' when the list is not parted), its people].
  const parts=[...groupsEver().map(x=>[x.id,list.filter(n=>teamOf(n)===x.id)]),['gone',gone]].filter(([,l])=>l.length);
  // ordered: by No. (the order registered), for the looks that list everyone together; the removed last.
  const ordered=[...list].sort((a,b)=>staffNo(a)-staffNo(b)).concat(gone);
  // all: everyone, whatever the name search, for the table's foot (the people and hours of the whole business).
  const all=roster();
  return {gone,all,rows:parts.flatMap(([,l])=>l),ordered,groups:parts.length>1||parts.length&&twoTeams()?parts:[['',parts[0]?.[1]||[]]]};
 }
 const weekHours=(who,days)=>days.reduce((n,d)=>n+hoursOf(cameShift(who,d)),0);
 // Beside the name only 時間 (of the shifts shown) and 出勤日 (their days), the same two on 週 and 月度 at the same places (2026-12-20
 // 本人「日数とその働いた時間」「揃えなきゃ話になんない」). What was really worked is in 出退勤, the totals in 集計レポート.
 const DAYS_COL=['plans','出勤日','出勤日','日'];
 // 週 (2026-12-16 本人「収まるのと綺麗に整列されてるのって話が違う」「一番は、目で見て、情報がちゃんと読み取れるかどうか」): the days
 // come right after the hours, wide enough to read, and 操作 is a plain last column with room at its right only (2026-12-19 本人「操作の列の右側の余白」), not
 // held at the edge nor set apart by a line (2026-12-19 本人「縦の軸を入れて、固定する意味がちょっとわからない」): at 13 inches beside an
 // open menu all of them are in sight; narrower, the days and 操作 scroll sideways together. Each head keeps 8px to the next in Japanese and in English.
 const COLS={no:32,name:160,hours:46,plans:38,dayMin:88,edit:54};
 const W={...COLS,day:92};
 const statCell=(t,[k,,word,unit,show=n=>n],at)=>{const n=t?t[k]:null;
  return el('td',{...at,class:'rough-shift-stat'+(n?' is-'+k:'')+(at.class?' '+at.class:''),'aria-label':n==null?'':word+' '+show(n)+unit},n==null?'':n?String(show(n)):el('span',{class:'rough-shift-zero','aria-hidden':'true',text:'—'}));};
 // 目標を変更: one group's number for one day, opened only from 「…」 at the table's foot. The box makes it
 // the weekday's 初期設定 as well, the same numbers as 設定 › 勤怠管理 (2026-12-20 本人「チェックを入れて保存をしたら、設定のセクションにも
 // 反映される」): off each time, and only for a number that differs.
 function goalDialog(gk,from){
  const today=ymd(new Date(NOW)),name=groupById(gk).name,word=n=>n?n+'人':'決めていない';
  const date=el('input',{type:'date',min:today}),count=countBox('','人数',{empty:'変更なし'});
  date.value=from;let chosen=false;
  const fd=field('日付',dateBox(date,{today,off:closedDay}),292),fn=field('人数',count.node,292),base=el('p',{class:'rough-goal-base'}),every=el('input',{type:'checkbox'}),everyText=el('span'),everyRow=el('label',{class:'rough-check rough-goal-every'},every,everyText);
  const open=()=>date.value&&date.value>=today&&!closedDay(date.value),weekday=()=>new Date(date.value+'T12:00').getDay(),day=()=>WEEK[weekday()]+'曜日';
  const sync=()=>{const ok=open();fd.setError(!date.value?'':date.value<today?'過ぎた日は選べません。':ok?'':'この日は休みの日です。');if(ok&&!chosen)count.value=goalChanged(date.value,gk)?String(goalOn(date.value,gk)):'';
   base.textContent=ok?'初期設定（'+day()+'）：'+word(baseGoal(date.value,gk)):'';
   everyText.textContent=(date.value?'毎週'+day():'この曜日')+'の初期設定にする';every.disabled=!ok||!count.value||Number(count.value)===baseGoal(date.value,gk);if(every.disabled)every.checked=false;everyRow.classList.toggle('is-off',every.disabled);};
  date.addEventListener('change',()=>{every.checked=false;sync();});count.input.addEventListener('input',()=>{chosen=true;sync();});sync();
  roughDialog(name+'の目標を変更',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fd,fn),base,everyRow),
   {width:480,saveLabel:'保存',tip:'その日に出勤してほしい人数を変えます。\n「初期設定」は、その曜日にいつも使う人数です。\n\n① 日付を選び、人数を入れます。\n② 毎週の同じ曜日も変える時は、下にチェックを入れます。\n③ 「保存」を押します。\n\n表の一番下の「目標」と「差」が、新しい人数に変わります。\n初期設定に戻す時は、人数を消して「保存」を押します。\n\n全部の曜日の人数は、設定の「勤怠管理」で決めます。',
    onSave(){if(!open()){if(!date.value&&!date.wrong)fd.setError('日付を選んでください。');date.focus();return false;}
     const d=date.value,n=count.value?Number(count.value):null;
     if(every.checked){const week=weekGoals(today);week[gk][weekday()]=n;setWeekGoals(week,goalState().before,today);}
     setGoal(d,{[gk]:every.checked?null:n});paint();toast((every.checked?'毎週'+day():dayText(d))+'の'+name+'の目標人数を保存しました');}});
 }

 // A day short of people (its red number pressed): how the whole group is that day, so the numbers add up, then who could come
 // in, the people with no shift that day, no leave, no leave asked for and no wish for a day off (When I Work's OpenShifts: the
 // shift offered to the eligible). A name opens that day's own shift (シフトを編集).
 function shortDialog(date,label,gk,gap){
  const today=ymd(new Date(NOW)),group=people(name).filter(w=>teamOf(w)===gk);
  const how=w=>{const s=plannedShift(w,date,today);if(cameShift(w,date,today))return '出勤';if(s)return {absent:'当欠',sick:'病欠',noshow:'無欠',late:'遅刻'}[markOf(w,date).kind];
   return leaveIdOn(w,date)?'休暇':askOn(w,date)?'休暇 調整中':wishedOff(w,date,today)?'休み希望':'休み';};
  const of={};for(const w of group)(of[how(w)]||=[]).push(w);const free=of['休み']||[];
  const sum=['出勤','休み','休み希望','休暇','休暇 調整中','遅刻','当欠','病欠','無欠'].filter(k=>of[k]).map(k=>k+' '+of[k].length+'人').join('・');
  const node=roughDialog(dayText(date)+' '+label+' '+gap+'人不足',el('div',{},el('p',{class:'rough-shift-freesum'},el('strong',{text:label+' '+group.length+'人'}),sum),
   ...(free.length?[el('h3',{text:'休みの人'}),el('div',{class:'rough-shift-freelist',role:'list','aria-label':'休みの人'},...free.map(w=>button([staffAvatar(nameOf(w),28),el('span',{text:nameOf(w)})],()=>{node.close();dayDialog(w,date,paint,today,name,role);},{class:'rough-shift-freeone',role:'listitem','aria-label':nameOf(w)+'のこの日のシフトを入れる'})))]
   :[el('p',{class:'rough-shift-freenone',text:'この日に入れる人はいません。'})])),
   {width:420,tip:'今は、'+label+'の出勤が、目標より'+gap+'人少ない日です。\n\n① 下に並ぶ、休みの人の名前を押します。\n② 「出勤」を押し、時間を入れて「保存」を押します。\n\n出勤の人が増え、足りない人数が減ります。\n\n上は、この日の'+label+'の全員の内訳です。\n休暇・欠勤・休み希望の人は、下に出ません。'});
 }
 function paintWeek(days,today){
  // 初期設定 (the gear at the row's end): 管理者 for everyone, the others for their own row (the only one they see).
  const g=groupsOf(days),long=days.length>7,from=days[0],to=days.at(-1);
  const STATS=[DAYS_COL],trend=new Map(g.rows.map(w=>[w,{plans:days.filter(d=>cameShift(w,d)).length}]));
  // A card pressed: only its people (the groups' heads count them; the bottom rows stay the whole team's).
  // The pulldown and the labels chosen: only their people (the groups' heads count them).
  const o=submitOn()?openPeriod(today):null,narrowed=admin&&!soloStaff()&&(picks.size||whoNow(days,today)!=='all');
  if(narrowed){const keep=shownIds(days,today,o);g.groups=g.groups.map(([t,l])=>[t,l.filter(w=>keep.has(idOf(w)))]).filter(([t,l])=>l.length||!t);if(!g.groups.length)g.groups=[['',[]]];}
  // The foot is about the whole of a day's people (2026-12-21 本人「シフトの全体にまつわる部分での集計」): not under labels or a name searched;
  // on one 分類 its own lines; on 日勤・夜勤 one line of the people working at that time.
  const v=whoNow(days,today),footOff=picks.size>0||!!find.trim(),timeBand=v==='day'||v==='night'?v:'',oneGroup=v.startsWith('g:')?v.slice(2):'';
  // Today carries no mark of its own in the heading or the column (2026-12-20 本人); data-day is only for bringing it into view.
  const dayHead=d=>el('th',{scope:'col','data-day':d},boardDay(d));
  // The same days drawn again (a shift saved, 更新) stay where they were scrolled to.
  const seen=grid.querySelector('.table-scroll'),key=mode+from+to,[x,y]=seen?.dataset.days===key?[seen.scrollLeft,seen.scrollTop]:[0,0];
  grid.replaceChildren(weekTable());{const now=grid.querySelector('.table-scroll');now.dataset.days=key;now.scrollTop=y;if(!long)now.scrollLeft=x;}
  // The person's own period at the top (担当スタッフ; ジョブカン's 出勤簿 opens on the 月度 now, its totals above,
  // https://jobcan.zendesk.com/hc/ja/articles/201204415 ): the days and hours up to today, and the shifts still to come.
  if(long&&!admin)foot.prepend(el('span',{class:'rough-shift-picked rough-shift-paysum is-own'},el('span',{text:payText(payCount(name,today,days[0]),true,false)}),infoTip(payTip(false),'締めの期間の説明')));
  // 締めの期間: today's column brought in beside the columns kept on the left (the table scrolls sideways, they stay).
  if(long){const wrap=grid.querySelector('.table-scroll'),at=wrap?.querySelector('thead th[data-day="'+today+'"]');
   if(at)requestAnimationFrame(()=>{const fixed=[...wrap.querySelectorAll('thead th.is-stick')].reduce((n,th)=>n+th.offsetWidth,0);wrap.scrollLeft=Math.max(0,wrap.scrollLeft+at.getBoundingClientRect().left-wrap.getBoundingClientRect().left-fixed-2*W.day);});}
  function weekTable(){
   // The day's window opens beside the square: the shift, and for a day up to today the way to its punches (出退勤).
   const openDay=(who,d,m)=>at=>{let go=false;besideCell(at,m.open,box=>{if(d>today)return null;
     box.addEventListener('pointerdown',()=>{go=false;},true);box.addEventListener('close',()=>{if(go)goPunches(who,d);},{once:true});
     return el('p',{class:'rough-shift-topunch'},button('この日の出退勤を表示',()=>{go=true;box.querySelector('.close').click();},{class:'rough-board-fix'}));});};
   const boardTd=(who,d)=>{const m=dayModel(who,d,today,'plan');
    return el('td',{class:'rough-shift-day-cell'+(markDay===idOf(who)+'|'+d?' is-marked':'')},shiftCell(m,m.open&&openDay(who,d,m)));};
   // The left columns stay while the days scroll sideways (No., the name, the hours and, on 月度, the four numbers).
   const stats=STATS.map(([k])=>k),left=[...(numbered()?['no']:[]),'name','hours',...stats],width=k=>(long?W:COLS)[k];
   const leftAt=left.reduce((o,k,i)=>{o[k]=i?o[left[i-1]]+width(left[i-1]):0;return o;},{});
   const stick=k=>!left.includes(k)?{class:''}:({class:'is-stick'+(k===left.at(-1)?' is-stickend':''),style:'left:'+leftAt[k]+'px'});
   const cls=(a,b)=>({...b,class:a+' '+b.class});
   const cols=[...left.map(k=>({k,w:width(k)})),...days.map(()=>({k:'day',w:long?W.day:0})),{k:'edit',w:width('edit')}];
   const span=cols.length;
   const statCells=who=>STATS.map(s=>statCell(trend.get(who),s,stick(s[0])));
   const leftCells=who=>[noCell(who)&&el('td',cls('rough-shift-no',stick('no')),String(staffNo(who)??'—')),el('th',{scope:'row',...cls('rough-shift-who',stick('name'))},face(who)),
    el('td',cls('rough-shift-hours',stick('hours')),(h=>h?(Math.round(h*10)/10).toString():el('span',{class:'rough-shift-zero','aria-hidden':'true',text:'—'}))(weekHours(who,days))),
    ...statCells(who)].filter(Boolean);
   // k: the group the row is in, its colour bar on the left as Deputy's areas.
   const row=(who,k='')=>el('tr',{class:k?'rough-shift-in':'',style:'--who:'+(staffColor(nameOf(who))||'#90a4ae')+(k?';'+groupTint(k):'')},...leftCells(who),...days.map(d=>boardTd(who,d)),
    el('td',{class:'rough-shift-edit rough-bk-quick is-center is-narrow'},k==='gone'?null:actBtn(who)));
   // 現場・事務・削除したスタッフ, each with its colour (a dot and a bar), as Deputy's areas (2026-12-13 本人「色分けして分かりやすく…仕切り」).
   const body=g.groups.flatMap(([k,l])=>[...(k?[band(groupWord(k),l.length+'人',span,k)]:[]),...l.map(w=>row(w,k))]);
   // The people of each day, 現場 and 事務 apart (2026-12-13 本人「事務員と、あとは現場作業員をそれぞれ」), read down the day's own
   // column: 目標 (rough-goals.js), 出勤 (the people working), and how many over in blue or short in red (2026-12-16 本人「10人必要
   // で…7人確定…マイナス3人…その一列で」「プラスだったら青、マイナスだったら赤」). One word at the left for each row, so a row reads
   // straight across. 目標 is only to read: it is changed from 「…」 beside the group's name, the one way in
   // (2026-12-19 本人「各列ごとに…そうじゃなくて、この空いた余白に」). From today on the red opens who can come in. Everyone, whatever the name search. 出勤 counts the shifts, less the
   // people marked absent (groupOn).
   const lines=groupsEver().filter(x=>(!oneGroup||x.id===oneGroup)&&g.all.some(w=>days.some(d=>groupIdAt(w,d)===x.id&&(x.shift!==false||d<today&&shiftOf(w,d))))).map(x=>[x.id,x.name]);
   const have=(gk,d)=>groupOn(d,gk),off=(gk,d)=>closedDay(d)||groupOffOn(gk,d);
   const none=()=>el('span',{class:'rough-shift-zero',text:'—'});
   const goalCell=gk=>d=>{const n=goalOn(d,gk);if(off(gk,d))return el('td',{},none());
    return el('td',{},el('span',{text:n?n+'人':'—'}));};
   const haveCell=gk=>d=>{const n=have(gk,d);return el('td',{class:!off(gk,d)&&goalOn(d,gk)?'is-summed':''},off(gk,d)&&!n?none():el('b',{text:n+'人'}));};
   const gapCell=(gk,t,alone)=>d=>{const goal=goalOn(d,gk);if(off(gk,d))return el('td',{},alone?none():null);
    if(!goal)return el('td',{title:'目標 なし・出勤 '+have(gk,d)+'人'},none());
    const n=have(gk,d)-goal,text=n>0?'+'+n:n<0?'−'+-n:'±0',cls='rough-shift-gap '+(n>0?'is-over':n<0?'is-short':'is-even'),title='目標 '+goal+'人・出勤 '+have(gk,d)+'人';
    return el('td',{},n<0&&admin&&!soloStaff()&&d>=today?button(text,()=>shortDialog(d,t,gk,-n),{title,class:cls+' rough-shift-gapbtn','aria-label':dayText(d)+' '+t+'：'+-n+'人不足（入れる人を見る）'}):el('span',{class:cls,title,text}));};
   // The head of a line runs on under 時間, so a longer name of a 分類 shows; the word (目標…) keeps to the column before the days, a longer one
   // running out to the left.
   const lineHead=(t,more={})=>el('th',{scope:'row',colspan:numbered()?'3':'2',...stick(numbered()?'no':'name'),...more},t);
   const footWord=text=>el('td',{...cls('rough-shift-footword is-stickend',stick(STATS[0][0])),colspan:String(STATS.length)},el('span',{text}));
   // Each group opens on its own: shut it is 目標・差, which already tell how many come; open, 出勤 stands between them (2026-12-20 本人).
   // A group with no goal has the same rows, its 差 「—」. 展開・閉じる says what the press does, and 「…」 beside it, always in the
   // same place, changes one day's goal.
   const footGroups=()=>{const kept=footKept();return lines.map(([gk])=>gk).filter(gk=>kept?.split(',').includes(gk));};
   // Three groups or more: shut, each is its 差 alone, and one is open at a time, so the foot never covers the shifts.
   const many=lines.length>2,tfoot=el('tfoot',{class:many?'is-many':''});
   const footBtn=(gk,t,open)=>button([el('span',{text:open?'閉じる':'展開'}),icon('chevron-down')],()=>{const now=footGroups();keepFoot(open?now.filter(g=>g!==gk):many?[gk]:[...now,gk]);tfoot.replaceChildren(...footRows());tfoot.querySelector('tr[data-group="'+gk+'"] .rough-shift-footopen')?.focus({preventScroll:true});},
    {class:'rough-shift-footopen'+(open?' is-open':''),'aria-expanded':String(open),'aria-label':t+'の出勤の行を'+(open?'閉じる':'展開')});
   // The day 「…」 starts from: the first open day of the dates shown that can still be changed, else the next open day.
   const goalFrom=()=>[...days,...nextDays(today)].find(d=>d>=today&&!closedDay(d))||today;
   const goalBtn=(gk,t)=>button(icon('ellipsis-h'),()=>goalDialog(gk,goalFrom()),{class:'rough-icon-button rough-bk-more','aria-label':t+'の目標を変更','aria-haspopup':'dialog',title:'目標を変更'});
   const footRows=()=>{const opened=footGroups();return lines.flatMap(([gk,t])=>{const open=opened.includes(gk);
    return [['goal','目標',goalCell(gk)],['have','出勤',haveCell(gk)],['gap','差',gapCell(gk,t,many&&!open)]].filter(([k])=>open||k==='gap'||k==='goal'&&!many).map(([k,word,cell],i,l)=>
     el('tr',{'data-group':gk,style:groupTint(gk),class:'rough-shift-countrow is-'+k+(l.length===1?' is-only':'')+(i?'':' is-top')},i?null:lineHead(el('span',{class:'rough-shift-foothead'},el('span',{class:'rough-shift-groupname'},clipText(t)),footBtn(gk,t,open),admin&&!soloStaff()&&!groupOffOn(gk,today)?goalBtn(gk,t):null),{rowspan:String(l.length),scope:'rowgroup'}),footWord(word),...days.map(cell),el('td',{class:'rough-shift-edit'})));});};
   // 日勤・夜勤: 出勤, the people of the pulldown at work that day in that time.
   const bandRow=()=>{const list=basePeople(days,today),word=timeBand==='night'?'夜勤':'日勤';
    return [el('tr',{class:'rough-shift-countrow is-have is-only is-top is-band',style:'--grp:'+(timeBand==='night'?'#3949ab':'#f2b400')},lineHead(el('span',{class:'rough-shift-foothead'},el('span',{class:'rough-shift-groupname'},word)),{scope:'row'}),footWord('出勤'),
     ...days.map(d=>{const n=list.filter(w=>{const s=plannedShift(w,d,today);return s&&bandOf(s)===timeBand&&cameShift(w,d,today);}).length;return el('td',{},closedDay(d)&&!n?none():el('b',{text:n+'人'}));}),el('td',{class:'rough-shift-edit'}))];};
   const showFoot=g.all.length>1&&!footOff;
   if(showFoot)tfoot.append(...(timeBand?bandRow():footRows()));
   const headCell=(k,t)=>el('th',{scope:'col',...cls('rough-shift-colhead is-'+k,stick(k))},t.replace('(','\u200b('));
   const headRow=el('tr',{},numbered()?el('th',{scope:'col',...cls('rough-shift-no',stick('no'))},'No.'):null,el('th',{scope:'col',...cls('rough-shift-who',stick('name'))},'スタッフ'),
    headCell('hours','時間'),...STATS.map(([k,t])=>headCell(k,t)),...days.map(dayHead),el('th',{scope:'col',class:'rough-shift-edit is-center is-narrow',text:'操作'}));
   if(!g.groups.some(([,l])=>l.length))body.push(noneRow(span,admin||g.all.length?NONE:'あなたのシフトはありません。打刻の記録は「出退勤」で見られます。'));
   // 月度: every day at a set width, the table wider than the page. 週: the days share the rest of a wide screen, 97px at least.
   const sum=cols.reduce((n,c)=>n+(c.w||COLS.dayMin),0);
   return el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-table'+(long?' is-long':' is-week'),style:(long?'width:':'min-width:')+sum+'px'},
    el('colgroup',{},cols.map(c=>el('col',{class:'rough-shift-col-'+c.k,...(c.w?{style:'width:'+c.w+'px'}:{})}))),el('thead',{},headRow),el('tbody',{},body),showFoot?tfoot:''));
  }
 }
 // 日 (2026-12-16 本人「シフトのところで、例えば9時から18時で入ってて、打刻で8時50分ぐらいで、昼ぐらいで休憩で一回押す…戻ってきたら
 // 戻ってきたで押す」; Jobber's Timesheets by day, a row a person): the shift, then 出勤・中抜け・戻る・退勤 as pressed on DAKOKUKUN,
 // the 休憩 and the hours they make. More than one 中抜け: the first, with how many more; all of them on hover.
 // The tables' and bands' dates as the heading's 「7 月」 (v3, 2026-12-22): 12/4 金, 12/7 8:15. Windows, toasts and words keep 12月4日（金）.
 const dw=s=>md(s)+' '+WEEK[new Date(s+'T12:00').getDay()],dwDays=a=>a.from===a.to?dw(a.from):dw(a.from)+'〜'+dw(a.to);
 const dash=()=>el('span',{class:'rough-bk-none',text:'—'});
 // A time past midnight on a night's record (29:00 kept inside) is read as the clock shows it: 5:00.
 const numCell=v=>el('span',{class:'rough-bk-num',text:String(v)}),hmCell=(t,more='')=>el('span',{class:'rough-bk-listwhen'},numCell(+t.slice(0,2)%24),':'+t.slice(3,5)+more);
 const gapCell=n=>el('td',{class:'is-num'},n?el('span',{text:lengthText(n)}):dash());
 const awayCell=(aways,i)=>{if(!aways.length)return dash();if(aways.length<2)return aways[0][i]?hmCell(aways[0][i]):dash();
  return withTip(aways[0][i]?hmCell(aways[0][i],i?'':' +'+(aways.length-1)):dash(),aways.map(([a,b])=>time(a)+'〜'+(b?time(b):'中抜け中')).join('\n'));};
 const awayState=mk=>[markText(mk),mk.kind==='sick'?'grey':'red'];
 function paintDay(d,today){
  const g=groupsOf([d]),about=new Map(dayRecords(recordsOf([d],today),today,[d]).map(x=>[idOf(x.who),x])),need=[...about.values()].filter(x=>x.check).length;
  const shown=checkF?g.groups.map(([t,l])=>[t,l.filter(w=>about.has(idOf(w))&&fitsCheck(about.get(idOf(w))))]).filter(([,l])=>l.length):g.groups;
  needNow=need;checkSel.mark();
  const at=t=>t?hmCell(t):dash(),num=(v,strong)=>el('td',{class:'is-num'},v?el(strong?'strong':'span',{text:lengthText(v)}):dash());
  const HEADS=[['シフト','is-when'],['出勤','is-hm'],['中抜け','is-away'],['戻る','is-back'],['退勤','is-hm'],['休憩','is-brk'],['稼働時間','is-len'],['早出','is-gap'],['残業','is-gap'],['状態','is-state'],...(d===today?[['','is-press']]:[])];
  const left=numbered()?2:1,span=HEADS.length+left;
  let came=0,mins=0,brk=0,ahead=0,over=0;
  const row=who=>{
   const p=punchOf(who,d),s=plannedShift(who,d,today),m=dayModel(who,d,today),mk=s?markOf(who,d):null,gone=g.gone.includes(who),run=p?.run?.kind===UNPAID_KIND?p.run:null;
   const aways=awaysOf(p),early=earlyMin(who,d,p,today),pre=beforeMin(who,d,p,today),post=overMin(who,d,p,today);ahead+=pre;over+=post;
   if(p)came++;if(p?.to){mins+=paidMinutes(p);brk+=breakMinutes(p);}
   const lv=leaveOn(who,d),[t,c]=m.state==='ask'?['調整中','orange']:p&&!p.to?run?['中抜け中','orange']:['勤務中','green']:p?mk?.kind==='late'||early?[[mk?.kind==='late'?markText(mk):'',early?'早退 '+lengthText(early):''].filter(Boolean).join('・'),'orange']:p.paid?['支払い済み','green']:p.ok?['承認済み','green']:['未承認','grey']
    :lv?['休暇','grey']:m.state==='missing'?['打刻なし','red']:mk&&mk.kind!=='late'?awayState(mk):s?['出勤前','grey']:['休み','grey'];
   const st=d===today&&!gone?punchState(nameOf(who)):null,press=st?.acts.length>0&&(st.state!=='none'||st.night||!!cameShift(who,d,today));
   return el('tr',{class:rowClass(who,d,m),...(m.open?{tabindex:'0','aria-label':m.aria,onclick:e=>{if(!e.target.closest('button,a'))m.open();},onkeydown:e=>{if(e.key==='Enter'&&e.target===e.currentTarget)m.open();}}:{})},
    ...whoCells(who,gone),el('td',{},s?el('span',{text:time(s.from)+'–'+time(s.to)}):dash()),el('td',{class:'is-time'},at(p?.from)),el('td',{class:'is-time'},awayCell(aways,0)),el('td',{class:'is-time'},awayCell(aways,1)),el('td',{class:'is-time'},at(p?.to)),
    num(p?.to?breakMinutes(p):0),num(p?.to?paidMinutes(p):0,true),gapCell(pre),gapCell(post),el('td',{},el('span',{class:'rough-bk-dot is-'+c},clipText(t))),
    ...(d===today?[el('td',{class:'is-press'},press?button('打刻',()=>pressDialog(who),{class:'rough-side rough-shift-press','aria-label':nameOf(who)+'の打刻'}):null)]:[]));};
  const body=shown.flatMap(([k,l])=>[...(k?[band(groupWord(k),l.length+'人',span,k)]:[]),...l.map(row)]);
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-daylist'},
   el('thead',{},el('tr',{},whoHeads(),HEADS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),el('tbody',{},body.length?body:[noneRow(span)]),
   body.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:String(left+1),text:'合計'}),el('td',{colspan:'3',text:'出勤 '+came+'人'}),...[[brk,'2'],[mins,'1']].map(([v,span])=>el('td',{class:'is-num',colspan:span,text:v?lengthText(v):'—'})),...[ahead,over].map(gapCell),el('td',{colspan:String(HEADS.length-9)}))):'')));
 }
 // 代わりに打刻: the punches that fit the person now (打刻くん's words and order), kept at the time now with who pressed it.
 function pressDialog(who){
  const st=punchState(nameOf(who));
  const box=roughDialog(nameOf(who)+'の打刻を記録',el('div',{class:'rough-shift-pressbox'},el('p',{text:st.text}),el('p',{text:'今の時刻（'+nowHM().replace(/^0/,'')+'）で記録します。'})),{width:400,tip:PRESS_TIP});
  box.querySelector('footer').append(...st.acts.map(k=>button(KIOSK_WORD[k],()=>{punchNow(nameOf(who),k,{by:name});box.close();paint();toast(nameOf(who)+'：'+PUNCH_DONE[k]);},{class:k==='away'?'rough-side':'primary'})));
 }
 // 記録: one row per piece of the week's records, as 作業時間の記録 listed them (種類・出勤・退勤・所要時間・予約・
 // 承認済み) and Jobber's Timesheets list a day's entries (job or category, start, end, duration, approved). The 確認 choice
 // finds what to look at (作業時間の記録's 確認条件): still working 16 hours after the start (退勤の押し忘れ), a piece of 0
 // minutes, and the days with 打刻の修正の申請.
 function recordsOf(days,today){
  const g=groupsOf(days),now=nowHM(),out=[];
  for(const who of g.rows)for(const d of days){if(d>today)continue;const p=punchOf(who,d);if(!p)continue;
   const open=!p.to,end=d===today?now:p.from>='24:00'?plus24(now):'23:59',asking=!!fixAskOn(who,d);
   let pieces;
   if(open){const run=p.run?[{...p.run,to:end}]:[];pieces=piecesOf({...p,to:end,parts:[...(p.parts||[]),...run]});
    pieces=pieces.length?[...pieces.slice(0,-1),{...pieces.at(-1),to:''}]:[{kind:'work',from:p.from,to:''}];}
   else{pieces=piecesOf(p);if(!pieces.length)pieces=[{kind:'work',from:p.from,to:p.to}];}
   const since=Math.round((new Date(today+'T12:00')-new Date(d+'T12:00'))/864e5)*1440+toMin(now)-toMin(p.from);
   for(const x of pieces){const going=x.to==='',min=Math.max(0,(going?toMin(end):toMin(x.to))-toMin(x.from));
    const check=asking?'ask':going&&since>16*60?'stale':!going&&min===0?'zero':'';
    out.push({who,date:d,p,x,going,min,check});}}
  return out.sort((a,b)=>a.date.localeCompare(b.date)||(staffNo(a.who)??99)-(staffNo(b.who)??99)||a.x.from.localeCompare(b.x.from));
 }
 // 出退勤 opens with one row per person and day (出勤・中抜け・戻る・退勤, then 休憩・稼働時間・遅刻・早退; 2026-12-16 本人「休憩、
 // 中抜け、戻る、早退…一覧の中にあってもいい」; freee's and HRMOS's day lists). 1件ずつ lists the pieces of each day as before.
 // days: the days with a shift and no punch come in too (打刻なし, and 当日欠勤・病欠・無断欠勤, which the person may ask to put right),
 // from the first day the business has a punch on.
 function dayRecords(pieces,today,days=[]){
  const out=new Map();
  for(const r of pieces){const k=r.who+'|'+r.date,d=out.get(k);if(d){d.check=d.check||r.check;d.going=d.going||r.going;continue;}
   const mk=markOf(r.who,r.date);
   out.set(k,{...r,before:beforeMin(r.who,r.date,r.p,today),over:overMin(r.who,r.date,r.p,today),late:mk?.kind==='late'?mk.min:0,early:earlyMin(r.who,r.date,r.p,today)});}
  const first=Object.keys(shiftState.punches||{}).map(k=>k.split('|')[1]).sort()[0];
  for(const d of days)if(first&&d>=first&&d<=today)for(const who of admin?[...people(name),...(d<today?goneOn([d]):[])].filter(hits):[name]){if(punchOf(who,d))continue;const st=dayModel(who,d,today,'done').state,away=['absent','sick','noshow'].includes(st);if(st!=='missing'&&st!=='ask'&&!away)continue;
   const mk=markOf(who,d);out.set(who+'|'+d,{who,date:d,p:null,x:null,min:0,going:false,check:away?'':st,away:away?mk:null,before:0,over:0,late:mk?.kind==='late'?mk.min:0,early:0});}
  return [...out.values()].sort((a,b)=>a.date.localeCompare(b.date)||(staffNo(a.who)??99)-(staffNo(b.who)??99));
 }
 const fitsCheck=r=>!checkF||(checkF==='need'?!!r.check:['before','over','late','early'].includes(checkF)?r[checkF]>0:r.check===checkF);
 const rowClass=(who,d,m)=>[m.open?'':'is-view',markDay===idOf(who)+'|'+d?'is-marked':''].filter(Boolean).join(' ');
 const doneTip=day=>headInfo((admin&&!soloStaff()?'スタッフ':'自分')+'が打刻した時刻と、稼働時間を見る画面です。\n'+(admin?'打刻の忘れや間違いは、その日の行を押して直します。':'打刻の忘れや間違いは、その日の行を押して、修正を申請します。\n支払い済みの日は押せないので、管理者に相談します。')
  +'\n\n・早出・残業・早退：シフトと打刻が'+gapFrom(day)+'分以上ずれた時間\n・遅刻：管理者が付けた時間\n・修正：管理者が直した記録\n・写真のアイコン：打刻した時の写真\n\n「1件ずつ」に替えると、作業・移動・休憩も1行ずつ出ます。\n割増の金額は計算しません。'
  +(admin?'\n\n何分から数えるかは、設定の「勤怠管理」で変えます。\n承認と支払い済みは、集計レポートの「締め」で付けます。':''),'出退勤の説明');
 function paintRecords(days,today){
  const pieces=recordsOf(days,today),byDay=!kindF,dayRows=dayRecords(pieces,today,days),about=new Map(dayRows.map(d=>[d.who+'|'+d.date,d]));
  const fits=r=>fitsCheck({...about.get(r.who+'|'+r.date),check:r.check});
  // 1件ずつ lists the days with a shift and no clock-in as well (打刻なし, 調整中), one line each, so its count is 1日ごと's.
  const none=byDay?[]:dayRows.filter(r=>!r.p);
  const all=byDay?dayRows:[...pieces,...none].sort((a,b)=>a.date.localeCompare(b.date)||(staffNo(a.who)??99)-(staffNo(b.who)??99)),list=all.filter(r=>(byDay||kindF==='each'||!r.x||r.x.kind===kindF)&&fits(r)&&(byDay||r.x||kindF==='each'||checkF));
  // Counted by the day, as 1日ごと counts them (a day of several pieces is one to look at).
  const need=new Set(all.filter(r=>r.check).map(r=>r.who+'|'+r.date)).size;
  needNow=need;checkSel.mark();
  const n=v=>el('span',{class:'rough-bk-num',text:String(v)});
  const dateCell=d=>{const x=new Date(d+'T12:00');return el('span',{class:'rough-bk-listwhen','aria-label':head(d)},n(x.getMonth()+1),'/',n(x.getDate()),' '+WEEK[x.getDay()]);};
  const length=lengthText;
  const how=p=>p.edits?.some(e=>!e.kind)?'修正':p.imp?'取り込み':p.kiosk?.length?DAKOKU:p.proxy?.length?'代わりに打刻':'アプリ';
  const state=r=>r.away?awayState(r.away):r.check==='ask'?['調整中','orange']:r.check==='missing'?['打刻なし','red']:r.check==='stale'?['16時間を超えて勤務中','red']:r.check==='zero'?['0分の記録','red']:r.going?['勤務中','green']
   :r.p.paid?['支払い済み','green']:r.p.ok?['承認済み','green']:['未承認','grey'];
  if(byDay)return paintDayRecords(list,today,{dateCell,length,how,state});
  const many=numbered()||new Set(list.map(r=>r.who)).size>1;
  const COLS=[...(many?[]:[['日付','is-date']]),['開始','is-hm'],['終了','is-hm'],['時間','is-num is-len'],['種類','is-kind'],['受付番号','is-no'],['打刻','is-how'],['状態','is-state']];
  const left=many?numbered()?2:1:0,span=COLS.length+left;
  const draw=r=>{const m=dayModel(r.who,r.date,today),[t,c]=state(r);
   const cells=r.x?[el('td',{},hmCell(r.x.from)),el('td',{},r.going?dash():hmCell(r.x.to)),el('td',{class:'is-num',text:length(r.min)}),
    el('td',{},clipText(pieceName(r.x))),el('td',{},r.x.kind==='job'&&r.x.no?(admin?el('a',{href:bookingHref(r.x.no),text:r.x.no}):el('span',{text:r.x.no})):el('span',{class:'rough-bk-none',text:'—'})),
    el('td',{},el('span',{class:'rough-kiosk-how'},clipText(how(r.p)),photoButton(r.who,r.date,r.p)))]:[...Array(6)].map(()=>el('td',{},dash()));
   return el('tr',{class:rowClass(r.who,r.date,m),...(m.open?{tabindex:'0',onclick:e=>{if(!e.target.closest('a'))m.open();},onkeydown:e=>{if(e.key==='Enter')m.open();}}:{})},
    ...(many?whoCells(r.who):[el('td',{},dateCell(r.date))]),...cells,el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)));};
  const rows=many?banded(list,r=>r.date,dw,'件',span,draw):list.map(draw);
  // The time still running is not in the total, as 1日ごと counts a day once it is clocked out (paidMinutes).
  const total=list.filter(r=>r.x&&!r.going&&r.x.kind!==UNPAID_KIND).reduce((a,r)=>a+r.min,0);
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-records'},
   el('thead',{},el('tr',{},many?whoHeads():null,COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),
   el('tbody',{},rows.length?rows:[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:find.trim()||kindF||checkF?'該当する記録はありません。':'この期間の勤務の記録はありません。'}))]),
   rows.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:String(left+(many?2:3)),text:'稼働時間（休憩を除く）'}),el('td',{class:'is-num',text:length(total)}),el('td',{colspan:'4'}))):'')));
 }
 function paintDayRecords(list,today,{dateCell,length,how,state}){
  const many=numbered()||new Set(list.map(r=>r.who)).size>1;
  const COLS=[...(many?[]:[['日付','is-date']]),['出勤','is-hm'],['中抜け','is-away'],['戻る','is-hm'],['退勤','is-hm'],['休憩','is-num is-brk'],['稼働時間','is-num is-len'],['早出','is-num is-min'],['残業','is-num is-min'],['遅刻','is-num is-min'],['早退','is-num is-min'],['打刻','is-how'],['状態','is-state']];
  const left=many?numbered()?2:1:0,span=COLS.length+left;
  const num=(v,strong)=>el('td',{class:'is-num'},v?el(strong?'strong':'span',{text:length(v)}):dash());
  const draw=r=>{const m=dayModel(r.who,r.date,today),aways=awaysOf(r.p),[t,c]=r.check==='ask'?['調整中','orange']:!r.check&&r.p?.run?.kind===UNPAID_KIND?['中抜け中','orange']:state(r),s=plannedShift(r.who,r.date,today);
   return el('tr',{class:rowClass(r.who,r.date,m),...(m.open?{tabindex:'0','aria-label':m.aria,onclick:e=>{if(!e.target.closest('a,button'))m.open();},onkeydown:e=>{if(e.key==='Enter'&&e.target===e.currentTarget)m.open();}}:{})},
    ...(many?whoCells(r.who):[el('td',{},dateCell(r.date))]),el('td',{},r.p?hmCell(r.p.from):dash()),el('td',{class:'is-time'},awayCell(aways,0)),el('td',{class:'is-time'},awayCell(aways,1)),
    el('td',{},r.p?.to?s?withTip(hmCell(r.p.to),'シフト '+time(s.from)+'〜'+time(s.to)):hmCell(r.p.to):dash()),num(r.p?.to?breakMinutes(r.p):0),num(r.p?paidMinutes(r.p):0,true),...['before','over','late','early'].map(k=>gapCell(r[k])),
    el('td',{},r.p?el('span',{class:'rough-kiosk-how'},clipText(how(r.p)),photoButton(r.who,r.date,r.p)):dash()),el('td',{},el('span',{class:'rough-bk-dot is-'+c},clipText(t))));};
  const rows=many?banded(list,r=>r.date,dw,'人',span,draw):list.map(draw);
  const sum=f=>list.reduce((a,r)=>a+f(r),0),times=k=>{const n=list.filter(r=>r[k]).length;return n?n+'回':dash();};
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-records is-days'},
   el('thead',{},el('tr',{},many?whoHeads():null,COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),
   el('tbody',{},rows.length?rows:[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:find.trim()||checkF?'該当する記録はありません。':'この期間の出退勤の記録はありません。'}))]),
   rows.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:String(left+(many?3:4)),text:'合計'}),el('td',{class:'is-num',colspan:'2',text:sum(r=>r.p?.to?breakMinutes(r.p):0)?length(sum(r=>r.p?.to?breakMinutes(r.p):0)):'—'}),el('td',{class:'is-num',text:sum(r=>r.p?paidMinutes(r.p):0)?length(sum(r=>r.p?paidMinutes(r.p):0)):'—'}),...['before','over'].map(k=>gapCell(sum(r=>r[k]))),el('td',{class:'is-num'},times('late')),el('td',{class:'is-num'},times('early')),el('td',{colspan:'2'}))):'')));
 }
 // 対応が必要 › 承認 (2026-12-21 本人): every ask waiting for an answer, whatever its kind and period, the labels choosing kinds. Each row's
 // 承認 answers it (休暇 here; 打刻の修正 and 初期設定の変更 in their own windows, where the times or the form are seen first), 取り消し
 // declines it; answered, it goes to 履歴. Deputy, Homebase and Connecteam list leave and timesheet requests to approve together.
 // A row: {type, id, who, t, item} (waitingAsks), drawn by its kind in the same columns.
 const ASK_TIP='今、返事を待っている申請です。\n期間に関係なく、全部出ます。\n\n① 内容を確かめます。\n② 「承認」か「取り消し」を押します。\n\n・休暇：承認すると、その日が休暇になります。\n・打刻の修正：小窓で時間を確かめて、「承認して直す」を押します。\n・初期設定の変更：小窓で今の形と見比べて、「承認」を押します。\n・取り消し：今のままです。書いた理由が、申請した人に届きます。\n\n返事をした申請は、「履歴」に移ります。\n見る時は、左の「表示」を「履歴」に替えます。\n\n予約がある日を休暇にした時は、予約の担当も替えます。';
 const MINE_TIP='今、返事を待っている、あなたの申請です。\n申請をやめる時は、「取り下げ」を押します。\n\n返事があると、「履歴」に移ります。\n見る時は、左の「表示」を「履歴」に替えます。\n\n新しく申請する時：\n・休暇：画面の一番上の「休暇を申請」を押します。\n・打刻の修正：「出退勤」で、その日の行を押します。\n・初期設定の変更：「シフト」の表の右の「…」を押します。';
 const MINE_LOG_TIP='返事があった、あなたの申請です。\n表示している期間の分だけ出ます。\n\n「理由」は、申請した時に自分で書いた文です。';
 const askAt=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+pad(d.getMinutes());};
 const askDay=x=>x.type==='leave'?x.item.from:x.type==='fix'?x.item.date:patternStart(ymd(new Date(NOW)));
 const askFace=(x,today)=>{const a=x.item;
  if(x.type==='leave'){const n=askBooked(a);return {kind:leaveKind(a),days:dwDays(a),books:n,text:(adjustOfAsk(a)?'調整中：'+adjustOfAsk(a).text+'　':'')+(a.note||'—')};}
  if(x.type==='fix')return {kind:'打刻の修正',days:dw(a.date),books:0,text:time(a.from)+'–'+time(a.to)};
  return {kind:'初期設定の変更',days:dw(patternStart(a.state==='wait'?today:ymd(new Date(a.t))))+'から',books:0,text:patternText(a.pattern,a.week)};};
 const answerAsk=(x,today)=>{const a=x.item;
  if(x.type==='leave')return [button('取り消し',()=>declineDialog(a,name,role,paint)),button('承認',()=>approveAsk(a,name,paint),{class:'primary'})];
  if(x.type==='fix')return [button('取り消し',()=>declineFix(a,name,paint)),button('承認',()=>punchDialog(a.who,a.date,today,name,paint,role),{class:'primary'})];
  return [button('取り消し',()=>declinePattern(a,name,paint)),button('承認',()=>patternAskDialog(a,name,today,paint),{class:'primary'})];};
 const ASK_COLS=[['申請の種類','is-kind'],['対象の日','is-days'],['予約','is-num is-books'],['内容','is-what'],['申請した日時','is-reply']];
 function askTable(list,cols,draw,tip,empty,noAct){
  const span=cols.length+1+(admin?numbered()?2:1:0);
  const order=x=>groups().findIndex(g=>g.id===teamOf(x.who));
  const sorted=[...list].sort((x,y)=>(admin&&twoTeams()?order(x)-order(y):0)||askDay(x).localeCompare(askDay(y))||x.t-y.t);
  const rows=admin&&twoTeams()?banded(sorted,x=>teamOf(x.who),groupWord,'件',span,draw,true):sorted.map(draw);
  grid.replaceChildren(el('section',{class:'rough-shift-asks','aria-label':admin?'承認':'申請'},
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-asklist is-needs'+(admin?'':' is-mine')},
    el('thead',{},el('tr',{},admin?whoHeads():null,cols.map(([t,c])=>el('th',{scope:'col',class:c,text:t})),el('th',{scope:'col',class:'rough-shift-actcol'+(noAct?' is-tip':'')},infoTip(tip,(admin?'承認':mineLog?'履歴':'申請')+'の説明')))),
    el('tbody',{},rows.length?rows:[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:find.trim()?NONE:empty}))])))));
 }
 function paintNeeds(today){
  const list=waiting().filter(x=>hits(x.who)&&(!kinds.size||kinds.has(x.type)));
  const draw=x=>{const f=askFace(x,today);
   return el('tr',{class:x.id===mark?'is-marked':'','data-ask':x.id},...whoCells(x.who),el('td',{},clipText(f.kind)),el('td',{},clipText(f.days)),el('td',{class:'is-num'+(f.books?' is-alert':''),text:f.books?f.books+'件':'—'}),
    el('td',{},clipText(f.text)),el('td',{},clipText(askAt(x.t))),el('td',{class:'rough-shift-actcol'},el('span',{class:'rough-shift-acts'},answerAsk(x,today))));};
  label.textContent='調整中の申請 '+list.length+'件';
  askTable(list,ASK_COLS,draw,ASK_TIP,kinds.size?'選んだ種類の、返事を待っている申請はありません。':'返事を待っている申請はありません。');
 }
 // 担当スタッフ's 申請 (2026-12-21 本人): the same pulldown and labels as 管理者's, their own asks only. 申請: those waiting, whatever the
 // period, taken back here (取り下げ). 履歴: those answered (承認・取り消し) of the days shown, with the reason they wrote themselves; not the
 // lateness or absence lines, nor 管理者's reasons (those are 管理者's 履歴).
 function myAsks(days){
  const me=idOf(name),from=days[0],to=days.at(-1),inDays=(a,b)=>a<=to&&from<=b,dayOf=t=>ymd(new Date(t));
  const keep=(x,a,b)=>mineLog?['ok','no'].includes(x.state)&&inDays(a,b):x.state==='wait';
  return [...asks().filter(a=>a.who===me&&!a.added&&keep(a,a.from,a.to)).map(a=>({type:'leave',id:a.id,who:a.who,t:a.t,item:a})),
   ...fixAsks().filter(f=>f.who===me&&keep(f,f.date,f.date)).map(f=>({type:'fix',id:f.id,who:f.who,t:f.t,item:f})),
   ...patternAsks().filter(a=>a.who===me&&keep(a,dayOf(a.at||a.t),dayOf(a.at||a.t))).map(a=>({type:'pattern',id:a.id,who:a.who,t:a.t,item:a}))];
 }
 const dropOne=async x=>{const a=x.item;if(x.type==='leave')return dropAsk(a,paint);
  if(!await confirmPopup('申請を取り下げる',[x.type==='fix'?dayText(a.date)+'の打刻の修正の申請を取り下げます。':'シフトの初期設定の変更の申請を取り下げます。']))return;
  Object.assign(a,{state:'drop',at:NOW});keepShifts();paint();toast((x.type==='fix'?'打刻の修正':'シフトの初期設定の変更')+'の申請を取り下げました');};
 function paintMine(days,today){
  const list=myAsks(days).filter(x=>!kinds.size||kinds.has(x.type));
  if(!mineLog)label.textContent='調整中の申請 '+list.length+'件';
  if(mineLog){const own=x=>x.type==='leave'?x.item.note:x.type==='fix'?x.item.why:'';
   const leaveLength=a=>Math.round((new Date(a.to+'T12:00')-new Date(a.from+'T12:00'))/864e5)+1+'日';
   const drawLog=x=>{const f=askFace(x,today),a=x.item,[t,c]=ASK_STATE[a.state];
    return el('tr',{class:x.id===mark?'is-marked':'','data-ask':x.id},el('td',{},clipText(f.kind)),el('td',{},clipText(f.days)),el('td',{},clipText(x.type==='leave'?leaveLength(a):f.text)),
     el('td',{},clipText(own(x)||'—')),el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{},clipText(askAt(x.t))),el('td',{class:'rough-shift-actcol'}));};
   return askTable(list,[ASK_COLS[0],ASK_COLS[1],['内容','is-what'],['理由','is-why'],['状態','is-state'],ASK_COLS[4]],drawLog,MINE_LOG_TIP,kinds.size?'この期間の、選んだ種類の申請の履歴はありません。':'この期間の申請の履歴はありません。',true);}
  const draw=x=>{const f=askFace(x,today),a=x.item,[t,c]=ASK_STATE[a.state],state=el('span',{class:'rough-bk-dot is-'+c},t);
   return el('tr',{class:x.id===mark?'is-marked':'','data-ask':x.id},el('td',{},clipText(f.kind)),el('td',{},clipText(f.days)),el('td',{class:'is-num'+(f.books&&a.state!=='no'?' is-alert':''),text:f.books?f.books+'件':'—'}),
    el('td',{},clipText(f.text)),el('td',{},state),el('td',{},clipText(askAt(x.t))),
    el('td',{class:'rough-shift-actcol'},el('span',{class:'rough-shift-acts'},a.state==='wait'?button('取り下げ',()=>dropOne(x)):null)));};
  askTable(list,[...ASK_COLS.slice(0,4),['状態','is-state'],ASK_COLS[4]],draw,MINE_TIP,kinds.size?'選んだ種類の、返事を待っている申請はありません。':'返事を待っている申請はありません。');
 }
 sheet.append(bar,grid);node.append(sheet,foot);
 // From the bell (シフトの提出): the 申請 page on シフトの提出 and, for one's own, the form open. From an ask's card (社内チャット):
 // the 申請 page on its list, in its week, its row marked.
 const today1=ymd(new Date(NOW)),show=query.get('show');
 const fromBell=show==='submit'&&submitOn()&&!soloStaff()&&(admin||submits(name))?openPeriod(today1):null;
 // From the bell (シフトの未提出): シフト on the period handed in now, 提出の一覧 open (管理者権限以上), or the form (one's own).
 if(fromBell){mode='plan';planSpan='week';monday=mondayOf(new Date(fromBell.from+'T12:00'));subsOpen=admin&&query.get('open')!=='1';}
 // From an ask's card (社内チャット) or the bell: 対応が必要 (担当スタッフ: 申請) on its row, marked. One answered already is in 履歴 (管理者権限以上),
 // that person's lines of its month; the person's own stays on 申請 in its week.
 if(show==='asks'&&!soloStaff()){mode='asks';const id=query.get('id')||'',kind=id[0];
  const a=kind==='K'?askById(id):kind==='P'?fixAsks().find(x=>x.id===id):kind==='S'?patternAsks().find(x=>x.id===id):null,day=a?(a.from||a.date||ymd(new Date(a.at||a.t))):'';
  if(a&&(admin||a.who===idOf(name))){mark=a.id;kinds.clear();
   if(admin&&a.state!=='wait'){findWas=find;mode='log';logSpan='pay';logAt=day;find=search.value=nameOf(a.who);mark='';}
   else{if(!admin)mineLog=a.state!=='wait';monday=mondayOf(new Date(day+'T12:00'));}}}
 // From スキマくんAI: one person's 履歴 (管理者権限以上 only, as the reasons say how a person is; the others, and an ID of no one, get the page as usual).
 if(show==='log'&&admin){const who=idOf(query.get('who')||'');if([...STAFF,...formerPeople()].some(p=>p.id===who))openLogOf(who,query.get('from'),query.get('to'));}
 paint();
 if(fromBell&&query.get('open')==='1'&&!subOf(name,fromBell.from))setTimeout(()=>submitDialog(name,fromBell,name,today1,paint),0);
 // From the bell (初期設定の変更): the change waiting to answer, or the person's own 初期設定 with the answer.
 if(show==='pattern'&&!soloStaff()){const who=admin?idOf(query.get('who')||name):idOf(name),a=admin?patternAskOf(who):null;
  if(STAFF.some(p=>p.id===who))setTimeout(()=>a?patternAskDialog(a,name,today1,paint):patternDialog(who,name,admin,today1,paint),0);}
 // From a shift's card (社内チャット): that person's day on the week, marked.
 const day=query.get('day');
 if(!show&&/^\d{4}-\d{2}-\d{2}$/.test(day||'')){const who=idOf(query.get('who')||'');if(admin||who===idOf(name)){if(query.get('view')==='done')goPunches(who,day);else{planSpan='week';markDay=who+'|'+day;monday=mondayOf(new Date(day+'T12:00'));paint();}}}
 // From 集計レポート's 月ごと: that month of the shifts, or of the punches, of one person.
 const at=query.get('at');
 if(!show&&!day&&/^\d{4}-\d{2}-\d{2}$/.test(at||'')){payAt=at;if(query.get('view')==='done'){mode='done';doneSpan='pay';}else planSpan='pay';const who=query.get('who');if(admin&&who)find=search.value=nameOf(idOf(who));paint();}
 if(mark||markDay)setTimeout(()=>node.querySelector('tr.is-marked,td.is-marked')?.scrollIntoView({block:'center'}),0);
 const onLog=e=>goLog(e.detail.who,e.detail.date);addEventListener('rough-attendance-log',onLog);
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);addEventListener('rough-shifts',onChange);
 // 打刻くん (another tab; 2026-12-15 本人「どこのページにも表示させてる方がいい」): 管理者権限以上, in the page's head, the same place on
 // every tab; light grey as a way off the page's own steps. Punching for someone is in today's window (代わりに打刻).
 // 「CSV ▾」 (管理者権限以上; 2026-12-21 本人「他の CMS からの乗り換え」): the tab open says what is in it (rough-shift-csv.js). Written out:
 // the days and the people on the table now (the name searched, the labels chosen).
 // DAKOKUKUN (and the person's own buttons) stand at the right end of the head, before CSV (rough-head.css).
 const csvShown=()=>{const today=ymd(new Date(NOW)),o=submitOn()?openPeriod(today):null;
  return mode==='plan'?roster().filter(w=>hits(w)&&shownIds(onScreen,today,o).has(idOf(w))):[...roster(),...goneOn(onScreen)].filter(hits);};
 const csvAsks=()=>[...asks().map(a=>({type:'leave',item:a})),...fixAsks().map(a=>({type:'fix',item:a})),...patternAsks().map(a=>({type:'pattern',item:a}))]
  .filter(x=>x.item.state!=='drop'&&hits(x.item.who)&&(!kinds.size||kinds.has(x.type))).sort((a,b)=>b.item.t-a.item.t);
 const csvBtn=admin?csvButton(()=>csvItems({mode,me:name,who:csvShown,dates:()=>onScreen,range:()=>[onScreen[0],onScreen.at(-1)],asks:csvAsks,
  log:()=>logFound(onScreen).filter(r=>focusNow()||!logPicks.size||logPicks.has(r.k)),logKinds:LOG_LABELS,toast,after:onChange}),{class:'rough-side rough-cs-csvbtn rough-shift-csv'}):null;
 return {title:'勤怠管理',titleIcon:'calendar-alt',headTip,node,refresh:onChange,headerExtra:admin?[rowEnd,dakokuLink(DAKOKU,{class:'rough-dakoku-open'})]:[rowEnd,ownRow],headerCsv:csvBtn,
  mount(){if(subsOpen)drawSubs();},
  dispose(){subsPanel.shut();removeEventListener('rough-attendance-log',onLog);removeEventListener('vendor-settings',onChange);removeEventListener('rough-shifts',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

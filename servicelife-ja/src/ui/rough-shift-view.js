import {searchBox} from './rough-search.js';
import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {dateBox,timeBox} from './rough-date.js';
import {toast,roughDialog,field,clipText,confirmPopup,askLeave,infoTip,withTip} from './rough-settings-view.js';
import {NOW,bookingHref,awayBookings,openMenu,listWhen,staffOpens} from './rough-bookings-view.js';
import {opensBookings,workHref} from './rough-chores.js';
import {shiftState,keepShifts,people,staffInfo,shiftOf,punchOf,ymd,fixPunch,formerStaff,KEEP_YEARS,nameOf,idOf,dayKey,usualWeek,soloStaff,staffAvatar,staffColor,
 PART_KINDS,WORK_KIND,JOB_KIND,UNPAID_KIND,kindLabel,partName,hourlyCostOn,timerFloor,punch,runOf,paidMinutes,breakMinutes,piecesOf,nextStamp,staffNo,payPeriodOf} from './rough-staff.js';
import {bookingsOf,timerNow,timerControls,nowHM,todayOf} from './rough-timers.js';
import {listFace} from './rough-face.js';
import {closedDay,defaultShift,baseShift,patternOf,planOn,decidedOn,STAFF,markOf,markText,setMark,MARK_NAME} from './rough-staff.js';
import {submitOn,openPeriod,inOpen,undecided,wishOf,subOf,stateOf,STATE,handIn,decide,datesIn,deadlineOf,isLate,mdw,missing,periodShort,
 asks,askOn,askDays,askWork,askById,LEAVE_KINDS,leaveKind,fixAsks,fixAskOn,plannedShift,cameShift,groupOn} from './rough-shift-submit.js';
import {groups,groupById,groupIdOf,onShifts} from './rough-groups.js';
import {countBox} from './rough-count.js';
import {goalOn,baseGoal,goalChanged,setGoal,goalGroups,goalState,weekGoals,setWeekGoals} from './rough-goals.js';
import {trendOf,trendAll} from './rough-attendance.js';
import {patternNeedsOk,submits,setSubmits,patternAsks,patternAskOf,askPattern} from './rough-shift-rules.js';
import {adjustOn,adjustOfAsk,adjustBy,adjustHref,canAdjust,askAdjust,endAdjust,dayRef,seeAdjust,adjustRef} from './rough-adjust.js';
import {KIOSK_WORD,DAKOKU,photoButton,punchState,punchNow,PUNCH_DONE} from './rough-kiosk.js';
import {dakokuLink} from './dakoku-app.js';
import {pickPeriod} from './rough-day-picker.js';
import {earlyMin,awaysOf} from './rough-early.js';
import {beforeMin,overMin,gapFrom,lengthText} from './rough-gap.js';
import {line} from './rough-chat-parts.js';
import {switchGroup,stepButtons,periodButton} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {periodTitle} from './rough-period.js';
import {boardDay,dayLine,besideCell} from './rough-shift-board.js';
import {shiftCell} from './rough-shift-cell.js';
import {LOG_KINDS,logRows,logOn,logTable} from './rough-attendance-log.js';
import {listPager} from './rough-pager.js';
import {WEEK,pad,dayText,head,md,time,toMin,hoursOf,hoursText,pieceName,hm,mondayOf,datesOf,leaveOn} from './rough-shift-days.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). 予約一覧 offers only the people working at
// the booked time (rough-staff.js). 管理者権限以上 edits everyone; other staff see only their own row.
// 休暇の申請 follows Deputy's leave and Connecteam's time off (Jobber has none): a person asks for days off, 管理者 approves
// or declines (取り消し); an approved day is off (休み), so 予約一覧 no longer offers the person then. The asks and シフトの提出
// are on a page of their own (申請, as When I Work's Time Off Requests and Homebase's Team › Time Off › Requests), reached from
// the tab or from the numbers above the week (2026-12-13 本人: the week stays as tall as the staff list).
// The pay period's 締め (承認・支払い済み・CSV) and the tips are in 集計レポート (rough-payroll.js; 2026-12-16 本人「勤怠はあくまでも
// シフトとか…そこの必要な情報だけをピックアップさせて、集計の方で関連付け」).
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=v;return x;};
const choice=(options,value)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return sw(s);};
const between=(from,to)=>datesOf([new Date(from+'T12:00'),new Date(to+'T12:00')]);

const askBooked=a=>new Set(between(a.from,a.to).flatMap(d=>bookingsOf(a.who,d).map(x=>x.b))).size;
// The bookings a change in 勤怠 would leave with someone off or late (予約一覧's 担当の替えが必要): the change is tried, counted
// and put back, so this counts as 予約一覧, the dashboard and the bell will (teams, a one-person business, a late start).
function newAwayList(change){
 // Each person away on each time of a booking, with why: a booking counts when someone on it is newly away (or for a new reason).
 const keys=()=>awayBookings().flatMap(x=>x.away.map(y=>[x.b.no,x.t,x.part,y.name,y.kind,y.min||0].join('|')));
 const was=new Set(keys()),keep=JSON.stringify({days:shiftState.days,marks:shiftState.marks||{},usual:shiftState.usual,pattern:shiftState.pattern||{}});
 change();const fresh=new Set(keys().filter(k=>!was.has(k)).map(k=>k.split('|')[0])),list=awayBookings().filter((x,i,all)=>fresh.has(x.b.no)&&all.findIndex(y=>y.b===x.b)===i).sort((x,y)=>x.t-y.t);
 Object.assign(shiftState,JSON.parse(keep));return list;
}
const newAway=change=>newAwayList(change).length;
// Said once, before the change is saved (2026-12-13 本人: 勤怠 does not stop it; the booking is changed on 予約一覧 by hand).
const AWAY_TIP='予約一覧で割り当てた予約がある日を、休み・欠勤にします（遅刻や、シフトの時間の変更で、予約の時間に働けなくなる時も同じです）。\n保存しても、予約の割り当ては変わりません。\n\n保存すると、管理者の通知（ベル）とダッシュボードの「対応が必要」に「担当の替えが必要」が出ます。\n予約一覧で割り当てを替えると、消えます。\n\n受付番号を押した時も、この変更を保存してから、予約一覧を開きます。';
// The bookings stand in it as on the day's window (the time and the name, the number under them): a number saves the change and opens the booking on the card where the person is
// changed (2026-12-19 本人「必要なところを抽出して、もうすぐいける」). The answer is false, true, or {go} (where to, once saved).
async function okAway(list,extra=[]){
 if(!list.length)return true;
 let go='';const rows=list.map(x=>el('li',{class:'is-booking'},el('span',{class:'rough-shift-at'},listWhen(ymd(new Date(x.t))+'T'+hm(x.t).padStart(5,'0'))),clipText(x.b.name+(x.part==='survey'?'（下見）':x.part==='extra'?'（追加）':'')),
  el('a',{href:bookingHref(x.b.no,x.step),text:x.b.no,'aria-label':'保存して、受付番号 '+x.b.no+' の割り当てを開く',onclick:e=>{e.preventDefault();go=bookingHref(x.b.no,x.step);e.currentTarget.closest('dialog').querySelector('.rough-yes').click();}})));
 const ok=await confirmPopup('割り当て済みの予約が'+list.length+'件あります',[...extra,soloStaff()?'受付番号を押すと、予約の詳細をご確認いただけます。':'受付番号を押すと、割り当てられている詳細をご確認いただけます。'],
  {go:true,tip:AWAY_TIP,extra:el('div',{class:'rough-shift-day rough-away-list'},el('ul',list.length>4?{class:'is-long',tabindex:'0','aria-label':'割り当て済みの予約'}:{},rows))});
 return ok&&go?{go}:ok;
}
// After the window that saved is closed, so leaving the screen asks nothing.
const goAfter=ok=>{if(ok?.go)setTimeout(()=>{closeAll();location.hash=ok.go;},0);};
// An ask approved, in the words of 削除の確認 (2026-12-19 本人「本当に承認しますか？承認すると元に戻せません」), with the bookings it leaves
// without the person (n). There is no way to take an approval back; the days after it are changed on the table.
const okApprove=(what,tip,n=0,extra=[])=>confirmPopup('申請を承認',[what+'を、本当に承認しますか？','承認すると元に戻せません。',...extra,...(n?['この期間に割り当て済みの予約が'+n+'件あります。',soloStaff()?'予約一覧で予約日時を変えてください。':'予約一覧で担当を替えてください。']:[])],{tip});
// 遅刻・当日欠勤・病欠・無断欠勤 (2026-12-13・16 本人): on a day with a shift, up to tomorrow (When I Work: an absence is reported within the
// 24 hours before the shift, or after it). 遅刻 in minutes, 15 at first, up and down by 15, any number typed.
const MARK_TIP='その日の勤怠の様子を記録します。\nシフト（予定）はそのまま残ります。\n\n「出勤」の時は「遅刻」、「休み」の時は「当欠・病欠・無欠」を選べます。\nふつうの休みは「なし」のままにします。\n\n・遅刻：遅れた時間（分）を入れます。予約一覧の割り当ては、着く時間からになります。\n・当日欠勤：休むと連絡があった日です。\n・病欠：病気で休んだ日です。当日欠勤の回数には入りません。分けない時は「当日欠勤」にします。\n・無断欠勤：連絡がなく来なかった日です。\n\n当日欠勤・病欠・無断欠勤の日は、働いていない日として数えます（稼働時間・給与・CSV・集計レポートの人件費）。\n勤務の記録（打刻）がある日は、欠勤にできません。\n\n付けられるのは、今日より前の日と、今日・明日です。\n直した記録は、理由と一緒に履歴に残ります。';
const STEP_MIN=15,MAX_MIN=480;

// The windows over the table closed at once, without asking (an answer was given, or the talk goes on in the chat).
const closeAll=()=>document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.dispatchEvent(new Event('close')));
// The day pressed on the table (2026-12-16 本人「9時から15時とかのマスをタップしました…チャットで相談とか…入力フォームがあって、調整して
// くれませんかみたいなのを、一言入力した上で保存をする」): the shift, a 休暇の申請 waiting answered here too, and a request to move the day.
const ADJUST_TIP='この日のシフトを動かしてほしい時だけ「する」を選び、ひとこと書いて保存します。\n・本人の通知（ベル）に「シフトの調整の依頼」が出て、個別のチャットにも同じ文が届きます。\n・表のその日は「調整中」になります。\n\nシフトは、ここで直すまで今のままです。\nシフトを直すか、「調整を終える」を押すと、「調整中」は消えます。\n\n先にやり取りしたい時は、左下の「チャットで相談」を押します（書いた文も入ります）。';
// 出勤 asks for the hours and 遅刻; 休み for how the person was away (2026-12-19 本人「当欠から無欠までは、休みのスイッチを入れた時にだけ」).
// away: opened on 休み (欠勤にする of 出退勤).
function dayDialog(who,date,redraw,today,me,role,away=false){
 const now=shiftOf(who,date),usual=baseShift(who,date),own=shiftState.days[dayKey(who,date)],ask=askOn(who,date),wish=own?undefined:wishOf(who,date);
 const from=timeInput(now?.from||usual?.from||'09:00'),to=timeInput(now?.to||usual?.to||'18:00');
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),times=el('div',{class:'root-setting-row'},fFrom,fTo);
 const list=bookingsOf(who,date);
 // Not after tomorrow. 当欠・病欠・無欠 stand on a shift (which stays as it was), so a day that had none is only 休み.
 const was=now?markOf(who,date):null,gone=!!was&&was.kind!=='late',tomorrow=ymd(new Date(new Date(today+'T12:00').getTime()+864e5)),markable=date<=tomorrow;
 const work=choice([['on','出勤'],['off','休み']],now&&!gone&&!away?'on':'off');
 const kindsOf=on=>[['','なし'],...Object.entries(MARK_NAME).filter(([k])=>on===(k==='late'))];
 const mark=choice(kindsOf(work.value==='on'),was?.kind||'');mark.setAttribute('aria-label','項目を選択');
 const min=el('input',{type:'number',min:'1',max:String(MAX_MIN),step:'1',inputmode:'numeric','aria-label':'遅れた時間（分）'});min.value=String(was?.kind==='late'?was.min:STEP_MIN);
 const bump=n=>{const v=Math.round(Number(min.value))||0,next=n>0?Math.floor(v/STEP_MIN)*STEP_MIN+STEP_MIN:Math.ceil(v/STEP_MIN)*STEP_MIN-STEP_MIN;min.value=String(Math.min(MAX_MIN,Math.max(STEP_MIN,next)));min.dispatchEvent(new Event('input',{bubbles:true}));};
 const minBox=el('div',{class:'rough-shift-min'},button('−',()=>bump(-1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分減らす'}),min,el('span',{text:'分'}),button('＋',()=>bump(1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分増やす'}));
 const why=el('textarea',{rows:'2',placeholder:'例：体調不良のため、朝に本人から電話がありました。'});
 const fMark=field('項目を選択',mark,600,'',MARK_TIP),fMin=field('遅れた時間',minBox,600),fWhy=field('記録の理由',why,600);
 const markRows=el('div',{class:'rough-shift-markbox'},el('div',{class:'root-setting-row'},fMark,fMin),fWhy);
 const markNow=()=>mark.value?{kind:mark.value,...(mark.value==='late'?{min:Math.round(Number(min.value))}:{})}:null;
 const markChanged=()=>JSON.stringify(markNow())!==JSON.stringify(was);
 const sync=()=>{const off=work.value==='off';times.hidden=off;markRows.hidden=!markable||off&&!now;fMin.hidden=mark.value!=='late';fWhy.hidden=!markChanged();};
 work.addEventListener('change',()=>{const on=work.value==='on';mark.replaceChildren(...choice(kindsOf(on),'').childNodes);mark.value=was&&on===!gone?was.kind:'';sync();});mark.addEventListener('change',sync);min.addEventListener('input',sync);
 const sub=wish!==undefined?subOf(who,openPeriod().from):null;
 const adj=adjustOn(who,date),can=canAdjust(who,date,today,me),say=el('textarea',{rows:'2',placeholder:'例：この日は人数が足りているので、12日（土）に移れますか？'});
 // The words are asked for only when a move is asked for (2026-12-19 本人「調整依頼をする場合だけ、その入力フォームが表示される」); it
 // stands last, so nothing under it moves as it opens.
 const asking=choice([['','しない'],['on','する']],''),fSay=field('依頼の内容',say,600);asking.setAttribute('aria-label','調整の依頼');fSay.hidden=true;
 const sayText=()=>asking.value?say.value.trim():'';
 asking.addEventListener('change',()=>{fSay.hidden=!asking.value;fSay.setError('');if(asking.value){say.focus({preventScroll:true});fSay.scrollIntoView({block:'nearest'});}});
 // The number opens the booking on the card where the person is changed: 割り当て, 下見 or 追加の日時.
 const stepOf=kind=>kind.includes('下見')?'survey':kind.includes('追加')?'date':'fixed';
 const openBooking=async (no,step)=>{if(shiftNow()!==shiftWas&&!await askLeave('シフトの変更を保存せずに、予約を開きますか？'))return;closeAll();location.hash=bookingHref(no,step);};
 const answered=()=>{redraw();closeAll();};
 const note=ask?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note is-ask'},'休暇の申請：'+leaveKind(ask)+'　'+askDays(ask)+(ask.note?'（'+ask.note+'）':'')),
   el('span',{class:'rough-shift-acts'},button('取り消し',()=>declineDialog(ask,me,role,answered)),button('承認',()=>approveAsk(ask,me,answered),{class:'primary'})))
  :own?.leave?el('p',{class:'rough-shift-note'},'休暇の申請を承認した休暇です。')
  :wish!==undefined?el('p',{class:'rough-shift-note is-ask'},'シフトの提出：'+(wish?time(wish.from)+'–'+time(wish.to):'休み希望')+(sub?.note?'（'+sub.note+'）':'')):null;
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
 roughDialog('シフトを編集',body,{width:480,left:chat,saveLabel:'保存',tip:'この日だけのシフトと、勤怠の記録（遅刻・当日欠勤・病欠・無断欠勤）です。\n毎週・くり返しの形は、表の右の「操作」の「…」から変えます。\n予約一覧で割り当てる時は、この時間に出勤している人だけを選べます。',async onSave(){
  [fTo,fMin,fWhy,fMark,fSay].forEach(f=>f.setError(''));
  if(work.value==='on'&&!(from.value&&to.value&&to.value>from.value)){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  // Away on a day with a shift: the shift stays, the mark says how (当日欠勤・病欠・無断欠勤).
  const off=work.value==='off',missed=off&&!!mark.value;
  const next=missed?{from:now.from,to:now.to}:off?{off:true,...(own?.leave?{leave:own.leave}:{})}:{from:from.value,to:to.value},same=JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  const marking=!markRows.hidden&&markChanged(),m=marking?markNow():null;
  if(marking&&m?.kind==='late'&&!(m.min>=1&&m.min<=MAX_MIN)){fMin.setError('1〜'+MAX_MIN+'分にしてください。');min.focus();return '入力を確認してください。';}
  if(marking&&m&&m.kind!=='late'&&punchOf(who,date)){fMark.setError('この日は勤務の記録（打刻）があります。来ていた時は「遅刻」にするか、実績で記録を直してください。');mark.focus();return '入力を確認してください。';}
  if(marking&&!why.value.trim()){fWhy.setError('記録の理由を入れてください。');why.focus();return '入力を確認してください。';}
  const text=sayText(),still=JSON.stringify(next.off?null:next)===JSON.stringify(now?{from:now.from,to:now.to}:null);
  if(asking.value&&!text){fSay.setError('依頼の内容を入れてください。');say.focus();return '入力を確認してください。';}
  if(!marking&&still){if(!text)return 'シフトが変わっていません。';askAdjust(who,date,me,text);redraw();toast(nameOf(who)+'：'+dayText(date)+'の調整の依頼を送りました');return;}
  const k=dayKey(who,date),apply=()=>{if(same)delete shiftState.days[k];else shiftState.days[k]=next;if(marking)(shiftState.marks||={})[k]={...(m||{kind:null})};};
  const ok=await okAway(newAwayList(apply));if(!ok)return false;
  if(same)delete shiftState.days[k];else shiftState.days[k]=next;
  if(marking)setMark(who,date,m,why.value.trim(),nameOf(me),NOW);
  if(!still)endAdjust(who,date);
  if(text)askAdjust(who,date,me,text);
  keepShifts();redraw();toast(nameOf(who)+'：'+dayText(date)+(marking?'の'+(m?MARK_NAME[m.kind]:'勤怠の記録')+'を'+(m?'保存':'外')+'しました':'のシフトを保存しました'));goAfter(ok);}});
}
// The person's own day, only to read (担当スタッフ・顧客対応): the same window beside the square, with the same parts in the same order as 管理者's.
// A request of 管理者 to move the day is answered from here too, in their 1:1 chat.
function ownDayDialog(who,date,role,words){
 const ask=askOn(who,date),adj=adjustOn(who,date),list=bookingsOf(who,date),leave=askById(shiftState.days[dayKey(who,date)]?.leave);
 const part=(title,...inner)=>el('div',{class:'rough-shift-day'},el('h4',{text:title}),...inner);
 const chat=adj?button('チャットで相談',()=>{closeAll();location.hash=adjustHref(adjustRef(who,date),adj.byId,who,role).replace('&adjust=1','');},{class:'rough-side'}):null;
 const box=roughDialog('シフト',el('div',{class:'rough-form rough-shift-own'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)),
  part('シフト',el('p',{},el('strong',{text:words+(leave?'（'+leaveKind(leave)+'）':'')}))),
  ...(ask?[part('休暇の申請',el('p',{text:leaveKind(ask)+'　'+askDays(ask)+'（調整中）'}),ask.note?el('p',{text:ask.note}):null)]:[]),
  ...(adj?[part('調整の依頼',el('p',{text:adj.text}),el('p',{class:'is-by',text:adjustBy(adj)}))]:[]),
  part('割り当てられた予約',list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{class:'is-booking'},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+kind),
   opensBookings(role)||staffOpens(b,nameOf(who))?el('a',{href:workHref(role,b.no),text:b.no,onclick:()=>closeAll()}):el('span',{class:'is-no',text:b.no})))):el('p',{text:'—','aria-label':'なし'}))),
  {width:480,left:chat,tip:'この日のシフトと、あなたに割り当てられた予約です。\nシフトを変えられるのは、管理者だけです。\n\n・有給休暇や長い休み：画面の一番上の「休暇を申請」から頼みます。'+(submitOn()?'\n・次の期間の休み：「シフトを提出」で「休み希望」にします。':'')+'\n・そのほかの相談：社内チャットで管理者に伝えます。'});
 // Read once closed: the table is drawn again then, and the window stands beside its square until that.
 if(adj)box.addEventListener('close',()=>seeAdjust(who,date),{once:true});
}
// 初期設定 (the person's default shift; the staff set their own, 管理者権限以上 anyone's). The days off said one of two ways, by
// weekday (each with its hours, as Jobber's and Homebase's working hours by day) or as a run of days on and off from a start
// day (Deputy's set pattern), and set days of the month on top (Connecteam). Kept in rough-staff.js with the usual week.
const PATTERN_TIP='毎週・くり返しのシフトの形です。\nシフトの表と、シフトの提出の最初の形になります。\n\n休みの決め方：\n・曜日で決める：チェックを外した曜日が休みです（1つでも、いくつでも）。\n・勤務と休みのくり返し：「3日働いて1日休む」のように、始める日から順にくり返します。曜日はずれていきます。\n・毎月休む日：毎月の決まった日にち（例：5日と20日）を休みにします。上のどちらとも一緒に使えます。\n\n29日・30日・31日がない月は、その日の休みはありません（Googleカレンダーなどのくり返しと同じ決まりです）。';
const PATTERN_REST='\nこのほかの休みは、表のその日を押して入れます。\n\n予定が決まった期間（シフトの提出の「予定を決める」の後）は、初期設定を変えても変わりません。';
const OWN_PATTERN_REST=()=>'\nこのほかの休みは、画面の一番上の「休暇を申請」'+(submitOn()?'か、「シフトを提出」の「休み希望」':'')+'で頼みます。\n\n管理者が予定を決めた期間は、初期設定を変えても変わりません。';
// 設定 › 勤怠管理 「承認が要る」: the staff ask for a change of their own, 管理者 answers it. 管理者's own window: シフトの提出, person by person.
const PATTERN_ASK_TIP='\n\nこの事業所では、初期設定の変更に管理者の承認が要ります。\n「申請」を押すと、管理者の通知（ベル）に出ます。\n承認されるまでは、今の形のままです。返事は、あなたの通知（ベル）に届きます。';
const SUBMITS_TIP='この人が、期間ごとにシフトを提出するかどうかです。\n\n・提出する：締め切りの前に、未提出の知らせが届きます。\n・提出しない：毎週決まった日に働く人などに使います。\n知らせは届かず、予定はいつも初期設定の形で決まります。\n休みたい日は、「休暇を申請」から申請します。';
// The 初期設定 said in a line: the days off, or the run of days, and the days of the month.
function patternText(p,week){
 const off=[1,2,3,4,5,6,0].filter(i=>!week[i]).map(i=>WEEK[i]),month=(p?.monthly||[]).length?'毎月'+p.monthly.join('・')+'日':'';
 return p?.how==='cycle'?[p.on+'勤'+p.off+'休（'+md(p.start)+'から、'+time(p.from)+'–'+time(p.to)+'）',month&&month+'が休み'].filter(Boolean).join('・'):'休み：'+([off.length?off.join('・')+'曜日':'',month].filter(Boolean).join('・')||'なし');
}
// The groups opened at the foot of the week's table, kept on this device. Until someone presses, both are shut.
const FOOT_STORE='sukimakun-shift-foot';let footNow=null;
const footKept=()=>{try{const v=localStorage.getItem(FOOT_STORE);return v===null||v==='1'?null:v;}catch{return footNow;}};
const keepFoot=groups=>{footNow=groups.join();try{localStorage.setItem(FOOT_STORE,footNow);}catch{/* kept until reload */}};
const nextDays=today=>[...Array(14)].map((_,i)=>{const d=new Date(today+'T12:00');d.setDate(d.getDate()+i);return ymd(d);});
// 14 days of a 初期設定; was: the days that differ from it are marked.
const previewDays=(days,planOf,was=null)=>el('div',{class:'rough-shift-preview-days'},days.map(d=>{const v=planOf(d),moved=was&&JSON.stringify(v)!==JSON.stringify(was(d));
 return el('span',{class:'rough-shift-preview-day'+(v?'':' is-off')+(moved?' is-moved':'')},el('span',{class:'rough-shift-preview-date',text:head(d)}),el('span',{text:v?time(v.from)+'–'+time(v.to):'休み'}));}));
// The days not decided yet that would become off with a booking on them (today and the 60 days after).
const patternClash=(who,p,week,today)=>[...Array(61)].map((_,i)=>{const d=new Date(today+'T12:00');d.setDate(d.getDate()+i);return ymd(d);})
 .filter(d=>!shiftState.days[dayKey(who,d)]&&!decidedOn(d)&&defaultShift(who,d)&&!planOn(p,week,d)&&bookingsOf(who,d).length);
const clashText=list=>list.slice(0,3).map(head).join('・')+(list.length>3?' ほか'+(list.length-3)+'日':'');
const putPattern=(who,p,week)=>{week.forEach((s,i)=>{usualWeek(who)[i]=s;});(shiftState.pattern||={})[idOf(who)]=p;};
// 管理者 answers a change asked for: the form now and the form asked side by side, the days that change marked.
function patternAskDialog(a,me,today,redraw){
 // From the first day not decided yet: the days decided stay as they are whatever the answer.
 const start=datesIn(today,nextDays(nextDays(nextDays(today).at(-1)).at(-1)).at(-1)).find(d=>!decidedOn(d))||today;
 const who=a.who,days=nextDays(start),now=d=>planOn(patternOf(who),usualWeek(who),d),next=d=>planOn(a.pattern,a.week,d);
 const done=word=>{keepShifts();closeAll();redraw();toast(nameOf(who)+'：シフトの初期設定の変更を'+word);};
 const answer=(state,more={})=>Object.assign(a,{state,by:nameOf(me),byId:idOf(me),at:NOW,seen:false,...more});
 const approve=async()=>{const clash=patternClash(who,a.pattern,a.week,today),apply=()=>putPattern(who,structuredClone(a.pattern),structuredClone(a.week)),n=newAway(apply);
  if(!await okApprove(nameOf(who)+'のシフトの初期設定の変更','予定が決まっていない日から、新しい形になります。\n1日だけ変えた日は、そのままです。',n,n&&clash.length?[clashText(clash)+'が休みになります。']:[]))return;
  apply();answer('ok');done('承認しました');};
 const decline=()=>{const why=el('textarea',{rows:'3',placeholder:'例：土曜日の人数が足りないため、今の形でお願いします。'});
  const node=roughDialog('申請を取り消す',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)})),field('取り消しの理由（任意）',why,600)),{width:480,quietOnTop:true,saveLabel:'取り消す',tip:'初期設定の変更の申請を断ります。\nシフトの初期設定は今のままです。\n\n書いた理由は、申請した人の通知（ベル）に届きます。',onSave(){answer('no',{why:why.value.trim()});setTimeout(()=>done('取り消しました'),0);}});
  node.querySelector('footer button.primary').replaceChildren('取り消す');};
 roughDialog('初期設定の変更の申請',el('div',{class:'rough-form'},
  el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:nameOf(who)}),'　'+stamp(a.t)+'に申請'),el('span',{class:'rough-shift-acts'},button('取り消し',decline),button('承認',approve,{class:'primary'}))),
  el('div',{class:'rough-shift-preview'},el('h4',{text:'今の形　'+patternText(patternOf(who),usualWeek(who))}),previewDays(days,now)),
  el('div',{class:'rough-shift-preview'},el('h4',{text:'申請の形　'+patternText(a.pattern,a.week)}),previewDays(days,next,now))),
  {width:600,tip:'スタッフが申請した、シフトの初期設定の変更です。\n予定がまだ決まっていない日からの14日を、今の形と申請の形で並べています。\n青い枠の日が、変わる日です。\n\n・承認：予定が決まっていない日から、申請の形になります。\n・取り消し：今の形のままです。理由を書けます。\n\n承認が要るかどうかは、設定の「勤怠管理」で決めます。'});
}
const numBox=(v,label)=>{const x=el('input',{type:'number',min:'1',max:'14',step:'1',inputmode:'numeric','aria-label':label});x.value=String(v);return x;};
function patternDialog(who,me,admin,today,redraw){
 // asking: the person's own change goes to 管理者 first; one waiting is shown as it was asked, to correct or take back.
 const asking=!admin&&patternNeedsOk(),ask=admin?null:patternAskOf(who),p=ask?.pattern||patternOf(who),weekOf=ask?.week||usualWeek(who);
 const last=admin||ask?null:patternAsks().filter(a=>a.who===idOf(who)&&a.state!=='drop').at(-1);
 const how=choice([['week','曜日で決める（毎週）'],['cycle','勤務と休みのくり返し（○勤○休）']],p.how==='cycle'?'cycle':'week');
 const rows=[1,2,3,4,5,6,0].map(i=>{const s=weekOf[i],box=el('input',{type:'checkbox'});box.checked=!!s;
  const from=timeInput(s?.from||'09:00'),to=timeInput(s?.to||'18:00'),sync=()=>{from.disabled=to.disabled=!box.checked;};box.addEventListener('change',sync);sync();
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),timeBox(from),el('span',{text:'〜'}),timeBox(to))};});
 const fWeek=field('出勤する曜日と時間',el('div',{},rows.map(r=>r.node)),600);
 const on=numBox(p.on||3,'勤務の日数'),off=numBox(p.off||1,'休みの日数'),start=el('input',{type:'date'});start.value=p.start||today;
 const cFrom=timeInput(p.from||'09:00'),cTo=timeInput(p.to||'17:00');
 const fOn=field('勤務の日数',on,600),fOff=field('休みの日数',off,600),fStart=field('始める日',start,600),fCTo=field('終了',cTo,600);
 const cycleBox=el('div',{},el('div',{class:'root-setting-row'},fOn,fOff,fStart),el('div',{class:'root-setting-row'},field('開始',cFrom,600),fCTo,el('div',{class:'root-setting-field','aria-hidden':'true',style:'--field-width:600px'})));
 const monthly=new Set(p.monthly||[]);
 const days=[...Array(31)].map((_,i)=>{const n=i+1,b=el('input',{type:'checkbox',value:String(n),'aria-label':'毎月'+n+'日'});b.checked=monthly.has(n);return el('label',{class:'rough-shift-mday'},b,el('span',{text:String(n)}));});
 const fMonth=field('毎月休む日（任意）',el('div',{class:'rough-shift-mdays'},days),600);
 const preview=el('div',{class:'rough-shift-preview','aria-label':'これから14日の形'});
 const read=()=>({how:how.value,on:Math.round(Number(on.value)),off:Math.round(Number(off.value)),start:start.value,from:cFrom.value,to:cTo.value,
  monthly:days.map(x=>x.querySelector('input')).filter(b=>b.checked).map(b=>Number(b.value))});
 const week=()=>{const w=Array(7).fill(null);rows.forEach(r=>{if(r.box.checked)w[r.i]={from:r.from.value,to:r.to.value};});return w;};
 const valid=x=>x.how!=='cycle'||x.on>=1&&x.on<=14&&x.off>=1&&x.off<=14&&!!x.start;
 const next=nextDays(today);
 const sync=()=>{const x=read();fWeek.hidden=x.how!=='week';cycleBox.hidden=x.how!=='cycle';
  preview.replaceChildren(el('h4',{text:'これからの14日（初期設定の形）'}),previewDays(next,d=>valid(x)?planOn(x,week(),d):null));};
 const turns=admin&&submitOn()?choice([['on','提出する'],['off','提出しない']],submits(who)?'on':'off'):null;
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)})),
  ask?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:'調整中：'}),stamp(ask.t)+'に申請した形です。'),el('span',{class:'rough-shift-acts'},button('取り下げ',async()=>{
   if(!await confirmPopup('申請を取り下げる',['シフトの初期設定の変更の申請を取り下げます。']))return;
   Object.assign(ask,{state:'drop',at:NOW});keepShifts();closeAll();redraw();toast('初期設定の変更の申請を取り下げました');}))):null,
  last?.state==='no'?el('p',{class:'rough-shift-note',text:'前の申請は取り消されました（'+last.by+'・'+stamp(last.at)+'）'+(last.why?'：'+last.why:'')}):null,
  turns?el('div',{class:'root-setting-row'},field('休みの決め方',how,600),field('シフトの提出',turns,600,'',SUBMITS_TIP)):field('休みの決め方',how,600),fWeek,cycleBox,fMonth,preview);
 body.addEventListener('change',sync);body.addEventListener('input',sync);sync();
 roughDialog('シフトの初期設定',body,{width:600,saveLabel:asking?'申請':'初期設定を保存',tip:PATTERN_TIP+(admin?PATTERN_REST:OWN_PATTERN_REST())+(asking?PATTERN_ASK_TIP:''),async onSave(){
  [fWeek,fOn,fOff,fStart,fCTo].forEach(f=>f.setError(''));const x=read();
  if(x.how==='week'){const bad=rows.find(r=>r.box.checked&&!(r.from.value&&r.to.value&&r.to.value>r.from.value));
   if(bad){fWeek.setError(WEEK[bad.i]+'曜日の終了は、開始より後にしてください。');bad.to.focus();return '入力を確認してください。';}}
  else{
   if(!(x.on>=1&&x.on<=14)){fOn.setError('1〜14の日数にしてください。');on.focus();return '入力を確認してください。';}
   if(!(x.off>=1&&x.off<=14)){fOff.setError('1〜14の日数にしてください。');off.focus();return '入力を確認してください。';}
   if(!x.start){fStart.setError('始める日を選んでください。');start.focus();return '入力を確認してください。';}
   if(!(x.from&&x.to&&x.to>x.from)){fCTo.setError('終了は開始より後にしてください。');cTo.focus();return '入力を確認してください。';}}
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
const SUBMIT_TIP='次の期間に働ける日と時間を、管理者に伝えます。\n最初は、初期設定の形で埋まっています。\n変えない時は、そのまま「初期設定で提出」を押します。\n\n・休みたい日は「休み希望」にします。\n・締め切りまでは、何度でも直して出し直せます。\n・締め切りを過ぎても出せますが、「遅れて提出」の印が付きます。\n\n管理者が「予定を決める」を押すと、その期間の予定が決まります。\n決まった後に休みたい時は、管理者に相談します。\n有給休暇や長い休みは、「休暇の申請」で申請します。';
function submitDialog(who,o,me,today,redraw){
 const sub=subOf(who,o.from),self=idOf(who)===idOf(me),dates=datesIn(o.from,o.to),late=isLate(o.from,today);let pay;
 const rows=dates.map(d=>{const def=defaultShift(who,d),v=sub&&d in sub.days?sub.days[d]:def;
  const work=choice([['on','出勤'],['off','休み希望']],v?'on':'off'),from=timeInput(v?.from||def?.from||'09:00'),to=timeInput(v?.to||def?.to||'17:00');
  work.setAttribute('aria-label',dayText(d)+'：出勤・休み希望');from.setAttribute('aria-label',dayText(d)+'の開始');to.setAttribute('aria-label',dayText(d)+'の終了');
  const sync=()=>{from.hidden=to.hidden=dash.hidden=work.value==='off';},dash=el('span',{text:'〜'});work.addEventListener('change',sync);sync();
  return {d,def,work,from,to,node:el('div',{class:'rough-shift-subrow'},el('span',{class:'rough-shift-subday',text:head(d)}),work,timeBox(from),dash,timeBox(to))};});
 const note=el('textarea',{rows:'2',placeholder:'例：19日は家族の用事のため休みたいです'});note.value=sub?.note||'';
 const fRows=field('働ける日と時間',el('div',{class:'rough-shift-subrows'},rows.map(r=>r.node)),600),fNote=field('メモ（任意）',note,600);
 const value=r=>r.work.value==='off'?null:{from:r.from.value,to:r.to.value};
 const asDefault=()=>rows.every(r=>JSON.stringify(value(r))===JSON.stringify(r.def?{from:r.def.from,to:r.def.to}:null));
 const lines=[el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(o.from)+' 〜 '+dayText(o.to)),
  el('p',{class:'rough-shift-note'},'締め切り：'+dayText(deadlineOf(o.from))+(sub?'　提出：'+stamp(sub.t):'')),
  // The pay period(s) the days fall in, counted with the days as the form has them now.
  (pay=payLine(who,today,dates,()=>Object.fromEntries(rows.map(r=>[r.d,value(r)])))).node,
  late&&self&&!sub?el('p',{class:'rough-shift-alert',role:'alert'},'！ 提出期限を過ぎています。遅れて提出として届きます。'):null];
 const reset=button('初期設定に戻す',()=>{rows.forEach(r=>{r.work.value=r.def?'on':'off';if(r.def){r.from.value=r.def.from;r.to.value=r.def.to;}r.work.dispatchEvent(new Event('change'));});label();pay.draw();},{class:'rough-side'});
 const node=roughDialog(self?'シフトを提出':'シフトを代わりに入力',el('div',{class:'rough-form'},...lines.filter(Boolean),fRows,fNote),{width:560,left:reset,saveLabel:'提出',tip:SUBMIT_TIP,onSave(){
  fRows.setError('');
  const bad=rows.find(r=>r.work.value==='on'&&!(r.from.value&&r.to.value&&r.to.value>r.from.value));
  if(bad){fRows.setError(head(bad.d)+'の終了は、開始より後にしてください。');bad.to.focus();return '入力を確認してください。';}
  const days=Object.fromEntries(rows.map(r=>[r.d,value(r)]));
  handIn(who,o.from,days,note.value.trim(),me,NOW,today);redraw();
  toast(self?'シフトを提出しました（'+dayText(o.from)+'〜）':nameOf(who)+'：シフトを代わりに入力しました');}});
 // The button says what it hands in: as it is (the 初期設定), or as changed.
 const save=node.querySelector('footer button.primary');
 function label(){save.replaceChildren(icon('save'),' '+(asDefault()&&!note.value.trim()?'初期設定で提出':self?'提出':'保存'));}
 node.addEventListener('change',()=>{label();pay.draw();});node.addEventListener('input',label);label();
}
async function decidePeriod(o,me,today,redraw){
 const left=missing(o.from,today).length,before=!isLate(o.from,today);
 if(!await confirmPopup('予定を決める',[dayText(o.from)+'〜'+dayText(o.to)+'の予定を決めます。',left?'まだ提出していない'+left+'人は、初期設定の形で決めます。':'全員の提出した形で決めます。',...(before?['！ まだ締め切り（'+dayText(deadlineOf(o.from))+'）の前です。']:[])],
  {go:true,tip:'提出した人は提出した形、まだの人と、提出しない人は初期設定の形で、その期間の予定を決めます。\n予約一覧の割り当ての候補も、決めた予定から出します。\n\n決めた後に1日だけ変える時は、表のその日を押します。\n有給休暇や長い休みは、スタッフが「休暇の申請」で申請します。\n初期設定を変えても、決めた期間の予定は変わりません。'}))return;
 decide(o.from,o.to,me,NOW);redraw();toast(dayText(o.from)+'〜'+dayText(o.to)+'の予定を決めました');
}
// A person asks for days off (Deputy: Request leave; Connecteam: Request time off, with a note for the manager).
function askDialog(me,today,redraw){
 const kind=choice(LEAVE_KINDS,'annual'),from=el('input',{type:'date',min:today}),to=el('input',{type:'date',min:today}),note=el('textarea',{rows:'3',placeholder:'例：家族の旅行のため'});
 from.value=to.value='';from.addEventListener('change',()=>{if(from.value&&(!to.value||to.value<from.value))to.value=from.value;});
 const fKind=field('休暇の種類',kind,600),fFrom=field('最初の日',from,600),fTo=field('最後の日',to,600),fNote=field('メモ（任意）',note,600);
 roughDialog('休暇を申請',el('div',{class:'rough-form'},fKind,el('div',{class:'root-setting-row'},fFrom,fTo),fNote),{width:480,saveLabel:'申請',tip:'有給休暇や長い休暇を申請します。\nふだんの休みは、シフトの提出と初期設定で決まるので、申請はいりません。\n\n管理者が承認すると、その日は休暇になります。\n承認されるまでは、今のシフトのままです。\n\n調整中の間は、上の「申請」から取り下げられます。\n1日だけの時は、最初の日と最後の日に同じ日を入れます。'+(submitOn()&&submits(me)?'\n\nシフトの提出をしている期間（まだ予定が決まっていない期間）の休みは、ここではなく「シフトの提出」で休み希望にします。':''),onSave(){
  [fFrom,fTo].forEach(f=>f.setError(''));
  if(!from.value||from.value<today){fFrom.setError(from.value?'今日より前の日は申請できません。':'最初の日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){fTo.setError('最後の日は、最初の日と同じか後にしてください。');to.focus();return '入力を確認してください。';}
  if(between(from.value,to.value).length>31){fTo.setError('1回の申請は31日までです。');to.focus();return '入力を確認してください。';}
  // A day of the period handed in now is asked through シフトの提出 (休み希望), so a day has one way, not two.
  const open=submits(me)?between(from.value,to.value).filter(d=>inOpen(d,today)):[];
  if(open.length){fFrom.setError(head(open[0])+(open.length>1?'〜'+head(open.at(-1)):'')+'は、まだ予定が決まっていません。「シフトを提出」で休み希望にしてください。');from.focus();return '入力を確認してください。';}
  const a={id:'K-'+(Math.max(0,...asks().map(x=>+String(x.id).slice(2)||0))+1),who:idOf(me),kind:kind.value,from:from.value,to:to.value,note:note.value.trim(),t:NOW,state:'wait'};
  if(!askWork(a).length){fFrom.setError('この期間は、もともと休みです。');from.focus();return '入力を確認してください。';}
  if(asks().some(x=>x.state==='wait'&&x.who===a.who&&x.from<=a.to&&a.from<=x.to)){fFrom.setError('この期間には、申請中の休暇があります。');from.focus();return '入力を確認してください。';}
  asks().push(a);keepShifts();redraw();toast(leaveKind(a)+'を申請しました（'+askDays(a)+'）');}});
}
// 管理者権限以上 put a leave in themselves, for anyone and for themselves, with no ask to answer (2026-12-19 本人「一律で、もう全員、管理者権限以上の
// ある人…使わなきゃいいだけ」; When I Work and Deputy: a manager adds time off for a person). who: the person of the row, or ''.
function leaveDialog(who,me,today,redraw){
 const one=soloStaff(),person=asList(el('select',{},el('option',{value:''},'選んでください'),STAFF.map(p=>el('option',{value:p.id},p.name))));person.value=one?STAFF[0].id:who?idOf(who):'';
 const kind=choice(LEAVE_KINDS,'annual'),from=el('input',{type:'date',min:today}),to=el('input',{type:'date',min:today}),note=el('textarea',{rows:'2',placeholder:'例：家族の旅行のため'});
 from.addEventListener('change',()=>{if(from.value&&(!to.value||to.value<from.value))to.value=from.value;});
 const fWho=field('スタッフ',person,600),fKind=field('休暇の種類',kind,600),fFrom=field('最初の日',from,600),fTo=field('最後の日',to,600),fNote=field('メモ（任意）',note,600);
 roughDialog('休暇を追加',el('div',{class:'rough-form'},one?null:fWho,fKind,el('div',{class:'root-setting-row'},fFrom,fTo),fNote),{width:480,saveLabel:'休暇を保存',tip:'有給休暇などを、申請なしで入れます。\n自分の分も、電話などで頼まれたスタッフの分も入れられます。\n\n保存すると、勤務の日がすぐに休暇になります。\n予約一覧の割り当ての候補から、その日は外れます。\n\n1日だけの時は、最初の日と最後の日に同じ日を入れます。\nふだんの休みは、シフトの表のその日を押して「休み」にします。',async onSave(){
  [fWho,fFrom,fTo].forEach(f=>f.setError(''));
  if(!person.value){fWho.setError('スタッフを選んでください。');person.focus();return '入力を確認してください。';}
  if(!from.value||from.value<today){fFrom.setError(from.value?'今日より前の日には入れられません。':'最初の日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){fTo.setError('最後の日は、最初の日と同じか後にしてください。');to.focus();return '入力を確認してください。';}
  if(between(from.value,to.value).length>31){fTo.setError('1回に入れられるのは31日までです。');to.focus();return '入力を確認してください。';}
  const a={id:'K-'+(Math.max(0,...asks().map(x=>+String(x.id).slice(2)||0))+1),who:person.value,kind:kind.value,from:from.value,to:to.value,note:note.value.trim(),t:NOW,state:'ok',added:true,by:nameOf(me),byId:idOf(me),at:NOW};
  if(asks().some(x=>x.state==='wait'&&x.who===a.who&&x.from<=a.to&&a.from<=x.to)){fFrom.setError('この期間には、調整中の休暇の申請があります。「承認」で返事をしてください。');from.focus();return '入力を確認してください。';}
  const days=askWork(a);if(!days.length){fFrom.setError('この期間は、もともと休みです。');from.focus();return '入力を確認してください。';}
  const off=()=>{for(const d of days)shiftState.days[dayKey(a.who,d)]={off:true,leave:a.id};},ok=await okAway(newAwayList(off));
  if(!ok)return false;
  off();asks().push(a);keepShifts();redraw();toast(nameOf(a.who)+'：'+askDays(a)+'の'+leaveKind(a)+'を追加しました');goAfter(ok);}});
}
async function approveAsk(a,me,redraw){
 const days=askWork(a),off=()=>{for(const d of days)shiftState.days[dayKey(a.who,d)]={off:true,leave:a.id};},n=newAway(off);
 if(!await okApprove(nameOf(a.who)+'の'+askDays(a)+'の'+leaveKind(a),'承認すると、勤務の日（'+days.length+'日分）が休暇になります。\n予約一覧の割り当ての候補から、その日は外れます。\n\n割り当ての予約がある時は、管理者の通知（ベル）とダッシュボードの「対応が必要」に「担当の替えが必要」が出ます。\n予約一覧で割り当てを替えると、消えます。',n))return;
 off();
 Object.assign(a,{state:'ok',by:nameOf(me),byId:idOf(me),at:NOW});keepShifts();redraw();
 toast(nameOf(a.who)+'：'+askDays(a)+'の休暇の申請を承認しました');
}
// 取り消し (Deputy, Homebase, Connecteam: Decline): the reason may be left empty (Connecteam's manager note; Deputy asks for
// one). The person sees it on the bell. 「チャットで相談」 (the side step at the bottom left) opens the 1:1 chat without declining,
// the reason written so far in the box to send, so it can be talked over first (2026-12-13 本人):
// choosing to talk and declining are two things (2026-12-08 本人「選択は選択、保存は保存」).
const DECLINE_TIP='休暇の申請を断ります。\nシフトは今のままです。\n\n理由は空欄のままでも取り消せます。\n書いた理由は、申請した人の通知（ベル）に届きます。\n\nほかの日で相談したい時は、左下の「チャットで相談」を押します。\n本人との個別のチャットが、この申請のカードを付けて開きます。\n書いた理由は、送る欄に入った状態で開きます。\nチャットを送ると、申請は「調整中」になります（返事をするまで残ります）。';
function declineDialog(a,me,role,redraw){
 const why=el('textarea',{rows:'3',placeholder:'例：この日は月末の締めの作業があるため、別の日でお願いします。'});
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(a.who)}),'　'+askDays(a)),
  a.note?el('p',{class:'rough-shift-note',text:'メモ：'+a.note}):null,field('取り消しの理由（任意）',why,600));
 const chat=button('チャットで相談',async()=>{
  // The reason goes on to the chat, so the window is let go at once (its close event would come after the hash change and ask).
  const say=why.value.trim();closeAll();location.hash=adjustHref({type:'leave',id:a.id},a.who,me,role,say);},{class:'rough-side'});
 const node=roughDialog('申請を取り消す',body,{width:480,left:chat,quietOnTop:true,saveLabel:'取り消す',tip:DECLINE_TIP,onSave(){
  Object.assign(a,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,why:why.value.trim(),seen:false});keepShifts();redraw();
  toast(nameOf(a.who)+'：'+askDays(a)+'の休暇の申請を取り消しました');}});
 node.querySelector('footer button.primary').replaceChildren('取り消す');
}
async function dropAsk(a,redraw){
 if(!await confirmPopup('申請を取り下げる',[askDays(a)+'の休暇の申請を取り下げます。','もう一度休む時は、申請し直します。']))return;
 Object.assign(a,{state:'drop',at:NOW});keepShifts();redraw();toast('休暇の申請を取り下げました（'+askDays(a)+'）');
}
// 実績: 管理者 corrects a day's start and end (or adds a day not pressed), with the reason; the record is never removed.
const span=p=>p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):'打刻なし';
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
const partsText=p=>(p?.parts||[]).map(x=>partName(x)+' '+time(x.from)+'–'+time(x.to)).join('、');
// One line of the history: a correction (prev → next, why), or the approval taken on or off, or paid.
function historyLine(e){
 const what=e.kind==='approve'?'承認':e.kind==='paid'?'支払い済み':e.kind==='unapprove'?(e.paid?'承認を外す（支払い済みも外す）':'承認を外す')
  :span(e.prev)+' → '+span(e.next)+(partsText(e.prev)!==partsText(e.next)?'・時間の種類を変更':'')+(e.reopen?'・支払い済みと承認が外れる':e.approved?'・承認済みのまま':'')+'（'+e.why+'）';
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
 const later=t=>{const m=Math.min(toMin(t)+30,23*60+59);return pad(Math.floor(m/60))+':'+pad(m%60);};
 const add=x=>{const at=x?.from||[...rows].sort((a,b)=>a.to.value.localeCompare(b.to.value)).at(-1)?.to.value||startOf()||'09:00';
  // A row recorded under a type's old name shows that name (it keeps it while its type stays).
  const kind=choice(options.map(([v,l])=>x?.name&&keyOf(x)===v?[v,x.name]:[v,l]),x?keyOf(x):options[0]?.[0]||UNPAID_KIND),from=timeInput(at),to=timeInput(x?.to||later(at));
  const r={kind,from,to,orig:x,node:null};r.node=el('div',{class:'rough-shift-part'},kind,timeBox(from),el('span',{text:'〜'}),timeBox(to),
   button('×',()=>{rows.splice(rows.indexOf(r),1);r.node.remove();},{class:'rough-icon-button','aria-label':'この行を外す',title:'この行を外す'}));
  rows.push(r);list.append(r.node);return r;};
 (parts||[]).forEach(add);
 const more=button('＋ 追加',()=>add(null).kind.focus(),{class:'rough-side rough-shift-addpart'});
 const valueOf=r=>{const v=r.kind.value,job=v.startsWith('job:'),k=job?'job':v,o=r.orig&&keyOf(r.orig)===v?r.orig:null;
  return {kind:k,from:r.from.value,to:r.to.value,...(job?{no:v.slice(4),rate:o?.rate??hourlyCostOn(who,date)}:{name:o?.name||kindLabel(k)})};};
 return {node:el('div',{},list,more),value:()=>rows.map(valueOf).sort((a,b)=>a.from.localeCompare(b.from)),first:()=>rows[0]};
}
const MISSED_TIP='打刻なし：シフトがあるのに、出勤の打刻がない日です（今日は、シフトの始まる時刻を過ぎてから出ます）。\n・働いていた時：本人に確かめて、開始・終了と理由を入れて「保存」を押します。\n・来なかった時：左下の「欠勤にする」を押し、当日欠勤（連絡あり）・病欠・無断欠勤（連絡なし）のどれかを記録します。';
const punchTip=()=>'勤務の記録は、打刻の誤りを正す時だけ直します。\n前の記録・直した人・日時・理由は、履歴に残ります。\n勤務の記録は消せません。\n\n・承認済みの記録：管理者が直せます（承認済みのままです）。\n・支払い済みの記録：直すと、承認と支払い済みが外れます。\nもう一度承認して、支払い済みにしてください。\n\n時間の種類：\n・'+PART_KINDS.filter(([k])=>k!==UNPAID_KIND).map(([,l])=>l).join('・')+'：稼働時間に入ります。\n・'+kindLabel(UNPAID_KIND)+'：払わない時間です。稼働時間と金額に入りません。\n・作業（受付番号）：その予約の作業時間にも入ります（予約の作業時間のタイマー）。\n・どれにも入らない時間は「勤務」です。\n・時間の種類は、設定の「勤怠管理」で足せます。\n\nオーストラリアでは、勤務の記録を'+KEEP_YEARS+'年残す決まりです（労働の役所 Fair Work）。\nスタッフを削除しても、記録は残ります。';
function punchDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date),ask=fixAskOn(who,date);
 const from=timeInput(ask?.from||p?.from||s?.from||'09:00'),to=timeInput(ask?ask.to:p?p.to:s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：勤務終了を押し忘れたため、本人に確かめて直しました。'});
 if(ask)why.value='打刻の修正の申請：'+ask.why;
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),parts=partsEditor(p?.parts,()=>from.value,who,date),fParts=field('時間の種類',parts.node,600),fWhy=field('直す理由',why,600);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),lockNote(p),p||s?dayLine(who,date,s,date===today?nowHM():''):null,
  ask?el('p',{class:'rough-shift-fixask'},el('strong',{text:'打刻の修正の申請（'+stamp(ask.t)+'）'}),el('span',{text:'申請の時間：'+time(ask.from)+'–'+time(ask.to)}),el('span',{text:'理由：'+ask.why})):null,
  el('div',{class:'root-setting-row'},fFrom,fTo),fParts,fWhy,kioskBox(p,who,date),historyBox(p?.edits||[]));
 // The request declined (取り消す, the word of 休暇の申請 too): the record stays as it was; the reason goes back to the person.
 const decline=ask?button('申請を取り消す',async()=>{if(!await confirmPopup('申請を取り消す',[nameOf(who)+'さんの、'+dayText(date)+'の打刻の修正の申請を取り消します。','勤務の記録は、今のままです。'],{go:true}))return;
  Object.assign(ask,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,seen:false});keepShifts();node.dispatchEvent(new Event('close'));redraw();toast(nameOf(who)+'：打刻の修正の申請を取り消しました');},{class:'rough-side'}):null;
 // 打刻なし (a shift, no clock-in): add the times the person worked, or record the day as 当日欠勤・病欠・無断欠勤 (When I Work:
 // Create time entry or Report Absence; Homebase: Add hours as scheduled or a no-show).
 const missed=!p&&!!s&&!markOf(who,date)&&date<=today;
 const absentBtn=missed?button('欠勤にする',()=>{node.dispatchEvent(new Event('close'));dayDialog(who,date,redraw,today,me,undefined,true);},{class:'rough-side'}):null;
 const node=roughDialog(ask?'打刻の修正の申請':p?'勤務の記録を直す':'勤務の記録を足す',body,{width:580,left:decline||absentBtn,saveLabel:ask?'承認して直す':'保存',tip:missed?MISSED_TIP+'\n\n'+punchTip():punchTip(),onSave(){
  [fFrom,fTo,fParts,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(to.value&&to.value<=from.value){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  if(!to.value&&date<today){fTo.setError('終了を入れてください。');to.focus();return '入力を確認してください。';}
  const list=parts.value(),end=to.value||'23:59';
  const bad=list.findIndex((x,i)=>!(x.from&&x.to&&x.from<x.to)||x.from<from.value||x.to>end||i&&x.from<list[i-1].to);
  if(bad>=0){fParts.setError(list[bad].from&&list[bad].to&&list[bad].from<list[bad].to?'時間の種類は、開始と終了の間に、重ならないように入れてください。':'時間の種類の終了は、開始より後にしてください。');parts.first()?.kind.focus();return '入力を確認してください。';}
  // A timer still running stays after the pieces; an end given stops it there, so the end comes after its start.
  const run=runOf(who,date);
  if(run&&to.value&&to.value<=run.from){fTo.setError('終了は、動いているタイマー（'+partName(run)+'、'+time(run.from)+' から）より後にしてください。');to.focus();return '入力を確認してください。';}
  if(run&&!to.value&&list.some(x=>x.to>run.from)){fParts.setError('時間の種類は、動いているタイマー（'+partName(run)+'、'+time(run.from)+' から）より前に入れてください。');parts.first()?.kind.focus();return '入力を確認してください。';}
  if(p&&p.from===from.value&&p.to===to.value&&partsText(p)===partsText({parts:list})){fFrom.setError('記録が変わっていません。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('直す理由を入れてください。');why.focus();return '入力を確認してください。';}
  const marks=p?.kiosk;fixPunch(who,date,{from:from.value,to:to.value,parts:list},why.value.trim(),me,nextStamp(p,NOW));
  if(marks){punchOf(who,date).kiosk=marks;keepShifts();}
  if(ask)Object.assign(ask,{state:'ok',by:nameOf(me),byId:idOf(me),at:NOW,seen:false});
  redraw();toast(nameOf(who)+'：'+dayText(date)+'の勤務の記録を'+(ask?'申請のとおりに直しました':p?'直しました':'足しました'));}});
}
// 打刻の修正を申請 (the person's own day, not paid yet): the times it should have been and why; 管理者権限以上 approves it
// (punchDialog). One request waits per day; asking again changes it, 申請を取り下げる takes it back.
const FIX_TIP='打刻を忘れた時や、押し間違えた時に、正しい時間を申請します。\n管理者が承認すると、勤務の記録がその時間に直ります。\n直した記録には「修正」の印が付き、直した人・日時・理由が履歴に残ります。\n\n理由は、管理者が確かめられるように書いてください（例：一緒にいた人、現場に着いた時刻）。\n支払い済みの記録は、申請できません。管理者にチャットで相談してください。';
function fixAskDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date),ask=fixAskOn(who,date);
 const from=timeInput(ask?.from||p?.from||s?.from||'09:00'),to=timeInput(ask?ask.to:p?.to||s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：勤務開始を押し忘れました。8時には倉庫に来ていました。'});
 if(ask)why.value=ask.why;
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),fWhy=field('理由',why,600);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),p||s?dayLine(who,date,s,date===today?nowHM():''):null,el('div',{class:'root-setting-row'},fFrom,fTo),fWhy);
 const drop=ask?button('申請を取り下げる',async()=>{if(!await confirmPopup('申請を取り下げる',[dayText(date)+'の打刻の修正の申請を取り下げます。'],{go:true}))return;
  ask.state='drop';keepShifts();node.dispatchEvent(new Event('close'));redraw();toast('打刻の修正の申請を取り下げました');},{class:'rough-side'}):null;
 const node=roughDialog('打刻の修正を申請',body,{width:520,left:drop,saveLabel:ask?'申請を直す':'申請',tip:FIX_TIP,onSave(){
  [fFrom,fTo,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<=from.value){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  if(p&&p.from===from.value&&p.to===to.value){fFrom.setError('今の記録と同じ時間です。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('理由を入れてください。');why.focus();return '入力を確認してください。';}
  const x={from:from.value,to:to.value,why:why.value.trim(),t:NOW};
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
const PRESS_TIP='スタッフの代わりに、今の時刻で打刻します（スマホを忘れた時・DAKOKUKUNが使えない時など）。\n押せるのは、その人の今に合うものだけです。\n・まだ出勤していない時：出勤\n・勤務中：中抜け・退勤\n・中抜け中：戻る\n\nDAKOKUKUNで押した時と同じ記録になります（写真はありません）。\n時刻を直す時は、表のその日を押します。';
const PAY_TIP='給与の締めの期間（締め日は、会社が設定で決めています）の出勤です。\n\n・出勤：今日までに勤務の記録がある日です（勤務中の今日も入ります）。\n・予定：これから入っているシフトの日です（まだ始めていない今日も入ります）。\n・合わせて：出勤と予定を足した日数です。\n\n稼働時間に、休憩（払わない時間）は入りません。';
// The pay period line of a shift form, worked out again as the form changes (read: the days the form holds now).
function payLine(who,today,dates,read){
 const box=el('div',{class:'rough-shift-paysum is-form'});
 const draw=()=>{const over=read(),ats=[...new Set(dates.map(d=>payPeriodOf(d)[0]))];
  box.replaceChildren(el('div',{},ats.map(at=>el('p',{},payText(payCount(who,today,at,over),false)))),infoTip(PAY_TIP,'締めの期間の説明'));};
 draw();return {node:box,draw};
}
// 記録の一覧's 確認 choice (作業時間の記録's 確認条件: Stale, Zero-duration, Needs review).
const CHECKS=[['','すべての記録'],['need','確認が必要な記録（すべて）'],['missing','打刻なし'],['stale','16時間を超えて勤務中'],['zero','0分の記録'],['ask','申請中'],['before','早出した日'],['over','残業した日'],['late','遅刻した日'],['early','早退した日']];

export function roughShiftView(name='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin';
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 // list: the list on the 申請 page (wait・ok・no・missing). find: the name searched, kept while the tabs change. mark: the ask
 // opened from its card (社内チャット), its row marked.
 // planSpan: the shifts' 週 or 月度; doneSpan: the punches' 日, 週 or 月度.
 let planSpan=admin?'week':'pay',doneSpan=admin&&!soloStaff()?'day':'pay',payAt=ymd(new Date(NOW)),kindF='',checkF='',monday=mondayOf(NOW),mode='plan',dayAt=ymd(new Date(NOW)),pick='',list='wait',find='',mark='',markDay='';
 // 履歴 has a day of its own, so シフト and 出退勤 stay where they were: logAt (and findWas, the name searched there), seen by 日・月度・3か月 (three pay periods); logKind: the item chosen.
 let logSpan='quarter',logAt=ymd(new Date(NOW)),logKind='',findWas='';
 const logPager=listPager('sukimakun-rough-shift-log-size',()=>paint());
 const label=el('span'),grid=el('div',{class:'rough-shift-grid'}),bar=el('div',{class:'rough-shift-bar'}),tools=el('div',{class:'rough-shift-tools'});
 // Row 1 in three parts, so that typing in the search is never cut by drawing again; under the table, マスの見方.
 const ownRow=el('div',{class:'rough-shift-ownrow'}),ctl=el('div',{class:'rough-shift-ctl'}),rowEnd=el('div',{class:'rough-shift-end'}),foot=el('div',{class:'rough-shift-foot'});
 // The numbers of the week shown (2026-12-13 本人「KPIカードみたいな…タップしたら、その次のページで、その詳細」): the
 // dashboard's cards, each opening its list on the 申請 page.
 const kpis=el('div',{class:'dashboard-kpis rough-dash-kpis rough-shift-kpis'});
 // What a card's short word stands for (its title).
 const CARD_FULL={late:'遅刻',absent:'当日欠勤',noshow:'無断欠勤',wait:'休暇の申請が調整中',ok:'休暇の申請が承認済み',no:'休暇の申請が取り消し',missing:'シフトが未提出'};
 const OWN_COUNT_TIP='あなたの遅刻・当日欠勤・無断欠勤の回数と、休暇の申請の件数です。\n表示している期間の分を数えます。\n\n承認された休暇と「病欠」は、欠勤の回数に入りません。';
 const COUNT_TIP='遅刻・当日欠勤・無断欠勤があった人の数です。\n表示している期間の全部の日を数えます。明日より後に付けた遅刻・欠勤も、予定として入ります。\n\n承認した休暇と「病欠」は数えません。\n1人ずつの回数や、月ごとの動きは、集計レポートの「スタッフ」で見ます。';
 // Beside the page's name, so the three cards under it stay side by side with no gap (2026-12-16 本人).
 const headTip=infoTip(admin?COUNT_TIP:OWN_COUNT_TIP,'勤怠の数え方');headTip.classList.add('rough-head-tip');
 // 名前で検索: the same box as 予約一覧's, rows narrowed as one types (Deputy's schedule has a name search). 管理者 only (the
 // others see their own row), and not for a one-person business. Kept in the page, so typing keeps the cursor.
 const search=el('input',{type:'search',placeholder:'名前で検索','aria-label':'スタッフの名前で検索',autocomplete:'off'});
 search.addEventListener('input',()=>{find=search.value;logPager.first();paint();});
 // The shown period opens a month to pick a day from, as on 予約スケジュール (rough-day-picker.js, the same part). By week, the 7 days from the day
 // pressed (2026-12-15 本人「9を押したら…勝手に調整される…だったらクリックさせんなよ」), ‹ › 7 days on from there;
 // by 日 the day itself; by 月度 the period that holds it. onScreen: the days now shown, shaded.
 // 週・月度 (日・3か月 on the others) stand beside it as boxes of one height, in the order of Jobber's timesheets (2026-12-20 本人「目指すはこれ」).
 // 今日 is only on 出退勤, the punches of a day; シフト is looked at by the week (2026-12-19 本人「1週間分のものを見てんだよ…今日っていう、その
 // 細かいものはいらなくないですか」). Seen by another length, the place kept is today if it was on the screen, or the day last looked at.
 let onScreen=[];
 const spansNow=()=>mode==='log'?LOG_SPANS:mode==='done'?doneSpans(soloStaff()):mode==='plan'?PLAN_SPANS:[];
 const setSpan=v=>{const now=ymd(new Date(NOW)),at=onScreen.includes(now)?now:mode==='log'?onScreen.at(-1):onScreen[0];
  if(mode==='log'){logSpan=v;logAt=at;logPager.first();}
  else{if(mode==='done')doneSpan=v;else planSpan=v;if(v==='day')dayAt=at;else if(v==='pay')payAt=at;else monday=mondayOf(new Date(at+'T12:00'));}
  mark=markDay='';paint();};
 const rangeBtn=periodButton(label,()=>pickPeriod({under:rangeBtn,at:()=>new Date((long()||quarter()?onScreen.at(-1):onScreen[0])+'T12:00'),today:ymd(new Date(NOW)),
  toToday:()=>mode==='log'&&daily(),
  isShown:d=>onScreen.includes(ymd(d)),
  pick:d=>{if(mode==='log'){logAt=ymd(d);logPager.first();}else if(daily())dayAt=ymd(d);else if(long())payAt=ymd(d);else{monday=new Date(d);monday.setHours(12,0,0,0);}mark=markDay='';paint();}}));
 // 記録: the time types and the records to look at, as 作業時間の記録 had (種類・確認条件).
 const kindSel=el('select',{'aria-label':'並べ方'}),checkSel=el('select',{'aria-label':'確認'});
 kindSel.addEventListener('change',()=>{kindF=kindSel.value;paint();});checkSel.addEventListener('change',()=>{checkF=checkSel.value;paint();});
 // 履歴: one item, in the same place as 出退勤's boxes. The coloured labels count the people of シフト, so they are not here
 // (2026-12-19 本人「この部分って関係ないもんね。全体に関係するものだから」).
 const logSel=el('select',{'aria-label':'項目'},[['','すべての項目'],...LOG_KINDS].map(([v,l])=>el('option',{value:v},l)));logSel.addEventListener('change',()=>{logKind=logSel.value;logPager.first();paint();});
 const filters=el('div',{class:'filters rough-shift-filters',role:'search','aria-label':'勤務の記録を絞り込む'},logSel,kindSel,checkSel,tools);
 const findBox=searchBox(search),[before,today0,after]=stepButtons(n=>move(n)),spanSlot=el('span',{class:'rough-shift-spans'});ctl.append(before,rangeBtn,after,today0,spanSlot);bar.append(ctl,findBox,rowEnd);
 const hits=who=>{const q=find.trim().toLowerCase();return !q||nameOf(who).toLowerCase().includes(q);};
 // What the table shows now: the shifts' period or the punches'. 申請 goes by the week.
 const spanNow=()=>mode==='log'?logSpan:mode==='done'?doneSpan:mode==='plan'?planSpan:'week';
 // 週 or 月度 : the pay period of 給与の締め日, every day of it in one table (2026-12-15 本人「締め日内で、今自分が何日出勤しているか
 // っていうのがわかる」).
 const long=()=>spanNow()==='pay';
 // 日 (出退勤 only; 2026-12-18 本人「日々っていうのは、いらないんだよね。シフトは」): one day, a line a person.
 const daily=()=>spanNow()==='day';
 const quarter=()=>spanNow()==='quarter';
 const back=(at,n)=>{let p=payPeriodOf(at);for(;n>0;n--){const d=new Date(p[0]+'T12:00');d.setDate(d.getDate()-1);p=payPeriodOf(ymd(d));}return p;};
 const logEnds=()=>daily()?[logAt,logAt]:quarter()?[back(logAt,2)[0],payPeriodOf(logAt)[1]]:payPeriodOf(logAt);
 const nextTo=(ends,n)=>{const d=new Date(ends[n>0?1:0]+'T12:00');d.setDate(d.getDate()+n);return d;};
 const move=n=>{if(mode==='log'){logAt=n===0?ymd(new Date(NOW)):ymd(nextTo(logEnds(),n));
   // 3か月 goes on by its own length, so no month is seen twice or missed.
   if(n>0&&quarter())for(let i=0;i<2;i++)logAt=ymd(nextTo(payPeriodOf(logAt),1));logPager.first();}
  else if(daily())dayAt=n===0?ymd(new Date(NOW)):ymd(nextTo([dayAt,dayAt],n));
  else if(long())payAt=n===0?ymd(new Date(NOW)):ymd(nextTo(payPeriodOf(payAt),n));
  else if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);mark=markDay='';paint();};
 // 予定 (the shifts), 実績 (勤務開始・勤務終了 pressed on the dashboard), 申請 (休暇の申請 and シフトの提出), 
 // one at a time.
 const tabs=switchGroup;
 // One sheet that holds the bar, the numbers and the table. 勤怠管理 is the shifts (週・月度・承認); the punches stand apart in 出退勤,
 // and the sums of both are 集計レポート's (2026-12-18 本人「出退勤はあくまでも打刻」「何かしらのデータを取りたいのであれば…集計レポート」).
 // 承認 for those who answer the asks, 申請 for those who make them (同 本人「承認っていう名目の方が分かりやすくない？」).
 const sheet=el('div',{class:'rough-board'});
 const waiting=()=>asks().filter(a=>a.state==='wait');
 const asksWord=()=>{if(!admin)return '申請';const n=waiting().length;return n?['承認',el('b',{class:'rough-shift-waiting','aria-label':'返事待ち '+n+'件',text:n})]:'承認';};
 // The section's own switch, the same on every tab; the periods each tab can be seen by stand beside the date (spansNow).
 // 出退勤 stands in a box of its own, before the others: it is DAKOKUKUN's records, and シフト・承認・履歴 belong together (2026-12-20 本人).
 const boardViews=solo=>[[['done',[line('clock'),'出退勤']]],[['plan','シフト'],...(solo?[]:[['asks',asksWord()]]),...(admin?[['log','履歴']]:[])]];
 const goBoard=v=>{if(v==='log'&&mode!=='log')findWas=find;else if(v!=='log'&&mode==='log')find=search.value=findWas;mode=v;mark=markDay='';paint();};
 const PLAN_SPANS=[['week','週'],['pay','月度']];
 // 日 only where there is more than one person to list.
 const doneSpans=solo=>[...(admin&&!solo?[['day','日']]:[]),['week','週'],['pay','月度']];
 const LOG_SPANS=[['day','日'],['pay','月度'],['quarter','3か月']];
 // 「開く」 of a shift's window: that person's lines of that day; 月度 and 3か月 then show the same person over a longer time.
 const goLog=(who,d)=>{if(mode!=='log')findWas=find;mode='log';logSpan='day';logAt=d;logKind='';find=search.value=soloStaff()?'':nameOf(who);logPager.first();paint();};
 // From a shift's window to that day's punches, its row marked.
 const goPunches=(who,d)=>{mode='done';doneSpan=admin&&!soloStaff()?'day':'week';dayAt=d;monday=mondayOf(new Date(d+'T12:00'));kindF=checkF='';markDay=idOf(who)+'|'+d;paint();
  // The row brought into the table's own window; the page itself stays at its top.
  const row=grid.querySelector('tr.is-marked'),box=row?.closest('.table-scroll');if(box)box.scrollTop=row.offsetTop-box.clientHeight/2;};
 // Staff other than 管理者 see only their own row and cannot change it.
 function paint(){
  const today=ymd(new Date(NOW)),solo=soloStaff();
  if(solo&&mode==='asks')mode='plan';
  const o=submitOn()&&(admin||submits(name))?openPeriod(today):null;
  if(list==='missing'&&!o)list='wait';
  node.className='dashboard-content rough-tool rough-shift is-board is-cards is-'+mode;
  const listing=mode==='done';if(listing&&!doneSpans(solo).some(([v])=>v===doneSpan))doneSpan='pay';
  // The person's own steps (担当スタッフ): ask for days off, and hand in the next period. Used from every tab, so they stand at the top of the page, where 管理者 has DAKOKUKUN.
  const own=!admin&&!solo?[button([icon('plus'),' 休暇を申請'],()=>askDialog(name,today,paint),{class:'primary'}),
   ...(o?[button([icon('paper-plane'),' '+(subOf(name,o.from)?'提出を直す':'シフトを提出')],()=>submitDialog(name,o,name,today,paint),{class:'primary'})]:[])]:[];
  ownRow.replaceChildren(...own);rowEnd.replaceChildren(...boardViews(solo).map((v,i)=>tabs(v,mode,goBoard,i?'シフトの表示':'打刻の表示')));
  const spans=spansNow();today0.hidden=!listing;spanSlot.hidden=!spans.length;spanSlot.replaceChildren();
  if(spans.length)spanSlot.append(partSwitch(spans,spanNow(),setSpan,'表示する期間'));
  const days=mode==='log'?datesIn(...logEnds()):daily()?[dayAt]:long()?datesIn(...payPeriodOf(payAt)):[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);});
  onScreen=days;
  const log=mode==='log'?logFound(days):null;
  kpis.replaceChildren(...(!listing&&!log&&!solo?cards(days,today,o):[]));
  kpis.hidden=listing||!kpis.childElementCount;headTip.hidden=kpis.hidden||mode==='asks';
  findBox.hidden=!admin||solo;
  filters.hidden=!listing&&!log;logSel.hidden=!log;logSel.value=logKind;kindSel.hidden=checkSel.hidden=!listing;
  if(listing){
   kindSel.replaceChildren(...[['',daily()?'全員':'1日ごと'],['each','1件ずつ（すべて）'],...[['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS].map(([v,l])=>[v,'1件ずつ：'+l])].map(([v,l])=>el('option',{value:v},l)));kindSel.value=kindF;if(kindSel.value!==kindF)kindF=kindSel.value='';
   checkSel.replaceChildren(...CHECKS.map(([v,l])=>el('option',{value:v},l)));checkSel.value=checkF;}
  foot.replaceChildren();
  tools.replaceChildren();
  label.textContent=periodTitle(days[0],days.at(-1));
  if(log)return paintLog(log);
  if(mode==='asks')return paintRequests(days,today,o);
  if(listing)return daily()&&!kindF?paintDay(dayAt,today):paintRecords(days,today);
  paintWeek(days,today);
 }
 // 履歴: the lines of the days shown for the names searched, then those of the item chosen.
 function logFound(days){const from=days[0],to=days.at(-1);return logRows().filter(r=>r.date<=to&&r.to>=from&&hits(r.who));}
 function paintLog(found){
  const rows=found.filter(r=>!logKind||r.k===logKind);
  grid.replaceChildren(logTable(logPager.cut(rows),who=>{find=search.value=nameOf(who);logPager.first();paint();},find.trim()||logKind?'該当する記録はありません。':'この期間に、理由を書いた記録はありません。',{heads:whoHeads(),cells:(who,node)=>whoCells(who,false,node),banded}));
  foot.replaceChildren(logPager.node);
 }
 // The numbers above the table, in the same place on every view (2026-12-15 本人「その週ごとの遅刻とか、遅刻が何人
 // とかさ、無断欠勤が何人とかさ」), in two sets with the days they count beside the set's name:
 // 勤怠: 遅刻・当日欠勤・無断欠勤 of the days shown, the people and the times (Connecteam's Attendance puts the count of the people
 // late at the top; Deputy's Attendance and absence report its numbers above the people), counted by trendOf as the columns are.
 // Pressed (管理者権限以上), the table shows only those people (2026-12-15 本人「その一覧自体が、それだけをピックアップした内容で
 // 表示される…遅刻が1だったら、その1人だけを表示」), every card the same: 遅刻・当日欠勤・無断欠勤 the people with one in the days
 // counted, 調整中・承認・取り消し the people with such an ask in the days shown, 未提出 the people not handed in. A card counts
 // people, so its number is the rows left. Pressed again (or another card), the others come back. On 申請 the 休暇 and
 // 提出 cards pick the list there, as before. 担当スタッフ: their own numbers, the 休暇 and 提出 cards opening the lists.
 // The groups' heads count the people shown; the counts and hours at the bottom stay the whole team's, as 目標人数 is about
 // everyone working that day.
 // 休暇の申請: the asks of the days shown by state; シフトの提出: the people who have not handed in the period open now.
 // A card at 0 keeps its place.
 // The people a card picks (ids), the one list the card's number and the table read, so the two always agree.
 // On 承認 the asks without an answer are all there, whatever the period, so none is missed.
 const inSpan=(a,from,to)=>mode==='asks'&&a.state==='wait'||a.from<=to&&from<=a.to;
 const ATT_KINDS=['late','absent','noshow'],ASK_KINDS=['wait','ok','no'];
 function pickedOf(k,days,today,o){const all=new Set(roster().map(idOf)),some=peopleOf(k,days,today,o);return mode==='asks'?some:new Set([...some].filter(w=>all.has(w)));}
 function peopleOf(k,days,today,o){
  const from=days[0],to=days.at(-1);
  if(ATT_KINDS.includes(k))return new Set(trendAll(from,to).filter(t=>t[k]>0).map(t=>idOf(t.who)));
  if(ASK_KINDS.includes(k))return new Set(asks().filter(a=>a.state===k&&inSpan(a,from,to)).map(a=>idOf(a.who)));
  if(k==='missing'&&o)return new Set(missing(o.from,today).map(idOf));
  return new Set();
 }
 // Those on the table: 出退勤 everyone, as the punches are of everyone; the shifts those whose 分類 is on them (設定).
 const roster=()=>{const all=admin?people(name):[name];return mode==='done'?all:onShifts(all);};
 const headCount=()=>roster().length;
 function cards(days,today,o){
  const from=days[0],to=days.at(-1),week=periodShort({from,to});
  const mine=trendOf(name,from,to),people=k=>pickedOf(k,days,today,o).size+'人';
  const num=(v,hot)=>el('strong',{class:hot?'is-hot':''},v);
  // 管理者権限以上: a card picks its people on 週・月度, and the list on 承認, where only the four cards with a list stand
  // (2026-12-19 本人「不要なものは、見せないっていうのが一番いい…使えそうで使えないじゃん…変な誤解を招きそう」).
  const asking=mode==='asks',press=k=>{if(asking){list=k;mark='';}else pick=pick===k?'':k;paint();};
  const onOf=k=>asking?list===k:pick===k;
  const card=(k,l,v,hot,inList)=>{const on=admin&&onOf(k),cls='dashboard-kpi rough-dash-kpi rough-shift-kpi is-'+k+(on?' is-on':''),inner=[el('small',{text:l}),num(v,hot)];
   if(admin)return button(inner,()=>press(k),{class:cls,'aria-pressed':String(on),title:asking?CARD_FULL[k]+'の一覧':on?'全員を表示':CARD_FULL[k]+'の人だけを表示'});
   return inList?button(inner,()=>{mode='asks';list=k;mark='';paint();},{class:cls,'aria-pressed':String(mode==='asks'&&list===k)}):el('div',{class:cls},inner);};
  const attCards=[['late','遅刻'],['absent','当欠'],['noshow','無欠']].map(([k,l])=>admin?card(k,l,people(k),pickedOf(k,days,today,o).size>0,false):card(k,l,mine[k]+'回',mine[k]>0,false));
  const shown=asks().filter(a=>inSpan(a,from,to)&&(admin||a.who===idOf(name))),n=st=>admin&&mode!=='asks'?people(st):shown.filter(a=>a.state===st).length+'件';
  const askCard=(k,l,v)=>card(k,l,v,false,true);
  // Seven cards of one width (ui/rough-frame.css), so their words are short; the whole of each is in its title (CARD_FULL).
  const set=(t,span,cs)=>el('div',{class:'rough-shift-kpiset',role:'group','aria-label':t+'（'+span+'）',style:'--n:'+cs.length},cs);
  // シフトの提出 counts the period open now (not the days shown), so it is a set of its own.
  const everyone=admin?[el('div',{class:'rough-shift-kpiset'},button([el('small',{text:'全員'}),el('strong',{text:headCount()+'人'})],()=>{pick='';paint();},{class:'dashboard-kpi rough-dash-kpi rough-shift-kpi is-all'+(!pick?' is-on':''),'aria-pressed':String(!pick)}))]:[];
  return [...(asking?[]:[...everyone,set('勤怠',week,attCards)]),set('休暇の申請',week,[askCard('wait','休暇 調整中',n('wait')),askCard('ok','承認済み',n('ok')),askCard('no','取り消し',n('no'))]),
   ...(o?[set('シフトの提出',periodShort(o),[admin?askCard('missing','シフト未提出',missing(o.from,today).length+'人'):askCard('missing','シフト',subOf(name,o.from)?'提出済み':'未提出')])]:[]),
   ...(admin&&asking?[button([icon('plus'),' 休暇を追加'],()=>leaveDialog('',name,today,paint),{class:'primary rough-shift-addleave'})]:[])];
 }
 // What one person's day shows (予定 or 実績), the same in every look: its state, words and what pressing it opens.
 function dayModel(who,date,today,as=mode){
  if(as==='done'){const p=punchOf(who,date),s=shiftOf(who,date),mk=s?markOf(who,date):null,gone=!p&&mk&&mk.kind!=='late'&&date<=today;
   const fx=fixAskOn(who,date),own=idOf(who)===idOf(name);
   // 打刻なし: a shift and no clock-in, once its start has passed (When I Work shows Missed Clock In from the shift's start,
   // https://help.wheniwork.com/articles/attendance-notices-computer ); before it, the person is only not there yet.
   const missed=!p&&!gone&&!!s&&(date<today||date===today&&nowHM()>=s.from);
   const state=fx?'ask':p?(p.to?'work':'open'):gone?mk.kind:missed?'missing':'none',text=fx?'申請中':p?span(p):gone?markText(mk):missed?'打刻なし':'—';
   return {who,date,state,text,punch:p?time(p.from)+'–'+(p.to?time(p.to):''):'',from:p?.from,to:p?(p.to||(date===today?hm(NOW).padStart(5,'0'):p.from)):null,plan:s,fixed:!!p?.edits?.some(e=>!e.kind),ok:!!p?.ok,paid:!!p?.paid,
    aria:nameOf(who)+' '+dayText(date)+'の勤務の記録：'+text+(fx?'（打刻の修正の申請中）':'')+(p?.paid?'（支払い済み）':p?.ok?'（承認済み）':''),
    open:date>today?null:admin?()=>punchDialog(who,date,today,name,paint):own&&!p?.paid&&(p?.to||s)?()=>fixAskDialog(who,date,today,name,paint):null};}
  const own=shiftState.days[dayKey(who,date)],draft=!own&&undecided(date,today),wish=draft?wishOf(who,date):undefined;
  // 勤怠 says only how the person was (2026-12-13 本人): a day off is 休み whatever was booked on it (予約一覧 asks for the
  // change, 担当の替えが必要), and 遅刻・欠勤・無断欠勤 show over the shift, which stays as it was.
  const s=shownShift(who,date,today),books=bookingsOf(who,date),ask=askOn(who,date),mk=s?markOf(who,date):null,shut=!own&&closedDay(date),adj=date>=today?adjustOn(who,date):null;
  const state=s&&mk?mk.kind:adj||s&&ask?'ask':s?'work':own?.leave?'leave':'off';
  const text={work:s&&time(s.from)+'–'+time(s.to),late:s&&time(s.from)+'–'+time(s.to),absent:markText(mk),sick:markText(mk),noshow:markText(mk),ask:s?time(s.from)+'–'+time(s.to):'休み',leave:'休暇',off:shut||(wish===null?'休み希望':'休み')}[state];
  const lateFrom=mk?.kind==='late'&&s?(m=>pad(Math.floor(m/60))+':'+pad(m%60))(Math.min(toMin(s.to),toMin(s.from)+mk.min)):null;
  // Under the shift, in small words: how late, or what is waited for (the shift stays in sight, 2026-12-16 本人「もともとシフトが何時から
  // 何時に入っていて、それに対して遅刻が何分なのか」).
  const under=state==='late'?markText(mk):state==='ask'?'調整中':'';
  return {who,date,state,text,under,plain:s?time(s.from)+'–'+time(s.to):'',from:lateFrom||s?.from,to:s?.to,books,changed:!!own,draft,closed:!!shut,
   aria:nameOf(who)+' '+dayText(date)+'：'+(s?time(s.from)+'–'+time(s.to)+(mk?'（'+(mk.kind==='late'?'遅刻'+mk.min+'分':MARK_NAME[mk.kind])+'）':'')+(adj||ask?'（調整中）':''):own?.leave?'休暇':wish===null?'休み希望':'休み')+(draft?(wish===undefined?'（まだ決まっていません）':'（提出した希望）'):''),add:admin,open:admin?()=>dayDialog(who,date,paint,today,name,role):idOf(who)===idOf(name)&&(state!=='off'||books.length||ask)?()=>ownDayDialog(who,date,role,(s?time(s.from)+'–'+time(s.to):text)+(s&&mk?'　'+markText(mk):'')):null};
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
 const groupWord=k=>k==='gone'?'削除したスタッフ':groupById(k).name,groupTint=k=>'--grp:'+(k==='gone'?'#9e9e9e':groupById(k).color);
 const band=(t,count,span,k='')=>el('tr',{class:'rough-shift-group '+(k?'is-group':'is-plain'),...(k?{style:groupTint(k)}:{})},el('th',{scope:'rowgroup',colspan:String(span)},el('span',{class:'rough-shift-grouplabel'},el('span',{class:'rough-shift-groupname',text:t}),el('span',{class:'rough-shift-groupcount',text:count}))));
 const twoTeams=()=>admin&&new Set(people(name).map(teamOf)).size>1;
 const teamOf=who=>groupIdOf(staffInfo(nameOf(who)));
 const banded=(rows,keyOf,wordOf,unit,span,draw,team=false)=>{const m=new Map();for(const x of rows){const k=keyOf(x);m.has(k)?m.get(k).push(x):m.set(k,[x]);}return [...m].flatMap(([k,l])=>[band(wordOf(k),l.length+unit,span,team?k:''),...l.map(draw)]);};
 const NONE='該当するスタッフはいません。';
 const noneRow=(n,text=NONE)=>el('tr',{},el('td',{colspan:String(n),class:'rough-bk-linesempty',text}));
 // 操作 (the row's end), as on 予約一覧 and 顧客名簿 (2026-12-15 本人「設定のところを他のセクションと同じように操作に揃えて」):
 // the 「…」 opens the row's menu (openMenu, the same one); シフトの初期設定 is in it.
 const rowActs=who=>[...(admin&&patternAskOf(who)?[{text:'初期設定の変更の申請（調整中）',fn:()=>patternAskDialog(patternAskOf(who),name,ymd(new Date(NOW)),paint)}]:[]),{text:'シフトの初期設定',fn:()=>patternDialog(who,name,admin,ymd(new Date(NOW)),paint)},...(admin?[{text:'休暇を追加',fn:()=>leaveDialog(who,name,ymd(new Date(NOW)),paint)}]:[])];
 const actBtn=who=>button(icon('ellipsis-h'),e=>openMenu(nameOf(who)+'の操作',rowActs(who),e.currentTarget),{class:'rough-icon-button rough-bk-more'+(patternAskOf(who)?' has-ask':''),'aria-label':nameOf(who)+'の操作'+(patternAskOf(who)?'（初期設定の変更が調整中）':''),'aria-haspopup':'menu','aria-expanded':'false',title:'操作'});
 // The people of the week: those on the list (管理者: everyone; the others: themself), and in 実績 those removed who
 // worked that week. Grouped as 現場 (assigned to bookings), 事務 and 削除したスタッフ, as Deputy groups by area.
 function groupsOf(days){
  const gone=admin&&mode==='done'?formerStaff().filter(n=>days.some(d=>punchOf(n,d))&&hits(n)):[];
  const list=admin?roster().filter(hits):roster();
  // [the group's id ('gone' for those removed, '' when the list is not parted), its people].
  const parts=[...groups().map(x=>[x.id,list.filter(n=>teamOf(n)===x.id)]),['gone',gone]].filter(([,l])=>l.length);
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
  const sync=()=>{const ok=open();fd.setError(!date.value?date.wrong?'この日付はありません。':'':date.value<today?'過ぎた日時を選択することはできません。':ok?'':'この日は休業日です。');if(ok&&!chosen)count.value=goalChanged(date.value,gk)?String(goalOn(date.value,gk)):'';
   base.textContent=ok?'初期設定（'+day()+'）：'+word(baseGoal(date.value,gk)):'';
   everyText.textContent=(date.value?'毎週'+day():'この曜日')+'の初期設定にする';every.disabled=!ok||!count.value||Number(count.value)===baseGoal(date.value,gk);if(every.disabled)every.checked=false;everyRow.classList.toggle('is-off',every.disabled);};
  date.addEventListener('change',()=>{every.checked=false;sync();});count.input.addEventListener('input',()=>{chosen=true;sync();});sync();
  roughDialog(name+'の目標を変更',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fd,fn),base,everyRow),
   {width:480,saveLabel:'保存',tip:'この日だけ変える時は、人数を入れて保存します。\n元に戻す時は、人数を消して「変更なし」にして保存します。\n\nこの曜日の初期設定も変える時は、チェックを入れて保存します。\n今日から後の同じ曜日が、毎週その人数になります。\n\n目標の土台（全部の曜日の人数・お知らせ通知）を変える時は、設定の「勤怠管理」で変えます。',
    onSave(){if(!open()){if(!date.value&&!date.wrong)fd.setError('日付を選んでください。');date.focus();return false;}
     const d=date.value,n=count.value?Number(count.value):baseGoal(d,gk),others=goalGroups().map(([g])=>[g,g===gk?n:goalOn(d,g)]);
     if(every.checked){const week=weekGoals(today);week[gk][weekday()]=n;setWeekGoals(week,goalState().before,today);}
     setGoal(d,Object.fromEntries(others));paint();toast((every.checked?'毎週'+day():mdw(d))+'の'+name+'の目標人数を保存しました');}});
 }

 // A day short of people (its red number pressed): how the whole group is that day, so the numbers add up, then who could come
 // in, the people with no shift that day, no leave, no leave asked for and no wish for a day off (When I Work's OpenShifts: the
 // shift offered to the eligible). A name opens that day's own shift (シフトを編集).
 function shortDialog(date,label,gk,gap){
  const today=ymd(new Date(NOW)),group=people(name).filter(w=>teamOf(w)===gk);
  const how=w=>{const s=plannedShift(w,date,today);if(cameShift(w,date,today))return '出勤';if(s)return {absent:'当欠',sick:'病欠',noshow:'無欠',late:'遅刻'}[markOf(w,date).kind];
   return shiftState.days[dayKey(w,date)]?.leave?'休暇':askOn(w,date)?'休暇 調整中':undecided(date,today)&&wishOf(w,date)===null?'休み希望':'休み';};
  const of={};for(const w of group)(of[how(w)]||=[]).push(w);const free=of['休み']||[];
  const sum=['出勤','休み','休み希望','休暇','休暇 調整中','遅刻','当欠','病欠','無欠'].filter(k=>of[k]).map(k=>k+' '+of[k].length+'人').join('・');
  const node=roughDialog(mdw(date)+' '+label+' '+gap+'人不足',el('div',{},el('p',{class:'rough-shift-freesum'},el('strong',{text:label+' '+group.length+'人'}),sum),
   free.length?el('div',{class:'rough-shift-freelist',role:'list'},...free.map(w=>button([staffAvatar(nameOf(w),28),el('span',{text:nameOf(w)})],()=>{node.close();dayDialog(w,date,paint,today,name);},{class:'rough-shift-freeone',role:'listitem','aria-label':nameOf(w)+'のこの日のシフトを入れる'})))
   :el('p',{class:'rough-shift-freenone',text:'この日に入れる人はいません。'})),
   {width:420,tip:'一番上は、この日の'+label+'の全員の内訳です。\n「出勤」の人数を、目標の人数と比べています。\n\n下は、この日が「休み」の人です。\n休暇・休暇の申請・休み希望・欠勤の人は出しません。\n\n名前を押すと、その人のこの日のシフトを入れる小窓に進みます。'});
 }
 function paintWeek(days,today){
  // 初期設定 (the gear at the row's end): 管理者 for everyone, the others for their own row (the only one they see).
  const g=groupsOf(days),long=days.length>7,from=days[0],to=days.at(-1);
  const STATS=[DAYS_COL],trend=new Map(g.rows.map(w=>[w,{plans:days.filter(d=>cameShift(w,d)).length}]));
  // A card pressed: only its people (the groups' heads count them; the bottom rows stay the whole team's).
  if(admin&&pick){const keep=pickedOf(pick,days,today,submitOn()?openPeriod(today):null);g.groups=g.groups.map(([t,l])=>[t,l.filter(w=>keep.has(idOf(w)))]).filter(([t,l])=>l.length||!t);if(!g.groups.length)g.groups=[['',[]]];}
  // Today carries no mark of its own in the heading or the column (2026-12-20 本人); data-day is only for bringing it into view.
  const dayHead=d=>el('th',{scope:'col','data-day':d},boardDay(d));
  // The same days drawn again (a shift saved, 更新) stay where they were scrolled to.
  const seen=grid.querySelector('.table-scroll'),key=mode+from+to,[x,y]=seen?.dataset.days===key?[seen.scrollLeft,seen.scrollTop]:[0,0];
  grid.replaceChildren(weekTable());{const now=grid.querySelector('.table-scroll');now.dataset.days=key;now.scrollTop=y;if(!long)now.scrollLeft=x;}
  // The person's own period at the top (担当スタッフ; ジョブカン's 出勤簿 opens on the 月度 now, its totals above,
  // https://jobcan.zendesk.com/hc/ja/articles/201204415 ): the days and hours up to today, and the shifts still to come.
  if(long&&!admin)foot.prepend(el('span',{class:'rough-shift-picked rough-shift-paysum'},el('strong',{text:payText(payCount(name,today,days[0]),true,false)})),infoTip(PAY_TIP,'締めの期間の説明'));
  // 締めの期間: today's column brought in beside the columns kept on the left (the table scrolls sideways, they stay).
  if(long){const wrap=grid.querySelector('.table-scroll'),at=wrap?.querySelector('thead th[data-day="'+today+'"]');
   if(at)requestAnimationFrame(()=>{const fixed=[...wrap.querySelectorAll('thead th.is-stick')].reduce((n,th)=>n+th.offsetWidth,0);wrap.scrollLeft=Math.max(0,wrap.scrollLeft+at.getBoundingClientRect().left-wrap.getBoundingClientRect().left-fixed-2*W.day);});}
  function weekTable(){
   // The day's window opens beside the square: the shift, and for a day up to today the way to its punches (出退勤).
   const openDay=(who,d,m)=>at=>{let go=false;besideCell(at,m.open,box=>{if(d>today)return null;
     box.addEventListener('pointerdown',()=>{go=false;},true);box.addEventListener('close',()=>{if(go)goPunches(who,d);},{once:true});
     return el('p',{class:'rough-shift-topunch'},button('この日の出退勤を見る',()=>{go=true;box.querySelector('.close').click();},{class:'rough-board-fix'}));});};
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
    el('td',{class:'rough-shift-edit rough-bk-quick is-center is-narrow'},actBtn(who)));
   // 現場・事務・削除したスタッフ, each with its colour (a dot and a bar), as Deputy's areas (2026-12-13 本人「色分けして分かりやすく…仕切り」).
   const body=g.groups.flatMap(([k,l])=>[...(k?[band(groupWord(k),l.length+'人',span,k)]:[]),...l.map(w=>row(w,k))]);
   // The people of each day, 現場 and 事務 apart (2026-12-13 本人「事務員と、あとは現場作業員をそれぞれ」), read down the day's own
   // column: 目標 (rough-goals.js), 出勤 (the people working), and how many over in blue or short in red (2026-12-16 本人「10人必要
   // で…7人確定…マイナス3人…その一列で」「プラスだったら青、マイナスだったら赤」). One word at the left for each row, so a row reads
   // straight across. 目標 is only to read: it is changed from 「…」 beside the group's name, the one way in
   // (2026-12-19 本人「各列ごとに…そうじゃなくて、この空いた余白に」). From today on the red opens who can come in. Everyone, whatever the name search. 出勤 counts the shifts, less the
   // people marked absent (groupOn).
   const everyone=onShifts(admin?people(name):[name]),lines=groups().filter(x=>everyone.some(n=>teamOf(n)===x.id)).map(x=>[x.id,x.name]);
   const have=(gk,d)=>groupOn(d,gk);
   const none=()=>el('span',{class:'rough-shift-zero',text:'—'});
   const goalCell=gk=>d=>{const n=goalOn(d,gk);if(closedDay(d))return el('td',{},none());
    return el('td',{},el('span',{text:n?n+'人':'—'}));};
   const haveCell=gk=>d=>{const n=have(gk,d);return el('td',{class:!closedDay(d)&&goalOn(d,gk)?'is-summed':''},closedDay(d)&&!n?none():el('b',{text:n+'人'}));};
   const gapCell=(gk,t)=>d=>{const goal=goalOn(d,gk);if(closedDay(d)||!goal)return el('td',{});
    const n=have(gk,d)-goal,text=n>0?'+'+n+'人':n<0?'−'+-n+'人':'±0',cls='rough-shift-gap '+(n>0?'is-over':n<0?'is-short':'is-even'),title='目標 '+goal+'人・出勤 '+have(gk,d)+'人';
    return el('td',{},n<0&&admin&&!soloStaff()&&d>=today?button(text,()=>shortDialog(d,t,gk,-n),{title,class:cls+' rough-shift-gapbtn','aria-label':dayText(d)+' '+t+'：'+-n+'人不足（入れる人を見る）'}):el('span',{class:cls,title,text}));};
   const lineHead=(t,more={})=>el('th',{scope:'row',colspan:numbered()?'2':'1',...stick(numbered()?'no':'name'),...more},t);
   const footWord=text=>el('td',{...cls('rough-shift-footword is-stickend',stick('hours')),colspan:String(1+STATS.length)},text);
   // Each group opens on its own: shut it is 目標・差, which already tell how many come; open, 出勤 stands between them. With no
   // goal there is only 出勤 (2026-12-20 本人). 展開・閉じる says what the press does, and 「…」 beside it, always in the
   // same place, changes one day's goal.
   const hasGoal=Object.fromEntries(lines.map(([gk])=>[gk,days.some(d=>!closedDay(d)&&goalOn(d,gk))]));
   const footGroups=()=>{const kept=footKept();return lines.map(([gk])=>gk).filter(gk=>kept?.split(',').includes(gk));};
   // Three groups or more: shut, each is its 差 alone, and one is open at a time, so the foot never covers the shifts.
   const many=lines.length>2,tfoot=el('tfoot',{class:many?'is-many':''});
   const footBtn=(gk,t,open)=>button([el('span',{text:open?'閉じる':'展開'}),icon('chevron-down')],()=>{const now=footGroups();keepFoot(open?now.filter(g=>g!==gk):many?[gk]:[...now,gk]);tfoot.replaceChildren(...footRows());tfoot.querySelector('tr[data-group="'+gk+'"] .rough-shift-footopen')?.focus({preventScroll:true});},
    {class:'rough-shift-footopen'+(open?' is-open':''),'aria-expanded':String(open),'aria-label':t+'の出勤の行を'+(open?'閉じる':'展開')});
   // The day 「…」 starts from: the first open day of the dates shown that can still be changed, else the next open day.
   const goalFrom=()=>[...days,...nextDays(today)].find(d=>d>=today&&!closedDay(d))||today;
   const goalBtn=(gk,t)=>button(icon('ellipsis-h'),()=>goalDialog(gk,goalFrom()),{class:'rough-icon-button rough-bk-more','aria-label':t+'の目標を変更','aria-haspopup':'dialog',title:'目標を変更'});
   const footRows=()=>{const opened=footGroups();return lines.flatMap(([gk,t])=>{const open=opened.includes(gk);
    return [['goal','目標',goalCell(gk)],['have','出勤',haveCell(gk)],['gap','差',gapCell(gk,t)]].filter(([k])=>open||(!hasGoal[gk]?k==='have':k==='gap'||k==='goal'&&!many)).map(([k,word,cell],i,l)=>
     el('tr',{'data-group':gk,style:groupTint(gk),class:'rough-shift-countrow is-'+k+(l.length===1?' is-only':'')+(i?'':' is-top')},i?null:lineHead(el('span',{class:'rough-shift-foothead'},el('span',{class:'rough-shift-groupname'},clipText(t)),footBtn(gk,t,open),admin&&!soloStaff()?goalBtn(gk,t):null),{rowspan:String(l.length),scope:'rowgroup'}),footWord(word),...days.map(cell),el('td',{class:'rough-shift-edit'})));});};
   if(g.all.length>1)tfoot.append(...footRows());
   const headCell=(k,t)=>el('th',{scope:'col',...cls('rough-shift-colhead is-'+k,stick(k))},t.replace('(','\u200b('));
   const headRow=el('tr',{},numbered()?el('th',{scope:'col',...cls('rough-shift-no',stick('no'))},'No.'):null,el('th',{scope:'col',...cls('rough-shift-who',stick('name'))},'スタッフ'),
    headCell('hours','時間'),...STATS.map(([k,t])=>headCell(k,t)),...days.map(dayHead),el('th',{scope:'col',class:'rough-shift-edit is-center is-narrow',text:'操作'}));
   if(!g.groups.some(([,l])=>l.length))body.push(noneRow(span,admin||g.all.length?NONE:'あなたのシフトはありません。打刻の記録は「出退勤」で見られます。'));
   // 月度: every day at a set width, the table wider than the page. 週: the days share the rest of a wide screen, 97px at least.
   const sum=cols.reduce((n,c)=>n+(c.w||COLS.dayMin),0);
   return el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-table'+(long?' is-long':' is-week'),style:(long?'width:':'min-width:')+sum+'px'},
    el('colgroup',{},cols.map(c=>el('col',{class:'rough-shift-col-'+c.k,...(c.w?{style:'width:'+c.w+'px'}:{})}))),el('thead',{},headRow),el('tbody',{},body),g.all.length>1?tfoot:''));
  }
 }
 // 日 (2026-12-16 本人「シフトのところで、例えば9時から18時で入ってて、打刻で8時50分ぐらいで、昼ぐらいで休憩で一回押す…戻ってきたら
 // 戻ってきたで押す」; Jobber's Timesheets by day, a row a person): the shift, then 出勤・中抜け・戻る・退勤 as pressed on DAKOKUKUN,
 // the 休憩 and the hours they make. More than one 中抜け: the first, with how many more; all of them on hover.
 const dash=()=>el('span',{class:'rough-bk-none',text:'—'});
 const numCell=v=>el('span',{class:'rough-bk-num',text:String(v)}),hmCell=(t,more='')=>el('span',{class:'rough-bk-listwhen'},numCell(+t.slice(0,2)),':'+t.slice(3,5)+more);
 const gapCell=n=>el('td',{class:'is-num'},n?el('span',{text:lengthText(n)}):dash());
 const awayCell=(aways,i)=>{if(!aways.length)return dash();if(aways.length<2)return aways[0][i]?hmCell(aways[0][i]):dash();
  return withTip(aways[0][i]?hmCell(aways[0][i],i?'':' +'+(aways.length-1)):dash(),aways.map(([a,b])=>time(a)+'〜'+(b?time(b):'中抜け中')).join('\n'));};
 function paintDay(d,today){
  const g=groupsOf([d]),about=new Map(dayRecords(recordsOf([d],today),today,[d]).map(x=>[idOf(x.who),x])),need=[...about.values()].filter(x=>x.check).length;
  const shown=checkF?g.groups.map(([t,l])=>[t,l.filter(w=>about.has(idOf(w))&&fitsCheck(about.get(idOf(w))))]).filter(([,l])=>l.length):g.groups;
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:need?'確認が必要な記録 '+need+'件':''}),doneTip());
  const at=t=>t?hmCell(t):dash(),num=(v,strong)=>el('td',{class:'is-num'},v?el(strong?'strong':'span',{text:lengthText(v)}):dash());
  const HEADS=[['シフト','is-when'],['出勤','is-hm'],['中抜け','is-away'],['戻る','is-back'],['退勤','is-hm'],['休憩','is-brk'],['稼働時間','is-len'],['早出','is-gap'],['残業','is-gap'],['状態','is-state'],...(d===today?[['','is-press']]:[])];
  const left=numbered()?2:1,span=HEADS.length+left;
  let came=0,mins=0,brk=0,ahead=0,over=0;
  const row=who=>{
   const p=punchOf(who,d),s=plannedShift(who,d,today),m=dayModel(who,d,today),mk=s?markOf(who,d):null,gone=g.gone.includes(who),run=p?.run?.kind===UNPAID_KIND?p.run:null;
   const aways=awaysOf(p),early=earlyMin(who,d,p,today),pre=beforeMin(who,d,p,today),post=overMin(who,d,p,today);ahead+=pre;over+=post;
   if(p)came++;if(p?.to){mins+=paidMinutes(p);brk+=breakMinutes(p);}
   const lv=leaveOn(who,d),[t,c]=m.state==='ask'?['申請中','orange']:p&&!p.to?run?['中抜け中','orange']:['勤務中','green']:p?mk?.kind==='late'||early?[[mk?.kind==='late'?markText(mk):'',early?'早退 '+lengthText(early):''].filter(Boolean).join('・'),'orange']:p.paid?['支払い済み','grey']:p.ok?['承認済み','green']:['未承認','grey']
    :lv?['休暇','grey']:m.state==='missing'?['打刻なし','red']:mk&&mk.kind!=='late'?[markText(mk),mk.kind==='sick'?'grey':'red']:s?['出勤前','grey']:['休み','grey'];
   const st=d===today&&!gone?punchState(nameOf(who)):null,press=st?.acts.length>0&&(st.state!=='none'||!!cameShift(who,d,today));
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
  const box=roughDialog(nameOf(who)+'の打刻',el('div',{class:'rough-shift-pressbox'},el('p',{text:st.text}),el('p',{text:'今の時刻（'+nowHM().replace(/^0/,'')+'）で記録します。'})),{width:400,tip:PRESS_TIP});
  box.querySelector('footer').append(...st.acts.map(k=>button(KIOSK_WORD[k],()=>{punchNow(nameOf(who),k,{by:name});box.close();paint();toast(nameOf(who)+'：'+PUNCH_DONE[k]);},{class:k==='away'?'rough-side':'primary'})));
 }
 // 記録: one row per piece of the week's records, as 作業時間の記録 listed them (種類・出勤・退勤・所要時間・予約・
 // 承認済み) and Jobber's Timesheets list a day's entries (job or category, start, end, duration, approved). The 確認 choice
 // finds what to look at (作業時間の記録's 確認条件): still working 16 hours after the start (勤務終了の押し忘れ), a piece of 0
 // minutes, and the days with 打刻の修正の申請.
 function recordsOf(days,today){
  const g=groupsOf(days),now=nowHM(),out=[];
  for(const who of g.rows)for(const d of days){if(d>today)continue;const p=punchOf(who,d);if(!p)continue;
   const open=!p.to,end=d===today?now:'23:59',asking=!!fixAskOn(who,d);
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
 // days: the days with a shift and no punch come in too (打刻なし), from the first day the business has a punch on.
 function dayRecords(pieces,today,days=[]){
  const out=new Map();
  for(const r of pieces){const k=r.who+'|'+r.date,d=out.get(k);if(d){d.check=d.check||r.check;d.going=d.going||r.going;continue;}
   const mk=markOf(r.who,r.date);
   out.set(k,{...r,before:beforeMin(r.who,r.date,r.p,today),over:overMin(r.who,r.date,r.p,today),late:mk?.kind==='late'?mk.min:0,early:earlyMin(r.who,r.date,r.p,today)});}
  const first=Object.keys(shiftState.punches||{}).map(k=>k.split('|')[1]).sort()[0];
  for(const d of days)if(first&&d>=first&&d<=today)for(const who of admin?people(name).filter(hits):[name]){if(punchOf(who,d))continue;const st=dayModel(who,d,today,'done').state;if(st!=='missing'&&st!=='ask')continue;
   const mk=markOf(who,d);out.set(who+'|'+d,{who,date:d,p:null,x:null,min:0,going:false,check:st,before:0,over:0,late:mk?.kind==='late'?mk.min:0,early:0});}
  return [...out.values()].sort((a,b)=>a.date.localeCompare(b.date)||(staffNo(a.who)??99)-(staffNo(b.who)??99));
 }
 const fitsCheck=r=>!checkF||(checkF==='need'?!!r.check:['before','over','late','early'].includes(checkF)?r[checkF]>0:r.check===checkF);
 const rowClass=(who,d,m)=>[m.open?'':'is-view',markDay===idOf(who)+'|'+d?'is-marked':''].filter(Boolean).join(' ');
 const doneTip=()=>infoTip((admin?'打刻の記録です。「日」「週」「月度」で期間を替えます。\n\n・全員（「日」）・1日ごと：1人の1日を1行にまとめます。':'あなたの打刻の記録です。「週」「月度」で期間を替えます。\n\n・1日ごと：1日を1行にまとめます。')+'\n・1件ずつ：勤務の中の時間（作業・移動・休憩など）を、1行ずつ並べます。\n\n・中抜け・戻る：2回以上の日は「+1」が付き、カーソルで全部出ます。\n・早出：出勤の打刻が、シフトの始まりより早い時間です。\n・残業：退勤の打刻が、シフトの終わりより遅い時間です。\n・早退：退勤の打刻が、シフトの終わりより早い時間です。\n・遅刻：管理者が付けた遅刻の時間です。\n\n早出・残業・早退は、シフトと打刻が'+gapFrom()+'分以上ずれた日に自動で出ます'+(admin?'（設定の「勤怠管理」で変えられます）':'')+'。\nどれも時間だけで、割増の金額は計算しません。\n\n確認が必要な記録：\n・打刻なし：シフトの始まりを過ぎても、出勤の打刻がない日です。\n・16時間を超えて勤務中：勤務終了の押し忘れかもしれません。\n・0分の記録：開始と終了が同じ時刻です。\n・申請中：'+(admin?'スタッフから、打刻の時間を直す申請が来ています。':'あなたが申請した打刻の修正に、まだ返事がない日です。')+'\n\n'+(admin?'行を押すと、その日の勤務の記録を開いて直せます（承認と支払い済みは、集計レポートの「スタッフ」の「締め」です）。':'行を押すと、打刻の修正を申請できます。')+'\n\n打刻：\n・アプリ：スタッフのスマホのアプリで押した記録です。\n・'+DAKOKU+'：スタッフが共有する場所に置いた端末の'+DAKOKU+'で、暗証番号を押した記録です。\n打刻の時に撮った写真は、横の写真のアイコンで見ます。\n・修正：管理者が直した記録です。','出退勤の説明');
 function paintRecords(days,today){
  const pieces=recordsOf(days,today),byDay=!kindF,dayRows=dayRecords(pieces,today,days),about=new Map(dayRows.map(d=>[d.who+'|'+d.date,d]));
  const fits=r=>fitsCheck({...about.get(r.who+'|'+r.date),check:r.check});
  const all=byDay?dayRows:pieces,list=all.filter(r=>(byDay||kindF==='each'||r.x.kind===kindF)&&fits(r));
  const need=all.filter(r=>r.check).length;
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:list.length+'件の記録'+(need?' ・ 確認が必要な記録 '+need+'件':'')}),
   doneTip());
  const n=v=>el('span',{class:'rough-bk-num',text:String(v)});
  const dateCell=d=>{const x=new Date(d+'T12:00');return el('span',{class:'rough-bk-listwhen','aria-label':head(d)},n(x.getMonth()+1),'/',n(x.getDate()),'（'+WEEK[x.getDay()]+'）');};
  const length=lengthText;
  const how=p=>p.edits?.some(e=>!e.kind)?'修正':p.kiosk?.length?DAKOKU:p.proxy?.length?'代わりに打刻':'アプリ';
  const state=r=>r.check==='ask'?['申請中','orange']:r.check==='missing'?['打刻なし','red']:r.check==='stale'?['16時間を超えて勤務中','red']:r.check==='zero'?['0分の記録','red']:r.going?['勤務中','grey']
   :r.p.paid?['支払い済み','green']:r.p.ok?['承認済み','green']:['未承認','grey'];
  if(byDay)return paintDayRecords(list,today,{dateCell,length,how,state});
  const many=numbered()||new Set(list.map(r=>r.who)).size>1;
  const COLS=[...(many?[]:[['日付','is-date']]),['開始','is-hm'],['終了','is-hm'],['時間','is-num is-len'],['時間の種類','is-kind'],['受付番号','is-no'],['打刻','is-how'],['状態','is-state']];
  const left=many?numbered()?2:1:0,span=COLS.length+left;
  const draw=r=>{const m=dayModel(r.who,r.date,today),[t,c]=state(r);
   return el('tr',{class:m.open?'':'is-view',...(m.open?{tabindex:'0',onclick:e=>{if(!e.target.closest('a'))m.open();},onkeydown:e=>{if(e.key==='Enter')m.open();}}:{})},
    ...(many?whoCells(r.who):[el('td',{},dateCell(r.date))]),el('td',{},hmCell(r.x.from)),el('td',{},r.going?el('span',{text:'勤務中'}):hmCell(r.x.to)),el('td',{class:'is-num',text:length(r.min)}),
    el('td',{},clipText(pieceName(r.x))),el('td',{},r.x.kind==='job'&&r.x.no?(admin?el('a',{href:bookingHref(r.x.no),text:r.x.no}):el('span',{text:r.x.no})):el('span',{class:'rough-bk-none',text:'—'})),
    el('td',{},el('span',{class:'rough-kiosk-how'},clipText(how(r.p)),photoButton(r.who,r.date,r.p))),el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)));};
  const rows=many?banded(list,r=>r.date,dayText,'件',span,draw):list.map(draw);
  const total=list.filter(r=>r.x.kind!==UNPAID_KIND).reduce((a,r)=>a+r.min,0);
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
  const draw=r=>{const m=dayModel(r.who,r.date,today),aways=awaysOf(r.p),[t,c]=r.check==='ask'?['申請中','orange']:!r.check&&r.p?.run?.kind===UNPAID_KIND?['中抜け中','orange']:state(r),s=plannedShift(r.who,r.date,today);
   return el('tr',{class:rowClass(r.who,r.date,m),...(m.open?{tabindex:'0','aria-label':m.aria,onclick:e=>{if(!e.target.closest('a,button'))m.open();},onkeydown:e=>{if(e.key==='Enter'&&e.target===e.currentTarget)m.open();}}:{})},
    ...(many?whoCells(r.who):[el('td',{},dateCell(r.date))]),el('td',{},r.p?hmCell(r.p.from):dash()),el('td',{class:'is-time'},awayCell(aways,0)),el('td',{class:'is-time'},awayCell(aways,1)),
    el('td',{},r.p?.to?s?withTip(hmCell(r.p.to),'シフト '+time(s.from)+'〜'+time(s.to)):hmCell(r.p.to):dash()),num(r.p?.to?breakMinutes(r.p):0),num(r.p?paidMinutes(r.p):0,true),...['before','over','late','early'].map(k=>gapCell(r[k])),
    el('td',{},r.p?el('span',{class:'rough-kiosk-how'},clipText(how(r.p)),photoButton(r.who,r.date,r.p)):dash()),el('td',{},el('span',{class:'rough-bk-dot is-'+c},clipText(t))));};
  const rows=many?banded(list,r=>r.date,dayText,'人',span,draw):list.map(draw);
  const sum=f=>list.reduce((a,r)=>a+f(r),0),times=k=>{const n=list.filter(r=>r[k]).length;return n?n+'回':'—';};
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-records is-days'},
   el('thead',{},el('tr',{},many?whoHeads():null,COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),
   el('tbody',{},rows.length?rows:[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:find.trim()||checkF?'該当する記録はありません。':'この期間の出退勤の記録はありません。'}))]),
   rows.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:String(left+(many?3:4)),text:'合計'}),el('td',{class:'is-num',colspan:'2',text:sum(r=>r.p?.to?breakMinutes(r.p):0)?length(sum(r=>r.p?.to?breakMinutes(r.p):0)):'—'}),el('td',{class:'is-num',text:sum(r=>r.p?paidMinutes(r.p):0)?length(sum(r=>r.p?paidMinutes(r.p):0)):'—'}),...['before','over'].map(k=>gapCell(sum(r=>r[k]))),el('td',{class:'is-num',text:times('late')}),el('td',{class:'is-num',text:times('early')}),el('td',{colspan:'2'}))):'')));
 }
 // シフトの提出 on the 申請 page (the period handed in now): 管理者 sees everyone's state (弥生勤怠 Next's 提出状況), puts one in
 // for someone and decides the period; a person sees theirs (handed in from the top row).
 function paintSubmit(today){
  const o=openPeriod(today);if(!o)return null;
  const everyone=onShifts(admin?people(name):[name]),out=w=>!submits(w)&&!subOf(w,o.from),all=everyone.filter(w=>!out(w)),list=[...all,...everyone.filter(out)].filter(hits),done=all.filter(w=>subOf(w,o.from)).length,late=isLate(o.from,today);
  const changed=w=>{const s=subOf(w,o.from);if(!s)return '—';const d=Object.keys(s.days).filter(d=>JSON.stringify(s.days[d])!==JSON.stringify(defaultShift(w,d)&&{from:defaultShift(w,d).from,to:defaultShift(w,d).to}));return d.length?d.map(head).join('・'):'—';};
  const tip=admin?'スタッフが次の期間の働ける日と時間を出します。\n締め切りの前の日の朝9時に、まだの人と管理者の通知（ベル）に出ます。\n\n・未提出：締め切りの前はオレンジ、過ぎたら赤です。\n・代わりに入力：電話などで聞いた時に、管理者が入れたものです。\n・変えた日：初期設定と違う日です。\n\n全員がそろったら「予定を決める」を押します。\nまだの人は、初期設定の形で決まります。\n\n・提出しない：シフトの提出をしない人です。いつも初期設定の形で決まります。\n変える時は、シフトの表の右の「操作」の「…」の「シフトの初期設定」から変えます。':SUBMIT_TIP;
  const act=w=>admin&&!out(w)?button(subOf(w,o.from)?'直す':'代わりに入力',()=>submitDialog(w,o,name,today,paint),{class:'rough-side'}):null;
  const head2=el('tr',{class:'rough-shift-group'},el('th',{scope:'rowgroup',colspan:String(admin?7:4)},el('div',{class:'rough-shift-subrow'},el('strong',{text:'シフトの提出'}),el('span',{class:'rough-shift-subperiod',text:dayText(o.from)+'〜'+dayText(o.to)}),el('span',{class:'rough-shift-subdue'+(late?' is-late':''),text:'締め切り '+dayText(deadlineOf(o.from))}),
   admin?el('span',{class:'rough-shift-askcount'+(done===all.length?' is-all':''),text:all.length+'人中'+done+'人が提出'}):null,infoTip(tip,'シフトの提出の説明'),
   admin?button('予定を決める',()=>decidePeriod(o,name,today,paint),{class:'primary'}):null)));
  const cols=admin?7:4;
  return el('section',{class:'rough-shift-asks rough-shift-submit','aria-label':'シフトの提出'},
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-asklist rough-shift-sublist'+(admin?'':' is-mine')},
    el('thead',{},el('tr',{},admin?whoHeads():null,el('th',{scope:'col',class:'is-state',text:'状態'}),el('th',{scope:'col',class:'is-when',text:'提出した日時'}),el('th',{scope:'col',class:'is-days',text:'変えた日'}),el('th',{scope:'col',text:'メモ'}),...(admin?[el('th',{scope:'col',class:'rough-shift-actcol is-one',text:''})]:[]))),
    el('tbody',{},head2,list.length?list.map(w=>{const [t,c]=out(w)?['提出しない','grey']:STATE[stateOf(w,o.from,today)],s=subOf(w,o.from);
     return el('tr',{},...(admin?whoCells(w):[]),el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{text:s?stamp(s.t):'—'}),el('td',{},clipText(changed(w))),el('td',{},clipText(s?.note||'—')),...(admin?[el('td',{class:'rough-shift-actcol'},act(w))]:[]));}):[noneRow(cols)]))));
 }
 // 休暇の申請 on the 申請 page, one state at a time (the card chosen), in the week shown: 管理者 approves or declines (Deputy,
 // Homebase, Connecteam: Approve・Decline); a person takes back their own while it waits (Homebase: Cancel). 「チャットで相談」
 // opens the 1:1 chat with the other person, the ask's card ready to send.
 const LIST_TITLE={wait:'休暇の申請（調整中）',ok:'承認した休暇',no:'取り消した休暇'};
 function listTip(){
  if(list==='wait')return admin?'スタッフが申請した休暇のうち、まだ返事をしていないものです。\n\n・承認：勤務の日が休暇になり、予約一覧の割り当ての候補から外れます。\n・取り消し：シフトは今のままです。理由を書くと、申請した人の通知（ベル）に届きます。\n・チャットで相談：本人との個別のチャットを、この申請のカードを付けて開きます。\n\n予約が入っている日は、承認の後に予約一覧で割り当てを変えてください。\n返事をしていない申請は、表示している週に関係なく、全部出ます。'
   :'あなたが申請した休暇のうち、まだ返事がないものです。\n調整中の間は「取り下げ」で取り下げられます。\n\n有給休暇や長い休みは、画面の一番上の「休暇を申請」から申請します。\n返事がない申請は、表示している週に関係なく、全部出ます。';
  if(list==='ok')return !admin?'承認された休暇です。その日は休暇になっています。\n予定が変わった時は、管理者に社内チャットで伝えます。\n\n予約の数は、その日に今も割り当てられている予約です。\n上の数字とこの一覧は、表示している期間の分です。':'承認した休暇です。その日は休暇になっています。承認は取り消せません。\n出勤に変わった時は、シフトの表のその日を押して「出勤」にします。\n\n予約の数は、その日に今も割り当てられている予約です。\n上の数字とこの一覧は、表示している週の分です。';
  return admin?'取り消した休暇の申請です。取り消した人・日時・理由が残ります。\nシフトは変わっていません。\n\n上の数字とこの一覧は、表示している週の分です。'
   :'あなたの申請のうち、取り消されたものです。\n理由が書いてある時は、ここと通知（ベル）に出ます。\nほかの日で相談する時は、通知（ベル）の知らせの「チャットで相談」を押します。';
 }
 function paintRequests(days,today,o){
  if(list==='missing'){grid.replaceChildren(paintSubmit(today)||el('p',{class:'rough-shift-none',text:'今、提出を受け付けている期間はありません。'}));return;}
  const from=days[0],to=days.at(-1),me=idOf(name);
  const rows=asks().filter(a=>a.state===list&&inSpan(a,from,to)&&(admin||a.who===me)&&hits(a.who)).sort((x,y)=>x.from.localeCompare(y.from)||x.t-y.t);
  const cols=[['休む日','is-days'],['種類','is-kind'],['予約','is-num is-books'],['メモ',''],[list==='wait'?'申請した日時':list==='ok'?'承認した人':'取り消した人','is-reply'],...(list==='no'?[['取り消しの理由','']]:[]),['','rough-shift-actcol'+(admin&&list==='wait'?'':' is-one')]];
  const span=cols.length+(admin?numbered()?2:1:0);
  const reply=a=>list==='wait'?stamp(a.t):(a.by||'—')+'（'+stamp(a.at)+'）';
  const acts=a=>{const out=[];
   if(list==='wait'&&admin)out.push(button('取り消し',()=>declineDialog(a,name,role,paint)),button('承認',()=>approveAsk(a,name,paint),{class:'primary'}));
   else if(list==='wait'&&a.who===me)out.push(button('取り下げ',()=>dropAsk(a,paint)));
   return el('span',{class:'rough-shift-acts'},out);};
  const draw=a=>{const n=askBooked(a);
   return el('tr',{class:a.id===mark?'is-marked':'','data-ask':a.id},...(admin?whoCells(a.who):[]),el('td',{text:askDays(a)}),el('td',{},clipText(leaveKind(a))),el('td',{class:'is-num'+(n&&a.state!=='no'?' is-alert':''),text:n?n+'件':'—'}),
    el('td',{},clipText((adjustOfAsk(a)?'調整中：'+adjustOfAsk(a).text+'　':'')+(a.note||'—'))),el('td',{},clipText(reply(a))),...(list==='no'?[el('td',{},clipText(a.why||'—'))]:[]),el('td',{class:'rough-shift-actcol'},acts(a)));};
  // By team as on シフト, in the same order; in each, by the days asked for.
  const order=a=>groups().findIndex(x=>x.id===teamOf(a.who));
  const byTeam=twoTeams()?banded([...rows].sort((x,y)=>order(x)-order(y)),a=>teamOf(a.who),groupWord,'件',span,draw,true):rows.map(draw);
  grid.replaceChildren(el('section',{class:'rough-shift-asks','aria-label':LIST_TITLE[list]},
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-asklist is-'+list+(admin?'':' is-mine')},
    el('thead',{},el('tr',{},admin?whoHeads():null,cols.map(([t,c],i)=>el('th',{scope:'col',class:c},t,i===cols.length-1?infoTip(listTip(),LIST_TITLE[list]+'の説明'):null)))),
    el('tbody',{},rows.length?byTeam
     :[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:find.trim()?NONE:list==='wait'?'返事を待っている申請はありません。':'この週に、'+LIST_TITLE[list]+'はありません。'}))])))));
 }
 sheet.append(bar,kpis,filters,grid);node.append(sheet,foot);
 // From the bell (シフトの提出): the 申請 page on シフトの提出 and, for one's own, the form open. From an ask's card (社内チャット):
 // the 申請 page on its list, in its week, its row marked.
 const today1=ymd(new Date(NOW)),show=query.get('show');
 const fromBell=show==='submit'&&submitOn()&&!soloStaff()&&(admin||submits(name))?openPeriod(today1):null;
 if(fromBell){mode='asks';list='missing';}
 if(show==='asks'&&!soloStaff()){mode='asks';const l=query.get('list');if(['wait','ok','no','missing'].includes(l))list=l;
  const a=asks().find(x=>x.id===query.get('id'));if(a&&(admin||a.who===idOf(name))){mark=a.id;monday=mondayOf(new Date(a.from+'T12:00'));}}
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
 return {title:'勤怠管理',titleIcon:'calendar-alt',headTip,node,refresh:onChange,headerExtra:admin?dakokuLink(DAKOKU,{class:'rough-dakoku-open'}):ownRow,mount(){},
  dispose(){removeEventListener('rough-attendance-log',onLog);removeEventListener('vendor-settings',onChange);removeEventListener('rough-shifts',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

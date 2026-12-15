import {searchBox} from './rough-search.js';
import {el,button,icon} from './elements.js';
import {documentLink} from '../core/local-files.js';
import {toast,roughDialog,field,clipText,confirmPopup,askLeave,infoTip,money,withTip} from './rough-settings-view.js';
import {sampleBookings,NOW,tipPayouts,payTips,tipDialog,tipOpen,staffOpens,bookingHref,keepPapers,teamOf,awayBookings,openMenu} from './rough-bookings-view.js';
import {shiftState,keepShifts,people,staffInfo,shiftOf,punchOf,ymd,fixPunch,formerStaff,KEEP_YEARS,nameOf,idOf,dayKey,usualWeek,soloStaff,staffAvatar,staffColor,
 PART_KINDS,WORK_KIND,JOB_KIND,UNPAID_KIND,kindLabel,partName,hourlyCostOn,timerFloor,punch,runOf,paidMinutes,breakMinutes,piecesOf,approvePunch,payPunch,nextStamp,staffNo,payPeriodOf} from './rough-staff.js';
import {bookingsOf,timerNow,timerControls,nowHM,todayOf} from './rough-timers.js';
import {listFace} from './rough-face.js';
import {closedDay,defaultShift,baseShift,patternOf,planOn,decidedOn,STAFF,markOf,markText,markEdits,setMark,MARK_NAME} from './rough-staff.js';
import {submitOn,openPeriod,inOpen,undecided,wishOf,subOf,stateOf,STATE,handIn,decide,datesIn,deadlineOf,isLate,mdw,missing,periodShort,
 asks,askOn,askDays,askWork,askById,LEAVE_KINDS,leaveKind,fixAsks,fixAskOn,plannedShift,cameShift,groupOn} from './rough-shift-submit.js';
import {GOAL_GROUPS,GOAL_MAX,goalOn,baseGoal,goalChanged,setGoal,goalGroups} from './rough-goals.js';
import {trendOf,trendAll} from './rough-attendance.js';
import {patternNeedsOk,submits,setSubmits,patternAsks,patternAskOf,askPattern} from './rough-shift-rules.js';
import {adjustOn,adjustOfAsk,adjustKey,adjustDialog,adjustBy,adjustHref,canAdjust,askAdjust,endAdjust,dayRef} from './rough-adjust.js';
import {KIOSK_WORD,DAKOKU,photoButton,punchState,punchNow,PUNCH_DONE} from './rough-kiosk.js';
import {dakokuLink} from './dakoku-app.js';
import {pickDay} from './rough-day-picker.js';
import {YEAR_KINDS,monthsOf,monthCount,marksOf} from './rough-attendance-year.js';
import {switchGroup,stepButtons,periodButton} from './rough-topbar.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). 予約一覧 offers only the people working at
// the booked time (rough-staff.js). 管理者権限以上 edits everyone; other staff see only their own row.
// 休暇の申請 follows Deputy's leave and Connecteam's time off (Jobber has none): a person asks for days off, 管理者 approves
// or declines (取り消し); an approved day is off (休み), so 予約一覧 no longer offers the person then. The asks and シフトの提出
// are on a page of their own (申請, as When I Work's Time Off Requests and Homebase's Team › Time Off › Requests), reached from
// the tab or from the numbers above the week (2026-12-13 本人: the week stays as tall as the staff list).
// 承認と締め follows Jobber's Timesheets: approve a period's records (locked for the staff; 管理者 still corrects them),
// mark them paid (Confirm Payroll), and write the hours and the tips out as CSV for the payroll or accounting software.
// チップ: the week's bookings each person went to, with their part of the tips (rough-bookings-view.js keeps the tips): what the
// company hands them (渡す額, split as Housecall Pro's Job splits) apart from what they took themself (本人の申告).
const WEEK='日月火水木金土';
const pad=n=>String(n).padStart(2,'0');
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const head=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
const md=s=>Number(s.slice(5,7))+'/'+Number(s.slice(8,10));
const time=s=>s.replace(/^0/,'');
const toMin=t=>+t.slice(0,2)*60+ +t.slice(3,5);
const hoursOf=s=>s?Math.max(0,toMin(s.to)-toMin(s.from))/60:0;
const hoursText=h=>(Math.round(h*10)/10)+'時間';
const pieceName=x=>x.kind==='work'?WORK_KIND:partName(x);
const hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
const mondayOf=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=v;return x;};
const choice=(options,value)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return s;};
const datesOf=([a,b])=>{const out=[];for(const d=new Date(a);d<=b;d.setDate(d.getDate()+1))out.push(ymd(d));return out;};
const between=(from,to)=>datesOf([new Date(from+'T12:00'),new Date(to+'T12:00')]);

const askBooked=a=>new Set(between(a.from,a.to).flatMap(d=>bookingsOf(a.who,d).map(x=>x.b))).size;
// The bookings a change in 勤怠 would leave with someone off or late (予約一覧's 担当の替えが必要): the change is tried, counted
// and put back, so this counts as 予約一覧, the dashboard and the bell will (teams, a one-person business, a late start).
function newAway(change){
 // Each person away on each time of a booking, with why: a booking counts when someone on it is newly away (or for a new reason).
 const keys=()=>awayBookings().flatMap(x=>x.away.map(y=>[x.b.no,x.t,x.part,y.name,y.kind,y.min||0].join('|')));
 const was=new Set(keys()),keep=JSON.stringify({days:shiftState.days,marks:shiftState.marks||{},usual:shiftState.usual,pattern:shiftState.pattern||{}});
 change();const n=new Set(keys().filter(k=>!was.has(k)).map(k=>k.split('|')[0])).size;
 Object.assign(shiftState,JSON.parse(keep));return n;
}
// Said once, before the change is saved (2026-12-13 本人: 勤怠 does not stop it; the booking is changed on 予約一覧 by hand).
const AWAY_TIP='予約一覧で割り当てた予約がある日を、休み・欠勤にします（遅刻で、予約の始まりに間に合わない時も同じです）。\n保存しても、予約の割り当ては変わりません。\n\n保存すると、管理者の通知（ベル）とダッシュボードの「対応が必要」に「担当の替えが必要」が出ます。\n予約一覧で割り当てを替えると、消えます。';
const okAway=(n,period=false,extra=[])=>!n?Promise.resolve(true):confirmPopup('割り当ての予約があります',[...extra,(period?'この期間':'この日')+'に割り当ての予約が'+n+'件あります。',soloStaff()?'予約一覧で予約日時を変えてください。':'予約一覧で担当を替えてください。'],{go:true,tip:AWAY_TIP});
// 遅刻・当日欠勤・病欠・無断欠勤 (2026-12-13・16 本人): on a day with a shift, up to tomorrow (When I Work: an absence is reported within the
// 24 hours before the shift, or after it). 遅刻 in minutes, 15 at first, up and down by 15, any number typed.
const MARK_TIP='その日の勤怠の様子を記録します。\nシフト（予定）はそのまま残ります。\n\n・遅刻：遅れた時間（分）を入れます。予約一覧の割り当ては、着く時間からになります。\n・当日欠勤：休むと連絡があった日です。\n・病欠：病気で休んだ日です。当日欠勤の回数には入りません。分けない時は「当日欠勤」にします。\n・無断欠勤：連絡がなく来なかった日です。\n\n当日欠勤・病欠・無断欠勤の日は、働いていない日として数えます（出退勤・給与・CSV・集計レポートの人件費）。\n勤務の記録（打刻）がある日は、欠勤にできません。\n\n付けられるのは、今日より前の日と、今日・明日です。\n直した記録は、理由と一緒に履歴に残ります。';
const STEP_MIN=15,MAX_MIN=480;

// The windows over the table closed at once, without asking (an answer was given, or the talk goes on in the chat).
const closeAll=()=>document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.dispatchEvent(new Event('close')));
// The day pressed on the table (2026-12-16 本人「9時から15時とかのマスをタップしました…チャットで相談とか…入力フォームがあって、調整して
// くれませんかみたいなのを、一言入力した上で保存をする」): the shift, a 休暇の申請 waiting answered here too, and a request to move the day.
const ADJUST_TIP='この日のシフトを動かしてほしい時に、ひとこと書いて保存します。\n・本人の通知（ベル）に「シフトの調整のお願い」が出て、個別のチャットにも同じ文が届きます。\n・表のその日は「調整中」になります。\n\nシフトは、ここで直すまで今のままです。\nシフトを直すか、「調整を終える」を押すと、「調整中」は消えます。\n\n先にやり取りしたい時は、左下の「チャットで相談」を押します（書いた文も入ります）。';
function dayDialog(who,date,redraw,today,me,role){
 const now=shiftOf(who,date),usual=baseShift(who,date),own=shiftState.days[dayKey(who,date)],ask=askOn(who,date),wish=own?undefined:wishOf(who,date);
 const work=choice([['on','出勤'],['off','休み']],now?'on':'off');
 const from=timeInput(now?.from||usual?.from||'09:00'),to=timeInput(now?.to||usual?.to||'18:00');
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),times=el('div',{class:'root-setting-row'},fFrom,fTo);
 const list=bookingsOf(who,date);
 // 遅刻・当日欠勤・無断欠勤: shown while the day is 出勤 and not after tomorrow.
 const was=markOf(who,date),tomorrow=ymd(new Date(new Date(today+'T12:00').getTime()+864e5)),markable=date<=tomorrow;
 const mark=choice([['','なし'],...Object.entries(MARK_NAME)],was?.kind||'');mark.setAttribute('aria-label','勤怠の記録');
 const min=el('input',{type:'number',min:'1',max:String(MAX_MIN),step:'1',inputmode:'numeric','aria-label':'遅れた時間（分）'});min.value=String(was?.kind==='late'?was.min:STEP_MIN);
 const bump=n=>{const v=Math.round(Number(min.value))||0,next=n>0?Math.floor(v/STEP_MIN)*STEP_MIN+STEP_MIN:Math.ceil(v/STEP_MIN)*STEP_MIN-STEP_MIN;min.value=String(Math.min(MAX_MIN,Math.max(STEP_MIN,next)));min.dispatchEvent(new Event('input',{bubbles:true}));};
 const minBox=el('div',{class:'rough-shift-min'},button('−',()=>bump(-1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分減らす'}),min,el('span',{text:'分'}),button('＋',()=>bump(1),{class:'rough-side rough-shift-minstep','aria-label':STEP_MIN+'分増やす'}));
 const why=el('textarea',{rows:'2',placeholder:'例：体調不良のため、朝に本人から電話がありました。'});
 const fMark=field('勤怠の記録',mark,600,'',MARK_TIP),fMin=field('遅れた時間',minBox,600),fWhy=field('記録の理由',why,600);
 const markRows=el('div',{class:'rough-shift-markbox'},el('div',{class:'root-setting-row'},fMark,fMin),fWhy);
 const markNow=()=>mark.value?{kind:mark.value,...(mark.value==='late'?{min:Math.round(Number(min.value))}:{})}:null;
 const markChanged=()=>JSON.stringify(markNow())!==JSON.stringify(was);
 const sync=()=>{times.hidden=work.value==='off';markRows.hidden=work.value==='off'||!markable;fMin.hidden=mark.value!=='late';fWhy.hidden=!markChanged();};
 work.addEventListener('change',sync);mark.addEventListener('change',sync);min.addEventListener('input',sync);
 const sub=wish!==undefined?subOf(who,openPeriod().from):null;
 const adj=adjustOn(who,date),can=canAdjust(who,date,today,me),say=el('textarea',{rows:'2',placeholder:'例：この日は人数が足りているので、12日（土）に移れますか？'});
 const answered=()=>{redraw();closeAll();};
 const note=ask?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note is-ask'},'休暇の申請：'+leaveKind(ask)+'　'+askDays(ask)+(ask.note?'（'+ask.note+'）':'')),
   el('span',{class:'rough-shift-acts'},button('取り消し',()=>declineDialog(ask,me,role,answered)),button('承認',()=>approveAsk(ask,me,answered),{class:'primary'})))
  :own?.leave?el('p',{class:'rough-shift-note'},'休暇の申請を承認した休暇です。')
  :wish!==undefined?el('p',{class:'rough-shift-note is-ask'},'シフトの提出：'+(wish?time(wish.from)+'–'+time(wish.to):'休み希望')+(sub?.note?'（'+sub.note+'）':'')):null;
 const history=markEdits(who,date);
 const pay=payLine(who,today,[date],()=>({[date]:work.value==='on'?{from:from.value,to:to.value}:null}));work.addEventListener('change',pay.draw);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)),pay.node,note,
  adj?el('div',{class:'rough-shift-askbox'},el('p',{class:'rough-shift-note'},el('strong',{text:'調整中：'}),adj.text+'　'+adjustBy(adj)),el('span',{class:'rough-shift-acts'},button('調整を終える',()=>{endAdjust(who,date);keepShifts();answered();toast(nameOf(who)+'：'+dayText(date)+'の調整を終えました');},{class:'rough-side'}))):null,
  field('出勤・休み',work,600),times,markRows,can?field('調整のお願い（任意）',say,600,'',ADJUST_TIP):null,
  el('div',{class:'rough-shift-day'},el('h4',{text:'この日の予約'}),list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+'　'+b.service+kind)))):el('p',{text:'この日の予約はありません。'})),
  history.length?el('div',{class:'rough-shift-day'},el('h4',{text:'勤怠の記録の履歴'}),el('ul',{},history.map(e=>el('li',{},el('span',{class:'rough-shift-at',text:stamp(e.t)}),clipText(e.by+'　'+(markText(e.prev)||'なし')+' → '+(markText(e.next)||'なし')+'（'+e.why+'）'))))):null);
 sync();
 const shiftNow=()=>[work.value,from.value,to.value,mark.value,min.value,why.value].join('|'),shiftWas=shiftNow();
 const chat=can?button('チャットで相談',async()=>{if(shiftNow()!==shiftWas&&!await askLeave('シフトの変更を保存せずに、チャットを開きますか？'))return;
  const text=say.value.trim();closeAll();location.hash=adjustHref(dayRef(who,date),who,me,role,text);},{class:'rough-side'}):null;
 roughDialog('シフトを編集',body,{width:480,left:chat,saveLabel:'保存',tip:'この日だけのシフトと、勤怠の記録（遅刻・当日欠勤・病欠・無断欠勤）です。\n毎週・くり返しの形は、表の右の「操作」の「…」から変えます。\n予約一覧で割り当てる時は、この時間に出勤している人だけを選べます。',async onSave(){
  [fTo,fMin,fWhy,fMark].forEach(f=>f.setError(''));
  if(work.value==='on'&&!(from.value&&to.value&&to.value>from.value)){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  const next=work.value==='off'?{off:true,...(own?.leave?{leave:own.leave}:{})}:{from:from.value,to:to.value},same=JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  const marking=work.value==='on'&&markable&&markChanged(),m=marking?markNow():null;
  if(marking&&m?.kind==='late'&&!(m.min>=1&&m.min<=MAX_MIN)){fMin.setError('1〜'+MAX_MIN+'分にしてください。');min.focus();return '入力を確認してください。';}
  if(marking&&m&&m.kind!=='late'&&punchOf(who,date)){fMark.setError('この日は勤務の記録（打刻）があります。来ていた時は「遅刻」にするか、実績で記録を直してください。');mark.focus();return '入力を確認してください。';}
  if(marking&&!why.value.trim()){fWhy.setError('記録の理由を入れてください。');why.focus();return '入力を確認してください。';}
  const text=say.value.trim(),still=JSON.stringify(next.off?null:next)===JSON.stringify(now?{from:now.from,to:now.to}:null);
  if(!marking&&still){if(!text)return 'シフトが変わっていません。';askAdjust(who,date,me,text);redraw();toast(nameOf(who)+'：'+dayText(date)+'の調整のお願いを送りました');return;}
  const k=dayKey(who,date),apply=()=>{if(same)delete shiftState.days[k];else shiftState.days[k]=next;if(marking)(shiftState.marks||={})[k]={...(m||{kind:null})};};
  if(!await okAway(newAway(apply)))return false;
  if(same)delete shiftState.days[k];else shiftState.days[k]=next;
  if(marking)setMark(who,date,m,why.value.trim(),nameOf(me),NOW);
  if(!still)endAdjust(who,date);
  if(text)askAdjust(who,date,me,text);
  keepShifts();redraw();toast(nameOf(who)+'：'+dayText(date)+(marking?'の'+(m?MARK_NAME[m.kind]:'勤怠の記録')+'を'+(m?'保存':'外')+'しました':'のシフトを保存しました'));}});
}
// 初期設定 (the person's default shift; the staff set their own, 管理者権限以上 anyone's). The days off said one of two ways, by
// weekday (each with its hours, as Jobber's and Homebase's working hours by day) or as a run of days on and off from a start
// day (Deputy's set pattern), and set days of the month on top (Connecteam). Kept in rough-staff.js with the usual week.
const PATTERN_TIP='毎週・くり返しのシフトの形です。\nシフトの表と、シフトの提出の最初の形になります。\n\n休みの決め方：\n・曜日で決める：チェックを外した曜日が休みです（1つでも、いくつでも）。\n・勤務と休みのくり返し：「3日働いて1日休む」のように、始める日から順にくり返します。曜日はずれていきます。\n・毎月休む日：毎月の決まった日にち（例：5日と20日）を休みにします。上のどちらとも一緒に使えます。\n\n29日・30日・31日がない月は、その日の休みはありません（Googleカレンダーなどのくり返しと同じ決まりです）。\nこのほかの休みは、表のその日を押して入れます。\n\n予定が決まった期間（シフトの提出の「予定を決める」の後）は、初期設定を変えても変わりません。';
// 設定 › 勤怠管理 「承認が要る」: the staff ask for a change of their own, 管理者 answers it. 管理者's own window: シフトの提出, person by person.
const PATTERN_ASK_TIP='\n\nこの事業所では、初期設定の変更に管理者の承認が要ります。\n「申請」を押すと、管理者の通知（ベル）に出ます。\n承認されるまでは、今の形のままです。返事は、あなたの通知（ベル）に届きます。';
const SUBMITS_TIP='この人が、期間ごとにシフトを提出するかどうかです。\n\n・提出する：締め切りの前に、未提出の知らせが届きます。\n・提出しない：毎週決まった日に働く人などに使います。\n知らせは届かず、予定はいつも初期設定の形で決まります。\n休みたい日は、「休暇を申請」から申請します。';
// The 初期設定 said in a line: the days off, or the run of days, and the days of the month.
function patternText(p,week){
 const off=[1,2,3,4,5,6,0].filter(i=>!week[i]).map(i=>WEEK[i]),month=(p?.monthly||[]).length?'毎月'+p.monthly.join('・')+'日':'';
 return p?.how==='cycle'?[p.on+'勤'+p.off+'休（'+md(p.start)+'から、'+time(p.from)+'–'+time(p.to)+'）',month&&month+'が休み'].filter(Boolean).join('・'):'休み：'+([off.length?off.join('・')+'曜日':'',month].filter(Boolean).join('・')||'なし');
}
// The rows at the foot of the week's table, opened or not, kept on this device.
const FOOT_STORE='sukimakun-shift-foot';
const footOpen=()=>{try{return localStorage.getItem(FOOT_STORE)==='1';}catch{return footNow;}};let footNow=false;
const keepFoot=open=>{footNow=open;try{open?localStorage.setItem(FOOT_STORE,'1'):localStorage.removeItem(FOOT_STORE);}catch{/* kept until reload */}};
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
  if(n?!await okAway(n,true,clash.length?[clashText(clash)+'が休みになります。']:[]):!await confirmPopup('承認の確認',[nameOf(who)+'のシフトの初期設定を、申請の形に変えます。'],{go:true,tip:'予定が決まっていない日から、新しい形になります。\n1日だけ変えた日は、そのままです。'}))return;
  apply();answer('ok');done('承認しました');};
 const decline=()=>{const why=el('textarea',{rows:'3',placeholder:'例：土曜日の人数が足りないため、今の形でお願いします。'});
  const node=roughDialog('初期設定の変更の取り消し',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)})),field('取り消しの理由（任意）',why,600)),{width:480,quietOnTop:true,saveLabel:'取り消す',tip:'初期設定の変更の申請を断ります。\nシフトの初期設定は今のままです。\n\n書いた理由は、申請した人の通知（ベル）に届きます。',onSave(){answer('no',{why:why.value.trim()});setTimeout(()=>done('取り消しました'),0);}});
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
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),from,el('span',{text:'〜'}),to)};});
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
   if(!await confirmPopup('取り下げの確認',['シフトの初期設定の変更の申請を取り下げます。']))return;
   Object.assign(ask,{state:'drop',at:NOW});keepShifts();closeAll();redraw();toast('初期設定の変更の申請を取り下げました');}))):null,
  last?.state==='no'?el('p',{class:'rough-shift-note',text:'前の申請は取り消されました（'+last.by+'・'+stamp(last.at)+'）'+(last.why?'：'+last.why:'')}):null,
  turns?el('div',{class:'root-setting-row'},field('休みの決め方',how,600),field('シフトの提出',turns,600,'',SUBMITS_TIP)):field('休みの決め方',how,600),fWeek,cycleBox,fMonth,preview);
 body.addEventListener('change',sync);body.addEventListener('input',sync);sync();
 roughDialog('シフトの初期設定',body,{width:600,saveLabel:asking?'申請':'初期設定を保存',tip:PATTERN_TIP+(asking?PATTERN_ASK_TIP:''),async onSave(){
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
  if(admin&&!await okAway(newAway(apply),true,clash.length?[list+'が休みになります。']:[]))return false;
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
  return {d,def,work,from,to,node:el('div',{class:'rough-shift-subrow'},el('span',{class:'rough-shift-subday',text:head(d)}),work,from,dash,to)};});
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
 roughDialog('休暇を申請',el('div',{class:'rough-form'},fKind,el('div',{class:'root-setting-row'},fFrom,fTo),fNote),{width:480,saveLabel:'申請',tip:'有給休暇や長い休暇を申請します。\nふだんの休みは、シフトの提出と初期設定で決まるので、申請はいりません。\n\n管理者が承認すると、その日は休暇になります。\n承認されるまでは、今のシフトのままです。\n\n調整中の間は、上のタブの「提出・休暇」から取り下げられます。\n1日だけの時は、最初の日と最後の日に同じ日を入れます。'+(submitOn()&&submits(me)?'\n\nシフトの提出をしている期間（まだ予定が決まっていない期間）の休みは、ここではなく「シフトの提出」で休み希望にします。':''),onSave(){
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
async function approveAsk(a,me,redraw){
 const days=askWork(a),off=()=>{for(const d of days)shiftState.days[dayKey(a.who,d)]={off:true,leave:a.id};},n=newAway(off);
 if(!await confirmPopup('承認の確認',[nameOf(a.who)+'の'+askDays(a)+'を'+leaveKind(a)+'にします（勤務の日'+days.length+'日分）。',...(n?['この期間に割り当ての予約が'+n+'件あります。',soloStaff()?'予約一覧で予約日時を変えてください。':'予約一覧で担当を替えてください。']:[])],
  {go:true,tip:'承認すると、勤務の日が休暇になります。\n予約一覧の割り当ての候補から、その日は外れます。\n\n割り当ての予約がある時は、管理者の通知（ベル）とダッシュボードの「対応が必要」に「担当の替えが必要」が出ます。\n予約一覧で割り当てを替えると、消えます。\n\n戻す時は、表のその日を押して「出勤」にします。'}))return;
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
 const node=roughDialog('休暇の申請の取り消し',body,{width:480,left:chat,quietOnTop:true,saveLabel:'取り消す',tip:DECLINE_TIP,onSave(){
  Object.assign(a,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,why:why.value.trim(),seen:false});keepShifts();redraw();
  toast(nameOf(a.who)+'：'+askDays(a)+'の休暇の申請を取り消しました');}});
 node.querySelector('footer button.primary').replaceChildren('取り消す');
}
async function dropAsk(a,redraw){
 if(!await confirmPopup('取り下げの確認',[askDays(a)+'の休暇の申請を取り下げます。','もう一度休む時は、申請し直します。']))return;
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
  const r={kind,from,to,orig:x,node:null};r.node=el('div',{class:'rough-shift-part'},kind,from,el('span',{text:'〜'}),to,
   button('×',()=>{rows.splice(rows.indexOf(r),1);r.node.remove();},{class:'rough-icon-button','aria-label':'この行を外す',title:'この行を外す'}));
  rows.push(r);list.append(r.node);return r;};
 (parts||[]).forEach(add);
 const more=button('＋ 追加',()=>add(null).kind.focus(),{class:'rough-side rough-shift-addpart'});
 const valueOf=r=>{const v=r.kind.value,job=v.startsWith('job:'),k=job?'job':v,o=r.orig&&keyOf(r.orig)===v?r.orig:null;
  return {kind:k,from:r.from.value,to:r.to.value,...(job?{no:v.slice(4),rate:o?.rate??hourlyCostOn(who,date)}:{name:o?.name||kindLabel(k)})};};
 return {node:el('div',{},list,more),value:()=>rows.map(valueOf).sort((a,b)=>a.from.localeCompare(b.from)),first:()=>rows[0]};
}
const MISSED_TIP='打刻なし：シフトがあるのに、出勤の打刻がない日です（今日は、シフトの始まる時刻を過ぎてから出ます）。\n・働いていた時：本人に確かめて、開始・終了と理由を入れて「保存」を押します。\n・来なかった時：左下の「欠勤にする」を押し、当日欠勤（連絡あり）・病欠・無断欠勤（連絡なし）のどれかを記録します。';
const punchTip=()=>'勤務の記録は、打刻の誤りを正す時だけ直します。\n前の記録・直した人・日時・理由は、履歴に残ります。\n勤務の記録は消せません。\n\n・承認済みの記録：管理者が直せます（承認済みのままです）。\n・支払い済みの記録：直すと、承認と支払い済みが外れます。\nもう一度承認して、支払い済みにしてください。\n\n時間の種類：\n・'+PART_KINDS.filter(([k])=>k!==UNPAID_KIND).map(([,l])=>l).join('・')+'：働いた時間に入ります。\n・'+kindLabel(UNPAID_KIND)+'：払わない時間です。働いた時間と金額に入りません。\n・作業（受付番号）：その予約の作業時間にも入ります（予約の作業時間のタイマー）。\n・どれにも入らない時間は「勤務」です。\n・時間の種類は、設定の「勤怠管理」で足せます。\n\nオーストラリアでは、勤務の記録を'+KEEP_YEARS+'年残す決まりです（労働の役所 Fair Work）。\nスタッフを削除しても、記録は残ります。';
function punchDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date),ask=fixAskOn(who,date);
 const from=timeInput(ask?.from||p?.from||s?.from||'09:00'),to=timeInput(ask?ask.to:p?p.to:s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：勤務終了を押し忘れたため、本人に確かめて直しました。'});
 if(ask)why.value='打刻の修正の申請：'+ask.why;
 const fFrom=field('開始',from,600),fTo=field('終了',to,600),parts=partsEditor(p?.parts,()=>from.value,who,date),fParts=field('時間の種類',parts.node,600),fWhy=field('直す理由',why,600);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),lockNote(p),
  ask?el('p',{class:'rough-shift-fixask'},el('strong',{text:'打刻の修正の申請（'+stamp(ask.t)+'）'}),el('span',{text:'申請の時間：'+time(ask.from)+'–'+time(ask.to)}),el('span',{text:'理由：'+ask.why})):null,
  el('div',{class:'root-setting-row'},fFrom,fTo),fParts,fWhy,kioskBox(p,who,date),historyBox(p?.edits||[]));
 // The request declined (取り消す, the word of 休暇の申請 too): the record stays as it was; the reason goes back to the person.
 const decline=ask?button('申請を取り消す',async()=>{if(!await confirmPopup('打刻の修正の申請の取り消し',[nameOf(who)+'さんの、'+dayText(date)+'の打刻の修正の申請を取り消します。','勤務の記録は、今のままです。'],{go:true}))return;
  Object.assign(ask,{state:'no',by:nameOf(me),byId:idOf(me),at:NOW,seen:false});keepShifts();node.dispatchEvent(new Event('close'));redraw();toast(nameOf(who)+'：打刻の修正の申請を取り消しました');},{class:'rough-side'}):null;
 // 打刻なし (a shift, no clock-in): add the times the person worked, or record the day as 当日欠勤・病欠・無断欠勤 (When I Work:
 // Create time entry or Report Absence; Homebase: Add hours as scheduled or a no-show).
 const missed=!p&&!!s&&!markOf(who,date)&&date<=today;
 const absentBtn=missed?button('欠勤にする',()=>{node.dispatchEvent(new Event('close'));dayDialog(who,date,redraw,today,me);},{class:'rough-side'}):null;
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
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),el('div',{class:'root-setting-row'},fFrom,fTo),fWhy);
 const drop=ask?button('申請を取り下げる',async()=>{if(!await confirmPopup('申請の取り下げ',[dayText(date)+'の打刻の修正の申請を取り下げます。'],{go:true}))return;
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

// 承認と締め: the pay period (週・2週・月). Fortnights count from a Monday (the sample's; in production the company's
// first pay day), so every fortnight is the same two weeks. 月 is the pay period of 給与の締め日 (設定 › 勤怠管理; 10日締め:
// 11日〜翌月10日).
const PERIODS=[['week','週'],['fortnight','2週'],['month','月']];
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
const PAY_TIP='給与の締めの期間（締め日は、会社が設定で決めています）の出勤です。\n\n・出勤：今日までに勤務の記録がある日です（勤務中の今日も入ります）。\n・予定：これから入っているシフトの日です（まだ始めていない今日も入ります）。\n・合わせて：出勤と予定を足した日数です。\n\n働いた時間に、休憩（払わない時間）は入りません。';
// The pay period line of a shift form, worked out again as the form changes (read: the days the form holds now).
function payLine(who,today,dates,read){
 const box=el('div',{class:'rough-shift-paysum is-form'});
 const draw=()=>{const over=read(),ats=[...new Set(dates.map(d=>payPeriodOf(d)[0]))];
  box.replaceChildren(el('div',{},ats.map(at=>el('p',{},payText(payCount(who,today,at,over),false)))),infoTip(PAY_TIP,'締めの期間の説明'));};
 draw();return {node:box,draw};
}
const FORTNIGHT_FROM='2026-01-05';
function periodOf(kind,base){
 if(kind==='month'){const [a,b]=payPeriodOf(ymd(base));return [new Date(a+'T12:00'),new Date(b+'T12:00')];}
 const a=mondayOf(base);
 if(kind==='fortnight'&&Math.round((a-new Date(FORTNIGHT_FROM+'T12:00'))/(7*864e5))%2)a.setDate(a.getDate()-7);
 const b=new Date(a);b.setDate(b.getDate()+(kind==='fortnight'?13:6));return [a,b];
}
// One person's part of each tip on the dates ('YYYY-MM-DD'), up to today (tips are kept by name): kind 'company' (渡す額) or
// 'own' (本人の申告), as tipPayouts gives them.
const tipsFor=(who,dates,today)=>{const name=nameOf(who),to=dates.at(-1)<today?dates.at(-1):today;return dates[0]>to?[]:tipPayouts(dates[0],to).filter(x=>x.who===name);};
const tipSum=(list,kind)=>list.reduce((n,x)=>n+(x.kind===kind?x.sum:0),0);
const money2=n=>(Math.round(n*100)/100).toFixed(2);
// The 休暇 (approved leave) on a day: {kind, hours}, hours being the shift the person would have worked (the 初期設定), for the
// payroll software to pay the leave by (Deputy sends approved leave to the payroll the same way). null when none.
const leaveOn=(who,d)=>{const own=shiftState.days[dayKey(who,d)];if(!own?.leave)return null;const a=askById(own.leave),s=baseShift(who,d);
 return {kind:a?leaveKind(a):'休暇',hours:s?(toMin(s.to)-toMin(s.from))/60:null};};
// One person's period: the finished records up to today, their hours, the 休暇 in it, and where they are.
function sheetOf(who,dates,today){
 const tips=tipsFor(who,dates,today);
 const r={who,days:0,mins:0,brk:0,leave:dates.filter(d=>leaveOn(who,d)).length,wait:0,ok:0,paid:0,open:0,tipPay:tipSum(tips,'company'),tipOwn:tipSum(tips,'own'),tipDue:tips.filter(x=>x.kind==='company'&&!x.paid).length};
 for(const d of dates){if(d>today)break;const p=punchOf(who,d);if(!p)continue;if(!p.to){r.open++;continue;}
  const m=paidMinutes(p);r.days++;r.mins+=m;r.brk+=breakMinutes(p);
  if(p.paid)r.paid++;else if(p.ok)r.ok++;else r.wait++;}
 return r;
}
const STATE_OF=r=>r.wait?['未承認','orange']:r.ok?['承認済み','green']:r.paid?['支払い済み','grey']:r.open?['勤務中','grey']:r.tipDue?['チップのみ','grey']:['勤務なし','grey'];
const csvCell=v=>{const s=String(v??''),t=/^[=+@\-\t\r]/.test(s)?"'"+s:s;return /[",\n\r]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;};
// CSV for the payroll or accounting software (Jobber's Timesheets report): one line per piece of a day, each with its time type.
// Hours only, no pay: the wages, tax, super and overtime are worked out in the payroll software (Jobber doesn't process payroll).
// 勤怠の記録 and its reason at the end (Tanda's Shift Report: No Show and No Show Reason; https://help.workforce.com/en/articles/16051364-no-shows-feature ):
// 遅刻 on each line of the day; a day of 当日欠勤・病欠・無断欠勤 one line of 0 hours and 0 pay (not worked).
const markWhy=(who,d)=>markEdits(who,d).at(-1)?.why||'';
function exportCsv(list,dates,today,range){
 const heads=['スタッフ番号','スタッフ','日付','種類','開始','終了','時間','チップの額','状態','受付番号','受け取り方法','勤怠の記録','記録の理由'],lines=[heads];
 for(const who of list)for(const d of dates){if(d>today&&!leaveOn(who,d))continue;const p=punchOf(who,d),mk=shiftOf(who,d)?markOf(who,d):null,mkCells=mk?[markText(mk).replace(/^欠勤$/,'当日欠勤'),markWhy(who,d)]:['',''];
  const lv=leaveOn(who,d);if(lv){lines.push([idOf(who),nameOf(who),d,'休暇（'+lv.kind+'）','','',lv.hours==null?'':lv.hours.toFixed(2),'','承認済み','','','','']);continue;}
  if(!p&&mk&&mk.kind!=='late'){lines.push([idOf(who),nameOf(who),d,'勤務なし','','','0.00','','','','',...mkCells]);continue;}
  if(!p?.to)continue;
  const st=p.paid?'支払い済み':p.ok?'承認済み':'未承認';
  for(const x of piecesOf(p)){const m=toMin(x.to)-toMin(x.from),unpaid=x.kind===UNPAID_KIND;
   lines.push([idOf(who),nameOf(who),d,(x.kind==='job'?JOB_KIND:pieceName(x))+(unpaid?'（払わない）':''),x.from,x.to,(m/60).toFixed(2),'',st,x.kind==='job'?x.no:'','',...mkCells]);}}
 // The tips after the hours, one line for each person's part: 渡す額 (the company's, paid with the wages) apart from
 // 本人の受け取り・申告 (taken by the person themself; not paid by the company, for the payroll's papers).
 for(const who of list)for(const x of tipsFor(who,dates,today))lines.push([idOf(who),nameOf(who),x.day,x.kind==='own'?'チップ（本人の受け取り・申告）':'チップ（渡す額）','','','',money2(x.sum),x.kind==='own'?'申告':x.paid?'支払い済み':'未払い',x.no,x.how,'','']);
 if(lines.length<2){toast('この期間に、書き出す勤務の記録はありません');return;}
 const blob=new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
 const a=documentLink(el('a',{download:'勤怠_'+range[0]+'_'+range[1]+'.csv'}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast((lines.length-1)+'行をCSVに書き出しました');
}
const whoText=list=>list.length===1?nameOf(list[0]):nameOf(list[0])+'ほか'+(list.length-1)+'人';

// 記録の一覧's 確認 choice (作業時間の記録's 確認条件: Stale, Zero-duration, Needs review).
const CHECKS=[['','すべての記録'],['need','確認が必要な記録（すべて）'],['stale','16時間を超えて勤務中'],['zero','0分の記録'],['ask','打刻の修正の申請中']];

export function roughShiftView(name='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin';
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 // list: the list on the 申請 page (wait・ok・no・missing). find: the name searched, kept while the tabs change. mark: the ask
 // opened from its card (社内チャット), its row marked.
 let periodView=role==='company_admin'?'week':'pay',payAt=ymd(new Date(NOW)),doneView='week',kindF='',checkF='',monday=mondayOf(NOW),mode='plan',period='week',base=new Date(NOW),pick='',list='wait',find='',mark='',markDay='',yearAt=new Date(NOW).getFullYear(),yearKind='late';const picked=new Set();
 const label=el('span'),grid=el('div',{class:'rough-shift-grid'}),bar=el('div',{class:'rough-shift-bar'}),tools=el('div',{class:'rough-shift-tools'});
 // Row 1 in three parts, so that typing in the search is never cut by drawing again; under the table, マスの見方.
 const ctl=el('div',{class:'rough-shift-ctl'}),rowEnd=el('div',{class:'rough-shift-end'}),foot=el('div',{class:'rough-shift-foot'});
 // The numbers of the week shown (2026-12-13 本人「KPIカードみたいな…タップしたら、その次のページで、その詳細」): the
 // dashboard's cards, each opening its list on the 申請 page.
 const kpis=el('div',{class:'dashboard-kpis rough-dash-kpis rough-shift-kpis'});
 // What a card's short word stands for (its title).
 const CARD_FULL={late:'遅刻',absent:'当日欠勤',noshow:'無断欠勤',wait:'休暇の申請が調整中',ok:'休暇の申請が承認済み',no:'休暇の申請が取り消し',missing:'シフトが未提出'};
 const COUNT_TIP='遅刻・当日欠勤・無断欠勤の回数です。\n・シフト、提出・休暇のタブ：表示している期間の全部の日を数えます。明日より後に付けた遅刻・欠勤も、予定として入ります。\n・出退勤のタブ：今日までの日だけを数えます。\n\n表の「遅刻」「当欠」「無欠」の列も、同じ数え方です。\n承認した休暇と「病欠」は数えません。集計レポートの「勤怠」と同じ数え方です。';
 // Beside the page's name, so the three cards under it stay side by side with no gap (2026-12-16 本人).
 const headTip=infoTip(COUNT_TIP,'勤怠の数え方');headTip.classList.add('rough-head-tip');
 // 名前で検索: the same box as 予約一覧's, rows narrowed as one types (Deputy's schedule has a name search). 管理者 only (the
 // others see their own row), and not for a one-person business. Kept in the page, so typing keeps the cursor.
 const search=el('input',{type:'search',placeholder:'名前で検索','aria-label':'スタッフの名前で検索',autocomplete:'off'});
 search.addEventListener('input',()=>{find=search.value;picked.clear();paint();});
 // The shown period opens a month to pick a day from, as on 予約スケジュール (rough-day-picker.js, the same part). By week, the 7 days from the day
 // pressed (2026-12-15 本人「9を押したら…勝手に調整される…だったらクリックさせんなよ」), ‹ › 7 days on from there, 今日 back
 // to the week from Monday; by 月度 (and on 締め, a pay period) the period that holds it. onScreen: the days now shown, shaded.
 let onScreen=[];
 const rangeBtn=periodButton(label,()=>pickDay({at:new Date((long()?onScreen.at(-1):onScreen[0]||ymd(new Date(NOW)))+'T12:00'),today:ymd(new Date(NOW)),back:rangeBtn,
  isShown:d=>onScreen.includes(ymd(d)),
  pick:d=>{if(mode==='close'){picked.clear();base=d;}else if(long())payAt=ymd(d);else{monday=new Date(d);monday.setHours(12,0,0,0);}mark=markDay='';paint();}}));
 const legend=el('div',{class:'rough-shift-legend',role:'list','aria-label':'マスの見方'});
 // 記録の一覧 (出退勤): the time types and the records to look at, as 作業時間の記録 had (種類・確認条件).
 const kindSel=el('select',{'aria-label':'時間の種類'}),checkSel=el('select',{'aria-label':'確認'});
 kindSel.addEventListener('change',()=>{kindF=kindSel.value;paint();});checkSel.addEventListener('change',()=>{checkF=checkSel.value;paint();});
 const filters=el('div',{class:'filters rough-shift-filters',role:'search','aria-label':'勤務の記録を絞り込む'},kindSel,checkSel,tools);
 const findBox=searchBox(search);bar.append(ctl,findBox,rowEnd);
 const hits=who=>{const q=find.trim().toLowerCase();return !q||nameOf(who).toLowerCase().includes(q);};
 // 週 or 月度 (シフト・出退勤): the pay period of 給与の締め日, every day of it in one table, with each person's days and
 // hours of it (2026-12-15 本人「締め日内で、今自分が何日出勤しているかっていうのがわかる」).
 const long=()=>periodView==='pay'&&(mode==='plan'||mode==='done');
 // 年 (シフト only): one number a month for everyone, chosen with the cards above.
 const yearly=()=>mode==='plan'&&periodView==='year';
 const nextTo=(ends,n)=>{const d=new Date(ends[n>0?1:0]+'T12:00');d.setDate(d.getDate()+n);return d;};
 const move=n=>{if(mode==='close'){picked.clear();if(n===0)base=new Date(NOW);else if(period==='month')base=nextTo(periodOf('month',base).map(ymd),n);else base.setDate(base.getDate()+n*(period==='week'?7:14));}
  else if(yearly())yearAt=n===0?new Date(NOW).getFullYear():yearAt+n;
  else if(long())payAt=n===0?ymd(new Date(NOW)):ymd(nextTo(payPeriodOf(payAt),n));
  else if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);mark=markDay='';paint();};
 // 予定 (the shifts), 実績 (勤務開始・勤務終了 pressed on the dashboard), チップ, 申請 (休暇の申請 and シフトの提出), or 承認と締め
 // (管理者 only), one at a time.
 const tabs=switchGroup;
 // Staff other than 管理者 see only their own row and cannot change it.
 function paint(){
  const today=ymd(new Date(NOW)),solo=soloStaff();
  if(solo&&mode==='asks')mode='plan';
  const close=admin&&mode==='close',o=submitOn()&&(admin||submits(name))?openPeriod(today):null;
  if(list==='missing'&&!o)list='wait';
  node.className='dashboard-content rough-tool rough-shift is-cards is-'+mode+(admin&&!solo?' is-lined':'')+(yearly()?' is-year':'');
  const modes=tabs([['plan','シフト'],['done','出退勤'],['tips','チップ'],...(solo?[]:[['asks','提出・休暇']]),...(admin?[['close','締め']]:[])],mode,v=>{mode=v;if(periodView==='year'&&mode!=='plan')periodView='pay';picked.clear();mark='';paint();},'表示');
  // 週・月度: in the bar, after the tabs, in the same place for everyone; on 出退勤 also 一覧, the records one by one.
  const spans=mode==='plan'||mode==='done'?tabs([['week','週'],['pay','月度'],...(mode==='done'?[['list','一覧']]:[['year','年']])],mode==='done'&&doneView==='list'?'list':periodView,
   v=>{if(v==='list')doneView='list';else{doneView='week';if(v==='year'&&periodView!=='year')yearAt=Number(onScreen.at(-1).slice(0,4));periodView=v;}mark=markDay='';paint();},'期間'):null;
  const kinds=close?tabs(PERIODS,period,v=>{period=v;picked.clear();paint();},'期間'):spans;
  const listing=mode==='done'&&doneView==='list';
  // The person's own steps (担当スタッフ): ask for days off, and hand in the next period, at the end of the row.
  const own=!admin&&!solo&&(mode==='plan'||mode==='asks')?[button([icon('plus'),' 休暇を申請'],()=>askDialog(name,today,paint),{class:'primary rough-shift-own'}),
   ...(o?[button([icon('paper-plane'),' '+(subOf(name,o.from)?'提出を直す':'シフトを提出')],()=>submitDialog(name,o,name,today,paint),{class:'primary'})]:[])]:[];
  // ‹ 今日 › as on 予約スケジュール: the same buttons in the same place, after the switches.
  ctl.replaceChildren(modes,...(kinds?[kinds]:[]),el('span',{class:'rough-shift-steps'},...stepButtons(move,yearly()?'今年':'今日')),rangeBtn);rangeBtn.disabled=yearly();rowEnd.replaceChildren(...own);
  if(yearly()){kpis.hidden=false;headTip.hidden=true;filters.hidden=true;tools.replaceChildren();findBox.hidden=!admin||solo;label.textContent=yearAt+'年';return paintYear(today);}
  const days=long()?datesIn(...payPeriodOf(payAt)):[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);});
  onScreen=days;
  kpis.replaceChildren(...(['plan','done','asks'].includes(mode)&&!solo?cards(days,today,o):[]));
  kpis.hidden=listing||!kpis.childElementCount;headTip.hidden=kpis.hidden;
  findBox.hidden=!admin||solo;
  legend.replaceChildren(...((mode==='plan'||mode==='done')&&!listing?legendOf():[]));
  filters.hidden=!listing&&!['tips','close'].includes(mode);kindSel.hidden=checkSel.hidden=!listing;
  if(listing){kindSel.replaceChildren(...[['','すべての時間の種類'],['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS].map(([v,l])=>el('option',{value:v},l)));kindSel.value=kindF;if(kindSel.value!==kindF)kindF=kindSel.value='';
   checkSel.replaceChildren(...CHECKS.map(([v,l])=>el('option',{value:v},l)));checkSel.value=checkF;}
  foot.replaceChildren(...(legend.childElementCount?[legend]:[]));
  if(close)return paintClose(today);
  tools.replaceChildren();
  // Short (「12/7〜12/13」, a 月度 too), so it stands in one card's width; the table's head shows each day's weekday.
  label.textContent=periodShort({from:days[0],to:days.at(-1)});
  if(mode==='tips')return paintTips(days,today);
  if(mode==='asks')return paintRequests(days,today,o);
  if(listing)return paintRecords(days,today);
  paintWeek(days,today);
 }
 // The numbers above the table, in the same place on シフト・出退勤・提出・休暇 (2026-12-15 本人「その週ごとの遅刻とか、遅刻が何人
 // とかさ、無断欠勤が何人とかさ」), in two sets with the days they count beside the set's name:
 // 勤怠: 遅刻・当日欠勤・無断欠勤 of the days shown, the people and the times (Connecteam's Attendance puts the count of the people
 // late at the top; Deputy's Attendance and absence report its numbers above the people), counted by trendOf as the columns are.
 // Pressed (管理者権限以上), the table shows only those people (2026-12-15 本人「その一覧自体が、それだけをピックアップした内容で
 // 表示される…遅刻が1だったら、その1人だけを表示」), every card the same: 遅刻・当日欠勤・無断欠勤 the people with one in the days
 // counted, 調整中・承認・取り消し the people with such an ask in the days shown, 未提出 the people not handed in. A card counts
 // people, so its number is the rows left. Pressed again (or another card), the others come back. On 提出・休暇 the 休暇 and
 // 提出 cards pick the list there, as before. 担当スタッフ: their own numbers, the 休暇 and 提出 cards opening the lists.
 // The groups' heads count the people shown; the counts and hours at the bottom stay the whole team's, as 目標人数 is about
 // everyone working that day.
 // 休暇の申請: the asks of the days shown by state; シフトの提出: the people who have not handed in the period open now.
 // A card at 0 keeps its place.
 // What 勤怠 counts: シフト (and 提出・休暇) every day shown, the marks set for days to come as planned; 出退勤, what happened,
 // so only the days up to today (a 遅刻 told for tomorrow is not on today's record).
 const countTo=(to,today)=>mode==='done'&&to>today?today:to;
 // The people a card picks (ids), the one list the card's number and the table read, so the two always agree.
 const ATT_KINDS=['late','absent','noshow'],ASK_KINDS=['wait','ok','no'];
 function pickedOf(k,days,today,o){
  const from=days[0],to=days.at(-1);
  if(ATT_KINDS.includes(k))return new Set(trendAll(from,countTo(to,today)).filter(t=>t[k]>0).map(t=>idOf(t.who)));
  if(ASK_KINDS.includes(k))return new Set(asks().filter(a=>a.state===k&&a.from<=to&&from<=a.to).map(a=>idOf(a.who)));
  if(k==='missing'&&o)return new Set(missing(o.from,today).map(idOf));
  return new Set();
 }
 function cards(days,today,o){
  const from=days[0],to=days.at(-1),week=periodShort({from,to}),upTo=countTo(to,today);
  const mine=trendOf(name,from,upTo),people=k=>pickedOf(k,days,today,o).size+'人';
  const num=(v,hot)=>el('strong',{class:hot?'is-hot':''},v);
  // 管理者権限以上: a card picks its people on シフト・出退勤 (on 提出・休暇, the 勤怠 cards go to シフト; the others pick the list).
  const press=(k,inList)=>{if(mode==='asks'&&inList){list=k;mark='';}else{if(mode==='asks')mode='plan';pick=pick===k?'':k;}paint();};
  const onOf=(k,inList)=>mode==='asks'?inList&&list===k:pick===k;
  const card=(k,l,v,hot,inList)=>{const on=admin&&onOf(k,inList),cls='dashboard-kpi rough-dash-kpi rough-shift-kpi is-'+k+(on?' is-on':''),inner=[el('small',{text:l}),num(v,hot)];
   if(admin)return button(inner,()=>press(k,inList),{class:cls,'aria-pressed':String(on),title:on?'全員を表示':CARD_FULL[k]+'の人だけを表示'});
   return inList?button(inner,()=>{mode='asks';list=k;mark='';paint();},{class:cls,'aria-pressed':String(mode==='asks'&&list===k)}):el('div',{class:cls},inner);};
  const attCards=[['late','遅刻'],['absent','当欠'],['noshow','無欠']].map(([k,l])=>admin?card(k,l,people(k),pickedOf(k,days,today,o).size>0,false):card(k,l,mine[k]+'回',mine[k]>0,false));
  const shown=asks().filter(a=>a.from<=to&&from<=a.to&&(admin||a.who===idOf(name))),n=st=>admin?people(st):shown.filter(a=>a.state===st).length+'件';
  const askCard=(k,l,v)=>card(k,l,v,false,true);
  // Seven cards of one width (ui/rough-frame.css), so their words are short; the whole of each is in its title (CARD_FULL).
  const set=(t,span,cs)=>el('div',{class:'rough-shift-kpiset',role:'group','aria-label':t+'（'+span+'）',style:'--n:'+cs.length},cs);
  // シフトの提出 counts the period open now (not the days shown), so it is a set of its own.
  return [set('勤怠',upTo<to&&from<=upTo?periodShort({from,to:upTo}):week,attCards),set('休暇の申請',week,[askCard('wait','休暇 調整中',n('wait')),askCard('ok','承認済み',n('ok')),askCard('no','取り消し',n('no'))]),
   ...(o?[set('シフトの提出',periodShort(o),[admin?askCard('missing','シフト未提出',missing(o.from,today).length+'人'):askCard('missing','シフト',subOf(name,o.from)?'提出済み':'未提出')])]:[])];
 }
 // マスの見方 (2026-12-15 本人「名称がわからないのと、アイコンも変なのと、色のバランスの悪い」): one mark for every word, the same
 // size at the same height, its colour by meaning: 赤 無断欠勤 (the heaviest; Deputy's Absent, When I Work's No Show), オレンジ
 // 当日欠勤, 黄 遅刻・打刻なし (late; When I Work's Late and Missed Clock In, Connecteam's yellow clock), 青 申請中 (an answer
 // waited for), 灰 休暇・病欠 (no look needed, the word says which) and changed by hand, 緑✓ 承認済み. A day off is the empty box, so it has no mark.
 function legendOf(){
  const items=mode==='done'?[['missing','打刻なし'],['absent','当日欠勤'],['leave','病欠'],['noshow','無断欠勤'],['ask','修正の申請中'],['fixed','修正した記録'],['approved','承認済み'],['paid','支払い済み']]
   :[['leave','休暇・病欠'],['ask','調整中'],['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤'],['changed','この日だけ変更'],...(submitOn()?[['draft','確定前']]:[])];
  return items.map(([c,t])=>el('span',{class:'rough-shift-legenditem',role:'listitem'},el('span',{class:'rough-shift-mark is-'+c,'aria-hidden':'true'}),t));
 }
 // What one person's day shows (予定 or 実績), the same in every look: its state, words and what pressing it opens.
 function dayModel(who,date,today){
  if(mode==='done'){const p=punchOf(who,date),s=shiftOf(who,date),mk=s?markOf(who,date):null,gone=!p&&mk&&mk.kind!=='late'&&date<=today;
   const fx=fixAskOn(who,date),own=idOf(who)===idOf(name);
   // 打刻なし: a shift and no clock-in, once its start has passed (When I Work shows Missed Clock In from the shift's start,
   // https://help.wheniwork.com/articles/attendance-notices-computer ); before it, the person is only not there yet.
   const missed=!p&&!gone&&!!s&&(date<today||date===today&&nowHM()>=s.from);
   const state=fx?'ask':p?(p.to?'work':'open'):gone?mk.kind:missed?'missing':'none',text=fx?'申請中':p?span(p):gone?markText(mk):missed?'打刻なし':'—';
   return {who,date,state,text,from:p?.from,to:p?(p.to||(date===today?hm(NOW).padStart(5,'0'):p.from)):null,plan:s,fixed:!!p?.edits?.some(e=>!e.kind),ok:!!p?.ok,paid:!!p?.paid,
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
  return {who,date,state,text,under,from:lateFrom||s?.from,to:s?.to,books,changed:!!own,draft,closed:!!shut,
   aria:nameOf(who)+' '+dayText(date)+'：'+(s?time(s.from)+'–'+time(s.to)+(mk?'（'+(mk.kind==='late'?'遅刻'+mk.min+'分':MARK_NAME[mk.kind])+'）':'')+(adj||ask?'（調整中）':''):own?.leave?'休暇':wish===null?'休み希望':'休み')+(draft?(wish===undefined?'（まだ決まっていません）':'（提出した希望）'):''),open:admin?()=>dayDialog(who,date,paint,today,name,role):adj&&idOf(who)===idOf(name)?()=>adjustDialog(adjustKey(who,date),name,role):null};
 }
 const CELL_CLASS={work:'',ask:' is-ask',late:' is-late',absent:' is-absent',sick:' is-off is-leave',noshow:' is-absent is-noshow',leave:' is-off is-leave',off:' is-off',open:'',missing:' is-missing',none:' is-off'};
 const cellClass=m=>'rough-shift-cell'+CELL_CLASS[m.state]+(m.closed?' is-closed':'')+(m.changed?' is-changed':'')+(m.fixed?' is-fixed':'')+(m.draft?' is-draft':'')+(m.under?' is-two':'')+(m.paid?' is-paid':m.ok?' is-approved':'');
 // 予定 of a day not decided yet (シフトの提出): what the person handed in, else their 初期設定 (shiftOf). The day's own change first.
 const shownShift=plannedShift;
 // A day as a pressable box (管理者) or as text (the others); inner: what goes inside (default: the words).
 const dayBox=(m,box,inner=m.under?[el('span',{class:'rough-shift-when',text:m.text}),el('span',{class:'rough-shift-under',text:m.under})]:null)=>{const cls=box+(/^\d\d:\d\d–\d\d:\d\d$/.test(m.text)?' is-long':'');return m.open?button(inner||m.text,m.open,{class:cls,'aria-label':m.aria}):el('span',{class:cls+' is-view','aria-label':m.aria},inner||m.text);};
 const nameLine=who=>el('span',{class:'rough-shift-nameline'},clipText(nameOf(who)),muted(who));
 const face=(who,gone,under=null)=>el('div',{class:'rough-shift-name'},el('span',{class:'rough-shift-face'},listFace(nameOf(who))),under?el('span',{class:'rough-shift-namecol'},nameLine(who),under):nameLine(who),
  ...(gone?[el('span',{class:'rough-shift-tag',text:'削除済み'})]:[]));
 // The grey gear (a phone's settings gear, 2026-12-13 本人): the person's 初期設定.
 // No. (rough-staff.js: the order registered, counted again when someone is removed); a removed person has none.
 // Only on the lists of everyone (管理者, and not a one-person business): the others see their own row alone.
 const numbered=()=>admin&&!soloStaff();
 const noCell=who=>numbered()?el('td',{class:'rough-shift-no',text:String(staffNo(who)??'—')}):null;
 const noHead=()=>numbered()?el('th',{scope:'col',class:'rough-shift-no',text:'No.'}):null;
 const NONE='該当するスタッフはいません。';
 const noneRow=n=>el('tr',{},el('td',{colspan:String(n),class:'rough-bk-linesempty',text:NONE}));
 // 操作 (the row's end), as on 予約一覧 and 顧客名簿 (2026-12-15 本人「設定のところを他のセクションと同じように操作に揃えて」):
 // the 「…」 opens the row's menu (openMenu, the same one); シフトの初期設定 is in it.
 const rowActs=who=>[...(admin&&patternAskOf(who)?[{text:'初期設定の変更の申請（調整中）',fn:()=>patternAskDialog(patternAskOf(who),name,ymd(new Date(NOW)),paint)}]:[]),{text:'シフトの初期設定',fn:()=>patternDialog(who,name,admin,ymd(new Date(NOW)),paint)}];
 const actBtn=who=>button(icon('ellipsis-h'),e=>openMenu(nameOf(who)+'の操作',rowActs(who),e.currentTarget),{class:'rough-icon-button rough-bk-more'+(patternAskOf(who)?' has-ask':''),'aria-label':nameOf(who)+'の操作'+(patternAskOf(who)?'（初期設定の変更が調整中）':''),'aria-haspopup':'menu','aria-expanded':'false',title:'操作'});
 // The people of the week: those on the list (管理者: everyone; the others: themself), and in 実績 those removed who
 // worked that week. Grouped as 現場 (assigned to bookings), 事務 and 削除したスタッフ, as Deputy groups by area.
 function groupsOf(days){
  const gone=admin&&mode==='done'?formerStaff().filter(n=>days.some(d=>punchOf(n,d))&&hits(n)):[];
  const list=admin?people(name).filter(hits):[name];
  const site=list.filter(n=>staffInfo(n)?.field!==false),office=list.filter(n=>staffInfo(n)?.field===false);
  const groups=[['現場',site],['事務',office],['削除したスタッフ',gone]].filter(([,l])=>l.length);
  // ordered: by No. (the order registered), for the looks that list everyone together; the removed last.
  const ordered=[...list].sort((a,b)=>staffNo(a)-staffNo(b)).concat(gone);
  // all: everyone, whatever the name search, for the table's foot (the people and hours of the whole business).
  const all=[...(admin?people(name):[name]),...(admin&&mode==='done'?formerStaff().filter(n=>days.some(d=>punchOf(n,d))):[])];
  return {gone,all,rows:[...site,...office,...gone],ordered,groups:groups.length>1?groups:[['',groups[0]?.[1]||[]]]};
 }
 const weekHours=(who,days)=>mode==='done'?days.reduce((n,d)=>n+paidMinutes(punchOf(who,d))/60,0):days.reduce((n,d)=>n+hoursOf(cameShift(who,d)),0);
 const workingOn=(rows,d)=>rows.filter(w=>mode==='done'?punchOf(w,d):cameShift(w,d)).length;
 // The person's numbers, the same on シフト and 出退勤 (2026-12-15 本人「その週ごとの遅刻とか…無断欠勤が何人
 // とかさ…なんで他の案にあんのにこれにはねえんだ」): the hours of the days shown (Homebase puts them beside the name on the
 // schedule), then the person's 遅刻 (times, and the minutes late together), 当日欠勤 and 無断欠勤 in those days. Counted by
 // trendOf (rough-attendance.js), the one 集計レポート's 勤怠 and スキマくんAI read, so the three say the same numbers; approved
 // leave is not counted. One number in a cell; 0 a faint —, a number in the colour of its mark. The heads on one line, in
 // the owner's words and order (2026-12-15 本人「合計(h)　遅刻(h)　遅刻　当欠　無欠」); 遅刻(分) the minutes late, as Deputy and
 // When I Work show lateness (2026-12-15 本人「元々のやつが変だから…あなたの提案通りでうまくいくんだったらそれにして」).
 const STATS=[['lateMin','遅刻(分)','遅刻の時間','分'],['late','遅刻','遅刻','回'],['absent','当欠','当日欠勤','回'],['noshow','無欠','無断欠勤','回']];
 // 週 (2026-12-16 本人「収まるのと綺麗に整列されてるのって話が違う」「一番は、目で見て、情報がちゃんと読み取れるかどうか」): the days
 // come right after the hours, wide enough to read, the four numbers after the last day. At 13 inches beside an open menu the
 // seven days and 操作 are in sight; the table scrolls sideways to the four numbers, No.・the name・the hours and 操作 staying.
 // 月度: the four numbers beside the hours, only as wide as they are. Each head keeps 8px to the next in Japanese and in English
 // (Hours・Late (min)・Late・Absent・No-show): there 遅刻(分) and the English heads of two words stand on two lines.
 const WEEK={no:32,name:164,hours:42,lateMin:56,late:52,absent:52,noshow:52,dayMin:97,today:126,edit:41};
 const W={no:26,name:142,longName:224,hours:42,late:34,lateMin:36,absent:46,noshow:38,day:92,today:126,edit:30};
 const statCell=(t,[k,,word,unit,show=n=>n],at)=>{const n=t?t[k]:null;
  return el('td',{...at,class:'rough-shift-stat'+(n?' is-'+k:'')+(at.class?' '+at.class:''),'aria-label':n==null?'':word+' '+show(n)+unit},n==null?'':n?String(show(n)):el('span',{class:'rough-shift-zero','aria-hidden':'true',text:'—'}));};
 // A day short of people (the 確保 pressed): who of the group could come in, the people with no shift that day, no leave, no
 // leave asked for and no wish for a day off (When I Work's OpenShifts: the shift offered to the eligible). A name opens that
 // day's own shift (シフトを編集).
 // この日だけの目標人数: the two numbers of one day, beside what the 初期設定 (設定 › 勤怠管理) says for it.
 function goalDialog(date){
  const groups=goalGroups(),options=[['0','決めない'],...[...Array(GOAL_MAX)].map((_,i)=>[String(i+1),(i+1)+'人'])];
  const picks=groups.map(([gk])=>choice(options,String(goalOn(date,gk)))),word=n=>n?n+'人':'決めていない';
  const reset=button('初期設定に戻す',()=>groups.forEach(([gk],i)=>{picks[i].value=String(baseGoal(date,gk));picks[i].dispatchEvent(new Event('change',{bubbles:true}));}),{class:'rough-side'});
  roughDialog(mdw(date)+'の目標人数',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},groups.map(([,t],i)=>field(t,picks[i],292))),
    el('p',{class:'rough-goal-base',text:'初期設定（'+'日月火水木金土'[new Date(date+'T12:00').getDay()]+'曜日）：'+groups.map(([gk,t])=>t+' '+word(baseGoal(date,gk))).join('・')})),
   {width:480,left:reset,saveLabel:'保存',tip:'この日だけの目標人数です。\n忙しい日や、人が少なくてよい日に変えます。\n\n変えた日には、目標の数字の左に小さな丸が付きます。\n「初期設定に戻す」を押して保存すると、初期設定の人数に戻ります。\n\n毎週の人数（初期設定）は、設定の「勤怠管理」で決めます。',
    onSave(){setGoal(date,Object.fromEntries(groups.map(([gk],i)=>[gk,Number(picks[i].value)])));paint();toast(mdw(date)+'の目標人数を保存しました');}});
 }
 function shortDialog(date,label,gk,gap){
  const today=ymd(new Date(NOW)),free=people(name).filter(w=>(gk==='office')===(staffInfo(w)?.field===false))
   .filter(w=>!plannedShift(w,date,today)&&!shiftState.days[dayKey(w,date)]?.leave&&!askOn(w,date)&&!(undecided(date,today)&&wishOf(w,date)===null));
  const node=roughDialog(mdw(date)+' '+label+' '+gap+'人不足',free.length?el('div',{class:'rough-shift-freelist',role:'list'},...free.map(w=>button([staffAvatar(nameOf(w),28),el('span',{text:nameOf(w)})],()=>{node.close();dayDialog(w,date,paint,today,name);},{class:'rough-shift-freeone',role:'listitem','aria-label':nameOf(w)+'のこの日のシフトを入れる'})))
   :el('p',{class:'rough-shift-freenone',text:'この日に入れる人はいません。'}),
   {width:420,tip:'この日にシフトを入れられる人です。\nシフト・休暇・休暇の申請・休み希望のない人を並べています。\n\n名前を押すと、その人のこの日のシフトを入れる小窓に進みます。'});
 }
 function paintWeek(days,today){
  // 初期設定 (the gear at the row's end): 管理者 for everyone, the others for their own row (the only one they see).
  const g=groupsOf(days),edit=mode==='plan',long=days.length>7,from=days[0],to=days.at(-1);
  const upTo=countTo(to,today),trend=new Map(g.rows.filter(w=>!g.gone.includes(w)).map(w=>[w,trendOf(w,from,upTo)]));
  // A card pressed: only its people (the groups' heads count them; the bottom rows stay the whole team's).
  if(admin&&pick){const keep=pickedOf(pick,days,today,submitOn()?openPeriod(today):null);g.groups=g.groups.map(([t,l])=>[t,l.filter(w=>keep.has(idOf(w)))]).filter(([t,l])=>l.length||!t);if(!g.groups.length)g.groups=[['',[]]];}
  const dayHead=d=>el('th',{scope:'col',class:d===today?'is-today':''},el('span',{class:'rough-shift-date',text:head(d)}));
  // The same days drawn again (a shift saved, 更新) stay where they were scrolled to.
  const seen=grid.querySelector('.table-scroll'),key=mode+from+to,[x,y]=seen?.dataset.days===key?[seen.scrollLeft,seen.scrollTop]:[0,0];
  grid.replaceChildren(weekTable());{const now=grid.querySelector('.table-scroll');now.dataset.days=key;now.scrollTop=y;if(!long)now.scrollLeft=x;}
  // The person's own period at the top (担当スタッフ; ジョブカン's 出勤簿 opens on the 月度 now, its totals above,
  // https://jobcan.zendesk.com/hc/ja/articles/201204415 ): the days and hours up to today, and the shifts still to come.
  if(long&&!admin)foot.prepend(el('span',{class:'rough-shift-picked rough-shift-paysum'},el('strong',{text:payText(payCount(name,today,days[0]),true,false)})),infoTip(PAY_TIP,'締めの期間の説明'));
  // 締めの期間: today's column brought in beside the columns kept on the left (the table scrolls sideways, they stay).
  if(long){const wrap=grid.querySelector('.table-scroll'),at=wrap?.querySelector('thead th.is-today');
   if(at)requestAnimationFrame(()=>{const fixed=[...wrap.querySelectorAll('thead th.is-stick')].reduce((n,th)=>n+th.offsetWidth,0);wrap.scrollLeft=Math.max(0,wrap.scrollLeft+at.getBoundingClientRect().left-wrap.getBoundingClientRect().left-fixed-2*W.day);});}
  function weekTable(){
   // 代わりに打刻 (2026-12-15 本人「今日のタイマーってやつが全然意味わかんない」): 管理者権限以上 punches for someone from today's
   // square on 出退勤 (Jobber: a manager clocks a team member in from their row on Timesheets,
   // https://help.getjobber.com/hc/en-us/articles/115009543028 ), a small grey button beside the day's record, shown to the people
   // with a shift today (not marked 当日欠勤・無断欠勤) or at work now.
   const pressing=admin&&mode==='done'&&days.includes(today);
   const canPress=who=>{if(g.gone.includes(who))return false;const st=punchState(nameOf(who));return st.acts.length>0&&(st.state!=='none'||!!cameShift(who,today,today));};
   const cell=(who,d)=>{const m=dayModel(who,d,today),box=dayBox(m,cellClass(m));
    return el('td',{class:'rough-shift-day-cell'+(d===today?' is-today':'')+(markDay===idOf(who)+'|'+d?' is-marked':'')},
     pressing&&d===today&&canPress(who)?el('div',{class:'rough-shift-todaybox'},box,button('打刻',()=>pressDialog(who),{class:'rough-side rough-shift-press','aria-label':nameOf(who)+'の打刻'})):box);};
   // The left columns stay while the days scroll sideways (No., the name, the hours and, on 月度, the four numbers).
   const stats=STATS.map(([k])=>k),left=[...(numbered()?['no']:[]),'name','hours',...(long?stats:[])],width=k=>long?k==='name'?W.longName:W[k]:WEEK[k];
   const leftAt=left.reduce((o,k,i)=>{o[k]=i?o[left[i-1]]+width(left[i-1]):0;return o;},{});
   const stick=k=>!left.includes(k)?{class:''}:({class:'is-stick'+(k===left.at(-1)?' is-stickend':''),style:'left:'+leftAt[k]+'px'});
   const cls=(a,b)=>({...b,class:a+' '+b.class});
   // 月度: the person's days under the name (出勤・予定・合わせて), so they stay in sight while the days scroll.
   const payOf=who=>{if(!long||!admin||g.gone.includes(who))return null;const c=payCount(who,today,days[0]);
    if(!c.done&&!c.plan)return null;/* no records kept for that period */
    return el('span',{class:'rough-shift-paydays','aria-label':payText(c,false)},'出勤 '+c.done+'・予定 '+c.plan+'・合わせて '+(c.done+c.plan)+'日');};
   const cols=[...left.map(k=>({k,w:width(k)})),...days.map(d=>({k:'day',w:pressing&&d===today?W.today:long?W.day:0})),...(long?[]:stats.map(k=>({k,w:width(k)}))),...(edit?[{k:'edit',w:width('edit')}]:[])];
   const span=cols.length;
   const statCells=who=>STATS.map(s=>statCell(trend.get(who),s,stick(s[0]))),rest=()=>long?[]:[el('td',{colspan:String(STATS.length)})];
   const leftCells=who=>[noCell(who)&&el('td',cls('rough-shift-no',stick('no')),String(staffNo(who)??'—')),el('th',{scope:'row',...stick('name')},face(who,false,payOf(who))),
    el('td',cls('rough-shift-hours',stick('hours')),(h=>h?(Math.round(h*10)/10).toString():el('span',{class:'rough-shift-zero','aria-hidden':'true',text:'—'}))(weekHours(who,days))),
    ...(long?statCells(who):[])].filter(Boolean);
   // k: the group the row is in, its colour bar on the left as Deputy's areas.
   const row=(who,k='')=>el('tr',{class:k?'rough-shift-in '+k:'',style:'--who:'+(staffColor(nameOf(who))||'#90a4ae')},...leftCells(who),...days.map(d=>cell(who,d)),...(long?[]:statCells(who)),
    ...(edit?[el('td',{class:'rough-shift-edit rough-bk-quick is-center is-narrow'},g.gone.includes(who)?null:actBtn(who))]:[]));
   // 現場・事務・削除したスタッフ, each with its colour (a dot and a bar), as Deputy's areas (2026-12-13 本人「色分けして分かりやすく…仕切り」).
   const GROUP_CLASS={'現場':'is-site','事務':'is-office','削除したスタッフ':'is-gone'};
   const body=g.groups.flatMap(([t,l])=>{const k=t?GROUP_CLASS[t]||'':'';return [...(t?[el('tr',{class:'rough-shift-group '+k},el('th',{scope:'rowgroup',colspan:String(span)},el('span',{class:'rough-shift-grouplabel'},el('span',{class:'rough-shift-groupname',text:t}),el('span',{class:'rough-shift-groupcount',text:l.length+'人'}))))]:[]),...l.map(w=>row(w,k))];});
   // The people of each day, 現場 and 事務 apart (2026-12-13 本人「事務員と、あとは現場作業員をそれぞれ」), read down the day's own
   // column: 目標 (rough-goals.js), 出勤 (the people working), and how many over in blue or short in red (2026-12-16 本人「10人必要
   // で…7人確定…マイナス3人…その一列で」「プラスだったら青、マイナスだったら赤」). One word at the left for each row, so a row reads
   // straight across. On シフト, from today on, 目標 opens the day's own number and the red opens who can come in (When I Work's
   // OpenShifts offer a shift to the eligible). Everyone, whatever the name search. Then the hours of each day. On 出退勤 the 出勤 is
   // who punched in; today is still going, so the difference is said for the days before it, and the days to come are empty.
   const everyone=admin?people(name):[name],inLine={site:everyone.filter(n=>staffInfo(n)?.field!==false),office:everyone.filter(n=>staffInfo(n)?.field===false)};
   const ahead=d=>mode==='done'&&d>today,canSet=d=>mode==='plan'&&admin&&!soloStaff()&&d>=today;
   const lines=GOAL_GROUPS.filter(([gk])=>inLine[gk].length);
   const have=(gk,d)=>mode==='done'?workingOn(inLine[gk],d):groupOn(d,gk);
   const at=d=>d===today?'is-today':'',none=()=>el('span',{class:'rough-shift-zero',text:'—'});
   const goalCell=(gk,t)=>d=>{const n=goalOn(d,gk),own=goalChanged(d,gk);if(closedDay(d))return el('td',{class:at(d)},none());
    const text=n?n+'人':'—';
    return el('td',{class:at(d)},canSet(d)?button(text,()=>goalDialog(d),{class:'rough-shift-cell rough-shift-footcell'+(own?' is-own':''),'aria-label':dayText(d)+' '+t+'の目標：'+text+(own?'（この日だけ変更）':'')+'（変える）'})
     :el('span',{class:own?'is-own':'',text}));};
   const haveCell=gk=>d=>{if(ahead(d))return el('td',{class:at(d)});const n=have(gk,d);return el('td',{class:at(d)},closedDay(d)&&!n?none():el('b',{text:n+'人'}));};
   const gapCell=(gk,t)=>d=>{const goal=goalOn(d,gk);if(closedDay(d)||!goal||mode==='done'&&d>=today)return el('td',{class:at(d)});
    const n=have(gk,d)-goal,text=n>0?'+'+n+'人':n<0?'−'+-n+'人':'±0',cls='rough-shift-gap '+(n>0?'is-over':n<0?'is-short':'is-even'),title='目標 '+goal+'人・出勤 '+(goal+n)+'人';
    return el('td',{class:at(d)},n<0&&canSet(d)?button(text,()=>shortDialog(d,t,gk,-n),{title,class:'rough-shift-cell rough-shift-footcell '+cls,'aria-label':dayText(d)+' '+t+'：'+-n+'人不足（入れる人を見る）'}):el('span',{class:cls,title,text}));};
   const lineHead=(t,more={})=>el('th',{scope:'row',colspan:numbered()?'2':'1',...stick(numbered()?'no':'name'),...more},t);
   const restLeft=(hours='')=>[el('td',{...cls('rough-shift-hours',stick('hours')),colspan:long?'2':'1'},hours),...(long?STATS.slice(1).map(([k])=>el('td',cls('rough-shift-stat',stick(k)))):[])];
   const dayHours=d=>g.all.reduce((n,w)=>n+(mode==='done'?paidMinutes(punchOf(w,d))/60:hoursOf(cameShift(w,d))),0);
   // プラス・マイナス is not written: the sign and the colour say it (2026-12-16 本人「わざわざそれを言語化する必要はない」).
   const footWord=text=>el('td',{...cls('rough-shift-footword is-stickend',stick('hours')),colspan:String(long?1+STATS.length:1)},text==='プラス・マイナス'?el('span',{role:'img','aria-label':text}):el('span',{text}));
   // At the foot only プラス・マイナス of each group stays (2026-12-16 本人「プラスマイナス、もしくは、その出勤って書いてある…その行
   // ぐらいまでがギリギリ」: the seven rows left a third of a 13-inch screen for the people). 展開 opens 目標・出勤 and the hours.
   // With no number to show there (no goals, or nobody's day is over yet) the row kept is 出勤.
   const gapDay=d=>!closedDay(d)&&!(mode==='done'&&d>=today),shut=lines.some(([gk])=>days.some(d=>gapDay(d)&&goalOn(d,gk)))?'gap':'have';
   const tfoot=el('tfoot');
   const footBtn=()=>button([el('span',{text:footOpen()?'閉じる':'展開'}),icon('chevron-down')],()=>{keepFoot(!footOpen());tfoot.replaceChildren(...footRows());tfoot.querySelector('.rough-shift-footopen')?.focus({preventScroll:true});},
    {class:'rough-shift-footopen'+(footOpen()?' is-open':''),'aria-expanded':String(footOpen()),'aria-label':footOpen()?'目標・出勤・時間の行を閉じる':'目標・出勤・時間の行を開く'});
   // 現場 and 事務 stand in the middle of the names' column, one under the other: 事務 keeps the room of the 展開 beside 現場.
   const footRoom=()=>el('span',{class:'rough-shift-footopen is-room','aria-hidden':'true'},[el('span',{text:footOpen()?'閉じる':'展開'}),icon('chevron-down')]);
   const footRows=()=>[...lines.flatMap(([gk,t],li)=>[['goal','目標',goalCell(gk,t)],['have','出勤',haveCell(gk)],['gap','プラス・マイナス',gapCell(gk,t)]].filter(([k])=>footOpen()||k===shut).map(([k,word,cell],i,l)=>
     el('tr',{class:'rough-shift-countrow is-'+gk+' is-'+k+(l.length===1?' is-only':'')},i?null:lineHead(el('span',{class:'rough-shift-foothead'},el('span',{class:'rough-shift-groupname',text:t}),li?footRoom():footBtn()),{rowspan:String(l.length),scope:'rowgroup'}),footWord(word),...days.map(cell),...rest(),...(edit?[el('td',{class:'rough-shift-edit'})]:[])))),
    ...(footOpen()||!lines.length?[el('tr',{class:'rough-shift-hourrow'},lineHead(mode==='done'?'働いた時間':'予定の時間'),...restLeft(String(Math.round(g.all.reduce((n,w)=>n+weekHours(w,days),0)*10)/10)),
     ...days.map(d=>el('td',{class:d===today?'is-today':''},ahead(d)?'':hoursText(dayHours(d)))),...rest(),...(edit?[el('td',{class:'rough-shift-edit'})]:[]))]:[])];
   if(g.all.length>1)tfoot.append(...footRows());
   const headCell=(k,t)=>el('th',{scope:'col',...cls('rough-shift-colhead is-'+k,stick(k))},t.replace('(','\u200b('));
   const headRow=el('tr',{},numbered()?el('th',{scope:'col',...cls('rough-shift-no',stick('no'))},'No.'):null,el('th',{scope:'col',...stick('name')},'スタッフ'),
    headCell('hours','稼働 計'),...(long?STATS.map(([k,t])=>headCell(k,t)):[]),...days.map(dayHead),...(long?[]:STATS.map(([k,t])=>headCell(k,t))),...(edit?[el('th',{scope:'col',class:'rough-shift-edit is-center is-narrow',text:'操作'})]:[]));
   if(!g.groups.some(([,l])=>l.length))body.push(noneRow(span));
   // 月度: every day at a set width, the table wider than the page. 週: the days share the rest of a wide screen, 97px at least.
   const sum=cols.reduce((n,c)=>n+(c.w||WEEK.dayMin),0);
   return el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-table'+(long?' is-long':' is-week'),style:(long?'width:':'min-width:')+sum+'px'},
    el('colgroup',{},cols.map(c=>el('col',{class:'rough-shift-col-'+c.k,...(c.w?{style:'width:'+c.w+'px'}:{})}))),el('thead',{},headRow),el('tbody',{},body),g.all.length>1?tfoot:''));
  }
 }
 // 年 (2026-12-16 本人「要約したその要点の部分だけを表示させる何か」): everyone by the twelve months, one number at a time, the cards
 // in the second row choosing which (RotaCloud's year of leave: a number a month, a month opening its details). Each row's
 // most is marked yellow and, for 出勤日数 and 稼働時間, its fewest blue (本人「最小値はこれ、最大値はこれ」「その月に何かあったのかなっていう
 // のは分かる」). A number opens that person's month; a month's head, everyone's.
 const YEAR_TIP='スタッフごとの、1か月の合計です。上のカードで、表に出す数字を選びます。\n\n・黄色：その人の1年の中で、一番多い月です。\n・青：その人の1年の中で、一番少ない月です（出勤日数・稼働時間だけ）。\n\n同じ数の月は、全部に色が付きます。0回の人には付きません。\n終わっていない月は、今日までの数です。出勤日数・稼働時間では、比べる月に入れません。\n\n出勤日数・稼働時間は、月度の表と同じく、シフトから数えます（欠勤の日と、遅刻した時間は引きます）。\n月は、給与の締め日で区切った「月度」です。\n\n数字を押すと、その人のその月が開きます。';
 function paintYear(today){
  const months=monthsOf(yearAt,today),kind=YEAR_KINDS.find(([k])=>k===yearKind),[k,word,unit,low]=kind;
  const g=groupsOf([]),counts=new Map(g.all.map(w=>[w,months.map(m=>monthCount(w,m,today))]));
  const num=n=>Math.round(n).toLocaleString('en-US'),valuesOf=(w,key=k)=>counts.get(w).map(c=>c?Math.round(c[key]):null),sum=v=>v.reduce((n,x)=>n+(x||0),0);
  const allOf=key=>months.map((m,i)=>m.state==='next'?null:g.all.reduce((n,w)=>n+Math.round(counts.get(w)[i][key]),0));
  kpis.replaceChildren(...YEAR_KINDS.map(([key,l,u])=>button([el('small',{text:l}),el('strong',{text:num(sum(allOf(key)))+(key==='hours'?'':u)})],()=>{yearKind=key;paint();kpis.querySelector('.is-on')?.focus({preventScroll:true});},
   {class:'dashboard-kpi rough-dash-kpi rough-shift-kpi'+(key===k?' is-on':''),'aria-pressed':String(key===k),title:l+'を表に出す'})));
  const openMonth=(m,who)=>{periodView='pay';payAt=m.to;pick='';if(who&&admin)find=search.value=nameOf(who);paint();};
  const zero=()=>el('span',{class:'rough-shift-zero','aria-hidden':'true',text:'—'});
  const cells=(v,who)=>{const marks=marksOf(v,months,low);return [...v.map((n,i)=>{const m=months[i],say=(who?nameOf(who):'全員')+' '+m.month+'月：'+word+' '+(n==null?'':num(n)+unit)+({max:'（一番多い月）',min:'（一番少ない月）'}[marks[i]]||'')+(m.state==='now'?'（今日まで）':'');
    return el('td',{class:low&&m.state==='now'?'is-going':''},n==null?null:button(n?num(n):zero(),()=>openMonth(m,who),{class:'rough-year-num'+(marks[i]?' is-'+marks[i]:''),'aria-label':say,title:m.month+'月を開く'}));}),
   el('td',{class:'rough-year-sum'},sum(v)?num(sum(v)):zero())];};
  const no=numbered(),span=(no?1:0)+14,GROUP={'現場':'is-site','事務':'is-office'};
  const row=(w,cls)=>el('tr',{class:cls?'rough-shift-in '+cls:''},noCell(w),el('th',{scope:'row'},face(w)),...cells(valuesOf(w),w));
  const body=g.groups.flatMap(([t,l])=>[...(t?[el('tr',{class:'rough-shift-group '+GROUP[t]},el('th',{scope:'rowgroup',colspan:String(span)},el('span',{class:'rough-shift-grouplabel'},el('span',{class:'rough-shift-groupname',text:t}),el('span',{class:'rough-shift-groupcount',text:l.length+'人'}))))]:[]),...l.map(w=>row(w,GROUP[t]))]);
  if(!g.groups.some(([,l])=>l.length))body.push(noneRow(span));
  const monthHead=m=>el('th',{scope:'col',class:m.state==='now'?'is-today':''},m.state==='next'?el('span',{class:'rough-shift-date',text:m.month+'月'}):button(m.month+'月',()=>openMonth(m),{class:'rough-shift-date rough-year-month','aria-label':m.month+'月を全員分開く',title:m.month+'月を開く'}));
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-table rough-year-table'},
   el('colgroup',{},...[...(no?[30]:[]),170,...Array(12).fill(0),70].map(w=>el('col',w?{style:'width:'+w+'px'}:{}))),
   el('thead',{},el('tr',{},noHead(),el('th',{scope:'col',text:'スタッフ'}),...months.map(monthHead),el('th',{scope:'col',text:'合計'}))),el('tbody',{},body),
   g.all.length>1?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:no?'2':'1',text:'全員の合計'}),...cells(allOf(k),null))):'')));
  const key=(c,t)=>el('span',{class:'rough-shift-legenditem',role:'listitem'},el('span',{class:'rough-year-key is-'+c,'aria-hidden':'true'}),t),now=months.find(m=>m.state==='now');
  legend.replaceChildren(key('max','一番多い月'),...(low?[key('min','一番少ない月')]:[]),...(now?[el('span',{class:'rough-shift-legenditem',role:'listitem',text:now.month+'月は今日まで'})]:[]),infoTip(YEAR_TIP,'年の表の見方'));
  foot.replaceChildren(legend);
 }
 // 代わりに打刻: the punches that fit the person now (打刻くん's words and order), kept at the time now with who pressed it.
 function pressDialog(who){
  const st=punchState(nameOf(who));
  const box=roughDialog(nameOf(who)+'の打刻',el('div',{class:'rough-shift-pressbox'},el('p',{text:st.text}),el('p',{text:'今の時刻（'+nowHM().replace(/^0/,'')+'）で記録します。'})),{width:400,tip:PRESS_TIP});
  box.querySelector('footer').append(...st.acts.map(k=>button(KIOSK_WORD[k],()=>{punchNow(nameOf(who),k,{by:name});box.close();paint();toast(nameOf(who)+'：'+PUNCH_DONE[k]);},{class:k==='away'?'rough-side':'primary'})));
 }
 // 記録の一覧 (出退勤): one row per piece of the week's records, as 作業時間の記録 listed them (種類・出勤・退勤・所要時間・予約・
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
 function paintRecords(days,today){
  const all=recordsOf(days,today),list=all.filter(r=>(!kindF||r.x.kind===kindF)&&(!checkF||(checkF==='need'?!!r.check:r.check===checkF)));
  const need=all.filter(r=>r.check).length;
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:list.length+'件の記録'+(need?' ・ 確認が必要な記録 '+need+'件':'')}),
   infoTip('表示している期間の、勤務の記録を1件ずつ並べます。\n勤務の中の時間（作業・移動・休憩など）も、1行ずつです。\n\n確認が必要な記録：\n・16時間を超えて勤務中：勤務終了の押し忘れかもしれません。\n・0分の記録：開始と終了が同じ時刻です。\n・打刻の修正の申請中：スタッフから、時間を直す申請が来ています。\n\n'+(admin?'行を押すと、その日の勤務の記録を開いて直せます（承認と支払いは「締め」のタブです）。':'行を押すと、打刻の修正を申請できます。')+'\n\n打刻：\n・アプリ：スタッフのスマホのアプリで押した記録です。\n・'+DAKOKU+'：スタッフが共有する場所に置いた端末の'+DAKOKU+'で、暗証番号を押した記録です。\n打刻の時に撮った写真は、横の写真のアイコンで見ます。\n・修正：管理者が直した記録です。','記録の一覧の説明'));
  const n=v=>el('span',{class:'rough-bk-num',text:String(v)});
  const dateCell=d=>{const x=new Date(d+'T12:00');return el('span',{class:'rough-bk-listwhen','aria-label':head(d)},n(x.getMonth()+1),'/',n(x.getDate()),'（'+WEEK[x.getDay()]+'）');};
  const hmCell=t=>{const h=+t.slice(0,2);return el('span',{class:'rough-bk-listwhen'},n(h),':'+t.slice(3,5));};
  const length=m=>m>=60?Math.floor(m/60)+'時間'+(m%60?pad(m%60)+'分':''):m+'分';
  const how=p=>p.edits?.some(e=>!e.kind)?'修正':p.kiosk?.length?DAKOKU:p.proxy?.length?'代わりに打刻':'アプリ';
  const state=r=>r.check==='ask'?['打刻の修正の申請中','orange']:r.check==='stale'?['16時間を超えて勤務中','red']:r.check==='zero'?['0分の記録','red']:r.going?['勤務中','grey']
   :r.p.paid?['支払い済み','green']:r.p.ok?['承認済み','green']:['未承認','grey'];
  const COLS=[['日付','is-date'],['開始','is-hm'],['終了','is-hm'],['時間','is-num is-len'],['時間の種類','is-kind'],['受付番号','is-no'],['打刻','is-how'],['状態','is-state'],['スタッフ','']];
  const rows=list.map(r=>{const m=dayModel(r.who,r.date,today),[t,c]=state(r);
   return el('tr',{class:m.open?'':'is-view',...(m.open?{tabindex:'0',onclick:e=>{if(!e.target.closest('a'))m.open();},onkeydown:e=>{if(e.key==='Enter')m.open();}}:{})},
    el('td',{},dateCell(r.date)),el('td',{},hmCell(r.x.from)),el('td',{},r.going?el('span',{text:'勤務中'}):hmCell(r.x.to)),el('td',{class:'is-num',text:length(r.min)}),
    el('td',{},clipText(pieceName(r.x))),el('td',{},r.x.kind==='job'&&r.x.no?(admin?el('a',{href:bookingHref(r.x.no),text:r.x.no}):el('span',{text:r.x.no})):el('span',{class:'rough-bk-none',text:'—'})),
    el('td',{},el('span',{class:'rough-kiosk-how'},clipText(how(r.p)),photoButton(r.who,r.date,r.p))),el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{},clipText(nameOf(r.who))));});
  const total=list.filter(r=>r.x.kind!==UNPAID_KIND).reduce((a,r)=>a+r.min,0);
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-records'},
   el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),
   el('tbody',{},rows.length?rows:[el('tr',{},el('td',{colspan:String(COLS.length),class:'rough-bk-linesempty',text:find.trim()||kindF||checkF?'該当する記録はありません。':'この週の勤務の記録はありません。'}))]),
   rows.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:'3',text:'働いた時間（休憩を除く）'}),el('td',{class:'is-num',text:length(total)}),el('td',{colspan:'5'}))):'')));
 }
 // シフトの提出 on the 申請 page (the period handed in now): 管理者 sees everyone's state (弥生勤怠 Next's 提出状況), puts one in
 // for someone and decides the period; a person sees theirs (handed in from the top row).
 function paintSubmit(today){
  const o=openPeriod(today);if(!o)return null;
  const everyone=admin?people(name):[name],out=w=>!submits(w)&&!subOf(w,o.from),all=everyone.filter(w=>!out(w)),list=[...all,...everyone.filter(out)].filter(hits),done=all.filter(w=>subOf(w,o.from)).length,late=isLate(o.from,today);
  const changed=w=>{const s=subOf(w,o.from);if(!s)return '—';const d=Object.keys(s.days).filter(d=>JSON.stringify(s.days[d])!==JSON.stringify(defaultShift(w,d)&&{from:defaultShift(w,d).from,to:defaultShift(w,d).to}));return d.length?d.map(head).join('・'):'—';};
  const tip=admin?'スタッフが次の期間の働ける日と時間を出します。\n締め切りの前の日の朝9時に、まだの人と管理者の通知（ベル）に出ます。\n\n・未提出：締め切りの前はオレンジ、過ぎたら赤です。\n・代わりに入力：電話などで聞いた時に、管理者が入れたものです。\n・変えた日：初期設定と違う日です。\n\n全員がそろったら「予定を決める」を押します。\nまだの人は、初期設定の形で決まります。\n\n・提出しない：シフトの提出をしない人です。いつも初期設定の形で決まります。\n変える時は、シフトの表の右の「操作」の「…」の「シフトの初期設定」から変えます。':SUBMIT_TIP;
  const act=w=>admin&&!out(w)?button(subOf(w,o.from)?'直す':'代わりに入力',()=>submitDialog(w,o,name,today,paint),{class:'rough-side'}):null;
  const head2=el('tr',{class:'rough-shift-group'},el('th',{scope:'rowgroup',colspan:String(admin?7:4)},el('div',{class:'rough-shift-subrow'},el('strong',{text:'シフトの提出'}),el('span',{class:'rough-shift-subperiod',text:dayText(o.from)+'〜'+dayText(o.to)}),el('span',{class:'rough-shift-subdue'+(late?' is-late':''),text:'締め切り '+dayText(deadlineOf(o.from))}),
   admin?el('span',{class:'rough-shift-askcount'+(done===all.length?' is-all':''),text:all.length+'人中'+done+'人が提出'}):null,infoTip(tip,'シフトの提出の説明'),
   admin?button('予定を決める',()=>decidePeriod(o,name,today,paint),{class:'primary'}):null)));
  const cols=admin?7:4;
  return el('section',{class:'rough-shift-asks rough-shift-submit','aria-label':'シフトの提出'},
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-asklist rough-shift-sublist'+(admin?'':' is-mine')},
    el('thead',{},el('tr',{},noHead(),el('th',{scope:'col',class:'is-state',text:'状態'}),el('th',{scope:'col',class:'is-when',text:'提出した日時'}),el('th',{scope:'col',class:'is-days',text:'変えた日'}),...(admin?[el('th',{scope:'col',class:'is-who',text:'スタッフ'})]:[]),el('th',{scope:'col',text:'メモ'}),...(admin?[el('th',{scope:'col',class:'rough-shift-actcol is-one',text:''})]:[]))),
    el('tbody',{},head2,list.length?list.map(w=>{const [t,c]=out(w)?['提出しない','grey']:STATE[stateOf(w,o.from,today)],s=subOf(w,o.from);
     return el('tr',{},noCell(w),el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{text:s?stamp(s.t):'—'}),el('td',{},clipText(changed(w))),...(admin?[el('td',{},clipText(nameOf(w)))]:[]),el('td',{},clipText(s?.note||'—')),...(admin?[el('td',{class:'rough-shift-actcol'},act(w))]:[]));}):[noneRow(cols)]))));
 }
 // 休暇の申請 on the 申請 page, one state at a time (the card chosen), in the week shown: 管理者 approves or declines (Deputy,
 // Homebase, Connecteam: Approve・Decline); a person takes back their own while it waits (Homebase: Cancel). 「チャットで相談」
 // opens the 1:1 chat with the other person, the ask's card ready to send.
 const LIST_TITLE={wait:'休暇の申請（調整中）',ok:'承認した休暇',no:'取り消した休暇'};
 function listTip(){
  if(list==='wait')return admin?'スタッフが申請した休暇のうち、まだ返事をしていないものです。\n\n・承認：勤務の日が休暇になり、予約一覧の割り当ての候補から外れます。\n・取り消し：シフトは今のままです。理由を書くと、申請した人の通知（ベル）に届きます。\n・チャットで相談：本人との個別のチャットを、この申請のカードを付けて開きます。\n\n予約が入っている日は、承認の後に予約一覧で割り当てを変えてください。\n上の数字とこの一覧は、表示している週の分です。'
   :'あなたが申請した休暇のうち、まだ返事がないものです。\n調整中の間は「取り下げ」で取り下げられます。\n\n有給休暇や長い休みは、右上の「休暇を申請」から申請します。\n上の数字とこの一覧は、表示している週の分です。';
  if(list==='ok')return '承認した休暇です。その日は休暇になっています。\n戻す時は、シフトの表のその日を押して「出勤」にします。\n\n予約の数は、その日に今も割り当てられている予約です。\n上の数字とこの一覧は、表示している週の分です。';
  return admin?'取り消した休暇の申請です。取り消した人・日時・理由が残ります。\nシフトは変わっていません。\n\n上の数字とこの一覧は、表示している週の分です。'
   :'あなたの申請のうち、取り消されたものです。\n理由が書いてある時は、ここと通知（ベル）に出ます。\nほかの日で相談する時は、通知（ベル）の知らせの「チャットで相談」を押します。';
 }
 function paintRequests(days,today,o){
  if(list==='missing'){grid.replaceChildren(paintSubmit(today)||el('p',{class:'rough-shift-none',text:'今、提出を受け付けている期間はありません。'}));return;}
  const from=days[0],to=days.at(-1),me=idOf(name);
  const rows=asks().filter(a=>a.state===list&&a.from<=to&&from<=a.to&&(admin||a.who===me)&&hits(a.who)).sort((x,y)=>x.from.localeCompare(y.from)||x.t-y.t);
  const cols=[['休む日','is-days'],['種類','is-kind'],['予約','is-num is-books'],...(admin?[['スタッフ','is-who']]:[]),['メモ',''],[list==='wait'?'申請した日時':list==='ok'?'承認した人':'取り消した人','is-reply'],...(list==='no'?[['取り消しの理由','']]:[]),['','rough-shift-actcol'+(admin&&list==='wait'?'':' is-one')]];
  const reply=a=>list==='wait'?stamp(a.t):(a.by||'—')+'（'+stamp(a.at)+'）';
  const acts=a=>{const out=[];
   if(list==='wait'&&admin)out.push(button('取り消し',()=>declineDialog(a,name,role,paint)),button('承認',()=>approveAsk(a,name,paint),{class:'primary'}));
   else if(list==='wait'&&a.who===me)out.push(button('取り下げ',()=>dropAsk(a,paint)));
   return el('span',{class:'rough-shift-acts'},out);};
  grid.replaceChildren(el('section',{class:'rough-shift-asks','aria-label':LIST_TITLE[list]},
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-asklist is-'+list+(admin?'':' is-mine')},
    el('thead',{},el('tr',{},cols.map(([t,c],i)=>el('th',{scope:'col',class:c},t,i===cols.length-1?infoTip(listTip(),LIST_TITLE[list]+'の説明'):null)))),
    el('tbody',{},rows.length?rows.map(a=>{const n=askBooked(a);
     return el('tr',{class:a.id===mark?'is-marked':'','data-ask':a.id},el('td',{text:askDays(a)}),el('td',{},clipText(leaveKind(a))),el('td',{class:'is-num'+(n&&a.state!=='no'?' is-alert':''),text:n?n+'件':'—'}),...(admin?[el('td',{},clipText(nameOf(a.who)))]:[]),
      el('td',{},clipText((adjustOfAsk(a)?'調整中：'+adjustOfAsk(a).text+'　':'')+(a.note||'—'))),el('td',{},clipText(reply(a))),...(list==='no'?[el('td',{},clipText(a.why||'—'))]:[]),el('td',{class:'rough-shift-actcol'},acts(a)));})
     :[el('tr',{},el('td',{colspan:String(cols.length),class:'rough-bk-linesempty',text:find.trim()?NONE:'この週に、'+LIST_TITLE[list]+'はありません。'}))])))));
 }
 // チップ: the week's bookings whose work has started (staff: those they went to), with the tips on each (staff: their part):
 // 渡す額 (the company's, split among the people) apart from 申告 (taken by the person themself), and 記録 on each row.
 function paintTips(days,today){
  const q=find.trim().toLowerCase(),named=b=>!q||[b.staff,...(teamOf(b.staff)||[])].some(n=>n&&n.toLowerCase().includes(q));
  const list=sampleBookings().filter(b=>tipOpen(b)&&days.includes(b.at.slice(0,10))&&(admin||staffOpens(b,name))&&named(b)).sort((x,y)=>+new Date(x.at)-+new Date(y.at));
  const parts=tipPayouts().filter(x=>admin||x.who===name),partOf=(b,kind)=>parts.reduce((n,x)=>n+(x.b===b&&x.kind===kind?x.sum:0),0);
  const done=()=>{keepPapers();paint();};
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:'受け取ったチップは、その予約の＋から記録します。'}),infoTip('お客様から受け取ったチップです。\n売上とは分けて数えます。\n\n・渡すチップ：業者が受け取ったチップ（決済リンク・店頭のカード・業者が預かった現金）を、担当のスタッフに分けた額です。給料と一緒に渡します。\n・申告チップ：スタッフが直接受け取ったチップです。本人のもので、記録は任意です。\n\n'+(admin?'金額は、その予約のチップの合計です。\n分け方は、予約の「受け取り」のチップの鉛筆から直せます。\n':'金額は、あなたの分です。\n')+'「給与」の表とCSVに、スタッフごとに分けて出ます。','チップの説明'));
  const sumOf=kind=>list.reduce((n,b)=>n+partOf(b,kind),0),cash=v=>v>0.004?money(v):'—';
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-close rough-shift-tips'},
   el('thead',{},el('tr',{},el('th',{scope:'col',text:'予約日時'}),el('th',{scope:'col',text:'受付番号'}),el('th',{scope:'col',class:'is-num',text:'渡すチップ'}),el('th',{scope:'col',class:'is-num',text:'申告チップ'}),el('th',{scope:'col',class:'is-pick'}),el('th',{scope:'col',text:'担当'}),el('th',{scope:'col',text:'お客様'}))),
   el('tbody',{},list.length?list.map(b=>el('tr',{},el('td',{text:head(b.at.slice(0,10))+' '+time(b.at.slice(11,16))}),el('td',{},admin?el('a',{href:bookingHref(b.no),text:b.no}):el('span',{text:b.no})),
    el('td',{class:'is-num',text:cash(partOf(b,'company'))}),el('td',{class:'is-num',text:cash(partOf(b,'own'))}),el('td',{class:'is-pick'},button(icon('plus'),()=>tipDialog(b,name,admin,done),{class:'rough-icon-button','aria-label':'受付番号 '+b.no+'のチップを記録',title:'チップを記録'})),
    el('td',{},clipText(b.staff)),el('td',{},clipText(b.name+' 様')))):[el('tr',{},el('td',{colspan:'7',class:'rough-bk-linesempty',text:q?'該当する予約はありません。':'この週に、チップを記録できる予約はありません。'}))]),
   list.length?el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:'2',text:'週の合計'}),el('td',{class:'is-num',text:cash(sumOf('company'))}),el('td',{class:'is-num',text:cash(sumOf('own'))}),el('td',{colspan:'3'}))):'')));
 }
 // Jobber's Approve Timesheets and Confirm Payroll on one table: tick the staff, then 承認 or 支払い済みにする.
 function paintClose(today){
  const range=periodOf(period,base),dates=datesOf(range),ends=[dates[0],dates.at(-1)];onScreen=dates;
  label.textContent=periodShort({from:ends[0],to:ends[1]});
  const list=[...people(name),...formerStaff().filter(id=>dates.some(d=>punchOf(id,d)))].filter(hits);
  const sheets=list.map(w=>sheetOf(w,dates,today)),can=r=>r.days>0||r.tipDue>0;
  for(const w of [...picked])if(!sheets.some(r=>r.who===w&&can(r)))picked.delete(w);
  const chosen=()=>sheets.filter(r=>picked.has(r.who));
  const all=el('input',{type:'checkbox','aria-label':'すべて選ぶ'});all.checked=sheets.some(can)&&sheets.filter(can).every(r=>picked.has(r.who));all.disabled=!sheets.some(can);
  all.addEventListener('change',()=>{sheets.filter(can).forEach(r=>all.checked?picked.add(r.who):picked.delete(r.who));paint();});
  const rangeText=dayText(ends[0])+'〜'+dayText(ends[1]);
  const approve=button('承認',async()=>{const rs=chosen().filter(r=>r.wait),n=rs.reduce((a,r)=>a+r.wait,0),open=chosen().some(r=>r.open);
   const fx=fixAsks().filter(f=>f.state==='wait'&&chosen().some(r=>idOf(r.who)===f.who)&&ends[0]<=f.date&&f.date<=ends[1]).length;
   if(!await confirmPopup('承認の確認',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の勤務の記録（'+n+'日分）を承認します。','承認した記録は、管理者だけが直せます。',...(open?['勤務中の記録は、勤務が終わってから承認します。']:[]),...(fx?['打刻の修正の申請が'+fx+'件残っています。出退勤で、先に返事をしてください。']:[])],
    {go:true,tip:'記録が正しいことを確かめてから承認します。\n承認した記録は、スタッフは直せません。\n管理者は、出退勤のその日を押して直せます（承認済みのまま、直したことが履歴に残ります）。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)approvePunch(r.who,d,name,nextStamp(p,NOW));}
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+n+'日分の勤務の記録を承認しました');},{class:'primary'});
  const pay=button('支払い済みにする',async()=>{const rs=chosen().filter(r=>r.wait||r.ok||r.tipDue),n=rs.reduce((a,r)=>a+r.wait+r.ok,0),wait=rs.reduce((a,r)=>a+r.wait,0),tip=rs.reduce((a,r)=>a+(r.tipDue?r.tipPay:0),0);
   if(!await confirmPopup('支払い済みの確認',[whoText(rs.map(r=>r.who))+'の、'+rangeText+'の'+(n?'勤務（'+n+'日分）':'')+(n&&tip?'と':'')+(tip?'チップ（渡す額 '+money(tip)+'）':'')+'を支払い済みにします。',...(wait?['未承認の'+wait+'日分も、承認してから支払い済みにします。']:[]),...(tip?['チップの分け方は、この後は変えられません。']:[]),'まとめて元に戻すことはできません。'],
    {tip:'給料を払った後に押します。\nスキマくんからは、給料を払いません。\n支払い済みは、まとめて元に戻せません。\n\n誤りが見つかった時：\n1. 出退勤のその日を押して、記録を直します（承認と支払い済みが外れ、履歴に残ります）。\n2. もう一度承認して、支払い済みにします。'}))return;
   for(const r of rs)for(const d of dates)if(d<=today){const p=punchOf(r.who,d);if(p)payPunch(r.who,d,name,nextStamp(p,NOW));}
   payTips(rs.map(r=>nameOf(r.who)),ends[0],ends[1]<today?ends[1]:today,name,NOW);
   picked.clear();keepShifts();toast(whoText(rs.map(r=>r.who))+'：'+(n?n+'日分':'チップ')+'を支払い済みにしました');},{class:'primary'});
  approve.disabled=!chosen().some(r=>r.wait);pay.disabled=!chosen().some(r=>r.wait||r.ok||r.tipDue);
  const csv=button([icon('file-csv'),' CSV'],()=>exportCsv(list,dates,today,ends),{class:'rough-side rough-top-btn','aria-label':'CSVを出力',title:'CSVを出力'});
  tools.replaceChildren(el('span',{class:'rough-shift-picked',text:picked.size?picked.size+'人を選んでいます':'承認・支払い済みにするスタッフを選んでください'}),approve,pay,csv,
   infoTip('1. 期間の勤務の記録を確かめて、スタッフを選んで「承認」を押します。\n2. 給料を払った後に「支払い済みにする」を押します。\n3. 給与ソフト・会計ソフトに入れる時は「CSV」を押します。\n\n働いた時間に、休憩（払わない時間）は入りません。\n当日欠勤・病欠・無断欠勤の日は、働いた日に入りません（CSVには、勤怠の記録と0時間の行で出ます）。\n給与と残業は、会社の週・月度で数えます。\n休暇は、承認した休暇の日数です（期間の先の日も入ります）。CSVには、休暇の種類と、その日のいつものシフトの時間で出ます。\n\nスキマくんは給料を計算しません。\n給料・税金・年金（super）・残業の割増は、CSVを入れた給与ソフトか、税理士・会計士の方で計算します。\n\nCSVは、1日を時間の種類ごとの行に分けて、時間だけを出します（期間の全員）。\n\nチップは2つに分けます。\n・渡すチップ：業者が受け取ったチップを分けた額です。支払い済みにすると、分け方が固まります。\n・申告チップ：スタッフが直接受け取ったチップです。業者は払いません。給与の書類で使う時のために出します。','給与の説明'));
  const pick=r=>{const box=el('input',{type:'checkbox','aria-label':nameOf(r.who)+'を選ぶ'});box.checked=picked.has(r.who);box.disabled=!can(r);box.addEventListener('change',()=>{box.checked?picked.add(r.who):picked.delete(r.who);paint();});return box;};
  const gone=w=>!people(name).includes(w);
  grid.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-close'},
   el('thead',{},el('tr',{},el('th',{scope:'col',class:'rough-shift-no',text:'No.'}),el('th',{scope:'col',class:'is-pick'},all),el('th',{scope:'col',text:'スタッフ'}),el('th',{scope:'col',text:'状態'}),el('th',{scope:'col',class:'is-num',text:'勤務日数'}),el('th',{scope:'col',class:'is-num',text:'働いた時間'}),el('th',{scope:'col',class:'is-num',text:'休憩'}),el('th',{scope:'col',class:'is-num',text:'休暇'}),el('th',{scope:'col',class:'is-num',text:'渡すチップ'}),el('th',{scope:'col',class:'is-num',text:'申告チップ'}))),
   el('tbody',{},sheets.map(r=>{const [t,c]=STATE_OF(r);
    return el('tr',{},el('td',{class:'rough-shift-no',text:String(staffNo(r.who)??'—')}),el('td',{class:'is-pick'},pick(r)),el('th',{scope:'row'},el('div',{class:'rough-shift-name'},clipText(nameOf(r.who)),gone(r.who)?el('span',{class:'rough-shift-tag',text:'削除済み'}):null)),
     el('td',{},el('span',{class:'rough-bk-dot is-'+c},t)),el('td',{class:'is-num',text:r.days?r.days+'日':'—'}),el('td',{class:'is-num',text:r.days?hoursText(r.mins/60):'—'}),el('td',{class:'is-num',text:r.brk?hoursText(r.brk/60):'—'}),
     el('td',{class:'is-num',text:r.leave?r.leave+'日':'—'}),el('td',{class:'is-num',text:r.tipPay>0.004?money(r.tipPay):'—'}),el('td',{class:'is-num',text:r.tipOwn>0.004?money(r.tipOwn):'—'}));}).concat(sheets.length?[]:[noneRow(10)])))));
 }
 node.append(bar,kpis,filters,grid,foot);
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
 if(!show&&/^\d{4}-\d{2}-\d{2}$/.test(day||'')){if(query.get('view')==='done')mode='done';const who=idOf(query.get('who')||'');if(admin||who===idOf(name)){markDay=who+'|'+day;monday=mondayOf(new Date(day+'T12:00'));paint();}}
 if(mark||markDay)setTimeout(()=>node.querySelector('tr.is-marked,td.is-marked')?.scrollIntoView({block:'center'}),0);
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);addEventListener('rough-shifts',onChange);
 // 打刻くん (another tab; 2026-12-15 本人「どこのページにも表示させてる方がいい」): 管理者権限以上, in the page's head, the same place on
 // every tab; light grey as a way off the page's own steps. Punching for someone is on 出退勤's table (今日の打刻).
 return {title:'勤怠管理',titleIcon:'calendar-alt',headTip,node,refresh:onChange,headerExtra:admin?dakokuLink(DAKOKU,{class:'rough-dakoku-open'}):null,mount(){},
  dispose(){removeEventListener('vendor-settings',onChange);removeEventListener('rough-shifts',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

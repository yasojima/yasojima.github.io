import {sampleNow,busyBookings} from './rough-map-sample.js';
import {HEAT} from './rough-report-parts.js';
import {round2,gstIn,gstStep} from './rough-cents.js';
import {headInfo} from './rough-head.js';
import {BELL,STATE,PAY,AFTER_WORK} from './rough-bell-kinds.js';
import {bellRead,setBellRead,choreId} from './rough-bell-read.js';
import {csvButton} from './rough-csv.js';
import {searchBox} from './rough-search.js';
import {clearEdge,findDialog,findButton,findCount} from './rough-find.js';
import {openBeside} from './rough-beside.js';
import {el,button,select,icon,tileIcon} from './elements.js';
import * as settings from './rough-settings-view.js';
import {sw} from './rough-switch.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {shutDay,withArrival,messageSheet,replyTemplates,servicePrices,gstText,toast,undoToast,settleUndo,confirmPopup,roughDialog,field,clipText,infoTip,tipText,withTip,tipButton,popupFrame,mailExample,mailForSend,mailLabel,bookingDates,bookingDateText,unpaidRule,bookingDocument,companySnapshot,gstIncluded,printDocument,fitPage,payTiming,takesUpfront,depositFor,recurringRule,invoiceRule,MAIL_FROM,mailTime,remindTimes,quoteSignOn,companyDay,companyNoon,money,mailSubject,waitedSubject,termsDue,termsName,tipRule,customFields,fieldsFor,fieldText,fieldControl,requestArchive} from './rough-settings-view.js';
import {keepOnLeave} from './rough-form-page.js';
import {placeOf,isUse} from './rough-customers-data.js';
import {goneCustomers,readStore,intoOf,customerNotesFor,placeNoteFor} from './rough-customers-gone.js';
import {customerHref,plainDialog} from './rough-customers-parts.js';
import {mediaStrip,mediaPanel,mediaText,mediaCounts,openMedia} from './rough-media.js';
import {clockMs,punchOf,putPunch,workingAt,workingFor,workShift,STAFF,soloStaff,TEAMS,idOf,nameOf,payOn,hourlyCostOn,jobTimes,runOf,staffAvatar,awayAt,AWAY_WORD,wall,people as staffPeople} from './rough-staff.js';
import {startFor,stopFor,timerNow,todayOf,workDay,elapsed} from './rough-timers.js';
import {sourceOf,sampleBanner} from './rough-ads.js';
import {parseRoute,routeHash} from '../core/router.js';
import {CARS,SAMPLE_CARS,lacksFor,vehicleLapsed} from './rough-assets.js';
import {markerColor,flags,flagName,quoteMarker,markerMoves,movedMarks} from './rough-settings-extra.js';
import {rowPress,pressText,TAKE,copyable} from './rough-pick-text.js';
import {dialHas} from './rough-dial.js';
import {mailTestAvailable,mailTestOn,setMailTest,sendTestMail} from '../core/test-mail.js';
import {listsFor,packsFor,answerText} from './rough-checklists.js';
import {pastBookings,pastPaid} from './rough-bookings-past.js';
import {countBox} from './rough-count.js';
import {fileBox} from './rough-files.js';
import {personNow,workNow,leftUndone,goes,toldOf} from './rough-visits.js';

// Rough of 予約一覧: one booking per 受付番号, everything about it in one place.
// What the vendor has to act on is listed on the dashboard (needsAction) and
// each item opens the one booking here. Sample rows only, kept in this browser
// tab; nothing is saved on a server. Mail goes out only when the test sending
// is turned on, and only to the one test inbox the confirmation server holds.
export const STATUS={pick:[STATE.noDate,'needs'],offered:[STATE.offered,'waiting'],unpaid:[STATE.unpaid,'waiting'],fixed:[STATE.fixed,'done'],done:[STATE.done,'finished']};
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
// A date with no time yet (Jobber: 「Anytime」) is kept as that day's 00:00.
export const isAnytime=s=>typeof s==='string'&&s.slice(11,16)==='00:00';
const when=s=>{const d=new Date(s);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+(isAnytime(s)?'時間未定':d.getHours()+':'+pad(d.getMinutes()));};
// The list's date and time: month, day and hour each sit in a two-digit slot so the rows line up.
export const listWhen=s=>{const d=new Date(s),n=v=>el('span',{class:'rough-bk-num',text:String(v)});
 return el('span',{class:'rough-bk-listwhen','aria-label':shortWhen(s)},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）',...(isAnytime(s)?['未定']:[n(d.getHours()),':'+pad(d.getMinutes())]));};
const shortWhen=s=>{const d=new Date(s);return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+(isAnytime(s)?'時間未定':d.getHours()+':'+pad(d.getMinutes()));};
const fmt=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
// The sample's clock: buttons act as if it were this moment. Times are kept as ms.
const NOW=sampleNow(+new Date(2026,11,7,18,0)),T=x=>+new Date('2026-'+x.replace(' ','T'));
// The words "GST included" only for a business that has applied for GST（消費税）.
const inGst=text=>gstIncluded()?text:'';
// One name for the price of a booking, wherever it stands.
const totalWord=()=>'合計'+inGst('（GST込み）');
// day: that day's other bookings, as [time, area].
const slot=at=>({at});
// Who can go at that time comes from 勤怠 (rough-staff.js), so a change there shows here at once.
const onShift=at=>workingAt(at);
// The area (suburb) of an address: the part after the street.
const areaOf=a=>{const known=placeOf(a).split(',')[0].trim();if(known&&!/\d/.test(known))return known;
 // No state in it: the last part that is not a number or a street.
 return (a||'').split(',').slice(1).map(s=>s.trim().replace(/\s+\d{4}$/,'')).filter(s=>s&&!/\d/.test(s)&&!/^australia$/i.test(s)).at(-1)||'';};
const areaText=b=>areaOf(b.address);
// Travel time between areas. Production asks a map service on the server; the
// sample works it out from rough positions of each suburb (no outside request).
const PLACES={'Balmain':[-33.858,151.179],'Bondi':[-33.891,151.263],'Chatswood':[-33.797,151.183],'Glebe':[-33.879,151.186],'Manly':[-33.797,151.285],'Newtown':[-33.897,151.179],'Paddington':[-33.884,151.231],'Parramatta':[-33.815,151.003],'Pyrmont':[-33.870,151.194],'Redfern':[-33.893,151.204],'Surry Hills':[-33.885,151.211],'Sydney':[-33.868,151.209],'Ultimo':[-33.879,151.197]};
const driveMins=(p,q)=>{const km=Math.hypot((p[0]-q[0])*111,(p[1]-q[1])*92.6);return Math.max(5,Math.round(5+km*2.8));};
const drive=(a,b)=>{if(a===b)return 5;const p=PLACES[a],q=PLACES[b];return p&&q?driveMins(p,q):null;};
// 地図 (rough-map-data.js) counts its drives with the same sum.
export {PLACES,drive,driveMins,freeFor};
// The vehicles come from 車両の整備 (rough-assets.js).
// Teams are made from the registered staff (in production, in 設定 › 利用者と権限). One person
// may be in more than one team. A booking is assigned to one person or one team; the vehicle is separate.
const teamOf=name=>TEAMS[name]||null;
// The people of a booking, for its 人件費 and チップ: a finished one keeps those who did it (crewDone), so changing a team's members
// later moves none of its amounts; one not finished yet, or finished with none kept, is the team's members now.
const crewOf=b=>b.status==='done'&&b.at&&b.crewDone?.length?[...b.crewDone]:b.staff?[...(teamOf(b.staff)||[b.staff])]:[];
const whoLabel=name=>teamOf(name)?name+'（'+teamOf(name).length+'人）':name;
const membersText=name=>teamOf(name).join('・')+'（'+teamOf(name).length+'人）';
// A team can be chosen only when everyone in it works at that time.
// 所要時間の目安 (Jobber: a visit's start and end; Housecall Pro: the job's duration): the booking's own, or 作業時間 of its service in
// 設定 › サービスと料金, or for a service with none the sample's. It can be changed when assigning.
const SERVICE_HOURS=[['軽トラ',1.5],['1トン',2],['2トン',3],['ハウスクリーニング',3],['オフィス清掃',2],['エアコン',2]];
export const lengthOf=b=>b.len??settings.serviceHours?.(b.service||'')??SERVICE_HOURS.find(([k])=>b.service?.includes(k))?.[1]??2;
const hoursText=h=>{const m=Math.round(h*60);return (m>=60?Math.floor(m/60)+'時間':'')+(m%60?m%60+'分':'');};
// The length typed to the minute, in two boxes, 時間 and 分 (60 minutes or more go over to the hours when left). It stands where a select
// would: value is the hours as text, and 'change' comes as it is typed. While what is typed is no length, value stays the last good one
// and the green button of the window or page says so (lenBad).
const LEN_MAX=23,LEN_BAD=new WeakMap();
// The longest a booking can be, in minutes (23:59).
export const LEN_MOST=LEN_MAX*60+59;
function lenSelect(v,name='所要時間の目安'){
 const h=countBox('',name+'（時間）',{empty:'0',unit:'時間',max:LEN_MAX}),m=countBox('',name+'（分）',{empty:'0',unit:'分',max:999}),node=el('span',{class:'rough-lenbox',role:'group','aria-label':name},h.node,m.node);let good=0;
 const typed=()=>/^\d*$/.test(h.value)&&/^\d*$/.test(m.value)?Number(h.value)*60+Number(m.value):NaN,ok=n=>n>0&&n<=LEN_MOST;
 const put=n=>{h.value=Math.floor(n/60);m.value=n%60;};
 const say=()=>{const n=typed(),bad=ok(n)?'':n>0?'24時間より短くしてください。':'所要時間を入力してください。',f=node.closest('.root-setting-field'),out=f?f.querySelector('.rough-field-error'):node.parentNode?.querySelector('.rough-field-error');
  if(f?.setError)f.setError(bad);else if(out){out.textContent=bad;out.hidden=!bad;}node.classList.toggle('is-bad',!!bad);if(bad)h.input.focus();return bad;};
 LEN_BAD.set(node,()=>!ok(typed())&&say());
 node.addEventListener('input',()=>{const n=typed();if(!ok(n))return;if(node.classList.contains('is-bad'))say();if(n!==good){good=n;node.dispatchEvent(new Event('change'));}});
 // Only the change above is told; the boxes' own, on leaving each, is not.
 node.addEventListener('change',e=>{if(e.target!==node)e.stopImmediatePropagation();},true);
 node.addEventListener('focusout',e=>{if(!node.contains(e.relatedTarget)&&ok(typed()))put(typed());});
 Object.defineProperty(node,'value',{get:()=>String(good/60),set(x){const n=Math.round(Number(x)*60);if(ok(n)){good=n;put(n);}}});
 node.value=v;return node;
}
// The length on show that cannot be taken, said under its boxes.
const lenBad=root=>[...root.querySelectorAll('.rough-lenbox')].some(x=>LEN_BAD.get(x)?.());
document.addEventListener('click',e=>{const box=e.target.closest?.('.rough-dialog footer .primary')?.closest('.rough-dialog');if(box&&lenBad(box)){e.preventDefault();e.stopImmediatePropagation();}},true);
// 下見 (Jobber's assessment): a visit to look before the quote, when the photos and videos are not enough.
const surveyOpen=b=>!!b.survey&&!b.survey.done;
// The people on a booking: its staff, the staff of each added date, and the person for its 下見 still to come.
export const whoOn=b=>[b.staff,...(b.extra||[]).map(x=>x.staff),...(surveyOpen(b)?[b.survey.staff]:[])].filter(Boolean);
// Who goes on an added date: nobody until someone is assigned to it (a one-person business: its person).
const extraWho=(y,x)=>x.staff||(soloStaff()?y.staff:'')||'';
// A work of several dates is completed date by date (Jobber completes each visit): b.daysDone is [{at, t, by}] while a settled date is still
// left, and the last one completed is the whole work's, b.fieldDone. dayDone: the record of one date that ended by itself.
export const workVisits=b=>[...(b.at?[{at:b.at,staff:b.staff||''}]:[]),...(Array.isArray(b.extra)?b.extra:[]).filter(x=>x.ok).map(x=>({at:x.at,staff:extraWho(b,x),x}))].sort((p,q)=>p.at.localeCompare(q.at));
export const dayDone=(b,at)=>(b.daysDone||[]).find(d=>d.at===at)||null;
// The date the end of the whole work (b.fieldDone) was pressed on.
const endedAt=b=>{const f=b.fieldDone,all=workVisits(b);return f?f.at||(all.filter(v=>v.at.slice(0,10)<=dayOfT(f.t)).at(-1)||all[0])?.at:null;};
// After a date is agreed or taken off: the end already pressed becomes that date's alone while a later one is left, and the last one's is the
// whole work's once none is.
function settleDays(b){
 const all=workVisits(b),f=b.fieldDone;
 if(f){const at=endedAt(b);if(!all.some(v=>v.at>at))return;
  b.daysDone=[...(b.daysDone||[]),{...f,at}];delete b.fieldDone;delete b.checkForms;if(b.pack?.closed){const {closed,...now}=b.pack;b.pack=now;}return;}
 if(!b.daysDone?.length||!all.length||all.some(v=>!dayDone(b,v.at)))return;
 const last=dayDone(b,all.at(-1).at);b.daysDone=b.daysDone.filter(d=>d!==last);b.checkForms=formsOf(b);packClose(b);b.fieldDone=last;
}
// The times a booking holds its people: its date and its added dates, each for its length, and a 下見 not done yet. done: that date's work has ended.
export const heldTimes=y=>y.status==='cancelled'?[]:[...(y.at?[{from:+new Date(y.at),who:y.staff,car:y.car,len:lengthOf(y),done:!!dayDone(y,y.at)},...(y.extra||[]).filter(x=>x.ok).map(x=>({from:+new Date(x.at),who:extraWho(y,x),car:y.car,len:lengthOf(y),done:!!dayDone(y,x.at)}))]:[]),
 ...(surveyOpen(y)?[{from:+new Date(y.survey.at),who:y.survey.staff,len:y.survey.len}]:[])].map(x=>({...x,to:x.from+x.len*36e5}));
// Who can take a job: working the whole of it, and not on another booking at any time of it (a team only when all its people are).
// The visits of a 定期 still to be made hold their people too, but not for a visit of the same 定期 (aheadOf). freeMade・carMade: by the
// bookings made only, which plannedVisits and makeNextVisit are told by.
function freeFor(b,at=b.at,hours=lengthOf(b)){
 const free=freeMade(b,at,hours),held=free.length&&!isAnytime(at)?new Set(aheadAt(b,at,hours).flatMap(y=>teamOf(y.staff)||[y.staff])):null;
 return held?.size?free.filter(p=>!held.has(p)):free;
}
// Those visits as bookings of their own (their time, length and people), the days from..to; and those met by a job at that time.
const aheadOf=(b,from,to)=>plannedVisits(from,to).filter(x=>!b?.series||x.b.series!==b.series).map(x=>({...x.b,at:x.at,len:x.len,staff:x.staff,car:x.car,status:'fixed',extra:[],survey:null,fieldDone:null,daysDone:null}));
const aheadAt=(b,at,hours)=>{const from=+new Date(at),to=from+hours*36e5;return aheadOf(b,dayOfT(stepDays(from,-1)),dayOfT(to)).filter(y=>heldTimes(y).some(h=>h.from<to&&from<h.to));};
function freeMade(b,at,hours){
 if(!at)return [];
 if(isAnytime(at))return STAFF.filter(p=>workShift(p.name,at.slice(0,10))).map(p=>p.name);
 // A booking already begun asks who can go now (地図): the work finished before now holds nobody.
 const start=+new Date(at),to=start+hours*36e5,begun=start<NOW&&NOW<to,from=begun?NOW:start,busy=new Set();
 for(const y of visible())if(y!==b&&!(begun&&(y.fieldDone||statusOf(y)==='done')))for(const h of heldTimes(y))if(h.who&&h.from<to&&from<h.to&&!(begun&&h.done))for(const p of teamOf(h.who)||[h.who])busy.add(p);
 return workingFor(at,hours).filter(p=>!busy.has(p));
}
// A vehicle is taken by one booking at a time, as a person is: free when no other booking uses it at any time of the job.
export const carFree=(b,car,at=b.at,hours=lengthOf(b))=>carMade(b,car,at,hours)&&(!car||!at||isAnytime(at)||!aheadAt(b,at,hours).some(y=>y.car===car));
function carMade(b,car,at,hours){
 if(!car||!at||isAnytime(at))return true;const from=+new Date(at),to=from+hours*36e5;
 return !visible().some(y=>y!==b&&heldTimes(y).some(h=>h.car===car&&h.from<to&&from<h.to));
}
// What a new time takes off the assignment: the person who cannot go, the vehicle another booking uses.
const CAR_WHY='その時間に他の予約で使う';
const offAt=(b,at)=>({who:!!b.staff&&!canWork(b.staff,freeFor(b,at)),car:!carFree(b,b.car,at)});
const offLines=(b,at)=>{const x=offAt(b,at);return [x.who?whoLabel(b.staff)+'は、'+dropWhy(b,at)+'ため、行けません。':'',x.car?b.car+'は、'+CAR_WHY+'ため、使えません。':''].filter(Boolean);};
const OFF_SAY='割り当ては解除されます。';
// Who was on a booking that is about to lose them (planCrew reads it).
const crewOff=({staff,car})=>staff?{crewWas:{staff,car:car||''}}:{};
// The booking is at its new time: the assignment that cannot stay goes back to 割り当て未確定 and says why in 途中経過. The part that can
// stay is chosen already when it is assigned again.
function fitAssign(b,stage='fixed'){
 const x=offAt(b,b.at),{staff,car}=b;if(!x.who&&!x.car)return false;
 if(x.who)note(b,'割り当て（'+whoLabel(staff)+'）は'+dropWhy(b,b.at)+'ため、割り当て未確定に戻しました','warn',stage);
 if(x.car)note(b,'車両（'+car+'）は'+CAR_WHY+'ため、'+(staff&&!x.who?'割り当て未確定に戻しました':'解除しました'),'warn',stage);
 if(x.car)b.car='';b.pick={...(staff&&!x.who?{staff}:{}),...(x.car?{}:{car:car||'none'})};Object.assign(b,crewOff({staff,car}));b.staff='';return true;
}
// 担当の変更が必要 (2026-12-13 本人「裏側で勤怠とその割り当てが整合性が合っているかどうか…合っていなかった場合は、鈴のアラートで
// 通知」): a booking whose person, or someone of its team, is off on its day as 勤怠 has it now (当日欠勤・無断欠勤・休暇・休み) or
// comes late after its start, or whose shift no longer takes in the job (its hours changed after the assignment, 2026-12-20).
// One check (awayFor), read by 対応が必要 (needsAction: the dashboard and the bell alike), the
// warning on the booking's 割り当て and the reason an assignment is taken off (dropWhy). It goes once the assignment or 勤怠 is
// changed; opening it does not take it off (it has to be put right). A one-person business: the one person, on every booking.
// The big ones tell the manager the same way: When I Work's Absence asks for the shift to be covered (Find Replacement), and
// Connecteam reassigns the shifts of the late or absent (https://help.wheniwork.com/articles/how-tracking-absences-works ,
// https://help.connecteam.com/en/articles/10378790-monitoring-late-clock-ins ).
const hmOf=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
const dayOfT=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
// The people away for one time of a booking: [{name, kind, min, at}].
// len: the job's hours. A time not yet set (00:00, 時間未定) asks only whether they are there that day.
const endOf=(t,len)=>{const m=Number(hmOf(t).slice(0,2))*60+Number(hmOf(t).slice(3))+Math.round(len*60);return pad(Math.floor(m/60))+':'+pad(m%60);};
const awayFor=(who,t,len)=>(soloStaff()?staffPeople().slice(0,1):teamOf(who)||[who]).map(name=>({name,...awayAt(name,dayOfT(t),...(hmOf(t)==='00:00'?[]:[hmOf(t),endOf(t,len)]))})).filter(x=>x.kind);
const awayWord=x=>x.kind==='late'?'遅刻（'+x.min+'分）':x.kind==='out'?'シフトの時間外（'+(x.from+'〜'+x.to).replace(/(^|〜)0/g,'$1')+'）':AWAY_WORD[x.kind];
// What is said of it: the 本人's words, the reason as 勤怠 has it.
function awayText(b,x){
 const what=x.part==='survey'?'この予約の下見は':x.part==='extra'?'この予約の追加の日時（'+when(x.t)+'）は':'この予約は',late=x.away.length===1&&x.away[0].kind==='late';
 const ask=soloStaff()?'日時を変える時は、予約一覧で予約日時を変更してください。':'ほかのスタッフに替える時は、予約一覧で割り当てを変更してください。';
 const why=late?'勤怠管理では'+awayWord(x.away[0])+'になっていて、予約の始まり（'+hmOf(x.t).replace(/^0/,'')+'）に間に合いません。':'勤怠管理では'+x.away.map(awayWord).join('・')+'になっています。';
 if(soloStaff())return what.replace(/は$/,'の日は、')+why+ask;
 if(!teamOf(x.who))return what+x.who+'さんに割り当てていますが、'+why+ask;
 return what+x.who+'に割り当てていますが、メンバーの'+x.away.map(y=>y.name+'さん'+(x.away.length>1?'（'+awayWord(y)+'）':'')).join('・')+'が、'+(x.away.length>1?'勤怠管理で出られなくなっています。':why)+ask;
}
// Every time of a booking still to come (from today, not finished nor cancelled) whose people are away: {b, part (main・extra・
// survey), who, t, away, text, step (the card of the booking it opens on)}.
export function awayBookings(){
 const today=todayOf(),out=[];
 for(const b of visible()){if(b.status==='cancelled'||statusOf(b)==='done')continue;
  for(const h of heldTimes(b)){if(!h.who||h.done||dayOfT(h.from)<today)continue;
   const part=surveyOpen(b)&&+new Date(b.survey.at)===h.from&&h.who===b.survey.staff?'survey':b.at&&+new Date(b.at)===h.from&&h.who===b.staff?'main':'extra';
   const away=awayFor(h.who,h.from,h.len);if(!away.length)continue;
   // id: for the bell's and the dashboard's read mark; a new reason (欠勤 after 遅刻, another member) is a new line.
   const x={b,part,who:h.who,t:h.from,away,step:part==='survey'?'survey':part==='extra'?'date':'fixed',id:['away',b.no,h.from,part,h.who,...away.map(y=>y.name+':'+y.kind+(y.min||(y.kind==='out'?y.from+y.to:'')))].join('|')};x.text=awayText(b,x);out.push(x);}}
 return out;
}
// The bookings a person goes to on a day ('YYYY-MM-DD') still to come (勤怠's 「この日に割り当ての予約が…」): a one-person business,
// every booking that day.
export const assignedOn=(who,date)=>[...new Set(visible().filter(b=>b.status!=='cancelled'&&statusOf(b)!=='done').filter(b=>heldTimes(b).some(h=>h.who&&dayOfT(h.from)===date&&(soloStaff()||(teamOf(h.who)||[h.who]).includes(nameOf(who))))))];
// The warning sign beside a person on the booking (the same sign as an out-of-date licence): the words of 担当の変更が必要.
const awayMark=(b,part,t)=>{const x=awayBookings().find(y=>y.b===b&&y.part===part&&(t==null||y.t===t));if(!x)return null;
 const mark=el('button',{type:'button',class:'rough-warn rough-warn-inline','aria-label':'注意：'+awayKind()});mark.innerHTML=WARN_SVG;return withTip(mark,x.text.replace(/。(?=.)/g,'。\n'));};
// A name with the sign after it, on the same line (the row keeps its height).
const withAway=(name,mark)=>mark?el('span',{class:'rough-bk-awayname'},name,mark):name;
// Why an assignment cannot stay at a new time: someone off or late as 勤怠 has it (the words of 担当の変更が必要), a team not all
// there, the person on another booking, or not working at that time.
const dropWhy=(b,at)=>{const away=at?awayFor(b.staff,+new Date(at),lengthOf(b)):[];
 if(away.length)return (teamOf(b.staff)?'メンバーの'+away.map(x=>x.name).join('・')+'が':'')+'勤怠管理で'+[...new Set(away.map(awayWord))].join('・')+'になっている';
 return teamOf(b.staff)?'その時間に全員がそろわない':workingFor(at,lengthOf(b)).includes(b.staff)?'その時間に他の予約がある':'その時間に出勤していない';};
export const canWork=(name,working=[])=>teamOf(name)?teamOf(name).every(p=>working.includes(p)):working.includes(name);
const whoNode=(name,cls='')=>teamOf(name)?tipText(whoLabel(name),'メンバー：'+membersText(name),cls):clipText(name,cls);
const sent=(type,t)=>({type,t});
const received=got=>[sent('booking-reply',got),sent('booking-notice',got)];
const BASE=[
 {no:'R-0000001024',via:'gbp',id:'C-000124',name:'Emma Wilson',phone:'+61 2 5550 0124',mail:'emma.wilson@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 2トン車',price:550,address:'24 Crown Street, Surry Hills, NSW 2010',kind:'個人宅',got:T('12-07 09:30'),media:[{kind:'photo',subject:'sofa'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'fridge'},{kind:'video',subject:'room',length:'0:18'}],found:'Google検索',status:'pick',slots:[slot('2026-12-14T10:00'),slot('2026-12-15T13:00'),slot('2026-12-16T09:00')]},
 {no:'R-0000001023',via:'',id:'C-000123',inbox:[{t:T('12-07 11:32'),text:'写真を2枚送ります。冷蔵庫は2階にあります。',media:[{kind:'photo',subject:'fridge'},{kind:'photo',subject:'stairs'}]},{t:T('12-07 15:05'),text:'土曜の午前だと助かります。よろしくお願いします。'}],name:'Noah Taylor',phone:'+61 2 5550 0123',mail:'noah.taylor@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 2トン車',price:550,address:'8 King Street, Newtown, NSW 2042',kind:'個人宅',got:T('12-07 08:15'),media:[{kind:'photo',subject:'boxes'},{kind:'photo',subject:'desk'},{kind:'photo',subject:'wardrobe'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'stairs'},{kind:'video',subject:'stairs',length:'0:24'}],found:'SNS',status:'pick',slots:[slot('2026-12-12T09:00'),slot('2026-12-14T09:00'),slot('2026-12-19T11:00')]},
 {no:'R-0000001022',via:'facebook',id:'C-000098',name:'Olivia Brown',phone:'+61 2 5550 0122',mail:'olivia.brown@example.com',flag:'new',markers:[],service:'不用品回収 軽トラ',price:165,address:'71 Glebe Point Road, Glebe, NSW 2037',kind:'個人宅',got:T('12-06 13:40'),media:[{kind:'photo',subject:'mattress'},{kind:'photo',subject:'boxes'}],slots:[slot('2026-12-10T10:00'),slot('2026-12-11T10:00')],found:'広告媒体',status:'offered',at:'2026-12-17T10:00',late:true,mails:[...received(T('12-06 13:40')),sent('date-confirm',T('12-06 15:05'))]},
 {no:'R-0000001021',via:'google',id:'C-000077',name:'Liam Smith',phone:'+61 2 5550 0121',mail:'liam.smith@example.com',flag:'new',markers:['キャンセル歴あり'],service:'不用品回収 1トン車',price:330,address:'5 Bay Street, Ultimo, NSW 2007',kind:'会社',got:T('12-06 14:05'),media:[{kind:'photo',subject:'desk'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'room'},{kind:'photo',subject:'stairs'}],slots:[slot('2026-12-14T09:00'),slot('2026-12-15T09:00'),slot('2026-12-16T13:00')],found:'Google検索',status:'unpaid',at:'2026-12-14T09:00',staff:'Alex Morgan',car:SAMPLE_CARS[1],overdue:true,mails:[...received(T('12-06 14:05')),sent('payment-link',T('12-06 14:30')),sent('payment-remind',T('12-07 17:30'))]},
 {no:'R-0000001020',via:'',id:'C-000052',inbox:[{t:T('12-07 16:20'),text:'当日は家の前に車を停められないので、裏の駐車場に入ってください。'}],name:'Charlotte Jones',phone:'+61 2 5550 0120',mail:'charlotte.jones@example.com',flag:'new',markers:[],service:'エアコンの取り外し・取り付け',price:150,address:'19 Oxford Street, Paddington, NSW 2021',kind:'個人宅',got:T('12-05 10:20'),media:[],slots:[slot('2026-12-14T14:00'),slot('2026-12-15T10:00'),slot('2026-12-17T14:00')],found:'その他（知人の紹介）',status:'fixed',at:'2026-12-14T14:00',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,mails:[...received(T('12-05 10:20')),sent('payment-link',T('12-05 11:00')),sent('booking-fixed',T('12-05 12:12'))]},
 {no:'R-0000001019',via:'google',id:'C-000031',name:'James Martin',phone:'+61 2 5550 0119',mail:'james.martin@example.com',flag:'new',markers:[],service:'不用品回収 2トン車',price:550,address:'40 Miller Street, Pyrmont, NSW 2009',kind:'個人宅',got:T('12-04 16:30'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'sofa'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'wardrobe'},{kind:'photo',subject:'fridge'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'desk'},{kind:'photo',subject:'stairs'}],slots:[slot('2026-12-12T09:00'),slot('2026-12-14T09:00'),slot('2026-12-18T09:00')],found:'Google検索',status:'fixed',at:'2026-12-12T09:00',paid:true,mails:[...received(T('12-04 16:30')),sent('payment-link',T('12-04 17:00')),sent('booking-fixed',T('12-04 20:41'))]},
 {no:'R-0000001018',via:'gbp',id:'C-000012',name:'Amelia White',phone:'+61 2 5550 0118',mail:'amelia.white@example.com',flag:'new',markers:['要注意'],service:'不用品回収 軽トラ',price:165,address:'3 Darling Street, Balmain, NSW 2041',kind:'個人宅',got:T('12-02 11:00'),media:[{kind:'photo',subject:'sofa'}],found:'Google検索',status:'done',at:'2026-12-06T10:00',staff:'Alex Morgan',car:SAMPLE_CARS[0],paid:true,tips:[{t:T('12-06 12:40'),sum:20,how:'現金',kind:'own',who:['Alex Morgan'],by:'Alex Morgan',self:true},{t:T('12-06 12:45'),sum:15,how:'カード（決済端末）',kind:'company',who:['Alex Morgan'],by:'Alex Morgan',self:true,split:{mode:'even'}}],mails:[...received(T('12-02 11:00')),sent('payment-link',T('12-02 11:20')),sent('booking-fixed',T('12-02 13:02'))]},
 // 定期 (shown only to a vendor switched to 定期利用). The first visit came from the form with a quote; the server made
 // each later one when the visit before it had passed, and told its date and amount (next-visit).
 // Mia Clark: 2週間ごと・1回ごと. Harper Lewis: 毎週・1か月ごと（自動の引き落とし）. Evelyn Moore: 2週間ごと・1か月ごと（自動の引き落としなし：
 // 請求書の送付・決済の案内・催促がメールで届く）. Aria Hughes: a new request, its first date not chosen yet.
 {no:'R-0000000962',series:'S-0001',n:1,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'new',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-03 09:00'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'bed'}],found:'Google検索',status:'done',at:'2026-11-12T10:00',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,mails:[...received(T('11-03 09:00')),sent('payment-link',T('11-03 11:00')),sent('booking-fixed',T('11-03 12:30'))]},
 {no:'R-0000000985',series:'S-0001',n:2,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'used',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-12 10:00'),media:[],found:'Google検索',status:'done',at:'2026-11-26T10:00',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,mails:[sent('next-visit',T('11-12 10:00')),sent('booking-fixed',T('11-23 07:00'))]},
 {no:'R-0000001016',series:'S-0001',n:3,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'used',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-26 10:00'),media:[],found:'Google検索',status:'unpaid',at:'2026-12-10T10:00',staff:'Priya Nair',car:SAMPLE_CARS[0],failed:true,mails:[sent('next-visit',T('11-26 10:00'))]},
 {no:'R-0000000951',series:'S-0002',n:1,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'new',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('10-27 14:00'),media:[{kind:'photo',subject:'desk'},{kind:'photo',subject:'room'}],found:'Googleビジネスプロフィール',status:'done',at:'2026-11-05T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[1],paid:true,mails:[...received(T('10-27 14:00')),sent('payment-link',T('10-29 09:30')),sent('booking-fixed',T('10-29 10:00'))]},
 {no:'R-0000000969',series:'S-0002',n:2,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('11-05 09:00'),media:[],found:'Googleビジネスプロフィール',status:'done',at:'2026-11-12T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[1],paid:true,mails:[sent('next-visit',T('11-05 09:00'))]},
 {no:'R-0000000984',series:'S-0002',n:3,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('11-12 09:00'),media:[],found:'Googleビジネスプロフィール',status:'done',at:'2026-11-19T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[0],paid:true,mails:[sent('next-visit',T('11-12 09:00'))]},
 {no:'R-0000000987',series:'S-0002',n:4,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('11-19 09:00'),media:[],found:'Googleビジネスプロフィール',status:'done',at:'2026-11-26T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[3],paid:true,mails:[sent('next-visit',T('11-19 09:00'))]},
 {no:'R-0000000993',series:'S-0002',n:5,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('11-26 09:00'),media:[],found:'Googleビジネスプロフィール',status:'done',at:'2026-12-03T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[1],paid:true,mails:[sent('next-visit',T('11-26 09:00'))]},
 {no:'R-0000000996',series:'S-0002',n:6,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('12-03 09:00'),media:[],found:'Googleビジネスプロフィール',status:'fixed',at:'2026-12-10T09:00',staff:'Marcus Bell',car:SAMPLE_CARS[1],paid:true,mails:[sent('next-visit',T('12-03 09:00'))]},
 {no:'R-0000000949',n:1,series:'S-0004',via:'google',id:'C-000142',name:'Evelyn Moore',phone:'+61 2 5550 0142',mail:'evelyn.moore@example.com',flag:'new',markers:['定期'],service:'オフィス清掃（2週間ごと）',price:200,address:'55 Liverpool Street, Sydney, NSW 2000',kind:'会社',found:'Google検索',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,media:[{kind:'photo',subject:'desk'}],got:T('10-28 10:00'),status:'done',at:'2026-11-05T13:00',mails:[...received(T('10-28 10:00')),sent('payment-link',T('10-30 09:30')),sent('booking-fixed',T('10-30 10:00'))]},
 {no:'R-0000000970',n:2,series:'S-0004',via:'google',id:'C-000142',name:'Evelyn Moore',phone:'+61 2 5550 0142',mail:'evelyn.moore@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（2週間ごと）',price:200,address:'55 Liverpool Street, Sydney, NSW 2000',kind:'会社',found:'Google検索',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,media:[],got:T('11-05 13:00'),status:'done',at:'2026-11-19T13:00',mails:[sent('next-visit',T('11-05 13:00'))]},
 {no:'R-0000000988',n:3,series:'S-0004',via:'google',id:'C-000142',name:'Evelyn Moore',phone:'+61 2 5550 0142',mail:'evelyn.moore@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（2週間ごと）',price:200,address:'55 Liverpool Street, Sydney, NSW 2000',kind:'会社',found:'Google検索',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,media:[],got:T('11-19 13:00'),status:'done',at:'2026-12-03T13:00',mails:[sent('next-visit',T('11-19 13:00'))]},
 {no:'R-0000000995',n:4,series:'S-0004',via:'google',id:'C-000142',name:'Evelyn Moore',phone:'+61 2 5550 0142',mail:'evelyn.moore@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（2週間ごと）',price:200,address:'55 Liverpool Street, Sydney, NSW 2000',kind:'会社',found:'Google検索',staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,media:[],got:T('12-03 13:00'),status:'fixed',at:'2026-12-17T13:00',mails:[sent('next-visit',T('12-03 13:00'))]},
 {no:'R-0000001025',series:'S-0003',n:1,via:'google',id:'C-000125',name:'Aria Hughes',phone:'+61 2 5550 0125',mail:'aria.hughes@example.com',isNew:true,flag:'new',markers:['定期'],service:'ハウスクリーニング（毎週）',price:140,address:'15 Bondi Road, Bondi, NSW 2026',kind:'個人宅',got:T('12-07 10:10'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'stairs'}],found:'Google検索',status:'pick',slots:[slot('2026-12-15T09:00'),slot('2026-12-16T13:00'),slot('2026-12-17T09:00')]},
 // Same name and address as Amelia White (C-000012), but a new phone and mail: by the rule (name and one of phone, mail or
 // ID) a new customer, shown in 顧客名簿 as a pair to check (Housecall Pro's Manage duplicates).
 {no:'R-0000001026',via:'google',id:'C-000126',name:'Amelia White',phone:'+61 2 5550 0126',mail:'amelia.white.home@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'3 Darling Street, Balmain, NSW 2041',kind:'個人宅',got:T('12-07 11:40'),media:[{kind:'photo',subject:'boxes'},{kind:'photo',subject:'room'}],found:'Google検索',status:'pick',slots:[slot('2026-12-17T10:00'),slot('2026-12-18T13:00'),slot('2026-12-19T09:00')]},
 // A large move the vendor goes to see before quoting (見積もり「あり」の業者だけ: SURVEYED below).
 {no:'R-0000001027',via:'gbp',id:'C-000127',name:'Sienna Ward',phone:'+61 2 5550 0127',mail:'sienna.ward@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'22 Pittwater Road, Manly, NSW 2095',kind:'個人宅',got:T('12-06 10:40'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'sofa'},{kind:'photo',subject:'wardrobe'}],found:'Googleビジネスプロフィール',status:'pick',slots:[slot('2026-12-16T09:00'),slot('2026-12-17T09:00'),slot('2026-12-21T09:00')]},
 // A request left unanswered until every wished time passed (Jobber: an overdue request).
 {no:'R-0000001028',via:'',id:'C-000128',name:'Ethan Clarke',phone:'+61 2 5550 0128',mail:'ethan.clarke@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 軽トラ',price:165,address:'14 Botany Road, Alexandria, NSW 2015',kind:'個人宅',got:T('12-02 09:15'),media:[{kind:'photo',subject:'boxes'}],found:'紹介',status:'pick',slots:[slot('2026-12-05T10:00'),slot('2026-12-06T13:00'),slot('2026-12-07T09:00')]}];
// More finished and fixed samples, so the list shows about a page (25 rows) of bookings.
const MORE=[
 ['Oliver Harris','不用品回収 軽トラ',165,'14 Darling Street, Balmain, NSW 2041','2026-12-01T08:00','Marcus Bell',0,true],
 ['Ava Thompson','不用品回収 1トン車',330,'9 Glebe Point Road, Glebe, NSW 2037','2026-12-02T13:00','Alex Morgan',1,true],
 ['Jack Robinson','エアコンの取り外し・取り付け',150,'31 Campbell Parade, Bondi, NSW 2026','2026-12-03T09:30','Priya Nair',0,true],
 ['Isla Walker','不用品回収 1トン車',330,'2 Victoria Avenue, Chatswood, NSW 2067','2026-12-04T15:30','Marcus Bell',1,true,()=>({giveBack:30})],
 ['William Young','ハウスクリーニング 2寝室',280,'45 Oxford Street, Paddington, NSW 2021','2026-12-05T10:00','Priya Nair',0,true,()=>({extra:60})],
 ['Grace King','不用品回収 2トン車',550,'18 Church Street, Parramatta, NSW 2150','2026-12-05T13:30','Aチーム',2,true,()=>({inbox:[{t:T('12-07 14:05'),text:'領収書の宛名を、会社名の「King & Co」にしてもらえますか？'}]})],
 ['Henry Wright','不用品回収 2トン車',550,'7 The Corso, Manly, NSW 2095','2026-12-08T08:30','Cチーム',2,false,()=>({site:{name:'Daniel Brooks',phone:'+61 2 5550 0409',mail:'daniel.brooks@example.com',remind:true}})],
 ['Chloe Scott','不用品回収 軽トラ',165,'60 Redfern Street, Redfern, NSW 2016','2026-12-08T13:30','Priya Nair',0,false],
 ['Lucas Green','エアコンの取り外し・取り付け',150,'12 Harris Street, Pyrmont, NSW 2009','2026-12-09T09:00','Alex Morgan',0,false],
 ['Zoe Adams','不用品回収 1トン車',330,'88 King Street, Newtown, NSW 2042','2026-12-09T14:00','Marcus Bell',1,false,()=>({inbox:[{t:T('12-06 18:20'),text:'わかりました。当日はよろしくお願いします。'}]})],
 ['Thomas Baker','ハウスクリーニング 2寝室',280,'5 Crown Street, Surry Hills, NSW 2010','2026-12-10T10:30','Alex Morgan',2,false],
 ['Ruby Nelson','不用品回収 2トン車',550,'27 George Street, Sydney, NSW 2000','2026-12-11T08:00','Bチーム',2,false],
 ['Ethan Carter','不用品回収 1トン車',330,'3 Mountain Street, Ultimo, NSW 2007','2026-12-11T13:00','Marcus Bell',1,false],
 ['Sophie Mitchell','不用品回収 軽トラ',165,'40 Hall Street, Bondi, NSW 2026','2026-12-15T09:00','Priya Nair',0,false,()=>({inbox:[{t:T('12-06 15:10'),text:'ソファを1つ追加できますか？金額も教えてください。'}]})],
 ['Max Turner','エアコンの取り外し・取り付け',150,'16 Archer Street, Chatswood, NSW 2067','2026-12-16T15:00','Alex Morgan',0,false,()=>({inbox:[{t:T('12-05 17:45'),text:'犬がいるので、着いたら電話をください。'}]})],
 ['Lily Phillips','不用品回収 1トン車',330,'9 Belgrave Street, Manly, NSW 2095','2026-12-18T10:00','Marcus Bell',1,false,()=>({status:'cancelled',cancelBy:'customer',cancelAt:NOW-3*36e5,staff:'',car:''})],
 ['Leo Campbell','ハウスクリーニング 2寝室',280,'21 Glenmore Road, Paddington, NSW 2021','2026-12-21T11:30','Priya Nair',0,false,got=>({status:'unpaid',paid:false,mails:[...received(got),sent('payment-link',NOW-2*36e5)]})],
 ['Ella Parker','不用品回収 2トン車',550,'6 Macquarie Street, Parramatta, NSW 2150','2026-12-22T08:00','Aチーム',2,false],
 // Its date has passed and nobody pressed 作業を完了 (Jobber's Late visit).
 ['Mason Hall','ハウスクリーニング 2寝室',280,'11 Cope Street, Redfern, NSW 2016','2026-12-06T13:00','Marcus Bell',1,false]];
// The last item, when given, turns a row into another state: cancelled by the customer, a refund,
// an amount raised on site and asked for with an invoice, or a payment link not yet due.
// Some finished samples already have expenses (dump fees, parking), so 経費 has rows to gather.
const EXP={'Oliver Harris':[['処分費','ゴミ処理場（Alexandria）',48]],'Ava Thompson':[['処分費','ゴミ処理場（Alexandria）',64]],'Isla Walker':[['処分費','ゴミ処理場（Alexandria）',86],['駐車料金','現場の前のパーキング',12]],'Grace King':[['処分費','ゴミ処理場（Parramatta）',142]]};
// The medium each extra sample came from, in turn ('' = 不明（直接）: phone, referral, no tag).
const VIA=['google','gbp','','google','flyer','facebook','google','','gbp','google','facebook','','flyer','google','gbp','','google','facebook'];
MORE.forEach(([name,service,price,address,at,staff,car,done,more=()=>({})],i)=>{
 // Received four days before the booking, but never after "now" (a later booking was received a few days ago).
 const n=1015-i,no='R-000000'+String(n).padStart(4,'0'),got=Math.min(+new Date(at)-4*864e5,NOW-(2*864e5+i*3*36e5)),mail=name.toLowerCase().replace(' ','.')+'@example.com';
 BASE.push({no,id:'C-000'+(300+i),name,phone:'+61 2 5550 0'+(300+i),mail,flag:'new',markers:[],service,price,address,kind:'個人宅',got,media:[],found:'Google検索',via:VIA[i%VIA.length],
  status:done?'done':'fixed',at,staff,car:SAMPLE_CARS[car],paid:true,mails:[...received(got),sent('payment-link',got+12e5),sent('booking-fixed',got+72e5)],
  expenses:(EXP[name]||[]).map(([item,memo,sum],k)=>({id:no+'-E'+(k+1),item,memo,t:companyNoon(at.slice(0,10)),changed:+new Date(at)+3*36e5,sum})),...more(got)});
});
// 担当スタッフ Kevin Doyle's job today (he works Mon・Wed・Fri 9:00–15:00), so his 本日の予定, his checklist and photos and
// the notices of his schedule can be tried with his role. Numbered after the others so theirs stay as they were.
{const got=NOW-3*864e5,at='2026-12-07T13:00';
 BASE.push({no:'R-0000001029',id:'C-000319',name:'Hannah Lee',phone:'+61 2 5550 0319',mail:'hannah.lee@example.com',flag:'new',markers:[],service:'不用品回収 軽トラ',price:165,address:'25 Wilson Street, Newtown, NSW 2042',kind:'個人宅',got,media:[{kind:'photo',subject:'boxes'}],found:'Google検索',via:'google',
  status:'fixed',at,staff:'Kevin Doyle',car:SAMPLE_CARS[0],paid:true,mails:[...received(got),sent('payment-link',got+12e5),sent('booking-fixed',got+72e5)]});}
// Kevin's morning job today, already finished (作業完了), so a finished one shows on his 本日の予定 and 勤怠 too.
{const got=NOW-3*864e5+36e5,at='2026-12-07T09:30';
 BASE.push({no:'R-0000001030',id:'C-000320',name:'Oscar Reid',phone:'+61 2 5550 0320',mail:'oscar.reid@example.com',flag:'new',markers:[],service:'不用品回収 軽トラ',price:165,address:'8 Wigram Road, Glebe, NSW 2037',kind:'個人宅',got,media:[{kind:'photo',subject:'boxes'}],found:'Google検索',via:'google',
  status:'done',at,staff:'Kevin Doyle',car:SAMPLE_CARS[0],paid:true,mails:[...received(got),sent('payment-link',got+12e5),sent('booking-fixed',got+72e5)]});}
// A request nobody answered for more than 90 days: put away on its own (Jobber's request auto-archive), so 予約一覧 shows it
// only under アーカイブ済み.
BASE.push({no:'R-0000000901',via:'facebook',id:'C-000321',name:'Ivy Morgan',phone:'+61 2 5550 0321',mail:'ivy.morgan@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'30 Abercrombie Street, Redfern, NSW 2016',kind:'個人宅',got:T('08-20 15:10'),media:[{kind:'photo',subject:'boxes'}],found:'広告媒体',status:'pick',slots:[slot('2026-08-25T10:00'),slot('2026-08-26T13:00')]});
// 保存したカード (Jobber: Collect Payment › the saved card › Charge): a customer who saved a card from their booking's page
// (Jobber's client hub keeps a card on file). A cancellation the vendor checked with a fee still owed, charged from that card;
// and finished work whose invoice is unpaid, on a card the card company declines (Jobber: the invoice stays unpaid, the
// failure is shown, and the business collects another way). Numbered after the others so theirs stay as they were.
{const got=NOW-5*864e5;
 BASE.push({no:'R-0000001031',id:'C-000322',name:'Mia Edwards',phone:'+61 2 5550 0322',mail:'mia.edwards@example.com',flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'4 Cleveland Street, Chippendale, NSW 2008',kind:'個人宅',got,media:[{kind:'photo',subject:'boxes'}],found:'Google検索',via:'google',
  status:'cancelled',cancelBy:'customer',cancelAt:NOW-28*36e5,cancelWhy:'お客様の都合',fee:50,checked:NOW-26*36e5,seen:true,at:'2026-12-08T09:00',staff:'',car:'',paid:false,
  mails:[...received(got),sent('payment-link',got+12e5)],cardAt:got+36e5,cardSample:{brand:'Visa',last4:'4242'}});}
{const got=NOW-6*864e5,at='2026-12-04T10:00';
 BASE.push({no:'R-0000001032',id:'C-000323',name:'Noah Bennett',phone:'+61 2 5550 0323',mail:'noah.bennett@example.com',flag:'new',markers:[],service:'エアコンの取り外し・取り付け',price:150,address:'19 Ross Street, Forest Lodge, NSW 2037',kind:'個人宅',got,media:[],found:'Google検索',via:'google',
  status:'done',at,staff:'Priya Nair',car:SAMPLE_CARS[0],paid:true,extra:45,mails:[...received(got),sent('payment-link',got+12e5),sent('booking-fixed',got+72e5)],cardAt:got+36e5,cardSample:{brand:'Mastercard',last4:'5100',fail:'カード会社が断りました'}});}
BASE.push(...pastBookings(CARS));
// Sample for the picture only: 18 people who asked for the first time in November, 12 given a quote, 7 of them booked and then called off.
Array.from({length:18},(_,i)=>{const got=+new Date('2026-11-'+String(2+i).padStart(2,'0')+'T10:00'),q=i<12,f=i<7;
 BASE.push({no:'R-0000000'+(401+i),via:'google',id:'C-000'+(801+i),name:['Ruby Hart','Owen Price','Ella Moss','Finn Doyle','Maya Cole','Leo Grant','Tess Ward','Hugo Lane','Nina Shaw','Cody Bell','Iris Webb','Joel Kerr','Anna Boyd','Seth Dunn','Lola Reeve','Troy Nash','Kate Holt','Dean Frost'][i],phone:'+61 2 5550 0'+(801+i),mail:'lead'+(801+i)+'@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'12 Bay Street, Sydney, NSW 2000',kind:'個人宅',got,media:[],found:'Google検索',
  status:'cancelled',cancelBy:'customer',cancelAt:got+4*864e5,staff:'',car:'',at:null,paid:false,...(q?{quote:330}:{}),mails:[{type:'booking-reply',t:got},...(q?[{type:'booking-notice',t:got+6e6,files:['quote']}]:[]),...(f?[{type:'booking-fixed',t:got+2*864e5}]:[])]});});
const MUTABLE=['arrived','daysDone','inbox','service','items','cancelBy','cancelAt','unit','extra','labor','expenses','notes','papers','status','at','staff','car','paid','overdue','late','failed','refunded','mails','events','quote','final','docs','pays','signed','signImg','absent','refunds','seen','pending','chased','bad','cancelWhy','fee','declined','prev','billTo','voided','adjusts','len','charging','survey','site','bads','paysDeleted','moves','checked','checks','checkForms','photos','report','changeAsk','quoteSign','tips','card','unarchived','fields','archived','cardFails','visitOk','fieldDone','pack','expenseN','planAt','address','kind','home','given','crewDone','crewWas'];
// The customer's contact on a booking: kept in the tab too, but no step's 元に戻す changes it (contactChanged).
const CONTACT=['name','phone','mail'],KEPT=[...MUTABLE,...CONTACT];
busyBookings(BASE);
const STORE='sukimakun-preview-bookings';
// What already happened to the samples, for their history (経過).
function pastEvents(b){
 const fixed=(b.mails||[]).find(m=>m.type==='booking-fixed')?.t,out=[];
 if(fixed&&b.paid)out.push({t:fixed-6e4,text:depOf(b)?'お客様の一部入金の決済が完了しました':visitN(b)>1&&seriesOf(b)?.auto?'自動の引き落としで、お客様の支払いが完了しました':'お客様の決済が完了しました',kind:'paid',stage:'pay'});
 // A visit paid ahead with the month (1か月ごと・全額前払い).
 const bill=monthAhead(b)&&visitN(b)>1?seriesOf(b).bills[planKey(b)]:null;
 if(bill?.paid)out.push({t:bill.paid,text:'定期の'+monthName(planKey(b))+'分（'+money(bill.sum)+'）を、'+bill.how+'で受け取りました',kind:'paid',stage:'pay'});
 if(b.staff)out.push({t:(fixed||b.got)+36e5,text:'割り当てを '+whoLabel(b.staff)+'、車両を '+(b.car||'なし')+' にしました',stage:'fixed'});
 if(b.status==='done')out.push({t:+new Date(b.at)+3*36e5,text:'作業を完了しました',kind:'done',stage:'done'});
 if(b.failed)out.push({t:NOW-36e5,text:'定期の自動引き落としに失敗しました',kind:'warn',stage:'pay'});
 if(b.overdue||payLate(b))out.push({t:Math.min(toldDue(b,'pay')??Infinity,(b.mails.find(m=>m.type==='payment-remind')?.t||NOW)-6e4),text:'決済の期日を過ぎました',kind:'warn',stage:'pay'});
 if(replyLate(b))out.push({t:Math.min(toldDue(b,'reply')??NOW,NOW),text:'お客様の返事の期日を過ぎました',kind:'warn',stage:'date'});
 if(b.cancelBy==='customer')out.push({t:b.cancelAt,text:'お客様が予約をキャンセルしました',kind:'warn',stage:'pay'});
 return out;
}
const DATE_MAILS=['date-confirm','date-ask','quote-yes','payment-link','booking-fixed'];
// Samples where the vendor changed the amount after looking at the photos and attached a quote.
// Samples with a 下見 already set: the day, its length and who goes.
const SURVEYED={'R-0000001027':{at:'2026-12-09T10:00',len:1,staff:'Marcus Bell'}};
const QUOTED={'R-0000001022':220,'R-0000001019':640,'R-0000000962':180,'R-0000000951':150};
// The samples follow the vendor's payment timing (切り替えると最初の状態に戻る).
function fresh(){return BASE.map(b=>{
 const x={mails:received(b.got),refunded:0,refunds:[],quote:null,final:null,docs:{},pays:[],signed:'',signImg:'',absent:false,slots:[],banner:sampleBanner(b),...structuredClone(b)};
 if(!pre(x)){
  // 後払い: no payment before the work. A booking waiting for payment is simply fixed.
  const link=x.mails.find(m=>m.type==='payment-link');
  x.mails=x.mails.filter(m=>!['payment-link','payment-remind'].includes(m.type));
  if(x.status==='unpaid'){x.status='fixed';x.overdue=false;x.failed=false;if(visitN(x)<=1)x.mails.push(sent('booking-fixed',link?link.t:x.got+36e5));}
  // The next-visit mail already fixed a later visit of a 定期; there is nothing to confirm after it.
  if(visitN(x)>1)x.mails=x.mails.filter(m=>m.type!=='booking-fixed');
  x.paid=false;
 }
 if(QUOTED[x.no]&&vendorSetting('quote')==='on'){
  x.quote=QUOTED[x.no];x.docs.quote=issue(x.got+18e5);
  const i=x.mails.findIndex(m=>DATE_MAILS.includes(m.type)),m=x.mails[i];
  // 後払いで金額を直した時は、見積書の後に「はい」を待ってから確定する。
  if(m&&m.type==='booking-fixed'&&!pre(x)){const t=m.t-3*36e5;x.mails.splice(i,0,{...sent('quote-yes',t),files:['quote']});x.yes=m.t-6e4;}
  else if(m)m.files=['quote'];
 }
 // The lines start as the service (at the quote's amount when one was attached).
 x.items=[svcItem(x,x.quote??x.price)];
 if(SURVEYED[x.no]&&vendorSetting('quote')==='on'){const v=SURVEYED[x.no],t=x.got+2*36e5;x.survey={...v,t};x.mails.push({...sent('survey-fixed',t),vals:{'下見の日時':when(v.at)}});}
 const fixedAt=x.mails.find(m=>m.type==='booking-fixed')?.t;
 if(isRec(x))x.unit=seriesOf(x).unit||undefined;
 if(pre(x)&&x.paid){const bill=monthAhead(x)?seriesOf(x).bills[keyOf(x.at)]:null;
  x.pays.push(bill?{t:bill.paid,how:bill.how,sum:workSum(x),label:'定期（'+monthName(keyOf(x.at))+'分）'}:{t:fixedAt-6e4,how:visitN(x)>1&&seriesOf(x).auto?'自動の引き落とし':'決済リンク',sum:upfrontSum(x),label:payLabel(x)});
  // Its receipt went just after the confirmation (a receipt after each payment before the work, payReceipt).
  if(!bill){const p=x.pays.at(-1),rest=makePayRc(x,p,fixedAt+6e4,workSum(x));x.mails.push({...sent('receipt-mail',fixedAt+6e4),files:['payrc@'+p.rc.n],vals:{'作業の前':'あり','金額':money(p.sum),...(rest>0.004?{'残りの金額':money(rest)}:{})}});}}
 // 全額前払い・1か月ごと: each month's receipt went with its payment, on the latest visit made by then.
 if(isRec(x)&&before()&&!deposit())for(const [k,bill] of Object.entries(seriesOf(x).bills))
  if(bill.paid&&x.got<=bill.paid&&!BASE.some(y=>y.series===x.series&&y.n>x.n&&y.got<=bill.paid))x.mails.push({...sent('month-receipt',bill.paid),files:['monthrc@'+k],month:k});
 x.events=pastEvents(x);
 if(x.yes)x.events.push({t:x.yes,text:'お客様が「はい」を押しました',kind:'',stage:'date'});
 if(x.survey)x.events.push({t:x.survey.t,text:'下見を追加しました：'+when(x.survey.at)+'（'+hoursText(x.survey.len)+'・'+whoLabel(x.survey.staff)+'）',stage:'survey'});
 if(x.status==='done'){
  const t=+new Date(x.at)+3*36e5;// An amount raised on site (x.extra, a number only in the samples) is a line added at 作業を完了.
  if(typeof x.extra==='number')x.items.push({name:'現地での追加の作業',desc:'',qty:1,unit:x.extra,cost:0});x.final=itemsTotal(x.items);x.signed=x.name;
  const rest=x.final-taken(x);
  // 1か月ごと: the money moves with the month's bill, not per visit (no paper or mail of its own).
  if(monthly(x)){const k=keyOf(x.at),bill=seriesOf(x).bills[k];
   if(monthAfter(x)&&bill){x.docs.month=issue(bill.t,k);x.mails.push({...sent('month-bill',bill.t),files:['month'],month:k});
    if(bill.paid){x.pays.push({t:bill.paid,how:bill.how,sum:rest,label:'定期（'+monthName(k)+'分）'});x.events.push({t:bill.paid,text:'お客様が'+monthName(k)+'分の請求（'+money(bill.sum)+'）を、まとめて支払いました',kind:'paid',stage:'take'});
     x.mails.push({...sent('month-receipt',bill.paid),files:['monthrc@'+k],month:k});}}
   x.paid=!!bill?.paid||monthAhead(x)&&x.paid;}
  else if(x.extra){x.paid=false;x.docs.invoice=issue(t+6e4);x.mails.push({...sent('invoice-mail',t+6e4),files:['invoice']});}
  // 自動の引き落とし (後払い・一部入金): chosen when paying the first visit's invoice (後払い) or the deposit (一部入金); the later work
  // was charged after it and the receipt went.
  else if(autoAfter(x)&&rest>0){
   const link=!before()&&visitN(x)===1,at=t+(link?2*36e5:6e4);x.docs.invoice=issue(t+3e4);
   if(link)x.mails.push({...sent('invoice-mail',t+3e4),files:['invoice']});
   x.pays.push({t:at,how:link?'決済リンク':'自動の引き落とし',sum:rest,label:AFTER_WORK});
   x.events.push({t:at,text:link?'お客様の決済（'+money(rest)+'）が完了しました。今後は自動で支払います':'自動の引き落としで、お客様の支払い（'+money(rest)+'）が完了しました',kind:'paid',stage:'take'});
   x.paid=true;x.docs.receipt=issue(at+6e4);x.mails.push({...sent('receipt-mail',at+6e4),files:['receipt']});}
  else{
   if(rest>0){x.pays.push({t:t+3e4,how:'カード（決済端末）',sum:rest,label:AFTER_WORK});x.events.push({t:t+3e4,text:'カード（決済端末）で '+money(rest)+' を受け取りました',kind:'paid',stage:'take'});}
   x.paid=true;x.docs.receipt=issue(t+6e4);x.mails.push({...sent('receipt-mail',t+6e4),files:['receipt']});
  }
  // A refund after the receipt: its reason, the adjustment note (or the receipt made again) and 返金のお知らせ, as refund().
  if(x.giveBack){const r=t+864e5,why='作業の一部を行わなかったため';x.refunded=x.giveBack;x.refunds=[{t:r,sum:x.giveBack,label:'返金',pay:x.pays.length-1,how:x.pays.at(-1)?.how}];x.events.push({t:r,text:money(x.giveBack)+' を返金しました',kind:'refund',stage:'take'});
   const on=paperOf(x),k=on?refundPaper(x,{...on,sum:x.giveBack},why,r):null;if(k)x.refunds[0].paper=paperRef(x,k);
   x.mails.push({...sent('refund-mail',r),files:[k],vals:{'返金の金額':money(x.giveBack),'返金の理由':why,'添付の書類':k==='receipt'?'領収書':'調整書'}});
   x.events.push({t:r,text:(k==='receipt'?'返金を載せた領収書':'調整書')+'を作り、お客様に送りました',kind:'',stage:'take'});}
 }
 // An invoice past its due date: the server has marked it, and sent the follow-ups due by now.
 if(x.cardSample)sampleCard(x);
 if(['done','cancelled'].includes(x.status)&&!x.paid&&x.docs.invoice&&!monthly(x)){const due=invDue(x);
  if(x.paidAfter)pastPaid(x);else if(dayEnd(due)<NOW){x.overdue=true;x.events.push({t:dayEnd(due),text:'請求書の支払いの期日（'+(new Date(due).getMonth()+1)+'月'+new Date(due).getDate()+'日）を過ぎました',kind:'warn',stage:takeStage(x)});
   invoiceRule().chase.forEach((n,i)=>{const at=due+n*864e5;if(at<=NOW){x.chased=i+1;x.mails.push(sent('invoice-remind',at));}});}}
 delete x.yes;delete x.extra;delete x.giveBack;delete x.cardAt;delete x.cardSample;return x;});}
// A document keeps the company details of the moment it was made.
const issue=(t,key)=>({t,issuer:companySnapshot(),...(key?{key}:{})});
// When the money is taken (one switch per vendor, set by us): 後払い, 一部入金 or 全額前払い.
const before=()=>takesUpfront();
const deposit=()=>payTiming()==='deposit';
// ---- 定期 (2026-12-10 本人と合意。大手〔Jobber・Housecall Pro・ServiceTitan・Simpro〕と同じ形) ----
// One series per customer who asked for 定期. Each visit is its own booking (受付番号), made by the server when the visit
// before it has passed; the series holds what they share. 1回の金額 is the first visit's quote (or the form's price) and
// changes only after the customer's 「はい」. 請求 (1回ごと／1か月ごと) is chosen per customer and starts from 設定 › 決済と請求.
// When the money is taken still follows the vendor's 支払いの時期.
const SERIES_BASE={'S-0001':{every:14,unit:'visit',auto:true},'S-0002':{every:7,unit:'month',auto:true},'S-0003':{every:7,unit:null,auto:false},'S-0004':{every:14,unit:'month',auto:false}};
let SERIES={};
// The month bills of the samples, as each payment timing would have them.
function freshSeries(){
 const out=Object.fromEntries(Object.entries(SERIES_BASE).map(([id,x])=>[id,{id,...x,price:null,bills:{},change:null}]));
 out['S-0002'].bills=before()&&!deposit()?{'2026-11':{t:T('10-29 10:00'),count:4,sum:600,paid:T('10-29 10:00'),how:'決済リンク'},'2026-12':{t:T('11-30 07:00'),count:5,sum:750,paid:T('11-30 07:00'),how:'自動の引き落とし'}}
  :{'2026-11':{t:T('11-30 07:00'),count:4,sum:600-(deposit()?depositFor(150):0),paid:T('12-02 11:20'),how:'決済リンク'}};
 // Evelyn Moore pays each month by the link in the mail (no card kept); December's work is billed at the month's end.
 // Every two weeks from 11月5日: November has two visits (5・19), December three (3・17・31).
 out['S-0004'].bills=before()&&!deposit()?{'2026-11':{t:T('10-30 10:00'),count:2,sum:400,paid:T('10-30 10:00'),how:'決済リンク'},'2026-12':{t:T('11-30 07:00'),count:3,sum:600,paid:T('12-01 09:40'),how:'決済リンク'}}
  :{'2026-11':{t:T('11-30 07:00'),count:2,sum:400-(deposit()?depositFor(200):0),paid:T('12-03 10:15'),how:'決済リンク'}};
 for(const s of Object.values(out))for(const [k,x] of Object.entries(s.bills))if(x.paid)x.rc=issue(x.paid,k);
 return out;
}
const isRec=b=>!!b?.series;
const seriesOf=b=>b?.series?SERIES[b.series]:null;
const visitN=b=>b?.n||0;
const seriesBookings=id=>BOOKINGS.filter(b=>b.series===id).sort((x,y)=>x.n-y.n);
const unitOf=b=>b.unit||seriesOf(b)?.unit||recurringRule().cycle;
const UNIT_NAMES={visit:'1回ごと',month:'1か月ごと'};
const everyText=s=>({7:'毎週',14:'2週間ごと',28:'4週間ごと'})[s.every]||s.every+'日ごと';
// 1回の金額: the first visit's quote (or form price) until a change the customer said 「はい」 to.
const planPrice=s=>s.price??(f=>f?f.quote??f.price:0)(seriesBookings(s.id)[0]);
// 一部入金 is taken once, at the first visit; later visits are paid after the work (Jobber: the deposit goes on the first invoice only).
// Nothing is asked before the work for a booking of $0 (the whole price taken off).
const depOf=b=>deposit()&&!b.csv&&visitN(b)<=1&&(workSum(b)>0.004||taken(b)>0.004);
// 自動の引き落とし (Jobber Automatic Payments, 2026-12-11 本人と合意): offered to 定期 customers whatever the payment timing, when the
// vendor's payment company can keep a card (the sample vendor can; 設定 turns it off). The customer says yes when paying by link.
// When and how much is ours: 1回ごと after the work (後払い・一部入金) or before the visit (全額前払い); 1か月ごと on the month's day.
const autoOffer=()=>recurringRule().auto!=='off';
// 自動の引き落とし needs the customer's written consent before the card is kept (Square: card on file). What was agreed,
// as the customer read it: which amount and when it is taken, and how a change is made.
function consentText(s,unit){
 const r=recurringRule(),ahead=before()&&!deposit(),day=v=>v==='end'?'月末':v+'日',price=money(planPrice(s));
 const when=unit==='month'?(ahead?'毎月'+day(r.payDay)+'に、翌月のご予約の分（1回 '+price+' × 翌月の回数）を':'毎月'+day(r.billDay)+'に、作業が完了し、まだお支払いいただいていない分（1回 '+price+' × 回数）を')
  :ahead?'毎回、ご予約の'+r.lead+'日前に、1回分（'+price+'）を':'毎回、作業の後に、その回の金額（1回 '+price+'。追加の作業があれば、その分も）を';
 return '定期のご利用料金を、'+when+'、ご登録のカードから自動で引き落とすことに同意します。\n1回の金額やお支払いの単位を変える時は、メールでお知らせし、「はい」をいただいた後のご予約から変えます。';
}
const agree=(s,b,t)=>{s.auto=true;s.consent={t,text:consentText(s,s.unit||unitOf(b))};};
// The samples that pay automatically agreed at their first payment.
const consentOf=s=>s.consent||(s.auto&&SERIES_BASE[s.id]?.auto?{t:seriesBookings(s.id)[0]?.pays?.[0]?.t??null,text:consentText(s,s.unit||recurringRule().cycle)}:null);
const autoAfter=b=>isRec(b)&&autoOffer()&&!!seriesOf(b)?.auto&&(!before()||deposit());
// 全額前払い・1回ごと: from the 2nd visit the card is charged so many days before the visit (設定's lead), as consentText says. The day is
// read from the visit's date as it stands, so a date changed moves it. A visit already asked by the payment link (its charge failed, or
// its date was decided again) is paid by that link, never by both.
// A customer who pays each visit by hand is sent the payment link on that same day (recValues says so in the visit's mail).
const leadVisit=b=>isRec(b)&&before()&&!deposit()&&!monthly(b)&&visitN(b)>1&&!b.failed&&!lastSent(b,'payment-link');
const autoVisit=b=>leadVisit(b)&&autoOffer()&&!!seriesOf(b)?.auto;
const leadAhead=b=>leadVisit(b)&&statusOf(b)==='unpaid'&&!!b.at;
const autoAhead=b=>leadAhead(b)&&autoVisit(b);
const chargeAt=b=>{const d=new Date(stepDays(b.at,-recurringRule().lead));d.setHours(7,0,0,0);return Math.max(+d,later(b));};
const pre=b=>before()&&!b.csv&&!(deposit()&&visitN(b)>1);
const monthly=b=>isRec(b)&&unitOf(b)==='month';
// 1か月ごと: paid ahead, the next month's visits together (全額前払い, as rent), or billed for the month's finished work (後払い・一部入金).
const monthAhead=b=>monthly(b)&&before()&&!deposit();
const monthAfter=b=>monthly(b)&&!monthAhead(b);
const keyOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1);};
const keyDay=t=>{const d=new Date(t);return keyOf(t)+'-'+pad(d.getDate());};
// 「この予約だけ変える」 moves one visit off the 定期's schedule: planAt keeps the date it had there. The next visit is counted
// from that date, and a month paid ahead (全額前払い) stays the month the visit was paid with (Jobber: only this visit moves).
const plannedAt=b=>b.planAt??b.at,planKey=b=>keyOf(plannedAt(b));
const monthName=k=>Number(k.slice(5,7))+'月';
const nextKey=k=>{const [y,m]=k.split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+pad(m+1);};
const stepDays=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return +d;};
// The visit times of a series up to the end of a month: from its first visit and how often. Each 頻度・日時を変更 (moves) keeps
// the old schedule up to its cut and starts the new one at its first visit (from).
function scheduleTo(s,start,key){
 const t0=+new Date(start),all=s.moves||[],moves=all.filter(m=>m.from>t0),out=[],prior=all.filter(m=>m.from<=t0).at(-1);
 const stop=untilOf(s);
 [{from:t0,every:prior?prior.every:all[0]?.was??s.every},...moves].forEach((g,i)=>{for(let t=g.from;t<(moves[i]?.cut??Infinity)&&keyOf(t)<=key&&t<=stop;t=stepDays(t,g.every))out.push(t);});
 return out;
}
// 定期の終わり (Jobber: a recurring job ends on a date, or never): the last day a visit can be on.
const untilOf=s=>s.until?dayEnd(+new Date(s.until+'T00:00')):Infinity;
function datesIn(s,key,from){const first=seriesBookings(s.id)[0],start=from??(first&&plannedAt(first));return start?scheduleTo(s,start,key).filter(t=>keyOf(t)===key):[];}
// The visit after the last one the server has made (none once the 定期 is ended): on the schedule the last one is on,
// or the first visit of a 頻度・日時を変更 that starts before that.
function nextVisit(s){
 // Visits taken off when the 定期 ended stay off; after 定期を再開 the schedule goes on from the last one kept.
 if(s.ended)return null;const last=seriesBookings(s.id).filter(x=>x.cancelBy!=='business').at(-1);if(!last?.at)return null;
 return stepOn(s,+new Date(plannedAt(last)));
}
// The time on the schedule after one of its times (none past the end day).
function stepOn(s,at){
 const moves=s.moves||[],on=moves.filter(m=>m.from<=at).at(-1),t=stepDays(at,on?on.every:moves[0]?.was??s.every),m=moves.find(m=>m.from>at);
 const n=m&&t>=m.cut?m.from:t;return n<=untilOf(s)?n:null;
}
// The visits of the 定期 still to be made (Jobber puts a recurring job's visits on the schedule ahead of time), so that their time is not
// taken for an open one: [{b, at, len, staff, car}] of the days from..to ('YYYY-MM-DD'), in time order. b is the newest booking of its
// 定期. The times are the ones nextVisit will give one after another, the length and the people the ones makeNextVisit will give
// (as the bookings made stand: with someone who cannot go then, no one). Nothing is made, mailed or counted from them.
// A newest visit whose new date waits to be decided again keeps its place on the schedule (planAt), and so do those after it.
// Who goes on a 定期 (Jobber: the people are assigned to the recurring job itself): the ones on its newest visit that has anyone, so a
// day they could not go, or a visit called off, leaves that visit alone without them. crewWas: who was on a visit when they came off it
// by themselves (fitAssign, a cancel); no one ('') when the vendor took them off (割り当てを解除), and then no one goes on.
const planCrew=s=>{for(const v of seriesBookings(s.id).reverse()){if(v.staff)return {staff:v.staff,car:v.car||'',of:v};if(v.crewWas)return {...v.crewWas,of:v};}return {staff:'',car:''};};
export function plannedVisits(from,to){
 const out=[],list=visible();
 for(const id of new Set(list.filter(isRec).map(b=>b.series))){
  const s=SERIES[id],b=list.filter(x=>x.series===id&&x.cancelBy!=='business').sort((x,y)=>x.n-y.n).at(-1);
  if(!s||s.ended||!b||!plannedAt(b)||!planStarted(s))continue;
  const len=planLen(s,b),{staff,car}=planCrew(s);
  for(let t=stepOn(s,+new Date(plannedAt(b)));t!=null&&keyDay(t)<=to;t=stepOn(s,t)){if(keyDay(t)<from)continue;
   const at=localAt(t),go=!!staff&&canWork(staff,freeMade(b,at,len))&&carMade(b,car,at,len);out.push({b,at,len,staff:go?staff:'',car:go?car:''});}}
 return out.sort((p,q)=>p.at.localeCompare(q.at));
}
// 所要時間 of the next visits (as planItems for the lines): the first visit's, not one changed for a single visit since. With the service
// changed since, the new service's own.
const plainService=t=>(t||'').replace(/（(毎週|\d+週間ごと|\d+日ごと)）$/,'');
const planLen=(s,b)=>{const first=seriesBookings(s.id)[0];return first&&plainService(first.service)===plainService(b.service)?lengthOf(first):lengthOf({service:b.service});};
// The server makes a 定期's next visit once the visit before it has passed (made is when): the same customer, place and
// billing at the plan's price (no quote from the 2nd visit), assigned as the visits before (planCrew) when that person or team can
// work then, and told with 次回の予約のお知らせ. How it is paid follows the payment timing and the billing unit: 1回ごと
// under 全額前払い waits for its payment; 1か月ごと under 全額前払い is paid with its month (paid already, or when it is);
// the rest is paid after the work. The sample's step stands in for the server.
// The lines of a 定期's visits (Jobber: each visit of a recurring job carries the job's line items): the first visit's, as they
// were agreed. Lines put right at the end of its work count only when they come to the same price (the GST-free part split
// off, say); extra work, or a cut made on the day, is that visit's alone (s.items: the lines before that change). A price
// changed since goes on the service's line.
const plain=list=>list.map(({opt,pick,...x})=>({...x}));
function keepPlanItems(b){const s=seriesOf(b);if(s&&visitN(b)<=1&&!s.items)s.items=plain(itemsOf(b));}
function planItems(s,x){
 const first=seriesBookings(s.id)[0],price=planPrice(s),fits=l=>!!l?.length&&Math.abs(itemsTotal(l)-price)<0.005,now=first?plain(itemsOf(first)):[];
 if(fits(now))return now;if(fits(s.items))return plain(s.items);
 const list=(s.items||now).filter(l=>!isDiscount(l)).map(l=>({...l})),svc=list.find(l=>l.svc)||list[0],unit=svc?round2((svc.unit*(Number(svc.qty)||1)+price-itemsTotal(list))/(Number(svc.qty)||1)):0;
 if(svc&&unit>0.004){svc.unit=unit;if(fits(list))return list;}
 return [svcItem(x||{service:first?.service||'',price})];
}
// The part of a visit's price that is taxable, for a date of the 定期 with no booking of its own.
const planShareOf=(s,items)=>{const l=items||planItems(s),t=itemsTotal(l);return t>0.004?Math.min(1,taxableSum(l)/t):1;};
function makeNextVisit(s){
 const list=seriesBookings(s.id),last=list.filter(x=>x.cancelBy!=='business').at(-1),at=nextVisit(s);if(!last?.at||!at)return null;
 const t=Math.max(Math.min(+new Date(last.at),+new Date(plannedAt(last))),later(last)),no='R-'+String(Math.max(...BOOKINGS.map(x=>Number(x.no.slice(2))))+1).padStart(10,'0');
 const same=Object.fromEntries(['via','id','name','phone','mail','markers','service','address','to','kind','found','billTo','site'].filter(k=>last[k]!=null).map(k=>[k,structuredClone(last[k])]));
 const x={no,mk:markerMoves().length,series:s.id,n:visitN(list.at(-1))+1,flag:'used',...same,price:planPrice(s),unit:s.unit||undefined,got:t,made:t,media:[],status:'fixed',at:localAt(at),staff:'',car:'',paid:false,
  mails:[],events:[],refunded:0,refunds:[],quote:null,final:null,docs:{},pays:[],signed:'',signImg:'',absent:false,slots:[],extra:[]};
 x.items=planItems(s,x);const len=planLen(s,last);if(len!==lengthOf(x))x.len=len;
 if(monthAhead(x)){const k=keyOf(at),bill=s.bills[k];
  if(bill)x.pays=billDraw(s,k,x.price);
  if(bill?.paid||bill&&taken(x)>=x.price-0.004)x.paid=true;
  else if(bill?.overdue||bill?.failed){x.status='unpaid';x[bill.overdue?'overdue':'failed']=true;}}
 else if(!monthly(x)&&pre(x))x.status='unpaid';
 const crew=planCrew(s),from=crew.of===last?'前の予約':'前',off=crew.staff?{who:!canWork(crew.staff,freeMade(x,x.at,len)),car:!carMade(x,crew.car,x.at,len)}:null,why=!off?'':off.who?from+'の割り当て（'+whoLabel(crew.staff)+'）は'+dropWhy({...x,staff:crew.staff},x.at)+'ため':off.car?from+'の車両（'+crew.car+'）は'+CAR_WHY+'ため':'';
 if(off&&!why){x.staff=crew.staff;x.car=crew.car||'';}else if(off)x.pick={...(off.who?{}:{staff:crew.staff}),...(off.car?{}:{car:crew.car||'none'})};
 BOOKINGS.push(x);
 // Its record starts when it is made (later() alone would start at the sample's now).
 x.events=[{t,text:'定期の次の予約を作りました（'+when(x.at)+'）',kind:'',stage:'got'},...(x.paid?[{t,text:'定期の'+monthName(keyOf(at))+'分として、お支払い済みです',kind:'paid',stage:'pay'}]:[]),
  {t,text:x.staff?'割り当てを '+whoLabel(x.staff)+'、車両を '+(x.car||'なし')+' にしました（'+(from==='前'?'前の割り当て':'前の予約')+'と同じ）':why?why+'、割り当て未確定で作りました':'割り当て未確定で作りました',kind:crew.staff&&!x.staff?'warn':'',stage:'fixed'}];
 log(x,t,'next-visit');
 return x;
}
// The money of a month's bill (1か月ごと). It can come in parts (Jobber: the amount of a payment on an invoice can be lowered, the
// rest stays the invoice's balance, https://help.getjobber.com/en/articles/how-to-collect-payment-on-an-invoice/ ): bill.pays keeps each
// part, bill.paid is set once all of it came. A bill paid at once has no pays of its own.
// The day money came (受け取った日), when it is not the day it was recorded: gotOn (that day's noon on the company's clock). t stays the
// time it was recorded, which says what a refund, a paper and a later bill find already paid (settleRefunds, spread, upTo), so putting
// the day right moves no amount. Every place that shows or counts the day reads gotAt. memo: a line for the business only.
export const gotAt=p=>p.gotOn??p.t;
const gotMore=p=>({...(p.gotOn!=null?{gotOn:p.gotOn}:{}),...(p.memo?{memo:p.memo}:{})});
const billLabel=k=>'定期（'+monthName(k)+'分）';
const billPays=x=>x.pays||(x.paid?[{t:x.paid,how:x.how,sum:x.sum,...gotMore(x)}]:[]);
const billRest=x=>x.paid||x.bad?0:Math.max(0,round2(x.sum-billPays(x).reduce((n,p)=>n+p.sum,0)));
// What came for the month and is on none of its visits yet (全額前払い: the visits not made yet), the first money used first.
function billOpen(s,k){
 const x=s.bills[k];let used=seriesBookings(s.id).flatMap(y=>y.pays||[]).filter(p=>p.label===billLabel(k)).reduce((n,p)=>n+p.sum,0);
 return billPays(x).map(p=>{const v=Math.min(p.sum,Math.max(0,used));used-=v;return {t:p.t,how:p.how,sum:round2(p.sum-v),...gotMore(p)};}).filter(p=>p.sum>0.004);
}
// A visit's part of it, v at most. A month paid in full pays the visit in full, at the visit's own price.
function billDraw(s,k,v){
 const x=s.bills[k],out=[];let rest=v;
 for(const p of billOpen(s,k)){if(rest<=0.004)break;const sum=round2(Math.min(rest,p.sum));out.push({t:p.t,how:p.how,sum,label:billLabel(k),...gotMore(p)});rest=round2(rest-sum);}
 if(x.paid&&rest>0.004){if(out.length)out.at(-1).sum=round2(out.at(-1).sum+rest);else out.push({t:x.paid,how:x.how,sum:rest,label:billLabel(k),...gotMore(x)});}
 return out;
}
// 一部入金 over the price of the first visit (a cut made on the day): the rest of it goes on the 定期's next bill, taken off the
// other visits, and is money to give back only once the 定期 is ended with nothing left to take it off (U22 of the table).
// The payment is split where it stands (was: what came in), so the day and the way it was received stay the same.
function carryCredit(list){
 for(const x of list.filter(x=>left(x)<-0.004))for(const y of list.filter(y=>left(y)>0.004))for(const p of [...(x.pays||[])].reverse()){
  const v=round2(Math.min(-left(x),left(y),p.sum));if(!(v>0.004))continue;
  x.pays=x.pays.map(q=>q===p?{...q,sum:round2(q.sum-v),was:q.was??q.sum}:q);const {rc,was,fee,...rest}=p;y.pays=[...(y.pays||[]),{...rest,sum:v,fee:0,from:x.no}];
  note(x,p.label+'のうち、多く受け取った '+money(v)+' を、受付番号 '+y.no+' の代金に充てました','','take');note(y,'受付番号 '+x.no+' で多く受け取った '+money(v)+' を、この予約の代金に充てました','','take');}
}
// v received on a month's bill: the visits take it from the oldest on (U15 of the table). A visit paid in full is settled. Under
// 全額前払い none is fixed before the whole month came, as one booking paid ahead in part waits for the rest. → the visits it went on.
function billTake(s,k,t,how,v,more={}){
 const x=s.bills[k],all=v>=billRest(x)-0.004,to=[];if(x.pays||!all)x.pays=[...(x.pays||[]),{t,how,sum:v,...more}];else Object.assign(x,more);x.how=how;if(all)x.paid=t;
 for(const y of seriesBookings(s.id).filter(y=>visitN(y)>(monthAhead(y)?1:0)&&!y.paid&&y.at&&y.status!=='cancelled'&&monthOf(y)===k).sort((p,q)=>new Date(p.at)-new Date(q.at))){
  const need=Math.max(0,monthAhead(y)?round2(workSum(y)-(taken(y)-(y.refunded||0))):left(y)),got=billDraw(s,k,need);
  if(got.length){y.pays=[...(y.pays||[]),...got];to.push(y);}
  if(all||!monthAhead(y)&&got.reduce((n,p)=>n+p.sum,0)>=need-0.004){y.paid=true;y.overdue=false;y.failed=false;if(y.status==='unpaid')y.status='fixed';}}
 if(all)monthSettled(s,k);return to;
}
// 1か月ごと・全額前払い: the first payment takes that month's visits from the first one.
const firstMonth=(b,at=plannedAt(b))=>{const n=at?datesIn(seriesOf(b),keyOf(at),at).length:0;return {count:n,sum:round2(n*workSum(b))};};
// The day the money for a month is asked: the month before on the pay day (全額前払い), or the bill day (後払い・一部入金).
const dayOf=(k,day)=>{const [y,m]=k.split('-').map(Number),last=new Date(y,m,0).getDate();return +new Date(y,m-1,day==='end'?last:Math.min(Number(day),last),7);};
const prevKey=k=>{const [y,m]=k.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+pad(m-1);};
const billDate=k=>{const r=recurringRule();return before()&&!deposit()?dayOf(prevKey(k),r.payDay):r.billDay==='end'?dayOf(k,'end'):dayOf(nextKey(k),r.billDay);};
// 後払い・一部入金の1か月ごと: the bill that takes a visit at time t. The bills follow each other from the month of the first
// visit, and each takes the visits before its time (the bill day's morning, 07:00), so it is the first bill not sent yet whose
// time is after the visit: 12月31日 13:00 goes to January's bill when the bill day is the month's end, and with the 15th,
// 1月14日 goes to December's bill (made on 1月15日). The notice, the 定期's table and the bill all ask this one.
const billKeyAt=(s,t)=>{const last=[...Object.keys(s.bills||{}),...(s.noBill||[])].sort().at(-1);let k=last?nextKey(last):keyOf(seriesBookings(s.id)[0]?.at||NOW);while(billDate(k)<=t)k=nextKey(k);return k;};
const billMonth=b=>b.docs?.month?b.docs.month.key:b.at?billKeyAt(seriesOf(b),+new Date(b.at)):'';
// The amount this booking is about: the confirmed one, else the estimate, else the price list.
// 日時を追加 with a fee counts once the customer said 「はい」. The confirmed amount (作業を完了) already holds it.
const extraSum=b=>round2((b.extra||[]).filter(x=>x.ok&&x.add>0).reduce((n,x)=>n+x.add,0));
// ---- 明細 (Jobber's line items: https://help.getjobber.com/en/articles/quote-basics/ ) ----
// A booking holds its lines in one place (b.items): name, description, quantity, unit price (GST included, as every price
// here) and unit cost. It starts with the service from the booking form at the 料金表 price. The quote, the confirmed amount,
// the invoice, the receipt, the adjustment notes and the profit are all made from these lines; a paper keeps a copy of
// them when it is made. The fees of added dates (日時を追加) keep their own payment and show as lines after them.
// The sample's cost of the service line is 35% of its price (a sample value; in production it comes from the 料金表).
const svcItem=(b,unit=b.price)=>({name:b.service,desc:'',qty:1,unit,cost:round2(b.price*0.35),svc:true});
// オプション (Jobber's optional line items on a quote: "Mark as optional"; ticked beside the name, it is recommended and starts
// selected; the client selects or deselects it in client hub and the total follows; once approved, the selected ones become
// ordinary lines and the others are removed. https://help.getjobber.com/en/articles/optional-line-items-on-quotes/ ).
// A line marked opt is one the customer may choose (pick: chosen). Only the lines in force (itemsOf) count anywhere: totals,
// papers, the deposit, 集計 (linesOf). The 料金表 has no options (設定.md, 2026-12-02 本人); only a quote's lines can.
const allItems=b=>b.items||[svcItem(b,b.quote??b.price)];
const picked=x=>!x.opt||!!x.pick;
const itemsOf=b=>allItems(b).filter(picked);
const hasOptions=b=>allItems(b).some(x=>x.opt);
const lineSum=x=>round2((Number(x.qty)||0)*(Number(x.unit)||0));
const itemsTotal=list=>round2(list.reduce((n,x)=>n+lineSum(x),0));
const extraLines=b=>(b.extra||[]).filter(x=>x.ok&&x.add>0).map(x=>({name:'追加の作業（'+md(x.at)+'）',desc:'',qty:1,unit:x.add,cost:0,extra:true}));
// 値引き (Jobber's quote and invoice: Add a Discount, $ or %; Housecall Pro: Add discount). One line of its own at the end of the
// lines (discount: {kind:'$'|'%', v}), its unit the amount taken off (a negative number), so every total, paper and mail adds
// it up as any line. A % is worked out from the lines' subtotal when the lines are saved, and kept as that amount.
// https://help.getjobber.com/en/articles/quote-basics/ ・ https://help.getjobber.com/en/articles/invoice-basics/
const isDiscount=x=>!!x?.discount;
const discountLast=list=>[...list.filter(x=>!isDiscount(x)),...list.filter(isDiscount)];
const discountName=d=>d.kind==='%'?'値引き（'+d.v+'%）':'値引き';
export const linesOf=b=>discountLast([...itemsOf(b),...extraLines(b)]);
const linesCost=b=>round2(linesOf(b).reduce((n,x)=>n+(Number(x.qty)||0)*(Number(x.cost)||0),0));
// The work's own lines, before the added dates: what is asked before the work (and what a quote is for).
// GST（消費税）by line (Jobber's line items: Exempt from tax). A line marked gst:false is GST-free (e.g. AU's GST-free supplies, 仕様書/
// 国別の接続方法.md); every other line is taxable, its price including GST. The GST of a paper is 1/11 of its taxable lines.
const gstFree=x=>x.gst===false;
// A discount is shared between the taxable and the GST-free lines in proportion to their amounts (Housecall Pro: a discount on
// an estimate or invoice with taxable and non-taxable items is applied across them,
// https://help.housecallpro.com/en/articles/2887249-apply-discounts-to-estimates-invoices ).
const taxableSum=list=>{const plain=list.filter(x=>!isDiscount(x)),all=itemsTotal(plain),tax=round2(plain.filter(x=>!gstFree(x)).reduce((n,x)=>n+lineSum(x),0)),off=itemsTotal(list.filter(isDiscount));
 return round2(tax+(all>0.004?off*tax/all:0));};
// The part of a booking's price that is taxable (1 when no line is GST-free), for a paper of another amount (a refund, a
// receipt of a part) and for 集計レポート: its GST is gstIn(amount × gstShare(b)).
export const gstShare=b=>{const all=linesOf(b),t=itemsTotal(all);return t>0.004?Math.min(1,taxableSum(all)/t):1;};
const workSum=b=>itemsTotal(itemsOf(b));
const amount=b=>b.final??round2(workSum(b)+extraSum(b));
// What is asked before the work: the deposit (一部入金), or the whole amount.
// 1か月ごと・全額前払い asks the first payment for the whole first month.
// An 一部入金 the customer was asked for stays as asked, on the mail that asked it (dep), when 設定 changes later; a new price asks anew.
const askedDep=b=>{const d=[...(b.mails||[])].reverse().find(m=>m.dep)?.dep;return d&&Math.abs(d.of-workSum(b))<0.005?d.sum:null;};
const depAsked=(b,type)=>type==='payment-link'&&depOf(b)?{dep:{of:workSum(b),sum:upfrontSum(b)}}:{};
const upfrontSum=(b,at=b.at)=>depOf(b)?askedDep(b)??depositFor(workSum(b)):monthAhead(b)&&visitN(b)===1&&!taken(b)?firstMonth(b,at).sum:workSum(b);
const payLabel=b=>depOf(b)?'一部入金':isRec(b)?'定期':'前払い';
const taken=b=>(b.pays||[]).reduce((n,p)=>n+p.sum,0);
// Payments for the booking itself, without the fees of added dates (日時を追加).
const baseTaken=b=>(b.pays||[]).filter(p=>!p.extra).reduce((n,p)=>n+p.sum,0);
// Added-date fees the customer agreed to pay before that date and has not paid yet. They have their own row and link.
const owedExtra=b=>round2((b.extra||[]).filter(x=>x.ok&&payFirst(x)&&!x.paid).reduce((n,x)=>n+x.add,0));
// What the booking asks for: its amount, or once cancelled, only the cancellation fee (none when there is no fee).
const charge=b=>b.status==='cancelled'?b.fee||0:amount(b);
// Still to receive: the amount less what was received and not given back. A refund after the work, once nothing is left to
// receive on what was asked by then, gives back what came in over it and then lowers the price (a part not done): it opens
// no 残り. Any other refund is asked for again. What is added later is asked from its own time, and changes no refund before it.
// steps: [{sum, since}] (what was asked, and from when; the first has no since). d: when the work was done (null before).
// → {owed, of: Map(refund → {over, low}, or null when it is asked for again)}
function settleRefunds(steps,pays,refunds,d){
 let owed=0;const of=new Map();
 const list=[...steps.map(s=>({t:s.since??-Infinity,o:0,s})),...pays.map(p=>({t:p.t,o:1,p})),...refunds.map(r=>({t:r.t,o:2,r}))].sort((x,y)=>x.t===y.t?x.o-y.o:x.t-y.t);
 for(const {s,p,r} of list){if(s){owed=round2(owed+s.sum);continue;}if(p){owed=round2(owed-p.sum);continue;}
  if(!(d!=null&&r.t>=d&&owed<=0.004)){of.set(r,null);owed=round2(owed+r.sum);continue;}
  const over=round2(Math.min(r.sum,Math.max(0,-owed)));of.set(r,{over,low:round2(r.sum-over)});owed=round2(owed+over);}
 return {owed,of};
}
const stepsOf=b=>{const bases=basesOf(b),v=charge(b);return [null,...bases].map((base,n)=>({since:base?.t,sum:round2((bases[n]?bases[n].sum:v)-(base?.sum||0))}));};
const left=b=>settleRefunds(stepsOf(b),b.pays||[],b.refunds||[],b.status==='done'?doneAt(b):null).owed;
// ---- 書類1枚ごとの、受け取りと返金 ----
// The one place that says which paper a payment or a refund is on. 残り, the papers, the adjustment notes, 請求・入金管理,
// 集計レポート, the CSVs and 顧客名簿 all read it (papersOf), and nothing splits the money again.
// - A payment goes on the papers there were when it came, the oldest not paid in full first; one made through a paper's own
//   link (paper: that paper's since) goes on that paper. What came in over a paper moves on when the next paper is made.
// - A refund lowers the paper its payment is on, never by more than is left of it: one paper when one can take it all.
// - Which refunds lower the price and which are asked for again: settleRefunds, as left(b).
// slots: [{sum, since (when the paper was made; the first has none)}], in order. d: when the work was done (null before).
function spread(slots,pays,refunds,d){
 const S=slots.map(x=>({...x,pays:[],refunds:[]})),{of}=settleRefunds(S,pays,refunds,d),add=(list,f)=>round2(list.reduce((n,x)=>n+f(x),0));
 const need=s=>round2(s.sum-add(s.pays,x=>x.sum)+add(s.refunds,x=>x.sum-x.low)),free=x=>round2(x.sum-x.back);
 const put=(s,p,i,sum)=>{if(!(sum>0.004))return;const x=s.pays.find(y=>y.i===i);if(x)x.sum=round2(x.sum+sum);else s.pays.push({p,i,sum:round2(sum),back:0});};
 const events=[...S.slice(1).map((s,i)=>({t:s.since,o:0,at:i+1})),...pays.map((p,i)=>({t:p.t,o:1,p,i})),...refunds.map((r,i)=>({t:r.t,o:2,r,i}))].sort((x,y)=>x.t-y.t||x.o-y.o);
 let open=0;
 for(const {at,p,r,i} of events){
  if(at){open=Math.max(open,at);
   for(const s of S.slice(0,at))for(const x of [...s.pays].reverse()){const sum=round2(Math.min(-need(s),free(x)));if(sum>0.004){x.sum=round2(x.sum-sum);put(S[at],x.p,x.i,sum);}}
   for(const s of S)s.pays=s.pays.filter(x=>x.sum>0.004);continue;}
  if(p){const own=p.paper==null?-1:S.findIndex(s=>s.since===p.paper);let rest=p.sum;
   for(const s of [...(own>0?[S[own]]:[]),...S.slice(0,open+1)]){const sum=round2(Math.min(rest,Math.max(0,need(s))));put(s,p,i,sum);rest=round2(rest-sum);}
   put(S[own>0?own:open],p,i,rest);continue;}
  const done=!!of.get(r),over=of.get(r)?.over||0;
  // cap: how much of one payment on one paper this part of the refund can be of.
  const give=(sum,cap,lowers)=>{
   const list=S.flatMap(s=>s.pays.map(x=>({s,x}))).filter(({x})=>r.pay==null||x.i===r.pay).sort((a,b)=>b.x.i-a.x.i||S.indexOf(b.s)-S.indexOf(a.s)),room=e=>round2(Math.min(free(e.x),cap(e.s)));
   const whole=list.find(e=>room(e)>=sum-0.004),take=(s,v)=>{const y=s.refunds.find(z=>z.i===i)||(s.refunds.push({r,i,sum:0,low:0}),s.refunds.at(-1));y.sum=round2(y.sum+v);if(lowers)y.low=round2(y.low+v);};
   for(const e of whole?[whole]:list){const v=round2(Math.min(sum,room(e)));if(!(v>0.004))continue;take(e.s,v);e.x.back=round2(e.x.back+v);sum=round2(sum-v);}
   if(sum>0.004)take(S[open],sum);};
  if(over>0.004)give(over,s=>Math.max(0,-need(s)),false);
  if(r.sum-over>0.004)give(round2(r.sum-over),s=>lowers(s,done),done);}
 return S.map(s=>({...s,got:add(s.pays,x=>x.sum),back:add(s.refunds,x=>x.sum),low:add(s.refunds,x=>x.low),rest:need(s)}));
}
const lowers=(s,done)=>done?round2(s.sum-s.refunds.reduce((n,x)=>n+x.low,0)):Infinity;
// What was added after a paper was paid, the oldest first: each base says what the papers before it came to (paidBase).
const basesOf=b=>[...(b.prev||[]).filter(p=>p.end?.how==='kept'&&p.main&&p.base).map(p=>p.base),...(addBase(b)?[addBase(b)]:[])].filter((x,i,l)=>l.findIndex(y=>y.t===x.t)===i).sort((x,y)=>x.t-y.t);
// The papers of a booking and the money on each: [{n, key, month (its month's bill), k, made (the paper; none when it was made void
// or is not made yet), kept, sum, was (what the papers before it had with GST), taxed, pays:[{p, i, sum}], refunds:[{r, i, sum,
// low}], got, back, low, rest}]. A booking with nothing added has one. Their sums make its price, their rest its 残り (left).
export function papersOf(b,refunds=b.refunds||[]){
 const bases=basesOf(b),all=charge(b),cancelled=b.status==='cancelled',taxed=cancelled?all:all*gstShare(b),k=monthly(b)?monthKeyOf(b):null;
 const month=bases.length?bases[0].k.startsWith('month')?bases[0].k.split('@')[1]||k:null:k&&seriesOf(b)?.bills[k]?k:null;
 const kept=(b.prev||[]).filter(p=>p.end?.how==='kept'&&p.main),now=b.docs?.receipt&&!b.docs.receipt.undone?'receipt':b.docs?.invoice&&!b.docs.invoice.undone?'invoice':null;
 const slots=[null,...bases].map((base,n)=>{const next=bases[n],p=next?kept.find(p=>(p.base?.t??null)===(base?.t??null)):null,inMonth=!n&&!!month;
  return {n,since:base?.t,key:inMonth?b.series+'|'+month:n?b.no+'|'+n:b.no,month:inMonth?month:null,...(inMonth?{}:p?{k:p.k,made:p,kept:true}:!next&&now?{k:now,made:b.docs[now]}:{}),base:base||null,was:base?.taxed||0,
   sum:round2((next?next.sum:all)-(base?.sum||0)),taxed:(next?next.taxed:taxed)-(base?.taxed||0)};});
 return onNewest(spread(slots,b.pays||[],refunds,b.status==='done'?doneAt(b):null));
}
// Given back on a paper already paid, and asked for again: the newest paper asks for it (moved), so the paper paid stays paid.
function onNewest(S){
 const last=S.at(-1);if(S.length<2||!last.made||last.kept)return S;
 for(const s of S.slice(0,-1)){const v=round2(Math.min(Math.max(0,s.rest),s.back-s.low));if(v>0.004){s.moved=v;s.rest=round2(s.rest-v);last.rest=round2(last.rest+v);}}
 return S;
}
// Still to be paid on the papers kept under the newest one: nothing, unless a payment on them was taken off the record.
const restBefore=b=>round2(papersOf(b).slice(0,-1).reduce((n,s)=>n+Math.max(0,s.rest),0)-againOwn(b,b.docs?.invoice?.base));
// What the invoice now asks for: its own 残り, without what an earlier paper still waits for.
// again: with what that invoice asks for again of the paper before it (againOf).
export const againLeft=(b,base)=>base?.again?(s=>Math.min(base.again,Math.max(0,s.rest)+(s.moved||0)))(papersOf(b)[0]):0;
// The part of it not yet in the newest paper's own rest (onNewest).
const againOwn=(b,base)=>base?.again?Math.min(base.again,Math.max(0,papersOf(b)[0].rest)):0;
const askNow=b=>b.docs?.invoice?.base?Math.max(0,Math.min(left(b),round2(papersOf(b).at(-1).rest+againOwn(b,b.docs.invoice.base)))):Math.max(0,left(b));
// The GST of a paper, less what refunds lowered it by when back is true: its own taxable part after the papers before it.
const paperGst=(s,back=false)=>gstStep(s.was,s.was+s.taxed*(back&&s.sum>0.004?1-s.low/s.sum:1));
// What the payment link in a mail asks for: before the work the upfront sum, after it the rest.
const dueNow=(b,at)=>b.status==='done'?askNow(b):pre(b)?owedFirst(b,at):upfrontSum(b,at);
// A vendor without quotes has no quote papers or quote mails in its samples.
export const sampleKey=()=>payTiming()+(vendorSetting('quote')==='on'?'':'-noquote');
const storeKey=()=>STORE+'-'+sampleKey(),seriesKey=()=>STORE+'-series-'+sampleKey(),madeKey=()=>STORE+'-made-'+sampleKey(),heardKey=()=>STORE+'-heard-'+sampleKey();
// What this tab keeps of the samples (sessionStorage, about 5 million characters for the whole page): only what changed.
// - A field equal to the sample as it starts is not kept; a list that only grew (mails, history, payments) keeps the new
//   part only ({[TAIL]: [...]}), as the start is made again from the samples on reload.
// - A picture (a photo, a signature) is kept once under its own key and named in the bookings by that key (PHOTO_REF), so
//   the same photo on the booking, its work report and its papers takes room once.
// - When the tab cannot keep it (the room is full), the screen says so once, instead of losing the step quietly.
// The payment company's words (本番: its webhooks) can come more than once for one thing (https://docs.stripe.com/webhooks : log the event
// numbers already handled, and pass over those). Each has a number of its own; one handled is passed over: no payment, no line, no mail,
// no notice. Kept outside the bookings, so 操作を元に戻す does not forget it. key: the booking's 受付番号, or the 定期's.
let HEARD={};
const heardOnce=(key,fn)=>{const n=(HEARD[key]||0)+1;return (...a)=>{if((HEARD[key]||0)>=n)return false;HEARD[key]=n;fn(...a);return true;};};
const TAIL='__added',PHOTO_REF='kept-picture:',BIG=2000;
const photoKey=h=>STORE+'-pic|'+sampleKey()+'|'+h;
const hashOf=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36)+t.length.toString(36);};
let baseline=new Map(),keptPics=new Set();
// The samples as they start (after their mails and papers are made): each field's JSON, and a list's items' JSON.
const snapBase=list=>{baseline=new Map(list.map(b=>[b.no,Object.fromEntries(KEPT.map(k=>{const v=b[k];return [k,{all:JSON.stringify(v??null),items:Array.isArray(v)?v.map(x=>JSON.stringify(x)):null}];}))]));};
// A picture out of the JSON into its own key (written once), the JSON keeping its key.
const outPics=(used)=>(k,v)=>{if(typeof v!=='string'||v.length<BIG||!v.startsWith('data:image/'))return v;const h=hashOf(v);used.add(h);
 if(!keptPics.has(h)){sessionStorage.setItem(photoKey(h),v);keptPics.add(h);}return PHOTO_REF+h;};
const inPics=(k,v)=>typeof v==='string'&&v.startsWith(PHOTO_REF)?sessionStorage.getItem(photoKey(v.slice(PHOTO_REF.length)))||'':v;
function packOne(b){
 const base=baseline.get(b.no),o={};
 for(const k of KEPT){const v=b[k];if(v===undefined)continue;const was=base?.[k],j=JSON.stringify(v);if(was&&was.all===j)continue;
  if(was?.items&&Array.isArray(v)&&v.length>was.items.length&&was.items.every((x,i)=>JSON.stringify(v[i])===x)){o[k]={[TAIL]:v.slice(was.items.length)};continue;}
  o[k]=v;}
 return o;
}
const unpackOne=(b,k,v)=>v&&typeof v==='object'&&!Array.isArray(v)&&TAIL in v?[...(Array.isArray(b[k])?b[k]:[]),...v[TAIL]]:v;
// Kept in this tab before the words changed: a payment's 作業終了後 and 作業完了後, also in what 元に戻す puts back.
const todaysLabel=s=>s.replace(/"label":"作業(終了|完了)後"/g,'"label":"'+AFTER_WORK+'"');
function load(){
 HEARD={};SERIES=freshSeries();const list=fresh();
 // The samples' own mails and papers are made first, so what is kept is only what changed after them.
 BOOKINGS=list;for(const b of list)fillRecords(b);freezeAll();snapBase(list);keptPics=new Set();
 for(const b of list)if(b.status==='unpaid'){const m=[...b.mails].reverse().find(m=>m.type==='payment-link');if(m)Object.assign(m,depAsked(b,m.type));}
 // Visits the server made in this tab (定期の次の予約) are kept whole, as they are not in the samples.
 try{list.push(...JSON.parse(todaysLabel(sessionStorage.getItem(madeKey())||'[]'),inPics));const kept=JSON.parse(todaysLabel(sessionStorage.getItem(storeKey())||'{}'),inPics);for(const b of list)if(kept[b.no]){for(const k of KEPT)if(k in kept[b.no])b[k]=unpackOne(b,k,kept[b.no][k]);
   // Kept before the lines were kept: a confirmed amount the lines do not add up to keeps the difference as its own line.
   if(!('items' in kept[b.no])){b.items=[svcItem(b,b.quote??b.price)];const d=b.final==null?0:round2(b.final-amount({...b,final:null}));if(Math.abs(d)>0.004)b.items.push({name:'現地での金額の変更',desc:'',qty:1,unit:d,cost:0});}}
  const ks=JSON.parse(sessionStorage.getItem(seriesKey())||'{}');for(const [id,x] of Object.entries(ks))SERIES[id]=Object.assign(SERIES[id]||{},x);HEARD=JSON.parse(sessionStorage.getItem(heardKey())||'{}');
  for(const k of Object.keys(sessionStorage))if(k.startsWith(photoKey('')))keptPics.add(k.slice(photoKey('').length));}catch{/* storage is off: the samples start fresh */}
 return list;
}
// Made at the end of this file (loadAll), once everything a sample's mails and papers are made with is defined.
let BOOKINGS=[];
// Each payment timing keeps its own samples, so switching shows that timing's flow.
addEventListener('vendor-settings',e=>{if(['timing','quote'].includes(e.detail))loadAll();});
let toldFull=false;
// The staff and the vehicle chosen when the booking was made go on it once its date is fixed, whichever way that is.
function takeGiven(b){
 const {staff,car}=b.given;if(!b.at||!['unpaid','fixed'].includes(statusOf(b)))return;b.given=undefined;if(b.staff||b.car)return;
 b.staff=staff;b.car=car;note(b,'割り当てを '+(staff?whoLabel(staff):'なし')+'・'+(car||'車両なし')+' にしました','','fixed');fitAssign(b);
}
function keep(){
 for(const b of BOOKINGS)if(b.given)takeGiven(b);
 for(const b of BOOKINGS)feesOn(b);freezeAll();const used=new Set();
 try{const pics=outPics(used);
  sessionStorage.setItem(storeKey(),JSON.stringify(Object.fromEntries(BOOKINGS.filter(b=>!b.made).map(b=>[b.no,packOne(b)]).filter(([,o])=>Object.keys(o).length)),pics));
  sessionStorage.setItem(seriesKey(),JSON.stringify(SERIES,pics));sessionStorage.setItem(heardKey(),JSON.stringify(HEARD));sessionStorage.setItem(madeKey(),JSON.stringify(BOOKINGS.filter(b=>b.made),pics));
  // A picture no longer on any booking (deleted, or its step taken back) gives its room back.
  for(const h of [...keptPics])if(!used.has(h)){sessionStorage.removeItem(photoKey(h));keptPics.delete(h);}
 }catch(e){if(toldFull)return;toldFull=true;
  confirmPopup('この操作は、再読み込みで消えます',['この見本のタブに残せる量を超えたため、最後の操作をブラウザに残せませんでした。','画面はこのまま使えますが、再読み込みすると、残せた所まで戻ります。'],{ok:'閉じる',tip:'今は、最後の操作だけが残せていません。\n見本の予約は、このタブの中にだけ残しているためです。\n\n次のどちらかで、また残せます。\n・作業の写真を、ゴミ箱で減らします。\n・左メニューの「見本を最初に戻す」を押します。\n\n本番ではサーバーに残すため、この制限はありません。'});}
}
// Recurring bookings exist only for vendors that have 定期利用.
// A customer deleted on 顧客名簿 takes their bookings away (Jobber: all associated work); b.id is the 顧客ID.
const visible=()=>{const gone=goneCustomers();return BOOKINGS.filter(b=>(!isRec(b)||vendorSetting('recurring')==='on')&&!gone.has(b.id));};
const statusOf=b=>b.status==='unpaid'&&!pre(b)?'fixed':b.status;
// A booking waiting for its 下見 has nothing to decide yet (Jobber: the request's 「Assessment scheduled」).
// Past the deadline told in the mail, the waiting state turns into its own red state, as Jobber's "Past due" (2026-12-12 本人).
// It goes back to the next state on its own once the customer answers or pays.
// The same for a visit or a survey whose time has passed without being finished (Jobber's Late, ServiceM8's Job expired).
export const stateOf=b=>isArchived(b)?[STATE.archived,'archived']:statusOf(b)==='pick'&&surveyOpen(b)?(surveyLate(b)?[BELL.surveyLate,'late']:[STATE.survey,'waiting']):wishGone(b)?[BELL.wishGone,'late']:statusOf(b)==='offered'&&asking(b)?[BELL.quoteAsk,'needs']:replyLate(b)?[BELL.replyLate,'late']:payLate(b)?[BELL.payLate,'late']:statusOf(b)==='fixed'&&b.fieldDone?[BELL.workDone,'needs']:statusOf(b)==='fixed'&&workLate(b)?[BELL.workLate,'late']:statusOf(b)==='fixed'&&workOf(b)?.key==='late'?[workOf(b).word,'late']:STATUS[statusOf(b)];
const pill=b=>{const [text,kind]=stateOf(b);return el('span',{class:'rough-bk-status is-'+kind,text});};
// Payment and work are two separate marks.
function payOf(b){
 // part: an 一部入金 with some of the price still to come. One that covered the whole price is 精算済み, as a price paid ahead.
 const s=statusOf(b),dep=depOf(b),part=dep&&amount(b)-heldNow(b)>0.004;
 // Cancelled: money received and not given back yet (more than the fee kept) is 未返金, as after the work (owedBack);
 // 返金あり once given back, otherwise —. A cancel the customer made keeps the mark of what was received (as before the cancel)
 // until the vendor checks it and the fee is decided.
 if(b.status!=='cancelled'&&planBack(b)>0.004)return [PAY.owe,'unpaid'];
 if(asked(b))return heldNow(b)>0.004?(part&&!owesFirst(b)?[PAY.part,'part']:[PAY.paid,'paid']):b.refunded?[PAY.back,'refund']:['—',''];
 if(b.status==='cancelled')return left(b)>0.004?(b.bad?[PAY.bad,'bad']:b.voided?[PAY.void,'bad']:[PAY.open,invoicePast(b)?'unpaid':'later']):owedBack(b)>0.004?[PAY.owe,'unpaid']:b.refunded?[PAY.back,'refund']:['—',''];
 // Money kept while the date is decided again: all of it paid, an 一部入金, or a part (a cancellation fee kept after 予約を再開,
 // or what is left after part was given back).
 if(['pick','offered'].includes(s))return heldNow(b)>0.004?(part&&!owesFirst(b)?[PAY.part,'part']:left(b)>0.004?[PAY.open,'later']:[PAY.paid,'paid']):b.refunded?[PAY.back,'refund']:['—',''];
 if(s==='unpaid')return [PAY.open,payLate(b)||b.failed?'unpaid':'later'];
 // More was taken than the price after the work (あとで返金する): red until it is given back, as on the dashboard.
 if(s==='done'&&owedBack(b)>0.004)return [PAY.owe,'unpaid'];
 // Given back after the work: 返金あり when it lowered the price; only what came in over the price leaves it 精算済み. While some
 // is still to be paid, it says so (below).
 // Before the work the rest is still to be paid, so it keeps the mark of what is left.
 if(s==='done'?b.paid&&saleBack(b)>0.004:b.refunded&&left(b)<=0.004&&!(heldNow(b)>0.004))return [PAY.back,'refund'];
 if(s==='fixed'&&pre(b)&&left(b)>0.004&&(b.refunded||!monthly(b)&&!dep&&round2(workSum(b)-baseTaken(b))>0.004))return dep&&heldNow(b)>0.004?[PAY.part,'part']:[PAY.open,'later'];
 // 1か月ごと・全額前払い: a visit of a month not paid yet waits (grey) for that month's payment.
 if(s==='fixed')return !pre(b)||monthAhead(b)&&!b.paid?[PAY.open,'later']:part?[PAY.part,'part']:owedExtra(b)>0?[PAY.open,'later']:[PAY.paid,'paid'];
 // 1か月ごと (後払い・一部入金) waits for the monthly bill; it turns red only once that bill is overdue.
 // An invoice waits grey until its due date (Jobber's Awaiting Payment), then turns red (Past Due); 貸し倒れ is Bad Debt.
 // After the work, only whether all of it came (a part taken stays 未精算, as Jobber's invoice stays Awaiting Payment).
 return b.paid?[PAY.paid,'paid']:b.bad?[PAY.bad,'bad']:b.voided?[PAY.void,'bad']:[PAY.open,(monthAfter(b)?!b.overdue:b.docs?.invoice&&!invoicePast(b))?'later':'unpaid'];
}
const PAY_FILTERS=()=>[...(deposit()?[PAY.open,PAY.part]:[PAY.open]),PAY.paid,PAY.bad,PAY.void,PAY.owe,PAY.back];
const payTag=b=>{const [text,kind]=payOf(b);return kind?el('span',{class:'rough-bk-pay is-'+kind,text}):el('span',{class:'rough-bk-none',text});};
// An invoice's due date (Jobber's payment terms): kept on the invoice when it is sent, else counted from it.
function invDue(b){const v=b.docs?.invoice;return v?v.due??termsDue(v.t,invoiceRule().terms):null;}
// ---- お客様ごとの決まり（Jobber の顧客の設定）：顧客名簿のお客様の「請求」「連絡の設定」で決める ----
// Jobber: the client's own payment terms come before the company's (https://help.getjobber.com/en/articles/set-invoice-payment-terms/);
// invoices go to the client's billing address, with the job's property on them (https://help.getjobber.com/en/articles/properties/);
// the client's communication settings turn off its reminders and follow-ups, the rest still goes
// (https://help.getjobber.com/en/articles/emails-and-text-messages-settings/, https://help.getjobber.com/en/articles/automations).
// Read from 顧客名簿's store each time (no loop of imports); a merged customer takes the kept one's.
export const clientOf=b=>{const s=readStore();return (s&&b?.id&&s.people[intoOf(s.merges,b.id)])||{};};
const termsOf=b=>clientOf(b).bill?.terms||invoiceRule().terms;
const billNow=b=>{const x=clientOf(b).bill||{};return {address:x.address||'',mail:x.mail||''};};
// A paper keeps the billing it was made with (freeze copies it). One made in this tab takes the customer's of then; the
// samples' papers were made before any was set.
const billOn=(b,made)=>made?made.bill??(made.t>=NOW?billNow(b):{}):billNow(b);
const addressOn=(b,made)=>{const a=billOn(b,made).address;return a&&a!==b.address?a+'\n作業の場所：'+b.address:b.address;};
// The terms a paper was made with: its own, the company's for a sample paper, else the customer's of now (a draft).
const termsAt=(b,made)=>made?.terms??(made&&made.t<NOW?invoiceRule().terms:termsOf(b));
const dueLine=(due,v,tz)=>'お支払いの期日：'+ymd(due,tz)+(v==null?'':'（'+termsName(v)+'）');
// Automatic mails a customer can stop (Jobber's Upcoming assessment or visit reminders, Outstanding quote follow-ups and
// Overdue invoice follow-ups). The mail before the visit asking to pay (payment-remind) is not one: the automatic cancel
// stands on it, and it is stopped per booking (自動の催促を止める).
export const CLIENT_MAILS=[{k:'remind',name:'予約日時の前のお知らせ',types:['visit-remind','survey-remind']},{k:'yes',name:'日時・見積書の返事の催促',types:['yes-remind']},{k:'chase',name:'支払いの催促',types:['invoice-remind','month-remind']}];
export const OFF_WORD='送らない（お客様の設定）';
// 顧客名簿 copies the papers made so far before it changes a customer's billing, so they keep what they were made with.
export const keepPapers=()=>keep();
const mailOff=(b,type)=>{const c=clientOf(b).comms||{};return CLIENT_MAILS.some(x=>c[x.k]===false&&x.types.includes(type));};
// The mails that carry the papers go to the customer's mail for papers when there is one (Jobber's billing contact).
const BILL_MAILS=['invoice-mail','invoice-remind','auto-fail','receipt-mail','month-bill','month-remind','month-fail','month-receipt'];
const addressed=(b,type,site=false)=>site?{to:'site'}:mailOff(b,type)?{off:true}:BILL_MAILS.includes(type)&&billNow(b).mail?{to:'bill',addr:billNow(b).mail}:{};
// A step's words when the mail it sends is stopped by the customer.
const sendWord=(b,type,word='を送る')=>mailOff(b,type)?'：'+OFF_WORD:word;
// A cancellation fee the money held did not cover is billed with an invoice of its own. It follows the rules of an invoice
// after the work (Jobber: an invoice is an invoice): its due date and follow-ups, 対応が必要, 貸し倒れ and 無効.
const feeOwed=b=>b.status==='cancelled'&&!!b.docs?.invoice&&!b.paid&&!b.bad&&left(b)>0.004;
const invoiceOwed=b=>feeOwed(b)||statusOf(b)==='done'&&!b.paid&&!b.bad&&!b.charging&&!!b.docs?.invoice&&ownBill(b);
const takeStage=b=>b.status==='cancelled'?'cancel':'take';
// Late from the day after its due day, by the date (as 集計レポート counts it); overdue: the sample's 「期日を過ぎる」 step.
const invoicePast=b=>!!b.overdue||!!b.docs?.invoice&&dayEnd(invDue(b))<NOW,monthPast=(b,k,x)=>!!x.overdue||dayEnd(x.due??monthDue(b,k,x.t))<NOW;
function dayEnd(t){const d=new Date(t);d.setHours(23,59,59,999);return +d;}
// The names here are the values' own; 設定 gives each mail its names for them (ITEM_NAMES of rough-settings-view.js).
// The values a mail's wording turns on (a refund, the rest still owed) start empty, so the settings' sample values never show.
// 請求の内容: a cancelled booking's invoice bills only its fee (as billAgain does), and its mail says so.
const values=(b,at=b.at)=>({'請求の内容':b.status==='cancelled'?'キャンセル料':'','返金の金額':'','残りの金額':'','請求書の金額':money(askNow(b)),'請求書の期日':b.docs?.invoice?mday(invDue(b)):mday(termsDue(later(b),termsOf(b))),'お客様の名前':b.name,'お客様のメールアドレス':b.mail,'訪問先':b.address,'受付番号':b.no,'受付日時':when(b.got),'予約日時':at?withArrival(when(at),at):'','提案した日時':at?when(at):'','金額':money(amount(b)),'決済の金額':money(dueNow(b,at)),'お支払い済みの金額':b.status!=='done'&&owedFirst(b,at)>0.004&&heldNow(b)>0.004?money(heldNow(b)):'','請求金額':money(askNow(b)),
 ...(b.slots?{'希望日時':b.slots.map((s,i)=>'第'+(i+1)+'希望：'+when(s.at)).join('\n')}:{}),...(isRec(b)?recValues(b):{})});
// What a 定期 visit's mails say about paying, and the month bill it went on.
function recValues(b){
 const s=seriesOf(b),k=b.at?planKey(b):'',bill=b.docs?.month?s.bills[b.docs.month.key]:null,r=recurringRule();
 const auto=autoAfter(b),pay=monthAhead(b)?(b.paid?monthName(k)+'分として、お支払い済みです':monthName(k)+'分のお支払いで、まとめてお願いいたします'):monthAfter(b)?monthName(billMonth(b))+'分の請求で、'+(auto?'ご登録のカードから自動でお支払いいただきます':'まとめてお支払いください')
  :pre(b)?'ご予約の'+r.lead+'日前に、'+(s.auto?'ご登録のカードから自動でお支払いいただきます':'お支払いのご案内をお送りします'):auto?'作業の後に、ご登録のカードから自動でお支払いいただきます':'作業の後に、その場か、メールの決済リンクからお支払いください';
 return {'お支払い':pay,...(bill?{'請求の月':monthName(b.docs.month.key),'予約の回数':bill.count+'回','請求金額':money(bill.sum)}:{})};
}
// Times this booking's mails were sent, for its deadlines.
const sentAt=m=>m.sentAt??(m.wait?m.t+MAIL_WAIT:m.t);
const lastSent=(b,type)=>{const m=[...(b.mails||[])].reverse().find(m=>m.type===type);return m?sentAt(m):undefined;};
const at=t=>t?new Date(t):null;
// whole: an 一部入金 that comes to the whole price is not told as a part of it, and on 1か月ごと the rest is not paid at the work
// but with the month's bill, so neither mail says 「残りは、作業の後に」.
const restAtWork=b=>!monthAfter(b);
const baseOf=b=>({...(depOf(b)&&(!restAtWork(b)||upfrontSum(b)>=workSum(b)-0.004)?{whole:true}:{}),upfront:owesFirst(b),offered:at(Math.max(lastSent(b,'date-confirm')||0,lastSent(b,'date-ask')||0,lastSent(b,'quote-yes')||0)||null),linked:at(lastSent(b,'payment-link')),visit:at(b.at)});
// The deadline the customer was told is kept on that mail the first time it is read, so a later change in 設定 does not move it
// (the mail already says it). Past it is worked out from the time; b.late / b.overdue stay for the sample's 「期日を過ぎる」 step.
const DUE_MAILS={reply:['date-confirm','date-ask','quote-yes'],pay:['payment-link']};
function toldDue(b,kind){const m=[...(b.mails||[])].reverse().find(x=>DUE_MAILS[kind].includes(x.type));if(!m)return null;
 // The deadline counts from when the mail really goes out (after the 10-minute wait), as the mail itself says.
 // It is kept on the mail only once sent, so a later change of the settings leaves a sent mail's deadline alone.
 if('due' in m)return m.due;const v=bookingDates(baseOf(b))[kind==='reply'?'reply':'end'],due=v?+v:null;
 if(!m.wait&&(m.sentAt!=null||m.t<NOW))m.due=due;return due;}
const replyLate=b=>statusOf(b)==='offered'&&!asking(b)&&(!!b.late||(toldDue(b,'reply')??Infinity)<=NOW);
// The payment asked before the work on the booking itself: every one but a later visit of a month paid ahead (the month's bill).
const asksAlone=b=>!monthly(b)||visitN(b)<=1;
const payLate=b=>statusOf(b)==='unpaid'&&asksAlone(b)&&(!!b.overdue||(toldDue(b,'pay')??Infinity)<=NOW);
// Money is asked before the date is fixed, unless it was received already (a date taken off and chosen again).
// Money received and not given back: 日時を取り消す tells the customer it is kept.
const keptMoney=b=>taken(b)-(b.refunded||0)>0.004?'あり':'';
// Money kept (received less given back), and what is still to come before the date is fixed (全額前払い: the amount,
// 一部入金: the deposit). After 予約を再開 with part given back, only the shortfall is asked for.
const heldNow=b=>round2(taken(b)-(b.refunded||0));
const owedFirst=(b,at)=>pre(b)?Math.max(0,round2(upfrontSum(b,at)-heldNow(b))):0;
// 1か月ごと・全額前払い before its first date is chosen: how many visits the month has is not known yet, but it will be asked.
const owesFirst=b=>owedFirst(b)>0.004||!b.at&&monthAhead(b)&&visitN(b)===1&&!taken(b)&&workSum(b)>0.004;
// The vendor changed the amount with a quote (後払いでは、この時だけ「はい」を待つ).
const changed=b=>b.quote!=null&&(Math.abs(b.quote-b.price)>0.004||hasOptions(b));
// The mail a quote rides on when the date is fixed: the payment link, the date and amount to say 「はい」 to (後払い with the
// amount changed), or the confirmation.
const quoteMail=(b,change=changed(b))=>owesFirst(b)?payMail(b):change?'quote-yes':'booking-fixed';
const asksYes=b=>(lastSent(b,'quote-yes')||0)>Math.max(lastSent(b,'date-confirm')||0,lastSent(b,'date-ask')||0);
const later=b=>Math.max(NOW,...(b.mails||[]).map(m=>m.t+6e5),...(b.events||[]).map(e=>e.t+6e4));
// One line in the booking's history (経過).
// soon: what it says instead while the mail of its step still waits (nothing has been asked of the customer yet).
const note=(b,text,kind='',stage='',soon='')=>{settleUndo();b.events=[...(b.events||[]),{t:later(b),text,kind,stage,...(soon?{soon}:{})}];};
// The customer as 顧客名簿 has them now (after 統合: the one kept). A booking keeps the flag and the markers it came with for the
// reports; what the screens show is read here.
export const clientId=b=>{const s=readStore();return s?intoOf(s.merges,b.id):b.id;};
const sameClient=b=>{const id=clientId(b);return visible().filter(y=>clientId(y)===id);};
export function flagOf(b){
 const id=clientId(b),list=sameClient(b),rows=(readStore()?.imports||[]).filter(x=>clientId(x)===id);
 return list.some(isUse)||rows.length&&!rows[0].hand?'used':list.reduce((a,y)=>!a||y.got>=a.got?y:a,null)?.flag||b.flag;
}
// The markers: the automatic 見積のみ (a quote was sent and nothing is paid yet) first, then the ones the vendor put on the customer.
export function marksOf(b){
 const q=quoteMarker(),id=clientId(b),s=readStore(),own=Object.entries(s?.people||{}).filter(([k,o])=>o.markers&&intoOf(s.merges,k)===id);
 return [...(q&&(b.mails||[]).some(m=>m.files?.includes('quote'))&&flagOf(b)==='new'?[q]:[]),
  ...new Set(own.length?own.flatMap(([,o])=>movedMarks(o.markers,s.mk||0)):sameClient(b).flatMap(y=>y.markers||[]))];
}
const isNewClient=b=>!!b.isNew&&flagOf(b)==='new';
// お客様の連絡先を直した時 (顧客名簿): the bookings still to go on that have the same contact as before take the new one. One with
// another contact, a cancelled one and one paid in full stay; so do the papers made and the mails sent. A mail still waiting its
// 10 minutes goes to the new address, with the new name in it.
export function contactChanged(id,before,after){
 const over=b=>b.status==='cancelled'||b.status==='done'&&[PAY.paid,PAY.back].includes(payOf(b)[0]);
 const list=BOOKINGS.filter(b=>b.id===id&&!over(b)&&CONTACT.every(k=>(b[k]||'')===(before[k]||'')));if(!list.length)return 0;
 freezeAll();const safe=v=>el('i',{text:v}).innerHTML,said={name:'氏名',phone:'電話番号',mail:'メール'};
 for(const b of list){
  for(const m of b.mails||[])if(m.wait&&m.to!=='site')for(const k of CONTACT)if(before[k]&&after[k]&&m.html){m.html=m.html.replaceAll(safe(before[k]),safe(after[k]));m.subject=subjectOf(m.html);}
  for(const k of CONTACT)b[k]=after[k]||'';
  wrote(b,'お客様の連絡先を変えました（'+CONTACT.filter(k=>(before[k]||'')!==(after[k]||'')).map(k=>said[k]+'：'+(before[k]||'なし')+' → '+(after[k]||'なし')).join('・')+'）','got');}
 keep();return list.length;
}
const customerMarks=b=>[isNewClient(b)?el('span',{class:'rough-bk-new',text:'NEW'}):null,...marksOf(b).map(m=>el('span',{class:'rough-marker is-'+markerColor(m),text:m}))];

// Jobber's Late visit: the morning after the last date (the hour automatic mails start) and still not finished, or whoever went has gone home without finishing it.
const lastWork=b=>Math.max(...workDays(b).map(t=>+new Date(t)));
export const workLate=b=>{if(!b.at)return false;if(leftUndone(b))return true;const d=new Date(lastWork(b));d.setDate(d.getDate()+1);d.setHours(MAIL_FROM,0,0,0);return +d<=NOW;};
// A wished time that has come cannot be chosen; a request whose wished times have all passed is late (Jobber's overdue request).
const openInbox=b=>(b.inbox||[]).filter(m=>!m.done);
// Answered in MSG (顧客名簿) or marked read here: the customer's replies to this booking leave 対応が必要.
export function inboxDone(no){const b=BOOKINGS.find(x=>x.no===no);if(!b||!openInbox(b).length)return;b.inbox=b.inbox.map(({seen,...m})=>({...m,done:true}));keep();}
export const inboxOf=b=>b.inbox||[];
// 対応済み: read, with nothing to answer. The same step from the booking's window and from 顧客名簿's MSG (r: keep and draw again).
export async function markInboxSeen(b,r,shut=()=>{}){
 if(!await confirmPopup('対応済みにする',['お客様からの返信を、対応済みにしますか？','お客様へのメールは送りません。'],{go:true}))return;
 const mark=hold(b);b.inbox=b.inbox.map(m=>m.done?m:{...m,done:true,seen:true});note(b,'お客様からの返信を対応済みにしました');shut();r();offerUndo(mark,r,'受付番号 '+b.no+'：お客様からの返信を対応済みにしました');
}
// 未対応に戻す (the bell's 未読にする; Jobber: mark a conversation as unread): the replies marked 対応済み and not answered since wait again.
export const inboxSeen=b=>!openInbox(b).length&&(b.inbox||[]).some(m=>m.seen);
export function reopenInbox(b,r){
 const mark=hold(b);b.inbox=b.inbox.map(({seen,...m})=>seen?{...m,done:false}:m);note(b,'お客様からの返信を未対応に戻しました');r();offerUndo(mark,r,'受付番号 '+b.no+'：お客様からの返信を未対応に戻しました');
}
// 顧客名簿's 「見本を最初に戻す」: the samples' own replies wait again (their answers in MSG are taken away with it).
export function resetInbox(){for(const b of BOOKINGS){const was=BASE.find(x=>x.no===b.no)?.inbox;if(was)b.inbox=[...structuredClone(was),...(b.inbox||[]).slice(was.length)];}keep();}
// Read or not is the bell's own mark, by person (rough-bell-read.js), on the id its line has (rough-chores.js bookingLine): a request to
// change the quote is a line of its own. A mark on a reply counts for those before it, as one line stands for them all.
const replyId=(b,m)=>m.kind==='change'&&asking(b)?choreId(BELL.quoteAsk,b.no,b.changeAsk.t+'|'):choreId(BELL.inbox,b.no,m.t+'|');
const replyLines=b=>{const ask=asking(b),open=openInbox(b);return [open.filter(m=>!ask||m.kind!=='change'),open.filter(m=>ask&&m.kind==='change')].filter(x=>x.length);};
export const replyIds=()=>visible().flatMap(b=>openInbox(b).map(m=>replyId(b,m)));
const unreadReplies=(b,me,role=roleNow())=>replyLines(b).flatMap(list=>list.slice(list.findLastIndex(m=>bellRead(me,role,replyId(b,m)))+1)).sort((x,y)=>x.t-y.t);
export function readReplies(list,me){for(const b of list)for(const x of replyLines(b))setBellRead(me,roleNow(),replyId(b,x.at(-1)),true);}
// 受付's fixed row for what the customer mailed back: 「—」 when nothing waits; otherwise a red dot and the newest words, which open
// the reply with 対応済み (aside, bottom left) and MSGで返事 (forward, bottom right). How many are not read, then 未対応 until answered.
let inboxNow=null;
addEventListener('rough-bell-read',()=>{if(inboxNow?.node.isConnected)inboxNow.say();});
function inboxCell(b,r){
 if(!openInbox(b).length)return el('span',{class:'rough-bk-none',text:'—'});
 const node=button('',()=>inboxDialog(b,r),{class:'rough-bk-inboxbtn'}),say=()=>{
  const open=openInbox(b),fresh=unreadReplies(b,USER),m=(fresh.length?fresh:open).at(-1);if(!m)return;const state=fresh.length?'未読 '+fresh.length+'件':'未対応';
  node.replaceChildren(el('span',{class:'rough-bk-dot is-red'},state),el('span',{class:'rough-bk-inboxtext',text:'「'+m.text+'」'}));node.setAttribute('aria-label','お客様からの返信を開く（'+state+'）');};
 say();inboxNow={node,say};return node;
}
function inboxDialog(b,r){
 readReplies([b],USER);
 const open=openInbox(b),asks=asking(b)&&statusOf(b)==='offered';
 const body=el('div',{class:'rough-bk-inboxbody'},open.map(m=>el('div',{class:'rough-bk-inboxmsg'},el('small',{text:when(new Date(m.t))+'　'+b.name+' 様'+(m.kind==='change'?'　見積もりの変更依頼':'')}),el('p',{text:m.text}))));
 let dlg=null;
 const toMsg=()=>{location.hash=customerHref(clientId(b))+'&tab=msg&no='+encodeURIComponent(b.no);};
 const seen=button('対応済みにする',()=>markInboxSeen(b,r,()=>{dlg?.close();dlg?.remove();}),{class:'rough-side'});
 // A request to change the quote (Jobber: Request changes) is answered by amending the quote and sending it again; MSG is the aside.
 const msg=button([icon('paper-plane'),' MSGで返事'],()=>{dlg?.close();dlg?.remove();toMsg();},{class:'rough-side'});
 dlg=roughDialog('お客様からの返信',body,{width:520,ask:false,left:asks?msg:seen,saveLabel:asks?'見積書を直す':'MSGで返事',tip:asks?'今は、お客様が見積書の変更を頼んでいます。\n\n① 「見積書を直す」を押します。\n② 依頼に合わせて、明細を直します。\n③ 「送る」を押します。\n\n直した見積書が、メールでもう一度届きます。\nお客様が「はい」を押すと、先に進みます。\n\n内容を聞きたい時は、「MSGで返事」を押します。':'今は、お客様からの返信が未対応です。\n\n・返事をする時：「MSGで返事」を押します。送ると、対応済みになります。\n・返事が要らない時：「対応済みにする」を押します。\n\n対応済みにすると、ダッシュボードの「対応が必要」から消えます。',
  onSave(){if(asks)setTimeout(()=>quoteDialog(b,r,null,{resend:true}));else toMsg();}});
 dlg.querySelector('footer .primary')?.replaceChildren(...(asks?[icon('edit'),' 見積書を直す']:[icon('paper-plane'),' MSGで返事']));
 const shut=[...dlg.querySelectorAll('footer button')].find(x=>x.textContent==='キャンセル');if(shut)shut.textContent='閉じる';
}
const slotGone=x=>+new Date(x.at)<=NOW;
// A date and time picked by hand that has passed is refused; 時間未定 counts by its day.
const PAST='過ぎた日時です。',pastTime=at=>isAnytime(at)?at.slice(0,10)<todayOf():+new Date(at)<NOW;
// What to know about a time before it is fixed or proposed (Jobber warns of an overlap and lets it through): it never stops the vendor.
// The schedule's own rules are rough-free-times.js's; read when needed, as that file reads this one.
// survey: the hours of a 下見, whose person is chosen from those free; only the day and the hours are told.
// off: the assignment that cannot stay at the new time is taken off (日時を変更), and the window says so.
async function timeNotes(b,at,survey=0,off=false){
 const {notesAt}=await import('./rough-free-times.js'),mine=survey||isAnytime(at)?[]:offLines(b,at);
 // The one there now, or on the way, hears nothing of it from here.
 return [...(b.at&&at!==b.at&&!survey?leavingText(b,''):[]),...notesAt(b.no,at,survey),...mine,...(off&&mine.length?[OFF_SAY]:[])];
}
// What to know before a yes, as a list under the question.
const warnList=list=>el('ul',{class:'rough-confirm-list is-warn'},list.map(t=>el('li',{text:t})));
const askTime=async(b,at,name,say,survey=0,off=false)=>{const notes=await timeNotes(b,at,survey,off);return !notes.length||confirmPopup(name,[when(at),say],{go:true,extra:warnList(notes)});};
// A change of a 定期's schedule moves several visits: what to know is told by the day (list: [[visit, its new time]…]).
const askTimes=async(list,name,say)=>{
 const all=[];for(const [x,t] of list){const at=localAt(t),notes=await timeNotes(x,at,0,true);if(notes.length)all.push(when(at)+'　'+notes.join(''));}
 return !all.length||confirmPopup(name,[say],{go:true,extra:warnList(all)});};
const wishGone=b=>statusOf(b)==='pick'&&!surveyOpen(b)&&!!b.slots?.length&&b.slots.every(slotGone);
// アーカイブ済み (Jobber's request automation「Automatically archive requests」: a request not made into a quote or a job within
// a number of days after it came in, 90 at first and set in 設定 › 依頼の整理, is archived; a request can also be archived by
// hand (its Archive action); archived requests are listed under their own filter and can be unarchived). Ours: a request still
// choosing its date. On its own only one with no quote attached and no 下見 to come; one put back (戻す) stays.
// A quote awaiting response (Jobber's Automatically archive quotes: a quote still awaiting response a set number of days after
// it was sent is archived, https://help.getjobber.com/en/articles/automations/ ): a date proposed with the quote, waiting for
// 「はい」 (not one the customer asked to change). Counted from the newest mail that carried the quote; one put back (戻す) is
// archived again only after a quote sent later.
const quoteSentAt=b=>{const m=[...(b.mails||[])].reverse().find(m=>['date-confirm','date-ask','quote-yes'].includes(m.type)&&m.files?.includes('quote'));return m?sentAt(m):null;};
const quoteIdle=b=>b.status!=='cancelled'&&statusOf(b)==='offered'&&b.quote!=null&&!asking(b)&&quoteSentAt(b)!=null;
const isRequest=b=>b.status!=='cancelled'&&statusOf(b)==='pick'||quoteIdle(b);
const autoArchiveAt=b=>{const a=requestArchive();if(quoteIdle(b)){const t=quoteSentAt(b);return a.quoteOn&&!(b.unarchived>=t)?t+a.quoteDays*864e5:null;}
 return a.on&&!surveyOpen(b)&&b.quote==null&&visitN(b)<=1&&!b.unarchived?b.got+a.days*864e5:null;};
const archiveAt=b=>isRequest(b)?b.archived?.t??autoArchiveAt(b):null;
// For 予約スケジュール and the dashboard: an archived request is not one to choose a date for.
export const isArchived=b=>{if(!isRequest(b))return false;if(b.archived)return true;const t=autoArchiveAt(b);return t!=null&&t<=NOW;};
// アーカイブ by hand: a request whose date is not decided and with no 下見 to come (the 下見 is ended or taken off first), or a
// quote awaiting response (Jobber: Archive on a quote).
const canArchive=b=>isRequest(b)&&!isArchived(b)&&!surveyOpen(b);
const autoArchiveText=b=>quoteIdle(b)?'見積書を送ってから'+requestArchive().quoteDays+'日たってもお返事がなかったため':'受付から'+requestArchive().days+'日たっても日時未確定だったため';
async function archiveRequest(b,r){
 if(!await confirmPopup('予約をアーカイブ',['この予約をアーカイブしますか？','受付番号 '+b.no+'　'+b.name+' 様','予約一覧の対応状況「アーカイブ済み」に移ります。お客様には知らせません。'],{go:true,tip:'連絡が取れない時や、頼まれなくなった時に、一覧から外します。\n\n「はい」を押すと、対応状況の「アーカイブ済み」に移ります。\nお客様には知らせません。\n戻す時は、予約を開いて「アーカイブから戻す」を押します。\n\nお客様に知らせて終える時は、「予約の取り消し」を使います。'}))return;
 const mark=hold(b);b.archived={t:later(b),by:USER};note(b,USER+'が、予約をアーカイブしました','','got');
 r();offerUndo(mark,r,'受付番号 '+b.no+'：予約をアーカイブしました');leavePage();
}
async function unarchive(b,r){
 const mark=hold(b);b.archived=null;b.unarchived=later(b);note(b,'予約を、アーカイブから戻しました','','got');
 r();offerUndo(mark,r,'受付番号 '+b.no+'：依頼を戻しました');
}
const archivedText=b=>b.archived?(b.archived.by?b.archived.by+'が':'')+md(b.archived.t)+'にアーカイブしました。':autoArchiveText(b)+'、'+md(archiveAt(b))+'に自動でアーカイブしました。';
const archivedLine=b=>el('p',{class:'rough-bk-later',text:archivedText(b)});
export const surveyLate=b=>{const d=new Date(b.survey.at);d.setDate(d.getDate()+1);d.setHours(MAIL_FROM,0,0,0);return +d<=NOW;};
// What the vendor must act on. Each item disappears once it is dealt with.
export const AWAY_KIND=BELL.away.team;
// A one-person business has no one to change to: the booking's date is what changes.
const awayKind=()=>soloStaff()?BELL.away.solo:AWAY_KIND;
// since: when the item came up (the bell's time), null where the sample does not keep it; key: tells two items of one kind apart.
const homeText=x=>whoLabel(x.who)+' が、作業を完了せずに退勤しました（'+hm(x.t)+'）。';
const nextMorning=t=>{const d=new Date(t);d.setDate(d.getDate()+1);d.setHours(MAIL_FROM,0,0,0);return +d;};
export function needsAction(){
 const out=[],add=(b,kind,text,since=null,key='',step='')=>out.push({b,kind,text,since,key,step}),away=awayBookings();
 for(const b of visible()){
  const s=statusOf(b);
  // The customer's cancel stays until the vendor checks it (one item, the money with it); an automatic one until opened.
  if(asked(b))add(b,BELL.cancelled,'お客様が予約をキャンセルしました。「キャンセルを確定」で、キャンセル料'+(refundable(b)>0.004?'と、受け取ったお金（'+money(refundable(b))+'）の扱い':'')+'を決めてください。',b.cancelAt);
  else if(b.status==='cancelled'&&!b.seen&&b.cancelBy!=='customer')add(b,BELL.autoCancel,'催促の後も決済がなく、予約が自動でキャンセルされました。'+(refundable(b)>0.004?'受け取ったお金を返すかどうかを決めてください。':''));
  // A reply the customer mailed back (本番: the server receives it by the 受付番号 in the subject), until the vendor answers it in MSG or marks it read.
  // A request to change the quote is its own item below, until the quote is sent again.
  const said=openInbox(b).filter(m=>m.kind!=='change'||!asking(b));
  if(said.length){const m=said.at(-1);add(b,BELL.inbox,'「'+m.text+'」（'+when(new Date(m.t))+'）。MSGで返事をするか、「対応済みにする」を押してください。',m.t,'','got');}
  if((b.mails||[]).some(m=>m.failed))add(b,BELL.mailFailed,'お客様へのメールを送れませんでした。予約を開いて、「もう一度送る」を押してください。',Math.max(...b.mails.filter(m=>m.failed).map(m=>m.t)));
  // An archived request waits for nothing (it comes back with 戻す).
  if(isArchived(b)){/* nothing to do */}
  else if(s==='pick'&&surveyOpen(b)){if(surveyLate(b))add(b,BELL.surveyLate,'下見の日時（'+md(b.survey.at)+'）を過ぎましたが、下見の完了が記録されていません。下見が済んでいたら、下見の「完了」を押してください。',nextMorning(b.survey.at));}
  else if(wishGone(b))add(b,BELL.wishGone,'お客様の希望の日時（'+b.slots.length+'件）が、全部過ぎました。「他の日時を提案」で、新しい日時を提案してください。',Math.max(...b.slots.map(x=>+new Date(x.at))));
  else if(s==='pick')add(b,b.declined?BELL.answer:BELL.pick,b.declined?'お客様から、提案した日時は都合が悪いと返事がありました'+(b.declined.words?'（「'+b.declined.words+'」）':'')+'。他の日時を確定してください。':b.survey?'下見が終わりました。見積書を付けて、予約日時を確定してください。':b.slots?.length?'お客様が希望した日時から、予約日時を確定してください。':'お客様と日時を相談して、予約日時を確定してください。',b.declined?.t??b.survey?.done?.t??b.got);
  if(s==='offered'&&asking(b))add(b,BELL.quoteAsk,'お客様から、見積もりの変更依頼がありました（「'+b.changeAsk.words+'」）。見積書を直して、送り直してください。',b.changeAsk.t);
  if(s==='offered'&&replyLate(b)&&!isArchived(b))add(b,BELL.replyLate,'提案した日時へのお客様の返事が、期日までにありませんでした。',b.late?null:toldDue(b,'reply'));
  if(s==='unpaid'&&b.failed&&asksAlone(b))add(b,BELL.autoFailed,'定期の自動引き落としに失敗しました。お金を受け取るまで訪問しません。');
  else if(s==='unpaid'&&payLate(b)&&(unpaidRule()==='keep'||b.noChase))add(b,BELL.payLate,b.noChase?'決済の期日を過ぎました。この予約は自動の催促を止めているため、待つか取り消すかを決めてください。':'催促の後も決済がありません。自動でキャンセルしない設定のため、待つか取り消すかを決めてください。',b.overdue?null:toldDue(b,'pay'));
  // A one-person business does every job itself, so there is nothing to assign.
  if(!soloStaff()&&['unpaid','fixed'].includes(s)&&!b.staff)add(b,BELL.assign,'割り当て（個人またはチーム）が未確定です。');
  if(!soloStaff()&&s==='fixed')for(const x of (b.extra||[]).filter(y=>y.ok&&!y.staff))add(b,BELL.assign,'追加の日時（'+when(x.at)+'）の割り当てが未確定です。',null,x.at);
  for(const x of away.filter(y=>y.b===b))out.push({b,kind:awayKind(),text:x.text,step:x.step,away:x});
  if(s==='fixed'&&b.fieldDone)add(b,BELL.workDone,b.fieldDone.by+' が、現場で作業を完了しました（'+fmt(b.fieldDone.t)+'）。金額を確かめて、作業完了のカードの「完了」を押してください。',b.fieldDone.t);
  else if(s==='fixed'&&workLate(b)){const home=leftUndone(b);add(b,BELL.workLate,(home?homeText(home):'予約日時（'+md(lastWork(b))+'）を過ぎましたが、作業が完了していません。')+'作業が済んでいたら、作業完了のカードの「完了」を押してください。',home?home.t:nextMorning(lastWork(b)));}
  if(s==='done'&&!b.paid&&!b.bad&&b.failed&&!invoicePast(b)&&ownBill(b))add(b,BELL.autoFailed,'ご登録のカードから引き落とせませんでした。お客様に請求書と決済リンクを送りました。');
  if(invoiceOwed(b)&&invoicePast(b))add(b,BELL.invoiceLate,'請求書の支払いの期日（'+md(invDue(b))+'）を過ぎました。支払われない時は、「貸し倒れにする」で閉じられます。',dayEnd(invDue(b))<NOW?dayEnd(invDue(b))+1:null);
  if(s==='done'&&!b.paid&&!b.bad&&!b.voided&&(b.docs?.invoice?restBefore(b)>0.004:!monthAfter(b)))add(b,BELL.receipt,'作業は完了していますが、支払いの受け取りが記録されていません。');
  if(s==='done'&&ownBack(b)>0.004)add(b,BELL.overpaid,'受け取った金額が予約の合計より多いため、差額を返金してください。');
  // A booking taken off with money still held, until it is given back (a visit taken off when the customer ended the 定期 too:
  // the notice of the end goes once it is opened, the money stays). A visit skipped (お休み) is not an item, as its money is
  // given back from the booking when the vendor decides; a cancel the customer made is one item until it is checked.
  if(b.status==='cancelled'&&b.cancelBy!=='skip'&&!asked(b)&&ownBack(b)>0.004)add(b,BELL.cancelRefund,(b.cancelBy==='customer'?'お客様がキャンセルしましたが':'予約を取り消しましたが')+'、受け取ったお金（'+money(ownBack(b))+'）を、まだ返していません。「返金」から返してください。');
 }
 // 1か月ごと: one item per month that is late or whose automatic payment failed, on the 定期's latest booking.
 for(const [id,s] of Object.entries(SERIES)){const last=seriesLast(id);if(!last||!visible().includes(last))continue;
  // The notice that the customer ended it goes once it is opened; money to give back stays an item of its own until it is.
  if(s.ended?.by==='customer'&&!s.ended.seen)add(last,BELL.seriesEnd,'お客様が、メールから定期をやめました（'+md(s.ended.t)+'）。'+(s.ended.off.length?'予約日時が来ていない予約（'+s.ended.off.length+'件）を取り消しました。':''),s.ended.t);
  // 全額前払い・1か月ごと: a month paid ahead whose visits will not all happen (定期を終えた, or its end day in that month).
  for(const k of Object.keys(s.bills||{})){const v=unusedOf(s,k);if(v>0.004)add(last,BELL.seriesRefund,monthName(k)+'分で先に受け取ったお金のうち、行わない予約の分（'+money(v)+'）を、まだ返していません。定期のカードの「返金」から返してください。',null,k);}
  for(const [k,x] of Object.entries(s.bills||{}))if(!x.paid&&!x.bad&&!x.refunded&&(x.failed||monthPast(last,k,x)))add(last,monthPast(last,k,x)?BELL.monthLate:BELL.autoFailed,
   monthName(k)+'分の'+(monthPast(last,k,x)?'支払いの期日（'+md(x.due??monthDue(last,k,x.t))+'）を過ぎました。':'自動の引き落としに失敗しました。お客様に決済リンクを送りました。')+(monthAhead(last)?'お金を受け取るまで、その月の予約は確定しません。':''),null,k);}
 return out;
}
// The notices that leave 対応が必要 once the booking is opened (自動でキャンセル・お客様が定期をやめた), kept on the bell a month: each person's own mark says
// whether they opened it (rough-bell-read.js).
export function openedNotices(){
 const out=[];
 for(const b of visible())if(b.status==='cancelled'&&b.seen&&!b.cancelBy)out.push({b,kind:BELL.autoCancel,text:'催促の後も決済がなく、予約が自動でキャンセルされました。',since:null,key:''});
 for(const [id,s] of Object.entries(SERIES)){const last=seriesLast(id);if(last&&visible().includes(last)&&s.ended?.by==='customer'&&s.ended.seen)out.push({b:last,kind:BELL.seriesEnd,text:'お客様が、メールから定期をやめました。',since:s.ended.t,key:''});}
 return out;
}
// Links keep the role being looked at (顧客対応 stays 顧客対応), as the sidebar's links do.
const roleNow=()=>{try{return parseRoute(location.hash).role;}catch{return 'company_admin';}};
const listLink=(q={})=>routeHash(roleNow(),'/appointments/',new URLSearchParams({rough:'1',...q}));
// Money the customer still owes with a deadline, before and after it (Jobber's 「Awaiting payment」 and 「Past due」):
// the payment before the visit, the invoice after it, and the month's bill of 1か月ごと. soon: within a day of the deadline.
export function moneyDues(){
 // since: when it was asked for. A bill is due by the end of its day, a payment before the work at its hour.
 const out=[],add=(b,kind,sum,due,late=+due<=NOW,since=0)=>{if(due==null||!(sum>0.004))return;out.push({b,kind,sum:round2(sum),due:+due,late,since,soon:!late&&+due-NOW<=864e5});};
 for(const b of visible()){
  if(statusOf(b)==='unpaid'&&asksAlone(b)&&b.status!=='cancelled')add(b,'決済',owedFirst(b),toldDue(b,'pay'));
  if(invoiceOwed(b))add(b,'請求書',askNow(b),invDue(b),invoicePast(b),b.docs?.invoice?.t);
 }
 for(const [id,s] of Object.entries(SERIES)){const last=seriesLast(id);if(!last||!visible().includes(last))continue;
  for(const [k,x] of Object.entries(s.bills||{}))if(!x.paid&&!x.bad&&!x.refunded)add(last,monthName(k)+'分の請求書',billRest(x),x.due??monthDue(last,k,x.t),monthPast(last,k,x),x.t);}
 return out.sort((p,q)=>p.due-q.due);
}
// 定期 with an end day still to come (Jobber: 「Ending within 30 days」), for the dashboard: the day it ends and its latest booking.
export const seriesEnds=()=>Object.entries(SERIES).filter(([,s])=>s.until&&!s.ended).map(([id,s])=>({id,until:s.until,b:seriesLast(id),every:everyText(s)})).filter(x=>x.b&&visible().includes(x.b));
export const dueDot=d=>dotText(d.late?'期日切れ':d.soon?'期日が近い':'期日まで',d.late?'red':d.soon?'orange':'grey');
const byDay=d=>/請求書/.test(d.kind),daysTo=d=>Math.round((new Date(dayOfT(d.due)+'T12:00')-new Date(dayOfT(NOW)+'T12:00'))/864e5);
export const dueSpan=d=>byDay(d)?d.late?'超過 '+Math.max(1,-daysTo(d))+'日':daysTo(d)>0?'あと '+daysTo(d)+'日':'今日まで':d.late?'超過 '+span(NOW-d.due):d.due<=NOW?'今日まで':'あと '+span(d.due-NOW);
export const dueWhen=d=>byDay(d)?when(new Date(d.due)).replace(/\s*\d+:\d+$/,''):when(new Date(d.due));
// 予約スケジュールのドラッグ（Jobber・Housecall Pro・ServiceTitan と同じ）：置いた先の日時と担当で、予約一覧と同じ小窓を
// 開く（日時を確定・他の日時を提案・日時を変更・割り当て）。日時と担当の両方が変わった時は、日時が保存された後に割り当てを開く。
// 小窓の中身は入れてあるだけで、確定は業者が押す。
export function scheduleDrop(no,at,staff,paint){
 const b=BOOKINGS.find(x=>x.no===no);if(!b||b.status==='cancelled'||statusOf(b)==='done')return false;
 // 予約スケジュール only repaints itself: the step is kept here, as 予約一覧's own redraw does (and again when it is undone).
 const redraw=()=>{keep();paint();};
 const moveStaff=staff!==undefined&&staff!==(b.staff||'');
 if(!at||at===b.at){if(moveStaff&&b.at)assign(b,redraw,staff);return moveStaff;}
 let chained=false;
 const after=()=>{redraw();if(!chained&&moveStaff&&b.at===at){chained=true;if(staff)assign(b,redraw,staff);else if(canUnassign(b))unassign(b,redraw);}};
 if(statusOf(b)==='pick'){const x=(b.slots||[]).find(y=>y.at===at);x?choose(b,x,after):b.byHand&&!(b.slots||[]).length?fixAgreed(b,at,after):propose(b,after,{date:at.slice(0,10),time:at.slice(11,16)});}
 else changeDate(b,after,at);
 return true;
}
// The lower edge of a booking pulled in 予約スケジュール (Jobber: "drag the edge of the appointment to shorten or extend"): its 所要時間の目安.
// The person must still be free for that long, as in 割り当て; the customer is not told (the length is the vendor's own plan).
export async function scheduleLength(no,len,paint){
 const b=BOOKINGS.find(x=>x.no===no);if(!b||b.status==='cancelled'||statusOf(b)==='done'||len===lengthOf(b))return paint();
 if(b.staff&&!canWork(b.staff,freeFor(b,b.at,len))){toast(b.staff+' は、この所要時間では働けません（勤務時間外か、ほかの予約と重なります）');return paint();}
 if(!carFree(b,b.car,b.at,len)){toast(b.car+' は、この所要時間では使えません（ほかの予約と重なります）');return paint();}
 if(!await confirmPopup('所要時間を変更',[b.name+' 様の予約（'+when(b.at)+'）',hoursText(lengthOf(b))+' → '+hoursText(len)],{go:true}))return paint();
 const redraw=()=>{keep();paint();},mark=hold(b);b.len=len;note(b,'所要時間の目安を '+hoursText(len)+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：所要時間を変えました');
}
// A booking put back on 日時未確定の予約 (Jobber: dragged back to the unscheduled panel): 日時を取り消す.
export function scheduleUnset(no,paint){
 const b=BOOKINGS.find(x=>x.no===no);if(!b)return;
 if(!canUnset(b))return toast(isRec(b)?'定期の予約は、ここへは戻せません':(b.extra||[]).length?'日時を追加した予約は、ここへは戻せません':'お客様の返事を待っている予約は、ここへは戻せません');
 unsetDate(b,()=>{keep();paint();});
}
// What can be done to a booking without opening it (予約一覧's 「…」), for the summary in 予約スケジュール.
// 予約を作る (rough-new-booking.js; Jobber's 「New Job」 from the schedule, the jobs list and the client): a booking the vendor makes
// for a customer who called or asked in person. It starts as 日時未確定; with a date, the same 予約日時の確認 as any booking
// opens (the quote, the mail, the payment timing), and who goes is set once the date is. v: the customer (id '' for a new one),
// service, price, address, at ('' to decide later, T00:00 for a day with no time), len, staff, car, note, tell, by.
export function scheduleMake(v,paint){
 const no='R-'+String(Math.max(...BOOKINGS.map(x=>Number(x.no.slice(2))))+1).padStart(10,'0');
 const x={no,mk:markerMoves().length,byHand:true,made:NOW,got:NOW,via:v.via||'',id:v.id,name:v.name,phone:v.phone||'',mail:v.mail||'',flag:v.flag||'new',isNew:!!v.isNew,markers:v.markers||[],service:v.service,price:v.price,address:v.address,kind:v.kind||'個人宅',media:v.media||[],found:v.found||'',
  status:'pick',at:null,staff:'',car:'',paid:false,mails:[],events:[],refunded:0,refunds:[],quote:null,final:null,docs:{},pays:[],signed:'',signImg:'',absent:false,slots:v.at?[slot(v.at)]:[],extra:[]};
 x.items=v.items?.length?structuredClone(v.items):[svcItem(x)];if(v.site)x.site=v.site;if(v.fields)x.fields=v.fields;if(v.len&&v.len!==lengthOf(x))x.len=v.len;if(v.note)x.notes=[{t:NOW,who:v.by||'',text:v.note}];
 // 定期 (Jobber's Job type: Recurring): the first visit; the billing follows 設定 until 金額・請求を変更.
 if(v.every){let n=1;while(SERIES['S-'+String(n).padStart(4,'0')])n++;const id='S-'+String(n).padStart(4,'0');
  SERIES[id]={id,every:v.every,unit:null,auto:false,price:null,bills:{},change:null};Object.assign(x,{series:id,n:1});}
 if(v.staff||v.car)x.given={staff:v.staff||'',car:v.car||''};
 BOOKINGS.push(x);keep();
 const redraw=()=>{keep();paint();};
 redraw();
 // 「いいえ」 at 予約日時を確定: the booking stays with the date as its wished time, and says so, or it is made a second time.
 if(v.at)choose(x,x.slots[0],redraw,v.tell!==false).then(()=>{if(x.at||x.status!=='pick'||!BOOKINGS.includes(x))return;
  undoToast('受付番号 '+no+'：予約を「日時未確定」で残しました',{onUndo:()=>{if(x.at||x.events.length||x.mails.length)return toast('受付番号 '+no+'：この後に操作したため、元に戻せません');BOOKINGS.splice(BOOKINGS.indexOf(x),1);if(x.series)delete SERIES[x.series];keep();paint();toast('受付番号 '+no+'：新規作成の前に戻しました');}});});
 else toast('受付番号 '+no+'：「日時未確定」に入れました');
 return x;
}
// The date agreed with the customer by phone, for a booking made by hand with no date yet.
const fixAgreed=(b,at,r,tell=true)=>{const x=slot(at);return choose(b,x,()=>{if(b.at===at&&!b.slots.length)b.slots=[x];r();},tell);};
function decideDate(b,r){
 const date=el('input',{type:'date',min:todayOf()}),time=el('input',{type:'time',step:'300'}),fd=field('日付',date,292),ft=field('時刻',time,292);
 const tell=sw(el('select',{'aria-label':'お客様へのお知らせ'},el('option',{value:'yes'},'知らせる'),el('option',{value:'no'},'知らせない')));if(!b.mail){tell.value='no';tell.disabled=true;}
 roughDialog('日時を確定',mailForm(fd,ft,field('お客様へのお知らせ',tell,292)),{width:334,saveLabel:'次へ',tip:'今は、日時が未確定です。\n\n① 電話などで決めた日付と時刻を入れます。\n② お客様に知らせるかを選びます。\n③ 「次へ」を押し、確かめて「はい」を押します。\n\n予約の日時が確定します。',onSave(){
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');if(!date.value||!time.value){(date.value?time:date).focus();return '入力を確認してください。';}
  if(pastTime(date.value+'T'+time.value)){fd.setError(PAST);date.focus();return '入力を確認してください。';}
  fixAgreed(b,date.value+'T'+time.value,r,tell.value==='yes');}});
}
// What 予約を作る and the calendar build their fields with.
export const makeParts={lenSelect,staffSelect:(...a)=>staffSelect(...a),areaOf:a=>areaOf(a),itemsEditor:(...a)=>itemsEditor(...a),svcItem:(...a)=>svcItem(...a),itemsOf:b=>itemsOf(b),itemsTotal:l=>itemsTotal(l),priceHead:()=>'明細（$'+inGst('・GST込み')+'）',
 siteFields:v=>siteFields(v),shrinkPhoto:f=>shrinkPhoto(f),recurring:()=>vendorSetting('recurring')==='on'};
export const makeSame=async(b,paint)=>(await import('./rough-new-booking.js')).newWindow({from:b,me:USER,paint});
// pay: the place in b.pays of the payment whose row it opens from (お客様のページの支払いの履歴).
export const scheduleActs=(no,paint,pay=null)=>{const b=BOOKINGS.find(x=>x.no===no);return b?quickActs(b,()=>{keep();paint();},pay):[];};
// Several bookings at once (Jobber: 「Reschedule & reassign」, https://help.getjobber.com/en/articles/new-schedule/ ): one window with
// 日付 and スタッフ, either or both, each booking keeping its own time. Each goes through the same rules as alone: a person who cannot
// work it (at the new time, when it moves) is left out, a date that is not one of the customer's wishes waits for their 「はい」, the
// person going on it at once, as when one is dragged to another day and person (scheduleDrop). closed(date): the name of a day off.
export function scheduleMany(nos,closed,paint){
 const list=nos.map(no=>BOOKINGS.find(x=>x.no===no)).filter(Boolean).sort((p,q)=>p.at.localeCompare(q.at)),redraw=()=>{keep();paint();},rows=el('ul',{class:'rough-many-list'}),solo=soloStaff();
 const date=el('input',{type:'date',min:todayOf()}),fd=field('日付',date,292),why=reasonSwitch('vendor',()=>sync()),fy=field('理由',why.node,292),preview=mailPeek();
 const who=el('select',{'aria-label':'スタッフ'},el('option',{value:''},'選んでください'),el('optgroup',{label:'チーム'},Object.keys(TEAMS).map(t=>el('option',{value:t},whoLabel(t)))),el('optgroup',{label:'個人'},STAFF.map(x=>el('option',{value:x.name},x.name)))),fw=field('スタッフ',who,292);
 const atOf=b=>date.value+'T'+b.at.slice(11,16),wished=b=>(b.slots||[]).some(x=>x.at===atOf(b));
 // What becomes of each booking when they all change, in the order they change: two of the chosen ones can run into each other, on the
 // new day or on the one person. at: its new time; to: who goes instead; off: what comes off, lines: why.
 const plan=()=>{const was=list.map(b=>[b,b.at,b.staff,b.car]),out=new Map();
  try{for(const b of list){
   const state=statusOf(b),x={at:'',to:'',text:[],lines:[]};out.set(b,x);
   const movable=['offered','unpaid','fixed'].includes(state),same=!!date.value&&atOf(b)===b.at,staffed=['unpaid','fixed'].includes(state);
   if(date.value&&!movable){x.text=['日時を変えられません'];continue;}
   if(!date.value&&who.value&&!staffed){x.text=[STATUS[state]?.[0]||''];continue;}
   if(!date.value&&!who.value){x.idle=true;x.text=[solo?'時刻はそのまま':'今：'+(b.staff||STATE.noWho)];continue;}
   if(date.value&&!same){x.at=atOf(b);x.now=wished(b);}
   const at=x.at||b.at,free=who.value&&canWork(who.value,freeFor(b,at));
   if(x.at)x.text.push(x.now?'お客様の希望の日時。すぐに決まります':'お客様の「はい」で決まります');else if(same)x.text.push('同じ日です');
   if(who.value&&who.value!==b.staff&&(x.at||staffed)&&free&&(!x.at||carFree(b,b.car,at))){x.to=who.value;x.text.push((date.value?'担当：'+(b.staff?whoLabel(b.staff):STATE.noWho)+' → '+whoLabel(who.value):'割り当てます')+(lackNote(who.value,b,at)?'（資格に注意）':''));}
   else if(who.value&&!date.value){x.idle=free;x.text.push(!free?'勤務時間外か、ほかの予約があります':lackNote(who.value,b,at)?'割り当てます（資格に注意）':'割り当てます');}
   if(x.to)b.staff=x.to;
   if(x.at){const l=offLines(b,at),y=offAt(b,at);if(l.length){x.lines=[...l,OFF_SAY];x.text.push([b.staff?'担当：'+whoLabel(b.staff)+' → 解除':'',y.car?'車両：'+b.car+' → 解除':''].filter(Boolean).join('・'));}
    b.at=at;if(y.who||y.car)b.staff='';if(y.car)b.car='';}
   if(who.value&&date.value&&!x.to&&!x.lines.length&&who.value!==b.staff)x.text.push('担当は変わりません'+((x.at||staffed)&&!free?'（勤務時間外か、ほかの予約があります）':''));
  }}finally{for(const [b,at,staff,car] of was)Object.assign(b,{at,staff,car});}return out;};
 const sync=()=>{fd.setError('');fw.setError('');fy.hidden=!date.value;const p=plan();
  rows.replaceChildren(...list.map(b=>{const x=p.get(b);return el('li',{class:x.at||x.to||x.idle?'':'is-ng'},el('strong',{},clipText(b.name+' 様')),el('span',{text:when(b.at)}),el('span',{class:'rough-many-said',text:x.text.join('\n')}));}));
  const b=list.find(y=>p.get(y).at);
  preview.put(b?wished(b)?mailWith(b,why.value()==='customer'?'date-moved':'date-change',[],{...baseOf(b),visit:new Date(atOf(b))},{...values(b,atOf(b)),'変更前の日時':when(b.at)},false):mailWith(b,why.value()==='customer'?'date-ask':'date-confirm',[],{...baseOf(b),offered:new Date(later(b)+MAIL_WAIT)},{...values(b),'提案した日時':when(atOf(b))},false):null);};
 date.addEventListener('input',sync);who.addEventListener('change',sync);sync();
 roughDialog('まとめて変更',mailForm(el('div',{class:'root-setting-row'},fd,solo?null:fw),fy,rows),{width:640,left:preview.see,saveLabel:'変更',tip:'今は、'+list.length+'件の予約を選んでいます。\n雨の日や、急に人が足りなくなった日に使います。\n\n① '+(solo?'新しい日付を選びます。':'新しい日付か、新しい担当を選びます。両方でもかまいません。')+'\n② 日付を選んだ時は、理由も選びます。メールの文が変わります。\n③ 予約ごとの右の文を確かめて、「変更」を押します。\n\n時刻は、そのままです。\n・お客様の希望の日時：すぐに決まります。\n・希望にない日時：お客様が「はい」を押すと決まります。'+(solo?'':'\n・新しい担当が働けない予約：担当は変わりません。')+'\n\nその日時に働けない担当は、割り当てが解除されます。\n\n日付を変えた予約のメールは、10分後に1件ずつ送ります。それまでは、予約を開いて戻せます。'+(solo?'':'\n担当だけを変えた時は、メールを送りません。'),async onSave(){
  if(!date.value&&!who.value){fd.setError(solo?'日付を入力してください。':'日付かスタッフを選んでください。');date.focus();return '入力を確認してください。';}
  const bad=!date.value?'':date.value<=dayOfT(NOW)?'明日から後の日にしてください。':closed(date.value)?shutDay(closed(date.value))+'には変えられません。':'';if(bad){fd.setError(bad);date.focus();return '入力を確認してください。';}
  const p=plan(),ok=list.filter(b=>p.get(b).at||p.get(b).to);if(!ok.length)return !date.value?'この担当に変えられる予約がありません。':who.value?'変えられる予約がありません。':'この日に変えられる予約がありません。';
  const {notesAt}=await import('./rough-free-times.js'),notes=ok.map(b=>{const x=p.get(b);return [b,[...(x.to&&leaving(b,x.to).length?[...leavingText(b,x.to),leavesText(b,x.to)]:[]),...x.lines,...(x.at?notesAt(b.no,x.at):[])]];}).filter(([,l])=>l.length).sort((q,r)=>!!p.get(r[0]).lines.length-!!p.get(q[0]).lines.length).map(([b,l])=>b.name+' 様：'+l.join(''));
  if(notes.length&&!await confirmPopup('まとめて変更',['このまま変更しますか？'],{go:true,extra:warnList([...notes.slice(0,5),...(notes.length>5?['ほか '+(notes.length-5)+' 件']:[])])}))return false;
  const dated=ok.filter(b=>p.get(b).at),put=ok.filter(b=>p.get(b).to),was=ok.map(b=>[b.no,snapOf(b)]);let gone=0;
  for(const b of ok){const x=p.get(b),old=b.at,give=()=>{if(x.to){b.staff=x.to;note(b,'割り当てを '+whoLabel(b.staff)+' にしました（まとめて変更）','','fixed');}};
   if(!x.at){give();continue;}
   const mark=hold(b),t=later(b),say=why.text()+'・まとめて変更';
   note(b,x.now?'予約日時を '+when(old)+' から '+when(x.at)+' に変更しました（'+say+'）':'予約日時を '+when(old)+' から変えるため、'+when(x.at)+' を提案しました（'+say+'）','','date',x.now?'':'予約日時を '+when(old)+' から変えるため、'+when(x.at)+' を提案します（'+say+'）');
   b.at=x.at;if(!x.now){b.status='offered';b.late=false;}
   give();if(fitAssign(b))gone++;
   x.now?logWith(b,t,why.value()==='customer'?'date-moved':'date-change',[],{'変更前の日時':when(old)}):log(b,t,why.value()==='customer'?'date-ask':'date-confirm');
   offerUndo(mark,redraw,'受付番号 '+b.no+'：'+when(x.at)+(x.now?' に変更しました':' をお客様に提案します'));}
  redraw();
  if(!dated.length){for(const x of was)x.push(snapOf(BOOKINGS.find(b=>b.no===x[0])));undoToast(put.length+'件の担当を '+who.value+' に変えました',{onUndo:()=>{putBack(was);redraw();toast('元に戻しました');}});return;}
  toast(dated.length+'件の日付を変えました（お客様へのメールは10分後に送ります）'+(put.length?'。担当を '+who.value+' に変えた予約 '+put.length+'件':'')+(gone?'。担当が解除された予約 '+gone+'件':''));}});
}
// step: the card of the booking to open on (fixed: 割り当て; 担当の変更が必要).
// step: the card it opens on (got・fixed・survey・date), or a window over 日時選択 (propose: 他の日時を提案, quote: 見積書を添付, then
// 予約日時を確定 for the wished time at, 他の日時を提案 for any other).
export const bookingHref=(no,step='',at='')=>listLink({no,...(step?{step}:{}),...(at?{at}:{})});
// The same sample bookings for the other new screens (シフト・経費・ダッシュボード).
export const sampleBookings=()=>visible();
// The bookings of a CSV (rough-bookings-csv.js): numbered on from the last one, and taken back.
export function csvAdd(list){let n=Math.max(...BOOKINGS.map(b=>Number(b.no.slice(2))));for(const x of list)BOOKINGS.push(Object.assign(x,{no:'R-'+String(++n).padStart(10,'0'),mk:markerMoves().length}));keep();return list;}
export function csvDrop(nos){const gone=new Set(nos);BOOKINGS=BOOKINGS.filter(b=>!gone.has(b.no));keep();}
// The 定期's month bills, for the reports: each with its refunds and write-offs, and the visits it is for. unused: the
// part paid for the dates no longer visited (定期を終えた後) not yet given back (顧客名簿 keeps such a customer).
export const monthBills=()=>Object.entries(SERIES).flatMap(([id,s])=>{const list=seriesBookings(id).filter(y=>visible().includes(y));
 return list.length?Object.entries(s.bills||{}).map(([k,x])=>({series:id,month:k,...structuredClone(x),ahead:before()&&!deposit(),label:billLabel(k),got:structuredClone(billPays(x)),paidOn:x.paid?Math.max(...billPays(x).map(gotAt)):null,endedAt:s.ended?.t??null,unused:unusedOf(s,k),unmade:before()&&!deposit()?unmadePays(s,k):[],...monthOut(list.find(y=>y.docs?.month?.key===k)||list.at(-1),k),rest:billRest(x),due:x.due??monthDue(list.find(y=>y.at&&planKey(y)===k)||list.at(-1),k,x.t),refunds:structuredClone(x.refunds||[]),bads:structuredClone(x.bads||[]),visits:list.filter(y=>y.docs?.month?.key===k||monthAhead(y)&&!!y.at&&planKey(y)===k).map(y=>y.no)})):[];});
export {TEAMS,teamOf,money,NOW,expensesOf,when,CARS,amount,taken,statusOf,placeLink,openDoc,payOf,left,whoLabel,asking,asked as cancelToCheck,later,bookingDay};

function nextText(b){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),dep=depOf(b),yes='お客様が「はい」を押すと'+(autoVisit(b)&&b.at?'、'+md(chargeAt(b))+'に、ご登録のカードから自動で引き落とします。':leadVisit(b)&&b.at?'、'+md(chargeAt(b))+'に、決済リンクを自動で送信します。':pre(b)?(dep?'一部入金の':'')+'決済リンクが自動で送信されます。':'予約が自動で確定します。');
 if(s==='offered'&&replyLate(b))return ['お客様の返事の期日（'+when(toldDue(b,'reply'))+'）を過ぎました。',yes];
 if(s==='offered')return [asksYes(b)?'見積もり金額と予約日時について、お客様の返事を待っています。':'提案した日時について、お客様の返事を待っています。',yes,'返事の期日：'+(toldDue(b,'reply')?when(toldDue(b,'reply')):d.reply)];
 if(s==='unpaid'&&b.failed)return ['定期の自動引き落としに失敗しました。','お金を受け取るまで訪問しません。','支払われると予約が自動で確定します。'];
 if(s==='unpaid'&&payLate(b)&&b.noChase)return ['決済の期日を過ぎました。','この予約は、自動の催促を止めています。\n待つか、取り消すかを決めてください。'];
 if(s==='unpaid'&&payLate(b))return ['決済の期日を過ぎたため、催促メールを自動で送信しました。',unpaidRule()==='keep'?'自動でキャンセルしない設定です。\n待つか、取り消すかを決めてください。':'決済がない場合は'+d.stop+'ごろに自動でキャンセルされます。'];
 if(autoAhead(b))return [md(chargeAt(b))+'に、ご登録のカードから自動で引き落とします。','引き落としが完了すると予約が自動で確定します。'];
 if(leadAhead(b))return [md(chargeAt(b))+'に、決済リンクを自動で送信します。','決済が完了すると予約が自動で確定します。'];
 if(s==='unpaid')return [(dep?'一部入金（'+money(dueNow(b))+'）の':'')+sentSay(b,'決済リンク','決済リンクを自動で送信しました。',...ASKS_PAY),'決済が完了すると予約が自動で確定します。','決済の期日：'+(toldDue(b,'pay')?when(toldDue(b,'pay')):d.pay)];
 if(s==='fixed'&&workLate(b))return [leftUndone(b)?homeText(leftUndone(b)):'予約日時（'+md(lastWork(b))+'）を過ぎました。','作業が済んでいたら、作業完了のカードの「完了」を押してください。'];
 // Given back before the work: what was given back is asked for again after it.
 const rest=round2(left(b)-owedExtra(b)),again='残り（'+money(rest)+'）は作業完了後に受け取ります。';
 if(s==='fixed'&&pre(b)&&!dep&&b.refunded&&rest>0.004)return ['予約が確定しています。',again];
 if(s==='fixed'&&monthAhead(b))return ['予約が確定しています。',b.paid?'代金は、'+monthName(planKey(b))+'分の支払いで受け取り済みです。':'代金は、'+monthName(planKey(b))+'分の支払いで、まとめて受け取ります。'];
 if(s==='fixed')return monthAfter(b)?['予約が確定しています。','支払いは、毎月決まった日に、その月の分をまとめて請求します。']:!pre(b)?['予約が確定しています。','支払いは、作業完了後にその場で受け取ります（カード・現金・振込）。']:dep?['一部入金（'+money(baseTaken(b))+'）の決済が完了し、予約が確定しています。',rest>0.004?again:'代金は、すべて受け取り済みです。']:['決済が完了し、予約が確定しています。'];
 if(ownBack(b)>0.004)return ['作業が完了しています。','受け取った金額が、予約の合計より '+money(taken(b)-(b.refunded||0)-amount(b))+' 多くなっています。','「返金」から、差額を返金してください。'];
 if(monthAfter(b)&&!b.docs?.month&&heldNow(b)-amount(b)>0.004)return ['作業が完了しています。','多く受け取った '+money(heldNow(b)-amount(b))+' は、次の請求から引きます。'];
 if(!b.paid&&monthAfter(b))return b.docs?.month?['作業が完了しています。',monthName(b.docs.month.key)+'分の'+sentSay(b,'請求書と決済リンク','請求書と決済リンクを、メールで送りました。','month'),'お客様の支払いを待っています。']:['作業が完了しています。','この予約の代金は、'+monthName(billMonth(b))+'分の請求で、まとめて請求します。'];
 if(b.paid&&!ownBill(b))return ['作業が完了しています。','代金は、'+monthName(monthAfter(b)?billMonth(b):planKey(b))+'分の'+(monthAhead(b)?'支払い':'請求')+'で受け取り済みです。'];
 if(!b.paid&&b.docs?.invoice)return ['作業が完了しています。',sentSay(b,'請求書と決済リンク','請求書と決済リンクを、メールで送りました。','invoice'),'お客様の支払い（'+money(left(b))+'）を待っています。','その場で受け取った時は、「受け取りを記録」から記録します。'];
 if(b.voided)return ['作業が完了しています。','請求書は、無効にしました。','もう一度請求する時は、「請求書を送る」を押してください。'];
 if(!b.paid&&b.unbilled)return ['作業が完了しています。','請求書は、まだ送っていません。','「請求書を送る」から送ってください。'];
 if(!b.paid)return ['作業が完了しています。','支払いの受け取りを記録してください。'];
 return ['作業が完了し、お支払いもすべて済んでいます。'];
}


// ---- quote and invoice (PDF) ----
const DOC_NAMES={quote:'見積書',invoice:'請求書',receipt:'領収書',month:'請求書（1か月分）',monthrc:'領収書（1か月分）',adjust:'調整書',report:'作業の報告',payrc:'領収書（前払い）'};
const DOC_PREFIX={quote:'Q-',invoice:'INV-',receipt:'RC-',month:'INV-',monthrc:'RC-',adjust:'AN-',report:'WR-',payrc:'PR-'};
// The month a visit on 1か月ごと is paid with: its bill (後払い・一部入金) or the month of its date (全額前払い).
const monthKeyOf=b=>b.docs?.month?.key||(monthAhead(b)&&b.at?planKey(b):null);
// A month's paper can name its month ('monthrc@2026-12'): under 全額前払い a month is paid while another month's visit is at hand.
const docKey=(b,k)=>{const [kind,key]=k.split('@');return [kind,key||(kind==='month'||kind==='monthrc'?monthKeyOf(b):null)];};
// 書類の番号: one row of numbers for a booking's invoices and receipts together, so INV- and RC- with the same digits are always the
// invoice and the receipt of one paper. A new paper takes the next number; the first receipt of an invoice takes that invoice's.
const paperRev=p=>p.rev||1;
const pickRev=(all,inv)=>inv&&!all.some(p=>p.k==='receipt'&&paperRev(p)===paperRev(inv))?paperRev(inv):Math.max(0,...all.map(paperRev))+1;
const revsOf=b=>[...(b.prev||[]).filter(p=>['invoice','receipt'].includes(p.k)),...['invoice','receipt'].flatMap(k=>b.docs?.[k]?[{...b.docs[k],k}]:[])];
const nextRev=(b,kind)=>{const inv=kind==='receipt'?b.docs?.invoice:null;return pickRev(revsOf(b),inv&&!inv.undone?inv:null);};
const revPart=n=>n>1?{rev:n}:{};
// The same for a month's invoice and receipt (1か月ごと).
function nextMonthRev(b,k,kind){
 const x=seriesOf(b)?.bills[k],list=seriesBookings(b.series),inv=list.map(y=>y.docs?.month).find(m=>m?.key===k);
 const all=[...list.flatMap(y=>[...(y.prev||[]).filter(p=>p.k==='month@'+k),...(y.docs?.month?.key===k?[y.docs.month]:[])].map(p=>({k:'invoice',rev:p.rev}))),...[...(x?.rcPrev||[]),...(x?.rc?[x.rc]:[])].map(p=>({k:'receipt',rev:p.rev}))];
 return pickRev(all,kind==='monthrc'?inv:null);
}
// A paper made again (請求書を直す, a receipt with a refund) takes the next number: INV-0000001020-2.
// A paper not made yet (a draft, made null) shows the number it will take: an invoice or a receipt made again takes the next.
export const docNo=(b,k,made)=>{const [kind,key]=docKey(b,k);if(kind==='adjust')return DOC_PREFIX.adjust+b.no.slice(2)+'-'+key;if(kind==='receipt'&&key)return key;
 if(kind==='payrc')return DOC_PREFIX.payrc+b.no.slice(2)+(Number(key)>1?'-'+key:'');
 const cur=made===undefined?(kind==='monthrc'?seriesOf(b)?.bills[key]?.rc:b.docs?.[kind]):made,rev=cur?cur.rev:['invoice','receipt'].includes(kind)?nextRev(b,kind):kind==='monthrc'?nextMonthRev(b,key,kind):b.docs?.[kind]?.rev;
 return DOC_PREFIX[kind]+(key?b.series.slice(2)+'-'+key.replace('-',''):b.no.slice(2))+(rev>1?'-'+rev:'');};
// A fee paid and then moved to the booking (予約を再開) is named so on the papers made after.
const payName=p=>p.moved?'キャンセル料から充てたお金':p.label;
const fileName=(b,k,made)=>DOC_NAMES[docKey(b,k)[0]]+'_'+docNo(b,k,made)+'.pdf';
// 払い終わった後の増額 (U16・U20 of the table): the paper paid stays as it is, and a new one asks only for what was added. base
// keeps what the paper before it was for (no, sum, taxed: the part with GST, items, k: which paper), on the new paper.
const paidBase=(b,x)=>({t:later(b),no:docNo(b,x.k,x.made),k:x.k,sum:charge(b),taxed:charge(b)*gstShare(b),items:plain(linesOf(b))});
// again: money given back before the work from the paper it was paid on (全額前払い・1か月ごと), asked for again on the new paper as
// a line of its own. That paper still has its price and its GST, so the line adds neither (docData, docValue).
const againOf=d=>d?.base?.again||0;
// The base when the price v is lower than that paper says: it is taken as v, and the rest of the money is asked for again.
const fitBase=(base,v,list)=>againOf({base})&&v<base.sum-0.004?{...base,sum:v,taxed:taxableSum(list),items:plain(list),again:round2(base.again-(base.sum-v))}:base;
// The same once the booking has that price: the month's receipt is lowered by the difference, with a note of its own.
function lowerBase(b,base,why,t){
 const fit=fitBase(base,charge(b),linesOf(b));if(!fit||fit===base)return base;
 const gap=round2(base.sum-fit.sum),k=refundPaper(b,{...monthPaper(b),sum:gap},why,t),last=b.refunds.at(-1);last.gap=round2((last.gap||0)+gap);
 note(b,(k.startsWith('adjust@')?'調整書（'+docNo(b,k)+'）':'返金を載せた領収書（'+docNo(b,k)+'）')+'を作りました','','take');return fit;
}
const addBase=b=>b.docs?.invoice?.base||b.docs?.receipt?.base||[...(b.prev||[])].reverse().find(p=>p.base&&p.end?.how==='void')?.base||null;
// The papers of a booking when more was added after it was paid, for 集計レポート: the ones kept, then the one now. since: the
// money after that time is its own.
export function addedPapers(b){
 const k=b.docs?.invoice?.base?'invoice':b.docs?.receipt?.base?'receipt':null,made=k&&b.docs[k],now=taxableSum(linesOf(b));
 return [...(b.prev||[]).filter(p=>p.end?.how==='kept'&&p.main).map(p=>({k:p.k,made:p,kept:true,sum:p.value,taxed:p.taxed,gst:gstStep(p.base?.taxed||0,(p.base?.taxed||0)+p.taxed),items:p.items,since:p.base?.t??-Infinity})),
  ...(made?[{k,made,sum:round2(charge(b)-made.base.sum),taxed:now-made.base.taxed,gst:gstStep(made.base.taxed,now),items:againOf(made)&&charge(b)-made.base.sum<0.005?[]:addedLines(made.base,linesOf(b)),since:made.base.t}]:[])];
}
// A visit as its month's bill has it: without what was added after the month was paid.
const onBill=x=>{const a=basesOf(x)[0];return a?.k.startsWith('month')?a:{sum:amount(x),taxed:amount(x)*gstShare(x),items:linesOf(x)};};
// A 定期's visit paid by the month has a bill of its own only for what was added to it.
const ownBill=b=>!monthly(b)||!!addBase(b);
// The lines added: the new ones when the ones before are all still there, else the change in one line.
function addedLines(base,now){
 const key=x=>JSON.stringify([x.name,Number(x.qty)||0,Number(x.unit)||0,gstFree(x)]),rest=[...now];
 const kept=base.items.every(x=>{const i=rest.findIndex(y=>key(y)===key(x));if(i<0)return false;rest.splice(i,1);return true;});
 return kept&&rest.length?rest:[{name:'金額の変更（'+money(base.sum)+' → '+money(itemsTotal(now))+'）',qty:1,unit:round2(itemsTotal(now)-base.sum)}];
}
// The same payment on more than one visit (一部入金 carried on) is one line on the month's paper.
const oncePaid=pays=>[...pays.reduce((m,p)=>{const k=p.t+p.label+p.how,x=m.get(k);m.set(k,{...p,sum:round2((x?.sum||0)+p.sum)});return m;},new Map()).values()];
// A paper's dates are days in its issuer's time zone (設定.md 発行者情報).
const ymd=(t,tz)=>companyDay(t,tz).replaceAll('-','/');
// A paper once made is a copy of that moment (2026-12-11): the money moved after it is not on it.
const upTo=(list,made)=>(list||[]).filter(x=>!made||x.t<=made.t);
// What a paper counts as received, as 予約一覧's 残り does: its payments less the refunds, except a refund made after the
// work once the payments covered the amount (giving back what came in over it, or a part not done: it opens no 残り).
export const doneAt=b=>(b.events||[]).find(e=>e.kind==='done'&&e.stage==='done')?.t??null;
// 売上を数える日 (2026-12-10: 売上の計上日は、作業終了の日): the day the work was finished. Marked done before the booking's day:
// the day it was marked (作業完了日, doneAt). Marked done later: the work was done on the booking's day, which stays.
// One place for 概要・日別・月別・スタッフ・スタッフの成績・ダッシュボード・スキマくんAI・定時レポート・CSV・予約ごとの利益・お客様の利用日.
export const saleAt=b=>{const t=doneAt(b);return t!=null&&b.at&&companyDay(t)<b.at.slice(0,10)?t:b.at;};
function receivedOn(b,value,pays,refunds){
 const {of}=settleRefunds([{sum:value}],pays,refunds,doneAt(b));
 return round2(pays.reduce((n,p)=>n+p.sum,0)-refunds.filter(r=>!of.get(r)).reduce((n,r)=>n+r.sum,0));
}
// The same for a paper that asks only for what was added: what came on it, and not on the papers before it (spread).
const onAdded=(b,value,base,pays,refunds)=>{const [first,own]=spread([{sum:base.sum},{sum:value,since:base.t}],pays,refunds,doneAt(b));return {...own,rest:round2(own.rest+Math.min(Math.max(base.again||0,first.back-first.low),Math.max(0,first.rest)))};};
const receivedFor=(b,value,base,pays,refunds)=>base?Math.max(0,round2(value+(base.again||0)-onAdded(b,value,base,pays,refunds).rest)):receivedOn(b,value,pays,refunds);
// What a receipt says is still to be paid: its amount less what it counts as received. A receipt taken down (取りやめ: the
// fee taken back with 予約を再開) asks for nothing.
const receiptOwed=b=>{const d=b.docs?.receipt;if(!d||d.undone)return 0;const value=d.value??docValue(b,'receipt');
 return Math.max(0,round2(value+againOf(d)-receivedFor(b,value,d.base,d.pays||upTo(b.pays,d),d.refunds||upTo(b.refunds,d))));};
// The page of one document. A draft (made:null) uses the company details of now.
// An invoice takes off what was already paid; a receipt lists every payment.
// How an invoice is paid: by its link, or from the card the customer keeps (自動の引き落とし; a failed charge goes back to the link).
const PAY_BY_LINK='お支払い：メールの「お支払いへ進む」から、決済会社の画面でお支払いください。',PAY_BY_CARD='お支払い：ご登録のカードから、自動で引き落とします。';
const RC_REST='お支払いの残り',payNotes=(pays,refunds,t)=>[...pays.map(p=>'お支払い：'+ymd(gotAt(p))+'　'+(p.moved&&!(t<p.moved)?payName(p):p.label)+payHow(p.how)+'　'+money(p.sum)),...refunds.map(r=>'ご返金：'+ymd(r.t)+'　'+r.label+'　−'+money(r.sum))];
function docData(b,k,value,o={}){
 const made=o.made===undefined?b.docs?.[k]:o.made,base=o.base||made?.base||null,all=o.pays||made?.pays||upTo(b.pays,made),back=o.refunds||made?.refunds||upTo(b.refunds,made);
 const since=list=>base?list.filter(x=>x.t>base.t):list,on=base?onAdded(b,value,base,all,back):null,again=base?.again||0,pays=again?all.filter(x=>x.t>base.t||(b.extra||[]).some(y=>y.paid&&y.at===x.extra)):on?on.pays.map(x=>({...x.p,sum:x.sum})):all,refunds=on?on.refunds.map(x=>({...x.r,sum:x.sum})):back;
 // An invoice and a receipt count what was paid and not given back (receivedOn, as 予約一覧's 残り).
 const paid=['invoice','receipt'].includes(k)?receivedFor(b,value,base,all,back):round2(pays.reduce((n,p)=>n+p.sum,0));
 const gone=b.status==='cancelled'&&k!=='quote';
 const now=gone?[]:discountLast([...(o.items||(k==='quote'?allItems(b):itemsOf(b))),...(k==='quote'?[]:extraLines(b))]),full=base?again&&value<0.005?[]:addedLines(base,now):now,list=full.filter(picked);
 const rows=gone?[[(b.fee?'キャンセル料':'ご予約のキャンセル')+'（'+(b.at?md(b.at)+'のご予約':'受付番号 '+b.no)+'）','1',money(value)]]:[...full.map(docRow),...(again?[['ご返金した分（'+base.no+'）','1',money(again),money(again),'']]:[])];
 // With a GST-free line, the paper's GST is that of its taxable lines (in the same share when its amount is another).
 const gst=base?money(gstStep(base.taxed,taxableSum(now))):list.some(gstFree)?money(gstIn(round2(value*taxableSum(list)/(itemsTotal(list)||1)))):undefined;
 // What was paid, or is still to be paid, stands after the subtotal and its GST (more).
 const more=[];if(k==='invoice'&&paid>0.004)more.push(['お支払い済み（'+[...new Set(pays.map(p=>p.moved?payName(p):p.label))].join('・')+'）','−'+money(paid)]);
 // A receipt for a part of the price says what is still to be paid, and receives only what was paid.
 const whole=round2(value+again),owed=k==='receipt'&&whole-paid>0.004?round2(whole-paid):0;
 if(owed)more.push([RC_REST+'（後ほどお支払いください）','−'+money(owed)]);
 const to=made?made.billTo:b.billTo;
 // An invoice says when it is due (Jobber's payment terms on the invoice): kept with it, or worked out for a draft.
 const terms=k==='invoice'?termsAt(b,made):null,due=k==='invoice'?made?.due??termsDue(made?.t||later(b),terms):null;
 return {issuer:made?.issuer,no:docNo(b,k,made),date:ymd(made?.t||later(b),made?.issuer?.timezone),booking:b.no,name:b.name,company:to?.company,abn:to?.abn,address:k==='quote'?b.address:addressOn(b,made),phone:b.phone,
  ...(gone&&b.fee&&!made?.undone&&(k==='invoice'||k==='receipt')?{intro:'ご予約のキャンセル料を、次のとおり'+(k==='invoice'?'ご請求申し上げます。':'領収いたしました。')}:{}),
  ...(k==='quote'?{say:o.say??(o.made===null?'':made?.say)??'',until:(d=>d?ymd(+new Date(d+'T12:00')):'')(o.until??made?.until)}:{}),
  rows,more,subtotal:money(whole),gst,total:money(k==='invoice'?Math.max(0,whole-paid):whole-owed),
  notes:[...(base?['元の書類：'+base.no]:[]),...(again&&gstIncluded(made?.issuer||companySnapshot())?['ご返金した分のGSTは、元の書類に入っています。']:[]),...(k==='receipt'?[...payNotes(pays,refunds,made?.t),...since(tipsOf(b)).filter(x=>x.online&&(!made?.t||x.t<=made.t)).map(x=>'チップ：'+ymd(x.t)+'　（'+x.how+'）　'+money(x.sum)+'（GSTの対象外）'),...(!made?.page&&b.status==='done'&&ownBack(b)>0.004?['多く受け取った '+money(ownBack(b))+' は、これからご返金します。']:[])]:k==='invoice'?[dueLine(due,terms,made?.issuer?.timezone),(o.auto??made?.auto)?PAY_BY_CARD:PAY_BY_LINK]:[])],
  sign:k==='quote'||gone?null:{name:o.sign??(b.absent?'立ち会いなし（お客様の確認なし）':b.signed),img:o.sign!==undefined?o.signImg||'':b.absent?'':b.signImg||''}};
}
const docPage=(b,k,value,o={})=>bookingDocument(k,docData(b,k,value,o));
// One line of the 明細 on a paper: 内容, 数量, 金額, 単価 and 説明 (bookingDocument).
const docRow=x=>isDiscount(x)?[x.name,'',money(lineSum(x)),'',x.desc||'']:[x.name+(gstFree(x)&&gstIncluded()?'（GSTなし）':'')+(x.opt?x.pick?'（オプション）':'（オプション・含まれていません）':''),String(x.qty),money(lineSum(x)),money(Number(x.unit)||0),x.desc||''];
// A month of a 定期 as lines. 後払い・一部入金: the visits on its bill, and what was paid before the bill (the 一部入金),
// which the bill takes off. 全額前払い: the month's dates the payment was for, each at its share.
function monthLines(b,k){
 const s=seriesOf(b),bill=s.bills[k],own='定期（'+monthName(k)+'分）',list=seriesBookings(b.series).filter(x=>x.docs?.month?.key===k);
 if(monthAhead(b)){const dates=datesIn(s,k).slice(-bill.count),per=round2(bill.sum/bill.count);
  // With a GST-free line each date shows the visit's own lines; the month's GST is that of their taxable part.
  const items=bill.items||planItems(s),split=items.some(gstFree)&&Math.abs(itemsTotal(items)-per)<0.005&&Math.abs(per*bill.count-bill.sum)<0.005;
  return {own,list,pays:[],dep:0,total:bill.sum,taxable:round2(bill.sum*planShareOf(s,bill.items)),lines:split?dates.flatMap(t=>items.map(x=>{const [name,...rest]=docRow(x);return [day(t)+'　'+name,...rest];})):dates.map((t,i)=>[day(t)+'　'+b.service,'1',money(i<dates.length-1?per:round2(bill.sum-per*(dates.length-1)))])};}
 // The sample starts in the middle of a 定期: a month's earlier visits that are not in it are shown at 1回の金額.
 const gone=datesIn(s,k).filter(t=>!list.some(x=>keyDay(plannedAt(x))===keyDay(t))).slice(0,Math.max(0,(bill?.count||0)-list.length));
 const m=s.bills[k]&&list[0]?.docs?.month,pays=upTo(list.flatMap(x=>(x.pays||[]).filter(p=>p.label!==own)),m),dep=round2(pays.reduce((n,p)=>n+p.sum,0)-list.reduce((n,x)=>n+(x.refunded||0),0));
 const total=round2(list.reduce((n,x)=>n+onBill(x).sum,0)+gone.length*planPrice(s));
 const lines=[...gone.map(t=>[t,day(t)+'　'+b.service,'1',money(planPrice(s))]),...list.flatMap(x=>onBill(x).items.map((l,i)=>[+new Date(x.at)+i,day(x.at)+'　'+l.name+(gstFree(l)&&gstIncluded()?'（GSTなし）':'')+'（'+x.no+'）',isDiscount(l)?'':String(l.qty),money(lineSum(l)),isDiscount(l)?'':money(Number(l.unit)||0)]))].sort((x,y)=>x[0]-y[0]).map(x=>x.slice(1));
 // Its GST is that of the taxable lines only (a visit's GST-free lines, Jobber's Exempt from tax); a date not in the sample is
 // counted as the plan's lines (planItems), as the month paid ahead, whose lines are the plan's dates.
 const taxable=round2(list.reduce((n,x)=>n+onBill(x).taxed,0)+gone.length*planPrice(s)*planShareOf(s));
 return {own,list,gone,pays,dep,total,taxable,lines};
}
// The month's paper for 集計レポート and the CSV for Xero: its number and its lines as it was sent ({name, qty, unit, share: the
// taxable part}), the visits not made yet with them. 全額前払い has only a receipt.
function monthOut(b,k){
 const s=seriesOf(b),bill=s?.bills[k];if(!bill)return {};
 if(before()&&!deposit()){const dates=datesIn(s,k).slice(-bill.count),per=round2(bill.sum/bill.count),share=planShareOf(s,bill.items);
  return {paper:docNo(b,'monthrc@'+k),out:dates.map((t,i)=>({name:b.service+'（'+day(t)+'）',qty:1,unit:i<dates.length-1?per:round2(bill.sum-per*(dates.length-1)),share}))};}
 const {list,gone}=monthLines(b,k);
 return {paper:docNo(b,'month@'+k),out:[...gone.map(t=>[t,{name:b.service+'（'+day(t)+'）',qty:1,unit:planPrice(s),share:planShareOf(s)}]),...list.map(x=>{const v=onBill(x);return [+new Date(x.at),{name:x.service+'（'+day(+new Date(x.at))+'）',qty:1,unit:v.sum,share:v.sum>0.004?v.taxed/v.sum:1}];})].sort((x,y)=>x[0]-y[0]).map(x=>x[1])};
}
// One invoice, or one receipt, for a month of a 定期. The receipt is made when the month is paid (Jobber: a receipt after each
// payment, an automatic one too) and lists every payment, as the receipt of one visit does.
// Its refunds are those of the month's visits (a visit given back from its own 返金) and of the 定期 (行わない予約の分).
// What was still to be paid when the month's receipt was made.
const monthOwed=bill=>bill.pays?Math.max(0,round2(bill.sum-upTo(bill.pays,bill.rc).reduce((n,p)=>n+p.sum,0))):0;
function monthData(b,kind='invoice',k=monthKeyOf(b)){
 const bill=seriesOf(b).bills[k],{own,list,pays,dep,total,taxable,lines}=monthLines(b,k);
 const head={booking:'明細のとおり',name:b.name,address:addressOn(b,kind==='receipt'?bill.rc:b.docs.month),phone:b.phone,subtotal:money(total),...(total>0.004&&taxable<total-0.004?{gst:money(gstIn(taxable))}:{})};
 // A receipt for a part of the month says what is still to be paid, as one booking's does (docData).
 const owed=kind==='receipt'?monthOwed(bill):0;
 if(kind==='receipt')return {...head,issuer:bill.rc?.issuer,no:docNo(b,'monthrc@'+k),date:ymd(bill.rc?.t??bill.paid??later(b),bill.rc?.issuer?.timezone),rows:lines,more:owed>0.004?[[RC_REST+'（後ほどお支払いください）','−'+money(owed)]]:[],total:money(round2(total-owed)),
  notes:[...oncePaid(pays).map(p=>'お支払い：'+ymd(gotAt(p))+'　'+p.label+'・'+p.how+'　'+money(p.sum)),...upTo(billPays(bill),bill.rc??{t:bill.paid}).map(p=>'お支払い：'+ymd(gotAt(p))+'　'+own+'（'+p.how+'）　'+money(p.sum)),
   ...upTo([...seriesBookings(b.series).filter(x=>monthKeyOf(x)===k).flatMap(x=>x.refunds||[]),...(bill.refunds||[])],bill.rc??{t:bill.paid}).map(r=>'ご返金：'+ymd(r.t)+'　'+(r.label?r.label+'　':'')+'−'+money(r.sum))]};
 const m=b.docs.month,more=dep>0.004?[[pays.every(p=>p.label==='一部入金')?'お支払い済み（一部入金）':'お支払い済み','−'+money(dep)]]:[];
 return {...head,issuer:m.issuer,no:docNo(b,'month'),date:ymd(m.t,m.issuer?.timezone),rows:lines,more,total:money(round2(total-dep)),
  notes:['作業が完了し、まだご請求していない分を、まとめてご請求します。',dueLine(bill.due??monthDue(b,k,bill.t),bill.terms??invoiceRule().terms,m.issuer?.timezone),bill.how==='自動の引き落とし'?PAY_BY_CARD:PAY_BY_LINK]};
}
// A paper once made is a copy of that moment (仕様書 予約一覧.md「書類」): what it shows (lines, amounts, the customer, the company
// billed, GST and the issuer) and its total are kept with it when it is made, and it always opens from that copy. A paper made
// again (直す, a receipt after another payment) is a new copy; the one before keeps its own. Papers are copied when the bookings
// are next kept, which is at the end of the step that made them (and before any step, for the papers the samples start with).
const PAPERS=['quote','invoice','receipt','month'];
function freeze(b){
 for(const k of PAPERS){const d=b.docs?.[k];if(!d||d.page)continue;
  // The customer's billing and the due date as they were when the paper was made (顧客名簿 › 請求 changes the next ones only).
  if(k!=='quote'&&d.bill===undefined)d.bill=billOn(b,d);if(k==='invoice'&&d.due==null){d.due=invDue(b);d.terms??=termsAt(b,d);}
  if(k==='month'){const key=d.key||monthKeyOf(b);d.page=monthData(b,'invoice',key);d.value=seriesOf(b)?.bills[key]?.sum??null;}
  else{d.value=docValue(b,k);d.page=docData(b,k,d.value,{made:d});}}
 for(const a of b.adjusts||[])if(!a.page){if(a.bill===undefined)a.bill=billOn(b,a);a.page=adjustData(b,a);}
 const s=seriesOf(b);if(s)for(const [k,x] of Object.entries(s.bills||{}))if(x.rc&&!x.rc.page){if(x.rc.bill===undefined)x.rc.bill=billOn(b,x.rc);x.rc.page=monthData(b,'receipt',k);x.rc.value=round2(monthLines(b,k).total-monthOwed(x));}
}
const freezeAll=()=>{for(const b of BOOKINGS)freeze(b);};
function openDoc(b,k){
 freeze(b);const [kind,key]=docKey(b,k);
 if(kind==='report')return openReport(b);
 if(kind==='payrc'){const p=payRcOf(b,key);if(p)docLightbox(bookingDocument('payrc',p.rc.page),fileName(b,k),{print:true,tip:PAYRC_TIP});return;}
 if(kind==='adjust'){const a=adjustOf(b,key);docLightbox(bookingDocument('adjust',a.page),fileName(b,k),{print:true,tip:(a.kind==='undo'?'キャンセル料をなしに変更した分の調整書（Adjustment note）です。\n元の書類（'+a.ref.no+'）の金額を、なしにした分だけ減らします。\nお支払いいただいたお金は、この予約の代金に充てました。':'返金した分の調整書（Adjustment note）です。\n元の書類（'+a.ref.no+'）の金額を、返金した分だけ減らします。')+'\n\n発行者は、この書類を作った時の会社情報です。'});return;}
 if(kind==='month'||kind==='monthrc'){const kept=kind==='month'?b.docs?.month?.key===key&&b.docs.month.page:seriesOf(b)?.bills[key]?.rc?.page;
  docLightbox(bookingDocument(kind==='month'?'invoice':'receipt',kept||monthData(b,kind==='month'?'invoice':'receipt',key)),fileName(b,k),{print:true,tip:(kind==='month'?'1か月分の請求書です。\n請求日までに作業が終わった予約を、1枚にまとめています。':'1か月分の領収書です。\nその月のお支払いを、1枚にまとめています。')+'\n\n発行者は、この書類を作った時の会社情報です。\n後で会社情報を変えても、この書類は変わりません。'});return;}
 const kept=b.docs?.[kind]?.page;docLightbox(kept?bookingDocument(kind,kept):docPage(b,k,docValue(b,k)),fileName(b,k),{print:true,tip:'発行者は、この書類を作った時の会社情報です。\n後で会社情報を変えても、この書類は変わりません。\n\n本番では、この形のPDFがメールに付きます。'});
}
// The amount a paper is for: the quote's, the confirmed amount, or a cancelled booking's fee.
const docValue=(b,k)=>k==='quote'?b.quote:k.startsWith('adjust@')?adjustOf(b,k.split('@')[1]).sum:round2(charge(b)-(b.docs?.[k]?.base?.sum||0));
// ---- after a refund: an adjustment note (GST) or the receipt made again ----
// GST Act s.29-75(2): after a tax invoice, a business registered for GST gives an adjustment note within 28 days of knowing
// of the decrease, asked for or not (a decrease of GST over $75 cannot be claimed without one). The GST Regulations 2019
// (F2022L01272) list what it shows, with the buyer's name or ABN when the tax invoice was $1,000 or more: ours always names
// the buyer, and the company and ABN billed on the paper it reduces. We make one with every refund after a tax invoice or a
// receipt. A business not registered sends the receipt made again, with the refund on it. Before any paper (a difference
// given back at 作業を完了), nothing more is sent.
const adjustOf=(b,n)=>(b.adjusts||[]).find(a=>String(a.n)===String(n));
// The number of the adjustment note made with a refund ('AN-0000001020-1'), or '' when none was made. The refund keeps
// which note it made, so two refunds of the same amount never share one; a month's refund also keeps the booking it is on.
// The paper is kept as made: an adjustment note by its place ('adjust@1', whose number never changes), a receipt made again by
// its number ('receipt@RC-0000001021-2'), as a receipt made after it takes the next number (-3).
export const adjustNo=(b,r)=>!r?.paper?'':r.paper.startsWith('receipt@')?r.paper.slice(8):docNo(r.on&&BOOKINGS.find(x=>x.no===r.on)||b,r.paper);
const paperRef=(b,k)=>k==='receipt'||k.startsWith('monthrc@')?'receipt@'+docNo(b,k):k;
// The GST of a note, kept with it: the paper's GST before it less what is left after it (gstStep), with the notes made on the
// same paper before it, so a paper given back in parts comes to its own GST. taxed: the part of the note that has GST.
const noteTaxed=(b,a)=>a.taxed??a.sum*(a.kind==='undo'?1:gstShare(b));
function noteGst(b,ref,made,sum,kind=''){
 const key=ref==='month'?monthKeyOf(b):ref.startsWith('monthrc@')?ref.slice(8):null,m=key?monthLines(b,key):null,no=docNo(b,ref,made);
 // A paper for what was added, or one kept under it: its own part of the price, counted after the papers before it (was).
 const own=m||kind==='undo'?null:made.end?.how==='kept'?{taxed:made.taxed,sum:made.value,was:made.base?.taxed||0}:made.base?{taxed:charge(b)*gstShare(b)-made.base.taxed,sum:charge(b)-made.base.sum,was:made.base.taxed}:null;
 const whole=m?m.taxable:own?own.taxed:kind==='undo'?b.fee||0:charge(b)*gstShare(b),share=m&&monthAhead(b)?m.taxable/(m.total||1):kind==='undo'?1:own?(own.sum>0.004?own.taxed/own.sum:1):gstShare(b),was=own?.was||0;
 const before=(b.series?seriesBookings(b.series):[b]).flatMap(y=>(y.adjusts||[]).filter(a=>a.ref?.no===no).map(a=>noteTaxed(y,a))).reduce((n,v)=>n+v,0);
 const taxed=sum*share,left=Math.max(0,whole-before);return {taxed,gst:gstStep(was+Math.max(0,left-taxed),was+left)};
}
export const adjustGst=(b,a)=>({taxed:noteTaxed(b,a),gst:a.gst??gstIn(noteTaxed(b,a))});
function adjustData(b,a){
 const to=a.billTo!==undefined?a.billTo:b.billTo;
 return {issuer:a.issuer,no:docNo(b,'adjust@'+a.n),date:ymd(a.t,a.issuer?.timezone),booking:b.no,name:b.name,company:to?.company,abn:to?.abn,address:addressOn(b,a),phone:b.phone,
  rows:[[a.ref.no+(a.kind==='undo'?' のキャンセル料をなしに変更':' の返金'),'','−'+money(a.sum)]],total:money(a.sum),gst:money(adjustGst(b,a).gst),notes:['元の書類：'+a.ref.no+'（発行日 '+a.ref.date+'）','理由：'+a.why,...(a.kind==='undo'&&a.moved!=null?[feeUndoLine(a.sum,a.moved)]:[])],
  // A fee taken back reduces what was asked, which may have been paid only in part.
  ...(a.kind==='undo'?{intro:'キャンセル料はいただかないことになりましたので、次のとおり金額をお引きします。'}:{})};
}
// The paper a refund reduces: this booking's receipt or invoice, or the month's receipt or invoice it was paid with (1か月ごと).
function paperOf(b){
 const k=b.docs?.receipt&&!b.docs.receipt.undone?'receipt':b.docs?.invoice&&!b.docs.invoice.undone?'invoice':null;if(k)return {k,made:b.docs[k]};
 return monthPaper(b);
}
function monthPaper(b){
 const m=b.docs?.month,key=monthKeyOf(b),rc=key&&seriesOf(b)?.bills[key]?.rc;
 return rc?{k:'monthrc@'+key,made:rc}:m?{k:'month',made:m}:null;
}
// An adjustment note when the paper it reduces was a tax invoice (its issuer was registered for GST then). What is made for a
// refund (the note, or the receipt made again) carries that paper's issuer as copied then, so it says the same of GST.
// What is made for a refund: an adjustment note when the paper it lowers was a tax invoice (its issuer was registered for GST
// then; the note carries that issuer as copied then), else that paper made again with the refund on it: the booking's receipt,
// or the month's receipt (定期・1か月ごと), the one before kept. x: the paper and the sum it is lowered by (refundOn).
const noteFor=(b,{k:ref,made,sum},why,t)=>({...issue(t),issuer:made.issuer||companySnapshot(),n:(b.adjusts||[]).length+1,sum,...noteGst(b,ref,made,sum),why,ref:{no:docNo(b,ref,made),date:ymd(made.t,made.issuer?.timezone)},billTo:made.billTo??b.billTo??null});
function refundPaper(b,x,why,t){
 freeze(b);const {k:ref,made,sum}=x,issuer=made.issuer||companySnapshot();
 if(gstIncluded(issuer)){const a=noteFor(b,x,why,t);b.adjusts=[...(b.adjusts||[]),a];return 'adjust@'+a.n;}
 if(ref.startsWith('monthrc@'))return remakeMonthRc(b,ref.slice(8),why,t);
 if(made.end?.how==='kept')return remakeKept(b,made,why,t);
 if(b.docs.receipt)keepPrev(b,'receipt','replaced',why,t);
 const n=nextRev(b,'receipt');b.docs={...b.docs,receipt:{...issue(t),issuer,billTo:b.billTo||null,...revPart(n),...(made.base?{base:made.base}:{})}};return 'receipt';
}
// The receipt of a paper kept under a newer one, made again with the money that is on it now (a refund of it, or its payment taken
// again); its lines stay as they were, and the one before stays listed. p: the paper kept (its invoice, when it had one).
function remakeKept(b,p,why,t){
 const same=x=>x.end?.how==='kept'&&(x.base?.t??null)===(p.base?.t??null),old=b.prev.find(x=>x.k==='receipt'&&same(x)),s=papersOf(b).find(s=>s.kept&&same(s.made));if(!old||!s)return '';
 const n=pickRev(revsOf(b)),made={...issue(t),issuer:old.issuer||companySnapshot(),billTo:old.billTo??null,bill:old.bill,rev:n,...(old.base?{base:old.base}:{})},owed=Math.max(0,s.rest),no=docNo(b,'receipt',made);
 const page={...old.page,no,date:ymd(t,made.issuer?.timezone),rows:old.page.rows.filter(x=>!x[0].startsWith(RC_REST)),more:owed>0.004?[[RC_REST+'（後ほどお支払いください）','−'+money(owed)]]:[],total:money(round2(old.value-owed)),
  notes:[...old.page.notes.filter(x=>!/^(お支払い|ご返金)：/.test(x)),...payNotes(s.pays.map(x=>({...x.p,sum:x.sum})),s.refunds.map(x=>({...x.r,sum:x.sum})))]};
 const {main,taxed,items,...was}=old;b.prev=[...b.prev.map(x=>x===old?{...was,end:{t,how:'replaced',why}}:x),{k:'receipt',...made,value:old.value,page,pays:s.pays.map(x=>({...x.p,sum:x.sum})),refunds:s.refunds.map(x=>({...x.r,sum:x.sum})),taxed,items,main,sentAt:null,end:{t,how:'kept',why:''}}];
 return 'receipt@'+no;
}
// A refund of the 一部入金 while its month's bill waits to be paid: the bill asks for that much more (Jobber: a deposit given back
// opens the invoice's balance again). The bill is made again under the next number, the one sent stays as 前の版, and it goes to
// the customer when the vendor sends it again (Jobber: an invoice changed after it was sent is sent again by hand).
function reopenMonth(b,v,t){
 const k=b.docs?.month?.key,s=seriesOf(b),x=k&&s?.bills[k];if(!x||!monthAfter(b)||x.paid||x.bad)return;
 for(const y of seriesBookings(s.id))freeze(y);
 x.sum=round2(x.sum+v);const rev=nextMonthRev(b,k,'month');
 for(const y of seriesBookings(s.id).filter(y=>y.docs?.month?.key===k)){const m=docMail(y,'month'),{page,value,...old}=y.docs.month;
  y.prev=[...(y.prev||[]),{k:'month@'+k,...y.docs.month,sentAt:m?sentAt(m):null,end:{t,how:'replaced',why:'一部入金を返金し、作り直しました'}}];y.docs={...y.docs,month:{...old,t,rev}};}
 note(b,monthName(k)+'分の請求書を、返金した '+money(v)+' を足して作り直しました（'+money(billRest(x))+'）','','take');
}
// Each booking has its own clock (later): a month's receipt made again is dated no earlier than the refunds of the month so far, so all of them are on it.
const monthRcAt=(id,k,t)=>Math.max(t,...[...seriesBookings(id).filter(x=>monthKeyOf(x)===k).flatMap(x=>x.refunds||[]),...(SERIES[id].bills[k].refunds||[])].map(r=>r.t));
// The month's receipt made again with a refund on it (a business not registered for GST); the one before stays on the month.
function remakeMonthRc(b,k,why,t){
 const x=seriesOf(b).bills[k],rc=x.rc,was=x.rcPrev||[],m=docMail(b,'monthrc');
 const n=nextMonthRev(b,k,'monthrc');x.rcPrev=[...was,{...rc,end:{t,how:'replaced',why},sentAt:m?sentAt(m):null}];x.rc={...issue(monthRcAt(b.series,k,t),k),issuer:rc.issuer||companySnapshot(),rev:n};return 'monthrc@'+k;
}
// 予約を再開 after a fee was paid: the fee's paper is taken down to nothing, as a refund would. Registered for GST (its
// copy says so): an adjustment note (取りやめ). Not registered: the receipt made again with the fee taken off, the one
// before kept. The paper taken down no longer counts as this booking's paper for a refund later.
const FEE_UNDO='予約を再開したため（キャンセル料なしに変更）';
// moved: the money paid on the fee that goes to the booking (a part when only part of the fee was paid).
const feeUndoLine=(fee,moved)=>'キャンセル料 '+money(fee)+' はいただかず、お支払いいただいた '+money(moved)+' をご予約の代金に充てました。';
function undoFeePaper(b,t,moved){
 freeze(b);const x=paperOf(b);if(!x)return '';const {k:ref,made}=x,issuer=made.issuer||companySnapshot(),no=docNo(b,ref,made);
 const stand=round2(b.fee-(b.adjusts||[]).filter(a=>a.ref?.no===no).reduce((n,a)=>n+a.sum,0));
 // Registered: the paper stands, reduced by the note (取りやめ). Not registered: it is replaced by the one made again.
 if(gstIncluded(issuer)){made.undone=t;const n=(b.adjusts||[]).length+1;b.adjusts=[...(b.adjusts||[]),{...issue(t),issuer,n,sum:stand,...noteGst(b,ref,made,stand,'undo'),moved,why:FEE_UNDO,kind:'undo',ref:{no,date:ymd(made.t,made.issuer?.timezone)},billTo:made.billTo??b.billTo??null}];return 'adjust@'+n;}
 if(b.docs.receipt)keepPrev(b,'receipt','replaced',FEE_UNDO,t);
 // A fee kept from the money received keeps the payment its receipt was for (the money held, not every payment).
 const n=nextRev(b,'receipt'),d={...issue(t),issuer,billTo:made.billTo??b.billTo??null,...(made.pays?{pays:made.pays,refunds:[]}:{}),...revPart(n),undone:t};
 b.docs={...b.docs,receipt:d};const page=docData(b,'receipt',b.fee,{made:d});
 // A receipt proves the money received, so it receives the money held for the fee (received and not given back, up to the
 // fee: what goes to the booking). The fee taken off leaves nothing to pay (小計). A refund before the cancel is not this paper's.
 Object.assign(d,{value:moved,page:{...page,rows:[...page.rows.filter(r=>r[1]),['キャンセル料なしに変更（予約を再開したため）','','−'+money(stand)]],subtotal:money(round2(b.fee-stand)),total:money(moved),
  more:[['ご予約の代金に充てた金額',money(moved)]],notes:[...page.notes,feeUndoLine(stand,moved)]}});
 return 'receipt';
}
const docButton=(b,k)=>button([docArt(20),' '+DOC_NAMES[k]],()=>openDoc(b,k),{class:'rough-bk-pdf'});
// The mail as the customer gets it, with its attachments listed under the subject.
// A mail sent keeps the names of the papers it carried (names): a paper made again later (請求書を直す) has a new number, and
// the old mail still opens the old paper.
// addr: where it went (a mail sent); left out, a mail still to go shows the customer's mail for papers when it carries papers.
function mailWith(b,type,files,base=baseOf(b),vals=values(b),clickable=true,html='',names=null,addr){
 const kept=html?Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild:null,sheet=kept||mailExample(type,vals,base,!!files?.includes('quote'));
 const to=addr??(BILL_MAILS.includes(type)?billNow(b).mail:'');
 if(to)sheet.querySelector('.rough-mail-head')?.append(el('div',{class:'rough-mail-billto'},'宛先：'+to+'（請求書を送るメール）'));
 const name=(k,i)=>names?.[i]??fileName(b,k),openIt=(k,i)=>{const p=prevPapers(b).find(p=>fileName(b,p.k,p)===name(k,i));if(p)openPrev(b,p);else openDoc(b,k);};
 if(files?.length)sheet.querySelector('.rough-mail-head')?.append(el('div',{class:'rough-mail-attach'},icon('paperclip'),'添付：',
  files.map((k,i)=>clickable?button(name(k,i),()=>openIt(k,i),{class:'rough-link-button'}):el('span',{text:name(k,i)}))));
 return sheet;
}
// Optional: the vendor looks at the photos and videos, changes the amount if the work needs it,
// and attaches a quote to the mail sent when the date is chosen.
// The small A4 beside a form: a press opens it in the PDF viewer. It is the last look before the mail goes out.
// A form beside the document it makes. In the quote dialog (is-wide), on a screen tall enough the page grows
// (whole page still in view) and the dialog widens with it, toward 6 parts document to 4 parts form.
const DOCSPLIT_WIDTH='max(840px, calc(var(--docsplit-doc) * 5 / 3 + 80px))';
function zoomable(slot,file){
 const open=()=>{const page=slot.querySelector('.rough-doc-fit')?.firstElementChild;if(page)docLightbox(page,file());};
 Object.assign(slot,{tabIndex:0,onclick:open,onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}}});
 slot.classList.add('rough-doc-zoom');slot.setAttribute('role','button');slot.setAttribute('aria-label','書類を大きく見る');
 return slot;
}
// The PDF viewer, laid out as Gmail and Google Drive open an attached PDF: the page alone on a dark screen,
// the file name, zoom and print at the top. A press beside the page closes it.
const VIEWER_ICONS={close:'<path d="M6 6l12 12M18 6L6 18"/>',print:'<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'};
const viewerIcon=k=>{const s=el('span',{class:'rough-viewer-icon','aria-hidden':'true'});s.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+VIEWER_ICONS[k]+'</svg>';return s;};
const ZOOMS=[.5,.75,1,1.25,1.5,2];
// The PDF viewer (Gmail・Googleドライブ's): page is an A4 page (bookingDocument), file its file name. Also for 顧客名簿's 取引明細書.
// type: the file's kind, for a photo (経費's receipts).
export function docLightbox(page,file,{print=false,tip='',type='PDF'}={}){
 const copy=page.cloneNode(true);copy.style.zoom='';
 const stage=el('div',{class:'rough-viewer-stage'},el('div',{class:'rough-viewer-sheet'},copy)),pct=el('span',{class:'rough-viewer-pct'});
 const tool=(k,label,fn)=>button(viewerIcon(k),fn,{class:'rough-viewer-tool','aria-label':label,title:label});
 // The whole page always fits the height: the controls sit in the top bar, so nothing takes room below.
 let fit=1,scale=0,moved=false;
 const fitButton=tool('fit','ページ全体を表示',()=>{scale=fit;moved=true;apply();});
 const apply=()=>{copy.style.zoom=String(scale);pct.textContent=Math.round(scale*100)+'%';fitButton.disabled=Math.abs(scale-fit)<.001;stage.dataset.zoomed=scale>fit+.001?'1':'';};
 const step=up=>{const next=up?ZOOMS.find(z=>z>scale+.001):[...ZOOMS].reverse().find(z=>z<scale-.001);if(next){scale=next;moved=true;apply();}};
 const measure=()=>{copy.style.zoom='1';fit=Math.min((stage.clientWidth-32)/copy.offsetWidth,(stage.clientHeight-32)/copy.offsetHeight,1);if(!moved)scale=fit;apply();};
 const node=el('dialog',{class:'rough-viewer','aria-label':file});
 node.append(el('div',{class:'rough-viewer-bar'},
   el('span',{class:'rough-viewer-left'},tool('close','閉じる',()=>node.close()),el('span',{class:'rough-viewer-type',text:type}),el('span',{class:'rough-viewer-name',text:file})),
   el('span',{class:'rough-viewer-zoom'},el('span',{class:'rough-viewer-pages',text:'1 / 1'}),el('span',{class:'rough-viewer-sep'}),tool('minus','縮小',()=>step(false)),pct,tool('plus','拡大',()=>step(true)),el('span',{class:'rough-viewer-sep'}),fitButton),
   el('span',{class:'rough-viewer-right'},tip?infoTip(tip,'この書類の説明'):null,print?button([viewerIcon('print'),'印刷・PDFで保存'],()=>printDocument(copy),{class:'rough-viewer-tool rough-viewer-wide'}):null)),
  stage);
 // Zoom at a point, keeping that point under the pointer: a click on the page (the magnifier),
 // a pinch on a trackpad (ctrl + wheel). A drag on an enlarged page moves it.
 const zoomAt=(next,x,y)=>{const r=copy.getBoundingClientRect(),fx=(x-r.left)/r.width,fy=(y-r.top)/r.height;
  scale=Math.min(3,Math.max(.25,next));moved=true;apply();
  const n=copy.getBoundingClientRect(),st=stage.getBoundingClientRect();
  stage.scrollLeft+=n.left+fx*n.width-x;stage.scrollTop+=n.top+fy*n.height-y;};
 const big=()=>scale>fit+.001;
 let press=null;
 copy.addEventListener('pointerdown',e=>{if(e.button)return;press={x:e.clientX,y:e.clientY,l:stage.scrollLeft,t:stage.scrollTop,drag:false};copy.setPointerCapture(e.pointerId);});
 copy.addEventListener('pointermove',e=>{if(!press)return;const dx=e.clientX-press.x,dy=e.clientY-press.y;if(!press.drag&&Math.hypot(dx,dy)>4&&big()){press.drag=true;stage.dataset.dragging='1';}
  if(press.drag){stage.scrollLeft=press.l-dx;stage.scrollTop=press.t-dy;}});
 copy.addEventListener('pointerup',e=>{const p=press;press=null;stage.dataset.dragging='';if(!p||p.drag)return;
  if(big()){scale=fit;apply();}else zoomAt(Math.min(2,Math.max(1.5,fit*2)),e.clientX,e.clientY);});
 copy.addEventListener('pointercancel',()=>{press=null;stage.dataset.dragging='';});
 stage.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();zoomAt(scale*Math.exp(-e.deltaY*.01),e.clientX,e.clientY);},{passive:false});
 stage.addEventListener('click',e=>{if(e.target===stage)node.close();});
 node.addEventListener('keydown',e=>{if(e.key==='+'||e.key===';'||e.key==='=')step(true);else if(e.key==='-')step(false);else if(e.key==='0'){scale=fit;moved=true;apply();}});
 const watch=new ResizeObserver(measure);
 node.addEventListener('close',()=>{watch.disconnect();node.remove();},{once:true});
 document.body.append(node);node.showModal();watch.observe(stage);
}
// The 明細 as the vendor changes it (Jobber's line items: a name picked from Products & Services or written freely, a
// description, the quantity, the unit price and the unit cost; the line's total is quantity × unit price). It is used where
// the amount was changed before: the quote, 作業を完了 and 請求書を直す. The lines of added dates are shown, not changed here.
// A name picked from the 料金表 (設定 › サービスと料金) brings its booking-form price.
let editorNo=0;
function itemsEditor(b,start,{extras=[],onChange=()=>{},optional=false}={}){
 const prices=servicePrices().filter(s=>s.active&&s.price!=null),listId='rough-li-svc-'+(++editorNo);
 const rows=[],body=el('div',{class:'rough-li-body'}),total=el('strong',{class:'rough-li-total'}),gstNote=el('span',{class:'rough-li-gstsum',hidden:!gstIncluded()});
 const num=(v,attrs)=>{const x=el('input',{type:'number',...attrs});x.value=v==null||v===''?'':Number.isInteger(Number(v))?String(v):Number(v).toFixed(2);return x;};
 const read=r=>({name:r.name.value.trim(),desc:r.desc.value.trim(),qty:Number(r.qty.value),unit:round2(Number(r.unit.value)),cost:r.cost.value===''?0:round2(Number(r.cost.value)),...(r.svc?{svc:true}:{}),...(r.free?.checked?{gst:false}:{}),...(r.opt?.checked?{opt:true,pick:!!r.pick.checked}:{})});
 // 値引き: $ or %, on the subtotal of the lines (the added dates' too), as Jobber's Add a Discount.
 const d0=start.find(isDiscount)?.discount;
 const discKind=sw(el('select',{'aria-label':'値引きの単位'},[['$','$'],['%','%']].map(([v,t])=>el('option',{value:v},t))));discKind.value=d0?.kind||'$';
 const discValue=num(d0?.v??'',{min:'0',step:'0.01','aria-label':'値引き','placeholder':'0'}),discSum=el('span',{class:'rough-li-sum'}),discErr=el('p',{class:'rough-field-error rough-li-err',role:'alert',hidden:true});
 const subtotal=()=>itemsTotal([...rows.map(read).filter(picked),...extras]);
 const discLine=()=>{const v=Number(discValue.value),base=subtotal();if(discValue.value===''||!(v>0))return null;const d={kind:discKind.value,v:round2(v)};
  const off=d.kind==='%'?round2(base*Math.min(100,d.v)/100):Math.min(round2(d.v),base);return {name:discountName(d),desc:'',qty:1,unit:-off,cost:0,discount:d};};
 const listNow=()=>{const x=discLine();return [...rows.map(read),...(x?[x]:[])];};
 const changed=(quiet=false)=>{for(const r of rows){r.sum.textContent=money(lineSum(read(r)));r.del.hidden=rows.length<2;}const x=discLine();discSum.textContent=x?money(lineSum(x)):'—';const all=[...listNow(),...extras].filter(picked);total.textContent=money(itemsTotal(all));gstNote.textContent='うちGST '+money(gstIn(taxableSum(all)));if(!quiet)onChange();};
 for(const x of [discKind,discValue])x.addEventListener(x===discKind?'change':'input',()=>{discErr.hidden=true;discValue.classList.remove('is-invalid');changed();});
 function add(x,focus=false){
  const name=el('input',{type:'text',list:listId,maxlength:'80','aria-label':'品目',placeholder:'料金表から選ぶか、書く'});name.value=x.name||'';
  const r={svc:!!x.svc,name,desc:el('input',{type:'text',maxlength:'200','aria-label':'説明',placeholder:'説明（任意）'}),
   qty:num(x.qty??1,{min:'0.01',step:'any','aria-label':'数量'}),unit:num(x.unit,{min:'0',step:'0.01','aria-label':'単価'}),cost:num(x.cost||'',{min:'0',step:'0.01','aria-label':'原価','placeholder':'0.00'}),
   sum:el('span',{class:'rough-li-sum'}),err:el('p',{class:'rough-field-error rough-li-err',role:'alert',hidden:true})};
  r.desc.value=x.desc||'';
  r.del=button(icon('trash'),()=>{rows.splice(rows.indexOf(r),1);r.node.remove();changed();(rows[0]?.name)?.focus();},{class:'rough-icon-button rough-icon-delete','aria-label':'この行を消す',title:'行を消す'});
  // Picking a 料金表 service brings its price (Jobber: a product or service brings its unit price and cost).
  name.addEventListener('input',()=>{const p=prices.find(s=>s.name===name.value.trim());r.svc=!!p;if(p&&p.name!==r.picked){r.unit.value=String(p.price);r.picked=p.name;}});
  // GSTなし (Jobber: Exempt from tax): only for a business that charges GST.
  if(gstIncluded()){r.free=el('input',{type:'checkbox','aria-label':'この行はGSTなし'});r.free.checked=gstFree(x);r.free.addEventListener('change',()=>changed());}
  // オプション (the quote only): the customer chooses it; 最初から選ぶ sends it chosen.
  let opts=null;
  if(optional){r.opt=el('input',{type:'checkbox','aria-label':'この行はオプション'});r.pick=el('input',{type:'checkbox','aria-label':'選んだ状態で送る'});r.opt.checked=!!x.opt;r.pick.checked=!x.opt||!!x.pick;
   const pickBox=el('label',{class:'rough-li-gst',hidden:!x.opt},r.pick,el('span',{text:'選んだ状態で送る'}));
   r.opt.addEventListener('change',()=>{pickBox.hidden=!r.opt.checked;changed();});r.pick.addEventListener('change',()=>changed());
   opts=el('div',{class:'rough-li-opt'},el('label',{class:'rough-li-gst'},r.opt,el('span',{text:'オプション'})),pickBox);}
  r.node=el('div',{class:'rough-li-row'},name,r.qty,r.unit,r.sum,r.del,r.desc,el('span',{class:'rough-li-costname',text:'原価'}),r.cost,r.free?el('label',{class:'rough-li-gst'},r.free,el('span',{text:'GSTなし'})):null,opts,r.err);
  for(const k of ['name','desc','qty','unit','cost'])r[k].addEventListener('input',()=>{r.err.hidden=true;r[k].classList.remove('is-invalid');changed();});
  rows.push(r);body.append(r.node);if(focus)name.focus();
 }
 start.filter(x=>!isDiscount(x)).forEach(x=>add(x));
 const fixed=extras.map(x=>el('div',{class:'rough-li-row is-fixed'},el('span',{class:'rough-li-name',text:x.name}),el('span',{class:'rough-li-num',text:String(x.qty)}),el('span',{class:'rough-li-num',text:money(x.unit)}),el('span',{class:'rough-li-sum',text:money(lineSum(x))}),el('span'),
  el('span',{class:'rough-li-note',text:'追加の日時の料金（直す時は「追加の日時」から）'})));
 const node=el('div',{class:'rough-li'},el('datalist',{id:listId},prices.map(s=>el('option',{value:s.name}))),
  el('div',{class:'rough-li-head'},['品目','数量','単価','合計',''].map(t=>el('span',{text:t}))),body,...fixed,
  el('div',{class:'rough-li-row rough-li-disc'},el('span',{class:'rough-li-name',text:'値引き'}),discKind,discValue,discSum,el('span'),discErr),
  el('div',{class:'rough-li-foot'},button([icon('plus'),' 行'],()=>{add({qty:1,unit:''},true);changed();},{class:'rough-li-add'}),el('span',{class:'rough-li-totalname',text:'合計'+inGst('（GST込み）')}),total,gstNote));
 changed(true);
 return {node,list:listNow,
  // The first line with a mistake gets its message and the cursor; null when every line can be kept.
  check(){let first=null;
   for(const r of rows){const x=read(r),bad=!x.name?[r.name,'品目を入れてください。']:!(x.qty>0)?[r.qty,'数量は0より大きい数にしてください。']:r.unit.value===''||!(x.unit>=0)?[r.unit,'単価を入れてください。']:!(x.cost>=0)?[r.cost,'原価は0以上にしてください。']:null;
    r.err.hidden=!bad;r.err.textContent=bad?bad[1]:'';for(const k of ['name','qty','unit','cost'])r[k].classList.toggle('is-invalid',!!bad&&bad[0]===r[k]);if(bad&&!first)first=bad[0];}
   if(first){first.focus();return '明細を確認してください。';}
   if(!rows.length){node.querySelector('.rough-li-add').focus();return '明細の行を1つ以上入れてください。';}
   const dv=Number(discValue.value),dbad=discValue.value===''?null:!(dv>=0)?'値引きは0以上にしてください。':discKind.value==='%'&&dv>100?'値引きは100%までにしてください。':discKind.value==='$'&&dv>subtotal()+0.004?'値引きは、明細の合計（'+money(subtotal())+'）までにしてください。':null;
   discErr.hidden=!dbad;discErr.textContent=dbad||'';discValue.classList.toggle('is-invalid',!!dbad);if(dbad){discValue.focus();return '明細を確認してください。';}
   return null;}};
}
const QUOTE_DAYS=30;
// Lines told the same way (the customer checks them, a paper is made from them): a change in any line needs a new check.
const linesKey=list=>JSON.stringify(list.map(x=>[x.name,x.desc,x.qty,x.unit,gstFree(x)]));
// The quote put on a booking: its lines, its amount and its paper.
const putQuote=(b,list,v,say={})=>{b.items=list;b.quote=v;b.docs={...b.docs,quote:{...issue(later(b)),...say}};delete b.quoteSign;};
const noteQuote=b=>note(b,'見積書（'+money(b.quote)+'）を添付しました','','date');
// resend: the customer asked for changes (Jobber: Request changes). The quote is amended here and goes again with the mail it
// came with, so the customer can say 「はい」 to the new one; until then the old one cannot be answered.
function quoteDialog(b,redraw,then,{resend=false}={}){
 const preview=el('div',{class:'rough-preview-slot'}),mailSlot=mailPeek();
 const ed=itemsEditor(b,allItems(b),{onChange:()=>sync(),optional:true});
 const f=field('明細（$'+inGst('・GST込み')+'）',ed.node,600,el('p',{class:'root-setting-help',text:(b.byHand?'予約の金額：':'予約フォームの金額：')+money(b.price)+'（'+b.service+'）'}));
 const waited=resend?[...(b.mails||[])].reverse().find(m=>['date-confirm','date-ask','quote-yes'].includes(m.type)):null;
 // The mail it goes with: a date proposed waits for 「はい」 again; a quote at the form's price again needs no 「はい」 (後払い).
 const typeFor=v=>waited?.type!=='quote-yes'?waited?.type:quoteMail(b,Math.abs(v-b.price)>0.004||ed.list().some(x=>x.opt));
 const extraFor=type=>type==='quote-yes'?{'変更のご依頼':'あり'}:{};
 // For this quote only (Jobber's Client message, and its "valid for the next 30 days"): a few words to the customer, and the last day.
 const kept=b.docs?.quote,words1=el('textarea',{rows:'2',maxlength:'400'}),until=el('input',{type:'date',min:companyDay(later(b))});words1.value=kept?.say||'';until.value=kept?kept.until||'':companyDay(later(b)+QUOTE_DAYS*864e5);
 const fSay=field('お客様への一言',words1,600),fUntil=field('有効期限',until,292),say=()=>({...(words1.value.trim()?{say:words1.value.trim()}:{}),...(until.value?{until:until.value}:{})});
 const sync=()=>{f.setError('');const list=ed.list(),v=itemsTotal(list.filter(picked));preview.replaceChildren(fitPage(docPage(b,'quote',v,{made:null,items:list,...say(),until:until.value})));
  if(resend){const type=typeFor(v);mailSlot.put(mailWith(b,type,['quote'],{...baseOf(b),offered:new Date(later(b)+MAIL_WAIT)},{...values(b),'金額':money(v),...extraFor(type)},false));}};for(const x of [words1,until])x.addEventListener('input',sync);sync();
const first=b.quote==null;
 const asked=resend&&asking(b)?el('div',{class:'rough-bk-askbox'},el('strong',{text:'お客様の依頼（'+fmt(b.changeAsk.t)+'）'}),el('p',{text:b.changeAsk.words})):null;
 // The request stays in view while the quote is written (Jobber keeps it beside the quote): what was found, asked and answered.
 const facts=[['下見のメモ',b.survey?.done?.memo],...fieldsFor('booking',b.got).map(x=>[x.name,fieldText(x,fieldOf(b,x))]),
  ...(b.inbox||[]).filter(m=>!(asked&&m.kind==='change'&&m.t===b.changeAsk.t)).map(m=>['お客様からの返信',m.text])].filter(([,v])=>v);
 const words='\n\n・原価：お客様には見えません。利益の計算に使います。\n・オプション：付けるかどうかを、お客様が選べる行です。\n・選んだ状態で送る：はじめから選ばれた形で届きます。\n\n合計に入るのは、お客様が選んだ行だけです。\n\n・お客様への一言：この見積書にだけ載ります。\n・有効期限：この金額で受けられる最後の日です。空にすると載りません。';
 const tip=resend?'今は、お客様が見積書の変更を頼んでいます。\n\n① 依頼に合わせて、明細を直します。\n② 右の見積書と、「メールを表示」の文を確かめます。\n③ 「送る」を押します。\n\n直した見積書が、メールに付いて届きます。\nお客様が「はい」を押すと、先に進みます。'+(quoteSignOn()?'\n「はい」の後に、お客様がサインします。':'')+(waited?.type==='quote-yes'?'\n金額を元に戻した時は、「はい」を待たずに進みます。':'')+words+'\n\n'+WAIT_LINE
  :'今の金額は、'+money(b.quote??b.price)+'です。\n\n① 写真・動画で、作業の内容を確かめます。\n② 明細を直します。料金表にない物は、そのまま書けます。\n③ 右の見積書を確かめて、「'+(first?'添付':'保存')+'」を押します。\n\nまだ、お客様には届きません。\n日時を確定した時のメールに、この見積書が付きます。'+(before()?'':'\n金額を直した時は、お客様の「はい」を待ってから確定します。')+(isRec(b)?'\n定期の2回目からも、この金額になります。':'')+words;
 const dlg=roughDialog(first?'見積書を添付':'見積書を編集',el('div',{class:'rough-docsplit is-wide'},el('div',{class:'rough-form rough-docsplit-main'},asked,
  el('h3',{text:'お客様の写真・動画'}),mediaPanel(b.media,b.name+' 様の写真・動画'),facts.length?el('div',{class:'rough-bk-askbox is-facts',tabindex:'0','aria-label':'ご依頼の内容'},facts.map(([k,v])=>el('p',{text:k+'：'+v}))):null,f,fSay,fUntil),
  el('aside',{class:'rough-docsplit-doc'},el('h3',{text:'添付する見積書（PDF）'}),zoomable(preview,()=>fileName(b,'quote')))),{width:DOCSPLIT_WIDTH,left:resend?mailSlot.see:null,quietOnTop:true,saveLabel:first?'添付':resend?'送る':'保存',tip,onSave(){
  const bad=ed.check();if(bad)return bad;
  const list=ed.list(),v=itemsTotal(list.filter(picked));
  if(v<0||!(v>0)&&list.some(x=>x.opt)){f.setError(list.some(x=>x.opt)?'合計が$0です。必ず行う作業の行を入れるか、オプションの「選んだ状態で送る」を付けてください。':'合計がマイナスです。値引きを直してください。');return '入力を確認してください。';}
  if(until.value&&until.value<companyDay(later(b))){fUntil.setError('今日より後の日付にしてください。');until.focus();return '入力を確認してください。';}
  const mark=resend?hold(b):null;
  // A quote changed loses the signature given to the one before (Jobber: editing an approved quote removes the signature).
  putQuote(b,list,v,say());if(first)justAttached=b.no;
  if(resend){const type=typeFor(v),t=later(b);
   b.status=type==='booking-fixed'?'fixed':type===payMail(b)?'unpaid':'offered';b.late=false;delete b.changeAsk;b.inbox=(b.inbox||[]).map(m=>m.kind==='change'?{...m,done:true}:m);
   note(b,'お客様の依頼に合わせて、見積書を直しました（合計 '+money(v)+'）','','date');logWith(b,t,type,['quote'],extraFor(type));
   redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：見積書を直しました');return;}
  if(first)noteQuote(b);else note(b,'見積書の明細を直しました（合計 '+money(b.quote)+'）','','date');redraw();
  if(!first)toast('見積書を保存しました');if(then)setTimeout(then);}});
}
// With a quote attached, its own mail (with the PDF) goes just before the date mail.
// Returns the time for the date mail: a minute after the quote mail, or now.
// The mails go out at the moment the vendor decides (t), so the dates shown before
// deciding match the mails sent. Returns the time of the date mail.
// One mail: with a quote attached, the date mail carries it (2026-12-10 本人「1通で収めればいい」).
const sendDate=(b,quoted,t,type)=>quoted?logWith(b,t,type,['quote']):log(b,t,type);
const QUOTE_FILES=quoted=>quoted?['quote']:[];
// The date dialogs are the mail being written: 見積書を添付 (footer left, only for a vendor who gives
// quotes) opens the quote dialog over it; once attached, the quote shows as an attachment above the
// mails, as in Gmail. Pressing it changes the amount, × takes it off. Both reopen the dialog with what
// was typed (again.then).
let justAttached=null;
// After 「いいえ」 on the missing-quote question the icon hops a few times to show where to attach; it stays still otherwise (2026-12-10 本人).
let nudgeQuote=null;
const nudge=node=>{if(!node)return;node.classList.remove('is-nudge');void node.offsetWidth;node.classList.add('is-nudge');};
// With quotes on, every booking carries one: there is no going on without it (2026-12-10 本人「添付しないっていう選択肢はない」).
const missingQuote=b=>quoteOn()&&b.quote==null&&visitN(b)<=1;
const askQuote=()=>confirmPopup('見積書が未添付です',[],{ok:'戻る',extra:el('div',{class:'rough-nopdf'},el('span',{class:'rough-nopdf-art'},docArt(72),el('span',{class:'rough-bk-pdfbadge is-warn','aria-hidden':'true',text:'!'})),el('p',{text:'見積書を添付してください。'}))});
const quoteOn=()=>vendorSetting('quote')==='on';
const reopen=(e,again)=>{const under=e.currentTarget.closest('dialog');return ()=>{under.close();again.then();};};
// One place for the quote: ＋ before it is attached, ✓ after; pressing it opens the quote either way.
const svgEl=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
// The ✓ draws itself after the icon lands: a ring goes around, fills, then the tick is drawn (2026-12-10 本人).
const doneMark=()=>{const s=svgEl('svg',{viewBox:'0 0 20 20','aria-hidden':'true'});s.append(svgEl('circle',{class:'rough-ok-fill',cx:10,cy:10,r:10}),svgEl('circle',{class:'rough-ok-ring',cx:10,cy:10,r:8.8,pathLength:1,transform:'rotate(-90 10 10)'}),svgEl('path',{class:'rough-ok-tick',d:'M5.6 10.3l2.9 2.9 5.9-6',pathLength:1}));return s;};
function attachment(b,again){
 if(!quoteOn())return null;
 const on=b.quote!=null,fresh=on&&justAttached===b.no,hint=!on&&nudgeQuote===b.no;justAttached=null;nudgeQuote=null;
 const say=on?'添付した見積書（押すと明細を直せます）':'見積書を添付する';
 return el('div',{class:'rough-attach-row'},
  button([docArt(47),on?el('span',{class:'rough-bk-pdfbadge is-on is-drawn'},doneMark()):el('span',{class:'rough-bk-pdfbadge',text:'+'})],e=>quoteDialog(b,again.redraw,reopen(e,again)),{class:'rough-bk-pdfmark rough-attach'+(fresh?' is-new':'')+(hint?' is-nudge':''),'aria-label':say,title:say}),
  el('span',{class:'rough-attach-said'+(on?'':' is-off')+(fresh?' is-new':''),text:on?'見積書を添付しました':'見積書を添付',onclick:e=>e.currentTarget.previousSibling.click()}));
}

// ---- actions on one booking (each one ends in redraw) ----
// A sent mail keeps a copy of itself as sent (company details and signature of that moment).
const copyOf=(b,type,t,extra={},base={},quote=false)=>mailExample(type,{...values(b),...extra},{...baseOf(b),...base,...(type==='payment-link'?{linked:new Date(t+MAIL_WAIT)}:{}),...(['date-confirm','date-ask','quote-yes','plan-change'].includes(type)?{offered:new Date(t+MAIL_WAIT)}:{})},quote).outerHTML;
// While a step can still be taken back, its mails wait; they go out when the wait is over.
let held=null;
const sendOut=fn=>{if(held)held.push(fn);else fn();};
// A step that mails the customer waits 10 minutes before the server sends (2026-12-08 本人): a slip is noticed in that
// time and taken back from the step's line, where the wait stays shown until it ends. There is no send-now button:
// the server sends each mail once, and only a failed send shows a retry. The sample has no clock that runs 10 minutes;
// its 見本の操作 ends the wait, sent or failed.
const MAIL_WAIT=6e5;
// The last line of the ⓘ of every step that mails the customer.
const WAIT_LINE='メールは10分後に送ります。\nそれまでは、予約のページの「操作を元に戻す」で、メールを送らずに戻せます。';
const SENDS=new Map(); // test-mail sends waiting, by booking (this tab only)
// at: when the held mails actually leave (the end of the wait, or the moment a later step sends them).
function release(b,ok=true,at=b.pending?.until){
 if(!b.pending)return;
 for(const m of b.mails||[])if(m.wait){delete m.wait;if(ok)m.sentAt=at;else m.failed=true;}
 // The month's receipt is on each visit it pays: it goes for all of them at once.
 for(const [no] of b.pending.whole&&b.pending.others||[]){const y=BOOKINGS.find(x=>x.no===no);if(!y.pending)for(const m of y.mails||[])if(m.wait){delete m.wait;if(ok)m.sentAt=at;else m.failed=true;}}
 delete b.pending;for(const e of b.events||[])delete e.soon;const fns=SENDS.get(b.no)||[];SENDS.delete(b.no);if(ok)fns.forEach(f=>f());
}
// The mail of a kind (its type, or a paper it carries) still waiting, and what is said of it: when it goes, or that it went.
const waitMail=(b,...kinds)=>b.pending?(b.mails||[]).find(m=>m.wait&&kinds.some(k=>m.type===k||m.files?.includes(k))):null;
const sentSay=(b,what,went,...kinds)=>waitMail(b,...kinds)?what+'は、'+hm(b.pending.until)+'に送ります。':went;
// A window that mails the customer is put together as 予約の取り消し is: one column from the left, and the mail behind メールを表示 at
// the foot on the left (put: the mail as it stands now; null when none goes, and the button goes too).
const fromLeft=f=>{for(const x of f.querySelectorAll('.rough-bk-changeopts'))Object.assign(x.style,{gridTemplateColumns:'minmax(0,1fr)',marginBottom:'16px'});
 for(const x of f.querySelectorAll('.rough-attach-row'))x.style.alignItems='flex-start';for(const x of f.querySelectorAll('.rough-bk-stats,.rough-bk-settle'))x.style.justifyContent='flex-start';
 for(const x of f.querySelectorAll('.rough-bk-nowdate'))x.style.textAlign='left';return f;};
const mailForm=(...rows)=>fromLeft(el('div',{class:'rough-form rough-cancel'},...rows));
function mailPeek(first=null){
 const slot=el('div',{class:'rough-preview-slot'}),see=button('メールを表示',()=>roughDialog('お客様に届く自動メール',el('div',{class:'rough-form rough-cancel-mails'},slot),{width:640,quietOnTop:true}));
 const put=node=>{slot.replaceChildren(...[node].filter(Boolean));see.hidden=!node;};put(first);return {see,put};
}
// Remember the booking just before a step that moves it on, and start holding that step's mails.
const snapOf=b=>structuredClone(Object.fromEntries(MUTABLE.map(k=>[k,b[k]])));
const hold=b=>{settleUndo();held=[];return {b,was:snapOf(b),series:isRec(b)?structuredClone(seriesOf(b)):null};};
// Other visits the step changed (定期を終える takes them off): back only if nothing changed them since.
// whole: money received for a month goes back on all of its visits or on none.
const MOVED_ON='同じ月のほかの予約を、この後に操作したため、元に戻せません',movedOn=list=>(list||[]).some(([no,,now])=>{const y=BOOKINGS.find(x=>x.no===no);return !y||!same(snapOf(y),now);});
const putBack=list=>{for(const [no,was,now] of list||[]){const y=BOOKINGS.find(x=>x.no===no);if(y&&same(snapOf(y),now))Object.assign(y,was);}};
// A 定期 is shared by its visits: only what this step changed in it goes back (series = before the step, after = just
// after it). What was changed since, from another visit of the same customer, stays.
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function restore(b,was,series,after){
 // The records of the work (持ち物, the checklists' answers, photos, notes), the tips and the expenses (one may be applied for already) are written at any time and by no step, so they stay as
 // they are now, with their lines in 途中経過; only the copy of 持ち物 made at the end of the work goes.
 const {pack,checks,photos,notes,expenses,expenseN,tips}=b,lines=(b.events||[]).slice((was.events||[]).length).filter(e=>e.rec);
 // A step kept over a reload has lost the keys that had no value then: they go back to none too.
 for(const k of MUTABLE)if(!(k in was))delete b[k];
 Object.assign(b,was,{checks,photos,notes,expenses,expenseN,tips});if(lines.length)b.events=[...(was.events||[]),...lines];
 if(pack){const {closed,...now}=pack;b.pack=was.pack?.closed?{...now,closed:was.pack.closed}:now;}
 if(b.report!==undefined)refreshReport(b);
 const s=seriesOf(b);if(!series||!s)return;
 if(!after){SERIES[b.series]=structuredClone(series);return;}
 for(const k of new Set([...Object.keys(series),...Object.keys(after)]))if(k!=='bills'&&!same(series[k],after[k])&&same(s[k],after[k]))s[k]=structuredClone(series[k]);
 for(const k of new Set([...Object.keys(series.bills||{}),...Object.keys(after.bills||{})]))if(!same(series.bills?.[k],after.bills?.[k])&&same(s.bills[k],after.bills?.[k])){if(series.bills?.[k]===undefined)delete s.bills[k];else s.bills[k]=structuredClone(series.bills[k]);}
}
// After the step: with mails, the 10-minute wait on the step's line; without, 15 seconds of 元に戻す in the corner.
// mark.quiet: スキマくんAI shows the step and its 取り消す on its own card, so the corner says nothing.
// final: a step that cannot be taken back (a card refund, asked of the payment company at once): its mails still wait the 10
// minutes, but no 取り消す is offered.
function offerUndo(mark,redraw,text,final=false){
 const fns=held||[];held=null;const b=mark.b,fresh=(b.mails||[]).slice((mark.was.mails||[]).length).filter(m=>!m.off),after=mark.series?structuredClone(seriesOf(b)):null,others=(mark.others||[]).map(([y,was])=>[y.no,was,snapOf(y)]);
 if(!fresh.length&&final){fns.forEach(f=>f());redraw();toast(text);return;}
 if(!fresh.length&&mark.quiet){redraw();return;}
 if(!fresh.length){undoToast(text,{onUndo:()=>{if(mark.whole&&movedOn(others)){toast(MOVED_ON);return;}if(mark.timer&&!putPunch(mark.timer.who,mark.timer.day,mark.timer.was,mark.timer.now)){toast('この後にタイマーを操作したため、元に戻せません');return;}restore(b,mark.was,mark.series,after);putBack(others);redraw();toast('受付番号 '+b.no+'：元に戻しました');}});return;}
 // A step that mails while another still waits: the earlier one is sent now, as the new step stands on it.
 if(b.pending){release(b,true,fresh[0].t);mark.was.pending=undefined;for(const m of mark.was.mails||[])delete m.wait;}
 for(const e of (b.events||[]).slice(0,(mark.was.events||[]).length))delete e.soon;for(const e of mark.was.events||[])delete e.soon;
 const stage=b.events?.at(-1)?.stage||'date';for(const m of fresh){m.wait=true;m.from=stage;}
 b.pending={stage,until:fresh[0].t+MAIL_WAIT,text:text.replace(/^受付番号 \S+：/,''),was:mark.was,series:mark.series,after,...(others.length?{others}:{}),...(mark.whole?{whole:true}:{}),...(final?{final:true}:{})};
 SENDS.set(b.no,fns);redraw();if(!mark.quiet)toast(text+'（お客様へのメールは'+hm(b.pending.until)+'に送ります）');
}
// The step whose mails still wait, taken back: the booking as it was before it, its mails never sent.
function dropStep(b){const p=b.pending;restore(b,p.was,p.series,p.after);putBack(p.others);delete b.pending;SENDS.delete(b.no);}
async function takeBack(b,redraw){
 const p=b.pending;if(!p||p.final)return;
 const also=b.staff&&b.staff!==p.was.staff?['その後に決めた割り当ても、元に戻ります。']:[];
 if(!await confirmPopup('操作を元に戻す',[p.was.status!=='cancelled'&&b.status==='cancelled'?'予約を元に戻しますか？':'この操作を元に戻しますか？',p.text,'お客様へのメールは送られません。',...also],{go:true}))return;
 if(p.whole&&movedOn(p.others)){toast(MOVED_ON);return;}
 dropStep(b);redraw();toast('受付番号 '+b.no+'：元に戻しました（メールは送っていません）');
}
// The line of mails still waiting: 取り消す, unless the step cannot be taken back.
const waitBox=(b,r)=>el('div',{class:'rough-bk-mailwait'},icon('envelope'),el('span',{text:'お客様へのメールは '+hm(b.pending.until)+' に送ります'}),b.pending.final?null:button('操作を元に戻す',()=>takeBack(b,r)));
// Only after the server reports a failed send; the button stays off until the answer comes.
function resend(b,redraw){
 for(const m of b.mails||[])if(m.failed){delete m.failed;m.sending=true;}
 redraw();setTimeout(()=>{for(const m of b.mails||[])delete m.sending;redraw();toast('受付番号 '+b.no+'：お客様へのメールを送りました');},900);
}
const mailState=m=>m.off?'：'+OFF_WORD:m.wait?'（送信待ち）':m.sending?'（送信中）':m.failed?'（送信失敗）':'';
// A mail keeps its subject as sent (filled in): 日時・見積書の返事の催促 names the mail it waits on by it.
const subjectOf=html=>{const d=document.createElement('template');d.innerHTML=html||'';return d.content.querySelector('.rough-mail-subject')?.textContent.replace(/^件名：/,'').trim()||'';};
const copied=(b,type,t,extra,base,quote)=>{const html=copyOf(b,type,t,extra,base,quote);return {html,subject:subjectOf(html)};};
const log=(b,t,...types)=>{const to=types.map(x=>addressed(b,x));b.mails=[...(b.mails||[]),...types.map((x,i)=>({...sent(x,t),...copied(b,x,t),...depAsked(b,x),...to[i]}))];if(mailTestOn())types.forEach((type,i)=>{if(!to[i].off)sendOut(()=>testSend(b,type));});};
// One mail with PDFs attached by the server (the attachment is not a separate step).
// The sample mails were sent before this screen opened: when the samples are made, each gets its copy (with the values it was
// sent with: a month's mail with its month's count and total), its subject and the names of its papers, and each paper its
// copy, as logWith and freeze do. Records kept by a tab opened before these were kept get them the same way: a mail's
// papers are named as they stood when it was sent, and a refund finds the adjustment note made with it (a minute or two
// after the refund, for the same amount).
const monthValues=(b,k)=>{const bill=seriesOf(b)?.bills[k];return bill?{'請求の月':monthName(k),'予約の回数':bill.count+'回','金額':money(monthLines(b,k).total),'請求金額':money(bill.sum)}:{};};
// The paper of a kind that stood at t: the last one made by then (a paper made again at that very time, as 予約を再開 makes
// the receipt and takes it down at once, is the one).
const paperAt=(b,k,t)=>{const [kind]=docKey(b,k);if(!['invoice','receipt'].includes(kind))return undefined;
 return [...(b.prev||[]).filter(p=>p.k===kind),b.docs?.[kind]].filter(p=>p&&p.t<=t).sort((x,y)=>x.t-y.t||(x.rev||1)-(y.rev||1)).at(-1);};
function fillRecords(b){
 let moved=false;
 for(const m of b.mails||[]){if(m.files&&!m.names)m.names=m.files.map(k=>fileName(b,k,paperAt(b,k,m.t)));
  if(!m.html){m.html=copyOf(b,m.type,m.t,m.month?monthValues(b,m.month):m.vals||{});delete m.month;delete m.vals;}if(!m.subject)m.subject=subjectOf(m.html);}
 // Work times kept by name before the numbers move to the person's number (ID).
 for(const x of b.labor||[])if(x.who&&!/^U-\d+$/.test(x.who)){x.who=idOf(x.who);moved=true;}
 // A work time recorded before rows kept their pay: the pay of its day as now kept.
 for(const x of b.labor||[])if(x.rate==null){x.rate=hourlyOn(x.who,x.from);moved=true;}
 // A booking's expense from before ids: numbered in turn, changed = when its history line was written (else its day).
 (b.expenses||[]).forEach((x,i)=>{if(!x.id)x.id=b.no+'-E'+(i+1);if(x.changed==null)x.changed=Math.max(0,...(b.events||[]).filter(e=>(e.text||'').startsWith('経費（'+x.item)).map(e=>e.t))||x.t;});
 for(const r of b.refunds||[])if(!r.paper&&!r.gap){const a=(b.adjusts||[]).find(a=>a.t>=r.t&&a.t-r.t<=12e4&&Math.abs(a.sum-r.sum)<0.005&&!(b.refunds||[]).some(y=>y.paper==='adjust@'+a.n));if(a)r.paper='adjust@'+a.n;}
 // A cancel the customer made that a tab opened before already handled (a refund after it): checked then, not asked again.
 if(b.status==='cancelled'&&b.cancelBy==='customer'&&!b.checked){const t=(b.refunds||[]).filter(r=>r.t>=(b.cancelAt||0)).map(r=>r.t).sort((x,y)=>x-y)[0];if(t){b.checked=t;moved=true;}}
 // A receipt made again kept by its kind before its number: the one made then (from a tab opened before).
 // 予約を再開: the receipt taken down then (its undone is that time). A refund: the receipt its 返金のお知らせ sent (the
 // first refund mail with a receipt after it, before the next refund).
 const receipts=[...(b.prev||[]).filter(p=>p.k==='receipt'),b.docs?.receipt].filter(Boolean);
 for(const m of b.moves||[])if(m.paper==='receipt'){const p=receipts.find(d=>d.undone===m.t)||paperAt(b,'receipt',m.t);if(p){m.paper='receipt@'+docNo(b,'receipt',p);moved=true;}}
 for(const r of b.refunds||[])if(!r.paper){const next=Math.min(...(b.refunds||[]).filter(y=>y.t>r.t).map(y=>y.t)),mail=(b.mails||[]).filter(x=>x.type==='refund-mail'&&x.files?.includes('receipt')&&x.t>=r.t&&x.t<next).sort((x,y)=>x.t-y.t)[0];
  const p=mail&&paperAt(b,'receipt',mail.t);if(p){r.paper='receipt@'+docNo(b,'receipt',p);moved=true;}}
 moved=feesOn(b)||moved;
 freeze(b);
 return moved;
}
// What moved to the numbers is kept at once (as 勤怠・社内チャット do).
// A month's refund kept before its paper (from a tab opened before): the paper its 返金のお知らせ carried, on the booking
// that sent it (the adjustment note, or the month's receipt made again at the refund).
function fillPlanRefunds(){let moved=false;
 for(const s of Object.values(SERIES))for(const [k,x] of Object.entries(s.bills||{}))for(const r of x.refunds||[])if(!r.paper){
  const carrier=seriesBookings(s.id).find(y=>(y.mails||[]).some(m=>m.type==='refund-mail'&&m.t===r.t));if(!carrier)continue;
  const f=carrier.mails.find(m=>m.type==='refund-mail'&&m.t===r.t).files?.[0]||'';
  if(f.startsWith('adjust@'))r.paper=f;
  else{const made=[...(x.rcPrev||[]),x.rc].find(p=>p&&p.t===r.t);if(!made)continue;r.paper='receipt@'+docNo(carrier,'monthrc@'+k,made);}
  r.on=carrier.no;moved=true;}
 return moved;}
// A marker renamed or deleted in 設定 (ステータス管理) changes on the bookings that have it. mk: the changes a booking has taken.
function takeMarkers(){const n=markerMoves().length;for(const b of BOOKINGS)if((b.mk||0)<n){b.markers=movedMarks(b.markers,b.mk||0);b.mk=n;}}
addEventListener('rough-status',()=>{takeMarkers();keep();});
function loadAll(){BOOKINGS=load();takeMarkers();let moved=false;for(const b of BOOKINGS)moved=fillRecords(b)||moved;moved=fillPlanRefunds()||moved;if(moved)keep();}
// site: the mail goes to the site's contact (not stopped by the customer's settings, as Jobber's contacts have their own).
const logWith=(b,t,type,files,extra={},base={},site=false)=>{files=withReport(b,type,files);const to=addressed(b,type,site),m={...sent(type,t),files,names:files.map(k=>fileName(b,k)),...copied(b,type,t,extra,base,files.includes('quote')),...(base.whole?{}:depAsked(b,type)),...to};b.mails=[...(b.mails||[]),m];if(mailTestOn()&&!to.off)sendOut(()=>testSend(b,type,m.files,extra,base));};
async function testSend(b,type,files=[],extra={},base={}){
 const m=mailForSend(type,{...values(b),...extra},{...baseOf(b),...base},files.includes('quote'));if(files.length)m.text+='\n\n添付：'+files.map(k=>fileName(b,k)).join('、')+'（試験送信では、PDFは付きません）';
 const result=await sendTestMail({...m,to:b.name+' <'+b.mail+'>'});
 toast(result.ok?'「'+mailLabel(type)+'」を試験用の受信アドレスに送りました':'試験送信できませんでした：'+result.reason);
}
// tell:false: the customer knows already (by phone), or has no mail address: the same step without its mail.
// What 日時を確定 does to this booking, the same for its window here and for スキマくんAI (settleDate): the mail that goes, and
// what fixes the booking after it. ask: a quote changed by the vendor waits for the customer's 「はい」 (後払い).
function dateTerms(b,tell=true){
 const ask=!pre(b)&&changed(b),pay=owesFirst(b);
 return {tell:tell&&!!b.mail,ask,pay,mail:pay?payMail(b):ask?'quote-yes':'booking-fixed',
  then:pay&&autoVisit(b)?'自動の引き落としが完了すると、予約が確定します。':pay?(depOf(b)?'一部入金の':'')+'決済が完了すると、予約が確定します。':ask?'お客様が「はい」を押すと、予約が確定します。':'このまま予約が確定します。'};
}
// mark: the booking as it was, taken here unless the step began before (スキマくんAI attaches the quote in the same step).
function fixDate(b,at,terms,redraw,mark=hold(b)){
 const quoted=b.quote!=null,t=later(b),wait=terms.pay?STATE.unpaid:terms.ask?STATE.offered:'',said='予約日時を '+when(at)+' に'+(wait?'しました。'+wait+'です':'確定しました');
 note(b,said+(terms.tell?'':'（お客様には知らせていません）'),'','date');b.at=at;if(isRec(b)&&!b.unit){b.unit=unitOf(b);if(!seriesOf(b).unit)seriesOf(b).unit=b.unit;}b.status=terms.pay?'unpaid':terms.ask?'offered':'fixed';b.late=false;b.declined=null;if(terms.tell)sendDate(b,quoted,t,terms.mail);redraw();
 offerUndo(mark,redraw,'受付番号 '+b.no+'：'+said);
}
// tell:false: the customer knows already (by phone), or has no mail address: the same step without its mail.
async function choose(b,s,redraw,tell=true){
 if(pastTime(s.at)){toast(PAST);return;}
 const notes=await timeNotes(b,s.at);
 const quoted=b.quote!=null,terms=dateTerms(b,tell),next=terms.mail;tell=terms.tell;
 const lines=[when(s.at)+' で日時を確定しますか？',terms.then,...(tell?[]:['お客様には知らせません。'])];
 const tip=['今は、日時が未確定です。','',(quoteOn()?'① 見積書を添付します。\n② ':'① ')+(tell?'日時を確かめて、「はい」を押します。':'日時を確かめて、「はい」を押します。'),'',
  tell?'お客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。':'お客様には、メールを送りません。',terms.then,
  terms.pay&&!tell&&!leadVisit(b)?'決済リンクも届きません。受け取った時に「受け取りを記録」を押します。':'',
  ...(tell?['',WAIT_LINE]:[])].filter((x,i,l)=>x||l[i-1]).join('\n').trim();
 const again={redraw,then:()=>choose(b,s,redraw,tell)};
 if(!await confirmPopup('予約日時を確定',lines,{go:true,tip,extra:el('div',{},notes.length?warnList(notes):null,attachment(b,again)),left:tell?mailPeek(mailWith(b,next,QUOTE_FILES(quoted),{...baseOf(b),linked:new Date(later(b)+MAIL_WAIT),offered:new Date(later(b)+MAIL_WAIT),visit:new Date(s.at)},values(b,s.at))).see:null}))return;
 if(missingQuote(b)){await askQuote();nudgeQuote=b.no;return choose(b,s,redraw,tell);}
 fixDate(b,s.at,terms,redraw);
}
// ---- 日時を確定 from スキマくんAI (rough-ai-date.js): the same facts, terms, save and undo as the screen's, without its windows.
// null when no wished time of this booking can be decided now (decided or changed since, 下見 first, all of them past).
// near: 「移動が一番短い」 of 日時選択. quote: null without quotes; need: none attached yet (sum: the form's price).
export function dateChoices(no){
 const b=visible().find(x=>x.no===no);if(!b||b.status==='cancelled'||isArchived(b)||statusOf(b)!=='pick'||surveyOpen(b))return null;
 const near=shortest(b),slots=(b.slots||[]).map((x,i)=>({at:x.at,text:when(x.at),order:i+1,gone:slotGone(x),near:x===near})).filter(x=>!x.gone);
 if(!slots.length)return null;
 const need=missingQuote(b),sum=round2(workSum(b)),terms=dateTerms(need?{...b,quote:sum}:b),off=terms.tell&&!!addressed(b,terms.mail).off;
 return {no,name:b.name,service:b.service,slots,quote:quoteOn()?{need,sum:need?sum:b.quote}:null,then:terms.then,
  mail:terms.tell&&!off?mailLabel(terms.mail):'',noMail:off?OFF_WORD:!terms.tell?'メールアドレスがないため送りません':'',pay:terms.pay,
  // offer: what proposing another time does (settleOffer); null for a customer without a mail address, who could not answer it.
  offer:b.mail?{mail:mailLabel(offerMail('vendor')),off:!!addressed(b,offerMail('vendor')).off,then:'お客様が「はい」を押すと、'+(pre(b)&&!taken(b)?'お支払いのご案内が届きます。お支払いが済むと、予約が確定します。':'予約が確定します。')}:null,
  // What the person was shown: anything of it changed since, and nothing is saved.
  stamp:JSON.stringify([b.slots.map(x=>x.at),b.quote,allItems(b),b.price,b.mail,b.declined?.t||0,terms,off,quoteOn()])};
}
// Saves it, with the quote at the form's price when one is still needed: one step, taken back together. mark: what undoes it.
const DECIDED=new Map();
function settleStep(b,sum,step){
 const mark={...hold(b),quiet:true};
 if(sum){putQuote(b,structuredClone(allItems(b)),sum);noteQuote(b);}
 step(mark);
 // Without a mail nothing waits on the booking: kept here while this page is open, as the corner's 元に戻す is.
 if(!b.pending)DECIDED.set(b.no,{mark,now:snapOf(b),series:mark.series?structuredClone(seriesOf(b)):null});
 return {until:b.pending?.until||0};
}
export function settleDate(no,at,stamp,paint){
 const c=dateChoices(no);if(!c||c.stamp!==stamp||!c.slots.some(x=>x.at===at)||c.quote?.need&&!(c.quote.sum>0))return null;
 const b=visible().find(x=>x.no===no);
 return settleStep(b,c.quote?.need&&c.quote.sum,mark=>fixDate(b,at,dateTerms(b),()=>{keep();paint();},mark));
}
// A time the customer did not wish for: proposed for 事業所の都合, and fixed by their 「はい」, as 他の日時を提案 does.
export function settleOffer(no,at,stamp,paint){
 const c=dateChoices(no);if(!c||c.stamp!==stamp||!c.offer||+new Date(at)<=NOW||c.quote?.need&&!(c.quote.sum>0))return null;
 const b=visible().find(x=>x.no===no);
 return settleStep(b,c.quote?.need&&c.quote.sum,mark=>offerDate(b,at,'vendor',()=>{keep();paint();},mark));
}
// ---- What the schedule holds, for finding a time (rough-free-times.js): the assignment's own candidates and the same drives.
export const NOW_AT=NOW;
// One person's stops that day (a 下見 too, as it holds them), or everyone's (who '').
const stopsOn=(b,date,who='',ahead=aheadOf(b,date,date))=>[...visible().filter(y=>y!==b),...ahead].flatMap(y=>heldTimes(y).filter(h=>dayOfT(h.from)===date&&(!who||h.who&&(teamOf(h.who)||[h.who]).includes(who))&&hmOf(h.from)!=='00:00').map(h=>({from:h.from,to:h.to,area:areaOf(y.address),no:y.no}))).sort((p,q)=>p.from-q.from);
// {hours, free: the people 割り当て offers, able: those of them whose licences are valid and who can drive in from their own job before
// and on to their own next one, ways: their drives in, the shortest first ([{who, m, area, no}]; not of one whose first job of the day
// it is), over: the bookings at any time of it, open: those of them with no one assigned yet, car: of the vehicles of the kind the
// service names, 'none' free, 'lapsed' (free, but out of date, which 割り当て marks and allows), or ''}.
export function roomAt(no,at){
 const b=visible().find(x=>x.no===no);if(!b||!at)return null;
 const hours=lengthOf(b),from=+new Date(at),to=from+hours*36e5,date=at.slice(0,10),here=areaOf(b.address),free=freeFor(b,at,hours),ins=[];
 const solo=soloStaff(),ahead=aheadOf(b,date,date),held=[...visible().filter(y=>y!==b&&heldTimes(y).some(h=>h.from<to&&from<h.to)),...aheadAt(b,at,hours)];
 // A one-person business: every booking is that person's, assigned or not.
 const able=free.filter(who=>{if(solo&&held.length||lacksFor(who,b.service,date).length)return false;
  const day=stopsOn(b,date,solo?'':who,ahead),prev=day.filter(y=>y.to<=from).at(-1),next=day.find(y=>y.from>=to),m=prev?drive(prev.area,here):null,n=next?drive(here,next.area):null;
  if(m!=null&&prev.to+m*6e4>from||n!=null&&to+n*6e4>next.from)return false;
  if(m!=null)ins.push({m,area:prev.area,no:prev.no,who});return true;});
 const kind=['軽トラ','1トン','2トン'].find(k=>b.service?.includes(k)),cars=CARS.filter(c=>kind&&c.includes(kind)),idle=cars.filter(c=>carFree(b,c,at,hours));
 return {hours,free,able,ways:ins.sort((p,q)=>p.m-q.m),over:held.length,open:held.filter(y=>heldTimes(y).some(h=>h.from<to&&from<h.to&&!h.who)).length,car:!!kind&&!!cars.length&&!idle.length?'none':idle.length&&idle.every(c=>vehicleLapsed(c,date).length)?'lapsed':''};
}
// The booking as it is kept now, for the evidence: the list's own words.
export function dateNow(no){
 const b=visible().find(x=>x.no===no);if(!b)return null;const gone=b.status==='cancelled',[text,kind]=gone?[goneName(b),'finished']:stateOf(b);
 return {no,name:b.name,at:b.at?when(b.at):STATE.noDate,offered:b.status==='offered',state:text,color:gone?'red':DOT[kind],kind,quote:quoteOn()?(b.quote!=null?'添付済み（'+money(b.quote)+'）':'未添付'):'',mailAt:b.pending?hm(b.pending.until):''};
}
// Can still be taken back (the mail not sent, no later step in its place); staff: an assignment made since goes back too.
const decidedStep=(no,until)=>{const b=visible().find(x=>x.no===no),d=DECIDED.get(no);
 return !b?null:until?(b.pending?.until===until&&!b.pending.final?{b}:null):d&&same(snapOf(b),d.now)?{b,d}:null;};
export const canUndoDate=(no,until)=>{const x=decidedStep(no,until);return x?{staff:!!x.b.staff&&!!x.b.pending&&x.b.staff!==x.b.pending.was.staff}:null;};
export function undoDate(no,until,paint){
 const x=decidedStep(no,until);if(!x)return false;const {b,d}=x;
 if(d){restore(b,d.mark.was,d.mark.series,d.series);DECIDED.delete(no);}else dropStep(b);
 keep();paint();return true;
}
// What 他の日時を提案 saves, the same for its window here and for スキマくんAI (settleOffer). why: whose wish it is (REASONS) picks the mail.
const offerMail=why=>why==='customer'?'date-ask':'date-confirm';
function offerDate(b,at,why,redraw,mark=hold(b)){
 const quoted=b.quote!=null,t=later(b);note(b,'他の日時 '+when(at)+' を提案しました（'+REASONS.find(x=>x[0]===why)[1]+'）','','date','他の日時 '+when(at)+' を提案します（'+REASONS.find(x=>x[0]===why)[1]+'）');b.at=at;b.status='offered';b.late=false;b.declined=null;sendDate(b,quoted,t,offerMail(why));redraw();
 offerUndo(mark,redraw,'受付番号 '+b.no+'：'+when(b.at)+' をお客様に提案します');
}
function propose(b,redraw,typed={}){
 const quoted=b.quote!=null;
 const date=el('input',{type:'date',min:todayOf(),value:typed.date||''}),time=el('input',{type:'time',step:'300',value:typed.time||''}),preview=mailPeek();
 const f=[field('日付',date,292),field('時刻',time,292)],why=reasonSwitch(typed.why||'vendor',()=>sync()),fw=field('理由',why.node,292),type=()=>offerMail(why.value());
 const sync=()=>{for(const x of f)x.setError('');preview.put(mailWith(b,type(),QUOTE_FILES(quoted),{...baseOf(b),offered:new Date(later(b)+MAIL_WAIT)},{...values(b),'提案した日時':date.value&&time.value?when(date.value+'T'+time.value):'（選んだ日時）'}));};
 date.addEventListener('input',sync);time.addEventListener('input',sync);sync();
 const again={redraw,then:()=>propose(b,redraw,{date:date.value,time:time.value,why:why.value()})};
 const dlg=roughDialog('他の日時を提案',mailForm(fw,...f,openTimesButton(b,date,time),attachment(b,again)),{width:334,left:preview.see,saveLabel:'提案',tip:'今は、日時が未確定です。\nお客様の希望とは違う日時を、こちらから提案します。\n\n① 理由を選びます。メールの文が変わります。\n② 日付と時刻を入れます。\n'+(quoteOn()?'③ 見積書を添付します。\n④ ':'③ ')+'「提案」を押します。\n\nお客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。\nお客様が「はい」を押すと、その日時で確定します。'+(pre(b)&&!taken(b)?'\nその後に決済リンクが届き、支払いが済むと予約が確定します。':'')+'\n\n'+WAIT_LINE,async onSave(){
  f[0].setError(date.value?'':'日付を入力してください。');f[1].setError(time.value?'':'時刻を入力してください。');
  const bad=!date.value?date:!time.value?time:null;if(bad){bad.focus();return '入力を確認してください。';}
  const at=date.value+'T'+time.value;if(pastTime(at)){f[0].setError(PAST);date.focus();return '入力を確認してください。';}
  if(missingQuote(b)){await askQuote();nudge([...document.querySelectorAll('dialog[open] .rough-attach')].at(-1));return false;}
  if(!await askTime(b,at,'他の日時を提案','このまま提案しますか？'))return false;
  offerDate(b,at,why.value(),redraw);}});
}
// 変更の理由: whose wish the new date is picks the mail's words (2026-12-12 本人), as a switch.
const REASONS=[['customer','お客様の都合'],['vendor','事業所の都合']];
function reasonSwitch(first,changed){
 const list=sw(el('select',{'aria-label':'理由'},REASONS.map(([k,t])=>el('option',{value:k},t))));list.value=first;list.addEventListener('change',()=>changed());
 return {node:list,value:()=>list.value,text:()=>REASONS.find(x=>x[0]===list.value)[1]};
}
// The open times of the schedule, put into 日付 and 時刻 (rough-open-times.js; read when pressed, as that file reads this one).
const openTimesButton=(b,date,time,opt)=>button('空いている日時を探す',async()=>{const {findTime}=await import('./rough-open-times.js');findTime(b,(d,t)=>{for(const [x,v] of [[date,d],[time,t]]){x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));}},opt?.());},{class:'rough-side rough-ot-open'});
// Change a decided date (a wrong click, or the customer asks). Another of the
// customer's own times changes at once; a time they did not ask for waits for their 「はい」.
// 定期: 「この後の予約も」 is Jobber's 「Save and update future visits」: this visit and the ones after it move to the same
// weekday and time, how often staying; it is a 頻度・日時を変更, so nothing waits for the customer's 「はい」.
function changeDate(b,redraw,preset=null){
 const old=b.at,others=(b.slots||[]).filter(x=>x.at!==old),group='rough-change-'+b.no;
 const s=seriesOf(b),base=s&&!s.ended&&planStarted(s)?planCut(b):null,offPlan=()=>{if(s&&planStarted(s))b.planAt??=old;},canPlan=!!base&&+new Date(old)>=base.cut;
 const onlyThis=el('input',{type:'radio',name:group+'-plan',value:'this',checked:true}),alsoAfter=el('input',{type:'radio',name:group+'-plan',value:'after'});
 const after=canPlan?seriesBookings(s.id).filter(x=>x.n>b.n&&x.at&&!['done','cancelled'].includes(x.status)):[],moving=[b,...after];
 const prev=s?seriesBookings(s.id).filter(x=>x.n<b.n&&x.at&&x.status!=='cancelled').at(-1):null;
 const future=()=>canPlan&&alsoAfter.checked;
 const target=c=>c==='other'?(date.value&&time.value?date.value+'T'+time.value:null):c?.at||null;
 const planOf=c=>{const to=target(c),a=to?+new Date(to):null,d=a?moving.map((x,i)=>stepDays(a,i*s.every)):[];return {a,d,v:planVals(s,+new Date(old),s.every,a,moving,d)};};
 const pickers=others.map((x,i)=>el('input',{type:'radio',name:group,value:String(i)})),otherPick=el('input',{type:'radio',name:group,value:'other',checked:!others.length});
 const date=el('input',{type:'date',min:todayOf()}),time=el('input',{type:'time',step:'300'});
 const fd=field('日付',date,292),ft=field('時刻',time,292),otherBox=el('div',{class:'rough-bk-otherdate'},fd,ft,openTimesButton(b,date,time,()=>({before:(b.extra||[])[0]?.at})));
 const choiceError=el('p',{class:'rough-cust-error',hidden:true}),preview=mailPeek();
 const why=reasonSwitch('customer',()=>sync()),fw=field('理由',why.node,292),asked=()=>why.value()==='customer';
 // Notify client? (Jobber asks it when a visit is rescheduled, https://help.getjobber.com/hc/en-us/articles/7924045219479-Visits ):
 // for a change to one of the customer's wished times, which is fixed at once. 知らせる at first. A time outside the wishes is
 // a proposal the customer says 「はい」 to, so its mail always goes; so does a change of the 定期's plan.
 const tell=sw(el('select',{'aria-label':'お客様へのお知らせ'},el('option',{value:'yes'},'知らせる'),el('option',{value:'no'},'知らせない'))),ftell=field('お客様へのお知らせ',tell,292,null,'・知らせる：「メールを表示」の文が届きます。\n・知らせない：メールを送りません。電話などで伝えてある時に選びます。\n\nどちらでも、予約日時の前のお知らせは、新しい日時で届きます。');
 const told=()=>tell.value==='yes';tell.addEventListener('change',()=>sync());
 const chosen=()=>{const r=[...pickers,otherPick].find(x=>x.checked);return !r?null:r===otherPick?'other':others[Number(r.value)];};
 const sync=()=>{
  const c=chosen();otherBox.hidden=c!=='other';choiceError.hidden=true;fd.setError('');ft.setError('');fw.hidden=future();ftell.hidden=!c||c==='other'||future();
  if(!c)return preview.put(null);
  if(future())return preview.put(mailWith(b,'plan-schedule',[],baseOf(b),{...values(b),...planOf(c).v},false));
  if(c==='other'){const at=date.value&&time.value?date.value+'T'+time.value:null;return preview.put(mailWith(b,asked()?'date-ask':'date-confirm',[],{...baseOf(b),offered:new Date(later(b)+MAIL_WAIT)},{...values(b),'提案した日時':at?when(at):'（選んだ日時）'},false));}
  preview.put(told()?mailWith(b,asked()?'date-moved':'date-change',[],{...baseOf(b),visit:new Date(c.at)},{...values(b,c.at),'変更前の日時':when(old)},false):null);
 };
 for(const x of [...pickers,otherPick,onlyThis,alsoAfter])x.addEventListener('change',sync);
 date.addEventListener('input',sync);time.addEventListener('input',sync);sync();
 // From 予約スケジュール (a dropped block): the place it was put is chosen already.
 if(preset){const k=others.findIndex(x=>x.at===preset);if(k>=0)pickers[k].checked=true;else{otherPick.checked=true;date.value=preset.slice(0,10);time.value=preset.slice(11,16);}sync();}
 const option=(input,main,sub,warn)=>el('label',{class:'rough-bk-changeopt'},input,el('span',{},el('strong',{text:main}),sub?el('small',{class:warn?'rough-bk-warn':'',text:sub}):null));
 roughDialog('日時を変更',mailForm(
  el('p',{class:'rough-bk-nowdate',text:'今の予約日時：'+when(old)}),fw,
  el('h3',{text:'変更先'}),
  // No other wish of the customer's: nothing to choose, only the date to fill in.
  el('div',{class:'rough-bk-changeopts'+(others.length?'':' is-one'),role:'radiogroup','aria-label':'変更先'},
   ...others.map((x,i)=>option(pickers[i],when(x.at),'お客様の第'+(b.slots.indexOf(x)+1)+'希望・'+'働ける人：'+(names=>names.length>2?names.slice(0,2).join('・')+' ほか'+(names.length-2)+'人':names.join('・')||'なし')(onShift(x.at)),!onShift(x.at).length)),
   option(otherPick,'お客様の希望にない日時',''),otherBox),
  choiceError,
  ...(canPlan?[el('h3',{text:'この後の予約'}),el('div',{class:'rough-bk-changeopts',role:'radiogroup','aria-label':'この後の予約'},option(onlyThis,'この予約だけ変える',''),option(alsoAfter,'この後の予約も、同じ曜日・時刻に変える',after.length?'日時が変わる予約：この予約と、この後の'+after.length+'件':''))]:[]),
  ftell),{width:334,left:preview.see,saveLabel:'変更',tip:'今の予約日時は、'+when(old)+'です。\n\n① 理由を選びます。メールの文が変わります。\n② 変更先を選びます。\n③ 「変更」を押します。\n\n届く文は、「メールを表示」で見られます。\n\n・お客様の希望の日時：すぐに、その日時で決まります。\n・希望にない日時：確認のメールが届きます。お客様が「はい」を押すと決まります。\n'+(canPlan?'・この後の予約も変える時：「はい」を待たずに変わり、お知らせのメールが届きます。\n':'')+'\n新しい日時に働けない担当は、割り当てが解除されます。\n\n'+WAIT_LINE,async onSave(){
  const c=chosen();
  if(!c){choiceError.textContent='変更先を選んでください。';choiceError.hidden=false;(pickers[0]||otherPick).focus();return '入力を確認してください。';}
  const wanted=target(c);if(wanted&&pastTime(wanted)){if(c==='other'){fd.setError(PAST);date.focus();}else{choiceError.textContent=PAST;choiceError.hidden=false;}return '入力を確認してください。';}
  const ok=()=>askTime(b,wanted,'日時を変更','このまま変更しますか？',0,true);
  if(future()){
   const bad=(msg,f)=>{if(c==='other'){fd.setError(msg);(f||date).focus();}else{choiceError.textContent=msg;choiceError.hidden=false;}return '入力を確認してください。';};
   if(c==='other'){fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');if(!date.value||!time.value){(date.value?time:date).focus();return '入力を確認してください。';}}
   const {a,d,v}=planOf(c);
   if(a<base.cut)return bad(md(base.cut)+'以降の日付にしてください。');
   if(prev&&a<=+new Date(prev.at))return bad('前の予約（'+when(prev.at)+'）より後の日時にしてください。');
   if(a===+new Date(old))return bad('今の予約日時と同じです。');
   if(!await askTimes(moving.map((x,i)=>[x,d[i]]),'日時を変更','このまま変更しますか？'))return false;
   applyPlan(b,redraw,{cut:Math.max(base.cut,day0(Math.min(+new Date(old),a))),a,every:s.every,moving,d,v},'この後の予約も含めて、定期の頻度・日時を変更しました');return;}
  // Added dates follow the first visit, so the first visit cannot move past them.
  const next=(b.extra||[])[0],to=c==='other'?(date.value&&time.value?date.value+'T'+time.value:null):c.at;
  if(next&&to&&to>=next.at){const msg='追加の日時（'+when(next.at)+'）より前の日時にしてください。';if(c==='other'){fd.setError(msg);date.focus();}else{choiceError.textContent=msg;choiceError.hidden=false;}return '入力を確認してください。';}
  if(c==='other'){
   fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
   const bad=!date.value?date:!time.value?time:null;if(bad){bad.focus();return '入力を確認してください。';}
   if(!await ok())return false;
   const mark=hold(b),at=date.value+'T'+time.value,t=later(b);note(b,'予約日時を '+when(old)+' から変えるため、'+when(at)+' を提案しました（'+why.text()+'）','','date','予約日時を '+when(old)+' から変えるため、'+when(at)+' を提案します（'+why.text()+'）');
   offPlan();b.at=at;b.status='offered';b.late=false;fitAssign(b);
   log(b,t,asked()?'date-ask':'date-confirm');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+when(at)+' をお客様に提案します');return;}
  if(!await ok())return false;
  const mark=hold(b),t=later(b);note(b,'予約日時を '+when(old)+' から '+when(c.at)+' に変更しました（'+why.text()+(told()?'':'・お客様には知らせていません')+'）','','date');offPlan();b.at=c.at;
  fitAssign(b);
  if(told())logWith(b,t,asked()?'date-moved':'date-change',[],{'変更前の日時':when(old)});redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：予約日時を '+when(c.at)+' に変更しました'+(told()?'':'（お客様には知らせていません）'));}});
}
// When the work needs another day (too much for one day, or it did not finish), the same booking gets
// another 予約日時: one booking number and one bill; the customer answers 「はい」 to the new date.
const payFirst=x=>x.add>0&&x.pay==='before';
// An added day is settled once the customer said 「はい」 and, when it is paid first, paid.
const settled=x=>x.ok&&!(payFirst(x)&&!x.paid);
const workDays=b=>[b.at,...(b.extra||[]).filter(x=>x.ok).map(x=>x.at)];
const PAY_LATER='作業の後に、まとめてお支払いください',PAY_FIRST='追加の日時の前に、お支払いのご案内をお送りします';
const extraVals=(x)=>({'追加の予約日時':x.at?when(x.at):'（選んだ日時）','追加の料金':x.add>0?money(x.add):'なし','追加の料金のお支払い':!(x.add>0)?'なし':x.pay==='before'?PAY_FIRST:PAY_LATER});
function addDate(b,redraw){
 const date=el('input',{type:'date',min:todayOf()}),time=el('input',{type:'time',step:'300'}),add=el('input',{type:'number',min:'0',step:'0.01',placeholder:'0'});
 const fd=field('日付',date,292),ft=field('時刻',time,292),fa=field('追加の料金（$'+inGst('・GST込み')+'）',add,292,null,'料金が増える時だけ、増える分を入れます。');
 const upfront=takesUpfront(),pays=sw(el('select',{'aria-label':'追加の料金の支払い'},[['before','追加の作業の前に支払う'],['after','作業の後に支払う']].map(([v,t])=>el('option',{value:v},t))));
 const payPart=upfront?field('追加の料金の支払い',pays,292):el('div',{});
 const preview=mailPeek();
 const now=()=>({at:date.value&&time.value?date.value+'T'+time.value:null,add:Number(add.value)||0,pay:upfront?pays.value:'after'});
 const sync=()=>{for(const f of [fd,ft,fa])f.setError('');const x=now();payPart.hidden=!(x.add>0);preview.put(mailWith(b,'date-add',[],baseOf(b),{...values(b),...extraVals(x)},false));};
 for(const x of [date,time,add,pays])x.addEventListener('input',sync);sync();
 roughDialog('日時を追加',mailForm(
  el('p',{class:'rough-bk-nowdate',text:'今の予約日時：'+[b.at,...(b.extra||[]).map(x=>x.at)].map(when).join('、')}),
  fd,ft,fa,payPart),{width:334,left:preview.see,quietOnTop:true,saveLabel:'送る',tip:'今の作業が、1日で終わらない時に使います。\n\n① 追加の日付と時刻を入れます。\n② 料金が増える時は、増える分の金額を入れます。\n③ 「送る」を押します。\n\nお客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。\nお客様が「はい」を押すと、その日時で確定します。'+(upfront?'\n「追加の作業の前に支払う」の時は、支払いも済むと決まります。':'')+'\n受付番号と請求は、1つのままです。\n\n'+WAIT_LINE,async onSave(){
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  const x=now(),v=Number(add.value);if(add.value&&!(v>=0))fa.setError('0以上の金額を入力してください。');
  const bad=!date.value?date:!time.value?time:add.value&&!(v>=0)?add:null;if(bad){bad.focus();return '入力を確認してください。';}
  if([b.at,...(b.extra||[]).map(y=>y.at)].includes(x.at)){fd.setError('この日時は、もう入っています。');date.focus();return '入力を確認してください。';}
  if(x.at<b.at){fd.setError('最初の予約日時（'+when(b.at)+'）より後の日時にしてください。');date.focus();return '入力を確認してください。';}
  if(pastTime(x.at)){fd.setError(PAST);date.focus();return '入力を確認してください。';}
  if(!await askTime(b,x.at,'日時を追加','このまま追加しますか？'))return false;
  const mark=hold(b);b.extra=[...(b.extra||[]),{...x,ok:false,staff:b.staff||''}].sort((y,z)=>y.at<z.at?-1:1);
  note(b,'予約日時 '+when(x.at)+' を追加しました'+(x.add>0?'（追加の料金 '+money(x.add)+'）':''),'','date');
  logWith(b,later(b),'date-add',[],extraVals(x));redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：予約日時 '+when(x.at)+' を追加しました');}});
}
async function dropExtra(b,x,redraw){
 const lines=['「'+when(x.at)+'」の追加の日時を本当に削除しますか？','削除すると復元できません。'];
 if(x.paid)lines.push('受け取った追加の料金 '+money(x.add)+' は、決済会社で元のカードに返金します。','決済会社への返金は、取り消せません。');
 if(x.ok)lines.push('お客様には、MSGで知らせてください。');
 if(!await confirmPopup('追加の日時を削除',lines))return;
 takeOff(b,x);
 redraw();toast('受付番号 '+b.no+'：追加の日時 '+when(x.at)+' を削除しました');
}
function takeOff(b,x){
 b.extra=b.extra.filter(y=>y!==x);settleDays(b);note(b,'追加の日時 '+when(x.at)+' を削除しました','warn','date');
 if(x.paid){const i=(b.pays||[]).findIndex(p=>p.extra===x.at);giveBack(b,x.add,'追加の料金の返金',i>=0?{pay:i,how:b.pays[i].how}:{card:true});}
}
function assignExtra(b,x,redraw){
 const who=staffSelect(b,x.at);who.firstChild.textContent='割り当てなし';
 who.value=canWork(x.staff,freeFor(b,x.at))?x.staff:'';
 roughDialog('スタッフを割り当て',mailForm(el('p',{class:'rough-bk-nowdate',text:'予約日時：'+when(x.at)}),field('割り当て',who,292)),{width:334,saveLabel:'保存',tip:'追加した日に行く人を決めます。\n\n① スタッフかチームを選びます。\n② 「保存」を押します。\n\nこの日の担当だけが変わります。\n選べるのは、その時間に働ける人と、全員がそろうチームだけです。\n出勤の時間は、「勤怠管理」のシフトで決めます。',async onSave(){
  if(!await askLeaving(b,who.value,x.staff))return false;
  const mark=hold(b);x.staff=who.value;note(b,when(x.at)+' の割り当てを '+(x.staff?whoLabel(x.staff):'なし')+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを保存しました');}});
}
// Staff, then the vehicle, in one window and in that order, so following the screen top to bottom leaves nothing out.
// Both must be chosen (the vehicle may be なし) before it saves; either can be changed later from the visit card.
// A one-person business: that person goes to every job, so they can always be chosen (the date's own warning was said before).
const soloName=()=>staffPeople()[0],canEnd=b=>statusOf(b)==='fixed'&&(!!b.staff||soloStaff());
// Who can be put on a job: the teams all of whose people are free for the whole of it, and the people free. 割り当て and 日時選択 read this one.
const takers=(b,at=b.at,hours=lengthOf(b))=>{const working=freeFor(b,at,hours);return {teams:Object.keys(TEAMS).filter(t=>canWork(t,working)),people:soloStaff()?[soloName()]:working.filter(p=>!teamOf(p))};};
const staffSelect=(b,at=b.at,hours=lengthOf(b))=>{const {teams,people}=takers(b,at,hours);
 return el('select',{'aria-label':'スタッフ'},el('option',{value:''},'選んでください'),
  teams.length?el('optgroup',{label:'チーム'},teams.map(t=>el('option',{value:t},whoLabel(t)+(lackNote(t,b,at)?' ⚠':'')))):null,
  people.length?el('optgroup',{label:'個人'},people.map(p=>el('option',{value:p},p+(lackNote(p,b,at)?' ⚠':'')))):null);};
// 資格による割り当て (設定 › 資格・許可証): a person without a valid licence the service needs is marked,
// not hidden (whether to forbid it is still to be decided).
// The list keeps only a ⚠ after the name (short on a phone and in English); the reason opens from the moving warning sign
// beside the chosen value (2026-12-12 本人). Vehicles are marked the same way from 車両の整備.
const slash=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
const lapseLine=(who,x,day)=>who+'：'+x.name+(x.due?'の期限が、作業の日（'+slash(day)+'）より前の'+slash(x.due)+'に切れています。':'が、登録されていません。');
const lackNote=(who,b,at)=>{const day=(at||'').slice(0,10),people=teamOf(who)||[who];
 const lines=people.flatMap(p=>lacksFor(p,b.service,day).map(x=>lapseLine(p,x,day)));
 return lines.length?lines.join('\n')+'\n\n'+(lines.some(t=>t.includes('登録されていません'))?'お持ちの時は、資格・車両で登録してください。':'更新済みの時は、資格・車両で期限を直してください。'):'';};
const carNote=(car,at)=>{const day=(at||'').slice(0,10),lines=vehicleLapsed(car,day).map(x=>lapseLine(car,x,day));
 return lines.length?lines.join('\n')+'\n\n更新済みの時は、資格・車両で期限を直してください。':'';};
// Like the staff, only the vehicles free for the whole of the job.
const carSelect=(b,hours=lengthOf(b))=>el('select',{'aria-label':'車両'},el('option',{value:''},'選んでください'),CARS.filter(c=>carFree(b,c,b.at,hours)).map(c=>el('option',{value:c},c+(b.at&&carNote(c,b.at)?' ⚠':''))),el('option',{value:'none'},'なし'));
// A warning sign that keeps pulsing beside a chosen person or vehicle that is out of date; its note opens on hover or tap.
const WARN_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 22.6 21H1.4Z" fill="#ffc107" stroke="#b26a00" stroke-width="1.4" stroke-linejoin="round"/><rect x="10.9" y="8.4" width="2.2" height="7" rx="1.1" fill="#d32f2f"/><circle cx="12" cy="18" r="1.3" fill="#d32f2f"/></svg>';
function warnSlot(select,noteOf){
 const slot=el('span',{class:'rough-warn-slot'});
 const paint=()=>{const note=select.value&&select.value!=='none'?noteOf(select.value):'';select.classList.toggle('is-warn',!!note);
  if(!note)return slot.replaceChildren();const mark=el('button',{type:'button',class:'rough-warn','aria-label':'注意：期限切れ'});mark.innerHTML=WARN_SVG;slot.replaceChildren(withTip(mark,note));};
 for(const t of ['change','rough-refill'])select.addEventListener(t,paint);paint();return {slot,paint};
}
function assign(b,redraw,preset){
 const first=!b.staff,len=lenSelect(lengthOf(b)),hours=()=>Number(len.value),none=el('p',{class:'root-setting-help'});
 const who=staffSelect(b);
 who.value=canWork(b.staff,freeFor(b))?b.staff:'';if(!b.staff&&b.pick?.staff&&canWork(b.pick.staff,freeFor(b)))who.value=b.pick.staff;
 if(preset!==undefined){if([...who.options].some(o=>o.value===preset))who.value=preset;else if(preset){who.value='';toast(preset+' は、この予約には選べません（勤務の時間・資格・ほかの予約を確かめてください）');}}
 // A longer job leaves fewer people free: the choices follow the length.
 const refill=()=>{const was=who.value;who.replaceChildren(...staffSelect(b,b.at,hours()).childNodes);who.value=[...who.options].some(o=>o.value===was)?was:'';none.textContent=who.options.length>1?'':'この予約日時に、所要時間の間ずっと働ける人がいません。';none.hidden=who.options.length>1;show();const wasCar=car.value;car.replaceChildren(...carSelect(b,hours()).childNodes);pickCar(wasCar);carWarn.paint();};
 const car=carSelect(b),pickCar=v=>{car.value=[...car.options].some(o=>o.value===v)?v:'';};
 pickCar(b.car||(first?b.pick?.car||'':'none'));
 const members=el('p',{class:'root-setting-help rough-bk-members'});
 const show=()=>{members.textContent=teamOf(who.value)?'メンバー：'+membersText(who.value):'';members.hidden=!teamOf(who.value);};
 who.addEventListener('change',show);show();
 const whoWarn=warnSlot(who,p=>lackNote(p,b,b.at)),carWarn=warnSlot(car,c=>carNote(c,b.at));
 const fWho=field('スタッフ',el('div',{class:'rough-warn-row'},who,whoWarn.slot),292),fCar=field('車両',el('div',{class:'rough-warn-row'},car,carWarn.slot),292);len.addEventListener('change',refill);refill();
 roughDialog('スタッフと車両を割り当て',mailForm(el('p',{class:'rough-bk-nowdate',text:'予約日時：'+when(b.at)}),
  field('所要時間の目安',len,292),fWho,members,none,fCar),
  {width:334,saveLabel:first?'確定':'保存',tip:(first?'今は、割り当てが未確定です。':'今の担当は、'+whoLabel(b.staff)+'です。')+'\n\n① 所要時間の目安を確かめます。\n② スタッフかチームを選びます。\n③ 車両を選びます。使わない時は「なし」です。\n④ 「'+(first?'確定':'保存')+'」を押します。\n\n予約スケジュールの、その人の所に入ります。\nお客様へのメールは送りません。\n\n選べるのは、その間ずっと働けて、ほかの予約がない人と、ほかの予約で使わない車両だけです。\n出勤の時間は、「勤怠管理」のシフトで決めます。',async onSave(){
  fWho.setError(who.value?'':'スタッフを選んでください。');fCar.setError(car.value?'':'車両を選んでください。');
  if(!who.value){who.focus();return '入力を確認してください。';}
  if(!car.value){car.focus();return '入力を確認してください。';}
  if(!first&&who.value===b.staff&&(car.value==='none'?'':car.value)===(b.car||'')&&hours()===lengthOf(b))return;
  if(!await askLeaving(b,who.value))return false;
  const mark=hold(b);b.staff=who.value;b.car=car.value==='none'?'':car.value;if(hours()!==lengthOf(b))b.len=hours();
  note(b,'割り当てを '+whoLabel(b.staff)+'・'+(b.car||'車両なし')+'（所要時間の目安 '+hoursText(lengthOf(b))+'）にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを'+(first?'確定':'保存')+'しました');}});
}
// Whoever is taken off a booking while on the way to it or at work on it: asked once more, wherever it is changed from. Their timer goes on, as
// in Jobber (it is theirs to stop), so it is said. to: who goes instead ('' none).
const leaving=(b,to,was=b.staff)=>!was?[]:(teamOf(was)||[was]).filter(n=>!goes(to,n)).map(n=>({n,x:personNow(n)})).filter(({x})=>x.coming===b||x.base===b);
function leavingText(b,to,was=b.staff){
 const list=leaving(b,to,was),names=l=>l.map(y=>y.n+'さん').join('・'),coming=list.filter(y=>y.x.coming===b),here=list.filter(y=>y.x.base===b),timed=here.filter(y=>y.x.run?.kind==='job'&&y.x.run.no===b.no),told=coming.length?toldOf(coming[0].x.way):null;
 return [coming.length?'今、'+names(coming)+'が移動中です。':'',coming.length?'お客様には、'+names(coming)+'の名前で連絡済みです'+(told?'（'+hm(told)+'ごろ到着）':'')+'。':'',here.length?'今、'+names(here)+'が作業中です。':'',timed.length?names(timed)+'のタイマーは、動いたままです。本人が止めるか、勤怠管理で直してください。':''].filter(Boolean);
}
const leavesText=(b,to,was=b.staff)=>(to?to+(teamOf(to)?'':'さん')+'に替えると、':'解除すると、')+leaving(b,to,was).map(y=>y.n+'さん').join('・')+'は担当から外れます。';
async function askLeaving(b,to,was=b.staff){return !leaving(b,to,was).length||confirmPopup('担当を変更',[...leavingText(b,to,was),leavesText(b,to,was)],{go:true});}
// Only the staff comes off: the date, the vehicle, the money and the papers stay. Not once the work began (its times, or the
// person at the site finished it), nor for one person alone, who is always the one going.
const canUnassign=b=>!!b.staff&&!soloStaff()&&['unpaid','fixed'].includes(statusOf(b))&&!b.fieldDone&&!dayDone(b,b.at)&&!laborOf(b).length;
async function unassign(b,redraw){
 if(!await confirmPopup('割り当てを解除',['割り当てを解除しますか？','スタッフ：'+whoLabel(b.staff),'「'+STATE.noWho+'」に戻ります。予約日時は変わりません。',...leavingText(b,'')],{go:true}))return;
 const mark=hold(b),was=b.staff;b.staff='';b.crewWas={staff:'',car:''};b.pick={car:b.car||'none'};
 note(b,'割り当て（'+whoLabel(was)+'）を解除し、'+STATE.noWho+'に戻しました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを解除しました');
}
// For 予約スケジュール, by the booking's number: false when it cannot come off (nobody assigned, or the work began).
export function unassignBooking(no,paint){const b=BOOKINGS.find(x=>x.no===no);if(!b||b.status==='cancelled'||!canUnassign(b))return false;unassign(b,()=>{keep();paint();});return true;}
function assignCar(b,redraw){
 const car=carSelect(b);car.value=!b.car?'none':[...car.options].some(o=>o.value===b.car)?b.car:'';const warn=warnSlot(car,c=>carNote(c,b.at)),fCar=field('車両',el('div',{class:'rough-warn-row'},car,warn.slot),292);
 roughDialog('車両',mailForm(el('p',{class:'rough-bk-nowdate',text:'予約日時：'+when(b.at)}),fCar),{width:334,saveLabel:'保存',tip:'この予約で使う車両を変えます。\n選べるのは、その時間に、ほかの予約で使わない車両だけです。',onSave(){
  fCar.setError(car.value?'':'車両を選んでください。');if(!car.value){car.focus();return '入力を確認してください。';}
  const next=car.value==='none'?'':car.value;if(next===(b.car||''))return;
  b.car=next;note(b,'車両を '+(b.car||'なし')+' にしました','','fixed');redraw();toast('受付番号 '+b.no+'：車両を保存しました');}});
}
// How it was paid, after what it was for: a way with its own （） is joined by ・, never two pairs of them.
const payHow=how=>/（/.test(how||'')?'・'+how:'（'+how+'）';
const METHODS=['カード（決済端末）','現金','銀行振込','その他'];
// The rest is taken on the spot (receipt) or asked for with an invoice and a payment link.
// An added date's fee: kept apart, so the booking's own payment marks (paid, overdue) stay as they are.
// A receipt after each payment made before the work (2026-12-12. Jobber: "Automatically email receipts to clients: ...your
// clients will be sent a confirmation email following a successful quote deposit or invoice payment."
// https://help.getjobber.com/en/articles/manage-your-jobber-payments-settings/ ). It is the record of that payment (領収書（前払い）,
// PR-受付番号, -2 for a second one), not a Tax invoice: the tax invoice is the receipt or the invoice after the work, which lists
// every payment (a buyer may ask for a tax invoice, ATO: within 28 days; ACL s.100: the proof of transaction after the supply).
// So it lowers no paper: a refund before the work still sends no paper, and 集計 reads it nowhere. Kept with the payment (p.rc).
// Not for a 定期 paid by the month (its month's receipt goes with the payment already).
const PAYRC_TIP='作業の前に受け取ったお支払いの領収書です。\nお支払いのたびに、お客様に自動で届きます。\n\nTax invoice（税の請求書）ではありません。\n作業の後に、すべてのお支払いを載せた領収書か請求書を送ります。\n\n発行者は、この書類を作った時の会社情報です。';
const payRcOf=(b,n)=>(b.pays||[]).find(p=>p.rc&&String(p.rc.n)===String(n));
function payReceipt(b){
 const p=[...(b.pays||[])].reverse().find(x=>!x.rc);if(!p||monthAhead(b)&&!p.extra)return;
 const rest=makePayRc(b,p,later(b));
 logWith(b,p.rc.t,'receipt-mail',['payrc@'+p.rc.n],{'作業の前':'あり','金額':money(p.sum),...(rest>0.004&&restAtWork(b)?{'残りの金額':money(rest)}:{})});
}
// The receipt of one payment p made at t (its copy kept on p.rc), value: the booking's amount then. → what is still to be paid after it.
function makePayRc(b,p,t,value=amount(b)){
 const n=(b.pays||[]).filter(x=>x.rc).length+1,made={...issue(t),billTo:b.billTo||null};
 const paid=round2((b.pays||[]).filter(x=>x.t<=p.t).reduce((m,x)=>m+x.sum,0)-(b.refunds||[]).filter(r=>r.t<=p.t).reduce((m,r)=>m+r.sum,0)),rest=round2(Math.max(0,value-paid));
 const to=made.billTo,what=p.label+'（'+(b.at?md(b.at)+'のご予約・':'')+b.service+'）';
 p.rc={n,t,issuer:made.issuer,page:{issuer:made.issuer,no:docNo(b,'payrc@'+n),date:ymd(t,made.issuer?.timezone),booking:b.no,name:b.name,company:to?.company,abn:to?.abn,address:addressOn(b,made),phone:b.phone,
  rows:[[what,'1',money(p.sum)]],subtotal:money(p.sum),total:money(p.sum),
  notes:['お支払い：'+ymd(gotAt(p))+'　'+p.label+'・'+p.how+'　'+money(p.sum),'ご予約の金額：'+money(value)+'（お支払い済み '+money(paid)+(rest>0.004?'・残り '+money(rest):'')+'）'],sign:null}};
 return rest;
}
function payExtra(b,x,how){b.pays=[...(b.pays||[]),{t:later(b),how,sum:x.add,label:'追加の料金（'+md(x.at)+'）',extra:x.at}];x.paid=true;}
// own: paid through the link (or the card) of the invoice for what was added, so it goes on that paper (spread). An earlier paper
// still waiting for its money leaves the booking 未精算.
function settle(b,how,sum,label,own=false,more={}){const paper=own?b.docs?.invoice?.base?.t:null;b.pays=[...(b.pays||[]),{t:later(b),how,sum,label,...more,...(paper!=null?{paper}:{})}];b.paid=paper==null||left(b)<=0.004;b.overdue=false;b.failed=false;}
// Money asked before the work. The first payment of 1か月ごと・全額前払い is that month's bill: the visit keeps its own
// share, the month keeps the whole.
function payUpfront(b,how,more={}){
 settleOptions(b);
 if(monthAhead(b)&&visitN(b)===1){const k=planKey(b),f=firstMonth(b),t=later(b);const due=toldDue(b,'pay');seriesOf(b).bills[k]={t,count:f.count,sum:f.sum,paid:t,how,items:plain(itemsOf(b)),...(due!=null?{due}:{}),...more};settle(b,how,amount(b),'定期（'+monthName(k)+'分）',false,more);monthReceipt(b,k,t,[b]);return f.sum;}
 // Nothing left to ask: no line of $0.00.
 const sum=owedFirst(b);if(sum>0.004)settle(b,how,sum,payLabel(b),false,more);return sum;
}
// The month's receipt, made when the month is paid (Jobber mails a receipt after each payment, an automatic one too).
// Its mail goes on the visits it pays (後払い・一部入金), or on the visit at hand (全額前払い: the month's visits may not be made yet).
function monthReceipt(b,k,t,to){
 const x=seriesOf(b).bills[k],was=x.rcPrev||[],m=x.rc&&docMail(b,'monthrc'),n=nextMonthRev(b,k,'monthrc');
 if(x.rc)x.rcPrev=[...was,{...x.rc,end:{t,how:'replaced',why:'お支払いを受け取り、作り直しました'},sentAt:m?sentAt(m):null}];
 x.rc={...issue(t,k),...revPart(n)};const owed=monthOwed(x);
 for(const y of to)logWith(y,t,'month-receipt',['monthrc@'+k],{'請求の月':monthName(k),'予約の回数':x.count+'回','金額':money(round2(monthLines(b,k).total-owed)),...(owed>0.004?{'残りの金額':money(owed)}:{})});
}
// A receipt after each payment (Jobber; ACL s.100: a proof of transaction of $75 or more is given without being asked).
// A receipt made before is kept as 領収書（前の版）.
// The mail says what its receipt says (a cancellation fee's receipt, its fee): the total and, for a part, the rest.
// A payment that went on a paper kept under a newer one (its own was taken off the record): that paper's receipt is made again.
function sendReceipt(b,extra={},addTo=null){
 const t=later(b),at=(b.pays||[]).length-1,on=papersOf(b),gotIt=on.filter(s=>s.pays.some(x=>x.i===at)),again=gotIt.filter(s=>s.kept).map(s=>remakeKept(b,s.made,'お支払いを受け取り、作り直しました',t)).filter(Boolean);
 if(again.length&&!gotIt.some(s=>!s.kept)){const owed=Math.max(0,left(b));logWith(b,t,'receipt-mail',again,{'金額':money(b.pays[at].sum),...(owed>0.004?{'残りの金額':money(owed)}:{})});return;}
 if(b.docs?.receipt)keepPrev(b,'receipt','replaced','お支払いを受け取り、作り直しました',t);
 const n=nextRev(b,'receipt');const base=addTo||b.docs?.receipt?.base||b.docs?.invoice?.base;b.docs={...b.docs,receipt:{...issue(t),billTo:b.billTo||null,...revPart(n),...(base?{base}:{})}};
 const owed=receiptOwed(b);logWith(b,t,'receipt-mail',['receipt',...again],{'金額':again.length?money(b.pays[at].sum):docData(b,'receipt',docValue(b,'receipt')).total,...(owed>0.004?{'残りの金額':money(owed)}:{}),...extra});
}
// The day a refund counts in the figures (仕様書「確定分だけ」): a card's, the day the payment company said it was done (null while it is on
// its way); any other, the day it was given back. What can still be given back is less from the moment it is asked (b.refunded).
export const backAt=r=>r.sent?r.done??null:r.t;
// A card refund (決済リンク・自動の引き落とし) is asked of the payment company at once (2026-12-12 本人「返金に関しては即時でOK」):
// it cannot be taken back (Jobber: Once issued, a refund can't be canceled), and only the customer's mail waits. sent: when it
// was asked; done: when the company said it was done (本番: its webhook), which mails 返金完了のお知らせ.
function giveBack(b,v,label,extra={}){const t=later(b),{card,...rest}=extra,sent=byCompany(rest.how)||card;
 b.refunded=round2((b.refunded||0)+v);b.refunds=[...(b.refunds||[]),{t,sum:v,label,...rest,...(sent?{sent:t}:{})}];
 const stage=b.status==='done'?'take':'pay';note(b,money(v)+' を返金しました'+(label==='返金'?'':'（'+label+'）'),'refund',stage);
 if(sent)b.events.push({t,text:'決済会社に返金を頼みました。完了の知らせが届いたら、お客様に「'+mailLabel('refund-done')+'」を送ります',kind:'',stage});}
// A box the customer signs in with a finger (or the mouse). Kept as a picture (PNG) only in
// this page; in production the server keeps it with the booking and puts it in the PDF.
function signPad(){
 const c=el('canvas',{class:'rough-sign-pad',width:'520',height:'150',role:'img','aria-label':'サインを書く欄'}),ctx=c.getContext('2d'),box=el('div',{class:'rough-sign-box'});
 let drawing=false,used=false,last=null;
 ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#1a1a1a';
 const pos=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
 c.addEventListener('pointerdown',e=>{drawing=true;last=pos(e);c.setPointerCapture(e.pointerId);e.preventDefault();});
 c.addEventListener('pointermove',e=>{if(!drawing)return;const p=pos(e);ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...p);ctx.stroke();last=p;if(!used){used=true;box.classList.add('is-used');}});
 const stop=()=>{drawing=false;};c.addEventListener('pointerup',stop);c.addEventListener('pointercancel',stop);
 const clear=()=>{ctx.clearRect(0,0,c.width,c.height);used=false;box.classList.remove('is-used');};
 box.append(c,el('span',{class:'rough-sign-hint','aria-hidden':'true',text:'ここにサインしてください'}),button('書き直す',clear,{class:'rough-side rough-sign-clear'}));
 return {node:box,used:()=>used,image:()=>c.toDataURL('image/png')};
}
// The screen the staff hands to the customer on site (their phone or tablet).
// It shows only this booking: no other customers, no admin menus.
// The customer sees every line of the 明細 (Australian Consumer Law s.101: an itemised bill on request).
function customerCheck(b,v,rest,done,list=linesOf(b)){
 const pad=signPad(),signError=el('p',{class:'rough-cust-error',hidden:true});
 pad.node.addEventListener('pointerdown',()=>{signError.hidden=true;});
 const c=companySnapshot(),name=el('input',{type:'text',maxlength:'60',autocomplete:'off','aria-label':'お名前'}),ok=el('input',{type:'checkbox'});
 const fn=field('お名前',name,292),agree=el('label',{class:'rough-cust-agree'},ok,el('span',{text:'作業の内容と金額を確認しました'})),agreeError=el('p',{class:'rough-cust-error',hidden:true});
 const row=(k,x,strong)=>el('div',{class:'rough-cust-row'+(strong?' is-total':'')},el('span',{text:k}),el('strong',{text:x}));
 const node=roughDialog('作業内容のご確認',el('div',{class:'rough-cust'},
  el('p',{class:'rough-cust-company',text:c.name}),
  el('p',{class:'rough-cust-lead',text:'作業が完了しました。\n内容と金額をご確認のうえ、お名前の入力とサインをお願いします。'}),
  el('div',{class:'rough-cust-table'},row('受付番号',b.no),row('作業日',workDays(b).map(when).join('、')),row('作業の場所',b.address),...discountLast(list).map(x=>row(x.name+(x.qty!==1?' × '+x.qty:''),money(lineSum(x)))),row('金額'+inGst('（GST込み）'),money(v)),
   heldNow(b)>0.004?row('お支払い済み',money(heldNow(b))):null,rest>0?row('お支払いいただく金額',money(rest),true):rest<0?row(monthAfter(b)?'次のご請求から差し引く金額':'ご返金する金額',money(-rest),true):row('お支払いいただく金額','ありません（お支払い済み）',true)),
  fn,el('div',{class:'rough-cust-signfield'},el('span',{class:'rough-cust-signlabel',text:'サイン'}),pad.node,signError),agree,agreeError,
  el('p',{class:'rough-cust-note',text:monthAfter(b)&&rest>0?'今回の代金は、毎月の請求日に、その月の分とまとめてご請求します。':monthly(b)&&Math.abs(rest)<0.005?'今回の代金は、毎月のお支払いでいただいています。':'このあと、'+(rest>0?'お支払いの方法をスタッフがご案内します。':'領収書をメールでお送りします。')})),{width:560,quietOnTop:true,saveLabel:'確認しました',onSave(){
  const x=name.value.trim();fn.setError('');agreeError.hidden=true;signError.hidden=true;
  if(!x){fn.setError('お名前を入力してください。');name.focus();return '入力を確認してください。';}
  if(!pad.used()){signError.textContent='サインをお願いします。';signError.hidden=false;return '入力を確認してください。';}
  if(!ok.checked){agreeError.textContent='内容と金額を確認したら、チェックを入れてください。';agreeError.hidden=false;ok.focus();return '入力を確認してください。';}
  done({name:x,img:pad.image()});}});
 node.classList.add('rough-cust-dialog');
 setTimeout(()=>name.focus());
}
// then: the same 作業を完了, asked for again once the list is filled in from here.
async function askMissing(b,r,then){
 const miss=missingOf(b);
 if(await confirmPopup('チェックリストが未記入です',['必須の項目が '+miss.length+' 件、まだ埋まっていません。','埋めてから、作業を完了します。'],{ok:'記入する',extra:el('ul',{class:'rough-confirm-list'},...miss.slice(0,4).map(x=>el('li',{text:x.label+'（'+x.list+'）'})),miss.length>4?el('li',{text:'ほか '+(miss.length-4)+' 件'}):null),left:button('戻る',e=>e.currentTarget.closest('dialog').close())}))checklistDialog(b,r,{missing:true,then});
}
// 到着 and 作業を完了 stand on the way to the money (2026-12-26 本人): 予約フォーム opens the next time from them, so one not pressed is
// typed here before the work can be closed. me: the person who presses 作業を完了 at the place, asked only of the days they go; '': the
// office, asked for every day and for the end too. A day somebody has arrived on is not asked again. Of work not come to its day yet, today.
const daySpan=(b,at)=>{const [y,m,d]=at.slice(0,10).split('-').map(Number),from=+new Date(y,m-1,d),start=isAnytime(at)?null:+new Date(at),night=start!=null&&start+lengthOf(b)*36e5>from+864e5;return {day:at.slice(0,10),from,to:from+(night?1.5:1)*864e5,start,night};};
// The added dates settled and not completed, which the office's 作業を完了 asks about.
const openDates=b=>(b.extra||[]).filter(x=>settled(x)&&!dayDone(b,x.at)&&x.at!==endedAt(b)).sort((p,q)=>p.at.localeCompare(q.at));
// The date a person (or anyone) is on: of the dates not completed, today's begun last, then today's next, then one left behind, then the next.
const curVisit=(b,me='')=>{const now=clockMs(NOW),open=workVisits(b).filter(v=>!dayDone(b,v.at)&&(!me||goes(v.staff,me))),here=open.filter(v=>{const d=daySpan(b,v.at);return d.from<=now&&now<d.to;}),begun=l=>l.filter(v=>+new Date(v.at)<=now).at(-1);
 return begun(here)||here[0]||begun(open)||open[0]||null;};
// off: the dates about to be taken off, not asked for.
function timesDue(b,me='',end=false,off=[]){
 const today=dayOfT(clockMs(NOW)),who=[[b.at,b.staff||(soloStaff()?soloName():'')],...(b.extra||[]).filter(x=>x.ok).map(x=>[x.at,extraWho(b,x)])].filter(([at,w])=>!dayDone(b,at)&&(!me||teamOf(w)?.includes(me)||w===me)&&!off.some(y=>y.at===at));
 if(!who.length)return [];
 const past=[...new Map(who.filter(([at])=>at.slice(0,10)<=today).sort((p,q)=>q[0].localeCompare(p[0])).map(x=>[x[0].slice(0,10),x])).values()].reverse(),days=(past.length?past:[[today+(who[0]?.[0]||b.at).slice(10),who[0]?.[1]||b.staff]]).map(([at,w])=>({...daySpan(b,at),who:w}));
 const came=d=>(b.arrived||[]).filter(x=>x.t>=d.from&&x.t<d.to).map(x=>x.t).sort((p,q)=>p-q)[0]??null;
 return [...days.filter(d=>came(d)==null).map(d=>({...d,kind:'from'})),...(end&&!b.fieldDone?[{...days.at(-1),kind:'to',came:came(days.at(-1))}]:[])];
}
function typeTimes(b,me,end,next,off=[]){
 const list=timesDue(b,me,end,off),now=stepNow(b),today=dayOfT(now),many=new Set(list.map(x=>x.day)).size>1;
 const rows=list.map(x=>{const at=x.start==null?null:Math.min(now,x.kind==='from'?x.start:(x.came??x.start)+lengthOf(b)*36e5),input=el('input',{type:'time',value:at==null?'':pad(new Date(at).getHours())+':'+pad(new Date(at).getMinutes())});
  const name=x.kind==='from'?'到着した時刻':'終わった時刻';
  return {...x,input,box:field(name+(many||x.day!==today?'（'+md(x.from)+'）':''),input,292),read(){if(!input.value)return null;const [h,m]=input.value.split(':').map(Number),t=new Date(x.from).setHours(h,m,0,0);return x.night&&t<x.start-432e5?t+864e5:t;}};});
 const pairs=[];for(let i=0;i<rows.length;i+=2)pairs.push(halfRow(...rows.slice(i,i+2).map(x=>x.box)));
 const both=list.some(x=>x.kind==='from')&&list.some(x=>x.kind==='to'),name=both?'到着と終わりの時刻を入力':list[0].kind==='from'?'到着した時刻を入力':'終わった時刻を入力';
 roughDialog(name,rows.length>1?el('div',{class:'rough-form'},...pairs):mailForm(rows[0].box),{width:rows.length>1?640:334,saveLabel:'次へ',tip:(both?'「到着」と「作業を完了」が、まだ押されていません。\n実際に着いた時刻と、終わった時刻を入れます。':list[0].kind==='from'?'「到着」が、まだ押されていません。\n実際に着いた時刻を入れます。':'現場の「作業を完了」が、まだ押されていません。\n実際に終わった時刻を入れます。')+'\n「次へ」を押すと、作業を完了に進みます。',onSave(){
  for(const x of rows)x.box.setError('');let bad=null;const out=rows.map(x=>({...x,t:x.read()}));
  for(const x of out){const came=out.find(y=>y.kind==='from'&&y.day===x.day)?.t??x.came,over=x.kind==='from'&&b.fieldDone&&x.t>b.fieldDone.t;
   const say=x.t==null?'時刻を入力してください。':x.t>now?'今より後の時刻です。':over?'作業を完了した時刻より後です。':x.kind==='to'&&came!=null&&x.t<came?'到着より前の時刻です。':'';
   if(say){x.box.setError(say);bad||=x;}}
  if(bad){bad.box.querySelector('input:not([type=time])')?.focus();return '入力を確認してください。';}
  setTimeout(()=>next(out));}});
}
// Kept as the buttons keep them, with who typed them; 勤怠 and the timers are not touched. Called after hold(), so 元に戻す takes them back.
function putTimes(b,times,me){
 if(!times?.length)return;const by=USER||'管理者',from=times.filter(x=>x.kind==='from'),to=times.find(x=>x.kind==='to'),say=x=>md(x.t)+' '+hm(x.t);
 if(from.length)b.arrived=[...(b.arrived||[]),...from.flatMap(x=>(me?[me]:teamOf(x.who)||[x.who||b.staff||by]).map(who=>({who,t:x.t,by})))];
 if(to)b.fieldDone={t:to.t,by,typed:true,at:workVisits(b).at(-1)?.at};
 note(b,by+' が、'+[from.length?'到着した時刻（'+from.map(say).join('・')+'）':'',to?'終わった時刻（'+say(to)+'）':''].filter(Boolean).join('と')+'を入力しました','','fixed');
}
// The dates left when the office closes the work, as Jobber's Close job: those up to today are asked to be completed (done, and the button
// forgotten), those from tomorrow to be taken off; or all of them are taken off. next(off): the dates to take off.
const dateWho=x=>when(x.at)+(soloStaff()?'':'　'+(x.staff?whoLabel(x.staff):STATE.noWho));
const paidOf=list=>round2(list.filter(x=>x.paid).reduce((n,x)=>n+x.add,0));
const backLines=v=>v>0.004?['受け取った追加の料金 '+money(v)+' は、決済会社で元のカードに返金します。','決済会社への返金は、取り消せません。']:[];
async function askDates(b,next){
 const list=openDates(b),today=dayOfT(clockMs(NOW)),coming=list.filter(x=>x.at.slice(0,10)>today);
 if(!list.length)return next([]);
 // Jobber: Close job with incomplete visits? / Complete 1 past visit, remove 18 future visits / Remove 19 incomplete visits.
 const past=list.length-coming.length,title='完了していない作業があります',removed=gone=>(gone===coming?'今後の作業':coming.length?'完了していない作業':'過去の作業')+gone.length+'件を削除',closing=gone=>removed(gone)+'して、この予約の作業を完了しますか？';
 if(!past){
  if(await confirmPopup(title,[closing(coming),...backLines(paidOf(list)),'お客様には、MSGで知らせてください。'],{extra:el('ul',{class:'rough-confirm-list'},...list.map(x=>el('li',{text:dateWho(x)})))}))next(list);
  return;
 }
 const name='rough-close-'+b.no,opt=(value,text,checked)=>{const node=el('input',{type:'radio',name,value,checked});node.addEventListener('change',()=>draw());return {node,row:el('label',{class:'rough-check'},node,el('span',{text}))};};
 const done=opt('done','過去の作業'+past+'件を完了に'+(coming.length?'し、'+removed(coming):'')+'する',true),all=opt('off',removed(list)+'する',false);
 const off=()=>all.node.checked?list:coming,rows=el('ul',{style:'list-style:none;margin:16px 0 0;padding:0;font-size:13px'}),back=el('p',{class:'rough-bk-nowdate',style:'margin:8px 0 0'});
 function draw(){const gone=off(),v=paidOf(gone);rows.replaceChildren(...list.map(x=>el('li',{style:'display:flex;justify-content:space-between;gap:16px;padding:9px 0;line-height:20px;border-top:1px solid #e5e7eb'},el('span',{text:dateWho(x)}),el('strong',{text:gone.includes(x)?'削除':'完了'}))));back.textContent='返金：'+money(v);back.hidden=!(v>0.004);}
 draw();
 roughDialog(title,fromLeft(el('div',{class:'rough-form'},el('p',{style:'margin:0 0 12px',text:'この予約の作業を完了しますか？'}),el('div',{role:'radiogroup','aria-label':title},done.row,all.row),rows,back)),{width:480,saveLabel:'次へ',tip:'「作業を完了」が、まだ押されていない日時です。\n今日の分は、過去の作業に数えます。\n\n・完了：作業をした日です。追加の料金は、合計に残ります。\n・削除：作業をしない日です。受け取った追加の料金は、返金します。\n\n削除した時は、お客様にMSGで知らせてください。',async onSave(){
  const gone=off(),v=paidOf(gone);
  if(v>0.004&&!await confirmPopup(title,[closing(gone),...backLines(v)],{extra:el('ul',{class:'rough-confirm-list'},...gone.map(x=>el('li',{text:dateWho(x)})))}))return false;
  setTimeout(()=>next(gone));}});
}
async function finish(b,redraw){
 // A required question left empty stops the work from ending (Housecall Pro: required items must be completed before the job
 // can be finished; Jobber asks to go back to the checklist). The window to fill it in opens from here.
 if(missingOf(b).length)return askMissing(b,redraw,()=>finish(b,redraw));
 const watch=moneyWatch(b,redraw);
 askDates(b,off=>timesDue(b,'',true,off).length?typeTimes(b,'',true,t=>closeWork(b,redraw,off,t,watch),off):closeWork(b,redraw,off,null,watch));
}
// Nothing is changed before every question is answered. The dates are then taken off; closing the window without completing brings them
// back, unless their money has gone back to the customer.
async function closeWork(b,redraw,off,times,seen){
 const open=(b.extra||[]).filter(x=>!settled(x));
 if(open.length&&!await confirmPopup('作業を完了',['未確定の追加の日時があります（'+open.map(x=>when(x.at)).join('、')+'）。','作業を完了すると、この日時は取り消されます。よろしいですか？']))return;
 // A visit with nobody assigned can be completed (Jobber), but never unseen: one question, and 「いいえ」 goes back to assign.
 const bare=soloStaff()?[]:(b.extra||[]).filter(x=>!x.staff&&!open.includes(x)&&!off.includes(x));
 if(bare.length&&!await confirmPopup('作業を完了',['スタッフの割り当てが未確定の追加の日時があります（'+bare.map(x=>when(x.at)).join('、')+'）。','このまま作業を完了しますか？'],{go:true}))return;
 if(seen.moved())return seen.tell();
 let cut=null;
 if(open.length||off.length){
  settleUndo();const was=snapOf(b),series=isRec(b)?structuredClone(seriesOf(b)):null,paid=paidOf(off);
  if(open.length){b.extra=b.extra.filter(settled);note(b,'作業の完了に合わせて、未確定の追加の日時（'+open.map(x=>when(x.at)).join('、')+'）を取り消しました','warn','date');}
  for(const x of off)takeOff(b,x);
  if(paid)redraw();else cut={was,series,now:snapOf(b)};
 }
 const more=extraLines(b),ed=itemsEditor(b,itemsOf(b),{extras:more,onChange:()=>sync()}),lines=()=>[...ed.list(),...more];
 const f=field('明細（$'+inGst('・GST込み')+'）',ed.node,600,el('p',{class:'root-setting-help',text:(b.quote!=null?'見積書の金額：':b.byHand?'予約の金額：':'予約フォームの金額：')+money(b.quote??b.price)+(extraSum(b)?' ＋ 追加の料金：'+money(extraSum(b)):'')}),'作業や金額が変わった時に、行を足したり直したりします。\n合計が、この予約の金額になります。\n請求書と領収書にも、この明細が載ります。');
 // The customer's check: confirmed on the staff's device, or not present (AI案).
 let check=null;const watch=moneyWatch(b,redraw);
 const checkBox=el('div',{class:'rough-bk-check'}),checkError=el('p',{class:'rough-cust-error',hidden:true});
 // A customer billed monthly is not asked about payment here; the visit goes into the month's bill (as in Jobber).
 const way=el('select',{'aria-label':'残りの受け取り'},...(monthAfter(b)?[el('option',{value:'month'},'毎月の請求でまとめて受け取る')]:[...(autoAfter(b)?[el('option',{value:'auto'},'ご登録のカードから自動で引き落とす')]:[]),el('option',{value:'here'},'その場で受け取った'),el('option',{value:'later'},'その場で受け取らなかった（請求書と決済リンクをメールで送る）'),...(monthAhead(b)&&b.paid?[]:[el('option',{value:'hold'},'後で請求する')])]));
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));
 const back=el('select',{'aria-label':'差額の返金'},el('option',{value:'now'},'今すぐ差額を返金する'),el('option',{value:'later'},'あとで返金する（「対応が必要」に残ります）'));
 const fw=field(taken(b)>0?'残りの受け取り':'支払いの受け取り',way,600),fh=field('受け取り方法',how,292),fb=field('差額の返金',back,600,null,'・今すぐ返金：カードの分は、すぐに決済会社へ頼みます。取り消せません。\n・あとで返金：「対応が必要」に残ります。\n\n現金や振込の分は、お客様にお返ししてから選びます。');
 const sum=el('div',{class:'rough-bk-settle'}),doc=el('div',{class:'rough-preview-slot'}),mail=mailPeek(),docTitle=el('h3');
 // 1か月ごと・全額前払い, paid with its month: the month's receipt stays. More work gets a paper of its own for what was added;
 // less gives the difference back with an adjustment note on the month's receipt (U16 of the table). The month never had the added
 // dates: their price is what was added, asked for now or paid ahead by its own link.
 const paper=monthAhead(b)&&b.paid?monthPaper(b):null,prepaid=!!paper,base0=paper?{...paidBase(b,paper),sum:workSum(b),taxed:taxableSum(itemsOf(b)),items:plain(itemsOf(b))}:null,ahead=round2((b.extra||[]).filter(x=>x.paid).reduce((n,x)=>n+x.add,0)),back0=base0?round2(base0.sum-(heldNow(b)-ahead)):0,base=back0>0.004?{...base0,again:back0}:base0,LESS='作業の内容が変わったため',lessNow=()=>back.value==='now';
 const docOf=kind=>kind==='auto'?'invoice':kind==='less'?'adjust@'+((b.adjusts||[]).length+1):kind;
 const plan=()=>{const v=itemsTotal(lines()),rest=round2(v-taken(b)+(b.refunded||0));return {v,rest,kind:monthAfter(b)?v>0.004||taken(b)>0.004?'month':'paidmonth':prepaid&&rest<-0.004?'less':rest>0&&way.value==='later'?'invoice':rest>0&&way.value==='hold'?'hold':rest>0&&way.value==='auto'?'auto':monthly(b)&&Math.abs(rest)<0.005&&!(ahead>0.004&&base0&&v>base0.sum+0.004)||!(v>0.004)&&!(b.pays||[]).length?'paidmonth':'receipt'};};
 const drawCheck=()=>{
  const ask=label=>button([icon('mobile-alt'),' '+label],()=>{const {v,rest}=plan();if(ed.check())return;if(v<0){f.setError('合計がマイナスです。値引きを直してください。');return;}const list=lines();customerCheck(b,v,rest,({name,img})=>{check={name,img,v,key:linesKey(list),t:later(b)};drawCheck();sync();},list);},{class:check?'rough-link-button':'primary'});
  checkError.hidden=true;
  checkBox.replaceChildren(...(check?.name?[el('p',{class:'rough-bk-checked'},icon('check-circle'),' '+check.name+' 様が、内容と金額（'+money(check.v)+'）を確認し、サインしました'),check.img?el('img',{class:'rough-bk-signimg',src:check.img,alt:check.name+' 様のサイン'}):null,ask('もう一度確認してもらう')]
   :check?.absent?[el('p',{class:'rough-bk-checked is-absent rough-pre',text:'立ち会いなし'}),ask('お客様に確認してもらう')]
   :[el('div',{class:'rough-bk-checkacts'},ask('お客様に確認してもらう'),button('お客様が立ち会っていない',()=>{check={absent:true};drawCheck();sync();},{class:'rough-link-button'}))]),checkError);};
 const sync=()=>{f.setError('');const {v,rest,kind}=plan();
  // A changed amount needs a new check.
  if(check?.name&&(check.v!==v||check.key!==linesKey(lines()))){check=null;drawCheck();checkError.textContent='明細を変えたため、もう一度お客様に確認してもらってください。';checkError.hidden=false;}
  sum.replaceChildren(...(taken(b)>0?[el('span',{text:'受け取り済み：'+money(taken(b)-(b.refunded||0))+'（'+[...new Set((b.pays||[]).map(payName))].join('・')+'）'}),el('strong',{text:rest>=0?'残り：'+money(rest):'受け取り済みの方が '+money(-rest)+' 多い（'+(kind==='month'?'次の請求から引く':'差額を返金')+'）'})]:[el('strong',{text:(kind==='month'?'この回の代金：':'受け取る金額：')+money(v)})]));
  fw.hidden=rest<=0||monthAfter(b);fh.hidden=rest<=0||monthAfter(b)||way.value!=='here';fb.hidden=rest>=0||monthAfter(b);
  const pays=kind==='receipt'&&rest>0?[...(b.pays||[]),{t:later(b),how:how.value,sum:rest,label:AFTER_WORK}]:b.pays;
  const refunds=rest<0&&back.value==='now'?[...(b.refunds||[]),{t:later(b),sum:-rest,label:'差額の返金'}]:b.refunds;
  const sign=check?.name||(check?.absent?'立ち会いなし（お客様の確認なし）':'');
  const none=()=>el('p',{class:'root-setting-help',text:'—'});
  if(['month','paidmonth','hold'].includes(kind)||kind==='less'&&!lessNow()){docTitle.textContent='書類';doc.replaceChildren(none());mail.put(null);return;}
  if(kind==='less'){const note=gstIncluded(paper.made.issuer||companySnapshot())?noteFor(b,{...paper,sum:round2(-rest+unlowered(b,plan().v))},LESS,later(b)):null,k=note?docOf(kind):paper.k;
   docTitle.textContent=note?'作られる調整書（PDF）':'書類';doc.replaceChildren(note?fitPage(bookingDocument('adjust',adjustData(b,note))):none());
   mail.put(mailWith(b,'refund-mail',[k],baseOf(b),{...values(b),'返金の金額':money(-rest),'返金の理由':LESS,'添付の書類':note?'調整書':'領収書'},false,'',[fileName(b,k)]));return;}
  const fit=base?fitBase(base,v,lines()):null;
  if(kind==='auto'){docTitle.textContent='作られる請求書（PDF）';doc.replaceChildren(fitPage(docPage(b,'invoice',round2(v-(fit?.sum||0)),{made:null,base:fit,items:ed.list(),pays,refunds,sign,signImg:check?.img||'',auto:true})));mail.put(null);return;}
  docTitle.textContent='作られる'+DOC_NAMES[kind]+'（PDF）';
  doc.replaceChildren(fitPage(docPage(b,kind,round2(v-(fit?.sum||0)),{made:null,base:fit,items:ed.list(),pays,refunds,sign,signImg:check?.img||''})));
  // The 作業の報告 goes with this mail when there is something for the customer in it.
  const rep=reportHas(b)&&!reportMails(b).length?['report']:[];
  mail.put(mailWith(b,kind+'-mail',[kind,...rep],baseOf(b),{...values(b),'金額':money(round2(v-(fit?.sum||0)+againOf({base:fit}))),'請求金額':money(Math.max(0,rest)),...(rest<-0.004&&kind==='receipt'?{'金額':money(heldNow(b))}:{}),...(rest<0&&back.value==='now'?{'返金の金額':money(-rest)}:{})},false,'',[fileName(b,kind,null),...rep.map(k=>fileName(b,k))]));};
 for(const x of [way,how,back])x.addEventListener('change',sync);drawCheck();sync();
 // Schedule new visit (Jobber): the work goes on another day, so the booking is not ended; this window goes once the date is added.
 const more1=button('日時を追加',()=>addDate(b,()=>{win.close();redraw();}));
 const win=roughDialog('作業を完了',el('div',{class:'rough-docsplit'},fromLeft(el('div',{class:'rough-form rough-docsplit-main'},
  f,sum,el('h3',{},'お客様の確認',infoTip('① 「お客様に確認してもらう」を押し、端末をお客様に渡します。\n② お客様が、内容と金額を確かめて、お名前を入れます。\n\nお客様がその場にいない時は、「お客様が立ち会っていない」を押します。\n確認の後に明細を変えた時は、もう一度確認してもらいます。','お客様の確認の説明')),checkBox,fw,fh,fb)),
  el('aside',{class:'rough-docsplit-doc'},docTitle,zoomable(doc,()=>fileName(b,docOf(plan().kind),null)))),{width:DOCSPLIT_WIDTH,saveLabel:'完了',left:off.length?mail.see:[more1,mail.see],tip:(taken(b)-(b.refunded||0)>0.004?'今は、'+money(round2(taken(b)-(b.refunded||0)))+'を受け取り済みです。':'今は、お金をまだ受け取っていません。')+'\n\n① 明細を、実際の作業に合わせます。\n② お客様に、内容と金額を確認してもらいます。\n'+(monthAfter(b)?'③ 「完了」を押し、金額を確かめて「はい」を押します。\n\n1か月ごとの請求のお客様です。\nこの回の代金は、その月の分とまとめて請求します。\n今は、メールを送りません。'
   :'③ 残りや差額がある時は、受け取り方か返金を選びます。\n④ 「完了」を押し、金額を確かめて「はい」を押します。\n\n'+(monthAhead(b)?'1か月ごとの前払いのお客様です。\nこの回の代金は、前の月に受け取っています。\n・金額が同じ時：書類もメールも作りません。\n・増えた時：増えた分の領収書か請求書が届きます。\n・減った時：返金した分の書類が届きます。'
   :'お客様に、メールが届きます。届く文は、「メールを表示」で見られます。\n・その場で受け取った時：領収書\n・受け取らなかった時：請求書と決済リンク\n・後で請求する時：届きません。精算のカードの「請求書を送る」から送ります。'+(autoAfter(b)?'\n・自動で引き落とす時：引き落としの後に、領収書':'')+(taken(b)>0?'\n・残りがない時：領収書':''))+(monthAhead(b)?'':'\n\n'+WAIT_LINE)+(taken(b)>0?'\nカードに差額を返金した時は、戻せません。':''))+(off.length?'':'\n\n作業がまだ続く時は、左下の「日時を追加」を押します。作業は、まだ完了しません。'),async onSave(){
  if(watch.moved())return watch.tell();
  const {v,rest,kind}=plan(),bad=ed.check();if(bad)return bad;
  if(v<0){f.setError('合計がマイナスです。値引きを直してください。');return '入力を確認してください。';}
  if(!check){checkError.textContent='お客様に確認してもらってください。\n立ち会っていない時は、「お客様が立ち会っていない」を選びます。';checkError.hidden=false;checkBox.querySelector('button')?.focus();return '入力を確認してください。';}
  // One more ask before the work is closed: closing starts the invoice or receipt (2026-12-12 本人).
  const next=kind==='month'?rest<-0.004?'多く受け取った '+money(-rest)+' は、次の請求から引きます。':'代金は、毎月の請求でまとめて受け取ります。':kind==='less'?lessNow()?'お客様に「'+mailLabel('refund-mail')+'」のメールが届きます。':'お客様にはメールを送りません。':kind==='hold'?'請求書は、まだ送りません。':kind==='paidmonth'?'お客様にはメールを送りません。':kind==='auto'?'残りは、ご登録のカードから引き落とします。':'お客様に「'+mailLabel(kind+'-mail')+'」のメールが届きます。';
  // 今すぐ差額を返金する from a card payment is asked of the payment company at once: the step can no longer be taken back.
  const from=rest<0&&kind!=='month'&&back.value==='now'?backFrom(b,-rest):null,card=!!from?.card;
  if(!await confirmPopup('作業を完了',['本当に作業を完了しますか？',...(b.at&&!pastTime(b.at)?['予約日時は '+when(b.at)+' です。']:[]),totalWord()+'：'+money(v),...(rest>0&&kind==='receipt'?['受け取り：'+how.value+'で '+money(rest)]:[]),...(card?['差額 '+money(-rest)+' を、決済会社で元のカードに返金します。','決済会社への返金は、取り消せません。']:[]),next],{go:!card}))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b);if(cut&&same(snapOf(b),cut.now))mark.was=cut.was;cut=null;if(!b.staff&&soloStaff()){b.staff=soloName();delete b.pick;}putTimes(b,times,'');keepPlanItems(b);b.items=ed.list();b.final=v;b.signed=check.name||'';b.signImg=check.img||'';b.absent=!!check.absent;b.checkForms=formsOf(b);packClose(b);b.status='done';b.crewDone=b.staff?[...(teamOf(b.staff)||[b.staff])]:[];b.report=reportHas(b)?{t:later(b),page:reportData(b)}:null;
  note(b,'作業を完了しました（合計 '+money(v)+'）。'+(check.name?'お客様が内容と金額を確認しました（'+check.name+'）':'お客様は立ち会っていません'),'done','done');
  if(kind==='month'){b.paid=false;note(b,rest<-0.004?'多く受け取った '+money(-rest)+' は、次の請求から引きます':'この予約の代金（'+money(rest)+'）は、毎月の請求でまとめて受け取ります','','take');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました（代金は毎月の請求でまとめて受け取ります）');return;}
  if(kind==='paidmonth'){b.paid=true;squareMonth(b,LESS,later(b));redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました');return;}
  if(kind==='less'){b.paid=true;
   if(from){const {card:c,...on}=from,gap=unlowered(b);giveBack(b,-rest,'差額の返金',{...on,card:c});const t=later(b),k=refundPaper(b,{...paper,sum:round2(-rest+gap)},LESS,t);b.refunds.at(-1).paper=paperRef(b,k);if(gap>0.004)b.refunds.at(-1).gap=gap;
    logWith(b,t,'refund-mail',[k],{'返金の金額':money(-rest),'返金の理由':LESS,'添付の書類':k.startsWith('adjust@')?'調整書':'領収書'});}
   redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました',card);return;}
  const own=base?lowerBase(b,base,LESS,later(b)):null,add=own?{base:own}:{};
  if(kind==='auto'){b.paid=false;b.charging=true;b.docs={...b.docs,invoice:{...newInvoice(b,later(b)),...add,auto:true}};note(b,'残り（'+money(rest)+'）を、ご登録のカードから自動で引き落とします','','take');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました（残りはご登録のカードから自動で引き落とします）');return;}
  // Close job and invoice later (Jobber): nothing is made or mailed; 「請求書を送る」 and 受け取り未記録 wait on the booking.
  if(kind==='hold'){b.paid=false;b.unbilled=true;note(b,'残り（'+money(rest)+'）は、後で請求します。請求書はまだ送っていません','','take');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました（請求書はまだ送っていません）');return;}
  if(kind==='invoice'){b.paid=false;b.docs={...b.docs,invoice:{...newInvoice(b,later(b)),...add}};logWith(b,later(b),'invoice-mail',['invoice'],base?{'金額':money(rest)}:{});redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました');return;}
  if(rest>0){settle(b,how.value,rest,AFTER_WORK);note(b,how.value+'で '+money(rest)+' を受け取りました','paid','take');}else b.paid=true;
  const held=heldNow(b);if(from){const {card:c,...on}=from;giveBack(b,-rest,'差額の返金',{...on,card:c});}
  sendReceipt(b,{...(rest<-0.004?{'金額':money(held)}:{}),...(from?{'返金の金額':money(-rest)}:{})},own);redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を完了しました',card);}});
 if(cut)win.addEventListener('close',()=>{if(cut&&same(snapOf(b),cut.now))restore(b,cut.was,cut.series);},{once:true});
}
// 1か月ごと（後払い・一部入金）: money is taken on the month's bill, not on one visit, as Jobber records a payment on the
// invoice. A finished visit not billed yet has nothing to take.
const openMonth=b=>{const k=monthAfter(b)?b.docs?.month?.key:monthAhead(b)&&visitN(b)>1&&b.at?planKey(b):null,x=k&&seriesOf(b).bills[k];return x&&!x.paid&&!x.bad?k:null;};
const recordable=b=>!b.paid&&!b.bad&&!b.voided&&!b.charging&&!(monthAfter(b)&&statusOf(b)==='done'&&!openMonth(b)&&!addBase(b));
// 受け取った日 and メモ of a payment recorded by hand (Jobber: Collect payment asks the method, the transaction date, the details and the
// amount). p: the payment being put right. read(): {gotOn, memo} to keep, or null with the words under the day.
function gotFields(b,p=null){
 const today=companyDay(later(b)),was=p?companyDay(gotAt(p)):today,same=p?companyDay(p.t):today;
 const day=el('input',{type:'date',value:was,max:today}),memo=el('input',{type:'text',maxlength:'200'}),fd=field('受け取った日',day,292),fm=field('メモ',memo,600);memo.value=p?.memo||'';
 return {day,memo,fd,fm,changed:()=>day.value!==was||memo.value.trim()!==(p?.memo||''),read(){
  fd.setError('');const bad=!day.value?'日付を入力してください。':day.value>today?'今日までの日付にしてください。':'';if(bad){fd.setError(bad);day.focus();return null;}
  const text=memo.value.trim();return {...(day.value!==same?{gotOn:companyNoon(day.value)}:{}),...(text?{memo:text}:{})};}};
}
const GOT_TIP='メモは、社内の人だけが見られます。お客様には見えません。',gotSay=m=>m.gotOn!=null?'（受け取った日：'+dayMd(m.gotOn)+'）':'';
const halfRow=(...f)=>el('div',{class:'root-setting-row'},...f,f.length<2?el('div',{class:'root-setting-field',style:'--field-width:292px','aria-hidden':'true'}):null);
// Money moves while a window is open (a customer pays by the link meanwhile): what it showed is read again as 記録・はい・確定 is pressed.
// Not the same: nothing is done, and what came first and what is left now are said. k: a month's bill. also: the other bookings it is for.
// back: the window gives money back, so what can still be given back is said instead of the rest.
const moneyStands=b=>{const s=isRec(b)?seriesOf(b):null;return [b.status,b.checked||0,b.fee||0,b.final??null,b.paid,!!b.charging,!!b.bad,!!b.voided,(b.pays||[]).map(p=>[p.t,p.how,p.sum]),(b.refunds||[]).map(r=>[r.t,r.sum]),
 s?Object.entries(s.bills||{}).map(([k,x])=>[k,x.sum,x.paid,!!x.bad,x.refunded||0,billPays(x).length]):0];};
function moneyWatch(b,r,{k='',also=[],back=null}={}){
 const all=()=>JSON.stringify([b,...also].map(moneyStands)),was=all(),list=[b,...also.filter(y=>y!==b)],bill=()=>seriesOf(b)?.bills?.[k];
 const ins=()=>k?billPays(bill()):list.flatMap(y=>y.pays||[]),outs=()=>k?bill().refunds||[]:list.flatMap(y=>y.refunds||[]),had=new Set(ins().map(p=>p.t+p.how)),gave=outs().length;
 // The first payment of 全額前払い・1か月ごと is the whole month's, and only this visit's part of it is on the booking: the month's is said.
 const paidIn=p=>!k&&monthAhead(b)&&visitN(b)===1&&(b.pays||[]).includes(p)?monthPay(b,p)?.sum??p.sum:p.sum;
 return {moved:()=>all()!==was,async tell(){
  const came=ins().filter(p=>!had.has(p.t+p.how)),gone=outs().slice(gave),left1=y=>statusOf(y)==='unpaid'?owedFirst(y):Math.max(0,left(y));
  await confirmPopup(came.length?'お支払いを受け取り済みです':gone.length?'返金済みです':'金額が変わりました',[...came.map(p=>p.how+'で '+money(paidIn(p))+' を、先に受け取りました。'),...gone.map(x=>money(x.sum)+' を、先に返金しました。'),
   back?'返金できる残りの金額：'+money(Math.max(0,back())):'残りの金額：'+money(k?billRest(bill()):round2(list.reduce((n,y)=>n+left1(y),0))),'今の操作は、行っていません。'],{ok:'閉じる'});r?.();}};
}
function recordMonth(b,k,redraw){
 const watch=moneyWatch(b,redraw,{k});
 const s=seriesOf(b),x=s.bills[k],ahead=monthAhead(b),sum=billRest(x),how=el('select',{'aria-label':'受け取り方法'},METHODS.map(m=>el('option',{value:m},m)));
 const input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(sum),value:String(sum)}),fa=field('受け取った金額（$）',input,292),g=gotFields(b);
 roughDialog('支払いの受け取りを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'残りの金額：'+money(sum)+'（'+monthName(k)+'分の請求・'+x.count+'回分）'}),halfRow(field('受け取り方法',how,292),fa),halfRow(g.fd),g.fm),{saveLabel:'記録',tip:'今は、'+monthName(k)+'分の'+money(sum)+'が残っています。\n\n① 受け取り方法を選びます。\n② 受け取った金額を入れます。一部だけでも記録できます。\n③ 受け取った日を確かめます。\n④ 「記録」を押します。\n\n'+GOT_TIP+'\n\nお客様に、'+monthName(k)+'分の領収書がメールで届きます。\n・全額の時：'+monthName(k)+'分の予約が、まとめて精算済みになります。\n・一部の時：古い予約から順に、お金を充てます。\n\n決済リンクで払われた分は、自動で記録されます。\n\n'+WAIT_LINE,onSave(){
  if(watch.moved())return watch.tell();
  const v=round2(Number(input.value));fa.setError('');
  if(!input.value||!(v>0)){fa.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(v>sum+0.004){fa.setError(money(sum)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  const more=g.read();if(!more)return '入力を確認してください。';
  const group=seriesBookings(s.id).filter(y=>y!==b&&monthOf(y)===k);for(const y of group)release(y);
  const mark=hold(b);mark.others=group.map(y=>[y,snapOf(y)]);mark.whole=true;
  const t=later(b),some=v<sum-0.004,to=billTake(s,k,t,how.value,v,more),told=[...new Set([b,...(ahead?[]:to)])];
  for(const y of new Set([b,...to]))note(y,how.value+'で'+monthName(k)+'分の請求（'+money(v)+'）を受け取りました'+(some?'（'+monthName(k)+'分の残り '+money(billRest(x))+'）':'')+gotSay(more),'paid',y.status==='done'?'take':'pay');
  const n=new Map(told.map(y=>[y,(y.mails||[]).length]));monthReceipt(b,k,t,told);
  for(const y of told)if(y!==b)for(const m of y.mails.slice(n.get(y)))if(!m.off){m.wait=true;m.from='take';}
  redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+monthName(k)+'分の受け取りを記録しました');}});
}
// The window a payment is recorded in by hand. b: the booking it is of; none for a bill of the system before (請求・入金管理's CSV).
// part: a part of the sum can be taken. take(how, sum, {gotOn, memo}) keeps it.
export function takeWindow({b={},sum,label,part=true,tip,take,watch=null}){
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));
 const input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(sum),value:String(sum)}),fa=field('受け取った金額（$）',input,292),g=gotFields(b);
 roughDialog('支払いの受け取りを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:(part?'残りの金額：':'受け取る金額：')+money(sum)+'（'+label+'）'}),halfRow(field('受け取り方法',how,292),part?fa:g.fd),part?halfRow(g.fd):null,g.fm),{saveLabel:'記録',tip,onSave(){
  if(watch?.moved())return watch.tell();
  const v=part?round2(Number(input.value)):sum;fa.setError('');
  if(part&&(!input.value||!(v>0))){fa.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(part&&v>sum+0.004){fa.setError(money(sum)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  const more=g.read();if(!more)return '入力を確認してください。';
  take(how.value,v,more);}});
}
// Money taken outside the payment link (card terminal, cash, bank transfer).
function record(b,redraw){
 const mk=openMonth(b);if(mk)return recordMonth(b,mk,redraw);
 const s=b.status==='cancelled'?'cancelled':statusOf(b),sum=s==='unpaid'?(monthAhead(b)&&visitN(b)===1?firstMonth(b).sum:owedFirst(b)):left(b),label=s==='unpaid'?(monthAhead(b)?'定期（'+monthName(planKey(b))+'分）':payLabel(b)):s==='cancelled'?'キャンセル料':AFTER_WORK;
 // After the work the rest can be taken in parts (Jobber: the amount starts at the balance and can be lowered).
 const part=s==='done'||s==='cancelled';
 if(!(sum>0.004))return;
 takeWindow({b,sum,label,part,watch:moneyWatch(b,redraw),tip:'今は、'+money(sum)+'をまだ受け取っていません。\n\n① 受け取り方法を選びます。\n'+(part?'② 受け取った金額を入れます。一部だけでも記録できます。\n③ ':'② ')+'受け取った日を確かめます。\n'+(part?'④ ':'③ ')+'「記録」を押します。\n\n'+GOT_TIP+'\n\n'+(part?'お客様に、領収書がメールで届きます。\n・全額の時：支払いが「精算済み」になります。\n・一部の時：残りの金額も領収書に載り、「未精算」のままです。':s==='unpaid'?'予約が確定し、お客様に確定のお知らせと領収書がメールで届きます。':'お客様に、領収書がメールで届きます。')+'\n\n決済リンクで払われた分は、自動で記録されます。\nここで、カードからお金を引き落とすことはありません。\n\n'+WAIT_LINE,take(how,v,more){
  const mark=hold(b),some=v<sum-0.004;
  if(s==='unpaid')payUpfront(b,how,more);else if(some)b.pays=[...(b.pays||[]),{t:later(b),how:how,sum:v,label,...more}];else settle(b,how,v,label,false,more);
  note(b,how+'で '+money(v)+' を受け取りました'+(some?'（残り '+money(left(b))+'）':'')+gotSay(more),'paid',s==='done'?'take':'pay');
  if(b.status==='unpaid'){b.status='fixed';log(b,later(b),'booking-fixed');payReceipt(b);}else if(part)sendReceipt(b);
  redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+how+'での受け取りを記録しました');}});
}
// ---- 保存したカード (Jobber: the customer ticks Keep on file when paying; the business charges it later with Collect Payment,
// choosing the saved card, then Charge). Any customer may agree to keep a card, a one-time one too (2026-12-12 本人); it is charged
// only when the vendor presses 保存したカードで請求. Automatic charges stay for a 定期 whose customer agreed to them (agree()).
// The payment company keeps the card; the sample keeps its brand, last 4 digits and the consent on the booking it was given on
// (b.card), and the customer's card is the latest one not taken off (off).
const SAMPLE_CARD={brand:'Visa',last4:'4242'};
const CARD_CONSENT='このカードを決済会社に保存し、今後のお支払いに使うことに同意します。保存したカードからのお支払いは、その都度、事業所が金額を確かめてから行います。';
export const cardName=c=>c.brand+'（末尾 '+c.last4+'）';
// The customer's card on file, for 予約一覧 and 顧客名簿 (顧客ID): {brand, last4, t (agreed), text (the consent), no} or null.
export const cardOnFile=id=>BOOKINGS.filter(b=>b.id===id&&b.card&&!b.card.off).map(b=>({...b.card,no:b.no})).sort((x,y)=>y.t-x.t)[0]||null;
// 顧客名簿 (Jobber: delete from the client's Payment methods): takes the customer's card off. by: who did it.
export function forgetCard(id,by){for(const b of BOOKINGS)if(b.id===id&&b.card&&!b.card.off){b.card={...b.card,off:{t:NOW,by}};note(b,by+'が、保存したカード（'+cardName(b.card)+'）を外しました','',b.status==='done'?'take':'pay');}keep();}
// The samples' saved cards (above): the consent kept from the booking's page, and a fee the vendor asked for when checking.
function sampleCard(x){
 x.card={...x.cardSample,t:x.cardAt,text:CARD_CONSENT};
 x.events.push({t:x.cardAt,text:'お客様が、ご予約の内容のページからカード（'+cardName(x.card)+'）を保存しました（次から、事業所が押した時だけ使います）',kind:'',stage:x.status==='done'?'take':'pay'});
 if(x.status==='cancelled'&&x.checked&&x.fee){const t=x.checked;x.docs.invoice=newInvoice(x,t);
  x.events.push({t,text:'お客様のキャンセルを確定しました（理由：'+x.cancelWhy+'）。キャンセル料は '+money(x.fee)+' です',kind:'warn',stage:'cancel'});
  x.mails.push({...sent('booking-cancel',t),vals:{'予約日時':when(x.at),'キャンセル料':money(x.fee),'キャンセル料の扱い':'invoice'}},{...sent('invoice-mail',t),files:['invoice'],vals:{'請求金額':money(x.fee)}});}
}
const keepCard=(b,t=later(b))=>{b.card={...SAMPLE_CARD,t,text:CARD_CONSENT};note(b,'お客様が、カード（'+cardName(b.card)+'）の保存に同意しました（次から、事業所が押した時だけ使います）','',b.status==='done'?'take':'pay');};
// What the saved card can pay now: the payment before the work, the rest after it, or a cancellation fee. Not a booking a
// 定期 charges on its own, nor a month's bill.
function cardDue(b){
 if(!cardOnFile(b.id)||b.charging||b.bad||b.voided||autoAfter(b)||!ownBill(b)||autoAhead(b))return null;
 if(b.status==='cancelled')return left(b)>0.004?{sum:round2(left(b)),label:'キャンセル料',stage:takeStage(b)}:null;
 const s=statusOf(b);if(!recordable(b))return null;
 if(s==='unpaid')return owedFirst(b)>0.004?{sum:owedFirst(b),label:payLabel(b),stage:'pay'}:null;
 return s==='done'&&askNow(b)>0.004?{sum:askNow(b),label:AFTER_WORK,stage:'take'}:null;
}
const CHARGE_TIP='お客様が保存に同意したカードで、お金を受け取ります。\n\n① 金額とカードを確かめます。\n② 「はい」を押します。\n\nすぐにカードから引き落とします。取り消せません。\nお客様には、領収書が10分後にメールで届きます。\n\n間違えた時は、「返金」で元のカードに返します。';
const CHARGE_FAIL_TIP='カード会社が、支払いを断りました。\nお金は動いていません。お客様にも知らせていません。\n\n次のどれかで受け取ります。\n・別のカード：お客様に連絡し、メールの決済リンクから払ってもらいます。\n・現金や振込：受け取った後に「受け取りを記録」を押します。\n・同じカード：お客様がカードを直した後に、もう一度請求します。\n\nカードは、保存したままです。';
// The last try on the saved card that failed, while nothing came in after it and money is still owed (Jobber: the invoice's
// banner that the payment was unsuccessful).
const cardFailOf=b=>{const x=(b.cardFails||[]).at(-1);return x&&left(b)>0.004&&!(b.pays||[]).some(p=>p.t>=x.t)?x:null;};
const cardFailLine=b=>{const x=cardFailOf(b);return x?el('p',{class:'rough-bk-cardfail',text:'！ '+fmt(x.t)+'、保存したカードで '+money(x.sum)+' を請求できませんでした（'+x.why+'）'}):null;};
async function chargeCard(b,r){
 const c=cardOnFile(b.id),due=cardDue(b);if(!c||!due)return;const watch=moneyWatch(b,r);
 if(!await confirmPopup('保存したカードで請求',['金額：'+money(due.sum)+'（'+due.label+'）','カード：'+cardName(c),'決済会社に、すぐに請求します。取り消せません。'],{tip:CHARGE_TIP}))return;
 if(watch.moved())return watch.tell();
 // A card the card company declines (Jobber: the payment is not made, the invoice stays as it was and the business collects
 // another way). Nothing is received; the try is kept on the booking and its history, and the card stays saved.
 if(c.fail){const t=later(b);b.cardFails=[...(b.cardFails||[]),{t,sum:due.sum,label:due.label,card:cardName(c),why:c.fail}];
  note(b,'保存したカード（'+cardName(c)+'）で '+money(due.sum)+' を請求しましたが、できませんでした（'+c.fail+'）','warn',due.stage);r();
  await confirmPopup('請求できませんでした',['保存したカード（'+cardName(c)+'）で、'+money(due.sum)+' を請求できませんでした。','理由：'+c.fail,'お金は動いていません。'],{ok:'閉じる',tip:CHARGE_FAIL_TIP});return;}
 const mark=hold(b),pre=b.status==='unpaid';
 if(pre)payUpfront(b,'保存したカード');else settle(b,'保存したカード',due.sum,due.label,b.status==='done');
 note(b,'保存したカード（'+cardName(c)+'）で '+money(due.sum)+' を引き落としました','paid',due.stage);
 if(pre){b.status='fixed';log(b,later(b),'booking-fixed');payReceipt(b);}else sendReceipt(b);
 r();offerUndo(mark,r,'受付番号 '+b.no+'：保存したカードで請求しました',true);
}
const chargeAct=(b,r)=>cardDue(b)?{text:'保存したカードで請求',fn:()=>chargeCard(b,r)}:null;
// A cancellation fee is kept from the money received; only the rest can be given back.
const refundable=b=>round2(taken(b)-(b.refunded||0)-(b.status==='cancelled'?b.fee||0:0));
// Money still to be given back: after the work, what came in over the final amount (「あとで返金する」); for a cancelled
// booking, what was kept over the fee. Such a booking is paid (精算済み) but not closed until it is given back. A cancel the
// customer made owes nothing back until the vendor checks it (the fee is not decided yet).
// A 定期's money taken ahead for visits that will not happen (全額前払い・1か月ごと: 行わない予約の分) is owed back on its
// last booking (the one 対応が必要 names), so 顧客名簿 and 請求 show it until it is given back.
const creditDue=b=>{const over=Math.max(0,round2(heldNow(b)-amount(b)));
 if(!(over>0.004)||!monthAfter(b)||b.docs?.month||b.docs?.invoice||liveRc(b))return over;
 const s=seriesOf(b),list=seriesBookings(s.id);if(!s.ended||list.some(x=>x.at&&!['done','cancelled'].includes(x.status)))return 0;
 return Math.max(0,round2(over-list.filter(x=>x!==b&&x.status==='done'&&!x.paid&&monthAfter(x)&&!x.docs?.month).reduce((n,x)=>n+left(x),0)));};
export const owedBack=b=>round2((b.status==='done'?creditDue(b):b.status==='cancelled'&&!asked(b)?Math.max(0,refundable(b)):0)+planBack(b));
const seriesLast=id=>seriesBookings(id).filter(x=>x.status!=='cancelled').at(-1)||seriesBookings(id).at(-1);
// The booking's own money to give back, without the 定期's (that one is its own item, given back from the 定期).
const ownBack=b=>round2(owedBack(b)-planBack(b));
const planBack=b=>{const s=seriesOf(b);return s&&seriesLast(s.id)===b?round2(Object.keys(s.bills||{}).reduce((n,k)=>n+unusedOf(s,k),0)):0;};
// A payment recorded by hand (card terminal, cash, bank transfer) can be edited or deleted later, as in Jobber; one taken
// through the payment link or the automatic payment cannot (Jobber: refund it instead). The 1か月分 payments stay with
// their month, and a booking that has had money given back keeps its payments as they are.
const handPay=(b,p)=>METHODS.includes(p.how)&&!p.label.startsWith('定期（')&&!p.moved&&b.status!=='cancelled';
// A paper already sent keeps the payments it was made with.
function keepIssued(b){for(const k of ['invoice','receipt'])if(b.docs?.[k]&&!b.docs[k].pays)b.docs[k]={...b.docs[k],pays:structuredClone(b.pays||[]),refunds:structuredClone(b.refunds||[])};}
function editPay(b,p,r){
 const watch=moneyWatch(b,r);
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));how.value=p.how;
 const g=gotFields(b,p);
 // A payment after the work may be part of the rest: its amount can be put right, up to the rest.
 const most=round2(p.sum+Math.max(0,left(b))),own=p.label===AFTER_WORK,input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(most),value:String(p.sum)}),fa=field('金額（$）',input,292);
 roughDialog('受け取りの記録を編集',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label('内容',p.label),own?null:label('金額',money(p.sum))),
  halfRow(field('受け取り方法',how,292),own?fa:g.fd),own?halfRow(g.fd):null,g.fm),{saveLabel:'保存',tip:'今の記録は、'+dayMd(gotAt(p))+'・'+p.how+'・'+money(p.sum)+'です。\n\n① 間違っている所を直します。\n② 「保存」を押します。\n\n支払いの記録と、集計レポートの数字が変わります。\nお客様へのメールは送りません。送った書類も変わりません。\n\n'+GOT_TIP+(own?b.docs?.receipt&&!b.docs.receipt.undone?'\n\n金額を直すと、領収書を作り直します。\n前の領収書は、「前の版」として残ります。\n送る時は、書類の「…」の「お客様に送る」を押します。':'':'\n\n金額は、請求した金額のまま変わりません。'),onSave(){
  if(watch.moved())return watch.tell();
  fa.setError('');const v=own?round2(Number(input.value)):p.sum;
  if(own&&(!input.value||!(v>0))){fa.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(own&&v>most+0.004){fa.setError(money(most)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  const more=g.read();if(!more)return '入力を確認してください。';
  if(how.value===p.how&&!g.changed()&&Math.abs(v-p.sum)<0.005){g.fd.setError('変更がありません。');g.day.focus();return '入力を確認してください。';}
  const mark=hold(b),{gotOn,memo,...rest}=p,now={...rest,...more,how:how.value,sum:v,edits:[...(p.edits||[]),{t:later(b),prev:{how:p.how,t:p.t,sum:p.sum,...gotMore(p)}}]};keepIssued(b);
  if(how.value!==p.how||gotAt(now)!==gotAt(p)||Math.abs(v-p.sum)>0.004)Object.assign(now,{fee:undefined,payoutId:undefined,payoutDate:undefined});
  b.pays=b.pays.map(x=>x===p?now:x);if(own)b.paid=left(b)<=0.004;
  const again=own&&Math.abs(v-p.sum)>0.004&&b.docs?.receipt&&!b.docs.receipt.undone;
  if(again){const n=nextRev(b,'receipt'),{base}=b.docs.receipt;keepPrev(b,'receipt','replaced','受け取りの記録を直し、作り直しました',later(b));b.docs={...b.docs,receipt:{...issue(later(b)),billTo:b.billTo||null,rev:n,...(base?{base}:{})}};}
  note(b,'受け取りの記録（'+p.label+'）を直しました：'+p.how+'・'+dayMd(gotAt(p))+(own?'・'+money(p.sum):'')+' → '+how.value+'・'+dayMd(gotAt(now))+(own?'・'+money(v):''),'',b.status==='done'?'take':'pay');
  r();offerUndo(mark,r,'受付番号 '+b.no+'：受け取りの記録を直しました');}});
}
// Deleting a payment taken before the work puts the booking back to waiting for it (the money fixes the date); after the
// work, the booking is 未精算 again. The customer gets no mail (Jobber sends none on a deleted payment).
async function deletePay(b,p,r){
 const watch=moneyWatch(b,r);
 const back=!p.extra&&b.status==='fixed'&&pre(b);
 if(!await confirmPopup('受け取りの記録を削除',['「'+p.label+'」の受け取りの記録（'+p.how+'・'+money(p.sum)+'）を、本当に削除しますか？',back?'予約は「'+STATE.unpaid+'」に戻ります。':'支払いは「未精算」に戻ります。','お客様へのメールは送りません。']))return;
 if(watch.moved())return watch.tell();
 const mark=hold(b);keepIssued(b);b.pays=b.pays.filter(x=>x!==p);b.paysDeleted=[...(b.paysDeleted||[]),{t:later(b),prev:structuredClone(p)}];
 if(p.extra){const x=(b.extra||[]).find(x=>x.at===p.extra);if(x)x.paid=false;}
 else{b.paid=false;if(back)b.status='unpaid';}
 note(b,'受け取りの記録（'+p.label+'・'+p.how+'・'+money(p.sum)+'）を削除しました','warn',b.status==='done'?'take':'pay');
 r();offerUndo(mark,r,'受付番号 '+b.no+'：受け取りの記録を削除しました');
}
// ---- 請求書を直す・無効にする・送り直す (Jobber: Invoice Basics; a sent invoice is edited and sent again, a wrong one is
// made void, a right one that is not paid is closed as bad debt). A paper once sent is not changed: 直す makes a new
// invoice with the next number and a new payment link, and the old one stays listed as 無効. The company billed (請求先の
// 会社名・ABN, ATO: a tax invoice of $1,000 or more names the buyer or its ABN) goes on the papers made from then on.
const newInvoice=(b,t)=>{const terms=termsOf(b);return {...issue(t),due:termsDue(t,terms),terms,billTo:b.billTo||null,...revPart(nextRev(b,'invoice'))};};
const docMail=(b,k)=>{const mk=monthKeyOf(b);return k==='monthrc'?seriesBookings(b.series).flatMap(x=>x.mails||[]).filter(m=>m.files?.includes('monthrc@'+mk)).sort((x,y)=>x.t-y.t).at(-1):[...(b.mails||[])].reverse().find(m=>m.files?.includes(k));};
// What the paper was when it was taken back, kept as it was sent.
// The papers taken back that a booking's mails may carry: its own, and the month receipts of its 定期 made again (kept on the
// month's bill, as the month's receipt is mailed with more than one visit).
const prevPapers=b=>[...(b.prev||[]),...Object.entries(seriesOf(b)?.bills||{}).flatMap(([k,x])=>(x.rcPrev||[]).map(p=>({...p,k:'monthrc@'+k})))];
// A paper already taken down (取りやめ: the fee undone by 予約を再開) stays so when the next paper takes its place:
// it is not a version the new one replaced.
// The day a paper was first made: one made again (直して送る, or for a payment or a refund) keeps the day of the sale for 集計レポート's
// 請求した日. Voided and billed anew, or a cancelled booking's fee, is another sale and starts from its own day.
export function firstMade(b,k,made){
 const same=(b.prev||[]).filter(p=>p.k===k&&(p.base?.t??null)===(made.base?.t??null)&&p.t<=made.t),from=Math.max(-Infinity,...same.filter(p=>['void','undone'].includes(p.end?.how)||p.end?.why===FEE_UNDO).map(p=>p.end.t),b.status==='cancelled'?b.checked||b.cancelAt||-Infinity:-Infinity);
 return Math.min(made.t,...same.filter(p=>['fixed','replaced'].includes(p.end?.how)&&p.t>=from).map(p=>p.t));
}
const keepPrev=(b,k,how,why,t)=>{freeze(b);const d=b.docs[k];if(d.undone)[how,why,t]=['undone',FEE_UNDO,d.undone];b.prev=[...(b.prev||[]),{k,...d,value:d.value??docValue(b,k),pays:d.pays||upTo(b.pays,d),refunds:d.refunds||upTo(b.refunds,d),billTo:d.billTo??b.billTo??null,sentAt:(m=>m&&sentAt(m))(docMail(b,k)),end:{t,how,why}}];};
export function openPrev(b,p){
 const kind={monthrc:'receipt',month:'invoice'}[docKey(b,p.k)[0]]||p.k;
 docLightbox(p.page?bookingDocument(kind,p.page):docPage(b,p.k,p.value,{made:p}),fileName(b,p.k,p),{print:true,tip:p.end.how==='kept'?'お支払いが済んだ書類です。\n増えた分は、後の書類で請求しています。':p.end.how==='void'?'この請求書は、'+fmt(p.end.t)+' に無効にしました。\n理由：'+p.end.why+'\n\nこの請求書の決済リンクは、使えません。':p.end.how==='undone'?'この'+DOC_NAMES[kind]+'は、'+fmt(p.end.t)+' にキャンセル料をなしに変更したため、使わなくなりました。\n理由：'+p.end.why+'\n\nお支払いいただいたお金は、この予約の代金に充てました。':'この書類は、'+fmt(p.end.t)+' に新しい書類に差し替えました。\n理由：'+p.end.why});
}
const abnOk=v=>!v||/^\d{11}$/.test(v.replace(/\s/g,''));
// The customer's billing (顧客名簿 › 請求) changed since the invoice was sent: sending it again is a change of its own.
const billMoved=(b,old)=>{const was=old.bill||{},now=billNow(b);return (was.address||'')!==now.address||(was.mail||'')!==now.mail||termsAt(b,old)!==termsOf(b);};
// The booking's papers so far, kept in force under a new one for what is added: main is the one that counts in 集計レポート (the
// invoice, or the receipt when there was none).
function keepUnder(b,t){
 const {invoice,receipt,...rest}=b.docs||{},share=gstShare(b);
 for(const k of ['invoice','receipt'])if(b.docs?.[k]&&!b.docs[k].undone){keepPrev(b,k,'kept','',t);const p=b.prev.at(-1);Object.assign(p,{main:k==='invoice'||!invoice,taxed:p.base?taxableSum(linesOf(b))-p.base.taxed:p.value*share,items:p.base?addedLines(p.base,linesOf(b)):plain(linesOf(b))});}
 b.docs=rest;
}
// Work or money added after everything was paid: from the last paper's 「…」. Not once money was given back (that lowers the price).
const canAdd=(b,k)=>b.status==='done'&&!!b.paid&&!(saleBack(b)>0.004)&&!(ownBack(b)>0.004)&&!b.bad&&!b.voided&&!b.charging&&k===(b.docs?.receipt?'receipt':b.docs?.invoice?'invoice':'monthrc');
// 直す (an invoice sent and not paid) or 請求書を送る (no invoice stands: made void, or a payment taken off after the work).
// A cancelled booking bills its cancellation fee again (its invoice was made void): the fee, up to the booking's amount.
function billAgain(b,r,adding=false){
 const watch=moneyWatch(b,r);
 // adding: 払い終わった後の増額. The papers so far stay as they are; the new invoice is for what is added now (paidBase).
 const old=adding?null:b.docs?.invoice,under=adding?paperOf(b):null,base=under?paidBase(b,under):old?old.base||null:addBase(b),fit=()=>base&&!fee?fitBase(base,v(),[...ed.list(),...more]):base,off=()=>fit()?.sum||0,name=adding?'増えた分を請求':old?'請求書を直す':'請求書を送る',bt=b.billTo||{},t=later(b),fee=b.status==='cancelled';
 const input=el('input',{type:'number',min:'0.01',step:'0.01',value:String(fee?b.fee||0:amount(b))}),co=el('input',{type:'text',value:bt.company||''}),abn=el('input',{type:'text',inputmode:'numeric',value:bt.abn||'',placeholder:'12 345 678 901'}),why=el('input',{type:'text',placeholder:'例：作業の内容を書き間違えた'});
 const more=fee?[]:extraLines(b),ed=fee?null:itemsEditor(b,itemsOf(b),{extras:more,onChange:()=>sync()}),focusAmount=()=>(fee?input:ed.node.querySelector('.rough-li-row input'))?.focus();
 const fv=fee?field('キャンセル料（$'+inGst('・GST込み')+'）',input,292):field('明細（$'+inGst('・GST込み')+'）',ed.node,600,null,'請求書に、この明細が載ります。'),fc=field('請求先の会社名',co,292,null,'会社に請求する時だけ入れます。\n書類の宛名が会社名になり、お客様の名前は「ご担当」になります。'),fa=field('請求先のABN',abn,292,null,'相手の会社のABN（法人番号）です。\n1,000ドル以上のTax invoice（税の請求書）には、相手の名前かABNが必要です。'),fw=old?field('理由',why,600):null;
 const stats=el('div',{class:'rough-bk-stats'}),preview=el('div',{class:'rough-preview-slot'}),mail=mailPeek();
 const v=()=>fee?round2(Number(input.value)):itemsTotal([...ed.list(),...more]),rest=()=>round2(v()-taken(b)+(b.refunded||0)),to=()=>co.value.trim()||abn.value.trim()?{company:co.value.trim(),abn:abn.value.trim()}:null;
 const draft=()=>{const base=fit();return {...issue(t),...(base?{base}:{}),billTo:to(),...revPart(nextRev(b,'invoice')),pays:upTo(b.pays,{t}),refunds:upTo(b.refunds,{t})};};
 const sync=()=>{fv.setError('');fa.setError('');fw?.setError('');const x=v()>0?v():0;
  stats.replaceChildren(label('受け取り済み',money(taken(b)-(b.refunded||0))),label('請求金額',money(Math.max(0,rest()))));
  preview.replaceChildren(fitPage(docPage(b,'invoice',Math.max(0,round2(x-off())),{made:draft(),...(ed?{items:ed.list()}:{})})));
  mail.put(mailWith(b,'invoice-mail',['invoice'],baseOf(b),{...values(b),'金額':money(Math.max(0,round2(x-off()+againOf({base:fit()})))),'請求金額':money(Math.max(0,rest())),'請求書の期日':mday(termsDue(t,termsOf(b)))},false,'',[fileName(b,'invoice',draft())]));};
 for(const x of [input,co,abn])x.addEventListener('input',sync);sync();
 roughDialog(name,el('div',{class:'rough-docsplit'},fromLeft(el('div',{class:'rough-form rough-docsplit-main'},
  old?el('p',{class:'rough-bk-nowdate',text:'今の請求書：'+docNo(b,'invoice')+'（'+money(docValue(b,'invoice')+againOf(old))+'）'}):null,fv,stats,el('div',{class:'root-setting-row'},fc,fa),fw)),
  el('aside',{class:'rough-docsplit-doc'},el('h3',{text:'送る請求書（PDF）'}),zoomable(preview,()=>fileName(b,'invoice',draft())))),
  {width:DOCSPLIT_WIDTH,left:mail.see,saveLabel:old?'直して送る':'送る',tip:adding?(under?'今の代金は、受け取り済みです。':'今の代金は、$0です。')+'\n\n① 明細に、増えた分の行を足します。\n② 右の請求書を確かめます。\n③ 「送る」を押し、金額を確かめて「はい」を押します。\n\nお客様に、増えた分だけの請求書と決済リンクが届きます。\n前に送った書類は変わりません。\n支払いは「未精算」に戻ります。\n\n'+WAIT_LINE
   :old?'今の請求書は、'+docNo(b,'invoice')+'です。\n\n① '+(fee?'金額':'明細')+'や宛名を直します。\n② 理由を入れます。お客様には見えません。\n③ 「直して送る」を押し、確かめて「はい」を押します。\n\nお客様に、新しい請求書と決済リンクが届きます。\n前の請求書は「無効」になり、決済リンクも使えなくなります。\n支払いの期日は、送った日から数え直します。\n\n住所と送り先は、顧客名簿の「請求」の内容です。\n\n'+WAIT_LINE
   :'今は、使える請求書がありません。\n\n① '+(fee?'キャンセル料の金額':'明細')+'を確かめます。\n② 右の請求書を確かめます。\n③ 「送る」を押し、金額を確かめて「はい」を押します。\n\nお客様に、請求書と決済リンクが届きます。\n受け取り済みの分は、差し引いて請求します。\n\n'+WAIT_LINE,async onSave(){
  if(watch.moved())return watch.tell();
  const x=v(),bad=ed?.check();if(bad)return bad;
  if(fee?!input.value||!(x>0):!(x>0)){fv.setError(fee?'金額を入力してください。':'合計が$0です。単価を入れてください。');focusAmount();return '入力を確認してください。';}
  if(fee&&x>amount(b)+0.004){fv.setError('予約の金額（'+money(amount(b))+'）までにしてください。');input.focus();return '入力を確認してください。';}
  if(rest()<=0.004){fv.setError('受け取り済みの金額（'+money(taken(b)-(b.refunded||0))+'）より多い金額にしてください。'+(adding?'':'\n請求しない時は、「無効にする」を使います。'));focusAmount();return '入力を確認してください。';}
  if(!abnOk(abn.value)){fa.setError('ABNは11けたの数字です。');abn.focus();return '入力を確認してください。';}
  if(old&&Math.abs(x-(fee?b.fee||0:amount(b)))<0.005&&(fee||linesKey(ed.list())===linesKey(itemsOf(b)))&&same(to(),b.billTo||null)&&!billMoved(b,old)){fv.setError('変更がありません。');focusAmount();return '入力を確認してください。';}
  if(old&&!why.value.trim()){fw.setError('理由を入れてください。');why.focus();return '入力を確認してください。';}
  if(!await confirmPopup(name,old?['今の請求書（'+docNo(b,'invoice')+'）を無効にして、新しい請求書（'+money(rest())+'）を送りますか？','前の請求書の決済リンクは、使えなくなります。','お客様に「'+mailLabel('invoice-mail')+'」のメールが届きます。']:['請求書（'+money(rest())+'）を送りますか？','お客様に「'+mailLabel('invoice-mail')+'」のメールが届きます。'],old?{}:{go:true}))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),was=old?docNo(b,'invoice'):'';if(old)keepPrev(b,'invoice','fixed',why.value.trim(),t);if(adding)keepUnder(b,t);
  if(fee)b.fee=x;else{keepPlanItems(b);b.items=ed.list();b.final=x;}b.billTo=to();const own=base&&!fee?lowerBase(b,base,'請求書を直したため',t):base;b.docs={...b.docs,invoice:{...newInvoice(b,t),...(own?{base:own}:{})}};Object.assign(b,{voided:null,overdue:false,chased:0,paid:false});
  note(b,adding?'増えた分の請求書（'+docNo(b,'invoice')+'・'+money(rest())+'）を作りました':old?'請求書を直しました（'+was+' → '+docNo(b,'invoice')+'、'+why.value.trim()+'）':(fee?'キャンセル料の':'')+'請求書（'+docNo(b,'invoice')+'）を作りました','',takeStage(b));
  logWith(b,t,'invoice-mail',['invoice'],{'金額':money(round2(docValue(b,'invoice')+againOf(b.docs.invoice))),'請求金額':money(rest())});
  r();offerUndo(mark,r,'受付番号 '+b.no+'：'+(adding?'増えた分の請求書を作りました':old?'請求書を直しました':'請求書を作りました'));}});
}
const VOID_WHY=['二重に作った','内容の間違い','お客様の希望','その他'];
function voidInvoice(b,r){
 const watch=moneyWatch(b,r);
 const pick=el('select',{'aria-label':'理由'},el('option',{value:''},'選んでください'),VOID_WHY.map(x=>el('option',{value:x},x))),other=el('input',{type:'text',maxlength:'120'}),fw=field('理由',pick,292),fo=field('その他の理由',other,600);
 const said=()=>pick.value==='その他'?other.value.trim():pick.value,sync=()=>{fw.setError('');fo.setError('');fo.hidden=pick.value!=='その他';};pick.addEventListener('change',()=>{sync();if(!fo.hidden)other.focus();});sync();
 roughDialog('請求書を無効にする',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label('請求書',docNo(b,'invoice')),label('合計',money(charge(b))),label('残り',money(Math.max(0,left(b))))),halfRow(fw),fo),
  {width:600,saveLabel:'無効にする',tip:'間違えて送った請求書を、使えなくします。\n\n① 理由を選びます。お客様には見えません。\n② 「無効にする」を押し、確かめて「はい」を押します。\n\n決済リンクが使えなくなり、催促のメールも止まります。\n集計レポートの「未払い」からも外れます。\nお客様には知らせません。\n\n・直して送り直す時：「直して送る」を使います。\n・正しいのに払われない時：「貸し倒れにする」を使います。\n\nもう一度請求する時は、「請求書を送る」を押します。',async onSave(){
  if(watch.moved())return watch.tell();
  sync();const why=said();if(!pick.value){fw.setError('理由を選んでください。');pick.focus();return '入力を確認してください。';}
  if(!why){fo.setError('理由を入れてください。');other.focus();return '入力を確認してください。';}
  if(!await confirmPopup('請求書を無効にする',['請求書（'+docNo(b,'invoice')+'）を無効にしますか？','決済リンクは使えなくなり、催促のメールも止まります。','お客様には知らせません。']))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),t=later(b),no=docNo(b,'invoice');keepPrev(b,'invoice','void',why,t);
  const {invoice,...rest}=b.docs;b.docs=rest;b.voided={t,why,sum:Math.max(0,left(b))};b.overdue=false;
  note(b,'請求書（'+no+'）を無効にしました（'+why+'）','warn',takeStage(b));r();offerUndo(mark,r,'受付番号 '+b.no+'：請求書を無効にしました');}});
}
// 送り直す (Jobber: resend an invoice or a receipt): the same mail again, at once. A payment link in it is made again when it
// is sent. Only a mail whose matter still stands: a payment link while it is not paid, a date to answer while it is asked.
const ASKS_PAY=['payment-link','payment-remind','invoice-mail','invoice-remind','auto-fail','month-pay','month-bill','month-remind','month-fail'];
function resendable(b,m){
 if(!m||m.off||m.type==='booking-notice'||m.wait||m.failed||m.sending||(b.mails||[]).some(x=>x.sending))return false;
 if([...(b.mails||[])].reverse().find(x=>x.type===m.type)!==m)return false;
 if(['payment-link','payment-remind'].includes(m.type))return statusOf(b)==='unpaid';
 // The two 日時の確認 are one proposal: only the newest of them, so an older date is not sent again.
 // A quote the customer asked to change is not sent again as it was (Jobber: hidden from client hub until it is amended).
 if(['date-confirm','date-ask','quote-yes','yes-remind'].includes(m.type)&&asking(b))return false;
 if(['date-confirm','date-ask'].includes(m.type))return statusOf(b)==='offered'&&[...(b.mails||[])].reverse().find(x=>['date-confirm','date-ask'].includes(x.type))===m;
 if(m.type==='quote-yes')return statusOf(b)==='offered';
 if(['invoice-mail','invoice-remind','auto-fail'].includes(m.type))return !!b.docs?.invoice&&!b.paid&&!b.bad&&m.t>=b.docs.invoice.t;
 if(ASKS_PAY.includes(m.type))return ['month-bill','month-fail'].includes(m.type)&&!!b.docs?.month&&!seriesOf(b)?.bills[b.docs.month.key]?.paid;
 const last=types=>[...(b.mails||[])].reverse().find(x=>types.includes(x.type))===m,cancelled=b.status==='cancelled';
 // The date mails: only the newest one about the date, while that date stands.
 if(['booking-fixed','date-change','date-moved','visit-remind','next-visit'].includes(m.type))return !cancelled&&statusOf(b)==='fixed'&&!!b.at&&last(['booking-fixed','date-change','date-moved','next-visit','date-unset','booking-cancel','auto-cancel']);
 if(m.type==='date-unset')return !cancelled&&statusOf(b)==='pick'&&last(['booking-fixed','date-change','date-moved','next-visit','date-unset']);
 if(['booking-cancel','auto-cancel'].includes(m.type))return cancelled;
 if(m.type==='visit-skip')return cancelled&&b.cancelBy==='skip';
 if(['survey-fixed','survey-remind'].includes(m.type))return !cancelled&&!!b.survey&&!b.survey.done&&(m.type==='survey-fixed'||m.forAt===b.survey.at);
 if(m.type==='yes-remind')return statusOf(b)==='offered';
 if(m.type==='booking-reply')return !cancelled&&statusOf(b)==='pick';
 // A paper's mail: while that paper is the one in force (a receipt made again has its own mail).
 if(m.type==='receipt-mail')return m.files?.[0]?.startsWith('payrc@')?!!payRcOf(b,m.files[0].split('@')[1]):!!b.docs?.receipt&&m.names?.[0]===fileName(b,'receipt');
 if(m.type==='month-receipt')return m.names?.[0]===fileName(b,m.files[0]);
 return ['refund-mail','refund-done','fee-undo','month-receipt','plan-end','plan-reopen','plan-schedule'].includes(m.type)&&(m.type!=='plan-end'||!!seriesOf(b)?.ended)&&(m.type!=='plan-reopen'||!seriesOf(b)?.ended);
}
// A mail that asks for money asks for what is still to be paid when it goes again.
const askAgain=(b,m,t)=>{
 if(m.type==='invoice-mail')return copyOf(b,m.type,t,{'請求金額':money(askNow(b))});
 if(!['month-bill','month-fail'].includes(m.type))return m.html;
 const k=b.docs.month.key,sum=money(billRest(seriesOf(b).bills[k]));return copyOf(b,m.type,t,{...monthValues(b,k),'請求金額':sum,'決済の金額':sum});};
async function resendMail(b,m,r,after){
 const pay=ASKS_PAY.includes(m.type);
 if(!await confirmPopup('メールをもう一度送る',['「'+mailLabel(m.type)+'」を、もう一度送りますか？',...(m.files?.length?['添付：'+m.files.map(k=>fileName(b,k)).join('、')]:[]),...(pay?['決済リンクは、送る時に作り直します。']:[]),'お客様に、同じ内容のメールが届きます。'],{go:true}))return;
 const t=later(b),copy={...m,t,resent:true,sending:true,html:askAgain(b,m,t),...(m.files?.includes('month')?{names:m.files.map(k=>fileName(b,k))}:{})};delete copy.sentAt;
 b.mails=[...b.mails,copy];note(b,'「'+mailLabel(m.type)+'」を、もう一度送りました'+(pay?'（決済リンクを作り直しました）':''),'',MAIL_STAGE[m.type]||'got');
 if(mailTestOn())sendOut(()=>testSend(b,m.type,m.files||[]));
 r();after?.(true);setTimeout(()=>{delete copy.sending;copy.sentAt=t;r();after?.(false);toast('受付番号 '+b.no+'：「'+mailLabel(m.type)+'」をもう一度送りました');},900);
}
// r: what draws the screen it was opened from (予約一覧's own when not given).
export function mailDialog(b,m,r=null){
 const again=m.type!=='booking-notice'&&resendable(b,m)?button('もう一度送る',()=>resendMail(b,m,r||currentRedraw,busy=>{again.disabled=true;again.textContent=busy?'送信中…':'送りました';})):null;
 const sheet=mailWith(b,m.type,m.files,undefined,undefined,true,m.html,m.names,m.addr||'');
 roughDialog(mailLabel(m.type)+'（受付番号 '+b.no+'）',m.off?el('div',{},el('p',{class:'rough-bk-later',text:OFF_WORD}),sheet):sheet,{width:640,left:again});
}
// A receipt or a month's bill made again without a mail (its payment's record was put right, a refund before it was paid).
const unsent=(b,k)=>{const m=['receipt','month'].includes(k)&&docMail(b,k);return !!m&&(m.names?!m.names.includes(fileName(b,k)):(b.docs?.[k]?.rev||1)>1);};
async function sendReceiptAgain(b,r){
 if(!await confirmPopup('領収書を送る',['作り直した領収書を、お客様に送りますか？','添付：'+fileName(b,'receipt')],{go:true}))return;
 const owed=receiptOwed(b);logWith(b,later(b),'receipt-mail',['receipt'],{'金額':docData(b,'receipt',docValue(b,'receipt')).total,...(owed>0.004?{'残りの金額':money(owed)}:{})});
 note(b,'作り直した領収書（'+docNo(b,'receipt')+'）を、お客様に送りました','','take');r();toast('受付番号 '+b.no+'：領収書を送りました');
}
// The 「…」 of a paper: send it again, and for an invoice not paid, 直す or 無効にする.
function docActs(b,k,r){
 const out=[],add=(text,fn,cls='')=>out.push({text,fn,cls}),m=docMail(b,k);
 if(k==='receipt'&&unsent(b,k)&&!b.docs.receipt.undone)add('お客様に送る',()=>sendReceiptAgain(b,r));
 else if(resendable(b,m))add('もう一度送る',()=>resendMail(b,m,r));
 if(canAdd(b,k))add('増えた分を請求',()=>billAgain(b,r,true));
 if(k==='invoice'&&!b.paid&&!b.bad&&!b.charging&&b.status!=='cancelled'&&statusOf(b)==='done')add('直して送る',()=>billAgain(b,r));
 if(k==='invoice'&&(feeOwed(b)||!b.paid&&!b.bad&&!b.charging&&b.status!=='cancelled'&&statusOf(b)==='done'))add('無効にする',()=>voidInvoice(b,r),'is-refund');
 return out;
}
// The 「…」 of a card or a row: the operations that are not the next step. None: no button.
const moreButton=(name,acts)=>{const list=acts.filter(Boolean);return list.length?button(icon('ellipsis-h'),e=>openMenu(name+'の操作',list,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':name+'の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null;};
const docMore=(b,k,r)=>{const acts=docActs(b,k,r);return el('td',{class:'is-num'},acts.length?button(icon('ellipsis-h'),e=>openMenu(DOC_NAMES[docKey(b,k)[0]]+'の操作',acts,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':DOC_NAMES[docKey(b,k)[0]]+'の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null);};
// 貸し倒れにする (Jobber: Close invoice → Bad debt): the work is done and the bill is right, but it will not be paid. The rest is
// written off; the follow-ups stop and it leaves 対応が必要. The customer is not told. If the money comes later, it is opened again
// (Jobber: Unmark as bad debt) and the payment is recorded.
function writeOff(b,r){
 const watch=moneyWatch(b,r);
 const sum=left(b);
 roughDialog('貸し倒れにする',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label(b.status==='cancelled'?'キャンセル料':totalWord(),money(charge(b))),label('受け取り済み',money(taken(b))),label('貸し倒れにする金額',money(sum)))),
  {width:560,saveLabel:'確定',tip:'今は、'+money(sum)+'が支払われていません。\n受け取れないと決めた時に、この請求を閉じます。\n\n① 金額を確かめます。\n② 「確定」を押し、「はい」を押します。\n\n催促のメールが止まり、「対応が必要」から消えます。\n集計レポートでは、「未払い」から「貸し倒れ」に移ります。\n売上は変わりません。お客様には知らせません。\n\n後で払われた時は、次の順で戻します。\n① 「貸し倒れを取り消す」を押します。\n② 「受け取りを記録」で、受け取ったお金を入れます。\n\n請求書が間違っていた時は、「直して送る」か「無効にする」を使います。',async onSave(){
  if(watch.moved())return watch.tell();
  if(!await confirmPopup('貸し倒れにする',['残りの '+money(sum)+' を貸し倒れにしますか？','催促のメールは止まります。お客様には知らせません。']))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),t=later(b);b.bad={t,sum};b.bads=[...(b.bads||[]),{t,sum}];b.overdue=false;note(b,'残りの '+money(sum)+' を貸し倒れにしました','warn',takeStage(b));
  r();offerUndo(mark,r,'受付番号 '+b.no+'：貸し倒れにしました');}});
}
// Every close stays recorded, with the day it was undone (b.bads, and a month's bill's bads): the GST report reads them.
const undoBad=(list=[],t)=>{const i=list.findLastIndex(x=>!x.undone);return i<0?list:list.map((x,j)=>j===i?{...x,undone:t}:x);};
// Per booking, the automatic chase (and, before the visit, the automatic cancel) can be stopped and started again, as Jobber
// turns off an invoice's reminders: for a customer who promised to pay, say. Nothing is sent to the customer; once its
// deadline has passed the booking waits in 対応が必要 for the vendor to decide.
const chaseUp=b=>statusOf(b)==='unpaid'&&asksAlone(b)&&!b.failed&&!leadAhead(b)&&b.status!=='cancelled';
const chaseCan=b=>chaseUp(b)||invoiceOwed(b)&&!b.bad;
const chaseWhat=b=>chaseUp(b)&&unpaidRule()==='cancel'?'自動の催促メールと自動キャンセル':'自動の催促メール';
const chaseAct=(b,r)=>chaseCan(b)?{text:b.noChase?'自動の催促を再開':'自動の催促を止める',fn:()=>toggleChase(b,r)}:null;
async function toggleChase(b,r){
 const off=!b.noChase,what=chaseWhat(b);
 if(!await confirmPopup(off?'自動の催促を止める':'自動の催促を再開',off?['この予約だけ、'+what+'を止めますか？','お客様へのメールは送りません。',(payLate(b)||b.overdue?'期日を過ぎているので':'期日を過ぎると')+'、ダッシュボードの「対応が必要」に出ます。']:['この予約の'+what+'を再開しますか？','次の催促は、設定の日時に送ります。'],{go:true,tip:off?'今は、期日を過ぎると、催促のメールが自動で届きます。\n「○日に払います」と連絡があった時などに止めます。\n\n「はい」を押すと、この予約だけ止まります。\n決済リンクと請求書は、そのまま使えます。\n\n始める時は、「自動の催促を再開」を押します。':''}))return;
 const mark=hold(b);b.noChase=off;note(b,off?what+'を止めました':what+'を再開しました','',chaseUp(b)?'pay':takeStage(b));r();offerUndo(mark,r,'受付番号 '+b.no+'：'+(off?'自動の催促を止めました':'自動の催促を再開しました'));
}
async function unWriteOff(b,r){
 const watch=moneyWatch(b,r);
 if(!await confirmPopup('貸し倒れを取り消す',['貸し倒れを取り消して、未精算に戻しますか？','催促のメールは、もう一度は送りません。'],{go:true}))return;
 if(watch.moved())return watch.tell();
 const mark=hold(b),sum=b.bad.sum;b.bad=null;b.bads=undoBad(b.bads,later(b));b.overdue=!!b.docs?.invoice&&later(b)>dayEnd(invDue(b));
 note(b,'貸し倒れ（'+money(sum)+'）を取り消し、未精算に戻しました','',takeStage(b));r();offerUndo(mark,r,'受付番号 '+b.no+'：貸し倒れを取り消しました');
}
// A cancellation fee kept from money already received (一部入金・全額前払い) has its own line; a fee paid by its invoice is a
// payment of its own (キャンセル料).
const feeHeld=b=>{if(b.status!=='cancelled'||!b.fee)return 0;const byBill=(b.pays||[]).filter(p=>p.label==='キャンセル料'&&!p.moved).reduce((n,p)=>n+p.sum,0);
 return round2(Math.max(0,Math.min(b.fee-byBill,taken(b)-byBill)));};
// The day only, when it is not the day it was recorded.
const gotText=p=>p.gotOn!=null?dayMd(p.gotOn):fmt(p.t);
function payRows(b,r){
 const back=payBack(b),tag=p=>{const x=back.find(y=>y.p===p),t=x?backTag(x):'';return t?el('span',{class:'rough-bk-status is-finished',text:t}):'—';};
 const held=feeHeld(b),rows=[...(b.pays||[]).map((p,i)=>({t:gotAt(p),p,i})),...(b.refunds||[]).map(x=>({t:x.t,x})),...(held?[{t:b.cancelAt,fee:held}]:[]),...(b.moves||[]).map(m=>({t:m.t,m}))].sort((a,c)=>a.t-c.t);
 const memo=v=>el('td',{},v?clipText(v):'—'),can=canRefund(b),lefts=new Set(payLeft(b).map(x=>x.i));
 return rows.map(({p,i,x,fee,m})=>m?el('tr',{},el('td',{text:fmt(m.t)}),el('td',{},clipText('キャンセル料から充てたお金')),el('td',{text:'—'}),el('td',{text:'—'}),memo(),numCell(money(m.sum)),el('td',{})):fee?el('tr',{},el('td',{text:fmt(b.cancelAt)}),el('td',{},clipText('キャンセル料（受け取ったお金から）')),el('td',{text:'—'}),el('td',{text:'—'}),memo(),numCell(money(fee)),el('td',{})):x?el('tr',{},el('td',{text:fmt(x.t)}),el('td',{},clipText(!x.label||x.label==='返金'?'返金':'返金（'+x.label+'）')),el('td',{},x.how?clipText(x.how):'—'),el('td',{},refundTag(x)),memo(),numCell('−'+money(x.sum)),el('td',{}))
  :el('tr',{},el('td',{text:gotText(p)}),el('td',{},clipText(p.label)),el('td',{},clipText(p.how)),el('td',{},tag(p)),memo(p.memo),numCell(money(p.sum)),
   // i: its place in the payments, not in this list (which goes by the day it came).
   el('td',{class:'is-num'},moreButton('受け取り',[can&&lefts.has(i)?{text:'返金',fn:()=>refund(b,r,i),cls:'is-refund'}:null,...(handPay(b,p)?[{text:'編集',fn:()=>editPay(b,p,r)},b.refunded?null:{text:'削除',fn:()=>deletePay(b,p,r),cls:'is-refund'}]:[])]))));
}
// ---- チップ (Jobber's Tips, https://help.getjobber.com/en/articles/tip-collection-with-jobber-payments/): the customer adds
// one when paying an invoice online (設定 › 決済と請求: on or off, three %, counted on the amount before GST, or an amount).
// A tip is kept apart from the payments: not in 受け取り済み, 残り, the papers' amounts or the sales, and outside GST when
// freely given and passed to the staff (ATO). Two kinds (2026-12-12 本人):
// - kind 'company': the company took it (the customer's card through the payment link or the terminal, or cash handed to the
//   company). Split among the booking's people as Housecall Pro splits a job's tips with its revenue (Job splits,
//   https://help.housecallpro.com/en/articles/15350882-job-splits : the company's Even Split or All to First Assignee, kept
//   on the tip when recorded; Custom % on one tip by 管理者), and handed over by the business itself, marked in 集計レポート's
//   チップ.
// - kind 'own': a staff member took it themself. Theirs: kept as their 申告 only, not split and not handed over.
// x = {t, sum, how, kind, who:[names], by, self (by hand), online, split:{mode, pct}, edits:[{t, by, from, to}],
//      fixed:[{who, sum}] (the split once any part is paid), paidTo:{name:{t, by}}}.
const tipsOf=b=>b.tips||[];
export const tipEarners=crewOf;
// A tip kept before the two kinds: by the payment link or a card, the company's; else the person's own.
const tipKind=x=>x.kind||(x.online||!x.self||String(x.how).startsWith('カード')?'company':'own');
export const tipOwn=x=>tipKind(x)==='own';
const SPLIT_NAME={even:'同じ額ずつ',first:'最初の担当に全部',custom:'割合で分ける'};
const tipMode=x=>x.split?.mode||'even';
// Cents by weight; the cents left over go to the first people (the larger remainder first).
const byWeights=(sum,who,w)=>{const c=Math.round(sum*100),all=w.reduce((a,v)=>a+v,0);if(!all)return who.map(n=>({who:n,sum:0}));
 const raw=w.map(v=>c*v/all),cut=raw.map(Math.floor);let rest=c-cut.reduce((a,v)=>a+v,0);
 for(const [,i] of raw.map((v,i)=>[v-cut[i],i]).sort((a,z)=>z[0]-a[0]||a[1]-z[1])){if(rest<=0)break;cut[i]++;rest--;}
 return who.map((n,i)=>({who:n,sum:cut[i]/100}));};
const splitWeights=(x,mode=tipMode(x))=>x.who.map((n,i)=>mode==='first'?(i?0:1):mode==='custom'?Number(x.split?.pct?.[n])||0:1);
// One tip cut into each person's part (a part may be 0). A tip taken by the person themself is all theirs.
export const tipShares=x=>{if(x.fixed)return x.fixed;const who=x.who||[];if(!who.length)return [];if(tipOwn(x))return [{who:who[0],sum:x.sum}];return byWeights(x.sum,who,splitWeights(x));};
// Every tip of the bookings shown, for 集計レポート: {b, ...the tip}.
export const allTips=()=>visible().flatMap(b=>tipsOf(b).map(x=>({b,...x})));
// Each person's part of each tip, for 集計レポート. from/to: 'YYYY-MM-DD' (the company's day, both included; '' for
// no end). → [{no, b, t, day, how, kind:'company'|'own', who, sum, paid:{t, by}|null}], oldest first, parts of 0 left out.
// kind 'company' is what the company hands the person (渡す額); 'own' is what they took themself (本人の申告).
export const tipPayouts=(from='',to='')=>allTips().flatMap(x=>{const day=companyDay(x.t);if(from&&day<from||to&&day>to)return [];
 return tipShares(x).filter(s=>s.sum>0.004).map(s=>({no:x.b.no,b:x.b,t:x.t,day,how:x.how,kind:tipKind(x),who:s.who,sum:s.sum,paid:tipOwn(x)?null:x.paidTo?.[s.who]||null}));}).sort((a,z)=>a.t-z.t);
// 集計レポート's チップ › 渡し済みにする: the company's tips of these people from..to are marked handed to them, and each tip's
// split is fixed as it stands. Returns how many tips were marked.
export function payTips(names,from,to,by,t){
 const set=new Set(names);let n=0;
 for(const b of visible())for(const x of tipsOf(b)){const day=companyDay(x.t);if(tipOwn(x)||day<from||day>to)continue;
  const parts=tipShares(x),mine=parts.filter(s=>s.sum>0.004&&set.has(s.who)&&!x.paidTo?.[s.who]);if(!mine.length)continue;
  x.fixed=parts;x.paidTo={...x.paidTo,...Object.fromEntries(mine.map(s=>[s.who,{t,by}]))};n++;}
 if(n)keep();return n;
}
// A tip can be recorded once the work has started, by the people sent to it.
export const tipOpen=b=>!!b&&b.status!=='cancelled'&&!!b.staff&&!!b.at&&+new Date(b.at)<=NOW;
const TIP_HOW=['現金','カード（決済端末）','その他'];
const TIP_TAKEN=[['company','事業所が受け取った'],['own','スタッフ本人が受け取った']];
// The switch's own words: the field's name already says 受け取った, and the full words do not fit side by side.
const TIP_TAKEN_SHORT={'事業所が受け取った':'事業所','スタッフ本人が受け取った':'スタッフ本人'};
const TIP_TIP='お客様から受け取ったチップを、売上とは別に残します。\n\n① 受け取った日と金額を入れます。\n② 受け取り方法と、だれが受け取ったかを選びます。\n③ 「記録」を押します。\n\n・事業所：担当のスタッフに分けます。分け方は、設定の「チップの分け方」です。\n・スタッフ本人：その人の物なので、分けません。\n\n集計レポートの「スタッフ」の「チップ」に出ます。\n予約の金額や、お客様の書類には入りません。\nお客様へのメールも送りません。';
// When a tip is kept: today's at the moment it is recorded; an earlier day's at noon. The sample's clock is the page's own (NOW
// and every time shown are read in it, as the company's), so the day typed is placed on that clock, not converted from Sydney.
const tipAt=v=>v===companyDay(NOW)?NOW:+new Date(v+'T12:00');
const tipWhoText=x=>tipOwn(x)?x.who[0]+'（本人）':x.who.join('・');
export function tipDialog(b,me,admin,done){
 const day=el('input',{type:'date'}),today=companyDay(NOW);day.value=bookingDay(b)>today?today:bookingDay(b);day.max=today;
 const sum=el('input',{type:'text',inputmode:'decimal',maxlength:'8',autocomplete:'off',placeholder:'例：20'}),how=sw(el('select',{'aria-label':'受け取り方法'},TIP_HOW.map(x=>el('option',{value:x},x))));
 const taken=sw(el('select',{'aria-label':'だれが受け取ったか'},TIP_TAKEN.map(([v,l])=>el('option',{value:v},l))),TIP_TAKEN_SHORT);taken.value=admin?'company':'own';
 const all=tipEarners(b),names=admin?all:[me],who=el('select',{'aria-label':'チップをもらう人'});
 // A card tip always reaches the company. The company's is split among the booking's people; the person's own is one name.
 const sync=()=>{const card=how.value.startsWith('カード');if(card)taken.value='company';taken.disabled=card;const own=taken.value==="own",was=who.value;
  who.replaceChildren(...(own?names.map(n=>el('option',{value:n},n)):[el('option',{value:'*'},all.length>1?'担当で分ける（'+SPLIT_NAME[tipRule().split]+'）':all[0])]));
  if(own&&names.includes(was))who.value=was;who.disabled=!own||names.length<2;};
 how.addEventListener('change',sync);taken.addEventListener('change',sync);sync();
 const fDay=field('受け取った日',day,292),fSum=field('金額（$）',sum,292),fHow=field('受け取り方法',how,292),fTaken=field('だれが受け取ったか',taken,292),fWho=field('チップをもらう人',who,292);
 roughDialog('チップを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'受付番号 '+b.no+'　'+b.name+' 様'}),el('div',{class:'root-setting-row'},fDay,fSum),el('div',{class:'root-setting-row'},fHow,fTaken),el('div',{class:'root-setting-row'},fWho)),{width:640,saveLabel:'記録',tip:TIP_TIP,onSave(){
  fDay.setError('');fSum.setError('');
  if(!day.value||day.value>today){fDay.setError('今日までの日付を入れてください。');day.focus();return '入力を確認してください。';}
  const v=sum.value.trim();if(!/^[0-9]+(\.[0-9]{1,2})?$/.test(v)||!(Number(v)>0)){fSum.setError('金額を入れてください（例：20 または 7.50）。');sum.focus();return '入力を確認してください。';}
  const own=taken.value==='own',x={t:tipAt(day.value),sum:Number(v),how:how.value,kind:taken.value,who:own?[who.value]:all,by:me,self:true,...(own?{}:{split:{mode:tipRule().split}})};
  b.tips=[...tipsOf(b),x];note(b,me+'が、チップ（'+x.how+'・'+money(x.sum)+'・'+(own?x.who[0]+'が受け取り':'事業所が受け取り、'+x.who.join('・')+'で分ける：'+SPLIT_NAME[x.split.mode])+'）を記録しました','','take');b.events.at(-1).rec=true;
  done();toast('受付番号 '+b.no+'：チップを記録しました');}});
}
// 管理者 changes one tip's split (Housecall Pro's Job Splits card: Even Split, All to First Assignee or Custom %, the % adding
// up to 100). Each change goes to the tip's edits and the booking's history. A split already handed over is fixed.
const pctText=n=>String(Math.round(n*100)/100);
function tipSplitDialog(b,x,me,done){
 const who=x.who,mode=el('select',{'aria-label':'分け方'},Object.entries(SPLIT_NAME).map(([v,l])=>el('option',{value:v},l)));mode.value=tipMode(x);
 const start=x.split?.mode==='custom'?who.map(n=>Number(x.split.pct?.[n])||0):byWeights(1,who,splitWeights(x)).map(s=>s.sum*100);
 const rows=who.map((n,i)=>{const pct=el('input',{type:'text',inputmode:'decimal',maxlength:'6',autocomplete:'off','aria-label':n+'の割合（%）',style:'width:96px'});pct.value=pctText(start[i]);const part=el('td',{class:'is-num'});return {n,pct,part,tr:el('tr',{},el('td',{},clipText(n)),el('td',{},pct),part)};});
 const read=()=>rows.map(r=>{const v=r.pct.value.trim();return /^[0-9]{1,3}(\.[0-9]{1,2})?$/.test(v)?Number(v):NaN;});
 const weights=()=>mode.value==='custom'?read():splitWeights(x,mode.value);
 const sync=()=>{const custom=mode.value==='custom';if(!custom)byWeights(1,who,weights()).forEach((s,i)=>{rows[i].pct.value=pctText(s.sum*100);});
  rows.forEach(r=>{r.pct.disabled=!custom;});const w=weights(),ok=w.every(v=>!Number.isNaN(v));const parts=ok?byWeights(x.sum,who,w):[];rows.forEach((r,i)=>{r.part.textContent=ok?money(parts[i].sum):'—';});};
 mode.addEventListener('change',sync);rows.forEach(r=>r.pct.addEventListener('input',sync));sync();
 const fMode=field('分け方',mode,292),table=el('div',{},lines([['スタッフ'],['割合（%）'],['渡す額',1]],rows.map(r=>r.tr))),fPct=field('スタッフごとの額',table,600);
 const before=tipShares(x);
 roughDialog('チップの分け方',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'受付番号 '+b.no+'　'+fmt(x.t)+'　'+x.how+'　'+money(x.sum)}),el('div',{class:'root-setting-row'},fMode),fPct),{width:640,saveLabel:'保存',quietOnTop:true,
  tip:'今の分け方は、「'+SPLIT_NAME[tipMode(x)]+'」です。\n\n① 分け方を選びます。\n② 「割合で分ける」の時は、合計を100%にします。\n③ 「保存」を押します。\n\nこのチップの、渡す額だけが変わります。\n直した内容は、「途中経過」に残ります。\n\n・同じ額ずつ：余った分は、最初の人から1セントずつ足します。\n・最初の担当に全部：1人目に全部を渡します。\n・割合で分ける：1人だけに渡す時は、その人を100%にします。\n\n勤怠管理で「支払い済み」にした後は、変えられません。',onSave(){
  fPct.setError('');const w=weights();
  if(mode.value==='custom'){const bad=rows.find((r,i)=>Number.isNaN(w[i])||w[i]>100);if(bad){fPct.setError('0〜100の数を入れてください。');bad.pct.focus();return '入力を確認してください。';}
   if(Math.abs(w.reduce((a,v)=>a+v,0)-100)>0.001){fPct.setError('合計を100%にしてください（今は'+pctText(w.reduce((a,v)=>a+v,0))+'%）。');rows[0].pct.focus();return '入力を確認してください。';}}
  const split=mode.value==='custom'?{mode:'custom',pct:Object.fromEntries(who.map((n,i)=>[n,w[i]]))}:{mode:mode.value},after=byWeights(x.sum,who,w);
  const text=parts=>parts.map(s=>s.who+' '+money(s.sum)).join('・');
  if(text(after)===text(before)&&split.mode===tipMode(x))return;
  x.split=split;x.edits=[...(x.edits||[]),{t:NOW,by:me,from:before,to:after}];
  note(b,me+'が、チップ（'+x.how+'・'+money(x.sum)+'）の分け方を直しました（'+text(before)+' → '+text(after)+'）','','take');
  done();toast('受付番号 '+b.no+'：チップの分け方を直しました');}});
}
async function deleteTip(b,x,r){
 if(!await confirmPopup('チップの記録を削除',['「チップ（'+x.how+'・'+money(x.sum)+'）」の記録を、本当に削除しますか？','削除すると復元できません。']))return;
 b.tips=tipsOf(b).filter(y=>y!==x);note(b,'チップの記録（'+x.how+'・'+money(x.sum)+'）を削除しました','warn','take');b.events.at(-1).rec=true;r();toast('受付番号 '+b.no+'：チップの記録を削除しました');
}
// 状態: the person's own is 申告; the company's is 分配 until every part is handed over (渡し済み).
const tipState=x=>tipOwn(x)?'本人が受け取り':tipShares(x).every(s=>s.sum<=0.004||x.paidTo?.[s.who])?'渡し済み':'まだ渡していない';
const tipTools=(b,x,r,me,admin)=>el('td',{class:'is-num'},
 admin&&!tipOwn(x)&&!x.fixed&&x.who.length>1?button(icon('edit'),()=>tipSplitDialog(b,x,me,r),{class:'rough-icon-button','aria-label':'チップの分け方を直す',title:'分け方を直す'}):null,
 x.self&&!x.fixed&&(admin||x.by===me)?button(icon('trash'),()=>deleteTip(b,x,r),{class:'rough-icon-button rough-icon-delete','aria-label':'チップの記録を削除',title:'削除'}):null);
// The tips go under the payments in 受け取り, always last. 管理者 changes a company tip's split (鉛筆) and deletes one recorded by
// hand; the one who recorded it may delete it too. Neither once it is handed over.
const tipRows=(b,r,me,admin)=>tipsOf(b).map(x=>el('tr',{class:'rough-bk-tiprow'},el('td',{text:fmt(x.t)}),el('td',{},clipText('チップ（'+tipWhoText(x)+'）')),el('td',{},clipText(x.how)),
 el('td',{text:tipState(x)}),el('td',{text:'—'}),numCell(money(x.sum)),tipTools(b,x,r,me,admin)));
// The staff's own card on their booking page: their part of each tip on this booking, and 記録.
function staffTipCard(b,r,me){
 if(!tipOpen(b))return null;
 const mine=tipsOf(b).map(x=>({x,part:tipShares(x).find(s=>s.who===me)?.sum||0})).filter(y=>y.x.who.includes(me));
 return el('section',{class:'rough-bk-part'},partHead('チップ',button('記録',()=>tipDialog(b,me,false,r),{'aria-label':'チップを記録'})),
  lines([['受け取った日時'],['受け取り方法'],['状態'],['自分の分',1],['',1]],mine.length?mine.map(({x,part})=>el('tr',{},el('td',{text:fmt(x.t)}),el('td',{},clipText(x.how)),el('td',{text:tipState(x)}),numCell(money(part)),
   afterWork(b)?el('td'):tipTools(b,x,r,me,false))):[emptyRow(5)]));
}
// The customer's pay screen in the sample (Jobber's client hub): the invoice's amount, then a tip of none, one of the three %
// (of the amount before GST) or an amount typed. ok(tip) pays.
function tipPay(b,sum,ok,keepable=false){
 // Of the whole invoice before GST, not of what is left to pay (Jobber: the invoice's subtotal before tax).
 const from=b.docs?.invoice?.base,again=from?.again||0,whole=round2(docValue(b,'invoice')+again),base=gstIncluded()?round2(whole-gstStep(from?.taxed||0,charge(b)*gstShare(b))-gstIn(again*gstShare(b))):whole,rates=tipRule().rates,group='tip-'+b.no;
 const opt=(v,label)=>{const r=el('input',{type:'radio',name:group,value:v});return {r,node:el('label',{class:'rough-cust-tipopt'},r,el('span',{text:label}))};};
 const opts=[opt('0','なし'),...rates.map(p=>opt(String(p),p+'%（'+money(round2(base*p/100))+'）')),opt('own','金額を入れる')];opts[0].r.checked=true;
 const own=el('input',{type:'text',inputmode:'decimal',maxlength:'8',autocomplete:'off','aria-label':'チップの金額'}),fOwn=field('チップの金額（$）',own,292);fOwn.hidden=true;
 const tipV=el('strong'),totalV=el('strong'),keep=keepable?el('input',{type:'checkbox'}):null;
 const tipOf=()=>{const v=opts.find(o=>o.r.checked).r.value;if(v==='own'){const x=own.value.trim();return /^[0-9]+(\.[0-9]{1,2})?$/.test(x)?Number(x):NaN;}return round2(base*Number(v)/100);};
 const sync=()=>{fOwn.hidden=!opts.at(-1).r.checked;const t=tipOf();tipV.textContent=Number.isNaN(t)?'—':money(t);totalV.textContent=Number.isNaN(t)?'—':money(round2(sum+t));};
 opts.forEach(o=>o.r.addEventListener('change',()=>{sync();if(o.r.value==='own')own.focus();}));own.addEventListener('input',sync);sync();
 const row=(k,v,strong)=>el('div',{class:'rough-cust-row'+(strong?' is-total':'')},el('span',{text:k}),typeof v==='string'?el('strong',{text:v}):v);
 const node=roughDialog('お支払い',el('div',{class:'rough-cust'},el('p',{class:'rough-cust-company',text:companySnapshot().name}),
  el('div',{class:'rough-cust-table'},row('受付番号',b.no),row('請求書の金額'+inGst('（GST込み）'),money(sum))),
  el('div',{class:'rough-cust-tips',role:'radiogroup','aria-label':'チップ'},el('span',{class:'rough-cust-tiphead',text:'チップを添える（任意）'}),...opts.map(o=>o.node)),fOwn,
  el('div',{class:'rough-cust-table'},row('チップ',tipV),row('お支払いの合計',totalV,true)),el('p',{class:'rough-cust-note',text:'チップは、担当のスタッフに渡されます。'}),
  keep?el('label',{class:'rough-check rough-cust-keep'},keep,el('span',{text:'このカードを保存する'}),infoTip(CARD_CONSENT,'カードの保存の説明')):null),
  {width:560,saveLabel:'支払う',ask:false,onSave(){
  fOwn.setError('');const t=tipOf();
  if(Number.isNaN(t)||t<0){fOwn.setError('金額を入れてください（例：20 または 7.50）。');own.focus();return '入力を確認してください。';}
  ok(round2(t),!!keep?.checked);}});
 node.classList.add('rough-cust-dialog');
}
// ---- 返金 (Jobber: a refund is made on one payment. A card payment goes back through the payment company; cash and cheques
// are given back outside and recorded) ----
const ONLINE=['決済リンク','自動の引き落とし','保存したカード'];
const byCompany=how=>ONLINE.includes(how);
// 決済の手数料 (Jobber Payments' Transactions: Fee and Payout #, https://help.getjobber.com/hc/en-us/articles/115009611927-Jobber-Payments-Reports ):
// each card payment keeps the payment company's fee (fee: dollars, GST included), the payout it went out in (payoutId) and
// that payout's day (payoutDate). 集計レポート reads them. The sample company is Stripe in Australia
// (https://stripe.com/au/pricing): 1.65% + A$0.30 online (決済リンク・自動の引き落とし・保存したカード), 1.65% + A$0.10 on the
// terminal (カード（決済端末）), with GST added on the fee (https://support.stripe.com/questions/taxes-on-stripe-fees-for-australia-based-businesses ).
// Paid out daily, two business days after the payment (Stripe's settlement timing for Australia, https://docs.stripe.com/payouts ),
// one payout a day. Cash, a bank transfer and その他 have no fee (fee 0, no payout).
const FEE_RATE={online:[0.0165,0.30],terminal:[0.0165,0.10]};
const feeKind=how=>ONLINE.includes(how)?'online':how==='カード（決済端末）'?'terminal':null;
const payoutDay=t=>{const [y,m,d]=companyDay(t).split('-').map(Number),x=new Date(Date.UTC(y,m-1,d));for(let n=0;n<2;){x.setUTCDate(x.getUTCDate()+1);if(x.getUTCDay()%6)n++;}return companyNoon(x.toISOString().slice(0,10));};
function feeOn(p){const k=feeKind(p.how);if(!k||!(p.sum>0))return {fee:0};const [pct,fix]=FEE_RATE[k],out=payoutDay(gotAt(p));
 return {fee:round2((p.sum*pct+fix)*1.1),payoutId:'PO-'+companyDay(out).replaceAll('-',''),payoutDate:out};}
// A payment without its fee yet (new, or its method or amount put right): worked out now.
// A month of a 定期 is one payment at the payment company, with one fee: each visit's part carries its share of it, and the
// part of the visits not made yet carries the rest (unmadePays).
const monthPay=(b,p)=>{const m=Object.entries(seriesOf(b)?.bills||{}).find(([k])=>p.label===billLabel(k)&&billPays(b.series&&seriesOf(b).bills[k]).some(q=>q.t===p.t&&q.how===p.how));return m?billPays(m[1]).find(q=>q.t===p.t&&q.how===p.how):null;};
const partsOf=(id,p)=>seriesBookings(id).flatMap(y=>y.pays||[]).filter(q=>q.label===p.label&&q.t===p.t&&q.how===p.how&&q.fee!=null);
const feesOn=b=>{let moved=false;for(const p of b.pays||[])if(p.fee==null){const q=monthPay(b,p);
 if(q){const f=feeOn(q),was=partsOf(b.series,p).reduce((n,x)=>n+x.sum,0),at=v=>round2(f.fee*Math.min(1,v/q.sum));Object.assign(p,f,{fee:round2(at(was+p.sum)-at(was))});}else Object.assign(p,feeOn(p));moved=true;}
 for(const x of tipsOf(b))if(x.fee==null){Object.assign(x,tipOwn(x)?{fee:0}:tipFee(b,x));moved=true;}return moved;};
// A tip the company took by card reaches the bank with the payouts too. Added on the payment link it is part of that one payment,
// so its fee is what it adds to the payment's own; taken on the terminal it is a payment of its own.
const tipFee=(b,x)=>{const p=x.online?(b.pays||[]).filter(p=>p.how===x.how&&p.t<=x.t).at(-1):null;return p?{...feeOn(x),fee:round2(feeOn({...p,sum:round2(p.sum+x.sum)}).fee-feeOn(p).fee),with:p.t}:feeOn(x);};
function unmadePays(s,k){return billOpen(s,k).map(p=>{const q=billPays(s.bills[k]).find(q=>q.t===p.t&&q.how===p.how),f=feeOn(q);return {...p,...f,label:'定期の前払い',fee:Math.max(0,round2(f.fee-partsOf(s.id,{...p,label:billLabel(k)}).reduce((n,x)=>n+x.fee,0)))};});}
const REFUND_CARD='決済会社で、元のカードに返金します。';
const TERMINAL_BACK='・カード（決済端末）の支払い：先に決済端末で、元のカードに返金します。その後に、ここで記録します。\n　ここで記録するだけでは、お金は戻りません。\n';
// What is left to give back of each payment. A refund keeps the payment it was made on (its place in pays: a payment is not
// deleted once money was given back); one kept before that is taken from the latest payments first.
function payBack(b){
 const list=(b.pays||[]).map((p,i)=>({p,i,left:p.sum}));let loose=0;
 for(const r of b.refunds||[]){const x=r.pay!=null?list[r.pay]:null;if(x)x.left-=r.sum;else loose+=r.sum;}
 for(const x of [...list].reverse()){const v=Math.min(Math.max(0,x.left),loose);x.left-=v;loose-=v;}
 return list.map(x=>({...x,left:round2(Math.max(0,x.left))}));
}
const payLeft=b=>payBack(b).filter(x=>x.left>0.004);
// A payment given back in part or in full (Jobber: Partially Refunded, Refunded). The 残り stays as it is.
// A card refund waits for the payment company's word that it is done (本番: its webhook); one kept before that was done.
const refundTag=x=>!byCompany(x.how)&&!x.sent?'—':el('span',{class:'rough-bk-status is-finished',text:x.sent&&!x.done?'手続き中':'完了'});
const backTag=x=>x.left<=0.004?'返金済み':x.left<x.p.sum-0.004?'一部返金':'';
// Where a refund of v with no payment chosen comes from (作業完了's 差額): the latest payments first, as payLeft takes a
// refund kept before payments were named. Its payment when one covers it all; card when any of it goes back by card.
function backFrom(b,v){
 let rest=v;const used=[];for(const x of [...payLeft(b)].reverse()){if(rest<=0.004)break;used.push(x);rest-=Math.min(rest,x.left);}
 return {...(used.length===1?{pay:used[0].i,how:used[0].p.how}:{}),card:used.some(x=>byCompany(x.p.how))};
}
// 全額前払い・1か月ごと: money given back before the work lowers no price (it is asked for again after the work), so the month's
// receipt still has it. When the price then turns out lower (cut on the day, or the visit called off), that part of the receipt
// is to be lowered too: with the next refund's note, or by a note of its own when nothing is left to give back (squareMonth).
// gap: the part so lowered, kept on the refund.
function unlowered(b,price=charge(b)){
 if(!monthAhead(b)||!b.refunded||basesOf(b).length)return 0;
 const paper=monthPaper(b);if(!paper)return 0;const own=monthLines(b,monthKeyOf(b)).own,share=(b.pays||[]).filter(p=>p.label===own).reduce((n,p)=>n+p.sum,0);
 return round2(Math.max(0,share-(b.refunds||[]).reduce((n,r)=>n+(r.paper?r.sum:0)+(r.gap||0),0)-Math.max(0,heldNow(b),price)));
}
function squareMonth(b,why,t){
 const gap=unlowered(b);if(!(gap>0.004)||heldNow(b)>charge(b)+0.004)return;
 const k=refundPaper(b,{...monthPaper(b),sum:gap},why,t);b.refunds.at(-1).gap=gap;
 note(b,(k.startsWith('adjust@')?'調整書（'+docNo(b,k)+'）':'返金を載せた領収書（'+docNo(b,k)+'）')+'を作りました','',b.status==='done'?'take':'cancel');
}
// The papers a refund of v lowers, each by how much: [{k, made, sum}], almost always one (papersOf: the paper the payment is on;
// two only when one payment paid both and neither can take it all). None before all of it came (K4 of the table: the price
// stays, the 残り grows), and none for money given back over what was sold: a cancelled booking's money over its fee (the fee's
// receipt stands), and after the work what came in over the final amount (the sale stays the same, as 今すぐ差額を返金する at
// 作業を完了 only lists it on the receipt). A visit paid with its month (定期・1か月ごと) lowers the month's receipt, cancelled
// (お休み・取り消した回) or not; one paid ahead and cut on the day lowers it by all of v, as that receipt has the price before.
function refundOn(b,v,pay){
 if(b.status!=='cancelled'&&left(b)>(b.status==='done'?0.004:-0.004))return [];
 const at=(b.refunds||[]).length,cancelled=b.status==='cancelled';
 return papersOf(b,[...(b.refunds||[]),{t:later(b),sum:v,...(pay!=null?{pay}:{})}]).flatMap(s=>{
  const x=s.refunds.find(y=>y.i===at),on=s.month?monthPaper(b):s.made?{k:s.k,made:s.made}:null;if(!x||!on||cancelled&&!s.month||!s.month&&b.status!=='done')return [];
  const sum=s.month&&(cancelled||monthAhead(b))?round2(x.sum+unlowered(b)):x.low;return sum>0.004?[{...on,sum}]:[];});
}
// What the refund's mail carries: an adjustment note when the paper it lowers was a tax invoice, else that paper made again.
const refundKind=on=>!on?'':gstIncluded(on.made.issuer||companySnapshot())?'adjust':on.k.startsWith('monthrc@')?'monthrc':'receipt';
const refundFiles=(b,list)=>list.map((on,i)=>refundFile(b,on,i));
const refundFile=(b,on,i=0)=>{const kind=refundKind(on);
 if(kind==='adjust'){const k='adjust@'+((b.adjusts||[]).length+1+i);return {k,name:fileName(b,k)};}
 if(kind==='monthrc'){const x=seriesOf(b).bills[on.k.slice(8)];return {k:on.k,name:fileName(b,on.k,{rev:nextMonthRev(b,on.k.slice(8),'monthrc')})};}
 return {k:'receipt',name:fileName(b,'receipt',null)};};
const refundLabel=(b,over,v)=>b.status==='cancelled'?(b.cancelBy==='skip'?'お休みの返金':b.cancelBy==='business'?'取り消した予約の返金':'キャンセルの返金'):b.status==='done'&&over>0.004&&v<=over+0.004?'差額の返金':'返金';
function refund(b,redraw,pay=null){
 const watch=moneyWatch(b,redraw,{back:()=>refundable(b)});
 const most=refundable(b),over=b.status==='done'?Math.max(0,round2(taken(b)-(b.refunded||0)-amount(b))):0,from=payLeft(b),cap=x=>round2(Math.min(x.left,most));
 if(!from.length)return;
 const payText=x=>gotText(x.p)+'　'+money(x.p.sum)+'　'+payName(x.p)+'・'+x.p.how;
 const pick=el('select',{'aria-label':'返金する支払い'},from.map((x,i)=>el('option',{value:String(i)},payText(x))));
 // The payment whose row it was opened from; else the last payment: what came in last is what is usually given back (a
 // difference, the payment before the work).
 const at=pay==null?-1:from.findIndex(x=>x.i===pay);pick.value=String(at<0?from.length-1:at);
 const chosen=()=>from[Number(pick.value)]||from.at(-1),mostNote=el('p',{class:'root-setting-help'});
 const fp=field('返金する支払い',from.length>1?pick:el('p',{class:'rough-bk-nowdate',text:payText(from[0])}),600);
 const input=el('input',{type:'number',min:'0.01',step:'0.01'}),f=field('返金する金額（$）',input,292,mostNote);
 const why=el('input',{type:'text',maxlength:'120',placeholder:'例：作業の一部を行わなかったため'}),fw=field('理由',why,600);
 const preview=mailPeek(),amt=()=>Number(input.value)>0?round2(Number(input.value)):0;
 // Until an amount is typed, the example leaves it blank; its papers are those of what is usually given back.
 const usual=x=>over>0.004?round2(Math.min(over,cap(x))):cap(x);
 const sync=()=>{const x=chosen(),v=amt(),on=refundOn(b,v||usual(x),x.i),files=refundFiles(b,on);
  input.max=String(cap(x));
  mostNote.textContent='返金できる残りの金額：'+money(cap(x))+(over>0.004?'（予約の合計との差額：'+money(over)+'）':'');
  preview.put(mailWith(b,'refund-mail',files.map(x=>x.k),baseOf(b),{...values(b),'返金の金額':v?money(v):'（返金する金額）','返金の理由':why.value.trim()||'（返金の理由）','添付の書類':files.length?(refundKind(on[0])==='adjust'?'調整書':'領収書'):'なし'},false,'',files.length?files.map(x=>x.name):null));};
 const part=refundAmount(input,()=>cap(chosen()),()=>over>0.004?round2(Math.min(over,cap(chosen()))):0);
 pick.addEventListener('change',()=>{part.fill();sync();});for(const x of [input,why])x.addEventListener('input',sync);sync();
 // The tip says only what fits this booking: the ways its payments came in, and the paper its refund carries.
 const hows=new Set(from.map(x=>byCompany(x.p.how)?'card':feeKind(x.p.how)==='terminal'?'terminal':'hand')),on=refundOn(b,most)[0],kind=refundKind(on);
 const paperLine=kind==='adjust'?'請求書か領収書を作った後の返金なので、返金した分の調整書（Adjustment note）を添付します。\n税務署（ATO）の決まりで、GSTを申請している会社は、Tax invoice（GSTの書かれた請求書・領収書）の金額を減らした時に、調整書を出します。'
  :kind?'返金を載せた'+(kind==='monthrc'?'1か月分の':'')+'領収書を作り直して、添付します。\n前の領収書は、書類の欄に「前の版」として残ります。'
  :b.status==='cancelled'?'キャンセル料を差し引いた残りの返金なので、書類は付きません。':over>0.004?'受け取りすぎた分の返金なので、書類は付きません。\n売った金額は変わらないためです。':b.status==='done'?'まだ残りがあるので、代金は変わらず、書類は付きません。\n返した分だけ、残りが増えます。':monthAhead(b)?'お金を返すだけで、代金は変わりません。\n書類は付きません。返した分は、作業の後にもう一度受け取ります。\n\nこの回の代金を下げる時は、作業を完了する時に、明細の金額を下げます。\n次に作る予約から下げる時は、「金額・請求を変更」を使います。':'書類を作る前の返金なので、書類は付きません。';
 const overLine=on&&over>0.004?'\n予約の合計との差額（'+money(over)+'）までは、書類は付きません。差額を超えて返す分だけ、書類に載ります。':'';
 roughDialog('返金',from.length>1?mailForm(fp,el('div',{class:'root-setting-row'},part.node,f),fw):mailForm(fp,part.node,f,fw),{width:from.length>1?640:334,left:preview.see,saveLabel:'確定',
  tip:'今は、'+money(round2(taken(b)-(b.refunded||0)))+'を受け取り済みです。\n\n① '+(from.length>1?'返金する支払いを選びます。\n② ':'')+'「全額」か「一部」を選びます。\n'+(from.length>1?'③ ':'② ')+'「一部」の時は、返す金額を入れます。\n'+(from.length>1?'④ ':'③ ')+'理由を入れます。お客様へのメールに載ります。\n'+(from.length>1?'⑤ ':'④ ')+'「確定」を押し、金額を確かめて「はい」を押します。\n\n'
   +(hows.has('card')?'・決済リンク・自動の引き落としの支払い：決済会社に頼み、元のカードに返金します。取り消せません。\n　カードの明細に戻るまで、5〜10営業日ほどかかります。\n':'')+(hows.has('terminal')?TERMINAL_BACK:'')+(hows.has('hand')?'・現金・振込などの支払い：お客様にお返しした後に、記録します。\n':'')
   +'\nお客様に、メールが10分後に届きます。\n届く文は、「メールを表示」で見られます。\n'+(hows.has('card')?'決済会社に頼んだ返金は、完了した時に「'+mailLabel('refund-done')+'」も届きます。\n':'')+paperLine+overLine,async onSave(){
  if(watch.moved())return watch.tell();
  const x=chosen(),v=amt(),text=why.value.trim();f.setError('');fw.setError('');if(!part.ok())return '入力を確認してください。';
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(v>cap(x)+1e-9){f.setError(money(cap(x))+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(!text){fw.setError('理由を入れてください。お客様へのメールに載ります。');why.focus();return '入力を確認してください。';}
  const card=byCompany(x.p.how),file=refundFiles(b,refundOn(b,v,x.i))[0];
  if(!await confirmPopup('返金を確定',[money(v)+(card?' を返金しますか？':' の返金を記録しますか？'),'お支払い：'+payName(x.p)+payHow(x.p.how),card?REFUND_CARD:'お客様にお返ししたことを記録します。',...(card?['決済会社への返金は、取り消せません。']:[]),'お客様に「'+mailLabel('refund-mail')+'」のメールが届きます'+(file?'（'+(file.k.startsWith('adjust@')?'調整書':'領収書')+'を添付）':'')+'。'],{go:!card}))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),label=refundLabel(b,over,v),on=refundOn(b,v,x.i),gap=on.some(y=>y.k.startsWith('month'))?unlowered(b):0;giveBack(b,v,label,{pay:x.i,how:x.p.how});if(gap>0.004)b.refunds.at(-1).gap=gap;reopenMonth(b,v,later(b));
  const t=later(b),ks=on.map(y=>refundPaper(b,y,text,t)).filter(Boolean),k=ks[0];if(k)b.refunds.at(-1).paper=paperRef(b,k);
  logWith(b,t,'refund-mail',ks,{'返金の金額':money(v),'返金の理由':text,'添付の書類':!k?'なし':k.startsWith('adjust@')?'調整書':'領収書'});
  for(const k of ks)note(b,(k.startsWith('adjust@')?'調整書（'+docNo(b,k)+'）':'返金を載せた領収書（'+docNo(b,k)+'）')+'を作りました','',b.status==='done'?'take':'pay');
  redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+money(v)+' を返金しました',card);}});
}
// ---- the customer's answer to a proposed date or a changed amount ----
// 「はい」 in the mail, or told by phone or in person and recorded by the business (Jobber: Mark as approved). Either way the
// booking goes on as after the mail's 「はい」: the payment link, or the booking is fixed.
// A visit whose payment comes so many days before it gets no link yet: its date and how it is paid go in 「次回のご予約のお知らせ」.
const payMail=b=>leadVisit(b)?'next-visit':'payment-link';
const nextMail=b=>owesFirst(b)?payMail(b):'booking-fixed';
function saidYes(b,text){settleOptions(b);note(b,text,'','date');b.late=false;const type=nextMail(b);if(type!=='booking-fixed'){b.status='unpaid';log(b,later(b),type);}else{b.status='fixed';log(b,later(b),'booking-fixed');}}
// 都合が悪い with a short line from the customer, about the date (the quote has its own 変更を頼む below): back to 日時未確定, and 対応が必要 shows the line.
function saidNo(b,text,words){note(b,text+(words?'：「'+words+'」':''),'warn','date');Object.assign(b,crewOff(b),{status:'pick',at:null,late:false,staff:'',car:'',declined:{t:later(b),words:words||''}});}
const NO_SAMPLE='その日は仕事で家にいません。来週の午後なら大丈夫です。';
// ---- 見積書の承認 (Jobber: quote approval in client hub) ----
// The mail waiting for 「はい」 carries the quote: the customer can approve it, or ask for changes with a line of text.
const awaited=b=>[...(b.mails||[])].reverse().find(m=>['date-confirm','date-ask','quote-yes'].includes(m.type));
// A request to change stands for the quote it was made on: a newer mail waiting for 「はい」 (a date proposed again) ends it.
const asking=b=>statusOf(b)==='offered'&&!!b.changeAsk&&b.changeAsk.t>=(awaited(b)?.t??0);
const quoteWaits=b=>quoteOn()&&b.quote!=null&&!!awaited(b)?.files?.includes('quote');
// 変更を頼む (Request changes): the line goes to 受付's お客様からの返信 and to 対応が必要; the quote waits to be amended and sent again.
function requestChange(b,words){const t=later(b);b.changeAsk={t,words};b.inbox=[...(b.inbox||[]),{t,text:words,kind:'change'}];note(b,'お客様が見積書の変更を頼みました：「'+words+'」','warn','date');}
const CHANGE_SAMPLE='2階の机は自分で処分するので、運ばなくて大丈夫です。その分、金額を下げてもらえますか？';
// The customer's page (the mail's 「内容を確認する」): only this booking, as the work check on site.
function askChange(b,redraw){
 const text=el('textarea',{rows:'4',maxlength:'500','aria-label':'ご依頼の内容'});text.value=CHANGE_SAMPLE;
 const ft=field('ご依頼の内容',text,480);
 const node=roughDialog('変更のご依頼',el('div',{class:'rough-cust'},el('p',{class:'rough-cust-company',text:companySnapshot().name}),
  el('p',{class:'rough-cust-lead',text:'お見積もりについて、変更してほしいことをお書きください。\n担当者が見積書を直して、もう一度お送りします。'}),ft),{width:560,saveLabel:'送る',ask:false,onSave(){
  const words=text.value.trim();ft.setError('');if(!words){ft.setError('ご依頼の内容を入力してください。');text.focus();return '入力を確認してください。';}
  requestChange(b,words);redraw();toast('見本：お客様が「変更を頼む」を押しました');}});
 node.classList.add('rough-cust-dialog');setTimeout(()=>text.focus());
}
// 承認の時のサイン (Jobber: Require client signatures): after 「はい」 the customer types the name and signs; the signature is kept
// at the bottom of the quote (its PDF), and a quote changed later loses it.
function approveSigned(b,redraw){
 const pad=signPad(),signError=el('p',{class:'rough-cust-error',hidden:true}),name=el('input',{type:'text',maxlength:'60',autocomplete:'off','aria-label':'お名前'}),ok=el('input',{type:'checkbox'});
 pad.node.addEventListener('pointerdown',()=>{signError.hidden=true;});
 const fn=field('お名前',name,292),agreeError=el('p',{class:'rough-cust-error',hidden:true});
 const row=(k,x,strong)=>el('div',{class:'rough-cust-row'+(strong?' is-total':'')},el('span',{text:k}),el('strong',{text:x}));
 const node=roughDialog('お見積もりのご承認',el('div',{class:'rough-cust'},el('p',{class:'rough-cust-company',text:companySnapshot().name}),
  el('p',{class:'rough-cust-lead',text:'お見積もりの内容と金額をご確認のうえ、お名前の入力とサインをお願いします。'}),
  el('div',{class:'rough-cust-table'},row('受付番号',b.no),row('予約日時',when(b.at)),...itemsOf(b).map(x=>row(x.name+(x.qty!==1?' × '+x.qty:''),money(lineSum(x)))),row('お見積もり金額'+inGst('（GST込み）'),money(b.quote),true)),
  fn,el('div',{class:'rough-cust-signfield'},el('span',{class:'rough-cust-signlabel',text:'サイン'}),pad.node,signError),el('label',{class:'rough-cust-agree'},ok,el('span',{text:'お見積もりの内容と金額を承認します'})),agreeError),
  {width:560,saveLabel:'承認',ask:false,onSave(){
  const x=name.value.trim();fn.setError('');agreeError.hidden=true;signError.hidden=true;
  if(!x){fn.setError('お名前を入力してください。');name.focus();return '入力を確認してください。';}
  if(!pad.used()){signError.textContent='サインをお願いします。';signError.hidden=false;return '入力を確認してください。';}
  if(!ok.checked){agreeError.textContent='内容と金額を確かめたら、チェックを入れてください。';agreeError.hidden=false;ok.focus();return '入力を確認してください。';}
  const img=pad.image();b.quoteSign={name:x,img,t:later(b)};freeze(b);
  if(b.docs?.quote?.page)b.docs={...b.docs,quote:{...b.docs.quote,page:{...b.docs.quote.page,sign:{name:x,img,caption:'お客様の承認',text:'お見積もりの内容と金額を承認しました。'}}}};
  saidYes(b,'お客様が「はい」を押し、見積書にサインしました（'+x+' 様）');redraw();toast('見本：お客様が「はい」を押してサインしました');}});
 node.classList.add('rough-cust-dialog');setTimeout(()=>name.focus());
}
// オプション: a 値引き in % follows the lines chosen (Jobber's percentage deposit and discount follow the selection); one in $
// is at most their total.
function redoDiscount(b){
 const d=allItems(b).find(isDiscount);if(!d)return;const base=itemsTotal([...itemsOf(b).filter(x=>!isDiscount(x)),...extraLines(b)]);
 d.unit=-(d.discount.kind==='%'?round2(base*Math.min(100,d.discount.v)/100):Math.min(round2(d.discount.v),base));
}
// The customer's answer (「はい」, or paying before the work) settles the options: the chosen ones stay as ordinary lines, the
// others are removed (Jobber: "Selected items become regular line items on the job. Unselected items are removed."). The quote
// keeps its copy as sent and chosen.
function settleOptions(b){
 if(!hasOptions(b))return;freeze(b);
 b.items=allItems(b).filter(picked).map(({opt,pick,...x})=>x);
}
// The customer's page (the mail's 「内容を確認する」): each オプション with a box; the total follows (Jobber's client hub).
function chooseOptions(b,redraw){
 const boxes=new Map(),total=el('strong'),list=allItems(b).filter(x=>!isDiscount(x));
 const now=()=>allItems(b).map(x=>boxes.has(x)?{...x,pick:boxes.get(x).checked}:{...x});
 const sum=()=>{const c={...b,items:now()};redoDiscount(c);total.textContent=money(workSum(c));};
 const row=x=>{const own=x.opt?el('input',{type:'checkbox','aria-label':x.name+'を選ぶ'}):null;if(own){own.checked=!!x.pick;boxes.set(x,own);own.addEventListener('change',sum);}
  return el('div',{class:'rough-cust-row rough-cust-optrow'},el('span',{},own?el('label',{class:'rough-cust-opt'},own,el('span',{text:x.name})):el('span',{text:x.name}),x.qty!==1?' × '+x.qty:''),el('strong',{text:money(lineSum(x))}));};
 const off=allItems(b).find(isDiscount);
 sum();
 const node=roughDialog('お見積もりの内容',el('div',{class:'rough-cust'},el('p',{class:'rough-cust-company',text:companySnapshot().name}),
  el('p',{class:'rough-cust-lead',text:'オプションの作業は、ご希望のものにチェックを入れてください。\n合計の金額が変わります。'}),
  el('div',{class:'rough-cust-table'},el('div',{class:'rough-cust-row'},el('span',{text:'受付番号'}),el('strong',{text:b.no})),...list.map(row),off?el('div',{class:'rough-cust-row'},el('span',{text:off.name}),el('strong',{text:off.discount.kind==='%'?off.discount.v+'%':'−'+money(off.discount.v)})):null,
   el('div',{class:'rough-cust-row is-total'},el('span',{text:'お見積もり金額'+inGst('（GST込み）')}),total))),
  {width:560,saveLabel:'決める',ask:false,onSave(){
  const items=now(),was=workSum(b);freeze(b);b.items=items;redoDiscount(b);b.quote=workSum(b);
  if(b.docs?.quote)b.docs={...b.docs,quote:{...b.docs.quote,page:null,value:undefined}};freeze(b);
  const chosen=items.filter(x=>x.opt&&x.pick).map(x=>x.name);
  note(b,'お客様が、オプションを選びました（'+(chosen.length?chosen.join('・'):'なし')+'）。合計 '+money(b.quote)+(Math.abs(was-b.quote)>0.004?'（前は '+money(was)+'）':''),'','date');
  redraw();toast('見本：お客様がオプションを選びました');}});
 node.classList.add('rough-cust-dialog');
}
const ANSWER_HOW=['電話','問い合わせフォーム','対面','SMS','その他'];
// Jobber's 「Mark as approved」: the customer said yes by phone or the contact form, not with the mail's 「はい」 (2026-12-12 本人「承認とか、そういう分かりやすいCTA」).
const APPROVE_TIP='メールの「はい」ではなく、問い合わせフォームや電話などで、事業所がお客様の返事を受けた時に押してください。\n\nお客様がメールで「はい」を押した時と、同じように進みます。\n都合が悪いと言われた時は、「日時を変更」を押します。';
function recordAnswer(b,r){
 const how=el('select',{'aria-label':'お客様の返事を受けた方法'},ANSWER_HOW.map(x=>el('option',{value:x},x)));
 roughDialog('お客様の承認を記録',mailForm(el('p',{class:'rough-bk-nowdate',text:'提案した予約：'+when(b.at)+(asksYes(b)?'（見積もり金額 '+money(amount(b))+'）':'')}),field('お客様の返事を受けた方法',how,292)),
  {width:334,left:mailPeek(mailWith(b,nextMail(b),[],{...baseOf(b),linked:new Date(later(b)+MAIL_WAIT)},values(b),false)).see,saveLabel:'確定',tip:'今は、お客様の返事を待っています。\n電話などで「はい」と返事をもらった時に使います。\n\n① 返事を受けた方法を選びます。\n② 「確定」を押します。\n\n'+(owesFirst(b)&&autoVisit(b)?'お客様に、メールが届きます。\n自動の引き落としが完了すると、予約が確定します。':owesFirst(b)&&leadVisit(b)?'お客様に、メールが届きます。\n支払いが済むと、予約が確定します。':owesFirst(b)?'お客様に、決済リンクのメールが届きます。\n支払いが済むと、予約が確定します。':'予約が確定し、お客様にメールが届きます。')+'\n届く文は、「メールを表示」で見られます。\n\n'+WAIT_LINE,onSave(){
  const mark=hold(b);saidYes(b,'お客様が'+how.value+'で「はい」と返事をしました（事業所が記録）');
  r();offerUndo(mark,r,'受付番号 '+b.no+'：お客様の承認を記録しました');}});
}
// ---- 日時を取り消す (Housecall Pro: Unschedule) ----
// A fixed date is taken off and the booking goes back to 日時未確定: the assignment comes off, a payment link sent stops
// working, and money received stays (choosing a date again does not ask for it again). Telling the customer is chosen each
// time (Housecall Pro tells no one). A 定期 visit moves with 日時を変更 or この回をスキップ (Housecall Pro: a recurring job cannot be
// unscheduled); a booking with added dates keeps them.
const canUnset=b=>!isRec(b)&&b.status!=='cancelled'&&['unpaid','fixed'].includes(statusOf(b))&&!(b.extra||[]).length;
function unsetDate(b,r){
 const old=b.at,tell=sw(el('select',{'aria-label':'お客様へのお知らせ'},el('option',{value:'yes'},'知らせる'),el('option',{value:'no'},'知らせない'))),preview=mailPeek();
 const sync=()=>preview.put(tell.value==='yes'?mailWith(b,'date-unset',[],baseOf(b),{...values(b),'変更前の日時':when(old),'お預かり':keptMoney(b)},false):null);
 tell.addEventListener('change',sync);sync();
 roughDialog('日時を取り消す',mailForm(el('p',{class:'rough-bk-nowdate',text:'今の予約日時：'+when(old)}),field('お客様へのお知らせ',tell,292)),
  {width:334,left:preview.see,cancelLabel:'閉じる',drop:true,saveLabel:'取り消す',tip:'今の予約日時は、'+when(old)+'です。\n新しい日時を、まだ決められない時に使います。\n\n① お客様に知らせるかを選びます。\n② 「取り消す」を押し、確かめて「はい」を押します。\n\n予約は残り、「'+STATE.noDate+'」に戻ります。\n割り当ては解除され、送った決済リンクは使えなくなります。\n受け取ったお金は、そのまま預かります。日時を確定し直しても、もう一度は請求しません。\n\n'+WAIT_LINE,async onSave(){
  if(!await confirmPopup('日時を取り消す',['予約日時を取り消しますか？',when(old)+'（受付番号 '+b.no+'）',...leavingText(b,''),'「'+STATE.noDate+'」に戻ります。',tell.value==='yes'?'お客様に「'+mailLabel('date-unset')+'」のメールが届きます。':'お客様には知らせません。']))return false;
  const mark=hold(b),dropped=dropWaiting(b),linked=statusOf(b)==='unpaid';
  Object.assign(b,{status:'pick',at:null,staff:'',car:'',overdue:false,failed:false,late:false});delete b.pick;
  note(b,'予約日時（'+when(old)+'）を取り消し、日時未確定に戻しました','warn','date');
  if(dropped.length)note(b,'送信を待っていたメール（'+dropped.join('・')+'）は、送らずに取りやめました','','date');
  if(linked)note(b,'お客様に送った決済リンクを、使えなくしました','','date');
  if(tell.value==='yes')logWith(b,later(b),'date-unset',[],{'変更前の日時':when(old),'お預かり':keptMoney(b)});
  r();offerUndo(mark,r,'受付番号 '+b.no+'：予約日時を取り消しました');}});
}
// Taking the date off or cancelling stops the mails still waiting from the step before (they speak of that date): they are
// not sent, and the line 「〇時に送ります」 goes. Returns their names, for the booking's log. Those of a step that cannot be
// taken back (a card refund: the money has gone back) are sent all the same.
function dropWaiting(b){
 if(b.pending?.final){release(b,true);return [];}
 if(!b.pending)return [];const gone=(b.mails||[]).filter(m=>m.wait);
 b.mails=(b.mails||[]).filter(m=>!m.wait);delete b.pending;SENDS.delete(b.no);return gone.map(m=>'「'+mailLabel(m.type)+'」');
}
// ---- 下見 (Jobber: an assessment on the request, before the quote) ----
// Only for a vendor who gives quotes, before the date is decided on the first visit. The person sent is chosen as for a
// booking (working the whole of it, not on another booking), and the customer is told by mail, 10 minutes later.
const canSurvey=b=>quoteOn()&&b.status!=='cancelled'&&statusOf(b)==='pick'&&!b.survey&&visitN(b)<=1;
function surveyDialog(b,r){
 const was=b.survey,at0=was?.at||'';
 const date=el('input',{type:'date',min:keyDay(NOW),value:at0.slice(0,10)}),time=el('input',{type:'time',step:'300',value:at0.slice(11,16)});
 const len=lenSelect(was?.len??1,'所要時間'),who=el('select',{'aria-label':'担当'}),none=el('p',{class:'root-setting-help',hidden:true}),preview=mailPeek();
 const fd=field('日付',date,292),ft=field('時刻',time,292),fw=field('担当',who,292),job=el('textarea',{rows:'2',maxlength:'400'}),fj=field('担当への指示',job,600);job.value=was?.job||'';
 const atOf=()=>date.value&&time.value?date.value+'T'+time.value:null;
 // The people free follow the date, the time and the length.
 const refill=()=>{const v=who.value||was?.staff||'',at=atOf();who.replaceChildren(...staffSelect(b,at,Number(len.value)).childNodes);who.value=[...who.options].some(o=>o.value===v)?v:'';
  none.textContent=at&&who.options.length<2?'この日時に、所要時間の間ずっと働ける人がいません。':'';none.hidden=!none.textContent;};
 const sync=()=>{for(const f of [fd,ft,fw])f.setError('');refill();const at=atOf();preview.put(mailWith(b,'survey-fixed',[],baseOf(b),{...values(b),'下見の日時':at?when(at):'（選んだ日時）'},false));};
 for(const x of [date,time])x.addEventListener('input',sync);len.addEventListener('change',sync);sync();
 roughDialog(was?'下見を変更':'下見を追加',mailForm(fd,ft,field('所要時間',len,292),fw,none,fj),
  {width:334,left:preview.see,saveLabel:was?'変更':'確定',tip:(was?'今の下見は、'+when(was.at)+'です。':'写真だけで見積もれない時に、先に現地を見に行きます。')+'\n\n① 日付・時刻・所要時間を入れます。\n② 担当を選びます。\n③ 「'+(was?'変更':'確定')+'」を押します。\n\n'+(was?'日時を変えた時は、お客様にメールが届きます。\n日時を変えない時は、メールを送りません。':'お客様に、メールが届きます。\n下見の後に「完了」を押すと、予約日時を確定できます。')+'\n届く文は、「メールを表示」で見られます。\n\n選べるのは、その間ずっと働けて、ほかの予約がない人だけです。\n\n担当への指示は、担当のスタッフの画面に出ます。お客様には届きません。',async onSave(){
  const at=atOf();fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');fw.setError(who.value?'':'担当を選んでください。');if(at&&at!==was?.at&&pastTime(at)){fd.setError(PAST);date.focus();return '入力を確認してください。';}
  const bad=!date.value?date:!time.value?time:!who.value?who:null;if(bad){bad.focus();return '入力を確認してください。';}
  if(was&&was.at===at&&was.staff===who.value&&was.len===Number(len.value)&&(was.job||'')===job.value.trim()){fd.setError('変更がありません。');date.focus();return '入力を確認してください。';}
  if((!was||was.at!==at||was.len!==Number(len.value))&&!await askTime(b,at,was?'下見を変更':'下見を追加','このまま'+(was?'変更':'確定')+'しますか？',Number(len.value)))return false;
  const mark=hold(b),t=later(b),moved=!was||was.at!==at;
  b.survey={at,len:Number(len.value),staff:who.value,t,...(job.value.trim()?{job:job.value.trim()}:{})};
  note(b,(was?'下見を変更しました：':'下見を追加しました：')+when(at)+'（'+hoursText(b.survey.len)+'・'+whoLabel(b.survey.staff)+'）','','survey');
  if(moved)logWith(b,t,'survey-fixed',[],{'下見の日時':when(at)});
  r();offerUndo(mark,r,'受付番号 '+b.no+'：下見を'+(was?'変更':'決め')+'ました');}});
}
function endSurvey(b,r){
 const memo=el('textarea',{rows:'3',maxlength:'400'});
 roughDialog('下見を完了',mailForm(el('p',{class:'rough-bk-nowdate',text:'下見の日時：'+when(b.survey.at)+'（'+whoLabel(b.survey.staff)+'）'}),field('下見のメモ（任意）',memo,600)),
  {width:334,saveLabel:'完了',tip:'① 見てきたことを、メモに書きます。\n② 「完了」を押します。\n\n見積書を付けて、予約日時を確定できるようになります。\nメモは社内だけに残ります。お客様へのメールも送りません。',onSave(){
  const mark=hold(b),text=memo.value.trim();b.survey={...b.survey,done:{t:later(b),memo:text}};
  note(b,'下見を完了しました'+(text?'（'+text+'）':''),'','survey');r();offerUndo(mark,r,'受付番号 '+b.no+'：下見を完了しました');setTimeout(()=>afterSurvey(b,r));}});
}
// What next, right after the 下見 (Jobber's 「Assessment completed」: Convert to Quote, Convert to Job, Archive, then Leave as it is).
// With quotes on, the quote comes before the date; 日時を確定 is on the card the page is back at.
function afterSurvey(b,r){
 const go=fn=>()=>{node.close();fn();};
 const node=plainDialog('下見が完了しました','次にすることを、すぐに始められます。\n\n・見積書を添付：見てきた内容で、金額を決めます。\n・他の日時を提案：お客様の希望の日時に行けない時に使います。\n・アーカイブ：引き受けない時に、一覧から外します。お客様には知らせません。\n\n「あとで決める」を押すと、予約のページに戻ります。',el('div',{class:'rough-next-list'},
  button(b.quote==null?'見積書を添付':'見積書を編集',go(()=>quoteDialog(b,r)),{class:'primary'}),button('他の日時を提案',go(()=>propose(b,r)),{class:'rough-side'}),
  canArchive(b)?button('アーカイブ',go(()=>archiveRequest(b,r)),{class:'rough-side'}):null),close=>[button('あとで決める',close)],440);
}
// A 下見 whose mail still waits is taken back with its mail (nothing is sent).
async function dropSurvey(b,r){
 if(b.pending?.stage==='survey')return takeBack(b,r);
 if(!await confirmPopup('下見を取り消す',['下見を取り消しますか？',when(b.survey.at)+'（受付番号 '+b.no+'）','お客様へのメールは送りません。','必要な時は、MSGで知らせてください。']))return;
 const mark=hold(b),old=b.survey.at;delete b.survey;note(b,'下見（'+when(old)+'）を取り消しました','warn','date');r();offerUndo(mark,r,'受付番号 '+b.no+'：下見を取り消しました');
}
// ---- 現場の連絡先 (Jobber: a client's or property's additional contact, such as a tenant, with the mails it gets;
// Housecall Pro: the job's contact) ----
// Who is at the site when it is not the customer. Staff call them on the day; the day-before reminder also goes to them
// when they have a mail address and the vendor says so. Every other mail goes to the customer only.
const canSite=b=>b.status!=='cancelled'&&statusOf(b)!=='done';
// The fields of 現場の連絡先, for its own window and 予約を作る.
function siteFields(v={}){
 const name=el('input',{type:'text',maxlength:'60',value:v.name||''}),phone=el('input',{type:'tel',maxlength:'30',value:v.phone||''}),mail=el('input',{type:'email',maxlength:'120',value:v.mail||''});
 const remind=sw(el('select',{'aria-label':'予約日時の前のお知らせ'},el('option',{value:'no'},'送らない'),el('option',{value:'yes'},'送る')));remind.value=v.remind?'yes':'no';
 const fn=field('名前',name,292),fp=field('電話番号',phone,292),fm=field('メールアドレス（任意）',mail,600),fr=field('予約日時の前のお知らせ',remind,292);
 return {name,fn,rows:[el('div',{class:'root-setting-row'},fn,fp),fm,fr],read:()=>({name:name.value.trim(),phone:phone.value.trim(),mail:mail.value.trim(),remind:remind.value==='yes'}),
  // The first field with a mistake; null when all can be kept.
  check(){const x=this.read();for(const f of [fn,fp,fm])f.setError('');
   const errs=[[!x.name,fn,name,'名前を入れてください。'],[!x.phone,fp,phone,'電話番号を入れてください。'],[!!x.mail&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.mail),fm,mail,'メールアドレスの形を確かめてください。'],[x.remind&&!x.mail,fm,mail,'お知らせを送る時は、メールアドレスを入れてください。']].filter(e=>e[0]);
   for(const [,f,,m] of errs)f.setError(m);return errs[0]?.[2]||null;}};
}
function siteDialog(b,r){
 const s=siteFields(b.site||{}),{fn,name}=s;
 roughDialog('現場の連絡先を編集',el('div',{class:'rough-form'},...s.rows),{saveLabel:'保存',
  tip:'依頼した人と、現場にいる人が違う時に入れます。\n例：入居者・管理会社の担当・ご家族\n\n① 名前と電話番号を入れます。\n② 予約日時の前のお知らせを、この人にも送るかを選びます。\n③ 「保存」を押します。\n\n担当のスタッフの画面に、この連絡先が出ます。\n見積書や請求書のメールは、依頼したお客様にだけ届きます。\n\n外す時は、全部の欄を空にして保存します。',async onSave(){
  const x=s.read();
  if(!x.name&&!x.phone&&!x.mail&&b.site){
   if(!await confirmPopup('現場の連絡先を外す',['現場の連絡先を外しますか？',b.site.name+'（受付番号 '+b.no+'）']))return false;
   const old=b.site.name;delete b.site;note(b,'現場の連絡先（'+old+'）を外しました','','got');r();toast('受付番号 '+b.no+'：現場の連絡先を外しました');return;}
  const bad=s.check();if(bad){bad.focus();return '入力を確認してください。';}
  if(b.site&&JSON.stringify(b.site)===JSON.stringify(x)){fn.setError('変更がありません。');name.focus();return '入力を確認してください。';}
  b.site=x;note(b,'現場の連絡先を '+x.name+'（'+x.phone+'）にしました','','got');r();toast('受付番号 '+b.no+'：現場の連絡先を保存しました');}});
}
// ---- 住所・サービス of a booking already made (rough-new-booking.js placeWindow) ----
// 受付 only shows them, so the way in stands beside 現場の連絡先. Before the work is done; the customer is not told (Jobber sends nothing).
async function placeDialog(b,r){
 const {placeWindow}=await import('./rough-new-booking.js');
 placeWindow(b,async x=>{
  const day=b.at?.slice(0,10),lacks=x.service!==b.service&&b.staff?(teamOf(b.staff)||[b.staff]).flatMap(p=>lacksFor(p,x.service,day||keyDay(NOW)).map(y=>lapseLine(p,y,day||keyDay(NOW)))):[];
  if(lacks.length&&!await confirmPopup('住所・サービス内容を編集',['このまま保存しますか？'],{extra:el('ul',{class:'rough-confirm-list'},lacks.map(t=>el('li',{text:t}))),go:true}))return false;
  const mark=hold(b),said=[];
  if(x.address!==b.address)said.push('現場の住所を '+b.address+' から '+x.address);
  if(x.kind!==b.kind)said.push('現場の区分を '+b.kind+' から '+x.kind);
  if(x.service!==b.service){said.push('サービス内容を '+b.service+' から '+x.service);
   // The time held for it was agreed with the people who go, and the amount with the customer: both stay.
   if(b.at)b.len=lengthOf(b);keepPlanItems(b);b.items=allItems(b).map(l=>l.name===b.service?{...l,name:x.service}:l);}
  Object.assign(b,{address:x.address,kind:x.kind,service:x.service});if(x.home)b.home=x.home;
  note(b,said.join('、')+' に変更しました','','got');r();offerUndo(mark,r,'受付番号 '+b.no+'：住所・サービス内容を保存しました');});
}
// ---- 明細を編集 after the date is fixed (Jobber: the pencil of the job's Product / Service, any time) ----
// The quote stays as the customer said yes to it; the booking's amount follows the lines, nothing is mailed, and a rest is taken after the
// work. Not a 定期 paid by the month ahead: its price is the month's (金額・請求を変更).
const canItems=b=>statusOf(b)==='fixed'&&b.status!=='cancelled'&&!monthAhead(b)&&b.final==null;
function itemsDialog(b,r){
 const watch=moneyWatch(b,r);
 const more=extraLines(b),was=itemsOf(b),ed=itemsEditor(b,was,{extras:more,onChange:()=>sync()}),sum=el('div',{class:'rough-bk-stats'}),f=field('明細（$'+inGst('・GST込み')+'）',ed.node,600),held=heldNow(b);
 const now=()=>itemsTotal([...ed.list(),...more]);
 const sync=()=>{f.setError('');const v=now(),gap=round2(v-held);sum.hidden=held<=0.004;sum.replaceChildren(...(held>0.004?[label('今の金額',money(amount(b))),label('受け取り済み',money(held)),label(gap<-0.004?'多く受け取った金額':'残り',money(Math.abs(gap)))]:[]));};sync();
 roughDialog('明細を編集',el('div',{class:'rough-form'},f,sum),{width:640,saveLabel:'保存',tip:'今の金額は、'+money(amount(b))+'です。\n作業の前に、内容や金額が変わった時に直します。\n\n① 行を足したり、直したりします。\n② 合計を確かめて、「保存」を押します。\n\n合計が、この予約の金額になります。\n・残りがある時：「作業を完了」で受け取ります。\n・多く受け取っている時：「作業を完了」で差額を返金します。\n\nお客様へのメールは送りません。\n送った見積書も変わりません。',onSave(){
  if(watch.moved())return watch.tell();
  const bad=ed.check();if(bad)return bad;const list=ed.list(),v=now();
  if(v<0){f.setError('合計がマイナスです。値引きを直してください。');return '入力を確認してください。';}
  const key=l=>JSON.stringify([linesKey(l),l.map(x=>x.cost||0)]);if(key(list)===key(was)){f.setError('変更がありません。');return '入力を確認してください。';}
  const mark=hold(b),old=amount(b);keepPlanItems(b);b.items=list;
  note(b,'明細を直しました（合計 '+money(old)+(Math.abs(old-amount(b))>0.004?' → '+money(amount(b)):'')+'）','','fixed');r();offerUndo(mark,r,'受付番号 '+b.no+'：明細を保存しました');}});
}
// ---- 予約を取り消す (Jobber: close the job; Housecall Pro: cancel with 「Notify customer」 ticked at first) ----
// The business cancels: why, whether the customer is told (10 minutes later, 「予約のキャンセル」), and a fee if the
// business charges one, typed each time. The fee comes out of the money already received; what that does not cover is
// billed with an invoice and a payment link. The payment link sent before stops working and the assignment is taken off.
// Money received is not given back on its own: the rest is refunded with 返金. A 定期 goes on after one visit is
// cancelled (as この回をスキップ); its first visit, before the 定期 has started, ends it.
const CANCEL_WHY=['お客様の都合','お客様の不在','事業所の都合','その他'];
const canCancel=b=>b.status!=='cancelled'&&statusOf(b)!=='done';
// Restored to 日時未確定 (Housecall Pro: Restore, not scheduled again). お休み and the visits taken off when a 定期
// ended come back with 定期を再開 instead.
const canRestore=b=>b.status==='cancelled'&&!['skip','business'].includes(b.cancelBy)&&!b.pending;
// The customer cancelled (their page): the vendor checks it with the same window as 予約を取り消す, where a fee can be put
// (under terms that keep the money, the money received is the fee). Jobber: a request the client cancels is handled by the
// business. Until then it is one item on the dashboard, 「お客様がキャンセル」.
const asked=b=>b.status==='cancelled'&&b.cancelBy==='customer'&&!b.checked;
// 返金 waits for that check (the fee is decided first, from the money held).
const canRefund=b=>refundable(b)>0.004&&!asked(b);
// A fee kept from the money received has its own receipt, as a fee paid by its invoice does (Jobber: the cancellation fee is
// invoiced and the deposit applied to it). It receives the fee from the money held, by the ways that money came in.
function feeReceipt(b,t,f){
 if(b.docs?.receipt)keepPrev(b,'receipt','replaced','予約を取り消したため',t);
 const n=nextRev(b,'receipt'),how=[...new Set((b.pays||[]).map(p=>p.how))].join('・');
 b.docs={...b.docs,receipt:{...issue(t),billTo:b.billTo||null,fee:true,pays:[{t,how,sum:f,label:'お支払い済みの金額から差し引き'}],refunds:[],...revPart(n)}};
}
// Opened by the person who took the call: first which booking it is, then why, the fee, whether the customer is told, and what
// that does to the money. One column from the left; the mail is behind メールを見る.
function cancelBooking(b,r){
 const watch=moneyWatch(b,r);
 const held=refundable(b),most=amount(b),check=asked(b),title=check?'キャンセルを確定':'予約の取り消し',whose=(b.at?when(b.at):STATE.noDate)+'　'+b.name+' 様';
 const why=el('select',{'aria-label':'理由'},CANCEL_WHY.map(x=>el('option',{value:x},x))),memo=el('input',{type:'text',maxlength:'80',autocomplete:'off'});
 if(check)why.value='お客様の都合';
 const tell=sw(el('select',{'aria-label':'お客様へのお知らせ'},el('option',{value:'yes'},'知らせる'),el('option',{value:'no'},'知らせない')));
 const take=el('input',{type:'checkbox'}),fee=el('input',{type:'number',min:'0',step:'0.01'});
 const fw=field('理由',why,600),fm=field('内容',memo,600),ft=field('お客様へのお知らせ',tell,600,null,'請求書を送る時は、必ず「知らせる」になります。');
 const ff=field('金額（$'+inGst('・GST込み')+'）',fee,600,null,check?'お金を返さない時は、受け取った金額と同じ額を入れます。':'');
 const sum=el('div',{class:'rough-doc-totals rough-cancel-sum'});
 // A fee over the booking's amount is an error (shown on 予約を取り消す): nothing is worked out from it meanwhile.
 const now=()=>{const f=take.checked&&Number(fee.value)>0?round2(Number(fee.value)):0,over=f>most+1e-9,owed=over?0:round2(Math.max(0,f-held));
  const back=over?0:round2(Math.max(0,held-f));
  return {f,over,owed,back,how:over?'':owed>0?'invoice':f>0?(back>0.004?'paid':'kept'):held>0.004?'refund':''};};
 // A fee kept from the money received gets its receipt (made at the cancel, attached to its mail), unless the money was
 // already on a paper (a 定期's month receipt).
 const rcFile=x=>x.f>0&&['paid','kept'].includes(x.how)&&!paperOf(b);
 // While the fee is in error, the example leaves out its line.
 const vals=x=>({'予約日時':b.at?when(b.at):'まだ決まっていません','キャンセル料':x.over?null:x.f?money(x.f):'なし','キャンセル料の扱い':x.how});
 // The mails this cancel sends: the notice, and the invoice of a fee the money received does not cover.
 const mails=()=>{const x=now(),billed={...b,status:'cancelled',fee:x.f,paid:false},slot=el('div',{class:'rough-preview-slot'});
  const sheet={'booking-cancel':()=>mailWith(b,'booking-cancel',rcFile(x)?['receipt']:[],baseOf(b),{...values(b),...vals(x)},false,'',rcFile(x)?[fileName(b,'receipt',null)]:null),
   'invoice-mail':()=>mailWith(billed,'invoice-mail',['invoice'],baseOf(b),{...values(billed),'請求金額':money(x.owed)},false)};
  const which=sw(el('select',{'aria-label':'メール'},['booking-cancel','invoice-mail'].map(k=>el('option',{value:k},mailLabel(k))))),show=()=>slot.replaceChildren(sheet[which.value]());
  which.addEventListener('change',show);show();
  roughDialog('お客様に届く自動メール',el('div',{class:'rough-form rough-cancel-mails'},x.owed>0?field('',which,292):null,slot),{width:640,quietOnTop:true});};
 const see=button('メールを表示',mails);
 // A fee to be billed needs its mail, so 知らせる is fixed on meanwhile; the answer chosen before comes back after.
 let want='yes';const no=tell.options[1];
 const sync=()=>{fm.hidden=why.value!=='その他';ff.hidden=!take.checked;const x=now(),must=x.owed>0;
  tell.value=must?'yes':want;if(no.disabled!==must){no.disabled=must;tell.append(no);}see.hidden=tell.value!=='yes';
  sum.hidden=x.over||!(held>0.004||must);
  sum.replaceChildren(...[['受け取り済み',held],['キャンセル料',x.f],must?['請求する金額',x.owed]:['返金が必要な金額',x.back]].map(([k,v],i)=>el('div',{class:i===2?'rough-doc-grand':''},el('span',{text:k}),el('span',{text:money(v)}))));};
 tell.addEventListener('change',()=>{want=tell.value;sync();});why.addEventListener('change',sync);fee.addEventListener('input',sync);
 take.addEventListener('change',()=>{ff.setError('');sync();if(take.checked)fee.focus();});sync();
 roughDialog(title,el('div',{class:'rough-form rough-cancel'},el('p',{class:'rough-bk-nowdate'},el('strong',{text:whose})),fw,fm,el('label',{class:'rough-check'},take,'キャンセル料を受け取る'),ff,ft,sum),
  {width:334,left:see,cancelLabel:'閉じる',drop:!check,saveLabel:check?'確定':'取り消す',tip:(check?'今は、お客様からのキャンセルを確かめる前です。':'今の予約を、取り消します。')+'\n\n① 理由を選びます。\n② キャンセル料を受け取る時は、チェックを付けて金額を入れます。\n③ お客様に知らせるかを選びます。\n④ 「'+(check?'確定':'取り消す')+'」を押し、金額を確かめて「はい」を押します。\n\n'+(check?'':'担当の割り当ては解除され、送った決済リンクは使えなくなります。\n\n')
   +(held>0.004?'受け取ったお金は、自動では返金されません。\nキャンセル料を引いた残りを、この後に「返金」から返します。\n・受け取った金額で足りる時：キャンセル料の領収書を作ります。\n・足りない時：足りない分の請求書と決済リンクを送ります。':'キャンセル料を入れた時は、請求書と決済リンクを送ります。')
   +(isRec(b)&&!check?'\n\n取り消すのは、定期のこの回だけです。\nこの回だけ休む時は「この回をスキップ」、定期をやめる時は「定期を終える」を使います。':'')+'\n\n'+WAIT_LINE,async onSave(){
  if(watch.moved())return watch.tell();
  const x=now(),reason=why.value==='その他'?memo.value.trim():why.value;
  if(why.value==='その他'&&!reason){fm.setError('内容を入力してください。');memo.focus();return '入力を確認してください。';}
  if(take.checked&&!x.f){ff.setError('金額を入力してください。');fee.focus();return '入力を確認してください。';}
  if(x.over){ff.setError('予約の金額（'+money(most)+'）までの金額を入力してください。');fee.focus();return '入力を確認してください。';}
  if(!await confirmPopup(title,[check?'お客様のキャンセルを、この内容で確定しますか？':'この予約を取り消しますか？',whose,'受付番号：'+b.no,...leavingText(b,''),x.f?'キャンセル料：'+money(x.f):'キャンセル料：なし',...(x.back>0.004?['返金が必要な金額：'+money(x.back)]:[]),...(x.owed>0?['請求する金額：'+money(x.owed)]:[]),tell.value==='yes'?'お客様に「'+mailLabel('booking-cancel')+'」のメールが届きます。':'お客様には知らせません。',...(x.owed>0?['「'+mailLabel('invoice-mail')+'」のメールも届きます。']:[]),...(x.back>0.004?['返金は、この後に「返金」から行います。']:[])]))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),dropped=dropWaiting(b),t=later(b),linked=statusOf(b)==='unpaid',s=seriesOf(b);
  // The customer's cancel stays theirs (when they cancelled); the vendor's check adds the reason and the fee.
  if(check)Object.assign(b,{cancelWhy:reason,fee:x.f,checked:t,seen:true});
  else{Object.assign(b,crewOff(b),{status:'cancelled',cancelBy:'vendor',cancelAt:t,cancelWhy:reason,fee:x.f,seen:true,overdue:false,failed:false,late:false,staff:'',car:''});delete b.pick;
   if(isRec(b)&&s&&!planStarted(s)&&visitN(b)<=1)s.ended={t,no:b.no,off:[b.no],cancel:true};}
  note(b,(check?'お客様のキャンセルを確定しました':'予約を取り消しました')+'（理由：'+reason+'）'+(x.f?'。キャンセル料は '+money(x.f)+' です':''),'warn','cancel');
  if(linked)note(b,'お客様に送った決済リンクを、使えなくしました','','cancel');
  if(dropped.length)note(b,'送信を待っていたメール（'+dropped.join('・')+'）は、送らずに取りやめました','','cancel');
  if(x.owed>0){if(b.docs?.invoice)keepPrev(b,'invoice','void','予約を取り消したため',t);b.paid=false;b.docs={...b.docs,invoice:newInvoice(b,t)};}
  const rc=rcFile(x);if(rc){feeReceipt(b,t,x.f);note(b,'キャンセル料の領収書（'+docNo(b,'receipt')+'）を作りました','','cancel');}
  squareMonth(b,'予約を取り消したため',t);
  if(tell.value==='yes')logWith(b,t,'booking-cancel',rc?['receipt']:[],vals(x));
  if(x.owed>0)logWith(b,t,'invoice-mail',['invoice'],{'請求金額':money(x.owed)});
  r();offerUndo(mark,r,'受付番号 '+b.no+'：'+(check?'お客様のキャンセルを確定しました':'予約を取り消しました'));
  // The page starts from its top again, where キャンセル and 操作を元に戻す are.
  document.querySelector('.rough-bk-jobhead')?.closest('.rough-bk-body')?.parentElement.scrollIntoView({block:'start',behavior:'instant'});}});
}
async function restoreBooking(b,r){
 const watch=moneyWatch(b,r);
 // A fee paid (by its invoice, or kept from the money held) is taken back and the money goes to the booking (Jobber: a
 // payment moved to the client's balance and applied again). A fee invoice not paid is made void, as Jobber voids one.
 const feePays=(b.pays||[]).filter(p=>p.label==='キャンセル料'&&!p.moved),feeBill=!!(b.fee&&b.docs?.invoice),unpaidFee=feeBill&&!feePays.length;
 const covered=b.fee?round2(Math.max(0,Math.min(b.fee,taken(b)-(b.refunded||0)))):0,feeRc=!!(b.docs?.receipt?.fee&&!b.docs.receipt.undone),paper=covered>0.004&&(feePays.length||feeRc)?paperOf(b):null,taxed=!!paper&&gstIncluded(paper.made.issuer||companySnapshot());
 if(!await confirmPopup('予約を再開',['この予約を再開しますか？','「'+STATE.noDate+'」に戻ります。予約日時は、もう一度確定してください。',...(unpaidFee?['キャンセル料の請求書は無効になり、使えなくなります。']:[]),
  ...(covered>0.004?['キャンセル料 '+money(b.fee)+' をなしに変更し、受け取った '+money(covered)+' を予約の代金に充てます。']:[]),...(paper?[taxed?'キャンセル料の調整書（Adjustment note）を作ります。':'キャンセル料をなしに変更した領収書を作り直します。','お客様に「'+mailLabel('fee-undo')+'」のメールがすぐ届きます（'+(taxed?'調整書':'領収書')+'を添付）。','書類とメールを送るので、この操作は元に戻せません。']:['お客様へのメールは送りません。'])],{go:!paper}))return;
 if(watch.moved())return watch.tell();
 const mark=hold(b),s=seriesOf(b),t=later(b);
 // The fee's invoice stays as it was sent: made void when not paid (its link no longer works), else kept as 取りやめ.
 // An invoice later takes the next number.
 if(feeBill){keepPrev(b,'invoice',unpaidFee?'void':'undone',unpaidFee?'予約を再開したため（キャンセル料の請求書）':FEE_UNDO,t);const {invoice,...rest}=b.docs;b.docs=rest;}
 let made='';
 if(covered>0.004){made=paper?undoFeePaper(b,t,covered):'';for(const p of feePays)p.moved=t;
  b.moves=[...(b.moves||[]),{t,sum:covered,fee:b.fee,cancelAt:b.cancelAt,paper:made?paperRef(b,made):'',why:'予約を再開したため'}];
  note(b,'キャンセル料（'+money(b.fee)+'）をなしに変更し、受け取った '+money(covered)+' をこの予約の代金に充てました'+(made?'（'+fileName(b,made)+'）':''),'','pay');
  // The paper goes at once, as after a refund (GST Act s.29-75(2)); so, like a refund, this step cannot be taken back.
  if(made){logWith(b,t,'fee-undo',[made],{'キャンセル料':money(b.fee),'回した金額':money(covered),'添付の書類':made==='receipt'?'領収書':'調整書'});note(b,'「'+mailLabel('fee-undo')+'」をお客様に送りました','','pay');}}
 if(b.bad)b.bads=undoBad(b.bads,later(b));
 Object.assign(b,{status:'pick',at:null,staff:'',car:'',cancelBy:null,cancelAt:null,cancelWhy:null,checked:null,fee:0,bad:null,voided:null,chased:0,overdue:false,failed:false,late:false,seen:true,extra:[],paid:pre(b)&&taken(b)-(b.refunded||0)>0.004});
 if(s?.ended?.cancel&&s.ended.no===b.no)s.ended=null;
 note(b,'予約を再開しました。予約日時を決め直します','','date');if(made){const fns=held||[];held=null;if(b.pending)release(b,true,t);fns.forEach(f=>f());r();toast('受付番号 '+b.no+'：予約を再開しました（お客様にメールを送りました）');return;}
 r();offerUndo(mark,r,'受付番号 '+b.no+'：予約を再開しました');
}
// Buttons that stand in for the customer or the payment company, so the mail
// flow can be followed in the sample.
function sampleSteps(b,redraw){
 const s=statusOf(b),out=[],step=(text,fn,key=b.no)=>{const hear=heardOnce(key,fn);out.push(button(text,()=>{if(!hear())return;redraw();toast('見本：'+text);},{class:'rough-bk-sample-step'}));};
 if(b.pending){step('10分たつ（メールが送られる）',()=>release(b,true));step('10分たつ（送信に失敗する）',()=>release(b,false));return frameSample(out);}
 // A quote waiting for 「はい」: the customer approves (signing when the settings ask for it) or asks for changes (Jobber's quote approval).
 // While a change is asked, the quote cannot be answered until it is sent again.
 const quoted=s==='offered'&&quoteWaits(b),own=(text,fn)=>out.push(button(text,fn,{class:'rough-bk-sample-step'}));
 // オプション: before the answer (「はい」, or paying first) the customer chooses them on the booking's page (Jobber's client hub).
 if(hasOptions(b)&&(quoted&&!asking(b)||s==='unpaid'&&owesFirst(b)))own('お客様がオプションを選ぶ',()=>chooseOptions(b,redraw));
 if(s==='offered'&&!asking(b)){if(quoted&&quoteSignOn())own('お客様が「はい」を押してサインする',()=>approveSigned(b,redraw));else step('お客様が「はい」を押す',()=>saidYes(b,'お客様が「はい」を押しました'));
  if(quoted)own('お客様が「変更を頼む」を押す',()=>askChange(b,redraw));step('お客様が「都合が悪い」と返す',()=>saidNo(b,'お客様が、提案した日時は都合が悪いと返しました',NO_SAMPLE));}
 const open=b.status==='done'||b.status==='cancelled'?[]:b.extra||[];
 for(const x of open.filter(y=>!y.ok))step('お客様が '+when(x.at)+' に「はい」を押す',()=>{x.ok=true;settleDays(b);note(b,'お客様が追加の予約日時 '+when(x.at)+' に「はい」を押しました','','date');
  if(payFirst(x))logWith(b,later(b),'payment-link',[],{'予約日時':when(x.at),'金額':money(x.add),'決済の金額':money(x.add),'お支払い済みの金額':''},{visit:new Date(x.at),whole:true});else logWith(b,later(b),'booking-fixed',[],{'予約日時':when(x.at)});});
 for(const x of open.filter(y=>y.ok&&payFirst(y)&&!y.paid))step('お客様が追加の料金を決済する',()=>{payExtra(b,x,'決済リンク');note(b,'お客様の追加の料金（'+money(x.add)+'）の決済が完了しました','paid','pay');logWith(b,later(b),'booking-fixed',[],{'予約日時':when(x.at)});payReceipt(b);});
 // 日時・見積書の返事の催促: once, half way to the reply's deadline (none after the 「はい」, or once the deadline has passed).
 // 日時・見積書の返事の催促: the next of the two (Jobber's Quote follow-up) not sent yet since the mail waiting for 「はい」.
 const asked=Math.max(lastSent(b,'date-confirm')||0,lastSent(b,'date-ask')||0,lastSent(b,'quote-yes')||0),chased=(b.mails||[]).filter(m=>m.type==='yes-remind'&&m.t>=asked).length;
 const yes=s==='offered'&&!asking(b)&&!replyLate(b)?bookingDates(baseOf(b)).yesChases[chased]||null:null;
 if(yes)step(fmt(yes)+'になる（日時・見積書の返事の催促'+(chased?'の2回目':'')+sendWord(b,'yes-remind')+'）',()=>{const waited=[...(b.mails||[])].reverse().find(m=>['date-confirm','date-ask','quote-yes'].includes(m.type));logWith(b,+yes,'yes-remind',[],{'確認の内容':waitedSubject(waited?.subject||subjectOf(waited?.html)||mailSubject(asksYes(b)?'quote-yes':'date-confirm'))});note(b,mailOff(b,'yes-remind')?'お客様の返事がまだですが、お客様の自動メールの設定で、日時・見積書の返事の催促は送りませんでした':'お客様の返事がまだのため、日時・見積書の返事の催促（'+(chased+1)+'回目）を送りました','','date');});
 // 予約日時の前のお知らせ (Jobber's Assessment and Visit Reminders): at the times set in 設定 › メールテンプレート, for the date the
 // booking or its 下見 has now (a date changed is reminded again at its new time). Each time once, in order.
 const remindStep=(type,at,stage,what,vals)=>{
  const done=new Set((b.mails||[]).filter(m=>m.type===type&&m.forAt===at&&m.to!=='site').map(m=>m.n??0)),all=remindTimes(type,at).sort((x,y)=>x.t-y.t),open=all.filter(x=>!done.has(x.n));
  const next=open.find(x=>x.t>=later(b))||(!done.size&&open.length?{...open.at(-1),t:+mailTime(later(b))}:null);
  if(!next||next.t>=+new Date(at))return;
  // A customer who stopped the reminders gets none (the site's contact still does when the vendor said so).
  const off=mailOff(b,type);
  step(fmt(next.t)+'になる（'+mailLabel(type)+sendWord(b,type)+'）',()=>{logWith(b,next.t,type,[],vals);Object.assign(b.mails.at(-1),{forAt:at,n:next.n});
   const site=b.site?.remind&&b.site.mail;if(site){logWith(b,next.t,type,[],{...vals,'お客様の名前':b.site.name,'お客様のメールアドレス':b.site.mail},{},true);Object.assign(b.mails.at(-1),{forAt:at,n:next.n});}
   note(b,off?'「'+mailLabel(type)+'」（'+what+'：'+when(at)+'）は、お客様の自動メールの設定で、お客様には送りませんでした'+(site?'（現場の連絡先には送りました）':''):'お客様'+(site?'と現場の連絡先':'')+'に、「'+mailLabel(type)+'」（'+what+'：'+when(at)+'）を送りました','',stage);});};
 if(s==='pick'&&b.survey&&!b.survey.done&&b.status!=='cancelled'&&+new Date(b.survey.at)>NOW)remindStep('survey-remind',b.survey.at,'survey','下見の日時',{'下見の日時':when(b.survey.at)});
 // 確かめました on the reminder's page, once a reminder for this date went.
 if(s==='fixed'&&b.at&&b.status!=='cancelled'&&!visitOk(b)&&(b.mails||[]).some(m=>m.type==='visit-remind'&&m.forAt===b.at&&!m.off&&m.to!=='site'))step('お客様がお知らせから「確認しました」を押す',()=>{b.visitOk={t:later(b),at:b.at};note(b,'お客様が、お知らせから予約日時（'+when(b.at)+'）を確認しました','','fixed');});
 if(s==='fixed'&&b.at&&b.status!=='cancelled'&&+new Date(b.at)>NOW)remindStep('visit-remind',b.at,'fixed','予約日時',{'予約日時':withArrival(when(b.at),b.at)});
 if(s==='offered'&&!asking(b)&&!replyLate(b))step('返事の期日を過ぎる',()=>{note(b,'お客様の返事の期日を過ぎました','warn','date');b.late=true;});
 const paid=auto=>{const sum=payUpfront(b,'決済リンク');note(b,'お客様の'+(depOf(b)?'一部入金の':'')+'決済'+(isRec(b)?'（'+money(sum)+'）':'')+'が完了しました'+(auto?'。今後は自動で支払います':''),'paid','pay');if(auto)agree(seriesOf(b),b,later(b));else if(auto===false)seriesOf(b).auto=false;b.status='fixed';log(b,later(b),'booking-fixed');payReceipt(b);};
 // The first payment of a 定期 (全額前払い, or 一部入金's deposit) is where the customer says yes or no to paying automatically from now on.
 if(s==='unpaid'&&isRec(b)&&visitN(b)===1&&before()&&autoOffer()){step('お客様が決済する（今後は自動で支払う）',()=>paid(true));step('お客様が決済する（自動にしない）',()=>paid(false));}
 // 全額前払い・1か月ごと: from the 2nd visit the money is the month's, paid on the 定期's month row, not on one visit.
 // 全額前払い・1回ごと, paying automatically: as the month's charge (seriesSteps). One try (Jobber): a failure leaves the visit waiting for
 // the payment, tells the business and sends the payment link.
 else if(autoAhead(b)){const t=chargeAt(b),sum=owedFirst(b),say=(text,kind)=>{settleUndo();b.events=[...(b.events||[]),{t,text,kind,stage:'pay'}];};
  step(md(t)+'になる（この回の分を自動で引き落とす）',()=>{say('定期のこの回の分（'+money(sum)+'）を、自動の引き落としで受け取りました','paid');payUpfront(b,'自動の引き落とし',{t});b.status='fixed';log(b,t,'booking-fixed');payReceipt(b);});
  step(md(t)+'になる（この回の分の自動の引き落としに失敗する）',()=>{say('定期のこの回の分（'+money(sum)+'）の自動の引き落としに失敗しました。お客様に決済リンクを送りました','warn');b.failed=true;log(b,t,'payment-link');});}
 else if(leadAhead(b)){const t=chargeAt(b);step(md(t)+'になる（この回の分の決済リンクを送る）',()=>{settleUndo();log(b,t,'payment-link');});}
 else if(s==='unpaid'&&!(monthAhead(b)&&visitN(b)>1)){step('お客様が決済する',()=>paid(null));
  // Jobber's Keep on file: a one-time customer may keep the card when paying; it is charged only when the vendor presses.
  if(!isRec(b)&&!cardOnFile(b.id))step('お客様が決済する（カードを保存する）',()=>{paid(null);keepCard(b);});}
 // Jobber's overdue follow-ups on an invoice: the due date passes, then two follow-ups on the days set.
 // 自動の引き落とし after the work: one try, as Jobber; when it fails the invoice stays unpaid and goes to the customer with a link.
 if(s==='done'&&!b.paid&&b.charging){
  step('ご登録のカードから自動で引き落とす',()=>{const sum=askNow(b);delete b.charging;settle(b,'自動の引き落とし',sum,AFTER_WORK,true);note(b,'自動の引き落としで、お客様の支払い（'+money(sum)+'）が完了しました','paid','take');sendReceipt(b);});
  // The invoice made for the charge was not sent: it goes out first with this mail, asking to pay by the link, and is
  // copied as it is sent.
  step('自動の引き落としに失敗する',()=>{delete b.charging;b.failed=true;const {page,value,...inv}=b.docs.invoice;b.docs={...b.docs,invoice:{...inv,auto:false}};note(b,'自動の引き落としに失敗しました。お客様に請求書と決済リンクを送りました','warn','take');logWith(b,later(b),'auto-fail',['invoice']);});}
 if(invoiceOwed(b)){const due=invDue(b),days=invoiceRule().chase,n=b.chased||0,remind=i=>{b.chased=i+1;logWith(b,due+days[i]*864e5,'invoice-remind',[],{'請求書の金額':money(askNow(b)),'請求書の期日':mday(due)});};
  if(!invoicePast(b))step(md(due)+'の期日を過ぎる（請求書の支払いがない）',()=>{b.overdue=true;note(b,'請求書の支払いの期日（'+md(due)+'）を過ぎました','warn',takeStage(b));if(days.length&&!b.noChase)remind(0);});
  else if(n<days.length&&!b.noChase)step(md(due+days[n]*864e5)+'になる（'+(n+1)+'回目の催促'+sendWord(b,'invoice-remind')+'）',()=>{note(b,(n+1)+'回目の催促のメール'+(mailOff(b,'invoice-remind')?'は、お客様の自動メールの設定で送りませんでした':'を送りました'),'',takeStage(b));remind(n);});}
 if(s==='done'&&!b.paid&&!b.bad&&!b.charging&&b.docs?.invoice&&askNow(b)>0.004){const pay=(auto,tip=0)=>{const sum=askNow(b);note(b,'お客様の決済（'+money(sum)+'）が完了しました'+(auto?'。今後は自動で支払います':''),'paid','take');if(auto)agree(seriesOf(b),b,later(b));settle(b,'決済リンク',sum,AFTER_WORK,true);
   if(tip>0.004){const who=tipEarners(b);b.tips=[...tipsOf(b),{t:later(b),sum:tip,how:'決済リンク',kind:'company',who,by:'お客様',online:true,split:{mode:tipRule().split}}];note(b,'お客様が、チップ '+money(tip)+' を添えました（'+who.join('・')+'）','paid','take');}sendReceipt(b);};
  // A 定期 customer not paying automatically yet can keep the card for the next times when paying (Jobber: keep on file).
  if(isRec(b)&&autoOffer()&&!seriesOf(b).auto&&!before())step('お客様が請求書から決済する（今後は自動で支払う）',()=>pay(true));
  step('お客様が請求書から決済する',()=>pay(false));
  const keepable=!isRec(b)&&!cardOnFile(b.id);
  if(keepable)step('お客様が請求書から決済する（カードを保存する）',()=>{keepCard(b);pay(false);});
  const heardTip=heardOnce(b.no,(tip,kept)=>{if(kept)keepCard(b);pay(false,tip);});
  if(tipRule().on)own('お客様が請求書から決済する（チップを添える）',()=>tipPay(b,askNow(b),(tip,kept)=>{if(!heardTip(tip,kept))return;redraw();toast('見本：お客様が決済しました'+(tip>0.004?'（チップ '+money(tip)+'）':'')+(kept?'（カードを保存）':''));},keepable));}
 if(s==='unpaid'&&!payLate(b)&&!b.failed&&!leadAhead(b))step('決済の期日を過ぎる',()=>{note(b,'決済の期日を過ぎました','warn','pay');b.overdue=true;if(!b.noChase)log(b,+(bookingDates(baseOf(b)).chase||later(b)),'payment-remind');});
 if(s==='unpaid'&&payLate(b)&&!b.failed&&unpaidRule()==='cancel'&&!b.noChase)step('催促の後も決済がない',()=>{note(b,'催促の後も決済がなく、予約が自動でキャンセルされました','warn','pay');Object.assign(b,crewOff(b),{status:'cancelled',seen:false,staff:'',car:''});log(b,+(bookingDates(baseOf(b)).stop||later(b)),'auto-cancel');});
 if(b.status==='cancelled'&&b.docs?.invoice&&left(b)>0.004&&!b.bad)step('お客様がキャンセル料を決済する',()=>{const sum=left(b);note(b,'お客様のキャンセル料の決済（'+money(sum)+'）が完了しました','paid','cancel');settle(b,'決済リンク',sum,'キャンセル料');sendReceipt(b);});
 if(companyWaits(b).length)step('決済会社から返金の完了の知らせが届く',()=>refundsDone(b));
 if(isRec(b)&&(b.status!=='cancelled'||!seriesOf(b)?.ended))seriesSteps(b,(text,fn)=>step(text,fn,b.series));
 return frameSample(out);
}
// Card refunds still waiting for the payment company's word: this booking's, and those of its 定期's months (their mail goes
// on the visit that carried the month's receipt, r.on).
function companyWaits(b){
 const s=isRec(b)?seriesOf(b):null,months=s?Object.keys(s.bills||{}).flatMap(k=>(s.bills[k].refunds||[]).filter(r=>r.sent&&!r.done)):[];
 return [...(b.refunds||[]).filter(r=>r.sent&&!r.done),...months];
}
// The payment company says a refund is done (本番: its webhook to the server). The customer is told at once, as a reply to
// the company (no slip of a person to wait for): 返金完了のお知らせ, one for each refund.
function refundsDone(b){
 const own=new Set(b.refunds||[]);
 for(const r of companyWaits(b)){const y=own.has(r)?b:BOOKINGS.find(x=>x.no===r.on)||b,t=later(y);r.done=t;
  note(y,'決済会社から、'+money(r.sum)+' の返金が完了したと知らせが届きました。お客様に「'+mailLabel('refund-done')+'」を送りました','',own.has(r)?(y.status==='done'?'take':'pay'):'plan');
  logWith(y,t,'refund-done',[],{'返金の金額':money(r.sum)});}
}
const frameSample=out=>out.length?el('section',{class:'rough-bk-sample'},el('strong',{text:'見本の操作'}),el('span',{text:'お客様や決済会社、サーバーの動きの代わりです。押すと、届くメールが「送信したメール」に増えます。'}),el('div',{},out)):null;

// ---- one booking: the same parts in every layout ----
const brief=rows=>el('dl',{class:'rough-bk-brief'},rows.filter(Boolean).map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v))));
const section=(title,...children)=>el('section',{class:'rough-bk-part'},el('h3',{},title),...children);
const openMap=()=>toast('本番では、この住所を行き先に入れたGoogleマップが開きます（見本のため開きません）');
const mapButton=label=>button(icon('map-road'),openMap,{class:'rough-icon-button rough-bk-map','aria-label':label+'をGoogleマップで開く',title:'Googleマップで開く'});
const place=(text,label)=>el('span',{class:'rough-bk-place'},el('span',{text}),mapButton(label));
// Where the work happens: the booking's one address (Jobber: one job, one property).
const placeRows=(b,at=place)=>[['現場（'+b.kind+'）',at(b.address,'現場')]];
// The address itself as the link to Google Maps, as in the list's 現場.
const placeLink=(text,label)=>pressText(el('span',{class:'rough-tipbutton rough-bk-placelink','aria-label':label+'：'+text+'（Googleマップで開く）',title:'Googleマップで開く',text}),openMap);
const whoLine=b=>el('span',{class:'rough-bk-who'},el('span',{text:b.name}),...customerMarks(b));
// The one thing the vendor does next on this booking.
function nextAction(b,redraw){
 const s=statusOf(b);
 if(['unpaid','fixed'].includes(s)&&!b.staff)return button('割り当てを確定',()=>assign(b,redraw),{class:'primary'});
 if(s==='fixed')return button('作業を完了',()=>finish(b,redraw),{class:'primary'});
 if(s==='done'&&recordable(b))return button('受け取りを記録',()=>record(b,redraw),{class:b.docs?.invoice||monthAfter(b)?'rough-side':'primary'});
 if(s==='done'&&refundable(b)-amount(b)>0.004)return button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'});
 return null;
}
// Why it was cancelled, and the money still held. It is not given back on its own (AI案): the vendor refunds by hand
// with the 返金 button beside this text.
function cancelText(b){
 const held=refundable(b);
 return (b.cancelBy==='skip'?'定期のこの回は、スキップしました。次の予約は、いつもどおり作ります。':b.cancelBy==='vendor'?'予約を取り消しました（理由：'+b.cancelWhy+'）。'+(b.fee?'\nキャンセル料：'+money(b.fee)+(left(b)<=0.004?'':b.bad?'（貸し倒れにしました）':b.voided?'（請求書を無効にしました）':'（'+sentSay(b,'請求書','請求書を送りました。お客様の支払いを待っています','invoice').replace(/。$/,'')+'）'):''):b.cancelBy==='business'?(b.cancelWhy||'定期を終えたため')+'、この予約を取り消しました。':b.cancelBy==='customer'?(asked(b)?'お客様が予約をキャンセルしました。\n「キャンセルを確定」で、キャンセル料'+(refundable(b)>0.004?'と、受け取ったお金の扱い':'')+'を決めてください。':'お客様が予約をキャンセルしました（'+md(b.checked)+' に確定しました。理由：'+b.cancelWhy+'）。'+(b.fee?'\nキャンセル料：'+money(b.fee)+(left(b)<=0.004?'':b.bad?'（貸し倒れにしました）':b.voided?'（請求書を無効にしました）':'（'+sentSay(b,'請求書','請求書を送りました。お客様の支払いを待っています','invoice').replace(/。$/,'')+'）'):'')):'催促の後も決済がなかったため、予約は自動でキャンセルされました。\nお客様にお知らせのメールが送信されています。')
  +(held>0.004?'\n受け取ったお金（'+money(held)+'）は、自動では返金されません。':'');
}
// A cancelled booking has no step cards: its held or failed mail shows under the box at the top (お休み's in the 定期 card).
function waitLine(b,r){
 if(b.pending&&b.pending.stage!=='plan')return waitBox(b,r);
 const failed=(b.mails||[]).filter(m=>(m.failed||m.sending)&&m.from!=='plan');
 return failed.length?el('div',{class:'rough-bk-mailwait is-failed',role:'alert'},el('span',{text:'！ お客様へのメールを送れませんでした'}),button(failed.some(m=>m.sending)?'送信中…':'もう一度送る',()=>resend(b,r),failed.some(m=>m.sending)?{disabled:true}:{})):null;
}
function nextBox(b,redraw){
 const s=statusOf(b),todo=needsAction().filter(x=>x.b===b);
 const text=b.status==='cancelled'?cancelText(b):s==='pick'&&!b.slots?.length?'お客様と相談した日時を、「日時を確定」から入れてください。':s==='pick'?'お客様が希望した日時から1つ選び、「日時を確定」を押してください。\n金額を直して見積書を送る時は、日時を確定する前に「見積書を添付」から行います。':nextText(b).join('\n');
 return el('div',{class:'rough-bk-nextbox'+(todo.length?' is-todo':'')},
  todo.length?el('div',{class:'rough-bk-nextkinds'},todo.map(t=>el('span',{class:'rough-todo-kind',text:'対応が必要：'+t.kind}))):null,
  el('div',{class:'rough-bk-nextrow'},el('p',{class:'rough-bk-nexttext',text}),b.status==='cancelled'?(asked(b)?button('キャンセルを確定',()=>cancelBooking(b,redraw),{class:'primary'}):left(b)>0.004&&!b.bad?button('受け取りを記録',()=>record(b,redraw),{class:'rough-side'}):canRefund(b)?button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}):null):nextAction(b,redraw)),
  b.status==='cancelled'?waitLine(b,redraw):null);
}
// One wished time. The order and 日時を確定 share the top line; under the time, that day's bookings,
// the route from the office with each drive, the driving this time adds to the day (one number, as ServiceTitan
// shows it) and who works sit under labels, every time in the same fixed column so they line up.
// 案A's cards say only 確定 (the date is right beside it); the screen reader still hears which date.
// 案A leaves out who works: the assignment step lists only the people who can work that time.
// The other bookings of a candidate's day as they are kept now: each date and each added date of the whole business, the ones
// 予約スケジュール counts (not a cancelled one, nor a 下見) and the visits of a 定期 still to be made, in time order: [[time, area, booking, who]]. One with its time not set (時間未定) comes
// last, with no place in the order.
// x.who: only the bookings of that person, or of anyone in that team.
const stopsWhere=(b,x,on)=>{const people=x.who?teamOf(x.who)||[x.who]:null,theirs=who=>!people||!!who&&(teamOf(who)||[who]).some(p=>people.includes(p));
 const day=+new Date(x.at),ahead=aheadOf(b,dayOfT(stepDays(day,-1)),dayOfT(day+lengthOf(b)*36e5));
 return [...visible().filter(y=>y!==b&&y.at&&y.status!=='cancelled'),...ahead].flatMap(y=>[[y.at,y.staff],...(y.extra||[]).filter(z=>z.ok).map(z=>[z.at,extraWho(y,z)])].filter(([at,who])=>theirs(who)&&on(at,y)).map(([at,who])=>[isAnytime(at)?'時間未定':at.slice(11,16).replace(/^0/,''),areaOf(y.address),at,y,who]))
  .sort((p,q)=>isAnytime(p[2])-isAnytime(q[2])||p[2].localeCompare(q[2])).map(([t,a,,y,who])=>[t,a,y,who]);};
const dayStops=(b,x)=>stopsWhere(b,x,at=>at.slice(0,10)===x.at.slice(0,10));
// Those whose work (始まり〜終わり) meets this one's at any moment, one begun the evening before too; one that ends as this starts does not.
const meets=(b,x)=>{const from=+new Date(x.at),to=from+lengthOf(b)*36e5;return (at,y)=>!isAnytime(at)&&!isAnytime(x.at)&&+new Date(at)<to&&+new Date(at)+lengthOf(y)*36e5>from;};
const sameStops=(b,x)=>stopsWhere(b,x,meets(b,x)),restStops=(b,x)=>{const hit=meets(b,x);return stopsWhere(b,x,(at,y)=>at.slice(0,10)===x.at.slice(0,10)&&!hit(at,y));};
const timed=day=>day.filter(([t])=>t!=='時間未定');
// With this candidate put in its place (area null), so the list shows where it falls.
const dayWith=(b,x)=>[...timed(dayStops(b,x)),[x.at.slice(11,16).replace(/^0/,''),null,b]].sort((p,q)=>mins(p[0])-mins(q[0]));
// The day as the crew drives it: each stop in time order with the drive to it. The first drive starts at the
// office (会社情報); neither the office nor that first drive is listed (the ⓘ by 日時選択 says so).
function route(b,x){
 const out=[];let at=areaOf(companySnapshot().address);
 for(const [t,a,y] of dayWith(b,x)){const to=a??areaOf(b.address);out.push({t,y,span:spanOf(t,y),label:a??'この予約（'+to+'）',me:a==null,m:at?drive(at,to):null});at=to;}
 return [...out,...dayStops(b,x).filter(([t])=>t==='時間未定').map(([t,label,y])=>({t,y,label,me:false,m:null}))];
}
function slotCard(b,x,i,redraw,short=false){
 const tm=t=>el('span',{class:'rough-bk-tm',text:t||''});
 const row=(k,...v)=>[el('dt',{text:k}),el('dd',{},...v)];
 return el('div',{class:'rough-bk-slot'},
  el('div',{class:'rough-bk-slothead'},el('span',{class:'rough-bk-order'},'第'+(i+1)+'希望',x===shortest(b)?el('span',{class:'rough-bk-neartag',text:'移動が一番短い'}):null),
   slotGone(x)?el('span',{class:'rough-bk-gone',text:'過ぎました'}):button(short?'確定':'日時を確定',()=>choose(b,x,redraw),{class:'primary rough-bk-slotbtn','aria-label':when(x.at)+'で日時を確定'})),
  el('strong',{class:'rough-bk-slotwhen'+(slotGone(x)?' is-gone':''),text:when(x.at)}),
  el('dl',{class:'rough-bk-slotinfo'},
   el('dd',{class:'rough-bk-route','aria-label':'車の移動と予約の順'},route(b,x).flatMap((r,k)=>[k&&r.m!=null?el('span',{class:'rough-bk-hop'+(r.me?' is-in':'')},el('span',{class:'rough-bk-dots','aria-hidden':'true'}),el('span',{text:'移動 '+r.m+'分'})):null,
    el('span',{class:'rough-bk-stop'+(r.me?' rough-bk-me':'')},tm(r.t),el('span',{text:r.label}))])),
   ...(short?[]:row('出勤',onShift(x.at).length?onShift(x.at).join('・'):el('span',{class:'rough-bk-warn',text:'いません'})))));
}
// 9:00〜11:00: from the time to the end of the work (所要時間).
const spanOf=(t,b)=>t+'〜'+endOf(+new Date('2026-01-01T'+t.padStart(5,'0')),lengthOf(b)).replace(/^0/,'');
// The bookings right before and right after this time (one starting at the same time is another crew's, so neither).
const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
function around(b,x){
 const d=new Date(x.at),now=d.getHours()*60+d.getMinutes(),here=areaOf(b.address),day=timed(dayStops(b,x));
 const prev=day.filter(([t])=>mins(t)<now).at(-1),next=day.find(([t])=>mins(t)>now),end=(y,m)=>y?{t:spanOf(y[0],y[2]),area:y[1],m}:null;
 return {here,at:spanOf(d.getHours()+':'+String(d.getMinutes()).padStart(2,'0'),b),prev:end(prev,prev&&drive(prev[1],here)),next:end(next,next&&drive(here,next[1]))};
}
// The drive into this booking from the booking before it that day (none on a day where it comes first:
// the leg from the office is not shown, so it is not compared either).
const moveIn=(b,x)=>around(b,x).prev?.m??null;
// The whole day in time order with the drives between, this booking at x in its place.
const dayStopsList=(b,x,service=false)=>el('div',{class:'rough-bk-route rough-slot-day'+(service?' has-service':'')},route(b,x).flatMap((r,k)=>[k&&r.m!=null?el('span',{class:'rough-bk-hop'+(r.me?' is-in':'')},el('span',{class:'rough-bk-dots','aria-hidden':'true'}),el('span',{text:'移動 '+r.m+'分'})):null,
  el('span',{class:'rough-bk-stop'+(r.me?' rough-bk-me':'')},el('span',{class:'rough-bk-tm',text:r.span||r.t}),el('span',{text:r.label}),service?clipText(r.y.service):null)]));
// One line a booking: 時刻・お客様・サービス内容・地区・割り当て (a business of one has no 割り当て).
const stopLines=(b,list)=>el('div',{class:'rough-slot-list'+(soloStaff()?' is-solo':''),role:'list'},list.map(([t,area,y,who])=>
 el('div',{class:'rough-slot-item'+(y===b?' is-me':''),role:'listitem'},el('span',{text:t==='時間未定'?t:spanOf(t,y)}),y===b?el('strong',{text:'この予約'}):clipText(y.name),clipText(y.service),clipText(area),soloStaff()?null:who?whoNode(who):el('span',{text:STATE.noWho}))));
// The day when several people go out has no drive between two of them (each is someone's own round).
const dayLines=(b,x)=>stopLines(b,[...timed(dayStops(b,x)),[x.at.slice(11,16).replace(/^0/,''),areaOf(b.address),b,b.staff]].sort((p,q)=>mins(p[0])-mins(q[0])).concat(dayStops(b,x).filter(([t])=>t==='時間未定')));
// One person's day (the one chosen, or a business of one) is a round with its drives.
const dayBody=(b,x)=>x.who||soloStaff()?dayStopsList(b,x,true):dayLines(b,x);
// Before a wished time is fixed (2026-12-26 本人「同じ時間帯で他に何の予約が入ってるか…割り当て可能なスタッフとチーム」): the bookings
// whose work meets it, who can go, and the rest of the day.
function slotBody(b,x){
 const same=sameStops(b,x),rest=restStops(b,x),can=takers(b,x.at),part=(name,...v)=>el('section',{class:'rough-slot-part'},el('h3',{text:name}),...v);
 const who=n=>{const lack=lackNote(n,b,x.at),team=teamOf(n)?'メンバー：'+membersText(n):'';return lack||team?tipText(whoLabel(n)+(lack?' ⚠':''),[team,lack].filter(Boolean).join('\n\n')):el('span',{text:n});};
 const row=(name,list,none)=>el('div',{class:'rough-slot-can'},el('span',{text:name}),el('div',{},list.length?list.map(who):el('span',{class:'is-none',text:none})));
 return el('div',{class:'rough-slot-look'},isAnytime(x.at)?null:part('同じ時間の予約',same.length?stopLines(b,same):el('p',{class:'is-none',text:'なし'})),
  soloStaff()?null:part('割り当て可能',row('スタッフ',can.people,'いません'),Object.keys(TEAMS).length?row('チーム',can.teams,'なし'):null),
  rest.length?part('この日の予約',soloStaff()?dayStopsList(b,x):stopLines(b,rest)):null);
}
// The same of any time, for finding one (rough-open-times.js).
const byNo=no=>visible().find(x=>x.no===no);
export const dayRoute=(no,at,who='')=>dayBody(byNo(no),{at,who}),driveAt=(no,at,who='')=>moveIn(byNo(no),{at,who}),isLast=(no,at,who='')=>!around(byNo(no),{at,who}).next;
// 日時選択: one wished time is one line, the booking before → this booking → the booking after (2026-12-16 本人). Every line has the
// same places whatever the day holds, so the drives and 確定 are compared straight down; 同じ時間の予約 opens what to know before 確定 beside it.
function slotRow(b,x,i,redraw){
 const a=around(b,x),gone=slotGone(x),date=when(x.at).split('）')[0]+'）';
 const stop=(s,none)=>el('span',{class:'rough-slot-stop'+(s?'':' is-none')},s?[el('b',{text:s.t}),el('span',{text:s.area,title:s.area})]:none);
 const hop=(s,cls='')=>el('span',{class:'rough-slot-hop'+(s?cls:' is-none')},s&&s.m!=null?'移動 '+s.m+'分':'');
 const any=isAnytime(x.at),span=any?when(x.at):date+a.at,label=any?'この日の予約 '+dayStops(b,x).length+'件':'同じ時間の予約 '+sameStops(b,x).length+'件';
 const more=button(label,()=>openBeside(more,()=>roughDialog(span,slotBody(b,x),{width:348})),{class:'rough-slot-more','aria-label':label+'（'+span+'）'});
 return el('div',{class:'rough-slot',role:'group','aria-label':'第'+(i+1)+'希望 '+when(x.at)},
  el('div',{class:'rough-slot-when'},el('span',{class:'rough-slot-order'},'第'+(i+1)+'希望',more,x===shortest(b)?el('span',{class:'rough-bk-neartag',text:'移動が一番短い'}):null),
   el('span',{class:'rough-slot-date'},el('strong',{class:gone?'is-gone':'',text:date+a.at}))),
  el('div',{class:'rough-slot-line'},stop(a.prev,'前の予約なし'),hop(a.prev,' is-in'),el('span',{class:'rough-slot-me'},el('b',{text:a.at}),el('span',{text:'この予約（'+a.here+'）',title:a.here})),hop(a.next),stop(a.next,'次の予約なし')),
  gone?el('span',{class:'rough-bk-gone',text:'過ぎました'}):button('確定',()=>choose(b,x,redraw),{class:'primary rough-slot-go','aria-label':when(x.at)+'で日時を確定'}));
}
// The open candidate with the shortest drive into it (none when two are equal).
const shortest=b=>{const open=b.slots.filter(x=>!slotGone(x)).map(x=>[x,moveIn(b,x)]).filter(([,t])=>t!=null).sort((p,q)=>p[1]-q[1]);return open[0]&&!(open[1]&&open[1][1]===open[0][1])?open[0][0]:null;};
// 案A keeps the surface to the button; the window it opens explains it (tip=false).
const otherDate=(b,redraw,short=false,tip=true)=>el('div',{class:'rough-bk-other'},button(short?'他の日時':'他の日時を提案',()=>propose(b,redraw),{'aria-label':'他の日時を提案'}),!tip?null:infoTip('お客様の希望の日時に行けない時に使います。\n提案した日時は、お客様にメールで届きます。','他の日時を提案の説明'));
// A visit of a 定期 taken off with この回をスキップ is お休み, not a cancel: the 定期 goes on.
const goneName=b=>b.cancelBy==='skip'?'スキップ':'キャンセル';
const headLine=b=>el('div',{class:'rough-bk-top'},b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):pill(b),b.status!=='cancelled'&&payOf(b)[1]?payTag(b):null,el('span',{text:'受付番号 '+b.no}),el('span',{text:'受付日時 '+fmt(b.got)}));
function parts(b,redraw,{withPlace=true}={}){
 const s=statusOf(b);
 const out={head:headLine(b),next:nextBox(b,redraw),cancelled:b.status==='cancelled'};
 // A visit taken off when its 定期 ended still holds the ending's mail for 10 minutes: the sample can let it go.
 if(out.cancelled){out.sample=sampleSteps(b,redraw);return out;}
 out.customer=section('お客様',brief([['お名前',el('span',{class:'rough-bk-who'},el('span',{text:b.name}),isNewClient(b)?el('span',{class:'rough-bk-new',text:'NEW'}):null)],
  ['顧客ID',el('span',{class:'rough-bk-who'},idLink(b),
   infoTip('押すと、顧客名簿のお客様のページが開きます。\n連絡先と、これまでの予約を見られます。','顧客IDの説明'))],
  ['登録の住所',b.home||b.address],['受付番号',b.no],['フラグ',el('span',{class:'rough-flag',text:flagName(flagOf(b))})],
  ['マーカー',marksOf(b).length?el('span',{class:'rough-bk-who'},marksOf(b).map(m=>el('span',{class:'rough-marker',text:m}))):el('span',{class:'rough-bk-none',text:'なし'})]]));
 out.request=section('依頼内容',brief([['サービス内容',b.service],['料金表の金額',money(b.price)],...(withPlace?placeRows(b):[]),['写真・動画',mediaStrip(b.media,b.name+' 様の写真・動画')]]));
 out.when=s==='pick'?el('section',{class:'rough-bk-part rough-bk-pick','aria-label':'予約日時の候補'},withPlace?null:el('h3',{},'予約日時'),
  el('div',{class:'rough-bk-slots'},b.slots.map((x,i)=>slotCard(b,x,i,redraw,!withPlace))),
  withPlace?otherDate(b,redraw):null)
  :section('予約日時',el('div',{class:'rough-bk-line'},el('p',{class:'rough-bk-when',text:when(b.at)+(s==='offered'?'（提案中）':'')}),
   ['offered','unpaid','fixed'].includes(s)&&b.status!=='cancelled'?button(icon('edit'),()=>changeDate(b,redraw),{class:'rough-icon-button','aria-label':'予約日時を変更',title:'予約日時を変更'}):null));
 out.staff=b.at&&s!=='offered'?el('div',{},
  section('割り当て',el('div',{class:'rough-bk-line'},brief(!b.staff?[['個人・チーム',el('span',{class:'rough-bk-warn',text:'まだ決まっていません'})]]:teamOf(b.staff)?[['チーム',whoLabel(b.staff)],['メンバー',teamOf(b.staff).join('・')]]:[['個人',b.staff]]),
   s==='done'?null:button(icon('edit'),()=>assign(b,redraw),{class:'rough-icon-button','aria-label':'割り当てを編集',title:'編集'}))),
  section('車両',el('div',{class:'rough-bk-line'},brief([['使う車両',b.car||'なし']]),
   s==='done'?null:button(icon('edit'),()=>assignCar(b,redraw),{class:'rough-icon-button','aria-label':'車両を編集',title:'編集'})))):null;
 if(!['pick','offered'].includes(s)){
  const acts=[],dep=depOf(b);
  if(recordable(b)&&(s==='unpaid'||s==='done'))acts.push(button('受け取りを記録',()=>record(b,redraw)));
  if(canRefund(b))acts.push(button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}));
  out.pay=section('支払い',brief([[b.final!=null?totalWord():'金額',money(amount(b))],dep?['一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))]:null,taken(b)?['受け取り済み',money(taken(b))]:null,s==='done'&&left(b)>0?['残り',money(left(b))]:null,['支払い',payTag(b)],b.refunded?['返金済み',money(b.refunded)]:null,
   ['払い方',monthAfter(b)?'定期（毎月決まった日にまとめて請求）':monthAhead(b)?'定期（前の月に翌月分をまとめて）':isRec(b)&&pre(b)?'定期（予約の前に1回ごと）':isRec(b)?'定期（作業の後に1回ごと）':dep?'一部入金（予約時に一部、残りは作業完了後）':before()?'全額前払い（予約時に決済リンク）':'後払い（作業完了後にその場で）']]),acts.length?el('div',{class:'rough-bk-actions'},acts):null);
 }
 const sentWith=k=>(b.mails||[]).find(m=>m.files?.includes(k)),withMail=m=>'「'+mailLabel(m.type)+'」に添付して'+(m.wait&&b.pending?'、'+hm(b.pending.until)+'に送ります':'送りました（'+fmt(m.t)+'）');
 out.quote=section(['見積書・請求書・領収書',b.final==null?infoTip('作業を完了すると、書類がメールで届きます。\n・その場で受け取った時：領収書\n・受け取らなかった時：請求書と決済リンク','書類の説明'):null],
  el('div',{class:'rough-bk-line'},brief([['金額',money(b.quote??b.price)+'（'+inGst('GST込み・')+(b.quote!=null?'見積書で直した金額':b.byHand?'予約を作った時の金額':'予約フォームの金額')+'）'],
    ['見積書',b.quote!=null?docButton(b,'quote'):s==='pick'?el('span',{class:'rough-bk-who'},button('見積書を添付',()=>quoteDialog(b,redraw),{class:'rough-link-button'}),infoTip('写真・動画を見て、明細と金額を直します。\n日時を確定した時のメールに、この見積書が付きます。','見積書の添付の説明')):'添付していません'],
    b.quote!=null?['送信',sentWith('quote')?withMail(sentWith('quote')):'日時を確定すると、「'+mailLabel(quoteMail(b))+'」のメールに添付して送ります'+(!before()&&changed(b)?'（金額を直したため、お客様の「はい」を待ちます）':'')]:null]),
   s==='pick'&&b.quote!=null?el('div',{class:'rough-bk-quoteacts'},button(icon('edit'),()=>quoteDialog(b,redraw),{class:'rough-icon-button','aria-label':'見積書の明細を直す',title:'明細を直す'})):null),
  b.final!=null?brief([[totalWord(),money(b.final)],...['invoice','receipt'].filter(k=>b.docs?.[k]).flatMap(k=>[[DOC_NAMES[k],docButton(b,k)],['送信',sentWith(k)?withMail(sentWith(k)):'—']])]):null);
 out.sample=sampleSteps(b,redraw);
 return out;
}
const pick=(p,keys)=>keys.map(k=>p[k]).filter(Boolean);
// ---- the flow of one booking, stage by stage ----
// Prepaid and recurring pay before the work; postpaid takes the money after it.
const MAIL_STAGE={'day-of':'fixed','survey-fixed':'survey','survey-remind':'survey','refund-mail':'take','refund-done':'take','fee-undo':'pay','auto-fail':'take','visit-remind':'fixed','yes-remind':'date','invoice-remind':'take','plan-reopen':'got','month-remind':'plan','month-fail':'plan','next-visit':'got','plan-change':'got','plan-schedule':'got','visit-skip':'plan','plan-end':'got','month-pay':'pay','month-bill':'take','month-receipt':'take','date-add':'date','date-unset':'date','quote-yes':'date','invoice-mail':'take','receipt-mail':'take','booking-reply':'got','booking-notice':'got','date-confirm':'date','date-ask':'date','payment-link':'pay','payment-remind':'pay','auto-cancel':'pay','booking-cancel':'date','booking-fixed':'fixed','date-change':'date','date-moved':'date'};
// 全額前払い with money still asked after the work (a line added at 作業を完了: Jobber invoices the balance left after the
// payment taken ahead) has 精算 too, where that rest is taken.
const restAfter=b=>pre(b)&&!depOf(b)&&b.status==='done'&&!monthly(b)&&(!b.paid||!!b.docs?.invoice||(b.pays||[]).some(p=>p.label===AFTER_WORK));
function flow(b){
 const s=statusOf(b),p=pre(b),dep=depOf(b);
 const keys=!p?['got','date','fixed','done','take']:dep||restAfter(b)?['got','date','pay','fixed','done','take']:['got','date','pay','fixed','done'];
 if(b.survey)keys.splice(1,0,'survey');
 const names={got:'受付',survey:'下見',date:'日時選択',pay:dep?'一部入金':'支払い',fixed:'スタッフの割り当て',done:'作業完了',take:'精算'};
 const here={pick:surveyOpen(b)?'survey':'date',offered:'date',unpaid:'pay',fixed:b.staff?'done':'fixed',done:b.paid?null:keys.includes('take')?'take':'done'}[s];
 const now=b.status==='cancelled'?-1:here?keys.indexOf(here):keys.length;
 return keys.map((k,i)=>({k,name:names[k],state:b.status==='cancelled'?(i<=keys.indexOf('date')?'is-done':'is-off'):i<now?'is-done':i===now?'is-now':''}));
}
const stageBar=b=>el('ol',{class:'rough-bk-steps','aria-label':'予約の流れ'},flow(b).map((x,i)=>el('li',{class:x.state},el('span',{text:x.state==='is-done'?'✓':String(i+1)}),x.name)));
// What each stage card shows (案A).
function stageBody(b,k,redraw){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),line=(label,v)=>el('div',{class:'rough-bk-kv'},el('span',{text:label}),el('strong',{},v));
 if(k==='got')return [line('受付日時',fmt(b.got)),line('サービス内容',clipText(b.service)),line('写真・動画',mediaText(b.media))];
 if(k==='survey')return [line('下見の日時',when(b.survey.at)),line('担当',whoLabel(b.survey.staff)),line('下見',b.survey.done?'完了':'これから')];
 if(k==='date'&&s==='pick'&&surveyOpen(b))return [el('p',{class:'rough-bk-later',text:'下見が終わった後に、見積書を付けて予約日時を決めます。'})];
 if(k==='date'){
  if(s==='pick')return [line('見積書',b.quote==null?button('見積書を添付',()=>quoteDialog(b,redraw),{class:'rough-link-button'}):'添付する（'+money(b.quote)+'）'),el('div',{class:'rough-bk-minislots'},b.slots.map((x,i)=>el('div',{class:'rough-bk-minislot'},
    el('span',{text:'第'+(i+1)+'希望'}),el('strong',{text:when(x.at)}),el('small',{class:!onShift(x.at).length?'rough-bk-warn':'',text:'出勤 '+onShift(x.at).length+'人・予約 '+dayStops(b,x).length+'件'}),
    button('日時を確定',()=>choose(b,x,redraw),{class:'primary'})))),button('他の日時を提案',()=>propose(b,redraw),{class:'rough-link-button'})];
  return [line('予約日時',when(b.at)+(s==='offered'?'（提案中）':'')),s==='offered'?line('返事の期日',d.reply):null];
 }
 if(k==='pay'){
  const acts=[!b.paid&&s==='unpaid'?button('受け取りを記録',()=>record(b,redraw)):null,canRefund(b)?button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}):null];
  return [depOf(b)?line('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))):line('金額',money(amount(b))),line('支払い',payTag(b)),s==='unpaid'&&!b.overdue&&!b.failed?line('決済の期日',d.pay):null,b.refunded?line('返金済み',money(b.refunded)):null,...acts];
 }
 if(k==='fixed'){
  if(!b.at||['pick','offered'].includes(s))return [el('p',{class:'rough-bk-later',text:'予約日時が決まると、割り当てを決められます。'})];
  return [line('割り当て',b.staff?whoLabel(b.staff):el('span',{class:'rough-bk-warn',text:'まだ決まっていません'})),line('車両',b.car||'なし'),s==='done'?null:button(b.staff?'割り当てを変更':'割り当てを確定',()=>assign(b,redraw),{class:b.staff?'rough-link-button':'primary'})];
 }
 if(k==='done')return s==='done'?[line('作業','完了')]:s==='fixed'&&!b.staff?[line('予約日時',when(b.at)),el('p',{class:'rough-bk-later',text:'割り当てが決まった後に、作業を完了します。'})]:s==='fixed'?[line('予約日時',when(b.at)),button('作業を完了',()=>finish(b,redraw),{class:'primary'})]:[el('p',{class:'rough-bk-later',text:'確定した後に、作業を完了します。'})];
 if(k==='take')return s==='done'?[line(totalWord(),money(amount(b))),taken(b)?line('受け取り済み',money(taken(b))):null,!b.paid?line('残り',money(left(b))):null,line('支払い',payTag(b)),recordable(b)?button('受け取りを記録',()=>record(b,redraw),{class:'primary'}):null]:[el('p',{class:'rough-bk-later',text:monthAfter(b)?'毎月決まった日に、その月の分をまとめて請求します。':depOf(b)?'作業の後に、残りをその場で受け取ります。':'作業の後に、その場で受け取ります。'})];
 return [];
}
// Everything that happened to one booking, oldest first, each tagged with its stage.
function timeline(b){
 const keys=flow(b).map(x=>x.k),fit=k=>keys.includes(k)?k:k==='pay'?'take':k==='take'?'pay':'got';
 return [{t:b.got,text:visitN(b)>1?'定期の予約を、自動で作りました（'+b.n+'回目）':b.csv?'CSVの取り込み'+(b.csv.file?'（'+b.csv.file+'）':''):b.byHand?'事業所が予約を作りました':'予約フォームから受付',kind:'',stage:'got'},...(b.events||[]).map(e=>({...e,text:e.soon&&b.pending?e.soon:e.text,stage:fit(e.stage||'got')})),
  ...(isArchived(b)&&!b.archived?[{t:archiveAt(b),text:autoArchiveText(b)+'、自動でアーカイブしました',kind:'',stage:'got'}]:[]),
  // What the customer mailed back and what was answered in 顧客名簿's MSG, read from where they are kept. A change asked of the quote has its own line.
  ...(b.inbox||[]).filter(m=>m.kind!=='change').map(m=>({t:m.t,text:'お客様から返信が届きました（「'+m.text+'」）',kind:'',stage:'got'})),
  ...(clientOf(b).msgs||[]).filter(m=>m.no===b.no).map(m=>({t:m.t,text:(m.who?m.who+'が、':'')+'MSGで返信しました（「'+m.text+'」）',kind:'',stage:'got'})),
  ...(b.mails||[]).map(m=>({t:m.sentAt??m.t,mail:m,stage:fit((m.type==='refund-mail'&&m.from)||MAIL_STAGE[m.type]||'got')}))].sort((x,y)=>x.t-y.t);
}
const toWhom=m=>m.type==='booking-notice'?'御社':m.to==='site'?'現場の連絡先':m.to==='bill'?'請求先':'お客様';
const logRow=(b,x)=>el('li',{class:x.mail?'is-mail':x.kind?'is-'+x.kind:''},
 el('span',{class:'rough-bk-time',text:fmt(x.t)}),
 x.mail?el('span',{class:'rough-bk-histtext'},icon('envelope'),' ',mailLabel(x.mail.type)+(mailLabel(x.mail.type).includes('あて')?'':'（'+toWhom(x.mail)+'あて）')+mailState(x.mail),x.mail.files?.length?el('span',{class:'rough-bk-clip',title:'添付：'+(x.mail.names||x.mail.files.map(k=>fileName(b,k))).join('、')},' ',icon('paperclip'),' '+x.mail.files.map(k=>DOC_NAMES[docKey(b,k)[0]]).join('・')):null):el('span',{class:'rough-bk-histtext',text:x.text}),
 x.mail?button('詳細',()=>mailDialog(b,x.mail),{class:'rough-link-button'}):null);
// What has just happened and what the booking is waiting for (案A).
function nowLine(b){
 const s=statusOf(b),last=timeline(b).at(-1);
 const happened=last.mail?'「'+mailLabel(last.mail.type).replace(/（.*あて）/,'')+'」'+(last.mail.off?'は、お客様の設定で送りませんでした':last.mail.wait&&b.pending?'を、'+hm(b.pending.until)+'に'+toWhom(last.mail)+'に送ります':'を'+toWhom(last.mail)+'に送りました'):last.text;
 const waiting=b.status==='cancelled'?'この予約はキャンセルされました':s==='pick'?(surveyOpen(b)?'下見（'+when(b.survey.at)+'）を待っています':'日時を確定してください'):s==='offered'?(replyLate(b)?'お客様の返事の期日を過ぎています':'お客様の返事を待っています')
  :s==='unpaid'?(payLate(b)||b.failed?'決済の期日を過ぎています':'お客様の'+(depOf(b)?'一部入金の':'')+'支払いを待っています'):s==='fixed'?(b.staff?'作業日（'+when(b.at)+'）を待っています':'割り当ての決定を待っています')
  :b.paid?'すべて完了しました':monthAfter(b)?'毎月の請求日を待っています':b.docs?.invoice?(waitMail(b,'invoice')?'請求書は、'+hm(b.pending.until)+'に送ります':'お客様の支払いを待っています（請求書を送信済み）'):'お客様からの受け取りを待っています';
 return el('div',{class:'rough-bk-nowline'+(b.status==='cancelled'||/過ぎ/.test(waiting)?' is-warn':''),role:'status'},el('span',{class:'rough-bk-nowlabel',text:'いまの状況'}),
  el('span',{class:'rough-bk-time',text:fmt(last.t)}),el('span',{class:'rough-bk-nowtext',text:happened}),el('span',{class:'rough-bk-nowwait',text:'→ '+waiting}));
}
function stageCards(b,redraw){
 const items=timeline(b),off=b.status==='cancelled';
 return el('div',{class:'rough-bk-flow',role:'list','aria-label':'予約の流れ'},flow(b).map((x,i)=>{
  const mine=items.filter(e=>e.stage===x.k),body=off?stageBody(b,x.k,redraw).filter(n=>n&&n.tagName!=='BUTTON'&&!n.classList?.contains('rough-bk-minislots')):stageBody(b,x.k,redraw).filter(Boolean);
  return el('section',{class:'rough-bk-stage '+x.state,role:'listitem'},
   el('h3',{},el('span',{class:'rough-bk-stageno',text:x.state==='is-done'?'✓':String(i+1)}),x.name,x.state==='is-now'?el('span',{class:'rough-bk-nowtag',text:'いまここ'}):null),
   el('div',{class:'rough-bk-stagebody'},...body),
   mine.length?el('ol',{class:'rough-bk-history rough-bk-stagelog','aria-label':x.name+'の経過'},mine.map(e=>logRow(b,e))):null);
 }));
}
// Everything that happened, newest last (案B・案C).
// The history beside the request, no taller than the request: more lines scroll inside it,
// opened at the newest, so the wished times below stay on the first screen.
function cappedHistory(b){
 const h=history(b),ol=h.querySelector('ol'),box=el('div',{class:'rough-bk-histscroll'});
 ol.replaceWith(box);box.append(ol);
 requestAnimationFrame(()=>{box.scrollTop=box.scrollHeight;});
 return h;
}
// Choosing the date (案B・C): the wished times first, as the widest and heaviest row, then the request
// on the left and the history on the right, no taller than the request.
function pickLayout(b,p){
 const cols=(main,side,cls='')=>el('div',{class:'rough-bk-cols'+cls},el('div',{class:'rough-bk-colmain'},...[main].flat()),el('div',{class:'rough-bk-colside'},side));
 return [el('div',{class:'rough-bk-wide'},p.when),cols(p.request,cappedHistory(b),' is-capped'),cols(p.quote,p.customer)];
}
function history(b){
 return section('途中経過',
  el('ol',{class:'rough-bk-history'},timeline(b).map(x=>logRow(b,x))));
}
// The booking with its content on the left and its history on the right (案B・C).
function twoColumns(b,ui){
 const p=parts(b,ui.redraw);
 return el('div',{class:'rough-bk-detail2'},el('h2',{class:'rough-bk-title'},whoLine(b)),p.head,p.cancelled?null:stageBar(b),p.next,
  ...(statusOf(b)==='pick'?pickLayout(b,p):[el('div',{class:'rough-bk-cols'},el('div',{class:'rough-bk-colmain'},...pick(p,['when','staff','pay','quote','customer','request'])),el('div',{class:'rough-bk-colside'},history(b)))]),p.sample);
}
// 案A copies Jobber's job page whole (2026-12-07 本人「まず全部取り入れて、要らないものを省く」): the top card,
// profitability, line items, labor, expenses, visits, billing, the industry card and notes on the right.
// Our own parts sit inside that frame: the stage bar, choosing a wished time, the photos and the quote.
// Costs, hourly rates and the work times of finished samples are made-up sample figures.
// Beside its button, newest first, with the page still in view (Jobber's activity feed).
function historyDialog(b,at){
 openBeside(at,()=>roughDialog('途中経過',el('ol',{class:'rough-bk-history rough-bk-histlist'},timeline(b).reverse().map(x=>logRow(b,x))),{width:348}));
}
// The people on the staff list now (one removed since is not offered); the signed-in sample person first chosen.
// Who is using the screen: each page sets it as it opens.
let USER='';
const people=()=>STAFF.map(x=>x.name),pickPerson=(sel,want)=>{sel.value=[want,USER].find(n=>[...sel.options].some(o=>o.value===n))||sel.options[0]?.value||'';};
// 人件費 per hour: the person's pay on the day of the work, kept by 勤怠 with the day each pay applies from, with 年金（super）
// on top, by their number (rough-staff.js hourlyCostOn, the one place the timers also count with).
const hourlyOn=(who,t)=>hourlyCostOn(who,companyDay(t));
const md=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日';};
// A date in a mail, with its weekday as the mails' times have (12月18日（金）).
const mday=t=>{const d=new Date(t);return md(t)+'（'+WEEK[d.getDay()]+'）';};
const day=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
// Finished samples worked two hours from the booked time, one row per person in the team. A row keeps its person by number
// (who), so a new name, or a new person with the name of one removed, never takes another person's work times. A row keeps
// the pay per hour it was recorded at (rate), as Jobber's labour costs do: a pay changed later leaves the booking as it was.
const laborRow=(who,from,to,note)=>({who:idOf(who),from,to,note,rate:hourlyOn(who,from)});
// The time from the timers (and the 勤怠 records corrected), kept with 勤怠 (rough-staff.js jobTimes), as Jobber's timesheet
// entries for a job show in its Labor: {who, from, to (null while its timer runs), rate, timer:true, day, start (as the record has them)}. A
// night's time past midnight (24:50 on the day the work began) is the next day's.
const recordAt=(date,t)=>+new Date(date+'T'+wall(t))+(t>='24:00'?864e5:0);
const timerRows=b=>jobTimes(b.no).map(x=>({who:x.who,from:recordAt(x.date,x.from),to:x.to?recordAt(x.date,x.to):null,note:'',rate:x.rate,timer:true,day:x.date,start:x.from}));
// The rows written on the booking. A finished sample with none, and no timer on it, shows the two hours of its people.
const typedLabor=b=>b.labor??(b.status==='done'&&b.staff&&!jobTimes(b.no).length?crewOf(b).map(n=>laborRow(n,+new Date(b.at),+new Date(b.at)+72e5,'')):[]);
const laborOf=b=>[...typedLabor(b),...timerRows(b)].sort((x,y)=>x.from-y.from);
// A timer still running has no cost yet (Jobber: labour costs are not counted until the timer has stopped).
const laborCost=x=>x.to==null?0:round2((x.to-x.from)/36e5*(x.rate??hourlyOn(x.who,x.from)));
const hours=x=>{const m=Math.round((x.to-x.from)/6e4);return (m>=60?Math.floor(m/60)+'時間':'')+(m%60||m<60?m%60+'分':'');};
const expensesOf=b=>b.expenses||[];
// 経費 (rough-expenses-view.js) reads this file, so what a booking needs of it is handed over when it loads: its windows, and
// every expense of a booking (entered here, or on 経費 with this 受付番号; Jobber counts an expense put on a job in its profit).
let costs=null;
export function lendExpenses(x){costs=x;}
const costsOf=b=>costs?costs.of(b):[];
// The expenses entered on a booking are kept on it; say: the line in 途中経過.
export function setExpenses(b,list,say=''){b.expenses=list;if(say)wrote(b,say,'');keep();}
// A number is not used again after an expense is deleted (社内チャット may hold its card).
export function newExpenseId(b){b.expenseN=Math.max(b.expenseN||0,...expensesOf(b).map(x=>Number(String(x.id||'').split('-E')[1])||0))+1;return b.no+'-E'+b.expenseN;}
// The day a record made on the booking starts on: the booking's day as written on it (its date and time are the company's
// clock), else today on the company's clock. Kept as that day's noon on the company's clock (companyNoon).
const bookingDay=b=>b.at?b.at.slice(0,10):companyDay(NOW),dayMd=t=>{const [,m,d]=companyDay(t).split('-').map(Number);return m+'月'+d+'日';};
const kindOf=b=>isRec(b)?'定期（'+everyText(seriesOf(b))+'）':'1回だけ';
// 請求 says how a 定期 is billed; 支払いの時期 says when this visit's money is taken (the deposit only at the first).
const billOf=b=>isRec(b)?UNIT_NAMES[unitOf(b)]:'—';
const howPay=b=>depOf(b)?'一部入金':pre(b)?'全額前払い':'後払い';
// Only 全額前払い takes money automatically; the customer says yes or no at the first payment.
// あり shows, on hover, the consent as the customer agreed to it (when, and the words).
const autoPay=b=>!isRec(b)||!autoOffer()?'なし':seriesOf(b).auto?(c=>c?tipText('あり（'+(c.t?md(c.t)+'に同意':'同意あり')+'）','カード保存の同意日：'+(c.t?fmt(c.t):'—')+'\n\n同意の文：\n'+c.text):'あり')(consentOf(seriesOf(b))):pre(b)&&visitN(b)===1&&!taken(b)?'1回目の決済でお客様が選ぶ':'なし';
// 種類 and 自動の引き落とし only mean something to a vendor that takes 定期 bookings.
const recurringOn=()=>vendorSetting('recurring')==='on';
const partHead=(title,...tools)=>el('div',{class:'rough-bk-parthead'},el('h3',{},...[title].flat()),el('div',{class:'rough-bk-parttools'},...tools.filter(Boolean)));
const addButton=(label,fn)=>button(icon('plus'),fn,{class:'rough-bk-add','aria-label':label,title:label});
const numCell=t=>el('td',{class:'is-num',text:t});
const emptyRow=(n,text='—')=>el('tr',{},el('td',{colspan:n,class:'rough-bk-linesempty'},el('span',{text})));
const lines=(heads,rows,n=heads.length)=>el('div',{class:'rough-bk-linescroll'},el('table',{class:'rough-bk-lines'},
 el('thead',{},el('tr',{},heads.map(([h,num])=>el('th',{scope:'col',class:num?'is-num':'',text:h})))),el('tbody',{},rows)));
const label=(k,v)=>el('div',{class:'rough-bk-stat'},el('span',{text:k}),el('strong',{},v));
// Waiting for the customer's 「はい」: what was proposed, when it was sent, the state, the deadline and how far past it (or how long is left),
// so the business can follow up or answer a question from the customer (2026-12-12 本人). The last place keeps its spot either way.
const span=ms=>{const m=Math.max(0,Math.floor(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),n=m%60;
 return m<1?'1分未満':d?d+'日'+(h?h+'時間':''):h?h+'時間'+(n?n+'分':''):n+'分';};
function replyStats(b){
 // While the customer's request to change the quote waits, nothing is due from them: the deadline comes again with the new quote.
 const base=baseOf(b),due=asking(b)?null:toldDue(b,'reply'),over=replyLate(b);
 return el('div',{class:'rough-bk-stats'},label('提案した予約',when(b.at)),label('提案日',base.offered?when(base.offered):'—'),label('対応状況',listState(b)),
  label('返事の期日',due?el('span',{class:over?'rough-bk-warn':'',text:when(due)}):'—'),
  label(over?'超過時間':'残り時間',!due?'—':el('span',{class:over?'rough-bk-warn':'',text:span(over?NOW-due:due-NOW)})));
}
// The same five places for the payment: the amount, the link sent, the state, the deadline and the time left or past.
function payStats(b,first){
 const due=toldDue(b,'pay'),over=payLate(b),sentT=lastSent(b,'payment-link');
 // Taken from the card on its day: that day stands in place of the link's three. After a failed charge the link is what comes next.
 const byCard=!sentT&&(autoAhead(b)||b.failed&&isRec(b)&&!monthly(b)&&seriesOf(b).auto);
 if(byCard)return el('div',{class:'rough-bk-stats'},first,label('引き落とし日',md(chargeAt(b))),b.failed?label('決済リンクの送信日','未送信'):null,label('対応状況',listState(b)));
 return el('div',{class:'rough-bk-stats'},first,label('決済リンクの送信日',sentT?when(sentT):'未送信'),label('対応状況',listState(b)),
  !sentT&&!due?null:label('決済の期日',due?el('span',{class:over?'rough-bk-warn':'',text:when(due)}):'—'),
  !sentT&&!due?null:label(over?'超過時間':'残り時間',!due?'—':el('span',{class:over?'rough-bk-warn':'',text:span(over?NOW-due:due-NOW)})));
}
// While choosing the date, attaching a quote takes Jobber's main button spot at the top right, so it is on the
// first screen; the dialog shows the photos and videos beside the amount.
// The page's top: the name and the history. A cancelled booking keeps its reception details here, as it has no steps.
// The work of today (移動中・作業中・作業未完了), said beside the name as on 地図 and ダッシュボード.
const WORK_LOOK={now:'done',coming:'needs',late:'late',done:'needs'},workOf=b=>[[b.at,'work'],...(b.extra||[]).filter(x=>x.ok).map(x=>[x.at,'extra'])].filter(([at])=>!dayDone(b,at)).map(([at,k])=>workNow(b,at,k)).find(Boolean)||null;
const workPill=b=>{const x=workOf(b);return x?el('span',{class:'rough-bk-status is-'+WORK_LOOK[x.key],text:x.word}):[BELL.workLate,BELL.surveyLate].includes(stateOf(b)[0])?pill(b):null;};
function jobHead(b,r){
 const gone=b.status==='cancelled';
 const acts=el('div',{class:'rough-bk-jobacts'},
  canCancel(b)?button('予約の取り消し',()=>cancelBooking(b,r),{class:'rough-side'}):canRestore(b)?button('予約を再開',()=>restoreBooking(b,r),{class:'rough-side'}):null,
  button(tileIcon('history',30),e=>historyDialog(b,e.currentTarget),{class:'rough-icon-button rough-bk-histbtn','aria-label':'途中経過を表示',title:'途中経過'}));
 // The name band stays at the top while the page scrolls; a cancelled booking's head holds its reception too, so it scrolls.
 // Beside the name, the date only: the address is in 受付 (2026-12-16 本人「2箇所もいらない」).
 const info=gone?null:el('span',{class:'rough-bk-jobinfo'},el('span',{class:'rough-bk-jobwhen',text:b.at?when(b.at):STATE.noDate})),work=gone||isArchived(b)?null:workPill(b);
 return el('section',{class:'rough-bk-jobhead'+(gone?'':' is-pinned')},
  el('div',{class:'rough-bk-jobtop is-title'},el('h2',{class:'rough-bk-jobtitle'},clipText(b.name+' 様の予約','rough-bk-titlename')),info,
   gone?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):isArchived(b)?pill(b):work,acts),gone?reception(b):null);
}
// What came in (受付): who and where, the booking's numbers, the service and its photos and videos.
// Enough to choose a date; the cost and price lines sit with the money, under the payment step.
// The papers as small tiles (local PNG files next to the other icons): the quote is the red PDF.
// Every paper is a PDF: one page-shaped mark for all three (the name beside it says which).
// The one mark of a paper (rough-files.js pdfMark's drawing).
const docArt=size=>el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:size,height:size,alt:'',class:'rough-bk-docart'});
const docMark=(b,k)=>{const kind=docKey(b,k)[0];return button([docArt(32),el('span',{text:DOC_NAMES[kind]})],()=>openDoc(b,k),{class:'rough-bk-docmark','aria-label':docNo(b,k)+'を開く'});};
// フラグ・マーカー sit after the customer ID, which has the same length for every customer, so they
// keep the same place on every booking (the name line holds only the name). Each slot is kept even when empty. A second marker and more go into the first one's tip.
function clientTags(b){
 const m=marksOf(b);
 return el('span',{class:'rough-bk-clienttags'},
  el('span',{class:'rough-bk-tagbox is-flag'},el('span',{class:'rough-flag rough-taglabel'},el('span',{text:flagName(flagOf(b))}))),
  el('span',{class:'rough-bk-tagbox is-marker'},m.length?el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m[0]),title:m.join('、')},el('span',{text:m[0]+(m.length>1?' +'+(m.length-1):'')})):null));
}
// The customer ID opens that customer's page on 顧客名簿.
const idLink=b=>el('a',{href:customerHref(clientId(b)),class:'rough-bk-idlink',title:'顧客名簿で開く',text:clientId(b)});
// 向かっています (Jobber's On my way: from the visit, choose when you will arrive, 5 to 60 minutes, and send,
// https://help.getjobber.com/hc/en-us/articles/7448087796631-On-My-Way-Text-Messages-in-the-Jobber-App ; Housecall Pro's OMW,
// https://help.housecallpro.com/en/articles/357613-customer-notifications-overview ). By mail (no text messages yet), from the reply
// templates 到着のお知らせ・到着の遅れ (設定 › メールテンプレート), kept with the booking's mails as 当日の連絡, so 顧客名簿's MSG lists
// it. It goes at once, as Jobber's does: it is about the next minutes, and the 10 minutes the other mails wait would make it
// late; the confirmation before sending stands for that wait. Shown on the work day, to the people of the booking.
const OMW_MINS=[5,10,15,20,30,45,60];
// Today's dates not completed that someone goes to; me: that person's. Whose they are is asked of a person who goes, or else of anyone.
const todayOpen=(b,me='')=>workVisits(b).filter(v=>v.staff&&v.at.slice(0,10)===companyDay(NOW)&&!dayDone(b,v.at)&&(!me||goes(v.staff,me)));
const whoseDay=(b,me)=>me&&fieldWorker(b,me)&&(roleNow()!=='company_admin'||todayOpen(b,me).length)?me:'';
const omwOpen=(b,me='')=>!!b&&b.status!=='cancelled'&&!b.fieldDone&&statusOf(b)==='fixed'&&todayOpen(b,whoseDay(b,me)).length>0;
// When this person last completed a date of it that day (0: not); and, with no date of theirs left for today, that record.
const leftAt=(b,who,day)=>Math.max(0,...workVisits(b).filter(v=>goes(v.staff,who)).map(v=>dayDone(b,v.at)?.t||0).filter(t=>companyDay(t)===day));
const dayOver=(b,me)=>{if(!me||b.fieldDone||todayOpen(b,me).length)return null;const mine=workVisits(b).filter(v=>goes(v.staff,me)),d=mine.map(v=>dayDone(b,v.at)).filter(Boolean).at(-1);return d&&(companyDay(d.t)===companyDay(NOW)||mine.every(v=>dayDone(b,v.at)))?d:null;};
const omwButton=(b,r,me)=>omwOpen(b,me)&&!(me&&arrivedOf(b,me))?button([icon('paper-plane'),' 向かっています'],()=>onMyWay(b,r,me),{class:'rough-side'}):null;
// 到着 (59番 2026-12-25 本人): the person at the place presses it, each for themselves, so 地図 knows where an Android phone was (a browser
// cannot be followed while it is shut). It writes the time (b.arrived) and a line in the booking's history, and starts the person's timer on
// the booking, as Jobber's location timers do on arrival (already running: the time only). No mail goes to the customer.
export const arrivedOf=(b,who,day=companyDay(NOW))=>(b.arrived||[]).find(x=>x.who===who&&companyDay(x.t)===day&&x.t>leftAt(b,who,day))||null;
// Its place on the page is where the next buttons come: a second press of the same double press does nothing.
let pressedAt=-1e9;const calm=()=>performance.now()-pressedAt>1000;
function arriveTool(b,r,me){
 const x=me&&arrivedOf(b,me);
 if(x&&!b.fieldDone&&statusOf(b)==='fixed')return el('span',{class:'rough-bk-fielddone'},icon('check'),' 到着しました（'+hm(x.t)+'）');
 return omwOpen(b,me)&&!x&&fieldWorker(b,me)&&todayOpen(b,me).length?button([icon('map-marker-alt'),'\u00a0到着'],()=>arrive(b,r,me),{class:'primary'}):null;
}
async function arrive(b,r,me){
 if(!calm()||arrivedOf(b,me))return;pressedAt=performance.now();
 const {day}=workDay(me),was=structuredClone(punchOf(me,day)),run=runOf(me,day);
 // Not at work yet: 出勤 is asked first, as タイマー開始 does; いいえ leaves everything as it was. After 退勤 it says so and writes nothing.
 if(!(run?.kind==='job'&&run.no===b.no)&&!await startFor(me,'job:'+b.no,{quiet:true}))return;
 const now=structuredClone(punchOf(me,day)),mark=hold(b),t=stepNow(b),timer=same(was,now)?null:{day,was,now};
 if(timer)mark.timer={who:me,...timer};
 b.arrived=[...(b.arrived||[]),{who:me,t,...(timer?{timer}:{})}];
 note(b,me+' が、現場に到着しました','','fixed');b.events.at(-1).t=t;pressedAt=performance.now();
 r();offerUndo(mark,r,'受付番号 '+b.no+'：到着を記録しました'+(mark.timer?'（タイマー開始）':''));
}
// 到着を取り消す, after the 15 seconds too, until 作業を完了: the person's own, and anyone's for 管理者権限以上. The time and the timer go back
// to before it was pressed; with the timer used since, only the time does.
const arrivalsOf=(b,me)=>statusOf(b)!=='fixed'||b.fieldDone?[]:(b.arrived||[]).filter(x=>companyDay(x.t)===companyDay(NOW)&&x.t>leftAt(b,x.who,companyDay(NOW))&&(x.who===me||roleNow()==='company_admin'));
const arrivalActs=(b,r,me)=>{const l=arrivalsOf(b,me);return l.map(x=>({text:'到着を取り消す'+(l.length>1||x.who!==me?'（'+x.who+' '+hm(x.t)+'）':''),fn:()=>undoArrival(b,x,r,me)}));};
const arrivalMenu=(b,r,me)=>{const acts=arrivalActs(b,r,me);return acts.length?button(icon('ellipsis-h'),e=>calm()&&openMenu('到着の操作',acts,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':'到着の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null;};
async function undoArrival(b,x,r,me){
 const still=()=>x.timer&&same(punchOf(x.who,x.timer.day),x.timer.now),used=x.timer&&!still(),run=runOf(x.who,companyDay(NOW)),on=!(x.timer&&still())&&run?.kind==='job'&&run.no===b.no;
 if(!await confirmPopup('到着を取り消す',['お客様：'+b.name+' 様','到着：'+x.who+'（'+hm(x.t)+'）',...(used?['この後にタイマーを操作したため、到着の時刻だけを取り消します。','作業時間は、管理者権限以上のスタッフが直してください。']:x.timer?['タイマーも、到着を押す前に戻ります。']:[]),...(on?['タイマーは、動いたままです。','ここに着いていない時は、「タイマー停止」も押してください。']:[])]))return;
 const mark=hold(b);if(still()&&putPunch(x.who,x.timer.day,structuredClone(x.timer.was),structuredClone(x.timer.now)))mark.timer={who:x.who,day:x.timer.day,was:x.timer.now,now:x.timer.was};
 b.arrived=b.arrived.filter(y=>!same(y,x));const t=stepNow(b);note(b,(me||'管理者')+' が、到着の記録（'+x.who+' '+hm(x.t)+'）を取り消しました','','fixed');b.events.at(-1).t=t;
 r();offerUndo(mark,r,'受付番号 '+b.no+'：到着を取り消しました');
}
// The moment of a step just pressed, never before one already written on the booking.
const stepNow=b=>Math.max(clockMs(NOW),...(b.events||[]).map(e=>e.t));
async function onMyWay(b,r,me=USER){
 const own=whoseDay(b,me),visit=todayOpen(b,own)[0],goer=own||visit?.staff||b.staff,visitAt=visit?.at||b.at;
 if(punchOf(goer,companyDay(NOW))?.to){toast(goer+'：今日の勤務は終わっています');return;}
 // For someone else who has not come in: asked first (いいえ sends nothing). A team is in once one of them is.
 if(goer!==me&&!(teamOf(goer)||[goer]).some(n=>punchOf(n,companyDay(NOW)))&&!await confirmPopup('まだ出勤していません',[goer+(teamOf(goer)?'':'さん')+'は、まだ出勤していません。','このまま、到着の連絡を送りますか？'],{go:true}))return;
 const temps=replyTemplates().filter(x=>x.title.includes('到着')).sort((x,y)=>(y.title==='到着のお知らせ')-(x.title==='到着のお知らせ'));
 const mins=el('select',{'aria-label':'何分後に着くか'},OMW_MINS.map(n=>el('option',{value:String(n)},n+'分後'))),pick=el('select',{'aria-label':'返信テンプレート'},temps.map((x,i)=>el('option',{value:String(i)},x.title)));
 mins.value='15';const text=el('textarea',{rows:6,'aria-label':'お客様へのメッセージ'}),c=companySnapshot();let typed=false;
 const arrive=()=>stepNow(b)+Number(mins.value)*6e4;
 const fill=body=>body.replaceAll('{お客様の名前}',b.name).replaceAll('{受付番号}',b.no).replaceAll('{予約日時}',visitAt?when(visitAt):'').replaceAll('{到着予定時刻}',hm(arrive())).replaceAll('{会社名}',c.name||'').replaceAll('{電話番号}',c.phone||'').replaceAll('{スタッフの表示名}',goer);
 const sync=()=>{if(!typed)text.value=fill(temps[Number(pick.value)]?.body||'{お客様の名前} 様\n\n担当の{スタッフの表示名}が、{到着予定時刻} ごろにお伺いします。');};
 mins.addEventListener('change',sync);pick.addEventListener('change',()=>{typed=false;sync();});text.addEventListener('input',()=>{typed=true;});sync();
 const ft=field('メッセージ',text,600);
 roughDialog('到着の連絡を送る',el('div',{class:'rough-form'},el('p',{class:'rough-bk-nowdate',text:b.name+' 様（'+b.mail+'）'}),el('div',{class:'root-setting-row'},field('到着まで',mins,292),temps.length?field('返信テンプレート',pick,292):null),ft),
  {width:640,saveLabel:'送る',tip:'現場へ向かう時に、着く時刻をお客様に知らせます。\n\n① 何分後に着くかを選びます。\n② メッセージを確かめます。書き直せます。\n③ 「送る」を押し、確かめて「はい」を押します。\n\nすぐにメールで届きます。取り消せません。\n送った文は、顧客名簿のMSGにも残ります。\n\nいつもの文は、設定の「メールテンプレート」で直します。',async onSave(){
  ft.setError('');const body=text.value.trim();if(!body){ft.setError('メッセージを入力してください。');text.focus();return '入力を確認してください。';}
  if(!await confirmPopup('到着の連絡を送る',['このメッセージを、今すぐお客様に送りますか？',b.name+' 様（'+b.mail+'）','到着の予定：'+hm(arrive())+'（'+mins.value+'分後）'],{go:true,tip:'すぐにメールで届きます。\n送った後は、取り消せません。\n\nこの見本では、実際には送りません。'}))return false;
  const t=stepNow(b),eta=hm(t+Number(mins.value)*6e4),subject='まもなくお伺いします（受付番号 '+b.no+'）',html=messageSheet('day-of',{name:b.name,mail:b.mail,subject,body}).outerHTML;
  b.mails=[...(b.mails||[]),{type:'day-of',t,sentAt:t,html,subject,text:body,who:me,...(goer!==me?{goer}:{}),mins:Number(mins.value),files:[]}];
  note(b,me+'が、'+(goer!==me?goer+(teamOf(goer)?'':'さん')+'の代わりに、':'')+'お客様に「向かっています」を送りました（'+eta+'ごろ到着・'+mins.value+'分後）','','fixed');b.events.at(-1).t=t;
  r();toast('受付番号 '+b.no+'：お客様に「向かっています」を送りました（見本のため、実際には送っていません）');}});
}
// 予約日時の確認 (Jobber's visit reminder: the client confirms from it in client hub,
// https://help.getjobber.com/hc/en-us/articles/13004689565463-Arrival-Windows ): the customer pressed 確かめました on the page the
// reminder's button opens. It stands for the date it was pressed for; a date changed later is to be checked again.
const visitOk=b=>b.visitOk&&b.visitOk.at===b.at?b.visitOk:null;
const visitOkText=b=>{const x=visitOk(b);if(x)return '確認済み（'+fmt(x.t)+'）';
 const m=[...(b.mails||[])].reverse().find(m=>m.type==='visit-remind'&&m.forAt===b.at&&m.to!=='site');
 return m?.off||!m&&mailOff(b,'visit-remind')?OFF_WORD:m&&!m.wait&&!m.failed?'返事なし':'送信前';};
// 顧客名簿のメモ on the booking (Jobber's linked notes: a client's notes show on its requests, quotes, jobs and invoices,
// https://help.getjobber.com/en/articles/notes-and-attachments/ ): the customer's notes, pinned first and newest next, and the
// note kept on the booking's address. Shown at the bottom of 受付, of the staff's 予約の内容 and as
// メモ on 本日の予定; written on 顧客名簿 only.
const oneLine=t=>(t||'').replace(/\s+/g,' ').trim();
export function linkedNotes(b){
 const cust=b?.id?customerNotesFor(b.id):[],place=b?.id?[placeNoteFor(b.id,b.address)].filter(Boolean):[];
 return {cust,place};
}
const custTip=list=>list.map(n=>(n.pin?'［ピン留め］':'')+fmt(n.t)+(n.who?'　'+n.who:'')+'\n'+n.text).join('\n\n');
const placeTip=list=>list.map(n=>'住所のメモ\n'+n.text).join('\n\n');
const custNoteNode=({cust})=>cust.length?tipText(oneLine(cust[0].text)+(cust.length>1?'（ほか'+(cust.length-1)+'件）':''),custTip(cust)):null;
const placeNoteNode=({place})=>place.length?tipText(place.map(n=>oneLine(n.text)).join('　'),placeTip(place)):null;
const noteRows=b=>{const x=linkedNotes(b);return [x.cust.length?['お客様のメモ',custNoteNode(x)]:null,x.place.length?['住所のメモ',placeNoteNode(x)]:null];};
// One メモ on 本日の予定: the pinned (else newest) customer note, else the address's note; all of them on hover.
export function memoCell(b){
 const x=linkedNotes(b);if(!x.cust.length&&!x.place.length)return null;
 const tip=[x.cust.length?'お客様のメモ\n'+custTip(x.cust):'',x.place.length?placeTip(x.place):''].filter(Boolean).join('\n\n');
 return tipText(x.cust.length?oneLine(x.cust[0].text):x.place.map(n=>oneLine(n.text)).join('　'),tip);
}
// 受付 (2026-12-16 本人, 案1): the customer and the place with the photos under them on the left, every fact of the request as one
// list on the right. What only some bookings have (登録の住所, 現場の連絡先, メモ) comes last, so the rows above stand at the
// same height on every booking; with no photo their place stays.
const PICS=6;
function pictures(b){
 if(!b.media.length)return el('p',{class:'rough-rc-none',text:'写真・動画はありません'});
 const node=mediaStrip(b.media,b.name+' 様の写真・動画'),all=[...node.children],more=all.length-PICS;
 node.className='rough-rc-pics';node.querySelectorAll('svg').forEach(x=>x.setAttribute('preserveAspectRatio','xMidYMid slice'));
 if(more>0){all.slice(PICS).forEach(x=>x.remove());all[PICS-1].append(el('span',{class:'rough-rc-more',text:'+'+(more+1)}));}
 return node;
}
function reception(b,r){
 const home=b.home&&b.home!==b.address?b.home:null,row=([k,v,end])=>el('div',{},el('dt',{text:k}),el('dd',{},v,end));
 return el('div',{class:'rough-rc'},
  el('div',{class:'rough-rc-who'},
   el('div',{class:'rough-rc-name'},copyable(el('strong',{},clipText(b.name)),b.name,'氏名',{row:false}),idLink(b),clientTags(b)),
   el('div',{class:'rough-rc-place'},placeLink(b.address,'現場'),el('span',{text:b.kind})),pictures(b)),
  el('dl',{class:'rough-rc-facts'},[['受付番号',copyable(b.no,b.no,'受付番号',{row:false})],['受付日時',fmt(b.got)],['サービス内容',clipText(b.service)],['広告媒体',sourceOf(b)],recurringOn()?['予約の種類',kindOf(b)]:null,recurringOn()?['請求',billOf(b)]:null,
   ['支払いの時期',howPay(b)],recurringOn()?['自動の引き落とし',autoPay(b)]:null,['お客様からの返信',inboxCell(b,r)],...fieldRows(b,r),
   home?['登録の住所',clipText(home)]:null,b.site?['現場の連絡先',clipText(b.site.name+'　'+b.site.phone)]:null,...noteRows(b)].filter(Boolean).map(row)));
}
// 自由な欄 of a booking (Jobber's custom fields on a job): b.fields {id: value}; a field never filled shows its default.
const fieldOf=(b,f)=>b.fields&&f.id in b.fields?b.fields[f.id]:f.value;
// In the list of 受付, in the order of 設定 (the same place on every booking of the vendor), and one pencil for all of them, at the right end of the first.
function fieldRows(b,r){
 const list=fieldsFor('booking',b.got);
 return list.map((f,i)=>[f.name,(v=>v?clipText(v):el('span',{class:'rough-bk-none',text:'未入力'}))(fieldText(f,fieldOf(b,f))),r&&b.status!=='cancelled'&&i===0?
  button(icon('edit'),()=>fieldsDialog(b,r,list[0]),{class:'rough-icon-button rough-bk-fieldsedit','aria-label':'追加の項目を直す',title:'追加の項目を直す'}):null]);
}
function fieldsDialog(b,r,first){
 const list=fieldsFor('booking',b.got),ctls=list.map(f=>({f,c:fieldControl(f,fieldOf(b,f))})),fs=ctls.map(({f,c})=>field(f.name,c.node,600));
 roughDialog('追加の項目を編集',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'受付番号 '+b.no+'　'+b.name+' 様'}),...fs),{tip:'この事業所だけの項目です。\n社内の人だけが見られます。お客様には届きません。\n\n項目を足す時や、名前を変える時は、設定の「追加の項目」を開きます。',onSave(){
  let bad=null;ctls.forEach(({c},i)=>{const e=c.check();fs[i].setError(e);if(e&&!bad)bad=fs[i];});
  if(bad){bad.querySelector('input,select')?.focus();return '入力を確認してください。';}
  const was=Object.fromEntries(list.map(f=>[f.id,fieldOf(b,f)])),now=Object.fromEntries(ctls.map(({f,c})=>[f.id,c.read()]));
  const moved=list.filter(f=>fieldText(f,was[f.id])!==fieldText(f,now[f.id]));if(!moved.length)return;
  b.fields={...b.fields,...now};note(b,'追加の項目を直しました（'+moved.map(f=>f.name+'：'+(fieldText(f,was[f.id])||'なし')+' → '+(fieldText(f,now[f.id])||'なし')).join('、')+'）','','got');
  r();toast('受付番号 '+b.no+'：追加の項目を保存しました');}});
 setTimeout(()=>document.querySelector('dialog[open]:last-of-type [aria-label="'+first.name+'"], dialog[open]:last-of-type [aria-label^="'+first.name+'の"]')?.focus());
}
// Jobber's profitability strip: price, less item cost, labour and expenses, is the profit; hidden with one click.
const PROFIT_STORE='sukimakun-preview-bkprofit';
// One booking's price, 原価 (line items), 人件費 (labour rows and timers), 経費, 利益 and 利益率 (%): the strip below and 集計レポート's
// 予約ごとの利益 read only this (Jobber's Job costing and its Profitability report count a job the same way).
// What was given back out of the sale: only the refunds that lowered the price (left). Not the part over the price (差額の返金,
// 追加の料金の返金), which the price never held, nor one given back before the work, which is asked for again as 残り.
// The GST in the sale of one visit, for 集計レポート (back: less what was given back). The visits on one month's paper share its
// GST: each has the GST of the visits up to it less the GST of the ones before it (gstStep), so the visits made so far always come to
// the GST of their sum, also when the 定期 ends before the rest are made. What was added after has its own paper's GST.
export function saleGst(b,back=true){
 const part=x=>papersOf(x)[0],taxed=x=>{const s=part(x);return s.taxed*(back&&s.sum>0.004?1-s.low/s.sum:1);},list=papersOf(b),s=list[0],own=round2(list.slice(1).reduce((n,x)=>n+paperGst(x,back),0));
 // The work done that waits for its month's bill (後払い・一部入金) shares the GST of that bill already.
 const waits=x=>x.status==='done'&&!!x.at&&monthAfter(x)&&!x.docs?.month&&!x.docs?.invoice&&!liveRc(x),key=s.month||(waits(b)?billMonth(b):null);
 if(!key||b.status==='cancelled')return round2(gstIn(taxed(b))+own);
 const live=seriesBookings(b.series).filter(x=>x.at&&(s.month?monthKeyOf(x)===key:waits(x)&&billMonth(x)===key)&&x.status!=='cancelled').sort((x,y)=>new Date(x.at)-new Date(y.at)),was=live.slice(0,Math.max(0,live.indexOf(b))).reduce((n,x)=>n+taxed(x),0);
 return round2(gstStep(was,was+taxed(b))+own);
}
export const saleBack=b=>round2(Math.max(0,(b.refunded||0)+charge(b)-taken(b)-left(b)));
export function jobProfit(b){
 const total=amount(b),back=saleBack(b),price=round2(total-back),cost=linesCost(b),labor=round2(laborOf(b).reduce((n,x)=>n+laborCost(x),0)),spent=round2(costsOf(b).filter(x=>x.state!=='fix').reduce((n,x)=>n+x.sum,0));
 const profit=round2(price-cost-labor-spent);
 return {total,back,price,cost,labor,spent,profit,rate:price>0.004?Math.round(profit/price*10000)/100:null};
}
function profitCard(b,r){
 let open=true;try{open=sessionStorage.getItem(PROFIT_STORE)!=='off';}catch{/* shown */}
 const {total,back,cost,labor,spent,profit,rate}=jobProfit(b);
 const flip=()=>{try{sessionStorage.setItem(PROFIT_STORE,open?'off':'on');}catch{/* this view only */}r();};
 const toggle=button([open?'利益を隠す':'利益を表示',' ',icon('chevron-down')],flip,{class:'rough-bk-profittoggle'+(open?' is-open':''),'aria-expanded':String(open)});
 if(!open)return el('section',{class:'rough-bk-profit'},toggle);
 const part=(k,v,c)=>el('div',{class:'rough-bk-stat'},el('span',{},c!=null?el('i',{class:'rough-bk-key is-'+c}):null,k),el('strong',{text:money(v)}));
 const sign=t=>el('span',{class:'rough-bk-sign',text:t});
 // Returned goods can make 経費 minus: the pie then shows only what is above zero.
 const pie=(profit>0&&spent<0?[0,0,0,1]:[cost,labor,Math.max(0,spent),Math.max(0,profit)]),all=pie.reduce((n,x)=>n+x,0)||1;
 let at=0;const stops=pie.map((x,i)=>{const from=at;at+=x/all*360;return ['var(--pf'+i+')',from+'deg',at+'deg'].join(' ');}).join(',');
 return el('section',{class:'rough-bk-profit',style:HEAT.map((c,i)=>'--pf'+i+':'+c).join(';')},toggle,
  el('div',{class:'rough-bk-profitrow'},
   el('div',{class:'rough-bk-margin'},el('strong',{text:rate==null?'—':(rate<0?'−':'')+Math.abs(rate).toFixed(2)+'%'}),el('span',{text:'利益率'})),
   el('div',{class:'rough-bk-profitsum'},part(totalWord(),total),...(back>0.004?[sign('−'),part('返金',back)]:[]),sign('−'),part('原価',cost,0),sign('−'),part('人件費',labor,1),sign('−'),part('経費',spent,2),sign('＝'),part('利益',profit,3)),
   el('span',{class:'rough-bk-pie',role:'img','aria-label':'原価・人件費・経費・利益の割合',style:'background:conic-gradient('+stops+')'})));
}
// What was asked, as Jobber's line items (cost and price per unit), then the totals, with the photos and videos under it.
// While choosing the date: the attached quote, its amount to fix and taking it off; or attaching one.
// 残り of this booking, as left(b) has it: the price itself before the date is fixed, 「—」 once its invoice is made void, nothing once it is closed as 貸し倒れ or paid over.
const restYet=b=>['pick','offered'].includes(statusOf(b))&&!(b.pays||[]).length;
const restText=b=>b.voided?'—':money(b.bad?0:Math.max(0,left(b)));
// Under the total (Jobber: each payment and the balance): 残り ＝ 合計 − 受け取り ＋ 返金 − 返金で減った金額 − 貸し倒れ. A refund that lowers the price
// opens no 残り, so its part stands as 返金で減った金額 (settleRefunds). A cancelled booking owes its fee, not these lines: its card says it.
function restRows(b,r,foot){
 if(b.status==='cancelled'||restYet(b))return [];
 const {of}=settleRefunds(stepsOf(b),b.pays||[],b.refunds||[],b.status==='done'?doneAt(b):null),low=round2((b.refunds||[]).reduce((n,x)=>n+(of.get(x)?.low||0),0)),over=round2(-left(b)-ownBack(b));
 const see=text=>button(text,()=>{try{sessionStorage.setItem(BILL_STORE,'pays');}catch{/* this view only */}r();document.querySelector('.rough-bk-bill')?.scrollIntoView({block:'start'});},{class:'rough-link-text'});
 const moves=[...(b.pays||[]).map(p=>({t:gotAt(p),text:'受け取り　'+dayMd(gotAt(p)),sum:'−'+money(p.sum)})),...(b.refunds||[]).map(x=>({t:x.t,text:'返金　'+dayMd(x.t),sum:money(x.sum)}))].sort((x,y)=>x.t-y.t);
 return [...moves.map(x=>foot(see(x.text),x.sum)),low>0.004?foot('返金で減った金額','−'+money(low)):null,b.bad?foot(PAY.bad,'−'+money(b.bad.sum)):null,foot('残り',restText(b),true),
  ownBack(b)>0.004?foot(PAY.owe,money(ownBack(b))):null,over>0.004?foot('次の請求から引く分',money(over)):null];
}
function itemsCard(b,r,title='料金明細'){
 const q=b.quote!=null,cost=linesCost(b),tax=gstIncluded();
 const foot=(k,v,strong=false)=>el('tr',{class:strong?'is-total':''},el('td',{colspan:tax?6:5},k),numCell(v));
 const none=()=>el('span',{class:'rough-bk-none',text:'—'});
 // GST: each line's, as Jobber's line items are taxable or exempt (なし: a GST-free line).
 const table=lines([['品目'],['説明'],['数量',1],['原価',1],['単価',1],...(tax?[['GST',1]]:[]),['合計',1]],linesOf(b).map(x=>el('tr',{},el('td',{},clipText(x.name,'rough-bk-itemname')),el('td',{},x.extra?clipText('日時を追加'):x.desc?clipText(x.desc):none()),
  numCell(isDiscount(x)?'—':String(x.qty)),numCell(x.cost?money(x.cost):'—'),numCell(isDiscount(x)?'—':money(Number(x.unit)||0)),...(tax?[numCell(isDiscount(x)?'自動':gstFree(x)?'なし':'10%')]:[]),numCell(money(lineSum(x))))));
 table.querySelector('table').append(el('tfoot',{},foot('原価の合計',money(cost)),q?foot('見積書の金額',money(b.quote)):null,foot(totalWord(),money(amount(b)),true),tax?foot('うちGST',money(gstIn(round2(amount(b)*gstShare(b))))):null,...restRows(b,r,foot)));
 return el('section',{class:'rough-bk-part rough-bk-ask rough-bk-items'},partHead(title,canItems(b)?button('編集',()=>itemsDialog(b,r),{'aria-label':'明細を編集'}):null),table);
}
function laborDialog(b,r){
 const who=el('select',{'aria-label':'スタッフ'},people().map(n=>el('option',{value:n},n)));pickPerson(who,b.staff&&!teamOf(b.staff)?b.staff:USER);
 const base=b.at?new Date(b.at):new Date(NOW),day=el('input',{type:'date'}),from=el('input',{type:'time'}),to=el('input',{type:'time'}),memo=el('input',{type:'text'});
 day.value=base.getFullYear()+'-'+pad(base.getMonth()+1)+'-'+pad(base.getDate());from.value=pad(base.getHours())+':'+pad(base.getMinutes());to.value=pad(base.getHours()+2)+':'+pad(base.getMinutes());
 const fWho=field('スタッフ',who,292),fDay=field('日付',day,292),fFrom=field('始めた時刻',from,292),fTo=field('終えた時刻',to,292),fMemo=field('メモ',memo,600);
 roughDialog('新規追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fWho,fDay),el('div',{class:'root-setting-row'},fFrom,fTo),fMemo),{saveLabel:'追加',tip:'タイマーを使わなかった時に、後から入れます。\n\n① スタッフと日付を選びます。\n② 始めた時刻と、終えた時刻を入れます。\n③ 「追加」を押します。\n\nこの予約の作業時間と人件費に足されます。\n\n人件費＝作業時間 × 1時間の給与\n・給与：作業した日の、設定の「スタッフとチーム」の額です。年金（super）の上乗せも入ります。\n・日当の人：7.6時間で割ります。\n・月給の人：週38時間で計算します。\n\n後で給与を変えても、この人件費は変わりません。',onSave(){
  [fDay,fFrom,fTo].forEach(f=>f.setError(''));
  // An end before the start is the next morning's (a night's work, as 勤怠管理's 夜勤).
  const t=x=>+new Date(day.value+'T'+x.value)+(x===to&&to.value<from.value?864e5:0);
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  if(!from.value||!to.value||to.value===from.value){fTo.setError(from.value&&to.value?'終えた時刻は、始めた時刻と違う時刻にしてください。':'始めた時刻と終えた時刻を入れてください。');to.focus();return '入力を確認してください。';}
  b.labor=[...typedLabor(b),laborRow(who.value,t(from),t(to),memo.value.trim())];note(b,'作業時間（'+who.value+'）を記録しました');r();toast('受付番号 '+b.no+'：追加しました');}});
}
function laborCard(b,r){
 // A timer running: from when, the time so far (a running clock, as Jobber's Labor shows it) and no cost yet.
 const running=x=>[el('td',{text:hm(x.from)+'〜'}),el('td',{class:'is-num'},el('span',{class:'rough-timer-live','aria-label':'タイマーが動いています'},icon('clock'),' ',elapsed(x.start,x.day))),numCell('—')];
 const rows=laborOf(b).map(x=>el('tr',{},el('td',{},whoNode(nameOf(x.who))),el('td',{},x.note?clipText(x.note):el('span',{class:'rough-bk-none',text:'—'})),el('td',{text:md(x.from)}),...(x.to==null?running(x):[el('td',{text:hm(x.from)+'〜'+hm(x.to)}),numCell(hours(x)),numCell(money(laborCost(x)))])));
 return el('section',{class:'rough-bk-part'},partHead('作業時間',timerOpen(b)?button([icon('clock'),' タイマー'],()=>timerDialog(b,r),{class:'rough-side rough-timer-btn','aria-label':'作業のタイマー'}):null,addButton('新規追加',()=>laborDialog(b,r))),
  lines([['スタッフ'],['メモ'],['日付'],['開始・終了'],['時間',1],['人件費',1]],rows.length?rows:[emptyRow(6)]));
}
// 作業のタイマー on a booking (Jobber's visit timer; for a crew, the team members assigned to that visit, started and stopped
// one by one): each person on it, where they are now, and 開始 or 停止. Open while the work is to come, and while a timer on it
// runs (Jobber: a completed visit's timer is not started again, and completing it does not stop a timer still running).
const peopleOf=b=>[...new Set(whoOn(b).flatMap(w=>teamOf(w)||[w]))].filter(n=>STAFF.some(p=>p.name===n));
const timing=b=>b.status!=='cancelled'&&(statusOf(b)==='fixed'&&!!b.at||surveyOpen(b));
const timerOpen=b=>timing(b)&&peopleOf(b).length>0||jobTimes(b.no).some(x=>!x.to);
function timerDialog(b,r){
 const body=el('div',{class:'rough-timer-list'});
 const paint=()=>{
  body.replaceChildren(el('p',{class:'rough-shift-who'},el('strong',{text:'受付番号 '+b.no}),'　'+b.name+' 様'),el('table',{class:'rough-bk-lines rough-timer-table'},
   el('thead',{},el('tr',{},['スタッフ','今の記録','時刻',''].map(text=>el('th',{scope:'col',text})))),
   el('tbody',{},peopleOf(b).map(n=>{const now=timerNow(n),here=now.key==='job:'+b.no,can=timing(b);
    const act=here?button('停止',()=>{stopFor(n,{mine:false});done();},{'aria-label':n+'のタイマーを停止'})
     :can&&now.state!=='done'?button('開始',async()=>{if(await startFor(n,'job:'+b.no,{mine:false}))done();},{class:'primary','aria-label':n+'のタイマーを開始'}):null;
    return el('tr',{},el('td',{},el('span',{class:'rough-avatar-name'},staffAvatar(n,24),clipText(n))),el('td',{},here?el('strong',{text:now.name}):clipText(now.name)),el('td',{class:'rough-timer-since',text:now.since||'—'}),el('td',{class:'rough-timer-act'},act));}))));};
 const done=()=>{r();paint();};
 paint();
 roughDialog('作業のタイマー',body,{width:560,tip:'この予約の作業時間を、タイマーで測ります。\n\n① 始める時に「開始」を押します。\n② 終わったら「停止」を押します。\n\n作業時間と人件費に入ります。勤怠管理の「出退勤」にも出ます。\n\n・開始：動いている別のタイマーは止まります。勤務の前なら、勤務も始まります。\n・停止：「勤務」に戻ります。\n\n時刻を直す時は、勤怠管理の「出退勤」で、その日の行を押します。',quietOnTop:true});
}
// The windows are 経費's own (経費を追加・明細). An expense entered here is changed here, one entered on 経費 is only looked at.
const COST_TIP='この予約にかかった費用です。\n「経費」の画面で受付番号を付けた物も、ここに並びます。\n\n修正依頼の経費は、利益の計算に入りません。';
function expenseCard(b,r){
 const withGst=gstIncluded(),solo=soloStaff(),me=USER,role=roleNow(),dash=()=>el('span',{class:'rough-bk-none',text:'—'});
 const rows=costsOf(b).map(x=>el('tr',{},el('td',{},clipText(x.kind)),el('td',{},x.memo?clipText(x.memo):dash()),el('td',{text:dayMd(x.t)}),numCell(money(x.sum)),
  ...(withGst?[numCell(x.gst==='none'?'含まない':gstText(money(x.sum)))]:[]),el('td',{},clipText(costs.payer(x))),el('td',{text:x.receipt?'あり':'なし'}),solo?null:el('td',{},costs.stateNode(x)),
  el('td',{},costs.canOpen(x,me,role)?button(icon('eye'),()=>costs.open(x,me,role,r),{class:'rough-icon-button','aria-label':'明細を開く',title:'明細を開く'}):null)));
 const heads=[['種類'],['メモ'],['支払日'],['金額',1],...(withGst?[['うちGST',1]]:[]),['支払った人'],['領収書'],...(solo?[]:[['状況']]),['']];
 return el('section',{class:'rough-bk-part rough-bk-costs'},partHead(['経費',infoTip(COST_TIP,'経費の説明')],addButton('新規追加',()=>costs.add(b,me,role,r))),
  lines(heads,rows.length?rows:[emptyRow(heads.length)]));
}
// While assigning (スタッフの割り当て), the two choices sit in the step; nothing is saved until 割り当てを確定.
function pickStat(b,key,label,select){
 const v=b.pick?.[key];select.value=v&&[...select.options].some(o=>o.value===v)?v:'';select.dataset.pick=key;
 const error=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 select.addEventListener('change',()=>{b.pick={...b.pick,[key]:select.value};error.hidden=true;select.classList.remove('is-invalid');});
 const warn=warnSlot(select,key==='car'?c=>carNote(c,b.at):p=>lackNote(p,b,b.at));
 return el('div',{class:'rough-bk-stat rough-bk-pickstat'},el('span',{text:label}),el('div',{class:'rough-warn-row'},select,warn.slot),error);
}
// The length chosen while picking; the staff list follows it at once.
const pickLen=b=>Number(b.pick?.len??lengthOf(b));
function lenStat(b){
 const x=lenSelect(pickLen(b)),fill=(key,made)=>{const s=x.closest('.rough-bk-stats').querySelector('select[data-pick="'+key+'"]'),v=b.pick?.[key];s.replaceChildren(...made.childNodes);s.value=[...s.options].some(o=>o.value===v)?v:'';b.pick={...b.pick,[key]:s.value};s.dispatchEvent(new Event('rough-refill'));};
 // Only the two lists are made again, so the cursor stays in the box.
 x.addEventListener('change',()=>{b.pick={...b.pick,len:x.value};fill('staff',staffSelect(b,b.at,pickLen(b)));fill('car',carSelect(b,pickLen(b)));keep();});
 return el('div',{class:'rough-bk-stat rough-bk-pickstat'},el('span',{text:'所要時間の目安'}),x,el('p',{class:'rough-field-error',role:'alert',hidden:true}));
}
// Said once more before it is settled: a licence or a vehicle's date that is not in order (⚠ beside the choice).
const lapses=(b,staff,car)=>{const out=[lackNote(staff,b,b.at),car?carNote(car,b.at):''].filter(Boolean).flatMap(t=>t.split('\n\n')[0].split('\n'));return out.length?warnList(out):null;};
async function confirmAssign(b,redraw){
 const sel=k=>document.querySelector('.rough-bk-pickstat select[data-pick="'+k+'"]'),miss=[];
 for(const [k,text] of [['staff','スタッフを選んでください。'],['car','車両を選んでください。']]){const x=sel(k);if(x&&!x.value){miss.push(x);x.classList.add('is-invalid');const e=x.closest('.rough-bk-pickstat').querySelector('.rough-field-error');e.textContent=text;e.hidden=false;}}
 const lens=document.querySelector('.rough-bk-pickstat .rough-lenbox');if(lens&&lenBad(lens.parentNode))return;
 if(miss.length){miss[0].focus();return;}
 const staff=b.pick.staff,car=b.pick.car==='none'?'':b.pick.car;
 if(!await confirmPopup('割り当てを確定',['この内容で割り当てを確定しますか？','所要時間の目安：'+hoursText(pickLen(b)),'スタッフ：'+whoLabel(staff)+(teamOf(staff)?'（'+membersText(staff)+'）':''),'車両：'+(car||'なし')],{go:true,extra:lapses(b,staff,car)}))return;
 const mark=hold(b),len=pickLen(b);b.staff=staff;b.car=car;if(len!==lengthOf(b))b.len=len;delete b.pick;
 note(b,'割り当てを '+whoLabel(b.staff)+'・'+(b.car||'車両なし')+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを確定しました');
}
// ---- 作業の記録：チェックリストと作業の写真 (Jobber: Checklists on a job, and a visit's notes with photos) ----
// A booking not finished gets the lists of 設定 › チェックリスト that fit its service and lines (rough-checklists.js); the
// work ends with a copy of them (checkForms), so a list changed later does not change a finished booking (Jobber: a checklist
// is attached to the job). A finished booking from before has none. Answers: checks[list][question]. Photos: 作業前・作業後,
// read from the device and kept only in this tab (nothing is sent out); each says whether the customer sees it.
const PHASES={before:'作業前',after:'作業後'},MAX_PHOTOS=10;
// After the work: finished, or 作業を完了 pressed on site. From then the staff add to its records but take nothing away
// (2026-12-24 本人); taking photos away and saying who sees them is for 管理者権限以上.
const afterWork=b=>b.status==='done'||!!b.fieldDone;
const canTakeAway=b=>!afterWork(b)||roleNow()==='company_admin';
// A line of who wrote what on the booking's records; from what to what, for a change after the work.
const wrote=(b,say,stage='done')=>{note(b,USER+'が、'+say+(afterWork(b)?'（作業の後）':''),'',stage);b.events.at(-1).rec=true;};
const formsOf=b=>b.checkForms||(['done','cancelled'].includes(b.status)?[]:listsFor([b.service,...linesOf(b).map(x=>x.name)]).map(k=>({id:k.id,name:k.name,customer:k.customer,items:k.items.map(x=>({...x}))})));
const answerOf=(b,k,x)=>b.checks?.[k.id]?.[x.id]??'';
const missingOf=b=>formsOf(b).flatMap(k=>k.items.filter(x=>x.required&&answerOf(b,k,x)==='').map(x=>({...x,list:k.name})));
const photosOf=(b,phase)=>(b.photos||[]).filter(p=>!phase||p.phase===phase);
// Who may fill them in: anyone who opens the booking, while it is not cancelled.
const workOpen=b=>b.status!=='cancelled';
// 作業の報告 (Jobber emails a checklist as a PDF with its photos; Housecall Pro attaches it to the invoice): the lists set to
// お客様への報告 and the photos the customer sees, copied when the work ends and sent once, with the first mail after the work
// that carries a paper. Until it is sent it follows the changes made after the work.
const reportHas=b=>formsOf(b).some(k=>k.customer)||photosOf(b).some(p=>p.show);
function reportData(b){
 return {issuer:companySnapshot(),no:docNo(b,'report'),date:ymd(later(b)),work:workDays(b).filter(Boolean).map(when).join('、'),booking:b.no,name:b.name,address:b.address,
  forms:formsOf(b).filter(k=>k.customer).map(k=>({name:k.name,rows:k.items.map(x=>[x.label,answerText(x.type,answerOf(b,k,x))||'—'])})),
  photos:photosOf(b).filter(p=>p.show).map(p=>({phase:PHASES[p.phase],src:p.src}))};
}
const REPORT_MAILS=['receipt-mail','invoice-mail','month-bill','month-receipt'];
// Whether it was sent is read from the mails: one still waiting its 10 minutes, or that failed, has not gone, so the report
// and the papers of that mail follow the changes until it does.
const reportMails=b=>(b.mails||[]).filter(m=>m.files?.includes('report')&&!m.off),notGone=m=>!!(m.wait||m.failed);
function refreshReport(b){
 if(b.status!=='done'||reportMails(b).some(m=>!notGone(m)))return;
 b.report=reportHas(b)?{t:b.report?.t??later(b),page:reportData(b)}:null;
 const on=reportMails(b);
 if(!b.report)for(const m of on){const i=m.files.indexOf('report');m.files=m.files.filter((_,n)=>n!==i);m.names=m.names?.filter((_,n)=>n!==i);}
 else if(!on.length){const m=(b.mails||[]).find(m=>notGone(m)&&!m.off&&REPORT_MAILS.includes(m.type));if(m){m.names=[...(m.names||m.files.map(k=>fileName(b,k))),fileName(b,'report')];m.files=[...m.files,'report'];}}
}
const withReport=(b,type,files)=>b.report&&REPORT_MAILS.includes(type)&&!reportMails(b).length?[...files,'report']:files;
function reportPage(d){
 const c=d.issuer||companySnapshot(),cell=(t,tag='td')=>el(tag,{text:t});
 return el('div',{class:'rough-doc rough-doc-page rough-doc-a4 rough-report'},
  el('div',{class:'rough-doc-title-big'},'作業の報告'),
  el('table',{class:'rough-doc-nos'},el('tbody',{},el('tr',{},cell('番号','th'),cell(d.no),cell('発行日','th'),cell(d.date)),el('tr',{},cell('受付番号','th'),cell(d.booking),cell('作業日','th'),cell(d.work)))),
  el('div',{class:'rough-doc-top'},el('div',{class:'rough-doc-to'},el('strong',{class:'rough-doc-toname',text:d.name+' 様'}),el('div',{class:'rough-pre',text:d.address})),
   el('div',{class:'rough-doc-issuer2'},el('strong',{class:'rough-doc-coname',text:c.name}),...[c.abn&&'ABN '+c.abn,c.address,c.phone,c.email].filter(Boolean).map(t=>el('div',{text:t})))),
  el('p',{class:'rough-doc-intro',text:'このたびはご利用いただき、ありがとうございました。作業の内容を、次のとおりご報告いたします。'}),
  ...d.forms.map(k=>el('div',{class:'rough-report-block'},el('div',{class:'rough-doc-caption',text:k.name}),
   el('table',{class:'rough-doc-table'},el('thead',{},el('tr',{},cell('項目','th'),cell('結果','th'))),el('tbody',{},k.rows.map(([a,v])=>el('tr',{},cell(a),cell(v))))))),
  ...['作業前','作業後'].map(ph=>d.photos.filter(p=>p.phase===ph)).map((list,i)=>list.length?el('div',{class:'rough-report-block'},el('div',{class:'rough-doc-caption',text:(i?'作業後':'作業前')+'の写真'}),
   el('div',{class:'rough-report-photos'},list.map(p=>el('img',{src:p.src,alt:p.phase+'の写真'})))):null).filter(Boolean),
  el('p',{class:'rough-doc-ask',text:'ご不明な点は、'+[c.name,c.phone,c.email].filter(Boolean).join('・')+' までお問い合わせください。'}),
  el('div',{class:'rough-doc-foot'},el('span',{text:d.no+'・作業の報告'}),el('span',{text:'1 / 1 ページ'})));
}
const REPORT_TIP='チェックリストの結果と作業の写真を、お客様向けにまとめた書類です。\n作業を完了した後の、最初の領収書か請求書のメールに付きます。\n\n送った後に写真などを直しても、送った書類は変わりません。\n本番では、この形のPDFが自動で作られます。';
const openReport=b=>docLightbox(reportPage(b.report?.page||reportData(b)),fileName(b,'report'),{print:true,tip:REPORT_TIP});
function checklistDialog(b,r,{missing=false,then=null}={}){
 const forms=formsOf(b),ctl=[];
 const body=el('div',{class:'rough-form rough-cl-fill'},...forms.map(k=>el('div',{class:'rough-cl-form'},el('h3',{},k.name,el('span',{class:'rough-cl-to',text:k.customer?'お客様への報告':'社内の記録'})),...k.items.map(x=>{
  const v=answerOf(b,k,x);let c;
  if(x.type==='yesno'){c=sw(el('select',{},el('option',{value:''},'選んでください'),el('option',{value:'yes'},'はい'),el('option',{value:'no'},'いいえ')));c.value=v;}
  else if(x.type==='number'){c=el('input',{type:'number',min:'0',step:'any'});c.value=v;}
  else{c=el('textarea',{rows:'2',maxlength:'300'});c.value=v;}
  const f=field(!x.required?x.label:x.label.endsWith('）')?x.label.slice(0,-1)+'・必須）':x.label+'（必須）',c,x.type==='text'?600:292);
  if(missing&&x.required&&v==='')f.setError('必須の項目です。');
  ctl.push({k,x,c,f});return f;}))));
 roughDialog('チェックリストを記入',body,{width:640,saveLabel:'保存',tip:(afterWork(b)?'作業の後も、答えを直せます。\n必須の項目は、空にできません。':'① 分かる所から答えます。\n② 「保存」を押します。途中でも残せます。\n\n必須の項目がすべて埋まると、作業を完了できます。')+'\n\n「お客様への報告」の答えは、作業の後のメールでお客様に届きます。\n「社内の記録」は、お客様に届きません。',onSave(){
  ctl.forEach(({f})=>f.setError(''));
  const bad=ctl.find(({x,c})=>x.type==='number'&&c.value!==''&&!(Number(c.value)>=0));
  if(bad){bad.f.setError('0以上の数を入れてください。');bad.c.focus();return '入力を確認してください。';}
  // After the work an answer that was needed to end it can be changed, not taken out.
  const out=afterWork(b)?ctl.find(({k,x,c})=>x.required&&c.value.trim()===''&&answerOf(b,k,x)!==''):null;
  if(out){out.f.setError('必須の項目です。');out.c.focus();return '入力を確認してください。';}
  const next=structuredClone(b.checks||{}),changed=[];for(const {k,x,c} of ctl){const was=answerOf(b,k,x),now=x.type==='text'?c.value.trim():c.value;(next[k.id]||={})[x.id]=now;if(was!==now)changed.push('「'+x.label+'」'+(answerText(x.type,was)||'未記入')+' → '+(answerText(x.type,now)||'未記入'));}
  if(!changed.length&&afterWork(b))return;
  b.checks=next;refreshReport(b);wrote(b,afterWork(b)?'チェックリストを直しました：'+changed.join('、'):'チェックリスト（'+forms.map(k=>k.name).join('・')+'）を記入しました');r();toast('受付番号 '+b.no+'：チェックリストを保存しました');if(then&&!missingOf(b).length)setTimeout(then);}});
 const first=missing&&ctl.find(({x,c})=>x.required&&c.value==='');if(first)setTimeout(()=>first.c.focus());
}
// One column per piece: 項目, 必須, 答え.
function checkCard(b,r){
 const forms=formsOf(b),miss=missingOf(b).length,req=forms.reduce((n,k)=>n+k.items.filter(x=>x.required).length,0),edit=workOpen(b)&&forms.length;
 const tools=[forms.length&&req?el('span',{class:'rough-cl-progress'+(miss?' is-miss':''),text:'未記入 '+miss+'件'}):null,
  b.report||(b.status==='done'&&reportHas(b))?button([docArt(28),el('span',{text:'作業の報告'})],()=>openReport(b),{class:'rough-bk-docmark rough-cl-report','aria-label':fileName(b,'report')+'を開く'}):null,
  edit?button(!miss&&forms.some(k=>k.items.some(x=>answerOf(b,k,x)))?'変更':'記入',()=>checklistDialog(b,r),{class:b.status==='fixed'&&miss?'primary':'','aria-label':'チェックリストを記入'}):null];
 const dash=()=>el('span',{class:'rough-bk-none',text:'—'});
 const body=forms.length?forms.map(k=>el('div',{class:'rough-cl-block'},el('div',{class:'rough-cl-name'},el('strong',{text:k.name}),el('span',{class:'rough-cl-to',text:k.customer?'お客様への報告':'社内の記録'})),
  lines([['項目'],['必須'],['答え']],k.items.map(x=>{const v=answerText(x.type,answerOf(b,k,x));
   return el('tr',{},el('td',{},clipText(x.label)),el('td',{class:'rough-cl-reqcell',text:x.required?'必須':'—'}),el('td',{},v?clipText(v):x.required?el('span',{class:'rough-bk-warn',text:'未記入'}):dash()));}))))
  :[el('p',{class:'rough-bk-later',text:'—'})];
 return el('section',{class:'rough-bk-part rough-cl-card'},partHead('チェックリスト',...tools),...body);
}
// ---- 持ち物 (what to load before leaving; ServiceM8: a checklist preset for the kind of work, items added to one job, each ticked
// with who and when) ----
// b.pack: own (added to this booking only, with who and when), off (items taken off it), counts {item:number} (changed here),
// ticks {item:{by,t}}, closed (the list, numbers and ticks as they were when the work ended: never changed after), edits (each
// item added or taken off and each number changed: who, when, from and to, and whether it was after the work; for スキマくんAI).
// It is on no paper or mail, and an item not ticked stops nothing, so it stays open after the work, when there is time to write.
const packRows=b=>{const p=b.pack||{},base=p.closed?.rows||(['done','cancelled'].includes(b.status)?[]:packsFor([b.service,...linesOf(b).map(x=>x.name)]).flatMap(k=>k.items));
 return [...base,...(p.own||[]).filter(x=>!base.some(y=>y.id===x.id))].filter(x=>!p.off?.includes(x.id)).map(x=>({id:x.id,label:x.label,count:p.counts?.[x.id]??x.count}));};
const packClose=b=>{b.pack={...b.pack,closed:{t:later(b),rows:packRows(b),ticks:{...b.pack?.ticks}}};};
function packLog(b,me,x,say){
 b.pack={...b.pack,edits:[...(b.pack?.edits||[]),{t:later(b),by:me,after:afterWork(b),...x}]};wrote(b,say,'fixed');
}
const packTip=(add,admin)=>'車に積む物の一覧です。\n\n① 積んだ物に、チェックを付けます。\n'+(add?'② 足りない物は「＋」で足します。\n':'')+'\n確認した人と時刻が残ります。\nチェックがなくても、作業を完了できます。\nお客様には見えません。'+(add&&!admin?'\n\n外せるのは、自分が足した物だけです。':'');
function packDialog(b,r,me,admin){
 const name=el('input',{type:'text',maxlength:'60',placeholder:'例：はしご'}),count=countBox('','数',{unit:''}),fName=field('名前',name,600);
 roughDialog('新規追加',el('div',{class:'rough-form'},fName,field('数',count.node,292)),{saveLabel:'追加',tip:'この予約の持ち物だけに足します。'+(admin?'\nいつも持って行く物は、設定の「チェックリスト」で足します。':''),onSave(){
  const v=name.value.trim();fName.setError('');
  if(!v||packRows(b).some(x=>x.label===v)){fName.setError(v?'同じ持ち物があります。':'名前を入れてください。');name.focus();return '入力を確認してください。';}
  const own=b.pack?.own||[],id='own'+(1+own.length),t=later(b);
  b.pack={...b.pack,own:[...own,{id,label:v,count:count.value,by:me,t}],...(afterWork(b)?{ticks:{...b.pack?.ticks,[id]:{by:me,t}}}:{})};
  packLog(b,me,{act:'add',id,label:v,to:count.value},'持ち物に「'+v+'」'+(count.value?'（'+count.value+'）':'')+'を足しました');r();toast('受付番号 '+b.no+'：追加しました');}});
}
function packCount(b,x,r,me){
 const count=countBox(x.count,'数',{unit:''});
 roughDialog('持ち物の数を変更',el('div',{class:'rough-form'},el('p',{class:'rough-bk-nowdate',text:x.label}),field('数',count.node,292)),{width:334,saveLabel:'変更',onSave(){
  const from=x.count||'',to=count.value;if(from===to)return;
  b.pack={...b.pack,counts:{...b.pack?.counts,[x.id]:to}};packLog(b,me,{act:'count',id:x.id,label:x.label,from,to},'持ち物「'+x.label+'」の数を '+(from||'なし')+' から '+(to||'なし')+' に変更しました');r();toast('受付番号 '+b.no+'：持ち物の数を変更しました');}});
}
async function packDrop(b,x,r,me){
 if(!await confirmPopup('持ち物を外す',['「'+x.label+'」を、この予約の持ち物から外しますか？']))return;
 const {[x.id]:gone,...ticks}=b.pack?.ticks||{};
 b.pack={...b.pack,ticks,off:[...(b.pack?.off||[]),x.id]};
 packLog(b,me,{act:'drop',id:x.id,label:x.label,from:x.count||''},'持ち物から「'+x.label+'」を外しました');r();toast('受付番号 '+b.no+'：持ち物を外しました');
}
// 足す・数を変える: 管理者権限以上, and the staff who go to this booking. 外す: 管理者権限以上, and the one who added it. Others only tick.
function packCard(b,r,me){
 const admin=roleNow()==='company_admin',add=admin||staffOpens(b,me),rows=packRows(b),ticks=b.pack?.ticks||{},none=()=>el('span',{class:'rough-bk-none',text:'—'});
 const mine=x=>(b.pack?.own||[]).some(y=>y.id===x.id&&y.by===me);
 const tick=(x,on)=>{const {[x.id]:was,...rest}=b.pack?.ticks||{};b.pack={...b.pack,ticks:on?{...rest,[x.id]:{by:me,t:later(b)}}:rest};r();
  document.querySelector('[data-pack="'+b.no+' '+x.id+'"]')?.focus({preventScroll:true});};
 const row=x=>{const t=ticks[x.id],box=el('input',{type:'checkbox','data-pack':b.no+' '+x.id,onchange:e=>tick(x,e.target.checked)});box.checked=!!t;
  return el('tr',{},el('td',{},el('label',{class:'rough-check'},box,clipText(x.label))),numCell(x.count||'—'),el('td',{},t?clipText(t.by):none()),el('td',{},t?fmt(t.t):none()),
   add?el('td',{},button(icon('edit'),()=>packCount(b,x,r,me),{class:'rough-icon-button','aria-label':x.label+'の数を変更',title:'数を変更'}),
    admin||mine(x)?button(icon('times'),()=>packDrop(b,x,r,me),{class:'rough-icon-button rough-icon-delete','aria-label':x.label+'を外す',title:'外す'}):null):null);};
 return el('section',{class:'rough-bk-part rough-pack-card'},partHead(['持ち物',infoTip(packTip(add,admin),'持ち物の説明')],rows.length?el('span',{class:'rough-cl-progress',text:'確認済み '+rows.filter(x=>ticks[x.id]).length+'/'+rows.length}):null,add?addButton('新規追加',()=>packDialog(b,r,me,admin)):null),
  rows.length?lines([['名前'],['数',1],['確認した人'],['時刻'],...(add?[['']]:[])],rows.map(row))
   :el('p',{class:'rough-bk-later',text:'—'}));
}
// A photo read from the device, made smaller (so the tab can keep it) and kept as a picture in this page only: 720px on its
// longer side, as a JPEG (a photo of a room is about 50KB; the tab keeps about 5 million characters in all, see keep()).
const PHOTO_SIDE=720;
const shrinkPhoto=file=>new Promise((ok,fail)=>{
 if(!/^image\/(jpeg|png)$/.test(file.type))return fail(new Error('type'));
 const reader=new FileReader();reader.onerror=()=>fail(new Error('read'));
 reader.onload=()=>{const img=new Image();img.onerror=()=>fail(new Error('read'));
  img.onload=()=>{const s=Math.min(1,PHOTO_SIDE/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',0.7));};
  img.src=reader.result;};
 reader.readAsDataURL(file);});
const SHOW_TIP='・見せる：作業の後のメールで、お客様に届きます。\n・見せない：社内の記録として残ります。';
function photoDialog(b,phase,r){
 const room=MAX_PHOTOS-photosOf(b,phase).length,file=el('input',{type:'file',accept:'image/jpeg,image/png',multiple:true});
 const show=sw(el('select',{},el('option',{value:'on'},'見せる'),el('option',{value:'off'},'見せない（社内の記録）')));
 const ff=field(PHASES[phase]+'の写真（JPEG・PNG）',fileBox(file),292),fs=field('お客様に見せる',show,292,null,SHOW_TIP);
 roughDialog('新規追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},ff,fs)),{saveLabel:'追加',tip:'① この端末の写真を選びます。\n② お客様に見せるかを選びます。\n③ 「追加」を押します。\n\n作業前と作業後に、それぞれ'+MAX_PHOTOS+'枚まで付けられます。',async onSave(){
  ff.setError('');const files=[...file.files];
  if(!files.length){ff.setError('写真を選んでください。');file.focus();return '入力を確認してください。';}
  if(files.length>room){ff.setError(room+'枚までにしてください。');file.focus();return '入力を確認してください。';}
  let srcs;try{srcs=await Promise.all(files.map(shrinkPhoto));}catch{ff.setError('読み込めない写真があります。JPEGかPNGを選んでください。');file.focus();return '入力を確認してください。';}
  const n=Math.max(0,...photosOf(b).map(p=>Number(String(p.id).split('-P')[1])||0)),t=later(b);
  b.photos=[...photosOf(b),...srcs.map((src,i)=>({id:b.no+'-P'+(n+i+1),phase,name:files[i].name,src,show:show.value==='on',t,by:USER}))];
  refreshReport(b);wrote(b,PHASES[phase]+'の写真を'+files.length+'枚追加しました');r();toast('受付番号 '+b.no+'：追加しました');}});
}
function photoEdit(b,p,r){
 const show=sw(el('select',{},el('option',{value:'on'},'見せる'),el('option',{value:'off'},'見せない（社内の記録）')));show.value=p.show?'on':'off';
 roughDialog('写真を編集',el('div',{class:'rough-form'},el('img',{class:'rough-ph-big',src:p.src,alt:PHASES[p.phase]+'の写真'}),field('お客様に見せる',show,292,null,SHOW_TIP)),{width:640,saveLabel:'保存',onSave(){
  const on=show.value==='on';if(on===!!p.show)return;
  b.photos=photosOf(b).map(x=>x.id===p.id?{...x,show:on}:x);refreshReport(b);wrote(b,PHASES[p.phase]+'の写真（'+p.name+'）をお客様に'+(on?'見せない → 見せる':'見せる → 見せない')+'に変更しました');r();toast('受付番号 '+b.no+'：写真を保存しました');}});
}
async function photoDrop(b,p,r){
 if(!await confirmPopup('写真を削除',['この'+PHASES[p.phase]+'の写真を本当に削除しますか？','削除すると復元できません。']))return;
 b.photos=photosOf(b).filter(x=>x.id!==p.id);refreshReport(b);wrote(b,PHASES[p.phase]+'の写真（'+p.name+'）を削除しました');r();toast('受付番号 '+b.no+'：写真を削除しました');
}
const photoView=(b,p)=>{const list=[...photosOf(b,'before'),...photosOf(b,'after')];
 openMedia(list.map(x=>({kind:'photo',src:x.src,name:x.name})),list.findIndex(x=>x.id===p.id),{label:m=>m.name,side:i=>el('div',{class:'rough-paper-side'},el('h3',{text:PHASES[list[i].phase]+'の写真'}),
  el('dl',{class:'rough-paper-dl'},el('dt',{text:'お客様に見せる'}),el('dd',{text:list[i].show?'見せる':'見せない'}),el('dt',{text:'追加した日時'}),el('dd',{text:fmt(list[i].t)})))});};
// Two rows that are always there (作業前・作業後), each with its photos and a ＋ while there is room.
function photoCard(b,r){
 const edit=workOpen(b),take=edit&&canTakeAway(b);
 const row=phase=>{const list=photosOf(b,phase);
  return el('div',{class:'rough-ph-row'},el('span',{class:'rough-ph-label',text:PHASES[phase]}),
   el('div',{class:'rough-ph-list'},...list.map(p=>el('figure',{class:'rough-ph-item'},
    button(el('img',{src:p.src,alt:''}),()=>photoView(b,p),{class:'rough-ph-thumb','aria-label':PHASES[phase]+'の写真を大きく見る'}),
    el('figcaption',{},el('span',{class:'rough-ph-show'+(p.show?' is-on':''),text:p.show?'見せる':'社内'}),
     take?button(icon('edit'),()=>photoEdit(b,p,r),{class:'rough-icon-button','aria-label':'写真を編集',title:'編集'}):null,
     take?button(icon('trash'),()=>photoDrop(b,p,r),{class:'rough-icon-button rough-icon-delete','aria-label':'写真を削除',title:'削除'}):null))),
    edit&&list.length<MAX_PHOTOS?button(icon('plus'),()=>photoDialog(b,phase,r),{class:'rough-ph-add','aria-label':'新規追加',title:'新規追加'}):null,
    !edit&&!list.length?el('span',{class:'rough-bk-none',text:'—'}):null));};
 return el('section',{class:'rough-bk-part rough-ph-card'},partHead(['作業の写真',infoTip('作業の前と後の様子を、写真で残します。\n「見せる」にした写真は、作業の後のメールでお客様に届きます。\n「社内」の写真は、お客様に届きません。','作業の写真の説明')]),row('before'),row('after'));
}
// 担当スタッフ opens the bookings they go to from 本日の予定 (Jobber: a worker sees the visits assigned to them and fills in
// their checklists and notes). Only the work is shown: who and where, the date and the assignment, the checklist, the photos
// and the notes. Money, papers, mails and the steps that change them are not (CLAUDE.md 6項「権限がない部分の見せ方」).
export const staffOpens=(b,me)=>!!b&&!!me&&b.status!=='cancelled'&&[b.staff,...(b.extra||[]).filter(x=>x.ok).map(x=>x.staff),b.survey?.staff].some(w=>w&&(w===me||(teamOf(w)||[]).includes(me)));
function staffReception(b,r,me){
 const row=([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)),tel=n=>el('a',{href:'tel:'+n.replace(/\s/g,''),text:n});
 // Who goes on the date this person goes to (another may go on the first).
 const goer=(curVisit(b,me)||workVisits(b).filter(v=>goes(v.staff,me)).at(-1))?.staff||b.staff;
 const who=el('div',{class:'rough-rc-who'},el('div',{class:'rough-rc-name'},el('strong',{},clipText(b.name)),el('span',{class:'rough-rc-id',text:clientId(b)})),
  el('div',{class:'rough-rc-place'},placeLink(b.address,'現場'),el('span',{text:b.kind})),pictures(b));
 const facts=el('dl',{class:'rough-rc-facts'},[['受付番号',b.no],['サービス内容',clipText(b.service)],['予約日時',b.at?when(b.at):'まだ決まっていません'],
  ...(b.extra||[]).filter(x=>x.ok).map((x,i)=>['追加の日時'+(i+1),when(x.at)]),b.survey?['下見の日時',when(b.survey.at)]:null,b.survey?.job?['下見の指示',clipText(b.survey.job)]:null,
  ['所要時間の目安',hoursText(lengthOf(b))],['スタッフ',goer?whoNode(goer):'—'],['車両',b.car||'なし'],
  b.site?['現場の連絡先',el('span',{},clipText(b.site.name),'　',tel(b.site.phone))]:['お客様の電話',tel(b.phone)],...noteRows(b)].filter(Boolean).map(row));
 return el('section',{class:'rough-bk-part'},partHead('予約の内容',...(arrivedOf(b,me)?[ownTimerTool(b,r,me),arriveTool(b,r,me),arrivalMenu(b,r,me)]:[omwButton(b,r,me),arriveTool(b,r,me),ownTimerTool(b,r,me)]),fieldFinishTool(b,r,me)),el('div',{class:'rough-rc'},who,facts));
}
// 担当スタッフ: 作業を完了 on a visit they go to (Jobber's Field crew, the lowest preset: "View and complete their own schedule:
// This allows the user to see and mark work complete on their own schedule", while it cannot see pricing, collect payments or
// invoice; https://help.getjobber.com/en/articles/user-permissions/ ). It only says the work is done: the amount, the customer's
// check, the money and the papers stay with 管理者権限以上 (作業完了のカードの「完了」), as Jobber's completed visit waits in
// Requires invoicing. Not for the one who only goes to the 下見.
const FIELD_DONE_TIP='現場の作業が終わった時に押します。\n\n① 必須のチェックリストを埋めます。\n② 「作業を完了」を押し、「はい」を押します。\n\n作業が終わったことが、事務所に伝わります。\n金額の確認と請求は、事務所の人がします。\nお客様へのメールは、まだ届きません。\n\n間違えた時は、すぐ後に出る「元に戻す」を押します。';
const DAY_DONE_TIP='この日の作業が終わった時に押します。\n\n① 「はい」を押します。\n\nこの日の分だけが、完了になります。\n次の日時の作業は、そのまま残ります。\n最後の日に押すと、作業の全部が終わったことが、事務所に伝わります。\n\n間違えた時は、すぐ後に出る「元に戻す」を押します。';
const fieldWorker=(b,me)=>[b.staff,...(b.extra||[]).filter(x=>x.ok).map(x=>x.staff)].some(w=>w&&(w===me||(teamOf(w)||[]).includes(me)));
// The person's own timer on a visit they go to (Jobber: Start Visit・Stop timer on the visit in the app). Starting it stops the
// timer running (勤務, 移動…); stopping it goes back to 勤務.
function ownTimerTool(b,r,me){
 if(!me||b.status==='cancelled'||!peopleOf(b).includes(me))return null;
 const {day}=workDay(me),running=runOf(me,day),here=running?.kind==='job'&&running.no===b.no;
 if(here)return button([icon('clock'),' タイマー停止（',elapsed(running.from,day),'）'],()=>{if(!calm())return;stopFor(me);r();},{'aria-label':'作業のタイマーを停止'});
 if(!timing(b)||b.fieldDone||dayOver(b,me))return null;
 return button([icon('clock'),' タイマー開始'],async()=>{if(await startFor(me,'job:'+b.no))r();},{class:omwOpen(b,me)&&fieldWorker(b,me)&&!arrivedOf(b,me)?'rough-side':'primary','aria-label':'作業のタイマーを開始'});
}
const fieldDoneLabel=b=>b.fieldDone?.typed?label('終わった時刻',fmt(b.fieldDone.t)):b.fieldDone?label('現場で完了を押した人',b.fieldDone.by+'（'+fmt(b.fieldDone.t)+'）'):null;
const daysDoneLabels=b=>workVisits(b).map(v=>dayDone(b,v.at)).filter(Boolean).map(d=>label('完了を押した人（'+md(d.at)+'）',d.by+'（'+fmt(d.t)+'）'));
function fieldFinishTool(b,r,me){
 if(statusOf(b)!=='fixed'||!fieldWorker(b,me))return null;
 if(b.fieldDone)return el('span',{class:'rough-bk-fielddone'},icon('check'),' 作業を完了しました（'+fmt(b.fieldDone.t)+'）');
 const over=dayOver(b,me);if(over)return el('span',{class:'rough-bk-fielddone'},icon('check'),' 作業を完了しました（'+fmt(over.t)+'）');
 // Until 到着 is pressed that is the one green button.
 return button('作業を完了',()=>calm()&&fieldFinish(b,r,me),{class:arriveTool(b,r,me)?.tagName==='BUTTON'?'rough-side':'primary'});
}
async function fieldFinish(b,r,me,times=null){
 // Another settled date left, after this one or not gone by yet: only this date ends, and the booking stays 予約確定.
 const visit=curVisit(b,me),next=visit&&workVisits(b).find(v=>v.at!==visit.at&&!dayDone(b,v.at)&&(v.at>visit.at||v.at.slice(0,10)>=companyDay(NOW)));
 // A required question left empty stops the last one, as the office's 作業を完了 (finish).
 if(!next&&missingOf(b).length)return askMissing(b,r,()=>fieldFinish(b,r,me));
 if(!times&&timesDue(b,me).length)return typeTimes(b,me,false,t=>fieldFinish(b,r,me,t));
 if(!await confirmPopup('作業を完了',['受付番号：'+b.no,'お客様：'+b.name+' 様',...(next?[(next.at>visit.at?'次の日時：':'残りの日時：')+when(next.at)+(soloStaff()?'':'　'+(next.staff?whoLabel(next.staff):STATE.noWho))]:[])],{go:true,tip:next?DAY_DONE_TIP:FIELD_DONE_TIP}))return;
 // The lists and 持ち物 are copied here, as the office's 作業を完了 does: a later change of the settings leaves this work as it was.
 const mark=hold(b);putTimes(b,times,me);
 if(next){b.daysDone=[...(b.daysDone||[]),{at:visit.at,t:later(b),by:me}];note(b,me+' が、'+md(visit.at)+'の作業を完了しました','','done');r();offerUndo(mark,r,'受付番号 '+b.no+'：'+md(visit.at)+'の作業を完了しました');return;}
 b.checkForms=formsOf(b);packClose(b);b.fieldDone={t:later(b),by:me,...(visit?{at:visit.at}:{})};note(b,me+' が、現場で作業を完了しました','','done');
 r();offerUndo(mark,r,'受付番号 '+b.no+'：作業を完了しました');
}
// null when this person does not go to it.
let staffPage=null;
export function staffBookingPage(no,me){
 USER=me;
 const b=visible().find(x=>x.no===no);
 // The staff come off a cancelled booking, so it is no longer theirs: say what happened to it instead.
 if(b?.status==='cancelled')return el('p',{class:'rough-bk-later',text:'この予約は取り消されました。'});
 if(!staffOpens(b,me))return null;
 const node=el('div',{class:'rough-bk-page rough-bk-widepage rough-bk-staffpage'});
 const paint=()=>{freeze(b);node.replaceChildren(el('div',{class:'rough-bk-detail2'},el('div',{class:'rough-bk-jobwrap'},
  el('div',{class:'rough-bk-jobmain'},el('section',{class:'rough-bk-jobhead'},el('div',{class:'rough-bk-jobtop is-title'},el('h2',{class:'rough-bk-jobtitle'},clipText(b.name+' 様の予約','rough-bk-titlename')),afterWork(b)?infoTip('金額・日時・割り当て・作業時間の修正は、管理者権限以上のスタッフへご依頼ください。','修正の説明'):null,
    workPill(b)||el('span',{class:'rough-bk-status is-'+stateOf(b)[1],text:stateOf(b)[0]}))),staffReception(b,r,me),packCard(b,r,me),checkCard(b,r),photoCard(b,r),staffTipCard(b,r,me)),
  el('aside',{class:'rough-bk-jobside'},notesCard(b,r,me)))));};
 // 元に戻す may be pressed after leaving the page and coming back: the page on show is the one to draw.
 staffPage={no,paint};const r=()=>{keep();node.isConnected||staffPage.no!==no?paint():staffPage.paint();};
 paint();return node;
}
// The whole booking on one long page, as Jobber's job page (2026-12-08 本人): every step is its own full card, top to
// bottom, from 受付 to 精算, and the page scrolls. The step numbers sit outside the cards on the left, as the
// numbered steps of 決済と請求, so the ✓ marks say how far it has come after looking away. Nothing folds on its own;
// a done card is hidden only when someone presses 隠す, as 利益を隠す. Each card confirms or changes its own step
// (no save for the whole page).
const HIDE_STORE='sukimakun-preview-bkhide';
const hiddenSteps=()=>{try{return JSON.parse(sessionStorage.getItem(HIDE_STORE)||'{}');}catch{return {};}};
const isHidden=(b,k)=>(hiddenSteps()[b.no]||[]).includes(k);
function flipHidden(b,k,r){
 const all=hiddenSteps(),mine=new Set(all[b.no]||[]);if(mine.has(k))mine.delete(k);else mine.add(k);all[b.no]=[...mine];
 try{sessionStorage.setItem(HIDE_STORE,JSON.stringify(all));}catch{/* this view only */}r();
}
// What was paid ahead of the work (全額前払い), for its step card once the rest is asked after the work.
const upfrontPaid=b=>round2((b.pays||[]).filter(p=>p.label!==AFTER_WORK&&!p.extra).reduce((n,p)=>n+p.sum,0));
function flowCards(b,r){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),f=flow(b),keys=f.map(x=>x.k),dep=depOf(b);
 const wait=b.pending&&b.pending.stage!=='plan'?(keys.includes(b.pending.stage)?b.pending.stage:f.filter(x=>x.state==='is-done').at(-1)?.k):null;
 const failed=(b.mails||[]).filter(m=>(m.failed||m.sending)&&m.from!=='plan'),failAt=failed.length?(keys.includes(failed[0].from)?failed[0].from:keys[1]):null;
 const text=(t,cls='')=>el('span',{class:cls,text:t});
 const later=t=>el('p',{class:'rough-bk-later',text:t});
 const waitWord=s=>s==='offered'||s==='unpaid'?STATE[s]:STATE.noDate;
 const mailLine=k=>k===wait?waitBox(b,r)
  :k===failAt?el('div',{class:'rough-bk-mailwait is-failed',role:'alert'},text('！ お客様へのメールを送れませんでした'),button(failed.some(m=>m.sending)?'送信中…':'もう一度送る',()=>resend(b,r),failed.some(m=>m.sending)?{disabled:true}:{})):null;
 const card=(title,tools,...kids)=>el('section',{class:'rough-bk-part'},partHead(title,...tools),...kids);
 // The money step (支払い, or 精算 after the work): payments and papers, then the price lines and the profit.
 // Its mails (a receipt, a refund) wait on its line, as each step's do.
 const moneyCards=(t,k)=>[billCard(b,r,t,mailLine(k)),itemsCard(b,r),profitCard(b,r)];
 // The cards of each step; the first card's title is the step's name.
 const cards={
  got:t=>[card(t,[isArchived(b)?button('アーカイブから戻す',()=>unarchive(b,r)):canArchive(b)?button('アーカイブ',()=>archiveRequest(b,r),{class:'rough-side'}):null],isArchived(b)?archivedLine(b):null,reception(b,r))],
  survey:t=>{const v=b.survey,open=!v.done&&s==='pick'&&b.status!=='cancelled';
   return [card(t,open?[button('変更',()=>surveyDialog(b,r),{'aria-label':'下見を変更'}),button('下見を取り消す',()=>dropSurvey(b,r)),button('完了',()=>endSurvey(b,r),{'aria-label':'下見を完了',class:'primary'})]:[],mailLine('survey'),
    el('div',{class:'rough-bk-stats'},label('下見の日時',when(v.at)),label('下見の所要時間',hoursText(v.len)),label('担当',withAway(whoNode(v.staff),open?awayMark(b,'survey'):null)),v.job?label('担当への指示',clipText(v.job)):null,v.done?label('完了した日時',fmt(v.done.t)):null,v.done?.memo?label('下見のメモ',clipText(v.done.memo)):null))];},
  date:t=>s==='pick'&&surveyOpen(b)?[card(t,[],mailLine('date'),later(STATE.survey))]:[card(s==='pick'?[t,infoTip('お客様の希望の日時から、1つを選ぶ所です。\n\n① 前後の予約と、移動の時間を見比べます。\n② 行ける日時の「確定」を押します。\n\nどれにも行けない時は、「他の日時を提案」を押します。\n\n移動の時間は、車での目安です。見本では、仮の数字です。','移動の時間の説明')]:t,s==='pick'?[canSurvey(b)?button('下見を追加',()=>surveyDialog(b,r)):null,button('他の日時を提案',()=>propose(b,r))]:[s==='offered'&&!asking(b)?infoTip(APPROVE_TIP,'承認の説明'):null,s==='offered'&&!asking(b)?button('お客様の承認を記録',()=>recordAnswer(b,r)):null,s==='offered'&&asking(b)?button('見積書を直す',()=>quoteDialog(b,r,null,{resend:true}),{class:'primary'}):null,s==='fixed'?button('日時を追加',()=>addDate(b,r)):null,['offered','unpaid','fixed'].includes(s)?button('日時を変更',()=>changeDate(b,r)):null,canUnset(b)?button('日時を取り消す',()=>unsetDate(b,r)):null,canSkip(b)?button('この回をスキップ',()=>skipVisit(b,r)):null],
   mailLine('date'),
   s==='pick'&&b.declined?later('お客様の返事（'+fmt(b.declined.t)+'）：提案した日時は都合が悪い'+(b.declined.words?'「'+b.declined.words+'」':'')):null,
   s==='offered'&&asking(b)?later('お客様からの見積もりの変更依頼（'+fmt(b.changeAsk.t)+'）：「'+b.changeAsk.words+'」'):null,
   s==='pick'&&!b.slots.length?el('div',{class:'rough-slots is-none'},el('span',{text:STATE.noDate}),button('日時を確定',()=>decideDate(b,r),{class:'primary'}))
   :s==='pick'?el('div',{class:'rough-slots'},b.slots.map((x,i)=>slotRow(b,x,i,r)))
    :s==='offered'?replyStats(b):el('div',{class:'rough-bk-stats'},label('予約日時',when(b.at)),b.quoteSign?label('見積書の承認',b.quoteSign.name+' 様（サイン）'):null),
   s==='pick'?null:extras(b,r))],
  pay:t=>restAfter(b)?[card(t,[],mailLine('pay'),el('div',{class:'rough-bk-stats'},label('前払い',money(upfrontPaid(b))),label('支払い',el('span',{class:'rough-bk-pay is-paid',text:'支払い済み'}))))]
   :dep?[card(t,[s==='unpaid'?button('受け取りを記録',()=>record(b,r),{class:'primary'}):null,moreButton('一部入金',[s==='unpaid'?chargeAct(b,r):null,chaseAct(b,r)])],mailLine('pay'),s==='unpaid'?payStats(b,label('一部入金',money(upfrontSum(b)))):el('div',{class:'rough-bk-stats'},label('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))),label('支払い',s==='done'&&b.paid?el('span',{class:'rough-bk-pay is-paid',text:PAY.paid}):payTag(b))))]:moneyCards(t,'pay'),
  fixed:t=>{const picking=['unpaid','fixed'].includes(s)&&!b.staff,open=b.at&&!['pick','offered'].includes(s);
   return [card(t,[omwButton(b,r,USER),arriveTool(b,r,USER),arrivalMenu(b,r,USER),canSite(b)?button('住所・サービス内容',()=>placeDialog(b,r)):null,canSite(b)?button('現場の連絡先',()=>siteDialog(b,r)):null,picking?button('確定',()=>confirmAssign(b,r),{class:'primary','aria-label':'割り当てを確定'}):null,canUnassign(b)?button('割り当てを解除',()=>unassign(b,r)):null,!picking&&b.staff&&s!=='done'?button('変更',()=>assign(b,r),{'aria-label':'割り当てを変更'}):null],
    mailLine('fixed'),!open?later(waitWord(s))
     :el('div',{class:'rough-bk-stats'},...(picking?[lenStat(b),pickStat(b,'staff','スタッフ',staffSelect(b,b.at,pickLen(b))),pickStat(b,'car','車両',carSelect(b,pickLen(b)))]:[label('所要時間の目安',hoursText(lengthOf(b))),label('スタッフ',withAway(whoNode(b.staff),awayMark(b,'main'))),label('車両',b.car||'なし'),s==='fixed'?label('お知らせへの返事',visitOkText(b)):null]))),packCard(b,r,USER)];},
  done:t=>[card(t,[canEnd(b)?button('完了',()=>finish(b,r),{class:'primary','aria-label':'作業を完了'}):null],mailLine('done'),
    s==='done'?el('div',{class:'rough-bk-stats'},label(totalWord(),money(b.final??amount(b))),label('作業後のサイン',b.signed||(b.absent?'立ち会いなし':'—')),fieldDoneLabel(b)):s==='fixed'&&(b.fieldDone||daysDoneLabels(b).length)?el('div',{class:'rough-bk-stats'},...daysDoneLabels(b),fieldDoneLabel(b)):canEnd(b)?null:later(s==='fixed'?STATE.noWho:waitWord(s))),
   checkCard(b,r),photoCard(b,r),laborCard(b,r),expenseCard(b,r),paperCard(b,r)],
  take:t=>moneyCards(t,'take')};
 return el('ol',{class:'rough-bk-flowcards','aria-label':'予約の流れ'},f.map((x,i)=>{
  // Prepaid: staff can be assigned before the customer pays, so that step may be done ahead of the payment.
  const ahead=x.state===''&&x.k==='fixed'&&!!b.staff,done=x.state==='is-done'||ahead,hide=done&&isHidden(b,x.k);
  const toggle=done?button([hide?'見る':'隠す',' ',icon('chevron-down')],()=>flipHidden(b,x.k,r),{class:'rough-bk-profittoggle rough-bk-steptoggle'+(hide?'':' is-open'),'aria-expanded':String(!hide),'aria-label':x.name+'を'+(hide?'見る':'隠す')}):null;
  const title=[x.name,toggle].filter(Boolean);
  // A hidden card still shows a mail waiting or failed, so 取り消す and もう一度送る are never out of sight.
  const body=hide?[el('section',{class:'rough-bk-part is-folded'},partHead(title),mailLine(x.k))]:cards[x.k](title).filter(Boolean);
  return el('li',{class:'rough-bk-flowitem '+(done?'is-done':x.state==='is-now'?'is-now':'is-later'),'aria-current':x.state==='is-now'?'step':null,'data-step':x.k},
   el('span',{class:'rough-bk-flowno','aria-hidden':'true',text:done?'✓':String(i+1)}),el('div',{class:'rough-bk-flowbody'},...body));
 }));
}
// Dates added after the first (日時を追加): each with its own state, who works and its delete.
function extras(b,r){
 const s=statusOf(b),list=b.extra||[];if(!list.length)return null;
 const edit=(label,fn)=>button(icon('edit'),fn,{class:'rough-icon-button','aria-label':label,title:'編集'});
 return lines([['追加の日時'],['状態'],['割り当て'],['',1]],list.map(x=>el('tr',{},el('td',{},el('strong',{text:when(x.at)})),
  el('td',{},el('span',{class:'rough-bk-status is-'+(x.ok&&!(payFirst(x)&&!x.paid)?'done':'waiting'),text:!x.ok?STATE.offered:payFirst(x)&&!x.paid?STATE.unpaid:s==='done'||dayDone(b,x.at)?STATE.done:STATE.fixed})),
  el('td',{},el('span',{class:'rough-bk-who'},x.staff?withAway(whoNode(x.staff),awayMark(b,'extra',+new Date(x.at))):el('span',{class:'rough-bk-warn',text:STATE.noWho}),s==='done'?null:edit('割り当てを編集',()=>assignExtra(b,x,r)))),
  el('td',{class:'is-num'},s==='done'?null:button(icon('trash'),()=>dropExtra(b,x,r),{class:'rough-icon-button rough-icon-delete','aria-label':'追加の日時を削除',title:'削除'})))));
}
// Money and papers, as Jobber's billing card: how it is paid, then the documents and the reminders in two tabs.
const BILL_STORE='sukimakun-preview-bkbilltab';
function billCard(b,r,title='支払い・書類',wait=null){
 const s=statusOf(b),dep=depOf(b),gone=b.status==='cancelled',owes=left(b)>0.004,open=!b.paid&&!b.bad;
 // One green button, what comes next (Jobber: Collect Payment, the rest under More). 一部入金 records its deposit on its own step
 // card; this card takes the rest. A cancelled booking has 受け取りを記録 or 返金 beside the words at its top (nextBox): no green here.
 const rec=recordable(b)&&(s==='done'||(s==='unpaid'&&!dep)),send=(s==='done'&&!b.paid&&ownBill(b)||gone)&&!b.bad&&!b.docs?.invoice&&owes,unbad=!!b.bad&&!b.bad.month;
 // No invoice stands: it is sent again when it was made void or put off (後で請求する); a payment taken off the record is recorded again.
 const next=gone?'':unbad?'unbad':send&&(b.voided||b.unbilled)?'send':rec?'rec':send?'send':'';
 const all={rec:rec?{text:'受け取りを記録',fn:()=>record(b,r)}:null,send:send?{text:'請求書を送る',fn:()=>billAgain(b,r)}:null,unbad:unbad?{text:'貸し倒れを取り消す',fn:()=>unWriteOff(b,r)}:null},other=k=>k===next?null:all[k];
 const topPay=gone&&owes&&!b.bad,canBack=canRefund(b)&&(!gone||topPay),owed=!gone&&canBack&&ownBack(b)>0.004,giveBackAct={text:'返金',fn:()=>refund(b,r),cls:'is-refund'};
 const acts=[next?button(all[next].text,all[next].fn,{class:'primary'}):null,owed?button('返金',giveBackAct.fn,{class:'rough-bk-refund'}):null,moreButton('支払い・書類',[
  rec||topPay?chargeAct(b,r):null,other('rec'),other('send'),other('unbad'),canBack&&!owed?giveBackAct:null,
  // Closed at $0 with no paper to carry the 「…」: what is added later is billed from here.
  s==='done'&&!monthly(b)&&!paperOf(b)&&canAdd(b,'monthrc')?{text:'増えた分を請求',fn:()=>billAgain(b,r,true)}:null,
  dep&&chaseUp(b)?null:chaseAct(b,r),
  roleNow()==='company_admin'?{text:'請求の設定',fn:()=>{location.hash=routeHash(roleNow(),'/settings/',new URLSearchParams({rough:'1',panel:'payments'}));}}:null,
  s==='done'&&open&&!b.voided&&!b.charging&&ownBill(b)&&owes||feeOwed(b)?{text:'貸し倒れにする',fn:()=>writeOff(b,r),cls:'is-refund'}:null])];
 let tab='docs';try{const v=sessionStorage.getItem(BILL_STORE);tab=['pays','remind'].includes(v)?v:'docs';}catch{/* first tab */}
 const go=k=>{try{sessionStorage.setItem(BILL_STORE,k);}catch{/* this view only */}r();};
 // The month's receipt is mailed once, with the payment: under 全額前払い it may sit on another visit of the 定期.
 const mk=monthly(b)?monthKeyOf(b):null,paidMonth=mk?seriesOf(b).bills[mk]:null;
 const sentWith=k=>docMail(b,k);
 // A paper's mail that is still held is not sent yet; one that failed says so.
 const sentCell=k=>{const m=unsent(b,k)?null:sentWith(k);return m?.failed?el('td',{class:'rough-bk-sendfail',text:'送信失敗'}):el('td',{text:!m?(k==='quote'?'日時を確定すると送ります':k==='monthrc'?fmt(paidMonth.rc.t):'—'):m.wait?'送信待ち':m.sending?'送信中':fmt(m.sentAt??m.t)});};
 const docs=[...(b.quote!=null?['quote']:[]),...(b.pays||[]).filter(p=>p.rc).map(p=>'payrc@'+p.rc.n),...['invoice','receipt','month'].filter(k=>b.docs?.[k]),...(paidMonth?.rc?['monthrc']:[]),...(b.adjusts||[]).map(a=>'adjust@'+a.n)],bill=b.docs?.month?seriesOf(b).bills[b.docs.month.key]:null;
 // As the paper says: a month's bill in full (what was paid before it is taken off on it, as on one booking's invoice).
 const sumOn=(d,k)=>d.page?round2(Number(d.page[k].replace(/[^0-9.]/g,''))):null;
 const total=k=>k==='quote'?b.quote:k.startsWith('payrc@')?(p=>p.was??p.sum)(payRcOf(b,k.split('@')[1])):k==='month'?sumOn(b.docs.month,'subtotal')??monthLines(b,b.docs.month.key).total:k==='receipt'&&b.docs.receipt.undone&&b.docs.receipt.page?sumOn(b.docs.receipt,'total'):k==='monthrc'?paidMonth.rc.value??monthLines(b,mk).total:k.startsWith('adjust@')?-docValue(b,k):round2((b.docs[k]?.value??docValue(b,k))+againOf(b.docs[k])),rest=k=>k==='quote'||k.startsWith('adjust@')||k.startsWith('payrc@')?'—':k==='month'?money(billRest(bill)):k==='monthrc'?(monthOwed(paidMonth)>0.004?'—':money(0)):k==='receipt'?money(receiptOwed(b)):money(b.bad?0:Math.max(0,round2(askNow(b)-owedExtra(b))));
 // A receipt speaks of itself: what it says is still to be paid (a receipt of a cancellation fee kept after 予約を再開 owes nothing).
 const paidTag=el('span',{class:'rough-bk-pay is-paid',text:PAY.paid}),partMonth=k=>k==='monthrc'&&monthOwed(paidMonth)>0.004;
 // 返金あり stands on the paper the refund lowers, as in 請求・入金管理: not on an added invoice when it was of the month's receipt or an earlier paper.
 const onPapers=papersOf(b),elsewhere=b.paid&&b.refunded&&onPapers.some(s=>s.low>0.004)&&!(onPapers.at(-1).low>0.004);
 // A receipt of a part: what was received only; what is still to pay stands on the invoice's line.
 const partRc=k=>k==='receipt'&&!b.docs.receipt.undone&&receiptOwed(b)>0.004;
 // Past its due day, as 請求・入金管理 and 集計レポート say it of the same paper (invoicePast, monthPast).
 const owedTag=late=>el('span',{class:'rough-bk-pay is-'+(late?'unpaid':'later'),text:late?PAY.late:PAY.open}),billLate=!!bill&&monthPast(b,b.docs.month.key,bill);
 const tagOf=k=>payOf(b)[0]===PAY.open&&(k==='invoice'?invoicePast(b):k==='month'&&billLate)?owedTag(true):payTag(b);
 const docRows=docs.map(k=>el('tr',{},el('td',{},docMark(b,k)),sentCell(k),el('td',{},k==='quote'?el('span',{class:'rough-bk-none',text:'—'}):k.startsWith('adjust@')?el('span',{class:'rough-bk-status is-finished',text:adjustOf(b,k.split('@')[1]).kind==='undo'?'キャンセル料なしに変更':'返金'}):k.startsWith('payrc@')?el('span',{class:'rough-bk-status is-done',text:'支払い済み'}):b.docs?.[k]?.undone?el('span',{class:'rough-bk-status is-finished',text:'キャンセル料なしに変更'}):partRc(k)||partMonth(k)?el('span',{class:'rough-bk-status is-done',text:'支払い済み'}):k==='monthrc'?paidTag.cloneNode(true):k==='receipt'&&receiptOwed(b)<=0.004?paidTag.cloneNode(true):k==='month'&&bill?.paid?paidTag.cloneNode(true):k==='month'&&b.paid&&billRest(bill)>0.004?owedTag(billLate):k==='invoice'&&b.status==='cancelled'&&!b.bad&&askNow(b)<=0.004||k==='invoice'&&b.docs.invoice.base&&(!b.paid?askNow(b)<=0.004:elsewhere)?paidTag.cloneNode(true):tagOf(k)),numCell(total(k)<0?'−'+money(-total(k)):money(partRc(k)?round2(total(k)-receiptOwed(b)):total(k))),numCell(partRc(k)?'—':rest(k)),docMore(b,k,r)));
 // The adjustment note of a 定期's refund made from here is kept with the visit that has the month's receipt: listed here too.
 if(isRec(b))for(const y of seriesBookings(b.series))for(const a of (y.adjusts||[]).filter(a=>a.from===b.no)){const k='adjust@'+a.n,m=docMail(y,k);docRows.push(el('tr',{},el('td',{},docMark(y,k)),el('td',{text:!m?'—':m.wait?'送信待ち':fmt(sentAt(m))}),el('td',{},el('span',{class:'rough-bk-status is-finished',text:'返金'})),numCell('−'+money(a.sum)),numCell('—'),docMore(y,k,r)));}
 // A paper kept under a newer one says what is still to be paid on it (papersOf). A receipt of a part shows what was received.
 const keptOf=p=>p.end.how==='kept'?onPapers.find(s=>s.made===p):null,restOf=p=>Math.max(0,keptOf(p)?.rest||0);
 // Papers taken back stay listed: an invoice made void or made again, a receipt made again with a refund.
 docRows.push(...[...(b.prev||[]),...(paidMonth?.rcPrev||[]).map(p=>({...p,k:'monthrc@'+mk}))].map(p=>el('tr',{},el('td',{},button([docArt(32),el('span',{text:DOC_NAMES[docKey(b,p.k)[0]]+''+(p.end.how==='kept'?'':p.end.how==='void'?'（無効）':'（前の版）')})],()=>openPrev(b,p),{class:'rough-bk-docmark','aria-label':docNo(b,p.k,p)+'を開く'})),
  el('td',{text:p.sentAt?fmt(p.sentAt):(m=>!m?'—':m.wait?'送信待ち':fmt(sentAt(m)))(docMail(b,p.k+'@'+docNo(b,p.k,p)))}),el('td',{},p.end.how==='kept'?restOf(p)>0.004?b.bad?payTag(b):owedTag(dayEnd(p.due??termsDue(p.t,invoiceRule().terms))<NOW):docKey(b,p.k)[0]==='invoice'&&keptOf(p)?.low>0.004?el('span',{class:'rough-bk-pay is-refund',text:PAY.back}):paidTag.cloneNode(true):el('span',{class:'rough-bk-status is-finished',text:p.end.how==='void'?'無効':p.end.how==='undone'?'キャンセル料なしに変更':'差し替え'})),numCell(p.k==='receipt'&&p.page?.total||p.k.startsWith('month@')&&p.page?.subtotal||money(p.value+againOf(p))),numCell(restOf(p)>0.004?money(restOf(p)):'—'),el('td',{}))));
 if(monthAfter(b)&&!b.docs?.month&&!liveRc(b)&&b.status!=='cancelled')docRows.push(el('tr',{},el('td',{text:'請求書（1か月分）'}),el('td',{text:'毎月の請求日にまとめて作ります'}),el('td',{},el('span',{class:'rough-bk-status is-finished',text:'未作成'})),numCell(money(amount(b))),numCell(money(Math.max(0,left(b)))),el('td',{})));
 else if(!monthly(b)&&!b.docs?.invoice&&!liveRc(b)&&b.status!=='cancelled'&&s!=='done')docRows.push(el('tr',{},el('td',{text:'請求書・領収書'}),el('td',{text:'—'}),el('td',{},el('span',{class:'rough-bk-status is-finished',text:'未作成'})),numCell(money(amount(b))),numCell(money(Math.max(0,left(b)-owedExtra(b)))),el('td',{})));
 if(b.status!=='cancelled'&&s!=='done')for(const x of (b.extra||[]).filter(payFirst))docRows.push(el('tr',{},el('td',{},clipText('追加の料金（'+md(x.at)+'・作業の前に支払う）')),el('td',{text:'—'}),el('td',{},x.paid?el('span',{class:'rough-bk-status is-done',text:'支払い済み'}):el('span',{class:'rough-bk-status is-finished',text:!x.ok?STATE.offered:'未作成'})),numCell(money(x.add)),numCell(money(x.paid?0:x.add)),el('td',{})));
 const reminds=(b.mails||[]).filter(m=>['payment-remind','invoice-remind'].includes(m.type));
 const pays=tab==='pays'?payRows(b,r):[];
 const tipsHere=tab==='pays'?tipRows(b,r,USER,roleNow()==='company_admin'):[];
 const body=tab==='pays'?el('div',{class:'rough-bk-payrows'},lines([['受け取った日時'],['内容'],['受け取り方法'],['状態'],['メモ'],['金額',1],['',1]],[...(pays.length||tipsHere.length?pays:[emptyRow(7)]),...tipsHere]),
   tipOpen(b)?el('div',{class:'rough-bk-tipbar'},button('チップを記録',()=>tipDialog(b,USER,true,r),{class:'rough-side'})):null)
  :tab==='docs'?lines([['書類'],['送った日時'],['支払い'],['合計',1],['残り',1],['',1]],docRows.length?docRows:[emptyRow(6)])
  :lines([['送った日時'],['メール']],reminds.length?reminds.map(m=>el('tr',{},el('td',{text:fmt(m.t)}),el('td',{text:mailLabel(m.type)+mailState(m)}))):[emptyRow(2,b.noChase?'停止中':s==='done'&&mailOff(b,'invoice-remind')?OFF_WORD:'—')]);
 return el('section',{class:'rough-bk-part rough-bk-bill'},
  partHead(title,...acts),wait,cardFailLine(b),
  s==='unpaid'&&!dep&&asksAlone(b)&&!b.charging?payStats(b,label('金額',money(dueNow(b)))):el('div',{class:'rough-bk-stats'},label('支払いの時期',howPay(b)),dep?label('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))):null,label('受け取り済み',money(taken(b))),label('残り',restText(b)),b.refunded?label('返金済み',money(b.refunded)):null,ownBack(b)>0.004?label(PAY.owe,money(ownBack(b))):null,
   b.voided?label('無効にした請求',money(b.voided.sum)):null,cardOnFile(b.id)?label('保存したカード',tipText(cardName(cardOnFile(b.id)),'カード保存の同意日：'+fmt(cardOnFile(b.id).t)+'\n\n同意の文：\n'+cardOnFile(b.id).text)):null,b.charging?label('支払い','自動の引き落とし（結果を待っています）'):b.docs?.invoice&&!b.paid&&!b.bad&&ownBill(b)?label('支払いの期日',b.overdue?el('span',{class:'rough-bk-warn',text:md(invDue(b))+'（過ぎています）'}):md(invDue(b))):null,b.bad?label('貸し倒れ',money(b.bad.sum)):null),
  el('div',{class:'rough-bk-tabs',role:'tablist'},[['docs','書類'],['pays','受け取り'],['remind','催促']].map(([k,t])=>el('button',{type:'button',role:'tab','aria-selected':String(tab===k),class:tab===k?'is-on':'',onclick:()=>go(k)},t))),
  body);
}
// Jobber's industry card (chemical treatments for lawn care); ours records the special papers, shown only to
// vendors switched to 特殊な資格・提出書類.
function paperDialog(b,r){
 const name=el('input',{type:'text'}),day=el('input',{type:'date'}),who=el('select',{'aria-label':'記録した人'},people().map(n=>el('option',{value:n},n)));pickPerson(who,USER);
 day.value=bookingDay(b);
 const fName=field('書類の名前',name,600),fDay=field('日付',day,292),fWho=field('記録した人',who,292);
 roughDialog('新規追加',el('div',{class:'rough-form'},fName,el('div',{class:'root-setting-row'},fDay,fWho)),{saveLabel:'追加',tip:'役所などに出した書類を、記録として残します。\n\n① 書類の名前を入れます。\n② 日付と、記録した人を確かめます。\n③ 「追加」を押します。\n\nこの予約の「提出書類」に1行増えます。\n社内の記録だけで、どこにも送りません。',onSave(){
  fName.setError('');fDay.setError('');
  if(!name.value.trim()){fName.setError('書類の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  b.papers=[...(b.papers||[]),{name:name.value.trim(),t:companyNoon(day.value),who:who.value}];note(b,'提出書類（'+name.value.trim()+'）を記録しました');r();toast('受付番号 '+b.no+'：追加しました');}});
}
function paperCard(b,r){
 if(vendorSetting('special')!=='on')return null;
 const rows=(b.papers||[]).map(x=>el('tr',{},el('td',{},clipText(x.name)),el('td',{text:dayMd(x.t)}),el('td',{},whoNode(x.who))));
 return el('section',{class:'rough-bk-part'},partHead('提出書類',addButton('新規追加',()=>paperDialog(b,r))),
  lines([['書類'],['日付'],['記録した人']],rows.length?rows:[emptyRow(3)]));
}
// Jobber's notes on the right: internal notes for yourself or the team, newest first.
function notesCard(b,r,who=USER){
 // old: one of their own notes, to change its words (nobody changes another's; none is deleted here, as it is a record of the work).
 const write=(old=null)=>{const text=el('textarea',{rows:5}),f=field('メモ',text,600);text.value=old?.text||'';
  roughDialog(old?'社内メモを編集':'新規追加',el('div',{class:'rough-form'},f),{saveLabel:old?'保存':'追加',tip:'社内の人だけが見られます。\nお客様には見えません。',onSave(){
   f.setError('');const v=text.value.trim();if(!v){f.setError('メモを入れてください。');text.focus();return '入力を確認してください。';}
   if(old){if(v===old.text)return;b.notes=b.notes.map(x=>x===old?{...x,text:v,edited:later(b)}:x);wrote(b,'社内メモを直しました：「'+old.text+'」 → 「'+v+'」','fixed');}
   else b.notes=[{t:later(b),who,text:v},...(b.notes||[])];
   r();toast('受付番号 '+b.no+'：'+(old?'メモを保存しました':'追加しました'));}});};
 const list=b.notes||[];
 return el('section',{class:'rough-bk-notes'},partHead('メモ',list.length?addButton('新規追加',()=>write()):null),
  list.length?el('ol',{class:'rough-bk-notelist'},list.map(x=>el('li',{},el('p',{text:x.text}),el('div',{class:'rough-bk-noteby'},el('span',{text:x.who+'・'+fmt(x.t)+(x.edited?'（編集済み）':'')}),x.who===who?button(icon('edit'),()=>write(x),{class:'rough-icon-button','aria-label':'メモを編集',title:'編集'}):null))))
   :el('button',{type:'button',class:'rough-bk-noteempty',onclick:()=>write()},el('span',{class:'rough-bk-noteicon'},icon('file-alt')),'新規追加'));
}
// ---- 定期: the series every visit of one customer belongs to (Jobber's visits list, ServiceTitan's agreement) ----
// How a change reads: only what changes, from what to what.
const changeText=(s,c,unit=s.unit)=>[Math.abs(c.price-planPrice(s))>0.004?'1回の金額 '+money(planPrice(s))+' → '+money(c.price):null,c.unit!==unit?'請求 '+UNIT_NAMES[unit]+' → '+UNIT_NAMES[c.unit]:null].filter(Boolean).join('、');
const wayText=u=>{const r=recurringRule(),ahead=before()&&!deposit();
 return u==='month'?(ahead?'1か月ごとに、前の月にまとめてお支払い':'1か月ごとに、'+(r.billDay==='end'?'月末':'毎月'+r.billDay+'日')+'にまとめてお支払い'):ahead?'1回ごとに、ご予約の前にお支払い':'1回ごとに、作業の後にお支払い';};
// 1か月ごと: one row per month's money. 全額前払い asks the next month ahead; 後払い・一部入金 bill the work finished since the last bill.
// 1か月ごとの支払いの期日 (Jobber's payment terms, counted from the bill; 全額前払い is due on the month's first day, as rent).
// A bill made in this tab takes the customer's terms (x0 below); the samples' bills were made with the company's.
const monthDue=(b,k,t,terms=invoiceRule().terms)=>monthAhead(b)?Math.max(+new Date(k+'-01T00:00'),dayEnd(t)):termsDue(t,terms);
const monthOf=y=>monthAfter(y)?y.docs?.month?.key:y.at?planKey(y):null;
// The due date of the bill this booking is waiting on: its invoice's (a cancellation fee's too), or its month's bill
// (1か月ごと). null when nothing is owed on a bill yet, or it is paid or closed (貸し倒れ・請求書の取り消し). For reports' aging.
export const dueOf=b=>b?ownDue(b)??aheadOwed(b)[0]?.due??null:null;
const ownDue=b=>{if(b.bad||b.voided)return null;
 if(b.status==='cancelled')return feeOwed(b)?invDue(b):null;
 if(b.paid)return null;
 if(!ownBill(b)){const k=monthOf(b),x=k&&seriesOf(b).bills[k];return x&&!x.paid?x.due??monthDue(b,k,x.t):null;}
 return b.docs?.invoice?invDue(b):null;};
// The receipt that stands: not one of a fee taken back (予約を再開).
const liveRc=b=>!!b.docs?.receipt&&!b.docs.receipt.undone;
// 請求した金額 (Jobber's client balance counts the invoices issued, https://help.getjobber.com/en/articles/client-billing-history/):
// the whole price once a bill asks for it (an invoice, a receipt after the work, the month's bill, a cancellation fee, or
// a bill closed as 貸し倒れ・取り消し); before that, only the money already received for it (全額前払い or a deposit, made
// with its receipt), so a payment before the bill is not owed again and the rest is not owed until it is billed (後で請求する too: unbilled, only what was received until its invoice).
// What is asked before the work now, for 請求・入金管理: the deposit or the whole amount while the booking waits for it, then the
// added dates agreed to be paid ahead. 0 once it came.
export const askedFirst=b=>b.status==='cancelled'?0:statusOf(b)==='unpaid'?owedFirst(b):statusOf(b)==='fixed'?owedExtra(b):0;
// Whether money is asked before the work at all (全額前払い・一部入金).
export const asksFirst=b=>pre(b)||!!depOf(b);
export const billedOf=b=>b.status==='cancelled'||b.bad||b.voided||ownDue(b)!=null||(b.status==='done'&&(b.paid||ownBill(b)&&liveRc(b)&&!b.unbilled))||b.docs?.invoice?charge(b)
 :Math.min(charge(b),Math.max(0,round2(taken(b)-(b.refunded||0))));
// 未払い of one booking (Jobber: the client's balance; https://help.getjobber.com/en/articles/bad-debt/ leaves out the bad
// debt): what a bill sent still asks for, before or after its due date — the invoice after the work, the month's bill of
// 1か月ごと, an unpaid cancellation fee. Not billed yet (the rest after a deposit, work waiting for its month's bill) and
// closed (貸し倒れ・取り消し) are none. 予約一覧's 残り (left) is the same once the whole price is billed. 顧客名簿 (the
// customer's 未払い and its 取引明細書) and 集計レポート (未収金, the reports by mail, スキマくんAI) all read this.
// 全額前払い・1か月ごと: a month's bill asks for its visits not made yet too. That part stands with the 定期's latest visit
// (as planBack's money to give back does), so the bill's whole 残り is owed from the day it is sent.
const ownOwed=b=>b.bad||b.voided?0:Math.max(0,round2(left(b)-charge(b)+billedOf(b)));
export function aheadOwed(b){
 const s=seriesOf(b);if(!s||!(before()&&!deposit())||s.ended||seriesLast(s.id)!==b)return [];
 return Object.entries(s.bills||{}).map(([k,x])=>({k,t:x.t,due:x.due??monthDue(b,k,x.t),sum:round2(billRest(x)-seriesBookings(s.id).filter(y=>monthAhead(y)&&!y.paid&&y.status!=='cancelled'&&monthOf(y)===k).reduce((n,y)=>n+ownOwed(y),0))})).filter(x=>x.sum>0.004);
}
export const owedOf=b=>round2(ownOwed(b)+aheadOwed(b).reduce((n,x)=>n+x.sum,0));
// A month late or whose automatic payment failed marks its visits; 全額前払い holds them back until it is paid (no money, no visit).
function monthLate(s,k,flag){for(const y of seriesBookings(s.id).filter(y=>y.status!=='cancelled'&&!y.paid&&visitN(y)>1&&monthOf(y)===k)){y[flag]=true;if(monthAhead(y)&&y.status==='fixed')y.status='unpaid';}}
function monthSettled(s,k){const x=s.bills[k];if(x){x.overdue=false;x.failed=false;}for(const y of seriesBookings(s.id).filter(y=>visitN(y)>1&&monthOf(y)===k)){y.overdue=false;y.failed=false;if(monthAhead(y)&&y.status==='unpaid')y.status='fixed';}}
function monthRows(b){
 const s=seriesOf(b),ahead=before()&&!deposit(),price=planPrice(s),keys=Object.keys(s.bills).sort(),list=seriesBookings(s.id),first=list[0];
 const rows=keys.map(k=>{const x=s.bills[k];return {k,...x,due:x.due??monthDue(b,k,x.t),dates:datesIn(s,k),state:x.refunded||x.paid&&list.some(y=>monthOf(y)===k&&y.refunded>0.004)?'refund':x.paid?'paid':x.bad?'bad':monthPast(b,k,x)?'overdue':x.failed?'failed':'billed'};});
 // 全額前払い: until the first payment, the first month is what that payment asks.
 if(ahead&&!keys.length&&first?.at&&first.status!=='cancelled'){const f=firstMonth(first);rows.push({k:planKey(first),count:f.count,sum:f.sum,t:lastSent(first,'payment-link')??later(first),due:toldDue(first,'pay'),dates:datesIn(s,planKey(first),plannedAt(first)),state:'billed'});}
 // The month after the last one asked (none is skipped, even when its day has passed).
 // With no bill yet and the first visit cancelled, the months start at the first visit there is to pay for.
 const lone=!rows.length&&first?.status==='cancelled',live=lone?list.find(x=>x.at&&x.status!=='cancelled'):null,from0=lone?(live?+new Date(plannedAt(live)):nextVisit(s)):null;
 let k=rows.length?nextKey(rows.at(-1).k):from0?(ahead?keyOf(from0):billKeyAt(s,from0)):keyOf(first&&plannedAt(first)||NOW);while(s.noBill?.includes(k))k=nextKey(k);
 // Its visits: those made on 1か月ごと and not billed yet (with what is still owed on them, so a 一部入金 is taken off),
 // and those still to come at 1回の金額.
 // 後払い・一部入金: the visits before the bill's time (billKeyAt); 全額前払い: the month's dates.
 const into=t=>ahead?keyOf(t)===k:billKeyAt(s,t)===k,from=nextVisit(s),end=ahead?null:billDate(k);
 const have=list.filter(x=>x.at&&x.status!=='cancelled'&&unitOf(x)==='month'&&!x.docs?.month&&(into(+new Date(ahead?plannedAt(x):x.at))||!ahead&&x.status==='done'&&!x.paid&&keyOf(x.at)<k));
 const coming=!from?[]:ahead?datesIn(s,k).filter(t=>t>=from):scheduleTo(s,plannedAt(list[0]),keyOf(end)).filter(t=>t>=from&&t<end);
 // An ended 定期 still bills the work finished and not billed yet (Jobber: "requires invoicing"), and asks nothing more.
 // A month with no visits is asked only while the 定期 goes on with no end day (not yet started, say): past the end day
 // nothing more is made or asked.
 // That first month is asked when its visit is made (the day of the visit cancelled before it), if its pay day has passed by then.
 const asked=ahead&&lone&&first.at?Math.max(billDate(k),+new Date(plannedAt(first))):billDate(k);
 if(have.length+coming.length||!s.ended&&!s.until)rows.push({k,count:have.length+coming.length,sum:round2(have.reduce((n,x)=>n+left(x),0)+coming.length*price),t:asked,dates:[...have.map(x=>+new Date(x.at)),...coming],due:monthDue(b,k,asked),state:'later'});
 return rows;
}
const MONTH_STATE={bad:[PAY.bad,'grey'],paid:[PAY.paid,'green'],billed:[PAY.open,'grey'],later:['未作成','grey'],refund:[PAY.back,'grey'],overdue:[PAY.late,'red'],failed:['引き落とし失敗','red']};
// The server's side of a 定期, for following it in the sample: the customer's answer to a change, and the month's money.
function seriesSteps(b,step){
 const s=seriesOf(b),c=s.change;
 // The customer can answer only once the change's mail has gone out (it waits 10 minutes on the visit it was made from).
 if(c&&!BOOKINGS.find(x=>x.no===c.no)?.pending){
  step('お客様が定期の変更に「はい」を押す',()=>{const text=changeText(s,c);s.price=c.price;s.unit=c.unit;s.change=null;note(b,'お客様が定期の内容の変更（'+text+'）に「はい」を押しました。次の予約から変わります','','plan');});
  step('定期の変更の返事の期日を過ぎる',()=>{s.change=null;note(b,'お客様の返事がなかったため、定期は今の内容のまま続きます','warn','plan');});
 }
 const first=seriesBookings(s.id)[0];
 if(!first?.at||['pick','offered'].includes(statusOf(first)))return;
 if(!s.ended)step('お客様が定期をやめる（メールの「定期をやめる」から）',()=>customerEnds(b));
 // 定期の終わり: once its day has passed and no visit is left to make, the 定期 ends as 定期を終える with the visits kept.
 if(s.until&&!s.ended&&!nextVisit(s))step(md(untilOf(s))+'を過ぎる（定期の終わりの日）',()=>{const last=seriesBookings(s.id).filter(x=>x.at&&x.status!=='cancelled').at(-1);
  s.ended={t:untilOf(s),no:(last||b).no,off:[],until:true};s.change=null;note(b,'定期の終わりの日（'+md(untilOf(s))+'）を過ぎたため、定期を終えました','','plan');});
 // The server makes the next visit once the latest one's time has passed (shown on that latest visit).
 const latest=seriesBookings(s.id).filter(x=>x.cancelBy!=='business').at(-1);
 if(!s.ended&&latest===b&&b.at&&nextVisit(s))step(fmt(Math.min(+new Date(b.at),+new Date(plannedAt(b))))+'を過ぎる（次の予約を作る）',()=>{const x=makeNextVisit(s);if(x)note(b,'定期の次の予約（受付番号 '+x.no+'・'+when(x.at)+'）を作りました','','plan');});
 const ahead=before()&&!deposit(),row=monthRows(b).find(x=>x.state==='later'&&x.count>0),open=Object.entries(s.bills).find(([,x])=>!x.paid&&!x.bad);
 // 全額前払い・1か月ごと: from the month after the first payment, each month is taken ahead on the pay day.
 if(ahead&&s.unit==='month'&&(Object.keys(s.bills).length||first.status==='cancelled')&&row&&!open)step(md(row.t)+'になる（'+monthName(row.k)+(s.auto?'分を自動で引き落とす':'分の決済の案内を送る')+'）',()=>{
  s.bills[row.k]={t:row.t,count:row.count,sum:row.sum,items:planItems(s),paid:null,how:'',due:monthDue(b,row.k,row.t)};
  if(s.auto){note(b,'定期の'+monthName(row.k)+'分（'+money(row.sum)+'）を、自動の引き落としで受け取りました','paid','pay');billTake(s,row.k,row.t,'自動の引き落とし',row.sum);monthReceipt(b,row.k,row.t,[b]);}
  else logWith(b,row.t,'month-pay',[],{'請求の月':monthName(row.k),'予約の回数':row.count+'回','決済の金額':money(row.sum),'支払いの期日':mday(monthDue(b,row.k,row.t))});});
 // Jobber tries an automatic payment once, tells the business and leaves the invoice unpaid; the client pays another way.
 if(ahead&&s.unit==='month'&&s.auto&&(Object.keys(s.bills).length||first.status==='cancelled')&&row&&!open)step(md(row.t)+'になる（'+monthName(row.k)+'分の自動の引き落としに失敗する）',()=>{
  s.bills[row.k]={t:row.t,count:row.count,sum:row.sum,items:planItems(s),paid:null,how:'',failed:true,due:monthDue(b,row.k,row.t)};monthLate(s,row.k,'failed');
  note(b,'定期の'+monthName(row.k)+'分（'+money(row.sum)+'）の自動の引き落としに失敗しました。お客様に決済リンクを送りました','warn','pay');
  logWith(b,row.t,'month-fail',[],{'請求の月':monthName(row.k),'予約の回数':row.count+'回','決済の金額':money(row.sum)});});
 // The bill takes the visits finished by then; a visit finished later goes on the next month's bill.
 // Only visits on 1か月ごと: one made on 1回ごと before a change keeps its own invoice.
 const done=seriesBookings(s.id).filter(x=>x.status==='done'&&!x.paid&&unitOf(x)==='month'&&!x.docs?.month&&!x.docs?.invoice&&!liveRc(x)&&(!row||+new Date(x.at)<row.t));
 // 自動の引き落とし: the month's bill is charged on its day and a receipt goes (Jobber: Last day of the month); one try, and a
 // failed one leaves the bill unpaid with a link to pay.
 const autoBill=autoOffer()&&s.auto,bill=fail=>{
  carryCredit(done);const sum=round2(done.reduce((n,x)=>n+left(x),0)),x0={t:row.t,count:done.length,sum,paid:null,how:'',due:monthDue(b,row.k,row.t,termsOf(b)),terms:termsOf(b)},vals={'請求の月':monthName(row.k),'予約の回数':done.length+'回','請求金額':money(sum),'決済の金額':money(sum)};
  s.bills[row.k]=x0;for(const x of done)x.docs={...x.docs,month:issue(row.t,row.k)};
  if(!autoBill){for(const x of done)logWith(x,row.t,'month-bill',['month'],vals);return;}
  if(fail){x0.failed=true;for(const x of done)logWith(x,row.t,'month-fail',['month'],vals);note(b,'定期の'+monthName(row.k)+'分（'+money(sum)+'）の自動の引き落としに失敗しました。お客様に請求書と決済リンクを送りました','warn','take');return;}
  billTake(s,row.k,row.t,'自動の引き落とし',sum);
  note(b,'定期の'+monthName(row.k)+'分（'+money(sum)+'）を、自動の引き落としで受け取りました','paid','take');monthReceipt(b,row.k,row.t,done);};
 // Nothing to ask that month (the 一部入金 held covers it): no bill is made, and what is left of it goes on to the next one. When
 // the 定期 has ended there is no next one: the visits are settled, each with its receipt.
 const net=round2(done.reduce((n,x)=>n+left(x),0)),lastOne=s.ended&&!seriesBookings(s.id).some(x=>x.at&&!['done','cancelled'].includes(x.status));
 if(row&&!open&&!ahead&&done.length&&net<=0.004)step(md(row.t)+'になる（'+monthName(row.k)+'分は、請求するお金がない）',()=>{
  if(lastOne){carryCredit(done);for(const x of done){x.paid=true;sendReceipt(x);}return;}
  s.noBill=[...(s.noBill||[]),row.k];note(b,monthName(row.k)+'分は、先に受け取ったお金の方が多いため、請求書を作りませんでした。余りは、次の請求から引きます','','plan');});
 else if(row&&!open&&!ahead&&done.length){step(md(row.t)+'になる（'+monthName(row.k)+(autoBill?'分をまとめて請求し、自動で引き落とす':'分をまとめて請求する')+'）',()=>bill(false));
  if(autoBill)step(md(row.t)+'になる（'+monthName(row.k)+'分の自動の引き落としに失敗する）',()=>bill(true));}
 if(open&&!open[1].bad){const [k,x]=open,pay=auto=>{const t=later(b),sum=billRest(x),to=billTake(s,k,t,'決済リンク',sum);if(auto){agree(s,b,t);note(b,'お客様が、今後は自動で支払うことを選びました','','plan');}
  if(ahead){note(b,'お客様が定期の'+monthName(k)+'分（'+money(sum)+'）を決済しました','paid','pay');monthReceipt(b,k,t,[b]);return;}
  for(const y of to){note(y,'お客様が'+monthName(k)+'分の請求（'+money(sum)+'）を、まとめて支払いました','paid','take');}
  monthReceipt(b,k,t,to);};
  if(!ahead&&autoOffer()&&!s.auto)step('お客様が'+monthName(k)+'分をまとめて支払う（今後は自動で支払う）',()=>pay(true));
  step('お客様が'+monthName(k)+'分を'+(ahead?'決済する':'まとめて支払う'),()=>pay(false));
  // Past the due date: Jobber's overdue follow-ups, a set number of days after it (two at most), until it is paid.
  x.due??=monthDue(b,k,x.t);const days=recurringRule().chase,n=x.chased||0,remind=i=>{x.chased=i+1;logWith(b,x.due+days[i]*864e5,'month-remind',[],{'請求の月':monthName(k),'支払いの金額':money(billRest(x)),'支払いの期日':mday(x.due)});};
  if(x.due&&!monthPast(b,k,x))step(md(x.due)+'の期日を過ぎる（'+monthName(k)+'分の支払いがない）',()=>{x.overdue=true;monthLate(s,k,'overdue');
   note(b,monthName(k)+'分の支払いの期日（'+md(x.due)+'）を過ぎました'+(days.length?'。'+md(x.due+days[0]*864e5)+'の催促のメール'+(mailOff(b,'month-remind')?'は、お客様の自動メールの設定で送りませんでした':'を送りました'):''),'warn',ahead?'pay':'take');if(days.length)remind(0);});
  else if(monthPast(b,k,x)&&n<days.length)step(md(x.due+days[n]*864e5)+'になる（'+(n+1)+'回目の催促'+sendWord(b,'month-remind')+'）',()=>{note(b,monthName(k)+'分の'+(n+1)+'回目の催促のメール'+(mailOff(b,'month-remind')?'は、お客様の自動メールの設定で送りませんでした':'を送りました'),'warn',ahead?'pay':'take');remind(n);});}
}
// 頻度・日時を変更 (Jobber「Edit All Visits」→「Update Incomplete Visits」): how often, the weekday and the time, from the first
// visit of the new schedule. The visits made and not come yet move to it in order, keeping their 受付番号 and money (Jobber
// makes them again); done ones stay. The customer is told, not asked (Jobber asks no approval). 全額前払い・1か月ごと: a month
// already paid keeps its visits, so the change starts in the first month not paid (Housecall Pro: a running plan's billing stays).
const localAt=t=>{const d=new Date(t);return keyDay(t)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
const planText=(every,t)=>everyText({every})+'（'+WEEK[new Date(t).getDay()]+'曜 '+hm(t)+'）';
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return +d;};
const planStarted=s=>{const first=seriesBookings(s.id)[0];return !!first?.at&&!['pick','offered'].includes(statusOf(first));};
// The first day a schedule can change: tomorrow, or the first month not paid yet (全額前払い・1か月ごと).
function planCut(b){
 const s=seriesOf(b);let cut=day0(stepDays(later(b),1)),paidTo='';
 if(monthAhead(b)){let k=keyOf(cut);while(s.bills[k]?.paid){paidTo=k;k=nextKey(k);}cut=Math.max(cut,+new Date(k+'-01T00:00'));}
 return {cut,paidTo};
}
const untilText=v=>v?ymdText(v)+'まで':'なし（続けます）',endWord=v=>v?untilText(v):'決めていない（続ける）',ymdText=v=>{const [y,m,d]=v.split('-').map(Number);return y+'年'+m+'月'+d+'日';};
// Past the end day no visit is made, so the first one after the change is not said then (its line is left out).
const planVals=(s,ref,every,a,moving,d,until=s.until)=>({'定期の終わり':untilText(until),'変更前の予定':planText(s.every,ref),'変更後の予定':a?planText(every,a):'（選んだ予定）','変更後の最初の予約日時':!a?'（選んだ日時）':until&&a>dayEnd(+new Date(until+'T00:00'))?null:when(a),
 '日時を変更した予約':(a&&moving.map((x,i)=>moves(x,d[i])?when(x.at)+' → '+when(d[i])+'（受付番号 '+x.no+'）':'').filter(Boolean).join('\n'))||'ありません'});
// A visit whose time stays the same (only the end day changed, say) is left as it is, its assignment too.
const moves=(x,t)=>+new Date(x.at)!==+t;
// Move the visits to the new schedule (from a, every days), the old one kept up to cut; the customer is told.
function applyPlan(b,r,{cut,a,every,moving,d,v,until},text){
 const s=seriesOf(b),mark=hold(b),was=s.every;mark.others=moving.filter(y=>y!==b).map(y=>[y,snapOf(y)]);
 if(until!==undefined){if(until!==(s.until||null))note(b,'定期の終わりを「'+endWord(until)+'」にしました','','plan');s.until=until;}
 const drop=(s.moves||[]).filter(m=>m.from>=cut);s.moves=[...(s.moves||[]).filter(m=>m.from<cut),{cut,from:a,every,was:drop[0]?.was??was}];s.every=every;
 const stay=every===was&&!!moving[0]&&a===+new Date(plannedAt(moving[0]));
 moving.forEach((x,i)=>{if(!stay)x.planAt=undefined;x.service=x.service.replace('（'+everyText({every:was})+'）','（'+everyText({every})+'）');if(!moves(x,d[i]))return;const old=x.at;x.at=localAt(d[i]);
  note(x,'定期の予定の変更で、予約日時を '+when(old)+' から '+when(x.at)+' に変更しました','','plan');
  fitAssign(x,'plan');});
 if(v['変更前の予定']!==v['変更後の予定'])note(b,'定期の予定を「'+v['変更前の予定']+'」から「'+v['変更後の予定']+'」に変更しました','','plan');
 logWith(b,later(b),'plan-schedule',[],v);r();offerUndo(mark,r,'受付番号 '+b.no+'：'+text);
}
function changeSchedule(b,r){
 const s=seriesOf(b),{cut,paidTo}=planCut(b);
 const moving=seriesBookings(s.id).filter(x=>x.at&&!['done','cancelled'].includes(x.status)&&+new Date(x.at)>=cut);
 // The end day can be any day from the last visit made on (Jobber), a day in a month paid ahead too: that month's visits
 // after it are given back as 行わない予約の分 (unusedOf). Visits moved by this change count at their new times.
 const kept=Math.max(day0(stepDays(later(b),1)),...seriesBookings(s.id).filter(x=>x.at&&x.status!=='cancelled'&&!moving.includes(x)).map(x=>+new Date(x.at)));
 // The next visit on the schedule from the cut (全額前払い・1か月ごと: the first one in a month not paid yet, as 定期を再開 does),
 // so a change of the end day alone keeps the schedule as it is. Counted without the end day, which this dialog may move.
 let ref=moving[0]?+new Date(plannedAt(moving[0])):nextVisit({...s,until:null});if(ref!=null)while(ref<cut)ref=stepDays(ref,s.every);
 const every=sw(el('select',{'aria-label':'頻度'},[7,14,28].map(n=>el('option',{value:String(n)},everyText({every:n})))));every.value=String(s.every);
 const date=el('input',{type:'date',min:keyDay(cut),value:keyDay(ref)}),time=el('input',{type:'time',step:'300',value:localAt(ref).slice(11)});
 const fe=field('頻度',every,292),fd=field('最初の予約日',date,292,null,'この日から、新しい予定になります。\n曜日も、この日に合わせます。'+(paidTo?'\n'+monthName(paidTo)+'分まで支払い済みなので、'+md(cut)+'から変えられます。':'')),ft=field('時刻',time,292);
 // The end day: none (Jobber: Never), or a date; past it the server makes no more visits.
 const endWay=sw(el('select',{'aria-label':'定期の終わり'},el('option',{value:''},'決めていない'),el('option',{value:'date'},'日付で終わる'))),endDay=el('input',{type:'date',min:keyDay(Math.max(kept,...moving.map(x=>+new Date(x.at))))});
 endWay.value=s.until?'date':'';endDay.value=s.until||'';const fw=field('定期の終わり',endWay,292,null,'・決めていない：終えるまで、次の予約を作り続けます。\n・日付で終わる：その日より後の予約は作りません。\n\n作ってある予約は、そのまま残ります。'),fu=field('終わりの日',endDay,292),gap=el('div',{class:'root-setting-field',style:'--field-width:292px','aria-hidden':'true'});
 const until=()=>endWay.value==='date'&&endDay.value?endDay.value:null;
 const anchor=()=>date.value&&time.value?+new Date(date.value+'T'+time.value):null,n=()=>Number(every.value);
 // The same schedule (only its end changed): a visit moved on its own stays where it was put.
 const dates=()=>moving[0]&&anchor()===+new Date(plannedAt(moving[0]))&&n()===s.every?moving.map(x=>+new Date(x.at)):moving.map((x,i)=>stepDays(anchor(),i*n()));
 const vals=()=>{const a=anchor();return planVals(s,ref,n(),a,moving,a?dates():[],until());};
 const moved=el('div'),preview=mailPeek(),nextPlan=el('p',{class:'rough-bk-nowdate'});
 const sync=()=>{fd.setError('');ft.setError('');fu.setError('');fu.hidden=endWay.value!=='date';gap.hidden=!fu.hidden;const a=anchor(),d=a?dates():[];nextPlan.textContent='変更後の予定：'+(a?planText(n(),a)+'・終わり：'+endWord(until()):'—');
  const shown=moving.map((x,i)=>[x,d[i]]).filter(([x,t])=>!a||moves(x,t));
  moved.replaceChildren(shown.length?lines([['受付番号'],['今の予約日時'],['変更後の予約日時']],shown.map(([x,t])=>el('tr',{},el('td',{text:x.no}),el('td',{},listWhen(x.at)),el('td',{},a?listWhen(localAt(t)):'—')))):el('p',{class:'rough-bk-later',text:'—'}));
  preview.put(mailWith(b,'plan-schedule',[],baseOf(b),{...values(b),...vals()}));};
 for(const x of [every,date,time,endWay,endDay])x.addEventListener(x===every||x===endWay?'change':'input',sync);sync();
 roughDialog('頻度・日時を変更',mailForm(el('p',{class:'rough-bk-nowdate',text:'今の予定：'+planText(s.every,ref)+'・終わり：'+endWord(s.until)}),nextPlan,halfRow(fe),el('div',{class:'root-setting-row'},fd,ft),el('div',{class:'root-setting-row'},fw,fu,gap),
  el('h3',{text:'日時が変わる予約'}),moved),{width:640,left:preview.see,saveLabel:'変更',tip:'今の予定は、'+planText(s.every,ref)+'です。\n\n① 頻度・最初の予約日・時刻を選びます。\n② 終わりの日がある時は、日付を入れます。\n③ 「日時が変わる予約」を確かめて、「変更」を押します。\n\nこれからの予約が、新しい日時に移ります。\n作業が済んだ予約と、受け取ったお金は変わりません。\nお客様に、メールが届きます。返事は待ちません。\n届く文は、「メールを表示」で見られます。\n\n'+WAIT_LINE,async onSave(){
  const a=anchor();
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  if(!a){(date.value?time:date).focus();return '入力を確認してください。';}
  if(a<cut){fd.setError(md(cut)+'以降の日付にしてください。');date.focus();return '入力を確認してください。';}
  const d=dates(),u=until(),last=Math.max(kept,...d);
  if(endWay.value==='date'&&!endDay.value){fu.setError('日付を入力してください。');endDay.focus();return '入力を確認してください。';}
  // Visits made stay (Jobber keeps the visits before the end): the end cannot come before the last one made.
  if(u&&dayEnd(+new Date(u+'T00:00'))<last){fu.setError(md(last)+'以降の日付にしてください。\n先の予約を取り消す時は、「定期を終える」を使います。');endDay.focus();return '入力を確認してください。';}
  if(n()===s.every&&(moving.length?moving.every((x,i)=>+new Date(x.at)===d[i]):a===ref)&&u===(s.until||null)){fd.setError('変更がありません。');date.focus();return '入力を確認してください。';}
  const to=moving.length?moving.map((x,i)=>[x,d[i]]).filter(([x,t])=>moves(x,t)):a===ref?[]:[[b,a]];
  if(!await askTimes(to,'頻度・日時を変更','このまま変更しますか？'))return false;
  applyPlan(b,r,{cut,a,every:n(),moving,d,v:vals(),until:u},'定期の頻度・日時を変更しました');}});
}
// 定期を再開 (Jobber「仕事を再開」, then the schedule is set again with Edit All Visits): an ended 定期 goes on from the date
// chosen, at the frequency chosen, and the server makes the visits from there. Visits taken off when it ended stay off (Jobber
// does not say they come back). The customer is told, as when it ended, and nothing is asked. The old schedule stops after the
// last visit kept; 全額前払い・1か月ごと starts in a month not paid yet, as 頻度・日時を変更 does.
function reopenPlan(b,r){
 const s=seriesOf(b),last=seriesBookings(s.id).filter(x=>x.at&&x.cancelBy!=='business').at(-1),stop=last?+new Date(last.at)+1:0;
 const cut=Math.max(planCut(b).cut,last?day0(stepDays(last.at,1)):0),{paidTo}=planCut(b);
 let ref=last?stepDays(last.at,s.every):cut;while(ref<cut)ref=stepDays(ref,s.every);
 const every=sw(el('select',{'aria-label':'頻度'},[7,14,28].map(n=>el('option',{value:String(n)},everyText({every:n})))));every.value=String(s.every);
 const date=el('input',{type:'date',min:keyDay(cut),value:keyDay(ref)}),time=el('input',{type:'time',step:'300',value:localAt(ref).slice(11)});
 const fe=field('頻度',every,292),fd=field('再開後の最初の予約日',date,292,null,'この日から、定期を再開します。\n曜日も、この日に合わせます。'+(paidTo?'\n'+monthName(paidTo)+'分まで支払い済みなので、'+md(cut)+'から選べます。':'')),ft=field('時刻',time,292);
 const anchor=()=>date.value&&time.value?+new Date(date.value+'T'+time.value):null,n=()=>Number(every.value);
 const vals=()=>{const a=anchor();return {'再開後の予定':a?planText(n(),a):'（選んだ予定）','再開後の最初の予約日時':a?when(a):'（選んだ日時）'};};
 const preview=mailPeek(),sync=()=>{fd.setError('');ft.setError('');preview.put(mailWith(b,'plan-reopen',[],baseOf(b),{...values(b),...vals()}));};
 for(const x of [every,date,time])x.addEventListener(x===every?'change':'input',sync);sync();
 roughDialog('定期を再開',mailForm(el('p',{class:'rough-bk-nowdate',text:'終えた日：'+md(s.ended.t)+(last?'（最後の予約 '+when(last.at)+'）':'')}),fe,fd,ft),{width:334,left:preview.see,saveLabel:'再開',tip:'今は、定期を終えています。\n\n① 頻度と、再開後の最初の予約日を選びます。\n② 「再開」を押します。\n\nその日から、次の予約が自動で作られます。\n終えた時に取り消した予約は、戻りません。\nお客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。\n\n'+WAIT_LINE,async onSave(){
  const a=anchor();
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  if(!a){(date.value?time:date).focus();return '入力を確認してください。';}
  if(a<cut){fd.setError(md(cut)+'以降の日付にしてください。');date.focus();return '入力を確認してください。';}
  if(!await askTimes([[b,a]],'定期を再開','このまま再開しますか？'))return false;
  const mark=hold(b),v=vals();
  // What was paid ahead for visits taken off by the end stays to be given back (unusedOf) once the 定期 goes on.
  for(const k of Object.keys(s.bills||{})){const lost=unusedOf(s,k);if(lost>0.004)s.bills[k].lost=round2(lost+(s.bills[k].refunded||0));}
  s.ended=null;s.change=null;s.until=null;
  s.moves=[...(s.moves||[]).filter(m=>m.from<stop),{cut:stop,from:a,every:n(),was:s.every}];s.every=n();
  note(b,'定期を再開しました（'+v['再開後の予定']+'、最初の予約 '+v['再開後の最初の予約日時']+'）','','plan');
  logWith(b,later(b),'plan-reopen',[],v);r();offerUndo(mark,r,'受付番号 '+b.no+'：定期を再開しました');}});
}
// この回をスキップ (Jobber: one visit of a recurring job is deleted, only that one, and Jobber asks to tell the client): the
// visit is taken off as お休み and the 定期 goes on; the server makes the next one as usual. Money taken for it is not given
// back on its own (as with 定期を終える): its own 返金 does it. The first visit starts the 定期 (its payment, 一部入金), so
// it moves with 日時を変更 instead.
const canSkip=b=>{const s=seriesOf(b);return !!s&&!s.ended&&visitN(b)>1&&planStarted(s)&&['offered','unpaid','fixed'].includes(statusOf(b))&&b.status!=='cancelled';};
function skipVisit(b,r){
 const watch=moneyWatch(b,r);
 const s=seriesOf(b),after=seriesBookings(s.id).find(x=>x.n>b.n&&x.at&&x.status!=='cancelled'),next=after?+new Date(after.at):stepDays(b.at,s.every),held=refundable(b);
 const vals={'次回の予約日時':when(next)};
 roughDialog('この回をスキップ',mailForm(el('p',{class:'rough-bk-nowdate'},el('strong',{text:when(b.at)+'　'+b.name+' 様'})),
  el('div',{class:'rough-doc-totals rough-cancel-sum'},[['次の予約',when(next)],...(held>0.004?[['返金が必要な金額',money(held)]]:[])].map(([k,v])=>el('div',{},el('span',{text:k}),el('span',{text:v}))))),
  {width:334,left:mailPeek(mailWith(b,'visit-skip',[],baseOf(b),{...values(b),...vals},false)).see,cancelLabel:'閉じる',drop:true,saveLabel:'スキップ',tip:'定期の、この回だけを休みにします。\n\n① スキップする予約と、次の予約を確かめます。\n② 「スキップ」を押し、「はい」を押します。\n\n次の回からは、いつもどおり続きます。\nお客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。'+(held>0.004?'\n\n受け取った'+money(held)+'は、自動では返金されません。\nこの後に、この予約の「返金」から返します。':'')+'\n\n'+WAIT_LINE,async onSave(){
  if(watch.moved())return watch.tell();
  if(!await confirmPopup('この回をスキップ',['この回をスキップしますか？',when(b.at)+'（受付番号 '+b.no+'）',...leavingText(b,''),'お客様に、お休みのお知らせのメールが届きます。']))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b);Object.assign(b,{status:'cancelled',cancelBy:'skip',cancelAt:later(b),seen:true,overdue:false,failed:false,late:false});
  note(b,'定期のこの回をスキップしました','','plan');squareMonth(b,'この回をスキップしたため',later(b));logWith(b,later(b),'visit-skip',[],vals);r();offerUndo(mark,r,'受付番号 '+b.no+'：この回をスキップしました');}});
}
// 1回目の日時を確定する前は、請求だけをそのまま変えられる（金額は見積書のとおり）。その後は、お客様の「はい」の後に作る予約から変わる。
function changePlan(b,r){
 const s=seriesOf(b),first=visitN(b)===1&&statusOf(b)==='pick',nowPrice=planPrice(s),nowUnit=s.unit||unitOf(b);
 if(s.change){toast('お客様の返事を待っている変更があります。返事の後に変えられます。');return;}
 const price=el('input',{type:'number',min:'0.01',step:'0.01'});price.value=String(nowPrice);
 const unit=sw(el('select',{'aria-label':'請求'},Object.entries(UNIT_NAMES).map(([v,t])=>el('option',{value:v},t))));unit.value=nowUnit;
 const unitTip='・1回ごと：'+wayText('visit')+'。\n・1か月ごと：'+wayText('month')+'。';
 const fp=field('1回の金額（$'+inGst('・GST込み')+'）',price,292,null,'定期の1回分の金額です。\n今は、'+money(nowPrice)+'です。'),fu=field('請求',unit,292,null,unitTip);
 if(first){roughDialog('定期の請求を変更',mailForm(fu),{width:334,saveLabel:'保存',tip:'① 1回ごとか、1か月ごとかを選びます。\n② 「保存」を押します。\n\n1回目の日時を確定する前なので、すぐに変わります。\nお客様へのメールは送りません。\n\n1回の金額は、見積書で変えます。',onSave(){
  fu.setError('');if(unit.value===nowUnit){fu.setError('変更がありません。');unit.focus();return '入力を確認してください。';}
  s.unit=unit.value;note(b,'定期の請求を「'+UNIT_NAMES[unit.value]+'」にしました','','plan');r();toast('受付番号 '+b.no+'：定期の請求を保存しました');}});return;}
 const vals=()=>({'変更前の金額':money(nowPrice),'変更後の金額':money(Number(price.value)>0?round2(Number(price.value)):0),'変更後のお支払い':wayText(unit.value),'変更の時期':'お返事の後の、次のご予約から'});
 const preview=mailPeek(),sync=()=>{fp.setError('');preview.put(mailWith(b,'plan-change',[],{...baseOf(b),offered:new Date(later(b)+MAIL_WAIT)},{...values(b),...vals()}));};
 price.addEventListener('input',sync);unit.addEventListener('change',sync);sync();
 roughDialog('金額・請求を変更',mailForm(fp,fu),{width:334,left:preview.see,saveLabel:'送る',tip:'今は、1回'+money(nowPrice)+'・'+UNIT_NAMES[nowUnit]+'の請求です。\n\n① 新しい金額か、請求の仕方を入れます。\n② 「送る」を押します。\n\nお客様に、メールが届きます。\n届く文は、「メールを表示」で見られます。\nお客様が「はい」を押すと、その後に作る予約から変わります。\n返事がない間は、今のまま続きます。\n\n'+WAIT_LINE,onSave(){
  const v=round2(Number(price.value));
  if(!price.value||!(v>0)){fp.setError('金額を入力してください。');price.focus();return '入力を確認してください。';}
  if(Math.abs(v-nowPrice)<0.005&&unit.value===nowUnit){fp.setError('変更がありません。');price.focus();return '入力を確認してください。';}
  const mark=hold(b),t=later(b),c={price:v,unit:unit.value,t,no:b.no},text=changeText(s,c,nowUnit);s.change=c;
  logWith(b,t,'plan-change',[],vals());note(b,'定期の内容の変更（'+text+'）を、お客様に確認しました','','plan','定期の内容の変更（'+text+'）を、お客様に確認します');r();offerUndo(mark,r,'受付番号 '+b.no+'：定期の内容の変更を、お客様に確認します');}});
}
// The visits taken off, as the mail of the end says them, with the money to be given back for them and for months paid ahead: it is
// given back by hand (返金), and that has its own mail.
const offText=(s,off,t)=>{const back=round2(off.reduce((n,y)=>n+Math.max(0,refundable(y)),0)+Object.keys(s.bills).reduce((n,k)=>n+unusedOf(s,k,t),0));
 return (off.length?(off.length>1?'\n':'')+off.map(x=>when(x.at)+'（受付番号 '+x.no+'）').join('\n'):'ありません')+(back>0.004?'\nご返金の金額：'+money(back)+'\nご返金の手続きが済みましたら、あらためてお知らせします。':'');};
// 定期を終える (Jobber「仕事を閉じる」): the server makes no more visits. The visits not done yet are kept, or taken off as
// Jobber's two choices do (「過去の訪問は完了にして先の訪問を消す」「完了していない訪問を全部消す」). Kept is Jobber's end date
// on the schedule. A visit whose day has come is kept to be finished as usual (作業を完了), so its money goes the usual way.
function endPlan(b,r){
 const s=seriesOf(b),t=later(b),today=keyDay(t),list=seriesBookings(s.id),open=list.filter(x=>x.at&&!['done','cancelled'].includes(x.status)),ahead=open.filter(x=>keyDay(x.at)>today);
 const ways=[['keep','予約を残す（この後の予約は作らない）',[]],...(ahead.length&&ahead.length<open.length?[['ahead','予約日時が来た予約は残し、先の予約（'+ahead.length+'件）を取り消す',ahead]]:[]),...(open.length?[['all','作業が済んでいない予約（'+open.length+'件）を、全部取り消す',open]]:[])];
 const watch=moneyWatch(b,r,{also:open.filter(y=>y!==b)});
 const way=el('select',{'aria-label':'作業が済んでいない予約'},ways.map(([v,text])=>el('option',{value:v},text)));
 const off=()=>ways.find(([v])=>v===way.value)?.[2]||[],last=()=>list.filter(x=>x.at&&x.status!=='cancelled'&&!off().includes(x)).at(-1);
 const vals=()=>({'最後の予約日時':last()?when(last().at):'ありません','取り消した予約':offText(s,off(),t)});
 const gone=el('div'),preview=mailPeek();
 const sync=()=>{const x=off(),got=round2(x.reduce((n,y)=>n+refundable(y),0)),rest=Object.keys(s.bills).map(k=>[k,unusedOf(s,k,t)]).filter(([,v])=>v>0.004);
  gone.replaceChildren(x.length?lines([['取り消す予約'],['受付番号'],['受け取った金額',1]],x.map(y=>el('tr',{},el('td',{},listWhen(y.at)),el('td',{text:y.no}),numCell(money(refundable(y)))))):el('p',{class:'root-setting-help',text:'—'}),
   ...(got>0.004?[el('div',{class:'rough-bk-stats'},label('返金が必要な金額',money(got)))]:[]),
   ...(rest.length?[el('div',{class:'rough-bk-stats'},...rest.map(([k,v])=>label('返金が必要な金額（'+monthName(k)+'分）',money(v))))]:[]));
  preview.put(mailWith(b,'plan-end',[],baseOf(b),{...values(b),...vals()}));};
 way.addEventListener('change',sync);sync();
 roughDialog('定期を終える',mailForm(ways.length>1?field('作業が済んでいない予約',way,600):null,gone),{width:640,left:preview.see,cancelLabel:'閉じる',drop:true,saveLabel:'終える',tip:'今は、次の予約が自動で作られています。\n\n① 作業が済んでいない予約を、残すか取り消すかを選びます。\n② 取り消す予約と、返金が必要な金額を確かめます。\n③ 「終える」を押し、「はい」を押します。\n\n次の予約を作らなくなり、お客様にメールが届きます。\n届く文は、「メールを表示」で見られます。\n残した予約と、まだ請求していない分は、いつもどおり進めます。\n\n受け取ったお金は、自動では返金されません。\n・取り消した予約の分：その予約の「返金」から返します。\n・1か月ごとに先に受け取った分：「定期」の欄の「返金」から返します。\n\n'+WAIT_LINE,async onSave(){
  if(watch.moved())return watch.tell();
  const x=off();
  if(!await confirmPopup('定期を終える',['定期を終えますか？',x.length?'予約を'+x.length+'件取り消します。':'作業が済んでいない予約は残します。','お客様に、終了のお知らせのメールが届きます。']))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),v=vals();mark.others=x.filter(y=>y!==b).map(y=>[y,snapOf(y)]);
  for(const y of x){Object.assign(y,{status:'cancelled',cancelBy:'business',cancelWhy:'定期を終えたため',cancelAt:t,seen:true,overdue:false,failed:false});note(y,'定期を終えたため、予約を取り消しました','warn','plan');squareMonth(y,'定期を終えたため',t);}
  s.ended={t,no:b.no,off:x.map(y=>y.no)};s.change=null;
  note(b,'定期を終えました'+(x.length?'（取り消した予約：'+x.length+'件）':''),'','plan');logWith(b,t,'plan-end',[],v);
  offerUndo(mark,r,'受付番号 '+b.no+'：定期を終えました');}});
}
// 定期をやめる from a 定期 mail (Australian Consumer Law s 48F-48G: a subscription taken online can be ended online). As
// 定期を終える with the visits whose day has not come taken off; the customer is told at once, and the business in 対応が必要.
function customerEnds(b){
 const s=seriesOf(b),t=later(b),today=keyDay(t),list=seriesBookings(s.id);
 const off=list.filter(x=>x.at&&!['done','cancelled'].includes(x.status)&&keyDay(x.at)>today),last=list.filter(x=>x.at&&x.status!=='cancelled'&&!off.includes(x)).at(-1);
 for(const y of off){Object.assign(y,{status:'cancelled',cancelBy:'business',cancelWhy:'お客様が定期をやめたため',cancelAt:t,seen:true,overdue:false,failed:false,late:false});note(y,'お客様が定期をやめたため、予約を取り消しました','warn','plan');squareMonth(y,'定期を終えたため',t);}
 s.ended={t,no:b.no,off:off.map(y=>y.no),by:'customer'};s.change=null;
 note(b,'お客様が、メールの「定期をやめる」から定期をやめました'+(off.length?'（取り消した予約：'+off.length+'件）':''),'warn','plan');
 logWith(b,t,'plan-end',[],{'最後の予約日時':last?when(last.at):'ありません','取り消した予約':offText(s,off,t)});
}
// 全額前払い・1か月ごと: what a month's payment holds for visits that will not happen once the 定期 is ended. The visits made
// in that month hold their own share (a visit taken off gives it back from its own 返金); the rest is given back from the 定期.
// The end is when the 定期 ended, else its end day (定期の終わり, which may fall in a month paid already). The dates are the
// schedule's without the end day (set after the payment, it took them off), and no more than the month's payment counted.
// lost: what an earlier end left over, kept when the 定期 was started again (定期を再開).
function unusedOf(s,k,end=s.ended?.t??(s.until?untilOf(s):null)){
 const x=s.bills[k],got=x?billPays(x).reduce((n,p)=>n+p.sum,0):0;if(!(got>0.004)||!x.count||!(before()&&!deposit()))return 0;
 let skip=0;
 if(end!=null){const list=seriesBookings(s.id),dates=datesIn({...s,until:null},k),kept=dates.filter(t=>t<=end).length;
  skip=Math.min(dates.filter(t=>t>end&&!list.some(y=>plannedAt(y)&&keyDay(plannedAt(y))===keyDay(t))).length,Math.max(0,x.count-kept));}
 // A month received in part: only what came over the price of the visits that stay.
 const over=skip?Math.max(0,round2(got-(x.count-skip)*x.sum/x.count)):0;
 return Math.max(0,round2(over+(x.lost||0)-(x.refunded||0)));
}
// After the month's receipt, a refund is as one booking's (refund): its reason, an adjustment note when that receipt was a tax
// invoice (or, from a business not registered then, the month's receipt made again with the refund on it), and 返金のお知らせ.
// Both go with the visit that carried the month's receipt mail.
// 全額 or 一部 (Jobber: Full refund, Partial refund): nothing is chosen at first. 全額 is what can still be given back (full()) and is not
// typed; 一部 is typed, with what came in over the price written there (part()). fill(): again, when another payment is chosen.
function refundAmount(input,full,part=()=>0){
 const all=sw(el('select',{'aria-label':'返金する範囲'},el('option',{value:''},'選んでください'),el('option',{value:'all'},'全額'),el('option',{value:'part'},'一部'))),node=field('返金する範囲',all,292);
 const fill=()=>{const v=all.value==='all'?full():all.value==='part'?part():0;input.value=v>0.004?String(v):'';input.disabled=all.value!=='part';};
 all.addEventListener('change',()=>{node.setError('');fill();input.dispatchEvent(new Event('input',{bubbles:true}));if(all.value==='part')input.focus();});fill();
 return {node,fill,ok(){if(all.value)return true;node.setError('「全額」か「一部」を選んでください。');node.querySelector('button')?.focus();return false;}};
}
function planRefund(b,k,r){
 const watch=moneyWatch(b,r,{k,back:()=>unusedOf(seriesOf(b),k)});
 const s=seriesOf(b),x=s.bills[k],most=unusedOf(s,k),rc=x.rc,taxed=!!rc&&gstIncluded(rc.issuer||companySnapshot());
 const input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(most)}),part=refundAmount(input,()=>most),f=field('返金する金額（$）',input,292,el('p',{class:'root-setting-help',text:'返金できる残りの金額：'+money(most)}));
 const fp=field('返金する支払い',el('p',{class:'rough-bk-nowdate',text:billPays(x).map(p=>billLabel(k)+'（'+p.how+'）　'+money(p.sum)).join('、')}),600);
 const why=el('input',{type:'text',placeholder:'例：定期を終えたため、行わない予約の分'}),fw=field('理由',why,600);
 const sent=rc?'お客様に「'+mailLabel('refund-mail')+'」のメールが届きます（'+(taxed?'調整書':'返金を載せた領収書')+'を添付）。':null;
 roughDialog('返金',mailForm(fp,part.node,f,rc?fw:null),{width:334,saveLabel:'確定',tip:'今は、行わない予約の分を、'+money(most)+'預かっています。\n\n① 「全額」か「一部」を選びます。\n② 「一部」の時は、返す金額を入れます。\n'+(rc?'③ 理由を入れます。書類とメールに載ります。\n④ ':'③ ')+'「確定」を押し、金額を確かめて「はい」を押します。\n\n'
   +(byCompany(x.how)?'決済会社に頼み、元のカードに返金します。取り消せません。\nカードの明細に戻るまで、5〜10営業日ほどかかります。\n返金が完了した時に、「'+mailLabel('refund-done')+'」がお客様に届きます。':feeKind(x.how)==='terminal'?TERMINAL_BACK.slice(1).trimEnd():'お客様にお返しした後に、記録します。')
   +(rc?'\n\nお客様に、返金のメールが届きます。\n'+(taxed?'返金した分の調整書（Adjustment note）が付きます。':'返金を載せた、1か月分の領収書が付きます。\n前の領収書は、「前の版」として残ります。'):'\n\nまだ領収書を作っていないので、書類は付きません。'),onSave(){
  if(watch.moved())return watch.tell();
  const v=Number(input.value);f.setError('');fw.setError('');if(!part.ok())return '入力を確認してください。';
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(v>most+1e-9){f.setError(money(most)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(rc&&!why.value.trim()){fw.setError('理由を入れてください。書類とメールに載ります。');why.focus();return '入力を確認してください。';}
  const card=byCompany(x.how);
  confirmPopup('返金を確定',[money(v)+(card?' を返金しますか？':' の返金を記録しますか？'),'お支払い：定期（'+monthName(k)+'分）'+payHow(x.how),card?REFUND_CARD:'お客様にお返ししたことを記録します。',...(card?['決済会社への返金は、取り消せません。']:[]),...(sent?[sent]:[])],{go:!card}).then(ok=>{if(!ok)return;if(watch.moved())return watch.tell();
   const t=later(b),sum=round2(v),text=why.value.trim(),carrier=seriesBookings(s.id).filter(y=>(y.mails||[]).some(m=>m.files?.includes('monthrc@'+k))).at(-1)||b;
   freeze(carrier);x.refunded=round2((x.refunded||0)+sum);x.refunds=[...(x.refunds||[]),{t,sum,...(text?{why:text}:{}),how:x.how,...(card?{sent:t,on:carrier.no}:{})}];
   note(b,monthName(k)+'分の、行わない予約の分 '+money(v)+' を返金しました','refund','plan');
   if(card)note(carrier,'決済会社に返金を頼みました。完了の知らせが届いたら、お客様に「'+mailLabel('refund-done')+'」を送ります','','plan');
   if(rc){let paper;
    const issuer=rc.issuer||companySnapshot();
    if(taxed){const n=(carrier.adjusts||[]).length+1;carrier.adjusts=[...(carrier.adjusts||[]),{...issue(t),issuer,n,sum,...(carrier!==b?{from:b.no}:{}),...noteGst(carrier,'monthrc@'+k,rc,sum),why:text,ref:{no:docNo(carrier,'monthrc@'+k,rc),date:ymd(rc.t,rc.issuer?.timezone)},billTo:rc.billTo??carrier.billTo??null}];
     paper='adjust@'+n;Object.assign(x.refunds.at(-1),{paper,on:carrier.no});}
    else{const was=x.rcPrev||[],m=docMail(carrier,'monthrc'),n=nextMonthRev(carrier,k,'monthrc');x.rcPrev=[...was,{...rc,end:{t,how:'replaced',why:text},sentAt:m?sentAt(m):null}];x.rc={...issue(monthRcAt(s.id,k,t),k),issuer,rev:n};paper='monthrc@'+k;
     Object.assign(x.refunds.at(-1),{paper:'receipt@'+docNo(carrier,paper),on:carrier.no});}
    logWith(carrier,t,'refund-mail',[paper],{'返金の金額':money(v),'返金の理由':text,'添付の書類':taxed?'調整書':'領収書'});
    note(carrier,(taxed?'調整書（'+docNo(carrier,paper)+'）':'返金を載せた1か月分の領収書（'+docNo(carrier,paper)+'）')+'を作りました','','take');}
   r();toast('受付番号 '+b.no+'：'+money(v)+' を返金しました');});}});
}
// 貸し倒れ for a month's bill (1か月ごと, 後払い・一部入金): as for one invoice (Jobber: Bad debt), the bill is closed with the
// day and the amount closed, and its visits are marked with their own part, for the reports' GST.
function monthMore(b,k,r){
 const s=seriesOf(b),x=s.bills[k],acts=[];
 if(x&&!x.paid&&!x.bad&&!monthAhead(b))acts.push({text:'貸し倒れにする',fn:()=>writeOffMonth(b,k,r),cls:'is-refund'});
 if(x?.bad)acts.push({text:'貸し倒れを取り消す',fn:()=>unWriteOffMonth(b,k,r),cls:''});
 return el('td',{class:'is-num'},acts.length?button(icon('ellipsis-h'),e=>openMenu(monthName(k)+'分の操作',acts,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':monthName(k)+'分の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null);
}
function writeOffMonth(b,k,r){
 const watch=moneyWatch(b,r,{k});
 const s=seriesOf(b),x=s.bills[k],list=seriesBookings(s.id).filter(y=>y.docs?.month?.key===k&&!y.paid),rest=billRest(x);
 roughDialog('貸し倒れにする',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label('請求',monthName(k)+'分（'+x.count+'回）'),label('貸し倒れにする金額',money(rest)))),
  {width:560,saveLabel:'確定',tip:'今は、'+monthName(k)+'分の'+money(rest)+'が支払われていません。\n受け取れないと決めた時に、この請求を閉じます。\n\n① 金額を確かめます。\n② 「確定」を押し、「はい」を押します。\n\n催促のメールが止まり、「対応が必要」から消えます。\n集計レポートでは、「未払い」から「貸し倒れ」に移ります。\n売上は変わりません。お客様には知らせません。\n\n後で払われた時は、「貸し倒れを取り消す」を押してから、受け取りを記録します。\n\n請求が間違っていた時は、閉じずに、スキマくんの担当に相談してください。',async onSave(){
  if(watch.moved())return watch.tell();
  if(!await confirmPopup('貸し倒れにする',[monthName(k)+'分の '+money(rest)+' を貸し倒れにしますか？','催促のメールは止まります。お客様には知らせません。']))return false;
  if(watch.moved())return watch.tell();
  const mark=hold(b),t=Math.max(later(b),x.t+6e4,...list.map(later));mark.others=list.filter(y=>y!==b).map(y=>[y,snapOf(y)]);x.bad={t,sum:rest};x.bads=[...(x.bads||[]),{t,sum:rest}];x.overdue=false;
  for(const y of list){const v={t,sum:Math.max(0,left(y)),month:k};y.bad=v;y.bads=[...(y.bads||[]),v];y.overdue=false;}
  note(b,monthName(k)+'分の請求（'+money(rest)+'）を貸し倒れにしました','warn','plan');r();offerUndo(mark,r,'受付番号 '+b.no+'：'+monthName(k)+'分を貸し倒れにしました');}});
}
async function unWriteOffMonth(b,k,r){
 const watch=moneyWatch(b,r,{k});
 if(!await confirmPopup('貸し倒れを取り消す',[monthName(k)+'分の貸し倒れを取り消して、未精算に戻しますか？','催促のメールは、もう一度は送りません。'],{go:true}))return;
 if(watch.moved())return watch.tell();
 const s=seriesOf(b),x=s.bills[k],mark=hold(b),list=seriesBookings(s.id).filter(y=>y.bad?.month===k);mark.others=list.filter(y=>y!==b).map(y=>[y,snapOf(y)]);
 const sum=x.bad.sum,t=later(b);x.bad=null;x.bads=undoBad(x.bads,t);x.overdue=!!x.due&&later(b)>dayEnd(x.due);for(const y of list){y.bad=null;y.bads=undoBad(y.bads,t);y.overdue=x.overdue;}
 note(b,monthName(k)+'分の貸し倒れ（'+money(sum)+'）を取り消し、未精算に戻しました','','plan');r();offerUndo(mark,r,'受付番号 '+b.no+'：'+monthName(k)+'分の貸し倒れを取り消しました');
}
function seriesCard(b,r){
 // A visit cancelled leaves the 定期 going (Jobber: deleting a visit leaves the job's other visits), so its card stays on that visit.
 const s=seriesOf(b);if(!s)return null;
 const unit=s.unit||unitOf(b),list=seriesBookings(s.id),started=planStarted(s),next=started?nextVisit(s):null;
 const wait=b.pending?.stage==='plan'?waitBox(b,r):null;
 const failed=(b.mails||[]).filter(m=>(m.failed||m.sending)&&m.from==='plan');
 const fail=failed.length?el('div',{class:'rough-bk-mailwait is-failed',role:'alert'},el('span',{text:'！ お客様へのメールを送れませんでした'}),button(failed.some(m=>m.sending)?'送信中…':'もう一度送る',()=>resend(b,r),failed.some(m=>m.sending)?{disabled:true}:{})):null;
 const asking=s.change&&!wait?el('div',{class:'rough-bk-mailwait'},icon('envelope'),el('span',{text:'変更の確認中：'+changeText(s,s.change,unit)+'（お客様の返事を待っています）'})):null;
 const visits=()=>[...list.map(x=>el('tr',{class:x===b?'is-current':''},el('td',{text:x.n+'回目'}),el('td',{},x.at?listWhen(x.at):STATE.noDate),
   el('td',{},x===b?el('strong',{text:x.no}):el('a',{href:bookingHref(x.no),class:'rough-bk-idlink',text:x.no})),el('td',{},listState(x)),el('td',{},listPay(x)),numCell(money(amount(x))))),
  ...(next?[el('tr',{},el('td',{text:(list.at(-1).n+1)+'回目'}),el('td',{},listWhen(next)),el('td',{},tipText('—','前の予約日時が過ぎると、この予約が自動で作られ、お客様に日時と金額のメールが届きます。')),el('td',{},dotText('未作成','grey')),el('td',{},none()),numCell(money(planPrice(s))))]:[])];
 const months=()=>monthRows(b).map(x=>el('tr',{},el('td',{text:monthName(x.k)+'分'}),el('td',{},tipText(x.count+'回',x.dates.length?x.dates.map(md).join('、'):'まだありません')),el('td',{text:md(x.t)}),el('td',{text:x.due?md(x.due):'—'}),el('td',{},dotText(...MONTH_STATE[x.state])),numCell(money(x.sum)),monthMore(b,x.k,r)));
 const end=s.ended?el('p',{class:'rough-bk-later',text:'終了：'+md(s.ended.t)+(s.ended.by==='customer'?'（お客様がメールから）':s.ended.until?'（終わりの日）':'')}):null;
 const held=Object.keys(s.bills).map(k=>[k,unusedOf(s,k)]).filter(([,v])=>v>0.004).map(([k,v])=>el('div',{class:'rough-bk-mailwait'},el('span',{text:'未返金：'+monthName(k)+'分 '+money(v)}),button('返金',()=>planRefund(b,k,r),{class:'rough-bk-refund'})));
 // On a visit taken off, the card stands with the other plain cards (the 44px of the series lines it up with the numbered steps).
 const card=(...x)=>b.status==='cancelled'?el('section',{class:'rough-bk-part'},el('div',{class:'rough-bk-series'},...x)):el('section',{class:'rough-bk-part rough-bk-series'},...x);
 return card(partHead('定期',...(s.ended?[vendorSetting('recurring')==='on'?button('定期を再開',()=>reopenPlan(b,r)):null]:[started?button('頻度・日時を変更',()=>changeSchedule(b,r)):null,button('金額・請求を変更',()=>changePlan(b,r)),started?button('定期を終える',()=>endPlan(b,r)):null])),wait,fail,asking,
  el('div',{class:'rough-bk-stats'},label('1回の金額',money(planPrice(s))),label('次の予約',next?when(next):'—'),label('定期の終わり',s.until?md(untilOf(s)):'決めていない（続ける）')),end,...held,
  !started?el('p',{class:'rough-bk-later',text:'—'})
   :unit==='month'?lines([['月'],['予約'],['請求日'],['期日'],['支払い'],['金額',1],['',1]],months()):lines([['回'],['予約日時'],['受付番号'],['対応状況'],['支払い'],['金額',1]],visits()));
}
function jobPage(b,ui){
 const r=ui.redraw,p=parts(b,r,{withPlace:false}),gone=p.cancelled;
 // Under the name: the steps from 受付 to 精算, so the wished times are on the first screen.
 // A cancelled booking has no steps to take: its cards stand plain.
 const head=jobHead(b,r),main=el('div',{class:'rough-bk-jobmain'},head,gone?p.next:null,
  ...(gone?[billCard(b,r),seriesCard(b,r),itemsCard(b,r),laborCard(b,r),expenseCard(b,r),paperCard(b,r)].filter(Boolean):[flowCards(b,r),seriesCard(b,r)]));
 return el('div',{class:'rough-bk-detail2'},el('div',{class:'rough-bk-jobwrap'},main,el('aside',{class:'rough-bk-jobside'},notesCard(b,r))),p.sample);
}

// ---- the three layouts compared in this rough ----
const PLANS=[['a','案A：一覧から開くと、流れの帯と中身・経過を左右に'],['b','案B：一覧と詳細を左右に'],['c','案C：段階ごとのボード'],['a0','前の案A：段階のカードを横に並べる']];
const PLAN_STORE='sukimakun-preview-bkplan';
const planOf=()=>{try{const p=sessionStorage.getItem(PLAN_STORE);return PLANS.some(([k])=>k===p)?p:'a';}catch{return 'a';}};
const ORDER=['pick','offered','unpaid','fixed','done','cancelled'];
const rank=b=>ORDER.indexOf(b.status==='cancelled'?'cancelled':statusOf(b));
const listStatus=b=>b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):pill(b);
// The list colours only 対応状況 and 支払い; nobody assigned is a plain dash.
const listStaff=b=>b.staff&&b.status!=='cancelled'?whoNode(b.staff):el('span',{class:'rough-bk-none',text:'—'});
const staffCell=b=>b.at&&!['offered'].includes(statusOf(b))&&b.status!=='cancelled'?(b.staff?whoNode(b.staff):clipText(STATE.noWho,'rough-bk-warn')):el('span',{class:'rough-bk-none',text:'—'});
// What a row can do without opening the booking (案A の一覧の「…」).
function quickActs(b,redraw,pay=null){
 const s=statusOf(b),out=[],add=(text,fn,cls='')=>out.push({text,fn,cls}),addRefund=()=>{if(canRefund(b)&&(pay==null||payLeft(b).some(x=>x.i===pay)))add('返金',()=>refund(b,redraw,pay),'is-refund');};
 if(b.status==='cancelled'){if(asked(b)){add('キャンセルを確定',()=>cancelBooking(b,redraw));if(canRestore(b))add('予約を再開',()=>restoreBooking(b,redraw));return out;}
  if(left(b)>0.004&&!b.bad)add('受け取りを記録',()=>record(b,redraw));if(cardDue(b))add('保存したカードで請求',()=>chargeCard(b,redraw));addRefund();if(canRestore(b))add('予約を再開',()=>restoreBooking(b,redraw));return out;}
 if(isArchived(b))add('アーカイブから戻す',()=>unarchive(b,redraw));else if(canArchive(b))add('アーカイブ',()=>archiveRequest(b,redraw));
 if(canSurvey(b))add('下見を追加',()=>surveyDialog(b,redraw));
 if(s==='pick'&&surveyOpen(b))add('下見を完了',()=>endSurvey(b,redraw));
 else if(s==='pick'&&b.byHand&&!b.slots.length)add('日時を確定',()=>decideDate(b,redraw));
 else if(s==='pick')add('他の日時を提案',()=>propose(b,redraw));
 if(s==='offered')add(asking(b)?'見積書を直す':'お客様の承認を記録',()=>asking(b)?quoteDialog(b,redraw,null,{resend:true}):recordAnswer(b,redraw));
 if(['offered','unpaid','fixed'].includes(s))add('日時を変更',()=>changeDate(b,redraw));
 if(canUnset(b))add('日時を取り消す',()=>unsetDate(b,redraw));
 if(canSkip(b))add('この回をスキップ',()=>skipVisit(b,redraw));
 if(['unpaid','fixed'].includes(s)){add(b.staff?'割り当てを変更':'割り当てを確定',()=>assign(b,redraw));add('車両を変更',()=>assignCar(b,redraw));}
 out.push(...arrivalActs(b,redraw,USER).map(x=>({...x,cls:''})));
 if(canEnd(b))add('作業を完了',()=>finish(b,redraw));
 if(recordable(b)&&(s==='unpaid'||s==='done'))add('受け取りを記録',()=>record(b,redraw));
 if(cardDue(b))add('保存したカードで請求',()=>chargeCard(b,redraw));
 addRefund();
 if(canItems(b))add('明細を編集',()=>itemsDialog(b,redraw));
 if(canSite(b)){add('住所・サービス内容を編集',()=>placeDialog(b,redraw));add('現場の連絡先',()=>siteDialog(b,redraw));}
 add('同じ内容で新規作成',()=>makeSame(b,redraw));
 if(canCancel(b))add('予約の取り消し',()=>cancelBooking(b,redraw));
 return out;
}
let closeMenu=()=>{};
// The open page's redraw, for a mail sent again from the history (its rows are drawn without one).
let currentRedraw=()=>{};
// Back to the list from the open page (アーカイブ puts the request away, so its page closes).
let leavePage=()=>{};
const quickMenu=(b,redraw,anchor)=>openMenu('受付番号 '+b.no+' の操作',quickActs(b,redraw),anchor);
// Also 顧客名簿's menus (the row's 「…」, CSV, the chips of 案B). An act with check (true/false) is a checkbox item with a ✓ slot.
export function openMenu(name,acts,anchor){
 closeMenu();
 const items=acts.map(x=>el('button',{type:'button',role:x.check==null?'menuitem':'menuitemcheckbox',class:x.cls||'',...(x.check==null?{}:{'aria-checked':String(!!x.check)}),onclick:()=>{closeMenu();x.fn();}},
  x.check==null?x.text:[el('span',{class:'rough-bk-menucheck','aria-hidden':'true',text:x.check?'✓':''}),x.text]));
 const menu=el('div',{class:'rough-bk-menu',role:'menu','aria-label':name},...items);
 const outside=e=>{if(!menu.contains(e.target)&&!anchor.contains(e.target))closeMenu();};
 const keys=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu();anchor.focus();return;}
  if(e.key==='Tab'){closeMenu();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const i=items.indexOf(document.activeElement),n=items.length;items[(i+(e.key==='ArrowDown'?1:n-1))%n].focus();}
 };
 closeMenu=()=>{menu.remove();anchor.setAttribute('aria-expanded','false');removeEventListener('pointerdown',outside,true);removeEventListener('scroll',closeMenu,true);removeEventListener('resize',closeMenu);removeEventListener('hashchange',closeMenu);closeMenu=()=>{};};
 menu.addEventListener('keydown',keys);
 document.body.append(menu);anchor.setAttribute('aria-expanded','true');
 const f=popupFrame(),r=f.at(anchor.getBoundingClientRect()),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.max(8,Math.min(r.right,f.w-8)-w)+'px';menu.style.top=(r.bottom+4+h>f.h-8?Math.max(8,r.top-4-h):r.bottom+4)+'px';
 addEventListener('pointerdown',outside,true);addEventListener('scroll',closeMenu,true);addEventListener('resize',closeMenu);addEventListener('hashchange',closeMenu);
 items[0]?.focus();
}
// 案A の一覧: one piece of information per cell, never two lines in one cell.
const none=()=>el('span',{class:'rough-bk-none',text:'—'});
// The address and the "…" act on their own; they do not open the booking.
// Cells with their own buttons must not also open the row.
const ownCell=(cls,...kids)=>el('td',{class:cls,onclick:e=>e.stopPropagation(),onkeydown:e=>e.stopPropagation()},...kids);
const quickCell=(b,redraw)=>ownCell('rough-bk-quick is-center is-narrow is-c-quick',
 quickActs(b,redraw).length?button(icon('ellipsis-h'),e=>quickMenu(b,redraw,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':'受付番号 '+b.no+' の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null);
const rowAttrs=(b,open,selected)=>({tabindex:0,class:selected?'is-selected':'','data-booking-id':b.no,'aria-label':b.name+'の予約を開く','aria-current':selected?'true':null,...rowPress(()=>open(b)),onkeydown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open(b);}}});
// 案A の一覧: text and a small dot in one of four colours, no panel behind the text.
const DOT={archived:'grey',needs:'orange',waiting:'grey',late:'red',done:'green',finished:'green',paid:'green',part:'green',later:'grey',refund:'grey',unpaid:'red',bad:'grey'};
const dotText=(text,color)=>el('span',{class:'rough-bk-dot is-'+color},text);
export const listState=b=>b.status==='cancelled'?(b.cancelBy==='skip'?dotText('スキップ','grey'):dotText('キャンセル','red')):dotText(stateOf(b)[0],DOT[stateOf(b)[1]]);
// The filters match what the cell shows.
const listPayText=b=>payOf(b)[0];
const listPay=b=>{const [text,kind]=payOf(b);return !kind?none():dotText(text,DOT[kind]);};
// 現場: the street and the area, as usually written in Australia (no state or postcode; Street → St).
// The hover note has the whole address. Pressing the address opens Google Maps there; the rest of the cell opens the booking.
const ABBR=[[/ Street\b/,' St'],[/ Road\b/,' Rd'],[/ Avenue\b/,' Ave'],[/ Parade\b/,' Pde']];
const shortAddress=a=>ABBR.reduce((s,[x,y])=>s.replace(x,y),a.split(',').slice(0,2).join(',').trim());
const siteText=b=>shortAddress(b.address);
const siteCell=b=>tipButton(siteText(b),b.address,openMap,'rough-bk-sitelink',siteText(b)+'（Googleマップで開く）');
// フラグ and マーカー are plain text here (the list colours only 対応状況 and 支払い).
// A second marker and more show as "+N"; the hover note lists them all.
// No 🚩 or 🏷 here: the column heads already say フラグ and マーカー (2026-12-12 本人「この一覧だとバランスが崩れちゃう」).
// The booking's reception card keeps them, as it has no heads.
const listFlag=b=>{const n=flagName(flagOf(b));return n?clipText(n):none();};
const listMarkers=b=>{const m=marksOf(b);return !m.length?none():m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]);};
// The columns of the list. fixed: always shown. more: off at first, picked in 「検索」. min: its width (px) when the columns are not the first ones.
const listDay=t=>t?listWhen(t):none();
const FULL={
 when:{head:'予約日時',min:132,fixed:true,cell:b=>b.at?el('td',{},listWhen(b.at)):el('td',{text:STATE.noDate})},
 no:{head:'受付番号',min:128,fixed:true,cell:b=>el('td',{class:'rough-bk-no',...TAKE},copyable(b.no,b.no,'受付番号'))},
 who:{head:'氏名',min:117,share:true,fixed:true,cell:b=>el('td',{class:'customer-name',...TAKE},copyable(clipText(b.name),b.name,'氏名'))},
 flag:{head:'フラグ',min:84,cell:b=>el('td',{},listFlag(b))},
 marker:{head:'マーカー',min:134,cell:b=>el('td',{},listMarkers(b))},
 service:{head:'サービス内容',min:128,share:true,cell:b=>el('td',{},clipText(b.service))},
 staff:{head:'割り当て',min:111,share:true,cell:b=>el('td',{},listStaff(b))},
 site:{head:'現場',min:142,cell:b=>el('td',{class:'rough-bk-site'},siteCell(b))},
 state:{head:'対応状況',min:148,cls:'is-center is-c-state',cell:b=>el('td',{class:'is-center is-c-state'},listState(b))},
 pay:{head:'支払い',min:101,cls:'is-center is-c-pay',cell:b=>el('td',{class:'is-center is-c-pay'},listPay(b))},
 price:{head:'金額',min:104,more:true,cls:'is-num',cell:b=>el('td',{class:'is-num'},b.status==='cancelled'&&!charge(b)?none():money(charge(b)))},
 got:{head:'受付日',min:132,more:true,cell:b=>el('td',{},listDay(b.got))},
 done:{head:'作業完了日',min:132,more:true,cell:b=>el('td',{},listDay(b.status==='done'?doneAt(b):null))},
 via:{head:'広告媒体',min:132,more:true,cell:b=>el('td',{},clipText(sourceOf(b)))},
 area:{head:'エリア',min:120,more:true,cell:b=>el('td',{},areaText(b)?clipText(areaText(b)):none())},
 phone:{head:'電話番号',min:144,more:true,cell:b=>el('td',{...TAKE},b.phone?clipText(b.phone):none())},
 mail:{head:'メール',min:196,more:true,cell:b=>el('td',{...TAKE},b.mail?clipText(b.mail):none())}};
const FULL_KEYS=Object.keys(FULL),FULL_FIRST=FULL_KEYS.filter(k=>!FULL[k].more),FULL_STORE=STORE+'-columns';
const readFull=()=>{try{const x=JSON.parse(sessionStorage.getItem(FULL_STORE));return Array.isArray(x)?x:FULL_FIRST;}catch{return FULL_FIRST;}};
const fullKeys=cols=>FULL_KEYS.filter(k=>FULL[k].fixed||cols.includes(k));
const fullRow=(b,open,selected,redraw,keys)=>el('tr',rowAttrs(b,open,selected),keys.map(k=>FULL[k].cell(b)),quickCell(b,redraw));
// 予約日時 sorts newest or oldest first, like ServiceLife's sortable headings. Before the first
// click the list keeps its usual order (what needs the vendor first). Bookings still waiting
// for a date have no date, so they stay at the top either way.
const whenHead=ui=>{const dir=ui.order==='new'?'descending':ui.order==='old'?'ascending':'none';
 return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th'+(dir==='none'?'':' is-sorted')},button(['予約日時',el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{ui.order=ui.order==='new'?'old':'new';ui.sorted();},
  {class:'sort-button','aria-label':'予約日時で並び替え（今は'+(dir==='none'?'対応が必要な順':dir==='descending'?'新しい順':'古い順')+'）',title:dir==='descending'?'押すと古い順':'押すと新しい順'}));};
function fullTable(rows,ui){
 const keys=fullKeys(ui.cols||FULL_FIRST),t=table([whenHead(ui),...keys.slice(1).map(k=>[FULL[k].head,FULL[k].cls||'']),['操作','is-center is-narrow is-c-quick']],
  rows.map(b=>fullRow(b,x=>ui.open(x.no),false,ui.redraw,keys)),'rough-bk-full',[...keys,'quick']);
 // Other columns than the first ones: the widths are kept, so the table is as wide as its columns and scrolls sideways.
 if(keys.join()!==FULL_FIRST.join()){const w=keys.reduce((n,k)=>n+FULL[k].min,72),cols=t.querySelectorAll('col');t.firstChild.style.minWidth=w+'px';
  keys.forEach((k,i)=>{cols[i].style.width=FULL[k].share?(FULL[k].min/w*100).toFixed(3)+'%':k==='site'?'':FULL[k].min+'px';});}
 return clearEdge(t);
}
const table=(heads,rows,cls='',cols=null)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table '+cls},cols?el('colgroup',{},cols.map(c=>el('col',{class:'rough-bk-col-'+c}))):null,el('thead',{},el('tr',{},heads.map(h=>h instanceof Node?h:Array.isArray(h)?el('th',{scope:'col',class:h[1],text:h[0]}):el('th',{scope:'col',text:h})))),el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:'該当する予約はありません。'})))));
const backButton=ui=>button([icon('arrow-left'),' 予約一覧に戻る'],()=>ui.open(null),{class:'rough-link-button rough-bk-back'});

// 案A: the list; a booking opens as its own page laid out like 案B's detail.
// The earlier 案A (stage cards side by side) stays selectable for comparison.
function planA(rows,ui,cards=false){
 const sel=rows.find(b=>b.no===ui.sel);
 if(!sel)return fullTable(rows,ui);
 // 案A: no back button; the browser's back (or the sidebar) returns to the list.
 if(!cards)return el('div',{class:'rough-bk-page rough-bk-widepage'},jobPage(sel,ui));
 const p=parts(sel,ui.redraw);
 return el('div',{class:'rough-bk-page rough-bk-flowpage'},backButton(ui),
  el('header',{class:'rough-bk-header'},el('div',{},el('h2',{class:'rough-bk-title'},whoLine(sel)),p.head)),nowLine(sel),p.next,
  stageCards(sel,ui.redraw),
  p.cancelled?null:el('div',{class:'rough-bk-cols rough-bk-cols-even'},p.customer,el('div',{},p.request,p.quote)),p.sample);
}
// 案B: list on the left; on the right the stage bar, then content and history side by side.
function planB(rows,ui){
 const sel=rows.find(b=>b.no===ui.sel)||rows[0]||null;
 if(sel)ui.sel=sel.no;
 const list=table(['予約日時','お客様'],rows.map(b=>el('tr',rowAttrs(b,x=>ui.open(x.no),b===sel),
  el('td',{},el('div',{class:b.at?'':'rough-bk-candidates',text:b.at?when(b.at):b.slots.length?'候補 '+b.slots.length+'件':STATE.noDate}),el('small',{class:'rough-bk-sub',text:b.no})),
  el('td',{class:'customer-name'},el('span',{class:'rough-bk-who'},clipText(b.name),...customerMarks(b)),el('small',{class:'rough-bk-sub'},clipText(b.service)),el('div',{class:'rough-bk-tags'},listStatus(b),b.status!=='cancelled'&&payOf(b)[1]?payTag(b):null)))),'rough-bk-compact');
 return el('div',{class:'rough-bk-split rough-bk-split-wide'},el('div',{class:'rough-bk-listcol'},list),
  sel?el('div',{class:'rough-bk-pane','aria-label':'予約の詳細'},twoColumns(sel,ui)):el('div',{class:'rough-bk-pane is-empty'},el('p',{text:'該当する予約はありません。'})));
}
// 案C: one column per stage; a card opens the booking in a panel on the right.
function planC(rows,ui){
 const cols=ORDER.map(k=>[k,rows.filter(b=>(b.status==='cancelled'?'cancelled':statusOf(b))===k)]).filter(([k,list])=>list.length||k!=='cancelled');
 const todoOf=b=>needsAction().filter(x=>x.b===b);
 const board=el('div',{class:'rough-bk-board',role:'list','aria-label':'対応状況ごとの予約'},cols.map(([k,list])=>el('section',{class:'rough-bk-boardcol',role:'listitem'},
  el('h3',{},k==='cancelled'?'キャンセル':STATUS[k][0],el('span',{class:'tab-count',text:list.length})),
  el('div',{class:'rough-bk-cards'},list.length?list.map(b=>el('article',{...rowAttrs(b,x=>ui.open(x.no),b.no===ui.sel),class:'rough-bk-card'+(b.no===ui.sel?' is-selected':'')+(todoOf(b).length?' is-todo':'')},
   el('div',{class:'rough-bk-cardtop'},el('span',{class:'rough-bk-sub',text:b.no}),payOf(b)[1]&&b.status!=='cancelled'?payTag(b):null),
   el('strong',{class:'rough-bk-who'},clipText(b.name),...customerMarks(b)),
   el('span',{class:'rough-bk-sub'},clipText(b.service)),
   el('span',{class:b.at?'':'rough-bk-candidates',text:b.at?when(b.at):b.slots.length?'候補 '+b.slots.length+'件':STATE.noDate}),
   b.at&&!['offered'].includes(statusOf(b))&&b.status!=='cancelled'?el('span',{class:'rough-bk-sub'},'担当：',staffCell(b)):null,
   ...todoOf(b).map(t=>el('span',{class:'rough-todo-kind',text:'対応が必要：'+t.kind})))):el('p',{class:'rough-bk-later',text:'ありません'})))));
 const sel=rows.find(b=>b.no===ui.sel);
 if(!sel)return board;
 const close=()=>ui.open(null);
 const drawer=el('aside',{class:'rough-bk-drawer',role:'dialog','aria-label':sel.name+'の予約',tabindex:-1,onkeydown:e=>{if(e.key==='Escape'){e.preventDefault();close();}}},
  button(icon('times'),close,{class:'rough-icon-button rough-bk-drawerclose','aria-label':'閉じる',title:'閉じる'}),twoColumns(sel,ui));
 queueMicrotask(()=>drawer.isConnected&&!drawer.contains(document.activeElement)&&drawer.focus({preventScroll:true}));
 return el('div',{},board,el('div',{class:'rough-bk-backdrop',onclick:close}),drawer);
}

// The page size is the user's own choice for this list and is kept on this device.
const PAGE_SIZES=[10,25,50,100],SIZE_STORE='sukimakun-rough-bookings-size';
const pageSize=()=>{try{const n=Number(localStorage.getItem(SIZE_STORE));return PAGE_SIZES.includes(n)?n:25;}catch{return 25;}};
const savePageSize=n=>{try{localStorage.setItem(SIZE_STORE,String(n));}catch{/* kept until reload */}};

// 「検索」 (rough-find.js, one window for every list). 割り当て・対応状況・支払い are the same conditions as the three picks on the bar.
export const FIND_NONE={name:'',phone:'',note:'',status:[],pay:[],staff:[],service:[],flags:[],marks:[],areas:[],via:[],quote:'',atFrom:'',atTo:'',gotFrom:'',gotTo:'',doneFrom:'',doneTo:'',priceMin:'',priceMax:''};
const FIND_TIP='条件を入れて、表に出す予約を絞ります。\n\n① 分かっている条件だけを入れます。\n② 表で見たい項目に、チェックを付けます。\n③ 「検索」を押します。\n\n当てはまる予約だけが、表に出ます。\n条件を2つ以上入れると、全部に当てはまる予約だけが出ます。\n条件は、「検索」の右の「すべて外す」で外せます。';
export function findRows(all,statuses){
 const have=get=>[...new Set(all.flatMap(b=>[get(b)].flat()).filter(Boolean))].sort().map(x=>[x,x]),many=(key,label,options,more={})=>({kind:'many',key,label,options,...more});
 return [
  {kind:'text',key:'name',label:'氏名'},
  {kind:'text',key:'phone',label:'電話番号',col:'phone'},
  {kind:'text',key:'note',label:'社内メモ',tip:'予約の社内メモに書いた言葉です。\n言葉の一部だけでも探せます。'},
  {kind:'days',keys:['atFrom','atTo'],label:'予約日時',col:'when',tip:'始まりか終わりの、片方だけでも探せます。\n日時未確定の予約は出ません。'},
  {kind:'days',keys:['gotFrom','gotTo'],label:'受付日',col:'got'},
  {kind:'days',keys:['doneFrom','doneTo'],label:'作業完了日',col:'done'},
  many('staff','割り当て',[...Object.keys(TEAMS).map(t=>[t,whoLabel(t)]),...STAFF.map(x=>[x.name,x.name]),['-',STATE.noWho]],{col:'staff',tip:'スタッフを選ぶと、その人が入っているチームの予約も出ます。'}),
  many('status','対応状況',statuses,{col:'state',tip:'アーカイブした予約は、ふだんは表に出ません。\n出す時は「アーカイブ済み」を選びます。'}),
  many('pay','支払い',PAY_FILTERS().map(x=>[x,x]),{col:'pay'}),
  {kind:'range',keys:['priceMin','priceMax'],label:'金額',before:'$',col:'price',tip:'予約1件の合計です（GST込み）。'},
  many('service','サービス内容',have(b=>b.service),{col:'service'}),
  many('flags','フラグ',flags().map(x=>[x.key,x.name]),{col:'flag'}),
  many('marks','マーカー',have(marksOf),{col:'marker',tip:'選んだマーカーが、どれか1つでも付いている予約です。'}),
  many('areas','エリア',have(areaText),{col:'area'}),
  many('via','広告媒体',have(sourceOf),{col:'via',tip:'お客様が、どこから来たかです。\n\n・リンクから来た人：その媒体の名前\n・ほかの人：「何で知りましたか？」の回答'}),
  ...(quoteOn()?[{kind:'one',key:'quote',label:'見積書',options:[['','指定しない'],['yes','あり'],['no','なし']],tip:'お客様に見積書を送ったかどうかです。'}]:[])];
}
// What 「検索」 asks of a booking, but for the three conditions of the bar (they are read there).
function foundBy(b,f){
 const part=(want,...texts)=>!want||texts.some(x=>String(x||'').toLowerCase().includes(want.toLowerCase())),one=(list,has)=>!list.length||list.some(has);
 const day=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());},days=(t,from,to)=>!from&&!to||!!t&&(!from||day(t)>=from)&&(!to||day(t)<=to);
 const digits=String(f.phone).normalize('NFKC').replace(/\D/g,''),sum=charge(b);
 return part(f.name,b.name)&&(!f.phone||!!digits&&(dialHas(b.phone,digits)||String(b.phone||'').replace(/\D/g,'').includes(digits)))&&part(f.note,...(b.notes||[]).map(n=>n.text))
  &&days(b.at,f.atFrom,f.atTo)&&days(b.got,f.gotFrom,f.gotTo)&&days(b.status==='done'?doneAt(b):null,f.doneFrom,f.doneTo)
  &&one(f.service,x=>b.service===x)&&one(f.flags,x=>flagOf(b)===x)&&one(f.marks,x=>marksOf(b).includes(x))&&one(f.areas,x=>areaText(b)===x)&&one(f.via,x=>sourceOf(b)===x)
  &&(!f.quote||!quoteOn()||(f.quote==='yes')===(b.mails||[]).some(m=>m.files?.includes('quote')))
  &&(f.priceMin===''||sum>=Number(f.priceMin))&&(f.priceMax===''||sum<=Number(f.priceMax));
}

// The states 「検索」 and the bar's pick choose from (Jobber's list filters): what needs the vendor and what is late first.
export const STATUS_PICKS=[['need','対応が必要'],['late','期限を過ぎた予約'],...Object.entries(STATUS).map(([v,[l]])=>[v,l]),['cancelled','キャンセル'],['archived',STATE.archived]];
// An archived request shows only under アーカイブ済み (Jobber's Archived filter), or when opened by its number.
export const statusHas=(b,v,need)=>v==='archived'?isArchived(b):v==='need'?need.has(b):v==='late'?b.status!=='cancelled'&&stateOf(b)[1]==='late':!isArchived(b)&&(b.status==='cancelled'?'cancelled':statusOf(b))===v;
// Whether a booking meets 「検索」's conditions (the bar's three picks are the same ones). need: the bookings of 対応が必要, when chosen.
// One place: 予約一覧 and 集計レポート ask it alike.
export const heldBy=(b,f,need=f.status.includes('need')?new Set(needsAction().map(x=>x.b)):null)=>(!f.status.length||f.status.some(v=>statusHas(b,v,need)))&&(!f.staff.length||b.status!=='cancelled'&&f.staff.some(s=>s==='-'?!b.staff&&b.at:[b.staff,...(b.extra||[]).map(x=>x.staff)].some(w=>w&&(w===s||(teamOf(w)||[]).includes(s)))))&&(!f.pay.length||f.pay.includes(listPayText(b)))&&foundBy(b,f);
// Beside the screen's name: what the screen is for, on the list and on one booking.
const LIST_TIP=()=>'届いた予約を、受付から支払いまで進める画面です。\n\n・上の欄：名前・電話番号・受付番号で探します。\n・検索：日付や金額などの条件で絞り込みます。\n・行を押す：その予約のページが開きます。\n\nふだんは、対応状況を「対応が必要」にして、上から順に開きます。\n電話で受けた予約は、「新規作成」で足します。';
const JOB_TIP=()=>'予約1件を、上から順に進めるページです。\n\n・番号の付いたカード：受付から支払いまでの段階です。\n・緑のボタン：次にすることです。\n・メモ：社内の人だけが見られます。\n\n開くと、今の段階のカードが出ます。\nふだんは、そこの緑のボタンから進めます。';
export function roughBookingsView(query=new URLSearchParams(),me=''){
 USER=me;
 const only=query.get('no');
 // step (担当の変更が必要・お客様からの返信 on the dashboard and the bell): the booking opens on that card (割り当て・受付), once.
 let openStep=only&&['got','fixed','survey','date','pay','take','refund'].includes(query.get('step'))?query.get('step'):'',openWin=only&&['propose','quote'].includes(query.get('step'))?query.get('step'):'';
 if(openWin)openStep='date';
 // From 請求・入金管理 and 顧客名簿: the card of the payment, opened if it was hidden; a refund on its 受け取り.
 const toMoney=['pay','take','refund'].includes(openStep),paidOne=toMoney?BOOKINGS.find(x=>x.no===only):null;
 if(paidOne)for(const k of ['pay','take'])if(isHidden(paidOne,k))flipHidden(paidOne,k,()=>{});
 if(openStep==='refund')try{sessionStorage.setItem(BILL_STORE,'pays');}catch{/* its papers show first */}
 // The window asked for in the address opens once: it is taken off the address, so reloading does not open it again.
 const openAsked=()=>{const k=openWin,b=k&&visible().find(x=>x.no===only);openWin='';if(!k)return;
  const [path,q='']=location.hash.split('?'),left=new URLSearchParams(q);left.delete('step');left.delete('at');window.history.replaceState(window.history.state,'',location.pathname+location.search+path+'?'+left);
  if(!b||b.status==='cancelled'||statusOf(b)!=='pick'||surveyOpen(b)||isArchived(b))return;
  if(k==='propose')propose(b,ui.redraw);
  else if(quoteOn())quoteDialog(b,ui.redraw,()=>{const at=query.get('at')||'',x=b.slots.find(y=>y.at===at);if(statusOf(b)!=='pick'||!at||+new Date(at)<=NOW)return;x?choose(b,x,ui.redraw):propose(b,ui.redraw,{date:at.slice(0,10),time:at.slice(11,16)});});};
 const node=el('section',{class:'bookings-content rough-bookings'}),state={search:'',find:structuredClone(FIND_NONE),page:1,size:pageSize(),...window.history.state?.bookings};
 // What was searched for stays when the page of 予約を作る is left again.
 keepOnLeave('/appointments/',()=>({bookings:structuredClone(state)}));
 // An opened booking is its own step in the browser's history, so "back" returns to the list (or to what was shown before).
 const HIST='sukimakunBooking',ui={sel:window.history.state?.[HIST]||only,tab:'booking',plan:planOf(),cols:readFull()};
 const search=el('input',{type:'search',placeholder:'氏名・電話番号・受付番号で検索','aria-label':'顧客名・電話番号・受付番号・ID・エリアで検索',autocomplete:'off',value:state.search});
 const change=(k,v)=>{state[k]=v;state.page=1;render();};search.addEventListener('input',()=>change('search',search.value));
 // The three picks on the bar are conditions of 「検索」 too: one place holds them, and a pick shows its choice when it is the only one.
 const pickOne=(k,v)=>change('find',{...state.find,[k]:v?[v]:[]});
 const staffNames=STAFF.map(x=>x.name);
 // Like Jobber's list: what needs the vendor and what is late come first, and every choice shows how many there are now.
 const statusPick=select('対応状況',[{value:'',label:'すべての対応状況'},...STATUS_PICKS.map(([value,label])=>({value,label}))],'',v=>pickOne('status',v));
 const countPicks=()=>{const all=visible().filter(b=>!only||b.no===only),need=new Set(needsAction().map(x=>x.b));
  STATUS_PICKS.forEach(([v,l],i)=>{statusPick.options[i+1].textContent=l+'（'+all.filter(b=>statusHas(b,v,need)).length+'）';});};
 const finder=findButton(()=>findDialog({tip:FIND_TIP,rows:findRows(visible(),STATUS_PICKS),values:state.find,blank:FIND_NONE,
  cols:{list:FULL_KEYS.map(k=>({key:k,label:FULL[k].head,fixed:!!FULL[k].fixed})),shown:ui.cols,first:FULL_FIRST},
  onFind(f,keys){ui.cols=keys;try{sessionStorage.setItem(FULL_STORE,JSON.stringify(keys));}catch{/* kept until reload */}change('find',f);}}));
 const clear=button('すべて外す',()=>change('find',structuredClone(FIND_NONE)),{class:'rough-link-button rough-bk-clear'});
 const filters=el('div',{class:'filters',role:'search','aria-label':'予約を絞り込む'},searchBox(search),
  el('select',{'aria-label':'割り当て',onchange:e=>pickOne('staff',e.target.value)},el('option',{value:''},'すべての割り当て'),
   el('optgroup',{label:'チーム'},Object.keys(TEAMS).map(t=>el('option',{value:t},whoLabel(t)))),el('optgroup',{label:'個人'},staffNames.map(x=>el('option',{value:x},x))),el('option',{value:'-'},STATE.noWho)),
  statusPick,
  select('支払い',[{value:'',label:'すべての支払い'},...PAY_FILTERS().map(x=>({value:x,label:x}))],'',v=>pickOne('pay',v)),finder.node,clear);
 const showFind=()=>{for(const [k,name] of [['staff','割り当て'],['status','対応状況'],['pay','支払い']])filters.querySelector('select[aria-label="'+name+'"]').value=state.find[k].length===1?state.find[k][0]:'';
  const n=findCount(findRows([],STATUS_PICKS),state.find);finder.say(n);clear.hidden=!n;};
 const listInfo=headInfo(LIST_TIP,'予約一覧の説明'),jobInfo=headInfo(JOB_TIP,'予約のページの説明'),headTip=el('span',{class:'rough-head-tip'},listInfo);
 const body=el('div',{class:'rough-bk-body'}),count=el('div',{class:'count',role:'status'}),pager=el('div',{class:'pagination'}),foot=el('div',{class:'rough-bk-foot'},pager,count),links=el('p',{class:'rough-bk-links'});
 const rowsNow=()=>{const q=state.search.trim().toLowerCase();
  const f=state.find,need=f.status.includes('need')?new Set(needsAction().map(x=>x.b)):null;
  return visible().filter(b=>(!only||b.no===only)&&(f.status.length||only||q||!isArchived(b))&&heldBy(b,f,need)&&(!q||[b.name,b.phone,b.no,b.id,clientId(b),areaText(b),flagName(flagOf(b)),...marksOf(b)].some(x=>x.toLowerCase().includes(q))||dialHas(b.phone,q))).sort(ui.order?(a,b)=>(a.at?1:0)-(b.at?1:0)||(a.at&&b.at?(ui.order==='new'?b.at.localeCompare(a.at):a.at.localeCompare(b.at)):rank(a)-rank(b)):(a,b)=>rank(a)-rank(b)||(a.at&&b.at?a.at.localeCompare(b.at):0));};
 ui.redraw=()=>{keep();render();};currentRedraw=ui.redraw;leavePage=()=>{if(ui.sel&&!only)ui.open(null);};
 ui.sorted=()=>{state.page=1;render();node.querySelector('.rough-bk-full th .sort-button')?.focus();};
 ui.state=window.history.state;
 // Where an opened booking starts (2026-12-12 本人): when its step now comes after 受付 and 日時選択 (下見 too), that step's
 // card sits right under the name band (which stays at the top), so its buttons are at about the same height on every
 // booking; any other booking starts from 受付. Once, at once, when it opens; a step moving on later does not scroll.
 // Back, forward and reload return to where the page was (kept in the history entry); the browser's own scroll restoring
 // is off while this page is up (and back to the default on other pages; the setting lasts through a reload), or Back with
 // a window open would jump to the list's place first and keep that.
 const SCROLL='sukimakunScroll',EARLY=['got','survey','date'];
 const scroller=()=>{for(let n=node.parentElement;n;n=n.parentElement){if(/auto|scroll/.test(getComputedStyle(n).overflowY)&&n.scrollHeight>n.clientHeight)return n;}return document.scrollingElement;};
 let saving=0;const keepScroll=()=>{clearTimeout(saving);saving=0;window.history.replaceState({...window.history.state,[SCROLL]:scroller().scrollTop},'');};
 const onScroll=()=>{clearTimeout(saving);saving=setTimeout(keepScroll,150);};
 const place=(y=null)=>{clearTimeout(saving);saving=0;if(!node.isConnected)return;
  if(y!=null){scroller().scrollTop=y;return;}
  const b=ui.plan==='a'&&ui.sel?visible().find(x=>x.no===ui.sel):null,k=b?flow(b).find(x=>x.state==='is-now')?.k:null;
  const at=k=>node.querySelector('.rough-bk-flowitem[data-step="'+k+'"] .rough-bk-part'),bill=()=>node.querySelector('.rough-bk-bill');
  const asked=!b||!openStep||b.no!==only?null:openStep==='pay'?at('pay')||bill():openStep==='take'?bill()||at('take')||at('pay'):openStep==='refund'?bill()||at('pay'):at(openStep);openStep='';
  const card=asked||(k&&!EARLY.includes(k)?node.querySelector('.rough-bk-flowitem[aria-current="step"] .rough-bk-part'):null),head=node.querySelector('.rough-bk-jobhead.is-pinned');
  if(asked&&!head){asked.style.scrollMarginTop='76px';asked.scrollIntoView({block:'start',behavior:'instant'});asked.style.scrollMarginTop='';return;}
  if(!card||!head){node.scrollIntoView({block:'start',behavior:'instant'});return;}
  card.style.scrollMarginTop=(parseFloat(getComputedStyle(head).top)||0)+head.offsetHeight+12+'px';card.scrollIntoView({block:'start',behavior:'instant'});card.style.scrollMarginTop='';};
ui.open=no=>{const page=ui.plan.startsWith('a');if(page&&no&&!ui.sel){keepScroll();const {[SCROLL]:_,...was}=window.history.state||{};ui.state={...was,[HIST]:no};window.history.pushState(ui.state,'');}else if(page&&!no&&window.history.state?.[HIST]){clearTimeout(saving);saving=0;window.history.back();return;}
  ui.sel=no;ui.tab='booking';render();if(page)place();};
 // Back with a window open over the booking closes that window first (asking if something was typed), like an app;
// the history step is put back so the page stays. Moves to another page are checked by the settings' hashchange guard.
// Leaving for another screen is that screen's to place.
const onHistory=e=>{if(parseRoute(location.hash).path!=='/appointments/'){clearTimeout(saving);saving=0;return;}if(!ui.plan.startsWith('a'))return;
 const top=[...document.querySelectorAll('dialog[open]')].pop();
 if(top){ui.state={...ui.state,[SCROLL]:scroller().scrollTop};window.history.pushState(ui.state,'');if(top.classList.contains('rough-dialog')&&!top.classList.contains('rough-confirm'))top.dispatchEvent(new Event('cancel'));else top.close();return;}
 clearTimeout(saving);saving=0;ui.state=e.state;ui.sel=e.state?.[HIST]||only;ui.tab='booking';render();place(e.state?.[SCROLL]??null);};
 function render(){
  freezeAll();countPicks();showFind();
  const rows=rowsNow(),here=ui.plan.startsWith('a')&&ui.sel?visible().find(b=>b.no===ui.sel&&(!only||b.no===only)):null,page=!!here;
  // An opened booking stays open whatever the filters say now (日時を確定 takes it out of 「日時未確定」); the list is filtered when the vendor goes back.
  // Opening a cancelled booking takes it off 対応が必要.
  const opened=here||rows.find(b=>b.no===ui.sel);if(opened&&opened.status==='cancelled'&&!opened.seen){opened.seen=true;keep();}
  // A 定期 the customer ended comes off 対応が必要 once one of its bookings is opened (not while one stays open as it ends).
  if(ui.seenSel!==ui.sel){ui.seenSel=ui.sel;if(opened)dispatchEvent(new CustomEvent('rough-booking-opened',{detail:opened.no}));const ended=opened&&seriesOf(opened)?.ended;if(ended?.by==='customer'&&!ended.seen){ended.seen=true;keep();}}
  filters.hidden=page;foot.hidden=page;csv?.toggleAttribute('hidden',page);headTip.replaceChildren(page?jobInfo:listInfo);
  links.hidden=!only;links.replaceChildren(...(only?[el('a',{href:listLink(),text:'すべての予約を表示'})]:[]));
  const panes='.rough-bk-pane,.rough-bk-drawer',kept=ui.shown===ui.sel?[...body.querySelectorAll(panes)].map(n=>n.scrollTop):[];
  const paged=ui.plan==='a'&&!page,pages=Math.max(1,Math.ceil(rows.length/state.size));state.page=Math.min(Math.max(1,Number(state.page)||1),pages);
  const from=(state.page-1)*state.size,shown=here?[here]:paged?rows.slice(from,from+state.size):rows;
  // A booking asked for by number that is not shown: one line saying why (its customer was deleted on 顧客名簿, or there is none).
  const missing=only&&!here&&!rows.length?BOOKINGS.find(b=>b.no===only):undefined;
  body.replaceChildren(only&&!here&&!rows.length?el('p',{class:'rough-bk-later',text:missing&&goneCustomers().has(missing.id)?'受付番号 '+only+' の予約は、お客様を顧客名簿から削除したため、表示できません。':'受付番号 '+only+' の予約はありません。'})
   :ui.plan==='b'?planB(rows,ui):ui.plan==='c'?planC(rows,ui):planA(shown,ui,ui.plan==='a0'));
  body.querySelectorAll(panes).forEach((n,i)=>{if(kept[i])n.scrollTop=kept[i];});ui.shown=ui.sel;
  count.textContent=only?(here||rows.length?'受付番号 '+only+' の1件を表示しています':''):paged&&rows.length?'全'+rows.length+'件中 '+(from+1)+'～'+(from+shown.length)+'件':'全'+rows.length+'件';
  const go=n=>{state.page=n;render();};
  pager.replaceChildren(...(paged&&!only?[button('‹ 前へ',()=>go(state.page-1),{disabled:state.page<=1}),el('span',{text:'ページ'}),
   el('input',{type:'number',min:1,max:pages,value:state.page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
   button('次へ ›',()=>go(state.page+1),{disabled:state.page>=pages}),
   el('label',{},'1ページの表示件数 ',select('1ページの表示件数',PAGE_SIZES.map(value=>({value,label:String(value)})),state.size,v=>{state.size=Number(v);savePageSize(state.size);change('page',1);}))]:[]));
 }
 ui.render=render;
 const fromCsv=()=>import('./rough-bookings-csv.js');
 const csv=roleNow()==='company_admin'?csvButton(()=>[{text:'CSVを取り込む',fn:async()=>(await fromCsv()).openImport(render)},{text:'CSVに書き出す',fn:async()=>(await fromCsv()).exportBookings(rowsNow())}]):null;
 // Every part of the sample kept in this tab starts again, for every set of samples (支払いの時期・見積もり): the bookings here,
 // 顧客名簿 (imported when pressed: it reads 予約一覧), and the rest when they hear rough-sample-reset, sent here once (設定,
 // スタッフと勤怠, 経費, 社内チャット…; 顧客名簿's own button resets 顧客名簿 only). The rest go first, so the samples' mails
 // and papers are made again with the settings as they start.
 const reset=button('見本を最初に戻す',async()=>{try{for(const k of Object.keys(sessionStorage).filter(k=>k.startsWith(STORE+'-')))sessionStorage.removeItem(k);}catch{/* nothing kept */}
  (await import('./rough-customers-data.js')).resetStore();dispatchEvent(new Event('rough-sample-reset'));
  // What the others redraw as they hear it keeps the bookings again: off once more, before they are read.
  try{for(const k of Object.keys(sessionStorage).filter(k=>k.startsWith(STORE+'-')))sessionStorage.removeItem(k);}catch{/* nothing kept */}
  loadAll();ui.cols=readFull();state.find=structuredClone(FIND_NONE);render();toast('見本を最初の状態に戻しました');});
 const planSelect=select('見比べる案',PLANS.map(([value,label])=>({value,label})),ui.plan,v=>{ui.plan=v;ui.sel=only;try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}render();});
 const mailRow=mailTestAvailable?el('div',{class:'sidebar-vendor-row'},el('span',{text:'メールの試験送信'}),select('メールの試験送信',[{value:'off',label:'なし'},{value:'on',label:'あり（試験用の受信アドレスへ）'}],mailTestOn()?'on':'off',v=>{setMailTest(v==='on');toast(v==='on'?'見本の操作で出たメールを、試験用の受信アドレスに送ります':'メールの試験送信を止めました');})):null;
 // The review-only controls live in the sidebar, under 業者の設定（確認用）, so the page itself shows as it really will.
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'予約一覧の見本（確認用）'},el('div',{class:'menu-group',text:'予約一覧の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planSelect),mailRow,el('div',{class:'sidebar-vendor-row'},reset));
 node.append(links,filters,body,foot);
 render();
 const onVendor=()=>render();addEventListener('vendor-settings',onVendor);addEventListener('popstate',onHistory);
 return {node,headTip,headerCsv:csv,add:async()=>(await import('./rough-new-booking.js')).newWindow({me:USER,paint:()=>render()}),addLabel:'新規作成',refresh:()=>render(),mount(){window.history.scrollRestoration='manual';document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);document.addEventListener('scroll',onScroll,true);if(ui.plan.startsWith('a')){const y=window.history.state?.[SCROLL]??null;if(ui.sel||y!=null)place(openWin?null:y);openAsked();}},
  dispose(){clearTimeout(saving);window.history.scrollRestoration='auto';tools.remove();removeEventListener('vendor-settings',onVendor);removeEventListener('popstate',onHistory);document.removeEventListener('scroll',onScroll,true);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

loadAll();

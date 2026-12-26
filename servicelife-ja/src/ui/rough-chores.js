import {BELL} from './rough-bell-kinds.js';
import {needsAction,openedNotices,bookingHref,teamOf,workVisits,dayDone} from './rough-bookings-view.js';
import {goes} from './rough-visits.js';
import {expenseAlerts,expenseHref,expenseById} from './rough-expenses-view.js';
import {vehicleAlerts,licenceAlerts,docAlerts,vehicleHref,dueHref,assets,dueState,dueSince,itemSince,latest} from './rough-assets.js';
import {soloStaff,idOf,ymd,markEdits,leaveIdOn} from './rough-staff.js';
import {dmId,BK} from './rough-chat-store.js';
import {routeHash} from '../core/router.js';
import {askOther,askById,shiftChores} from './rough-shift-submit.js';
import {lowList,lowRise,suppliedAt} from './rough-supplies.js';
import {choreId} from './rough-bell-read.js';

// 用事: what someone has to do, gathered in one place for the dashboard's 対応が必要 and
// 社内チャット's 用事を貼る. Each one names the thing it is about (ref {type,id}), so a chat card can
// show that thing as it is now and open it. An item disappears when the thing is dealt with,
// on its own screen; nothing here is ticked off by hand.
export const isAdmin=role=>role==='company_admin'||soloStaff();
// Bookings this person goes to (alone or in a team).
export const involves=(b,me)=>!!b.staff&&(b.staff===me||(teamOf(b.staff)||[]).includes(me));
// 予約一覧 opens for these roles. 担当スタッフ opens a booking they go to on the dashboard instead (?no=, rough-dashboard-view.js:
// only the work, as Jobber's worker). workHref: where this role opens a booking, for every link to one made for a person.
export const opensBookings=role=>role!=='technician';
export const workHref=(role,no,step='')=>opensBookings(role)?bookingHref(no,step):routeHash(role,'/dashboard/',new URLSearchParams({rough:'1',no}));
// id: the bell's mark of the line (rough-bell-read.js); since: when it came up, guess: the nearest the sample has.
// Someone away on it: when 勤怠 was marked, or the 休暇 approved.
const awaySince=x=>Math.max(0,...x.away.map(p=>{const day=ymd(new Date(x.t));return Math.max(markEdits(p.name,day).at(-1)?.t||0,askById(leaveIdOn(p.name,day))?.at||0);}))||null;
const lastEvent=b=>Math.max(b.got||0,...(b.events||[]).map(e=>e.t));
const bookingLine=(role,{b,kind,text,step,away,since,key})=>({ref:{type:'booking',id:b.no},kind,text,b,away,href:workHref(role,b.no,step),label:opensBookings(role)?'予約を表示':'開く',
 id:choreId(kind,b.no,away?away.id:(since??'')+'|'+(key||'')),since:away?null:since,guess:(away&&awaySince(away))??lastEvent(b)});
const dueLine=(x,item,due,since=dueSince(due))=>({...x,id:choreId(x.ref.type,x.ref.id,item,due,dueState(due).key),since});
// 備品の不足 (管理者権限以上, red; 2026-12-24 本人「下回った場合は補充が必要だよ…鈴の通知を出してあげたら」): one line for all of them. level:
// one more line short, and it comes again, unread (rough-bell-read.js). No card for a chat (no ref), so it stands with 勤怠's lines.
function supplyChores(role){
 const low=isAdmin(role)?lowList():[];if(!low.length)return [];
 const [s]=low,names=new Set(low.map(x=>x.name)).size;
 return [{kind:BELL.supplies,text:(low.length===1?suppliedAt(s):s.name+(names>1?'など':' ')+low.length+'件')+'。補充が必要です',late:true,first:true,again:true,
  href:routeHash(role,'/supplies/',new URLSearchParams({rough:'1',show:'low'})),label:'備品を開く',id:'supplies|low',level:lowRise(),guess:Math.max(...low.map(x=>+new Date(x.log.at(-1).at)))}];
}
// What waits on this person: 管理者権限以上 all of it; 顧客対応 the bookings they go to. 担当スタッフ cannot answer customers or do the
// papers and the money, so theirs is only the work not finished on site (Jobber's worker completes the visit, the office the rest).
const FIELD_LATE='作業完了の記録がありません。作業が済んでいたら、「作業を完了」を押してください。';
const mine=(me,role)=>x=>isAdmin(role)||!x.away&&involves(x.b,me)&&(opensBookings(role)||x.kind===BELL.workLate&&workVisits(x.b).some(v=>goes(v.staff,me)&&!dayDone(x.b,v.at)));
const said=role=>x=>!opensBookings(role)&&x.kind===BELL.workLate?{...x,text:FIELD_LATE}:x;
// Told once, and off 対応が必要 since someone opened them: only the bell still shows them.
export const openedChores=(me,role)=>openedNotices().filter(({b})=>isAdmin(role)||opensBookings(role)&&involves(b,me)).map(x=>bookingLine(role,x));
export function chores(me,role){
 const admin=isAdmin(role);
 return [
  // 担当の変更が必要 (a person off or late on an assigned booking): 管理者権限以上 only, who change the assignment; it opens on 割り当て.
  // The dashboard's 対応が必要 and the bell read this one list, so a line goes from both at once when it is put right.
  ...needsAction().filter(mine(me,role)).map(said(role)).map(x=>bookingLine(role,x)),
  // 人員の不足・シフトの未提出・打刻の修正の申請. They have no card for a chat (no ref).
  ...shiftChores(me,role),
  ...supplyChores(role),
  ...expenseAlerts(me,role).map(x=>({ref:{type:'expense',id:x.id},kind:x.kind,text:x.text,by:x.by,href:expenseHref(x.id),label:'経費を開く',id:choreId('expense',x.id,x.kind,x.t),since:x.t})),
  ...(admin?vehicleAlerts().map(a=>dueLine({ref:{type:'vehicle',id:a.v.id},kind:BELL.vehicle,text:a.text,href:vehicleHref(a.v.id),label:'車両を開く'},a.it.name,a.it.due,itemSince(a.it))):[]),
  ...licenceAlerts(admin?null:me).map(a=>dueLine({ref:{type:'licence',id:a.l.id},kind:BELL.licence,text:a.text,by:a.l.who,href:dueHref('licences',{id:a.l.id}),label:'スタッフの資格を開く'},'',a.l.due)),
  ...(role==='company_admin'?docAlerts().map(a=>dueLine({ref:{type:'doc',id:a.d.id},kind:BELL.doc,text:a.text,href:dueHref('docs',{id:a.d.id}),label:'会社の書類を開く'},'',latest(a.d).due)):[]),
 ];
}
// Where to ask about it in 社内チャット: a booking in its own conversation (ServiceTitan: the talk
// starts from the job); otherwise the person it is about (a 1:1 chat with the manager), else the
// group that handles that kind of thing. Returns a room id of rough-chat-store.
export function askRoom(ref,me,role){
 if(soloStaff())return 'me';
 if(ref.type==='booking')return BK+ref.id;
 // The person by number (an expense's 申請者 is byId): a new person with the name of one removed is someone else.
 const person=ref.type==='expense'?expenseById(ref.id)?.byId:ref.type==='licence'?assets.licences.find(l=>l.id===ref.id)?.who:'',self=!!person&&idOf(person)===idOf(me);
 if(isAdmin(role)&&person&&!self&&!teamOf(person))return dmId(me,person);
 return ref.type==='expense'||ref.type==='doc'?'office':ref.type==='licence'&&self?'office':'genba';
}
// 「チャットで相談」: 社内チャット in that room, with the thing's card ready to send.
export const askChatHref=(ref,me,role)=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:askRoom(ref,me,role),ref:ref.type+':'+ref.id}));
// 勤怠's 休暇の申請: the 1:1 chat with the other person (管理者 with the person who asked; they with whoever answered), its card ready,
// and what was written in the 取り消し window put in the box to send (2026-12-13 本人).
export const leaveChatHref=(a,me,role,say='')=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:dmId(me,askOther(a,me)),ref:'leave:'+a.id,...(say?{say}:{})}));

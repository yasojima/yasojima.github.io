import {needsAction,bookingHref,teamOf,AWAY_KIND} from './rough-bookings-view.js';
import {expenseAlerts,expenseHref,expenseById} from './rough-expenses-view.js';
import {vehicleAlerts,licenceAlerts,docAlerts,vehicleHref,dueHref,assets} from './rough-assets.js';
import {soloStaff,idOf} from './rough-staff.js';
import {dmId,BK} from './rough-chat-store.js';
import {routeHash} from '../core/router.js';
import {askOther} from './rough-shift-submit.js';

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
export function chores(me,role){
 const admin=isAdmin(role);
 return [
  // 担当の替えが必要 (a person off or late on an assigned booking): 管理者権限以上 only, who change the assignment; it opens on 割り当て.
  // The dashboard's 対応が必要 and the bell read this one list, so a line goes from both at once when it is put right.
  ...needsAction().filter(({b,kind})=>kind===AWAY_KIND?admin:admin||involves(b,me)).map(({b,kind,text,step,away})=>({ref:{type:'booking',id:b.no},kind,text,b,away,href:workHref(role,b.no,step),label:opensBookings(role)?'予約一覧で開く':'開く'})),
  ...expenseAlerts(me,role).map(x=>({ref:{type:'expense',id:x.id},kind:x.kind,text:x.text,by:x.by,href:expenseHref(x.id),label:'経費で開く'})),
  ...(admin?vehicleAlerts().map(a=>({ref:{type:'vehicle',id:a.v.id},kind:'車両の期限',text:a.text,href:vehicleHref(a.v.id),label:'車両で開く'})):[]),
  ...licenceAlerts(admin?null:me).map(a=>({ref:{type:'licence',id:a.l.id},kind:'資格の期限',text:a.text,by:a.l.who,href:dueHref('licences',{id:a.l.id}),label:'スタッフの資格で開く'})),
  ...(role==='company_admin'?docAlerts().map(a=>({ref:{type:'doc',id:a.d.id},kind:'書類の期限',text:a.text,href:dueHref('docs'),label:'会社の書類で開く'})):[]),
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

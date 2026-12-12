import {needsAction,bookingHref,teamOf} from './rough-bookings-view.js';
import {expenseAlerts,expenseHref,expenseById} from './rough-expenses-view.js';
import {vehicleAlerts,licenceAlerts,docAlerts,vehicleHref,assets} from './rough-assets.js';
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
export const workHref=(role,no)=>opensBookings(role)?bookingHref(no):routeHash(role,'/dashboard/',new URLSearchParams({rough:'1',no}));
export function chores(me,role){
 const admin=isAdmin(role);
 return [
  ...needsAction().filter(({b})=>admin||involves(b,me)).map(({b,kind,text})=>({ref:{type:'booking',id:b.no},kind,text,b,href:workHref(role,b.no),label:opensBookings(role)?'予約一覧で開く':'開く'})),
  ...expenseAlerts(me,role).map(x=>({ref:{type:'expense',id:x.id},kind:x.kind,text:x.text,by:x.by,href:expenseHref(x.id),label:'経費で開く'})),
  ...(admin?vehicleAlerts().map(a=>({ref:{type:'vehicle',id:a.v.id},kind:'車両の期限',text:a.text,href:vehicleHref(a.v.id),label:'車両の整備で開く'})):[]),
  ...licenceAlerts(admin?null:me).map(a=>({ref:{type:'licence',id:a.l.id},kind:'資格の期限',text:a.text,by:a.l.who,href:'#/licenses/?rough=1',label:'資格・許可証で開く'})),
  ...(role==='company_admin'?docAlerts().map(a=>({ref:{type:'doc',id:a.d.id},kind:'書類の期限',text:a.text,href:'#/company-documents/?rough=1',label:'登録書類で開く'})):[]),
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
// 「チャットで聞く」: 社内チャット in that room, with the thing's card ready to send.
export const askChatHref=(ref,me,role)=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:askRoom(ref,me,role),ref:ref.type+':'+ref.id}));
// 勤怠's 休みの申請: the 1:1 chat with the other person (管理者 with the person who asked; they with whoever answered), its card ready.
export const leaveChatHref=(a,me,role)=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:dmId(me,askOther(a,me)),ref:'leave:'+a.id}));

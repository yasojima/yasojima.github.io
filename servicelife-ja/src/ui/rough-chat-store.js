import {NOW,sampleBookings,teamOf} from './rough-bookings-view.js';
import {STAFF} from './rough-staff.js';
import {work} from './rough-work-store.js';

// The messages of 社内チャット, kept in one place so other screens can post into a chat
// (経費の修正依頼 and 「チャットで聞く」 put the thing's card there). Sample rows only, kept
// in this browser tab; nothing is sent. A message may carry ref {type,id}: a card that always
// shows the thing's current state, not a copy (rough-chores.js).
// seen: how far each person has read each chat ({person:{room:time}}), so unread counts and
// 既読 are per person, as the people are switched in the sample (権限).
const STORE='sukimakun-preview-chat-5';
export const T=s=>+new Date('2026-'+s.replace(' ','T'));
// A direct chat between two people has one id, whichever of the two opens it.
export const dmId=(a,b)=>'dm:'+[a,b].sort().join('|');
// media: the sample's stand-in photos (rough-media.js). Photos chosen in the sample are kept
// only while the page is open (photos below), like the receipts of 経費.
const MESSAGES=[
 {room:'all',who:'Alex Morgan',t:T('12-05 17:40'),text:'@全員 年末年始は12月29日〜1月3日を休みにします。予約フォームにも出します。'},
 {room:'all',who:'Priya Nair',t:T('12-05 17:52'),text:'了解です！'},
 {room:'genba',who:'Marcus Bell',t:T('12-07 16:20'),text:'@Alex Morgan 明日のHenry Wrightさんの引っ越し、2トン車の鍵は事務所に置いておきます。'},
 {room:'genba',who:'Alex Morgan',t:T('12-07 16:32'),text:'ありがとう。7:30に取りに行きます。'},
 {room:'genba',who:'Priya Nair',t:T('12-07 17:05'),text:'段ボール10枚、明日の朝に届ける件をタスクに入れました。@Marcus Bell お願いします。'},
 {room:'genba',who:'Kevin Doyle',t:T('12-07 17:20'),text:'@Alex Morgan 下見の写真です。玄関の階段が狭いので、冷蔵庫は2人で運ぶ必要があります。',ref:{type:'booking',id:'R-0000001019'},media:[{kind:'photo',subject:'stairs'}]},
 {room:'bk:R-0000001009',who:'Priya Nair',t:T('12-07 17:40'),text:'@担当 お客様から連絡がありました。車は建物の裏の搬入口に止めてほしいそうです。',ref:{type:'booking',id:'R-0000001009'}},
 {room:'bk:R-0000001009',who:'Marcus Bell',t:T('12-07 18:05'),text:'了解です。台車も2台持っていきます。'},
 {room:'office',who:'Priya Nair',t:T('12-06 10:00'),text:'Grace Kingさんの処分費の領収書、経費に入れました。'},
 {room:'me',who:'',t:T('12-06 18:10'),text:'来週の見積もりは、写真が届いたものから先に返す。'},
 {room:'me',who:'',t:T('12-07 17:30'),text:'明日のHenry Wrightさん：7:30に事務所で2トン車の鍵を取る。'},
 {room:dmId('Alex Morgan','Marcus Bell'),who:'Marcus Bell',t:T('12-07 12:00'),text:'12月11日（金）、家の用事で休みをもらえますか？シフトは休みに変えてあります。'},
].map((m,i)=>({id:'m'+(i+1),...m}));
// Where the others had read to, so 既読 shows both read and unread people.
const SEEN={'Marcus Bell':{genba:T('12-07 16:40'),all:T('12-06 08:00'),'bk:R-0000001009':T('12-07 18:05')},'Priya Nair':{genba:T('12-07 17:25'),all:T('12-06 08:00'),office:T('12-06 10:00')},'Kevin Doyle':{all:T('12-06 07:30')},'Jordan Rivera':{all:T('12-06 09:00')}};
const fresh=()=>({messages:structuredClone(MESSAGES),seen:structuredClone(SEEN),muted:{},enter:false,next:MESSAGES.length+1});
export const chat=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
// quiet: only remember it (marking a chat as read while it is open must not redraw every screen).
export const keepChat=(quiet=false)=>{try{sessionStorage.setItem(STORE,JSON.stringify(chat));}catch{/* kept until reload */}if(!quiet)dispatchEvent(new Event('rough-chat'));};
// Photos chosen in the sample: id → data URL (the page's rules allow data: images, not blob:).
export const photos=new Map();
export const lastTime=()=>Math.max(NOW,...chat.messages.map(m=>m.t));
export function postMessage(room,who,text,ref=null,extra={}){
 const m={id:'m'+chat.next++,room,who,t:lastTime()+6e4,text,...(ref?{ref}:{}),...extra};
 chat.messages.push(m);
 // Whoever writes has read the chat up to their own message.
 if(who)markSeen(who,room,m.t,false);
 keepChat();return m;
}
// Before this, everything counts as read (the sample starts in the middle of the week).
export const START=T('12-07 12:30');
export const seenBy=(person,room)=>chat.seen[person]?.[room]??START;
export function markSeen(person,room,t=lastTime(),save=true){const was=seenBy(person,room);(chat.seen[person]||(chat.seen[person]={}))[room]=Math.max(was,t);if(save)keepChat(true);}
// Messages in a chat that this person has not read yet (not their own, not deleted).
export const unreadIn=(person,room,mine=person)=>chat.messages.filter(m=>m.room===room&&m.who&&m.who!==mine&&!m.gone&&m.t>seenBy(person,room)).length;

// The chats. Groups come from 設定 › 社内チャットのグループ (members null = everyone); a 1:1 chat
// exists for every two people; a booking's conversation (bk:受付番号) is about one booking, as
// ServiceTitan's job conversations are: the people who go there, and whoever wrote in it or was
// called into it with @ (ServiceTitan: an @ adds the person to the conversation).
export const BK='bk:';
export const staffNames=()=>STAFF.map(x=>x.name);
export const groupMembers=g=>g.members?staffNames().filter(n=>g.members.includes(n)):staffNames();
export const bookingOfRoom=id=>id?.startsWith(BK)?sampleBookings().find(b=>b.no===id.slice(BK.length))||null:null;
export const assignedTo=b=>b?.staff?(teamOf(b.staff)||[b.staff]):[];
// The people a message calls: @名前, @全員 (everyone in the chat), and in a booking's conversation
// @担当 (the people assigned to the booking; Jobber's @assigned).
export function calledIn(m,members){
 const names=staffNames().filter(n=>m.text.includes('@'+n));
 if(m.text.includes('@全員'))names.push(...members);
 if(m.text.includes('@担当'))names.push(...assignedTo(bookingOfRoom(m.room)));
 return [...new Set(names)].filter(n=>n!==m.who);
}
export function roomMembers(id){
 if(id==='me')return [];
 if(id.startsWith('dm:'))return id.slice(3).split('|');
 const g=work.groups.find(x=>x.id===id);if(g)return groupMembers(g);
 const b=bookingOfRoom(id);if(!b)return [];
 const set=new Set(assignedTo(b));
 for(const m of chat.messages)if(m.room===id){if(m.who)set.add(m.who);for(const n of staffNames())if(m.text.includes('@'+n))set.add(n);}
 return staffNames().filter(n=>set.has(n));
}
// Who sees a chat: its members; a booking's conversation also the office (ServiceTitan: the office
// sees every conversation from the job's record). A one-person business has only マイチャット.
export function canSeeRoom(id,me,role){
 if(id==='me')return true;
 if(bookingOfRoom(id))return role!=='technician'||roomMembers(id).includes(me);
 return roomMembers(id).includes(me);
}
// Messages that call this person and are not read yet (自分宛て; the dashboard shows the count).
export const toMe=(m,me)=>!!m.who&&m.who!==me&&calledIn(m,roomMembers(m.room)).includes(me);
export const unreadToMe=(me,role)=>chat.messages.filter(m=>m.room!=='me'&&canSeeRoom(m.room,me,role)&&toMe(m,me)&&m.t>seenBy(me,m.room)).length;

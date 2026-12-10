import {NOW,sampleBookings,teamOf} from './rough-bookings-view.js';
import {STAFF} from './rough-staff.js';
import {work} from './rough-work-store.js';

// The messages of 社内チャット, kept in one place so other screens can post into a chat
// (経費の修正依頼 and 「チャットで聞く」 put the thing's card there). Sample rows only, kept
// in this browser tab; nothing is sent. A message may carry ref {type,id}: a card that always
// shows the thing's current state, not a copy (rough-chores.js).
// seen: how far each person has read each chat ({person:{room:time}}), so unread counts and
// 既読 are per person, as the people are switched in the sample (権限).
const STORE='sukimakun-preview-chat-7';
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
 // Older than 60 days: deleted when the sample opens (prune), as the server would. The task that
 // the 10-02 message gave (t5 in rough-tasks.js) stays.
 {room:'all',who:'Alex Morgan',t:T('09-21 08:30'),text:'@全員 10月からの新しい料金表を、事務所の棚に置きました。'},
 {room:'genba',who:'Alex Morgan',t:T('10-02 08:30'),text:'@Marcus Bell タスクをお願いします。',ref:{type:'task',id:'t5'}},
 {room:'office',who:'Jordan Rivera',t:T('09-30 16:00'),text:'9月分の請求書、全部送り終わりました。'},
 {room:'office',who:'Priya Nair',t:T('12-04 15:10'),text:'倉庫の写真です。年末に棚を整理します。',media:[{kind:'photo',subject:'room'}]},
 {room:'all',who:'Jordan Rivera',t:T('11-28 09:00'),text:'マットレスを運ぶ時のカバーを、倉庫の入口に置きました。',media:[{kind:'photo',subject:'mattress'}]},
].map((m,i)=>({id:'m'+(i+1),...m}));
// Where the others had read to, so 既読 shows both read and unread people.
const SEEN={'Marcus Bell':{genba:T('12-07 16:40'),all:T('12-06 08:00'),'bk:R-0000001009':T('12-07 18:05')},'Priya Nair':{genba:T('12-07 17:25'),all:T('12-06 08:00'),office:T('12-06 10:00')},'Kevin Doyle':{all:T('12-06 07:30')},'Jordan Rivera':{all:T('12-06 09:00')}};
const fresh=()=>({messages:structuredClone(MESSAGES),seen:structuredClone(SEEN),muted:{},enter:false,scheduled:[],pruned:{},pins:{},next:MESSAGES.length+1});
export const chat=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
// quiet: only remember it (marking a chat as read while it is open must not redraw every screen).
export const keepChat=(quiet=false)=>{try{sessionStorage.setItem(STORE,JSON.stringify(chat));}catch{/* kept until reload */}if(!quiet)dispatchEvent(new Event('rough-chat'));};
// Photos and files chosen in the sample: id → data URL (the page's rules allow data: images, not blob:).
export const photos=new Map();
// What may be attached (本人 2026-12-10): a chat takes text and images only, no video (heavy, and
// the messages go after 60 days anyway); a task takes images and small files such as PDF, and is
// kept. One file up to 10MB: a proposal for 本人 to decide (Chatwork's API takes 5MB a file; its
// screens give no number).
export const IMAGE_TYPES=['image/jpeg','image/png','image/gif','image/webp'];
export const TASK_TYPES=[...IMAGE_TYPES,'application/pdf'];
export const FILE_MAX=10*1024*1024;
export const fileSize=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB';
export const lastTime=()=>Math.max(NOW,...chat.messages.map(m=>m.t));
// A message is kept 60 days from when it was sent; then the server deletes it, oldest first
// (本人 2026-12-10「60日経過後に徐々に削除」, so nothing piles up; Chatwork's free plan shows 40 days).
// Tasks and the files on them are not messages, so they stay (本人「タスクは永久保存」).
// pruned: the chats that have lost messages this way, so the chat can say so at its top.
export const KEEP=60*864e5;
export const keptFrom=()=>lastTime()-KEEP;
function prune(){
 const from=keptFrom(),gone=chat.messages.filter(m=>m.t<from);if(!gone.length)return;
 chat.messages=chat.messages.filter(m=>m.t>=from);
 if(!chat.pruned)chat.pruned={};for(const m of gone)chat.pruned[m.room]=true;
}
export const hasPruned=room=>!!chat.pruned?.[room];
prune();
// Pinned chats, per person, in the order they were pinned (Chatwork's pins, without its limit of 5:
// 本人「無制限でいい」「ピン止めした順番から上に並んでいく」).
export const pinsOf=who=>chat.pins?.[who]||[];
export function togglePin(who,room){
 if(!chat.pins)chat.pins={};const list=pinsOf(who);
 chat.pins[who]=list.includes(room)?list.filter(r=>r!==room):[...list,room];keepChat();
}
export function postMessage(room,who,text,ref=null,extra={}){
 const m={id:'m'+chat.next++,room,who,t:lastTime()+6e4,text,...(ref?{ref}:{}),...extra};
 chat.messages.push(m);prune();
 // Whoever writes has read the chat up to their own message.
 if(who)markSeen(who,room,m.t,false);
 keepChat();if(!sending)sendDue();return m;
}
// 予約送信, as in Chatwork: 30 minutes to 60 days ahead, in steps of 10 minutes; it waits in the chat
// it was set in, where the writer sees, changes or deletes it, and goes out as a plain message at
// its time. The sample's clock is the newest message (lastTime), so it also goes out once a later
// message passes its time, or when the sample moves the clock to it (sendDue(at)).
export const SCHED_MIN=30*6e4,SCHED_MAX=60*864e5,SCHED_STEP=10*6e4;
export const schedFirst=()=>Math.ceil((lastTime()+SCHED_MIN)/SCHED_STEP)*SCHED_STEP;
export const scheduled=(room,who)=>(chat.scheduled||[]).filter(s=>s.room===room&&s.who===who).sort((a,b)=>a.at-b.at);
export function schedule(s){
 if(!chat.scheduled)chat.scheduled=[];
 if(!s.id)s.id='s'+chat.next++;
 if(!chat.scheduled.includes(s))chat.scheduled.push(s);
 keepChat();return s;
}
export function unschedule(s){chat.scheduled=(chat.scheduled||[]).filter(x=>x!==s);keepChat();}
let sending=false;
export function sendDue(now=lastTime()){
 if(sending)return;sending=true;
 try{for(const s of (chat.scheduled||[]).filter(x=>x.at<=now).sort((a,b)=>a.at-b.at)){
  chat.scheduled=chat.scheduled.filter(x=>x!==s);
  postMessage(s.room,s.who,s.text,s.ref||null,{...(s.extra||{}),t:s.at});
 }}finally{sending=false;}
}
// Before this, everything counts as read (the sample starts in the middle of the week).
export const START=T('12-07 12:30');
export const seenBy=(person,room)=>chat.seen[person]?.[room]??START;
export function markSeen(person,room,t=lastTime(),save=true){const was=seenBy(person,room);(chat.seen[person]||(chat.seen[person]={}))[room]=Math.max(was,t);if(save)keepChat(true);}
// Messages in a chat that this person has not read yet (not their own, not deleted).
export const unreadIn=(person,room,mine=person)=>chat.messages.filter(m=>m.room===room&&m.who&&m.who!==mine&&!m.gone&&m.t>seenBy(person,room)).length;
// 未読 (the message's …): this message and those after it are unread again (Chatwork's API: 「ここで
// 指定したID以降のメッセージを未読にします」), so the count in the list comes back.
export function markUnread(person,room,t){(chat.seen[person]||(chat.seen[person]={}))[room]=t-1;keepChat();}
// ブックマーク: per person, with when it was added (the list shows the newest first).
export const bookmarksOf=who=>(chat.bookmarks?.[who]||[]).filter(b=>chat.messages.some(m=>m.id===b.id)).sort((a,b)=>b.at-a.at);
export const isBookmarked=(who,id)=>!!chat.bookmarks?.[who]?.some(b=>b.id===id);
let marks=0;
export function toggleBookmark(who,id){
 if(!chat.bookmarks)chat.bookmarks={};const list=chat.bookmarks[who]||[];
 chat.bookmarks[who]=list.some(b=>b.id===id)?list.filter(b=>b.id!==id):[...list,{id,at:lastTime()+(++marks)}];keepChat();
}
// テンプレート (タスクを追加): the text of a task, per person. Chatwork's official pages do not say what
// a template keeps, so the draft keeps the text only.
const TEMPLATES=['2トン車の点検を予約する','お客様に見積もりの返事をする','作業の前後の写真をチャットに送る'];
export const templatesOf=who=>chat.templates?.[who]||TEMPLATES;
export function saveTemplates(who,list){if(!chat.templates)chat.templates={};chat.templates[who]=list;keepChat(true);}
// 更新 (本人「サーバーで詰まってる可能性もあったりするから、それを強制的に読み込む」): read what is
// kept again. In production this asks the server; the sample reads this tab's copy.
export function reloadChat(){
 const raw=sessionStorage.getItem(STORE);if(raw===null)return;
 const saved=JSON.parse(raw);for(const k of Object.keys(chat))delete chat[k];Object.assign(chat,saved);prune();
}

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

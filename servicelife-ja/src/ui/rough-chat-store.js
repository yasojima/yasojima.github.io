import {NOW,sampleBookings,teamOf} from './rough-bookings-view.js';
import {STAFF,idOf,nameOf,soloStaff} from './rough-staff.js';
import {work,keepWork} from './rough-work-store.js';
import {roughOn} from './rough-mode.js';

// The messages of 社内チャット, kept in one place so other screens can post into a chat
// (経費の修正依頼 and 「チャットで相談」 put the thing's card there). Sample rows only, kept
// in this browser tab; nothing is sent. A message may carry ref {type,id}: a card that always
// shows the thing's current state, not a copy (rough-chores.js).
// seen: how far each person has read each chat ({person:{room:time}}), so unread counts and
// 既読 are per person, as the people are switched in the sample (権限).
// People are kept by their number (ID, rough-staff.js), as tasks are: who wrote a message, who it
// calls (to), 既読・通知・ピン止め・ブックマーク・テンプレート per person, the two people of a 1:1 chat
// and a group's members. So a new name, or a new person with the name of one removed, never takes
// another person's messages or chats; the screen shows the name the number has now (nameOf). The
// samples, and a tab kept before the numbers, name the person: they move to the number when read.
// Every function here takes a person by name or by number.
const STORE='sukimakun-preview-chat-9';
export const T=s=>+new Date('2026-'+s.replace(' ','T'));
const pid=x=>x?idOf(x):'';
// A direct chat between two people has one id, whichever of the two opens it: their two numbers.
export const dmId=(a,b)=>'dm:'+[pid(a),pid(b)].sort().join('|');
// A chat's id as kept now (a 1:1 chat named by names before the numbers moves to the numbers).
export const roomKey=id=>id?.startsWith('dm:')?dmId(...id.slice(3).split('|')):id;
// The people a message calls (@名前), kept with it by number (to), so the call stays with the person when the name changes.
// They are the people chosen (宛先, a reply, an invite: their numbers) whose @名前 is still in the words; the name alone
// decides nothing (a new person may have the name of one removed). The samples, and a writer that names no one chosen
// (経費の修正依頼), are read by the name of a person on the staff now. @全員 and @担当 are worked out when read (calledIn).
// A name is called only when @名前 ends there: a space, the end of the words, さん・様, or a mark (、。,.!? and ！？):
// 「@Kevin Doyleさん」 calls Kevin Doyle, and 「@Kevin Doyle」 does not call 「Kevin D」.
export const callsName=(text,name)=>!!name&&new RegExp('@'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\s|$|さん|様|[、。,.!?！？])').test(String(text||''));
export const mentionIds=text=>STAFF.filter(s=>callsName(text,s.name)).map(s=>s.id);
const chosenIn=(text,ids)=>[...new Set(ids.map(pid))].filter(id=>id&&callsName(text,nameOf(id)));
// media: the sample's stand-in photos (rough-media.js). Photos chosen in the sample are kept
// only while the page is open (photos below), like the receipts of 経費.
const MESSAGES=[
 {room:'all',who:'Alex Morgan',t:T('12-05 17:40'),text:'@全員 年末年始は12月29日〜1月3日を休みにします。予約フォームにも出します。'},
 {room:'all',who:'Priya Nair',t:T('12-05 17:52'),text:'了解です！'},
 {room:'genba',who:'Marcus Bell',t:T('12-07 16:20'),text:'@Alex Morgan 明日のHenry Wrightさんの不用品回収、2トン車の鍵は事務所に置いておきます。'},
 {room:'genba',who:'Alex Morgan',t:T('12-07 16:32'),text:'ありがとう。7:30に取りに行きます。'},
 {room:'genba',who:'Priya Nair',t:T('12-07 17:05'),text:'段ボール10枚、明日の朝に届ける件をタスクに入れました。@Marcus Bell お願いします。'},
 {room:'genba',who:'Kevin Doyle',t:T('12-07 17:20'),text:'@Alex Morgan 今日の現場の写真です。玄関の階段が狭いので、冷蔵庫は2人で運ぶ必要があります。',ref:{type:'booking',id:'R-0000001029'},media:[{kind:'photo',subject:'stairs'}]},
 {room:'bk:R-0000001009',who:'Priya Nair',t:T('12-07 17:40'),text:'@担当 お客様から連絡がありました。車は建物の裏の搬入口に止めてほしいそうです。',ref:{type:'booking',id:'R-0000001009'}},
 {room:'bk:R-0000001009',who:'Marcus Bell',t:T('12-07 18:05'),text:'了解です。台車も2台持っていきます。'},
 {room:'office',who:'Priya Nair',t:T('12-06 10:00'),text:'Grace Kingさんの処分費の領収書、経費に入れました。'},
 {room:'me',who:'',t:T('12-06 18:10'),text:'来週の見積もりは、写真が届いたものから先に返す。'},
 {room:'me',who:'',t:T('12-07 17:30'),text:'明日のHenry Wrightさん：7:30に事務所で2トン車の鍵を取る。'},
 {room:dmId('Alex Morgan','Marcus Bell'),who:'Marcus Bell',t:T('12-07 12:00'),text:'12月11日（金）、家の用事で休みをもらえますか？シフトは休みに変えてあります。'},
 {room:dmId('Alex Morgan','Kevin Doyle'),who:'Alex Morgan',t:T('12-07 17:30'),text:'この日の出勤を、12月8日（火）に移せますか？人数が足りないためです。',ref:{type:'shift',id:idOf('Kevin Doyle')+'|2026-12-09'}},
 // Older than 60 days: deleted when the sample opens (prune), as the server would. The task that
 // the 10-02 message gave (t5 in rough-tasks.js) stays.
 {room:'all',who:'Alex Morgan',t:T('09-21 08:30'),text:'@全員 10月からの新しい料金表を、事務所の棚に置きました。'},
 {room:'genba',who:'Alex Morgan',t:T('10-02 08:30'),text:'@Marcus Bell タスクをお願いします。',ref:{type:'task',id:'t5'}},
 {room:'office',who:'Jordan Rivera',t:T('09-30 16:00'),text:'9月分の請求書、全部送り終わりました。'},
 {room:'office',who:'Priya Nair',t:T('12-04 15:10'),text:'倉庫の写真です。年末に棚を整理します。',media:[{kind:'photo',subject:'room'}]},
 {room:'all',who:'Jordan Rivera',t:T('11-28 09:00'),text:'マットレスを運ぶ時のカバーを、倉庫の入口に置きました。',media:[{kind:'photo',subject:'mattress'}]},
 // What was said about a task: each keeps the task it is about (replyRef), so it stands in the chat and beside the task alike.
 {room:'genba',who:'Marcus Bell',t:T('12-05 15:10'),text:'いつもの店は売り切れでした。月曜日に、別の店で買います。',replyRef:{type:'task',id:'t5'}},
 {room:'genba',who:'Alex Morgan',t:T('12-05 15:22'),text:'お願いします。長さは10mの物を2本です。',replyRef:{type:'task',id:'t5'}},
 {room:'genba',who:'Marcus Bell',t:T('12-07 08:05'),text:'今日の帰りに寄ります。',replyRef:{type:'task',id:'t5'}},
 {room:'genba',who:'Marcus Bell',t:T('12-06 09:10'),text:'@Alex Morgan タスクをお願いします。',ref:{type:'task',id:'t2'}},
 {room:'genba',who:'Marcus Bell',t:T('12-06 09:12'),text:'右の後ろのタイヤが減っています。前の2本はまだ大丈夫です。',replyRef:{type:'task',id:'t2'}},
 {room:'genba',who:'Alex Morgan',t:T('12-06 11:40'),text:'分かりました。木曜日の午後なら、車を出せますか？',replyRef:{type:'task',id:'t2'}},
 {room:'genba',who:'Marcus Bell',t:T('12-06 12:02'),text:'午後は空いています。14:00より後でお願いします。',replyRef:{type:'task',id:'t2'}},
 {room:'office',who:'Priya Nair',t:T('12-04 15:20'),text:'@Jordan Rivera タスクをお願いします。',ref:{type:'task',id:'t7'}},
 {room:'office',who:'Jordan Rivera',t:T('12-04 16:05'),text:'8枚のうち、5枚を確かめました。',replyRef:{type:'task',id:'t7'}},
].map((m,i)=>({id:'m'+(i+1),...m}));
// Where the others had read to, so 既読 shows both read and unread people.
const SEEN={'Marcus Bell':{genba:T('12-07 16:40'),all:T('12-06 08:00'),'bk:R-0000001009':T('12-07 18:05')},'Priya Nair':{genba:T('12-07 17:25'),all:T('12-06 08:00'),office:T('12-06 10:00')},'Kevin Doyle':{all:T('12-06 07:30')},'Jordan Rivera':{all:T('12-06 09:00')}};
const fresh=()=>({messages:structuredClone(MESSAGES),seen:structuredClone(SEEN),muted:{},enter:false,scheduled:[],pruned:{},pins:{},next:MESSAGES.length+1});
// Names to numbers (see above). Kept per person: the same person under a name and a number come together.
function byIds(c){
 const per=(o,join,inner=v=>v)=>{const out={};for(const [k,v] of Object.entries(o||{})){const id=pid(k),x=inner(v);out[id]=id in out?join(out[id],x):x;}return out;};
 const rooms=(o,join)=>{const out={};for(const [k,v] of Object.entries(o||{})){const id=roomKey(k);out[id]=id in out?join(out[id],v):v;}return out;};
 for(const m of c.messages){m.who=pid(m.who);m.room=roomKey(m.room);if(m.quote)m.quote.who=pid(m.quote.who);if(!m.to)m.to=mentionIds(m.text);}
 for(const x of c.scheduled||[]){x.who=pid(x.who);x.room=roomKey(x.room);}
 c.seen=per(c.seen,(a,b)=>rooms({...a,...b},Math.max),v=>rooms(v,Math.max));
 c.muted=per(c.muted,(a,b)=>({...a,...b}),v=>rooms(v,(a,b)=>a||b));
 c.pins=per(c.pins,(a,b)=>[...new Set([...a,...b])],v=>[...new Set(v.map(roomKey))]);
 c.bookmarks=per(c.bookmarks,(a,b)=>[...a,...b.filter(x=>!a.some(y=>y.id===x.id))]);
 c.templates=per(c.templates,(a,b)=>[...new Set([...a,...b])]);
 c.pruned=rooms(c.pruned,(a,b)=>a||b);
 // A group's members are kept in 設定's list: when names moved to numbers there, that list is kept too.
 const was=JSON.stringify(work.groups);for(const g of work.groups)if(g.members)g.members=[...new Set(g.members.map(pid))];
 if(JSON.stringify(work.groups)!==was)keepWork();
 return c;
}
export const chat=(()=>{try{return byIds(JSON.parse(sessionStorage.getItem(STORE))||fresh());}catch{return byIds(fresh());}})();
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
// The sample's messages are kept from the first time they are read, as the server has them: the
// people in them stay the numbers they were written by, whatever names are changed later in 設定.
// A tab kept before the numbers is kept again as soon as its names have moved to the numbers.
const keepMoved=()=>{if(!roughOn())return;try{if(sessionStorage.getItem(STORE)!==JSON.stringify(chat))keepChat(true);}catch{/* kept until reload */}};
keepMoved();
// 「見本を最初に戻す」 (rough-sample-reset): the messages start again, kept again as when first read (設定's groups are the
// samples again by then: rough-work-store.js).
addEventListener('rough-sample-reset',()=>{
 try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}photos.clear();
 const first=byIds(fresh());for(const k of Object.keys(chat))delete chat[k];Object.assign(chat,first);prune();keepMoved();dispatchEvent(new Event('rough-chat'));
});
// 「チャット」か「一覧」 (2026-12-25 本人 18番: 使いやすい形は人によって違う): the look each person chose last, kept on this device by their number.
const LOOK='sukimakun-chat-look';
const looks=()=>{try{return JSON.parse(localStorage.getItem(LOOK))||{};}catch{return {};}};
export const lookOf=who=>looks()[pid(who)]==='list'?'list':'chat';
export const keepLook=(who,look)=>{try{localStorage.setItem(LOOK,JSON.stringify({...looks(),[pid(who)]:look}));}catch{/* kept until reload */}};
// The messages about one task, in the order they were sent: the one it was made from, the one that gave it, what was said about it, and
// the answers to any of these. The same messages stand in the task's chat.
export function taskTalk(t){
 const ids=new Set(t.msg?[t.msg]:[]),of=r=>r?.type==='task'&&r.id===t.id;
 return chat.messages.filter(m=>m.room===t.room).sort((a,b)=>a.t-b.t).filter(m=>{if(!ids.has(m.id)&&!of(m.ref)&&!of(m.replyRef)&&!ids.has(m.reply))return false;ids.add(m.id);return true;});
}
// Pinned chats, per person, in the order they were pinned (Chatwork's pins, without its limit of 5:
// 本人「無制限でいい」「ピン止めした順番から上に並んでいく」).
export const pinsOf=who=>chat.pins?.[pid(who)]||[];
export function togglePin(who,room){
 if(!chat.pins)chat.pins={};const list=pinsOf(who);room=roomKey(room);
 chat.pins[pid(who)]=list.includes(room)?list.filter(r=>r!==room):[...list,room];keepChat();
}
// who: the writer ('' in マイチャット and for a one-person business).
export function postMessage(room,who,text,ref=null,extra={}){
 room=roomKey(room);who=pid(who);
 const {to:chosen,...rest}=extra,m={id:'m'+chat.next++,room,who,t:lastTime()+6e4,text,...(ref?{ref}:{}),...rest,to:chosen?chosenIn(text,chosen):mentionIds(text)};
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
export const scheduled=(room,who)=>(chat.scheduled||[]).filter(s=>s.room===roomKey(room)&&s.who===pid(who)).sort((a,b)=>a.at-b.at);
export function schedule(s){
 if(!chat.scheduled)chat.scheduled=[];s.who=pid(s.who);s.room=roomKey(s.room);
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
export const seenBy=(person,room)=>chat.seen[pid(person)]?.[roomKey(room)]??START;
export function markSeen(person,room,t=lastTime(),save=true){const was=seenBy(person,room);(chat.seen[pid(person)]||(chat.seen[pid(person)]={}))[roomKey(room)]=Math.max(was,t);if(save)keepChat(true);}
// Messages in a chat that this person has not read yet (not their own, not deleted).
export const unreadIn=(person,room,mine=person)=>chat.messages.filter(m=>m.room===roomKey(room)&&m.who&&m.who!==pid(mine)&&!m.gone&&m.t>seenBy(person,room)).length;
// 未読 (the message's …): this message and those after it are unread again (Chatwork's API: 「ここで
// 指定したID以降のメッセージを未読にします」), so the count in the list comes back.
export function markUnread(person,room,t){(chat.seen[pid(person)]||(chat.seen[pid(person)]={}))[roomKey(room)]=t-1;keepChat();}
// ブックマーク: per person, with when it was added (the list shows the newest first).
export const bookmarksOf=who=>(chat.bookmarks?.[pid(who)]||[]).filter(b=>chat.messages.some(m=>m.id===b.id)).sort((a,b)=>b.at-a.at);
export const isBookmarked=(who,id)=>!!chat.bookmarks?.[pid(who)]?.some(b=>b.id===id);
let marks=0;
export function toggleBookmark(who,id){
 if(!chat.bookmarks)chat.bookmarks={};const list=chat.bookmarks[pid(who)]||[];
 chat.bookmarks[pid(who)]=list.some(b=>b.id===id)?list.filter(b=>b.id!==id):[...list,{id,at:lastTime()+(++marks)}];keepChat();
}
// テンプレート (タスクを追加): the text of a task, per person. Chatwork's official pages do not say what
// a template keeps, so the draft keeps the text only.
const TEMPLATES=['2トン車の点検を予約する','お客様に見積もりの返事をする','作業の前後の写真をチャットに送る'];
export const templatesOf=who=>chat.templates?.[pid(who)]||TEMPLATES;
export function saveTemplates(who,list){if(!chat.templates)chat.templates={};chat.templates[pid(who)]=list;keepChat(true);}
// 更新 (本人「サーバーで詰まってる可能性もあったりするから、それを強制的に読み込む」): read what is
// kept again. In production this asks the server; the sample reads this tab's copy.
export function reloadChat(){
 const raw=sessionStorage.getItem(STORE);if(raw===null)return;
 const saved=byIds(JSON.parse(raw));for(const k of Object.keys(chat))delete chat[k];Object.assign(chat,saved);prune();keepMoved();
}

// The chats. Groups come from 設定 › 社内チャットのグループ (members null = everyone); a 1:1 chat
// exists for every two people; a booking's conversation (bk:受付番号) is about one booking, as
// ServiceTitan's job conversations are: the people who go there, and whoever wrote in it or was
// called into it with @ (ServiceTitan: an @ adds the person to the conversation).
export const BK='bk:';
// The people of the business, by number; and the people of a group (null = everyone).
export const staffIds=()=>STAFF.map(x=>x.id);
export const groupMembers=g=>g.members?staffIds().filter(id=>g.members.some(x=>pid(x)===id)):staffIds();
export const bookingOfRoom=id=>id?.startsWith(BK)?sampleBookings().find(b=>b.no===id.slice(BK.length))||null:null;
// The people assigned to a booking, by number (a booking names its staff or team).
export const assignedTo=b=>b?.staff?(teamOf(b.staff)||[b.staff]).map(pid):[];
// The people a message calls, by number: @名前 (kept as to), @全員 (everyone in the chat), and in a
// booking's conversation @担当 (the people assigned to the booking; Jobber's @assigned).
export function calledIn(m,members){
 const ids=[...(m.to||mentionIds(m.text))];
 if(m.text?.includes('@全員'))ids.push(...members);
 if(m.text?.includes('@担当'))ids.push(...assignedTo(bookingOfRoom(m.room)));
 return [...new Set(ids)].filter(n=>n!==m.who);
}
// A message's words changed (編集): the people it called stay called while their @名前 is still there; a name written
// anew calls the person on the staff with it, unless someone already called has that name.
export function rewrite(m,text){const kept=chosenIn(text,m.to||[]),names=kept.map(nameOf);
 m.text=text;m.to=[...kept,...mentionIds(text).filter(id=>!kept.includes(id)&&!names.includes(nameOf(id)))];m.edited=true;keepChat();}
// The people in a chat, by number.
export function roomMembers(id){
 id=roomKey(id);
 if(id==='me')return [];
 if(id.startsWith('dm:'))return id.slice(3).split('|');
 const g=work.groups.find(x=>x.id===id);if(g)return groupMembers(g);
 const b=bookingOfRoom(id);if(!b)return [];
 const set=new Set(assignedTo(b));
 for(const m of chat.messages)if(m.room===id){if(m.who)set.add(m.who);for(const n of m.to||mentionIds(m.text))set.add(n);}
 return staffIds().filter(n=>set.has(n));
}
// Who sees a chat: its members; a booking's conversation also the office (ServiceTitan: the office
// sees every conversation from the job's record). A one-person business has only マイチャット.
export function canSeeRoom(id,me,role){
 id=roomKey(id);me=pid(me);
 if(id==='me')return true;
 if(bookingOfRoom(id))return role!=='technician'||roomMembers(id).includes(me);
 return roomMembers(id).includes(me);
}
// The chats a person opens, and each one's name as they see it: the groups they are in, then a 1:1 chat with everyone; and the
// conversations of bookings with a message in them (and now, the one that is open).
export const plainRooms=(me,role)=>soloStaff()?['me']:[...work.groups.map(g=>g.id).filter(id=>canSeeRoom(id,me,role)),...staffIds().filter(n=>n!==pid(me)).map(n=>dmId(me,n)).filter(id=>roomMembers(id).includes(pid(me)))];
export const bookingRooms=(me,role,now='')=>soloStaff()?[]:[...new Set([...chat.messages.map(m=>m.room),now].filter(id=>id?.startsWith(BK)))].filter(id=>bookingOfRoom(id)&&canSeeRoom(id,me,role));
export function roomLabel(id,me){
 if(id==='me')return 'マイチャット';if(id.startsWith('dm:'))return nameOf(roomMembers(id).find(n=>n!==pid(me))||'');
 const b=bookingOfRoom(id);return b?b.no+'　'+b.name+' 様':work.groups.find(g=>g.id===id)?.label||'';
}
// Messages that call this person and are not read yet (自分宛て; the dashboard shows the count).
export const toMe=(m,me)=>!!m.who&&m.who!==pid(me)&&calledIn(m,roomMembers(m.room)).includes(pid(me));
export const unreadToMe=(me,role)=>chat.messages.filter(m=>m.room!=='me'&&canSeeRoom(m.room,me,role)&&toMe(m,me)&&m.t>seenBy(me,m.room)).length;

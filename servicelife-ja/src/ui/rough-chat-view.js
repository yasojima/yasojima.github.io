import {headInfo} from './rough-head.js';
import {searchBox} from './rough-search.js';
import {el,button,icon} from './elements.js';
import {toast,field,askDelete,confirmPopup,companyDay,infoTip} from './rough-settings-view.js';
import {tasks,taskById,solo,canSeeTask,canGiveTasks,setTaskDone,reloadTasks,samePerson} from './rough-tasks.js';
import {plainRooms as roomsOf,bookingRooms as bookingRoomsOf,roomLabel,chat,keepChat,postMessage,roomKey,rewrite,photos,seenBy,markSeen,markUnread,unreadIn,BK,staffIds,bookingOfRoom,assignedTo,roomMembers,canSeeRoom,toMe,lastTime,SCHED_MIN,SCHED_MAX,schedFirst,scheduled,schedule,unschedule,sendDue,hasPruned,pinsOf,togglePin,IMAGE_TYPES,FILE_MAX,fileSize,bookmarksOf,isBookmarked,toggleBookmark,reloadChat,callsName,taskTalk,lookOf,keepLook} from './rough-chat-store.js';
import {work,keepWork} from './rough-work-store.js';
import {when,sampleBookings,bookingHref,openMenu} from './rough-bookings-view.js';
import {chores,involves,isAdmin,opensBookings} from './rough-chores.js';
import {assets,vehicleAlerts} from './rough-assets.js';
import {mediaStrip} from './rough-media.js';
import {line,tool,pad,ymd} from './rough-chat-parts.js';
import {openFile,readFiles} from './rough-chat-open.js';
import {staffAvatar,idOf,nameOf} from './rough-staff.js';
import {taskCtx,taskWindow} from './rough-chat-taskform.js';
import {taskList} from './rough-chat-tasklist.js';
import {columnEdge} from './rough-edge.js';
import {switchGroup} from './rough-topbar.js';
import {openFileBoard} from './rough-chat-files.js';
import {CARDS,cardName,refCard,stamp,dialog} from './rough-chat-cards.js';
import {shiftPicks} from './rough-shift-submit.js';
import {readDates,dateHint,dateTag} from './rough-chat-dates.js';
import {countryRule} from './rough-country.js';
import {noteAdjust} from './rough-adjust.js';

// Rough of 社内チャット. The layout is Chatwork's (本人 2026-12-10「その通りに並べてあげた方がわかりやすい」):
// on top the search and ファイル管理; below it チャット／TO／ブックマーク over the chats, and the chat's name, pin, people, search
// and files over the messages.
// 「チャット｜一覧」 in the page's head (2026-12-25 本人 18番) changes how the same things are looked at: the talk, or every task a line
// (rough-chat-tasklist.js, after Backlog). A task opened there has its part of the talk on the right, with the same messages and
// message box as the chat (main moves between the two), so nothing is kept twice. Each person's choice is remembered.
// How it works is copied from the big tools, each point with its source in
// 運用記録/20261210_社内チャットの競合調査/調査結果.md:
// - chats: groups (設定 › 社内チャットのグループ), a 1:1 chat for every two people, and a conversation
//   for each booking (ServiceTitan's job conversations; the office sees all of them, field staff
//   the ones they are in; an @ calls a person into it). A one-person business has マイチャット only.
// - messages: @名前・@全員, and @担当 in a booking's conversation (Jobber's @assigned); photos;
//   返信・引用・ブックマーク and …（コピー・未読・タスク）on each message (Chatwork); a card of a 用事
//   that always shows the thing as it is now (rough-chores.js);
//   editing ("編集済み") and deleting one's own (Connecteam・Chatwork); 既読 of one's own messages
//   (Connecteam); messages to me shown green (Chatwork); search (Chatwork).
// - the list: unread counts, the filters 未読あり・自分宛ての未読あり・自分のタスクあり (Chatwork),
//   すべて既読にする (Housecall Pro), 通知を切る per chat (Connecteam: @ still reaches the person).
// - tasks (rough-tasks.js): in the timeline as a card, given to one or several people (one task each),
//   期限なし・日付・時刻, tied to a booking, done by the person or the one who asked. The dashboard shows the same tasks.
// Sample rows only, kept in this browser tab; nothing is sent.
const dayOf=t=>ymd(new Date(t)),hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
const groupMark=()=>el('span',{class:'rough-chat-avatar is-group','aria-hidden':'true'},icon('users'));
const bookingMark=()=>el('span',{class:'rough-chat-avatar is-booking','aria-hidden':'true'},icon('calendar-check'));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const NO=/^R-\d{10}$/;
// The date words (「明日」「来週の土曜日」, rough-chat-dates.js) get the real date beside them, read from the day the words were
// sent (t) on the business's clock (会社情報のタイムゾーン), and 5/12 in the order of its country (rough-country.js), so whoever
// reads it later sees the day the writer meant.
function dated(text,t){
 const list=readDates(text,companyDay(t),countryRule('dateOrder'));if(!list.length)return [text];
 const out=[];let at=0;
 for(const x of list){if(x.start>at)out.push(text.slice(at,x.start));
  if(!x.warn&&dateTag(x)===x.word){out.push(x.word);at=x.end;continue;}
  out.push(el('span',{class:'rough-chat-dateword'},x.word),el('span',{class:'rough-chat-datetag'+(x.warn?' is-warn':''),text:x.warn?'！'+x.warn:dateTag(x)}));at=x.end;}
 if(at<text.length)out.push(text.slice(at));return out;
}
// @名前・@全員・@担当 stand out; a 受付番号 opens that booking (for the roles that open 予約一覧); dates as above.
function richText(text,role,t){
 const keys=['全員','担当',...staffIds().map(nameOf)].map(n=>'@'+n).sort((a,b)=>b.length-a.length);
 return text.split(new RegExp('('+[...keys.map(esc),'R-\\d{10}'].join('|')+')')).filter(Boolean).flatMap(part=>
  keys.includes(part)?[el('span',{class:'rough-chat-mention',text:part})]:NO.test(part)&&opensBookings(role)?[el('a',{class:'rough-chat-no',href:bookingHref(part),text:part})]:dated(part,t));
}
// 引用 (Chatwork's [qt]): who wrote it, when, and the words, kept with the message that quotes it; then the card the quoted
// message carried (extra: the card, or its name above the message box), so the quote keeps what it was about.
const quoteBlock=(q,extra='')=>el('blockquote',{class:'rough-chat-qt'},el('div',{class:'rough-chat-qthead'},staffAvatar(nameOf(q.who),22),el('strong',{text:nameOf(q.who)}),el('time',{text:stamp(q.t)})),el('p',{},...dated(q.text||'',q.t)),extra);
const sameRef=(a,b)=>!!a&&!!b&&a.type===b.type&&a.id===b.id;
// The card of the message replied to or quoted (its own, or the one it was itself a reply about), so a reply carries the
// case it answers (本人 2026-12-13「何の件への返事か」) even when the words of the reply say nothing of it.
const caseOf=m=>{const ref=m&&(m.ref||m.replyRef);return ref&&CARDS[ref.type]?{type:ref.type,id:ref.id}:null;};
const refChip=ref=>ref?el('span',{class:'rough-chat-replycard'},icon(CARDS[ref.type].icon),el('span',{text:cardName(ref)})):'';
const SETTINGS='#/settings/?rough=1&panel=chat-groups';
const HEAD_TIP='スタッフどうしで連絡し、タスクを頼み合う画面です。\n\n・チャット：話しながら、その場でタスクを頼みます。\n・一覧：だれが何をいつまでにするかを、1行ずつ見ます。\n\nどちらで見ても、中身は同じです。\n次に開いた時も、選んだ見え方で出ます。';


// me is the person's name, as the other screens take it; the chat keeps people by number (I, and
// what rough-chat-store.js gives back), and shows each number's name now (nameOf).
export function roughChatView(me,role='company_admin',query=new URLSearchParams()){
 const I=idOf(me),one=solo(),names=()=>staffIds(),giving=!one&&canGiveTasks(role);
 const face=(x,size)=>staffAvatar(nameOf(x),size),writer=m=>m.who?nameOf(m.who):me;
 const label=id=>roomLabel(id,me),plainRooms=()=>roomsOf(me,role),bookingRooms=()=>bookingRoomsOf(me,role,room);
 const known=id=>!!id&&(plainRooms().includes(id)||(!one&&!!bookingOfRoom(id)&&canSeeRoom(id,me,role)));
 const seeRoom=id=>one?id==='me':id!=='me'&&canSeeRoom(id,me,role)&&(!id.startsWith(BK)||!!bookingOfRoom(id));
 const muted=id=>!!chat.muted?.[I]?.[id];
 // A task is in the chat it was put in, and in the conversation of its booking.
 const inRoom=(t,id)=>t.room===id||(!!bookingOfRoom(id)&&t.ref?.type==='booking'&&BK+t.ref.id===id);
 const roomTasks=id=>tasks().filter(t=>canSeeTask(t,me,role)&&(one||inRoom(t,id)));
 const openTasksOf=id=>roomTasks(id).filter(t=>!t.done).length;
 const myOpenTasks=()=>tasks().filter(t=>!t.done&&canSeeTask(t,me,role)&&(one||samePerson(t.who,me)));
 let room=one?'me':known('genba')?'genba':plainRooms()[0],tab=one?'chats':query.get('tab')==='to'?'to':query.get('tab')==='bookmarks'?'bookmarks':'chats';
 // adjusting: the day or the ask 「チャットで相談」 of 勤怠 came with; sending its card turns it 調整中 (rough-adjust.js).
 let adjusting=null,filter='all',search='',searchRoom='',attach=null,replyTo=null,quoteOf=null,flash='',toBottom=true,heldUnread='',acting='';
 // look: チャット or 一覧. taskId: the task opened in 一覧; while it is, room is the task's chat, and home the chat to go back to.
 let look='chat',taskId='',home='';
 const opened=()=>{const t=look==='list'&&taskId?taskById(taskId):null;return t&&canSeeTask(t,me,role)?t:null;};
 const canRoom=id=>known(id);
 const drafts=new Map(),draftKey=()=>opened()?'task':'chat';
 const pending=[],receipts=new Set();
 const node=el('section',{class:'dashboard-content rough-tool rough-chat'});
 const topbar=el('header',{class:'rough-chat-topbar'});
 const tabs=el('div',{class:'rough-chat-tabs',role:'tablist','aria-label':'一覧の切り替え'}),tools=el('div',{class:'rough-chat-listtools'}),list=el('nav',{class:'rough-chat-rooms','aria-label':'チャットの一覧'});
 const head=el('header',{class:'rough-chat-head'}),feed=el('div',{class:'rough-chat-feed',role:'log','aria-live':'polite'});
 const box=el('textarea',{rows:'2','aria-label':'メッセージ'});
 const enter=el('input',{type:'checkbox'});enter.checked=chat.enter;enter.addEventListener('change',()=>{chat.enter=enter.checked;keepChat(true);paintHint();});
 const send=button('送信',()=>post(),{class:'primary rough-chat-sendbtn'});
 const pick=el('div',{class:'rough-chat-pick rough-chat-topick',hidden:true}),cards=el('div',{class:'rough-chat-pick rough-chat-cardpick',hidden:true});
 // ▼ right of 送信 (Chatwork): 日時を指定して送信. 予約中: the writer's messages waiting in this chat.
 const LATER='日時を指定して送信';
 const sendMenu=el('div',{class:'rough-chat-pick is-right',hidden:true},button([icon('clock'),' '+LATER],()=>{sendMenu.hidden=true;scheduleDialog(null);}));
 const schedBar=el('div',{class:'rough-chat-schedbar',hidden:true}),schedList=el('div',{class:'rough-chat-pick rough-chat-schedlist',hidden:true});
 // One of these lists is open at a time; a press outside or Esc closes it.
 // The button of the open list shows aria-expanded (and no name on hover over the list).
 const popups=[pick,cards,sendMenu,schedList],owner=new Map();
 const syncOwners=()=>popups.forEach(x=>owner.get(x)?.setAttribute('aria-expanded',String(!x.hidden)));
 const only=list=>{popups.forEach(x=>{if(x!==list)x.hidden=true;});list.hidden=!list.hidden;fit(list);syncOwners();};
 const closePopups=()=>{if(popups.every(x=>x.hidden))return false;popups.forEach(x=>x.hidden=true);syncOwners();return true;};
 const more=button(line('down'),()=>only(sendMenu),{class:'primary rough-chat-sendmore','aria-label':LATER,'data-tip':LATER});
 // A list that opens above the message box (宛先・用事を貼る) stays inside the chat, from below the
 // chat's title down to the box, and scrolls inside when longer (本人「添付したところがスクロールできない」).
 const fit=list=>{if(list.hidden)return;const top=Math.max(head.getBoundingClientRect().bottom,0),bottom=list.parentElement.getBoundingClientRect().top;list.style.maxHeight=Math.max(120,Math.floor(bottom-top-8))+'px';list.scrollTop=0;};
 // 宛先 = Chatwork's TO (本人 2026-12-10「宛先を自分で指定できる…検索できたり」): a search, すべて選択,
 // ALL (everyone in the chat is told), and the people with their faces. In a booking's conversation
 // anyone may be called in (an @ brings them into it), and 担当 calls the people assigned to it.
 // The chosen names go at the head of the message; the people are kept by number (calls), which decides who is called.
 const calls=new Set();
 const addTo=list=>{for(const n of list)if(n!=='全員'&&n!=='担当')calls.add(idOf(n));const head=list.map(n=>n==='全員'||n==='担当'?n:nameOf(n)).filter(n=>!callsName(box.value,n)).map(n=>'@'+n+' ').join('');
  box.value=head+box.value;paintDates();pick.hidden=true;syncOwners();box.focus();box.selectionStart=box.selectionEnd=box.value.length;};
 function paintTo(){
  const b=bookingOfRoom(room),people=(b?names():roomMembers(room)).filter(n=>n!==I),members=roomMembers(room).filter(n=>n!==I),crew=b?assignedTo(b):[];
  const find=el('input',{type:'search',placeholder:'メンバー名を検索','aria-label':'メンバー名を検索'}),rows=el('div',{class:'rough-chat-torows'});
  let shown=people;
  const paintRows=()=>{const q=find.value.trim().toLowerCase();shown=people.filter(n=>nameOf(n).toLowerCase().includes(q));
   rows.replaceChildren(...(q?[]:[button([el('span',{class:'rough-chat-tomark',text:'ALL'}),el('span',{text:'すべてのメンバー'}),el('small',{text:'（'+members.length+'人に通知が送られます）'})],()=>addTo(['全員']),{class:'rough-chat-torow'}),
     ...(crew.length?[button([el('span',{class:'rough-chat-tomark',text:'担当'}),el('span',{text:'この予約の担当'}),el('small',{text:'（'+crew.length+'人に通知が送られます）'})],()=>addTo(['担当']),{class:'rough-chat-torow'})]:[])]),
    ...shown.map(n=>button([face(n,22),el('span',{text:nameOf(n)})],()=>addTo([n]),{class:'rough-chat-torow'})),
    shown.length?'':el('p',{class:'rough-chat-empty',text:'見つかりませんでした。'}));};
  find.addEventListener('input',paintRows);
  find.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&shown.length){e.preventDefault();addTo([shown[0]]);}});
  pick.replaceChildren(el('div',{class:'rough-chat-tohead'},el('label',{class:'rough-chat-tofind'},line('search'),find),button('すべて選択',()=>shown.length&&addTo(shown),{class:'rough-chat-toselect'})),rows);
  paintRows();
 }
 const to=tool('at','宛先',()=>{if(pick.hidden)paintTo();only(pick);if(!pick.hidden)pick.querySelector('input')?.focus();});
 const paintHint=()=>{box.placeholder='ここにメッセージ内容を入力\n（'+(chat.enter?'Enterキーで送信、Shift + Enterキーで改行':'Shift + Enterキーで送信')+'）';};
 // As in Chatwork: Shift+Enter sends, unless 「Enterで送信」 is on. Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;if(chat.enter?!e.shiftKey:e.shiftKey){e.preventDefault();post();}});
 function post(){
  const text=box.value.trim();if(!text&&!attach&&!pending.length&&!quoteOf)return;
  const t=opened(),was=t?seenBy(me,room):0,left=t?unreadIn(me,room):0;
  heldUnread='';const m=postMessage(room,one?'':me,text,attach,takeExtra());
  // Written beside a task, the rest of its chat has not been read.
  if(t&&left)markUnread(me,room,was+1);
  if(sameRef(attach,adjusting)){noteAdjust(attach,me,text,m.t);adjusting=null;}
  clearBox();toBottom=true;paint();
 }
 const takeExtra=()=>{const extra={to:[...calls]};if(pending.length){extra.photos=pending.map(p=>{photos.set(p.id,p.url);return {id:p.id,name:p.name};});}
  if(replyTo){extra.reply=replyTo;const ref=caseOf(chat.messages.find(m=>m.id===replyTo));if(ref&&!sameRef(ref,attach))extra.replyRef=ref;}
  const t=opened();if(t)extra.replyRef={type:'task',id:t.id};
  if(quoteOf)extra.quote={...quoteOf};return extra;};
 const clearBox=()=>{box.value='';calls.clear();attach=null;replyTo=null;quoteOf=null;pending.length=0;fileErr.hidden=true;paintAttach();paintDates();};
 // Under the message box: the date words read as dates (as they will be sent, a minute after the newest message), and a
 // weekday that does not match its date in red. One line; nothing stops the message from being sent.
 const dateRow=el('div',{class:'rough-chat-dates',hidden:true});
 function paintDates(){
  const list=readDates(box.value,companyDay(lastTime()+6e4),countryRule('dateOrder')),say=x=>x.warn?'！'+x.warn:dateHint(x);
  dateRow.hidden=!list.length;dateRow.title=list.map(say).join('　');
  dateRow.replaceChildren(...(list.length?[line('calendar'),...list.map(x=>el('span',{class:'rough-chat-datehint'+(x.warn?' is-warn':''),text:say(x)}))]:[]));
 }
 box.addEventListener('input',paintDates);
 const fileErr=el('p',{class:'rough-field-error rough-chat-fileerr',role:'alert',hidden:true});
 const showErr=text=>{fileErr.textContent=text;fileErr.hidden=!text;};
 // What waits to be sent with the next message: a card, photos, the message replied to or quoted.
 const chip=el('div',{class:'rough-chat-attach',hidden:true}),photoRow=el('div',{class:'rough-chat-pending',hidden:true}),replyRow=el('div',{class:'rough-chat-attach rough-chat-replying',hidden:true}),quoteRow=el('div',{class:'rough-chat-quoting',hidden:true});
 function paintAttach(){
  chip.hidden=!attach;chip.replaceChildren(...(attach?[icon(CARDS[attach.type].icon),el('span',{text:cardName(attach)}),button('×',()=>{attach=null;paintAttach();},{class:'rough-icon-button','aria-label':'付けるのをやめる',title:'付けるのをやめる'})]:[]));
  photoRow.hidden=!pending.length;photoRow.replaceChildren(...pending.map(p=>el('span',{class:'rough-chat-pendingphoto'},button(el('img',{src:p.url,alt:p.name}),()=>openFile(p,pending),{class:'rough-chat-pendingopen','aria-label':p.name+'を開く'}),button('×',()=>{pending.splice(pending.indexOf(p),1);paintAttach();},{class:'rough-icon-button','aria-label':p.name+'を外す',title:'外す'}))));
  const r=replyTo&&chat.messages.find(m=>m.id===replyTo);replyRow.hidden=!r;
  replyRow.replaceChildren(...(r?[line('reply'),el('span',{text:'返信：'+writer(r)+'「'+(r.text||cardName(r.ref)).slice(0,40)+'」'}),r.text?refChip(caseOf(r)):'',button('×',()=>{replyTo=null;paintAttach();},{class:'rough-icon-button','aria-label':'返信をやめる',title:'返信をやめる'})]:[]));
  quoteRow.hidden=!quoteOf;quoteRow.replaceChildren(...(quoteOf?[quoteBlock(quoteOf,refChip(quoteOf.ref)),button(line('x'),()=>{quoteOf=null;paintAttach();box.focus();},{class:'rough-icon-button','aria-label':'引用をやめる',title:'引用をやめる'})]:[]));
 }
 // 用事を貼る: what needs the person (chores) and their own 勤怠 (休暇の申請・シフトの提出・the next 7 days' shifts), a line each:
 // the kind, the 受付番号 and the name. What is to be done about it is on the card.
 const shiftKinds=['leave','shift'],pickName=a=>shiftKinds.includes(a.ref.type)?a.text:a.b?a.b.name:(x=>x?(a.ref.type==='expense'?x.by+'　':'')+CARDS[a.ref.type].name(x):a.text)(CARDS[a.ref.type].find(a.ref.id));
 function paintCards(){
  // A vehicle has a day for each of 登録・保険・点検: which one follows its name.
  const dues=vehicleAlerts(),which=a=>{const d=a.ref.type==='vehicle'&&dues.find(x=>x.v.id===a.ref.id&&x.text===a.text);return d?'　'+d.it.name:'';};
  const items=[...chores(me,role).filter(x=>x.ref),...shiftPicks(me)].map(a=>({ref:a.ref,kind:a.kind,no:a.b?.no||'',name:pickName(a)+which(a)}));
  const find=el('input',{type:'search',placeholder:'予約や申請を検索','aria-label':'予約や申請を検索'}),rows=el('div',{class:'rough-chat-torows'});let shown=items;
  const take=a=>{attach=a.ref;paintAttach();cards.hidden=true;syncOwners();box.focus();};
  const paintRows=()=>{const q=find.value.trim().toLowerCase();shown=items.filter(a=>[a.kind,a.no,a.name].join(' ').toLowerCase().includes(q));
   rows.replaceChildren(...(shown.length?shown.map(a=>button([el('span',{text:a.kind}),a.no?el('span',{class:'rough-chat-cardno',text:a.no}):'',el('span',{class:'rough-clip',text:a.name})],()=>take(a),{class:'rough-chat-cardrow',title:a.name})):[el('p',{class:'rough-chat-empty',text:items.length?'見つかりませんでした。':'付けられるカードはありません。'})]));};
  find.addEventListener('input',paintRows);
  cards.replaceChildren(el('div',{class:'rough-chat-tohead'},searchBox(find)),rows);paintRows();
 }
 const paste=tool('chores','予約や申請のカードを付ける',()=>{if(cards.hidden)paintCards();only(cards);if(!cards.hidden)cards.querySelector('input').focus();});
 // 画像を添付 (Chatwork's clip). A chat takes images only (本人: no video); PDFs go on a task. Read as a
 // data URL (the page's rules allow data: images) and kept only while the page is open.
 const file=el('input',{type:'file',accept:IMAGE_TYPES.join(','),multiple:true,hidden:true});
 file.addEventListener('change',()=>{const errs=[],good=[];
  for(const f of file.files){
   if(!IMAGE_TYPES.includes(f.type)){errs.push('「'+f.name+'」は付けられません。付けられるのは画像だけです。');continue;}
   if(f.size>FILE_MAX){errs.push('「'+f.name+'」は'+fileSize(f.size)+'あります。1つ10MBまでの画像を付けてください。');continue;}
   good.push(f);}
  readFiles(good).then(x=>{x.good.forEach(([f,url])=>pending.push({id:'p'+Date.now()+Math.random().toString(36).slice(2,6),name:f.name,url}));paintAttach();if(x.bad.length)showErr([...errs,...x.bad].join('\n'));});
  showErr(errs.join('\n'));file.value='';});
 const photo=tool('clip','画像を添付',()=>file.click());
 const ctx={get room(){return room;},open:id=>open(id),done:t=>finish(t,true),openTask:t=>openTask(t)};
 const card=ref=>refCard(ref,me,role,ctx);
 function photoStrip(m){
  const own=(m.photos||[]).map(p=>({name:p.name,url:photos.get(p.id)||null}));
  return el('div',{class:'rough-chat-photos'},...(m.media?[mediaStrip(m.media,'写真')]:[]),...own.map(p=>p.url
   ?button(el('img',{src:p.url,alt:p.name}),()=>openFile(p,own),{class:'rough-chat-photo','aria-label':p.name+'を開く'})
   :el('span',{class:'rough-chat-photogone',text:'写真：'+p.name+'（見本では、開いている間だけ見られます）'})));
 }
 // 既読: only on one's own messages (Connecteam). A 1:1 chat says 既読 once the other has read it;
 // elsewhere the count opens who has read it and who has not.
 function receipt(m){
  if(one||m.who!==I)return '';
  const others=roomMembers(m.room).filter(n=>n!==I);if(!others.length)return '';
  const read=others.filter(n=>seenBy(n,m.room)>=m.t),unread=others.filter(n=>!read.includes(n));
  if(m.room.startsWith('dm:'))return read.length?el('div',{class:'rough-chat-receipt'},icon('check-double'),' 既読'):'';
  const open=receipts.has(m.id);
  return el('div',{class:'rough-chat-receipt'},button([icon(unread.length?'check':'check-double'),' 既読 '+read.length+'/'+others.length],()=>{open?receipts.delete(m.id):receipts.add(m.id);toBottom=false;paint();},{class:'rough-chat-act','aria-expanded':String(open)}),
   open?el('div',{class:'rough-chat-receiptlist'},el('div',{},el('strong',{text:'既読：'}),read.map(nameOf).join('、')||'なし'),el('div',{},el('strong',{text:'未読：'}),unread.map(nameOf).join('、')||'なし')):'');
 }
 function editMessage(m){
  const text=el('textarea',{rows:'4'});text.value=m.text;const f=field('メッセージ',text,600);
  dialog('メッセージを編集',el('div',{class:'rough-form'},f),{width:600,saveLabel:'保存',tip:'今は、送った時の文が出ています。\n\n① 文を直します。\n② 「保存」を押します。\n\nチャットの文が変わり、「編集済み」と付きます。',onSave(){
   f.setError('');if(!text.value.trim()&&!m.ref&&!m.photos&&!m.media&&!m.quote){f.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   rewrite(m,text.value.trim());toast('メッセージを変更しました');}});
 }
 // 日時を指定して送信 (Chatwork): the message and when to send it, 30 minutes to 60 days ahead in steps of 10 minutes.
 // From the message box it takes what is written there (and the card, photos, reply, quote); 予約中 changes it.
 function scheduleDialog(s){
  const at=s?s.at:schedFirst(),text=el('textarea',{rows:'4'});text.value=s?s.text:box.value.trim();
  const day=el('input',{type:'date',min:dayOf(schedFirst()),max:dayOf(lastTime()+SCHED_MAX)});day.value=dayOf(at);
  const time=el('input',{type:'time','aria-label':'時刻'});time.value=hm(at);
  const more=s?!!(s.ref||s.extra?.photos||s.extra?.quote):!!(attach||pending.length||quoteOf);
  const fText=field('メッセージ',text,600),fWhen=field('送る日時',el('div',{class:'rough-chat-when'},day,time),600);
  dialog(s?'送信の予約を編集':LATER,el('div',{class:'rough-form'},fText,fWhen),{width:600,saveLabel:s?'保存':'予約する',
   tip:s?'今は、'+stamp(s.at)+'に送る予定です。\n\n① 文か、送る日時を直します。\n② 「保存」を押します。\n\n直した内容で、その日時に送ります。\n日時は、30分後から60日後まで選べます。':'このメッセージは、まだ送っていません。\n\n① 送る日時を選びます。\n② 「予約する」を押します。\n\nその日時に、このチャットへ送ります。\n日時は、30分後から60日後まで選べます。\n\n送るまでは、送る欄の上の「予約中のメッセージ」で直すか、削除できます。',onSave(){
    fText.setError('');fWhen.setError('');const t=+new Date(day.value+'T'+time.value);
    if(!text.value.trim()&&!more){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
    if(time.value&&time.value.slice(3)%10){fWhen.setError('時刻は、10分単位で選んでください。');time.focus();return '入力を確認してください。';}
    if(!day.value||!time.value||!(t>=lastTime()+SCHED_MIN&&t<=lastTime()+SCHED_MAX)){fWhen.setError('30分後から60日後までの日時を選んでください。');day.focus();return '入力を確認してください。';}
    if(s){s.text=text.value.trim();s.at=t;schedule(s);toast('送信の予約を変更しました');return;}
    schedule({room,who:one?'':me,text:text.value.trim(),ref:attach,extra:takeExtra(),at:t});clearBox();toast(stamp(t)+'に送ります');}});
 }
 function paintSched(){
  const list=scheduled(room,one?'':me);schedBar.hidden=!list.length;if(!list.length)schedList.hidden=true;
  const bar=button([icon('clock'),el('span',{text:'予約中のメッセージ（'+list.length+'）'})],()=>only(schedList),{class:'rough-chat-schedopen','aria-expanded':String(!schedList.hidden)});owner.set(schedList,bar);schedBar.replaceChildren(bar);
  schedList.replaceChildren(...list.map(s=>el('div',{class:'rough-chat-schedrow'},
   el('time',{text:stamp(s.at)}),el('span',{class:'rough-chat-schedtext',text:s.text||cardName(s.ref)||'写真'}),
   el('span',{class:'rough-chat-schedacts'},button('編集',()=>{schedList.hidden=true;scheduleDialog(s);},{class:'rough-chat-act'}),
    button('削除',async()=>{if(!await askDelete((s.text||cardName(s.ref)||'写真').slice(0,30),'',null,'送信の予約'))return;unschedule(s);toast('送信の予約を削除しました');},{class:'rough-chat-act'}),
    // The sample's clock stands still; this moves it to the time, as if the wait were over.
    button('見本：この時刻まで進める',()=>{schedList.hidden=true;toBottom=true;sendDue(s.at);},{class:'rough-chat-act is-sample',title:'見本では時刻が進まないので、この予約の時刻まで進めて送ります'})))));
 }
 async function deleteMessage(m){
  if(!await askDelete((m.text||cardName(m.ref)||'写真').slice(0,30),'',null,'メッセージ'))return;
  chat.messages=chat.messages.filter(x=>x!==m);keepChat();toast('メッセージを削除しました');
 }
 // The bar on a message (Chatwork, 本人 2026-12-10): 返信 (that person as TO, tied to the message),
 // 引用 (the words in the message box as a quote), ブックマーク, and … with コピー・未読・タスク (and
 // 編集・削除 on one's own). No reactions. It shows on hover; on a touch screen, a tap on the message.
 function replyMsg(m){replyTo=m.id;paintAttach();if(m.who&&m.who!==I)addTo([m.who]);else box.focus();}
 function quoteMsg(m){const ref=caseOf(m);quoteOf={who:m.who||I,t:m.t,text:m.text,...(ref?{ref}:{})};paintAttach();box.focus();}
 async function copyText(text){
  try{await navigator.clipboard.writeText(text);}catch{const a=el('textarea',{style:'position:fixed;opacity:0'});a.value=text;document.body.append(a);a.select();document.execCommand('copy');a.remove();}
  toast('コピーしました');
 }
 // 未読: this message and the ones after it are unread again (Chatwork's API), so the count in the list
 // comes back; the chat stays open without reading them again until it is opened or written in.
 function unreadFrom(m){heldUnread=m.room;markUnread(me,m.room,m.t);toast('このメッセージから未読にしました');}
 // The same menu as every 「…」 (openMenu): on the screen itself, so the messages' edge does not cut it.
 function messageMenu(m,anchor){
  closePopups();
  const own=(m.who||I)===I,act=(ic,text,fn,cls='')=>({text:[line(ic),el('span',{text})],fn,cls:'rough-chat-menuitem'+cls});
  openMenu('メッセージの操作',[
   ...(m.text?[act('copy','コピー',()=>copyText(m.text))]:[]),
   ...(own||one?[]:[act('unread','未読にする',()=>unreadFrom(m))]),
   ...(m.text?[act('task','タスクにする',()=>taskDialog({from:m}))]:[]),
   ...(own&&m.text!==undefined?[act('pen','編集',()=>editMessage(m))]:[]),
   ...(own?[act('trash','削除',()=>deleteMessage(m),' is-refund')]:[])],anchor);
 }
 function message(m){
  const who=writer(m),own=(m.who||I)===I,r=m.reply&&chat.messages.find(x=>x.id===m.reply),marked=isBookmarked(me,m.id);
  const bar=el('div',{class:'rough-chat-msgbar',role:'toolbar','aria-label':'メッセージの操作'},
   one?'':button([line('reply'),el('span',{text:'返信'})],()=>replyMsg(m),{class:'rough-chat-baract'}),
   m.text?button([line('quote'),el('span',{text:'引用'})],()=>quoteMsg(m),{class:'rough-chat-baract'}):'',
   button([line('bookmark'),el('span',{text:'ブックマーク'})],()=>{toggleBookmark(me,m.id);toast(isBookmarked(me,m.id)?'ブックマークしました':'ブックマークを外しました');},{class:'rough-chat-baract'+(marked?' is-on':''),'aria-pressed':String(marked)}),
   button(line('more'),e=>messageMenu(m,e.currentTarget),{class:'rough-chat-baract is-more','aria-label':'その他の操作','aria-haspopup':'menu','aria-expanded':'false'}));
  const art=el('article',{class:'rough-chat-msg'+(!one&&toMe(m,me)?' is-tome':'')+(flash===m.id?' is-flash':'')+(acting===m.id?' is-acting':''),id:'msg-'+m.id},staffAvatar(who),
   el('div',{class:'rough-chat-msgbody'},el('div',{class:'rough-chat-msghead'},el('strong',{text:who}),m.edited?el('small',{class:'rough-chat-edited',text:'編集済み'}):'',marked?el('span',{class:'rough-chat-marked','aria-label':'ブックマーク済み'},line('bookmark')):'',el('span',{class:'rough-chat-msgend'},bar,el('time',{text:stamp(m.t)}))),
    m.reply?replyOf(m,r):aboutTask(m),
    m.quote?quoteBlock(m.quote,m.quote.ref&&!sameRef(m.quote.ref,m.ref)?card(m.quote.ref):''):'',m.text?el('p',{},...richText(m.text,role,m.t)):'',ofOpened(m.ref)?'':card(m.ref),m.media||m.photos?photoStrip(m):'',receipt(m)));
  art.addEventListener('click',e=>{if(!matchMedia('(hover: none)').matches||e.target.closest('button,a,input,textarea,select'))return;
   const on=!art.classList.contains('is-acting');feed.querySelectorAll('.is-acting').forEach(x=>x.classList.remove('is-acting'));art.classList.toggle('is-acting',on);acting=on?m.id:'';});
  return art;
 }
 // Beside an opened task its own card is not drawn again, nor a booking's card in its own chat (it stands at the top). In the chat, what was said about a task without answering a message
 // carries the task's name; a press opens the task.
 const ofOpened=ref=>ref?.type==='task'?ref.id===opened()?.id:look==='chat'&&ref?.type==='booking'&&ref.id===bookingOfRoom(room)?.no;
 const aboutTask=m=>{const t=m.replyRef?.type==='task'&&!ofOpened(m.replyRef)&&!sameRef(m.ref,m.replyRef)?taskById(m.replyRef.id):null;
  return t&&canSeeTask(t,me,role)?button([line('task'),el('span',{text:t.text})],()=>openTask(t),{class:'rough-chat-quote rough-chat-about-task','aria-label':'タスクを開く：'+t.text}):'';};
 // 返信: the message replied to (a press goes to it), and under it the card it was about (kept with the reply, so it stays
 // when that message is deleted or has gone after 60 days).
 function replyOf(m,r){
  const to=button([line('reply'),el('span',{text:r?writer(r)+'「'+(r.text||cardName(r.ref)).slice(0,50)+'」':'（元のメッセージは削除されました）'})],()=>r&&jump(r),{class:'rough-chat-quote','aria-label':'返信元のメッセージへ'});
  return m.replyRef&&!sameRef(m.replyRef,m.ref)&&!ofOpened(m.replyRef)?el('div',{class:'rough-chat-replyof'},to,card(m.replyRef)):to;
 }
 // Opens the message's chat and brings it to the middle of the messages (only the messages move, not the page).
 function jump(m){if(m.room!==room||look==='list'&&!opened())open(m.room,false,true);flash=m.id;toBottom=false;paint();const n=document.getElementById('msg-'+m.id);if(n){const a=n.getBoundingClientRect(),f=feed.getBoundingClientRect();feed.scrollTop+=a.top-f.top-(f.height-a.height)/2;}setTimeout(()=>{flash='';n?.classList.remove('is-flash');},1600);}
 function open(id,bottom=true,keepTab=false){if(look==='list')show('chat');room=id;if(!keepTab)tab='chats';heldUnread='';acting='';markSeen(me,id);toBottom=bottom;closePopups();replyTo=null;quoteOf=null;paintAttach();paint();}
 function finish(t,done){setTaskDone(t,me,done);toast(done?'タスクを完了にしました':'タスクを未対応に戻しました');}
 // タスクを追加・編集 (rough-chat-taskform.js): one window, from the message box, a message's … and 一覧.
 const formCtx=taskCtx(me,role,()=>room);
 function taskDialog(o={}){
  taskWindow(formCtx,{room,...o},where=>{if(where===room&&look==='chat'){toBottom=true;paint();}});
 }
 // The two looks. Moving to 一覧 keeps the chat (home) and the words not sent yet, each in its own place.
 const clearHeld=()=>{closePopups();replyTo=null;quoteOf=null;attach=null;pending.length=0;fileErr.hidden=true;paintAttach();};
 function turn(fn){drafts.set(draftKey()+taskId,box.value);fn();box.value=drafts.get(draftKey()+taskId)||'';clearHeld();paintDates();}
 function show(to){if(look===to)return;turn(()=>{if(to==='chat'){room=home||room;taskId='';}else home=room;look=to;});toBottom=true;looks.mark(look);}
 function openTask(t){show('list');turn(()=>{taskId=t.id;room=t.room;});flash='';acting='';toBottom=true;paint();listView.showOpened();}
 const closeTask=()=>{turn(()=>{taskId='';room=home;});paint();};
 const goChat=t=>{const m=taskTalk(t).at(-1);m?(show('chat'),jump(m)):open(t.room);};
 const listView=taskList({me,role,one,now:lastTime,label,inRoom,canRoom,opened,open:openTask,close:closeTask,goChat,edit:t=>taskDialog({task:t})});
 const badge=el('b',{class:'rough-chat-badge',hidden:true});
 const looks=switchGroup([['chat','チャット'],['list','一覧']],look,to=>{keepLook(me,to);show(to);paint();},'見え方');
 for(const [k,b] of [...looks.children].entries()){b.title=b.textContent;b.setAttribute('aria-label',b.textContent);b.innerHTML=['<svg viewBox="0 0 20 20"><path d="M3 4.5h14v9.5H9l-3.5 3v-3H3z"/></svg>','<svg viewBox="0 0 20 20"><path d="M7.5 5H17M7.5 10H17M7.5 15H17M3 5h1M3 10h1M3 15h1"/></svg>'][k];}looks.lastChild.append(badge);
 const headTabs=el('div',{class:'rough-rep-headtabs rough-chat-looks'},looks);
 const filesCtx={me,role,seeRoom,label,openItem:x=>{if(x.msg)return jump(x.msg);const m=chat.messages.find(y=>y.ref?.type==='task'&&y.ref.id===x.task.id);m?jump(m):open(x.task.room);}};
 const openFiles=(o={})=>openFileBoard(filesCtx,o);
 // 更新 (beside the bell, ui/rough-refresh.js) reads the chats, tasks and files again; what is being written stays. The top
 // has the search of チャット名 and messages (in one chat, from the 🔍 of that chat), and ファイル管理.
 const refresh=()=>{reloadChat();reloadTasks();paint();};
 const find=el('input',{type:'search',placeholder:'チャットを検索','aria-label':'チャット名、メッセージを検索'});
 find.addEventListener('input',()=>{search=find.value;paintList();});
 const scope=el('span',{class:'rough-chat-scope',hidden:true});
 const paintScope=()=>{scope.hidden=!searchRoom;find.placeholder=searchRoom?'検索':'チャットを検索';
  scope.replaceChildren(...(searchRoom?[el('span',{text:label(searchRoom)}),button(line('x'),e=>{e.preventDefault();searchRoom='';paintScope();paintList();find.focus();},{class:'rough-icon-button','aria-label':'このチャットだけの検索をやめる',title:'外す'})]:[]));};
 const filesBtn=button(line('folder'),()=>openFiles(),{class:'rough-chat-tool is-icon rough-chat-topbtn','aria-label':'ファイル管理','data-tip':'ファイル管理'});
 const findBox=searchBox(find,'rough-chat-find');findBox.prepend(scope);topbar.append(one?'':findBox,el('span',{class:'rough-chat-topright'},filesBtn));
 // 招待 (Chatwork): a group's people are 設定 › 社内チャットのグループ's (rough-work-store.js), so both
 // places change the same list. A group of everyone needs nobody; a booking's conversation calls the
 // chosen people in with @ (the way anyone comes into it).
 const canInvite=r=>!one&&(bookingOfRoom(r)?true:!!work.groups.find(g=>g.id===r)&&isAdmin(role));
 function invite(r,after){
  const g=work.groups.find(x=>x.id===r);
  if(g&&!g.members){dialog('メンバーを招待',el('div',{class:'rough-chat-roomset'},el('p',{text:'「'+g.label+'」には、全員が入っています。'}),el('a',{class:'rough-side rough-chat-setlink',href:SETTINGS},'社内チャットのグループを開く')),{width:440});return;}
  const inside=roomMembers(r),out=names().filter(n=>!inside.includes(n));
  if(!out.length){dialog('メンバーを招待',el('div',{class:'rough-chat-roomset'},el('p',{text:'全員が入っています。'})),{width:440});return;}
  const boxes=out.map(n=>{const c=el('input',{type:'checkbox',value:n});return el('label',{class:'rough-check rough-chat-inviterow'},c,face(n,22),el('span',{text:nameOf(n)}));});
  const f=field(g?'グループに入れる人':'会話に呼ぶ人',el('div',{class:'rough-chat-invitelist'},...boxes),600);
  dialog('メンバーを招待',el('div',{class:'rough-form'},f),{width:440,saveLabel:'招待',
   tip:g?'下に並ぶ人は、まだこのグループに入っていません。\n\n① 入れる人にチェックを付けます。\n② 「招待」を押します。\n\nその人の一覧に、このグループが出ます。\n設定の「社内チャットのグループ」のメンバーも、同じように変わります。':'下に並ぶ人は、まだこの会話に入っていません。\n\n① 呼ぶ人にチェックを付けます。\n② 「招待」を押します。\n\n会話に「@名前」のメッセージが付き、その人に届きます。',onSave(){
    f.setError('');const chosen=boxes.map(b=>b.querySelector('input')).filter(c=>c.checked).map(c=>c.value);
    if(!chosen.length){f.setError('1人以上選んでください。');return '入力を確認してください。';}
    if(g){g.members=[...g.members,...chosen];keepWork();}else postMessage(r,me,chosen.map(n=>'@'+nameOf(n)).join(' ')+' この予約の会話に招待しました。',null,{to:chosen.map(idOf)});
    toast(chosen.length+'人を招待しました');after?.();}});
 }
 // メンバー (the faces at the top right): who is in the chat, and what the 招待 and the gear held, which
 // 本人 took off the top (招待, 通知, and a group's 概要 and the way to 設定).
 function roomPeople(r){
  const g=work.groups.find(x=>x.id===r),bell=el('input',{type:'checkbox'}),list=el('ul',{class:'rough-chat-memberlist'});bell.checked=!muted(r);
  bell.addEventListener('change',()=>{const m=chat.muted[I]||(chat.muted[I]={});m[r]=!bell.checked;keepChat();toast(m[r]?'このチャットの通知を切りました（自分宛ては届きます）':'このチャットの通知を入れました');});
  const paintPeople=()=>list.replaceChildren(...roomMembers(r).map(n=>el('li',{},face(n,28),el('span',{text:nameOf(n)}),n===I?el('small',{text:'自分'}):'')));
  paintPeople();
  dialog('メンバー',el('div',{class:'rough-chat-roomset'},list,el('label',{class:'rough-check'},bell,'このチャットの通知を受け取る'),
   g?el('div',{class:'rough-chat-setabout'},el('h3',{text:'概要'}),el('p',{text:g.about||'なし'})):'',
   g&&isAdmin(role)?el('a',{class:'rough-side rough-chat-setlink',href:SETTINGS},'名前・概要・メンバーを変える'):''),
   {width:440,left:canInvite(r)?button('招待',()=>invite(r,paintPeople),{class:'rough-chat-invite'}):null,
    tip:'このチャットに入っている人と、自分への通知を見る所です。\n\nチェックを外すと、このチャットの通知が止まります。\n自分宛て（TO）のメッセージは、止めても届きます。'});
 }
 // ピン止め by a right-click on a chat, or a long press on a touch screen (no right-click there), after
 // one question (本人). The pin in the row and in the heading stay as they are.
 const askPin=async id=>{const on=pinsOf(me).includes(id);
  if(await confirmPopup(on?'ピン止めを外す':'チャットをピン止め',['「'+label(id)+'」'+(on?'のピン止めを外しますか？':'をピン止めしますか？')],{go:true,tip:on?'今は、一覧の上に固定されています。\n「はい」を押すと、元の場所に戻ります。':'「はい」を押すと、一覧の上に固定されます。\nいくつでも固定でき、固定した順に並びます。'}))togglePin(me,id);};
 function holdToPin(row,id){
  let timer=0,x=0,y=0,fired=0;const stop=()=>{clearTimeout(timer);timer=0;};
  // A phone may send its own right-click after the long press; one question either way.
  row.addEventListener('contextmenu',e=>{e.preventDefault();stop();if(Date.now()-fired>1000)askPin(id);});
  row.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;x=e.clientX;y=e.clientY;stop();timer=setTimeout(()=>{timer=0;fired=Date.now();askPin(id);},500);});
  row.addEventListener('pointermove',e=>{if(timer&&Math.hypot(e.clientX-x,e.clientY-y)>10)stop();});
  for(const t of ['pointerup','pointercancel','pointerleave'])row.addEventListener(t,stop);
  // The finger coming off after a long press is not a press on the chat.
  row.addEventListener('click',e=>{if(Date.now()-fired<1000){e.preventDefault();e.stopPropagation();}},true);
  return row;
 }
 // The left list: チャット (with Chatwork's filters), TO (messages to me), ブックマーク; a search shows the
 // chats and messages found instead.
 const toMine=()=>chat.messages.filter(m=>m.room!=='me'&&canSeeRoom(m.room,me,role)&&toMe(m,me));
 const roomRow=id=>{const n=id===room&&heldUnread!==room?0:unreadIn(me,id),b=bookingOfRoom(id),g=work.groups.find(x=>x.id===id),on=pinsOf(me).includes(id),toN=toMine().filter(m=>m.room===id&&m.t>seenBy(me,id)).length;
  return holdToPin(el('div',{class:'rough-chat-roomrow'+(on?' is-pinned':'')},
   button([b?bookingMark():g||id==='me'?groupMark():staffAvatar(label(id)),el('span',{class:'rough-chat-roomname',text:label(id)}),muted(id)?el('span',{class:'rough-chat-muted',title:'通知を切っています'},icon('bell-slash')):'',n?el('small',{class:toN?'is-tome':muted(id)?'is-muted':'',text:String(n)}):''],()=>open(id),{class:'rough-chat-room'+(id===room?' is-on':'')+(n?' is-unread':''),'aria-current':id===room?'true':'false'}),
   button(line('pin'),()=>togglePin(me,id),{class:'rough-chat-pin','aria-label':(on?'ピン止めを外す：':'ピン止め：')+label(id),'aria-pressed':String(on),'data-tip':on?'ピン止めを外す':'ピン止め'})),id);};
 function paintList(){
  if(one)return;
  const mineTo=toMine();
  tabs.replaceChildren(...[['chats','チャット','chat'],['to','TO','at'],['bookmarks','ブックマーク','bookmark']].map(([v,l,ic])=>button([line(ic),el('span',{text:l}),v==='to'&&mineTo.some(m=>m.t>seenBy(me,m.room))?el('i',{class:'rough-chat-dot','aria-label':'未読あり'}):''],()=>{tab=v;search='';find.value='';paint();},{class:'rough-chat-tab'+(tab===v?' is-on':''),role:'tab','aria-selected':String(tab===v)})));
  const q=search.trim().toLowerCase();
  if(tab==='chats'&&!q){
   const show=el('select',{'aria-label':'表示するチャット'},[['all','すべてのチャット'],['unread','未読あり'],['tome','自分宛ての未読あり'],['task','自分のタスクあり']].map(([v,l])=>el('option',{value:v},l)));show.value=filter;
   show.addEventListener('change',()=>{filter=show.value;paintList();});
   tools.replaceChildren(el('div',{class:'rough-chat-listrow'},show,button('すべて既読',()=>{heldUnread='';[...plainRooms(),...bookingRooms()].forEach(id=>markSeen(me,id,undefined,false));keepChat();toast('すべて既読にしました');},{class:'rough-chat-allread',title:'すべてのチャットを既読にする'})));
  }else tools.replaceChildren();
  if(q){
   const rooms=searchRoom?[]:[...plainRooms(),...bookingRooms()].filter(id=>label(id).toLowerCase().includes(q));
   const hits=chat.messages.filter(m=>(searchRoom?m.room===searchRoom:seeRoom(m.room))&&((m.text||'')+' '+writer(m)+' '+cardName(m.ref)+' '+cardName(m.replyRef)).toLowerCase().includes(q)).sort((a,b)=>b.t-a.t);
   list.replaceChildren(rooms.length?el('h4',{class:'rough-chat-listhead',text:'チャット（'+rooms.length+'）'}):'',...rooms.map(roomRow),
    hits.length?el('h4',{class:'rough-chat-listhead',text:'メッセージ（'+hits.length+'）'}):'',...hits.map(m=>hitRow(m)),
    !rooms.length&&!hits.length?el('p',{class:'rough-chat-empty',text:'見つかりませんでした。'}):'');
   return;
  }
  if(tab==='chats'){
   const keep=id=>id===room||filter==='all'||(filter==='unread'&&unreadIn(me,id)>0)||(filter==='tome'&&mineTo.some(m=>m.room===id&&m.t>seenBy(me,id)))||(filter==='task'&&roomTasks(id).some(t=>!t.done&&samePerson(t.who,me)));
   // ピン止め (Chatwork's pin, with no limit: 本人「無制限でいい」「ピン止めした順番から上に並んでいく」):
   // the pinned chats come first, the first pinned at the top; unpinned, a chat goes back to its place.
   const pins=pinsOf(me).filter(known);
   const top=pins.filter(keep),plain=plainRooms().filter(id=>!pins.includes(id)&&keep(id)),bks=bookingRooms().filter(id=>!pins.includes(id)&&keep(id));
   list.replaceChildren(...top.map(roomRow),...plain.map(roomRow),el('div',{class:'rough-chat-section'},el('span',{text:'予約の会話'}),button(icon('plus'),startBooking,{class:'rough-icon-button','aria-label':'予約の会話を始める',title:'予約の会話を始める'})),...bks.map(roomRow),
    !top.length&&!plain.length&&!bks.length?el('p',{class:'rough-chat-empty',text:'当てはまるチャットはありません。'}):'');
  }else if(tab==='to'){
   const mine=mineTo.sort((a,b)=>b.t-a.t);
   list.replaceChildren(...(mine.length?mine.map(m=>hitRow(m,m.t>seenBy(me,m.room))):[el('p',{class:'rough-chat-empty',text:'自分宛てのメッセージはありません。'})]));
  }else{
   const marks=bookmarksOf(me).map(b=>chat.messages.find(m=>m.id===b.id)).filter(m=>m&&seeRoom(m.room));
   list.replaceChildren(...(marks.length?marks.map(m=>hitRow(m)):[el('p',{class:'rough-chat-empty',text:'ブックマークしたメッセージはありません。'})]));
  }
 }
 const hitRow=(m,unread=false)=>button([staffAvatar(writer(m)),el('span',{class:'rough-chat-tome'},el('small',{title:label(m.room)},el('b',{text:label(m.room)}),stamp(m.t)),el('span',{text:(m.text||'')+(m.ref?'［'+cardName(m.ref)+'］':'')}))],()=>jump(m),{class:'rough-chat-room rough-chat-tomeitem'+(unread?' is-unread':'')+(flash===m.id?' is-on':'')});
 // 予約の会話を始める: choose the booking, then open its conversation (ServiceTitan: the talk starts from the job).
 function startBooking(){
  const visible=sampleBookings().filter(b=>opensBookings(role)||involves(b,me));
  const bk=el('select',{},el('option',{value:''},'選んでください'),visible.map(b=>el('option',{value:b.no},b.no+'　'+b.name+' 様')));const f=field('予約',bk,600);
  dialog('予約の会話を始める',el('div',{class:'rough-form'},f),{width:440,saveLabel:'会話を開く',tip:'1つの予約について話す場所を開きます。\n\n① 予約を選びます。\n② 「会話を開く」を押します。\n\nその予約の担当は、最初から入っています。\nほかの人は、「@」で呼ぶと入ります。\n会社管理者と顧客対応は、どの予約の会話も見られます。',onSave(){
   f.setError('');if(!bk.value){f.setError('予約を選んでください。');return '入力を確認してください。';}open(BK+bk.value);}});
 }
 function paint(){
  if(taskId&&!opened()){taskId='';room=home;}
  const t=opened();if(!t&&!known(room))room=known('genba')?'genba':plainRooms()[0];
  // What the dashboard's links and the switch chose, and the talk and the message box in the look that is on.
  panel.hidden=look!=='chat';listView.node.hidden=look!=='list';const place=t?listView.pane:panel;if(main.parentNode!==place)place.append(main);
  document.querySelector('.page-header>.add-booking')?.toggleAttribute('hidden',look!=='list');
  addTask.hidden=!!t;compose.hidden=!!t&&!canRoom(room);
  const n=myOpenTasks().length;badge.hidden=!n;badge.textContent=n>99?'99+':String(n);badge.title='自分の、完了していないタスク';
  if(look==='list'){listView.paint();if(t)paintFeed(taskTalk(t));paintSched();return;}
  if(heldUnread!==room)markSeen(me,room);
  paintList();paintSched();
  const r=room,b=bookingOfRoom(r),g=work.groups.find(x=>x.id===r),members=roomMembers(r),pinned=pinsOf(me).includes(r);
  head.replaceChildren(b?bookingMark():g||r==='me'?groupMark():staffAvatar(label(r)),el('h2',{text:label(r)}),
   one?'':button(line('pin'),()=>togglePin(me,r),{class:'rough-chat-tool is-icon rough-chat-headpin'+(pinned?' is-on':''),'aria-pressed':String(pinned),'aria-label':pinned?'ピン止めを外す':'ピン止め','data-tip':pinned?'ピン止めを外す':'ピン止め'}),
   b&&opensBookings(role)?el('a',{class:'rough-chat-headlink',href:bookingHref(b.no)},'予約を表示'):'',
   r==='me'?infoTip('自分用のメモと、タスクの場所です。\n\n期日を付けたタスクは、ダッシュボードにも出ます。','マイチャットの説明'):'',
   el('span',{class:'rough-chat-headtools'},
    one||!members.length?'':button([...members.slice(0,5).map(x=>face(x,22)),members.length>5?el('small',{text:'+'+(members.length-5)}):''],()=>roomPeople(r),{class:'rough-chat-members','aria-label':'メンバー '+members.length+'人','data-tip':'メンバー（'+members.length+'人）'}),
    one?'':tool('search','このチャット内を検索',()=>{searchRoom=r;paintScope();find.focus();paintList();}),
    button([line('task'),openTasksOf(r)?el('small',{text:String(openTasksOf(r))}):''],()=>{show('list');listView.only(one?'':r);paint();},{class:'rough-chat-tool is-icon rough-chat-roomtasks','aria-label':'このチャットのタスク '+openTasksOf(r)+'件','data-tip':'このチャットのタスク'}),
    tool('folder','このチャットのファイル',()=>openFiles({room:r}))));
  paintFeed(chat.messages.filter(m=>m.room===r).sort((a,c)=>a.t-c.t),r);
 }
 // The messages: a whole chat (r), or what was said about the opened task.
 function paintFeed(msgs,r=''){
  const b=r&&bookingOfRoom(r);
  // Stay at the newest message when already there (or when asked); otherwise keep the place.
  const keepTop=feed.scrollTop,atEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<40;
  // Messages go 60 days after they are sent (rough-chat-store.js). As Chatwork's band, the top says so; nothing to press.
  feed.replaceChildren(b?card({type:'booking',id:b.no}):'',r&&hasPruned(r)?el('p',{class:'rough-chat-pruned',role:'note'},line('clock'),el('span',{text:'送ってから60日を過ぎたメッセージは、古いものから削除されています。タスクは削除されません。'})):'',...(msgs.length?msgs.map(message):[el('p',{class:'rough-chat-empty',text:b?'まだメッセージはありません。この予約のことを書くと、担当の人に届きます。':'まだメッセージはありません。'})]));
  if(toBottom||(atEnd&&!flash))feed.scrollTop=feed.scrollHeight;else feed.scrollTop=keepTop;toBottom=false;
 }
 owner.set(pick,to).set(cards,paste).set(sendMenu,more);
 node.addEventListener('pointerdown',e=>{if(!e.target.closest('.rough-chat-pick,[aria-expanded="true"]'))closePopups();});
 node.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&closePopups())e.preventDefault();});
 paintHint();
 const addTask=button([line('task'),el('span',{text:'タスク'})],()=>taskDialog(),{class:'rough-chat-tool rough-chat-taskadd'});
 const compose=el('div',{class:'rough-chat-compose'},
    schedBar,el('div',{class:'rough-chat-toolbar'},one?'':to,photo,paste,file,addTask,el('label',{class:'rough-check rough-chat-enter'},enter,'Enterで送信'),el('span',{class:'rough-chat-sendgroup'},send,more)),pick,cards,sendMenu,schedList,replyRow,quoteRow,chip,photoRow,fileErr,box,dateRow);
 const main=el('section',{class:'rough-chat-main'},feed,compose);
 const left=el('div',{class:'rough-chat-left'},tools,list);
 const panel=el('div',{class:'rough-chat-panel'+(one?' is-solo':'')},one?'':topbar,one?'':tabs,head,one?'':left);
 if(!one)left.append(columnEdge(left,{name:'チャットの一覧',key:'sukimakun-chat-left-w',min:180,max:()=>Math.min(420,panel.clientWidth-420),set:w=>w==null?panel.style.removeProperty('--chat-list'):panel.style.setProperty('--chat-list',w+'px')}));
 node.append(panel,listView.node);
 // 「チャットで相談」 (the dashboard, 経費): the chat and the card to send, addressed to the person it is about.
 const askRoom=roomKey(query.get('room')),askRef=/^(\w+):(.+)$/.exec(query.get('ref')||'');
 if(askRoom&&known(askRoom))room=askRoom;
 if(askRef&&CARDS[askRef[1]]?.find(askRef[2])){attach={type:askRef[1],id:askRef[2]};const x=CARDS[askRef[1]].find(askRef[2]);
  const t=askRef[1]==='expense'?x.by:askRef[1]==='licence'?x.who:'';
  if(!one&&!box.value){if(askRef[1]==='booking'&&x.staff&&!assignedTo(x).every(n=>n===I))box.value='@担当 ';else if(t&&idOf(t)!==I&&roomMembers(room).includes(idOf(t))){box.value='@'+nameOf(t)+' ';calls.add(idOf(t));}}}
 if(query.get('adjust')&&attach&&role==='company_admin')adjusting={...attach};
 const say=query.get('say');if(say&&!box.value.trim())box.value=say;
 // 一覧 opens first for the person who left it so; a link to a chat or to a card opens the chat, 期日を過ぎたタスク the list, ?task= that task.
 const first=query.get('board')==='tasks'||query.get('tab')==='tasks'?'list':['room','ref','say','tab'].some(k=>query.get(k))?'chat':lookOf(me);
 const linked=taskById(query.get('task'));
 paintScope();paintAttach();paintDates();paint();
 if(linked&&canSeeTask(linked,me,role))openTask(linked);else if(first==='list'){show('list');paint();}
 const onChange=()=>paint(),EVENTS=['rough-tasks','rough-chat','rough-expenses','rough-work','rough-staff','rough-assets'];EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'社内チャット',titleIcon:'comments',node,refresh,headTip:headInfo(HEAD_TIP,'社内チャットの説明'),headerExtra:headTabs,add:()=>taskDialog({room:opened()?room:home||room}),addLabel:'新規追加',mount(){if(attach)box.focus();toBottom=true;paint();if(taskId)listView.showOpened();},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

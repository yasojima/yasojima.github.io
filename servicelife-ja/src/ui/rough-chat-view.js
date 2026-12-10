import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,askDelete} from './rough-settings-view.js';
import {tasks,removeTask,solo,taskById,canSeeTask,canGiveTasks,canEditTask,canCompleteTask,canDeleteTask,setTaskDone,isLate,taskOrder,reloadTasks} from './rough-tasks.js';
import {chat,keepChat,postMessage,dmId,photos,seenBy,markSeen,markUnread,unreadIn,BK,staffNames,bookingOfRoom,assignedTo,roomMembers,canSeeRoom,toMe,lastTime,SCHED_MIN,SCHED_MAX,schedFirst,scheduled,schedule,unschedule,sendDue,hasPruned,pinsOf,togglePin,IMAGE_TYPES,FILE_MAX,fileSize,bookmarksOf,isBookmarked,toggleBookmark,reloadChat} from './rough-chat-store.js';
import {work,keepWork} from './rough-work-store.js';
import {expenseById,openExpense,expenseState,canSeeExpense} from './rough-expenses-view.js';
import {money,when,sampleBookings,needsAction,bookingHref} from './rough-bookings-view.js';
import {chores,involves,isAdmin,opensBookings} from './rough-chores.js';
import {assets,dueState,latest,vehicleHref,alerting} from './rough-assets.js';
import {mediaStrip} from './rough-media.js';
import {line,tool,pad,ymd} from './rough-chat-parts.js';
import {staffAvatar} from './rough-staff.js';
import {taskForm,pdfMark} from './rough-chat-taskform.js';
import {openTaskBoard} from './rough-chat-taskboard.js';
import {openFileBoard} from './rough-chat-files.js';

// Rough of 社内チャット. The layout is Chatwork's (本人 2026-12-10「その通りに並べてあげた方がわかりやすい」):
// on top 更新・検索 and タスク管理・ファイル管理; below it チャット／TO／ブックマーク over the chats, and the
// chat's name, pin, people, 招待, search, files and settings over the messages and the chat's tasks.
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
//   期限なし・日付・時刻, tied to a booking, done by the person or the one who asked, and 自分のタスク・
//   依頼したタスク across the chats in タスク管理 (rough-chat-taskboard.js). The dashboard shows the same tasks.
// Sample rows only, kept in this browser tab; nothing is sent.
const WEEK='日月火水木金土';
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
const dayOf=t=>ymd(new Date(t)),hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
// 社内チャット is used all day, so its windows close without asking (本人「保存してませんとか、はい、いいえ
// みたいなのはいらない」). Deleting, which cannot be undone, still asks once (askDelete).
const dialog=(title,body,opts={})=>roughDialog(title,body,{...opts,ask:false});
const dueText=t=>{if(!t.due)return '期限なし';const d=new Date(t.due+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+(t.time?' '+t.time.replace(/^0/,''):'');};
const groupMark=()=>el('span',{class:'rough-chat-avatar is-group','aria-hidden':'true'},icon('users'));
const bookingMark=()=>el('span',{class:'rough-chat-avatar is-booking','aria-hidden':'true'},icon('calendar-check'));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const NO=/^R-\d{10}$/;
// @名前・@全員・@担当 stand out; a 受付番号 opens that booking (for the roles that open 予約一覧).
function richText(text,role){
 const keys=['全員','担当',...staffNames()].map(n=>'@'+n).sort((a,b)=>b.length-a.length);
 return text.split(new RegExp('('+[...keys.map(esc),'R-\\d{10}'].join('|')+')')).filter(Boolean).map(part=>
  keys.includes(part)?el('span',{class:'rough-chat-mention',text:part}):NO.test(part)&&opensBookings(role)?el('a',{class:'rough-chat-no',href:bookingHref(part),text:part}):part);
}
const dot=(cls,text)=>el('span',{class:'rough-exp-state '+cls},el('i',{'aria-hidden':'true'}),text);
const sub=(text,cls='')=>el('div',{class:'rough-chat-refsub'+cls,text});
const openLink=(href,text)=>el('a',{class:'rough-side rough-chat-refopen',href,text});
const choresOf=no=>needsAction().filter(x=>x.b.no===no).map(x=>x.kind);
const bookingChip=(no,role)=>{const b=sampleBookings().find(x=>x.no===no);const text=no+(b?'　'+b.name+' 様':'');
 return opensBookings(role)?el('a',{class:'rough-chat-chip',href:bookingHref(no),title:'予約一覧で開く'},icon('calendar-check'),el('span',{text})):el('span',{class:'rough-chat-chip'},icon('calendar-check'),el('span',{text}));};
// The cards a message can carry, each showing the thing as it is now and opening it on its own
// screen, where it is dealt with. find: the thing by id; see: whether this person may see it
// (the same rule as its own screen). ctx: what the chat screen lends the card (opening a chat,
// finishing a task).
// The files on a task: the sample's stand-in photos, then images and PDFs chosen in the sample
// (kept only while the page is open, like the photos in the chat). An image opens big. A PDF shows its
// name and size: the page's guard (core/data-reader.js) stops data: links, and the page may not frame
// a PDF, so the sample cannot show what is inside.
function fileStrip(t){
 if(!t.media?.length&&!t.files?.length)return '';
 return el('div',{class:'rough-chat-photos rough-chat-taskfiles'},...(t.media?.length?[mediaStrip(t.media,'タスクの写真')]:[]),...(t.files||[]).map(f=>{
  const url=photos.get(f.id);
  if(!url&&f.type!=='application/pdf')return el('span',{class:'rough-chat-photogone',text:'ファイル：'+f.name+'（見本では、開いている間だけ見られます）'});
  return f.type==='application/pdf'?button([pdfMark(),el('span',{text:f.name}),el('small',{text:fileSize(f.size)})],()=>dialog(f.name,el('div',{class:'rough-chat-pdfbig'},el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:'72',height:'72',alt:''}),el('strong',{text:f.name}),el('span',{text:'PDF　'+fileSize(f.size)})),{width:420,tip:'見本では、付けたPDFの中身までは開けません。\n本番では、予約一覧の書類と同じPDFビューアーで開きます。'}),{class:'rough-chat-file','aria-label':f.name+'を開く'})
   :button(el('img',{src:url,alt:f.name}),()=>dialog(f.name,el('img',{class:'rough-chat-photobig',src:url,alt:f.name}),{width:720}),{class:'rough-chat-photo','aria-label':f.name+'を開く'});
 }));
}
const CARDS={
 expense:{label:'経費',icon:'receipt',find:id=>expenseById(id),see:canSeeExpense,name:x=>x.kind+'（'+money(x.sum)+'）',state:x=>expenseState(x),
  body:(x,me,role)=>[el('div',{class:'rough-chat-refmain',text:x.kind+'　'+money(x.sum)}),sub('申請：'+x.by+(x.memo?'　'+x.memo:'')),
   x.state==='fix'?sub('修正の理由：'+x.reason,' is-fix'):'',button('明細を開く',()=>openExpense(x.id,me,role),{class:'rough-side rough-chat-refopen'})]},
 // 予約: what still has to be done on it (the dashboard's 対応が必要), or that nothing is left.
 booking:{label:'予約',icon:'calendar-check',find:no=>sampleBookings().find(b=>b.no===no),see:(b,me,role)=>opensBookings(role)||involves(b,me),name:b=>b.no+'　'+b.name,
  state:b=>{const k=choresOf(b.no);return b.status==='cancelled'?dot('is-cancel','キャンセル'):k.length?dot('is-fix',k[0]):dot('is-ok','対応済み');},
  body:(b,me,role,ctx)=>[el('div',{class:'rough-chat-refmain',text:b.no+'　'+b.name+' 様'}),sub(b.service+'　'+(b.at?when(b.at):'日時はまだ（候補 '+(b.slots||[]).length+'件）')),
   sub('担当：'+(b.staff||'まだ')),...choresOf(b.no).slice(1).map(k=>sub('ほかに：'+k,' is-fix')),
   el('div',{class:'rough-chat-refacts'},opensBookings(role)?openLink(bookingHref(b.no),'予約一覧で開く'):'',
    ctx&&ctx.room!==BK+b.no&&canSeeRoom(BK+b.no,me,role)?button('この予約の会話',()=>ctx.open(BK+b.no),{class:'rough-side rough-chat-refopen'}):'')]},
 vehicle:{label:'車両',icon:'truck',find:id=>assets.vehicles.find(v=>v.id===id),see:()=>true,name:v=>v.label,
  state:v=>v.items.some(it=>it.state==='todo'&&alerting(it.due))?dot('is-fix','期限の確認'):dot('is-ok','対応済み'),
  body:v=>[el('div',{class:'rough-chat-refmain',text:v.label}),...v.items.filter(it=>alerting(it.due)).map(it=>sub(it.name+'：'+it.due+'（'+dueState(it.due).label+'）'+(it.state==='todo'?'':'　'+({renewed:'更新済み',done:'完了'})[it.state]),it.state==='todo'?' is-fix':'')),openLink(vehicleHref(v.id),'車両の整備で開く')]},
 licence:{label:'資格',icon:'id-card',find:id=>assets.licences.find(l=>l.id===id),see:(l,me,role)=>isAdmin(role)||l.who===me,name:l=>l.who+'：'+l.name,
  state:l=>dot(alerting(l.due)?'is-fix':'is-ok',dueState(l.due).label),
  body:l=>[el('div',{class:'rough-chat-refmain',text:l.who+'：'+l.name}),sub('期限：'+(l.due||'なし')),openLink('#/licenses/?rough=1','資格・許可証で開く')]},
 doc:{label:'書類',icon:'file-alt',find:id=>assets.docs.find(d=>d.id===id),see:(d,me,role)=>role==='company_admin',name:d=>d.name,
  state:d=>dot(alerting(latest(d).due)?'is-fix':'is-ok',dueState(latest(d).due).label),
  body:d=>[el('div',{class:'rough-chat-refmain',text:d.name}),sub('期限：'+(latest(d).due||'なし')),openLink('#/company-documents/?rough=1','登録書類で開く')]},
 // タスク: as it is now; the person it is given to (or who asked) finishes it from the card.
 task:{label:'タスク',icon:'clipboard-check',find:taskById,see:canSeeTask,name:t=>t.text,
  state:t=>t.done?dot('is-ok','完了'):isLate(t)?dot('is-fix','期限切れ'):dot('is-wait','未完了'),
  body:(t,me,role,ctx)=>[el('div',{class:'rough-chat-refmain',text:t.text}),sub((t.who?'担当：'+t.who+'　':'')+'期日：'+dueText(t)),
   t.done&&t.doneBy?sub('完了：'+t.doneBy+'　'+stamp(t.doneAt)):'',t.ref?.type==='booking'?bookingChip(t.ref.id,role):'',
   fileStrip(t),!t.done&&canCompleteTask(t,me,role)&&ctx?button('完了にする',()=>ctx.done(t),{class:'primary rough-chat-refopen'}):'']},
};
// 引用 (Chatwork's [qt]): who wrote it, when, and the words, kept with the message that quotes it.
const quoteBlock=q=>el('blockquote',{class:'rough-chat-qt'},el('div',{class:'rough-chat-qthead'},staffAvatar(q.who,22),el('strong',{text:q.who}),el('time',{text:stamp(q.t)})),el('p',{text:q.text}));
const SETTINGS='#/settings/?rough=1&panel=chat-groups';
const cardName=ref=>{const c=CARDS[ref?.type],x=c?.find(ref.id);return c?c.label+'：'+(x?c.name(x):'—'):'';};


export function roughChatView(me,role='company_admin',query=new URLSearchParams()){
 const one=solo(),names=()=>staffNames(),giving=!one&&canGiveTasks(role);
 const label=id=>id==='me'?'マイチャット':id.startsWith('dm:')?roomMembers(id).find(n=>n!==me)||'':bookingOfRoom(id)?bookingOfRoom(id).no+'　'+bookingOfRoom(id).name+' 様':work.groups.find(g=>g.id===id)?.label||'';
 const plainRooms=()=>one?['me']:[...work.groups.map(g=>g.id).filter(id=>canSeeRoom(id,me,role)),...names().filter(n=>n!==me).map(n=>dmId(me,n)).filter(id=>roomMembers(id).includes(me))];
 const bookingRooms=()=>one?[]:[...new Set([...chat.messages.map(m=>m.room),room].filter(id=>id?.startsWith(BK)))].filter(id=>bookingOfRoom(id)&&canSeeRoom(id,me,role));
 const known=id=>!!id&&(plainRooms().includes(id)||(!one&&!!bookingOfRoom(id)&&canSeeRoom(id,me,role)));
 const seeRoom=id=>one?id==='me':id!=='me'&&canSeeRoom(id,me,role)&&(!id.startsWith(BK)||!!bookingOfRoom(id));
 const muted=id=>!!chat.muted?.[me]?.[id];
 const roomTasks=id=>tasks().filter(t=>canSeeTask(t,me,role)&&(one||t.room===id||(bookingOfRoom(id)&&t.ref?.type==='booking'&&BK+t.ref.id===id)));
 const myOpenTasks=()=>tasks().filter(t=>!t.done&&canSeeTask(t,me,role)&&(one||t.who===me));
 let room=one?'me':known('genba')?'genba':plainRooms()[0],tab=one?'chats':query.get('tab')==='to'?'to':query.get('tab')==='bookmarks'?'bookmarks':'chats';
 let filter='all',search='',searchRoom='',onlyMine=false,showDone=false,attach=null,replyTo=null,quoteOf=null,flash='',toBottom=true,heldUnread='',sideForm=null,acting='',board=null;
 const pending=[],receipts=new Set();
 const node=el('section',{class:'dashboard-content rough-tool rough-chat'});
 const topbar=el('header',{class:'rough-chat-topbar'});
 const tabs=el('div',{class:'rough-chat-tabs',role:'tablist','aria-label':'一覧の切り替え'}),tools=el('div',{class:'rough-chat-listtools'}),list=el('nav',{class:'rough-chat-rooms','aria-label':'チャットの一覧'});
 const head=el('header',{class:'rough-chat-head'}),feed=el('div',{class:'rough-chat-feed',role:'log','aria-live':'polite'}),side=el('aside',{class:'rough-chat-side','aria-label':'概要とタスク'});
 const box=el('textarea',{rows:'2','aria-label':'メッセージ'});
 const enter=el('input',{type:'checkbox'});enter.checked=chat.enter;enter.addEventListener('change',()=>{chat.enter=enter.checked;keepChat(true);paintHint();});
 const send=button('送信',()=>post(),{class:'primary rough-chat-sendbtn'});
 const pick=el('div',{class:'rough-chat-pick rough-chat-topick',hidden:true}),cards=el('div',{class:'rough-chat-pick',hidden:true});
 // ▼ right of 送信 (Chatwork): 予約送信. 予約中: the writer's messages waiting in this chat.
 const sendMenu=el('div',{class:'rough-chat-pick is-right',hidden:true},button([icon('clock'),' 予約送信'],()=>{sendMenu.hidden=true;scheduleDialog(null);}));
 const schedBar=el('div',{class:'rough-chat-schedbar',hidden:true}),schedList=el('div',{class:'rough-chat-pick rough-chat-schedlist',hidden:true});
 // One of these lists is open at a time (and a message's … menu); a press outside or Esc closes it.
 // The button of the open list shows aria-expanded (and no name on hover over the list).
 const popups=[pick,cards,sendMenu,schedList],owner=new Map();
 const syncOwners=()=>popups.forEach(x=>owner.get(x)?.setAttribute('aria-expanded',String(!x.hidden)));
 const only=list=>{closeMenu();popups.forEach(x=>{if(x!==list)x.hidden=true;});list.hidden=!list.hidden;fit(list);syncOwners();};
 const closePopups=()=>{const menu=closeMenu();if(popups.some(x=>!x.hidden)){popups.forEach(x=>x.hidden=true);syncOwners();return true;}return menu;};
 const more=button(line('down'),()=>only(sendMenu),{class:'primary rough-chat-sendmore','aria-label':'予約送信','data-tip':'予約送信'});
 // A list that opens above the message box (宛先・用事を貼る) stays inside the chat, from below the
 // chat's title down to the box, and scrolls inside when longer (本人「添付したところがスクロールできない」).
 const fit=list=>{if(list.hidden)return;const top=Math.max(head.getBoundingClientRect().bottom,0),bottom=list.parentElement.getBoundingClientRect().top;list.style.maxHeight=Math.max(120,Math.floor(bottom-top-8))+'px';list.scrollTop=0;};
 // 宛先 = Chatwork's TO (本人 2026-12-10「宛先を自分で指定できる…検索できたり」): a search, すべて選択,
 // ALL (everyone in the chat is told), and the people with their faces. In a booking's conversation
 // anyone may be called in (an @ brings them into it), and 担当 calls the people assigned to it.
 // The chosen names go at the head of the message.
 const addTo=list=>{const head=list.filter(n=>!new RegExp('@'+esc(n)+'(\\s|$)').test(box.value)).map(n=>'@'+n+' ').join('');
  box.value=head+box.value;pick.hidden=true;syncOwners();box.focus();box.selectionStart=box.selectionEnd=box.value.length;};
 function paintTo(){
  const b=bookingOfRoom(room),people=(b?names():roomMembers(room)).filter(n=>n!==me),members=roomMembers(room).filter(n=>n!==me),crew=b?assignedTo(b):[];
  const find=el('input',{type:'search',placeholder:'メンバー名を検索','aria-label':'メンバー名を検索'}),rows=el('div',{class:'rough-chat-torows'});
  let shown=people;
  const paintRows=()=>{const q=find.value.trim().toLowerCase();shown=people.filter(n=>n.toLowerCase().includes(q));
   rows.replaceChildren(...(q?[]:[button([el('span',{class:'rough-chat-tomark',text:'ALL'}),el('span',{text:'すべてのメンバー'}),el('small',{text:'（'+members.length+'人に通知が送られます）'})],()=>addTo(['全員']),{class:'rough-chat-torow'}),
     ...(crew.length?[button([el('span',{class:'rough-chat-tomark',text:'担当'}),el('span',{text:'この予約の担当'}),el('small',{text:'（'+crew.length+'人に通知が送られます）'})],()=>addTo(['担当']),{class:'rough-chat-torow'})]:[])]),
    ...shown.map(n=>button([staffAvatar(n,22),el('span',{text:n})],()=>addTo([n]),{class:'rough-chat-torow'})),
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
  heldUnread='';postMessage(room,one?'':me,text,attach,takeExtra());clearBox();toBottom=true;paint();
 }
 const takeExtra=()=>{const extra={};if(pending.length){extra.photos=pending.map(p=>{photos.set(p.id,p.url);return {id:p.id,name:p.name};});}if(replyTo)extra.reply=replyTo;if(quoteOf)extra.quote={...quoteOf};return extra;};
 const clearBox=()=>{box.value='';attach=null;replyTo=null;quoteOf=null;pending.length=0;fileErr.hidden=true;paintAttach();};
 const fileErr=el('p',{class:'rough-field-error rough-chat-fileerr',role:'alert',hidden:true});
 const showErr=text=>{fileErr.textContent=text;fileErr.hidden=!text;};
 // What waits to be sent with the next message: a card, photos, the message replied to or quoted.
 const chip=el('div',{class:'rough-chat-attach',hidden:true}),photoRow=el('div',{class:'rough-chat-pending',hidden:true}),replyRow=el('div',{class:'rough-chat-attach rough-chat-replying',hidden:true}),quoteRow=el('div',{class:'rough-chat-quoting',hidden:true});
 function paintAttach(){
  chip.hidden=!attach;chip.replaceChildren(...(attach?[icon(CARDS[attach.type].icon),el('span',{text:cardName(attach)}),button('×',()=>{attach=null;paintAttach();},{class:'rough-icon-button','aria-label':'貼るのをやめる',title:'貼るのをやめる'})]:[]));
  photoRow.hidden=!pending.length;photoRow.replaceChildren(...pending.map(p=>el('span',{class:'rough-chat-pendingphoto'},el('img',{src:p.url,alt:p.name}),button('×',()=>{pending.splice(pending.indexOf(p),1);paintAttach();},{class:'rough-icon-button','aria-label':p.name+'を外す',title:'外す'}))));
  const r=replyTo&&chat.messages.find(m=>m.id===replyTo);replyRow.hidden=!r;
  replyRow.replaceChildren(...(r?[line('reply'),el('span',{text:'返信：'+(r.who||me)+'「'+(r.text||cardName(r.ref)).slice(0,40)+'」'}),button('×',()=>{replyTo=null;paintAttach();},{class:'rough-icon-button','aria-label':'返信をやめる',title:'返信をやめる'})]:[]));
  quoteRow.hidden=!quoteOf;quoteRow.replaceChildren(...(quoteOf?[quoteBlock(quoteOf),button(line('x'),()=>{quoteOf=null;paintAttach();box.focus();},{class:'rough-icon-button','aria-label':'引用をやめる',title:'引用をやめる'})]:[]));
 }
 const paste=tool('chores','用事を貼る',()=>{const items=chores(me,role);
  cards.replaceChildren(...(items.length?items.map(a=>button(a.kind+'：'+(a.b?a.b.name+'　':'')+a.text,()=>{attach=a.ref;paintAttach();cards.hidden=true;box.focus();})):[el('span',{class:'rough-chat-empty',text:'今の用事はありません。'})]));
  only(cards);});
 // 画像を添付 (Chatwork's clip). A chat takes images only (本人: no video); PDFs go on a task. Read as a
 // data URL (the page's rules allow data: images) and kept only while the page is open.
 const file=el('input',{type:'file',accept:IMAGE_TYPES.join(','),multiple:true,hidden:true});
 file.addEventListener('change',()=>{const errs=[];
  for(const f of file.files){
   if(!IMAGE_TYPES.includes(f.type)){errs.push('「'+f.name+'」は付けられません。付けられるのは画像だけです。');continue;}
   if(f.size>FILE_MAX){errs.push('「'+f.name+'」は'+fileSize(f.size)+'あります。1つ10MBまでの画像を付けてください。');continue;}
   const r=new FileReader();r.onload=()=>{pending.push({id:'p'+Date.now()+Math.random().toString(36).slice(2,6),name:f.name,url:r.result});paintAttach();};r.readAsDataURL(f);}
  showErr(errs.join('\n'));file.value='';});
 const photo=tool('clip','画像を添付',()=>file.click());
 const ctx={get room(){return room;},open:id=>open(id),done:t=>finish(t,true)};
 function refCard(ref){
  const c=ref&&CARDS[ref.type];if(!c)return '';const x=c.find(ref.id);
  if(!x)return el('div',{class:'rough-chat-ref is-gone',text:'この'+c.label+'は削除されました。'});
  if(!c.see(x,me,role))return el('div',{class:'rough-chat-ref is-gone',text:c.label+'のカード（権限がないため表示できません）'});
  return el('div',{class:'rough-chat-ref'},el('div',{class:'rough-chat-reftop'},icon(c.icon),el('strong',{text:c.label}),c.state(x)),...c.body(x,me,role,ctx));
 }
 function photoStrip(m){
  return el('div',{class:'rough-chat-photos'},...(m.media?[mediaStrip(m.media,'写真')]:[]),...(m.photos||[]).map(p=>photos.has(p.id)
   ?button(el('img',{src:photos.get(p.id),alt:p.name}),()=>dialog(p.name,el('img',{class:'rough-chat-photobig',src:photos.get(p.id),alt:p.name}),{width:720}),{class:'rough-chat-photo','aria-label':p.name+'を開く'})
   :el('span',{class:'rough-chat-photogone',text:'写真：'+p.name+'（見本では、開いている間だけ見られます）'})));
 }
 // 既読: only on one's own messages (Connecteam). A 1:1 chat says 既読 once the other has read it;
 // elsewhere the count opens who has read it and who has not.
 function receipt(m){
  if(one||m.who!==me)return '';
  const others=roomMembers(m.room).filter(n=>n!==me);if(!others.length)return '';
  const read=others.filter(n=>seenBy(n,m.room)>=m.t),unread=others.filter(n=>!read.includes(n));
  if(m.room.startsWith('dm:'))return read.length?el('div',{class:'rough-chat-receipt'},icon('check-double'),' 既読'):'';
  const open=receipts.has(m.id);
  return el('div',{class:'rough-chat-receipt'},button([icon(unread.length?'check':'check-double'),' 既読 '+read.length+'/'+others.length],()=>{open?receipts.delete(m.id):receipts.add(m.id);toBottom=false;paint();},{class:'rough-chat-act','aria-expanded':String(open)}),
   open?el('div',{class:'rough-chat-receiptlist'},el('div',{},el('strong',{text:'既読：'}),read.join('、')||'なし'),el('div',{},el('strong',{text:'未読：'}),unread.join('、')||'なし')):'');
 }
 function editMessage(m){
  const text=el('textarea',{rows:'4'});text.value=m.text;const f=field('メッセージ',text,520);
  dialog('メッセージを編集',el('div',{class:'rough-form'},f),{width:600,saveLabel:'メッセージを保存',tip:'編集すると、メッセージに「編集済み」と出ます。',onSave(){
   f.setError('');if(!text.value.trim()&&!m.ref&&!m.photos&&!m.media&&!m.quote){f.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   m.text=text.value.trim();m.edited=true;keepChat();toast('メッセージを変更しました');}});
 }
 // 予約送信 (Chatwork): the message and when to send it, 30 minutes to 60 days ahead in steps of 10 minutes.
 // From the message box it takes what is written there (and the card, photos, reply, quote); 予約中 changes it.
 function scheduleDialog(s){
  const at=s?s.at:schedFirst(),text=el('textarea',{rows:'4'});text.value=s?s.text:box.value.trim();
  const day=el('input',{type:'date',min:dayOf(schedFirst()),max:dayOf(lastTime()+SCHED_MAX)});day.value=dayOf(at);
  const time=el('select',{'aria-label':'時刻'},Array.from({length:144},(_,i)=>{const v=pad(i/6|0)+':'+pad(i%6*10);return el('option',{value:v},v);}));time.value=hm(at);
  const more=s?!!(s.ref||s.extra?.photos||s.extra?.quote):!!(attach||pending.length||quoteOf);
  const fText=field('メッセージ',text,520),fWhen=field('送る日時',el('div',{class:'rough-chat-when'},day,time),360);
  dialog(s?'予約を編集':'予約送信',el('div',{class:'rough-form'},fText,fWhen),{width:600,saveLabel:s?'予約を保存':'予約する',
   tip:'指定した日時に、このチャットへ送ります。\n30分後から60日後まで、10分ごとに選べます。\n送るまでは、このチャットの「予約中」で見る・直す・削除ができます。',onSave(){
    fText.setError('');fWhen.setError('');const t=+new Date(day.value+'T'+time.value);
    if(!text.value.trim()&&!more){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
    if(!day.value||!(t>=lastTime()+SCHED_MIN&&t<=lastTime()+SCHED_MAX)){fWhen.setError('30分後から60日後までの日時を選んでください。');day.focus();return '入力を確認してください。';}
    if(s){s.text=text.value.trim();s.at=t;schedule(s);toast('予約を変更しました');return;}
    schedule({room,who:one?'':me,text:text.value.trim(),ref:attach,extra:takeExtra(),at:t});clearBox();toast(stamp(t)+'に送ります');}});
 }
 function paintSched(){
  const list=scheduled(room,one?'':me);schedBar.hidden=!list.length;if(!list.length)schedList.hidden=true;
  const bar=button([icon('clock'),el('span',{text:'予約中のメッセージ（'+list.length+'）'})],()=>only(schedList),{class:'rough-chat-schedopen','aria-expanded':String(!schedList.hidden)});owner.set(schedList,bar);schedBar.replaceChildren(bar);
  schedList.replaceChildren(...list.map(s=>el('div',{class:'rough-chat-schedrow'},
   el('time',{text:stamp(s.at)}),el('span',{class:'rough-chat-schedtext',text:s.text||cardName(s.ref)||'写真'}),
   el('span',{class:'rough-chat-schedacts'},button('編集',()=>{schedList.hidden=true;scheduleDialog(s);},{class:'rough-chat-act'}),
    button('削除',async()=>{if(!await askDelete((s.text||cardName(s.ref)||'写真').slice(0,30)))return;unschedule(s);toast('予約を削除しました');},{class:'rough-chat-act'}),
    // The sample's clock stands still; this moves it to the time, as if the wait were over.
    button('見本：この時刻まで進める',()=>{schedList.hidden=true;toBottom=true;sendDue(s.at);},{class:'rough-chat-act is-sample',title:'見本では時刻が進まないので、この予約の時刻まで進めて送ります'})))));
 }
 async function deleteMessage(m){
  if(!await askDelete((m.text||cardName(m.ref)||'写真').slice(0,30)))return;
  chat.messages=chat.messages.filter(x=>x!==m);keepChat();toast('メッセージを削除しました');
 }
 // The bar on a message (Chatwork, 本人 2026-12-10): 返信 (that person as TO, tied to the message),
 // 引用 (the words in the message box as a quote), ブックマーク, and … with コピー・未読・タスク (and
 // 編集・削除 on one's own). No reactions. It shows on hover; on a touch screen, a tap on the message.
 function replyMsg(m){replyTo=m.id;paintAttach();if(m.who&&m.who!==me)addTo([m.who]);else box.focus();}
 function quoteMsg(m){quoteOf={who:m.who||me,t:m.t,text:m.text};paintAttach();box.focus();}
 async function copyText(text){
  try{await navigator.clipboard.writeText(text);}catch{const a=el('textarea',{style:'position:fixed;opacity:0'});a.value=text;document.body.append(a);a.select();document.execCommand('copy');a.remove();}
  toast('コピーしました');
 }
 // 未読: this message and the ones after it are unread again (Chatwork's API), so the count in the list
 // comes back; the chat stays open without reading them again until it is opened or written in.
 function unreadFrom(m){heldUnread=m.room;markUnread(me,m.room,m.t);toast('このメッセージから未読にしました');}
 function closeMenu(){const m=feed.querySelector('.rough-chat-msgmenu');if(!m)return false;m.parentElement.classList.remove('is-open');m.previousElementSibling?.setAttribute('aria-expanded','false');m.remove();return true;}
 function openMenu(m,anchor){
  const same=anchor.getAttribute('aria-expanded')==='true';closePopups();if(same)return;
  const own=(m.who||me)===me,act=(ic,text,fn,cls='')=>button([line(ic),el('span',{text})],()=>{closeMenu();fn();},{class:'rough-chat-menuitem'+cls,role:'menuitem'});
  const menu=el('div',{class:'rough-chat-msgmenu',role:'menu','aria-label':'メッセージの操作'},
   m.text?act('copy','コピー',()=>copyText(m.text)):'',
   own||one?'':act('unread','未読',()=>unreadFrom(m)),
   m.text?act('task','タスク',()=>sideTask({from:m})):'',
   own&&m.text!==undefined?act('pen','編集',()=>editMessage(m)):'',
   own?act('trash','削除',()=>deleteMessage(m),' is-danger'):'');
  if(!menu.children.length)return;
  anchor.after(menu);anchor.parentElement.classList.add('is-open');anchor.setAttribute('aria-expanded','true');
  const r=menu.getBoundingClientRect(),f=feed.getBoundingClientRect();if(r.bottom>f.bottom&&r.top-r.height-anchor.offsetHeight>f.top)menu.classList.add('is-up');
  menu.querySelector('button')?.focus({preventScroll:true});
 }
 function message(m){
  const who=m.who||me,own=who===me,r=m.reply&&chat.messages.find(x=>x.id===m.reply),marked=isBookmarked(me,m.id);
  const bar=el('div',{class:'rough-chat-msgbar',role:'toolbar','aria-label':'メッセージの操作'},
   one?'':button([line('reply'),el('span',{text:'返信'})],()=>replyMsg(m),{class:'rough-chat-baract'}),
   m.text?button([line('quote'),el('span',{text:'引用'})],()=>quoteMsg(m),{class:'rough-chat-baract'}):'',
   button([line('bookmark'),el('span',{text:'ブックマーク'})],()=>{toggleBookmark(me,m.id);toast(isBookmarked(me,m.id)?'ブックマークしました':'ブックマークを外しました');},{class:'rough-chat-baract'+(marked?' is-on':''),'aria-pressed':String(marked)}),
   button(line('more'),e=>openMenu(m,e.currentTarget),{class:'rough-chat-baract is-more','aria-label':'その他の操作','aria-haspopup':'menu','aria-expanded':'false'}));
  const art=el('article',{class:'rough-chat-msg'+(!one&&toMe(m,me)?' is-tome':'')+(flash===m.id?' is-flash':'')+(acting===m.id?' is-acting':''),id:'msg-'+m.id},staffAvatar(who),
   el('div',{class:'rough-chat-msgbody'},el('div',{class:'rough-chat-msghead'},el('strong',{text:who}),m.edited?el('small',{class:'rough-chat-edited',text:'編集済み'}):'',marked?el('span',{class:'rough-chat-marked','aria-label':'ブックマーク済み'},line('bookmark')):'',el('time',{text:stamp(m.t)})),
    m.reply?button([line('reply'),el('span',{text:r?(r.who||me)+'「'+(r.text||cardName(r.ref)).slice(0,50)+'」':'（元のメッセージは削除されました）'})],()=>r&&jump(r),{class:'rough-chat-quote','aria-label':'返信元のメッセージへ'}):'',
    m.quote?quoteBlock(m.quote):'',m.text?el('p',{},...richText(m.text,role)):'',refCard(m.ref),m.media||m.photos?photoStrip(m):'',receipt(m)),bar);
  art.addEventListener('click',e=>{if(!matchMedia('(hover: none)').matches||e.target.closest('button,a,input,textarea,select'))return;
   const on=!art.classList.contains('is-acting');feed.querySelectorAll('.is-acting').forEach(x=>x.classList.remove('is-acting'));art.classList.toggle('is-acting',on);acting=on?m.id:'';});
  return art;
 }
 // Opens the message's chat and brings it to the middle of the messages (only the messages move, not the page).
 function jump(m){if(m.room!==room)open(m.room,false,true);flash=m.id;toBottom=false;paint();const n=document.getElementById('msg-'+m.id);if(n){const a=n.getBoundingClientRect(),f=feed.getBoundingClientRect();feed.scrollTop+=a.top-f.top-(f.height-a.height)/2;}setTimeout(()=>{flash='';n?.classList.remove('is-flash');},1600);}
 function open(id,bottom=true,keepTab=false){if(id!==room)sideForm=null;room=id;if(!keepTab)tab='chats';heldUnread='';acting='';markSeen(me,id);toBottom=bottom;closePopups();replyTo=null;quoteOf=null;paintAttach();paint();}
 function finish(t,done){setTaskDone(t,me,done);toast(done?'タスクを完了にしました':'タスクを未完了に戻しました');}
 // タスクを追加 (rough-chat-taskform.js): the same form on the right, from a message's …→タスク, and in タスク管理.
 const formCtx={me,one,giving,now:lastTime,rooms:()=>(one?['me']:[...plainRooms(),...bookingRooms()]).map(id=>[id,label(id)]),
  people:id=>{const b=bookingOfRoom(id);return b?names():roomMembers(id).length?roomMembers(id):names();},bookingOf:bookingOfRoom};
 const makeForm=o=>taskForm(formCtx,{room,...o});
 function sideTask(o={}){
  sideForm=makeForm({...o,onClose:(saved,where)=>{sideForm=null;if(saved&&where===room)toBottom=true;paint();}});
  paint();const r=sideForm.getBoundingClientRect(),s=side.getBoundingClientRect();if(r.top<s.top||r.bottom>s.bottom)side.scrollTop+=r.top-s.top-8;sideForm.focusText();
 }
 function taskCard(t,{withRoom=false,edit=x=>sideTask({task:x}),doneLabel='完了'}={}){
  const late=isLate(t);
  return el('li',{class:'rough-chat-task'+(t.done?' is-done':'')+(late?' is-late':'')},
   el('div',{class:'rough-chat-tasktop'},canEditTask(t,me,role)?button(t.text,()=>edit(t),{class:'rough-chat-tasktext','aria-label':'タスクを編集：'+t.text}):el('span',{class:'rough-chat-tasktext',text:t.text}),
    canCompleteTask(t,me,role)?button(t.done?'戻す':doneLabel,()=>finish(t,!t.done),{class:t.done?'rough-chat-undo':'primary rough-chat-done'}):''),
   withRoom?button([line('chat'),el('span',{text:label(t.room)})],()=>{const m=chat.messages.find(x=>x.ref?.type==='task'&&x.ref.id===t.id);m?jump(m):open(t.room);},{class:'rough-chat-taskroom','aria-label':'このタスクのチャットを開く'}):'',
   t.ref?.type==='booking'?bookingChip(t.ref.id,role):'',fileStrip(t),
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'担当：'}),staffAvatar(t.who,22),el('span',{text:t.who})),
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'依頼者：'}),staffAvatar(t.by||me,22),el('span',{text:t.by||me})),
   el('div',{class:'rough-chat-taskdue'+(late?' is-late':'')},icon('calendar-alt'),el('span',{text:dueText(t)}),late?el('span',{class:'rough-chat-latebadge',text:'期限切れ'}):'',
    canDeleteTask(t,me,role)?el('span',{class:'rough-chat-taskdel'},button(icon('trash'),async()=>{if(!await askDelete(t.text))return;removeTask(t);toast('タスクを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'タスクを削除',title:'タスクを削除'})):''));
 }
 // タスク管理 and ファイル管理 (the top right), each a big window over the chat.
 const openBoard=()=>{board=openTaskBoard({me,role,one,now:lastTime,label,taskCard:t=>taskCard(t,{withRoom:true,edit:x=>board?.edit(x),doneLabel:'完了する'}),form:({task,onClose})=>makeForm({task,onClose})});};
 const filesCtx={me,role,seeRoom,label,openItem:x=>{if(x.msg)return jump(x.msg);const m=chat.messages.find(y=>y.ref?.type==='task'&&y.ref.id===x.task.id);m?jump(m):open(x.task.room);}};
 const openFiles=(o={})=>openFileBoard(filesCtx,o);
 // The top (Chatwork): 更新 reads the chats, tasks and files again (本人「サーバーで詰まってる可能性も
 // あったりするから、それを強制的に読み込む」); what is being written stays. Then the search of
 // チャット名 and messages (in one chat, from the 🔍 of that chat), and タスク管理・ファイル管理.
 const refresh=tool('refresh','更新',()=>{
  if(refresh.classList.contains('is-spinning'))return;refresh.classList.add('is-spinning');const t0=Date.now();
  try{reloadChat();reloadTasks();paint();}catch{toast('読み込めませんでした。少し待ってから、もう一度押してください');}
  setTimeout(()=>refresh.classList.remove('is-spinning'),Math.max(0,500-(Date.now()-t0)));
 },'rough-chat-refresh');
 const find=el('input',{type:'search',placeholder:'チャット名、メッセージ','aria-label':'チャット名、メッセージを検索'});
 find.addEventListener('input',()=>{search=find.value;paintList();});
 const scope=el('span',{class:'rough-chat-scope',hidden:true});
 const paintScope=()=>{scope.hidden=!searchRoom;find.placeholder=searchRoom?'このチャットのメッセージ':'チャット名、メッセージ';
  scope.replaceChildren(...(searchRoom?[el('span',{text:label(searchRoom)}),button(line('x'),e=>{e.preventDefault();searchRoom='';paintScope();paintList();find.focus();},{class:'rough-icon-button','aria-label':'このチャットだけの検索をやめる',title:'外す'})]:[]));};
 const badge=el('b',{class:'rough-chat-badge',hidden:true});
 const boardBtn=button([line('task'),badge],openBoard,{class:'rough-chat-tool is-icon rough-chat-topbtn','aria-label':'タスク管理','data-tip':'タスク管理'});
 const filesBtn=button(line('folder'),()=>openFiles(),{class:'rough-chat-tool is-icon rough-chat-topbtn','aria-label':'ファイル管理','data-tip':'ファイル管理'});
 topbar.append(refresh,one?'':el('label',{class:'rough-chat-tofind rough-chat-find'},line('search'),scope,find),el('span',{class:'rough-chat-topright'},boardBtn,filesBtn));
 // 招待 (Chatwork): a group's people are 設定 › 社内チャットのグループ's (rough-work-store.js), so both
 // places change the same list. A group of everyone needs nobody; a booking's conversation calls the
 // chosen people in with @ (the way anyone comes into it).
 const canInvite=r=>!one&&(bookingOfRoom(r)?true:!!work.groups.find(g=>g.id===r)&&isAdmin(role));
 function invite(r){
  const g=work.groups.find(x=>x.id===r);
  if(g&&!g.members){dialog('招待',el('div',{class:'rough-chat-roomset'},el('p',{text:'「'+g.label+'」には、全員が入っています。'}),el('a',{class:'rough-side rough-chat-setlink',href:SETTINGS},'社内チャットのグループを開く')),{width:440});return;}
  const inside=roomMembers(r),out=names().filter(n=>!inside.includes(n));
  if(!out.length){dialog('招待',el('div',{class:'rough-chat-roomset'},el('p',{text:'全員が入っています。'})),{width:440});return;}
  const boxes=out.map(n=>{const c=el('input',{type:'checkbox',value:n});return el('label',{class:'rough-check rough-chat-inviterow'},c,staffAvatar(n,22),el('span',{text:n}));});
  const f=field(g?'グループに入れる人':'会話に呼ぶ人',el('div',{class:'rough-chat-invitelist'},...boxes),360);
  dialog('招待',el('div',{class:'rough-form'},f),{width:440,saveLabel:'招待する',
   tip:g?'このグループに入れる人を選びます。\n設定の「社内チャットのグループ」と同じメンバーです。':'この予約の会話に呼ぶ人を選びます。\n会話に「@名前」で書き込み、その人に届きます。',onSave(){
    f.setError('');const chosen=boxes.map(b=>b.querySelector('input')).filter(c=>c.checked).map(c=>c.value);
    if(!chosen.length){f.setError('1人以上選んでください。');return '入力を確認してください。';}
    if(g){g.members=[...g.members,...chosen];keepWork();}else postMessage(r,me,chosen.map(n=>'@'+n).join(' ')+' この予約の会話に招待しました。');
    toast(chosen.length+'人を招待しました');}});
 }
 // このチャットの設定 (the gear): 通知, and for a group its 概要 and the way to 設定.
 function roomSettings(r){
  const g=work.groups.find(x=>x.id===r),bell=el('input',{type:'checkbox'});bell.checked=!muted(r);
  bell.addEventListener('change',()=>{const m=chat.muted[me]||(chat.muted[me]={});m[r]=!bell.checked;keepChat();toast(m[r]?'このチャットの通知を切りました（自分宛ては届きます）':'このチャットの通知を入れました');});
  dialog('このチャットの設定',el('div',{class:'rough-chat-roomset'},el('label',{class:'rough-check'},bell,'このチャットの通知を受け取る'),
   g?el('div',{class:'rough-chat-setabout'},el('h3',{text:'概要'}),el('p',{text:g.about||'なし'})):'',
   g&&isAdmin(role)?el('a',{class:'rough-side rough-chat-setlink',href:SETTINGS},'名前・概要・メンバーを変える'):''),
   {width:440,tip:'通知を切っても、自分宛て（TO）のメッセージは届きます。'+(g?'\nグループの名前・概要・メンバーは、設定の「社内チャットのグループ」で変えます。':'')});
 }
 // The left list: チャット (with Chatwork's filters), TO (messages to me), ブックマーク; a search shows the
 // chats and messages found instead.
 const toMine=()=>chat.messages.filter(m=>m.room!=='me'&&canSeeRoom(m.room,me,role)&&toMe(m,me));
 const roomRow=id=>{const n=id===room&&heldUnread!==room?0:unreadIn(me,id),b=bookingOfRoom(id),g=work.groups.find(x=>x.id===id),on=pinsOf(me).includes(id),toN=toMine().filter(m=>m.room===id&&m.t>seenBy(me,id)).length;
  return el('div',{class:'rough-chat-roomrow'+(on?' is-pinned':'')},
   button([b?bookingMark():g||id==='me'?groupMark():staffAvatar(label(id)),el('span',{class:'rough-chat-roomname',text:label(id)}),muted(id)?el('span',{class:'rough-chat-muted',title:'通知を切っています'},icon('bell-slash')):'',n?el('small',{class:toN?'is-tome':muted(id)?'is-muted':'',text:String(n)}):''],()=>open(id),{class:'rough-chat-room'+(id===room?' is-on':'')+(n?' is-unread':''),'aria-current':id===room?'true':'false'}),
   button(line('pin'),()=>togglePin(me,id),{class:'rough-chat-pin','aria-label':(on?'ピン止めを外す：':'ピン止め：')+label(id),'aria-pressed':String(on),'data-tip':on?'ピン止めを外す':'ピン止め'}));};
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
   const hits=chat.messages.filter(m=>(searchRoom?m.room===searchRoom:seeRoom(m.room))&&((m.text||'')+' '+(m.who||me)+' '+cardName(m.ref)).toLowerCase().includes(q)).sort((a,b)=>b.t-a.t);
   list.replaceChildren(rooms.length?el('h4',{class:'rough-chat-listhead',text:'チャット（'+rooms.length+'）'}):'',...rooms.map(roomRow),
    hits.length?el('h4',{class:'rough-chat-listhead',text:'メッセージ（'+hits.length+'）'}):'',...hits.map(m=>hitRow(m)),
    !rooms.length&&!hits.length?el('p',{class:'rough-chat-empty',text:'見つかりませんでした。'}):'');
   return;
  }
  if(tab==='chats'){
   const keep=id=>id===room||filter==='all'||(filter==='unread'&&unreadIn(me,id)>0)||(filter==='tome'&&mineTo.some(m=>m.room===id&&m.t>seenBy(me,id)))||(filter==='task'&&roomTasks(id).some(t=>!t.done&&t.who===me));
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
 const hitRow=(m,unread=false)=>button([staffAvatar(m.who||me),el('span',{class:'rough-chat-tome'},el('small',{text:label(m.room)+'　'+stamp(m.t)}),el('span',{text:(m.text||'')+(m.ref?'［'+cardName(m.ref)+'］':'')}))],()=>jump(m),{class:'rough-chat-room rough-chat-tomeitem'+(unread?' is-unread':'')+(flash===m.id?' is-on':'')});
 // 予約の会話を始める: choose the booking, then open its conversation (ServiceTitan: the talk starts from the job).
 function startBooking(){
  const visible=sampleBookings().filter(b=>opensBookings(role)||involves(b,me));
  const bk=el('select',{},el('option',{value:''},'選んでください'),visible.map(b=>el('option',{value:b.no},b.no+'　'+b.name+' 様')));const f=field('予約',bk,440);
  dialog('予約の会話を始める',el('div',{class:'rough-form'},f),{width:540,saveLabel:'会話を開く',tip:'予約ごとの会話です。行く人（担当）は最初から入っています。\nほかの人は、@で呼ぶと会話に入ります。事務所の人（会社管理者・顧客対応）は、すべての予約の会話を見られます。',onSave(){
   f.setError('');if(!bk.value){f.setError('予約を選んでください。');return '入力を確認してください。';}open(BK+bk.value);}});
 }
 function paint(){
  if(!known(room))room=known('genba')?'genba':plainRooms()[0];
  if(heldUnread!==room)markSeen(me,room);
  paintList();paintSched();
  const n=myOpenTasks().length;badge.hidden=!n;badge.textContent=n>99?'99+':String(n);boardBtn.setAttribute('aria-label','タスク管理'+(n?'（未完了 '+n+'件）':''));
  const r=room,b=bookingOfRoom(r),g=work.groups.find(x=>x.id===r),members=roomMembers(r),pinned=pinsOf(me).includes(r);
  head.replaceChildren(b?bookingMark():g||r==='me'?groupMark():staffAvatar(label(r)),el('h2',{text:label(r)}),
   one?'':button(line('pin'),()=>togglePin(me,r),{class:'rough-chat-tool is-icon rough-chat-headpin'+(pinned?' is-on':''),'aria-pressed':String(pinned),'aria-label':pinned?'ピン止めを外す':'ピン止め','data-tip':pinned?'ピン止めを外す':'ピン止め'}),
   b&&opensBookings(role)?el('a',{class:'rough-chat-headlink',href:bookingHref(b.no)},'予約一覧で開く'):'',
   el('span',{class:'rough-chat-headtools'},
    one?'':el('span',{class:'rough-chat-members','aria-label':'メンバー '+members.length+'人',title:members.join('、')},...members.slice(0,5).map(x=>staffAvatar(x,22)),members.length>5?el('small',{text:'+'+(members.length-5)}):''),
    canInvite(r)?button([line('person'),el('span',{text:'招待'})],()=>invite(r),{class:'rough-chat-invite'}):'',
    one?'':tool('search','このチャット内を検索',()=>{searchRoom=r;paintScope();find.focus();paintList();}),
    tool('folder','このチャットのファイル',()=>openFiles({room:r})),
    tool('gear','このチャットの設定',()=>roomSettings(r))));
  // Stay at the newest message when already there (or when asked); otherwise keep the place.
  const keepTop=feed.scrollTop,atEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<40;
  const msgs=chat.messages.filter(m=>m.room===r).sort((a,c)=>a.t-c.t);
  // Messages go 60 days after they are sent (rough-chat-store.js). As Chatwork's band, the top says so; nothing to press.
  feed.replaceChildren(hasPruned(r)?el('p',{class:'rough-chat-pruned',role:'note'},line('clock'),el('span',{text:'送ってから60日を過ぎたメッセージは、古いものから削除されています。タスクは削除されません。'})):'',...(msgs.length?msgs.map(message):[el('p',{class:'rough-chat-empty',text:b?'まだメッセージはありません。この予約のことを書くと、担当の人に届きます。':'まだメッセージはありません。'})]));
  if(toBottom||(atEnd&&!flash))feed.scrollTop=feed.scrollHeight;else feed.scrollTop=keepTop;toBottom=false;
  // The chat's tasks: late ones first, then the newest (本人「一番下が古いやつ」).
  const all=roomTasks(r),mineOnly=l=>onlyMine?l.filter(t=>t.who===me):l,openT=mineOnly(all.filter(t=>!t.done)).sort(taskOrder),done=mineOnly(all.filter(t=>t.done));
  const mineBox=el('input',{type:'checkbox'});mineBox.checked=onlyMine;mineBox.addEventListener('change',()=>{onlyMine=mineBox.checked;paint();});
  const typing=sideForm?.contains(document.activeElement)?document.activeElement:null;
  side.replaceChildren(
   g?.about?el('section',{class:'rough-chat-about'},el('h3',{text:'概要'}),el('p',{text:g.about})):r==='me'?el('section',{class:'rough-chat-about'},el('h3',{text:'概要'}),el('p',{text:'自分用のメモとタスクの場所です。やることをタスクにすると、ダッシュボードの「やること」にも出ます。'})):'',
   b?el('section',{class:'rough-chat-about'},el('h3',{text:'この予約'}),refCard({type:'booking',id:b.no})):'',
   el('section',{class:'rough-chat-tasks'},sideForm?'':el('h3',{text:'タスク（'+all.filter(t=>!t.done).length+'）'}),
    sideForm||button([line('task'),el('span',{text:'タスクを追加'}),line('plus')],()=>sideTask(),{class:'rough-chat-addtask'}),
    one?'':el('label',{class:'rough-check rough-chat-mine'},mineBox,'自分のタスクのみ表示'),
    el('ul',{class:'rough-chat-tasklist'},openT.length?openT.map(t=>taskCard(t)):el('li',{class:'rough-chat-empty',text:'未完了のタスクはありません。'})),
    done.length?button(showDone?'完了したタスクを隠す':'完了したタスク（'+done.length+'件）',()=>{showDone=!showDone;paint();},{class:'rough-side rough-chat-donebtn'}):'',
    showDone?el('ul',{class:'rough-chat-tasklist'},done.map(t=>taskCard(t))):''));
  typing?.focus({preventScroll:true});
 }
 owner.set(pick,to).set(cards,paste).set(sendMenu,more);
 node.addEventListener('pointerdown',e=>{if(!e.target.closest('.rough-chat-pick,.rough-chat-msgmenu,[aria-expanded="true"]'))closePopups();});
 node.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&closePopups())e.preventDefault();});
 paintHint();
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：社内チャット'})),
  el('div',{class:'rough-chat-panel'+(one?' is-solo':'')},topbar,one?'':tabs,head,one?'':el('div',{class:'rough-chat-left'},tools,list),
   el('section',{class:'rough-chat-main'},feed,el('div',{class:'rough-chat-compose'},
    schedBar,el('div',{class:'rough-chat-toolbar'},one?'':to,photo,paste,file,el('label',{class:'rough-check rough-chat-enter'},enter,'Enterで送信'),el('span',{class:'rough-chat-sendgroup'},send,more)),pick,cards,sendMenu,schedList,replyRow,quoteRow,chip,photoRow,fileErr,box)),side));
 // 「チャットで聞く」 (the dashboard, 経費): the chat and the card to send, addressed to the person it is about.
 const askRoom=query.get('room'),askRef=/^(\w+):(.+)$/.exec(query.get('ref')||'');
 if(askRoom&&known(askRoom))room=askRoom;
 if(askRef&&CARDS[askRef[1]]?.find(askRef[2])){attach={type:askRef[1],id:askRef[2]};const x=CARDS[askRef[1]].find(askRef[2]);
  const t=askRef[1]==='expense'?x.by:askRef[1]==='licence'?x.who:'';
  if(!one&&!box.value){if(askRef[1]==='booking'&&x.staff&&!assignedTo(x).every(n=>n===me))box.value='@担当 ';else if(t&&t!==me&&roomMembers(room).includes(t))box.value='@'+t+' ';}}
 paintScope();paintAttach();paint();
 const onChange=()=>paint(),EVENTS=['rough-tasks','rough-chat','rough-expenses','rough-work','rough-staff','rough-assets'];EVENTS.forEach(e=>addEventListener(e,onChange));
 // From the dashboard's 期日を過ぎたタスク: タスク管理 opens over the chat.
 const boardFirst=query.get('board')==='tasks'||query.get('tab')==='tasks';
 return {title:'社内チャット',titleIcon:'comments',node,mount(){feed.scrollTop=feed.scrollHeight;if(attach)box.focus();if(boardFirst)openBoard();},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

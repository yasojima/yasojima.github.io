import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,askDelete} from './rough-settings-view.js';
import {tasks,saveTask,removeTask,solo,taskById,canSeeTask,canGiveTasks,canEditTask,canCompleteTask,canDeleteTask,giveTasks,setTaskDone} from './rough-tasks.js';
import {chat,keepChat,postMessage,dmId,photos,seenBy,markSeen,unreadIn,BK,staffNames,bookingOfRoom,assignedTo,calledIn,roomMembers,canSeeRoom,toMe} from './rough-chat-store.js';
import {work} from './rough-work-store.js';
import {expenseById,openExpense,expenseState,canSeeExpense} from './rough-expenses-view.js';
import {NOW,money,when,sampleBookings,needsAction,bookingHref} from './rough-bookings-view.js';
import {chores,involves,isAdmin,opensBookings} from './rough-chores.js';
import {assets,dueState,latest,vehicleHref,alerting} from './rough-assets.js';
import {mediaStrip} from './rough-media.js';

// Rough of 社内チャット. The layout is Chatwork's (the chats on the left, messages in the middle,
// the chat's 概要 and tasks on the right); how it works is copied from the big tools, each point
// with its source in 運用記録/20261210_社内チャットの競合調査/調査結果.md:
// - chats: groups (設定 › 社内チャットのグループ), a 1:1 chat for every two people, and a conversation
//   for each booking (ServiceTitan's job conversations; the office sees all of them, field staff
//   the ones they are in; an @ calls a person into it). A one-person business has マイチャット only.
// - messages: @名前・@全員, and @担当 in a booking's conversation (Jobber's @assigned); photos;
//   返信 (Chatwork's RE); a card of a 用事 that always shows the thing as it is now (rough-chores.js);
//   editing ("編集済み") and deleting one's own (Connecteam・Chatwork); 既読 of one's own messages
//   (Connecteam); messages to me shown green (Chatwork); search (Chatwork).
// - the list: unread counts, the filters 未読あり・自分宛ての未読あり・自分のタスクあり (Chatwork),
//   すべて既読にする (Housecall Pro), 通知を切る per chat (Connecteam: @ still reaches the person).
// - tasks (rough-tasks.js): in the timeline as a card, given to one or several people (one task each),
//   期限なし・日付・時刻, tied to a booking, done by the person or the one who asked, and 自分のタスク・
//   依頼したタスク across the chats (Chatwork's タスク管理). The dashboard shows the same tasks.
// Sample rows only, kept in this browser tab; nothing is sent.
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
const dueText=t=>{if(!t.due)return '期限なし';const d=new Date(t.due+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+(t.time?' '+t.time.replace(/^0/,''):'');};
const today=()=>{const d=new Date(NOW);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const late=t=>!t.done&&!!t.due&&t.due<today();
const initials=n=>n.split(/\s+/).map(s=>s[0]).join('').slice(0,2);
const COLORS=['#2e7d32','#1565c0','#6a1b9a','#c25700','#00838f'];
const colorOf=n=>COLORS[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%COLORS.length];
const avatar=(name,size='')=>el('span',{class:'rough-chat-avatar '+size,style:'background:'+colorOf(name),text:initials(name),'aria-hidden':'true'});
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
  state:t=>t.done?dot('is-ok','完了'):late(t)?dot('is-fix','期限切れ'):dot('is-wait','未完了'),
  body:(t,me,role,ctx)=>[el('div',{class:'rough-chat-refmain',text:t.text}),sub((t.who?'担当：'+t.who+'　':'')+'期日：'+dueText(t)),
   t.done&&t.doneBy?sub('完了：'+t.doneBy+'　'+stamp(t.doneAt)):'',t.ref?.type==='booking'?bookingChip(t.ref.id,role):'',
   !t.done&&canCompleteTask(t,me,role)&&ctx?button('完了にする',()=>ctx.done(t),{class:'primary rough-chat-refopen'}):'']},
};
const cardName=ref=>{const c=CARDS[ref?.type],x=c?.find(ref.id);return c?c.label+'：'+(x?c.name(x):'—'):'';};

export function roughChatView(me,role='company_admin',query=new URLSearchParams()){
 const one=solo(),names=()=>staffNames();
 const label=id=>id==='me'?'マイチャット':id.startsWith('dm:')?roomMembers(id).find(n=>n!==me)||'':bookingOfRoom(id)?bookingOfRoom(id).no+'　'+bookingOfRoom(id).name+' 様':work.groups.find(g=>g.id===id)?.label||'';
 const plainRooms=()=>one?['me']:[...work.groups.map(g=>g.id).filter(id=>canSeeRoom(id,me,role)),...names().filter(n=>n!==me).map(n=>dmId(me,n)).filter(id=>roomMembers(id).includes(me))];
 const bookingRooms=()=>one?[]:[...new Set([...chat.messages.map(m=>m.room),room].filter(id=>id?.startsWith(BK)))].filter(id=>bookingOfRoom(id)&&canSeeRoom(id,me,role));
 const known=id=>!!id&&(plainRooms().includes(id)||(!one&&!!bookingOfRoom(id)&&canSeeRoom(id,me,role)));
 const muted=id=>!!chat.muted?.[me]?.[id];
 const roomTasks=id=>tasks().filter(t=>canSeeTask(t,me,role)&&(one||t.room===id||(bookingOfRoom(id)&&t.ref?.type==='booking'&&BK+t.ref.id===id)));
 let room=one?'me':known('genba')?'genba':plainRooms()[0],tab=one?'chats':query.get('tab')==='to'?'to':query.get('tab')==='tasks'?'tasks':'chats';
 let filter='all',search='',onlyMine=false,showDone=false,attach=null,replyTo=null,flash='',toBottom=true;
 const pending=[],receipts=new Set();
 const node=el('section',{class:'dashboard-content rough-tool rough-chat'});
 const tabs=el('div',{class:'rough-chat-tabs'+(one?' is-hidden':''),role:'tablist'}),tools=el('div',{class:'rough-chat-listtools'}),list=el('nav',{class:'rough-chat-rooms','aria-label':'チャットの一覧'});
 const head=el('header',{class:'rough-chat-head'}),feed=el('div',{class:'rough-chat-feed',role:'log','aria-live':'polite'}),side=el('aside',{class:'rough-chat-side','aria-label':'概要とタスク'});
 const box=el('textarea',{rows:'2','aria-label':'メッセージ'});
 const enter=el('input',{type:'checkbox'});enter.checked=chat.enter;enter.addEventListener('change',()=>{chat.enter=enter.checked;keepChat(true);paintHint();});
 const send=button('送信',()=>post(),{class:'primary rough-chat-sendbtn'});
 const pick=el('div',{class:'rough-chat-pick',hidden:true}),cards=el('div',{class:'rough-chat-pick',hidden:true});
 const insert=text=>{const s=box.selectionStart??box.value.length,e=box.selectionEnd??s;box.value=box.value.slice(0,s)+text+box.value.slice(e);box.focus();box.selectionStart=box.selectionEnd=s+text.length;};
 // 宛先: the people in this chat; in a booking's conversation anyone (an @ calls them in) and @担当.
 const to=button([icon('at'),' 宛先'],()=>{cards.hidden=true;
  const b=bookingOfRoom(room),people=b?names().filter(n=>n!==me):roomMembers(room).filter(n=>n!==me);
  pick.replaceChildren(...['全員',...(b&&assignedTo(b).length?['担当']:[]),...people].map(n=>button('@'+n,()=>{insert('@'+n+' ');pick.hidden=true;})));pick.hidden=!pick.hidden;},{class:'rough-chat-tool','aria-label':'宛先を指定する'});
 const paintHint=()=>{box.placeholder='ここにメッセージ内容を入力\n（'+(chat.enter?'Enterキーで送信、Shift + Enterキーで改行':'Shift + Enterキーで送信')+'）';};
 // As in Chatwork: Shift+Enter sends, unless 「Enterで送信」 is on. Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;if(chat.enter?!e.shiftKey:e.shiftKey){e.preventDefault();post();}});
 function post(){
  const text=box.value.trim();if(!text&&!attach&&!pending.length)return;
  const extra={};if(pending.length){extra.photos=pending.map(p=>{photos.set(p.id,p.url);return {id:p.id,name:p.name};});}if(replyTo)extra.reply=replyTo;
  postMessage(room,one?'':me,text,attach,extra);box.value='';attach=null;replyTo=null;pending.length=0;paintAttach();toBottom=true;paint();
 }
 // What waits to be sent with the next message: a card, photos, the message replied to.
 const chip=el('div',{class:'rough-chat-attach',hidden:true}),photoRow=el('div',{class:'rough-chat-pending',hidden:true}),replyRow=el('div',{class:'rough-chat-attach rough-chat-replying',hidden:true});
 function paintAttach(){
  chip.hidden=!attach;chip.replaceChildren(...(attach?[icon(CARDS[attach.type].icon),el('span',{text:cardName(attach)}),button('×',()=>{attach=null;paintAttach();},{class:'rough-icon-button','aria-label':'貼るのをやめる',title:'貼るのをやめる'})]:[]));
  photoRow.hidden=!pending.length;photoRow.replaceChildren(...pending.map(p=>el('span',{class:'rough-chat-pendingphoto'},el('img',{src:p.url,alt:p.name}),button('×',()=>{pending.splice(pending.indexOf(p),1);paintAttach();},{class:'rough-icon-button','aria-label':p.name+'を外す',title:'外す'}))));
  const r=replyTo&&chat.messages.find(m=>m.id===replyTo);replyRow.hidden=!r;
  replyRow.replaceChildren(...(r?[icon('reply'),el('span',{text:'返信：'+(r.who||me)+'「'+(r.text||cardName(r.ref)).slice(0,40)+'」'}),button('×',()=>{replyTo=null;paintAttach();},{class:'rough-icon-button','aria-label':'返信をやめる',title:'返信をやめる'})]:[]));
 }
 const paste=button([icon('clipboard-list'),' 用事を貼る'],()=>{const items=chores(me,role);
  cards.replaceChildren(...(items.length?items.map(a=>button(a.kind+'：'+(a.b?a.b.name+'　':'')+a.text,()=>{attach=a.ref;paintAttach();cards.hidden=true;box.focus();})):[el('span',{class:'rough-chat-empty',text:'今の用事はありません。'})]));
  pick.hidden=true;cards.hidden=!cards.hidden;},{class:'rough-chat-tool','aria-label':'用事のカードを貼る'});
 // 写真: read here as a data URL (the page's rules allow data: images); kept only while the page is open.
 const file=el('input',{type:'file',accept:'image/jpeg,image/png',multiple:true,hidden:true});
 file.addEventListener('change',()=>{for(const f of file.files){const r=new FileReader();r.onload=()=>{pending.push({id:'p'+Date.now()+Math.random().toString(36).slice(2,6),name:f.name,url:r.result});paintAttach();};r.readAsDataURL(f);}file.value='';});
 const photo=button([icon('camera'),' 写真'],()=>file.click(),{class:'rough-chat-tool','aria-label':'写真を付ける'});
 const ctx={get room(){return room;},open:id=>open(id),done:t=>finish(t,true)};
 function refCard(ref){
  const c=ref&&CARDS[ref.type];if(!c)return '';const x=c.find(ref.id);
  if(!x)return el('div',{class:'rough-chat-ref is-gone',text:'この'+c.label+'は削除されました。'});
  if(!c.see(x,me,role))return el('div',{class:'rough-chat-ref is-gone',text:c.label+'のカード（権限がないため表示できません）'});
  return el('div',{class:'rough-chat-ref'},el('div',{class:'rough-chat-reftop'},icon(c.icon),el('strong',{text:c.label}),c.state(x)),...c.body(x,me,role,ctx));
 }
 function photoStrip(m){
  return el('div',{class:'rough-chat-photos'},...(m.media?[mediaStrip(m.media,'写真')]:[]),...(m.photos||[]).map(p=>photos.has(p.id)
   ?button(el('img',{src:photos.get(p.id),alt:p.name}),()=>roughDialog(p.name,el('img',{class:'rough-chat-photobig',src:photos.get(p.id),alt:p.name}),{width:720}),{class:'rough-chat-photo','aria-label':p.name+'を開く'})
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
  roughDialog('メッセージを編集',el('div',{class:'rough-form'},f),{width:600,saveLabel:'メッセージを保存',tip:'編集すると、メッセージに「編集済み」と出ます。',onSave(){
   f.setError('');if(!text.value.trim()&&!m.ref&&!m.photos&&!m.media){f.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   m.text=text.value.trim();m.edited=true;keepChat();toast('メッセージを変更しました');}});
 }
 async function deleteMessage(m){
  if(!await askDelete((m.text||cardName(m.ref)).slice(0,30)))return;
  chat.messages=chat.messages.filter(x=>x!==m);keepChat();toast('メッセージを削除しました');
 }
 function message(m){
  const who=m.who||me,own=who===me,r=m.reply&&chat.messages.find(x=>x.id===m.reply);
  return el('article',{class:'rough-chat-msg'+(!one&&toMe(m,me)?' is-tome':'')+(flash===m.id?' is-flash':''),id:'msg-'+m.id},avatar(who),
   el('div',{class:'rough-chat-msgbody'},el('div',{class:'rough-chat-msghead'},el('strong',{text:who}),m.edited?el('small',{class:'rough-chat-edited',text:'編集済み'}):'',el('time',{text:stamp(m.t)})),
    m.reply?button([icon('reply'),el('span',{text:r?(r.who||me)+'「'+(r.text||cardName(r.ref)).slice(0,50)+'」':'（元のメッセージは削除されました）'})],()=>r&&jump(r),{class:'rough-chat-quote','aria-label':'返信元のメッセージへ'}):'',
    m.text?el('p',{},...richText(m.text,role)):'',refCard(m.ref),m.media||m.photos?photoStrip(m):'',receipt(m),
    el('div',{class:'rough-chat-msgacts'},
     one?'':button([icon('reply'),' 返信'],()=>{replyTo=m.id;if(m.who&&m.who!==me&&!box.value.includes('@'+m.who))insert('@'+m.who+' ');paintAttach();box.focus();},{class:'rough-chat-act'}),
     m.text?button([icon('clipboard-check'),' タスクにする'],()=>taskDialog(null,m),{class:'rough-chat-act'}):'',
     own?button([icon('pen'),' 編集'],()=>editMessage(m),{class:'rough-chat-act'}):'',
     own?button([icon('trash'),' 削除'],()=>deleteMessage(m),{class:'rough-chat-act'}):'')));
 }
 // Opens the message's chat and brings it to the middle of the messages (only the messages move, not the page).
 function jump(m){if(m.room!==room)open(m.room,false);flash=m.id;toBottom=false;paint();const n=document.getElementById('msg-'+m.id);if(n){const a=n.getBoundingClientRect(),f=feed.getBoundingClientRect();feed.scrollTop+=a.top-f.top-(f.height-a.height)/2;}setTimeout(()=>{flash='';n?.classList.remove('is-flash');},1600);}
 function open(id,bottom=true){room=id;tab='chats';search='';markSeen(me,id);toBottom=bottom;pick.hidden=cards.hidden=true;replyTo=null;paintAttach();paint();}
 function finish(t,done){setTaskDone(t,me,done);toast(done?'タスクを完了にしました':'タスクを未完了に戻しました');}
 // タスク (Chatwork): 担当 is one or several people (one task each); 担当スタッフ gives tasks only to
 // themselves (Workyard). 期限 is なし・日付・日付と時刻 (Chatwork). A task can be tied to a booking
 // (Housecall Pro・ServiceTitan), and shows in that booking's conversation too.
 function taskDialog(t,from=null){
  const text=el('textarea',{rows:'3'});text.value=t?.text||from?.text||'';
  const b0=bookingOfRoom(room),people=b0?names():roomMembers(room).length?roomMembers(room):names();
  const whoBoxes=el('div',{class:'rough-chat-whoboxes'},...people.map(n=>{const c=el('input',{type:'checkbox',value:n});c.checked=n===(from?.who&&from.who!==me&&!one?from.who:me);return el('label',{class:'rough-check'},c,n===me?n+'（自分）':n);}));
  const whoOne=el('select',{},people.map(n=>el('option',{value:n},n)));whoOne.value=t?.who||me;
  const kind=el('select',{},[['none','期限なし'],['date','日付'],['time','日付と時刻']].map(([v,l])=>el('option',{value:v},l)));kind.value=t?(t.due?(t.time?'time':'date'):'none'):'date';
  const due=el('input',{type:'date'});due.value=t?.due||today();const time=el('input',{type:'time'});time.value=t?.time||'17:00';
  const fDue=field('期日',el('div',{class:'root-setting-row'},due,time),300),syncDue=()=>{fDue.hidden=kind.value==='none';time.hidden=kind.value!=='time';};kind.addEventListener('change',syncDue);
  const visible=sampleBookings().filter(b=>opensBookings(role)||involves(b,me));
  const bk=el('select',{},el('option',{value:''},'なし'),visible.map(b=>el('option',{value:b.no},b.no+'　'+b.name+' 様')));
  bk.value=t?(t.ref?.type==='booking'?t.ref.id:''):from?.ref?.type==='booking'?from.ref.id:b0?b0.no:'';
  const fText=field('内容',text,440),fWho=field('担当',t?whoOne:whoBoxes,440);
  const giving=!one&&canGiveTasks(role);
  roughDialog(t?'タスクを編集':'タスクを追加',el('div',{class:'rough-form'},fText,!giving?'':fWho,field('期限',kind,200),fDue,field('予約',bk,440,'','この予約の会話にも、このタスクが出ます。')),{width:540,saveLabel:'タスクを保存',
   tip:'このチャットのタスクです。チャットにも流れ、ダッシュボードの「やること」にも同じものが出ます。\n担当を何人か選ぶと、1人に1つずつタスクができます。',onSave(){
   [fText,fWho,fDue].forEach(f=>f.setError(''));
   if(!text.value.trim()){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   const who=one?['']:!giving?[me]:t?[whoOne.value]:[...whoBoxes.querySelectorAll('input:checked')].map(c=>c.value);
   if(!who.length){fWho.setError('担当を1人以上選んでください。');return '入力を確認してください。';}
   if(kind.value!=='none'&&!due.value){fDue.setError('期日を入れてください。');due.focus();return '入力を確認してください。';}
   if(kind.value==='time'&&!time.value){fDue.setError('時刻を入れてください。');time.focus();return '入力を確認してください。';}
   const next={text:text.value.trim(),due:kind.value==='none'?'':due.value,time:kind.value==='time'?time.value:'',ref:bk.value?{type:'booking',id:bk.value}:null};
   if(t){Object.assign(t,next,{who:who[0]});if(!next.time)delete t.time;if(!next.ref)delete t.ref;saveTask(t);toast('タスクを変更しました');return;}
   toBottom=true;giveTasks({...next,people:who,room,by:one?'':me,msg:from?.id||''});
   toast(who.length>1?'タスクを'+who.length+'人に追加しました':'タスクを追加しました');}});
  syncDue();
 }
 function taskCard(t,withRoom=false){
  return el('li',{class:'rough-chat-task'+(t.done?' is-done':'')},
   el('div',{class:'rough-chat-tasktop'},canEditTask(t,me,role)?button(t.text,()=>taskDialog(t),{class:'rough-chat-tasktext','aria-label':'タスクを編集：'+t.text}):el('span',{class:'rough-chat-tasktext',text:t.text}),
    canCompleteTask(t,me,role)?button(t.done?'戻す':'完了',()=>finish(t,!t.done),{class:t.done?'rough-chat-undo':'primary rough-chat-done'}):''),
   withRoom?button([icon('comments'),el('span',{text:label(t.room)})],()=>{const m=chat.messages.find(x=>x.ref?.type==='task'&&x.ref.id===t.id);m?jump(m):open(t.room);},{class:'rough-chat-taskroom','aria-label':'このタスクのチャットを開く'}):'',
   t.ref?.type==='booking'?bookingChip(t.ref.id,role):'',
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'担当：'}),avatar(t.who,'is-small'),el('span',{text:t.who})),
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'依頼者：'}),avatar(t.by||me,'is-small'),el('span',{text:t.by||me})),
   el('div',{class:'rough-chat-taskdue'+(late(t)?' is-late':'')},icon('calendar-alt'),el('span',{text:dueText(t)}),late(t)?el('span',{class:'rough-chat-latebadge',text:'期限切れ'}):'',
    canDeleteTask(t,me,role)?el('span',{class:'rough-chat-taskdel'},button(icon('trash'),async()=>{if(!await askDelete(t.text))return;removeTask(t);toast('タスクを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'タスクを削除',title:'タスクを削除'})):''));
 }
 const byDue=(a,b)=>(a.due||'9')+(a.time||'')<(b.due||'9')+(b.time||'')?-1:1;
 // The left list: チャット (with Chatwork's filters and search), 自分宛て, and タスク (Chatwork's タスク管理).
 function paintList(){
  const toMine=chat.messages.filter(m=>m.room!=='me'&&canSeeRoom(m.room,me,role)&&toMe(m,me));
  const unreadMine=id=>toMine.filter(m=>m.room===id&&m.t>seenBy(me,id)).length;
  tabs.replaceChildren(...[['chats','チャット','comments'],['to','自分宛て','at'],['tasks','タスク','clipboard-check']].map(([v,l,ic])=>button([icon(ic),el('span',{text:l}),v==='to'&&toMine.some(m=>m.t>seenBy(me,m.room))?el('i',{class:'rough-chat-dot','aria-label':'未読あり'}):''],()=>{tab=v;search='';paint();},{class:'rough-chat-tab'+(tab===v?' is-on':''),role:'tab','aria-selected':String(tab===v)})));
  if(tab==='chats'){
   const find=el('input',{type:'search',placeholder:'メッセージを検索','aria-label':'メッセージを検索',value:search});
   find.addEventListener('input',()=>{search=find.value;paintList();const f=tools.querySelector('input[type=search]');f.focus();f.selectionStart=f.selectionEnd=f.value.length;});
   const show=el('select',{'aria-label':'表示するチャット'},[['all','すべてのチャット'],['unread','未読あり'],['tome','自分宛ての未読あり'],['task','自分のタスクあり']].map(([v,l])=>el('option',{value:v},l)));show.value=filter;
   show.addEventListener('change',()=>{filter=show.value;paintList();});
   tools.replaceChildren(find,el('div',{class:'rough-chat-listrow'},show,button('すべて既読',()=>{[...plainRooms(),...bookingRooms()].forEach(id=>markSeen(me,id,undefined,false));keepChat();toast('すべて既読にしました');},{class:'rough-chat-allread',title:'すべてのチャットを既読にする'})));
  }else tools.replaceChildren();
  if(tab==='chats'&&search.trim()){
   const q=search.trim().toLowerCase(),hits=chat.messages.filter(m=>(one?m.room==='me':m.room!=='me'&&canSeeRoom(m.room,me,role))&&((m.text||'')+' '+(m.who||me)+' '+cardName(m.ref)).toLowerCase().includes(q)).sort((a,b)=>b.t-a.t);
   list.replaceChildren(...(hits.length?hits.map(m=>hitRow(m)):[el('p',{class:'rough-chat-empty',text:'見つかりませんでした。'})]));return;
  }
  if(tab==='chats'){
   const keep=id=>id===room||filter==='all'||(filter==='unread'&&unreadIn(me,id)>0)||(filter==='tome'&&unreadMine(id)>0)||(filter==='task'&&roomTasks(id).some(t=>!t.done&&t.who===me));
   const row=id=>{const n=id===room?0:unreadIn(me,id),b=bookingOfRoom(id),g=work.groups.find(x=>x.id===id);
    return button([b?bookingMark():g||id==='me'?groupMark():avatar(label(id)),el('span',{class:'rough-chat-roomname',text:label(id)}),muted(id)?el('span',{class:'rough-chat-muted',title:'通知を切っています'},icon('bell-slash')):'',n?el('small',{class:unreadMine(id)?'is-tome':muted(id)?'is-muted':'',text:String(n)}):''],()=>open(id),{class:'rough-chat-room'+(id===room?' is-on':'')+(n?' is-unread':''),'aria-current':id===room?'true':'false'});};
   const plain=plainRooms().filter(keep),bks=bookingRooms().filter(keep);
   list.replaceChildren(...plain.map(row),one?'':el('div',{class:'rough-chat-section'},el('span',{text:'予約の会話'}),button(icon('plus'),startBooking,{class:'rough-icon-button','aria-label':'予約の会話を始める',title:'予約の会話を始める'})),...bks.map(row),
    !plain.length&&!bks.length?el('p',{class:'rough-chat-empty',text:'当てはまるチャットはありません。'}):'');
  }else if(tab==='to'){
   const mine=toMine.sort((a,b)=>b.t-a.t);
   list.replaceChildren(...(mine.length?mine.map(m=>hitRow(m,m.t>seenBy(me,m.room))):[el('p',{class:'rough-chat-empty',text:'自分宛てのメッセージはありません。'})]));
  }else{
   const all=tasks().filter(t=>!t.done&&canSeeTask(t,me,role)),mineT=all.filter(t=>one||t.who===me).sort(byDue),asked=one?[]:all.filter(t=>t.by===me&&t.who!==me).sort(byDue);
   list.replaceChildren(el('h4',{class:'rough-chat-listhead',text:(one?'タスク':'自分のタスク')+'（'+mineT.length+'）'}),el('ul',{class:'rough-chat-tasklist is-list'},mineT.length?mineT.map(t=>taskCard(t,true)):el('li',{class:'rough-chat-empty',text:'未完了のタスクはありません。'})),
    one?'':el('h4',{class:'rough-chat-listhead',text:'依頼したタスク（'+asked.length+'）'}),one?'':el('ul',{class:'rough-chat-tasklist is-list'},asked.length?asked.map(t=>taskCard(t,true)):el('li',{class:'rough-chat-empty',text:'依頼して未完了のタスクはありません。'})));
  }
 }
 const hitRow=(m,unread=false)=>button([avatar(m.who||me),el('span',{class:'rough-chat-tome'},el('small',{text:label(m.room)+'　'+stamp(m.t)}),el('span',{text:(m.text||'')+(m.ref?'［'+cardName(m.ref)+'］':'')}))],()=>jump(m),{class:'rough-chat-room rough-chat-tomeitem'+(unread?' is-unread':'')});
 // 予約の会話を始める: choose the booking, then open its conversation (ServiceTitan: the talk starts from the job).
 function startBooking(){
  const visible=sampleBookings().filter(b=>opensBookings(role)||involves(b,me));
  const bk=el('select',{},el('option',{value:''},'選んでください'),visible.map(b=>el('option',{value:b.no},b.no+'　'+b.name+' 様')));const f=field('予約',bk,440);
  roughDialog('予約の会話を始める',el('div',{class:'rough-form'},f),{width:540,saveLabel:'会話を開く',tip:'予約ごとの会話です。行く人（担当）は最初から入っています。\nほかの人は、@で呼ぶと会話に入ります。事務所の人（会社管理者・顧客対応）は、すべての予約の会話を見られます。',onSave(){
   f.setError('');if(!bk.value){f.setError('予約を選んでください。');return '入力を確認してください。';}open(BK+bk.value);}});
 }
 function paint(){
  if(!known(room))room=known('genba')?'genba':plainRooms()[0];
  markSeen(me,room);
  paintList();
  const r=room,b=bookingOfRoom(r),g=work.groups.find(x=>x.id===r),members=roomMembers(r);
  const bell=one?'':button(icon(muted(r)?'bell-slash':'bell'),()=>{const m=chat.muted[me]||(chat.muted[me]={});m[r]=!m[r];keepChat();toast(m[r]?'このチャットの通知を切りました（自分宛ては届きます）':'このチャットの通知を入れました');},{class:'rough-icon-button rough-chat-bell','aria-label':muted(r)?'通知を入れる':'通知を切る',title:muted(r)?'通知を入れる':'通知を切る（自分宛ては届きます）'});
  head.replaceChildren(b?bookingMark():g||r==='me'?groupMark():avatar(label(r)),el('h2',{text:label(r)}),
   b&&opensBookings(role)?el('a',{class:'rough-chat-headlink',href:bookingHref(b.no)},'予約一覧で開く'):'',
   one?'':el('span',{class:'rough-chat-members','aria-label':'メンバー '+members.length+'人',title:members.join('、')},...members.slice(0,5).map(n=>avatar(n,'is-small')),members.length>5?el('small',{text:'+'+(members.length-5)}):''),bell);
  // Stay at the newest message when already there (or when asked); otherwise keep the place.
  const keepTop=feed.scrollTop,atEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<40;
  const msgs=chat.messages.filter(m=>m.room===r).sort((a,c)=>a.t-c.t);
  feed.replaceChildren(...(msgs.length?msgs.map(message):[el('p',{class:'rough-chat-empty',text:b?'まだメッセージはありません。この予約のことを書くと、担当の人に届きます。':'まだメッセージはありません。'})]));
  if(toBottom||(atEnd&&!flash))feed.scrollTop=feed.scrollHeight;else feed.scrollTop=keepTop;toBottom=false;
  const all=roomTasks(r),mineOnly=l=>onlyMine?l.filter(t=>t.who===me):l,openT=mineOnly(all.filter(t=>!t.done)).sort(byDue),done=mineOnly(all.filter(t=>t.done));
  const mineBox=el('input',{type:'checkbox'});mineBox.checked=onlyMine;mineBox.addEventListener('change',()=>{onlyMine=mineBox.checked;paint();});
  side.replaceChildren(
   g?.about?el('section',{class:'rough-chat-about'},el('h3',{text:'概要'}),el('p',{text:g.about})):r==='me'?el('section',{class:'rough-chat-about'},el('h3',{text:'概要'}),el('p',{text:'自分用のメモとタスクの場所です。やることをタスクにすると、ダッシュボードの「やること」にも出ます。'})):'',
   b?el('section',{class:'rough-chat-about'},el('h3',{text:'この予約'}),refCard({type:'booking',id:b.no})):'',
   el('section',{class:'rough-chat-tasks'},el('h3',{text:'タスク（'+all.filter(t=>!t.done).length+'）'}),
    button([icon('clipboard-check'),el('span',{text:'タスク追加'}),icon('plus')],()=>taskDialog(null),{class:'rough-chat-addtask'}),
    one?'':el('label',{class:'rough-check rough-chat-mine'},mineBox,'自分のタスクのみ表示'),
    el('ul',{class:'rough-chat-tasklist'},openT.length?openT.map(t=>taskCard(t)):el('li',{class:'rough-chat-empty',text:'未完了のタスクはありません。'})),
    done.length?button(showDone?'完了したタスクを隠す':'完了したタスク（'+done.length+'件）',()=>{showDone=!showDone;paint();},{class:'rough-side rough-chat-donebtn'}):'',
    showDone?el('ul',{class:'rough-chat-tasklist'},done.map(t=>taskCard(t))):''));
 }
 paintHint();
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：社内チャット'})),
  el('div',{class:'rough-chat-panel'+(one?' is-solo':'')},one?'':el('div',{class:'rough-chat-left'},tabs,tools,list),
   el('section',{class:'rough-chat-main'},head,feed,el('div',{class:'rough-chat-compose'},
    el('div',{class:'rough-chat-toolbar'},one?'':to,paste,photo,file,el('label',{class:'rough-check rough-chat-enter'},enter,'Enterで送信'),send),pick,cards,replyRow,chip,photoRow,box)),side));
 // 「チャットで聞く」 (the dashboard, 経費): the chat and the card to send, addressed to the person it is about.
 const askRoom=query.get('room'),askRef=/^(\w+):(.+)$/.exec(query.get('ref')||'');
 if(askRoom&&known(askRoom))room=askRoom;
 if(askRef&&CARDS[askRef[1]]?.find(askRef[2])){attach={type:askRef[1],id:askRef[2]};const x=CARDS[askRef[1]].find(askRef[2]);
  const t=askRef[1]==='expense'?x.by:askRef[1]==='licence'?x.who:'';
  if(!one&&!box.value){if(askRef[1]==='booking'&&x.staff&&!assignedTo(x).every(n=>n===me))box.value='@担当 ';else if(t&&t!==me&&roomMembers(room).includes(t))box.value='@'+t+' ';}}
 paintAttach();paint();
 const onChange=()=>paint(),EVENTS=['rough-tasks','rough-chat','rough-expenses','rough-work','rough-staff','rough-assets'];EVENTS.forEach(e=>addEventListener(e,onChange));
 return {title:'社内チャット',titleIcon:'comments',node,mount(){feed.scrollTop=feed.scrollHeight;if(attach)box.focus();},dispose(){EVENTS.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

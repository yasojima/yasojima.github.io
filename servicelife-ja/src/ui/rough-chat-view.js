import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,askDelete} from './rough-settings-view.js';
import {tasks,saveTask,removeTask,newId,solo} from './rough-tasks.js';
import {STAFF as STAFF_LIST} from './rough-staff.js';
import {chat,keepChat,postMessage,T,dmId} from './rough-chat-store.js';
import {work} from './rough-work-store.js';
import {expenseById,openExpense,expenseState,expenseAlerts,canSeeExpense} from './rough-expenses-view.js';
import {NOW,money} from './rough-bookings-view.js';

// Rough of 社内チャット, laid out like Chatwork: the chat list on the left (チャット / 自分宛て),
// messages in the middle, the chat's 概要 and its tasks on the right. Tasks (担当・依頼者・期日)
// also show on the dashboard. A one-person business has only マイチャット (its own notes and
// tasks), like Chatwork's. A message can carry a card of an expense (用事を貼る, or 「チャットで聞く」
// from the dashboard and the expense): the card shows the expense as it is now and opens it, so
// once it is approved the card says so and the dashboard row is gone. Sample rows only.
// Everyone registered in 勤怠 (rough-staff.js).
const staffNames=()=>STAFF_LIST.map(x=>x.name);
// The groups, their 概要 and members come from 設定 › 社内チャットのグループ (null = everyone).
const groupMembers=(g,names)=>g.members?names.filter(n=>g.members.includes(n)):names;
const state=chat,keep=keepChat;
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
const dueText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const today=()=>{const d=new Date(NOW);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const initials=n=>n.split(/\s+/).map(s=>s[0]).join('').slice(0,2);
const COLORS=['#2e7d32','#1565c0','#6a1b9a','#c25700','#00838f'];
const colorOf=n=>COLORS[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%COLORS.length];
const avatar=(name,size='')=>el('span',{class:'rough-chat-avatar '+size,style:'background:'+colorOf(name),text:initials(name),'aria-hidden':'true'});
const groupMark=()=>el('span',{class:'rough-chat-avatar is-group','aria-hidden':'true'},icon('users'));
// @名前 and @全員 stand out in a message.
function richText(text,names){
 const keys=['全員',...names].sort((a,b)=>b.length-a.length).map(n=>'@'+n),out=[];let rest=text;
 while(rest){const hits=keys.map(k=>[rest.indexOf(k),k]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0]);
  if(!hits.length){out.push(rest);break;}const [i,k]=hits[0];if(i)out.push(rest.slice(0,i));out.push(el('span',{class:'rough-chat-mention',text:k}));rest=rest.slice(i+k.length);}
 return out;
}

export function roughChatView(me,role='company_admin',query=new URLSearchParams()){
 const names=[...new Set([me,...staffNames()].filter(Boolean))],others=names.filter(n=>n!==me);
 const one=solo();
 const rooms=()=>one?[{id:'me',label:'マイチャット',about:'自分用のメモとタスクの場所です。やることをタスクにすると、ダッシュボードの「やること」にも出ます。',members:[me]}]
  :[...work.groups.filter(g=>groupMembers(g,names).includes(me)).map(g=>({...g,group:true,members:groupMembers(g,names)})),...others.map(n=>({id:dmId(me,n),label:n,about:'',members:[me,n]}))];
 const roomOf=id=>rooms().find(r=>r.id===id);
 const toMe=m=>m.who!==me&&(m.text.includes('@'+me)||m.text.includes('@全員'));
 let room=one?'me':(roomOf('genba')||rooms()[0]).id,tab='chats',onlyMine=false,showDone=false;
 const node=el('section',{class:'dashboard-content rough-tool rough-chat'});
 const tabs=el('div',{class:'rough-chat-tabs',role:'tablist'}),list=el('nav',{class:'rough-chat-rooms','aria-label':'チャットの一覧'});
 const head=el('header',{class:'rough-chat-head'}),feed=el('div',{class:'rough-chat-feed',role:'log','aria-live':'polite'}),side=el('aside',{class:'rough-chat-side','aria-label':'概要とタスク'});
 const box=el('textarea',{rows:'2','aria-label':'メッセージ'});
 const enter=el('input',{type:'checkbox'});enter.checked=state.enter;enter.addEventListener('change',()=>{state.enter=enter.checked;keep();paintHint();});
 const send=button('送信',()=>post(),{class:'primary rough-chat-sendbtn'});
 const pick=el('div',{class:'rough-chat-pick',hidden:true});
 const to=button([icon('at'),' 宛先'],()=>{cards.hidden=true;pick.replaceChildren(...['全員',...roomOf(room).members.filter(n=>n!==me)].map(n=>button('@'+n,()=>{insert('@'+n+' ');pick.hidden=true;})));pick.hidden=!pick.hidden;},{class:'rough-chat-tool','aria-label':'宛先を指定する'});
 const insert=text=>{const s=box.selectionStart??box.value.length,e=box.selectionEnd??s;box.value=box.value.slice(0,s)+text+box.value.slice(e);box.focus();box.selectionStart=box.selectionEnd=s+text.length;};
 const paintHint=()=>{box.placeholder='ここにメッセージ内容を入力\n（'+(state.enter?'Enterキーで送信、Shift + Enterキーで改行':'Shift + Enterキーで送信')+'）';};
 // As in Chatwork: Shift+Enter sends, unless 「Enterで送信」 is on. Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;if(state.enter?!e.shiftKey:e.shiftKey){e.preventDefault();post();}});
 function post(){const text=box.value.trim();if(!text&&!attach)return;postMessage(room,one?'':me,text,attach);box.value='';attach=null;paintAttach();paint();feed.scrollTop=feed.scrollHeight;}
 // A card waiting to be sent with the next message (用事を貼る, or opened from 「チャットで聞く」).
 let attach=null;const chip=el('div',{class:'rough-chat-attach',hidden:true});
 const paintAttach=()=>{chip.hidden=!attach;if(!attach)return chip.replaceChildren();const x=expenseById(attach.id);
  chip.replaceChildren(icon('receipt'),el('span',{text:'経費：'+(x?x.kind+'（'+money(x.sum)+'）':'—')}),button('×',()=>{attach=null;paintAttach();},{class:'rough-icon-button','aria-label':'貼るのをやめる',title:'貼るのをやめる'}));};
 const cards=el('div',{class:'rough-chat-pick',hidden:true});
 const paste=button([icon('clipboard-list'),' 用事を貼る'],()=>{const list=expenseAlerts(me,role);
  cards.replaceChildren(...(list.length?list.map(a=>button(a.kind+'：'+a.text,()=>{attach={type:'expense',id:a.id};paintAttach();cards.hidden=true;box.focus();})):[el('span',{class:'rough-chat-empty',text:'今の用事はありません。'})]));
  pick.hidden=true;cards.hidden=!cards.hidden;},{class:'rough-chat-tool','aria-label':'用事のカードを貼る'});
 // The card in a message: the expense as it is now. Someone who may not see it gets only a line.
 function refCard(ref){
  if(ref?.type!=='expense')return '';const x=expenseById(ref.id);
  if(!x)return el('div',{class:'rough-chat-ref is-gone',text:'この経費は削除されました。'});
  if(!canSeeExpense(x,me,role))return el('div',{class:'rough-chat-ref is-gone',text:'経費のカード（権限がないため表示できません）'});
  return el('div',{class:'rough-chat-ref'},
   el('div',{class:'rough-chat-reftop'},icon('receipt'),el('strong',{text:'経費'}),expenseState(x)),
   el('div',{class:'rough-chat-refmain',text:x.kind+'　'+money(x.sum)}),
   el('div',{class:'rough-chat-refsub',text:'申請：'+x.by+(x.memo?'　'+x.memo:'')}),
   x.state==='fix'?el('div',{class:'rough-chat-refsub is-fix',text:'修正の理由：'+x.reason}):'',
   button('明細を開く',()=>openExpense(x.id,me,role),{class:'rough-side rough-chat-refopen'}));
 }
 const lastSeen=id=>state.seen[id]||T('12-07 12:30');
 const unread=id=>state.messages.filter(m=>m.room===id&&m.who!==me&&m.t>lastSeen(id)).length;
 const open=id=>{state.seen[room]=Math.max(NOW,...state.messages.map(m=>m.t));room=id;keep();paint();feed.scrollTop=feed.scrollHeight;};
 function taskDialog(t,fromText=''){
  const text=el('textarea',{rows:'3'});text.value=t?.text||fromText;
  const who=el('select',{},roomOf(t?.room||room).members.map(n=>el('option',{value:n},n)));who.value=t?.who||me;
  const due=el('input',{type:'date'});due.value=t?.due||today();
  const fText=field('内容',text,440),fDue=field('期日',due,200);
  roughDialog(t?'タスクを編集':'タスクを追加',el('div',{class:'rough-form'},fText,one?'':field('担当',who,240),fDue),{width:520,saveLabel:'タスクを保存',tip:'このチャットのタスクです。ダッシュボードの「やること」にも同じものが出ます。\n担当の人には、通知が届きます（本番）。',onSave(){
   fText.setError('');if(!text.value.trim()){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   const next={text:text.value.trim(),who:one?'':who.value,due:due.value};
   if(t){Object.assign(t,next);saveTask(t);}else saveTask({id:newId('t'),done:false,by:one?'':me,room,...next});
   toast(t?'タスクを変更しました':'タスクを追加しました');}});
 }
 function taskCard(t){
  const late=!t.done&&t.due&&t.due<today();
  return el('li',{class:'rough-chat-task'+(t.done?' is-done':'')},
   el('div',{class:'rough-chat-tasktop'},button(t.text,()=>taskDialog(t),{class:'rough-chat-tasktext','aria-label':'タスクを編集：'+t.text}),
    button(t.done?'戻す':'完了',()=>{t.done=!t.done;saveTask(t);toast(t.done?'タスクを完了にしました':'タスクを未完了に戻しました');},{class:t.done?'rough-chat-undo':'primary rough-chat-done'})),
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'担当：'}),avatar(t.who,'is-small'),el('span',{text:t.who})),
   one?'':el('div',{class:'rough-chat-taskwho'},el('span',{text:'依頼者：'}),avatar(t.by||me,'is-small'),el('span',{text:t.by||me})),
   el('div',{class:'rough-chat-taskdue'+(late?' is-late':'')},icon('calendar-alt'),el('span',{text:t.due?dueText(t.due):'期日なし'}),late?el('span',{class:'rough-chat-latebadge',text:'期限切れ'}):'',
    el('span',{class:'rough-chat-taskdel'},button(icon('trash'),async()=>{if(!await askDelete(t.text))return;removeTask(t);toast('タスクを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'タスクを削除',title:'タスクを削除'}))));
 }
 function paint(){
  if(!roomOf(room))room=(roomOf('genba')||rooms()[0]).id;
  tabs.replaceChildren(...[['chats','チャット','comments'],['to','自分宛て','at']].map(([v,l,ic])=>button([icon(ic),el('span',{text:l}),v==='to'&&state.messages.some(m=>toMe(m)&&m.t>lastSeen(m.room))?el('i',{class:'rough-chat-dot','aria-label':'未読あり'}):''],()=>{tab=v;paint();},{class:'rough-chat-tab'+(tab===v?' is-on':''),role:'tab','aria-selected':String(tab===v)})));
  if(tab==='chats')list.replaceChildren(...rooms().map(r=>{const n=r.id===room?0:unread(r.id);
   return button([r.group?groupMark():avatar(r.label),el('span',{class:'rough-chat-roomname',text:r.label}),n?el('small',{text:String(n)}):''],()=>open(r.id),{class:'rough-chat-room'+(r.id===room?' is-on':'')+(n?' is-unread':''),'aria-current':r.id===room?'true':'false'});}));
  else{const mine=state.messages.filter(toMe).sort((a,b)=>b.t-a.t);
   list.replaceChildren(...(mine.length?mine.map(m=>button([avatar(m.who),el('span',{class:'rough-chat-tome'},el('small',{text:roomOf(m.room).label+'　'+stamp(m.t)}),el('span',{text:m.text}))],()=>{tab='chats';open(m.room);},{class:'rough-chat-room rough-chat-tomeitem'})):[el('p',{class:'rough-chat-empty',text:'自分宛てのメッセージはありません。'})]));}
  const r=roomOf(room);
  head.replaceChildren(r.group?groupMark():avatar(r.label),el('h2',{text:r.label}),one?'':el('span',{class:'rough-chat-members','aria-label':'メンバー '+r.members.length+'人'},...r.members.slice(0,5).map(n=>avatar(n,'is-small'))));
  const msgs=state.messages.filter(m=>m.room===room).map(m=>m.room==='me'?{...m,who:me}:m).sort((a,b)=>a.t-b.t);
  feed.replaceChildren(...(msgs.length?msgs.map(m=>el('article',{class:'rough-chat-msg'},avatar(m.who),
   el('div',{class:'rough-chat-msgbody'},el('div',{class:'rough-chat-msghead'},el('strong',{text:m.who}),el('time',{text:stamp(m.t)})),m.text?el('p',{},...richText(m.text,names)):'',refCard(m.ref),
    el('div',{class:'rough-chat-msgacts'},m.text?button([icon('clipboard-check'),' タスクにする'],()=>taskDialog(null,m.text),{class:'rough-chat-act'}):'')))):[el('p',{class:'rough-chat-empty',text:'まだメッセージはありません。'})]));
  const mineOnly=list=>onlyMine?list.filter(t=>t.who===me):list;
  const all=tasks().filter(t=>one||t.room===room),openT=mineOnly(all.filter(t=>!t.done)).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')),done=mineOnly(all.filter(t=>t.done));
  const mineBox=el('input',{type:'checkbox'});mineBox.checked=onlyMine;mineBox.addEventListener('change',()=>{onlyMine=mineBox.checked;paint();});
  side.replaceChildren(
   r.about?el('section',{class:'rough-chat-about'},el('h3',{text:'概要'}),el('p',{text:r.about})):'',
   el('section',{class:'rough-chat-tasks'},el('h3',{text:'タスク（'+all.filter(t=>!t.done).length+'）'}),
    button([icon('clipboard-check'),el('span',{text:'タスク追加'}),icon('plus')],()=>taskDialog(null),{class:'rough-chat-addtask'}),
    one?'':el('label',{class:'rough-check rough-chat-mine'},mineBox,'自分のタスクのみ表示'),
    el('ul',{class:'rough-chat-tasklist'},openT.length?openT.map(taskCard):el('li',{class:'rough-chat-empty',text:'未完了のタスクはありません。'})),
    done.length?button(showDone?'完了したタスクを隠す':'完了したタスク（'+done.length+'件）',()=>{showDone=!showDone;paint();},{class:'rough-side rough-chat-donebtn'}):'',
    showDone?el('ul',{class:'rough-chat-tasklist'},done.map(taskCard)):''));
 }
 paintHint();
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：社内チャット'})),
  el('div',{class:'rough-chat-panel'+(one?' is-solo':'')},one?'':el('div',{class:'rough-chat-left'},tabs,list),
   el('section',{class:'rough-chat-main'},head,feed,el('div',{class:'rough-chat-compose'},
    el('div',{class:'rough-chat-toolbar'},one?'':to,paste,el('label',{class:'rough-check rough-chat-enter'},enter,'Enterで送信'),send),pick,cards,chip,box)),side));
 const askRoom=query.get('room'),askRef=/^expense:(.+)$/.exec(query.get('ref')||'');
 if(askRoom&&roomOf(askRoom))room=askRoom;
 if(askRef&&expenseById(askRef[1])){attach={type:'expense',id:askRef[1]};const x=expenseById(askRef[1]);if(!one&&x.by!==me&&!box.value)box.value='@'+x.by+' ';}
 paintAttach();paint();
 const onTasks=()=>paint(),EVENTS=['rough-tasks','rough-chat','rough-expenses','rough-work','rough-staff'];EVENTS.forEach(e=>addEventListener(e,onTasks));
 return {title:'社内チャット',titleIcon:'comments',node,mount(){feed.scrollTop=feed.scrollHeight;if(attach)box.focus();},dispose(){EVENTS.forEach(e=>removeEventListener(e,onTasks));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

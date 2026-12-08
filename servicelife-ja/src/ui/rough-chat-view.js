import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {NOW} from './rough-bookings-view.js';
import {tasks,saveTask,removeTask,newId} from './rough-tasks.js';

// Rough of 社内チャット: rooms for the whole company and each group, one-to-one messages,
// @mentions, and tasks (担当・期日) that also show on the dashboard. Like Chatwork / Slack,
// kept simple. Sample rows only, kept in this browser tab; nothing is sent.
const STORE='sukimakun-preview-chat';
const ROOMS=[['all','全体のお知らせ'],['genba','現場'],['office','事務']];
const STAFF=['Alex Morgan','Priya Nair','Marcus Bell'];
const T=s=>+new Date('2026-'+s.replace(' ','T'));
const MESSAGES=[
 {room:'all',who:'Alex Morgan',t:T('12-05 17:40'),text:'@全員 年末年始は12月29日〜1月3日を休みにします。予約フォームにも出します。'},
 {room:'all',who:'Priya Nair',t:T('12-05 17:52'),text:'了解です！'},
 {room:'genba',who:'Marcus Bell',t:T('12-07 16:20'),text:'@Alex Morgan 明日のHenry Wrightさんの引っ越し、2トン車の鍵は事務所に置いておきます。'},
 {room:'genba',who:'Alex Morgan',t:T('12-07 16:32'),text:'ありがとう。7:30に取りに行きます。'},
 {room:'genba',who:'Priya Nair',t:T('12-07 17:05'),text:'段ボール10枚、明日の朝に届ける件をタスクに入れました。@Marcus Bell お願いします。'},
 {room:'office',who:'Priya Nair',t:T('12-06 10:00'),text:'Grace Kingさんの処分費の領収書、経費に入れました。'},
 {room:'dm:Marcus Bell',who:'Marcus Bell',t:T('12-07 12:00'),text:'12月11日（金）、家の用事で休みをもらえますか？シフトは休みに変えてあります。'},
];
const fresh=()=>({messages:structuredClone(MESSAGES),seen:{}});
let state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}};
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+d.getHours()+':'+pad(d.getMinutes());};
const dueText=s=>{if(!s)return '期日なし';const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
const today=()=>{const d=new Date(NOW);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const initials=n=>n.split(/\s+/).map(s=>s[0]).join('').slice(0,2);
const COLORS=['#2e7d32','#1565c0','#6a1b9a','#c25700','#00838f'];
const colorOf=n=>COLORS[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%COLORS.length];
// @名前 and @全員 stand out in a message.
function richText(text,names){
 const keys=['全員',...names].sort((a,b)=>b.length-a.length).map(n=>'@'+n),out=[];let rest=text;
 while(rest){const hits=keys.map(k=>[rest.indexOf(k),k]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0]);
  if(!hits.length){out.push(rest);break;}const [i,k]=hits[0];if(i)out.push(rest.slice(0,i));out.push(el('span',{class:'rough-chat-mention',text:k}));rest=rest.slice(i+k.length);}
 return out;
}

export function roughChatView(me){
 const names=[...new Set([me,...STAFF].filter(Boolean))],others=names.filter(n=>n!==me);
 const rooms=()=>[...ROOMS.map(([id,label])=>({id,label,group:'チャンネル'})),...others.map(n=>({id:'dm:'+n,label:n,group:'個別'}))];
 const roomLabel=id=>rooms().find(r=>r.id===id)?.label||'';
 let room='genba',showDone=false;
 const node=el('section',{class:'dashboard-content rough-tool rough-chat'});
 const list=el('nav',{class:'rough-chat-rooms','aria-label':'チャンネル'}),feed=el('div',{class:'rough-chat-feed',role:'log','aria-live':'polite'}),title=el('h2',{class:'rough-chat-title'}),side=el('aside',{class:'rough-chat-tasks','aria-label':'タスク'});
 const box=el('textarea',{rows:'2','aria-label':'メッセージ'}),send=button([icon('paper-plane'),' 送信'],()=>post(),{class:'primary'});
 const mentions=el('div',{class:'rough-chat-pick',hidden:true},['全員',...others].map(n=>button('@'+n,()=>{insert('@'+n+' ');mentions.hidden=true;})));
 const at=button(icon('at'),()=>{mentions.hidden=!mentions.hidden;},{class:'rough-icon-button','aria-label':'名前を指定する（メンション）',title:'名前を指定する（メンション）'});
 const insert=text=>{const s=box.selectionStart??box.value.length,e=box.selectionEnd??s;box.value=box.value.slice(0,s)+text+box.value.slice(e);box.focus();box.selectionStart=box.selectionEnd=s+text.length;};
 // Enter sends; Shift+Enter is a new line. Enter that confirms Japanese input does not send.
 box.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();post();}});
 function post(){const text=box.value.trim();if(!text)return;state.messages.push({room,who:me,t:Math.max(NOW,...state.messages.map(m=>m.t))+6e4,text});box.value='';keep();paint();feed.scrollTop=feed.scrollHeight;}
 const unread=id=>state.messages.filter(m=>m.room===id&&m.who!==me&&m.t>(state.seen[id]||T('12-07 12:30'))).length;
 function taskDialog(t,fromText=''){
  const text=el('textarea',{rows:'3'});text.value=t?.text||fromText;
  const who=el('select',{},[['','担当なし'],...names.map(n=>[n,n])].map(([v,l])=>el('option',{value:v},l)));who.value=t?.who??'';
  const due=el('input',{type:'date'});due.value=t?.due||today();
  const where=el('select',{},rooms().map(r=>el('option',{value:r.id},r.label)));where.value=t?.room||room;
  const fText=field('内容',text,440),fDue=field('期日',due,200);
  roughDialog(t?'タスクを編集':'タスクを追加',el('div',{class:'rough-form'},fText,field('担当',who,240),fDue,field('チャンネル',where,240)),{width:520,saveLabel:'タスクを保存',tip:'タスクは、ダッシュボードの「やること」にも同じものが出ます。\n担当の人には、通知が届きます（本番）。',onSave(){
   fText.setError('');if(!text.value.trim()){fText.setError('内容を入れてください。');text.focus();return '入力を確認してください。';}
   const next={text:text.value.trim(),who:who.value,due:due.value,room:where.value};
   if(t){Object.assign(t,next);saveTask(t);}else saveTask({id:newId('t'),done:false,...next});
   paint();toast(t?'タスクを変更しました':'タスクを追加しました');}});
 }
 function taskCard(t){
  const late=!t.done&&t.due&&t.due<today(),box=el('input',{type:'checkbox','aria-label':'完了にする'});box.checked=t.done;
  box.addEventListener('change',()=>{t.done=box.checked;saveTask(t);paint();toast(t.done?'タスクを完了にしました':'タスクを未完了に戻しました');});
  return el('li',{class:'rough-chat-task'+(t.done?' is-done':'')},box,
   el('div',{class:'rough-chat-taskbody'},button(t.text,()=>taskDialog(t),{class:'rough-chat-tasktext','aria-label':'タスクを編集：'+t.text}),
    el('div',{class:'rough-chat-taskmeta'},el('span',{class:late?'is-late':'',text:(late?'！ ':'')+dueText(t.due)}),el('span',{text:t.who||'担当なし'}),el('span',{text:'#'+roomLabel(t.room)}))),
   button(icon('trash'),async()=>{if(!await askDelete(t.text))return;removeTask(t);paint();toast('タスクを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'タスクを削除',title:'タスクを削除'}));
 }
 function paint(){
  let group='';list.replaceChildren();
  for(const r of rooms()){if(r.group!==group){group=r.group;list.append(el('h3',{text:group}));}const n=r.id===room?0:unread(r.id);
   list.append(button([el('span',{class:'rough-chat-mark',text:r.group==='個別'?'@':'#'}),el('span',{class:'rough-chat-roomname',text:r.label}),n?el('small',{text:String(n)}):null],()=>{state.seen[room]=Math.max(NOW,...state.messages.map(m=>m.t));room=r.id;keep();paint();feed.scrollTop=feed.scrollHeight;},{class:'rough-chat-room'+(r.id===room?' is-on':''),'aria-current':r.id===room?'true':'false'}));}
  title.replaceChildren(el('span',{class:'rough-chat-mark',text:room.startsWith('dm:')?'@':'#'}),roomLabel(room));
  const msgs=state.messages.filter(m=>m.room===room).sort((a,b)=>a.t-b.t);
  feed.replaceChildren(...(msgs.length?msgs.map(m=>el('article',{class:'rough-chat-msg'+(m.who===me?' is-me':'')},
   el('span',{class:'rough-chat-avatar',style:'background:'+colorOf(m.who),text:initials(m.who)}),
   el('div',{class:'rough-chat-msgbody'},el('div',{class:'rough-chat-msghead'},el('strong',{text:m.who}),el('time',{text:stamp(m.t)})),el('p',{},...richText(m.text,names))),
   button(icon('clipboard-check'),()=>taskDialog(null,m.text),{class:'rough-icon-button rough-chat-totask','aria-label':'このメッセージをタスクにする',title:'タスクにする'}))):[el('p',{class:'rough-chat-empty',text:'まだメッセージはありません。'})]));
  box.placeholder=roomLabel(room)+' にメッセージ（Enterで送信、Shift+Enterで改行）';
  const open=tasks().filter(t=>!t.done).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')),done=tasks().filter(t=>t.done);
  side.replaceChildren(el('div',{class:'rough-chat-taskhead'},el('h2',{text:'タスク'}),button([icon('plus'),' タスクを追加'],()=>taskDialog(null),{class:'primary'})),
   el('ul',{class:'rough-chat-tasklist'},open.length?open.map(taskCard):el('li',{class:'rough-chat-empty',text:'未完了のタスクはありません。'})),
   done.length?button((showDone?'完了したタスクを隠す':'完了したタスク（'+done.length+'件）'),()=>{showDone=!showDone;paint();},{class:'rough-side rough-chat-donebtn'}):'',
   showDone?el('ul',{class:'rough-chat-tasklist'},done.map(taskCard)):'');
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：社内チャット'})),
  el('div',{class:'rough-chat-panel'},list,el('section',{class:'rough-chat-main'},title,feed,el('div',{class:'rough-chat-compose'},mentions,box,el('div',{class:'rough-chat-send'},at,send))),side));
 paint();
 const onTasks=()=>paint();addEventListener('rough-tasks',onTasks);
 return {title:'社内チャット',titleIcon:'comments',node,mount(){feed.scrollTop=feed.scrollHeight;},dispose(){removeEventListener('rough-tasks',onTasks);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

import {el,button,icon} from './elements.js';
import {ask,JOBS,OUT_OF_SCOPE} from './rough-ai-agent.js';
import {aiTestAvailable} from '../core/test-ai.js';
import {openExpenseDraft} from './rough-expenses-view.js';
import {saveTask,newId,solo} from './rough-tasks.js';
import {postMessage,dmId} from './rough-chat-store.js';
import {bookingHref,money} from './rough-bookings-view.js';
import {toast} from './rough-settings-view.js';

// The スキマくんAI window, always at the bottom left of the new screens (?rough=1), as the AI
// assistant of the original admin screens. One place to ask; the answer is a draft card and the
// person presses the button that saves it. The talk is kept in this browser tab, per person, and
// written only when something is asked.
const STORE='sukimakun-preview-ai-1';
const talks=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(talks));}catch{/* kept until reload */}};
const pad=n=>String(n).padStart(2,'0');
const dayText=s=>{if(!s)return '期日なし';const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）';};
const atText=s=>{if(!s)return '日時未定';const d=new Date(s);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};

export function roughAssistant(){
 let who=null,open=false,busy=false;
 const feed=el('div',{class:'rough-ai-feed',role:'log','aria-live':'polite'});
 const box=el('textarea',{rows:'1','aria-label':'スキマくんAIへの依頼',placeholder:'やりたいことを書いてください'});
 const send=button('送信',()=>submit(),{class:'primary rough-ai-send'});
 const close=button('×',()=>setOpen(false),{class:'rough-ai-close','aria-label':'閉じる',title:'閉じる'});
 const panel=el('section',{class:'rough-ai-panel',role:'dialog','aria-label':'スキマくんAI',hidden:true},
  el('header',{class:'rough-ai-head'},el('span',{class:'rough-ai-mark','aria-hidden':'true'},icon('robot')),el('div',{},el('strong',{text:'スキマくんAI'}),el('small',{text:'スキマくんの操作をお手伝いします'})),close),
  feed,el('div',{class:'rough-ai-compose'},box,send));
 const launcher=button(icon('robot'),()=>setOpen(!open),{class:'rough-ai-launcher','aria-label':'スキマくんAIを開く',title:'スキマくんAI','aria-expanded':'false'});
 // The launcher sits in the sidebar footer, beside ログアウト (2026-12-10 本人: the round button over the page was in the way).
 const root=el('div',{class:'rough-ai',hidden:true},panel);
 document.body.append(root);
 // Enter sends, Shift+Enter starts a new line; Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey)return;e.preventDefault();submit();});
 // Esc closes it wherever the focus is, unless a dialog is open (that Esc belongs to the dialog).
 document.addEventListener('keydown',e=>{if(!open||e.key!=='Escape'||e.isComposing||document.querySelector('dialog[open]'))return;e.preventDefault();const inside=panel.contains(document.activeElement);setOpen(false);if(inside&&launcher.isConnected)launcher.focus();});
 const talk=()=>talks[who.me]||(talks[who.me]=[]);
 function setOpen(v){open=v;panel.hidden=!v;launcher.classList.toggle('is-open',v);launcher.setAttribute('aria-expanded',String(v));launcher.setAttribute('aria-label',v?'スキマくんAIを閉じる':'スキマくんAIを開く');if(v){paint();box.focus();}}

 const bubble=(from,...body)=>el('div',{class:'rough-ai-msg is-'+from},...body);
 const line=(k,v)=>el('div',{class:'rough-ai-line'},el('span',{text:k}),el('strong',{text:v}));
 function card(m){
  const a=m.answer;
  if(!a)return '';
  if(!a.ok)return bubble('ai',el('p',{text:a.reason}));
  if(a.job==='other')return bubble('ai',el('p',{text:OUT_OF_SCOPE}),el('p',{class:'rough-ai-sub',text:'今できること：'+JOBS.map(j=>j[1]).join('・')}));
  if(a.job==='expense'){const d=a.draft;
   return bubble('ai',el('p',{text:'経費の下書きを作りました。確かめて'+(solo()?'保存':'申請')+'するだけです。'}),
    el('div',{class:'rough-ai-card'},line('種類',d.kind||'（選んでください）'),line('支払日',dayText(d.day)),line('金額',d.sum?money(d.sum):'（入れてください）'),line('支払方法',d.pay),d.route?line('承認先',d.route):'',d.car?line('車両',d.car):'',d.memo?line('用途',d.memo):'',
     a.missing.length?el('p',{class:'rough-ai-warn',text:a.missing.join('・')+'が分かりませんでした。開いて入れてください。'}):'',
     button(solo()?'開いて保存':'開いて申請',()=>openExpenseDraft(d,who.me),{class:'primary'})));}
  if(a.job==='task'){const d=a.draft;
   return bubble('ai',el('p',{text:m.done?'頼みました。社内チャットにも届いています。':'タスクの下書きです。よければ「頼む」を押してください。'}),
    el('div',{class:'rough-ai-card'+(m.done?' is-done':'')},solo()?'':line('担当',d.who),line('内容',d.text||'（入れてください）'),line('期日',dayText(d.due)),
     m.done||!d.text?'':el('div',{class:'rough-ai-acts'},button('やめる',()=>{m.done='cancel';keep();paint();}),button(solo()||d.who===who.me?'タスクにする':'頼む',()=>assign(m),{class:'primary'})),
     m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):''));}
  if(a.job==='booking'){const b=a.booking;
   if(!b)return bubble('ai',el('p',{text:'その予約は見つかりませんでした。お客様の名前か受付番号で、もう一度書いてください。'}));
   return bubble('ai',el('p',{text:'この予約が見つかりました。'}),el('div',{class:'rough-ai-card'},line('受付番号',b.no),line('お客様',b.name+' 様'),line('日時',atText(b.at)),line('サービス',b.service),
    button('予約を開く',()=>{setOpen(false);location.hash=bookingHref(b.no);},{class:'primary rough-ai-open'})));}
  return '';
 }
 function assign(m){
  const d=m.answer.draft,me=who.me,self=solo()||d.who===me;
  const room=self?(solo()?'me':'genba'):dmId(me,d.who);
  saveTask({id:newId('t'),done:false,by:solo()?'':me,room,text:d.text,who:solo()?'':d.who,due:d.due});
  if(!self)postMessage(room,me,'@'+d.who+' タスクをお願いします：'+d.text+(d.due?'（'+dayText(d.due)+'まで）':''));
  m.done=true;keep();paint();toast(self?'タスクにしました':d.who+'さんに頼みました');
 }
 function paint(){
  if(!who)return;
  const hello=bubble('ai',el('p',{text:'スキマくんAIです。'+(aiTestAvailable?'':'（この公開ページでは動きません。AIを入れたMacで開いた版で動きます）')+'次のことができます。'}),
   el('ul',{class:'rough-ai-jobs'},JOBS.map(([,name,example])=>el('li',{},el('strong',{text:name}),el('span',{text:example})))),
   el('p',{class:'rough-ai-sub',text:'保存や送信は、下書きを確かめてからあなたが押します。'}));
  feed.replaceChildren(hello,...talk().flatMap(m=>[bubble('me',el('p',{text:m.text})),card(m)]),busy?bubble('ai',el('p',{class:'rough-ai-thinking',text:'考えています…（はじめの1回は30秒ほどかかります）'})):'');
  feed.scrollTop=feed.scrollHeight;send.disabled=busy;
 }
 async function submit(){
  const text=box.value.trim();if(!text||busy||!who)return;
  const m={text};talk().push(m);box.value='';busy=true;paint();
  m.answer=await ask(text,who.me);
  busy=false;keep();paint();box.focus();
 }
 // Called on every page: shown on the new screens only, for the signed-in person.
 return next=>{
  root.hidden=!next;
  if(!next){setOpen(false);launcher.remove();return;}
  // The sidebar is drawn right after this call, so the launcher goes in once it is on the page.
  requestAnimationFrame(()=>{const out=document.querySelector('.sidebar footer .logout');if(out&&out.previousSibling!==launcher)out.before(launcher);});
  who=next;if(open)paint();
 };
}

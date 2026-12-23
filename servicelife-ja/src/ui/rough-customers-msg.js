import {el,button,icon} from './elements.js';
import {searchBox} from './rough-search.js';
import {switchGroup} from './rough-topbar.js';
import {infoTip,toast,confirmPopup,mailLabel} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {bookingHref,money,placeLink,NOW} from './rough-bookings-view.js';
import {mediaStrip} from './rough-media.js';
import {soloStaff} from './rough-staff.js';
import {own,keep,people,findPerson,matchesText} from './rough-customers-data.js';
import {ARCHIVED,NO_TIME,customerHref,none,pad,card} from './rough-customers-parts.js';
import {viewStatement} from './rough-customers-detail.js';

// 顧客名簿's MSG: the talk with a customer and the box to answer in are one part, used on a customer's page (msgTab) and on
// the screen of everyone's talks (allTalks). 案②, 2026-12-23 本人: laid out as Housecall Pro's Inbox (the customers, the talk,
// the box to answer in: https://help.housecallpro.com/en/articles/5981299-messaging-within-your-housecall-pro-inbox ), with
// the customer's bookings beside it.

// ---- what waits for an answer: 予約一覧's needsAction, the list the bell and 対応が必要 read too ----
const REPLY='お客様からの返信',CHANGE='変更の依頼';
const todo=kind=>new Set(booking.needsAction().filter(x=>x.kind===kind).map(x=>x.b));
// The replies that wait, counted by booking.
export const waitingCount=()=>todo(REPLY).size;

// ---- one customer's talk, oldest first ----
// side: 'them' (the customer), 'us' (written by someone here) or 'auto' (a mail or a paper the system sent: its name only, and
// open() shows what was sent). form: the 予約フォーム, not a reply. off: made but not sent.
export function threadOf(p,redraw=()=>{}){
 const billMail=own(p.id).bill?.mail,off=x=>x.off?'：'+booking.OFF_WORD:'';
 return [...p.list.map(b=>({t:b.got,b,side:'them',form:true,title:'予約フォームから依頼',text:'予約フォームから依頼：'+b.service})),
  // 向かっています is written by the person going, so it reads as their message; the other mails are automatic.
  ...p.list.flatMap(b=>(b.mails||[]).filter(m=>m.type!=='booking-notice').map(m=>({t:m.t,b,side:m.text?'us':'auto',who:m.who,title:mailLabel(m.type)+(off(m)||(m.to==='bill'?'（請求先あて）':'')),text:m.text||'',failed:m.failed,off:m.off,
   open:()=>booking.mailDialog(b,m,()=>{booking.keepPapers();redraw();})}))),
  ...p.list.flatMap(b=>booking.inboxOf(b).map(m=>({t:m.t,b,side:'them',title:REPLY,text:m.text,media:m.media||[],change:m.kind==='change'}))),
  // 送信担当者 (仕様：送信担当者・日時を記録する): kept on each reply written here.
  ...p.msgs.map(m=>({t:m.t,b:p.list.find(b=>b.no===m.no)||{no:m.no},side:'us',who:m.who,title:'返信'+(m.who?'（'+m.who+'）':''),text:m.text})),
  // 取引明細書 is about the customer, not one booking: no 受付番号.
  ...p.statements.map(x=>({t:x.t,b:null,side:'auto',title:'取引明細書'+(off(x)||(billMail&&x.to===billMail?'（請求先あて）':'')),text:'',off:x.off,open:()=>viewStatement(x)}))].sort((x,y)=>x.t-y.t);
}

// ---- the days and the times ----
const WEEK='日月火水木金土',DAY=864e5;
const dayKey=t=>{const d=new Date(t);return d.getFullYear()*1e4+d.getMonth()*100+d.getDate();};
const clock=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
const near=t=>dayKey(t)===dayKey(NOW)?'今日':dayKey(t)===dayKey(NOW-DAY)?'昨日':'';
const mdOf=t=>{const d=new Date(t),y=d.getFullYear();return (y===new Date(NOW).getFullYear()?'':y+'/')+(d.getMonth()+1)+'/'+d.getDate();};
const dayWord=t=>near(t)||mdOf(t)+'（'+WEEK[new Date(t).getDay()]+'）';
const rowTime=t=>near(t)==='今日'?clock(t):near(t)||mdOf(t);
const whenShort=s=>mdOf(s)+'（'+WEEK[new Date(s).getDay()]+'）'+(booking.isAnytime(s)?'時間未定':clock(s));

// ---- the talk ----
const noLink=b=>b?el('a',{href:bookingHref(b.no),text:b.no}):null;
function talkLine(m){
 if(m.side==='auto')return el('li',{class:'rough-msg-auto'+(m.failed?' is-failed':'')},button(m.title+(m.failed?'（送れませんでした）':''),m.open,{title:(m.b?m.b.no+'：':'')+'送った内容を見る'}),el('time',{text:clock(m.t)}));
 return el('li',{class:'rough-msg-say is-'+m.side},el('div',{class:'rough-msg-text'},m.text?el('p',{text:m.text}):null,m.media?.length?mediaStrip(m.media,m.b.name+' 様から届いた写真・動画'):null),
  el('small',{},m.side==='us'?(m.who?m.who+'　':''):m.change?'見積書の変更の依頼　':'',el('time',{text:clock(m.t)}),'　',noLink(m.b)));
}
// Where the talk was read to: at its newest line it stays there (a reply that came, the box below growing); scrolled up, it stays put.
let read={id:'',lines:0,top:0,end:true};
function flowOf(p,redraw){
 const out=[],all=threadOf(p,redraw);let day='';
 for(const m of all){const k=dayKey(m.t);if(k!==day){day=k;out.push(el('li',{class:'rough-msg-day',text:dayWord(m.t)}));}out.push(talkLine(m));}
 const node=el('ol',{class:'rough-msg-flow',tabindex:'0','aria-label':'やり取り'},out.length?out:el('li',{class:'rough-cs-empty',text:'やり取りはまだありません。'}));
 const here=read={...read.id===p.id&&read.lines>=all.length?read:{top:0,end:true},id:p.id,lines:all.length};
 // 更新 puts every box back to its old place up to two frames later (rough-refresh.js): this one is placed after that.
 let frames=4;const place=()=>{node.scrollTop=here.end?node.scrollHeight:here.top;};
 const settle=()=>{place();if(--frames)requestAnimationFrame(settle);};requestAnimationFrame(settle);
 node.addEventListener('scroll',()=>{if(frames||read!==here)return;here.top=node.scrollTop;here.end=node.scrollHeight-node.clientHeight-node.scrollTop<8;});
 new ResizeObserver(()=>{if(here.end)place();}).observe(node);
 return node;
}
// The customer's bookings: the ones waiting for an answer first (the newest reply first), then the newest.
const lastSaid=b=>Math.max(0,...booking.inboxOf(b).filter(m=>!m.done).map(m=>m.t));
function booksOf(p,open){return [...p.list].sort((x,y)=>open.has(y)-open.has(x)||(open.has(x)?lastSaid(y)-lastSaid(x):y.got-x.got));}

// 確認済み: the booking's own step (予約一覧's 「お客様からの返信」). Always there; it cannot be pressed when nothing waits.
function seenButton(p,open,now,redraw){
 const b=open.has(now())?now():booksOf(p,open)[0],waits=!!b&&open.has(b);
 return button('確認済み',()=>{const c=now();booking.markInboxSeen(open.has(c)?c:b,()=>{booking.keepPapers();redraw();});},{class:'rough-side rough-msg-seen',disabled:!waits,title:waits?'返事をせずに、確認済みにする':'未対応の返信はありません'});
}

// ---- the box to answer in ----
// What is being written is kept by customer (own(id).draft), so it stays through 更新, another customer and another screen,
// until it is sent. In memory at once, in this tab's storage a moment later.
let saving=0;
const keepSoon=()=>{clearTimeout(saving);saving=setTimeout(keep,250);};
addEventListener('pagehide',()=>{if(saving)keep();});
const templates=()=>{try{return settings.replyTemplates?.()||[];}catch{return [];}};
// A name still in {} after the template was filled: the person has to write it in (到着予定時刻 is known to nobody but them).
const HOLE=/\{[^{}\n]+\}/g;
const FILL_HINT={'到着予定時刻':'到着する時刻','予約日時':'予約の日時'};
function answerBox(p,{me,pick='',redraw,open,books}){
 const kept=own(p.id).draft,draft=kept?.text?kept:null;
 const no=el('select',{'aria-label':'どの予約のこと'},books.map(b=>el('option',{value:b.no,text:b.no+'　'+b.service})));
 const has=x=>x&&books.some(b=>b.no===x);
 // The booking its page asked to answer, while it waits; else the one the unsent words are for; else the one that waits (books: first).
 const asked=has(pick)&&(!books.some(b=>open.has(b))||open.has(books.find(b=>b.no===pick)));no.value=asked?pick:has(draft?.no)?draft.no:books[0].no;
 const now=()=>books.find(b=>b.no===no.value);
 const text=el('textarea',{placeholder:'お客様へのメッセージ','aria-label':'お客様へのメッセージ'});text.value=draft?.text||'';
 const error=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 const say=t=>{error.textContent=t;error.hidden=!t;text.classList.toggle('is-invalid',!!t);};
 const save=()=>{if(text.value.trim())own(p.id).draft={no:no.value,text:text.value};else delete own(p.id).draft;keepSoon();};
 const fill=s=>{const b=now(),c=settings.companySnapshot(),v={'お客様の名前':p.name,'受付番号':b.no,'予約日時':b.at?booking.when(b.at):'','会社名':c.name,'電話番号':c.phone,'スタッフの表示名':me};
  return s.replace(HOLE,x=>v[x.slice(1,-1)]||x);};
 // The template goes in as it is into an empty box; under what was written by hand otherwise (nothing written is lost).
 let last=null;
 const put=body=>{const by=last&&text.value.endsWith(last.text)?text.value.slice(0,-last.text.length):text.value.trim()?text.value.trimEnd()+'\n\n':'';last={body,text:fill(body)};text.value=by+last.text;say('');save();text.focus();
  const at=text.value.search(HOLE);if(at>=0)text.setSelectionRange(at,at+text.value.match(HOLE)[0].length);else text.setSelectionRange(text.value.length,text.value.length);};
 no.addEventListener('change',()=>{if(last&&text.value.endsWith(last.text)){const by=text.value.slice(0,-last.text.length);last.text=fill(last.body);text.value=by+last.text;}save();});
 text.addEventListener('input',()=>{say('');save();});
 const send=async()=>{
  if(!text.value.trim()){say('メッセージを入力してください。');text.focus();return;}
  const holes=[...new Set(text.value.match(HOLE)||[])];
  if(holes.length){say(holes.map(h=>'「'+h+'」を消して、'+(FILL_HINT[h.slice(1,-1)]||h.slice(1,-1))+'を書いてください。').join(''));const at=text.value.indexOf(holes[0]);text.focus();text.setSelectionRange(at,at+holes[0].length);return;}
  if(!await confirmPopup('このメッセージを送りますか？',[p.name+' 様（'+p.mail+'）','受付番号 '+no.value],{go:true,tip:'事業所のメールアドレスから、すぐに送ります。\nこの見本では、実際には送りません。'}))return;
  // Written after the last line of the talk, on the sample's clock.
  const o=own(p.id),t=Math.max(NOW,...threadOf(p).map(m=>m.t+6e4));o.msgs=[...(o.msgs||[]),{t,no:no.value,text:text.value.trim(),who:me}];delete o.draft;keep();booking.inboxDone(no.value);redraw();toast('メッセージを送りました（見本のため、実際には送っていません）');};
 const temps=templates();
 return {now,node:el('div',{class:'rough-msg-write'},el('label',{class:'rough-msg-no'},el('span',{text:'受付番号'}),no),text,error,
  el('div',{class:'rough-msg-foot'},temps.length?el('div',{class:'rough-msg-temps',role:'group','aria-label':'返信テンプレート'},temps.map(r=>button(r.title,()=>put(r.body),{class:'rough-cs-temp'}))):null,
   button([icon('paper-plane'),' 送信'],send,{class:'primary'})))};
}
// The talk and the box together: {head: 確認済み, body: [talk, box]}. pick: the booking to answer first (from its page).
function talkOf(p,{me,pick,redraw}){
 const open=todo(REPLY),books=booksOf(p,open),box=books.length?answerBox(p,{me,pick,redraw,open,books}):null;
 return {seen:box?seenButton(p,open,box.now,redraw):null,body:[flowOf(p,redraw),box?.node]};
}
// A customer's page › MSG.
const MSG_TIP='このお客様とのやり取りです。\n左はお客様から、右は会社からです。\n自動で送ったメールは、題を押すと中身が見えます。\nメッセージは、選んだ受付番号の予約のこととして残ります。';
export function msgTab(p,redraw,me,pick){
 const {seen,body}=talkOf(p,{me,pick,redraw}),node=card(['MSG',infoTip(MSG_TIP,'MSGの説明')],seen,...body);node.classList.add('rough-msg-card');return node;
}

// ---- 全員のMSG ----
// Kept while this tab is open: who is chosen, the words of the search, すべて・未対応 (更新 and other screens leave them).
const state={who:'',q:'',show:'all'};
export const resetTalks=()=>Object.assign(state,{who:'',q:'',show:'all'});
// A customer's line: the newest reply that waits; else the newest thing said or sent. A mail that was not sent does not count.
// Customers without a booking (from a CSV) have no talk and are not listed.
function lines(){
 const open=todo(REPLY),ask=todo(CHANGE);
 return people().filter(p=>p.list.length).map(p=>{const list=threadOf(p).filter(m=>!m.off),waits=p.list.filter(b=>open.has(b)),asks=p.list.find(b=>ask.has(b));
  const at=waits.length?list.filter(m=>m.title===REPLY&&!m.change&&waits.includes(m.b)).at(-1):list.at(-1);
  return {p,waits:waits.length,asks:!!asks,t:(at||list.at(-1)).t,text:at?at.side==='auto'||!at.text?at.title:at.text:''};}).sort((x,y)=>y.t-x.t);
}
const mark=(cls,text)=>el('span',{class:'rough-bk-dot is-'+cls,text});
// The right column: the phone, then each booking.
function factsOf(p){
 const open=todo(REPLY),ask=todo(CHANGE),dl=(...rows)=>el('dl',{},rows.filter(Boolean).flatMap(([k,...v])=>[el('dt',{text:k}),el('dd',{},...v)]));
 return [dl(['電話',p.phone?el('a',{href:'tel:'+p.phone.replace(/\s/g,''),text:p.phone}):none()]),
  ...booksOf(p,open).map(b=>dl(['受付番号',noLink(b),open.has(b)?mark('red','未対応'):ask.has(b)?mark('orange',CHANGE):b.status==='cancelled'?mark('grey','キャンセル'):null],['サービス',b.service],['予約日時',b.at?whenShort(b.at):NO_TIME],
   soloStaff()?null:['割り当て',b.staff?booking.whoLabel(b.staff):none()],['現場の住所',placeLink(b.address.split(',').slice(0,2).join(','),'現場の住所')]))];
}
// saySwitch: draws the count on the head's switch again (rough-customers-view.js).
export function allTalks(me,saySwitch=()=>{}){
 const input=el('input',{type:'search',placeholder:'名前・電話・受付番号で検索','aria-label':'名前・電話番号・受付番号で検索',autocomplete:'off',value:state.q});
 const list=el('div',{class:'rough-msg-list',role:'list','aria-label':'お客様'}),talk=el('div',{class:'rough-msg-talk'}),side=el('aside',{class:'rough-msg-side','aria-label':'お客様と予約'});
 let all=[],drawn='';
 const shown=()=>all.filter(x=>(state.show==='all'||x.waits)&&matchesText(x.p,state.q));
 const choose=id=>{state.who=id;drawList();drawTalk();};
 const show=switchGroup([['all','すべて'],['open','未対応']],state.show,v=>{state.show=v;show.mark(v);const xs=shown();if(xs.length&&!xs.some(x=>x.p.id===state.who))choose(xs[0].p.id);else drawList();list.scrollTop=0;},'お客様の絞り込み');
 input.addEventListener('input',()=>{state.q=input.value;drawList();list.scrollTop=0;});
 function drawList(){
  const xs=shown(),y=list.scrollTop,n=waitingCount(),focus=list.contains(document.activeElement);
  show.lastChild.textContent='未対応'+(n?' '+n:'');
  list.replaceChildren(...(xs.length?xs.map(x=>{const on=x.p.id===state.who;
   return el('div',{role:'listitem'},button([el('span',{class:'rough-msg-line'},el('strong',{text:x.p.name+(x.p.archived?'（'+ARCHIVED.name+'）':'')}),el('time',{text:rowTime(x.t)})),
    el('span',{class:'rough-msg-line is-text'},el('span',{},x.asks?el('b',{text:CHANGE+'　'}):null,x.text.replace(/\s+/g,' ')))],()=>choose(x.p.id),{class:'rough-msg-row'+(x.waits?' is-new':'')+(on?' is-on':''),'aria-current':on?'true':null,'aria-label':x.p.name+' 様'+(x.waits?'（未対応）':x.asks?'（'+CHANGE+'）':'')}));})
   :[el('p',{class:'rough-msg-none',text:!all.length?'やり取りはまだありません。':state.q.trim()?(state.show==='open'?'未対応の中に、':'')+'該当するお客様はいません。':'未対応の返信はありません。'})]));
  list.scrollTop=y;if(focus)list.querySelector('.is-on')?.focus({preventScroll:true});
 }
 function drawTalk(){
  const p=state.who?findPerson(state.who):null;
  if(!p){talk.replaceChildren(el('p',{class:'rough-msg-none',text:all.length?'左の一覧から、お客様を選んでください。':'やり取りはまだありません。'}));side.replaceChildren();return;}
  // Drawn again for the same customer (更新, 確認済み…): the right column stays where it was scrolled to.
  const {seen,body}=talkOf(p,{me,redraw:draw}),y=drawn===p.id?side.scrollTop:0;drawn=p.id;
  talk.replaceChildren(el('header',{},el('h2',{},el('a',{href:customerHref(p.id),title:'お客様の詳細を開く',text:p.name})),p.archived?el('span',{class:'rough-msg-put',text:ARCHIVED.name}):null,seen),...body.filter(Boolean));
  side.replaceChildren(...factsOf(p));side.scrollTop=y;
 }
 function draw(){
  all=lines();
  // Nobody chosen yet, or gone (deleted, merged into another): the newest that waits, else the newest.
  const now=state.who&&findPerson(state.who);state.who=now&&now.list.length?now.id:(shown().find(x=>x.waits)||shown()[0]||all[0])?.p.id||'';
  drawList();drawTalk();saySwitch();
 }
 const node=el('section',{class:'bookings-content rough-msg-page'},el('div',{class:'rough-msg'},el('div',{class:'rough-msg-top'},searchBox(input),show),list,talk,side));
 node.redraw=draw;draw();return node;
}

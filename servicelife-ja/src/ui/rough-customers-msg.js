import {el,button,icon} from './elements.js';
import {searchBox} from './rough-search.js';
import {switchGroup} from './rough-topbar.js';
import {infoTip,toast,confirmPopup,mailLabel} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {bookingHref,money,placeLink,NOW} from './rough-bookings-view.js';
import {mediaStrip} from './rough-media.js';
import {fileBox,pdfMark} from './rough-files.js';
import {soloStaff,clockMs} from './rough-staff.js';
import {columnEdge} from './rough-edge.js';
import {markerColor} from './rough-settings-extra.js';
import {own,keep,keepDraft,people,shortPlace,findPerson,matchesText,openBookings} from './rough-customers-data.js';
import {ARCHIVED,NO_TIME,WORD,customerHref,talkHref,none,pad,stateCell} from './rough-customers-parts.js';
import {viewStatement,headFlag,noteCard,takeFiles,openFile,NO_MAIL} from './rough-customers-detail.js';

// 顧客名簿's MSG: the talk with a customer and the box to answer in are one part, used on a customer's page (msgTab) and on
// the screen of everyone's talks (allTalks). 案②, 2026-12-23 本人: the talk and the box are Housecall Pro's Inbox
// (https://help.housecallpro.com/en/articles/5981299-messaging-within-your-housecall-pro-inbox ); how it opens is Gmail's and Intercom's:
// the list, then the list and the talk, then 詳細 when asked for.

// ---- what waits for an answer: 予約一覧's needsAction, the list the bell and 対応が必要 read too ----
const REPLY='お客様からの返信',CHANGE='見積もりの変更依頼';
const todo=kind=>new Set(booking.needsAction().filter(x=>x.kind===kind).map(x=>x.b));
// The replies that wait, counted by booking.
export const waitingCount=()=>todo(REPLY).size;
// The number to the right of 「MSG」 in the left menu; nothing waits, no number. sayWaiting writes it again (app.js, and as soon as one is answered).
export const waitingMark=()=>el('b',{class:'rough-menu-count',hidden:true});
export function sayWaiting(mark=document.querySelector('.sidebar .rough-menu-count')){
 if(!mark)return;const n=waitingCount();if(mark.textContent===String(n)&&mark.hidden===!n)return;
 mark.textContent=n>99?'99+':String(n);mark.hidden=!n;mark.setAttribute('aria-label','未対応 '+n+'件');}

// ---- one customer's talk, oldest first ----
// made: a booking the business made itself, or a later visit of a 定期 (no customer sent it).
// side: 'them' (the customer), 'us' (written by someone here) or 'auto' (a mail or a paper the system sent: its name only, and
// open() shows what was sent). form: the 予約フォーム, not a reply. off: made but not sent.
export function threadOf(p,redraw=()=>{}){
 const billMail=own(p.id).bill?.mail,off=x=>x.off?'：'+booking.OFF_WORD:'';
 return [...p.list.map(b=>b.byHand||b.n>1?{t:b.got,b,side:'auto',made:true,title:(b.n>1?'定期の予約（'+b.n+'回目）：':'予約を作成：')+b.service,text:''}:{t:b.got,b,side:'them',form:true,title:'予約フォームから依頼',text:'予約フォームから依頼：'+b.service}),
  // 向かっています is written by the person going, so it reads as their message; the other mails are automatic.
  ...p.list.flatMap(b=>(b.mails||[]).filter(m=>m.type!=='booking-notice').map(m=>({t:m.t,b,side:m.text?'us':'auto',who:m.who,title:mailLabel(m.type)+(off(m)||(m.to==='bill'?'（請求先あて）':'')),text:m.text||'',failed:m.failed,off:m.off,
   open:()=>booking.mailDialog(b,m,()=>{booking.keepPapers();redraw();})}))),
  ...p.list.flatMap(b=>booking.inboxOf(b).map(m=>({t:m.t,b,side:'them',title:REPLY,text:m.text,media:m.media||[],change:m.kind==='change'}))),
  // 送信担当者 (仕様：送信担当者・日時を記録する): kept on each reply written here.
  ...p.msgs.map(m=>({t:m.t,b:p.list.find(b=>b.no===m.no)||(m.no?{no:m.no}:null),side:'us',who:m.who,title:'返信'+(m.who?'（'+m.who+'）':''),text:m.text,files:m.files||[]})),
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

// ---- photos and PDFs sent with a message ----
// Front's attachments: tiles above the words' time, the picture itself or the file's mark with its name, and a press opens it
// (https://help.front.com/en/articles/2412 ). The photos are as large as the ones a customer sent (mediaStrip).
const isPdf=f=>f.type==='application/pdf';
const fileStrip=files=>el('div',{class:'rough-media',role:'group','aria-label':'添付ファイル'},files.map(f=>button(isPdf(f)?[pdfMark(32),el('span',{text:f.name})]:el('img',{src:f.data,alt:''}),()=>openFile(files,f),{class:'rough-media-thumb rough-msg-file'+(isPdf(f)?' is-pdf':''),title:f.name,'aria-label':f.name+'を開く'})));
const fileWords=files=>{const n=files.filter(isPdf).length,k=files.length-n;return [k?'写真 '+k+'枚':'',n?'PDF '+n+'件':''].filter(Boolean).join('・');};
// The customer gets them as the mail's own attachments. Together up to 10MB and 10 of them (仕様書/顧客名簿.md「写真とPDF」).
const FILES_N=10,FILES_SIZE=10*1024*1024;
// Chosen and not sent yet, by customer: in memory only (a File is not kept in the tab's storage). made: what each will be sent as.
const waiting=new Map(),made=new WeakMap();

// ---- the talk ----
const noLink=b=>b?el('a',{href:bookingHref(b.no),text:b.no}):null;
function talkLine(m){
 if(m.made)return el('li',{class:'rough-msg-auto'},el('span',{text:m.title}),el('time',{text:clock(m.t)}),noLink(m.b));
 if(m.side==='auto')return el('li',{class:'rough-msg-auto'+(m.failed?' is-failed':'')},button(m.title+(m.failed?'（送信失敗）':''),m.open,{title:(m.b?m.b.no+'：':'')+'送った内容を見る'}),el('time',{text:clock(m.t)}));
 return el('li',{class:'rough-msg-say is-'+m.side},el('div',{class:'rough-msg-text'},m.text?el('p',{text:m.text}):null,m.media?.length?mediaStrip(m.media,m.b.name+' 様から届いた写真・動画'):null,m.files?.length?fileStrip(m.files):null),
  el('small',{},m.side==='us'?(m.who?m.who+'　':''):m.change?'見積もりの変更依頼　':'',el('time',{text:clock(m.t)}),'　',noLink(m.b)));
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
const lastReply=b=>Math.max(0,...booking.inboxOf(b).map(m=>m.t));
const lastSaid=b=>Math.max(0,...booking.inboxOf(b).filter(m=>!m.done).map(m=>m.t));
function booksOf(p,open){return [...p.list].sort((x,y)=>open.has(y)-open.has(x)||(open.has(x)?lastSaid(y)-lastSaid(x):y.got-x.got));}

// 対応済み: the booking's own step (予約一覧's 「お客様からの返信」). Always there; when nothing waits it takes a 対応済み back
// (未対応に戻す), and cannot be pressed when there is none.
function seenButton(p,open,now,redraw){
 const b=open.has(now())?now():booksOf(p,open)[0],waits=!!b&&open.has(b),done=waits?null:booksOf(p,open).filter(booking.inboxSeen).sort((x,y)=>lastReply(y)-lastReply(x))[0],draw=()=>{booking.keepPapers();redraw();};
 if(done)return button('未対応に戻す',()=>{const c=now();booking.reopenInbox(booking.inboxSeen(c)?c:done,draw);},{class:'rough-side rough-msg-seen',title:'対応済みにした返信を、未対応に戻す'});
 return button('対応済みにする',()=>{const c=now();booking.markInboxSeen(open.has(c)?c:b,draw);},{class:'rough-side rough-msg-seen',disabled:!waits,title:waits?'返事をせずに、対応済みにする':'未対応の返信はありません'});
}

// ---- the box to answer in ----
// What is being written is kept by customer (own(id).draft), so it stays through 更新, another customer and another screen,
// until it is sent. In memory at once, in this tab's storage a moment later.
let saving=0;
const keepSoon=()=>{clearTimeout(saving);saving=setTimeout(keepDraft,250);};
addEventListener('pagehide',()=>{if(saving)keepDraft();});
const templates=()=>{try{return settings.replyTemplates?.()||[];}catch{return [];}};
// A name still in {} after the template was filled: the person has to write it in (到着予定時刻 is known to nobody but them).
const HOLE=/\{[^{}\n]+\}/g;
const FILL_HINT={'到着予定時刻':'到着する時刻','予約日時':'予約の日時'};
function answerBox(p,{me,pick='',redraw,open,books}){
 const kept=own(p.id).draft,draft=kept?.text?kept:null;
 // A customer with no booking can be written to as well (Jobber「Send a general email」): the message then belongs to the customer alone.
 const no=el('select',{'aria-label':'どの予約のこと',disabled:!books.length},books.length?books.map(b=>el('option',{value:b.no,text:b.no+'　'+b.service})):el('option',{value:'',text:'予約なし'}));
 const has=x=>x&&books.some(b=>b.no===x);
 // The booking its page asked to answer, while it waits; else the one the unsent words are for; else the one that waits (books: first).
 const asked=has(pick)&&(!books.some(b=>open.has(b))||open.has(books.find(b=>b.no===pick)));no.value=asked?pick:has(draft?.no)?draft.no:books[0]?.no||'';
 const now=()=>books.find(b=>b.no===no.value);
 const text=el('textarea',{placeholder:'お客様へのメッセージ','aria-label':'お客様へのメッセージ'});text.value=draft?.text||'';
 const error=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 const say=t=>{error.textContent=t;error.hidden=!t;text.classList.toggle('is-invalid',!!t);};
 // 写真・PDF: fileBox, as in every window. What cannot be sent is taken off as soon as it is chosen, and said in red.
 const files=el('input',{type:'file',accept:'image/jpeg,image/png,application/pdf',multiple:true,'aria-label':'写真・PDF'});
 const ready=()=>[...files.files].map(f=>made.get(f)).filter(Boolean),clip=fileBox(files,{open:async f=>{taking=taking.then(take);await taking;const now=[...files.files].find(x=>x.name===f.name&&x.size===f.size&&x.lastModified===f.lastModified),x=now&&made.get(now);if(x)openFile(ready(),x);}});
 const setFiles=list=>{const d=new DataTransfer();list.forEach(f=>d.items.add(f));files.files=d.files;files.dispatchEvent(new Event('change',{bubbles:true}));};
 let taking=Promise.resolve();
 const take=async()=>{
  const list=[...files.files],off=new Set(),bad=[];let size=0,n=0;waiting.set(p.id,list);
  for(const f of list){
   if(!made.has(f)){const got=await takeFiles([f]);if(got.bad){off.add(f);bad.push(got.bad);continue;}made.set(f,got.files[0]);}
   const x=made.get(f);
   if(n===FILES_N){off.add(f);bad.push('「'+f.name+'」は付けていません。1回に'+FILES_N+'個までです。');}
   else if(size+x.size>FILES_SIZE){off.add(f);bad.push('「'+f.name+'」は付けていません。合わせて10MBまでです。');}
   else{n++;size+=x.size;}
  }
  if(off.size){setFiles([...files.files].filter(f=>!off.has(f)));say(bad.join('\n'));}
 };
 files.addEventListener('change',()=>{say('');taking=take();});
 if(waiting.get(p.id)?.length)setFiles(waiting.get(p.id));
 const save=()=>{if(text.value.trim())own(p.id).draft={no:no.value,text:text.value};else delete own(p.id).draft;keepSoon();};
 const fill=s=>{const b=now(),c=settings.companySnapshot(),v={'お客様の名前':p.name,'受付番号':b?.no,'予約日時':b?.at?booking.when(b.at):'','会社名':c.name,'電話番号':c.phone,'スタッフの表示名':me};
  return s.replace(HOLE,x=>v[x.slice(1,-1)]||x);};
 // The template goes in as it is into an empty box; under what was written by hand otherwise (nothing written is lost).
 let last=null;
 const put=body=>{const by=last&&text.value.endsWith(last.text)?text.value.slice(0,-last.text.length):text.value.trim()?text.value.trimEnd()+'\n\n':'';last={body,text:fill(body)};text.value=by+last.text;say('');save();text.focus();
  const at=text.value.search(HOLE);if(at>=0)text.setSelectionRange(at,at+text.value.match(HOLE)[0].length);else text.setSelectionRange(text.value.length,text.value.length);};
 no.addEventListener('change',()=>{if(last&&text.value.endsWith(last.text)){const by=text.value.slice(0,-last.text.length);last.text=fill(last.body);text.value=by+last.text;}save();});
 text.addEventListener('input',()=>{say('');save();});
 const send=async()=>{
  // The same files chosen again are other File objects, and the browser says no change: they are read once more here.
  taking=taking.then(take);await taking;const sent=ready();
  if(!text.value.trim()&&!sent.length){say('メッセージを入力してください。');text.focus();return;}
  const holes=[...new Set(text.value.match(HOLE)||[])];
  if(holes.length){say(holes.map(h=>'「'+h+'」を消して、'+(FILL_HINT[h.slice(1,-1)]||h.slice(1,-1))+'を書いてください。').join(''));const at=text.value.indexOf(holes[0]);text.focus();text.setSelectionRange(at,at+holes[0].length);return;}
  if(!p.mail){say(NO_MAIL);return;}
  if(!await confirmPopup('メッセージを送る',[p.name+' 様（'+p.mail+'）',...(no.value?['受付番号 '+no.value]:[])],{go:true,extra:sent.length?el('div',{class:'rough-msg-sending'},el('h3',{class:'rough-bk-mailhead',text:'添付ファイル'}),fileStrip(sent)):null,tip:'今は、まだ送っていません。\n\n「はい」を押すと、お客様のメールにすぐ届きます。\n'+(sent.length?'写真とPDFは、そのメールの添付で届きます。\n':'')+'送った後は、取り消せません。\n'+(books.length?'未対応の返信は、対応済みになります。\n':'')+'\nこの見本では、実際には送りません。'}))return;
  // Written after the last line of the talk and of the booking's 途中経過, on the sample's clock.
  const o=own(p.id),t=Math.max(NOW,now()?booking.later(now()):0,...threadOf(p).map(m=>m.t+6e4)),was=o.msgs,kept=o.draft;
  o.msgs=[...(o.msgs||[]),{t,no:no.value,text:text.value.trim(),who:me,...(sent.length?{files:sent}:{})}];delete o.draft;
  if(!keep()&&sent.length){if(was)o.msgs=was;else delete o.msgs;if(kept)o.draft=kept;keep();say('この見本の端末には、これ以上残せません。添付を減らしてください。');return;}
  waiting.delete(p.id);if(no.value)booking.inboxDone(no.value);redraw();toast('メッセージを送りました（見本のため、実際には送っていません）');};
 const temps=templates();
 return {now,node:el('div',{class:'rough-msg-write'},el('label',{class:'rough-msg-no'},el('span',{text:'受付番号'}),no),text,error,clip,
  el('div',{class:'rough-msg-foot'},temps.length?el('div',{class:'rough-msg-temps',role:'group','aria-label':'返信テンプレート'},temps.map(r=>button(r.title,()=>put(r.body),{class:'rough-cs-temp'}))):null,
   button([icon('paper-plane'),' 送信'],send,{class:'primary'})))};
}
// The talk and the box together: {head: 対応済み, body: [talk, box]}. pick: the booking to answer first (from its page).
function talkOf(p,{me,pick,redraw}){
 booking.readReplies(p.list,me);
 const open=todo(REPLY),books=booksOf(p,open),box=answerBox(p,{me,pick,redraw,open,books});
 return {seen:seenButton(p,open,box.now,redraw),body:[flowOf(p,redraw),box.node]};
}

// ---- 詳細: who it is, beside the talk (15番) ----
// Closed at first and opened with 「詳細を開く」 (Intercom's Details, opened and closed from the talk's head:
// https://www.intercom.com/help/en/articles/6258745-the-inbox-explained ); open or closed is kept on this device. What stands in it is
// 概要's: the same numbers (person()) and the same parts, so the two never differ.
const SIDE_KEY='sukimakun-msg-side',LIST_W='sukimakun-msg-list-w',SIDE_W='sukimakun-msg-side-w';
let sideOpen=(()=>{try{return localStorage.getItem(SIDE_KEY)==='1';}catch{return false;}})();
const setSide=v=>{sideOpen=v;try{v?localStorage.setItem(SIDE_KEY,'1'):localStorage.removeItem(SIDE_KEY);}catch{/* kept until reload */}};
const sideButton=redraw=>sideOpen?null:button('詳細を開く',()=>{setSide(true);redraw();},{class:'rough-side rough-msg-more'});
const mark=(cls,text)=>el('span',{class:'rough-bk-dot is-'+cls,text});
// The year only when it is not this one.
const pastDay=at=>{const [y,m,d]=at.slice(0,10).split('-').map(Number);return (y===new Date(clockMs(NOW)).getFullYear()?'':y+'/')+m+'/'+d;};
const facts=(...list)=>el('dl',{},list.filter(Boolean).map(([k,...v])=>el('div',{},el('dt',{text:k}),el('dd',{},...v.flat()))));
const place=a=>a?placeLink(shortPlace(a),'住所'):none();
// 今回の案件: the bookings still going (概要's アーカイブ rule: not finished, or money not settled) and those that wait for an answer.
function detailsOf(p,redraw){
 const open=todo(REPLY),ask=todo(CHANGE),going=new Set(openBookings(p)),books=booksOf(p,open);
 const now=books.filter(b=>going.has(b)||open.has(b)||ask.has(b)),past=books.filter(b=>!now.includes(b)).sort((x,y)=>(y.at||'').localeCompare(x.at||'')||y.got-x.got);
 const part=(title,...body)=>el('section',{},el('h3',{text:title}),...body);
 return [el('section',{},facts([WORD.flag,headFlag(p)],[WORD.tag,p.marks.length?el('span',{class:'rough-msg-marks'},p.marks.map(m=>el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m),text:m}))):none()],
   ['電話番号',p.phone?el('a',{href:'tel:'+p.phone.replace(/\s/g,''),text:p.phone}):none()],['メール',p.mail?[p.mail.split('@')[0],el('wbr'),'@'+p.mail.split('@')[1]]:none()],['住所',place(p.home)])),
  part('今回の案件',...(now.length?now.map(b=>facts(['受付番号',noLink(b),open.has(b)?mark('red','未対応'):ask.has(b)?mark('orange',CHANGE):null],['予約日時',b.at?whenShort(b.at):NO_TIME],['サービス内容',b.service],
   soloStaff()?null:['割り当て',b.staff?booking.whoLabel(b.staff):none()],['現場',place(b.address)],['対応状況',stateCell(b)],['支払い',booking.payOf(b)[0]])):[el('p',{class:'rough-cs-empty',text:'進んでいる案件はありません。'})])),
  part('過去の案件',past.length?el('ul',{class:'rough-msg-past'},past.map(b=>el('li',{},el('a',{href:bookingHref(b.no),title:b.no},el('span',{class:'is-day'},b.at?pastDay(b.at):none()),el('span',{class:'is-what',text:b.service}),el('span',{class:'is-sum',text:b.status==='cancelled'?'キャンセル':money(booking.amount(b))}))))):el('p',{class:'rough-cs-empty',text:'過去の案件はありません。'})),
  part('利用実績',facts(['利用回数',p.count+'回'],['累計売上',p.count?money(p.total):'—'],['未払い',p.owed?el('span',{class:'rough-cs-due',text:money(p.owed)}):'—'])),
  noteCard(p,redraw)];
}
// The column: its name and × , then what is in it (scrolled on its own), and the edge that moves it.
function sideOf(p,redraw,frame){
 const flow=el('div',{class:'rough-msg-facts'},detailsOf(p,redraw)),node=el('aside',{class:'rough-msg-side','aria-label':'お客様の詳細'},
  el('header',{},el('h2',{text:'詳細'}),button('×',()=>{setSide(false);redraw();},{class:'rough-icon-button rough-msg-x','aria-label':'詳細を閉じる',title:'詳細を閉じる'})),flow);
 node.prepend(columnEdge(node,{name:'詳細',key:SIDE_W,side:'left',min:220,max:()=>Math.min(520,frame.clientWidth-(frame.querySelector('.rough-msg-left')?.offsetWidth||0)-360),set:w=>w==null?frame.style.removeProperty('--msg-side'):frame.style.setProperty('--msg-side',w+'px')}));
 return node;
}

// A customer's page › MSG: the frame of the screen of everyone's talks without its list, down to the bottom of the window. The name
// is above it already, so what stands in the talk's head there (対応済み, 詳細を開く) goes to the right end of the tabs: node.tools.
const msgTip=p=>'このお客様とのやり取りです。\n左がお客様、右が会社です。\n今は、'+(threadOf(p).length?'下のやり取りが残っています。':'まだやり取りがありません。')+'\n\n'+(p.list.length?'① 「受付番号」で、どの予約の話かを選びます。\n② 文を書きます。写真とPDFは、「＋ 添付」で付けます。\n③ 「送信」を押します。\n\nお客様のメールに届き、その予約の記録にも残ります。':'まだ予約のないお客様にも送れます。\n\n① 文を書きます。写真とPDFは、「＋ 添付」で付けます。\n② 「送信」を押します。\n\nお客様のメールに届き、ここに残ります。')+'\n'+(p.list.length?'返事が要らない時は、「対応済みにする」を押します。\n':'')+'\n自動で送ったメールは、題を押すと中身が見えます。';
export function msgTab(p,redraw,me,pick){
 const {seen,body}=talkOf(p,{me,pick,redraw}),talk=el('div',{class:'rough-msg-one'},...body.filter(Boolean)),node=el('div',{class:'rough-msg-pair'+(sideOpen?' has-side':'')},talk);
 if(sideOpen)node.append(sideOf(p,redraw,node));
 node.tools=[infoTip(msgTip(p),'MSGの説明'),seen,sideButton(redraw)].filter(Boolean);return node;
}

// ---- 全員のMSG ----
// The list alone at first; a press opens the talk beside it (14番, as Gmail). Who is open stands in the address (&id=), so the browser's
// Back returns to the list and a link can open one customer. The words of the search and すべて・未対応 are kept while this tab is open.
const state={who:'',q:'',show:'all',y:0};
export const resetTalks=()=>{waiting.clear();Object.assign(state,{who:'',q:'',show:'all',y:0});};
// Opens one customer's talk from another screen; text: what to have ready in the box (not sent), side: 詳細 beside it.
export function openTalk(id,{text='',no='',side=false}={}){
 if(text){const p=findPerson(id);own(p.id).draft={no:no||p.list.at(-1)?.no||'',text};keep();}
 if(side)setSide(true);
 const to=talkHref(id);if(location.hash===to)dispatchEvent(new HashChangeEvent('hashchange'));else location.hash=to;
}
// A customer's line: the newest reply that waits; else the newest thing said or sent. A mail that was not sent does not count.
// Someone never written to (from a CSV, added by hand) is not on the list, and is found by the search, to be written to first.
function lines(){
 const open=todo(REPLY),ask=todo(CHANGE);
 return people().map(p=>{if(!p.list.length&&!p.msgs.length&&!p.statements.length)return {p,quiet:true,waits:0,asks:false,t:p.since,text:'やり取りはまだありません。'};const list=threadOf(p).filter(m=>!m.off),waits=p.list.filter(b=>open.has(b)),asks=p.list.find(b=>ask.has(b));
  const at=waits.length?list.filter(m=>m.title===REPLY&&!m.change&&waits.includes(m.b)).at(-1):list.at(-1);
  return {p,quiet:false,waits:waits.length,asks:!!asks,t:(at||list.at(-1))?.t??p.since,text:at?at.side==='auto'?at.title:at.text||fileWords(at.files||[])||at.title:''};}).sort((x,y)=>y.t-x.t);
}
// say: writes the counts outside the page again (the left menu, the bell: rough-customers-view.js). id: the customer in the address.
export function allTalks(me,say=()=>{},id=''){
 state.who=id||'';
 const input=el('input',{type:'search',placeholder:'名前・電話・受付番号','aria-label':'名前・電話番号・受付番号で検索',autocomplete:'off',value:state.q});
 const list=el('div',{class:'rough-msg-list',role:'list','aria-label':'お客様'}),talk=el('div',{class:'rough-msg-talk'}),frame=el('div',{class:'rough-msg'});
 let all=[],drawn='';
 const shown=()=>all.filter(x=>(state.show==='all'||x.waits)&&(!x.quiet||state.q.trim()||x.p.id===state.who)&&matchesText(x.p,state.q));
 // The address changes without the page being made again: the list stays where it was scrolled to.
 const choose=id=>{if(!state.who&&id)state.y=list.scrollTop;if(state.who!==id)history[state.who&&id?'replaceState':'pushState'](history.state,'',id?talkHref(id):talkHref());state.who=id;drawList();drawTalk();place();if(!id)list.querySelector('[data-id="'+drawn+'"]')?.focus({preventScroll:true});};
 // The rows are taller beside a talk: the open one is brought into sight, and the list alone comes back where it was left.
 const place=()=>{if(state.who)list.querySelector('.is-on')?.scrollIntoView({block:'nearest'});else{list.scrollTop=state.y;state.y=0;}};
 const narrow=()=>{drawList();list.scrollTop=0;};
 const show=el('button',{type:'button',class:'rough-msg-chip'});const chip=()=>{const n=waitingCount(),on=state.show!=='all';show.textContent='未対応'+(n?' '+n:'');show.classList.toggle('is-on',on);show.setAttribute('aria-pressed',String(on));};show.addEventListener('click',()=>{state.show=state.show==='all'?'open':'all';narrow();});
 input.addEventListener('input',()=>{state.q=input.value;narrow();});
 function drawList(){
  const xs=shown(),y=list.scrollTop,n=waitingCount(),focus=list.contains(document.activeElement);
  chip();
  list.replaceChildren(...(xs.length?xs.map(x=>{const on=x.p.id===state.who;
   return el('div',{role:'listitem'},button([el('strong',{text:x.p.name+(x.p.archived?'（'+ARCHIVED.name+'）':'')}),el('span',{class:'rough-msg-said'},x.asks?el('b',{class:'rough-msg-ask',text:CHANGE}):null,x.text.replace(/\s+/g,' ')),x.quiet?null:el('time',{text:rowTime(x.t)})].filter(Boolean),
    ()=>choose(x.p.id),{class:'rough-msg-row'+(x.waits?' is-new':'')+(on?' is-on':''),'data-id':x.p.id,'aria-current':on?'true':null,'aria-label':x.p.name+' 様'+(x.waits?'（未対応）':x.asks?'（'+CHANGE+'）':'')}));})
   :[el('p',{class:'rough-msg-none',text:all.every(x=>x.quiet)&&!state.q.trim()?'やり取りはまだありません。':state.q.trim()?(state.show==='open'?'未対応の中に、':'')+'該当するお客様はいません。':'未対応の返信はありません。'})]));
  list.scrollTop=y;if(focus)list.querySelector('.is-on')?.focus({preventScroll:true});
 }
 function drawTalk(){
  const p=state.who?findPerson(state.who):null,old=frame.querySelector('.rough-msg-facts');
  frame.classList.toggle('is-open',!!p);frame.classList.toggle('has-side',!!p&&sideOpen);frame.querySelector('.rough-msg-side')?.remove();
  if(!p){talk.replaceChildren();return;}
  // Drawn again for the same customer (更新, 対応済み…): 詳細 stays where it was scrolled to.
  const {seen,body}=talkOf(p,{me,redraw:draw}),y=drawn===p.id?old?.scrollTop||0:0;drawn=p.id;
  talk.replaceChildren(el('header',{},button(icon('arrow-left'),()=>choose(''),{class:'rough-icon-button rough-msg-back','aria-label':'一覧に戻る',title:'一覧に戻る'}),
   el('h2',{},el('a',{href:customerHref(p.id),title:'お客様の詳細を開く',text:p.name})),p.archived?el('span',{class:'rough-msg-put',text:ARCHIVED.name}):null,el('span',{class:'rough-msg-tools'},seen,sideButton(draw))),...body.filter(Boolean));
  if(sideOpen){const side=sideOf(p,draw,frame);frame.append(side);side.querySelector('.rough-msg-facts').scrollTop=y;}
 }
 function draw(){
  all=lines();
  // Gone (deleted, merged into another): the one kept, else the list.
  const now=state.who&&findPerson(state.who);state.who=now?now.id:'';
  drawList();drawTalk();say();
 }
 const left=el('div',{class:'rough-msg-left'},el('div',{class:'rough-msg-top'},searchBox(input),show),list);
 left.append(columnEdge(left,{name:'一覧',key:LIST_W,min:190,max:()=>Math.min(560,frame.clientWidth-(frame.querySelector('.rough-msg-side')?.offsetWidth||0)-360),set:w=>w==null?frame.style.removeProperty('--msg-list'):frame.style.setProperty('--msg-list',w+'px')}));
 frame.append(left,talk);
 const node=el('section',{class:'bookings-content rough-msg-page'},frame);
 node.redraw=draw;draw();requestAnimationFrame(place);return node;
}

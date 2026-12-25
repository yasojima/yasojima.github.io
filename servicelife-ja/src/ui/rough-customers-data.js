import {round2} from './rough-cents.js';
import {oldBills,oldOwed,oldHolds} from './rough-billing-old.js';
export {round2};
import {sampleBookings,gotAt,saleAt,monthBills,owedBack,owedOf,aheadOwed,billedOf,papersOf,amount,taken,left,marksOf,allTips,tipOwn,keepPapers,cardOnFile,forgetCard,cardName,NOW} from './rough-bookings-view.js';
import {clockMs} from './rough-staff.js';
import {companyDay,companySnapshot,invoiceRule,fieldsFor,fieldText,customFields} from './rough-settings-view.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {quoteMarker,markers,markerMoves,movedMarks} from './rough-settings-extra.js';
import {digits,dialHas,dialKey} from './rough-dial.js';
import {media,sourceName,sourceOf,ANSWERS,NO_ANSWER,DIRECT,NO_FOUND} from './rough-ads.js';

// The customers of 顧客名簿 (叩き台), worked out from the bookings each time (仕様：共通条件「顧客の見分け方」).
// A customer is the bookings with the same 顧客ID; nothing of a booking is copied or overwritten here.
// What belongs to the customer itself is kept in this browser tab only: contact edits (a new row each,
// the old ones stay), tags, notes, MSG drafts, merges (and their undo), CSV imports and deletes.
import {STORE,readStore,intoOf,addressKey} from './rough-customers-gone.js';
import {norm,parseCsv,guessColumn} from './rough-csv.js';
export {STORE};
export {customerNotesFor,placeNoteFor,addressKey} from './rough-customers-gone.js';
const blankStore=()=>({v:2,people:{},merges:[],imports:[],apart:[],batches:[]});
let saved=structuredClone(readStore())||blankStore();
if(!saved.batches)saved.batches=[];
// false when the tab could not keep it (a file too big for what is left): the caller takes the change back.
let changed=0;
export const keep=()=>{changed++;return write();};
// What is being written to a customer (own(id).draft) is on no list, so it does not make the list be worked out again.
export const keepDraft=()=>write();
const write=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(saved));return true;}catch{return false;}};
export const own=id=>saved.people[id]||(saved.people[id]={});
// 「見本を最初に戻す」: 顧客名簿's own button starts 顧客名簿 again, nothing else; 予約一覧's calls this too and then tells the other
// parts of the sample (rough-sample-reset).
export const resetStore=()=>{changed++;saved=blankStore();try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}};
export {norm};
export {digits};

// 支払い済みの利用: the work is done and paid. A quote only, a cancelled booking and work not yet paid do not count.
// Counted paper by paper: one paper paid in full is a use, whatever became of the bill for what was added to it.
// moved: given back and asked for again on the newest paper, so this one is not paid in full.
const paidPapers=b=>b.status!=='done'?[]:papersOf(b).filter(s=>s.rest+(s.moved||0)<=0.004&&s.got>0.004);
// 利用日: the day the work was finished, the day its sale counts (予約一覧's saleAt), in the form of a booking's date.
const usedAt=b=>{const t=saleAt(b);return typeof t==='string'?t:companyDay(t)+b.at.slice(10);};
export const isUse=b=>b.status==='done'&&(b.paid||paidPapers(b).length>0);
// 累計売上: the papers paid in full, at their price less what refunds lowered it by.
const paidSum=b=>paidPapers(b).reduce((n,s)=>n+s.sum-s.low,0);
// 地域: the suburb and state of an address ("Surry Hills, NSW"): the suburb stands before the state and the postcode, whatever comes
// first (a unit, a building); '' when the street and the suburb are not told apart by a comma. shortPlace: the address up to its suburb.
const STATE_NAMES={'new south wales':'NSW',victoria:'VIC',queensland:'QLD','south australia':'SA','western australia':'WA',tasmania:'TAS','northern territory':'NT','australian capital territory':'ACT'};
const STATE_PART=new RegExp('^(?:(.+?)\\s)?(NSW|VIC|QLD|SA|WA|TAS|NT|ACT|'+Object.keys(STATE_NAMES).join('|')+')(?:\\s+\\d{4})?$','i');
function splitPlace(a){
 const p=(a||'').split(',').map(s=>s.trim()).filter(Boolean),i=p.findLastIndex(s=>STATE_PART.test(s)),m=i<0?null:STATE_PART.exec(p[i]);
 if(!m)return {short:p.slice(0,2).join(', '),area:p.length>2?p[1]+', '+p[2].split(' ')[0]:''};
 const suburb=m[1]||(i>0?p[i-1]:'');
 return {short:[...p.slice(0,i),...(m[1]?[m[1]]:[])].join(', ')||p[0],area:suburb&&!/\d/.test(suburb)?suburb+', '+(STATE_NAMES[m[2].toLowerCase()]||m[2].toUpperCase()):''};
}
export const placeOf=a=>splitPlace(a).area;
export const shortPlace=a=>splitPlace(a).short;
// As a list writes it (予約一覧's 現場): Street → St.
const ABBR=[[/ Street\b/,' St'],[/ Road\b/,' Rd'],[/ Avenue\b/,' Ave'],[/ Parade\b/,' Pde']];
export const shortAddress=a=>ABBR.reduce((s,[x,y])=>s.replace(x,y),shortPlace(a));
// 登録の住所 of a booking: the customer's own address when the work is somewhere else (as on the booking page).
const homeOf=b=>b.home||b.address;
const ahead=b=>b.status!=='cancelled'&&b.status!=='done'&&(!b.at||+new Date(b.at)>=NOW);
// 次の予約: the nearest dated booking still to come; '' when the only ones to come still wait for their date; null when none.
const nextOf=list=>{const xs=list.filter(ahead),dated=xs.filter(b=>b.at).sort((x,y)=>x.at.localeCompare(y.at));return dated[0]?.at||(xs.length?'':null);};
const fixedAt=b=>(b.mails||[]).find(m=>m.type==='booking-fixed')?.t;
const avg=xs=>xs.length?xs.reduce((n,x)=>n+x,0)/xs.length:null;

// 統合 (ServiceTitan「Undo Merge」と同じく戻せる): the merged 顧客ID points at the one kept.
const into=id=>intoOf(saved.merges,id);
export const mergesInto=id=>saved.merges.filter(m=>into(m.into)===id);

// 連絡先: every name・phone・mail the customer gave (each booking, each edit, the CSV row), oldest first.
// The newest is shown; the older ones stay (仕様：共通条件「一覧には一番新しい情報を表示し、前の情報も残す」).
function contactsOf(list,o,imp){
 return [...(imp?[{t:imp.t,name:imp.name,phone:imp.phone,mail:imp.mail,from:imp.hand?'hand':'csv'}]:[]),
  // given: what the customer gave with the booking, kept when a later edit changed the booking's own (contactGiven).
  ...list.map(b=>({t:b.got,name:b.name,phone:b.phone,mail:b.mail,...o.given?.[b.no],from:b.no})),...(o.edits||[]).map(e=>({...e,from:e.from||'edit'}))].sort((x,y)=>x.t-y.t);
}
// 住所 (Jobber の Properties): every address of the bookings, with what it was to the customer.
// moves: 登録の住所 put right by hand (お客様の情報を編集): [{t, since, address, had}]. It stands until a booking made after it brings its own;
// had: the bookings there were then, since: the day's clock of a booking's got. The next visit of a 定期 there was already carries its
// old address along, so it does not count as new.
function homeNow(list,moves,imp){
 const m=[...moves].sort((x,y)=>x.t-y.t).at(-1),last=list.at(-1);
 if(!m)return last?homeOf(last):imp?.address||'';
 const fresh=list.filter(b=>!m.had.includes(b.no)&&b.got>=m.since&&!(b.series&&list.some(x=>m.had.includes(x.no)&&x.series===b.series&&homeOf(x)===homeOf(b)))).at(-1);
 return fresh?homeOf(fresh):m.address;
}
function placesOf(list,home,imp,moves){
 const map=new Map(),add=(a,kind,b)=>{if(!a)return;const x=map.get(a)||{a,kinds:new Set(),n:new Set(),last:b};x.kinds.add(kind);if(b.no)x.n.add(b.no);if(b.no&&(!x.last.no||b.got>=x.last.got))x.last=b;map.set(a,x);};
 if(imp?.address)add(imp.address,'home',{no:'',got:imp.t});
 for(const m of moves)add(m.address,'home',{no:'',got:m.t,edited:true});
 for(const b of list){add(homeOf(b),'home',b);if(b.address!==homeOf(b))add(b.address,'site',b);}
 return [...map.values()].map(x=>({a:x.a,n:x.n.size,last:x.last,kind:x.a===home?'now':x.kinds.has('home')?'home':'site'}))
  .sort((x,y)=>['now','home','site'].indexOf(x.kind)-['now','home','site'].indexOf(y.kind)||y.last.got-x.last.got);
}
// 主な決済方法: the way the customer paid most often (the newest wins a tie). The words are 予約一覧's.
function mainPay(list){
 const n=new Map();for(const b of list)for(const p of b.pays||[])if(p.how)n.set(p.how,{c:(n.get(p.how)?.c||0)+1,t:Math.max(gotAt(p),n.get(p.how)?.t||0)});
 return [...n].sort((x,y)=>y[1].c-x[1].c||y[1].t-x[1].t)[0]?.[0]||'';
}
// The cards at the top of 概要 (仕様：上部カード。ServiceTitan の Customer Summary と同じ並べ方).
function kpiOf(list,uses){
 const fixed=list.filter(b=>fixedAt(b));
 const quoted=list.filter(b=>b.quote!=null&&b.status!=='cancelled');
 return {
  photos:list.reduce((n,b)=>n+(b.media||[]).filter(m=>m.kind==='photo').length,0),videos:list.reduce((n,b)=>n+(b.media||[]).filter(m=>m.kind!=='photo').length,0),
  // MSG to the 確定: the mails of a booking before it was fixed (the vendor's 予約の受付 is not one), on average.
  mails:avg(fixed.map(b=>(b.mails||[]).filter(m=>m.type!=='booking-notice'&&!m.off&&m.t<=fixedAt(b)).length)),
  quote:round2(quoted.reduce((n,b)=>n+b.quote,0)),final:round2(quoted.reduce((n,b)=>n+amount(b),0)),quoted:quoted.length,
  toFix:avg(fixed.map(b=>fixedAt(b)-b.got)),fixedN:fixed.length,uses:uses.length};
}
function person(id,list,o,imp,bills){
 const last=list.at(-1),uses=list.filter(isUse).sort((x,y)=>usedAt(x).localeCompare(usedAt(y)));
 const contacts=contactsOf(list,o,imp),now=contacts.at(-1);
 const fromBookings=[...new Set(list.flatMap(marksOf))],auto=quoteMarker();
 const marks=o.markers?[...(auto&&fromBookings.includes(auto)?[auto]:[]),...o.markers]:fromBookings;
 const moves=o.homes||[],home=homeNow(list,moves,imp);
 // The 定期's refunds (money taken in advance for visits that did not happen) are kept on its month bills, not on a booking.
 const ss=new Set(list.map(b=>b.series).filter(Boolean)),monthBack=bills.filter(x=>ss.has(x.series)).flatMap(x=>(x.refunds||[]).map(r=>({...r,b:list.filter(y=>y.series===x.series).at(-1)})));
 // 全額前払い・1か月ごと: a month is one payment, whatever visits are made of it yet, as on the 取引明細書 (statementOf); its visits leave out their
 // shares of it. parts: those shares, for 返金.
 const ahead=bills.filter(x=>x.ahead&&ss.has(x.series)),ofMonth=(b,p)=>ahead.find(x=>x.series===b.series&&x.visits.includes(b.no)&&x.label===p.label);
 const row=(b,p,more)=>({b,t:gotAt(p),dayOnly:p.gotOn!=null,kind:'pay',text:p.label+'・'+(p.how||'—'),sum:p.sum,...more});
 const paid=[...list.flatMap(b=>(b.pays||[]).flatMap((p,i)=>ofMonth(b,p)?[]:[row(b,p,{pay:i})])),
  ...ahead.flatMap(x=>{const of=list.filter(y=>y.series===x.series),b=of.find(y=>x.visits.includes(y.no))||of.at(-1);
   return x.got.map(p=>row(b,{label:x.label,...p},{parts:of.flatMap(y=>(y.pays||[]).flatMap((q,i)=>q.t===p.t&&ofMonth(y,q)===x?[{no:y.no,pay:i}]:[]))}));})];
 const back=[...list.flatMap(b=>(b.refunds||[]).map(r=>({b,t:r.t,kind:'refund',text:r.label||'返金',sum:-r.sum}))),
  ...monthBack.map(r=>({b:r.b,t:r.t,kind:'refund',text:'定期の返金',sum:-r.sum}))];
 // Back from the archive when a new booking comes (Jobber: new work unarchives the client), or when a merge
 // brings bookings that are still going; kept as it is after that, as in Jobber.
 if(o.archived&&list.some(b=>b.got>o.archived.t||isOpen(b))){delete own(id).archived;delete o.archived;keep();}
 const places=placesOf(list,home,imp,moves).map(x=>({...x,note:o.placeNotes?.[addressKey(x.a)]||null}));
 const org=o.org?.kind==='company'?o.org:null,others=o.others||[],phones=o.phones||[],mails=o.mails||[];
 const fieldValues=fieldsFor('customer',list[0]?.got??imp?.t).map(f=>fieldText(f,o.fields&&f.id in o.fields?o.fields[f.id]:f.value)).filter(Boolean);
 // 検索 (Jobber's search: name, phone, address, custom fields, client notes): every name・phone・mail the customer ever
 // gave (a merged one's too), the company, the other contacts, the addresses, the custom fields and the customer's notes.
 const words=[...contacts.flatMap(c=>[c.name,c.mail]),org?.company,org?.abn,...others.flatMap(c=>[c.name,c.mail,c.role]),...mails.map(x=>x.value),
  ...places.flatMap(x=>[x.a,x.note?.text]),...fieldValues,...(o.notes||[]).map(n=>n.text)].filter(Boolean).map(x=>String(x).toLowerCase());
 const dial=[...contacts.map(c=>c.phone),...others.map(c=>c.phone),...phones.map(x=>x.value),org?.abn].filter(Boolean);
 return {id,list,last,imported:!!imp,hand:!!imp?.hand,contacts,archived:o.archived||null,
  name:now.name,phone:now.phone||'',mail:now.mail||'',home,place:placeOf(home),places,org,others,phones,mails,files:o.files||[],search:{words,dial},
  // フラグ: 利用あり once there is a paid use; until then what the latest booking had. A CSV row is an
  // existing customer of the vendor, so it starts as 利用あり (仕様：取り込んだ人は既存のお客様とし、NEWは付けない).
  flag:uses.length||imp&&!imp.hand?'used':last?.flag||'new',marks,
  count:uses.length,total:round2(uses.reduce((n,b)=>n+paidSum(b),0)),
  refunded:round2(list.reduce((n,b)=>n+(b.refunded||0),0)+monthBack.reduce((n,r)=>n+r.sum,0)),
  // 返すお金: what is still to give back (予約一覧's owedBack: paid more than the final amount, or a cancelled booking's refund).
  back:round2(list.reduce((n,b)=>n+owedBack(b),0)),
  // 未払い (Jobber: current balance): 予約一覧's owedOf, what the bills sent still ask for (the same as the 取引明細書's 残り).
  owed:round2(list.reduce((n,b)=>n+owedOf(b),0)+oldOwed(id)),
  first:uses[0]?usedAt(uses[0]):null,latest:uses.length?usedAt(uses.at(-1)):null,useDays:uses.map(usedAt),next:nextOf(list),
  // 広告媒体 (Jobber's lead source): the first booking's medium, or what 管理者 chose (編集・CSV).
  since:list[0]?.got??imp.t,foundKey:o.found??null,found:o.found!=null?sourceName(o.found):list[0]?sourceOf(list[0]):imp?.hand?NO_ANSWER:'CSVの取り込み',
  pay:mainPay(list),pays:[...new Set(list.flatMap(b=>(b.pays||[]).map(p=>p.how).filter(Boolean)))],
  quoteSent:list.some(b=>(b.mails||[]).some(m=>m.files?.includes('quote'))),
  money:[...paid,...back].sort((x,y)=>y.t-x.t),kpi:kpiOf(list,uses),
  notes:o.notes||[],msgs:o.msgs||[],statements:o.statements||[]};
}
// Everyone on the list: the bookings by 顧客ID (merged IDs follow the one kept) and the CSV rows.
// A marker renamed or deleted in 設定 (ステータス管理) changes on the customers it was put on here. mk: the changes taken so far.
function takeMarkers(){const n=markerMoves().length;if((saved.mk||0)>=n)return;for(const o of Object.values(saved.people))if(o.markers)o.markers=movedMarks(o.markers,saved.mk||0);saved.mk=n;keep();}
// Worked out once and used again by every screen, until something it is made from changes: what 顧客名簿 keeps (changed), a booking or a
// month bill (compared as text, as the bookings change in place), the settings it reads.
let made=null;
const settingsNow=()=>JSON.stringify([oldBills(),markers(),quoteMarker(),fieldsFor('customer',0),media(),companySnapshot(),invoiceRule(),['timing','quote','recurring'].map(vendorSetting)]);
const textOf=list=>JSON.stringify(list,(k,v)=>typeof v==='string'&&v.length>2000?v.length+v.slice(-40):v);
export function people(){
 takeMarkers();
 const bookings=sampleBookings(),bills=monthBills(),text=textOf([bookings,bills]),rules=settingsNow();
 if(made&&made.changed===changed&&made.text===text&&made.rules===rules&&made.bookings.length===bookings.length&&bookings.every((b,i)=>b===made.bookings[i]))return made.all;
 const all=workOut(bookings,bills);
 made={changed,text,rules,bookings,all,byId:new Map(all.map(p=>[p.id,p]))};return all;
}
function workOut(bookings,bills){
 const by=new Map(),from=new Map(),rowOf=new Map(saved.imports.map(r=>[r.id,r]));
 for(const m of saved.merges){const id=into(m.from);if(!from.has(id))from.set(id,[]);from.get(id).push(m.from);}
 for(const b of bookings){const id=into(b.id);if(!by.has(id))by.set(id,[]);by.get(id).push(b);}
 for(const r of saved.imports){const id=into(r.id);if(!by.has(id))by.set(id,[]);}
 return [...by].filter(([id])=>!saved.people[id]?.removed).map(([id,list])=>{
  // The kept customer also carries what was kept for the merged ones (notes, tags, edits, MSG).
  const ids=[id,...(from.get(id)||[])],os=ids.map(x=>saved.people[x]||{});
  // Jobber's merge combines phone numbers, emails and tags and moves notes and files; the kept one's address notes win.
  const o={...os[0],edits:os.flatMap(x=>x.edits||[]),homes:os.flatMap(x=>x.homes||[]),notes:os.flatMap(x=>x.notes||[]),msgs:os.flatMap(x=>x.msgs||[]),statements:os.flatMap(x=>x.statements||[]),
   markers:os.some(x=>x.markers)?[...new Set(os.flatMap(x=>x.markers||[]))]:undefined,
   given:Object.assign({},...os.map(x=>x.given||{})),others:os.flatMap(x=>x.others||[]),files:os.flatMap(x=>x.files||[]),placeNotes:Object.assign({},...[...os].reverse().map(x=>x.placeNotes||{})),
   phones:uniq(os.flatMap(x=>x.phones||[]),x=>digits(x.value)),mails:uniq(os.flatMap(x=>x.mails||[]),x=>norm(x.value))};
  const rows=ids.map(x=>rowOf.get(x)).filter(Boolean),imp=rows.length>1?saved.imports.find(r=>rows.includes(r)):rows[0];
  return person(id,list.sort((x,y)=>x.got-y.got),o,imp,bills);
 });
}
export const findPerson=id=>{people();return made.byId.get(into(id));};
// The words typed in a search box: the 顧客ID, a 受付番号 and everything in p.search; a number of 3 digits or more is also
// looked for in the phone numbers (and the ABN) with the spaces and signs taken out.
export function matchesText(p,q){
 q=(q||'').trim().toLowerCase();if(!q)return true;const d=digits(q);
 return [p.id.toLowerCase(),...p.list.map(b=>b.no.toLowerCase()),...p.search.words].some(x=>x.includes(q))||d.length>=3&&p.search.dial.some(x=>digits(x).includes(d)||dialHas(x,q));
}
const uniq=(xs,key)=>{const seen=new Set();return xs.filter(x=>{const k=key(x);if(seen.has(k))return false;seen.add(k);return true;});};
// The store of one customer and of the ones merged into it: for an item kept under a merged 顧客ID (a note, a file, a contact).
export const ownersOf=id=>[into(id),...saved.merges.filter(m=>into(m.from)===into(id)).map(m=>m.from)];
export const ownerWith=(id,list,itemId)=>ownersOf(id).find(x=>(own(x)[list]||[]).some(y=>y.id===itemId))||into(id);
export const newId=k=>k+Math.random().toString(36).slice(2,9);

// ---- アーカイブと削除（Jobber「Archive」「Delete」） ----
// 進行中の予約 (Jobber: requests・quotes archived or converted, jobs closed, invoices paid or bad debt).
// A cancelled booking is closed once its money is settled: nothing left to refund and no unpaid キャンセル料.
// Money still to give back (予約一覧's owedBack: paid more than the final amount, or a refund left) keeps any booking open.
const isOpen=b=>!b.bad&&!b.voided&&(b.status==='cancelled'?Math.abs(taken(b)-(b.refunded||0)-(b.fee||0))>0.004:b.status!=='done'||!b.paid)||owedBack(b)>0.004;
// The 定期's month bills of the customer (by the 定期, so a month paid in advance whose visits were taken off still counts).
const billsOf=p=>{const ss=new Set(p.list.map(b=>b.series).filter(Boolean));return monthBills().filter(x=>ss.has(x.series));};
const lastOf=(p,x)=>p.list.filter(b=>b.series===x.series).at(-1);
// A month still going: not paid nor written off, or money taken in advance for visits that will not happen and not
// given back yet (予約一覧's 「…分を返金していません」, read from the month bill's unused).
const billOpen=x=>!x.bad&&(!x.paid||(x.unused||0)>0.004);
export const openBookings=p=>{const xs=p.list.filter(isOpen);for(const x of billsOf(p))if(billOpen(x)){const b=lastOf(p,x);if(b&&!xs.includes(b))xs.push(b);}return xs;};
// 税の記録 (ATO: invoices・receipts・records of payments and of expenses). A quote is not one; voided invoices stay records.
// Each booking's: its documents, payments, refunds, write-offs, adjustment notes, expenses, the voiding, the work itself when done
// (a supply, even before it is billed), and the 定期's month bills it is in (issued, paid, receipt, refunds, write-offs).
const TAX_DOCS=['invoice','receipt','month','monthrc'];
const ts=xs=>(xs||[]).map(x=>x?.t).filter(Boolean);
// A paper replaced or voided: when it was made and when it ended.
const ends=xs=>(xs||[]).flatMap(x=>[x?.t,x?.end?.t]).filter(Boolean);
export function taxRecords(p){
 const own=p.list.flatMap(b=>[...Object.entries(b.docs||{}).filter(([k,d])=>d?.t&&TAX_DOCS.includes(k.split('@')[0])).map(([,d])=>d.t),
  ...ends(b.prev),...ts(b.pays),...ts(b.refunds),...ts(b.bads),...ts(b.adjusts),...ts(b.expenses),...(b.voided?.t?[b.voided.t]:[]),...(b.status==='done'&&b.at?[+new Date(b.at)]:[])].map(t=>({b,t})));
 const month=billsOf(p).flatMap(x=>{const b=lastOf(p,x);return [x.t,x.paid,x.rc?.t,...ends(x.rcPrev),...ts(x.refunds),...ts(x.bads)].filter(Boolean).map(t=>({b,t}));});
 return [...own,...month].sort((x,y)=>y.t-x.t);
}
export const KEEP_YEARS=5;
// ATO: 5 years from when the record was made or the transaction was completed, whichever is later.
// {open} while a booking with a record is still going (the 5 years have not started); {t,b} the first day the
// customer can be deleted (the start of that day); null when there is no tax record.
export function keepUntil(p){
 const recs=taxRecords(p);if(!recs.length)return null;
 const open=openBookings(p).filter(b=>recs.some(r=>r.b===b));if(open.length)return {open};
 const d=new Date(recs[0].t);d.setFullYear(d.getFullYear()+KEEP_YEARS);d.setHours(0,0,0,0);return {t:+d,b:recs[0].b};
}
export function archive(id){own(id).archived={t:clockMs(NOW)};keep();}
export function unarchive(id){delete own(id).archived;keep();}
export function remove(id){own(id).removed={t:clockMs(NOW)};keep();}

// ---- 確認事項：似たお客様 ----
// The server never joins two customers by itself unless 名前 and one of 電話番号・メール・識別番号 match
// (仕様：共通条件). 管理者 see the pairs that are only alike, by the conditions agreed on 2026-12-03
// (仕様：顧客名簿「NEW・確認事項・統合」): the same phone under another name, the same mail under another
// name, or the same name at the same address. The same name alone is not shown.
// Housecall Pro's 「Manage duplicates」 lists such candidates in the same way.
export const pairKey=(a,b)=>[a,b].sort().join('|');
const addressesOf=p=>new Set(p.places.map(x=>norm(x.a)));
// Every phone and mail the customer ever gave counts, not only the newest (共通条件のAI案「古い方でも新しい方でも見つかる」).
// The numbers are compared by dialKey, so +61 2 … and 02 … are the same one. お客様を追加・編集・CSV read the same (sameCustomer).
const phonesOf=p=>new Set([...p.contacts.map(c=>c.phone),...p.phones.map(x=>x.value)].map(dialKey).filter(Boolean)),mailsOf=p=>new Set([...p.contacts.map(c=>c.mail),...p.mails.map(x=>x.value)].map(norm).filter(Boolean));
const meet=(x,y)=>[...x].some(v=>y.has(v));
// The marks of everyone on a list, made once for it: by 名前, 電話番号, メール and 住所, who has it.
const marksFor=new WeakMap();
function indexOf(all){
 if(marksFor.has(all))return marksFor.get(all);
 const x={of:new Map(),name:new Map(),phone:new Map(),mail:new Map()},put=(m,k,i)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(i);};
 all.forEach((p,i)=>{const v={name:norm(p.name),phones:phonesOf(p),mails:mailsOf(p),places:addressesOf(p)};x.of.set(p,v);put(x.name,v.name,i);for(const k of v.phones)put(x.phone,k,i);for(const k of v.mails)put(x.mail,k,i);});
 marksFor.set(all,x);return x;
}
// The customer with the same 名前 and one of 電話番号・メール (an earlier one too), or null: {p, why}. not: the one being edited.
// v: {name,phone,mail} with the extra ones as they are kept (phones・mails: [{value}]).
export function sameCustomer(v,all=people(),not=''){
 const x=indexOf(all),tels=[v.phone,...(v.phones||[]).map(y=>y.value)].map(dialKey).filter(Boolean),mails=[v.mail,...(v.mails||[]).map(y=>y.value)].map(norm).filter(Boolean);
 for(const i of x.name.get(norm(v.name))||[]){const p=all[i],m=x.of.get(p);if(p.id===not)continue;
  if(tels.some(k=>m.phones.has(k)))return {p,why:'電話番号'};if(mails.some(k=>m.mails.has(k)))return {p,why:'メール'};}
 return null;
}
export function reviewPairs(all=people()){
 const out=[],x=indexOf(all),near=new Set();
 // Only those with something in common are compared.
 for(const m of [x.name,x.phone,x.mail])for(const list of m.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)near.add(list[i]*all.length+list[j]);
 for(const n of [...near].sort((p,q)=>p-q)){
  const a=all[Math.floor(n/all.length)],b=all[n%all.length],p=x.of.get(a),q=x.of.get(b),why=[],sameName=p.name===q.name,tel=meet(p.phones,q.phones),mail=meet(p.mails,q.mails);
  // 名前 and one of the two: what makes one customer of them (お客様を追加 stops there), so two of them are the surest to be one.
  if(sameName&&(tel||mail))why.push('名前と'+(tel?'電話番号':'メール')+'が同じです');
  if(!sameName&&tel)why.push('電話番号が同じで、名前が違います');
  if(!sameName&&mail)why.push('メールが同じで、名前が違います');
  if(sameName&&meet(p.places,q.places))why.push('名前と住所が同じです');
  if(why.length&&!saved.apart.includes(pairKey(a.id,b.id))){const [keep,drop]=a.since<=b.since?[a,b]:[b,a];out.push({keep,drop,why});}
 }
 return out;
}
export function setApart(a,b){saved.apart.push(pairKey(a,b));keep();}
// 統合 (Jobber「Merge client」https://help.getjobber.com/en/articles/merge-duplicate-clients): the person chooses the client that
// stays (Jobber's primary); its values win, and an empty one is filled from the other (Jobber: a missing lead source copies over).
// Here the 顧客ID kept and the name・phone・mail shown are chosen apart, so the existing ID can stay with the newer contact
// (本人が気に入った形「既存のIDに1つ、連絡先は新しい方」); the other contact goes into the history. Phone numbers, mails, tags,
// notes and files are combined (people()). A card saved by the merged one never moves: it is taken off (Jobber deletes it).
// Unlike Jobber, the merge can be taken back (ServiceTitan「Undo Merge」): what was copied is kept on the merge and taken off again.
const BILL_KEYS=['terms','address','mail','contact'];
export function merge(keepId,dropId,{contactOf=null,by='会社管理者'}={}){
 const k=findPerson(keepId),d=findPerson(dropId),from=contactOf===dropId?d:k,c=from.contacts.at(-1);
 const t=Math.max(clockMs(NOW),...d.contacts.map(x=>x.t+1000),...k.contacts.map(x=>x.t+1000));
 const ko=own(keepId),dd=own(dropId),copied={};
 const fill=(name,keys)=>{const src=dd[name]||{},dst=ko[name]||{},put={};for(const x of keys(src))if(dst[x]==null||dst[x]==='')put[x]=src[x];
  if(Object.keys(put).length){ko[name]={...dst,...put};copied[name]=put;}};
 fill('bill',()=>BILL_KEYS);fill('comms',x=>Object.keys(x));fill('fields',x=>Object.keys(x));
 if(!ko.org&&dd.org){ko.org=structuredClone(dd.org);copied.org=structuredClone(dd.org);}
 if(ko.found==null&&dd.found!=null){ko.found=dd.found;copied.found={v:dd.found};}
 if(!ko.draft&&dd.draft){ko.draft=dd.draft;delete dd.draft;}
 const card=cardOnFile(dropId);if(card)forgetCard(dropId,by+'（統合）');
 const m={from:dropId,into:keepId,t,copied,...(card?{card:cardName(card)}:{})};saved.merges.push(m);
 ko.edits=[...(ko.edits||[]),{t,name:c.name,phone:c.phone,mail:c.mail,from:'merge'}];keep();return m;
}
export function unmerge(m){
 saved.merges=saved.merges.filter(x=>!(x.from===m.from&&x.into===m.into));
 const o=own(m.into),c=m.copied||{};o.edits=(o.edits||[]).filter(e=>!(e.from==='merge'&&e.t===m.t));
 for(const name of ['bill','comms','fields'])if(c[name]&&o[name]){for(const [x,v] of Object.entries(c[name]))if(JSON.stringify(o[name][x])===JSON.stringify(v))delete o[name][x];if(!Object.keys(o[name]).length)delete o[name];}
 if(c.org&&JSON.stringify(o.org)===JSON.stringify(c.org))delete o.org;if(c.found&&o.found===c.found.v)delete o.found;
 // An edit made while they were one also changed the bookings of the one who leaves: those take back the contact they had.
 let back=false;for(const b of sampleBookings()){const g=o.given?.[b.no];if(g&&into(b.id)===m.from){Object.assign(b,g);delete o.given[b.no];back=true;}}
 if(back)keepPapers();
 keep();
}

// ---- CSVの取り込み（Jobber「Import clients」https://help.getjobber.com/en/articles/import-clients/ ・Housecall Pro「Import」と同じく、列を合わせて見てから取り込む） ----
// Jobber's columns: name (or first and last), company and Is Company?, phones, emails (several, with commas), the service address
// (one column, or street・city・state・postcode), the billing address, the reminders and follow-ups, archived, note, tags, lead
// source, and text custom fields. Here the 顧客's 自由な欄 take a column each. Not taken (仕様：過去の売上は取り込まない):
// the account balance. As in Jobber, a lead source the vendor has not made is not taken. A tag not made in 設定 › ステータス管理
// is not taken either: tags are made there (Jobber makes them from the file; here 設定 is the one place for them).
export const CSV_FIELDS=[['name','名前',['名前','氏名','お名前','name','full name','client name','customer name']],['first','名（First）',['名','first name','given name']],['last','姓（Last）',['姓','last name','family name','surname']],
 ['kind','会社のお客様',['会社のお客様','会社か','種類','お客様の種類','is company?','is company']],['company','会社名',['会社名','company name','company','organization name','org.','org']],['abn','ABN（法人番号）',['abn','abn（法人番号）','法人番号']],
 ['phone','電話番号',['電話番号','電話','phone','phone number','main phone','mobile','mobile phone']],['phone2','ほかの電話番号',['ほかの電話番号','work phone','home phone','other phone']],
 ['mail','メール',['メール','メールアドレス','email','e-mail','email address']],['address','住所',['住所','address','street address','service address']],
 ['street','通り',['通り','street','street 1','address 1','address line 1']],['city','地域（Suburb）',['地域','suburb','city']],['state','州',['州','state','province']],['postcode','郵便番号',['郵便番号','postcode','postal code','zip code','zip']],
 ['bill','請求先の住所',['請求先の住所','billing address','billing street']],['tags','マーカー',['マーカー','タグ','tags']],['note','メモ',['メモ','note','notes']],['found','広告媒体',['広告媒体','きっかけ','広告の媒体','lead source']],
 ['remind','予約日時の前のお知らせ',['予約日時の前のお知らせ','receives automatic visit reminders?']],['yes','日時・見積書の返事の催促',['日時・見積書の返事の催促','お返事のお願い','receives automatic quote follow-ups?']],
 ['chase','支払いの催促',['支払いの催促','receives automatic invoice follow-ups?']],['archived','アーカイブ',['アーカイブ','archived']]];
// The columns to match: the fixed ones and the 顧客's 自由な欄 in use (one each, by its name).
export const csvFields=()=>[...CSV_FIELDS,...customFields('customer').filter(f=>f.type!=='area').map(f=>['cf:'+f.id,f.name,[norm(f.name)]])];
// Kept one release under the old names (a page still holding the old files reads them here); the part is rough-csv.js.
export {parseCsv,guessColumn};
const YES=['yes','y','true','1','はい','する','送る','会社'],NO=['no','n','false','0','いいえ','しない','送らない','個人'];
const yn=v=>{const x=norm(v);return YES.includes(x)?true:NO.includes(x)?false:null;};
const split=v=>(v||'').split(/[,、・;]/).map(x=>x.trim()).filter(Boolean);
// One row as the customer it makes: the parts put together (name from 名・姓, the address from its parts, the first mail as the
// main one), and what is not taken (a tag or lead source the vendor has not made, a value a 自由な欄 cannot hold).
function readRow(r,map,fields){
 const g=k=>(map[k]>=0?r[map[k]]:'')?.trim()||'',left=[];
 const ms=split(g('mail')),parts=[g('street'),g('city'),[g('state'),g('postcode')].filter(Boolean).join(' ')].filter(Boolean);
 const v={name:g('name')||[g('first'),g('last')].filter(Boolean).join(' '),phone:g('phone')||g('phone2'),phone2:g('phone')?g('phone2'):'',mail:ms[0]||'',mails:ms.slice(1),
  address:g('address')||parts.join(', '),company:g('company'),abn:g('abn'),bill:g('bill'),note:g('note')};
 const kind=map.kind>=0?yn(g('kind')):null;v.kind=kind===true||kind==null&&!!v.company?'company':'person';
 const known=markers().map(m=>m.name);v.tags=split(g('tags')).filter(x=>known.includes(x)||(left.push('設定にないマーカー「'+x+'」は付けません'),false));
 const f=g('found');if(f){const m=[...media(),...ANSWERS].find(x=>norm(x.name)===norm(f)||x.key===norm(f));if(m)v.found=m.key;else if([NO_ANSWER,DIRECT,NO_FOUND].some(x=>norm(f)===norm(x)))v.found='';else left.push('設定にない広告媒体「'+f+'」は入れません');}
 v.comms={};for(const k of ['remind','yes','chase'])if(yn(g(k))===false)v.comms[k]=false;
 v.archived=yn(g('archived'))===true;
 v.fields={};for(const x of fields){const raw=g('cf:'+x.id);if(!raw)continue;
  const val=x.type==='bool'?(yn(raw)==null?null:yn(raw)?'yes':'no'):x.type==='select'?((x.options||[]).includes(raw)?raw:null):x.type==='number'?(/^-?[0-9]+(\.[0-9]+)?$/.test(raw)?Number(raw):null):raw.slice(0,200);
  if(val==null)left.push('「'+x.name+'」の「'+raw+'」は入れられません');else v.fields[x.id]=val;}
 return {v,left};
}
const abnOk=v=>!v||/^\d{11}$/.test(v.replace(/\s/g,''));
// Each row is judged by the same rule as the 予約フォーム: the same 名前 and one of 電話番号・メール → the same customer.
export function judgeRows(rows,map,all=people()){
 const seen=new Set(),fields=customFields('customer');
 return rows.map(r=>{const {v,left}=readRow(r,map,fields);
  if(!v.name)return {v,kind:'bad',why:'名前がありません'};
  if(!v.phone&&!v.mail)return {v,kind:'bad',why:'電話番号もメールもありません'};
  if(v.mail&&!/^\S+@\S+\.\S+$/.test(v.mail))return {v,kind:'bad',why:'メールの形が違います'};
  if(!abnOk(v.abn))return {v,kind:'bad',why:'ABNは11けたの数字です'};
  const same=sameCustomer({...v,phones:[{value:v.phone2}],mails:v.mails.map(value=>({value}))},all)?.p,keys=[dialKey(v.phone)&&'t'+dialKey(v.phone),norm(v.mail)&&'m'+norm(v.mail)].filter(Boolean).map(k=>norm(v.name)+'\n'+k);
  if(same||keys.some(k=>seen.has(k)))return {v,kind:'same',why:same?same.id+' と同じお客様':'上の行と同じお客様',id:same?.id};
  for(const k of keys)seen.add(k);return {v,kind:'add',why:left.join('\n')};});
}
// Each import is kept as one batch, so it can be taken back at once (Housecall Pro: its support reverses an import,
// https://help.housecallpro.com/en/articles/6797101-how-to-import-export-jobs-and-customers ; Jobber gives no undo).
export const batches=()=>saved.batches||[];
export function addImports(list,file=''){
 const used=new Set([...sampleBookings().map(b=>b.id),...saved.imports.map(r=>r.id)]);let n=500;
 const t=clockMs(NOW),batch=newId('i'),ids=[],idOf=x=>'C-'+String(x).padStart(6,'0');
 for(const v of list){while(used.has(idOf(n)))n++;const id=idOf(n);used.add(id);ids.push(id);
  saved.imports.push({id,name:v.name,phone:v.phone,mail:v.mail,address:v.address,t,batch,...(v.hand?{hand:true}:{})});
  const o=own(id);
  if(v.kind==='company'||v.company||v.abn)o.org={kind:v.kind,company:v.company,abn:v.abn};
  if(v.phone2)o.phones=[{type:'other',value:v.phone2}];
  if(v.mails.length)o.mails=v.mails.map(x=>({type:'other',value:x}));
  if(v.bill)o.bill={address:v.bill};
  if(v.tags.length)o.markers=v.tags;
  if(v.note)o.notes=[{id:newId('n'),t,who:'CSVの取り込み',text:v.note,pin:false}];
  if(v.found!=null)o.found=v.found;
  if(Object.keys(v.comms).length)o.comms=v.comms;
  if(v.archived)o.archived={t};
  if(Object.keys(v.fields).length)o.fields=v.fields;}
 if(!list[0]?.hand)saved.batches=[...batches(),{id:batch,t,file,ids}];
 keep();return ids;
}
// 取り込みの取り消し: the customers of one import go, with what was put on them after (notes, tags). One merged with another
// customer, or with bookings of their own, stays (it is in use); the reply says how many.
export function undoImport(batch){
 const x=batches().find(y=>y.id===batch);if(!x)return {gone:0,kept:0};
 const busyIds=new Set([...saved.merges.flatMap(m=>[m.from,m.into]),...sampleBookings().map(b=>into(b.id))]),busy=id=>busyIds.has(id)||oldHolds(id);
 const there=new Set(saved.imports.map(r=>r.id)),go=new Set(x.ids.filter(id=>!busy(id)&&there.has(id))),kept=x.ids.filter(id=>busy(id));
 saved.imports=saved.imports.filter(r=>!go.has(r.id));for(const id of go)delete saved.people[id];
 saved.apart=saved.apart.filter(k=>!k.split('|').some(id=>go.has(id)));
 x.undone={t:clockMs(NOW),n:go.size};keep();return {gone:go.size,kept:kept.length};
}
export const SAMPLE_CSV='名前,会社名,電話番号,メール,住所,マーカー,メモ,広告媒体\n'+
 'Emma Wilson,,+61 2 5550 0124,emma.wilson@example.com,"24 Crown Street, Surry Hills, NSW 2010",定期,"門の暗証番号は事務所に保管",チラシ（ポスティング）\n'+
 'Liam Smith,,+61 4 5550 7788,l.smith.home@example.com,"17 Ocean Street, Bondi, NSW 2026",,,\n'+
 'Mark White,,+61 2 5550 0118,mark.white@example.com,"3 Darling Street, Balmain, NSW 2041",,,\n'+
 'Sarah Nguyen,Harbour Property Management,+61 2 5550 0451,"sarah.nguyen@example.com,accounts@harbourpm.example.com","9 Church Street, Parramatta, NSW 2150","定期,大口",管理会社の物件。鍵は管理会社で受け取る,Google広告\n'+
 'Daniel Lee,,+61 2 5550 0452,,"55 Victoria Road, Rozelle, NSW 2039",要注意,,\n'+
 ',,+61 2 5550 0453,no.name@example.com,,,,\n';

// ---- 取引明細書（Jobber の Client statements, https://help.getjobber.com/en/articles/client-billing-history/） ----
// The customer's money in one list, oldest first: Date, Description, 請求 (Jobber's Amount), 受け取り (Payment), チップ (Tip,
// never in the balance) and 残り (Balance: the account after the row). Jobber's three periods: the client's lifetime, since the
// last zero balance, or from a day picked (what came before is one 繰越 row).
// A booking is on it once money is asked for it: a paper (invoice, receipt, month bill), money received or given back, the work
// done, or a cancellation fee. Its 請求 is 予約一覧's billedOf: the whole price (or the fee once cancelled) once a bill asks
// for it, before that only what was received for it (Jobber counts issued invoices only), so the 残り of every booking is
// 予約一覧's owedOf, the customer's 未払い; money held over it (a deposit of a booking cancelled, paid twice) shows as a minus.
// What the rows do not explain (a refund that lowered the price after the work: the 調整書) is one row of its own.
// A write-off (貸し倒れ) and an invoice taken away (請求書が無効) close what was left, as Jobber's bad debt leaves the balance.
export const STATEMENT_PERIODS=[['all','これまでのすべて'],['zero','最後に全額の支払いが済んだ後から'],['from','始める日を選ぶ']];
const BILLED=['invoice','receipt','month'];
const onStatement=b=>b.status==='done'||(b.status==='cancelled'&&(b.fee||0)>0.004)||(b.pays||[]).length>0||(b.refunds||[]).length>0||BILLED.some(k=>b.docs?.[k]);
const dayOf=t=>companyDay(t).replaceAll('-','/');
const noOf=d=>d?.page?.no||'';
// The paper the booking was asked with, as the customer got it.
function billText(b,bills,part){
 if(b.status==='cancelled')return 'キャンセル料';
 if(b.docs?.invoice)return '請求書 '+noOf(b.docs.invoice);
 if(b.docs?.month)return '請求書（1か月分） '+noOf(b.docs.month);
 if(b.docs?.receipt)return '領収書 '+noOf(b.docs.receipt);
 const rc=bills.find(x=>x.visits.includes(b.no))?.rc;if(rc)return '領収書（1か月分） '+noOf(rc);
 return part?'ご予約の代金（作業の前に受け取った分）':'ご予約の代金';
}
// The invoice made void of a paper that has none now, and the day its bill was made (the first one, when it was made again; a
// receipt is dated with the payment it is of).
const voidOf=(b,s)=>(b.prev||[]).filter(p=>p.k==='invoice'&&p.end?.how==='void'&&(p.base?.t??-Infinity)===(s.since??-Infinity)).at(-1);
const paperDay=(b,s,p)=>{const same=(b.prev||[]).filter(x=>x.k==='invoice'&&(x.base?.t??-Infinity)===(s.since??-Infinity)).map(x=>x.t),inv=(p.k||s.k)==='receipt'?same:[...same,p.t];return inv.length?Math.min(...inv):s.pays.length?Math.min(p.t,...s.pays.map(x=>gotAt(x.p))):p.t;};
// The adjustment notes of a booking, one row each, with the number and the amount of the paper.
const notesOf=b=>(b.adjusts||[]).filter(a=>a.kind!=='undo'),noteText=a=>'調整書 '+noOf(a)+'（減額）';
// Those that lowered the bill by a refund (papersOf's low): a note for a price made smaller is in the price already.
const lowNotes=b=>{const back=papersOf(b).flatMap(s=>s.refunds).filter(x=>x.low>0.004);return notesOf(b).filter(a=>back.some(x=>x.r.paper==='adjust@'+a.n||Math.abs(x.low-a.sum)<0.005&&Math.abs(x.r.t-a.t)<=12e4));};
const ORDER={bill:0,pay:1,tip:2,refund:3,adjust:4,bad:5};
export function statementOf(p,{mode='all',from=''}={}){
 keepPapers();
 const series=new Set(p.list.map(b=>b.series).filter(Boolean)),bills=monthBills().filter(x=>series.has(x.series)),rows=[];
 // 全額前払い・1か月ごと: the month is one bill, paid as one. It stands as one row and its payments as they came, so its visits leave
 // out their shares of both (monthOn).
 const ahead=bills.filter(x=>x.ahead),monthOn=b=>ahead.find(x=>x.visits.includes(b.no)),shares=new Map(),list=p.list.filter(b=>onStatement(b)||monthOn(b));
 for(const b of list){
  const m=monthOn(b),ofMonth=x=>!!m&&x.label===m.label;
  const pays=b.pays||[],refunds=b.refunds||[],full=b.status==='cancelled'?b.fee||0:amount(b),charge=billedOf(b);
  // Dated as Jobber dates an invoice: the day the bill was made (the first one, when it was made again). A receipt is made
  // when the money comes (it is the tax invoice of a payment), so it is dated with that payment. Else the work or the cancel.
  const at=xs=>{const v=xs.filter(Boolean);return v.length?Math.min(...v):null;};
  const start=at([b.docs?.invoice?.t,b.docs?.month?.t,...(b.prev||[]).filter(x=>x.k==='invoice'||x.k.startsWith('month@')).map(x=>x.t)])??at([b.docs?.receipt?.t,...(b.prev||[]).map(x=>x.t),...pays.map(gotAt)])
   ??at([b.status==='done'&&b.at?+new Date(b.at):null,b.status==='cancelled'?b.cancelAt:null])??b.got;
  // A paper made for what was added is a row of its own, as each invoice is (papersOf: their sums make the price).
  const papers=b.status==='cancelled'||charge<full-0.004?[]:papersOf(b),several=papers.length>1;
  const inBill=m&&b.status!=='cancelled'?papersOf(b)[0]:null;
  if(m)shares.set(b,{m,sum:inBill?.month?inBill.sum:0,got:round2(pays.filter(ofMonth).reduce((n,x)=>n+x.sum,0))});
  if(several)for(const s of papers){if(s.month&&m)continue;const p=s.made||voidOf(b,s);
   if(s.sum>0.004)rows.push({t:s.month?start:p?paperDay(b,s,p):s.since??start,b,kind:'bill',text:s.month?billText({...b,docs:{month:b.docs?.month}},bills):p?(p.k==='receipt'||s.k==='receipt'?'領収書 ':'請求書 ')+noOf(p):'ご予約の代金',bill:s.sum});}
  else if(charge>0.004&&!inBill?.month)rows.push({t:start,b,kind:'bill',text:billText(b,bills,charge<full-0.004),bill:charge});
  // Paid with its month, then given back before the work: the month's bill is lowered by it until the work is billed (billedOf).
  if(m&&inBill?.month&&charge<full-0.004){const less=round2(shares.get(b).got-charge);if(less>0.004)rows.push({t:refunds.at(-1)?.t??start,b,kind:'adjust',text:'金額の調整',bill:-less});}
  for(const x of pays)if(!ofMonth(x))rows.push({t:gotAt(x),b,kind:'pay',text:'お支払い：'+(x.how||x.label||'—'),pay:x.sum});
  for(const r of refunds)rows.push({t:r.t,b,kind:'refund',text:r.label&&r.label!=='返金'?'返金：'+r.label:'返金',pay:-r.sum});
  const closed=[...(b.bad?[{t:b.bad.t,text:'お支払いを確認できなかった分',sum:b.bad.sum}]:[]),...(b.voided?[{t:b.voided.t,text:'請求書を取り消した分',sum:b.voided.sum}]:[])];
  for(const c of closed)rows.push({t:c.t,b,kind:'bad',text:c.text,bill:-c.sum});
  const own=round2(charge-pays.reduce((n,x)=>n+x.sum,0)+refunds.reduce((n,x)=>n+x.sum,0)-closed.reduce((n,x)=>n+x.sum,0));
  const diff=round2(left(b)-full+charge-closed.reduce((n,x)=>n+x.sum,0)-own);
  if(Math.abs(diff)>0.004){const rest=round2(diff+lowNotes(b).reduce((n,a)=>{rows.push({t:a.t,b,kind:'adjust',text:noteText(a),bill:-a.sum});return n+a.sum;},0));
   if(Math.abs(rest)>0.004)rows.push({t:refunds.at(-1)?.t??start,b,kind:'adjust',text:'金額の調整',bill:rest});}
 }
 for(const x of ahead){
  const all=p.list.filter(y=>y.series===x.series),b=all.find(y=>x.visits.includes(y.no))||all.at(-1),got=x.got.reduce((n,y)=>n+y.sum,0);
  rows.push({t:x.t,b,kind:'bill',text:x.rc?'領収書（1か月分） '+noOf(x.rc):'1か月分のお支払い（'+Number(x.month.slice(5))+'月分）',bill:x.sum});
  for(const y of x.got)rows.push({t:gotAt(y),b,kind:'pay',text:'お支払い：'+(y.how||'—'),pay:y.sum});
  // What the month no longer asks for: the visits taken off (cancelled, or not made once the 定期 ended), given back or not yet.
  let off=0;const cut=(t,on,text,v)=>{if(Math.abs(v)>0.004){rows.push({t,b:on,kind:'adjust',text,bill:-v});off=round2(off+v);}};
  for(const r of x.refunds){const on=all.find(y=>y.no===r.on),a=r.paper?.startsWith('adjust@')?(on?.adjusts||[]).find(a=>'adjust@'+a.n===r.paper):null;cut(r.t,on||b,a?noteText(a):'行わない予約の分',r.sum);}
  const mine=[...shares].filter(([,y])=>y.m===x);
  for(const [y,z] of mine){const gone=y.status==='cancelled',over=gone?z.got:round2(z.got-z.sum);if(!(over>0.004))continue;
   const notes=notesOf(y).filter(a=>!x.refunds.some(r=>r.on===y.no&&r.paper==='adjust@'+a.n));for(const a of notes)cut(a.t,y,noteText(a),a.sum);
   cut(gone?y.cancelAt??x.t:(y.refunds||[]).at(-1)?.t??x.t,y,gone?'取り消した予約の分':'金額の調整',round2(over-notes.reduce((n,a)=>n+a.sum,0)));}
  cut(x.endedAt??x.t,b,'行わない予約の分',x.unused);
  // The month then stands at what 未払い says of it (予約一覧's aheadOwed and its visits' own).
  const owe=all.flatMap(aheadOwed).filter(y=>y.k===x.month).reduce((n,y)=>n+y.sum,0),back=x.refunds.reduce((n,r)=>n+r.sum,0);
  const gap=round2(owe-x.unused+mine.reduce((n,[,z])=>n+z.sum-z.got,0)-(x.sum-got-off+back));
  if(Math.abs(gap)>0.004)rows.push({t:x.endedAt??Math.max(x.t,...x.got.map(gotAt)),b,kind:'adjust',text:'金額の調整',bill:gap});
 }
 for(const x of allTips())if(list.includes(x.b)&&!tipOwn(x))rows.push({t:x.t,b:x.b,kind:'tip',text:'チップ：'+(x.how||'—'),tip:x.sum});
 // The 定期's refunds kept on its month bills (money paid ahead for dates that were not visited).
 for(const x of bills)for(const r of x.refunds||[])rows.push({t:r.t,b:p.list.filter(y=>y.series===x.series).at(-1),kind:'refund',text:'返金：定期',pay:-r.sum});
 for(const x of oldBills())if(x.who===p.id)rows.push({t:x.t?+new Date(x.t+'T12:00'):x.at,b:null,kind:'bill',text:'以前のご請求の残り'+(x.no?' '+x.no:''),bill:x.sum},...x.pays.map(p=>({t:p.gotOn??p.t,b:null,kind:'pay',text:'お支払い：'+p.how,pay:p.sum})));
 rows.sort((x,y)=>x.t-y.t||ORDER[x.kind]-ORDER[y.kind]);
 let run=0;for(const r of rows){run=round2(run+(r.bill||0)-(r.pay||0));r.balance=run;}
 let first=0;
 if(mode==='zero'){for(let i=rows.length-2;i>=0;i--)if(Math.abs(rows[i].balance)<0.005){first=i+1;break;}}
 else if(mode==='from'&&from){first=rows.findIndex(r=>companyDay(r.t)>=from);if(first<0)first=rows.length;}
 const shown=rows.slice(first),opening=first?rows[first-1].balance:0,sum=k=>round2(shown.reduce((n,r)=>n+(r[k]||0),0));
 const fromDay=mode==='from'&&from?from.replaceAll('-','/'):shown[0]?dayOf(shown[0].t):'';
 return {mode,from,rows:shown,opening,fromDay,toDay:dayOf(clockMs(NOW)),billed:sum('bill'),paid:sum('pay'),tips:sum('tip'),balance:round2(opening+sum('bill')-sum('pay'))};
}

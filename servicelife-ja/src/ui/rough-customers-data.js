import {sampleBookings,monthBills,owedBack,owedOf,billedOf,amount,taken,left,marksOf,allTips,tipOwn,keepPapers,NOW} from './rough-bookings-view.js';
import {companyDay} from './rough-settings-view.js';
import {quoteMarker} from './rough-settings-extra.js';
import {mediumName} from './rough-ads.js';

// The customers of 顧客名簿 (叩き台), worked out from the bookings each time (仕様：共通条件「顧客の見分け方」).
// A customer is the bookings with the same 顧客ID; nothing of a booking is copied or overwritten here.
// What belongs to the customer itself is kept in this browser tab only: contact edits (a new row each,
// the old ones stay), tags, notes, MSG drafts, merges (and their undo), CSV imports and deletes.
import {STORE,readStore,intoOf} from './rough-customers-gone.js';
export {STORE};
const blankStore=()=>({v:2,people:{},merges:[],imports:[],apart:[]});
let saved=readStore()||blankStore();
export const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(saved));}catch{/* kept until reload */}};
export const own=id=>saved.people[id]||(saved.people[id]={});
// 「見本を最初に戻す」: 顧客名簿's own button starts 顧客名簿 again, nothing else; 予約一覧's calls this too and then tells the other
// parts of the sample (rough-sample-reset).
export const resetStore=()=>{saved=blankStore();try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}};
export const round2=n=>Math.round(n*100)/100;
export const norm=s=>(s||'').toLowerCase().replace(/\s+/g,' ').trim();
export const digits=s=>(s||'').replace(/[^0-9]/g,'');

// 支払い済みの利用: the work is done and paid. A quote only, a cancelled booking and work not yet paid do not count.
export const isUse=b=>b.status==='done'&&b.paid;
// 地域: the suburb and state of an address ("Surry Hills, NSW").
export const placeOf=a=>{const p=(a||'').split(',').map(s=>s.trim());return p.length>2?p[1]+', '+p[2].split(' ')[0]:'';};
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
 return [...(imp?[{t:imp.t,name:imp.name,phone:imp.phone,mail:imp.mail,from:'csv'}]:[]),
  ...list.map(b=>({t:b.got,name:b.name,phone:b.phone,mail:b.mail,from:b.no})),...(o.edits||[]).map(e=>({...e,from:e.from||'edit'}))].sort((x,y)=>x.t-y.t);
}
// 住所 (Jobber の Properties): every address of the bookings, with what it was to the customer.
// 旧住所・新住所 only come from a booking that moved the customer (搬出元 → 搬入先); the server decides nothing else.
function placesOf(list,home,imp){
 const map=new Map(),add=(a,kind,b)=>{if(!a)return;const x=map.get(a)||{a,kinds:new Set(),n:new Set(),last:b};x.kinds.add(kind);if(b.no)x.n.add(b.no);if(b.no&&(!x.last.no||b.got>=x.last.got))x.last=b;map.set(a,x);};
 if(imp?.address)add(imp.address,'home',{no:'',got:imp.t});
 for(const b of list){add(homeOf(b),'home',b);if(b.address!==homeOf(b))add(b.address,'site',b);if(b.to){add(b.address,'old',b);add(b.to,'new',b);}}
 return [...map.values()].map(x=>({a:x.a,n:x.n.size,last:x.last,kind:x.a===home?'now':x.kinds.has('new')?'new':x.kinds.has('old')?'old':x.kinds.has('home')?'home':'site'}))
  .sort((x,y)=>['now','new','old','home','site'].indexOf(x.kind)-['now','new','old','home','site'].indexOf(y.kind)||y.last.got-x.last.got);
}
// 主な決済方法: the way the customer paid most often (the newest wins a tie). The words are 予約一覧's.
function mainPay(list){
 const n=new Map();for(const b of list)for(const p of b.pays||[])if(p.how)n.set(p.how,{c:(n.get(p.how)?.c||0)+1,t:Math.max(p.t,n.get(p.how)?.t||0)});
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
function person(id,list,o,imp){
 const last=list.at(-1),uses=list.filter(isUse).sort((x,y)=>x.at.localeCompare(y.at));
 const contacts=contactsOf(list,o,imp),now=contacts.at(-1);
 const fromBookings=[...new Set(list.flatMap(marksOf))],auto=quoteMarker();
 const marks=o.markers?[...(auto&&fromBookings.includes(auto)?[auto]:[]),...o.markers]:fromBookings;
 const home=last?homeOf(last):imp?.address||'';
 const paid=list.flatMap(b=>(b.pays||[]).map(p=>({b,t:p.t,kind:'pay',text:p.label+'・'+(p.how||'—'),sum:p.sum})));
 // The 定期's refunds (money taken in advance for visits that did not happen) are kept on its month bills, not on a booking.
 const ss=new Set(list.map(b=>b.series).filter(Boolean)),monthBack=monthBills().filter(x=>ss.has(x.series)).flatMap(x=>(x.refunds||[]).map(r=>({...r,b:list.filter(y=>y.series===x.series).at(-1)})));
 const back=[...list.flatMap(b=>(b.refunds||[]).map(r=>({b,t:r.t,kind:'refund',text:r.label||'返金',sum:-r.sum}))),
  ...monthBack.map(r=>({b:r.b,t:r.t,kind:'refund',text:'定期の返金',sum:-r.sum}))];
 // Back from the archive when a new booking comes (Jobber: new work unarchives the client), or when a merge
 // brings bookings that are still going; kept as it is after that, as in Jobber.
 if(o.archived&&list.some(b=>b.got>o.archived.t||isOpen(b))){delete own(id).archived;delete o.archived;keep();}
 return {id,list,last,imported:!!imp,contacts,archived:o.archived||null,
  name:now.name,phone:now.phone,mail:now.mail,home,place:placeOf(home),places:placesOf(list,home,imp),
  // ステータス: 利用あり once there is a paid use; until then what the latest booking had. A CSV row is an
  // existing customer of the vendor, so it starts as 利用あり (仕様：取り込んだ人は既存のお客様とし、NEWは付けない).
  flag:uses.length||imp?'used':last.flag,marks,
  count:uses.length,total:round2(uses.reduce((n,b)=>n+taken(b)-(b.refunded||0),0)),
  refunded:round2(list.reduce((n,b)=>n+(b.refunded||0),0)+monthBack.reduce((n,r)=>n+r.sum,0)),
  // 返すお金: what is still to give back (予約一覧's owedBack: paid more than the final amount, or a cancelled booking's refund).
  back:round2(list.reduce((n,b)=>n+owedBack(b),0)),
  // 未払い (Jobber: current balance): 予約一覧's owedOf, what the bills sent still ask for (the same as the 取引明細書's 残り).
  owed:round2(list.reduce((n,b)=>n+owedOf(b),0)),
  first:uses[0]?.at||null,latest:uses.at(-1)?.at||null,useDays:uses.map(b=>b.at),next:nextOf(list),
  since:list[0]?.got??imp.t,found:list[0]?mediumName(list[0].via):'CSVの取り込み',
  pay:mainPay(list),pays:[...new Set(list.flatMap(b=>(b.pays||[]).map(p=>p.how).filter(Boolean)))],
  quoteSent:list.some(b=>(b.mails||[]).some(m=>m.files?.includes('quote'))),
  money:[...paid,...back].sort((x,y)=>y.t-x.t),kpi:kpiOf(list,uses),
  notes:o.notes||[],msgs:o.msgs||[],statements:o.statements||[]};
}
// Everyone on the list: the bookings by 顧客ID (merged IDs follow the one kept) and the CSV rows.
export function people(){
 const by=new Map();
 for(const b of sampleBookings()){const id=into(b.id);if(!by.has(id))by.set(id,[]);by.get(id).push(b);}
 for(const r of saved.imports){const id=into(r.id);if(!by.has(id))by.set(id,[]);}
 return [...by].filter(([id])=>!saved.people[id]?.removed).map(([id,list])=>{
  // The kept customer also carries what was kept for the merged ones (notes, tags, edits, MSG).
  const ids=[id,...saved.merges.filter(m=>into(m.from)===id).map(m=>m.from)],os=ids.map(x=>saved.people[x]||{});
  const o={...os[0],edits:os.flatMap(x=>x.edits||[]),notes:os.flatMap(x=>x.notes||[]),msgs:os.flatMap(x=>x.msgs||[]),statements:os.flatMap(x=>x.statements||[]),
   markers:os.some(x=>x.markers)?[...new Set(os.flatMap(x=>x.markers||[]))]:undefined};
  const imp=saved.imports.find(r=>ids.includes(r.id));
  return person(id,list.sort((x,y)=>x.got-y.got),o,imp);
 });
}
export const findPerson=id=>people().find(p=>p.id===into(id));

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
export function archive(id){own(id).archived={t:Math.max(NOW,Date.now())};keep();}
export function unarchive(id){delete own(id).archived;keep();}
export function remove(id){own(id).removed={t:Math.max(NOW,Date.now())};keep();}

// ---- 確認事項：似たお客様 ----
// The server never joins two customers by itself unless 名前 and one of 電話番号・メール・識別番号 match
// (仕様：共通条件). 管理者 see the pairs that are only alike, by the conditions agreed on 2026-12-03
// (仕様：顧客名簿「NEW・確認事項・統合」): the same phone under another name, the same mail under another
// name, or the same name at the same address. The same name alone is not shown.
// Housecall Pro's 「Manage duplicates」 lists such candidates in the same way.
export const pairKey=(a,b)=>[a,b].sort().join('|');
const addressesOf=p=>new Set(p.places.map(x=>norm(x.a)));
// Every phone and mail the customer ever gave counts, not only the newest (共通条件のAI案「古い方でも新しい方でも見つかる」).
const phonesOf=p=>new Set(p.contacts.map(c=>digits(c.phone)).filter(Boolean)),mailsOf=p=>new Set(p.contacts.map(c=>norm(c.mail)).filter(Boolean));
const meet=(x,y)=>[...x].some(v=>y.has(v));
export function reviewPairs(all=people()){
 const out=[];
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const a=all[i],b=all[j],why=[],sameName=norm(a.name)===norm(b.name);
  if(!sameName&&meet(phonesOf(a),phonesOf(b)))why.push('電話番号が同じで、名前が違います');
  if(!sameName&&meet(mailsOf(a),mailsOf(b)))why.push('メールが同じで、名前が違います');
  if(sameName&&meet(addressesOf(a),addressesOf(b)))why.push('名前と住所が同じです');
  if(why.length&&!saved.apart.includes(pairKey(a.id,b.id))){const [keep,drop]=a.since<=b.since?[a,b]:[b,a];out.push({keep,drop,why});}
 }
 return out;
}
export function setApart(a,b){saved.apart.push(pairKey(a,b));keep();}
// The one registered first keeps its 顧客ID (ServiceTitan・Jobber: you choose the one to keep; here the older one).
// As in Jobber, the kept customer's name・phone・mail stay the current ones; the merged one's go into the history.
export function merge(keepId,dropId){
 const k=findPerson(keepId),c=k.contacts.at(-1),t=Math.max(NOW,Date.now(),...findPerson(dropId).contacts.map(x=>x.t+1000),c.t+1000);
 const m={from:dropId,into:keepId,t};saved.merges.push(m);
 const o=own(keepId);o.edits=[...(o.edits||[]),{t,name:c.name,phone:c.phone,mail:c.mail,from:'merge'}];keep();return m;
}
export function unmerge(m){saved.merges=saved.merges.filter(x=>!(x.from===m.from&&x.into===m.into));const o=own(m.into);o.edits=(o.edits||[]).filter(e=>!(e.from==='merge'&&e.t===m.t));keep();}

// ---- CSVの取り込み（Jobber「Import clients」・Housecall Pro「Import」と同じく、列を合わせて見てから取り込む） ----
export const CSV_FIELDS=[['name','名前',['名前','氏名','お名前','name','full name','client name','customer name']],['phone','電話番号',['電話番号','電話','phone','phone number','mobile']],
 ['mail','メール',['メール','メールアドレス','email','e-mail','email address']],['address','住所',['住所','address','street address','billing address']]];
export function parseCsv(text){
 const rows=[];let row=[],cell='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;continue;}
  if(c==='"')q=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell);rows.push(row);}
 return rows.filter(r=>r.some(x=>x.trim()));
}
export const guessColumn=(heads,words)=>heads.findIndex(h=>words.includes(norm(h)));
// Each row is judged by the same rule as the 予約フォーム: the same 名前 and one of 電話番号・メール → the same customer.
export function judgeRows(rows,map,all=people()){
 const seen=[];
 return rows.map(r=>{const v=Object.fromEntries(CSV_FIELDS.map(([k])=>[k,(map[k]>=0?r[map[k]]:'')?.trim()||'']));
  if(!v.name)return {v,kind:'bad',why:'名前がありません'};
  if(!v.phone&&!v.mail)return {v,kind:'bad',why:'電話番号もメールもありません'};
  const same=[...all,...seen].find(p=>norm(p.name)===norm(v.name)&&((digits(v.phone)&&digits(p.phone)===digits(v.phone))||(norm(v.mail)&&norm(p.mail)===norm(v.mail))));
  if(same)return {v,kind:'same',why:same.id?same.id+' と同じお客様':'上の行と同じお客様',id:same.id};
  seen.push(v);return {v,kind:'add'};});
}
export function addImports(list){
 const used=new Set([...sampleBookings().map(b=>b.id),...saved.imports.map(r=>r.id)]);let n=500;
 const t=Math.max(NOW,Date.now());
 for(const v of list){while(used.has('C-000'+n))n++;const id='C-000'+n;used.add(id);saved.imports.push({id,...v,t});}
 keep();
}
export const SAMPLE_CSV='名前,電話番号,メール,住所\n'+
 'Emma Wilson,+61 2 5550 0124,emma.wilson@example.com,"24 Crown Street, Surry Hills, NSW 2010"\n'+
 'Liam Smith,+61 4 5550 7788,l.smith.home@example.com,"17 Ocean Street, Bondi, NSW 2026"\n'+
 'Mark White,+61 2 5550 0118,mark.white@example.com,"3 Darling Street, Balmain, NSW 2041"\n'+
 'Sarah Nguyen,+61 2 5550 0451,sarah.nguyen@example.com,"9 Church Street, Parramatta, NSW 2150"\n'+
 'Daniel Lee,+61 2 5550 0452,,"55 Victoria Road, Rozelle, NSW 2039"\n'+
 ',+61 2 5550 0453,no.name@example.com,\n';

// ---- 取引明細書（Jobber の Client statements, https://help.getjobber.com/en/articles/client-billing-history/） ----
// The customer's money in one list, oldest first: Date, Description, 請求 (Jobber's Amount), 受け取り (Payment), チップ (Tip,
// never in the balance) and 残り (Balance: the account after the row). Jobber's three periods: the client's lifetime, since the
// last zero balance, or from a day picked (what came before is one 繰越 row).
// A booking is on it once money is asked for it: a paper (invoice, receipt, month bill), money received or given back, the work
// done, or a cancellation fee. Its 請求 is 予約一覧's billedOf: the whole price (or the fee once cancelled) once a bill asks
// for it, before that only what was received for it (Jobber counts issued invoices only), so the 残り of every booking is
// 予約一覧's owedOf, the customer's 未払い; money held over it (a deposit of a booking cancelled, paid twice) shows as a minus.
// What the rows do not explain (a refund that lowered the price after the work: the 調整書) is one row of its own.
// A write-off (回収不能) and an invoice taken away (請求書なし) close what was left, as Jobber's bad debt leaves the balance.
export const STATEMENT_PERIODS=[['all','これまでのすべて'],['zero','残りが0になってから'],['from','始める日を選ぶ']];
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
const ORDER={bill:0,pay:1,tip:2,refund:3,adjust:4,bad:5};
export function statementOf(p,{mode='all',from=''}={}){
 keepPapers();
 const list=p.list.filter(onStatement),series=new Set(p.list.map(b=>b.series).filter(Boolean)),bills=monthBills().filter(x=>series.has(x.series)),rows=[];
 for(const b of list){
  const pays=b.pays||[],refunds=b.refunds||[],full=b.status==='cancelled'?b.fee||0:amount(b),charge=billedOf(b);
  // Dated as Jobber dates an invoice: the day the bill was made (the first one, when it was made again). A receipt is made
  // when the money comes (it is the tax invoice of a payment), so it is dated with that payment. Else the work or the cancel.
  const at=xs=>{const v=xs.filter(Boolean);return v.length?Math.min(...v):null;};
  const start=at([b.docs?.invoice?.t,b.docs?.month?.t,...(b.prev||[]).filter(x=>x.k==='invoice').map(x=>x.t)])??at([b.docs?.receipt?.t,...(b.prev||[]).map(x=>x.t),...pays.map(x=>x.t)])
   ??at([b.status==='done'&&b.at?+new Date(b.at):null,b.status==='cancelled'?b.cancelAt:null])??b.got;
  if(charge>0.004)rows.push({t:start,b,kind:'bill',text:billText(b,bills,charge<full-0.004),bill:charge});
  for(const x of pays)rows.push({t:x.t,b,kind:'pay',text:'受け取り：'+(x.how||x.label||'—'),pay:x.sum});
  for(const r of refunds)rows.push({t:r.t,b,kind:'refund',text:r.label&&r.label!=='返金'?'返金：'+r.label:'返金',pay:-r.sum});
  const closed=[...(b.bad?[{t:b.bad.t,text:'回収不能として閉じた分',sum:b.bad.sum}]:[]),...(b.voided?[{t:b.voided.t,text:'請求書を取り消した分',sum:b.voided.sum}]:[])];
  for(const c of closed)rows.push({t:c.t,b,kind:'bad',text:c.text,bill:-c.sum});
  const own=round2(charge-pays.reduce((n,x)=>n+x.sum,0)+refunds.reduce((n,x)=>n+x.sum,0)-closed.reduce((n,x)=>n+x.sum,0));
  const diff=round2(left(b)-full+charge-closed.reduce((n,x)=>n+x.sum,0)-own);
  if(Math.abs(diff)>0.004){const a=(b.adjusts||[]).filter(x=>x.kind!=='undo').at(-1);
   rows.push({t:a?.t??refunds.at(-1)?.t??start,b,kind:'adjust',text:a?'調整書 '+(a.page?.no||'')+'（減額）':'金額の調整',bill:diff});}
 }
 for(const x of allTips())if(list.includes(x.b)&&!tipOwn(x))rows.push({t:x.t,b:x.b,kind:'tip',text:'チップ：'+(x.how||'—'),tip:x.sum});
 // The 定期's refunds kept on its month bills (money paid ahead for dates that were not visited).
 for(const x of bills)for(const r of x.refunds||[])rows.push({t:r.t,b:p.list.filter(y=>y.series===x.series).at(-1),kind:'refund',text:'返金：定期',pay:-r.sum});
 rows.sort((x,y)=>x.t-y.t||ORDER[x.kind]-ORDER[y.kind]);
 let run=0;for(const r of rows){run=round2(run+(r.bill||0)-(r.pay||0));r.balance=run;}
 let first=0;
 if(mode==='zero'){for(let i=rows.length-2;i>=0;i--)if(Math.abs(rows[i].balance)<0.005){first=i+1;break;}}
 else if(mode==='from'&&from){first=rows.findIndex(r=>companyDay(r.t)>=from);if(first<0)first=rows.length;}
 const shown=rows.slice(first),opening=first?rows[first-1].balance:0,sum=k=>round2(shown.reduce((n,r)=>n+(r[k]||0),0));
 const fromDay=mode==='from'&&from?from.replaceAll('-','/'):shown[0]?dayOf(shown[0].t):'';
 return {mode,from,rows:shown,opening,fromDay,toDay:dayOf(Math.max(NOW,Date.now())),billed:sum('bill'),paid:sum('pay'),tips:sum('tip'),balance:round2(opening+sum('bill')-sum('pay'))};
}

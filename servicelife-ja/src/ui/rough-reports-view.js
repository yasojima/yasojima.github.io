import {headInfo} from './rough-head.js';
import {PAY} from './rough-bell-kinds.js';
import {round2,gstIn,gstStep,gstParts,csvSum} from './rough-cents.js';
import {dateBox} from './rough-date.js';
import {el,button,icon} from './elements.js';
import {pdfMark} from './rough-files.js';
import {toast,roughDialog,field,clipText,infoTip,confirmPopup,gstIncluded,payTiming,invoiceRule,companyDay,termsDue,companySnapshot} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import {backAt,jobProfit,saleBack,saleGst,papersOf,adjustGst,addedPapers,aheadOwed,cancelToCheck,saleAt,clientId} from './rough-bookings-view.js';
import {sampleBookings,money,NOW,amount,taken,bookingHref,when,statusOf,teamOf,gotAt,owedOf,monthBills,adjustNo,moneyDues,allTips,tipShares,gstShare,docNo,linesOf,STATUS,firstMade} from './rough-bookings-view.js';
import {countryRule} from './rough-country.js';
import {oldDebts,oldPays} from './rough-billing-old.js';
import * as bookings from './rough-bookings-view.js';
import {isAdmin,involves} from './rough-chores.js';
import {flagName} from './rough-settings-extra.js';
import {media,mediumName,sourceOf as sourceNameOf} from './rough-ads.js';
import {adSpend,expenseTotal,expenseGst,expenseHrefOf} from './rough-expenses-view.js';
import {shiftState,STAFF,PAY_HOW,workedBetween,soloStaff,people,formerPeople,goneName,formerOf,nameOf,payOn,costOn,payExtra,leaveIdOn} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {documentLink} from '../core/local-files.js';
import {spanOf,trendAll,pct as trendPct,TREND_TIP,TREND_SPANS,TREND_SPAN} from './rough-attendance.js';
import {lastMonths,GAP,yearNow} from './rough-attendance-year.js';
import {yearPart} from './rough-report-year.js';
import {submitOn,cameShift,datesIn} from './rough-shift-submit.js';
import {AGE_HUE,HEAT,TONE,amounts,pair,heading,box,more,key,row,note,hero,panel,halves,ranks,shares,upLine,upright,steps,trends,diamond,sheet,listBox,inBar,funnel as funnelOf,serviceColor} from './rough-report-parts.js';
import {listFace} from './rough-face.js';
import {payrollPanel} from './rough-payroll.js';
import {switchGroup,stepButtons,periodHeading,markSteps} from './rough-topbar.js';
import {findButton,findCount,findDialog,findWords,findConditions,allTicks} from './rough-find.js';
import {findRows as bookingFinds,FIND_NONE,heldBy,STATUS_PICKS,openMenu} from './rough-bookings-view.js';
import {people as customers} from './rough-customers-data.js';
import {partSwitch} from './rough-part-switch.js';
import {openBeside} from './rough-beside.js';
import {periodTitle} from './rough-period.js';
import {hoursText} from './rough-shift-days.js';
import {ymd as staffDay,punchOf,piecesOf,paidMinutes,PART_KINDS,WORK_KIND,JOB_KIND,shiftOf} from './rough-staff.js';

// Rough of 集計レポート (売上管理), counted from the same bookings as 予約一覧 (no numbers of its own).
// The definitions follow the large field-service products (Jobber, Housecall Pro, ServiceM8; see
// 運用記録/20261210_集計レポートの競合調査/調査結果.md): 売上 is the finished work (not the money in),
// 入金 is the money in, each figure is compared with the period before it, and a figure opens the
// bookings behind it.
const DAY=864e5;
// The day in the company's time zone (設定 › 会社情報), so a period ends where the business's day ends, whatever the browser's.
const ymd=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}/.test(t)?t.slice(0,10):companyDay(+new Date(t));
// Calendar arithmetic on those days ('YYYY-MM-DD'), the same in every browser's time zone: cal(y, month 0–11, day) with
// overflow (cal(2026,12,1) is 2027-01-01), and the parts of a day [y, month 0–11, day].
const cal=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
const partsOf=s=>{const [y,m,d]=s.split('-').map(Number);return [y,m-1,d];};
// The last moment of a company day, for a line dated on it (what comes that day counts before it).
function endOn(day){let t=Date.parse(day+'T12:00:00Z');for(let i=0;i<3&&ymd(t)!==day;i++)t+=(ymd(t)<day?12:-12)*36e5;
 for(let h=36e5;h>=6e4;h=h===36e5?6e4:0)while(ymd(t+h)===day)t+=h;return t+59999;}
const slash=t=>ymd(t).replaceAll('-','/');
// A date in a table: 顧客名簿's cell (rough-customers-parts.js dayCell: the year, then month and day in two-digit slots, one digit in
// the middle). Its own copy here, as importing that file from this one starts the files in an order that stops them.
const dayT=t=>{const [y,m,d]=slash(t).split('/').map(Number),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':y+'/'+m+'/'+d},y+'/',n(m),'/',n(d));};
export const inRange=(t,from,to)=>{if(t==null)return false;const d=ymd(t);return d>=from&&d<=to;};
export const sum=(list,f)=>round2(list.reduce((n,x)=>n+(f(x)||0),0));
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const pctText=v=>v==null?'—':v+'%';
const count=n=>(Number.isInteger(n)?n:Math.round(n*10)/10)+'件';
const quoteOn=()=>vendorSetting('quote')==='on';
const askRateName=()=>quoteOn()?'受付から見積もり・予約に進んだ割合':'受付から予約に進んだ割合';
const recurringOn=()=>vendorSetting('recurring')==='on';

// --- What each booking says, read from its own record ---
// A later visit of a 定期 is made by the server from the first request: it is not a new request or a
// new booking, only another visit of the same one.
const laterVisit=b=>!!b.series&&(b.n||0)>1;
// キャンセル of a period: the bookings cancelled in it, by the day they were cancelled. A later visit of a 定期 left out (この回をスキップ is a
// rest, not the customer's cancellation). One count for 概要, スキマくんAI and the reports by mail.
const cancelsIn=(from,to,list=sampleBookings())=>list.filter(b=>b.status==='cancelled'&&!laterVisit(b)&&inRange(b.cancelAt,from,to)).sort((x,y)=>x.cancelAt-y.cancelAt);
const firstMail=(b,ok)=>{const t=(b.mails||[]).filter(ok).map(m=>m.t);return t.length?Math.min(...t):null;};
export const quoteSent=b=>b.quote!=null?firstMail(b,m=>(m.files||[]).includes('quote')):null;
// 予約の確定: the date was fixed (and, where money is taken first, paid). A cancelled booking counts
// from the time it had been fixed.
export const bookedAt=b=>{const fixed=firstMail(b,m=>m.type==='booking-fixed');return b.status==='cancelled'?fixed:['fixed','done'].includes(statusOf(b))?(fixed??b.got):null;};
export const isDone=b=>b.status==='done'&&!!b.at;
// The name of a booking's price, as its page has it (rough-bookings-view.js totalWord): 合計, with （GST込み） when the business has GST.
const totalWord=()=>'合計'+(gstIncluded()?'（GST込み）':'');
// The day a sale counts is 予約一覧's saleAt.
export {saleAt};
export const saleDay=b=>ymd(saleAt(b));
const saleTime=b=>{const t=saleAt(b);return typeof t==='string'?Date.parse(t):t;};
// Before tax (1-1 of the 2026-12-12 check against the large products): a business that has applied for GST counts its sales,
// expenses and profit without the GST, which is the ATO's money (Jobber: Revenue is invoiced before tax,
// https://help.getjobber.com/es/articles/insights-dashboard/ , and Job costing takes the pre-tax price,
// https://help.getjobber.com/hc/en-us/articles/14343244961175-Job-Costing ; Housecall Pro leaves tax out too). The GST of an
// amount is the GST its papers show (gstOfShare with the booking's taxable share). Not applied: the amounts as they are.
const exOf=(v,share=1)=>gstIncluded()?round2(v-gstOfShare(round2(v),share)):round2(v);
// The booking's price, before tax: also of a cancelled one, whose own GST (saleGst) is that of its fee.
const priceOf=b=>b.status==='cancelled'?exOf(amount(b),gstShare(b)):round2(amount(b)-(gstIncluded()?saleGst(b,false):0));
// 売上 of one finished booking: its 合計 less what was given back, before tax when the business has applied for GST.
export const earned=b=>round2(amount(b)-saleBack(b)-(gstIncluded()?saleGst(b):0));
// What a cancelled booking keeps is a sale too (1-5): the cancellation fee decided (not when its invoice was made void).
// Money still to give back is not a sale. It counts on the day it is known: the cancellation, or the day a customer's cancel
// was checked (キャンセルを確定); nothing before that check. All of
// it is taxable, as the fee invoice. A fee closed as 貸し倒れ stays a sale (Jobber: bad debt does not lower revenue).
const keptOf=b=>b.status!=='cancelled'||b.voided||cancelToCheck(b)?0:b.fee||0;
const keptAt=b=>b.cancelBy==='customer'&&b.checked>b.cancelAt?b.checked:b.cancelAt;
const keptNet=b=>exOf(keptOf(b),1);
// 決済の手数料 (1-2): each payment can carry the payment company's fee (fee: dollars, GST included), the payout it was paid out
// in (payoutId) and that payout's day (payoutDate), as Jobber's Transactions (Fee, Payout #) and Payouts (Gross, Fees, Net)
// show them (https://help.getjobber.com/hc/en-us/articles/115009611927-Jobber-Payments-Reports ). A payment without them
// (cash, a sample before the payment company) has no fee. The fee is a cost of the business: it lowers the profit (before
// tax for a business with GST, whose GST on the fee is claimed with 仕入れのGST).
const feeOf=p=>Math.max(0,Number(p?.fee)||0);
// 未収金 (未払い): 予約一覧's owedOf, the same number as 顧客名簿's 未払い and 取引明細書: what the bills sent still ask for
// (Jobber's client balance: issued invoices only). 貸し倒れ (Jobber's Bad debt) leaves it and is listed on its own.
const owed=b=>b.old?b.sum:owedOf(b),dueOf=b=>b.old?b.due:bookings.dueOf(b);
const owing=list=>list.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x));
// 未払い（未収金）today, for 概要, the reports by mail and スキマくんAI: {n, sum, list:[{no, name, sum, due ('YYYY-MM-DD'|null), b}]},
// the largest first.
export function owedNow(){
 const list=owing([...sampleBookings(),...oldDebts()]).map(b=>{const d=dueOf(b);return {no:b.no,name:b.name,sum:owed(b),due:d?ymd(d):null,b};});
 return {n:list.length,sum:sum(list,x=>x.sum),list};
}
// お金の期日, now. Jobber's 「Overdue invoices」 counts only invoices sent, the day after the due day
// (https://help.getjobber.com/en/articles/invoices-list-page-and-key-metrics/ ), so 請求書の期日切れ is the 請求書 tab's own rows
// (invoiceRows, status 'late'): the 日報, the dashboard, the 請求書 tab and スキマくんAI say the same. The payment asked before
// the work (一部入金・全額前払いの決済リンク; Jobber's deposit request, Housecall Pro's payment past due) is not an invoice: it is
// counted apart, from 予約一覧's moneyDues (kind 決済), as 支払いの期日. → {all, late, soon, payLate, paySoon}, each item
// {b, kind ('請求書'|'支払い'), no (the bill's number), sum, due (ms), late, soon (within a day, or due today)}.
export function duesNow(){
 const bills=invoiceRows().filter(r=>(r.status==='late'||r.status==='awaiting')&&r.due!=null&&r.balance>0.004)
  .map(r=>({b:r.b,kind:'請求書',no:r.no,sum:r.balance,due:+r.due,late:r.status==='late',soon:r.status==='awaiting'&&+r.due-NOW<=864e5}));
 bills.push(...oldDebts().filter(b=>b.due!=null).map(b=>{const late=dayNo(NOW)>dayNo(b.due);return {b,kind:'請求書',no:b.bill,sum:b.sum,due:b.due,late,soon:!late&&b.due-NOW<=864e5};}));
 const pays=moneyDues().filter(d=>d.kind==='決済').map(d=>({...d,kind:'支払い',no:d.b.no}));
 return {all:[...bills,...pays].sort((p,q)=>p.due-q.due),late:bills.filter(x=>x.late),soon:bills.filter(x=>x.soon),payLate:pays.filter(x=>x.late),paySoon:pays.filter(x=>x.soon)};
}
const dueWords=(late,soon)=>late.length||soon.length?(late.length?'期日切れ '+late.length+'件・'+money(sum(late,x=>x.sum)):'')+(late.length&&soon.length?'、':'')+(soon.length?'1日以内 '+soon.length+'件':''):'なし';
// --- 請求書 (1-8): one row per bill sent, as Jobber's invoices list and Invoices report
// (https://help.getjobber.com/en/articles/invoices-list-page-and-key-metrics/ , https://help.getjobber.com/en/articles/invoices-report/ ):
// the invoice after the work, a cancellation fee's invoice, a receipt for work paid on the spot or ahead with no invoice,
// and a 1か月ごと month's bill (its visits are not billed one by one). Each:
// A paper made void stays on the list and asks for nothing (total 0), so the totals of the list and the CSV leave it out.
// {key, no, b, kind ('invoice'|'fee'|'receipt'|'month'|'void'), t (issued), due, paidAt (null: not paid), total (what was given back later is not taken off), balance,
//  status ('awaiting'|'late'|'paid'|'bad'|'void'), days (issued → paid, whole days; null: not paid), lines [{name, qty, unit, free}]}.
// The numbers are 予約一覧's own (docNo: the prefix, the booking's number, -2 for a paper made again). The lines are 予約一覧's
// own (linesOf), with its 値引き as the last line (a negative unit). share: the part of a line that is taxable (1, 0 for a
// GST-free line; a discount is shared between the taxable and the GST-free lines as the booking's papers share it, gstShare).
const INV_STATUS={awaiting:PAY.open,late:PAY.late,paid:PAY.paid,refund:PAY.back,bad:PAY.bad,void:PAY.void};
// The dot of each, as 請求・入金管理's list (rough-billing-view.js STATES).
const INV_DOT={awaiting:'is-wait',late:'is-fix',paid:'is-paid',refund:'is-back',bad:'is-cancel',void:'is-cancel'};
const numberOf=(b,k,doc)=>docNo(b,k==='fee'||k==='void'?'invoice':k,doc);
const lineOut=(x,b,all0=linesOf(b))=>{const discount=!!x.discount,free=!discount&&x.gst===false;
 if(!discount)return {name:x.name,qty:Number(x.qty)||0,unit:Number(x.unit)||0,share:free?0:1,free};
 // The taxable part of the discount: what makes the booking's taxable lines and the discount come to gstShare of its total.
 const list=all0.filter(y=>!y.discount),all=sum(list,y=>(Number(y.qty)||0)*(Number(y.unit)||0)),tax=sum(list.filter(y=>y.gst!==false),y=>(Number(y.qty)||0)*(Number(y.unit)||0));
 return {name:x.name,qty:Number(x.qty)||0,unit:Number(x.unit)||0,share:all>0.004?tax/all:1,free:false,discount:true};};
const lastPay=b=>Math.max(0,...(b.pays||[]).map(gotAt))||null;
const statusFor=(balance,due,bad,over)=>bad?'bad':balance<=0.004?'paid':over||due!=null&&dayNo(NOW)>dayNo(due)?'late':'awaiting';
export function invoiceRows(){
 const out=[],terms=t=>termsDue(t,invoiceRule().terms);
 for(const b of sampleBookings()){
  const d=b.docs||{},inv=d.invoice&&!d.invoice.undone?d.invoice:null,rc=d.receipt&&!d.receipt.undone?d.receipt:null;
  for(const p of (b.prev||[]).filter(p=>p.k==='invoice'&&p.end?.how==='void'))out.push({key:b.no+'|void|'+p.t,no:numberOf(b,'void',p),b,kind:'void',t:p.t,due:p.due??terms(p.t),paidAt:null,total:0,balance:0,status:'void',days:null,lines:[]});
  // A fee taken back (予約を再開): its paper was a sale until its adjustment note took it down (lines), and asks for nothing now.
  for(const a of (b.adjusts||[]).filter(a=>a.kind==='undo')){const p=[...(b.prev||[]),...['receipt','invoice'].filter(k=>d[k]).map(k=>({...d[k],k}))].find(p=>docNo(b,p.k,p)===a.ref?.no);if(!p)continue;
   const fee=round2(p.fee||p.k==='receipt'||!p.value?a.sum:p.value);out.push({key:b.no+'|undone|'+a.n,no:a.ref.no,b,kind:'fee',t:p.t,due:p.due??p.t,paidAt:null,total:0,balance:0,status:'void',days:null,lines:[{name:'キャンセル料',qty:1,unit:fee,share:1,free:false}]});}
  // More added after it was paid: the paper paid stays, and the new one is for what was added.
  const added=addedPapers(b),owe=round2(owedOf(b)-sum(aheadOwed(b),x=>x.sum)),on=added.length?papersOf(b):[],waits=s=>s.kept?Math.min(owe,Math.max(0,s.rest)):0,before=sum(on,waits);
  for(const x of added){const balance=x.kept?waits(on.find(s=>s.made===x.made)||{}):round2(owe-before),t=firstMade(b,x.k,x.made),due=x.k==='receipt'?t:x.made.due??terms(x.made.t),paidAt=x.kept&&balance<=0.004?x.made.end.t:!x.kept&&balance<=0.004&&!b.bad?(x.k==='receipt'?t:lastPay(b)??x.made.t):null,own=x.items;
   out.push({key:b.no+'|'+x.k+'|'+x.made.t,no:numberOf(b,x.k,x.made),b,kind:x.k,t,due,paidAt,total:round2(x.sum+(x.made.base?.again||0)),again:x.made.base?.again||0,balance,status:statusFor(balance,due,!x.kept&&b.bad,!x.kept&&b.overdue),days:paidAt?Math.max(0,Math.round((dayNo(paidAt)-dayNo(t))/DAY)):null,since:x.since,gst:x.gst,
    lines:own.length===1&&x.sum>0.004?[{...lineOut(own[0],b,own),share:x.taxed/x.sum,free:Math.abs(x.taxed)<0.004}]:own.map(l=>lineOut(l,b,own))});}
  if(d.month||added.some(x=>!x.kept))continue;
  const fee=b.status==='cancelled';
  if(fee&&!inv&&!rc)continue;
  const doc=inv||(fee||b.status==='done'?rc:null);if(!doc)continue;
  const k=fee?'fee':inv?'invoice':'receipt',t=firstMade(b,inv?'invoice':'receipt',doc),total=fee?b.fee||0:k==='receipt'&&b.unbilled&&!b.paid?round2(taken(b)-(b.refunded||0)):amount(b),balance=owedOf(b),paidAt=balance<=0.004&&!b.bad?(!inv?t:lastPay(b)??doc.t):null,due=!inv?t:doc.due??terms(doc.t);
  // Paid and then given back so that the price went down: 返金あり, by 予約一覧's own mark (payOf), as 請求・入金管理 says it of the same paper.
  const state=statusFor(balance,due,b.bad,b.overdue);
  out.push({key:b.no+'|'+k,no:numberOf(b,inv?'invoice':'receipt',doc),b,kind:k,t,due,paidAt,total,balance,status:state==='paid'&&bookings.payOf(b)[0]===PAY.back?'refund':state,days:paidAt?Math.max(0,Math.round((dayNo(paidAt)-dayNo(t))/DAY)):null,
   lines:fee?[{name:'キャンセル料',qty:1,unit:b.fee||0,share:1,free:false}]:linesOf(b).map(x=>lineOut(x,b))});
 }
 const list=sampleBookings();
 for(const x of monthBills()){
  const visits=list.filter(y=>x.visits.includes(y.no)),b=visits[0]||list.find(y=>y.series===x.series);if(!b||x.t==null)continue;
  const balance=x.rest,bad=x.bads.some(y=>!y.undone);
  out.push({key:x.series+'|'+x.month,no:x.paper,b,kind:'month',visits:x.visits,t:x.t,due:x.due,paidAt:x.paidOn||null,total:round2(sum(x.out,l=>l.unit)),balance,status:statusFor(balance,x.due,bad,x.overdue),days:x.paid?Math.max(0,Math.round((dayNo(x.paidOn)-dayNo(x.t))/DAY)):null,
   lines:x.out.map(l=>({...l,free:l.share<0.0001}))});
 }
 return out.sort((x,y)=>x.t-y.t);
}
// 入金までの日数 (1-9, Jobber's Average time to get paid and Invoice payment time): the bills paid in the period, from the day
// each was issued to the day it was paid. → {days (average, whole days; null: none), n}.
// keep (optional): the bookings counted (概要's 検索): only their bills.
export function payDaysOf(from,to,keep=null){
 const paid=invoiceRows().filter(x=>x.paidAt!=null&&x.kind!=='receipt'&&inRange(x.paidAt,from,to)&&(!keep||keep.has(x.b)));
 return {days:paid.length?Math.round(paid.reduce((n,x)=>n+x.days,0)/paid.length*10)/10:null,n:paid.length,list:paid};
}
// Aging from the bill's due date (ServiceTitan, Simpro): days past it, counted once its day has ended
// (as 予約一覧 does); 0 or less is before the due date; null is not billed yet (no due date).
const dayNo=t=>+new Date(ymd(t)+'T12:00');
const lateOf=b=>{const due=dueOf(b);return due==null?null:Math.round((dayNo(NOW)-dayNo(due))/DAY);};
const lateText=b=>{const n=lateOf(b);return n==null?'—':n>0?n+'日':'期日の前';};
// The people of a booking: a finished one keeps those who did it (crewDone, kept by 予約一覧 when the work is finished), so changing a
// team's members later moves none of its 売上; one not finished yet is the team's members now.
const crew=b=>isDone(b)&&b.crewDone?.length?[...b.crewDone]:b.staff?(teamOf(b.staff)||[b.staff]):[];

// Money in and out in the period, each payment on its own date; a refund on the day it was done (backAt: none while a card's is on its way).
// The payment companies' fees of the period: on the money in, and on the tips taken by card (a tip is no 入金, but its fee is a cost).
const tipMoves=(from,to,list=sampleBookings())=>list.flatMap(b=>(b.tips||[]).filter(x=>inRange(x.t,from,to)).map(x=>({b,t:x.t,how:x.how,sum:x.sum,fee:feeOf(x),p:x,tip:true})));
const feeMoves=(from,to,list,pays=moves(from,to,list))=>[...pays,...tipMoves(from,to,list)].filter(x=>x.fee>0.004);
// old: what was received of the bills of the system before too (rough-billing-old.js), unless only some bookings are looked at.
function moves(from,to,list,old=!list){
 const out=old?oldPays().filter(x=>inRange(x.t,from,to)):[];list||=sampleBookings();
 // 全額前払い・1か月ごと: a month is paid at once, on its day. The part of the visits not made yet and what is given back of it
 // are on the month, not on a visit; each made visit then holds its own share of that same day.
 for(const x of monthBills()){
  const b=list.filter(y=>y.series===x.series).at(-1);if(!b)continue;
  for(const p of x.unmade)if(inRange(gotAt(p),from,to))out.push({b,t:gotAt(p),how:p.how,month:x.month,sum:p.sum,fee:feeOf(p),p});
  for(const r of x.refunds)if(backAt(r)!=null&&inRange(backAt(r),from,to))out.push({b,t:backAt(r),how:'返金',by:r.how,month:x.month,sum:-r.sum,fee:0,r});
 }
 for(const b of list){
  for(const p of b.pays||[])if(inRange(gotAt(p),from,to))out.push({b,t:gotAt(p),how:p.how,sum:p.sum,fee:feeOf(p),p});
  for(const r of b.refunds||[])if(backAt(r)!=null&&inRange(backAt(r),from,to))out.push({b,t:backAt(r),how:'返金',by:r.how,sum:-r.sum,fee:0,r});
 }
 return out.sort((x,y)=>x.t-y.t);
}
// What was given back of a booking, as moves counts it.
const doneBack=b=>round2((b.refunds||[]).filter(r=>backAt(r)!=null).reduce((n,r)=>n+r.sum,0));
// The papers a payment or a refund of moves is on (予約一覧's papersOf), each with its part of the sum: one row each, almost always
// one. key: the paper; was: the taxable money of the papers before it; share: the taxable part of it.
function onPapers(x,known=new Map()){
 if(x.b.old)return [x];
 if(x.month)return [{...x,key:x.b.series+'|'+x.month,was:0,share:gstShare(x.b)}];
 if(!known.has(x.b))known.set(x.b,papersOf(x.b));
 const sign=x.sum<0?-1:1,rows=known.get(x.b).flatMap(s=>{const y=(x.r?s.refunds:s.pays).find(y=>x.r?y.r===x.r:y.p===x.p);return y?[{...x,key:s.key,paper:s,was:s.was,share:s.sum>0.004?Math.min(1,s.taxed/s.sum):gstShare(x.b),sum:sign*y.sum}]:[];});
 // The fee of the payment company stays whole, on the first of them.
 return rows.map((y,i)=>i?{...y,fee:0}:y);
}

// 広告の媒体: per medium (tag: the mark of the link the customer came by; otherwise the customer's own answer),
// the requests received in the period, the bookings made from them and their amount, and 広告費 (tagged media only).
// What the business booked itself for a customer it already had (くり返し) keeps the medium the customer first came by, but the ad did
// not bring it: it stands apart in 'repeat' and is in none of the other numbers (Jobber's lead source report counts a client's first
// work only, https://help.getjobber.com/en/articles/lead-source-report/ ). What came by a link counts every time.
const cameBack=(b,all)=>!!b.byHand&&(b.flag==='used'||all.some(x=>x.id===b.id&&x.got<b.got&&x.status!=='cancelled'));
export function mediaRows(from,to,tag=true,keep=null){
 const sourceOf=tag?b=>b.via||'':b=>b.found||'未回答';
 const all=sampleBookings(),got=all.filter(b=>!laterVisit(b)&&inRange(b.got,from,to)&&(!keep||keep.has(b))),again=new Set(got.filter(b=>cameBack(b,all))),asked=got.filter(b=>!again.has(b)),spend=adSpend(from,to,true);
 // A medium taken off the list still has a row in a period it had requests or ad spend.
 const gone=tag?[...new Set([...Object.keys(spend),...got.map(sourceOf)])].filter(k=>k&&!media().some(m=>m.key===k)):[];
 const keys=tag?[...media().map(m=>m.key),...gone,'']:[...new Set(got.map(sourceOf))].sort((a,b)=>asked.filter(x=>sourceOf(x)===b).length-asked.filter(x=>sourceOf(x)===a).length);
 return keys.map(k=>{const list=asked.filter(b=>sourceOf(b)===k),spent=tag&&k in spend,jobs=list.filter(b=>b.status!=='cancelled'&&bookedAt(b)!=null),revenue=sum(jobs,earned),cost=tag&&k?spend[k]||0:null;
  return {k,list,jobs,revenue,cost,spent,avg:jobs.length?round2(revenue/jobs.length):null,per:cost>0&&jobs.length?round2(cost/jobs.length):null,roi:roi(revenue,cost),roas:roas(revenue,cost),repeat:[...again].filter(b=>sourceOf(b)===k)};});
}
const roi=(r,c)=>c>0?Math.round((r-c)/c*100):null,roas=(r,c)=>c>0?Math.round(r/c*10)/10:null;
// The ads of one period, the only place they are added up: 広告媒体, the box on 概要, the reports by mail and スキマくんAI all read this.
// rows: the registered media (and the ones taken off, where they have something); direct: 不明（直接）, in none of the sums. per: 広告費
// for each booking fixed. per, roi and roas are over the media with 広告費 only.
export function adNumbers(from,to,keep=null){
 const all=mediaRows(from,to,true,keep),rows=all.filter(r=>r.k),paid=rows.filter(r=>r.spent),put=k=>rows.flatMap(r=>r[k]),jobs=put('jobs'),revenue=sum(rows,r=>r.revenue),cost=sum(rows,r=>r.cost),got=sum(paid,r=>r.revenue),won=paid.reduce((n,r)=>n+r.jobs.length,0);
 return {all,rows,direct:all.find(r=>!r.k),list:put('list'),jobs,repeat:put('repeat'),revenue,cost,avg:jobs.length?round2(revenue/jobs.length):null,per:cost>0&&won?round2(cost/won):null,roi:roi(got,cost),roas:roas(got,cost)};
}

// Every figure of one period, so the period before can be counted the same way.
// Exported so the AI's answers count with the same parts as this screen and show the same numbers.
// flt (optional): the conditions of 「検索」 (FIND: 予約一覧's own, heldBy, and those only a report asks, foundHere). Every
// figure, chart, table, list and CSV of the tabs that have 「検索」 counts the bookings of pool(flt), so they all say the same.
// Without conditions it is every booking of the business: the reports by mail and スキマくんAI (no flt) count as before.
// sales = 作業完了 (workSales) + what cancelled bookings kept (feeSales, fees); fee: the payment companies' fees on the money in.
export const FIND={...FIND_NONE,days:[],hourMin:'',hourMax:'',how:[],countMin:'',countMax:'',repeat:'',kind:'',billOn:'',billStatus:''};
// 利用回数 is 顧客名簿's own (the paid uses of the customer); 2回目から is a customer who had finished a booking before this one,
// or whose フラグ is 利用あり (as 概要's リピート). A booking with no date has no 曜日 and no 時間帯.
function foundHere(b,f,uses,list){
 const at=b.at?new Date(b.at.slice(0,10)+'T12:00'):null,h=b.at?Number(b.at.slice(11,13)):null,n=uses.get(b);
 const back=()=>b.flag==='used'||list.some(x=>x!==b&&x.id===b.id&&isDone(x)&&ymd(x.at)<ymd(b.at||b.got));
 return (!f.days.length||!!at&&f.days.includes(String(at.getDay())))&&(f.hourMin===''||h!=null&&h>=Number(f.hourMin))&&(f.hourMax===''||h!=null&&h<=Number(f.hourMax))
  &&(!f.how.length||(b.pays||[]).some(p=>f.how.includes(p.how)))&&(f.countMin===''||n>=Number(f.countMin))&&(f.countMax===''||n<=Number(f.countMax))
  &&(!f.repeat||(f.repeat==='back')===back())&&(!f.kind||!recurringOn()||(f.kind==='series')===!!b.series);
}
const pool=flt=>{
 const list=sampleBookings();if(!flt)return list;
 const f={...FIND,...flt},need=f.status.includes('need')?new Set(bookings.needsAction().map(x=>x.b)):null,uses=new Map();
 if(f.countMin!==''||f.countMax!=='')for(const p of customers())for(const b of p.list)uses.set(b,p.count);
 return list.filter(b=>heldBy(b,f,need)&&foundHere(b,f,uses,list));
};
export function figures(from,to,flt){
 const all=pool(flt);
 const done=all.filter(b=>isDone(b)&&inRange(saleAt(b),from,to)),fees=all.filter(b=>keptOf(b)>0.004&&inRange(keptAt(b),from,to));
 const workSales=sum(done,earned),feeSales=sum(fees,keptNet),sales=round2(workSales+feeSales),pays=moves(from,to,all,!flt),collected=sum(pays,x=>x.sum),feeList=feeMoves(from,to,all,pays),fee=sum(feeList,x=>x.fee);
 const asked=all.filter(b=>!laterVisit(b)&&inRange(b.got,from,to));
 const won=asked.filter(b=>quoteSent(b)!=null||bookedAt(b)!=null);
 const seen=new Set(),leads=asked.filter(b=>b.flag==='new'&&!seen.has(clientId(b))&&seen.add(clientId(b)));
 const booked=all.filter(b=>!laterVisit(b)&&inRange(bookedAt(b),from,to));
 // Returning: the customer had used the business before (フラグ「利用あり」) or finished an earlier booking before the period,
 // looked for among all the bookings (a narrowed list would make a customer of another service look new).
 const every=sampleBookings(),back=done.filter(b=>b.flag==='used'||every.some(x=>x!==b&&clientId(x)===clientId(b)&&isDone(x)&&ymd(saleAt(x))<from));
 const sentQ=all.filter(b=>inRange(quoteSent(b),from,to)),wonQ=all.filter(b=>quoteSent(b)!=null&&inRange(bookedAt(b),from,to));
 return {all,done,fees,sales,workSales,feeSales,pays,collected,feeList,fee,asked,won,leads,booked,back,sentQ,wonQ,
  avg:done.length?round2(workSales/done.length):null,askRate:pct(won.length,asked.length),backRate:pct(back.length,done.length),quoteRate:pct(wonQ.length,sentQ.length)};
}

// スタッフ別: finished work per person; a team's booking is shared equally among its members (2人なら0.5件と売上の半分ずつ).
// → [{name, n, sum, list}], the most 売上 first. Exported for スタッフの成績 (rough-scores-view.js), so its numbers are these.
// Each share is whole cents: the cent a team's 売上 does not divide into goes to its first member, so the people add up to the whole.
const centsOf=b=>{const c=crew(b),all=Math.round(earned(b)*100),each=Math.trunc(all/(c.length||1));return c.map((p,i)=>[p,(each+(i?0:all-each*c.length))/100]);};
export function staffShares(done){
 const per=new Map();
 for(const b of done){const c=centsOf(b);for(const [p,v] of c){const s=per.get(p)||{n:0,sum:0,list:[]};s.n+=1/c.length;s.sum=round2(s.sum+v);s.list.push(b);per.set(p,s);}}
 return [...per].map(([name,s])=>({name,n:Math.round(s.n*10)/10,sum:round2(s.sum),list:s.list})).sort((a,b)=>b.sum-a.sum);
}
// The share of one booking's 売上 for one of its people (who), as staffShares counts it; without who, the first member's.
export const shareOf=(b,who)=>{const c=centsOf(b);return (c.find(([p])=>p===who)||c[0])?.[1]??0;};

// The days (months) of a period, each with its 売上 (as figures counts it), the booked work not finished yet (予定), the money in
// (入金), the bookings fixed (新しい予約) and the new customers: the series of the charts and of the table under them.
function slotsOf(from,to,by,flt){
 const F=figures(from,to,flt),key=t=>by==='day'?ymd(t):ymd(t).slice(0,7),list=[];
 for(let day=from;day<=to&&list.length<400;){const [y,m,d]=partsOf(day),k=key(day);if(!list.some(s=>s.k===k))list.push({k,label:k.replaceAll('-','/'),short:by==='day'?String(Number(k.slice(8))):Number(k.slice(5))+'月',n:0,sum:0,plan:0,collected:0,booked:0,leads:0});day=by==='day'?cal(y,m,d+1):cal(y,m+1,1);}
 const slot=new Map(list.map(s=>[s.k,s])),put=(t,f)=>{const s=t==null?null:slot.get(key(t));if(s)f(s);};
 for(const b of F.done)put(saleAt(b),s=>{s.n++;s.sum=round2(s.sum+earned(b));});
 for(const b of F.fees)put(keptAt(b),s=>{s.sum=round2(s.sum+keptNet(b));});
 for(const b of F.all)if(b.at&&!isDone(b)&&b.status!=='cancelled'&&statusOf(b)==='fixed'&&inRange(b.at,from,to))put(b.at,s=>{s.plan=round2(s.plan+priceOf(b));});
 for(const x of F.pays)put(x.t,s=>{s.collected=round2(s.collected+x.sum);});
 for(const b of F.booked)put(bookedAt(b),s=>{s.booked++;});
 for(const b of F.leads)put(b.got,s=>{s.leads++;});
 return list;
}

// --- Periods: the usual choices, and the period just before for the comparison ---
export const PRESETS=[['today','今日'],['yesterday','昨日'],['week','今週'],['lastweek','先週'],['month','今月'],['lastmonth','先月'],['quarter','今の四半期'],['lastquarter','前の四半期'],['fy','今の年度（7月〜）'],['lastfy','前の年度（7月〜）'],['30','過去30日'],['12m','過去12か月'],['year','今年'],['all','すべて'],['custom','期間を指定']];
const at=cal;
function span(){
 // Every day something is counted on: the bookings' own days, the cancellations, the month's bills, the expenses, the tips and the days worked.
 const days=[...sampleBookings().flatMap(b=>[b.got,b.at,saleAt(b),b.cancelAt,b.checked,...(b.pays||[]).map(gotAt),...(b.refunds||[]).map(backAt)]),
  ...monthBills().flatMap(x=>[x.month+'-01',x.t,x.paidOn,...(x.got||[]).map(gotAt),...(x.unmade||[]).map(gotAt),...(x.refunds||[]).map(backAt)]),
  ...expenseGst('0000-01-01','9999-12-31').map(x=>x.t),...allTips().map(x=>x.t),...Object.keys(shiftState.punches||{}).map(k=>k.split('|')[1])].filter(t=>t!=null&&t!=='').map(ymd).sort();
 return [days[0],days.at(-1)];
}
export function rangeOf(k){
 const [y,m,d]=partsOf(ymd(NOW)),w=(new Date(Date.UTC(y,m,d)).getUTCDay()-weekStart()+7)%7,q=m-m%3,fy=m>=fyStart()?y:y-1; // w: days since the week began; q: the quarter's first month; fy: the year the financial year began
 const r={today:[at(y,m,d),at(y,m,d)],yesterday:[at(y,m,d-1),at(y,m,d-1)],week:[at(y,m,d-w),at(y,m,d-w+6)],lastweek:[at(y,m,d-w-7),at(y,m,d-w-1)],
  '30':[at(y,m,d-29),at(y,m,d)],month:[at(y,m,1),at(y,m+1,0)],lastmonth:[at(y,m-1,1),at(y,m,0)],quarter:[at(y,q,1),at(y,q+3,0)],lastquarter:[at(y,q-3,1),at(y,q,0)],year:[at(y,0,1),at(y,11,31)],fy:[at(fy,fyStart(),1),at(fy+1,fyStart(),0)],lastfy:[at(fy-1,fyStart(),1),at(fy,fyStart(),0)],'12m':[at(y-1,m,d+1),at(y,m,d)]};
 return k==='all'?span():r[k];
}
export function before(k,from,to){
 if(k==='all')return null;
 const [y,m,d]=partsOf(from);
 if(k==='month'||k==='lastmonth')return [at(y,m-1,1),at(y,m,0)];
 if(k==='quarter'||k==='lastquarter')return [at(y,m-3,1),at(y,m,0)];
 if(k==='year')return [at(y-1,0,1),at(y-1,11,31)];
 if(k==='fy'||k==='lastfy')return [at(y-1,fyStart(),1),at(y,fyStart(),0)];
 const len=Math.round((Date.parse(to)-Date.parse(from))/DAY)+1;
 return [at(y,m,d-len),at(y,m,d-1)];
}
// --- Parts ---
const table=(heads,rows,empty)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},
 el('thead',{},el('tr',{},heads.map(([text,cls,w])=>el('th',{scope:'col',class:cls||'',...(w?{style:'width:'+w+'px'}:{}),text})))),
 el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty})))));
const num=text=>el('td',{class:'is-num',text});
const noLink=b=>b.old?'—':el('a',{href:bookingHref(b.no),text:b.no});
// The bookings behind a figure, each opening 予約一覧. The definition sits behind the ⓘ of the title.
// Columns whose words have a set length keep their width, so numbers and dates are read whole; the names and words share the rest.
const DRILL_W={'受付番号':110,'合計（GST込み）':112,'返金':76,'請求書番号':144,'書類':132,'内容':170,'サービス内容':182,'GST込み':100,'GST':84,'売上（GST抜き）':124,'経費':144,'日付':100,'作業日':98,'受付日':100,'期日':100,'支払日':100,'確定した日':104,'取り消した日':112,'貸し倒れにした日':132,'予約日時':100,'期日切れの日数':118,'作業完了':84,'見積書':76,'予約':100,'予約の金額':120,'前の利用':84,'支払い方法':150};
function drill(title,tip,list,cols){
 const rows=list.map(r=>el('tr',{},cols.map(([,f,cls])=>{const v=f(r);return el('td',{class:cls||''},v??'—');})));
 roughDialog(title,el('div',{class:'rough-rep-drill'},el('p',{class:'rough-rep-count',text:list.length+'件'}),table(cols.map(([h,,cls])=>[h,cls,DRILL_W[h]||(cls?.includes('is-num')?Math.max(92,h.length*10+20):0)]),rows,'該当するものはありません。')),{width:860,tip});
}
const BK=[['受付番号',noLink],['お客様',b=>clipText(b.name)]];
// Requests by the day they came in, the newest first; within a day, the highest 受付番号 first.
export const newestFirst=list=>[...list].sort((a,b)=>slash(b.got).localeCompare(slash(a.got))||b.no.localeCompare(a.no));
// 広告媒体's お客様の回答: the requests under one answer.
export const answerDrill=r=>()=>drill(r.k,'この答えから、期間に受けた受付です（受付日で数えます）。',newestFirst(r.list),[...BK,['受付日',b=>dayT(b.got)],['予約',b=>b.status==='cancelled'?'キャンセル':bookedAt(b)?'確定':'—'],['予約の金額',b=>b.status!=='cancelled'&&bookedAt(b)?money(earned(b)):'—','is-num']]);
// Charts are drawn here with plain boxes (no outside chart library), with the numbers beside them.
// Rows: one horizontal bar per item, with the number beside it.
export function bars(items,fmt){
 const max=Math.max(0,...items.map(x=>x.value))||1;
 return el('div',{class:'rough-chart-rows'},items.map(x=>el('div',{class:'rough-chart-row'},
  el('span',{class:'rough-chart-label'},clipText(x.label)),
  el('span',{class:'rough-chart-track'},el('span',{class:'rough-chart-fill'+(x.value<0?' is-minus':''),style:'width:'+Math.min(100,Math.max(x.value>0?1:0,Math.abs(x.value)/max*100))+'%'})),
  el('span',{class:'rough-chart-num',text:fmt(x)}))));
}
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};

// 人件費と利益 (叩き台): staff pay is not decided per booking, so it is counted from 勤怠 — days and
// hours worked in the period × 時給・日当, and 月給 by the share of its month. How to count it is to be
// decided with the owner when 売上管理 is built (仕様書/売上管理.md「人件費の算出方法」).
// Each day's pay is counted with 年金（super）on top (costOn: the business's one % in 設定 › スタッフとチーム).
// Returns {sales,spent,staff,fees,profit,rows}; fees: the payment companies' fees (before tax with GST); rows: [{s (the STAFF record: name, pay {how,rate} on the period's last day),
// w ({days,hours} worked), cost}]. Only the days up to today count: pay for days not yet worked has not been spent.
// Each day counts at the pay of that day (the pay history pays [{from, how, rate}], payOn).
// People taken off the staff list still cost what they worked (勤怠 keeps their records, Fair Work): counted as when
// they were on it, up to the day they were taken off, at the pay they had then (勤怠 keeps former[ID] = {name, pays, at}).
// Without it their cost is not known (cost null, left out of the total; the row says so).
export function profitOf(from,to){
 const today=ymd(NOW),until=to<today?to:today;
 // Each day at the pay of that day (payOn: the pay history, 給与を変えた日から新しい額): 時給 × the hours of the day, 日当 for a
 // day worked or on paid 休暇, 月給 ÷ the days of that day's month for each day of the period. No pay on any day: not known (null).
 const costOf=(id,a,b)=>{let cost=0,known=false;
  for(let day=a;day<=b;){const p=costOn(id,day),[y,m,d]=partsOf(day);
   if(p){const rate=p.cost;known=true;
    if(p.how==='month')cost+=rate/new Date(Date.UTC(y,m+1,0)).getUTCDate();
    else{const w=workedBetween(id,day,day,today);cost+=p.how==='hour'?w.hours*rate:w.days*rate;}}
   day=cal(y,m,d+1);}
  return known?round2(cost):null;};
 const rows=STAFF.filter(s=>people().includes(s.name)).map(s=>{const w=workedBetween(s.id,from,until,today);return {s:{...s,pay:payOn(s.id,until)||s.pay},w,cost:costOf(s.id,from,until)};});
 // 月給 of someone taken off counts up to the day they were taken off.
 for(const {id} of formerPeople()){const f=formerOf(id),last=f?.at&&ymd(f.at)<until?ymd(f.at):until,w=workedBetween(id,from,last,today);
  if(w.days||datesIn(from,last).some(d=>leaveIdOn(id,d)))rows.push({s:{id,name:nameOf(id),pay:payOn(id,last)||null,former:true},w,cost:costOf(id,from,last)});}
 const F=figures(from,to),sales=F.sales,spent=spentOf(from,to),fees=feeNet(F.feeList),staff=round2(rows.reduce((n,r)=>n+(r.cost||0),0));
 return {sales,spent,staff,fees,profit:round2(sales-spent-staff-fees),rows};
}
// 経費 of a period (経費の画面の合計, 修正依頼中は除く): before tax for a business with GST, less the GST it can claim (an
// expense over $82.50 without a tax invoice keeps its GST in the cost until one is attached: claimable).
export function spentOf(from,to){
 const total=expenseTotal(from,to);
 return gstIncluded()?round2(total-sum(expenseGst(from,to).map(claimable),x=>x.gst)):total;
}
// The same by kind, largest first: [{kind, sum, n}], adding up to spentOf (スキマくんAI's 経費の内訳).
export function spentByKind(from,to){
 const by=new Map();
 for(const x of expenseGst(from,to).map(claimable)){const r=by.get(x.kind)||{kind:x.kind,sum:0,n:0};r.sum+=gstIncluded()?x.sum-x.gst:x.sum;r.n++;by.set(x.kind,r);}
 return [...by.values()].map(r=>({...r,sum:round2(r.sum)})).sort((a,b)=>b.sum-a.sum);
}

// --- GST（消費税）: only for a business that has applied for it ---
// As Jobber's Taxation report (https://help.getjobber.com/en/articles/taxation-report/ ): the sales of a period seen two
// ways, with the taxable amount and the tax of each rate (GST 10% and GST-free). スキマくん only counts what its own papers
// and money say; lodging the tax (which period a sale belongs to by law, bad debts, adjustments of a period already
// lodged) is the accounting program's or the accountant's, and goes from here as the CSV.
// - 請求した日で数える (Jobber's accrual: sent invoices): each bill sent in the period (請求と入金's 請求書の一覧, voids left
//   out) with the amount of its lines, and each adjustment note (調整書) given on a refund, on its day;
// - 受け取った日で数える (Jobber's cash: collected payments): the money received and given back in the period, as 概要's 入金.
// Each line: {b, t, kind ('sale'|'refund'), label, ref (the paper's number, else the booking's), sum (GST included),
// taxed (the part of sum with GST), free (the GST-free part), gst}.

// The GST of an amount of a booking, as its papers count it (予約一覧, a line can be GST-free: Jobber's Exempt from tax):
// 1/11 of the taxable part (gstShare). What a cancelled booking keeps (its cancellation fee) is all taxable, as its fee invoice.
const gstOfShare=(v,share)=>gstIn(round2(v*share));
const BILL_NAME={invoice:'請求書',fee:'キャンセル料の請求書',receipt:'領収書',month:'月の請求'};
const part=(b,t,kind,label,ref,v,share)=>{const sum=round2(v),taxed=round2(sum*share);return {b,t,kind,label,ref,sum,taxed,free:round2(sum-taxed),gst:gstOfShare(sum,share)};};
// items: the lines of the paper it is on ({name, share: the taxable part}); before any paper, the booking's own.
const paperItems=(b,row)=>(row?.lines?.length?row.lines:b.status==='cancelled'&&(b.fee||0)>0.004?[{name:'キャンセル料',share:1}]:linesOf(b).map(x=>lineOut(x,b))).filter(x=>!x.discount);
const itemNames=(items,free)=>{const own=items.filter(x=>free?x.share<0.9999:x.share>0.0001);return [...new Set((own.length?own:items).map(x=>x.name))].join('・');};
// The bill an adjustment note is about, by its number: the month's, or the booking's paper that begins where that one did.
const noteBill=(bills,b,no='')=>{const m=no.match(/-(\d{4})(\d{2})(?:-\d+)?$/);if(m&&b.series)return bills.find(x=>x.key===b.series+'|'+m[1]+'-'+m[2]);
 const made=[...(b.prev||[]),...['invoice','receipt'].filter(k=>b.docs?.[k]).map(k=>({...b.docs[k],k}))].find(p=>['invoice','receipt'].includes(p.k)&&docNo(b,p.k,p)===no);
 return made&&bills.findLast(x=>x.b===b&&x.lines.length&&x.status!=='void'&&x.kind!=='month'&&(x.since??null)===(made.base?.t??null));};
export function gstLines(basis,from,to){
 const out=[],bills=invoiceRows();
 if(basis==='cash'){
  // The money as 入金 counts it. A cancelled booking: the part of its payments kept as the fee is all taxable, the rest of them
  // and what is given back take the booking's share, so once it is given back only the fee's GST is left (what is given back of the fee itself is all taxable).
  // The payments and refunds of one paper are counted together from its first one (gstStep), so a price received in parts, or a
  // month received for several visits, comes to the GST of its paper; a paper for what was added counts from the ones before it. What came at one moment shares its GST (gstParts).
  const papers=new Map(),known=new Map(),paidShare=(b,g)=>{if(b.status!=='cancelled'||cancelToCheck(b))return g;const got=taken(b),kept=Math.min(b.fee||0,got);return got>0.004?(kept+(got-kept)*g)/got:g;},
   backShare=(b,g)=>{const back=doneBack(b),fee=cancelToCheck(b)||!(back>0.004)?0:Math.max(0,back-Math.max(0,taken(b)-(b.fee||0)));return fee>0.004?(fee+(back-fee)*g)/back:g;};
  for(const x of moves('0000-01-01','9999-12-31').filter(x=>!x.b.old).flatMap(x=>onPapers(x,known))){if(!papers.has(x.key))papers.set(x.key,[]);papers.get(x.key).push(x);}
  for(const list of papers.values()){let was=list[0].was;list.sort((x,y)=>x.t-y.t||(x.sum<0)-(y.sum<0));
   for(let i=0;i<list.length;){const same=list.filter((x,j)=>j>=i&&x.t===list[i].t&&(x.sum<0)===(list[i].sum<0));
    const rows=same.map(x=>{const refund=x.sum<0,share=x.b.status!=='cancelled'?x.share:refund?backShare(x.b,gstShare(x.b)):paidShare(x.b,gstShare(x.b));return {...part(x.b,x.t,refund?'refund':'sale',refund?'返金':x.p?.label||'入金',x.b.no,x.sum,share),items:paperItems(x.b,billOf(bills,x)),exact:x.sum*share};});
    const taxed=rows.map(r=>r.exact),now=was+taxed.reduce((n,v)=>n+v,0),gst=gstParts(taxed,gstStep(was,now));was=now;i+=same.length;
    rows.forEach(({exact,...r},j)=>{if(inRange(r.t,from,to))out.push({...r,gst:gst[j]});});}}
  out.sort((x,y)=>x.t-y.t);
  return out;
 }
 // A bill's GST is its own (xeroLines: 1/11 of its taxable lines, the cents kept to the paper's).
 for(const x of bills.filter(x=>x.kind!=='void'&&inRange(x.t,from,to))){
  if(!x.lines.length)continue; // asks again only for money given back: its sale is on the paper before it
  const rows=xeroLines(x),sum=round2(rows.reduce((n,r)=>n+r.v,0)),taxed=round2(rows.filter(r=>!r.free).reduce((n,r)=>n+r.v,0));
  out.push({b:x.b,t:x.t,kind:'sale',label:x.kind==='fee'&&x.no.startsWith('RC-')?'キャンセル料の領収書':BILL_NAME[x.kind],ref:x.no,items:paperItems(x.b,x),sum,taxed,free:round2(sum-taxed),gst:round2(rows.reduce((n,r)=>n+r.gst,0))});
 }
 // Adjustment notes (予約一覧's b.adjusts): a refund takes the booking's share, a fee taken back (取りやめ) is all taxable.
 for(const b of sampleBookings())for(const a of b.adjusts||[])if(inRange(a.t,from,to))
  {const g=adjustGst(b,a);out.push({...part(b,a.t,'refund',a.kind==='undo'?'キャンセル料なしに変更':'返金',docNo(b,'adjust@'+a.n),-a.sum,g.taxed/a.sum),items:paperItems(b,noteBill(bills,b,a.ref?.no)),gst:-g.gst});}
 return out.sort((x,y)=>x.t-y.t);
}
// An expense over $82.50 without a tax invoice keeps its GST in the cost of 人件費と利益 until one is attached (ATO): the GST
// is not taken from it there. The GST tab lists it with its GST and the mark only.
const claimable=x=>x.noInvoice?{...x,gst:0,held:x.gst}:x;
// 決済の手数料 of 人件費と利益: each fee less its own GST (rounded one by one, as the GST tab's 仕入れのGST counts it), so
// 利益・定時レポート・スキマくんAI and the GST tab say the same cents. Without GST, the fees as they are.
// A fee is one per payment: a month paid at once is split over its visits (moves), so its GST is taken once from the whole fee
// and handed back to the rows, the cents left over on the last row (the rows add up to the payment's own).
const payKey=x=>x.b?.series&&x.p?.label?.startsWith('定期（')?x.b.series+'|'+x.p.label+'|'+x.t:x;
function feeGsts(list){
 const out=new Map(),by=new Map();for(const x of list){const k=payKey(x);by.set(k,[...(by.get(k)||[]),x]);}
 for(const g of by.values()){let left=gstIn(sum(g,x=>x.fee));g.forEach((x,i)=>{const v=i===g.length-1?round2(left):gstIn(x.fee);left=round2(left-v);out.set(x,v);});}
 return out;
}
const feeNet=list=>{if(!gstIncluded())return sum(list,x=>x.fee);const G=feeGsts(list);return round2(list.reduce((n,x)=>n+round2(x.fee-G.get(x)),0));};
// The payment companies' fees (1-2) are purchases too.
const feeBuys=(from,to)=>{const list=feeMoves(from,to),G=feeGsts(list);return list.map(x=>{const {b,p,t,fee,tip}=x;return {id:(tip?'fee-tip-':'fee-')+p.t,no:b.no,kind:'決済の手数料',vendor:p.how||'',memo:p.payoutId?'入金 '+p.payoutId:'',t,sum:fee,gst:G.get(x),noInvoice:false};});};
// 仕入れのGST: the expenses of 経費 (paid in the period, 修正依頼中 left out) and the fees, each with its GST.
export function gstBuys(from,to){return [...expenseGst(from,to),...feeBuys(from,to)].sort((x,y)=>x.t-y.t);}
const GST_BASES=[['accrual','請求した日で数える'],['cash','受け取った日で数える']];
const ddmmyyyy=t=>{const [y,m,d]=ymd(t).split('-');return d+'/'+m+'/'+y;};

const TIP={
 sales:()=>['作業が完了した予約の「'+totalWord()+'」を足した額です（作業日で数えます）。','返金した分は引きます。','キャンセルした予約は、キャンセル料だけを、取り消した日に数えます（お客様のキャンセルは、確定した日）。','お金を受け取ったかどうかは問いません（受け取ったお金は「入金」）。',
  ...(gstIncluded()?['','GSTを申請しているので、GST抜きの金額です（GSTは税務署に納めるお金のため）。','明細の「GSTなし」の分は、そのままの金額です。']:['','金額は請求書と同じです。'])].join('\n'),
 collected:'期間に受け取ったお金の合計です（受け取った日で数えます）。\n返金は、返した日に引きます。',
 avg:'平均単価＝作業が完了した予約の売上÷作業が完了した予約の数（キャンセル料は入りません）。',
 fees:()=>'決済会社（カードなど）が、受け取ったお金から差し引いた手数料です（受け取った日で数えます）。\n利益から引きます。\n\n現金・振込など、手数料のない受け取りは0です。'+(gstIncluded()?'\nここの額はGST込みです。\n人件費と利益では、1件ずつGSTを引いた額を引きます。GSTは、GSTのタブの経費のGSTに入ります。':''),
 payouts:'決済会社が、受け取ったお金から手数料を引いて、事業所の銀行へ振り込んだ額です（入金日で数えます）。\n銀行の入金の明細と、1行ずつ照らし合わせられます。\n\n・入金予定：まだ銀行に届いていないもの（入金日は予定の日）\n・入金済み：銀行に届いたもの\n\nお客様の支払額＝お客様から受け取ったお金（カードのチップも入ります）\n銀行に入る額＝お客様の支払額－手数料',
 payDays:'入金までの日数＝期間に支払われた請求書の、発行した日から支払われた日までの日数の平均です。\n作業の後の請求書・1か月ごとの請求・キャンセル料の請求書で数えます（その場で受け取った領収書は入りません）。',
 projected:'まだ受け取っていない請求書を、支払いの期日がいつ来るかで分けます（期日の前のものだけ）。\nこれから入る予定のお金です。',
 tips:'お客様から受け取ったチップです（受け取った日で数えます）。\n売上・入金・GSTには入りません。\n業績（売上の順位など）とは別に数えます。\n\n・渡す額：事業所が受け取ったチップ（カードなど）を、担当のスタッフに分けた額です。\n・うち渡し済み：そのうち、もう渡した額です。渡した後に「渡し済みにする」で印を付けます。\n・スタッフが直接もらった額（申告）：現金など、スタッフ本人が受け取ったチップです。本人のものです。\n\nここは、管理者権限以上の人だけに出ます。',
 schedule:()=>['決めたレポートを、期間の最後の日にメールで送ります。',...EVERY().map(([,l,when,what])=>'・'+l+'：'+when+'、'+what),'',
  '初めは、日報と週報を、会社情報のメールアドレスへ送ります。','時刻は、営業終了の2時間前です（変えられます）。','',
  'メールの上の方に短いまとめ、その下に大事な数字と、1つ前の期間との差（例：+3件（+12%））があります。','ほかの数字と、くわしい表は、添付のPDFとCSVです。','',
  'この見本では、メールは送りません。','「メールの見本」で、どのレポートも、どの日の分も見られます。'].join('\n'),
 reportMail:'送るメールの見本です（この見本では送りません）。\nレポートと日を選ぶと、その日に送る分になります。\n期間の途中の日を選ぶと、期間の初めからその日までの分です。\n最初の予約より前の日を選ぶと、使い始めたばかりの事業所に届くメールになります。\n\n数字は、集計レポートとスキマくんAIと同じ計算です。\n比べは、1つ前の同じ長さの期間とです（日報は前日比）。\n「今週ここまで」「今月ここまで」は、先週・先月の同じ日までと比べます。\n前の期間が0の時は、%を出しません。\n未払いと、日報の明日の予定のお金の期日は、今日の時点です。',
 owed:'請求したお金のうち、今日の時点でまだ受け取っていない金額です。\n顧客名簿の「未払い」と同じ数字です。\n\n・入るもの：作業の後の請求書・1か月ごとの請求・キャンセル料の請求書\n・入らないもの：まだ請求していないお金・作業の前の支払い・貸し倒れ・取り消した請求書\n\n請求書の期日切れ：請求書の期日の日が終わっても、受け取っていない物です。\n作業の前の支払いの期日切れは、請求・入金管理に出ます。',
 bad:'貸し倒れにした予約の、残りの金額です（期間によらず、今日の時点）。\n未払いには入りません。\n売上はそのままです。\n取り消すと、未払いに戻ります。',
 gstAccrual:'請求した日で数える：期間に送った請求書・領収書・月の請求・キャンセル料の請求書を、送った日で数えます（無効にした請求書は入りません）。\n金額は、その書類の金額です。\n返金で出した調整書は、出した日に引きます。',
 gstCash:'受け取った日で数える：期間に受け取ったお金を受け取った日で、返したお金を返した日で数えます（概要の「入金」と同じ）。\n受け取っていないお金は入りません。',
 gstRule:'GST＝GST込みの金額÷11（セント単位で計算し、1セントに丸めます）',
 gstFree:'明細で「GSTなし」にした分です（GST Free Income）。\nGSTはかかりません。\nCSVでは、行ごとに税区分を分けます。',
 bills:'送った請求書と、その場で受け取った時の領収書の一覧です。\n\n・未精算：期日の前で、まだ受け取っていない\n・期日切れ：期日の日が終わっても、受け取っていない\n・精算済み：全部受け取った\n・返金あり：受け取った後に、返金した\n・貸し倒れ：貸し倒れにした\n・請求書が無効：無効にした\n\n残り：まだ受け取っていない金額です（顧客名簿の「未払い」と同じ数え方）。',
 exportAll:()=>'書き出すファイルを選びます。\n\n・売上：期間の予約ごとに1行（'+totalWord()+'・受け取った金額・返金・チップなど）\n・請求書（会計ソフト用）：期間に発行した請求書を、明細1つに1行で出します（Xeroの請求書の取り込みの形）。\n・支払いと返金（会計ソフト用）：期間の支払いと返金を、どの請求書の分かと一緒に出します（決済の手数料と、銀行への振込の番号つき）。\n\n'+(gstIncluded()?'請求書のCSVの金額はGST込みです。\nXeroに取り込む時は、「金額はGST込み（Tax inclusive）」を選んでください。\n':'')+'勘定科目は、初めは 200（Sales）です。\nカードで受け取ったチップは、「支払いと返金」にだけ、別の行で入ります。\nほかのチップと、多く受け取ったお金は入りません。\nこの分は、会計ソフトで照らし合わせてください。',
 gstBuy:'経費の画面の経費と、決済の手数料にかかるGSTです。\nどちらの数え方でも、支払日で数えます（修正依頼中は除きます）。\nGSTが含まれていない経費は、0です。\n検索した時は、条件に合う予約に付いた経費と手数料だけです。\n\n「！」の付いた経費は、$82.50（GST込み）を超えているのに、GST入りの領収書（Tax invoice）が付いていません。\n経費の画面で領収書を付けてください。',
 gstSales:'お客様からのお金にかかるGSTです。\nGSTのかかる売上（GST込み）と、うちGSTを、税率ごとに並べます。\n\n申告に使う数字は、CSVを会計ソフトに取り込むか、税理士に見せて確かめてください。',
 leads:'初めてのお客様（フラグ「新規」）の受付を、受付日で数えます。\n同じお客様は、何回受け付けても1人です。\n「予約が確定」は、そのうち予約が確定したお客様です。',
 booked:'期間に予約が確定した数です（確定した日で数えます）。\n後でキャンセルされたものも入ります。\n定期の2回目からは、同じ定期の続きなので数えません。',
 askRate:()=>askRateName()+'＝期間に受けた受付のうち、'+(quoteOn()?'見積書を送ったか':'')+'予約が確定したもの÷期間に受けた受付。\n同じ受付どうしで比べるので、100%を超えません。\n定期の2回目からは受付に入りません。',
 backRate:'リピートは、作業が完了した予約のうち、前にも利用があったお客様の予約です。\n前の利用は、フラグ「利用あり」か、期間より前に作業が完了した予約で見ます。',
 jobs:()=>'期間に作業が完了した予約ごとの利益です（作業日で数えます）。\n予約を開いたページの「利益」と同じ数え方です。\n\n利益＝合計金額－原価－人件費－経費\n・合計金額：'+totalWord()+'から返金を引いた額\n・原価：料金明細の原価×数量\n・人件費：作業時間×その日の1時間の人件費（年金〈super〉込み）\n・経費：その予約の受付番号が付いた経費（修正依頼中は除く）\n利益率＝利益÷合計金額',
 plan:'期間のうち昨日までの日を（今日はまだ終わっていないため）、スタッフごとに数えます。\n・予定（シフト）：勤怠管理のシフトの、始まりから終わりまでの時間です。\n・実績（出勤〜退勤）：出勤から退勤までの時間です。\n差＝実績－予定\n\nシフトに休憩の時間は入っていないので、どちらも休憩を含めた長さで比べます。\n当日欠勤・無断欠勤の日は、実績が0になります。\n承認した休暇の日は、シフトがないので数えません。',
 kinds:'出勤・退勤を押した日を、勤務の内訳ごとに分けて数えます（期間のうち今日まで）。\n・勤務：ほかの種類のタイマーを動かしていない時間です。\n・作業：予約のタイマーの時間です。\n・移動・事務などの種類は、設定の「勤怠管理」で決めます。\n\n休憩は給与を払わない時間なので、合計に入りません。\n押していない日（予定だけの日）は入りません。',
};

// The CSV files: 売上 (one row per booking of the period) and GST (one row per document, payment, refund and
// expense, as an accounting program (Xero) takes them in: the date as DD/MM/YYYY, the amount with GST and the GST
// as plain numbers, and Xero's name of the tax rate). Each: {name, blob}.
const csvBlob=lines=>new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
export const csvLink=f=>documentLink(el('a',{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力',download:f.name},'CSV'),URL.createObjectURL(f.blob));
// 対応状況 in the words of 予約一覧's states (its STATUS).
// 対応状況: 予約一覧's own words (STATUS), and キャンセル.
const stateWord=b=>b.status==='cancelled'?'キャンセル':STATUS[statusOf(b)]?.[0]||'';
// keep (optional): the bookings counted (概要's 検索): only theirs.
function salesCsv(from,to,keep=null){
 // A booking whose date is decided again (予約を再開) with money held has its line on the day that money came.
 // A finished booking is on the day its sale counts (saleAt); a cancelled one with a fee, on the day the fee counts (keptAt), else the day it was cancelled.
 const held=b=>round2(taken(b)-(b.refunded||0))>0.004,dayOf=b=>isDone(b)?saleAt(b):b.status==='cancelled'?(keptOf(b)>0.004?keptAt(b):b.cancelAt):b.at;
 const list=sampleBookings().filter(b=>(!keep||keep.has(b))&&(b.at||b.status==='cancelled'?inRange(dayOf(b),from,to):held(b)&&inRange(lastPay(b),from,to))),tipsIn=allTips().filter(x=>inRange(x.t,from,to));
 return {name:'売上_'+from+'_'+to+'.csv',blob:csvBlob([['受付番号','予約日時','お客様','サービス内容',totalWord(),'キャンセル料','受け取った金額','返金','貸し倒れ','支払い方法','広告媒体','フラグ','対応状況','チップ'],
  ...list.map(b=>[b.no,b.at?when(b.at):'',b.name,b.service,...[b.status==='cancelled'?0:amount(b),keptOf(b),taken(b),doneBack(b),b.bad?.sum||0].map(csvSum),[...new Set((b.pays||[]).map(p=>p.how))].join('・'),sourceNameOf(b),flagName(b.flag),stateWord(b),csvSum(sum(tipsIn.filter(x=>x.b===b),x=>x.sum))])])};
}
// 会計ソフトへ渡す形 (1-3): Jobber sends the invoices (with their lines, the client and the sales account the business chose),
// the payments on them and the refunds to Xero (https://help.getjobber.com/hc/en-us/articles/24609570718359-Jobber-and-Xero-Integration ).
// Here the same goes out as files Xero takes in: the invoices of the period (one row a line, the invoice's number on each
// row, the date as DD/MM/YYYY, the line amounts with GST in them, Xero's tax rate per line: GST on Income, or GST Free Income
// for a line marked GST-free; BAS Excluded for a business not registered), and the payments and refunds with the invoice
// they are for, the payment company's fee and payout. Tips and money paid over are not sent, as Jobber does not.
// The sales account: Xero's first sales account (200 Sales) until 設定 has a place for it.
const SALES_ACCOUNT='200';
const taxType=free=>!gstIncluded()?'BAS Excluded':free?'GST Free Income':'GST on Income';
// A bill's lines for Xero: a line partly taxable (a discount over taxable and GST-free lines, a month's visit with GST-free
// lines) is two rows, GST on Income and GST Free Income. The GST of the rows comes to the bill's own GST (1/11 of its taxable
// amount, as the paper says it): the last taxable row takes the cents the rows' own rounding leaves.
function xeroLines(x){
 const rows=x.lines.flatMap(l=>{const v=round2(l.qty*l.unit),taxed=round2(v*l.share),rest=round2(v-taxed);
  if(Math.abs(l.share-1)<0.0001||Math.abs(l.share)<0.0001)return [{name:l.name,qty:l.qty,unit:l.unit,free:Math.abs(l.share)<0.0001,v}];
  return [{name:l.name,qty:1,unit:taxed,free:false,v:taxed},{name:l.name+'（GSTなし）',qty:1,unit:rest,free:true,v:rest}];});
 const taxed=rows.filter(r=>!r.free);
 for(const r of rows)r.gst=gstIncluded()&&!r.free?gstSigned(r.v):0;
 if(gstIncluded()&&taxed.length){const want=x.gst??gstSigned(sum(taxed,r=>r.v)),last=taxed[taxed.length-1];last.gst=round2(last.gst+want-sum(taxed,r=>r.gst));}
 return rows;
}
const gstSigned=v=>v<0?-gstIn(-v):gstIn(v);
function invoiceCsv(from,to,keep=null){
 const rows=invoiceRows().filter(x=>x.status!=='void'&&inRange(x.t,from,to)&&(!keep||keep.has(x.b)));
 return {name:'請求書_Xero_'+from+'_'+to+'.csv',blob:csvBlob([['*ContactName','EmailAddress','*InvoiceNumber','Reference','*InvoiceDate','*DueDate','*Description','*Quantity','*UnitAmount','*AccountCode','*TaxType','TaxAmount','Currency'],
  ...rows.flatMap(x=>xeroLines(x).map(l=>[x.b.name,x.b.mail||'',x.no,x.b.no,ddmmyyyy(x.t),ddmmyyyy(x.due??x.t),l.name,l.qty,csvSum(l.unit),SALES_ACCOUNT,taxType(l.free),csvSum(l.gst),companySnapshot().currency||'AUD']))])};
}
// The bill a payment or a refund is for: that of the paper it is on (onPapers).
const billOf=(rows,{b,month,paper})=>b.old?{no:b.bill}:month||paper?.month?rows.find(x=>x.key===b.series+'|'+(month||paper.month)):rows.findLast(x=>x.b===b&&!['void','month'].includes(x.kind)&&!x.key.includes('|undone|')&&(x.since??-Infinity)===(paper?.since??-Infinity));
function paymentCsv(from,to,keep=null){
 const rows=invoiceRows(),known=new Map(),list=moves(from,to,keep?[...keep]:undefined).flatMap(x=>onPapers(x,known)).map(x=>x.sum<0?{...x,kind:'返金',how:x.by||'',p:{}}:{...x,kind:'支払い'});
 // A tip paid out with the payments (a card's) is a row of its own, on no invoice, so the rows of one payout come to what the bank gets.
 list.push(...tipMoves(from,to,keep?[...keep]:undefined).filter(x=>x.p.payoutId).map(x=>({...x,kind:'チップ'})));list.sort((x,y)=>x.t-y.t);
 return {name:'支払いと返金_'+from+'_'+to+'.csv',blob:csvBlob([['日付（Date）','請求書番号（InvoiceNumber）','受付番号（Reference）','お客様（Contact）','区分','支払い方法','金額（Amount）','決済の手数料（Fee）','銀行への振込の番号（Payout）','銀行への振込日（Payout date）'],
  ...list.map(x=>[ddmmyyyy(x.t),x.tip?'':billOf(rows,x)?.no||'',x.b.no,x.b.name,x.kind,x.how||'',csvSum(x.sum),csvSum(x.fee),x.p.payoutId||'',x.p.payoutDate?ddmmyyyy(x.p.payoutDate):''])])};
}
function gstCsv(basisKey,from,to,keep=null){
 const basis=GST_BASES.find(([k])=>k===basisKey)[1],tax=(free,v,gst)=>[csvSum(v),csvSum(gst),free?'GST Free Income':'GST on Income',basis];
 // A sales line with GST-free lines in it is two rows (GST on Income and GST Free Income), as Xero takes them in.
 return {name:'GST_'+basis+'_'+from+'_'+to+'.csv',blob:csvBlob([['日付（Date）','区分（Type）','番号（Reference）','相手（Contact）','内容（Description）','GST込みの金額（Amount）','GST（Tax amount）','税区分（Tax rate）','数え方（Basis）'],
  ...gstLines(basisKey,from,to).filter(x=>!keep||keep.has(x.b)).flatMap(x=>{const head=free=>[ddmmyyyy(x.t),x.kind==='refund'?'返金':'売上',x.ref||x.b.no,x.b.name,x.label+'：'+itemNames(x.items,free)];
   return [...(Math.abs(x.taxed)>0.004||Math.abs(x.free)<=0.004?[[...head(false),...tax(false,x.taxed,x.gst)]]:[]),...(Math.abs(x.free)>0.004?[[...head(true),...tax(true,x.free,0)]]:[])];}),
  ...gstBuys(from,to).filter(x=>!keep||[...keep].some(b=>b.no===x.no)).map(x=>[ddmmyyyy(x.t),'経費',x.no||x.id,x.vendor||'',x.kind+(x.memo?'：'+x.memo:'')+(x.noInvoice?'（GST入りの領収書なし）':''),csvSum(x.sum),csvSum(x.gst),x.gst?'GST on Expenses':'GST Free Expenses',basis])])};
}

// --- 定時レポート: the reports sent by mail on their own (仕様書/売上管理.md「定時レポート」). One setting for the business:
// which reports go out, the time, and to whom (Jobber's Report Scheduler: recipients one per field; Housecall Pro's
// scheduled reports: a summary, a PDF and a link to the live report). Only the time and the recipients change;
// what a report holds is the same for every business. Each report is sent on the last day of its period, at the
// same time every day (closed days too), and counts that period up to then. The demo keeps the setting for the tab
// and sends nothing (CLAUDE.md 7項); the mail can be looked at as it would go out.
// The first day of the week and the month the financial year begins, from the country (rough-country.js).
const weekStart=()=>countryRule('weekStart'),fyStart=()=>countryRule('fyStart');
const WEEKDAY='日月火水木金土',weekDay=k=>WEEKDAY[(weekStart()+k)%7];
const monthName=m=>(((m%12)+12)%12+1)+'月';
// [key, name, when it is sent, what it counts, this period, the one before]
const EVERY=()=>[['day','日報','毎日','その日の分・今週と今月のここまでの分・翌日の予定','今日','昨日'],['week','週報','毎週'+weekDay(6)+'曜日','その週（'+weekDay(0)+'〜'+weekDay(6)+'）の分','今週','先週'],['month','月報','毎月の最後の日','その月の分','今月','先月'],
 ['first','上半期',monthName(fyStart()+5)+'の最後の日',monthName(fyStart())+'〜'+monthName(fyStart()+5)+'の分','この半期','前の半期'],
 ['second','下半期',monthName(fyStart()+11)+'の最後の日',monthName(fyStart()+6)+'〜'+monthName(fyStart()+11)+'の分','この半期','前の半期'],
 ['year','年報',monthName(fyStart()+11)+'の最後の日','その年度（'+monthName(fyStart())+'〜'+monthName(fyStart()+11)+'）の分','この年度','前の年度']];
const everyOf=k=>EVERY().find(([v])=>v===k);
// 営業時間 of 設定「会社情報」 (read through the module, as the settings screen keeps it).
const hoursNow=()=>settings.businessHours?.()||{start:'09:00',end:'18:00'};
const BEFORE=[1,2,3,4];
const SEND_STORE='rough-report-send';
let sendSetting=null;
// From the start (the week's free trial: seven 日報 and one 週報), 日報 and 週報 go to the business's own address,
// two hours before the day's business ends.
const sendSet=()=>sendSetting??=(()=>{try{const kept=JSON.parse(sessionStorage.getItem(SEND_STORE)||'null');if(kept&&Array.isArray(kept.on))return kept;}catch{/* none kept */}
 return {on:['day','week'],to:[companySnapshot().email||''],time:{how:'before',hours:2,at:'18:00'}};})();
const keepSend=()=>{try{sessionStorage.setItem(SEND_STORE,JSON.stringify(sendSetting));}catch{/* kept until reload */}};
// 「見本を最初に戻す」 (rough-sample-reset): 定時レポート starts again.
addEventListener('rough-sample-reset',()=>{
 try{sessionStorage.removeItem(SEND_STORE);}catch{/* nothing kept */}
 sendSetting=null;
});
const minutesOf=hm=>+hm.slice(0,2)*60+ +hm.slice(3,5),hmOf=n=>{n=Math.max(0,Math.min(23*60+59,n));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
// The time of the day's mails: the end of 営業時間 less the hours chosen, or a set time. 営業時間 is the same on
// every day, so a closed day sends at the time of the business day before it.
const sendTime=(t=sendSet().time)=>t.how==='before'?hmOf(minutesOf(hoursNow().end)-60*t.hours):t.at;
// The whole period of that kind holding the day: the day, its week (Monday to Sunday), month, half or financial year.
function periodOf(every,day){
 const [y,m,d]=partsOf(day);
 if(every==='day')return [day,day];
 if(every==='week'){const w=(new Date(Date.UTC(y,m,d)).getUTCDay()-weekStart()+7)%7;return [cal(y,m,d-w),cal(y,m,d-w+6)];}
 if(every==='month')return [cal(y,m,1),cal(y,m+1,0)];
 const k=(m-fyStart()+12)%12,start=m-k,len=every==='year'?12:6,first=every==='year'?start:start+(k<6?0:6);
 return [cal(y,first,1),cal(y,first+len,0)];
}
// What a mail sent that day counts (its period up to that day), and the same period just before.
const coveredBy=(every,day)=>[periodOf(every,day)[0],day];
const priorOf=(every,from)=>{const [y,m,d]=partsOf(from);return periodOf(every,cal(y,m,d-1));};
const sendsOn=(every,day)=>{if(every==='day')return true;const [y,m,d]=partsOf(day);
 if(every==='week')return new Date(Date.UTC(y,m,d)).getUTCDay()===(weekStart()+6)%7;
 const last=cal(y,m+1,0)===day;return last&&(every==='month'||every==='first'&&m===(fyStart()+5)%12||(every==='second'||every==='year')&&m===(fyStart()+11)%12);};
const companyClock=t=>new Intl.DateTimeFormat('en-GB',{timeZone:companySnapshot().timezone||undefined,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);
// The next send of a report from now; the last one sent by now (the day the example shows).
function sendDay(every,next){
 const today=ymd(NOW),clock=companyClock(NOW),time=sendTime(),[y,m,d]=partsOf(today);
 for(let i=0;i<800;i++){const day=cal(y,m,d+(next?i:-i));if(sendsOn(every,day)&&(day!==today||(next?time>clock:time<=clock)))return day;}
 return today;
}
// The last send by now (the bell's 定時レポートの送信完了・送信失敗, rough-bell.js): {id, day, time, kinds:[[key, name, from, to]], to,
// failed}. The reports sent at the same time make one notice. The demo sends nothing (CLAUDE.md 7項): it reads the setting as
// if sent, and an address on the reserved name .invalid (RFC 2606: never a real address) stands for one the mail bounced from.
export function lastReportSend(){
 const s=sendSet();if(!s.on.length||!s.to.length)return null;
 const time=sendTime(),today=ymd(NOW),clock=companyClock(NOW),[y,m,d]=partsOf(today);
 for(let i=0;i<800;i++){const day=cal(y,m,d-i);if(day===today&&time>clock)continue;const on=s.on.filter(k=>sendsOn(k,day));
  if(on.length){const kinds=on.map(k=>[k,everyOf(k)[1],...coveredBy(k,day)]),failed=s.to.filter(x=>/\.invalid$/i.test(x));
   return {id:day+' '+time+' '+on.join(',')+' '+s.to.join(','),day,time,kinds,to:[...s.to],failed};}}
 return null;
}
export const showSentMail=kind=>mailExample(kind);
const dayTime=(day,time)=>slash(day+'T12:00')+' '+time;
const coverText=(from,to)=>from===to?slash(from+'T12:00'):slash(from+'T12:00')+'〜'+slash(to+'T12:00');
// Every number of a period for the reports by mail, from the parts of this screen and of スキマくんAI
// (profitOf: 売上・経費・人件費・利益, the AI's money; figures: 入金・予約・お客様; mediaRows: 広告の媒体;
// gstLines・gstBuys: GST) and the bookings' own tips (allTips, tipShares): nothing counted again here.
// Tips are kept apart from 売上 and GST (Jobber shows them in their own Tip column and as non-taxable).
// 決済会社からの入金 (Jobber's Payouts: date, status, gross, fees, net; https://help.getjobber.com/hc/en-us/articles/115009611927-Jobber-Payments-Reports ):
// the payments carrying the same payoutId, by the payout's day (payoutDate) in the period, or still to come (入金予定).
// → [{id, day ('YYYY-MM-DD'), status ('upcoming'|'paid'), n, gross, fee, net, list:[{b, p}]}], newest first.
export function payoutRows(from,to){
 const by=new Map(),today=ymd(NOW);
 for(const {b,p} of moves('0000-01-01','9999-12-31'))if(p?.payoutId){const r=by.get(p.payoutId)||{id:p.payoutId,day:p.payoutDate?ymd(p.payoutDate):null,list:[]};
  // One payment of the customer is one, as the payment company counts it: a month paid at once is kept in parts on its visits.
  const same=r.list.find(x=>x.p.t===p.t&&x.p.how===p.how&&(x.b.series||x.b.no)===(b.series||b.no));
  if(same)same.p={...same.p,sum:round2(same.p.sum+p.sum),fee:round2(feeOf(same.p)+feeOf(p))};else r.list.push({b,p,tip:0});by.set(p.payoutId,r);}
 // A tip by card comes in with the payouts: with the payment it was added to (x.p.with), else as a payment of its own.
 for(const {b,p} of tipMoves('0000-01-01','9999-12-31'))if(p.payoutId){const r=by.get(p.payoutId)||{id:p.payoutId,day:p.payoutDate?ymd(p.payoutDate):null,list:[]},one=p.with!=null&&r.list.find(x=>x.b===b&&x.p.t===p.with&&x.p.how===p.how);
  if(one){one.tip=round2(one.tip+p.sum);one.p={...one.p,sum:round2(one.p.sum+p.sum),fee:round2(feeOf(one.p)+feeOf(p))};}else r.list.push({b,p,tip:p.sum});by.set(p.payoutId,r);}
 return [...by.values()].map(r=>{const gross=sum(r.list,x=>x.p.sum),fee=sum(r.list,x=>feeOf(x.p));return {...r,status:r.day&&r.day<=today?'paid':'upcoming',n:r.list.length,gross,fee,net:round2(gross-fee)};})
  .filter(r=>r.day==null||inRange(r.day,from,to)||r.day>today).sort((x,y)=>(y.day||'9').localeCompare(x.day||'9'));
}
// Each person's part of each tip in the period: {no, b, t, day, how, kind 'company' (渡す額: the business took it and
// hands it on) | 'own' (本人の受け取り: taken by the person, as they said), who, sum, paid}. 予約一覧's tipPayouts when it is
// there; until then every part is counted from allTips and tipShares as the business's.
const tipParts=(from,to)=>bookings.tipPayouts?bookings.tipPayouts(from,to):allTips().filter(x=>inRange(x.t,from,to)).flatMap(x=>tipShares(x).filter(s=>s.sum>0.004).map(s=>({no:x.b.no,b:x.b,t:x.t,day:ymd(x.t),how:x.how,kind:x.kind||'company',who:s.who,sum:s.sum,paid:x.paidTo?.[s.who]||null})));
// Per person: 渡す額 (and how much of it is handed over), 本人の受け取り, the total and the number of tips.
function tipPeople(parts){
 const by=new Map();
 for(const x of parts){const r=by.get(x.who)||{who:x.who,company:0,paid:0,own:0,n:0};r[x.kind==='own'?'own':'company']=round2(r[x.kind==='own'?'own':'company']+x.sum);if(x.kind!=='own'&&x.paid)r.paid=round2(r.paid+x.sum);r.n++;by.set(x.who,r);}
 return [...by.values()].map(r=>({...r,sum:round2(r.company+r.own)})).sort((a,z)=>z.sum-a.sum);
}
// → {sales, feeSales, collected, booked, done, avg, leads, askRate, backRate, cancelN, cancelSum, cancels:[{no, name, sum, t, by, b}],
// refundN, refundSum, tipN, tipSum, tipBy:[{who, company, paid, own, sum, n}], tips:[{no, name, sum, t, how, who:[names], b}],
// adAsked, adJobs, adRevenue, adCost, adRoi, media, spent, staff, profit, gst (null without GST), F (figures)}.
// cancels and tips are the very rows cancelN・cancelSum and tipN・tipSum count.
// Also feeSales (what cancellations kept, in sales), fees (payment fees, before tax with GST) and payDays (入金までの日数).
// With GST, sales・spent・staff・profit are before tax (1-1); collected and the lists' sums are the money (GST included).
export function periodNumbers(from,to){
 const F=figures(from,to),P=profitOf(from,to),D=payDaysOf(from,to);
 const refunds=F.pays.filter(x=>x.how==='返金'),cancels=cancelsIn(from,to);
 const tips=allTips().filter(x=>inRange(x.t,from,to)),tipBy=tipPeople(tipParts(from,to));
 const ad=adNumbers(from,to);
 const gst=gstIncluded()?round2(sum(gstLines('accrual',from,to),x=>x.gst)):null;
 return {sales:P.sales,collected:F.collected,booked:F.booked.length,done:F.done.length,avg:F.avg,leads:F.leads.length,askRate:F.askRate,backRate:F.backRate,
  cancelN:cancels.length,cancelSum:sum(cancels,amount),cancels:cancels.map(b=>({no:b.no,name:b.name,sum:amount(b),t:b.cancelAt,by:b.cancelBy||'',b})),refundN:refunds.length,refundSum:round2(-sum(refunds,x=>x.sum)),
  tipN:tips.length,tipSum:sum(tips,x=>x.sum),tipBy,tips:[...tips].sort((x,y)=>x.t-y.t).map(x=>({no:x.b.no,name:x.b.name,sum:x.sum,t:x.t,how:x.how||'',who:x.who||[],b:x.b})),
  adAsked:ad.list.length,adJobs:ad.jobs.length,adRevenue:ad.revenue,adCost:ad.cost,adRoi:ad.roi,media:ad.all,
  spent:P.spent,staff:P.staff,fees:P.fees,profit:P.profit,feeSales:F.feeSales,payDays:D.days,gst,F};
}
// The numbers of a report, in the order of the screen (概要's tiles, then キャンセル・返金・チップ, 広告の媒体,
// 人件費と利益, GST). body: shown in the mail itself ('long': only from 月報 up); the rest go to the PDF and CSV.
const NUMBERS=()=>[
 {k:'sales',label:'売上',kind:'money',body:true},{k:'collected',label:'入金',kind:'money',body:true},{k:'booked',label:'新しい予約',kind:'count',body:true},
 {k:'cancelN',label:'キャンセル',kind:'count',body:true,also:n=>money(n.cancelSum)},{k:'refundSum',label:'返金',kind:'money',body:true,also:n=>n.refundN+'件'},
 {k:'tipSum',label:'チップ',kind:'money',body:true,also:n=>n.tipN+'件'},{k:'adJobs',label:'広告からの予約',kind:'count',body:true,also:n=>money(n.adRevenue)},
 {k:'spent',label:'経費',kind:'money',body:'long'},{k:'staff',label:'人件費',kind:'money',body:'long'},{k:'fees',label:'決済の手数料',kind:'money'},{k:'profit',label:'利益',kind:'money',body:'long'},
 ...(gstIncluded()?[{k:'gst',label:'売上のGST（請求した日）',kind:'money',body:'long'}]:[]),
 {k:'done',label:'作業完了',kind:'count'},{k:'avg',label:'平均単価',kind:'money'},{k:'leads',label:'新しいお客様',kind:'count'},{k:'askRate',label:askRateName(),kind:'rate'},{k:'backRate',label:'リピートの割合',kind:'rate'},
 {k:'feeSales',label:'売上のうちキャンセル料',kind:'money'},{k:'payDays',label:'入金までの日数',kind:'days'},{k:'cancelSum',label:'キャンセルの金額',kind:'money'},{k:'refundN',label:'返金の件数',kind:'count'},{k:'tipN',label:'チップの件数',kind:'count'},
 {k:'adAsked',label:'広告からの受付',kind:'count'},{k:'adRevenue',label:'広告からの予約の金額',kind:'money'},{k:'adCost',label:'広告費',kind:'money'}];
const valueText=(v,kind)=>v==null?'—':kind==='money'?money(v):kind==='rate'?v+'%':kind==='days'?v+'日':v+'件';
// The change from the period before: '+3件（+12%）'; a share only from a period before above 0 (not for a loss); a rate in points.
function diffOf(now,was,kind){
 if(now==null||was==null)return null;
 const d=round2(now-was),sign=d>0?'+':d<0?'−':'±';
 const amount=kind==='money'?money(Math.abs(d)):kind==='rate'?Math.abs(Math.round(d*10)/10)+'ポイント':kind==='days'?Math.abs(Math.round(d*10)/10)+'日':Math.abs(d)+'件';
 return {text:sign+amount.replace(/^−/,''),pct:kind!=='rate'&&kind!=='days'&&was>0&&now>=0&&d!==0?(d>0?'+':'−')+Math.round(Math.abs(d)/Math.abs(was)*100)+'%':''};
}
const diffText=(now,was,kind)=>{const x=diffOf(now,was,kind);return x?x.text+(x.pct?'（'+x.pct+'）':''):'';};
const VS={day:'前日比',week:'前週比',month:'前月比',first:'前の半期比',second:'前の半期比',year:'前年比'};
// The visits of a day ('YYYY-MM-DD'), the ones on 予約スケジュール's table (visits() of rough-calendar-view.js) at the same times:
// [{b, at, kind}] in time order. kind: 'work', 'extra' (日時を追加, agreed), 'planned' (a 定期's still to be made; b is its newest
// booking) or 'survey' (下見, not counted as a booking there). me: only the ones this person goes to; '' for everyone's.
export function visitsOn(date,me=''){
 const out=[],goes=staff=>!me||involves({staff},me),put=(b,at,kind)=>{if(at.slice(0,10)===date)out.push({b,at,kind});};
 for(const b of sampleBookings()){
  if(b.status==='cancelled')continue;
  if(b.survey&&goes(b.survey.staff))put(b,b.survey.at,'survey');
  if(statusOf(b)==='pick'||!b.at)continue;
  if(goes(b.staff))put(b,b.at,'work');
  if(Array.isArray(b.extra))for(const x of b.extra)if(x.ok&&goes(x.staff))put(b,x.at,'extra');
 }
 for(const x of bookings.plannedVisits(date,date))if(goes(x.staff))put(x.b,x.at,'planned');
 return out.sort((p,q)=>p.at.localeCompare(q.at));
}
// The next day of a 日報: what the screens show for it (予約一覧・勤怠・ダッシュボードのお金の期日), from their own parts.
// → {next ('YYYY-MM-DD'), list (its visits as visitsOn has them, without the 下見), surveys (those), working (people on shift), names (theirs),
// open (bookings with no date yet), late, soon (duesNow: invoices past due, due within a day), payLate, paySoon
// (the payment asked before the work, apart)}. Exported for スキマくんAI.
export function nextDayOf(day){
 const [y,m,d]=partsOf(day),next=cal(y,m,d+1);
 const all=visitsOn(next),list=all.filter(v=>v.kind!=='survey'),surveys=all.filter(v=>v.kind==='survey');
const names=people().filter(x=>cameShift(x,next)),working=names.length,open=sampleBookings().filter(b=>b.status!=='cancelled'&&!b.at).length;
 const {late,soon,payLate,paySoon}=duesNow();
 return {next,list,surveys,working,names,open,late,soon,payLate,paySoon};
}
// 週間・月間の途中経過 of a 日報: from the week's (month's) first day to that day, against the same number of days
// of the week (month) before, as a part of a period against the whole of the one before always looks smaller.
function toDate(every,day){
 const [from]=periodOf(every,day),[y,m,d]=partsOf(from),[,,dd]=partsOf(day),days=Math.round((Date.parse(day)-Date.parse(from))/DAY);
 const pf=every==='week'?cal(y,m,d-7):cal(y,m-1,1),plast=every==='week'?cal(y,m,d-7+days):cal(y,m-1,Math.min(dd,new Date(Date.UTC(y,m,0)).getUTCDate()));
 return {from,to:day,pf,pt:plast};
}
const TO_DATE=[['sales','売上','money'],['booked','新しい予約','count'],['collected','入金','money'],['tipSum','チップ','money']];
// The ways to ask スキマくんAI about a report's numbers, one a day: only questions it answers from the same
// parts as the report (its money: 売上・経費・人件費・利益 by period, compared, 経費 by kind).
const AI_ASKS=['今日の売上は、昨日と比べてどう？','今週の売上は、先週と比べてどう？','今月の経費の内訳は？','今月の売上は、先月と比べてどう？','先月の利益は？','今週の利益は、先週と比べてどう？','今月の人件費は？'];
const aiAskOf=day=>AI_ASKS[Math.round(Date.parse(day+'T12:00:00Z')/DAY)%AI_ASKS.length];
export const csvOf=(name,lines)=>({name,blob:csvBlob(lines)});
function reportMail(every,day,to=sendSet().to){
 const e=everyOf(every),[from,toDay]=coveredBy(every,day),[pf,pt]=priorOf(every,from),[,,,,cur]=e,vs=VS[every];
 const now=periodNumbers(from,toDay),was=periodNumbers(pf,pt),due=owedNow(),owedList=due.list,owedSum=due.sum;
 const company=companySnapshot().name||'',time=sendTime(),long=!['day','week'].includes(every),list=NUMBERS();
 const none=!sampleBookings().some(b=>b.got&&ymd(b.got)<=toDay);
 const quiet=!now.sales&&!now.collected&&!now.booked&&!now.done&&!now.cancelN&&!now.refundN&&!now.tipN;
 const said=(k,kind)=>{const x=diffOf(now[k],was[k],kind);return x?vs+' '+x.text+(x.pct?'、'+x.pct:''):'';};
 const ytd=every==='day'?[['week','今週ここまで','先週の同じ日までと比べて'],['month','今月ここまで','先月の同じ日までと比べて']].map(([k,title,word])=>{const r=toDate(k,day);return {title,word,...r,now:periodNumbers(r.from,r.to),was:periodNumbers(r.pf,r.pt)};}):[];
 // The summary at the top: the sample puts it together from the numbers; in production スキマくんAI writes it
 // from the same numbers only (仕様書/売上管理.md「定時レポート」).
 const summary=none?['まだご予約はありません。','予約フォームのリンクを、ホームページやSNSに貼ると、お客様から予約が届きます。']:[
  // One number a line, each a short sentence (the mail is read on a phone; 2026-12-12 本人「改行とか段落…見やすさ」).
  ...(quiet?[cur+'は、新しい予約・作業の完了・入金はありませんでした。']:[now.sales?cur+'の売上は '+money(now.sales)+(gstIncluded()?'（GST抜き）':'')+' です（'+said('sales','money')+'）。':cur+'は、作業の完了がありませんでした。',
   now.booked?'新しい予約は '+now.booked+'件です（'+said('booked','count')+'）。':'',now.collected?'入金は '+money(now.collected)+' です。':''].filter(Boolean)),
  ...(now.cancelN||now.refundN?[[now.cancelN?'キャンセルが '+now.cancelN+'件':'',now.refundN?'返金が '+now.refundN+'件（'+money(now.refundSum)+'）':''].filter(Boolean).join('、')+'ありました。']:[]),
  ...ytd.slice(0,1).filter(x=>x.from<x.to).map(x=>'今週ここまでの売上は '+money(x.now.sales)+'（'+x.word+' '+diffText(x.now.sales,x.was.sales,'money')+'）です。'),
  owedList.length?'未払いは '+owedList.length+'件（'+money(owedSum)+'）です。':'未払いはありません。',
  ...(long?['利益は '+money(now.profit)+' です（'+(gstIncluded()?'GST抜きで、':'')+'経費・人件費・決済の手数料を引いた額）。']:[])];
 const line=(k,v,c)=>[el('dt',{text:k}),el('dd',{},el('strong',{text:v}),c?el('span',{text:'　'+c}):null)];
 // Main numbers that are 0 now and before (no キャンセル either day) are left to the attachments.
 const shown=list.filter(n=>(n.body===true||n.body==='long'&&long)&&(['sales','collected','booked'].includes(n.k)||now[n.k]||was[n.k]));
 const main=el('dl',{class:'rough-rep-mailfacts'},...shown.map(n=>line(n.label,valueText(now[n.k],n.kind)+(n.also?'・'+n.also(now):''),vs+' '+diffText(now[n.k],was[n.k],n.kind))),
  line('未払い',owedList.length+'件・'+money(owedSum),'このメールを送った時の金額'));
 const ytdBlocks=ytd.flatMap(x=>[el('div',{class:'rough-mail-sep',text:x.title+'（'+slash(x.from+'T12:00').slice(5)+'〜'+slash(x.to+'T12:00').slice(5)+'）'}),
  el('dl',{class:'rough-rep-mailfacts'},...TO_DATE.map(([k,label,kind])=>line(label,valueText(x.now[k],kind),x.word+' '+diffText(x.now[k],x.was[k],kind))))]);
 let plan=[];
 if(every==='day'){const n=nextDayOf(day),first=l=>{const v=l.find(v=>!bookings.isAnytime(v.at));return v?'最初は '+v.at.slice(11,16):'';},wd=WEEKDAY[new Date(n.next+'T12:00:00Z').getUTCDay()];
  plan=[el('div',{class:'rough-mail-sep',text:'明日 '+slash(n.next+'T12:00').slice(5)+'（'+wd+'）の予定'}),
   el('dl',{class:'rough-rep-mailfacts'},
    line('予約',n.list.length?n.list.length+'件':'なし',first(n.list)),
    ...(n.surveys.length?[line('下見',n.surveys.length+'件',first(n.surveys))]:[]),
    ...(soloStaff()?[]:[line('出勤',n.working+'人')]),
    line('日時未確定の予約',n.open+'件'),
    line('請求書の期日',dueWords(n.late,n.soon)),
    ...(n.payLate.length||n.paySoon.length?[line('支払いの期日',dueWords(n.payLate,n.paySoon))]:[]))];}
 // The attachments: every number in the PDF and in a CSV, with 広告の媒体 and チップ by person.
 const rows=list.map(n=>[n.label,valueText(now[n.k],n.kind),valueText(was[n.k],n.kind),diffText(now[n.k],was[n.k],n.kind)||'—']);
 const mediaLines=now.media.filter(r=>r.k||r.list.length).map(r=>{const p=was.media.find(x=>x.k===r.k);return [mediumName(r.k),r.list.length+'件',r.jobs.length+'件',money(r.revenue),r.cost==null?'—':money(r.cost),diffText(r.jobs.length,p?p.jobs.length:0,'count')||'—'];});
 const nums=csvOf('集計の数字_'+e[1]+'_'+from+'_'+toDay+'.csv',[['項目',cur+'（'+from+'〜'+toDay+'）',e[5]+'（'+pf+'〜'+pt+'）',vs],...rows,[],['広告媒体','受付','予約','予約の金額','広告費','予約の'+vs],...mediaLines,[],['チップ（人ごと）','渡す額','スタッフが直接もらった額（申告）','合計'],...now.tipBy.map(x=>[x.who,csvSum(x.company),csvSum(x.own),csvSum(x.sum)])]);
 const pdfName=e[1]+'_'+from+'_'+toDay+'.pdf',files=[nums,salesCsv(from,toDay),...(gstIncluded()?[gstCsv('accrual',from,toDay)]:[])];
 const docTable=(heads,body,empty)=>el('table',{class:'rough-doc-table rough-rep-doctable'},el('thead',{},el('tr',{},heads.map(h=>el('th',{text:h})))),
  el('tbody',{},body.length?body.map(r=>el('tr',{},r.map(c=>el('td',{text:c})))):el('tr',{},el('td',{text:empty}),...heads.slice(1).map(()=>el('td')))));
 const pdf=()=>{const pays=now.F.pays.filter(x=>x.how!=='返金'),methods=[...new Set(pays.map(x=>x.how))].map(how=>{const l=pays.filter(x=>x.how===how);return [how,l.length+'件',money(sum(l,x=>x.sum))];});
  return el('div',{class:'rough-doc-page rough-doc-a4 rough-rep-pdf'},
   el('div',{class:'rough-doc-head'},el('div',{},el('div',{class:'rough-doc-title-big',text:e[1]}),el('div',{text:coverText(from,toDay)})),el('div',{class:'rough-doc-issuer',text:company})),
   el('div',{class:'rough-doc-caption',text:'集計'}),docTable(['項目',cur,e[5],vs],rows,''),
   el('div',{class:'rough-doc-caption',text:'広告媒体'}),docTable(['媒体','受付','予約','予約の金額','広告費',vs],mediaLines,'この期間の受付はありません。'),
   el('div',{class:'rough-doc-caption',text:'チップ（人ごと・売上とは別）'}),docTable(['スタッフ','渡す額','スタッフが直接もらった額','合計'],now.tipBy.map(x=>[x.who,money(x.company),money(x.own),money(x.sum)]),'この期間のチップはありません。'),
   el('div',{class:'rough-doc-caption',text:'入金（支払い方法別）'}),docTable(['支払い方法','件数','金額'],methods,'この期間の入金はありません。'),
   el('p',{class:'rough-doc-note',text:'作成：'+dayTime(day,time)+'（'+(companySnapshot().timezone||'')+'）'}));};
 const attach=el('div',{class:'rough-rep-attach'},button([pdfMark(20),' '+pdfName],()=>roughDialog(pdfName,el('div',{class:'rough-rep-pdfbox'},pdf()),{width:780}),{class:'rough-link-button'}),
  ...files.map(f=>documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),URL.createObjectURL(f.blob))));
 return el('div',{class:'rough-mail rough-rep-mail'},
  el('div',{class:'rough-mail-head'},el('div',{text:'宛先：'+to.join(', ')}),el('div',{text:'件名：'+e[1]+'（'+coverText(from,toDay)+'）｜'+company}),el('div',{text:'送信：'+dayTime(day,time)})),
  el('div',{class:'rough-rep-summary'},summary.map(t=>el('p',{text:t}))),
  none?el('div',{class:'rough-mail-links'},el('a',{class:'rough-mail-button',href:'#/settings/?rough=1&panel=ads',text:'予約フォームのリンクを作る'})):[main,...ytdBlocks,...plan,
   el('div',{class:'rough-mail-links'},el('a',{class:'rough-mail-button',href:'#/reports/?rough=1',text:'集計レポートを開く'})),
   el('div',{class:'rough-mail-sep',text:'添付（ほかの数字と、くわしい表）'}),attach],
  el('div',{class:'rough-rep-aibox'},el('p',{text:'ご不明な点は、管理画面のスキマくんAIにお尋ねください。\n答えられる範囲で、詳しい内訳をお示しします。'}),
   el('p',{class:'rough-rep-aiask',text:'聞き方の例：「'+aiAskOf(day)+'」'}),
   el('a',{class:'rough-rep-ailink',href:'#/dashboard/?rough=1&ai=1',text:'スキマくんAIに聞く'})),
  el('p',{class:'rough-mail-foot',text:'このメールは、設定の「定時レポート」で送っています。\n送り先・時刻の変更や停止は、設定の「定時レポート」からできます。'}));
}
// The example of a mail: any report on any day (a day before the first booking shows a business just started).
function mailExample(first){
 const pick=el('select',{'aria-label':'レポート'},EVERY().map(([v,l])=>el('option',{value:v},l)));pick.value=first;
 const day=el('input',{type:'date','aria-label':'見本の日'});day.value=sendDay(first,false);
 const slot=el('div');
 const draw=()=>slot.replaceChildren(reportMail(pick.value,day.value||ymd(NOW)));
 pick.addEventListener('change',()=>{day.value=sendDay(pick.value,false);draw();});day.addEventListener('change',draw);draw();
 roughDialog('メールの見本',el('div',{},el('div',{class:'rough-rep-mailpick'},pick,dateBox(day)),slot),{width:680,tip:TIP.reportMail,quietOnTop:true});
}
const MAIL_RE=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
// 定時レポート (設定): as Jobber's Report Scheduler (opened from Apps, away from the reports:
// https://help.getjobber.com/en/articles/report-scheduler-app ) and Square's sales summary mails (Account & Settings >
// Notifications), the mails are set in 設定, with the save behaviour of its forms (CLAUDE.md 6項「保存の動き」).
export function reportMailPanel(){
 const h=hoursNow(),form=el('div',{class:'rough-form rough-rep-schedform'}),status=el('span',{role:'status',class:'rough-saved'});
 let boxes=[],how,at,rows,ft,fto,next;
 const timeNow=()=>{const s=sendSet();return how.value==='at'?{how:'at',hours:s.time.hours||2,at:at.value}:{how:'before',hours:+how.value.slice(1),at:at.value||'18:00'};};
 const checked=()=>boxes.filter(x=>x.checked).map(x=>x.value);
 const sync=()=>{at.hidden=how.value!=='at';const on=checked(),t=sendTime(timeNow());
  next.textContent=(how.value==='at'?'':'営業時間 '+h.start+'〜'+h.end+' → '+t+' に送ります。')+(on.length&&t?'次に送る：'+on.map(k=>{const save=sendSetting;sendSetting={...sendSet(),time:timeNow()};const d=sendDay(k,true);sendSetting=save;return everyOf(k)[1]+' '+slash(d+'T12:00').slice(5);}).join('・'):'');};
 // Draws the form from the setting kept (on opening and on キャンセル).
 function fill(){
  const s=sendSet();
  boxes=EVERY().map(([v])=>{const x=el('input',{type:'checkbox',name:'send',value:v});x.checked=s.on.includes(v);return x;});
  const list=el('div',{class:'rough-rep-sendlist'},EVERY().map(([,l,when,what],i)=>el('label',{class:'rough-check rough-rep-sendrow'},boxes[i],el('strong',{text:l}),el('span',{text:when+'・'+what}))));
  how=el('select',{'aria-label':'送る時刻'},...BEFORE.map(n=>el('option',{value:'b'+n},'営業終了の'+n+'時間前')),el('option',{value:'at'},'時刻を自分で決める'));
  how.value=s.time.how==='before'?'b'+s.time.hours:'at';
  at=el('input',{type:'time',step:'900','aria-label':'自分で決める時刻'});at.value=s.time.at||'18:00';
  rows=el('div',{class:'rough-rep-tolist'});
  const addTo=v=>{const x=el('input',{type:'email',placeholder:'name@example.com','aria-label':'送り先のメールアドレス'});x.value=v||'';
   const row=el('div',{class:'rough-rep-torow'},x,button(icon('times'),()=>{if(rows.children.length>1)row.remove();else x.value='';sync();},{class:'rough-icon-button',title:'外す','aria-label':'外す'}));rows.append(row);return x;};
  (s.to.length?s.to:[companySnapshot().email||'']).forEach(addTo);
  const more=button([icon('plus'),' 送り先を足す'],()=>addTo('').focus(),{class:'rough-link-button rough-rep-more'});
  next=el('p',{class:'root-setting-help'});
  const fr=field('送るレポート',list,600,null,TIP.schedule());
  ft=field('送る時刻',el('div',{class:'rough-rep-timerow'},how,at),600,null,'時刻は会社の時間帯（'+(companySnapshot().timezone||'')+'）です。\n定休日も同じ時刻に送ります。\n週報・月報などは、期間の最後の日の同じ時刻に送ります。\n\n変えられるのは時刻だけです。\nレポートの中身は、どの事業所も同じです。');
  fto=field('送り先',el('div',{},rows,more),600,null,'メールアドレスは、スタッフでなくても入れられます（会計士など）。\n1つの欄に1つずつ入れます。');
  form.replaceChildren(fr,ft,next,fto);sync();
 }
 fill();
 form.addEventListener('change',sync);form.addEventListener('input',e=>{if(e.target===at)sync();});
 const watch=settings.watchForm(form);
 const save=button([icon('save'),' 定時レポートを保存'],()=>{
  status.textContent='';ft.setError('');fto.setError('');
  if(how.value==='at'&&!at.value){ft.setError('時刻を入れてください。');at.focus();return;}
  const inputs=[...rows.querySelectorAll('input')],vals=inputs.map(x=>x.value.trim()),bad=inputs.find((x,i)=>vals[i]&&!MAIL_RE.test(vals[i]));
  if(bad){fto.setError('メールアドレスの形を確かめてください：'+bad.value.trim());bad.focus();return;}
  const to=[...new Set(vals.filter(Boolean))],on=checked();
  if(on.length&&!to.length){fto.setError('送り先のメールアドレスを入れてください。');inputs[0].focus();return;}
  sendSetting={on,to,time:timeNow()};keepSend();fill();watch.saved();status.textContent=on.length?'✓ 保存しました':'✓ 定時レポートを止めました';},{class:'primary'});
 const cancel=button('キャンセル',async()=>{const changed=watch.dirty();if(!await settings.askLeave(changed?'保存せずに、入力を元に戻しますか？':'入力をやめますか？',changed))return;fill();watch.saved();status.textContent=changed?'入力を元に戻しました':'';});
 // メールの見本 is a side way (light grey): the mail of the setting kept, not of the form not saved yet.
 const sample=button([icon('envelope'),' メールの見本'],()=>mailExample(checked()[0]||'day'),{class:'rough-side'});
 return el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'report-mail'},...settings.pageHead('定時レポート','集計レポートの数字を、決めた時刻にメールで送ります。\n日報・週報・月報などがあります。'),
  el('div',{class:'rough-sub-inline'},sample),form,el('div',{class:'root-setting-actions'},cancel,save,status));
}

// --- The screen: six tabs (2026-12-16, the pictures the owner chose; every figure and list of the eight tabs before is in them).
// 勤務時間・勤怠・チップ・締め are the contents of スタッフ, changed by its strip of numbers. The old addresses (?tab=hours, tips, attendance;
// hours with &view=close) open the same content inside it. Drawn with rough-report-parts.js.
const OLD_TABS={hours:'hours',tips:'tips',attendance:'att'};
const STAFF_VIEWS=['hours','cost','att','tips','close'];
// Periods that step by the calendar; the others step by their own length.
const STEP_BY={month:3,lastmonth:3,quarter:4,lastquarter:4,year:5,fy:6,lastfy:6};
export function stepped(preset,from,to,n){
 const [y,m,d]=partsOf(from),by=STEP_BY[preset];
 if(by===3)return [at(y,m+n,1),at(y,m+n+1,0)];
 if(by===4)return [at(y,m+3*n,1),at(y,m+3*n+3,0)];
 if(by===5)return [at(y+n,0,1),at(y+n,11,31)];
 if(by===6)return [at(y+n,fyStart(),1),at(y+n+1,fyStart(),0)];
 const len=Math.round((Date.parse(to)-Date.parse(from))/DAY)+1;return [at(y,m,d+n*len),at(y,m,d+n*len+len-1)];
}
// The period in words: 12月, 10月〜12月, 2025年7月〜2026年6月, 12月1日〜5日.
export function spanTitle(from,to){
 const [y0,m0,d0]=partsOf(from),[y1,m1]=partsOf(to),Y=partsOf(ymd(NOW))[0],far=y0!==Y||y1!==Y;
 if(d0===1&&to===at(y1,m1+1,0)){const a=(far?y0+'年':'')+(m0+1)+'月';return y0===y1&&m0===m1?a:a+'〜'+(y1===y0?'':y1+'年')+(m1+1)+'月';}
 return far?from.replaceAll('-','/')+'〜'+to.replaceAll('-','/'):periodTitle(from,to);
}
// Money in whole dollars (charts, and the number of the period before); money() is the exact one.
export const whole=v=>money(Math.round(v)).replace(/\.00$/,'');
const axisMoney=v=>v>=1e4?'$'+Math.round(v/100)/10+'k':'$'+Math.round(v).toLocaleString('en-US');
// ▲ 13% against the period before: by share (default), by points ('pt') or by the count itself (a unit). '' where it cannot be said.
export function moveOf(now,was,by=''){
 if(now==null||was==null)return '';
 const d=round2(now-was),mark=d>0?'▲ ':d<0?'▼ ':'± ';
 if(by)return mark+Math.round(Math.abs(d)*10)/10+(by==='pt'?'ポイント':by);
 const share=was?Math.round(Math.abs(d)/Math.abs(was)*100):0;return was?(share?mark:'± ')+share+'%':'';
}
const strong=text=>el('td',{class:'is-num is-strong',text});
const listOf=(cols,list,opts)=>sheet(cols.map(([h,,cls,w])=>[h,cls,w]),list.map(r=>el('tr',{},cols.map(([,f,cls])=>{const v=f(r);return el('td',{class:cls||''},v??'—');}))),opts);
const AGES=[['期日の前',n=>n<=0,AGE_HUE[0]],['1〜30日',n=>n>0&&n<=30,AGE_HUE[1]],['31〜60日',n=>n>30&&n<=60,AGE_HUE[2]],['61〜90日',n=>n>60&&n<=90,AGE_HUE[3]],['91日以上',n=>n>90,AGE_HUE[4]]];

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 // 広告の媒体 was a tab here: its old address opens 広告媒体.
 if(query.get('tab')==='ads'&&role==='company_admin')return {title:'集計レポート',titleIcon:'chart-bar',node:el('section'),dispose(){},mount(){location.replace('#/ads/?rough=1');}};
 const node=el('section',{class:'bookings-content rough-tool rough-reports rough-rx'});
 const [f0,t0]=rangeOf('month'),admin=isAdmin(role);
 // スタッフ (who worked how long, 勤怠, チップ, 締め): 管理者権限以上 only, not shown to the others at all; 遅刻・欠勤 not for a business of one.
 const TABS=()=>[['sales','概要'],['labour','人件費と利益'],['bills','請求と入金'],...(gstIncluded()?[['gst','GST']]:[]),...(admin?[['staff','スタッフ']]:[])];
 const asked=query.get('tab'),first=OLD_TABS[asked]?'staff':asked,open=TABS().some(([k])=>k===first);
 const view={preset:'month',from:f0,to:t0,chosen:false,tab:open?first:'sales',kpi:{sales:'sales',bills:'owed',staff:asked==='hours'&&query.get('view')==='close'?'close':OLD_TABS[asked]||(STAFF_VIEWS.includes(query.get('view'))?query.get('view'):'hours')},
  line:'sum',list:{sales:'day',labour:'jobs',bills:'bills',gst:'sale',hours:'staff'},basis:'accrual',flt:structuredClone(FIND),att:{months:TREND_SPAN,sort:'offRate',dir:'desc',who:''},job:{sort:'at',dir:'desc'},year:{year:yearNow(staffDay(new Date(NOW))),kind:'days'}};
 const payroll=payrollPanel({me,paint:()=>paint()});let closing=null;
 const prev=()=>before(view.preset,view.from,view.to),wasName=()=>{const p=prev(),t=p?spanTitle(...p):'';return /^(\d+年)?\d+月$/.test(t)?t:'前の期間';};
 const until=()=>{const t=ymd(NOW);return view.to<t?view.to:t;};
 // As 勤怠管理 (2026-12-23 本人「配置は新しく、角は丸いまま」): the tabs and CSV in the page's head, beside the name and before 更新; row 1
 // over the figures: the period as the heading (bold, ⌄), ← → and the way back to now, and at the right end what changes the tab's
 // view (締め's 週・2週・月, GST's way of counting, 検索).
 const headTabs=el('div',{class:'rough-rep-headtabs'}),headCsv=el('span');
 const bar=el('div',{class:'rough-rep-bar rx-bar'}),body=el('div',{class:'rough-rep-body'});
 const setPeriod=(preset,from,to)=>{view.preset=preset;view.from=from;view.to=to;view.chosen=true;paint();};
 // Until a period is chosen, every tab opens on this month.
 const usual=()=>{if(view.chosen)return;view.preset='month';[view.from,view.to]=rangeOf(view.preset);};
 function pickPeriod(anchor){
  const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to}),err=el('p',{class:'rx-empty',hidden:true,role:'alert'});let win=null;
  const say=t=>{err.textContent=t;err.hidden=!t;},told=()=>say(from.wrong||to.wrong||'');[from,to].forEach(x=>x.addEventListener('change',told));
  const go=()=>{told();if(!err.hidden){(from.wrong?from:to).focus();return;}if(!from.value||!to.value||to.value<from.value){err.textContent=!from.value||!to.value?'始めと終わりの日を入れてください。':'終わりの日は、始めの日と同じか、それより後にしてください。';err.hidden=false;(from.value?to:from).focus();return;}win.close();setPeriod('custom',from.value,to.value);};
  const now=view.from+view.to,list=PRESETS.filter(([k])=>k!=='custom').map(([k,l])=>{const r=rangeOf(k);return button(l,()=>{win.close();setPeriod(k,...r);},{class:r.join('')===now?'is-on':''});});
  win=openBeside(anchor,()=>roughDialog('期間',el('div',{},el('div',{class:'rx-presets'},list),el('div',{class:'rx-dates'},dateBox(from,{say:told}),'〜',dateBox(to,{say:told})),err,button('この日付にする',go,{class:'rough-side'})),{width:348}));
 }
 // 遅刻・欠勤 counts over its own months (直近3か月…, as スキマくんAI says them), chosen in the same place as the period.
 const spanWord=()=>TREND_SPANS.find(([v])=>v===view.att.months)[1];
 function pickSpan(anchor){let win=null;const list=TREND_SPANS.map(([v,l])=>button(l,()=>{win.close();view.att.months=v;paint();},{class:v===view.att.months?'is-on':''}));
  win=openBeside(anchor,()=>roughDialog('数える期間',el('div',{class:'rx-presets'},list),{width:348,tip:'昨日までの勤怠の記録を数えます。\n前の同じ長さの期間と比べます。'}));}
 // The way back to now, in the length shown (勤怠管理's 今日・今週・今月度): a period gone by goes back to its own of now.
 const NOW_WORD={today:'今日',yesterday:'今日','30':'今日','12m':'今日',week:'今週',lastweek:'今週',quarter:'今の四半期',lastquarter:'今の四半期',year:'今年',fy:'今の年度',lastfy:'今の年度'};
 const NOW_OF={yesterday:'today',lastweek:'week',lastmonth:'month',custom:'month',lastquarter:'quarter',lastfy:'fy'};
 function periodPart(){
  if(closing)return el('div',{class:'rx-ctl'},closing.heading,closing.back,closing.next,closing.now);
  const att=view.tab==='staff'&&view.kpi.staff==='att';
  const word=el('span',{text:att?spanWord():view.preset==='all'?'すべて':spanTitle(view.from,view.to)}),head=periodHeading(word,()=>(att?pickSpan:pickPeriod)(head));head.setAttribute('aria-label',(att?'数える期間':'期間')+'を選ぶ：'+word.textContent);head.title=word.textContent;
  const [back,now,next]=stepButtons(n=>{if(n){setPeriod(view.preset,...stepped(view.preset,view.from,view.to,n));return;}const k=NOW_OF[view.preset]||view.preset;setPeriod(k,...rangeOf(k));},NOW_WORD[view.preset]||'今月');
  markSteps(head,back,next);
  // 遅刻・欠勤 (its own months) and すべて have no steps: their places are kept, so the row stands still.
  if(att||view.preset==='all')for(const x of [back,now,next])x.classList.add('is-blank');
  return el('div',{class:'rx-ctl'},head,back,next,now);
 }
 // The row's right end: what changes this tab's view.
 function rowEnd(){
  if(closing)return [closing.lengths];
  if(view.tab==='gst')return [partSwitch(GST_BASES,view.basis,v=>{view.basis=v;paint();},'数え方'),infoTip('・'+TIP.gstAccrual+'\n\n・'+TIP.gstCash+'\n\n初めは「請求した日で数える」です。','数え方の説明'),...filterButton()];
  return filterButton();
 }
 function csv(){
  if(view.tab==='gst')return csvLink(gstCsv(view.basis,view.from,view.to,bookingOn()?kept():null));
  if(view.tab==='bills')return csvLink(billsCsv());
  // ▾ only where there is more than one file to choose.
  if(view.tab==='sales')return button(['CSV',icon('chevron-down')],exportDialog,{class:'rough-side rough-rep-csv','aria-haspopup':'dialog','aria-label':'CSVを出力',title:'CSVを出力'});
  if(view.tab==='labour')return csvLink(labourCsv());
  if(view.tab!=='staff')return csvLink(salesCsv(view.from,view.to,bookingOn()?kept():null));
  if(closing)return closing.csv;
  if(view.kpi.staff==='att')return csvLink(attCsv());
  if(view.kpi.staff==='tips')return csvLink(csvOf('チップ_'+view.from+'_'+view.to+'.csv',[['日付','受付番号','スタッフ','区分','受け取り方法','金額','渡した日'],...tipParts(view.from,view.to).map(x=>[x.day,x.no,x.who,x.kind==='own'?'スタッフが直接もらった額（申告）':'渡す額',x.how||'',csvSum(x.sum),x.paid?ymd(x.paid.t):''])]));
  return null;
 }
 // 人件費と利益: the figures of 売上から利益まで, then the table shown (予約ごとの利益, or スタッフ別の人件費), as on the screen.
 function labourCsv(){
  const N=profitOf(view.from,view.to),ex=gstIncluded()?'（GST抜き）':'',name='人件費と利益_'+view.from+'_'+view.to+'.csv';
  const top=[['売上'+ex,csvSum(N.sales)],['人件費',csvSum(N.staff)],['経費'+ex,csvSum(N.spent)],['決済の手数料'+ex,csvSum(N.fees)],['利益'+ex,csvSum(N.profit)],[]];
  if(view.list.labour!=='jobs')return csvOf(name,[...top,['スタッフ','人件費','給与の種類','給与の金額','数えた日数','数えた時間'],...[...N.rows].sort((a,b)=>(b.cost??-1)-(a.cost??-1)).map(r=>[formerName(r.s),r.cost==null?'':csvSum(r.cost),r.s.pay?PAY_HOW[r.s.pay.how]:'',r.s.pay?csvSum(r.s.pay.rate):'',r.w.days,round2(r.w.hours)])]);
  const list=figures(view.from,view.to).done.map(b=>({b,...jobProfit(b)})).sort((x,y)=>saleTime(x.b)-saleTime(y.b));
  return csvOf(name,[...top,['受付番号','作業日','お客様','合計金額','原価','人件費','経費','利益','利益率'],...list.map(x=>[x.b.no,ymd(saleAt(x.b)),x.b.name,csvSum(x.price),csvSum(x.cost),csvSum(x.labor),csvSum(x.spent),csvSum(x.profit),x.rate==null?'':(x.rate<0?'-':'')+Math.abs(x.rate).toFixed(1)+'%'])]);
 }
 // 書き出し of 概要 (Jobber's Export): the sales by booking, and for the accounting program the invoices and the payments.
 function exportDialog(){
  const keep=bookingOn()?kept():null,files=[['売上（予約ごと）',salesCsv(view.from,view.to,keep)],['請求書（会計ソフト用・Xero）',invoiceCsv(view.from,view.to,keep)],['支払いと返金（会計ソフト用）',paymentCsv(view.from,view.to,keep)]];
  const list=el('div',{class:'rough-rep-exports'},files.map(([label,f])=>el('div',{class:'rough-rep-export'},el('span',{text:label}),documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),URL.createObjectURL(f.blob)))));
  roughDialog('CSVを出力',el('div',{},el('p',{class:'rough-rep-count',text:coverText(view.from,view.to)}),list),{width:640,tip:TIP.exportAll()});
 }
 // 検索 (Housecall Pro's report Filter: the dates, lead source, tags, status, employee, job type and amount; Jobber's and
 // ServiceTitan's filters are a report's own): the window every list shares (rough-find.js), with 予約一覧's conditions and those
 // only a report asks. 概要 and 請求と入金 count from the bookings found; the other tabs count what is not a booking's (人件費・
 // 経費・GST・勤怠・広告費), as Jobber's Timesheets and Taxation reports have no job filters, so 「検索」 is not there.
 const FINDS=['sales','bills','gst'],SEARCHED=()=>FINDS.includes(view.tab);
 const WEEK=()=>[...Array(7).keys()].map(i=>String((weekStart()+i)%7)).map(d=>[d,WEEKDAY[d]]);
 function findRows(){
  const all=sampleBookings(),rows=bookingFinds(all,STATUS_PICKS).filter(r=>!(soloStaff()&&r.key==='staff'));
  const at=(key,...more)=>rows.splice(rows.findIndex(r=>r.key===key||r.keys?.[0]===key)+1,0,...more);
  const hows=[...new Set(all.flatMap(b=>(b.pays||[]).map(p=>p.how)))].filter(Boolean).sort().map(x=>[x,x]);
  at('doneFrom',{kind:'many',key:'days',label:'曜日',options:WEEK(),tip:'予約日時の曜日です。'},
   {kind:'range',keys:['hourMin','hourMax'],label:'時間帯',after:'時',tip:'予約日時の始まりの時刻です。\n9時〜12時で、9:00〜12:59に始まる予約が出ます。'});
  at('pay',{kind:'many',key:'how',label:'支払い方法',options:hows,tip:'その方法で支払われた予約です。'});
  rows.push({kind:'range',keys:['countMin','countMax'],label:'利用回数',after:'回',tip:'お客様の利用回数です（顧客名簿と同じ数え方）。\nその回数のお客様の予約が出ます。'},
   {kind:'one',key:'repeat',label:'お客様',options:[['','指定しない'],['new','初めて'],['back','2回目から']],tip:'・初めて：その予約より前に、作業完了した予約のないお客様です。\n・2回目から：前に作業完了した予約があるか、フラグが「利用あり」のお客様です。'},
   ...(recurringOn()?[{kind:'one',key:'kind',label:'1回だけと定期',options:[['','指定しない'],['once','1回だけ'],['series','定期']]}]:[]),
   ...(view.tab==='bills'?[{kind:'one',key:'billOn',label:'期間に使う日付',options:[['','発行日'],['due','期日'],['paidAt','支払われた日']],tip:'請求書の一覧が、期間に入る請求書をこの日付で選びます。'},
    {kind:'one',key:'billStatus',label:'請求書の状態',options:[['','指定しない'],...Object.entries(INV_STATUS)]}]:[]));
  return rows;
 }
 // The conditions on (for the count on 「検索」), and those that choose bookings (請求書の一覧's own two choose bills, not bookings).
 const BILL_ONLY=['billOn','billStatus'],narrowed=()=>SEARCHED()?findCount(findRows(),view.flt):0,bookingOn=()=>SEARCHED()&&findCount(findRows().filter(r=>!BILL_ONLY.includes(r.key)),view.flt)>0;
 let keptList=null;const kept=()=>keptList??=new Set(pool(bookingOn()?view.flt:null));
 // figures, slotsOf and the lists take flt only while a condition is on, so without one they count as everywhere else.
 const flt=()=>bookingOn()?view.flt:undefined,allOwed=F=>bookingOn()?F.all:[...F.all,...oldDebts()];
 const finder=findButton(()=>findDialog({tip:'条件を入れて、集計する予約を絞ります。\n\n① 分かっている条件だけを入れます。\n② 「検索」を押します。\n\n当てはまる予約だけで、数字・グラフ・表・CSVを数え直します。\n条件を2つ以上入れると、全部に当てはまる予約だけを数えます。\n期間は、上の日付のままです。',
  rows:findRows(),values:view.flt,blank:FIND,onFind(f){view.flt=f;paint();}}));
 const conditions=findConditions(()=>findWords(findRows(),view.flt,Number(ymd(NOW).slice(0,4))),keys=>{view.flt={...view.flt,...Object.fromEntries(keys.map(k=>[k,structuredClone(FIND[k])]))};paint();},openMenu);
 function filterButton(){
  if(!SEARCHED())return [];
  finder.say(narrowed());conditions.say();return [conditions.node,finder.node];
 }
 const press=k=>{view.kpi[view.tab]=k;paint();};
 const tableSwitch=(key,list)=>{if(!list.some(([k])=>k===view.list[key]))view.list[key]=list[0][0];return partSwitch(list,view.list[key],v=>{view.list[key]=v;paint();},'表の種類');};
 const toTable=(key,k)=>()=>{view.list[key]=k;paint();body.querySelector('.rx-list')?.scrollIntoView({block:'start',behavior:'smooth'});};
 const toTab=(tab,kpi)=>()=>{view.tab=tab;if(kpi)view.kpi[tab]=kpi;usual();paint();scrollTo(0,0);};

 // 概要: the strip 売上・入金・新しい予約・平均単価・成約率 (the one pressed is drawn under it), the cards of where the sales came from and what
 // is still owed, and the tables.
 function sales(){
  const F=figures(view.from,view.to,flt()),p=prev(),P=p?figures(...p,flt()):null,pn=wasName(),saleHead=gstIncluded()?'売上（GST抜き）':'売上';
  const long=(Date.parse(view.to)-Date.parse(view.from))/DAY>62,by=view.line==='month'||(Date.parse(view.to)-Date.parse(view.from))/DAY>=400||view.line==='sum'&&(Date.parse(view.to)-Date.parse(view.from))/DAY>365?'month':view.line==='day'||!long||view.line==='sum'?'day':'month';
  const S=slotsOf(view.from,view.to,by,flt()),Sp=p?slotsOf(...p,by,flt()):null;
  const doneCols=[...BK,['作業日',b=>dayT(saleAt(b))],['サービス内容',b=>clipText(b.service)],[totalWord(),b=>money(amount(b)),'is-num'],['返金',b=>saleBack(b)?money(saleBack(b)):'—','is-num'],[saleHead,b=>money(earned(b)),'is-num']];
  // 売上 = the work finished and what cancellations kept, one row each.
  const saleRows=[...F.done.map(b=>({b,t:saleTime(b),what:'作業完了',total:amount(b),back:saleBack(b),sum:earned(b)})),...F.fees.map(b=>({b,t:keptAt(b),what:'キャンセル料',total:keptOf(b),back:0,sum:keptNet(b)}))].sort((x,y)=>x.t-y.t);
  const saleCols=[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>dayT(x.t)],['内容',x=>x.what],['金額',x=>money(x.total),'is-num'],['返金',x=>x.back?money(x.back):'—','is-num'],[saleHead,x=>money(x.sum),'is-num']];
  const payCols=[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>dayT(x.t)],['支払い方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num']];
  const bookCols=[...BK,['確定した日',b=>dayT(bookedAt(b))],['予約日時',b=>b.at?dayT(b.at):'—'],['金額',b=>money(amount(b)),'is-num']];
  const rateCols=[...BK,['受付日',b=>dayT(b.got)],['見積書',b=>quoteSent(b)?'送った':'—'],['予約',b=>bookedAt(b)?'確定':'—']];
  const sub=v=>P&&v!=null?pn+' '+v:P?pn+' —':'';
  const cells=[{k:'sales',label:'売上',value:money(F.sales),move:moveOf(F.sales,P?.sales),sub:sub(P&&whole(P.sales))},{k:'collected',label:'入金',value:money(F.collected),minus:F.collected<0,move:moveOf(F.collected,P?.collected),sub:sub(P&&whole(P.collected))},
   {k:'booked',label:'新しい予約',value:F.booked.length+'件',move:moveOf(F.booked.length,P?.booked.length),sub:sub(P&&P.booked.length+'件')},{k:'avg',label:'平均単価',value:F.avg==null?'—':money(F.avg),move:moveOf(F.avg,P?.avg),sub:sub(P?.avg==null?null:whole(P.avg))},
   {k:'rate',label:askRateName(),wide:quoteOn()?1.5:1,value:pctText(F.askRate),move:moveOf(F.askRate,P?.askRate,'pt'),sub:sub(P?.askRate==null?null:pctText(P.askRate))}];
  // The number pressed: its run through the period, or the bookings it is counted from.
  const SERIES_OF={sales:{key:'sum',name:'売上',fmt:money,short:whole,axis:axisMoney,tip:TIP.sales()+'\n\n日別・月別の薄い色は、予定（予約が確定して、まだ作業が完了していない予約の金額）です。',open:()=>drill('売上',TIP.sales(),saleRows,saleCols)},
   collected:{key:'collected',name:'入金',fmt:money,short:whole,axis:axisMoney,tip:TIP.collected,open:()=>drill('入金',TIP.collected,F.pays,payCols)},booked:{key:'booked',name:'新しい予約',fmt:n=>n+'件',short:n=>n+'件',axis:n=>String(Math.round(n*10)/10),tip:TIP.booked,open:()=>drill('新しい予約',TIP.booked,F.booked,bookCols)}};
  const on=view.kpi.sales,X=SERIES_OF[on];let lead;
  if(X){
   const title=spanTitle(view.from,view.to),run=l=>{let n=0;return l.map(s=>round2(n+=s[X.key]));},today=ymd(NOW).slice(0,by==='day'?10:7),now=S.filter(s=>s.k<=today);
   const dayName=s=>by==='day'?(([,m,d])=>(m+1)+'月'+d+'日（'+'日月火水木金土'[new Date(s.k+'T12:00').getDay()]+'）')(partsOf(s.k)):Number(s.k.slice(5))+'月',short=s=>by==='day'?Number(s.k.slice(5,7))+'/'+Number(s.k.slice(8)):Number(s.k.slice(5))+'月';
   const sumLine=view.line==='sum',paleWas='#e3e8ed';
   const chart=sumLine?upLine({now:run(now),was:Sp?run(Sp):null,names:S.map(dayName),short:S.map(short),tags:[title.length>9?'この期間':title,pn],fmt:X.fmt,axis:X.axis})
    :upright(S.map((s,i)=>({label:S.length>12&&by==='day'?String(Number(s.k.slice(8))):short(s),title:dayName(s)+'：'+X.name+' '+X.fmt(s[X.key])+(on==='sales'&&s.plan?'・予定 '+money(s.plan):'')+(Sp?'・'+pn+' '+X.fmt(Sp[i]?.[X.key]||0):''),
     bars:[{value:Math.max(0,s[X.key]),plan:on==='sales'?s.plan:0,color:TONE.sales,text:X.short(s[X.key])},...(Sp?[{value:Math.max(0,Sp[i]?.[X.key]||0),color:paleWas,back:true,text:X.short(Sp[i]?.[X.key]||0)}]:[])]})),{height:232,all:true,...(S.some(s=>s.k===today)?{lead:'at',at:S.findIndex(s=>s.k===today)}:{})});
   lead=panel(X.name+(sumLine?'の累計':by==='day'?'（日別）':'（月別）'),{tip:X.tip,right:[key(sumLine?[[title.length>9?'この期間':title,TONE.sales,'line'],Sp?[pn,'#a9abb8','dash']:null]:[[X.name,TONE.sales],on==='sales'?['予定',TONE.soft]:null,Sp?[pn,paleWas]:null]),
    more('詳細を表示',X.open),partSwitch([['sum','合計'],['day','日別'],['month','月別']],view.line,v=>{view.line=v;paint();},'まとめ方')]},chart);
  }else{const avg=on==='avg';lead=[panel(avg?'作業が完了した予約':'期間に受けた受付',{tip:avg?TIP.avg+'\n\n'+TIP.sales():TIP.askRate(),right:[el('span',{text:avg?F.done.length+'件':F.asked.length+'件のうち、見積書を送ったか確定したもの '+F.won.length+'件'})]}),listOf(avg?doneCols:rateCols,avg?F.done:F.asked,{})];}

  // サービス別: what each service brought, a cancellation's fee as its own line.
  const svcSales=list=>{const m=new Map();for(const b of list)m.set(b.service,round2((m.get(b.service)||0)+earned(b)));return m;},nowSvc=svcSales(F.done),wasSvc=P?svcSales(P.done):new Map();
  const services=[...new Set([...F.booked,...F.done,...F.sentQ].map(b=>b.service))];
  const svcRows=services.map(s=>{const bk=F.booked.filter(b=>b.service===s),dn=F.done.filter(b=>b.service===s),q=F.sentQ.filter(b=>b.service===s);return {s,bk,dn,q,sales:sum(dn,earned)};}).sort((a,b)=>b.sales-a.sales||b.bk.length-a.bk.length);
  const svcDrill=r=>()=>drill(r.s,'このサービスの、期間に作業が完了した予約です。\n売上は、返金を引いた金額です。',r.dn,doneCols);
  const share=v=>F.sales>0?Math.round(v/F.sales*100)+'%':'';
  const feeDrill=()=>drill('キャンセル料','キャンセルした予約で決めたキャンセル料です。売上に入ります。\n取り消した日に数えます（お客様のキャンセルは、確定した日）。',saleRows.filter(x=>x.what==='キャンセル料'),saleCols);
  const svcItems=[...svcRows.filter(r=>r.sales>0.004).map(r=>({label:r.s,value:r.sales,open:svcDrill(r)})),...(F.feeSales>0.004?[{label:'キャンセル料',value:F.feeSales,open:feeDrill}]:[])].sort((a,b)=>b.value-a.value).slice(0,5).map(x=>({...x,color:serviceColor(x.label),text:money(x.value),side:share(x.value),title:x.label+'：'+money(x.value)+(P?'（'+pn+' '+money(x.label==='キャンセル料'?P.feeSales:wasSvc.get(x.label)||0)+'）':'')}));
  const svcBox=box('サービス別',{tip:'この期間の売上を、サービスごとに多い順に並べます（5つまで）。\nキャンセル料は、キャンセルした予約から受け取ったお金です。'+(gstIncluded()?'\n\nGST抜きの金額です。':''),right:[more('詳細を表示',toTable('sales','service'))]},ranks(svcItems,{empty:'この期間に作業が完了した予約はありません。'}));

  // お客様: new and returning among the work finished, then 受付から予約まで.
  const backN=F.back.length,newN=F.done.length-backN,backCols=[...BK,['作業日',b=>dayT(saleAt(b))],['前の利用',b=>F.back.includes(b)?'あり':'なし']],backOpen=()=>drill('新しいお客様とリピート',TIP.backRate,F.done,backCols);
  const ids=F.leads.map(clientId),mine=id=>F.all.filter(b=>clientId(b)===id),withQuote=ids.filter(id=>mine(id).some(b=>quoteSent(b)!=null)),withJob=ids.filter(id=>mine(id).some(b=>bookedAt(b)!=null));
  const funnel=[['新しいお客様の受付',ids.length,()=>drill('新しいお客様',TIP.leads,F.leads,[...BK,['受付日',b=>dayT(b.got)],['予約',b=>bookedAt(b)?'確定':'まだ']])],...(quoteOn()?[['見積書を送った',withQuote.length]]:[]),['予約が確定した',withJob.length]].map(([label,value,open])=>({label,value,open:open&&value?open:null,text:value+'人',side:ids.length?Math.round(value/ids.length*100)+'%':'—',title:open&&P?pn+' '+P.leads.length+'人':''}));
  const turned=F.all.filter(b=>b.flag==='new'&&!laterVisit(b)&&inRange(bookedAt(b),view.from,view.to)),waitDays=turned.length?Math.round(turned.reduce((n,b)=>n+(bookedAt(b)-b.got)/DAY,0)/turned.length):null;
  const cusBox=box('お客様',{tip:TIP.backRate+'\n\n受付から予約まで：初めてのお客様のうち、'+(quoteOn()?'見積書を送った人と、':'')+'予約が確定した人の数です。'+(quoteOn()?'\n見積書から予約へ：送った見積書のうち、予約が確定した割合です。':'')+'\n予約が確定するまで：受付から確定までの、平均の日数です。',right:[more('詳細を表示',backOpen)]},
   pair([{label:'新しいお客様',value:newN,text:newN+'件',side:F.done.length?Math.round(newN/F.done.length*100)+'%':'—',open:backOpen},{label:'リピート',value:backN,text:backN+'件',side:F.done.length?Math.round(backN/F.done.length*100)+'%':'—',open:backOpen}]),el('h4',{class:'rx-sub4',text:'受付から予約まで'}),funnelOf(funnel),
   quoteOn()?note('見積書から予約へ',F.sentQ.length?pctText(F.quoteRate)+'（'+F.wonQ.length+'／'+F.sentQ.length+'件）':'—'):null,note('予約が確定するまで',waitDays==null?'—':'平均 '+waitDays+'日（'+turned.length+'人）'));

  const owedList=owing(allOwed(F)),late=owedList.filter(b=>lateOf(b)>0);
  const owedBox=box('未払い',{tip:TIP.owed,right:[more('詳細を表示',toTab('bills','owed'))]},el('p',{class:'rx-big'},button(money(sum(owedList,owed)),()=>owedDrill(owedList),{class:'rx-link'})),el('p',{class:'rx-say',text:'今日の時点・'+new Set(owedList.map(clientId)).size+'人・'+owedList.length+'件'+(late.length?'のうち、請求書の期日切れ '+late.length+'件':'')}),amounts(agesOf(owedList).map(x=>({...x,bad:x.late&&x.value>0}))));

  // 予約の状態: the bookings of the period in 予約一覧's own states.
  const inP=b=>b.status==='cancelled'?inRange(b.cancelAt,view.from,view.to):inRange(b.at||b.got,view.from,view.to),ofP=F.all.filter(b=>inP(b)&&!(b.status==='cancelled'&&laterVisit(b))),stateOf=b=>b.status==='cancelled'?'cancelled':statusOf(b);
  const HUE={pick:TONE.warn,offered:TONE.staff,unpaid:TONE.cost,fixed:TONE.soft,done:TONE.sales,cancelled:TONE.grey};
  const states=[...Object.keys(STATUS),'cancelled'].map(k=>{const l=ofP.filter(b=>stateOf(b)===k);return {label:k==='cancelled'?'キャンセル':STATUS[k][0],value:l.length,text:l.length+'件',color:HUE[k]||TONE.grey};}).filter(x=>x.value);
  const stateBox=box('予約の状態',{tip:'期間の予約を、予約一覧の状態ごとに数えます（予約日時で、日時未確定の予約は受付日で、キャンセルは取り消した日で数えます）。'+(recurringOn()?'\n定期の2回目からも、1件ずつ数えます（この回をスキップした分は入りません）。':''),right:[more('詳細を表示','#/appointments/?rough=1')]},el('p',{class:'rx-big',text:ofP.length+'件'}),amounts(states.map(x=>({...x,side:Math.round(x.value/ofP.length*100)+'%'})),{empty:'この期間の予約はありません。'}));
  const per=new Map();for(const b of F.done){const r=per.get(clientId(b))||{label:b.name,value:0,list:[]};r.value=round2(r.value+earned(b));r.list.push(b);per.set(clientId(b),r);}
  const cus=[...per.values()].sort((x,y)=>y.value-x.value),cusTip='作業が完了した予約の売上を、お客様ごとに足します（顧客名簿と同じお客様で数えます）。',cusAll=()=>drill('お客様別の売上',cusTip,cus,[['お客様',r=>clipText(r.label)],['作業完了',r=>r.list.length+'件','is-num'],[saleHead,r=>money(r.value),'is-num']]);
  const cusTop=box('お客様別の売上',{tip:cusTip,right:[more('詳細を表示',cusAll)]},ranks(cus.slice(0,5).map(r=>({label:r.label,value:r.value,text:money(r.value),side:share(r.value),open:()=>drill(r.label,cusTip,r.list,doneCols)})),{empty:'この期間に作業が完了した予約はありません。'}));
  const cancelled=cancelsIn(view.from,view.to,F.all),refunds=F.pays.filter(x=>x.how==='返金'),backSum=round2(-sum(refunds,x=>x.sum)),wasCancel=P?cancelsIn(...p,P.all).length:null;
  const cancelBox=box('キャンセルと返金',{tip:'キャンセル：取り消した日が期間に入る予約と、その金額です。\nキャンセル料：キャンセルした予約から受け取ったお金です（売上に入ります）。\n返金：期間に返したお金です（入金から引いています）。'},amounts([{label:'キャンセル（'+cancelled.length+'件）',value:sum(cancelled,amount),side:wasCancel==null?'':pn+' '+wasCancel+'件',open:()=>drill('キャンセル','取り消した日が期間に入る予約です。',cancelled,[...BK,['取り消した日',b=>dayT(b.cancelAt)],['金額',b=>money(amount(b)),'is-num']])},
   {label:'キャンセル料',value:F.feeSales,side:F.fees.length+'件',open:feeDrill},{label:'返金',value:backSum,side:refunds.length+'件',open:()=>drill('返金','期間に返したお金です。',refunds,payCols)}].map(x=>({...x,text:money(x.value)}))));

  // The tables: 日別・サービス別・スタッフ別・フラグ別 (and 1回だけと定期 for a vendor that takes 定期).
  const dayBy=long?'month':'day',D=dayBy===by?S:slotsOf(view.from,view.to,dayBy,flt()),recurring=recurringOn();
  const tables=[['day',dayBy==='day'?'日別':'月別'],['service','サービス別'],['staff',soloStaff()?'自分':'スタッフ別'],['flag','フラグ別'],...(recurring?[['series','1回だけと定期']]:[])],pickTable=tableSwitch('sales',tables),k=view.list.sales;let tip='',tbl,extra=null;
  if(k==='day'){
   tip='1行が'+(dayBy==='day'?'1日':'1か月')+'です。\n作業完了・売上：作業日で数えます（キャンセル料は取り消した日）。\n予定：予約が確定して、まだ作業が完了していない予約の金額です。\n入金：受け取った日で数えます（返金は引きます）。\n新しい予約：予約が確定した日で数えます。';
   const rows=D.filter(s=>s.n||s.sum||s.plan||s.collected||s.booked).reverse(),inDay=(t,s)=>t!=null&&ymd(t).startsWith(s.k),name=s=>dayBy==='day'?s.k.replaceAll('-','/')+'（'+'日月火水木金土'[new Date(s.k+'T12:00').getDay()]+'）':s.label;
   tbl=sheet([['日付','',176],['作業完了','is-num'],[saleHead,'is-num'],['予定','is-num'],['入金','is-num'],['新しい予約','is-num']],rows.map(s=>{const l=saleRows.filter(x=>inDay(x.t,s));return el('tr',{},el('td',{},l.length?button(name(s),()=>drill(name(s)+'の売上',TIP.sales(),l,saleCols),{class:'rx-link'}):name(s)),num(s.n+'件'),strong(money(s.sum)),num(s.plan?money(s.plan):'—'),num(s.collected?money(s.collected):'—'),num(s.booked?s.booked+'件':'—'));}),
    {empty:'この期間の売上と予定はありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),num(F.done.length+'件'),num(money(F.sales)),num(money(sum(rows,s=>s.plan))),num(money(F.collected)),num(F.booked.length+'件')):null});
  }else if(k==='service'){
   tip='予約：期間に予約が確定した数と金額。\n作業完了・売上：期間に作業が完了した数と売上（キャンセル料は入りません）。'+(quoteOn()?'\n見積書：期間に送った見積書の数と金額。':'')+(gstIncluded()?'\n\n金額は、どれもGST抜きです。':'');
   tbl=sheet([['サービス内容'],['予約','is-num',64],['予約の金額','is-num',104],['作業完了','is-num',76],['売上','is-num',104],...(P?[[pn,'is-num',100]]:[]),...(quoteOn()?[['見積書','is-num',68],['見積書の金額','is-num',112]]:[])],svcRows.map(r=>el('tr',{},el('td',{},r.dn.length?button(r.s,svcDrill(r),{class:'rx-link'}):r.s),num(r.bk.length+'件'),num(money(sum(r.bk,priceOf))),num(r.dn.length+'件'),strong(money(r.sales)),...(P?[num(money(wasSvc.get(r.s)||0))]:[]),...(quoteOn()?[num(r.q.length+'件'),num(money(sum(r.q,b=>exOf(b.quote,gstShare(b)))))]:[]))),{empty:'この期間の予約はありません。'});
  }else if(k==='staff'){
   tip='作業が完了した予約の売上を、割り当てたスタッフごとに数えます（作業日で数えます）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件と売上の半分ずつ）。\n平均単価＝売上÷作業完了。';const rows=staffShares(F.done),top=Math.max(0,...rows.map(r=>r.sum));
   tbl=sheet([['スタッフ'],['売上','',300],['作業完了','is-num',120],['平均単価','is-num',140]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),button(r.name,()=>drill(r.name+'の作業完了','チームの予約は、メンバーで同じ割合に分けて数えます（2人なら半分ずつ）。',r.list,[...BK,['作業日',b=>dayT(saleAt(b))],['割り当て',b=>clipText(b.staff)],['売上',b=>money(earned(b)),'is-num'],['この人の売上',b=>money(shareOf(b,r.name)),'is-num']]),{class:'rx-link'}))),el('td',{},inBar(r.sum,top,money(r.sum),{width:170})),num(count(r.n)),num(r.n?money(round2(r.sum/r.n)):'—'))),{empty:'この期間に作業が完了した予約はありません。'});
  }else if(k==='flag'){
   tip='作業が完了した予約の売上を、予約のフラグごとに分けます。';const rows=[...new Set(F.done.map(b=>b.flag))].map(f=>{const l=F.done.filter(b=>b.flag===f);return {name:flagName(f)||'なし',l,v:sum(l,earned)};}).sort((a,b)=>b.v-a.v),top=Math.max(0,...rows.map(r=>r.v));
   tbl=sheet([['フラグ'],['売上','',300],['作業完了','is-num',160]],rows.map(r=>el('tr',{},el('td',{},button(r.name,()=>drill('フラグ：'+r.name,tip,r.l,doneCols),{class:'rx-link'})),el('td',{},inBar(r.v,top,money(r.v),{width:170})),num(r.l.length+'件'))),{empty:'この期間に作業が完了した予約はありません。'});
  }else{
   tip='期間に予約日時がある予約（確定・作業完了）を、1回だけと定期に分けます（件数と金額）。\n先月の定期の売上＝先月に作業が完了した定期の売上（期間によらず、先月と前の月）。';
   const visits=F.all.filter(b=>b.at&&inRange(b.at,view.from,view.to)&&b.status!=='cancelled'&&(isDone(b)||bookedAt(b)!=null)),kinds=[['1回だけ',visits.filter(b=>!b.series)],['定期',visits.filter(b=>b.series)]].map(([n,l])=>({n,l,v:sum(l,priceOf)})),top=Math.max(...kinds.map(r=>r.v));
   const [ny,nm]=partsOf(ymd(NOW)),recDone=([a,b])=>sum(F.all.filter(x=>x.series&&isDone(x)&&inRange(saleAt(x),a,b)),earned);
   tbl=sheet([['区分'],['金額','',300],['件数','is-num',160]],kinds.map(r=>el('tr',{},el('td',{text:r.n}),el('td',{},inBar(r.v,top,money(r.v),{width:170})),num(r.l.length+'件'))));
   extra=el('div',{class:'rx-pad'},note('先月の定期の売上',money(recDone([at(ny,nm-1,1),at(ny,nm,0)]))+'（前の月 '+money(recDone([at(ny,nm-2,1),at(ny,nm-1,0)]))+'）'));
  }
  // 広告: only its sums; everything else about it is in 広告媒体.
  const adKeep=bookingOn()?kept():null,ad=adNumbers(view.from,view.to,adKeep),wasAd=p?adNumbers(...p,adKeep):null;
  const adBox=box('広告',{tip:'登録した媒体のリンクから、期間に受けた受付を数えます（受付日で数えます）。\n広告費は、支払日で数えます。'+(gstIncluded()?'\n\nどちらもGST抜きの金額です。':'')+(bookingOn()?'\n\n検索した時は、条件に合う予約だけを数えます。\n広告費は予約に分けられないので、そのままです。':''),right:[more('詳細を表示','#/ads/?rough=1&from='+view.from+'&to='+view.to)]},
   pair([{label:'広告からの予約',text:ad.jobs.length+'件',side:wasAd?pn+' '+wasAd.jobs.length+'件':''},{label:'予約の金額',text:money(ad.revenue),side:wasAd?pn+' '+whole(wasAd.revenue):''},{label:'広告費',text:money(ad.cost),side:wasAd?pn+' '+whole(wasAd.cost):''}]));
  return [hero(cells,on,press,lead),row('is-three',svcBox,owedBox,cusBox),row('is-three',stateBox,cusTop,cancelBox),adBox,listBox(pickTable,{tip},tbl,extra)];
 }
 const owedCols=[...BK,['期日',b=>{const d=dueOf(b);return d==null?'—':dayT(d);}],['期日切れの日数',b=>lateText(b),'is-num'],['未払い',b=>money(owed(b)),'is-num']];
 const owedDrill=list=>drill('未払い',TIP.owed,list,owedCols);
 // 未収金 by the days past the due day: Housecall Pro's buckets, then ServiceTitan's 61–90 and over 90 (1-12: the debts near GST's 12 months stand apart).
 const agesOf=list=>AGES.map(([label,ok,color])=>{const l=list.filter(b=>ok(lateOf(b)??0)),v=sum(l,owed);return {label,value:v,n:l.length,text:money(v),side:l.length+'件',color,late:label!==AGES[0][0],open:()=>owedDrill(l)};});

 // 人件費と利益: counted by profitOf (above), the same as the AI's answers: 売上, less 人件費・経費・決済の手数料, down to 利益.
 const WAGE_TIP=()=>'勤怠管理から、期間のうち今日までの分を数えます。\n・出勤・退勤を押した日：その時刻（実績）\n・押していない日：予定の勤務\n・給料の出る休暇の日：その日のシフトの時間\n無給の休暇は数えません。\n予定の日と休暇の日も数えるので、「稼働時間」や「締め」の時間より多くなることがあります。\n\n時給：数えた時間×時給\n日当：数えた日数×日当\n月給：期間の日数の分（休みの日も入れて、その月の日数で割ります）\n\nどの給与にも、年金（super）を上乗せして数えます（今日は'+payExtra()+'%）。\n割合は、働いた日の物を使います。設定の「スタッフとチーム」で変えられます。\n\n名簿から削除したスタッフも、削除した日までの勤務を、削除した時の給与で数えます。\n給与の残っていない人は「—」で、人件費の合計に入りません。';
 const formerName=s=>s.former?goneName(s.id):s.name;
 function wageTable(rows){
  const top=Math.max(0,...rows.map(r=>r.cost||0)),list=[...rows].sort((a,b)=>(b.cost??-1)-(a.cost??-1));
  return sheet([['スタッフ'],['人件費','',270],['給与の種類','',80],['給与の金額','is-num',110],['数えた日数','is-num',100],['数えた時間','is-num',120]],list.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.s.name),clipText(formerName(r.s)))),el('td',{},r.cost==null?'—':inBar(r.cost,top,money(r.cost),{width:150,color:TONE.staff})),el('td',{text:r.s.pay?PAY_HOW[r.s.pay.how]:'—'}),num(r.s.pay?money(r.s.pay.rate):'—'),num(r.w.days+'日'),num(hoursText(r.w.hours)))),
   {empty:'スタッフがいません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:money(sum(rows,r=>r.cost||0))}),el('td'),el('td'),num(rows.reduce((n,r)=>n+r.w.days,0)+'日'),num(hoursText(rows.reduce((n,r)=>n+r.w.hours,0)))):null});
 }
 // 経費 opens on the period shown here.
 const spentHref=()=>'#/expenses/?'+new URLSearchParams({rough:'1',from:view.from,to:view.to});
 const shareOfSales=(a,b)=>b>0?Math.round(a/b*1000)/10:null;
 function labour(){
  const N=profitOf(view.from,view.to),p=prev(),P=p?profitOf(...p):null,pn=wasName(),{sales,spent,staff,fees,profit}=N,was=k=>P?pn+' '+whole(P[k]):'';
  const PROFIT_TIP='利益＝売上－経費－人件費－決済の手数料\n売上：作業が完了した予約の'+totalWord()+'（作業日で数え、返金は引きます）と、キャンセルした予約から受け取ったお金です。\n経費：経費の画面の「本人の立替え」と「会社の支払い」の合計です（支払日で数えます。修正依頼中は除きます）。\n人件費：給与に、年金（super）の'+payExtra()+'%を上乗せした額です。\n決済の手数料：決済会社が、受け取ったお金から差し引いた手数料です。\n人件費の割合＝人件費÷売上'+(gstIncluded()?'\n\nGSTを申請しているので、売上・経費・決済の手数料は、GST抜きの金額です。\nGST入りの領収書（Tax invoice）がない経費（$82.50を超えるもの）は、GSTを差し引けないので、GST込みのまま数えます。':'');
  const over=round2(spent+staff+fees-sales),rate=shareOfSales(staff,sales),wasRate=P?shareOfSales(P.staff,P.sales):null;
  const fall=box('売上から利益まで',{tip:PROFIT_TIP,right:[P?el('span',{text:pn+'の利益 '+whole(P.profit)+' より '+(profit===P.profit?'変わらず':profit<0&&P.profit<0?'赤字が '+whole(Math.abs(profit-P.profit))+(profit>P.profit?' 少ない':' 多い'):whole(Math.abs(profit-P.profit))+(profit>P.profit?' 多い':' 少ない'))}):null]},
   steps([{label:'売上',value:sales,kind:'start',color:TONE.sales,text:whole(sales),sub:was('sales')},{label:'人件費',value:staff,kind:'minus',color:TONE.staff,text:'−'+whole(staff),sub:was('staff')},{label:'経費',value:spent,kind:'minus',color:TONE.cost,text:spent<0?'+'+whole(-spent):'−'+whole(spent),sub:was('spent')},{label:'決済の手数料',value:fees,kind:'minus',color:TONE.fee,text:'−'+whole(fees),sub:was('fees')},{label:'利益',value:profit,kind:'end',color:TONE.profit,text:whole(profit),sub:was('profit')}]),
   note('費用の合計（人件費・経費・手数料）',money(round2(spent+staff+fees))),note('人件費の割合（売上に対して）',pctText(rate)+(P?'（'+pn+' '+pctText(wasRate)+'）':'')),over>0?note('費用が売上を上回っています',money(over),'is-minus'):null);
  const kinds=spentByKind(view.from,view.to);
  const costs=box('経費の内訳',{tip:'経費の画面の合計を、種類ごとに分けます（支払日で数えます）。',right:[more('詳細を表示',spentHref())]},el('p',{class:'rx-big',text:money(spent)}),amounts(kinds.slice(0,6).map(x=>({label:x.kind,value:x.sum,text:money(x.sum),side:spent>0?Math.round(x.sum/spent*100)+'%':''})),{empty:'この期間の経費はありません。'}),kinds.length>6?note('ほか '+(kinds.length-6)+'種類',money(sum(kinds.slice(6),x=>x.sum))):null);
  const tabs=tableSwitch('labour',[['jobs','予約ごとの利益'],['staff',soloStaff()?'自分の人件費':'スタッフ別の人件費']]),jobs=view.list.labour==='jobs';
  const least=view.job.sort==='profit'&&view.job.dir==='asc';
  return [row('is-two',fall,costs),listBox(tabs,{tip:jobs?TIP.jobs():WAGE_TIP(),cls:'rough-rep-jobs',right:[jobs?more(least?'新しい順に並べる':'利益の少ない順に並べる',()=>{view.job=least?{sort:'at',dir:'desc'}:{sort:'profit',dir:'asc'};paint();}):null]},jobs?jobTable():wageTable(N.rows))];
 }
 // The head of a column that sorts its table (Jobber's and Deputy's report tables): st {sort, dir}; first 'up' (A→Z, 古い順) or
 // 'down' (多い順) on the first press; the next press turns it round.
 const sortHead=(st,k,label,first,cls,scope)=>{const on=st.sort===k,dir=on?(st.dir==='asc'?'ascending':'descending'):'none';
  return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th '+cls+(on?' is-sorted':'')},button([label,el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{
   if(on)st.dir=st.dir==='asc'?'desc':'asc';else{st.sort=k;st.dir=first==='up'?'asc':'desc';}paint();document.querySelector(scope+' th.is-sorted .sort-button')?.focus();
  },{class:'sort-button','aria-label':label+'で並び替え'}));};
 const sortBy=(list,st,by)=>{const k=st.dir==='asc'?1:-1;return [...list].sort((a,b)=>{const x=by(a),y=by(b);return (typeof x==='string'?x.localeCompare(y,'ja'):x-y)*k;});};
 // 予約ごとの利益 (Jobber's Profitability report, https://help.getjobber.com/hc/en-us/articles/14343244961175-Job-Costing ): the
 // bookings finished in the period, each as its page's 利益 strip counts it (jobProfit), sorted by a column's head.
 const JOB_COLS=[['no','受付番号',x=>noLink(x.b),x=>x.b.no,'up',140],['at','作業日',x=>dayT(saleAt(x.b)),x=>saleTime(x.b),'down',98],['price','合計金額',x=>money(x.price),x=>x.price,'',96],['cost','原価',x=>money(x.cost),x=>x.cost,'',88],
  ['labor','人件費',x=>money(x.labor),x=>x.labor,'',88],['spent','経費',x=>money(x.spent),x=>x.spent,'',88],['profit','利益',x=>money(x.profit),x=>x.profit,'',92],['rate','利益率',x=>x.rate==null?'—':inBar(x.rate,60,(x.rate<0?'−':'')+Math.abs(x.rate).toFixed(1)+'%',{width:64,color:TONE.profit}),x=>x.rate??-1e9,'',150],['name','お客様',x=>clipText(x.b.name),x=>x.b.name,'up']];
 function jobTable(){
  const list=figures(view.from,view.to).done.map(b=>({b,...jobProfit(b)})),col=JOB_COLS.find(c=>c[0]===view.job.sort)||JOB_COLS[1],rows=sortBy(list,view.job,col[3]),isNum=k=>!['no','at','name','rate'].includes(k);
  const tot=['price','cost','labor','spent','profit'].reduce((o,k)=>({...o,[k]:round2(list.reduce((n,x)=>n+x[k],0))}),{});
  return sheet(JOB_COLS.map(([k,label,,,first,w])=>[sortHead(view.job,k,label,first||'down',isNum(k)?'is-num':'','.rough-rep-jobs'),'',w]),rows.map(x=>el('tr',{},JOB_COLS.map(([k,,cell])=>el('td',{class:(isNum(k)?'is-num':'')+(k==='profit'?' is-strong'+(x.profit<0?' is-minus':''):'')},cell(x))))),
   {min:930,keep:true,empty:'この期間に作業が完了した予約はありません。',foot:list.length?el('tr',{},JOB_COLS.map(([k])=>el('td',{class:isNum(k)?'is-num':''},k==='no'?'合計（'+list.length+'件）':k in tot?money(tot[k]):k==='rate'&&tot.price?(Math.round(tot.profit/tot.price*1000)/10).toFixed(1)+'%':''))):null});
 }

 // 請求書 (1-8): one row per bill, by the day chosen (発行日・期日・支払われた日) in the period, as Jobber's Invoices report.
 const billOn=()=>view.flt.billOn||'t',billList=()=>{const keep=kept();return invoiceRows().filter(x=>keep.has(x.b)&&(!view.flt.billStatus||x.status===view.flt.billStatus)&&inRange(x[billOn()],view.from,view.to)).sort((x,y)=>y.t-x.t);};
 const BILL_COLS=[['no','請求書番号',x=>x.no,146],['booking','受付番号',x=>noLink(x.b),122,x=>x.b.no],['t','発行日',x=>dayT(x.t),104,x=>dayT(x.t)],['due','期日',x=>x.due?dayT(x.due):'—',104,x=>x.due?slash(x.due):'—'],
  ['late','期日切れの日数',x=>x.status==='late'?Math.round((dayNo(NOW)-dayNo(x.due))/DAY)+'日':'—',108,null,1],['status','状態',x=>el('span',{class:'rough-exp-state '+INV_DOT[x.status]},el('i',{'aria-hidden':'true'}),INV_STATUS[x.status]),104,x=>INV_STATUS[x.status]],
  ['total','合計',x=>x.status==='void'?'—':money(x.total),100,x=>csvSum(x.total),1],['balance','残り',x=>money(x.balance),100,x=>csvSum(x.balance),1],
  ['paidAt','支払われた日',x=>x.paidAt?dayT(x.paidAt):'—',104,x=>x.paidAt?slash(x.paidAt):'—'],['days','入金までの日数',x=>x.days==null?'—':x.days+'日',108,x=>x.days??'',1],['name','お客様',x=>clipText(x.b.name),null,x=>x.b.name]]
  .map(([key,head,cell,width,text,right])=>({key,head,cell,width,cls:right?'is-num'+(key==='balance'?' is-strong':''):'',text:text||cell}));
 // 列 (Jobber's Columns, Housecall Pro's saved reports): the columns chosen are kept for the business (here, this tab).
 const COL_STORE='rough-report-bill-cols';
 let shown=(()=>{try{const k=JSON.parse(sessionStorage.getItem(COL_STORE)||'null');if(Array.isArray(k))return k;}catch{/* none kept */}return BILL_COLS.map(c=>c.key).filter(k=>!['late','paidAt','days'].includes(k));})();
 const billCols=()=>BILL_COLS.filter(c=>c.key==='no'||shown.includes(c.key));
 function columnsDialog(){
  const boxes=BILL_COLS.map(c=>{const x=el('input',{type:'checkbox',value:c.key});x.checked=c.key==='no'||shown.includes(c.key);if(c.key==='no')x.disabled=true;return el('label',{class:'rough-check'},x,c.head);});
  const list=el('div',{class:'rough-rep-sendlist'},boxes),f=field('列',el('div',{},allTicks(()=>list,'列'),list),600,null,'チェックを付けた列を、表とCSVに出します。\n請求書番号は、いつも出します。\n選んだ列は、保存すると次に開いた時も同じです。');
  roughDialog('表示する列',el('div',{class:'rough-form'},f),{width:440,saveLabel:'保存',onSave(){
   const next=['no',...boxes.map(b=>b.querySelector('input')).filter(x=>x.checked&&x.value!=='no').map(x=>x.value)];
   if(next.join()===shown.join()){f.setError('変更がありません。');return '入力を確認してください。';}
   shown=next;try{sessionStorage.setItem(COL_STORE,JSON.stringify(shown));}catch{/* kept until reload */}paint();toast('列を保存しました');}});
 }
 function billsCsv(){const cols=billCols();return csvOf('請求書_'+view.from+'_'+view.to+'.csv',[cols.map(c=>c.head),...billList().map(x=>cols.map(c=>c.text(x)))]);}
 const billSheet=list=>{const cols=billCols(),min=cols.reduce((n,c)=>n+(c.width||140),0);return sheet(cols.map(c=>[c.head,c.cls,c.width]),list.map(x=>el('tr',{},cols.map(c=>el('td',{class:c.cls},c.cell(x))))),{min,keep:true,empty:'この期間の請求書はありません。'});};
 // 請求と入金: what is still owed, what came in, what was billed, how long it took, and what is to come; then the lists.
 function billsTab(){
  const F=figures(view.from,view.to,flt()),p=prev(),P=p?figures(...p,flt()):null,pn=wasName(),keep=kept(),all=invoiceRows().filter(x=>keep.has(x.b)),of=(a,b)=>all.filter(x=>x.status!=='void'&&inRange(x.t,a,b));
  const issued=of(view.from,view.to),was=p?of(...p):null,late=all.filter(x=>x.status==='late'),D=payDaysOf(view.from,view.to,keep),Dp=p?payDaysOf(...p,keep):null,total=sum(issued,x=>x.total);
  const owedList=owing(allOwed(F)),owedSum=sum(owedList,owed);
  // 見込みの入金 (1-10, Jobber's Projected income: unpaid invoices by when they fall due): the bills not due yet.
  const ahead=owedList.filter(b=>lateOf(b)<=0),soon=[['7日以内',0,7],['8〜30日',8,30],['31日以上',31,1e9]].map(([label,a,z])=>{const l=ahead.filter(b=>-lateOf(b)>=a&&-lateOf(b)<=z);return {label,l,v:sum(l,owed)};});
  const cells=[{k:'owed',label:'未払い',value:money(owedSum),move:late.length?'請求書の期日切れ '+late.length+'件':'',sub:late.length?whole(sum(late,x=>x.balance)):'請求書の期日切れなし'},{k:'in',label:'入金',value:money(F.collected),minus:F.collected<0,move:moveOf(F.collected,P?.collected),sub:P?pn+' '+whole(P.collected):''},
   {k:'issued',label:'発行した請求書',value:issued.length+'件',move:moveOf(issued.length,was?.length),sub:'計 '+whole(total)},{k:'days',label:'入金までの日数',value:D.days==null?'—':D.days+'日',move:moveOf(D.days,Dp?.days,'日'),sub:Dp?pn+' '+(Dp.days==null?'—':Dp.days+'日'):''},{k:'ahead',label:'これから入る予定のお金',value:money(sum(ahead,owed)),sub:'7日以内 '+whole(soon[0].v)}];
  const on=view.kpi.bills,feeList=F.feeList;let lead;
  // 入金（支払い方法別）: the money in by method, the refunds apart, then the payment companies' fees.
  const gross=sum(F.pays.filter(x=>x.sum>0),x=>x.sum),methods=[...new Set(F.pays.map(x=>x.how))].map(how=>{const l=F.pays.filter(x=>x.how===how);return {label:how,l,value:sum(l,x=>x.sum)};}).sort((a,b)=>b.value-a.value);
  const payCols=[['受付番号',x=>noLink(x.b),'',130],['お客様',x=>clipText(x.b.name)],['日付',x=>dayT(x.t),'',100],['支払い方法',x=>clipText(x.how),'',120],['金額',x=>money(x.sum),'is-num',108]];
  const methodPanel=(show=ranks)=>panel('入金（支払い方法別）',{tip:'期間に受け取ったお金を、支払い方法ごとに分けます（受け取った日で数えます）。\n割合は、返金を引く前の受け取った金額に対するものです。\n\n'+TIP.fees()},show(methods.map(x=>({label:x.label+'（'+x.l.length+'件）',value:x.value,text:money(x.value),side:x.value>0&&gross?Math.round(x.value/gross*100)+'%':'',open:()=>drill('入金：'+x.label,TIP.collected,x.l,payCols)})),{empty:'この期間の入金はありません。'}),
   note('決済の手数料'+(feeList.length?'（'+feeList.length+'件）':''),feeList.length?button(money(F.fee),()=>drill('決済の手数料',TIP.fees(),feeList,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>dayT(x.t)],['支払い方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num'],['手数料',x=>money(x.fee),'is-num']]),{class:'rx-link'}):money(0)));
  const bars=l=>upright(l.map(x=>({label:x.label,title:x.label+'：'+money(x.value)+'（'+x.n+'件）',bars:[{value:x.value,color:x.color,bad:!!x.late,text:whole(x.value)+'・'+x.n+'件'}]})),{height:206});
  if(on==='owed')lead=halves(panel('未払い（期日切れの日数）',{tip:TIP.owed,right:[el('span',{text:'今日の時点・'+owedList.length+'件'}),more('詳細を表示',()=>owedDrill(owedList))]},bars(agesOf(owedList))),methodPanel(amounts));
  else if(on==='in')lead=halves(el('div',{},panel('期間の入金',{tip:TIP.collected,right:[el('span',{text:F.pays.length+'件'})]}),el('div',{class:'rx-scroll',style:'max-height:260px;overflow:auto'},listOf(payCols,F.pays,{empty:'この期間の入金はありません。'}).firstChild)),methodPanel());
  else if(on==='issued'){const HUE={awaiting:TONE.soft,late:TONE.cost,paid:TONE.sales,refund:TONE.soft,bad:TONE.bad,void:TONE.grey},list=billList(),avg=l=>l?.length?round2(sum(l,x=>x.total)/l.length):null;
   lead=panel('請求書の状態',{tip:'下の一覧に出ている請求書（期間・検索の条件）を、状態ごとに分けます（合計の金額）。\n平均の請求額＝発行した請求書の合計÷件数\n\n'+TIP.bills},shares(Object.entries(INV_STATUS).map(([k,label])=>{const l=list.filter(r=>r.status===k),v=sum(l,r=>r.total);return {label:label+'（'+l.length+'件）',value:v,n:l.length,text:money(v),color:HUE[k],open:()=>drill(label,TIP.bills,l,billCols().map(c=>[c.head,c.cell,c.cls]))};}).filter(x=>x.n)),note('平均の請求額',(avg(issued)==null?'—':money(avg(issued)))+(was?'（'+pn+' '+(avg(was)==null?'—':money(avg(was)))+'）':'')));}
  else if(on==='days')lead=[panel('期間に支払われた請求書',{tip:TIP.payDays,right:[el('span',{text:D.n+'件'})]}),listOf([['請求書番号',x=>x.no],['受付番号',x=>noLink(x.b)],['発行日',x=>dayT(x.t)],['支払われた日',x=>dayT(x.paidAt)],['入金までの日数',x=>x.days+'日','is-num'],['合計',x=>money(x.total),'is-num'],['お客様',x=>clipText(x.b.name)]],D.list,{empty:'この期間に支払われた請求書はありません。'})];
  else lead=panel('これから入る予定のお金',{tip:TIP.projected,right:[el('span',{text:'今日の時点・'+ahead.length+'件'}),more('詳細を表示',()=>drill('これから入る予定のお金',TIP.projected,ahead,owedCols))]},bars(soon.map(x=>({label:x.label,value:x.v,n:x.l.length,color:TONE.soft}))));
  const tabs=tableSwitch('bills',[['bills','請求書の一覧'],...(bookingOn()?[]:[['payouts','決済会社からの入金']]),['owed','未払いの多いお客様'],['bad','貸し倒れ']]),k=view.list.bills;let tbl,tip,right=[];
  if(k==='bills'){tip=TIP.bills+'\n\n'+TIP.payDays;right=[view.flt.billStatus||view.flt.billOn?el('span',{text:({t:'発行日',due:'期日',paidAt:'支払われた日'})[billOn()]+(view.flt.billStatus?'・'+INV_STATUS[view.flt.billStatus]:'')}):null,late.length?more('請求書の期日切れ '+late.length+'件',()=>drill('請求書の期日切れ',TIP.bills,late,['no','booking','due','late','balance','name'].map(k=>BILL_COLS.find(c=>c.key===k)).map(c=>[c.head,c.cell,c.cls]))):null,button([icon('table-columns'),' 表示する列'],columnsDialog,{class:'rough-side'})];tbl=billSheet(billList());}
  else if(k==='payouts'){tip=TIP.payouts;tbl=sheet([['入金日','',150],['状態'],['件数','is-num',100],['お客様の支払額','is-num',150],['手数料','is-num',130],['銀行に入る額','is-num',160]],payoutRows(view.from,view.to).map(r=>el('tr',{},el('td',{},button(r.day?dayT(r.day+'T12:00'):'—',()=>drill('入金 '+r.id,TIP.payouts,r.list,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['受け取った日',x=>dayT(gotAt(x.p))],['支払い方法',x=>clipText(x.p.how)],['お客様の支払額',x=>money(x.p.sum),'is-num'],['うちチップ',x=>x.tip>0.004?money(x.tip):'—','is-num'],['手数料',x=>money(feeOf(x.p)),'is-num']]),{class:'rx-link'})),el('td',{text:r.status==='paid'?'入金済み':'入金予定'}),num(r.n+'件'),num(money(r.gross)),num(money(r.fee)),strong(money(r.net)))),{empty:'決済会社からの入金はまだありません。'});}
  else if(k==='owed'){tip=TIP.owed;tbl=listOf(owedCols,owedList,{empty:'未払いはありません。'});}
  else{tip=TIP.bad;const l=F.all.filter(b=>b.bad).sort((x,y)=>y.bad.t-x.bad.t);tbl=listOf([...BK,['貸し倒れにした日',b=>dayT(b.bad.t)],[totalWord(),b=>money(amount(b)),'is-num'],['受け取り済み',b=>money(round2(taken(b))),'is-num'],['貸し倒れ',b=>money(b.bad.sum),'is-num']],l,{empty:'貸し倒れにした予約はありません。',foot:l.length?el('tr',{},el('td',{text:'合計（'+l.length+'件）'}),el('td'),el('td'),num(money(sum(l,amount))),num(money(sum(l,b=>round2(taken(b))))),num(money(sum(l,b=>b.bad.sum)))):null});}
  return [hero(cells,on,press,lead),listBox(tabs,{tip,right},tbl)];
 }

 // GST: as Jobber's Taxation report, the sales of the chosen view (請求した日・受け取った日) with the taxable amount and the
 // tax of each rate, and beside them the GST on purchases. Nothing is taken from anything: lodging is the accountant's.
 function gst(){
  const keep=bookingOn()?kept():null,nos=keep&&new Set([...keep].map(b=>b.no)),accrual=view.basis==='accrual',lines=gstLines(view.basis,view.from,view.to).filter(x=>!keep||keep.has(x.b)),buys=gstBuys(view.from,view.to).filter(x=>!nos||nos.has(x.no));
  const kinds=accrual?[['sale','送った書類'],['refund','返金の書類（調整書）']]:[['sale','受け取ったお金'],['refund','返したお金']];
  const taxedList=lines.filter(x=>Math.abs(x.taxed)>0.004).map(x=>({...x,sum:x.taxed})),freeList=lines.filter(x=>Math.abs(x.free)>0.004).map(x=>({...x,sum:x.free,gst:0}));
  const salesGst=round2(sum(lines,x=>x.gst)),buyGst=round2(sum(buys,x=>x.gst)),taxedSum=round2(sum(lines,x=>x.taxed)),freeSum=round2(sum(lines,x=>x.free)),refunds=lines.filter(x=>x.kind==='refund');
  const lineCols=[['日付',x=>dayT(x.t)],['受付番号',x=>noLink(x.b)],['書類',x=>clipText(x.ref||'')],['お客様',x=>clipText(x.b.name)],['内容',x=>clipText(x.label)],['GST込み',x=>money(x.sum),'is-num'],['GST',x=>money(x.gst),'is-num']];
  const salesTip=(accrual?TIP.gstAccrual:TIP.gstCash)+'\n\n'+TIP.gstRule,buyTip=TIP.gstBuy+'\n\n'+TIP.gstRule;
  const mark=x=>el('span',{class:'rough-exp-warn',title:'GST入りの領収書が付いていません',text:'！'+money(x.gst)});
  const buyCols=[['支払日',x=>dayT(x.t)],['経費',x=>el('a',{href:expenseHrefOf(x),text:x.no||'経費の明細'})],['種類',x=>clipText(x.kind)],['金額',x=>money(x.sum),'is-num'],['GST',x=>x.noInvoice?mark(x):x.gst?money(x.gst):'—','is-num']];
  const salesOpen=(label,list,tip=salesTip)=>list.length?button(label,()=>drill(label,tip,list,lineCols),{class:'rx-link'}):label;
  const salesBox=box('売上のGST',{tip:TIP.gstSales+'\n\n'+TIP.gstRule,right:[until()<view.to?el('span',{text:(([,m,d])=>(m+1)+'月'+d+'日')(partsOf(until()))+'までの分'}):null]},el('p',{class:'rx-big'},button(money(salesGst),()=>drill('売上のGST',salesTip,lines,lineCols),{class:'rx-link'})),
   note(salesOpen('GSTのかかる売上（10%・GST込み）',taxedList),money(taxedSum)),note('うちGST',money(salesGst)),note(salesOpen('GSTのかからない売上（明細の「GSTなし」）',freeList,salesTip+'\n\n'+TIP.gstFree),money(freeSum)),
   note(salesOpen(accrual?'うち返金の書類（調整書）':'うち返したお金',refunds),refunds.length?money(sum(refunds,x=>x.sum)):'なし'));
  // 仕入れのGST: per kind of expense, and the ones without a tax invoice marked.
  const byKind=[...new Set(buys.map(x=>x.kind))].map(k=>{const l=buys.filter(x=>x.kind===k);return {k,l,sum:sum(l,x=>x.sum),gst:sum(l,x=>x.gst)};}).sort((a,b)=>b.gst-a.gst);
  const missing=buys.filter(x=>x.noInvoice),free=buys.filter(x=>!x.gst),kindOpen=r=>()=>drill(r.k,buyTip,r.l,buyCols);
  const costs=box('経費のGST',{tip:buyTip,right:[more('詳細を表示',spentHref())]},el('p',{class:'rx-big'},button(money(buyGst),()=>drill('経費のGST',buyTip,buys,buyCols),{class:'rx-link'})),ranks(byKind.slice(0,5).map(r=>({label:r.k,value:r.gst,text:money(r.gst),side:buyGst>0?Math.round(r.gst/buyGst*100)+'%':'',color:TONE.sales,open:kindOpen(r)})),{empty:'この期間の経費はありません。'}),byKind.length>5?note('ほか '+(byKind.length-5)+'種類',money(sum(byKind.slice(5),r=>r.gst))):null,
   note(missing.length?button('GST入りの領収書（Tax invoice）がない経費 '+missing.length+'件',()=>drill('GST入りの領収書（Tax invoice）がない経費',buyTip,missing,buyCols),{class:'rx-link'}):'GST入りの領収書（Tax invoice）がない経費',missing.length?'！ '+money(sum(missing,x=>x.gst)):'なし'),note('GSTが含まれていない経費',free.length?button(free.length+'件',()=>drill('GSTが含まれていない経費',buyTip,free,buyCols),{class:'rx-link'}):'0件'));
  const tabs=tableSwitch('gst',[['sale','売上のGST'],['buy','経費のGST']]),sale=view.list.gst==='sale';
  const line=(label,list,cls='',tip=salesTip)=>el('tr',{class:cls},el('td',{},list.length?button(label,()=>drill(label,tip,list,lineCols),{class:'rx-link'}):label),num(list.length+'件'),num(money(sum(list,x=>x.sum))),strong(money(sum(list,x=>x.gst))));
  const tbl=sale?sheet([['区分'],['件数','is-num',140],['GST込み','is-num',200],['GST','is-num',200]],[...kinds.map(([k,l])=>line(l,lines.filter(x=>x.kind===k))),line('売上の合計',lines,'is-sum'),line('うちGSTのかかる売上（10%）',taxedList),line('うちGSTのかからない売上（明細の「GSTなし」）',freeList,'',salesTip+'\n\n'+TIP.gstFree)])
   :sheet([['経費の種類'],['件数','is-num',140],['金額','is-num',200],['GST','is-num',200]],byKind.map(r=>el('tr',{},el('td',{},button(r.k,kindOpen(r),{class:'rx-link'})),num(r.l.length+'件'),num(money(r.sum)),strong(money(r.gst)))),{empty:'この期間の経費はありません。',foot:byKind.length?el('tr',{},el('td',{text:'経費の合計'}),num(buys.length+'件'),num(money(sum(buys,x=>x.sum))),num(money(buyGst))):null});
  return [row('is-two',salesBox,costs),listBox(tabs,{tip:sale?'区分ごとの件数と、GST込みの金額、そのうちのGSTです。\n数え方は、上の切り替えで選びます。':'上の「経費のGST」を、1件ずつ並べます。'},tbl)];
 }

 // スタッフ: the strip 稼働時間・人件費・遅刻・欠勤・チップ・締め, the one pressed under it. 管理者権限以上 only.
 const hrs=v=>hoursText(v/60),gapText=v=>(v>0?'+':v<0?'−':'')+hoursText(v/60);
 function staffTab(){
  const p=prev(),pn=wasName(),period=view.preset==='all'?'すべて':(t=>t.length>9?'この期間':t)(spanTitle(view.from,view.to)),K=kindRows(view.from,view.to),paid=K.reduce((n,r)=>n+r.paid,0),Kp=p?kindRows(...p).reduce((n,r)=>n+r.paid,0):null,plans=planRows(),plan=plans.reduce((n,r)=>n+r.plan,0);
  const N=profitOf(view.from,view.to),P=p?profitOf(...p):null,tips=tipParts(view.from,view.to),tipRows=tipPeople(tips),tipSum=sum(tipRows,r=>r.sum),left=sum(tipRows,toHand),wasTip=p?periodTips(...p):null,A=soloStaff()?null:attNow(),rate=shareOfSales(N.staff,N.sales);
  const pay=closing||payroll.draw(),said=[...pay.node.querySelectorAll('tbody .rough-bk-dot')].map(x=>x.textContent),work=said.filter(x=>x!=='勤務なし').length,ok=said.filter(x=>x==='承認済み'||x==='支払い済み').length,paidN=said.filter(x=>x==='支払い済み').length;
  const cells=[{k:'hours',label:'稼働時間',period,value:hrs(paid),move:Kp?moveOf(paid,Kp):'',sub:'予定 '+Math.round(plan/60)+'h'},{k:'cost',label:'人件費',period,value:money(N.staff),move:moveOf(N.staff,P?.staff),sub:rate==null?'売上なし':'売上の'+(rate>=100?Math.round(rate):rate)+'%'},
   ...(A?[{k:'att',label:'遅刻・欠勤',period:spanWord(),value:A.n+'回',move:moveOf(A.n,A.was,'回'),sub:'前の'+(view.att.months===12?'1年':view.att.months+'か月')+' '+A.was+'回'}]:[]),{k:'tips',label:'チップ',wide:.9,period,value:money(tipSum),move:moveOf(tipSum,wasTip),sub:'まだ渡していない '+money(left)},
   {k:'close',label:'給与の締め',wide:1.2,value:pay.heading.querySelector('.rough-top-range')?.textContent||'',move:'勤務の承認 '+ok+'/'+work+'人',sub:'支払い済み '+paidN+'人'}];
  const on=cells.some(c=>c.k===view.kpi.staff)?view.kpi.staff:'hours';
  const inner=on==='cost'?costPart(N):on==='att'?attPart(A):on==='tips'?tipPart(tips,tipRows):on==='close'?[[el('div',{class:'rx-paybar'},pay.tools),pay.node]]:hoursPart(K,plans,N,tipRows);
  return [hero(cells,on,press,inner[0]),...inner.slice(1)];
 }
 const periodTips=(a,b)=>sum(tipPeople(tipParts(a,b)),r=>r.sum);
 // 時間の種類 (Jobber's Timesheets report, by the labels of the timers): the recorded days (出勤・退勤) in the period up to
 // today, cut by piecesOf into 勤務, 作業 (the time on bookings) and each type. 休憩 is not paid, so not in 合計.
 const KINDS=[['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS];
 // Everyone the hours are counted for: the staff, then those taken off the list (their days up to then).
 const counted=()=>[...STAFF.filter(s=>people().includes(s.name)),...formerPeople().map(p=>({id:p.id,name:goneName(p.id)}))];
 function kindRows(from,to){
  const today=staffDay(new Date(NOW)),until=to<today?to:today;
  return counted().map(s=>{const m={};let paid=0,n=0;
   for(const d=new Date(from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const p=punchOf(s.id,staffDay(d));if(!p?.to)continue;n++;paid+=paidMinutes(p);
    for(const x of piecesOf(p)){const t=(+x.to.slice(0,2)*60+ +x.to.slice(3,5))-(+x.from.slice(0,2)*60+ +x.from.slice(3,5));m[x.kind]=(m[x.kind]||0)+t;}}
   return {id:s.id,name:s.name,m,paid,n};}).filter(r=>r.n);
 }
 // 予定と実績 (Deputy's Schedule, timesheet and sales comparison: scheduled hours, actual hours and the variance,
 // https://help.deputy.com/hc/en-au/articles/10776485299983 ; Homebase's Actual vs. Scheduled,
 // https://support.joinhomebase.com/s/article/Timesheet-Columns ): each day up to yesterday (today is not over), the shift as planned (shiftOf, the one 勤怠管理
 // shows; a day of approved leave has none) against 出勤〜退勤. A shift has no break in it, so both sides are the whole span, break included.
 const yesterday=()=>{const y=new Date(NOW);y.setDate(y.getDate()-1);return staffDay(y);};
 function planRows(){
  const last=yesterday(),until=view.to<last?view.to:last,span=(a,b)=>(+b.slice(0,2)*60+ +b.slice(3,5))-(+a.slice(0,2)*60+ +a.slice(3,5));
  return counted().map(s=>{let plan=0,act=0;
   for(const d=new Date(view.from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const day=staffDay(d),w=shiftOf(s.id,day),p=punchOf(s.id,day);
    if(w?.from&&w.to)plan+=span(w.from,w.to);if(p?.to)act+=span(p.from,p.to);}
   return {id:s.id,plan,act};}).filter(r=>r.plan||r.act);
 }
 // 稼働時間: each person's hours against the shifts, with the days, lates, tips and cost of the same period beside them; or the hours by type.
 function hoursPart(K,plans,N,tipRows){
  const solo=soloStaff(),tabs=tableSwitch('hours',[['staff',solo?'自分':'スタッフ別'],['kinds','勤務の内訳'],['months','月ごと']]),total=k=>K.reduce((n,r)=>n+(r.m[k]||0),0),sumOf=(l,k)=>l.reduce((n,r)=>n+r[k],0);
  if(view.list.hours==='months')return yearPart({tabs,state:view.year,role,today:staffDay(new Date(NOW)),names:people(),paint});
  if(view.list.hours==='kinds'){
   const HUE=['#5b7083','#12937f','#d6a01d','#8A5A34','#e0803a','#7a5cc7'],items=KINDS.map(([k,l],i)=>({label:l,value:total(k),text:hrs(total(k)),color:k==='work'?TONE.sales:k==='break'?TONE.grey:HUE[(i-1)%HUE.length]})).filter(x=>x.value),h=v=>v?hrs(v):'—';
   return [[el('div',{class:'rx-pad rx-tight'},heading(tabs,{tip:TIP.kinds,right:[el('span',{text:'記録した時間 '+hrs(items.reduce((n,x)=>n+x.value,0))})]}),shares(items)),
    sheet([['スタッフ'],...KINDS.map(([,l])=>[l,'is-num',88]),['合計（休憩を除く）','is-num',140]],K.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),clipText(r.name))),...KINDS.map(([k])=>num(h(r.m[k]))),strong(h(r.paid)))),{keep:true,min:180+KINDS.length*88+140,empty:'この期間に勤務の記録はありません。',foot:K.length?el('tr',{},el('td',{text:'合計'}),...KINDS.map(([k])=>num(h(total(k)))),num(h(sumOf(K,'paid')))):null})]];
  }
  const last=yesterday(),T=solo||view.from>last?[]:trendAll(view.from,view.to<last?view.to:last),ids=[...new Set([...N.rows.map(r=>r.s.id),...plans.map(r=>r.id),...K.map(r=>r.id)])];
  const rows=ids.map(id=>{const w=N.rows.find(r=>r.s.id===id),pl=plans.find(r=>r.id===id)||{plan:0,act:0},k=K.find(r=>r.id===id),t=T.find(x=>x.id===id),on=STAFF.some(s=>s.id===id),name=nameOf(id),tip=on?tipRows.find(r=>r.who===name):null;return {name,label:on?name:goneName(id),...pl,paid:k?.paid||0,days:w?.w.came||0,late:t?.late||0,off:t?.off||0,tip:tip?.sum||0,cost:w?.cost??null};}).sort((a,b)=>b.act-a.act||b.plan-a.plan),top=Math.max(0,...rows.map(r=>Math.max(r.plan,r.act)));
  const plan=sumOf(rows,'plan'),act=sumOf(rows,'act'),times=n=>n?n+'回':'—',wide=(Date.parse(view.to)-Date.parse(view.from))/DAY>62?16:0;
  return [[el('div',{class:'rx-pad rx-tight'},heading(tabs,{tip:TIP.plan+'\n\n稼働時間：休憩を除いた時間です（今日の分も入ります）。\n出勤：打刻の記録がある日数です（今日の分も入ります）。\n遅刻・欠勤：期間のうち昨日までの回数です（欠勤は、当日欠勤と無断欠勤の合計）。',right:[el('span',{text:'昨日まで：予定 '+hrs(plan)+'・実績 '+hrs(act)+'・差 '+gapText(act-plan)}),key([['実績',TONE.sales],['シフトの予定','#4b5661','tick']])]})),
   sheet([['スタッフ'],['実績（開始〜終了）','',182+wide],['予定','is-num',88+wide],['差','is-num',84+wide],['稼働時間','is-num',88+wide],['出勤','is-num',60+wide],...(solo?[]:[['遅刻','is-num',52],['欠勤','is-num',52]]),['チップ','is-num',74],['人件費','is-num',104+wide]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),clipText(r.label))),el('td',{},inBar(r.act,top,hrs(r.act),{width:84,mark:r.plan||null})),num(hrs(r.plan)),num(gapText(r.act-r.plan)),strong(r.paid?hrs(r.paid):'—'),num(r.days+'日'),...(solo?[]:[num(times(r.late)),num(times(r.off))]),num(r.tip?money(r.tip):'—'),strong(r.cost==null?'—':money(r.cost)))),
    {keep:true,min:950+6*wide,empty:'この期間にシフトも勤務の記録もありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:hrs(act)}),num(hrs(plan)),num(gapText(act-plan)),num(hrs(sumOf(rows,'paid'))),num(sumOf(rows,'days')+'日'),...(solo?[]:[num(times(sumOf(rows,'late'))),num(times(sumOf(rows,'off')))]),num(money(sum(rows,r=>r.tip))),num(money(N.staff))):null})]];
 }
 const costPart=N=>[[panel(soloStaff()?'自分の人件費':'スタッフ別の人件費',{tip:WAGE_TIP(),right:[more('詳細を表示',toTab('labour'))]}),wageTable(N.rows)]];
 // 遅刻・欠勤 (Deputy's Attendance and absence report, https://help.deputy.com/hc/en-au/articles/9849035622927 ): the numbers of
 // rough-attendance.js as they are (スキマくんAI says the same), over the last months chosen, against the same months before. Approved leave
 // and 病欠 are not counted (Fair Work). What to do about it is the manager's to decide: the words say only the counts.
 const attSpan=()=>spanOf(view.att.months,staffDay(new Date(NOW))),miss=t=>t.late+t.off;
 function attNow(){
  const [a,b]=attSpan(),[x]=spanOf(view.att.months*2,staffDay(new Date(NOW))),end=new Date(a+'T12:00');end.setDate(end.getDate()-1);
  const old=trendAll(x,staffDay(end)),was=new Map(old.map(t=>[t.who,t])),list=trendAll(a,b).map(t=>{const o=was.get(t.who);return {...t,old:o,gap:miss(t)-(o?miss(o):0)};});
  return {a,b,list,n:list.reduce((n,t)=>n+miss(t),0),was:old.reduce((n,t)=>n+miss(t),0),old};
 }
 // A difference of one may be chance, so it is not named (as rough-attendance-year.js's GAP).
 const gapOf=t=>Math.abs(t.gap)<GAP?'—':(t.gap>0?'▲ ':'▼ ')+Math.abs(t.gap)+'回',times=(v,u='回')=>v?v+u:'—';
 const ATT_COLS=()=>[['who','スタッフ',t=>t.who,'up'],['offRate','欠勤の割合',t=>t.days?trendPct(t.offRate):'—','',118],['days','シフトの日数',t=>t.days+'日','',110],['late','遅刻',t=>times(t.late),'',52],['lateMin','遅刻の合計',t=>times(t.lateMin,'分'),'',82],
  ['absent','当日欠勤',t=>times(t.absent),'',70],['noshow','無断欠勤',t=>times(t.noshow),'',78],['punchFix','打刻の修正',t=>times(t.punchFix),'',110],...(submitOn()?[['subLate','シフト提出の遅れ',t=>times(t.subLate),'',122],['subFix','シフト提出後の変更',t=>times(t.subFix),'',166]]:[]),['gap','前の期間との差',gapOf,'',118]];
 const attList=list=>{const {sort,dir}=view.att,k=dir==='asc'?1:-1;return [...list].sort((a,b)=>(sort==='who'?a.who.localeCompare(b.who,'ja'):(a[sort]-b[sort]))*k||b.offRate-a.offRate||a.who.localeCompare(b.who,'ja'));};
 function attCsv(){const A=attNow(),cols=ATT_COLS();return csvOf('勤怠_'+A.a+'_'+A.b+'.csv',[cols.map(c=>c[1]),...attList(A.list).map(t=>cols.map(c=>c[2](t)))]);}
 const ATT_AXES=[['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤'],['punchFix','打刻の修正']];
 function attPart(A){
  const list=A.list,cols=ATT_COLS(),shown=attList(list),byOff=[...list].sort((a,b)=>b.offRate-a.offRate||miss(b)-miss(a)),who=list.find(t=>t.who===view.att.who)||byOff[0],mo=lastMonths(Math.max(6,view.att.months),staffDay(new Date(NOW)));
  // Each corner is the count per shift day against the most among the staff, so people with more shifts are not counted against.
  const rateOf=(t,k)=>t.days?t[k]/t.days:0,top=Object.fromEntries(ATT_AXES.map(([k])=>[k,Math.max(0,...list.map(t=>rateOf(t,k)))])),norm=t=>ATT_AXES.map(([k])=>top[k]?rateOf(t,k)/top[k]:0),avg=ATT_AXES.map((_,i)=>list.length?list.reduce((n,t)=>n+norm(t)[i],0)/list.length:0);
  const months=mo.map(m=>trendAll(m.from,m.to)),sumOf=k=>list.reduce((n,t)=>n+t[k],0),days=sumOf('days'),off=sumOf('off'),most=Math.max(.01,...list.map(t=>t.offRate)),far=t=>days>0&&t.off>=3&&t.offRate>off/days*3;
  const chooser=el('select',{'aria-label':'スタッフ'},[...list].sort((a,b)=>a.who.localeCompare(b.who,'ja')).map(t=>el('option',{value:t.who},t.who)));chooser.value=who?.who||'';chooser.addEventListener('change',()=>{view.att.who=chooser.value;paint();});
  const lead=el('div',{class:'rx-trio'},panel('遅刻・欠勤の動き',{tip:'全員の、月ごとの回数です。\nまだ終わっていない月は入れません。\n月は、給与の締め日で区切った「月度」です（「稼働時間」の「月ごと」と同じ数え方）。\n承認した休暇と「病欠」は数えません。',right:[more('詳細を表示',()=>{view.kpi.staff='hours';view.list.hours='months';view.year.kind='late';paint();}),el('span',{text:'全員の欠勤の割合 '+(days?trendPct(off/days):'—')})]},trends(mo.map(m=>m.month+'月'),[['late','遅刻',TONE.sales],['absent','当日欠勤',HEAT[0]],['noshow','無断欠勤',TONE.third]].map(([k,label,color])=>({label,color,values:months.map(l=>l.reduce((n,t)=>n+t[k],0))})))),
   panel(spanWord(),{},pair(ATT_AXES.slice(0,3).map(([k,label])=>({label,text:sumOf(k)+'回',side:'前の同じ期間 '+A.old.reduce((n,t)=>n+t[k],0)+'回'})))),
   panel(chooser,{tip:'遅刻・当日欠勤・無断欠勤・打刻の修正の多さを、1人ずつ図にしたものです。\n外に広がっているほど、回数が多い人です。\n点線は、全員の平均です。\n赤は、欠勤が3回以上で、割合が全員の平均の3倍を超えた人です。\n\nシフトの日数で割って比べるので、シフトの多い人が不利になりません。\n承認した休暇は数えません。',right:[key([['本人',who&&far(who)?TONE.minus:TONE.sales,'line'],['平均','#a9b3bb','dash']])]},who?diamond(ATT_AXES.map(([k,label])=>({label,text:who[k]+'回'})),norm(who),avg,{bad:far(who)}):null));
  const cell=(t,[k,,text])=>k==='who'?el('td',{},el('span',{class:'rx-who'},listFace(t.who),button(t.who,()=>{view.att.who=t.who;paint();},{class:'rx-link',title:t.who+'のひし形を見る'}))):k==='offRate'?el('td',{},t.days?inBar(t.offRate,most,trendPct(t.offRate),{width:52,...(far(t)?{color:TONE.minus}:{})}):'—'):el('td',{class:'is-num'+(k==='noshow'&&t.noshow?' is-minus is-strong':k==='gap'?' is-strong':''),...(k==='gap'&&t.old?{title:ATT_AXES.slice(0,3).map(([x,label])=>label+' '+t.old[x]+'回 → '+t[x]+'回').join('・')}:{})},text(t));
  const foot=el('tr',{},cols.map(([k])=>k==='who'?el('td',{text:'合計'}):k==='offRate'?el('td',{text:days?trendPct(off/days):'—'}):el('td',{class:'is-num',text:k==='gap'?(A.n-A.was>0?'+':A.n-A.was<0?'−':'')+Math.abs(A.n-A.was)+'回':k==='days'?days+'日':times(sumOf(k),k==='lateMin'?'分':'回')})));
  return [lead,listBox('スタッフ別の勤怠',{cls:'rough-rep-attbox',tip:'スタッフごとに、選んだ期間の遅刻・欠勤などの回数を数えます。\n欠勤の割合は、シフトの日のうち、当日欠勤か無断欠勤だった日の割合です。\n承認した休暇と「病欠」は数えません（法律で守られた休みのため）。\n\n前の期間との差は、遅刻と欠勤の合計を、前の同じ長さの期間と比べます。\n名前を押すと、上のひし形がその人になります。',right:[el('span',{text:slash(A.a+'T12:00')+' 〜 '+slash(A.b+'T12:00')})]},
   sheet(cols.map(([k,label,,first,w])=>[sortHead(view.att,k,label,first||'down',['who','offRate'].includes(k)?'':'is-num','.rough-rep-attbox'),'',w]),shown.map(t=>el('tr',{},cols.map(c=>cell(t,c)))),{keep:true,min:submitOn()?1114:854,empty:'スタッフがいません。',foot:list.length?foot:null}))];
 }
 // 渡し済みにする: the people still to be handed their part of the period's tips, ticked; the business hands the money over
 // itself (Jobber: tips are not paid out to employees through it), and the mark fixes how each tip was split.
 const toHand=r=>round2(r.company-r.paid);
 function handTips(rows){
  const due=rows.filter(r=>toHand(r)>0.004),tick=label=>{const x=el('input',{type:'checkbox','aria-label':label});x.checked=true;return x;};
  const all=tick('すべて選ぶ'),boxes=due.map(r=>tick(r.who+'を選ぶ')),total=el('strong'),chosen=()=>due.filter((r,i)=>boxes[i].checked);
  const sync=()=>{all.checked=chosen().length===due.length;total.textContent=money(sum(chosen(),toHand));};
  all.addEventListener('change',()=>{boxes.forEach(x=>{x.checked=all.checked;});sync();});boxes.forEach(x=>x.addEventListener('change',sync));sync();
  const list=table([['','is-pick'],['スタッフ'],['まだ渡していない額','is-num']],due.map((r,i)=>el('tr',{},el('td',{class:'is-pick'},boxes[i]),el('td',{},clipText(r.who)),num(money(toHand(r))))),'');
  list.querySelector('th').replaceChildren(all);
  roughDialog('チップを渡し済みにする',el('div',{class:'rough-rep-hand'},el('p',{class:'rough-rep-count',text:coverText(view.from,view.to)}),list,el('p',{class:'rough-rep-handsum'},'合計 ',total)),{width:480,saveLabel:'渡し済みにする',
   tip:'スタッフにチップを渡した後に、印を付けます。\nスキマくんからは、お金を渡しません。\n\n・渡すのは、事業所が受け取ったチップを分けた額です。\n・スタッフ本人が受け取ったチップは、本人のものなので入りません。\n\n渡し済みにすると、チップの分け方は変えられません。',
   async onSave(){
    const go=chosen();if(!go.length)return '渡したスタッフを選んでください。';
    if(!await confirmPopup('渡し済みにする',[(go.length===1?go[0].who:go[0].who+'ほか'+(go.length-1)+'人')+'の、チップ '+money(sum(go,toHand))+' を渡し済みにします。','チップの分け方は、この後は変えられません。','元に戻すことはできません。']))return false;
    bookings.payTips(go.map(r=>r.who),view.from,view.to,me,NOW);paint();toast(go.length+'人のチップを渡し済みにしました');}});
 }
 // チップ (Square's tips by team member, with cash tips the person declares apart): per person 渡す額 (the business took
 // it and hands it on; how much is handed already), 本人の受け取り (申告), the total and the number of tips. Apart from
 // 売上 and GST, and from the work rankings (業績).
 function tipPart(parts,rows){
  const company=sum(rows,r=>r.company),own=sum(rows,r=>r.own),paid=sum(rows,r=>r.paid),all=sum(rows,r=>r.sum),top=Math.max(0,...rows.map(r=>r.sum)),N=allTips().filter(x=>inRange(x.t,view.from,view.to)).length;
  const cols=[['日付',x=>dayT(x.t)],['受付番号',x=>noLink(x.b)],['区分',x=>x.kind==='own'?'スタッフが直接もらった額':'渡す額'],['受け取り方法',x=>clipText(x.how||'')],['渡した日',x=>x.kind==='own'?'—':x.paid?dayT(x.paid.t):'まだ'],['金額',x=>money(x.sum),'is-num']];
  const sorted=[...parts].sort((x,y)=>y.t-x.t),some=(title,ok)=>()=>drill(title,TIP.tips,sorted.filter(ok),[['スタッフ',x=>clipText(x.who)],...cols]);
  const hand=button('渡し済みにする',()=>handTips(rows),{class:'primary'});hand.disabled=!rows.some(r=>toHand(r)>0.004);
  const lead=panel('チップの内訳',{tip:TIP.tips,right:[el('span',{text:N+'件'}),more('詳細を表示',some('チップ',()=>true))]},shares([{label:'まだ渡していない',value:round2(company-paid),color:TONE.cost,open:some('まだ渡していないチップ',x=>x.kind!=='own'&&!x.paid)},{label:'渡し済み',value:paid,color:TONE.sales,open:some('渡し済みのチップ',x=>x.kind!=='own'&&!!x.paid)},{label:'スタッフが直接もらった額（申告）',value:own,color:TONE.soft,open:some('スタッフが直接もらった額（申告）',x=>x.kind==='own')}].map(x=>({...x,text:money(x.value)}))),note('渡す額（事業所が受け取ったチップ）',money(company)));
  return [lead,listBox(soloStaff()?'自分のチップ':'スタッフ別のチップ',{tip:TIP.tips,right:[hand]},sheet([['スタッフ'],['合計','',250],['渡す額','is-num',110],['うち渡し済み','is-num',116],['スタッフが直接もらった額','is-num',162],['件数','is-num',80]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.who),button(r.who,()=>drill(r.who+'のチップ',TIP.tips,sorted.filter(x=>x.who===r.who),cols),{class:'rx-link'}))),el('td',{},inBar(r.sum,top,money(r.sum))),num(money(r.company)),num(money(r.paid)),num(money(r.own)),num(r.n+'件'))),
   {empty:'この期間のチップはありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:money(all)}),num(money(company)),num(money(paid)),num(money(own)),num(N+'件')):null}))];
 }
 function paint(){
  keptList=null;
  if(!TABS().some(([k])=>k===view.tab)){view.tab='sales';usual();}
  if(view.kpi.staff==='att'&&soloStaff())view.kpi.staff='hours';
  closing=view.tab==='staff'&&view.kpi.staff==='close'?payroll.draw():null;
  const old=headCsv.querySelector('a.rough-rep-csv');if(old)URL.revokeObjectURL(old.href);
  // Each tab as wide as its word in bold (data-label), so choosing one moves none of the others.
  const tabs=switchGroup(TABS(),view.tab,v=>{view.tab=v;usual();paint();},'集計の種類');for(const b of tabs.children)b.dataset.label=b.textContent;
  headTabs.replaceChildren(tabs);
  headCsv.replaceChildren(...[csv()].filter(Boolean));
  bar.replaceChildren(periodPart(),el('span',{class:'rx-ends'},...rowEnd().filter(Boolean)));
  body.replaceChildren(...({sales,labour,bills:billsTab,gst,staff:staffTab})[view.tab]());
 }
 node.append(bar,body);usual();paint();
 const events=['rough-ads','rough-expenses','vendor-settings','rough-shifts','rough-staff'],onChange=()=>paint();
 events.forEach(e=>addEventListener(e,onChange));
 const headTip=headInfo(()=>'事業所の売上・入金・利益を、期間ごとに数えて見る画面です。\n上のタブで、'+TABS().map(([,w])=>w).join('・')+'を切り替えます。\n\n'+
  '・日付の横の矢印：見る期間を前後に動かします。\n・検索：サービスやスタッフなどの条件で、数える予約を選びます（概要・請求と入金）。\n・数字のカード：押すと、その中身のグラフと表が下に出ます。\n・CSV：会計ソフトや税理士に渡すファイルを書き出します。','集計レポートの説明');
 return {title:'集計レポート',titleIcon:'chart-bar',headTip,headerExtra:headTabs,headerCsv:headCsv,node,refresh:onChange,mount(){},dispose(){events.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

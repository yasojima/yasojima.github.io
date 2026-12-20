import {dateBox} from './rough-date.js';
import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,infoTip,confirmPopup,gstIncluded,payTiming,invoiceRule,companyDay,termsDue,companySnapshot} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import {jobProfit} from './rough-bookings-view.js';
import {sampleBookings,money,NOW,amount,taken,bookingHref,when,statusOf,teamOf,dueOf,owedOf,monthBills,adjustNo,moneyDues,allTips,tipShares,gstShare,docNo,linesOf,STATUS} from './rough-bookings-view.js';
import {countryRule} from './rough-country.js';
import * as bookings from './rough-bookings-view.js';
import {isAdmin} from './rough-chores.js';
import {flagName} from './rough-settings-extra.js';
import {media,mediumName,DIRECT} from './rough-ads.js';
import {adSpend,expenseTotal,expenseGst,expenseHrefOf,gstIn} from './rough-expenses-view.js';
import {STAFF,PAY_HOW,workedBetween,soloStaff,people,formerStaff,formerOf,nameOf,shiftState,payOn,costOn,payExtra,workShift} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {GST_STORE,GST_ASKS,gstAsk,resetGstAsks} from './rough-gst-answers.js';
import {documentLink} from '../core/local-files.js';
import {spanOf,trendAll,pct as trendPct,TREND_TIP,TREND_SPANS,TREND_SPAN} from './rough-attendance.js';
import {lastMonths,GAP} from './rough-attendance-year.js';
import {yearPart} from './rough-report-year.js';
import {submitOn} from './rough-shift-submit.js';
import {TONE,heading,box,more,key,row,note,hero,panel,halves,ranks,shares,upLine,upright,steps,trends,diamond,sheet,listBox,inBar} from './rough-report-parts.js';
import {listFace} from './rough-face.js';
import {payrollPanel} from './rough-payroll.js';
import {switchGroup,stepButtons,periodButton} from './rough-topbar.js';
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
const round2=n=>Math.round(n*100)/100;
const inRange=(t,from,to)=>{if(t==null)return false;const d=ymd(t);return d>=from&&d<=to;};
const sum=(list,f)=>round2(list.reduce((n,x)=>n+(f(x)||0),0));
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const pctText=v=>v==null?'—':v+'%';
const count=n=>(Number.isInteger(n)?n:Math.round(n*10)/10)+'件';
const quoteOn=()=>vendorSetting('quote')==='on';
const recurringOn=()=>vendorSetting('recurring')==='on';

// --- What each booking says, read from its own record ---
// A later visit of a 定期 is made by the server from the first request: it is not a new request or a
// new booking, only another visit of the same one.
const laterVisit=b=>!!b.series&&(b.n||0)>1;
const firstMail=(b,ok)=>{const t=(b.mails||[]).filter(ok).map(m=>m.t);return t.length?Math.min(...t):null;};
const quoteSent=b=>b.quote!=null?firstMail(b,m=>(m.files||[]).includes('quote')):null;
// 予約の確定: the date was fixed (and, where money is taken first, paid). A cancelled booking counts
// from the time it had been fixed.
const bookedAt=b=>{const fixed=firstMail(b,m=>m.type==='booking-fixed');return b.status==='cancelled'?fixed:['fixed','done'].includes(statusOf(b))?(fixed??b.got):null;};
const isDone=b=>b.status==='done'&&!!b.at;
// Before tax (1-1 of the 2026-12-12 check against the large products): a business that has applied for GST counts its sales,
// expenses and profit without the GST, which is the ATO's money (Jobber: Revenue is invoiced before tax,
// https://help.getjobber.com/es/articles/insights-dashboard/ , and Job costing takes the pre-tax price,
// https://help.getjobber.com/hc/en-us/articles/14343244961175-Job-Costing ; Housecall Pro leaves tax out too). The GST of an
// amount is the GST its papers show (gstOfShare with the booking's taxable share). Not applied: the amounts as they are.
const exOf=(v,share=1)=>gstIncluded()?round2(v-gstOfShare(round2(v),share)):round2(v);
const priceOf=b=>exOf(amount(b),gstShare(b));
// 売上 of one finished booking: its 確定金額 less what was given back, before tax when the business has applied for GST.
const earned=b=>exOf(round2(amount(b)-(b.refunded||0)),gstShare(b));
// What a cancelled booking keeps is a sale too (1-5): the cancellation fee billed (not when its invoice was made void), or the
// money not given back, whichever is more — what the GST tab counts as kept. It counts on the day it is known: the
// cancellation, or the day a customer's cancel was checked (キャンセルを確かめる) when only the fee, no money, is kept. All of
// it is taxable, as the fee invoice. A fee closed as 回収不能 stays a sale (Jobber: bad debt does not lower revenue).
const keptOf=b=>b.status!=='cancelled'?0:Math.max(b.voided?0:b.fee||0,round2(taken(b)-(b.refunded||0)));
const keptAt=b=>b.cancelBy==='customer'&&b.checked>b.cancelAt&&round2(taken(b)-(b.refunded||0))<=0.004?b.checked:b.cancelAt;
const keptNet=b=>exOf(keptOf(b),1);
// 決済の手数料 (1-2): each payment can carry the payment company's fee (fee: dollars, GST included), the payout it was paid out
// in (payoutId) and that payout's day (payoutDate), as Jobber's Transactions (Fee, Payout #) and Payouts (Gross, Fees, Net)
// show them (https://help.getjobber.com/hc/en-us/articles/115009611927-Jobber-Payments-Reports ). A payment without them
// (cash, a sample before the payment company) has no fee. The fee is a cost of the business: it lowers the profit (before
// tax for a business with GST, whose GST on the fee is claimed with 仕入れのGST).
const feeOf=p=>Math.max(0,Number(p?.fee)||0);
// 未収金 (未払い): 予約一覧's owedOf, the same number as 顧客名簿's 未払い and 取引明細書: what the bills sent still ask for
// (Jobber's client balance: issued invoices only). 回収不能 (Jobber's Bad debt) leaves it and is listed on its own.
const owed=owedOf;
// 未払い（未収金）today, for 概要, the reports by mail and スキマくんAI: {n, sum, list:[{no, name, sum, due ('YYYY-MM-DD'|null), b}]},
// the largest first.
export function owedNow(){
 const list=sampleBookings().filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)).map(b=>{const d=dueOf(b);return {no:b.no,name:b.name,sum:owed(b),due:d?ymd(d):null,b};});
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
 const pays=moneyDues().filter(d=>d.kind==='決済').map(d=>({...d,kind:'支払い',no:d.b.no}));
 return {all:[...bills,...pays].sort((p,q)=>p.due-q.due),late:bills.filter(x=>x.late),soon:bills.filter(x=>x.soon),payLate:pays.filter(x=>x.late),paySoon:pays.filter(x=>x.soon)};
}
const dueWords=(late,soon)=>late.length||soon.length?(late.length?'期日切れ '+late.length+'件・'+money(sum(late,x=>x.sum)):'')+(late.length&&soon.length?'、':'')+(soon.length?'1日以内 '+soon.length+'件':''):'なし';
// --- 請求書 (1-8): one row per bill sent, as Jobber's invoices list and Invoices report
// (https://help.getjobber.com/en/articles/invoices-list-page-and-key-metrics/ , https://help.getjobber.com/en/articles/invoices-report/ ):
// the invoice after the work, a cancellation fee's invoice, a receipt for work paid on the spot or ahead with no invoice,
// and a 1か月ごと month's bill (its visits are not billed one by one). Each:
// {key, no, b, kind ('invoice'|'fee'|'receipt'|'month'|'void'), t (issued), due, paidAt (null: not paid), total, balance,
//  status ('awaiting'|'late'|'paid'|'bad'|'void'), days (issued → paid, whole days; null: not paid), lines [{name, qty, unit, free}]}.
// The numbers are 予約一覧's own (docNo: the prefix, the booking's number, -2 for a paper made again). The lines are 予約一覧's
// own (linesOf), with its 値引き as the last line (a negative unit). share: the part of a line that is taxable (1, 0 for a
// GST-free line; a discount is shared between the taxable and the GST-free lines as the booking's papers share it, gstShare).
const INV_STATUS={awaiting:'支払い待ち',late:'期日切れ',paid:'支払い済み',bad:'回収不能',void:'無効'};
const numberOf=(b,k,doc)=>docNo(b,k==='fee'||k==='void'?'invoice':k==='month'?'month@'+doc.key:k,k==='month'?{}:doc);
const lineOut=(x,b)=>{const discount=!!x.discount,free=!discount&&x.gst===false;
 if(!discount)return {name:x.name,qty:Number(x.qty)||0,unit:Number(x.unit)||0,share:free?0:1,free};
 // The taxable part of the discount: what makes the booking's taxable lines and the discount come to gstShare of its total.
 const list=linesOf(b).filter(y=>!y.discount),all=sum(list,y=>(Number(y.qty)||0)*(Number(y.unit)||0)),tax=sum(list.filter(y=>y.gst!==false),y=>(Number(y.qty)||0)*(Number(y.unit)||0));
 return {name:x.name,qty:Number(x.qty)||0,unit:Number(x.unit)||0,share:all>0.004?tax/all:1,free:false,discount:true};};
const lastPay=b=>Math.max(0,...(b.pays||[]).map(p=>p.t))||null;
const statusFor=(balance,due,bad)=>bad?'bad':balance<=0.004?'paid':due!=null&&dayNo(NOW)>dayNo(due)?'late':'awaiting';
export function invoiceRows(){
 const out=[],terms=t=>termsDue(t,invoiceRule().terms);
 for(const b of sampleBookings()){
  const d=b.docs||{},inv=d.invoice&&!d.invoice.undone?d.invoice:null,rc=d.receipt&&!d.receipt.undone?d.receipt:null;
  for(const p of (b.prev||[]).filter(p=>p.k==='invoice'&&p.end?.how==='void'))out.push({key:b.no+'|void|'+p.t,no:numberOf(b,'void',p),b,kind:'void',t:p.t,due:p.due??terms(p.t),paidAt:null,total:Number(p.value)||0,balance:0,status:'void',days:null,lines:[]});
  if(d.month)continue;
  const fee=b.status==='cancelled';
  if(fee&&!inv)continue;
  const doc=inv||(b.status==='done'&&rc?rc:null);if(!doc)continue;
  const k=fee?'fee':inv?'invoice':'receipt',total=fee?b.fee||0:amount(b),balance=owedOf(b),paidAt=balance<=0.004&&!b.bad?(k==='receipt'?doc.t:lastPay(b)??doc.t):null,due=k==='receipt'?doc.t:doc.due??terms(doc.t);
  out.push({key:b.no+'|'+k,no:numberOf(b,k,doc),b,kind:k,t:doc.t,due,paidAt,total,balance,status:statusFor(balance,due,b.bad),days:paidAt?Math.max(0,Math.round((dayNo(paidAt)-dayNo(doc.t))/DAY)):null,
   lines:fee?[{name:'キャンセル料',qty:1,unit:b.fee||0,share:1,free:false}]:linesOf(b).map(x=>lineOut(x,b))});
 }
 const list=sampleBookings();
 for(const x of monthBills()){
  const visits=list.filter(y=>x.visits.includes(y.no)),b=visits[0]||list.find(y=>y.series===x.series);if(!b||x.t==null)continue;
  const refunds=sum(x.refunds,r=>r.sum),balance=x.paid||x.bads.some(y=>!y.undone)?0:round2(x.sum),bad=x.bads.some(y=>!y.undone);
  out.push({key:x.series+'|'+x.month,no:numberOf(b,'month',{key:x.month}),b,kind:'month',t:x.t,due:x.due,paidAt:x.paid||null,total:round2(x.sum-refunds),balance,status:statusFor(balance,x.due,bad),days:x.paid?Math.max(0,Math.round((dayNo(x.paid)-dayNo(x.t))/DAY)):null,
   lines:visits.map(y=>({name:y.service+'（'+slash(y.at)+'）',qty:1,unit:amount(y),share:gstShare(y),free:gstShare(y)<0.0001}))});
 }
 return out.sort((x,y)=>x.t-y.t);
}
// 入金までの日数 (1-9, Jobber's Average time to get paid and Invoice payment time): the bills paid in the period, from the day
// each was issued to the day it was paid. → {days (average, whole days; null: none), n}.
export function payDaysOf(from,to){
 const paid=invoiceRows().filter(x=>x.paidAt!=null&&x.kind!=='receipt'&&inRange(x.paidAt,from,to));
 return {days:paid.length?Math.round(paid.reduce((n,x)=>n+x.days,0)/paid.length*10)/10:null,n:paid.length};
}
// Aging from the bill's due date (ServiceTitan, Simpro): days past it, counted once its day has ended
// (as 予約一覧 does); 0 or less is before the due date; null is not billed yet (no due date).
const dayNo=t=>+new Date(ymd(t)+'T12:00');
const lateOf=b=>{const due=dueOf(b);return due==null?null:Math.round((dayNo(NOW)-dayNo(due))/DAY);};
const lateText=b=>{const n=lateOf(b);return n==null?'—':n>0?n+'日':'期日の前';};
const crew=b=>b.staff?(teamOf(b.staff)||[b.staff]):[];

// Money in and out in the period, each payment on its own date; refunds count on theirs.
function moves(from,to,list=sampleBookings()){
 const out=[];
 for(const b of list){
  for(const p of b.pays||[])if(inRange(p.t,from,to))out.push({b,t:p.t,how:p.how,sum:p.sum,fee:feeOf(p),p});
  for(const r of b.refunds||[])if(inRange(r.t,from,to))out.push({b,t:r.t,how:'返金',sum:-r.sum});
 }
 return out.sort((x,y)=>x.t-y.t);
}

// 広告の媒体: per medium (tag: the mark of the link the customer came by; otherwise the customer's own answer),
// the requests received in the period, the bookings made from them and their amount, and 広告費 (tagged media only).
export function mediaRows(from,to,tag=true){
 const sourceOf=tag?b=>b.via||'':b=>b.found||'未回答';
 const asked=sampleBookings().filter(b=>!laterVisit(b)&&inRange(b.got,from,to)),spend=adSpend(from,to);
 const keys=tag?[...media().map(m=>m.key),'']:[...new Set(asked.map(sourceOf))].sort((a,b)=>asked.filter(x=>sourceOf(x)===b).length-asked.filter(x=>sourceOf(x)===a).length);
 return keys.map(k=>{const list=asked.filter(b=>sourceOf(b)===k),jobs=list.filter(b=>b.status!=='cancelled'&&bookedAt(b)!=null),revenue=sum(jobs,earned),cost=tag&&k?spend[k]||0:null;
  return {k,list,jobs,revenue,cost,avg:jobs.length?round2(revenue/jobs.length):null};});
}
const roi=(r,c)=>c?Math.round((r-c)/c*100):null,roas=(r,c)=>c?Math.round(r/c*10)/10:null;
function mediaTotal(rows){const paid=rows.filter(r=>r.cost);const c=sum(paid,r=>r.cost),r=sum(paid,r=>r.revenue);return {cost:c,revenue:r,roi:roi(r,c),roas:roas(r,c)};}

// Every figure of one period, so the period before can be counted the same way.
// Exported so the AI's answers count with the same parts as this screen and show the same numbers.
// flt (optional, 1-11): {staff, service} narrows the bookings to one person's (a team's booking counts for each member) or
// one service's, as Jobber's and Housecall Pro's report filters do. Without it, all of the business's.
// sales = 作業終了 (workSales) + what cancelled bookings kept (feeSales, fees); fee: the payment companies' fees on the money in.
const pool=flt=>sampleBookings().filter(b=>(!flt?.staff||crew(b).includes(flt.staff))&&(!flt?.service||b.service===flt.service));
export function figures(from,to,flt){
 const all=pool(flt);
 const done=all.filter(b=>isDone(b)&&inRange(b.at,from,to)),fees=all.filter(b=>keptOf(b)>0.004&&inRange(keptAt(b),from,to));
 const workSales=sum(done,earned),feeSales=sum(fees,keptNet),sales=round2(workSales+feeSales),pays=moves(from,to,all),collected=sum(pays,x=>x.sum),fee=sum(pays,x=>x.fee);
 const asked=all.filter(b=>!laterVisit(b)&&inRange(b.got,from,to));
 const won=asked.filter(b=>quoteSent(b)!=null||bookedAt(b)!=null);
 const seen=new Set(),leads=asked.filter(b=>b.flag==='new'&&!seen.has(b.id)&&seen.add(b.id));
 const booked=all.filter(b=>!laterVisit(b)&&inRange(bookedAt(b),from,to));
 // Returning: the customer had used the business before (フラグ「利用あり」) or finished an earlier booking before the period.
 const back=done.filter(b=>b.flag==='used'||all.some(x=>x!==b&&x.id===b.id&&isDone(x)&&ymd(x.at)<from));
 const sentQ=all.filter(b=>inRange(quoteSent(b),from,to)),wonQ=all.filter(b=>quoteSent(b)!=null&&inRange(bookedAt(b),from,to));
 return {all,done,fees,sales,workSales,feeSales,pays,collected,fee,asked,won,leads,booked,back,sentQ,wonQ,
  avg:done.length?round2(workSales/done.length):null,askRate:pct(won.length,asked.length),backRate:pct(back.length,done.length),quoteRate:pct(wonQ.length,sentQ.length)};
}

// スタッフ別: finished work per person; a team's booking is shared equally among its members (2人なら0.5件と売上の半分ずつ).
// → [{name, n, sum, list}], the most 売上 first. Exported for スタッフの成績 (rough-scores-view.js), so its numbers are these.
export function staffShares(done){
 const per=new Map();
 for(const b of done){const c=crew(b);for(const p of c){const s=per.get(p)||{n:0,sum:0,list:[]};s.n+=1/c.length;s.sum+=earned(b)/c.length;s.list.push(b);per.set(p,s);}}
 return [...per].map(([name,s])=>({name,n:Math.round(s.n*10)/10,sum:round2(s.sum),list:s.list})).sort((a,b)=>b.sum-a.sum);
}
// The share of one booking's 売上 for each of its people, as staffShares counts it.
export const shareOf=b=>{const c=crew(b);return c.length?round2(earned(b)/c.length):0;};

// The days (months) of a period, each with its 売上 (as figures counts it), the booked work not finished yet (予定), the money in
// (入金), the bookings fixed (新しい予約) and the new customers: the series of the charts and of the table under them.
function slotsOf(from,to,by,flt){
 const F=figures(from,to,flt),key=t=>by==='day'?ymd(t):ymd(t).slice(0,7),list=[];
 for(let day=from;day<=to&&list.length<400;){const [y,m,d]=partsOf(day),k=key(day);if(!list.some(s=>s.k===k))list.push({k,label:k.replaceAll('-','/'),short:by==='day'?String(Number(k.slice(8))):Number(k.slice(5))+'月',n:0,sum:0,plan:0,collected:0,booked:0,leads:0});day=by==='day'?cal(y,m,d+1):cal(y,m+1,1);}
 const slot=new Map(list.map(s=>[s.k,s])),put=(t,f)=>{const s=t==null?null:slot.get(key(t));if(s)f(s);};
 for(const b of F.done)put(b.at,s=>{s.n++;s.sum=round2(s.sum+earned(b));});
 for(const b of F.fees)put(keptAt(b),s=>{s.sum=round2(s.sum+keptNet(b));});
 for(const b of F.all)if(b.at&&!isDone(b)&&b.status!=='cancelled'&&statusOf(b)==='fixed'&&inRange(b.at,from,to))put(b.at,s=>{s.plan=round2(s.plan+priceOf(b));});
 for(const x of F.pays)put(x.t,s=>{s.collected=round2(s.collected+x.sum);});
 for(const b of F.booked)put(bookedAt(b),s=>{s.booked++;});
 for(const b of F.leads)put(b.got,s=>{s.leads++;});
 return list;
}

// --- Periods: the usual choices, and the period just before for the comparison ---
const PRESETS=[['today','今日'],['yesterday','昨日'],['week','今週'],['lastweek','先週'],['30','過去30日'],['month','今月'],['lastmonth','先月'],['quarter','今の四半期'],['lastquarter','前の四半期'],['year','今年'],['fy','今の年度（7月〜）'],['lastfy','前の年度（7月〜）'],['12m','過去12か月'],['all','すべて'],['custom','期間を指定']];
const at=cal;
function span(){
 const ts=sampleBookings().flatMap(b=>[b.got,b.at?+new Date(b.at):null,...(b.pays||[]).map(p=>p.t),...(b.refunds||[]).map(r=>r.t)]).filter(Boolean);
 return [ymd(Math.min(...ts)),ymd(Math.max(...ts))];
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
 el('thead',{},el('tr',{},heads.map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),
 el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty})))));
const num=text=>el('td',{class:'is-num',text});
const noLink=b=>el('a',{href:bookingHref(b.no),text:b.no});
// The bookings behind a figure, each opening 予約一覧. The definition sits behind the ⓘ of the title.
function drill(title,tip,list,cols){
 const rows=list.map(r=>el('tr',{},cols.map(([,f,cls])=>{const v=f(r);return el('td',{class:cls||''},v??'—');})));
 roughDialog(title,el('div',{class:'rough-rep-drill'},el('p',{class:'rough-rep-count',text:list.length+'件'}),table(cols.map(([h,,cls])=>[h,cls]),rows,'該当するものはありません。')),{width:820,tip});
}
const BK=[['受付番号',noLink],['お客様',b=>clipText(b.name)]];
const facts=pairs=>el('dl',{class:'rough-rep-facts'},pairs.filter(Boolean).map(([k,v])=>[el('dt',{text:k}),el('dd',{},v)]));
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
 // day worked, 月給 ÷ the days of that day's month for each day of the period. No pay on any day: not known (null).
 const costOf=(id,a,b)=>{let cost=0,known=false;
  for(let day=a;day<=b;){const p=costOn(id,day),[y,m,d]=partsOf(day);
   if(p){const rate=p.cost;known=true;
    if(p.how==='month')cost+=rate/new Date(Date.UTC(y,m+1,0)).getUTCDate();
    else{const w=workedBetween(id,day,day,today);cost+=p.how==='hour'?w.hours*rate:w.days*rate;}}
   day=cal(y,m,d+1);}
  return known?round2(cost):null;};
 const rows=STAFF.filter(s=>people().includes(s.name)).map(s=>{const w=workedBetween(s.id,from,until,today);return {s:{...s,pay:payOn(s.id,until)||s.pay},w,cost:costOf(s.id,from,until)};});
 // 月給 of someone taken off counts up to the day they were taken off.
 if(!soloStaff())for(const id of new Set([...formerStaff(),...Object.keys(shiftState.former||{})].filter(id=>!STAFF.some(s=>s.id===id)))){const f=formerOf(id),last=f?.at&&ymd(f.at)<until?ymd(f.at):until,w=workedBetween(id,from,last,today);
  if(w.days)rows.push({s:{id,name:nameOf(id),pay:payOn(id,last)||null,former:true},w,cost:costOf(id,from,last)});}
 const F=figures(from,to),sales=F.sales,spent=spentOf(from,to),fees=exOf(F.fee),staff=round2(rows.reduce((n,r)=>n+(r.cost||0),0));
 return {sales,spent,staff,fees,profit:round2(sales-spent-staff-fees),rows};
}
// 経費 of a period (経費の画面の合計, 修正依頼中は除く): before tax for a business with GST, less the GST it can claim (an
// expense over $82.50 without a tax invoice keeps its GST in the cost until one is attached, as 仕入れのGST does).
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
// Jobber's Taxation report shows two views of the same sales: accrual (based on sent invoices, bad debt in its own
// section) and cash (based on collected payments). Australia's rules (GST Act; 仕様書/国別の接続方法.md, AU 1):
// - accrual: a sale counts in the period of its invoice or of the first money received, whichever is earlier
//   (s 29-5); a later change of the amount counts on the document that settles it (s 29-20). Of an invoice made
//   again only the new one counts, and one made void counts nothing (only the money received);
// - a refund (adjustment note) lowers the GST in the period it is given back (s 29-20);
// - accrual only: a debt lowers it once written off (回収不能) or 12 months past its due date, whichever comes first
//   and only once (s 21-5); money received after that raises it again in the period received (s 21-10), with the
//   past period left as it was;
// - a cancelled booking: money paid as part of the price counts as it came, and the cancellation lowers the sale to
//   what is kept (the cancellation fee, or the money not given back yet); a deposit held as security (s 99) counts
//   only when kept on the cancellation or put to the price.
// Each line: {b,t,kind ('sale'|'refund'|'cancel'|'bad'|'recover'),label,sum (GST included),gst,ref}.

// The vendor's GST answers (rough-gst-answers.js, set in 設定「会社情報」).
const BAS_PRESET={month:'month',quarter:'quarter',year:'fy'};
const BASES=GST_ASKS[0].choices;

const byT=(x,y)=>x.t-y.t;
const earliest=list=>{const t=list.filter(v=>v!=null);return t.length?Math.min(...t):null;};
// A document made again (請求書を直す, a receipt made again) keeps the day of the first one, as an invoice edited in Xero keeps its
// date: the sale stays in its period with the new amount. Once that period is lodged, the difference comes as a 前の期の調整
// (Xero: an edit to a transaction in a finalised BAS goes to the next BAS as an unfiled amount). A void, a fee taken back (取りやめ), or a document from before the booking was put back (予約を戻す) ends the chain.
const lastMove=b=>Math.max(0,...(b.moves||[]).map(m=>m.t));
const firstDay=(b,k,t)=>{if(t==null)return null;let at=t;const cut=lastMove(b);
 for(const p of [...(b.prev||[])].reverse()){if(p.k!==k)continue;if(p.end?.how==='void'||p.end?.how==='undone'||p.undone||cut&&p.t<=cut)break;if(p.t!=null)at=Math.min(at,p.t);}return at;};
const docTimes=b=>{const d=b.docs||{},on=x=>x&&!x.undone?x.t:null;return [['請求書',firstDay(b,'invoice',on(d.invoice))],['領収書',firstDay(b,'receipt',on(d.receipt))],['月の請求',d.month?.t]].filter(([,t])=>t!=null).sort((x,y)=>x[1]-y[1]);};
// The booking's money as consideration, in time order: [{t,sum,label,kind ('pay'|'refund'|'cancel'),ref}]. A deposit held
// as security is not consideration until it is put to the price (the first invoice or receipt) or kept on a
// cancellation; a refund while it is held gives it back first, with no GST.
function moneyOf(b){
 // Each time as it was then: cancelled up to each 予約を戻す (b.moves), and as it is now after the last.
 const security=gstAsk('deposit')==='security',cancelled=b.status==='cancelled',cut=lastMove(b);
 const now=security?(cancelled?b.cancelAt??null:docTimes(b).find(([,t])=>t>cut)?.[1]??null):null;
 const puts=security?[...(b.moves||[]).flatMap(m=>[{t:m.cancelAt??m.t,put:true,gone:true},{t:m.t,reopen:true,m}]),...(now!=null?[{t:now,put:true,gone:cancelled}]:[])]:[];
 const steps=[...(b.pays||[]).map(p=>({t:p.t,p})),...(b.refunds||[]).map(r=>({t:r.t,r})),...puts].sort(byT);
 const out=[];let held=0,open=security;
 for(const s of steps){
  // Put back (予約を戻す): what was kept on the cancellation is taken back and held as security again (s 99), until it is
  // put to the price on the work's document. So it counts then, not when put back.
  if(s.reopen){open=true;held=round2(sum(out,x=>x.sum));if(held>0.004)out.push({t:s.t,sum:-held,label:'キャンセル料の取りやめ',kind:'cancel',ref:s.m.paper?adjustNo(b,s.m):''});else held=0;continue;}
  if(s.put){open=false;if(held>0.004)out.push({t:s.t,sum:round2(held),label:s.gone?'キャンセル（預かり金）':'一部入金を代金に充当',kind:s.gone?'cancel':'pay'});held=0;}
  else if(s.p){if(open&&s.p.label==='一部入金')held+=s.p.sum;else out.push({t:s.t,sum:s.p.sum,label:s.p.label||'入金',kind:'pay'});}
  else{const back=Math.min(held,s.r.sum);held-=back;if(s.r.sum-back>0.004)out.push({t:s.t,sum:-round2(s.r.sum-back),label:s.r.label||'返金',kind:'refund',ref:adjustNo(b,s.r)});}
 }
 return out;
}
// 回収不能 as 予約一覧 records it (b.bads): each close with its day and amount, kept when it is undone (undone: the day).
// A month's bill closed puts each visit's share on that visit, so money for the month comes on each visit's own pays.
const yearAfter=t=>{const [y,m,d]=partsOf(ymd(t));return endOn(cal(y+1,m,d));};
// Accrual only (s 21-5, 21-10): each close and the 12th month past the due date lower the GST by what is not lowered yet;
// money received after that raises it by what was lowered. A close undone raises what it lowered, except what is still
// owed 12 months past the due date. m: {total, pays, refunds, bads, due} of the booking (or of a month's bill).
function badLines(b,m,add){
 const steps=[];
 for(const x of m.bads){const c={t:x.t,owed:x.sum,label:'回収不能',v:0};steps.push(c);if(x.undone)steps.push({t:x.undone,undo:c});}
 const t12=m.due!=null&&yearAfter(m.due)<=NOW?yearAfter(m.due):null;
 const owedAt=t=>round2(m.total-sum(m.pays.filter(p=>p.t<=t),p=>p.sum)+sum(m.refunds.filter(r=>r.t<=t),r=>r.sum));
 if(t12!=null&&owedAt(t12)>0.004)steps.push({t:t12,owed:owedAt(t12),label:'期日から12か月',v:0});
 if(!steps.length)return;
 // Undone and closed again on the same day for the same amount, with no money between: the first close stands (one line,
// not three). Closed again for another amount (the invoice was changed between), each stays.
 const all=[...steps,...m.pays.map(p=>({t:p.t,paid:p.sum}))].sort(byT);
 for(let i=0;i<all.length-1;i++)if(all[i].undo&&all[i+1].owed!=null&&!all[i+1].undo&&ymd(all[i].t)===ymd(all[i+1].t)&&Math.abs(all[i+1].owed-all[i].undo.owed)<0.005){all.splice(i,2);i--;}
 let lowered=0;
 for(const s of all){
  if(s.paid!=null){const v=Math.min(s.paid,lowered);lowered-=v;add(b,s.t,'recover','回収',v);}
  else if(s.undo){const floor=t12!=null&&s.t>=t12?Math.max(0,owedAt(s.t)):0,v=Math.max(0,Math.min(s.undo.v,lowered-floor));s.undo.v-=v;lowered-=v;add(b,s.t,'recover','回収不能の取り消し',v);}
  else{const v=Math.max(0,s.owed-lowered);s.v=v;lowered+=v;add(b,s.t,'bad',s.label,-v);}
 }
}
// The GST of an amount of a booking, as its papers count it (予約一覧, a line can be GST-free: Jobber's Exempt from tax):
// 1/11 of the taxable part (gstShare). A sale, a refund and its adjustment note take the booking's share; what a
// cancelled booking keeps (its cancellation fee, and that fee left unpaid) is all taxable, as its fee invoice.
const gstOfShare=(v,share)=>gstIn(round2(v*share));
const gstOf=(b,v,kind)=>gstOfShare(v,kind!=='refund'&&b.status==='cancelled'?1:gstShare(b));
const MONTH_PAY=/^定期（.+分）$/;
const monthLabel=k=>+k.slice(5)+'月分';
function liveLines(basis){
 const out=[],add=(b,t,kind,label,v,ref='',g)=>{if(t!=null&&(Math.abs(v)>0.004||g&&Math.abs(g)>0.004))out.push({b,t,kind,label,sum:round2(v),gst:g??gstOf(b,round2(v),kind),ref});};
 const list=sampleBookings(),bills=monthBills(),ahead=payTiming()==='before',covered=new Map();
 // 全額前払い・1か月ごと: the month is paid ahead as one bill for all its visits, some not made yet. So the money and the sale
 // are the bill's; a visit counts only what differs from its share (1回の金額).
 if(ahead)for(const x of bills){
  const b=list.find(y=>x.visits.includes(y.no))||list.filter(y=>y.series===x.series).at(-1);if(!b)continue;
  for(const no of x.visits)covered.set(no,x);
  const paid=x.paid?[{t:x.paid,sum:x.sum}]:[],label='定期（'+monthLabel(x.month)+'）';
  // A month given back when the 定期 ends (the visits not made) lowers it in full, on the booking that carries its adjustment
  // note (on) and with that note's number; a receipt made again instead has no note.
  const back=()=>{for(const r of x.refunds){const on=list.find(y=>y.no===r.on)||b;add(on,r.t,'refund','返金',-r.sum,r.paper?adjustNo(on,r):'');}};
  if(basis==='cash'){for(const p of paid)add(b,p.t,'sale',label,p.sum);back();continue;}
  add(b,earliest([x.t,x.paid]),'sale','月の請求（'+monthLabel(x.month)+'）',x.sum);
  back();
  badLines(b,{total:x.sum,pays:paid,refunds:x.refunds,bads:x.bads,due:x.due},add);
 }
 for(const b of list){
  const bill=covered.get(b.no),items=moneyOf(bill?{...b,pays:(b.pays||[]).filter(p=>!MONTH_PAY.test(p.label||''))}:b),kind=x=>x.kind==='pay'?'sale':x.kind;
  // Cash, and an invoice made void with none in its place: the money as it came and went.
  // A fee put back to the booking (予約を戻す) moves no money: the fee's money becomes the booking's, on that day.
  if(basis==='cash'||b.voided&&!b.docs?.invoice){for(const x of items)add(b,x.t,kind(x),x.label,x.sum,x.ref);
   // (A deposit held as security: taken back into it in moneyOf, and counted when put to the price.)
   if(gstAsk('deposit')!=='security')for(const m of b.moves||[]){add(b,m.t,'cancel','キャンセル料の取りやめ',-m.sum,m.paper?adjustNo(b,m):'',gstIn(-m.sum));add(b,m.t,'sale','キャンセル料から回したお金',m.sum);}continue;}
  const cancelled=b.status==='cancelled';
  if(bill){
   const share=b.quote??b.price,more=cancelled?0:round2(amount(b)-share);
   // Known on its document, else on the money, else when the work was finished (作業終了).
   if(Math.abs(more)>0.004)add(b,docTimes(b)[0]?.[1]??earliest(items.map(x=>x.t))??(b.events||[]).find(e=>e.kind==='done')?.t??Date.parse(b.at),'sale','金額の変更',more);
   refundLines(b,more,items.filter(x=>x.kind==='pay'),items.filter(x=>x.kind==='refund'),add);
   continue;
  }
  const bads=b.bads||(b.bad?[b.bad]:[]),mb=b.series&&b.docs?.month?bills.find(y=>y.series===b.series&&y.month===b.docs.month.key):null,monthDue=mb?mb.due:undefined;
  // 予約を戻した after a fee was kept (b.moves): up to each return, the booking as it was cancelled; on that day the fee is
  // taken back (取りやめ, its adjustment note) and the money moved counts as this booking's, as received that day.
  const moves=[...(b.moves||[])].sort(byT);
  if(moves.length){
   let start=null;
   for(const m of moves){
    const part=[],put=(...a)=>{const n=out.length;add(...a);part.push(...out.splice(n));};
    const feeDoc=[...(b.prev||[])].reverse().find(p=>p.k==='invoice'&&p.end?.t===m.t);
    one(b,[...opening(items,start,moves),...items.filter(x=>(start==null||x.t>start)&&x.t<=m.t)],
     {part:true,cancelled:true,c:m.cancelAt??m.t,until:m.t,fee:m.fee,feeDoc,docs:[],bads:bads.filter(x=>(start==null||x.t>start)&&x.t<=m.t)},put);
    out.push(...part);
    add(b,m.t,'cancel','キャンセル料の取りやめ',-sum(part,x=>x.sum),m.paper?adjustNo(b,m):'',-sum(part,x=>x.gst));
    start=m.t;
   }
   one(b,[...opening(items,start,moves),...items.filter(x=>x.t>start)],
    {cancelled,c:cancelled?b.cancelAt??start:null,fee:b.fee,feeDoc:b.docs?.invoice,docs:docTimes(b).filter(([,t])=>t>start),bads:bads.filter(x=>x.t>start),part:true,monthDue},add);
   continue;
  }
  one(b,items,{cancelled,c:cancelled?b.cancelAt??earliest(items.map(x=>x.t)):null,fee:b.fee,feeDoc:b.docs?.invoice,docs:docTimes(b),bads,monthDue},add);
 }
 return out;
}
// One booking's accrual lines from its money (items) and its state st: {cancelled, c (the cancellation), fee, feeDoc (the
// fee's invoice), docs (its documents [label, t]), bads}.
function one(b,items,st,add){
 const {cancelled,c}=st;
 if(cancelled&&c==null)return;
 const before=t=>!cancelled||t<c,docs=st.docs.filter(([,t])=>before(t)),first=items.find(x=>x.sum>0&&before(x.t));
 const base=b.quote??b.price;let counted=0;
 // The GST of the sale is the GST of its documents: each step adds what the total's GST grew by (one cent kept right).
 const share=gstShare(b),count=(t,label,v)=>{const g=round2(gstOfShare(round2(counted+v),share)-gstOfShare(round2(counted),share));counted=round2(counted+v);add(b,t,'sale',label,v,'',g);};
 // A payment taken with the document on the same day (作業終了後, with its receipt) counts on the document.
 if(docs[0]&&(!first||ymd(docs[0][1])<=ymd(first.t)))count(docs[0][1],docs[0][0],amount(b));
 else if(first){count(first.t,first.label+'の日',base);
  // More money before the document (an added date paid ahead): counted as it comes, beyond what is counted (s 29-5).
  for(const x of items)if(x.kind==='pay'&&x!==first&&before(x.t)&&(!docs[0]||x.t<docs[0][1])){const got=sum(items.filter(y=>y.t<=x.t),y=>y.sum);if(got>counted+0.004)count(x.t,x.label+'の日',got-counted);}
  if(docs[0])count(docs[0][1],'金額の変更',amount(b)-counted);}
 if(cancelled){
  // Lowered on the cancellation to what is kept: the fee, or the money not given back yet; later refunds as they come.
  // A customer's cancel checked later (キャンセルを確かめる): the fee is known on that day (its invoice, or the money held
  // put to it), so what it adds beyond the money kept counts then (s 29-5), not on the day the customer cancelled.
  const feeAt=b.cancelBy==='customer'&&b.checked>c&&(st.until==null||b.checked<=st.until)?b.checked:c;
  const kept=Math.max(feeAt===c?st.fee||0:0,sum(items.filter(x=>x.t<=c),x=>x.sum));
  add(b,c,'cancel','キャンセル',kept-counted,'',round2(gstIn(round2(kept))-gstOfShare(counted,share)));
  if(feeAt!==c&&(st.fee||0)>kept+0.004)add(b,feeAt,'cancel','キャンセル料',round2(st.fee-kept),'',round2(gstIn(round2(st.fee))-gstIn(round2(kept))));
  for(const x of items)if(x.kind==='refund'&&x.t>c)add(b,x.t,'refund',x.label,x.sum,x.ref);
  // A cancellation fee billed and not paid: closed as 回収不能, or 12 months past the fee invoice's due date.
  const fee=st.feeDoc;
  if(st.fee&&fee)badLines(b,{total:st.fee,...moneyIn(b,items,st),bads:st.bads,due:fee.due??termsDue(fee.t,invoiceRule().terms)},add);
  return;
 }
 refundLines(b,amount(b),items.filter(x=>x.kind==='pay'),items.filter(x=>x.kind==='refund'),add);
 // Nothing sold (予約を戻した: the fee invoice made void, nothing received): no debt to lower either.
 if(counted<=0.004)return;
 // The day a debt fell due stays when it is paid later (dueOf says null once paid), so the 12 months are counted from it.
 badLines(b,{total:amount(b),...moneyIn(b,items,st),bads:st.bads,due:st.monthDue??dueOf({...b,bad:null,paid:false})},add);
}
// The payments and refunds for 回収不能: the booking's own, or after it was put back (st.part) the part's money.
const moneyIn=(b,items,st)=>st.part?{pays:items.filter(x=>x.kind==='pay'),refunds:items.filter(x=>x.kind==='refund').map(x=>({...x,sum:-x.sum}))}:{pays:b.pays||[],refunds:b.refunds||[]};
// The money a booking holds when it is put back (予約を戻す): one payment on that day, named as moved when it is the fee's.
function opening(items,t,moves){
 if(t==null)return [];const v=round2(sum(items.filter(x=>x.t<=t),x=>x.sum)),m=moves.find(x=>x.t===t);
 return v>0.004?[{t,sum:v,label:m&&Math.abs(m.sum-v)<0.005?'キャンセル料から回したお金':'予約を戻した時のお金',kind:'pay'}]:[];
}
// Accrual: a refund lowers the sale only by what goes beyond the money received over the amount. Money given back because
// the amount was lowered (差額の返金) is already in the lower amount (s 29-20 counts the change once).
function refundLines(b,total,pays,refunds,add){
 let paid=0,back=0;
 for(const x of [...pays,...refunds].sort(byT)){
  if(x.kind==='pay'){paid+=x.sum;continue;}
  const over=Math.max(0,round2(paid-back-total)),v=round2(-x.sum),beyond=round2(v-Math.min(v,over));back+=v;
  if(beyond>0.004)add(b,x.t,'refund',x.label,-beyond,x.ref);
 }
}

// --- 申告した期（lock date）: a period lodged stays as it was lodged ---
// Xero: set a lock date once the BAS is finalised, and an entry or change in a finalised period (an edit, a void, a
// deletion) goes to the next BAS as an unfiled amount. GST Act s 29-20: an adjustment counts in the period it becomes
// known. So the lines up to the lock day are the ones kept when the vendor recorded it; what has changed in them since
// comes as one 前の期の調整 per booking (or expense), on the day it changed, else the day recorded.
// Kept per set of samples (支払いの時期・見積もり・定期利用), as the bookings are.
const lockKey=()=>GST_STORE+'-lock-'+payTiming()+'-'+vendorSetting('quote')+'-'+vendorSetting('recurring');
export function gstLock(){try{return JSON.parse(sessionStorage.getItem(lockKey())||'null');}catch{return null;}}
// The day a booking was corrected in a way that changes its past lines: a document made again or void (prev), and a payment
// record edited (pays[].edits) or deleted (paysDeleted). Refunds, closes and new money are lines of their own day, and other
// records (mails, notes) change nothing here, so they do not move it.
const fixedAt=b=>Math.max(0,...(b.prev||[]).map(p=>p.end?.t||0),b.voided?.t||0,...(b.pays||[]).flatMap(p=>(p.edits||[]).map(e=>e.t)),...(b.paysDeleted||[]).map(d=>d.t),...(b.moves||[]).map(m=>m.t));
function withLock(live,kept,keyOf,changedOf,adjust,from,to){
 const lock=gstLock(),inside=x=>inRange(x.t,from,to);
 if(!lock)return live.filter(inside).sort(byT);
 const old=x=>ymd(x.t)<=lock.date,diff=new Map();
 const put=(x,k)=>{const d=diff.get(keyOf(x))||{x,sum:0,gst:0,held:0};d.sum+=k*x.sum;d.gst+=k*x.gst;d.held+=k*(x.held||0);if(k>0)d.x=x;diff.set(keyOf(x),d);};
 live.filter(old).forEach(x=>put(x,1));kept.filter(old).forEach(x=>put(x,-1));
 const moved=[...diff.values()].filter(d=>Math.abs(d.sum)>0.004||Math.abs(d.gst)>0.004||Math.abs(d.held)>0.004).map(d=>{const t=changedOf(d.x)||0;return adjust(d.x,t>lock.at?t:lock.at,round2(d.sum),round2(d.gst),round2(d.held));});
 return [...kept.filter(old),...live.filter(x=>!old(x)),...moved].filter(inside).sort(byT);
}
const stub=x=>sampleBookings().find(b=>b.no===x.no)||{no:x.no,name:x.name,service:x.service};
export function gstLines(basis,from,to){
 const kept=(gstLock()?.sales?.[basis]||[]).map(x=>({...x,b:stub(x)}));
 return withLock(liveLines(basis),kept,x=>x.b.no,x=>x.b.events?fixedAt(x.b):0,(x,t,sum,gst)=>({b:x.b,t,kind:'adjust',label:'前の期の調整',sum,gst,ref:''}),from,to);
}
const ALL=['1900-01-01','2999-12-31'];
// 1-4: a sales line of a booking with GST-free lines is two parts, as BAS and Xero count them apart (GST on Income and GST
// Free Income): the booking's taxable share of it (the share its GST was counted with, gstOf) and the rest. → [{sum, gst, free}].
function splitFree(x){
 const share=x.b?.status?(x.kind!=='refund'&&x.b.status==='cancelled'?1:gstShare(x.b)):1,taxed=round2(x.sum*share),rest=round2(x.sum-taxed);
 return [...(share>0.0001?[{sum:taxed,gst:x.gst,free:false}]:[]),...(Math.abs(rest)>0.004||share<=0.0001?[{sum:rest,gst:share>0.0001?0:x.gst,free:true}]:[])];
}
const buyKey=x=>x.no?'b:'+x.no+':'+(x.id||x.kind+'|'+x.t):'e:'+x.id;
// An expense over $82.50 without a tax invoice: its GST cannot be claimed (ATO) until one is kept, so it counts 0 and
// keeps what it would be (held).
const claimable=x=>x.noInvoice?{...x,gst:0,held:x.gst}:x;
// The payment companies' fees (1-2) are purchases too: their GST is claimed with the expenses'.
const feeBuys=()=>sampleBookings().flatMap(b=>(b.pays||[]).filter(p=>feeOf(p)>0.004).map(p=>({id:'fee-'+p.t,no:b.no,kind:'決済の手数料',vendor:p.how||'',memo:p.payoutId?'入金 '+p.payoutId:'',t:p.t,sum:feeOf(p),gst:gstIn(feeOf(p)),noInvoice:false,changed:0})));
export function gstBuys(from,to){
 return withLock([...expenseGst(...ALL).map(claimable),...feeBuys()],gstLock()?.buys||[],buyKey,x=>x.changed||0,(x,t,sum,gst,held)=>({id:x.id,no:x.no,kind:'前の期の調整',memo:x.memo,vendor:x.vendor,t,sum,gst,...(held>0.004?{noInvoice:true,held}:{noInvoice:false})}),from,to);
}
// Recorded by the vendor once a BAS is lodged: the last day of that period (null: none). It keeps the lines up to it as
// they are shown now, for both ways of counting.
function setGstLock(date){
 if(!date){try{sessionStorage.removeItem(lockKey());}catch{/* kept until reload */}return;}
 const sale=x=>({no:x.b.no,name:x.b.name,service:x.b.service,t:x.t,kind:x.kind,label:x.label,sum:x.sum,gst:x.gst,ref:x.ref||''});
 const lock={date,at:NOW,sales:Object.fromEntries(BASES.map(([k])=>[k,gstLines(k,ALL[0],date).map(sale)])),buys:gstBuys(ALL[0],date).map(({id,no,kind,memo,vendor,t,sum,gst,noInvoice,held})=>({id,no,kind,memo,vendor,t,sum,gst,noInvoice,held}))};
 try{sessionStorage.setItem(lockKey(),JSON.stringify(lock));}catch{/* kept until reload */}
}
// The last days of the periods already over (the vendor's BAS period), newest first.
function periodEnds(){
 const out=[],step={month:1,quarter:3,year:12}[gstAsk('period')],first=gstAsk('period')==='year'?fyStart():0;
 let [y,m]=partsOf(ymd(NOW));while((m-first+12)%step)m--; // the first month of the period now
 for(let i=0;i<8;i++){out.push(at(y,m,0));m-=step;if(m<0){m+=12;y--;}}
 return out;
}
const ddmmyyyy=t=>{const [y,m,d]=ymd(t).split('-');return d+'/'+m+'/'+y;};

const TIP={
 sales:()=>['作業終了した予約の確定金額の合計です（作業日で数えます）。','返金した分は引きます。','キャンセルした予約は、残したお金（キャンセル料か、返していないお金の多い方）だけを、取り消した日に数えます。','お金を受け取ったかどうかは問いません（受け取ったお金は「入金」）。',
  ...(gstIncluded()?['','GSTを申請しているので、GST抜きの金額です（GSTは税務署に納めるお金のため）。','明細の「GSTなし」の分は、そのままの金額です。']:['','金額は請求書と同じです。'])].join('\n'),
 collected:'期間に受け取ったお金の合計です（受け取った日で数えます）。\n返金は、返した日に引きます。',
 avg:'平均単価＝作業終了した予約の売上÷作業終了した予約の数（キャンセル料は入りません）。',
 fees:'決済会社（カードなど）が、受け取ったお金から差し引いた手数料です（受け取った日で数えます）。\n利益から引きます。\n\n現金・振込など、手数料のない受け取りは0です。\nGSTを申請している業者は、GST抜きで数え、GSTは仕入れのGSTに入ります。',
 payouts:'決済会社が、受け取ったお金から手数料を引いて、業者の銀行へ振り込んだ額です（入金日で数えます）。\n銀行の入金の明細と、1行ずつ照らし合わせられます。\n\n・入金予定：まだ銀行に届いていないもの（入金日は予定の日）\n・入金済み：銀行に届いたもの\n\n総額＝受け取ったお金、入金額＝総額－手数料',
 payDays:'入金までの日数＝期間に支払われた請求書の、発行した日から支払われた日までの日数の平均です。\n作業の後の請求書・1か月ごとの請求・キャンセル料の請求書で数えます（その場で受け取った領収書は入りません）。',
 projected:'まだ受け取っていない請求書を、支払いの期日がいつ来るかで分けます（期日の前のものだけ）。\nこの先に入る見込みのお金です。',
 tips:'お客様から受け取ったチップです（受け取った日で数えます）。\n売上・入金・GSTには入りません。\n業績（売上の順位など）とは別に数えます。\n\n・渡す額：業者が受け取ったチップ（カードなど）を、担当のスタッフに分けた額です。\n・うち渡し済み：そのうち、もう渡した額です。渡した後に「渡し済みにする」で印を付けます。\n・本人の受け取り（申告）：スタッフが直接受け取ったチップ（現金など）で、本人のものです。\n\nここは、管理者権限以上の人だけに出ます。',
 schedule:()=>['決めたレポートを、期間の最後の日にメールで送ります。',...EVERY().map(([,l,when,what])=>'・'+l+'：'+when+'に、'+what),'',
  '初めは、日報と週報を、会社情報のメールアドレスへ送ります。','時刻は、営業の終わりの2時間前です（変えられます）。','',
  'メールの上の方に短いまとめ、その下に大事な数字と、1つ前の期間との比べ（例：+3件（+12%））があります。','ほかの数字と、くわしい表は、添付のPDFとCSVです。','',
  'この見本では、メールは送りません。','「メールの見本」で、どのレポートも、どの日の分も見られます。'].join('\n'),
 reportMail:'送るメールの見本です（この見本では送りません）。\nレポートと日を選ぶと、その日に送る分になります。\n期間の途中の日を選ぶと、期間の初めからその日までの分です。\n最初の予約より前の日を選ぶと、始めたばかりの業者に届くメールになります。\n\n数字は、集計レポートとスキマくんAIと同じ計算です。\n比べは、1つ前の同じ長さの期間とです（日報は前日比）。\n週間・月間の途中経過は、先週・先月の同じ日数分と比べます。\n前の期間が0の時は、%を出しません。\n未払いと、日報の明日の予定のお金の期日は、今日の時点です。',
 owed:'請求したお金のうち、まだ受け取っていない金額です（期間によらず、今日の時点）。\n顧客名簿の「未払い」と、取引明細書の「残り」と同じ数字です。\n\n・入るもの：作業の後の請求書、1か月ごとの請求、キャンセル料の請求書。期日の前のものも入ります。\n・入らないもの：まだ請求していないお金（作業の前の予約、一部入金の後の残り、月の請求を待っている作業）、回収不能として閉じたもの、取り消した請求書。\n\n期日から：請求書（1か月ごとの予約は、その月の請求）の支払いの期日を過ぎてからの日数です。期日の日が終わってから数えます。',
 bad:'回収不能として閉じた予約の、閉じた残りの金額です（期間によらず、今日の時点）。\n未収金には入りません。\n売上はそのままです。\n取り消すと、未収金に戻ります。',
 gstAccrual:()=>'発生主義：請求書を送った日か、お金を受け取った日の、早い方の期で数えます。'+(payTiming()==='after'||payTiming()==='deposit'&&gstAsk('deposit')==='security'?'':'\n'+(payTiming()==='deposit'?'一部入金':'前払い')+'を受け取った時は、その日に予約の金額を全部数えます。')+'\n作業の後に金額が変わった時は、差の分を請求書（または領収書）の日に数えます。\n差額を返した時は、この差で数えたので、返金では減らしません。\n請求書を直した時は、最初の請求書の日のまま、新しい金額で数えます。\n無効にした請求書は数えず、受け取ったお金だけを、受け取った日の期で数えます。'+(payTiming()==='before'?'\n定期の1か月ごとは、その月の分をまとめた請求の日に数えます。':''),
 gstCash:'現金主義：お金を受け取った日の期で数えます。\n受け取っていないお金は数えません。',
 gstCommon:accrual=>'・返金：返した日の期で、GSTを減らします（調整書）。\n'+(gstAsk('deposit')==='security'&&payTiming()==='deposit'?'・一部入金：預かり金として、まだ数えません。\n作業をした時は、請求書（または領収書）の日に代金に充てて数えます。\n取り消した時は、返さなかった分を、取り消した日の期で数えます。':accrual?'・キャンセル：取り消した日の期で、売上を、残すお金（キャンセル料か、まだ返していないお金）まで減らします。':'・キャンセル：受け取ったお金は受け取った日の期で、返したお金は返した日の期で数えます。')+'\n・予約を戻した時：残したキャンセル料を、戻した日の期で取りやめます（調整書）。\n受け取ったお金は、その日にこの予約の代金として受け取ったものとして数えます。',
 gstBad:'・回収不能：閉じた日の期で、GSTを減らします。\n・支払いの期日から12か月たった未払い：閉じていなくても、12か月たった日の期で減らします。\n閉じた日と12か月の早い方で、1回だけ減らします。\n・回収：その後に受け取ったお金は、受け取った日の期で、GSTを増やします。\n前の期は直しません。\n・回収不能の取り消し：取り消した日の期で、減らした分を増やします（期日から12か月たった分は、減らしたままです）。',
 gstLock:'BAS（税の申告書）を出したら、その期の最後の日を記録します。\nその日までの数字は、記録した時のまま固まります。\n\nその後に、固めた期の予約や経費を直した時（請求書の直し・無効・返金・回収不能・受け取りの記録の直し・経費の直しなど）は、前の期を数え直しません。\n直した日の期に、「前の期の調整」の行で、差だけを数えます。\n記録していない期は、今の記録で数え直します（請求書を直した時は、最初の請求書の日のまま）。\n\n間違えて記録した時は、前の日を選び直すか、「記録しない」にします。\nその時は、外した期を今の記録で数え直します。',
 gstRule:'GST＝GST込みの金額÷11（セント単位で計算し、1セントに丸めます）',
 gstFree:'明細で「GSTなし」にした分です（GST Free Income）。\nGSTはかかりません。\nBASでは、GSTのかかる売上と分けて書きます。\nCSVでも、行ごとに税区分を分けます。',
 bills:'送った請求書の一覧です（作業の後の請求書・キャンセル料の請求書・1か月ごとの請求、その場で受け取った時の領収書）。\n\n・支払い待ち：期日の前で、まだ受け取っていない\n・期日切れ：期日の日が終わっても、受け取っていない\n・支払い済み：全部受け取った\n・回収不能：回収不能として閉じた\n・無効：無効にした請求書\n\n残り：まだ受け取っていない金額です（顧客名簿の「未払い」と同じ数え方）。\n入金までの日数：発行した日から、支払われた日までの日数です。',
 exportAll:'書き出すファイルを選びます。\n\n・売上：期間の予約ごとに1行（確定金額・受け取った金額・返金・チップなど）\n・請求書（会計ソフト用）：期間に発行した請求書を、明細1つに1行で出します（Xeroの請求書の取り込みの形）。\n・支払いと返金（会計ソフト用）：期間の支払いと返金を、どの請求書の分かと一緒に出します（決済の手数料と、決済会社からの入金の番号つき）。\n\n請求書のCSVの金額はGST込みです。\nXeroに取り込む時は、「金額はGST込み（Tax inclusive）」を選んでください。\n勘定科目は、初めは 200（Sales）です。\nチップと払いすぎのお金は入れません（Jobber と同じく、会計ソフトで照らし合わせます）。',
 gstBuy:'経費の画面の「予約の経費」と「事業の経費」です（支払日で数えます。修正依頼中は除きます）。\n発生主義と現金主義のどちらも、支払日で数えます。\nGSTが含まれていない経費は、0です。\n\n$82.50（GST込み）を超える経費は、Tax invoice（GSTの書かれた領収書）がないと、GSTを差し引けません。\n「！」の付いた経費は、Tax invoiceを付けるまで、仕入れのGSTに入れません。\n申告の前に、経費の画面で領収書を付けてください。',
 gstDue:'納めるGST＝売上のGST－回収不能で減らすGST＋回収で増やすGST－仕入れのGST\nマイナスの時は、税務署（ATO）から戻ります。\n\nBAS（税の申告書）に書く前に、税理士か会計ソフトで確かめてください。',
 leads:'初めてのお客様（フラグ「新規」）の受付を、受付日で数えます。\n同じお客様は、何回受け付けても1人です。\n「予約が確定」は、そのうち予約が確定したお客様です。',
 booked:'期間に予約が確定した数です（確定した日で数えます）。\n後でキャンセルされたものも入ります。\n定期の2回目からは、同じ定期の続きなので数えません。',
 askRate:'受付の成約率＝期間に受けた受付のうち、見積書を送ったか予約が確定したもの÷期間に受けた受付。\n同じ受付どうしで比べるので、100%を超えません。\n定期の2回目からは受付に入りません。',
 backRate:'リピートの割合＝作業終了した予約のうち、前にも利用があったお客様の予約÷作業終了した予約。\n前の利用は、フラグ「利用あり」か、期間より前に作業終了した予約で見ます。',
 jobs:'期間に作業終了した予約を、1件ずつ数えます（作業日で数えます）。\n数え方は、予約を開いたページの「利益」と同じです。\n\n利益＝合計金額－原価－人件費－経費\n・合計金額：予約の確定金額です。\n・原価：料金明細の原価×数量の合計です。\n・人件費：予約の作業時間（タイマーと手で入れた時間）×その日の1時間の人件費（年金〈super〉の上乗せを含む）です。\n・経費：予約に記録した経費です。\n利益率＝利益÷合計金額\n\n列の見出しを押すと並べ替えます。\n受付番号を押すと、その予約が開きます。',
 plan:'期間のうち昨日までの日を（今日はまだ終わっていないため）、スタッフごとに数えます。\n・予定（シフト）：勤怠管理のシフトの、始まりから終わりまでの時間です。\n・実績（勤務開始〜終了）：勤務開始から勤務終了までの時間です。\n差＝実績－予定\n\nシフトに休憩の時間は入っていないので、どちらも休憩を含めた長さで比べます。\n当日欠勤・無断欠勤の日は、実績が0になります。\n承認した休暇の日は、シフトがないので数えません。',
 kinds:'勤務開始・勤務終了を押した日を、時間の種類ごとに分けて数えます（期間のうち今日まで）。\n・勤務：ほかの種類のタイマーを動かしていない時間です。\n・作業：予約のタイマーの時間です。\n・移動・事務などの種類は、設定の「勤怠管理」で決めます。\n\n休憩は給与を払わない時間なので、合計に入りません。\n押していない日（予定だけの日）は入りません。',
};

function lockDialog(redraw){
 const now=gstLock()?.date||'',ends=periodEnds();
 const pick=el('select',{'aria-label':'申告した期の最後の日'},el('option',{value:''},'記録しない'),...[...new Set([...(now&&!ends.includes(now)?[now]:[]),...ends])].map(d=>el('option',{value:d},slash(d+'T12:00')+' まで')));
 pick.value=now||ends[0];
 const fp=field('申告した期の最後の日',pick,600);
 roughDialog('申告した期を記録',el('div',{class:'rough-form'},fp),{width:440,saveLabel:'記録',tip:TIP.gstLock,async onSave(){
  const v=pick.value;fp.setError('');
  if(v===now){fp.setError('変更がありません。');pick.focus();return '入力を確認してください。';}
  const back=now&&(!v||v<now);
  if(!await confirmPopup('申告した期を記録',back?[v?slash(v+'T12:00')+' までに戻しますか？':'申告した期の記録を外しますか？','外した期は、今の記録で数え直します。']:[slash(v+'T12:00')+' までを申告済みにしますか？','その日までの数字は、今のまま固まります。'],back?{}:{go:true}))return false;
  setGstLock(v||null);redraw();toast(v?slash(v+'T12:00')+' までを申告済みにしました':'申告した期の記録を外しました');}});
}
// The CSV files: 売上 (one row per booking of the period) and GST (one row per document, payment, refund and
// expense, as an accounting program (Xero) takes them in: the date as DD/MM/YYYY, the amount with GST and the GST
// as plain numbers, and Xero's name of the tax rate). Each: {name, blob}.
const csvBlob=lines=>new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
const csvLink=f=>documentLink(el('a',{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力',download:f.name},icon('file-csv'),' CSV'),URL.createObjectURL(f.blob));
// 対応状況 in the words of 予約一覧's states (its STATUS).
// 対応状況: 予約一覧's own words (STATUS), and キャンセル.
const stateWord=b=>b.status==='cancelled'?'キャンセル':STATUS[statusOf(b)]?.[0]||'';
function salesCsv(from,to){
 const list=sampleBookings().filter(b=>b.at&&inRange(b.at,from,to)),tipsIn=allTips().filter(x=>inRange(x.t,from,to));
 return {name:'売上_'+from+'_'+to+'.csv',blob:csvBlob([['受付番号','予約日時','お客様','サービス','確定金額','受け取った金額','返金','回収不能','支払方法','広告の媒体','フラグ','対応状況','チップ'],
  ...list.map(b=>[b.no,when(b.at),b.name,b.service,b.status==='cancelled'?0:amount(b),round2(taken(b)),b.refunded||0,b.bad?.sum||0,[...new Set((b.pays||[]).map(p=>p.how))].join('・'),mediumName(b.via),flagName(b.flag),stateWord(b),sum(tipsIn.filter(x=>x.b===b),x=>x.sum)])])};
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
  if(l.share>=0.9999||l.share<=0.0001)return [{name:l.name,qty:l.qty,unit:l.unit,free:l.share<=0.0001,v}];
  return [{name:l.name,qty:1,unit:taxed,free:false,v:taxed},{name:l.name+'（GSTなし）',qty:1,unit:rest,free:true,v:rest}];});
 const taxed=rows.filter(r=>!r.free);
 for(const r of rows)r.gst=gstIncluded()&&!r.free?gstSigned(r.v):0;
 if(gstIncluded()&&taxed.length){const want=gstSigned(sum(taxed,r=>r.v)),last=taxed[taxed.length-1];last.gst=round2(last.gst+want-sum(taxed,r=>r.gst));}
 return rows;
}
const gstSigned=v=>v<0?-gstIn(-v):gstIn(v);
function invoiceCsv(from,to){
 const rows=invoiceRows().filter(x=>x.kind!=='void'&&inRange(x.t,from,to));
 return {name:'請求書_Xero_'+from+'_'+to+'.csv',blob:csvBlob([['*ContactName','EmailAddress','*InvoiceNumber','Reference','*InvoiceDate','*DueDate','*Description','*Quantity','*UnitAmount','*AccountCode','*TaxType','TaxAmount','Currency'],
  ...rows.flatMap(x=>xeroLines(x).map(l=>[x.b.name,x.b.mail||'',x.no,x.b.no,ddmmyyyy(x.t),ddmmyyyy(x.due??x.t),l.name,l.qty,l.unit.toFixed(2),SALES_ACCOUNT,taxType(l.free),l.gst.toFixed(2),companySnapshot().currency||'AUD']))])};
}
// The bill a payment is for: the month's bill of its visit, else the booking's own.
const billOf=(rows,b)=>rows.find(x=>x.kind==='month'&&x.lines.length&&monthBills().some(m=>m.series===b.series&&m.month&&x.key===m.series+'|'+m.month&&m.visits.includes(b.no)))||rows.find(x=>x.b===b&&x.kind!=='void'&&x.kind!=='month');
function paymentCsv(from,to){
 const rows=invoiceRows(),list=sampleBookings().flatMap(b=>[...(b.pays||[]).map(p=>({b,t:p.t,kind:'支払い',how:p.how,sum:p.sum,fee:feeOf(p),p})),...(b.refunds||[]).map(r=>({b,t:r.t,kind:'返金',how:r.how||'',sum:-r.sum,fee:0,p:{}}))]).filter(x=>inRange(x.t,from,to)).sort((x,y)=>x.t-y.t);
 return {name:'支払いと返金_'+from+'_'+to+'.csv',blob:csvBlob([['日付（Date）','請求書番号（InvoiceNumber）','受付番号（Reference）','お客様（Contact）','区分','支払方法','金額（Amount）','決済の手数料（Fee）','入金の番号（Payout）','入金日（Payout date）'],
  ...list.map(x=>[ddmmyyyy(x.t),billOf(rows,x.b)?.no||'',x.b.no,x.b.name,x.kind,x.how||'',x.sum.toFixed(2),x.fee.toFixed(2),x.p.payoutId||'',x.p.payoutDate?ddmmyyyy(x.p.payoutDate):''])])};
}
function gstCsv(basisKey,from,to){
 const basis=BASES.find(([k])=>k===basisKey)[1];
 return {name:'GST_'+basis+'_'+from+'_'+to+'.csv',blob:csvBlob([['日付（Date）','区分（Type）','番号（Reference）','相手（Contact）','内容（Description）','GST込みの金額（Amount）','GST（Tax amount）','税区分（Tax rate）','数え方（Basis）'],
  ...gstLines(basisKey,from,to).flatMap(x=>splitFree(x).map(y=>[ddmmyyyy(x.t),{sale:'売上',refund:'返金',cancel:'キャンセル',bad:'回収不能',recover:'回収',adjust:'前の期の調整'}[x.kind],x.ref||x.b.no,x.b.name,x.label+'：'+x.b.service,y.sum.toFixed(2),y.gst.toFixed(2),y.free?'GST Free Income':'GST on Income',basis])),
  ...gstBuys(from,to).map(x=>[ddmmyyyy(x.t),'経費',x.no||x.id,x.vendor||'',x.kind+(x.memo?'：'+x.memo:'')+(x.noInvoice?'（Tax invoiceなし）':''),x.sum.toFixed(2),x.gst.toFixed(2),x.noInvoice?'BAS Excluded':x.gst?'GST on Expenses':'GST Free Expenses',basis])])};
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
const EVERY=()=>[['day','日報','毎日','その日の分・週間と月間の途中経過・翌日の予定','今日','昨日'],['week','週報','毎週'+weekDay(6)+'曜日','その週（'+weekDay(0)+'〜'+weekDay(6)+'）の分','今週','先週'],['month','月報','毎月の最後の日','その月の分','今月','先月'],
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
// 「見本を最初に戻す」 (rough-sample-reset): the GST answers, the BAS recorded (every set of samples) and 定時レポート start again.
addEventListener('rough-sample-reset',()=>{
 try{for(const k of Object.keys(sessionStorage))if(k===GST_STORE||k.startsWith(GST_STORE+'-lock-')||k===SEND_STORE)sessionStorage.removeItem(k);}catch{/* nothing kept */}
 resetGstAsks();sendSetting=null;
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
 for(const b of sampleBookings())for(const p of b.pays||[])if(p.payoutId){const r=by.get(p.payoutId)||{id:p.payoutId,day:p.payoutDate?ymd(p.payoutDate):null,list:[]};r.list.push({b,p});by.set(p.payoutId,r);}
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
 const refunds=F.pays.filter(x=>x.how==='返金'),cancels=sampleBookings().filter(b=>b.status==='cancelled'&&inRange(b.cancelAt,from,to)).sort((x,y)=>x.cancelAt-y.cancelAt);
 const tips=allTips().filter(x=>inRange(x.t,from,to)),tipBy=tipPeople(tipParts(from,to));
 const media=mediaRows(from,to,true),tagged=media.filter(r=>r.k),ad=mediaTotal(media);
 const gst=gstIncluded()?round2(sum(gstLines(gstAsk('basis'),from,to),x=>x.gst)-sum(gstBuys(from,to),x=>x.gst)):null;
 return {sales:P.sales,collected:F.collected,booked:F.booked.length,done:F.done.length,avg:F.avg,leads:F.leads.length,askRate:F.askRate,backRate:F.backRate,
  cancelN:cancels.length,cancelSum:sum(cancels,amount),cancels:cancels.map(b=>({no:b.no,name:b.name,sum:amount(b),t:b.cancelAt,by:b.cancelBy||'',b})),refundN:refunds.length,refundSum:round2(-sum(refunds,x=>x.sum)),
  tipN:tips.length,tipSum:sum(tips,x=>x.sum),tipBy,tips:[...tips].sort((x,y)=>x.t-y.t).map(x=>({no:x.b.no,name:x.b.name,sum:x.sum,t:x.t,how:x.how||'',who:x.who||[],b:x.b})),
  adAsked:tagged.reduce((n,r)=>n+r.list.length,0),adJobs:tagged.reduce((n,r)=>n+r.jobs.length,0),adRevenue:sum(tagged,r=>r.revenue),adCost:ad.cost,adRoi:ad.roi,media,
  spent:P.spent,staff:P.staff,fees:P.fees,profit:P.profit,feeSales:F.feeSales,payDays:D.days,gst,F};
}
// The numbers of a report, in the order of the screen (概要's tiles, then キャンセル・返金・チップ, 広告の媒体,
// 人件費と利益, GST). body: shown in the mail itself ('long': only from 月報 up); the rest go to the PDF and CSV.
const NUMBERS=()=>[
 {k:'sales',label:'売上',kind:'money',body:true},{k:'collected',label:'入金',kind:'money',body:true},{k:'booked',label:'新しい予約',kind:'count',body:true},
 {k:'cancelN',label:'キャンセル',kind:'count',body:true,also:n=>money(n.cancelSum)},{k:'refundSum',label:'返金',kind:'money',body:true,also:n=>n.refundN+'件'},
 {k:'tipSum',label:'チップ',kind:'money',body:true,also:n=>n.tipN+'件'},{k:'adJobs',label:'広告からの予約',kind:'count',body:true,also:n=>money(n.adRevenue)},
 {k:'spent',label:'経費',kind:'money',body:'long'},{k:'staff',label:'人件費',kind:'money',body:'long'},{k:'fees',label:'決済の手数料',kind:'money'},{k:'profit',label:'利益',kind:'money',body:'long'},
 ...(gstIncluded()?[{k:'gst',label:'納めるGST',kind:'money',body:'long'}]:[]),
 {k:'done',label:'作業終了',kind:'count'},{k:'avg',label:'平均単価',kind:'money'},{k:'leads',label:'新しいお客様',kind:'count'},{k:'askRate',label:'受付の成約率',kind:'rate'},{k:'backRate',label:'リピートの割合',kind:'rate'},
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
// The next day of a 日報: what the screens show for it (予約一覧・勤怠・ダッシュボードのお金の期日), from their own parts.
// → {next ('YYYY-MM-DD'), list (its bookings, not cancelled, by time), working (people on shift), names (theirs),
// open (bookings with no date yet), late, soon (duesNow: invoices past due, due within a day), payLate, paySoon
// (the payment asked before the work, apart)}. Exported for スキマくんAI.
export function nextDayOf(day){
 const [y,m,d]=partsOf(day),next=cal(y,m,d+1);
 const list=sampleBookings().filter(b=>b.status!=='cancelled'&&b.at&&b.at.slice(0,10)===next).sort((a,b)=>a.at<b.at?-1:1);
const names=people().filter(x=>workShift(x,next)?.from),working=names.length,open=sampleBookings().filter(b=>b.status!=='cancelled'&&!b.at).length;
 const {late,soon,payLate,paySoon}=duesNow();
 return {next,list,working,names,open,late,soon,payLate,paySoon};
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
const csvOf=(name,lines)=>({name,blob:csvBlob(lines)});
function reportMail(every,day,to=sendSet().to){
 const e=everyOf(every),[from,toDay]=coveredBy(every,day),[pf,pt]=priorOf(every,from),[,,,,cur]=e,vs=VS[every];
 const now=periodNumbers(from,toDay),was=periodNumbers(pf,pt),due=owedNow(),owedList=due.list,owedSum=due.sum;
 const company=companySnapshot().name||'',time=sendTime(),long=!['day','week'].includes(every),list=NUMBERS();
 const none=!sampleBookings().some(b=>b.got&&ymd(b.got)<=toDay);
 const quiet=!now.sales&&!now.collected&&!now.booked&&!now.done&&!now.cancelN&&!now.refundN&&!now.tipN;
 const said=(k,kind)=>{const x=diffOf(now[k],was[k],kind);return x?vs+' '+x.text+(x.pct?'、'+x.pct:''):'';};
 const ytd=every==='day'?[['week','週間の途中経過','先週同期比'],['month','月間の途中経過','先月同期比']].map(([k,title,word])=>{const r=toDate(k,day);return {title,word,...r,now:periodNumbers(r.from,r.to),was:periodNumbers(r.pf,r.pt)};}):[];
 // The summary at the top: the sample puts it together from the numbers; in production スキマくんAI writes it
 // from the same numbers only (仕様書/売上管理.md「定時レポート」).
 const summary=none?['まだご予約はありません。','予約フォームのリンクを、ホームページやSNSに貼ると、お客様から予約が届きます。']:[
  // One number a line, each a short sentence (the mail is read on a phone; 2026-12-12 本人「改行とか段落…見やすさ」).
  ...(quiet?[cur+'は、新しい予約・作業の終了・入金はありませんでした。']:[now.sales?cur+'の売上は '+money(now.sales)+(gstIncluded()?'（GST抜き）':'')+' です（'+said('sales','money')+'）。':cur+'は、作業の終了がありませんでした。',
   now.booked?'新しい予約は '+now.booked+'件です（'+said('booked','count')+'）。':'',now.collected?'入金は '+money(now.collected)+' です。':''].filter(Boolean)),
  ...(now.cancelN||now.refundN?[[now.cancelN?'キャンセルが '+now.cancelN+'件':'',now.refundN?'返金が '+now.refundN+'件（'+money(now.refundSum)+'）':''].filter(Boolean).join('、')+'ありました。']:[]),
  ...ytd.slice(0,1).filter(x=>x.from<x.to).map(x=>'今週ここまでの売上は '+money(x.now.sales)+'（'+x.word+' '+diffText(x.now.sales,x.was.sales,'money')+'）です。'),
  owedList.length?'未払いは '+owedList.length+'件（'+money(owedSum)+'）です。':'未払いはありません。',
  ...(long?['利益は '+money(now.profit)+' です（'+(gstIncluded()?'GST抜きで、':'')+'経費・人件費・決済の手数料を引いた額）。']:[])];
 const line=(k,v,c)=>[el('dt',{text:k}),el('dd',{},el('strong',{text:v}),c?el('span',{text:'　'+c}):null)];
 // Main numbers that are 0 now and before (no キャンセル either day) are left to the attachments.
 const shown=list.filter(n=>(n.body===true||n.body==='long'&&long)&&(['sales','collected','booked'].includes(n.k)||now[n.k]||was[n.k]));
 const main=el('dl',{class:'rough-rep-mailfacts'},...shown.map(n=>line(n.label,valueText(now[n.k],n.kind)+(n.also?'・'+n.also(now):''),vs+' '+diffText(now[n.k],was[n.k],n.kind))),
  line('未払い',owedList.length+'件・'+money(owedSum),'送る時点'));
 const ytdBlocks=ytd.flatMap(x=>[el('div',{class:'rough-mail-sep',text:x.title+'（'+slash(x.from+'T12:00').slice(5)+'〜'+slash(x.to+'T12:00').slice(5)+'）'}),
  el('dl',{class:'rough-rep-mailfacts'},...TO_DATE.map(([k,label,kind])=>line(label,valueText(x.now[k],kind),x.word+' '+diffText(x.now[k],x.was[k],kind))))]);
 let plan=[];
 if(every==='day'){const n=nextDayOf(day),wd=WEEKDAY[new Date(n.next+'T12:00:00Z').getUTCDay()];
  plan=[el('div',{class:'rough-mail-sep',text:'明日 '+slash(n.next+'T12:00').slice(5)+'（'+wd+'）の予定'}),
   el('dl',{class:'rough-rep-mailfacts'},
    line('予約',n.list.length?n.list.length+'件':'なし',n.list.length?'最初は '+n.list[0].at.slice(11,16):''),
    ...(soloStaff()?[]:[line('出勤',n.working+'人')]),
    line('日時がまだの予約',n.open+'件'),
    line('請求書の期日',dueWords(n.late,n.soon)),
    ...(n.payLate.length||n.paySoon.length?[line('支払いの期日',dueWords(n.payLate,n.paySoon))]:[]))];}
 // The attachments: every number in the PDF and in a CSV, with 広告の媒体 and チップ by person.
 const rows=list.map(n=>[n.label,valueText(now[n.k],n.kind),valueText(was[n.k],n.kind),diffText(now[n.k],was[n.k],n.kind)||'—']);
 const mediaLines=now.media.filter(r=>r.k||r.list.length).map(r=>{const p=was.media.find(x=>x.k===r.k);return [mediumName(r.k),r.list.length+'件',r.jobs.length+'件',money(r.revenue),r.cost==null?'—':money(r.cost),diffText(r.jobs.length,p?p.jobs.length:0,'count')||'—'];});
 const nums=csvOf('集計の数字_'+e[1]+'_'+from+'_'+toDay+'.csv',[['項目',cur+'（'+from+'〜'+toDay+'）',e[5]+'（'+pf+'〜'+pt+'）',vs],...rows,[],['広告の媒体','受付','予約','予約の金額','広告費','予約の'+vs],...mediaLines,[],['チップ（人ごと）','渡す額','本人の受け取り（申告）','合計'],...now.tipBy.map(x=>[x.who,x.company.toFixed(2),x.own.toFixed(2),x.sum.toFixed(2)])]);
 const pdfName=e[1]+'_'+from+'_'+toDay+'.pdf',files=[nums,salesCsv(from,toDay),...(gstIncluded()?[gstCsv(gstAsk('basis'),from,toDay)]:[])];
 const docTable=(heads,body,empty)=>el('table',{class:'rough-doc-table rough-rep-doctable'},el('thead',{},el('tr',{},heads.map(h=>el('th',{text:h})))),
  el('tbody',{},body.length?body.map(r=>el('tr',{},r.map(c=>el('td',{text:c})))):el('tr',{},el('td',{text:empty}),...heads.slice(1).map(()=>el('td')))));
 const pdf=()=>{const pays=now.F.pays.filter(x=>x.how!=='返金'),methods=[...new Set(pays.map(x=>x.how))].map(how=>{const l=pays.filter(x=>x.how===how);return [how,l.length+'件',money(sum(l,x=>x.sum))];});
  return el('div',{class:'rough-doc-page rough-doc-a4 rough-rep-pdf'},
   el('div',{class:'rough-doc-head'},el('div',{},el('div',{class:'rough-doc-title-big',text:e[1]}),el('div',{text:coverText(from,toDay)})),el('div',{class:'rough-doc-issuer',text:company})),
   el('div',{class:'rough-doc-caption',text:'集計'}),docTable(['項目',cur,e[5],vs],rows,''),
   el('div',{class:'rough-doc-caption',text:'広告の媒体'}),docTable(['媒体','受付','予約','予約の金額','広告費',vs],mediaLines,'この期間の受付はありません。'),
   el('div',{class:'rough-doc-caption',text:'チップ（人ごと・売上とは別）'}),docTable(['スタッフ','渡す額','本人の受け取り','合計'],now.tipBy.map(x=>[x.who,money(x.company),money(x.own),money(x.sum)]),'この期間のチップはありません。'),
   el('div',{class:'rough-doc-caption',text:'入金（支払方法別）'}),docTable(['支払方法','件数','金額'],methods,'この期間の入金はありません。'),
   el('p',{class:'rough-doc-note',text:'作成：'+dayTime(day,time)+'（'+(companySnapshot().timezone||'')+'）'}));};
 const attach=el('div',{class:'rough-rep-attach'},button([icon('file-pdf'),' '+pdfName],()=>roughDialog(pdfName,el('div',{class:'rough-rep-pdfbox'},pdf()),{width:780}),{class:'rough-link-button'}),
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
  how=el('select',{'aria-label':'送る時刻'},...BEFORE.map(n=>el('option',{value:'b'+n},'営業の終わりの'+n+'時間前')),el('option',{value:'at'},'決まった時刻'));
  how.value=s.time.how==='before'?'b'+s.time.hours:'at';
  at=el('input',{type:'time',step:'900','aria-label':'決まった時刻'});at.value=s.time.at||'18:00';
  rows=el('div',{class:'rough-rep-tolist'});
  const addTo=v=>{const x=el('input',{type:'email',placeholder:'name@example.com','aria-label':'送り先のメールアドレス'});x.value=v||'';
   const row=el('div',{class:'rough-rep-torow'},x,button(icon('times'),()=>{if(rows.children.length>1)row.remove();else x.value='';sync();},{class:'rough-icon-button',title:'外す','aria-label':'外す'}));rows.append(row);return x;};
  (s.to.length?s.to:[companySnapshot().email||'']).forEach(addTo);
  const more=button([icon('plus'),' 送り先を足す'],()=>addTo('').focus(),{class:'rough-link-button rough-rep-more'});
  next=el('p',{class:'root-setting-help'});
  const fr=field('送るレポート',list,600,null,TIP.schedule());
  ft=field('送る時刻',el('div',{class:'rough-rep-timerow'},how,at),600,null,'時刻は会社の時間帯（'+(companySnapshot().timezone||'')+'）です。\n定休日も同じ時刻に送ります。\n週報・月報などは、期間の最後の日の同じ時刻に送ります。\n\n変えられるのは時刻だけです。\nレポートの中身は、どの業者も同じです。');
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
 return el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'report-mail'},el('h2',{text:'定時レポート'}),
  el('p',{class:'root-setting-description',text:'集計レポートの数字を、日報・週報・月報などのメールにして、決めた時刻に送ります。'}),el('div',{class:'rough-sub-inline'},sample),form,el('div',{class:'root-setting-actions'},save,cancel,status));
}

// --- The screen: six tabs (2026-12-16, the pictures the owner chose; every figure and list of the eight tabs before is in them).
// 勤務時間・勤怠・チップ・締め are the contents of スタッフ, changed by its strip of numbers. The old addresses (?tab=hours, tips, attendance;
// hours with &view=close) open the same content inside it. Drawn with rough-report-parts.js.
const OLD_TABS={hours:'hours',tips:'tips',attendance:'att'};
const STAFF_VIEWS=['hours','cost','att','tips','close'];
// Periods that step by the calendar; the others step by their own length.
const STEP_BY={month:3,lastmonth:3,quarter:4,lastquarter:4,year:5,fy:6,lastfy:6};
function stepped(preset,from,to,n){
 const [y,m,d]=partsOf(from),by=STEP_BY[preset];
 if(by===3)return [at(y,m+n,1),at(y,m+n+1,0)];
 if(by===4)return [at(y,m+3*n,1),at(y,m+3*n+3,0)];
 if(by===5)return [at(y+n,0,1),at(y+n,11,31)];
 if(by===6)return [at(y+n,fyStart(),1),at(y+n+1,fyStart(),0)];
 const len=Math.round((Date.parse(to)-Date.parse(from))/DAY)+1;return [at(y,m,d+n*len),at(y,m,d+n*len+len-1)];
}
// The period in words: 12月, 10月〜12月, 2025年7月〜2026年6月, 12月1日〜5日.
function spanTitle(from,to){
 const [y0,m0,d0]=partsOf(from),[y1,m1]=partsOf(to),Y=partsOf(ymd(NOW))[0],far=y0!==Y||y1!==Y;
 if(d0===1&&to===at(y1,m1+1,0)){const a=(far?y0+'年':'')+(m0+1)+'月';return y0===y1&&m0===m1?a:a+'〜'+(y1===y0?'':y1+'年')+(m1+1)+'月';}
 return far?from.replaceAll('-','/')+'〜'+to.replaceAll('-','/'):periodTitle(from,to);
}
// Money in whole dollars (charts, and the number of the period before); money() is the exact one.
const whole=v=>money(Math.round(v)).replace(/\.00$/,'');
const axisMoney=v=>v>=1e4?'$'+Math.round(v/100)/10+'k':'$'+Math.round(v).toLocaleString('en-US');
// ▲ 13% against the period before: by share (default), by points ('pt') or by the count itself (a unit). '' where it cannot be said.
function moveOf(now,was,by=''){
 if(now==null||was==null)return '';
 const d=round2(now-was),mark=d>0?'▲ ':d<0?'▼ ':'± ';
 if(by)return mark+(by==='pt'?Math.round(Math.abs(d)*10)/10:Math.round(Math.abs(d)*10)/10)+by;
 return was?mark+Math.round(Math.abs(d)/Math.abs(was)*100)+'%':'';
}
const strong=text=>el('td',{class:'is-num is-strong',text});
const listOf=(cols,list,opts)=>sheet(cols.map(([h,,cls,w])=>[h,cls,w]),list.map(r=>el('tr',{},cols.map(([,f,cls])=>{const v=f(r);return el('td',{class:cls||''},v??'—');}))),opts);
const AGES=[['期日の前',n=>n<=0,TONE.soft],['1〜30日',n=>n>0&&n<=30,TONE.warn],['31〜60日',n=>n>30&&n<=60,TONE.cost],['61〜90日',n=>n>60&&n<=90,TONE.late],['91日以上',n=>n>90,TONE.bad]];

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports rough-rx'});
 const [f0,t0]=rangeOf('month'),admin=isAdmin(role);
 // スタッフ (who worked how long, 勤怠, チップ, 締め): 管理者権限以上 only, not shown to the others at all; 遅刻・欠勤 not for a business of one.
 const TABS=()=>[['sales','概要'],['ads','広告の媒体'],['labour','人件費と利益'],['bills','請求と入金'],...(gstIncluded()?[['gst','GST']]:[]),...(admin?[['staff','スタッフ']]:[])];
 const asked=query.get('tab'),first=OLD_TABS[asked]?'staff':asked,open=TABS().some(([k])=>k===first);
 const view={preset:'month',from:f0,to:t0,chosen:false,tab:open?first:'sales',kpi:{sales:'sales',ads:'revenue',bills:'owed',staff:asked==='hours'&&query.get('view')==='close'?'close':OLD_TABS[asked]||(STAFF_VIEWS.includes(query.get('view'))?query.get('view'):'hours')},
  line:'sum',list:{sales:'day',labour:'jobs',bills:'bills',gst:'sale',hours:'staff'},src:'tag',basis:gstAsk('basis'),flt:{staff:'',service:''},bill:{on:'t',status:''},att:{months:TREND_SPAN,sort:'offRate',dir:'desc',who:''},job:{sort:'at',dir:'desc'},year:{year:+staffDay(new Date(NOW)).slice(0,4),kind:'days'}};
 const payroll=payrollPanel({me,paint:()=>paint()});let closing=null;
 const prev=()=>before(view.preset,view.from,view.to),wasName=()=>{const p=prev(),t=p?spanTitle(...p):'';return /^(\d+年)?\d+月$/.test(t)?t:'前の期間';};
 const until=()=>{const t=ymd(NOW);return view.to<t?view.to:t;};
 // Row 1: the tabs, ‹ the period ›, 絞り込み, CSV.
 const bar=el('div',{class:'rough-rep-bar rx-bar'}),basisSlot=el('div',{class:'rough-rep-basis'}),body=el('div',{class:'rough-rep-body'});
 const setPeriod=(preset,from,to)=>{view.preset=preset;view.from=from;view.to=to;view.chosen=true;paint();};
 // Until a period is chosen, GST opens on the BAS's period and the rest on this month.
 const usual=()=>{if(view.chosen)return;view.preset=view.tab==='gst'?BAS_PRESET[gstAsk('period')]:'month';[view.from,view.to]=rangeOf(view.preset);};
 function pickPeriod(anchor){
  const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to}),err=el('p',{class:'rx-empty',hidden:true,role:'alert'});let win=null;
  const go=()=>{err.hidden=true;if(!from.value||!to.value||to.value<from.value){err.textContent=!from.value||!to.value?'始めと終わりの日を入れてください。':'終わりの日は、始めの日と同じか、それより後にしてください。';err.hidden=false;(from.value?to:from).focus();return;}win.close();setPeriod('custom',from.value,to.value);};
  const now=view.from+view.to,list=PRESETS.filter(([k])=>k!=='custom').map(([k,l])=>{const r=rangeOf(k);return button(l,()=>{win.close();setPeriod(k,...r);},{class:r.join('')===now?'is-on':''});});
  win=openBeside(anchor,()=>roughDialog('期間',el('div',{},el('div',{class:'rx-presets'},list),el('div',{class:'rx-dates'},dateBox(from),'〜',dateBox(to)),err,button('この日付にする',go,{class:'rough-side'})),{width:348}));
 }
 // 遅刻・欠勤 counts over its own months (直近3か月…, as スキマくんAI says them), chosen in the same place as the period.
 const spanWord=()=>TREND_SPANS.find(([v])=>v===view.att.months)[1];
 function pickSpan(anchor){let win=null;const list=TREND_SPANS.map(([v,l])=>button(l,()=>{win.close();view.att.months=v;paint();},{class:v===view.att.months?'is-on':''}));
  win=openBeside(anchor,()=>roughDialog('数える期間',el('div',{class:'rx-presets'},list),{width:348,tip:'昨日までの勤怠の記録を数えます。\n前の同じ長さの期間と比べます。'}));}
 function periodPart(){
  const att=view.tab==='staff'&&view.kpi.staff==='att';
  if(closing)return el('span',{class:'rough-rep-attperiod'},closing.span);
  const word=el('span',{text:att?spanWord():view.preset==='all'?'すべて':spanTitle(view.from,view.to)}),now=periodButton(word,()=>(att?pickSpan:pickPeriod)(now));now.setAttribute('aria-label',(att?'数える期間':'期間')+'を選ぶ：'+word.textContent);now.title=word.textContent;
  const [back,,next]=stepButtons(n=>setPeriod(view.preset,...stepped(view.preset,view.from,view.to,n)));
  return el('span',{class:'rx-span'},...(att?[now]:view.preset==='all'?[now]:[back,now,next]));
 }
 function csv(){
  if(view.tab==='gst')return csvLink(gstCsv(view.basis,view.from,view.to));
  if(view.tab==='bills')return csvLink(billsCsv());
  if(view.tab==='sales')return button([icon('file-csv'),' CSV'],exportDialog,{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力'});
  if(view.tab!=='staff')return csvLink(salesCsv(view.from,view.to));
  if(closing)return closing.csv;
  if(view.kpi.staff==='att')return csvLink(attCsv());
  if(view.kpi.staff==='tips')return csvLink(csvOf('チップ_'+view.from+'_'+view.to+'.csv',[['日付','受付番号','スタッフ','区分','受け取り方法','金額','渡した日'],...tipParts(view.from,view.to).map(x=>[x.day,x.no,x.who,x.kind==='own'?'本人の受け取り（申告）':'渡す額',x.how||'',x.sum.toFixed(2),x.paid?ymd(x.paid.t):''])]));
  return null;
 }
 // 書き出し of 概要 (Jobber's Export): the sales by booking, and for the accounting program the invoices and the payments.
 function exportDialog(){
  const files=[['売上（予約ごと）',salesCsv(view.from,view.to)],['請求書（会計ソフト用・Xero）',invoiceCsv(view.from,view.to)],['支払いと返金（会計ソフト用）',paymentCsv(view.from,view.to)]];
  const list=el('div',{class:'rough-rep-exports'},files.map(([label,f])=>el('div',{class:'rough-rep-export'},el('span',{text:label}),documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),URL.createObjectURL(f.blob)))));
  roughDialog('CSVを出力',el('div',{},el('p',{class:'rough-rep-count',text:coverText(view.from,view.to)}),list),{width:640,tip:TIP.exportAll});
 }
 // 絞り込み (1-11, Jobber's and Housecall Pro's report filters): one person (a team's booking counts for each member) or one
 // service. 概要 and 請求と入金 count only those bookings; the other tabs count the whole business, so the button is not there.
 const narrowed=()=>[view.flt.staff,view.flt.service,...(view.tab==='bills'?[view.bill.status,view.bill.on==='t'?'':view.bill.on]:[])].filter(Boolean).length;
 function filterButton(){
  if(!['sales','bills'].includes(view.tab))return null;
  const n=narrowed(),b=button([icon('filter'),' 絞り込み',n?el('i',{class:'rx-count',text:n}):null].filter(Boolean),()=>openBeside(b,filterDialog),{class:'rough-side','aria-haspopup':'dialog','aria-label':'絞り込み'+(n?'（'+n+'つ選択中）':''),title:[view.flt.staff,view.flt.service].filter(Boolean).join('・')||'絞り込み'});return b;
 }
 function filterDialog(){
  const all=sampleBookings(),bills=view.tab==='bills';
  const pick=(label,list,value)=>{const s=el('select',{'aria-label':label},list.map(([v,l])=>el('option',{value:v},l)));s.value=value;return s;};
  const some=list=>[['','すべて'],...list.map(v=>[v,v])];
  const staff=pick('スタッフ',some([...new Set(all.flatMap(crew))].sort()),view.flt.staff),service=pick('サービス',some([...new Set(all.map(b=>b.service))].sort()),view.flt.service);
  const on=pick('期間で見る日',[['t','発行日'],['due','期日'],['paidAt','支払われた日']],view.bill.on),status=pick('状態',[['','すべて'],...Object.entries(INV_STATUS)],view.bill.status);
  const fields=[...(soloStaff()?[]:[field('スタッフ',staff,600)]),field('サービス',service,600),...(bills?[field('一覧を期間で見る日',on,600),field('請求書の状態',status,600)]:[])];
  const clear=button('すべて外す',()=>{for(const s of [staff,service,status])s.value='';on.value='t';});
  roughDialog('絞り込み',el('div',{class:'rough-form'},fields),{width:348,saveLabel:'絞り込む',left:clear,tip:'選んだスタッフ・サービスの予約だけを数えます。\nチームの予約は、メンバーの誰を選んでも入ります。'+(bills?'\n\n「一覧を期間で見る日」と「請求書の状態」は、請求書の一覧だけに使います。':''),onSave(){view.flt={staff:staff.value,service:service.value};if(bills)view.bill={on:on.value,status:status.value};paint();}});
 }
 const press=k=>{view.kpi[view.tab]=k;paint();};
 const tableSwitch=(key,list)=>{if(!list.some(([k])=>k===view.list[key]))view.list[key]=list[0][0];return partSwitch(list,view.list[key],v=>{view.list[key]=v;paint();},'表の種類');};
 const toTable=(key,k)=>()=>{view.list[key]=k;paint();body.querySelector('.rx-list')?.scrollIntoView({block:'start',behavior:'smooth'});};
 const toTab=(tab,kpi)=>()=>{view.tab=tab;if(kpi)view.kpi[tab]=kpi;usual();paint();scrollTo(0,0);};

 // 概要: the strip 売上・入金・新しい予約・平均単価・成約率 (the one pressed is drawn under it), the cards of where the sales came from and what
 // is still owed, and the tables.
 function sales(){
  const F=figures(view.from,view.to,view.flt),p=prev(),P=p?figures(...p,view.flt):null,pn=wasName(),saleHead=gstIncluded()?'売上（GST抜き）':'売上';
  const long=(Date.parse(view.to)-Date.parse(view.from))/DAY>62,by=view.line==='month'||view.line==='sum'&&(Date.parse(view.to)-Date.parse(view.from))/DAY>365?'month':view.line==='day'||!long||view.line==='sum'?'day':'month';
  const S=slotsOf(view.from,view.to,by,view.flt),Sp=p?slotsOf(...p,by,view.flt):null;
  const doneCols=[...BK,['作業日',b=>slash(b.at)],['サービス',b=>clipText(b.service)],['確定金額',b=>money(amount(b)),'is-num'],['返金',b=>b.refunded?money(b.refunded):'—','is-num'],[saleHead,b=>money(earned(b)),'is-num']];
  // 売上 = the work finished and what cancellations kept, one row each.
  const saleRows=[...F.done.map(b=>({b,t:Date.parse(b.at),what:'作業終了',total:amount(b),back:b.refunded||0,sum:earned(b)})),...F.fees.map(b=>({b,t:keptAt(b),what:'キャンセル料',total:keptOf(b),back:0,sum:keptNet(b)}))].sort((x,y)=>x.t-y.t);
  const saleCols=[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['内容',x=>x.what],['金額',x=>money(x.total),'is-num'],['返金',x=>x.back?money(x.back):'—','is-num'],[saleHead,x=>money(x.sum),'is-num']];
  const payCols=[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num']];
  const bookCols=[...BK,['確定した日',b=>slash(bookedAt(b))],['予約日時',b=>b.at?slash(b.at):'—'],['金額',b=>money(amount(b)),'is-num']];
  const rateCols=[...BK,['受付日',b=>slash(b.got)],['見積書',b=>quoteSent(b)?'送った':'—'],['予約',b=>bookedAt(b)?'確定':'—']];
  const sub=v=>P&&v!=null?pn+' '+v:P?pn+' —':'';
  const cells=[{k:'sales',label:'売上',value:money(F.sales),move:moveOf(F.sales,P?.sales),sub:sub(P&&whole(P.sales))},{k:'collected',label:'入金',value:money(F.collected),minus:F.collected<0,move:moveOf(F.collected,P?.collected),sub:sub(P&&whole(P.collected))},
   {k:'booked',label:'新しい予約',value:F.booked.length+'件',move:moveOf(F.booked.length,P?.booked.length),sub:sub(P&&P.booked.length+'件')},{k:'avg',label:'平均単価',value:F.avg==null?'—':money(F.avg),move:moveOf(F.avg,P?.avg),sub:sub(P?.avg==null?null:whole(P.avg))},
   {k:'rate',label:'受付の成約率',value:pctText(F.askRate),move:moveOf(F.askRate,P?.askRate,'pt'),sub:sub(P?.askRate==null?null:pctText(P.askRate))}];
  // The number pressed: its run through the period, or the bookings it is counted from.
  const SERIES_OF={sales:{key:'sum',name:'売上',fmt:money,short:whole,axis:axisMoney,tip:TIP.sales()+'\n\n日別・月別の薄い色は、予定（予約が確定して、まだ作業終了していない予約の金額）です。',open:()=>drill('売上',TIP.sales(),saleRows,saleCols)},
   collected:{key:'collected',name:'入金',fmt:money,short:whole,axis:axisMoney,tip:TIP.collected,open:()=>drill('入金',TIP.collected,F.pays,payCols)},booked:{key:'booked',name:'新しい予約',fmt:n=>n+'件',short:n=>n+'件',axis:n=>String(Math.round(n*10)/10),tip:TIP.booked,open:()=>drill('新しい予約',TIP.booked,F.booked,bookCols)}};
  const on=view.kpi.sales,X=SERIES_OF[on];let lead;
  if(X){
   const title=spanTitle(view.from,view.to),run=l=>{let n=0;return l.map(s=>round2(n+=s[X.key]));},today=ymd(NOW).slice(0,by==='day'?10:7),now=S.filter(s=>s.k<=today);
   const dayName=s=>by==='day'?(([,m,d])=>(m+1)+'月'+d+'日（'+'日月火水木金土'[new Date(s.k+'T12:00').getDay()]+'）')(partsOf(s.k)):Number(s.k.slice(5))+'月',short=s=>by==='day'?Number(s.k.slice(5,7))+'/'+Number(s.k.slice(8)):Number(s.k.slice(5))+'月';
   const sumLine=view.line==='sum',paleWas='#cdd6df';
   const chart=sumLine?upLine({now:run(now),was:Sp?run(Sp):null,names:S.map(dayName),short:S.map(short),tags:[title.length>9?'この期間':title,pn],fmt:X.fmt,axis:X.axis})
    :upright(S.map((s,i)=>({label:S.length>12&&by==='day'?String(Number(s.k.slice(8))):short(s),title:dayName(s)+'：'+X.name+' '+X.fmt(s[X.key])+(on==='sales'&&s.plan?'・予定 '+money(s.plan):'')+(Sp?'・'+pn+' '+X.fmt(Sp[i]?.[X.key]||0):''),
     bars:[{value:Math.max(0,s[X.key]),plan:on==='sales'?s.plan:0,color:TONE.sales,text:X.short(s[X.key])},...(Sp?[{value:Math.max(0,Sp[i]?.[X.key]||0),color:paleWas,text:X.short(Sp[i]?.[X.key]||0)}]:[])]})),{height:232});
   lead=panel(X.name+(sumLine?'の積み上がり':by==='day'?'（日別）':'（月別）'),{tip:X.tip,right:[key(sumLine?[[title.length>9?'この期間':title,TONE.sales,'line'],Sp?[pn,'#a9b3bb','dash']:null]:[[X.name,TONE.sales],on==='sales'?['予定',TONE.soft]:null,Sp?[pn,paleWas]:null]),
    more('内訳を見る',X.open),partSwitch([['sum','合計'],['day','日別'],['month','月別']],view.line,v=>{view.line=v;paint();},'まとめ方')]},chart);
  }else{const avg=on==='avg';lead=[panel(avg?'作業終了した予約':'期間に受けた受付',{tip:avg?TIP.avg+'\n\n'+TIP.sales():TIP.askRate,right:[el('span',{text:avg?F.done.length+'件':F.asked.length+'件のうち、見積書を送ったか確定したもの '+F.won.length+'件'})]}),listOf(avg?doneCols:rateCols,avg?F.done:F.asked,{})];}

  // サービス別: what each service brought, a cancellation's fee as its own line.
  const svcSales=list=>{const m=new Map();for(const b of list)m.set(b.service,round2((m.get(b.service)||0)+earned(b)));return m;},nowSvc=svcSales(F.done),wasSvc=P?svcSales(P.done):new Map();
  const services=[...new Set([...F.booked,...F.done,...F.sentQ].map(b=>b.service))];
  const svcRows=services.map(s=>{const bk=F.booked.filter(b=>b.service===s),dn=F.done.filter(b=>b.service===s),q=F.sentQ.filter(b=>b.service===s);return {s,bk,dn,q,sales:sum(dn,earned)};}).sort((a,b)=>b.sales-a.sales||b.bk.length-a.bk.length);
  const svcDrill=r=>()=>drill(r.s,'このサービスの、期間に確定した予約と作業終了した予約です。',[...new Set([...r.bk,...r.dn])],[...BK,['予約日時',b=>b.at?slash(b.at):'—'],['作業終了',b=>r.dn.includes(b)?'済み':'—'],['金額',b=>money(priceOf(b)),'is-num']]);
  const share=v=>F.sales>0?Math.round(v/F.sales*100)+'%':'';
  const feeDrill=()=>drill('キャンセル料','キャンセルした予約が残したお金です（キャンセル料か、返していないお金の多い方）。売上に入ります。',saleRows.filter(x=>x.what==='キャンセル料'),saleCols);
  const svcItems=[...svcRows.filter(r=>r.sales>0.004).map(r=>({label:r.s,value:r.sales,open:svcDrill(r)})),...(F.feeSales>0.004?[{label:'キャンセル料',value:F.feeSales,open:feeDrill}]:[])].sort((a,b)=>b.value-a.value).slice(0,5).map(x=>({...x,text:money(x.value),side:share(x.value),title:x.label+'：'+money(x.value)+(P?'（'+pn+' '+money(x.label==='キャンセル料'?P.feeSales:wasSvc.get(x.label)||0)+'）':'')}));
  const svcBox=box('サービス別',{tip:'この期間の売上を、サービスごとに多い順に並べます（5つまで）。\nキャンセル料は、キャンセルした予約が残したお金です。'+(gstIncluded()?'\n\nGST抜きの金額です。':''),right:[more('すべて見る',toTable('sales','service'))]},ranks(svcItems,{empty:'この期間に作業終了した予約はありません。'}));

  // お客様: new and returning among the work finished, then 受付から予約まで.
  const backN=F.back.length,newN=F.done.length-backN,backCols=[...BK,['作業日',b=>slash(b.at)],['前の利用',b=>F.back.includes(b)?'あり':'なし']],backOpen=()=>drill('新しいお客様とリピート',TIP.backRate,F.done,backCols);
  const ids=F.leads.map(b=>b.id),mine=id=>F.all.filter(b=>b.id===id),withQuote=ids.filter(id=>mine(id).some(b=>quoteSent(b)!=null)),withJob=ids.filter(id=>mine(id).some(b=>bookedAt(b)!=null));
  const funnel=[['新しいお客様の受付',ids.length,()=>drill('新しいお客様',TIP.leads,F.leads,[...BK,['受付日',b=>slash(b.got)],['予約',b=>bookedAt(b)?'確定':'まだ']])],...(quoteOn()?[['見積書を送った',withQuote.length]]:[]),['予約が確定した',withJob.length]].map(([label,value,open])=>({label,value,open:open&&value?open:null,text:value+'人',side:ids.length?Math.round(value/ids.length*100)+'%':'—',title:open&&P?pn+' '+P.leads.length+'人':''}));
  const turned=F.all.filter(b=>b.flag==='new'&&!laterVisit(b)&&inRange(bookedAt(b),view.from,view.to)),waitDays=turned.length?Math.round(turned.reduce((n,b)=>n+(bookedAt(b)-b.got)/DAY,0)/turned.length):null;
  const cusBox=box('お客様',{tip:TIP.backRate+(P?'\n'+pn+'のリピートの割合：'+pctText(P.backRate):'')+'\n\n受付から予約まで：新しいお客様（期間に受付した初めてのお客様）のうち、'+(quoteOn()?'見積書を送った人と、':'')+'予約が確定した人です。'+(quoteOn()?'\n見積もりの成約率＝期間に予約が確定した見積書÷期間に送った見積書（別々に数えるので、100%を超えることがあります）。':'')+'\n予約が確定するまで＝期間に予約が確定した新しいお客様の、受付から確定までの日数の平均。',right:[more('すべて見る',backOpen)]},
   shares([{label:'新しいお客様',value:newN,text:newN+'件',color:TONE.sales,open:backOpen},{label:'リピート',value:backN,text:backN+'件',color:TONE.soft,open:backOpen}]),el('h4',{class:'rx-sub4',text:'受付から予約まで'}),ranks(funnel),
   quoteOn()?note('見積もりの成約率',pctText(F.quoteRate)+'（送った '+F.sentQ.length+'・確定 '+F.wonQ.length+'）'):null,note('予約が確定するまで',waitDays==null?'—':'平均 '+waitDays+'日（'+turned.length+'人）'));

  const owedList=F.all.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)),late=owedList.filter(b=>lateOf(b)>0);
  const owedBox=box('未収金',{tip:TIP.owed,right:[more('請求書を見る',toTab('bills','owed'))]},el('p',{class:'rx-big'},button(money(sum(owedList,owed)),()=>owedDrill(owedList),{class:'rx-link'})),el('p',{class:'rx-say',text:'今日の時点・'+new Set(owedList.map(b=>b.id)).size+'人・'+owedList.length+'件'+(late.length?'のうち、期日切れ '+late.length+'件':'')}),shares(agesOf(owedList)));

  // 予約の状態: the bookings of the period in 予約一覧's own states.
  const inP=b=>b.status==='cancelled'?inRange(b.cancelAt,view.from,view.to):inRange(b.at||b.got,view.from,view.to),ofP=F.all.filter(b=>!laterVisit(b)&&inP(b)),stateOf=b=>b.status==='cancelled'?'cancelled':statusOf(b);
  const HUE={pick:TONE.warn,offered:'#d9739e',unpaid:TONE.cost,fixed:TONE.soft,done:TONE.sales,cancelled:TONE.grey};
  const states=[...Object.keys(STATUS),'cancelled'].map(k=>{const l=ofP.filter(b=>stateOf(b)===k);return {label:k==='cancelled'?'キャンセル':STATUS[k][0],value:l.length,text:l.length+'件',color:HUE[k]||TONE.grey};}).filter(x=>x.value);
  const stateBox=box('予約の状態',{tip:'期間の予約を、予約一覧の状態ごとに数えます（予約日時で、決まっていない予約は受付日で、キャンセルは取り消した日で数えます）。',right:[more('予約一覧を見る','#/appointments/?rough=1')]},states.length?shares(states):el('p',{class:'rx-empty',text:'この期間の予約はありません。'}),states.length?note('合計',ofP.length+'件'):null);
  const per=new Map();for(const b of F.done){const r=per.get(b.id)||{label:b.name,value:0,list:[]};r.value=round2(r.value+earned(b));r.list.push(b);per.set(b.id,r);}
  const cus=[...per.values()].sort((x,y)=>y.value-x.value),cusTip='作業終了した予約の売上を、お客様ごとに足します（顧客名簿と同じお客様で数えます）。',cusAll=()=>drill('お客様別の売上',cusTip,cus,[['お客様',r=>clipText(r.label)],['作業終了',r=>r.list.length+'件','is-num'],[saleHead,r=>money(r.value),'is-num']]);
  const cusTop=box('お客様別の売上',{tip:cusTip,right:[more('すべて見る',cusAll)]},ranks(cus.slice(0,5).map(r=>({label:r.label,value:r.value,text:money(r.value),side:share(r.value),open:()=>drill(r.label,cusTip,r.list,doneCols)})),{empty:'この期間に作業終了した予約はありません。'}));
  const cancelled=ofP.filter(b=>b.status==='cancelled'),refunds=F.pays.filter(x=>x.how==='返金'),backSum=round2(-sum(refunds,x=>x.sum)),wasCancel=P?P.all.filter(b=>b.status==='cancelled'&&!laterVisit(b)&&inRange(b.cancelAt,...p)).length:null;
  const cancelBox=box('キャンセルと返金',{tip:'キャンセル：取り消した日が期間に入る予約と、その金額です。\nキャンセル料：キャンセルした予約が残したお金です（売上に入ります）。\n返金：期間に返したお金です（入金から引いています）。'},ranks([{label:'キャンセル（'+cancelled.length+'件）',value:sum(cancelled,amount),side:wasCancel==null?'':pn+' '+wasCancel+'件',open:()=>drill('キャンセル','取り消した日が期間に入る予約です。',cancelled,[...BK,['取り消した日',b=>slash(b.cancelAt)],['金額',b=>money(amount(b)),'is-num']])},
   {label:'キャンセル料',value:F.feeSales,side:F.fees.length+'件',open:feeDrill},{label:'返金',value:backSum,side:refunds.length+'件',open:()=>drill('返金','期間に返したお金です。',refunds,payCols)}].map(x=>({...x,text:money(x.value),color:TONE.grey}))));

  // The tables: 日別・サービス別・スタッフ別・フラグ別 (and 1回だけと定期 for a vendor that takes 定期).
  const dayBy=long?'month':'day',D=dayBy===by?S:slotsOf(view.from,view.to,dayBy,view.flt),recurring=recurringOn();
  const tables=[['day',dayBy==='day'?'日別':'月別'],['service','サービス別'],['staff',soloStaff()?'自分':'スタッフ別'],['flag','フラグ別'],...(recurring?[['series','1回だけと定期']]:[])],pickTable=tableSwitch('sales',tables),k=view.list.sales;let tip='',tbl,extra=null;
  if(k==='day'){
   tip='1行が'+(dayBy==='day'?'1日':'1か月')+'です。\n作業終了・売上：作業日で数えます（キャンセル料は取り消した日）。\n予定：予約が確定して、まだ作業終了していない予約の金額です。\n入金：受け取った日で数えます（返金は引きます）。\n新しい予約：予約が確定した日で数えます。';
   const rows=D.filter(s=>s.n||s.sum||s.plan||s.collected||s.booked).reverse(),inDay=(t,s)=>t!=null&&ymd(t).startsWith(s.k),name=s=>dayBy==='day'?s.k.replaceAll('-','/')+'（'+'日月火水木金土'[new Date(s.k+'T12:00').getDay()]+'）':s.label;
   tbl=sheet([['日付','',176],['作業終了','is-num'],[saleHead,'is-num'],['予定','is-num'],['入金','is-num'],['新しい予約','is-num']],rows.map(s=>{const l=saleRows.filter(x=>inDay(x.t,s));return el('tr',{},el('td',{},l.length?button(name(s),()=>drill(name(s)+'の売上',TIP.sales(),l,saleCols),{class:'rx-link'}):name(s)),num(s.n+'件'),strong(money(s.sum)),num(s.plan?money(s.plan):'—'),num(s.collected?money(s.collected):'—'),num(s.booked?s.booked+'件':'—'));}),
    {empty:'この期間の売上と予定はありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),num(F.done.length+'件'),num(money(F.sales)),num(money(sum(rows,s=>s.plan))),num(money(F.collected)),num(F.booked.length+'件')):null});
  }else if(k==='service'){
   tip='予約：期間に予約が確定した数と金額。\n作業終了・売上：期間に作業終了した数と売上（キャンセル料は入りません）。'+(quoteOn()?'\n見積書：期間に送った見積書の数と金額。':'')+(gstIncluded()?'\n\n金額は、どれもGST抜きです。':'');
   tbl=sheet([['サービス'],['予約','is-num',64],['予約の金額','is-num',104],['作業終了','is-num',76],['売上','is-num',104],...(P?[[pn,'is-num',100]]:[]),...(quoteOn()?[['見積書','is-num',68],['見積書の金額','is-num',112]]:[])],svcRows.map(r=>el('tr',{},el('td',{},button(r.s,svcDrill(r),{class:'rx-link'})),num(r.bk.length+'件'),num(money(sum(r.bk,priceOf))),num(r.dn.length+'件'),strong(money(r.sales)),...(P?[num(money(wasSvc.get(r.s)||0))]:[]),...(quoteOn()?[num(r.q.length+'件'),num(money(sum(r.q,b=>exOf(b.quote,gstShare(b)))))]:[]))),{empty:'この期間の予約はありません。'});
  }else if(k==='staff'){
   tip='作業終了した予約の売上を、割り当てたスタッフごとに数えます（作業日で数えます）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件と売上の半分ずつ）。\n平均単価＝売上÷作業終了。';const rows=staffShares(F.done),top=Math.max(0,...rows.map(r=>r.sum));
   tbl=sheet([['スタッフ'],['売上','',300],['作業終了','is-num',120],['平均単価','is-num',140]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),button(r.name,()=>drill(r.name+'の作業終了','チームの予約は、メンバーで同じ割合に分けて数えます（2人なら半分ずつ）。',r.list,[...BK,['作業日',b=>slash(b.at)],['割り当て',b=>clipText(b.staff)],['売上',b=>money(earned(b)),'is-num'],['この人の分',b=>money(round2(earned(b)/crew(b).length)),'is-num']]),{class:'rx-link'}))),el('td',{},inBar(r.sum,top,money(r.sum),{width:170})),num(count(r.n)),num(r.n?money(round2(r.sum/r.n)):'—'))),{empty:'この期間に作業終了した予約はありません。'});
  }else if(k==='flag'){
   tip='作業終了した予約の売上を、予約のフラグごとに分けます。';const rows=[...new Set(F.done.map(b=>b.flag))].map(f=>{const l=F.done.filter(b=>b.flag===f);return {name:flagName(f)||'なし',l,v:sum(l,earned)};}).sort((a,b)=>b.v-a.v),top=Math.max(0,...rows.map(r=>r.v));
   tbl=sheet([['フラグ'],['売上','',300],['作業終了','is-num',160]],rows.map(r=>el('tr',{},el('td',{},button(r.name,()=>drill('フラグ：'+r.name,tip,r.l,doneCols),{class:'rx-link'})),el('td',{},inBar(r.v,top,money(r.v),{width:170})),num(r.l.length+'件'))),{empty:'この期間に作業終了した予約はありません。'});
  }else{
   tip='期間に予約日時がある予約（確定・作業終了）を、1回だけと定期に分けます（件数と金額）。\n先月の定期の売上＝先月に作業終了した定期の売上（期間によらず、先月と前の月）。';
   const visits=F.all.filter(b=>b.at&&inRange(b.at,view.from,view.to)&&b.status!=='cancelled'&&(isDone(b)||bookedAt(b)!=null)),kinds=[['1回だけ',visits.filter(b=>!b.series)],['定期',visits.filter(b=>b.series)]].map(([n,l])=>({n,l,v:sum(l,priceOf)})),top=Math.max(...kinds.map(r=>r.v));
   const [ny,nm]=partsOf(ymd(NOW)),recDone=([a,b])=>sum(F.all.filter(x=>x.series&&isDone(x)&&inRange(x.at,a,b)),earned);
   tbl=sheet([['区分'],['金額','',300],['件数','is-num',160]],kinds.map(r=>el('tr',{},el('td',{text:r.n}),el('td',{},inBar(r.v,top,money(r.v),{width:170})),num(r.l.length+'件'))));
   extra=el('div',{class:'rx-pad'},note('先月の定期の売上',money(recDone([at(ny,nm-1,1),at(ny,nm,0)]))+'（前の月 '+money(recDone([at(ny,nm-2,1),at(ny,nm-1,0)]))+'）'));
  }
  return [hero(cells,on,press,lead),row('is-three',svcBox,cusBox,owedBox),row('is-three',stateBox,cusTop,cancelBox),listBox(pickTable,{tip},tbl,extra)];
 }
 const owedCols=[...BK,['期日',b=>{const d=dueOf(b);return d==null?'—':slash(d);}],['期日から',b=>lateText(b),'is-num'],['未収金',b=>money(owed(b)),'is-num']];
 const owedDrill=list=>drill('未収金',TIP.owed,list,owedCols);
 // 未収金 by the days past the due day: Housecall Pro's buckets, then ServiceTitan's 61–90 and over 90 (1-12: the debts near GST's 12 months stand apart).
 const agesOf=list=>AGES.map(([label,ok,color])=>{const l=list.filter(b=>ok(lateOf(b)??0)),v=sum(l,owed);return {label,value:v,n:l.length,text:money(v),side:l.length+'件',color,open:()=>owedDrill(l)};});

 // 広告の媒体: per medium (or per the customer's own answer), the requests received in the period and
 // what came of them; 広告費 from 経費. ROI＝(予約の金額－広告費)÷広告費, ROAS＝予約の金額÷広告費 (Housecall Pro's job revenue of the attributed jobs).
 function ads(){
  const tag=view.src==='tag',rows=mediaRows(view.from,view.to,tag),tagged=tag?rows:mediaRows(view.from,view.to,true),p=prev(),before0=p?mediaRows(...p,true):null,pn=wasName();
  // The strip is always the tagged media (広告費 belongs to them), whichever way the table counts.
  const T=mediaTotal(tagged),W=before0?mediaTotal(before0):null,n=(l,k)=>l.reduce((a,r)=>a+r[k].length,0),askedN=n(tagged,'list'),jobsN=n(tagged,'jobs'),wasAsked=before0?n(before0,'list'):null,wasJobs=before0?n(before0,'jobs'):null;
  const roiText=v=>v==null?'—':(v>0?'+':'')+v.toLocaleString('en-US')+'%',roasText=v=>v==null?'—':v+'倍',name=k=>tag?mediumName(k):k,sub=v=>W?pn+' '+v:'';
  const cells=[{k:'revenue',label:'予約の金額',value:money(T.revenue),move:moveOf(T.revenue,W?.revenue),sub:sub(whole(W?.revenue||0))},{k:'cost',label:'広告費',value:money(T.cost),move:moveOf(T.cost,W?.cost),sub:sub(whole(W?.cost||0))},{k:'asked',label:'受付',value:askedN+'件',move:moveOf(askedN,wasAsked),sub:sub(wasAsked+'件')},
   {k:'jobs',label:'確定した予約',value:jobsN+'件',move:moveOf(jobsN,wasJobs),sub:askedN?'受付の'+Math.round(jobsN/askedN*100)+'%':sub(wasJobs+'件')},{k:'roas',label:'ROAS',value:roasText(T.roas),move:moveOf(T.roas,W?.roas,'倍'),sub:'ROI '+roiText(T.roi)}];
  const TIP_ADS='期間に受けた受付を、'+(tag?'お客様が押して来たリンクの印':'お客様の答え（当社を知ったきっかけ）')+'で分けます（受付日で数えます）。\n\n確定した予約：そのうち、予約が確定した数です（キャンセルは除きます）。\n予約の金額：その予約の確定金額です（返金は引きます。作業前の予約も入ります）。\n平均単価＝予約の金額÷確定した予約\n広告費：経費で、種類を「広告」にして媒体を選んだものの合計です（リンクの印だけ）。\nROI（広告費に対する利益の割合）＝（予約の金額－広告費）÷広告費\nROAS（広告費に対する売上の割合）＝予約の金額÷広告費\n\nリンクを押した後に電話で予約した人や、紹介の人は「'+DIRECT+'」になります。';
  const on=view.kpi.ads;let lead;
  if(on==='revenue'||on==='cost'){
   const [y,m]=partsOf(until()),months=[5,4,3,2,1,0].map(i=>{const a=at(y,m-i,1),r=mediaTotal(mediaRows(a,at(y,m-i+1,0),true));return {label:(partsOf(a)[1]+1)+'月',bars:[{value:r.revenue,color:TONE.sales,text:whole(r.revenue)},{value:r.cost,color:TONE.cost,text:whole(r.cost)}]};});
   months.forEach(x=>{x.title=x.label+'：予約の金額 '+x.bars[0].text+'・広告費 '+x.bars[1].text;});
   lead=panel('広告費と、広告から来た予約の金額',{tip:'広告費のある媒体の、月ごとの予約の金額と広告費です（上で選んだ期間の終わりの月まで、6か月）。\n予約は受付日で、広告費は支払日で数えます。',right:[key([['予約の金額',TONE.sales],['広告費',TONE.cost]])]},upright(months));
  }else if(on==='roas')lead=panel('媒体ごとのROAS',{tip:TIP_ADS},ranks(tagged.filter(r=>r.cost).map(r=>({label:mediumName(r.k),value:roas(r.revenue,r.cost),text:roasText(roas(r.revenue,r.cost)),side:'ROI '+roiText(roi(r.revenue,r.cost)),open:adDrill(r,mediumName(r.k),true)})).sort((a,b)=>b.value-a.value),{empty:'この期間に広告費のある媒体はありません。'}),note('ROAS（全部の媒体）',roasText(T.roas)+(W?'（'+pn+' '+roasText(W.roas)+'）':'')),note('ROI（全部の媒体）',roiText(T.roi)+(W?'（'+pn+' '+roiText(W.roi)+'）':'')));
  else lead=panel(on==='asked'?'媒体ごとの受付':'媒体ごとの確定した予約',{tip:TIP_ADS},ranks(tagged.map(r=>({label:mediumName(r.k),value:(on==='asked'?r.list:r.jobs).length,text:on==='asked'?r.list.length+'件':r.list.length+'件→'+r.jobs.length+'件',side:on==='asked'?'うち確定 '+r.jobs.length+'件':whole(r.revenue),open:adDrill(r,mediumName(r.k),true)})).sort((a,b)=>b.value-a.value)));
  const top=Math.max(0,...rows.map(r=>r.revenue)),srcTabs=partSwitch([['tag','リンクの印'],['answer','お客様の答え']],view.src,v=>{view.src=v;paint();},'数え方');
  const tbl=sheet([[tag?'媒体':'答え'],['予約の金額','',218],['広告費','is-num',80],['受付','is-num',60],['確定した予約','is-num',88],['成約率','is-num',64],['平均単価','is-num',86],['ROI','is-num',74],['ROAS','is-num',80]],rows.map(r=>el('tr',{},el('td',{},button(name(r.k),adDrill(r,name(r.k),tag),{class:'rx-link',title:name(r.k)})),el('td',{},inBar(r.revenue,top,money(r.revenue),{width:110})),num(r.cost==null?'—':whole(r.cost)),num(r.list.length+'件'),num(r.jobs.length+'件'),num(r.list.length?Math.round(r.jobs.length/r.list.length*100)+'%':'—'),num(r.avg==null?'—':money(r.avg)),num(roiText(roi(r.revenue,r.cost))),strong(roasText(roas(r.revenue,r.cost))))),{empty:'この期間の受付はありません。',min:930,keep:true});
  return [hero(cells,on,press,lead),listBox('媒体ごとの数字',{tip:TIP_ADS,right:[srcTabs,el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),el('a',{class:'rough-side',href:'#/settings/?rough=1&panel=ads'},'媒体とリンクの設定')]},tbl)];
 }
 const adDrill=(r,name,tag)=>()=>drill(name,'この'+(tag?'媒体のリンク':'答え')+'から、期間に受けた受付です（受付日で数えます）。',r.list,[...BK,['受付日',b=>slash(b.got)],['予約',b=>b.status==='cancelled'?'キャンセル':bookedAt(b)?'確定':'—'],['予約の金額',b=>b.status!=='cancelled'&&bookedAt(b)?money(earned(b)):'—','is-num']]);

 // 人件費と利益: counted by profitOf (above), the same as the AI's answers: 売上, less 人件費・経費・決済の手数料, down to 利益.
 const WAGE_TIP=()=>'勤怠管理から、期間のうち今日までの分を数えます。\n・勤務開始・終了を押した日：その時刻（実績）\n・押していない日：予定の勤務\n予定の日も数えるので、「稼働時間」や「締め」の時間より多くなることがあります。\n\n時給：数えた時間×時給\n日当：数えた日数×日当\n月給：数えた日数の分だけ（その月の日数で割ります）\n\nどの給与にも、年金（super）の'+payExtra()+'%を上乗せして数えます（設定のスタッフとチームで変えられます）。\n\n名簿から削除したスタッフも、削除した日までの勤務を、削除した時の給与で数えます。\n給与の残っていない人は「—」で、人件費の合計に入りません。\n\n数え方は叩き台です。売上管理を作る時に決めます。';
 const formerName=s=>s.name+(s.former?'（削除済み）':'');
 function wageTable(rows){
  const top=Math.max(0,...rows.map(r=>r.cost||0)),list=[...rows].sort((a,b)=>(b.cost??-1)-(a.cost??-1));
  return sheet([['スタッフ'],['人件費','',270],['払い方','',80],['単価','is-num',110],['数えた日数','is-num',100],['数えた時間','is-num',120]],list.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.s.name),clipText(formerName(r.s)))),el('td',{},r.cost==null?'—':inBar(r.cost,top,money(r.cost),{width:150,color:TONE.staff})),el('td',{text:r.s.pay?PAY_HOW[r.s.pay.how]:'—'}),num(r.s.pay?money(r.s.pay.rate):'—'),num(r.w.days+'日'),num(hoursText(r.w.hours)))),
   {empty:'スタッフがいません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:money(sum(rows,r=>r.cost||0))}),el('td'),el('td'),num(rows.reduce((n,r)=>n+r.w.days,0)+'日'),num(hoursText(rows.reduce((n,r)=>n+r.w.hours,0)))):null});
 }
 const shareOfSales=(a,b)=>b>0?Math.round(a/b*1000)/10:null;
 function labour(){
  const N=profitOf(view.from,view.to),p=prev(),P=p?profitOf(...p):null,pn=wasName(),{sales,spent,staff,fees,profit}=N,was=k=>P?pn+' '+whole(P[k]):'';
  const PROFIT_TIP='利益＝売上－経費－人件費－決済の手数料\n売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）と、キャンセルした予約が残したお金です。\n経費：経費の画面の「予約の経費」と「事業の経費」の合計です（支払日で数えます。修正依頼中は除きます）。\n人件費：給与に、年金（super）の'+payExtra()+'%を上乗せした額です。\n決済の手数料：決済会社が、受け取ったお金から差し引いた手数料です。\n人件費の割合＝人件費÷売上'+(gstIncluded()?'\n\nGSTを申請しているので、売上・経費・決済の手数料は、GST抜きの金額です。\nTax invoiceのない経費（$82.50を超えるもの）は、GSTを差し引けないので、GST込みのまま数えます。':'');
  const over=round2(spent+staff+fees-sales),rate=shareOfSales(staff,sales),wasRate=P?shareOfSales(P.staff,P.sales):null;
  const fall=box('売上から利益まで',{tip:PROFIT_TIP,right:[P?el('span',{text:pn+'の利益 '+whole(P.profit)+' より '+(profit===P.profit?'変わらず':whole(Math.abs(profit-P.profit))+(profit>P.profit?' 多い':' 少ない'))}):null]},
   steps([{label:'売上',value:sales,kind:'start',color:TONE.sales,text:whole(sales),sub:was('sales')},{label:'人件費',value:staff,kind:'minus',color:TONE.staff,text:'−'+whole(staff),sub:was('staff')},{label:'経費',value:spent,kind:'minus',color:TONE.cost,text:'−'+whole(spent),sub:was('spent')},{label:'手数料',value:fees,kind:'minus',color:TONE.fee,text:'−'+whole(fees),sub:was('fees')},{label:'利益',value:profit,kind:'end',color:TONE.profit,text:whole(profit),sub:was('profit')}]),
   note('費用の合計（人件費・経費・手数料）',money(round2(spent+staff+fees))),note('人件費の割合（売上に対して）',pctText(rate)+(P?'（'+pn+' '+pctText(wasRate)+'）':'')),over>0?note('費用が売上を上回っています',money(over),'is-minus'):null);
  const kinds=spentByKind(view.from,view.to);
  const costs=box('経費の内訳',{tip:'経費の画面の合計を、種類ごとに分けます（支払日で数えます）。',right:[more('経費を見る','#/expenses/?rough=1')]},el('p',{class:'rx-big',text:money(spent)}),ranks(kinds.slice(0,6).map(x=>({label:x.kind,value:x.sum,text:money(x.sum),side:spent>0?Math.round(x.sum/spent*100)+'%':'',color:TONE.cost})),{empty:'この期間の経費はありません。'}),kinds.length>6?note('ほか '+(kinds.length-6)+'種類',money(sum(kinds.slice(6),x=>x.sum))):null);
  const tabs=tableSwitch('labour',[['jobs','予約ごとの利益'],['staff',soloStaff()?'自分の人件費':'スタッフ別の人件費']]),jobs=view.list.labour==='jobs';
  const least=view.job.sort==='profit'&&view.job.dir==='asc';
  return [row('is-two',fall,costs),listBox(tabs,{tip:jobs?TIP.jobs:WAGE_TIP(),cls:'rough-rep-jobs',right:[jobs?more(least?'新しい順':'利益の少ない順',()=>{view.job=least?{sort:'at',dir:'desc'}:{sort:'profit',dir:'asc'};paint();}):null]},jobs?jobTable():wageTable(N.rows))];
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
 const JOB_COLS=[['no','受付番号',x=>noLink(x.b),x=>x.b.no,'up',130],['at','作業日',x=>slash(x.b.at),x=>x.b.at,'down',104],['price','合計金額',x=>money(x.price),x=>x.price,'',90],['cost','原価',x=>money(x.cost),x=>x.cost,'',84],
  ['labor','人件費',x=>money(x.labor),x=>x.labor,'',84],['spent','経費',x=>money(x.spent),x=>x.spent,'',84],['profit','利益',x=>money(x.profit),x=>x.profit,'',92],['rate','利益率',x=>inBar(x.rate,60,x.rate.toFixed(1)+'%',{width:64,color:TONE.profit}),x=>x.rate,'',150],['name','お客様',x=>clipText(x.b.name),x=>x.b.name,'up']];
 function jobTable(){
  const list=figures(view.from,view.to).done.map(b=>({b,...jobProfit(b)})),col=JOB_COLS.find(c=>c[0]===view.job.sort)||JOB_COLS[1],rows=sortBy(list,view.job,col[3]),isNum=k=>!['no','at','name','rate'].includes(k);
  const tot=['price','cost','labor','spent','profit'].reduce((o,k)=>({...o,[k]:round2(list.reduce((n,x)=>n+x[k],0))}),{});
  return sheet(JOB_COLS.map(([k,label,,,first,w])=>[sortHead(view.job,k,label,first||'down',isNum(k)?'is-num':'','.rough-rep-jobs'),'',w]),rows.map(x=>el('tr',{},JOB_COLS.map(([k,,cell])=>el('td',{class:(isNum(k)?'is-num':'')+(k==='profit'?' is-strong'+(x.profit<0?' is-minus':''):'')},cell(x))))),
   {min:930,keep:true,empty:'この期間に作業終了した予約はありません。',foot:list.length?el('tr',{},JOB_COLS.map(([k])=>el('td',{class:isNum(k)?'is-num':''},k==='no'?'合計（'+list.length+'件）':k in tot?money(tot[k]):k==='rate'&&tot.price?(Math.round(tot.profit/tot.price*1000)/10).toFixed(1)+'%':''))):null});
 }

 // 請求書 (1-8): one row per bill, by the day chosen (発行日・期日・支払われた日) in the period, as Jobber's Invoices report.
 const billList=()=>{const keep=new Set(pool(view.flt));return invoiceRows().filter(x=>keep.has(x.b)&&(!view.bill.status||x.status===view.bill.status)&&inRange(x[view.bill.on],view.from,view.to)).sort((x,y)=>y.t-x.t);};
 const BILL_COLS=[['no','請求書番号',x=>x.no,146],['booking','受付番号',x=>noLink(x.b),122,x=>x.b.no],['t','発行日',x=>slash(x.t),104],['due','期日',x=>x.due?slash(x.due):'—',104],
  ['late','期日から',x=>x.status==='late'?Math.round((dayNo(NOW)-dayNo(x.due))/DAY)+'日':'—',76,null,1],['status','状態',x=>el('span',{class:x.status==='late'?'rough-dash-over':'',text:INV_STATUS[x.status]}),92,x=>INV_STATUS[x.status]],
  ['total','合計',x=>x.kind==='void'&&!x.total?'—':money(x.total),100,x=>x.total.toFixed(2),1],['balance','残り',x=>money(x.balance),100,x=>x.balance.toFixed(2),1],
  ['paidAt','支払われた日',x=>x.paidAt?slash(x.paidAt):'—',104],['days','入金までの日数',x=>x.days==null?'—':x.days+'日',108,x=>x.days??'',1],['name','お客様',x=>clipText(x.b.name),null,x=>x.b.name]]
  .map(([key,head,cell,width,text,right])=>({key,head,cell,width,cls:right?'is-num'+(key==='balance'?' is-strong':''):'',text:text||cell}));
 // 列 (Jobber's Columns, Housecall Pro's saved reports): the columns chosen are kept for the business (here, this tab).
 const COL_STORE='rough-report-bill-cols';
 let shown=(()=>{try{const k=JSON.parse(sessionStorage.getItem(COL_STORE)||'null');if(Array.isArray(k))return k;}catch{/* none kept */}return BILL_COLS.map(c=>c.key).filter(k=>!['late','paidAt','days'].includes(k));})();
 const billCols=()=>BILL_COLS.filter(c=>c.key==='no'||shown.includes(c.key));
 function columnsDialog(){
  const boxes=BILL_COLS.map(c=>{const x=el('input',{type:'checkbox',value:c.key});x.checked=c.key==='no'||shown.includes(c.key);if(c.key==='no')x.disabled=true;return el('label',{class:'rough-check'},x,c.head);});
  const f=field('表に出す列',el('div',{class:'rough-rep-sendlist'},boxes),600,null,'表とCSVに出す列を選びます。\n請求書番号は、いつも出します。\n選んだ列は、保存すると次に開いた時も同じです。');
  roughDialog('列を選ぶ',el('div',{class:'rough-form'},f),{width:440,saveLabel:'保存',onSave(){
   const next=['no',...boxes.map(b=>b.querySelector('input')).filter(x=>x.checked&&x.value!=='no').map(x=>x.value)];
   if(next.join()===shown.join()){f.setError('変更がありません。');return '入力を確認してください。';}
   shown=next;try{sessionStorage.setItem(COL_STORE,JSON.stringify(shown));}catch{/* kept until reload */}paint();toast('列を保存しました');}});
 }
 function billsCsv(){const cols=billCols();return csvOf('請求書_'+view.from+'_'+view.to+'.csv',[cols.map(c=>c.head),...billList().map(x=>cols.map(c=>c.text(x)))]);}
 const billSheet=list=>{const cols=billCols(),min=cols.reduce((n,c)=>n+(c.width||140),0);return sheet(cols.map(c=>[c.head,c.cls,c.width]),list.map(x=>el('tr',{},cols.map(c=>el('td',{class:c.cls},c.cell(x))))),{min,keep:true,empty:'この期間の請求書はありません。'});};
 // 請求と入金: what is still owed, what came in, what was billed, how long it took, and what is to come; then the lists.
 function billsTab(){
  const F=figures(view.from,view.to,view.flt),p=prev(),P=p?figures(...p,view.flt):null,pn=wasName(),keep=new Set(pool(view.flt)),all=invoiceRows().filter(x=>keep.has(x.b)),of=(a,b)=>all.filter(x=>x.kind!=='void'&&inRange(x.t,a,b));
  const issued=of(view.from,view.to),was=p?of(...p):null,late=all.filter(x=>x.status==='late'),D=payDaysOf(view.from,view.to),Dp=p?payDaysOf(...p):null,total=sum(issued,x=>x.total);
  const owedList=F.all.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)),owedSum=sum(owedList,owed);
  // 見込みの入金 (1-10, Jobber's Projected income: unpaid invoices by when they fall due): the bills not due yet.
  const ahead=owedList.filter(b=>lateOf(b)<=0),soon=[['7日以内',0,7],['8〜30日',8,30],['31日以上',31,1e9]].map(([label,a,z])=>{const l=ahead.filter(b=>-lateOf(b)>=a&&-lateOf(b)<=z);return {label,l,v:sum(l,owed)};});
  const cells=[{k:'owed',label:'未収金',value:money(owedSum),move:late.length?'期日切れ '+late.length+'件':'',sub:late.length?whole(sum(late,x=>x.balance)):'期日切れなし'},{k:'in',label:'入金',value:money(F.collected),minus:F.collected<0,move:moveOf(F.collected,P?.collected),sub:P?pn+' '+whole(P.collected):''},
   {k:'issued',label:'発行した請求書',value:issued.length+'件',move:moveOf(issued.length,was?.length),sub:'計 '+whole(total)},{k:'days',label:'入金までの日数',value:D.days==null?'—':D.days+'日',move:moveOf(D.days,Dp?.days,'日'),sub:Dp?pn+' '+(Dp.days==null?'—':Dp.days+'日'):''},{k:'ahead',label:'見込みの入金',value:money(sum(ahead,owed)),sub:'7日以内 '+whole(soon[0].v)}];
  const on=view.kpi.bills,feeList=F.pays.filter(x=>x.fee>0.004);let lead;
  // 入金（支払方法別）: the money in by method, the refunds apart, then the payment companies' fees.
  const gross=sum(F.pays.filter(x=>x.sum>0),x=>x.sum),methods=[...new Set(F.pays.map(x=>x.how))].map(how=>{const l=F.pays.filter(x=>x.how===how);return {label:how,l,value:sum(l,x=>x.sum)};}).sort((a,b)=>b.value-a.value);
  const payCols=[['受付番号',x=>noLink(x.b),'',130],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t),'',100],['支払方法',x=>clipText(x.how),'',120],['金額',x=>money(x.sum),'is-num',108]];
  const methodPanel=()=>panel('入金（支払方法別）',{tip:'期間に受け取ったお金を、支払方法ごとに分けます（受け取った日で数えます）。\n割合は、返金を引く前の受け取った金額に対するものです。\n\n'+TIP.fees},ranks(methods.map(x=>({label:x.label+'（'+x.l.length+'件）',value:x.value,text:money(x.value),side:x.value>0&&gross?Math.round(x.value/gross*100)+'%':'',open:()=>drill('入金：'+x.label,TIP.collected,x.l,payCols)})),{empty:'この期間の入金はありません。'}),
   note('決済の手数料'+(feeList.length?'（'+feeList.length+'件）':''),feeList.length?button(money(F.fee),()=>drill('決済の手数料',TIP.fees,feeList,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num'],['手数料',x=>money(x.fee),'is-num']]),{class:'rx-link'}):money(0)));
  const bars=l=>upright(l.map(x=>({label:x.label,title:x.label+'：'+money(x.value)+'（'+x.n+'件）',bars:[{value:x.value,color:x.color,text:whole(x.value)+'・'+x.n+'件'}]})),{height:206});
  if(on==='owed')lead=halves(panel('未収金（期日からの日数）',{tip:TIP.owed,right:[el('span',{text:'今日の時点・'+owedList.length+'件'}),more('内訳を見る',()=>owedDrill(owedList))]},bars(agesOf(owedList))),methodPanel());
  else if(on==='in')lead=halves(el('div',{},panel('期間の入金',{tip:TIP.collected,right:[el('span',{text:F.pays.length+'件'})]}),el('div',{class:'rx-scroll',style:'max-height:260px;overflow:auto'},listOf(payCols,F.pays,{empty:'この期間の入金はありません。'}).firstChild)),methodPanel());
  else if(on==='issued'){const HUE={awaiting:TONE.soft,late:TONE.cost,paid:TONE.sales,bad:TONE.bad,void:TONE.grey},list=billList(),avg=l=>l?.length?round2(sum(l,x=>x.total)/l.length):null;
   lead=panel('請求書の状態',{tip:'下の一覧に出ている請求書（期間・絞り込み・状態）を、状態ごとに分けます（合計の金額）。\n平均の請求額＝発行した請求書の合計÷件数\n\n'+TIP.bills},shares(Object.entries(INV_STATUS).map(([k,label])=>{const l=list.filter(r=>r.status===k),v=sum(l,r=>r.total);return {label:label+'（'+l.length+'件）',value:v,n:l.length,text:money(v),color:HUE[k],open:()=>drill(label,TIP.bills,l,billCols().map(c=>[c.head,c.cell,c.cls]))};}).filter(x=>x.n)),note('平均の請求額',(avg(issued)==null?'—':money(avg(issued)))+(was?'（'+pn+' '+(avg(was)==null?'—':money(avg(was)))+'）':'')));}
  else if(on==='days')lead=[panel('期間に支払われた請求書',{tip:TIP.payDays,right:[el('span',{text:D.n+'件'})]}),listOf([['請求書番号',x=>x.no],['受付番号',x=>noLink(x.b)],['発行日',x=>slash(x.t)],['支払われた日',x=>slash(x.paidAt)],['入金までの日数',x=>x.days+'日','is-num'],['合計',x=>money(x.total),'is-num'],['お客様',x=>clipText(x.b.name)]],invoiceRows().filter(x=>x.paidAt!=null&&x.kind!=='receipt'&&inRange(x.paidAt,view.from,view.to)),{empty:'この期間に支払われた請求書はありません。'})];
  else lead=panel('見込みの入金（期日まで）',{tip:TIP.projected,right:[el('span',{text:'今日の時点・'+ahead.length+'件'}),more('内訳を見る',()=>drill('見込みの入金',TIP.projected,ahead,owedCols))]},bars(soon.map(x=>({label:x.label,value:x.v,n:x.l.length,color:TONE.soft}))));
  const tabs=tableSwitch('bills',[['bills','請求書の一覧'],['payouts','決済会社からの入金'],['owed','未収金の多いお客様'],['bad','回収不能']]),k=view.list.bills;let tbl,tip,right=[];
  if(k==='bills'){tip=TIP.bills+'\n\n'+TIP.payDays;right=[view.bill.status||view.bill.on!=='t'?el('span',{text:({t:'発行日',due:'期日',paidAt:'支払われた日'})[view.bill.on]+(view.bill.status?'・'+INV_STATUS[view.bill.status]:'')}):null,late.length?more('期日切れ '+late.length+'件',()=>drill('期日切れ',TIP.bills,late,billCols().map(c=>[c.head,c.cell,c.cls]))):null,button([icon('columns'),' 列を選ぶ'],columnsDialog,{class:'rough-side'})];tbl=billSheet(billList());}
  else if(k==='payouts'){tip=TIP.payouts;tbl=sheet([['入金日','',150],['状態'],['件数','is-num',100],['総額','is-num',150],['手数料','is-num',130],['入金額','is-num',160]],payoutRows(view.from,view.to).map(r=>el('tr',{},el('td',{},button(r.day?slash(r.day+'T12:00'):'—',()=>drill('入金 '+r.id,TIP.payouts,r.list,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['受け取った日',x=>slash(x.p.t)],['支払方法',x=>clipText(x.p.how)],['総額',x=>money(x.p.sum),'is-num'],['手数料',x=>money(feeOf(x.p)),'is-num']]),{class:'rx-link'})),el('td',{text:r.status==='paid'?'入金済み':'入金予定'}),num(r.n+'件'),num(money(r.gross)),num(money(r.fee)),strong(money(r.net)))),{empty:'決済会社からの入金はまだありません。'});}
  else if(k==='owed'){tip=TIP.owed;tbl=listOf(owedCols,owedList,{empty:'未収金はありません。'});}
  else{tip=TIP.bad;const l=F.all.filter(b=>b.bad).sort((x,y)=>y.bad.t-x.bad.t);tbl=listOf([...BK,['閉じた日',b=>slash(b.bad.t)],['確定金額',b=>money(amount(b)),'is-num'],['受け取り済み',b=>money(round2(taken(b))),'is-num'],['回収不能',b=>money(b.bad.sum),'is-num']],l,{empty:'回収不能として閉じた予約はありません。',foot:l.length?el('tr',{},el('td',{text:'合計（'+l.length+'件）'}),el('td'),el('td'),num(money(sum(l,amount))),num(money(sum(l,b=>round2(taken(b))))),num(money(sum(l,b=>b.bad.sum)))):null});}
  return [hero(cells,on,press,lead),listBox(tabs,{tip,right},tbl)];
 }

 // GST: the sales of the chosen view (発生主義・現金主義) and the purchases, then what is to be paid.
 function gst(){
  const accrual=view.basis==='accrual',lines=gstLines(view.basis,view.from,view.to),buys=gstBuys(view.from,view.to);
  const kinds=[['sale','売上'],['refund','返金'],['cancel','キャンセル'],...(lines.some(x=>x.kind==='adjust')?[['adjust','前の期の調整']]:[])];
  const debt=x=>x.kind==='bad'||x.kind==='recover',sold=lines.filter(x=>!debt(x)),bad=lines.filter(x=>x.kind==='bad'),back=lines.filter(x=>x.kind==='recover');
  const parts=sold.flatMap(x=>splitFree(x).map(y=>({...x,...y}))),taxedList=parts.filter(x=>!x.free),freeList=parts.filter(x=>x.free);
  const salesGst=sum(sold,x=>x.gst),badGst=sum(bad,x=>x.gst),backGst=sum(back,x=>x.gst),buyGst=sum(buys,x=>x.gst),due=round2(salesGst+badGst+backGst-buyGst),saleGst=round2(salesGst+badGst+backGst);
  const lineCols=[['日付',x=>slash(x.t)],['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['内容',x=>clipText(x.label)],['GST込み',x=>money(x.sum),'is-num'],['GST',x=>money(x.gst),'is-num']];
  const salesTip=(accrual?TIP.gstAccrual():TIP.gstCash)+'\n\n'+TIP.gstCommon(accrual)+(accrual?'\n'+TIP.gstBad:'')+'\n\n'+TIP.gstRule,buyTip=TIP.gstBuy+'\n\n'+TIP.gstRule;
  const buyCols=[['支払日',x=>slash(x.t)],['経費',x=>el('a',{href:expenseHrefOf(x),text:x.no||'事業の経費'})],['種類',x=>clipText(x.kind)],['金額',x=>money(x.sum),'is-num'],['GST',x=>x.noInvoice?el('span',{class:'rough-exp-warn',title:'Tax invoiceがないので差し引けません',text:'！'+money(x.held)}):x.gst?money(x.gst):'—','is-num']];
  const dueName=due<0?'戻るGST':'納めるGST',dueRows=[['売上のGST',money(salesGst)],...(accrual?[['回収不能で減らすGST',money(badGst)],...(back.length?[['回収で増やすGST',money(backGst)]]:[])]:[]),['仕入れのGST',money(-buyGst)],[dueName,el('strong',{text:money(Math.abs(due))})]];
  const dueDrill=()=>roughDialog(dueName,el('div',{class:'rough-rep-drill rough-rep-due'},facts(dueRows)),{width:560,tip:TIP.gstDue});
  const fall=box(dueName,{tip:TIP.gstDue,right:[until()<view.to?el('span',{text:(([,m,d])=>(m+1)+'月'+d+'日')(partsOf(until()))+'までの分'}):null,more('計算を見る',dueDrill)]},el('p',{class:'rx-big',text:money(Math.abs(due))}),
   steps([{label:'売上のGST',value:saleGst,kind:'start',color:TONE.sales,text:money(saleGst)},{label:'仕入れのGST',value:buyGst,kind:'minus',color:TONE.grey,text:money(-buyGst)},{label:dueName,value:due,kind:'end',color:TONE.profit,good:true,text:money(Math.abs(due))}],{height:222}));
  // 仕入れのGST: per kind of expense, then the ones that cannot be claimed yet.
  const byKind=[...new Set(buys.map(x=>x.kind))].map(k=>{const l=buys.filter(x=>x.kind===k);return {k,l,sum:sum(l,x=>x.sum),gst:sum(l,x=>x.gst)};}).sort((a,b)=>(a.k==='前の期の調整')-(b.k==='前の期の調整')||b.gst-a.gst);
  const missing=buys.filter(x=>x.noInvoice),free=buys.filter(x=>!x.gst&&!x.noInvoice&&x.kind!=='前の期の調整'),kindOpen=r=>()=>drill(r.k,buyTip,r.l,buyCols);
  const costs=box('仕入れのGST',{tip:buyTip,right:[more('経費を見る','#/expenses/?rough=1')]},el('p',{class:'rx-big'},button(money(buyGst),()=>drill('仕入れのGST',buyTip,buys,buyCols),{class:'rx-link'})),ranks(byKind.slice(0,5).map(r=>({label:r.k,value:r.gst,text:money(r.gst),side:buyGst>0?Math.round(r.gst/buyGst*100)+'%':'',color:TONE.cost,open:kindOpen(r)})),{empty:'この期間の経費はありません。'}),
   note(missing.length?button('Tax invoiceのない経費 '+missing.length+'件',()=>drill('Tax invoiceのない経費',buyTip,missing,buyCols),{class:'rx-link'}):'Tax invoiceのない経費',missing.length?'差し引けない '+money(sum(missing,x=>x.held)):'なし',missing.length?'is-minus':''),note('GSTが含まれていない経費',free.length?button(free.length+'件',()=>drill('GSTが含まれていない経費',buyTip,free,buyCols),{class:'rx-link'}):'なし'));
  const tabs=tableSwitch('gst',[['sale','売上のGST'],['buy','仕入れのGST']]),sale=view.list.gst==='sale';
  const line=(label,list,cls='',tip=salesTip)=>el('tr',{class:cls},el('td',{},list.length?button(label,()=>drill(label,tip,list,lineCols),{class:'rx-link'}):label),num(list.length+'件'),num(money(sum(list,x=>x.sum))),strong(money(sum(list,x=>x.gst))));
  const tbl=sale?sheet([['区分'],['件数','is-num',140],['GST込み','is-num',200],['GST','is-num',200]],[...kinds.map(([k,l])=>line(l,sold.filter(x=>x.kind===k))),line('売上の計',sold,'is-sum'),line('うちGSTのかかる売上',taxedList),line('うちGSTのかからない売上（明細の「GSTなし」）',freeList,'',salesTip+'\n\n'+TIP.gstFree),...(accrual?[line('回収不能',bad),...(back.length?[line('回収',back)]:[])]:[])])
   :sheet([['経費の種類'],['件数','is-num',140],['金額','is-num',200],['GST','is-num',200]],byKind.map(r=>el('tr',{},el('td',{},button(r.k,kindOpen(r),{class:'rx-link'})),num(r.l.length+'件'),num(money(r.sum)),strong(money(r.gst)))),{empty:'この期間の経費はありません。',foot:byKind.length?el('tr',{},el('td',{text:'仕入れの計'}),num(buys.length+'件'),num(money(sum(buys,x=>x.sum))),num(money(buyGst))):null});
  return [row('is-two',fall,costs),listBox(tabs,{tip:sale?salesTip:buyTip},tbl)];
 }

 // スタッフ: the strip 稼働時間・人件費・遅刻・欠勤・チップ・締め, the one pressed under it. 管理者権限以上 only.
 const hrs=v=>hoursText(v/60),gapText=v=>(v>0?'+':v<0?'−':'')+hoursText(v/60);
 function staffTab(){
  const p=prev(),pn=wasName(),period=view.preset==='all'?'すべて':(t=>t.length>9?'この期間':t)(spanTitle(view.from,view.to)),K=kindRows(view.from,view.to),paid=K.reduce((n,r)=>n+r.paid,0),Kp=p?kindRows(...p).reduce((n,r)=>n+r.paid,0):null,plans=planRows(),plan=plans.reduce((n,r)=>n+r.plan,0);
  const N=profitOf(view.from,view.to),P=p?profitOf(...p):null,tips=tipParts(view.from,view.to),tipRows=tipPeople(tips),tipSum=sum(tipRows,r=>r.sum),left=sum(tipRows,toHand),wasTip=p?periodTips(...p):null,A=soloStaff()?null:attNow(),rate=shareOfSales(N.staff,N.sales);
  const pay=closing||payroll.draw(),said=[...pay.node.querySelectorAll('tbody .rough-bk-dot')].map(x=>x.textContent),work=said.filter(x=>x!=='勤務なし').length,ok=said.filter(x=>x==='承認済み'||x==='支払い済み').length,paidN=said.filter(x=>x==='支払い済み').length;
  const cells=[{k:'hours',label:'稼働時間',period,value:hrs(paid),move:Kp?moveOf(paid,Kp):'',sub:'予定 '+hrs(plan)},{k:'cost',label:'人件費',period,value:money(N.staff),move:moveOf(N.staff,P?.staff),sub:rate==null?'売上なし':'売上の'+rate+'%'},
   ...(A?[{k:'att',label:'遅刻・欠勤',period:spanWord(),value:A.n+'回',move:moveOf(A.n,A.was,'回'),sub:'前 '+A.was+'回'}]:[]),{k:'tips',label:'チップ',period,value:money(tipSum),move:moveOf(tipSum,wasTip),sub:'まだ渡していない '+money(left)},
   {k:'close',label:'締め',value:pay.span.querySelector('.rough-top-range')?.textContent||'',move:'承認 '+ok+'/'+work+'人',sub:'支払い済み '+paidN+'人'}];
  const on=cells.some(c=>c.k===view.kpi.staff)?view.kpi.staff:'hours';
  const inner=on==='cost'?costPart(N):on==='att'?attPart(A):on==='tips'?tipPart(tips,tipRows):on==='close'?[[el('div',{class:'rx-paybar'},pay.tools),pay.node]]:hoursPart(K,plans,N,tipRows);
  return [hero(cells,on,press,inner[0]),...inner.slice(1)];
 }
 const periodTips=(a,b)=>sum(tipPeople(tipParts(a,b)),r=>r.sum);
 // 時間の種類 (Jobber's Timesheets report, by the labels of the timers): the recorded days (勤務開始・勤務終了) in the period up to
 // today, cut by piecesOf into 勤務, 作業 (the time on bookings) and each type. 休憩 is not paid, so not in 合計.
 const KINDS=[['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS];
 function kindRows(from,to){
  const today=staffDay(new Date(NOW)),until=to<today?to:today;
  return STAFF.filter(s=>people().includes(s.name)).map(s=>{const m={};let paid=0,n=0;
   for(const d=new Date(from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const p=punchOf(s.id,staffDay(d));if(!p?.to)continue;n++;paid+=paidMinutes(p);
    for(const x of piecesOf(p)){const t=(+x.to.slice(0,2)*60+ +x.to.slice(3,5))-(+x.from.slice(0,2)*60+ +x.from.slice(3,5));m[x.kind]=(m[x.kind]||0)+t;}}
   return {name:s.name,m,paid,n};}).filter(r=>r.n);
 }
 // 予定と実績 (Deputy's Schedule, timesheet and sales comparison: scheduled hours, actual hours and the variance,
 // https://help.deputy.com/hc/en-au/articles/10776485299983 ; Homebase's Actual vs. Scheduled,
 // https://support.joinhomebase.com/s/article/Timesheet-Columns ): each day up to yesterday (today is not over), the shift as planned (shiftOf, the one 勤怠管理
 // shows; a day of approved leave has none) against 勤務開始〜勤務終了. A shift has no break in it, so both sides are the whole span, break included.
 const yesterday=()=>{const y=new Date(NOW);y.setDate(y.getDate()-1);return staffDay(y);};
 function planRows(){
  const last=yesterday(),until=view.to<last?view.to:last,span=(a,b)=>(+b.slice(0,2)*60+ +b.slice(3,5))-(+a.slice(0,2)*60+ +a.slice(3,5));
  return STAFF.filter(s=>people().includes(s.name)).map(s=>{let plan=0,act=0;
   for(const d=new Date(view.from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const day=staffDay(d),w=shiftOf(s.id,day),p=punchOf(s.id,day);
    if(w?.from&&w.to)plan+=span(w.from,w.to);if(p?.to)act+=span(p.from,p.to);}
   return {name:s.name,plan,act};}).filter(r=>r.plan||r.act);
 }
 // 稼働時間: each person's hours against the shifts, with the days, lates, tips and cost of the same period beside them; or the hours by type.
 function hoursPart(K,plans,N,tipRows){
  const solo=soloStaff(),tabs=tableSwitch('hours',[['staff',solo?'自分':'スタッフ別'],['kinds','時間の種類'],['months','月ごと']]),total=k=>K.reduce((n,r)=>n+(r.m[k]||0),0),sumOf=(l,k)=>l.reduce((n,r)=>n+r[k],0);
  if(view.list.hours==='months')return yearPart({tabs,state:view.year,role,today:staffDay(new Date(NOW)),names:people(),paint});
  if(view.list.hours==='kinds'){
   const HUE=['#5b7083','#12937f','#d6a01d','#d9739e','#e0803a','#7a5cc7'],items=KINDS.map(([k,l],i)=>({label:l,value:total(k),text:hrs(total(k)),color:k==='work'?TONE.sales:k==='break'?TONE.grey:HUE[(i-1)%HUE.length]})).filter(x=>x.value),h=v=>v?hrs(v):'—';
   return [[el('div',{class:'rx-pad rx-tight'},heading(tabs,{tip:TIP.kinds,right:[el('span',{text:'記録した時間 '+hrs(items.reduce((n,x)=>n+x.value,0))})]}),shares(items)),
    sheet([['スタッフ'],...KINDS.map(([,l])=>[l,'is-num',88]),['合計（休憩を除く）','is-num',140]],K.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),clipText(r.name))),...KINDS.map(([k])=>num(h(r.m[k]))),strong(h(r.paid)))),{keep:true,min:180+KINDS.length*88+140,empty:'この期間に勤務の記録はありません。',foot:K.length?el('tr',{},el('td',{text:'合計'}),...KINDS.map(([k])=>num(h(total(k)))),num(h(sumOf(K,'paid')))):null})]];
  }
  const last=yesterday(),T=solo||view.from>last?[]:trendAll(view.from,view.to<last?view.to:last),names=[...new Set([...N.rows.map(r=>r.s.name),...plans.map(r=>r.name),...K.map(r=>r.name)])];
  const rows=names.map(name=>{const w=N.rows.find(r=>r.s.name===name),pl=plans.find(r=>r.name===name)||{plan:0,act:0},k=K.find(r=>r.name===name),t=T.find(x=>x.who===name),tip=tipRows.find(r=>r.who===name);return {name,label:w?formerName(w.s):name,...pl,paid:k?.paid||0,days:w?.w.days||0,late:t?.late||0,off:t?.off||0,tip:tip?.sum||0,cost:w?.cost??null};}).sort((a,b)=>b.act-a.act||b.plan-a.plan),top=Math.max(0,...rows.map(r=>Math.max(r.plan,r.act)));
  const plan=sumOf(rows,'plan'),act=sumOf(rows,'act'),times=n=>n?n+'回':'—',wide=(Date.parse(view.to)-Date.parse(view.from))/DAY>62?16:0;
  return [[el('div',{class:'rx-pad rx-tight'},heading(tabs,{tip:TIP.plan+'\n\n稼働時間：休憩を除いた時間です（今日の分も入ります）。\n遅刻・欠勤：期間のうち昨日までの回数です（欠勤は、当日欠勤と無断欠勤の合計）。',right:[el('span',{text:'昨日まで：予定 '+hrs(plan)+'・実績 '+hrs(act)+'・差 '+gapText(act-plan)}),key([['実績',TONE.sales],['シフトの予定','#4b5661','tick']])]})),
   sheet([['スタッフ'],['実績（開始〜終了）','',182+wide],['予定','is-num',88+wide],['差','is-num',84+wide],['稼働時間','is-num',88+wide],['出勤','is-num',52+wide],...(solo?[]:[['遅刻','is-num',52],['欠勤','is-num',52]]),['チップ','is-num',74],['人件費','is-num',104+wide]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.name),clipText(r.label))),el('td',{},inBar(r.act,top,hrs(r.act),{width:84,mark:r.plan||null})),num(hrs(r.plan)),num(gapText(r.act-r.plan)),strong(r.paid?hrs(r.paid):'—'),num(r.days+'日'),...(solo?[]:[num(times(r.late)),num(times(r.off))]),num(r.tip?money(r.tip):'—'),strong(r.cost==null?'—':money(r.cost)))),
    {keep:true,min:950+6*wide,empty:'この期間にシフトも勤務の記録もありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:hrs(act)}),num(hrs(plan)),num(gapText(act-plan)),num(hrs(sumOf(rows,'paid'))),num(sumOf(rows,'days')+'日'),...(solo?[]:[num(times(sumOf(rows,'late'))),num(times(sumOf(rows,'off')))]),num(money(sum(rows,r=>r.tip))),num(money(N.staff))):null})]];
 }
 const costPart=N=>[[panel(soloStaff()?'自分の人件費':'スタッフ別の人件費',{tip:WAGE_TIP(),right:[more('利益との関係を見る',toTab('labour'))]}),wageTable(N.rows)]];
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
 const ATT_COLS=()=>[['who','スタッフ',t=>t.who,'up'],['offRate','休んだ割合',t=>t.days?trendPct(t.offRate):'—','',118],['days','シフトの日',t=>t.days+'日','',80],['late','遅刻',t=>times(t.late),'',52],['lateMin','遅刻の合計',t=>times(t.lateMin,'分'),'',82],
  ['absent','当日欠勤',t=>times(t.absent),'',70],['noshow','無断欠勤',t=>times(t.noshow),'',70],['punchFix','打刻の修正',t=>times(t.punchFix),'',80],...(submitOn()?[['subLate','提出の遅れ',t=>times(t.subLate),'',80],['subFix','提出後の直し',t=>times(t.subFix),'',92]]:[]),['gap','前との差',gapOf,'',82]];
 const attList=list=>{const {sort,dir}=view.att,k=dir==='asc'?1:-1;return [...list].sort((a,b)=>(sort==='who'?a.who.localeCompare(b.who,'ja'):(a[sort]-b[sort]))*k||b.offRate-a.offRate||a.who.localeCompare(b.who,'ja'));};
 function attCsv(){const A=attNow(),cols=ATT_COLS();return csvOf('勤怠_'+A.a+'_'+A.b+'.csv',[cols.map(c=>c[1]),...attList(A.list).map(t=>cols.map(c=>c[2](t)))]);}
 const ATT_AXES=[['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤'],['punchFix','打刻の修正']];
 function attPart(A){
  const list=A.list,cols=ATT_COLS(),shown=attList(list),byOff=[...list].sort((a,b)=>b.offRate-a.offRate||miss(b)-miss(a)),who=list.find(t=>t.who===view.att.who)||byOff[0],mo=lastMonths(Math.max(6,view.att.months),staffDay(new Date(NOW)));
  // Each corner is the count per shift day against the most among the staff, so people with more shifts are not counted against.
  const rateOf=(t,k)=>t.days?t[k]/t.days:0,top=Object.fromEntries(ATT_AXES.map(([k])=>[k,Math.max(0,...list.map(t=>rateOf(t,k)))])),norm=t=>ATT_AXES.map(([k])=>top[k]?rateOf(t,k)/top[k]:0),avg=ATT_AXES.map((_,i)=>list.length?list.reduce((n,t)=>n+norm(t)[i],0)/list.length:0);
  const months=mo.map(m=>trendAll(m.from,m.to)),sumOf=k=>list.reduce((n,t)=>n+t[k],0),days=sumOf('days'),off=sumOf('off'),most=Math.max(.01,...list.map(t=>t.offRate));
  const chooser=el('select',{'aria-label':'スタッフ'},[...list].sort((a,b)=>a.who.localeCompare(b.who,'ja')).map(t=>el('option',{value:t.who},t.who)));chooser.value=who?.who||'';chooser.addEventListener('change',()=>{view.att.who=chooser.value;paint();});
  const lead=halves(panel('遅刻・欠勤の動き',{tip:'全員の、月ごとの回数です。\nまだ終わっていない月は入れません。\n月は、給与の締め日で区切った「月度」です（「稼働時間」の「月ごと」と同じ数え方）。\n承認した休暇と「病欠」は数えません。',right:[more('月ごとの表を見る',()=>{view.kpi.staff='hours';view.list.hours='months';view.year.kind='late';paint();}),el('span',{text:'全員の休んだ割合 '+(days?trendPct(off/days):'—')})]},trends(mo.map(m=>m.month+'月'),[['late','遅刻',TONE.sales],['absent','当日欠勤',TONE.cost],['noshow','無断欠勤',TONE.profit]].map(([k,label,color])=>({label,color,values:months.map(l=>l.reduce((n,t)=>n+t[k],0))}))),
    note(spanWord()+'（前の同じ期間）',ATT_AXES.slice(0,3).map(([k,label])=>label+' '+sumOf(k)+'回（'+A.old.reduce((n,t)=>n+t[k],0)+'回）').join('・'))),
   panel(chooser,{tip:'4つの角は、シフトの日に対する回数です（シフトの多い人が不利にならないように）。\n角の先は、スタッフの中でいちばん多い人です。\n点線は、全員の平均です。\n\n承認した休暇は数えません。',right:[key([['本人',TONE.sales,'line'],['平均','#a9b3bb','dash']])]},who?diamond(ATT_AXES.map(([k,label])=>({label,text:who[k]+'回'})),norm(who),avg):null));
  const cell=(t,[k,,text])=>k==='who'?el('td',{},el('span',{class:'rx-who'},listFace(t.who),button(t.who,()=>{view.att.who=t.who;paint();},{class:'rx-link',title:t.who+'のひし形を見る'}))):k==='offRate'?el('td',{},t.days?inBar(t.offRate,most,trendPct(t.offRate),{width:52}):'—'):el('td',{class:'is-num'+(k==='noshow'&&t.noshow?' is-minus is-strong':k==='gap'?' is-strong':''),...(k==='gap'&&t.old?{title:ATT_AXES.slice(0,3).map(([x,label])=>label+' '+t.old[x]+'回 → '+t[x]+'回').join('・')}:{})},text(t));
  const foot=el('tr',{},cols.map(([k])=>k==='who'?el('td',{text:'合計'}):k==='offRate'?el('td',{text:days?trendPct(off/days):'—'}):el('td',{class:'is-num',text:k==='gap'?(A.n-A.was>0?'+':A.n-A.was<0?'−':'')+Math.abs(A.n-A.was)+'回':k==='days'?days+'日':times(sumOf(k),k==='lateMin'?'分':'回')})));
  return [lead,listBox('スタッフ別の勤怠',{cls:'rough-rep-attbox',tip:TREND_TIP.replace('この人の','スタッフごとの')+'\n\n前との差：遅刻・当日欠勤・無断欠勤の合計を、前の同じ長さの期間と比べます。\n▲は増えている、▼は減っている。差が1回の時は、たまたまのことがあるため「—」にします。\n数字にカーソルを当てると、遅刻・当日欠勤・無断欠勤ごとの増減が出ます。\n\n列の見出しを押すと、多い順に並べ替えます。名前を押すと、上のひし形がその人になります。',right:[el('span',{text:slash(A.a+'T12:00')+' 〜 '+slash(A.b+'T12:00')})]},
   sheet(cols.map(([k,label,,first,w])=>[sortHead(view.att,k,label,first||'down',['who','offRate'].includes(k)?'':'is-num','.rough-rep-attbox'),'',w]),shown.map(t=>el('tr',{},cols.map(c=>cell(t,c)))),{keep:true,min:submitOn()?966:800,empty:'スタッフがいません。',foot:list.length?foot:null}))];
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
   tip:'スタッフにチップを渡した後に、印を付けます。\nスキマくんからは、お金を渡しません。\n\n・渡すのは、業者が受け取ったチップを分けた額です。\n・本人が受け取ったチップは、本人のものなので入りません。\n\n渡し済みにすると、チップの分け方は変えられません。',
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
  const cols=[['日付',x=>slash(x.t)],['受付番号',x=>noLink(x.b)],['区分',x=>x.kind==='own'?'本人の受け取り':'渡す額'],['受け取り方法',x=>clipText(x.how||'')],['渡した日',x=>x.kind==='own'?'—':x.paid?slash(x.paid.t):'まだ'],['金額',x=>money(x.sum),'is-num']];
  const sorted=[...parts].sort((x,y)=>y.t-x.t),some=(title,ok)=>()=>drill(title,TIP.tips,sorted.filter(ok),[['スタッフ',x=>clipText(x.who)],...cols]);
  const hand=button('渡し済みにする',()=>handTips(rows),{class:'primary'});hand.disabled=!rows.some(r=>toHand(r)>0.004);
  const lead=panel('チップの内訳',{tip:TIP.tips,right:[el('span',{text:N+'件'}),more('すべて見る',some('チップ',()=>true))]},shares([{label:'まだ渡していない',value:round2(company-paid),color:TONE.cost,open:some('まだ渡していないチップ',x=>x.kind!=='own'&&!x.paid)},{label:'渡し済み',value:paid,color:TONE.sales,open:some('渡し済みのチップ',x=>x.kind!=='own'&&!!x.paid)},{label:'本人の受け取り（申告）',value:own,color:TONE.soft,open:some('本人の受け取り（申告）',x=>x.kind==='own')}].map(x=>({...x,text:money(x.value)}))),note('渡す額（業者が受け取ったチップ）',money(company)));
  return [lead,listBox(soloStaff()?'自分のチップ':'スタッフ別のチップ',{tip:TIP.tips,right:[hand]},sheet([['スタッフ'],['合計','',250],['渡す額','is-num',110],['うち渡し済み','is-num',116],['本人の受け取り','is-num',122],['件数','is-num',80]],rows.map(r=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(r.who),button(r.who,()=>drill(r.who+'のチップ',TIP.tips,sorted.filter(x=>x.who===r.who),cols),{class:'rx-link'}))),el('td',{},inBar(r.sum,top,money(r.sum))),num(money(r.company)),num(money(r.paid)),num(money(r.own)),num(r.n+'件'))),
   {empty:'この期間のチップはありません。',foot:rows.length?el('tr',{},el('td',{text:'合計'}),el('td',{text:money(all)}),num(money(company)),num(money(paid)),num(money(own)),num(N+'件')):null}))];
 }
 function paint(){
  if(!TABS().some(([k])=>k===view.tab)){view.tab='sales';usual();}
  if(view.kpi.staff==='att'&&soloStaff())view.kpi.staff='hours';
  closing=view.tab==='staff'&&view.kpi.staff==='close'?payroll.draw():null;
  const old=bar.querySelector('a.rough-rep-csv');if(old)URL.revokeObjectURL(old.href);
  bar.replaceChildren(switchGroup(TABS(),view.tab,v=>{view.tab=v;usual();paint();},'集計の種類'),periodPart(),el('span',{class:'rx-ends'},filterButton(),csv()));
  const lock=view.tab==='gst'?gstLock():null;
  basisSlot.replaceChildren(...(view.tab==='gst'?[partSwitch([['accrual','請求した日で数える'],['cash','受け取った日で数える']],view.basis,v=>{view.basis=v;paint();},'数え方'),infoTip('・請求した日で数える：'+TIP.gstAccrual()+'\n\n・受け取った日で数える：'+TIP.gstCash+'\n\n初めの数え方は、設定の「会社情報」で選んだものです。','数え方の説明'),
   el('span',{class:'rough-rep-lock'},el('span',{text:lock?'申告済み：'+slash(lock.date+'T12:00')+' まで':'申告済みの期：なし'}),role==='company_admin'?button('申告した期を記録',()=>lockDialog(paint),{class:'rough-side'}):null)]:[]));
  body.replaceChildren(...({sales,ads,labour,bills:billsTab,gst,staff:staffTab})[view.tab]());
 }
 node.append(bar,basisSlot,body);usual();paint();
 const events=['rough-ads','rough-expenses','vendor-settings','rough-shifts','rough-staff'],onChange=()=>paint();
 events.forEach(e=>addEventListener(e,onChange));
 return {title:'集計レポート',titleIcon:'chart-bar',node,refresh:onChange,mount(){},dispose(){events.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

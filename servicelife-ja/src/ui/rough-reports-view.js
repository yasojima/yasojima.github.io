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
import {trendCards} from './rough-trend.js';
import {submitOn} from './rough-shift-submit.js';
import {MEANING,SERIES,OTHER,colorAt,fold,donut,legend,hbars,vbars,radar,spark,pair} from './rough-report-charts.js';
import {listFace} from './rough-face.js';
import {payrollPanel} from './rough-payroll.js';
import {switchGroup} from './rough-topbar.js';
import {ymd as staffDay,staffAvatar,punchOf,piecesOf,paidMinutes,PART_KINDS,WORK_KIND,JOB_KIND,shiftOf} from './rough-staff.js';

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
// The comparison under a figure: the value of the period before, and how far it moved.
function versus(now,was,fmt){
 if(was===undefined)return '';
 if(was==null||now==null)return '前の期間 —';
 const d=now-was,arrow=d>0.004?'↑':d<-0.004?'↓':'→',rate=was?Math.round(Math.abs(d)/Math.abs(was)*100)+'%':'';
 return '前の期間 '+fmt(was)+' '+arrow+(d&&rate?rate:'');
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
const opener=(text,open)=>button(text,open,{class:'rough-rep-open'});
// A figure: {label, value, sub (vs(): the period before; or a plain line), open (the bookings behind it), minus, line (D's values)}.
const tile=(label,value,sub,open,more={})=>({label,value,sub,open,...more});
// The comparison of a figure, in parts: {text (as versus), was (the value before), move (↑12%), dir}.
function vs(now,was,fmt){
 const text=versus(now,was,fmt);if(!text)return null;
 if(was==null||now==null)return {text,was:'—',move:'',dir:'flat'};
 const d=now-was;return {text,was:fmt(was),move:text.slice(text.lastIndexOf(' ')+1),dir:d>0.004?'up':d<-0.004?'down':'flat'};
}
const cmpOf=x=>x.sub&&typeof x.sub==='object'?x.sub:null;
const subText=x=>cmpOf(x)?.text||x.sub||'';
const moveCls=x=>'rough-rep-move'+(cmpOf(x)?' is-'+cmpOf(x).dir:'');
const figureTag=(x,cls,kids)=>el(x.open?'button':'div',x.open?{type:'button',class:cls+' is-open',onclick:x.open}:{class:cls},...kids);
// 見比べる案 (CLAUDE.md 5項「叩き台の画面の仕上げ方」; 2026-12-15 本人「何の情報をしっかり見せたいのか」「グラフ…プラス補助役として
// テキストでの数字」): each tab says first the one thing it is for (head), with a chart fitted to the data — the parts of a whole
// as a donut, days and months as columns, a ranking as horizontal bars, one person on several measures as a diamond — and the
// other figures as short sentences beside or under the chart. The same figures and charts, laid out four ways; switched in the
// left menu (集計の見本（確認用）). A: the donut leads, its names and numbers beside it (Xero's and QuickBooks' expense donut).
// B: the big chart on top with the sentence above it (Jobber's Insights, Square's Sales summary). C: the ranking in horizontal
// bars against the period before (Housecall Pro's and Deputy's reports). D: small charts side by side, one per figure
// (QuickBooks' and Xero's dashboard tiles).
const PLANS=[['a','案A（まとめた形）'],['b','案B（大きいグラフ）'],['c','案C（横の棒）'],['d','案D（小さいグラフ）']];
const PLAN_STORE='rough-report-plan';
let plan=(()=>{try{const v=sessionStorage.getItem(PLAN_STORE);if(PLANS.some(([k])=>k===v))return v;}catch{/* none kept */}return 'a';})();
const FIG_TIP='この期間の数字と、前の同じ長さの期間からの動きです。\n項目を押すと、数えた予約が開きます。';
// The comparison in words: 「前の期間 $2,210.00 から 12% 増」.
function moveWords(x){
 const o=cmpOf(x);if(!o)return subText(x)||'';if(o.was==='—')return '前の期間 —';
 const m=o.move.replace(/[↑↓→]/g,'');if(!m&&o.dir!=='flat')return '前の期間 '+o.was;return '前の期間 '+o.was+(o.dir==='up'?' から '+(m||'')+' 増':o.dir==='down'?' から '+(m||'')+' 減':' と同じ');
}
const sayLine=x=>figureTag(x,'rough-say'+(x.minus?' is-minus':''),[el('span',{class:'rough-say-name',text:x.label}),el('strong',{text:x.value}),el('small',{text:moveWords(x)})]);
const sayList=items=>items.length?el('div',{class:'rough-says'},items.map(sayLine)):null;
const headline=(h,big)=>el('div',{class:'rough-head'+(big?' is-big':'')},el('small',{text:h.label}),el('strong',{class:h.minus?'is-minus':'',text:h.value}),el('p',{},moveWords(h),h.say?el('span',{class:'rough-head-say',text:h.say}):null));
// A story: {head (a tile, with say: one more sentence), figs (the other tiles), parts {title, tip, items [{label, value, color,
// text}], center {label, value, minus}, note}, trend {title, tools, tip, node}, compare / ranks {title, tip, tools, items, label}, rest}.
const partsNode=(P,size)=>el('div',{class:'rough-parts'},donut(P.items,P.center,{size}),el('div',{class:'rough-parts-side'},legend(P.items),P.note?el('p',{class:'rough-parts-note',text:P.note}):null));
const barsCard=(B,cls='')=>B?card(B.title,B.tools||null,hbars(B.items,{label:B.label||130}),B.tip,cls):null;
const trendCard=(T,cls='')=>T?card(T.title,T.tools||null,T.node,T.tip,'rough-rep-trend '+cls):null;
const pairOf=(...cards)=>{const list=cards.filter(Boolean);return list.length>1?el('div',{class:'rough-rep-two'},list):list[0]||null;};
function miniCard(x,first){
 const kids=[el('small',{text:x.label}),el('strong',{text:x.value}),el('span',{class:'rough-mini-say',text:moveWords(x)}),first&&x.say?el('span',{class:'rough-mini-say',text:x.say}):null].filter(Boolean);
 if(x.line&&x.line.length>1)kids.push(spark(x.line,x.color||SERIES[0]));else if(x.raw)kids.push(pair(x.raw[0],x.raw[1],{color:x.color||SERIES[0]}));
 return figureTag(x,'dashboard-card rough-mini'+(first?' is-head':'')+(x.minus?' is-minus':''),kids);
}
const KIND_HUES=['#17a088','#d6a01d','#d9739e','#5b7083','#e3803f','#3a76c4'];
function story(S){
 const {head,figs=[],parts,trend,compare,ranks,rest=[]}=S;
 if(plan==='b'){
  const big=trend?el('div',{},trend.tools?el('div',{class:'rough-story-tools'},trend.tools):null,trend.node):compare?hbars(compare.items,{label:compare.label||130}):ranks?hbars(ranks.items,{label:ranks.label||130}):partsNode(parts,220);
  const title=trend?trend.title:compare?compare.title:ranks?ranks.title:parts.title,tip=(trend||compare||ranks||parts).tip;
  return [card(title,null,el('div',{class:'rough-story-b'},headline(head,true),big,sayList(figs)),tip,'rough-story'),
   pairOf(parts&&(trend||compare||ranks)?card(parts.title,null,partsNode(parts,150),parts.tip):null,trend&&compare?barsCard(compare):(trend||compare)&&ranks?barsCard(ranks):null),...rest].filter(Boolean);
 }
 if(plan==='c'){
  const lead=compare||ranks;
  if(!lead)return [card(parts.title,null,el('div',{class:'rough-story-c'},headline(head),partsNode(parts,170),sayList(figs)),parts.tip,'rough-story'),trendCard(trend,'rough-rep-wide'),...rest].filter(Boolean);
  return [card(lead.title,lead.tools||null,el('div',{class:'rough-story-c'},headline(head),hbars(lead.items,{label:lead.label||130})),lead.tip,'rough-story'),
   pairOf(lead===compare&&ranks?barsCard(ranks):parts?card(parts.title,null,partsNode(parts,150),parts.tip):null,el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},'そのほかの数字',infoTip(FIG_TIP,'そのほかの数字の説明'))),sayList(figs))),
   trendCard(trend,'rough-rep-wide'),...(lead===compare&&ranks&&parts?[el('div',{class:'rough-rep-wide'},card(parts.title,null,partsNode(parts,150),parts.tip))]:[]),...rest].filter(Boolean);
 }
 if(plan==='d'){
  const minis=[miniCard(head,true),...figs.map(x=>miniCard(x)),
   parts?el('article',{class:'dashboard-card rough-mini is-chart'},el('small',{text:parts.title}),el('div',{class:'rough-mini-parts'},donut(parts.items,parts.center,{size:104}),legend(parts.items.slice(0,4),{of:parts.items}))):null,
   (ranks||compare)?el('article',{class:'dashboard-card rough-mini is-chart'},el('small',{text:(ranks||compare).title}),hbars((ranks||compare).items.slice(0,5),{label:96})):null];
  return [el('div',{class:'rough-minis'},minis.filter(Boolean)),trendCard(trend,'rough-rep-wide'),...rest].filter(Boolean);
 }
 // A (the one plan, 2026-12-15 本人「それぞれを必要な項目で…縦と横が織り交ざってもいい」): each chart by the shape of its data —
 // days and months as columns, the parts of a whole as a donut, a ranking as horizontal bars, one person on several measures
 // as a diamond — so a tab mixes kinds. On top, the one thing (its number, its sentence and its chart) with a second chart of
 // another kind beside it; then D's small cards for the other figures; then the other charts, two to a row; then the tables.
 const kinds={trend,compare,ranks,parts,extra:S.extra};
 const main=S.main||(trend?'trend':compare?'compare':ranks?'ranks':'parts');
 const side=S.side||['parts','ranks','compare','extra','trend'].find(k=>k!==main&&kinds[k]);
 const titleOf=k=>kinds[k].title,tipOf=k=>kinds[k].tip,toolsOf=k=>kinds[k].tools||null;
 const chartOf=(k,small)=>k==='trend'?trend.node:k==='parts'?partsNode(parts,small?150:170):k==='extra'?S.extra.node:rankNode(kinds[k],small);
 const rankNode=(x,small)=>{const many=x.items.length>8;return el('div',{},hbars(many?x.items.slice(0,8):x.items,{label:x.label||(small?110:130)}),many?el('p',{class:'rough-one-more',text:'多い順に8件まで。ほかは下の表にあります。'}):null);};
 const lead=el('div',{class:'rough-one-lead'+(side?'':' is-one')},card(titleOf(main),toolsOf(main),el('div',{class:'rough-one-main'},headline(head),chartOf(main)),tipOf(main),'rough-story'),
  side?card(titleOf(side),toolsOf(side),chartOf(side,true),tipOf(side),'rough-one-side'):null);
 const others=['trend','compare','ranks','parts','extra'].filter(k=>k!==main&&k!==side&&kinds[k]).map(k=>card(titleOf(k),toolsOf(k),chartOf(k,true),tipOf(k)));
 return [lead,figs.length?el('div',{class:'rough-minis rough-one-minis'},figs.map(x=>miniCard(x))):null,...(others.length?[pairOf(...others)]:[]),...rest].filter(Boolean);
}
const card=(title,tools,content,tip,cls='')=>el('article',{class:'dashboard-card '+cls},el('div',{class:'rough-dash-head'},el('h3',{},title,tip?infoTip(tip,title+'の説明'):null),tools),content);
const facts=pairs=>el('dl',{class:'rough-rep-facts'},pairs.filter(Boolean).map(([k,v])=>[el('dt',{text:k}),el('dd',{},v)]));
// Charts are drawn here with plain boxes (no outside chart library), with the numbers beside them.
// Columns: one bar per day or month; a lighter part on top for booked work not yet finished.
export function columns(points,fmt){
 const pair=points.some(p=>p.prev!=null),max=Math.max(0,...points.map(p=>Math.max(p.value+(p.plan||0),p.prev||0)))||1,every=Math.ceil(points.length/12);
 const height=(v,least)=>'height:'+Math.max(v?least:0,v/max*100)+'%';
 return el('div',{class:'rough-chart-cols'+(pair?' is-pair':''),role:'img','aria-label':points.map(p=>p.label+' '+fmt(p.value)).join('、')},
  points.map((p,i)=>{const now=[p.plan?el('span',{class:'rough-chart-bar is-plan',style:'height:'+Math.max(2,p.plan/max*100)+'%'}):null,el('span',{class:'rough-chart-bar'+(p.plan?' is-under':''),style:height(p.value,2)})];
   return el('div',{class:'rough-chart-col',title:p.label+'：売上 '+fmt(p.value)+(p.plan?'・予定 '+fmt(p.plan):'')+(pair?'・前の期間 '+fmt(p.prev||0):'')},
    ...(pair?[el('span',{class:'rough-chart-pair'},el('span',{class:'rough-chart-bar is-prev',style:height(p.prev||0,2)}),el('span',{class:'rough-chart-stack'},...now))]:now),
    el('small',{text:i%every===0?p.short:''}));}));
}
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
 tips:'お客様から受け取ったチップです（受け取った日で数えます）。\n売上・入金・GSTには入りません。\n業績（売上の順位など）とは別に数えます。\n\n・渡す額：業者が受け取ったチップ（カードなど）を、担当のスタッフに分けた額です。\n・うち渡し済み：そのうち、もう渡した額です。渡した後に「渡し済みにする」で印を付けます。\n・本人の受け取り（申告）：スタッフが直接受け取ったチップ（現金など）で、本人のものです。\n\nこのタブは、管理者権限以上の人だけに出ます。',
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
 roughDialog('メールの見本',el('div',{},el('div',{class:'rough-rep-mailpick'},pick,day),slot),{width:680,tip:TIP.reportMail,quietOnTop:true});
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

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports'});
 const [f0,t0]=rangeOf('month');
 const admin=isAdmin(role);
 // チップ: who took how much, for 管理者権限以上 only (not shown to the others at all).
 // 勤怠: everyone's 勤怠の傾向 side by side, for 管理者権限以上 only, and not for a business of one.
 const TABS=()=>[['sales','概要'],['ads','広告の媒体'],['labour','人件費と利益'],['bills','請求書'],...(admin?[['tips','チップ']]:[]),...(admin?[['hours','勤務時間']]:[]),...(admin&&!soloStaff()?[['attendance','勤怠']]:[]),...(gstIncluded()?[['gst','GST']]:[])];
 const view={preset:'month',from:f0,to:t0,tab:TABS().some(([k])=>k===query.get('tab'))?query.get('tab'):'sales',by:null,src:'tag',basis:gstAsk('basis'),chosen:false,flt:{staff:'',service:''},bill:{on:'t',status:''},att:{months:TREND_SPAN,sort:'offRate',dir:'desc',who:''},job:{sort:'at',dir:'desc'},hours:query.get('view')==='close'?'close':'sum'};
 // 締め: a pay period's hours by person, approved, marked paid and written out (rough-payroll.js), beside 勤務時間's charts.
 const payroll=payrollPanel({me,paint:()=>paint()});let closing=null;
 const basPeriod=()=>{if(view.chosen)return;view.preset=BAS_PRESET[gstAsk('period')];[view.from,view.to]=rangeOf(view.preset);preset.value=view.preset;from.value=view.from;to.value=view.to;};
 const preset=el('select',{'aria-label':'期間'},PRESETS.map(([v,l])=>el('option',{value:v},l)));preset.value=view.preset;
 const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to});
 preset.addEventListener('change',()=>{view.preset=preset.value;view.chosen=true;if(view.preset!=='custom'){[view.from,view.to]=rangeOf(view.preset);from.value=view.from;to.value=view.to;}view.by=null;paint();});
 const typed=()=>{if(!from.value||!to.value)return;view.chosen=true;view.from=from.value;view.to=to.value;view.preset='custom';preset.value='custom';view.by=null;paint();};
 from.addEventListener('change',typed);to.addEventListener('change',typed);
 const tabs=el('div',{class:'rough-top-seg',role:'tablist','aria-label':'集計の種類'}),body=el('div',{class:'rough-rep-body'});
 const csvSlot=el('span'),basisSlot=el('div',{class:'rough-rep-basis'});
 // 勤怠 counts over its own months (直近3か月…): its choice takes the place of the period, as wide, so the tabs stay where they are.
 const attSlot=el('span',{class:'rough-rep-attperiod'});
 const bar=el('div',{class:'filters rough-rep-bar'},el('span',{class:'rough-exp-period'},preset,from,'〜',to),attSlot,tabs,csvSlot);
 const prev=()=>before(view.preset,view.from,view.to);
 function csv(){
  if(view.tab==='gst')return csvLink(gstCsv(view.basis,view.from,view.to));
  if(view.tab==='bills')return csvLink(billsCsv());
  if(view.tab==='sales')return el('a',{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力',href:'#',role:'button',onclick:ev=>{ev.preventDefault();exportDialog();}},icon('file-csv'),' CSV');
  if(view.tab==='hours')return view.hours==='close'?closing.csv:'';
  if(view.tab==='attendance')return csvLink(attCsv());
  if(view.tab==='tips')return csvLink(csvOf('チップ_'+view.from+'_'+view.to+'.csv',[['日付','受付番号','スタッフ','区分','受け取り方法','金額','渡した日'],...tipParts(view.from,view.to).map(x=>[x.day,x.no,x.who,x.kind==='own'?'本人の受け取り（申告）':'渡す額',x.how||'',x.sum.toFixed(2),x.paid?ymd(x.paid.t):''])]));
  return csvLink(salesCsv(view.from,view.to));
 }

 // 書き出し of 概要 (Jobber's Export): the sales by booking, and for the accounting program the invoices and the payments.
 function exportDialog(){
  const files=[['売上（予約ごと）',salesCsv(view.from,view.to)],['請求書（会計ソフト用・Xero）',invoiceCsv(view.from,view.to)],['支払いと返金（会計ソフト用）',paymentCsv(view.from,view.to)]];
  const list=el('div',{class:'rough-rep-exports'},files.map(([label,f])=>el('div',{class:'rough-rep-export'},el('span',{text:label}),documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),URL.createObjectURL(f.blob)))));
  roughDialog('CSVを出力',el('div',{},el('p',{class:'rough-rep-count',text:coverText(view.from,view.to)}),list),{width:640,tip:TIP.exportAll});
 }
 // 絞り込み (1-11, Jobber's and Housecall Pro's report filters): one person (a team's booking counts for each member) or one
 // service. 概要 and 請求書 count only those bookings; the other tabs count the whole business.
 const filterSlot=el('div',{class:'rough-rep-filter'});
 function filters(){
  if(!['sales','bills'].includes(view.tab))return [];
  const all=sampleBookings();
  const pick=(label,list,key)=>{const s=el('select',{'aria-label':label},el('option',{value:''},'すべて'),...list.map(v=>el('option',{value:v},v)));s.value=view.flt[key];
   s.addEventListener('change',()=>{view.flt[key]=s.value;paint();});return el('label',{class:'rough-rep-ask'},label,s);};
  const out=[...(soloStaff()?[]:[pick('スタッフ',[...new Set(all.flatMap(crew))].sort(),'staff')]),pick('サービス',[...new Set(all.map(b=>b.service))].sort(),'service')];
  if(view.tab==='bills'){
   const on=el('select',{'aria-label':'日付の種類'},[['t','発行日'],['due','期日'],['paidAt','支払われた日']].map(([v,l])=>el('option',{value:v},l)));on.value=view.bill.on;
   on.addEventListener('change',()=>{view.bill.on=on.value;paint();});
   const st=el('select',{'aria-label':'状態'},el('option',{value:''},'すべて'),...Object.entries(INV_STATUS).map(([v,l])=>el('option',{value:v},l)));st.value=view.bill.status;
   st.addEventListener('change',()=>{view.bill.status=st.value;paint();});
   out.unshift(el('label',{class:'rough-rep-ask'},'期間で見る日',on),el('label',{class:'rough-rep-ask'},'状態',st));
   out.push(button([icon('columns'),' 列'],columnsDialog,{class:'rough-side rough-rep-cols'}));
  }
  return out;
 }
 // 請求書 (1-8): one row per bill, by the day chosen (発行日・期日・支払われた日) in the period, as Jobber's Invoices report.
 const billList=()=>{const keep=new Set(pool(view.flt));return invoiceRows().filter(x=>keep.has(x.b)&&(!view.bill.status||x.status===view.bill.status)&&inRange(x[view.bill.on],view.from,view.to)).sort((x,y)=>y.t-x.t);};
 const BILL_COLS=[['no','請求書番号',x=>x.no],['booking','受付番号',x=>noLink(x.b),x=>x.b.no],['t','発行日',x=>slash(x.t)],['due','期日',x=>x.due?slash(x.due):'—'],
  ['late','期日から',x=>x.status==='late'?Math.round((dayNo(NOW)-dayNo(x.due))/DAY)+'日':'—','is-num'],['status','状態',x=>el('span',{class:x.status==='late'?'rough-dash-over':'',text:INV_STATUS[x.status]}),x=>INV_STATUS[x.status]],
  ['total','合計',x=>x.kind==='void'&&!x.total?'—':money(x.total),'is-num',x=>x.total.toFixed(2)],['balance','残り',x=>money(x.balance),'is-num',x=>x.balance.toFixed(2)],
  ['paidAt','支払われた日',x=>x.paidAt?slash(x.paidAt):'—'],['days','入金までの日数',x=>x.days==null?'—':x.days+'日','is-num',x=>x.days??''],['name','お客様',x=>clipText(x.b.name),x=>x.b.name]];
 // 列 (Jobber's Columns, Housecall Pro's saved reports): the columns chosen are kept for the business (here, this tab).
 const COL_STORE='rough-report-bill-cols';
 let shown=(()=>{try{const k=JSON.parse(sessionStorage.getItem(COL_STORE)||'null');if(Array.isArray(k))return k;}catch{/* none kept */}return BILL_COLS.map(c=>c[0]).filter(k=>!['late','paidAt','days'].includes(k));})();
 // Each column has its fixed width (rough-rep-w-<key>), the name taking the rest, so the columns chosen keep their places.
 const colOf=c=>({key:c[0],head:c[1],cell:c[2],cls:(typeof c[3]==='string'?c[3]+' ':'')+'rough-rep-w-'+c[0],text:typeof c[3]==='function'?c[3]:c[4]||(x=>{const v=c[2](x);return typeof v==='string'?v:v?.textContent??'';})});
 function columnsDialog(){
  const boxes=BILL_COLS.map(c=>{const x=el('input',{type:'checkbox',value:c[0]});x.checked=c[0]==='no'||shown.includes(c[0]);if(c[0]==='no')x.disabled=true;return el('label',{class:'rough-check'},x,c[1]);});
  const f=field('表に出す列',el('div',{class:'rough-rep-sendlist'},boxes),600,null,'表とCSVに出す列を選びます。\n請求書番号は、いつも出します。\n選んだ列は、保存すると次に開いた時も同じです。');
  roughDialog('列',el('div',{class:'rough-form'},f),{width:440,saveLabel:'保存',onSave(){
   const next=['no',...boxes.map(b=>b.querySelector('input')).filter(x=>x.checked&&x.value!=='no').map(x=>x.value)];
   if(next.join()===shown.join()){f.setError('変更がありません。');return '入力を確認してください。';}
   shown=next;try{sessionStorage.setItem(COL_STORE,JSON.stringify(shown));}catch{/* kept until reload */}paint();toast('列を保存しました');}});
 }
 const billCols=()=>BILL_COLS.filter(c=>c[0]==='no'||shown.includes(c[0])).map(colOf);
 function billsCsv(){const cols=billCols();return csvOf('請求書_'+view.from+'_'+view.to+'.csv',[cols.map(c=>c.head),...billList().map(x=>cols.map(c=>c.text(x)))]);}
 function billsTab(){
  const list=billList(),p=prev(),keep=new Set(pool(view.flt)),all=invoiceRows().filter(x=>keep.has(x.b));
  const issued=all.filter(x=>x.kind!=='void'&&inRange(x.t,view.from,view.to)),was=p?all.filter(x=>x.kind!=='void'&&inRange(x.t,...p)):null;
  const avg=l=>l.length?round2(sum(l,x=>x.total)/l.length):null,late=all.filter(x=>x.status==='late'),D=payDaysOf(view.from,view.to),Dp=p?payDaysOf(...p):null;
  const cols=billCols();
  const tiles=[
   tile('発行',issued.length+'件・'+money(sum(issued,x=>x.total)),was?vs(issued.length,was.length,n=>n+'件'):'',null),
   tile('平均の請求額',avg(issued)==null?'—':money(avg(issued)),was?vs(avg(issued),avg(was),money):'',null),
   tile('入金までの日数',D.days==null?'—':'平均 '+D.days+'日',Dp?vs(D.days,Dp.days,v=>v+'日'):'',null),
   tile('期日切れ',late.length+'件・'+money(sum(late,x=>x.balance)),'今日の時点',late.length?()=>drill('期日切れ',TIP.bills,late,cols.map(c=>[c.head,c.cell,c.cls])):null)];
  const tbl=card('請求書の一覧',null,table(cols.map(c=>[c.head,c.cls]),list.map(x=>el('tr',{},cols.map(c=>el('td',{class:c.cls},c.cell(x))))),'この期間の請求書はありません。'),TIP.bills+'\n\n'+TIP.payDays,'rough-rep-wide rough-rep-bills');
  // The chart of the bills shown: how many (and how much) in each state.
  // The one thing: how much the bills sent still ask for now, and how much of it is past its due day.
  const STATE_TONE={awaiting:SERIES[0],late:SERIES[1],paid:SERIES[2],bad:SERIES[4],void:OTHER};
  const stateTip='下の一覧に出ている請求書（期間・絞り込み・状態）を、状態ごとに分けます（合計の金額）。\n\n'+TIP.bills;
  const st=Object.entries(INV_STATUS).map(([k,l])=>{const x=list.filter(r=>r.status===k);return {label:l,value:sum(x,r=>r.total),n:x.length,color:STATE_TONE[k]};}).filter(x=>x.n);
  const open=all.filter(x=>x.status==='late'||x.status==='awaiting'),lateNow=sum(late,x=>x.balance);
  const head=tile('未払いの請求書',money(sum(open,x=>x.balance)),'今日の時点・'+open.length+'件',null,{say:'うち期日切れ '+late.length+'件・'+money(lateNow)+'。'});
  const parts={title:'請求書の状態',tip:stateTip,items:st.map(x=>({...x,text:money(x.value)})),center:{label:'合計',value:money(sum(list,x=>x.total))}};
  const ranks={title:'請求書の状態（件数）',tip:stateTip,items:st.map(x=>({label:x.label,value:x.n,color:x.color,text:x.n+'件・'+money(x.value)}))};
  const ageOf=x=>x.status==='late'?Math.round((dayNo(NOW)-dayNo(x.due))/DAY):0;
  const ages=[['期日の前',x=>ageOf(x)<=0],['1〜30日',x=>ageOf(x)>0&&ageOf(x)<=30],['31〜60日',x=>ageOf(x)>30&&ageOf(x)<=60],['61日以上',x=>ageOf(x)>60]].map(([label,ok])=>{const l=open.filter(ok);return {label,value:sum(l,x=>x.balance),color:MEANING.売上,text:money(sum(l,x=>x.balance))+'・'+l.length+'件'};});
  const extra={title:'未払いの請求書（期日からの日数）',tip:'今日の時点で払われていない請求書の残りを、期日から何日たったかで分けます。\n\n'+TIP.bills,node:vbars(ages)};
  return [...story({head,figs:tiles,parts,ranks:plan==='a'?null:ranks,extra,main:'parts',side:'extra'}),tbl];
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
    if(!await confirmPopup('渡し済みの確認',[(go.length===1?go[0].who:go[0].who+'ほか'+(go.length-1)+'人')+'の、チップ '+money(sum(go,toHand))+' を渡し済みにします。','チップの分け方は、この後は変えられません。','元に戻すことはできません。']))return false;
    bookings.payTips(go.map(r=>r.who),view.from,view.to,me,NOW);paint();toast(go.length+'人のチップを渡し済みにしました');}});
 }
 // チップ (Square's tips by team member, with cash tips the person declares apart): per person 渡す額 (the business took
 // it and hands it on; how much is handed already), 本人の受け取り (申告), the total and the number of tips. Apart from
 // 売上 and GST, and from the work rankings (業績).
 function tipsTab(){
  const parts=tipParts(view.from,view.to),rows=tipPeople(parts),p=prev(),was=p?periodNumbers(...p):null,N=periodNumbers(view.from,view.to);
  const company=sum(rows,r=>r.company),own=sum(rows,r=>r.own),paid=sum(rows,r=>r.paid);
  const cols=[['日付',x=>slash(x.t)],['受付番号',x=>noLink(x.b)],['区分',x=>x.kind==='own'?'本人の受け取り':'渡す額'],['受け取り方法',x=>clipText(x.how||'')],['渡した日',x=>x.kind==='own'?'—':x.paid?slash(x.paid.t):'まだ'],['金額',x=>money(x.sum),'is-num']];
  const mine=who=>parts.filter(x=>x.who===who).sort((x,y)=>y.t-x.t);
  const tiles=[
   tile('チップの合計',money(N.tipSum),vs(N.tipSum,was?.tipSum,money),parts.length?()=>drill('チップ',TIP.tips,[...parts].sort((x,y)=>y.t-x.t),[['スタッフ',x=>clipText(x.who)],...cols]):null),
   tile('渡す額',money(company),'うち渡し済み '+money(paid),null),
   tile('本人の受け取り（申告）',money(own),'\u00a0',null),
   tile('件数',N.tipN+'件',vs(N.tipN,was?.tipN,n=>n+'件'),null)];
  const hand=button('渡し済みにする',()=>handTips(rows),{class:'primary rough-rep-handbtn'});hand.disabled=!rows.some(r=>toHand(r)>0.004);
  const tableCard=card(soloStaff()?'自分のチップの一覧':'スタッフ別のチップの一覧',hand,table([['スタッフ'],['渡す額','is-num'],['うち渡し済み','is-num'],['本人の受け取り','is-num'],['合計','is-num'],['件数','is-num']],
   rows.map(r=>el('tr',{},el('td',{},opener(r.who,()=>drill(r.who+'のチップ',TIP.tips,mine(r.who),cols))),num(money(r.company)),num(money(r.paid)),num(money(r.own)),num(money(r.sum)),num(r.n+'件'))),'この期間のチップはありません。'),TIP.tips,'rough-rep-wide');
  const tipParts0={title:'チップの内訳',tip:TIP.tips,items:[['渡し済み',paid,SERIES[2]],['まだ渡していない',round2(company-paid),SERIES[1]],['本人の受け取り（申告）',own,SERIES[0]]].map(([label,value,color])=>({label,value,color,text:money(value)})),center:{label:'チップの合計',value:money(N.tipSum)}};
  const ranks={title:soloStaff()?'自分のチップ':'スタッフ別のチップ',tip:TIP.tips,items:rows.map(r=>({label:r.who,value:r.sum,color:MEANING.チップ,text:r.n+'件・'+money(r.sum)}))};
  tiles[0].say='お客様からのチップの合計です（売上には入りません）。';
  return [...story({head:tiles[0],figs:tiles.slice(1),parts:tipParts0,ranks}),tableCard];
 }
 // 概要: the figures of money (売上・入金・平均単価・未収金) and of work (お客様・予約・成約・リピート), then
 // the charts and tables behind them.
 function sales(){
  const F=figures(view.from,view.to,view.flt),p=prev(),P=p?figures(...p,view.flt):{};
  const was=k=>p?P[k]:undefined,saleHead=gstIncluded()?'売上（GST抜き）':'売上';
  const doneCols=[...BK,['作業日',b=>slash(b.at)],['サービス',b=>clipText(b.service)],['確定金額',b=>money(amount(b)),'is-num'],['返金',b=>b.refunded?money(b.refunded):'—','is-num'],[saleHead,b=>money(earned(b)),'is-num']];
  // 売上 = the work finished and what cancellations kept, one row each.
  const saleRows=[...F.done.map(b=>({b,t:Date.parse(b.at),what:'作業終了',total:amount(b),back:b.refunded||0,sum:earned(b)})),...F.fees.map(b=>({b,t:keptAt(b),what:'キャンセル料',total:keptOf(b),back:0,sum:keptNet(b)}))].sort((x,y)=>x.t-y.t);
  const saleCols=[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['内容',x=>x.what],['金額',x=>money(x.total),'is-num'],['返金',x=>x.back?money(x.back):'—','is-num'],[saleHead,x=>money(x.sum),'is-num']];
  const owedList=F.all.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)),owedTotal=sum(owedList,owed);
  const by=view.by||((Date.parse(view.to)-Date.parse(view.from))/DAY>62?'month':'day');
  const S=slotsOf(view.from,view.to,by,view.flt),line=k=>S.map(s=>s[k]);
  const tiles=[
   tile('売上',money(F.sales),vs(F.sales,was('sales'),money),()=>drill('売上',TIP.sales(),saleRows,saleCols),{line:line('sum')}),
   tile('入金',money(F.collected),vs(F.collected,was('collected'),money),()=>drill('入金',TIP.collected,F.pays,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num']]),{line:line('collected')}),
   tile('平均単価',F.avg==null?'—':money(F.avg),vs(F.avg,was('avg'),money),()=>drill('平均単価',TIP.avg+'\n\n'+TIP.sales(),F.done,doneCols)),
   tile('未収金',money(owedTotal),new Set(owedList.map(b=>b.id)).size+'人のお客様（今日の時点）',()=>drill('未収金',TIP.owed,owedList,[...BK,['期日',b=>{const d=dueOf(b);return d==null?'—':slash(d);}],['期日から',b=>lateText(b),'is-num'],['未収金',b=>money(owed(b)),'is-num']])),
   tile('新しいお客様',F.leads.length+'人',vs(F.leads.length,was('leads')?.length,n=>n+'人'),()=>drill('新しいお客様',TIP.leads,F.leads,[...BK,['受付日',b=>slash(b.got)],['予約',b=>bookedAt(b)?'確定':'まだ']]),{line:line('leads')}),
   tile('新しい予約',F.booked.length+'件',vs(F.booked.length,was('booked')?.length,n=>n+'件'),()=>drill('新しい予約',TIP.booked,F.booked,[...BK,['確定した日',b=>slash(bookedAt(b))],['予約日時',b=>b.at?slash(b.at):'—'],['金額',b=>money(amount(b)),'is-num']]),{line:line('booked')}),
   tile('受付の成約率',pctText(F.askRate),vs(F.askRate,was('askRate'),pctText),()=>drill('受付の成約率',TIP.askRate,F.asked,[...BK,['受付日',b=>slash(b.got)],['見積書',b=>quoteSent(b)?'送った':'—'],['予約',b=>bookedAt(b)?'確定':'—']])),
   tile('リピートの割合',pctText(F.backRate),vs(F.backRate,was('backRate'),pctText),()=>drill('リピートの割合',TIP.backRate,F.done,[...BK,['作業日',b=>slash(b.at)],['前の利用',b=>F.back.includes(b)?'あり':'なし']]))];

  // 売上の推移: finished work by day or month, with booked work not yet finished on top; 案B puts the period before beside it
  // (Jobber's Revenue chart against the year before).
  const Sp=p?slotsOf(...p,by,view.flt):null;
  const points=S.map((s,i)=>({label:s.label,short:s.short,value:s.sum,plan:s.plan,prev:Sp?Sp[i]?.sum??0:null}));
  const byTabs=el('div',{class:'rough-top-seg',role:'tablist','aria-label':'まとめ方'},[['day','日別'],['month','月別']].map(([v,l])=>button(l,()=>{view.by=v;paint();},{class:'rough-top-segbtn'+(v===by?' is-on':''),role:'tab','aria-selected':String(v===by)})));
  const trendTip='売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）と、キャンセルした予約が残したお金（取り消した日）。\n予定：予約が確定して、まだ作業終了していない予約の金額（予約日時で数えます）。'+(Sp?'\n前の期間の売上：1つ前の同じ長さの期間の売上を、同じ順番の日（月）に並べます。':'')+(gstIncluded()?'\n\nどちらもGST抜きの金額です。':'');
  const trend=card(by==='day'?'日別の売上':'月別の売上',byTabs,el('div',{},
   el('div',{class:'rough-rep-legend'},el('span',{class:'is-done',text:'売上（作業終了）'}),el('span',{class:'is-plan',text:'予定（確定して作業前）'}),Sp?el('span',{class:'is-prev',text:'前の期間の売上'}):null),
   columns(points,money)),
   '売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）と、キャンセルした予約が残したお金（取り消した日）。\n予定：予約が確定して、まだ作業終了していない予約の金額（予約日時で数えます）。'+(Sp?'\n前の期間の売上：1つ前の同じ長さの期間の売上を、同じ順番の日（月）に並べます。':'')+(gstIncluded()?'\n\nどちらもGST抜きの金額です。':''),'rough-rep-trend');
  // The numbers under the chart, a line a day (month), to follow how the period went.
  const dayTable=card(by==='day'?'日別の数字':'月別の数字',null,el('div',{class:'rough-rep-scroll'},table([['日付'],['作業終了','is-num'],[saleHead,'is-num'],['予定','is-num'],['入金','is-num'],['新しい予約','is-num']],
   S.filter(s=>s.n||s.sum||s.plan||s.collected||s.booked).map(s=>el('tr',{},el('td',{text:s.label}),num(s.n+'件'),num(money(s.sum)),num(s.plan?money(s.plan):'—'),num(s.collected?money(s.collected):'—'),num(s.booked?s.booked+'件':'—'))),'この期間の売上と予定はありません。')),
   '1行が'+(by==='day'?'1日':'1か月')+'です。\n売上・予定：上のグラフと同じ数え方です。\n入金：受け取った日で数えます（返金は引きます）。\n新しい予約：予約が確定した日で数えます。','rough-rep-wide');

  // 入金（支払方法別）: the money in, and each method's share of it.
  const gross=sum(F.pays.filter(x=>x.sum>0),x=>x.sum);
  const methods=[...new Set(F.pays.map(x=>x.how))].map(how=>{const l=F.pays.filter(x=>x.how===how);return {label:how,value:sum(l,x=>x.sum),n:l.length};}).sort((a,b)=>b.value-a.value);
  const feeList=F.pays.filter(x=>x.fee>0.004);
  const payCard=card('入金（支払方法別）',null,el('div',{},el('p',{class:'rough-rep-big',text:money(F.collected)}),bars(methods,x=>x.n+'件・'+money(x.value)+(x.value>0&&gross?'（'+pct(x.value,gross)+'%）':'')),
   facts([['決済の手数料',feeList.length?opener(money(F.fee)+'（'+feeList.length+'件）',()=>drill('決済の手数料',TIP.fees,feeList,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num'],['手数料',x=>money(x.fee),'is-num']])):money(0)]])),
   '期間に受け取ったお金を、支払方法ごとに分けます（受け取った日で数えます）。\n割合は、返金を引く前の受け取った金額に対するものです。\n\n'+TIP.fees);
  const outs=payoutRows(view.from,view.to);
  const payoutCard=card('決済会社からの入金',null,table([['入金日'],['状態'],['件数','is-num'],['総額','is-num'],['手数料','is-num'],['入金額','is-num']],
   outs.map(r=>el('tr',{},el('td',{},opener(r.day?slash(r.day+'T12:00'):'—',()=>drill('入金 '+r.id,TIP.payouts,r.list,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['受け取った日',x=>slash(x.p.t)],['支払方法',x=>clipText(x.p.how)],['総額',x=>money(x.p.sum),'is-num'],['手数料',x=>money(feeOf(x.p)),'is-num']]))),el('td',{text:r.status==='paid'?'入金済み':'入金予定'}),num(r.n+'件'),num(money(r.gross)),num(money(r.fee)),num(money(r.net)))),
   '決済会社からの入金はまだありません。'),TIP.payouts,'rough-rep-wide');
  // 未収金の経過日数
  // Housecall Pro's buckets (before due, 1–30, 31–60 days past due), then ServiceTitan's 61–90 and over 90. Every 未収金 is on a bill, so it has a due date.
  // 61〜90日 and 91日以上 as ServiceTitan and Simpro (1-12): the debts near GST's 12 months stand apart.
  const buckets=[['期日の前',b=>lateOf(b)<=0],['1〜30日',b=>lateOf(b)>0&&lateOf(b)<=30],['31〜60日',b=>lateOf(b)>30&&lateOf(b)<=60],['61〜90日',b=>lateOf(b)>60&&lateOf(b)<=90],['91日以上',b=>lateOf(b)>90]].map(([label,ok])=>{const l=owedList.filter(ok);return {label,value:sum(l,owed),n:l.length};});
  // 回収不能 (Jobber's Bad debt report: every invoice in bad debt status).
  const badList=F.all.filter(b=>b.bad).sort((x,y)=>y.bad.t-x.bad.t),badTotal=sum(badList,b=>b.bad.sum);
  const badLine=badList.length?opener(money(badTotal)+'（'+badList.length+'件）',()=>drill('回収不能',TIP.bad,badList,[...BK,['閉じた日',b=>slash(b.bad.t)],['確定金額',b=>money(amount(b)),'is-num'],['受け取り済み',b=>money(round2(taken(b))),'is-num'],['回収不能',b=>money(b.bad.sum),'is-num']])):money(0);
  // 見込みの入金 (1-10, Jobber's Projected income: unpaid invoices by when they fall due): the bills not due yet.
  const ahead=owedList.filter(b=>lateOf(b)<=0),soonBy=([a,z])=>ahead.filter(b=>-lateOf(b)>=a&&-lateOf(b)<=z);
  const projected=[['7日以内',[0,7]],['8〜30日',[8,30]],['31日以上',[31,1e9]]].map(([l,r])=>{const x=soonBy(r);return ['見込みの入金（期日まで'+l+'）',money(sum(x,owed))+'（'+x.length+'件）'];});
  const D=payDaysOf(view.from,view.to),Dp=p?payDaysOf(...p):null;
  const ageCard=card('未収金の経過日数',null,el('div',{},bars(buckets,x=>x.n+'件・'+money(x.value)),
   facts([...projected,['入金までの日数',D.days==null?'—':'平均 '+D.days+'日（'+D.n+'件）'+(Dp&&Dp.days!=null?'・'+versus(D.days,Dp.days,v=>v+'日'):'')]]),
   owedList.length?el('div',{class:'rough-rep-top'},el('h4',{class:'rough-rep-sub',text:'未収金の多いお客様'}),owedList.slice(0,3).map(b=>el('div',{class:'rough-rep-topline'},noLink(b),clipText(b.name),el('span',{class:'rough-rep-topnum',text:money(owed(b))})))):null,
   facts([['回収不能',badLine]])),
   TIP.owed+'\n\n'+TIP.projected+'\n\n'+TIP.payDays+'\n\n'+TIP.bad);

  // 受付から予約まで: the new customers, those sent a quote, and those with a fixed booking.
  const ids=F.leads.map(b=>b.id),mine=id=>F.all.filter(b=>b.id===id);
  const withQuote=ids.filter(id=>mine(id).some(b=>quoteSent(b)!=null)),withJob=ids.filter(id=>mine(id).some(b=>bookedAt(b)!=null));
  const steps=[['新しいお客様',ids.length],...(quoteOn()?[['見積書を送った',withQuote.length]]:[]),['予約が確定した',withJob.length]].map(([label,value])=>({label,value}));
  const turned=F.all.filter(b=>b.flag==='new'&&!laterVisit(b)&&inRange(bookedAt(b),view.from,view.to));
  const waitDays=turned.length?Math.round(turned.reduce((n,b)=>n+(bookedAt(b)-b.got)/DAY,0)/turned.length):null;
  const funnel=card('受付から予約まで',null,el('div',{},bars(steps,x=>x.value+'人'+(ids.length?'（'+pct(x.value,ids.length)+'%）':'')),
   facts([quoteOn()?['見積もりの成約率',pctText(F.quoteRate)+'（送った '+F.sentQ.length+'件・確定 '+F.wonQ.length+'件）']:null,['予約が確定するまで',waitDays==null?'—':'平均 '+waitDays+'日（'+turned.length+'人）']])),
   '新しいお客様（期間に受付した初めてのお客様）のうち、'+(quoteOn()?'見積書を送った人と、':'')+'予約が確定した人です。'+(quoteOn()?'\n見積もりの成約率＝期間に予約が確定した見積書÷期間に送った見積書（別々に数えるので、100%を超えることがあります）。':'')+'\n予約が確定するまで＝期間に予約が確定した新しいお客様の、受付から確定までの日数の平均。');
  // フラグ別の売上 (本人の要件).
  const flagCard=card('フラグ別の売上',null,bars([...new Set(F.done.map(b=>b.flag))].map(f=>{const l=F.done.filter(b=>b.flag===f);return {label:flagName(f)||'なし',value:sum(l,earned),n:l.length};}).sort((a,b)=>b.value-a.value),x=>x.n+'件・'+money(x.value)),'作業終了した予約の売上を、予約のフラグごとに分けます。');
  // 1回だけと定期 (only for a vendor that takes 定期).
  let recCard=null;
  if(recurringOn()){
   const visits=F.all.filter(b=>b.at&&inRange(b.at,view.from,view.to)&&b.status!=='cancelled'&&(isDone(b)||bookedAt(b)!=null));
   const kinds=[['1回だけ',visits.filter(b=>!b.series)],['定期',visits.filter(b=>b.series)]].map(([label,l])=>({label,value:sum(l,priceOf),n:l.length}));
   const [ny,nm]=partsOf(ymd(NOW)),lm=[at(ny,nm-1,1),at(ny,nm,0)],pm=[at(ny,nm-2,1),at(ny,nm-1,0)];
   const recDone=([a,b])=>sum(F.all.filter(x=>x.series&&isDone(x)&&inRange(x.at,a,b)),earned);
   recCard=card('1回だけと定期',null,el('div',{},bars(kinds,x=>x.n+'件・'+money(x.value)),facts([['先月の定期の売上',money(recDone(lm))+'（前の月 '+money(recDone(pm))+'）']])),
    '期間に予約日時がある予約（確定・作業終了）を、1回だけと定期に分けます（件数と金額）。\n先月の定期の売上＝先月に作業終了した定期の売上（期間によらず、先月と前の月）。');
  }

  const staffRows=staffShares(F.done);
  const staffCard=card(soloStaff()?'自分の売上':'スタッフ別の売上',null,table([['スタッフ'],['作業終了','is-num'],['売上','is-num'],['平均単価','is-num']],
   staffRows.map(r=>el('tr',{},el('td',{},opener(r.name,()=>drill(r.name+'の作業終了','チームの予約は、メンバーで同じ割合に分けて数えます（2人なら半分ずつ）。',r.list,[...BK,['作業日',b=>slash(b.at)],['割り当て',b=>clipText(b.staff)],['売上',b=>money(earned(b)),'is-num'],['この人の分',b=>money(round2(earned(b)/crew(b).length)),'is-num']]))),num(count(r.n)),num(money(r.sum)),num(r.n?money(round2(r.sum/r.n)):'—'))),
   'この期間に作業終了した予約はありません。'),'作業終了した予約の売上を、割り当てたスタッフごとに数えます（作業日で数えます）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件と売上の半分ずつ）。\n平均単価＝売上÷作業終了。','rough-rep-wide');

  // サービス別: booked, finished and (with quotes) quoted, per service.
  const services=[...new Set([...F.booked,...F.done,...F.sentQ].map(b=>b.service))];
  const svcRows=services.map(s=>{const bk=F.booked.filter(b=>b.service===s),dn=F.done.filter(b=>b.service===s),q=F.sentQ.filter(b=>b.service===s);return {s,bk,dn,q,sales:sum(dn,earned)};}).sort((a,b)=>b.sales-a.sales||b.bk.length-a.bk.length);
  const svcHeads=[['サービス'],['予約','is-num'],['予約の金額','is-num'],['作業終了','is-num'],['売上','is-num'],...(quoteOn()?[['見積書','is-num'],['見積書の金額','is-num']]:[])];
  const svcCard=card('サービス別の予約と売上',null,table(svcHeads,svcRows.map(r=>el('tr',{},el('td',{},opener(r.s,()=>drill(r.s,'このサービスの、期間に確定した予約と作業終了した予約です。',[...new Set([...r.bk,...r.dn])],[...BK,['予約日時',b=>b.at?slash(b.at):'—'],['作業終了',b=>r.dn.includes(b)?'済み':'—'],['金額',b=>money(priceOf(b)),'is-num']]))),
    num(r.bk.length+'件'),num(money(sum(r.bk,priceOf))),num(r.dn.length+'件'),num(money(r.sales)),...(quoteOn()?[num(r.q.length+'件'),num(money(sum(r.q,b=>exOf(b.quote,gstShare(b)))))]:[]))),'この期間の予約はありません。'),
   '予約：期間に予約が確定した数と金額。\n作業終了・売上：期間に作業終了した数と売上（キャンセル料は入りません）。'+(quoteOn()?'\n見積書：期間に送った見積書の数と金額。':'')+(gstIncluded()?'\n\n金額は、どれもGST抜きです。':''),'rough-rep-wide');

  // The one thing 概要 is for: this period's 売上 against the period before. Its parts by service (a cancellation's fee as its own
  // part), each service in the same colour in the donut and the bars.
  const svcSales=list=>{const m=new Map();for(const b of list)m.set(b.service,round2((m.get(b.service)||0)+earned(b)));return m;};
  const nowSvc=svcSales(F.done),wasSvc=p?svcSales(P.done):new Map();
  const partItems=fold([...[...nowSvc].map(([label,value])=>({label,value})),...(F.feeSales>0.004?[{label:'キャンセル料',value:F.feeSales}]:[])]);
  const tone=new Map(partItems.map((x,i)=>[x.label,x.color||colorAt(i)]));
  const parts={title:'売上の内訳（サービス別）',tip:'この期間の売上を、サービスごとに分けます。\n売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）と、キャンセルした予約が残したお金です。\n7つ目からは「その他」にまとめます。'+(gstIncluded()?'\n\nGST抜きの金額です。':''),
   items:partItems.map(x=>({...x,color:tone.get(x.label),text:money(x.value)})),center:{label:saleHead,value:money(F.sales)}};
  const ranks={title:'サービス別の売上',tip:'この期間に作業終了した予約の売上を、サービスごとに多い順に並べます。\n薄い灰色の棒は、前の同じ長さの期間です。',label:150,
   items:[...new Set([...nowSvc.keys(),...wasSvc.keys()])].map(k=>({label:k,value:nowSvc.get(k)||0,prev:p?wasSvc.get(k)||0:null,color:tone.get(k)||OTHER,text:money(nowSvc.get(k)||0),prevText:money(wasSvc.get(k)||0)})).sort((a,b)=>b.value-a.value).slice(0,8)};
  tiles[0].say='作業終了した予約と、キャンセルした予約が残したお金です。';
  tiles.forEach(x=>{x.color=MEANING.売上;});
  // 予約とお客様 (案A, Jobber Insights' Jobs and Clients): the states of the bookings of the period as 予約一覧 shows them, new and
  // returning customers among the work finished, and the customers who brought the most 売上.
  const inP=b=>b.status==='cancelled'?inRange(b.cancelAt,view.from,view.to):inRange(b.at||b.got,view.from,view.to);
  const ofP=F.all.filter(b=>!laterVisit(b)&&inP(b)),stateOf=b=>b.status==='cancelled'?'cancelled':statusOf(b);
  const STATE_HUE={pick:'#d6a01d',offered:'#d9739e',unpaid:'#e3803f',fixed:'#17a088',done:MEANING.売上,cancelled:OTHER};
  const states=[...Object.keys(STATUS),'cancelled'].map(k=>({label:k==='cancelled'?'キャンセル':STATUS[k][0],value:ofP.filter(b=>stateOf(b)===k).length,color:STATE_HUE[k]})).filter(x=>x.value>0).map(x=>({...x,text:x.value+'件'}));
  const cancelled=ofP.filter(b=>b.status==='cancelled');
  const backN=F.back.length,newN=F.done.length-backN;
  const kinds2=[{label:'新しいお客様',value:newN,color:'#17a088',text:newN+'件'},{label:'リピートのお客様',value:backN,color:MEANING.売上,text:backN+'件'}];
  const perCus=new Map();for(const b of F.done){const k=b.id;const r=perCus.get(k)||{label:b.name,value:0,n:0};r.value+=earned(b);r.n++;perCus.set(k,r);}
  const cusRank=[...perCus.values()].map(r=>({...r,color:MEANING.売上,text:money(r.value)})).sort((x,y)=>y.value-x.value);
  const cusRow=plan==='a'?el('div',{class:'rough-one-three'},
   card('予約の状態（件数）',null,el('div',{class:'rough-parts'},donut(states,{label:'予約',value:ofP.length+'件'},{size:130}),el('div',{class:'rough-parts-side'},legend(states,{fmt:v=>v+'件'}),el('p',{class:'rough-one-more',text:'うちキャンセル '+cancelled.length+'件・'+money(sum(cancelled,amount))}))),'期間の予約を、予約一覧の状態ごとに数えます（キャンセルは取り消した日で数えます）。','rough-one-side'),
   card('新しいお客様とリピート',null,el('div',{class:'rough-parts'},donut(kinds2.filter(x=>x.value>0),{label:'作業終了',value:F.done.length+'件'},{size:130}),el('div',{class:'rough-parts-side'},legend(kinds2,{fmt:v=>v+'件'}))),TIP.backRate,'rough-one-side'),
   card('お客様別の売上',null,el('div',{},hbars(cusRank.slice(0,8),{label:110}),cusRank.length>8?el('p',{class:'rough-one-more',text:'多い順に8人まで。'}):null),'作業終了した予約の売上を、お客様ごとに足します（顧客名簿と同じお客様で数えます）。','rough-one-side')):null;
  return [...story({head:tiles[0],figs:tiles.slice(1),parts,ranks,trend:{title:trend.querySelector('h3').firstChild.textContent,tools:byTabs,node:trend.lastChild,tip:trendTip}}),...(cusRow?[cusRow]:[]),el('div',{class:'rough-rep-two'},payCard,ageCard),
   el('div',{class:'rough-rep-two'},funnel,el('div',{class:'rough-rep-stack'},flagCard,recCard)),dayTable,staffCard,svcCard,payoutCard];
 }

 // 広告の媒体: per medium (or per the customer's own answer), the requests received in the period and
 // what came of them; 広告費 from 経費. ROI＝(予約の金額－広告費)÷広告費, ROAS＝予約の金額÷広告費 (Housecall Pro's job revenue of the attributed jobs).
 function ads(){
  const tag=view.src==='tag';
  const rowsFor=mediaRows,total=mediaTotal;
  // The summary is always the tagged media (広告費 belongs to them), whichever way the table counts.
  const rows=rowsFor(view.from,view.to,tag),p=prev(),T=total(tag?rows:rowsFor(view.from,view.to,true)),was=p?total(rowsFor(...p,true)):null;
  const w=k=>was?was[k]:undefined,roiText=v=>v==null?'—':(v>0?'+':'')+v+'%',roasText=v=>v==null?'—':v+'倍';
  const tiles=[
   tile('広告費',money(T.cost),vs(T.cost,w('cost'),money),null),
   tile('予約の金額',money(T.revenue),vs(T.revenue,w('revenue'),money),null),
   tile('ROI',roiText(T.roi),vs(T.roi,w('roi'),roiText),null),
   tile('ROAS',roasText(T.roas),vs(T.roas,w('roas'),roasText),null)];
  const srcTabs=el('div',{class:'rough-top-seg',role:'tablist','aria-label':'数え方'},[['tag','リンクの印'],['answer','お客様の答え']].map(([v,l])=>button(l,()=>{view.src=v;paint();},{class:'rough-top-segbtn'+(v===view.src?' is-on':''),role:'tab','aria-selected':String(v===view.src)})));
  const name=k=>tag?mediumName(k):k;
  const trs=rows.map(r=>el('tr',{},el('td',{},opener(name(r.k),()=>drill(name(r.k),'この'+(tag?'媒体のリンク':'答え')+'から、期間に受けた受付です（受付日で数えます）。',r.list,[...BK,['受付日',b=>slash(b.got)],['予約',b=>b.status==='cancelled'?'キャンセル':bookedAt(b)?'確定':'—'],['予約の金額',b=>b.status!=='cancelled'&&bookedAt(b)?money(earned(b)):'—','is-num']]))),
    num(r.cost==null?'—':money(r.cost)),num(r.list.length+'件'),num(r.jobs.length+'件'),num(r.avg==null?'—':money(r.avg)),num(money(r.revenue)),num(roiText(roi(r.revenue,r.cost))),num(roasText(roas(r.revenue,r.cost)))));
  const chart=bars(rows.map(r=>({label:name(r.k),value:r.jobs.length,n:r.list.length,revenue:r.revenue})),x=>x.n+'件→'+x.value+'件・'+money(x.revenue));
  const mediaCard=el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},'媒体ごと',infoTip('期間に受けた受付を、'+(tag?'お客様が押して来たリンクの印':'お客様の答え（当社を知ったきっかけ）')+'で分けます（受付日で数えます）。\n\n確定した予約：そのうち、予約が確定した数です（キャンセルは除きます）。\n予約の金額：その予約の確定金額です（返金は引きます。作業前の予約も入ります）。\n平均単価＝予約の金額÷確定した予約\n広告費：経費で、種類を「広告」にして媒体を選んだものの合計です（リンクの印だけ）。\nROI（広告費に対する利益の割合）＝（予約の金額－広告費）÷広告費\nROAS（広告費に対する売上の割合）＝予約の金額÷広告費\n\nリンクを押した後に電話で予約した人や、紹介の人は「'+DIRECT+'」になります。','媒体ごとの説明'),srcTabs),
     el('span',{class:'rough-rep-tools'},el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),el('a',{class:'rough-side',href:'#/settings/?rough=1&panel=ads'},'媒体とリンクの設定'))),
    el('h4',{class:'rough-rep-sub',text:'受付→確定した予約'}),chart);
  const mediaTable=el('article',{class:'dashboard-card rough-rep-wide'},el('div',{class:'rough-dash-head'},el('h3',{},'媒体ごとの数字')),el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table rough-rep-ads'},
     el('thead',{},el('tr',{},[[tag?'媒体':'答え'],['広告費','is-num'],['受付','is-num'],['確定した予約','is-num'],['平均単価','is-num'],['予約の金額','is-num'],['ROI','is-num'],['ROAS','is-num']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),el('tbody',{},trs))));
  // The one thing: what the bookings from the media came to. Each medium keeps its colour in the donut and the bars.
  const tone=new Map(rows.map((r,i)=>[r.k,colorAt(i)]));
  const parts={title:'確定した予約（'+(tag?'媒体':'答え')+'別）',tip:'期間に受けた受付のうち、予約が確定した数を、'+(tag?'媒体':'お客様の答え')+'ごとに分けます。',
   items:rows.filter(r=>r.jobs.length).map(r=>({label:name(r.k),value:r.jobs.length,color:tone.get(r.k),text:r.jobs.length+'件'})),center:{label:'確定した予約',value:sum(rows,r=>r.jobs.length)+'件'}};
  const ranks={title:(tag?'媒体':'答え')+'別の受付と確定した予約',tip:'期間に受けた受付を、'+(tag?'お客様が押して来たリンクの印':'お客様の答え')+'で分け、そのうち予約が確定した数と金額です。',label:150,
   items:rows.map(r=>({label:name(r.k),value:r.jobs.length,color:tone.get(r.k),text:r.list.length+'件→'+r.jobs.length+'件・'+money(r.revenue)})).sort((a,b)=>b.value-a.value)};
  const head=tiles[1];head.say='リンクの印のある媒体から来た予約の確定金額です。';
  void chart;
  mediaTable.querySelector('.rough-dash-head').append(srcTabs,el('span',{class:'rough-rep-tools'},el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),el('a',{class:'rough-side',href:'#/settings/?rough=1&panel=ads'},'媒体とリンクの設定')));
  return [...story({head,figs:tiles.filter(x=>x!==head),parts,ranks}),mediaTable];
 }
 // 人件費と利益: counted by profitOf (above), the same as the AI's answers.
 function labour(){
  const {sales,spent,staff,fees,profit,rows}=profitOf(view.from,view.to);
  const tip='勤怠管理から、期間のうち今日までの分を数えます。\n・勤務開始・終了を押した日：その時刻（実績）\n・押していない日：予定の勤務\n\n時給：働いた時間×時給\n日当：出勤日数×日当\n月給：数えた日数の分だけ（その月の日数で割ります）\n\nどの給与にも、年金（super）の'+payExtra()+'%を上乗せして数えます（設定のスタッフとチームで変えられます）。\n\n名簿から削除したスタッフも、削除した日までの勤務を、削除した時の給与で数えます。\n給与の残っていない人は「—」で、人件費の合計に入りません。\n\n数え方は叩き台です。売上管理を作る時に決めます。';
  const p=prev(),P0=p?profitOf(...p):null,M={sales,spent,staff,fees,profit};
  const tiles=[['sales','売上'],['spent','経費'],['staff','人件費'],['fees','決済の手数料'],['profit','利益']].map(([k,l])=>tile(l,money(M[k]),P0?vs(M[k],P0[k],money):'',null,{minus:k==='profit'&&profit<0}));
  // 人件費の割合 (Deputy's labour %: wage cost as a percentage of sales, https://help.deputy.com/hc/en-au/articles/10776485299983 ).
  const share=(a,b)=>b>0?Math.round(a/b*1000)/10:null;
  tiles.splice(3,0,tile('人件費の割合',pctText(share(staff,sales)),P0?vs(share(staff,sales),share(P0.staff,P0.sales),v=>v+'%'):'',null));
  const PROFIT_TIP='利益＝売上－経費－人件費－決済の手数料\n売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）と、キャンセルした予約が残したお金です。\n経費：経費の画面の「予約の経費」と「事業の経費」の合計です（支払日で数えます。修正依頼中は除きます）。\n人件費：給与に、年金（super）の'+payExtra()+'%を上乗せした額です。\n決済の手数料：決済会社が、受け取ったお金から差し引いた手数料です。'+(gstIncluded()?'\n\nGSTを申請しているので、売上・経費・決済の手数料は、GST抜きの金額です。\nTax invoiceのない経費（$82.50を超えるもの）は、GSTを差し引けないので、GST込みのまま数えます。':'');
  const raw={sales,spent,staff,fees,profit},was0=P0||{};
  tiles.forEach(x=>{const k={売上:'sales',経費:'spent',人件費:'staff',決済の手数料:'fees',利益:'profit'}[x.label];if(k){x.raw=[raw[k],P0?was0[k]:null];x.color=MEANING[x.label];}else x.color=MEANING.人件費;});
  const head=tiles.find(x=>x.label==='利益');head.say='売上 '+money(sales)+' から、経費・人件費・決済の手数料を引いた残りです。';
  const costs=[['経費',spent],['人件費',staff],['決済の手数料',fees]].map(([label,value])=>({label,value,color:MEANING[label],text:money(value)}));
  const over=round2(spent+staff+fees);
  // The parts of 売上 while there is a profit; when the costs are more than 売上, the parts of the costs (a part cannot be minus).
  const parts=profit>=0?{title:'売上の内訳',tip:PROFIT_TIP,items:[...costs,{label:'利益',value:profit,color:MEANING.利益,text:money(profit)}],center:{label:'売上',value:money(sales)}}
   :{title:'費用の内訳',tip:PROFIT_TIP,items:costs,center:{label:'費用の合計',value:money(over)},note:'費用が売上を '+money(round2(over-sales))+' 上回っています。'};
  const compare={title:'売上・経費・人件費・利益',tip:PROFIT_TIP+'\n\n薄い灰色の棒は、前の同じ長さの期間です。',items:[['売上',sales],['経費',spent],['人件費',staff],['決済の手数料',fees],['利益',profit]].map(([label,value])=>{const k={売上:'sales',経費:'spent',人件費:'staff',決済の手数料:'fees',利益:'profit'}[label];return {label,value,color:MEANING[label],text:money(value),prev:P0?P0[k]:null,prevText:P0?money(P0[k]):''};})};
  const ranks={title:soloStaff()?'自分の人件費':'スタッフ別の人件費',tip,label:150,items:rows.map(r=>({label:r.s.name+(r.s.former?'（削除済み）':''),value:r.cost||0,color:MEANING.人件費,text:r.cost==null?'—':money(r.cost)})).sort((a,b)=>b.value-a.value)};
  return [...story({head,figs:tiles.filter(x=>x!==head),parts,compare,ranks}),jobCard(),
   card(soloStaff()?'自分の勤務':'スタッフ別の勤務',null,table([['スタッフ'],['払い方'],['単価','is-num'],['出勤日数','is-num'],['働いた時間','is-num'],['人件費','is-num']],rows.map(r=>el('tr',{},el('td',{},clipText(r.s.name+(r.s.former?'（削除済み）':''))),el('td',{text:r.s.pay?PAY_HOW[r.s.pay.how]:'—'}),num(r.s.pay?money(r.s.pay.rate):'—'),num(r.w.days+'日'),num(r.w.hours+'時間'),num(r.cost==null?'—':money(r.cost)))),'スタッフがいません。'),tip,'rough-rep-wide')];
 }
 // GST: the sales of the chosen view (発生主義・現金主義) and the purchases, then what is to be paid.
 function gst(){
  const accrual=view.basis==='accrual',lines=gstLines(view.basis,view.from,view.to),buys=gstBuys(view.from,view.to);
  const kinds=[['sale','売上'],['refund','返金'],['cancel','キャンセル'],...(lines.some(x=>x.kind==='adjust')?[['adjust','前の期の調整']]:[])];
  const debt=x=>x.kind==='bad'||x.kind==='recover',sold=lines.filter(x=>!debt(x)),bad=lines.filter(x=>x.kind==='bad'),back=lines.filter(x=>x.kind==='recover');
  const parts=sold.flatMap(x=>splitFree(x).map(y=>({...x,...y}))),taxedList=parts.filter(x=>!x.free),freeList=parts.filter(x=>x.free);
  const salesSum=sum(sold,x=>x.sum),taxedSum=sum(taxedList,x=>x.sum),freeSum=sum(freeList,x=>x.sum),salesGst=sum(sold,x=>x.gst),badGst=sum(bad,x=>x.gst),backGst=sum(back,x=>x.gst),buyGst=sum(buys,x=>x.gst),due=round2(salesGst+badGst+backGst-buyGst);
  const lineCols=[['日付',x=>slash(x.t)],['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['内容',x=>clipText(x.label)],['GST込み',x=>money(x.sum),'is-num'],['GST',x=>money(x.gst),'is-num']];
  const salesTip=(accrual?TIP.gstAccrual():TIP.gstCash)+'\n\n'+TIP.gstCommon(accrual)+(accrual?'\n'+TIP.gstBad:'')+'\n\n'+TIP.gstRule;
  const buyCols=[['支払日',x=>slash(x.t)],['経費',x=>el('a',{href:expenseHrefOf(x),text:x.no||'事業の経費'})],['種類',x=>clipText(x.kind)],['金額',x=>money(x.sum),'is-num'],['GST',x=>x.noInvoice?el('span',{class:'rough-exp-warn',title:'Tax invoiceがないので差し引けません',text:'！'+money(x.held)}):x.gst?money(x.gst):'—','is-num']];
  const buyTip=TIP.gstBuy+'\n\n'+TIP.gstRule;
  const dueRows=[['売上のGST',money(salesGst)],...(accrual?[['回収不能で減らすGST',money(badGst)],...(back.length?[['回収で増やすGST',money(backGst)]]:[])]:[]),['仕入れのGST',money(-buyGst)],[due<0?'戻るGST':'納めるGST',el('strong',{text:money(Math.abs(due))})]];
  const tiles=[
   tile('GSTのかかる売上',money(taxedSum),'GST込み・'+taxedList.length+'件',()=>drill('GSTのかかる売上',salesTip,taxedList,lineCols)),
   tile('売上のGST',money(salesGst),accrual&&back.length?'回収不能と回収で '+money(round2(badGst+backGst)):accrual&&bad.length?'回収不能で '+money(badGst):'\u00a0',()=>drill('売上のGST',salesTip,lines,lineCols)),
   tile('仕入れのGST',money(buyGst),buys.length+'件の経費',()=>drill('仕入れのGST',buyTip,buys,buyCols)),
   tile(due<0?'戻るGST':'納めるGST',money(Math.abs(due)),'',()=>roughDialog(due<0?'戻るGST':'納めるGST',el('div',{class:'rough-rep-drill rough-rep-due'},facts(dueRows)),{width:560,tip:TIP.gstDue})),
   tile('GSTのかからない売上',money(freeSum),freeList.length+'件（明細の「GSTなし」）',freeList.length?()=>drill('GSTのかからない売上',salesTip+'\n\n'+TIP.gstFree,freeList,lineCols):null)];
  // 売上のGST: Jobber's columns (the amount taxed and the tax), one row per kind; 回収不能 in its own section (accrual).
  const kindRow=(label,list,title=label)=>el('tr',{},el('td',{},list.length?opener(label,()=>drill(title,salesTip,list,lineCols)):label),num(list.length+'件'),num(money(sum(list,x=>x.sum))),num(money(sum(list,x=>x.gst))));
  const saleCard=card('売上のGST',null,el('div',{},
   table([['区分'],['件数','is-num'],['GST込み','is-num'],['GST','is-num']],[
    ...kinds.map(([k,l])=>kindRow(l,sold.filter(x=>x.kind===k))),
    el('tr',{class:'rough-rep-total'},el('td',{text:'売上の計'}),num(sold.length+'件'),num(money(salesSum)),num(money(salesGst))),
    ...(accrual?[kindRow('回収不能',bad),...(back.length?[kindRow('回収',back)]:[])]:[])],'')),
   salesTip);
  // 仕入れのGST: per kind of expense, then the ones that cannot be claimed yet.
  const byKind=[...new Set(buys.map(x=>x.kind))].map(k=>{const l=buys.filter(x=>x.kind===k);return {k,l,sum:sum(l,x=>x.sum),gst:sum(l,x=>x.gst)};}).sort((a,b)=>(a.k==='前の期の調整')-(b.k==='前の期の調整')||b.gst-a.gst);
  const missing=buys.filter(x=>x.noInvoice),free=buys.filter(x=>!x.gst&&!x.noInvoice&&x.kind!=='前の期の調整');
  const buyCard=card('仕入れのGST',null,el('div',{},
   table([['経費の種類'],['件数','is-num'],['金額','is-num'],['GST','is-num']],[
    ...byKind.map(r=>el('tr',{},el('td',{},opener(r.k,()=>drill(r.k,buyTip,r.l,buyCols))),num(r.l.length+'件'),num(money(r.sum)),num(money(r.gst)))),
    el('tr',{class:'rough-rep-total'},el('td',{text:'仕入れの計'}),num(buys.length+'件'),num(money(sum(buys,x=>x.sum))),num(money(buyGst)))],'この期間の経費はありません。'),
   facts([['Tax invoiceのない経費',missing.length?opener('！ '+missing.length+'件・差し引けないGST '+money(sum(missing,x=>x.held)),()=>drill('Tax invoiceのない経費',buyTip,missing,buyCols)):'なし'],
    ['GSTが含まれていない経費',free.length?opener(free.length+'件',()=>drill('GSTが含まれていない経費',buyTip,free,buyCols)):'なし']])),
   buyTip);
  if(missing.length)buyCard.querySelector('.rough-rep-facts dd .rough-rep-open')?.classList.add('rough-exp-warn');
  const compare={title:due<0?'戻るGST':'納めるGST',tip:TIP.gstDue,items:[['売上のGST',round2(salesGst+badGst+backGst),SERIES[0]],['仕入れのGST',buyGst,SERIES[1]],[due<0?'戻るGST':'納めるGST',Math.abs(due),MEANING.GST]].map(([label,value,color])=>({label,value,color,text:money(value)}))};
  const buyParts={title:'仕入れのGST（経費の種類別）',tip:buyTip,items:fold(byKind.map(r=>({label:r.k,value:r.gst}))).map((x,i)=>({...x,color:x.color||colorAt(i),text:money(x.value)})),center:{label:'仕入れのGST',value:money(buyGst)}};
  const head=tiles[3];head.say='売上のGST '+money(round2(salesGst+badGst+backGst))+' から、仕入れのGST '+money(buyGst)+' を引いた額です。';
  return [...story({head,figs:tiles.filter(x=>x!==head),parts:buyParts,compare}),el('div',{class:'rough-rep-two rough-rep-gst'},saleCard,buyCard)];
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
 const JOB_COLS=[['no','受付番号',x=>noLink(x.b),x=>x.b.no,'up'],['at','作業日',x=>slash(x.b.at),x=>x.b.at,'down'],['price','合計金額',x=>money(x.price),x=>x.price],['cost','原価',x=>money(x.cost),x=>x.cost],
  ['labor','人件費',x=>money(x.labor),x=>x.labor],['spent','経費',x=>money(x.spent),x=>x.spent],['profit','利益',x=>money(x.profit),x=>x.profit],['rate','利益率',x=>x.rate.toFixed(1)+'%',x=>x.rate],['name','お客様',x=>clipText(x.b.name),x=>x.b.name,'up']];
 const jobList=()=>figures(view.from,view.to).done.map(b=>({b,...jobProfit(b)}));
 function jobCard(){
  const list=jobList(),col=JOB_COLS.find(c=>c[0]===view.job.sort)||JOB_COLS[1],rows=sortBy(list,view.job,col[3]);
  const isNum=k=>!['no','at','name'].includes(k);
  const body=rows.map(x=>el('tr',{},JOB_COLS.map(([k,,cell])=>el('td',{class:'rough-rep-job-'+k+(isNum(k)?' is-num':'')+(k==='profit'&&x.profit<0?' rough-rep-att-warn':'')},cell(x)))));
  const tot=['price','cost','labor','spent','profit'].reduce((o,k)=>({...o,[k]:round2(list.reduce((n,x)=>n+x[k],0))}),{});
  const foot=list.length?el('tfoot',{},el('tr',{class:'rough-rep-total'},JOB_COLS.map(([k])=>el('td',{class:isNum(k)?'is-num':''},k==='no'?'合計（'+list.length+'件）':k in tot?money(tot[k]):k==='rate'&&tot.price?(Math.round(tot.profit/tot.price*1000)/10).toFixed(1)+'%':'')))):'';
  return card('予約ごとの利益',null,el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},
   el('thead',{},el('tr',{},JOB_COLS.map(([k,label,,,first])=>sortHead(view.job,k,label,first||'down','rough-rep-job-'+k+(isNum(k)?' is-num':''),'.rough-rep-jobs')))),
   el('tbody',{},body.length?body:el('tr',{},el('td',{colspan:JOB_COLS.length,class:'empty',text:'この期間に作業終了した予約はありません。'}))),foot)),
   TIP.jobs,'rough-rep-wide rough-rep-jobs');
 }
 // 時間の種類 (Jobber's Timesheets report, by the labels of the timers): the recorded days (勤務開始・勤務終了) in the period up to
 // today, cut by piecesOf into 勤務, 作業 (the time on bookings) and each type. 休憩 is not paid, so not in 合計.
 function kindCard(){
  const rows=kindRows(),h=v=>v?(Math.round(v/6)/10)+'時間':'—';
  const total=k=>rows.reduce((n,r)=>n+(r.m[k]||0),0);
  return card('時間の種類',null,table([['スタッフ'],...KINDS.map(([,l])=>[l,'is-num']),['合計（休憩を除く）','is-num']],
   [...rows.map(r=>el('tr',{},el('td',{},clipText(r.name)),...KINDS.map(([k])=>num(h(r.m[k]))),num(h(r.paid)))),
    ...(rows.length?[el('tr',{class:'rough-rep-total'},el('td',{text:'合計'}),...KINDS.map(([k])=>num(h(total(k)))),num(h(rows.reduce((n,r)=>n+r.paid,0))))]:[])],'この期間に勤務の記録はありません。'),TIP.kinds,'rough-rep-wide rough-rep-kinds');
 }
 const KINDS=[['work',WORK_KIND],['job',JOB_KIND],...PART_KINDS];
 function kindRows(){
  const today=staffDay(new Date(NOW)),until=view.to<today?view.to:today;
  return STAFF.filter(s=>people().includes(s.name)).map(s=>{const m={};let paid=0,n=0;
   for(const d=new Date(view.from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const p=punchOf(s.id,staffDay(d));if(!p?.to)continue;n++;paid+=paidMinutes(p);
    for(const x of piecesOf(p)){const t=(+x.to.slice(0,2)*60+ +x.to.slice(3,5))-(+x.from.slice(0,2)*60+ +x.from.slice(3,5));m[x.kind]=(m[x.kind]||0)+t;}}
   return {name:s.name,m,paid,n};}).filter(r=>r.n);
 }
 // 予定と実績 (Deputy's Schedule, timesheet and sales comparison: scheduled hours, actual hours and the variance,
 // https://help.deputy.com/hc/en-au/articles/10776485299983 ; Homebase's Actual vs. Scheduled,
 // https://support.joinhomebase.com/s/article/Timesheet-Columns ): each day up to yesterday (today is not over), the shift as planned (shiftOf, the one 勤怠管理
 // shows; a day of approved leave has none) against 勤務開始〜勤務終了. A shift has no break in it, so both sides are the whole span, break included.
 function planCard(){
  const rows=planRows();
  const h=v=>(Math.round(v/6)/10)+'時間',d=v=>{const r=Math.round(v/6)/10;return (r>0?'+':r<0?'−':'')+Math.abs(r)+'時間';};
  const sumOf=k=>rows.reduce((n,r)=>n+r[k],0);
  return card('予定と実績',null,table([['スタッフ'],['予定（シフト）','is-num'],['実績（勤務開始〜終了）','is-num'],['差','is-num']],
   [...rows.map(r=>el('tr',{},el('td',{},clipText(r.name)),num(h(r.plan)),num(h(r.act)),num(d(r.act-r.plan)))),
    ...(rows.length?[el('tr',{class:'rough-rep-total'},el('td',{text:'合計'}),num(h(sumOf('plan'))),num(h(sumOf('act'))),num(d(sumOf('act')-sumOf('plan'))))]:[])],'この期間にシフトも勤務の記録もありません。'),TIP.plan,'rough-rep-wide rough-rep-plan');
 }
 function planRows(){
  const y=new Date(NOW);y.setDate(y.getDate()-1);const last=staffDay(y),until=view.to<last?view.to:last,span=(a,b)=>(+b.slice(0,2)*60+ +b.slice(3,5))-(+a.slice(0,2)*60+ +a.slice(3,5));
  return STAFF.filter(s=>people().includes(s.name)).map(s=>{let plan=0,act=0;
   for(const d=new Date(view.from+'T12:00');staffDay(d)<=until;d.setDate(d.getDate()+1)){const day=staffDay(d),w=shiftOf(s.id,day),p=punchOf(s.id,day);
    if(w?.from&&w.to)plan+=span(w.from,w.to);if(p?.to)act+=span(p.from,p.to);}
   return {name:s.name,plan,act};}).filter(r=>r.plan||r.act);
 }
 // 勤務時間: the hours behind 人件費, apart from the money as Jobber's Timesheets report is apart from its job reports.
 // The one thing: how many hours were paid, and how they split by type (休憩 shown, not paid).
 function hoursTab(){
  const K=kindRows(),Pl=planRows(),hrs=v=>(Math.round(v/6)/10)+'時間',paidAll=K.reduce((n,r)=>n+r.paid,0);
  const plan0=Pl.reduce((n,r)=>n+r.plan,0),act0=Pl.reduce((n,r)=>n+r.act,0),gap=act0-plan0;
  const head=tile('働いた時間（休憩を除く）',hrs(paidAll),K.length+'人・期間のうち今日まで',null,{color:MEANING.人件費,say:'時間の種類は、勤務開始・終了と、記録した移動・事務などのタイマーで分けます。'});
  const figs=[tile('予定（シフト）',hrs(plan0),'昨日まで',null,{raw:[plan0,null]}),tile('実績（勤務開始〜終了）',hrs(act0),'昨日まで',null,{raw:[act0,null]}),tile('予定との差',(gap>0?'+':gap<0?'−':'')+hrs(Math.abs(gap)),'実績－予定',null)];
  const parts={title:'時間の種類',tip:TIP.kinds,items:KINDS.map(([k,l],i)=>({label:l,value:K.reduce((n,r)=>n+(r.m[k]||0),0),color:k==='work'?MEANING.人件費:k==='break'?OTHER:KIND_HUES[(i-1)%KIND_HUES.length]})).filter(x=>x.value>0).map(x=>({...x,text:hrs(x.value)})),center:{label:'記録した時間',value:hrs(K.reduce((n,r)=>n+Object.values(r.m).reduce((a,b)=>a+b,0),0))}};
  const ranks={title:'スタッフ別の働いた時間',tip:TIP.kinds,label:150,items:K.map(r=>({label:r.name,value:r.paid,color:MEANING.人件費,text:hrs(r.paid)})).sort((a,b)=>b.value-a.value)};
  return [...story({head,figs,parts,ranks}),kindCard(),planCard()];
 }
 // 勤怠 (Deputy's Attendance and absence report, https://help.deputy.com/hc/en-au/articles/9849035622927 ): one row per
 // person on the staff list, the numbers of rough-attendance.js as they are (スキマくんAI says the same),
 // over the last months chosen, sorted by a column's head (多い順 first). Approved leave is not counted nor shown.
 const attSpan=()=>spanOf(view.att.months,staffDay(new Date(NOW)));
 const ATT_COLS=()=>[['who','スタッフ',t=>t.who,'up'],['days','シフトの日',t=>t.days+'日'],['late','遅刻',t=>t.late+'回'],['lateMin','遅刻の合計',t=>t.lateMin+'分'],
  ['absent','当日欠勤',t=>t.absent+'回'],['noshow','無断欠勤',t=>t.noshow+'回'],['offRate','休んだ割合',t=>t.days?trendPct(t.offRate):'—'],
  ...(submitOn()?[['subLate','提出の遅れ',t=>t.subLate+'回'],['subFix','提出の後の直し',t=>t.subFix+'回']]:[]),['punchFix','打刻の修正の申請',t=>t.punchFix+'回']];
 const attList=()=>{const {sort,dir}=view.att,k=dir==='asc'?1:-1;
  return trendAll(...attSpan()).sort((a,b)=>(sort==='who'?a.who.localeCompare(b.who,'ja'):(a[sort]-b[sort]))*k||b.offRate-a.offRate||a.who.localeCompare(b.who,'ja'));};
 function attCsv(){const [a,b]=attSpan(),cols=ATT_COLS();return csvOf('勤怠_'+a+'_'+b+'.csv',[cols.map(c=>c[1]),...attList().map(t=>cols.map(c=>c[2](t)))]);}
 function attendanceTab(){
  const [a,b]=attSpan(),cols=ATT_COLS(),list=attList();
  const head=([k,label,,first])=>{const on=view.att.sort===k,dir=on?(view.att.dir==='asc'?'ascending':'descending'):'none';
   return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th rough-rep-att-'+k+(k==='who'?'':' is-num')+(on?' is-sorted':'')},button([label,el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{
    if(on)view.att.dir=view.att.dir==='asc'?'desc':'asc';else{view.att.sort=k;view.att.dir=first==='up'?'asc':'desc';}paint();document.querySelector('.rough-rep-att th.is-sorted .sort-button')?.focus();
   },{class:'sort-button','aria-label':label+'で並び替え'}));};
  const cell=(t,[k,,text])=>k==='who'?el('td',{class:'rough-rep-att-who'},el('span',{class:'rough-rep-att-name'},listFace(t.who),clipText(t.who))):
   el('td',{class:'is-num'+(k==='noshow'&&t.noshow?' rough-rep-att-warn':'')},text(t));
  const span=el('select',{'aria-label':'期間'},TREND_SPANS.map(([v,l])=>el('option',{value:String(v)},l)));span.value=String(view.att.months);
  span.addEventListener('change',()=>{view.att.months=+span.value;paint();});
  const tools=el('span',{class:'rough-rep-att-span'},span,el('span',{class:'rough-rep-count',text:slash(a+'T12:00')+' 〜 '+slash(b+'T12:00')}));
  attSlot.replaceChildren(tools);
  const tableCard=card('勤怠の一覧',null,el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},
   el('thead',{},el('tr',{},cols.map(head))),
   el('tbody',{},list.length?list.map(t=>el('tr',{},cols.map(c=>cell(t,c)))):el('tr',{},el('td',{colspan:cols.length,class:'empty',text:'スタッフがいません。'}))))),
   TREND_TIP.replace('この人の','スタッフごとの')+'\n\n列の見出しを押すと、多い順に並べ替えます。','rough-rep-att');
  return [trendCards({kind:view.att.kind||'late',setKind:k=>{view.att.kind=k;paint();},months:view.att.months,today:staffDay(new Date(NOW))}),...attStory(list,tools),tableCard];
 }
 // The one thing of 勤怠: who misses or is late more than the others. Each person on four measures, each per shift day so people
 // with more shifts are not counted against (遅刻・当日欠勤・無断欠勤・打刻の修正の申請), drawn as a diamond against everyone's average:
 // each corner is the share of the largest among the staff. Approved leave is not counted (Fair Work).
 const ATT_AXES=[['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤'],['punchFix','打刻の修正']];
 const ATT_RADAR_TIP='4つの角は、シフトの日に対する回数です（シフトの多い人が不利にならないように）。\n角の先は、スタッフの中でいちばん多い人です。\n灰色の点線は、全員の平均です。\n\n承認した休暇は数えません。';
 function attStory(list,tools){
  const rateOf=(t,k)=>t.days?t[k]/t.days:0,top=Object.fromEntries(ATT_AXES.map(([k])=>[k,Math.max(0,...list.map(t=>rateOf(t,k)))]));
  const norm=t=>ATT_AXES.map(([k])=>top[k]?rateOf(t,k)/top[k]:0),avg=ATT_AXES.map((_,i)=>list.length?list.reduce((n,t)=>n+norm(t)[i],0)/list.length:0);
  const byOff=[...list].sort((a,b)=>b.offRate-a.offRate||b.late-a.late);
  const who=list.find(t=>t.who===view.att.who)||byOff[0];
  const days=list.reduce((n,t)=>n+t.days,0),off=list.reduce((n,t)=>n+t.off,0);
  const pick=name=>()=>{view.att.who=name;paint();};
  const axesOf=t=>ATT_AXES.map(([k,l])=>({label:l,text:t[k]+'回'}));
  const chooser=()=>{const sel=el('select',{'aria-label':'スタッフ'},list.map(t=>el('option',{value:t.who},t.who)));sel.value=who?.who||'';sel.addEventListener('change',()=>{view.att.who=sel.value;paint();});return sel;};
  const personSay=t=>t?el('p',{class:'rough-att-say'},el('strong',{text:t.who}),'：シフト '+t.days+'日のうち、遅刻 '+t.late+'回（合計'+t.lateMin+'分）・当日欠勤 '+t.absent+'回・無断欠勤 '+t.noshow+'回・打刻の修正 '+t.punchFix+'回。休んだ割合 '+(t.days?trendPct(t.offRate):'—')+'。'):null;
  const radarCard=(size)=>card('スタッフ別の勤怠',chooser(),el('div',{class:'rough-att-radar'},who?radar(axesOf(who),norm(who),avg,{size,color:MEANING.勤怠}):null,el('div',{class:'rough-att-key'},el('span',{class:'is-me'},who?.who||''),el('span',{class:'is-avg'},'全員の平均')),personSay(who)),ATT_RADAR_TIP);
  const head=tile('休んだ割合（全員）',days?trendPct(off/days):'—',null,null,{say:byOff[0]&&byOff[0].off?'いちばん多いのは '+byOff[0].who+'（'+trendPct(byOff[0].offRate)+'・'+byOff[0].off+'回）です。':'当日欠勤・無断欠勤はありません。'});
  head.sub=null;
  const events=[['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤'],['punchFix','打刻の修正の申請'],...(submitOn()?[['subLate','提出の遅れ']]:[])].map(([k,l],i)=>({label:l,value:list.reduce((n,t)=>n+t[k],0),color:colorAt(i)})).map(x=>({...x,text:x.value+'回'}));
  const partsNode2=el('div',{class:'rough-story-a'},donut(events.filter(x=>x.value>0),{label:'記録の合計',value:events.reduce((n,x)=>n+x.value,0)+'回'},{size:180}),el('div',{class:'rough-parts-side'},headline(head),legend(events)));
  const ranks=hbars(byOff.map(t=>({label:t.who,value:Math.round(t.offRate*1000)/10,color:MEANING.勤怠,text:(t.days?trendPct(t.offRate):'—')+'（'+t.off+'回）',open:pick(t.who)})),{label:140});
  const rankTip='当日欠勤と無断欠勤の日が、シフトの日に占める割合です（多い順）。\n名前を押すと、右の「スタッフ別の勤怠」がその人になります。\n\n承認した休暇は数えません。';
  if(plan==='b')return [card('スタッフ別の勤怠',chooser(),el('div',{class:'rough-story-b'},headline(head,true),el('div',{class:'rough-att-big'},who?radar(axesOf(who),norm(who),avg,{size:300,color:MEANING.勤怠}):null,
   el('div',{},el('div',{class:'rough-att-key'},el('span',{class:'is-me'},who?.who||''),el('span',{class:'is-avg'},'全員の平均')),personSay(who),el('dl',{class:'rough-rep-facts'},ATT_AXES.map(([k,l])=>[el('dt',{text:l}),el('dd',{text:(who?.[k]??0)+'回（全員の平均 '+(list.length?Math.round(list.reduce((n,t)=>n+t[k],0)/list.length*10)/10:0)+'回）'})]))))),ATT_RADAR_TIP,'rough-story')];
  if(plan==='c')return [el('div',{class:'rough-rep-two rough-att-c'},card('スタッフ別の休んだ割合',null,el('div',{class:'rough-story-c'},headline(head),ranks),rankTip,'rough-story'),radarCard(220))];
  if(plan==='d')return [el('article',{class:'dashboard-card rough-story'},el('div',{class:'rough-dash-head'},el('h3',{},'スタッフ別の勤怠',infoTip(ATT_RADAR_TIP,'スタッフ別の勤怠の説明')),el('span',{class:'rough-att-axes',text:'上：遅刻　右：当日欠勤　下：無断欠勤　左：打刻の修正'})),
   headline(head),el('div',{class:'rough-att-minis'},byOff.map(t=>el('button',{type:'button',class:'rough-att-mini'+(t===who?' is-on':''),onclick:pick(t.who),title:t.who+'：休んだ割合 '+(t.days?trendPct(t.offRate):'—')},
    el('span',{class:'rough-rep-att-name'},staffAvatar(t.who,20),clipText(t.who)),radar(axesOf(t),norm(t),avg,{size:96,labels:false,color:MEANING.勤怠}),el('small',{text:'休んだ割合 '+(t.days?trendPct(t.offRate):'—')+'・遅刻 '+t.late+'回'})))))];
  // A: the diamond of the person chosen leads, with who misses most as horizontal bars beside it, and the parts of all the
  // records as a donut under them.
  const evParts=events.filter(x=>x.value>0);
  return [el('div',{class:'rough-one-lead'},card('スタッフ別の勤怠',chooser(),el('div',{class:'rough-one-main'},headline(head),el('div',{class:'rough-att-big is-mid'},who?radar(axesOf(who),norm(who),avg,{size:290,color:MEANING.勤怠}):null,
    el('div',{},el('div',{class:'rough-att-key'},el('span',{class:'is-me'},who?.who||''),el('span',{class:'is-avg'},'全員の平均')),personSay(who)))),ATT_RADAR_TIP,'rough-story'),
   card('スタッフ別の休んだ割合',null,el('div',{},hbars(byOff.slice(0,8).map(t=>({label:t.who,value:Math.round(t.offRate*1000)/10,color:MEANING.勤怠,text:(t.days?trendPct(t.offRate):'—')+'（'+t.off+'回）',open:pick(t.who)})),{label:130}),byOff.length>8?el('p',{class:'rough-one-more',text:'多い順に8人まで。ほかの人は下の「勤怠の一覧」にあります。'}):null),rankTip,'rough-one-side')),
   card('勤怠の記録の内訳（全員）',null,el('div',{class:'rough-parts'},donut(evParts,{label:'記録の合計',value:events.reduce((n,x)=>n+x.value,0)+'回'},{size:150}),el('div',{class:'rough-parts-side'},legend(events))),TREND_TIP.replace('この人の','スタッフ全員の'),'rough-one-wide')];
 }
 function paint(){
  if(view.tab==='gst'&&!gstIncluded())view.tab='sales';
  if(['attendance','hours'].includes(view.tab)&&!TABS().some(([k])=>k===view.tab))view.tab='sales';
  closing=view.tab==='hours'&&view.hours==='close'?payroll.draw():null;
  bar.classList.toggle('is-att',view.tab==='attendance'||!!closing);if(view.tab!=='attendance')attSlot.replaceChildren(...(closing?[closing.span]:[]));
  const lock=view.tab==='gst'?gstLock():null;
  filterSlot.replaceChildren(...filters());
  basisSlot.replaceChildren(...(view.tab==='gst'?[el('div',{class:'rough-top-seg',role:'tablist','aria-label':'数え方'},BASES.map(([v,l])=>button(l,()=>{view.basis=v;paint();},{class:'rough-top-segbtn'+(v===view.basis?' is-on':''),role:'tab','aria-selected':String(v===view.basis)}))),
   el('span',{class:'rough-rep-lock'},el('span',{text:lock?'申告済み：'+slash(lock.date+'T12:00')+' まで':'申告済みの期：なし'}),role==='company_admin'?button('申告した期を記録',()=>lockDialog(paint)):null)]:[]));
  if(view.tab==='hours')basisSlot.replaceChildren(switchGroup([['sum','集計'],['close','締め']],view.hours,v=>{view.hours=v;paint();},'勤務時間の見方'),...(closing?closing.tools:[]));
  tabs.replaceChildren(...TABS().map(([v,l])=>button(l,()=>{view.tab=v;if(v==='gst')basPeriod();paint();},{class:'rough-top-segbtn'+(v===view.tab?' is-on':''),role:'tab','aria-selected':String(v===view.tab)})));
  const old=csvSlot.querySelector('a');if(old)URL.revokeObjectURL(old.href);
  csvSlot.replaceChildren(csv());
  body.replaceChildren(...(view.tab==='sales'?sales():view.tab==='ads'?ads():view.tab==='gst'?gst():view.tab==='tips'?tipsTab():view.tab==='bills'?billsTab():view.tab==='attendance'?attendanceTab():view.tab==='hours'?(closing?[closing.node]:hoursTab()):labour()));
 }
 // 見比べる案, in the left menu under 業者の設定（確認用）, as on 予約一覧, so nothing sits above the page. The GST answers are
 // the vendor's own, in 設定「会社情報」.
 const planPick=el('select',{'aria-label':'見比べる案'},PLANS.map(([v,l])=>el('option',{value:v},l)));planPick.value=plan;
 planPick.addEventListener('change',()=>{plan=planPick.value;try{sessionStorage.setItem(PLAN_STORE,plan);}catch{/* kept until reload */}node.dataset.plan=plan;paint();});
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'集計の見本（確認用）'},el('div',{class:'menu-group',text:'集計の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planPick));
 node.dataset.plan=plan;
 node.append(bar,filterSlot,basisSlot,body);
 if(view.tab==='gst')basPeriod();
 paint();
 const events=['rough-ads','rough-expenses','vendor-settings','rough-shifts','rough-staff'],onChange=()=>paint();
 events.forEach(e=>addEventListener(e,onChange));
 return {title:'集計レポート',titleIcon:'chart-bar',node,refresh:onChange,mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);},dispose(){tools.remove();events.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

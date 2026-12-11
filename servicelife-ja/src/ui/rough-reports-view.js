import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,infoTip,askDelete,confirmPopup,gstIncluded,payTiming,invoiceRule,companyDay,termsDue,companySnapshot} from './rough-settings-view.js';
import {sampleBookings,money,NOW,amount,taken,bookingHref,when,statusOf,teamOf,dueOf,monthBills,adjustNo} from './rough-bookings-view.js';
import {flagName} from './rough-settings-extra.js';
import {media,mediumName,tagLink,addMedium,removeMedium,DIRECT} from './rough-ads.js';
import {adSpend,expenseTotal,expenseGst,expenseHrefOf,gstIn} from './rough-expenses-view.js';
import {STAFF,PAY_HOW,workedBetween,soloStaff,people,formerStaff,formerOf,nameOf,shiftState,payOn} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {documentLink} from '../core/local-files.js';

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
// 売上 of one finished booking: its 確定金額 less what was given back (GST included, as the prices are).
const earned=b=>round2(amount(b)-(b.refunded||0));
// 未収金: finished and not yet paid. 回収不能 (Jobber's Bad debt): the rest written off leaves the balance
// owed and is listed on its own.
// 未収金＝金額－受け取り済み＋返金 (予約一覧の残り); a booking settled (paid) shows none, even after a refund.
const owed=b=>isDone(b)&&!b.paid&&!b.bad?Math.max(0,round2(amount(b)-taken(b)+(b.refunded||0))):0;
// Aging from the bill's due date (ServiceTitan, Simpro): days past it, counted once its day has ended
// (as 予約一覧 does); 0 or less is before the due date; null is not billed yet (no due date).
const dayNo=t=>+new Date(ymd(t)+'T12:00');
const lateOf=b=>{const due=dueOf(b);return due==null?null:Math.round((dayNo(NOW)-dayNo(due))/DAY);};
const lateText=b=>{const n=lateOf(b);return n==null?'請求前':n>0?n+'日':'期日の前';};
const crew=b=>b.staff?(teamOf(b.staff)||[b.staff]):[];

// Money in and out in the period, each payment on its own date; refunds count on theirs.
function moves(from,to){
 const out=[];
 for(const b of sampleBookings()){
  for(const p of b.pays||[])if(inRange(p.t,from,to))out.push({b,t:p.t,how:p.how,sum:p.sum});
  for(const r of b.refunds||[])if(inRange(r.t,from,to))out.push({b,t:r.t,how:'返金',sum:-r.sum});
 }
 return out.sort((x,y)=>x.t-y.t);
}

// Every figure of one period, so the period before can be counted the same way.
// Exported so the AI's answers count with the same parts as this screen and show the same numbers.
export function figures(from,to){
 const all=sampleBookings();
 const done=all.filter(b=>isDone(b)&&inRange(b.at,from,to));
 const sales=sum(done,earned),pays=moves(from,to),collected=sum(pays,x=>x.sum);
 const asked=all.filter(b=>!laterVisit(b)&&inRange(b.got,from,to));
 const won=asked.filter(b=>quoteSent(b)!=null||bookedAt(b)!=null);
 const seen=new Set(),leads=asked.filter(b=>b.flag==='new'&&!seen.has(b.id)&&seen.add(b.id));
 const booked=all.filter(b=>!laterVisit(b)&&inRange(bookedAt(b),from,to));
 // Returning: the customer had used the business before (フラグ「利用あり」) or finished an earlier booking before the period.
 const back=done.filter(b=>b.flag==='used'||all.some(x=>x!==b&&x.id===b.id&&isDone(x)&&ymd(x.at)<from));
 const sentQ=all.filter(b=>inRange(quoteSent(b),from,to)),wonQ=all.filter(b=>quoteSent(b)!=null&&inRange(bookedAt(b),from,to));
 return {all,done,sales,pays,collected,asked,won,leads,booked,back,sentQ,wonQ,
  avg:done.length?round2(sales/done.length):null,askRate:pct(won.length,asked.length),backRate:pct(back.length,done.length),quoteRate:pct(wonQ.length,sentQ.length)};
}

// --- Periods: the usual choices, and the period just before for the comparison ---
const PRESETS=[['today','今日'],['yesterday','昨日'],['week','今週'],['lastweek','先週'],['30','過去30日'],['month','今月'],['lastmonth','先月'],['quarter','今の四半期'],['lastquarter','前の四半期'],['year','今年'],['fy','今の年度（7月〜）'],['lastfy','前の年度（7月〜）'],['12m','過去12か月'],['all','すべて'],['custom','期間を指定']];
const at=cal;
function span(){
 const ts=sampleBookings().flatMap(b=>[b.got,b.at?+new Date(b.at):null,...(b.pays||[]).map(p=>p.t),...(b.refunds||[]).map(r=>r.t)]).filter(Boolean);
 return [ymd(Math.min(...ts)),ymd(Math.max(...ts))];
}
export function rangeOf(k){
 const [y,m,d]=partsOf(ymd(NOW)),w=(new Date(Date.UTC(y,m,d)).getUTCDay()+6)%7,q=m-m%3,fy=m>=FY_START?y:y-1; // weeks start on Monday; q: the quarter's first month; fy: the year the financial year began
 const r={today:[at(y,m,d),at(y,m,d)],yesterday:[at(y,m,d-1),at(y,m,d-1)],week:[at(y,m,d-w),at(y,m,d-w+6)],lastweek:[at(y,m,d-w-7),at(y,m,d-w-1)],
  '30':[at(y,m,d-29),at(y,m,d)],month:[at(y,m,1),at(y,m+1,0)],lastmonth:[at(y,m-1,1),at(y,m,0)],quarter:[at(y,q,1),at(y,q+3,0)],lastquarter:[at(y,q-3,1),at(y,q,0)],year:[at(y,0,1),at(y,11,31)],fy:[at(fy,FY_START,1),at(fy+1,FY_START,0)],lastfy:[at(fy-1,FY_START,1),at(fy,FY_START,0)],'12m':[at(y-1,m,d+1),at(y,m,d)]};
 return k==='all'?span():r[k];
}
export function before(k,from,to){
 if(k==='all')return null;
 const [y,m,d]=partsOf(from);
 if(k==='month'||k==='lastmonth')return [at(y,m-1,1),at(y,m,0)];
 if(k==='quarter'||k==='lastquarter')return [at(y,m-3,1),at(y,m,0)];
 if(k==='year')return [at(y-1,0,1),at(y-1,11,31)];
 if(k==='fy'||k==='lastfy')return [at(y-1,FY_START,1),at(y,FY_START,0)];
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
// A figure opens the bookings behind it; a figure with nothing behind it is plain.
const tile=(label,value,sub,open)=>el(open?'button':'article',open?{type:'button',class:'dashboard-kpi rough-rep-kpi',onclick:open}:{class:'dashboard-kpi'},el('small',{text:label}),el('strong',{text:value}),el('p',{text:sub||'\u00a0'}));
const card=(title,tools,content,tip,cls='')=>el('article',{class:'dashboard-card '+cls},el('div',{class:'rough-dash-head'},el('h3',{},title,tip?infoTip(tip,title+'の説明'):null),tools),content);
const facts=pairs=>el('dl',{class:'rough-rep-facts'},pairs.filter(Boolean).map(([k,v])=>[el('dt',{text:k}),el('dd',{},v)]));
// Charts are drawn here with plain boxes (no outside chart library), with the numbers beside them.
// Columns: one bar per day or month; a lighter part on top for booked work not yet finished.
export function columns(points,fmt){
 const max=Math.max(0,...points.map(p=>p.value+(p.plan||0)))||1,every=Math.ceil(points.length/12);
 return el('div',{class:'rough-chart-cols',role:'img','aria-label':points.map(p=>p.label+' '+fmt(p.value)).join('、')},
  points.map((p,i)=>el('div',{class:'rough-chart-col',title:p.label+'：売上 '+fmt(p.value)+(p.plan?'・予定 '+fmt(p.plan):'')},
   p.plan?el('span',{class:'rough-chart-bar is-plan',style:'height:'+Math.max(2,p.plan/max*100)+'%'}):null,
   el('span',{class:'rough-chart-bar'+(p.plan?' is-under':''),style:'height:'+Math.max(p.value?2:0,p.value/max*100)+'%'}),
   el('small',{text:i%every===0?p.short:''}))));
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
// Returns {sales,spent,staff,profit,rows}; rows: [{s (the STAFF record: name, pay {how,rate} on the period's last day),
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
  for(let day=a;day<=b;){const p=payOn(id,day),[y,m,d]=partsOf(day);
   if(p){const rate=Number(p.rate)||0;known=true;
    if(p.how==='month')cost+=rate/new Date(Date.UTC(y,m+1,0)).getUTCDate();
    else{const w=workedBetween(id,day,day,today);cost+=p.how==='hour'?w.hours*rate:w.days*rate;}}
   day=cal(y,m,d+1);}
  return known?round2(cost):null;};
 const rows=STAFF.filter(s=>people().includes(s.name)).map(s=>{const w=workedBetween(s.id,from,until,today);return {s:{...s,pay:payOn(s.id,until)||s.pay},w,cost:costOf(s.id,from,until)};});
 // 月給 of someone taken off counts up to the day they were taken off.
 if(!soloStaff())for(const id of new Set([...formerStaff(),...Object.keys(shiftState.former||{})].filter(id=>!STAFF.some(s=>s.id===id)))){const f=formerOf(id),last=f?.at&&ymd(f.at)<until?ymd(f.at):until,w=workedBetween(id,from,last,today);
  if(w.days)rows.push({s:{id,name:nameOf(id),pay:payOn(id,last)||null,former:true},w,cost:costOf(id,from,last)});}
 const sales=figures(from,to).sales,spent=expenseTotal(from,to),staff=round2(rows.reduce((n,r)=>n+(r.cost||0),0));
 return {sales,spent,staff,profit:round2(sales-spent-staff),rows};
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

// The vendor's answers on GST from the hearing sheet (国別の接続方法.md AU 10): how its BAS counts, how often it is
// lodged, and what its terms make of a 一部入金. In production they sit with the vendor on the server; here in this tab,
// changed from the review band. To be moved to 設定 with the other vendor values.
const GST_STORE='sukimakun-preview-gst';
export const GST_ASKS=[
 {key:'basis',label:'GSTの数え方',choices:[['accrual','発生主義'],['cash','現金主義']],initial:'accrual'},
 {key:'period',label:'BASの期間',choices:[['month','毎月'],['quarter','四半期'],['year','年1回']],initial:'quarter'},
 {key:'deposit',label:'一部入金の扱い',choices:[['part','代金の一部'],['security','預かり金']],initial:'part'},
];
const gstAnswers=Object.fromEntries(GST_ASKS.map(a=>[a.key,a.initial]));
try{const kept=JSON.parse(sessionStorage.getItem(GST_STORE)||'{}');for(const a of GST_ASKS)if(a.choices.some(([v])=>v===kept[a.key]))gstAnswers[a.key]=kept[a.key];}catch{/* storage is off: the first values are used */}
export const gstAsk=key=>gstAnswers[key];
function setGstAsk(key,value){gstAnswers[key]=value;try{sessionStorage.setItem(GST_STORE,JSON.stringify(gstAnswers));}catch{/* kept until reload */}}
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
const MONTH_PAY=/^定期（.+分）$/;
const monthLabel=k=>+k.slice(5)+'月分';
function liveLines(basis){
 const out=[],add=(b,t,kind,label,v,ref='',g)=>{if(t!=null&&(Math.abs(v)>0.004||g&&Math.abs(g)>0.004))out.push({b,t,kind,label,sum:round2(v),gst:g??gstIn(round2(v)),ref});};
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
   if(gstAsk('deposit')!=='security')for(const m of b.moves||[]){add(b,m.t,'cancel','キャンセル料の取りやめ',-m.sum,m.paper?adjustNo(b,m):'');add(b,m.t,'sale','キャンセル料から回したお金',m.sum);}continue;}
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
 const count=(t,label,v)=>{const g=round2(gstIn(round2(counted+v))-gstIn(round2(counted)));counted=round2(counted+v);add(b,t,'sale',label,v,'',g);};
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
  add(b,c,'cancel','キャンセル',kept-counted,'',round2(gstIn(round2(kept))-gstIn(counted)));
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
const buyKey=x=>x.no?'b:'+x.no+':'+(x.id||x.kind+'|'+x.t):'e:'+x.id;
// An expense over $82.50 without a tax invoice: its GST cannot be claimed (ATO) until one is kept, so it counts 0 and
// keeps what it would be (held).
const claimable=x=>x.noInvoice?{...x,gst:0,held:x.gst}:x;
export function gstBuys(from,to){
 return withLock(expenseGst(...ALL).map(claimable),gstLock()?.buys||[],buyKey,x=>x.changed||0,(x,t,sum,gst,held)=>({id:x.id,no:x.no,kind:'前の期の調整',memo:x.memo,vendor:x.vendor,t,sum,gst,...(held>0.004?{noInvoice:true,held}:{noInvoice:false})}),from,to);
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
 const out=[],step={month:1,quarter:3,year:12}[gstAsk('period')],first=gstAsk('period')==='year'?FY_START:0;
 let [y,m]=partsOf(ymd(NOW));while((m-first+12)%step)m--; // the first month of the period now
 for(let i=0;i<8;i++){out.push(at(y,m,0));m-=step;if(m<0){m+=12;y--;}}
 return out;
}
const ddmmyyyy=t=>{const [y,m,d]=ymd(t).split('-');return d+'/'+m+'/'+y;};

const TIP={
 sales:'作業終了した予約の確定金額の合計です（作業日で数えます）。\n返金した分は引きます。\nキャンセルした予約は入りません。\nお金を受け取ったかどうかは問いません（受け取ったお金は「入金」）。\n金額は請求書と同じです（GSTを申請している業者はGST込み）。',
 collected:'期間に受け取ったお金の合計です（受け取った日で数えます）。\n返金は、返した日に引きます。',
 avg:'平均単価＝売上÷作業終了した予約の数。',
 schedule:()=>['決めた区分の期間が終わると、その期間の集計をメールで送ります。',...EVERY().map(([,l,when,what])=>'・'+l+'：'+when+'に、'+what+'の分'),'',
  '時刻は会社の時間帯（'+(companySnapshot().timezone||'')+'）です。','送り先は、スタッフでなくても入れられます（会計士など）。','',
  'メールには、今回と前の期間の数字と、集計レポートを開くボタンがあります。','添付は、PDF（集計）とCSV（予約ごとの売上'+(gstIncluded()?'・GSTの明細':'')+'）です。','',
  'この見本では、メールは送りません。','「見る」で、直近に送った分のメールを見られます。'].join('\n'),
 reportMail:'直近に送った分の見本です（この見本では送りません）。\n数字は、集計レポートで同じ期間を選んだ時と同じです。\n未収金は、送る時点の金額です（この見本では今日の金額）。\n\nPDFを押すと中身を見られます。\nCSVを押すと保存できます。',
 owed:'作業終了して、まだ受け取っていない金額です（期間によらず、今日の時点）。\n回収不能として閉じたものは入りません。\n\n期日から：請求書（1か月ごとの予約は、その月の請求）の支払いの期日を過ぎてからの日数です。期日の日が終わってから数えます。\n請求前：まだ請求書や月の請求を送っていないものです。',
 bad:'回収不能として閉じた予約の、閉じた残りの金額です（期間によらず、今日の時点）。\n未収金には入りません。\n売上はそのままです。\n取り消すと、未収金に戻ります。',
 gstAccrual:()=>'発生主義：請求書を送った日か、お金を受け取った日の、早い方の期で数えます。'+(payTiming()==='after'||payTiming()==='deposit'&&gstAsk('deposit')==='security'?'':'\n'+(payTiming()==='deposit'?'一部入金':'前払い')+'を受け取った時は、その日に予約の金額を全部数えます。')+'\n作業の後に金額が変わった時は、差の分を請求書（または領収書）の日に数えます。\n差額を返した時は、この差で数えたので、返金では減らしません。\n請求書を直した時は、最初の請求書の日のまま、新しい金額で数えます。\n無効にした請求書は数えず、受け取ったお金だけを、受け取った日の期で数えます。'+(payTiming()==='before'?'\n定期の1か月ごとは、その月の分をまとめた請求の日に数えます。':''),
 gstCash:'現金主義：お金を受け取った日の期で数えます。\n受け取っていないお金は数えません。',
 gstCommon:accrual=>'・返金：返した日の期で、GSTを減らします（調整書）。\n'+(gstAsk('deposit')==='security'&&payTiming()==='deposit'?'・一部入金：預かり金として、まだ数えません。\n作業をした時は、請求書（または領収書）の日に代金に充てて数えます。\n取り消した時は、返さなかった分を、取り消した日の期で数えます。':accrual?'・キャンセル：取り消した日の期で、売上を、残すお金（キャンセル料か、まだ返していないお金）まで減らします。':'・キャンセル：受け取ったお金は受け取った日の期で、返したお金は返した日の期で数えます。')+'\n・予約を戻した時：残したキャンセル料を、戻した日の期で取りやめます（調整書）。\n受け取ったお金は、その日にこの予約の代金として受け取ったものとして数えます。',
 gstBad:'・回収不能：閉じた日の期で、GSTを減らします。\n・支払いの期日から12か月たった未払い：閉じていなくても、12か月たった日の期で減らします。\n閉じた日と12か月の早い方で、1回だけ減らします。\n・回収：その後に受け取ったお金は、受け取った日の期で、GSTを増やします。\n前の期は直しません。\n・回収不能の取り消し：取り消した日の期で、減らした分を増やします（期日から12か月たった分は、減らしたままです）。',
 gstLock:'BAS（税の申告書）を出したら、その期の最後の日を記録します。\nその日までの数字は、記録した時のまま固まります。\n\nその後に、固めた期の予約や経費を直した時（請求書の直し・無効・返金・回収不能・受け取りの記録の直し・経費の直しなど）は、前の期を数え直しません。\n直した日の期に、「前の期の調整」の行で、差だけを数えます。\n記録していない期は、今の記録で数え直します（請求書を直した時は、最初の請求書の日のまま）。\n\n間違えて記録した時は、前の日を選び直すか、「記録しない」にします。\nその時は、外した期を今の記録で数え直します。',
 gstRule:'GST＝GST込みの金額÷11（セント単位で計算し、1セントに丸めます）',
 gstBuy:'経費の画面の「予約の経費」と「事業の経費」です（支払日で数えます。修正依頼中は除きます）。\n発生主義と現金主義のどちらも、支払日で数えます。\nGSTが含まれていない経費は、0です。\n\n$82.50（GST込み）を超える経費は、Tax invoice（GSTの書かれた領収書）がないと、GSTを差し引けません。\n「！」の付いた経費は、Tax invoiceを付けるまで、仕入れのGSTに入れません。\n申告の前に、経費の画面で領収書を付けてください。',
 gstDue:'納めるGST＝売上のGST－回収不能で減らすGST＋回収で増やすGST－仕入れのGST\nマイナスの時は、税務署（ATO）から戻ります。\n\nBAS（税の申告書）に書く前に、税理士か会計ソフトで確かめてください。',
 leads:'初めてのお客様（フラグ「新規」）の受付を、受付日で数えます。\n同じお客様は、何回受け付けても1人です。\n「予約が確定」は、そのうち予約が確定したお客様です。',
 booked:'期間に予約が確定した数です（確定した日で数えます）。\n後でキャンセルされたものも入ります。\n定期の2回目からは、同じ定期の続きなので数えません。',
 askRate:'受付の成約率＝期間に受けた受付のうち、見積書を送ったか予約が確定したもの÷期間に受けた受付。\n同じ受付どうしで比べるので、100%を超えません。\n定期の2回目からは受付に入りません。',
 backRate:'リピートの割合＝作業終了した予約のうち、前にも利用があったお客様の予約÷作業終了した予約。\n前の利用は、フラグ「利用あり」か、期間より前に作業終了した予約で見ます。',
};

function lockDialog(redraw){
 const now=gstLock()?.date||'',ends=periodEnds();
 const pick=el('select',{'aria-label':'申告した期の最後の日'},el('option',{value:''},'記録しない'),...[...new Set([...(now&&!ends.includes(now)?[now]:[]),...ends])].map(d=>el('option',{value:d},slash(d+'T12:00')+' まで')));
 pick.value=now||ends[0];
 const fp=field('申告した期の最後の日',pick,292);
 roughDialog('申告した期を記録',el('div',{class:'rough-form'},fp),{width:560,saveLabel:'記録',tip:TIP.gstLock,async onSave(){
  const v=pick.value;fp.setError('');
  if(v===now){fp.setError('変更がありません。');pick.focus();return '入力を確認してください。';}
  const back=now&&(!v||v<now);
  if(!await confirmPopup('申告した期を記録',back?[v?slash(v+'T12:00')+' までに戻しますか？':'申告した期の記録を外しますか？','外した期は、今の記録で数え直します。']:[slash(v+'T12:00')+' までを申告済みにしますか？','その日までの数字は、今のまま固まります。'],back?{}:{go:true}))return false;
  setGstLock(v||null);redraw();toast(v?slash(v+'T12:00')+' までを申告済みにしました':'申告した期の記録を外しました');}});
}
function linkDialog(redraw){
 const name=el('input',{type:'text',placeholder:'例：Instagram広告'}),f=field('媒体の名前',name,440);
 return roughDialog('リンクを作る',el('div',{class:'rough-form'},f),{width:560,saveLabel:'リンクを作る',tip:'媒体の名前を入れると、その媒体だけの印の付いた予約フォームのリンクができます。\nそのリンクを、媒体のバナーや広告の飛び先にします。\nお客様がそのリンクから予約すると、予約に媒体が残り、ここで数えます。',onSave(){
  f.setError('');const v=name.value.trim();
  if(!v){f.setError('媒体の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(media().some(m=>m.name===v)){f.setError('同じ名前の媒体があります。表のコピーから使ってください。');name.focus();return '入力を確認してください。';}
  const m=addMedium(v);redraw();copy(tagLink(m.key),m.name);}});
}
async function copy(text,name){
 try{await navigator.clipboard.writeText(text);toast(name+'のリンクをコピーしました');}
 catch{roughDialog('リンク',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'コピーできなかったため、下のリンクを選んでコピーしてください。'}),el('input',{type:'text',readonly:true,value:text,class:'rough-rep-linkbox'})),{width:560});}
}

// The CSV files: 売上 (one row per booking of the period) and GST (one row per document, payment, refund and
// expense, as an accounting program (Xero) takes them in: the date as DD/MM/YYYY, the amount with GST and the GST
// as plain numbers, and Xero's name of the tax rate). Each: {name, blob}.
const csvBlob=lines=>new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
const csvLink=f=>documentLink(el('a',{class:'rough-side rough-rep-csv',download:f.name},icon('download'),' CSVを出力'),URL.createObjectURL(f.blob));
function salesCsv(from,to){
 const list=sampleBookings().filter(b=>b.at&&inRange(b.at,from,to));
 return {name:'売上_'+from+'_'+to+'.csv',blob:csvBlob([['受付番号','予約日時','お客様','サービス','確定金額','受け取った金額','返金','回収不能','支払方法','広告の媒体','フラグ','対応状況'],
  ...list.map(b=>[b.no,when(b.at),b.name,b.service,b.status==='cancelled'?0:amount(b),round2(taken(b)),b.refunded||0,b.bad?.sum||0,[...new Set((b.pays||[]).map(p=>p.how))].join('・'),mediumName(b.via),flagName(b.flag),b.status==='cancelled'?'キャンセル':b.status])])};
}
function gstCsv(basisKey,from,to){
 const basis=BASES.find(([k])=>k===basisKey)[1];
 return {name:'GST_'+basis+'_'+from+'_'+to+'.csv',blob:csvBlob([['日付（Date）','区分（Type）','番号（Reference）','相手（Contact）','内容（Description）','GST込みの金額（Amount）','GST（Tax amount）','税区分（Tax rate）','数え方（Basis）'],
  ...gstLines(basisKey,from,to).map(x=>[ddmmyyyy(x.t),{sale:'売上',refund:'返金',cancel:'キャンセル',bad:'回収不能',recover:'回収',adjust:'前の期の調整'}[x.kind],x.ref||x.b.no,x.b.name,x.label+'：'+x.b.service,x.sum.toFixed(2),x.gst.toFixed(2),'GST on Income',basis]),
  ...gstBuys(from,to).map(x=>[ddmmyyyy(x.t),'経費',x.no||x.id,x.vendor||'',x.kind+(x.memo?'：'+x.memo:'')+(x.noInvoice?'（Tax invoiceなし）':''),x.sum.toFixed(2),x.gst.toFixed(2),x.noInvoice?'BAS Excluded':x.gst?'GST on Expenses':'GST Free Expenses',basis])])};
}

// --- 定期送信: the report sent by mail on a schedule, as Jobber's Report Scheduler app and Housecall Pro's
// scheduled reports do (仕様書/売上管理.md「定期送信」). A schedule: {id, every, time 'HH:MM' in the company's
// time zone, to [addresses]}. A send covers the period that has just ended. The demo keeps the schedules for the
// tab and sends nothing (CLAUDE.md 7項); the mail can be looked at as it would go out.
const FY_START=6; // the month (0 = January) the vendor's financial year begins: July in Australia
const monthName=m=>(((m%12)+12)%12+1)+'月';
const EVERY=()=>[['day','日','毎日','前の日'],['week','週','毎週月曜日','前の週（月〜日）'],['month','月','毎月1日','前の月'],
 ['first','上半期',monthName(FY_START+6)+'1日',monthName(FY_START)+'〜'+monthName(FY_START+5)],
 ['second','下半期',monthName(FY_START)+'1日',monthName(FY_START+6)+'〜'+monthName(FY_START+11)],
 ['year','年',monthName(FY_START)+'1日','前の年度（'+monthName(FY_START)+'〜'+monthName(FY_START+11)+'）']];
const everyOf=k=>EVERY().find(([v])=>v===k);
const SCHEDULE_STORE='rough-report-mails';
let schedules=null;
const scheduleList=()=>schedules??=(()=>{try{const kept=JSON.parse(sessionStorage.getItem(SCHEDULE_STORE)||'null');if(Array.isArray(kept))return kept;}catch{/* none kept */}
 return [{id:'RS-1',every:'month',time:'07:00',to:[companySnapshot().email||'']}];})();
const keepSchedules=()=>{try{sessionStorage.setItem(SCHEDULE_STORE,JSON.stringify(schedules));}catch{/* kept until reload */}};
// The period a send on that day covers: the day, week (Monday to Sunday), month, half or financial year just ended.
function coveredBy(every,day){
 const [y,m,d]=partsOf(day);
 if(every==='day')return [cal(y,m,d-1),cal(y,m,d-1)];
 if(every==='week'){const w=(new Date(Date.UTC(y,m,d)).getUTCDay()+6)%7;return [cal(y,m,d-w-7),cal(y,m,d-w-1)];}
 const len=every==='month'?1:every==='year'?12:6;return [cal(y,m-len,1),cal(y,m,0)];
}
const sendsOn=(every,day)=>{const [,m,d]=partsOf(day);
 return every==='day'||every==='week'&&new Date(day+'T12:00:00Z').getUTCDay()===1||d===1&&(every==='month'||(every==='year'||every==='second')&&m===FY_START||every==='first'&&m===(FY_START+6)%12);};
const companyClock=t=>new Intl.DateTimeFormat('en-GB',{timeZone:companySnapshot().timezone||undefined,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);
// The next send from now, and the last one already sent (the mail shown as the example).
function sendDay(s,next){
 const today=ymd(NOW),clock=companyClock(NOW);
 let [y,m,d]=partsOf(today);
 for(let i=0;i<800;i++){const day=cal(y,m,d+(next?i:-i));
  if(sendsOn(s.every,day)&&(day!==today||(next?s.time>clock:s.time<=clock)))return day;}
 return null;
}
const dayTime=(day,time)=>slash(day+'T12:00')+' '+time;
const coverText=(from,to)=>from===to?slash(from+'T12:00'):slash(from+'T12:00')+'〜'+slash(to+'T12:00');
// The figures of a period: those the screen shows first (概要, 人件費と利益, and GST for a business that has applied).
function reportFigures(from,to){
 const F=figures(from,to),P=profitOf(from,to),rows=[['売上',money(F.sales)],['入金',money(F.collected)],['新しい予約',F.booked.length+'件'],['経費',money(P.spent)],['人件費',money(P.staff)],['利益',money(P.profit)]];
 if(gstIncluded()){const due=round2(sum(gstLines(gstAsk('basis'),from,to),x=>x.gst)-sum(gstBuys(from,to),x=>x.gst));rows.push([due<0?'戻るGST':'納めるGST',money(Math.abs(due))]);}
 return {rows,F};
}
function reportMail(s,day){
 const e=everyOf(s.every),[from,to]=coveredBy(s.every,day),[pf,pt]=coveredBy(s.every,from);
 const now=reportFigures(from,to),was=reportFigures(pf,pt),owedNow=sum(sampleBookings(),owed),company=companySnapshot().name||'';
 const pdfName='集計レポート_'+e[1]+'_'+from+'_'+to+'.pdf';
 const files=[salesCsv(from,to),...(gstIncluded()?[gstCsv(gstAsk('basis'),from,to)]:[])];
 const figTable=()=>el('table',{class:'rough-rep-mailtable'},el('thead',{},el('tr',{},el('th',{text:'項目'}),el('th',{class:'is-num',text:'今回'}),el('th',{class:'is-num',text:'前の期間'}))),
  el('tbody',{},now.rows.map(([k,v],i)=>el('tr',{},el('td',{text:k}),el('td',{class:'is-num',text:v}),el('td',{class:'is-num',text:was.rows[i][1]}))),
   el('tr',{},el('td',{text:'未収金（送る時点）'}),el('td',{class:'is-num',text:money(owedNow)}),el('td',{class:'is-num',text:'—'}))));
 // The PDF: the same figures on one page, with the money in by payment method (Housecall Pro sends the report as a PDF).
 const pdf=()=>{const pays=now.F.pays,methods=[...new Set(pays.map(x=>x.how))].map(how=>{const l=pays.filter(x=>x.how===how);return [how,l.length,sum(l,x=>x.sum)];});
  return el('div',{class:'rough-doc-page rough-doc-a4 rough-rep-pdf'},
   el('div',{class:'rough-doc-head'},el('div',{},el('div',{class:'rough-doc-title-big',text:'集計レポート（'+e[1]+'）'}),el('div',{text:coverText(from,to)})),el('div',{class:'rough-doc-issuer',text:company})),
   el('div',{class:'rough-doc-caption',text:'集計'}),figTable(),
   el('div',{class:'rough-doc-caption',text:'入金（支払方法別）'}),
   el('table',{class:'rough-doc-table'},el('thead',{},el('tr',{},el('th',{text:'支払方法'}),el('th',{text:'件数'}),el('th',{text:'金額'}))),
    el('tbody',{},methods.length?methods.map(([h,n,v])=>el('tr',{},el('td',{text:h}),el('td',{text:n+'件'}),el('td',{text:money(v)}))):el('tr',{},el('td',{text:'この期間の入金はありません。'}),el('td'),el('td')))),
   el('p',{class:'rough-doc-note',text:'作成：'+dayTime(day,s.time)+'（'+(companySnapshot().timezone||'')+'）'}));};
 const openPdf=()=>roughDialog(pdfName,el('div',{class:'rough-rep-pdfbox'},pdf()),{width:780});
 const attach=el('div',{class:'rough-rep-attach'},
  button([icon('file-pdf'),' '+pdfName],openPdf,{class:'rough-link-button'}),
  ...files.map(f=>documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),URL.createObjectURL(f.blob))));
 return el('div',{class:'rough-mail rough-rep-mail'},
  el('div',{class:'rough-mail-head'},el('div',{text:'宛先：'+s.to.join(', ')}),el('div',{text:'件名：集計レポート（'+e[1]+'）'+coverText(from,to)}),el('div',{text:'送信：'+dayTime(day,s.time)})),
  el('p',{class:'rough-mail-text',text:company+'の'+coverText(from,to)+'の集計です。'}),
  figTable(),
  el('div',{class:'rough-mail-links'},el('a',{class:'rough-mail-button',href:'#/reports/?rough=1',text:'集計レポートを開く'})),
  el('div',{class:'rough-mail-sep',text:'添付'}),attach,
  el('p',{class:'rough-mail-foot',text:'このメールは、集計レポートの定期送信で送っています。送り先・時刻の変更や停止は、集計レポートの「定期送信」からできます。'}));
}
const scheduleName=s=>{const e=everyOf(s.every);return e[1]+'：'+e[3]+'・'+s.time;};
function scheduleDialog(){
 const box=el('div',{class:'rough-rep-sched'});
 const draw=()=>{const list=scheduleList();
  box.replaceChildren(el('div',{class:'rough-rep-schedhead'},button([icon('plus'),' 追加'],()=>editSchedule(null,draw),{class:'primary'})),
   table([['区分'],['次に送る日時'],['送り先'],['メール'],['','rough-rep-act']],list.map(s=>{const e=everyOf(s.every),next=sendDay(s,true);
    return el('tr',{},el('td',{text:e[1]}),el('td',{text:next?dayTime(next,s.time):'—'}),el('td',{},clipText(s.to.join(', '))),
     el('td',{},button('見る',()=>{const day=sendDay(s,false);roughDialog('メールの見本',reportMail(s,day),{width:680,tip:TIP.reportMail});},{class:'rough-rep-open'})),
     el('td',{class:'rough-rep-act'},button(icon('edit'),()=>editSchedule(s,draw),{class:'rough-icon-button',title:'変更','aria-label':'変更'}),
      button(icon('trash'),async()=>{if(!await askDelete(scheduleName(s)))return;schedules=list.filter(x=>x!==s);keepSchedules();draw();toast('定期送信を削除しました');},{class:'rough-icon-button rough-icon-delete',title:'削除','aria-label':'削除'})));}),
    'まだありません。「追加」から、送る区分と送り先を決めます。'));};
 draw();
 roughDialog('定期送信',box,{width:760,tip:TIP.schedule()});
}
const MAIL_RE=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
function editSchedule(s,redraw){
 const every=el('select',{'aria-label':'区分'},EVERY().map(([v,l,,c])=>el('option',{value:v},l+'：'+c)));every.value=s?.every||'month';
 const time=el('input',{type:'time',step:'900','aria-label':'送る時刻'});time.value=s?.time||'07:00';
 const rows=el('div',{class:'rough-rep-tolist'});
 const addTo=v=>{const x=el('input',{type:'email',placeholder:'name@example.com','aria-label':'送り先のメールアドレス'});x.value=v||'';
  const row=el('div',{class:'rough-rep-torow'},x,button(icon('times'),()=>{if(rows.children.length>1)row.remove();else x.value='';},{class:'rough-icon-button',title:'外す','aria-label':'外す'}));rows.append(row);return x;};
 (s?.to?.length?s.to:[companySnapshot().email||'']).forEach(addTo);
 const more=button([icon('plus'),' 送り先を足す'],()=>addTo('').focus(),{class:'rough-link-button rough-rep-more'});
 const next=el('p',{class:'root-setting-help'});
 const sync=()=>{const d=sendDay({every:every.value,time:time.value||'00:00'},true);if(!d){next.textContent='';return;}const [f,t]=coveredBy(every.value,d);next.textContent='次に送る日時：'+dayTime(d,time.value||'—')+'（'+coverText(f,t)+'の分）';};
 every.addEventListener('change',sync);time.addEventListener('input',sync);sync();
 const fe=field('区分',every,292),ft=field('送る時刻',time,292,null,'会社の時間帯（'+(companySnapshot().timezone||'')+'）の時刻です。'),fto=field('送り先',el('div',{},rows,more),600,null,'メールアドレスは、スタッフでなくても入れられます（会計士など）。\n1つの欄に1つずつ入れます。');
 const body=el('div',{class:'rough-form rough-rep-schedform'},el('div',{class:'root-setting-row'},fe,ft),next,fto);
 roughDialog(s?'定期送信を変更':'定期送信を追加',body,{width:680,onSave(){
  ft.setError('');fto.setError('');
  if(!time.value){ft.setError('時刻を入れてください。');time.focus();return '入力を確認してください。';}
  const boxes=[...rows.querySelectorAll('input')],vals=boxes.map(x=>x.value.trim()),bad=boxes.find((x,i)=>vals[i]&&!MAIL_RE.test(vals[i]));
  if(bad){fto.setError('メールアドレスの形を確かめてください：'+bad.value.trim());bad.focus();return '入力を確認してください。';}
  const to=[...new Set(vals.filter(Boolean))];
  if(!to.length){fto.setError('送り先のメールアドレスを入れてください。');boxes[0].focus();return '入力を確認してください。';}
  const next={every:every.value,time:time.value,to};
  if(s)Object.assign(s,next);else schedules=[...scheduleList(),{id:'RS-'+Date.now(),...next}];
  keepSchedules();redraw();toast(s?'定期送信を変更しました':'定期送信を追加しました');}});
}

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports'});
 const [f0,t0]=rangeOf('month');
 const TABS=()=>[['sales','概要'],['ads','広告の媒体'],['labour','人件費と利益'],...(gstIncluded()?[['gst','GST']]:[])];
 const view={preset:'month',from:f0,to:t0,tab:TABS().some(([k])=>k===query.get('tab'))?query.get('tab'):'sales',by:null,src:'tag',basis:gstAsk('basis'),chosen:false};
 const basPeriod=()=>{if(view.chosen)return;view.preset=BAS_PRESET[gstAsk('period')];[view.from,view.to]=rangeOf(view.preset);preset.value=view.preset;from.value=view.from;to.value=view.to;};
 const preset=el('select',{'aria-label':'期間'},PRESETS.map(([v,l])=>el('option',{value:v},l)));preset.value=view.preset;
 const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to});
 preset.addEventListener('change',()=>{view.preset=preset.value;view.chosen=true;if(view.preset!=='custom'){[view.from,view.to]=rangeOf(view.preset);from.value=view.from;to.value=view.to;}view.by=null;paint();});
 const typed=()=>{if(!from.value||!to.value)return;view.chosen=true;view.from=from.value;view.to=to.value;view.preset='custom';preset.value='custom';view.by=null;paint();};
 from.addEventListener('change',typed);to.addEventListener('change',typed);
 const tabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'集計の種類'}),body=el('div',{class:'rough-rep-body'});
 const csvSlot=el('span'),basisSlot=el('div',{class:'rough-rep-basis'});
 const bar=el('div',{class:'filters rough-rep-bar'},el('span',{class:'rough-exp-period'},preset,from,'〜',to),tabs,csvSlot,role==='company_admin'?button([icon('envelope'),' 定期送信'],scheduleDialog,{class:'rough-side rough-rep-csv rough-rep-sendbtn'}):null);
 const prev=()=>before(view.preset,view.from,view.to);
 function csv(){
  if(view.tab==='gst')return csvLink(gstCsv(view.basis,view.from,view.to));
  return csvLink(salesCsv(view.from,view.to));
 }

 // 概要: the figures of money (売上・入金・平均単価・未収金) and of work (お客様・予約・成約・リピート), then
 // the charts and tables behind them.
 function sales(){
  const F=figures(view.from,view.to),p=prev(),P=p?figures(...p):{};
  const was=k=>p?P[k]:undefined;
  const doneCols=[...BK,['作業日',b=>slash(b.at)],['サービス',b=>clipText(b.service)],['確定金額',b=>money(amount(b)),'is-num'],['返金',b=>b.refunded?money(b.refunded):'—','is-num'],['売上',b=>money(earned(b)),'is-num']];
  const owedList=F.all.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)),owedTotal=sum(owedList,owed);
  const tiles=el('div',{class:'dashboard-kpis rough-rep-kpis'},
   tile('売上',money(F.sales),versus(F.sales,was('sales'),money),()=>drill('売上',TIP.sales,F.done,doneCols)),
   tile('入金',money(F.collected),versus(F.collected,was('collected'),money),()=>drill('入金',TIP.collected,F.pays,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>money(x.sum),'is-num']])),
   tile('平均単価',F.avg==null?'—':money(F.avg),versus(F.avg,was('avg'),money),()=>drill('平均単価',TIP.avg+'\n\n'+TIP.sales,F.done,doneCols)),
   tile('未収金',money(owedTotal),new Set(owedList.map(b=>b.id)).size+'人のお客様（今日の時点）',()=>drill('未収金',TIP.owed,owedList,[...BK,['期日',b=>{const d=dueOf(b);return d==null?'—':slash(d);}],['期日から',b=>lateText(b),'is-num'],['未収金',b=>money(owed(b)),'is-num']])),
   tile('新しいお客様',F.leads.length+'人',versus(F.leads.length,was('leads')?.length,n=>n+'人'),()=>drill('新しいお客様',TIP.leads,F.leads,[...BK,['受付日',b=>slash(b.got)],['予約',b=>bookedAt(b)?'確定':'まだ']])),
   tile('新しい予約',F.booked.length+'件',versus(F.booked.length,was('booked')?.length,n=>n+'件'),()=>drill('新しい予約',TIP.booked,F.booked,[...BK,['確定した日',b=>slash(bookedAt(b))],['予約日時',b=>b.at?slash(b.at):'—'],['金額',b=>money(amount(b)),'is-num']])),
   tile('受付の成約率',pctText(F.askRate),versus(F.askRate,was('askRate'),pctText),()=>drill('受付の成約率',TIP.askRate,F.asked,[...BK,['受付日',b=>slash(b.got)],['見積書',b=>quoteSent(b)?'送った':'—'],['予約',b=>bookedAt(b)?'確定':'—']])),
   tile('リピートの割合',pctText(F.backRate),versus(F.backRate,was('backRate'),pctText),()=>drill('リピートの割合',TIP.backRate,F.done,[...BK,['作業日',b=>slash(b.at)],['前の利用',b=>F.back.includes(b)?'あり':'なし']])));

  // 売上の推移: finished work by day or month, with booked work not yet finished on top.
  const by=view.by||((Date.parse(view.to)-Date.parse(view.from))/DAY>62?'month':'day');
  const key=t=>by==='day'?ymd(t):ymd(t).slice(0,7),slots=[];
  for(let day=view.from;day<=view.to&&slots.length<400;){const [y,m,d]=partsOf(day),k=key(day);if(!slots.includes(k))slots.push(k);day=by==='day'?cal(y,m,d+1):cal(y,m+1,1);}
  const plan=F.all.filter(b=>b.at&&!isDone(b)&&b.status!=='cancelled'&&statusOf(b)==='fixed'&&inRange(b.at,view.from,view.to));
  const bySlot=new Map(slots.map(k=>[k,{n:0,sum:0,plan:0}]));
  for(const b of F.done){const s=bySlot.get(key(b.at));if(s){s.n++;s.sum=round2(s.sum+earned(b));}}
  for(const b of plan){const s=bySlot.get(key(b.at));if(s)s.plan=round2(s.plan+amount(b));}
  const points=slots.map(k=>({label:k.replaceAll('-','/'),short:by==='day'?String(Number(k.slice(8))):Number(k.slice(5))+'月',value:bySlot.get(k).sum,plan:bySlot.get(k).plan}));
  const byTabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'まとめ方'},[['day','日別'],['month','月別']].map(([v,l])=>button(l,()=>{view.by=v;paint();},{class:'rough-dash-tab'+(v===by?' is-on':''),role:'tab','aria-selected':String(v===by)})));
  const trend=card(by==='day'?'日別の売上':'月別の売上',byTabs,el('div',{},
   el('div',{class:'rough-rep-legend'},el('span',{class:'is-done',text:'売上（作業終了）'}),el('span',{class:'is-plan',text:'予定（確定して作業前）'})),
   columns(points,money),
   el('div',{class:'rough-rep-scroll'},table([['日付'],['作業終了','is-num'],['売上','is-num'],['予定','is-num']],slots.filter(k=>bySlot.get(k).n||bySlot.get(k).plan).map(k=>{const s=bySlot.get(k);return el('tr',{},el('td',{text:k.replaceAll('-','/')}),num(s.n+'件'),num(money(s.sum)),num(s.plan?money(s.plan):'—'));}),'この期間の売上と予定はありません。'))),
   '売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）。\n予定：予約が確定して、まだ作業終了していない予約の金額（予約日時で数えます）。');

  // 入金（支払方法別）: the money in, and each method's share of it.
  const gross=sum(F.pays.filter(x=>x.sum>0),x=>x.sum);
  const methods=[...new Set(F.pays.map(x=>x.how))].map(how=>{const l=F.pays.filter(x=>x.how===how);return {label:how,value:sum(l,x=>x.sum),n:l.length};}).sort((a,b)=>b.value-a.value);
  const payCard=card('入金（支払方法別）',null,el('div',{},el('p',{class:'rough-rep-big',text:money(F.collected)}),bars(methods,x=>x.n+'件・'+money(x.value)+(x.value>0&&gross?'（'+pct(x.value,gross)+'%）':''))),'期間に受け取ったお金を、支払方法ごとに分けます（受け取った日で数えます）。\n割合は、返金を引く前の受け取った金額に対するものです。');
  // 未収金の経過日数
  // Housecall Pro's buckets (before due, 1–30, 31–60, over 60 days past due); 請求前 last, so the rows above stay put.
  const buckets=[['期日の前',b=>lateOf(b)!=null&&lateOf(b)<=0],['1〜30日',b=>lateOf(b)>0&&lateOf(b)<=30],['31〜60日',b=>lateOf(b)>30&&lateOf(b)<=60],['61日以上',b=>lateOf(b)>60],['請求前',b=>lateOf(b)==null]].map(([label,ok])=>{const l=owedList.filter(ok);return {label,value:sum(l,owed),n:l.length};});
  // 回収不能 (Jobber's Bad debt report: every invoice in bad debt status).
  const badList=F.all.filter(b=>b.bad).sort((x,y)=>y.bad.t-x.bad.t),badTotal=sum(badList,b=>b.bad.sum);
  const badLine=badList.length?opener(money(badTotal)+'（'+badList.length+'件）',()=>drill('回収不能',TIP.bad,badList,[...BK,['閉じた日',b=>slash(b.bad.t)],['確定金額',b=>money(amount(b)),'is-num'],['受け取り済み',b=>money(round2(taken(b))),'is-num'],['回収不能',b=>money(b.bad.sum),'is-num']])):money(0);
  const ageCard=card('未収金の経過日数',null,el('div',{},bars(buckets,x=>x.n+'件・'+money(x.value)),
   owedList.length?el('div',{class:'rough-rep-top'},el('h4',{class:'rough-rep-sub',text:'未収金の多いお客様'}),owedList.slice(0,3).map(b=>el('div',{class:'rough-rep-topline'},noLink(b),clipText(b.name),el('span',{class:'rough-rep-topnum',text:money(owed(b))})))):null,
   facts([['回収不能',badLine]])),
   TIP.owed+'\n\n'+TIP.bad);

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
   const kinds=[['1回だけ',visits.filter(b=>!b.series)],['定期',visits.filter(b=>b.series)]].map(([label,l])=>({label,value:sum(l,amount),n:l.length}));
   const [ny,nm]=partsOf(ymd(NOW)),lm=[at(ny,nm-1,1),at(ny,nm,0)],pm=[at(ny,nm-2,1),at(ny,nm-1,0)];
   const recDone=([a,b])=>sum(F.all.filter(x=>x.series&&isDone(x)&&inRange(x.at,a,b)),earned);
   recCard=card('1回だけと定期',null,el('div',{},bars(kinds,x=>x.n+'件・'+money(x.value)),facts([['先月の定期の売上',money(recDone(lm))+'（前の月 '+money(recDone(pm))+'）']])),
    '期間に予約日時がある予約（確定・作業終了）を、1回だけと定期に分けます（件数と金額）。\n先月の定期の売上＝先月に作業終了した定期の売上（期間によらず、先月と前の月）。');
  }

  // スタッフ別: finished work per person; a team's booking is shared equally among its members.
  const per=new Map();
  for(const b of F.done){const c=crew(b);for(const p of c){const s=per.get(p)||{n:0,sum:0,list:[]};s.n+=1/c.length;s.sum+=earned(b)/c.length;s.list.push(b);per.set(p,s);}}
  const staffRows=[...per].map(([name,s])=>({name,n:Math.round(s.n*10)/10,sum:round2(s.sum),list:s.list})).sort((a,b)=>b.sum-a.sum);
  const staffCard=card(soloStaff()?'自分の売上':'スタッフ別',null,table([['スタッフ'],['作業終了','is-num'],['売上','is-num'],['平均単価','is-num']],
   staffRows.map(r=>el('tr',{},el('td',{},opener(r.name,()=>drill(r.name+'の作業終了','チームの予約は、メンバーで同じ割合に分けて数えます（2人なら半分ずつ）。',r.list,[...BK,['作業日',b=>slash(b.at)],['割り当て',b=>clipText(b.staff)],['売上',b=>money(earned(b)),'is-num'],['この人の分',b=>money(round2(earned(b)/crew(b).length)),'is-num']]))),num(count(r.n)),num(money(r.sum)),num(r.n?money(round2(r.sum/r.n)):'—'))),
   'この期間に作業終了した予約はありません。'),'作業終了した予約の売上を、割り当てたスタッフごとに数えます（作業日で数えます）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件と売上の半分ずつ）。\n平均単価＝売上÷作業終了。','rough-rep-wide');

  // サービス別: booked, finished and (with quotes) quoted, per service.
  const services=[...new Set([...F.booked,...F.done,...F.sentQ].map(b=>b.service))];
  const svcRows=services.map(s=>{const bk=F.booked.filter(b=>b.service===s),dn=F.done.filter(b=>b.service===s),q=F.sentQ.filter(b=>b.service===s);return {s,bk,dn,q,sales:sum(dn,earned)};}).sort((a,b)=>b.sales-a.sales||b.bk.length-a.bk.length);
  const svcHeads=[['サービス'],['予約','is-num'],['予約の金額','is-num'],['作業終了','is-num'],['売上','is-num'],...(quoteOn()?[['見積書','is-num'],['見積書の金額','is-num']]:[])];
  const svcCard=card('サービス別',null,table(svcHeads,svcRows.map(r=>el('tr',{},el('td',{},opener(r.s,()=>drill(r.s,'このサービスの、期間に確定した予約と作業終了した予約です。',[...new Set([...r.bk,...r.dn])],[...BK,['予約日時',b=>b.at?slash(b.at):'—'],['作業終了',b=>r.dn.includes(b)?'済み':'—'],['金額',b=>money(amount(b)),'is-num']]))),
    num(r.bk.length+'件'),num(money(sum(r.bk,amount))),num(r.dn.length+'件'),num(money(r.sales)),...(quoteOn()?[num(r.q.length+'件'),num(money(sum(r.q,b=>b.quote)))]:[]))),'この期間の予約はありません。'),
   '予約：期間に予約が確定した数と金額。\n作業終了・売上：期間に作業終了した数と売上。'+(quoteOn()?'\n見積書：期間に送った見積書の数と金額。':''),'rough-rep-wide');

  return [tiles,el('div',{class:'rough-rep-grid'},trend,el('div',{class:'rough-rep-stack'},payCard,ageCard)),
   el('div',{class:'rough-rep-two'},funnel,el('div',{class:'rough-rep-stack'},flagCard,recCard)),staffCard,svcCard];
 }

 // 広告の媒体: per medium (or per the customer's own answer), the requests received in the period and
 // what came of them; 広告費 from 経費. ROI＝(予約の金額－広告費)÷広告費, ROAS＝予約の金額÷広告費 (Housecall Pro's job revenue of the attributed jobs).
 function ads(){
  const tag=view.src==='tag';
  const rowsFor=(from,to,tag)=>{
   const sourceOf=tag?b=>b.via||'':b=>b.found||'未回答';
   const asked=sampleBookings().filter(b=>!laterVisit(b)&&inRange(b.got,from,to)),spend=adSpend(from,to);
   const keys=tag?[...media().map(m=>m.key),'']:[...new Set(asked.map(sourceOf))].sort((a,b)=>asked.filter(x=>sourceOf(x)===b).length-asked.filter(x=>sourceOf(x)===a).length);
   return keys.map(k=>{const list=asked.filter(b=>sourceOf(b)===k),jobs=list.filter(b=>b.status!=='cancelled'&&bookedAt(b)!=null),revenue=sum(jobs,earned),cost=tag&&k?spend[k]||0:null;
    return {k,list,jobs,revenue,cost,avg:jobs.length?round2(revenue/jobs.length):null};});
  };
  const roi=(r,c)=>c?Math.round((r-c)/c*100):null,roas=(r,c)=>c?Math.round(r/c*10)/10:null;
  const total=rows=>{const paid=rows.filter(r=>r.cost);const c=sum(paid,r=>r.cost),r=sum(paid,r=>r.revenue);return {cost:c,revenue:r,roi:roi(r,c),roas:roas(r,c)};};
  // The summary is always the tagged media (広告費 belongs to them), whichever way the table counts.
  const rows=rowsFor(view.from,view.to,tag),p=prev(),T=total(tag?rows:rowsFor(view.from,view.to,true)),was=p?total(rowsFor(...p,true)):null;
  const w=k=>was?was[k]:undefined,roiText=v=>v==null?'—':(v>0?'+':'')+v+'%',roasText=v=>v==null?'—':v+'倍';
  const tiles=el('div',{class:'dashboard-kpis rough-rep-kpis'},
   tile('広告費',money(T.cost),versus(T.cost,w('cost'),money),null),
   tile('予約の金額',money(T.revenue),versus(T.revenue,w('revenue'),money),null),
   tile('ROI',roiText(T.roi),versus(T.roi,w('roi'),roiText),null),
   tile('ROAS',roasText(T.roas),versus(T.roas,w('roas'),roasText),null));
  const srcTabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'数え方'},[['tag','リンクの印'],['answer','お客様の答え']].map(([v,l])=>button(l,()=>{view.src=v;paint();},{class:'rough-dash-tab'+(v===view.src?' is-on':''),role:'tab','aria-selected':String(v===view.src)})));
  const name=k=>tag?mediumName(k):k;
  const trs=rows.map(r=>{const m=tag?media().find(x=>x.key===r.k):null;
   return el('tr',{},el('td',{},opener(name(r.k),()=>drill(name(r.k),'この'+(tag?'媒体のリンク':'答え')+'から、期間に受けた受付です（受付日で数えます）。',r.list,[...BK,['受付日',b=>slash(b.got)],['予約',b=>b.status==='cancelled'?'キャンセル':bookedAt(b)?'確定':'—'],['予約の金額',b=>b.status!=='cancelled'&&bookedAt(b)?money(earned(b)):'—','is-num']]))),
    num(r.cost==null?'—':money(r.cost)),num(r.list.length+'件'),num(r.jobs.length+'件'),num(r.avg==null?'—':money(r.avg)),num(money(r.revenue)),num(roiText(roi(r.revenue,r.cost))),num(roasText(roas(r.revenue,r.cost))),
    el('td',{class:'rough-rep-acts'},m?el('div',{class:'rough-actions'},
     button(icon('copy'),()=>copy(tagLink(m.key),m.name),{class:'rough-icon-button','aria-label':m.name+'のリンクをコピー',title:'リンクをコピー'}),
     button(icon('trash'),async()=>{if(!await askDelete(m.name))return;removeMedium(m);paint();toast('媒体を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':m.name+'を削除',title:'媒体を削除'})):null));});
  const chart=bars(rows.map(r=>({label:name(r.k),value:r.jobs.length,n:r.list.length,revenue:r.revenue})),x=>x.n+'件→'+x.value+'件・'+money(x.revenue));
  return [tiles,el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},'媒体ごと',infoTip('期間に受けた受付を、'+(tag?'お客様が押して来たリンクの印':'お客様の答え（当社を知ったきっかけ）')+'で分けます（受付日で数えます）。\n\n確定した予約：そのうち、予約が確定した数です（キャンセルは除きます）。\n予約の金額：その予約の確定金額です（返金は引きます。作業前の予約も入ります）。\n平均単価＝予約の金額÷確定した予約\n広告費：経費で、種類を「広告」にして媒体を選んだものの合計です（リンクの印だけ）。\nROI＝（予約の金額－広告費）÷広告費\nROAS＝予約の金額÷広告費\n\nリンクを押した後に電話で予約した人や、紹介の人は「'+DIRECT+'」になります。','媒体ごとの説明'),srcTabs),
     el('span',{class:'rough-rep-tools'},el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),button([icon('plus'),' リンクを作る'],()=>linkDialog(paint),{class:'primary'}))),
    el('h4',{class:'rough-rep-sub',text:'受付→確定した予約'}),chart,
    el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table rough-rep-ads'},
     el('thead',{},el('tr',{},[[tag?'媒体':'答え'],['広告費','is-num'],['受付','is-num'],['確定した予約','is-num'],['平均単価','is-num'],['予約の金額','is-num'],['ROI','is-num'],['ROAS','is-num'],['']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),el('tbody',{},trs))))];
 }
 // 人件費と利益: counted by profitOf (above), the same as the AI's answers.
 function labour(){
  const {sales,spent,staff,profit,rows}=profitOf(view.from,view.to);
  const tip='勤怠から、期間のうち今日までの分を数えます。\n・勤務開始・終了を押した日：その時刻（実績）\n・押していない日：予定の勤務\n\n時給：働いた時間×時給\n日当：出勤日数×日当\n月給：数えた日数の分だけ（その月の日数で割ります）\n\n名簿から削除したスタッフも、削除した日までの勤務を、削除した時の給与で数えます。\n給与の残っていない人は「—」で、人件費の合計に入りません。\n\n数え方は叩き台です。売上管理を作る時に決めます。';
  return [el('div',{class:'dashboard-kpis rough-rep-kpis'},[['売上',money(sales)],['経費',money(spent)],['人件費',money(staff)],['利益',money(profit)]].map(([k,v])=>el('article',{class:'dashboard-kpi'+(k==='利益'&&profit<0?' is-minus':'')},el('small',{text:k}),el('strong',{text:v})))),
   el('div',{class:'rough-rep-two'},
    card('売上・経費・人件費・利益',null,bars([['売上',sales],['経費',spent],['人件費',staff],['利益',profit]].map(([label,value])=>({label,value})),x=>money(x.value)),'利益＝売上－経費－人件費\n売上：作業終了した予約の確定金額です（作業日で数え、返金は引きます）。\n経費：経費の画面の「予約の経費」と「事業の経費」の合計です（支払日で数えます。修正依頼中は除きます）。'),
    card(soloStaff()?'自分の人件費':'スタッフ別の人件費',null,bars(rows.map(r=>({label:r.s.name+(r.s.former?'（削除済み）':''),value:r.cost||0,none:r.cost==null})),x=>x.none?'—':money(x.value)),tip)),
   card(soloStaff()?'自分の勤務':'スタッフ別の勤務',null,table([['スタッフ'],['払い方'],['単価','is-num'],['出勤日数','is-num'],['働いた時間','is-num'],['人件費','is-num']],rows.map(r=>el('tr',{},el('td',{},clipText(r.s.name+(r.s.former?'（削除済み）':''))),el('td',{text:r.s.pay?PAY_HOW[r.s.pay.how]:'—'}),num(r.s.pay?money(r.s.pay.rate):'—'),num(r.w.days+'日'),num(r.w.hours+'時間'),num(r.cost==null?'—':money(r.cost)))),'スタッフがいません。'),tip,'rough-rep-wide')];
 }
 // GST: the sales of the chosen view (発生主義・現金主義) and the purchases, then what is to be paid.
 function gst(){
  const accrual=view.basis==='accrual',lines=gstLines(view.basis,view.from,view.to),buys=gstBuys(view.from,view.to);
  const kinds=[['sale','売上'],['refund','返金'],['cancel','キャンセル'],...(lines.some(x=>x.kind==='adjust')?[['adjust','前の期の調整']]:[])];
  const debt=x=>x.kind==='bad'||x.kind==='recover',sold=lines.filter(x=>!debt(x)),bad=lines.filter(x=>x.kind==='bad'),back=lines.filter(x=>x.kind==='recover');
  const salesSum=sum(sold,x=>x.sum),salesGst=sum(sold,x=>x.gst),badGst=sum(bad,x=>x.gst),backGst=sum(back,x=>x.gst),buyGst=sum(buys,x=>x.gst),due=round2(salesGst+badGst+backGst-buyGst);
  const lineCols=[['日付',x=>slash(x.t)],['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['内容',x=>clipText(x.label)],['GST込み',x=>money(x.sum),'is-num'],['GST',x=>money(x.gst),'is-num']];
  const salesTip=(accrual?TIP.gstAccrual():TIP.gstCash)+'\n\n'+TIP.gstCommon(accrual)+(accrual?'\n'+TIP.gstBad:'')+'\n\n'+TIP.gstRule;
  const buyCols=[['支払日',x=>slash(x.t)],['経費',x=>el('a',{href:expenseHrefOf(x),text:x.no||'事業の経費'})],['種類',x=>clipText(x.kind)],['金額',x=>money(x.sum),'is-num'],['GST',x=>x.noInvoice?el('span',{class:'rough-exp-warn',title:'Tax invoiceがないので差し引けません',text:'！'+money(x.held)}):x.gst?money(x.gst):'—','is-num']];
  const buyTip=TIP.gstBuy+'\n\n'+TIP.gstRule;
  const dueRows=[['売上のGST',money(salesGst)],...(accrual?[['回収不能で減らすGST',money(badGst)],...(back.length?[['回収で増やすGST',money(backGst)]]:[])]:[]),['仕入れのGST',money(-buyGst)],[due<0?'戻るGST':'納めるGST',el('strong',{text:money(Math.abs(due))})]];
  const tiles=el('div',{class:'dashboard-kpis rough-rep-kpis'},
   tile('GSTのかかる売上',money(salesSum),'GST込み・'+sold.length+'件',()=>drill('GSTのかかる売上',salesTip,sold,lineCols)),
   tile('売上のGST',money(salesGst),accrual&&back.length?'回収不能と回収で '+money(round2(badGst+backGst)):accrual&&bad.length?'回収不能で '+money(badGst):'\u00a0',()=>drill('売上のGST',salesTip,lines,lineCols)),
   tile('仕入れのGST',money(buyGst),buys.length+'件の経費',()=>drill('仕入れのGST',buyTip,buys,buyCols)),
   tile(due<0?'戻るGST':'納めるGST',money(Math.abs(due)),'',()=>roughDialog(due<0?'戻るGST':'納めるGST',el('div',{class:'rough-rep-drill rough-rep-due'},facts(dueRows)),{width:560,tip:TIP.gstDue})));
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
  return [tiles,el('div',{class:'rough-rep-two rough-rep-gst'},saleCard,buyCard)];
 }
 function paint(){
  if(view.tab==='gst'&&!gstIncluded())view.tab='sales';
  const lock=view.tab==='gst'?gstLock():null;
  basisSlot.replaceChildren(...(view.tab==='gst'?[el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'数え方'},BASES.map(([v,l])=>button(l,()=>{view.basis=v;paint();},{class:'rough-dash-tab'+(v===view.basis?' is-on':''),role:'tab','aria-selected':String(v===view.basis)}))),
   el('span',{class:'rough-rep-lock'},el('span',{text:lock?'申告済み：'+slash(lock.date+'T12:00')+' まで':'申告済みの期：なし'}),role==='company_admin'?button('申告した期を記録',()=>lockDialog(paint)):null)]:[]));
  tabs.replaceChildren(...TABS().map(([v,l])=>button(l,()=>{view.tab=v;if(v==='gst')basPeriod();paint();},{class:'rough-dash-tab'+(v===view.tab?' is-on':''),role:'tab','aria-selected':String(v===view.tab)})));
  const old=csvSlot.querySelector('a');if(old)URL.revokeObjectURL(old.href);
  csvSlot.replaceChildren(csv());
  body.replaceChildren(...(view.tab==='sales'?sales():view.tab==='ads'?ads():view.tab==='gst'?gst():labour()));
 }
 // The vendor's GST answers, changed here only to look at each way (in production they come from the hearing sheet).
 const asks=gstIncluded()?GST_ASKS.map(a=>{const x=el('select',{'aria-label':a.label},a.choices.map(([v,l])=>el('option',{value:v},l)));x.value=gstAsk(a.key);
  x.addEventListener('change',()=>{setGstAsk(a.key,x.value);if(a.key==='basis')view.basis=x.value;if(a.key==='period'&&view.tab==='gst'){view.chosen=false;basPeriod();}paint();});
  return el('label',{class:'rough-rep-ask'},a.label,x);}):[];
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：集計レポート'}),...(asks.length?[el('span',{class:'rough-rep-asks'},'業者の答え（確認用）：',...asks)]:[])),bar,basisSlot,body);
 if(view.tab==='gst')basPeriod();
 paint();
 const events=['rough-ads','rough-expenses','vendor-settings','rough-shifts','rough-staff'],onChange=()=>paint();
 events.forEach(e=>addEventListener(e,onChange));
 return {title:'集計レポート',titleIcon:'chart-bar',node,mount(){},dispose(){events.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

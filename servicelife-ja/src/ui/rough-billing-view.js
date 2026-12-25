import {headInfo} from './rough-head.js';
import {PAY} from './rough-bell-kinds.js';
import {round2} from './rough-cents.js';
import {searchBox} from './rough-search.js';
import {el,button} from './elements.js';
import {copyable} from './rough-pick-text.js';
import {countCards} from './rough-cards.js';
import {listPager} from './rough-pager.js';
import {findButton,findCount,findDialog} from './rough-find.js';
import {MORE_HEAD,moreCell,pdfButton} from './rough-due-parts.js';
import {accessOf,clipText} from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {invoiceRows} from './rough-reports-view.js';
import {people} from './rough-customers-data.js';
import {customerHref} from './rough-customers-parts.js';
import {isAdmin} from './rough-chores.js';
import {oldRows,oldActs,billCsv} from './rough-billing-csv.js';

// 請求・入金管理: one row for each thing the customer was asked to pay (an invoice or a receipt, a month's bill, or the payment asked
// before the work), as Housecall Pro's Invoices (https://help.housecallpro.com/en/articles/8959660-invoice-list-view) and Jobber's
// invoices list with its counts and sums on top (https://help.getjobber.com/en/articles/invoices-list-page-and-key-metrics/).
// Every number is read from 予約一覧 and 集計レポート (invoiceRows, moneyDues, owedBack, the payments and refunds on the booking); nothing
// is priced here. Added up, the rows are those records once each:
//  残り = owedOf of every booking + what is asked before the work; 返金 = every refund; 未返金 = owedBack.
// A booking not asked for yet has no row, and what is left to ask for after a deposit is not in 残り.
const {sampleBookings,moneyDues,monthBills,money,taken,left,payOf,owedBack,owedOf,papersOf,statusOf,docNo,openDoc,bookingHref,scheduleActs}=booking;
const sum=(list,f)=>round2(list.reduce((n,x)=>n+f(x),0)),some=n=>n>0.004;
const WEEK='日月火水木金土';
const dateCell=t=>{if(t==null)return '—';const d=new Date(t),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
const dayOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};

// The marks are 予約一覧's 支払い, with 期日切れ apart from 未精算 (Housecall Pro: Due, Past Due).
const STATES={late:[PAY.late,'is-fix'],wait:[PAY.open,'is-wait'],owe:[PAY.owe,'is-fix'],part:[PAY.part,'is-ok'],paid:[PAY.paid,'is-paid'],refund:[PAY.back,'is-back'],bad:[PAY.bad,'is-cancel'],void:[PAY.void,'is-cancel']};
const MARKS={[PAY.paid]:'paid',[PAY.part]:'part',[PAY.bad]:'bad',[PAY.void]:'void',[PAY.owe]:'owe',[PAY.back]:'refund'};
// What is to be acted on comes first: past due (the oldest first), money to give back, still to be paid (the nearest due day first),
// money given back, then the rest from the newest.
const RANK={late:0,owe:1,wait:2,refund:3};
const rank=x=>RANK[x.state]??(some(x.back)?3:4);
const inOrder=(x,y)=>rank(x)-rank(y)||(['late','wait'].includes(x.state)?(x.due??0)-(y.due??0):y.t-x.t)||y.no.localeCompare(x.no);

// What that row asked for in all: what came and what is still asked. Money given back is asked for again only while the first payment
// is waited for; a cancelled booking keeps only its fee (0 without one), as 予約一覧. Where nothing is asked before the work
// (後払い), a fee turned into a payment of the booking (予約を再開) was asked by no bill.
const firstTotal=(b,got,back,rest,owe)=>round2(b.status==='cancelled'?got-back-owe:b.status!=='done'&&booking.asksFirst&&!booking.asksFirst(b)?Math.max(0,got+rest-sum(b.moves||[],m=>m.sum)):got+rest-(statusOf(b)==='unpaid'?back:0));
// What is asked before the work now: 予約一覧's own amount (askedFirst). Without a due day it is not in moneyDues (an automatic payment
// that failed); under 全額前払い that is the whole of what is left.
const askedNow=(b,due)=>booking.askedFirst?booking.askedFirst(b):b.status==='cancelled'||statusOf(b)!=='unpaid'?0:due?.sum??Math.max(0,left(b));

// The payments and refunds of a booking, each on the paper it is for (予約一覧's papersOf). What was paid with a month's bill
// (inMonth) comes before the booking's own papers. Money on no paper of the list stands on the newest one.
function moneyOf(b,list,inMonth){
 const slots=[...(inMonth?[{month:true}]:[]),...list].map(x=>({x,pays:[],refunds:[],rest:null}));if(!slots.length)return slots;
 for(const s of papersOf(b)){const to=(s.month?slots.find(y=>y.x.month):slots.find(y=>!y.x.month&&(y.x.since??-Infinity)===(s.since??-Infinity)))||slots.at(-1);
  to.pays.push(...s.pays.map(x=>({...x.p,sum:x.sum})));to.refunds.push(...s.refunds.map(x=>({...x.r,sum:x.sum,low:x.low})));}
 return slots;
}

function billRows(){
 const all=sampleBookings(),papers=invoiceRows(),bills=new Map(monthBills().map(x=>[x.series+'|'+x.month,x])),asks=new Map(moneyDues().filter(d=>d.kind==='決済').map(d=>[d.b.no,d]));
 const covered=new Set(papers.flatMap(x=>x.visits||[])),byNo=new Map(all.map(b=>[b.no,b])),out=[];
 // 定期の未返金 stands on the latest visit in owedBack: it is the month's, so it goes to the month's row and not to a visit's.
 const unused=id=>sum([...bills.values()].filter(x=>x.series===id),x=>x.unused),last=new Map();
 for(const b of [...all].sort((x,y)=>(x.n||0)-(y.n||0)))if(b.series&&(b.status!=='cancelled'||(last.get(b.series)?.status??'cancelled')==='cancelled'))last.set(b.series,b);
 const ownBack=b=>b?Math.max(0,round2(owedBack(b)-(b.series&&last.get(b.series)===b?unused(b.series):0))):0;
 // since: the first paper made for what was added after the booking was paid. The money after it is that paper's own.
 const own=new Map();
 for(const x of papers)if(x.kind!=='month'&&x.kind!=='void'&&!x.key.includes('|undone|'))own.set(x.b.no,[...(own.get(x.b.no)||[]),x]);
 for(const list of own.values())list.sort((x,y)=>(x.since??-Infinity)-(y.since??-Infinity));
 const split=new Map(all.map(b=>[b.no,moneyOf(b,own.get(b.no)||[],covered.has(b.no))]));
 const inMonth=v=>split.get(v.no)?.find(s=>s.x.month)||{pays:[],refunds:[]};
 // What was given back before the work and paid again stands on the row that asks for it again (again), not on the paper before it.
 const paidAgain=(b,x)=>x.again?round2(x.again-booking.againLeft(b,{again:x.again})):0;
 const add=r=>{const live=r.live??true,mark=live?payOf(r.b)[0]:'';
  // Paid in full says 精算済み (or 返金あり) by its own amounts: the booking's mark can be about another of its papers.
  const said=r.month?r.said:live?MARKS[mark]:null,full=(r.after||r.month)&&some(r.got)&&r.got+0.004>=r.total;
  const state=r.void?'void':r.bad?'bad':some(r.rest)?(r.late?'late':'wait'):some(r.owe)?'owe':full?(r.live===false?some(r.low):some(r.back)&&said!=='paid')?'refund':'paid':said&&!['owe','void'].includes(said)?said:some(r.back)?'refund':some(r.got)?'part':'wait';
  out.push({due:null,visits:null,open:null,...r,state,hows:[...new Set(r.hows||[])],person:r.b.id,name:r.b.name});};
 for(const x of papers){
  const b=x.b;
  // A paper that no longer asks for anything: its money, if any, is on the booking's other row.
  if(x.kind==='void'||x.key.includes('|undone|')){const p=(b.prev||[]).find(p=>docNo(b,p.k,p)===x.no);
   add({key:x.key,no:x.no,b,t:x.t,due:x.due,total:0,got:0,rest:0,back:0,owe:0,void:true,live:false,open:p&&booking.openPrev?()=>booking.openPrev(b,p):null});continue;}
  if(x.kind==='month'){
   const m=bills.get(x.key),visits=x.visits.map(no=>byNo.get(no)).filter(Boolean),bad=x.status==='bad';
   // The month's bill: its visits' prices, what came for them before it (early) and its own payments. As on every row, 受け取り済み is
   // what came in, and what was given back is in 返金 only.
   const total=x.total,pays=m.got,early=visits.flatMap(v=>inMonth(v).pays).filter(p=>p.label!==m.label);
   const back=round2(sum(m.refunds,r=>r.sum)+sum(visits,v=>sum(inMonth(v).refunds,r=>r.sum)));
   const at=visits.find(v=>v.docs?.month?.key===m.month)||b,k=(x.no.startsWith('RC-')?'monthrc@':'month@')+m.month,
    // 全額前払い: the month has no paper until it is paid (its receipt).
    asked=x.no.startsWith('RC-')&&!m.rc;
   add({key:x.key,no:asked?'':x.no,b:at,t:x.t,due:x.due,total,got:round2(sum(early,p=>p.sum)+sum(pays,p=>p.sum)-sum(visits,v=>sum(own.get(v.no)||[],y=>paidAgain(v,y)))),rest:x.balance,back,owe:round2(m.unused+sum(visits,ownBack)),bad,late:x.status==='late',month:m.month,visits,
    // Money given back before the bill was paid was asked for again in it: the bill is 精算済み.
    said:m.paid&&![...(m.refunds||[]),...visits.flatMap(v=>inMonth(v).refunds)].some(r=>r.t>m.paid)?'paid':null,
    hows:[...pays,...early].map(p=>p.how),open:asked?null:()=>openDoc(at,k)});continue;}
  const list=own.get(b.no),i=list.indexOf(x),live=i===list.length-1,{pays,refunds}=split.get(b.no).find(s=>s.x===x);
  const kept=live?null:(b.prev||[]).find(p=>docNo(b,p.k,p)===x.no);
  add({key:x.key,no:x.no,b,t:x.t,due:x.due,total:x.total,got:sum(pays,p=>p.sum)+paidAgain(b,x),rest:x.balance,back:sum(refunds,r=>r.sum),low:sum(refunds,r=>r.low||0),owe:live?ownBack(b):0,bad:x.status==='bad',late:x.status==='late',live,after:true,hows:pays.map(p=>p.how),
   open:live?()=>openDoc(b,x.no.startsWith('INV-')?'invoice':'receipt'):kept&&booking.openPrev?()=>booking.openPrev(b,kept):null});
 }
 // The payment asked before the work, until the booking has an invoice or a receipt of its own.
 for(const b of all){
  if(own.has(b.no)||covered.has(b.no))continue;
  const ask=asks.get(b.no),rest=round2(b.status==='done'?owedOf(b):askedNow(b,ask)),got=round2(taken(b)),back=round2(b.refunded||0);if(!some(rest)&&!some(got))continue;
  const pays=b.pays||[],rc=[...pays].reverse().find(p=>p.rc)?.rc,mail=[...(b.mails||[])].reverse().find(m=>m.type==='payment-link');
  add({key:b.no+'|first',no:rc?docNo(b,'payrc@'+rc.n):'',b,t:mail?.t??pays[0]?.t??b.got,due:ask?.due??null,total:firstTotal(b,got,back,rest,ownBack(b)),got,rest,back,owe:ownBack(b),bad:!!b.bad,void:false,late:!!ask?.late,hows:pays.map(p=>p.how),open:rc?()=>openDoc(b,'payrc@'+rc.n):null});
 }
 return [...out,...oldRows()].sort(inOrder);
}

// Which card of the booking to open at: what is asked before the work is on 支払い, after it on 精算; money given back or to give
// back on the payments received.
const stepOf=r=>r.state==='owe'||some(r.back)&&!some(r.rest)?'refund':r.after||r.month?'take':'pay';
// What can be done from the row: the booking's own windows (予約一覧's 「…」), only those about money. A month's refund is chosen by its visit.
const MONEY_ACTS=['受け取りを記録','保存したカードで請求'],REFUND='返金';
function actsOf(r,paint){
 if(r.void)return [];if(r.old)return oldActs(r,paint);
 const visits=r.visits?.length?r.visits:[r.b],many=visits.length>1,acts=visits.map(b=>[b,scheduleActs(b.no,paint)]),out=[];
 if(['late','wait'].includes(r.state))for(const text of MONEY_ACTS){const act=acts.flatMap(([,list])=>list).find(a=>a.text===text);if(act)out.push(act);}
 for(const [b,list] of acts){const act=list.find(a=>a.text===REFUND);if(act&&(r.month||some(round2(r.got-r.back))))out.push({...act,text:many?REFUND+'（'+b.no+'）':REFUND});}
 return out;
}

const HEAD_TIP=canAct=>'お客様への請求と、入金・返金を、1つの表で見る画面です。\n1行が、1つの請求です。\n\n・上の数：押すと、その請求だけが出ます。\n・検索：金額や期日などの条件で探します。\n・受付番号：予約の、支払いの所が開きます。\n・お客様：お客様の、支払いの履歴が開きます。\n'+(canAct?'・操作の「…」：受け取りの記録と、返金ができます。\n':'')+'\nふだんは、一番上に並ぶ「期日切れ」と「未返金」から確かめます。\nまだ請求していない予約は、ここには出ません。';
const FIND_TIP='条件に当てはまる請求だけを、表に出します。\n件数と人数も出るので、「$100から$1,000の請求が何人いるか」が分かります。\n\n① 分かっている条件だけを入れます。\n② 「検索」を押します。\n\n条件を2つ以上入れると、全部に当てはまる請求だけが出ます。\n条件は、上の段の「すべて外す」で外せます。';
const BLANK={totalMin:'',totalMax:'',restMin:'',restMax:'',backMin:'',backMax:'',from:'',to:'',dueFrom:'',dueTo:'',states:[],hows:[],usesMin:'',usesMax:''};
// What was looked for stays while the tab is open, so coming back from a booking shows the same rows.
const view={q:'',card:'',find:structuredClone(BLANK)};
const range=(v,lo,hi)=>(lo===''||v>=Number(lo)-0.004)&&(hi===''||v<=Number(hi)+0.004);
const days=(t,from,to)=>!from&&!to||t!=null&&(!from||dayOf(t)>=from)&&(!to||dayOf(t)<=to);
const CARDS={got:['受け取り済み',r=>some(r.got),r=>r.got],open:[PAY.open,r=>['late','wait'].includes(r.state),r=>r.rest],late:[PAY.late,r=>r.state==='late',r=>r.rest],owe:[PAY.owe,r=>some(r.owe),r=>r.owe],back:['返金済み',r=>some(r.back),r=>r.back]};

export function roughBillingView(_name='',role='company_admin'){
 const canAct=['edit','full'].includes(accessOf(role,'billing')),toPeople=accessOf(role,'customers')!=='none';
 const node=el('section',{class:'bookings-content rough-tool rough-billing is-cards'});
 const tbody=el('tbody'),kpis=el('div',{class:'dashboard-kpis rough-exp-kpis'}),result=el('span',{class:'rough-bill-result',role:'status'});
 const pager=listPager('sukimakun-preview-billing-size',()=>paint()),again=()=>{pager.first();paint();};
 const search=el('input',{type:'search',value:view.q,placeholder:'お客様・受付番号・書類番号で検索','aria-label':'お客様・受付番号・書類番号で検索'});search.addEventListener('input',()=>{view.q=search.value;again();});
 const clear=button('すべて外す',()=>{view.find=structuredClone(BLANK);again();},{class:'rough-link-button rough-cs-clear'});
 let rows=[],shownNow=[];
 const read=()=>{const uses=new Map(),ids=new Map();rows=billRows();for(const p of people())for(const b of p.list){uses.set(b.no,p.count);ids.set(b.no,p.id);}for(const r of rows){r.uses=uses.get(r.b.no)??r.uses??0;r.person=ids.get(r.b.no)??r.person;}};
 const findRows=()=>{const states=[...new Set(rows.map(r=>r.state))],hows=[...new Set(rows.flatMap(r=>r.hows))];
  return [{kind:'range',label:'請求額',keys:['totalMin','totalMax'],before:'$'},{kind:'range',label:'残り',keys:['restMin','restMax'],before:'$'},{kind:'range',label:'返金額',keys:['backMin','backMax'],before:'$'},
   {kind:'days',label:'請求日',keys:['from','to']},{kind:'days',label:'期日',keys:['dueFrom','dueTo']},
   {kind:'many',label:'支払いの状態',key:'states',options:Object.keys(STATES).filter(k=>states.includes(k)||view.find.states.includes(k)).map(k=>[k,STATES[k][0]])},
   {kind:'many',label:'支払い方法',key:'hows',options:[...new Set([...hows,...view.find.hows])].map(k=>[k,k])},
   {kind:'range',label:'利用回数',keys:['usesMin','usesMax'],after:'回'}];};
 const finder=findButton(()=>findDialog({tip:FIND_TIP,rows:findRows(),values:view.find,blank:BLANK,onFind(v){view.find=v;again();}}));
 const found=r=>{const f=view.find,q=view.q.trim().toLowerCase();
  return (!q||[r.name,r.b.no,r.no,...(r.visits||[]).map(b=>b.no)].some(x=>x.toLowerCase().includes(q)))&&range(r.total,f.totalMin,f.totalMax)&&range(r.rest,f.restMin,f.restMax)&&range(r.back,f.backMin,f.backMax)&&days(r.t,f.from,f.to)&&days(r.due,f.dueFrom,f.dueTo)
   &&(!f.states.length||f.states.includes(r.state))&&(!f.hows.length||r.hows.some(h=>f.hows.includes(h)))&&range(r.uses,f.usesMin,f.usesMax);};
 const num=(v,cls='')=>el('td',{class:'is-num'+cls,text:v});
 const row=r=>{const [word,cls]=STATES[r.state],acts=canAct?actsOf(r,paint):[];
  return el('tr',{},el('td',{},dateCell(r.due)),el('td',{},r.old?'—':copyable(el('a',{href:bookingHref(r.b.no,stepOf(r)),text:r.b.no}),r.b.no,'受付番号')),el('td',{},clipText(r.no||'—')),
   num(r.void?'—':money(r.total)),num(money(r.got)),num(some(r.rest)?money(r.rest):r.state==='owe'?'−'+money(r.owe):'—'),num(some(r.back)?money(r.back):'—'),
   el('td',{},el('span',{class:'rough-exp-state '+cls},el('i',{'aria-hidden':'true'}),word)),
   el('td',{},copyable(toPeople?el('a',{class:'rough-bill-name',href:customerHref(r.person)+'&at=pay',title:r.name,text:r.name}):clipText(r.name),r.name,'氏名')),
   el('td',{class:'is-center is-narrow'},r.open?pdfButton(r.no+'を開く',r.open,r.no):null),...(canAct?[moreCell(r.b.no,acts)]:[]));};
 function paint(){
  read();
  const list=rows.filter(found),shown=view.card?list.filter(CARDS[view.card][1]):list,n=findCount(findRows(),view.find);shownNow=shown;
  countCards(kpis,Object.entries(CARDS).map(([k,[label,of,value]])=>{const mine=list.filter(of);return {label,value:(k==='got'?'':mine.length+'件・')+money(sum(mine,value)),hot:['late','owe'].includes(k)&&mine.length>0,on:view.card===k,press:()=>{view.card=view.card===k?'':k;again();}};}));
  finder.say(n);clear.hidden=!n;result.textContent=shown.length+'件・'+new Set(shown.map(r=>r.person)).size+'人';
  tbody.replaceChildren(...pager.cut(shown).map(row));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:canAct?11:10,class:'empty',text:'当てはまる請求はありません。'})));
 }
 const heads=[['期日'],['受付番号'],['書類番号'],['請求額','is-num'],['受け取り済み','is-num'],['残り','is-num'],['返金','is-num'],['支払い'],['お客様'],['PDF','is-center is-narrow'],...(canAct?[MORE_HEAD]:[])];
 node.append(el('div',{class:'filters',role:'search','aria-label':'請求・入金を絞り込む'},searchBox(search),clear,result,finder.node),kpis,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-exp-table rough-bill-table'},el('thead',{},el('tr',{},heads.map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),tbody)),pager.node);
 paint();
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);
 return {title:'請求・入金管理',titleIcon:'file-invoice-dollar',headTip:headInfo(HEAD_TIP(canAct),'請求・入金管理の説明'),headerCsv:isAdmin(role)?billCsv(()=>shownNow,r=>STATES[r.state][0],paint):null,node,refresh:onChange,mount(){},dispose(){removeEventListener('vendor-settings',onChange);}};
}

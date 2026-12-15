import {searchBox} from './rough-search.js';
import {el,select} from './elements.js';
import {countCards} from './rough-cards.js';
import {clipText,payTiming} from './rough-settings-view.js';
import {sampleBookings,money,amount,taken,bookingHref,payOf,left,owedBack,cancelToCheck} from './rough-bookings-view.js';

// Rough of 請求・入金管理: every booking's money in one list (金額・受け取り済み・残り・返金),
// from the same records as 予約一覧. Payments and refunds are recorded on the booking itself;
// the 受付番号 opens it there. Sample rows only.
const WEEK='日月火水木金土';
const round2=n=>Math.round(n*100)/100;
const dateCell=at=>{const d=new Date(at),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
// The marks are 予約一覧's 支払い (payOf) and the rest is its 残り (left), so both lists say the same. Only two marks are
// this list's own: 支払い前 (nothing due yet: 後払い before the work, or a payment link not yet due), and キャンセル／お休み
// for a cancelled booking with nothing owed. A booking settled after the work and then given money back is not opened
// again (予約一覧 shows no 残り once it is paid): only an amount still unpaid (a date added afterwards) is left. More taken than
// the price after the work, or held on a booking taken off beyond its fee (返すお金あり), shows what is to be given back as a
// minus 残り.
const STATES={before:['支払い前','is-cancel'],none:['未精算','is-wait'],part:['一部支払い済み','is-ok'],done:['精算済み','is-paid'],cancel:['キャンセル','is-cancel'],skip:['お休み','is-cancel'],bad:['回収不能','is-cancel'],void:['請求書なし','is-cancel'],owe:['返すお金あり','is-fix'],refund:['返金あり','is-back']};
const MARKS={'精算済み':'done','一部支払い済み':'part','回収不能':'bad','請求書なし':'void','返すお金あり':'owe','返金あり':'refund'};
// A cancel the customer made, not checked by the vendor yet: nothing is owed either way until the fee is decided, and the
// mark is 予約一覧's (what was received).
function money3(b){
 const open=cancelToCheck(b),cancelled=b.status==='cancelled',total=cancelled?b.fee||0:amount(b),got=round2(taken(b)),back=round2(b.refunded||0),rest=open?0:owedBack(b)>0.004?-owedBack(b):b.paid&&b.status==='done'?Math.max(0,round2(left(b)-back)):left(b);
 const [mark,kind]=payOf(b);
 const state=open?MARKS[mark]??'cancel':cancelled?(rest>0.004?(b.bad?'bad':b.voided?'void':'none'):rest<-0.004?'owe':b.cancelBy==='skip'?'skip':'cancel'):b.bad?'bad':b.voided?'void'
  :MARKS[mark]??(mark==='未精算'&&!(kind==='later'&&b.status!=='done')?'none':'before');
 return {total,got,back,rest,state};
}
export function roughBillingView(){
 const node=el('section',{class:'bookings-content rough-tool rough-billing is-cards'});
 const view={q:'',state:''},tbody=el('tbody'),kpis=el('div',{class:'dashboard-kpis rough-exp-kpis'}),count=el('div',{class:'count',role:'status'});
 const search=el('input',{type:'search',placeholder:'顧客名・受付番号で検索','aria-label':'顧客名・受付番号で検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const box=searchBox(search),filters=el('div',{class:'filters',role:'search','aria-label':'請求・入金を絞り込む'});
 // 一部支払い済み is offered only to 一部入金 vendors, as in 予約一覧.
 const states=()=>Object.keys(STATES).filter(k=>k!=='part'||payTiming()==='deposit');
 const drawFilters=()=>{if(view.state&&!states().includes(view.state))view.state='';
  filters.replaceChildren(box,select('支払いの状態',[{value:'',label:'すべての状態'},...states().map(value=>({value,label:STATES[value][0]}))],view.state,v=>{view.state=v;paint();}));};
 function paint(){
  const all=sampleBookings().filter(b=>b.at).map(b=>({b,...money3(b)}));
  const shown=all.filter(r=>(!view.q||[r.b.name,r.b.no].some(x=>x.toLowerCase().includes(view.q)))&&(!view.state||r.state===view.state)).sort((a,b)=>b.b.at.localeCompare(a.b.at));
  const sum=(list,k)=>money(round2(list.reduce((n,r)=>n+r[k],0))),owing=r=>!cancelToCheck(r.b)&&(r.state==='none'||r.state==='part'||r.state==='refund'&&r.rest>0.004);
  countCards(kpis,[['受け取り済み',sum(all,'got')],['未精算の残り',sum(all.filter(owing),'rest')],['返金',sum(all,'back')],['未精算の予約',all.filter(owing).length+'件']].map(([label,value])=>({label,value})));
  tbody.replaceChildren(...shown.map(r=>el('tr',{},el('td',{},dateCell(r.b.at)),el('td',{},el('a',{href:bookingHref(r.b.no),text:r.b.no})),
   el('td',{class:'is-num',text:money(r.total)}),el('td',{class:'is-num',text:money(r.got)}),el('td',{class:'is-num',text:r.rest>0.004?money(r.rest):r.state==='owe'?'−'+money(-r.rest):'—'}),el('td',{class:'is-num',text:r.back?money(r.back):'—'}),
   el('td',{},el('span',{class:'rough-exp-state '+STATES[r.state][1]},el('i',{'aria-hidden':'true'}),STATES[r.state][0])),el('td',{},clipText(r.b.name)))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の予約はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：請求・入金管理'})),filters,kpis,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-exp-table rough-bill-table'},
   el('thead',{},el('tr',{},[['予約日'],['受付番号'],['金額','is-num'],['受け取り済み','is-num'],['残り','is-num'],['返金','is-num'],['支払い'],['お客様']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 drawFilters();paint();
 const onChange=()=>{drawFilters();paint();};addEventListener('vendor-settings',onChange);
 return {title:'請求・入金管理',titleIcon:'file-invoice-dollar',node,refresh:onChange,mount(){},dispose(){removeEventListener('vendor-settings',onChange);}};
}

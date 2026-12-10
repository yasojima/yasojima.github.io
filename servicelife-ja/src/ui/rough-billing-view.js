import {el,select} from './elements.js';
import {clipText} from './rough-settings-view.js';
import {sampleBookings,money,amount,taken,bookingHref} from './rough-bookings-view.js';

// Rough of 請求・入金管理: every booking's money in one list (金額・受け取り済み・残り・返金),
// from the same records as 予約一覧. Payments and refunds are recorded on the booking itself;
// the 受付番号 opens it there. Sample rows only.
const WEEK='日月火水木金土';
const round2=n=>Math.round(n*100)/100;
const dateCell=at=>{const d=new Date(at),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
// 支払い前: nothing is due yet (後払い before the work, or a payment link not yet due).
const STATES={before:['支払い前','is-cancel'],none:['未精算','is-wait'],part:['一部支払い済み','is-ok'],done:['精算済み','is-paid'],cancel:['キャンセル','is-cancel'],skip:['お休み','is-cancel'],bad:['回収不能','is-cancel']};
function money3(b){
 const total=b.status==='cancelled'?0:amount(b),got=round2(taken(b)),back=round2(b.refunded||0),rest=round2(total-got+back);
 return {total,got,back,rest,state:b.status==='cancelled'?(b.cancelBy==='skip'?'skip':'cancel'):b.bad?'bad':rest<=0.004?'done':got>0?'part':b.status==='done'||b.overdue||b.failed?'none':'before'};
}
export function roughBillingView(){
 const node=el('section',{class:'bookings-content rough-tool rough-billing'});
 const view={q:'',state:''},tbody=el('tbody'),kpis=el('div',{class:'dashboard-kpis rough-exp-kpis'}),count=el('div',{class:'count',role:'status'});
 const search=el('input',{type:'search',placeholder:'顧客名・受付番号で検索','aria-label':'顧客名・受付番号で検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const filters=el('div',{class:'filters',role:'search','aria-label':'請求・入金を絞り込む'},search,
  select('支払いの状態',[{value:'',label:'すべての状態'},...Object.entries(STATES).map(([value,[label]])=>({value,label})),{value:'back',label:'返金あり'}],'',v=>{view.state=v;paint();}));
 function paint(){
  const all=sampleBookings().filter(b=>b.at).map(b=>({b,...money3(b)}));
  const shown=all.filter(r=>(!view.q||[r.b.name,r.b.no].some(x=>x.toLowerCase().includes(view.q)))&&(!view.state||(view.state==='back'?r.back>0:r.state===view.state))).sort((a,b)=>b.b.at.localeCompare(a.b.at));
  const sum=(list,k)=>money(round2(list.reduce((n,r)=>n+r[k],0)));
  kpis.replaceChildren(...[['受け取り済み',sum(all,'got')],['未精算の残り',sum(all.filter(r=>r.state==='none'||r.state==='part'),'rest')],['返金',sum(all,'back')],['未精算の予約',all.filter(r=>r.state==='none'||r.state==='part').length+'件']].map(([k,v])=>el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v}))));
  tbody.replaceChildren(...shown.map(r=>el('tr',{},el('td',{},dateCell(r.b.at)),el('td',{},el('a',{href:bookingHref(r.b.no),text:r.b.no})),
   el('td',{class:'is-num',text:money(r.total)}),el('td',{class:'is-num',text:money(r.got)}),el('td',{class:'is-num',text:r.rest>0&&!['cancel','skip'].includes(r.state)?money(r.rest):'—'}),el('td',{class:'is-num',text:r.back?money(r.back):'—'}),
   el('td',{},el('span',{class:'rough-exp-state '+STATES[r.state][1]},el('i',{'aria-hidden':'true'}),STATES[r.state][0])),el('td',{},clipText(r.b.name)))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の予約はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：請求・入金管理'})),kpis,filters,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-exp-table rough-bill-table'},
   el('thead',{},el('tr',{},[['予約日'],['受付番号'],['金額','is-num'],['受け取り済み','is-num'],['残り','is-num'],['返金','is-num'],['支払い'],['お客様']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 return {title:'請求・入金管理',titleIcon:'file-invoice-dollar',node,mount(){},dispose(){}};
}

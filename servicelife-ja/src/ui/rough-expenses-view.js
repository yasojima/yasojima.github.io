import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {sampleBookings,expensesOf,money,NOW,bookingHref} from './rough-bookings-view.js';

// Rough of 経費: the expenses entered on each booking (予約一覧 › 作業を終了), gathered here,
// and the business's own expenses that belong to no booking, added here. Both use the same
// fields (品目・説明・日付・金額). Sample rows only, kept in this browser tab.
const STORE='sukimakun-preview-expenses';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const at=s=>+new Date(s+'T12:00');
const OWN=[
 {id:'e1',item:'燃料',memo:'軽トラ・1トン車の給油（12月第1週）',t:at('2026-12-04'),sum:186.4},
 {id:'e2',item:'車両の整備',memo:'2トン車のオイル交換',t:at('2026-12-02'),sum:139},
 {id:'e3',item:'広告',memo:'Google広告（12月分）',t:at('2026-12-01'),sum:300},
 {id:'e4',item:'事務所の家賃',memo:'12月分',t:at('2026-12-01'),sum:1450},
 {id:'e5',item:'燃料',memo:'軽トラ・1トン車の給油（11月第4週）',t:at('2026-11-27'),sum:172.8},
 {id:'e6',item:'消耗品',memo:'軍手・養生テープ',t:at('2026-11-20'),sum:58.5},
];
const fresh=()=>({own:structuredClone(OWN),next:10});
let state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}};
const round2=n=>Math.round(n*100)/100;
const monthOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1);};
const monthText=m=>{const [y,mo]=m.split('-');return y+'年'+Number(mo)+'月';};
// Date in fixed two-digit slots so the rows line up (same as 予約一覧).
const dateCell=t=>{const d=new Date(t),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':(d.getMonth()+1)+'/'+d.getDate()},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）');};
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
// Every expense as one row: from a booking (no = 受付番号) or the business's own (own = the row).
const rows=()=>[
 ...sampleBookings().flatMap(b=>expensesOf(b).map(x=>({...x,no:b.no}))),
 ...state.own.map(x=>({...x,own:x})),
].sort((a,b)=>b.t-a.t);

function ownDialog(x,redraw){
 const item=el('input',{type:'text'}),memo=el('input',{type:'text'}),day=el('input',{type:'date'}),sum=el('input',{type:'number',min:'0.01',step:'0.01'});
 item.value=x?.item||'';memo.value=x?.memo||'';day.value=ymd(x?.t||NOW);sum.value=x?String(x.sum):'';
 const fItem=field('品目',item,292),fMemo=field('説明',memo,600),fDay=field('日付',day,292),fSum=field('金額（$）',sum,292);
 roughDialog(x?'経費を編集':'経費を追加',el('div',{class:'rough-form'},fItem,fMemo,fDay,fSum),{saveLabel:'経費を保存',tip:'予約に付かない事業の経費（燃料・家賃・広告など）を入れます。\n予約ごとの経費は、予約一覧のその予約の「経費」から入れると、ここにも出ます。',onSave(){
  [fItem,fDay,fSum].forEach(f=>f.setError(''));const v=Number(sum.value);
  if(!item.value.trim()){fItem.setError('品目を入れてください。');item.focus();return '入力を確認してください。';}
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  if(!(v>0)){fSum.setError('金額を入れてください。');sum.focus();return '入力を確認してください。';}
  const next={item:item.value.trim(),memo:memo.value.trim(),t:at(day.value),sum:round2(v)};
  if(x)Object.assign(x,next);else state.own.push({id:'e'+state.next++,...next});
  keep();redraw();toast(x?'経費を変更しました':'経費を追加しました');}});
}

export function roughExpensesView(){
 const node=el('section',{class:'bookings-content rough-tool rough-expenses'});
 const months=[...new Set([monthOf(NOW),...rows().map(r=>monthOf(r.t))])].sort().reverse();
 const view={month:monthOf(NOW),kind:''};
 const kpis=el('div',{class:'dashboard-kpis rough-exp-kpis'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'});
 const filters=el('div',{class:'filters',role:'search','aria-label':'経費を絞り込む'},
  select('月',months.map(m=>({value:m,label:monthText(m)})),view.month,v=>{view.month=v;paint();}),
  select('区分',[{value:'',label:'すべての経費'},{value:'booking',label:'予約の経費'},{value:'own',label:'事業の経費'}],'',v=>{view.kind=v;paint();}));
 function paint(){
  const inMonth=rows().filter(r=>monthOf(r.t)===view.month),shown=inMonth.filter(r=>!view.kind||(view.kind==='own'?!!r.own:!!r.no));
  const total=list=>money(round2(list.reduce((n,r)=>n+r.sum,0)));
  kpis.replaceChildren(...[[monthText(view.month)+'の経費',total(inMonth)],['予約の経費',total(inMonth.filter(r=>r.no))],['事業の経費',total(inMonth.filter(r=>r.own))]].map(([k,v])=>el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v}))));
  tbody.replaceChildren(...shown.map(r=>el('tr',{},el('td',{},dateCell(r.t)),
   el('td',{},r.no?el('a',{href:bookingHref(r.no),text:r.no}):el('span',{class:'rough-bk-none',text:'—'})),
   el('td',{class:'is-num',text:money(r.sum)}),el('td',{},clipText(r.item)),el('td',{},clipText(r.memo||'—')),
   el('td',{class:'rough-exp-acts'},r.own?el('div',{class:'rough-actions'},
     button(icon('edit'),()=>ownDialog(r.own,paint),{class:'rough-icon-button','aria-label':'経費を編集',title:'経費を編集'}),
     button(icon('trash'),async()=>{if(!await askDelete(r.own.item+'（'+money(r.own.sum)+'）'))return;state.own=state.own.filter(x=>x!==r.own);keep();paint();toast('経費を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'経費を削除',title:'経費を削除'})):null))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:6,class:'empty',text:'この月の経費はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：経費'})),kpis,filters,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-exp-table'},
   el('colgroup',{},['rough-exp-col-day','rough-exp-col-no','rough-exp-col-sum','rough-exp-col-item','',''].map(c=>el('col',{class:c}))),
   el('thead',{},el('tr',{},[['日付'],['受付番号'],['金額','is-num'],['品目'],['説明'],['']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 return {title:'経費',titleIcon:'receipt',node,add:()=>ownDialog(null,paint),addLabel:'経費を追加',mount(){},dispose(){document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

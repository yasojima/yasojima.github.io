import {el,button} from './elements.js';

// The foot of a long list, as on 予約一覧 and 顧客名簿: ‹ 前へ・ページ・次へ ›, 1ページの表示件数 (10・25・50・100, 25 at first, kept on
// this device) and 「全○件中 ○～○件」 at the right. store: where the number of rows is kept; draw: called when it or the page changes.
const PAGE_SIZES=[10,25,50,100];
export function listPager(store,draw){
 let page=1,size=25;try{const n=Number(localStorage.getItem(store));if(PAGE_SIZES.includes(n))size=n;}catch{/* 25 */}
 const pager=el('div',{class:'pagination'}),count=el('div',{class:'count',role:'status'}),node=el('div',{class:'rough-bk-foot'},pager,count);
 const go=n=>{page=n;draw();};
 return {node,first(){page=1;},
  // The page now shown, and the one to show at the next drawing (coming back to a list).
  page:()=>page,to(n){page=n;},
  // The rows of the page now shown, out of all of them.
  cut(rows){
   const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(Math.max(1,Number(page)||1),pages);
   const from=(page-1)*size,shown=rows.slice(from,from+size);
   count.textContent=rows.length?'全'+rows.length+'件中 '+(from+1)+'～'+(from+shown.length)+'件':'全0件';
   const sizes=el('select',{'aria-label':'1ページの表示件数',onchange:e=>{size=Number(e.target.value);try{localStorage.setItem(store,String(size));}catch{/* kept until reload */}go(1);}},PAGE_SIZES.map(n=>el('option',{value:String(n)},String(n))));sizes.value=String(size);
   pager.replaceChildren(button('‹ 前へ',()=>go(page-1),{disabled:page<=1}),el('span',{text:'ページ'}),
    el('input',{type:'number',min:1,max:pages,value:page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
    button('次へ ›',()=>go(page+1),{disabled:page>=pages}),el('label',{},'1ページの表示件数 ',sizes));
   return shown;
  }};
}

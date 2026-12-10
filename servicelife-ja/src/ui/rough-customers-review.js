import {el,button,icon} from './elements.js';
import {clipText,toast,undoToast,confirmPopup} from './rough-settings-view.js';
import {reviewPairs,setApart,merge,unmerge} from './rough-customers-data.js';
import {WORD,customerHref,dayCell,plainDialog} from './rough-customers-parts.js';

// ---- 確認事項：似たお客様（管理者権限以上だけ。仕様：顧客名簿「後日作る」） ----
// Like Housecall Pro's 「Manage duplicates」: the candidates side by side, and what the customer looks like after
// the merge, before the はい／いいえ. The one registered first keeps its 顧客ID; nothing of a booking is rewritten,
// and the merge can be taken back (ServiceTitan「Undo Merge」) from the customer's 連絡先.
function mergedView(x){
 // The kept one's name・phone・mail stay (Jobber: the kept client wins; the other's go into the contact history).
 return {id:x.keep.id,name:x.keep.name,phone:x.keep.phone,mail:x.keep.mail,since:x.keep.since,n:x.keep.list.length+x.drop.list.length,count:x.keep.count+x.drop.count,
  marks:[...new Set([...x.keep.marks,...x.drop.marks])]};
}
export function reviewDialog(redraw,only=null){
 const pairs=reviewPairs().filter(x=>!only||x.keep.id===only||x.drop.id===only);
 let close=()=>{};
 const sheet=x=>{const m=mergedView(x),row=(k,a,b,c)=>el('tr',{},el('th',{scope:'row',text:k}),el('td',{},a),el('td',{},b),el('td',{class:'is-after'},c));
  const t=v=>clipText(String(v||'—'));
  return el('section',{class:'rough-cs-pair'},
   el('p',{class:'rough-cs-pairwhy',text:x.why.join('。')+'。'}),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-cs-table rough-cs-compare'},
    el('thead',{},el('tr',{},el('th',{scope:'col'}),el('th',{scope:'col',text:'先に登録'}),el('th',{scope:'col',text:'後から登録'}),el('th',{scope:'col',class:'is-after',text:'統合した後'}))),
    el('tbody',{},row('顧客ID',el('a',{href:customerHref(x.keep.id),text:x.keep.id}),el('a',{href:customerHref(x.drop.id),text:x.drop.id}),t(m.id)),
     row('名前',t(x.keep.name),t(x.drop.name),t(m.name)),row('電話番号',t(x.keep.phone),t(x.drop.phone),t(m.phone)),row('メール',t(x.keep.mail),t(x.drop.mail),t(m.mail)),
     row('登録日',dayCell(x.keep.since),dayCell(x.drop.since),dayCell(m.since)),row('予約',t(x.keep.list.length+'件'),t(x.drop.list.length+'件'),t(m.n+'件')),
     row('利用回数',t(x.keep.count+'回'),t(x.drop.count+'回'),t(m.count+'回')),row(WORD.tag,t(x.keep.marks.join('・')),t(x.drop.marks.join('・')),t(m.marks.join('・')))))),
   el('div',{class:'rough-cs-pairfoot'},
    button('別のお客様のまま',()=>{setApart(x.keep.id,x.drop.id);close();redraw();toast(x.drop.id+' は別のお客様のままにしました');},{class:'rough-side'}),
    button([icon('code-merge'),' 統合する'],async()=>{
     if(!await confirmPopup('統合しますか？',[x.drop.id+' の予約・メモ・'+WORD.tag+'を、'+x.keep.id+' にまとめます。'],{go:true,tip:'名前・電話番号・メールは '+x.keep.id+' のものを使い、'+x.drop.id+' のものは「これまでの連絡先」に残ります。\n予約ごとの名前・連絡先・住所・書類は変わりません。\n後で、お客様の詳細の「統合を戻す」から戻せます。'}))return;
     const mm=merge(x.keep.id,x.drop.id);close();redraw();undoToast(x.drop.id+' を '+x.keep.id+' に統合しました',{onUndo:()=>{unmerge(mm);redraw();toast('統合を戻しました');},onDone:()=>{}});},{class:'primary'})));};
 plainDialog('確認事項：似たお客様','登録内容の一部が一致しないため、別のお客様として登録している組です。\n出すのは、電話番号かメールが同じで名前が違う時と、名前と住所が同じ時です。\n統合しなくても、予約の作業と支払いは進められます。\n統合すると、先に登録したお客様の顧客IDにまとまります。',
  el('div',{class:'rough-cs-pairs'},pairs.length?pairs.map(sheet):el('p',{class:'rough-cs-empty',text:'確認事項はありません。'})),c=>{close=c;return [button('閉じる',c)];},760).classList.add('rough-cs-reviewdialog');
}

import {el,button,icon} from './elements.js';
import {clipText,infoTip,toast,undoToast,confirmPopup} from './rough-settings-view.js';
import {money,cardOnFile,cardName} from './rough-bookings-view.js';
import {reviewPairs,setApart,merge,unmerge,people,matchesText} from './rough-customers-data.js';
import {WORD,customerHref,dayCell,plainDialog,rows,none} from './rough-customers-parts.js';

// ---- 統合（管理者権限以上だけ） ----
// Two ways in, one window to compare (本人が気に入った形：2人を左右に並べ、違う項目に印、統合した後の姿、はい／いいえ):
// 確認事項 (Housecall Pro's「Manage duplicates」: the pairs found by the agreed conditions), and 「統合」 on a customer's 連絡先,
// where the person picks the other one (Jobber「Merge client」: More actions › Merge client › pick the second client,
// https://help.getjobber.com/en/articles/merge-duplicate-clients). As in Jobber the person chooses the one that stays;
// here the 顧客ID and the name・phone・mail are chosen apart (first: the 顧客ID registered first, the newer contact).
// Nothing of a booking is rewritten, and the merge can be taken back from the kept customer's 連絡先 (ServiceTitan「Undo Merge」).
const latestNo=p=>[...p.list].sort((u,v)=>v.got-u.got)[0]?.no||'';
const newer=(a,b)=>(b.contacts.at(-1)?.t||0)>(a.contacts.at(-1)?.t||0)?b:a;
// The words of the 仕様's 確認事項 (2026-12-03 本人と合意): what to ask the customer, and the warning.
const ASK_TIP='聞き方の例：\n・良い例：「以前ご利用いただいたときの、ご住所とお電話番号を教えていただけますか」\n・避ける例：「以前のご住所は、〇〇でお間違いないですか」\n\n目安：\n・以前の電話番号か住所を正しく答えられたら、統合してよいです。\n・名前しか合わない、思い出せない時は、統合しません。';
const askBox=()=>el('div',{class:'rough-cs-ask'},
 el('p',{class:'rough-cs-askhead'},'統合する場合は、お客様に次のことをお尋ねください。',infoTip(ASK_TIP,'お客様への聞き方')),
 el('ol',{},['以前ご利用されたときのお名前','以前の電話番号','以前のご住所'].map(t=>el('li',{text:t}))),
 el('p',{class:'rough-cs-warn',text:'！【ご注意】別のお客様だった場合、個人情報が漏れるおそれがあります。こちらから住所などを伝えず、お客様に答えていただいてください。'}));
// One pair side by side: a (registered first) and b, the choices, what the customer looks like after, and the buttons.
function compareSheet(a,b,{why=[],apart=false,done,foot=true}){
 let keepId=a.id,contactId=newer(a,b).id;
 const tableSlot=el('div',{class:'table-scroll'}),cards={[a.id]:cardOnFile(a.id),[b.id]:cardOnFile(b.id)};
 const pick=(name,id,now,on)=>{const x=el('input',{type:'radio',name,value:id,'aria-label':id});x.checked=now===id;x.addEventListener('change',()=>{on(id);draw();});return el('label',{class:'rough-check rough-cs-pick'},x,el('span',{text:'こちら'}));};
 const nameId='keep'+a.id+b.id,nameC='contact'+a.id+b.id;
 function after(){
  const k=keepId===a.id?a:b,c=contactId===a.id?a:b,o=k===a?b:a;
  return {id:k.id,name:c.name,phone:c.phone,mail:c.mail,home:c.home,company:(k.org||o.org)?.company||'',since:Math.min(a.since,b.since),no:latestNo({list:[...a.list,...b.list]}),
   latest:[a.latest,b.latest].filter(Boolean).sort().at(-1)||null,n:a.list.length+b.list.length,count:a.count+b.count,total:Math.round((a.total+b.total)*100)/100,
   marks:[...new Set([...a.marks,...b.marks])],card:cards[k.id]};
 }
 function draw(){
  const m=after(),t=v=>v?clipText(String(v)):none();
  // A row whose two values differ has a mark (本人：違う項目に印).
  const row=(k,x,y,z,same=String(x??'')===String(y??''))=>el('tr',{class:same?'':'is-diff'},el('th',{scope:'row'},k),el('td',{},t(x)),el('td',{},t(y)),el('td',{class:'is-after'},t(z)));
  const nodeRow=(k,x,y,z,same)=>el('tr',{class:same?'':'is-diff'},el('th',{scope:'row'},k),el('td',{},x),el('td',{},y),el('td',{class:'is-after'},z));
  tableSlot.replaceChildren(el('table',{class:'booking-table rough-cs-table rough-cs-compare'},
   el('thead',{},el('tr',{},el('th',{scope:'col'}),el('th',{scope:'col',text:'先に登録'}),el('th',{scope:'col',text:'後から登録'}),el('th',{scope:'col',class:'is-after',text:'統合した後'}))),
   el('tbody',{},
    el('tr',{class:'is-choice'},el('th',{scope:'row'},'残す顧客ID'),el('td',{},pick(nameId,a.id,keepId,v=>{keepId=v;})),el('td',{},pick(nameId,b.id,keepId,v=>{keepId=v;})),el('td',{class:'is-after'},t(m.id))),
    el('tr',{class:'is-choice'},el('th',{scope:'row'},'名前と連絡先'),el('td',{},pick(nameC,a.id,contactId,v=>{contactId=v;})),el('td',{},pick(nameC,b.id,contactId,v=>{contactId=v;})),el('td',{class:'is-after',text:'もう一方は「これまでの連絡先」に残ります'})),
    nodeRow('顧客ID',el('a',{href:customerHref(a.id),text:a.id}),el('a',{href:customerHref(b.id),text:b.id}),t(m.id),true),
    row('名前',a.name,b.name,m.name),row('電話番号',a.phone,b.phone,m.phone),row('メール',a.mail,b.mail,m.mail),
    row('住所',a.home.split(',').slice(0,2).join(','),b.home.split(',').slice(0,2).join(','),m.home.split(',').slice(0,2).join(',')),
    row('会社名',a.org?.company,b.org?.company,m.company),
    nodeRow('登録日',dayCell(a.since),dayCell(b.since),dayCell(m.since),true),
    row('最新の受付番号',latestNo(a),latestNo(b),m.no),nodeRow('最終利用日',dayCell(a.latest),dayCell(b.latest),dayCell(m.latest),a.latest===b.latest),
    row('予約',a.list.length+'件',b.list.length+'件',m.n+'件',true),row('利用回数',a.count+'回',b.count+'回',m.count+'回',true),
    row('累計売上',money(a.total),money(b.total),money(m.total),true),row(WORD.tag,a.marks.join('・'),b.marks.join('・'),m.marks.join('・')),
    row('保存したカード',cards[a.id]&&cardName(cards[a.id]),cards[b.id]&&cardName(cards[b.id]),m.card&&cardName(m.card)))));
 }
 draw();
 const go=async()=>{
  const k=keepId===a.id?a:b,d=k===a?b:a,lost=cards[d.id];
  if(!await confirmPopup('お客様を統合',[d.id+' の予約・メモ・'+WORD.tag+'・連絡先を、'+k.id+' にまとめます。'],{go:!lost,extra:lost?el('p',{class:'rough-cs-warn',text:'！ '+d.id+' の保存したカード（'+cardName(lost)+'）は削除します。'}):null,
   tip:'名前・電話番号・メールは、選んだ方のものを使います。もう一方は「これまでの連絡先」に残ります。\n請求・自動メールの設定・追加の項目・会社名・きっかけは、残す方を使い、空の所だけもう一方から写します。\n予約ごとの名前・連絡先・住所・書類は変わりません。\n\n保存したカードは移りません。残さない方のカードは削除します。統合を戻しても、カードは戻りません。\nカードを残したい時は、カードのある方の顧客IDを残します。\n\n後で、お客様の詳細の「統合を戻す」から戻せます。'}))return;
  const mm=merge(k.id,d.id,{contactOf:contactId});done(k.id);
  undoToast(d.id+' を '+k.id+' に統合しました',{onUndo:()=>{unmerge(mm);done(null);toast('統合を戻しました');},onDone:()=>{}});
 };
 const keepApart=()=>{setApart(a.id,b.id);done(null);toast(b.id+' は別のお客様のままにしました');};
 const node=el('section',{class:'rough-cs-pair'},
  why.length?el('p',{class:'rough-cs-pairwhy',text:why.join('。')+'。'}):null,askBox(),tableSlot,
  !foot?null:el('div',{class:'rough-cs-pairfoot'},
   apart?button('別のお客様です',()=>keepApart(),{class:'rough-side'}):null,
   button([icon('code-merge'),' 統合する'],go,{class:'primary'})));
 node.go=go;node.apart=keepApart;return node;
}
const ordered=(x,y)=>x.since<=y.since?[x,y]:[y,x];
const REVIEW_TIP='登録内容の一部が一致しないため、別のお客様として登録している組です。\n出すのは、電話番号かメールが同じで名前が違う時と、名前と住所が同じ時です。\n\n統合しなくても、作業や決済は問題なく完了できます。利用回数や合計金額などが、別々に表示されるだけです。\n「別のお客様です」を押すと、この組は出なくなります。後で同じ人と分かった時は、お客様の詳細の「統合」から相手を選べます。';
export function reviewDialog(redraw,only=null){
 const pairs=reviewPairs().filter(x=>!only||x.keep.id===only||x.drop.id===only);
 let close=()=>{};
 const done=id=>{close();if(id&&only&&id!==only)location.hash=customerHref(id);redraw();};
 const sheets=pairs.map(x=>{const [a,b]=ordered(x.keep,x.drop);return compareSheet(a,b,{why:x.why,apart:true,done,foot:pairs.length>1});}),one=sheets.length===1?sheets[0]:null;
 plainDialog('確認事項：似たお客様',REVIEW_TIP,
  // One pair: its buttons sit in the window's footer (seen without scrolling); 別のお客様です is the side way, on the left.
  el('div',{class:'rough-cs-pairs'},sheets.length?sheets:el('p',{class:'rough-cs-empty',text:'確認事項はありません。'})),c=>{close=c;return one?[el('span',{class:'rough-foot-left'},button('別のお客様です',()=>one.apart())),button('閉じる',c),button([icon('code-merge'),' 統合する'],()=>one.go(),{class:'primary'})]:[button('閉じる',c)];},760).classList.add('rough-cs-reviewdialog');
}
// 「統合」 on a customer: find the other one (the same search as the list), then compare.
const PICK_TIP='同じお客様なのに、別の顧客IDになっている人を選びます。\n名前・電話番号・メール・住所・受付番号・顧客IDで探せます。\n「比べる」で2人を並べてから、統合するかを決めます。';
export function mergeDialog(p,redraw){
 const q=el('input',{type:'search',placeholder:'名前・電話番号・メール・住所で検索','aria-label':'統合する相手を検索',autocomplete:'off'}),slot=el('div');
 let close=()=>{};
 const draw=()=>{
  const all=people().filter(x=>x.id!==p.id&&matchesText(x,q.value)).sort((x,y)=>y.since-x.since).slice(0,8);
  slot.replaceChildren(rows([['顧客ID'],['名前'],['電話番号'],['最終利用'],['','is-icon']],all.map(x=>el('tr',{},el('td',{text:x.id}),el('td',{},clipText(x.name)),el('td',{},clipText(x.phone||'—')),el('td',{},dayCell(x.latest)),
   el('td',{class:'is-icon'},button('比べる',()=>compare(x),{class:'rough-side rough-cs-pickgo','aria-label':x.name+' 様と比べる'})))),q.value.trim()?'見つかりません。':'お客様がいません。','rough-cs-picktable'));
 };
 const compare=x=>{const [a,b]=ordered(p,x);
  // One pair: 統合する sits in the window's footer, so it is seen without scrolling.
  const sheet=compareSheet(a,b,{foot:false,done:id=>{closeAll();if(id&&id!==p.id)location.hash=customerHref(id);redraw();}});
  plainDialog('統合の確認',PICK_TIP,sheet,c=>{inner=c;return [button('戻る',c),button([icon('code-merge'),' 統合する'],()=>sheet.go(),{class:'primary'})];},760).classList.add('rough-cs-reviewdialog');};
 let inner=()=>{};const closeAll=()=>{inner();close();};
 q.addEventListener('input',draw);draw();
 plainDialog('統合する相手を選ぶ',PICK_TIP,el('div',{class:'rough-form rough-cs-pickform'},el('p',{class:'root-setting-help',text:p.id+'　'+p.name+' 様と統合する相手'}),q,slot),c=>{close=c;return [button('閉じる',c)];},640);
 q.focus();
}

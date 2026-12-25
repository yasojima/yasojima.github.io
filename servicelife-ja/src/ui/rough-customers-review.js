import {round2} from './rough-cents.js';
import {el,button,icon} from './elements.js';
import {clipText,infoTip,toast,undoToast,confirmPopup} from './rough-settings-view.js';
import {money,cardOnFile,cardName} from './rough-bookings-view.js';
import {reviewPairs,setApart,merge,unmerge,people,matchesText,shortPlace} from './rough-customers-data.js';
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
const ASK_TIP='今は、同じお客様かどうかが、まだ分かりません。\n\n① お客様に、下の3つを答えてもらいます。\n② 前の電話番号か住所が合えば、統合します。\n③ 氏名しか合わない時や、思い出せない時は、統合しません。\n\n・良い聞き方：「以前のご住所とお電話番号を教えていただけますか」\n・避ける聞き方：「以前のご住所は、〇〇でお間違いないですか」';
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
   latest:[a.latest,b.latest].filter(Boolean).sort().at(-1)||null,n:a.list.length+b.list.length,count:a.count+b.count,total:round2(a.total+b.total),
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
    el('tr',{class:'is-choice'},el('th',{scope:'row'},'氏名と連絡先'),el('td',{},pick(nameC,a.id,contactId,v=>{contactId=v;})),el('td',{},pick(nameC,b.id,contactId,v=>{contactId=v;})),el('td',{class:'is-after',text:'もう一方は「これまでの連絡先」に残ります'})),
    nodeRow('顧客ID',el('a',{href:customerHref(a.id),text:a.id}),el('a',{href:customerHref(b.id),text:b.id}),t(m.id),true),
    row('氏名',a.name,b.name,m.name),row('電話番号',a.phone,b.phone,m.phone),row('メール',a.mail,b.mail,m.mail),
    row('住所',shortPlace(a.home),shortPlace(b.home),shortPlace(m.home)),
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
   tip:'今は、2人のお客様に分かれています。\n「はい」を押すと、1人にまとまります。\n\n・氏名と連絡先：選んだ方を使います（もう一方も記録に残ります）。\n・予約・メモ・ファイル・'+WORD.tag+'：両方を合わせます。\n・請求・自動メール・会社名：'+k.id+' の内容を使います（空の所だけ写します）。\n\n予約ごとの氏名・住所と、送った書類は変わりません。\n\n'+(lost?'元に戻せない物：\n'+d.id+' の保存したカードは、削除します。\n統合を戻しても、カードは戻りません。\n\nこのカードを残す時：\n① 「いいえ」を押します。\n② 「残す顧客ID」を '+d.id+' にします。\n\n':'')+'間違えた時は、お客様のページの「統合を戻す」で、2人に戻せます。'}))return;
  const mm=merge(k.id,d.id,{contactOf:contactId});done(k.id);
  undoToast(d.id+' を '+k.id+' に統合しました',{onUndo:()=>{unmerge(mm);done(null);dispatchEvent(new Event('rough-repaint'));toast('統合を戻しました');},onDone:()=>{}});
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
const REVIEW_TIP='今は、別々のお客様として登録されています。\n電話番号・メール・住所のどれかが同じ人です。\n\n① 2人の内容を見比べます（違う所に印が付きます）。\n② お客様に聞いて、同じ人かを確かめます。\n③ どちらかを押します。\n\n・統合する：2人が1人にまとまります。\n・別のお客様です：この組は、もう出ません。\n\n統合しなくても、作業や決済はそのままできます。\n利用回数や累計売上が、別々に出るだけです。\n\n後で同じ人と分かった時は、お客様のページの「統合」からまとめます。';
export function reviewDialog(redraw,only=null){
 const pairs=reviewPairs().filter(x=>!only||x.keep.id===only||x.drop.id===only);
 let close=()=>{};
 const done=id=>{close();if(id&&(only||pairs.length===1))location.hash=customerHref(id);redraw();};
 const sheets=pairs.map(x=>{const [a,b]=ordered(x.keep,x.drop);return compareSheet(a,b,{why:x.why,apart:true,done,foot:pairs.length>1});}),one=sheets.length===1?sheets[0]:null;
 plainDialog('確認事項：似たお客様',REVIEW_TIP,
  // One pair: its buttons sit in the window's footer (seen without scrolling); 別のお客様です is the side way, on the left.
  el('div',{class:'rough-cs-pairs'},sheets.length?sheets:el('p',{class:'rough-cs-empty',text:'確認事項はありません。'})),c=>{close=c;return one?[el('span',{class:'rough-foot-left'},button('別のお客様です',()=>one.apart())),button('閉じる',c),button([icon('code-merge'),' 統合する'],()=>one.go(),{class:'primary'})]:[button('閉じる',c)];},860).classList.add('rough-cs-reviewdialog');
}
// 「統合」 on a customer: find the other one (the same search as the list), then compare.
const PICK_TIP='今は、同じお客様が、別の顧客IDに分かれています。\n\n① もう1人を探します。\n② 「比べる」を押します。\n③ 2人の内容を見比べてから、「統合する」を押します。\n\n「比べる」を押しただけでは、何も変わりません。';
const COMPARE_TIP='今は、2人のお客様に分かれています。\n\n① 「残す顧客ID」を選びます。\n② 「氏名と連絡先」は、今使っている方を選びます。\n③ 右の「統合した後」を確かめます。\n④ 「統合する」を押します。\n\n予約・メモ・ファイル・利用回数が、1人にまとまります。\n選ばなかった連絡先は、「これまでの連絡先」に残ります。\n\n保存したカードは、残す顧客IDの方だけが残ります。';
export function mergeDialog(p,redraw){
 const q=el('input',{type:'search',placeholder:'名前・電話番号・メール・住所で検索','aria-label':'統合する相手を検索',autocomplete:'off'}),slot=el('div');
 let close=()=>{};
 const draw=()=>{
  const all=people().filter(x=>x.id!==p.id&&matchesText(x,q.value)).sort((x,y)=>y.since-x.since).slice(0,8);
  slot.replaceChildren(rows([['顧客ID'],['氏名'],['電話番号'],['最終利用'],['','is-icon']],all.map(x=>el('tr',{},el('td',{text:x.id}),el('td',{},clipText(x.name)),el('td',{},clipText(x.phone||'—')),el('td',{},dayCell(x.latest)),
   el('td',{class:'is-icon'},button('比べる',()=>compare(x),{class:'rough-side rough-cs-pickgo','aria-label':x.name+' 様と比べる'})))),q.value.trim()?'見つかりません。':'お客様がいません。','rough-cs-picktable'));
 };
 const compare=x=>{const [a,b]=ordered(p,x);
  // One pair: 統合する sits in the window's footer, so it is seen without scrolling.
  const sheet=compareSheet(a,b,{foot:false,done:id=>{closeAll();if(id)location.hash=customerHref(id);redraw();}});
  plainDialog('お客様を統合',COMPARE_TIP,sheet,c=>{inner=c;return [button('戻る',c),button([icon('code-merge'),' 統合する'],()=>sheet.go(),{class:'primary'})];},860).classList.add('rough-cs-reviewdialog');};
 let inner=()=>{};const closeAll=()=>{inner();close();};
 q.addEventListener('input',draw);draw();
 plainDialog('統合する相手を選ぶ',PICK_TIP,el('div',{class:'rough-form rough-cs-pickform'},el('p',{class:'root-setting-help',text:p.id+'　'+p.name+' 様と統合する相手'}),q,slot),c=>{close=c;return [button('閉じる',c)];},640);
 q.focus();
}

import {el,button,icon,tileIcon} from './elements.js';
import {clipText,infoTip,toast,undoToast,roughDialog,field,askDelete,mailLabel,confirmPopup,PAY_TERMS,termsName,invoiceRule} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {bookingHref,money,amount,placeLink,NOW} from './rough-bookings-view.js';
import {flagName,markers,markerColor,quoteMarker} from './rough-settings-extra.js';
import {mediaDialog,mediaText} from './rough-media.js';
import {own,keep,findPerson,mergesInto,unmerge,round2,reviewPairs,openBookings,keepUntil,archive,unarchive,remove,KEEP_YEARS,statementOf,STATEMENT_PERIODS} from './rough-customers-data.js';
import {reviewDialog} from './rough-customers-review.js';
import {WORD,ARCHIVED,listHref,customerHref,none,dayCell,whenCell,dayText,stamp,stateCell,card,rows,openRow,plainDialog} from './rough-customers-parts.js';

// One customer's page (叩き台). Tabs as in Jobber's client page (Client information・Communication) and the
// 仕様 (概要・MSG・予約一覧). 概要 follows Jobber's sections: contact info → properties → schedule → billing,
// with Overview, Last communication and Notes on the right; the cards on top are ServiceTitan's Customer Summary.
const TABS=[['info','概要'],['msg','MSG'],['bookings','予約一覧']];
let tab='info',tabOf='';
const tagMark=k=>el('span',{class:'rough-tagmark','aria-hidden':'true',text:k==='flag'?'🚩':'🏷️'});
const headFlag=p=>{const n=p.archived?ARCHIVED.name:flagName(p.flag);return n?el('span',{class:'rough-taglabel'},tagMark('flag'),clipText(n)):none();};
const tel=p=>el('a',{href:'tel:'+p.phone.replace(/\s/g,''),class:'rough-cs-tel',text:p.phone});
const ME='会社管理者';

// ---- editing (管理者権限以上) ----
// An edit adds a row to the contact history; the old name・phone・mail stay (仕様：共通条件「前の情報も残す」).
function editDialog(p,redraw){
 const name=el('input',{type:'text',value:p.name}),phone=el('input',{type:'tel',value:p.phone}),mail=el('input',{type:'email',value:p.mail});
 const fn=field('氏名',name,600),fp=field('電話番号',phone,292),fm=field('メール',mail,292);
 roughDialog('お客様の情報を編集',el('div',{class:'rough-form'},fn,el('div',{class:'root-setting-row'},fp,fm)),{saveLabel:'保存',
  tip:'これからの表示と連絡に使います。\n前の連絡先は「これまでの連絡先」に残ります。\nこれまでの予約・送ったメール・書類の名前や連絡先は変わりません。',onSave(){
  [fn,fp,fm].forEach(f=>f.setError(''));
  if(!name.value.trim()){fn.setError('氏名を入れてください。');name.focus();return '入力を確認してください。';}
  if(!phone.value.trim()){fp.setError('電話番号を入れてください。');phone.focus();return '入力を確認してください。';}
  if(!/^\S+@\S+\.\S+$/.test(mail.value.trim())){fm.setError('メールの形を確認してください。');mail.focus();return '入力を確認してください。';}
  const o=own(p.id);o.edits=[...(o.edits||[]),{t:Math.max(NOW,Date.now(),(p.contacts.at(-1)?.t||0)+1000),name:name.value.trim(),phone:phone.value.trim(),mail:mail.value.trim()}];keep();redraw();toast('お客様の情報を保存しました');}});
}
function markDialog(p,redraw){
 const auto=quoteMarker(),mine=markers().filter(m=>m.name!==auto);
 const list=el('div',{class:'rough-cs-checks is-column'},mine.map(m=>{const x=el('input',{type:'checkbox',name:'mark',value:m.name});x.checked=p.marks.includes(m.name);
  return el('label',{class:'rough-check'},x,el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m.name)},tagMark('tag'),el('span',{text:m.name})));}));
 roughDialog(WORD.tag+'を付ける',el('div',{class:'rough-form'},field(WORD.tag,list,552)),{width:520,saveLabel:'保存',
  tip:(auto?'「'+auto+'」は自動で付くので、ここでは選べません。\n':'')+WORD.tag+'の種類は、設定のステータス管理（マーカー）で増やせます。',onSave(){
  own(p.id).markers=[...list.querySelectorAll('input:checked')].map(x=>x.value);keep();redraw();toast(WORD.tag+'を保存しました');}});
}
// ---- 請求と連絡の設定（Jobber の顧客の Payment terms・Billing address・Communication settings。管理者権限以上） ----
// Kept on the customer (the kept one after a merge); 予約一覧 reads them when it makes a paper or sends an automatic mail.
// The papers made before keep what they were made with (keepPapers copies them first).
const billOf=p=>own(p.id).bill||{};
const commsOf=p=>own(p.id).comms||{};
const companyTerms=()=>termsName(invoiceRule().terms);
const BILL_TIP='これから作る請求書・領収書に使います。\n前に送った書類は変わりません。\n\n・支払いの期日：請求書を送った日から数えます。空の時は、設定の「決済と請求」の初めの値を使います。\n・請求先の住所：請求書・領収書の宛名の住所です。訪問先と違う時は、作業の場所も一緒に載ります。空の時は、予約の訪問先を使います。\n・請求書を送るメール：請求書・領収書・支払いの催促・取引明細書のメールの宛先です。空の時は、お客様のメールに送ります。';
function billDialog(p,redraw){
 const b=billOf(p),terms=el('select',{'aria-label':'支払いの期日'},[['','会社の初めの値（'+companyTerms()+'）'],...PAY_TERMS].map(([v,l])=>el('option',{value:v},l)));terms.value=b.terms||'';
 const address=el('input',{type:'text',value:b.address||'',placeholder:'空の時は、予約の訪問先'}),mail=el('input',{type:'email',value:b.mail||'',placeholder:p.mail});
 const ft=field('支払いの期日',terms,292),fa=field('請求先の住所',address,600),fm=field('請求書を送るメール',mail,600);
 roughDialog('請求',el('div',{class:'rough-form'},ft,fa,fm),{saveLabel:'保存',tip:BILL_TIP,onSave(){
  fm.setError('');
  if(mail.value.trim()&&!/^\S+@\S+\.\S+$/.test(mail.value.trim())){fm.setError('メールの形を確認してください。');mail.focus();return '入力を確認してください。';}
  const x={terms:terms.value,address:address.value.trim(),mail:mail.value.trim()};for(const k of Object.keys(x))if(!x[k])delete x[k];
  booking.keepPapers();const o=own(p.id);if(Object.keys(x).length)o.bill=x;else delete o.bill;keep();redraw();toast('請求を保存しました');}});
}
// Jobber turns these on for every client and lets each one be turned off; the other mails (the date fixed, the papers,
// a refund) always go, as they are the booking itself.
const COMMS_TIP='このお客様に送る自動のメールのうち、止められるものです。\n「送らない」にすると、そのメールはこのお客様に届きません。\n予約一覧の経過には「'+booking.OFF_WORD+'」と残ります。\n\n・予約日時の前のお知らせ：予約日時と下見の前のお知らせです。現場の連絡先に送る設定の予約は、現場の連絡先には届きます。\n・お返事のお願い：日時や見積書への「はい」を待つ時のお願いです。\n・支払いの催促：請求書と1か月分の請求の、期日を過ぎた時の催促です。期日を過ぎると、ダッシュボードの「対応が必要」に出ます。取引明細書のメールも、ここで止まります。\n\n予約の確定・請求書・領収書・返金などのメールは、いつも送ります。';
function commsDialog(p,redraw){
 const c=commsOf(p),boxes=booking.CLIENT_MAILS.map(x=>{const s=el('select',{'aria-label':x.name},el('option',{value:'on'},'送る'),el('option',{value:'off'},'送らない'));s.value=c[x.k]===false?'off':'on';return [x,s];});
 roughDialog('連絡の設定',el('div',{class:'rough-form'},boxes.map(([x,s])=>field(x.name,s,292))),{width:520,saveLabel:'保存',tip:COMMS_TIP,onSave(){
  const o=own(p.id),off=Object.fromEntries(boxes.filter(([,s])=>s.value==='off').map(([x])=>[x.k,false]));
  if(Object.keys(off).length)o.comms=off;else delete o.comms;keep();redraw();toast('連絡の設定を保存しました');}});
}

// ---- 取引明細書（Jobber の Client statements: Billing ›「+」› Statement。管理者権限以上） ----
// https://help.getjobber.com/en/articles/client-billing-history/ : the three periods, the columns (Date, Description, Amount,
// Payment, Tip, Balance), the balance owed in red, 「Download/Preview」 and 「Email to Client」 with the statement attached.
// It is for reference: the customer pays each invoice, not the statement. The numbers are 顧客名簿's statementOf (予約一覧's
// amounts and 残り). A statement sent keeps a copy of what it showed, as the papers do; it is not a tax invoice.
const STATEMENT_TIP='このお客様の、期間の請求・受け取り・返金と、残りの金額をまとめた書類です。\n残りは、予約一覧の「残り」と同じ金額です。\nまだ期日になっていない請求も含みます。チップは残りに含みません。\n\n期間の選び方：\n・これまでのすべて：はじめての取引からです。\n・残りが0になってから：最後に残りが0になった後からです。\n・始める日を選ぶ：その日からです。前の分は「繰越」の1行になります。\n\n送ると、請求書を送るメールに、この明細書のPDFを添付して送ります。\nお客様は、明細書からは支払えません。それぞれの請求書から支払います。';
const pad2=n=>String(n).padStart(2,'0');
const dayOf=t=>{const x=new Date(t);return x.getFullYear()+'/'+pad2(x.getMonth()+1)+'/'+pad2(x.getDate());};
const periodOf=d=>d.fromDay?d.fromDay+'〜'+d.toDay:'取引なし';
// What the page shows, as plain data: a sent statement keeps it (the company, the customer's billing, the rows of then).
function statementData(p,opt){
 const s=statementOf(p,opt),bl=billOf(p),billTo=[...p.list].reverse().find(b=>b.billTo)?.billTo;
 return {t:Math.max(NOW,Date.now()),id:p.id,issuer:settings.companySnapshot(),period:periodOf(s),opening:s.opening,showOpening:s.mode==='from'&&!!s.from,
  to:{name:p.name,company:billTo?.company||'',abn:billTo?.abn||'',address:bl.address||p.home,phone:p.phone},
  rows:s.rows.map(r=>({t:r.t,no:r.b?.no||'',kind:r.kind,text:r.text,bill:r.bill??null,pay:r.pay??null,tip:r.tip??null,balance:r.balance})),
  billed:s.billed,paid:s.paid,tips:s.tips,balance:s.balance,fromDay:s.fromDay,toDay:s.toDay};
}
const fileOf=d=>'取引明細書_'+d.id+'_'+dayOf(d.t).replaceAll('/','')+'.pdf';
// The statement's own table (Jobber: Date, Description, Amount, Payment, Tip, Balance), the same as the template in 設定 › 署名・書類.
const STATEMENT_COLUMNS=[['日付'],['受付番号'],['内容'],['請求','is-num'],['受け取り','is-num'],['チップ','is-num'],['残り','is-num']];
const cellOf=n=>n==null?'':money(n);
// The paper itself: 予約一覧's A4 paper (bookingDocument) with the statement's table, from the copy kept (d), so a statement
// sent keeps the company and the rows of then.
function statementPage(d){
 const opening=d.showOpening?[Object.assign([d.fromDay,'','前の期間からの繰越','','','',cellOf(d.opening)],{cls:'is-opening'})]:[];
 return settings.bookingDocument('statement',{issuer:d.issuer,no:d.id,idLabel:'顧客ID',period:d.period,date:dayOf(d.t),
  name:d.to.name,company:d.to.company,abn:d.to.abn,address:d.to.address,phone:d.to.phone,
  columns:STATEMENT_COLUMNS,cells:[...opening,...d.rows.map(r=>[dayOf(r.t),r.no,r.text,cellOf(r.bill),cellOf(r.pay),cellOf(r.tip),cellOf(r.balance)])],empty:'この期間の取引はありません。',
  totals:[...(d.showOpening?[['繰越',money(d.opening)]]:[]),['請求の合計',money(d.billed)],['受け取りの合計（返金を引いた額）',money(d.paid)],...(d.tips?[['チップ（残りに含みません）',money(d.tips)]]:[])],
  total:money(d.balance),owed:d.balance>0.004,notes:d.balance<-0.004?['残りの金額のマイナスは、お預かりしている金額です。']:[]});
}
const openStatement=(d,tip='')=>booking.docLightbox(statementPage(d),fileOf(d),{print:true,tip});
// The mail with the statement attached: 設定 › メールテンプレート's 「取引明細書の送付」, as the customer gets it.
function statementMail(p,d,to){
 const left=d.balance>0.004?money(d.balance):d.balance<-0.004?'−'+money(-d.balance)+'（お預かりしている金額）':money(0);
 const sheet=settings.mailExample('statement-mail',{'お客様の名前':p.name,'お客様のメールアドレス':p.mail,'期間':d.period,'残りの金額':left}),head=sheet.querySelector('.rough-mail-head');
 if(to!==p.mail)head?.append(el('div',{class:'rough-mail-billto',text:'宛先：'+to+'（請求書を送るメール）'}));
 head?.append(el('div',{class:'rough-mail-attach'},icon('paperclip'),'添付：',button(fileOf(d),()=>openStatement(d),{class:'rough-link-button'})));
 return sheet;
}
// A statement sent: its copy, as it was, in the PDF viewer.
const viewStatement=s=>openStatement(s.data,s.off?'このお客様は「支払いの催促」を止めているため、送っていません。':'送った時の内容です。\n後で取引があっても、この明細書は変わりません。');
function statementDialog(p,redraw){
 const mode=el('select',{'aria-label':'期間'},STATEMENT_PERIODS.map(([v,l])=>el('option',{value:v},l)));
 const n=new Date(NOW),from=el('input',{type:'date','aria-label':'始める日',value:n.getFullYear()+'-'+pad2(n.getMonth()+1)+'-01'});
 const fromField=field('始める日',from,220),mailSlot=el('div',{});
 // The small A4 beside the form opens in the PDF viewer (印刷 there), as 予約一覧's papers do.
 const docSlot=el('div',{class:'rough-docsplit-doc rough-doc-zoom',role:'button',tabindex:'0','aria-label':'書類を大きく見る',onclick:()=>openStatement(d),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openStatement(d);}}});
 const off=commsOf(p).chase===false,to=billOf(p).mail||p.mail;
 let d=null;
 const draw=()=>{fromField.hidden=mode.value!=='from';d=statementData(p,{mode:mode.value,from:from.value});docSlot.replaceChildren(settings.fitPage(statementPage(d)));
  mailSlot.replaceChildren(off?el('p',{class:'rough-cs-warn',text:'！ このお客様は、連絡の設定で「支払いの催促」を止めています。送っても、メールは届きません（MSGに「'+booking.OFF_WORD+'」と残ります）。'}):statementMail(p,d,to));};
 mode.addEventListener('change',draw);from.addEventListener('change',draw);
 const body=el('div',{class:'rough-docsplit is-wide rough-cs-stmtsplit'},el('div',{class:'rough-docsplit-main rough-form'},field('期間',mode,292),fromField,el('h4',{class:'rough-cs-subhead',text:off?'メール':'送るメール'}),mailSlot),docSlot);
 draw();
 const send=async close=>{
  const ok=off?await confirmPopup('送らない設定です',['「支払いの催促」を止めているお客様です。','メールは送らず、MSGに「'+booking.OFF_WORD+'」と残しますか？'],{go:true})
   :await confirmPopup('明細書を送りますか？',[p.name+' 様（'+to+'）','期間：'+d.period,'残りの金額：'+money(d.balance)],{go:true,tip:'下のメールに、取引明細書のPDFを添付して送ります。\nこの見本では、実際には送りません。'});
  if(!ok)return;
  const x={id:'s'+Math.random().toString(36).slice(2,9),t:d.t,to,off,data:d},o=own(p.id);o.statements=[...(o.statements||[]),x];keep();close();redraw();
  undoToast(off?'取引明細書を送りませんでした（お客様の設定）':'取引明細書を送りました（見本のため、実際には送っていません）',{onUndo(){const y=own(p.id);y.statements=(y.statements||[]).filter(s=>s.id!==x.id);keep();redraw();}});
 };
 plainDialog('取引明細書',STATEMENT_TIP,body,close=>[button('閉じる',close),button([icon('paper-plane'),' 送る'],()=>send(close),{class:'primary'})],960);
}

// ---- アーカイブと削除（Jobber「Archive」「Delete」。管理者権限以上） ----
const nowT=()=>Math.max(NOW,Date.now());
const noList=(xs,most=3)=>xs.slice(0,most).map(b=>b.no).join('・')+(xs.length>most?' ほか'+(xs.length-most)+'件':'');
// Jobber: open work has to be finished first (requests・quotes・jobs closed, invoices paid or bad debt).
async function archiveCustomer(p,redraw,asked=false){
 const open=openBookings(p);
 if(open.length){await confirmPopup('アーカイブできません',['終わっていない予約があります。',noList(open),'完了して精算・返金するか、取り消してから、アーカイブしてください。'],{ok:'閉じる'});return;}
 if(!asked&&!await confirmPopup('アーカイブの確認',['「'+p.name+' 様」をアーカイブしますか？','顧客名簿の一覧に出なくなります。'],{go:true,
  tip:'これまでの予約・書類・支払いの記録は、そのまま残ります。\n予約一覧・予約スケジュール・集計レポートの見え方も変わりません。\n一覧で見る時は、詳細検索の'+WORD.flag+'で「'+ARCHIVED.name+'」を選びます。\nこのお客様から新しい受付があると、自動でアーカイブから戻ります。'}))return;
 archive(p.id);redraw();
 undoToast(p.name+' 様をアーカイブしました',{onUndo(){unarchive(p.id);redraw();}});
}
async function unarchiveCustomer(p,redraw){
 if(!await confirmPopup('アーカイブを戻す',['「'+p.name+' 様」を、顧客名簿の一覧に戻しますか？'],{go:true}))return;
 unarchive(p.id);redraw();toast(p.name+' 様をアーカイブから戻しました');
}
// Jobber deletes the client with all their work and cannot undo it. Here a customer with a tax record younger
// than 5 years cannot be deleted (ATO), also when the customer asks for their personal information to go:
// what Australian law makes the vendor keep is not destroyed (Privacy Act, APP 11.2).
async function removeCustomer(p,redraw){
 const hold=keepUntil(p);
 if(hold&&(hold.open||hold.t>nowT())){
  const why=hold.open?['取引が終わっていない予約があるため、削除できません。',noList(hold.open),'終わった日から'+KEEP_YEARS+'年間は、記録を残します。']
   :['請求書・領収書・支払い・経費の記録があるため、削除できません。','最後の記録：'+hold.b.no,'削除できる日：'+dayText(hold.t)+'から'];
  const tip='オーストラリアでは、業者は請求書・領収書・支払い・経費の記録を'+KEEP_YEARS+'年間残します（税務署（ATO）の決まり）。\n5年は、記録を作った日と取引が終わった日の、遅い方から数えます。\n\nお客様から個人情報の削除を頼まれた時も、法律で残す記録は消しません（プライバシー法の原則 APP 11.2）。\n一覧から外す時は、アーカイブを使います。';
  if(p.archived||openBookings(p).length){await confirmPopup('削除できません',why,{ok:'閉じる',tip});return;}
  if(await confirmPopup('削除できません',[...why,'代わりに、アーカイブしますか？'],{go:true,tip}))archiveCustomer(p,redraw,true);
  return;
 }
 // Jobber lists what goes with the client before deleting it.
 const open=openBookings(p),notes=p.notes.length,msgs=threadOf(p).length;
 const goes=['予約 '+p.list.length+'件',...(notes?['メモ '+notes+'件']:[]),...(msgs?['MSG '+msgs+'件']:[])].join('・');
 const extra=el('div',{class:'rough-cs-delextra'},el('p',{text:'一緒に削除するもの：'+goes+(p.list.length?'（'+noList(p.list)+'）':'')}),
  ...(p.list.length?[el('p',{text:'予約一覧・予約スケジュール・集計レポートからも消えます。'})]:[]),
  open.length?el('p',{class:'rough-cs-warn',text:'終わっていない予約があります：'+noList(open)}):null);
 if(!await askDelete(p.name+' 様','',extra))return;
 remove(p.id);location.hash=listHref();toast(p.name+' 様を削除しました');
}
async function undoMerge(p,m,redraw){
 if(!await confirmPopup('統合を戻しますか？',[m.from+' を、別のお客様に戻します。'],{go:true,tip:'統合の後に付けたメモ・'+WORD.tag+'は、'+p.id+' に残ります。'}))return;
 unmerge(m);redraw();toast(m.from+' を別のお客様に戻しました');
}

// ---- notes (Jobber の Notes・Housecall Pro の Private notes) ----
// The customer's own notes can be pinned (Jobber: pinning is for client notes only), changed and deleted.
// The notes written on each booking are shown with their 受付番号 and are changed on the booking.
const noteId=()=>'n'+Math.random().toString(36).slice(2,9);
function noteDialog(p,redraw,note=null){
 const text=el('textarea',{rows:5}),f=field('メモ',text,600);text.value=note?.text||'';
 roughDialog(note?'社内メモを編集':'社内メモを追加',el('div',{class:'rough-form'},f),{saveLabel:'保存',tip:'お客様には見えません。\nこのお客様のすべての予約で共通のメモです。',onSave(){
  f.setError('');if(!text.value.trim()){f.setError('メモを入れてください。');text.focus();return '入力を確認してください。';}
  const o=own(p.id);
  if(note)o.notes=(o.notes||[]).map(x=>x.id===note.id?{...x,text:text.value.trim(),edited:Math.max(NOW,Date.now())}:x);
  else o.notes=[{id:noteId(),t:Math.max(NOW,Date.now()),who:ME,text:text.value.trim(),pin:false},...(o.notes||[])];
  keep();redraw();toast('メモを保存しました');}});
}
// A merged customer's notes were kept under the merged 顧客ID; they are found by their id.
const ownerOf=(p,note)=>[p.id,...mergesInto(p.id).map(m=>m.from)].find(id=>(own(id).notes||[]).some(x=>x.id===note.id));
function changeNote(p,note,fn){const o=own(ownerOf(p,note)||p.id);o.notes=fn(o.notes||[]);keep();}
let noteShow='all';
function noteCard(p,redraw){
 const mine=p.notes.map(n=>({...n,mine:true})),onBookings=p.list.flatMap(b=>(b.notes||[]).map(n=>({...n,b})));
 const all=[...mine,...onBookings].filter(n=>noteShow==='all'||(noteShow==='mine')===!!n.mine).sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.t-x.t);
 const pick=el('div',{class:'rough-cs-notepick',role:'group','aria-label':'メモの絞り込み'},[['all','すべて'],['mine','お客様'],['booking','予約']].map(([k,l])=>
  button(l,()=>{noteShow=k;redraw();},{class:k===noteShow?'is-on':'','aria-pressed':String(k===noteShow)})));
 const item=n=>el('li',{class:n.pin?'is-pinned':''},
  el('div',{class:'rough-cs-notehead'},n.pin?el('span',{class:'rough-cs-pin','aria-label':'ピン留め'},icon('thumbtack')):null,
   el('span',{class:'rough-cs-notemeta',text:stamp(n.t)+'・'+(n.who||'—')}),n.b?el('a',{href:bookingHref(n.b.no),text:n.b.no}):null,
   n.mine?el('span',{class:'rough-cs-notetools'},
    button(icon('thumbtack'),()=>{changeNote(p,n,xs=>xs.map(x=>x.id===n.id?{...x,pin:!x.pin}:x));redraw();toast(n.pin?'ピン留めを外しました':'ピン留めしました');},{class:'rough-icon-button'+(n.pin?' is-on':''),'aria-label':n.pin?'ピン留めを外す':'ピン留めする',title:n.pin?'ピン留めを外す':'ピン留めする'}),
    button(icon('pen'),()=>noteDialog(p,redraw,n),{class:'rough-icon-button','aria-label':'メモを編集',title:'メモを編集'}),
    button(icon('trash'),async()=>{if(!await askDelete('このメモ'))return;changeNote(p,n,xs=>xs.filter(x=>x.id!==n.id));redraw();toast('メモを削除しました');},{class:'rough-icon-button','aria-label':'メモを削除',title:'メモを削除'})):null),
  el('p',{text:n.text}));
 return el('section',{class:'rough-bk-notes rough-cs-notes'},
  el('div',{class:'rough-cs-cardhead'},el('h3',{},'メモ',infoTip('お客様には見えません。\n「お客様」はこのお客様のメモ、「予約」はそれぞれの予約に書いたメモです。\nピン留めしたメモは一番上に出ます。','メモの説明')),
   el('div',{class:'rough-cs-cardtools'},button(icon('plus'),()=>noteDialog(p,redraw),{class:'rough-bk-add','aria-label':'社内メモを追加',title:'社内メモを追加'}))),
  pick,all.length?el('ol',{class:'rough-bk-notelist rough-cs-notelist'},all.map(item)):el('p',{class:'rough-cs-empty',text:'メモはありません。'}));
}

// ---- 保存したカード（Jobber の Payment methods: the client's saved cards under the billing history; clicking one gives Delete.
// https://help.getjobber.com/hc/en-us/articles/115009611087-Saving-and-Charging-Payment-Methods-with-Jobber-Payments） ----
// The payment company keeps the card; here are its brand, last 4 digits, when the customer agreed and on which booking. Taking it
// off (請求・入金管理 の 削除まで) leaves the bookings' records, and the next payment is by a link or on site.
const CARD_TIP='お客様が支払いの時に、保存に同意したカードです。\nカードの番号は決済会社だけが持ち、スキマくんには会社名と末尾の4桁だけが残ります。\n\n予約のページの「保存したカードで請求」で、事業所が押した時に引き落とします。\n定期で自動の引き落としに同意したお客様は、このカードから自動で引き落とします。\n\n削除すると、このカードからは引き落とせなくなります。\n次からは、決済の案内のリンクか、その場で受け取ります。';
function savedCardCard(p,redraw,canDelete){
 const c=booking.cardOnFile(p.id);
 const drop=async()=>{if(!await confirmPopup('保存したカードの削除',['「'+booking.cardName(c)+'」を削除しますか？','このカードからは、引き落とせなくなります。'],{tip:'決済会社に保存したカードを外します。\n元に戻すには、お客様にもう一度カードを保存してもらいます。\n\nこれまでの支払いの記録は、そのまま残ります。'}))return;
  booking.forgetCard(p.id,ME);redraw();toast('保存したカードを削除しました');};
 return card(['保存したカード',infoTip(CARD_TIP,'保存したカードの説明')],null,
  el('dl',{class:'rough-cs-facts'},[['カード',c?el('span',{text:booking.cardName(c)}):none()],['同意した日時',c?el('span',{text:stamp(c.t)}):none()],['同意した予約',c?.no?el('a',{href:bookingHref(c.no),text:c.no}):none()]].map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  c&&canDelete?el('div',{class:'rough-cs-cardfoot'},button([icon('trash'),' 削除'],drop,{class:'rough-cs-delete','aria-label':'保存したカードを削除'})):null);
}
// ---- 自由な欄（Jobber の Custom fields on a client: https://help.getjobber.com/en/articles/custom-fields/） ----
// The fields of 顧客 set in 設定 › 自由な欄, in that order; a field put away there stays on the customers registered before.
// A field never filled shows its first value. One pencil changes them all (as on a booking's page). 管理者権限以上.
const customerValue=(p,f)=>{const v=own(p.id).fields;return v&&f.id in v?v[f.id]:f.value;};
function customFieldsCard(p,redraw,canEdit){
 const list=settings.fieldsFor('customer',p.since);if(!list.length)return null;
 return card(['自由な欄',infoTip('設定の「自由な欄」で決めた、このお客様の欄です。\n社内の人だけが見ます（お客様には届きません）。\n欄を足す・名前を変える時は、設定の「自由な欄」から行います。','自由な欄の説明')],
  canEdit?button(icon('edit'),()=>customFieldsDialog(p,redraw,list),{class:'rough-icon-button rough-cs-fieldsedit','aria-label':'自由な欄を直す',title:'自由な欄を直す'}):null,
  el('dl',{class:'rough-cs-facts'},list.map(f=>el('div',{},el('dt',{},clipText(f.name)),el('dd',{},clipText(settings.fieldText(f,customerValue(p,f))||'—'))))));
}
function customFieldsDialog(p,redraw,list){
 const ctls=list.map(f=>({f,c:settings.fieldControl(f,customerValue(p,f))})),fs=ctls.map(({f,c})=>field(f.name,c.node,600));
 roughDialog('自由な欄',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:p.id+'　'+p.name+' 様'}),...fs),{saveLabel:'保存',tip:'設定の「自由な欄」で決めた、この業者だけの欄です。\n社内の人だけが見ます（お客様には届きません）。\n欄を足す・名前を変える時は、設定の「自由な欄」から行います。',onSave(){
  let bad=null;ctls.forEach(({c},i)=>{const e=c.check();fs[i].setError(e);if(e&&!bad)bad=fs[i];});
  if(bad){bad.querySelector('input,select')?.focus();return '入力を確認してください。';}
  const was=Object.fromEntries(list.map(f=>[f.id,customerValue(p,f)])),now=Object.fromEntries(ctls.map(({f,c})=>[f.id,c.read()]));
  if(!list.some(f=>settings.fieldText(f,was[f.id])!==settings.fieldText(f,now[f.id])))return;
  const o=own(p.id);o.fields={...o.fields,...now};keep();redraw();toast('自由な欄を保存しました');}});
}

// ---- 概要 ----
const dur=ms=>{if(ms==null)return '—';const m=Math.round(ms/6e4),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;return d?d+'日'+(h?h+'時間':''):h?h+'時間'+(mm?mm+'分':''):mm+'分';};
const signed=n=>n>0?'+'+money(n):n<0?'−'+money(-n):money(0);
function kpiBand(p){
 const k=p.kpi,kpi=(label,value,sub)=>el('div',{class:'rough-cs-kpi'},el('span',{class:'rough-cs-kpilabel',text:label}),el('strong',{text:value}),el('span',{class:'rough-cs-kpisub',text:sub||' '}));
 return el('div',{class:'rough-cs-kpis',role:'group','aria-label':'このお客様の数字'},
  kpi('累計売上',p.count?money(p.total):'—','利用 '+p.count+'回'),
  kpi('写真・動画',String(k.photos+k.videos),k.photos+k.videos?mediaText(p.list.flatMap(b=>b.media||[])):'添付なし'),
  kpi('確定までのMSG',k.mails==null?'—':'平均 '+(Math.round(k.mails*10)/10)+'通',k.mails==null?'確定した予約なし':'予約 '+k.fixedN+'件'),
  kpi('見積と請求の差',k.quoted?signed(round2(k.final-k.quote)):'—',k.quoted?money(k.quote)+' → '+money(k.final):'見積書なし'),
  kpi('確定までの時間',k.toFix==null?'—':dur(k.toFix),k.toFix==null?'確定した予約なし':'受付から・平均'));
}
const PLACE_KIND={now:'現住所',new:'新住所',old:'旧住所',home:'お客様の住所',site:'ご利用場所'};
const FROM=c=>c.from==='merge'?el('span',{text:'統合'}):c.from==='edit'?el('span',{text:'編集'}):c.from==='csv'?el('span',{text:'CSVの取り込み'}):el('a',{href:bookingHref(c.from),text:c.from});
function infoTab(p,admin,redraw,show,role){
 const billing=settings.accessOf(role,'billing');
 // 連絡先 (Jobber の Contact Info). The phone and mail here are plain text; the phone to call is in the header (仕様).
 const merged=mergesInto(p.id);
 const facts=[['電話番号',clipText(p.phone)],['メール',clipText(p.mail)],['登録の住所',p.home?placeLink(p.home,'登録の住所'):none()],['識別番号',el('span',{text:'未設定'})],
  ['登録日',el('span',{text:stamp(p.since,true)})],['きっかけ',el('span',{text:p.found})],['主な決済方法',p.pay?clipText(p.pay):none()],
  ...merged.map(m=>['統合',el('span',{class:'rough-cs-merged'},el('span',{text:m.from+'（'+stamp(m.t)+'）'}),admin?button('統合を戻す',()=>undoMerge(p,m,redraw),{class:'rough-link-button'}):null)])];
 // これまでの連絡先: one row each time the name・phone・mail changed, newest first; the top one is shown above.
 const changes=p.contacts.filter((c,i,a)=>!i||c.name!==a[i-1].name||c.phone!==a[i-1].phone||c.mail!==a[i-1].mail).reverse();
 const contact=card('連絡先',null,
  el('dl',{class:'rough-cs-facts'},facts.map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  el('h4',{class:'rough-cs-subhead'},'これまでの連絡先',infoTip('予約・編集・取り込みで入った名前と連絡先です。\n変わった時だけ1行ずつ増え、前のものも残ります。\n一番上が今の連絡先です。','これまでの連絡先の説明')),
  rows([['日時'],['名前'],['電話番号'],['メール'],['どこから']],changes.map(c=>el('tr',{},el('td',{},whenCell(c.t)),el('td',{},clipText(c.name)),el('td',{},clipText(c.phone)),el('td',{},clipText(c.mail||'—')),el('td',{},FROM(c)))),'連絡先はありません。','rough-cs-contacts'),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('pen'),' 編集'],()=>editDialog(p,redraw),{class:'rough-side'}),p.archived?button([icon('box-open'),' アーカイブを戻す'],()=>unarchiveCustomer(p,redraw),{class:'rough-side'}):button([icon('box-archive'),' アーカイブ'],()=>archiveCustomer(p,redraw),{class:'rough-side'}),
   button([icon('trash'),' 削除'],()=>removeCustomer(p,redraw),{class:'rough-side rough-cs-delete'})):null);
 // 住所 (Jobber の Properties). The visit itself always uses the booking's own address.
 const placeCard=card(['住所',infoTip('予約ごとに入力された住所です。\n現住所は、一番新しい予約のお客様の住所です。\n旧住所・新住所は、引っ越しの予約の搬出元と搬入先です。\n訪問先は、いつもその予約の住所を使います。','住所の説明')],null,
  rows([['住所'],['区分'],['予約','is-num'],['最新の受付番号']],p.places.map(x=>el('tr',{},el('td',{},placeLink(x.a.split(',').slice(0,2).join(','),'住所')),el('td',{text:PLACE_KIND[x.kind]}),el('td',{class:'is-num',text:x.n+'件'}),el('td',{},x.last.no?el('a',{href:bookingHref(x.last.no),text:x.last.no}):el('span',{text:'CSVの取り込み'})))),'住所はありません。','rough-cs-places'));
 const upcoming=p.list.filter(b=>b.status!=='cancelled'&&b.status!=='done'&&(!b.at||+new Date(b.at)>=NOW)).sort((x,y)=>(x.at||'9').localeCompare(y.at||'9'));
 const nextCard=card('これからの予約',null,rows([['予約日時'],['受付番号'],['サービス内容'],['対応状況']],upcoming.map(b=>el('tr',openRow(bookingHref(b.no)),el('td',{},b.at?whenCell(b.at):el('span',{text:'日時未選択'})),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),el('td',{},stateCell(b)))),'これからの予約はありません。','rough-cs-next'));
 // 支払いの履歴 (Jobber の Billing history): payments and refunds, with the current balance under them.
 // 明細書 sits on the billing history, as Jobber's Billing 「+」 › Statement does (請求・入金管理 の 登録・変更 以上: money and papers).
 const payCard=card('支払いの履歴',admin||['edit','full'].includes(billing)?button([icon('file-pdf'),' 明細書'],()=>statementDialog(p,redraw),{class:'rough-side rough-cs-stmtbutton','aria-label':'取引明細書を作る'}):null,rows([['日時'],['受付番号'],['内容'],['金額','is-num']],p.money.map(x=>el('tr',{},el('td',{},whenCell(x.t)),el('td',{},el('a',{href:bookingHref(x.b.no),text:x.b.no})),el('td',{},clipText(x.text)),el('td',{class:'is-num'+(x.sum<0?' rough-cs-minus':''),text:(x.sum<0?'−':'')+money(Math.abs(x.sum))}))),'受け取りの記録はまだありません。','rough-cs-pay',
  el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:3,text:'今の未払い'}),el('td',{class:'is-num'+(p.owed?' rough-cs-due':''),text:money(p.owed)})))));
 // The right column, as Jobber's: Overview, Last communication, Notes. 利用実績 holds the 仕様's four and the balance.
 const sums=[['利用回数',p.count+'回'],['初回利用日',p.first?dayText(p.first):'—'],['最終利用日',p.latest?dayText(p.latest):'—'],['未払い',p.owed?money(p.owed):'—',p.owed?'is-due':''],...(p.back?[['返すお金',money(p.back),'is-due']]:[]),['返金総額',p.refunded?money(p.refunded):'—',p.refunded?'is-minus':'']];
 const overview=card(['利用実績',infoTip('支払い済みの利用だけを数えます（無料の見積もりだけ・キャンセルは数えません）。\n未払いは、請求したお金のうち、まだ受け取っていない金額です（取引明細書の「残り」と同じです）。\nまだ請求していないお金（作業の前の予約、一部入金の後の残り）と、回収不能として閉じたものは入りません。\n返すお金は、多く受け取った分や取り消した予約の分で、まだ返金していない金額です（ある時だけ出ます）。\n返金すると、返金総額に移ります。','利用実績の説明')],null,
  el('dl',{class:'rough-cs-sums'},sums.map(([k,v,c])=>el('div',{class:c||''},el('dt',{text:k}),el('dd',{text:v})))));
 const last=threadOf(p).filter(x=>x.side!=='form'&&!x.off).at(-1);
 const lastCard=card('最後の連絡',last?button('MSGを開く',()=>show('msg'),{class:'rough-link-button'}):null,
  last?el('div',{class:'rough-cs-last'},el('strong',{text:last.title}),el('span',{text:stamp(last.t)+(last.b?'・'+last.b.no:'')})):el('p',{class:'rough-cs-empty',text:'連絡はまだありません。'}));
 // 請求 (Jobber: payment terms, billing address and the billing contact on the client). Always here, the defaults when empty.
 const bl=billOf(p),soft=text=>el('span',{class:'rough-cs-default',text});
 const billCard=card(['請求',infoTip(BILL_TIP,'請求の説明')],null,
  el('dl',{class:'rough-cs-facts'},[['支払いの期日',bl.terms?el('span',{text:termsName(bl.terms)}):soft(companyTerms()+'（会社の初めの値）')],
   ['請求先の住所',bl.address?clipText(bl.address):soft('訪問先と同じ')],['請求書を送るメール',bl.mail?clipText(bl.mail):soft(p.mail+'（お客様のメール）')]].map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('pen'),' 編集'],()=>billDialog(p,redraw),{class:'rough-side'})):null);
 const cm=commsOf(p),commsCard=card(['連絡の設定',infoTip(COMMS_TIP,'連絡の設定の説明')],null,
  el('dl',{class:'rough-cs-sums rough-cs-comms'},booking.CLIENT_MAILS.map(x=>el('div',{class:cm[x.k]===false?'is-off':''},el('dt',{text:x.name}),el('dd',{text:cm[x.k]===false?'送らない':'送る'})))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('pen'),' 編集'],()=>commsDialog(p,redraw),{class:'rough-side','aria-label':'連絡の設定を編集'})):null);
 // 保存したカード sits under the billing history (Jobber: Payment methods, under the client's billing history); 自由な欄 under
 // 連絡先 (Jobber: the client's custom fields in its details). Both always in the same place.
 const cardsCard=billing==='none'&&!admin?null:savedCardCard(p,redraw,admin||billing==='full');
 return el('div',{class:'rough-cs-info'},kpiBand(p),el('div',{class:'rough-cs-cols'},el('div',{class:'rough-cs-main'},contact,customFieldsCard(p,redraw,admin),placeCard,nextCard,billCard,payCard,cardsCard),el('aside',{class:'rough-cs-side'},overview,lastCard,commsCard,noteCard(p,redraw))));
}

// ---- MSG：お客様とのやり取りをチャットの形で（Jobber の Communication・Housecall Pro の Activity feed） ----
// The customer's side is the 予約フォーム they sent; the company's side is every mail of the booking's flow
// and the replies written here. Each one shows its 受付番号.
const MAIL_FILES={quote:'見積書',invoice:'請求書',receipt:'領収書',month:'1か月分の請求書',monthrc:'1か月分の領収書',adjust:'調整書',report:'作業の報告'};
function threadOf(p){
 return [...p.list.map(b=>({t:b.got,b,side:'form',title:'予約フォームから依頼',text:b.service})),
  ...p.list.flatMap(b=>(b.mails||[]).filter(m=>m.type!=='booking-notice').map(m=>({t:m.t,b,side:'us',title:mailLabel(m.type)+(m.off?'：'+booking.OFF_WORD:m.to==='bill'?'（請求先あて）':''),text:m.files?.length?'添付：'+m.files.map(f=>MAIL_FILES[f.split('@')[0]]||f).join('・'):'',failed:m.failed,off:m.off}))),
  ...p.list.flatMap(b=>booking.inboxOf(b).map(m=>({t:m.t,b,side:'form',title:'お客様からの返信',text:m.text}))),
  ...p.msgs.map(m=>({t:m.t,b:p.list.find(b=>b.no===m.no)||{no:m.no},side:'us',title:'返信',text:m.text,sample:true})),
  // 取引明細書 is about the customer, not one booking: no 受付番号, and its copy opens from the bubble.
  ...p.statements.map(x=>({t:x.t,b:null,side:'us',title:'取引明細書'+(x.off?'：'+booking.OFF_WORD:billOf(p).mail&&x.to===billOf(p).mail?'（請求先あて）':''),text:'期間：'+x.data.period+'・残り '+money(x.data.balance),stmt:x,sample:!x.off,off:x.off}))].sort((x,y)=>x.t-y.t);
}
const replyTemplates=()=>{try{return settings.replyTemplates?.()||[];}catch{return [];}};
function msgTab(p,redraw){
 const list=threadOf(p),books=[...p.list].sort((x,y)=>y.got-x.got);
 const thread=el('ol',{class:'rough-cs-thread'},list.length?list.map(m=>el('li',{class:'rough-cs-bubble is-'+(m.side==='form'?'them':'us')+(m.failed?' is-failed':'')},
  el('div',{class:'rough-cs-bubblehead'},el('strong',{text:m.title+(m.failed?'（送れませんでした）':'')}),m.b?el('a',{href:bookingHref(m.b.no),text:m.b.no}):null),
  m.text?el('p',{text:m.text}):null,m.stmt?button([icon('paperclip'),' '+fileOf(m.stmt.data)],()=>viewStatement(m.stmt),{class:'rough-link-button rough-cs-stmtfile'}):null,el('span',{class:'rough-cs-bubbletime',text:stamp(m.t)+(m.sample?'・見本のため送っていません':'')}))):el('li',{class:'rough-cs-empty',text:'やり取りはまだありません。'}));
 if(!books.length)return card('MSG',null,thread);
 const no=el('select',{'aria-label':'どの予約のこと'},books.map(b=>el('option',{value:b.no,text:b.no+'　'+b.service})));if(pickNo&&books.some(b=>b.no===pickNo))no.value=pickNo;
 const text=el('textarea',{rows:3,placeholder:'お客様へのメッセージ','aria-label':'お客様へのメッセージ'});
 const fill=s=>s.replaceAll('{お客様の名前}',p.name).replaceAll('{受付番号}',no.value);
 const temps=replyTemplates();
 const chips=temps.length?el('div',{class:'rough-cs-temps',role:'group','aria-label':'返信テンプレート'},temps.map(r=>button(r.title,()=>{text.value=fill(r.body);text.focus();},{class:'rough-cs-temp'}))):null;
 const send=async()=>{
  if(!text.value.trim()){text.focus();return;}
  if(!await confirmPopup('このメッセージを送りますか？',[p.name+' 様（'+p.mail+'）','受付番号 '+no.value],{go:true,tip:'業者の共通のアドレスから、メールで送ります。\nこの見本では、実際には送りません。'}))return;
  const o=own(p.id);o.msgs=[...(o.msgs||[]),{t:Math.max(NOW,Date.now()),no:no.value,text:text.value.trim()}];keep();booking.inboxDone(no.value);redraw();toast('メッセージを送りました（見本のため、実際には送っていません）');};
 const composer=el('div',{class:'rough-cs-composer'},el('div',{class:'rough-cs-composerrow'},el('label',{class:'rough-cs-composerno'},el('span',{text:'受付番号'}),no)),text,chips,
  el('div',{class:'rough-cs-composerfoot'},button([icon('paper-plane'),' 送信'],send,{class:'primary'})));
 const node=card(['MSG',infoTip('このお客様とのやり取りです。\n左はお客様から、右は会社からです。\nメッセージは、選んだ受付番号の予約のこととして残ります。','MSGの説明')],null,thread,composer);
 requestAnimationFrame(()=>{thread.scrollTop=thread.scrollHeight;});
 return node;
}

// ---- 予約一覧：このお客様の予約（仕様：利用日・受付番号・サービス・今回の訪問先・状態・金額・見積書・請求書・写真動画・返金） ----
// The PDF opens in 予約一覧's viewer when it lets this page use it; until then the booking opens.
const openDoc=(b,k)=>{if(typeof booking.openDoc==='function')booking.openDoc(b,k);else location.hash=bookingHref(b.no);};
const pdf=(b,k,name)=>button(el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:28,height:28,alt:''}),()=>openDoc(b,k),{class:'rough-icon-button rough-cs-pdf','aria-label':name+'を開く（'+b.no+'）',title:name});
const site=b=>b.address.split(',').slice(0,2).join(',');
function bookingsTab(p){
 const list=[...p.list].sort((x,y)=>(y.at||'9').localeCompare(x.at||'9')||y.got-x.got);
 return card('予約一覧',null,rows([['利用日'],['受付番号'],['サービス'],['訪問先'],['状態'],['金額','is-num'],['見積書','is-icon'],['請求書','is-icon'],['写真・動画','is-icon'],['返金','is-num']],list.map(b=>{
  const media=b.media||[],bill=b.docs?.invoice?'invoice':b.docs?.month?'month':'';
  return el('tr',openRow(bookingHref(b.no)),
   el('td',{},b.at?dayCell(b.at):el('span',{text:'未選択'})),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),
   el('td',{},placeLink(site(b),'今回の訪問先')),el('td',{},stateCell(b)),el('td',{class:'is-num'},b.status==='cancelled'?none():el('span',{text:money(amount(b))})),
   el('td',{class:'is-icon'},b.docs?.quote?pdf(b,'quote','見積書'):none()),el('td',{class:'is-icon'},bill?pdf(b,bill,'請求書'):none()),
   el('td',{class:'is-icon'},media.length?button([tileIcon('photo',24),el('span',{text:'×'+media.length})],()=>mediaDialog(media,0,b.name+' 様の写真・動画（'+b.no+'）'),{class:'rough-icon-button rough-cs-media','aria-label':'写真・動画を見る（'+mediaText(media)+'）',title:mediaText(media)}):none()),
   el('td',{class:'is-num'+(b.refunded?' rough-cs-minus':'')},b.refunded?el('span',{text:'−'+money(b.refunded)}):none()));}),'予約はありません。','rough-cs-bookings'));
}

// From a booking's 「MSGで返事」: open on MSG with that booking chosen to answer.
let pickNo='';
export function detailView(id,role,query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-cs-detail'}),admin=role==='company_admin';
 if(tabOf!==id){tab='info';tabOf=id;noteShow='all';}
 if(query.get('tab')==='msg'){tab='msg';pickNo=query.get('no')||'';}
 const body=el('div',{class:'rough-cs-body'}),head=el('div');
 const nav=el('nav',{class:'policy-tabs rough-tabs rough-cs-tabs',role:'tablist','aria-label':'お客様の情報の分類'});
 function show(k){tab=k;draw();}
 function draw(){
  const p=findPerson(id);
  if(!p){head.replaceChildren();nav.hidden=true;body.replaceChildren(el('p',{class:'rough-cs-empty'},'このお客様は見つかりません。',el('a',{href:listHref(),text:'顧客名簿へ'})));return;}
  if(p.id!==id){location.hash=customerHref(p.id);return;}
  // The header says who it is: name, 顧客ID, the phone to call (仕様：青い下線の通話の入口), ステータス and タグ.
  head.replaceChildren(el('header',{class:'rough-cs-head'},el('h2',{class:'rough-cs-title'},clipText(p.name+' 様')),
   el('div',{class:'rough-cs-idline'},el('span',{class:'rough-cs-idtext',text:p.id}),el('span',{class:'rough-cs-phone'},tel(p)),
    el('span',{class:'rough-cs-tagbox is-flag'},headFlag(p)),
    el('span',{class:'rough-cs-tagbox is-marker'},...p.marks.map(m=>el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m)},tagMark('tag'),el('span',{text:m}))),
     admin?button(icon('pen'),()=>markDialog(p,draw),{class:'rough-icon-button rough-cs-markedit','aria-label':WORD.tag+'を付ける',title:WORD.tag+'を付ける'}):null)),
   // Archived: say so at the top, with the way back for 管理者 (Jobber: 「Unarchive」 at the top of the client).
   p.archived?el('div',{class:'rough-cs-review is-head is-archived',role:'status'},el('span',{class:'rough-cs-reviewtext'},el('strong',{text:'アーカイブしたお客様です'}),
    el('span',{text:stamp(p.archived.t)+' にアーカイブしました。顧客名簿の一覧には出ません。'})),admin?button('アーカイブを戻す',()=>unarchiveCustomer(p,draw),{class:'rough-side'}):null):null,
   // 確認事項 near the ステータス (仕様：NEWの近くに出す。管理者権限以上だけ). The words are the 仕様's 文の案.
   ...(admin?reviewPairs().filter(x=>x.keep.id===p.id||x.drop.id===p.id).map(x=>{const o=x.keep.id===p.id?x.drop:x.keep,b=[...o.list].sort((u,v)=>v.got-u.got)[0];
    return el('div',{class:'rough-cs-review is-head',role:'status'},el('span',{class:'rough-cs-reviewtext'},el('strong',{text:'同じお客様の可能性があります'}),
     el('span',{},'似ているお客様：',el('a',{href:customerHref(o.id),text:o.name+' 様（'+o.id+'）'}),b?'／最新の受付番号：':'',b?el('a',{href:bookingHref(b.no),text:b.no}):null,b&&o.latest?'（利用日：'+dayText(o.latest)+'）':'')),
     button('確認する',()=>reviewDialog(draw,p.id),{class:'rough-side'}));}):[])));
  const msgN=threadOf(p).length;
  nav.replaceChildren(...TABS.map(([k,label])=>button(label+(k==='msg'?'（'+msgN+'）':k==='bookings'?'（'+p.list.length+'）':''),()=>show(k),{role:'tab','data-tab':k,class:k===tab?'active':'','aria-selected':String(k===tab)})));
  body.replaceChildren(tab==='msg'?msgTab(p,draw):tab==='bookings'?bookingsTab(p):infoTab(p,admin,draw,show,role));
 }
 draw();
 node.append(head,nav,body);
 return node;
}

import {wrongDate} from './rough-date.js';
import {el,button,icon,tileIcon} from './elements.js';
import {sw} from './rough-switch.js';
import {fileBox,pdfMark} from './rough-files.js';
import {openForm} from './rough-form-page.js';
import {partSwitch} from './rough-part-switch.js';
import {clipText,infoTip,toast,undoToast,roughDialog,field,askDelete,confirmPopup,PAY_TERMS,invoiceRule} from './rough-settings-view.js';
import * as settings from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {allTicks} from './rough-find.js';
import {clockMs} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {bookingHref,money,amount,placeLink,NOW} from './rough-bookings-view.js';
import {flagName,markers,markerColor,quoteMarker} from './rough-settings-extra.js';
import {mediaDialog,mediaText,mediaPage,mediaName} from './rough-media.js';
import {own,keep,findPerson,mergesInto,unmerge,round2,reviewPairs,openBookings,keepUntil,archive,unarchive,remove,KEEP_YEARS,statementOf,STATEMENT_PERIODS,ownerWith,newId,addressKey,digits,shortAddress} from './rough-customers-data.js';
import {reviewDialog,mergeDialog} from './rough-customers-review.js';
import {threadOf,msgTab} from './rough-customers-msg.js';
import {MORE_HEAD,moreButton,moreCell} from './rough-due-parts.js';
import {openViewer,photoPage,pdfPage} from './rough-viewer.js';
import {WORD,ARCHIVED,NO_TIME,listHref,customerHref,none,dayCell,whenCell,dayText,stamp,stateCell,card,rows,openRow,plainDialog,termWord} from './rough-customers-parts.js';

// One customer's page (叩き台). Tabs as in Jobber's client page (Client information・Communication) and the
// 仕様 (概要・MSG・予約一覧). 概要 follows Jobber's sections: contact info → properties → schedule → billing,
// with Overview, Last communication and Notes on the right; the cards on top are ServiceTitan's Customer Summary.
const TABS=[['info','概要'],['msg','MSG'],['bookings','予約一覧'],['files','ファイル']];
let tab='info',tabOf='';
export const headFlag=p=>{const n=p.archived?ARCHIVED.name:flagName(p.flag);return n?clipText(n):none();};
const tel=p=>p.phone?el('a',{href:'tel:'+p.phone.replace(/\s/g,''),class:'rough-cs-tel',text:p.phone}):none();
// Who is working: the name given by the page (the sidebar's login), else the role's name.
let ME='会社管理者';

// ---- editing (管理者権限以上) ----
// An edit adds a row to the contact history; the old name・phone・mail stay (仕様：共通条件「前の情報も残す」).
// As Jobber's client: 個人か会社か with the company name (https://help.getjobber.com/en/articles/client-basics/ : Company Name,
// the import's「Is Company?」), more phone numbers and mails with a type (Main・Work・Personal), and the lead source chosen from
// a list. Needed: the name and one of 電話番号・メール (the same rule as the 予約フォーム, the CSV and the 見分け方).
export const PHONE_TYPES=[['mobile','携帯'],['home','自宅'],['work','勤務先'],['other','その他']],MAIL_TYPES=[['personal','個人'],['work','勤務先'],['other','その他']];
const typeName=(list,k)=>(list.find(([v])=>v===k)||list.at(-1))[1];
export const abnOk=v=>!v||/^\d{11}$/.test(v.replace(/\s/g,''));
export const mailOk=v=>/^\S+@\S+\.\S+$/.test(v);
// A phone number: digits, spaces, + ( ) and - , 6 digits (Australia's 13 numbers) to 15 (E.164). Full-width ones, and the long marks a Japanese keyboard types
// for a hyphen, are kept half-width.
export const phoneText=v=>String(v||'').normalize('NFKC').replace(/[ー−‐‑–—]/g,'-').trim();
export const phoneOk=v=>{const t=phoneText(v),n=t.replace(/\D/g,'').length;return !t||/^[\d\s+()-]+$/.test(t)&&n>=6&&n<=15;};
export const PHONE_BAD='電話番号の形を確認してください。';
export const NO_MAIL='メールが登録されていません。お客様の情報に、メールを足してください。';
// Rows of a type and a value, added with 「＋」 and taken off with ×.
export function moreRows(list,types,kind,label){
 const box=el('div',{class:'rough-cs-more'}),items=[];
 const add=(x={type:types[0][0],value:''})=>{const t=el('select',{'aria-label':label+'の種類'},types.map(([v,l])=>el('option',{value:v},l)));t.value=x.type;
  const v=el('input',{type:kind,value:x.value,'aria-label':label});const row=el('div',{class:'rough-cs-morerow'},t,v,button('×',()=>{items.splice(items.indexOf(it),1);row.remove();},{class:'rough-icon-button','aria-label':label+'を外す',title:label+'を外す'}));
  const it={t,v,row};items.push(it);box.insertBefore(row,addBtn);};
 const addBtn=button([icon('plus'),' '+label],()=>{add();items.at(-1).v.focus();},{class:'rough-link-button rough-cs-moreadd'});
 box.append(addBtn);list.forEach(x=>add(x));
 return {node:box,read:()=>items.map(x=>({type:x.t.value,value:kind==='tel'?phoneText(x.v.value):x.v.value.trim()})).filter(x=>x.value),inputs:()=>items.map(x=>x.v)};
}
const editCustomer=p=>openForm('edit',{id:p.id},{label:p.name+' 様'});
function markDialog(p,redraw){
 const auto=quoteMarker(),mine=markers().filter(m=>m.name!==auto);
 const list=el('div',{class:'rough-cs-checks is-column'},mine.map(m=>{const x=el('input',{type:'checkbox',name:'mark',value:m.name});x.checked=p.marks.includes(m.name);
  return el('label',{class:'rough-check'},x,el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m.name),text:m.name}));}));
 roughDialog(WORD.tag+'を付ける',el('div',{class:'rough-form'},field(WORD.tag,el('div',{},allTicks(()=>list,WORD.tag),list),552)),{width:520,saveLabel:'保存',
  tip:(p.marks.length?'今は、「'+p.marks.join('」「')+'」が付いています。':'今は、何も付いていません。')+'\n\n① 付ける物に、チェックを入れます。\n② 外す物は、チェックを外します。\n③ 「保存」を押します。\n\n氏名の下と、顧客名簿の一覧に出ます。\n\n'+(auto?'「'+auto+'」は自動で付くので、ここには出ません。\n':'')+'種類は、設定の「ステータス管理」で増やせます。',onSave(){
  own(p.id).markers=[...list.querySelectorAll('input:checked')].map(x=>x.value);keep();redraw();toast(WORD.tag+'を保存しました');}});
}
// ---- 請求と連絡の設定（Jobber の顧客の Payment terms・Billing address・Communication settings。管理者権限以上） ----
// Kept on the customer (the kept one after a merge); 予約一覧 reads them when it makes a paper or sends an automatic mail.
// The papers made before keep what they were made with (keepPapers copies them first).
const billOf=p=>own(p.id).bill||{};
const commsOf=p=>own(p.id).comms||{};
const companyTerms=()=>termWord(invoiceRule().terms);
const BILL_TIP='このお客様の、請求書の宛名・送り先・期日です。\n\n・支払いの期日：請求書を送った日から数えます。\n・請求先の住所：請求書と領収書の宛名の住所です。\n・請求書を送るメール：領収書と支払いの催促も、ここに送ります。\n\n薄い字は、このお客様だけの決まりがない時の内容です。';
const BILL_EDIT_TIP='今は、空の欄に、設定やお客様の情報をそのまま使っています。\n\n① このお客様だけ変える欄に入れます。\n② 「保存」を押します。\n\nこれから作る請求書と領収書が、新しい内容になります。\n前に送った書類は、変わりません。\n\n・支払いの期日：「設定のとおり」は、「決済と請求」の期日です。\n・請求先の住所：空の時は、予約の現場の住所を使います。\n・請求書を送るメール：空の時は、お客様のメールです。\n\n元に戻す時は、欄を空にして「保存」を押します。';
function billDialog(p,redraw){
 const b=billOf(p),terms=el('select',{'aria-label':'支払いの期日'},[['','設定のとおり（'+companyTerms()+'）'],...PAY_TERMS.map(([v])=>[v,termWord(v)])].map(([v,l])=>el('option',{value:v},l)));terms.value=b.terms||'';
 const address=el('input',{type:'text',value:b.address||''}),mail=el('input',{type:'email',value:b.mail||'',placeholder:p.mail});
 const ft=field('支払いの期日',terms,292),fa=field('請求先の住所',address,600),fm=field('請求書を送るメール',mail,600);
 roughDialog('請求書の送り先と期日を編集',el('div',{class:'rough-form'},ft,fa,fm),{saveLabel:'保存',tip:BILL_EDIT_TIP,onSave(){
  fm.setError('');
  if(mail.value.trim()&&!/^\S+@\S+\.\S+$/.test(mail.value.trim())){fm.setError('メールの形を確認してください。');mail.focus();return '入力を確認してください。';}
  // The mail stays the billing contact's while it is not changed here (ほかの連絡先「請求の連絡先」).
  const x={terms:terms.value,address:address.value.trim(),mail:mail.value.trim(),contact:b.contact&&mail.value.trim()===b.mail?b.contact:''};for(const k of Object.keys(x))if(!x[k])delete x[k];
  booking.keepPapers();const o=own(p.id);if(Object.keys(x).length)o.bill=x;else delete o.bill;keep();redraw();toast('請求書の送り先と期日を保存しました');}});
}
// Jobber turns these on for every client and lets each one be turned off; the other mails (the date fixed, the papers,
// a refund) always go, as they are the booking itself.
const COMMS_TIP='このお客様に、自動で送るメールです。\n\n・予約日時の前のお知らせ：予約日時と下見の前に送ります。\n・日時・見積書の返事の催促：日時や見積書の返事を待っている時に送ります。\n・支払いの催促：請求書の期日を過ぎた時に送ります。\n・取引明細書も、「支払いの催促」に入ります。\n\n予約の確定・請求書・領収書・返金などのメールは、いつも送ります。';
const COMMS_EDIT_TIP='今は、チェックの付いたメールが、自動で届きます。\n\n① 止めるメールのチェックを外します。\n② 「保存」を押します。\n\nそのメールは、このお客様に届かなくなります。\n送らなかったことは、予約の「途中経過」に残ります。\n\n・予約日時の前のお知らせ：止めても、現場の連絡先には届きます。\n・支払いの催促：止めると、取引明細書のメールも届きません。\n\n期日を過ぎた請求は、ダッシュボードの「対応が必要」に出ます。\n\n予約の確定・請求書・領収書・返金などのメールは、止まりません。';
// One tick a mail, on while it is sent. read(): the ones turned off, as they are kept. Also on 新規追加 (rough-customer-form.js).
export function mailTicks(now={}){
 const xs=booking.CLIENT_MAILS.map(x=>{const b=el('input',{type:'checkbox',value:x.k});b.checked=now[x.k]!==false;return {x,b};});
 return {node:el('div',{class:'rough-cs-checks is-column'},xs.map(({x,b})=>el('label',{class:'rough-check'},b,el('span',{text:x.name})))),read:()=>Object.fromEntries(xs.filter(({b})=>!b.checked).map(({x})=>[x.k,false]))};
}
function commsDialog(p,redraw){
 const ticks=mailTicks(commsOf(p));
 roughDialog('自動メールの設定を編集',el('div',{class:'rough-form'},field('送るメール',ticks.node,600)),{width:334,saveLabel:'保存',tip:COMMS_EDIT_TIP,onSave(){
  const o=own(p.id),off=ticks.read();
  if(Object.keys(off).length)o.comms=off;else delete o.comms;keep();redraw();toast('自動メールの設定を保存しました');}});
}

// ---- 取引明細書（Jobber の Client statements: Billing ›「+」› Statement。管理者権限以上） ----
// https://help.getjobber.com/en/articles/client-billing-history/ : the three periods, the columns (Date, Description, Amount,
// Payment, Tip, Balance), the balance owed in red, 「Download/Preview」 and 「Email to Client」 with the statement attached.
// It is for reference: the customer pays each invoice, not the statement. The numbers are 顧客名簿's statementOf (予約一覧's
// amounts and 残り). A statement sent keeps a copy of what it showed, as the papers do; it is not a tax invoice.
const STATEMENT_TIP='請求・支払い・返金と、残りの金額をまとめた書類です。\n今は、まだ送っていません。\n\n① 「期間」を選びます。\n② 右の書類で、中身を確かめます。\n③ 「送る」を押します。\n\n請求書を送るメールに、PDFを付けて届きます。\n支払いは、取引明細書ではなく、それぞれの請求書からです。\n\n・これまでのすべて：はじめての取引から\n・最後に全額の支払いが済んだ後から：残りが0になった日の後から\n・始める日を選ぶ：その日から（前の分は「繰越」の1行）\n\n残りには、まだ期日になっていない請求も入ります。\nチップは入りません。';
const pad2=n=>String(n).padStart(2,'0');
const dayOf=t=>{const x=new Date(t);return x.getFullYear()+'/'+pad2(x.getMonth()+1)+'/'+pad2(x.getDate());};
const periodOf=d=>d.fromDay?d.fromDay+'〜'+d.toDay:'取引なし';
// What the page shows, as plain data: a sent statement keeps it (the company, the customer's billing, the rows of then).
function statementData(p,opt){
 const s=statementOf(p,opt),bl=billOf(p),billTo=[...p.list].reverse().find(b=>b.billTo)?.billTo;
 return {t:clockMs(NOW),id:p.id,issuer:settings.companySnapshot(),period:periodOf(s),opening:s.opening,showOpening:s.mode==='from'&&!!s.from,
  // The customer's company (概要の連絡先) first; else the newest booking's 請求先 (as before a customer had one).
  to:{name:p.name,company:p.org?.company||billTo?.company||'',abn:p.org?.company?p.org.abn||'':billTo?.abn||'',address:bl.address||p.home,phone:p.phone},
  rows:s.rows.map(r=>({t:r.t,no:r.b?.no||'',kind:r.kind,text:r.text,bill:r.bill??null,pay:r.pay??null,tip:r.tip??null,balance:r.balance})),
  billed:s.billed,paid:s.paid,tips:s.tips,balance:s.balance,fromDay:s.fromDay,toDay:s.toDay};
}
const fileOf=d=>'取引明細書_'+d.id+'_'+dayOf(d.t).replaceAll('/','')+'.pdf';
// The statement's own table (Jobber: Date, Description, Amount, Payment, Tip, Balance), the same as the template in 設定 › 署名・書類.
const STATEMENT_COLUMNS=[['日付'],['受付番号'],['内容'],['請求','is-num'],['お支払い','is-num'],['チップ','is-num'],['残り','is-num']];
const cellOf=n=>n==null?'':money(n);
// The paper itself: 予約一覧's A4 paper (bookingDocument) with the statement's table, from the copy kept (d), so a statement
// sent keeps the company and the rows of then.
function statementPage(d){
 const opening=d.showOpening?[Object.assign([d.fromDay,'','前の期間からの繰越','','','',cellOf(d.opening)],{cls:'is-opening'})]:[];
 return settings.bookingDocument('statement',{issuer:d.issuer,no:d.id,idLabel:'顧客ID',period:d.period,date:dayOf(d.t),
  name:d.to.name,company:d.to.company,abn:d.to.abn,address:d.to.address,phone:d.to.phone,
  columns:STATEMENT_COLUMNS,cells:[...opening,...d.rows.map(r=>[dayOf(r.t),r.no,r.text,cellOf(r.bill),cellOf(r.pay),cellOf(r.tip),cellOf(r.balance)])],empty:'この期間の取引はありません。',
  totals:[...(d.showOpening?[['繰越',money(d.opening)]]:[]),['請求の合計',money(d.billed)],['お支払いの合計（返金を引いた額）',money(d.paid)],...(d.tips?[['チップ（残りに含みません）',money(d.tips)]]:[])],
  total:money(d.balance),owed:d.balance>0.004,notes:d.balance<-0.004?['残りの金額に「−」が付いている時は、その金額をお預かりしています。']:[]});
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
export const viewStatement=s=>openStatement(s.data,s.off?'このお客様は「支払いの催促」を止めているため、送っていません。':'送った時の内容です。\n後で取引があっても、この取引明細書は変わりません。');
function statementDialog(p,redraw){
 const mode=el('select',{'aria-label':'期間'},STATEMENT_PERIODS.map(([v,l])=>el('option',{value:v},l)));
 const n=new Date(NOW),from=el('input',{type:'date','aria-label':'始める日',value:n.getFullYear()+'-'+pad2(n.getMonth()+1)+'-01'});
 const fromField=field('始める日',from,220),mailSlot=el('div',{});
 // The small A4 beside the form opens in the PDF viewer (印刷 there), as 予約一覧's papers do.
 const docSlot=el('div',{class:'rough-docsplit-doc rough-doc-zoom',role:'button',tabindex:'0','aria-label':'書類を大きく見る',onclick:()=>openStatement(d),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openStatement(d);}}});
 const off=commsOf(p).chase===false,to=billOf(p).mail||p.mail,error=el('p',{class:'rough-field-error rough-cs-nomail',role:'alert',hidden:true,text:NO_MAIL});
 let d=null;
 const draw=()=>{fromField.hidden=mode.value!=='from';d=statementData(p,{mode:mode.value,from:from.value});docSlot.replaceChildren(settings.fitPage(statementPage(d)));
  mailSlot.replaceChildren(off?el('p',{class:'rough-cs-warn',text:'！ このお客様は、自動メールの設定で「支払いの催促」を止めています。送っても、メールは届きません（MSGに「'+booking.OFF_WORD+'」と残ります）。'}):statementMail(p,d,to));};
 mode.addEventListener('change',draw);from.addEventListener('change',draw);
 const body=el('div',{class:'rough-docsplit is-wide rough-cs-stmtsplit'},el('div',{class:'rough-docsplit-main rough-form'},field('期間',mode,292),fromField,el('h4',{class:'rough-cs-subhead',text:off?'メール':'送るメール'}),mailSlot,error),docSlot);
 draw();
 const send=async close=>{
  if(wrongDate(body))return;
  if(!off&&!to){error.hidden=false;error.scrollIntoView({block:'nearest'});return;}
  const ok=off?await confirmPopup('送らない設定です',['「支払いの催促」を止めているお客様です。','メールは送らず、MSGに「'+booking.OFF_WORD+'」と残しますか？'],{go:true})
   :await confirmPopup('取引明細書を送る',[p.name+' 様（'+to+'）','期間：'+d.period,'残りの金額：'+money(d.balance)],{go:true,tip:'今は、まだ送っていません。\n\n「はい」を押すと、下のメールに、取引明細書のPDFを付けて送ります。\n送った取引明細書は、このお客様の「MSG」に残ります。\n\nこの見本では、実際には送りません。'});
  if(!ok)return;
  const x={id:'s'+Math.random().toString(36).slice(2,9),t:d.t,to,off,data:d},o=own(p.id);o.statements=[...(o.statements||[]),x];keep();close();redraw();
  undoToast(off?'取引明細書を送りませんでした（お客様の設定）':'取引明細書を送りました（見本のため、実際には送っていません）',{onUndo(){const y=own(p.id);y.statements=(y.statements||[]).filter(s=>s.id!==x.id);keep();redraw();}});
 };
 plainDialog('取引明細書',STATEMENT_TIP,body,close=>[button('閉じる',close),button([icon('paper-plane'),' 送る'],()=>send(close),{class:'primary'})],960);
}

// ---- アーカイブと削除（Jobber「Archive」「Delete」。管理者権限以上） ----
const nowT=()=>clockMs(NOW);
const noList=(xs,most=3)=>xs.slice(0,most).map(b=>b.no).join('・')+(xs.length>most?' ほか'+(xs.length-most)+'件':'');
// Jobber: open work has to be finished first (requests・quotes・jobs closed, invoices paid or bad debt).
async function archiveCustomer(p,redraw,asked=false){
 const open=openBookings(p);
 if(open.length){await confirmPopup('アーカイブできません',['終わっていない予約があります。',noList(open),'作業を完了して精算・返金するか、取り消してから、アーカイブしてください。'],{ok:'閉じる'});return;}
 if(!asked&&!await confirmPopup('お客様をアーカイブ',['「'+p.name+' 様」をアーカイブしますか？','顧客名簿の一覧に出なくなります。'],{go:true,
  tip:'今は、顧客名簿の一覧に出ています。\n\n「はい」を押すと、一覧に出なくなります。\n予約・書類・支払いの記録は、そのまま残ります。\n予約一覧・予約スケジュール・集計レポートも変わりません。\n\nもう一度見る時：\n① 顧客名簿の「検索」を押します。\n② '+WORD.flag+'で「'+ARCHIVED.name+'」を選びます。\n③ お客様のページの「アーカイブから戻す」で、一覧に戻せます。\n\n新しい受付があると、自動で一覧に戻ります。'}))return;
 archive(p.id);redraw();
 undoToast(p.name+' 様をアーカイブしました',{onUndo(){unarchive(p.id);redraw();}});
}
async function unarchiveCustomer(p,redraw){
 if(!await confirmPopup('アーカイブから戻す',['「'+p.name+' 様」を、顧客名簿の一覧に戻しますか？'],{go:true}))return;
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
  const tip='今は、お金の記録があるので、削除できません。\nオーストラリアでは、税務署（ATO）の決まりで'+KEEP_YEARS+'年間残します。\n\n・'+KEEP_YEARS+'年の数え方：記録を作った日か、取引が終わった日の、遅い方から\n・残す記録：請求書・領収書・支払い・経費\n\nお客様に削除を頼まれた時も、この記録は消せません。\n（プライバシー法の原則 APP 11.2）\n\n一覧から外すだけなら、「アーカイブ」を使います。';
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
 if(!await confirmPopup('お客様を削除',['「'+p.name+' 様」を本当に削除しますか？','削除すると復元できません。'],{extra,
  tip:'今は、顧客名簿に入っています。\n\n「はい」を押すと、名簿から消えます。\n下に並ぶ予約・メモ・MSGも、一緒に消えます。\n元には戻せません。\n\n記録を残して、一覧から外すだけなら、「いいえ」を押して「アーカイブ」を使います。'}))return;
 // From the list's 「…」 the page is the list already, so it is drawn again in place.
 remove(p.id);if(location.hash===listHref())redraw();else location.hash=listHref();toast(p.name+' 様を削除しました');
}
async function undoMerge(p,m,redraw){
 if(!await confirmPopup('統合を戻す',[m.from+' を、別のお客様に戻します。'],{go:true,tip:'今は、'+m.from+' の予約と記録が、'+p.id+' にまとまっています。\n\n「はい」を押すと、2人のお客様に分かれます。\n'+m.from+' の予約・メモ・ファイルは、'+m.from+' に戻ります。\n氏名と連絡先も、統合する前に戻ります。\n\n元に戻らない物：\n・統合の後に足したメモ・ファイル・MSG・'+WORD.tag+'：'+p.id+' に残ります。\n・統合の後に「編集」した氏名と連絡先：'+p.id+' に残ります。\n'+(m.card?'・'+m.from+' の保存したカード（'+m.card+'）：統合した時に削除しました。\n':'')+'\nもう一度まとめる時は、「統合」から選びます。'}))return;
 unmerge(m);redraw();toast(m.from+' を別のお客様に戻しました');
}

// ---- notes (Jobber の Notes・Housecall Pro の Private notes) ----
// The customer's own notes can be pinned (Jobber: pinning is for client notes only), changed and deleted.
// The notes written on each booking are shown with their 受付番号 and are changed on the booking.
const noteId=()=>'n'+Math.random().toString(36).slice(2,9);
function noteDialog(p,redraw,note=null){
 const text=el('textarea',{rows:5}),f=field('メモ',text,600);text.value=note?.text||'';
 roughDialog(note?'社内メモを編集':'新規追加',el('div',{class:'rough-form'},f),{saveLabel:note?'保存':'追加',tip:(note?'今のメモを書き直します。\n\n① 文を直します。\n② 「保存」を押します。':'このお客様について、社内で知っておくことを残します。\n\n① 文を書きます。\n② 「追加」を押します。')+'\n\nこのお客様の、どの予約からも見えます。\nお客様には見えません。',onSave(){
  f.setError('');if(!text.value.trim()){f.setError('メモを入れてください。');text.focus();return '入力を確認してください。';}
  const o=own(p.id);
  if(note)o.notes=(o.notes||[]).map(x=>x.id===note.id?{...x,text:text.value.trim(),edited:clockMs(NOW)}:x);
  else o.notes=[{id:noteId(),t:clockMs(NOW),who:ME,text:text.value.trim(),pin:false},...(o.notes||[])];
  keep();redraw();toast(note?'メモを保存しました':'追加しました');}});
}
// A merged customer's notes were kept under the merged 顧客ID; they are found by their id.
const ownerOf=(p,note)=>[p.id,...mergesInto(p.id).map(m=>m.from)].find(id=>(own(id).notes||[]).some(x=>x.id===note.id));
function changeNote(p,note,fn){const o=own(ownerOf(p,note)||p.id);o.notes=fn(o.notes||[]);keep();}
let noteShow='all';
export function noteCard(p,redraw){
 const mine=p.notes.map(n=>({...n,mine:true})),onBookings=p.list.flatMap(b=>(b.notes||[]).map(n=>({...n,b})));
 const all=[...mine,...onBookings].filter(n=>noteShow==='all'||(noteShow==='mine')===!!n.mine).sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.t-x.t);
 const pick=el('div',{class:'rough-cs-notepick'},partSwitch([['all','すべて'],['mine','お客様'],['booking','予約']],noteShow,k=>{noteShow=k;redraw();},'メモの絞り込み'));
 const item=n=>el('li',{class:n.pin?'is-pinned':''},
  el('div',{class:'rough-cs-notehead'},n.pin?el('span',{class:'rough-cs-pin','aria-label':'ピン留め'},icon('thumbtack')):null,
   el('span',{class:'rough-cs-notemeta',text:stamp(n.t)+'・'+(n.who||'—')}),n.b?el('a',{href:bookingHref(n.b.no),text:n.b.no}):null,
   n.mine?el('span',{class:'rough-cs-notetools'},
    button(icon('thumbtack'),()=>{changeNote(p,n,xs=>xs.map(x=>x.id===n.id?{...x,pin:!x.pin}:x));redraw();toast(n.pin?'ピン留めを外しました':'ピン留めしました');},{class:'rough-icon-button'+(n.pin?' is-on':''),'aria-label':n.pin?'ピン留めを外す':'ピン留めする',title:n.pin?'ピン留めを外す':'ピン留めする'}),
    moreButton('メモ',[{text:'編集',fn:()=>noteDialog(p,redraw,n)},{text:'削除',fn:async()=>{if(!await askDelete('このメモ','',null,'メモ'))return;changeNote(p,n,xs=>xs.filter(x=>x.id!==n.id));redraw();toast('メモを削除しました');}}])):null),
  el('p',{text:n.text}));
 return el('section',{class:'rough-bk-notes rough-cs-notes'},
  el('div',{class:'rough-cs-cardhead'},el('h3',{},'メモ',infoTip('社内の人だけが見るメモです。\n\n・お客様：このお客様のメモです。どの予約からも見えます。\n・予約：それぞれの予約に書いたメモです。\n・ピン留め：いつも一番上に出ます。','メモの説明')),
   el('div',{class:'rough-cs-cardtools'},button(icon('plus'),()=>noteDialog(p,redraw),{class:'rough-bk-add','aria-label':'社内メモの新規追加',title:'新規追加'}))),
  pick,all.length?el('ol',{class:'rough-bk-notelist rough-cs-notelist'},all.map(item)):el('p',{class:'rough-cs-empty',text:'メモはありません。'}));
}

// ---- 保存したカード（Jobber の Payment methods: the client's saved cards under the billing history; clicking one gives Delete.
// https://help.getjobber.com/hc/en-us/articles/115009611087-Saving-and-Charging-Payment-Methods-with-Jobber-Payments） ----
// The payment company keeps the card; here are its brand, last 4 digits, when the customer agreed and on which booking. Taking it
// off (請求・入金管理 の 削除まで) leaves the bookings' records, and the next payment is by a link or on site.
const CARD_TIP='お客様が支払いの時に、保存に同意したカードです。\nスキマくんに残るのは、カードの会社名と末尾の4桁だけです。\n\nカードで受け取る時：\n① 予約のページを開きます。\n② 「保存したカードで請求」を押します。\n\n自動の引き落としに同意した定期のお客様は、押さなくても引き落とします。';
function savedCardCard(p,redraw,canDelete){
 const c=booking.cardOnFile(p.id);
 const drop=async()=>{if(!await confirmPopup('保存したカードを削除',['「'+booking.cardName(c)+'」を削除しますか？','このカードからは、引き落とせなくなります。'],{tip:'今は、このカードから引き落とせます。\n\n「はい」を押すと、決済会社に保存したカードを外します。\n次からは、決済の案内のリンクか、その場で受け取ります。\n\n元には戻せません。\nもう一度使う時は、お客様にカードを保存してもらいます。\n\nこれまでの支払いの記録は、そのまま残ります。'}))return;
  booking.forgetCard(p.id,ME);redraw();toast('保存したカードを削除しました');};
 return card(['保存したカード',infoTip(CARD_TIP,'保存したカードの説明')],null,
  el('dl',{class:'rough-cs-facts'},[['カード',c?el('span',{text:booking.cardName(c)}):none()],['カード保存の同意日',c?el('span',{text:stamp(c.t)}):none()],['同意した時の予約',c?.no?el('a',{href:bookingHref(c.no),text:c.no}):none()]].map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  c&&canDelete?el('div',{class:'rough-cs-cardfoot'},button([icon('trash'),' 削除'],drop,{class:'rough-cs-delete','aria-label':'保存したカードを削除'})):null);
}
// ---- 自由な欄（Jobber の Custom fields on a client: https://help.getjobber.com/en/articles/custom-fields/） ----
// The fields of 顧客 set in 設定 › 自由な欄, in that order; a field put away there stays on the customers registered before.
// A field never filled shows its first value. One pencil changes them all (as on a booking's page). 管理者権限以上.
const customerValue=(p,f)=>{const v=own(p.id).fields;return v&&f.id in v?v[f.id]:f.value;};
function customFieldsCard(p,redraw,canEdit){
 const list=settings.fieldsFor('customer',p.since);if(!list.length)return null;
 return card(['追加の項目',infoTip('この事業所だけの項目です。\n社内の人だけが見ます。\n\n項目は、設定の「追加の項目」で足せます。','追加の項目の説明')],
  canEdit?button(icon('edit'),()=>customFieldsDialog(p,redraw,list),{class:'rough-icon-button rough-cs-fieldsedit','aria-label':'追加の項目を直す',title:'追加の項目を直す'}):null,
  el('dl',{class:'rough-cs-facts'},list.map(f=>el('div',{},el('dt',{},clipText(f.name)),el('dd',{},(v=>v?clipText(v):el('span',{class:'rough-bk-none',text:'未入力'}))(settings.fieldText(f,customerValue(p,f))))))));
}
function customFieldsDialog(p,redraw,list){
 const ctls=list.map(f=>({f,c:settings.fieldControl(f,customerValue(p,f))})),fs=ctls.map(({f,c})=>field(f.name,c.node,600));
 roughDialog('追加の項目を編集',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:p.id+'　'+p.name+' 様'}),...fs),{saveLabel:'保存',tip:'今は、下の内容が入っています。\n\n① 変える項目を直します。\n② 「保存」を押します。\n\nこのお客様の内容だけが変わります。\n社内の人だけが見ます。\n\n項目を足す時や、名前を変える時は、設定の「追加の項目」を開きます。',onSave(){
  let bad=null;ctls.forEach(({c},i)=>{const e=c.check();fs[i].setError(e);if(e&&!bad)bad=fs[i];});
  if(bad){bad.querySelector('input,select')?.focus();return '入力を確認してください。';}
  const was=Object.fromEntries(list.map(f=>[f.id,customerValue(p,f)])),now=Object.fromEntries(ctls.map(({f,c})=>[f.id,c.read()]));
  if(!list.some(f=>settings.fieldText(f,was[f.id])!==settings.fieldText(f,now[f.id])))return;
  const o=own(p.id);o.fields={...o.fields,...now};keep();redraw();toast('追加の項目を保存しました');}});
}

// ---- ほかの連絡先（Jobber の Additional contacts: role, name, phone, email, 「Set as billing contact」,
// https://help.getjobber.com/en/articles/client-basics/ ）。管理者権限以上が足す・直す・削除する ----
// The billing contact's mail is the customer's 「請求書を送るメール」 (Jobber: billing contacts' emails go on the quotes and
// invoices); 予約一覧 reads that mail, so the two are kept as one. One billing contact at a time (the mail for papers is one).
export const ROLES=['入居者','家族','大家','会社の経理','現場の担当'];
const abnText=v=>{const d=digits(v);return d.length===11?d.slice(0,2)+' '+d.slice(2,5)+' '+d.slice(5,8)+' '+d.slice(8):v;};
const billWho=p=>{const c=p.others.find(x=>x.id===own(p.id).bill?.contact);return c?'（'+c.name+(c.role?'・'+c.role:'')+'）':'';};
const OTHERS_TIP='お客様のほかに、連絡する人です。\n入居者・家族・会社の経理などを入れておきます。\n社内の人だけが見ます。\n\n「請求の連絡先」の人には、請求書や領収書のメールが届きます。';
const otherTip=old=>(old?'今は、下の内容で登録されています。\n\n① 変える所を直します。\n② 「保存」を押します。':'お客様のほかに連絡する人を足します。\n\n① 氏名と連絡先を入れます。\n② 請求書を受け取る人なら、下にチェックを入れます。\n③ 「追加」を押します。')+'\n\n「請求の連絡先」にすると、請求書や領収書のメールが、この人に届きます。\n請求の連絡先は、1人だけです。\n\n予約日時の前のお知らせは、今までどおり予約の連絡先に届きます。';
// The merged ones' contacts are shown here too: what is saved is the whole list, kept on the kept customer.
function setOthers(p,fn){own(p.id).others=fn(p.others.map(x=>({...x})));for(const m of mergesInto(p.id))delete own(m.from).others;}
function setBilling(p,c){const o=own(p.id),b={...(o.bill||{})};
 if(c){b.mail=c.mail;b.contact=c.id;}else if(b.contact){delete b.contact;delete b.mail;}
 booking.keepPapers();if(Object.keys(b).length)o.bill=b;else delete o.bill;}
function otherDialog(p,redraw,c=null){
 const role=el('input',{type:'text',value:c?.role||'',list:'rough-cs-roles',placeholder:'例：入居者'}),name=el('input',{type:'text',value:c?.name||''});
 const phone=el('input',{type:'tel',value:c?.phone||''}),mail=el('input',{type:'email',value:c?.mail||''});
 const bill=el('input',{type:'checkbox'});bill.checked=!!c&&own(p.id).bill?.contact===c.id;
 const fr=field('お客様との関係',el('div',{},role,el('datalist',{id:'rough-cs-roles'},ROLES.map(r=>el('option',{value:r})))),292),fn=field('氏名',name,292),fp=field('電話番号',phone,292),fm=field('メール',mail,292);
 const fb=field('請求',el('label',{class:'rough-check'},bill,el('span',{text:'請求の連絡先にする'})),600,null,'付けると、このメールに請求書・領収書・支払いの催促・取引明細書を送ります。\n前の請求の連絡先は外れます。');
 roughDialog(c?'ほかの連絡先を編集':'新規追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fr,fn),el('div',{class:'root-setting-row'},fp,fm),fb),{saveLabel:c?'保存':'追加',tip:otherTip(!!c),onSave(){
  [fn,fp,fm,fb].forEach(f=>f.setError(''));
  if(!name.value.trim()){fn.setError('氏名を入れてください。');name.focus();return '入力を確認してください。';}
  if(!phone.value.trim()&&!mail.value.trim()){fp.setError('電話番号かメールの、どちらか1つを入れてください。');phone.focus();return '入力を確認してください。';}
  if(!phoneOk(phone.value)){fp.setError(PHONE_BAD);phone.focus();return '入力を確認してください。';}
  if(mail.value.trim()&&!mailOk(mail.value.trim())){fm.setError('メールの形を確認してください。');mail.focus();return '入力を確認してください。';}
  if(bill.checked&&!mail.value.trim()){fb.setError('請求の連絡先には、メールが要ります。');mail.focus();return '入力を確認してください。';}
  const x={id:c?.id||newId('c'),t:c?.t||clockMs(NOW),role:role.value.trim(),name:name.value.trim(),phone:phoneText(phone.value),mail:mail.value.trim()};
  setOthers(p,xs=>c?xs.map(y=>y.id===c.id?x:y):[...xs,x]);
  const was=own(p.id).bill?.contact===x.id;if(bill.checked)setBilling(p,x);else if(was)setBilling(p,null);
  keep();redraw();toast(c?'ほかの連絡先を保存しました':'追加しました');}});
}
async function dropOther(p,c,redraw){
 const billing=own(p.id).bill?.contact===c.id;
 if(!await askDelete(c.name+(c.role?'（'+c.role+'）':''),billing?'請求の連絡先です。削除すると、請求書はお客様のメールに送ります。':'',null,'連絡先'))return;
 setOthers(p,xs=>xs.filter(y=>y.id!==c.id));if(billing)setBilling(p,null);keep();redraw();toast('ほかの連絡先を削除しました');
}
function othersCard(p,redraw,admin){
 const billId=own(p.id).bill?.contact;
 return card(['ほかの連絡先',infoTip(OTHERS_TIP,'ほかの連絡先の説明')],admin?button(icon('plus'),()=>otherDialog(p,redraw),{class:'rough-bk-add','aria-label':'ほかの連絡先の新規追加',title:'新規追加'}):null,
  rows([['お客様との関係'],['氏名'],['電話番号'],['メール'],['請求'],...(admin?[['操作','is-icon']]:[])],p.others.map(c=>el('tr',{},el('td',{},c.role?clipText(c.role):none()),el('td',{},clipText(c.name)),el('td',{},c.phone?clipText(c.phone):none()),el('td',{},c.mail?clipText(c.mail):none()),
   el('td',{},c.id===billId?el('span',{class:'rough-bk-dot is-green',text:'請求の連絡先'}):none()),
   ...(admin?[el('td',{class:'is-icon'},moreButton(c.name,[{text:'編集',fn:()=>otherDialog(p,redraw,c)},{text:'削除',fn:()=>dropOther(p,c,redraw)}]))]:[]))),'ほかの連絡先はありません。','rough-cs-others'));
}
// ---- 住所のメモ（Housecall Pro の住所のメモ。Jobber の Properties には欄がないので、一番近い Housecall Pro に合わせた） ----
// Kept on the customer by address (the visit itself still uses each booking's own address). 予約一覧 reads it with placeNoteFor.
const PLACE_NOTE_TIP='この住所で作業する時に、知っておくことを残します。\n鍵の場所・駐車・搬入の決まりなどです。\n\n① 文を書きます。\n② 「保存」を押します。\n\nこのお客様の、同じ住所の予約から見えます。\nお客様には見えません。\n\n消す時は、文を空にして「保存」を押します。';
function placeNoteDialog(p,x,redraw){
 const text=el('textarea',{rows:4}),f=field('メモ',text,600);text.value=x.note?.text||'';
 roughDialog('住所のメモ',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:x.a}),f),{saveLabel:'保存',tip:PLACE_NOTE_TIP,onSave(){
  const o=own(p.id),k=addressKey(x.a),v=text.value.trim();o.placeNotes={...(o.placeNotes||{})};
  if(v)o.placeNotes[k]={text:v,t:clockMs(NOW),who:ME};else delete o.placeNotes[k];
  for(const m of mergesInto(p.id))if(own(m.from).placeNotes)delete own(m.from).placeNotes[k];
  keep();redraw();toast(v?'住所のメモを保存しました':'住所のメモを消しました');}});
}

// ---- ファイル（Jobber の Notes and attachments・Files and media: https://help.getjobber.com/en/articles/notes-and-attachments/ ） ----
// Papers and photos the company keeps on the customer (a contract, a plan, a photo of the place). Kept with no time limit, as the
// customer's information and PDFs are (仕様); the 6 months of the 予約フォーム's photos are not for these.
// In this sample they are kept in this browser tab, as a booking's 作業の写真: a photo made smaller (1600px, JPEG), a PDF up to
// 1MB. On the server one file may be up to 10MB, as on a task of 社内チャット (Jobber's mails take 10MB of attachments).
const FILE_PDF_MAX=1024*1024,FILE_SIDE=1600;
const fileSize=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB';
const shrink=file=>new Promise((ok,fail)=>{const r=new FileReader();r.onerror=()=>fail(new Error('read'));
 r.onload=()=>{const img=new Image();img.onerror=()=>fail(new Error('read'));img.onload=()=>{const k=Math.min(1,FILE_SIDE/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',0.8));};img.src=r.result;};
 r.readAsDataURL(file);});
const asData=file=>new Promise((ok,fail)=>{const r=new FileReader();r.onerror=()=>fail(new Error('read'));r.onload=()=>ok(r.result);r.readAsDataURL(file);});
const dataSize=d=>Math.round((d.length-d.indexOf(',')-1)*3/4);
const FILES_TIP='このお客様のファイルと、予約の写真・動画が並びます。\n新しい物が上です。\n受付番号を押すと、その予約が開きます。\n\n・ここで追加した物：社内の人だけが見ます。期限なく残ります。\n・予約の写真と動画：消す時は、その予約を開きます。';
const FILE_ADD_TIP='① 「＋ 添付」を押して、ファイルを選びます。\n② 「追加」を押します。\n\n「ファイル」の一覧に増えます。\nお客様には届きません。\n\n・写真：JPEGとPNG\n・PDF：1つ1MBまで（この見本だけの決まり）';
// The files chosen, ready to keep: {files} or {bad: the mistake in words}. Also 新規追加 (rough-customer-form.js).
export async function takeFiles(list){
 const files=[];
 for(const x of list){
  try{
   if(/^image\/(jpeg|png)$/.test(x.type)){const d=await shrink(x);files.push({type:'image/jpeg',data:d,size:dataSize(d),name:x.name});}
   else if(x.type==='application/pdf'){if(x.size>FILE_PDF_MAX)return {bad:'「'+x.name+'」は'+fileSize(x.size)+'あります。PDFは1MBまでにしてください。'};files.push({type:x.type,data:await asData(x),size:x.size,name:x.name});}
   else return {bad:'「'+x.name+'」は付けられません。写真（JPEG・PNG）かPDFを選んでください。'};
  }catch{return {bad:'「'+x.name+'」を読み込めませんでした。'};}
 }
 return {files};
}
function fileDialog(p,redraw){
 const input=el('input',{type:'file',accept:'image/jpeg,image/png,application/pdf',multiple:true,'aria-label':'ファイル'}),f=field('ファイル',fileBox(input),600,null,'写真は、長い辺を'+FILE_SIDE+'pxに縮めて残します。\nPDFは1つ1MBまでです。');
 roughDialog('新規追加',el('div',{class:'rough-form'},f),{saveLabel:'追加',tip:FILE_ADD_TIP,async onSave(){
  f.setError('');const list=[...input.files];if(!list.length){f.setError('ファイルを選んでください。');input.focus();return '入力を確認してください。';}
  const {files:out,bad}=await takeFiles(list);if(bad){f.setError(bad);return '入力を確認してください。';}
  const o=own(p.id),was=o.files,t=clockMs(NOW);o.files=[...out.map(x=>({id:newId('f'),t,who:ME,...x})),...(o.files||[])];
  if(!keep()){if(was)o.files=was;else delete o.files;keep();f.setError('この見本の端末には、これ以上残せません。小さいファイルにするか、ほかのファイルを削除してください。');return '入力を確認してください。';}
  redraw();toast(out.length+'件追加しました');}});
}
const fileBlob=d=>{const [head,body]=d.split(','),bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));return new Blob([bytes],{type:head.slice(5).split(';')[0]});};
// The one viewer of every screen (23番), with ‹ › through the files of the list. Also the files of MSG (rough-customers-msg.js).
const filePage=y=>{const pdf=y.type==='application/pdf';return {name:y.name,type:pdf?'PDF':'写真',page:()=>pdf?pdfPage(y.name):photoPage(y.data),file:()=>fileBlob(y.data),print:!pdf};};
export const openFile=(list,x)=>openViewer(list.map(filePage),{at:list.indexOf(x)});
async function dropFile(p,x,redraw){
 if(!await askDelete(x.name,'',null,'ファイル'))return;
 const id=ownerWith(p.id,'files',x.id),o=own(id);o.files=(o.files||[]).filter(y=>y.id!==x.id);keep();redraw();toast('ファイルを削除しました');
}
// The files of the customer and the photos and videos of the bookings, newest first (Jobber's Files and media: the job's too).
const filesOf=p=>[...p.files.map(x=>({t:x.t,x})),...p.list.flatMap(b=>(b.media||[]).map((m,i)=>({t:b.got,b,m,i})))].sort((x,y)=>y.t-x.t);
function filesTab(p,redraw,admin){
 const list=filesOf(p),pages=()=>list.map(({x,b,m,i})=>x?filePage(x):mediaPage(m,mediaName(m,i)+'（'+b.no+'）'));
 return card(['ファイル',infoTip(FILES_TIP,'ファイルの説明')],button([icon('plus'),' 新規追加'],()=>fileDialog(p,redraw),{class:'rough-side'}),
  rows([['日時'],['名前'],['受付番号'],['容量','is-num'],['付けた人'],[admin?'操作':'','is-icon']],list.map(({t,x,b,m,i},at)=>{const name=x?x.name:mediaName(m,i);return el('tr',{},el('td',{},whenCell(t)),
   el('td',{},button([x?.type==='application/pdf'?el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:20,height:20,alt:''}):tileIcon(m?.kind==='video'?'video':'photo',20),clipText(name)],()=>openViewer(pages(),{at}),{class:'rough-link-button rough-cs-filename','aria-label':name+'を開く'})),
   el('td',{},b?el('a',{href:bookingHref(b.no),text:b.no}):none()),
   el('td',{class:'is-num'},x?el('span',{text:fileSize(x.size)}):none()),el('td',{},x?.who?clipText(x.who):none()),
   el('td',{class:'is-icon'},admin&&x?moreButton(x.name,[{text:'削除',fn:()=>dropFile(p,x,redraw)}]):null));}),'ファイルはありません。','rough-cs-files'));
}

// ---- 概要 ----
const dur=ms=>{if(ms==null)return '—';const m=Math.round(ms/6e4),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;return d?d+'日'+(h?h+'時間':''):h?h+'時間'+(mm?mm+'分':''):mm+'分';};
const signed=n=>n>0?'+'+money(n):n<0?'−'+money(-n):money(0);
function kpiBand(p){
 const k=p.kpi,quotes=vendorSetting('quote')==='on',kpi=(label,value,sub)=>el('div',{class:'rough-cs-kpi'},el('span',{class:'rough-cs-kpilabel',text:label}),el('strong',{text:value}),el('span',{class:'rough-cs-kpisub',text:sub||' '}));
 return el('div',{class:'rough-cs-kpis'+(quotes?'':' is-four'),role:'group','aria-label':'このお客様の数字'},
  kpi('累計売上',p.count?money(p.total):'—','利用 '+p.count+'回'),
  kpi('写真・動画',String(k.photos+k.videos),k.photos+k.videos?mediaText(p.list.flatMap(b=>b.media||[])):'添付なし'),
  kpi('予約確定までのMSGの数',k.mails==null?'—':'平均 '+(Math.round(k.mails*10)/10)+'通',k.mails==null?'確定した予約なし':'予約 '+k.fixedN+'件'),
  // A vendor without quotes has no card for them: the four left take the width.
  quotes?kpi('見積と請求の差',k.quoted?signed(round2(k.final-k.quote)):'—',k.quoted?money(k.quote)+' → '+money(k.final):'見積書なし'):null,
  kpi('予約確定までの時間',k.toFix==null?'—':dur(k.toFix),k.toFix==null?'確定した予約なし':'受付から・平均'));
}
const PLACE_KIND={now:'登録の住所',home:'以前の住所',site:'作業した場所'};
const FROM=c=>c.from==='merge'?el('span',{text:'統合'}):c.from==='edit'?el('span',{text:'編集'}):c.from==='csv'?el('span',{text:'CSVの取り込み'}):c.from==='hand'?el('span',{text:'手で追加'}):el('a',{href:bookingHref(c.from),text:c.from});
function infoTab(p,admin,redraw,show,role){
 const billing=settings.accessOf(role,'billing');
 // 連絡先 (Jobber の Contact Info). The phone and mail here are plain text; the phone to call is in the header (仕様).
 const merged=mergesInto(p.id);
 const facts=[['電話番号',p.phone?clipText(p.phone):none()],['メール',p.mail?clipText(p.mail):none()],['登録の住所',p.home?placeLink(p.home,'登録の住所'):none()],['識別番号',el('span',{text:'未設定'})],
  ['登録日',el('span',{text:stamp(p.since,true)})],['広告媒体',el('span',{text:p.found})],['主な決済方法',p.pay?clipText(p.pay):none()],
  // お客様の種類・会社名・ABN always in the same place; the extra numbers and mails, and the merges, at the bottom (they come and go).
  ['お客様の種類',el('span',{text:p.org?'会社':'個人'})],['会社名',p.org?.company?clipText(p.org.company):none()],['ABN（法人番号）',p.org?.abn?el('span',{text:abnText(p.org.abn)}):none()],
  ...p.phones.map(x=>['電話番号（'+typeName(PHONE_TYPES,x.type)+'）',clipText(x.value)]),...p.mails.map(x=>['メール（'+typeName(MAIL_TYPES,x.type)+'）',clipText(x.value)]),
  ...merged.map(m=>['統合',el('span',{class:'rough-cs-merged'},el('span',{text:m.from+'（'+stamp(m.t)+'）'}),admin?button('統合を戻す',()=>undoMerge(p,m,redraw),{class:'rough-link-button'}):null)])];
 // これまでの連絡先: one row each time the name・phone・mail changed, newest first; the top one is shown above.
 const changes=p.contacts.filter((c,i,a)=>!i||c.name!==a[i-1].name||c.phone!==a[i-1].phone||c.mail!==a[i-1].mail).reverse();
 const contact=card('連絡先',null,
  el('dl',{class:'rough-cs-facts is-two'},facts.map(([k,v])=>el('div',{class:k==='統合'?'is-wide':''},el('dt',{text:k}),el('dd',{},v)))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('edit'),' 編集'],()=>editCustomer(p),{class:'rough-side'}),button([icon('code-merge'),' 統合'],()=>mergeDialog(p,redraw),{class:'rough-side','aria-label':'ほかのお客様と統合'}),p.archived?button([icon('box-open'),' アーカイブから戻す'],()=>unarchiveCustomer(p,redraw),{class:'rough-side'}):button([icon('box-archive'),' アーカイブ'],()=>archiveCustomer(p,redraw),{class:'rough-side'}),
   button([icon('trash'),' 削除'],()=>removeCustomer(p,redraw),{class:'rough-side rough-cs-delete'})):null);
 const beforeCard=card(['これまでの連絡先',infoTip('氏名か連絡先が変わるたびに、1行ずつ増えます。\n一番上が、今の連絡先です。\n\n「入力した予約」は、その連絡先が入った予約です。\n予約の前に入れた時や、後から直した時は、「手で追加」「編集」などと出ます。\n受付番号を押すと、その予約が開きます。','これまでの連絡先の説明')],null,
  rows([['日時'],['氏名'],['電話番号'],['メール'],['入力した予約']],changes.map(c=>el('tr',{},el('td',{},whenCell(c.t)),el('td',{},clipText(c.name)),el('td',{},clipText(c.phone)),el('td',{},clipText(c.mail||'—')),el('td',{},FROM(c)))),'連絡先はありません。','rough-cs-contacts'));
 // 住所 (Jobber の Properties). The visit itself always uses the booking's own address.
 const placeCard=card(['住所',infoTip('予約の時に入った住所と、「編集」で直した住所です。\n\n・登録の住所：今の、お客様の住所（一番新しい予約か、後から直した住所）\n・以前の住所：それより前の、お客様の住所\n・作業した場所：お客様の住所とは別の、作業の場所（これからの分も）\n\n訪問する住所は、それぞれの予約で確かめます。','住所の説明')],null,
  rows([['住所'],['区分'],['予約','is-num'],['最新の受付番号'],['メモ']],p.places.map(x=>el('tr',{},el('td',{},placeLink(shortAddress(x.a),'住所')),el('td',{text:PLACE_KIND[x.kind]}),el('td',{class:'is-num',text:x.n+'件'}),el('td',{},x.last.no?el('a',{href:bookingHref(x.last.no),text:x.last.no}):el('span',{text:x.last.edited||p.contacts.some(c=>c.from==='hand')?'—':'CSVの取り込み'})),
   el('td',{class:'rough-cs-placenote'},x.note?clipText(x.note.text):none(),button(icon('edit'),()=>placeNoteDialog(p,x,redraw),{class:'rough-icon-button','aria-label':'住所のメモを'+(x.note?'直す':'書く'),title:'住所のメモ'})))),'住所はありません。','rough-cs-places'));
 const upcoming=p.list.filter(b=>b.status!=='cancelled'&&b.status!=='done'&&(!b.at||+new Date(b.at)>=NOW)).sort((x,y)=>(x.at||'9').localeCompare(y.at||'9'));
 const nextCard=card('これからの予約',null,rows([['予約日時'],['受付番号'],['サービス内容'],['対応状況']],upcoming.map(b=>el('tr',openRow(bookingHref(b.no)),el('td',{},b.at?whenCell(b.at):el('span',{text:NO_TIME})),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),el('td',{},stateCell(b)))),'これからの予約はありません。','rough-cs-next'));
 // 支払いの履歴 (Jobber の Billing history): payments and refunds, with the current balance under them.
 // 明細書 sits on the billing history, as Jobber's Billing 「+」 › Statement does (請求・入金管理 の 登録・変更 以上: money and papers).
 // 返金 from a payment's row: the booking's own window (予約一覧's 「…」), so there is one way to give money back.
 const canPay=admin||['edit','full'].includes(billing),payActs=x=>x.kind==='pay'?(x.parts||[{no:x.b.no,pay:x.pay}]).flatMap((y,_,all)=>booking.scheduleActs(y.no,redraw,y.pay).filter(a=>a.text==='返金').map(a=>all.length>1?{...a,text:'返金（'+y.no+'）'}:a)):[];
 const payCard=card('支払いの履歴',admin||['edit','full'].includes(billing)?button([pdfMark(20),' 取引明細書'],()=>statementDialog(p,redraw),{class:'rough-side rough-cs-stmtbutton','aria-label':'取引明細書'}):null,rows([['日時'],['受付番号'],['内容'],['金額','is-num'],...(canPay?[MORE_HEAD]:[])],p.money.map(x=>el('tr',{},el('td',{},x.dayOnly?dayCell(x.t):whenCell(x.t)),el('td',{},el('a',{href:bookingHref(x.b.no),text:x.b.no})),el('td',{},clipText(x.text)),el('td',{class:'is-num'+(x.sum<0?' rough-cs-minus':''),text:(x.sum<0?'−':'')+money(Math.abs(x.sum))}),canPay?moreCell(x.b.no,payActs(x)):null)),'受け取りの記録はまだありません。','rough-cs-pay',
  el('tfoot',{},el('tr',{},el('th',{scope:'row',colspan:3,text:'今の未払い'}),el('td',{class:'is-num'+(p.owed?' rough-cs-due':''),text:money(p.owed)}),canPay?el('td',{}):null))));
 // The right column, as Jobber's: Overview, Last communication, Notes. 利用実績 holds the 仕様's four and the balance.
 const sums=[['利用回数',p.count+'回'],['初回利用日',p.first?dayText(p.first):'—'],['最終利用日',p.latest?dayText(p.latest):'—'],['未払い',p.owed?money(p.owed):'—',p.owed?'is-due':''],...(p.back?[['返すお金',money(p.back),'is-due']]:[]),['返金額',p.refunded?money(p.refunded):'—',p.refunded?'is-minus':'']];
 const overview=card(['利用実績',infoTip('このお客様の、利用とお金のまとめです。\n\n・利用回数：作業が終わり、支払いも済んだ予約の数\n・未払い：請求したお金のうち、まだ受け取っていない金額\n・返すお金：まだ返金していない金額（ある時だけ出ます）\n・返金額：これまでに返金した金額\n\n次のお金は、「未払い」に入りません。\n・まだ請求していないお金\n・貸し倒れにしたお金\n\n無料の見積もりだけの予約と、キャンセルは、利用回数に入りません。','利用実績の説明')],null,
  el('dl',{class:'rough-cs-sums'},sums.map(([k,v,c])=>el('div',{class:c||''},el('dt',{text:k}),el('dd',{text:v})))));
 const last=threadOf(p).filter(x=>x.side!=='them'&&!x.off&&!x.made).at(-1);
 const lastCard=card('最後の連絡',last?button('MSGを表示',()=>show('msg'),{class:'rough-link-button'}):null,
  last?el('div',{class:'rough-cs-last'},el('strong',{text:last.title}),el('span',{text:stamp(last.t)+(last.b?'・'+last.b.no:'')})):el('p',{class:'rough-cs-empty',text:'連絡はまだありません。'}));
 // 請求 (Jobber: payment terms, billing address and the billing contact on the client). Always here, the defaults when empty.
 const bl=billOf(p),soft=text=>el('span',{class:'rough-cs-default',text});
 const billCard=card(['請求',infoTip(BILL_TIP,'請求の説明')],null,
  el('dl',{class:'rough-cs-facts'},[['支払いの期日',bl.terms?el('span',{text:termWord(bl.terms)}):soft(companyTerms()+'（設定のとおり）')],
   ['請求先の住所',bl.address?clipText(bl.address):soft('現場と同じ')],['請求書を送るメール',bl.mail?clipText(bl.mail+billWho(p)):soft((p.mail||'—')+'（お客様のメール）')]].map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('edit'),' 編集'],()=>billDialog(p,redraw),{class:'rough-side'})):null);
 const cm=commsOf(p),commsCard=card(['自動メールの設定',infoTip(COMMS_TIP,'自動メールの設定の説明')],null,
  el('dl',{class:'rough-cs-sums rough-cs-comms'},booking.CLIENT_MAILS.map(x=>el('div',{class:cm[x.k]===false?'is-off':''},el('dt',{text:x.name}),el('dd',{text:cm[x.k]===false?'送らない':'送る'})))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('edit'),' 編集'],()=>commsDialog(p,redraw),{class:'rough-side','aria-label':'自動メールの設定を編集'})):null);
 // 保存したカード sits under the billing history (Jobber: Payment methods). これまでの連絡先, a record seldom opened, is the last.
 const cardsCard=billing==='none'&&!admin?null:savedCardCard(p,redraw,admin||billing==='full');
 return el('div',{class:'rough-cs-info'},kpiBand(p),el('div',{class:'rough-cs-cols'},el('div',{class:'rough-cs-main'},contact,placeCard,othersCard(p,redraw,admin),nextCard,billCard,payCard,cardsCard,customFieldsCard(p,redraw,admin),beforeCard),el('aside',{class:'rough-cs-side'},overview,lastCard,commsCard,noteCard(p,redraw))));
}

// ---- 予約一覧：このお客様の予約（仕様：予約日時・受付番号・サービス内容・現場・対応状況・金額・見積書・請求書・写真動画・返金） ----
// The PDF opens in 予約一覧's viewer when it lets this page use it; until then the booking opens.
const openDoc=(b,k)=>{if(typeof booking.openDoc==='function')booking.openDoc(b,k);else location.hash=bookingHref(b.no);};
const pdf=(b,k,name)=>button(el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:28,height:28,alt:''}),()=>openDoc(b,k),{class:'rough-icon-button rough-cs-pdf','aria-label':name+'を開く（'+b.no+'）',title:name});
const site=b=>shortAddress(b.address);
// The newest paper about the money: the receipt (its own, or the month's), else the invoice (its own, or the month's).
const paperOf=(b,bills)=>{if(b.docs?.receipt&&!b.docs.receipt.undone)return ['receipt','領収書'];
 const m=bills.find(x=>x.rc&&x.visits.includes(b.no));return m?['monthrc@'+m.month,'領収書（1か月分）']:b.docs?.invoice?['invoice','請求書']:b.docs?.month?['month','請求書（1か月分）']:null;};
function bookingsTab(p){
 const quote=vendorSetting('quote')==='on',bills=booking.monthBills(),list=[...p.list].sort((x,y)=>(y.at||'9').localeCompare(x.at||'9')||y.got-x.got);
 return card('予約一覧',null,rows([['予約日時'],['受付番号'],['サービス内容'],['現場'],['対応状況'],['金額','is-num'],...(quote?[['見積書','is-icon is-paper']]:[]),['請求・領収','is-icon is-bill'],['写真・動画','is-icon is-media'],['返金','is-num is-back']],list.map(b=>{
  const media=b.media||[],bill=paperOf(b,bills);
  return el('tr',openRow(bookingHref(b.no)),
   el('td',{},b.at?dayCell(b.at):el('span',{text:NO_TIME})),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),
   el('td',{},placeLink(site(b),'現場')),el('td',{},stateCell(b)),el('td',{class:'is-num'},b.status==='cancelled'?none():el('span',{text:money(amount(b))})),
   quote?el('td',{class:'is-icon'},b.docs?.quote?pdf(b,'quote','見積書'):none()):null,el('td',{class:'is-icon'},bill?pdf(b,...bill):none()),
   el('td',{class:'is-icon'},media.length?button([tileIcon('photo',24),el('span',{text:'×'+media.length})],()=>mediaDialog(media,0,b.name+' 様の写真・動画（'+b.no+'）'),{class:'rough-icon-button rough-cs-media','aria-label':'写真・動画を見る（'+mediaText(media)+'）',title:mediaText(media)}):none()),
   el('td',{class:'is-num'+(b.refunded?' rough-cs-minus':'')},b.refunded?el('span',{text:'−'+money(b.refunded)}):none()));}),'予約はありません。','rough-cs-bookings'));
}

// What a row of the list can do without opening the customer (Jobber's client list: Edit tags and More actions ›
// Archive・Delete on each row; 予約一覧's 「…」 at the end of the row). The same steps as the buttons on the page.
const setMe=(role,me='')=>{ME=me||{company_admin:'会社管理者',csr:'顧客対応',technician:'担当スタッフ'}[role]||'会社管理者';};
// A booking for this customer (Jobber: the client's 「Create › Job」).
export const makeFor=async(id,me,paint)=>(await import('./rough-new-booking.js')).newWindow({person:findPerson(id),me,paint});
export function customerActs(p,role,redraw,me=''){
 setMe(role,me);const out=[],add=(text,fn,cls='')=>out.push({text,fn,cls});
 if(role!=='technician')add('新規作成',()=>makeFor(p.id,me,redraw));
 add('社内メモ',()=>noteDialog(p,redraw));
 if(role==='company_admin'){add(WORD.tag+'を付ける',()=>markDialog(p,redraw));add('ほかのお客様と統合',()=>mergeDialog(p,redraw));
  if(p.archived)add('アーカイブから戻す',()=>unarchiveCustomer(p,redraw));else add('アーカイブ',()=>archiveCustomer(p,redraw));
  add('削除',()=>removeCustomer(p,redraw),'is-refund');}
 return out;
}

// From a booking's 「MSGで返事」: open on MSG with that booking chosen to answer.
let pickNo='';
export function detailView(id,role,query=new URLSearchParams(),me=''){
 const node=el('section',{class:'bookings-content rough-cs-detail'}),admin=role==='company_admin';
 setMe(role,me);
 if(tabOf!==id){tab='info';tabOf=id;noteShow='all';}
 if(query.get('at')==='pay')tab='info';
 if(query.get('tab')==='msg'){tab='msg';pickNo=query.get('no')||'';}
 const body=el('div',{class:'rough-cs-body'}),head=el('div');
 const nav=el('nav',{class:'policy-tabs rough-tabs rough-cs-tabs',role:'tablist','aria-label':'お客様の情報の分類'}),tools=el('div',{class:'rough-cs-tabtools'});
 function show(k){tab=k;draw();}
 function draw(){
  const p=findPerson(id);
  if(!p){head.replaceChildren();nav.hidden=true;body.replaceChildren(el('p',{class:'rough-cs-empty'},'このお客様は見つかりません。',el('a',{href:listHref(),text:'顧客名簿へ'})));return;}
  if(p.id!==id){location.hash=customerHref(p.id);return;}
  // The header says who it is: name, 顧客ID, the phone to call (仕様：青い下線の通話の入口), フラグ and マーカー.
  head.replaceChildren(el('header',{class:'rough-cs-head'},el('h2',{class:'rough-cs-title'},clipText(p.name+' 様')),
   el('div',{class:'rough-cs-idline'},el('span',{class:'rough-cs-idtext',text:p.id}),el('span',{class:'rough-cs-phone'},tel(p)),
    el('span',{class:'rough-cs-tagbox is-flag'},headFlag(p)),
    el('span',{class:'rough-cs-tagbox is-marker'},...p.marks.map(m=>el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m),text:m})),
     admin?button(icon('edit'),()=>markDialog(p,draw),{class:'rough-icon-button rough-cs-markedit','aria-label':WORD.tag+'を付ける',title:WORD.tag+'を付ける'}):null)),
   // Archived: say so at the top, with the way back for 管理者 (Jobber: 「Unarchive」 at the top of the client).
   p.archived?el('div',{class:'rough-cs-review is-head is-archived',role:'status'},el('span',{class:'rough-cs-reviewtext'},el('strong',{text:'アーカイブしたお客様です'}),
    el('span',{text:stamp(p.archived.t)+' にアーカイブしました。顧客名簿の一覧には出ません。'})),admin?button('アーカイブから戻す',()=>unarchiveCustomer(p,draw),{class:'rough-side'}):null):null,
   // 確認事項 near the フラグ (仕様：NEWの近くに出す。管理者権限以上だけ). The words are the 仕様's 文の案.
   ...(admin?reviewPairs().filter(x=>x.keep.id===p.id||x.drop.id===p.id).map(x=>{const o=x.keep.id===p.id?x.drop:x.keep,b=[...o.list].sort((u,v)=>v.got-u.got)[0];
    return el('div',{class:'rough-cs-review is-head',role:'status'},el('span',{class:'rough-cs-reviewtext'},el('strong',{text:'同じお客様の可能性があります'}),
     el('span',{},'似ているお客様：',el('a',{href:customerHref(o.id),text:o.name+' 様（'+o.id+'）'}),b?'／最新の受付番号：':'',b?el('a',{href:bookingHref(b.no),text:b.no}):null,b&&o.latest?'（最終利用日：'+dayText(o.latest)+'）':'')),
     button('確認する',()=>reviewDialog(draw,p.id),{class:'rough-side'}));}):[])));
  const msgN=threadOf(p).length;
  nav.replaceChildren(...TABS.map(([k,label])=>button(label+(k==='msg'?'（'+msgN+'）':k==='bookings'?'（'+p.list.length+'）':k==='files'?'（'+filesOf(p).length+'）':''),()=>show(k),{role:'tab','data-tab':k,class:k===tab?'active':'','aria-selected':String(k===tab)})));
  const page=tab==='msg'?msgTab(p,draw,ME,pickNo):tab==='bookings'?bookingsTab(p):tab==='files'?filesTab(p,draw,admin):infoTab(p,admin,draw,show,role);
  body.classList.toggle('is-msg',tab==='msg');tools.replaceChildren(...(page.tools||[]));body.replaceChildren(page);
 }
 draw();
 node.append(head,el('div',{class:'rough-cs-tabbar'},nav,tools),body);node.redraw=draw;
 // From 請求・入金管理: 支払いの履歴 in the first screen, the first time it is opened (going back keeps the place it was left at).
 if(query.get('at')==='pay'&&!history.state?.sukimakunOpened)setTimeout(()=>{const box=node.querySelector('.rough-cs-pay')?.closest('.rough-cs-card');if(box){box.style.scrollMarginTop='76px';box.scrollIntoView({block:'start',behavior:'instant'});box.style.scrollMarginTop='';}});
 return node;
}

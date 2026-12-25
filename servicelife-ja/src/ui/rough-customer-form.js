import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {fileBox} from './rough-files.js';
import {field,toast,customFields,fieldControl,invoiceRule,PAY_TERMS} from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {clockMs} from './rough-staff.js';
import {NOW} from './rough-bookings-view.js';
import {markers,markerColor,quoteMarker} from './rough-settings-extra.js';
import {media,sourceName,sourceOf,ANSWERS,NO_ANSWER} from './rough-ads.js';
import {own,keep,findPerson,mergesInto,addImports,sameCustomer,ownersOf,addressKey,newId} from './rough-customers-data.js';
import {moreRows,mailTicks,PHONE_TYPES,MAIL_TYPES,ROLES,abnOk,mailOk,phoneOk,phoneText,PHONE_BAD,takeFiles} from './rough-customers-detail.js';
import {WORD,customerHref,listHref,termWord} from './rough-customers-parts.js';
import {openForm,formPage,leaveForm,swapTo,swapToForm} from './rough-form-page.js';

// 新規追加: Jobber's New Client (https://help.getjobber.com/en/articles/client-basics/ ): the name of each part on the left, its
// fields on the right, the address with 「Billing address is the same as property address」, the other contacts, and two ways to
// save. What can be entered is everything 顧客名簿 shows that is not worked out from the bookings (12-25 本人); the first part has
// the fields and the order of 「お客様の情報を編集」, and the columns of the CSV are all here.
const CHECK='入力を確認してください。';
const text=(attrs={})=>el('input',{type:'text',autocomplete:'off',...attrs});
const opt=(v,t)=>el('option',{value:v},t);
const row=(...c)=>el('div',{class:'root-setting-row'},...c);
const check=(box,label)=>el('label',{class:'rough-check'},box,el('span',{text:label}));

// The other contacts: a box each, added with 「＋」 and taken off with × . One of them can take the bills.
function contactRows(){
 const box=el('div',{class:'rough-cform-people'}),items=[];
 const add=()=>{
  const role=text({list:'rough-cform-roles',placeholder:'例：入居者'}),name=text(),phone=el('input',{type:'tel',autocomplete:'off'}),mail=el('input',{type:'email',autocomplete:'off'}),bill=el('input',{type:'checkbox'});
  const fr=field('お客様との関係',role,272),fn=field('氏名',name,272),fp=field('電話番号',phone,272),fm=field('メール',mail,272);
  const node=el('div',{class:'rough-cform-person'},row(fr,fn),row(fp,fm),check(bill,'請求の連絡先にする'),
   button('×',()=>{items.splice(items.indexOf(it),1);node.remove();},{class:'rough-icon-button','aria-label':'連絡先を外す',title:'連絡先を外す'}));
  const it={role,name,phone,mail,bill,fn,fp,fm};
  // One billing contact at a time.
  bill.addEventListener('change',()=>{if(bill.checked)for(const x of items)if(x!==it)x.bill.checked=false;});
  items.push(it);box.insertBefore(node,more);name.focus();
 };
 const more=button([icon('plus'),' 連絡先'],add,{class:'rough-link-button rough-cs-moreadd'});
 box.append(more,el('datalist',{id:'rough-cform-roles'},ROLES.map(r=>opt(r,r))));
 const filled=()=>items.filter(x=>[x.role,x.name,x.phone,x.mail].some(y=>y.value.trim())||x.bill.checked);
 return {node:box,
  check(){let bad=null;for(const x of items)for(const f of [x.fn,x.fp,x.fm])f.setError('');
   for(const x of filled()){const wrong=(f,input,t)=>{f.setError(t);bad||=input;};
    if(!x.name.value.trim())wrong(x.fn,x.name,'氏名を入れてください。');
    if(!x.phone.value.trim()&&!x.mail.value.trim())wrong(x.fp,x.phone,'電話番号かメールを入れてください。');
    else if(!phoneOk(x.phone.value))wrong(x.fp,x.phone,PHONE_BAD);
    if(x.mail.value.trim()&&!mailOk(x.mail.value.trim()))wrong(x.fm,x.mail,'メールの形を確認してください。');
    else if(x.bill.checked&&!x.mail.value.trim())wrong(x.fm,x.mail,'請求の連絡先には、メールが要ります。');}
   return bad;},
  read:()=>filled().map(x=>({id:newId('c'),t:clockMs(NOW),role:x.role.value.trim(),name:x.name.value.trim(),phone:phoneText(x.phone.value),mail:x.mail.value.trim(),bill:x.bill.checked}))};
}

// The first part, the same on 新規追加 and お客様の情報を編集 (p: the customer as it stands now).
function clientPart(p=null){
 const name=text({value:p?.name||''}),phone=el('input',{type:'tel',autocomplete:'off',value:p?.phone||''}),mail=el('input',{type:'email',autocomplete:'off',value:p?.mail||''}),company=text({value:p?.org?.company||''}),abn=text({inputmode:'numeric',placeholder:'12 345 678 901',value:p?.org?.abn||''});
 const kind=sw(el('select',{'aria-label':'お客様の種類'},opt('person','個人'),opt('company','会社')));kind.value=p?.org?'company':'person';
 const phones=moreRows(p?.phones||[],PHONE_TYPES,'tel','電話番号'),mails=moreRows(p?.mails||[],MAIL_TYPES,'email','メール');
 const found=asList(el('select',{'aria-label':'広告媒体'},p?opt('auto','最初の予約から（'+(p.list[0]?sourceOf(p.list[0]):p.hand?NO_ANSWER:'CSVの取り込み')+'）'):null,opt('',NO_ANSWER),[...media(),...ANSWERS].map(m=>opt(m.key,m.name)),
  // A medium taken off the list still stands for the customers who chose it.
  p?.foundKey&&![...media(),...ANSWERS].some(m=>m.key===p.foundKey)?opt(p.foundKey,sourceName(p.foundKey)):null));
 if(p)found.value=p.foundKey==null?'auto':p.foundKey;
 const fn=field('氏名',name,292),fk=field('お客様の種類',kind,292),fc=field('会社名',company,292),fa=field('ABN（法人番号）',abn,292),fp=field('電話番号',phone,292),fm=field('メール',mail,292),fps=field('ほかの電話番号',phones.node,292),fms=field('ほかのメール',mails.node,292);
 const asCompany=()=>{const on=kind.value==='company';company.disabled=abn.disabled=!on;if(!on){fc.setError('');fa.setError('');}};kind.addEventListener('change',asCompany);asCompany();
 const v=x=>x.value.trim();
 // 「同じお客様」 stands under 氏名 and is mended by the number or the mail as well.
 for(const x of [phone,mail])x.addEventListener('input',()=>{if(v(name))fn.setError('');});
 return {node:part('お客様',row(fn,fk),row(fc,fa),row(fp,fm),row(fps,fms),field('広告媒体',found,p?600:292)),name,mail,fn,
  check(wrong){const firm=kind.value==='company';
   for(const f of [fn,fc,fa,fp,fm,fps,fms])f.setError('');
   if(!v(name))wrong(fn,name,'氏名を入れてください。');
   if(firm&&!v(company))wrong(fc,company,'会社名を入れてください。');
   if(firm&&!abnOk(v(abn)))wrong(fa,abn,'ABNは11けたの数字です。');
   if(!v(phone)&&!v(mail))wrong(fp,phone,'電話番号かメールの、どちらか1つを入れてください。');
   else if(!phoneOk(v(phone)))wrong(fp,phone,PHONE_BAD);
   if(v(mail)&&!mailOk(v(mail)))wrong(fm,mail,'メールの形を確認してください。');
   const badPhone=phones.inputs().find(x=>!phoneOk(x.value));if(badPhone)wrong(fps,badPhone,PHONE_BAD);
   const badMail=mails.inputs().find(x=>v(x)&&!mailOk(v(x)));if(badMail)wrong(fms,badMail,'メールの形を確認してください。');},
  read(){const firm=kind.value==='company';return {name:v(name),phone:phoneText(v(phone)),mail:v(mail),kind:kind.value,company:firm?v(company):'',abn:firm?v(abn).replace(/\s/g,''):'',phones:phones.read(),mails:mails.read(),found:found.value};}};
}
// 住所, the same field on 新規追加 and お客様の情報を編集.
const homeField=(value='')=>{const input=text({placeholder:'番地・通り, 地区, 州 郵便番号',value});return {input,node:field('住所',input,600)};};
const part=(title,...body)=>el('section',{class:'rough-cform-part','aria-label':title},el('h3',{text:title}),el('div',{class:'rough-cform-fields'},...body));

// {node, save(me) → {id,name} or a mistake (the red words stand under their fields)}.
export function customerForm(){
 const client=clientPart(),{mail}=client;

 const {input:address,node:fad}=homeField(),placeNote=text(),same=el('input',{type:'checkbox'}),bill=text({placeholder:'番地・通り, 地区, 州 郵便番号'});same.checked=true;
 const fpn=field('住所のメモ',placeNote,600),fb=field('請求先の住所',bill,600);
 const asSame=()=>{bill.disabled=same.checked;fb.setError('');};same.addEventListener('change',()=>{asSame();if(!same.checked)bill.focus();});asSame();

 const terms=asList(el('select',{'aria-label':'支払いの期日'},[['','設定のとおり（'+termWord(invoiceRule().terms)+'）'],...PAY_TERMS.map(([v])=>[v,termWord(v)])].map(([v,l])=>opt(v,l)))),billMail=el('input',{type:'email',autocomplete:'off'});
 // Left empty, the invoices go to the customer's mail: it stands there in grey.
 mail.addEventListener('input',()=>{billMail.placeholder=mail.value.trim();});
 const fbm=field('請求書を送るメール',billMail,292);
 const comms=mailTicks();

 const others=contactRows();
 const auto=quoteMarker(),marks=markers().filter(m=>m.name!==auto).map(m=>({name:m.name,box:el('input',{type:'checkbox'})}));
 const note=el('textarea',{rows:3}),files=el('input',{type:'file',accept:'image/jpeg,image/png,application/pdf',multiple:true,'aria-label':'ファイル'}),ff=field('ファイル',fileBox(files),600);
 const extra=customFields('customer').filter(f=>!f.archived).map(f=>{const c=fieldControl(f,f.value);return {f,c,node:field(f.name,c.node,292)};});

 const pairs=xs=>xs.reduce((out,x,i)=>(i%2?out.at(-1).append(x):out.push(row(x)),out),[]);
 const node=el('div',{class:'rough-cform'},
  client.node,
  part('住所',fad,fpn,check(same,'請求先の住所も同じ'),fb),
  part('請求',row(field('支払いの期日',terms,292),fbm)),
  part('自動メール',field('送るメール',comms.node,600)),
  part('ほかの連絡先',others.node),
  part('社内の情報',field(WORD.tag,el('div',{class:'rough-cs-checks'},marks.map(m=>el('label',{class:'rough-check'},m.box,el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m.name),text:m.name})))),600),field('社内メモ',note,600),ff),
  extra.length?part('追加の項目',...pairs(extra.map(x=>x.node))):null);

 async function save(me){
  let bad=null;const wrong=(f,input,t)=>{f.setError(t);bad||=input;},v=x=>x.value.trim();
  for(const f of [fb,fbm,ff])f.setError('');
  client.check(wrong);
  if(!same.checked&&!v(bill))wrong(fb,bill,'請求先の住所を入れてください。');
  if(v(billMail)&&!mailOk(v(billMail)))wrong(fbm,billMail,'メールの形を確認してください。');
  const person=others.check();if(person)bad||=person;
  const pays=others.read().find(x=>x.bill);if(pays&&v(billMail)&&v(billMail)!==pays.mail)wrong(fbm,billMail,'請求の連絡先のメールと違います。');
  for(const x of extra){const e=x.c.check();if(e)wrong(x.node,x.node.querySelector('input,select'),e);else x.node.setError('');}
  if(bad){bad.focus();return {bad:CHECK};}
  const c=client.read();
  // The same rule as the CSV and the 予約フォーム: the name with the phone number or the mail.
  const known=sameCustomer(c);
  if(known){wrong(client.fn,client.name,known.p.id+' と同じお客様がいます。名簿で検索してください。');client.name.focus();return {bad:CHECK};}
  const got=await takeFiles([...files.files]);if(got.bad){ff.setError(got.bad);return {bad:CHECK};}
  const [id]=addImports([{hand:true,name:c.name,phone:c.phone,mail:c.mail,address:v(address),kind:c.kind,company:c.company,abn:c.abn,phone2:'',mails:[],bill:'',
   tags:marks.filter(m=>m.box.checked).map(m=>m.name),note:'',found:c.found,comms:comms.read(),archived:false,fields:Object.fromEntries(extra.map(x=>[x.f.id,x.c.read()]))}]);
  // What the CSV has no column for.
  const o=own(id),t=clockMs(NOW),people=others.read(),payer=people.find(x=>x.bill),b={};
  if(c.phones.length)o.phones=c.phones;
  if(c.mails.length)o.mails=c.mails;
  if(terms.value)b.terms=terms.value;
  if(!same.checked)b.address=v(bill);
  if(payer){b.mail=payer.mail;b.contact=payer.id;}else if(v(billMail))b.mail=v(billMail);
  if(Object.keys(b).length)o.bill=b;
  if(people.length)o.others=people.map(({bill:_,...x})=>x);
  if(v(note))o.notes=[{id:newId('n'),t,who:me,text:v(note),pin:false}];
  if(v(placeNote)&&v(address))o.placeNotes={[addressKey(v(address))]:{text:v(placeNote),t,who:me}};
  if(got.files.length)o.files=got.files.map(x=>({id:newId('f'),t,who:me,...x}));
  // This sample keeps files in the browser tab: too much for it, and the customer is kept without them.
  if(!keep()&&o.files){delete o.files;keep();toast('ファイルは、この見本の端末に残せませんでした');}
  return {id,name:c.name};
 }
 return {node,save,name:client.name};
}

const TIP='今は、まだ名簿にいないお客様です。\n電話や紹介で受けた時に使います。\n\n① 氏名を入れます。\n② 電話番号かメールの、どちらか1つを入れます。\n③ ほかの欄は、分かる物だけ入れます。\n④ 「追加」を押します。\n\n名簿に1人増え、そのお客様のページに移ります。\n顧客ID・フラグ・利用回数は、自動で付きます。\n氏名と、電話番号かメールが同じ人がいる時は、追加しません。\n\n続けて予約も入れる時は、「追加して予約へ進む」を押します。\nお客様が決まった形で、予約の「新規作成」に移ります。';
export const addCustomer=()=>openForm('customer');
export function customerPage(me){
 const form=customerForm();let next=false;
 return formPage({title:'新規追加',tip:TIP,body:form.node,saveLabel:'追加',first:form.name,
  more:save=>button('追加して予約へ進む',()=>{next=true;save.click();},{class:'rough-side'}),async onSave(){
   const book=next;next=false;const x=await form.save(me||'会社管理者');if(x.bad)return x.bad;
   if(book)swapToForm('booking',{id:x.id},{href:customerHref(x.id),label:x.name+' 様'});else swapTo(customerHref(x.id));
   toast(x.name+' 様を追加しました（'+x.id+'）');}});
}

// お客様の情報を編集: the same page with the first part only, as it stands now (Jobber's Edit Client has the form of New Client).
const EDIT_TIP='今は、下の内容で登録されています。\n\n① 変える所だけ直します。\n② ほかの番号やメールは、「＋」で足します。\n③ 「保存」を押します。\n\n名簿と、これからの予約が、新しい連絡先に変わります。\n次のメールは、新しいメールに届きます。\n前の氏名と連絡先は、「これまでの連絡先」に残ります。\n前の住所は、「以前の住所」として残ります。\n\n次の物は変わりません。\n・予約の現場の住所\n・別の連絡先を入れてある予約\n・取り消した予約と、支払いまで終わった予約\n・送ったメールと、発行した書類\n\n・電話番号とメール：どちらか1つは要ります。\n・ほかのメール：お知らせは、上の「メール」にだけ送ります。\n・会社名とABN（法人番号）：取引明細書の宛名に使います。\n・広告媒体：初めは、最初の予約と同じです。';
export function editPage(me,query){
 const p=findPerson(query.get('id'));
 if(!p)return {node:el('section',{class:'bookings-content'},el('p',{class:'rough-cs-empty'},'このお客様は見つかりません。',el('a',{href:listHref(),text:'顧客名簿へ'}))),mount(){},dispose(){}};
 const back={href:customerHref(p.id),label:p.name+' 様'},client=clientPart(p),home=homeField(p.home);
 return formPage({title:'お客様の情報を編集',tip:EDIT_TIP,body:el('div',{class:'rough-cform'},client.node,part('住所',home.node)),saveLabel:'保存',first:client.name,back,onSave(){
  let bad=null;client.check((f,input,t)=>{f.setError(t);bad||=input;});if(bad){bad.focus();return CHECK;}
  const o=own(p.id),x=client.read(),c={name:x.name,phone:x.phone,mail:x.mail},was=p.contacts.at(-1)||{},moved=c.name!==was.name||c.phone!==(was.phone||'')||c.mail!==(was.mail||'');
  // Never two of the same person (新規追加's rule); a pair that was already alike does not stop the other fields from being saved.
  const same=sameCustomer(x,undefined,p.id);
  if(same&&same.p.id!==sameCustomer(p,undefined,p.id)?.p.id){client.fn.setError(same.p.id+' と、氏名と'+same.why+'が同じです。同じ人なら、お客様のページの「統合」でまとめてください。');client.name.focus();return CHECK;}
  if(moved)o.edits=[...(o.edits||[]),{t:Math.max(clockMs(NOW),(was.t||0)+1000),...c}];
  // The bookings keep the address each was made with; only 登録の住所 moves, and the one before stays as 以前の住所.
  const address=home.input.value.trim();
  if(address!==p.home)o.homes=[...(o.homes||[]),{t:Math.max(clockMs(NOW),...ownersOf(p.id).flatMap(id=>own(id).homes||[]).map(m=>m.t+1000)),since:NOW,address,had:p.list.map(b=>b.no)}];
  if(x.kind==='company')o.org={kind:'company',company:x.company,abn:x.abn};else delete o.org;
  if(x.phones.length)o.phones=x.phones;else delete o.phones;
  if(x.mails.length)o.mails=x.mails;else delete o.mails;
  if(x.found==='auto')delete o.found;else o.found=x.found;
  // The merged ones' numbers and mails were shown here too; what is saved now is the whole list.
  for(const m of mergesInto(p.id)){const y=own(m.from);delete y.phones;delete y.mails;}
  keep();
  // The bookings still to come that had the old contact take the new one (予約一覧's own step); what each was booked with stays in これまでの連絡先.
  if(moved&&booking.contactChanged){
   const had=p.list.map(b=>[b,{name:b.name,phone:b.phone,mail:b.mail}]);
   for(const id of ownersOf(p.id))booking.contactChanged(id,{name:was.name,phone:was.phone||'',mail:was.mail||''},c);
   for(const [b,g] of had)if((b.name!==g.name||b.phone!==g.phone||b.mail!==g.mail)&&!o.given?.[b.no])o.given={...o.given,[b.no]:g};
   keep();
  }
  leaveForm();toast('お客様の情報を保存しました');}});
}

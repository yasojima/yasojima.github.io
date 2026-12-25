import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {countBox} from './rough-count.js';
import {toast,roughDialog,pageHead,field,clipText,askDelete,servicePrices} from './rough-settings-view.js';

// チェックリスト (Jobber's Checklists, once Job forms): forms the vendor makes in 設定 and the staff fill in on site.
// A list goes on every booking (Jobber's "Automatically attach to new jobs"), or only on bookings of the services chosen
// (Housecall Pro's Checklist automations: a service line item adds it). Each question is はい・いいえ, 文字 or 数, and can be
// required. 予約一覧 reads the lists from here when a booking is worked on, and keeps a copy of them when the work ends.
// A list is 作業の記録 (filled in at the work) or 持ち物 (kind 'pack': what to load before leaving, each a name and a number that may
// stay empty; ServiceM8 presets such a checklist in a Job Template and ticks it item by item). 持ち物 never reaches the customer
// and never stops the work, so it stays out of listsFor, which the 作業の報告 and 作業を完了 read. A list with no kind is 作業の記録.
// Sample lists only, kept in this browser tab and written only when changed.
const STORE='sukimakun-preview-checklists-1';
export const CHECK_TYPES={yesno:'はい・いいえ',text:'文字',number:'数'};
const fresh=()=>({next:20,lists:[
 {id:'k1',name:'作業前後の確認',all:true,services:[],customer:true,items:[
  {id:'i1',label:'作業の範囲をお客様と確かめた',type:'yesno',required:true},
  {id:'i2',label:'作業の前に、建物の傷や汚れを確かめた',type:'yesno',required:true},
  {id:'i3',label:'作業の後に、現場を片付けた',type:'yesno',required:true},
  {id:'i4',label:'お客様への連絡事項',type:'text',required:false}]},
 {id:'k2',name:'不用品回収の記録',all:false,services:['不用品回収 軽トラ','不用品回収 1トン車','不用品回収 2トン車'],customer:false,items:[
  {id:'i5',label:'回収した量（立方メートル）',type:'number',required:true},
  {id:'i6',label:'処分場の伝票を受け取った',type:'yesno',required:true},
  {id:'i7',label:'リサイクルに回した物',type:'text',required:false}]},
 {id:'k3',kind:'pack',name:'回収の持ち物',all:false,services:['不用品回収 軽トラ','不用品回収 1トン車','不用品回収 2トン車'],customer:false,items:[
  {id:'i8',label:'軍手',count:'2'},{id:'i9',label:'台車',count:'1'},{id:'i10',label:'毛布',count:'4'},{id:'i11',label:'ロープ',count:'2'},
  {id:'i12',label:'養生テープ',count:'1'},{id:'i13',label:'ほうき・ちりとり',count:''}]}]});
export const checklists=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(checklists));}catch{/* kept until reload */}dispatchEvent(new Event('rough-checklists'));};
// 「見本を最初に戻す」 (rough-sample-reset): the lists start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}Object.assign(checklists,fresh());dispatchEvent(new Event('rough-checklists'));});
// The lists a booking gets: those for every booking, and those whose services include the booking's service or one of its lines.
export const isPack=k=>k.kind==='pack';
const attached=(k,names)=>k.all||k.services.some(s=>names.includes(s));
export const listsFor=names=>checklists.lists.filter(k=>!isPack(k)&&attached(k,names));
export const packsFor=names=>checklists.lists.filter(k=>isPack(k)&&attached(k,names));
export const answerText=(type,v)=>v==null||v===''?'':type==='yesno'?(v==='yes'?'はい':'いいえ'):String(v);

// 設定 › チェックリスト ---------------------------------------------------------------------------------
const iconBtn=(name,label,run,cls='',off=false)=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label,disabled:off});
const slot=()=>el('span',{class:'rough-icon-slot','aria-hidden':'true'});
const actions=(...b)=>el('div',{class:'rough-actions'},...b.map(x=>x||slot()));
const note=text=>el('p',{class:'root-setting-help',text});
const pick=(options,value,label)=>{const s=el('select',{'aria-label':label},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return sw(s);};
const attachText=k=>k.all?'すべての予約':k.services.length===1?k.services[0]:'サービス '+k.services.length+'件';
function listDialog(k,draw){
 const name=el('input',{type:'text',maxlength:'40',placeholder:'例：作業前後の確認'});name.value=k?.name||'';
 const kind=pick([['work','作業の記録'],['pack','持ち物']],k&&isPack(k)?'pack':'work','種類'),packing=()=>kind.value==='pack';
 const attach=pick([['all','すべての予約'],['services','選んだサービスの予約']],k&&!k.all?'services':'all','付ける予約');
 const names=[...new Set([...servicePrices().map(s=>s.name),...(k?.services||[])])];
 const boxes=names.map(n=>{const b=el('input',{type:'checkbox',value:n});b.checked=!!k?.services.includes(n);return b;});
 const svc=el('div',{class:'rough-people-boxes rough-cl-svc'},boxes.map((b,i)=>el('label',{class:'rough-check'},b,names[i])));
 const customer=pick([['on','送る'],['off','送らない（社内の記録）']],k&&!isPack(k)&&!k.customer?'off':'on','お客様に送る');
 // The questions: each row its words, its kind and 必須 (持ち物: its name and number); moved and taken away in the window, kept with
 // 保存. A row keeps both while the window is open, so 種類 pressed by mistake and back loses nothing.
 let rows=(k?.items||[{id:'',label:'',type:'yesno',required:true}]).map(x=>({type:'yesno',required:false,count:'',...x}));
 const list=el('div',{class:'rough-cl-items'}),itemsError=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 let counts=[],shown=packing();
 const read=()=>[...list.querySelectorAll('.rough-cl-item')].forEach((r,i)=>{rows[i].label=r.querySelector('input[type=text]').value;
  if(shown)rows[i].count=counts[i].value;else{rows[i].type=r.querySelector('select').value;rows[i].required=r.querySelector('input[type=checkbox]').checked;}});
 const paint=()=>{shown=packing();counts=[];list.classList.toggle('is-pack',shown);
  list.replaceChildren(el('div',{class:'rough-cl-itemhead','aria-hidden':'true'},...(shown?['持ち物','数','']:['項目','答え方','必須','']).map(t=>el('span',{text:t}))),...rows.map((x,i)=>{
   const word=(shown?'持ち物':'項目')+(i+1),label=el('input',{type:'text',maxlength:'60','aria-label':word,placeholder:shown?'例：軍手':'例：作業の後に、現場を片付けた'});label.value=x.label;
   const req=el('input',{type:'checkbox','aria-label':word+'を必須にする'});req.checked=!!x.required;
   const move=d=>{read();const j=i+d;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];paint();};
   if(shown)counts.push(countBox(x.count,word+'の数',{unit:''}));
   return el('div',{class:'rough-cl-item'},label,...(shown?[counts[i].node]:[asList(pick(Object.entries(CHECK_TYPES),x.type,word+'の答え方')),el('label',{class:'rough-check rough-cl-req'},req)]),
    actions(iconBtn('arrow-up','上へ',()=>move(-1),'',i===0),iconBtn('arrow-down','下へ',()=>move(1),'',i===rows.length-1),rows.length>1?iconBtn('times',shown?'この持ち物を外す':'この項目を外す',()=>{read();rows.splice(i,1);paint();},'rough-icon-delete'):null));}));};
 paint();
 const fName=field('名前',name,680),fKind=field('種類',kind,600,null,'・作業の記録：現場で埋めます。作業完了の段階に出ます。\n・持ち物：出発の前に、積んだ物に印を付けます。お客様には送りません。\n\n持ち物に印がなくても、作業を完了できます。'),fAttach=field('付ける予約',attach,600,null,'・すべての予約：作業を始める前の予約に、いつも付きます。\n・選んだサービスの予約：サービス、または明細の品目が、選んだサービスの予約に付きます。\n\n作業が終わった予約には付きません（終わった時のチェックリストのまま残ります）。'),fSvc=field('サービス',svc,680);
 const fCustomer=field('お客様に送る',customer,292,null,'・送る：作業を完了した後の領収書（または請求書）のメールに、「作業の報告」のPDFとして添付します。お客様に「見せる」にした写真も載ります。\n・送らない：社内の記録として、予約の中だけに残ります。');
 const add=el('span',{});
 const sync=()=>{fSvc.hidden=attach.value!=='services';fCustomer.hidden=packing();name.placeholder=packing()?'例：回収の持ち物':'例：作業前後の確認';add.textContent=packing()?' 持ち物を追加':' 項目を追加';};
 attach.addEventListener('change',sync);kind.addEventListener('change',()=>{read();itemsError.hidden=true;paint();sync();});sync();
 roughDialog(k?'チェックリストを編集':'チェックリストを追加',el('div',{class:'rough-form'},fName,el('div',{class:'root-setting-row'},fKind,fAttach),fSvc,fCustomer,
  el('div',{class:'root-setting-field rough-cl-field'},list,button([icon('plus'),add],()=>{read();rows.push({id:'',label:'',type:'yesno',required:false,count:''});paint();list.querySelector('.rough-cl-item:last-child input')?.focus();},{class:'rough-link-button'}),itemsError)),
 {width:672,saveLabel:k?'保存':'追加',onSave(){
  read();[fName,fSvc].forEach(f=>f.setError(''));itemsError.hidden=true;
  const v=name.value.trim();
  if(!v){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(checklists.lists.some(x=>x!==k&&x.name===v)){fName.setError('同じ名前のチェックリストがあります。');name.focus();return '入力を確認してください。';}
  const chosen=boxes.filter(b=>b.checked).map(b=>b.value);
  if(attach.value==='services'&&!chosen.length){fSvc.setError('サービスを選んでください。');boxes[0]?.focus();return '入力を確認してください。';}
  const empty=rows.findIndex(x=>!x.label.trim());
  if(empty>=0){itemsError.textContent=packing()?'持ち物'+(empty+1)+'の名前を入れてください。':'項目'+(empty+1)+'の言葉を入れてください。';itemsError.hidden=false;list.querySelectorAll('.rough-cl-item input[type=text]')[empty]?.focus();return '入力を確認してください。';}
  // A question keeps its number when it is changed, so the answers already given stay with it.
  const items=rows.map(x=>({id:x.id||'i'+checklists.next++,label:x.label.trim(),...(packing()?{count:x.count}:{type:x.type,required:!!x.required})}));
  const next={kind:kind.value,name:v,all:attach.value==='all',services:attach.value==='all'?[]:chosen,customer:!packing()&&customer.value==='on',items};
  if(k)Object.assign(k,next);else checklists.lists.push({id:'k'+checklists.next++,...next});
  keep();draw();toast(k?'チェックリストを保存しました':'チェックリストを追加しました');}});
}
export function checklistsPanel(){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company rough-checklists','data-setting-panel':'checklists'});
 const move=(x,d)=>{const l=checklists.lists,i=l.indexOf(x),j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];keep();draw();};
 const rows=()=>checklists.lists.map((k,i,all)=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(k,-1),'',i===0),iconBtn('arrow-down','下へ',()=>move(k,1),'',i===all.length-1))),
  el('td',{},clipText(k.name)),el('td',{text:isPack(k)?'持ち物':'作業の記録'}),el('td',{},clipText(attachText(k))),el('td',{text:isPack(k)?k.items.length:k.items.length+'（必須 '+k.items.filter(x=>x.required).length+'）'}),el('td',{text:isPack(k)?'—':k.customer?'送る':'送らない'}),
  el('td',{},actions(iconBtn('edit',k.name+'を編集',()=>listDialog(k,draw)),
   iconBtn('trash',k.name+'を削除',async()=>{if(!await askDelete(k.name,'作業を終えた予約のチェックリストは、そのまま残ります。',null,'チェックリスト'))return;checklists.lists.splice(checklists.lists.indexOf(k),1);keep();draw();toast('チェックリストを削除しました');},'rough-icon-delete')))));
 const table=()=>el('div',{class:'rough-column'},el('table',{class:'root-settings-table rough-fixed-table'},
  el('thead',{},el('tr',{},[['並び',72],['名前',0],['種類',90],['付ける予約',104],['項目',98],['お客様に送る',92],['',68]].map(([t,w])=>el('th',{text:t,style:w?'width:'+w+'px':''})))),
  el('tbody',{},checklists.lists.length?rows():el('tr',{},el('td',{colspan:7,class:'root-empty',text:'チェックリストは未登録です。'})))));
 const draw=()=>panel.replaceChildren(...pageHead('チェックリスト','スタッフが使うチェックリストを作り、付ける予約を決めます。\n作業の記録と、持ち物の2種類です。'),
  el('div',{class:'rough-sub-inline'},el('h3',{class:'rough-sub-title',text:'チェックリスト'}),button([icon('plus'),' チェックリストを追加'],()=>listDialog(null,draw),{class:'primary'})),
  table(),
  note('「作業の記録」は、予約を開いたページの「作業完了」の段階に出ます。担当スタッフはダッシュボードの「今日やること」から予約を開いて埋めます。必須の項目が空いている間は、作業を完了できません。'),
  note('お客様に「送る」にしたチェックリストと、「見せる」にした作業の写真は、「作業の報告」のPDFにまとめて、作業の後のメールに添付します。'));
 draw();return panel;
}

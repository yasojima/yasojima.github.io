import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {toast,roughDialog,field,clipText,askDelete,servicePrices} from './rough-settings-view.js';

// チェックリスト (Jobber's Checklists, once Job forms): forms the vendor makes in 設定 and the staff fill in on site.
// A list goes on every booking (Jobber's "Automatically attach to new jobs"), or only on bookings of the services chosen
// (Housecall Pro's Checklist automations: a service line item adds it). Each question is はい・いいえ, 文字 or 数, and can be
// required. 予約一覧 reads the lists from here when a booking is worked on, and keeps a copy of them when the work ends.
// Sample lists only, kept in this browser tab and written only when changed.
const STORE='sukimakun-preview-checklists-1';
export const CHECK_TYPES={yesno:'はい・いいえ',text:'文字',number:'数'};
const fresh=()=>({next:20,lists:[
 {id:'k1',name:'作業前後の確認',all:true,services:[],customer:true,items:[
  {id:'i1',label:'作業の範囲をお客様と確かめた',type:'yesno',required:true},
  {id:'i2',label:'作業の前に、建物の傷や汚れを確かめた',type:'yesno',required:true},
  {id:'i3',label:'作業の後に、現場を片付けた',type:'yesno',required:true},
  {id:'i4',label:'お客様への申し送り',type:'text',required:false}]},
 {id:'k2',name:'不用品回収の記録',all:false,services:['不用品回収 軽トラ','不用品回収 1トン車','不用品回収 2トン車'],customer:false,items:[
  {id:'i5',label:'回収した量（立方メートル）',type:'number',required:true},
  {id:'i6',label:'処分場の伝票を受け取った',type:'yesno',required:true},
  {id:'i7',label:'リサイクルに回した物',type:'text',required:false}]}]});
export const checklists=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(checklists));}catch{/* kept until reload */}dispatchEvent(new Event('rough-checklists'));};
// 「見本を最初に戻す」 (rough-sample-reset): the lists start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}Object.assign(checklists,fresh());dispatchEvent(new Event('rough-checklists'));});
// The lists a booking gets: those for every booking, and those whose services include the booking's service or one of its lines.
export const listsFor=names=>checklists.lists.filter(k=>k.all||k.services.some(s=>names.includes(s)));
export const answerText=(type,v)=>v==null||v===''?'':type==='yesno'?(v==='yes'?'はい':'いいえ'):String(v);

// 設定 › チェックリスト ---------------------------------------------------------------------------------
const iconBtn=(name,label,run,cls='')=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label});
const slot=()=>el('span',{class:'rough-icon-slot','aria-hidden':'true'});
const actions=(...b)=>el('div',{class:'rough-actions'},...b.map(x=>x||slot()));
const note=text=>el('p',{class:'root-setting-help',text});
const pick=(options,value,label)=>{const s=el('select',{'aria-label':label},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return sw(s);};
const attachText=k=>k.all?'すべての予約':k.services.length===1?k.services[0]:'サービス '+k.services.length+'件';
function listDialog(k,draw){
 const name=el('input',{type:'text',maxlength:'40',placeholder:'例：作業前後の確認'});name.value=k?.name||'';
 const attach=pick([['all','すべての予約'],['services','選んだサービスの予約']],k&&!k.all?'services':'all','付ける予約');
 const names=[...new Set([...servicePrices().map(s=>s.name),...(k?.services||[])])];
 const boxes=names.map(n=>{const b=el('input',{type:'checkbox',value:n});b.checked=!!k?.services.includes(n);return b;});
 const svc=el('div',{class:'rough-people-boxes rough-cl-svc'},boxes.map((b,i)=>el('label',{class:'rough-check'},b,names[i])));
 const customer=pick([['on','送る'],['off','送らない（社内の記録）']],k&&!k.customer?'off':'on','お客様に送る');
 // The questions: each row its words, its kind and 必須; moved and taken away in the window, kept with 保存.
 let rows=(k?.items||[{id:'',label:'',type:'yesno',required:true}]).map(x=>({...x}));
 const list=el('div',{class:'rough-cl-items'}),itemsError=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 const read=()=>[...list.querySelectorAll('.rough-cl-item')].forEach((r,i)=>{rows[i].label=r.querySelector('input[type=text]').value;rows[i].type=r.querySelector('select').value;rows[i].required=r.querySelector('input[type=checkbox]').checked;});
 const paint=()=>list.replaceChildren(el('div',{class:'rough-cl-itemhead','aria-hidden':'true'},el('span',{text:'項目'}),el('span',{text:'答えの形'}),el('span',{text:'必須'}),el('span')),...rows.map((x,i)=>{
  const label=el('input',{type:'text',maxlength:'60','aria-label':'項目'+(i+1),placeholder:'例：作業の後に、現場を片付けた'});label.value=x.label;
  const req=el('input',{type:'checkbox','aria-label':'項目'+(i+1)+'を必須にする'});req.checked=!!x.required;
  const move=d=>{read();const j=i+d;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];paint();};
  return el('div',{class:'rough-cl-item'},label,asList(pick(Object.entries(CHECK_TYPES),x.type,'項目'+(i+1)+'の答えの形')),el('label',{class:'rough-check rough-cl-req'},req),
   actions(iconBtn('arrow-up','上へ',()=>move(-1)),iconBtn('arrow-down','下へ',()=>move(1)),rows.length>1?iconBtn('times','この項目を外す',()=>{read();rows.splice(i,1);paint();},'rough-icon-delete'):null));}));
 paint();
 const fName=field('名前',name,680),fAttach=field('付ける予約',attach,600,null,'・すべての予約：作業を始める前の予約に、いつも付きます。\n・選んだサービスの予約：サービス、または明細の品目が、選んだサービスの予約に付きます。\n\n作業が終わった予約には付きません（終わった時のチェックリストのまま残ります）。'),fSvc=field('サービス',svc,680);
 const fCustomer=field('お客様に送る',customer,600,null,'・送る：作業を終了した後の領収書（または請求書）のメールに、「作業の報告」のPDFとして添付します。お客様に見せるにした写真も載ります。\n・送らない：社内の記録として、予約の中だけに残ります。');
 const sync=()=>{fSvc.hidden=attach.value!=='services';};attach.addEventListener('change',sync);sync();
 roughDialog(k?'チェックリストを編集':'チェックリストを追加',el('div',{class:'rough-form'},fName,el('div',{class:'root-setting-row'},fAttach,fCustomer),fSvc,
  el('div',{class:'root-setting-field rough-cl-field'},list,button([icon('plus'),' 項目を追加'],()=>{read();rows.push({id:'',label:'',type:'yesno',required:false});paint();list.querySelector('.rough-cl-item:last-child input')?.focus();},{class:'rough-link-button'}),itemsError)),
 {width:672,saveLabel:k?'保存':'追加',onSave(){
  read();[fName,fSvc].forEach(f=>f.setError(''));itemsError.hidden=true;
  const v=name.value.trim();
  if(!v){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(checklists.lists.some(x=>x!==k&&x.name===v)){fName.setError('同じ名前のチェックリストがあります。');name.focus();return '入力を確認してください。';}
  const chosen=boxes.filter(b=>b.checked).map(b=>b.value);
  if(attach.value==='services'&&!chosen.length){fSvc.setError('サービスを選んでください。');boxes[0]?.focus();return '入力を確認してください。';}
  const empty=rows.findIndex(x=>!x.label.trim());
  if(empty>=0){itemsError.textContent='項目'+(empty+1)+'の言葉を入れてください。';itemsError.hidden=false;list.querySelectorAll('.rough-cl-item input[type=text]')[empty]?.focus();return '入力を確認してください。';}
  // A question keeps its number when it is changed, so the answers already given stay with it.
  const items=rows.map(x=>({id:x.id||'i'+checklists.next++,label:x.label.trim(),type:x.type,required:!!x.required}));
  const next={name:v,all:attach.value==='all',services:attach.value==='all'?[]:chosen,customer:customer.value==='on',items};
  if(k)Object.assign(k,next);else checklists.lists.push({id:'k'+checklists.next++,...next});
  keep();draw();toast(k?'チェックリストを保存しました':'チェックリストを追加しました');}});
}
export function checklistsPanel(){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'checklists'});
 const move=(x,d)=>{const l=checklists.lists,i=l.indexOf(x),j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];keep();draw();};
 const rows=()=>checklists.lists.map(k=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(k,-1)),iconBtn('arrow-down','下へ',()=>move(k,1)))),
  el('td',{},clipText(k.name)),el('td',{},clipText(attachText(k))),el('td',{text:k.items.length+'（必須 '+k.items.filter(x=>x.required).length+'）'}),el('td',{text:k.customer?'送る':'送らない'}),
  el('td',{},actions(iconBtn('edit',k.name+'を編集',()=>listDialog(k,draw)),
   iconBtn('trash',k.name+'を削除',async()=>{if(!await askDelete(k.name,'作業を終えた予約のチェックリストは、そのまま残ります。',null,'チェックリスト'))return;checklists.lists.splice(checklists.lists.indexOf(k),1);keep();draw();toast('チェックリストを削除しました');},'rough-icon-delete')))));
 const table=()=>el('div',{class:'rough-column'},el('table',{class:'root-settings-table rough-fixed-table'},
  el('thead',{},el('tr',{},[['並び',72],['名前',0],['付ける予約',120],['項目',88],['お客様に送る',96],['',64]].map(([t,w])=>el('th',{text:t,style:w?'width:'+w+'px':''})))),
  el('tbody',{},checklists.lists.length?rows():el('tr',{},el('td',{colspan:6,class:'root-empty',text:'チェックリストは未登録です。'})))));
 const draw=()=>panel.replaceChildren(el('h2',{text:'チェックリスト'}),el('p',{class:'root-setting-description',text:'現場でスタッフが埋めるチェックリストを作り、付ける予約を決めます。'}),
  el('div',{class:'rough-sub-inline'},el('h3',{class:'rough-sub-title',text:'チェックリスト'}),button([icon('plus'),' チェックリストを追加'],()=>listDialog(null,draw),{class:'primary'})),
  table(),
  note('予約を開いたページの「作業終了」の段階に出ます。担当スタッフはダッシュボードの「今日やること」から予約を開いて埋めます。必須の項目が空いている間は、作業を終了にできません。'),
  note('「お客様に送る」にしたチェックリストは、お客様に見せるにした作業の写真と一緒に、「作業の報告」のPDFとして、作業の後のメールに添付します。'));
 draw();return panel;
}

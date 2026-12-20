import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {sw} from './rough-switch.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {sampleBookings,bookingHref,when} from './rough-bookings-view.js';
import {routeHash} from '../core/router.js';
import {assets,keepAssets,nextId,dueState,ITEM_STATES,CARS,TODAY} from './rough-assets.js';
import {dayText,dueNode,DUE_CHOICES,dueIn,dueOrder,dueSum} from './rough-due-parts.js';

// Rough of 車両の整備: each vehicle's due dates (登録・保険・点検など) and whether they were done.
// 管理者権限以上 registers and updates; everyone else only looks. A vehicle is assigned to a booking in
// 予約一覧; here are its coming bookings and its expenses (経費, filtered to this vehicle).
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};

function vehicleDialog(v,redraw){
 const label=input(v?.label,{placeholder:'例：3トン車（NP78QR）'}),maker=input(v?.maker,{placeholder:'例：Toyota'}),model=input(v?.model,{placeholder:'例：HiAce'}),plate=input(v?.plate,{placeholder:'例：NP78QR'}),from=input(v?.from||TODAY,{type:'date'});
 if(v)label.disabled=true;
 const fl=field('呼び名',label,600,null,'予約一覧の「車両」と経費に、この名前で出ます。\n予約や経費とつながるため、登録した後は変えられません。'),fm=field('メーカー',maker,292),fo=field('車種',model,292),fp=field('ナンバー',plate,292),ff=field('対象期間の開始',from,292,null,'この車両を使い始めた日（リースなら契約の開始日）です。');
 roughDialog(v?'車両を編集':'車両を登録',el('div',{class:'rough-form'},fl,el('div',{class:'root-setting-row'},fm,fo),el('div',{class:'root-setting-row'},fp,ff)),{width:600,saveLabel:v?'保存':'登録',tip:v?'':'登録すると車両IDが付きます。\n登録・保険・点検の期限は、登録の後に車両の詳細で入れます。',onSave(){
  [fl,fm,fo,fp].forEach(f=>f.setError(''));
  const bad=[[!label.value.trim(),fl,label,'呼び名を入れてください。'],[!v&&assets.vehicles.some(x=>x.label===label.value.trim()),fl,label,'同じ呼び名の車両があります。'],[!model.value.trim(),fo,model,'車種を入れてください。'],[!plate.value.trim(),fp,plate,'ナンバーを入れてください。']].filter(([b])=>b);
  bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return '入力を確認してください。';}
  const next={maker:maker.value.trim(),model:model.value.trim(),plate:plate.value.trim().toUpperCase(),from:from.value};
  if(v)Object.assign(v,next);
  else{v={id:nextId('V-'),label:label.value.trim(),...next,items:[{name:'登録（Rego）',due:'',last:'',state:'todo'},{name:'強制保険（CTP）',due:'',last:'',state:'todo'},{name:'定期点検',due:'',last:'',state:'todo'}]};assets.vehicles.push(v);CARS.push(v.label);}
  keepAssets();redraw();toast(v.items.every(i=>!i.due)?'車両を登録しました（'+v.id+'）':'車両を保存しました');}});
}

function itemDialog(v,it,redraw){
 const name=input(it?.name,{placeholder:'例：タイヤの交換'}),last=input(it?.last,{type:'date'}),due=input(it?.due,{type:'date'});
 const state=sw(el('select',{},Object.entries(ITEM_STATES).map(([k,l])=>el('option',{value:k},l))));state.value=it?.state||'todo';
 const fn=field('項目',name,600),fd=field('期限',due,292,null,'期限の6か月前・3か月前・1か月前に、ダッシュボードの「対応が必要」に出ます。');
 roughDialog(it?'期限の項目を編集':'期限の項目を追加',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:v.label}),fn,el('div',{class:'root-setting-row'},field('最終実施日',last,292),fd),
  field('実施の状態',state,292,null,'・未実施：この期間の分が、まだ済んでいない時。\n・更新済み：更新して、次の期限を入れた時。\n・完了：点検などを済ませた時。\n\n期限を過ぎたまま「完了」の項目は、期限の更新を確かめるよう知らせます。')),{width:600,quietOnTop:true,saveLabel:it?'保存':'追加',onSave(){
  fn.setError('');if(!name.value.trim()){fn.setError('項目を入れてください。');name.focus();return '入力を確認してください。';}
  const next={name:name.value.trim(),last:last.value,due:due.value,state:state.value};
  if(it)Object.assign(it,next);else v.items.push(next);keepAssets();redraw();toast(it?'項目を保存しました':'項目を追加しました');}});
}

function detailDialog(v,admin,role,redraw){
 const body=el('div',{class:'rough-form'});
 function paint(){
  const line=(k,x)=>[el('dt',{text:k}),el('dd',{},x||'—')];
  const coming=sampleBookings().filter(b=>b.car===v.label&&b.status!=='cancelled'&&b.at&&b.at.slice(0,10)>=TODAY).sort((a,b)=>a.at.localeCompare(b.at));
  body.replaceChildren(el('dl',{class:'rough-exp-dl'},...line('車両ID',v.id),...line('メーカー・車種',[v.maker,v.model].filter(Boolean).join(' ')),...line('ナンバー',v.plate),...line('対象期間の開始',dayText(v.from))),
   el('div',{class:'rough-sub-inline'},el('h4',{text:'期限と実施の状態'}),admin?button([icon('plus'),' 項目を追加'],()=>itemDialog(v,null,()=>{paint();redraw();}),{class:'rough-side'}):null),
   el('table',{class:'booking-table rough-veh-items'},el('thead',{},el('tr',{},['項目','最終実施日','期限','期限の状態','実施',''].map(t=>el('th',{scope:'col',text:t})))),
    el('tbody',{},v.items.map(it=>el('tr',{},el('td',{},clipText(it.name)),el('td',{text:dayText(it.last)}),el('td',{text:dayText(it.due)}),el('td',{},dueNode(it.due)),el('td',{text:ITEM_STATES[it.state]}),
     el('td',{},admin?el('div',{class:'rough-actions'},button(icon('edit'),()=>itemDialog(v,it,()=>{paint();redraw();}),{class:'rough-icon-button','aria-label':'項目を編集',title:'項目を編集'}),
      button(icon('trash'),async()=>{if(!await askDelete(it.name,'',null,'期限の項目'))return;v.items=v.items.filter(x=>x!==it);keepAssets();paint();redraw();toast('項目を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'項目を削除',title:'項目を削除'})):null))))),
   el('h4',{text:'この車両のこれからの予約'}),coming.length?el('ul',{class:'rough-veh-coming'},coming.map(b=>el('li',{},el('a',{href:bookingHref(b.no),text:b.no}),' '+when(b.at)+'　'+b.name+'　'+b.service))):el('p',{class:'root-setting-help',text:'これからの予約はありません。'}));
 }
 paint();
 const goTo=apply=>{d.close();location.hash=routeHash(role,'/expenses/',new URLSearchParams({rough:'1',car:v.label,...(apply?{apply:'1'}:{})}));};
 const left=[button([icon('receipt'),' この車両の経費'],()=>goTo(false),{class:'rough-side'}),button([icon('plus'),' 経費を申請'],()=>goTo(true),{class:'rough-side'})];
 if(admin)left.push(button('車両を編集',()=>vehicleDialog(v,()=>{paint();redraw();}),{class:'rough-side'}),
  button('車両を削除',async()=>{if(sampleBookings().some(b=>b.car===v.label)){toast('予約に割り当てられているため削除できません');return;}if(!await askDelete(v.label,'この車両の期限の項目もすべて消えます。',null,'車両'))return;d.close();assets.vehicles=assets.vehicles.filter(x=>x!==v);CARS.splice(CARS.indexOf(v.label),1);keepAssets();redraw();toast('車両を削除しました');},{class:'rough-side'}));
 const d=roughDialog('車両の詳細：'+v.label,body,{width:760,left});
 d.querySelectorAll('.rough-veh-coming a').forEach(a=>a.addEventListener('click',()=>d.close()));
}

// The tab 車両 of 資格・車両・書類 (rough-due-view.js): one row for each due item of each vehicle (登録・保険・点検),
// soonest first, as Fleetio's Vehicle Renewal Reminders list them ("most overdue" first, with Overdue・Due Soon counts,
// https://help.fleetio.com/en_US/vehicle-renewal-reminders ). The vehicle's name opens its details (its items, its coming
// bookings, its expenses, 車両を編集・削除). 管理者権限以上 registers and updates; everyone else only looks.
export function roughVehiclesView(me='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin';
 const node=el('section',{class:'bookings-content rough-tool rough-vehicles is-cards'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),sum=el('div',{class:'dashboard-kpis rough-docs-sum'});
 const view={q:'',due:'',car:''};
 const search=el('input',{type:'search',placeholder:'車両・項目・ナンバー・車種で検索','aria-label':'車両を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const carSel=el('span'),dueSel=el('span');
 const setDue=v=>{view.due=v;paint();};
 function paint(){
  const rows=assets.vehicles.flatMap(v=>v.items.map(it=>({v,it})));
  dueSum(sum,rows.map(r=>r.it.due),view.due,setDue);
  carSel.replaceChildren(select('車両',[{value:'',label:'すべての車両'},...assets.vehicles.map(v=>({value:v.id,label:v.label}))],view.car,x=>{view.car=x;paint();}));
  dueSel.replaceChildren(select('期限の状態',DUE_CHOICES,view.due,setDue));
  const shown=rows.filter(({v,it})=>(!view.car||v.id===view.car)&&(!view.q||[v.id,v.label,v.maker,v.model,v.plate,it.name].join(' ').toLowerCase().includes(view.q))&&dueIn(dueState(it.due).key,view.due))
   .sort((a,b)=>dueOrder(a.it.due).localeCompare(dueOrder(b.it.due))||a.v.id.localeCompare(b.v.id));
  tbody.replaceChildren(...shown.map(({v,it})=>el('tr',{onclick:e=>{if(!e.target.closest('button,a'))detailDialog(v,admin,role,paint);}},
   el('td',{class:'is-date',text:dayText(it.due)}),
   el('td',{},button(clipText(v.label),()=>detailDialog(v,admin,role,paint),{class:'rough-link-text rough-docs-name'})),
   el('td',{},clipText(it.name)),el('td',{text:v.plate}),el('td',{class:'is-date',text:dayText(it.last)}),el('td',{text:ITEM_STATES[it.state]}),el('td',{},dueNode(it.due)),
   el('td',{class:'is-act'},admin?el('div',{class:'rough-actions'},button(icon('edit'),()=>itemDialog(v,it,paint),{class:'rough-icon-button','aria-label':'項目を編集',title:'項目を編集'}),
    button(icon('trash'),async()=>{if(!await askDelete(v.label+'：'+it.name,'',null,'期限の項目'))return;v.items=v.items.filter(x=>x!==it);keepAssets();paint();toast('項目を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'項目を削除',title:'項目を削除'})):null))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の期限の項目はありません。'})));
  count.textContent='全'+shown.length+'件（'+new Set(shown.map(r=>r.v.id)).size+'台）';
 }
 const COLS=[['期限','c-due'],['車両','c-car'],['項目',''],['ナンバー','c-plate'],['最終実施日','c-due'],['実施','c-done'],['期限の状態','c-state'],['','c-act']];
 node.append(el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),carSel,dueSel),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-due-table rough-veh-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 const open=query.get('id'),v=open&&assets.vehicles.find(x=>x.id===open);if(v)queueMicrotask(()=>detailDialog(v,admin,role,paint));
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'車両の整備',titleIcon:'truck',node,add:admin?()=>vehicleDialog(null,paint):null,addLabel:'車両を登録',mount(){},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

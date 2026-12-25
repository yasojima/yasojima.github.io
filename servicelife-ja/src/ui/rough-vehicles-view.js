import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {sw} from './rough-switch.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {toast,settleUndo,roughDialog,field,clipText,askDelete,confirmPopup,withTip} from './rough-settings-view.js';
import {sampleBookings,sampleKey,setExpenses,staffOpens,openMenu} from './rough-bookings-view.js';
import {renameCars} from './rough-expenses-view.js';
import {workHref,opensBookings} from './rough-chores.js';
import {routeHash} from '../core/router.js';
import {assets,keepAssets,nextId,dueState,plain,ITEM_STATES,itemDone,itemState,carName,CARS,vehicleLabels,TODAY} from './rough-assets.js';
import {rowPress,pressText,TAKE} from './rough-pick-text.js';
import {STATE} from './rough-bell-kinds.js';
import {vehicleCsvButton} from './rough-vehicles-csv.js';
import {supplies,NO_PLACE} from './rough-supplies.js';
import {applyChanges,changesOf,changeLines} from './rough-changes.js';
import {whenCell} from './rough-customers-parts.js';
import {dayText,dateCell,dueNode,DUE_CHOICES,dueIn,dueOrder,dueSum,MORE_HEAD,moreButton,moreCell,NO_DUE} from './rough-due-parts.js';

// 車両: each vehicle's due dates (登録・保険・点検など) and whether this period's are done. 管理者権限以上 registers and updates; everyone else only
// looks. A vehicle is assigned to a booking in 予約一覧; its page has its coming bookings and the way to its expenses.
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};
const WRONG='入力を確認してください。';
const FIELDS={name:'項目',last:'点検・手続きをした日',due:'期限',state:'完了・未完了'};
const shown=(k,v)=>k==='state'?ITEM_STATES[v]||'':k==='name'?v:dayText(v);
// renew: made 完了 now, for a new period (itemDone's base).
const write=(it,next,me,renew)=>{if(renew)it.base=TODAY;return applyChanges(it,next,FIELDS,{who:me,at:TODAY+'T18:00',show:shown});};

// Fleetio's New Vehicle: the name first, then what identifies it (https://help.fleetio.com/en_US/decode-vehicle-identification-numbers-vins ).
// The plate is typed once: the name on the other screens is 「呼び名（ナンバー）」.
// Two plates are the same when their letters and digits are.
const plateKey=p=>plain(p).replace(/[\p{P}\p{S}ー]/gu,'');
// A plate typed in the 呼び名 as well is taken out of it, however it is spaced or cased.
const withPlate=(n,p)=>{const key=[...plateKey(p)].map(c=>c.replace(/[^\p{L}\p{N}]/u,'\\$&'));if(key.length<3)return n+'（'+p+'）';
 // Looked for in half width, taken out of what was typed: the rest stays as it is, its brackets too.
 const chars=[...n],half=chars.map(c=>c.normalize('NFKC')),m=new RegExp('(?<![A-Za-z0-9])'+key.join('[\\s\\p{P}\\p{S}ー]*')+'(?![A-Za-z0-9])','iu').exec(half.join(''));if(!m)return n+'（'+p+'）';
 let at=0;const rest=chars.filter((c,i)=>{const from=at;at+=half[i].length;return at<=m.index||from>=m.index+m[0].length;}).join('').replace(/[(（]\s*[)）]/g,' ').replace(/\s+/g,' ').trim();
 return rest?rest+'（'+p+'）':p;};
const FACTS={plate:'ナンバー',maker:'メーカー',model:'車種',from:'使い始めた日'};
function vehicleDialog(v,me,redraw){
 const name=input(v?carName(v):'',{placeholder:'例：3トン車'}),maker=input(v?.maker,{placeholder:'例：Toyota'}),model=input(v?.model,{placeholder:'例：HiAce'}),plate=input(v?.plate,{placeholder:'例：NP78QR'}),from=input(v?.from||TODAY,{type:'date'});
 if(v)name.disabled=true;
 const fl=field('呼び名',name,292,null,'予約一覧と経費には、「3トン車（NP78QR）」のように出ます。\n登録した後は変えられません。'),fp=field('ナンバー',plate,292),fm=field('メーカー',maker,292),fo=field('車種',model,292),ff=field('使い始めた日',from,292,null,'リースの時は、契約の開始日を入れます。');
 const id=v?field('車両ID',input(v.id,{disabled:true}),292):field('車両ID',input('',{disabled:true,placeholder:'自動'}),292);
 const pair=(...x)=>el('div',{class:'root-setting-row'},...x);
 roughDialog(v?'車両を編集':'新規登録',el('div',{class:'rough-form'},pair(fl,fp),pair(fm,fo),pair(ff,id)),{width:600,saveLabel:v?'保存':'登録',tip:v?'今は、ナンバーが'+v.plate+'の車両です。\n\n① ナンバーや車種など、変わった所を直します。\n② 「保存」を押します。\n\n一覧の最終更新日が、今日になります。\nナンバーを直すと、予約・経費・備品に出る車両の名前も変わります。\n\n呼び名は変えられません。':'今は、まだ一覧にない車両です。\n\n① 呼び名・ナンバー・車種を入れます。\n② 「登録」を押します。\n③ 車両のページが開いたら、項目ごとに「完了にする」を押し、次の期限を入れます。\n\n予約の割り当てと経費で、この車両を選べるようになります。\n登録（Rego）・強制保険（CTP）・定期点検の項目は、自動で入ります。',onSave(){
  const n=name.value.trim(),p=plate.value.normalize('NFKC').trim().toUpperCase(),label=v?'':withPlate(n,p);
  const bad=[[!n,fl,name,'呼び名を入れてください。'],[!plateKey(p),fp,plate,'ナンバーを入れてください。'],[plateKey(p)&&assets.vehicles.some(x=>x!==v&&(label&&x.label===label||plateKey(x.plate)===plateKey(p))),fp,plate,'同じナンバーの車両があります。'],[!model.value.trim(),fo,model,'車種を入れてください。']].filter(([b])=>b);
  [fl,fm,fo,fp].forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return WRONG;}
  const next={maker:maker.value.trim(),model:model.value.trim(),from:from.value},made=!v;
  if(v){const list=changesOf(v,{...next,plate:p},FACTS,(k,x)=>k==='from'?dayText(x):x);if(!list.length){toast('変更した内容はありません');return;}
   Object.assign(v,next,{upd:{at:TODAY+'T18:00',who:me,list}});if(v.plate!==p)renameVehicle(v,p);}
  else{v={id:nextId('V-'),label,...next,plate:p,items:['登録（Rego）','強制保険（CTP）','定期点検'].map(name=>({name,due:'',last:'',state:'todo'}))};assets.vehicles.push(v);CARS.push(v.label);}
  keepAssets();redraw(v);toast(made?'登録しました（'+v.id+'）':'車両を保存しました');}});
}
// Every booking and expense says a vehicle by its name today, on the screens that list and choose one. What is a record of its time stays: the
// lines of 経過, the papers made and the mails sent.
// assets.renames keeps every change of name in order, assets.renamed how many of them each set of samples has had, so a plate that went on
// to another vehicle is never mixed up. Run once the samples are read, after a new plate, and when 業者の設定 makes other samples.
const setsShown=()=>{const k=sampleKey();return [[k,b=>!b.series],...(vendorSetting('recurring')==='on'?[[k+'-series',b=>!!b.series]]:[])];};
// A booking, or a copy of one kept for 「元に戻す」, with the names a vehicle has now.
function renameIn(o,now){
 if(!o)return;
 if(o.car)o.car=now(o.car);if(o.pick?.car)o.pick={...o.pick,car:now(o.pick.car)};
 if(o.expenses?.some(x=>x.car))o.expenses=o.expenses.map(x=>x.car?{...x,car:now(x.car)}:x);
 if(o.pending){renameIn(o.pending.was,now);for(const [,was,after] of o.pending.others||[]){renameIn(was,now);renameIn(after,now);}}
}
function syncCars(){
 CARS.splice(0,CARS.length,...vehicleLabels());
 const all=assets.renames||[],done=assets.renamed||(assets.renamed={}),since=n=>car=>all.slice(n).reduce((c,[from,to])=>c===from?to:c,car);
 let changed=false;
 for(const [key,mine] of setsShown()){
  const n=done[key]||0;if(n>=all.length)continue;
  for(const b of sampleBookings().filter(mine))renameIn(b,since(n));
  done[key]=all.length;changed=true;
 }
 if((done.expenses||0)<all.length){renameCars(since(done.expenses||0));done.expenses=all.length;changed=true;}
 if(!changed)return;
 const b=sampleBookings()[0];if(b)setExpenses(b,b.expenses);// keeps the bookings in this tab
 keepAssets();
}
// 「呼び名（ナンバー）」 with the new plate. An 元に戻す still in the corner would bring the old name back, so it ends first.
function renameVehicle(v,plate){
 const was=v.label,to=was.endsWith('（'+v.plate+'）')?carName(v)+'（'+plate+'）':was.replace(v.plate,()=>plate);v.plate=plate;if(to===was)return;
 settleUndo();v.label=to;v.was=[...new Set([...(v.was||[]),was])];(assets.renames||(assets.renames=[])).push([was,to]);syncCars();
}
syncCars();
addEventListener('vendor-settings',syncCars);addEventListener('rough-sample-reset',syncCars);
// The bookings a vehicle still has to do, oldest first: the ones past their time and not finished too. The tab lists them and the deletion counts them.
const openJobs=v=>sampleBookings().filter(b=>b.car===v.label&&!['done','cancelled'].includes(b.status)).sort((a,b)=>(a.at||'9999').localeCompare(b.at||'9999'));
async function removeVehicle(v,done){
 const ahead=openJobs(v).length;if(ahead){toast('終わっていない予約に割り当てられています（'+ahead+'件）。予約一覧で車両を変えてから削除してください。');return;}
 const kept=supplies.list.filter(s=>s.place===v.id).length;
 if(!await askDelete(v.label,['この車両の登録・保険・点検もすべて消えます。',kept?'この車両の備品'+kept+'件は消えずに、「'+NO_PLACE+'」になります。':''],null,'車両'))return;
 if(v.was)(assets.formerVehicles||=[]).push({label:v.label,was:v.was});assets.vehicles=assets.vehicles.filter(x=>x!==v);CARS.splice(CARS.indexOf(v.label),1);done();keepAssets();toast('車両を削除しました');
}

// The fields of Fleetio's renewal reminder (type, due date), with the day it was done
// (https://help.fleetio.com/en_US/vehicle-renewal-reminders ). 完了 needs the next due date, so a line is never 完了 and past due.
// it: the line as it was. The period done now needs the day it was done, or the next date, put in: neither changed is a slip.
function dueProblems(it,next,fl,fd,last,due,dueName='次の期限'){
 const now={...next,base:TODAY},ok=next.state==='done'&&next.due>TODAY&&next.last&&next.last<=TODAY,again=ok&&it&&!itemDone(it)&&next.due===it.due&&!itemDone(now);
 return [[next.last>TODAY,fl,last,'今日までの日付にしてください。'],[next.state==='done'&&!next.last,fl,last,'点検・手続きをした日を入れてください。'],
  [next.state==='done'&&!next.due,fd,due,dueName+'を入れてください。'],[next.state==='done'&&next.due&&next.due<=TODAY,fd,due,'今日より後の日付にしてください。'],
  [again,fd,due,'次の期限を入れてください。'],[ok&&(!it||next.last===it.last)&&!(it&&itemDone(it)&&next.due===it.due)&&!itemDone(next)&&itemDone(now),fl,last,'今回、点検・手続きをした日を入れてください。']].filter(([b])=>b);
}
// Its next date is within the week: the notice is there at once, so it is said that it stays 未完了.
const soonAgain=it=>it.state==='done'&&!itemDone(it)?'次の期限まで1週間以内のため、「'+ITEM_STATES.todo+'」で知らせます。':'';
function tell(bad,fields){fields.forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));bad[0][2].focus();return WRONG;}
function itemDialog(v,it,me,redraw){
 const name=input(it?.name,{placeholder:'例：タイヤの交換'}),last=input(it?.last,{type:'date'}),due=input(it?.due,{type:'date'});
 const state=sw(el('select',{},Object.entries(ITEM_STATES).map(([k,l])=>el('option',{value:k},l))));state.value=it&&itemDone(it)?'done':'todo';
 const fn=field('項目',name,292),fs=field('完了・未完了',state,292,null,'・未完了：今回の分が、まだ済んでいない時\n・完了：今回の分を済ませて、次の期限を入れた時\n\n次の期限が近づくと、自動で「未完了」に戻ります。'),fl=field('点検・手続きをした日',last,292),fd=field('期限',due,292);
 roughDialog(it?'登録・保険・点検を編集':'新規登録',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fn,fs),el('div',{class:'root-setting-row'},fl,fd)),
  {width:600,saveLabel:it?'保存':'登録',tip:it?(it.due?'今は、期限が'+dayText(it.due)+'の項目です。':'今は、期限が入っていない項目です。')+'\n\n① 間違っている所を直します。\n② 「保存」を押します。\n\n一覧の最終更新日が、今日になります。\n期限を直すと、知らせも新しい期限に合わせて出ます。\n\n点検や手続きを済ませた時は、車両のページの「完了にする」を押します。':'今は、この項目の期限を知らせていません。\n\n① 「項目」に、点検や保険の名前を入れます。\n② 「期限」を入れます。\n③ 「追加」を押します。\n\n車両のページに1行増え、期限が近づくと知らせます。',async onSave(){
  const next={name:name.value.trim(),last:last.value,due:due.value,state:state.value},
   same=next.name&&plain(next.name)!==plain(it?.name||'')&&v.items.some(x=>x!==it&&plain(x.name)===plain(next.name)),
   bad=[...(next.name?[]:[[true,fn,name,'項目を入れてください。']]),...(same?[[true,fn,name,'同じ名前の項目があります。']]:[]),...dueProblems(it,next,fl,fd,last,due,'期限')],
   renew=next.state==='done'&&(!it||!itemDone(it)||next.due!==it.due);
  if(bad.length)return tell(bad,[fn,fl,fd]);
  // A line that went back to 未完了 by itself is not a change of anybody's.
  if(it&&next.state==='todo'&&!itemDone(it))next.state=it.state;
  if(it?.due&&!next.due&&!await confirmPopup('登録・保険・点検を編集',NO_DUE,{go:true}))return false;
  let changed=true;if(it)changed=write(it,next,me,renew);else{it={};write(it,next,me,renew);v.items.push(it);redraw();keepAssets();toast('登録しました'+(soonAgain(it)&&'。'+soonAgain(it)));return;}
  if(changed){redraw();keepAssets();}toast(changed?'項目を保存しました'+(soonAgain(it)&&'。'+soonAgain(it)):'変更した内容はありません');}});
}
// 完了にする: Fleetio's way to finish a renewal that comes again, the next due date put in.
function finishDialog(v,it,me,redraw){
 const last=input(TODAY,{type:'date'}),due=input('',{type:'date'}),fl=field('点検・手続きをした日',last,292),fd=field('次の期限',due,292);
 roughDialog('項目を完了にする',el('div',{class:'rough-form'},el('p',{class:'rough-paper-what'},el('b',{text:it.name}),el('span',{text:carName(v)+'　期限 '+dayText(it.due)})),el('div',{class:'root-setting-row'},fl,fd)),{width:600,saveLabel:'完了',
  tip:(it.due?'今は、期限が'+dayText(it.due)+'の、未完了の項目です。':'今は、期限が入っていない、未完了の項目です。')+'\n\n① 「点検・手続きをした日」を確かめます。\n② 「次の期限」に、新しい証書や点検の記録にある日付を入れます。\n③ 「完了」を押します。\n\n「完了」に変わり、期限の知らせが消えます。\n次の期限が近づくと、また知らせます。\n次の期限まで1か月ほどの時は、1週間前に知らせます。\n\n次の期限がない項目は、「…」の「削除」で消します。',onSave(){
  const next={name:it.name,last:last.value,due:due.value,state:'done'},bad=dueProblems(it,next,fl,fd,last,due);if(bad.length)return tell(bad,[fl,fd]);
  write(it,next,me,true);redraw();keepAssets();toast(soonAgain(it)?it.name+'の期限を'+dayText(it.due)+'にしました。'+soonAgain(it):it.name+'を完了にしました');}});
}
async function removeItem(v,it,redraw){if(!await askDelete(carName(v)+'：'+it.name,'',null,'登録・保険・点検'))return;v.items=v.items.filter(x=>x!==it);redraw();keepAssets();toast('項目を削除しました');}
const itemActs=(v,it,me,redraw)=>[{text:'編集',fn:()=>itemDialog(v,it,me,redraw)},{text:'削除',fn:()=>removeItem(v,it,redraw)}];

// 最終更新日 of a line: the later of the item's own change and the vehicle's (ナンバー・車種など), each day's changes on it.
function updCell(v,it){
 const all=[v.upd,it.upd].filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at));if(!all.length)return '—';
 const day=all[0].at.slice(0,10);return withTip(dateCell(day),all.filter(u=>u.at.startsWith(day)).map(changeLines).join('\n\n'));
}

const listOf=role=>routeHash(role,'/licenses/',new URLSearchParams({rough:'1',tab:'vehicles'}));
const pageOf=(role,v)=>routeHash(role,'/licenses/',new URLSearchParams({rough:'1',tab:'vehicles',id:v.id}));

// One vehicle's page (2026-12-25 本人「100% 見づらい」of the window before). Who opens it: the office, from a notice of a due date, and the driver
// before going out. What is seen first: whether something is past due, and which. What is done next: 完了にする, with the next due date.
// Made on Fleetio's page of one vehicle: its name and state on top, its fields in a card on the left, what is open on the right with the
// button that settles it (https://help.fleetio.com/en_US/vehicle-overview ).
function vehiclePage(v,me,role){
 const admin=role==='company_admin';let tab='due';
 const node=el('section',{class:'bookings-content rough-tool rough-vehicle'}),onChange=()=>{if(assets.vehicles.includes(v))paint();};
 const go=(path,q)=>{location.hash=routeHash(role,path,new URLSearchParams({rough:'1',...q}));};
 const addExpense=()=>go('/expenses/',{car:v.label,apply:'1'});
 function paint(){
  const line=(k,x)=>[el('dt',{text:k}),el('dd',{},x||'—')],items=[...v.items].sort((a,b)=>dueOrder(a.due).localeCompare(dueOrder(b.due)));
  // The one state of the vehicle: its nearest due date that is not settled.
  const open=items.find(it=>!itemDone(it)&&it.due);
  // 担当スタッフ sees only the bookings they go to, as on every screen.
  const coming=openJobs(v).filter(b=>opensBookings(role)||staffOpens(b,me));
  const head=(...cols)=>el('thead',{},el('tr',{},cols.map(([t,c=''])=>el('th',{scope:'col',class:c,text:t}))));
  const due=()=>el('table',{class:'booking-table rough-vehicle-due'},head(['期限','c-day'],['項目'],['点検・手続きをした日','c-last'],['完了・未完了','c-done'],['状態','c-state is-center'],...(admin?[MORE_HEAD]:[])),
   el('tbody',{},items.map(it=>el('tr',{},el('td',{class:'is-date'},dateCell(it.due)),el('td',{},clipText(it.name)),el('td',{class:'is-date'},dateCell(it.last)),
     el('td',{},admin&&!itemDone(it)?button('完了にする',()=>finishDialog(v,it,me,paint),{class:'rough-side rough-vehicle-finish','aria-label':it.name+'を完了にする'}):itemState(it)),el('td',{class:'is-center'},dueNode(it.due)),admin?moreCell(it.name,itemActs(v,it,me,paint)):null)),
    items.length?null:el('tr',{},el('td',{colspan:6,class:'empty',text:'登録・保険・点検はありません。'}))));
  const jobs=()=>el('table',{class:'booking-table rough-vehicle-jobs'},head(['予約日時','c-when'],['受付番号','c-no'],['氏名','c-name'],['サービス内容']),
   el('tbody',{},coming.map(b=>el('tr',{...rowPress(()=>{location.hash=workHref(role,b.no);})},el('td',{class:'is-date'},b.at?whenCell(b.at):STATE.noDate),el('td',{},el('a',{href:workHref(role,b.no),text:b.no})),el('td',{},clipText(b.name)),el('td',{},clipText(b.service)))),
    coming.length?null:el('tr',{},el('td',{colspan:4,class:'empty',text:'予約はありません。'}))));
  const seg=[['due','期限',items.length],['jobs','予約',coming.length]].map(([k,t,n])=>button(t+'（'+n+'）',()=>{tab=k;paint();},{role:'tab','aria-selected':String(k===tab),class:k===tab?'active':''}));
  node.replaceChildren(
   el('div',{class:'rough-frame-row rough-vehicle-row'},el('h2',{text:carName(v)}),open?dueNode(open.due):null,
    admin?moreButton(carName(v),[{text:'編集',fn:()=>vehicleDialog(v,me,paint)},{text:'削除',fn:()=>removeVehicle(v,()=>{location.hash=listOf(role);})}]):null),
   el('div',{class:'rough-vehicle-cols'},
    el('article',{class:'dashboard-card rough-vehicle-facts'},el('h3',{text:'車両の情報'}),el('dl',{class:'rough-paper-dl'},...line('ナンバー',v.plate),...line('メーカー',v.maker),...line('車種',v.model),...line('使い始めた日',dayText(v.from)),...line('車両ID',v.id),
     ...line('経費',el('a',{href:routeHash(role,'/expenses/',new URLSearchParams({rough:'1',car:v.label})),text:'詳細を表示','aria-label':'経費の詳細を表示'}))),
     // 管理者権限以上 has it in 新規登録 of the header, beside 登録・保険・点検.
     admin?null:button([icon('plus'),' 新規追加'],addExpense,{class:'rough-side'})),
    el('article',{class:'dashboard-card rough-vehicle-main'},el('nav',{class:'policy-tabs rough-tabs',role:'tablist','aria-label':'車両の内容'},seg),tab==='due'?due():jobs())));
 }
 paint();addEventListener('rough-assets',onChange);
 // 新規登録 stands in the page's header as on every screen, and asks what to add to this vehicle. The others register nothing here.
 const add=!admin?null:()=>openMenu('新規登録',[{text:'登録・保険・点検',fn:()=>itemDialog(v,null,me,paint)},{text:'経費',fn:addExpense}],document.querySelector('.page-header .add-booking'));
 return {title:'車両の整備',titleIcon:'truck',node,alone:true,headBack:button([icon('chevron-left'),el('span',{class:'rough-clip',text:'車両'})],()=>{location.hash=listOf(role);},{class:'rough-head-back'}),add,addLabel:'新規登録',mount(){scrollTo(0,0);const b=admin&&document.querySelector('.page-header .add-booking');if(b){b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');}},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

// The tab 車両 of 資格・車両 (rough-due-view.js): one row for each due item of each vehicle (登録・保険・点検), soonest first, as Fleetio's
// Vehicle Renewal Reminders list them. A row opens the vehicle's page.
export function roughVehiclesView(me='',role='company_admin',query=new URLSearchParams()){
 const asked=assets.vehicles.find(x=>x.id===query.get('id'));if(asked)return vehiclePage(asked,me,role);
 const admin=role==='company_admin';
 const node=el('section',{class:'bookings-content rough-tool rough-vehicles is-cards'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),sum=el('div',{class:'dashboard-kpis rough-docs-sum'});
 const view={q:'',due:'',car:''};let onScreen=[];
 const search=el('input',{type:'search',placeholder:'車両・項目・ナンバー・車種で検索','aria-label':'車両を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const carSel=el('span'),dueSel=el('span');
 const setDue=v=>{view.due=v;paint();},open=v=>{location.hash=pageOf(role,v);};
 function paint(){
  // The counts are of what the search and 車両 leave, as on 備品.
  const rows=assets.vehicles.flatMap(v=>v.items.map(it=>({v,it}))).filter(({v,it})=>(!view.car||v.id===view.car)&&(!view.q||[v.id,v.label,v.maker,v.model,v.plate,it.name].join(' ').toLowerCase().includes(view.q)));
  dueSum(sum,rows.map(r=>r.it.due),view.due,setDue);
  carSel.replaceChildren(select('車両',[{value:'',label:'すべての車両'},...assets.vehicles.map(v=>({value:v.id,label:v.label}))],view.car,x=>{view.car=x;paint();}));
  dueSel.replaceChildren(select('状態',DUE_CHOICES,view.due,setDue));
  const shownRows=rows.filter(({it})=>dueIn(dueState(it.due).key,view.due))
   .sort((a,b)=>dueOrder(a.it.due).localeCompare(dueOrder(b.it.due))||a.v.id.localeCompare(b.v.id));
  onScreen=shownRows;
  tbody.replaceChildren(...shownRows.map(({v,it})=>el('tr',{...rowPress(()=>open(v))},
   el('td',{class:'is-date'},dateCell(it.due)),
   el('td',{},pressText(clipText(carName(v),'rough-link-text rough-docs-name'),()=>open(v))),
   el('td',{},clipText(it.name)),el('td',{class:'is-date',...TAKE,text:v.plate}),el('td',{class:'is-date'},updCell(v,it)),el('td',{text:itemState(it)}),el('td',{class:'is-center'},dueNode(it.due)),
   admin?moreCell(carName(v)+'の'+it.name,itemActs(v,it,me,paint)):null)));
  if(!shownRows.length)tbody.append(el('tr',{},el('td',{colspan:COLS.length,class:'empty',text:'この条件の登録・保険・点検はありません。'})));
  count.textContent='全'+shownRows.length+'件（'+new Set(shownRows.map(r=>r.v.id)).size+'台）';
 }
 const COLS=[['期限','c-due'],['車両','c-car'],['項目',''],['ナンバー','c-plate'],['最終更新日','c-due'],['完了・未完了','c-done'],['状態','c-state is-center'],...(admin?[MORE_HEAD]:[])];
 node.append(el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),carSel,dueSel),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-due-table rough-veh-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'車両の整備',titleIcon:'truck',node,headerCsv:admin?vehicleCsvButton(()=>onScreen,{plateKey,withPlate}):null,add:admin?()=>vehicleDialog(null,me,v=>open(v)):null,addLabel:'新規登録',mount(){},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

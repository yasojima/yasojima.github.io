import {dateBox} from './rough-date.js';
import {el,button,icon,select} from './elements.js';
import {sw} from './rough-switch.js';
import {countCards} from './rough-cards.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup,gstIncluded,gstPaidSelect,GST_PAID_TIP,companyDay,companyNoon} from './rough-settings-view.js';
import {sampleBookings,expensesOf,money,NOW,bookingHref,TEAMS,CARS} from './rough-bookings-view.js';
import {soloStaff,idOf,nameOf} from './rough-staff.js';
import {media,mediumName} from './rough-ads.js';
import {documentLink} from '../core/local-files.js';
import {routeHash} from '../core/router.js';
import {postMessage,dmId} from './rough-chat-store.js';
import {work,codeFor,codeLabel} from './rough-work-store.js';
import {roughOn} from './rough-mode.js';

// Rough of 経費. Two kinds of rows:
// - 予約の経費: entered on a booking (予約一覧 › 作業を終了) and gathered here; changed on the booking.
// - 事業の経費: applied for here (申請) and checked by 管理者権限以上: 確認待ち → 承認済み → 支払い済み,
//   or 修正依頼 with a reason → the applicant fixes it and sends it again (確認待ち).
// General staff see and change only their own 確認待ち・修正依頼. A one-person business has no
// approval: what it enters is simply recorded. Sample rows only, kept in this browser tab.
const STORE='sukimakun-preview-expenses-3';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
// A day picked ('YYYY-MM-DD') is kept as a moment on that company day, so the day is the same in every browser and in
// 集計レポート (companyDay).
const at=day=>companyNoon(day);
export const STATES={wait:['確認待ち','is-wait'],fix:['修正依頼','is-fix'],ok:['承認済み','is-ok'],paid:['支払い済み','is-paid']};
// The kinds and the approvers come from 設定 › 経費の種類と承認先.
export const KINDS=work.kinds;
const ROUTES=work.routes;
export const PAYS=['立替（現金）','立替（カード）','会社払い'];
const OWN=[
 {id:'e1',kind:'燃料（ガソリン代）',vendor:'Caltex Alexandria',code:'449',memo:'1トン車の給油',t:at('2026-12-04'),sum:186.4,by:'Marcus Bell',route:'責任者',pay:'立替（カード）',team:'Aチーム',car:CARS[1],state:'wait'},
 {id:'e2',receipt:'ultra-tune-redfern.pdf',kind:'車両の整備',vendor:'Ultra Tune Redfern',code:'473',memo:'2トン車のオイル交換',t:at('2026-12-02'),sum:139,by:'Alex Morgan',route:'経理部',pay:'会社払い',team:'',car:CARS[2],state:'ok'},
 {id:'e3',receipt:'google-ads-2026-12.pdf',kind:'広告',vendor:'Google',code:'400',memo:'Google広告（12月分）',t:at('2026-12-01'),sum:300,by:'Alex Morgan',route:'経理部',pay:'会社払い',team:'',car:'',ad:'google',state:'paid'},
 {id:'e4',receipt:'rent-2026-12.pdf',kind:'事務所の家賃',vendor:'Harbour Property Management',code:'469',memo:'12月分',t:at('2026-12-01'),sum:1450,by:'Jordan Rivera',route:'経理部',pay:'会社払い',team:'',car:'',state:'paid'},
 {id:'e5',kind:'燃料（ガソリン代）',vendor:'BP Chatswood',code:'449',memo:'軽トラの給油',t:at('2026-12-03'),sum:72.8,by:'Kevin Doyle',route:'責任者',pay:'立替（現金）',team:'',car:CARS[0],state:'fix',reason:'領収書の金額（$62.80）と合いません。金額を直すか、領収書を付け直してください。'},
 {id:'e6',receipt:'bunnings-2026-12-05.jpg',kind:'消耗品',vendor:'Bunnings Alexandria',code:'453',memo:'軍手と養生テープ',t:at('2026-12-05'),sum:58.5,by:'Priya Nair',route:'責任者',pay:'立替（現金）',team:'Bチーム',car:'',state:'wait'},
 {id:'e7',receipt:'facebook-ads-2026-12.pdf',kind:'広告',vendor:'Meta',code:'400',memo:'Facebook広告（12月分）',t:at('2026-12-03'),sum:150,by:'Alex Morgan',route:'経理部',pay:'会社払い',team:'',car:'',ad:'facebook',state:'paid'},
 {id:'e8',receipt:'flyer-print.pdf',kind:'広告',vendor:'Sydney Print Co.',code:'400',memo:'チラシの印刷と配布（2,000枚）',t:at('2026-12-02'),sum:220,by:'Alex Morgan',route:'経理部',pay:'会社払い',team:'',car:'',ad:'flyer',state:'paid'},
 {id:'e9',receipt:'google-ads-2026-11.pdf',kind:'広告',vendor:'Google',code:'400',memo:'Google広告（11月分）',t:at('2026-11-01'),sum:280,by:'Alex Morgan',route:'経理部',pay:'会社払い',team:'',car:'',ad:'google',state:'paid'},
 {id:'e10',receipt:'fuel-week4.jpg',kind:'燃料（ガソリン代）',vendor:'Caltex Alexandria',code:'449',memo:'軽トラ・1トン車の給油（11月第4週）',t:at('2026-11-27'),sum:172.8,by:'Marcus Bell',route:'責任者',pay:'立替（カード）',team:'Aチーム',car:CARS[1],state:'paid'},
];
const fresh=()=>({own:structuredClone(OWN),next:20});
const state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
// The person who applied is kept by staff ID, as 勤怠 is (rough-staff.js). Records kept by name are moved once.
if(roughOn()&&state.own.some(x=>x.by&&idOf(x.by)!==x.by)){for(const x of state.own)if(x.by)x.by=idOf(x.by);try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}}
// Records kept from before 仕入れ先・勘定科目 get them once: the sample's, or the kind's first code.
if(roughOn()&&state.own.some(x=>!('code' in x))){for(const x of state.own)if(!('code' in x)){const o=OWN.find(o=>o.id===x.id&&o.kind===x.kind);x.vendor=x.vendor??o?.vendor??'';x.code=o?o.code:codeFor(x.kind);}try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}}
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}dispatchEvent(new Event('rough-expenses'));};
// 「見本を最初に戻す」 (rough-sample-reset): the expenses start again (the staff are the samples again by then: rough-staff.js).
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}receipts.clear();
 Object.assign(state,fresh());for(const x of state.own)if(x.by)x.by=idOf(x.by);dispatchEvent(new Event('rough-expenses'));});
// Receipts are kept only while the page is open (an object URL of the chosen file).
const receipts=new Map();
const round2=n=>Math.round(n*100)/100;
// GST（消費税）, for a business that has applied for it: the GST inside an amount that includes it is 1/11, counted on
// whole cents and rounded to the cent (as on the documents in 設定). Reports count sales and purchases with this one rule.
export const gstIn=sum=>{const c=Math.round(Math.abs(sum)*100),g=Math.round(c*10/110)/100;return sum<0?-g:g;};
// An expense's GST: 0 when the vendor marked it as not including GST (gst:'none'); included is the default.
const gstOf=x=>x.gst==='none'?0:gstIn(x.sum);
// ATO: a purchase over $82.50 (GST included) needs a tax invoice before its GST can be claimed. A receipt attached here is it.
export const TAX_INVOICE_OVER=82.5;
const needsInvoice=x=>gstOf(x)>0&&x.sum>TAX_INVOICE_OVER&&!x.receipt;
// The reports' periods end where the business's day ends (会社情報のタイムゾーン), as 集計レポート counts the sales.
const dayOf=t=>companyDay(+new Date(t));
const partsOf=t=>{const [y,m,d]=dayOf(t).split('-').map(Number);return {y,m,d,w:new Date(Date.UTC(y,m-1,d)).getUTCDay()};};
const dateCell=t=>{const {m,d,w}=partsOf(t),n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':m+'/'+d},n(m),'/',n(d),'（'+WEEK[w]+'）');};
const dayText=t=>{const {y,m,d}=partsOf(t);return y+'年'+m+'月'+d+'日';};
const isAdmin=role=>role==='company_admin';
const mine=(x,me)=>!!x.by&&x.by===idOf(me);
const byName=x=>nameOf(x.by);
const canEdit=(x,me,role)=>soloStaff()||isAdmin(role)||(mine(x,me)&&['wait','fix'].includes(x.state));
// An expense entered on a booking (予約一覧 › 作業終了) has no 仕入れ先・勘定科目 fields yet: it shows its own when it has
// them, and otherwise the first code of the kind its 品目 names.
const bookedTerms=x=>({vendor:x.vendor||'',code:x.code??codeFor(x.item)});
// Every expense as one row: from a booking (no = 受付番号) or the business's own (own = the row).
function rows(me,role){
 const own=state.own.filter(x=>soloStaff()||isAdmin(role)||mine(x,me)).map(x=>({...x,own:x}));
 const booked=isAdmin(role)||soloStaff()?sampleBookings().flatMap(b=>expensesOf(b).map(x=>({...x,...bookedTerms(x),kind:x.item,no:b.no,who:b.staff||'',team:b.staff&&TEAMS[b.staff]?b.staff:'',car:b.car||'',state:'booked'}))):[];
 return [...booked,...own].sort((a,b)=>b.t-a.t);
}
// For the dashboard and the menu: what needs this person's action.
export function expenseAlerts(me,role){
 if(soloStaff())return [];
 if(isAdmin(role))return state.own.filter(x=>x.state==='wait').map(x=>({id:x.id,by:byName(x),kind:'経費の確認',text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）',t:x.changed||x.t}));
 return state.own.filter(x=>mine(x,me)&&x.state==='fix').map(x=>({id:x.id,by:byName(x),kind:'経費の修正',text:x.kind+'（'+money(x.sum)+'）：'+x.reason,t:x.changed||x.t}));
}
// For 社内チャット: the expense's card, who may see it, and the way to ask about it there.
// For the other screens (社内チャット・ダッシュボード), which keep people by name: a copy with the applicant's name.
export const expenseById=id=>{const x=state.own.find(x=>x.id===id);return x&&{...x,by:byName(x),byId:x.by};};
export const canSeeExpense=(x,me,role)=>soloStaff()||isAdmin(role)||mine({...x,by:x.byId??idOf(x.by)},me);
export const expenseState=x=>stateNode(x);
export function openExpense(id,me,role){const x=state.own.find(x=>x.id===id);if(x)detailDialog(x,me,role,()=>{});}
// A draft made by スキマくんAI: the 申請 window opens filled in, and the person checks and sends it.
// onSaved(expense): called once it is saved, so the assistant can show the saved expense's card.
export function openExpenseDraft(draft,me,onSaved){applyDialog(null,me,()=>{},{preset:{draft},onSaved});}
// What keeps an expense from being saved, as [field, message] in the order of the window; empty when
// it can be saved. The 申請 window and スキマくんAI's checker both use this (one place for the rules).
// kind 'other' is 自分で入力, with its name in other. one: one person's business (no 承認先).
export const expenseProblems=({kind='',other='',ad='',day='',sum=0,route=''},one=soloStaff())=>[
 !kind&&['kind','種類を選んでください。'],
 kind==='other'&&!String(other).trim()&&['other','種類の名前を入れてください。'],
 kind==='広告'&&!ad&&['ad','広告の媒体を選んでください。'],
 !day&&['day','支払日を入れてください。'],
 !(Number(sum)>0)&&['sum','金額を入れてください。'],
 !one&&!route&&['route','承認先を選んでください。'],
].filter(Boolean);
// The manager asks the applicant directly; the applicant asks in 事務.
export function askHref(x,me,role){
 const by=x.byId??x.by,room=isAdmin(role)&&!mine({...x,by},me)?dmId(me,by):'office';
 return routeHash(role,'/chat/',new URLSearchParams({rough:'1',room,ref:'expense:'+x.id}));
}
export const expenseHref=id=>'#/expenses/?rough=1&id='+encodeURIComponent(id);
// All expenses between two dates ('YYYY-MM-DD', inclusive): the booking's and the business's own
// (not those sent back to fix), as {kind,sum}. expenseTotal and expenseByKind both count this list.
// Each also says its GST and whether a tax invoice is missing (for the GST report).
function counted(from,to){
 const one=(x,more)=>({vendor:x.vendor||'',code:x.code||'',...more,t:x.t,sum:x.sum,memo:x.memo||'',gst:gstOf(x),noInvoice:needsInvoice(x),changed:x.changed||0});
 const own=state.own.filter(x=>x.state!=='fix'&&dayOf(x.t)>=from&&dayOf(x.t)<=to).map(x=>one(x,{kind:x.kind,id:x.id,by:x.by}));
 // An expense entered on a booking (予約の経費) has the same GST choice and receipt as one entered here.
 const booked=sampleBookings().flatMap(b=>expensesOf(b).map(x=>[b,x])).filter(([,x])=>dayOf(x.t)>=from&&dayOf(x.t)<=to).map(([b,x])=>one(x,{kind:x.item,no:b.no,id:x.id,...bookedTerms(x)}));
 return [...own,...booked];
}
// 仕入れのGST: every expense between two dates ('YYYY-MM-DD', inclusive) as
// {t,kind,vendor (仕入れ先),code (勘定科目),sum,memo,gst,noInvoice,id (the business's own) or no (受付番号)}, oldest first.
export function expenseGst(from,to){return counted(from,to).sort((a,b)=>a.t-b.t);}
export const expenseHrefOf=x=>x.no?bookingHref(x.no):expenseHref(x.id);
export function expenseTotal(from,to){return round2(counted(from,to).reduce((n,x)=>n+x.sum,0));}
// The same expenses by kind, largest first: [{kind,sum,n}]. Their sums add up to expenseTotal.
export function expenseByKind(from,to){
 const by=new Map();
 for(const x of counted(from,to)){const r=by.get(x.kind)||{kind:x.kind,sum:0,n:0};r.sum+=x.sum;r.n++;by.set(x.kind,r);}
 return [...by.values()].map(r=>({...r,sum:round2(r.sum)})).sort((a,b)=>b.sum-a.sum);
}
// Ad spend per medium between two dates ('YYYY-MM-DD', inclusive), from 経費 of 種類「広告」.
export function adSpend(from,to){
 const out={};
 for(const x of state.own)if(x.kind==='広告'&&x.ad&&x.state!=='fix'&&dayOf(x.t)>=from&&dayOf(x.t)<=to)out[x.ad]=round2((out[x.ad]||0)+x.sum);
 return out;
}

// The GST column: the GST inside the amount; red with ！ when the tax invoice it needs is missing.
function gstCell(r){
 const x=r.own||r,g=gstOf(x);
 if(needsInvoice(x))return el('td',{class:'is-num rough-exp-warn',title:'Tax invoiceがありません','aria-label':money(g)+'、Tax invoiceがありません',text:'！'+money(g)});
 return el('td',{class:'is-num',text:g?money(g):'—'});
}
function stateNode(x){if(x.state==='booked')return el('span',{class:'rough-bk-none',text:'予約の経費'});const [label,cls]=STATES[x.state];return el('span',{class:'rough-exp-state '+cls},el('i',{'aria-hidden':'true'}),label);}

// 仕入れ先 already entered, newest first: offered as the person types (Jobber offers the names entered before).
function vendors(){
 const all=[...state.own,...sampleBookings().flatMap(expensesOf)].filter(x=>x.vendor).sort((a,b)=>b.t-a.t);
 return [...new Set(all.map(x=>x.vendor.trim()))];
}
let lists=0;
// The 勘定科目 choice: なし and the codes of 設定; a code the expense kept after it left the list stays choosable.
function codeSelect(value){
 const s=el('select',{},el('option',{value:''},'なし'),work.codes.map(c=>el('option',{value:c.code},codeLabel(c.code))));
 if(value&&!work.codes.some(c=>c.code===value))s.append(el('option',{value},value));
 s.value=value||'';return s;
}
function applyDialog(x,me,redraw,{again=false,preset={},onSaved=null}={}){
 const kind=el('select',{},el('option',{value:''},'選んでください'),KINDS.map(k=>el('option',{value:k},k)),el('option',{value:'other'},'自分で入力'));
 const other=el('input',{type:'text',placeholder:'例：駐車料金'});
 const known=!x||KINDS.includes(x.kind);kind.value=x?(known?x.kind:'other'):'';other.value=x&&!known?x.kind:'';
 const ad=el('select',{},el('option',{value:''},'選んでください'),media().map(m=>el('option',{value:m.key},m.name)));ad.value=x?.ad||'';
 const day=el('input',{type:'date'}),sum=el('input',{type:'number',min:'0.01',step:'0.01'});day.value=dayOf(x?.t||NOW);sum.value=x?String(x.sum):'';
 const route=el('select',{},el('option',{value:''},'選んでください'),ROUTES.map(r=>el('option',{value:r},r)));route.value=x?.route||'';
 const pay=sw(el('select',{},PAYS.map(r=>el('option',{value:r},r))));pay.value=x?.pay||PAYS[0];
 const memo=el('textarea',{rows:'3',placeholder:'買ったもの・業務の目的など'});memo.value=x?.memo||'';
 const listId='rough-exp-vendors-'+(++lists),vendor=el('input',{type:'text',maxlength:'80',list:listId,autocomplete:'off',placeholder:'例：Bunnings Alexandria'});vendor.value=x?.vendor||'';
 const vendorList=el('datalist',{id:listId},vendors().map(v=>el('option',{value:v})));
 // The 勘定科目 follows the kind until the person picks one.
 const code=codeSelect(x?x.code:codeFor(preset.draft?.kind||''));let codePicked=!!x&&x.code!==codeFor(x.kind);code.addEventListener('change',()=>{codePicked=true;});
 const gst=gstIncluded()?gstPaidSelect(x?.gst):null;
 const team=el('select',{},el('option',{value:''},'なし'),Object.keys(TEAMS).map(t=>el('option',{value:t},t)));team.value=x?.team||'';
 const car=el('select',{},el('option',{value:''},'なし'),CARS.map(c=>el('option',{value:c},c)));car.value=x?.car||preset.car||'';
 const file=el('input',{type:'file',accept:'application/pdf,image/jpeg,image/png'}),had=x&&receipts.get(x.id);
 const fileNow=el('small',{class:'root-setting-help',text:had?'添付済み：'+had.name+'（選び直すと差し替えます）':x?.receipt?'添付済み：'+x.receipt+'（見本のため中身はありません）':''});
 const fVendor=field('仕入れ先',el('div',{},vendor,vendorList),292),fCode=field('勘定科目',code,292,null,'会計ソフト（Xero・MYOB）の勘定科目です。\n種類を選ぶと、設定の「経費の種類と承認先」で決めた勘定科目が入ります。\nこの経費だけ変えることもできます。'),fKind=field('種類',kind,292),fOther=field('種類の名前',other,292),fAd=field('広告の媒体',ad,292,null,'集計レポートの「広告の媒体」で、媒体ごとの広告費として数えます。'),fDay=field('支払日',day,292),fSum=field('金額（$）',sum,292),fRoute=field('承認先',route,292);
 const solo=soloStaff();
 const sync=()=>{fOther.hidden=kind.value!=='other';fAd.hidden=kind.value!=='広告';};kind.addEventListener('change',sync);sync();
 const follow=()=>{if(!codePicked)code.value=kind.value==='other'?'':codeFor(kind.value);};kind.addEventListener('change',follow);
 const reason=x?.state==='fix'?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null;
 const fGst=gst?field('GST',gst,292,null,GST_PAID_TIP):null;
 const body=el('div',{class:'rough-form'},reason,el('div',{class:'root-setting-row'},fKind,fCode),el('div',{class:'root-setting-row'},fOther,fAd),el('div',{class:'root-setting-row'},fDay,fSum),el('div',{class:'root-setting-row'},fVendor,fGst),
  el('div',{class:'root-setting-row'},field('支払方法',pay,292),solo?null:fRoute),field('用途・備考',memo,600),
  el('div',{class:'root-setting-row'},solo?null:field('チーム',team,292),field('車両',car,292)),field('領収書（PDF・JPEG・PNG）',el('div',{},file,fileNow),600));
 const aiNote=el('p',{class:'rough-ai-note',hidden:true,role:'note',text:'スキマくんAIの下書きです。内容を確かめてから'+(solo?'保存':'申請')+'してください。'});body.prepend(aiNote);
 const fillDraft=(g,say=true)=>{
  if(KINDS.includes(g.kind)){kind.value=g.kind;}else if(g.kind&&g.kind!=='その他'){kind.value='other';other.value=g.kind;}
  if(/^\d{4}-\d{2}-\d{2}$/.test(g.day||''))day.value=g.day;
  if(Number(g.sum)>0)sum.value=String(round2(Number(g.sum)));
  if(g.memo)memo.value=g.memo;
  if(CARS.includes(g.car))car.value=g.car;
  if(PAYS.includes(g.pay))pay.value=g.pay;
  if(g.vendor)vendor.value=String(g.vendor).trim().slice(0,80);
  if(!solo&&ROUTES.includes(g.route))route.value=g.route;
  sync();follow();aiNote.hidden=false;if(say)toast('AIの下書きを入れました');};
 if(preset.draft)fillDraft(preset.draft,false);
 roughDialog(again?'修正して再提出':x?'経費を編集':solo?'経費を追加':'経費を申請',body,{width:600,saveLabel:again?'再提出':x?'保存':solo?'追加':'申請',tip:solo?'予約に付かない事業の経費（燃料・家賃・広告など）を入れます。\n予約ごとの経費は、予約一覧のその予約の「作業終了」で入れると、ここにも出ます。':'申請すると「確認待ち」になり、承認先の人が確認します。\n予約ごとの経費は、予約一覧のその予約の「作業終了」で入れると、ここにも出ます。',onSave(){
  [fKind,fOther,fAd,fDay,fSum,fRoute].forEach(f=>f.setError(''));const v=Number(sum.value);
  const where={kind:[fKind,kind],other:[fOther,other],ad:[fAd,ad],day:[fDay,day],sum:[fSum,sum],route:[fRoute,route]};
  const bad=expenseProblems({kind:kind.value,other:other.value,ad:ad.value,day:day.value,sum:v,route:route.value},solo);
  bad.forEach(([k,m])=>where[k][0].setError(m));if(bad.length){where[bad[0][0]][1].focus();return '入力を確認してください。';}
  const next={kind:kind.value==='other'?other.value.trim():kind.value,vendor:vendor.value.trim(),code:code.value,ad:kind.value==='広告'?ad.value:'',t:at(day.value),sum:round2(v),gst:gst?gst.value:x?.gst||'',route:solo?'':route.value,pay:pay.value,memo:memo.value.trim(),team:solo?'':team.value,car:car.value,changed:NOW};
  const f=file.files[0];
  const isNew=!x;
  if(x){Object.assign(x,next);if(x.state==='fix'){x.state='wait';delete x.reason;}}
  else{x={id:'e'+state.next++,by:idOf(me),state:solo?'ok':'wait',...next};state.own.push(x);}
  if(f){const old=receipts.get(x.id);if(old)URL.revokeObjectURL(old.url);receipts.set(x.id,{name:f.name,url:URL.createObjectURL(f),type:f.type});x.receipt=f.name;}
  keep();redraw();toast(again?'再提出しました（確認待ち）':!solo&&isNew?'申請しました（確認待ち）':isNew?'経費を追加しました':'経費を保存しました');onSaved?.(x);}});
}

function fixDialog(x,me,redraw){
 const reason=el('textarea',{rows:'4',placeholder:'例：領収書の金額と合いません。'}),f=field('理由',reason,600);
 roughDialog('修正を依頼',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）'}),f),{width:600,quietOnTop:true,saveLabel:'依頼',tip:'申請した人との社内チャットに、理由とこの経費のカードが届きます。\n直して再提出されると、また「確認待ち」になります。',onSave(){
  f.setError('');if(!reason.value.trim()){f.setError('理由を入れてください。');reason.focus();return '入力を確認してください。';}
  x.state='fix';x.reason=reason.value.trim();x.changed=NOW;keep();
  // @ goes to the person by number (to), as 社内チャット does: not by the name in the words.
  postMessage(!mine(x,me)?dmId(me,x.by):'office',me,(!mine(x,me)?'@'+byName(x)+' ':'')+'経費の修正をお願いします。\n'+x.reason,{type:'expense',id:x.id},!mine(x,me)?{to:[x.by]}:{});document.querySelectorAll('dialog.rough-exp-detail').forEach(d=>d.close());redraw();toast(byName(x)+'さんに修正を依頼しました');}});
}

function detailDialog(x,me,role,redraw){
 const r=receipts.get(x.id),admin=isAdmin(role)&&!soloStaff();
 const line=(k,v)=>[el('dt',{text:k}),el('dd',{},v||'—')];
 const body=el('div',{class:'rough-form'},x.state==='fix'?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null,
  el('dl',{class:'rough-exp-dl'},...(soloStaff()?[]:line('対応状況',stateNode(x))),...line('種類',x.kind+(x.ad?'（'+mediumName(x.ad)+'）':'')),...line('支払日',dayText(x.t)),...line('金額',money(x.sum)+(gstIncluded()?(gstOf(x)?'（うちGST '+money(gstOf(x))+'）':'（GSTなし）'):'')),...line('仕入れ先',x.vendor),...line('勘定科目',codeLabel(x.code)),
   ...(soloStaff()?[]:line('申請者',byName(x))),...(soloStaff()?[]:line('承認先',x.route)),...line('支払方法',x.pay),...line('用途・備考',x.memo),...(soloStaff()?[]:line('チーム',x.team)),...line('車両',x.car),
   ...line('領収書',r?documentLink(el('a',{target:'_blank',rel:'noopener',text:r.name}),r.url):x.receipt?x.receipt+'（見本のため開けません）':gstIncluded()&&needsInvoice(x)?el('span',{class:'rough-exp-warn',text:'！ Tax invoiceがありません（$82.50を超える経費）'}):'')));
 const again=x.state==='fix'&&mine(x,me),left=[];
 if(canEdit(x,me,role)&&!again)left.push(button('編集',()=>{d.close();applyDialog(x,me,redraw);},{class:'rough-side'}));
 if(admin&&x.state==='wait')left.push(button('修正を依頼',()=>fixDialog(x,me,redraw),{class:'rough-side'}));
 if(!soloStaff()&&((admin&&x.state==='wait')||(mine(x,me)&&x.state==='fix')))left.push(button('チャットで相談',()=>{d.close();location.hash=askHref(x,me,role);},{class:'rough-side'}));
 const d=roughDialog('経費の明細',body,{width:600,left:left.length?left:null});
 d.classList.add('rough-exp-detail');
 const foot=d.querySelector('footer'),act=(label,cls,run)=>foot.append(button(label,run,{class:cls}));
 if(again)act('修正して再提出','primary',()=>{d.close();applyDialog(x,me,redraw,{again});});
 if(admin&&x.state==='wait')act('承認','primary',()=>{x.state='ok';keep();d.close();redraw();toast(byName(x)+'さんの経費を承認しました');});
 if(admin&&x.state==='ok')act('支払い済みにする','primary',async()=>{if(!await confirmPopup('支払い済みにする',[byName(x)+'：'+money(x.sum)+'（'+x.pay+'）'],{tip:'立替の分を本人に払った時や、会社が支払った時に押します。\nスキマくんはお金を動かしません。',go:true}))return;x.state='paid';keep();d.close();redraw();toast('支払い済みにしました');});
}

// The expense report (Jobber's Expenses report) as a CSV for the accounting program: one row per expense in the period
// and filters shown, the same columns in every business so an import set up once keeps working. Dates as DD/MM/YYYY
// and plain amounts, as the GST CSV of 集計レポート.
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
const ddmmyyyy=t=>{const {y,m,d}=partsOf(t);return pad(d)+'/'+pad(m)+'/'+y;};
function expenseCsv(list,from,to){
 const lines=[['日付（Date）','スタッフ（Staff）','種類（Item）','勘定科目（Account code）','仕入れ先（Supplier）','金額（Amount）','GST（Tax amount）','受付番号（Job #）','状態（Status）'],
  ...[...list].sort((a,b)=>a.t-b.t).map(r=>{const x=r.own||r;return [ddmmyyyy(r.t),r.own?byName(r):r.who?nameOf(r.who):'',r.kind,x.code||'',x.vendor||'',r.sum.toFixed(2),gstOf(x).toFixed(2),r.no||'',
   r.no?'予約の経費':soloStaff()?'記録済み':STATES[r.state][0]];})];
 const blob=new Blob(['\ufeff'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
 return documentLink(el('a',{class:'rough-side rough-rep-csv','aria-label':'CSVを出力',title:'CSVを出力',download:'経費_'+from+'_'+to+'.csv'},icon('file-csv'),' CSV'),URL.createObjectURL(blob));
}

export function roughExpensesView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-expenses is-cards'});
 const {y,m}=partsOf(NOW),first=y+'-'+pad(m)+'-01',last=y+'-'+pad(m)+'-'+pad(new Date(Date.UTC(y,m,0)).getUTCDate());
 const view={from:first,to:last,kind:'',team:'',car:CARS.includes(query.get('car'))?query.get('car'):'',state:''};
 const kpis=el('div',{class:'dashboard-kpis rough-exp-kpis'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),split=el('div',{class:'rough-exp-split'});
 const withGst=gstIncluded();
 const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to});
 from.addEventListener('change',()=>{view.from=from.value;paint();});to.addEventListener('change',()=>{view.to=to.value;paint();});
 const stateSel=select('対応状況',[{value:'',label:'すべての対応状況'},...Object.entries(STATES).map(([value,[label]])=>({value,label}))],'',v=>{view.state=v;paint();});
 const filters=el('div',{class:'filters rough-exp-filters',role:'search','aria-label':'経費を絞り込む'},el('span',{class:'rough-exp-period'},dateBox(from),'〜',dateBox(to)),
  select('区分',[{value:'',label:'すべての経費'},{value:'booking',label:'予約の経費'},{value:'own',label:'事業の経費'}],'',v=>{view.kind=v;paint();}),
  soloStaff()?null:select('チーム',[{value:'',label:'すべてのチーム'},...Object.keys(TEAMS).map(t=>({value:t,label:t})),{value:'-',label:'チームなし'}],'',v=>{view.team=v;paint();}),
  select('車両',[{value:'',label:'すべての車両'},...CARS.map(c=>({value:c,label:c})),{value:'-',label:'車両なし'}],view.car,v=>{view.car=v;paint();}),
  soloStaff()?null:stateSel);
 const noInvoice=r=>withGst&&needsInvoice(r.own||r);
 const match=(v,x)=>!v||(v==='-'?!x:x===v);
 const csvSlot=el('span',{class:'rough-exp-csvslot'});filters.append(csvSlot);
 function paint(){
  const all=rows(me,role).filter(r=>dayOf(r.t)>=view.from&&dayOf(r.t)<=view.to);
  const shown=all.filter(r=>(!view.kind||(view.kind==='own'?!!r.own:!!r.no))&&match(view.team,r.team)&&match(view.car,r.car)&&(!view.state||(view.state==='noinvoice'?noInvoice(r):r.state===view.state)));
  const total=list=>money(round2(list.reduce((n,r)=>n+r.sum,0)));
  // 確認待ち (the person's own: 修正依頼) and the missing Tax invoices are cards that narrow the list, so nothing above the table
  // comes and goes.
  const admin=isAdmin(role),press=v=>()=>{view.state=view.state===v?'':v;stateSel.value=STATES[view.state]?view.state:'';paint();};
  const stateCard=(key,label)=>{const n=all.filter(r=>r.state===key&&(admin||r.own&&mine(r.own,me))).length;return {label,value:n+'件',hot:n>0,on:view.state===key,press:press(key)};};
  const missing=all.filter(noInvoice).length;
  countCards(kpis,[{label:'期間の経費',value:total(shown)},{label:'予約の経費',value:total(shown.filter(r=>r.no))},{label:'事業の経費',value:total(shown.filter(r=>r.own))},
   ...(soloStaff()?[]:[stateCard('wait','確認待ち'),...(admin?[]:[stateCard('fix','修正依頼')])]),
   ...(withGst?[{label:'領収書の付け忘れ',value:missing+'件',hot:missing>0,on:view.state==='noinvoice',press:press('noinvoice'),title:'Tax invoice（領収書）のない、$82.50を超える経費'}]:[])]);
  const sum=(key,label)=>{const m=new Map();for(const r of shown){const k=r[key]||'なし';m.set(k,round2((m.get(k)||0)+r.sum));}
   return el('article',{class:'dashboard-card rough-exp-sum'},el('h3',{text:label}),el('table',{class:'booking-table'},el('tbody',{},[...m].sort((a,b)=>b[1]-a[1]).map(([k,v])=>el('tr',{},el('td',{},clipText(k)),el('td',{class:'is-num',text:money(v)}))))));};
  split.replaceChildren(...(soloStaff()?[sum('car','車両別')]:[sum('team','チーム別'),sum('car','車両別')]));
  tbody.replaceChildren(...shown.map(r=>el('tr',{},el('td',{},dateCell(r.t)),
   el('td',{},r.no?el('a',{href:bookingHref(r.no),text:r.no}):el('span',{class:'rough-bk-none',text:'—'})),
   el('td',{class:'is-num',text:money(r.sum)}),...(withGst?[gstCell(r)]:[]),el('td',{},clipText(r.kind)),...(soloStaff()?[]:[el('td',{},clipText(r.own?byName(r):'—')),el('td',{},stateNode(r))]),
   el('td',{class:'rough-exp-acts'},r.own?el('div',{class:'rough-actions'},
     button(icon('eye'),()=>detailDialog(r.own,me,role,paint),{class:'rough-icon-button','aria-label':'明細を開く',title:'明細を開く'}),
     canEdit(r.own,me,role)?button(icon('trash'),async()=>{if(!await askDelete(r.own.kind+'（'+money(r.own.sum)+'）','',null,'経費'))return;state.own=state.own.filter(x=>x!==r.own);keep();paint();toast('経費を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'経費を削除',title:'経費を削除'}):null):null))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:heads.length,class:'empty',text:'この条件の経費はありません。'})));
  count.textContent='全'+shown.length+'件・合計 '+total(shown);
  const old=csvSlot.querySelector('a');if(old)URL.revokeObjectURL(old.href);csvSlot.replaceChildren(expenseCsv(shown,view.from,view.to));
 }
 const heads=[['支払日'],['受付番号'],['金額','is-num'],...(withGst?[['GST','is-num']]:[]),['種類'],...(soloStaff()?[]:[['申請者'],['対応状況']]),['']];
 node.append(filters,kpis,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-exp-table'+(soloStaff()?' is-solo':'')+(withGst?' has-gst':'')},
   el('thead',{},el('tr',{},heads.map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),tbody)),
  el('div',{class:'rough-bk-foot'},count),split);
 paint();
 const open=query.get('id'),x=open&&state.own.find(y=>y.id===open);if(x)queueMicrotask(()=>detailDialog(x,me,role,paint));
 if(query.get('apply')==='1')queueMicrotask(()=>applyDialog(null,me,paint,{preset:{car:view.car}}));
 const onChange=()=>paint();addEventListener('rough-expenses',onChange);
 return {title:'経費',titleIcon:'receipt',node,refresh:onChange,add:()=>applyDialog(null,me,paint),addLabel:soloStaff()?'経費を追加':'経費を申請',mount(){},dispose(){removeEventListener('rough-expenses',onChange);const a=csvSlot.querySelector('a');if(a)URL.revokeObjectURL(a.href);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

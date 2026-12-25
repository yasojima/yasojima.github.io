import {headInfo} from './rough-head.js';
import {rowPress,copyable,TAKE} from './rough-pick-text.js';
import {round2,gstIn,csvSum} from './rough-cents.js';
import {BELL} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {sw} from './rough-switch.js';
import {partSwitch} from './rough-part-switch.js';
import {periodHeading,stepButtons,markSteps} from './rough-topbar.js';
import {pickPeriod} from './rough-day-picker.js';
import {periodTitle} from './rough-period.js';
import {findButton,findCount,findDialog} from './rough-find.js';
import {openViewer,photoPage as sheetPhoto,pdfPage,samplePdf} from './rough-viewer.js';
import {photoToPdf,carNameNow} from './rough-assets.js';
import {MORE_HEAD,moreCell} from './rough-due-parts.js';
import {listPager} from './rough-pager.js';
import {sheet} from './rough-report-parts.js';
import {downloadCsv} from './rough-csv.js';
import {toast,roughDialog,saveFace,field,clipText,infoTip,askDelete,confirmPopup,fitPage,zoomHint,gstIncluded,gstPaidSelect,GST_PAID_TIP,companyDay,companyNoon} from './rough-settings-view.js';
import {sampleBookings,expensesOf,money,NOW,bookingHref,TEAMS,CARS,lendExpenses,setExpenses,newExpenseId,later,bookingDay} from './rough-bookings-view.js';
import {soloStaff,idOf,nameOf,STAFF} from './rough-staff.js';
import {countryRule} from './rough-country.js';
import {workHref,involves} from './rough-chores.js';
import {media,mediumName} from './rough-ads.js';
import {documentLink} from '../core/local-files.js';
import {routeHash} from '../core/router.js';
import {postMessage,dmId,TASK_TYPES,FILE_MAX,fileSize} from './rough-chat-store.js';
import {fileItem,pdfMark} from './rough-chat-taskform.js';
import {work,codeFor,codeLabel,takesCar,takesAd} from './rough-work-store.js';
import {roughOn} from './rough-mode.js';
import {sampleExpenses,slipOf,slipPhoto,slipPage,slipLines} from './rough-expenses-sample.js';

// 経費 (2026-12-24, the pictures the owner chose): what someone paid for the company (本人の立替え) is applied for and checked by
// 管理者権限以上: 確認待ち → 承認済み → 支払い済み, or 修正依頼 with a reason → fixed and sent again. What the company paid
// (会社の支払い) is only recorded, and so is every expense of a one-person business. An expense entered on a booking (予約一覧 ›
// 作業完了) is gathered here too, and changed on the booking. General staff see what they entered themselves only.
// Styles: rough-expenses.css, on the top row and the tables of 集計レポート (rough-report.css). Sample rows, kept in this tab.
const STORE='sukimakun-preview-expenses-3';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
// A day picked ('YYYY-MM-DD') is kept as a moment on that company day, so the day is the same in every browser and in
// 集計レポート (companyDay).
const at=day=>companyNoon(day);
export const STATES={wait:['確認待ち','is-wait'],fix:['修正依頼','is-fix'],ok:['承認済み','is-ok'],paid:['支払い済み','is-paid']};
// The kinds and the approvers come from 設定 › 経費の種類と承認先.
export const KINDS=work.kinds;
const ROUTES=work.routes;
export const PAYS=['本人の立替え','会社の支払い'];
const [ME,CO]=PAYS;
const byCompany=x=>x.pay===CO;
const fresh=()=>({own:sampleExpenses(),next:20});
const state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const store=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}};
// The person who entered it is kept by staff ID, as 勤怠 is (rough-staff.js), and the team follows the person.
const teamOfPerson=by=>Object.keys(TEAMS).find(t=>TEAMS[t].includes(nameOf(by)))||'';
// Records kept by an earlier version are read into today's words once: the person by ID, the 勘定科目, the two ways of paying
// (現金・カード and 会社払い before), and no approval on what the company paid.
function tidy(){
 let moved=false;
 for(const x of state.own){
  if(x.by&&idOf(x.by)!==x.by){x.by=idOf(x.by);moved=true;}
  for(const p of x.pays||[])if(idOf(p.by)!==p.by){p.by=idOf(p.by);moved=true;}
  if(!('code' in x)){x.vendor=x.vendor??'';x.code=codeFor(x.kind);moved=true;}
  if(x.kind==='燃料（ガソリン代）'&&!KINDS.includes(x.kind)&&KINDS.includes('燃料')){x.kind='燃料';moved=true;}
  if(!PAYS.includes(x.pay)){x.pay=/^会社/.test(x.pay||'')?CO:ME;if(byCompany(x)){x.state='';x.route='';delete x.reason;}moved=true;}
 }
 return moved;
}
if(roughOn()&&tidy())store();
// Which of the two each person added last, by staff ID: the next 「経費を追加」 opens on it. Kept on this device.
const LAST='sukimakun-preview-expenses-pay';
const lastPays=()=>{try{return JSON.parse(localStorage.getItem(LAST))||{};}catch{return {};}};
const lastPay=me=>{const p=lastPays()[idOf(me)];return PAYS.includes(p)?p:ME;};
const keepPay=(me,pay)=>{try{localStorage.setItem(LAST,JSON.stringify({...lastPays(),[idOf(me)]:pay}));}catch{/* 立替え next time */}};
const keep=()=>{store();dispatchEvent(new Event('rough-expenses'));};
// 「見本を最初に戻す」 (rough-sample-reset): the expenses start again (the staff are the samples again by then: rough-staff.js).
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);localStorage.removeItem(LAST);}catch{/* nothing kept */}for(const id of [...receipts.keys()])dropReceipt(id);
 Object.assign(state,fresh());tidy();dispatchEvent(new Event('rough-expenses'));});
// The receipts attached here, by the expense's id: {name, type, file, url (for a download), src, w, h (a photo's picture and
// size)}. Kept only while the page is open; an expense then still says the name (file: it was attached here, not the sample's).
const receipts=new Map();
const dropReceipt=id=>{const r=receipts.get(id);if(r)URL.revokeObjectURL(r.url);receipts.delete(id);};
// GST（消費税）, for a business that has applied for it: the GST inside an amount that includes it is 1/11, counted on
// whole cents and rounded to the cent (as on the documents in 設定). Reports count sales and purchases with this one rule.
export {gstIn};
// An expense's GST: 0 when the vendor marked it as not including GST (gst:'none') and in a business without GST; included is the default.
const gstOf=x=>x.gst==='none'||!gstIncluded()?0:gstIn(x.sum);
// ATO: a purchase over $82.50 (GST included) needs a tax invoice before its GST can be claimed. A receipt attached here is it.
export const TAX_INVOICE_OVER=82.5;
const needsInvoice=x=>gstOf(x)>0&&x.sum>TAX_INVOICE_OVER&&!x.receipt;
// The reports' periods end where the business's day ends (会社情報のタイムゾーン), as 集計レポート counts the sales.
const dayOf=t=>companyDay(+new Date(t));
const partsOf=t=>{const [y,m,d]=dayOf(t).split('-').map(Number);return {y,m,d,w:new Date(Date.UTC(y,m-1,d)).getUTCDay()};};
// year: the list runs over more than the period shown, so a day of another year says its year (in place of the weekday).
const dateCell=(t,year=false)=>{const {y,m,d,w}=partsOf(t),far=year&&y!==partsOf(NOW).y,n=v=>el('span',{class:'rough-bk-num',text:String(v)});return el('span',{class:'rough-bk-listwhen','aria-label':m+'/'+d},far?y+'/':null,n(m),'/',n(d),far?null:'（'+WEEK[w]+'）');};
// The year is written only when it is not this one.
const dayText=t=>{const {y,m,d,w}=partsOf(t);return (y===partsOf(NOW).y?'':y+'年')+m+'月'+d+'日（'+WEEK[w]+'）';};
const isAdmin=role=>role==='company_admin';
const mine=(x,me)=>!!x.by&&x.by===idOf(me);
const byName=x=>nameOf(x.by);
// What was paid back is changed only after 「支払い済みを取り消す」, by one person as by many. 会社の支払い has no approval, so whoever entered it may change it.
// What a one-person business enters as 本人の立替え is that person's own money: settled the day it was paid (self), so it never waits
// to be paid back when there are more people. While there is one, it is changed and deleted like any other.
const settled=x=>x.state==='paid'&&!!x.pays?.at(-1)?.self;
const shut=x=>x.state==='paid'&&!(soloStaff()&&settled(x));
const canEdit=(x,me,role)=>!shut(x)&&(soloStaff()||isAdmin(role)||mine(x,me)&&(byCompany(x)||['wait','fix'].includes(x.state)));
// Sent back to fix (修正依頼): it waits for its person and is not counted in the reports. A one-person business has no such step,
// so what was sent back when there were more people counts as the others.
const sentBack=x=>x.state==='fix'&&!soloStaff();
const counts=x=>!sentBack(x);
// An expense entered on a booking before it had 支払先・勘定科目 shows the first code of its kind.
const bookedTerms=x=>({vendor:x.vendor||'',code:x.code??codeFor(x.item)});
// What a person sees in the list: 管理者権限以上 all of it, the others what they entered (their 立替え and the company's payments).
const listed=(x,me,role)=>soloStaff()||isAdmin(role)||mine(x,me);
// Every expense as one row: entered here (own = the row; no when it names a booking) or on a booking (booked = its record).
export function rows(me,role){
 return [...bookedRows(),...state.own.map(x=>({...x,own:x}))].filter(x=>listed(x,me,role)).sort((a,b)=>b.t-a.t);
}
// An expense kept on a booking, as a row. One entered without 「支払った人」 is the company's payment. The team is that of who paid;
// one kept without a name has the booking's. Its vehicle is the booking's unless chosen.
const bookedRow=(b,x)=>({...x,...bookedTerms(x),booked:x,kind:x.item,pay:PAYS.includes(x.pay)?x.pay:CO,by:x.by||'',no:b.no,team:x.by?teamOfPerson(x.by):TEAMS[b.staff]?b.staff:'',car:x.car??b.car??'',state:x.state||''});
const bookedRows=()=>sampleBookings().flatMap(b=>expensesOf(b).map(x=>bookedRow(b,x)));
const everyOne=()=>[...state.own,...bookedRows()];
const recordOf=id=>everyOne().find(x=>x.id===id);
const bookingOf=no=>sampleBookings().find(b=>b.no===no);
// A step of the 申請 (承認・支払い済み・修正を依頼), kept where the expense is: here, or on its booking.
function put(x,more){
 Object.assign(x,more);if(x.booked){const b=bookingOf(x.no);setExpenses(b,expensesOf(b).map(y=>y.id===x.id?{...y,...more}:y));}
}
function passOn(x,more){put(x,more);keep();}
// 立替え paid back, one or many at once (as Zoho Expense's Record Reimbursement): a mark, no money is moved. Each expense keeps
// every payment and every undoing in pays ({on (the day), how, by, at, sum}; back: undone; self: settled, above), and none is rewritten.
const sumOf=list=>round2(list.reduce((n,x)=>n+x.sum,0));
// What the window showed, read again at the press: all of it is still in that state with the same sums and people, or nothing is done.
const shownOf=list=>list.map(x=>({id:x.id,sum:x.sum,by:x.by}));
// So a second press, or a change made meanwhile, never pays twice.
function still(shown,state){
 const now=shown.map(s=>recordOf(s.id));
 return new Set(shown.map(s=>s.id)).size===shown.length&&now.every((x,i)=>x&&!byCompany(x)&&x.state===state&&round2(x.sum)===round2(shown[i].sum)&&x.by===shown[i].by)?now:null;
}
function payBack(shown,me,{on=dayOf(NOW),how=''}={}){
 const list=still(shown,'ok');if(!list)return false;
 for(const x of list)put(x,{state:'paid',changed:NOW,pays:[...(x.pays||[]),{on,how,by:idOf(me),at:NOW,sum:round2(x.sum)}]});
 keep();return true;
}
function undoPay(shown,me){
 const list=still(shown,'paid');if(!list)return false;
 for(const x of list)put(x,{state:'ok',changed:NOW,pays:[...(x.pays||[]),{back:true,by:idOf(me),at:NOW,sum:round2(x.sum)}]});
 keep();return true;
}
const undone=x=>x.state==='ok'&&!!x.pays?.at(-1)?.back;
// 明細: when and how it was paid back, and who marked it.
const paidText=x=>{const p=x.state==='paid'&&x.pays?.at(-1);return p&&!p.back?dayText(at(p.on))+(p.how?'・'+p.how:'')+'（'+nameOf(p.by)+'）':'';};
// The chosen 立替え by person: {by, list, sum}, in the order of the names.
const byPerson=list=>[...new Set(list.map(x=>x.by))].map(by=>{const of=list.filter(x=>x.by===by);return {by,list:of,sum:sumOf(of)};}).sort((a,b)=>nameOf(a.by).localeCompare(nameOf(b.by)));
const saidOf=list=>new Set(list.map(x=>x.by)).size+'人の立替え（'+list.length+'件・'+money(sumOf(list))+'）';
const peopleTable=list=>el('div',{class:'rough-rx rough-exp-people'},sheet([['スタッフ'],['件数','is-num',76],['金額','is-num',124]],byPerson(list).map(p=>el('tr',{},el('td',{},clipText(nameOf(p.by))),el('td',{class:'is-num',text:p.list.length+'件'}),el('td',{class:'is-num is-strong',text:money(p.sum)}))),
 {foot:el('tr',{},el('td',{text:'合計'}),el('td',{class:'is-num',text:list.length+'件'}),el('td',{class:'is-num',text:money(sumOf(list))}))}));
const CHANGED='ほかの操作で、中身が変わりました。もう一度選んでください。';
function payDialog(list,me,done){
 const shown=shownOf(list),day=el('input',{type:'date'}),how=sw(listOf(['銀行振込','現金'].map(v=>[v,v]),'銀行振込'));day.value=dayOf(NOW);
 const f={day:field('払った日',day,172),how:field('払い方',how,172)};
 roughDialog('立替えを支払い済みにする',el('div',{class:'rough-form rough-exp-pay'},peopleTable(list),el('div',{class:'rough-exp-pair'},f.day,f.how)),{width:400,saveLabel:'確定',
  tip:'今は、承認済みで、まだ払っていない立替えです。\n\n① 先に、表の金額を1人ずつ渡すか、振り込みます。\n② 払った日と払い方を選びます。\n③ 「確定」を押します。\n\n全部が「支払い済み」に変わり、直す・消すことができなくなります。\n集計の金額は変わりません。\n\nスキマくんからお金は送られません。\n申請した人に、通知も届きません。\n\n間違えた時は、「支払い済み」を押し、選んで取り消せます。',onSave(){
   f.day.setError('');
   // Nobody is paid back before the money was spent: not before the newest 支払日 of the chosen.
   const last=shown.map(s=>dayOf(recordOf(s.id)?.t??0)).sort().at(-1);
   const wrong=!day.value?'払った日を入れてください。':day.value>dayOf(NOW)?'今日までの日を入れてください。':day.value<last?dayText(at(last))+'以降の日を入れてください。':'';if(wrong){f.day.setError(wrong);day.focus();return '入力を確認してください。';}
   if(!payBack(shown,me,{on:day.value,how:how.value}))return CHANGED;
   done();toast(saidOf(list)+'を支払い済みにしました');}});
}
async function unpayDialog(list,me,done){
 const shown=shownOf(list);
 if(!await confirmPopup('支払い済みを取り消す',[],{extra:peopleTable(list),tip:UNPAY_TIP}))return;
 if(!undoPay(shown,me))return toast(CHANGED);
 done();toast(saidOf(list)+'を承認済みに戻しました');
}
// For the dashboard and the menu: what needs this person's action.
export function expenseAlerts(me,role){
 if(soloStaff())return [];
 const check=isAdmin(role)?everyOne().filter(x=>x.state==='wait').map(x=>({id:x.id,by:byName(x),kind:BELL.expense,text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）',t:x.changed||x.t})):[];
 return [...check,...everyOne().filter(x=>mine(x,me)&&x.state==='fix').map(x=>({id:x.id,by:byName(x),kind:BELL.expenseFix,text:x.kind+'（'+money(x.sum)+'）：'+x.reason,t:x.changed||x.t}))];
}
// For 社内チャット: the expense's card, who may see it, and the way to ask about it there.
// For the other screens (社内チャット・ダッシュボード), which keep people by name: a copy with the applicant's name.
// A vehicle's new name (rough-vehicles-view.js). now: a vehicle's name today, by the name an expense has.
export function renameCars(now){let n=0;for(const x of state.own)if(x.car&&now(x.car)!==x.car){x.car=now(x.car);n++;}if(n)keep();}
export const expenseById=id=>{const x=recordOf(id);return x&&{...x,by:byName(x),byId:x.by};};
export const canSeeExpense=(x,me,role)=>soloStaff()||isAdmin(role)||mine({...x,by:x.byId??idOf(x.by)},me);
export const expenseState=x=>stateNode(x);
export function openExpense(id,me,role){const x=recordOf(id);if(x)detailDialog(x,me,role,()=>{});}
// A draft made by スキマくんAI: 「経費を追加」 opens filled in, and the person checks and sends it.
// onSaved(expense): called once it is saved, so the assistant can show the saved expense's card.
export function openExpenseDraft(draft,me,onSaved){expenseDialog(null,me,()=>{},{preset:{draft},onSaved});}
// What keeps an expense from being saved, as [field, message] in the order of the window; empty when
// it can be saved. The window and スキマくんAI's checker both use this (one place for the rules).
// kind 'other' is 自分で入力, with its name in other. no: the booking it is for, when one is written. A sum below 0 is money that
// came back (返品・返金), as Jobber takes it.
// 広告費を追加 (広告媒体): the same window, with the kind for ads and the medium chosen.
export function openAdSpend(ad,me){expenseDialog(null,me,()=>{},{preset:{ad,kind:work.kinds.find(takesAd)||''}});}
export const expenseProblems=({kind='',other='',ad='',day='',sum=0,no=''})=>[
 !day&&['day','支払日を入れてください。'],
 day>dayOf(NOW)&&['day','今日までの日を入れてください。'],
 !kind&&['kind','種類を選んでください。'],
 !Number(sum)&&['sum','金額を入れてください。'],
 no&&!sampleBookings().some(b=>b.no===no)&&['no','この受付番号の予約はありません。'],
 kind==='other'&&!String(other).trim()&&['other','種類の名前を入れてください。'],
 takesAd(kind==='other'?String(other).trim():kind)&&!ad&&['ad','広告媒体を選んでください。'],
].filter(Boolean);
// The booking's number as it is written on the screens: the digits alone will do (1029).
const bookingNo=v=>{const t=v.normalize('NFKC').trim().toUpperCase(),n=/^(?:R-?)?(\d{1,10})$/.exec(t);return n?'R-'+n[1].padStart(10,'0'):t;};
// The manager asks the applicant directly; the applicant asks in 事務.
export function askHref(x,me,role){
 const by=x.byId??x.by,room=isAdmin(role)&&!mine({...x,by},me)?dmId(me,by):'office';
 return routeHash(role,'/chat/',new URLSearchParams({rough:'1',room,ref:'expense:'+x.id}));
}
export const expenseHref=id=>'#/expenses/?rough=1&id='+encodeURIComponent(id);
// All expenses between two dates ('YYYY-MM-DD', inclusive): those entered on bookings and here
// (not those sent back to fix), as {kind,sum}. expenseTotal and expenseByKind both count this list.
// Each also says its GST and whether a tax invoice is missing (for the GST report).
function counted(from,to){
 const one=(x,more)=>({vendor:x.vendor||'',code:x.code||'',...more,t:x.t,sum:x.sum,memo:x.memo||'',gst:gstOf(x),noInvoice:needsInvoice(x),changed:x.changed||0});
 const own=state.own.filter(x=>counts(x)&&dayOf(x.t)>=from&&dayOf(x.t)<=to).map(x=>one(x,{kind:x.kind,id:x.id,by:x.by,own:true,no:x.no||''}));
 // An expense entered on a booking has the same GST choice and receipt as one entered here.
 const booked=bookedRows().filter(x=>counts(x)&&dayOf(x.t)>=from&&dayOf(x.t)<=to).map(x=>one(x,{kind:x.kind,no:x.no,id:x.id}));
 return [...own,...booked];
}
// 仕入れのGST: every expense between two dates ('YYYY-MM-DD', inclusive) as
// {t,kind,vendor (支払先),code (勘定科目),sum,memo,gst,noInvoice,id,no (受付番号),own (entered in 経費, not on the booking)}, oldest first.
export function expenseGst(from,to){return counted(from,to).sort((a,b)=>a.t-b.t);}
export const expenseHrefOf=x=>x.own?expenseHref(x.id):bookingHref(x.no);
export function expenseTotal(from,to){return round2(counted(from,to).reduce((n,x)=>n+x.sum,0));}
// The same expenses by kind, largest first: [{kind,sum,n}]. Their sums add up to expenseTotal.
export function expenseByKind(from,to){
 const by=new Map();
 for(const x of counted(from,to)){const r=by.get(x.kind)||{kind:x.kind,sum:0,n:0};r.sum+=x.sum;r.n++;by.set(x.kind,r);}
 return [...by.values()].map(r=>({...r,sum:round2(r.sum)})).sort((a,b)=>b.sum-a.sum);
}
// Ad spend per medium between two dates ('YYYY-MM-DD', inclusive): every expense that names its medium, whatever its kind is
// called now (設定 renames and deletes the kinds).
// net: before GST, as 売上 and 経費 are counted (the GST stays in an expense still without its tax invoice).
export function adSpend(from,to,net=false){
 const out={};
 for(const x of adPaid(from,to))out[x.ad]=round2((out[x.ad]||0)+(net?x.net:x.sum));
 return out;
}
// Those expenses one by one, newest first (広告媒体). net: what of it counts as 広告費.
export const adPaid=(from,to)=>everyOne().filter(x=>x.ad&&counts(x)&&dayOf(x.t)>=from&&dayOf(x.t)<=to)
 .map(x=>({id:x.id,t:x.t,ad:x.ad,vendor:x.vendor||'',memo:x.memo||'',receipt:!!x.receipt,sum:round2(x.sum),net:round2(x.sum-(needsInvoice(x)?0:gstOf(x)))})).sort((a,b)=>b.t-a.t);

const dash=()=>el('span',{class:'rough-exp-none',text:'—'});
// 会社の支払い has no approval: 承認不要, in the pale grey, without a dot.
const NO_APPROVAL='承認不要';
function stateNode(x){const s=STATES[x.state];return s?el('span',{class:'rough-exp-state '+s[1]},el('i',{'aria-hidden':'true'}),s[0]):el('span',{class:'rough-exp-none',text:NO_APPROVAL});}
// 支払先 already entered, newest first: offered as the person types (Jobber offers the names entered before).
function vendors(){
 const all=everyOne().filter(x=>x.vendor).sort((a,b)=>b.t-a.t);
 return [...new Set(all.map(x=>x.vendor.trim()))];
}
// The bookings offered for 予約の受付番号: the person's own work (everyone's for 管理者権限以上), the nearest to today first.
function bookingChoices(me,admin){
 const near=b=>Math.abs(+new Date(b.at)-NOW);
 return sampleBookings().filter(b=>b.at&&(admin||involves(b,me))).sort((a,b)=>near(a)-near(b)).slice(0,40).map(b=>[b.no,Number(b.at.slice(5,7))+'/'+Number(b.at.slice(8,10))+' '+b.name]);
}
let lists=0;
function suggest(input,options){
 const id='rough-exp-list-'+(++lists);input.setAttribute('list',id);input.autocomplete='off';
 return el('div',{},input,el('datalist',{id},options.map(([value,label])=>el('option',{value,...(label?{label}:{})}))));
}
// A value kept from before it left its list stays choosable, so an edit of something else does not change it.
const withKept=(options,value,name=value)=>value&&!options.some(([v])=>v===value)?[...options,[value,name]]:options;
const listOf=(options,value)=>{const s=el('select',{},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return s;};
// The 勘定科目 choice: なし and the codes of 設定.
const codeSelect=value=>listOf(withKept([['','なし'],...work.codes.map(c=>[c.code,codeLabel(c.code)])],value),value||'');

// --- 領収書 ---
const photoPage=(src,w=680,h=962)=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4 rough-exp-photo'},el('img',{src,width:String(w),height:String(h),alt:'領収書'}));
// What an expense's receipt is: {name, item (what the viewer of every screen opens: rough-viewer.js), page (as it is drawn small), thumb, url (a
// file attached here)}. page is null for a PDF attached here (the page's rules allow no embedded PDF), item too for a file no longer in this tab.
function receiptOf(x){
 if(!x?.receipt)return null;
 const r=receipts.get(x.id);if(r)return shownReceipt(r);
 const slip=x.file?null:slipOf(x.receipt);const name=x.receipt;if(!slip)return {name,page:null};
 if(/\.pdf$/i.test(name)){const page=()=>slipPage(slip);return {name,page,item:{name,type:'PDF',page,file:()=>samplePdf('TAX INVOICE',slipLines(slip),photoToPdf)}};}
 const src=slipPhoto(slip);return {name,page:()=>photoPage(src),thumb:src,item:{name,type:'写真',page:()=>sheetPhoto(src),file:()=>jpegOf(src)}};
}
// The sample's drawn receipt as the photo its name says it is.
const jpegOf=src=>new Promise((ok,no)=>{const img=new Image();img.onerror=no;img.onload=()=>{const c=el('canvas',{width:'1360',height:'1924'});c.getContext('2d').drawImage(img,0,0,1360,1924);c.toBlob(b=>b?ok(b):no(new Error('receipt')),'image/jpeg',.92);};img.src=src;});
const shownReceipt=r=>({...r,...(r.src?{thumb:r.src,page:()=>photoPage(r.src,r.w,r.h)}:{page:null}),item:{name:r.name,type:r.src?'写真':'PDF',page:()=>r.src?sheetPhoto(r.src):pdfPage(r.name),file:()=>r.file,print:!!r.src}});
const viewReceipt=r=>openViewer([r.item]);
// Pressed, or Enter on it: the receipt in the viewer.
const pressReceipt=r=>({role:'button',tabindex:'0','aria-label':'領収書を大きく見る',onclick:()=>viewReceipt(r),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();viewReceipt(r);}}});
const receiptLink=(r,attrs,...kids)=>documentLink(el('a',attrs,...kids),r.url);
// The receipt's side of the window (Zoho Expense's Add Expense): a large place to press or drop one photo or PDF on. Once there it is shown,
// so the fields beside it are written while looking at it; its name and × stand under it. setError: what is wrong with a file.
const PANE_W=420,PANE_H=300;
function receiptPicker(x,setError){
 let now=receiptOf(x),added=null,gone=false;
 const node=el('div',{class:'rough-exp-attach'}),file=el('input',{type:'file',accept:TASK_TYPES.join(','),hidden:true,'aria-label':'領収書のファイル'});
 const off=()=>{if(added)URL.revokeObjectURL(added.url);added=null;now=null;gone=true;draw();};
 const shown=r=>{
  if(!r.page)return el('div',{class:'rough-exp-shown'},el('div',{class:'rough-exp-noreceipt is-file'+(r.item?' rough-doc-zoom':''),...(r.item?pressReceipt(r):{})},/\.pdf$/i.test(r.name)?pdfMark(72):icon('image'),r.item?zoomHint():null));
  const page=r.page(),shape=r.w&&r.h?r.w/r.h:680/962,wide=Math.round(Math.min(PANE_W,PANE_H*shape));
  return el('div',{class:'rough-exp-shown is-page',style:'--page-h:'+Math.round(wide/shape+24)+'px'},el('div',{class:'rough-preview-slot rough-doc-zoom',style:'width:min('+wide+'px,calc((100cqh - 24px)*'+shape.toFixed(4)+'))',...pressReceipt(r)},fitPage(page)));
 };
 const draw=()=>{
  node.classList.toggle('is-filled',!!now);
  node.replaceChildren(file,...(now?[shown(now),fileItem(now.thumb?el('img',{src:now.thumb,alt:''}):pdfMark(),now.name,off,{open:now.item?()=>viewReceipt(now):null})]
   :[button([icon('plus'),' 添付'],e=>{e.stopPropagation();file.click();},{class:'rough-side'})]));
 };
 const take=r=>{if(added)URL.revokeObjectURL(added.url);added=r;now=shownReceipt(r);draw();};
 const read=f=>{setError('');if(!f)return;
  if(!TASK_TYPES.includes(f.type))return setError('写真かPDFを付けてください。');
  if(f.size>FILE_MAX)return setError(fileSize(f.size)+'あります。10MBまでの物を付けてください。');
  const base={name:f.name,type:f.type,file:f,url:URL.createObjectURL(f)};
  if(f.type==='application/pdf')return take(base);
  const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>take({...base,src:reader.result,w:img.naturalWidth,h:img.naturalHeight});
   img.onerror=()=>{URL.revokeObjectURL(base.url);setError('この写真は開けません。別の写真を付けてください。');};img.src=reader.result;};reader.readAsDataURL(f);};
 file.addEventListener('change',()=>{const f=file.files[0];file.value='';read(f);});
 node.addEventListener('click',e=>{if(!now&&e.target===node)file.click();});
 node.addEventListener('dragover',e=>{e.preventDefault();node.classList.add('is-over');});
 node.addEventListener('dragleave',()=>node.classList.remove('is-over'));
 node.addEventListener('drop',e=>{e.preventDefault();node.classList.remove('is-over');read(e.dataTransfer.files[0]);});
 draw();
 return {node,save(x){if(gone||added){dropReceipt(x.id);x.receipt='';delete x.file;}if(added){receipts.set(x.id,added);x.receipt=added.name;x.file=true;}}};
}
// A PDF attached here, or a file no longer in this tab: its mark and its name.
const pdfOrName=r=>el('div',{class:'rough-exp-noreceipt is-file'},/\.pdf$/i.test(r.name)?pdfMark(48):null,r.item?button(r.name,()=>viewReceipt(r),{class:'rough-exp-open'}):el('span',{text:r.name}));

// --- 経費を追加・編集・修正して再提出 ---
// To add, only what the person knows: GST・勘定科目・承認先 are put in on their own, and changed from 「編集」.
const addTip=solo=>'使ったお金を、1件ずつ入れます。\n\n'
 +(solo?'① 上で、「本人の立替え」か「会社の支払い」を選びます。\n':'① 上で、どちらかを選びます。\n・立替えを申請：自分のお金で払った時\n・会社の支払いを記録：会社のお金で払った時\n')
 +'② 領収書を付けます（後からでも付けられます）。\n③ 右の欄を入れ、右下のボタンを押します。\n\n'
 +(solo?'一覧に入り、集計レポートの経費にも足されます。':'立替えは「確認待ち」になり、管理者が確かめます。\n会社の支払いは、承認なしで記録だけが残ります。')
 +'\n\n返品などで戻ったお金は、金額に「-20」のようにマイナスを付けます。';
const AGAIN_TIP='今は、修正を頼まれた経費です。\n\n① 上の「修正の理由」を読み、中身を直します。\n② 「再提出」を押します。\n\n「確認待ち」に戻り、管理者がもう一度確かめます。';
// What saving an edit does to the approval (the same rules as onSave below).
const editTip=x=>byCompany(x)?'今は、会社の支払いの記録です。\n\n「本人の立替え」に変えて保存すると、「確認待ち」になります。'
 :(x.state==='ok'?'今は、承認済みの経費です。\n\n金額・種類・支払った人を変えて保存すると、「確認待ち」に戻ります。\nほかの欄だけなら、承認済みのままです。'
  :x.state==='fix'?'今は、申請した人が直すのを待っている経費です。\n\n代わりに直して保存すると、「確認待ち」に戻ります。':'今は、確認待ちの経費です。\n\n保存しても、「確認待ち」のままです。')
 +'\n「会社の支払い」に変えると、承認のいらない記録になります。';
// 経費の明細: where the expense stands now, what to press, what comes of it. Each person reads only what they can do.
function detailTip(x,{admin,own,here,ask}){
 if(byCompany(x))return '';
 if(soloStaff())return shut(x)?'今は、払い終えた立替えです。\n\n直す時と消す時は、先に「支払い済みを取り消す」を押します。':undone(x)?'今は、支払い済みを取り消した立替えです。\n\n① 「編集」で中身を直します。\n② 「支払い済みにする」を押すと、払った記録に戻ります。':'';
 const back='\n\n間違えて押した時は、';
 if(admin&&x.state==='wait')return '今は、確認待ちの立替えです。\n\n① 金額と領収書が合っているかを見ます。\n② 合っていれば「承認」を押します。\n'+(ask?'③ 直してほしい時は「修正を依頼」を押します。\n':'')+'\n承認すると、「承認済み」になります。\nこの時は、まだお金は動きません。'+back+'「承認を取り消す」で戻せます。';
 if(admin&&x.state==='ok')return '今は、承認済みで、まだ払っていない立替えです。\n\n① 申請した人に、'+money(x.sum)+'を渡すか、振り込みます。\n② 「支払い済みにする」を押します。\n\nスキマくんからお金は送られません。払った記録だけが残ります。'+back+'「支払い済みを取り消す」で戻せます。';
 if(admin&&x.state==='paid')return '今は、申請した人に払い終えた立替えです。\n\n直す時と消す時は、先に「支払い済みを取り消す」を押します。';
 if(x.state==='fix')return own?'今は、修正を頼まれている経費です。\n\n① 上の「修正の理由」を読みます。\n② 「'+(here?'修正して再提出':'予約で直す')+'」を押し、中身を直します。\n\n再提出すると、「確認待ち」に戻ります。':'今は、申請した人が直すのを待っています。\n\n再提出されると、「確認待ち」に戻ります。\nそれまでは、集計レポートの経費に数えません。';
 return x.state==='wait'?'今は、管理者の確認を待っています。\n承認されるまでは、中身を直せます。':x.state==='ok'?'今は、管理者が承認しました。\n会社からお金が払われると、「支払い済み」に変わります。':'';
}
// A one-person business has no 承認: what was paid when there were more people is only undone, changed, and marked again.
const SOLO_UNPAY_TIP='今は、支払い済みの立替えです。\n\n「はい」を押すと、直す・消すことができます。\n直した後は、「支払い済みにする」で戻します。\n\n記録が戻るだけで、渡したお金は戻りません。';
const UNPAY_TIP='今は、支払い済みの立替えです。\n\n「はい」を押すと、「承認済み」に戻り、直す・消すことができます。\n金額を直した時は「確認待ち」に戻るので、もう一度承認します。\n\n記録が戻るだけで、渡したお金は戻りません。\n申請した人に、通知は届きません。';
// 画面の名前の横: what the screen is for, in the words of who reads it.
const HEAD_TIP='スタッフの立替えと、会社が払ったお金を、まとめて管理する画面です。\n\n・本人の立替え：申請を確かめて承認し、払ったら記録します。\n・会社の支払い：家賃や消耗品などの記録を残します。\n・予約で入れた経費も、ここに並びます。\n\nふだんは、「確認待ち」を押して、届いた申請を確かめます。\n払う時は、「承認済み」を押し、払う分にチェックを付けます。\n使った金額は、日・週・月・半期・年度で見られます。';
const OWN_TIP='自分が仕事で使ったお金を、会社に伝える画面です。\n\n・立替え：自分のお金で払った分を、会社に申請します。\n・会社の支払い：会社のお金で払った分の記録を残します。\n\nふだんは、払った日に領収書を付けて入れます。\n申請がどこまで進んだかは、「状況」で見られます。\n\n並ぶのは、自分が入れた経費だけです。';
const SOLO_TIP='仕事で使ったお金を記録する画面です。\n予約で入れた経費も、ここに並びます。\n\nふだんは、払った日に領収書を付けて入れます。\n使った金額は、日・週・月・半期・年度で見られます。\n\n会計ソフトに渡す時は、「CSV」で書き出します。';
// What an edit of an expense on a booking changed, for its 途中経過.
const FIELDS=[['種類',x=>x.kind],['金額',x=>money(x.sum)],['支払日',x=>dayText(x.t)],['支払った人',x=>x.pay],['支払先',x=>x.vendor],['メモ',x=>x.memo],['領収書',x=>x.receipt],['車両',x=>x.car],['勘定科目',x=>codeLabel(x.code)],['GST',x=>x.gst==='none'?'含まれていない':'含まれている']];
const changes=(was,now)=>FIELDS.filter(([,f])=>(f(was)||'')!==(f(now)||'')).map(([k,f])=>k+' '+(f(was)||'なし')+' → '+(f(now)||'なし')).join('、');
// What each of the two does, on the switch at the top of 「経費を追加」 (Zoho's tabs): the button at the bottom right says the same.
const PAY_DOES={[ME]:'立替えを申請',[CO]:'会社の支払いを記録'};
// booking: 「経費を追加」 pressed on a booking (作業完了). It is kept on the booking, whose number cannot be changed here.
// A 支払日 more than a year ago is asked about once: it may be a slip of the year.
const longAgo=day=>{const [y,...md]=dayOf(NOW).split('-');return day<[String(y-1),...md].join('-');};
function expenseDialog(x,me,redraw,{again=false,preset={},admin=soloStaff(),onSaved=null,booking=null}={}){
 const on=booking||(x?.booked?bookingOf(x.no):null),ownCar=x?.booked?x.booked.car:x?.car;
 const W=360,HALF=172,solo=soloStaff(),edit=!!x,known=!x||KINDS.includes(x.kind);
 const pay=sw(listOf(PAYS.map(p=>[p,p]),x?.pay||(on?CO:lastPay(me))),edit||solo?{}:PAY_DOES),day=el('input',{type:'date'}),sum=el('input',{type:'number',step:'0.01'});
 day.value=x?dayOf(x.t):on&&bookingDay(on)<dayOf(NOW)?bookingDay(on):dayOf(NOW);sum.value=x?x.sum.toFixed(2):'';
 const kind=listOf([['','選んでください'],...KINDS.map(k=>[k,k]),['other','自分で入力']],x?(known?x.kind:'other'):'');
 const vendor=el('input',{type:'text',maxlength:'80'}),no=el('input',{type:'text',maxlength:'14'}),memo=el('input',{type:'text',maxlength:'200'}),other=el('input',{type:'text',maxlength:'30'});
 vendor.value=x?.vendor||'';no.value=on?.no||x?.no||'';no.disabled=!!on;memo.value=x?.memo||'';other.value=x&&!known?x.kind:'';
 const ad=listOf([['','選んでください'],...withKept(media().map(m=>[m.key,m.name]),x?.ad,mediumName(x?.ad))],x?.ad||''),carNow=ownCar??preset.car??on?.car??'',car=listOf(withKept([['','なし'],...CARS.map(c=>[c,c])],carNow),carNow);
 const code=codeSelect(x?.code),gst=edit&&gstIncluded()?gstPaidSelect(x.gst):null,route=listOf([...new Set([...ROUTES,...(x?.route?[x.route]:[])])].map(r=>[r,r]),x?.route||ROUTES[0]||'');
 // The 勘定科目 follows the kind until the person picks one.
 let codePicked=edit&&x.code!==codeFor(x.kind);code.addEventListener('change',()=>{codePicked=true;});
 const f={pay:field('支払った人',pay,820),day:field('支払日',day,HALF),vendor:field('支払先',suggest(vendor,vendors().map(v=>[v])),W),kind:field('種類',kind,W),sum:field('金額（$）',sum,HALF),no:field('予約の受付番号',suggest(no,bookingChoices(me,admin)),W),memo:field('メモ',memo,W),
  other:field('種類の名前',other,W),ad:field('広告媒体',ad,W),car:field('車両',car,W)};
 const doc=receiptPicker(x,t=>f.doc.setError(t));f.doc=field('領収書',doc.node,460);
 const more=[];
 if(edit){
  f.code=field('勘定科目',code,W,null,'会計ソフト（Xero・MYOB）の勘定科目です。\n種類を選ぶと、自動で入ります。\nこの経費だけ変えることもできます。');
  if(gst)f.gst=field('GST',gst,W,null,GST_PAID_TIP.replace('を下に付けて','を付けて'));
  f.route=solo?null:field('承認先',route,W);
  more.push(...[f.gst,f.code,f.route].filter(Boolean));
 }
 const reason=x&&sentBack(x)?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null;
 const column=el('div',{class:'rough-exp-fields'+(edit?' is-long':'')},el('div',{class:'rough-exp-pair'},f.day,f.sum),f.vendor,f.kind,f.other,f.ad,f.car,f.no,f.memo,more);
 const body=el('div',{class:'rough-form rough-exp-form'},reason,f.pay,el('div',{class:'rough-exp-sides'},f.doc,column));
 // What only some kinds ask stands right under 種類, so the fields above it do not move; メモ still fits in the 13-inch window.
 const isAd=()=>takesAd(kind.value==='other'?other.value.trim():kind.value);
 const sync=()=>{f.other.hidden=kind.value!=='other';f.ad.hidden=!isAd();f.car.hidden=!(takesCar(kind.value)||preset.car||ownCar);if(f.route)route.disabled=pay.value===CO;press();};
 const follow=()=>{if(!codePicked)code.value=kind.value==='other'?'':codeFor(kind.value);};
 // 本人の立替え is sent for approval (申請); 会社の支払い is only added.
 let go=null;const press=()=>{if(go&&!edit)go.replaceChildren(...saveFace(!solo&&pay.value===ME?'申請':'追加'));if(go&&again)go.replaceChildren(...saveFace('再提出'));};
 pay.addEventListener('change',sync);kind.addEventListener('change',()=>{sync();follow();});other.addEventListener('input',sync);no.addEventListener('blur',()=>{if(no.value.trim())no.value=bookingNo(no.value);});
 const g=preset.draft;
 if(g){
  body.prepend(el('p',{class:'rough-ai-note',role:'note',text:'スキマくんAIの下書き'}));
  if(KINDS.includes(g.kind))kind.value=g.kind;else if(g.kind&&g.kind!=='その他'){kind.value='other';other.value=g.kind;}
  if(/^\d{4}-\d{2}-\d{2}$/.test(g.day||''))day.value=g.day;
  if(Number(g.sum))sum.value=round2(Number(g.sum)).toFixed(2);
  if(g.memo)memo.value=g.memo;if(CARS.includes(g.car)){car.value=g.car;preset.car=g.car;}if(PAYS.includes(g.pay))pay.value=g.pay;if(g.vendor)vendor.value=String(g.vendor).trim().slice(0,80);
  if(ROUTES.includes(g.route))route.value=g.route;
 }
 if(preset.kind){kind.value=preset.kind;if(!solo)pay.value=CO;if([...ad.options].some(o=>o.value===preset.ad))ad.value=preset.ad;f.no.hidden=true;}
 follow();
 const d=roughDialog(again?'修正して再提出':edit?'経費を編集':'新規追加',body,{width:860,saveLabel:again?'再提出':edit?'保存':'追加',tip:again?AGAIN_TIP:edit?(solo?'':editTip(x)):addTip(solo),async onSave(){
  // Saved once, however often it is pressed.
  if(busy)return false;busy=true;let problem=false;try{problem=await save();return problem;}finally{busy=problem===undefined;}}});
 let busy=false;
 async function save(){
  // Paid back while this window was open: it is changed only after 「支払い済みを取り消す」.
  const gone=()=>edit&&shut(recordOf(x.id)||{});if(gone())return CHANGED;
  Object.values(f).forEach(b=>b?.setError(''));const v=round2(Number(sum.value)),booking=no.value.trim()?bookingNo(no.value):'';
  const where={day,sum,kind,other,ad,no},order=Object.keys(where),bad=expenseProblems({kind:kind.value,other:other.value,ad:ad.value,day:day.value,sum:v,no:booking}).sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
  bad.forEach(([k,m])=>f[k].setError(m));if(bad.length){where[bad[0][0]].focus();return '入力を確認してください。';}
  if(longAgo(day.value)&&!(edit&&day.value===dayOf(x.t))){
   if(!await confirmPopup('支払日を確かめる',['支払日は、'+dayText(at(day.value))+'です。','この日のまま'+(again?'再提出':edit?'保存':!solo&&pay.value===ME?'申請':'追加')+'しますか？'],{go:true})){day.focus();return false;}
   if(gone())return CHANGED;
  }
  const isNew=!edit,co=pay.value===CO,was=x?.state,next={kind:kind.value==='other'?other.value.trim():kind.value,vendor:vendor.value.trim(),code:code.value,ad:isAd()?ad.value:'',t:at(day.value),sum:v,gst:gst?gst.value:x?.gst||'',
   route:solo||co?'':route.value,pay:pay.value,memo:memo.value.trim(),car:f.car.hidden?(on?undefined:''):car.value,no:booking,changed:on?later(on):NOW};
  if(isNew){const by=idOf(me);x={id:on?newExpenseId(on):'e'+state.next++,by,...(on?{}:{team:teamOfPerson(by)})};if(!on)state.own.push(x);}
  const old={...x};if(!x.by&&!co)x.by=idOf(me);
  // Changed by hand from the company's payment to one's own, it has still to be checked; what was sent back is sent again; what was
  // approved is checked again when its sum, kind or payer is another now.
  const recheck=was==='ok'&&['sum','kind','pay'].some(k=>old[k]!==next[k]);
  // One person alone has nobody to check it: what is entered then is settled, and what was undone stays so until it is marked again.
  // What was already on its way when there were more people keeps its step, so it is neither approved nor paid back by an edit,
  // nor by way of the company's payment and back (owed), nor when somebody else entered it.
  const mineOnly=solo&&settled(old),settles=solo&&!co&&(!was&&!old.owed&&(x.by===idOf(me)||!!old.pays?.length)||mineOnly),last=old.pays?.at(-1),log=[...(old.pays||[])],mark={by:idOf(me),at:NOW},same=settles&&mineOnly&&last.on===day.value&&last.sum===v;
  if(mineOnly&&!same)log.push({back:true,...mark,sum:last.sum});if(settles&&!same)log.push({on:day.value,how:'',...mark,sum:v,self:true});
  Object.assign(x,next,{state:co?'':settles?'paid':solo&&!was&&old.owed==='ok'&&old.pays?.at(-1)?.back?'ok':!was||was==='fix'||recheck&&!(solo&&undone(old))?'wait':was},log.length?{pays:log}:{});if(x.state!=='fix')delete x.reason;
  if(!co)delete x.owed;else{if(was&&!mineOnly)x.owed=was;if(x.owed==='ok'&&!solo&&(old.sum!==x.sum||old.kind!==x.kind))x.owed='wait';}
  doc.save(x);if(on)keepOnBooking(on,x,isNew?'経費（'+x.kind+' '+money(x.sum)+'）を記録しました':old);
  // Only what was picked here: on a booking the company's payment is there from the start, and a draft is スキマくんAI's.
  if(isNew&&!on&&!g)keepPay(me,pay.value);
  keep();redraw();const waits=x.state==='wait'&&!solo?'（確認待ち）':'';toast((on?'受付番号 '+on.no+'：':'')+(again&&waits?'再提出しました'+waits:isNew?(waits?'申請しました'+waits:'追加しました'):'経費を保存しました'+(waits&&was!=='wait'?waits:'')));onSaved?.(x);
 }
 d.classList.add('rough-exp-window');go=d.querySelector('footer>.primary');sync();
}

// say: the line in 途中経過, or the expense as it was before an edit (nothing is written when nothing changed).
function keepOnBooking(b,{kind,no,booked,team,...x},say){
 const rec={...x,item:kind},list=expensesOf(b),diff=typeof say==='string'?say:changes({...say,car:say.booked.car??b.car},{...x,kind,car:x.car??b.car});
 setExpenses(b,list.some(y=>y.id===x.id)?list.map(y=>y.id===x.id?rec:y):[...list,rec],typeof say==='string'?say:diff&&'経費（'+say.kind+' '+money(say.sum)+'）を直しました：'+diff);
}

function fixDialog(x,me,redraw,same){
 const reason=el('textarea',{rows:'4'}),f=field('理由',reason,600);
 const d=roughDialog('修正を依頼',el('div',{class:'rough-form rough-exp-fix'},el('p',{class:'root-setting-help',text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）'}),f),{width:600,quietOnTop:true,saveLabel:'依頼',tip:'今は、確認待ちの立替えです。\n\n① 直してほしい所を、理由に書きます。\n② 「依頼」を押します。\n\n「修正依頼」に変わります。\n申請した人の通知（ベル）と個別のチャットに、理由が届きます。\n直して再提出されると、「確認待ち」に戻ります。\n\nそれまでは、集計レポートの経費と、予約の利益に数えません。',onSave(){
  f.setError('');if(!reason.value.trim()){f.setError('理由を入れてください。');reason.focus();return '入力を確認してください。';}
  if(!same())return CHANGED;
  passOn(x,{state:'fix',reason:reason.value.trim(),changed:NOW});
  // @ goes to the person by number (to), as 社内チャット does: not by the name in the words.
  postMessage(dmId(me,x.by),me,'@'+byName(x)+' 経費の修正をお願いします。\n'+x.reason,{type:'expense',id:x.id},{to:[x.by]});document.querySelectorAll('dialog.rough-exp-detail').forEach(d=>d.close());redraw();toast(byName(x)+'さんに修正を依頼しました');}});
 d.querySelector('footer>.primary').replaceChildren(...saveFace('依頼'));
}

// The receipt beside the details, as a quote stands beside 日時を確定 (予約一覧): pressed, it opens in the same viewer.
function receiptSide(x){
 const r=receiptOf(x),need=needsInvoice(x);
 const head=el('h3',{},'領収書',need?infoTip('この経費には、領収書が付いていません。\n\n$82.50を超える経費のGSTを差し引くには、Tax invoice（GSTの書かれた領収書）が必要です。\n集計レポートの経費のGSTには、赤い「！」の印が付いて入っています。','領収書の説明'):null,r?.url?receiptLink(r,{class:'rough-icon-button',download:r.name,'aria-label':'領収書をダウンロード',title:'ダウンロード'},icon('download')):null);
 let body;
 if(!r)body=el('div',{class:'rough-exp-noreceipt'+(need?' is-need':''),text:'なし'});
 else if(r.page)body=el('div',{class:'rough-preview-slot rough-doc-zoom',...pressReceipt(r)},fitPage(r.page()));
 else body=pdfOrName(r);
 return el('aside',{class:'rough-docsplit-doc'},head,body);
}
// Deleted from its 明細 or from its row’s 「…」; shutWindow closes the 明細 first.
async function removeExpense(x,redraw,shutWindow=()=>{}){
 if(!await askDelete(x.kind+'（'+money(x.sum)+'）','',null,'経費'))return;
 if(shut(recordOf(x.id)||{})){shutWindow();redraw();toast(CHANGED);return;}
 if(x.booked){const b=bookingOf(x.no);setExpenses(b,expensesOf(b).filter(y=>y.id!==x.id),'経費（'+x.kind+' '+money(x.sum)+'）を削除しました');}else state.own=state.own.filter(y=>y!==x);
 dropReceipt(x.id);keep();shutWindow();redraw();toast('経費を削除しました');
}
// Every expense has the same rows at the same places. x: an expense entered here, or a row made from a booking's (booked).
// An expense is changed and deleted where it was entered: here, or on its booking (at:'booking', opened there).
function detailDialog(x,me,role,redraw,{at:place=''}={}){
 const here=!!x.booked===(place==='booking'),look=place==='booking'&&!x.booked;
 const solo=soloStaff(),admin=isAdmin(role)&&!solo,g=gstOf(x),line=(k,v)=>[el('dt',{text:k}),el('dd',{},v||'—')];
 // As it stood when opened: every step below is done to this, or not at all.
 const shown=shownOf([x]),same=state=>!!still(shown,state),pays=isAdmin(role)||solo;
 const step=(state,more)=>same(state)&&(passOn(x,more),true);
 const body=el('div',{class:'rough-docsplit'},el('div',{class:'rough-form rough-docsplit-main'},sentBack(x)?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null,
  el('dl',{class:'rough-exp-dl'},solo?[]:line('状況',stateNode(x)),line('支払った人',byCompany(x)?'会社'+(x.by&&!solo?'（入力：'+byName(x)+'）':''):byName(x)+'（'+ME+'）'),line('支払日',dayText(x.t)),line('種類',x.kind+(x.ad?'（'+mediumName(x.ad)+'）':'')),
   line('金額',money(x.sum)+(gstIncluded()?(g?'（うちGST '+money(g)+'）':'（GSTなし）'):'')),line('支払先',x.vendor),line('受付番号',x.no&&place==='booking'?x.no:x.no?el('a',{href:workHref(role,x.no),text:x.no,onclick:()=>d.close()}):''),line('車両',x.car),line('メモ',x.memo),line('勘定科目',codeLabel(x.code)),solo?[]:line('承認先',x.route),byCompany(x)||solo&&!shut(x)?[]:line('立替えの支払い',paidText(x)))),receiptSide(x));
 const again=sentBack(x)&&mine(x,me),left=[],change=here&&canEdit(x,me,role);
 if(change&&!again)left.push(button('編集',()=>{d.close();expenseDialog(x,me,redraw,{admin:isAdmin(role)||solo});},{class:'rough-side'}));
 if(look&&canSeeExpense(x,me,role))left.push(button('経費を開く',()=>{d.close();location.hash=routeHash(role,'/expenses/',new URLSearchParams({rough:'1',id:x.id}));},{class:'rough-side'}));
 // Asked of someone else on the roster: one's own is changed with 「編集」, and one who has left cannot answer.
 const canAsk=admin&&!look&&x.state==='wait'&&!mine(x,me)&&STAFF.some(s=>s.id===x.by);
 if(canAsk)left.push(button('修正を依頼',()=>fixDialog(x,me,redraw,()=>same('wait')),{class:'rough-side'}));
 if(again&&!look)left.push(button('チャットで相談',()=>{d.close();location.hash=askHref(x,me,role);},{class:'rough-side'}));
 const undo=(title,tip,go,said)=>left.push(button(title,async()=>{if(!await confirmPopup(title,[nameOf(shown[0].by)+'：'+money(shown[0].sum)],{tip}))return;const done=go();d.close();redraw();toast(done===false?CHANGED:said);},{class:'rough-side'}));
 if(admin&&!look&&x.state==='ok')undo('承認を取り消す','今は、承認済みの立替えです。\n\n「はい」を押すと、「確認待ち」に戻ります。\n申請した人も、また中身を直せるようになります。\n\n集計の金額は変わりません。\n申請した人に、通知は届きません。',()=>step('ok',{state:'wait',changed:NOW}),'承認を取り消しました（確認待ち）');
 if(pays&&!look&&shut(x))undo('支払い済みを取り消す',solo?SOLO_UNPAY_TIP:UNPAY_TIP,()=>undoPay(shown,me),'支払い済みを取り消しました'+(solo?'':'（承認済み）'));
 if(change)left.push(button('削除',()=>removeExpense(x,redraw,()=>d.close()),{class:'rough-side'}));
 const d=roughDialog('経費の明細',body,{width:720,tip:[look?'':detailTip(x,{admin,own:mine(x,me),here,ask:canAsk}),here||!canSeeExpense(x,me,role)?'':x.booked?'予約の「作業完了」で入れた経費です。\n直す時と消す時は、受付番号を押して、予約を開きます。':'経費の画面で入れた経費です。\n直す時と消す時は、「経費を開く」を押します。'].filter(Boolean).join('\n\n'),left:left.length?left:null});
 d.classList.add('rough-exp-detail');
 const act=(label,run)=>d.querySelector('footer').append(button(saveFace(label),run,{class:'primary'}));
 if(again&&x.booked&&!here)act('予約で直す',()=>{d.close();location.hash=workHref(role,x.no);});
 else if(again&&here)act('修正して再提出',()=>{d.close();expenseDialog(x,me,redraw,{again,admin:isAdmin(role)});});
 if(admin&&!look&&x.state==='wait')act('承認',()=>{const done=step('wait',{state:'ok',changed:NOW});d.close();redraw();toast(done?byName(x)+'さんの経費を承認しました':CHANGED);});
 if((admin||solo&&undone(x))&&!look&&x.state==='ok')act('支払い済みにする',async()=>{if(!await confirmPopup('支払い済みにする',[nameOf(shown[0].by)+'：'+money(shown[0].sum)],{tip:solo?'「はい」を押すと、「支払い済み」の記録に戻ります。\n\nスキマくんからお金は送られません。\n集計の金額は変わりません。':'今は、承認済みで、まだ払っていない立替えです。\n\n① 先に、申請した人へ'+money(shown[0].sum)+'を渡すか、振り込みます。\n② 「はい」を押します。\n\n「支払い済み」に変わり、直す・消すことができなくなります。\n集計の金額は変わりません。\n\nスキマくんからお金は送られません。\n申請した人に、通知も届きません。\n\n間違えて押した時は、「支払い済みを取り消す」で戻せます。',go:true}))return;const done=payBack(shown,me);d.close();redraw();toast(done?'支払い済みにしました':CHANGED);});
}

// What a booking shows of its expenses (予約一覧 › 作業完了): those kept on it and those entered here with its number, once each.
lendExpenses({
 // The booking's 利益 leaves out what was sent back: in a one-person business nothing is.
 of:b=>[...expensesOf(b).map(x=>bookedRow(b,x)),...state.own.filter(x=>x.no===b.no).map(x=>({...x,own:x}))].map(x=>x.state==='fix'&&!sentBack(x)?{...x,state:'ok'}:x).sort((a,c)=>a.t-c.t),
 payer:x=>payer(x),stateNode,canOpen:(x,me,role)=>canSeeExpense(x,me,role)||!!x.booked&&byCompany(x),
 add:(b,me,role,redraw)=>expenseDialog(null,me,redraw,{booking:b,admin:isAdmin(role)||soloStaff()}),
 open:(x,me,role,redraw)=>detailDialog(x.own||x,me,role,redraw,{at:'booking'}),
});

// --- The periods: a day, a week, a month, the two halves of the financial year (上半期・下半期) and the year ---
const LENGTHS=[['day','日'],['week','週'],['month','月'],['h1','上半期'],['h2','下半期'],['fy','年度']],NOW_WORD={day:'今日',week:'今週',month:'今月',h1:'現在の半期',h2:'現在の半期',fy:'今年度',span:'今月'};
const byMonths=len=>['h1','h2','fy'].includes(len);
const ymd=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10),numbers=day=>{const [y,m,d]=day.split('-').map(Number);return [y,m-1,d];};
// The financial year a day is in, by the year it starts (July in Australia), and which half of it.
const yearOf=day=>{const [y,m]=numbers(day);return m>=countryRule('fyStart')?y:y-1;},halfOf=day=>{const [,m]=numbers(day);return (m-countryRule('fyStart')+12)%12<6?'h1':'h2';};
function rangeOf(len,day,today){
 const [y,m,d]=numbers(day),s=countryRule('fyStart'),fy=yearOf(day);
 if(len==='day')return [day,day];
 if(len==='week'){const w=(new Date(Date.UTC(y,m,d)).getUTCDay()-countryRule('weekStart')+7)%7;return [ymd(y,m,d-w),ymd(y,m,d-w+6)];}
 if(len==='month')return [ymd(y,m,1),ymd(y,m+1,0)];
 if(len==='fy')return [ymd(fy,s,1),ymd(fy+1,s,0)];
 const half=n=>[ymd(n,s+(len==='h2'?6:0),1),ymd(n,s+(len==='h2'?12:6),0)],r=half(fy);
 // 下半期 pressed in the first half of a year is the last one there was, not one still to come.
 return r[0]>today&&day<=today?half(fy-1):r;
}
function stepped(len,from,n){const [y,m,d]=numbers(from);return len==='day'?ymd(y,m,d+n):len==='week'?ymd(y,m,d+7*n):len==='month'?ymd(y,m+n,1):ymd(y+n,m,1);}
// A period asked for by its days (集計レポート › 経費を見る): the length it is one of, or the days as they are ('span').
function lengthOf(from,to,today){return LENGTHS.map(([k])=>k).find(k=>rangeOf(k,from,today).join()===[from,to].join())||'span';}
const wholeMonths=(from,to)=>{const [y,m,d]=numbers(from),[y1,m1]=numbers(to);return d===1&&to===ymd(y1,m1+1,0)?(y1-y)*12+m1-m+1:0;};
function spanMoved([from,to],n){
 const [y,m,d]=numbers(from),[y1,m1,d1]=numbers(to),k=wholeMonths(from,to);if(k)return [ymd(y,m+n*k,1),ymd(y1,m1+n*k+1,0)];
 const days=n*(Math.round((Date.UTC(y1,m1,d1)-Date.UTC(y,m,d))/864e5)+1);return [ymd(y,m,d+days),ymd(y1,m1,d1+days)];
}
// The period in words, as 集計レポート says it (its spanTitle): the year only when it is not this one.
function titleOf(from,to,today){
 const [y,m]=numbers(from),[y1,m1]=numbers(to),Y=numbers(today)[0],far=y!==Y||y1!==Y;
 if(wholeMonths(from,to)){const a=(far?y+'年':'')+(m+1)+'月';return y===y1&&m===m1?a:a+'〜'+(y1===y?'':y1+'年')+(m1+1)+'月';}
 return far?from.replaceAll('-','/')+'〜'+to.replaceAll('-','/'):periodTitle(from,to);
}

// The expense report (Jobber's Expenses report) as a CSV for the accounting program: one row per expense in the period
// and filters shown, the same columns in every business so an import set up once keeps working. Dates as DD/MM/YYYY
// and plain amounts, as the GST CSV of 集計レポート.
const ddmmyyyy=t=>{const {y,m,d}=partsOf(t);return pad(d)+'/'+pad(m)+'/'+y;};
const payer=x=>byCompany(x)?'会社':byName(x);
const csvLines=list=>[['日付（Date）','支払った人（Paid by）','種類（Item）','勘定科目（Account code）','支払先（Supplier）','金額（Amount）','GST（Tax amount）','受付番号（Job #）','状況（Status）'],
 ...[...list].sort((a,b)=>a.t-b.t).map(x=>[ddmmyyyy(x.t),payer(x),x.kind,x.code||'',x.vendor||'',csvSum(x.sum),csvSum(gstOf(x)),x.no||'',soloStaff()?'':STATES[x.state]?.[0]||NO_APPROVAL])];

// What is being looked at stays with this entry of the browser's history, not in the address (a name would show there), as on
// 予約一覧: 戻る and a reload come back to it, while the left menu and links from other screens start a new entry and open as before.
const HIST='sukimakunExpenses';
export function roughExpensesView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-rx rough-expenses'}),bar=el('div',{class:'rough-rep-bar rx-bar'}),body=el('div',{class:'rough-rep-body'});
 const solo=soloStaff(),admin=isAdmin(role),all=admin||solo,today=dayOf(NOW);
 // card: the number pressed; flt: 絞り込み.
 const EMPTY={who:'',kind:'',state:'',car:'',team:'',receipt:''},view={len:'month',day:today,span:null,card:'',flt:{...EMPTY,car:carNameNow(query.get('car'))}};
 const isDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||''),dayIn=(from,to)=>today>=from&&today<=to?today:from;
 // from, to: the days 集計レポート was showing. state: what the dashboard counted (確認待ち・修正依頼).
 const showSpan=(from,to)=>{const len=lengthOf(from,to,today);Object.assign(view,{len,day:dayIn(from,to),span:len==='span'?[from,to]:null});};
 const back=history.state?.[HIST];
 if(!back&&isDay(query.get('from'))&&isDay(query.get('to'))&&query.get('from')<=query.get('to'))showSpan(query.get('from'),query.get('to'));
 const pager=listPager('sukimakun-preview-expenses-size',()=>paint());
 // Written after every change, the ticks left out: money is paid back only from what is ticked again.
 const keepView=()=>{if(node.isConnected)history.replaceState({...history.state,[HIST]:{...view,flt:{...view.flt},page:pager.page()}},'');};
 const again=()=>{pager.first();paint();},range=()=>view.span||rangeOf(view.len,view.day,today);
 // 確認待ち, 修正依頼 and 承認済み (approved, not paid back yet) are work to finish, not numbers of the period: counted and listed over every period, as the dashboard does.
 // Moving to another period goes back to the period's own list.
 const ANY=['wait','fix','ok'],moved=()=>{if(ANY.includes(view.card))view.card='';picked.clear();again();};
 // 承認済み and 支払い済み of 管理者権限以上 are chosen by ticks and paid back, or put back, at once (Zoho Expense's Awaiting
 // Reimbursement and Reimbursed); picked: the ids.
 const picked=new Set(),picks=()=>admin&&!solo&&['ok','paid'].includes(view.card);
 const lenFor=day=>view.len==='span'?'month':/^h/.test(view.len)?halfOf(day):view.len;
 const move=(day,len=view.len)=>{Object.assign(view,{day,len,span:null});moved();};
 const step=n=>{if(!view.span)return move(stepped(view.len,range()[0],n));showSpan(...spanMoved(view.span,n));moved();};
 const toNow=()=>move(today,lenFor(today));
 const total=list=>round2(list.reduce((n,r)=>n+r.sum,0));
 const CARDS=all?{'':()=>true,me:r=>!byCompany(r),co:byCompany,wait:r=>r.state==='wait',ok:r=>r.state==='ok',paid:r=>r.state==='paid'}:{'':()=>true,me:r=>!byCompany(r),wait:r=>r.state==='wait',fix:r=>r.state==='fix',paid:r=>r.state==='paid'};
 const match=(v,x)=>!v||(v==='-'?!x:x===v);
 if(!back&&!solo&&ANY.includes(query.get('state'))&&CARDS[query.get('state')])view.card=query.get('state');
 const kept=()=>{const f=view.flt;return rows(me,role).filter(r=>match(f.kind,r.kind)&&match(f.car,r.car)&&match(f.team,r.team)&&(!f.who||(f.who==='co'?byCompany(r):!byCompany(r)&&r.by===f.who))&&(!f.state||r.state===f.state)&&(!f.receipt||(f.receipt==='yes')===!!r.receipt));};
 const inPeriod=()=>{const [from,to]=range();return kept().filter(r=>dayOf(r.t)>=from&&dayOf(r.t)<=to);};
 const ofCard=k=>(ANY.includes(k)?kept():inPeriod()).filter(CARDS[k]),shown=()=>ofCard(view.card);

 function periodPart(){
  const [from,to]=range(),word=el('span',{text:titleOf(from,to,today)}),head=periodHeading(word,()=>pickPeriod({under:head,at:()=>new Date(dayIn(from,to)+'T12:00'),today,
   isShown:d=>{const k=ymd(d.getFullYear(),d.getMonth(),d.getDate());return k>=from&&k<=to;},pick:d=>{const k=ymd(d.getFullYear(),d.getMonth(),d.getDate());move(k,lenFor(k));},now:()=>({word:NOW_WORD[view.len],at:new Date(today+'T12:00')})}));
  head.setAttribute('aria-label','期間を選ぶ：'+word.textContent);head.title=word.textContent;
  const [back,now,next]=stepButtons(n=>n?step(n):toNow(),NOW_WORD[view.len]);markSteps(head,back,next);
  return el('div',{class:'rx-ctl'},head,back,next,now);
 }
 // 検索: the window every list shares (rough-find.js), with what 経費 is found by.
 function findRows(){
  const list=rows(me,role),some=(values,name=v=>v)=>[['','指定しない'],...values.map(v=>[v,name(v)])];
  const kinds=[...new Set([...KINDS,...list.map(r=>r.kind)])],cars=[...new Set([...CARS,view.flt.car,...list.map(r=>r.car)])].filter(c=>c&&c!=='-'),people=[...new Set(list.filter(r=>!byCompany(r)).map(r=>r.by))].sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
  const one=(key,label,options)=>({kind:'one',key,label,options});
  return [...(all&&!solo?[one('who','支払った人',[...some(people,nameOf),['co','会社']])]:[]),one('kind','種類',some(kinds)),...(solo?[]:[one('state','状況',[['','指定しない'],...Object.entries(STATES).map(([k,[l]])=>[k,l])])]),one('car','車両',[...some(cars),['-','なし']]),
   ...(all&&!solo?[one('team','チーム',[...some(Object.keys(TEAMS)),['-','なし']])]:[]),one('receipt','領収書',[['','指定しない'],['yes','あり'],['no','なし']])];
 }
 const finder=findButton(()=>findDialog({tip:'見ている期間の経費から、条件に合う物だけを表に出します。\n2つ以上選ぶと、全部に合う物だけが出ます。\n\n「CSV」にも、表に出ている経費だけが入ります。',rows:findRows(),values:view.flt,blank:EMPTY,onFind(v){view.flt=v;again();}}));
 // The numbers of the period; pressed, the list is only those, and pressed again all of them.
 function strip(){
  const count=k=>ofCard(k).length,sum=k=>money(total(ofCard(k)));
  const cells=all?[['','合計',sum('')],['me','本人の立替え',sum('me')],['co','会社の支払い',sum('co')],...(solo?[]:[['wait','確認待ち',count('wait')+'件',count('wait')>0],['ok','承認済み',sum('ok')],['paid','支払い済み',sum('paid')]])]
   :[['me','立替えの合計',sum('me')],['wait','確認待ち',count('wait')+'件'],['fix','修正依頼',count('fix')+'件',count('fix')>0],['paid','支払い済み',count('paid')+'件']];
  return el('div',{class:'rx-strip',style:'--n:'+cells.length},cells.map(([k,label,value,hot])=>button([el('span',{class:'rx-cell-name',text:label}),el('b',{class:hot?'is-hot':'',text:value})],()=>{view.card=view.card===k?'':k;picked.clear();again();},{class:'rx-cell'+(k&&k===view.card?' is-on':''),'aria-pressed':String(k===view.card)})));
 }
 const openRow=r=>detailDialog(r.own||r,me,role,paint);
 // 「…」 of a row. 承認, 修正を依頼, 支払い済みにする and taking them back stay in the 明細, where the receipt is seen.
 const actsOf=r=>{
  const x=r.own||r,again=sentBack(x)&&mine(x,me),change=!x.booked&&canEdit(x,me,role),edit=()=>expenseDialog(x,me,paint,{again,admin:isAdmin(role)||solo});
  return [{text:admin&&!solo&&r.state==='wait'?'確認':'明細を開く',fn:()=>openRow(r)},...(change?[{text:again?'修正して再提出':'編集',fn:edit},{text:'削除',fn:()=>removeExpense(x,paint)}]:[])];
 };
 // The ticks of the lists that are paid back at once: one row, one person, or all of the list.
 const tick=(ids,label)=>{const on=ids.filter(id=>picked.has(id)).length,box=el('input',{type:'checkbox','aria-label':label,'data-ids':label});box.checked=!!on&&on===ids.length;box.indeterminate=!!on&&on<ids.length;
  box.addEventListener('change',()=>{for(const id of ids)box.checked?picked.add(id):picked.delete(id);paint();[...body.querySelectorAll('[data-ids]')].find(b=>b.dataset.ids===label)?.focus({preventScroll:true});});return el('label',{class:'rough-exp-tick'},box);};
 const tickCell=(...a)=>el('td',{class:'rough-exp-tickcell'},tick(...a));
 // Pressed anywhere, the row opens its 明細, as the rows of the other lists do; the cell of the tick only ticks.
 const itemRow=r=>el('tr',{class:'rough-exp-item',...rowPress(e=>{if(!e.target.closest('.rough-exp-tickcell'))openRow(r);})},picks()?tickCell([r.id],payer(r)+'の'+r.kind+'（'+dayText(r.t)+'・'+money(r.sum)+'）を選ぶ'):null,el('td',{},dateCell(r.t,ANY.includes(view.card))),el('td',TAKE,clipText(r.kind)),el('td',{class:'is-num is-strong',text:money(r.sum)}),el('td',TAKE,clipText(payer(r))),el('td',{},r.no?copyable(el('a',{href:workHref(role,r.no),text:r.no}),r.no,'受付番号'):dash()),
  el('td',{class:!r.receipt&&needsInvoice(r)?'is-need':'',text:r.receipt?'あり':'なし'}),solo?null:el('td',{class:'is-mid'},stateNode(r)),
  moreCell(payer(r)+'の'+r.kind,actsOf(r)));
 // Those of one person stand together under the person's own row, with the sum to pay.
 const personRows=list=>byPerson(list).flatMap(p=>[el('tr',{class:'is-sum rough-exp-person'},tickCell(p.list.map(r=>r.id),nameOf(p.by)+'の立替えを全部選ぶ'),el('td',{colspan:2},clipText(nameOf(p.by))),el('td',{class:'is-num',text:money(p.sum)}),el('td',{text:p.list.length+'件'}),el('td',{colspan:4})),...p.list.map(itemRow)]);
 const itemTable=list=>sheet([...(picks()?[[el('th',{scope:'col',class:'rough-exp-tickcell'},list.length?tick(list.map(r=>r.id),'全部選ぶ'):null),'',48]]:[]),['支払日','',118],['種類','',134],['金額','is-num',112],['支払った人','',solo?undefined:134],['受付番号','',solo?180:126],['領収書','',76],...(solo?[]:[['状況','is-mid']]),[...MORE_HEAD,56]],picks()?personRows(list):list.map(itemRow),{empty:'この条件の経費はありません。',min:940});
 // A half and a year are one row a month; a month opens its list.
 function monthTable(list){
  const [from,to]=range(),[y,m]=numbers(from),[y1,m1]=numbers(to),n=(y1-y)*12+m1-m+1;
  const line=i=>{const first=ymd(y,m+i,1),mine=list.filter(r=>dayOf(r.t).slice(0,7)===first.slice(0,7)),part=f=>money(total(mine.filter(f)));
   return el('tr',{},el('td',{},button(Number(first.slice(5,7))+'月',()=>move(first,'month'),{class:'rx-link'})),el('td',{class:'is-num',text:mine.length}),el('td',{class:'is-num',text:part(r=>!byCompany(r))}),el('td',{class:'is-num',text:part(byCompany)}),el('td',{class:'is-num is-strong',text:part(()=>true)}));};
  return sheet([['月','',180],['件数','is-num',130],['本人の立替え','is-num'],['会社の支払い','is-num'],['合計','is-num']],[...Array(n).keys()].map(line),{min:700});
 }
 // With something ticked, the numbers give their place to what can be done with it, and × ends it.
 function pickBar(list){
  const paid=view.card==='paid',done=()=>{picked.clear();paint();};
  return el('div',{class:'rx-strip rough-exp-pickbar'},button(paid?'支払い済みを取り消す':saveFace('支払い済みにする'),()=>(paid?unpayDialog:payDialog)(list,me,done),{class:paid?'rough-side':'primary'}),el('b',{},el('span',{text:new Set(list.map(r=>r.by)).size+'人'}),el('span',{text:list.length+'件'}),el('span',{text:money(sumOf(list))})),button(icon('times'),done,{class:'rough-icon-button','aria-label':'選ぶのをやめる',title:'選ぶのをやめる'}));
 }
 function paint(){
  const list=inPeriod(),rowsNow=shown(),months=byMonths(view.len)&&!view.card&&!view.flt.state&&!view.flt.receipt;
  bar.replaceChildren(periodPart(),el('div',{class:'rx-ends'},partSwitch(LENGTHS,view.len,len=>move(view.day,len),'期間の長さ'),finder.node));finder.say(findCount(findRows(),view.flt));
  const pick=picks(),here=new Set(pick?rowsNow.map(r=>r.id):[]);for(const id of [...picked])if(!here.has(id))picked.delete(id);const chosen=rowsNow.filter(r=>picked.has(r.id));
  body.replaceChildren(el('article',{class:'rx-box rough-exp-sheet'},chosen.length?pickBar(chosen):strip(),months?monthTable(list):itemTable(pick?rowsNow:pager.cut(rowsNow))),...(months||pick||rowsNow.length<=25?[]:[pager.node]));
  keepView();
 }
 // Come back to: a number, a person, a vehicle and so on that is no longer there is left out.
 if(back){
  const {len,day,span,card,page}=back,flt={...back.flt,car:carNameNow(back.flt?.car)},offers=Object.fromEntries(findRows().map(x=>[x.key,x.options.map(([v])=>v)]));
  if(isDay(day)&&LENGTHS.some(([k])=>k===len))Object.assign(view,{len,day,span:null});else if(span?.length===2&&span.every(isDay)&&span[0]<=span[1])showSpan(...span);
  view.card=!solo||!['wait','ok','paid','fix'].includes(card)?CARDS[card]?card:'':'';
  view.flt=Object.fromEntries(Object.keys(EMPTY).map(k=>[k,offers[k]?.includes(flt[k])?flt[k]:'']));pager.to(page);
 }
 node.append(bar,body);paint();
 const csv=button(['CSV'],()=>downloadCsv('経費_'+(ANY.includes(view.card)?STATES[view.card][0]:range().join('_'))+'.csv',csvLines(shown())),{class:'rough-side','aria-label':'CSVを出力',title:'CSVを出力'});
 const add=(preset={})=>expenseDialog(null,me,paint,{preset,admin:all});
 const open=!back&&query.get('id'),x=open&&recordOf(open);if(x&&canSeeExpense(x,me,role))queueMicrotask(()=>detailDialog(x,me,role,paint));
 if(!back&&query.get('apply')==='1')queueMicrotask(()=>add({car:CARS.includes(view.flt.car)?view.flt.car:''}));
 const onChange=()=>paint();addEventListener('rough-expenses',onChange);
 return {title:'経費',titleIcon:'receipt',headTip:headInfo(solo?SOLO_TIP:admin?HEAD_TIP:OWN_TIP,'経費の説明'),headerCsv:csv,node,refresh:onChange,add:()=>add(),addLabel:'新規追加',mount:keepView,dispose(){removeEventListener('rough-expenses',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

import {BELL} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {sw} from './rough-switch.js';
import {partSwitch} from './rough-part-switch.js';
import {periodHeading,stepButtons,markSteps} from './rough-topbar.js';
import {pickPeriod} from './rough-day-picker.js';
import {openBeside} from './rough-beside.js';
import {listPager} from './rough-pager.js';
import {sheet} from './rough-report-parts.js';
import {downloadCsv} from './rough-csv.js';
import {toast,roughDialog,field,clipText,infoTip,askDelete,confirmPopup,fitPage,gstIncluded,gstPaidSelect,GST_PAID_TIP,companyDay,companyNoon} from './rough-settings-view.js';
import {sampleBookings,expensesOf,money,NOW,bookingHref,docLightbox,TEAMS,CARS,lendExpenses,setExpenses,newExpenseId,later,bookingDay} from './rough-bookings-view.js';
import {soloStaff,idOf,nameOf} from './rough-staff.js';
import {countryRule} from './rough-country.js';
import {workHref,involves} from './rough-chores.js';
import {media,mediumName} from './rough-ads.js';
import {documentLink} from '../core/local-files.js';
import {routeHash} from '../core/router.js';
import {postMessage,dmId,TASK_TYPES,FILE_MAX,fileSize} from './rough-chat-store.js';
import {fileItem,pdfMark} from './rough-chat-taskform.js';
import {work,codeFor,codeLabel,takesCar} from './rough-work-store.js';
import {roughOn} from './rough-mode.js';
import {sampleExpenses,slipOf,slipPhoto,slipPage} from './rough-expenses-sample.js';

// 経費 (2026-12-24, the pictures the owner chose): what someone paid for the company (本人の立替え) is applied for and checked by
// 管理者権限以上: 確認待ち → 承認済み → 支払い済み, or 修正依頼 with a reason → fixed and sent again. What the company paid
// (会社の支払い) is only recorded, and so is every expense of a one-person business. An expense entered on a booking (予約一覧 ›
// 作業終了) is gathered here too, and changed on the booking. General staff see their own 立替え only.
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
  if(!('code' in x)){x.vendor=x.vendor??'';x.code=codeFor(x.kind);moved=true;}
  if(x.kind==='燃料（ガソリン代）'&&!KINDS.includes(x.kind)&&KINDS.includes('燃料')){x.kind='燃料';moved=true;}
  if(!PAYS.includes(x.pay)){x.pay=/^会社/.test(x.pay||'')?CO:ME;if(byCompany(x)){x.state='';x.route='';delete x.reason;}moved=true;}
 }
 return moved;
}
if(roughOn()&&tidy())store();
const keep=()=>{store();dispatchEvent(new Event('rough-expenses'));};
// 「見本を最初に戻す」 (rough-sample-reset): the expenses start again (the staff are the samples again by then: rough-staff.js).
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}for(const id of [...receipts.keys()])dropReceipt(id);
 Object.assign(state,fresh());tidy();dispatchEvent(new Event('rough-expenses'));});
// The receipts attached here, by the expense's id: {name, type, url (its file, for a new tab or a download), src, w, h (a photo's picture and
// size)}. Kept only while the page is open; an expense then still says the name (file: it was attached here, not the sample's).
const receipts=new Map();
const dropReceipt=id=>{const r=receipts.get(id);if(r)URL.revokeObjectURL(r.url);receipts.delete(id);};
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
// The year is written only when it is not this one.
const dayText=t=>{const {y,m,d,w}=partsOf(t);return (y===partsOf(NOW).y?'':y+'年')+m+'月'+d+'日（'+WEEK[w]+'）';};
const isAdmin=role=>role==='company_admin';
const mine=(x,me)=>!!x.by&&x.by===idOf(me);
const byName=x=>nameOf(x.by);
const canEdit=(x,me,role)=>soloStaff()||isAdmin(role)||(mine(x,me)&&['wait','fix'].includes(x.state));
// An expense entered on a booking before it had 支払先・勘定科目 shows the first code of its kind.
const bookedTerms=x=>({vendor:x.vendor||'',code:x.code??codeFor(x.item)});
// What a person sees in the list: 管理者権限以上 all of it, the others what they paid themselves.
const listed=(x,me,role)=>soloStaff()||isAdmin(role)||(mine(x,me)&&!byCompany(x));
// Every expense as one row: entered here (own = the row; no when it names a booking) or on a booking (booked = its record).
export function rows(me,role){
 return [...bookedRows(),...state.own.map(x=>({...x,own:x}))].filter(x=>listed(x,me,role)).sort((a,b)=>b.t-a.t);
}
// An expense kept on a booking, as a row. One entered without 「支払った人」 is the company's payment. Its vehicle is the booking's unless chosen.
const bookedRow=(b,x)=>({...x,...bookedTerms(x),booked:x,kind:x.item,pay:PAYS.includes(x.pay)?x.pay:CO,by:x.by||'',no:b.no,team:b.staff&&TEAMS[b.staff]?b.staff:'',car:x.car??b.car??'',state:x.state||''});
const bookedRows=()=>sampleBookings().flatMap(b=>expensesOf(b).map(x=>bookedRow(b,x)));
const everyOne=()=>[...state.own,...bookedRows()];
const recordOf=id=>everyOne().find(x=>x.id===id);
const bookingOf=no=>sampleBookings().find(b=>b.no===no);
// A step of the 申請 (承認・支払い済み・修正を依頼), kept where the expense is: here, or on its booking.
function passOn(x,more){
 Object.assign(x,more);if(x.booked){const b=bookingOf(x.no);setExpenses(b,expensesOf(b).map(y=>y.id===x.id?{...y,...more}:y));}
 keep();
}
// For the dashboard and the menu: what needs this person's action.
export function expenseAlerts(me,role){
 if(soloStaff())return [];
 if(isAdmin(role))return everyOne().filter(x=>x.state==='wait').map(x=>({id:x.id,by:byName(x),kind:BELL.expense,text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）',t:x.changed||x.t}));
 return everyOne().filter(x=>mine(x,me)&&x.state==='fix').map(x=>({id:x.id,by:byName(x),kind:BELL.expenseFix,text:x.kind+'（'+money(x.sum)+'）：'+x.reason,t:x.changed||x.t}));
}
// For 社内チャット: the expense's card, who may see it, and the way to ask about it there.
// For the other screens (社内チャット・ダッシュボード), which keep people by name: a copy with the applicant's name.
export const expenseById=id=>{const x=recordOf(id);return x&&{...x,by:byName(x),byId:x.by};};
export const canSeeExpense=(x,me,role)=>soloStaff()||isAdmin(role)||mine({...x,by:x.byId??idOf(x.by)},me);
export const expenseState=x=>stateNode(x);
export function openExpense(id,me,role){const x=recordOf(id);if(x)detailDialog(x,me,role,()=>{});}
// A draft made by スキマくんAI: 「経費を追加」 opens filled in, and the person checks and sends it.
// onSaved(expense): called once it is saved, so the assistant can show the saved expense's card.
export function openExpenseDraft(draft,me,onSaved){expenseDialog(null,me,()=>{},{preset:{draft},onSaved});}
// What keeps an expense from being saved, as [field, message] in the order of the window; empty when
// it can be saved. The window and スキマくんAI's checker both use this (one place for the rules).
// kind 'other' is 自分で入力, with its name in other. no: the booking it is for, when one is written.
export const expenseProblems=({kind='',other='',ad='',day='',sum=0,no=''})=>[
 !day&&['day','支払日を入れてください。'],
 !kind&&['kind','種類を選んでください。'],
 !(Number(sum)>0)&&['sum','金額を入れてください。'],
 no&&!sampleBookings().some(b=>b.no===no)&&['no','この受付番号の予約はありません。'],
 kind==='other'&&!String(other).trim()&&['other','種類の名前を入れてください。'],
 kind==='広告'&&!ad&&['ad','広告の媒体を選んでください。'],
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
 const own=state.own.filter(x=>x.state!=='fix'&&dayOf(x.t)>=from&&dayOf(x.t)<=to).map(x=>one(x,{kind:x.kind,id:x.id,by:x.by,own:true,no:x.no||''}));
 // An expense entered on a booking has the same GST choice and receipt as one entered here.
 const booked=bookedRows().filter(x=>x.state!=='fix'&&dayOf(x.t)>=from&&dayOf(x.t)<=to).map(x=>one(x,{kind:x.kind,no:x.no,id:x.id}));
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
// Ad spend per medium between two dates ('YYYY-MM-DD', inclusive), from 経費 of 種類「広告」.
export function adSpend(from,to){
 const out={};
 for(const x of everyOne())if(x.kind==='広告'&&x.ad&&x.state!=='fix'&&dayOf(x.t)>=from&&dayOf(x.t)<=to)out[x.ad]=round2((out[x.ad]||0)+x.sum);
 return out;
}

const dash=()=>el('span',{class:'rough-exp-none',text:'—'});
// 会社の支払い has no approval, so no state.
function stateNode(x){const s=STATES[x.state];return s?el('span',{class:'rough-exp-state '+s[1]},el('i',{'aria-hidden':'true'}),s[0]):dash();}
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
const listOf=(options,value)=>{const s=el('select',{},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return s;};
// The 勘定科目 choice: なし and the codes of 設定; a code the expense kept after it left the list stays choosable.
const codeSelect=value=>listOf([['','なし'],...work.codes.map(c=>[c.code,codeLabel(c.code)]),...(value&&!work.codes.some(c=>c.code===value)?[[value,value]]:[])],value||'');

// --- 領収書 ---
const typeWord=type=>({'application/pdf':'PDF','image/png':'PNG','image/gif':'GIF','image/webp':'WEBP'}[type]||'JPG');
const photoPage=(src,w=680,h=962)=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4 rough-exp-photo'},el('img',{src,width:String(w),height:String(h),alt:'領収書'}));
// What an expense's receipt is: {name, page (shown in the app's viewer), type (its mark there), thumb, url (a file attached here)}. page is null for a
// PDF attached here (the page's rules allow no embedded PDF, so it opens in a new tab) and for a file no longer in this tab.
function receiptOf(x){
 if(!x?.receipt)return null;
 const r=receipts.get(x.id);if(r)return shownReceipt(r);
 const slip=x.file?null:slipOf(x.receipt);if(!slip)return {name:x.receipt,page:null};
 if(/\.pdf$/i.test(x.receipt))return {name:x.receipt,page:()=>slipPage(slip),type:'PDF'};
 const src=slipPhoto(slip);return {name:x.receipt,page:()=>photoPage(src),type:'JPG',thumb:src};
}
const shownReceipt=r=>({...r,type:typeWord(r.type),...(r.src?{thumb:r.src,page:()=>photoPage(r.src,r.w,r.h)}:{page:null})});
const viewReceipt=r=>docLightbox(r.page(),r.name,{type:r.type});
const receiptLink=(r,attrs,...kids)=>documentLink(el('a',attrs,...kids),r.url);
// 「＋ 添付」 of 社内チャット's tasks: one photo or PDF, its name, and × to take it off.
function receiptPicker(x,setError){
 let now=receiptOf(x),added=null,gone=false;
 const node=el('div',{class:'rough-exp-attach'}),file=el('input',{type:'file',accept:TASK_TYPES.join(','),hidden:true,'aria-label':'領収書のファイル'});
 const off=()=>{if(added)URL.revokeObjectURL(added.url);added=null;now=null;gone=true;draw();};
 const draw=()=>node.replaceChildren(file,now?fileItem(now.thumb?el('img',{src:now.thumb,alt:''}):pdfMark(),now.name,off,{open:now.page?()=>viewReceipt(now):null,link:!now.page&&now.url?receiptLink(now,{target:'_blank',rel:'noopener',text:now.name}):null})
  :button([icon('plus'),' 添付'],()=>file.click(),{class:'rough-side'}));
 const take=r=>{if(added)URL.revokeObjectURL(added.url);added=r;now=shownReceipt(r);draw();};
 file.addEventListener('change',()=>{const f=file.files[0];file.value='';setError('');if(!f)return;
  if(!TASK_TYPES.includes(f.type))return setError('写真かPDFを付けてください。');
  if(f.size>FILE_MAX)return setError(fileSize(f.size)+'あります。10MBまでの物を付けてください。');
  const base={name:f.name,type:f.type,url:URL.createObjectURL(f)};
  if(f.type==='application/pdf')return take(base);
  const read=new FileReader();read.onload=()=>{const img=new Image();img.onload=()=>take({...base,src:read.result,w:img.naturalWidth,h:img.naturalHeight});
   img.onerror=()=>{URL.revokeObjectURL(base.url);setError('この写真は開けません。別の写真を付けてください。');};img.src=read.result;};read.readAsDataURL(f);});
 draw();
 return {node,save(x){if(gone||added){dropReceipt(x.id);x.receipt='';delete x.file;}if(added){receipts.set(x.id,added);x.receipt=added.name;x.file=true;}}};
}

// --- 経費を追加・編集・修正して再提出 ---
// To add, only what the person knows: GST・勘定科目・承認先 are put in on their own, and changed from 「編集」.
const addTip=solo=>(solo?'':'・本人の立替え：会社に申請し、承認を待ちます。\n・会社の支払い：申請せず、記録だけを残します。\n\n')+'領収書は、写真でもPDFでも付けられます。\n後から付けることもできます。\n\n'
 +[gstIncluded()?'GST':'','勘定科目',solo?'':'承認先'].filter(Boolean).join('・')+'は、自動で入ります。\n変える時は、保存した後の「経費の明細」で「編集」を押します。';
// What an edit of an expense on a booking changed, for its 途中経過.
const FIELDS=[['種類',x=>x.kind],['金額',x=>money(x.sum)],['支払日',x=>dayText(x.t)],['支払った人',x=>x.pay],['支払先',x=>x.vendor],['メモ',x=>x.memo],['領収書',x=>x.receipt],['車両',x=>x.car],['勘定科目',x=>codeLabel(x.code)],['GST',x=>x.gst==='none'?'含まれていない':'含まれている']];
const changes=(was,now)=>FIELDS.filter(([,f])=>(f(was)||'')!==(f(now)||'')).map(([k,f])=>k+' '+(f(was)||'なし')+' → '+(f(now)||'なし')).join('、');
// booking: 「経費を追加」 pressed on a booking (作業終了). It is kept on the booking, whose number cannot be changed here.
function expenseDialog(x,me,redraw,{again=false,preset={},admin=soloStaff(),onSaved=null,booking=null}={}){
 const on=booking||(x?.booked?bookingOf(x.no):null),ownCar=x?.booked?x.booked.car:x?.car;
 const solo=soloStaff(),edit=!!x,known=!x||KINDS.includes(x.kind);
 const pay=sw(listOf(PAYS.map(p=>[p,p]),x?.pay||(on?CO:ME))),day=el('input',{type:'date'}),sum=el('input',{type:'number',min:'0.01',step:'0.01',inputmode:'decimal'});
 day.value=x?dayOf(x.t):on?bookingDay(on):dayOf(NOW);sum.value=x?x.sum.toFixed(2):'';
 const kind=listOf([['','選んでください'],...KINDS.map(k=>[k,k]),['other','自分で入力']],x?(known?x.kind:'other'):'');
 const vendor=el('input',{type:'text',maxlength:'80'}),no=el('input',{type:'text',maxlength:'14'}),memo=el('input',{type:'text',maxlength:'200'}),other=el('input',{type:'text',maxlength:'30'});
 vendor.value=x?.vendor||'';no.value=on?.no||x?.no||'';no.disabled=!!on;memo.value=x?.memo||'';other.value=x&&!known?x.kind:'';
 const ad=listOf([['','選んでください'],...media().map(m=>[m.key,m.name])],x?.ad||''),car=listOf([['','なし'],...CARS.map(c=>[c,c])],ownCar??preset.car??on?.car??'');
 const code=codeSelect(x?.code),gst=edit&&gstIncluded()?gstPaidSelect(x.gst):null,route=listOf([...new Set([...ROUTES,...(x?.route?[x.route]:[])])].map(r=>[r,r]),x?.route||ROUTES[0]||'');
 // The 勘定科目 follows the kind until the person picks one.
 let codePicked=edit&&x.code!==codeFor(x.kind);code.addEventListener('change',()=>{codePicked=true;});
 const f={pay:field('支払った人',pay,292),day:field('支払日',day,292),kind:field('種類',kind,292),sum:field('金額（$）',sum,292),vendor:field('支払先',suggest(vendor,vendors().map(v=>[v])),292),no:field('予約の受付番号',suggest(no,bookingChoices(me,admin)),292),memo:field('メモ',memo,292),
  other:field('種類の名前',other,600),ad:field('広告の媒体',ad,600),car:field('車両',car,600)};
 const doc=receiptPicker(x,t=>f.doc.setError(t));f.doc=field('領収書',doc.node,292);
 const row=(...list)=>el('div',{class:'root-setting-row'},list),more=[];
 if(edit){
  f.code=field('勘定科目',code,292,null,'会計ソフト（Xero・MYOB）の勘定科目です。\n種類を選ぶと、自動で入ります。\nこの経費だけ変えることもできます。');
  if(gst)f.gst=field('GST',gst,292,null,GST_PAID_TIP.replace('を下に付けて','を付けて'));
  f.route=solo?null:field('承認先',route,gst?600:292);
  more.push(...(gst?[row(f.gst,f.code),f.route]:[row(f.code,f.route)]).filter(Boolean));
 }
 const reason=x?.state==='fix'?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null;
 const body=el('div',{class:'rough-form rough-exp-form'},reason,row(f.pay,f.day),row(f.kind,f.sum),row(f.vendor,f.no),row(f.doc,f.memo),more,f.other,f.ad,f.car);
 // The fields that only some kinds have stand under the others, so nothing above them moves.
 const sync=()=>{f.other.hidden=kind.value!=='other';f.ad.hidden=kind.value!=='広告';f.car.hidden=!(takesCar(kind.value)||preset.car||ownCar);if(f.route)route.disabled=pay.value===CO;press();};
 const follow=()=>{if(!codePicked)code.value=kind.value==='other'?'':codeFor(kind.value);};
 // 本人の立替え is sent for approval (申請); 会社の支払い is only added.
 let go=null;const press=()=>{if(go&&!edit)go.replaceChildren(...(!solo&&pay.value===ME?['申請']:[icon('plus'),' 追加']));if(go&&again)go.replaceChildren('再提出');};
 pay.addEventListener('change',sync);kind.addEventListener('change',()=>{sync();follow();});no.addEventListener('blur',()=>{if(no.value.trim())no.value=bookingNo(no.value);});
 const g=preset.draft;
 if(g){
  body.prepend(el('p',{class:'rough-ai-note',role:'note',text:'スキマくんAIの下書き'}));
  if(KINDS.includes(g.kind))kind.value=g.kind;else if(g.kind&&g.kind!=='その他'){kind.value='other';other.value=g.kind;}
  if(/^\d{4}-\d{2}-\d{2}$/.test(g.day||''))day.value=g.day;
  if(Number(g.sum)>0)sum.value=round2(Number(g.sum)).toFixed(2);
  if(g.memo)memo.value=g.memo;if(CARS.includes(g.car)){car.value=g.car;preset.car=g.car;}if(PAYS.includes(g.pay))pay.value=g.pay;if(g.vendor)vendor.value=String(g.vendor).trim().slice(0,80);
  if(ROUTES.includes(g.route))route.value=g.route;
 }
 follow();
 const d=roughDialog(again?'修正して再提出':edit?'経費を編集':'経費を追加',body,{width:600,saveLabel:again?'再提出':edit?'保存':'追加',tip:edit?'':addTip(solo),onSave(){
  Object.values(f).forEach(b=>b?.setError(''));const v=round2(Number(sum.value)),booking=no.value.trim()?bookingNo(no.value):'';
  const where={day,kind,sum,no,other,ad},bad=expenseProblems({kind:kind.value,other:other.value,ad:ad.value,day:day.value,sum:v,no:booking});
  bad.forEach(([k,m])=>f[k].setError(m));if(bad.length){where[bad[0][0]].focus();return '入力を確認してください。';}
  const isNew=!edit,co=pay.value===CO,was=x?.state,next={kind:kind.value==='other'?other.value.trim():kind.value,vendor:vendor.value.trim(),code:code.value,ad:kind.value==='広告'?ad.value:'',t:at(day.value),sum:v,gst:gst?gst.value:x?.gst||'',
   route:solo||co?'':route.value,pay:pay.value,memo:memo.value.trim(),car:f.car.hidden?(on?undefined:''):car.value,no:booking,changed:on?later(on):NOW};
  if(isNew){const by=idOf(me);x={id:on?newExpenseId(on):'e'+state.next++,by,...(on?{}:{team:teamOfPerson(by)})};if(!on)state.own.push(x);}
  const old={...x};if(!x.by&&!co)x.by=idOf(me);
  // Changed by hand from the company's payment to one's own, it has still to be checked; what was sent back is sent again.
  Object.assign(x,next,{state:co?'':solo?'ok':!was||was==='fix'?'wait':was});if(x.state!=='fix')delete x.reason;
  doc.save(x);if(on)keepOnBooking(on,x,isNew?'経費（'+x.kind+' '+money(x.sum)+'）を記録しました':old);
  keep();redraw();toast((on?'受付番号 '+on.no+'：':'')+(again?'再提出しました（確認待ち）':isNew?(x.state==='wait'?'申請しました（確認待ち）':'経費を追加しました'):'経費を保存しました'));onSaved?.(x);}});
 d.classList.add('rough-exp-window');go=d.querySelector('footer>.primary');sync();
}

// say: the line in 途中経過, or the expense as it was before an edit (nothing is written when nothing changed).
function keepOnBooking(b,{kind,no,booked,team,...x},say){
 const rec={...x,item:kind},list=expensesOf(b),diff=typeof say==='string'?say:changes({...say,car:say.booked.car??b.car},{...x,kind,car:x.car??b.car});
 setExpenses(b,list.some(y=>y.id===x.id)?list.map(y=>y.id===x.id?rec:y):[...list,rec],typeof say==='string'?say:diff&&'経費（'+say.kind+' '+money(say.sum)+'）を直しました：'+diff);
}

function fixDialog(x,me,redraw){
 const reason=el('textarea',{rows:'4'}),f=field('理由',reason,600);
 const d=roughDialog('修正を依頼',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:byName(x)+'：'+x.kind+'（'+money(x.sum)+'）'}),f),{width:600,quietOnTop:true,saveLabel:'依頼',tip:'申請した人との社内チャットに、理由とこの経費のカードが届きます。\n直して再提出されると、また「確認待ち」になります。',onSave(){
  f.setError('');if(!reason.value.trim()){f.setError('理由を入れてください。');reason.focus();return '入力を確認してください。';}
  passOn(x,{state:'fix',reason:reason.value.trim(),changed:NOW});
  // @ goes to the person by number (to), as 社内チャット does: not by the name in the words.
  postMessage(!mine(x,me)?dmId(me,x.by):'office',me,(!mine(x,me)?'@'+byName(x)+' ':'')+'経費の修正をお願いします。\n'+x.reason,{type:'expense',id:x.id},!mine(x,me)?{to:[x.by]}:{});document.querySelectorAll('dialog.rough-exp-detail').forEach(d=>d.close());redraw();toast(byName(x)+'さんに修正を依頼しました');}});
 d.querySelector('footer>.primary').replaceChildren('依頼');
}

// The receipt beside the details, as a quote stands beside 日時を確定 (予約一覧): pressed, it opens in the same viewer.
function receiptSide(x){
 const r=receiptOf(x),need=needsInvoice(x);
 const head=el('h3',{},'領収書',need?infoTip('$82.50を超える経費は、Tax invoice（GSTの書かれた領収書）が必要です。\nないと、そのGSTを差し引けません。','領収書の説明'):null,r?.url?receiptLink(r,{class:'rough-icon-button',download:r.name,'aria-label':'領収書をダウンロード',title:'ダウンロード'},icon('download')):null);
 let body;
 if(!r)body=el('div',{class:'rough-exp-noreceipt'+(need?' is-need':''),text:'なし'});
 else if(r.page){const open=()=>viewReceipt(r);body=el('div',{class:'rough-preview-slot rough-doc-zoom',role:'button',tabindex:'0','aria-label':'領収書を大きく見る',onclick:open,onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}}},fitPage(r.page()));}
 else body=el('div',{class:'rough-exp-noreceipt is-file'},/\.pdf$/i.test(r.name)?pdfMark(48):null,r.url?receiptLink(r,{target:'_blank',rel:'noopener',text:r.name}):el('span',{text:r.name}));
 return el('aside',{class:'rough-docsplit-doc'},head,body);
}
// Every expense has the same rows at the same places. x: an expense entered here, or a row made from a booking's (booked).
// An expense is changed and deleted where it was entered: here, or on its booking (at:'booking', opened there).
function detailDialog(x,me,role,redraw,{at:place=''}={}){
 const here=!!x.booked===(place==='booking'),look=place==='booking'&&!x.booked;
 const solo=soloStaff(),admin=isAdmin(role)&&!solo,g=gstOf(x),line=(k,v)=>[el('dt',{text:k}),el('dd',{},v||'—')];
 const body=el('div',{class:'rough-docsplit'},el('div',{class:'rough-form rough-docsplit-main'},x.state==='fix'?el('p',{class:'rough-exp-reason',role:'note'},el('strong',{text:'修正の理由：'}),x.reason):null,
  el('dl',{class:'rough-exp-dl'},solo?[]:line('状況',stateNode(x)),line('支払った人',byCompany(x)?'会社'+(x.by&&!solo?'（入力：'+byName(x)+'）':''):byName(x)+'（'+ME+'）'),line('支払日',dayText(x.t)),line('種類',x.kind+(x.ad?'（'+mediumName(x.ad)+'）':'')),
   line('金額',money(x.sum)+(gstIncluded()?(g?'（うちGST '+money(g)+'）':'（GSTなし）'):'')),line('支払先',x.vendor),line('受付番号',x.no&&place==='booking'?x.no:x.no?el('a',{href:workHref(role,x.no),text:x.no,onclick:()=>d.close()}):''),line('車両',x.car),line('メモ',x.memo),line('勘定科目',codeLabel(x.code)),solo?[]:line('承認先',x.route))),receiptSide(x));
 const again=x.state==='fix'&&mine(x,me),left=[],change=here&&canEdit(x,me,role);
 if(change&&!again)left.push(button('編集',()=>{d.close();expenseDialog(x,me,redraw,{admin:isAdmin(role)||solo});},{class:'rough-side'}));
 if(look&&canSeeExpense(x,me,role))left.push(button('経費を開く',()=>{d.close();location.hash=routeHash(role,'/expenses/',new URLSearchParams({rough:'1',id:x.id}));},{class:'rough-side'}));
 if(admin&&!look&&x.state==='wait')left.push(button('修正を依頼',()=>fixDialog(x,me,redraw),{class:'rough-side'}));
 if(again&&!look)left.push(button('チャットで相談',()=>{d.close();location.hash=askHref(x,me,role);},{class:'rough-side'}));
 if(change)left.push(button('削除',async()=>{if(!await askDelete(x.kind+'（'+money(x.sum)+'）','',null,'経費'))return;if(x.booked){const b=bookingOf(x.no);setExpenses(b,expensesOf(b).filter(y=>y.id!==x.id),'経費（'+x.kind+' '+money(x.sum)+'）を削除しました');}else state.own=state.own.filter(y=>y!==x);dropReceipt(x.id);keep();d.close();redraw();toast('経費を削除しました');},{class:'rough-side'}));
 const d=roughDialog('経費の明細',body,{width:720,tip:here||!canSeeExpense(x,me,role)?'':x.booked?'予約の「作業終了」で入れた経費です。\n直す時と消す時は、受付番号を押して、予約を開きます。':'経費の画面で入れた経費です。\n直す時と消す時は、「経費を開く」を押します。',left:left.length?left:null});
 d.classList.add('rough-exp-detail');
 const act=(label,run)=>d.querySelector('footer').append(button(label,run,{class:'primary'}));
 if(again&&x.booked&&!here)act('予約で直す',()=>{d.close();location.hash=workHref(role,x.no);});
 else if(again&&here)act('修正して再提出',()=>{d.close();expenseDialog(x,me,redraw,{again,admin:isAdmin(role)});});
 if(admin&&!look&&x.state==='wait')act('承認',()=>{passOn(x,{state:'ok',changed:NOW});d.close();redraw();toast(byName(x)+'さんの経費を承認しました');});
 if(admin&&!look&&x.state==='ok')act('支払い済みにする',async()=>{if(!await confirmPopup('支払い済みにする',[byName(x)+'：'+money(x.sum)],{tip:'立替えの分を、本人に払った時に押します。\nスキマくんはお金を動かしません。',go:true}))return;passOn(x,{state:'paid',changed:NOW});d.close();redraw();toast('支払い済みにしました');});
}

// What a booking shows of its expenses (予約一覧 › 作業終了): those kept on it and those entered here with its number, once each.
lendExpenses({
 of:b=>[...expensesOf(b).map(x=>bookedRow(b,x)),...state.own.filter(x=>x.no===b.no)].sort((a,c)=>a.t-c.t),
 payer:x=>payer(x),stateNode,canOpen:(x,me,role)=>canSeeExpense(x,me,role)||!!x.booked&&byCompany(x),
 add:(b,me,role,redraw)=>expenseDialog(null,me,redraw,{booking:b,admin:isAdmin(role)||soloStaff()}),
 open:(x,me,role,redraw)=>detailDialog(x,me,role,redraw,{at:'booking'}),
});

// --- The periods: a day, a week, a month, the two halves of the financial year (上半期・下半期) and the year ---
const LENGTHS=[['day','日'],['week','週'],['month','月'],['h1','上半期'],['h2','下半期'],['fy','年度']],NOW_WORD={day:'今日',week:'今週',month:'今月',h1:'現在の半期',h2:'現在の半期',fy:'今年度'};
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
function titleOf(len,from,to){
 const [y,m,d]=numbers(from),[y1,m1,d1]=numbers(to),w=WEEK[new Date(Date.UTC(y,m,d)).getUTCDay()];
 if(len==='day')return y+'年'+(m+1)+'月'+d+'日（'+w+'）';
 if(len==='week')return y+'年'+(m+1)+'月'+d+'日〜'+(m1===m?'':(m1+1)+'月')+d1+'日';
 return y+'年'+(m+1)+'月'+(len==='month'?'':'〜'+(y1===y?'':y1+'年')+(m1+1)+'月');
}

// The expense report (Jobber's Expenses report) as a CSV for the accounting program: one row per expense in the period
// and filters shown, the same columns in every business so an import set up once keeps working. Dates as DD/MM/YYYY
// and plain amounts, as the GST CSV of 集計レポート.
const ddmmyyyy=t=>{const {y,m,d}=partsOf(t);return pad(d)+'/'+pad(m)+'/'+y;};
const payer=x=>byCompany(x)?'会社':byName(x);
const csvLines=list=>[['日付（Date）','支払った人（Paid by）','種類（Item）','勘定科目（Account code）','支払先（Supplier）','金額（Amount）','GST（Tax amount）','受付番号（Job #）','状況（Status）'],
 ...[...list].sort((a,b)=>a.t-b.t).map(x=>[ddmmyyyy(x.t),payer(x),x.kind,x.code||'',x.vendor||'',x.sum.toFixed(2),gstOf(x).toFixed(2),x.no||'',soloStaff()?'':STATES[x.state]?.[0]||''])];

export function roughExpensesView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-rx rough-expenses'}),bar=el('div',{class:'rough-rep-bar rx-bar'}),body=el('div',{class:'rough-rep-body'});
 const solo=soloStaff(),admin=isAdmin(role),all=admin||solo,today=dayOf(NOW);
 // card: the number pressed; flt: 絞り込み.
 const EMPTY={who:'',kind:'',state:'',car:'',team:'',receipt:''},view={len:'month',day:today,card:'',flt:{...EMPTY,car:CARS.includes(query.get('car'))?query.get('car'):''}};
 const pager=listPager('sukimakun-preview-expenses-size',()=>paint());
 const again=()=>{pager.first();paint();},range=()=>rangeOf(view.len,view.day,today);
 const move=(day,len=view.len)=>{Object.assign(view,{day,len});again();};
 const toNow=()=>move(today,/^h/.test(view.len)?halfOf(today):view.len);
 const total=list=>round2(list.reduce((n,r)=>n+r.sum,0));
 const CARDS=all?{'':()=>true,me:r=>!byCompany(r),co:byCompany,wait:r=>r.state==='wait'}:{'':()=>true,wait:r=>r.state==='wait',fix:r=>r.state==='fix',paid:r=>r.state==='paid'};
 const match=(v,x)=>!v||(v==='-'?!x:x===v);
 const inPeriod=()=>{const [from,to]=range(),f=view.flt;return rows(me,role).filter(r=>dayOf(r.t)>=from&&dayOf(r.t)<=to&&match(f.kind,r.kind)&&match(f.car,r.car)&&match(f.team,r.team)&&(!f.who||(f.who==='co'?byCompany(r):!byCompany(r)&&r.by===f.who))&&(!f.state||r.state===f.state)&&(!f.receipt||(f.receipt==='yes')===!!r.receipt));};
 const shown=()=>inPeriod().filter(CARDS[view.card]);

 function periodPart(){
  const [from,to]=range(),word=el('span',{text:titleOf(view.len,from,to)}),head=periodHeading(word,()=>pickPeriod({under:head,at:()=>new Date((today>=from&&today<=to?today:from)+'T12:00'),today,
   isShown:d=>{const k=ymd(d.getFullYear(),d.getMonth(),d.getDate());return k>=from&&k<=to;},pick:d=>{const k=ymd(d.getFullYear(),d.getMonth(),d.getDate());move(k,/^h/.test(view.len)?halfOf(k):view.len);},now:()=>({word:NOW_WORD[view.len],at:new Date(today+'T12:00')})}));
  head.setAttribute('aria-label','期間を選ぶ：'+word.textContent);
  const [back,now,next]=stepButtons(n=>n?move(stepped(view.len,from,n)):toNow(),NOW_WORD[view.len]);markSteps(head,back,next);
  return el('div',{class:'rx-ctl'},head,back,next,now);
 }
 function filterButton(){const n=Object.values(view.flt).filter(Boolean).length,b=button(['絞り込み',n?el('i',{class:'rx-count',text:n}):null].filter(Boolean),()=>openBeside(b,filterDialog),{class:'rough-side','aria-haspopup':'dialog','aria-label':'絞り込み'+(n?'（'+n+'つ選択中）':'')});return b;}
 function filterDialog(){
  const list=rows(me,role),some=(values,name=v=>v)=>[['','すべて'],...values.map(v=>[v,name(v)])],f=view.flt;
  const kinds=[...new Set([...KINDS,...list.map(r=>r.kind)])],people=[...new Set(list.filter(r=>!byCompany(r)).map(r=>r.by))].sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
  const s={...(all&&!solo?{who:['支払った人',[...some(people,nameOf),['co','会社']]]}:{}),kind:['種類',some(kinds)],...(solo?{}:{state:['状況',[['','すべて'],...Object.entries(STATES).map(([k,[l]])=>[k,l])]]}),car:['車両',[...some(CARS),['-','なし']]],
   ...(all&&!solo?{team:['チーム',[...some(Object.keys(TEAMS)),['-','なし']]]}:{}),receipt:['領収書',[['','すべて'],['yes','あり'],['no','なし']]]};
  const boxes=Object.entries(s).map(([k,[label,options]])=>[k,label,listOf(options,f[k])]);
  roughDialog('絞り込み',el('div',{class:'rough-form'},boxes.map(([,label,x])=>field(label,x,600))),{width:348,saveLabel:'絞り込む',left:button('すべて外す',()=>{for(const [,,x] of boxes)x.value='';}),onSave(){view.flt={...EMPTY,...Object.fromEntries(boxes.map(([k,,x])=>[k,x.value]))};again();}});
 }
 // The numbers of the period; pressed, the list is only those, and pressed again all of them.
 function strip(list){
  const count=k=>list.filter(CARDS[k]).length,sum=k=>money(total(list.filter(CARDS[k])));
  const cells=all?[['','合計',sum('')],['me','本人の立替え',sum('me')],['co','会社の支払い',sum('co')],...(solo?[]:[['wait','確認待ち',count('wait')+'件',count('wait')>0]])]
   :[['','立替えの合計',sum('')],['wait','確認待ち',count('wait')+'件'],['fix','修正依頼',count('fix')+'件',count('fix')>0],['paid','支払い済み',count('paid')+'件']];
  return el('div',{class:'rx-strip',style:'--n:'+cells.length},cells.map(([k,label,value,hot])=>button([el('span',{class:'rx-cell-name',text:label}),el('b',{class:hot?'is-hot':'',text:value})],()=>{view.card=view.card===k?'':k;again();},{class:'rx-cell'+(k&&k===view.card?' is-on':''),'aria-pressed':String(k===view.card)})));
 }
 const openRow=r=>detailDialog(r.own||r,me,role,paint);
 const itemRow=r=>el('tr',{},el('td',{},dateCell(r.t)),el('td',{},clipText(r.kind)),el('td',{class:'is-num is-strong',text:money(r.sum)}),el('td',{},clipText(payer(r))),el('td',{},r.no?el('a',{href:workHref(role,r.no),text:r.no}):dash()),
  el('td',{class:!r.receipt&&needsInvoice(r)?'is-need':'',text:r.receipt?'あり':'なし'}),solo?null:el('td',{},stateNode(r)),
  el('td',{class:'rough-exp-act'},admin&&!solo&&r.state==='wait'?button('確認',()=>openRow(r),{class:'rough-side','aria-label':payer(r)+'の'+r.kind+'を確認'}):button(icon('eye'),()=>openRow(r),{class:'rough-icon-button','aria-label':'明細を開く',title:'明細を開く'})));
 const itemTable=list=>sheet([['支払日','',118],['種類','',140],['金額','is-num',118],['支払った人','',solo?240:140],['受付番号','',solo?180:146],['領収書','',84],...(solo?[]:[['状況']]),['','',solo?undefined:84]],list.map(itemRow),{empty:'この条件の経費はありません。',min:940});
 // A half and a year are one row a month; a month opens its list.
 function monthTable(list){
  const [from,to]=range(),[y,m]=numbers(from),[y1,m1]=numbers(to),n=(y1-y)*12+m1-m+1;
  const line=i=>{const first=ymd(y,m+i,1),mine=list.filter(r=>dayOf(r.t).slice(0,7)===first.slice(0,7)),part=f=>money(total(mine.filter(f)));
   return el('tr',{},el('td',{},button(Number(first.slice(5,7))+'月',()=>move(first,'month'),{class:'rx-link'})),el('td',{class:'is-num',text:mine.length}),...(all?[el('td',{class:'is-num',text:part(CARDS.me)}),el('td',{class:'is-num',text:part(CARDS.co)})]:[]),el('td',{class:'is-num is-strong',text:part(()=>true)}));};
  return sheet([['月','',180],['件数','is-num',130],...(all?[['本人の立替え','is-num'],['会社の支払い','is-num']]:[]),['合計','is-num']],[...Array(n).keys()].map(line),{min:700});
 }
 function paint(){
  const list=inPeriod(),rowsNow=list.filter(CARDS[view.card]),months=byMonths(view.len)&&!view.card&&!view.flt.state&&!view.flt.receipt;
  bar.replaceChildren(periodPart(),el('div',{class:'rx-ends'},partSwitch(LENGTHS,view.len,len=>move(view.day,len),'期間の長さ'),filterButton()));
  body.replaceChildren(el('article',{class:'rx-box rough-exp-sheet'},strip(list),months?monthTable(list):itemTable(pager.cut(rowsNow))),...(months||rowsNow.length<=25?[]:[pager.node]));
 }
 node.append(bar,body);paint();
 const csv=el('div',{class:'rough-rep-headcsv'},button([icon('file-csv'),' CSV'],()=>downloadCsv('経費_'+range().join('_')+'.csv',csvLines(shown())),{class:'rough-side','aria-label':'CSVを出力',title:'CSVを出力'}));
 const add=(preset={})=>expenseDialog(null,me,paint,{preset,admin:all});
 const open=query.get('id'),x=open&&recordOf(open);if(x&&canSeeExpense(x,me,role))queueMicrotask(()=>detailDialog(x,me,role,paint));
 if(query.get('apply')==='1')queueMicrotask(()=>add({car:view.flt.car}));
 const onChange=()=>paint();addEventListener('rough-expenses',onChange);
 return {title:'経費',titleIcon:'receipt',headerExtra:csv,node,refresh:onChange,add:()=>add(),addLabel:'経費を追加',mount(){},dispose(){removeEventListener('rough-expenses',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

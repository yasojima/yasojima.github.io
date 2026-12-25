// Things with an expiry date, shared by 車両の整備, 資格・許可証, 事業所の登録書類, 設定 (資格による割り当て)
// and the dashboard. In production they are kept per vendor on the server and the reminders go out from
// there; the sample keeps them in this browser tab. Files chosen in the sample stay only while the page is open.
const STORE='sukimakun-preview-assets-5';
const pad=n=>String(n).padStart(2,'0');
export const ymdOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The sample's today (the same moment as 予約一覧).
import {sampleToday} from './rough-map-sample.js';
export const TODAY=sampleToday('2026-12-07');
// A day in words: 2026/12/7.
export const dayText=s=>s?s.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1/$2/$3'):'—';
// The same day n months on, the last day of a month that has no such day.
const addMonths=(s,n)=>{const d=new Date(s+'T12:00'),day=d.getDate();d.setMonth(d.getMonth()+n);if(d.getDate()!==day)d.setDate(0);return ymdOf(d);};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ymdOf(d);};
// How close a due date is: the reminders go out 6, 3 and 1 month before (仕様：車両の整備5・資格・許可証).
export function dueState(due,today=TODAY){
 if(!due)return {key:'none',label:'期限なし',cls:''};
 if(due<today)return {key:'over',label:'期限切れ',cls:'is-over'};
 if(due<=addMonths(today,1))return {key:'m1',label:'残り1か月以内',cls:'is-soon'};
 if(due<=addMonths(today,3))return {key:'m3',label:'残り3か月以内',cls:'is-soon'};
 if(due<=addMonths(today,6))return {key:'m6',label:'残り6か月以内',cls:'is-near'};
 return {key:'ok',label:'期限内',cls:'is-ok'};
}
// When the reminder of a due date came: 3 months and 1 month before, and the day after it (9:00).
export const dueSince=due=>{const k=dueState(due).key,d=new Date(k==='over'?due+'T09:00':addMonths(due,k==='m1'?-1:-3)+'T09:00');if(k==='over')d.setDate(d.getDate()+1);return +d;};
export const alerting=due=>['over','m1','m3'].includes(dueState(due).key);

// 車両の整備. Each vehicle has items with a due date (登録・保険・点検など), 未完了 or 完了 (2026-12-25: 更新済み and 完了 are one). 完了 is for the
// period now: it goes back to 未完了 by itself when the reminder of the next due date comes (itemDone), so nothing is ever 完了 and 期限切れ.
export const ITEM_STATES={todo:'未完了',done:'完了'};
// How far the reminders of a due date have come: none, 3 months, 1 month, 1 week or past. The week is only for an item done with its next
// date already within the month (a monthly check): it stays 完了 until then, as Fleetio asks for a reminder shorter than the interval
// ("ALWAYS be due soon" otherwise, https://help.fleetio.com/en_US/service-reminder-reset-troubleshooting ).
const WEEK=7,stage=(due,on=TODAY)=>!due?0:due<=addDays(on,WEEK)?3:({m3:1,m1:2})[dueState(due,on).key]||0;
// base: the day it was made 完了. A reminder that would come within a week of it is passed over for the next one, so a monthly check
// done a few days early does not fall back the day after.
const baseOf=it=>it.base||it.last,firstStage=(it,on)=>stage(it.due,addDays(baseOf(it)||on,WEEK));
export const itemDone=(it,on=TODAY)=>it.state==='done'&&stage(it.due,on)<3&&stage(it.due,on)<=firstStage(it,on);
// The notice of an item stands for its last week, not for the 3 months or the month before.
const inWeek=it=>it.state==='done'&&!!baseOf(it)&&firstStage(it)>1&&dueState(it.due).key==='m1';
// When its notice came: a week before, or the day it was done when that is later (dueSince for the rest).
export const itemSince=it=>{if(!inWeek(it))return dueSince(it.due);const w=addDays(it.due,-WEEK);return +new Date((w>baseOf(it)?w:baseOf(it))+'T09:00');};
export const itemState=it=>ITEM_STATES[itemDone(it)?'done':'todo'];
// The vehicle's name without the number plate in brackets at its end: the plate has its own column.
export const carName=v=>v.label.endsWith('（'+v.plate+'）')&&v.label.slice(0,-v.plate.length-2)||v.label;
const VEHICLES=[
 {id:'V-0001',label:'軽トラ（AB12CD）',maker:'Suzuki',model:'Carry',plate:'AB12CD',from:'2025-01-20',items:[
  {name:'登録（Rego）',due:'2027-01-19',last:'2026-01-20',state:'todo'},{name:'強制保険（CTP）',due:'2027-01-19',last:'2026-01-20',state:'todo'},{name:'安全点検（Pink Slip）',due:'2026-12-20',last:'2025-12-18',state:'todo'}]},
 {id:'V-0002',label:'1トン車（EF34GH）',maker:'Toyota',model:'HiAce',plate:'EF34GH',from:'2025-06-02',items:[
  {name:'登録（Rego）',due:'2027-06-01',last:'2026-06-02',state:'done'},{name:'強制保険（CTP）',due:'2027-06-01',last:'2026-06-02',state:'done'},{name:'定期点検（オイル・ブレーキ）',due:'2026-11-30',last:'2026-05-28',state:'todo'}]},
 {id:'V-0003',label:'2トン車（JK56LM）',maker:'Isuzu',model:'NLR',plate:'JK56LM',from:'2026-03-10',items:[
  {name:'登録（Rego）',due:'2027-03-09',last:'2026-03-10',state:'done'},{name:'強制保険（CTP）',due:'2027-03-09',last:'2026-03-10',state:'done'},{name:'重量車の点検（HVIS）',due:'2027-11-11',last:'2026-11-12',state:'done'}]},
 // Four more (7 vehicles, 21 due items: the size of a larger business). Their names share no word with the first three,
 // so スキマくんAI still tells 1トン車・2トン車・軽トラ apart in an expense.
 {id:'V-0004',label:'4トン車（NQ90RS）',maker:'Isuzu',model:'FRR',plate:'NQ90RS',from:'2025-09-01',items:[
  {name:'登録（Rego）',due:'2027-08-31',last:'2026-09-01',state:'done'},{name:'強制保険（CTP）',due:'2027-08-31',last:'2026-09-01',state:'done'},{name:'重量車の点検（HVIS）',due:'2027-04-14',last:'2026-04-12',state:'done'}]},
 {id:'V-0005',label:'ダンプ（TU12VW）',maker:'Hino',model:'300',plate:'TU12VW',from:'2025-04-14',items:[
  {name:'登録（Rego）',due:'2027-04-13',last:'2026-04-14',state:'done'},{name:'強制保険（CTP）',due:'2027-04-13',last:'2026-04-14',state:'done'},{name:'定期点検（オイル・ブレーキ）',due:'2027-05-30',last:'2026-11-28',state:'done'}]},
 {id:'V-0006',label:'クレーン車（XY34ZA）',maker:'Fuso',model:'Canter',plate:'XY34ZA',from:'2026-05-03',items:[
  {name:'登録（Rego）',due:'2027-05-02',last:'2026-05-03',state:'done'},{name:'強制保険（CTP）',due:'2027-05-02',last:'2026-05-03',state:'done'},{name:'クレーンの点検（年次）',due:'2027-10-20',last:'2026-10-21',state:'done'}]},
 {id:'V-0007',label:'ユート（BC56DE）',maker:'Ford',model:'Ranger',plate:'BC56DE',from:'2025-08-11',items:[
  {name:'登録（Rego）',due:'2027-08-10',last:'2026-08-11',state:'done'},{name:'強制保険（CTP）',due:'2027-08-10',last:'2026-08-11',state:'done'},{name:'安全点検（Pink Slip）',due:'2027-07-28',last:'2026-07-29',state:'done'}]},
];
// 資格・許可証: each staff member's licences and certificates.
const LICENCES=[
 {id:'L-01',who:'Alex Morgan',name:'運転免許（NSW）',number:'NSW 1234 5678',due:'2029-04-12'},
 {id:'L-02',who:'Alex Morgan',name:'冷媒取扱免許（ARCtick）',number:'L123456',due:'2027-02-28'},
 {id:'L-03',who:'Priya Nair',name:'運転免許（NSW）',number:'NSW 2345 6789',due:'2027-01-05'},
 {id:'L-04',who:'Marcus Bell',name:'運転免許（NSW）',number:'NSW 3456 7890',due:'2026-11-30'},
 {id:'L-05',who:'Marcus Bell',name:'建設現場の安全講習（White Card）',number:'WC-778812',due:''},
 {id:'L-06',who:'Kevin Doyle',name:'運転免許（NSW）',number:'NSW 4567 8901',due:'2028-08-19'},
 // 14 more (20 in all, the size of a larger business). Zoe Clarke has none yet: 予約一覧 still marks someone without one.
 {id:'L-07',who:'Liam Walker',name:'運転免許（NSW）',number:'NSW 5678 9012',due:'2027-07-20'},
 {id:'L-08',who:'Olivia Chen',name:'運転免許（NSW）',number:'NSW 6789 0123',due:'2030-05-03'},
 {id:'L-09',who:'Olivia Chen',name:'冷媒取扱免許（ARCtick）',number:'L234567',due:'2027-06-28'},
 {id:'L-10',who:'Noah Patel',name:'運転免許（NSW）',number:'NSW 7890 1234',due:'2029-09-11'},
 {id:'L-11',who:'Noah Patel',name:'重量車の運転免許（HR）',number:'NSW 7890 1234 HR',due:'2029-09-11'},
 {id:'L-12',who:'Mia Thompson',name:'運転免許（NSW）',number:'NSW 8901 2345',due:'2028-01-30'},
 {id:'L-13',who:'Ethan Brooks',name:'運転免許（NSW）',number:'NSW 9012 3456',due:'2027-11-08'},
 {id:'L-14',who:'Ethan Brooks',name:'フォークリフトの免許（LF）',number:'LF-0098812',due:'2026-11-20'},
 {id:'L-15',who:'Ava Nguyen',name:'運転免許（NSW）',number:'NSW 0123 4567',due:'2031-03-15'},
 {id:'L-16',who:'Lucas Reid',name:'運転免許（NSW）',number:'NSW 1357 2468',due:'2027-06-22'},
 {id:'L-17',who:'Chloe Martin',name:'運転免許（NSW）',number:'NSW 2468 1357',due:'2028-10-04'},
 {id:'L-18',who:'Jack Wilson',name:'運転免許（NSW）',number:'NSW 3579 4680',due:'2029-12-01'},
 {id:'L-19',who:'Grace Kim',name:'運転免許（NSW）',number:'NSW 4680 3579',due:'2027-04-09'},
 {id:'L-20',who:'Henry Scott',name:'建設現場の安全講習（White Card）',number:'WC-801123',due:''},
];
// 資格による割り当て (設定): a service needs these licences. A person without a valid one is marked
// in 予約一覧's choices (warning only; whether to forbid it is still to be decided).
const RULES=[
 {id:'q1',service:'エアコンの取り外し・取り付け',licence:'冷媒取扱免許（ARCtick）'},
 {id:'q2',service:'不用品回収',licence:'運転免許（NSW）'},
];
// 事業所の登録書類: the business's own papers, by department, each with its versions (newest last).
const DEPTS=['経理部','総務部','営業部','現場','全社共通'];
// 20 papers, the size of a business with several departments (not a handful that always fits the first view).
const doc=(id,dept,name,...versions)=>({id,dept,name,versions:versions.map(([number,filed,due,file,memo='',photo=false])=>({number,filed,due,memo,file,...(photo?{photo:true}:{})}))});
const DOCS=[
 doc('D-01','総務部','ABN（オーストラリアの事業者番号）の取得',['12 345 678 901','2024-07-01','','abn-registration.pdf']),
 doc('D-02','経理部','GST（消費税）の申請',['12 345 678 901','2024-07-15','','gst-registration.pdf']),
 doc('D-03','総務部','事業者名の登録（ASIC Business name）',['BN 98765432','2024-03-02','2027-03-01','business-name.pdf']),
 doc('D-04','総務部','賠償責任保険の証書（Public Liability）',['PL-2025-0091','2025-12-20','2026-12-19','public-liability-2025.pdf','更新の見積もりを依頼済み'],['PL-2026-0144','2026-12-05','2027-12-19','public-liability-2026.pdf']),
 doc('D-05','全社共通','労災保険の証書（icare）',['WC-903311','2026-06-30','2027-06-30','workers-comp.pdf']),
 doc('D-06','','廃棄物の運搬の届出（EPA）',['EPA-T-55102','2025-02-10','2027-02-09','epa-transport.jpg','',true]),
 doc('D-07','総務部','車両保険の証書（Commercial Motor）',['CM-447120','2026-01-01','2026-12-31','commercial-motor.pdf','3台分をまとめた契約']),
 doc('D-08','総務部','事務所の火災保険の証書（Business Insurance）',['BI-2026-3381','2026-08-16','2027-08-15','business-insurance.pdf']),
 doc('D-09','総務部','事務所・倉庫の賃貸契約',['LS-2023-118','2023-04-01','2028-03-31','office-lease.pdf']),
 doc('D-10','現場','産業廃水の許可（Council Trade waste）',['TW-2025-0412','2025-12-01','2026-11-30','trade-waste.jpg','',true]),
 doc('D-11','現場','アスベスト除去の免許（SafeWork NSW Class B）',['ASB-B-20231','2024-05-21','2027-05-20','asbestos-class-b.pdf']),
 doc('D-12','経理部','給与税の登録（Revenue NSW Payroll tax）',['PT-1188203','2025-07-01','','payroll-tax.pdf']),
 doc('D-13','経理部','年金基金の登録（Super の受け入れ先）',['USI 12345678901001','2024-07-01','','super-fund.pdf']),
 doc('D-14','全社共通','労働安全衛生の方針（WHS policy）',['WHS-2025','2025-02-01','2026-01-31','whs-policy-2025.pdf'],['WHS-2026','2026-02-01','2027-01-31','whs-policy.pdf','年に1回見直す']),
 doc('D-15','営業部','個人情報の取り扱いの方針（Privacy policy）',['PRV-03','2026-04-10','','privacy-policy.pdf']),
 doc('D-16','現場','冷媒の取扱業者の許可（ARCtick）',['AU-27880','2024-10-01','2027-09-30','refrigerant-authorisation.jpg','',true]),
 doc('D-17','経理部','廃棄物の課徴金の登録（Waste levy）',['WL-55019','2026-07-02','2027-07-01','waste-levy.pdf']),
 doc('D-18','経理部','銀行口座の確認書',['BSB 062-000','2024-06-20','','bank-confirmation.pdf']),
 doc('D-19','総務部','倉庫の防火の届出（Fire safety statement）',['FSS-2026-207','2026-04-13','2027-04-12','fire-safety.pdf']),
 doc('D-20','現場','電気工事の業者免許（Electrical contractor）',['EC-301144','2023-12-03','2026-12-02','electrical-contractor.pdf','更新の申請を出した。新しい証書を待っている']),
];
const fresh=()=>({vehicles:VEHICLES.map(v=>({...v,items:v.items.map(it=>({...it,upd:{at:it.last+'T17:20',who:'Alex Morgan',list:[{name:'点検・手続きをした日',from:'',to:dayText(it.last)},{name:'期限',from:'',to:dayText(it.due)}]}}))})),licences:LICENCES.map(l=>({...l,file:'certificate-'+l.id.toLowerCase()+'.pdf'})),rules:structuredClone(RULES),docs:structuredClone(DOCS),depts:[...DEPTS],vehicleImports:[],licenceImports:[],docImports:[],next:100});
export const assets=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
export const keepAssets=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(assets));}catch{/* kept until reload */}dispatchEvent(new Event('rough-assets'));};
export const nextId=prefix=>prefix+String(assets.next++).padStart(4,'0');
// Files chosen in the sample (certificates, documents): only while the page is open.
export const files=new Map();
// A photo is also read as data:, the only address the page's rules let a picture have.
export function keepFile(key,file){const x={name:file.name,file,url:URL.createObjectURL(file)};files.set(key,x);
 if(file.type?.startsWith('image/'))x.wait=new Promise(ok=>{const r=new FileReader();r.onload=()=>{x.src=r.result;delete x.wait;ok();};r.onerror=ok;r.readAsDataURL(file);});return x;}
// 「見本を最初に戻す」 (rough-sample-reset): the vehicles, licences, rules and documents start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}files.clear();Object.assign(assets,fresh());dispatchEvent(new Event('rough-assets'));});

// The vehicles' names, as 予約一覧 and 経費 choose them (kept in step when a vehicle is added, renamed or removed). A booking and an expense
// keep the vehicle by this name, so a new plate goes through all of them (syncCars in rough-vehicles-view.js). It starts as the names the
// samples were made with, so what their history says of a vehicle stays as it was then.
// The samples' own vehicles, by the names they are written with: a vehicle deleted since does not hand its place to the next one.
export const SAMPLE_CARS=VEHICLES.map(v=>v.label);
export const CARS=assets.vehicles.map(v=>v.was?.[0]||v.label);
// A vehicle by its name now, else by one it had before (was).
export const vehicleOf=label=>assets.vehicles.find(v=>v.label===label)||assets.vehicles.find(v=>v.was?.includes(label));
// The name of a vehicle in a link kept from before: its name today, or the last one of a vehicle that was removed.
export const carNameNow=car=>vehicleOf(car)?.label||assets.formerVehicles?.find(v=>v.was.includes(car))?.label||car||'';
export const vehicleLabels=()=>assets.vehicles.map(v=>v.label);
// 資格・車両 is one section with two tabs (/licenses/?tab=vehicles) and 会社の書類 its own (/company-documents/), rough-due-view.js. The
// links of the dashboard, the bell, the chat and スキマくんAI come from here.
export const DUE_TABS=[['licences','スタッフの資格'],['vehicles','車両']];
export const dueHref=(tab,extra={})=>(tab==='docs'?'#/company-documents/?':'#/licenses/?')+new URLSearchParams({rough:'1',...(tab==='vehicles'?{tab}:{}),...extra});
export const vehicleHref=id=>dueHref('vehicles',{id});
// The most urgent item of a vehicle (for the list).
export const worstItem=v=>[...v.items].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
// Items that need attention: due within 3 months or past due, and not 完了 for this period.
export function vehicleAlerts(){
 const out=[];
 for(const v of assets.vehicles)for(const it of v.items){
  const s=dueState(it.due);if(!alerting(it.due)||itemDone(it))continue;
  out.push({v,it,text:v.label+'：'+it.name+(s.key==='over'?'の期限が切れています':'の期限まで'+(inWeek(it)?'1週間':s.label.replace(/^残り|以内$/g,''))+'を切りました'),late:s.key==='over'});
 }
 return out;
}

// The staff list changed: a new name takes the person's licences along; one taken off keeps the record apart, out of the lists and the notices.
export function moveLicences(from,to){let n=0;for(const l of assets.licences)if(l.who===from){l.who=to;n++;}if(n)keepAssets();}
export function leaveLicences(who,id){const gone=assets.licences.filter(l=>l.who===who);if(!gone.length)return;
 assets.formerLicences=[...(assets.formerLicences||[]),...gone.map(l=>({...l,staff:id}))];assets.licences=assets.licences.filter(l=>l.who!==who);keepAssets();}
export const licencesOf=who=>assets.licences.filter(l=>l.who===who);
// Who may change a licence: 管理者権限以上 (or one person) everyone's, the others only their own.
export const canEditLicence=(role,me,who,one=false)=>one||role==='company_admin'||who===me;
// The save rules of a licence, and its save: one place for 資格・許可証's window and スキマくんAI.
// next: {who, name, number, due}; file: a certificate chosen in this page (kept only while it is open).
const realDay=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T12:00');return !isNaN(d)&&ymdOf(d)===s;};
export const licenceProblems=({name,due})=>[
 !String(name||'').trim()&&['name','資格・免許を選んでください。'],
 due&&!realDay(due)&&['due','期限の日付が正しくありません。'],
].filter(Boolean);
// A name or a plate however it was typed: full width, spaces, hyphens and capitals make no difference.
export const plain=s=>s.normalize('NFKC').replace(/[\s\-‐－]/g,'').toUpperCase();
// One line for each licence of a person: another line with the same name is refused, and its own line is updated instead.
export const SAME_LICENCE='この資格・免許は、もう登録されています。一覧の「…」の「編集」で更新してください。';
export const sameLicence=({who,name},self=null)=>assets.licences.some(l=>l!==self&&l.who===who&&l.name===name);
// The line that counts when kept or imported data still has several: one without a due date, else the latest.
export const licenceOf=(who,name)=>assets.licences.filter(l=>l.who===who&&l.name===name).sort((a,b)=>(b.due||'9999').localeCompare(a.due||'9999'))[0]||null;
export function saveLicence(l,next,file=null){
 if(l)Object.assign(l,next);else{l={id:nextId('L-'),...next};assets.licences.push(l);}
 if(file){const old=files.get(l.id);if(old)URL.revokeObjectURL(old.url);keepFile(l.id,file);l.file=file.name;}
 keepAssets();return l;
}
export function licenceAlerts(who=null){
 return assets.licences.filter(l=>(!who||l.who===who)&&alerting(l.due)).map(l=>({l,text:l.who+'：'+l.name+(dueState(l.due).key==='over'?'の期限が切れています':'の期限まで'+dueState(l.due).label.replace(/^残り(.*)以内$/,'$1を切りました')),late:dueState(l.due).key==='over'}));
}
// What a person lacks for a service on a date: [] when fine. Used by 予約一覧's assignment choices.
export function lacksFor(who,service,date){
 const need=assets.rules.filter(r=>service&&service.includes(r.service)).map(r=>r.licence);
 return [...new Set(need)].map(name=>{const l=licenceOf(who,name);return !l?{name,due:null}:l.due&&l.due<date?{name,due:l.due}:null;}).filter(Boolean);
}
export const missingFor=(who,service,date)=>lacksFor(who,service,date).map(x=>x.name+(x.due?'の期限切れ':'がない'));
// What of a vehicle is out of date on the work day (an item whose due date is before it).
export function vehicleLapsed(label,date){
 const v=vehicleOf(label);return v?v.items.filter(it=>it.due&&it.due<date).map(it=>({name:it.name,due:it.due})):[];
}
export const licenceNames=(but=null)=>[...new Set([...assets.licences.filter(l=>l!==but).map(l=>l.name),...assets.rules.map(r=>r.licence)])].sort();

export const latest=d=>d.versions[d.versions.length-1];
export const deptOf=d=>d.dept||'部署未設定';
export function docAlerts(){
 return assets.docs.filter(d=>alerting(latest(d).due)).map(d=>({d,text:d.name+(dueState(latest(d).due).key==='over'?'の期限が切れています':'の期限まで'+dueState(latest(d).due).label.replace(/^残り(.*)以内$/,'$1を切りました')),late:dueState(latest(d).due).key==='over'}));
}

// A photo becomes an A4 PDF for submitting, keeping its orientation and proportions; the original stays.
// Done in this browser (no outside service). The image is read as a data URL (the page's rules allow
// data: images, not blob:), drawn to a canvas, saved as JPEG and placed in a one-page PDF.
export async function photoToPdf(file){
 const dataUrl=await new Promise((ok,ng)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>ng(r.error);r.readAsDataURL(file);});
 const img=await new Promise((ok,ng)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ng(new Error('写真を読み込めませんでした。'));i.src=dataUrl;});
 const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);
 const jpeg=Uint8Array.from(atob(c.toDataURL('image/jpeg',0.9).split(',')[1]),ch=>ch.charCodeAt(0));
 const land=img.naturalWidth>img.naturalHeight,W=land?842:595,H=land?595:842,m=24;
 const k=Math.min((W-2*m)/img.naturalWidth,(H-2*m)/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k,x=(W-w)/2,y=(H-h)/2;
 const draw=`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
 const enc=new TextEncoder(),parts=[],offsets=[];let size=0;
 const put=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);size+=b.length;};
 const obj=(n,body,stream)=>{offsets[n]=size;put(n+' 0 obj\n'+body);if(stream){put('\nstream\n');put(stream);put('\nendstream');}put('\nendobj\n');};
 put('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
 obj(4,`<< /Type /XObject /Subtype /Image /Width ${img.naturalWidth} /Height ${img.naturalHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,jpeg);
 obj(5,`<< /Length ${draw.length} >>`,draw);
 const xref=size;put('xref\n0 6\n0000000000 65535 f \n'+[1,2,3,4,5].map(n=>String(offsets[n]).padStart(10,'0')+' 00000 n \n').join(''));
 put(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'});
}

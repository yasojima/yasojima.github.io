// Things with an expiry date, shared by 車両の整備, 資格・許可証, 事業所の登録書類, 設定 (資格による割り当て)
// and the dashboard. In production they are kept per vendor on the server and the reminders go out from
// there; the sample keeps them in this browser tab. Files chosen in the sample stay only while the page is open.
const STORE='sukimakun-preview-assets-1';
const pad=n=>String(n).padStart(2,'0');
export const ymdOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The sample's today (the same moment as 予約一覧).
export const TODAY='2026-12-07';
const addMonths=(s,n)=>{const d=new Date(s+'T12:00');d.setMonth(d.getMonth()+n);return ymdOf(d);};
// How close a due date is: the reminders go out 6, 3 and 1 month before (仕様：車両の整備5・資格・許可証).
export function dueState(due,today=TODAY){
 if(!due)return {key:'none',label:'期限なし',cls:''};
 if(due<today)return {key:'over',label:'期限切れ',cls:'is-over'};
 if(due<=addMonths(today,1))return {key:'m1',label:'1か月以内',cls:'is-soon'};
 if(due<=addMonths(today,3))return {key:'m3',label:'3か月以内',cls:'is-soon'};
 if(due<=addMonths(today,6))return {key:'m6',label:'6か月以内',cls:'is-near'};
 return {key:'ok',label:'期限内',cls:'is-ok'};
}
export const alerting=due=>['over','m1','m3'].includes(dueState(due).key);

// 車両の整備. Each vehicle has items with a due date (登録・保険・点検など). The item's work state is
// 未実施 (not done for this period), 更新済み (renewed: a new due date was entered) or 完了 (done).
export const ITEM_STATES={todo:'未実施',renewed:'更新済み',done:'完了'};
const VEHICLES=[
 {id:'V-0001',label:'軽トラ（AB12CD）',maker:'Suzuki',model:'Carry',plate:'AB12CD',from:'2026-01-20',items:[
  {name:'登録（Rego）',due:'2027-01-19',last:'2026-01-20',state:'todo'},{name:'強制保険（CTP）',due:'2027-01-19',last:'2026-01-20',state:'todo'},{name:'安全点検（Pink Slip）',due:'2026-12-20',last:'2025-12-18',state:'todo'}]},
 {id:'V-0002',label:'1トン車（EF34GH）',maker:'Toyota',model:'HiAce',plate:'EF34GH',from:'2026-06-02',items:[
  {name:'登録（Rego）',due:'2027-06-01',last:'2026-06-02',state:'renewed'},{name:'強制保険（CTP）',due:'2027-06-01',last:'2026-06-02',state:'renewed'},{name:'定期点検（オイル・ブレーキ）',due:'2026-11-30',last:'2026-05-28',state:'todo'}]},
 {id:'V-0003',label:'2トン車（JK56LM）',maker:'Isuzu',model:'NLR',plate:'JK56LM',from:'2026-03-10',items:[
  {name:'登録（Rego）',due:'2027-03-09',last:'2026-03-10',state:'renewed'},{name:'強制保険（CTP）',due:'2027-03-09',last:'2026-03-10',state:'renewed'},{name:'重量車の点検（HVIS）',due:'2026-11-15',last:'2025-11-14',state:'done'}]},
];
// 資格・許可証: each staff member's licences and certificates.
const LICENCES=[
 {id:'L-01',who:'Alex Morgan',name:'運転免許（NSW）',number:'NSW 1234 5678',due:'2029-04-12'},
 {id:'L-02',who:'Alex Morgan',name:'冷媒取扱免許（ARCtick）',number:'L123456',due:'2027-02-28'},
 {id:'L-03',who:'Priya Nair',name:'運転免許（NSW）',number:'NSW 2345 6789',due:'2027-01-05'},
 {id:'L-04',who:'Marcus Bell',name:'運転免許（NSW）',number:'NSW 3456 7890',due:'2026-11-30'},
 {id:'L-05',who:'Marcus Bell',name:'建設現場の安全講習（White Card）',number:'WC-778812',due:''},
 {id:'L-06',who:'Kevin Doyle',name:'運転免許（NSW）',number:'NSW 4567 8901',due:'2028-08-19'},
];
// 資格による割り当て (設定): a service needs these licences. A person without a valid one is marked
// in 予約一覧's choices (warning only; whether to forbid it is still to be decided).
const RULES=[
 {id:'q1',service:'エアコンの取り外し・取り付け',licence:'冷媒取扱免許（ARCtick）'},
 {id:'q2',service:'不用品回収',licence:'運転免許（NSW）'},
 {id:'q3',service:'引っ越し',licence:'運転免許（NSW）'},
];
// 事業所の登録書類: the business's own papers, by department, each with its versions (newest last).
const DEPTS=['経理部','総務部','営業部','全社共通'];
const DOCS=[
 {id:'D-01',dept:'総務部',name:'ABN（オーストラリアの事業者番号）の取得',versions:[{number:'12 345 678 901',filed:'2024-07-01',due:'',memo:'',file:'abn-registration.pdf'}]},
 {id:'D-02',dept:'経理部',name:'GST（消費税）の申請',versions:[{number:'12 345 678 901',filed:'2024-07-15',due:'',memo:'',file:'gst-registration.pdf'}]},
 {id:'D-03',dept:'総務部',name:'賠償責任保険の証書（Public Liability）',versions:[{number:'PL-2025-0091',filed:'2025-12-20',due:'2026-12-19',memo:'更新の見積もりを依頼済み',file:'public-liability-2025.pdf'},{number:'PL-2026-0144',filed:'2026-12-05',due:'2027-12-19',memo:'',file:'public-liability-2026.pdf'}]},
 {id:'D-04',dept:'',name:'廃棄物の運搬の届出（EPA）',versions:[{number:'EPA-T-55102',filed:'2025-02-10',due:'2027-02-09',memo:'',file:'epa-transport.jpg',photo:true}]},
 {id:'D-05',dept:'全社共通',name:'労災保険の証書（icare）',versions:[{number:'WC-903311',filed:'2026-06-30',due:'2027-06-30',memo:'',file:'workers-comp.pdf'}]},
];
const fresh=()=>({vehicles:structuredClone(VEHICLES),licences:structuredClone(LICENCES),rules:structuredClone(RULES),docs:structuredClone(DOCS),depts:[...DEPTS],next:100});
export const assets=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
export const keepAssets=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(assets));}catch{/* kept until reload */}dispatchEvent(new Event('rough-assets'));};
export const nextId=prefix=>prefix+String(assets.next++).padStart(4,'0');
// Files chosen in the sample (certificates, documents): only while the page is open.
export const files=new Map();
// 「見本を最初に戻す」 (rough-sample-reset): the vehicles, licences, rules and documents start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}files.clear();Object.assign(assets,fresh());dispatchEvent(new Event('rough-assets'));});

// The vehicles' names, as 予約一覧 and 経費 choose them (kept in step when a vehicle is added or removed).
export const CARS=assets.vehicles.map(v=>v.label);
export const vehicleOf=label=>assets.vehicles.find(v=>v.label===label);
export const vehicleLabels=()=>assets.vehicles.map(v=>v.label);
export const vehicleHref=id=>'#/vehicles/?rough=1&id='+encodeURIComponent(id);
// The most urgent item of a vehicle (for the list).
export const worstItem=v=>[...v.items].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
// Items that need attention: due soon and not done, or overdue. A done item whose due date has passed
// may not have been renewed, so it is flagged too (仕様：車両の整備7).
export function vehicleAlerts(){
 const out=[];
 for(const v of assets.vehicles)for(const it of v.items){
  const s=dueState(it.due);
  if(s.key==='over')out.push({v,it,text:v.label+'：'+it.name+(it.state==='todo'?' の期限が切れています':' は完了済みですが、期限が古いままです（更新を確認）'),late:true});
  else if(alerting(it.due)&&it.state==='todo')out.push({v,it,text:v.label+'：'+it.name+' の期限まで'+s.label.replace('以内','を切りました'),late:false});
 }
 return out;
}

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
export function saveLicence(l,next,file=null){
 if(l)Object.assign(l,next);else{l={id:nextId('L-'),...next};assets.licences.push(l);}
 if(file){const old=files.get(l.id);if(old)URL.revokeObjectURL(old.url);files.set(l.id,{name:file.name,url:URL.createObjectURL(file)});l.file=file.name;}
 keepAssets();return l;
}
export function licenceAlerts(who=null){
 return assets.licences.filter(l=>(!who||l.who===who)&&alerting(l.due)).map(l=>({l,text:l.who+'：'+l.name+(dueState(l.due).key==='over'?' の期限が切れています':' の期限まで'+dueState(l.due).label.replace('以内','を切りました')),late:dueState(l.due).key==='over'}));
}
// What a person lacks for a service on a date: [] when fine. Used by 予約一覧's assignment choices.
export function lacksFor(who,service,date){
 const need=assets.rules.filter(r=>service&&service.includes(r.service)).map(r=>r.licence);
 return [...new Set(need)].map(name=>{const l=assets.licences.find(x=>x.who===who&&x.name===name);return !l?{name,due:null}:l.due&&l.due<date?{name,due:l.due}:null;}).filter(Boolean);
}
export const missingFor=(who,service,date)=>lacksFor(who,service,date).map(x=>x.name+(x.due?'の期限切れ':'がない'));
// What of a vehicle is out of date on the work day (an item not yet renewed whose due date is before it).
export function vehicleLapsed(label,date){
 const v=vehicleOf(label);return v?v.items.filter(it=>it.state==='todo'&&it.due&&it.due<date).map(it=>({name:it.name,due:it.due})):[];
}
export const licenceNames=()=>[...new Set([...assets.licences.map(l=>l.name),...assets.rules.map(r=>r.licence)])].sort();

export const latest=d=>d.versions[d.versions.length-1];
export const deptOf=d=>d.dept||'部署未設定';
export function docAlerts(){
 return assets.docs.filter(d=>alerting(latest(d).due)).map(d=>({d,text:d.name+(dueState(latest(d).due).key==='over'?' の期限が切れています':' の期限まで'+dueState(latest(d).due).label.replace('以内','を切りました')),late:dueState(latest(d).due).key==='over'}));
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

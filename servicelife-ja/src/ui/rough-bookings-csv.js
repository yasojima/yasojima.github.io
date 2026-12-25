import {importDialog,downloadCsv,norm} from './rough-csv.js';
import {CSV_FIELDS,people,sameCustomer,addImports,undoImport,batches} from './rough-customers-data.js';
import {phoneOk,phoneText,mailOk} from './rough-customers-detail.js';
import {customFields,fieldsFor,fieldText,servicePrices,closedOn,toast} from './rough-settings-view.js';
import {dialKey} from './rough-dial.js';
import {round2,csvSum} from './rough-cents.js';
import {countryRule} from './rough-country.js';
import {STAFF,TEAMS} from './rough-staff.js';
import {NOW,CARS,sampleBookings,sampleKey,freeFor,carFree,canWork,lengthOf,isAnytime,money,amount,taken,left,payOf,stateOf,teamOf,makeParts,csvAdd,csvDrop} from './rough-bookings-view.js';

// ---- 予約一覧のCSV ----
// Jobber's Import jobs (https://help.getjobber.com/en/articles/import-jobs/ ), by the 顧客名簿's part (rough-csv.js). Only what is still
// to be paid comes in as the booking's price: money the former system took is not a sale or a payment here. b.csv marks a
// booking that came in: it is fixed at once and paid after the work, whatever the vendor's payment timing (pre・depOf).
const KINDS=['個人宅','会社','その他の施設'],WHO='CSVの取り込み',MAX=1000,CHECK={add:'追加する',same:'追加しない',bad:'直しが必要'};
const wordsOf=(key,...more)=>[...CSV_FIELDS.find(([k])=>k===key)[2],...more];
const FIELDS=[['name','名前',wordsOf('name')],['first','名（First）',wordsOf('first')],['last','姓（Last）',wordsOf('last')],
 ['phone','電話番号',wordsOf('phone','client phone')],['mail','メール',wordsOf('mail','client email')],
 ['address','住所',wordsOf('address','full property address','property address','現場')],['street','通り',wordsOf('street')],['city','地域（Suburb）',wordsOf('city')],['state','州',wordsOf('state')],['postcode','郵便番号',wordsOf('postcode')],
 ['kind','現場の区分',['現場の区分','property type']],['service','サービス内容',['サービス内容','サービス','件名','job title','title','service']],
 ['date','予約日',['予約日','日付','start date','date']],['from','開始時刻',['開始時刻','時刻','start time','time']],['to','終了時刻',['終了時刻','end time']],
 ['staff','スタッフ',['スタッフ','担当','staff','assigned to']],['car','車両',['車両','vehicle','truck']],
 ['total','合計金額',['合計金額','金額','total price','total','amount']],['paid','受け取り済みの金額',['受け取り済みの金額','入金済み','paid','deposit','amount paid']],
 ['no','前の番号',['前の番号','仕事番号','job number','number']],['note','社内メモ',['社内メモ','メモ','notes','instructions']]];
const ownFields=()=>customFields('booking').filter(f=>f.type!=='area');
export const bookingFields=()=>[...FIELDS,...ownFields().map(f=>['cf:'+f.id,f.name,[norm(f.name)]])];

// --- reading one cell ---
const pad=n=>String(n).padStart(2,'0'),half=v=>String(v??'').normalize('NFKC').trim();
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const dayText=(y,m,d)=>{const x=new Date(y,m-1,d,12);return x.getMonth()===m-1&&x.getDate()===d?y+'-'+pad(m)+'-'+pad(d):null;};
// A date without its year is the one nearest to today.
const nearest=(m,d)=>{const y=new Date(NOW).getFullYear(),far=v=>Math.abs(new Date(v+'T12:00')-NOW);return [y-1,y,y+1].map(v=>dayText(v,m,d)).filter(Boolean).sort((a,b)=>far(a)-far(b))[0]||null;};
const NUMBERS=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/,monthFirst=()=>countryRule('dateOrder')==='md';
const inOrder=m=>monthFirst()?[+m[2],+m[1]]:[+m[1],+m[2]];
export function dateOf(raw){
 const v=half(raw);let m;
 if(m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(v)||/^(\d{4})年(\d{1,2})月(\d{1,2})日$/.exec(v))return dayText(+m[1],+m[2],+m[3]);
 if(m=NUMBERS.exec(v)){const [d,mo]=inOrder(m);return dayText(+m[3],mo,d);}
 if(m=/^(\d{1,2})月(\d{1,2})日$/.exec(v))return nearest(+m[1],+m[2]);
 if(m=/^(\d{1,2})[ -]([a-z]{3,9})\.?,?(?:[ -](\d{4}))?$/i.exec(v)){const mo=MONTHS.indexOf(m[2].slice(0,3).toLowerCase())+1;return mo?m[3]?dayText(+m[3],mo,+m[1]):nearest(mo,+m[1]):null;}
 return null;
}
// One row that can only be the other order (12/14/2026) tells that the whole file may be written so: 12/11 would be taken for the wrong day.
const otherOrder=dates=>dates.some(x=>{const m=NUMBERS.exec(half(x));if(!m)return false;const [d,mo]=inOrder(m);return mo>12&&d<=12;});
// Minutes from midnight: 9:30, 09:30:00, 1:30 PM, 9am.
export function timeOf(raw){
 const m=/^(\d{1,2})(?::(\d{2})(?::\d{2})?)?\s*(?:([ap])\.?m\.?)?$/i.exec(half(raw));if(!m||m[2]==null&&!m[3])return null;
 const h=+m[1],min=+(m[2]||0);if(min>59||h>(m[3]?12:23)||m[3]&&!h)return null;
 return (m[3]?h%12+(m[3].toLowerCase()==='p'?12:0):h)*60+min;
}
// Dollars. null: not an amount (a minus too).
export function sumOf(raw){const v=half(raw).replace(/^(?:AUD|A)?\s*\$\s*/i,'');return /^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(v)?round2(Number(v.replaceAll(',',''))):null;}
const YES=['はい','yes','y','true','1'],NO=['いいえ','no','n','false','0'];
function readFields(g,left){
 const out={};
 for(const f of ownFields()){const raw=g('cf:'+f.id);if(!raw)continue;const n=half(raw),x=norm(raw);
  const v=f.type==='bool'?YES.includes(x)?'yes':NO.includes(x)?'no':null:f.type==='select'?(f.options||[]).includes(raw)?raw:null:f.type==='number'?/^-?\d+(\.\d+)?$/.test(n)?Number(n):null:raw.slice(0,200);
  if(v==null)left.push('「'+f.name+'」の「'+raw+'」は入れられません');else out[f.id]=v;}
 return out;
}

// --- judging the rows ---
const contactKeys=v=>[dialKey(v.phone)&&'t'+dialKey(v.phone),norm(v.mail)&&'m'+norm(v.mail)].filter(Boolean).map(k=>norm(v.name)+'\n'+k);
const peopleOf=who=>teamOf(who)||[who],NO_WHO='割り当て未確定で入れます';
export function judgeBookings(rows,map){
 const all=people(),names=new Set(all.map(p=>norm(p.name))),services=new Map(servicePrices().map(s=>[norm(s.name),s.name])),today=dayOf(NOW);
 const flipped=map.date>=0&&otherOrder(rows.map(r=>r[map.date]));
 const byNo=new Map(),bySame=new Map(),same=(id,at,service)=>[id,at,norm(service)].join('\n');
 for(const b of sampleBookings()){const say='受付番号 '+b.no+' と同じ予約';if(b.at)bySame.set(same(b.id,b.at,b.service),say);
  // As it came in: a booking moved since is still the same row.
  if(b.csv){bySame.set(same(b.id,b.csv.at,b.csv.service),say);if(b.csv.no)byNo.set(norm(b.csv.no)+'\n'+b.csv.at,say);}}
 const fresh=new Map(),held=[];let made=0;
 return rows.map((r,i)=>{
  const g=k=>(map[k]>=0?r[map[k]]:'')?.trim()||'',why=[];
  const parts=[g('street'),g('city'),[g('state'),g('postcode')].filter(Boolean).join(' ')].filter(Boolean);
  const v={name:g('name')||[g('first'),g('last')].filter(Boolean).join(' '),phone:phoneText(g('phone')),mail:g('mail').split(/[,、;]/)[0].trim(),address:g('address')||parts.join(', '),
   service:services.get(norm(g('service')))||g('service'),no:g('no'),note:g('note'),staff:'',car:''};
  const bad=why=>({v,kind:'bad',why}),skip=why=>({v,kind:'same',why});
  const date=dateOf(g('date')),from=g('from')?timeOf(g('from')):0,to=g('to')?timeOf(g('to')):null,total=sumOf(g('total')),paid=g('paid')?sumOf(g('paid')):0,turned=flipped&&NUMBERS.test(half(g('date')));
  if(date&&from!=null&&!turned)v.at=date+'T'+pad(Math.floor(from/60))+':'+pad(from%60);
  if(total!=null&&paid!=null&&paid<=total)Object.assign(v,{total,paid,rest:round2(total-paid)});
  if(i>=MAX)return bad('1回に取り込めるのは、'+MAX+'行までです');
  if(!v.name)return bad('名前がありません');
  if(!v.phone&&!v.mail)return bad('電話番号もメールもありません');
  if(!phoneOk(v.phone))return bad('電話番号の形が違います');
  if(v.mail&&!mailOk(v.mail))return bad('メールの形が違います');
  if(!v.address)return bad('住所がありません');
  if(!v.service)return bad('サービス内容がありません');
  if(!g('date'))return bad('予約日がありません');
  if(turned)return bad('月と日の順が逆の行があります。日付を「'+(monthFirst()?'12/14/2026':'14/12/2026')+'」の順にそろえてください');
  if(!date)return bad('予約日の形が違います');
  if(from==null)return bad('開始時刻の形が違います');
  if(g('to')&&to==null)return bad('終了時刻の形が違います');
  if(g('from')&&to!=null&&to<=from)return bad('終了時刻が、開始時刻より前です');
  if(!g('total'))return bad('合計金額がありません');
  if(total==null)return bad('合計金額の形が違います');
  if(paid==null)return bad('受け取り済みの金額の形が違います');
  if(paid>total)return bad('受け取り済みの金額が、合計金額より多いです');
  const any=isAnytime(v.at);if(any?date<today:+new Date(v.at)<NOW)return skip('過ぎた日時です');
  // Whose it is: the one on 顧客名簿, one already met in this file, or a new one.
  const p=sameCustomer(v,all)?.p,keys=contactKeys(v),met=p?null:keys.map(k=>fresh.get(k)).find(Boolean),id=p?.id||met||'new'+(made+1);
  const twin=v.no&&byNo.get(norm(v.no)+'\n'+v.at)||bySame.get(same(id,v.at,v.service));if(twin)return skip(twin);
  if(!p){if(!met)made++;for(const k of keys)fresh.set(k,id);}
  v.who=id;v.person=p||null;const say=(r.no??i+2)+'行目と同じ予約';
  if(v.no)byNo.set(norm(v.no)+'\n'+v.at,say);bySame.set(same(id,v.at,v.service),say);
  if(!p&&!met&&names.has(norm(v.name)))why.push('同じ名前のお客様がいますが、電話番号もメールも違うため、新しいお客様で入れます');
  if(p&&v.phone&&![p.phone,...p.phones.map(x=>x.value)].some(x=>dialKey(x)===dialKey(v.phone)))why.push('電話番号は、顧客名簿の '+(p.phone||'「なし」')+' のままにします');
  if(p&&v.mail&&![p.mail,...p.mails.map(x=>x.value)].some(x=>norm(x)===norm(v.mail)))why.push('メールは、顧客名簿の '+(p.mail||'「なし」')+' のままにします');
  const kind=KINDS.find(k=>norm(k)===norm(g('kind')));v.kind=kind||'個人宅';if(g('kind')&&!kind)why.push('現場の区分「'+g('kind')+'」はないため、個人宅で入れます');
  const closed=closedOn(new Date(date+'T12:00'));if(closed)why.push('この日は'+closed+'です');
  // The hours, in the half hours a booking is kept in, up to the 8 it can have.
  if(to!=null&&g('from')){const need=Math.ceil((to-from)/30)/2;v.len=Math.min(8,need);if(need>8)why.push('所要時間は、8時間で入れます');}
  const x={at:v.at,service:v.service,len:v.len},hours=lengthOf(x),start=+new Date(v.at),end=start+hours*36e5;
  const busy=held.filter(h=>!any&&h.from<end&&start<h.to),taker=g('staff')&&[...STAFF.map(s=>s.name),...Object.keys(TEAMS)].find(n=>norm(n)===norm(g('staff')));
  if(g('staff')&&!taker)why.push('スタッフ「'+g('staff')+'」は登録されていないため、'+NO_WHO);
  else if(taker){if(canWork(taker,freeFor(x,v.at,hours))&&!busy.some(h=>h.who&&peopleOf(h.who).some(n=>peopleOf(taker).includes(n))))v.staff=taker;else why.push(taker+'は、その時間に働けないか、ほかの予約があるため、'+NO_WHO);}
  const car=g('car')&&CARS.find(c=>norm(c)===norm(g('car')));
  if(g('car')&&!car)why.push('車両「'+g('car')+'」は登録されていないため、入れません');
  else if(car){if(carFree(x,car,v.at,hours)&&!busy.some(h=>h.car===car))v.car=car;else why.push('車両「'+car+'」は、その時間にほかの予約で使うため、入れません');}
  if(!any&&(v.staff||v.car))held.push({from:start,to:end,who:v.staff,car:v.car});
  v.fields=readFields(g,why);
  return {v,kind:'add',why:why.join('\n')};});
}

// --- taking them in, and back ---
// Each import is one batch, kept with its set of samples (sampleKey), as the bookings are.
const storeKey=()=>'sukimakun-preview-bookings-csv-'+sampleKey();
export const bookingBatches=()=>{try{return JSON.parse(sessionStorage.getItem(storeKey())||'[]');}catch{return [];}};
const writeBatches=l=>{try{sessionStorage.setItem(storeKey(),JSON.stringify(l));}catch{/* kept until reload */}};
// What someone has done to a booking since it came in. The automatic 予約日時の前のお知らせ alone is nobody's work.
const stampOf=b=>{const {mails=[],events=[],seen,mk,csv,markers,...rest}=b,auto=mails.filter(m=>m.type==='visit-remind'&&m.to!=='site').length;
 return JSON.stringify([rest,mails.filter(m=>m.type!=='visit-remind').length,events.length-auto]);};
export function addBookings(list,file=''){
 const t=NOW,id='b'+(bookingBatches().length+1)+'-'+t,news=new Map(),ids=new Map();
 for(const {v} of list)if(!v.person&&!news.has(v.who))news.set(v.who,{name:v.name,phone:v.phone,mail:v.mail,mails:[],address:v.address,kind:'person',tags:[],comms:{},fields:{}});
 let batch=null;if(news.size){const got=addImports([...news.values()],file);batch=batches().at(-1).id;[...news.keys()].forEach((k,i)=>ids.set(k,got[i]));}
 const made=csvAdd(list.map(({v})=>{
  const c=v.person||news.get(v.who),home=v.person?v.person.home:c.address,auto=[v.no&&'前の番号：'+v.no,v.paid>0&&'前のシステム：合計 '+money(v.total)+'・受け取り済み '+money(v.paid)].filter(Boolean).join('\n');
  const x={byHand:true,made:t,got:t,via:'',id:v.person?.id||ids.get(v.who),name:c.name,phone:c.phone||'',mail:c.mail||'',flag:'used',isNew:false,markers:[],service:v.service,price:v.rest,address:v.address,kind:v.kind,media:[],found:'',
   status:'fixed',at:v.at,staff:v.staff,car:v.car,paid:false,mails:[],events:[],refunded:0,refunds:[],quote:null,final:null,docs:{},pays:[],signed:'',signImg:'',absent:false,slots:[{at:v.at}],extra:[],
   csv:{file,at:v.at,service:v.service,...(v.no?{no:v.no}:{})}};
  x.items=[{...makeParts.svcItem(x),cost:0}];if(home&&home!==v.address)x.home=home;if(v.len&&v.len!==lengthOf(x))x.len=v.len;if(Object.keys(v.fields).length)x.fields=v.fields;
  const notes=[v.note&&{t,who:WHO,text:v.note},auto&&{t,who:WHO,text:auto,csv:true}].filter(Boolean);if(notes.length)x.notes=notes;
  return x;}));
 writeBatches([...bookingBatches(),{id,t,file,n:made.length,people:batch,marks:made.map(b=>[b.no,stampOf(b)])}]);
 return {id,nos:made.map(b=>b.no),people:news.size};
}
// Only what nobody has touched since goes; a new customer goes with their bookings, unless one is left.
export function undoBookings(id){
 const l=bookingBatches(),x=l.find(y=>y.id===id);if(!x||x.undone)return {gone:0,kept:0,people:0,stay:0};
 const now=new Map(sampleBookings().map(b=>[b.no,b])),there=x.marks.filter(([no])=>now.has(no)),go=there.filter(([no,mark])=>stampOf(now.get(no))===mark).map(([no])=>no);
 csvDrop(go);const c=x.people?undoImport(x.people):{gone:0,kept:0};
 x.undone={t:NOW,n:go.length};delete x.marks;writeBatches(l);
 return {gone:go.length,kept:there.length-go.length,people:c.gone,stay:c.kept};
}

// --- the window ---
const IMPORT_TIP='今ほかで管理している予約のCSVを、まとめて入れます。\n\n① 「CSVを選ぶ」で、ファイルを選びます（1行目は列の名前）。\n② 項目と列が合っているかを確かめます。\n③ 下の表で、追加する予約を確かめます。\n④ 「〇件を取り込む」を押します。\n\n日時が確定した予約として、一覧に増えます。\n取り込んだ時に、お客様へのメールは送りません。\n予約日時の前のお知らせは、ほかの予約と同じように届きます。\n\n・お客様：名簿にいる人は、その人の予約になります。いない人は、名簿に増えます。\n・合計金額：GST込みの金額を入れます。\n・受け取り済みの金額：合計から引いた残りが、予約の金額になります。\n\n過ぎた日時の予約と、もうある予約は、追加しません。\n間違えた時は、「取り込みの履歴」から取り消せます。';
const UNDO_TIP='今は、取り込んだ予約が一覧に入っています。\n\n① その回の「取り消す」を押します。\n② 「はい」を押します。\n\nその回に取り込んだ予約と、一緒に増えたお客様が消えます。\n消した内容は、元に戻せません。\n\n次の物は、消さずに残します。\n・取り込んだ後に、操作した予約\n・ほかの予約があるお客様';
const heads=()=>[...FIELDS.filter(([k])=>!['first','last','street','city','state','postcode'].includes(k)).map(([,label])=>label),...ownFields().map(f=>f.name)];
export const SAMPLE='名前,電話番号,メール,住所,サービス内容,予約日,開始時刻,終了時刻,スタッフ,合計金額,受け取り済みの金額,前の番号,社内メモ\n'+
 'Emma Wilson,+61 2 5550 0124,emma.wilson@example.com,"24 Crown Street, Surry Hills, NSW 2010",不用品回収 2トン車,14/12/2026,9:30,11:30,Priya Nair,550.00,200.00,1045,門の暗証番号は事務所に保管\n'+
 'Grace Hall,+61 2 5550 0461,grace.hall@example.com,"6 Bridge Road, Glebe, NSW 2037",不用品回収 1トン車,15/12/2026,10:00,12:00,,330.00,,1046,\n'+
 'Grace Hall,+61 2 5550 0461,,"6 Bridge Road, Glebe, NSW 2037",不用品回収 1トン車,22/12/2026,10:00,12:00,,330.00,330.00,1047,\n'+
 'Omar Reid,,omar.reid@example.com,"41 Wilson Street, Newtown, NSW 2042",ハウスクリーニング,16/12/2026,,,Chris Young,"1,240.00",,1048,\n'+
 'Ned Cole,+61 2 5550 0463,,"8 Pitt Street, Redfern, NSW 2016",ハウスクリーニング,01/12/2026,9:00,,,180.00,,1030,\n'+
 'Amy Lowe,+61 2 5550 0464,,,ハウスクリーニング,17/12/2026,9:00,,,180.00,,1049,\n';
// As the list writes it: 12/15（火）10:00.
const shortWhen=s=>{const d=new Date(s);return (d.getMonth()+1)+'/'+d.getDate()+'（'+'日月火水木金土'[d.getDay()]+'）'+(isAnytime(s)?'時間未定':d.getHours()+':'+pad(d.getMinutes()));};
const undoText=r=>{const stay=[r.kept&&'操作した予約 '+r.kept+'件',r.stay&&'予約のあるお客様 '+r.stay+'人'].filter(Boolean).join('と、');return r.gone+'件の取り込みを取り消しました'+(stay?'（'+stay+'は残しました）':'');};
export function openImport(redraw){
 importDialog({cls:'rough-bk-import',tip:IMPORT_TIP,fields:bookingFields(),judge:judgeBookings,kinds:CHECK,goText:n=>n+'件を取り込む',
  heads:[['氏名'],['予約日時'],['サービス内容'],['スタッフ'],['残りの金額']],cells:({v})=>[v.name,v.at?shortWhen(v.at):'',v.service,v.staff,v.rest==null?'':money(v.rest)],
  add(list,file){const r=addBookings(list,file);return {text:r.nos.length+'件を取り込みました',undo:()=>undoBookings(r.id)};},
  history:{list:bookingBatches,count:'件数',unit:'件',tip:UNDO_TIP,ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.n+'件を、予約一覧から消しますか？','元に戻せません。'],undo:x=>undoText(undoBookings(x.id))},
  sample:{text:SAMPLE,name:'見本.csv'},after:redraw});
}

// --- 書き出し: the import's columns first, so that the file is read back as it is, then what the list shows. ---
const dayOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());},clockOf=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
const endOf=b=>{if(!b.at||isAnytime(b.at))return '';const t=+new Date(b.at)+lengthOf(b)*36e5;return dayOf(t)===b.at.slice(0,10)?clockOf(t):'';};
export function bookingLines(list){
 const own=ownFields();
 return [[...heads(),'受付番号','顧客ID','対応状況','支払いの状態','残り','受付日時'],...list.map(b=>{
  const held=new Set(fieldsFor('booking',b.got).map(f=>f.id));
  return [b.name,b.phone,b.mail,b.address,b.kind||'',b.service,b.at?.slice(0,10)||'',b.at&&!isAnytime(b.at)?b.at.slice(11,16):'',endOf(b),b.staff,b.car,csvSum(amount(b)),csvSum(taken(b)-(b.refunded||0)),b.csv?.no||'',
   (b.notes||[]).filter(n=>!n.csv).map(n=>n.text).join(' / '),...own.map(f=>{const v=held.has(f.id)?b.fields&&f.id in b.fields?b.fields[f.id]:f.value:'';return f.type==='bool'?v==='yes'?'はい':v==='no'?'いいえ':'':fieldText(f,v)||'';}),
   b.no,b.id,b.status==='cancelled'?'キャンセル':stateOf(b)[0],payOf(b)[0],csvSum(Math.max(0,left(b))),dayOf(b.got)+' '+clockOf(b.got)];})];
}
export function exportBookings(list){downloadCsv('bookings-'+dayOf(NOW)+'.csv',bookingLines(list));toast(list.length+'件をCSVに書き出しました');}

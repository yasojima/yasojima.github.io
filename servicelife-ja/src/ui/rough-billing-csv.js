import {round2,csvSum} from './rough-cents.js';
import {importDialog,downloadCsv,csvButton,norm} from './rough-csv.js';
import {toast,undoToast,companyDay} from './rough-settings-view.js';
import * as booking from './rough-bookings-view.js';
import {clockMs} from './rough-staff.js';
import {countryRule} from './rough-country.js';
import {dialKey} from './rough-dial.js';
import {people,findPerson,sameCustomer,addImports,undoImport,batches,newId} from './rough-customers-data.js';
import {phoneOk,phoneText} from './rough-customers-detail.js';
import {oldBills,oldBatches,putOld,dropOld,payOld,unpayOld} from './rough-billing-old.js';

// 請求・入金管理のCSV. Taken in: only what is still to be paid of the bills of the system used before (rough-billing-old.js), one row a bill,
// as Jobber's invoices imported as 「Sent」 (https://help.getjobber.com/en/articles/import-invoices/ ,
// https://help.getjobber.com/en/articles/quote-and-invoice-import-columns/): nothing is sent, no payment is recorded, the row is put to the
// customer it matches or a new one is made. The customer is matched by 顧客ID first, then by the one rule of 顧客名簿 (名前 and one of
// 電話番号・メール), not by the name alone. Written out: the list on the screen, its columns in their order.

const {money,NOW}=booking;
const COLUMNS=[['id','顧客ID',['顧客id','jobber client id','client id','customer id']],['name','名前',['名前','氏名','お名前','お客様','name','full name','client name','customer name','customer']],
 ['phone','電話番号',['電話番号','電話','phone','phone number','main phone','mobile','mobile phone','client main phone']],['mail','メール',['メール','メールアドレス','email','e-mail','email address','client email']],
 ['no','請求書番号',['請求書番号','請求番号','書類番号','invoice number','invoice no','invoice no.','invoice #','invoice']],['t','請求日',['請求日','発行日','invoice issued date','issued date','invoice date','date']],
 ['due','期日',['期日','支払期日','支払いの期日','invoice due date','due date','due']],['sum','残り',['残り','残高','未払い','未払い額','balance','balance due','amount due','amount owing','outstanding','account balance']]];
const TEMPLATE=COLUMNS.map(([,label])=>label);

// 1,234.50 or $1,234.50, to the cent. null: not an amount as written here.
const amountOf=v=>{const t=v.normalize('NFKC').replace(/^\s*(?:AUD|A?\$)\s*|\s+/gi,'');return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(t)?round2(Number(t.replaceAll(',',''))):null;};
// 2026-12-08, or the numbers in the order of the company's country (as 勤怠管理's import).
const real=(y,m,d)=>{const x=new Date(y,m-1,d,12);return x.getMonth()===m-1&&x.getDate()===d?y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'):null;};
const byYear=v=>/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(v),byDay=v=>/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(v);
const dateIn=(v,order)=>{let m=byYear(v);if(m)return real(+m[1],+m[2],+m[3]);m=byDay(v);if(!m)return null;return order==='md'?real(+m[3],+m[1],+m[2]):real(+m[3],+m[2],+m[1]);};
const dateWhy=()=>countryRule('dateOrder')==='md'?'日付は「12/08/2026」（月・日・年の順）か「2026-12-08」の形で書いてください':'日付は「08/12/2026」（日・月・年の順）か「2026-12-08」の形で書いてください';

export function judgeBills(rows,map,all=people()){
 const order=countryRule('dateOrder'),other=order==='md'?'dm':'md',at=(r,k)=>(map[k]>=0?r[map[k]]:'')?.trim()||'';
 // One date that reads only in the other order: the whole file may be written so, and 11/12 would be taken for the wrong day.
 const turned=rows.some(r=>['t','due'].some(k=>{const v=at(r,k);return byDay(v)&&!dateIn(v,order)&&dateIn(v,other);}));
 const held=oldBills(),seen=new Map(),fresh=[];
 return rows.map(r=>{
  const v={name:at(r,'name'),phone:phoneText(at(r,'phone')),mail:at(r,'mail'),no:at(r,'no'),t:'',due:'',sum:null},id=at(r,'id'),money0=at(r,'sum');
  const bad=why=>({v,kind:'bad',why}),p0=id?all.find(p=>p.id===findPerson(id)?.id):null;
  v.sum=amountOf(money0);const days=[at(r,'t'),at(r,'due')];[v.t,v.due]=days.map(x=>x?dateIn(x,order)||x:'');
  if(id&&!p0)return bad('顧客ID「'+id+'」のお客様は、顧客名簿にいません');
  if(p0&&v.name&&norm(v.name)!==norm(p0.name))return bad(p0.id+' は '+p0.name+' さんです。名前「'+v.name+'」と合いません');
  if(p0)v.name=p0.name;
  if(!v.name)return bad('名前がありません');
  if(!p0&&!v.phone&&!v.mail)return bad('電話番号もメールもありません');
  if(!p0&&!phoneOk(v.phone))return bad('電話番号の形が違います');
  if(!p0&&v.mail&&!/^\S+@\S+\.\S+$/.test(v.mail))return bad('メールの形が違います');
  if(!money0)return bad('残りの金額がありません');
  if(v.sum==null)return bad('残りの金額「'+money0+'」を読めません。「1234.50」の形で書いてください');
  if(days.some(x=>x&&(!dateIn(x,order)||turned&&byDay(x))))return bad(dateWhy());
  if(v.sum<0.005)return {v,kind:'same',why:'残りが0です'};
  const p=p0||sameCustomer(v,all)?.p;let who=p?.id;
  if(!who){const tel=dialKey(v.phone),mail=norm(v.mail);let f=fresh.find(x=>x.name===norm(v.name)&&(tel&&x.tels.has(tel)||mail&&x.mails.has(mail)));
   if(!f)fresh.push(f={name:norm(v.name),tels:new Set(),mails:new Set(),v:{name:v.name,phone:'',mail:''}});
   if(tel)f.tels.add(tel);if(mail)f.mails.add(mail);v.fresh=f;who=f;}
  // The same bill: the same customer and 請求書番号; without a number, the same days and amount.
  const same=x=>v.no?norm(x.no)===norm(v.no):!x.no&&x.t===v.t&&x.due===v.due&&Math.abs(x.sum-v.sum)<0.005;
  const had=p&&held.find(x=>x.who===p.id&&same(x));
  if(had)return Math.abs(had.sum-v.sum)<0.005?{v,kind:'same',why:'取り込み済みの請求と同じです'}:bad('取り込み済みの同じ請求書番号と、残りの金額が違います');
  const mine=seen.get(who)||[],twin=mine.find(same);
  if(twin)return Math.abs(twin.sum-v.sum)<0.005?{v,kind:'same',why:'上の行と同じ請求です'}:bad('上の行と同じ請求書番号で、残りの金額が違います');
  seen.set(who,[...mine,v]);v.who=p?.id||'';
  return {v,kind:'add',...(p?{}:{label:'追加（新規）',why:'顧客名簿にも、新しいお客様として入ります'})};});
}
export function importBills(list,file=''){
 // The new customers of the rows taken in, one each: the first phone and mail given for them.
 const fresh=[...new Set(list.map(x=>x.v.fresh).filter(Boolean))];
 for(const f of fresh)for(const x of list)if(x.v.fresh===f){f.v.phone||=x.v.phone;f.v.mail||=x.v.mail;}
 const ids=fresh.length?addImports(fresh.map(f=>({...f.v,phone2:'',mails:[],address:'',kind:'person',company:'',abn:'',bill:'',note:'',tags:[],comms:{},fields:{}})),file):[];
 const t=clockMs(NOW),id=newId('o'),who=new Map(fresh.map((f,i)=>[f,ids[i]]));
 putOld(list.map(({v})=>({id:newId('b'),batch:id,who:v.who||who.get(v.fresh),name:v.name,no:v.no,t:v.t,due:v.due,sum:v.sum,at:t})),{id,t,file,n:list.length,...(ids.length?{people:batches().at(-1).id}:{})});
 return id;
}
// The bills go first, so the customers made with them are free to go too (undoImport keeps the ones in use).
export function undoBills(id){const {n,left,batch}=dropOld(id,clockMs(NOW)),r=batch?.people?undoImport(batch.people):{gone:0,kept:0};return {n,left,...r};}

// The rows of the list, in the form of rough-billing-view.js's own.
export function oldRows(){
 const today=companyDay(NOW),noon=d=>d?+new Date(d+'T12:00'):null;
 return oldBills().map(x=>{const p=findPerson(x.who),open=x.rest>0.004,late=open&&!!x.due&&x.due<today,got=round2(x.sum-x.rest);
  return {old:true,key:'old|'+x.id,no:x.no,b:{no:'',id:x.who,name:p?.name||x.name},t:noon(x.t)??x.at,due:noon(x.due),total:x.sum,got,rest:x.rest,back:0,owe:0,late,void:false,visits:null,open:null,
   state:!open?'paid':late?'late':'wait',hows:[...new Set(x.pays.map(p=>p.how))],bill:x,person:p?.id||x.who,name:p?.name||x.name,uses:p?.count||0};});
}

// 受け取りを記録: 予約一覧's own window (takeWindow), for a bill of the system before. The bill was not sent from here, so no mail goes.
export function oldActs(r,paint){
 const x=r.bill;if(!(x.rest>0.004)||!booking.takeWindow)return [];
 return [{text:'受け取りを記録',fn:()=>booking.takeWindow({sum:x.rest,label:x.no?'請求書 '+x.no:'以前のご請求',part:true,
  tip:'今は、'+money(x.rest)+'をまだ受け取っていません。\n\n① 受け取り方法を選びます。\n② 受け取った金額を入れます。一部だけでも記録できます。\n③ 受け取った日を確かめます。\n④ 「記録」を押します。\n\nメモは、社内の人だけが見られます。\n\n・全額の時：支払いが「精算済み」になります。\n・一部の時：残りが減り、「未精算」のままです。\n\nお客様に、メールは届きません。',
  take(how,v,more){const t=Math.max(clockMs(NOW),...x.pays.map(p=>p.t+1));payOld(x.id,{t,how,sum:v,...more});paint();
   undoToast(r.name+'：'+how+'での受け取りを記録しました',{onUndo(){unpayOld(x.id,t);paint();toast(r.name+'：元に戻しました');}});}})}];
}

const IMPORT_TIP='前のシステムで請求して、まだ払われていない残りを、まとめて入れます。\n\n① 「CSVを選ぶ」で、ファイルを選びます（1行に1つの請求）。\n② 項目と列が合っているかを確かめます。\n③ 下の表で、追加する請求を確かめます。\n④ 「〇件を取り込む」を押します。\n\n一覧の「残り」と、顧客名簿・集計レポートの「未払い」に入ります。\n売上には入りません。\nお客様に、メールは送りません。\n\n・お客様：顧客IDか、名前と、電話番号かメールで合わせます。名簿にいない人は、新しく入ります。\n・残り：一部だけ払われた請求は、残りの金額だけを書きます。\n・請求書番号・請求日・期日：なくても入ります。';
const UNDO_TIP='今は、取り込んだ残りが「未払い」に入っています。\n\n① その回の「取り消す」を押します。\n② 「はい」を押します。\n\nその回に取り込んだ請求が、全部消えます。\n一緒に名簿に入った、新しいお客様も消えます。\n（受け取りを記録した請求と、予約のある人・統合した人は残ります）';
const SAMPLE=()=>[TEMPLATE.join(','),',Olivia Brown,+61 2 5550 0122,olivia.brown@example.com,1041,2026-11-20,2026-12-04,"$1,280.45"',',James Martin,,james.martin@example.com,1046,2026-12-01,2026-12-15,330.10',
 ',Noah Turner,+61 2 5550 0461,,1047,2026-12-02,2026-12-16,95.05',',James Martin,,james.martin@example.com,1046,2026-12-01,2026-12-15,330.10',',Grace Hill,,,1049,2026-12-03,2026-12-17,210.00'].join('\n')+'\n';
const undone=r=>r.n+'件の取り込みを取り消しました'+(r.left?'（受け取りを記録した '+r.left+'件は残しました）':'')+(r.kept?'（予約・統合のある '+r.kept+'人は名簿に残しました）':'');
export function openBillImport(after){
 importDialog({tip:IMPORT_TIP,fields:COLUMNS,judge:judgeBills,kinds:{add:'追加する',same:'追加しない',bad:'直しが必要'},goText:n=>n+'件を取り込む',
  heads:[['名前'],['請求書番号'],['請求日'],['期日'],['残り']],cells:x=>[x.v.name,x.v.no,x.v.t,x.v.due,x.v.sum==null?'':money(x.v.sum)],
  add(list,file){const id=importBills(list,file);return {text:list.length+'件（'+money(round2(list.reduce((n,x)=>n+x.v.sum,0)))+'）を取り込みました',undo:()=>undoBills(id)};},
  history:{list:oldBatches,count:'件数',unit:'件',tip:UNDO_TIP,ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.n+'件を消しますか？',...(oldBills().some(b=>b.batch===x.id&&b.pays.length)?['受け取りを記録した請求は残ります。']:[]),'元に戻せません。'],undo:x=>undone(undoBills(x.id))},
  sample:{text:SAMPLE(),name:'見本.csv'},template:{name:'見本_請求の残り.csv',heads:TEMPLATE},after});
}
// The list on the screen (search and card kept, every page), its columns as they stand. word: the row's 支払い.
export function billLines(list,word){
 const day=t=>{if(t==null)return '';const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');},some=n=>n>0.004;
 return [['期日','受付番号','書類番号','請求額','受け取り済み','残り','返金','支払い','お客様'],
  ...list.map(r=>[day(r.due),r.b.no,r.no,r.void?'':csvSum(r.total),csvSum(r.got),csvSum(some(r.rest)?r.rest:r.state==='owe'?-r.owe:0),csvSum(r.back),word(r),r.name])];
}
export const billCsv=(list,word,after)=>csvButton(()=>[{text:'CSVを取り込む',fn:()=>openBillImport(after)},{text:'CSVに書き出す',fn:()=>{downloadCsv('invoices-'+companyDay(clockMs(NOW))+'.csv',billLines(list(),word));toast(list().length+'件をCSVに書き出しました');}}]);

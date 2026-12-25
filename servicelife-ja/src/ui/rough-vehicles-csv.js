import {csvButton,importDialog,downloadCsv,norm} from './rough-csv.js';
import {assets,keepAssets,nextId,plain,itemState,carName,CARS,TODAY} from './rough-assets.js';
import {dayText} from './rough-due-parts.js';
import {countryRule} from './rough-country.js';
import {toast} from './rough-settings-view.js';
import {sampleBookings,NOW} from './rough-bookings-view.js';
import {clockMs} from './rough-staff.js';
import {rows as expenseRows} from './rough-expenses-view.js';
import {supplies} from './rough-supplies.js';

// ---- 車両のCSV：the import and the export, by the part of 顧客名簿 and 勤怠管理 (rough-csv.js) ----
// The columns are the fields of 新規登録: the vehicle's, then those of 登録・保険・点検. One line is one 登録・保険・点検, as in the list, so a vehicle with
// three of them has three lines with the same ナンバー, and a file written out here is read back as it is.
// A vehicle already in スキマくん is never written over: its ナンバー makes the line 「追加しない」.
const FIELDS=[
 ['name','呼び名',['呼び名','車両','車両名','名前','name','vehicle','vehicle name']],
 ['plate','ナンバー',['ナンバー','登録番号','車両番号','plate','number plate','license plate','licence plate','rego','registration','registration number']],
 ['maker','メーカー',['メーカー','make','maker','manufacturer']],
 ['model','車種',['車種','model']],
 ['from','使い始めた日',['使い始めた日','in service','in service date','start date']],
 ['item','登録・保険・点検',['登録・保険・点検','期限の項目','項目','item','renewal type','reminder type']],
 ['last','点検・手続きをした日',['点検・手続きをした日','last done','last completed']],
 ['due','期限',['期限','次の期限','due','due date','expiry','expiry date','expires']],
 ['state','完了・未完了',['完了・未完了','progress']]];
const HEADS=FIELDS.map(([,label])=>label);
// What 新規登録 puts in by itself.
const FIRST_ITEMS=['登録（Rego）','強制保険（CTP）','定期点検'];
const DONE=['完了','done'],TODO=['','未完了','open'];
const TIP='今ある車両のCSVを、まとめて入れます。\n\n① 「CSVを選ぶ」で、ファイルを選びます（1行目は列の名前）。\n② 項目と列が合っているかを確かめます。\n③ 下の表で、追加する行を確かめます。\n④ 「〇件を取り込む」を押します。\n\n1行に、登録・保険・点検のどれか1つを書きます。\n同じ車両の項目が3つあれば、同じナンバーで3行にします。\n登録・保険・点検が空の車両には、登録（Rego）・強制保険（CTP）・定期点検が入ります。\n\n同じナンバーの車両がもうある時は、追加しません。\n間違えた時は、「取り込みの履歴」から取り消せます。';
const UNDO_TIP='今は、取り込んだ車両が一覧に入っています。\n\n① その回の「取り消す」を押します。\n② 「はい」を押します。\n\nその回に取り込んだ車両と、登録・保険・点検が消えます。\n消した内容は、元に戻せません。\n\n予約・経費・備品で使っている車両は、消さずに残します。';

// The year first, or the numbers in the order of the company's country (Australia: 04/12/2026 is 4 December). null: not a day.
export const dayWhy=label=>label+'は「'+(monthFirst()?'12/08/2026':'08/12/2026')+'」（'+(monthFirst()?'月・日・年':'日・月・年')+'の順）か「2026-12-08」の形で書いてください。';
const monthFirst=()=>countryRule('dateOrder')==='md';
export function dayOf(v){
 let m=/^(\d{4})[-/.]\s*(\d{1,2})[-/.]\s*(\d{1,2})$/.exec(v),y,mo,d;
 if(m)[y,mo,d]=[+m[1],+m[2],+m[3]];
 else{m=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(v);if(!m)return null;y=+m[3];[mo,d]=monthFirst()?[+m[1],+m[2]]:[+m[2],+m[1]];}
 const x=new Date(y,mo-1,d,12);return x.getMonth()===mo-1&&x.getDate()===d?y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'):null;
}

// plateKey: the one rule of 「同じナンバー」, from the vehicle's window. The save rules are those of 新規登録 and 登録・保険・点検.
const judge=plateKey=>(rows,map)=>{
 const seen=new Map(),there=new Set(assets.vehicles.map(v=>plateKey(v.plate)));
 return rows.map(r=>{
  const g=k=>(map[k]>=0?r[map[k]]:'')?.trim()||'',why=[];
  const v={name:g('name'),plate:g('plate').normalize('NFKC').toUpperCase(),maker:g('maker'),model:g('model'),item:g('item')},key=plateKey(v.plate);
  for(const [k,label] of [['from','使い始めた日'],['last','点検・手続きをした日'],['due','期限']]){
   const d=g(k)?dayOf(g(k)):'';v[k]=d||'';if(d===null)why.push(dayWhy(label));}
  const shown=v.due?dayText(v.due):g('due'),out=(kind,text='')=>({v,shown,kind,why:text});
  if(key&&there.has(key))return out('same','同じナンバーの車両があります。');
  if(!v.name)why.push('呼び名を入れてください。');
  if(!key)why.push('ナンバーを入れてください。');
  if(!v.model)why.push('車種を入れてください。');
  const s=norm(g('state'));v.state=DONE.includes(s)?'done':'todo';
  if(!DONE.includes(s)&&!TODO.includes(s))why.push('完了・未完了は「完了」か「未完了」で書いてください。');
  if(!v.item&&(g('last')||g('due')||s))why.push('登録・保険・点検を入れてください。');
  if(v.last>TODAY)why.push('点検・手続きをした日は、今日までの日付にしてください。');
  if(v.state==='done'){if(!g('last'))why.push('点検・手続きをした日を入れてください。');if(!g('due'))why.push('期限を入れてください。');else if(v.due&&v.due<=TODAY)why.push('完了の時の期限は、今日より後の日付にしてください。');}
  if(why.length)return out('bad',why.join('\n'));
  const one=seen.get(key);
  if(!one){seen.set(key,{name:v.name,items:new Set([plain(v.item)])});return out('add');}
  if(plain(one.name)!==plain(v.name))return out('bad','上の行と同じナンバーで、呼び名が違います。');
  if(!v.item||one.items.has(plain(v.item)))return out('same','上の行と同じナンバーで、同じ項目です。');
  one.items.add(plain(v.item));return out('add');
 });
};

const batches=()=>assets.vehicleImports||[];
function addVehicles(list,file,{plateKey,withPlate}){
 const cars=new Map();for(const v of list){const k=plateKey(v.plate);if(!cars.has(k))cars.set(k,[]);cars.get(k).push(v);}
 const ids=[...cars.values()].map(lines=>{
  const {name,plate,maker,model,from}=lines[0],items=lines.filter(x=>x.item).map(x=>({name:x.item,due:x.due,last:x.last,state:x.state}));
  const v={id:nextId('V-'),label:withPlate(name,plate),maker,model,from,plate,items:items.length?items:FIRST_ITEMS.map(n=>({name:n,due:'',last:'',state:'todo'}))};
  assets.vehicles.push(v);CARS.push(v.label);return v.id;});
 const x={id:nextId('I-'),t:clockMs(NOW),file,ids};assets.vehicleImports=[...batches(),x];keepAssets();return x;
}
// One used since in a booking, an expense or 備品 stays: they keep it by its name or its ID.
function undoImport(id){
 const x=batches().find(b=>b.id===id);if(!x||x.undone)return {gone:0,kept:0};
 const names=new Set([...sampleBookings().flatMap(b=>[b.car,b.pick?.car,b.pending?.was?.car]),...expenseRows('','company_admin').map(e=>e.car)]),places=new Set(supplies.list.map(s=>s.place));
 const mine=assets.vehicles.filter(v=>x.ids.includes(v.id)),go=mine.filter(v=>![v.label,...(v.was||[])].some(n=>names.has(n))&&!places.has(v.id));
 for(const v of go){const i=CARS.indexOf(v.label);if(i>=0)CARS.splice(i,1);}
 assets.vehicles=assets.vehicles.filter(v=>!go.includes(v));x.undone={n:go.length};keepAssets();return {gone:go.length,kept:mine.length-go.length};
}

const SAMPLE=[HEADS.join(','),'3トン車,NP78QR,Isuzu,NPR,2024-03-01,登録（Rego）,2026-03-01,2027-02-28,完了','3トン車,NP78QR,Isuzu,NPR,2024-03-01,定期点検,2026-05-10,2026-12-01,未完了','冷蔵車,LM12NO,Hino,300,2023-07-01,,,,',
 '1トン車,EF34GH,Toyota,HiAce,2025-06-02,登録（Rego）,2026-06-02,2027-06-01,完了','予備の車,,Ford,Transit,,登録（Rego）,,2027-06-01,'].join('\n')+'\n';
function openImport(rules){
 importDialog({tip:TIP,fields:FIELDS,judge:judge(rules.plateKey),kinds:{add:'追加する',same:'追加しない',bad:'直しが必要'},goText:n=>n+'件を取り込む',
  heads:[['車両'],['ナンバー'],['車種'],['登録・保険・点検'],['期限']],cells:x=>[x.v.name,x.v.plate,x.v.model,x.v.item,x.shown],
  add(list,file){const x=addVehicles(list.map(r=>r.v),file,rules);return {text:list.length+'件（'+x.ids.length+'台）を取り込みました',undo:()=>undoImport(x.id)};},
  history:{list:()=>batches().map(x=>({...x,n:x.ids.length})),count:'台数',unit:'台',tip:UNDO_TIP,
   ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.ids.length+'台を、車両の一覧から消しますか？','元に戻せません。'],
   undo(x){const r=undoImport(x.id);return r.gone+'台の取り込みを取り消しました'+(r.kept?'（使っている '+r.kept+'台は残しました）':'');}},
  sample:{text:SAMPLE,name:'見本.csv'},template:{name:'車両の取り込み.csv',heads:HEADS},after(){}});
}
// list: the lines on the screen, [{v,it}].
function exportCsv(list){
 downloadCsv('車両_'+TODAY+'.csv',[HEADS,...list.map(({v,it})=>[carName(v),v.plate,v.maker,v.model,v.from,it.name,it.last,it.due,itemState(it)])]);
 toast(list.length+'件をCSVに書き出しました');
}
// The button for the head of 資格・車両 › 車両, for 管理者権限以上. shown() gives the lines on the screen; plateKey and withPlate are the
// rules of the vehicle's window (rough-vehicles-view.js).
export const vehicleCsvButton=(shown,rules)=>csvButton(()=>[{text:'CSVを取り込む',fn:()=>openImport(rules)},{text:'CSVに書き出す',fn:()=>exportCsv(shown())}]);

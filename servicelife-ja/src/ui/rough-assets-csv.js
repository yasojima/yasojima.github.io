import {csvButton,importDialog,norm} from './rough-csv.js';
import {dayOf,dayWhy} from './rough-vehicles-csv.js';
import {assets,keepAssets,nextId,plain,licenceNames,carName} from './rough-assets.js';
import {supplies,KINDS,OFFICE,places,placeName,knownName,sameThing,sameSupply,addSupplies,undoSupplies,goalSet} from './rough-supplies.js';
import {STAFF,clockMs} from './rough-staff.js';
import {dayText} from './rough-due-parts.js';
import {NOW} from './rough-bookings-view.js';

// ---- スタッフの資格・会社の書類・備品のCSVの取り込み：the same part and the same steps as 車両 (rough-csv.js, rough-vehicles-csv.js) ----
// The columns are the fields of each 新規登録・新規追加. What is already in スキマくん is never written over (「追加しない」). A paper itself is not in a
// CSV: the line comes in without its 写真・PDF, which is put in afterwards.
const KINDS_OF={add:'追加する',same:'追加しない',bad:'直しが必要'};
const TIP=(what,rows,after)=>'今ある'+what+'のCSVを、まとめて入れます。\n\n① 「CSVを選ぶ」で、ファイルを選びます（1行目は列の名前）。\n② 項目と列が合っているかを確かめます。\n③ 下の表で、追加する行を確かめます。\n④ 「〇件を取り込む」を押します。\n\n'+rows+'\n\n'+after+'\n間違えた時は、「取り込みの履歴」から取り消せます。';
const UNDO=(what,kept)=>'今は、取り込んだ'+what+'が一覧に入っています。\n\n① その回の「取り消す」を押します。\n② 「はい」を押します。\n\nその回に取り込んだ'+what+'が消えます。\n消した内容は、元に戻せません。\n\n'+kept+'は、消さずに残します。';
const reader=(r,map)=>k=>(map[k]>=0?r[map[k]]:'')?.trim()||'';
// A date column: '' when empty, its reason put in why when it cannot be read.
const day=(g,k,label,why)=>{const d=g(k)?dayOf(g(k)):'';if(d===null)why.push(dayWhy(label));return d||'';};
// s: what a screen gives. batches: the list of its imports; undo(id) → {gone, kept}.
function open(s){
 importDialog({cls:s.cls,tip:s.tip,fields:s.fields,judge:s.judge,kinds:KINDS_OF,goText:n=>n+'件を取り込む',heads:s.heads,cells:s.cells,
  add(list,file){const id=s.add(list.map(r=>r.v),file);return {text:list.length+'件を取り込みました',undo:()=>s.undo(id)};},
  history:{list:()=>s.batches().map(x=>({...x,n:x.ids.length})),count:'件数',unit:'件',tip:s.undoTip,
   ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.ids.length+'件を、'+s.list+'から消しますか？','元に戻せません。'],
   undo(x){const r=s.undo(x.id);return r.gone+'件の取り込みを取り消しました'+(r.kept?'（'+s.keptWord+r.kept+'件は残しました）':'');}},
  sample:{text:[s.fields.map(([,label])=>label).join(','),...s.sample].join('\n')+'\n',name:'見本.csv'},template:{name:s.file+'の取り込み.csv',heads:s.fields.map(([,label])=>label)},after(){}});
}
const csvOf=s=>csvButton(()=>[{text:'CSVを取り込む',fn:()=>open(s)}]);
// 資格 and 書類 are kept side by side in assets: key is the list, log the list of its imports.
const batch=(log,file,ids)=>{const x={id:nextId('I-'),t:clockMs(NOW),file,ids};assets[log]=[...(assets[log]||[]),x];keepAssets();return x.id;};
function undoIn(key,log,stays,id){
 const x=(assets[log]||[]).find(b=>b.id===id);if(!x||x.undone)return {gone:0,kept:0};
 const mine=assets[key].filter(o=>x.ids.includes(o.id)),go=mine.filter(o=>!stays(o));
 assets[key]=assets[key].filter(o=>!go.includes(o));x.undone={n:go.length};
 // The departments that came with it, when no paper has them.
 if(x.depts)assets.depts=assets.depts.filter(n=>!x.depts.includes(n)||assets.docs.some(d=>d.dept===n));
 keepAssets();return {gone:go.length,kept:mine.length-go.length};
}

// --- スタッフの資格 ---
const LICENCE={list:'スタッフの資格の一覧',file:'スタッフの資格',keptWord:'写真・PDFを付けた ',
 tip:TIP('資格・免許','1行に、1人の資格・免許を1つ書きます。\n期限のない資格は、期限を空にします。','写真・PDFは、CSVに入りません。取り込んだ後に、行を押して付けます。\n同じ人の同じ資格・免許がもうある時は、追加しません。'),
 undoTip:UNDO('資格・免許','取り込んだ後に写真・PDFを付けた物'),
 fields:[['who','スタッフ',['スタッフ','スタッフ名','名前','氏名','name','staff','staff name','employee','employee name']],
  ['name','資格・免許',['資格・免許','資格','免許','資格名','licence','license','certification','certificate','qualification']],
  ['number','番号',['番号','資格番号','免許番号','number','licence number','license number','certificate number']],
  ['due','期限',['期限','有効期限','更新期限','expiry','expiry date','expires','expiration date','due date']]],
 heads:[['スタッフ'],['資格・免許'],['番号'],['期限']],cells:x=>[x.v.who,x.v.name,x.v.number,x.shown],
 judge:(rows,map)=>{const seen=[];return rows.map(r=>{
  const g=reader(r,map),why=[],who=g('who'),p=STAFF.find(s=>norm(s.name)===norm(who)),typed=g('name'),near=n=>plain(n)===plain(typed);
  const v={who:p?.name||who,name:licenceNames().find(near)||seen.find(x=>near(x.name))?.name||typed,number:g('number'),due:day(g,'due','期限',why)},out=(kind,text='')=>({v,shown:v.due?dayText(v.due):g('due'),kind,why:text});
  if(!who)why.push('スタッフを入れてください。');else if(!p)why.push('「'+who+'」は登録されていないスタッフです。設定でスタッフを登録してから、取り込み直してください。');
  if(!typed)why.push('資格・免許を入れてください。');
  const same=x=>x.who===v.who&&x.name===v.name;
  if(p&&typed&&assets.licences.some(same))return out('same','このスタッフの同じ資格・免許が、もう登録されています。');
  if(why.length)return out('bad',why.join('\n'));
  if(seen.some(same))return out('same','上の行と同じスタッフの、同じ資格・免許です。');
  seen.push(v);return out('add');});},
 batches:()=>assets.licenceImports||[],
 add(list,file){const ids=list.map(v=>{const l={id:nextId('L-'),...v};assets.licences.push(l);return l.id;});return batch('licenceImports',file,ids);},
 undo:id=>undoIn('licences','licenceImports',l=>!!l.file,id),
 sample:['Zoe Clarke,運転免許（NSW）,NSW 5791 2468,2027-02-15','Kevin Doyle,建設現場の安全講習（White Card）,WC-810447,','Grace Kim,フォークリフトの免許（LF）,LF-0101223,2026-12-01','Alex Morgan,運転免許（NSW）,NSW 1234 5678,2029-04-12','Chris Young,運転免許（NSW）,NSW 6802 1357,2028-05-20']};
export const licenceCsvButton=()=>csvOf(LICENCE);

// --- 会社の書類 --- An empty 部署 stands as 「部署未設定」 (仕様書/事業所の登録書類.md 5).
const DOC={list:'会社の書類の一覧',file:'会社の書類',keptWord:'写真・PDFを付けた ',
 tip:TIP('書類の一覧','1行に、書類を1つ書きます。\n期限のない書類は、更新期限を空にします。\n部署が空の書類は、「部署未設定」になります。','写真・PDFは、CSVに入りません。取り込んだ後に、行を押して付けます。\n同じ名前の書類がもうある時は、追加しません。'),
 undoTip:UNDO('書類','取り込んだ後に写真・PDFを付けた物'),
 fields:[['name','書類名',['書類名','書類','名前','name','document','document name','title']],['dept','部署',['部署','department','team']],
  ['due','更新期限',['更新期限','期限','有効期限','expiry','expiry date','expires','renewal date','due date']],
  ['number','登録・許可番号',['登録・許可番号','番号','登録番号','許可番号','number','document number','permit number','policy number','reference']],
  ['filed','提出・登録した日',['提出・登録した日','提出日','登録日','issued','issue date','filed','date filed']],['memo','メモ',['メモ','備考','notes','note','memo']]],
 heads:[['書類名'],['部署'],['更新期限'],['登録・許可番号'],['提出・登録した日']],cells:x=>[x.v.name,x.v.dept,x.shown,x.v.number,x.filed],
 judge:(rows,map)=>{const seen=[];return rows.map(r=>{
  const g=reader(r,map),why=[],dept=g('dept'),v={name:g('name'),dept:assets.depts.find(n=>plain(n)===plain(dept))||dept,number:g('number'),due:day(g,'due','更新期限',why),filed:day(g,'filed','提出・登録した日',why),memo:g('memo')};
  const out=(kind,text='')=>({v,shown:v.due?dayText(v.due):g('due'),filed:v.filed?dayText(v.filed):g('filed'),kind,why:text});
  if(v.name&&assets.docs.some(d=>plain(d.name)===plain(v.name)))return out('same','同じ名前の書類があります。');
  if(!v.name)why.unshift('書類名を入れてください。');
  if(why.length)return out('bad',why.join('\n'));
  if(seen.includes(plain(v.name)))return out('same','上の行と同じ名前の書類です。');
  seen.push(plain(v.name));return out('add');});},
 batches:()=>assets.docImports||[],
 add(list,file){const depts=[...new Set(list.map(v=>v.dept))].filter(n=>n&&!assets.depts.includes(n));assets.depts.push(...depts);
  const ids=list.map(({name,dept,...v})=>{const d={id:nextId('D-'),dept,name,versions:[{...v,file:''}]};assets.docs.push(d);return d.id;}),id=batch('docImports',file,ids);
  if(depts.length){assets.docImports.at(-1).depts=depts;keepAssets();}return id;},
 undo:id=>undoIn('docs','docImports',d=>d.versions.some(v=>v.file),id),
 sample:['工具の保険の証書（Tools Insurance）,総務部,2027-02-20,TI-2026-7710,2026-02-21,','道路での作業の許可（Council Road occupancy）,現場,2026-12-03,RO-2026-118,2026-06-04,更新の時は2週間前に出す','商標の登録（IP Australia）,,,TM 2233445,2025-08-19,','GST（消費税）の申請,経理部,,12 345 678 901,2024-07-15,','倉庫の消火器の点検の記録,現場,2027-02-30,,2026-08-30,']};
export const docCsvButton=()=>csvOf(DOC);

// --- 備品 --- 目標の決め方 empty: a number in 目標数 is this place's own, none follows 設定.
const MAX=9999,amount=t=>{const s=t.normalize('NFKC').replace(/\s/g,'').replace(/^(\d{1,3})((?:,\d{3})+)$/,(_,a,b)=>a+b.replaceAll(',',''));return /^\d+$/.test(s)&&+s<=MAX?+s:null;};
const HOW={set:['','設定と同じ','same as settings'],own:['個別に決める','set here']};
// A place by its name as the lists show it, or a vehicle by its name or its ナンバー alone when only one has it.
function placeOf(typed){
 const all=places(),key=plain(typed),one=all.find(p=>plain(p.label)===key);if(one)return one.value;if(norm(typed)==='office')return OFFICE;
 const cars=assets.vehicles.filter(v=>[carName(v),v.plate].some(n=>plain(n)===key));return cars.length===1?cars[0].id:'';
}
const SUPPLY=me=>({cls:'rough-sup-import',list:'備品の一覧',file:'備品',keptWord:'数を確認した物など ',
 tip:TIP('備品','1行に、1つの保管場所の備品を1つ書きます。\n同じ物が2か所にあれば、2行にします。\n保管場所は、「事務所」か、登録してある車両の名前です。\n種類は「消耗品」か「道具」です。空の時は、消耗品になります。\n目標数を書くと、その保管場所だけの数になります。空の時は、設定と同じです。','同じ保管場所に同じ項目名がもうある時は、追加しません。'),
 undoTip:UNDO('備品','取り込んだ後に、数を確認した物・保管場所を変えた物'),
 fields:[['name','項目名',['項目名','品名','備品','名前','name','item','item name']],['kind','種類',['種類','type','category']],['place','保管場所',['保管場所','置き場所','場所','location','place']],
  ['count','ストック数',['ストック数','在庫数','数','数量','quantity','qty','on hand','stock']],['how','目標の決め方',['目標の決め方']],['goal','目標数',['目標数','最低数','min','min level','minimum','target','reorder point']]],
 heads:[['項目名'],['種類','c-kind'],['保管場所','c-place'],['ストック数','c-now'],['目標数','c-goal']],cells:x=>[x.v.name,x.kindWord,x.placeWord,x.countWord,x.goalWord],
 judge:(rows,map)=>{const seen=[];return rows.map(r=>{
  const g=reader(r,map),why=[],typed=g('name'),known=knownName(typed),k=g('kind'),kind=!k||['consumable',norm(KINDS.use)].includes(norm(k))?'use':['tool',norm(KINDS.tool)].includes(norm(k))?'tool':'';
  const place=g('place')?placeOf(g('place')):'',count=amount(g('count')),goal=g('goal')?amount(g('goal')):null,how=HOW.own.includes(norm(g('how')))||!g('how')&&g('goal')?'own':HOW.set.includes(norm(g('how')))?'set':'';
  const v={name:known!==typed?known:seen.find(x=>sameThing(x.name,typed))?.name||typed,kind,place,count,own:kind==='tool'||how!=='own'?undefined:goal||null};
  const out=(state,text='')=>({v,kind:state,why:text,kindWord:KINDS[kind]||k,placeWord:place?placeName(v):g('place'),countWord:g('count')&&count!=null?String(count):g('count'),goalWord:g('goal')||(kind==='tool'?'目標なし':how!=='set'||kind!=='use'?'':!place?'設定と同じ':(n=>n==null?'目標なし':n+'（設定と同じ）')(goalSet(v.name,place)))});
  if(!typed)why.push('項目名を入れてください。');else if(typed.length>40)why.push('項目名は、40文字までにしてください。');
  if(!kind)why.push('種類は「消耗品」か「道具」で書いてください。');
  if(!g('place'))why.push('保管場所を入れてください。');else if(!place)why.push('「'+g('place')+'」は登録されていない保管場所です。「事務所」か、登録してある車両の名前で書いてください。');
  if(typed&&place&&sameSupply(v.name,place))return out('same','同じ保管場所に、同じ項目名の備品があります。');
  if(!g('count'))why.push('ストック数を入れてください。');else if(count==null)why.push('ストック数は、0から'+MAX+'までの数字だけで書いてください。');
  if(!how)why.push('目標の決め方は「設定と同じ」か「個別に決める」で書いてください。');
  if(g('goal')){if(goal==null)why.push('目標数は、0から'+MAX+'までの数字だけで書いてください。');else if(kind==='tool')why.push('道具には、目標数を付けません。目標数を空にしてください。');else if(how==='set')why.push('目標数を使う時は、目標の決め方を「個別に決める」にしてください。');}
  if(why.length)return out('bad',why.join('\n'));
  if(seen.some(x=>x.name===v.name&&x.place===v.place))return out('same','上の行と同じ保管場所の、同じ項目名です。');
  seen.push(v);return out('add');});},
 batches:()=>supplies.imports||[],
 add:(list,file)=>addSupplies(list,file,me,clockMs(NOW)),undo:undoSupplies,
 sample:['マスキングテープ,消耗品,事務所,4,個別に決める,10','ゴミ袋（大）,消耗品,ユート（BC56DE）,25,設定と同じ,','脚立,道具,事務所,2,,','軍手,消耗品,事務所,60,,','養生テープ,消耗品,3トン車,5,,']});
export const supplyCsvButton=me=>csvOf(SUPPLY(me));

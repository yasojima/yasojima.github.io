import {el,button,icon} from './elements.js';
import {clipText,tipText,toast,field} from './rough-settings-view.js';
import {money} from './rough-bookings-view.js';
import {flagName,flags,markers,markerColor} from './rough-settings-extra.js';
import {STORE,people,reviewPairs,resetStore,parseCsv,guessColumn,judgeRows,addImports,CSV_FIELDS,SAMPLE_CSV} from './rough-customers-data.js';
import {WORD,customerHref,none,dayCell,openRow,plainDialog,rows} from './rough-customers-parts.js';
import {detailView} from './rough-customers-detail.js';
import {ARCHIVED} from './rough-customers-parts.js';
import {reviewDialog} from './rough-customers-review.js';
import {documentLink} from '../core/local-files.js';
export {customerHref};

// Rough of 顧客名簿 (叩き台, not adopted). The list copies the big field-service tools (調査：運用記録/
// 20261210_顧客名簿の競合調査): Jobber's Clients list (Status・Tags filters, Import・Export from More actions),
// Housecall Pro's 「Edit columns」 and 「Manage duplicates」, ServiceTitan's customer list report (columns, first order).

// ---- the list ----
// Fixed-length columns have a fixed width; 名前, タグ and the words on the right share what is left.
// The first columns are the 仕様's nine (U80・U86). The others, as in Housecall Pro, are chosen in 「表示する列」.
// sort: what the first click does ('up' smallest or A first, 'down' largest or newest first).
// An archived customer shows アーカイブ in place of the ステータス (Jobber's Status: Archived).
const flagCell=p=>{const n=p.archived?ARCHIVED.name:flagName(p.flag);return n?clipText(n):none();};
// In the list the ステータス and the タグ are words only; a tag's colour is a small dot before it.
const tagCell=p=>{const m=p.marks;if(!m.length)return none();
 return el('span',{class:'rough-cs-tag is-'+markerColor(m[0])},m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]));};
const nextCell=p=>p.next?dayCell(p.next):p.next===''?el('span',{text:'日時未選択'}):none();
const COLUMNS=[
 {key:'id',head:'顧客ID',w:96,always:true,sort:'up',by:p=>p.id,words:['小さい順','大きい順'],cell:p=>el('a',{href:customerHref(p.id),class:'rough-cs-id',text:p.id})},
 {key:'name',head:'名前',always:true,sort:'up',by:p=>p.name.toLowerCase(),words:['A→Z','Z→A'],cls:'customer-name',cell:p=>clipText(p.name)},
 {key:'flag',head:WORD.flag,w:88,on:true,cell:flagCell},
 {key:'tag',head:WORD.tag,on:true,cell:tagCell},
 {key:'count',head:'利用回数',w:84,num:true,on:true,sort:'down',by:p=>p.count,words:['少ない順','多い順'],cell:p=>el('span',{text:p.count+'回'})},
 {key:'total',head:'累計売上',w:120,num:true,on:true,sort:'down',by:p=>p.total,words:['小さい順','大きい順'],cell:p=>p.count?el('span',{text:money(p.total)}):none()},
 {key:'due',head:'未払い',w:96,num:true,sort:'down',by:p=>p.owed,words:['小さい順','大きい順'],cell:p=>p.owed?el('span',{text:money(p.owed)}):none()},
 {key:'since',head:'登録日',w:104,sort:'down',by:p=>p.since,words:['古い順','新しい順'],cell:p=>dayCell(p.since)},
 {key:'first',head:'初回利用',w:104,on:true,sort:'down',by:p=>p.first||'',words:['古い順','新しい順'],cell:p=>dayCell(p.first)},
 {key:'latest',head:'最終利用',w:104,on:true,sort:'down',by:p=>p.latest||'',words:['古い順','新しい順'],cell:p=>dayCell(p.latest)},
 {key:'next',head:'次の予約',w:116,sort:'up',by:p=>p.next||(p.next===''?'9999':''),words:['近い順','遠い順'],cell:nextCell},
 {key:'phone',head:'電話番号',w:148,cell:p=>clipText(p.phone)},
 {key:'place',head:'地域',on:true,cell:p=>p.place?clipText(p.place):none()},
 {key:'found',head:'きっかけ',cell:p=>clipText(p.found)},
 {key:'pay',head:'主な決済方法',cell:p=>p.pay?clipText(p.pay):none()},
 {key:'mail',head:'メール',cell:p=>clipText(p.mail)}];
const COLS_STORE=STORE+'-columns';
const firstCols=()=>COLUMNS.filter(c=>c.on).map(c=>c.key);
const readCols=()=>{try{const x=JSON.parse(sessionStorage.getItem(COLS_STORE));return Array.isArray(x)?x:firstCols();}catch{return firstCols();}};
// Kept for the tab, so coming back from a customer shows the list as it was left.
const EMPTY={flags:[],markMode:'',marks:[],places:[],useFrom:'',useTo:'',found:[],quote:'',due:'',next:'',pay:'',countMin:'',countMax:'',totalMin:'',totalMax:'',refundMin:'',refundMax:''};
const state={q:'',page:1,size:25,sort:'latest',dir:'desc',filter:structuredClone(EMPTY),cols:readCols()};
const PAGE_SIZES=[10,25,50,100];
const shownCols=()=>COLUMNS.filter(c=>c.always||state.cols.includes(c.key));
const filterCount=()=>{const f=state.filter;return [f.flags.length,f.markMode&&f.marks.length,f.places.length,f.useFrom||f.useTo,f.found.length,f.quote,f.due,f.next,f.pay,
 f.countMin!==''||f.countMax!=='',f.totalMin!==''||f.totalMax!=='',f.refundMin!==''||f.refundMax!=='',f.withArchived].filter(Boolean).length;};
const inRange=(v,min,max)=>(min===''||v>=Number(min))&&(max===''||v<=Number(max));
const yesNo=(want,has)=>!want||(want==='yes')===has;
function matches(p,f=state.filter){
 const q=state.q.trim().toLowerCase(),digits=q.replace(/[^0-9]/g,'');
 if(q&&![p.name,p.mail,p.id,...p.list.map(b=>b.no)].some(x=>(x||'').toLowerCase().includes(q))&&!(digits.length>=3&&p.phone.replace(/[^0-9]/g,'').includes(digits)))return false;
 // As in Jobber, archived customers leave the list and come back with the ステータス「アーカイブ」.
 if(p.archived?!f.withArchived&&!f.flags.includes(ARCHIVED.key):f.flags.length&&!f.flags.includes(p.flag))return false;
 if(f.markMode==='and'&&f.marks.length&&!f.marks.every(m=>p.marks.includes(m)))return false;
 if(f.markMode==='not'&&f.marks.length&&f.marks.some(m=>p.marks.includes(m)))return false;
 if(f.places.length&&!f.places.includes(p.place))return false;
 // 利用日（開始日・終了日）: a paid use on a day in the range.
 if((f.useFrom||f.useTo)&&!p.useDays.some(t=>{const d=t.slice(0,10);return (!f.useFrom||d>=f.useFrom)&&(!f.useTo||d<=f.useTo);}))return false;
 if(f.found.length&&!f.found.includes(p.found))return false;
 if(f.pay&&!p.pays.includes(f.pay))return false;
 if(!yesNo(f.quote,p.quoteSent)||!yesNo(f.due,p.owed>0)||!yesNo(f.next,p.next!==null))return false;
 return inRange(p.count,f.countMin,f.countMax)&&inRange(p.total,f.totalMin,f.totalMax)&&inRange(p.refunded,f.refundMin,f.refundMax);
}
// When nothing is found but archived customers would be, say so and offer to show them.
// 「アーカイブも表示」 adds them to what is shown, whatever the ステータス of the others (cleared with the conditions).
function hiddenNote(all,redraw){
 if(state.filter.flags.includes(ARCHIVED.key)||state.filter.withArchived)return null;
 const f=state.filter,more={...f,withArchived:true},n=all.filter(p=>p.archived&&matches(p,more)).length;
 return n?el('span',{class:'rough-cs-hidden'},'アーカイブしたお客様に '+n+'人います。',button('アーカイブも表示',()=>{state.filter=more;state.page=1;redraw();},{class:'rough-link-button'})):null;
}
// 最初の並びは最終利用の新しい順（ServiceTitan の顧客一覧のレポートと同じ）。空の欄は並べ替えの向きによらず下へ、
// 同じ値の中は登録日の新しい順。
const blank=v=>v===''||v==null;
function order(list){
 const c=COLUMNS.find(x=>x.key===state.sort&&x.by)||COLUMNS.find(x=>x.key==='latest'),dir=state.dir==='asc'?1:-1;
 return [...list].sort((a,b)=>{const x=c.by(a),y=c.by(b);if(blank(x)||blank(y))return (blank(x)?1:0)-(blank(y)?1:0)||b.since-a.since;return (x<y?-1:x>y?1:0)*dir||b.since-a.since;});
}
function sortHead(c,redraw){
 const on=state.sort===c.key,dir=on?(state.dir==='asc'?'ascending':'descending'):'none';
 const now=dir==='none'?'並び替えていない':c.words[dir==='ascending'?0:1];
 return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th'+(c.num?' is-num':'')+(on?' is-sorted':'')},button([c.head,el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{
  if(on)state.dir=state.dir==='asc'?'desc':'asc';else{state.sort=c.key;state.dir=c.sort==='up'?'asc':'desc';}state.page=1;redraw();document.querySelector('.rough-cs-list th.is-sorted .sort-button')?.focus();
 },{class:'sort-button','aria-label':c.head+'で並び替え（今は'+now+'）'}));
}
const listRow=(p,cols)=>el('tr',{...openRow(customerHref(p.id)),'aria-label':p.name+'の詳細を開く'},
 cols.map(c=>el('td',{class:((c.num?'is-num ':'')+(c.cls||'')).trim()},c.cell(p))));
// The words to pick from, in the filter: what the customers on the list have.
const choices=(all,get)=>[...new Set(all.flatMap(p=>[get(p)].flat()).filter(Boolean))].sort();

// 詳細検索: one window opened from the funnel (Housecall Pro・ServiceM8 と同じく、選んでから「絞り込む」).
// The order is the 仕様's: ステータス above タグ, and 決済方法・利用回数・累計売上・返金額 at the bottom.
function filterDialog(redraw){
 const f=structuredClone(state.filter),all=people();
 const box=(name,value,label,checked)=>{const x=el('input',{type:'checkbox',name,value});x.checked=checked;return el('label',{class:'rough-check'},x,label);};
 const radio=(name,value,label,checked)=>{const x=el('input',{type:'radio',name,value});x.checked=checked;return el('label',{class:'rough-check'},x,label);};
 const radios=(name,list,now)=>el('div',{class:'rough-cs-radios'},list.map(([v,l])=>radio(name,v,l,now===v)));
 const pair=(a,b,unit='')=>{const lo=el('input',{type:'number',min:0,inputmode:'numeric',value:a,'aria-label':'下限'}),hi=el('input',{type:'number',min:0,inputmode:'numeric',value:b,'aria-label':'上限'});
  return {lo,hi,node:el('div',{class:'rough-cs-range'},unit?el('span',{text:unit}):null,lo,el('span',{text:'〜'}),unit?el('span',{text:unit}):null,hi)};};
 const YES_NO=[['','指定しない'],['yes','あり'],['no','なし']];
 const markWrap=el('div',{class:'rough-cs-checks'},markers().map(m=>box('mark',m.name,m.name,f.marks.includes(m.name))));
 const placeWrap=el('div',{class:'rough-cs-checks'},choices(all,p=>p.place).map(x=>box('place',x,x,f.places.includes(x))));
 const foundWrap=el('div',{class:'rough-cs-checks'},choices(all,p=>p.found).map(x=>box('found',x,x,f.found.includes(x))));
 const markMode=radios('markMode',[['','指定しない'],['and','すべて付いている'],['not','どれも付いていない']],f.markMode);
 const placeMode=radios('placeMode',[['','指定しない'],['on','指定する']],f.places.length?'on':'');
 const foundMode=radios('foundMode',[['','指定しない'],['on','指定する']],f.found.length?'on':'');
 const from=el('input',{type:'date',value:f.useFrom,'aria-label':'開始日'}),to=el('input',{type:'date',value:f.useTo,'aria-label':'終了日'});
 const count=pair(f.countMin,f.countMax),total=pair(f.totalMin,f.totalMax,'$'),refund=pair(f.refundMin,f.refundMax,'$');
 const body=el('div',{class:'rough-form rough-cs-filter'},
  // 「アーカイブも表示」 is one of the conditions (Gmail's 「Include archived」): kept by 絞り込む, gone with 条件をクリア or when unticked.
  field(WORD.flag,el('div',{},el('div',{class:'rough-cs-checks'},[...flags(),ARCHIVED].map(x=>box('flag',x.key,x.name,f.flags.includes(x.key)))),
   el('div',{class:'rough-cs-checks'},box('withArchived','on','アーカイブも表示',!!f.withArchived))),552,null,'アーカイブしたお客様は、次の時だけ出ます。\n・「'+ARCHIVED.name+'」を選んだ時：アーカイブしたお客様だけ\n・「アーカイブも表示」を付けた時：ほかのお客様と一緒に'),
  field(WORD.tag,el('div',{},markMode,markWrap),552,null,'「すべて付いている」は、選んだ'+WORD.tag+'が全部付いているお客様を出します。\n「どれも付いていない」は、選んだ'+WORD.tag+'が1つも付いていないお客様を出します。'),
  field('地域',el('div',{},placeMode,placeWrap),552),
  field('利用日',el('div',{class:'rough-cs-range is-date'},from,el('span',{text:'〜'}),to),552,null,'この期間に、支払い済みの利用があったお客様を出します。\n片方だけでも選べます。'),
  field('きっかけ',el('div',{},foundMode,foundWrap),552,null,'お客様が最初に予約した時の広告の媒体です。'),
  field('見積書',radios('quote',YES_NO,f.quote),552,null,'見積書を送った予約があるかどうかです。'),
  field('未払い',radios('due',YES_NO,f.due),552,null,'請求したお金のうち、まだ受け取っていない金額があるかどうかです。\nまだ請求していないお金と、回収不能として閉じたものは入りません。'),
  field('次の予約',radios('next',YES_NO,f.next),552,null,'これからの予約（日時がまだ決まっていない予約も含みます）があるかどうかです。'),
  field('決済方法',radios('pay',[['','指定しない'],...choices(all,p=>p.pays).map(x=>[x,x])],f.pay),552,null,'その方法で支払ったことがあるお客様を出します。\n方法の名前は、予約一覧で受け取りを記録した時のものです。'),
  field('利用回数',count.node,552,null,'支払い済みの利用を数えます。\n無料の見積もりだけの予約は数えません。\n0〜0にすると、まだ利用のないお客様を探せます。'),
  field('累計売上',total.node,552,null,'支払い済みの利用で受け取った金額の合計（返金を引いた額）です。'),
  field('返金額',refund.node,552,null,'このお客様のすべての予約の返金の合計です。'));
 const sync=()=>{const v=n=>body.querySelector('input[name="'+n+'"]:checked')?.value;markWrap.hidden=!v('markMode');placeWrap.hidden=v('placeMode')!=='on';foundWrap.hidden=v('foundMode')!=='on';};
 body.addEventListener('change',sync);sync();
 const got=name=>[...body.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>x.value);
 const apply=close=>{const one=n=>got(n)[0]||'';
  state.filter={flags:got('flag'),withArchived:got('withArchived').length>0,markMode:one('markMode'),marks:one('markMode')?got('mark'):[],places:one('placeMode')==='on'?got('place'):[],found:one('foundMode')==='on'?got('found'):[],
   useFrom:from.value,useTo:to.value,quote:one('quote'),due:one('due'),next:one('next'),pay:one('pay'),
   countMin:count.lo.value,countMax:count.hi.value,totalMin:total.lo.value,totalMax:total.hi.value,refundMin:refund.lo.value,refundMax:refund.hi.value};
  state.page=1;close();redraw();};
 plainDialog('詳細検索','選んだ条件をすべて満たすお客様を出します。\n上の検索欄と一緒に使えます。',body,close=>[
  el('span',{class:'rough-foot-left'},button('条件をクリア',()=>{state.filter=structuredClone(EMPTY);state.page=1;close();redraw();})),button('キャンセル',close),button([icon('filter'),' 絞り込む'],()=>apply(close),{class:'primary'})],620)
  .classList.add('rough-cs-filterdialog');
}
// 表示する列 (Housecall Pro の「Edit columns」): tick the columns to show. 顧客ID and 名前 are always shown.
function columnDialog(redraw){
 const list=el('div',{class:'rough-cs-colchecks'},COLUMNS.map(c=>{const x=el('input',{type:'checkbox',name:'col',value:c.key});x.checked=c.always||state.cols.includes(c.key);x.disabled=!!c.always;return el('label',{class:'rough-check'},x,c.head);}));
 const show=(keys,close)=>{state.cols=keys;try{sessionStorage.setItem(COLS_STORE,JSON.stringify(keys));}catch{/* kept until reload */}
  if(!shownCols().some(c=>c.key===state.sort)){state.sort='latest';state.dir='desc';}close();redraw();};
 plainDialog('表示する列','チェックを付けた列を、一覧に出します。\n顧客IDと名前は、いつも出します。\n列を多くすると、表を横に動かして見ることになります。',el('div',{class:'rough-form rough-cs-filter'},list),close=>[
  el('span',{class:'rough-foot-left'},button('最初の列に戻す',()=>{list.querySelectorAll('input:not(:disabled)').forEach(x=>{x.checked=firstCols().includes(x.value);});})),
  button('キャンセル',close),button('表示する',()=>show([...list.querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value),close),{class:'primary'})],480).classList.add('rough-cs-coldialog');
}

// ---- CSV（Jobber の「Import clients」「Export clients」と同じく、一覧の上から。管理者権限以上だけ） ----
function importDialog(redraw){
 let rowsIn=[],heads=[],map={},close=()=>{};
 const file=el('input',{type:'file',accept:'.csv,text/csv','aria-label':'CSVのファイル'});
 const step=el('div',{class:'rough-cs-import'}),go=button('取り込む',()=>run(),{class:'primary',disabled:true});
 const KIND={add:'追加する',same:'追加しない',bad:'読めない'};
 function draw(name){
  const judged=judgeRows(rowsIn,map),n=k=>judged.filter(x=>x.kind===k).length;
  go.disabled=!n('add');go.textContent=n('add')?n('add')+'人を取り込む':'取り込む';
  const maps=el('div',{class:'rough-cs-maps'},CSV_FIELDS.map(([k,label])=>field(label,el('select',{'aria-label':label+'の列',onchange:e=>{map[k]=Number(e.target.value);draw(name);}},
   [el('option',{value:-1,text:'使わない'}),...heads.map((h,i)=>{const o=el('option',{value:i,text:h||'（'+(i+1)+'列目）'});o.selected=map[k]===i;return o;})]),132)));
  step.replaceChildren(el('p',{class:'rough-cs-importfile',text:name+'（'+rowsIn.length+'行）'}),
   el('h3',{text:'列を合わせる'}),maps,
   el('h3',{},'取り込む前の確認',el('span',{class:'rough-cs-importsum',text:'追加 '+n('add')+'人・同じお客様 '+n('same')+'人・読めない '+n('bad')+'行'})),
   rows([['行','is-num'],['名前'],['電話番号'],['メール'],['住所'],['結果']],judged.map((x,i)=>el('tr',{class:'is-'+x.kind},el('td',{class:'is-num',text:String(i+2)}),el('td',{},clipText(x.v.name||'—')),el('td',{},clipText(x.v.phone||'—')),
    el('td',{},clipText(x.v.mail||'—')),el('td',{},clipText(x.v.address||'—')),el('td',{},x.why?tipText(KIND[x.kind],x.why):clipText(KIND[x.kind])))),'行がありません。','rough-cs-importtable'));
 }
 const load=(text,name)=>{const all=parseCsv(text.replace(/^﻿/,''));heads=all[0]||[];rowsIn=all.slice(1);
  map=Object.fromEntries(CSV_FIELDS.map(([k,,words])=>[k,guessColumn(heads,words)]));draw(name);};
 file.addEventListener('change',()=>{const f=file.files[0];if(!f)return;const r=new FileReader();r.onload=()=>load(String(r.result),f.name);r.readAsText(f);});
 function run(){
  const add=judgeRows(rowsIn,map).filter(x=>x.kind==='add').map(x=>x.v);
  addImports(add);close();redraw();toast(add.length+'人を取り込みました');
 }
 step.append(el('p',{class:'rough-cs-empty',text:'1行目に列の名前があるCSVを選んでください。'}),file);
 plainDialog('CSVを取り込む','業者が持っている名簿を取り込みます。\n名前と、電話番号かメールのどちらかが同じ人は、今のお客様と同じ人として追加しません。\n取り込んだ人は、今までのお客様として「利用あり」になります（新規の印は付きません）。',step,c=>{close=c;return [
  el('span',{class:'rough-foot-left'},button('見本のCSVを使う',()=>load(SAMPLE_CSV,'見本.csv'))),button('キャンセル',c),go];},760).classList.add('rough-cs-importdialog');
}
const csvCell=v=>/[",\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
function exportCsv(list){
 const heads=['顧客ID','名前','電話番号','メール','登録の住所',WORD.flag,WORD.tag,'利用回数','累計売上','未払い','初回利用','最終利用','登録日','きっかけ','主な決済方法'];
 const day=t=>t?new Date(t).toISOString().slice(0,10):'';
 const lines=[heads,...list.map(p=>[p.id,p.name,p.phone,p.mail,p.home,(p.archived?ARCHIVED.name:flagName(p.flag))||'',p.marks.join('・'),String(p.count),String(p.total),String(p.owed),day(p.first),day(p.latest),day(p.since),p.found,p.pay])];
 const blob=new Blob(['﻿'+lines.map(r=>r.map(x=>csvCell(String(x??''))).join(',')).join('\r\n')],{type:'text/csv'});
 // A download goes through documentLink, the one gate the guard lets a local file out by.
 const a=documentLink(el('a',{download:'customers-'+new Date().toISOString().slice(0,10)+'.csv'}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast(list.length+'人をCSVに書き出しました');
}

function listView(role){
 const admin=role==='company_admin';
 const node=el('section',{class:'bookings-content rough-cs-list'});
 const search=el('input',{type:'search',placeholder:'名前・電話番号・メール・受付番号・顧客IDで検索','aria-label':'名前・電話番号・メール・受付番号・顧客IDで検索',autocomplete:'off',value:state.q});
 const run=()=>{state.q=search.value;state.page=1;draw();};
 search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run();}});
 search.addEventListener('input',()=>{if(!search.value&&state.q)run();});
 const funnel=button(icon('filter'),()=>filterDialog(draw),{class:'rough-side rough-cs-funnel','aria-label':'詳細検索',title:'詳細検索'});
 const badge=el('span',{class:'rough-cs-badge'});funnel.append(badge);
 const columns=button(icon('table-columns'),()=>columnDialog(draw),{class:'rough-side rough-cs-funnel rough-cs-columns','aria-label':'表示する列',title:'表示する列'});
 const clear=button('条件をクリア',()=>{state.filter=structuredClone(EMPTY);state.page=1;draw();},{class:'rough-link-button rough-cs-clear'});
 let shownList=[];
 const csv=admin?el('div',{class:'rough-cs-csv'},button([icon('file-import'),' CSVを取り込む'],()=>importDialog(draw),{class:'rough-side'}),button([icon('file-export'),' CSVに書き出す'],()=>exportCsv(shownList),{class:'rough-side'})):null;
 const bar=el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},search,button([icon('search'),' 検索'],run,{class:'rough-cs-go'}),funnel,columns,clear,csv);
 const review=el('div',{class:'rough-cs-review',role:'status'});
 const body=el('div'),count=el('div',{class:'count',role:'status'}),pager=el('div',{class:'pagination'});
 function draw(){
  const all=people(),list=order(all.filter(p=>matches(p))),pages=Math.max(1,Math.ceil(list.length/state.size)),cols=shownCols();shownList=list;
  state.page=Math.min(Math.max(1,Number(state.page)||1),pages);
  const from=(state.page-1)*state.size,shown=list.slice(from,from+state.size),n=filterCount();
  badge.textContent=n?String(n):'';badge.hidden=!n;funnel.classList.toggle('is-on',!!n);clear.hidden=!n;
  const pairs=admin?reviewPairs(all):[];
  review.hidden=!pairs.length;
  review.replaceChildren(...(pairs.length?[el('span',{class:'rough-cs-reviewtext'},el('strong',{text:'確認事項'}),'似たお客様が '+pairs.length+'組 います'),button('確認する',()=>reviewDialog(draw),{class:'rough-side'})]:[]));
  // The words share what the fixed columns leave; each needs about 120px before the table scrolls in its frame.
  const least=cols.reduce((s,c)=>s+(c.w||120),0);
  body.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table rough-cs-table rough-cs-full',style:'min-width:'+least+'px'},
   el('colgroup',{},cols.map(c=>el('col',c.w?{style:'width:'+c.w+'px'}:{}))),
   el('thead',{},el('tr',{},cols.map(c=>c.sort?sortHead(c,draw):el('th',{scope:'col',class:c.num?'is-num':'',text:c.head})))),
   el('tbody',{},shown.length?shown.map(p=>listRow(p,cols)):el('tr',{},el('td',{colspan:cols.length,class:'empty'},'該当するお客様はいません。',hiddenNote(all,draw)))))));
  count.textContent=list.length?'全'+list.length+'人中 '+(from+1)+'～'+(from+shown.length)+'人':'全0人';
  const go=x=>{state.page=x;draw();};
  pager.replaceChildren(button('‹ 前へ',()=>go(state.page-1),{disabled:state.page<=1}),el('span',{text:'ページ'}),
   el('input',{type:'number',min:1,max:pages,value:state.page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
   button('次へ ›',()=>go(state.page+1),{disabled:state.page>=pages}),
   el('label',{},'1ページの表示件数 ',el('select',{'aria-label':'1ページの表示件数',onchange:e=>{state.size=Number(e.target.value);go(1);}},PAGE_SIZES.map(v=>{const o=el('option',{value:v,text:String(v)});o.selected=v===state.size;return o;}))));
 }
 draw();
 node.append(bar,review,body,el('div',{class:'rough-bk-foot'},pager,count));
 return node;
}

// The review-only control (見本を最初に戻す) sits in the sidebar, as on 予約一覧.
export function roughCustomersView(me='',role='company_admin',query=new URLSearchParams()){
 const id=query.get('id');
 const node=id?detailView(id,role,query):listView(role);
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'顧客名簿の見本（確認用）'},el('div',{class:'menu-group',text:'顧客名簿の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},button('見本を最初に戻す',()=>{resetStore();try{sessionStorage.removeItem(COLS_STORE);}catch{/* nothing kept */}state.filter=structuredClone(EMPTY);state.q='';state.cols=firstCols();state.sort='latest';state.dir='desc';dispatchEvent(new HashChangeEvent('hashchange'));toast('顧客名簿の見本を最初の状態に戻しました');})));
 return {title:'顧客名簿',titleIcon:'users',node,mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);if(id)window.scrollTo(0,0);},dispose(){tools.remove();}};
}

import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {sw} from './rough-switch.js';
import {clipText,tipText,infoTip,toast,undoToast,field,confirmPopup,roughDialog,customFields,fieldText} from './rough-settings-view.js';
import {money,placeLink,listWhen,openMenu} from './rough-bookings-view.js';
import {flagName,flags,markers,markerColor} from './rough-settings-extra.js';
import {STORE,people,reviewPairs,resetStore,parseCsv,guessColumn,judgeRows,addImports,csvFields,SAMPLE_CSV,matchesText,batches,undoImport,own} from './rough-customers-data.js';
import {WORD,ARCHIVED,customerHref,none,dayCell,openRow,plainDialog,rows} from './rough-customers-parts.js';
import {openBeside} from './rough-beside.js';
import * as detail from './rough-customers-detail.js';
import {detailView,customerActs} from './rough-customers-detail.js';
import {reviewDialog} from './rough-customers-review.js';
import {documentLink} from '../core/local-files.js';
export {customerHref};

// Rough of 顧客名簿 (叩き台, not adopted). Four layouts of the same list are compared (左メニューの「顧客名簿の見本（確認用）」):
// 案A has 予約一覧's frame (2026-12-12 本人「同じようなものって同じような列に…ワイヤーフレームを統一して」); 案B・C・D take the
// look of a big tool's client list. All four do the same things (search, filters, sorting, columns, CSV, the row's actions);
// only the look and the way the information is put together differ.

// ---- the columns ----
// The same thing has the same word and the same look as on 予約一覧: フラグ・マーカー plain text, 住所 a link to Google Maps
// like its 現場, 次の予約 written like its 予約日時, the money still owed a red dot like its 支払い 「未払い」.
const ABBR=[[/ Street\b/,' St'],[/ Road\b/,' Rd'],[/ Avenue\b/,' Ave'],[/ Parade\b/,' Pde']];
const shortAddress=a=>ABBR.reduce((s,[x,y])=>s.replace(x,y),a.split(',').slice(0,2).join(',').trim());
const flagText=p=>p.archived?ARCHIVED.name:flagName(p.flag);
const flagCell=p=>{const n=flagText(p);return n?clipText(n):none();};
// 案B: Jobber's Status column, a word with a small dot (利用あり green, 新規 orange, アーカイブ grey).
const FLAG_DOT={used:'green',new:'orange'};
const flagDotCell=p=>{const n=flagText(p);return n?el('span',{class:'rough-bk-dot is-'+(p.archived?'grey':FLAG_DOT[p.flag]||'grey')},n):none();};
const markCell=p=>{const m=p.marks;return !m.length?none():m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]);};
// 案A: the colour of the first marker on the text only, as on 予約一覧's reception card (要注意 red; blue 見積のみ black, see rough-customers.css).
const markColorCell=p=>{const m=p.marks,cls='rough-marker rough-cs-markcell is-'+markerColor(m[0]);return !m.length?none():m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n'),cls):clipText(m[0],cls);};
const homeCell=p=>p.home?placeLink(shortAddress(p.home),'住所'):none();
const nextCell=p=>p.next?listWhen(p.next):p.next===''?el('span',{text:'日時未選択'}):none();
const dueCell=p=>p.owed?el('span',{class:'rough-bk-dot is-red'},money(p.owed)):none();
// w: the width of a column whose content has a fixed length; the others share what is left (min: before the table scrolls).
// sort: what the first click does ('up' smallest or A first, 'down' largest or newest first).
const COLUMNS={
 latest:{head:'最終利用',w:112,sort:'down',by:p=>p.latest||'',words:['古い順','新しい順'],cell:p=>dayCell(p.latest)},
 name:{head:'氏名',min:120,sort:'up',by:p=>p.name.toLowerCase(),words:['A→Z','Z→A'],cls:'customer-name',cell:p=>clipText(p.name)},
 flag:{head:WORD.flag,w:92,cell:flagCell,dot:flagDotCell},
 mark:{head:WORD.tag,w:110,cell:markCell,color:markColorCell},
 count:{head:'利用回数',w:100,num:true,sort:'down',by:p=>p.count,words:['少ない順','多い順'],cell:p=>el('span',{text:p.count+'回'})},
 total:{head:'累計売上',w:116,num:true,sort:'down',by:p=>p.total,words:['小さい順','大きい順'],cell:p=>p.count?el('span',{text:money(p.total)}):none()},
 home:{head:'住所',min:140,cls:'rough-cs-home',cell:homeCell},
 next:{head:'次の予約',w:136,sort:'up',by:p=>p.next||(p.next===''?'9999':''),words:['近い順','遠い順'],cell:nextCell},
 due:{head:'未払い',w:108,num:true,sort:'down',by:p=>p.owed,words:['小さい順','大きい順'],cell:dueCell},
 id:{head:'顧客ID',w:104,sort:'up',by:p=>p.id,words:['小さい順','大きい順'],cell:p=>el('span',{class:'rough-cs-idcell',text:p.id})},
 first:{head:'初回利用',w:112,sort:'down',by:p=>p.first||'',words:['古い順','新しい順'],cell:p=>dayCell(p.first)},
 since:{head:'登録日',w:112,sort:'down',by:p=>p.since,words:['古い順','新しい順'],cell:p=>dayCell(p.since)},
 phone:{head:'電話番号',w:140,cell:p=>p.phone?clipText(p.phone):none()},
 mail:{head:'メール',min:150,cell:p=>p.mail?clipText(p.mail):none()},
 place:{head:'地域',min:120,cell:p=>p.place?clipText(p.place):none()},
 found:{head:'きっかけ',min:110,cell:p=>clipText(p.found)},
 pay:{head:'主な決済方法',min:120,cell:p=>p.pay?clipText(p.pay):none()},
 company:{head:'会社名',min:120,sort:'up',by:p=>(p.org?.company||'').toLowerCase(),words:['A→Z','Z→A'],cell:p=>p.org?.company?clipText(p.org.company):none()}};
const ALL_KEYS=Object.keys(COLUMNS);

// ---- the four layouts ----
// first: the columns shown at first, in their order (the others follow in 「表示する列」). always: cannot be taken off.
// 案A: 予約一覧's order — a date first (予約日時 ↔ 最終利用), 氏名, フラグ, マーカー, the fixed-length ID・date・numbers, the address (現場 ↔ 住所),
//      the coming booking (対応状況 ↔ 次の予約), the money (支払い ↔ 未払い) and 「…」. 予約日時 and 氏名 stay put when it scrolls.
//      w・min: its own widths (2026-12-13 本人: on 13インチ scroll sideways rather than cut what is needed), so マーカー (as wide as
//      予約一覧's), 次の予約 and 住所 (the street and the suburb) are shown whole.
// 案B: Jobber's Clients list (Name・Address・Tags・Status・Last activity; Tags and Status chips, the search on the right).
// 案C: Tradify's Customers (Active・Archived tabs; Customer Name・Address・Phone・Email) with Housecall Pro's status tabs.
// 案D: ServiceTitan's call booking (search, the results, the customer on the right) and 予約一覧's 案B (list and detail side by side).
const PLANS={
 a:{label:'案A：予約一覧とそろえた表',first:['latest','name','flag','mark','id','first','count','total','home','next','due'],always:['latest','name'],menu:true,w:{mark:134,next:144},min:{name:132,home:192}},
 b:{label:'案B：Jobber の顧客一覧',first:['name','home','mark','flag','latest'],always:['name'],menu:true},
 c:{label:'案C：状態のタブと連絡先（Tradify）',first:['name','home','phone','mail','mark','latest'],always:['name'],menu:true},
 d:{label:'案D：一覧と選んだお客様を左右に（ServiceTitan）',first:['name','flag','latest'],always:['name'],menu:false}};
const PLAN_STORE='sukimakun-preview-csplan';
const planOf=()=>{try{const p=sessionStorage.getItem(PLAN_STORE);return PLANS[p]?p:'a';}catch{return 'a';}};
const COLS_STORE=STORE+'-columns';
const colsKey=plan=>COLS_STORE+'-'+plan;
const orderFor=plan=>[...PLANS[plan].first,...ALL_KEYS.filter(k=>!PLANS[plan].first.includes(k))];
const readCols=plan=>{try{const x=JSON.parse(sessionStorage.getItem(colsKey(plan)));return Array.isArray(x)?x:PLANS[plan].first;}catch{return PLANS[plan].first;}};
// Kept for the tab, so coming back from a customer shows the list as it was left.
const EMPTY={flags:[],withArchived:false,markMode:'',marks:[],kind:'',states:[],places:[],useFrom:'',useTo:'',found:[],quote:'',due:'',next:'',pay:'',countMin:'',countMax:'',totalMin:'',totalMax:'',refundMin:'',refundMax:''};
// The page size is the user's own choice for this list and is kept on this device (予約一覧 does the same).
const PAGE_SIZES=[10,25,50,100],SIZE_STORE='sukimakun-rough-customers-size';
const pageSize=()=>{try{const n=Number(localStorage.getItem(SIZE_STORE));return PAGE_SIZES.includes(n)?n:25;}catch{return 25;}};
const state={q:'',page:1,size:pageSize(),sort:'latest',dir:'desc',filter:structuredClone(EMPTY),plan:planOf(),sel:''};
state.cols=readCols(state.plan);
const shownKeys=()=>{const p=PLANS[state.plan];return orderFor(state.plan).filter(k=>p.always.includes(k)||state.cols.includes(k));};
const filterCount=()=>{const f=state.filter;return [f.flags.length,f.markMode&&f.marks.length,f.kind,f.states?.length||f.places.length,f.useFrom||f.useTo,f.found.length,f.quote,f.due,f.next,f.pay,
 f.countMin!==''||f.countMax!=='',f.totalMin!==''||f.totalMax!=='',f.refundMin!==''||f.refundMax!=='',f.withArchived].filter(Boolean).length;};
const inRange=(v,min,max)=>(min===''||v>=Number(min))&&(max===''||v<=Number(max));
const yesNo=(want,has)=>!want||(want==='yes')===has;
function matches(p,f=state.filter){
 // The search box (Jobber's search: name, phone, address, custom fields and client notes) reads matchesText.
 if(!matchesText(p,state.q))return false;
 if(f.kind&&(f.kind==='company')!==!!p.org)return false;
 // As in Jobber, archived customers leave the list and come back with the フラグ「アーカイブ」.
 if(p.archived?!f.withArchived&&!f.flags.includes(ARCHIVED.key):f.flags.length&&!f.flags.includes(p.flag))return false;
 if(f.markMode==='and'&&f.marks.length&&!f.marks.every(m=>p.marks.includes(m)))return false;
 if(f.markMode==='not'&&f.marks.length&&f.marks.some(m=>p.marks.includes(m)))return false;
 // 登録地 (U88・U89): a state picked alone takes all its localities; localities picked take only those.
 if(f.states?.length||f.places.length){const st=stateOf(p.place),mine=f.places.filter(x=>stateOf(x)===st);if(!(mine.length?mine.includes(p.place):f.states?.includes(st)))return false;}
 // 利用日（開始日・終了日）: a paid use on a day in the range.
 if((f.useFrom||f.useTo)&&!p.useDays.some(t=>{const d=t.slice(0,10);return (!f.useFrom||d>=f.useFrom)&&(!f.useTo||d<=f.useTo);}))return false;
 if(f.found.length&&!f.found.includes(p.found))return false;
 if(f.pay&&!p.pays.includes(f.pay))return false;
 if(!yesNo(f.quote,p.quoteSent)||!yesNo(f.due,p.owed>0)||!yesNo(f.next,p.next!==null))return false;
 return inRange(p.count,f.countMin,f.countMax)&&inRange(p.total,f.totalMin,f.totalMax)&&inRange(p.refunded,f.refundMin,f.refundMax);
}
// When nothing is found but archived customers would be, say so and offer to show them.
// 「アーカイブも表示」 adds them to what is shown, whatever the フラグ of the others (cleared with the conditions).
function hiddenNote(all,redraw){
 if(state.filter.flags.includes(ARCHIVED.key)||state.filter.withArchived)return null;
 const f=state.filter,more={...f,withArchived:true},n=all.filter(p=>p.archived&&matches(p,more)).length;
 return n?el('span',{class:'rough-cs-hidden'},'アーカイブしたお客様に '+n+'人います。',button('アーカイブも表示',()=>{state.filter=more;state.page=1;redraw();},{class:'rough-link-button'})):null;
}
// 最初の並びは最終利用の新しい順（ServiceTitan の顧客一覧のレポート、Jobber の Last activity と同じ）。空の欄は並べ替えの向きに
// よらず下へ、同じ値の中は登録日の新しい順。
const blank=v=>v===''||v==null;
function order(list){
 const c=COLUMNS[state.sort]?.by?COLUMNS[state.sort]:COLUMNS.latest,dir=state.dir==='asc'?1:-1;
 return [...list].sort((a,b)=>{const x=c.by(a),y=c.by(b);if(blank(x)||blank(y))return (blank(x)?1:0)-(blank(y)?1:0)||b.since-a.since;return (x<y?-1:x>y?1:0)*dir||b.since-a.since;});
}
function sortHead(k,redraw){
 const c=COLUMNS[k],on=state.sort===k,dir=on?(state.dir==='asc'?'ascending':'descending'):'none';
 const now=dir==='none'?'並び替えていない':c.words[dir==='ascending'?0:1];
 return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th'+(c.num?' is-num':'')+(on?' is-sorted':'')},button([c.head,el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{
  if(on)state.dir=state.dir==='asc'?'desc':'asc';else{state.sort=k;state.dir=c.sort==='up'?'asc':'desc';}state.page=1;redraw();document.querySelector('.rough-cs-list th.is-sorted .sort-button')?.focus();
 },{class:'sort-button','aria-label':c.head+'で並び替え（今は'+now+'）'}));
}
// The words to pick from, in the filter: what the customers on the list have.
const choices=(all,get)=>[...new Set(all.flatMap(p=>[get(p)].flat()).filter(Boolean))].sort();

// 登録地 (仕様 U88・U89, 2026-11-24 本人): the 8 states and territories by their English names, then, under a state ticked,
// its localities by first letter A–Z, each a row that opens and closes with a thin V at its right end.
const STATES=[['NSW','New South Wales'],['VIC','Victoria'],['QLD','Queensland'],['SA','South Australia'],['WA','Western Australia'],['TAS','Tasmania'],['NT','Northern Territory'],['ACT','Australian Capital Territory']];
const stateOf=place=>(place||'').split(', ')[1]||'';
function placeTree(places,f){
 const vee=open=>el('span',{class:'rough-cs-vee'+(open?' is-open':''),'aria-hidden':'true'});
 const fold=(head,kids,open,name)=>{const row=el('div',{class:'rough-cs-treerow',role:'button',tabindex:'0','aria-expanded':String(open),'aria-label':name+'を'+(open?'閉じる':'開く')},...head,vee(open));kids.hidden=!open;
  const flip=()=>{const o=kids.hidden;kids.hidden=!o;row.setAttribute('aria-expanded',String(o));row.setAttribute('aria-label',name+'を'+(o?'閉じる':'開く'));row.lastChild.classList.toggle('is-open',o);};
  row.addEventListener('click',e=>{if(!e.target.closest('input,label'))flip();});row.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===row){e.preventDefault();flip();}});return [row,kids];};
 return el('div',{class:'rough-cs-tree'},STATES.map(([ab,name])=>{
  const locs=places.filter(x=>stateOf(x)===ab),box=el('input',{type:'checkbox',name:'state',value:ab,'aria-label':name});box.checked=f.states.includes(ab)||f.places.some(x=>stateOf(x)===ab);
  const letters=[...new Set(locs.map(x=>x[0].toUpperCase()))].sort();
  const kids=el('div',{class:'rough-cs-treekids'},letters.length?letters.flatMap(L=>{const mine=locs.filter(x=>x[0].toUpperCase()===L).sort();
   return fold([el('span',{class:'rough-cs-treeletter',text:L+'（'+mine.length+'）'})],el('div',{class:'rough-cs-checks is-column rough-cs-treelocs'},mine.map(x=>{const c=el('input',{type:'checkbox',name:'place',value:x});c.checked=f.places.includes(x);return el('label',{class:'rough-check'},c,x.split(', ')[0]);})),mine.some(x=>f.places.includes(x)),L);})
   :[el('p',{class:'rough-cs-empty',text:'この州・準州のお客様はいません。'})]);
  const [row]=fold([el('label',{class:'rough-check'},box),el('span',{text:name})],kids,box.checked,name);
  box.addEventListener('change',()=>{if(box.checked&&kids.hidden)row.click();});
  return el('div',{class:'rough-cs-treestate'},row,kids);}));
}
// 詳細検索: one window opened from the funnel (Housecall Pro・ServiceM8 と同じく、選んでから「絞り込む」).
// The order is the 仕様's: フラグ above マーカー, and 決済方法・利用回数・累計売上・返金額 at the bottom.
function filterDialog(redraw){
 const f=structuredClone(state.filter),all=people();
 const box=(name,value,label,checked)=>{const x=el('input',{type:'checkbox',name,value});x.checked=checked;return el('label',{class:'rough-check'},x,label);};
 const one=n=>modes[n].value,modes={},radios=(name,list,now)=>{const x=sw(el('select',{'aria-label':name},list.map(([v,l])=>el('option',{value:v},l))));x.value=now;modes[name]=x;return x;};
 const pair=(a,b,unit='')=>{const lo=el('input',{type:'number',min:0,inputmode:'numeric',value:a,'aria-label':'下限'}),hi=el('input',{type:'number',min:0,inputmode:'numeric',value:b,'aria-label':'上限'});
  return {lo,hi,node:el('div',{class:'rough-cs-range'},unit?el('span',{text:unit}):null,lo,el('span',{text:'〜'}),unit?el('span',{text:unit}):null,hi)};};
 const YES_NO=[['','指定しない'],['yes','あり'],['no','なし']];
 const markWrap=el('div',{class:'rough-cs-checks'},markers().map(m=>box('mark',m.name,m.name,f.marks.includes(m.name))));
 const placeWrap=placeTree(choices(all,p=>p.place),f);
 const foundWrap=el('div',{class:'rough-cs-checks'},choices(all,p=>p.found).map(x=>box('found',x,x,f.found.includes(x))));
 const markMode=radios('markMode',[['','指定しない'],['and','すべて付いている'],['not','どれも付いていない']],f.markMode);
 const placeMode=radios('placeMode',[['','指定しない'],['on','指定する']],f.places.length||f.states.length?'on':'');
 const kindMode=radios('kind',[['','指定しない'],['person','個人'],['company','会社']],f.kind);
 const foundMode=radios('foundMode',[['','指定しない'],['on','指定する']],f.found.length?'on':'');
 const from=el('input',{type:'date',value:f.useFrom,'aria-label':'開始日'}),to=el('input',{type:'date',value:f.useTo,'aria-label':'終了日'});
 const count=pair(f.countMin,f.countMax),total=pair(f.totalMin,f.totalMax,'$'),refund=pair(f.refundMin,f.refundMax,'$');
 const body=el('div',{class:'rough-form rough-cs-filter'},
  // 「アーカイブも表示」 is one of the conditions (Gmail's 「Include archived」): kept by 絞り込む, gone with 条件をクリア or when unticked.
  field(WORD.flag,el('div',{},el('div',{class:'rough-cs-checks'},[...flags(),ARCHIVED].map(x=>box('flag',x.key,x.name,f.flags.includes(x.key)))),
   el('div',{class:'rough-cs-checks'},box('withArchived','on','アーカイブも表示',!!f.withArchived))),600,null,'アーカイブしたお客様は、次の時だけ出ます。\n・「'+ARCHIVED.name+'」を選んだ時：アーカイブしたお客様だけ\n・「アーカイブも表示」を付けた時：ほかのお客様と一緒に'),
  field(WORD.tag,el('div',{},markMode,markWrap),292,null,'「すべて付いている」は、選んだ'+WORD.tag+'が全部付いているお客様を出します。\n「どれも付いていない」は、選んだ'+WORD.tag+'が1つも付いていないお客様を出します。'),
  field('種類',kindMode,292,null,'お客様の詳細の「編集」で決めた、個人か会社かです。'),
  field('地域',el('div',{},placeMode,placeWrap),292,null,'州・準州を選ぶと、その中の地域が頭文字ごとに出ます。\n州・準州だけを選ぶと、その中のすべての地域のお客様を出します。\n地域も選ぶと、選んだ地域のお客様だけを出します。'),
  field('利用日',el('div',{class:'rough-cs-range is-date'},from,el('span',{text:'〜'}),to),292,null,'この期間に、支払い済みの利用があったお客様を出します。\n片方だけでも選べます。'),
  field('きっかけ',el('div',{},foundMode,foundWrap),292,null,'お客様が最初に予約した時の広告の媒体です。'),
  field('見積書',radios('quote',YES_NO,f.quote),292,null,'見積書を送った予約があるかどうかです。'),
  field('未払い',radios('due',YES_NO,f.due),292,null,'請求したお金のうち、まだ受け取っていない金額があるかどうかです。\nまだ請求していないお金と、回収不能として閉じたものは入りません。'),
  field('次の予約',radios('next',YES_NO,f.next),292,null,'これからの予約（日時がまだ決まっていない予約も含みます）があるかどうかです。'),
  field('決済方法',radios('pay',[['','指定しない'],...choices(all,p=>p.pays).map(x=>[x,x])],f.pay),292,null,'その方法で支払ったことがあるお客様を出します。\n方法の名前は、予約一覧で受け取りを記録した時のものです。'),
  field('利用回数',count.node,292,null,'支払い済みの利用を数えます。\n無料の見積もりだけの予約は数えません。\n0〜0にすると、まだ利用のないお客様を探せます。'),
  field('累計売上',total.node,292,null,'支払い済みの利用で受け取った金額の合計（返金を引いた額）です。'),
  field('返金額',refund.node,292,null,'このお客様のすべての予約の返金の合計です。'));
 const sync=()=>{markWrap.hidden=!one('markMode');placeWrap.hidden=one('placeMode')!=='on';foundWrap.hidden=one('foundMode')!=='on';};
 body.addEventListener('change',sync);sync();
 const got=name=>[...body.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>x.value);
 const apply=close=>{const states=one('placeMode')==='on'?got('state'):[];
  state.filter={flags:got('flag'),withArchived:got('withArchived').length>0,markMode:one('markMode'),marks:one('markMode')?got('mark'):[],kind:one('kind'),states,places:got('place').filter(x=>states.includes(stateOf(x))),found:one('foundMode')==='on'?got('found'):[],
   useFrom:from.value,useTo:to.value,quote:one('quote'),due:one('due'),next:one('next'),pay:one('pay'),
   countMin:count.lo.value,countMax:count.hi.value,totalMin:total.lo.value,totalMax:total.hi.value,refundMin:refund.lo.value,refundMax:refund.hi.value};
  state.page=1;close();redraw();};
 plainDialog('詳細検索','選んだ条件をすべて満たすお客様を出します。\n上の検索欄と一緒に使えます。',body,close=>[
  el('span',{class:'rough-foot-left'},button('条件をクリア',()=>{state.filter=structuredClone(EMPTY);state.page=1;close();redraw();})),button('キャンセル',close),button([icon('filter'),' 絞り込む'],()=>apply(close),{class:'primary'})],620)
  .classList.add('rough-cs-filterdialog');
}
// 表示する列 (Housecall Pro の「Edit columns」): tick the columns to show, for the layout on screen. The ones that cannot be
// taken off (案A の最終利用・氏名, the others' 氏名) stay ticked.
function columnDialog(redraw){
 const plan=PLANS[state.plan];
 const list=el('div',{class:'rough-cs-colchecks'},orderFor(state.plan).map(k=>{const x=el('input',{type:'checkbox',name:'col',value:k});x.checked=plan.always.includes(k)||state.cols.includes(k);x.disabled=plan.always.includes(k);return el('label',{class:'rough-check'},x,COLUMNS[k].head);}));
 const show=(keys,close)=>{state.cols=keys;try{sessionStorage.setItem(colsKey(state.plan),JSON.stringify(keys));}catch{/* kept until reload */}
  if(!shownKeys().includes(state.sort)){state.sort=shownKeys().includes('latest')?'latest':'name';state.dir=state.sort==='latest'?'desc':'asc';}close();redraw();};
 plainDialog('表示する列','チェックを付けた列を、一覧に出します。\n'+plan.always.map(k=>COLUMNS[k].head).join('と')+'は、いつも出します。\n列を多くすると、表を横に動かして見ることになります。',el('div',{class:'rough-form rough-cs-filter'},list),close=>[
  el('span',{class:'rough-foot-left'},button('最初の列に戻す',()=>{list.querySelectorAll('input:not(:disabled)').forEach(x=>{x.checked=plan.first.includes(x.value);});})),
  button('キャンセル',close),button('表示する',()=>show([...list.querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value),close),{class:'primary'})],480).classList.add('rough-cs-coldialog');
}

// ---- CSV（Jobber の「Import clients」「Export clients」と同じく、一覧の上から。管理者権限以上だけ） ----
// The columns are Jobber's import columns (rough-customers-data.js の CSV_FIELDS) and the 顧客's 自由な欄; a file written by
// 「CSVに書き出す」 can be read back as it is.
const IMPORT_TIP='業者が持っている名簿を取り込みます。\n名前と、電話番号かメールのどちらかが同じ人は、今のお客様と同じ人として追加しません。\n取り込んだ人は、今までのお客様として「利用あり」になります（新規の印は付きません）。\n\n列の名前が合えば、自動で合わせます。違う時は、項目ごとに列を選びます。\n・名前：「名前」か、「名（First）」と「姓（Last）」\n・住所：「住所」の1列か、「通り」「地域」「州」「郵便番号」の4列\n・メール：カンマで区切ると、2つ目からは「ほかのメール」\n・マーカー・きっかけ：設定にあるものだけ入ります\n・お知らせ・お返事のお願い・支払いの催促：「いいえ」の人は送らない設定になります\n\n過去の売上・残高は取り込みません。\n取り込んだ分は、後で「取り込みの履歴」から、まとめて取り消せます。';
const UNDO_TIP='その回に取り込んだお客様を、まとめて顧客名簿から消します。\n取り込んだ後に付けたメモ・マーカー・ファイルも消えます。\nほかのお客様と統合した人と、予約のある人は残します。\n\n消したお客様は、元に戻せません。';
function historyBlock(onUndo){
 const list=[...batches()].reverse();if(!list.length)return null;
 const day=t=>{const d=new Date(t);return d.getFullYear()+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 return el('div',{},el('h3',{},'取り込みの履歴',infoTip(UNDO_TIP,'取り込みの履歴の説明')),
  rows([['日時'],['ファイル'],['人数','is-num'],['']],list.map(x=>el('tr',{},el('td',{text:day(x.t)}),el('td',{},clipText(x.file||'—')),el('td',{class:'is-num',text:x.ids.length+'人'}),
   el('td',{},x.undone?el('span',{class:'rough-cs-default',text:'取り消し済み（'+x.undone.n+'人）'}):button('取り消す',()=>onUndo(x),{class:'rough-side rough-cs-undoimport','aria-label':(x.file||'')+'の取り込みを取り消す'})))),'','rough-cs-history'));
}
function importDialog(redraw){
 let rowsIn=[],heads=[],map={},close=()=>{},fileName='';
 const file=el('input',{type:'file',accept:'.csv,text/csv','aria-label':'CSVのファイル'});
 const step=el('div',{class:'rough-cs-import'}),go=button('取り込む',()=>run(),{class:'primary',disabled:true});
 const KIND={add:'追加する',same:'追加しない',bad:'読めない'};
 const fields=csvFields();
 async function undo(x){
  if(!await confirmPopup('取り込みの取り消し',['「'+(x.file||'CSV')+'」で取り込んだ '+x.ids.length+'人を、顧客名簿から消しますか？','元に戻せません。'],{tip:UNDO_TIP}))return;
  const r=undoImport(x.id);redraw();start();toast(r.gone+'人の取り込みを取り消しました'+(r.kept?'（統合・予約のある '+r.kept+'人は残しました）':''));
 }
 function draw(name){
  const judged=judgeRows(rowsIn,map),n=k=>judged.filter(x=>x.kind===k).length;
  go.disabled=!n('add');go.textContent=n('add')?n('add')+'人を取り込む':'取り込む';
  const maps=el('div',{class:'rough-cs-maps'},fields.map(([k,label])=>field(label,el('select',{'aria-label':label+'の列',onchange:e=>{map[k]=Number(e.target.value);draw(name);}},
   [el('option',{value:-1,text:'使わない'}),...heads.map((h,i)=>{const o=el('option',{value:i,text:h||'（'+(i+1)+'列目）'});o.selected=map[k]===i;return o;})]),132)));
  step.replaceChildren(el('p',{class:'rough-cs-importfile',text:name+'（'+rowsIn.length+'行）'}),
   el('h3',{text:'列を合わせる'}),maps,
   el('h3',{},'取り込む前の確認',el('span',{class:'rough-cs-importsum',text:'追加 '+n('add')+'人・同じお客様 '+n('same')+'人・読めない '+n('bad')+'行'})),
   rows([['行','is-num'],['名前'],['会社名'],['電話番号'],['メール'],['住所'],['結果']],judged.map((x,i)=>el('tr',{class:'is-'+x.kind},el('td',{class:'is-num',text:String(i+2)}),el('td',{},clipText(x.v.name||'—')),el('td',{},clipText(x.v.company||'—')),el('td',{},clipText(x.v.phone||'—')),
    el('td',{},clipText(x.v.mail||'—')),el('td',{},clipText(x.v.address||'—')),el('td',{},x.why?tipText(KIND[x.kind]+(x.kind==='add'?'（一部）':''),x.why):clipText(KIND[x.kind])))),'行がありません。','rough-cs-importtable'));
 }
 const load=(text,name)=>{const all=parseCsv(text.replace(/^﻿/,''));heads=all[0]||[];rowsIn=all.slice(1);fileName=name;
  map=Object.fromEntries(fields.map(([k,,words])=>[k,guessColumn(heads,words)]));draw(name);};
 file.addEventListener('change',()=>{const f=file.files[0];if(!f)return;const r=new FileReader();r.onload=()=>load(String(r.result),f.name);r.readAsText(f);});
 function run(){
  const add=judgeRows(rowsIn,map).filter(x=>x.kind==='add').map(x=>x.v);
  addImports(add,fileName);close();redraw();
  const x=batches().at(-1);undoToast(add.length+'人を取り込みました',{onUndo(){undoImport(x.id);redraw();toast('取り込みを取り消しました');},onDone:()=>{}});
 }
 function start(){file.value='';rowsIn=[];go.disabled=true;go.textContent='取り込む';
  step.replaceChildren(el('p',{class:'rough-cs-empty',text:'1行目に列の名前があるCSVを選んでください。'}),file,historyBlock(undo));}
 start();
 plainDialog('CSVを取り込む',IMPORT_TIP,step,c=>{close=c;return [
  el('span',{class:'rough-foot-left'},button('見本のCSVを使う',()=>load(SAMPLE_CSV,'見本.csv'))),button('キャンセル',c),go];},860).classList.add('rough-cs-importdialog');
}
const csvCell=v=>/[",\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
// The columns of the import first (so the file can be read back), then the numbers worked out from the bookings.
function exportCsv(list){
 const cf=customFields('customer').filter(f=>f.type!=='area'),yn=v=>v===false?'いいえ':'はい';
 const heads=['顧客ID','名前','会社か','会社名','ABN（法人番号）','電話番号','ほかの電話番号','メール','住所','請求先の住所',WORD.tag,'メモ','きっかけ','予約日時の前のお知らせ','お返事のお願い','支払いの催促','アーカイブ',...cf.map(f=>f.name),
  WORD.flag,'利用回数','累計売上','未払い','初回利用','最終利用','登録日','主な決済方法'];
 const day=t=>t?new Date(t).toISOString().slice(0,10):'';
 const lines=[heads,...list.map(p=>{const o=own(p.id),c=o.comms||{};
  return [p.id,p.name,p.org?'はい':'いいえ',p.org?.company||'',p.org?.abn||'',p.phone,p.phones.map(x=>x.value).join(','),[p.mail,...p.mails.map(x=>x.value)].filter(Boolean).join(','),p.home,o.bill?.address||'',
   p.marks.join(','),p.notes.map(n=>n.text).join(' / '),p.found,yn(c.remind),yn(c.yes),yn(c.chase),p.archived?'はい':'いいえ',
   ...cf.map(f=>{const v=o.fields&&f.id in o.fields?o.fields[f.id]:f.value;return f.type==='bool'?(v==='yes'?'はい':v==='no'?'いいえ':''):fieldText(f,v);}),
   (p.archived?ARCHIVED.name:flagName(p.flag))||'',String(p.count),String(p.total),String(p.owed),day(p.first),day(p.latest),day(p.since),p.pay];})];
 const blob=new Blob(['﻿'+lines.map(r=>r.map(x=>csvCell(String(x??''))).join(',')).join('\r\n')],{type:'text/csv'});
 // A download goes through documentLink, the one gate the guard lets a local file out by.
 const a=documentLink(el('a',{download:'customers-'+new Date().toISOString().slice(0,10)+'.csv'}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast(list.length+'人をCSVに書き出しました');
}

// ---- the list, in the layout chosen ----
const SEARCH_WORDS='名前・電話番号・メール・住所・会社名・メモ・受付番号・顧客IDで検索';
function listView(role,me){
 const admin=role==='company_admin',plan=state.plan,P=PLANS[plan];
 const node=el('section',{class:'bookings-content rough-cs-list rough-cs-plan-'+plan});
 let shownList=[];
 // Search as you type (予約一覧 does the same); the words stay when the list is drawn again.
 const search=el('input',{type:'search',placeholder:plan==='b'?'すべてのお客様を検索…':'顧客名・電話番号・メール・住所・受付番号・IDで検索','aria-label':SEARCH_WORDS,autocomplete:'off',value:state.q});
 search.addEventListener('input',()=>{state.q=search.value;state.page=1;draw();});
 const funnel=button(icon('filter'),()=>filterDialog(draw),{class:'rough-side rough-cs-funnel','aria-label':'詳細検索',title:'詳細検索'});
 const badge=el('span',{class:'rough-cs-badge'});funnel.append(badge);
 const columns=button(icon('table-columns'),()=>columnDialog(draw),{class:'rough-side rough-cs-funnel rough-cs-columns','aria-label':'表示する列',title:'表示する列'});
 const clear=button('条件をクリア',()=>{state.filter=structuredClone(EMPTY);state.page=1;draw();},{class:'rough-link-button rough-cs-clear'});
 // CSV (Jobber の More actions › Import・Export, Housecall Pro の Actions › Export): one button, 管理者権限以上だけ.
 const csv=admin?button([icon('file-csv'),' CSV',icon('caret-down')],e=>openMenu('CSV',[{text:'CSVを取り込む',fn:()=>importDialog(draw)},{text:'CSVに書き出す',fn:()=>exportCsv(shownList)}],e.currentTarget),{class:'rough-side rough-cs-csvbtn','aria-haspopup':'menu','aria-expanded':'false'}):null;
 // フラグ and マーカー as 予約一覧's 対応状況: a pick on the bar, each choice with how many there are now.
 const flagPick=select(WORD.flag,[],'',v=>{state.filter={...state.filter,flags:v?[v]:[],withArchived:false};state.page=1;draw();},{class:'rough-cs-pick'});
 const markPick=select(WORD.tag,[],'',v=>{state.filter={...state.filter,markMode:v?'and':'',marks:v?[v]:[]};state.page=1;draw();},{class:'rough-cs-pick'});
 const flagNow=()=>state.filter.flags.length===1&&!state.filter.withArchived?state.filter.flags[0]:'';
 const markNow=()=>state.filter.markMode==='and'&&state.filter.marks.length===1?state.filter.marks[0]:'';
 const flagChoices=()=>[...flags(),ARCHIVED];
 const flagCount=(all,k)=>k===ARCHIVED.key?all.filter(p=>p.archived).length:all.filter(p=>!p.archived&&p.flag===k).length;
 const fillPicks=all=>{
  flagPick.replaceChildren(el('option',{value:''},'すべての'+WORD.flag),...flagChoices().map(x=>el('option',{value:x.key},x.name+'（'+flagCount(all,x.key)+'）')));flagPick.value=flagNow();
  markPick.replaceChildren(el('option',{value:''},'すべての'+WORD.tag),...markers().map(m=>el('option',{value:m.name},m.name+'（'+all.filter(p=>!p.archived&&p.marks.includes(m.name)).length+'）')));markPick.value=markNow();};
 // 確認事項: a button in the row of filters, shown while two customers look alike (the list below keeps its place).
 const review=button('',()=>reviewDialog(draw),{class:'rough-side rough-cs-reviewbtn',title:'似たお客様がいます。同じ人かどうかを確認します。'});
 const body=el('div',{class:'rough-cs-tablebox'}),count=el('div',{class:'count',role:'status'}),pager=el('div',{class:'pagination'});
 const foot=el('div',{class:'rough-bk-foot'},pager,count);
 // 案D: the customer picked on the left is shown on the right.
 const side=el('div',{class:'rough-cs-previewbox'});

 const quickCell=p=>{const acts=customerActs(p,role,draw,me);
  return el('td',{class:'rough-bk-quick is-center is-narrow rough-cs-quick'},acts.length?button(icon('ellipsis-h'),e=>openMenu(p.name+' 様の操作',customerActs(p,role,draw,me),e.currentTarget),
   {class:'rough-icon-button rough-bk-more','aria-label':p.name+' 様の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null);};
 const cellOf=(k,p)=>plan==='b'&&COLUMNS[k].dot?COLUMNS[k].dot(p):plan==='a'&&COLUMNS[k].color?COLUMNS[k].color(p):COLUMNS[k].cell(p);
 function table(list,all){
  const keys=shownKeys(),menu=P.menu,wOf=k=>P.w?.[k]||COLUMNS[k].w,minOf=k=>wOf(k)||P.min?.[k]||COLUMNS[k].min||120,width=keys.reduce((s,k)=>s+minOf(k),0)+(menu?56:0);
  // 案A: 氏名 keeps its share of the width (like 予約一覧's 氏名) and the other word columns (住所) take the rest on a wider screen.
  const autos=keys.filter(k=>!wOf(k)),share=P.min&&autos.length>1?autos[0]:'';
  const row=p=>plan==='d'
   ?el('tr',{tabindex:0,class:p.id===state.sel?'is-selected':'','aria-current':p.id===state.sel?'true':null,'aria-label':p.name+' 様を右に出す',onclick:()=>{state.sel=p.id;draw();},onkeydown:e=>{if(['Enter',' '].includes(e.key)&&e.target===e.currentTarget){e.preventDefault();state.sel=p.id;draw();}}},
     keys.map(k=>el('td',{class:((COLUMNS[k].num?'is-num ':'')+(COLUMNS[k].cls||'')).trim()},cellOf(k,p))))
   :el('tr',{...openRow(customerHref(p.id)),'aria-label':p.name+' 様の詳細を開く'},keys.map(k=>el('td',{class:((COLUMNS[k].num?'is-num ':'')+(COLUMNS[k].cls||'')).trim()},cellOf(k,p))),menu?quickCell(p):null);
  const heads=[...keys.map(k=>COLUMNS[k].sort?sortHead(k,draw):el('th',{scope:'col',class:COLUMNS[k].num?'is-num':'',text:COLUMNS[k].head})),...(menu?[el('th',{scope:'col',class:'is-center is-narrow',text:'操作'})]:[])];
  return el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table rough-cs-table rough-cs-full',style:'min-width:'+width+'px;--cs-first:'+(wOf(keys[0])||0)+'px'},
   el('colgroup',{},[...keys.map(k=>el('col',wOf(k)?{style:'width:'+wOf(k)+'px'}:k===share?{style:'width:'+(minOf(k)/width*100).toFixed(3)+'%'}:{})),...(menu?[el('col',{style:'width:56px'})]:[])]),
   el('thead',{},el('tr',{},heads)),
   el('tbody',{},list.length?list.map(row):el('tr',{},el('td',{colspan:heads.length,class:'empty'},'該当するお客様はいません。',hiddenNote(all,draw))))));
 }
 function preview(p){
  if(!p)return el('aside',{class:'rough-cs-preview is-empty'},el('p',{class:'rough-cs-empty',text:'お客様を選ぶと、ここに出ます。'}));
  const acts=customerActs(p,role,draw,me);
  const notes=[...p.notes].sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.t-x.t).slice(0,2);
  const facts=[['顧客ID',el('span',{text:p.id})],['電話番号',p.phone?el('a',{href:'tel:'+p.phone.replace(/\s/g,''),class:'rough-cs-tel',text:p.phone}):none()],['メール',p.mail?clipText(p.mail):none()],['住所',homeCell(p)],
   [WORD.flag,flagCell(p)],[WORD.tag,markCell(p)],['次の予約',nextCell(p)],['最終利用',dayCell(p.latest)],['利用回数',el('span',{text:p.count+'回'})],['累計売上',p.count?el('span',{text:money(p.total)}):none()],['未払い',dueCell(p)]];
  return el('aside',{class:'rough-cs-preview','aria-label':p.name+' 様の要約'},
   el('div',{class:'rough-cs-previewhead'},el('h2',{class:'rough-cs-title'},clipText(p.name+' 様')),
    el('div',{class:'rough-cs-previewtools'},button('詳細を開く',()=>{location.hash=customerHref(p.id);},{class:'primary'}),
     acts.length?button(icon('ellipsis-h'),e=>openMenu(p.name+' 様の操作',customerActs(p,role,draw,me),e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':p.name+' 様の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null)),
   el('dl',{class:'rough-cs-facts rough-cs-previewfacts'},facts.map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
   el('h3',{class:'rough-cs-previewsub',text:'メモ'}),
   notes.length?el('ul',{class:'rough-cs-previewnotes'},notes.map(n=>el('li',{},clipText(n.text)))):el('p',{class:'rough-cs-empty',text:'メモはありません。'}));
 }

 // 案B: Jobber's Tags and Status chips. Tags can be several (all of them must be on), Status one.
 const markChip=button('',e=>openMenu(WORD.tag+'で絞り込む',[...markers().map(m=>({text:m.name,check:state.filter.markMode==='and'&&state.filter.marks.includes(m.name),fn:()=>{
   const now=state.filter.markMode==='and'?state.filter.marks:[],marks=now.includes(m.name)?now.filter(x=>x!==m.name):[...now,m.name];
   state.filter={...state.filter,markMode:marks.length?'and':'',marks};state.page=1;draw();}})),{text:'すべて外す',fn:()=>{state.filter={...state.filter,markMode:'',marks:[]};state.page=1;draw();}}],e.currentTarget),{class:'rough-cs-chip','aria-haspopup':'menu','aria-expanded':'false'});
 const flagChip=button('',e=>openMenu(WORD.flag+'で絞り込む',[{text:'すべて',check:!flagNow()&&!state.filter.flags.length,fn:()=>{state.filter={...state.filter,flags:[],withArchived:false};state.page=1;draw();}},
   ...flagChoices().map(x=>({text:x.name,check:flagNow()===x.key,fn:()=>{state.filter={...state.filter,flags:[x.key],withArchived:false};state.page=1;draw();}}))],e.currentTarget),{class:'rough-cs-chip','aria-haspopup':'menu','aria-expanded':'false'});
 const listHead=el('h2',{class:'rough-cs-listhead'});
 // 案C: the フラグ as tabs over the list (Tradify の Active・Archived, Housecall Pro の All・Serviceable・Do not service).
 const tabs=el('nav',{class:'policy-tabs rough-tabs rough-cs-flagtabs',role:'tablist','aria-label':WORD.flag+'で分ける'});
 const tabCount=(all,k)=>all.filter(p=>matches(p,{...state.filter,flags:k?[k]:[],withArchived:false})).length;

 function draw(){
  const all=people(),list=order(all.filter(p=>matches(p))),pages=Math.max(1,Math.ceil(list.length/state.size));shownList=list;
  state.page=Math.min(Math.max(1,Number(state.page)||1),pages);
  const from=(state.page-1)*state.size,shown=list.slice(from,from+state.size),n=filterCount();
  badge.textContent=n?String(n):'';badge.hidden=!n;funnel.classList.toggle('is-on',!!n);clear.hidden=!n;
  fillPicks(all);
  const pairs=admin?reviewPairs(all):[];
  review.hidden=!pairs.length;review.replaceChildren('確認事項 '+pairs.length+'組');
  if(plan==='b'){
   const marks=state.filter.markMode==='and'?state.filter.marks:[],fl=flagNow();
   markChip.replaceChildren(el('span',{text:WORD.tag}),marks.length?el('span',{class:'rough-cs-chipvalue'},clipText(marks[0]+(marks.length>1?' ほか'+(marks.length-1):''))):icon('plus'));markChip.classList.toggle('is-on',!!marks.length);
   flagChip.replaceChildren(el('span',{text:WORD.flag}),el('span',{class:'rough-cs-chipvalue',text:fl?(flagChoices().find(x=>x.key===fl)?.name||''):state.filter.flags.length?state.filter.flags.length+'つ':'すべて'}));flagChip.classList.toggle('is-on',!!state.filter.flags.length);
   listHead.replaceChildren((n||state.q?'絞り込んだお客様':'すべてのお客様'),el('span',{class:'rough-cs-listcount',text:'（'+list.length+'人）'}));
   search.placeholder=n?'絞り込んだお客様を検索…':'すべてのお客様を検索…';
  }
  if(plan==='c'){
   const now=state.filter.withArchived?null:state.filter.flags.length===0?'':state.filter.flags.length===1?state.filter.flags[0]:null;
   tabs.replaceChildren(...[{key:'',name:'すべて'},...flagChoices()].map(x=>button([x.name,el('span',{class:'tab-count',text:String(tabCount(all,x.key))})],()=>{state.filter={...state.filter,flags:x.key?[x.key]:[],withArchived:false};state.page=1;draw();},
    {role:'tab',class:now===x.key?'active':'','aria-selected':String(now===x.key)})));
  }
  if(plan==='d'&&!shown.some(p=>p.id===state.sel))state.sel=shown[0]?.id||'';
  body.replaceChildren(table(shown,all));
  if(plan==='d')side.replaceChildren(preview(shown.find(p=>p.id===state.sel)));
  count.textContent=list.length?'全'+list.length+'人中 '+(from+1)+'～'+(from+shown.length)+'人':'全0人';
  const go=x=>{state.page=x;draw();};
  pager.replaceChildren(button('‹ 前へ',()=>go(state.page-1),{disabled:state.page<=1}),el('span',{text:'ページ'}),
   el('input',{type:'number',min:1,max:pages,value:state.page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
   button('次へ ›',()=>go(state.page+1),{disabled:state.page>=pages}),
   el('label',{},'1ページの表示件数 ',select('1ページの表示件数',PAGE_SIZES.map(value=>({value,label:String(value)})),state.size,v=>{state.size=Number(v);try{localStorage.setItem(SIZE_STORE,String(state.size));}catch{/* kept until reload */}go(1);})));
 }
 const tools=el('div',{class:'rough-cs-tools'},review,funnel,columns,clear,csv);
 const find=searchBox(search);
 if(plan==='a')node.append(el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},find,flagPick,markPick,tools),body,foot);
 else if(plan==='b')node.append(el('div',{class:'rough-cs-headrow'},listHead,tools),el('div',{class:'filters rough-cs-search rough-cs-chiprow',role:'search','aria-label':'お客様を探す'},markChip,flagChip,find),body,foot);
 else if(plan==='c')node.append(tabs,el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},find,markPick,tools),body,foot);
 else node.append(el('div',{class:'rough-cs-split'},el('div',{class:'rough-cs-splitlist'},el('div',{class:'filters rough-cs-search rough-cs-stack',role:'search','aria-label':'お客様を探す'},find,el('div',{class:'rough-cs-pickrow'},flagPick,markPick,tools)),body,foot),side));
 node.redraw=draw;
 draw();
 return node;
}

// お客様を追加 (Jobber: 「New Client」 on the client list): one customer by hand, by the same rule as the CSV (the same name with the
// same phone number or mail is the same customer).
async function addCustomer(redraw){
 const {customerFields}=await import('./rough-new-booking.js'),f=customerFields();
 openBeside(document.querySelector('.page-header .add-booking')||document.body,()=>roughDialog('お客様を追加',el('div',{class:'rough-form rough-new'},f.node),{saveLabel:'追加',tip:'予約がまだないお客様を、名簿に入れます。\n\n名前と、電話番号かメールが同じお客様がいる時は、追加しません。',onSave(){
  if(!f.check(false))return '入力を確認してください。';const v=f.value(),same=judgeRows([[v.name,v.phone,v.mail]],{name:0,phone:1,mail:2})[0];
  if(same.kind==='same')return same.why+'がいます。名簿で検索してください。';
  const [id]=addImports([{...v,hand:true,kind:'person',company:'',abn:'',phone2:'',mails:[],bill:'',tags:[],note:'',found:v.via,comms:{},archived:false,fields:{}}]);redraw();toast(v.name+' 様を追加しました（'+id+'）');}}),x=>x.classList.add('is-new'));
}

// The review-only controls (見比べる案・見本を最初に戻す) sit in the sidebar, under 業者の設定（確認用）, as on 予約一覧.
export function roughCustomersView(me='',role='company_admin',query=new URLSearchParams()){
 const id=query.get('id');
 const node=id?detailView(id,role,query,me):listView(role,me);
 const redo=()=>dispatchEvent(new HashChangeEvent('hashchange'));
 const planSelect=select('見比べる案',Object.entries(PLANS).map(([value,x])=>({value,label:x.label})),state.plan,v=>{state.plan=v;state.cols=readCols(v);state.page=1;
  if(!shownKeys().includes(state.sort)){state.sort=shownKeys().includes('latest')?'latest':'name';state.dir=state.sort==='latest'?'desc':'asc';}
  try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}redo();});
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'顧客名簿の見本（確認用）'},el('div',{class:'menu-group',text:'顧客名簿の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planSelect),
  el('div',{class:'sidebar-vendor-row'},button('見本を最初に戻す',()=>{resetStore();try{for(const k of Object.keys(PLANS))sessionStorage.removeItem(colsKey(k));}catch{/* nothing kept */}
   state.filter=structuredClone(EMPTY);state.q='';state.cols=readCols(state.plan);state.sort='latest';state.dir='desc';state.sel='';redo();toast('顧客名簿の見本を最初の状態に戻しました');})));
 return {title:'顧客名簿',titleIcon:'users',node,refresh:node.redraw,...(role==='technician'?{}:id?{add:()=>detail.makeFor(id,me,node.redraw),addLabel:'予約を作る'}:{add:()=>addCustomer(node.redraw),addLabel:'お客様を追加'}),mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);if(id)window.scrollTo(0,0);},dispose(){tools.remove();}};
}

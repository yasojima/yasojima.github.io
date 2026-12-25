import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {clipText,tipText,toast,undoToast,field,confirmPopup,roughDialog,customFields,fieldText} from './rough-settings-view.js';
import {money,placeLink,listWhen,openMenu,resetInbox,NOW} from './rough-bookings-view.js';
import {flagName,flags,markers,markerColor} from './rough-settings-extra.js';
import {rowPress,TAKE,copyable} from './rough-pick-text.js';
import {STORE,people,reviewPairs,resetStore,judgeRows,addImports,csvFields,SAMPLE_CSV,matchesText,batches,undoImport,own,shortAddress} from './rough-customers-data.js';
import {pad,WORD,ARCHIVED,NO_TIME,customerHref,none,dayCell,openRow,plainDialog,rows} from './rough-customers-parts.js';
import {addCustomer} from './rough-customer-form.js';
import * as detail from './rough-customers-detail.js';
import {detailView,customerActs} from './rough-customers-detail.js';
import {phoneOk,phoneText} from './rough-customers-detail.js';
import {dialHas} from './rough-dial.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {clockMs} from './rough-staff.js';
import {allTalks,sayWaiting,resetTalks} from './rough-customers-msg.js';
import {showBellCount} from './rough-bell.js';
import {allTicks,clearEdge,findButton,findCount,findDialog,openBox} from './rough-find.js';
import {reviewDialog} from './rough-customers-review.js';
import {csvSum} from './rough-cents.js';
import {headInfo} from './rough-head.js';
import {importDialog as openImport,downloadCsv,csvButton} from './rough-csv.js';
export {customerHref};

// Rough of 顧客名簿 (叩き台, not adopted). Four layouts of the same list are compared (左メニューの「顧客名簿の見本（確認用）」):
// 案A has 予約一覧's frame (2026-12-12 本人「同じようなものって同じような列に…ワイヤーフレームを統一して」); 案B・C・D take the
// look of a big tool's client list. All four do the same things (search, filters, sorting, columns, CSV, the row's actions);
// only the look and the way the information is put together differ.

// ---- the columns ----
// The same thing has the same word and the same look as on 予約一覧: フラグ・マーカー plain text, 住所 a link to Google Maps
// like its 現場, 次の予約 written like its 予約日時, the money still owed a red dot like its 支払い 「未払い」.
const flagText=p=>p.archived?ARCHIVED.name:flagName(p.flag);
const flagCell=p=>{const n=flagText(p);return n?clipText(n):none();};
// 案B: Jobber's Status column, a word with a small dot (利用あり green, 新規 orange, アーカイブ grey).
const FLAG_DOT={used:'green',new:'orange'};
const flagDotCell=p=>{const n=flagText(p);return n?el('span',{class:'rough-bk-dot is-'+(p.archived?'grey':FLAG_DOT[p.flag]||'grey')},n):none();};
const markCell=p=>{const m=p.marks;return !m.length?none():m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]);};
// 案A: the colour of the first marker on the text only, as on 予約一覧's reception card (要注意 red; blue 見積のみ black, see rough-customers.css).
const markColorCell=p=>{const m=p.marks,cls='rough-marker rough-cs-markcell is-'+markerColor(m[0]);return !m.length?none():m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n'),cls):clipText(m[0],cls);};
const homeCell=p=>p.home?placeLink(shortAddress(p.home),'住所'):none();
const nextCell=p=>p.next?listWhen(p.next):p.next===''?el('span',{text:NO_TIME}):none();
const dueCell=p=>p.owed?el('span',{class:'rough-bk-dot is-red'},money(p.owed)):none();
// w: the width of a column whose content has a fixed length; the others share what is left (min: before the table scrolls).
// sort: what the first click does ('up' smallest or A first, 'down' largest or newest first).
// メモ: the note the conditions found, else the one on top of the customer's page (pinned, then the newest).
const noteShown=p=>{const w=state.filter.note.toLowerCase(),xs=[...p.notes].sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.t-x.t);return xs.find(n=>w&&n.text.toLowerCase().includes(w))||xs[0];};
const COLUMNS={
 latest:{head:'最終利用',w:112,sort:'down',by:p=>p.latest||'',words:['古い順','新しい順'],cell:p=>dayCell(p.latest)},
 name:{head:'氏名',min:120,sort:'up',by:p=>p.name.toLowerCase(),words:['A→Z','Z→A'],cls:'customer-name',cell:p=>copyable(clipText(p.name),p.name,'氏名')},
 flag:{head:WORD.flag,w:92,cell:flagCell,dot:flagDotCell},
 mark:{head:WORD.tag,w:110,cell:markCell,color:markColorCell},
 count:{head:'利用回数',w:100,num:true,sort:'down',by:p=>p.count,words:['少ない順','多い順'],cell:p=>el('span',{text:p.count+'回'})},
 total:{head:'累計売上',w:116,num:true,sort:'down',by:p=>p.count?p.total:null,words:['小さい順','大きい順'],cell:p=>p.count?el('span',{text:money(p.total)}):none()},
 home:{head:'住所',min:140,cls:'rough-cs-home',cell:homeCell},
 next:{head:'次の予約',w:136,sort:'up',by:p=>p.next||(p.next===''?'9999':''),words:['近い順','遠い順'],cell:nextCell},
 refund:{head:'返金額',w:108,num:true,sort:'down',by:p=>p.refunded||null,words:['小さい順','大きい順'],cell:p=>p.refunded?el('span',{text:money(p.refunded)}):none()},
 due:{head:'未払い',w:108,num:true,sort:'down',by:p=>p.owed||null,words:['小さい順','大きい順'],cell:dueCell},
 id:{head:'顧客ID',w:104,sort:'up',by:p=>p.id,words:['小さい順','大きい順'],cell:p=>copyable(el('span',{class:'rough-cs-idcell',text:p.id}),p.id,'顧客ID')},
 first:{head:'初回利用',w:112,sort:'down',by:p=>p.first||'',words:['古い順','新しい順'],cell:p=>dayCell(p.first)},
 since:{head:'登録日',w:112,sort:'down',by:p=>p.since,words:['古い順','新しい順'],cell:p=>dayCell(p.since)},
 phone:{head:'電話番号',w:140,cell:p=>p.phone?clipText(p.phone):none()},
 mail:{head:'メール',min:150,cell:p=>p.mail?clipText(p.mail):none()},
 place:{head:'エリア',min:120,cell:p=>p.place?clipText(p.place):none()},
 found:{head:'広告媒体',min:212,cell:p=>clipText(p.found)},
 pay:{head:'主な決済方法',min:120,cell:p=>p.pay?clipText(p.pay):none()},
 quote:{head:'見積書',w:92,cell:p=>p.quoteSent?el('span',{text:'あり'}):none()},
 note:{head:'メモ',min:160,cell:p=>{const n=noteShown(p);return n?clipText(n.text):none();}},
 company:{head:'会社名',min:120,sort:'up',by:p=>(p.org?.company||'').toLowerCase(),words:['A→Z','Z→A'],cell:p=>p.org?.company?clipText(p.org.company):none()}};
const ALL_KEYS=Object.keys(COLUMNS);
// The cells whose words can be taken without opening the customer.
const TAKEN=['name','id','phone','mail'];

// ---- the four layouts ----
// first: the columns shown at first, in their order (the others follow in 「検索」). always: cannot be taken off.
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
// A vendor without quotes has neither the column nor the condition about them.
const quoteOn=()=>vendorSetting('quote')==='on';
const orderFor=plan=>[...PLANS[plan].first,...ALL_KEYS.filter(k=>!PLANS[plan].first.includes(k)&&(k!=='quote'||quoteOn()))];
const readCols=plan=>{try{const x=JSON.parse(sessionStorage.getItem(colsKey(plan)));return Array.isArray(x)?x:PLANS[plan].first;}catch{return PLANS[plan].first;}};
// Kept for the tab, so coming back from a customer shows the list as it was left.
const EMPTY={name:'',phone:'',mail:'',note:'',flags:[],withArchived:false,markMode:'',marks:[],kind:'',states:[],places:[],found:[],useFrom:'',useTo:'',lastFrom:'',lastTo:'',firstFrom:'',firstTo:'',sinceFrom:'',sinceTo:'',quote:'',due:'',next:'',pay:'',countMin:'',countMax:'',totalMin:'',totalMax:'',refundMin:'',refundMax:''};
// The page size is the user's own choice for this list and is kept on this device (予約一覧 does the same).
const PAGE_SIZES=[10,25,50,100],SIZE_STORE='sukimakun-rough-customers-size';
const pageSize=()=>{try{const n=Number(localStorage.getItem(SIZE_STORE));return PAGE_SIZES.includes(n)?n:25;}catch{return 25;}};
const state={q:'',page:1,size:pageSize(),sort:'latest',dir:'desc',filter:structuredClone(EMPTY),plan:planOf(),sel:''};
state.cols=readCols(state.plan);
const shownKeys=()=>{const p=PLANS[state.plan];return orderFor(state.plan).filter(k=>p.always.includes(k)||state.cols.includes(k));};
const filterCount=()=>findCount(findRows([]),state.filter);
const inRange=(v,min,max)=>(min===''||v>=Number(min))&&(max===''||v<=Number(max));
// A day as typed (YYYY-MM-DD), of a booking's own local time or a moment.
const dayOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const inDays=(t,from,to)=>!from&&!to||!!t&&(!from||dayOf(t)>=from)&&(!to||dayOf(t)<=to);
const part=(want,...texts)=>!want||texts.flat().some(x=>String(x||'').toLowerCase().includes(want.toLowerCase()));
const digit=x=>String(x||'').normalize('NFKC').replace(/\D/g,'');
const yesNo=(want,has)=>!want||(want==='yes')===has;
function matches(p,f=state.filter){
 // The search box (Jobber's search: name, phone, address, custom fields and client notes) reads matchesText.
 if(!matchesText(p,state.q))return false;
 if(!part(f.name,p.name)||!part(f.mail,p.mail,p.mails.map(x=>x.value))||!part(f.note,p.notes.map(n=>n.text)))return false;
 if(f.phone&&!(digit(f.phone)&&[p.phone,...p.phones.map(x=>x.value),...p.contacts.map(c=>c.phone)].some(x=>digit(x).includes(digit(f.phone))||dialHas(x,f.phone))))return false;
 if(!inDays(p.latest,f.lastFrom,f.lastTo)||!inDays(p.first,f.firstFrom,f.firstTo)||!inDays(p.since,f.sinceFrom,f.sinceTo))return false;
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
 if(quoteOn()&&!yesNo(f.quote,p.quoteSent)||!yesNo(f.due,p.owed>0)||!yesNo(f.next,p.next!==null))return false;
 return inRange(p.count,f.countMin,f.countMax)&&inRange(p.total,f.totalMin,f.totalMax)&&inRange(p.refunded,f.refundMin,f.refundMax);
}
// When nothing is found but archived customers would be, say so and offer to show them.
// 「アーカイブ済みも表示」 adds them to what is shown, whatever the フラグ of the others (cleared with the conditions).
function hiddenNote(all,redraw){
 if(state.filter.flags.includes(ARCHIVED.key)||state.filter.withArchived)return null;
 const f=state.filter,more={...f,withArchived:true},n=all.filter(p=>p.archived&&matches(p,more)).length;
 return n?el('span',{class:'rough-cs-hidden'},'アーカイブしたお客様に '+n+'人います。',button('アーカイブ済みも表示',()=>{state.filter=more;state.page=1;redraw();},{class:'rough-link-button'})):null;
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
  box.addEventListener('change',e=>{if(e.isTrusted&&box.checked&&kids.hidden)row.click();});
  return el('div',{class:'rough-cs-treestate'},row,kids);}));
}
// 検索 (the window is rough-find.js, shared by every list). The order is the 仕様's: フラグ above マーカー, and 決済方法・利用回数・累計売上・
// 返金額 at the bottom. col: the column that shows what the condition is about.
const YES_NO=[['','指定しない'],['yes','あり'],['no','なし']];
function findRows(all){
 return [
  {kind:'text',key:'name',label:'氏名'},
  {kind:'text',key:'phone',label:'電話番号',col:'phone'},
  {kind:'text',key:'mail',label:'メール',col:'mail'},
  {kind:'text',key:'note',label:'メモ',col:'note',tip:'お客様の詳細の「メモ」に書いた言葉です。\n言葉の一部だけでも探せます。'},
  {kind:'many',key:'flags',label:WORD.flag,col:'flag',options:[...flags(),ARCHIVED].map(x=>[x.key,x.name]),also:{key:'withArchived',label:'アーカイブ済みも表示'},
   tip:'アーカイブしたお客様は、ふだんは表に出ません。\n出す時は、次のどちらかを選びます。\n\n・「'+ARCHIVED.name+'」：アーカイブしたお客様だけを出します。\n・「アーカイブ済みも表示」：ほかのお客様と一緒に出します。'},
  {kind:'many',key:'marks',label:WORD.tag,col:'mark',options:markers().map(m=>[m.name,m.name]),mode:{key:'markMode',options:[['and','すべて付いている'],['not','どれも付いていない']]},
   tip:'・すべて付いている：選んだ'+WORD.tag+'が、全部付いているお客様です。\n・どれも付いていない：選んだ'+WORD.tag+'が、1つも付いていないお客様です。'},
  {kind:'one',key:'kind',label:'お客様の種類',col:'company',options:[['','指定しない'],['person','個人'],['company','会社']]},
  {kind:'own',label:'エリア',col:'place',on:f=>!!(f.states?.length||f.places?.length),make:f=>placePick(choices(all,p=>p.place),f),
   tip:'① 欄を押して開きます。\n② 州・準州にチェックを付けます。\n③ 細かく探す時は、その中のエリアも選びます。\n\n州・準州だけを選ぶと、その中の全部のエリアのお客様が出ます。'},
  {kind:'many',key:'found',label:'広告媒体',col:'found',options:choices(all,p=>p.found).map(x=>[x,x]),tip:'お客様が最初に予約した時に、何を見て来たかです。'},
  {kind:'days',keys:['useFrom','useTo'],label:'利用日',tip:'この期間に、支払い済みの利用があったお客様を出します。\n始まりか終わりの、片方だけでも探せます。'},
  {kind:'days',keys:['lastFrom','lastTo'],label:'最終利用',tip:'一番新しい利用の日です。\nしばらく利用のないお客様を探す時は、終わりの日だけを入れます。'},
  {kind:'days',keys:['firstFrom','firstTo'],label:'初回利用',col:'first'},
  {kind:'days',keys:['sinceFrom','sinceTo'],label:'登録日',col:'since'},
  ...(quoteOn()?[{kind:'one',key:'quote',label:'見積書',col:'quote',options:YES_NO,tip:'見積書を送ったことがあるかどうかです。'}]:[]),
  {kind:'one',key:'due',label:'未払い',col:'due',options:YES_NO,tip:'請求したお金のうち、まだ受け取っていない金額があるかどうかです。\nまだ請求していないお金と、貸し倒れにしたお金は入りません。'},
  {kind:'one',key:'next',label:'次の予約',col:'next',options:YES_NO,tip:'これからの予約があるかどうかです。\n日時未確定の予約も入ります。'},
  {kind:'one',key:'pay',label:'決済方法',col:'pay',options:[['','指定しない'],...choices(all,p=>p.pays).map(x=>[x,x])],tip:'その方法で支払ったことがあるお客様を出します。'},
  {kind:'range',keys:['countMin','countMax'],label:'利用回数',after:'回',col:'count',tip:'支払い済みの利用を数えます。\n無料の見積もりだけの予約は数えません。\n\nまだ利用のないお客様を探す時は、0回〜0回にします。'},
  {kind:'range',keys:['totalMin','totalMax'],label:'累計売上',before:'$',col:'total',tip:'支払い済みの利用で受け取った金額の合計です。\n返金した分は引いてあります。'},
  {kind:'range',keys:['refundMin','refundMax'],label:'返金額',before:'$',col:'refund',tip:'これまでに返金した金額の合計です。'}];
}
// The conditions on, in words, each with the keys it is kept in (as many as the number on 検索).
const mdOf=d=>{const [y,m,x]=d.split('-').map(Number);return (y===new Date(clockMs(NOW)).getFullYear()?'':y+'/')+m+'/'+x;};
function conditions(){
 const f=state.filter,out=[],one=(r,keys,words)=>out.push({text:r.label+'：'+words,keys});
 for(const r of findRows(people())){
  if(!findCount([r],f))continue;
  if(r.kind==='own')one(r,['states','places'],placeWords(f).join('・'));
  else if(r.kind==='days'||r.kind==='range'){const [a,b]=r.keys.map(k=>f[k]),w=v=>v===''?'':r.kind==='days'?mdOf(v):(r.before||'')+Number(v).toLocaleString('en-AU',r.before&&Number(v)%1?{minimumFractionDigits:2}:{})+(r.after||'');one(r,r.keys,a!==''&&a===b?w(a):w(a)+'〜'+w(b));}
  else if(r.kind==='many'){const name=v=>r.options.find(([k])=>k===v)?.[1]||v,mode=r.mode?.key?f[r.mode.key]:'';
   if(f[r.key].length&&!(r.mode?.key&&!mode))one(r,[r.key,...(r.mode?.key?[r.mode.key]:[])],f[r.key].map(name).join('・')+(mode==='not'?'（どれも付いていない）':''));
   if(r.also&&f[r.also.key])out.push({text:r.also.label,keys:[r.also.key]});}
  else one(r,[r.key],r.options?r.options.find(([k])=>k===f[r.key])?.[1]||f[r.key]:f[r.key]);}
 return out;
}
const placeWords=f=>[...f.states.filter(s=>!f.places.some(x=>stateOf(x)===s)),...f.places.map(x=>x.split(', ')[0])];
const flagNow=()=>state.filter.flags.length===1&&!state.filter.withArchived?state.filter.flags[0]:'';
const markNow=()=>state.filter.markMode==='and'&&state.filter.marks.length===1?state.filter.marks[0]:'';
// エリア: the tree of states in the panel of the box.
function placePick(places,f){
 const tree=placeTree(places,f),states=()=>[...tree.querySelectorAll('input[name=state]')],read=()=>{const on=states().filter(x=>x.checked).map(x=>x.value);
  // Every locality of a state ticked is the state itself, so one that comes later is found too.
  const picked=on.flatMap(ab=>{const mine=places.filter(x=>stateOf(x)===ab),set=[...tree.querySelectorAll('input[name=place]:checked')].map(x=>x.value).filter(x=>mine.includes(x));return set.length===mine.length?[]:set;});
  return {states:on,places:picked};};
 return {node:openBox('エリア',el('div',{},allTicks(()=>tree,'エリア','[name=state]'),tree),()=>placeWords(read())),read};
}
function openFind(redraw){
 const plan=PLANS[state.plan];
 findDialog({tip:'条件を入れて、表に出すお客様を絞ります。\n\n① 分かっている条件だけを入れます。\n② 表で見たい項目に、チェックを付けます。\n③ 「検索」を押します。\n\n当てはまるお客様だけが、表に出ます。\n条件を2つ以上入れると、全部に当てはまるお客様だけが出ます。\n使っている条件は、「検索」の左に出ます。\nそこを押すと、1つずつ外せます。',
  rows:findRows(people()),values:state.filter,blank:EMPTY,
  cols:{list:orderFor(state.plan).map(k=>({key:k,label:COLUMNS[k].head,fixed:plan.always.includes(k)})),shown:state.cols,first:plan.first},
  onFind(f,keys){state.filter=f;state.page=1;state.cols=keys;try{sessionStorage.setItem(colsKey(state.plan),JSON.stringify(keys));}catch{/* kept until reload */}
   if(!shownKeys().includes(state.sort)){state.sort=shownKeys().includes('latest')?'latest':'name';state.dir=state.sort==='latest'?'desc':'asc';}redraw();}});
}

// ---- CSV（Jobber の「Import clients」「Export clients」と同じく、一覧の上から。管理者権限以上だけ） ----
// The columns are Jobber's import columns (rough-customers-data.js の CSV_FIELDS) and the 顧客's 自由な欄; a file written by
// 「CSVに書き出す」 can be read back as it is.
const IMPORT_TIP='今ある名簿のCSVを、まとめて入れます。\n\n① 「CSVを選ぶ」で、ファイルを選びます（1行目は列の名前）。\n② 項目と列が合っているかを確かめます。\n③ 下の表で、追加する人を確かめます。\n④ 「〇人を取り込む」を押します。\n\n「利用あり」のお客様として、名簿に増えます。\n名前と、電話番号かメールが同じ人は、追加しません。\n\n・名前：「名（First）」と「姓（Last）」の2列でも入ります。\n・住所：「通り」「地域」「州」「郵便番号」の4列でも入ります。\n・メール：カンマで区切ると、2つ目からは「ほかのメール」です。\n・マーカーと広告媒体：設定にある物だけ入ります。\n\n過去の売上と残高は、取り込みません。\n間違えた時は、「取り込みの履歴」から取り消せます。';
const UNDO_TIP='今は、取り込んだお客様が名簿に入っています。\n\n① その回の「取り消す」を押します。\n② 「はい」を押します。\n\nその回に取り込んだ人が、名簿から消えます。\n後から付けたメモ・マーカー・ファイルも、一緒に消えます。\n消した内容は、元に戻せません。\n\n次の人は、消さずに残します。\n・予約のある人\n・ほかのお客様と統合した人';
// The phone numbers of a file by the one rule of every window (phoneOk). ほかの電話番号 can hold several, with commas.
// They are made half-width before the same customer is looked for, and a row whose number is wrong is not one a later row is compared with.
const judgeCsv=(rows,map)=>{
 const tel=['phone','phone2'].map(k=>map[k]).filter(i=>i>=0),clean=rows.map(r=>r.map((c,i)=>tel.includes(i)?phoneText(c):c));
 const wrong=clean.map(r=>!tel.every(i=>String(r[i]||'').split(/[,、・;]/).every(phoneOk))),good=judgeRows(clean.filter((r,i)=>!wrong[i]),map);
 return clean.map((r,i)=>{if(!wrong[i])return good.shift();const x=judgeRows([r],map)[0];return x.kind==='add'?{...x,kind:'bad',why:'電話番号の形が違います'}:x;});};
function importDialog(redraw){
 const fields=csvFields();
 openImport({tip:IMPORT_TIP,fields,judge:judgeCsv,kinds:{add:'追加する',same:'追加しない',bad:'直しが必要'},
  goText:n=>n+'人を取り込む',
  heads:[['名前'],['会社名'],['電話番号'],['メール'],['住所']],cells:x=>[x.v.name,x.v.company,x.v.phone,x.v.mail,x.v.address],
  add(list,file){addImports(list.map(x=>x.v),file);const x=batches().at(-1);return {text:list.length+'人を取り込みました',undo:()=>undoImport(x.id)};},
  history:{list:()=>batches().map(x=>({...x,n:x.ids.length})),count:'人数',unit:'人',tip:UNDO_TIP,
   ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.ids.length+'人を、顧客名簿から消しますか？','元に戻せません。'],
   undo(x){const r=undoImport(x.id);return r.gone+'人の取り込みを取り消しました'+(r.kept?'（統合・予約のある '+r.kept+'人は残しました）':'');}},
  sample:{text:SAMPLE_CSV,name:'見本.csv'},after:redraw});
}
// The columns of the import first (so the file can be read back), then the numbers worked out from the bookings.
function exportCsv(list){
 const cf=customFields('customer').filter(f=>f.type!=='area'),yn=v=>v===false?'いいえ':'はい';
 const heads=['顧客ID','名前','会社のお客様','会社名','ABN（法人番号）','電話番号','ほかの電話番号','メール','住所','請求先の住所',WORD.tag,'メモ','広告媒体','予約日時の前のお知らせ','日時・見積書の返事の催促','支払いの催促','アーカイブ',...cf.map(f=>f.name),
  WORD.flag,'利用回数','累計売上','未払い','初回利用','最終利用','登録日','主な決済方法'];
 const day=t=>t?dayOf(t):'';
 const lines=[heads,...list.map(p=>{const o=own(p.id),c=o.comms||{};
  return [p.id,p.name,p.org?'はい':'いいえ',p.org?.company||'',p.org?.abn||'',p.phone,p.phones.map(x=>x.value).join(','),[p.mail,...p.mails.map(x=>x.value)].filter(Boolean).join(','),p.home,o.bill?.address||'',
   p.marks.join(','),p.notes.map(n=>n.text).join(' / '),p.found,yn(c.remind),yn(c.yes),yn(c.chase),p.archived?'はい':'いいえ',
   ...cf.map(f=>{const v=o.fields&&f.id in o.fields?o.fields[f.id]:f.value;return f.type==='bool'?(v==='yes'?'はい':v==='no'?'いいえ':''):fieldText(f,v);}),
   (p.archived?ARCHIVED.name:flagName(p.flag))||'',String(p.count),csvSum(p.total),csvSum(p.owed),day(p.first),day(p.latest),day(p.since),p.pay];})];
 downloadCsv('customers-'+dayOf(clockMs(NOW))+'.csv',lines);
 toast(list.length+'人をCSVに書き出しました');
}

// ---- the list, in the layout chosen ----
const SEARCH_WORDS='名前・電話番号・メール・住所・会社名・メモ・受付番号・顧客IDで検索';
function listView(role,me){
 const admin=role==='company_admin',plan=state.plan,P=PLANS[plan];
 const node=el('section',{class:'bookings-content rough-cs-list rough-cs-plan-'+plan});
 let shownList=[];
 // Search as you type (予約一覧 does the same); the words stay when the list is drawn again.
 const search=el('input',{type:'search',placeholder:plan==='b'?'すべてのお客様を検索…':'氏名・電話番号・受付番号で検索','aria-label':SEARCH_WORDS,autocomplete:'off',value:state.q});
 search.addEventListener('input',()=>{state.q=search.value;state.page=1;draw();});
 const finder=findButton(()=>openFind(draw));
 // The conditions on: the first one's words and how many more; a press lists them all, and a press on one takes it off.
 const wipe=keys=>{state.filter={...state.filter,...Object.fromEntries(keys.map(k=>[k,structuredClone(EMPTY[k])]))};state.page=1;draw();};
 // Never cut: the whole condition when it fits, else only its name (the values are in the picks above the list and in the menu), else the number.
 const sayClear=on=>{const more=on.length>1?on.length-1:0,put=(text,n)=>clear.replaceChildren(el('span',{class:'rough-clip',text}),...(n?[el('b',{text:'+'+n})]:[]),icon('caret-down'));
  const fits=()=>{const x=clear.firstChild;return x.scrollWidth<=x.clientWidth;};
  const fit=()=>{put(on[0].text,more);if(fits())return;put(on[0].text.split('：')[0],more);if(!fits())put('条件 '+on.length+'件',0);};
  fit();if(!clear.isConnected)requestAnimationFrame(fit);};
 const clear=button('',e=>{const xs=conditions();openMenu('使っている条件',[...xs.map(x=>({text:[el('span',{class:'rough-clip',text:x.text}),el('span',{class:'rough-cs-condx','aria-hidden':'true',text:'×'})],fn:()=>wipe(x.keys)})),...(xs.length>1?[{text:'すべて外す',fn:()=>wipe(Object.keys(EMPTY))}]:[])],e.currentTarget);document.querySelector('.rough-bk-menu')?.classList.add('rough-cs-condmenu');},{class:'rough-side rough-cs-clear','aria-haspopup':'menu','aria-expanded':'false'});
 // CSV (Jobber の More actions › Import・Export, Housecall Pro の Actions › Export): one button, 管理者権限以上だけ.
 const csv=admin?csvButton(()=>[{text:'CSVを取り込む',fn:()=>importDialog(draw)},{text:'CSVに書き出す',fn:()=>exportCsv(shownList)}]):null;
 // フラグ and マーカー as 予約一覧's 対応状況: a pick on the bar, each choice with how many there are now.
 const flagPick=select(WORD.flag,[],'',v=>{state.filter={...state.filter,flags:v?[v]:[],withArchived:false};state.page=1;draw();},{class:'rough-cs-pick'});
 const markPick=select(WORD.tag,[],'',v=>{state.filter={...state.filter,markMode:v?'and':'',marks:v?[v]:[]};state.page=1;draw();},{class:'rough-cs-pick'});
 const flagChoices=()=>[...flags(),ARCHIVED];
 const flagCount=(all,k)=>k===ARCHIVED.key?all.filter(p=>p.archived).length:all.filter(p=>!p.archived&&p.flag===k).length;
 // More than one from 検索 (or the ones not wanted): the bar says them too, as a choice that is there only while it is so.
 const sayMany=(pick,one,words,not)=>{if(!one&&words.length){const full=words.join('・');pick.append(el('option',{value:'*',text:(full.length>11&&words.length>1?words[0]+' +'+(words.length-1):full)+(not?'以外':'')}));pick.value='*';}else pick.value=one;pick.title=words.join('・')+(not?'以外':'');};
 const fillPicks=all=>{
  flagPick.replaceChildren(el('option',{value:''},'すべての'+WORD.flag),...flagChoices().map(x=>el('option',{value:x.key},x.name+'（'+flagCount(all,x.key)+'）')));sayMany(flagPick,flagNow(),[...state.filter.flags.map(k=>flagChoices().find(x=>x.key===k)?.name||k),...(state.filter.withArchived?['アーカイブ済みも表示']:[])]);
  markPick.replaceChildren(el('option',{value:''},'すべての'+WORD.tag),...markers().map(m=>el('option',{value:m.name},m.name+'（'+all.filter(p=>!p.archived&&p.marks.includes(m.name)).length+'）')));sayMany(markPick,markNow(),state.filter.marks,state.filter.markMode==='not');};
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
   ?el('tr',{tabindex:0,class:p.id===state.sel?'is-selected':'','aria-current':p.id===state.sel?'true':null,'aria-label':p.name+' 様を右に出す',...rowPress(()=>{state.sel=p.id;draw();}),onkeydown:e=>{if(['Enter',' '].includes(e.key)&&e.target===e.currentTarget){e.preventDefault();state.sel=p.id;draw();}}},
     keys.map(k=>el('td',{class:((COLUMNS[k].num?'is-num ':'')+(COLUMNS[k].cls||'')).trim(),...(TAKEN.includes(k)?TAKE:{})},cellOf(k,p))))
   :el('tr',{...openRow(customerHref(p.id)),'aria-label':p.name+' 様の詳細を開く'},keys.map(k=>el('td',{class:((COLUMNS[k].num?'is-num ':'')+(COLUMNS[k].cls||'')).trim(),...(TAKEN.includes(k)?TAKE:{})},cellOf(k,p))),menu?quickCell(p):null);
  const heads=[...keys.map(k=>COLUMNS[k].sort?sortHead(k,draw):el('th',{scope:'col',class:COLUMNS[k].num?'is-num':'',text:COLUMNS[k].head})),...(menu?[el('th',{scope:'col',class:'is-center is-narrow',text:'操作'})]:[])];
  return clearEdge(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table rough-cs-table rough-cs-full',style:'min-width:'+width+'px;--cs-first:'+(wOf(keys[0])||0)+'px'},
   el('colgroup',{},[...keys.map(k=>el('col',wOf(k)?{style:'width:'+wOf(k)+'px'}:k===share?{style:'width:'+(minOf(k)/width*100).toFixed(3)+'%'}:{})),...(menu?[el('col',{style:'width:56px'})]:[])]),
   el('thead',{},el('tr',{},heads)),
   el('tbody',{},list.length?list.map(row):el('tr',{},el('td',{colspan:heads.length,class:'empty'},'該当するお客様はいません。',hiddenNote(all,draw)))))));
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
  finder.say(n);const on=conditions();clear.hidden=!on.length;
  if(on.length){sayClear(on);clear.title=on.map(x=>x.text).join('\n');clear.setAttribute('aria-label','使っている条件：'+on.map(x=>x.text).join('、'));}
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
 const tools=el('div',{class:'rough-cs-tools'},clear,review,finder.node);
 const find=searchBox(search);
 if(plan==='a')node.append(el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},find,flagPick,markPick,tools),body,foot);
 else if(plan==='b')node.append(el('div',{class:'rough-cs-headrow'},listHead,tools),el('div',{class:'filters rough-cs-search rough-cs-chiprow',role:'search','aria-label':'お客様を探す'},markChip,flagChip,find),body,foot);
 else if(plan==='c')node.append(tabs,el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},find,markPick,tools),body,foot);
 else node.append(el('div',{class:'rough-cs-split'},el('div',{class:'rough-cs-splitlist'},el('div',{class:'filters rough-cs-search rough-cs-stack',role:'search','aria-label':'お客様を探す'},find,el('div',{class:'rough-cs-pickrow'},flagPick,markPick,tools)),body,foot),side));
 node.redraw=draw;node.csv=csv;
 draw();
 return node;
}

// The review-only controls (見比べる案・見本を最初に戻す) sit in the sidebar, under 業者の設定（確認用）, as on 予約一覧.
const HEAD_TIP='お客様の連絡先・予約・支払いを、1人ずつまとめて見る画面です。\n\n・上の欄：名前・電話番号・受付番号で探します。\n・検索：利用日やエリアなどの条件で絞り込みます。\n・行を押す：そのお客様のページが開きます。\n\nふだんは、電話を受けた時や、前の予約を確かめる時に開きます。\n予約フォームで受け付けたお客様は、自動で名簿に入ります。\n電話や紹介のお客様は、「新規追加」で足します。';
const PAGE_HEAD_TIP='お客様1人の情報を、まとめて見るページです。\n\n・概要：連絡先・住所・支払い・メモ\n・MSG：お客様とのやり取り\n・予約一覧：これまでの予約と、これからの予約\n・ファイル：契約書や図面など\n\nふだんは、連絡の前に、前の予約やメモを確かめる時に開きます。';
const MSG_HEAD_TIP='お客様とのメッセージを、1か所で見て返す画面です。\n\n・一覧：新しいやり取りが上に並びます。\n・未対応：返事を待っているお客様だけが並びます。\n・詳細を開く：連絡先や予約を、横に並べて見られます。\n\nふだんは、返事を待っているお客様から返します。\nその数は、左メニューの「MSG」の右に出ます。';
export const roughMessagesView=(me,role,query)=>roughCustomersView(me,role,query,true);
export function roughCustomersView(me='',role='company_admin',query=new URLSearchParams(),msg=false){
 const id=msg?null:query.get('id'),redo=()=>dispatchEvent(new HashChangeEvent('hashchange'));
 // Everyone's talks are for 管理者 and 顧客対応 (the roles that answer); 担当スタッフ has none.
 const talks=msg&&role!=='technician';
 const node=id?detailView(id,role,query,me):talks?allTalks(me,()=>{sayWaiting();const bell=document.querySelector('.page-header>.bell');if(bell)showBellCount(bell,me,role);},query.get('id')||''):listView(role,me);
 const planSelect=select('見比べる案',Object.entries(PLANS).map(([value,x])=>({value,label:x.label})),state.plan,v=>{state.plan=v;state.cols=readCols(v);state.page=1;
  if(!shownKeys().includes(state.sort)){state.sort=shownKeys().includes('latest')?'latest':'name';state.dir=state.sort==='latest'?'desc':'asc';}
  try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}redo();});
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'顧客名簿の見本（確認用）'},el('div',{class:'menu-group',text:'顧客名簿の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planSelect),
  el('div',{class:'sidebar-vendor-row'},button('見本を最初に戻す',()=>{resetStore();resetInbox();resetTalks();try{for(const k of Object.keys(PLANS))sessionStorage.removeItem(colsKey(k));}catch{/* nothing kept */}
   state.filter=structuredClone(EMPTY);state.q='';state.cols=readCols(state.plan);state.sort='latest';state.dir='desc';state.sel='';redo();toast('顧客名簿の見本を最初の状態に戻しました');})));
 return {title:msg?'MSG':'顧客名簿',titleIcon:msg?'inbox':'users',node,headTip:headInfo(...(talks?[MSG_HEAD_TIP,'MSGの説明']:[id?PAGE_HEAD_TIP:HEAD_TIP,'顧客名簿の説明'])),refresh:node.redraw,headerCsv:node.csv,...(role==='technician'||talks?{}:id?{add:()=>detail.makeFor(id,me,node.redraw),addLabel:'新規作成'}:{add:addCustomer,addLabel:'新規追加'}),mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);if(id)window.scrollTo(0,0);},dispose(){tools.remove();}};
}

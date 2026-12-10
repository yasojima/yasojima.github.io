import {el,button,icon} from './elements.js';
import {clipText,tipText,infoTip,toast,roughDialog,field,askDelete,mailLabel} from './rough-settings-view.js';
import {sampleBookings,bookingHref,money,amount,taken,statusOf,marksOf,placeLink,NOW} from './rough-bookings-view.js';
import {flagName,flags,markers,markerColor,quoteMarker} from './rough-settings-extra.js';
import {mediumName} from './rough-ads.js';

// Rough of 顧客名簿 (叩き台, not adopted). The list and one customer's page follow the big field-service
// tools (調査：運用記録/20261210_顧客名簿の競合調査): Jobber's client page has the tabs 「Client information」
// and 「Communication」 over contact info, properties, billing and schedule, with Overview (lifetime value,
// balance), Last communication and Notes on the right. Here they are 概要・MSG・予約一覧 (仕様：顧客名簿).
// Nothing is copied out of 予約一覧: a customer is the bookings with the same 顧客ID, and the counts and
// totals are worked out from them each time. What belongs to the customer itself (an edit of the contact,
// the tags, the memo, a delete) is kept in this browser tab only.
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const round2=n=>Math.round(n*100)/100;
const STORE='sukimakun-preview-customers';
const read=()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}};
let saved=read();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(saved));}catch{/* kept until reload */}};
const own=id=>saved[id]||(saved[id]={});
export const customerHref=id=>'#/customers/?rough=1&id='+encodeURIComponent(id);

// ---- one customer, made from the bookings ----
// 支払い済みの利用: the work is done and paid. A quote only, a cancelled booking and work not yet paid do not count.
const isUse=b=>b.status==='done'&&b.paid;
// 登録地: the area and state of the latest booking's address ("Surry Hills, NSW"). Which address the list
// should use for a customer with several is not decided yet (仕様：顧客名簿「未確定」).
const placeOf=a=>{const p=(a||'').split(',').map(s=>s.trim());return p.length>2?p[1]+', '+p[2].split(' ')[0]:'';};
// The automatic 見積のみ follows the bookings; the vendor's own markers belong to the customer.
const autoMark=()=>quoteMarker();
// 次の予約: the nearest dated booking still to come; '' when the only ones to come still wait for their date; null when none.
const ahead=b=>b.status!=='cancelled'&&b.status!=='done'&&(!b.at||+new Date(b.at)>=NOW);
const nextOf=list=>{const xs=list.filter(ahead),dated=xs.filter(b=>b.at).sort((x,y)=>x.at.localeCompare(y.at));return dated[0]?.at||(xs.length?'':null);};
function person(id,list){
 const last=list.at(-1),uses=list.filter(isUse).sort((x,y)=>x.at.localeCompare(y.at)),o=saved[id]||{};
 const fromBookings=[...new Set(list.flatMap(marksOf))],auto=autoMark();
 const kept=o.markers?[...(auto&&fromBookings.includes(auto)?[auto]:[]),...o.markers]:fromBookings;
 const paid=list.flatMap(b=>(b.pays||[]).map(p=>({b,t:p.t,text:p.label+'・'+p.how,sum:p.sum})));
 const back=list.flatMap(b=>(b.refunds||[]).map(r=>({b,t:r.t,text:r.label||'返金',sum:-r.sum})));
 return {id,list,last,
  name:o.name||last.name,phone:o.phone||last.phone,mail:o.mail||last.mail,address:last.address,place:placeOf(last.address),
  // フラグ: 利用あり once there is a paid use; until then what the latest booking had.
  flag:uses.length?'used':last.flag,marks:kept,
  count:uses.length,total:round2(uses.reduce((n,b)=>n+taken(b)-(b.refunded||0),0)),
  refunded:round2(list.reduce((n,b)=>n+(b.refunded||0),0)),
  // 未払い (Jobber: current balance, ServiceTitan: Balance Due): finished work whose payment is not recorded yet.
  owed:round2(list.filter(b=>b.status==='done'&&!b.paid).reduce((n,b)=>n+Math.max(0,amount(b)-taken(b)+(b.refunded||0)),0)),
  first:uses[0]?.at||null,latest:uses.at(-1)?.at||null,next:nextOf(list),since:list[0].got,found:mediumName(list[0].via),
  money:[...paid,...back].sort((x,y)=>y.t-x.t),notes:o.notes||[]};
}
function people(){
 const by=new Map();
 for(const b of sampleBookings()){if(!by.has(b.id))by.set(b.id,[]);by.get(b.id).push(b);}
 return [...by].filter(([id])=>!saved[id]?.removed).map(([id,list])=>person(id,list.sort((x,y)=>x.got-y.got)));
}

// ---- small parts ----
const none=()=>el('span',{class:'rough-bk-none',text:'—'});
const num=v=>el('span',{class:'rough-bk-num',text:String(v)});
// Dates sit in fixed slots (year, two-digit month and day), so the rows line up.
const dayCell=t=>{if(!t)return none();const d=new Date(t);return el('span',{class:'rough-bk-listwhen','aria-label':d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()},d.getFullYear()+'/',num(d.getMonth()+1),'/',num(d.getDate()));};
const whenCell=t=>{const d=new Date(t);return el('span',{class:'rough-bk-listwhen','aria-label':d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+pad(d.getMinutes())},
 d.getFullYear()+'/',num(d.getMonth()+1),'/',num(d.getDate()),'（'+WEEK[d.getDay()]+'）',num(d.getHours()),':'+pad(d.getMinutes()));};
const dayText=t=>{const d=new Date(t);return d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';};
const stamp=t=>{const d=new Date(t);return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+pad(d.getMinutes());};
// What the vendor calls the flag and the markers on this screen (Jobber・Housecall Pro: Status・Tags).
// 予約一覧 and 設定 still say フラグ・マーカー; the words are the 本人's to decide.
const WORD={flag:'状態',tag:'タグ'};
const tagMark=k=>el('span',{class:'rough-tagmark','aria-hidden':'true',text:k==='flag'?'🚩':'🏷️'});
const headFlag=p=>{const n=flagName(p.flag);return n?el('span',{class:'rough-taglabel'},tagMark('flag'),clipText(n)):none();};
// In the list the 状態 and the タグ are words only; a tag's colour is a small dot before it.
const flagCell=p=>{const n=flagName(p.flag);return n?clipText(n):none();};
const tagCell=p=>{const m=p.marks;if(!m.length)return none();
 return el('span',{class:'rough-cs-tag is-'+markerColor(m[0])},m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]));};
// 次の予約: the nearest booking still to come. One still waiting for its date says 日時未選択, as in 予約一覧.
const nextCell=p=>p.next?dayCell(p.next):p.next===''?el('span',{text:'日時未選択'}):none();
// The booking's state, in the words and dot colours of 予約一覧.
const STATE={pick:['日時を決める','orange'],offered:['お客様の返事待ち','grey'],unpaid:['お客様の支払い待ち','grey'],fixed:['予約確定','green'],done:['作業終了','green'],cancelled:['キャンセル','red']};
const stateCell=b=>{const [text,color]=STATE[b.status==='cancelled'?'cancelled':statusOf(b)]||['',''];return el('span',{class:'rough-bk-dot is-'+color},text);};
const site=b=>b.address.split(',').slice(0,2).join(',');
const card=(title,tools,...body)=>el('section',{class:'rough-cs-card'},el('div',{class:'rough-cs-cardhead'},el('h3',{},...[title].flat()),tools?el('div',{class:'rough-cs-cardtools'},tools):null),...body);
const rows=(heads,list,empty,cls='')=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-cs-table '+cls},
 el('thead',{},el('tr',{},heads.map(([text,c])=>el('th',{scope:'col',class:c||'',text})))),el('tbody',{},list.length?list:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty})))));
const openRow=href=>({tabindex:0,onclick:e=>{if(!e.target.closest('a,button'))location.hash=href;},onkeydown:e=>{if(['Enter',' '].includes(e.key)&&e.target===e.currentTarget){e.preventDefault();location.hash=href;}}});

// ---- the list ----
// The columns, from the big tools' client lists: Jobber's Clients (Name・Address・Tags・Status・Last activity),
// ServiceTitan's customer list report (Customer ID・Phone・Email・Lifetime Revenue・Lifetime Jobs Completed・
// Last Job Completed) and the columns Housecall Pro's 「Edit columns」 can show (Date created・Lead source…).
// They do not all fit on a 13-inch screen, so, as in Housecall Pro, 「表示する列」 shows or hides them.
// Fixed-length columns have a fixed width; 名前, タグ and the words on the right share what is left.
// sort: what the first click does ('up' smallest or A first, 'down' largest or newest first).
const COLUMNS=[
 {key:'id',head:'顧客ID',w:96,always:true,sort:'up',by:p=>p.id,words:['小さい順','大きい順'],cell:p=>el('a',{href:customerHref(p.id),class:'rough-cs-id',text:p.id})},
 {key:'name',head:'名前',always:true,sort:'up',by:p=>p.name.toLowerCase(),words:['A→Z','Z→A'],cls:'customer-name',cell:p=>clipText(p.name)},
 {key:'flag',head:WORD.flag,w:80,on:true,cell:flagCell},
 {key:'tag',head:WORD.tag,on:true,cell:tagCell},
 {key:'count',head:'利用回数',w:84,num:true,on:true,sort:'down',by:p=>p.count,words:['少ない順','多い順'],cell:p=>el('span',{text:p.count+'回'})},
 {key:'total',head:'累計売上',w:120,num:true,on:true,sort:'down',by:p=>p.total,words:['小さい順','大きい順'],cell:p=>p.count?el('span',{text:money(p.total)}):none()},
 {key:'due',head:'未払い',w:96,num:true,on:true,sort:'down',by:p=>p.owed,words:['小さい順','大きい順'],cell:p=>p.owed?el('span',{text:money(p.owed)}):none()},
 {key:'since',head:'登録日',w:104,sort:'down',by:p=>p.since,words:['古い順','新しい順'],cell:p=>dayCell(p.since)},
 {key:'first',head:'初回利用',w:104,sort:'down',by:p=>p.first||'',words:['古い順','新しい順'],cell:p=>dayCell(p.first)},
 {key:'latest',head:'最終利用',w:104,on:true,sort:'down',by:p=>p.latest||'',words:['古い順','新しい順'],cell:p=>dayCell(p.latest)},
 {key:'next',head:'次の予約',w:116,sort:'up',by:p=>p.next||(p.next===''?'9999':''),words:['近い順','遠い順'],cell:nextCell},
 {key:'phone',head:'電話番号',w:148,cell:p=>clipText(p.phone)},
 {key:'place',head:'地域',on:true,cell:p=>p.place?clipText(p.place):none()},
 {key:'found',head:'きっかけ',cell:p=>clipText(p.found)},
 {key:'mail',head:'メール',cell:p=>clipText(p.mail)}];
const COLS_STORE=STORE+'-columns';
const firstCols=()=>COLUMNS.filter(c=>c.on).map(c=>c.key);
const readCols=()=>{try{const x=JSON.parse(sessionStorage.getItem(COLS_STORE));return Array.isArray(x)?x:firstCols();}catch{return firstCols();}};
// Kept for the tab, so coming back from a customer shows the list as it was left.
const EMPTY={flags:[],markMode:'',marks:[],places:[],countMin:'',countMax:'',totalMin:'',totalMax:'',refundMin:'',refundMax:'',due:'',next:'',found:[]};
const state={q:'',page:1,size:25,sort:'latest',dir:'desc',filter:structuredClone(EMPTY),cols:readCols()};
const PAGE_SIZES=[10,25,50,100];
const shownCols=()=>COLUMNS.filter(c=>c.always||state.cols.includes(c.key));
const filterCount=()=>{const f=state.filter;return (f.flags.length?1:0)+(f.markMode&&f.marks.length?1:0)+(f.places.length?1:0)+(f.countMin!==''||f.countMax!==''?1:0)+(f.totalMin!==''||f.totalMax!==''?1:0)+(f.refundMin!==''||f.refundMax!==''?1:0)+(f.due?1:0)+(f.next?1:0)+(f.found.length?1:0);};
const inRange=(v,min,max)=>(min===''||v>=Number(min))&&(max===''||v<=Number(max));
const yesNo=(want,has)=>!want||(want==='yes')===has;
function matches(p){
 const q=state.q.trim().toLowerCase(),f=state.filter,digits=q.replace(/[^0-9]/g,'');
 if(q&&![p.name,p.mail,p.id,...p.list.map(b=>b.no)].some(x=>x.toLowerCase().includes(q))&&!(digits.length>=3&&p.phone.replace(/[^0-9]/g,'').includes(digits)))return false;
 if(f.flags.length&&!f.flags.includes(p.flag))return false;
 if(f.markMode==='and'&&f.marks.length&&!f.marks.every(m=>p.marks.includes(m)))return false;
 if(f.markMode==='not'&&f.marks.length&&f.marks.some(m=>p.marks.includes(m)))return false;
 if(f.places.length&&!f.places.includes(p.place))return false;
 if(f.found.length&&!f.found.includes(p.found))return false;
 if(!yesNo(f.due,p.owed>0)||!yesNo(f.next,p.next!==null))return false;
 return inRange(p.count,f.countMin,f.countMax)&&inRange(p.total,f.totalMin,f.totalMax)&&inRange(p.refunded,f.refundMin,f.refundMax);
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
const choices=(all,get)=>[...new Set(all.map(get).filter(Boolean))].sort();
function plainDialog(title,tip,body,foot,width){
 const node=el('dialog',{class:'dialog root-settings-dialog rough-dialog','aria-label':title,style:'width:'+width+'px'});
 const close=()=>{node.close();node.remove();};
 node.append(el('header',{},el('h2',{},title,infoTip(tip,title+'の説明')),button('×',close,{class:'close','aria-label':'閉じる'})),el('div',{class:'dialog-body'},body),el('footer',{},...foot(close)));
 node.addEventListener('close',()=>node.remove(),{once:true});
 document.body.append(node);node.showModal();return node;
}
// 詳細検索: one window opened from the funnel (Housecall Pro・ServiceM8 と同じく、選んでから「絞り込む」).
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
 const count=pair(f.countMin,f.countMax),total=pair(f.totalMin,f.totalMax,'$'),refund=pair(f.refundMin,f.refundMax,'$');
 const body=el('div',{class:'rough-form rough-cs-filter'},
  field(WORD.flag,el('div',{class:'rough-cs-checks'},flags().map(x=>box('flag',x.key,x.name,f.flags.includes(x.key)))),552),
  field(WORD.tag,el('div',{},markMode,markWrap),552,null,'「すべて付いている」は、選んだ'+WORD.tag+'が全部付いているお客様を出します。\n「どれも付いていない」は、選んだ'+WORD.tag+'が1つも付いていないお客様を出します。'),
  field('地域',el('div',{},placeMode,placeWrap),552),
  field('きっかけ',el('div',{},foundMode,foundWrap),552,null,'お客様が最初に予約した時の広告の媒体です。'),
  field('未払い',radios('due',YES_NO,f.due),552,null,'作業が終わって、まだ受け取っていない金額があるかどうかです。'),
  field('次の予約',radios('next',YES_NO,f.next),552,null,'これからの予約（日時がまだ決まっていない予約も含みます）があるかどうかです。'),
  field('利用回数',count.node,552,null,'支払い済みの利用を数えます。無料の見積もりだけの予約は数えません。\n0〜0で、まだ利用のないお客様を探せます。'),
  field('累計売上',total.node,552,null,'支払い済みの利用で受け取った金額の合計（返金を引いた額）です。'),
  field('返金額',refund.node,552));
 const sync=()=>{const v=n=>body.querySelector('input[name="'+n+'"]:checked')?.value;markWrap.hidden=!v('markMode');placeWrap.hidden=v('placeMode')!=='on';foundWrap.hidden=v('foundMode')!=='on';};
 body.addEventListener('change',sync);sync();
 const got=name=>[...body.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>x.value);
 const apply=close=>{const one=n=>got(n)[0]||'';
  state.filter={flags:got('flag'),markMode:one('markMode'),marks:one('markMode')?got('mark'):[],places:one('placeMode')==='on'?got('place'):[],found:one('foundMode')==='on'?got('found'):[],
   due:one('due'),next:one('next'),countMin:count.lo.value,countMax:count.hi.value,totalMin:total.lo.value,totalMax:total.hi.value,refundMin:refund.lo.value,refundMax:refund.hi.value};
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
 plainDialog('表示する列','チェックを付けた列を一覧に出します。顧客IDと名前はいつも出します。\n列を多くすると、表を横に動かして見ることになります。',el('div',{class:'rough-form rough-cs-filter'},list),close=>[
  el('span',{class:'rough-foot-left'},button('最初の列に戻す',()=>{list.querySelectorAll('input:not(:disabled)').forEach(x=>{x.checked=firstCols().includes(x.value);});})),
  button('キャンセル',close),button('表示する',()=>show([...list.querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value),close),{class:'primary'})],480).classList.add('rough-cs-coldialog');
}
function listView(){
 const node=el('section',{class:'bookings-content rough-cs-list'});
 const search=el('input',{type:'search',placeholder:'名前・電話番号・メール・受付番号・顧客IDで検索','aria-label':'名前・電話番号・メール・受付番号・顧客IDで検索',autocomplete:'off',value:state.q});
 const run=()=>{state.q=search.value;state.page=1;draw();};
 search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run();}});
 search.addEventListener('input',()=>{if(!search.value&&state.q)run();});
 const funnel=button(icon('filter'),()=>filterDialog(draw),{class:'rough-cs-funnel','aria-label':'詳細検索',title:'詳細検索'});
 const badge=el('span',{class:'rough-cs-badge'});funnel.append(badge);
 const columns=button(icon('table-columns'),()=>columnDialog(draw),{class:'rough-cs-funnel rough-cs-columns','aria-label':'表示する列',title:'表示する列'});
 const clear=button('条件をクリア',()=>{state.filter=structuredClone(EMPTY);state.page=1;draw();},{class:'rough-link-button rough-cs-clear'});
 const bar=el('div',{class:'filters rough-cs-search',role:'search','aria-label':'お客様を探す'},search,button([icon('search'),' 検索'],run,{class:'rough-cs-go'}),funnel,columns,clear);
 const body=el('div'),count=el('div',{class:'count',role:'status'}),pager=el('div',{class:'pagination'});
 function draw(){
  const list=order(people().filter(matches)),pages=Math.max(1,Math.ceil(list.length/state.size)),cols=shownCols();
  state.page=Math.min(Math.max(1,Number(state.page)||1),pages);
  const from=(state.page-1)*state.size,shown=list.slice(from,from+state.size),n=filterCount();
  badge.textContent=n?String(n):'';badge.hidden=!n;funnel.classList.toggle('is-on',!!n);clear.hidden=!n;
  // The words share what the fixed columns leave; each needs about 130px before the table scrolls in its frame.
  const least=cols.reduce((s,c)=>s+(c.w||130),0);
  body.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table rough-cs-table rough-cs-full',style:'min-width:'+least+'px'},
   el('colgroup',{},cols.map(c=>el('col',c.w?{style:'width:'+c.w+'px'}:{}))),
   el('thead',{},el('tr',{},cols.map(c=>c.sort?sortHead(c,draw):el('th',{scope:'col',class:c.num?'is-num':'',text:c.head})))),
   el('tbody',{},shown.length?shown.map(p=>listRow(p,cols)):el('tr',{},el('td',{colspan:cols.length,class:'empty',text:'該当するお客様はいません。'}))))));
  count.textContent=list.length?'全'+list.length+'人中 '+(from+1)+'～'+(from+shown.length)+'人':'全0人';
  const go=x=>{state.page=x;draw();};
  pager.replaceChildren(button('‹ 前へ',()=>go(state.page-1),{disabled:state.page<=1}),el('span',{text:'ページ'}),
   el('input',{type:'number',min:1,max:pages,value:state.page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
   button('次へ ›',()=>go(state.page+1),{disabled:state.page>=pages}),
   el('label',{},'1ページの表示件数 ',el('select',{'aria-label':'1ページの表示件数',onchange:e=>{state.size=Number(e.target.value);go(1);}},PAGE_SIZES.map(v=>{const o=el('option',{value:v,text:String(v)});o.selected=v===state.size;return o;}))));
 }
 draw();
 node.append(bar,body,el('div',{class:'rough-bk-foot'},pager,count));
 return node;
}

// ---- one customer ----
// Tabs as in Jobber (Client information・Communication) and the 仕様 (概要・MSG・予約一覧).
const TABS=[['info','概要'],['msg','MSG'],['bookings','予約一覧']];
let tab='info',tabOf='';
function editDialog(p,redraw){
 const name=el('input',{type:'text',value:p.name}),phone=el('input',{type:'tel',value:p.phone}),mail=el('input',{type:'email',value:p.mail});
 const fn=field('氏名',name,600),fp=field('電話番号',phone,292),fm=field('メール',mail,292);
 roughDialog('お客様の情報を編集',el('div',{class:'rough-form'},fn,el('div',{class:'root-setting-row'},fp,fm)),{saveLabel:'お客様の情報を保存',
  tip:'これからの表示と連絡に使います。\nこれまでの予約・送ったメール・書類の名前や連絡先は変わりません。',onSave(){
  [fn,fp,fm].forEach(f=>f.setError(''));
  if(!name.value.trim()){fn.setError('氏名を入れてください。');name.focus();return '入力を確認してください。';}
  if(!phone.value.trim()){fp.setError('電話番号を入れてください。');phone.focus();return '入力を確認してください。';}
  if(!/^\S+@\S+\.\S+$/.test(mail.value.trim())){fm.setError('メールの形を確認してください。');mail.focus();return '入力を確認してください。';}
  Object.assign(own(p.id),{name:name.value.trim(),phone:phone.value.trim(),mail:mail.value.trim()});keep();redraw();toast('お客様の情報を保存しました');}});
}
function markDialog(p,redraw){
 const auto=autoMark(),own_=markers().filter(m=>m.name!==auto);
 const list=el('div',{class:'rough-cs-checks is-column'},own_.map(m=>{const x=el('input',{type:'checkbox',name:'mark',value:m.name});x.checked=p.marks.includes(m.name);
  return el('label',{class:'rough-check'},x,el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m.name)},tagMark('tag'),el('span',{text:m.name})));}));
 roughDialog(WORD.tag+'を付ける',el('div',{class:'rough-form'},field(WORD.tag,list,552)),{width:520,saveLabel:WORD.tag+'を保存',
  tip:(auto?'「'+auto+'」は自動で付くので、ここでは選べません。\n':'')+WORD.tag+'の種類は、設定のステータス管理（マーカー）で増やせます。',onSave(){
  own(p.id).markers=[...list.querySelectorAll('input:checked')].map(x=>x.value);keep();redraw();toast(WORD.tag+'を保存しました');}});
}
async function removeCustomer(p){
 if(!await askDelete(p.name+' 様',"これまでの予約は、予約一覧に残ります。"))return;
 own(p.id).removed=true;keep();location.hash='#/customers/?rough=1';toast(p.name+' 様を削除しました');
}
function noteDialog(p,redraw){
 const text=el('textarea',{rows:5}),f=field('メモ',text,600);
 roughDialog('社内メモを追加',el('div',{class:'rough-form'},f),{saveLabel:'メモを保存',tip:'お客様には見えません。\nこのお客様のすべての予約で共通のメモです。',onSave(){
  f.setError('');if(!text.value.trim()){f.setError('メモを入れてください。');text.focus();return '入力を確認してください。';}
  own(p.id).notes=[{t:Math.max(NOW,Date.now()),text:text.value.trim()},...(own(p.id).notes||[])];keep();redraw();toast('メモを保存しました');}});
}
const tel=p=>el('a',{href:'tel:'+p.phone.replace(/\s/g,''),class:'rough-cs-tel',text:p.phone});
// The mails of every booking of this customer (sent by the vendor or the server), newest first.
// 予約の受付（会社あて） goes to the vendor, not to the customer, so it is not listed.
const mailsOf=p=>p.list.flatMap(b=>(b.mails||[]).filter(m=>m.type!=='booking-notice').map(m=>({b,...m}))).sort((x,y)=>y.t-x.t);
const MAIL_ICON={quote:'見積書',invoice:'請求書',receipt:'領収書',month:'1か月分の請求書'};
function infoTab(p,admin,redraw,show){
 const facts=[['電話番号',tel(p)],['メール',clipText(p.mail)],['登録の住所',placeLink(p.address,'登録の住所')],['登録日',el('span',{text:stamp(p.since)})],['きっかけ',el('span',{text:p.found})]];
 const contact=card('連絡先',null,
  el('dl',{class:'rough-cs-facts'},facts.map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v)))),
  admin?el('div',{class:'rough-cs-cardfoot'},button([icon('pen'),' 編集'],()=>editDialog(p,redraw)),button([icon('trash'),' 削除'],()=>removeCustomer(p),{class:'rough-cs-delete'})):null);
 // Jobber's Properties: every place this customer's bookings went to. The visit itself always uses the booking's own address.
 const places=new Map();for(const b of p.list)for(const a of [b.address,b.to].filter(Boolean)){const x=places.get(a)||{a,n:0,last:b};x.n++;if(b.got>=x.last.got)x.last=b;places.set(a,x);}
 const placeCard=card(['これまでの住所',infoTip('予約ごとに入力された住所です。\n訪問先は、いつもその予約の住所を使います。','これまでの住所の説明')],null,
  rows([['住所'],['予約','is-num'],['最新の受付番号']],[...places.values()].map(x=>el('tr',{},el('td',{},placeLink(x.a.split(',').slice(0,2).join(','),'住所')),el('td',{class:'is-num',text:x.n+'件'}),el('td',{},el('a',{href:bookingHref(x.last.no),text:x.last.no})))),'住所はありません。','rough-cs-places'));
 const upcoming=p.list.filter(b=>b.at&&+new Date(b.at)>=NOW&&b.status!=='cancelled'&&b.status!=='done').sort((x,y)=>x.at.localeCompare(y.at));
 const nextCard=card('これからの予約',null,rows([['予約日時'],['受付番号'],['サービス内容'],['対応状況']],upcoming.map(b=>el('tr',openRow(bookingHref(b.no)),el('td',{},whenCell(b.at)),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),el('td',{},stateCell(b)))),'これからの予約はありません。','rough-cs-next'));
 const payCard=card('支払いの履歴',null,rows([['日時'],['受付番号'],['内容'],['金額','is-num']],p.money.map(x=>el('tr',{},el('td',{},whenCell(x.t)),el('td',{},el('a',{href:bookingHref(x.b.no),text:x.b.no})),el('td',{},clipText(x.text)),el('td',{class:'is-num'+(x.sum<0?' rough-cs-minus':''),text:(x.sum<0?'−':'')+money(Math.abs(x.sum))}))),'受け取りの記録はまだありません。','rough-cs-pay'));
 // The right column, as Jobber's: Overview (lifetime value and balance), Last communication, Notes.
 const sums=[['累計売上',p.count?money(p.total):'—'],['未払い',p.owed?money(p.owed):'—',p.owed?'is-due':''],['利用回数',p.count+'回'],['初回利用日',p.first?dayText(p.first):'—'],['最終利用日',p.latest?dayText(p.latest):'—'],['返金総額',p.refunded?money(p.refunded):'—',p.refunded?'is-minus':'']];
 const overview=card(['利用実績',infoTip('支払い済みの利用だけを数えます（無料の見積もりだけ・キャンセルは数えません）。\n累計売上は、受け取った金額から返金を引いた額です。','利用実績の説明')],null,
  el('dl',{class:'rough-cs-sums'},sums.map(([k,v,c])=>el('div',{class:c||''},el('dt',{text:k}),el('dd',{text:v})))));
 const last=mailsOf(p)[0];
 const lastCard=card('最後の連絡',last?button('MSGを開く',()=>show('msg'),{class:'rough-link-button'}):null,
  last?el('div',{class:'rough-cs-last'},el('strong',{text:mailLabel(last.type)}),el('span',{text:stamp(last.t)+'・'+last.b.no})):el('p',{class:'rough-cs-empty',text:'連絡はまだありません。'}));
 const notes=p.notes;
 const noteCard=el('section',{class:'rough-bk-notes rough-cs-notes'},el('div',{class:'rough-cs-cardhead'},el('h3',{text:'メモ'}),notes.length?el('div',{class:'rough-cs-cardtools'},button(icon('plus'),()=>noteDialog(p,redraw),{class:'rough-bk-add','aria-label':'社内メモを追加',title:'社内メモを追加'})):null),
  notes.length?el('ol',{class:'rough-bk-notelist'},notes.map(x=>el('li',{},el('p',{text:x.text}),el('span',{text:stamp(x.t)}))))
   :el('button',{type:'button',class:'rough-bk-noteempty',onclick:()=>noteDialog(p,redraw)},el('span',{class:'rough-bk-noteicon'},icon('file-alt')),'このお客様についての社内メモを残せます'));
 return el('div',{class:'rough-cs-cols'},el('div',{class:'rough-cs-main'},contact,placeCard,nextCard,payCard),el('aside',{class:'rough-cs-side'},overview,lastCard,noteCard));
}
// MSG: the mails to this customer, newest first (Jobber's Communication tab). Each one shows its booking.
function msgTab(p){
 const list=mailsOf(p);
 return card(['MSG',infoTip('このお客様に送ったメールです。\nメールは、それぞれの予約の流れから送ります。','MSGの説明')],null,
  rows([['日時'],['受付番号'],['メール'],['添付']],list.map(m=>el('tr',{},el('td',{},whenCell(m.t)),el('td',{},el('a',{href:bookingHref(m.b.no),text:m.b.no})),
   el('td',{},clipText(mailLabel(m.type)+(m.failed?'（送れませんでした）':''),m.failed?'rough-cs-failed':'')),el('td',{},m.files?.length?clipText(m.files.map(f=>MAIL_ICON[f]||f).join('・')):none()))),'送ったメールはありません。','rough-cs-msg'));
}
// 予約一覧: every booking of this customer, newest first. The 受付番号 opens it in 予約一覧.
function bookingsTab(p){
 const list=[...p.list].sort((x,y)=>(y.at||'9').localeCompare(x.at||'9')||y.got-x.got);
 return card('予約一覧',null,rows([['予約日時'],['受付番号'],['サービス内容'],['現場'],['対応状況'],['金額','is-num']],list.map(b=>el('tr',openRow(bookingHref(b.no)),
  el('td',{},b.at?whenCell(b.at):el('span',{text:'日時未選択'})),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.service)),
  el('td',{},placeLink(site(b),'現場')),el('td',{},stateCell(b)),el('td',{class:'is-num'},b.status==='cancelled'?none():el('span',{text:money(amount(b))})))),'予約はありません。','rough-cs-bookings'));
}
function detailView(id,role){
 const node=el('section',{class:'bookings-content rough-cs-detail'}),admin=role==='company_admin';
 if(tabOf!==id){tab='info';tabOf=id;}
 const body=el('div',{class:'rough-cs-body'}),head=el('div');
 const nav=el('nav',{class:'policy-tabs rough-tabs rough-cs-tabs',role:'tablist','aria-label':'お客様の情報の分類'});
 function show(k){tab=k;draw();}
 function draw(){
  const p=people().find(x=>x.id===id);
  if(!p){head.replaceChildren();nav.hidden=true;body.replaceChildren(el('p',{class:'rough-cs-empty'},'このお客様は見つかりません。',el('a',{href:'#/customers/?rough=1',text:'顧客名簿へ'})));return;}
  head.replaceChildren(el('header',{class:'rough-cs-head'},el('h2',{class:'rough-cs-title'},clipText(p.name+' 様')),
   el('div',{class:'rough-cs-idline'},el('span',{class:'rough-cs-idtext',text:p.id}),
    el('span',{class:'rough-cs-tagbox is-flag'},headFlag(p)),
    el('span',{class:'rough-cs-tagbox is-marker'},...p.marks.map(m=>el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m)},tagMark('tag'),el('span',{text:m}))),
     admin?button(icon('pen'),()=>markDialog(p,draw),{class:'rough-icon-button rough-cs-markedit','aria-label':WORD.tag+'を付ける',title:WORD.tag+'を付ける'}):null))));
  nav.replaceChildren(...TABS.map(([k,label])=>button(label+(k==='msg'?'（'+mailsOf(p).length+'）':k==='bookings'?'（'+p.list.length+'）':''),()=>show(k),{role:'tab','data-tab':k,class:k===tab?'active':'','aria-selected':String(k===tab)})));
  body.replaceChildren(tab==='msg'?msgTab(p):tab==='bookings'?bookingsTab(p):infoTab(p,admin,draw,show));
 }
 draw();
 node.append(head,nav,body);
 return node;
}

// The review-only control (見本を最初に戻す) sits in the sidebar, as on 予約一覧.
export function roughCustomersView(me='',role='company_admin',query=new URLSearchParams()){
 const id=query.get('id');
 const node=id?detailView(id,role):listView();
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'顧客名簿の見本（確認用）'},el('div',{class:'menu-group',text:'顧客名簿の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},button('見本を最初に戻す',()=>{saved={};try{sessionStorage.removeItem(STORE);sessionStorage.removeItem(COLS_STORE);}catch{/* nothing kept */}state.filter=structuredClone(EMPTY);state.q='';state.cols=firstCols();state.sort='latest';state.dir='desc';dispatchEvent(new HashChangeEvent('hashchange'));toast('顧客名簿の見本を最初の状態に戻しました');})));
 return {title:'顧客名簿',titleIcon:'users',node,mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);if(id)window.scrollTo(0,0);},dispose(){tools.remove();}};
}

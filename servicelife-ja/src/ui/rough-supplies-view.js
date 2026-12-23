import {el,button,icon,select} from './elements.js';
import {routeHash} from '../core/router.js';
import {searchBox} from './rough-search.js';
import {sw,asList} from './rough-switch.js';
import {countCards} from './rough-cards.js';
import {countBox} from './rough-count.js';
import {listPager} from './rough-pager.js';
import {openBeside} from './rough-beside.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {NOW_AT} from './rough-bookings-view.js';
import {soloStaff} from './rough-staff.js';
import {dayCell} from './rough-customers-parts.js';
import {TODAY} from './rough-assets.js';
import {supplies,KINDS,places,placeName,lastCheck,stateOf,goalSet,goalFor,checkDue,byPlace,sameSupply,countSupply,addSupply,supplyAt,carrySupply,changeSupply,dropSupply} from './rough-supplies.js';

// 備品 (2026-12-24 本人): one list, not divided further. The people at the sites put in the number after the work, and the office counts
// before buying and once a month; it answers what to buy and where each thing is. Everyone counts, and changes where tools are (a record of
// the site without money in it); 管理者権限以上 adds, changes and deletes.
const MAX=9999;
const pad=n=>String(n).padStart(2,'0');
const nowAt=()=>{const d=new Date(NOW_AT);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
// The year only when it is not this one.
const dayShort=at=>dayCell(at,at.slice(0,4)!==TODAY.slice(0,4));
const called=s=>s.name+(placeName(s)?'（'+placeName(s)+'）':'');
const LOW={low:['is-over','不足'],ok:['is-ok','不足なし']};
const OLD='1か月以上、未確認';

function countDialog(s,me,anchor){
 const box=countBox(s.count,'現在の数',{empty:'',unit:'',max:MAX}),f=field('現在の数',box.node,316),tool=s.kind==='tool',log=el('ul',{class:'rough-sup-log'}),after=el('p',{class:'root-setting-help rough-sup-after',hidden:true});
 const line=x=>el('li',{},el('span',{class:'rough-bk-listwhen'},dayCell(x.at,false),' ',el('span',{class:'rough-bk-num',text:Number(x.at.slice(11,13))}),x.at.slice(13)),clipText(x.who),
  x.moved?el('span',{class:'rough-sup-moved',text:x.moved.join(' → ')}):el('span',{text:x.from===null?'追加 '+x.to:x.from+' → '+x.to}),
  x.carried?el('span',{class:'rough-sup-moved',text:'置き場所を変更 '+x.carried+'：'+x.places.join(' → ')}):null);
 const paint=()=>{log.replaceChildren(...s.log.slice(-10).reverse().map(line));if(carry)carry.disabled=!s.count;};
 // A number typed here and not saved yet is left alone: whoever typed it says what is left there.
 let shown=box.value;
 const carried=n=>{paint();if(box.value===shown){box.value=s.count;shown=box.value;node.dispatchEvent(new Event('rough-settled'));}
  else{after.textContent=n+' の置き場所を変更しました。\nここに残っている数を入れてください。';after.hidden=false;}};
 // At 0 the button that opened the other window cannot take the focus back, and Esc would not reach this one.
 const carry=tool?button('置き場所を変更',()=>carryDialog(s,me,carried).addEventListener('close',()=>{if(carry.disabled)box.input.focus();})):null;let node;paint();
 openBeside(anchor,()=>{node=roughDialog('数を確認',el('div',{class:'rough-form'},
  el('p',{class:'rough-sup-what'},el('b',{text:s.name}),placeName(s)||'置き場所なし'),f,after,
  el('p',{class:'rough-sup-logname',text:'これまでの記録'}),log),
  {saveLabel:'保存',left:carry,tip:'実際に数えた数を入れます。\n数が同じ時も「保存」を押すと、確認した日が今日になります。\n\nいつ・だれが・前と後の数が、記録に残ります。',onSave(){
   f.setError('');if(box.value===''){f.setError('現在の数を入れてください。');box.input.focus();return '入力を確認してください。';}
   const from=s.count,to=Number(box.value);countSupply(s,to,me,nowAt());
   toast(called(s)+(from===to?'の数を確認しました':'の数を '+from+' から '+to+' に変更しました'));}});});
}

// Some of a tool to another place: the screen does the sums on both lines. Everyone may.
function carryDialog(s,me,done){
 const n=countBox(1,'数',{empty:'',unit:'',max:MAX}),to=asList(el('select',{},el('option',{value:''},'選んでください'),places().filter(p=>p.value!==s.place).map(p=>el('option',{value:p.value},p.label))));
 const fn=field('数',n.node,292),fp=field('新しい置き場所',to,292);
 return roughDialog('置き場所を変更',el('div',{class:'rough-form'},el('p',{class:'rough-sup-what'},el('b',{text:s.name}),el('span',{text:'現在の場所：'+(placeName(s)||'置き場所なし')}),el('br'),el('span',{text:'現在の数：'+s.count})),el('div',{class:'root-setting-row'},fn,fp)),
  {width:600,quietOnTop:true,saveLabel:'変更',tip:'現在の場所の数から引き、新しい置き場所の数に足します。\n\nいつ・だれが・いくつ変更したかが、両方の記録に残ります。\n確認した日は変わりません。',onSave(){
   const v=Number(n.value),there=supplyAt(s.name,to.value),bad=[[!v,fn,n.input,'1以上の数を入れてください。'],[v>s.count,fn,n.input,'現在の数（'+s.count+'）までの数を入れてください。'],
    [!to.value,fp,to,'新しい置き場所を選んでください。'],[there&&there.kind!==s.kind,fp,to,'この置き場所に、同じ品名の消耗品があります。']].filter(([b])=>b);
   [fn,fp].forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return '入力を確認してください。';}
   const line=carrySupply(s,to.value,v,me,nowAt());done(v);toast(s.name+' '+v+' の置き場所を、'+(placeName(s)||'置き場所なし')+'から '+placeName(line)+'に変更しました');}});
}

function supplyDialog(s,me){
 const name=el('input',{type:'text',maxlength:'40',placeholder:'例：養生テープ'});name.value=s?.name||'';
 const kind=sw(el('select',{'aria-label':'種類'},Object.entries(KINDS).map(([k,t])=>el('option',{value:k},t))));kind.value=s?.kind||'use';
 const known=!s||placeName(s),place=asList(el('select',{},known?null:el('option',{value:''},'選んでください'),places().map(p=>el('option',{value:p.value},p.label))));place.value=s?known?s.place:'':'office';
 const count=countBox('','現在の数',{empty:'',unit:'',max:MAX}),min=countBox('','目標の数',{unit:'',max:MAX});
 const how=sw(el('select',{},el('option',{value:'set'},'設定と同じ'),el('option',{value:'own'},'個別に決める')));how.value=s&&s.own!==undefined?'own':'set';if(s?.own!=null)min.value=s.own;
 const fn=field('品名',name,600),fp=field('置き場所',place,292,null,'事務所か、登録済みの車両から選びます。\n同じ物が2か所にある時は、置き場所ごとに1つずつ追加します。'),fc=field('現在の数',count.node,292);
 const fk=field('種類',kind,292,null,'・消耗品：使うと減る物です。例：軍手、養生テープ\n・道具：使った後に戻ってくる物です。例：台車、毛布');
 const fh=field('目標の決め方',how,292,null,'・設定と同じ：設定の「備品の目標の数」で決めた数を使います。\n・個別に決める：この置き場所だけの数を決めます。設定を変えても、この数は残ります。\n\n道具には、目標の数を付けません。'),
  fm=field('目標の数',min.node,292,null,'現在の数がこれより少なくなると、「不足」と出ます。\n空のままだと、目標なしになります。');
 // 設定と同じ shows the number of the setting for the name and the place chosen above.
 const sync=()=>{const tool=kind.value==='tool';how.disabled=tool;min.input.disabled=tool||how.value==='set';if(tool)min.value='';else if(how.value==='set')min.value=goalSet(name.value.trim(),place.value)??'';};
 for(const x of [kind,how,place])x.addEventListener('change',sync);name.addEventListener('input',sync);sync();
 const goals=el('div',{class:'root-setting-row'},fh,fm);
 roughDialog(s?'備品を編集':'備品を追加',el('div',{class:'rough-form'},fn,el('div',{class:'root-setting-row'},fk,fp),goals,s?null:fc),
  {width:600,saveLabel:s?'保存':'追加',tip:s?'現在の数は、一覧の「数を確認」で直します。':'',onSave(){
  const v=name.value.trim(),bad=[[!v,fn,name,'品名を入れてください。'],[!place.value,fp,place,'置き場所を選んでください。'],
   [v&&place.value&&sameSupply(v,place.value,s),fn,name,'同じ置き場所に、同じ品名の備品があります。'],[!s&&count.value==='',fc,count.input,'現在の数を入れてください。']].filter(([b])=>b);
  [fn,fp,fc].forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return '入力を確認してください。';}
  const next={name:v,kind:kind.value,place:place.value,own:kind.value==='tool'||how.value==='set'?undefined:Number(min.value)||null};
  if(s)changeSupply(s,next,me,nowAt());else addSupply(next,Number(count.value),me,nowAt());toast(s?'備品を保存しました':'備品を追加しました');}});
}

export function roughSuppliesView(me='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-supplies is-cards'}),tbody=el('tbody'),sum=el('div',{class:'dashboard-kpis'}),placeSlot=el('span');
 const view={q:'',place:'',kind:'',show:query.get('show')==='low'?'low':''};
 const set=(k,v)=>{view[k]=v;pager.first();paint();},pager=listPager('sukimakun-preview-supplies-size',()=>paint());
 const search=el('input',{type:'search',placeholder:'品名・置き場所で検索','aria-label':'備品を検索'});search.addEventListener('input',()=>set('q',search.value.trim().toLowerCase()));
 const PICK={low:s=>stateOf(s)==='low',ok:s=>stateOf(s)==='ok',old:checkDue};
 const row=s=>{const state=LOW[stateOf(s)],check=lastCheck(s),count=e=>countDialog(s,me,e.currentTarget.closest('tr').querySelector('.rough-sup-check'));
  return el('tr',{onclick:e=>{if(!e.target.closest('button,a'))count(e);}},
   el('td',{},clipText(s.name)),el('td',{text:KINDS[s.kind]}),el('td',{},placeName(s)?clipText(placeName(s)):el('span',{class:'rough-exp-state is-fix'},el('i',{'aria-hidden':'true'}),'置き場所なし')),
   el('td',{class:'is-num is-now',text:s.count}),el('td',{class:'is-num',text:goalFor(s)??'—'}),el('td',{},state?el('span',{class:'rough-due '+state[0]},el('i',{'aria-hidden':'true'}),state[1]):'—'),
   el('td',{class:'is-date'},check?dayShort(check.at):'—'),el('td',{},check?clipText(check.who):'—'),
   el('td',{class:'is-act'},el('div',{class:'rough-actions'},button('数を確認',count,{class:'rough-link-text rough-sup-check','aria-label':called(s)+'の数を確認'}),
    admin?button(icon('edit'),()=>supplyDialog(s,me),{class:'rough-icon-button','aria-label':'備品を編集',title:'備品を編集'}):null,
    admin?button(icon('trash'),async()=>{if(!await askDelete(called(s),'これまでの数の記録も消えます。',null,'備品'))return;dropSupply(s);toast('備品を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'備品を削除',title:'備品を削除'}):null)));};
 function paint(){
  placeSlot.replaceChildren(select('置き場所',[{value:'',label:'すべての置き場所'},...places()],view.place,v=>set('place',v)));
  // The cards count what the search and the two lists leave, so 不足 of one vehicle is read by choosing the vehicle.
  const found=supplies.list.filter(s=>(!view.place||s.place===view.place)&&(!view.kind||s.kind===view.kind)&&(!view.q||(s.name+' '+placeName(s)).toLowerCase().includes(view.q)));
  countCards(sum,[['low','不足','is-over'],['ok','不足なし','is-ok'],['old',OLD,'is-soon']].map(([k,label,cls])=>{const n=found.filter(PICK[k]).length;
   return {label,value:n+'件',mark:'rough-due '+cls,hot:k==='low'&&n>0,on:view.show===k,press:()=>set('show',view.show===k?'':k)};}));
  // What to buy first, then by place.
  const shown=found.filter(s=>!view.show||PICK[view.show](s)).sort((a,b)=>(stateOf(b)==='low')-(stateOf(a)==='low')||byPlace(a,b));
  tbody.replaceChildren(...pager.cut(shown).map(row));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:9,class:'empty',text:'この条件の備品はありません。'})));
 }
 const COLS=[['品名',''],['種類','c-kind'],['置き場所','c-place'],['現在の数','c-now is-num'],['目標の数','c-min is-num'],['在庫の状態','c-state'],['確認した日','c-day'],['確認した人','c-who'],['','c-act']];
 node.append(el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),placeSlot,select('種類',[{value:'',label:'すべての種類'},...Object.entries(KINDS).map(([value,label])=>({value,label}))],'',v=>set('kind',v)),
  role==='company_admin'?el('a',{class:'rough-link-text rough-sup-goalset',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'supplies'})),text:'目標の数を設定'}):null),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sup-table'+(admin?' is-admin':'')},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),pager.node);
 paint();
 const EVENTS=['rough-supplies','rough-assets'];EVENTS.forEach(e=>addEventListener(e,paint));
 return {title:'備品',titleIcon:'boxes',node,refresh:paint,...(admin?{add:()=>supplyDialog(null,me),addLabel:'備品を追加'}:{}),mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,paint));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

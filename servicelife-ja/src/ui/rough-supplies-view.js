import {headInfo} from './rough-head.js';
import {el,select,button} from './elements.js';
import {searchBox} from './rough-search.js';
import {sw,asList} from './rough-switch.js';
import {countCards} from './rough-cards.js';
import {countBox} from './rough-count.js';
import {listPager} from './rough-pager.js';
import {openBeside} from './rough-beside.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup} from './rough-settings-view.js';
import {NOW_AT} from './rough-bookings-view.js';
import {soloStaff} from './rough-staff.js';
import {rowPress,TAKE} from './rough-pick-text.js';
import {MORE_HEAD,moreCell,recentCell} from './rough-due-parts.js';
import {supplyCsvButton} from './rough-assets-csv.js';
import {supplies,KINDS,places,placeName,NO_PLACE,suppliedAt,lastCheck,stateOf,goalSet,goalFor,checkDue,byPlace,knownName,sameThing,respell,sameSupply,countSupply,addSupply,supplyAt,carrySupply,changeSupply,joinSupply,dropSupply} from './rough-supplies.js';

// 備品 (2026-12-24 本人): one list, not divided further. The people at the sites put in the number after the work, and the office counts
// before buying and once a month; it answers what to buy and where each thing is. Everyone counts, and changes where tools are (a record of
// the site without money in it); 管理者権限以上 adds, changes and deletes.
const MAX=9999,NONE='none';
const pad=n=>String(n).padStart(2,'0');
const nowAt=()=>{const d=new Date(NOW_AT);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
const LOW={low:['is-over','不足'],ok:['is-ok','不足なし']};
const OLD='1か月以上、数えていない';

function countDialog(s,me,anchor){
 const box=countBox(s.count,'ストック数',{empty:'',unit:'',max:MAX}),f=field('ストック数',box.node,316),tool=s.kind==='tool',log=el('ul',{class:'rough-sup-log'}),after=el('p',{class:'root-setting-help rough-sup-after',hidden:true});
 const line=x=>el('li',{},el('span',{class:'rough-bk-listwhen'},recentCell(x.at),el('span',{class:'rough-bk-num',text:Number(x.at.slice(11,13))}),x.at.slice(13)),clipText(x.who),
  x.moved?el('span',{class:'rough-sup-moved',text:x.moved.join(' → ')}):el('span',{text:x.from===null?'追加 '+x.to:x.from+' → '+x.to}),
  x.carried?el('span',{class:'rough-sup-moved',text:'保管場所を変更 '+x.carried+'：'+x.places.join(' → ')}):null);
 const paint=()=>{log.replaceChildren(...s.log.slice(-10).reverse().map(line));if(carry)carry.disabled=!s.count;};
 // A number typed here and not saved yet is left alone: whoever typed it says what is left there.
 let shown=box.value;
 const carried=n=>{paint();if(box.value===shown){box.value=s.count;shown=box.value;node.dispatchEvent(new Event('rough-settled'));}
  else{after.textContent=n+' の保管場所を変更しました。\nここに残っている数を入れてください。';after.hidden=false;}};
 // At 0 the button that opened the other window cannot take the focus back, and Esc would not reach this one.
 const carry=tool?button('保管場所を変更',()=>carryDialog(s,me,carried).addEventListener('close',()=>{if(carry.disabled)box.input.focus();})):null;let node;paint();
 openBeside(anchor,()=>{node=roughDialog('数を確認',el('div',{class:'rough-form'},
  el('p',{class:'rough-sup-what'},el('b',{text:s.name}),placeName(s)||NO_PLACE),f,after,
  el('p',{class:'rough-sup-logname',text:'これまでの記録'}),log),
  {saveLabel:'保存',left:carry,tip:()=>'今は、ストック数が'+s.count+'になっています。\n\n① 実際に数えた数を入れます。\n② 「保存」を押します。\n\n一覧のストック数が変わり、確認日が今日になります。\n数が同じ時も、確認日のために「保存」を押します。',onSave(){
   f.setError('');if(box.value===''){f.setError('ストック数を入れてください。');box.input.focus();return '入力を確認してください。';}
   const from=s.count,to=Number(box.value);countSupply(s,to,me,nowAt());
   toast(suppliedAt(s)+(from===to?'の数を確認しました':'の数を '+from+' から '+to+' に変更しました'));}});});
}

// Some of a tool to another place: the screen does the sums on both lines. Everyone may.
function carryDialog(s,me,done){
 const n=countBox(1,'数',{empty:'',unit:'',max:MAX}),to=asList(el('select',{},el('option',{value:''},'選んでください'),places().filter(p=>p.value!==s.place).map(p=>el('option',{value:p.value},p.label))));
 const fn=field('数',n.node,292),fp=field('新しい保管場所',to,292);
 return roughDialog('保管場所を変更',el('div',{class:'rough-form'},el('p',{class:'rough-sup-what'},el('b',{text:s.name}),el('span',{text:'現在の保管場所：'+(placeName(s)||NO_PLACE)}),el('br'),el('span',{text:'ストック数：'+s.count})),el('div',{class:'root-setting-row'},fn,fp)),
  {width:600,quietOnTop:true,saveLabel:'変更',tip:'今は、'+(placeName(s)||NO_PLACE)+'のストック数が'+s.count+'です。\n\n① 「数」に、保管場所を変える数を入れます。\n② 「新しい保管場所」を選びます。\n③ 「変更」を押します。\n\n今の保管場所の数が減り、新しい保管場所の数が増えます。\n両方の記録に残り、確認日は変わりません。',onSave(){
   const v=Number(n.value),there=supplyAt(s.name,to.value),bad=[[!v,fn,n.input,'1以上の数を入れてください。'],[v>s.count,fn,n.input,'ストック数（'+s.count+'）までの数を入れてください。'],
    [!to.value,fp,to,'新しい保管場所を選んでください。'],[there&&there.kind!==s.kind,fp,to,'この保管場所に、同じ項目名の消耗品があります。']].filter(([b])=>b);
   [fn,fp].forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return '入力を確認してください。';}
   const line=carrySupply(s,to.value,v,me,nowAt());done(v);toast(s.name+' '+v+' の保管場所を'+(placeName(s)?'、'+placeName(s)+'から':'')+placeName(line)+'に変更しました');}});
}

function supplyDialog(s,me){
 const name=el('input',{type:'text',maxlength:'40',placeholder:'例：養生テープ'});name.value=s?.name||'';
 const kind=sw(el('select',{'aria-label':'種類'},Object.entries(KINDS).map(([k,t])=>el('option',{value:k},t))));kind.value=s?.kind||'use';
 const known=!s||placeName(s),place=asList(el('select',{},known?null:el('option',{value:''},'選んでください'),places().map(p=>el('option',{value:p.value},p.label))));place.value=s?known?s.place:'':'office';
 const count=countBox(s?s.count:'','ストック数',{empty:'',unit:'',max:MAX}),min=countBox('','目標数',{unit:'',max:MAX});
 const how=sw(el('select',{},el('option',{value:'set'},'設定と同じ'),el('option',{value:'own'},'個別に決める')));how.value=s&&s.own!==undefined?'own':'set';if(s?.own!=null)min.value=s.own;
 const fn=field('項目名',name,292),fp=field('保管場所',place,292,null,s?'同じ項目名がある保管場所に変えると、1行にまとめるかを確かめます。\nまとめた時の目標数は、変えた先の保管場所の物になります。':''),fc=field('ストック数',count.node,292,null,s?'一覧の「…」の「数を確認」で直します。':'');if(s)count.input.disabled=true;
 const fk=field('種類',kind,292,null,'・消耗品：軍手や養生テープのように、使うと減る物\n・道具：台車や毛布のように、使った後に戻ってくる物\n\n道具には、目標数を付けません。');
 const fh=field('目標の決め方',how,292,null,'・設定と同じ：設定の「備品の目標数」で決めた数\n・個別に決める：この保管場所だけの数\n\n個別に決めた数は、設定を変えても残ります。'),
  fm=field('目標数',min.node,292,null,'空のままだと、目標なしになります。');
 // 設定と同じ shows the number of the setting for the name and the place chosen above.
 // Its own name written in another way stays as typed; key: the name it has in the list now.
 const typed=()=>name.value.trim(),own=()=>!!s&&!!typed()&&sameThing(typed(),s.name),key=()=>own()?s.name:knownName(typed(),s);
 const sync=()=>{const tool=kind.value==='tool';how.disabled=tool;min.input.disabled=tool||how.value==='set';if(tool)min.value='';else if(how.value==='set')min.value=goalSet(key(),place.value)??'';};
 for(const x of [kind,how,place])x.addEventListener('change',sync);name.addEventListener('input',sync);sync();
 // Sortly's Add Item: the name, then the number beside the least to keep (https://help.sortly.com/how-to-add-items ).
 const pair=(...x)=>el('div',{class:'root-setting-row'},...x);
 roughDialog(s?'備品を編集':'新規追加',el('div',{class:'rough-form'},pair(fn,fk),pair(fp,fc),pair(fh,fm)),
  {width:600,saveLabel:s?'保存':'追加',tip:s?'今は、'+(placeName(s)||NO_PLACE)+'の'+s.name+'です。\n\n① 項目名・保管場所・目標数の、変える所を直します。\n② 「保存」を押します。\n\n一覧が、直した内容に変わります。\n目標数を変えると、「不足」と「不足なし」も決め直されます。\n\nストック数は、一覧の行を押して「数を確認」で直します。':'今は、まだ一覧にない備品です。\n\n① 項目名・種類・保管場所を決めます。\n② 「ストック数」に、今ある数を入れます。\n③ 「追加」を押します。\n\n一覧に1行増えます。\n同じ物が2か所にある時は、保管場所ごとに1つずつ追加します。',async onSave(){
  // Only the place changed, to one that has the same thing: asked whether to make them one line.
  const v=key(),there=s&&v===s.name&&place.value!==s.place?supplyAt(v,place.value):null,join=there?.kind===kind.value?there:null,bad=[[!v,fn,name,'項目名を入れてください。'],[!place.value,fp,place,'保管場所を選んでください。'],
   [join&&join.count+s.count>MAX,fp,place,'合計が'+MAX+'を超えるため、1行にまとめられません。'],[!join&&v&&place.value&&sameSupply(v,place.value,s),fn,name,'同じ保管場所に、同じ項目名の備品があります。'],[!s&&count.value==='',fc,count.input,'ストック数を入れてください。']].filter(([b])=>b);
  [fn,fp,fc].forEach(f=>f.setError(''));bad.forEach(([,f,,m])=>f.setError(m));if(bad.length){bad[0][2].focus();return '入力を確認してください。';}
  const spell=()=>own()&&typed()!==s.name?respell(s.name,typed()):0;
  if(join){
   if(!await confirmPopup('備品を1行にまとめる',[placeName(join)+'にも、「'+s.name+'」があります。','数を足して、1行にまとめますか？',join.count+'＋'+s.count+'＝'+(join.count+s.count)+'になります。','「'+(placeName(s)||NO_PLACE)+'」の行と、その記録は消えます。'],{}))return false;
   spell();joinSupply(s,join,me,nowAt());toast(suppliedAt(join)+'にまとめました');return;}
  const others=spell(),next={name:own()?typed():v,kind:kind.value,place:place.value,own:kind.value==='tool'||how.value==='set'?undefined:Number(min.value)||null};
  if(s)changeSupply(s,next,me,nowAt());else addSupply(next,Number(count.value),me,nowAt());toast(s?'備品を保存しました'+(others?'。ほかの保管場所の項目名も変わりました。':''):'追加しました');}});
}

const HEAD_TIP='事務所と車両にある備品の数を管理する画面です。\n\n何が、どこに、いくつあるかと、足りない物が分かります。\nふだんは、数えた数を入れて、不足した物を買い足します。\n\n・不足：ストック数が、目標数より少ない物\n・差：ストック数から、目標数を引いた数\n\n不足した物は、鈴とダッシュボードにも出ます。';
// The others count, and change where tools are; the notice of 不足 is not theirs (rough-chores.js).
const OWN_TIP='事務所と車両にある備品の数を見て、数えた数を入れる画面です。\n\n何が、どこに、いくつあるかと、足りない物が分かります。\nふだんは、作業の後に数えた数を入れます。\n\n・不足：ストック数が、目標数より少ない物\n・差：ストック数から、目標数を引いた数\n\n道具の保管場所も変えられます。';
export function roughSuppliesView(me='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin'||soloStaff();
 const node=el('section',{class:'bookings-content rough-tool rough-supplies is-cards'}),tbody=el('tbody'),sum=el('div',{class:'dashboard-kpis'}),placeSlot=el('span');
 const view={q:'',place:'',kind:'',show:query.get('show')==='low'?'low':''};
 const set=(k,v)=>{view[k]=v;pager.first();paint();},pager=listPager('sukimakun-preview-supplies-size',()=>paint());
 const search=el('input',{type:'search',placeholder:'項目名・保管場所で検索','aria-label':'備品を検索'});search.addEventListener('input',()=>set('q',search.value.trim().toLowerCase()));
 const PICK={low:s=>stateOf(s)==='low',ok:s=>stateOf(s)==='ok',old:checkDue};
 // 差: what is short of the goal, as 勤怠管理's 目標・差 writes it.
 const gapOf=s=>{const g=goalFor(s);if(g==null)return ['—',''];const n=s.count-g;return [n>0?'+'+n:n<0?'−'+-n:'±0',n<0?' is-short':''];};
 const row=s=>{const state=LOW[stateOf(s)],check=lastCheck(s),[gap,short]=gapOf(s),count=at=>countDialog(s,me,at.closest('tr').querySelector('.rough-bk-more'));
  const node=el('tr',{...rowPress(()=>count(node))},
   el('td',TAKE,clipText(s.name)),el('td',{text:KINDS[s.kind]}),el('td',{},placeName(s)?clipText(placeName(s)):el('span',{class:'rough-exp-state is-fix'},el('i',{'aria-hidden':'true'}),NO_PLACE)),
   el('td',{class:'is-num',text:goalFor(s)??(s.kind==='tool'?'目標なし':'—')}),el('td',{class:'is-num is-now',text:s.count}),el('td',{class:'is-num c-gap'+short,text:gap}),el('td',{class:'is-center'},state?el('span',{class:'rough-due '+state[0]},el('i',{'aria-hidden':'true'}),state[1]):'—'),
   el('td',{class:'is-date'},check?recentCell(check.at):'—'),el('td',{},check?clipText(check.who):'—'),
   moreCell(suppliedAt(s),[{text:'数を確認',fn:()=>count(node)},...(admin?[{text:'編集',fn:()=>supplyDialog(s,me)},
    {text:'削除',fn:async()=>{if(!await askDelete(suppliedAt(s),'これまでの数の記録も消えます。',null,'備品'))return;dropSupply(s);toast('備品を削除しました');}}]:[])]));return node;};
 function paint(){
  // 保管場所なし stands in the list only while a line has none (its vehicle was deleted).
  const lost=view.place===NONE||supplies.list.some(s=>!placeName(s));
  placeSlot.replaceChildren(select('保管場所',[{value:'',label:'すべての保管場所'},...places(),...(lost?[{value:NONE,label:NO_PLACE}]:[])],view.place,v=>set('place',v)));
  // The cards count what the search and the two lists leave, so 不足 of one vehicle is read by choosing the vehicle.
  const found=supplies.list.filter(s=>(!view.place||(view.place===NONE?!placeName(s):s.place===view.place))&&(!view.kind||s.kind===view.kind)&&(!view.q||(s.name+' '+(placeName(s)||NO_PLACE)).toLowerCase().includes(view.q)));
  countCards(sum,[['low','不足','is-over'],['ok','不足なし','is-ok'],['old',OLD,'is-soon']].map(([k,label,cls])=>{const n=found.filter(PICK[k]).length;
   return {label,value:n+'件',mark:'rough-due '+cls,hot:k==='low'&&n>0,on:view.show===k,press:()=>set('show',view.show===k?'':k)};}));
  // What to buy first, then by place.
  const shown=found.filter(s=>!view.show||PICK[view.show](s)).sort((a,b)=>(stateOf(b)==='low')-(stateOf(a)==='low')||byPlace(a,b));
  tbody.replaceChildren(...pager.cut(shown).map(row));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:10,class:'empty',text:'この条件の備品はありません。'})));
 }
 const COLS=[['項目名',''],['種類','c-kind'],['保管場所','c-place'],['目標数','c-min is-num'],['ストック数','c-now is-num'],['差','c-gap is-num'],['状態','c-state is-center'],['確認日','c-day'],['確認者','c-who'],MORE_HEAD];
 node.append(el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),placeSlot,select('種類',[{value:'',label:'すべての種類'},...Object.entries(KINDS).map(([value,label])=>({value,label}))],'',v=>set('kind',v))),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sup-table'+(admin?' is-admin':'')},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),pager.node);
 paint();
 const EVENTS=['rough-supplies','rough-assets'];EVENTS.forEach(e=>addEventListener(e,paint));
 return {headTip:headInfo(admin?HEAD_TIP:OWN_TIP,'備品の説明'),title:'備品',titleIcon:'boxes',node,refresh:paint,...(admin?{headerCsv:supplyCsvButton(me),add:()=>supplyDialog(null,me),addLabel:'新規追加'}:{}),mount(){},dispose(){EVENTS.forEach(e=>removeEventListener(e,paint));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

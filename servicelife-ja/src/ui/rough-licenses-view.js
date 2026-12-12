import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,dueState,licenceAlerts,licenceNames,files,licenceProblems,saveLicence} from './rough-assets.js';
import {STAFF,soloStaff,people} from './rough-staff.js';
import {documentLink} from '../core/local-files.js';
import {routeHash} from '../core/router.js';

// Rough of 資格・許可証: each person's licences and certificates with their expiry, the reminders
// (6・3・1 months before) and the readiness for 資格による割り当て (設定), which 予約一覧 uses to mark
// people without a valid licence. 管理者権限以上 sees and changes everyone's; others see and update their own.
const dayText=s=>{if(!s)return '—';const d=new Date(s+'T12:00');return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();};
const dueNode=due=>{const s=dueState(due);return el('span',{class:'rough-due '+s.cls},el('i',{'aria-hidden':'true'}),s.label);};
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};

function licenceDialog(l,me,admin,redraw){
 const names=licenceNames();
 const who=el('select',{},people(me).map(p=>el('option',{value:p},p)));who.value=l?.who||(admin?people(me)[0]:me);if(!admin)who.disabled=true;
 const name=el('select',{},el('option',{value:''},'選んでください'),names.map(n=>el('option',{value:n},n)),el('option',{value:'other'},'自分で入力'));name.value=l?(names.includes(l.name)?l.name:'other'):'';
 const other=input(l&&!names.includes(l.name)?l.name:'',{placeholder:'例：フォークリフトの免許'}),number=input(l?.number),due=input(l?.due,{type:'date'});
 const file=el('input',{type:'file',accept:'application/pdf,image/jpeg,image/png'}),had=l&&files.get(l.id);
 const fw=field('スタッフ',who,292),fn=field('資格・免許',name,292),fo=field('名前',other,292),fd=field('期限',due,292,null,'期限のない資格は空のままにします。\n期限の6か月前・3か月前・1か月前に、本人と管理者のダッシュボードに出ます。');
 const sync=()=>{fo.hidden=name.value!=='other';};name.addEventListener('change',sync);sync();
 roughDialog(l?'資格・免許を更新':'資格・免許を登録',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fw,fn),fo,el('div',{class:'root-setting-row'},field('番号',number,292),fd),
  field('証書（PDF・JPEG・PNG）',el('div',{},file,el('small',{class:'root-setting-help',text:had?'添付済み：'+had.name+'（選び直すと差し替えます）':l?.file?'添付済み：'+l.file+'（見本のため中身はありません）':''})),600)),{width:600,saveLabel:'保存',
  tip:'更新した時は、新しい期限と証書に入れ替えます。\n画面に登録しただけで、資格が有効と確かめたことにはなりません。',onSave(){
  [fn,fo].forEach(f=>f.setError(''));
  const label=name.value==='other'?other.value.trim():name.value;
  if(!name.value){fn.setError('資格・免許を選んでください。');name.focus();return '入力を確認してください。';}
  if(!label){fo.setError('名前を入れてください。');other.focus();return '入力を確認してください。';}
  const next={who:who.value,name:label,number:number.value.trim(),due:due.value};
  const bad=licenceProblems(next);if(bad.length){(bad[0][0]==='due'?fd:fn).setError(bad[0][1]);return '入力を確認してください。';}
  saveLicence(l,next,file.files[0]||null);redraw();toast('資格・免許を保存しました');}});
}

// ?id=: that licence's row is shown marked (the link スキマくんAI gives after saving, for the person to see it).
export function roughLicensesView(me='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin'||soloStaff();
 const focus=assets.licences.find(l=>l.id===query.get('id'))||null;
 const node=el('section',{class:'bookings-content rough-tool rough-licenses'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),notice=el('ul',{class:'rough-veh-alerts'}),ready=el('div');
 const view={who:admin&&focus?focus.who:'',due:'',q:''};
 const search=el('input',{type:'search',placeholder:'資格・免許・番号で検索','aria-label':'資格を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const filters=el('div',{class:'filters rough-exp-filters',role:'search'},search,
  admin&&!soloStaff()?select('スタッフ',[{value:'',label:'すべてのスタッフ'},...STAFF.map(s=>({value:s.name,label:s.name}))],view.who,v=>{view.who=v;paint();}):null,
  select('期限の状態',[{value:'',label:'すべての期限'},{value:'over',label:'期限切れ'},{value:'soon',label:'3か月以内'},{value:'ok',label:'それ以外'}],'',v=>{view.due=v;paint();}));
 function paint(){
  const alerts=licenceAlerts(admin?null:me);
  notice.replaceChildren(...alerts.map(a=>el('li',{class:a.late?'is-late':''},'！ ',button(a.text,()=>licenceDialog(a.l,me,admin,paint),{class:'rough-link-text'}))));notice.hidden=!alerts.length;
  const shown=assets.licences.filter(l=>(admin?people(me).includes(l.who):l.who===me)&&(!view.who||l.who===view.who)&&(!view.q||[l.name,l.number].join(' ').toLowerCase().includes(view.q))&&
   (!view.due||(k=>view.due==='over'?k==='over':view.due==='soon'?['m1','m3'].includes(k):!['over','m1','m3'].includes(k))(dueState(l.due).key))).sort((a,b)=>a.who.localeCompare(b.who)||(a.due||'9').localeCompare(b.due||'9'));
  tbody.replaceChildren(...shown.map(l=>{const f=files.get(l.id);return el('tr',l===focus?{class:'is-focus',style:'background:#f1f8e9'}:{},el('td',{},clipText(l.who)),el('td',{},clipText(l.name)),el('td',{text:l.number||'—'}),el('td',{text:dayText(l.due)}),el('td',{},dueNode(l.due)),
   el('td',{},f?documentLink(el('a',{target:'_blank',rel:'noopener',text:'証書を開く'}),f.url):el('span',{class:'rough-bk-none',text:l.file?'見本':'—'})),
   el('td',{},el('div',{class:'rough-actions'},button(icon('edit'),()=>licenceDialog(l,me,admin,paint),{class:'rough-icon-button','aria-label':'資格・免許を更新',title:'資格・免許を更新'}),
    admin?button(icon('trash'),async()=>{if(!await askDelete(l.who+'：'+l.name))return;assets.licences=assets.licences.filter(x=>x!==l);keepAssets();paint();toast('資格・免許を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'資格・免許を削除',title:'資格・免許を削除'}):null)));}));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:7,class:'empty',text:'この条件の資格・免許はありません。'})));
  count.textContent='全'+shown.length+'件';
  // 準備状況: for each rule of 資格による割り当て, who can be assigned today.
  const today='2026-12-07',field_=STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>people(me).includes(n));
  ready.replaceChildren(!admin?'':el('article',{class:'dashboard-card rough-lic-ready rough-subsection'},el('div',{class:'rough-sub-inline'},el('h3',{text:'資格による割り当ての準備状況'}),el('a',{class:'rough-side',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'qualifications'}))},icon('cog'),' 条件を設定で変える')),
   el('table',{class:'booking-table rough-subtable'},el('thead',{},el('tr',{},['サービス','必要な資格','割り当てられる人','足りない人'].map(t=>el('th',{scope:'col',text:t})))),
    el('tbody',{},assets.rules.map(r=>{const ok=field_.filter(n=>assets.licences.some(l=>l.who===n&&l.name===r.licence&&(!l.due||l.due>=today)));
     return el('tr',{},el('td',{},clipText(r.service)),el('td',{},clipText(r.licence)),el('td',{},clipText(ok.join('・')||'—')),el('td',{},clipText(field_.filter(n=>!ok.includes(n)).join('・')||'—')));})))));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：資格・許可証'})),notice,filters,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-lic-table'},el('thead',{},el('tr',{},['スタッフ','資格・免許','番号','期限','期限の状態','証書',''].map(t=>el('th',{scope:'col',text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count),ready);
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'資格・許可証',titleIcon:'id-card',node,add:()=>licenceDialog(null,me,admin,paint),addLabel:'資格・免許を登録',mount(){node.querySelector('tr.is-focus')?.scrollIntoView({block:'center'});},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

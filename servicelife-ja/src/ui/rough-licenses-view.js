import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,dueState,licenceNames,files,licenceProblems,saveLicence} from './rough-assets.js';
import {STAFF,soloStaff,people} from './rough-staff.js';
import {documentLink} from '../core/local-files.js';
import {routeHash} from '../core/router.js';
import {docLightbox} from './rough-bookings-view.js';
import {dayText,dueNode,DUE_CHOICES,dueIn,dueOrder,dueSum,art} from './rough-due-parts.js';

// Rough of 資格・許可証: each person's licences and certificates with their expiry, the reminders
// (6・3・1 months before) and the readiness for 資格による割り当て (設定), which 予約一覧 uses to mark
// people without a valid licence. 管理者権限以上 sees and changes everyone's; others see and update their own.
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
  field('証書（PDF・JPEG・PNG）',el('div',{},file,el('small',{class:'root-setting-help',text:had?'添付済み：'+had.name+'（選び直すと差し替えます）':l?.file?'添付済み：'+l.file+'（見本のため中身はありません）':''})),600)),{width:600,saveLabel:l?'保存':'登録',
  tip:'更新した時は、新しい期限と証書に入れ替えます。\n画面に登録しただけで、資格が有効と確かめたことにはなりません。',onSave(){
  [fn,fo].forEach(f=>f.setError(''));
  const label=name.value==='other'?other.value.trim():name.value;
  if(!name.value){fn.setError('資格・免許を選んでください。');name.focus();return '入力を確認してください。';}
  if(!label){fo.setError('名前を入れてください。');other.focus();return '入力を確認してください。';}
  const next={who:who.value,name:label,number:number.value.trim(),due:due.value};
  const bad=licenceProblems(next);if(bad.length){(bad[0][0]==='due'?fd:fn).setError(bad[0][1]);return '入力を確認してください。';}
  saveLicence(l,next,file.files[0]||null);redraw();toast(l?'資格・免許を保存しました':'資格・免許を登録しました');}});
}

// The certificate, opened in the same PDF viewer as 予約一覧's papers. A file chosen in this tab opens as it is; the
// sample's certificates have no file, so a plain A4 page stands in for them.
const samplePage=l=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4'},el('h1',{class:'rough-doc-title-big',text:'証書'}),
 el('div',{class:'rough-docs-sample'},el('p',{text:l.who+'：'+l.name}),el('p',{text:'番号：'+(l.number||'—')}),el('p',{text:'期限：'+dayText(l.due)}),
  el('p',{text:'見本の証書です。本番では、登録したPDF・写真がそのまま開きます。'})));
function copyCell(l){const f=files.get(l.id),name=l.file||l.name+'.pdf';
 if(f)return documentLink(el('a',{target:'_blank',rel:'noopener',class:'rough-docs-copy','aria-label':'証書を開く',title:f.name},art('doc-pdf',24)),f.url);
 return l.file?button(art('doc-pdf',24),()=>docLightbox(samplePage(l),name),{class:'rough-docs-copy','aria-label':'証書を開く',title:name}):el('span',{class:'rough-bk-none',text:'—'});}

// The tab スタッフの資格 of 資格・車両・書類 (rough-due-view.js), in the shape of 会社の書類: the due date on the left,
// soonest first, the counts of 期限切れ・3か月以内 over the table, the state before the buttons.
// ?id=: that licence's row is shown marked (the link スキマくんAI gives after saving, for the person to see it).
export function roughLicensesView(me='',role='company_admin',query=new URLSearchParams()){
 const admin=role==='company_admin'||soloStaff();
 const focus=assets.licences.find(l=>l.id===query.get('id'))||null;
 const node=el('section',{class:'bookings-content rough-tool rough-licenses is-cards'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),sum=el('div',{class:'dashboard-kpis rough-docs-sum'}),ready=el('div');
 const view={who:admin&&focus?focus.who:'',due:'',q:''};
 const search=el('input',{type:'search',placeholder:'スタッフ・資格・番号で検索','aria-label':'資格を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const dueSel=el('span');
 const setDue=v=>{view.due=v;paint();};
 const filters=el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),
  admin&&!soloStaff()?select('スタッフ',[{value:'',label:'すべてのスタッフ'},...STAFF.map(s=>({value:s.name,label:s.name}))],view.who,v=>{view.who=v;paint();}):null,dueSel);
 function paint(){
  const mine=assets.licences.filter(l=>admin?people(me).includes(l.who):l.who===me);
  dueSum(sum,mine.map(l=>l.due),view.due,setDue);
  dueSel.replaceChildren(select('期限の状態',DUE_CHOICES,view.due,setDue));
  const shown=mine.filter(l=>(!view.who||l.who===view.who)&&(!view.q||[l.who,l.name,l.number].join(' ').toLowerCase().includes(view.q))&&dueIn(dueState(l.due).key,view.due))
   .sort((a,b)=>dueOrder(a.due).localeCompare(dueOrder(b.due))||a.who.localeCompare(b.who));
  tbody.replaceChildren(...shown.map(l=>el('tr',{class:l===focus?'is-focus':'',onclick:e=>{if(!e.target.closest('button,a'))licenceDialog(l,me,admin,paint);}},
   el('td',{class:'is-date',text:dayText(l.due)}),el('td',{},clipText(l.who)),el('td',{},clipText(l.name)),el('td',{},clipText(l.number||'—')),
   el('td',{class:'is-copy'},el('span',{class:'rough-docs-copies'},copyCell(l))),el('td',{},dueNode(l.due)),
   el('td',{class:'is-act'},el('div',{class:'rough-actions'},button(icon('edit'),()=>licenceDialog(l,me,admin,paint),{class:'rough-icon-button','aria-label':'資格・免許を更新',title:'資格・免許を更新'}),
    admin?button(icon('trash'),async()=>{if(!await askDelete(l.who+'：'+l.name,'',null,'資格・免許'))return;assets.licences=assets.licences.filter(x=>x!==l);keepAssets();paint();toast('資格・免許を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'資格・免許を削除',title:'資格・免許を削除'}):null)))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:7,class:'empty',text:'この条件の資格・免許はありません。'})));
  count.textContent='全'+shown.length+'件';
  // 準備状況: for each rule of 資格による割り当て, who can be assigned today.
  const today='2026-12-07',staff_=STAFF.map(s=>s.name).filter(n=>people(me).includes(n));
  ready.replaceChildren(!admin?'':el('article',{class:'dashboard-card rough-lic-ready rough-subsection'},el('div',{class:'rough-sub-inline'},el('h3',{text:'サービスごとの、割り当てられるスタッフ'}),el('a',{class:'rough-side',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'qualifications'}))},icon('cog'),' 必要な資格を変える')),
   el('table',{class:'booking-table rough-subtable'},el('thead',{},el('tr',{},['サービス','必要な資格','割り当てられる人','資格がない人'].map(t=>el('th',{scope:'col',text:t})))),
    el('tbody',{},assets.rules.map(r=>{const ok=staff_.filter(n=>assets.licences.some(l=>l.who===n&&l.name===r.licence&&(!l.due||l.due>=today)));
     return el('tr',{},el('td',{},clipText(r.service)),el('td',{},clipText(r.licence)),el('td',{},clipText(ok.join('・')||'—')),el('td',{},clipText(staff_.filter(n=>!ok.includes(n)).join('・')||'—')));})))));
 }
 const COLS=[['期限','c-due'],['スタッフ','c-who'],['資格・免許',''],['番号','c-no'],['証書','c-copy'],['期限の状態','c-state'],['','c-act']];
 node.append(filters,sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-due-table rough-lic-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count),ready);
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'資格・許可証',titleIcon:'id-card',node,add:()=>licenceDialog(null,me,admin,paint),addLabel:'資格・免許を登録',mount(){node.querySelector('tr.is-focus')?.scrollIntoView({block:'center'});},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

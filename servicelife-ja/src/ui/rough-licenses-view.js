import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {fileBox,isPhotoName} from './rough-files.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup} from './rough-settings-view.js';
import {assets,keepAssets,dueState,licenceNames,files,licenceProblems,saveLicence,sameLicence,SAME_LICENCE,licenceOf,plain,photoToPdf,canEditLicence} from './rough-assets.js';
import {STAFF,soloStaff,people} from './rough-staff.js';
import {routeHash} from '../core/router.js';
import {openViewer,photoPage,pdfPage,samplePdf} from './rough-viewer.js';
import {dayText,dateCell,dueNode,DUE_CHOICES,dueIn,dueOrder,dueSum,pdfButton,MORE_HEAD,moreCell,NO_DUE} from './rough-due-parts.js';
import {rowPress,TAKE} from './rough-pick-text.js';
import {licenceCsvButton} from './rough-assets-csv.js';

// Rough of 資格・許可証: each person's licences and certificates with their expiry, the reminders
// (3 and 1 months before, and once past) and the readiness for 資格による割り当て (設定), which 予約一覧 uses to mark
// people without a valid licence. 管理者権限以上 sees and changes everyone's; others see and update their own.
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};

// renew: opened by 「資格・免許を更新」 beside the certificate; from the row it is 編集. The fields are the same.
function licenceDialog(l,me,admin,redraw,{renew=false}={}){
 const title=!l?'新規登録':renew?'資格・免許を更新':'資格・免許を編集';
 const names=licenceNames();
 const who=el('select',{},people(me).map(p=>el('option',{value:p},p)));who.value=l?.who||(admin?people(me)[0]:me);if(!admin)who.disabled=true;
 const name=el('select',{},el('option',{value:''},'選んでください'),names.map(n=>el('option',{value:n},n)),el('option',{value:'other'},'自分で入力'));name.value=l?(names.includes(l.name)?l.name:'other'):'';
 const other=input(l&&!names.includes(l.name)?l.name:'',{placeholder:'例：フォークリフトの免許'}),number=input(l?.number),due=input(l?.due,{type:'date'});
 const file=el('input',{type:'file',accept:'application/pdf,image/jpeg,image/png'}),had=l&&files.get(l.id);
 const fw=field('スタッフ',who,292),fn=field('資格・免許',name,292),fo=field('資格・免許の名前',other,600),fd=field('期限',due,292,null,'期限のない資格は、空のままにします。');
 const sync=()=>{fo.hidden=name.value!=='other';};name.addEventListener('change',sync);sync();
 roughDialog(title,el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fw,fn),fo,el('div',{class:'root-setting-row'},field('番号',number,292),fd),
  field('写真・PDF',fileBox(file,{had:had?.name||l?.file||''}),600,null,'PDFか写真（JPEG・PNG）を付けます。')),{width:600,saveLabel:l?'保存':'登録',
  tip:l&&!renew?(l.due?'今は、期限が'+dayText(l.due)+'の資格です。':'今は、期限のない資格です。')+'\n\n① 間違っている所や、変わった所を直します。\n② 「保存」を押します。\n\n一覧が、直した内容に変わります。\n期限と写真・PDFを直すと、前の物は残りません。\n期限を直すと、知らせも新しい期限に合わせて出ます。':l?(l.due?'今は、期限が'+dayText(l.due)+'の資格です。':'今は、期限のない資格です。')+'\n\n① 新しい「期限」を入れます。番号が変わった時は、番号も直します。\n② 「写真・PDF」に、新しい物を付けます。\n③ 「保存」を押します。\n\n前の期限と写真・PDFは、新しい物に入れ替わります。\n期限が3か月より先になると、知らせも消えます。':'今は、まだ一覧にない資格です。\n\n① '+(admin?'スタッフと、':'')+'資格・免許を選びます。\n② 番号と期限を入れ、写真・PDFを付けます。\n③ 「登録」を押します。\n\n一覧に1行増え、期限が近づくと、本人と管理者に知らせます。\n\n資格が有効かどうかは、付けた写真・PDFを見て確かめてください。',async onSave(){
  [fn,fo].forEach(f=>f.setError(''));
  const typed=other.value.trim(),label=name.value==='other'?licenceNames(l).find(n=>plain(n)===plain(typed))||typed:name.value;
  if(!name.value){fn.setError('資格・免許を選んでください。');name.focus();return '入力を確認してください。';}
  if(!label){fo.setError('名前を入れてください。');other.focus();return '入力を確認してください。';}
  const next={who:who.value,name:label,number:number.value.trim(),due:due.value};
  const bad=licenceProblems(next);if(bad.length){(bad[0][0]==='due'?fd:fn).setError(bad[0][1]);return '入力を確認してください。';}
  if((!l||l.who!==next.who||l.name!==next.name)&&sameLicence(next,l)){const at=name.value==='other'?fo:fn;at.setError(l?'このスタッフの同じ資格・免許が、もう登録されています。':SAME_LICENCE);(at===fo?other:name).focus();return '入力を確認してください。';}
  if(l?.due&&!next.due&&!await confirmPopup(title,NO_DUE,{go:true}))return false;
  const saved=saveLicence(l,next,file.files[0]||null);redraw(saved);toast(l?'資格・免許を保存しました':'登録しました');}});
}

// The certificate opened in the viewer every screen shares, with whose it is and its due date beside it, as 会社の書類 opens a paper. The
// sample's certificates have no file, so a plain A4 page stands in for them.
const sampleLines=l=>[l.who+'：'+l.name,'番号：'+(l.number||'—'),'期限：'+dayText(l.due)];
const samplePage=l=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4'},el('h1',{class:'rough-doc-title-big',text:'資格・免許'}),el('div',{class:'rough-docs-sample'},sampleLines(l).map(t=>el('p',{text:t}))));
function openLicence(l,me,admin,redraw){
 const f=files.get(l.id);if(f?.wait){f.wait.then(()=>openLicence(l,me,admin,redraw));return;}
 const name=l.file||l.name+'.pdf',photo=!!f?.src;
 const item=f?{name:f.name,type:photo?'写真':'PDF',page:()=>photo?photoPage(f.src):pdfPage(f.name),file:()=>f.file,print:photo}:{name,page:()=>samplePage(l),file:()=>samplePdf('資格・免許',sampleLines(l),photoToPdf)};
 const line=(k,x)=>[el('dt',{text:k}),el('dd',{},x||'—')];
 const v=openViewer([item],{side:()=>el('div',{class:'rough-paper-side'},el('h3',{text:l.name}),el('dl',{class:'rough-paper-dl'},...line('状態',dueNode(l.due)),...line('期限',dayText(l.due)),...line('スタッフ',l.who),...line('番号',l.number)),
  canEditLicence(admin?'company_admin':'',me,l.who)?button('資格・免許を更新',()=>licenceDialog(l,me,admin,()=>{redraw();v.close();openLicence(l,me,admin,redraw);},{renew:true}),{class:'primary'}):null)});
}

// The tab スタッフの資格 of 資格・車両 (rough-due-view.js), in the shape of 会社の書類: the due date on the left,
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
 // The paper itself when there is one; without it, the window where it is put in.
 const show=l=>l.file?openLicence(l,me,admin,paint):licenceDialog(l,me,admin,paint);
 function paint(){
  // The counts are of what the search and スタッフ leave, as on 備品.
  const mine=assets.licences.filter(l=>(admin?people(me).includes(l.who):l.who===me)&&(!view.who||l.who===view.who)&&(!view.q||[l.who,l.name,l.number].join(' ').toLowerCase().includes(view.q)));
  dueSum(sum,mine.map(l=>l.due),view.due,setDue);
  dueSel.replaceChildren(select('状態',DUE_CHOICES,view.due,setDue));
  const shown=mine.filter(l=>dueIn(dueState(l.due).key,view.due))
   .sort((a,b)=>dueOrder(a.due).localeCompare(dueOrder(b.due))||a.who.localeCompare(b.who));
  tbody.replaceChildren(...shown.map(l=>el('tr',{class:l===focus?'is-focus':'',...rowPress(()=>show(l))},
   el('td',{class:'is-date'},dateCell(l.due)),el('td',{},clipText(l.who)),el('td',{},clipText(l.name)),el('td',l.number?TAKE:{},clipText(l.number||'—')),
   el('td',{class:'is-copy is-center'},l.file?pdfButton('写真・PDFを開く',()=>show(l),l.file,isPhotoName(l.file)):el('span',{class:'rough-bk-none',text:'—'})),el('td',{class:'is-center'},dueNode(l.due)),
   moreCell(l.who+'の'+l.name,[{text:'編集',fn:()=>licenceDialog(l,me,admin,paint)},...(admin?[{text:'削除',fn:async()=>{if(!await askDelete(l.who+'：'+l.name,'',null,'資格・免許'))return;assets.licences=assets.licences.filter(x=>x!==l);keepAssets();paint();toast('資格・免許を削除しました');}}]:[])]))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:7,class:'empty',text:'この条件の資格・免許はありません。'})));
  count.textContent='全'+shown.length+'件';
  // 準備状況: for each rule of 資格による割り当て, who can be assigned today.
  const today='2026-12-07',staff_=STAFF.map(s=>s.name).filter(n=>people(me).includes(n));
  ready.replaceChildren(!admin?'':el('article',{class:'dashboard-card rough-lic-ready rough-subsection'},el('div',{class:'rough-sub-inline'},el('h3',{text:'サービスごとの、割り当てられるスタッフ'}),el('a',{class:'rough-side',href:routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'qualifications'}))},icon('cog'),' 必要な資格を変える')),
   el('table',{class:'booking-table rough-subtable'},el('thead',{},el('tr',{},['サービス','必要な資格','割り当てられる人','資格がない人'].map(t=>el('th',{scope:'col',text:t})))),
    el('tbody',{},assets.rules.map(r=>{const ok=staff_.filter(n=>{const l=licenceOf(n,r.licence);return !!l&&(!l.due||l.due>=today);});
     return el('tr',{},el('td',{},clipText(r.service)),el('td',{},clipText(r.licence)),el('td',{},clipText(ok.join('・')||'—')),el('td',{},clipText(staff_.filter(n=>!ok.includes(n)).join('・')||'—')));})))));
 }
 const COLS=[['期限','c-due'],['スタッフ','c-who'],['資格・免許',''],['番号','c-no'],['写真・PDF','c-copy is-center'],['状態','c-state is-center'],MORE_HEAD];
 node.append(filters,sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-due-table rough-lic-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count),ready);
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'資格・許可証',titleIcon:'id-card',node,headerCsv:admin?licenceCsvButton():null,add:()=>licenceDialog(null,me,admin,paint),addLabel:'新規登録',mount(){node.querySelector('tr.is-focus')?.scrollIntoView({block:'center'});},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

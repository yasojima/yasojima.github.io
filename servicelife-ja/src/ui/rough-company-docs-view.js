import {searchBox} from './rough-search.js';
import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,nextId,dueState,latest,files,photoToPdf,TODAY} from './rough-assets.js';
import {documentLink} from '../core/local-files.js';
import {docLightbox} from './rough-bookings-view.js';
import {dayText,dueNode,DUE_CHOICES,dueIn,dueOrder as dueFirst,dueSum,art} from './rough-due-parts.js';

// The tab 会社の書類 of 資格・車両・書類 (rough-due-view.js; 事業所の登録書類 until then): the business's own papers (届出・許可証・保険の証書など), by department.
// A PDF is kept as it is; a photo is kept and also turned into an A4 PDF for submitting (in this browser).
// 「新版を追加」 keeps the earlier versions. 会社管理者 only. Files chosen in the sample stay while the page is open.
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};
const isPhoto=f=>/^image\/(jpeg|png)$/.test(f?.type||'');
// The files of one version: the PDF (as filed, or made from the photo) and the original photo.
const fileLinks=(d,i)=>{const v=d.versions[i],k=d.id+'#'+i,pdf=files.get(k+'pdf'),photo=files.get(k+'photo');
 const out=[];
 if(pdf)out.push(documentLink(el('a',{target:'_blank',rel:'noopener',text:'PDF'}),pdf.url));
 if(photo)out.push(documentLink(el('a',{target:'_blank',rel:'noopener',text:'元の写真'}),photo.url));
 if(!out.length)out.push(el('span',{class:'rough-bk-none',text:v.file?v.file+'（見本）':'—'}));
 return el('span',{class:'rough-doc-files'},...out.flatMap((x,j)=>j?['・',x]:[x]));};

// The copy of a version, opened in the same PDF viewer as 予約一覧's papers. A file chosen in this tab opens as it is;
// the sample's papers have no file, so a plain A4 page stands in for them.
const samplePage=(d,v)=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4'},el('h1',{class:'rough-doc-title-big',text:'控え'}),
 el('div',{class:'rough-docs-sample'},el('p',{text:d.name}),el('p',{text:'登録・許可番号：'+(v.number||'—')}),
  el('p',{text:'提出・登録した日：'+dayText(v.filed)+'　更新期限：'+dayText(v.due)}),
  el('p',{text:'見本の控えです。本番では、登録したPDFがそのまま開きます。'})));
function copyCell(d,i){const v=d.versions[i],k=d.id+'#'+i,pdf=files.get(k+'pdf'),photo=files.get(k+'photo');
 const pdfName=v.file||d.name+'.pdf';
 const pdfButton=pdf?documentLink(el('a',{target:'_blank',rel:'noopener',class:'rough-docs-copy','aria-label':'PDFを開く',title:pdfName},art('doc-pdf',24)),pdf.url)
  :button(art('doc-pdf',24),()=>docLightbox(samplePage(d,v),pdfName),{class:'rough-docs-copy','aria-label':'PDFを開く',title:pdfName});
 const hasPhoto=photo||v.photo;
 const photoButton=!hasPhoto?null:photo?documentLink(el('a',{target:'_blank',rel:'noopener',class:'rough-docs-copy','aria-label':'元の写真を開く',title:'元の写真'},art('photo-tile',24)),photo.url)
  :button(art('photo-tile',24),()=>toast('見本のため、元の写真はありません'),{class:'rough-docs-copy','aria-label':'元の写真を開く',title:'元の写真'});
 return el('span',{class:'rough-docs-copies'},pdfButton,photoButton);}
const dueOrder=d=>dueFirst(latest(d).due);
// Reads the chosen file at once: a photo becomes a PDF before 保存 can finish.
function filePicker(){
 const inputNode=el('input',{type:'file',accept:'application/pdf,image/jpeg,image/png'}),status=el('small',{class:'root-setting-help'});
 const pick={node:el('div',{},inputNode,status),ready:null,error:''};
 inputNode.addEventListener('change',()=>{const f=inputNode.files[0];pick.ready=null;pick.error='';status.textContent='';if(!f)return;
  if(isPhoto(f)){status.textContent='写真から提出用のPDFを作っています…';pick.ready=photoToPdf(f).then(pdf=>{pick.done={pdf,photo:f};status.textContent='写真から提出用のPDF（A4）を作りました。元の写真も残します。';},e=>{pick.error=e.message;status.textContent=e.message;});}
  else{pick.done={pdf:f};status.textContent='PDFをそのまま保管します。';pick.ready=Promise.resolve();}});
 return pick;
}
const store=(d,i,done)=>{const k=d.id+'#'+i;files.set(k+'pdf',{url:URL.createObjectURL(done.pdf)});if(done.photo)files.set(k+'photo',{url:URL.createObjectURL(done.photo)});
 d.versions[i].file=done.photo?done.photo.name.replace(/\.\w+$/,'')+'.pdf':done.pdf.name;d.versions[i].photo=!!done.photo;};

function docDialog(d,draw,{newVersion=false}={}){
 const v=d?latest(d):null;
 const dept=el('input',{type:'text',list:'rough-depts',placeholder:'空欄は「全社共通」'});dept.value=d?.dept||'';
 const list=el('datalist',{id:'rough-depts'},assets.depts.map(x=>el('option',{value:x})));
 const name=input(d?.name,{placeholder:'例：賠償責任保険の証書'}),number=input(newVersion?'':v?.number),filed=input(newVersion?TODAY:v?.filed||TODAY,{type:'date'}),due=input(newVersion?'':v?.due,{type:'date'}),memo=el('textarea',{rows:'2'});memo.value=newVersion?'':v?.memo||'';
 const pick=filePicker();
 if(d)name.disabled=true;
 const fn=field('書類名',name,600),ff=field('控え（PDF・写真）',pick.node,600,null,'写真（JPEG・PNG）を選ぶと、向きと縦横比を保ったA4のPDFを、この端末の中で作ります。\nスマホでは、ここからカメラで撮れます。');
 const title=newVersion?'更新した書類を追加：'+d.name:d?'書類を編集':'書類を登録';
 roughDialog(title,el('div',{class:'rough-form'},list,newVersion?null:field('部署',dept,292,null,'候補にない部署名も入れられます。\n登録すると、候補に加わります。'),newVersion?null:fn,
  el('div',{class:'root-setting-row'},field('登録・許可番号など',number,292),field('提出・登録した日',filed,292)),
  el('div',{class:'root-setting-row'},field('更新期限',due,292,null,'期限のない書類は空のままにします。\n期限の6か月前・3か月前・1か月前に、ダッシュボードに出ます。')),field('メモ',memo,600),d&&!newVersion?null:ff),
  {width:600,saveLabel:newVersion?'追加':d?'保存':'登録',tip:newVersion?'前の版は履歴に残り、あとから取り出せます。':'',onSave(){
  fn.setError('');ff.setError('');
  if(!d&&!name.value.trim()){fn.setError('書類名を入れてください。');name.focus();return '入力を確認してください。';}
  if((!d||newVersion)&&!pick.done){ff.setError(pick.error||(pick.ready?'写真をPDFにしています。少し待ってから、もう一度押してください。':'控えのPDFか写真を選んでください。'));return '入力を確認してください。';}
  const dp=dept.value.trim();if(dp&&!assets.depts.includes(dp))assets.depts.push(dp);
  const ver={number:number.value.trim(),filed:filed.value,due:due.value,memo:memo.value.trim(),file:''};
  const isNew=!d;
  if(newVersion){d.versions.push(ver);store(d,d.versions.length-1,pick.done);}
  else if(d){d.dept=dp;Object.assign(latest(d),{...ver,file:latest(d).file,photo:latest(d).photo});}
  else{d={id:nextId('D-'),dept:dp||'全社共通',name:name.value.trim(),versions:[ver]};assets.docs.push(d);store(d,0,pick.done);}
  keepAssets();draw();toast(newVersion?'更新した書類を追加しました':isNew?'書類を登録しました':'書類を保存しました');}});
}

function deptDialog(d,draw){
 const dept=el('select',{},assets.depts.map(x=>el('option',{value:x},x)));dept.value=d.dept||'全社共通';
 roughDialog('部署を変更：'+d.name,el('div',{class:'rough-form'},field('部署',dept,600)),{width:440,quietOnTop:true,saveLabel:'保存',tip:'この書類の部署を変えます。\n履歴と、付けたファイルはそのままです。',onSave(){d.dept=dept.value;keepAssets();draw();toast('部署を変更しました');}});
}

function historyDialog(d,draw){
 const body=el('div',{class:'rough-form'});
 const paint=()=>body.replaceChildren(el('table',{class:'booking-table'},el('thead',{},el('tr',{},['版','番号','提出・登録した日','更新期限','メモ','ファイル'].map(t=>el('th',{scope:'col',text:t})))),
  el('tbody',{},[...d.versions.keys()].reverse().map(i=>{const v=d.versions[i];return el('tr',{},el('td',{text:'第'+(i+1)+'版'+(i===d.versions.length-1?'（最新）':'')}),el('td',{text:v.number||'—'}),el('td',{text:dayText(v.filed)}),el('td',{text:dayText(v.due)}),el('td',{},clipText(v.memo||'—')),el('td',{},fileLinks(d,i)));}))));
 paint();
 roughDialog('書類の履歴：'+d.name,body,{width:860,left:[button([icon('plus'),' 更新した書類を追加'],()=>docDialog(d,()=>{paint();draw();},{newVersion:true}),{class:'rough-side'}),button('部署を変更',()=>deptDialog(d,()=>{paint();draw();}),{class:'rough-side'})]});
}

export function roughCompanyDocsView(){
 const node=el('section',{class:'bookings-content rough-tool rough-docs is-cards'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),sum=el('div',{class:'dashboard-kpis rough-docs-sum'});
 const view={q:'',dept:'',due:''};
 const search=el('input',{type:'search',placeholder:'書類名・番号・ファイル名で検索','aria-label':'書類を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const deptSel=el('span'),dueSel=el('span');
 const setDue=v=>{view.due=v;paint();};
 function paint(){
  dueSum(sum,assets.docs.map(d=>latest(d).due),view.due,setDue);
  deptSel.replaceChildren(select('部署',[{value:'',label:'すべての部署'},...assets.depts.map(x=>({value:x,label:x})),{value:'-',label:'部署未設定'}],view.dept,v=>{view.dept=v;paint();}));
  dueSel.replaceChildren(select('期限の状態',DUE_CHOICES,view.due,setDue));
  const shown=assets.docs.filter(d=>{const v=latest(d),k=dueState(v.due).key;
   return (!view.q||[d.name,...d.versions.flatMap(x=>[x.number,x.file,x.file?.replace(/\.pdf$/,'.jpg')])].join(' ').toLowerCase().includes(view.q))&&(!view.dept||(view.dept==='-'?!d.dept:d.dept===view.dept))&&dueIn(k,view.due);})
   .sort((a,b)=>dueOrder(a).localeCompare(dueOrder(b))||a.name.localeCompare(b.name,'ja'));
  tbody.replaceChildren(...shown.map(d=>{const v=latest(d),i=d.versions.length-1;return el('tr',{onclick:e=>{if(!e.target.closest('button,a'))historyDialog(d,paint);}},
   el('td',{class:'rough-docs-due',text:dayText(v.due)}),
   el('td',{},button(clipText(d.name),()=>historyDialog(d,paint),{class:'rough-link-text rough-docs-name'})),
   el('td',{},d.dept?clipText(d.dept):el('span',{class:'rough-exp-state is-fix'},el('i',{'aria-hidden':'true'}),'部署未設定')),
   el('td',{},clipText(v.number||'—')),el('td',{text:'第'+(i+1)+'版'}),el('td',{},copyCell(d,i)),el('td',{},dueNode(v.due)),
   el('td',{},el('div',{class:'rough-actions'},button(icon('edit'),()=>docDialog(d,paint),{class:'rough-icon-button','aria-label':'書類を編集',title:'書類を編集'}),
    button(icon('trash'),async()=>{if(!await askDelete(d.name,'以前の版もすべて消えます。',null,'書類'))return;assets.docs=assets.docs.filter(x=>x!==d);keepAssets();paint();toast('書類を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'書類を削除',title:'書類を削除'}))));}));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の書類はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 const COLS=[['更新期限','rough-docs-c-due'],['書類名',''],['部署','rough-docs-c-dept'],['登録・許可番号','rough-docs-c-no'],['版','rough-docs-c-ver'],['控え','rough-docs-c-copy'],['期限の状態','rough-docs-c-state'],['','rough-docs-c-act']];
 node.append(
  el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),deptSel,dueSel),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-docs-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'事業所の登録書類',titleIcon:'folder-open',node,add:()=>docDialog(null,paint),addLabel:'書類を登録',mount(){},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

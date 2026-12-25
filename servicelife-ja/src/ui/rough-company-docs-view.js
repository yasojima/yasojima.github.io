import {headInfo} from './rough-head.js';
import {searchBox} from './rough-search.js';
import {el,button,select} from './elements.js';
import {fileBox} from './rough-files.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup} from './rough-settings-view.js';
import {assets,keepAssets,keepFile,nextId,dueState,latest,deptOf,files,photoToPdf,plain,TODAY} from './rough-assets.js';
import {openViewer,photoPage,pdfPage,samplePdf} from './rough-viewer.js';
import {rowPress,pressText,TAKE} from './rough-pick-text.js';
import {docCsvButton} from './rough-assets-csv.js';
import {dayText,dateCell,dueNode,DUE_CHOICES,dueIn,dueOrder as dueFirst,dueSum,pdfButton,MORE_HEAD,moreCell,NO_DUE} from './rough-due-parts.js';

// 会社の書類 (事業所の登録書類 until then): the business's own papers (届出・許可証・保険の証書など), by department.
// A PDF is kept as it is; a photo is kept and also turned into an A4 PDF for submitting (in this browser).
// 「書類を更新」 keeps the earlier versions. 会社管理者 only. Files chosen in the sample stay while the page is open.
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};
const isPhoto=f=>/^image\/(jpeg|png)$/.test(f?.type||'');
// The sample's papers have no file, so a plain A4 page stands in for them.
const sampleLines=(d,v)=>[d.name,'登録・許可番号：'+(v.number||'—'),'提出・登録した日：'+dayText(v.filed),'更新期限：'+dayText(v.due)];
const samplePage=(d,v,photo)=>{const page=el('div',{class:'rough-doc rough-doc-page rough-doc-a4'},el('h1',{class:'rough-doc-title-big',text:'会社の書類'}),el('div',{class:'rough-docs-sample'},sampleLines(d,v).map(t=>el('p',{text:t}))));
 return photo?el('div',{class:'rough-doc-page rough-doc-a4 rough-viewer-shot'},page):page;};
// A paper goes by the name of the file put in. The PDF made from a photo is that name with .pdf.
const pdfName=v=>v.photo&&v.file?v.file.replace(/\.\w+$/,'')+'.pdf':v.file;
// One version's files: the photo first when there is one, then the PDF (as filed, or made from the photo).
function itemsOf(d,i){const v=d.versions[i],k=d.id+'#'+i,pdf=files.get(k+'pdf'),photo=files.get(k+'photo'),name=v.file||d.name+'.pdf',paper=pdfName(v)||name,made=()=>samplePdf('会社の書類',sampleLines(d,v),photoToPdf);
 // A line of a CSV, whose paper was not put in.
 if(!v.file)return [{name:d.name,page:()=>el('div',{class:'rough-doc-page rough-doc-a4 rough-viewer-file'},el('strong',{text:'写真・PDFなし'})),print:false}];
 // The PDF made from a photo is that photo on an A4 page, so it is shown as one.
 const out=[pdf?{name:paper,page:()=>photo?.src?photoPage(photo.src):pdfPage(paper),file:()=>pdf.file,print:!!photo}:{name:paper,page:()=>samplePage(d,v),file:made}];
 if(photo)out.unshift({name:photo.name,type:'写真',page:()=>photoPage(photo.src),file:()=>photo.file});
 else if(v.photo)out.unshift({name,type:'写真',page:()=>samplePage(d,v,true),file:()=>samplePdf('会社の書類',sampleLines(d,v),x=>x)});
 return out;}
// A paper opened (2026-12-25 本人「何を表示させたいのかが全くわからない」of the list of versions before). Who opens it: 会社管理者, asked for a copy or
// when it is to be renewed. What is seen first: the paper itself. What is done next: print it or keep it, or 書類を更新. The versions before
// stand small at the bottom of the panel, only when there are any.
function openPaper(d,draw,i=d.versions.length-1){
 const f=files.get(d.id+'#'+i+'photo');if(f?.wait){f.wait.then(()=>openPaper(d,draw,i));return;}
 const line=(k,x)=>[el('dt',{text:k}),el('dd',{},x||'—')],last=d.versions.length-1,again=n=>{v.close();openPaper(d,draw,n);};
 const v=openViewer(itemsOf(d,i),{side:()=>{const x=d.versions[i];return el('div',{class:'rough-paper-side'},el('h3',{text:d.name}),
  el('dl',{class:'rough-paper-dl'},...line('状態',i===last?dueNode(x.due):'以前の版'),...line('更新期限',dayText(x.due)),...line('登録・許可番号',x.number),...line('部署',deptOf(d)),...line('提出・登録した日',dayText(x.filed))),
  button('書類を更新',()=>docDialog(d,()=>{draw();again(d.versions.length-1);},{newVersion:true}),{class:'primary'}),
  last?el('div',{class:'rough-paper-old'},el('h4',{text:'版'}),[...d.versions.keys()].reverse().map(n=>button([el('span',{text:'第'+(n+1)+'版'+(n===last?'（最新）':'')}),el('span',{},dateCell(d.versions[n].filed))],()=>{if(n!==i)again(n);},{class:n===i?'is-on':'','aria-pressed':String(n===i)}))):null,
  // Last, as only some versions have one: the button and the versions stay where they are.
  x.memo?el('dl',{class:'rough-paper-dl rough-paper-memo'},...line('メモ',x.memo)):null);}});
}
// The paper itself when there is one; without it (from a CSV), the window where it is put in.
const show=(d,draw)=>latest(d).file?openPaper(d,draw):docDialog(d,draw);
const dueOrder=d=>dueFirst(latest(d).due);
// Reads the chosen file at once: a photo becomes a PDF before 保存 can finish. What goes wrong is said under the field, by say.
function filePicker(say,had=''){
 const inputNode=el('input',{type:'file',accept:'application/pdf,image/jpeg,image/png'}),pick={node:fileBox(inputNode,{had}),ready:null,error:''};
 inputNode.addEventListener('change',()=>{const f=inputNode.files[0];pick.ready=pick.done=null;pick.error='';if(!f)return;
  if(isPhoto(f))pick.ready=photoToPdf(f).then(pdf=>{pick.done={pdf,photo:f};},e=>{pick.error=e.message;say(e.message);});
  else{pick.done={pdf:f};pick.ready=Promise.resolve();}});
 return pick;
}
const store=(d,i,done)=>{const k=d.id+'#'+i,name=(done.photo||done.pdf).name;
 files.set(k+'pdf',{name,file:done.pdf});if(done.photo)keepFile(k+'photo',done.photo);else files.delete(k+'photo');d.versions[i].file=name;d.versions[i].photo=!!done.photo;};

// A new version of a paper is put in by 書類を更新, never as a second line of the same name.
const SAME_NAME='同じ名前の書類があります。',SAME_DOC=SAME_NAME+'新しい書類は、一覧の「…」の「書類を更新」で入れてください。';
function docDialog(d,draw,{newVersion=false}={}){
 const v=d?latest(d):null;
 const dept=el('input',{type:'text',list:'rough-depts',placeholder:'全社共通'});dept.value=d?.dept||'';
 const list=el('datalist',{id:'rough-depts'},assets.depts.map(x=>el('option',{value:x})));
 const name=input(d?.name,{placeholder:'例：賠償責任保険の証書'}),number=input(v?.number),filed=input(newVersion?TODAY:v?.filed||TODAY,{type:'date'}),due=input(newVersion?'':v?.due,{type:'date'}),memo=el('textarea',{rows:'2'});memo.value=newVersion?'':v?.memo||'';
 const pick=filePicker(m=>ff.setError(m),d&&!newVersion?v.file:'');
 const fn=field('書類名',name,600),ff=field('写真・PDF',pick.node,600,null,'PDFか写真（JPEG・PNG）を付けます。\nスマホでは、カメラで撮れます。\n\n写真を付けると、提出用のPDF（A4）を自動で作ります。\n元の写真も残ります。');
 const title=newVersion?'書類を更新':d?'書類を編集':'新規登録';
 // The order of 1Place's document: its name, what kind, its expiry, the file (https://intercom.help/1place/en/articles/13187386-5-using-my-documents ).
 const pair=(...x)=>el('div',{class:'root-setting-row'},...x),fu=field('更新期限',due,292,null,'期限のない書類は、空のままにします。'),fr=field('登録・許可番号',number,292),fi=field('提出・登録した日',filed,292);
 roughDialog(title,el('div',{class:'rough-form'},list,...(newVersion?[el('p',{class:'rough-paper-what'},el('b',{text:d.name}),el('span',{text:'更新期限 '+dayText(v.due)})),ff,pair(fu,fi),fr]
   :[fn,pair(field('部署',dept,292,null,'候補にない部署名も入れられます。\n空のままだと、「全社共通」になります。'),fu),pair(fr,fi),ff]),field('メモ',memo,600)),
  {width:600,saveLabel:newVersion?'更新':d?'保存':'登録',tip:newVersion?'今は、第'+d.versions.length+'版が最新です。\n\n① 「写真・PDF」に、新しい書類を付けます。\n② 新しい「更新期限」を入れます。番号が変わった時は、番号も直します。\n③ 「更新」を押します。\n\n第'+(d.versions.length+1)+'版が最新になり、一覧にも出ます。\n前の書類は、開いた書類の右の「版」に残ります。':d?'今は、第'+d.versions.length+'版が最新です。\n\n① 間違っている所を直します。\n② '+(v.file?'写真・PDFが違う時は、「差し替え」で選び直します。':'「写真・PDF」に、書類を付けます。')+'\n③ 「保存」を押します。\n\n第'+d.versions.length+'版のまま、直した内容に変わります。\n'+(v.file?'差し替える前の写真・PDFは残りません。\n':'')+'\n新しい書類が届いた時は、書類を開いて「書類を更新」を押します。':'今は、まだ一覧にない書類です。\n\n① 「書類名」と「更新期限」を入れます。\n② 「写真・PDF」に、書類を付けます。\n③ 「登録」を押します。\n\n一覧に1行増えます。\n書類名を押すと、いつでも開けます。',async onSave(){
  const typed=name.value.trim(),noName=newVersion?'':!typed?'書類名を入れてください。':plain(typed)!==plain(d?.name||'')&&assets.docs.some(x=>x!==d&&plain(x.name)===plain(typed))?d?SAME_NAME:SAME_DOC:'';
  const noFile=pick.done||d&&!newVersion&&!pick.ready?'':pick.error||(pick.ready?'写真をPDFにしています。少し待ってから、もう一度押してください。':'写真かPDFを選んでください。');
  fn.setError(noName);ff.setError(noFile);
  if(noName||noFile){(noName?name:pick.node.querySelector('button')||pick.node).focus();return '入力を確認してください。';}
  if(v?.due&&!due.value&&!await confirmPopup(title,NO_DUE,{go:true}))return false;
  const dp=dept.value.trim()||'全社共通';if(dp&&!assets.depts.includes(dp))assets.depts.push(dp);
  const ver={number:number.value.trim(),filed:filed.value,due:due.value,memo:memo.value.trim(),file:''};
  const isNew=!d;
  if(newVersion){d.versions.push(ver);store(d,d.versions.length-1,pick.done);}
  else if(d){d.dept=dp;d.name=name.value.trim();Object.assign(latest(d),{...ver,file:latest(d).file,photo:latest(d).photo});if(pick.done)store(d,d.versions.length-1,pick.done);}
  else{d={id:nextId('D-'),dept:dp,name:name.value.trim(),versions:[ver]};assets.docs.push(d);store(d,0,pick.done);}
  keepAssets();draw();toast(newVersion?'書類を更新しました':isNew?'登録しました':'書類を保存しました');}});
}

const HEAD_TIP='会社の許可・保険・届出の書類を、期限と一緒に管理する画面です。\n\n書類を開いて、印刷やダウンロードができます。\n更新する前の書類も残ります。\n\nふだんは、上に並ぶ期限の近い書類から更新します。\n期限の3か月前と1か月前、切れた時に、鈴とダッシュボードにも出ます。';
// ?id=: that document's row is shown marked (the link of the bell and the dashboard), as スタッフの資格 does.
export function roughCompanyDocsView(me='',role='company_admin',query=new URLSearchParams()){
 const focus=assets.docs.find(d=>d.id===query.get('id'))||null;
 const node=el('section',{class:'bookings-content rough-tool rough-docs is-cards'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),sum=el('div',{class:'dashboard-kpis rough-docs-sum'});
 const view={q:'',dept:'',due:''};
 const search=el('input',{type:'search',placeholder:'書類名・番号・ファイル名で検索','aria-label':'書類を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const deptSel=el('span'),dueSel=el('span');
 const setDue=v=>{view.due=v;paint();};
 function paint(){
  // The counts are of what the search and 部署 leave, as on 備品.
  const found=assets.docs.filter(d=>(!view.q||[d.name,...d.versions.flatMap(x=>[x.number,x.file,pdfName(x)])].join(' ').toLowerCase().includes(view.q))&&(!view.dept||(view.dept==='-'?!d.dept:d.dept===view.dept)));
  dueSum(sum,found.map(d=>latest(d).due),view.due,setDue);
  deptSel.replaceChildren(select('部署',[{value:'',label:'すべての部署'},...assets.depts.map(x=>({value:x,label:x})),{value:'-',label:'部署未設定'}],view.dept,v=>{view.dept=v;paint();}));
  dueSel.replaceChildren(select('状態',DUE_CHOICES,view.due,setDue));
  const shown=found.filter(d=>dueIn(dueState(latest(d).due).key,view.due))
   .sort((a,b)=>dueOrder(a).localeCompare(dueOrder(b))||a.name.localeCompare(b.name,'ja'));
  tbody.replaceChildren(...shown.map(d=>{const v=latest(d),i=d.versions.length-1;return el('tr',{class:d===focus?'is-focus':'',...rowPress(()=>show(d,paint))},
   el('td',{class:'rough-docs-due'},dateCell(v.due)),
   el('td',{},pressText(clipText(d.name,'rough-link-text rough-docs-name'),()=>show(d,paint))),
   el('td',{},d.dept?clipText(d.dept):el('span',{class:'rough-exp-state is-fix'},el('i',{'aria-hidden':'true'}),'部署未設定')),
   el('td',v.number?TAKE:{},clipText(v.number||'—')),el('td',{text:'第'+(i+1)+'版'}),el('td',{class:'is-copy is-center'},v.file?pdfButton('写真・PDFを開く',()=>openPaper(d,paint),v.file,v.photo):el('span',{class:'rough-bk-none',text:'—'})),el('td',{class:'is-center'},dueNode(v.due)),
   moreCell(d.name,[{text:'編集',fn:()=>docDialog(d,paint)},{text:'書類を更新',fn:()=>docDialog(d,paint,{newVersion:true})},{text:'削除',fn:async()=>{if(!await askDelete(d.name,'以前の版もすべて消えます。',null,'書類'))return;assets.docs=assets.docs.filter(x=>x!==d);keepAssets();paint();toast('書類を削除しました');}}]));}));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の書類はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 const COLS=[['更新期限','rough-docs-c-due'],['書類名',''],['部署','rough-docs-c-dept'],['登録・許可番号','rough-docs-c-no'],['版','rough-docs-c-ver'],['写真・PDF','rough-docs-c-copy is-center'],['状態','rough-docs-c-state is-center'],MORE_HEAD];
 node.append(
  el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search),deptSel,dueSel),sum,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-due-table rough-docs-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {headTip:headInfo(HEAD_TIP,'会社の書類の説明'),title:'会社の書類',titleIcon:'file-contract',node,headerCsv:docCsvButton(),add:()=>docDialog(null,paint),addLabel:'新規登録',mount(){node.querySelector('tr.is-focus')?.scrollIntoView({block:'center'});},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,nextId,dueState,docAlerts,latest,deptOf,files,photoToPdf,TODAY} from './rough-assets.js';
import {documentLink} from '../core/local-files.js';

// Rough of 事業所の登録書類: the business's own papers (届出・許可証・保険の証書など), by department.
// A PDF is kept as it is; a photo is kept and also turned into an A4 PDF for submitting (in this browser).
// 「新版を追加」 keeps the earlier versions. 会社管理者 only. Files chosen in the sample stay while the page is open.
const dayText=s=>{if(!s)return '—';const d=new Date(s+'T12:00');return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();};
const dueNode=due=>{const s=dueState(due);return el('span',{class:'rough-due '+s.cls},el('i',{'aria-hidden':'true'}),s.label);};
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};
const isPhoto=f=>/^image\/(jpeg|png)$/.test(f?.type||'');
// The files of one version: the PDF (as filed, or made from the photo) and the original photo.
const fileLinks=(d,i)=>{const v=d.versions[i],k=d.id+'#'+i,pdf=files.get(k+'pdf'),photo=files.get(k+'photo');
 const out=[];
 if(pdf)out.push(documentLink(el('a',{target:'_blank',rel:'noopener',text:'PDF'}),pdf.url));
 if(photo)out.push(documentLink(el('a',{target:'_blank',rel:'noopener',text:'元の写真'}),photo.url));
 if(!out.length)out.push(el('span',{class:'rough-bk-none',text:v.file?v.file+'（見本）':'—'}));
 return el('span',{class:'rough-doc-files'},...out.flatMap((x,j)=>j?['・',x]:[x]));};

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
 const title=newVersion?'新版を追加：'+d.name:d?'書類を編集':'書類を登録';
 roughDialog(title,el('div',{class:'rough-form'},list,newVersion?null:field('部署',dept,292,null,'候補にない部署名も入れられます。\n登録すると、候補に加わります。'),newVersion?null:fn,
  el('div',{class:'root-setting-row'},field('登録・許可番号など',number,292),field('提出・登録した日',filed,292)),
  el('div',{class:'root-setting-row'},field('更新期限',due,292,null,'期限のない書類は空のままにします。\n期限の6か月前・3か月前・1か月前に、ダッシュボードに出ます。')),field('メモ',memo,600),d&&!newVersion?null:ff),
  {width:680,saveLabel:newVersion?'新版を保存':'書類を保存',tip:newVersion?'前の版は履歴に残り、あとから取り出せます。':'',onSave(){
  fn.setError('');ff.setError('');
  if(!d&&!name.value.trim()){fn.setError('書類名を入れてください。');name.focus();return '入力を確認してください。';}
  if((!d||newVersion)&&!pick.done){ff.setError(pick.error||(pick.ready?'写真をPDFにしています。少し待ってから、もう一度押してください。':'控えのPDFか写真を選んでください。'));return '入力を確認してください。';}
  const dp=dept.value.trim();if(dp&&!assets.depts.includes(dp))assets.depts.push(dp);
  const ver={number:number.value.trim(),filed:filed.value,due:due.value,memo:memo.value.trim(),file:''};
  if(newVersion){d.versions.push(ver);store(d,d.versions.length-1,pick.done);}
  else if(d){d.dept=dp;Object.assign(latest(d),{...ver,file:latest(d).file,photo:latest(d).photo});}
  else{d={id:nextId('D-'),dept:dp||'全社共通',name:name.value.trim(),versions:[ver]};assets.docs.push(d);store(d,0,pick.done);}
  keepAssets();draw();toast(newVersion?'新版を追加しました':'書類を保存しました');}});
}

function deptDialog(d,draw){
 const dept=el('select',{},assets.depts.map(x=>el('option',{value:x},x)));dept.value=d.dept||'全社共通';
 roughDialog('部署を設定：'+d.name,el('div',{class:'rough-form'},field('部署',dept,292)),{width:520,quietOnTop:true,saveLabel:'部署を保存',tip:'最新版の部署を変えます。\n版の数と添付のファイルはそのままです。',onSave(){d.dept=dept.value;keepAssets();draw();toast('部署を設定しました');}});
}

function historyDialog(d,draw){
 const body=el('div',{class:'rough-form'});
 const paint=()=>body.replaceChildren(el('table',{class:'booking-table'},el('thead',{},el('tr',{},['版','番号','提出・登録した日','更新期限','メモ','ファイル'].map(t=>el('th',{scope:'col',text:t})))),
  el('tbody',{},[...d.versions.keys()].reverse().map(i=>{const v=d.versions[i];return el('tr',{},el('td',{text:'第'+(i+1)+'版'+(i===d.versions.length-1?'（最新）':'')}),el('td',{text:v.number||'—'}),el('td',{text:dayText(v.filed)}),el('td',{text:dayText(v.due)}),el('td',{},clipText(v.memo||'—')),el('td',{},fileLinks(d,i)));}))));
 paint();
 roughDialog('書類の履歴：'+d.name,body,{width:860,left:[button([icon('plus'),' 新版を追加'],()=>docDialog(d,()=>{paint();draw();},{newVersion:true}),{class:'rough-side'}),button('部署を設定',()=>deptDialog(d,()=>{paint();draw();}),{class:'rough-side'})]});
}

export function roughCompanyDocsView(){
 const node=el('section',{class:'bookings-content rough-tool rough-docs'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'}),notice=el('ul',{class:'rough-veh-alerts'});
 const view={q:'',dept:'',due:''};
 const search=el('input',{type:'search',placeholder:'書類名・番号・ファイル名で検索','aria-label':'書類を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const deptSel=el('span');
 function paint(){
  const alerts=docAlerts();notice.replaceChildren(...alerts.map(a=>el('li',{class:a.late?'is-late':''},'！ ',button(a.text,()=>historyDialog(a.d,paint),{class:'rough-link-text'}))));notice.hidden=!alerts.length;
  deptSel.replaceChildren(select('部署',[{value:'',label:'すべての部署'},...assets.depts.map(x=>({value:x,label:x})),{value:'-',label:'部署未設定'}],view.dept,v=>{view.dept=v;paint();}));
  const shown=assets.docs.filter(d=>{const v=latest(d),k=dueState(v.due).key;
   return (!view.q||[d.name,...d.versions.flatMap(x=>[x.number,x.file,x.file?.replace(/\.pdf$/,'.jpg')])].join(' ').toLowerCase().includes(view.q))&&(!view.dept||(view.dept==='-'?!d.dept:d.dept===view.dept))&&
    (!view.due||(view.due==='over'?k==='over':view.due==='none'?k==='none':!['over','none'].includes(k)));});
  tbody.replaceChildren(...shown.map(d=>{const v=latest(d),i=d.versions.length-1;return el('tr',{},el('td',{},d.dept?clipText(d.dept):el('span',{class:'rough-exp-state is-fix'},el('i',{'aria-hidden':'true'}),'部署未設定')),
   el('td',{},button(d.name,()=>historyDialog(d,paint),{class:'rough-link-text'})),el('td',{text:v.number||'—'}),el('td',{text:dayText(v.due)}),el('td',{},dueNode(v.due)),el('td',{text:'第'+(i+1)+'版'}),el('td',{},fileLinks(d,i)),
   el('td',{},el('div',{class:'rough-actions'},button(icon('edit'),()=>docDialog(d,paint),{class:'rough-icon-button','aria-label':'書類を編集',title:'書類を編集'}),
    button(icon('trash'),async()=>{if(!await askDelete(d.name,'以前の版もすべて消えます。'))return;assets.docs=assets.docs.filter(x=>x!==d);keepAssets();paint();toast('書類を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'書類を削除',title:'書類を削除'}))));}));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'この条件の書類はありません。'})));
  count.textContent='全'+shown.length+'件';
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：事業所の登録書類'})),notice,
  el('div',{class:'filters rough-exp-filters',role:'search'},search,deptSel,select('期限の状態',[{value:'',label:'すべての期限'},{value:'over',label:'期限切れ'},{value:'in',label:'期限内'},{value:'none',label:'期限なし'}],'',v=>{view.due=v;paint();})),
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-docs-table'},el('thead',{},el('tr',{},['部署','書類名','登録・許可番号','更新期限','期限の状態','版','控え',''].map(t=>el('th',{scope:'col',text:t})))),tbody)),
  el('div',{class:'rough-bk-foot'},count));
 paint();
 const onChange=()=>paint();addEventListener('rough-assets',onChange);
 return {title:'事業所の登録書類',titleIcon:'folder-open',node,add:()=>docDialog(null,paint),addLabel:'書類を登録',mount(){},dispose(){removeEventListener('rough-assets',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

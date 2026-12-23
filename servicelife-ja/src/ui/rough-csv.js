import {el,button,icon} from './elements.js';
import {clipText,tipText,infoTip,toast,undoToast,field,confirmPopup} from './rough-settings-view.js';
import {openMenu} from './rough-bookings-view.js';
import {plainDialog,rows} from './rough-customers-parts.js';
import {documentLink} from '../core/local-files.js';

// ---- CSVの取り込みと書き出し（顧客名簿・勤怠管理の同じ部品） ----
// Jobber「Import clients」https://help.getjobber.com/en/articles/import-clients/ ・Deputy の取り込み
// https://help.deputy.com/hc/en-au/articles/6325924665871 と同じく、列を合わせて1行ずつ見てから取り込む。
// What a screen gives: the columns to match, how a row is judged, what an import adds and how one is taken back.

export const norm=s=>(s||'').toLowerCase().replace(/\s+/g,' ').trim();
export function parseCsv(text){
 const rows=[];let row=[],cell='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;continue;}
  if(c==='"')q=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell);rows.push(row);}
 return rows.filter(r=>r.some(x=>x.trim()));
}
export const guessColumn=(heads,words)=>heads.findIndex(h=>words.includes(norm(h)));
// A cell a spreadsheet would run as a formula (= @, a + or - not starting a number) is written with ' before it; a phone number
// (+61 …) and a negative number stay as they are.
export const csvCell=v=>{const s=String(v??''),t=/^(?:[=@\t\r]|[+-](?![\d\s.]))/.test(s)?"'"+s:s;return /[",\n\r]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;};
// A download goes through documentLink, the one gate the guard lets a local file out by.
export function downloadCsv(name,lines){
 const blob=new Blob(['\ufeff'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
 const a=documentLink(el('a',{download:name}),URL.createObjectURL(blob));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
// The one button on a screen's top (Jobber の More actions › Import・Export, Housecall Pro の Actions › Export): items [{text,fn}].
export const csvButton=(items,attrs={})=>button([icon('file-csv'),' CSV',icon('caret-down')],e=>openMenu('CSV',items(),e.currentTarget),
 {class:'rough-side rough-cs-csvbtn','aria-haspopup':'menu','aria-expanded':'false',...attrs});
const stampOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};

// The import window. s: {title, tip, fields [[key,label,words]], judge(rows,map) → [{kind add|same|bad, why, label}], kinds {add,same,bad},
// sum(n) and goText(n) (n: the count of a kind), heads and cells(x) (the columns of the check), add(list,file) → {text, undo()},
// history {list() → [{id,t,file,n,undone}], count, unit, tip, ask(x) → lines, undo(x) → the words after}, sample {text,name},
// template {name, heads}, empty (the words before a file), cls (the window's class), after() (the screen draws again).
export function importDialog(s){
 let rowsIn=[],heads=[],map={},close=()=>{},fileName='';
 const file=el('input',{type:'file',accept:'.csv,text/csv','aria-label':'CSVのファイル'});
 const step=el('div',{class:'rough-cs-import'}),go=button('取り込む',()=>run(),{class:'primary',disabled:true});
 // A wrong file: another is chosen from the check, without closing the window.
 const again=button('ほかのCSVを選ぶ',()=>{file.value='';file.click();},{hidden:true});
 const h=s.history;
 async function undo(x){
  if(!await confirmPopup('取り込みを取り消す',h.ask(x),{tip:h.tip}))return;
  const words=h.undo(x);s.after();start();toast(words);
 }
 const historyBlock=()=>{
  const list=[...h.list()].reverse();if(!list.length)return null;
  return el('div',{},el('h3',{},'取り込みの履歴',infoTip(h.tip,'取り込みの履歴の説明')),
   rows([['日時'],['ファイル'],[h.count,'is-num'],['']],list.map(x=>el('tr',{},el('td',{text:stampOf(x.t)}),el('td',{},clipText(x.file||'—')),el('td',{class:'is-num',text:x.n+h.unit}),
    el('td',{},x.undone?el('span',{class:'rough-cs-default',text:'取り消し済み（'+x.undone.n+h.unit+'）'}):button('取り消す',()=>undo(x),{class:'rough-side rough-cs-undoimport','aria-label':(x.file||'')+'の取り込みを取り消す'})))),'','rough-cs-history'));
 };
 function draw(name){
  again.hidden=false;
  const judged=s.judge(rowsIn,map),n=k=>judged.filter(x=>x.kind===k).length;
  go.disabled=!n('add');go.textContent=n('add')?s.goText(n('add')):'取り込む';
  const maps=el('div',{class:'rough-cs-maps'},s.fields.map(([k,label])=>field(label,el('select',{'aria-label':label+'の列',onchange:e=>{map[k]=Number(e.target.value);draw(name);}},
   [el('option',{value:-1,text:'使わない'}),...heads.map((h,i)=>{const o=el('option',{value:i,text:h||'（'+(i+1)+'列目）'});o.selected=map[k]===i;return o;})]),132)));
  const result=x=>{const label=x.label||s.kinds[x.kind]+(x.kind==='add'&&x.why?'（一部）':'');return x.why?tipText(label,x.why):clipText(label);};
  step.replaceChildren(el('p',{class:'rough-cs-importfile',text:name+'（'+rowsIn.length+'行）'}),
   el('h3',{text:'列を合わせる'}),maps,
   el('h3',{},'取り込む前の確認',el('span',{class:'rough-cs-importsum',text:s.sum(n)})),
   rows([['行','is-num'],...s.heads,['結果']],judged.map((x,i)=>el('tr',{class:'is-'+x.kind},el('td',{class:'is-num',text:String(i+2)}),...s.cells(x).map(v=>el('td',{},clipText(v||'—'))),
    el('td',{},result(x)))),'行がありません。','rough-cs-importtable'));
 }
 const load=(text,name)=>{const all=parseCsv(text.replace(/^\ufeff/,''));heads=all[0]||[];rowsIn=all.slice(1);fileName=name;
  map=Object.fromEntries(s.fields.map(([k,,words])=>[k,guessColumn(heads,words)]));draw(name);};
 file.addEventListener('change',()=>{const f=file.files[0];if(!f)return;const r=new FileReader();r.onload=()=>load(String(r.result),f.name);r.readAsText(f);});
 function run(){
  const add=s.judge(rowsIn,map).filter(x=>x.kind==='add');
  const r=s.add(add,fileName);close();s.after();
  undoToast(r.text,{onUndo(){r.undo();s.after();toast('取り込みを取り消しました');},onDone:()=>{}});
 }
 // 見本のCSVをダウンロード (Deputy・When I Work): the columns' names only, to fill in and read back.
 const template=s.template?button([icon('download'),' 見本のCSVをダウンロード'],()=>downloadCsv(s.template.name,[s.template.heads]),{class:'rough-side rough-cs-template'}):null;
 function start(){file.value='';again.hidden=true;rowsIn=[];go.disabled=true;go.textContent='取り込む';
  step.replaceChildren(...[el('p',{class:'rough-cs-empty',text:s.empty||'1行目に列の名前があるCSVを選んでください。'}),template?el('div',{class:'rough-cs-pick'},file,template):file,historyBlock()].filter(Boolean));}
 start();
 plainDialog(s.title||'CSVを取り込む',s.tip,step,c=>{close=c;return [
  el('span',{class:'rough-foot-left'},s.sample?button('見本のCSVを使う',()=>load(s.sample.text,s.sample.name)):null,again),button('キャンセル',c),go].filter(Boolean);},s.width||860).classList.add('rough-cs-importdialog',...(s.cls||'').split(' ').filter(Boolean));
}

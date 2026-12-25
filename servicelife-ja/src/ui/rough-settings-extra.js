import {vendorSetting} from '../core/vendor-settings.js';
import {el,button,icon} from './elements.js';
import {toast,roughDialog,pageHead,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,nextId,licenceNames} from './rough-assets.js';

// Two panels of 設定 made as rough drafts (叩き台):
// - 資格による割り当て: which licence a service needs. 予約一覧 marks people without a valid one,
//   and 資格・許可証 shows who can be assigned to each service.
// - ステータス管理: the customer flags (フラグ: who the customer is to this vendor) and markers
//   (マーカー: what kind of customer). 新規・利用あり are set automatically from paid use; the vendor
//   can rename them and add its own (会員, 割引対象...). 見積のみ is a marker put on automatically
//   while the 見積もり switch is on: a quote was sent and there is no paid use yet.
const STORE='sukimakun-preview-status-3';
export const COLORS=[['red','赤（注意）'],['orange','オレンジ'],['blue','青'],['grey','灰色']];
// The first markers (仕様：ステータス管理3), plus 定期 (機能一覧 顧客名簿) in another colour as an example.
const MARKERS=[{key:'quote',name:'見積のみ',color:'blue'},{name:'要注意',color:'red'},{name:'クレーマー',color:'red'},{name:'返金歴あり',color:'red'},{name:'キャンセル歴あり',color:'red'},{name:'定期',color:'blue'}];
const FLAGS=[{key:'new',name:'新規',why:'支払い済みの利用がまだないお客様'},{key:'used',name:'利用あり',why:'支払い済みの利用が1回でもあるお客様'}];
const fresh=()=>({markers:structuredClone(MARKERS),flags:structuredClone(FLAGS),moves:[]});
const status=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(status));}catch{/* kept until reload */}dispatchEvent(new Event('rough-status'));};
// 「見本を最初に戻す」 (rough-sample-reset): the markers and flags start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}Object.assign(status,fresh());dispatchEvent(new Event('rough-status'));});
// A marker is kept on bookings and customers by its name, so each rename ([old,new]) and delete ([old,null]) is kept here in order,
// and they take the ones they have not taken yet (since).
export const markerMoves=()=>status.moves||[];
export const movedMarks=(names,since=0)=>markerMoves().slice(since).reduce((l,[a,b])=>l.includes(a)?[...new Set(l.map(x=>x===a?b:x).filter(Boolean))]:l,names||[]);
const move=(from,to)=>{if(from!==to)status.moves=[...markerMoves(),[from,to]];};
const quoteOn=()=>vendorSetting('quote')==='on';
// The automatic 見積のみ marker exists only while the vendor gives quotes.
export const markers=()=>status.markers.filter(m=>m.key!=='quote'||quoteOn());
export const markerColor=name=>status.markers.find(m=>m.name===name)?.color||'red';
export const quoteMarker=()=>quoteOn()?status.markers.find(m=>m.key==='quote')?.name||null:null;
export const flags=()=>status.flags;
export const flagName=key=>status.flags.find(f=>f.key===key)?.name||'';

const iconBtn=(name,label,run,cls='',off=false)=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label,disabled:off});

function ruleDialog(r,draw){
 const names=licenceNames(),service=el('input',{type:'text',placeholder:'例：エアコンの取り外し・取り付け'});service.value=r?.service||'';
 const lic=el('select',{},el('option',{value:''},'選んでください'),names.map(n=>el('option',{value:n},n)),el('option',{value:'other'},'自分で入力'));lic.value=r?r.licence:'';
 const other=el('input',{type:'text',placeholder:'例：電気工事士の免許'}),fs=field('サービス',service,600,null,'サービス名にこの言葉を含む予約に使います（例：「不用品回収」なら軽トラも2トン車も）。'),fl=field('必要な資格',lic,292),fo=field('資格の名前',other,292);
 const sync=()=>{fo.hidden=lic.value!=='other';};lic.addEventListener('change',sync);sync();
 roughDialog(r?'必要な資格を編集':'必要な資格を追加',el('div',{class:'rough-form'},fs,el('div',{class:'root-setting-row'},fl,fo)),{width:600,saveLabel:r?'保存':'追加',
  tip:'予約一覧で割り当てる時、この資格がない人・期限が切れている人には「！」の印が付きます。\n印が付いても、割り当てはできます。',onSave(){
  [fs,fl,fo].forEach(f=>f.setError(''));const name=lic.value==='other'?other.value.trim():lic.value;
  if(!service.value.trim()){fs.setError('サービスを入れてください。');service.focus();return '入力を確認してください。';}
  if(!lic.value){fl.setError('必要な資格を選んでください。');lic.focus();return '入力を確認してください。';}
  if(!name){fo.setError('資格の名前を入れてください。');other.focus();return '入力を確認してください。';}
  const next={service:service.value.trim(),licence:name};
  if(r)Object.assign(r,next);else assets.rules.push({id:nextId('q'),...next});keepAssets();draw();toast(r?'必要な資格を保存しました':'必要な資格を追加しました');}});
}
export function qualificationsPanel(licencesHref){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'qualifications'});
 const draw=()=>panel.replaceChildren(...pageHead('資格による割り当て','サービスごとに必要な資格を決めます。\n\n次の所で使います。\n・予約一覧の割り当て\n・資格・車両の「サービスごとの、割り当てられるスタッフ」',
  button([icon('plus'),' 必要な資格を追加'],()=>ruleDialog(null,draw),{class:'primary'})),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['サービス','必要な資格',''].map(t=>el('th',{text:t})))),
   el('tbody',{},assets.rules.map(r=>el('tr',{},el('td',{},clipText(r.service)),el('td',{},clipText(r.licence)),el('td',{},el('div',{class:'rough-actions'},iconBtn('edit','必要な資格を編集',()=>ruleDialog(r,draw)),
    iconBtn('trash','必要な資格を削除',async()=>{if(!await askDelete(r.service+'：'+r.licence,'',null,'必要な資格'))return;assets.rules=assets.rules.filter(x=>x!==r);keepAssets();draw();toast('必要な資格を削除しました');},'rough-icon-delete')))))))),
  el('p',{class:'root-setting-help'},'スタッフの資格と期限は ',el('a',{href:licencesHref,text:'資格・車両'}),' で登録します。'));
 draw();return panel;
}

function markerDialog(m,draw){
 const name=el('input',{type:'text',placeholder:'例：駐車場なし'});name.value=m?.name||'';
 const color=el('select',{},COLORS.map(([v,l])=>el('option',{value:v},l)));color.value=m?.color||'red';
 const fn=field('マーカー',name,292),fc=field('文字の色',color,292,null,'赤は注意の色です。\n色は4つまでに絞っています。');
 roughDialog(m?'マーカーを編集':'マーカーを追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fn,fc)),{width:600,saveLabel:m?'保存':'追加',onSave(){
  fn.setError('');const v=name.value.trim();
  if(!v){fn.setError('マーカーを入れてください。');name.focus();return '入力を確認してください。';}
  if(status.markers.some(x=>x!==m&&x.name===v)){fn.setError('同じ名前のマーカーがあります。');name.focus();return '入力を確認してください。';}
  if(m){move(m.name,v);Object.assign(m,{name:v,color:color.value});}else status.markers.push({name:v,color:color.value});keep();draw();toast(m?'マーカーを保存しました':'マーカーを追加しました');}});
}
function flagDialog(f,draw){
 const name=el('input',{type:'text',placeholder:'例：会員'});name.value=f?.name||'';
 const fn=field('フラグ',name,600,null,f?.why?'付く条件：'+f.why+'\n名前だけを変えられます。':'足したフラグは、顧客名簿でお客様に付けます。');
 roughDialog(f?'フラグを編集':'フラグを追加',el('div',{class:'rough-form'},fn),{width:440,saveLabel:f?'保存':'追加',onSave(){
  fn.setError('');const v=name.value.trim();
  if(!v){fn.setError('フラグを入れてください。');name.focus();return '入力を確認してください。';}
  if(status.flags.some(x=>x!==f&&x.name===v)){fn.setError('同じ名前のフラグがあります。');name.focus();return '入力を確認してください。';}
  if(f)f.name=v;else status.flags.push({key:'f'+Date.now(),name:v});keep();draw();toast(f?'フラグを保存しました':'フラグを追加しました');}});
}
export function statusPanel(){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'status'});
 const shift=(m,d)=>{const i=status.markers.indexOf(m),j=i+d;if(j<0||j>=status.markers.length)return;[status.markers[i],status.markers[j]]=[status.markers[j],status.markers[i]];keep();draw();};
 const why=m=>m.key==='quote'?'見積書を送った後、利用がまだのお客様に自動で付きます':'';
 const draw=()=>panel.replaceChildren(...pageHead('ステータス管理','顧客名簿と予約に付ける、フラグとマーカーを整えます。\n顧客名簿の表示と絞り込みに使います。'),
  el('div',{class:'rough-sub-inline'},el('h3',{class:'rough-sub-title',text:'フラグ'}),button([icon('plus'),' フラグを追加'],()=>flagDialog(null,draw),{class:'primary'})),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['フラグ','付く条件',''].map(t=>el('th',{text:t})))),
   el('tbody',{},status.flags.map(f=>el('tr',{},el('td',{},clipText(f.name)),el('td',{},clipText(f.why?'自動：'+f.why:'顧客名簿で付けます')),
    el('td',{},el('div',{class:'rough-actions'},iconBtn('edit','フラグを編集',()=>flagDialog(f,draw)),
     f.why?null:iconBtn('trash','フラグを削除',async()=>{if(!await askDelete(f.name,'このフラグが付いたお客様からも外れます。',null,'フラグ'))return;status.flags=status.flags.filter(x=>x!==f);keep();draw();toast('フラグを削除しました');},'rough-icon-delete')))))))),
  el('div',{class:'rough-sub-inline'},el('h3',{class:'rough-sub-title',text:'マーカー'}),button([icon('plus'),' マーカーを追加'],()=>markerDialog(null,draw),{class:'primary'})),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['並び','マーカー','色',''].map(t=>el('th',{text:t})))),
   el('tbody',{},markers().map((m,i,all)=>el('tr',{},el('td',{},el('div',{class:'rough-actions'},iconBtn('arrow-up','上へ',()=>shift(m,-1),'',i===0),iconBtn('arrow-down','下へ',()=>shift(m,1),'',i===all.length-1))),
    el('td',{},el('span',{class:'rough-marker is-'+m.color,text:m.name,title:why(m)||null})),el('td',{text:COLORS.find(([v])=>v===m.color)[1]}),
    el('td',{},el('div',{class:'rough-actions'},iconBtn('edit','マーカーを編集',()=>markerDialog(m,draw)),iconBtn('trash','マーカーを削除',async()=>{if(!await askDelete(m.name,m.key==='quote'?'見積書を送ったお客様にも、自動では付かなくなります。':'このマーカーが付いたお客様からも外れます。',null,'マーカー'))return;move(m.name,null);status.markers=status.markers.filter(x=>x!==m);keep();draw();toast('マーカーを削除しました');},'rough-icon-delete')))))))));
 addEventListener('vendor-settings',()=>panel.isConnected&&draw());
 draw();return panel;
}

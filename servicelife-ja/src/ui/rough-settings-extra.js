import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {assets,keepAssets,nextId,licenceNames} from './rough-assets.js';

// Two panels of 設定 made as rough drafts (叩き台):
// - 資格による割り当て: which licence a service needs. 予約一覧 marks people without a valid one,
//   and 資格・許可証 shows the readiness (準備状況).
// - ステータス管理: the customer markers (マーカー) of this vendor, their order and colour. The flags
//   見積のみ・利用あり are set automatically from paid use and are only shown here.
const STORE='sukimakun-preview-status-1';
export const COLORS=[['red','赤（注意）'],['orange','オレンジ'],['blue','青'],['grey','灰色']];
// The first markers (仕様：ステータス管理3), plus 定期 (機能一覧 顧客名簿) in another colour as an example.
const MARKERS=[{name:'要注意',color:'red'},{name:'クレーマー',color:'red'},{name:'返金歴あり',color:'red'},{name:'キャンセル歴あり',color:'red'},{name:'定期',color:'blue'}];
export const FLAGS=[['見積のみ','支払い済みの利用がまだないお客様'],['利用あり','支払い済みの利用があるお客様']];
const status=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{markers:structuredClone(MARKERS)};}catch{return {markers:structuredClone(MARKERS)};}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(status));}catch{/* kept until reload */}dispatchEvent(new Event('rough-status'));};
export const markers=()=>status.markers;
export const markerColor=name=>status.markers.find(m=>m.name===name)?.color||'red';

const head=(title,text,action)=>[el('h2',{text:title}),el('p',{class:'root-setting-description',text}),action?el('div',{class:'rough-sub-inline'},action):null];
const iconBtn=(name,label,run,cls='')=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label});

function ruleDialog(r,draw){
 const names=licenceNames(),service=el('input',{type:'text',placeholder:'例：エアコンの取り外し・取り付け'});service.value=r?.service||'';
 const lic=el('select',{},el('option',{value:''},'選んでください'),names.map(n=>el('option',{value:n},n)),el('option',{value:'other'},'自分で入力'));lic.value=r?r.licence:'';
 const other=el('input',{type:'text',placeholder:'例：電気工事士の免許'}),fs=field('サービス',service,600,null,'サービス名にこの言葉を含む予約に使います（例：「不用品回収」なら軽トラも2トン車も）。'),fl=field('必要な資格',lic,292),fo=field('資格の名前',other,292);
 const sync=()=>{fo.hidden=lic.value!=='other';};lic.addEventListener('change',sync);sync();
 roughDialog(r?'条件を編集':'条件を追加',el('div',{class:'rough-form'},fs,el('div',{class:'root-setting-row'},fl,fo)),{width:680,saveLabel:'条件を保存',
  tip:'予約一覧で割り当てる時、この資格がない人・期限が切れている人に「！」の印が付きます。\n割り当てを止めるかどうかは、まだ決めていません（今は印だけ）。',onSave(){
  [fs,fl,fo].forEach(f=>f.setError(''));const name=lic.value==='other'?other.value.trim():lic.value;
  if(!service.value.trim()){fs.setError('サービスを入れてください。');service.focus();return '入力を確認してください。';}
  if(!lic.value){fl.setError('必要な資格を選んでください。');lic.focus();return '入力を確認してください。';}
  if(!name){fo.setError('資格の名前を入れてください。');other.focus();return '入力を確認してください。';}
  const next={service:service.value.trim(),licence:name};
  if(r)Object.assign(r,next);else assets.rules.push({id:nextId('q'),...next});keepAssets();draw();toast(r?'条件を保存しました':'条件を追加しました');}});
}
export function qualificationsPanel(licencesHref){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'qualifications'});
 const draw=()=>panel.replaceChildren(...head('資格による割り当て','サービスごとに必要な資格を決めます。予約一覧の割り当てと、資格・許可証の準備状況に使います。',
  button([icon('plus'),' 条件を追加'],()=>ruleDialog(null,draw),{class:'primary'})),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['サービス','必要な資格',''].map(t=>el('th',{text:t})))),
   el('tbody',{},assets.rules.map(r=>el('tr',{},el('td',{},clipText(r.service)),el('td',{},clipText(r.licence)),el('td',{},el('div',{class:'rough-actions'},iconBtn('edit','条件を編集',()=>ruleDialog(r,draw)),
    iconBtn('trash','条件を削除',async()=>{if(!await askDelete(r.service+'：'+r.licence))return;assets.rules=assets.rules.filter(x=>x!==r);keepAssets();draw();toast('条件を削除しました');},'rough-icon-delete')))))))),
  el('p',{class:'root-setting-help'},'スタッフの資格と期限は ',el('a',{href:licencesHref,text:'資格・許可証'}),' で登録します。'));
 draw();return panel;
}

function markerDialog(m,draw){
 const name=el('input',{type:'text',placeholder:'例：駐車場なし'});name.value=m?.name||'';
 const color=el('select',{},COLORS.map(([v,l])=>el('option',{value:v},l)));color.value=m?.color||'red';
 const fn=field('マーカー',name,292),fc=field('文字の色',color,292,null,'赤は注意の色です。\n色は4つまでに絞っています。');
 roughDialog(m?'マーカーを編集':'マーカーを追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fn,fc)),{width:680,saveLabel:'マーカーを保存',onSave(){
  fn.setError('');const v=name.value.trim();
  if(!v){fn.setError('マーカーを入れてください。');name.focus();return '入力を確認してください。';}
  if(status.markers.some(x=>x!==m&&x.name===v)){fn.setError('同じ名前のマーカーがあります。');name.focus();return '入力を確認してください。';}
  if(m)Object.assign(m,{name:v,color:color.value});else status.markers.push({name:v,color:color.value});keep();draw();toast(m?'マーカーを保存しました':'マーカーを追加しました');}});
}
export function statusPanel(){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'status'});
 const move=(m,d)=>{const i=status.markers.indexOf(m),j=i+d;if(j<0||j>=status.markers.length)return;[status.markers[i],status.markers[j]]=[status.markers[j],status.markers[i]];keep();draw();};
 const draw=()=>panel.replaceChildren(...head('ステータス管理','顧客名簿と予約に付けるフラグ・マーカーを整えます。顧客名簿の表示と絞り込みに使います。',null),
  el('h3',{class:'rough-sub-title',text:'フラグ（自動）'}),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['フラグ','付く条件'].map(t=>el('th',{text:t})))),el('tbody',{},FLAGS.map(([f,why])=>el('tr',{},el('td',{text:f}),el('td',{text:why})))))),
  el('div',{class:'rough-sub-inline'},el('h3',{class:'rough-sub-title',text:'マーカー'}),button([icon('plus'),' マーカーを追加'],()=>markerDialog(null,draw),{class:'primary'})),
  el('div',{class:'rough-column'},el('table',{class:'root-settings-table'},el('thead',{},el('tr',{},['並び','マーカー','色',''].map(t=>el('th',{text:t})))),
   el('tbody',{},status.markers.map((m,i)=>el('tr',{},el('td',{},el('div',{class:'rough-actions'},iconBtn('arrow-up','上へ',()=>move(m,-1)),iconBtn('arrow-down','下へ',()=>move(m,1)))),
    el('td',{},el('span',{class:'rough-marker is-'+m.color,text:m.name})),el('td',{text:COLORS.find(([v])=>v===m.color)[1]}),
    el('td',{},el('div',{class:'rough-actions'},iconBtn('edit','マーカーを編集',()=>markerDialog(m,draw)),iconBtn('trash','マーカーを削除',async()=>{if(!await askDelete(m.name,'このマーカーが付いたお客様からも外れます。'))return;status.markers=status.markers.filter(x=>x!==m);keep();draw();toast('マーカーを削除しました');},'rough-icon-delete')))))))));
 draw();return panel;
}

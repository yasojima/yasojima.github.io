import {el} from './elements.js';
import {sw} from './rough-switch.js';
import {toast,askChange,pageHead} from './rough-settings-view.js';
import {bellKinds} from './rough-bell-kinds.js';
import {bellOff,setBellOff} from './rough-bell-read.js';
import {soloStaff} from './rough-staff.js';

// 設定 › 通知 (2026-12-24 本人; Jobber's Customize Feed): which kinds of lines this person's own bell shows. The kinds are rough-bell-kinds.js's.
export function bellPanel(me,role){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'comms'});
 const row=([key,name])=>{
  const now=()=>bellOff(me,role)[key]?'off':'on',pick=el('select',{'aria-label':name},el('option',{value:'off'},'なし'),el('option',{value:'on'},'あり'));pick.value=now();
  pick.addEventListener('change',async()=>{
   const next=pick.value,word=next==='on'?'あり':'なし';if(next===now())return;
   if(!await askChange('「'+name+'」の通知を「'+word+'」に変えますか？')){pick.value=now();return;}
   setBellOff(me,role,key,next==='off');toast('「'+name+'」の通知を「'+word+'」に変更しました');});
  return el('li',{},el('span',{text:name}),sw(pick));
 };
 const draw=()=>panel.replaceChildren(...pageHead('通知','鈴に出す通知を、種類ごとに「なし」「あり」で選びます。\n変わるのは、あなたの鈴だけです。\n\n「なし」にした通知は、鈴と鈴の数から消えます。\n「お知らせ」のほかは、「なし」にしてもダッシュボードに残ります。'),
  ...bellKinds({team:!soloStaff()}).flatMap(([head,list])=>[el('h3',{class:'rough-sub-title',text:head}),el('ul',{class:'rough-bell-kinds rough-column','aria-label':head},list.map(row))]));
 // The vendor's settings (見積もり・定期利用…) change what can come; 「見本を最初に戻す」 puts every kind back to あり.
 for(const e of ['vendor-settings','rough-sample-reset'])addEventListener(e,()=>queueMicrotask(()=>panel.isConnected&&draw()));
 draw();return panel;
}

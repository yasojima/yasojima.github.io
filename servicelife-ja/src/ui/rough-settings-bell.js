import {el,button,icon} from './elements.js';
import {pageHead,askLeave,watchForm} from './rough-settings-view.js';
import {bellKinds} from './rough-bell-kinds.js';
import {bellOff,setBellOff} from './rough-bell-read.js';
import {soloStaff} from './rough-staff.js';

// 設定 › 通知 (2026-12-24 本人; Jobber's Customize Feed): which kinds of lines this person's own bell shows. The kinds are rough-bell-kinds.js's,
// a row for each heading; 「選ぶ」 opens its kinds in place. Nothing changes until 「通知を保存」.
export function bellPanel(me,role){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'comms'});
 const check=(name,on)=>{const box=el('input',{type:'checkbox','aria-label':name});box.checked=on;return box;};
 const draw=()=>{
  const off=bellOff(me,role),rows=bellKinds({team:!soloStaff()}).map(([head,list],i)=>{
   const all=check(head,true),kinds=list.map(([key,name])=>({key,box:check(name,!off[key]),name})),n=el('span',{class:'rough-bell-n'});
   const inner=el('div',{class:'rough-bell-in',id:'rough-bell-in-'+i,hidden:true},kinds.map(k=>el('label',{},k.box,el('span',{text:k.name}))));
   const more=button('選ぶ',()=>{inner.hidden=!inner.hidden;more.textContent=inner.hidden?'選ぶ':'閉じる';more.setAttribute('aria-expanded',String(!inner.hidden));},{class:'rough-link-text','aria-expanded':'false','aria-controls':inner.id,'aria-label':head+'の種類を選ぶ'});
   const sync=()=>{const on=kinds.filter(k=>k.box.checked).length;all.checked=on>0;all.indeterminate=on>0&&on<kinds.length;n.textContent=on===kinds.length?'すべて':on?on+' / '+kinds.length:'なし';};
   // Pressed while only some are on, it takes them all.
   all.addEventListener('click',()=>{const some=kinds.some(k=>k.box.checked),every=kinds.every(k=>k.box.checked);for(const k of kinds)k.box.checked=!every||!some;sync();});
   for(const k of kinds)k.box.addEventListener('change',sync);
   sync();return {node:el('li',{},el('div',{class:'rough-bell-head'},el('label',{},all,el('strong',{text:head})),n,more),inner),kinds,sync};});
  const form=el('ul',{class:'rough-bell-kinds rough-column'},rows.map(r=>r.node)),status=el('span',{role:'status',class:'rough-saved'}),each=f=>rows.forEach(r=>{r.kinds.forEach(f);r.sync();});
  form.addEventListener('change',()=>{status.textContent='';});
  const save=button([icon('save'),' 通知を保存'],()=>{const was=bellOff(me,role);for(const r of rows)for(const k of r.kinds)if(!!was[k.key]===k.box.checked)setBellOff(me,role,k.key,!k.box.checked);kept.saved();status.textContent='✓ 保存しました';},{class:'primary'});
  const cancel=button('キャンセル',async()=>{const changed=kept.dirty();if(!await askLeave(changed?'保存せずに、入力を元に戻しますか？':'入力をやめますか？',changed))return;const was=bellOff(me,role);each(k=>{k.box.checked=!was[k.key];});kept.saved();status.textContent=changed?'入力を元に戻しました':'';});
  panel.replaceChildren(...pageHead('通知','鈴に出す通知を選びます。\n変わるのは、あなたの鈴だけです。\n\n① 出したい物にチェックを付けます。\n② 細かく分ける時は「選ぶ」を押します。\n③ 「通知を保存」を押します。\n\nチェックを外した通知は、鈴と鈴の数から消えます。\n「お知らせ」のほかは、ダッシュボードに残ります。'),
   form,el('div',{class:'root-setting-actions'},cancel,save,status));
  const kept=watchForm(form);
 };
 // The vendor's settings (見積もり・定期利用…) change what can come; 「見本を最初に戻す」 puts every kind back.
 for(const e of ['vendor-settings','rough-sample-reset'])addEventListener(e,()=>queueMicrotask(()=>panel.isConnected&&draw()));
 draw();return panel;
}

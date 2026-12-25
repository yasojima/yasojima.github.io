import {el,button} from './elements.js';
import {clipText,infoTip,popupFrame} from './rough-settings-view.js';
import {listFace} from './rough-face.js';
import {nameOf,staffNo} from './rough-staff.js';
import {md,WEEK} from './rough-shift-days.js';
import {subOf,stateOf,STATE,changedDays,deadlineOf,closeAt,isLate,periodShort} from './rough-shift-submit.js';

// 提出の一覧 (2026-12-23 本人): who has handed in the period and who has not, under 勤怠管理's 「提出済み 3/20人」. Not a window: it hangs from
// the button, and an outside press, × or Esc closes it. A row's 代わりに入力・直す opens シフトを代わりに入力 over it, so closing that comes back here.
// people(): the IDs in the order of the shifts' table; edit(who): opens that person's form; under(): the button; right(): the piece whose right
// edge it stands at. The caller draws it again after each paint (draw), as the button is a new one then.
const PANEL=760,GAP=10;
const day=s=>md(s)+' '+WEEK[new Date(s+'T12:00').getDay()];
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const tipOf=left=>'今は、'+(left?'まだ提出していない人が'+left+'人います。\n\n① まだの人の分は、「代わりに入力」で入れられます。\n② そろったら、上の「シフトを確定」を押します。\n\n確定した時にまだの人は、初期設定の形になります。':'全員が提出しています。\n\n上の「シフトを確定」を押すと、提出した形で確定します。')+'\n出した形を変える時は、「直す」を押します。\n\n「変えた日」は、初期設定と違う形で出した日の数です。';
const HEADS=[['No.','is-no'],['スタッフ','is-who'],['状態','is-state'],['提出した日時','is-when'],['変えた日','is-changed'],['メモ','is-note'],['操作','is-act']];
export function submitsPanel({people,edit,under,right,onShut}){
 let panel=null;
 const busy=()=>!!document.querySelector('dialog[open]');
 const outside=e=>{if(!panel||busy()||panel.contains(e.target)||under()?.contains(e.target)||e.target.closest?.('.local-toast'))return;shut();};
 const keys=e=>{if(e.key!=='Escape'||!panel||busy())return;e.preventDefault();e.stopPropagation();shut();under()?.focus();};
 const place=()=>{const at=under();if(!panel||!at?.isConnected)return;const f=popupFrame(),b=f.at(at.getBoundingClientRect()),r=f.at(right().getBoundingClientRect()),w=Math.min(PANEL,f.w-16),top=b.bottom+GAP;
  Object.assign(panel.style,{width:w+'px',left:Math.max(8,Math.min(r.right,f.w-8)-w)+'px',top:top+'px',maxHeight:Math.max(200,f.h-top-20)+'px'});};
 function shut(){if(!panel)return;panel.remove();panel=null;removeEventListener('pointerdown',outside,true);removeEventListener('keydown',keys,true);removeEventListener('resize',place);removeEventListener('scroll',place,true);onShut();}
 function row(who,o,today){
  const s=subOf(who,o.from),[text,color]=STATE[stateOf(who,o.from,today)],n=changedDays(who,o.from),name=nameOf(who),word=s?'直す':'代わりに入力';
  return el('tr',{'data-who':who},el('td',{class:'is-no',text:String(staffNo(who)??'—')}),el('th',{scope:'row',class:'is-who'},el('span',{class:'rough-submits-who'},listFace(name),clipText(name))),
   el('td',{},el('span',{class:'rough-bk-dot is-'+color},text)),el('td',{text:s?stamp(s.t):'—'}),el('td',{text:n?n+'日':'—'}),el('td',{class:'is-note'},s?.note?clipText(s.note):'—'),
   el('td',{class:'is-act'},button(word,()=>edit(who),{class:'rough-submits-act','aria-label':name+'：'+word})));
 }
 function draw(o,today){
  const top=panel?.querySelector('.rough-submits-list')?.scrollTop||0,first=!panel,old=panel;
  panel=el('section',{class:'rough-submits',role:'dialog','aria-label':periodShort(o)+' の提出',tabindex:'-1'},
   el('header',{},el('strong',{},periodShort(o)+' の提出',infoTip(tipOf(people().filter(w=>!subOf(w,o.from)).length),'シフトの提出の説明')),el('span',{class:isLate(o.from,today)?'is-over':'',text:'締め切り '+day(deadlineOf(o.from))+' '+closeAt(o.from).replace(/^0/,'')}),
    button('×',()=>{shut();under()?.focus();},{class:'rough-submits-x','aria-label':'閉じる'})),
   el('div',{class:'rough-submits-list'},el('table',{},el('thead',{},el('tr',{},HEADS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),el('tbody',{},people().map(w=>row(w,o,today))))));
  if(old)old.replaceWith(panel);else document.body.append(panel);
  place();panel.querySelector('.rough-submits-list').scrollTop=top;
  if(first){addEventListener('pointerdown',outside,true);addEventListener('keydown',keys,true);addEventListener('resize',place);addEventListener('scroll',place,true);panel.focus({preventScroll:true});}
 }
 return {draw,shut,isOpen:()=>!!panel};
}

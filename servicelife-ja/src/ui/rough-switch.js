// The switch of every section (2026-12-16 本人「スイッチめっちゃいい」): a short list's choices side by side, pressed once, in
// place of a list to open. The select stays underneath as the value, so saving, checks and 変更の確認 do not change.
import {el,button} from './elements.js';

const proto=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
// Words that fit one line of a half-wide field (292px). Longer or longer-growing lists (staff, vehicles) stay lists.
const wide=t=>[...t].reduce((n,c)=>n+(/[ -~]/.test(c)?8:13),0);
export const fits=(list,short={})=>{const o=[...list.options].filter(x=>x.value!==''||x.text!=='選んでください');
 return o.length>1&&o.length<6&&o.reduce((n,x)=>n+wide(short[x.text]||x.text)+16,6)<=292;};

export function asSwitch(list,name,short={}){
 if(list.switched)return;list.switched=true;
 const blank=o=>o.value===''&&o.text==='選んでください',box=el('span',{class:'rough-press',role:'group','aria-label':name||list.getAttribute('aria-label')||''});
 const mark=()=>[...box.children].forEach(b=>{const on=b.value===proto.get.call(list);b.setAttribute('aria-pressed',String(on));b.disabled=list.disabled||!!b.off;});
 // Pressed again, an answer that may stay empty (はい・いいえ of a checklist) is taken back.
 const press=o=>{const back=o.value===proto.get.call(list);if(back&&![...list.options].some(blank))return;proto.set.call(list,back?'':o.value);list.dispatchEvent(new Event('input',{bubbles:true}));list.dispatchEvent(new Event('change',{bubbles:true}));mark();};
 const draw=()=>{box.replaceChildren(...[...list.options].filter(o=>!blank(o)).map(o=>{const b=button(short[o.text]||o.text,()=>press(o),{class:'is-'+(o.value||'none'),title:o.text});b.value=o.value;b.off=o.disabled;return b;}));mark();};
 Object.defineProperty(list,'value',{configurable:true,get(){return proto.get.call(this);},set(v){proto.set.call(this,v);mark();}});
 new MutationObserver(draw).observe(list,{childList:true,attributes:true,attributeFilter:['disabled']});
 list.addEventListener('change',mark);draw();list.hidden=true;list.after(box);
}
// A list that stays a list: what the vendor adds to (部署), or a narrow cell.
export const asList=list=>{list.switched=true;return list;};
// For a select being made: it turns into a switch once it stands in its field, when its choices fit.
export function sw(list,short){
 const turn=()=>{if(list.parentNode&&!list.switched&&fits(list,short))asSwitch(list,list.getAttribute('aria-label')||list.closest('[data-field]')?.dataset.field||'',short);};
 queueMicrotask(()=>list.parentNode?turn():requestAnimationFrame(turn));
 return list;
}

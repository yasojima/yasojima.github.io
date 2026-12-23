// A number of people typed by hand (2026-12-20 本人「人数もこんなに全部プルダウンする必要ねえ…入力フォームにしとけよ」): pressed, what
// is in it is selected, so the digits typed replace it. It takes full-width digits too, as a Japanese input method gives them, and
// ↑↓ move it by one. {node, input, value: '' or the number as text}. max: the largest number it takes.
import {el} from './elements.js';

const digits=(t,max)=>t.normalize('NFKC').replace(/\D/g,'').slice(0,String(max).length);
export function countBox(value,label,{empty='—',unit='人',max=99}={}){
 const input=el('input',{type:'text',inputmode:'numeric',autocomplete:'off','aria-label':label,placeholder:empty});
 const node=el('span',{class:'rough-count'},input,el('span',{class:'rough-count-unit','aria-hidden':'true',text:unit}));
 const read=()=>{const n=digits(input.value,max);return n===''?'':String(Number(n));};
 const write=v=>{input.value=v===''||v==null?'':String(v);};
 const tidy=()=>{const v=read();if(input.value!==v)input.value=v;};
 write(value);
 input.addEventListener('focus',()=>input.select());
 input.addEventListener('input',e=>{if(!e.isComposing)tidy();});
 for(const t of ['compositionend','blur'])input.addEventListener(t,tidy);
 input.addEventListener('keydown',e=>{const step={ArrowUp:1,ArrowDown:-1}[e.key];if(!step||e.isComposing||e.keyCode===229)return;
  e.preventDefault();write(Math.min(max,Math.max(0,Number(read()||0)+step)));input.select();input.dispatchEvent(new Event('input',{bubbles:true}));});
 // A press anywhere in the box, 「人」 too, selects the number.
 node.addEventListener('mousedown',e=>{e.preventDefault();input.focus();input.select();});
 return {node,input,get value(){return read();},set value(v){write(v);}};
}

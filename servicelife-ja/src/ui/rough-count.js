// A number of people typed by hand (2026-12-20 本人「人数もこんなに全部プルダウンする必要ねえ…入力フォームにしとけよ」): pressed, what
// is in it is selected, so the digits typed replace it. It takes full-width digits too, as a Japanese input method gives them, and
// ↑↓ move it by one. {node, input, value: '' or the number as text}. max: the largest number it takes.
// What it cannot take (a minus, a decimal, over max, words) stays as typed, in red with the reason, and the window's 保存 does nothing until
// it is put right: a box never turns it into another number by itself. value gives it as typed then, so a caller that draws its rows
// again keeps it.
import {el} from './elements.js';

const plain=t=>t.normalize('NFKC').replace(/[−‐‑–—―ー]/g,'-').replace(/\s/g,'').replace(/^(\d{1,3})((?:,\d{3})+)$/,(_,a,b)=>a+b.replaceAll(',',''));
const wrong=(t,max)=>t===''?'':/^-/.test(t)?'マイナスの数は入れられません。':/^\d*\.\d*$/.test(t)?'小数は入れられません。':!/^\d+$/.test(t)?'数字だけを入れてください。':Number(t)>max?max+'までの数を入れてください。':'';
// The reason of each box, for the check below.
const reasons=new WeakMap();
export function countBox(value,label,{empty='—',unit='人',max=99}={}){
 const input=el('input',{type:'text',inputmode:'numeric',autocomplete:'off','aria-label':label,placeholder:empty});
 const node=el('span',{class:'rough-count'},input,el('span',{class:'rough-count-unit','aria-hidden':'true',text:unit}));
 const read=()=>{const t=plain(input.value);return t===''||wrong(t,max)?t:String(Number(t));};
 let said=false;
 // Under the box when it is in a field; a box in a table of them has the red line, and the reason at the top of the window on 保存.
 const mark=()=>{const why=wrong(plain(input.value),max),field=node.closest('.root-setting-field');reasons.set(input,why);
  if(field?.setError){if(why||said)field.setError(why);}else input.classList.toggle('is-invalid',!!why);
  said=!!why;input.setAttribute('aria-invalid',String(!!why));};
 const write=v=>{input.value=v===''||v==null?'':String(v);mark();};
 const tidy=()=>{const v=read();if(!wrong(v,max)&&input.value!==v)input.value=v;mark();};
 write(value);
 input.addEventListener('focus',()=>input.select());
 input.addEventListener('input',e=>{if(!e.isComposing)tidy();});
 for(const t of ['compositionend','blur'])input.addEventListener(t,tidy);
 input.addEventListener('keydown',e=>{const step={ArrowUp:1,ArrowDown:-1}[e.key];if(!step||e.isComposing||e.keyCode===229)return;
  e.preventDefault();write(Math.min(max,Math.max(0,(Number(read())||0)+step)));input.select();input.dispatchEvent(new Event('input',{bubbles:true}));});
 // A press anywhere in the box, 「人」 too, selects the number.
 node.addEventListener('mousedown',e=>{e.preventDefault();input.focus();input.select();});
 return {node,input,get value(){return read();},set value(v){write(v);}};
}
// 保存 of a window with a box still wrong: stopped here, for every window that has one.
document.addEventListener('click',e=>{
 const box=e.target.closest?.('dialog>footer>.primary')?.closest('dialog'),bad=box&&[...box.querySelectorAll('.rough-count>input:not(:disabled)')].find(x=>reasons.get(x));if(!bad)return;
 e.preventDefault();e.stopImmediatePropagation();
 const top=box.querySelector('.rough-error'),inField=!!bad.closest('.root-setting-field')?.setError;
 if(top){top.textContent=inField?'入力を確認してください。':bad.getAttribute('aria-label')+'：'+reasons.get(bad);top.hidden=false;}
 bad.focus();
},true);

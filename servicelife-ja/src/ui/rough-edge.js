import {el} from './elements.js';

// The line between two columns, moved left and right by hand: the same as the edge of スキマくんAI's column (rough-ai-assistant.js), as a
// part for any screen (14番, 12-25 本人「どのページもそう」). The width is the person's own: kept on this device, and a double click gives
// back the first one. Arrow keys move it too.
// box: the column. side: which of its edges is dragged ('right', or 'left' for a column on the right of the screen). min, max: numbers,
// or functions read at the time. set(width | null): puts the width on the page; null is the first width (the stylesheet's own).
export function columnEdge(box,{name,key,side='right',min=200,max=560,set}){
 const at=v=>typeof v==='function'?v():v,clamp=w=>Math.round(Math.max(at(min),Math.min(at(max),w)));
 const save=w=>{try{w==null?localStorage.removeItem(key):localStorage.setItem(key,String(w));}catch{/* kept until reload */}};
 const kept=()=>{try{return +localStorage.getItem(key)||0;}catch{return 0;}};
 const node=el('div',{class:'rough-edge is-'+side,role:'separator',tabindex:'0','aria-orientation':'vertical','aria-label':name+'の幅',title:name+'の幅を変える'});
 // The review's 画面サイズ draws the page smaller: the pointer moves in screen pixels, the width is the page's.
 const now=()=>{const r=box.getBoundingClientRect(),scale=r.width/box.offsetWidth||1;return {w:r.width/scale,scale};};
 const put=w=>{w=clamp(w);set(w);return w;};
 node.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();node.setPointerCapture(e.pointerId);
  const x0=e.clientX,{w:w0,scale}=now(),way=side==='right'?1:-1;let w=w0,moved=false;document.body.classList.add('rough-edge-drag');node.classList.add('is-held');
  const move=ev=>{moved=true;w=put(w0+way*(ev.clientX-x0)/scale);};
  const up=()=>{for(const [k,f] of [['pointermove',move],['pointerup',up],['pointercancel',up]])node.removeEventListener(k,f);
   document.body.classList.remove('rough-edge-drag');node.classList.remove('is-held');if(moved)save(w);};
  node.addEventListener('pointermove',move);node.addEventListener('pointerup',up);node.addEventListener('pointercancel',up);});
 node.addEventListener('dblclick',()=>{set(null);save(null);});
 node.addEventListener('keydown',e=>{const d={ArrowLeft:-16,ArrowRight:16}[e.key];if(!d)return;e.preventDefault();save(put(now().w+(side==='right'?d:-d)));});
 // The kept width, once the column stands on the page (its limits are read from there).
 requestAnimationFrame(()=>{if(node.isConnected&&kept())put(kept());});
 return node;
}

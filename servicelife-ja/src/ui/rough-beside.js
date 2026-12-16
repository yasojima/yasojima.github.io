// Shared by every section (first made for 勤怠管理): the small window beside what was pressed.
import {askLeave} from './rough-settings-view.js';

const values=box=>[...box.querySelectorAll('input,select,textarea')].map(x=>x.type==='checkbox'||x.type==='radio'?x.checked:x.value).join('|');

// open() opens a roughDialog; it is placed beside the anchor. Esc, ×, キャンセル, 閉じる and a press outside close it, and only
// a changed window asks first. Its head is also a handle: held, the window goes where it is taken, when it hides what is under it. Returns the window (null when open() opened none).
export function openBeside(anchor,open,prepare){
 const before=new Set(document.querySelectorAll('dialog.rough-dialog'));open();
 const box=[...document.querySelectorAll('dialog.rough-dialog')].find(d=>!before.has(d));if(!box)return null;
 box.classList.add('is-beside');prepare?.(box);
 const first=values(box);let asking=false;
 const leave=async e=>{e.preventDefault();e.stopImmediatePropagation();if(asking)return;if(values(box)!==first){asking=true;const yes=await askLeave('保存せずに閉じますか？',true);asking=false;if(!yes)return;}box.close();};
 box.addEventListener('click',e=>{const r=box.getBoundingClientRect(),out=e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
  if(out||e.target.closest('.close')||['キャンセル','閉じる'].includes(e.target.closest('footer button:not(.primary)')?.textContent))leave(e);},true);
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing)leave(e);},true);
 let moved=null;
 const r=anchor.getBoundingClientRect(),put=()=>{if(moved)return place(moved.x,moved.y);const w=box.offsetWidth,h=box.offsetHeight,W=innerWidth,H=innerHeight,right=r.right+8+w<=W-12;
  box.style.left=Math.max(12,right?r.right+8:r.left-8-w)+'px';box.style.top=Math.max(12,Math.min(r.top-12,H-h-12))+'px';};
 // It may go past the edges as far as its head can still be taken.
 const place=(x,y)=>{moved={x:Math.max(120-box.offsetWidth,Math.min(x,innerWidth-120)),y:Math.max(0,Math.min(y,innerHeight-56))};box.style.left=moved.x+'px';box.style.top=moved.y+'px';};
 const head=box.querySelector(':scope>header');
 head?.addEventListener('pointerdown',e=>{
  if(e.button||innerWidth<=600||e.target.closest('button,a,[role=button],.rough-tip'))return;
  e.preventDefault();const x=e.clientX-box.offsetLeft,y=e.clientY-box.offsetTop;head.setPointerCapture(e.pointerId);box.classList.add('is-moving');
  const go=m=>place(m.clientX-x,m.clientY-y),end=()=>{box.classList.remove('is-moving');head.removeEventListener('pointermove',go);};
  head.addEventListener('pointermove',go);head.addEventListener('lostpointercapture',end,{once:true});});
 put();const watch=new ResizeObserver(put);watch.observe(box);anchor.classList.add('is-opened');
 box.addEventListener('close',()=>{watch.disconnect();anchor.classList.remove('is-opened');},{once:true});
 return box;
}

// Shared by every section (first made for 勤怠管理): the small window beside what was pressed.
import {askLeave} from './rough-settings-view.js';
import {frame} from './rough-steady.js';

const values=box=>[...box.querySelectorAll('input,select,textarea')].map(x=>x.type==='checkbox'||x.type==='radio'?x.checked:x.value).join('|');

// open() opens a roughDialog; it is placed beside the anchor. Esc, ×, キャンセル, 閉じる and a press outside close it, and only
// a changed window asks first; Esc with a calendar open closes that alone. Its head is also a handle: held, the window goes where it is taken, when it hides what is under it. Returns the window (null when open() opened none).
// under: right below the anchor, their right edges in line (a button of the head).
export function openBeside(anchor,open,prepare,{under=false}={}){
 const before=new Set(document.querySelectorAll('dialog.rough-dialog'));open();
 const box=[...document.querySelectorAll('dialog.rough-dialog')].find(d=>!before.has(d));if(!box)return null;
 box.classList.add('is-beside');prepare?.(box);
 let first=values(box),asking=false;box.addEventListener('rough-settled',()=>{first=values(box);});
 const leave=async e=>{e.preventDefault();e.stopImmediatePropagation();if(asking)return;if(values(box)!==first){asking=true;const yes=await askLeave('保存せずに閉じますか？',true);asking=false;if(!yes)return;}box.close();};
 box.addEventListener('click',e=>{const r=box.getBoundingClientRect(),out=e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
  if(out||e.target.closest('.close')||['キャンセル','閉じる'].includes(e.target.closest('footer button:not(.primary)')?.textContent))leave(e);},true);
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!box.querySelector('.rough-date.is-open,.rough-tform-pop:not([hidden])'))leave(e);},true);
 // Placed again only until it is first worked in: after that its top stays, and a longer window scrolls inside (rough-steady.js).
 // With a switch in it, it opens a little higher, so what the switch adds has room.
 let moved=null,held=false;const f=frame(),gap=12*f.scale;
 const hold=()=>{held=true;};box.addEventListener('pointerdown',hold,{capture:true,once:true});box.addEventListener('keydown',hold,{capture:true,once:true});
 const r=anchor.getBoundingClientRect(),put=()=>{if(moved)return place(moved.x,moved.y);if(held)return;
  const w=box.offsetWidth*f.scale,h=box.offsetHeight*f.scale,room=box.querySelector('.rough-press')?96*f.scale:0,right=r.right+8+w<=f.right-gap;
  const top=Math.max(f.top+gap,Math.min(r.top-gap,f.bottom-h-room-gap));
  const y=under?r.bottom+8*f.scale:top;box.style.left=Math.max(f.left+gap,under?r.right-w:right?r.right+8:r.left-8-w)+'px';box.style.top=y+'px';box.style.maxHeight=(f.bottom-y-gap)/f.scale+'px';};
 // It may go past the edges as far as its head can still be taken.
 const place=(x,y)=>{box.style.maxHeight='';moved={x:Math.max(f.left+120-box.offsetWidth*f.scale,Math.min(x,f.right-120)),y:Math.max(f.top,Math.min(y,f.bottom-56))};box.style.left=moved.x+'px';box.style.top=moved.y+'px';};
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

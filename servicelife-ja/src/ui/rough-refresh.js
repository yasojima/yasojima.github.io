import {el,button} from './elements.js';
import {line} from './rough-chat-parts.js';
import {toast} from './rough-settings-view.js';
import {clockHM} from './rough-staff.js';
import {NOW_AT} from './rough-bookings-view.js';

// 更新 (2026-12-16 本人「サーバーで詰まっちゃった時に、強制的に読み込むっていう手動で取り込む方法がないと…どのセクションにおいても」):
// one part, just right of the bell on every screen and for every role, so the bell never stands at the end of the head
// (2026-12-25 本人). ServiceTitan's dispatch board also refreshes by itself and has a Refresh icon at the top that keeps the
// filters (https://help.servicetitan.com/docs/dispatch-board-faq-1 ). Its tooltip says when the page last read its records.
// In production it asks the server; the sample draws the screen again from this tab's records.
const TURN=600;
let turning=0;

// What the person was looking at stays: every box of the page scrolled down or sideways goes back to where it was (some
// screens place themselves a moment after they are drawn, so once more then).
function keepPlaces(){
 const page=document.scrollingElement,y=page.scrollTop,x=page.scrollLeft,all=()=>[...document.querySelectorAll('main *')],key=n=>n.tagName+'|'+(n.classList[0]||'');
 const seen=new Map(),kept=[];
 for(const n of all()){const k=key(n),i=seen.get(k)||0;seen.set(k,i+1);if(n.scrollTop||n.scrollLeft)kept.push([k,i,n.scrollTop,n.scrollLeft]);}
 const back=()=>{const now=new Map();for(const n of all()){const k=key(n);if(!now.has(k))now.set(k,[]);now.get(k).push(n);}
  for(const [k,i,top,left] of kept){const n=now.get(k)?.[i];if(n){n.scrollTop=top;n.scrollLeft=left;}}page.scrollTop=y;page.scrollLeft=x;};
 return ()=>{back();requestAnimationFrame(()=>requestAnimationFrame(back));};
}

// For a screen without its own way to draw itself again: it is opened again in its place and its filters are filled in as they
// were. What is being written is never drawn over (a form not saved yet answers beforeunload, rough-settings-view.js).
const FIELDS='main :is(input,select,textarea)';
const asked=()=>{const seen=new Map();return [...document.querySelectorAll(FIELDS)].map(n=>{const k=[n.tagName,n.type,n.name,n.getAttribute('aria-label')].join('|'),i=seen.get(k)||0;seen.set(k,i+1);return [k+'|'+i,n,n.type==='checkbox'||n.type==='radio'?n.checked:n.value];});};
export const drawAgain=draw=>async()=>{
 if(!dispatchEvent(new Event('beforeunload',{cancelable:true})))return;
 const before=asked();await draw();
 // Each one is looked for anew: filling one in can draw the others again.
 for(const [key,,value] of before){const [,node,now]=asked().find(([k])=>k===key)||[];
  if(!node||now===value||node.type==='file')continue;
  if(typeof value==='boolean')node.checked=value;else node.value=value;
  for(const type of ['input','change'])node.dispatchEvent(new Event(type,{bubbles:true}));
  node.closest('form.admin-filter')?.requestSubmit();}
};

// read: reads the records again and draws the screen (its filters stay). after: what else is counted from them (the bell).
export function refreshButton(read,after=()=>{}){
 const time=el('span',{class:'rough-refresh-time'}),node=button([line('refresh')],async()=>{
  if(Date.now()<turning)return;
  turning=Date.now()+TURN;node.classList.add('is-turning');setTimeout(()=>node.classList.remove('is-turning'),TURN);
  const back=keepPlaces();
  try{if(navigator.onLine===false)throw new Error('offline');await read();back();after();say();}
  catch{toast('読み込めませんでした。インターネットのつながりを確かめて、もう一度押してください。');}
 },{class:'rough-refresh',title:'最新の内容を読み込む'});
 const say=()=>{const t=clockHM(NOW_AT);time.textContent=t+' 更新';node.title='最後の更新 '+t;node.setAttribute('aria-label','更新（'+t+'に読み込んだ内容）');};
 say();
 if(Date.now()<turning){node.classList.add('is-turning');setTimeout(()=>node.classList.remove('is-turning'),turning-Date.now());}
 return node;
}

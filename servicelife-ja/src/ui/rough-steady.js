// A window stays where it is while it is worked in (2026-12-16 本人「このスイッチの座標が変わるのがちょっと使いづらい」): from the
// first press or key inside it, its top is fixed. What a choice adds or takes away is below, and a longer window scrolls inside.

// The area the screen is shown in, and its scale (the review's 画面サイズ shrinks the page into a box).
export function frame(){
 const s=getComputedStyle(document.documentElement),n=k=>parseFloat(s.getPropertyValue(k))||0;
 if(!document.documentElement.classList.contains('vp-sim'))return {left:0,top:0,right:innerWidth,bottom:innerHeight,scale:1};
 return {left:n('--vp-left'),top:16,right:innerWidth-n('--vp-right'),bottom:innerHeight-n('--vp-bottom'),scale:n('--vp-scale')||1};
}
const held=new Set();
function hold(e){
 const box=e.target.closest?.('dialog.rough-dialog');if(!box||held.has(box)||box.classList.contains('is-beside')||!box.matches(':modal'))return;
 const r=box.getBoundingClientRect(),f=frame();held.add(box);
 Object.assign(box.style,{top:r.top+'px',bottom:'auto',marginTop:'0',marginBottom:'0',transformOrigin:'50% 0',maxHeight:(f.bottom-r.top)/f.scale-24+'px'});
 box.addEventListener('close',()=>held.delete(box),{once:true});
}
addEventListener('pointerdown',hold,true);addEventListener('keydown',hold,true);
addEventListener('resize',()=>{for(const box of held)for(const k of ['top','bottom','marginTop','marginBottom','transformOrigin','maxHeight'])box.style[k]='';held.clear();});

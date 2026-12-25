import {el,button,icon} from './elements.js';
import {popupFrame} from './rough-settings-view.js';

// A filter in the row above a screen: 「担当　すべて ⌄」, pressed for a list with a search, any number of ✓ and すべて (Jobber's Team
// and Status filters above its schedule). list() gives the choices now: {v,label,face,head}; set(values) gets the chosen
// ones (an empty set is すべて). on: the values chosen from the start. The list stays open while choosing; a press outside or Esc closes it.
export function filterChip(name,list,set,{find=false,on=[]}={}){
 const chosen=new Set(on),word=el('strong'),node=button([el('span',{text:name}),word,icon('chevron-down')],()=>panel?shut():show(),{class:'rough-chip-filter','aria-haspopup':'dialog','aria-expanded':'false'});
 let panel=null;
 const mark=()=>{const on=list().filter(x=>chosen.has(x.v));word.textContent=!on.length?'すべて':on.length===1?on[0].label:on.length+'つ';node.classList.toggle('is-on',!!on.length);node.classList.toggle('is-many',on.length>1);node.setAttribute('aria-label',name+'：'+word.textContent);node.title=on.map(x=>x.label).join('・');};
 // Side by side with too little room, a word cut to 「お客様の…」 says less than how many are chosen (the names are in the note on hover).
 const isCut=()=>word.scrollWidth>word.clientWidth,count=()=>{word.textContent=chosen.size+'つ';node.classList.add('is-many');};
 const changed=()=>{mark();set(new Set(chosen));};
 function shut(){if(!panel)return;panel.remove();panel=null;node.setAttribute('aria-expanded','false');removeEventListener('pointerdown',outside,true);removeEventListener('keydown',keys,true);removeEventListener('resize',shut);}
 const outside=e=>{if(!panel.contains(e.target)&&!node.contains(e.target))shut();},keys=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut();node.focus();}};
 function show(){
  const search=find?el('input',{type:'search',placeholder:'名前で検索','aria-label':name+'を名前で検索'}):null,box=el('div',{class:'rough-chip-list',role:'group','aria-label':name});
  const clear=button('すべて',()=>{chosen.clear();changed();draw();},{class:'rough-chip-all'});
  const draw=()=>{const q=(search?.value||'').trim().toLowerCase();clear.setAttribute('aria-pressed',String(!chosen.size));
   const shown=list().filter(x=>!q||x.label.toLowerCase().includes(q));
   box.replaceChildren(...shown.map(x=>{const b=button([x.face||null,el('span',{class:'rough-clip',text:x.label}),el('i',{'aria-hidden':'true',text:'✓'})],()=>{chosen.has(x.v)?chosen.delete(x.v):chosen.add(x.v);changed();b.setAttribute('aria-pressed',String(chosen.has(x.v)));clear.setAttribute('aria-pressed',String(!chosen.size));},{'aria-pressed':String(chosen.has(x.v))});return b;}),
    ...shown.length?[]:[el('p',{text:'見つかりません'})]);};
  search?.addEventListener('input',draw);draw();
  panel=el('div',{class:'rough-chip-panel',role:'dialog','aria-label':name+'で絞り込む'},search,clear,box);
  document.body.append(panel);node.setAttribute('aria-expanded','true');
  const f=popupFrame(),r=f.at(node.getBoundingClientRect()),row=f.at(node.parentElement.getBoundingClientRect()),top=r.bottom+6;
  // Within the row it belongs to, so its right end is neither past the table nor under the scroll bar.
  panel.style.left=Math.max(8,Math.min(r.left,Math.max(r.right,Math.min(row.right,f.w-8))-panel.offsetWidth))+'px';panel.style.top=top+'px';panel.style.maxHeight=Math.max(160,f.h-top-12)+'px';
  addEventListener('pointerdown',outside,true);addEventListener('keydown',keys,true);addEventListener('resize',shut);
  if(search&&matchMedia('(hover:hover)').matches)search.focus();
 }
 mark();return Object.assign(node,{shut,mark,isCut,count});
}

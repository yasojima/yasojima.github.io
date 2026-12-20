// The date field of every section (2026-12-20 本人): a press anywhere on it opens a small calendar, and the year, month and day can
// be typed. Chrome's own date field takes no digits while a Japanese input method is on (they go to the method and are lost), and
// opens only from its small mark. The date input stays underneath as the value, so saving, checks and listeners do not change.
import {el,button} from './elements.js';
import {frame} from './rough-steady.js';
import {monthPane} from './rough-day-picker.js';

const proto=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
const pad=(n,l=2)=>String(n).padStart(l,'0'),iso=(y,m,d)=>pad(y,4)+'-'+pad(m)+'-'+pad(d);
const real=(y,m,d)=>{const x=new Date(y,m-1,d,12);return y>=1000&&x.getMonth()===m-1&&x.getDate()===d;};
const dateOf=v=>new Date(v+'T12:00'),digits=t=>t.normalize('NFKC').replace(/\D/g,'');
let shut=null;

// today: 'YYYY-MM-DD', the green circle; off('YYYY-MM-DD'): a day that cannot be pressed in the calendar. 今日 takes today, リセット puts
// back the date (or the blank) the window opened with.
export function dateBox(input,{today,off}){
 const part=(name,max,most)=>Object.assign(el('input',{type:'text',inputmode:'numeric',autocomplete:'off',class:'rough-date-part'+(max===4?' is-year':''),'aria-label':name,placeholder:name}),{max,most});
 const year=part('年',4),month=part('月',2,12),day=part('日',2,31),parts=[year,month,day],slash=()=>el('span',{class:'rough-date-slash','aria-hidden':'true',text:'/'});
 const box=el('div',{class:'rough-date',role:'group'},year,slash(),month,slash(),day,input);
 Object.assign(input,{tabIndex:-1});input.setAttribute('aria-hidden','true');
 let pop=null,pane=null;const first=proto.get.call(input);
 const value=()=>proto.get.call(input),num=p=>Number(digits(p.value));
 const fill=()=>{const v=value().split('-');parts.forEach((p,i)=>{p.value=p.kept=v[i]||'';});};
 const typed=()=>{let y=num(year);if(y&&y<100)y+=2000;if(!y&&num(month)&&num(day))y=Number((value()||input.min||today).slice(0,4));return real(y,num(month),num(day))?iso(y,num(month),num(day)):'';};
 const set=v=>{const same=v===value();proto.set.call(input,v);if(v)fill();if(!same)for(const t of ['input','change'])input.dispatchEvent(new Event(t,{bubbles:true}));if(pop)pane.show(v&&dateOf(v));};
 // wrong: something is written and it is no date (2月31日).
 const commit=()=>{parts.forEach(tidy);const v=typed();input.wrong=!v&&parts.some(p=>p.value);set(v);};
 const tidy=p=>{const n=digits(p.value);p.value=n?pad(Number(n),p===year?1:2):/\S/.test(p.value)?p.kept||'':'';p.kept=p.value;};
 const go=(p,way)=>{const to=parts[parts.indexOf(p)+way];if(to){to.focus();to.select();to.fresh=true;}return to;};
 parts.forEach(p=>{
  p.addEventListener('focus',()=>p.select());
  p.addEventListener('blur',()=>tidy(p));
  p.addEventListener('compositionend',()=>{if(document.activeElement!==p)tidy(p);});
  p.addEventListener('change',e=>e.stopPropagation());
  p.addEventListener('paste',e=>{const m=e.clipboardData.getData('text').normalize('NFKC').match(/(\d{4})\D?(\d{1,2})\D?(\d{1,2})/);if(!m)return;e.preventDefault();[year.value,month.value,day.value]=m.slice(1);commit();});
  p.addEventListener('input',e=>{e.stopPropagation();
   // What the input method hands over as the last part is left is not typed here: nothing was pressed since.
   if(p.fresh){p.value=p.kept;p.select();return;}
   const n=digits(p.value);
   // Full, or no second digit can follow (4月, 5日): on to the next part, as in the browser's own field.
   if(n.length>=p.max||p.most&&Number(n)*10>p.most||n&&/[/.\-\u3002\u30fb\uff0f\uff0d\u30fc]$/.test(p.value)){p.value=n.slice(0,p.max);if(!go(p,1)){tidy(p);commit();p.select();p.fresh=true;}}
   else if(!e.isComposing&&p.value!==n)p.value=n;
   if(pop){const v=typed();pane.show(v&&dateOf(v));}});
  p.addEventListener('keydown',e=>{p.fresh=false;if(e.isComposing||e.keyCode===229)return;
   const step={ArrowUp:1,ArrowDown:-1}[e.key],way={ArrowRight:1,ArrowLeft:-1}[e.key];
   if(e.key==='ArrowDown'&&e.altKey){e.preventDefault();show();}
   else if(step){e.preventDefault();const n=num(p);p.value=p===year?String((n||Number((input.min||today).slice(0,4)))+(n?step:0)):pad(n?((n-1+step+p.most)%p.most)+1:step>0?1:p.most);commit();p.select();}
   else if(way){e.preventDefault();go(p,way);}
   else if(e.key==='Backspace'&&!p.value){e.preventDefault();go(p,-1);}
   else if(e.key==='Enter'){commit();p.select();shut?.();}});});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop&&!e.isComposing){e.preventDefault();e.stopPropagation();shut();}});
 box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget)){commit();if(pop)shut();}});
 // A press beside the numbers, or on an empty field, starts at the month: 1215 is the whole date, as the year seldom changes.
 let mouse=true;
 box.addEventListener('pointerdown',e=>{mouse=e.pointerType==='mouse';if(pop?.contains(e.target)){e.preventDefault();return;}
  if(input.disabled)return;e.preventDefault();if(mouse){const p=parts.includes(e.target)&&parts.some(x=>x.value)?e.target:month;p.focus();p.select();}});
 box.addEventListener('mousedown',e=>e.preventDefault());
 box.addEventListener('click',e=>{if(!input.disabled&&!pop&&!e.composedPath().some(x=>x.classList?.contains('rough-date-pop')))show();});

 function show(){shut?.();const take=v=>{input.wrong=false;set(v);fill();shut?.();if(mouse){const p=v?day:month;p.focus();p.select();}},out=s=>!!(input.min&&s<input.min||input.max&&s>input.max||off?.(s)),of=d=>iso(d.getFullYear(),d.getMonth()+1,d.getDate());
  const act=(word,run,attrs)=>button(word,run,{class:'rough-pick-act',...attrs});
  pane=monthPane({at:dateOf(typed()||(input.min>today?input.min:today)),today,isShown:d=>of(d)===typed(),go:d=>take(of(d)),off:d=>out(of(d)),
   acts:[act('今日',()=>take(today),out(today)?{disabled:true}:{}),act('リセット',()=>take(first))]});
  pop=el('div',{class:'rough-pick rough-date-pop',role:'dialog','aria-label':'日付を選ぶ',popover:'manual'},...pane.nodes);box.append(pop);pop.showPopover();box.classList.add('is-open');
  // In the top layer, so no window cuts it: placed on the screen, at the scale the page is shown in.
  const f=frame(),r=box.getBoundingClientRect(),w=pop.offsetWidth*f.scale,h=pop.offsetHeight*f.scale,under=r.bottom+6+h<=f.bottom-8||r.top-6-h<f.top+8;
  Object.assign(pop.style,{scale:f.scale===1?'':String(f.scale),transformOrigin:'0 0',left:Math.max(f.left+8,Math.min(r.left,f.right-w-8))+'px',...(under?{top:Math.min(r.bottom+6,Math.max(f.top+8,f.bottom-8-h))+'px'}:{bottom:'auto',top:r.top-6-h+'px'})});
  const away=e=>{if(!box.contains(e.target))shut();},scrolled=e=>{if(!pop?.contains(e.target))shut();};
  addEventListener('pointerdown',away,true);addEventListener('scroll',scrolled,true);addEventListener('resize',scrolled);
  shut=()=>{removeEventListener('pointerdown',away,true);removeEventListener('scroll',scrolled,true);removeEventListener('resize',scrolled);pop?.remove();pop=null;shut=null;box.classList.remove('is-open');};
 }
 Object.defineProperty(input,'value',{configurable:true,get(){return value();},set(v){proto.set.call(this,v);input.wrong=false;fill();}});
 input.addEventListener('change',()=>{if(value())fill();});
 input.focus=()=>{month.focus();month.select();};
 const able=()=>parts.forEach(x=>{x.disabled=input.disabled;});new MutationObserver(able).observe(input,{attributes:true,attributeFilter:['disabled']});able();fill();
 return box;
}

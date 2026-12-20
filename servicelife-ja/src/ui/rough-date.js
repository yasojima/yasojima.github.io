// The date and time fields of every section (2026-12-20 本人): a press anywhere on one opens a small calendar (or a list of times),
// and the numbers can be typed. Chrome's own fields take no digits while a Japanese input method is on (they go to the method and
// are lost), and open only from their small mark. The browser's input stays underneath as the value, so saving, checks and
// listeners do not change. field() (rough-settings-view.js) puts its inputs through dressed(); elsewhere dateBox / timeBox is called.
import {el,button} from './elements.js';
import {frame} from './rough-steady.js';
import {monthPane} from './rough-day-picker.js';
import {TODAY} from './rough-assets.js';

const proto=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
const pad=(n,l=2)=>String(n).padStart(l,'0'),iso=(y,m,d)=>pad(y,4)+'-'+pad(m)+'-'+pad(d);
const real=(y,m,d)=>{const x=new Date(y,m-1,d,12);return y>=1000&&x.getMonth()===m-1&&x.getDate()===d;};
const dateOf=v=>new Date(v+'T12:00'),digits=t=>t.normalize('NFKC').replace(/\D/g,'');
let shut=null;

// parts: [name, digits, low, most]; split: the value's pieces; typed(parts' numbers, value): a value, or '' when it is none; home:
// the part a press beside the numbers starts at; pasted: the pieces in a text; list({take,value,typed}): what opens.
function numberBox(input,{cls,sep,home,split,typed:read,pasted,empty,list,label}){
 const parts=cls.parts.map(([name,max,low,most])=>Object.assign(el('input',{type:'text',inputmode:'numeric',autocomplete:'off',class:'rough-date-part'+(max===4?' is-year':''),'aria-label':name,placeholder:name}),{max,low,most}));
 const box=el('div',{class:'rough-date'+(cls.name?' '+cls.name:''),role:'group'},...parts.flatMap((p,i)=>i?[el('span',{class:'rough-date-slash','aria-hidden':'true',text:sep}),p]:[p]),input),start=parts[home];
 const name=input.getAttribute('aria-label')||label;if(name)box.setAttribute('aria-label',name);
 Object.assign(input,{tabIndex:-1});input.setAttribute('aria-hidden','true');
 let pop=null,pane=null;
 const value=()=>proto.get.call(input),num=p=>digits(p.value)===''?null:Number(digits(p.value));
 const fill=()=>{const v=value()?split(value()):[];parts.forEach((p,i)=>{p.value=p.kept=v[i]||'';});};
 const typed=()=>read(parts.map(num),value());
 const set=v=>{const same=v===value();proto.set.call(input,v);if(v)fill();if(!same)for(const t of ['input','change'])input.dispatchEvent(new Event(t,{bubbles:true}));if(pop)pane.show(v);};
 const tidy=p=>{const n=digits(p.value);p.value=n?pad(Number(n),p.max===4?1:2):/\S/.test(p.value)?p.kept||'':'';p.kept=p.value;};
 // wrong: something is written and it is no date (2月31日).
 const commit=()=>{parts.forEach(tidy);const v=typed();input.wrong=!v&&parts.some(p=>p.value);set(v);};
 const go=(p,way)=>{const to=parts[parts.indexOf(p)+way];if(to){to.focus();to.select();to.fresh=to.passed=true;}return to;};
 const last=parts.at(-1);
 parts.forEach(p=>{
  p.addEventListener('focus',()=>{p.passed=false;p.held='';p.select();});
  p.addEventListener('blur',()=>tidy(p));
  p.addEventListener('compositionend',()=>{if(document.activeElement!==p)tidy(p);});
  p.addEventListener('change',e=>e.stopPropagation());
  p.addEventListener('paste',e=>{const m=pasted(e.clipboardData.getData('text').normalize('NFKC'));if(!m)return;e.preventDefault();parts.forEach((x,i)=>{x.value=m[i];});commit();});
  p.addEventListener('input',e=>{e.stopPropagation();
   // What the input method hands over as the last part is left is not typed here: nothing was pressed since.
   if(p.fresh){p.value=p.kept;p.select();return;}
   let n=digits(p.value);
   // Numbers typed on past the last part, pressed itself (分 pressed, then 1300): they were the whole, so the first of them go to the home part.
   if(p.held&&n){if(Number(p.held)<=start.most){start.value=start.kept=pad(Number(p.held));p.passed=true;}p.held='';}
   // 1215 typed on the year is no year: the month and the day, the year as it was.
   if(p===parts[0]&&p!==start&&n.length===4&&Number(n)<1900&&p.kept){const [a,b]=[n.slice(0,2),n.slice(2)];if(Number(a)>=1&&Number(a)<=12&&Number(b)>=1&&Number(b)<=31){p.value=p.kept;start.value=a;last.value=b;last.focus();last.passed=true;commit();last.select();last.fresh=true;return;}}
   // Full, or no second digit can follow (4月, 9時): on to the next part, as in the browser's own field.
   if(n.length>=p.max||p.most&&Number(n)*10>p.most||n&&/[/.:\-\u3002\u30fb\uff0f\uff0d\uff1a\u30fc]$/.test(p.value)){p.value=n.slice(0,p.max);if(!go(p,1)){const whole=!p.passed&&p!==start;tidy(p);commit();p.select();p.fresh=true;if(whole)p.held=n;}}
   else if(!e.isComposing&&p.value!==n)p.value=n;
   if(pop)pane.show(typed());});
  p.addEventListener('keydown',e=>{p.fresh=false;if(/^(Arrow|Back|Del|Enter|Tab|Esc)/.test(e.key))p.held='';if(e.isComposing||e.keyCode===229)return;
   const step={ArrowUp:1,ArrowDown:-1}[e.key],way={ArrowRight:1,ArrowLeft:-1}[e.key];
   // On to the next field, not into the list.
   if(e.key==='Tab'){shut?.();return;}
   if(e.key==='ArrowDown'&&e.altKey){e.preventDefault();show();}
   else if(step){e.preventDefault();const n=num(p),size=p.most-p.low+1;p.value=!p.most?String(n===null?empty():n+step):pad(n===null?(step>0?p.low:p.most):(n-p.low+step+size)%size+p.low);commit();p.select();}
   else if(way){e.preventDefault();go(p,way);}
   else if(e.key==='Backspace'&&!p.value){e.preventDefault();go(p,-1);}
   else if(e.key==='Enter'){commit();p.select();shut?.();}});});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop&&!e.isComposing){e.preventDefault();e.stopPropagation();shut();}});
 box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget)){commit();if(pop)shut();}});
 // A press beside the numbers, or on an empty field, starts at the home part: 1215 is the whole date, as the year seldom changes.
 let mouse=true;
 box.addEventListener('pointerdown',e=>{mouse=e.pointerType==='mouse';if(pop?.contains(e.target)){e.preventDefault();return;}
  if(input.disabled)return;e.preventDefault();if(mouse){const p=parts.includes(e.target)&&parts.some(x=>x.value)?e.target:start;p.focus();p.passed=false;p.held='';p.select();}});
 box.addEventListener('mousedown',e=>e.preventDefault());
 box.addEventListener('click',e=>{if(!input.disabled&&!pop&&!e.composedPath().some(x=>x.classList?.contains('rough-date-pop')))show();});

 function show(){shut?.();
  const take=v=>{input.wrong=false;set(v);fill();shut?.();if(mouse){const p=v?parts.at(-1):start;p.focus();p.select();}};
  pane=list({take,typed});
  pop=el('div',{class:'rough-pick rough-date-pop'+(pane.cls?' '+pane.cls:''),role:'dialog','aria-label':pane.word,popover:'manual'},...pane.nodes);box.append(pop);pop.showPopover();box.classList.add('is-open');
  // In the top layer, so no window cuts it: placed on the screen, at the scale the page is shown in.
  const f=frame(),r=box.getBoundingClientRect(),w=pop.offsetWidth*f.scale,h=pop.offsetHeight*f.scale,under=r.bottom+6+h<=f.bottom-8||r.top-6-h<f.top+8;
  Object.assign(pop.style,{scale:f.scale===1?'':String(f.scale),transformOrigin:'0 0',left:Math.max(f.left+8,Math.min(r.left,f.right-w-8))+'px',...(under?{top:Math.min(r.bottom+6,Math.max(f.top+8,f.bottom-8-h))+'px'}:{bottom:'auto',top:r.top-6-h+'px'})});
  pane.show(typed());
  const away=e=>{if(!box.contains(e.target))shut();},scrolled=e=>{if(!pop?.contains(e.target))shut();};
  addEventListener('pointerdown',away,true);addEventListener('scroll',scrolled,true);addEventListener('resize',scrolled);
  shut=()=>{removeEventListener('pointerdown',away,true);removeEventListener('scroll',scrolled,true);removeEventListener('resize',scrolled);const was=pop;pop=null;shut=null;box.classList.remove('is-open');was?.remove();};
 }
 Object.defineProperty(input,'value',{configurable:true,get(){return value();},set(v){proto.set.call(this,v);input.wrong=false;fill();}});
 input.addEventListener('change',()=>{if(value())fill();});
 input.focus=()=>{start.focus();start.select();};
 const follow=()=>{parts.forEach(x=>{x.disabled=input.disabled;});box.hidden=input.hidden;};new MutationObserver(follow).observe(input,{attributes:true,attributeFilter:['disabled','hidden']});follow();fill();
 return box;
}

// today: 'YYYY-MM-DD', the green circle; off('YYYY-MM-DD'): a day that cannot be pressed in the calendar. 今日 takes today, リセット puts
// back the date (or the blank) the window opened with.
export function dateBox(input,{today=TODAY,off,label}={}){
 let first=proto.get.call(input);queueMicrotask(()=>{first=proto.get.call(input);});
 return numberBox(input,{label,sep:'/',home:1,cls:{parts:[['年',4],['月',2,1,12],['日',2,1,31]]},split:v=>v.split('-'),
  typed:([y,m,d],v)=>{if(y&&y<100)y+=2000;if(!y&&m&&d)y=Number((v||input.min||today).slice(0,4));return real(y,m,d)?iso(y,m,d):'';},
  empty:()=>Number((input.min||today).slice(0,4)),
  pasted:t=>t.match(/(\d{4})\D?(\d{1,2})\D?(\d{1,2})/)?.slice(1),
  list({take,typed}){const out=s=>!!(input.min&&s<input.min||input.max&&s>input.max||off?.(s)),of=d=>iso(d.getFullYear(),d.getMonth()+1,d.getDate()),at=input.max&&input.max<today?input.max:input.min>today?input.min:today;
   const act=(word,run,attrs)=>button(word,run,{class:'rough-pick-act',...attrs});
   const pane=monthPane({at:dateOf(typed()||at),today,isShown:d=>of(d)===typed(),go:d=>take(of(d)),off:d=>out(of(d)),
    acts:[act('今日',()=>take(today),out(today)?{disabled:true}:{}),act('リセット',()=>take(first))]});
   return {word:'日付を選ぶ',nodes:pane.nodes,show:v=>pane.show(v&&dateOf(v))};}});
}
// The times stand every 30 minutes in the list; any other minute is typed (930 is 9:30). An hour alone is that hour sharp.
const TIMES=[...Array(48).keys()].map(i=>pad(i>>1)+':'+(i%2?'30':'00'));
export function timeBox(input,{label}={}){
 return numberBox(input,{label,sep:':',home:0,cls:{name:'is-time',parts:[['時',2,0,23],['分',2,0,59]]},split:v=>v.split(':'),
  typed:([h,m])=>h===null||h>23||m>59?'':pad(h)+':'+pad(m||0),empty:()=>0,
  pasted:t=>t.match(/(\d{1,2})\D?(\d{2})/)?.slice(1),
  list({take}){const rows=TIMES.map(t=>button(t,()=>take(t))),body=el('div',{class:'rough-date-times'},...rows);
   return {word:'時刻を選ぶ',cls:'is-times',nodes:[body],show(v){const on=TIMES.indexOf(v),near=on>=0?on:v?Number(v.slice(0,2))*2+(v.slice(3)>='30'?1:0):16;rows.forEach((b,i)=>b.classList.toggle('is-on',i===on));body.scrollTop=rows[near].offsetTop-body.clientHeight/2+rows[near].offsetHeight/2;}};}});
}
// The control with its date and time inputs in their boxes: the box itself for an input alone, the same node when they are inside it.
const boxOf=(x,label)=>(x.type==='date'?dateBox:timeBox)(x,{label});
const plain=x=>x instanceof HTMLInputElement&&/^(date|time)$/.test(x.type)&&!x.closest('.rough-date');
export function dressed(control,label){
 if(plain(control))return boxOf(control,label);
 for(const x of control?.querySelectorAll?.('input[type=date],input[type=time]')||[])if(plain(x)){const at=document.createComment('');x.replaceWith(at);at.replaceWith(boxOf(x,label));}
 return control;
}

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
// What is written in a field and is no day or time (2月31日, 25:00), or only a part of one: input.wrong says it, the numbers stay as typed and
// the value is empty. It stands in red under the field (field()'s setError reads it), and no window or page saves with it (wrongDate).
const NO={day:'この日付はありません。',time:'この時刻はありません。',part:'最後まで入れてください。'};
const boxed=root=>[...root.querySelectorAll('.rough-date>input')].filter(x=>x.wrong&&!x.disabled);
export const wrongSay=root=>boxed(root)[0]?.wrong||'';
// The first one in sight, told and with the cursor in it; null when there is none.
export function wrongDate(root){
 const x=boxed(root).find(x=>x.parentElement.offsetParent);if(!x)return null;
 x.tell();x.focus();return x.closest('.root-setting-field')||x.parentElement;
}

// The last day of a range goes with the first until it is put in itself, and never stands before it. A date on the way to the one being
// typed (2/02 of 20270201), or a first day that is none, leaves nothing behind.
export function followDay(from,to){
 let own=to.value;to.addEventListener('change',()=>{own=to.value;});
 from.addEventListener('change',()=>{const v=!from.value||own>=from.value?own:from.value;if(v!==to.value)to.value=v;});
}

// What was typed says what goes in: read(the numbers typed since a part was pressed, that part) gives the parts' numbers, so the same keys
// always make the same date. text holds digits and '/' (any mark between them). It returns {v: the parts, '' for one not typed; at: the part
// the next number goes to; full: nothing more can follow; more: it may still be a year}.
// Two parts one after the other (月日, 時分): a part is full at two digits, or when no second one can follow (4月, 9時).
const pair=(text,tops)=>{const v=['',''];let k=0,rest='';
 for(const c of text){if(c==='/'){if(k===0&&v[0])k=1;}else if(k>1)rest+=c;else{v[k]+=c;if(v[k].length===2||Number(v[k])*10>tops[k])k++;}}
 return {v,at:Math.min(k,1),full:k>1,rest};};
// More numbers than the parts take (12151): no date, shown as typed, unless what follows is a whole one again (1215 and then 1220).
const over=(r,again,at,marks)=>{if(!r.rest)return r;const next=!marks&&r.rest.length>2?again(r.rest):null;if(next?.full&&!next.over)return next;r.v[at]+=r.rest;return {...r,over:true,full:true};};
export function readDate(text,from){
 const flat=text.replaceAll('/',''),bits=text.split('/').filter(Boolean),ends=text.endsWith('/'),md=(t,y)=>{const r=pair(t,[12,31]);return over({...r,v:[y,...r.v],at:r.at+1},t=>readDate(t,1),2,text.includes('/'));};
 if(/^(19|20)\d\d/.test(text))return md(text.slice(4),text.slice(0,4));
 if(bits.length>2||bits.length===2&&(ends||from===0&&Number(bits[0])>12)){const [y,m,...d]=bits;return {v:[y,m,d.join('')],at:d.length||ends?2:1,full:d.join('').length>1};}
 if(bits.length<2){
  if(from===0&&(flat.length<3||flat.length===3&&/^(19|20)/.test(flat)))return {v:[flat,'',''],at:ends?1:0};
  if(from===2&&flat.length<3)return {v:['','',flat],at:2,full:flat.length===2||Number(flat)>3,again:Number(flat)>12};
 }
 return {...md(text,''),more:/^(19|20)\d?$/.test(text)};
}
export function readTime(text,from){
 const flat=text.replaceAll('/','');
 if(from===1&&flat.length<3&&text.split('/').filter(Boolean).length<2)return {v:['',flat],at:1,full:flat.length===2||Number(flat)>5,again:Number(flat)>23};
 return over(pair(text,[23,59]),t=>readTime(t,0),1,text.includes('/'));
}

// parts: [name, digits, low, most]; split: the value's pieces; typed(parts' digits, value): a value, or '' when it is none; part(parts'
// digits): not typed to the end; home: the part a press beside the numbers starts at; pasted: a text as if typed; list({take,typed}): what opens.
function numberBox(input,{cls,sep,home,split,read,typed:made,part,pasted,empty,list,label,say}){
 const parts=cls.parts.map(([name,max,low,most])=>Object.assign(el('input',{type:'text',inputmode:'numeric',autocomplete:'off',class:'rough-date-part'+(max===4?' is-year':''),'aria-label':name,placeholder:name}),{max,low,most}));
 const box=el('div',{class:'rough-date'+(cls.name?' '+cls.name:''),role:'group'},...parts.flatMap((p,i)=>i?[el('span',{class:'rough-date-slash','aria-hidden':'true',text:sep}),p]:[p]),input),start=parts[home];
 const name=input.getAttribute('aria-label')||label;if(name)box.setAttribute('aria-label',name);
 Object.assign(input,{tabIndex:-1});input.setAttribute('aria-hidden','true');
 let pop=null,pane=null,ending=0;
 const value=()=>proto.get.call(input),raw=()=>parts.map(p=>digits(p.value));
 const fill=()=>{const v=value()?split(value()):[];parts.forEach((p,i)=>{if(p.value!==(v[i]||''))p.value=v[i]||'';});};
 const typed=()=>made(raw(),value());
 const last=parts.at(-1);
 // Outside a field() the words stand under the row the box is in, unless the window has its own place for them (say).
 let words=null;
 input.tell=()=>{const host=box.closest('.root-setting-field');box.classList.toggle('is-invalid',!!input.wrong);if(host?.setError)return host.setError('');if(say)return say(input.wrong||'');
  if(!input.wrong)return words?.remove();words||=el('p',{class:'rough-field-error',role:'alert'});words.textContent=input.wrong;box.parentElement?.after(words);};
 const mark=v=>{const was=input.wrong;input.wrong=v;return ()=>{if(was||v)input.tell();};};
 const set=v=>{const same=v===value();proto.set.call(input,v);if(v)fill();if(!same)for(const t of ['input','change'])input.dispatchEvent(new Event(t,{bubbles:true}));if(pop)pane.show(v);};
 // text: the numbers typed since a part (from) was pressed or moved to; held: those an input method has not settled; stood: the parts before
 // them; good: the last value put in to its end before them, which is back when the field is hidden with a wrong one.
 let text='',held='',from=home,stood=[],good='',at=0,state=null,ours=false,idle=false,writing=false;
 const begin=(i,keep='')=>{if(!input.wrong)good=value();text=keep;held='';from=i;stood=raw();state=null;};
 const to=(p,all)=>{ours=true;if(document.activeElement!==p)p.focus();ours=false;if(all)p.select();else p.setSelectionRange(p.value.length,p.value.length);};
 // An input method that is still writing is made to finish before its text is changed: changed under it, the numbers would come in twice.
 const settle=()=>{const p=document.activeElement;if(!writing||!parts.includes(p))return;ours=true;p.blur();p.focus();ours=false;};
 const place=()=>{state=read(text+held,from);const p=parts[state.at],now=parts.map((x,i)=>{const v=state.v[i]||stood[i];return i===state.at||!v?v:tidied(v,x);});
  if(p!==document.activeElement)to(p);else if(writing&&(state.full||digits(p.value)!==now[state.at]))settle();
  parts.forEach((x,i)=>{if(!(writing&&x===p)&&x.value!==now[i])x.value=now[i];});
  if(!writing)to(p,state.full||!state.v[state.at]);};
 const tidied=(v,p)=>p.classList.contains('is-year')?(v.length===2?'20'+v:v):v.length<2?'0'+v:v;
 const tidy=()=>parts.forEach(p=>{const n=digits(p.value),v=n?tidied(n,p):'';if(p.value!==v)p.value=v;});
 // soft: the numbers are still being put in, so a part not reached yet is no mistake.
 const commit=soft=>{clearTimeout(ending);if(soft)settle();tidy();const d=raw(),v=made(d,value()),none=!d.some(Boolean),short=part(d),told=mark(v||none||soft&&short?'':short?NO.part:NO[parts.length===3?'day':'time']);set(v);told();
  if(input.wrong&&pop)shut();return v;};
 const finish=close=>{settle();const p=document.activeElement;if(commit(true)&&parts.includes(p))p.select();if(pop&&close)shut();};
 const add=(p,more)=>{
  // A date typed to its end and looked at for a while: what is typed now is for the part that stands selected.
  const now=performance.now();if((state?.full&&!state.more&&state.v.at(-1).length>1&&state.v.filter(Boolean).length>1||state?.again)&&now-at>1200)begin(parts.indexOf(p));at=now;
  text+=more;};
 // Typed to its end, the calendar goes; after a longer stop where more numbers may follow (3 of 30).
 const after=()=>{place();clearTimeout(ending);
  if(state.full&&!state.more){if(commit(true)){parts[state.at].select();ending=setTimeout(()=>{if(pop)shut();},400);}else if(input.wrong)parts[state.at].select();}
  else if(typed())ending=setTimeout(finish,1200,state.more||!!state.v.at(-1));
  if(pop)pane.show(typed());};
 const go=(p,way)=>{const next=parts[parts.indexOf(p)+way];tidy();if(next)next.focus();else p.select();};
 const signs=t=>t.normalize('NFKC').replace(/[/.:\-\u3002\u30fb\u30fc\u2212]/g,'/').replace(/[^\d/]/g,'');
 parts.forEach((p,i)=>{
  p.addEventListener('focus',()=>{if(ours)return;tidy();begin(i);p.select();});
  p.addEventListener('change',e=>e.stopPropagation());
  p.addEventListener('compositionstart',()=>{idle=false;writing=true;held='';});
  // What an input method hands over after it is done (a move to the next part ends it) is already in: nothing was pressed since.
  p.addEventListener('compositionend',()=>{text+=held;held='';idle=true;writing=false;if(!ours&&document.activeElement===p&&text)place();});
  p.addEventListener('paste',e=>{e.preventDefault();const t=pasted(e.clipboardData.getData('text').normalize('NFKC').trim());if(!t)return;begin(i);text=t;place();commit(true);parts[state.at].select();if(!input.wrong&&typed()&&pop)shut();});
  p.addEventListener('input',e=>{e.stopPropagation();
   if(e.isComposing){const more=signs(e.data||'');if(!held&&more)add(p,'');held=more;after();return;}
   if(idle){if(box.contains(document.activeElement))place();else tidy();return;}
   if(/^delete/.test(e.inputType)){clearTimeout(ending);begin(i,digits(p.value));if(p.value!==text)p.value=text;state=read(text,i);if(pop)pane.show(typed());return;}
   const more=signs(e.data||'');if(!more){if(!state)state=read(text,from);parts.forEach((x,k)=>{const v=state.v[k]||stood[k];if(digits(x.value)!==digits(v)||/\D/.test(x.value))x.value=v;});return;}
   add(p,more);after();});
  p.addEventListener('keydown',e=>{idle=false;if(e.isComposing||e.keyCode===229)return;
   const step={ArrowUp:1,ArrowDown:-1}[e.key],way={ArrowRight:1,ArrowLeft:-1}[e.key];
   // On to the next field, not into the list.
   if(e.key==='Tab'){shut?.();return;}
   if(e.key==='ArrowDown'&&e.altKey){e.preventDefault();show();}
   else if(step){e.preventDefault();tidy();const d=digits(p.value),n=d===''?null:Number(d),size=p.most-p.low+1;p.value=!p.most?String(n===null?empty():n+step):pad(n===null?(step>0?p.low:p.most):(n-p.low+step+size)%size+p.low);commit(true);begin(i);p.select();}
   else if(way){e.preventDefault();go(p,way);}
   else if(e.key==='Backspace'&&!p.value){e.preventDefault();go(p,-1);}
   else if(e.key==='Enter'){commit();begin(i);p.select();shut?.();}});});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop&&!e.isComposing){e.preventDefault();e.stopPropagation();shut();}});
 box.addEventListener('focusout',e=>{if(!ours&&!box.contains(e.relatedTarget)){commit();text=held='';state=null;if(pop)shut();}});
 // A press beside the numbers starts at the home part: 1215 is the whole date, as the year seldom changes.
 let mouse=true;
 box.addEventListener('pointerdown',e=>{mouse=e.pointerType==='mouse';if(pop?.contains(e.target)){e.preventDefault();return;}
  if(input.disabled)return;e.preventDefault();if(mouse){const p=parts.includes(e.target)?e.target:start;tidy();to(p,true);begin(parts.indexOf(p));}});
 box.addEventListener('mousedown',e=>e.preventDefault());
 box.addEventListener('click',e=>{if(!input.disabled&&!pop&&!e.composedPath().some(x=>x.classList?.contains('rough-date-pop')))show();});

 function show(){clearTimeout(ending);shut?.();
  const take=v=>{const told=mark('');set(v);fill();told();shut?.();if(mouse){const p=v?last:start;to(p,true);}begin(parts.indexOf(v?last:start));};
  pane=list({take,typed});
  pop=el('div',{class:'rough-pick rough-date-pop'+(pane.cls?' '+pane.cls:''),role:'dialog','aria-label':pane.word,popover:'manual'},...pane.nodes);box.append(pop);pop.showPopover();box.classList.add('is-open');
  // In the top layer, so no window cuts it: placed on the screen, at the scale the page is shown in.
  const f=frame(),r=box.getBoundingClientRect(),w=pop.offsetWidth*f.scale,h=pop.offsetHeight*f.scale,low=Math.max(r.bottom,input.wrong?box.closest('.root-setting-field')?.querySelector('.rough-field-error')?.getBoundingClientRect().bottom||words?.getBoundingClientRect().bottom||0:0),under=low+6+h<=f.bottom-8||r.top-6-h<f.top+8;
  Object.assign(pop.style,{scale:f.scale===1?'':String(f.scale),transformOrigin:'0 0',left:Math.max(f.left+8,Math.min(r.left,f.right-w-8))+'px',...(under?{top:Math.min(low+6,Math.max(f.top+8,f.bottom-8-h))+'px'}:{bottom:'auto',top:r.top-6-h+'px'})});
  pane.show(typed());
  const away=e=>{if(!box.contains(e.target))shut();},scrolled=e=>{if(!pop?.contains(e.target))shut();};
  addEventListener('pointerdown',away,true);addEventListener('scroll',scrolled,true);addEventListener('resize',scrolled);
  shut=()=>{removeEventListener('pointerdown',away,true);removeEventListener('scroll',scrolled,true);removeEventListener('resize',scrolled);const was=pop;pop=null;shut=null;box.classList.remove('is-open');was?.remove();};
 }
 Object.defineProperty(input,'value',{configurable:true,get(){return value();},set(v){if(v===value()&&!input.wrong)return;const told=mark('');proto.set.call(this,v);fill();begin(home);told();}});
 input.addEventListener('change',()=>{if(value())fill();});
 input.focus=()=>{start.focus();start.select();};
 const follow=()=>{parts.forEach(x=>{x.disabled=input.disabled;});box.hidden=input.hidden;
  // Not asked for any more: what was wrong in it goes, and the last good value is back.
  if(input.wrong&&(input.disabled||input.hidden)){const told=mark('');proto.set.call(input,good);fill();begin(home);told();}};new MutationObserver(follow).observe(input,{attributes:true,attributeFilter:['disabled','hidden']});follow();fill();begin(home);
 return box;
}

// today: 'YYYY-MM-DD', the green circle; off('YYYY-MM-DD'): a day that cannot be pressed in the calendar. 今日 takes today, リセット puts
// back the date (or the blank) the window opened with.
export function dateBox(input,{today=TODAY,off,label,say}={}){
 let first=proto.get.call(input);queueMicrotask(()=>{first=proto.get.call(input);});
 return numberBox(input,{label,say,sep:'/',home:1,cls:{parts:[['年',4],['月',2,1,12],['日',2,1,31]]},split:v=>v.split('-'),read:readDate,
  typed:([y,m,d],v)=>{if(!m||!d||m.length>2||d.length>2||y.length===1||y.length===3)return '';y=Number(y.length===2?'20'+y:y||(v||input.min||today).slice(0,4));m=Number(m);d=Number(d);return real(y,m,d)?iso(y,m,d):'';},
  part:([y,m,d])=>!m||!d||y.length===1||y.length===3,
  empty:()=>Number((input.min||today).slice(0,4)),
  pasted:t=>t.match(/(?<!\d)(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?!\d)/)?.slice(1).join('/')||t.replace(/\D+/g,'/').replace(/^\/|\/$/g,''),
  list({take,typed}){const out=s=>!!(input.min&&s<input.min||input.max&&s>input.max||off?.(s)),of=d=>iso(d.getFullYear(),d.getMonth()+1,d.getDate()),at=input.max&&input.max<today?input.max:input.min>today?input.min:today;
   const act=(word,run,attrs)=>button(word,run,{class:'rough-pick-act',...attrs});
   const pane=monthPane({at:dateOf(typed()||at),today,isShown:d=>of(d)===typed(),go:d=>take(of(d)),off:d=>out(of(d)),
    acts:[act('今日',()=>take(today),out(today)?{disabled:true}:{}),act('リセット',()=>take(first))]});
   return {word:'日付を選ぶ',nodes:pane.nodes,show:v=>pane.show(v&&dateOf(v))};}});
}
// The times stand every 30 minutes in the list; any other minute is typed (930 is 9:30). An hour alone is that hour sharp.
const TIMES=[...Array(48).keys()].map(i=>pad(i>>1)+':'+(i%2?'30':'00'));
export function timeBox(input,{label,say}={}){
 return numberBox(input,{label,say,sep:':',home:0,cls:{name:'is-time',parts:[['時',2,0,23],['分',2,0,59]]},split:v=>v.split(':'),read:readTime,
  typed:([h,m])=>!h||h.length>2||m.length>2||Number(h)>23||Number(m)>59?'':pad(Number(h))+':'+pad(Number(m)),part:([h])=>!h,empty:()=>0,
  // 2:30 PM is 14:30.
  pasted:t=>{const m=t.match(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)(?:\D*\d{2}(?!\d))?\s*([ap])?\.?m?/i);if(!m)return t.replace(/\D+/g,'/').replace(/^\/|\/$/g,'');const h=Number(m[1]);return (m[3]&&h<13?h%12+(/p/i.test(m[3])?12:0):m[1])+'/'+m[2];},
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

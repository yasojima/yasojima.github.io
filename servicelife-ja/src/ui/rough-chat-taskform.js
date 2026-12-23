// タスクを追加, copied from Chatwork (本人 2026-12-10「もう完全に模倣して」): テンプレートを選択, the text,
// then 追加先のチャット・担当者 (＋ 選択 opens the faces of the chat's people)・期限 (a small month
// calendar, 時間指定なし or a time every 30 minutes, × to clear), and キャンセル・タスクを追加 (pale until
// there is text). Colours follow SUKIMAKUN's rules (追加 = green, キャンセル = white).
// Kept from 本人's earlier word that a task keeps images and small files such as PDF: a ファイル row.
// One form for adding (the right side, a message's …→タスク, タスク管理) and for changing a task.
import {el,button} from './elements.js';
import {toast,askDelete} from './rough-settings-view.js';
import {photos,TASK_TYPES,FILE_MAX,fileSize,templatesOf,saveTemplates} from './rough-chat-store.js';
import {giveTasks,saveTask,taskProblems,personName,samePerson} from './rough-tasks.js';
import {line,monthDays,weekNames,ymd,pad} from './rough-chat-parts.js';
import {staffAvatar,idOf} from './rough-staff.js';

export const pdfMark=(size=24)=>el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:String(size),height:String(size),alt:'','aria-hidden':'true'});
// A file that is attached: its mark (a small picture or pdfMark), its name, its size and × to take it off. open: a press on the name
// shows it; link: the name as a link of its own. Also the receipt of 経費 (rough-expenses-view.js).
export const fileItem=(mark,name,off,{size='',open=null,link=null}={})=>el('span',{class:'rough-chat-fileitem'},mark,link||(open?button(name,open,{class:'rough-chat-fileopen','aria-label':name+'を開く'}):el('span',{text:name})),size?el('small',{text:size}):null,button(line('x'),off,{class:'rough-icon-button','aria-label':name+'を外す',title:'外す'}));
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日';};
const TIMES=Array.from({length:48},(_,i)=>pad(Math.floor(i/2))+':'+(i%2?'30':'00'));
const imageOf=p=>{const url=photos.get(p.id);return {id:p.id,name:p.name,size:Math.round(url.length*0.75),type:/^data:([^;]+)/.exec(url)?.[1]||'image/jpeg'};};

// ctx: me, one, giving (may give tasks to others), now() (the sample's clock), rooms() [[id,label]],
// people(room) (who can be given a task there), bookingOf(room).
// task: the task to change; from: the message it is made from; room: where it goes first.
export function taskForm(ctx,{task=null,from=null,room,onClose}){
 const {me,one,giving}=ctx,today=ymd(new Date(ctx.now()));
 let dest=task?task.room:room;if(!ctx.rooms().some(([id])=>id===dest))dest=ctx.rooms()[0]?.[0];
 let due=task?task.due:today,time=task?task.time||'':'';
 let people=task?[personName(task.who)]:one?['']:!giving?[me]:[from?.who&&!samePerson(from.who,me)?personName(from.who):me];
 const files=task?structuredClone(task.files||[]):(from?.photos||[]).filter(p=>photos.has(p.id)).map(imageOf);
 const media=structuredClone(task?task.media||[]:from?.media||[]);
 let month=(()=>{const d=new Date((due||today)+'T12:00');return [d.getFullYear(),d.getMonth()];})();
 const root=el('div',{class:'rough-tform'+(task?' is-edit':''),role:'group','aria-label':task?'タスクを編集':'タスクを追加'});
 const text=el('textarea',{rows:'4',placeholder:'タスク内容を入力してください','aria-label':'タスク内容'});text.value=task?.text||from?.text||'';
 const err=el('p',{class:'rough-field-error rough-tform-error',role:'alert',hidden:true});
 const showErr=t=>{err.textContent=t||'';err.hidden=!t;};

 // The small lists that open from the form; one at a time, closed by a press outside or Esc.
 const pops=[];let openPop=null;
 const pop=cls=>{const p=el('div',{class:'rough-tform-pop '+cls,hidden:true});pops.push(p);return p;};
 // An opened list is scrolled into sight inside the right side or the window (not the page).
 const reveal=p=>{const box=p.closest('.rough-chat-side,.dialog-body');if(!box)return;const r=p.getBoundingClientRect(),b=box.getBoundingClientRect();if(r.bottom>b.bottom)box.scrollTop+=Math.min(r.bottom-b.bottom+8,r.top-b.top);};
 const toggle=(p,on=p.hidden)=>{pops.forEach(x=>{if(x!==p)x.hidden=true;});p.hidden=!on;openPop=on?p:null;if(on)reveal(p);};
 const closePops=()=>{if(!openPop)return false;openPop.hidden=true;openPop=null;return true;};
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&closePops()){e.preventDefault();e.stopPropagation();}});
 const outside=e=>{if(openPop&&!e.target.closest?.('.rough-tform-pop,.rough-tform-opener'))closePops();};
 document.addEventListener('pointerdown',outside,true);
 const close=(saved,where)=>{document.removeEventListener('pointerdown',outside,true);onClose(saved,where);};

 // テンプレートを選択 (the text only: Chatwork's official pages do not say what a template keeps).
 const tplPop=pop('is-tpl'),sync=()=>{save.disabled=!text.value.trim();};
 const paintTpl=()=>{const list=templatesOf(me);
  tplPop.replaceChildren(...(list.length?list.map(t=>el('div',{class:'rough-tform-tplrow'},
    button(t,()=>{text.value=t;toggle(tplPop,false);sync();text.focus();},{class:'rough-tform-tpluse'}),
    button(line('x'),async()=>{toggle(tplPop,false);if(!await askDelete(t,'',null,'テンプレート'))return;saveTemplates(me,templatesOf(me).filter(x=>x!==t));toast('テンプレートを削除しました');},{class:'rough-icon-button','aria-label':'テンプレートを削除：'+t,title:'削除'}))):[el('p',{class:'rough-chat-empty',text:'テンプレートはまだありません。'})]),
   button([line('plus'),' 今の内容をテンプレートにする'],()=>{const v=text.value.trim();if(!v)return;const l=templatesOf(me);toggle(tplPop,false);
    if(l.includes(v)){toast('同じテンプレートがあります');return;}saveTemplates(me,[...l,v]);toast('テンプレートにしました');},{class:'rough-tform-tplsave',disabled:!text.value.trim()}));};
 const tplBtn=button([el('span',{text:'テンプレートを選択'}),line('down')],()=>{paintTpl();toggle(tplPop);},{class:'rough-tform-opener rough-tform-tpl','aria-haspopup':'true'});

 // 追加先のチャット
 const destSel=el('select',{'aria-label':'追加先のチャット'},ctx.rooms().map(([id,l])=>el('option',{value:id},l)));destSel.value=dest;
 destSel.addEventListener('change',()=>{dest=destSel.value;if(giving&&!task){const ok=ctx.people(dest);people=people.filter(n=>ok.includes(n));if(!people.length&&ok.includes(me))people=[me];paintWho();}});

 // 担当者: ＋ 選択 opens the faces of the chat's people (the rest behind …). Several people get one task
 // each; changing a task changes its one person.
 const whoList=el('div',{class:'rough-tform-who'}),facePop=pop('is-faces');let showAll=false;
 const paintWho=()=>whoList.replaceChildren(...people.filter(Boolean).map(n=>el('span',{class:'rough-tform-person'},staffAvatar(n,22),el('span',{text:n===me?n+'（自分）':n}),
  giving&&people.length>1?button(line('x'),()=>{people=people.filter(x=>x!==n);paintWho();},{class:'rough-icon-button','aria-label':n+'を外す',title:'外す'}):'')));
 const paintFaces=()=>{const list=ctx.people(dest),max=7,shown=showAll?list:list.slice(0,max);
  facePop.replaceChildren(...shown.map(n=>button([staffAvatar(n,30),el('span',{text:n===me?n+'（自分）':n})],()=>{people=task?[n]:people.includes(n)?people:[...people,n];toggle(facePop,false);paintWho();},{class:'rough-tform-face'+(people.includes(n)?' is-on':''),'aria-label':n})),
   !showAll&&list.length>max?button(line('more'),()=>{showAll=true;paintFaces();},{class:'rough-tform-face is-more','aria-label':'ほかの人','data-tip':'ほかの人'}):'');};
 const pickBtn=giving?button([line('plus'),' 選択'],()=>{showAll=false;paintFaces();toggle(facePop);},{class:'rough-tform-opener rough-tform-pick'}):'';

 // 期限: the day (a small calendar, Sunday first), 時間指定なし or a time, × to clear.
 const dueBox=el('div',{class:'rough-tform-due'}),calPop=pop('is-cal'),timePop=pop('is-time');
 const paintCal=()=>{const [y,m]=month;
  calPop.replaceChildren(el('div',{class:'rough-tform-calhead'},button(line('left'),()=>{month=m?[y,m-1]:[y-1,11];paintCal();},{class:'rough-icon-button','aria-label':'前の月'}),el('strong',{text:y+'年 '+(m+1)+'月'}),button(line('right'),()=>{month=m===11?[y+1,0]:[y,m+1];paintCal();},{class:'rough-icon-button','aria-label':'次の月'})),
   el('div',{class:'rough-tform-calgrid'},...weekNames(0).map(w=>el('span',{class:'rough-tform-wk',text:w})),
    ...monthDays(y,m,0).map(d=>button(String(d.day),()=>{due=d.date;toggle(calPop,false);paintDue();},{class:'rough-tform-day'+(d.inMonth?'':' is-out')+(d.date===today?' is-today':'')+(d.date===due?' is-on':''),'aria-label':dayText(d.date)}))),
   el('div',{class:'rough-tform-calfoot'},button('今日',()=>{due=today;toggle(calPop,false);paintDue();}),button('閉じる',()=>toggle(calPop,false))));};
 const paintTimes=()=>{timePop.replaceChildren(button('指定なし',()=>{time='';toggle(timePop,false);paintDue();},{class:'rough-tform-none'+(time?'':' is-on')}),
   ...TIMES.map(v=>button(v,()=>{time=v;toggle(timePop,false);paintDue();},{class:v===time?'is-on':''})));};
 const scrollTimes=()=>{const want=time||pad(new Date(ctx.now()).getHours())+':00',b=[...timePop.children].find(x=>x.textContent===want);if(b)timePop.scrollTop=b.offsetTop-timePop.firstElementChild.offsetHeight;};
 const paintDue=()=>dueBox.replaceChildren(...(due?[
   button(el('span',{text:dayText(due)}),()=>{const d=new Date(due+'T12:00');month=[d.getFullYear(),d.getMonth()];paintCal();toggle(calPop);},{class:'rough-tform-opener rough-tform-date','aria-label':'期日：'+dayText(due)}),
   button([el('span',{text:time||'時間指定なし'}),line('down')],()=>{paintTimes();toggle(timePop);scrollTimes();},{class:'rough-tform-opener rough-tform-time','aria-label':'期日の時刻：'+(time||'時間指定なし')}),
   button(line('x'),()=>{due='';time='';paintDue();},{class:'rough-icon-button rough-tform-clear','aria-label':'期日を消す','data-tip':'期日を消す'})]
  :[button([line('plus'),' 期日を決める'],()=>{due=today;paintDue();},{class:'rough-tform-setdue'})]),calPop,timePop);

 // ファイル: images and PDFs, one up to 10MB. Made from a message, its photos come along.
 const fileList=el('div',{class:'rough-chat-filelist'}),picker=el('input',{type:'file',accept:TASK_TYPES.join(','),multiple:true,hidden:true});
 const paintFiles=()=>fileList.replaceChildren(...media.map((m,i)=>el('span',{class:'rough-chat-fileitem'},line('clip'),el('span',{text:'写真'+(i+1)}),button(line('x'),()=>{media.splice(i,1);paintFiles();},{class:'rough-icon-button','aria-label':'写真'+(i+1)+'を外す',title:'外す'}))),
  ...files.map(f=>fileItem(f.type==='application/pdf'?pdfMark():photos.has(f.id)?el('img',{src:photos.get(f.id),alt:''}):line('clip'),f.name,()=>{files.splice(files.indexOf(f),1);paintFiles();},{size:fileSize(f.size)})));
 picker.addEventListener('change',()=>{const errs=[];
  for(const f of picker.files){
   if(!TASK_TYPES.includes(f.type)){errs.push('「'+f.name+'」は付けられません。画像とPDFを付けられます（動画は付けられません）。');continue;}
   if(f.size>FILE_MAX){errs.push('「'+f.name+'」は'+fileSize(f.size)+'あります。1つ10MBまでにしてください。');continue;}
   const r=new FileReader(),id='f'+Date.now()+Math.random().toString(36).slice(2,6);r.onload=()=>{photos.set(id,r.result);files.push({id,name:f.name,size:f.size,type:f.type});paintFiles();};r.readAsDataURL(f);}
  showErr(errs.join('\n'));picker.value='';});
 const attachBtn=button([line('plus'),' 添付'],()=>picker.click(),{class:'rough-tform-pick'});

 function submit(){
  showErr('');const v=text.value.trim(),who=one?['']:people.filter(Boolean);
  const bad=taskProblems({text:v,people:who,due,time},one);if(bad.length){showErr(bad.map(x=>x[1]).join('\n'));return;}
  const b=ctx.bookingOf(dest),ref=b?{type:'booking',id:b.no}:task?(task.room===dest?task.ref||null:null):from?.ref?.type==='booking'?from.ref:null;
  if(task){
   Object.assign(task,{text:v,due,room:dest,who:who[0]?idOf(who[0]):''});
   if(time)task.time=time;else delete task.time;if(ref)task.ref=ref;else delete task.ref;
   if(files.length)task.files=files;else delete task.files;if(media.length)task.media=media;else delete task.media;
   saveTask(task);toast('タスクを変更しました');close(true,dest);return;
  }
  giveTasks({text:v,people:who,due,time,room:dest,by:one?'':me,ref,msg:from?.id||'',files,media});
  toast(who.length>1?'タスクを'+who.length+'人に追加しました':'タスクを追加しました');close(true,dest);
 }
 const save=button(task?'保存':'タスクを追加',submit,{class:'primary rough-tform-save'});
 text.addEventListener('input',sync);
 const row=(ic,label,body,aside='')=>el('div',{class:'rough-tform-row'},el('div',{class:'rough-tform-label'},line(ic),el('span',{text:label}),aside),body);
 root.append(
  el('div',{class:'rough-tform-top'},el('strong',{text:task?'タスクを編集':'タスク'}),el('div',{class:'rough-tform-anchor'},tplBtn,tplPop)),
  text,
  row('chat','追加先のチャット',destSel),
  one?'':row('person','担当者',whoList,pickBtn?el('span',{class:'rough-tform-anchor is-right'},pickBtn,facePop):''),
  row('calendar','期日',dueBox),
  row('clip','ファイル',el('div',{},fileList,picker),attachBtn),
  err,el('div',{class:'rough-tform-foot'},button('キャンセル',()=>close(false),{class:'rough-tform-cancel'}),save));
 paintWho();paintDue();paintFiles();sync();
 root.focusText=()=>{text.focus();text.selectionStart=text.selectionEnd=text.value.length;};
 return root;
}

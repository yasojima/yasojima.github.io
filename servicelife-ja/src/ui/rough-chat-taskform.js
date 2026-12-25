// タスクを追加, copied from Chatwork (本人 2026-12-10「もう完全に模倣して」): テンプレートを選択, the text,
// then 追加先のチャット・担当者 (＋ 選択 opens the faces of the chat's people)・期日 (the date and time fields of every
// section, × to clear). The window it stands in has the buttons.
// Kept from 本人's earlier word that a task keeps images and small files such as PDF: a ファイル row.
// One form for adding (the message box, a message's …→タスクにする, 一覧) and for changing a task (一覧 and 予約スケジュール).
// save(): writes it and gives the chat it went to; what is wrong is shown under its own field and it gives ''.
import {el,button} from './elements.js';
import {toast,askDelete,roughDialog} from './rough-settings-view.js';
import {photos,TASK_TYPES,FILE_MAX,fileSize,templatesOf,saveTemplates,lastTime,bookingOfRoom,roomMembers,staffIds,plainRooms,bookingRooms,roomLabel} from './rough-chat-store.js';
import {giveTasks,saveTask,taskProblems,personName,samePerson,canGiveTasks} from './rough-tasks.js';
import {line,ymd} from './rough-chat-parts.js';
import {openMedia} from './rough-media.js';
import {openFile,canOpen,taskFile,readFiles} from './rough-chat-open.js';
import {STAFF,soloStaff,staffAvatar,idOf,nameOf} from './rough-staff.js';
import {dateBox,timeBox} from './rough-date.js';
import {sampleBookings} from './rough-bookings-view.js';
import {involves,opensBookings} from './rough-chores.js';
import {pdfMark,fileItem} from './rough-files.js';

export {pdfMark,fileItem};
const imageOf=p=>{const url=photos.get(p.id);return {id:p.id,name:p.name,size:Math.round(url.length*0.75),type:/^data:([^;]+)/.exec(url)?.[1]||'image/jpeg'};};

// ctx: me, one, giving (may give tasks to others), now() (the sample's clock), rooms() [[id,label]],
// people(room) (who can be given a task there), bookingOf(room), bookings() (those a task can be tied to).
// task: the task to change; from: the message it is made from; room: where it goes first.
export function taskForm(ctx,{task=null,from=null,room}){
 const {me,one,giving}=ctx,today=ymd(new Date(ctx.now()));
 // The chat a task is in is always one of them, though the person has no such chat (someone else's 1:1, or a booking's with no message left).
 const rooms=ctx.rooms();if(task?.room&&!rooms.some(([id])=>id===task.room))rooms.push([task.room,ctx.label(task.room)]);
 let dest=task?task.room:room;if(!rooms.some(([id])=>id===dest))dest=rooms[0]?.[0];
 let people=task?[personName(task.who)]:one?['']:!giving?[me]:[from?.who&&!samePerson(from.who,me)?personName(from.who):me];
 // Only the person themself, put there before anyone was chosen: choosing someone else takes their place. Chosen by hand, they stay.
 let own=!task&&giving&&people[0]===me;
 const files=task?structuredClone(task.files||[]):(from?.photos||[]).filter(p=>photos.has(p.id)).map(imageOf);
 const media=structuredClone(task?task.media||[]:from?.media||[]);
 const root=el('div',{class:'rough-tform'+(task?' is-edit':''),role:'group','aria-label':task?'タスクを編集':'新規追加'});
 const text=el('textarea',{rows:'4',placeholder:'タスク内容を入力してください','aria-label':'タスク内容'});text.value=task?.text||from?.text||'';
 const errBox=()=>{const node=el('p',{class:'rough-field-error rough-tform-error',role:'alert',hidden:true});return Object.assign(t=>{node.textContent=t;node.hidden=!t;},{node});};
 const textErr=errBox(),whoErr=errBox(),dueErr=errBox(),fileErr=errBox();

 // The small lists that open from the form; one at a time, closed by a press outside or Esc.
 const pops=[];let openPop=null;
 const pop=cls=>{const p=el('div',{class:'rough-tform-pop '+cls,hidden:true});pops.push(p);return p;};
 // An opened list is scrolled into sight inside the right side or the window (not the page).
 const reveal=p=>{const box=p.closest('.rough-chat-side,.dialog-body');if(!box)return;const r=p.getBoundingClientRect(),b=box.getBoundingClientRect();if(r.bottom>b.bottom)box.scrollTop+=Math.min(r.bottom-b.bottom+8,r.top-b.top);};
 const toggle=(p,on=p.hidden)=>{pops.forEach(x=>{if(x!==p)x.hidden=true;});p.hidden=!on;openPop=on?p:null;if(on)reveal(p);};
 const closePops=()=>{if(!openPop)return false;openPop.hidden=true;openPop=null;return true;};
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&closePops()){e.preventDefault();e.stopPropagation();}});
 const outside=e=>{if(!root.isConnected){document.removeEventListener('pointerdown',outside,true);return;}if(openPop&&!e.target.closest?.('.rough-tform-pop,.rough-tform-opener'))closePops();};
 document.addEventListener('pointerdown',outside,true);
 
 // テンプレートを選択 (the text only: Chatwork's official pages do not say what a template keeps).
 const tplPop=pop('is-tpl');
 const paintTpl=()=>{const list=templatesOf(me);
  tplPop.replaceChildren(...(list.length?list.map(t=>el('div',{class:'rough-tform-tplrow'},
    button(t,()=>{text.value=t;toggle(tplPop,false);text.focus();},{class:'rough-tform-tpluse'}),
    button(line('x'),async()=>{toggle(tplPop,false);if(!await askDelete(t,'',null,'テンプレート'))return;saveTemplates(me,templatesOf(me).filter(x=>x!==t));toast('テンプレートを削除しました');},{class:'rough-icon-button','aria-label':'テンプレートを削除：'+t,title:'削除'}))):[el('p',{class:'rough-chat-empty',text:'テンプレートはまだありません。'})]),
   button([line('plus'),' 今の内容をテンプレートにする'],()=>{const v=text.value.trim();if(!v)return;const l=templatesOf(me);toggle(tplPop,false);
    if(l.includes(v)){toast('同じテンプレートがあります');return;}saveTemplates(me,[...l,v]);toast('テンプレートにしました');},{class:'rough-tform-tplsave',disabled:!text.value.trim()}));};
 const tplBtn=button([el('span',{text:'テンプレートを選択'}),line('down')],()=>{paintTpl();toggle(tplPop);},{class:'rough-tform-opener rough-tform-tpl','aria-haspopup':'true'});

 // 追加先のチャット
 const destSel=el('select',{'aria-label':'追加先のチャット'},rooms.map(([id,l])=>el('option',{value:id},l)));destSel.value=dest;
 destSel.addEventListener('change',()=>{dest=destSel.value;if(giving&&!task){const ok=ctx.people(dest);people=people.filter(n=>ok.includes(n));if(!people.length&&ok.includes(me)){people=[me];own=true;}paintWho();}paintRef();});

 // 担当者: ＋ 選択 opens the faces of the chat's people (the rest behind …). Several people get one task
 // each; changing a task changes its one person.
 const whoList=el('div',{class:'rough-tform-who'}),facePop=pop('is-faces');let showAll=false;
 const paintWho=()=>whoList.replaceChildren(el('input',{type:'hidden',value:people.join('|')}),...people.filter(Boolean).map(n=>el('span',{class:'rough-tform-person'},staffAvatar(n,22),el('span',{text:n===me?n+'（自分）':n}),
  giving&&people.length>1?button(line('x'),()=>{people=people.filter(x=>x!==n);paintWho();},{class:'rough-icon-button','aria-label':n+'を外す',title:'外す'}):'')));
 const paintFaces=()=>{const list=ctx.people(dest),max=7,shown=showAll?list:list.slice(0,max);
  facePop.replaceChildren(...shown.map(n=>button([staffAvatar(n,30),el('span',{text:n===me?n+'（自分）':n})],()=>{if(own&&n!==me)people=[];own=false;people=task?[n]:people.includes(n)?people:[...people,n];toggle(facePop,false);whoErr('');paintWho();},{class:'rough-tform-face'+(people.includes(n)?' is-on':''),'aria-label':n})),
   !showAll&&list.length>max?button(line('more'),()=>{showAll=true;paintFaces();},{class:'rough-tform-face is-more','aria-label':'ほかの人',title:'ほかの人'}):'');};
 const pickBtn=giving?button([line('plus'),' 選択'],()=>{showAll=false;paintFaces();toggle(facePop);},{class:'rough-side rough-tform-opener rough-tform-pick'}):'';

 // 期日: the date and time fields of every section (rough-date.js); × empties both (期日なし). The time may stay empty.
 const day=el('input',{type:'date',value:task?task.due:today}),clock=el('input',{type:'time',value:task?.time||''});
 const clear=button(line('x'),()=>{day.value='';clock.value='';dueErr('');showClear();},{class:'rough-icon-button rough-tform-clear','aria-label':'期日を消す',title:'期日を消す'});
 const showClear=()=>{clear.style.visibility=day.value||clock.value?'':'hidden';};
 const lateSay=()=>taskProblems({text:'-',people:['-'],due:day.value,was:task?.due}).find(([k])=>k==='due')?.[1]||'';
 const saySoon=()=>dueErr(day.wrong||lateSay()||clock.wrong||'');
 for(const x of [day,clock])x.addEventListener('change',()=>{showClear();saySoon();});
 const dueBox=el('div',{class:'rough-tform-due'},dateBox(day,{today,label:'期日',say:()=>saySoon()}),timeBox(clock,{label:'期日の時刻',say:()=>saySoon()}),clear);
 dueBox.addEventListener('focusout',saySoon); // leaving a field, the window clears the red words; they are still true

 // 予約, on a task that is there (made in a chat, it takes the booking of that chat or message by itself). In a booking's chat it is that one.
 const refSel=task?el('select',{'aria-label':'予約'},el('option',{value:''},'なし'),ctx.bookings().map(b=>el('option',{value:b.no},b.no+'　'+b.name))):null;
 let linked=task?.ref?.type==='booking'?task.ref.id:'';
 const paintRef=()=>{if(!refSel)return;const b=ctx.bookingOf(dest),no=b?b.no:linked;
  if(no&&![...refSel.options].some(o=>o.value===no))refSel.append(el('option',{value:no},no));refSel.value=no;refSel.disabled=!!b;};
 refSel?.addEventListener('change',()=>{linked=refSel.value;});

 // ファイル: images and PDFs, one up to 10MB. Made from a message, its photos come along.
 const fileList=el('div',{class:'rough-chat-filelist'}),picker=el('input',{type:'file',accept:TASK_TYPES.join(','),multiple:true,hidden:true});
 const openerOf=f=>{const all=files.map(taskFile),now=all.find(x=>x.id===f.id);return canOpen(now)?()=>openFile(now,all):null;};
 const paintFiles=()=>fileList.replaceChildren(el('input',{type:'hidden',value:[...media.map(m=>m.id||m.name||''),...files.map(f=>f.id)].join('|')}),...media.map((m,i)=>fileItem(line('clip'),'写真'+(i+1),()=>{media.splice(i,1);paintFiles();},{open:()=>openMedia(media,i)})),
  ...files.map(f=>fileItem(f.type==='application/pdf'?pdfMark():photos.has(f.id)?el('img',{src:photos.get(f.id),alt:''}):line('clip'),f.name,()=>{files.splice(files.indexOf(f),1);paintFiles();},{size:fileSize(f.size),open:openerOf(f)})));
 picker.addEventListener('change',()=>{const errs=[],good=[];
  for(const f of picker.files){
   if(!TASK_TYPES.includes(f.type)){errs.push('「'+f.name+'」は付けられません。画像とPDFを付けられます（動画は付けられません）。');continue;}
   if(f.size>FILE_MAX){errs.push('「'+f.name+'」は'+fileSize(f.size)+'あります。1つ10MBまでにしてください。');continue;}
   good.push(f);}
  readFiles(good).then(x=>{x.good.forEach(([f,url])=>{const id='f'+Date.now()+Math.random().toString(36).slice(2,6);photos.set(id,url);files.push({id,name:f.name,size:f.size,type:f.type});});paintFiles();if(x.bad.length)fileErr([...errs,...x.bad].join('\n'));});
  fileErr(errs.join('\n'));picker.value='';});
 const attachBtn=button([line('plus'),' 添付'],()=>picker.click(),{class:'rough-side rough-tform-pick'});

 // What is wrong, each in red right under its own field; gives the chat the task went to, or '' when something is wrong.
 function submit(){
  const v=text.value.trim(),who=one?['']:people.filter(Boolean),due=day.value,time=clock.value;
  const bad=Object.fromEntries(taskProblems({text:v,people:who,due,time,was:task?.due},one));
  if(day.wrong)bad.due=day.wrong;if(clock.wrong)bad.time=clock.wrong;
  textErr(bad.text||'');whoErr(bad.people||'');dueErr(bad.due||bad.time||'');
  if(Object.keys(bad).length){(bad.text?text:bad.people?pickBtn||text:bad.due?day:clock).focus();return '';}
  const b=ctx.bookingOf(dest);
  if(task){
   const no=refSel.value,ref=no?{type:'booking',id:no}:task.ref?.type==='booking'?null:task.ref;
   Object.assign(task,{text:v,due,room:dest,who:who[0]?idOf(who[0]):''});
   if(time)task.time=time;else delete task.time;if(ref)task.ref=ref;else delete task.ref;
   if(files.length)task.files=files;else delete task.files;if(media.length)task.media=media;else delete task.media;
   saveTask(task);toast('タスクを変更しました');return dest;
  }
  giveTasks({text:v,people:who,due,time,room:dest,by:one?'':me,ref:b?{type:'booking',id:b.no}:from?.ref?.type==='booking'?from.ref:null,msg:from?.id||'',files,media});
  toast(who.length>1?who.length+'人に追加しました':'追加しました');return dest;
 }
 const row=(label,body,aside='',err='')=>el('div',{class:'rough-tform-row'},el('div',{class:'rough-tform-label'},el('span',{text:label}),aside),body,err);
 root.append(
  el('div',{class:'rough-tform-text'},el('div',{class:'rough-tform-label'},el('span',{text:'内容'}),el('div',{class:'rough-tform-anchor is-right'},tplBtn,tplPop)),text,textErr.node),
  row('追加先のチャット',destSel),
  one?'':row('担当者',whoList,pickBtn?el('span',{class:'rough-tform-anchor is-right'},pickBtn,facePop):'',whoErr.node),
  row('期日',dueBox,'',dueErr.node),
  refSel?row('予約',refSel):'',
  row('ファイル',el('div',{},fileList,picker),attachBtn,fileErr.node));
 paintWho();showClear();paintRef();paintFiles();root.save=submit;
 root.focusText=()=>{text.focus();text.selectionStart=text.selectionEnd=text.value.length;};
 return root;
}
// What the form asks of the screen it opens on. The chat lends its own; any other screen makes it here. The role: the person's own.
export function taskCtx(me,role=STAFF.find(p=>p.id===idOf(me))?.role||'company_admin',room=()=>''){
 const one=soloStaff();
 return {me,one,label:id=>id.startsWith('dm:')&&!roomMembers(id).includes(idOf(me))?roomMembers(id).map(nameOf).join('・'):roomLabel(id,me),giving:!one&&canGiveTasks(role),now:lastTime,bookingOf:bookingOfRoom,
  rooms:()=>[...plainRooms(me,role),...bookingRooms(me,role,room())].map(id=>[id,roomLabel(id,me)]),
  people:id=>(bookingOfRoom(id)||!roomMembers(id).length?staffIds():roomMembers(id)).map(nameOf),
  bookings:()=>sampleBookings().filter(b=>!['done','cancelled'].includes(b.status)&&(opensBookings(role)||involves(b,me)))};
}
// The window of the form, one for 社内チャット and 予約スケジュール (which opens it beside what was pressed). done(room): it was saved.
export function taskWindow(ctx,o={},done=()=>{}){
 const form=taskForm(ctx,o),d=roughDialog(o.task?'タスクを編集':'新規追加',form,{width:440,ask:false,saveLabel:o.task?'保存':'追加',
  tip:o.task?'今は、前に決めた内容が入っています。\n\n① 変える所を直します。\n② 「保存」を押します。\n\nチャットのカード・一覧・ダッシュボードが、同じ内容に変わります。':!ctx.giving?'まだ、どこにも出ていません。\n\n① 内容を書きます。\n② 期日を選びます。\n③ 「追加」を押します。\n\n一覧に「未対応」で並びます。\n期日のあるタスクは、ダッシュボードにも出ます。':'まだ、だれにも頼んでいません。\n\n① 内容を書きます。\n② 担当者と期日を選びます。\n③ 「追加」を押します。\n\nチャットにカードが出て、担当者に届きます。\n一覧には「未対応」で並び、期日のあるタスクはダッシュボードにも出ます。\n\n担当者を何人か選ぶと、1人に1つずつ作ります。',
  onSave(){const where=form.save();if(!where)return '入力を確認してください。';done(where);}});
 d.classList.add('rough-task-window');form.focusText();return d;
}

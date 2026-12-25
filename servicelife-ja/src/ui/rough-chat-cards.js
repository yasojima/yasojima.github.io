// The cards a chat message can carry (予約・経費・タスク・車両・資格・書類), each showing the thing as it
// is now, with the small helpers they use. One place, so the chat screen and スキマくんAI show the same card.
import {STATE} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {roughDialog} from './rough-settings-view.js';
import {taskById,canSeeTask,canCompleteTask,isLate,personName,taskState,stateName} from './rough-tasks.js';
import {fileSize,BK,canSeeRoom} from './rough-chat-store.js';
import {expenseById,openExpense,expenseState,canSeeExpense} from './rough-expenses-view.js';
import {money,when,sampleBookings,needsAction,bookingHref,listState} from './rough-bookings-view.js';
import {involves,isAdmin,opensBookings} from './rough-chores.js';
import {assets,itemDone,itemState,dueState,latest,vehicleHref,dueHref,alerting} from './rough-assets.js';
import {mediaStrip} from './rough-media.js';
import {pad} from './rough-chat-parts.js';
import {openFile,canOpen,taskFile} from './rough-chat-open.js';
import {pdfMark} from './rough-chat-taskform.js';
import {adjustOn,adjustOfAsk} from './rough-adjust.js';
import {askById,askDays,ASK_STATE,ASKS_HREF,SUBMIT_HREF,listOf,shiftRef,shiftText,WEEK_HREF,periodShort,mdw,askOn,leaveKind} from './rough-shift-submit.js';
import {idOf,nameOf,markOf,markText} from './rough-staff.js';

export const WEEK='日月火水木金土';
export const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
// 社内チャット is used all day, so its windows close without asking (本人「保存してませんとか、はい、いいえ
// みたいなのはいらない」). Deleting, which cannot be undone, still asks once (askDelete).
export const dialog=(title,body,opts={})=>roughDialog(title,body,{...opts,ask:false});
export const dueText=t=>{if(!t.due)return '期日なし';const d=new Date(t.due+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+(t.time?' '+t.time.replace(/^0/,''):'');};
export const dot=(cls,text)=>el('span',{class:'rough-exp-state '+cls},el('i',{'aria-hidden':'true'}),text);
// Where a task stands (rough-tasks.js TASK_STATES), the same dot on its card, in the list and over what was said about it.
export const taskDot=t=>dot({todo:'is-wait',doing:'is-ok',done:'is-paid'}[taskState(t)],stateName(t));
export const sub=(text,cls='')=>el('div',{class:'rough-chat-refsub'+cls,text});
export const openLink=(href,text)=>el('a',{class:'rough-side rough-chat-refopen',href,text});
export const choresOf=no=>needsAction().filter(x=>x.b.no===no).map(x=>x.kind);
export const bookingChip=(no,role)=>{const b=sampleBookings().find(x=>x.no===no);const text=no+(b?'　'+b.name+' 様':'');
 return opensBookings(role)?el('a',{class:'rough-chat-chip',href:bookingHref(no),title:'予約を表示'},icon('calendar-check'),el('span',{text})):el('span',{class:'rough-chat-chip'},icon('calendar-check'),el('span',{text}));};
// The cards a message can carry, each showing the thing as it is now and opening it on its own
// screen, where it is dealt with. find: the thing by id; see: whether this person may see it
// (the same rule as its own screen). ctx: what the chat screen lends the card (opening a chat,
// finishing a task).
// The files on a task: the sample's stand-in photos, then images and PDFs chosen in the sample (kept only while the page is open, like
// the photos in the chat). Each opens in the viewer of every screen (rough-chat-open.js).
export function fileStrip(t){
 if(!t.media?.length&&!t.files?.length)return '';
 const all=(t.files||[]).map(f=>({...taskFile(f),size:f.size}));
 return el('div',{class:'rough-chat-photos rough-chat-taskfiles'},...(t.media?.length?[mediaStrip(t.media,'タスクの写真')]:[]),...all.map(f=>
  !canOpen(f)?el('span',{class:'rough-chat-photogone',text:'ファイル：'+f.name+'（見本では、開いている間だけ見られます）'})
  :f.pdf?button([pdfMark(),el('span',{text:f.name}),el('small',{text:fileSize(f.size)})],()=>openFile(f,all),{class:'rough-chat-file','aria-label':f.name+'を開く'})
  :button(el('img',{src:f.url,alt:f.name}),()=>openFile(f,all),{class:'rough-chat-photo','aria-label':f.name+'を開く'})));
}
export const CARDS={
 expense:{label:'経費',icon:'receipt',find:id=>expenseById(id),see:canSeeExpense,name:x=>x.kind+'（'+money(x.sum)+'）',state:x=>x.state?expenseState(x):el('span',{text:x.pay}),
  body:(x,me,role)=>[el('div',{class:'rough-chat-refmain',text:x.kind+'　'+money(x.sum)}),sub((x.state?'申請：':'入力：')+x.by+(x.memo?'　'+x.memo:'')),
   x.state==='fix'?sub('修正の理由：'+x.reason,' is-fix'):'',button('明細を開く',()=>openExpense(x.id,me,role),{class:'rough-side rough-chat-refopen'})]},
 // 予約: its 対応状況 as 予約一覧 shows it (listState), and under it what still has to be done (the dashboard's 対応が必要) that the card does not say yet.
 booking:{label:'予約',icon:'calendar-check',find:no=>sampleBookings().find(b=>b.no===no),see:(b,me,role)=>opensBookings(role)||involves(b,me),name:b=>b.no+'　'+b.name,
  state:b=>el('span',{class:'rough-exp-state'},listState(b)),
  body:(b,me,role,ctx)=>[el('div',{class:'rough-chat-refmain',text:b.no+'　'+b.name+' 様'}),sub(b.service+'　'+(b.at?when(b.at):STATE.noDate+(b.slots?.length?'（候補 '+b.slots.length+'件）':''))),
   b.staff?sub('担当：'+b.staff):sub(STATE.noWho,choresOf(b.no).includes(STATE.noWho)?' is-fix':''),...choresOf(b.no).filter(k=>k!==listState(b).textContent&&(b.staff||k!==STATE.noWho)).map(k=>sub('ほかに：'+k,' is-fix')),
   el('div',{class:'rough-chat-refacts'},opensBookings(role)?openLink(bookingHref(b.no),'予約を表示'):'',
    ctx&&ctx.room!==BK+b.no&&canSeeRoom(BK+b.no,me,role)?button('この予約の会話',()=>ctx.open(BK+b.no),{class:'rough-side rough-chat-refopen'}):'')]},
 vehicle:{label:'車両',icon:'truck',find:id=>assets.vehicles.find(v=>v.id===id),see:()=>true,name:v=>v.label,
  state:v=>v.items.some(it=>!itemDone(it)&&alerting(it.due))?dot('is-fix','期限の確認'):dot('is-ok','対応済み'),
  body:v=>[el('div',{class:'rough-chat-refmain',text:v.label}),...v.items.filter(it=>alerting(it.due)).map(it=>sub(it.name+'：'+it.due+'（'+dueState(it.due).label+'）'+'　'+itemState(it),itemDone(it)?'':' is-fix')),openLink(vehicleHref(v.id),'車両を開く')]},
 licence:{label:'資格',icon:'id-card',find:id=>assets.licences.find(l=>l.id===id),see:(l,me,role)=>isAdmin(role)||l.who===me,name:l=>l.who+'：'+l.name,
  state:l=>dot(alerting(l.due)?'is-fix':'is-ok',dueState(l.due).label),
  body:l=>[el('div',{class:'rough-chat-refmain',text:l.who+'：'+l.name}),sub('期限：'+(l.due||'なし')),openLink(dueHref('licences',{id:l.id}),'スタッフの資格を開く')]},
 doc:{label:'書類',icon:'file-alt',find:id=>assets.docs.find(d=>d.id===id),see:(d,me,role)=>role==='company_admin',name:d=>d.name,
  state:d=>dot(alerting(latest(d).due)?'is-fix':'is-ok',dueState(latest(d).due).label),
  body:d=>[el('div',{class:'rough-chat-refmain',text:d.name}),sub('期限：'+(latest(d).due||'なし')),openLink(dueHref('docs',{id:d.id}),'会社の書類を開く')]},
 // 勤怠 (2026-12-13 本人「受け手が聞き直さなくても…この件ね」): a 休暇の申請 as it is now (調整中・承認・取り消し and the reason),
 // and a person's shift on a day or a period handed in. Seen by the person and 管理者権限以上, as 勤怠 shows them.
 leave:{label:'休暇の申請',icon:'calendar-alt',find:askById,see:(a,me,role)=>isAdmin(role)||a.who===idOf(me),name:a=>askDays(a)+' '+nameOf(a.who)+'・'+(adjustOfAsk(a)?'調整中':ASK_STATE[a.state][0]),
  state:a=>dot(a.state==='wait'?'is-wait':a.state==='ok'?'is-ok':'is-cancel',adjustOfAsk(a)?'調整中':ASK_STATE[a.state][0]),
  body:(a,me,role)=>[el('div',{class:'rough-chat-refmain',text:nameOf(a.who)+'：'+askDays(a)}),sub('種類：'+leaveKind(a)),a.note?sub('メモ：'+a.note):'',a.state==='no'?sub('取り消しの理由：'+(a.why||'書かれていません'),' is-fix'):'',
   a.state!=='wait'&&a.by?sub((a.state==='no'?'取り消した人：':a.state==='ok'?'承認した人：':'')+a.by):'',openLink(ASKS_HREF(role,listOf(a),a.id),'勤怠管理の「'+(role==='company_admin'?'要対応':'申請')+'」で開く')]},
 shift:{label:'シフト',icon:'calendar-alt',find:shiftRef,see:(x,me,role)=>isAdmin(role)||x.who===idOf(me),name:x=>x.period?periodShort(x)+' '+nameOf(x.who)+'・シフトの提出':mdw(x.date)+' '+nameOf(x.who)+'・'+shiftText(x.shift),
  state:x=>x.period?dot(x.sub?'is-ok':'is-wait',x.sub?'提出済み':'未提出'):markOf(x.who,x.date)?dot(markOf(x.who,x.date).kind==='late'?'is-wait':'is-cancel',markText(markOf(x.who,x.date))):adjustOn(x.who,x.date)?dot('is-wait','調整中'):dot(x.shift?'is-ok':'is-cancel',x.shift?'出勤':'休み'),
  body:(x,me,role)=>x.period?[el('div',{class:'rough-chat-refmain',text:nameOf(x.who)+'：'+periodShort(x)+'のシフトの提出'}),x.sub?.note?sub('メモ：'+x.sub.note):'',openLink(SUBMIT_HREF(role),'勤怠管理で開く')]
   :[el('div',{class:'rough-chat-refmain',text:nameOf(x.who)+'：'+mdw(x.date)}),sub('シフト：'+shiftText(x.shift)),markOf(x.who,x.date)?sub('遅刻・欠勤：'+markText(markOf(x.who,x.date)),' is-fix'):'',askOn(x.who,x.date)?sub('休暇の申請：調整中',' is-fix'):'',openLink(WEEK_HREF(role,x.who,x.date),'勤怠管理で開く')]},
 // タスク: as it is now; the person it is given to (or who asked) finishes it from the card.
 task:{label:'タスク',icon:'clipboard-check',find:taskById,see:canSeeTask,name:t=>t.text,
  state:t=>taskDot(t),
  body:(t,me,role,ctx)=>[el('div',{class:'rough-chat-refmain',text:t.text}),t.who?sub('担当：'+personName(t.who)):'',sub('期日：'+dueText(t)+(isLate(t)?'　期日切れ':''),isLate(t)?' is-fix':''),
   t.done&&t.doneBy?sub('完了：'+personName(t.doneBy)+'　'+stamp(t.doneAt)):'',t.ref?.type==='booking'?bookingChip(t.ref.id,role):'',
   fileStrip(t),ctx?el('div',{class:'rough-chat-refacts'},ctx.openTask?button('やり取りを開く',()=>ctx.openTask(t),{class:'rough-side rough-chat-refopen'}):'',
    !t.done&&canCompleteTask(t,me,role)?button('完了にする',()=>ctx.done(t),{class:'primary rough-chat-refopen'}):''):'']},
};
export const cardName=ref=>{const c=CARDS[ref?.type],x=c?.find(ref.id);return c?c.label+'：'+(x?c.name(x):'—'):'';};
// One card. me, role: who is looking (a card they may not see says so). ctx, from the chat screen only:
// {room, open(roomId), done(task)}; without it the card has no 「この予約の会話」 and no 「完了にする」.
export function refCard(ref,me,role,ctx){
 const c=ref&&CARDS[ref.type];if(!c)return '';const x=c.find(ref.id);
 if(!x)return el('div',{class:'rough-chat-ref is-gone',text:'この'+c.label+'は削除されました。'});
 if(!c.see(x,me,role))return el('div',{class:'rough-chat-ref is-gone',text:c.label+'のカード（権限がないため表示できません）'});
 return el('div',{class:'rough-chat-ref'},el('div',{class:'rough-chat-reftop'},icon(c.icon),el('strong',{text:c.label}),c.state(x)),...c.body(x,me,role,ctx));
}

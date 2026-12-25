import {BELL,bellKey,bellSays,isLateKind} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {chores,openedChores,isAdmin,leaveChatHref} from './rough-chores.js';
import {NOW,moneyDues,dueSpan,money,bookingHref} from './rough-bookings-view.js';
import {routeHash} from '../core/router.js';
import {staffNotices,markRead,noticeHref,noticeTime} from './rough-staff-notices.js';
import {shiftBellItems,wishBellItems,askBellItems,declinedFor,markSeen,askDates,ASKS_HREF,fixAsks} from './rough-shift-submit.js';
import {idOf,soloStaff} from './rough-staff.js';
import {time,dayText} from './rough-shift-days.js';
import {roughDialog,closeTip} from './rough-settings-view.js';
import {setBellRead,stampLines,dropGone,stillTold,moneyId,bellOff} from './rough-bell-read.js';
import {gear} from './rough-gear.js';
import {adjustBellItems} from './rough-adjust.js';
import {patternBellItems} from './rough-shift-rules.js';

// 定時レポート sent by mail: a line on 会社管理者's bell too (2026-12-13 本人; the mail stays the report itself). 集計レポート's
// module is loaded after the screens start (it reads the bookings), so the line comes once it is there.
let reports=null;
import('./rough-reports-view.js').then(m=>{reports=m;}).catch(()=>{/* the bell goes on without the line */});
const whenOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）'+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const WEEK='日月火水木金土',md=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();};
const longDay=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
// The last send, until a later one goes out: sent, or not sent in red.
function reportItems(role){
 if(role!=='company_admin'||!reports)return [];
 const x=reports.lastReportSend();if(!x)return [];
 const t=+new Date(x.day+'T'+x.time),what=x.kinds.map(k=>k[1]).join('・')+'（'+md(x.day)+'）';
 if(x.failed.length)return [{kind:BELL.reportFailed,text:what+'　送り先を確かめてください',late:true,id:'r|'+x.id+'|fail',t,open:()=>reportDialog(x,role)}];
 return [{kind:BELL.reportSent,text:what,color:'green',id:'r|'+x.id,t,open:()=>reportDialog(x,role)}];
}
function reportDialog(x,role){
 const ok=!x.failed.length,sent=x.to.filter(a=>!x.failed.includes(a));
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},
  ...(ok?[el('p',{text:'定時レポートをお送りいたしましたので、ご指定のメールアドレスの受信ボックスをご確認くださいませ。'})]
   :[el('p',{class:'rough-shift-alert',text:'！ 定時レポートを送れませんでした。'}),el('p',{text:'送り先のメールアドレスを、設定の「定時レポート」でご確認ください。'})]),
  line('レポート',x.kinds.map(k=>k[1]+'（'+(k[2]===k[3]?md(k[2]):md(k[2])+'〜'+md(k[3]))+'）').join('・')),line(ok?'送った時刻':'送ろうとした時刻',longDay(x.day)+' '+x.time.replace(/^0/,'')),
  ...(ok?[line('送り先',x.to.join('、'))]:[line('送れなかった送り先',x.failed.join('、')),...(sent.length?[line('送れた送り先',sent.join('、'))]:[])]));
 const left=[button('送ったメールを表示',()=>reports.showSentMail(x.kinds[0][0]),{class:'rough-side'}),button('定時レポートの設定',()=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'report-mail'}));},{class:'rough-side'})];
 roughDialog(ok?'定時レポートの送信完了':'定時レポートの送信失敗',body,{width:560,left});
}

// Kept one release for a page still holding the old dashboard (it now marks lines by rough-bell-read.js).
export const markAwayRead=()=>{};

// 休暇の申請が取り消されました (2026-12-13 本人): the person who asked sees it, with the reason when one was written.
// The window says who declined it and when; 「チャットで相談」 opens the 1:1 chat with them, the ask's card ready to send, to talk
// about another day. In production the phone app's notification too (Deputy: the team member is told, with the comment).
const stampOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
// A leave 管理者 put in themselves (added) was never asked for, so its words have no 申請.
const declinedTitle=a=>a.added?BELL.leaveNo.added:BELL.leaveNo.ask;
const told=a=>({id:'told|'+a.id,t:a.at,own:{get:()=>!!a.seen,set:on=>markSeen(a,on)}});
const declinedItems=(me,role)=>declinedFor(me).filter(a=>stillTold(a.at)).map(a=>({kind:declinedTitle(a),text:askDates(a)+(a.why?'　'+a.why:''),color:'grey',...told(a),open:()=>declinedDialog(a,me,role)}));
function declinedDialog(a,me,role){
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},line('休む日',askDates(a)),...(a.note?[line(a.added?'メモ':'あなたのメモ',a.note)]:[]),line('取り消した人',(a.by||'—')+'（'+stampOf(a.at)+'）'),line('取り消しの理由',a.why||'書かれていません'));
 const go=href=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=href;};
 const left=[...(a.byId||a.by?[button('チャットで相談',()=>go(leaveChatHref(a,me,role)),{class:'rough-side'})]:[]),...(a.added?[]:[button('申請を表示',()=>go(ASKS_HREF(role,'no',a.id)),{class:'rough-side'})])];
 roughDialog(declinedTitle(a),body,{width:520,left,tip:(a.added?'管理者が、あなたの休暇を取り消しました。':a.back?'管理者が、承認した休暇を取り消しました。':'管理者が、あなたの休暇の申請を取り消しました。')+'\n'+(!a.back?'シフトは今のままです。':a.from===a.to?'この日は出勤になりました。':'休暇だった日は、出勤になりました。')+'\n\nほかの日で相談する時は、左下の「チャットで相談」で、取り消した人との個別のチャットを開きます（'+(a.added?'この休暇':'この申請')+'のカードが付きます）。\n'+(a.added?'休みたい時は、勤怠管理の「休暇を申請」から申請します。':'もう一度休む時は、勤怠管理の「休暇を申請」から申請し直します。')});
}
// 打刻の修正の申請 declined: told to the person as the leave is, with 管理者's reason (why2; why is the person's own).
const declinedFixItems=(me,role)=>soloStaff()?[]:fixAsks().filter(f=>f.state==='no'&&f.who===idOf(me)&&stillTold(f.at)).map(f=>({kind:BELL.punchNo,text:dayText(f.date)+(f.why2?'　'+f.why2:''),color:'grey',...told(f),open:()=>declinedFixDialog(f,role)}));
function declinedFixDialog(f,role){
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},line('対象の日',dayText(f.date)),line('申請の時間',time(f.from)+'–'+time(f.to)),line('取り消した人',(f.by||'—')+'（'+stampOf(f.at)+'）'),line('取り消しの理由',f.why2||'書かれていません'));
 const left=button('申請を表示',()=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=ASKS_HREF(role,'no',f.id);},{class:'rough-side'});
 roughDialog(BELL.punchNo,body,{width:520,left,tip:'管理者が、あなたの打刻の修正の申請を取り消しました。\n勤務の記録は今のままです。\n\nもう一度申請する時は、勤怠管理の「出退勤」で、その日の行を押します。'});
}

// The bell at the top right of the new screens: what the person must deal with (the dashboard's 対応が必要)
// and, for 管理者権限以上, money whose deadline is within a day. Each line opens the thing; the full lists are on the dashboard.
// Opened, a line stays in its place in grey and is not counted; 「未読にする」 puts it back (2026-12-23 本人「一回見るだけ見て…後でやろう」). It
// goes once the thing is put right, from the dashboard too. The dashboard's 対応が必要 keeps it until then, opened or not.
const EXPIRY=['vehicle','licence','doc'];
function bellItems(me,role){
 // Red as in the list: late or gone wrong (期日切れ・未完了・希望の日時が過ぎた・失敗・キャンセル・期限切れ); orange: the next thing to do.
 // 担当の変更が必要 (a person off or late on an assigned booking) is red too, and says the whole of it: the words, then the
 // booking (受付番号・日時・お客様).
 const open=chores(me,role),line=x=>({kind:x.kind,text:x.away?x.text:x.b?x.b.name+'　'+x.b.no:x.text,href:x.href,late:!!x.late||!!x.away||isLateKind(x.kind)||/切れ/.test(x.text),id:x.id,no:x.b?.no,t:x.since,guess:x.guess,
  ...(x.ref?{}:{sub:x.sub,level:x.level,again:x.again,always:true}),...(x.away?{sub:x.b.no+'　'+whenOf(x.away.t)+'　'+x.b.name+' 様'}:{}),told:x.told});
 // Past its due date, a vehicle, a licence or a paper always stands in the list: the many lines of the bookings would hide it.
 const list=open.map(x=>{const l=line(x);return l.late&&EXPIRY.includes(x.ref?.type)?{...l,always:true}:l;}),seen=new Set(open.filter(x=>x.b).map(x=>x.b.no+'|'+x.kind));
 if(isAdmin(role))for(const d of moneyDues())if(d.soon&&!seen.has(d.b.no+'|'+d.kind))list.push({kind:d.kind+BELL.soon.end,text:d.b.name+'　'+money(d.sum)+'　'+dueSpan(d),href:bookingHref(d.b.no),late:false,id:moneyId(d),t:Math.max(d.due-864e5,d.since||0),soon:true,always:true});
 // told: off 対応が必要 already, last.
 return [...list.filter(x=>x.late),...list.filter(x=>!x.late),...openedChores(me,role).map(x=>line({...x,told:true})).filter(x=>stillTold(x.t??x.guess))];
}
// お知らせ: what only tells something, and the person's own シフトの提出, a short list of their own above あなたの予定の変更, so the many lines of
// 対応が必要 never push them out of the bell (it shows 8 of those).
const newsItems=(me,role)=>[...askBellItems(role),...shiftBellItems(me,role).map(x=>({...x,again:true})),...adjustBellItems(me,role),...patternBellItems(me,role),...wishBellItems(me,role),...declinedItems(me,role),...declinedFixItems(me,role),...reportItems(role)];
// The late first; in each, the newest first, opened or not.
const newest=(a,b)=>b.t-a.t,inTime=list=>[true,false].flatMap(late=>list.filter(x=>!!x.late===late).sort(newest));
// 対応が必要: the late ones by the time they came, the rest as they stand.
const lateInTime=list=>{const late=x=>x.late&&!x.told;return [...list.filter(late).sort(newest),...list.filter(x=>!late(x))];};
const noticeItems=(me,role)=>staffNotices(me).map(n=>({kind:n.label,text:n.text,color:n.color,t:Math.min(n.t,NOW),read:n.read,href:noticeHref(n,me,role),setRead:on=>markRead([n.id],on)}));
// Every line, each with its time and whether it was opened (rough-bell-read.js). The kinds the person left out (設定 › 通知) are taken away
// last, so their marks stay; board: 対応が必要 with them, as the dashboard has it.
function bellLines(me,role){
 const todo=bellItems(me,role),news=newsItems(me,role);stampLines(me,role,[...todo,...news]);dropGone(me,role,[...todo,...news]);
 const off=bellOff(me,role),shows=x=>!off[bellKey(x.kind)];
 return {todo:lateInTime(todo.filter(shows)),news:inTime(news.filter(shows)),notices:noticeItems(me,role).filter(shows),board:todo};
}
const unreadOf=l=>[...l.todo,...l.news,...l.notices].filter(x=>!x.read).length;
let user=null;
export const roughBellCount=(me,role)=>{user=[me,role];return unreadOf(bellLines(me,role));};
// 自動でキャンセル・お客様が定期をやめた: the booking opened from 予約一覧 is read on the bell of the one who opened it.
addEventListener('rough-booking-opened',e=>{if(user)for(const x of bellItems(...user))if(TOLD.includes(x.kind)&&x.no===e.detail)setBellRead(...user,x.id,true);});
// A kind left out or put back on 設定 › 通知: the number at once.
// So does a licence, a vehicle or a document added, renewed or removed.
for(const e of ['rough-bell-off','rough-assets'])addEventListener(e,()=>{const bell=document.querySelector('button.bell');if(bell&&user)showBellCount(bell,...user);});
const TOLD=[BELL.autoCancel,BELL.seriesEnd];
// The number on the bell and at the top of its window, read again now.
export function showBellCount(bell,me,role){
 const n=roughBellCount(me,role),badge=bell.querySelector('.notification-count'),head=bell.parentElement?.querySelector('.rough-bell .rough-bell-count');
 badge.hidden=!n;badge.textContent=n>99?'99+':String(n);bell.setAttribute('aria-label','通知（'+n+'件）');if(head)head.textContent='通知（'+n+'件）';
}
// One line: what it is, when it came, then the words. The whole line opens it; 「未読にする」 stands on the ones opened, always there (a phone has
// no pointer to rest on them), its room kept on the others so nothing moves.
function bellLine(x,close,recount){
 const say=bellSays(x.kind)+'：'+x.text+(x.sub?'\n'+x.sub:''),inside=el('span',{class:'rough-bk-dot is-'+(x.color||(x.late?'red':'orange'))},bellSays(x.kind)),
  go=()=>{x.setRead(true);close();if(x.open)x.open();else if(x.again&&location.hash===x.href)dispatchEvent(new Event('hashchange'));},
  open=el(x.href?'a':'button',{...(x.href?{href:x.href}:{type:'button'}),class:'rough-bell-open','aria-label':say,onclick:go},inside),
  back=button('未読にする',()=>{x.setRead(false);x.read=false;line.classList.remove('is-read');open.focus({preventScroll:true});recount();},{class:'rough-bell-unread','aria-label':'未読にする：'+say}),
  line=el('li',{class:x.read?'is-read':null},open,back,el('span',{class:'rough-bell-time',text:noticeTime(x.t)}),el('span',{class:'rough-bell-text'},x.text,x.sub?el('small',{text:x.sub}):null));
 return line;
}
// 対応が必要: the first 8 not opened yet, every one put back to unread, and the 5 opened last, each in its place, so what was opened never
// pushes the rest far down. always: the lines of 勤怠 (rough-shift-submit.js shiftChores) all stand here, not counted in the 8 nor the 5, so
// neither they nor the bookings push the other out; so does the money due within a day, which is on the bell alone. The others are on the dashboard.
const SHOW=8,OPENED=5;
function linesShown(todo){
 let n=0;const last=new Set(todo.filter(x=>x.read&&!x.always).sort((a,b)=>b.order-a.order).slice(0,OPENED));
 return todo.filter(x=>x.always||(x.read?last.has(x):x.back||x.told||++n<=SHOW));
}
export function roughBellPopover(bell,me,role){
 const lines=bellLines(me,role),shown=linesShown(lines.todo),onBoard=list=>list.filter(x=>!x.told&&!x.soon).length,rest=onBoard(lines.board)-onBoard(shown);
 const recount=()=>{showBellCount(bell,me,role);sayUnread();},row=x=>bellLine(x,()=>close(),recount);
 const part=(title,list,more=null)=>list.length?el('div',{class:'rough-bell-notices'},el('div',{class:'rough-bell-subhead'},title,more),el('ul',{class:'rough-bell-list'},list.map(row))):null;
 const changes=el('strong'),allRead=button('すべて既読',()=>{lines.notices.forEach(x=>x.setRead(true));close();recount();},{class:'rough-bell-readall'});
 function sayUnread(){const n=lines.notices.filter(x=>!x.read).length;changes.textContent='あなたの予定の変更'+(n?'（未読 '+n+'件）':'');allRead.hidden=!n;}
 sayUnread();
 const panel=el('section',{class:'notification-popover rough-bell',role:'region','aria-label':'通知'},
  el('header',{},el('strong',{class:'rough-bell-count',text:'通知（'+unreadOf(lines)+'件）'}),
   gear('通知',['comms'],role,()=>close())),
  shown.length?el('ul',{class:'rough-bell-list'},shown.map(row)):el('p',{text:rest>0?'鈴に出す通知はありません。':'今、対応が必要なものはありません。'}),
  part(el('strong',{text:'お知らせ'}),lines.news),
  // あなたの予定の変更: newest first.
  part(changes,lines.notices,allRead),
  el('footer',{},el('a',{href:routeHash(role,'/dashboard/',new URLSearchParams({rough:'1'})),onclick:()=>close(),text:'ダッシュボードを表示'+(rest>0?'（'+(shown.length?'ほか':'')+rest+'件）':'')})));
 const abort=new AbortController();
 function close(){panel.remove();bell.setAttribute('aria-expanded','false');abort.abort();}
 bell.setAttribute('aria-expanded','true');bell.after(panel);
 document.addEventListener('click',event=>{if(!panel.contains(event.target)&&!bell.contains(event.target))close();},{signal:abort.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!closeTip()){close();bell.focus();}},{signal:abort.signal});
 return close;
}

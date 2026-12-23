import {el,button} from './elements.js';
import {chores,isAdmin,leaveChatHref} from './rough-chores.js';
import {moneyDues,dueSpan,money,bookingHref} from './rough-bookings-view.js';
import {routeHash} from '../core/router.js';
import {staffNotices,markRead,noticeHref,noticeTime} from './rough-staff-notices.js';
import {shiftBellItems,shortBellItems,askBellItems,declinedFor,markSeen,askDates,ASKS_HREF,fixAsks} from './rough-shift-submit.js';
import {idOf,soloStaff} from './rough-staff.js';
import {time,dayText} from './rough-shift-days.js';
import {roughDialog} from './rough-settings-view.js';
import {adjustBellItems} from './rough-adjust.js';
import {patternBellItems} from './rough-shift-rules.js';

// 定時レポート sent by mail: a line on 会社管理者's bell too (2026-12-13 本人; the mail stays the report itself). 集計レポート's
// module is loaded after the screens start (it reads the bookings), so the line comes once it is there.
let reports=null;
import('./rough-reports-view.js').then(m=>{reports=m;}).catch(()=>{/* the bell goes on without the line */});
const READ='sukimakun-preview-report-notice-1';
const readList=()=>{try{return JSON.parse(sessionStorage.getItem(READ))||[];}catch{return [];}};
const markReport=id=>{try{sessionStorage.setItem(READ,JSON.stringify([...readList(),id].slice(-20)));}catch{/* this load only */}};
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(READ);sessionStorage.removeItem(AWAY_READ);}catch{/* nothing kept */}});
// 担当の替えが必要 (2026-12-13 本人「大事なものは、ダッシュボードと鈴のアラートのダブルで」): the bell and the dashboard's 対応が必要
// show it from the one list (chores → needsAction), so it goes from both at once when it is put right (the assignment or 勤怠
// changed). Opening it on either marks it read here: the bell no longer counts it and shows it in grey; 対応が必要 keeps it until
// it is put right. Kept by each line's id (a new reason is a new line, unread again).
const AWAY_READ='sukimakun-preview-away-read-1';
const awayRead=()=>{try{return JSON.parse(sessionStorage.getItem(AWAY_READ))||[];}catch{return [];}};
export const isAwayRead=id=>awayRead().includes(id);
export function markAwayRead(id){if(!id||isAwayRead(id))return;try{sessionStorage.setItem(AWAY_READ,JSON.stringify([...awayRead(),id].slice(-200)));}catch{/* this load only */}}
const whenOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）'+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const WEEK='日月火水木金土',md=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();};
const longDay=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
// Sent: one line until read (as あなたの予定の変更). Not sent: a red line until a later send goes out.
function reportItems(role){
 if(role!=='company_admin'||!reports)return [];
 const x=reports.lastReportSend();if(!x)return [];
 const what=x.kinds.map(k=>k[1]).join('・')+'（'+md(x.day)+'）';
 if(x.failed.length)return [{kind:'定時レポートの送信失敗',text:what+'　送り先を確かめてください',late:true,open:()=>reportDialog(x,role)}];
 if(readList().includes(x.id))return [];
 return [{kind:'定時レポートの送信完了',text:what+'　'+x.time.replace(/^0/,''),color:'green',open:()=>{markReport(x.id);reportDialog(x,role);}}];
}
function reportDialog(x,role){
 const ok=!x.failed.length,sent=x.to.filter(a=>!x.failed.includes(a));
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},
  ...(ok?[el('p',{text:'定時レポートをお送りいたしましたので、ご指定のメールアドレスの受信ボックスをご確認くださいませ。'})]
   :[el('p',{class:'rough-shift-alert',text:'！ 定時レポートを送れませんでした。'}),el('p',{text:'送り先のメールアドレスを、設定の「定時レポート」でご確認ください。'})]),
  line('レポート',x.kinds.map(k=>k[1]+'（'+(k[2]===k[3]?md(k[2]):md(k[2])+'〜'+md(k[3]))+'）').join('・')),line(ok?'送った時刻':'送ろうとした時刻',longDay(x.day)+' '+x.time.replace(/^0/,'')),
  ...(ok?[line('送り先',x.to.join('、'))]:[line('送れなかった送り先',x.failed.join('、')),...(sent.length?[line('送れた送り先',sent.join('、'))]:[])]));
 const left=[button('送ったメールを見る',()=>reports.showSentMail(x.kinds[0][0]),{class:'rough-side'}),button('定時レポートの設定',()=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'report-mail'}));},{class:'rough-side'})];
 roughDialog(ok?'定時レポートの送信完了':'定時レポートの送信失敗',body,{width:560,left});
}

// 休暇の申請が取り消されました (2026-12-13 本人): the person who asked sees it, with the reason when one was written, until opened.
// The window says who declined it and when; 「チャットで相談」 opens the 1:1 chat with them, the ask's card ready to send, to talk
// about another day. In production the phone app's notification too (Deputy: the team member is told, with the comment).
const stampOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
// A leave 管理者 put in themselves (added) was never asked for, so its words have no 申請.
const declinedTitle=a=>a.added?'休暇が取り消されました':'休暇の申請が取り消されました';
const declinedItems=(me,role)=>declinedFor(me).map(a=>({kind:declinedTitle(a),text:askDates(a)+(a.why?'　'+a.why:''),color:'grey',open:()=>{markSeen(a);declinedDialog(a,me,role);}}));
function declinedDialog(a,me,role){
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},line('休む日',askDates(a)),...(a.note?[line(a.added?'メモ':'あなたのメモ',a.note)]:[]),line('取り消した人',(a.by||'—')+'（'+stampOf(a.at)+'）'),line('取り消しの理由',a.why||'書かれていません'));
 const go=href=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=href;};
 const left=[...(a.byId||a.by?[button('チャットで相談',()=>go(leaveChatHref(a,me,role)),{class:'rough-side'})]:[]),...(a.added?[]:[button('申請を見る',()=>go(ASKS_HREF(role,'no',a.id)),{class:'rough-side'})])];
 roughDialog(declinedTitle(a),body,{width:520,left,tip:(a.added?'管理者が、あなたの休暇を取り消しました。':a.back?'管理者が、承認した休暇を取り消しました。':'管理者が、あなたの休暇の申請を取り消しました。')+'\n'+(!a.back?'シフトは今のままです。':a.from===a.to?'この日は出勤になりました。':'休暇だった日は、出勤になりました。')+'\n\nほかの日で相談する時は、左下の「チャットで相談」で、取り消した人との個別のチャットを開きます（'+(a.added?'この休暇':'この申請')+'のカードが付きます）。\n'+(a.added?'休みたい時は、勤怠管理の「休暇を申請」から申請します。':'もう一度休む時は、勤怠管理の「休暇を申請」から申請し直します。')});
}
// 打刻の修正の申請 declined: told to the person as the leave is, with 管理者's reason (why2; why is the person's own).
const declinedFixItems=(me,role)=>soloStaff()?[]:fixAsks().filter(f=>f.state==='no'&&f.who===idOf(me)&&!f.seen).map(f=>({kind:'打刻の修正の申請が取り消されました',text:dayText(f.date)+(f.why2?'　'+f.why2:''),color:'grey',open:()=>{markSeen(f);declinedFixDialog(f,role);}}));
function declinedFixDialog(f,role){
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const body=el('div',{class:'rough-bell-mail'},line('対象の日',dayText(f.date)),line('申請の時間',time(f.from)+'–'+time(f.to)),line('取り消した人',(f.by||'—')+'（'+stampOf(f.at)+'）'),line('取り消しの理由',f.why2||'書かれていません'));
 const left=button('申請を見る',()=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=ASKS_HREF(role,'no',f.id);},{class:'rough-side'});
 roughDialog('打刻の修正の申請が取り消されました',body,{width:520,left,tip:'管理者が、あなたの打刻の修正の申請を取り消しました。\n勤務の記録は今のままです。\n\nもう一度申請する時は、勤怠管理の「出退勤」で、その日の行を押します。'});
}

// The bell at the top right of the new screens: what the person must deal with (the dashboard's 対応が必要)
// and, for 管理者権限以上, money whose deadline is within a day. Each line opens the thing; the full lists are on the dashboard.
function bellItems(me,role){
 // Red as in the list: late or gone wrong (期日切れ・終了がまだ・過ぎた・失敗・キャンセル・期限切れ); orange: the next thing to do.
 // 担当の替えが必要 (a person off or late on an assigned booking) is red too, and says the whole of it: the words, then the
 // booking (受付番号・日時・お客様).
 const RED=/期日切れ|終了がまだ|過ぎた|失敗|キャンセル/;
 const list=chores(me,role).map(x=>({kind:x.kind,text:x.away?x.text:x.b?x.b.name+'　'+x.b.no:x.text,href:x.href,late:!!x.away||RED.test(x.kind)||/切れ/.test(x.text),
  ...(x.away?{sub:x.b.no+'　'+whenOf(x.away.t)+'　'+x.b.name+' 様',awayId:x.away.id,read:isAwayRead(x.away.id)}:{})}));
 const seen=new Set(chores(me,role).filter(x=>x.b).map(x=>x.b.no+'|'+x.kind));
 if(isAdmin(role))for(const d of moneyDues())if(d.soon&&!seen.has(d.b.no+'|'+d.kind))list.push({kind:d.kind+'の期日が近い',text:d.b.name+'　'+money(d.sum)+'　'+dueSpan(d),href:bookingHref(d.b.no),late:false});
 // The ones opened (担当の替えが必要, read) go last.
 return [...list.filter(x=>!x.read&&x.late),...list.filter(x=>!x.read&&!x.late),...list.filter(x=>x.read)];
}
// The count: what needs the person, and the changes to their own times they have not read (あなたの予定の変更).
// お知らせ: シフトの提出 and 定時レポート, a short list of their own above あなたの予定の変更, so the many lines of 対応が必要 never
// push them out of the bell (it shows 8 of those).
const newsItems=(me,role)=>{const list=[...shortBellItems(role),...askBellItems(role),...shiftBellItems(me,role),...adjustBellItems(me,role),...patternBellItems(me,role),...declinedItems(me,role),...declinedFixItems(me,role),...reportItems(role)];return [...list.filter(x=>x.late),...list.filter(x=>!x.late)];};
export const roughBellCount=(me,role)=>bellItems(me,role).filter(x=>!x.read).length+newsItems(me,role).length+staffNotices(me).filter(n=>!n.read).length;
const bellLine=(x,close)=>el('li',{class:[x.sub?'is-long':'',x.read?'is-read':''].filter(Boolean).join(' ')||null},el(x.open?'button':'a',{...(x.open?{type:'button',onclick:()=>{close();x.open();}}:{href:x.href,onclick:()=>{markAwayRead(x.awayId);close();}}),title:x.kind+'：'+x.text+(x.sub?'\n'+x.sub:'')},
 el('span',{class:'rough-bk-dot is-'+(x.color||(x.late?'red':'orange'))},x.kind),x.sub?el('span',{class:'rough-bell-text'},el('span',{text:x.text}),el('small',{text:x.sub})):el('span',{class:'rough-bell-text',text:x.text})));
function newsList(me,role,close){
 const list=newsItems(me,role);if(!list.length)return null;
 return el('div',{class:'rough-bell-notices rough-bell-news'},el('div',{class:'rough-bell-subhead'},el('strong',{text:'お知らせ'})),el('ul',{class:'rough-bell-list'},list.map(x=>bellLine(x,close))));
}
// あなたの予定の変更 under the list: newest first, the unread in bold, all of them in a short scrolling list. Opening one marks it read.
function noticeList(me,role,close){
 const list=staffNotices(me),unread=list.filter(n=>!n.read);
 if(!list.length)return null;
 return el('div',{class:'rough-bell-notices'},
  el('div',{class:'rough-bell-subhead'},el('strong',{text:'あなたの予定の変更'+(unread.length?'（未読 '+unread.length+'件）':'')}),
   unread.length?button('すべて既読',()=>{markRead(unread.map(n=>n.id));close();},{class:'rough-bell-readall'}):null),
  el('ul',{class:'rough-bell-list is-notices'},list.map(n=>{const href=noticeHref(n,me,role);
   return el('li',{class:n.read?'is-read':'is-unread'},el(href?'a':'button',{...(href?{href}:{type:'button'}),title:n.label+'：'+n.text,onclick:()=>{markRead([n.id]);close();}},
    el('span',{class:'rough-bk-dot is-'+n.color},n.label),el('span',{class:'rough-bell-text',text:n.text}),el('span',{class:'rough-bell-time',text:noticeTime(n.t)})));})));
}
export function roughBellPopover(bell,me,role){
 const items=bellItems(me,role),SHOW=8;
 const panel=el('section',{class:'notification-popover rough-bell',role:'region','aria-label':'通知'},
  el('header',{},el('strong',{text:'通知（'+roughBellCount(me,role)+'件）'})),
  // A line opens its thing (href), or a small window of its own (open: 定時レポート).
  items.length?el('ul',{class:'rough-bell-list'},items.slice(0,SHOW).map(x=>bellLine(x,close))):el('p',{text:'今、対応が必要なものはありません。'}),
  newsList(me,role,()=>close()),noticeList(me,role,()=>close()),
  el('footer',{},el('a',{href:routeHash(role,'/dashboard/',new URLSearchParams({rough:'1'})),onclick:()=>close(),text:items.length>SHOW?'ほか'+(items.length-SHOW)+'件をダッシュボードで見る':'ダッシュボードで見る'})));
 const abort=new AbortController();
 function close(){panel.remove();bell.setAttribute('aria-expanded','false');abort.abort();}
 bell.setAttribute('aria-expanded','true');bell.after(panel);
 document.addEventListener('click',event=>{if(!panel.contains(event.target)&&!bell.contains(event.target))close();},{signal:abort.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){close();bell.focus();}},{signal:abort.signal});
 return close;
}

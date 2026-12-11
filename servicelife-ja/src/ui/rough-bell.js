import {el,button} from './elements.js';
import {chores,isAdmin} from './rough-chores.js';
import {moneyDues,dueSpan,money,bookingHref} from './rough-bookings-view.js';
import {routeHash} from '../core/router.js';
import {staffNotices,markRead,noticeHref,noticeTime} from './rough-staff-notices.js';

// The bell at the top right of the new screens: what the person must deal with (the dashboard's 対応が必要)
// and, for 管理者権限以上, money whose deadline is within a day. Each line opens the thing; the full lists are on the dashboard.
function bellItems(me,role){
 // Red as in the list: late or gone wrong (期日切れ・終了がまだ・過ぎた・失敗・キャンセル・期限切れ); orange: the next thing to do.
 const RED=/期日切れ|終了がまだ|過ぎた|失敗|キャンセル/;
 const list=chores(me,role).map(x=>({kind:x.kind,text:x.b?x.b.name+'　'+x.b.no:x.text,href:x.href,late:RED.test(x.kind)||/切れ/.test(x.text)}));
 const seen=new Set(chores(me,role).filter(x=>x.b).map(x=>x.b.no+'|'+x.kind));
 if(isAdmin(role))for(const d of moneyDues())if(d.soon&&!seen.has(d.b.no+'|'+d.kind))list.push({kind:d.kind+'の期日が近い',text:d.b.name+'　'+money(d.sum)+'　'+dueSpan(d),href:bookingHref(d.b.no),late:false});
 return [...list.filter(x=>x.late),...list.filter(x=>!x.late)];
}
// The count: what needs the person, and the changes to their own times they have not read (あなたの予定の変更).
export const roughBellCount=(me,role)=>bellItems(me,role).length+staffNotices(me).filter(n=>!n.read).length;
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
  items.length?el('ul',{class:'rough-bell-list'},items.slice(0,SHOW).map(x=>el('li',{},el('a',{href:x.href,onclick:()=>close()},
   el('span',{class:'rough-bk-dot is-'+(x.late?'red':'orange')},x.kind),el('span',{class:'rough-bell-text',text:x.text}))))):el('p',{text:'今、対応が必要なものはありません。'}),
  noticeList(me,role,()=>close()),
  el('footer',{},el('a',{href:routeHash(role,'/dashboard/',new URLSearchParams({rough:'1'})),onclick:()=>close(),text:items.length>SHOW?'ほか'+(items.length-SHOW)+'件をダッシュボードで見る':'ダッシュボードで見る'})));
 const abort=new AbortController();
 function close(){panel.remove();bell.setAttribute('aria-expanded','false');abort.abort();}
 bell.setAttribute('aria-expanded','true');bell.after(panel);
 document.addEventListener('click',event=>{if(!panel.contains(event.target)&&!bell.contains(event.target))close();},{signal:abort.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){close();bell.focus();}},{signal:abort.signal});
 return close;
}

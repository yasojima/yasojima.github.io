import {BELL} from './rough-bell-kinds.js';
import {el,button} from './elements.js';
import {shiftState,keepShifts,dayKey,idOf,nameOf,staffInfo,soloStaff} from './rough-staff.js';
import {askById,askOn,askDates,shiftText,plannedShift,WEEK_HREF} from './rough-shift-submit.js';
import {dayText} from './rough-shift-days.js';
import {postMessage,dmId} from './rough-chat-store.js';
import {roughDialog} from './rough-settings-view.js';
import {routeHash} from '../core/router.js';

// 調整中 (2026-12-16 本人「基本的にはシフトを出します。それに対して管理者権限以上のあるスタッフから…調整してくれないみたいなのが
// あったら、そこが調整中に表示が切り替わる」): a shift needs no answer; when 管理者 asks the person to move a day, the day shows
// 調整中 to both until the shift is changed, the ask answered, or 管理者 ends it. The request is a message in their 1:1 chat with
// the day's card, so the talk goes on there, and a line on the person's bell until it ends.
// Every request asked stays in shiftState.adjustLog ([{key, text, by, byId, at}]) after it is ended (勤怠の履歴).
// shiftState.adjusts = {key: {text, by, byId, at, seen}}; key: a person's day (dayKey), or 'leave:K-2' for a 休暇の申請 waiting.
const ADJUST_TEXT='シフトの調整をお願いします。';
function adjusts(){
 if(!shiftState.adjusts){const by='Alex Morgan';shiftState.adjusts={[dayKey('Kevin Doyle','2026-12-09')]:{text:'この日の出勤を、12月8日（火）に移せますか？人数が足りないためです。',by,byId:idOf(by),at:+new Date(2026,11,7,17,30),seen:false}};}
 return shiftState.adjusts;
}
const keyOf=ref=>ref.type==='leave'?'leave:'+ref.id:ref.id;
export const dayRef=(who,date)=>{const a=askOn(who,date);return a?{type:'leave',id:a.id}:{type:'shift',id:idOf(who)+'|'+date};};
// The request open on a person's day: the day's own, or the one on the 休暇の申請 waiting for an answer there.
export const adjustOn=(who,date)=>adjusts()[dayKey(who,date)]||adjusts()['leave:'+askOn(who,date)?.id]||null;
export const adjustOfAsk=a=>a?.state==='wait'?adjusts()['leave:'+a.id]||null:null;
// Only for someone else's day that is still to come.
export const canAdjust=(who,date,today,me)=>!soloStaff()&&date>=today&&idOf(who)!==idOf(me)&&!!staffInfo(nameOf(who));
// at: when the message went out in the chat.
export function noteAdjust(ref,me,text,at){adjusts()[keyOf(ref)]={text:text||ADJUST_TEXT,by:nameOf(me),byId:idOf(me),at,seen:false};logNow();keepShifts();}
// The open requests not in the log yet (the sample, and a tab opened before the log) go into it.
function logNow(){const log=shiftState.adjustLog||=[];for(const [key,a] of Object.entries(adjusts()))if(!log.some(x=>x.key===key&&x.at===a.at))log.push({key,text:a.text,by:a.by,byId:a.byId,at:a.at});return log;}
export const adjustLog=logNow;
export function askAdjust(who,date,me,text){
 const ref=dayRef(who,date),m=postMessage(dmId(me,who),me,'@'+nameOf(who)+' '+text,ref,{to:[who]});
 noteAdjust(ref,me,text,m.t);
}
export function endAdjust(who,date){logNow();const a=askOn(who,date);delete adjusts()[dayKey(who,date)];if(a)delete adjusts()['leave:'+a.id];}
// 「チャットで相談」 from 勤怠: their 1:1 chat with the card and the words written so far; the day turns 調整中 once it is sent.
export const adjustHref=(ref,who,me,role,say='')=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:dmId(me,who),ref:ref.type+':'+ref.id,adjust:'1',...(say?{say}:{})}));

const stampOf=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
export const adjustBy=a=>a.by+'（'+stampOf(a.at)+'）';
// What the open request is on (a day, or a 休暇の申請), for the link into the chat; and read, as on the bell.
export const adjustRef=(who,date)=>{const k=adjustKey(who,date);return k.startsWith('leave:')?{type:'leave',id:k.slice(6)}:{type:'shift',id:k};};
export const seeAdjust=(who,date)=>{const a=adjustOn(who,date);if(a&&!a.seen){a.seen=true;keepShifts();}};
// The person's own: what is asked of them, from the bell or from their day on the table; they answer in the chat.
export function adjustDialog(key,me,role){
 const a=adjusts()[key];if(!a)return;a.seen=true;keepShifts();
 const ask=key.startsWith('leave:')?askById(key.slice(6)):null,[who,date]=ask?[ask.who,ask.from]:key.split('|');
 const line=(k,v)=>el('p',{class:'rough-bell-mailline'},el('span',{text:k+'：'}),el('strong',{text:v}));
 const go=href=>{document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());location.hash=href;};
 const body=el('div',{class:'rough-bell-mail'},...(ask?[line('休暇の申請',askDates(ask))]:[line('日',dayText(date)),line('今のシフト',shiftText(plannedShift(who,date)))]),line('内容',a.text),line('送った人',adjustBy(a)));
 roughDialog('シフトの調整の依頼',body,{width:520,left:[button('チャットで相談',()=>go(adjustHref(ask?{type:'leave',id:ask.id}:{type:'shift',id:key},a.byId,me,role).replace('&adjust=1','')),{class:'rough-side'}),button('シフトを表示',()=>go(WEEK_HREF(role,idOf(who),date)),{class:'rough-side'})],
  tip:'管理者から、この'+(ask?'休暇':'日')+'の調整の依頼が届いています。\nシフトは、まだ変わっていません。\n\n① 左下の「チャットで相談」を押します。\n② 依頼した人とのチャットが開くので、返事を送ります。\n\n管理者がシフトを直すか、調整を終えると、「調整中」は消えます。'});
}
export const adjustBellItems=(me,role)=>soloStaff()?[]:Object.entries(adjusts()).filter(([k])=>{const ask=k.startsWith('leave:')?askById(k.slice(6)):null;return ask?ask.state==='wait'&&ask.who===idOf(me):k.split('|')[0]===idOf(me);})
 .map(([k,a])=>{const ask=k.startsWith('leave:')?askById(k.slice(6)):null;return {kind:BELL.adjust,text:(ask?askDates(ask):dayText(k.split('|')[1]))+'　'+a.text,color:'orange',id:'adjust|'+k+'|'+a.at,t:a.at,own:{get:()=>!!a.seen,set:on=>{if(!!a.seen!==on){a.seen=on;keepShifts();}}},open:()=>adjustDialog(k,me,role)};});
export const adjustKey=(who,date)=>adjusts()[dayKey(who,date)]?dayKey(who,date):'leave:'+askOn(who,date)?.id;

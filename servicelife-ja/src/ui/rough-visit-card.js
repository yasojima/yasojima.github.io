import {el,button,icon} from './elements.js';
import {roughDialog,clipText,accessOf} from './rough-settings-view.js';
import {openBeside} from './rough-beside.js';
import {STATE} from './rough-bell-kinds.js';
import * as bookings from './rough-bookings-view.js';
import {staffAvatar,soloStaff} from './rough-staff.js';
import {workHref} from './rough-chores.js';
import {customerHref} from './rough-customers-parts.js';
import {menuNow} from './rough-menu.js';
import {parseRoute} from '../core/router.js';

// What a booking is and who goes, in one window beside the pressed card, without leaving 予約スケジュール (Jobber: "click it to open
// a pop-up with an overview of the appointment": the client, the team, the location, start and end, the line items, 「Edit」 and
// 「View Details」). 予約を開く goes to the booking; the grey buttons open 予約一覧's own windows.
const ACTS=['日時を変更','割り当てを変更','割り当てを確定','承認','下見を追加','下見を完了','日時を確定','他の日時を提案','作業を完了','日時を取り消す','同じ内容で新規作成'];
export const hoursText=h=>(h>=1?Math.floor(h)+'時間':'')+(h%1?Math.round(h%1*60)+'分':'');
// 10:30〜13:30, and 22:00〜翌2:00 past midnight (as a night shift is written): the hour it starts and how long it is.
const clock=h=>Math.floor(h)+':'+String(Math.round(h%1*60)).padStart(2,'0');
export const spanText=(from,len)=>clock(from)+'〜'+(from+len>=24?'翌'+clock(from+len-24):clock(from+len));
const tel=n=>el('a',{href:'tel:'+n.replace(/\s/g,''),text:n});
// The faces of who goes: one person, or the team's members.
export const faces=(who,size=18,max=4)=>{const list=who?bookings.teamOf(who)||[who]:[];return list.length?el('span',{class:'rough-faces'},...list.slice(0,max).map(n=>staffAvatar(n,size))):null;};

// How the booking is moved on the calendar (it is dragged by the office only, from its card).
const moveTip=(when,v,x)=>'今は、'+when+(v.at.slice(11,16)==='00:00'?'時間未定':x.range)+'の予約です。\n\n① カードをつかんで、別の日時へ運びます。\n'+(soloStaff()?'':'「日」の表では、別の担当へも運べます。\n')+'② 置きたい所で離します。\n③ 開いた小窓で確かめて、右下の緑のボタンを押します。\n\n希望にない日時にした時は、お客様の返事を待ちます。\n日時を変えた時のメールは、10分後に送ります。\n\n・所要時間を変える：「週」と「日」の表で、カードの下の端を引きます。\n・日時を取り消す：左の「日時未確定の予約」へ運びます。';
const PICK_TIP='① 「日時を確定」を押します。予約のページの「日時選択」が開きます。\n② 決める日時の「確定」を押します。\n\n希望の日時に行けない時は、「他の日時を提案」を押します。';
export function openVisit(anchor,{b,x,v=null,need=[],office,paint}){
 // What needs doing is named here; its sentence is in the ⓘ. A booking with no date goes on to where its date is fixed.
 const kinds=[...new Set(need.map(n=>n.kind))].filter(k=>k!==x.state),undated=office&&!v,tip=[...need.map(n=>(n.kind===x.state?'':n.kind+'：\n')+n.text),undated?(x.state===STATE.noDate&&b.slots?.length?PICK_TIP:''):office&&x.drag?moveTip(bookings.when(v.at).replace(/\s*(\d+:\d+.*|時間未定)$/,''),v,x):''].filter(Boolean).join('\n\n');
 const members=v?.staff?bookings.teamOf(v.staff):null,step=need.find(n=>n.step)?.step||'';
 const row=(k,...c)=>[el('dt',{text:k}),el('dd',{},...c)];
 const when=v?bookings.when(v.at).replace(/\s*(\d+:\d+.*|時間未定)$/,''):'',role=parseRoute(location.hash).role,rest=bookings.left(b),[pay,payKind]=bookings.payOf(b),note=b.notes?.[0]?.text;
 const body=el('div',{class:'rough-visit'},
  el('div',{class:'rough-visit-state '+x.kind},el('i',{'aria-hidden':'true'}),el('strong',{text:x.state})),
  kinds.length?el('ul',{class:'rough-visit-need'},...kinds.map(k=>el('li',{text:k}))):null,
  el('dl',{},
   ...(v?row(v.survey?'下見の日時':'日時',el('strong',{text:when+' '+(v.at.slice(11,16)==='00:00'?'時間未定':x.range)}),el('span',{class:'is-sub is-len',text:hoursText(v.len)})):row('希望の日時',...(b.slots?.length?b.slots.map(s=>el('div',{text:bookings.when(s.at)})):['なし']))),
   ...row('現場',bookings.placeLink(b.address,b.name)),
   ...(v&&!soloStaff()?row('割り当て',el('span',{class:'rough-visit-who'},v.staff?[faces(v.staff,22),el('strong',{text:v.staff})]:el('strong',{class:'is-none',text:STATE.noWho})),members?el('div',{class:'is-sub',text:members.join('・')}):null):[]),
   ...(v&&!v.survey?row('車両',b.car&&b.car!=='none'?b.car:'なし'):[]),
   ...row('サービス内容',b.service),
   ...(office&&!v?.survey?row('金額',el('strong',{text:bookings.money(bookings.amount(b))}),payKind?el('span',{class:'is-sub',text:pay+(['later','unpaid','part'].includes(payKind)&&rest>0.004&&rest<bookings.amount(b)-0.004?'（残り '+bookings.money(rest)+'）':'')}):null):[]),
   ...(b.phone?row('お客様の電話',tel(b.phone)):[]),
   ...(b.site?row('現場の連絡先',b.site.name+'　',tel(b.site.phone)):[]),
   ...(note?row('メモ',el('span',{class:'rough-visit-note',text:note})):[]),
   // The same link as the booking's own page; words only for whoever cannot open 顧客名簿 (its place in the menu, and 設定's 権限).
   ...(b.id?row('顧客ID',menuNow.paths.includes('/customers/')&&accessOf(role,'customers')!=='none'?el('a',{href:customerHref(b.id),class:'rough-bk-idlink',title:'顧客名簿で開く',text:b.id}):b.id):[]),
   ...row('受付番号',b.no)));
 const acts=office?(bookings.scheduleActs?.(b.no,paint)||[]).filter(a=>ACTS.includes(a.text)&&!(undated&&a.text==='日時を確定')).sort((p,q)=>ACTS.indexOf(p.text)-ACTS.indexOf(q.text)):[];
 return openBeside(anchor,()=>roughDialog(b.name+' 様',body,tip?{tip}:{}),box=>{
  box.classList.add('is-visit');
  if(acts.length)body.append(el('div',{class:'rough-visit-acts'},...acts.map(a=>button(a.text,()=>{box.close();a.fn();},{class:'rough-side'}))));
  box.querySelector(':scope>footer').append(el('a',{class:'primary rough-visit-open',href:workHref(role,b.no,undated?'date':step),text:undated?'日時を確定':'予約を開く'}));
 });
}

import {el,button,icon} from './elements.js';
import {roughDialog,clipText} from './rough-settings-view.js';
import {openBeside} from './rough-beside.js';
import * as bookings from './rough-bookings-view.js';
import {staffAvatar,soloStaff} from './rough-staff.js';

// What a booking is and who goes, in one window beside the pressed card, without leaving 予約スケジュール (Jobber: "click it to open
// a pop-up with an overview of the appointment": the client, the team, the location, start and end, the line items, 「Edit」 and
// 「View Details」). 予約を開く goes to the booking; the grey buttons open 予約一覧's own windows.
const ACTS=['日時を変更','割り当てを変更','割り当てを確定','承認','下見を決める','下見を終了','日時を決める','他の日時を提案','作業を終了','日時を取り消す','同じ内容で作る'];
const hours=h=>(h>=1?Math.floor(h)+'時間':'')+(h%1?Math.round(h%1*60)+'分':'');
const tel=n=>el('a',{href:'tel:'+n.replace(/\s/g,''),text:n});
// The faces of who goes: one person, or the team's members.
export const faces=(who,size=18,max=4)=>{const list=who?bookings.teamOf(who)||[who]:[];return list.length?el('span',{class:'rough-faces'},...list.slice(0,max).map(n=>staffAvatar(n,size))):null;};

export function openVisit(anchor,{b,x,v=null,need=[],office,paint}){
 const members=v?.staff?bookings.teamOf(v.staff):null,step=need.find(n=>n.step)?.step||'';
 const row=(k,...c)=>[el('dt',{text:k}),el('dd',{},...c)];
 const when=v?bookings.when(v.at).replace(/\s*(\d+:\d+.*|時間未定)$/,''):'',rest=bookings.left(b),note=b.notes?.[0]?.text;
 const body=el('div',{class:'rough-visit'},
  el('div',{class:'rough-visit-state '+x.kind},el('i',{'aria-hidden':'true'}),el('strong',{text:x.state})),
  need.length?el('ul',{class:'rough-visit-need'},...need.map(n=>el('li',{},el('b',{text:n.kind}),el('span',{text:n.text})))):null,
  el('dl',{},
   ...(v?row(v.survey?'下見の日時':'日時',el('strong',{text:when+' '+(v.at.slice(11,16)==='00:00'?'時間未定':x.range)}),el('span',{class:'is-sub',text:hours(v.len)})):row('希望の日時',...(b.slots?.length?b.slots.map(s=>el('div',{text:bookings.when(s.at)})):['なし']))),
   ...row('現場',bookings.placeLink(b.address,b.name)),
   ...(v&&!soloStaff()?row('担当',el('span',{class:'rough-visit-who'},v.staff?[faces(v.staff,22),el('strong',{text:v.staff})]:el('strong',{class:'is-none',text:'割り当てなし'})),members?el('div',{class:'is-sub',text:members.join('・')}):null):[]),
   ...(v&&!v.survey?row('車両',b.car&&b.car!=='none'?b.car:'なし'):[]),
   ...row('サービス',b.service),
   ...(office&&!v?.survey?row('金額',el('strong',{text:bookings.money(bookings.amount(b))}),rest>0.004?el('span',{class:'is-sub',text:'未払い '+bookings.money(rest)}):el('span',{class:'is-sub',text:'支払い済み'})):[]),
   ...(b.phone?row('お客様の電話',tel(b.phone)):[]),
   ...(b.site?row('現場の連絡先',b.site.name+'　',tel(b.site.phone)):[]),
   ...(note?row('メモ',el('span',{class:'rough-visit-note',text:note})):[]),
   ...row('受付番号',b.no)));
 const acts=office?(bookings.scheduleActs?.(b.no,paint)||[]).filter(a=>ACTS.includes(a.text)).sort((p,q)=>ACTS.indexOf(p.text)-ACTS.indexOf(q.text)):[];
 return openBeside(anchor,()=>roughDialog(b.name+' 様',body,{}),box=>{
  box.classList.add('is-visit');
  if(acts.length)body.append(el('div',{class:'rough-visit-acts'},...acts.map(a=>button(a.text,()=>{box.close();a.fn();},{class:'rough-side'}))));
  box.querySelector(':scope>footer').append(el('a',{class:'primary rough-visit-open',href:bookings.bookingHref(b.no,step),text:'予約を開く'}));
 });
}

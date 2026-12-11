import {el} from './elements.js';
import {clipText} from './rough-settings-view.js';
import {sampleBookings,bookingHref,statusOf,teamOf,NOW,placeLink} from './rough-bookings-view.js';
import {shiftOf,punchOf,ymd} from './rough-staff.js';

// Rough of 本日の予定 (担当スタッフ): today's visits and 下見 this person goes to, in time order, each with its
// address (Googleマップ), the site contact (現場の連絡先) and the booking. Work starts and ends on the dashboard.
const STATE_TEXT={offered:'お客様の返事待ち',unpaid:'お客様の支払い待ち',fixed:'予約確定',done:'作業終了'};
const involves=(who,me)=>!!who&&(who===me||(teamOf(who)||[]).includes(me));
export function roughMyDayView(me=''){
 const node=el('section',{class:'bookings-content rough-tool rough-myday'});
 const today=ymd(new Date(NOW)),s=shiftOf(me,today),p=punchOf(me,today);
 const rows=[];
 for(const b of sampleBookings()){
  if(b.status==='cancelled')continue;
  if(b.survey&&b.survey.at.slice(0,10)===today&&involves(b.survey.staff,me))rows.push({b,at:b.survey.at,survey:true});
  if(!b.at)continue;
  if(b.at.slice(0,10)===today&&involves(b.staff,me))rows.push({b,at:b.at,extra:false});
  if(Array.isArray(b.extra))for(const x of b.extra)if(x.ok&&x.at.slice(0,10)===today&&involves(x.staff,me))rows.push({b,at:x.at,extra:true});
 }
 rows.sort((a,b)=>a.at.localeCompare(b.at));
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：本日の予定'})),
  el('p',{class:'rough-myday-shift'},el('strong',{text:'今日の勤務：'}),s?s.from+' 〜 '+s.to:'休み','　',p?(p.to?'（'+p.from+' 〜 '+p.to+' 勤務済み）':'（'+p.from+' から勤務中）'):'',' ',el('a',{href:'#/dashboard/?rough=1',text:'勤務開始・終了はダッシュボード'})),
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-myday-table'},el('thead',{},el('tr',{},['時刻','受付番号','お客様','サービス','現場','現場の連絡先','電話','状態'].map(t=>el('th',{scope:'col',text:t})))),
   el('tbody',{},rows.length?rows.map(({b,at,extra,survey})=>el('tr',{},el('td',{text:at.slice(11,16).replace(/^0/,'')+(extra?'（追加）':survey?'（下見）':'')}),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{},clipText(b.name)),el('td',{},clipText(b.service)),
    el('td',{},placeLink(b.address.split(',').slice(0,2).join(','),'現場')),...(b.site?[el('td',{},clipText(b.site.name)),el('td',{},el('a',{href:'tel:'+b.site.phone.replace(/\s/g,''),text:b.site.phone}))]:[el('td',{text:'—'}),el('td',{text:'—'})]),
    el('td',{text:survey?(b.survey.done?'下見の終了':'下見の予定'):STATE_TEXT[statusOf(b)]||''}))):[el('tr',{},el('td',{colspan:8,class:'empty',text:'今日の予定はありません。'}))]))));
 return {title:'本日の予定',titleIcon:'calendar-day',node,mount(){},dispose(){}};
}

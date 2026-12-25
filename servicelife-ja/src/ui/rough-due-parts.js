import {el,button,icon} from './elements.js';
import {dueState,TODAY} from './rough-assets.js';
import {openMenu} from './rough-bookings-view.js';
import {countCards} from './rough-cards.js';
import {dayCell} from './rough-customers-parts.js';
import {photoMark} from './rough-files.js';

// The parts スタッフの資格, 車両 (the tabs of 資格・車両) and 会社の書類 share, so they look and filter alike:
// the date, the state with its dot, the line of counts over the table, the choices of 状態, the copy's picture and
// 「…」 at the row's end.
export {dayText} from './rough-assets.js';
// A day in a column: 顧客名簿's cell, one digit in the middle of its two (2026/12/ 7).
export const dateCell=s=>s?dayCell(s+'T12:00'):'—';
// A list of recent days: the weekday, and the year only when it is not this one, as 経費.
export const recentCell=at=>{const s=at.slice(0,10);if(s.slice(0,4)!==TODAY.slice(0,4))return dateCell(s);const node=dayCell(s+'T12:00',false);node.append('（'+'日月火水木金土'[new Date(s+'T12:00').getDay()]+'）');return node;};
export const dueNode=due=>{const s=dueState(due);return el('span',{class:'rough-due '+s.cls},el('i',{'aria-hidden':'true'}),s.label);};
export const DUE_CHOICES=[{value:'',label:'すべての期限'},{value:'over',label:'期限切れ'},{value:'soon',label:'残り3か月以内'},{value:'in',label:'期限内'},{value:'none',label:'期限なし'}];
// Each due date is in one of the four, so the counts add up to all.
const groupOf=key=>['m1','m3'].includes(key)?'soon':['over','none'].includes(key)?key:'in';
export const dueIn=(key,f)=>!f||groupOf(key)===f;
// Soonest first: past due on top, those without a due date last.
export const dueOrder=due=>due||'9999';
// The things to act on, as a line of counts (a press shows just those) instead of a banner per thing (Fleetio's
// Overdue・Due Soon counts, https://help.fleetio.com/en_US/vehicle-renewal-reminders ).
export function dueSum(node,dues,now,set){
 const keys=dues.map(d=>dueState(d).key);
 countCards(node,DUE_CHOICES.slice(1).map(({value,label})=>{const n=keys.filter(k=>dueIn(k,value)).length;
  return {label,value:n+'件',mark:'rough-due '+({over:'is-over',soon:'is-soon',in:'is-ok',none:'is-none'})[value],hot:value==='over'&&n>0,on:now===value,press:()=>set(now===value?'':value)};}));
}
// The PDF's mark, or the photo's: one size in every list here (2026-12-25 本人).
export const pdfButton=(label,open,name='',photo=false)=>button(photo?photoMark():el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:'24',height:'24',alt:'',class:'rough-bk-docart'}),open,{class:'rough-docs-copy','aria-label':label,title:name||label});
// Asked before a due date that was there is saved empty: its notices stop.
export const NO_DUE=['期限なしになります。','よろしいですか？'];
// 操作 at the end of a row: 「…」 with what can be done, as on 予約一覧 (2026-12-25 本人). acts: [{text, fn}]; none: an empty cell.
// 削除 is red in every 「…」 made here.
export const MORE_HEAD=['操作','c-more is-center is-narrow'];
export const moreButton=(name,acts)=>button(icon('ellipsis-h'),e=>openMenu(name+'の操作',acts.map(a=>a.text==='削除'?{...a,cls:'is-refund'}:a),e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':name+'の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'});
export const moreCell=(name,acts)=>el('td',{class:'c-more is-center is-narrow',onclick:e=>e.stopPropagation()},acts.length?moreButton(name,acts):null);

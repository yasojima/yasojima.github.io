import {el} from './elements.js';
import {dueState} from './rough-assets.js';
import {countCards} from './rough-cards.js';

// The parts the three tabs of 資格・車両・書類 (rough-due-view.js) share, so the tabs look and filter alike: the date as
// 2026/12/07, the state with its dot, the line of counts over the table, the choices of 期限の状態 and the copy's picture.
export const dayText=s=>s?s.replaceAll('-','/'):'—';
export const dueNode=due=>{const s=dueState(due);return el('span',{class:'rough-due '+s.cls},el('i',{'aria-hidden':'true'}),s.label);};
export const DUE_CHOICES=[{value:'',label:'すべての期限'},{value:'over',label:'期限切れ'},{value:'soon',label:'3か月以内'},{value:'in',label:'期限内'},{value:'none',label:'期限なし'}];
export const dueIn=(key,f)=>!f||(f==='over'?key==='over':f==='soon'?['m1','m3'].includes(key):f==='none'?key==='none':!['over','none'].includes(key));
// Soonest first: past due on top, those without a due date last.
export const dueOrder=due=>due||'9999';
// The things to act on, as a line of counts (a press shows just those) instead of a banner per thing (Fleetio's
// Overdue・Due Soon counts, https://help.fleetio.com/en_US/vehicle-renewal-reminders ).
export function dueSum(node,dues,now,set){
 const keys=dues.map(d=>dueState(d).key);
 countCards(node,DUE_CHOICES.slice(1).map(({value,label})=>{const n=keys.filter(k=>dueIn(k,value)).length;
  return {label,value:n+'件',mark:'rough-due '+({over:'is-over',soon:'is-soon',in:'is-ok',none:'is-none'})[value],hot:value==='over'&&n>0,on:now===value,press:()=>set(now===value?'':value)};}));
}
export const art=(name,size)=>el('img',{src:new URL('./icons/'+name+'.png',import.meta.url).href,width:size,height:size,alt:'',class:'rough-bk-docart'});

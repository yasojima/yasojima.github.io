import {el,button} from './elements.js';
import {dueState} from './rough-assets.js';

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
 const keys=dues.map(d=>dueState(d).key),over=keys.filter(k=>k==='over').length,soon=keys.filter(k=>['m1','m3'].includes(k)).length;
 node.replaceChildren(...[[over,'期限切れ','over','is-over'],[soon,'3か月以内','soon','is-soon']].filter(([n])=>n).map(([n,label,f,cls])=>
  button([el('span',{class:'rough-due '+cls},el('i',{'aria-hidden':'true'}),label),el('strong',{text:n+'件'})],()=>set(now===f?'':f),{class:'rough-docs-sumitem'+(now===f?' is-on':''),'aria-pressed':String(now===f)})));
 node.hidden=!(over||soon);
}
export const art=(name,size)=>el('img',{src:new URL('./icons/'+name+'.png',import.meta.url).href,width:size,height:size,alt:'',class:'rough-bk-docart'});

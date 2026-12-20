import {el} from './elements.js';
import {shiftState,keepShifts,STAFF_COLORS,colorPicker} from './rough-staff.js';
import {goalGroups} from './rough-goals.js';
import {toast,roughDialog,field} from './rough-settings-view.js';

// The colours of 勤怠管理's two groups, 現場 and 事務 (the dot by the name and the bar at the left of each row): chosen by the
// business in 設定 › 勤怠管理 (2026-12-20 本人「色分けをできる仕組みになるんだったら、それをどっかで変更できるように」), kept with the
// shifts. Red is left out: it says a warning on every screen.
const FIRST={site:'#2e7d32',office:'#3f51b5'};
export const GROUP_COLORS=[['#2e7d32','緑'],['#3f51b5','藍'],...STAFF_COLORS.filter(([,n])=>n!=='紺')];
export const groupColor=g=>{const c=shiftState.groupColors?.[g];return GROUP_COLORS.some(([v])=>v===c)?c:FIRST[g];};
// Set on the page of 勤怠管理, whose rows read --grp-site and --grp-office (rough-shift.css).
export const paintGroupColors=node=>{for(const g of Object.keys(FIRST))node.style.setProperty('--grp-'+g,groupColor(g));};
export const groupDots=()=>goalGroups().map(([g,t])=>el('span',{class:'rough-group-dot',style:'--grp:'+groupColor(g)},t));
// 組の色を変更: both groups in one box, so the two can be swapped at once.
export function groupColorDialog(draw){
 const rows=goalGroups().map(([g,t])=>{const pick=colorPicker(groupColor(g),()=>[],GROUP_COLORS);pick.node.setAttribute('aria-label',t+'の色');return {g,t,pick,box:field(t,pick.node,600)};});
 roughDialog('組の色を変更',el('div',{class:'rough-form'},...rows.map(r=>r.box)),{width:440,saveLabel:'保存',
  tip:'勤怠管理の表で、現場と事務を見分ける色です。\n組の名前の横の丸と、表の左の端の線に使います。\n\n赤は、注意の色に使うので選べません。',
  onSave(){rows.forEach(r=>r.box.setError(''));const same=rows.find((r,i)=>rows.slice(0,i).some(x=>x.pick.read()===r.pick.read()));
   if(same){same.box.setError('もう1つの組と同じ色です。違う色を選んでください。');return false;}
   shiftState.groupColors=Object.fromEntries(rows.map(r=>[r.g,r.pick.read()]));keepShifts();draw();toast('組の色を保存しました');}});
}

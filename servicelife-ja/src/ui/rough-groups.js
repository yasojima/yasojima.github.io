import {el} from './elements.js';
import {shiftState,keepShifts,STAFF,inShift} from './rough-staff.js';
import {toast,roughDialog,field,askDelete,confirmPopup} from './rough-settings-view.js';
import {sw} from './rough-switch.js';
import {colorPalette,freeColor} from './rough-palette.js';
import {openBeside} from './rough-beside.js';
import {sampleBookings,statusOf,heldTimes,teamOf,NOW} from './rough-bookings-view.js';

// 分類: the kind of work a person does (現場・事務, and what the business adds, as 営業). It parts 勤怠管理's table, 目標人数 and the
// bell. The one list every screen reads; made in 設定 › スタッフとチーム, beside the people put in it, as Deputy's areas
// (https://help.deputy.com/hc/en-au/articles/5832768874127-Areas-in-Deputy ) and When I Work's positions. Who is in which: STAFF's group.
// {id, name, color, shift: false = not on 勤怠管理's shifts (inShift, rough-staff.js)}.
// 現場 (id site) is the one 予約スケジュール is about, so it is always there and always on the shifts; its name can change.
const SITE='site',FIRST=[{id:SITE,name:'現場',color:'#2e7d32',shift:true},{id:'office',name:'事務',color:'#3f51b5',shift:true}];
const GROUPS_MAX=6;
// The groups on 勤怠管理's shifts, and the names on them.
export const shiftGroups=()=>groups().filter(g=>g.shift!==false);
export const onShifts=names=>names.filter(inShift);
export const groups=()=>shiftState.groups||(shiftState.groups=structuredClone(FIRST));
export const groupById=id=>groups().find(g=>g.id===id);
export const groupIdOf=p=>groupById(p?.group)?.id||groups()[0].id;
export const groupPeople=id=>STAFF.filter(p=>groupIdOf(p)===id);
export const siteGroup=()=>groupById(SITE)||groups()[0];
export const onSite=p=>groupIdOf(p)===siteGroup().id;
export const groupDot=g=>el('span',{class:'rough-group-dot',style:'--grp:'+g.color,'aria-hidden':'true'});
// Read only by a copy of the screens still in a browser's cache (a missing export stops the page).
export const bookedGroups=()=>[siteGroup()];

// The visits still to come of a person, who could not be offered for them once off the shifts.
export const visitsAhead=name=>sampleBookings().filter(b=>statusOf(b)!=='done'&&heldTimes(b).some(h=>h.to>NOW&&(teamOf(h.who)||[h.who]).includes(name))).length;

const choice=(options,value,label)=>{const s=el('select',{'aria-label':label},options.map(([v,t])=>el('option',{value:v},t)));s.value=value;return sw(s);};
// anchor: the button pressed; the window opens beside it.
export async function shiftGroupDialog(g,draw,anchor){
 if(!g&&groups().length>=GROUPS_MAX){await confirmPopup('これ以上は追加できません',['分類は、'+GROUPS_MAX+'つまでです。','使っていない分類を削除してから追加してください。'],{ok:'閉じる'});return;}
 const others=groups().filter(x=>x!==g),site=g?.id===SITE;
 const name=el('input',{type:'text',maxlength:'20',placeholder:'例：営業'});name.value=g?.name||'';
 const palette=colorPalette(g?.color||freeColor(others),others);
 const shift=choice([['yes','追加する'],['no','追加しない']],g?.shift===false?'no':'yes','勤怠管理のシフト');
 const fName=field('分類名',name,200),fColor=field('色',palette.node,316,null,'勤怠管理の表で、名前の横の丸と、左の端の線に付く色です。\n\n板で色を選び、右のバーで濃さを決めます。\n白い丸は、ほかの分類が使っている色で、選べません。');
 const fShift=site?null:field('勤怠管理のシフト',shift,316,null,'この分類の人を、勤怠管理のシフトの表に出すかどうかです。\n\n・追加する：シフトの表に並び、目標人数も決められます。\n・追加しない：シフトの表に出ません。シフトがないので、予約の割り当ての候補にも出ません。\n\nどちらでも、打刻の記録（出退勤）は残ります。');
 openBeside(anchor,()=>roughDialog(g?'分類を編集':'分類を追加',el('div',{class:'rough-form rough-group-form'},fName,fColor,fShift),{width:348,saveLabel:g?'保存':'追加',tip:'スタッフを、仕事の種類で分けます。\n勤怠管理の表と目標人数が、この分類ごとに分かれます。'+(site?'\n\nこの分類は、予約の現場へ行く人です。\n予約スケジュールに出るのは、この分類の人です。':''),onSave(){
  // Only the line under the field: the box at the top would push the window out of a 13-inch screen.
  [fName,fColor,fShift].forEach(f=>f?.setError(''));const v=name.value.trim(),c=palette.read(),on=site||shift.value==='yes',wrong=(f,t,at)=>{f.setError(t);at?.focus();f.scrollIntoView({block:'nearest'});return false;};
  if(!v)return wrong(fName,'分類名を入れてください。',name);
  if(others.some(x=>x.name===v))return wrong(fName,'同じ名前の分類があります。',name);
  const same=others.find(x=>x.color===c);if(same)return wrong(fColor,'「'+same.name+'」と同じ色です。違う色を選んでください。');
  const going=on||!g?[]:groupPeople(g.id).filter(p=>visitsAhead(p.name));
  if(going.length)return wrong(fShift,going.map(p=>p.name).join('・')+' に、これからの予約が割り当てられています。予約一覧で割り当てを変えてから「追加しない」にしてください。');
  if(g)Object.assign(g,{name:v,color:c,shift:on});
  else groups().push({id:'g'+(Math.max(0,...groups().map(x=>Number(x.id.slice(1))||0))+1),name:v,color:c,shift:on});
  keepShifts();draw();toast(g?'分類を保存しました':'分類を追加しました');}}));
 if(!g)name.focus();
}
export async function removeShiftGroup(g,draw){
 const n=groupPeople(g.id).length;
 if(n){await confirmPopup('削除できません',['「'+g.name+'」は削除できません。','スタッフが'+n+'人入っています。','下の「スタッフ」で、ほかの分類に変えてから削除してください。'],{ok:'閉じる'});return;}
 if(!await askDelete(g.name,'この分類の目標人数も消えます。',null,'分類'))return;
 groups().splice(groups().indexOf(g),1);
 const goals=shiftState.goals;for(const x of [...(goals?.base||[]),...Object.values(goals?.days||{})])delete x[g.id];
 keepShifts();draw();toast('分類を削除しました');
}

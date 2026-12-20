import {el} from './elements.js';
import {shiftState,keepShifts,STAFF,STAFF_COLORS,colorPicker} from './rough-staff.js';
import {toast,roughDialog,field,askDelete,confirmPopup} from './rough-settings-view.js';
import {sw} from './rough-switch.js';

// 勤怠の表の組: how 勤怠管理's table, 目標人数 and the bell part the staff. The one list every screen reads; the business adds, names,
// colours and deletes them in 設定 › 勤怠管理, as Deputy's areas (https://help.deputy.com/hc/en-au/articles/5832768874127-Areas-in-Deputy )
// and When I Work's positions. Who is in which: STAFF's group (設定 › スタッフとチーム). It only parts the tables: everyone can be
// assigned to a booking, whatever the group. A business starts with 現場 and 事務.
// {id, name, color, booked: counted in 予約スケジュール's 出勤○人, which is about the visits the booking form takes}.
const FIRST=[{id:'site',name:'現場',color:'#2e7d32',booked:true},{id:'office',name:'事務',color:'#3f51b5',booked:false}];
export const GROUPS_MAX=6;
// Red is left out: it says a warning on every screen.
export const GROUP_COLORS=[['#2e7d32','緑'],['#3f51b5','藍'],...STAFF_COLORS.filter(([,n])=>n!=='紺')];
export const groups=()=>shiftState.groups||(shiftState.groups=structuredClone(FIRST));
export const groupById=id=>groups().find(g=>g.id===id);
export const groupIdOf=p=>groupById(p?.group)?.id||groups()[0].id;
export const groupPeople=id=>STAFF.filter(p=>groupIdOf(p)===id);
export const bookedGroups=()=>groups().filter(g=>g.booked);
export const groupDot=g=>el('span',{class:'rough-group-dot',style:'--grp:'+g.color,role:'img','aria-label':GROUP_COLORS.find(([c])=>c===g.color)?.[1]||'色'});

const choice=(options,value,label)=>{const s=el('select',{'aria-label':label},options.map(([v,t])=>el('option',{value:v},t)));s.value=value;return sw(s);};
export async function shiftGroupDialog(g,draw){
 if(!g&&groups().length>=GROUPS_MAX){await confirmPopup('これ以上は足せません',['足せる組は、'+GROUPS_MAX+'つまでです。','使っていない組を削除してから足してください。'],{ok:'閉じる'});return;}
 const others=groups().filter(x=>x!==g),used=c=>others.filter(x=>x.color===c).map(x=>x.name);
 const name=el('input',{type:'text',maxlength:'20',placeholder:'例：夜勤'});name.value=g?.name||'';
 // A new group starts with a colour far from 緑 and 藍 that no one has yet.
 const pick=colorPicker(g?.color||[...GROUP_COLORS.slice(5),...GROUP_COLORS.slice(0,5)].find(([c])=>!used(c).length)[0],used,GROUP_COLORS);
 const booked=choice([['yes','数える'],['no','数えない']],(g?g.booked:true)?'yes':'no','予約スケジュールの出勤');
 const fName=field('名前',name,600),fColor=field('色',pick.node,600,null,'名前の横の丸と、表の左の端の線の色です。\n\n赤は、注意の色に使うので選べません。\nほかの組と同じ色は選べません。');
 const fBooked=field('予約スケジュールの出勤',booked,292,null,'予約スケジュールの日付の下の「出勤○人」に、この組の人を数えるかどうかです。\n・数える：予約の現場へ行く人の組。\n・数えない：事務など、予約の現場へ行かない人の組。');
 roughDialog(g?'組を編集':'組を追加',el('div',{class:'rough-form rough-group-form'},fName,fColor,fBooked),{width:440,saveLabel:'組を保存',onSave(){
  [fName,fColor,fBooked].forEach(f=>f.setError(''));const v=name.value.trim(),c=pick.read(),b=booked.value==='yes',wrong=(f,t,at)=>{f.setError(t);at?.focus();return '入力を確認してください。';};
  if(!v)return wrong(fName,'名前を入れてください。',name);
  if(others.some(x=>x.name===v))return wrong(fName,'同じ名前の組があります。',name);
  if(used(c).length)return wrong(fColor,'「'+used(c)[0]+'」と同じ色です。違う色を選んでください。');
  if(!b&&!others.some(x=>x.booked))return wrong(fBooked,'「数える」の組が、1つは必要です。');
  if(g)Object.assign(g,{name:v,color:c,booked:b});
  else groups().push({id:'g'+(Math.max(0,...groups().map(x=>Number(x.id.slice(1))||0))+1),name:v,color:c,booked:b});
  keepShifts();draw();toast(g?'組を保存しました':'組を追加しました');}});
}
export async function removeShiftGroup(g,draw){
 const n=groupPeople(g.id).length,why=groups().length<2?'組は、1つは必要です。'
  :n?'スタッフが'+n+'人入っています。「スタッフとチーム」で、ほかの組に変えてから削除してください。'
  :g.booked&&bookedGroups().length<2?'予約スケジュールの出勤に「数える」組が、1つは必要です。ほかの組を「数える」にしてから削除してください。':'';
 if(why){await confirmPopup('削除できません',['「'+g.name+'」は削除できません。',why],{ok:'閉じる'});return;}
 if(!await askDelete(g.name,'この組の目標人数も消えます。',null,'組'))return;
 groups().splice(groups().indexOf(g),1);
 const goals=shiftState.goals;for(const x of [...(goals?.base||[]),...Object.values(goals?.days||{})])delete x[g.id];
 keepShifts();draw();toast('組を削除しました');
}

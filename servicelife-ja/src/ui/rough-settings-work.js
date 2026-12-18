import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {toast,roughDialog,field,clipText,askDelete,confirmPopup,departmentNames,ROLE_NAMES} from './rough-settings-view.js';
import {listFace} from './rough-face.js';
import {STAFF,TEAMS,keepStaff,PAY_HOW,PAY_EXTRA,payExtra,soloStaff,staffAvatar,photoFromFile,PHOTO_ERRORS,removeStaff,KEEP_YEARS,newStaffId,idOf,nameOf,setPay,addStaff,staffColor,colorPicker,STAFF_COLORS,PART_KINDS,UNPAID_KIND,payClose,payPeriodOf,ADDED_KINDS_MAX,addedKinds,kindUses,WORK_KIND,JOB_KIND,shiftState,keepShifts} from './rough-staff.js';
import {TODAY} from './rough-assets.js';
import {work,keepWork,newGroupId,codeFor,codeLabel} from './rough-work-store.js';
import {media,addMedium,removeMedium,tagLink,FORM_URL} from './rough-ads.js';
import {sampleBookings,money,NOW,whoOn} from './rough-bookings-view.js';
import {EVERY,BEFORE_MAX,submitSetting,periodOf,REMIND_AT,NEED_DAYS} from './rough-shift-submit.js';
import {patternNeedsOk,setPatternNeedsOk,submits} from './rough-shift-rules.js';
import {GAP_CHOICES,gapFrom,setGapFrom} from './rough-gap.js';
import {GOAL_MAX,goalState,goalGroups,weekGoals,setWeekGoals,closedWeekday} from './rough-goals.js';

// Panels of 設定 made as rough drafts (叩き台) for the screens added on 2026-12-09:
// - スタッフとチーム: each person's role, 部署, whether they go out to sites, pay (勤怠・集計レポートの人件費),
//   and the teams 予約一覧 assigns like one person.
// - 経費の種類と承認先: the kinds (each with the 勘定科目 it starts with), the 勘定科目 and the approvers in 経費の申請.
// - 社内チャットのグループ: the groups, their 概要 and members.
// - 広告の媒体: the media and their tagged booking links (集計レポートの広告の媒体).
// Each list is kept in one place (rough-staff.js, rough-work-store.js, rough-ads.js) and the work
// screens read it from there.

const head=(title,text,action)=>[el('h2',{text:title}),el('p',{class:'root-setting-description',text}),action?el('div',{class:'rough-sub-inline'},action):''];
// col: the heading as wide as the table under it, so its 追加 button ends at the table's right edge (a 600px column).
const subHead=(title,action,col=false)=>el('div',{class:'rough-sub-inline'+(col?' rough-column':'')},el('h3',{class:'rough-sub-title',text:title}),action||null);
const iconBtn=(name,label,run,cls='')=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label});
const addBtn=(label,run)=>button([icon('plus'),' '+label],run,{class:'primary'});
const slot=()=>el('span',{class:'rough-icon-slot','aria-hidden':'true'});
const actions=(...b)=>el('div',{class:'rough-actions'},...b.map(x=>x||slot()));
const note=text=>el('p',{class:'root-setting-help',text});
// widths: the fixed width of each column in px (0 = takes the rest), so a long text is cut with … instead of squeezing the others.
function table(cols,rows,empty,widths=[]){
 return el('div',{class:'rough-column'},el('table',{class:'root-settings-table rough-fixed-table'},el('thead',{},el('tr',{},cols.map((t,i)=>el('th',{text:t,style:widths[i]?'width:'+widths[i]+'px':''})))),
  el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:cols.length,class:'root-empty',text:empty})))));
}
const panelOf=key=>el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':key});
const text=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value??'';return x;};
const pick=(options,value)=>{const s=el('select',{},options.map(([v,l])=>el('option',{value:v},l)));s.value=value;return sw(s);};
// Check boxes for people; the box list keeps its own scroll so a long roster stays inside the window.
function peopleBoxes(names,chosen){
 const boxes=names.map(n=>{const b=el('input',{type:'checkbox',value:n});b.checked=chosen.includes(n);return b;});
 const node=el('div',{class:'rough-people-boxes'},boxes.map((b,i)=>el('label',{class:'rough-check'},b,names[i])));
 return {node,picked:()=>boxes.filter(b=>b.checked).map(b=>b.value)};
}
const payText=p=>p?.rate?money(p.rate)+'／'+PAY_HOW[p.how].slice(0,1):'—';
const teamsOf=name=>Object.keys(TEAMS).filter(t=>TEAMS[t].includes(name));
// On a booking: as its staff, the staff of an added date, or the person for its 下見 still to come.
const bookedBy=name=>sampleBookings().filter(b=>b.status!=='cancelled'&&whoOn(b).includes(name));

// スタッフとチーム -------------------------------------------------------------------------------
function personDialog(p,draw,me){
 const name=text(p?.name,{maxlength:'40',placeholder:'例：Sam Lee'}),role=pick(Object.entries(ROLE_NAMES),p?.role||'technician');
 const dept=pick([['','なし'],...departmentNames().map(d=>[d,d])],p?.dept||''),fieldBox=el('input',{type:'checkbox'});fieldBox.checked=p?p.field:true;
 const how=pick(Object.entries(PAY_HOW),p?.pay?.how||'hour'),rate=text(p?.pay?.rate??'',{inputmode:'decimal',placeholder:'例：32'}),since=el('input',{type:'date'});since.value=TODAY;
 const fName=field('名前',name,292),fRole=field('役割',role,292,null,'役割ごとに使える範囲は「利用者と権限」で決めます。'),fDept=field('部署',asList(dept),292);
 const fField=field('現場',el('label',{class:'rough-check'},fieldBox,'現場に出る（予約に割り当てられる）'),292);
 const fHow=field('給与の形',how,292),fRate=field('金額（ドル）',rate,292,null,'集計レポートの人件費に使います。\n時給は勤怠管理の勤務時間、日当は勤務した日数、月給は月ごとに数えます。');
 // A pay changed applies from a day: the days worked before it keep the pay they had (rough-staff.js setPay).
 // A person added has one pay from the start (no day to choose), so no day they worked is counted at $0.
 const fSince=field('給与を適用する日',since,292,null,'給与を変えた時に、新しい給与を使い始める日です。\nこの日から後に働いた日は、新しい給与で数えます。\nこの日より前に働いた日は、前の給与のままです。\n予約の作業時間の人件費も、作業した日の給与で数えます。');
 // アイコン: a photo from the phone, tablet or computer, shown wherever the person appears (社内チャット ほか).
 // Kept in a hidden input too, so a new photo counts as a change when the window is closed.
 const photo=el('input',{type:'hidden',value:p?.photo||''}),face=el('span',{}),picker=el('input',{type:'file',accept:'image/*',hidden:true});
 const pickBtn=button('画像を選ぶ',()=>picker.click(),{class:'rough-row-button'}),dropBtn=button('外す',()=>{photo.value='';showFace();},{class:'rough-row-button'});
 const showFace=()=>{const f=staffAvatar(name.value.trim()||'?',64,photo.value);if(!photo.value)f.style.background=colorPick.read();face.replaceChildren(f);pickBtn.textContent=photo.value?'画像を変える':'画像を選ぶ';dropBtn.hidden=!photo.value;};
 const fPhoto=field('アイコン',el('div',{class:'rough-avatar-pick'},face,pickBtn,dropBtn,picker,photo),600,null,'社内チャットなど、スタッフが出る所に表示します。\nスマホ・タブレット・パソコンにある画像から選べます。\n真ん中を正方形に切り取り、小さくして保存します。\n選ばない時は、名前の頭文字が出ます。');
 picker.addEventListener('change',async()=>{const f=picker.files[0];picker.value='';if(!f)return;fPhoto.setError('');
  try{photo.value=await photoFromFile(f);showFace();}catch(e){fPhoto.setError(PHOTO_ERRORS[e.message]||PHOTO_ERRORS.read);}});
 // 色 (Jobber's calendar colour of a team member): the person's band in 予約スケジュール and the face without a photo.
 // A new person starts with a colour no one has yet (the first, when all are taken).
 const colorPick=colorPicker(p?staffColor(p.name):(STAFF_COLORS.find(([c])=>!STAFF.some(x=>staffColor(x.name)===c))||STAFF_COLORS[0])[0],c=>STAFF.filter(x=>x!==p&&staffColor(x.name)===c).map(x=>x.name));
 const fColor=field('色',colorPick.node,600,null,'予約スケジュールの帯と凡例、名前の頭文字のアイコンの色です。\nチームの予約は、メンバーのうちスタッフの表で一番下の人の色になります。\n\n緑と赤は、予約の状態と注意に使うので選べません。\n他の人と同じ色も選べます（使っている人の名前が、色に重ねると出ます）。');
 colorPick.node.addEventListener('click',()=>{if(!photo.value)showFace();});
 name.addEventListener('input',showFace);showFace();
 const body=el('div',{class:'rough-form'},fPhoto,fColor,el('div',{class:'root-setting-row'},fName,fRole),el('div',{class:'root-setting-row'},fDept,fField),el('div',{class:'root-setting-row'},fHow,fRate),p?el('div',{class:'root-setting-row'},fSince):null);
 roughDialog(p?'スタッフを編集':'スタッフを追加',body,{width:600,saveLabel:'スタッフを保存',onSave(){
  [fName,fRate,fRole,fSince].forEach(f=>f.setError(''));const v=name.value.trim(),r=Number(rate.value);
  if(!v){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(STAFF.some(x=>x!==p&&x.name===v)){fName.setError('同じ名前のスタッフがいます。');name.focus();return '入力を確認してください。';}
  if(p&&v!==p.name&&(teamsOf(p.name).length||bookedBy(p.name).length)){fName.setError('チームや予約に入っているので、名前は変えられません（見本の制限）。');name.focus();return '入力を確認してください。';}
  if(p&&p.role==='company_admin'&&role.value!=='company_admin'&&STAFF.filter(x=>x.role==='company_admin').length<2){fRole.setError('会社管理者は最低1人必要です。');role.focus();return '入力を確認してください。';}
  if(rate.value.trim()&&!(r>0)){fRate.setError('金額を数字で入れてください。');rate.focus();return '入力を確認してください。';}
  if(p&&!since.value){fSince.setError('給与を適用する日を入れてください。');since.focus();return '入力を確認してください。';}
  const next={name:v,role:role.value,dept:dept.value,field:fieldBox.checked,photo:photo.value,color:colorPick.read()};
  const q=p?Object.assign(p,next):addStaff({...next,id:newStaffId(),notify:null,pays:[]});setPay(q,how.value,rate.value.trim()?r:0,p?since.value:null);
  if(!next.field)for(const t of teamsOf(v))TEAMS[t]=TEAMS[t].filter(n=>n!==v);
  keepStaff();draw();toast(p?'スタッフを保存しました':'スタッフを追加しました');}});
}
async function removePerson(p,draw,me){
 const why=p.name===me?'自分のアカウントは削除できません。':p.role==='company_admin'&&STAFF.filter(x=>x.role==='company_admin').length<2?'会社管理者は最低1人必要です。'
  :bookedBy(p.name).length?'予約に割り当てられています（'+bookedBy(p.name).length+'件）。予約一覧で割り当てを変えてから削除してください。'
  :teamsOf(p.name).length?'チーム（'+teamsOf(p.name).join('・')+'）に入っています。チームから外してから削除してください。':'';
 if(why){await confirmPopup('削除できません',['「'+p.name+'」は削除できません。',why],{ok:'閉じる'});return;}
 if(!await askDelete(p.name,'勤怠の記録（勤務の時間と給与）は、'+KEEP_YEARS+'年間残ります。経費の記録も残ります。'))return;
 removeStaff(p,NOW);draw();toast('スタッフを削除しました');
}
function teamDialog(name,draw){
 const field_=STAFF.filter(s=>s.field).map(s=>s.name),members=name?TEAMS[name]:[];
 const box=text(name||'',{maxlength:'30',placeholder:'例：Dチーム'}),who=peopleBoxes(field_,members);
 const fName=field('チームの名前',box,600),fWho=field('メンバー',who.node,600,null,'現場に出る人から選びます。\n予約一覧では、メンバーが全員その時間に勤務している時だけ、チームを割り当てられます。');
 roughDialog(name?'チームを編集':'チームを追加',el('div',{class:'rough-form'},fName,fWho),{width:440,saveLabel:'チームを保存',onSave(){
  [fName,fWho].forEach(f=>f.setError(''));const v=box.value.trim(),list=who.picked();
  if(!v){fName.setError('チームの名前を入れてください。');box.focus();return '入力を確認してください。';}
  if(v!==name&&(TEAMS[v]||STAFF.some(s=>s.name===v))){fName.setError('同じ名前のチームかスタッフがいます。');box.focus();return '入力を確認してください。';}
  if(name&&v!==name&&bookedBy(name).length){fName.setError('予約に割り当てられているので、名前は変えられません（見本の制限）。');box.focus();return '入力を確認してください。';}
  if(list.length<2){fWho.setError('2人以上を選んでください。');return '入力を確認してください。';}
  if(name&&v!==name)delete TEAMS[name];
  TEAMS[v]=list;keepStaff();draw();toast(name?'チームを保存しました':'チームを追加しました');}});
}
// 年金（super）: one % for the business, put on top of every person's pay in 集計レポートの人件費 (rough-staff.js costOn).
function extraDialog(draw){
 const box=text(String(payExtra()),{inputmode:'decimal',placeholder:'例：12'}),f=field('年金（super）の上乗せ（%）',box,600,null,'給与の上に、業者が払う年金（super）の割合です。\n集計レポートの人件費に、給与と一緒に数えます。\n\nオーストラリアの雇い主は、給与の12%（2025年7月1日から。ATO）を年金として払います。\n業務委託の人だけの事業所などで払わない時は、0にします。');
 roughDialog('年金（super）',el('div',{class:'rough-form'},f),{width:440,saveLabel:'保存',onSave(){
  f.setError('');const v=box.value.trim(),n=Number(v);
  if(v===''||!Number.isFinite(n)||n<0||n>100){f.setError('0〜100の数を入れてください。');box.focus();return '入力を確認してください。';}
  PAY_EXTRA.super=Math.round(n*100)/100;keepStaff();draw();toast('年金（super）の割合を保存しました');}});
}
async function removeTeam(name,draw){
 const n=bookedBy(name).length;
 if(n){await confirmPopup('削除できません',['「'+name+'」は削除できません。','予約に割り当てられています（'+n+'件）。予約一覧で割り当てを変えてから削除してください。'],{ok:'閉じる'});return;}
 if(!await askDelete(name,'メンバーのスタッフは残ります。'))return;
 delete TEAMS[name];keepStaff();draw();toast('チームを削除しました');
}
// 時間の種類 (Jobber's custom time tracking labels, Timesheets › Settings › Timers › Add label, up to 6 of the business's own;
// https://help.getjobber.com/en/articles/track-time-categories-and-breaks/ ): the types a day's work is split into on 勤怠 and
// chosen on the timers. 休憩 stays, unpaid. A name changed applies to the time recorded after it, as in Jobber ("Renaming
// applies to new entries only"). A type used in a record is not deleted (the records are kept 7 years, Fair Work).
const TIME_KIND_TIP='勤務の中の時間を分ける種類です。\nダッシュボードのタイマーと、勤怠管理の「勤務の記録を直す」で選びます。\n\n・休憩のほかは、稼働時間に入ります（給与の時間・人件費に数えます）。\n・名前を変えると、この後に記録する時間から新しい名前になります。前の記録は、記録した時の名前のままです。\n・CSVの「種類」の列に、この名前が出ます。';
function timeKindDialog(item,draw){
 const box=text(item?.[1]||'',{maxlength:'20',placeholder:'例：機材の積み込み'}),f=field('名前',box,600,null,TIME_KIND_TIP);
 roughDialog(item?'時間の種類を編集':'時間の種類を追加',el('div',{class:'rough-form'},f),{width:440,saveLabel:'時間の種類を保存',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError('名前を入れてください。');box.focus();return '入力を確認してください。';}
  if([WORK_KIND,JOB_KIND].includes(v)||PART_KINDS.some(x=>x!==item&&x[1]===v)){f.setError('同じ名前の時間の種類があります。');box.focus();return '入力を確認してください。';}
  // The time recorded before keeps the name it had (a piece with no name of its own takes it now).
  if(item&&item[1]!==v){for(const p of Object.values(shiftState.punches||{}))for(const x of [...(p.parts||[]),...(p.run?[p.run]:[])])if(x.kind===item[0]&&!x.name)x.name=item[1];keepShifts();}
  if(item)item[1]=v;else PART_KINDS.push(['k'+(Math.max(0,...PART_KINDS.map(([k])=>Number(String(k).slice(1))||0))+1),v]);
  keepStaff();draw();toast(item?'時間の種類を保存しました':'時間の種類を追加しました');}});
}
async function addTimeKind(draw){
 if(addedKinds()>=ADDED_KINDS_MAX){await confirmPopup('これ以上は足せません',['足せる時間の種類は、'+ADDED_KINDS_MAX+'つまでです。','使っていない種類を削除してから足してください。'],{ok:'閉じる'});return;}
 timeKindDialog(null,draw);
}
async function removeTimeKind(item,draw){
 const n=kindUses(item[0]);
 if(n){await confirmPopup('削除できません',['「'+item[1]+'」は削除できません。','勤務の記録で使っています（'+n+'日分）。勤務の記録は'+KEEP_YEARS+'年残すので、使っている種類も残ります。'],{ok:'閉じる'});return;}
 if(!await askDelete(item[1]))return;
 PART_KINDS.splice(PART_KINDS.indexOf(item),1);keepStaff();draw();toast('時間の種類を削除しました');
}
// シフトの提出 (rough-shift-submit.js): whether the staff hand in their shifts, for which periods and by when. One setting for the
// business, not by the kind of employment (2026-12-13 本人). Not for a one-person business.
const WEEKDAYS='日月火水木金土';
const ymdOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ymdOf(d);};
const jp=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEKDAYS[d.getDay()]+'）';};
const submitText=x=>!x.on?'なし':EVERY.find(([k])=>k===x.every)[1]+(x.every==='month'?'（給与の締めの期間・'+(payClose()+1)+'日から）':'（'+WEEKDAYS[x.weekday]+'曜日から）')+'・締め切りは始まりの'+x.before+'日前';
// The next period from tomorrow, its deadline and the reminder, as the setting x would make them.
function submitNext(x){
 const today=ymdOf(new Date(NOW));let [f,t]=periodOf(plus(today,1),x);if(f<=today)[f,t]=periodOf(plus(t,1),x);
 const due=plus(f,-x.before);return '次の期間：'+jp(f)+'〜'+jp(t)+'\n締め切り：'+jp(due)+'\n未提出の通知：'+jp(plus(due,-1))+' '+REMIND_AT.replace(/^0/,'');
}
function submitDialog(draw){
 const now=submitSetting(),on=pick([['off','なし'],['on','あり']],now.on?'on':'off'),every=pick(EVERY.map(([k,l])=>[k,l]),now.every);
 const weekday=pick([1,2,3,4,5,6,0].map(i=>[String(i),WEEKDAYS[i]+'曜日']),String(now.weekday)),first=el('input',{type:'date'});first.value=now.first||'';
 const before=pick([...Array(BEFORE_MAX)].map((_,i)=>[String(i+1),'始まりの'+(i+1)+'日前']),String(now.before));
 const fOn=field('シフトの提出',on,600,null,'「あり」にすると、スタッフが期間ごとに、働ける日と時間を出します。\n最初は、その人のシフトの初期設定の形で埋まっています。\n\n締め切りの前の日の朝9時に、まだ出していない人と管理者の通知（ベル）に出ます。\nメールでは送りません。\n\n「なし」の時は、初期設定の形がそのまま予定になります。');
 const fEvery=field('区切り',every,600),fDay=field('起点の曜日',weekday,600),fFirst=field('最初の期間の始まり',first,600,null,'2週間ごと・3週間ごとの時に、どの週から数えるかを決めます。\n起点の曜日の日を選びます。'),fBefore=field('締め切り',before,600,null,'期間の始まりの何日前までに出すかです。\nその日の終わりまでに出します。\n締め切りを過ぎても出せますが、「遅れて提出」の印が付きます。');
 const next=el('p',{class:'root-setting-help',style:'white-space:pre-line'});
 const read=()=>({on:on.value==='on',every:every.value,weekday:Number(weekday.value),first:['2week','3week'].includes(every.value)?first.value||null:null,before:Number(before.value)});
 const sync=()=>{const x=read();[fEvery,fDay,fFirst,fBefore].forEach(f=>f.hidden=!x.on);fDay.hidden||=x.every==='month';fFirst.hidden||=!['2week','3week'].includes(x.every);
  before.querySelectorAll('option').forEach(o=>{o.textContent='始まりの'+o.value+'日前'+(x.every==='month'?'':'（'+WEEKDAYS[(x.weekday-Number(o.value)%7+7)%7]+'曜日）');});
  next.textContent=x.on?submitNext(x):'';};
 const body=el('div',{class:'rough-form'},fOn,fEvery,fDay,fFirst,fBefore,next);body.addEventListener('change',sync);sync();
 roughDialog('シフトの提出',body,{width:440,saveLabel:'保存',onSave(){
  fFirst.setError('');const x=read();
  if(x.on&&x.first&&new Date(x.first+'T12:00').getDay()!==x.weekday){fFirst.setError('起点の曜日（'+WEEKDAYS[x.weekday]+'曜日）の日を選んでください。');first.focus();return '入力を確認してください。';}
  Object.assign(submitSetting(),x);keepShifts();draw();toast('シフトの提出を保存しました');}});
}
// Whether a change the staff make to their own シフトの初期設定 needs 管理者's OK (rough-shift-rules.js).
const patternOkText=(on=patternNeedsOk())=>on?'承認が要る':'承認が要らない';
function patternOkDialog(draw){
 const on=pick([['off','承認が要らない'],['on','承認が要る']],patternNeedsOk()?'on':'off');
 roughDialog('初期設定の変更の承認',el('div',{class:'rough-form'},field('スタッフが自分で変える時',on,600)),{width:440,saveLabel:'保存',tip:'スタッフが、自分のシフトの初期設定（毎週の曜日・時間・毎月休む日）を変える時の決まりです。\n\n・承認が要らない：スタッフが保存すると、すぐに変わります。\n・承認が要る：スタッフは「申請」を押します。\n管理者の通知（ベル）に出て、承認すると変わります。承認するまでは、前の形のままです。\n\n管理者が変える時は、どちらでもすぐに変わります。',onSave(){
  setPatternNeedsOk(on.value==='on');draw();toast('初期設定の変更の承認を保存しました');}});
}
// From how many minutes off the shift 早出・残業・早退 count (rough-gap.js), one answer for the three.
function gapDialog(draw){
 const from=pick(GAP_CHOICES.map(n=>[String(n),n+'分']),String(gapFrom()));
 roughDialog('早出・残業・早退の数え方',el('div',{class:'rough-form'},field('何分から数えるか',from,600)),{width:440,saveLabel:'保存',tip:'シフトの時刻と打刻が、この分数以上ずれた日に、早出・残業・早退として数えます。\n\n・早出：シフトの始まりより早く出勤した時間\n・残業：シフトの終わりより遅く退勤した時間\n・早退：シフトの終わりより早く退勤した時間\n\n例：「15分」で、17:00までのシフトの時\n・17:08に退勤：数えない\n・17:38に退勤：残業38分\n\n稼働時間は、打刻のとおりに数えます。ここを変えても変わりません。\n割増の金額は計算しません。給与ソフトか税理士の方で決めてください。',onSave(){
  setGapFrom(Number(from.value));draw();toast('早出・残業・早退の数え方を保存しました');}});
}
// 給与の締め日 (rough-staff.js payClose): 毎月◯日締め, one for the business. 勤怠管理's 月度, the 月 of 集計レポート's 締め and シフトの提出's
// 1か月ごと follow it; 集計レポート's sales stay 1日〜末日 (2026-12-15 本人「売上のエクセルとかそういうのは1日から月末」).
export const payCloseText=(c=payClose())=>c?'毎月'+c+'日締め（'+(c+1)+'日〜翌月'+c+'日）':'毎月末日締め（1日〜末日）';
function payCloseDialog(draw){
 const day=pick([['0','末日'],...[...Array(28)].map((_,i)=>[String(i+1),(i+1)+'日'])],String(payClose()));
 const f=field('締め日',day,600,null,'毎月この日までの勤務で、給料を締めます。\n期間は、締め日の次の日から、次の月の締め日までです。\n・10日締めの時：11日〜翌月10日\n・末日締めの時：1日〜末日\n\n勤怠管理の「月度」、集計レポートの「締め」の「月」、シフトの提出の「1か月ごと」が、この期間で区切られます。\n期間は、締め日のある月で「12月度」のように呼びます。\n集計レポートの売上は、1日〜末日のままです。');
 const now=el('p',{class:'root-setting-help',style:'white-space:pre-line'});
 const sync=()=>{const [a,b]=payPeriodOf(ymdOf(new Date(NOW)),Number(day.value));now.textContent='今日が入る期間：'+jp(a)+'〜'+jp(b);};
 day.addEventListener('change',sync);sync();
 roughDialog('給与の締め日',el('div',{class:'rough-form'},f,now),{width:440,saveLabel:'締め日を保存',onSave(){
  shiftState.payClose=Number(day.value);keepShifts();draw();toast('給与の締め日を保存しました');}});
}
// 目標人数の初期設定 (rough-goals.js): the people each day of the week needs, and how many days ahead the bell warns of a day short.
// 「まとめて入れる」 fills every open day at once; a day of its own is set on 勤怠管理's table.
const WEEK_ORDER=[1,2,3,4,5,6,0],beforeText=n=>n===1?'前日から':n+'日前から';
function goalBaseDialog(draw){
 const groups=goalGroups(),now=weekGoals(TODAY),open=WEEK_ORDER.filter(w=>!closedWeekday(w,TODAY));
 const counts=[['0','決めない'],...[...Array(GOAL_MAX)].map((_,i)=>[String(i+1),(i+1)+'人'])];
 const named=(s,label)=>{s.setAttribute('aria-label',label);return s;};
 const days=Object.fromEntries(open.map(w=>[w,groups.map(([g,t])=>named(pick(counts,String(now[g][w])),WEEKDAYS[w]+'曜日の'+t))]));
 const all=groups.map(([,t])=>named(pick([['','—'],...counts],''),'まとめて入れる：'+t));
 const fill=button('全部の曜日に入れる',()=>{all.forEach((x,i)=>{if(x.value!=='')open.forEach(w=>{days[w][i].value=x.value;});x.value='';});sync();},{class:'rough-side'});
 const before=pick(NEED_DAYS.map(n=>[String(n),beforeText(n)]),String(goalState().before));
 const fBefore=field('知らせ始める日',before,600,null,'何日前から、足りない日を知らせるかです。\n・前日から：今日と明日の分\n・3日前から：今日から3日後までの分\n\n足りない日は、管理者の通知（ベル）に赤で出ます。\n定休日・臨時休業の日は知らせません。');
 function sync(){fill.disabled=all.every(x=>x.value==='');fBefore.hidden=!Object.values(days).flat().some(x=>x.value!=='0');}
 const line=(head,cells,cls='')=>el('div',{class:'rough-goal-line'+cls},el('span',{class:'rough-goal-day',text:head}),cells);
 const body=el('div',{class:'rough-form',style:'--goal-cols:'+groups.length},line('',groups.map(([,t])=>el('span',{class:'rough-goal-head',text:t})),' is-head'),
  el('div',{class:'rough-goal-all'},line('まとめて入れる',all),line('',fill,' is-fill')),
  ...WEEK_ORDER.map(w=>days[w]?line(WEEKDAYS[w]+'曜日',days[w]):line(WEEKDAYS[w]+'曜日',groups.map(()=>el('span',{text:'定休日'})),' is-closed')),fBefore);
 body.addEventListener('change',sync);sync();
 roughDialog('目標人数の初期設定',body,{width:480,saveLabel:'保存',tip:'1日に何人の出勤が必要かを、曜日ごとに決めます。\n遅刻の人は数え、当日欠勤・病欠・無断欠勤の人は数えません。\n\nどの曜日も同じ時は、「まとめて入れる」で人数を選び、「全部の曜日に入れる」を押します。\n\n忙しい日など、その日だけ変える時は、勤怠管理の表の一番下の「目標」の数字を押します。\nその日だけ変えた人数は、ここを変えても残ります。\n過ぎた日の目標は変わりません。',onSave(){
  groups.forEach(([g],i)=>open.forEach(w=>{now[g][w]=Number(days[w][i].value);}));
  setWeekGoals(now,Number(before.value),TODAY);draw();toast('目標人数の初期設定を保存しました');}});
}
function goalTable(){
 const groups=goalGroups(),now=weekGoals(TODAY);
 return table(['',...WEEK_ORDER.map(w=>WEEKDAYS[w])],groups.map(([g,t])=>el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:t})),...WEEK_ORDER.map(w=>el('td',{text:closedWeekday(w,TODAY)?'定休日':now[g][w]?now[g][w]+'人':'—'})))),'',[0,...Array(7).fill(72)]);
}
export function staffPanel(me,permsHref){
 const panel=panelOf('staff');
 const draw=()=>{
  const people=STAFF.map(p=>el('tr',{},el('td',{text:ROLE_NAMES[p.role]||'—'}),el('td',{text:p.field?'出る':'—'}),el('td',{class:'rough-num',text:payText(p.pay)}),
   el('td',{},clipText(p.dept||'—')),el('td',{},el('span',{class:'rough-avatar-name'},listFace(p.name),el('strong',{class:'rough-strong'},clipText(p.name)))),
   el('td',{},actions(iconBtn('edit',p.name+'を編集',()=>personDialog(p,draw,me)),iconBtn('trash',p.name+'を削除',()=>removePerson(p,draw,me),'rough-icon-delete')))));
  const teams=Object.keys(TEAMS).map(t=>el('tr',{},el('td',{text:TEAMS[t].length+'人'}),el('td',{},el('strong',{class:'rough-strong'},clipText(t))),el('td',{},clipText(TEAMS[t].join('・'))),
   el('td',{},actions(iconBtn('edit',t+'を編集',()=>teamDialog(t,draw)),iconBtn('trash',t+'を削除',()=>removeTeam(t,draw),'rough-icon-delete')))));
  panel.replaceChildren(...head('スタッフとチーム','スタッフ一人ひとりの役割・部署・給与と、一緒に現場へ出るチームを登録します。勤怠管理・予約一覧の割り当て・社内チャット・経費・集計レポートの人件費に使います。',null),
   subHead('スタッフ',addBtn('スタッフを追加',()=>personDialog(null,draw,me))),
   table(['役割','現場','給与','部署','名前',''],people,'スタッフは未登録です。',[104,56,112,96,0,72]),
   el('p',{class:'root-setting-help'},'役割ごとに使える範囲は ',el('a',{href:permsHref,text:'利用者と権限'}),' で決めます。ログインの招待とパスワードは、本番のサーバーで作ります。'),
   el('div',{class:'rough-sub-inline'},el('span',{class:'root-setting-help',text:'年金（super）の上乗せ：'+payExtra()+'%（集計レポートの人件費に、給与と一緒に数えます）'}),iconBtn('edit','年金（super）の割合を編集',()=>extraDialog(draw))),
   soloStaff()?note('1人の事業所なので、チームはありません。'):subHead('チーム',addBtn('チームを追加',()=>teamDialog(null,draw))),
   soloStaff()?'':table(['人数','チーム','メンバー',''],teams,'チームは未登録です。',[56,112,0,72]));
 };
 draw();return panel;
}
// 勤怠管理 (2026-12-13 本人「設定のセクションからその根本の部分で」): the rules of the business for the 勤怠管理 page, apart from
// the people (スタッフとチーム). A person's own shift is set from the gear on the 勤怠管理 table (シフトの初期設定).
export function attendancePanel(){
 const panel=panelOf('attendance');
 const line=(label,text,edit)=>el('div',{class:'rough-sub-inline'},el('span',{class:'root-setting-help',text:label+'：'+text}),edit);
 // The people who hand in no shifts, by name.
 const quiet=()=>STAFF.filter(p=>!submits(p.id)).map(p=>p.name);
 const draw=()=>{
  panel.replaceChildren(...head('勤怠管理','勤怠管理の画面の、業者全体の決まりです。一人ひとりのシフトの形（曜日・時間・毎月休む日）は、勤怠管理の表の右の「操作」の「…」から決めます。',null),
   subHead('給与の締め日'),line('締め日',payCloseText(),iconBtn('edit','給与の締め日を編集',()=>payCloseDialog(draw))),
   note('給料を締める日です。勤怠管理で、この期間ごとの出勤日数と稼働時間を見ます。'),
   subHead('早出・残業・早退'),line('何分から数えるか',gapFrom()+'分',iconBtn('edit','早出・残業・早退の数え方を編集',()=>gapDialog(draw))),
   note('シフトの時刻と打刻が、この分数以上ずれた日に数えます。勤怠管理の「出退勤」に、時間だけが出ます。'),
   ...(soloStaff()?[note('1人の事業所なので、シフトの提出・初期設定の承認・目標人数はありません。')]:[
    subHead('シフトの提出'),line('シフトの提出',submitText(submitSetting()),iconBtn('edit','シフトの提出を編集',()=>submitDialog(draw))),
    note('スタッフが期間ごとに、働ける日と時間を出す仕組みです。ふだんの休みは、ここで出した休み希望と、会社の定休日で決まります。'+(submitSetting().on?'提出しない人は、勤怠管理の表の「操作」の「…」の「シフトの初期設定」で、一人ずつ外せます'+(quiet().length?'（今は'+quiet().join('・')+'）':'')+'。':'')),
    subHead('シフトの初期設定'),line('スタッフが自分で変える時',patternOkText(),iconBtn('edit','初期設定の変更の承認を編集',()=>patternOkDialog(draw))),
    note('毎週の曜日や時間（シフトの初期設定）を、スタッフが自分で変える時に、管理者の承認が要るかどうかです。'),
    subHead('目標人数'),line('足りない日の知らせ',beforeText(goalState().before),iconBtn('edit','目標人数の初期設定を編集',()=>goalBaseDialog(draw))),goalTable(),
    note('1日に何人の出勤が必要かを、曜日ごとに決めます。勤怠管理の表の一番下に、日ごとの「目標」「出勤」と、多い人数・足りない人数が出ます。その日だけ変える時は、表の「目標」の数字を押します。')]),
   subHead('時間の種類',addBtn('時間の種類を追加',()=>addTimeKind(draw)),true),
   table(['給与','名前',''],PART_KINDS.map(k=>el('tr',{},el('td',{text:k[0]===UNPAID_KIND?'払わない':'払う'}),el('td',{},el('strong',{class:'rough-strong'},clipText(k[1]))),
    el('td',{},k[0]===UNPAID_KIND?actions(null,null):actions(iconBtn('edit',k[1]+'を編集',()=>timeKindDialog(k,draw)),iconBtn('trash',k[1]+'を削除',()=>removeTimeKind(k,draw),'rough-icon-delete'))))),'時間の種類は未登録です。',[96,0,72]),
   note('勤務の中の時間（移動・休憩など）を分ける種類です。ダッシュボードのタイマーと、勤怠管理の勤務の記録で選びます。どれにも入らない時間は「勤務」、予約のタイマーの時間は「作業」です。休憩は払わない時間で、変えられません。足せるのは'+ADDED_KINDS_MAX+'つまでです。'));
 };
 draw();return panel;
}

// 経費の種類と承認先 --------------------------------------------------------------------------------
function wordDialog(title,label,list,item,draw,placeholder){
 const box=text(item||'',{maxlength:'30',placeholder}),f=field(label,box,600);
 roughDialog(title,el('div',{class:'rough-form'},f),{width:440,saveLabel:label+'を保存',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError(label+'を入れてください。');box.focus();return '入力を確認してください。';}
  if(list.some(x=>x!==item&&x===v)){f.setError('同じ'+label+'があります。');box.focus();return '入力を確認してください。';}
  if(item)list[list.indexOf(item)]=v;else list.push(v);keepWork();draw();toast(item?label+'を保存しました':label+'を追加しました');}});
}
function wordRows(list,label,draw,placeholder,canDelete=()=>true){
 const move=(x,d)=>{const i=list.indexOf(x),j=i+d;if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];keepWork();draw();};
 return list.map(x=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(x,-1)),iconBtn('arrow-down','下へ',()=>move(x,1)))),el('td',{},clipText(x)),
  el('td',{},actions(iconBtn('edit',x+'を編集',()=>wordDialog(label+'を編集',label,list,x,draw,placeholder)),
   canDelete()?iconBtn('trash',x+'を削除',async()=>{if(!await askDelete(x,'登録済みの経費の'+label+'は、そのまま残ります。'))return;list.splice(list.indexOf(x),1);keepWork();draw();toast(label+'を削除しました');},'rough-icon-delete'):null))));
}
// A kind and the 勘定科目 its expenses start with. Renaming a kind keeps its code; expenses already entered keep
// the kind and code they were saved with.
function kindDialog(item,draw){
 const box=text(item||'',{maxlength:'30',placeholder:'例：駐車場代'}),code=pick([['','なし'],...work.codes.map(c=>[c.code,codeLabel(c.code)])],item?codeFor(item):'');
 const f=field('種類',box,600),fCode=field('初めの勘定科目',code,600,null,'この種類の経費を入れる時に、初めから選ばれる勘定科目です。\n経費を入れる人が、その経費だけ変えられます。');
 roughDialog(item?'種類を編集':'種類を追加',el('div',{class:'rough-form'},f,fCode),{width:440,saveLabel:'種類を保存',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError('種類を入れてください。');box.focus();return '入力を確認してください。';}
  if(work.kinds.some(x=>x!==item&&x===v)){f.setError('同じ種類があります。');box.focus();return '入力を確認してください。';}
  if(item){work.kinds[work.kinds.indexOf(item)]=v;delete work.kindCodes[item];}else work.kinds.push(v);
  if(code.value)work.kindCodes[v]=code.value;else delete work.kindCodes[v];
  keepWork();draw();toast(item?'種類を保存しました':'種類を追加しました');}});
}
function codeDialog(c,draw){
 const num=text(c?.code,{maxlength:'12',placeholder:'例：449'}),name=text(c?.name,{maxlength:'60',placeholder:'例：Motor Vehicle Expenses'});
 const fNum=field('番号',num,600,null,'会計ソフト（Xero・MYOB）の勘定科目の番号を、そのまま入れます。\n経費のCSVに、この番号が出ます。'),fName=field('名前',name,600);
 roughDialog(c?'勘定科目を編集':'勘定科目を追加',el('div',{class:'rough-form'},fNum,fName),{width:440,saveLabel:'勘定科目を保存',onSave(){
  [fNum,fName].forEach(f=>f.setError(''));const v=num.value.trim(),n=name.value.trim();
  if(!v){fNum.setError('番号を入れてください。');num.focus();return '入力を確認してください。';}
  if(work.codes.some(x=>x!==c&&x.code===v)){fNum.setError('同じ番号があります。');num.focus();return '入力を確認してください。';}
  if(!n){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(c&&c.code!==v)for(const k of Object.keys(work.kindCodes))if(work.kindCodes[k]===c.code)work.kindCodes[k]=v;
  if(c)Object.assign(c,{code:v,name:n});else work.codes.push({code:v,name:n});
  keepWork();draw();toast(c?'勘定科目を保存しました':'勘定科目を追加しました');}});
}
export function expenseKindsPanel(){
 const panel=panelOf('expense-kinds');
 const move=(list,x,d)=>{const i=list.indexOf(x),j=i+d;if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];keepWork();draw();};
 const kindRows=()=>work.kinds.map(x=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(work.kinds,x,-1)),iconBtn('arrow-down','下へ',()=>move(work.kinds,x,1)))),el('td',{},clipText(x)),el('td',{},clipText(codeLabel(codeFor(x))||'—')),
  el('td',{},actions(iconBtn('edit',x+'を編集',()=>kindDialog(x,draw)),
   iconBtn('trash',x+'を削除',async()=>{if(!await askDelete(x,'登録済みの経費の種類は、そのまま残ります。'))return;work.kinds.splice(work.kinds.indexOf(x),1);delete work.kindCodes[x];keepWork();draw();toast('種類を削除しました');},'rough-icon-delete')))));
 const codeRows=()=>work.codes.map(c=>el('tr',{},el('td',{text:c.code}),el('td',{},clipText(c.name)),
  el('td',{},actions(iconBtn('edit',c.code+'を編集',()=>codeDialog(c,draw)),
   iconBtn('trash',c.code+'を削除',async()=>{if(!await askDelete(c.code+' '+c.name,'登録済みの経費の勘定科目は、そのまま残ります。初めの勘定科目にしている種類は「なし」になります。'))return;
    work.codes.splice(work.codes.indexOf(c),1);for(const k of Object.keys(work.kindCodes))if(work.kindCodes[k]===c.code)delete work.kindCodes[k];keepWork();draw();toast('勘定科目を削除しました');},'rough-icon-delete')))));
 const draw=()=>panel.replaceChildren(...head('経費の種類と承認先','経費を入れる時に選ぶ種類と勘定科目、申請を確かめる承認先を決めます。',null),
  subHead('種類',addBtn('種類を追加',()=>kindDialog(null,draw))),
  table(['並び','種類','初めの勘定科目',''],kindRows(),'種類は未登録です。',[80,0,240,72]),
  note('並びの順に、経費の申請の「種類」に出ます。ここにない種類は、申請する人が「自分で入力」で書けます。「広告」は、集計レポートの広告費に数えます。'),
  subHead('勘定科目',addBtn('勘定科目を追加',()=>codeDialog(null,draw))),
  table(['番号','名前',''],codeRows(),'勘定科目は未登録です。',[96,0,72]),
  note('会計ソフト（Xero・MYOB）で使っている勘定科目を入れます。経費の画面のCSVに番号が出て、会計ソフトへそのまま渡せます。見本の番号は例です。'),
  soloStaff()?note('1人の事業所なので、承認先はありません（入れた経費がそのまま記録になります）。'):subHead('承認先',addBtn('承認先を追加',()=>wordDialog('承認先を追加','承認先',work.routes,null,draw,'例：現場責任者'))),
  soloStaff()?'':table(['並び','承認先',''],wordRows(work.routes,'承認先',draw,'例：現場責任者',()=>work.routes.length>1),'承認先は未登録です。',[80,0,72]),
  soloStaff()?'':note('申請する人が承認先を選びます。確かめるのは管理者権限以上のスタッフです。承認先は最低1つ必要です。'));
 draw();return panel;
}

// 社内チャットのグループ ------------------------------------------------------------------------------
// A group keeps its members by number (as 社内チャット does, rough-chat-store.js); the boxes show the names.
function groupDialog(g,draw){
 const names=STAFF.map(s=>s.name),name=text(g?.label,{maxlength:'30',placeholder:'例：Aチームの連絡'}),about=el('textarea',{rows:'3',maxlength:'200',placeholder:'例：Aチームの現場の段取りと引き継ぎ。'});about.value=g?.about||'';
 const all=el('input',{type:'checkbox'});all.checked=!g||!g.members;const who=peopleBoxes(names,g?.members?g.members.map(nameOf):names);
 const sync=()=>{who.node.hidden=all.checked||!!g?.fixed;};all.addEventListener('change',sync);
 const fName=field('グループの名前',name,600),fAbout=field('概要',about,600,null,'チャットの右側の「概要」に出ます。'),
  fWho=field('メンバー',el('div',{},g?.fixed?note('全体のお知らせは、いつも全員です。'):el('label',{class:'rough-check'},all,'全員（新しく入ったスタッフも自動で入る）'),who.node),600);
 sync();
 roughDialog(g?'グループを編集':'グループを追加',el('div',{class:'rough-form'},fName,fAbout,fWho),{width:440,saveLabel:'グループを保存',onSave(){
  [fName,fWho].forEach(f=>f.setError(''));const v=name.value.trim(),list=who.picked();
  if(!v){fName.setError('グループの名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(work.groups.some(x=>x!==g&&x.label===v)){fName.setError('同じ名前のグループがあります。');name.focus();return '入力を確認してください。';}
  if(!g?.fixed&&!all.checked&&list.length<2){fWho.setError('2人以上を選んでください。');return '入力を確認してください。';}
  const next={label:v,about:about.value.trim(),members:g?.fixed||all.checked?null:list.map(idOf)};
  if(g)Object.assign(g,next);else work.groups.push({id:newGroupId(),...next});keepWork();draw();toast(g?'グループを保存しました':'グループを追加しました');}});
}
export function chatGroupsPanel(){
 const panel=panelOf('chat-groups');
 const draw=()=>{
  const rows=work.groups.map(g=>el('tr',{},el('td',{text:g.members?g.members.length+'人':'全員'}),el('td',{},el('strong',{class:'rough-strong'},clipText(g.label))),el('td',{},clipText(g.about||'—')),
   el('td',{},actions(iconBtn('edit',g.label+'を編集',()=>groupDialog(g,draw)),g.fixed?null:iconBtn('trash',g.label+'を削除',async()=>{if(!await askDelete(g.label,'このグループのメッセージも見られなくなります。'))return;work.groups.splice(work.groups.indexOf(g),1);keepWork();draw();toast('グループを削除しました');},'rough-icon-delete')))));
  panel.replaceChildren(...head('社内チャットのグループ','社内チャットのグループと、その概要・メンバーを決めます。1対1のチャットは、スタッフごとに自動でできます。',soloStaff()?null:addBtn('グループを追加',()=>groupDialog(null,draw))),
   soloStaff()?note('1人の事業所なので、社内チャットは「マイチャット」（自分用のメモとタスク）だけです。'):table(['メンバー','グループ','概要',''],rows,'グループは未登録です。',[72,150,0,72]),
   soloStaff()?'':note('メンバーでない人には、そのグループは出ません。「全体のお知らせ」は全員が入り、削除できません。'));
 };
 draw();return panel;
}

// 広告の媒体 -------------------------------------------------------------------------------------
async function copyLink(m){
 try{await navigator.clipboard.writeText(tagLink(m.key));toast(m.name+'のリンクをコピーしました');}
 catch{await confirmPopup('リンク',[m.name+'のリンクです。コピーして使ってください。',tagLink(m.key)],{ok:'閉じる'});}
}
function mediumDialog(draw){
 const name=text('',{maxlength:'40',placeholder:'例：Instagram広告'}),f=field('媒体の名前',name,600,null,'媒体の名前を入れると、その媒体だけの印の付いたリンクができます。\nそのリンクを、媒体のバナーや広告の飛び先にします。');
 roughDialog('媒体を追加',el('div',{class:'rough-form'},f),{width:440,saveLabel:'媒体を保存',onSave(){
  f.setError('');const v=name.value.trim();
  if(!v){f.setError('媒体の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(media().some(m=>m.name===v)){f.setError('同じ名前の媒体があります。');name.focus();return '入力を確認してください。';}
  const m=addMedium(v);draw();copyLink(m);}});
}
export function adsPanel(reportsHref){
 const panel=panelOf('ads');
 const draw=()=>panel.replaceChildren(...head('広告の媒体','予約フォームへのリンクを置く媒体（広告・チラシ・Googleマップなど）を登録します。媒体ごとに印の付いたリンクができ、集計レポートで媒体ごとの予約と売上を数えます。',addBtn('媒体を追加',()=>mediumDialog(draw))),
  table(['印','媒体',''],media().map(m=>el('tr',{},el('td',{},el('code',{text:'?via='+m.key})),el('td',{},el('strong',{class:'rough-strong'},clipText(m.name))),
   el('td',{},actions(iconBtn('copy',m.name+'のリンクをコピー',()=>copyLink(m)),iconBtn('trash',m.name+'を削除',async()=>{if(!await askDelete(m.name,'これまでの予約に残った媒体の名前は、そのまま残ります。'))return;removeMedium(m);draw();toast('媒体を削除しました');},'rough-icon-delete'))))),'媒体は未登録です。',[160,0,72]),
  el('p',{class:'root-setting-help'},'予約フォームの元のリンクは ',el('code',{text:FORM_URL}),'（見本）。リンクから来なかった予約は「不明（直接）」になります。数字は ',el('a',{href:reportsHref,text:'集計レポート'}),' で見ます。'));
 draw();return panel;
}

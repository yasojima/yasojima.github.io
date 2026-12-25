import {round2} from './rough-cents.js';
import {el,button,icon} from './elements.js';
import {sw,asList} from './rough-switch.js';
import {toast,roughDialog,pageHead,field,clipText,tipText,askDelete,confirmPopup,departmentNames,ROLE_NAMES} from './rough-settings-view.js';
import {listFace} from './rough-face.js';
import {STAFF,TEAMS,keepStaff,PAY_HOW,PAY_EXTRA,payExtra,payExtraNext,setPayExtra,soloStaff,staffAvatar,photoFromFile,PHOTO_ERRORS,removeStaff,KEEP_YEARS,newStaffId,idOf,nameOf,setPay,payNextOf,paidCostMoves,payNext,payCloseFrom,setPayClose,addStaff,staffColor,colorPicker,STAFF_COLORS,PART_KINDS,inShift,UNPAID_KIND,payClose,payPeriodOf,ADDED_KINDS_MAX,addedKinds,kindUses,WORK_KIND,JOB_KIND,shiftState,keepShifts} from './rough-staff.js';
import {moveLicences,leaveLicences,TODAY} from './rough-assets.js';
import {work,keepWork,newGroupId,codeFor,codeLabel,takesAd} from './rough-work-store.js';
import {media,addMedium,renameMedium,removeMedium,goneMedium,isSourceWord,FORM_URL} from './rough-ads.js';
import {copyLink,qrDialog} from './rough-ads-link.js';
import {MORE_HEAD,moreCell} from './rough-due-parts.js';
import {sampleBookings,money,NOW,whoOn} from './rough-bookings-view.js';
import {EVERY,BEFORE_MAX,submitSetting,submitOn,openPeriod,nextWith,formFrom,changeForm,setSubmit,REMIND_AT,REMIND_AGAIN,CLOSE_AT,CLOSE_TIMES,waitingAsks} from './rough-shift-submit.js';
import {patternNeedsOk,setPatternNeedsOk,submits} from './rough-shift-rules.js';
import {GAP_CHOICES,gapFrom,setGapFrom} from './rough-gap.js';
import {goalState,goalGroups,weekGoals,closedWeekday} from './rough-goals.js';
import {groups,groupById,groupIdOf,groupPeople,groupDot,siteGroup,visitsAhead,shiftGroupDialog,removeShiftGroup} from './rough-groups.js';
import {supplies,goalNames,setGoals} from './rough-supplies.js';
import {countBox} from './rough-count.js';
import {goalWeekDialog,WEEK_ORDER,beforeText} from './rough-goal-dialog.js';

// Panels of 設定 made as rough drafts (叩き台) for the screens added on 2026-12-09:
// - スタッフとチーム: the 分類 of the staff (rough-groups.js), each person's role, 部署, 分類, pay (勤怠・集計レポートの人件費),
//   and the teams 予約一覧 assigns like one person.
// - 経費の種類と承認先: the kinds (each with the 勘定科目 it starts with), the 勘定科目 and the approvers in 経費の申請.
// - 社内チャットのグループ: the groups, their 概要 and members.
// - 備品の目標数: the number each consumable should have, at the office and on each vehicle (rough-supplies.js).
// - 媒体とリンク: the media and their tagged booking links (counted in 広告媒体).
// Each list is kept in one place (rough-staff.js, rough-work-store.js, rough-ads.js) and the work
// screens read it from there.

// col: the heading as wide as the table under it, so its 追加 button ends at the table's right edge (a 600px column).
const subHead=(title,action,col=false)=>el('div',{class:'rough-sub-inline'+(col?' rough-column':'')},el('h3',{class:'rough-sub-title',text:title}),action||null);
const iconBtn=(name,label,run,cls='',off=false)=>button(icon(name),run,{class:'rough-icon-button '+cls,'aria-label':label,title:label,disabled:off});
const addBtn=(label,run)=>button([icon('plus'),' '+label],run,{class:'primary'});
const slot=()=>el('span',{class:'rough-icon-slot','aria-hidden':'true'});
const actions=(...b)=>el('div',{class:'rough-actions'},...b.map(x=>x||slot()));
const note=text=>el('p',{class:'root-setting-help',text});
// widths: the fixed width of each column in px (0 = takes the rest), so a long text is cut with … instead of squeezing the others.
function table(cols,rows,empty,widths=[]){
 return el('div',{class:'rough-column'},el('table',{class:'root-settings-table rough-fixed-table'},el('thead',{},el('tr',{},cols.map((t,i)=>el('th',{text:[t].flat()[0],class:[t].flat()[1]||'',style:widths[i]?'width:'+widths[i]+'px':''})))),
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
// The pay from a day still to come, as 年金's line: 「1月1日（金）から$40.00／時」.
const payAhead=p=>payNextOf(p).map(x=>jp(x.from)+'から'+payText(x));
// Asked before a change of the pay is saved, when it reaches days already paid.
const okPaid=(change,back)=>paidCostMoves(change,back)?confirmPopup('給与を変更',['支払い済みの日の人件費も変わります。'],{go:true}):true;
// Whether a day was chosen in the field, not left at today.
const chosen=x=>{let v=false;x.addEventListener('change',()=>{v=true;});return ()=>v;};
const teamsOf=name=>Object.keys(TEAMS).filter(t=>TEAMS[t].includes(name));
// On a booking: as its staff, the staff of an added date, or the person for its 下見 still to come.
const bookedBy=name=>sampleBookings().filter(b=>b.status!=='cancelled'&&whoOn(b).includes(name));
// Still to be done: a finished booking keeps the name of who did it, so it does not hold a person on the list.
const aheadBy=name=>bookedBy(name).filter(b=>b.status!=='done');

// スタッフとチーム -------------------------------------------------------------------------------
function personDialog(p,draw,me){
 const name=text(p?.name,{maxlength:'40',placeholder:'例：Sam Lee'}),role=pick(Object.entries(ROLE_NAMES),p?.role||'technician');
 const dept=pick([['','なし'],...departmentNames().map(d=>[d,d])],p?.dept||''),group=asList(pick(groups().map(g=>[g.id,g.name]),groupIdOf(p)));
 const how=pick(Object.entries(PAY_HOW),p?.pay?.how||'hour'),rate=text(p?.pay?.rate??'',{inputmode:'decimal',placeholder:'例：32'}),since=el('input',{type:'date'}),picked=chosen(since);since.value=TODAY;
 const fName=field('名前',name,292),fRole=field('役割',role,292,null,'役割ごとに使える機能は「利用者と権限」で決めます。'),fDept=field('部署',asList(dept),292);
 const fField=field('分類',group,292,null,'現場・事務など、その人の仕事の種類です。\n勤怠管理の表と目標人数が、この分類ごとに分かれます。\n\n分類を追加する・名前や色を変える時は、この画面の一番上の「分類」で行います。');
 const fHow=field('給与の種類',how,292),fRate=field('金額（ドル）',rate,292,null,'集計レポートの人件費に使います。\n時給は勤怠管理の勤務時間、日当は勤務した日数、月給は月ごとに数えます。');
 // A pay changed applies from a day: the days worked before it keep the pay they had (rough-staff.js setPay).
 // A person added has one pay from the start (no day to choose), so no day they worked is counted at $0.
 const ahead=payAhead(p),fSince=field('新しい給与を使い始める日',since,292,ahead.length?el('p',{class:'root-setting-help',style:'white-space:pre-line',text:ahead.join('\n')}):null,'この日から後に働いた日は、新しい給与で数えます。\nこの日より前に働いた日は、前の給与のままです。\n予約の作業時間の人件費も、作業した日の給与で数えます。\n\n同じ金額のまま日付だけを変えると、使い始める日が、その日に移ります。');
 // アイコン: a photo from the phone, tablet or computer, shown wherever the person appears (社内チャット ほか).
 // Kept in a hidden input too, so a new photo counts as a change when the window is closed.
 const photo=el('input',{type:'hidden',value:p?.photo||''}),face=el('span',{}),picker=el('input',{type:'file',accept:'image/*',hidden:true});
 const pickBtn=button('画像を選ぶ',()=>picker.click(),{class:'rough-row-button'}),dropBtn=button('外す',()=>{photo.value='';showFace();},{class:'rough-row-button'});
 const showFace=()=>{const f=staffAvatar(name.value.trim()||'?',64,photo.value);face.replaceChildren(f);pickBtn.textContent=photo.value?'画像を変える':'画像を選ぶ';dropBtn.hidden=!photo.value;};
 const fPhoto=field('アイコン',el('div',{class:'rough-avatar-pick'},face,pickBtn,dropBtn,picker,photo),600,null,'社内チャットなど、スタッフが出る所に表示します。\nスマホ・タブレット・パソコンにある画像から選べます。\n真ん中を正方形に切り取り、小さくして保存します。\n選ばない時は、グレーの人の形が出ます。');
 picker.addEventListener('change',async()=>{const f=picker.files[0];picker.value='';if(!f)return;fPhoto.setError('');
  try{photo.value=await photoFromFile(f);showFace();}catch(e){fPhoto.setError(PHOTO_ERRORS[e.message]||PHOTO_ERRORS.read);}});
 // 色 (Jobber's calendar colour of a team member): the person's band in 予約スケジュール.
 // A new person starts with a colour no one has yet (the first, when all are taken).
 const colorPick=colorPicker(p?staffColor(p.name):(STAFF_COLORS.find(([c])=>!STAFF.some(x=>staffColor(x.name)===c))||STAFF_COLORS[0])[0],c=>STAFF.filter(x=>x!==p&&staffColor(x.name)===c).map(x=>x.name));
 const fColor=field('色',colorPick.node,600,null,'予約スケジュールの帯と凡例の色です。\nチームの予約は、メンバーのうちスタッフの表で一番下の人の色になります。\n\n緑と赤は、予約の状態と注意に使うので選べません。\n他の人と同じ色も選べます。\n色にカーソルを当てると、使っている人の名前が出ます。');
 showFace();
 const body=el('div',{class:'rough-form'},fPhoto,fColor,el('div',{class:'root-setting-row'},fName,fRole),el('div',{class:'root-setting-row'},fDept,fField),el('div',{class:'root-setting-row'},fHow,fRate),p?el('div',{class:'root-setting-row'},fSince):null);
 roughDialog(p?'スタッフを編集':'スタッフを追加',body,{width:600,saveLabel:p?'保存':'追加',async onSave(){
  [fName,fRate,fRole,fSince,fField].forEach(f=>f.setError(''));const v=name.value.trim(),r=Number(rate.value);
  if(!v){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(STAFF.some(x=>x!==p&&x.name===v)){fName.setError('同じ名前のスタッフがいます。');name.focus();return '入力を確認してください。';}
  if(p&&v!==p.name&&(teamsOf(p.name).length||bookedBy(p.name).length)){fName.setError('チームや予約に入っているので、名前は変えられません（見本の制限）。');name.focus();return '入力を確認してください。';}
  if(p&&p.role==='company_admin'&&role.value!=='company_admin'&&STAFF.filter(x=>x.role==='company_admin').length<2){fRole.setError('会社管理者は最低1人必要です。');role.focus();return '入力を確認してください。';}
  if(p&&groupById(group.value)?.shift===false&&visitsAhead(p.name)){fField.setError('これからの予約が割り当てられています。この分類はシフトに追加しないので、予約一覧で割り当てを変えてから選んでください。');group.focus();return '入力を確認してください。';}
  if(rate.value.trim()&&!(r>0)){fRate.setError('金額を数字で入れてください。');rate.focus();return '入力を確認してください。';}
  if(p&&!since.value){fSince.setError('新しい給与を使い始める日を入れてください。');since.focus();return '入力を確認してください。';}
  const next={name:v,role:role.value,dept:dept.value,group:group.value,photo:photo.value,color:colorPick.read()};
  const pay=x=>setPay(x,how.value,rate.value.trim()?r:0,p?since.value:null,picked()),was=p?.pays;
  if(p&&!await okPaid(()=>pay(p),()=>{p.pays=was;}))return false;
  if(p&&p.name!==v)moveLicences(p.name,v);
  pay(p?Object.assign(p,next):addStaff({...next,id:newStaffId(),notify:null,pays:[]}));
  keepStaff();draw();toast(p?'スタッフを保存しました':'スタッフを追加しました');}});
}
async function removePerson(p,draw,me){
 const why=p.name===me?'自分のアカウントは削除できません。':p.role==='company_admin'&&STAFF.filter(x=>x.role==='company_admin').length<2?'会社管理者は最低1人必要です。'
  :aheadBy(p.name).length?'これからの予約に割り当てられています（'+aheadBy(p.name).length+'件）。予約一覧で割り当てを変えてから削除してください。'
  :teamsOf(p.name).length?'チーム（'+teamsOf(p.name).join('・')+'）に入っています。チームから外してから削除してください。':'';
 if(why){await confirmPopup('削除できません',['「'+p.name+'」は削除できません。',why],{ok:'閉じる'});return;}
 const wait=waitingAsks().filter(x=>x.who===p.id).length;
 if(!await askDelete(p.name,['勤怠の記録（勤務の時間と給与）は、'+KEEP_YEARS+'年間残ります。経費の記録も残ります。',wait?'返事をしていない申請が'+wait+'件あります。':''],null,'スタッフ'))return;
 leaveLicences(p.name,p.id);removeStaff(p,NOW);draw();toast('スタッフを削除しました');
}
function teamDialog(name,draw){
 const field_=STAFF.map(s=>s.name),members=name?TEAMS[name]:[];
 const box=text(name||'',{maxlength:'30',placeholder:'例：Dチーム'}),who=peopleBoxes(field_,members);
 const fName=field('チームの名前',box,600),fWho=field('メンバー',who.node,600,null,'登録したスタッフから選びます。\n予約一覧では、メンバーが全員その時間に勤務している時だけ、チームを割り当てられます。');
 roughDialog(name?'チームを編集':'チームを追加',el('div',{class:'rough-form'},fName,fWho),{width:440,saveLabel:name?'保存':'追加',onSave(){
  [fName,fWho].forEach(f=>f.setError(''));const v=box.value.trim(),list=who.picked();
  if(!v){fName.setError('チームの名前を入れてください。');box.focus();return '入力を確認してください。';}
  if(v!==name&&(TEAMS[v]||STAFF.some(s=>s.name===v))){fName.setError('同じ名前のチームかスタッフがいます。');box.focus();return '入力を確認してください。';}
  if(name&&v!==name&&bookedBy(name).length){fName.setError('予約に割り当てられているので、名前は変えられません（見本の制限）。');box.focus();return '入力を確認してください。';}
  if(list.length<2){fWho.setError('2人以上を選んでください。');return '入力を確認してください。';}
  if(name&&v!==name)delete TEAMS[name];
  TEAMS[v]=list;keepStaff();draw();toast(name?'チームを保存しました':'チームを追加しました');}});
}
// 年金（super）: one % for the business, put on top of every person's pay in 集計レポートの人件費 (rough-staff.js costOn).
// Changed from a day on, as a person's pay is (setPay): the days worked before keep the % they had, and a day to come may be chosen.
function extraDialog(draw){
 const box=text(String(payExtra()),{inputmode:'decimal',placeholder:'例：12'}),since=el('input',{type:'date'}),picked=chosen(since);since.value=TODAY;
 const fSince=field('新しい割合を使い始める日',since,292,null,'この日から後に働いた日は、新しい割合で数えます。\nこの日より前に働いた日は、前の割合のままです。\n\n割合が変わる日が先に決まっている時は、その日を選びます。\n同じ割合のまま日付だけを変えると、使い始める日が、その日に移ります。');
 const f=field('年金（super）の上乗せ（%）',box,292,null,'給与の上に、事業所が払う年金（super）の割合です。\n集計レポートの人件費に、給与と一緒に数えます。\n\nオーストラリアの雇い主は、給与の12%（2025年7月1日から。ATO）を年金として払います。\n業務委託の人だけの事業所などで払わない時は、0にします。');
 roughDialog('年金（super）',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},f,fSince)),{width:600,saveLabel:'保存',async onSave(){
  [f,fSince].forEach(x=>x.setError(''));const v=box.value.trim(),n=Number(v);
  if(v===''||!Number.isFinite(n)||n<0||n>100){f.setError('0〜100の数を入れてください。');box.focus();return '入力を確認してください。';}
  if(!since.value){fSince.setError('新しい割合を使い始める日を入れてください。');since.focus();return '入力を確認してください。';}
  const change=()=>setPayExtra(round2(n),since.value,picked()),was=PAY_EXTRA.list;if(!await okPaid(change,()=>{PAY_EXTRA.list=was;}))return false;
  change();keepStaff();draw();toast('年金（super）の割合を保存しました');}});
}
async function removeTeam(name,draw){
 const n=bookedBy(name).length;
 if(n){await confirmPopup('削除できません',['「'+name+'」は削除できません。','予約に割り当てられています（'+n+'件）。予約一覧で割り当てを変えてから削除してください。'],{ok:'閉じる'});return;}
 if(!await askDelete(name,'メンバーのスタッフは残ります。',null,'チーム'))return;
 delete TEAMS[name];keepStaff();draw();toast('チームを削除しました');
}
// 勤務の内訳 (Jobber's custom time tracking labels, Timesheets › Settings › Timers › Add label, up to 6 of the business's own;
// https://help.getjobber.com/en/articles/track-time-categories-and-breaks/ ): the types a day's work is split into on 勤怠 and
// chosen on the timers. 休憩 stays, unpaid. A name changed applies to the time recorded after it, as in Jobber ("Renaming
// applies to new entries only"). A type used in a record is not deleted (the records are kept 7 years, Fair Work).
const TIME_KIND_TIP='勤務の時間を、作業・移動・休憩などに分ける種類です。\nダッシュボードのタイマーと、「勤務の記録を直す」で選びます。\n\n・休憩：稼働時間と給与に入りません。\n・ほかの種類：稼働時間と給与に入ります。\n\n名前を変えても、前の記録の名前はそのままです。';
function timeKindDialog(item,draw){
 const box=text(item?.[1]||'',{maxlength:'20',placeholder:'例：機材の積み込み'}),f=field('名前',box,600,null,TIME_KIND_TIP);
 roughDialog(item?'勤務の内訳を編集':'勤務の内訳を追加',el('div',{class:'rough-form'},f),{width:440,saveLabel:item?'保存':'追加',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError('名前を入れてください。');box.focus();return '入力を確認してください。';}
  if([WORK_KIND,JOB_KIND].includes(v)||PART_KINDS.some(x=>x!==item&&x[1]===v)){f.setError('同じ名前の内訳があります。');box.focus();return '入力を確認してください。';}
  // The time recorded before keeps the name it had (a piece with no name of its own takes it now).
  if(item&&item[1]!==v){for(const p of Object.values(shiftState.punches||{}))for(const x of [...(p.parts||[]),...(p.run?[p.run]:[])])if(x.kind===item[0]&&!x.name)x.name=item[1];keepShifts();}
  if(item)item[1]=v;else PART_KINDS.push(['k'+(Math.max(0,...PART_KINDS.map(([k])=>Number(String(k).slice(1))||0))+1),v]);
  keepStaff();draw();toast(item?'勤務の内訳を保存しました':'勤務の内訳を追加しました');}});
}
async function addTimeKind(draw){
 if(addedKinds()>=ADDED_KINDS_MAX){await confirmPopup('これ以上は足せません',['足せる種類は、'+ADDED_KINDS_MAX+'つまでです。','使っていない種類を削除してから足してください。'],{ok:'閉じる'});return;}
 timeKindDialog(null,draw);
}
async function removeTimeKind(item,draw){
 const n=kindUses(item[0]);
 if(n){await confirmPopup('削除できません',['「'+item[1]+'」は削除できません。','勤務の記録で使っています（'+n+'日分）。勤務の記録は'+KEEP_YEARS+'年残すので、使っている種類も残ります。'],{ok:'閉じる'});return;}
 if(!await askDelete(item[1],'',null,'勤務の内訳'))return;
 PART_KINDS.splice(PART_KINDS.indexOf(item),1);keepStaff();draw();toast('勤務の内訳を削除しました');
}
// シフトの提出 (rough-shift-submit.js): whether the staff hand in their shifts, for which periods and by when. One setting for the
// business, not by the kind of employment (2026-12-13 本人). Not for a one-person business.
const WEEKDAYS='日月火水木金土';
const ymdOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ymdOf(d);};
const jp=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEKDAYS[d.getDay()]+'）';};
const clockOf=t=>(t||CLOSE_AT).replace(/^0/,'');
const submitText=x=>!x.on?'なし':EVERY.find(([k])=>k===x.every)[1]+'ずつ'+(x.every==='month'?'（給与の締めの期間・'+(payClose()+1)+'日から）':'（'+WEEKDAYS[x.weekday]+'曜日から）')+'・締め切りは、期間が始まる'+x.before+'日前の'+clockOf(x.at);
// The day a form changed begins, while the period before it is still handed in.
const fromText=()=>{const s=submitSetting(),from=s.on&&s.past?.at(-1)?.until;return from>TODAY?'（'+jp(from)+'の分から）':'';};
// The period handed in next, its deadline and the two reminders of that day, as the setting x would make them.
function submitNext(x){
 const {from:f,to:t,due=plus(f,-x.before),at=x.at}=nextWith(x);return '次の期間：'+jp(f)+'〜'+jp(t)+'\n締め切り：'+jp(due)+clockOf(at)+'\n未提出の通知：'+jp(due)+clockOf(REMIND_AT)+'・'+clockOf(REMIND_AGAIN);
}
// From which day a change begins (rough-shift-submit.js changeForm): the period being handed in and the days decided stay as they are.
function formTip(what){
 const from=formFrom(),o=submitOn()?openPeriod():null;if(!from)return '';
 return what+'を変えると、'+jp(from)+'の分から変わります。\n'+(o?'受付中の'+jp(o.from)+'〜'+jp(o.to)+'は、今の形のままです。\n':'')+'提出した希望と、確定したシフトは変わりません。\n変えた後の最初の1回だけ、期間が短くなることがあります。';
}
function submitDialog(draw){
 const now=submitSetting(),on=pick([['off','なし'],['on','あり']],now.on?'on':'off'),every=pick(EVERY.map(([k,l])=>[k,l]),now.every);
 const weekday=pick([1,2,3,4,5,6,0].map(i=>[String(i),WEEKDAYS[i]+'曜日']),String(now.weekday)),first=el('input',{type:'date'});first.value=now.first||'';
 const before=pick([...Array(BEFORE_MAX)].map((_,i)=>[String(i+1),'期間が始まる'+(i+1)+'日前']),String(now.before)),at=pick(CLOSE_TIMES.map(t=>[t,clockOf(t)]),now.at||CLOSE_AT);
 const fOn=field('シフトの提出',on,600,null,'「あり」にすると、スタッフが期間ごとに、働ける日と時間を出します。\n最初は、その人のシフトの初期設定の形で埋まっています。\n\n締め切りの日の9:00と15:00に、まだ出していない人の通知（ベル）に出ます。\n締め切りを過ぎると、まだの人の名前が管理者の通知（ベル）に出ます。\nメールでは送りません。\n\n「なし」の時は、シフトの初期設定の形が、そのままシフトになります。\nもう提出した希望は、「なし」にしても残ります。');
 const fEvery=field('何週間分ずつ出すか',every,600),fDay=field('期間が始まる曜日',weekday,600),fFirst=field('最初の期間が始まる日',first,600,null,'2週間分・3週間分の時に、どの週から数えるかを決めます。\n「期間が始まる曜日」と同じ曜日の日を選びます。'),fBefore=field('締め切り',before,600,null,'期間が始まる何日前までに出すかです。');
 const fAt=field('締め切りの時刻',at,600,null,'締め切りの日の、この時刻までに出します。\n15:00の2回目の通知より後の時刻から選びます。\n\n締め切りを過ぎても、シフトを確定するまでは出せます。\nその時は「遅れて提出」の印が付きます。');
 const next=el('p',{class:'root-setting-help',style:'white-space:pre-line'});
 const read=()=>({on:on.value==='on',every:every.value,weekday:Number(weekday.value),first:['2week','3week'].includes(every.value)?first.value||null:null,before:Number(before.value),at:at.value});
 const sync=()=>{const x=read();[fEvery,fDay,fFirst,fBefore,fAt].forEach(f=>f.hidden=!x.on);fDay.hidden||=x.every==='month';fFirst.hidden||=!['2week','3week'].includes(x.every);
  before.querySelectorAll('option').forEach(o=>{o.textContent='期間が始まる'+o.value+'日前'+(x.every==='month'?'':'（'+WEEKDAYS[(x.weekday-Number(o.value)%7+7)%7]+'曜日）');});
  next.textContent=x.on?submitNext(x):'';};
 const body=el('div',{class:'rough-form'},fOn,fEvery,fDay,fFirst,fBefore,fAt,next);body.addEventListener('change',sync);sync();
 roughDialog('シフトの提出',body,{width:440,saveLabel:'保存',tip:formTip('期間・曜日・締め切り')||undefined,onSave(){
  fFirst.setError('');const x=read();
  if(x.on&&x.first&&new Date(x.first+'T12:00').getDay()!==x.weekday){fFirst.setError('期間が始まる曜日（'+WEEKDAYS[x.weekday]+'曜日）の日を選んでください。');first.focus();return '入力を確認してください。';}
  setSubmit(x);draw();toast('シフトの提出を保存しました');}});
}
// Whether a change the staff make to their own シフトの初期設定 needs 管理者's OK (rough-shift-rules.js).
const patternOkText=(on=patternNeedsOk())=>on?'承認が要る':'承認が要らない';
function patternOkDialog(draw){
 const on=pick([['off','承認が要らない'],['on','承認が要る']],patternNeedsOk()?'on':'off');
 roughDialog('シフトの初期設定の承認を設定',el('div',{class:'rough-form'},field('スタッフが自分で変える時',on,600)),{width:334,saveLabel:'保存',tip:'スタッフが、自分のシフトの初期設定を変える時の決まりです。\n\n・承認が要らない：保存すると、すぐに変わります。\n・承認が要る：申請が管理者に届き、承認すると変わります。\n\n管理者が変える時は、どちらでもすぐに変わります。',onSave(){
  setPatternNeedsOk(on.value==='on');draw();toast('シフトの初期設定の承認を保存しました');}});
}
// From how many minutes off the shift 早出・残業・早退 count (rough-gap.js), one answer for the three.
function gapDialog(draw){
 const from=pick(GAP_CHOICES.map(n=>[String(n),n+'分']),String(gapFrom()));
 roughDialog('早出・残業・早退の数え方',el('div',{class:'rough-form'},field('何分から数えるか',from,600)),{width:334,saveLabel:'保存',tip:'シフトと打刻が、この分数以上ずれた時に数えます。\n\n・早出：シフトより早く出勤した時間\n・残業：シフトより遅く退勤した時間\n・早退：シフトより早く退勤した時間\n\n例：「15分」で、シフトが17:00までの時\n・17:08に退勤：数えません。\n・17:38に退勤：残業38分\n\n稼働時間は打刻のとおりで、ここを変えても変わりません。\n変えた分数は今日から使い、過ぎた日は前の分数のままです。\n割増の金額は計算しません。',onSave(){
  setGapFrom(Number(from.value));draw();toast('早出・残業・早退の数え方を保存しました');}});
}
// 給与の締め日 (rough-staff.js payClose): 毎月◯日締め, one for the business. 勤怠管理's 月度, the 月 of 集計レポート's 締め and シフトの提出's
// 1か月ごと follow it; 集計レポート's sales stay 1日〜末日 (2026-12-15 本人「売上のエクセルとかそういうのは1日から月末」).
export const payCloseText=(c=payClose())=>c?'毎月'+c+'日締め（'+(c+1)+'日〜翌月'+c+'日）':'毎月末日締め（1日〜末日）';
// The day a cutoff changed begins, while the period holding today goes on as it was.
const closeFromText=()=>payCloseFrom()?'（'+jp(payCloseFrom())+'の分から）':'';
function payCloseDialog(draw){
 const day=pick([['0','末日'],...[...Array(28)].map((_,i)=>[String(i+1),(i+1)+'日'])],String(payClose()));
 const f=field('締め日',day,600,null,'毎月この日までの勤務で、給料を締めます。\n期間は、締め日の次の日から、次の月の締め日までです。\n・10日締めの時：11日〜翌月10日\n・末日締めの時：1日〜末日\n\n締め日を変えると、'+jp(payNext(payClose())[0])+'の分から変わります。\n今日が入る期間は、今の締め日のままです。\n変えた後の最初の1回だけ、期間の長さが変わることがあります。\n過ぎた期間は変わりません。\n\n勤怠管理の「月度」、集計レポートの「締め」の「月」、シフトの提出の「1か月分」が、この期間で区切られます。\n期間は、締め日のある月で「12月度」のように呼びます。\n集計レポートの売上は、1日〜末日のままです。'+(submitOn()&&submitSetting().every==='month'?'\n\nシフトの提出：\n'+formTip('締め日'):''));
 const now=el('p',{class:'root-setting-help',style:'white-space:pre-line'});
 const sync=()=>{now.textContent=[['今日が入る期間',payPeriodOf(TODAY)],['次の期間',payNext(Number(day.value))]].map(([t,[a,b]])=>t+'：'+jp(a)+'〜'+jp(b)).join('\n');};
 day.addEventListener('change',sync);sync();
 roughDialog('給与の締め日',el('div',{class:'rough-form'},f,now),{width:440,saveLabel:'保存',onSave(){
  changeForm(()=>setPayClose(Number(day.value)));draw();toast('給与の締め日を保存しました');}});
}
// 目標人数 by weekday (rough-goals.js), as set in its window (rough-goal-dialog.js).
function goalTable(){
 const groups=goalGroups(),now=weekGoals(TODAY);
 return table(['',...WEEK_ORDER.map(w=>WEEKDAYS[w])],groups.map(([g,t])=>el('tr',{},el('td',{},el('strong',{class:'rough-strong'},clipText(t))),...WEEK_ORDER.map(w=>el('td',{text:closedWeekday(w,TODAY)?'定休日':now[g][w]?now[g][w]+'人':'—'})))),'',[0,...Array(7).fill(72)]);
}
export function staffPanel(me,permsHref){
 const panel=panelOf('staff');
 const draw=()=>{
  const people=STAFF.map(p=>el('tr',{},el('td',{},clipText(ROLE_NAMES[p.role]||'—')),el('td',{},clipText(groupById(groupIdOf(p)).name)),el('td',{class:'rough-num'},payNextOf(p).length?tipText(payText(p.pay),payAhead(p).join('\n')):clipText(payText(p.pay))),
   el('td',{},clipText(p.dept||'—')),el('td',{},el('span',{class:'rough-avatar-name'},listFace(p.name),el('strong',{class:'rough-strong'},clipText(p.name)))),
   el('td',{},actions(iconBtn('edit',p.name+'を編集',()=>personDialog(p,draw,me)),iconBtn('trash',p.name+'を削除',()=>removePerson(p,draw,me),'rough-icon-delete')))));
  const teams=Object.keys(TEAMS).map(t=>el('tr',{},el('td',{text:TEAMS[t].length+'人'}),el('td',{},el('strong',{class:'rough-strong'},clipText(t))),el('td',{},clipText(TEAMS[t].join('・'))),
   el('td',{},actions(iconBtn('edit',t+'を編集',()=>teamDialog(t,draw)),iconBtn('trash',t+'を削除',()=>removeTeam(t,draw),'rough-icon-delete')))));
  panel.replaceChildren(...pageHead('スタッフとチーム',soloStaff()?'役割・部署・給与を登録します。\n勤怠管理・経費・集計レポートの人件費などに使います。':'次の内容を登録します。\n・スタッフの分類（現場・事務など）\n・一人ひとりの役割・部署・給与\n・一緒に現場へ出るチーム\n\n次の所で使います。\n・勤怠管理\n・予約一覧の割り当て\n・社内チャット\n・経費\n・集計レポートの人件費'),
   ...(soloStaff()?[]:[subHead('分類',addBtn('分類を追加',e=>shiftGroupDialog(null,draw,e.currentTarget)),true),
    table(['色','スタッフ','勤怠管理のシフト','名前',''],groups().map(g=>el('tr',{},el('td',{},groupDot(g)),el('td',{text:groupPeople(g.id).length+'人'}),el('td',{text:g.shift===false?'追加しない':'追加する'}),el('td',{},el('strong',{class:'rough-strong'},clipText(g.name))),
     el('td',{},actions(iconBtn('edit',g.name+'を編集',e=>shiftGroupDialog(g,draw,e.currentTarget)),g===siteGroup()?null:iconBtn('trash',g.name+'を削除',()=>removeShiftGroup(g,draw),'rough-icon-delete'))))),'',[56,88,136,0,72]),
    note('スタッフを、仕事の種類で分けます。勤怠管理の表と目標人数が、この分類ごとに分かれます。だれがどの分類かは、下の「スタッフ」の鉛筆で選びます。')]),
   subHead('スタッフ',addBtn('スタッフを追加',()=>personDialog(null,draw,me)),true),
   table(['役割','分類','給与','部署','名前',''],people,'スタッフは未登録です。',[104,80,104,88,0,72]),
   el('p',{class:'root-setting-help'},'役割ごとに使える機能は ',el('a',{href:permsHref,text:'利用者と権限'}),' で決めます。ログインの招待とパスワードは、本番のサーバーで作ります。'),
   el('div',{class:'rough-sub-inline'},el('span',{class:'root-setting-help',text:'年金（super）の上乗せ：'+payExtra()+'%'+payExtraNext().map(x=>'・'+jp(x.from)+'から'+x.rate+'%').join('')+'（集計レポートの人件費に、給与と一緒に数えます）'}),iconBtn('edit','年金（super）の割合を編集',()=>extraDialog(draw))),
   soloStaff()?note('1人の事業所なので、チームはありません。'):subHead('チーム',addBtn('チームを追加',()=>teamDialog(null,draw)),true),
   soloStaff()?'':table(['人数','チーム','メンバー',''],teams,'チームは未登録です。',[56,112,0,72]));
 };
 draw();return panel;
}
// 勤怠管理 (2026-12-13 本人「設定のセクションからその根本の部分で」): the rules of the business for the 勤怠管理 page, apart from
// the people (スタッフとチーム). A person's own shift is set from the gear on the 勤怠管理 table (シフトの初期設定).
export function attendancePanel(staffHref){
 const panel=panelOf('attendance');
 const line=(label,text,edit)=>el('div',{class:'rough-sub-inline'},el('span',{class:'root-setting-help',text:label+'：'+text}),edit);
 // The people who hand in no shifts, by name.
 const quiet=()=>STAFF.filter(p=>inShift(p.id)&&!submits(p.id)).map(p=>p.name);
 const draw=()=>{
  panel.replaceChildren(...pageHead('勤怠管理','勤怠管理の画面の、事業所全体の決まりです。\n\n一人ひとりのシフトの形（曜日・時間・毎月休む日）は、別です。\n勤怠管理の表の右の「操作」の「…」から決めます。'),
   subHead('給与の締め日'),line('締め日',payCloseText()+closeFromText(),iconBtn('edit','給与の締め日を編集',()=>payCloseDialog(draw))),
   note('給料を締める日です。勤怠管理で、この期間ごとの出勤日数と稼働時間を見ます。'),
   subHead('早出・残業・早退'),line('何分から数えるか',gapFrom()+'分',iconBtn('edit','早出・残業・早退の数え方を編集',()=>gapDialog(draw))),
   note('シフトの時刻と打刻が、この分数以上ずれた日に数えます。勤怠管理の「出退勤」に、時間だけが出ます。'),
   ...(soloStaff()?[note('1人の事業所なので、シフトの提出・シフトの初期設定の承認・目標人数はありません。')]:[
    subHead('シフトの提出'),line('シフトの提出',submitText(submitSetting())+fromText(),iconBtn('edit','シフトの提出を編集',()=>submitDialog(draw))),
    note('スタッフが期間ごとに、働ける日と時間を出す仕組みです。ふだんの休みは、ここで出した休み希望と、事業所の定休日で決まります。'+(submitSetting().on?'提出しない人は、勤怠管理の表の「操作」の「…」の「シフトの初期設定」で、一人ずつ外せます'+(quiet().length?'（今は'+quiet().join('・')+'）':'')+'。':'')),
    subHead('シフトの初期設定'),line('スタッフが自分で変える時',patternOkText(),iconBtn('edit','シフトの初期設定の承認を設定',()=>patternOkDialog(draw))),
    note('毎週の曜日や時間（シフトの初期設定）を、スタッフが自分で変える時に、管理者の承認が要るかどうかです。'),
    subHead('目標人数'),line('お知らせ通知',beforeText(goalState().before),iconBtn('edit','目標人数を設定',()=>goalWeekDialog(draw))),goalTable(),
    note('1日に何人の出勤が必要かを、曜日ごとに決めます。勤怠管理の表の一番下に、日ごとの「目標」「出勤」と、多い人数・足りない人数が出ます。1日だけ変える時は、表の一番下の「…」を押します。'),
    el('p',{class:'root-setting-help'},'「現場」「事務」などの分類の追加と、名前・色の変更は ',el('a',{href:staffHref,text:'スタッフとチーム'}),' で行います。')]),
   subHead('勤務の内訳',addBtn('勤務の内訳を追加',()=>addTimeKind(draw)),true),
   table(['給与','名前',''],PART_KINDS.map(k=>el('tr',{},el('td',{text:k[0]===UNPAID_KIND?'払わない':'払う'}),el('td',{},el('strong',{class:'rough-strong'},clipText(k[1]))),
    el('td',{},k[0]===UNPAID_KIND?actions(null,null):actions(iconBtn('edit',k[1]+'を編集',()=>timeKindDialog(k,draw)),iconBtn('trash',k[1]+'を削除',()=>removeTimeKind(k,draw),'rough-icon-delete'))))),'勤務の内訳は未登録です。',[96,0,72]),
   note('勤務の中の時間（移動・休憩など）を分ける種類です。ダッシュボードのタイマーと、勤怠管理の勤務の記録で選びます。どれにも入らない時間は「勤務」、予約のタイマーの時間は「作業」です。休憩は払わない時間で、変えられません。足せるのは'+ADDED_KINDS_MAX+'つまでです。'));
 };
 draw();return panel;
}

// 備品の目標数 (2026-12-24 本人), made as 目標人数 is: the table shows it, one window sets every line.
const GOAL_AT=[['office','事務所'],['car','車両1台']];
function supplyGoalDialog(draw){
 const rows=goalNames().map(n=>[n,GOAL_AT.map(([k,t])=>countBox(supplies.goals[n]?.[k]??'',n+'の'+t,{unit:'',max:9999}))]);
 const line=(head,cells,cls)=>el('div',{class:'rough-goal-line '+cls},el('span',{class:'rough-goal-day'},head),cells);
 roughDialog('備品の目標数を設定',el('div',{class:'rough-form rough-goal-form rough-sup-goals',style:'--goal-cols:'+GOAL_AT.length},
  line('',GOAL_AT.map(([,t])=>el('span',{class:'rough-goal-head',text:t})),'is-head'),rows.map(([n,boxes])=>line(clipText(n),boxes.map(b=>b.node),'is-week'))),
  {width:480,saveLabel:'保存',tip:'いつも置いておきたい数を、消耗品ごとに決めます。\nストック数がこれより少なくなると、「不足」と出ます。\n\n・事務所：事務所に置く数です。\n・車両1台：備品を登録した車両に、同じ数を使います。\n\n空けた所は、目標なしになります。\n「備品を編集」で個別に決めた数は、ここを変えても残ります。',onSave(){
   setGoals(Object.fromEntries(rows.map(([n,boxes])=>[n,Object.fromEntries(GOAL_AT.map(([k],i)=>[k,Number(boxes[i].value)||null]))])));draw();toast('備品の目標数を保存しました');}});
}
export function suppliesPanel(listHref){
 const panel=panelOf('supplies');
 const draw=()=>{const names=goalNames();
  panel.replaceChildren(...pageHead('備品の目標数','いつも置いておきたい消耗品の数を、事務所と車両1台で決めます。'),
   subHead('目標数',names.length?iconBtn('edit','備品の目標数を設定',()=>supplyGoalDialog(draw)):null,true),
   table(['項目名',...GOAL_AT.map(([,t])=>t)],names.map(n=>el('tr',{},el('td',{},el('strong',{class:'rough-strong'},clipText(n))),...GOAL_AT.map(([k])=>el('td',{text:supplies.goals[n]?.[k]??'—'})))),'消耗品は未登録です。',[0,120,120]),
   note('ストック数がこの数より少なくなると、備品の画面に「不足」と出て、管理者の通知（ベル）とダッシュボードでも知らせます。1つの保管場所だけ変える時は、備品の画面の「備品を編集」で個別に決めます。'),
   el('p',{class:'root-setting-help'},'項目名の追加と、数の確認は ',el('a',{href:listHref,text:'備品'}),' で行います。'));};
 draw();return panel;
}

// 経費の種類と承認先 --------------------------------------------------------------------------------
function wordDialog(title,label,list,item,draw,placeholder){
 const box=text(item||'',{maxlength:'30',placeholder}),f=field(label,box,600);
 roughDialog(title,el('div',{class:'rough-form'},f),{width:440,saveLabel:item?'保存':'追加',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError(label+'を入れてください。');box.focus();return '入力を確認してください。';}
  if(list.some(x=>x!==item&&x===v)){f.setError('同じ'+label+'があります。');box.focus();return '入力を確認してください。';}
  if(item)list[list.indexOf(item)]=v;else list.push(v);keepWork();draw();toast(item?label+'を保存しました':label+'を追加しました');}});
}
function wordRows(list,label,draw,placeholder,canDelete=()=>true){
 const move=(x,d)=>{const i=list.indexOf(x),j=i+d;if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];keepWork();draw();};
 return list.map((x,i)=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(x,-1),'',i===0),iconBtn('arrow-down','下へ',()=>move(x,1),'',i===list.length-1))),el('td',{},clipText(x)),
  el('td',{},actions(iconBtn('edit',x+'を編集',()=>wordDialog(label+'を編集',label,list,x,draw,placeholder)),
   canDelete()?iconBtn('trash',x+'を削除',async()=>{if(!await askDelete(x,'登録済みの経費の'+label+'は、そのまま残ります。',null,label))return;list.splice(list.indexOf(x),1);keepWork();draw();toast(label+'を削除しました');},'rough-icon-delete'):null))));
}
// A kind and the 勘定科目 its expenses start with. Renaming a kind keeps its code; expenses already entered keep
// the kind and code they were saved with.
function kindDialog(item,draw){
 const box=text(item||'',{maxlength:'30',placeholder:'例：保険料'}),code=pick([['','なし'],...work.codes.map(c=>[c.code,codeLabel(c.code)])],item?codeFor(item):'');
 const f=field('種類',box,600),fCode=field('自動で入る勘定科目',code,600,null,'この種類の経費を入れる時に、この勘定科目が自動で入ります。\n経費を入れる人が、その経費だけ変えられます。');
 roughDialog(item?'種類を編集':'種類を追加',el('div',{class:'rough-form'},f,fCode),{width:440,saveLabel:item?'保存':'追加',onSave(){
  f.setError('');const v=box.value.trim();
  if(!v){f.setError('種類を入れてください。');box.focus();return '入力を確認してください。';}
  if(work.kinds.some(x=>x!==item&&x===v)){f.setError('同じ種類があります。');box.focus();return '入力を確認してください。';}
  if(item){work.kinds[work.kinds.indexOf(item)]=v;delete work.kindCodes[item];work.carKinds=work.carKinds.map(x=>x===item?v:x);if(takesAd(item)&&!takesAd(v))work.adKinds.push(v);}else work.kinds.push(v);
  if(code.value)work.kindCodes[v]=code.value;else delete work.kindCodes[v];
  keepWork();draw();toast(item?'種類を保存しました':'種類を追加しました');}});
}
function codeDialog(c,draw){
 const num=text(c?.code,{maxlength:'12',placeholder:'例：449'}),name=text(c?.name,{maxlength:'60',placeholder:'例：車両費（Motor Vehicle Expenses）'});
 const fNum=field('番号',num,600,null,'会計ソフト（Xero・MYOB）の勘定科目の番号を、そのまま入れます。\n経費のCSVに、この番号が出ます。'),fName=field('名前',name,600);
 roughDialog(c?'勘定科目を編集':'勘定科目を追加',el('div',{class:'rough-form'},fNum,fName),{width:440,saveLabel:c?'保存':'追加',onSave(){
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
 const kindRows=()=>work.kinds.map((x,i)=>el('tr',{},el('td',{},actions(iconBtn('arrow-up','上へ',()=>move(work.kinds,x,-1),'',i===0),iconBtn('arrow-down','下へ',()=>move(work.kinds,x,1),'',i===work.kinds.length-1))),el('td',{},clipText(x)),el('td',{},clipText(codeLabel(codeFor(x))||'—')),
  el('td',{},actions(iconBtn('edit',x+'を編集',()=>kindDialog(x,draw)),
   iconBtn('trash',x+'を削除',async()=>{if(!await askDelete(x,'登録済みの経費の種類は、そのまま残ります。',null,'経費の種類'))return;work.kinds.splice(work.kinds.indexOf(x),1);delete work.kindCodes[x];work.carKinds=work.carKinds.filter(k=>k!==x);keepWork();draw();toast('種類を削除しました');},'rough-icon-delete')))));
 const codeRows=()=>work.codes.map(c=>el('tr',{},el('td',{text:c.code}),el('td',{},clipText(c.name)),
  el('td',{},actions(iconBtn('edit',c.code+'を編集',()=>codeDialog(c,draw)),
   iconBtn('trash',c.code+'を削除',async()=>{if(!await askDelete(c.code+' '+c.name,'登録済みの経費の勘定科目は、そのまま残ります。この勘定科目が自動で入る種類は「なし」になります。',null,'勘定科目'))return;
    work.codes.splice(work.codes.indexOf(c),1);for(const k of Object.keys(work.kindCodes))if(work.kindCodes[k]===c.code)delete work.kindCodes[k];keepWork();draw();toast('勘定科目を削除しました');},'rough-icon-delete')))));
 const draw=()=>panel.replaceChildren(...pageHead('経費の種類と承認先','経費を入れる時に選ぶ、種類と勘定科目を決めます。\n申請を確かめる承認先も、ここで決めます。'),
  subHead('種類',addBtn('種類を追加',()=>kindDialog(null,draw))),
  table(['並び','種類','自動で入る勘定科目',''],kindRows(),'種類は未登録です。',[68,0,312,68]),
  note('並びの順に、経費の「新規追加」の「種類」に出ます。ここにない種類は、入れる人が「自分で入力」で書けます。'+(work.kinds.some(takesAd)?'「'+work.kinds.filter(takesAd).join('」「')+'」は、広告媒体の広告費に数えます。':'')),
  subHead('勘定科目',addBtn('勘定科目を追加',()=>codeDialog(null,draw))),
  table(['番号','名前',''],codeRows(),'勘定科目は未登録です。',[96,0,68]),
  note('会計ソフト（Xero・MYOB）で使っている勘定科目を入れます。経費の画面のCSVに番号が出て、会計ソフトへそのまま渡せます。見本の番号は例です。'),
  soloStaff()?note('1人の事業所なので、承認先はありません（入れた経費がそのまま記録になります）。'):subHead('承認先',addBtn('承認先を追加',()=>wordDialog('承認先を追加','承認先',work.routes,null,draw,'例：現場責任者'))),
  soloStaff()?'':table(['並び','承認先',''],wordRows(work.routes,'承認先',draw,'例：現場責任者',()=>work.routes.length>1),'承認先は未登録です。',[68,0,68]),
  soloStaff()?'':note('本人の立替えの申請に、一番上の承認先が自動で入ります。変える時は、経費の明細の「編集」で選びます。確かめるのは管理者権限以上のスタッフです。承認先は最低1つ必要です。'));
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
 roughDialog(g?'グループを編集':'グループを追加',el('div',{class:'rough-form'},fName,fAbout,fWho),{width:440,saveLabel:g?'保存':'追加',onSave(){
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
   el('td',{},actions(iconBtn('edit',g.label+'を編集',()=>groupDialog(g,draw)),g.fixed?null:iconBtn('trash',g.label+'を削除',async()=>{if(!await askDelete(g.label,'このグループのメッセージも見られなくなります。',null,'グループ'))return;work.groups.splice(work.groups.indexOf(g),1);keepWork();draw();toast('グループを削除しました');},'rough-icon-delete')))));
  panel.replaceChildren(...pageHead('社内チャットのグループ','社内チャットのグループと、その概要・メンバーを決めます。\n1対1のチャットは、スタッフごとに自動でできます。',soloStaff()?null:addBtn('グループを追加',()=>groupDialog(null,draw))),
   soloStaff()?note('1人の事業所なので、社内チャットは「マイチャット」（自分用のメモとタスク）だけです。'):table(['メンバー','グループ','概要',''],rows,'グループは未登録です。',[72,150,0,72]),
   soloStaff()?'':note('メンバーでない人には、そのグループは出ません。「全体のお知らせ」は全員が入り、削除できません。'));
 };
 draw();return panel;
}

// 媒体とリンク -------------------------------------------------------------------------------------
// m: an entry to rename (its tag and its link stay); none: a new one.
function mediumDialog(m,draw){
 const name=text(m?.name||'',{maxlength:'40',placeholder:'例：Instagram広告'}),f=field('媒体の名前',name,600,null,m?'名前だけが変わります。\n\nリンクとQRコードは、今のまま使えます。\nこれまでの予約と広告費も、新しい名前で出ます。':'媒体の名前を入れると、その媒体だけのリンクができます。\nそのリンクを、媒体のバナーや広告の飛び先にします。\n\nどの媒体から来た予約かが分かります。');
 roughDialog(m?'媒体を編集':'媒体を追加',el('div',{class:'rough-form'},f),{width:440,saveLabel:m?'保存':'追加',onSave(){
  f.setError('');const v=name.value.trim();
  if(!v){f.setError('媒体の名前を入れてください。');name.focus();return '入力を確認してください。';}
  const no=isSourceWord(v)?'この名前は使えません。':media().some(x=>x!==m&&x.name.toLowerCase()===v.toLowerCase())?'同じ名前の媒体があります。':m&&goneMedium(v)?'削除した媒体と同じ名前です。別の名前を入れてください。':'';
  if(no){f.setError(no);name.focus();return '入力を確認してください。';}
  if(m){renameMedium(m,v);draw();toast('媒体を保存しました');return;}
  const made=addMedium(v);draw();copyLink(made);}});
}
export function adsPanel(adsHref){
 const panel=panelOf('ads');
 const draw=()=>panel.replaceChildren(...pageHead('媒体とリンク','予約フォームへのリンクを置く媒体を登録します。\n広告・チラシ・Googleマップなどです。\n\n媒体ごとに別のリンクができます。\nどの媒体から来た予約かが分かります。\n広告媒体の画面で、媒体ごとの予約と広告費を数えます。\nリンクから来なかった予約は、予約フォームの「何で知りましたか？」の答えで分けます。\n\n予約フォームの元のリンク：'+FORM_URL+'（見本）',addBtn('媒体を追加',()=>mediumDialog(null,draw))),
  table(['媒体','リンクの目印','',MORE_HEAD],media().map(m=>el('tr',{},el('td',{},el('strong',{class:'rough-strong'},clipText(m.name))),el('td',{},el('code',{},clipText('?via='+m.key))),
   el('td',{},actions(iconBtn('copy',m.name+'のリンクをコピー',()=>copyLink(m)),iconBtn('qrcode',m.name+'のQRコード',()=>qrDialog(m)))),moreCell(m.name,[{text:'編集',fn:()=>mediumDialog(m,draw)},{text:'削除',fn:async()=>{if(!await askDelete(m.name,['これまでの予約と広告費は、広告媒体の画面にそのまま残ります。','この媒体のバナーは、すべて停止中になります。'],null,'媒体'))return;removeMedium(m);draw();toast('媒体を削除しました');}}]))),'媒体は未登録です。',[0,160,88,56]),
  el('p',{class:'root-setting-help'},el('a',{href:adsHref,text:'広告媒体を表示'})));
 draw();return panel;
}

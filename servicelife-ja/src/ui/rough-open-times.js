// 空いている日時を探す: opened from the date of 他の日時を提案 and 日時を変更, it gives one date and time back to that window.
// Housecall Pro's Find a time (https://help.housecallpro.com/en/articles/6758788-scheduling-jobs-and-estimates ) is the model: what to
// look for and the suggestions at the left, the day they fall on at the right, and nothing kept until the first window is saved.
// Whether a time is open is 割り当て's, 満了's and the days off's own answer (rough-free-times.js); the drives are 日時選択's.
import {el} from './elements.js';
import {roughDialog,field,clipText} from './rough-settings-view.js';
import {sw} from './rough-switch.js';
import {STAFF,TEAMS,soloStaff,ymd} from './rough-staff.js';
import {openTimes,firstDay,dayWord} from './rough-free-times.js';
import {dayRoute,isLast,NOW_AT} from './rough-bookings-view.js';

const add=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return ymd(d);};
const TIP='お客様の希望の日時に行けない時に、行ける日時をまとめて見るための画面です。\n\n①「期間」「時間帯」「スタッフ」で、探す範囲を決めます。\n②左の一覧で、日時を選びます。\n③右で、その日の予約を確かめます。\n④「選択」を押します。\n\n選んだ日時が、前の画面の「日付」「時刻」に入ります。まだ確定はしません。お客様にもメールは届きません。\n\n・出る日時：お休みの日・満了・営業時間の外を除いて、行ける人と車両がある日時です。\n・出る数：1日に、午前と午後で1つずつです。\n・スタッフ：選ぶと、その人が行ける日時と、その人の予約だけになります。右に、その人が回る順と移動の時間が出ます。割り当ては変わりません。\n・移動：その日の1つ前の予約の場所からかかる時間です。一番短い日時が、一覧の一番上に出ます。';
// b: the booking; chosen(date, time) is told what was picked. before: an added date the time has to come ahead of.
export function findTime(b,chosen,{before='',who=b.staff||''}={}){
 const today=ymd(new Date(NOW_AT)),monday=add(today,-((new Date(today+'T12:00').getDay()+6)%7)),soon=firstDay();
 const RANGES=[['2w','今後2週間',soon,add(soon,13)],['w0','今週',soon,add(monday,6)],['w1','来週',add(monday,7),add(monday,13)],['w2','再来週',add(monday,14),add(monday,20)],['4w','今後4週間',soon,add(soon,27)]].filter(r=>r[2]<=r[3]);
 const pick=(name,list,v='')=>{const x=el('select',{'aria-label':name},list.map(([k,t])=>el('option',{value:k},t)));x.value=v;return x;};
 const range=pick('期間',RANGES,'2w'),part=sw(pick('時間帯',[['','終日'],['am','午前'],['pm','午後']])),staff=pick('スタッフ',[['','指定なし'],...STAFF.map(p=>[p.name,p.name]),...Object.keys(TEAMS).map(t=>[t,t])],who);
 const list=el('div',{class:'rough-ot-list',role:'radiogroup','aria-label':'空いている日時'}),day=el('div',{class:'rough-ot-day'}),count=el('h3',{});let now=null;
 const show=x=>{now=x;day.replaceChildren(...(x?[el('h3',{},clipText(dayWord(x.at.slice(0,10))+(staff.value?'　'+staff.value:'')+'の予約')),dayRoute(b.no,x.at,staff.value),(staff.value||soloStaff())&&isLast(b.no,x.at,staff.value)?el('p',{class:'rough-ot-end',text:'次の予約なし'}):null].filter(Boolean):[]));};
 const toFirst=()=>{const row=list.querySelector('input:checked')?.closest('label');list.scrollTop=row?Math.max(0,[...list.children].indexOf(row)-3)*44:0;};
 const draw=()=>{
  const [,,from,to]=RANGES.find(r=>r[0]===range.value),rows=openTimes(b.no,{from,to,part:part.value,who:staff.value,before});
  // Chosen at first: the shortest drive (the earliest of those equal), or the earliest time.
  const least=Math.min(...rows.map(x=>x.drive??Infinity)),first=rows.find(x=>x.drive===least)||rows[0]||null;
  count.textContent=rows.length?'空いている日時 '+rows.length+'件':'空いている日時なし';
  list.replaceChildren(...rows.map(x=>{const r=el('input',{type:'radio',name:'rough-ot-'+b.no,value:x.at,checked:x===first});r.addEventListener('change',()=>show(x));
   return el('label',{class:'rough-ot-row'},r,el('strong',{text:x.text}),x.near?el('span',{class:'rough-bk-neartag',text:'移動が一番短い'}):null,el('span',{class:'rough-ot-drive',text:x.drive==null?'前の予約なし':'移動 '+x.drive+'分'}));}));
  show(first);toFirst();
 };
 for(const x of [range,part,staff])x.addEventListener('change',draw);draw();
 roughDialog('空いている日時を探す',el('div',{class:'rough-ot'},
  el('div',{class:'rough-ot-pick'},el('div',{class:'root-setting-row'},field('期間',range,180),soloStaff()?null:field('スタッフ',staff,180)),field('時間帯',part,292),count,list),day),
  {width:1100,saveLabel:'選択',tip:TIP,quietOnTop:true,onSave(){if(!now)return '空いている日時がありません。期間・時間帯・スタッフを変えてください。';chosen(now.at.slice(0,10),now.at.slice(11,16));}});
 toFirst();
}

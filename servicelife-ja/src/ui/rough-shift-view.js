import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText} from './rough-settings-view.js';
import {sampleBookings,teamOf,NOW} from './rough-bookings-view.js';
import {solo} from './rough-tasks.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). In production 予約一覧 offers only the people
// working at the booked time. Sample rows only, kept in this browser tab.
const STORE='sukimakun-preview-shifts';
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const head=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
const time=s=>s.replace(/^0/,'');
const S=(from,to)=>({from,to});
// The usual week, Sunday first (getDay order). null = 休み.
const USUAL={
 'Alex Morgan':[null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),null],
 'Priya Nair':[null,S('09:00','18:00'),S('09:00','18:00'),null,S('09:00','18:00'),S('09:00','18:00'),S('09:00','18:00')],
 'Marcus Bell':[null,null,S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30')],
};
// A day off asked for after the bookings were assigned, so the screen shows what that looks like.
const DAYS={'Marcus Bell|2026-12-11':{off:true}};
const fresh=()=>({usual:structuredClone(USUAL),days:structuredClone(DAYS)});
let state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}};
// A one-person business shows only that person (the signed-in one, else the first).
let me='';
const people=()=>{const all=Object.keys(state.usual);return solo()?[all.includes(me)?me:all[0]]:all;};
// The shift of one person on one day: the day's own change, else the usual week.
const shiftOf=(who,date)=>{const own=state.days[who+'|'+date];if(own)return own.off?null:own;return state.usual[who][new Date(date+'T12:00').getDay()];};
const hoursOf=s=>{if(!s)return 0;const [a,b]=[s.from,s.to].map(t=>{const [h,m]=t.split(':').map(Number);return h*60+m;});return Math.max(0,b-a)/60;};
const hoursText=h=>(Math.round(h*10)/10)+'時間';
// The person's bookings that day (alone or in a team).
const bookingsOf=(who,date)=>sampleBookings().filter(b=>b.status!=='cancelled'&&b.at&&b.at.slice(0,10)===date&&b.staff&&(b.staff===who||(teamOf(b.staff)||[]).includes(who))).sort((a,b)=>a.at.localeCompare(b.at));
const mondayOf=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=v;return x;};
const choice=(options,value)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return s;};

function dayDialog(who,date,redraw){
 const now=shiftOf(who,date),usual=state.usual[who][new Date(date+'T12:00').getDay()];
 const work=choice([['on','出勤'],['off','休み']],now?'on':'off');
 const from=timeInput(now?.from||usual?.from||'09:00'),to=timeInput(now?.to||usual?.to||'18:00');
 const fFrom=field('開始',from,140),fTo=field('終了',to,140),times=el('div',{class:'root-setting-row'},fFrom,fTo);
 const list=bookingsOf(who,date),warn=el('p',{class:'rough-shift-alert',role:'alert'});
 const sync=()=>{times.hidden=work.value==='off';warn.hidden=!(work.value==='off'&&list.length);warn.textContent='！ この日は予約が'+list.length+'件あります。予約一覧で割り当てを変えてください。';};
 work.addEventListener('change',sync);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who}),'　'+dayText(date)),field('出勤',work,140),times,warn,
  el('div',{class:'rough-shift-day'},el('h4',{text:'この日の予約'}),list.length?el('ul',{},list.map(b=>el('li',{},el('span',{class:'rough-shift-at',text:time(b.at.slice(11,16))}),clipText(b.name+'　'+b.service)))):el('p',{text:'この日の予約はありません。'})));
 sync();
 roughDialog('シフトを編集',body,{width:480,saveLabel:'シフトを保存',tip:'この日だけのシフトです。いつもの勤務は、名前の横の鉛筆から変えます。\n予約一覧で割り当てる時は、この時間に出勤している人だけを選べます。',onSave(){
  fTo.setError('');
  if(work.value==='on'&&!(from.value&&to.value&&to.value>from.value)){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  const next=work.value==='off'?{off:true}:{from:from.value,to:to.value},same=JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  if(same)delete state.days[who+'|'+date];else state.days[who+'|'+date]=next;
  keep();redraw();toast(who+'：'+dayText(date)+'のシフトを保存しました');}});
}
function usualDialog(who,redraw){
 const rows=[1,2,3,4,5,6,0].map(i=>{const s=state.usual[who][i],box=el('input',{type:'checkbox'});box.checked=!!s;
  const from=timeInput(s?.from||'09:00'),to=timeInput(s?.to||'18:00'),sync=()=>{from.disabled=to.disabled=!box.checked;};box.addEventListener('change',sync);sync();
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),from,el('span',{text:'〜'}),to)};});
 roughDialog('いつもの勤務を編集',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who})),...rows.map(r=>r.node)),{width:480,saveLabel:'いつもの勤務を保存',tip:'毎週くり返す勤務です。チェックを外した曜日は休みになります。\n1日だけ変える時は、表のその日を押します（その日の変更が優先されます）。',onSave(){
  const bad=rows.find(r=>r.box.checked&&!(r.from.value&&r.to.value&&r.to.value>r.from.value));
  if(bad){bad.to.focus();return WEEK[bad.i]+'曜日の終了は、開始より後にしてください。';}
  rows.forEach(r=>{state.usual[who][r.i]=r.box.checked?{from:r.from.value,to:r.to.value}:null;});
  keep();redraw();toast(who+'：いつもの勤務を保存しました');}});
}

export function roughShiftView(name=''){
 me=name;
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 let monday=mondayOf(NOW);
 const label=el('strong',{class:'rough-shift-range'}),grid=el('div',{class:'table-scroll'});
 const move=n=>{if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);paint();};
 const bar=el('div',{class:'rough-shift-bar'},button('‹ 前の週',()=>move(-1),{class:'rough-side'}),button('今週',()=>move(0),{class:'rough-side'}),button('次の週 ›',()=>move(1),{class:'rough-side'}),label);
 function paint(){
  const days=[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);}),today=ymd(new Date(NOW));
  label.textContent=dayText(days[0])+' 〜 '+dayText(days[6]);
  const cell=(who,date)=>{const s=shiftOf(who,date),busy=bookingsOf(who,date).length,changed=!!state.days[who+'|'+date];
   const text=s?time(s.from)+'–'+time(s.to):busy?'！ 予約あり':'休み';
   return el('td',{class:date===today?'is-today':''},button(text,()=>dayDialog(who,date,paint),{class:'rough-shift-cell'+(s?'':busy?' is-alert':' is-off')+(changed?' is-changed':''),'aria-label':who+' '+dayText(date)+'：'+(s?text:busy?'休み（予約あり）':'休み')}));};
  grid.replaceChildren(el('table',{class:'booking-table rough-shift-table'},
   el('thead',{},el('tr',{},el('th',{scope:'col',text:'スタッフ'}),...days.map(d=>el('th',{scope:'col',class:d===today?'is-today':'',text:head(d)})),el('th',{scope:'col',class:'is-num',text:'週の合計'}))),
   el('tbody',{},people().map(who=>el('tr',{},el('th',{scope:'row'},el('div',{class:'rough-shift-name'},clipText(who),button(icon('edit'),()=>usualDialog(who,paint),{class:'rough-icon-button','aria-label':who+'のいつもの勤務を編集',title:'いつもの勤務を編集'}))),
     ...days.map(d=>cell(who,d)),el('td',{class:'is-num',text:hoursText(days.reduce((n,d)=>n+hoursOf(shiftOf(who,d)),0))})))),
   solo()?'':el('tfoot',{},el('tr',{},el('th',{scope:'row',text:'出勤の人数'}),...days.map(d=>el('td',{class:d===today?'is-today':'',text:people().filter(w=>shiftOf(w,d)).length+'人'})),el('td',{})))));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：勤怠'})),bar,grid);
 paint();
 const onVendor=()=>paint();addEventListener('vendor-settings',onVendor);
 return {title:'勤怠',titleIcon:'calendar-alt',node,mount(){},dispose(){removeEventListener('vendor-settings',onVendor);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

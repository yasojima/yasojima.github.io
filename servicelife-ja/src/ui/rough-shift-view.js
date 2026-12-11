import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText} from './rough-settings-view.js';
import {sampleBookings,teamOf,NOW,heldTimes} from './rough-bookings-view.js';
import {shiftState,keepShifts,people,staffInfo,shiftOf,punchOf,ymd,fixPunch,formerStaff,KEEP_YEARS,nameOf,dayKey,usualWeek} from './rough-staff.js';

// Rough of 勤怠: who works which day and from when to when. Each person has a usual week;
// a single day can be changed (休み・時間を変える). 予約一覧 offers only the people working at
// the booked time (rough-staff.js). 管理者権限以上 edits everyone; other staff see only their own row.
const WEEK='日月火水木金土';
const dayText=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const head=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};
const time=s=>s.replace(/^0/,'');
const hoursOf=s=>{if(!s)return 0;const [a,b]=[s.from,s.to].map(t=>{const [h,m]=t.split(':').map(Number);return h*60+m;});return Math.max(0,b-a)/60;};
const hoursText=h=>(Math.round(h*10)/10)+'時間';
// The person's times on bookings that day (alone or in a team): the booked date, an added date and a 下見 still to come.
const bookingsOf=(who,date)=>sampleBookings().flatMap(b=>heldTimes(b).filter(h=>h.who&&ymd(new Date(h.from))===date&&(teamOf(h.who)||[h.who]).includes(who))
 .map(h=>({b,from:h.from,kind:b.survey&&!b.survey.done&&+new Date(b.survey.at)===h.from?'（下見）':b.at&&+new Date(b.at)===h.from?'':'（追加）'}))).sort((x,y)=>x.from-y.from);
const hm=t=>{const d=new Date(t);return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
const mondayOf=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const timeInput=v=>{const x=el('input',{type:'time',step:'300'});x.value=v;return x;};
const choice=(options,value)=>{const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return s;};
const usualOf=(who,date)=>usualWeek(who)[new Date(date+'T12:00').getDay()]||null;

function dayDialog(who,date,redraw){
 const now=shiftOf(who,date),usual=usualOf(who,date);
 const work=choice([['on','出勤'],['off','休み']],now?'on':'off');
 const from=timeInput(now?.from||usual?.from||'09:00'),to=timeInput(now?.to||usual?.to||'18:00');
 const fFrom=field('開始',from,140),fTo=field('終了',to,140),times=el('div',{class:'root-setting-row'},fFrom,fTo);
 const list=bookingsOf(who,date),warn=el('p',{class:'rough-shift-alert',role:'alert'});
 const sync=()=>{times.hidden=work.value==='off';warn.hidden=!(work.value==='off'&&list.length);warn.textContent='！ この日は予約が'+new Set(list.map(x=>x.b)).size+'件あります。予約一覧で割り当てを変えてください。';};
 work.addEventListener('change',sync);
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who}),'　'+dayText(date)),field('出勤',work,140),times,warn,
  el('div',{class:'rough-shift-day'},el('h4',{text:'この日の予約'}),list.length?el('ul',{},list.map(({b,from,kind})=>el('li',{},el('span',{class:'rough-shift-at',text:hm(from)}),clipText(b.name+'　'+b.service+kind)))):el('p',{text:'この日の予約はありません。'})));
 sync();
 roughDialog('シフトを編集',body,{width:480,saveLabel:'シフトを保存',tip:'この日だけのシフトです。\nいつもの勤務は、名前の横の鉛筆から変えます。\n予約一覧で割り当てる時は、この時間に出勤している人だけを選べます。',onSave(){
  fTo.setError('');
  if(work.value==='on'&&!(from.value&&to.value&&to.value>from.value)){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  const next=work.value==='off'?{off:true}:{from:from.value,to:to.value},same=JSON.stringify(next.off?null:next)===JSON.stringify(usual);
  if(same)delete shiftState.days[dayKey(who,date)];else shiftState.days[dayKey(who,date)]=next;
  keepShifts();redraw();toast(who+'：'+dayText(date)+'のシフトを保存しました');}});
}
function usualDialog(who,redraw){
 const rows=[1,2,3,4,5,6,0].map(i=>{const s=usualWeek(who)[i],box=el('input',{type:'checkbox'});box.checked=!!s;
  const from=timeInput(s?.from||'09:00'),to=timeInput(s?.to||'18:00'),sync=()=>{from.disabled=to.disabled=!box.checked;};box.addEventListener('change',sync);sync();
  return {i,box,from,to,node:el('div',{class:'rough-shift-usual'},el('label',{class:'rough-check'},box,WEEK[i]+'曜日'),from,el('span',{text:'〜'}),to)};});
 roughDialog('いつもの勤務を編集',el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:who})),...rows.map(r=>r.node)),{width:480,saveLabel:'いつもの勤務を保存',tip:'毎週くり返す勤務です。\nチェックを外した曜日は、休みになります。\n1日だけ変える時は、表のその日を押します（その日の変更が優先されます）。',onSave(){
  const bad=rows.find(r=>r.box.checked&&!(r.from.value&&r.to.value&&r.to.value>r.from.value));
  if(bad){bad.to.focus();return WEEK[bad.i]+'曜日の終了は、開始より後にしてください。';}
  rows.forEach(r=>{usualWeek(who)[r.i]=r.box.checked?{from:r.from.value,to:r.to.value}:null;});
  keepShifts();redraw();toast(who+'：いつもの勤務を保存しました');}});
}
// 実績: 管理者 corrects a day's start and end (or adds a day not pressed), with the reason; the record is never removed.
const span=p=>p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):'記録なし';
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');};
function punchDialog(who,date,today,me,redraw){
 const p=punchOf(who,date),s=shiftOf(who,date);
 const from=timeInput(p?.from||s?.from||'09:00'),to=timeInput(p?p.to:s?.to||'18:00'),why=el('textarea',{rows:'3',placeholder:'例：勤務終了を押し忘れたため、本人に確かめて直しました。'});
 const fFrom=field('開始',from,140),fTo=field('終了',to,140),fWhy=field('直す理由',why,440);
 const edits=p?.edits||[];
 const body=el('div',{class:'rough-form'},el('p',{class:'rough-shift-who'},el('strong',{text:nameOf(who)}),'　'+dayText(date)+'　今の記録：'+span(p)),el('div',{class:'root-setting-row'},fFrom,fTo),fWhy,
  edits.length?el('div',{class:'rough-shift-day'},el('h4',{text:'直した履歴'}),el('ul',{},edits.map(e=>el('li',{},el('span',{class:'rough-shift-at',text:stamp(e.t)}),clipText(e.by+'　'+span(e.prev)+' → '+span(e.next)+'（'+e.why+'）'))))):null);
 roughDialog(p?'勤務の記録を直す':'勤務の記録を足す',body,{width:480,saveLabel:p?'記録を直す':'記録を足す',
  tip:'勤務の記録は、打刻の誤りを正す時だけ直します。\n前の記録・直した人・日時・理由は、履歴に残ります。\n勤務の記録は消せません。\n\nオーストラリアでは、勤務の記録を'+KEEP_YEARS+'年残す決まりです（Fair Work）。\nスタッフを削除しても、記録は残ります。',onSave(){
  [fFrom,fTo,fWhy].forEach(f=>f.setError(''));
  if(!from.value){fFrom.setError('開始を入れてください。');from.focus();return '入力を確認してください。';}
  if(to.value&&to.value<=from.value){fTo.setError('終了は開始より後にしてください。');to.focus();return '入力を確認してください。';}
  if(!to.value&&date<today){fTo.setError('終了を入れてください。');to.focus();return '入力を確認してください。';}
  if(p&&p.from===from.value&&p.to===to.value){fFrom.setError('記録が変わっていません。');from.focus();return '入力を確認してください。';}
  if(!why.value.trim()){fWhy.setError('直す理由を入れてください。');why.focus();return '入力を確認してください。';}
  fixPunch(who,date,{from:from.value,to:to.value},why.value.trim(),me,Math.max(NOW,...edits.map(e=>e.t+6e4)));
  redraw();toast(nameOf(who)+'：'+dayText(date)+'の勤務の記録を'+(p?'直しました':'足しました'));}});
}
// The phone app's notifications were off the last time this person opened it.
const muted=who=>{const at=staffInfo(who)?.notify;if(!at)return null;const d=new Date(at+'T12:00');
 return el('span',{class:'rough-shift-muted',title:'最後にアプリを開いた時（'+(d.getMonth()+1)+'/'+d.getDate()+'）、スマホの通知がオフでした','aria-label':'スマホの通知がオフ'},icon('bell'),'オフ');};

export function roughShiftView(name='',role='company_admin'){
 const admin=role==='company_admin';
 const node=el('section',{class:'dashboard-content rough-tool rough-shift'});
 let monday=mondayOf(NOW),mode='plan';
 const label=el('strong',{class:'rough-shift-range'}),grid=el('div',{class:'table-scroll'});
 const move=n=>{if(n===0)monday=mondayOf(NOW);else monday.setDate(monday.getDate()+7*n);paint();};
 // 予定 (the shifts) or 実績 (勤務開始・勤務終了 pressed on the dashboard), one at a time.
 const modes=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'表示'});
 const bar=el('div',{class:'rough-shift-bar'},button('‹ 前の週',()=>move(-1),{class:'rough-side'}),button('今週',()=>move(0),{class:'rough-side'}),button('次の週 ›',()=>move(1),{class:'rough-side'}),label,modes);
 // Staff other than 管理者 see only their own row and cannot change it.
 function paint(){
  const days=[...Array(7)].map((_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return ymd(d);}),today=ymd(new Date(NOW));
  // 実績 also shows the people removed from the staff list who worked that week (their records stay).
  const gone=admin&&mode==='done'?formerStaff().filter(n=>days.some(d=>punchOf(n,d))):[];
  const rows=()=>admin?[...people(name),...gone]:[name];
  label.textContent=dayText(days[0])+' 〜 '+dayText(days[6]);
  modes.replaceChildren(...[['plan','予定'],['done','実績']].map(([v,l])=>button(l,()=>{mode=v;paint();},{class:'rough-dash-tab'+(v===mode?' is-on':''),role:'tab','aria-selected':String(v===mode)})));
  const actual=(who,date)=>{const p=punchOf(who,date),s=shiftOf(who,date);
   const text=p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):date>today||!s?'—':'記録なし',cls='rough-shift-cell'+(p?'':' is-off')+(!p&&s&&date<=today?' is-missing':'')+(p?.edits?.length?' is-changed':'');
   return el('td',{class:date===today?'is-today':''},admin&&date<=today?button(text,()=>punchDialog(who,date,today,name,paint),{class:cls,'aria-label':nameOf(who)+' '+dayText(date)+'の勤務の記録：'+text}):el('span',{class:cls+' is-view',text}));};
  const hoursDone=who=>days.reduce((n,d)=>{const p=punchOf(who,d);return n+(p&&p.to?hoursOf(p):0);},0);
  const cell=(who,date)=>{if(mode==='done')return actual(who,date);const s=shiftOf(who,date),busy=bookingsOf(who,date).length,changed=!!shiftState.days[dayKey(who,date)];
   const text=s?time(s.from)+'–'+time(s.to):busy?'！ 予約あり':'休み',cls='rough-shift-cell'+(s?'':busy?' is-alert':' is-off')+(changed?' is-changed':''),aria=who+' '+dayText(date)+'：'+(s?text:busy?'休み（予約あり）':'休み');
   return el('td',{class:date===today?'is-today':''},admin?button(text,()=>dayDialog(who,date,paint),{class:cls,'aria-label':aria}):el('span',{class:cls+' is-view','aria-label':aria,text}));};
  const nameCell=who=>gone.includes(who)?el('div',{class:'rough-shift-name'},clipText(nameOf(who)),el('span',{class:'rough-shift-tag',text:'削除済み'})):el('div',{class:'rough-shift-name'},clipText(who),staffInfo(who)?.field===false?el('span',{class:'rough-shift-tag',text:'事務'}):null,muted(who),
   admin?button(icon('edit'),()=>usualDialog(who,paint),{class:'rough-icon-button','aria-label':who+'のいつもの勤務を編集',title:'いつもの勤務を編集'}):null);
  grid.replaceChildren(el('table',{class:'booking-table rough-shift-table'},
   el('thead',{},el('tr',{},el('th',{scope:'col',text:'スタッフ'}),...days.map(d=>el('th',{scope:'col',class:d===today?'is-today':'',text:head(d)})),el('th',{scope:'col',class:'is-num',text:'週の合計'}))),
   el('tbody',{},rows().map(who=>el('tr',{},el('th',{scope:'row'},nameCell(who)),
     ...days.map(d=>cell(who,d)),el('td',{class:'is-num',text:hoursText(mode==='done'?hoursDone(who):days.reduce((n,d)=>n+hoursOf(shiftOf(who,d)),0))})))),
   rows().length<2?'':el('tfoot',{},el('tr',{},el('th',{scope:'row',text:'出勤の人数'}),...days.map(d=>el('td',{class:d===today?'is-today':'',text:rows().filter(w=>mode==='done'?punchOf(w,d):shiftOf(w,d)).length+'人'})),el('td',{})))));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：勤怠'}),admin?null:el('span',{text:'自分の勤務だけが出ます。変える時は管理者に伝えます。'})),bar,grid);
 paint();
 const onChange=()=>paint();addEventListener('vendor-settings',onChange);addEventListener('rough-shifts',onChange);
 return {title:'勤怠',titleIcon:'calendar-alt',node,mount(){},dispose(){removeEventListener('vendor-settings',onChange);removeEventListener('rough-shifts',onChange);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

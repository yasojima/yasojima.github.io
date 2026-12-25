import {el,button} from './elements.js';
import {openBeside} from './rough-beside.js';
import {asSwitch} from './rough-switch.js';
import {punchOf,paidMinutes,UNPAID_KIND} from './rough-staff.js';
import {time,toMin,WEEK} from './rough-shift-days.js';
import {beforeMin,overMin,lengthText} from './rough-gap.js';

// 勤怠管理's table (2026-12-16 本人「それぞれが全部分離してる…あっちもこっちもクリックしなきゃいけない…カーソルはあっちにもこっちにも」):
// シフト and 打刻 in one table, the numbers as small labels that are also the colours' key and the filter, and a day's window beside
// the square pressed. The numbers, the rules and what is saved are in rough-shift-view.js.
const part=d=>{const x=new Date(d+'T12:00');return [x.getMonth()+1,x.getDate(),WEEK[x.getDay()]];};
export const boardDay=date=>{const [m,d,w]=part(date);return el('span',{class:'rough-board-day'},el('b',{text:d===1?m+'/'+d:String(d)}),el('small',{text:'\u00a0'+w}));};

// One square: what happened on top (the punches), the shift under it; days to come, the shift alone.
// p: the shift's day, d: the record's (dayModel of each).
export function boardCell(p,d,open){
 const shift=p.from&&['work','late','absent','sick','noshow','ask'].includes(p.state)&&p.text!=='休み'?p.plain:'';
 let kind='plan',top=shift,under='';
 if(d.state==='ask'){kind='ask';top=d.punch||'打刻なし';under='調整中';}
 else if(d.state==='work'||d.state==='open'){kind=p.state==='late'?'late':d.state==='open'?'open':'came';top=d.state==='open'?d.punch:d.text;under=p.state==='late'?p.under:d.state==='open'?'勤務中':shift?'予定 '+shift:'シフトなし';}
 else if(['absent','sick','noshow'].includes(p.state)){kind=p.state;top=p.text;under='予定 '+shift;}
 else if(p.state==='leave'){kind='leave';top='休暇';}
 else if(p.state==='late'){kind='late';under=p.under;}
 else if(p.state==='ask'){kind='ask';top=shift||'休み';under='調整中';}
 else if(d.state==='missing'){kind='missing';top='打刻なし';under='予定 '+shift;}
 else if(p.state==='off'){kind=p.closed?'closed':'off';top=p.closed?p.text:'';}
 // ✓ 承認済み (grey 支払い済み), and a small ring for a shift changed for this day only or a record put right.
 const say=[p.draft&&kind==='plan'&&'未確定',p.changed&&'この日だけ変更',d.fixed&&'修正した記録',d.paid?'支払い済み':d.ok&&'承認済み'].filter(Boolean).join('・');
 const inner=[el('span',{class:'rough-board-top'},top||'＋',d.paid||d.ok?el('i',{class:'rough-board-ok'+(d.paid?' is-paid':''),'aria-hidden':'true',text:'✓'}):null),under?el('span',{class:'rough-board-under',text:under}):null],cls='rough-board-cell is-'+kind+(p.draft&&kind==='plan'?' is-draft':'');
 const aria=p.aria+(d.state==='none'?'':'、'+d.aria.split('：').at(-1));
 return open?button(inner,e=>open(e.currentTarget),{class:cls,'aria-label':aria+(p.changed?'（この日だけ変更）':'')+(d.fixed?'（修正した記録）':''),title:say||null}):el('span',{class:cls,'aria-label':aria},inner);
}

// The day drawn on one line: the shift as a pale bar, the hours worked over it with 中抜け left open, and the four times under it.
// press: the punches for someone from today's window (代わりに打刻).
export function dayLine(who,date,shift,now,fix,press){
 const p=punchOf(who,date),acts=el('div',{class:'rough-board-acts'},fix?button(p?'打刻を直す':'打刻を足す',fix,{class:'rough-board-fix'}):null,press?button('代わりに打刻',press,{class:'rough-side'}):null,
  p?el('span',{class:'rough-board-state',text:[...[['早出',beforeMin(who,date,p,date)],['残業',overMin(who,date,p,date)]].map(([t,n])=>n?t+' '+lengthText(n):''),p.edits?.some(e=>!e.kind)?'修正した記録':'',p.paid?'支払い済み':p.ok?'承認済み':p.to?'未承認':''].filter(Boolean).join('・')}):null);
 if(!p&&!shift)return el('div',{class:'rough-board-line'},acts);
 const end=p?p.to||now||p.from:'',run=p?.run?.kind===UNPAID_KIND?p.run:null;
 const aways=p?[...(p.parts||[]).filter(x=>x.kind===UNPAID_KIND&&x.to>p.from&&x.from<end).map(x=>[x.from,x.to]),...(run?[[run.from,'']]:[])].sort((a,b)=>a[0].localeCompare(b[0])):[];
 const all=[shift?.from,shift?.to,p?.from,end].filter(Boolean).map(toMin),lo=Math.floor((Math.min(...all)-20)/60)*60,hi=Math.ceil((Math.max(...all)+20)/60)*60;
 const bar=(a,b,c)=>el('span',{class:'rough-board-bar '+c,style:'left:'+((toMin(a)-lo)/(hi-lo)*100)+'%;width:'+(Math.max(0,toMin(b)-toMin(a))/(hi-lo)*100)+'%'});
 const worked=[];if(p){let at=p.from;for(const [a,b] of aways){worked.push([at,a]);at=b||end;}worked.push([at,end]);}
 const cell=(t,v)=>el('span',{},el('small',{text:t}),el('b',{text:v||'—'}));
 return el('div',{class:'rough-board-line'},
  el('div',{class:'rough-board-track','aria-hidden':'true'},shift?bar(shift.from,shift.to,'is-shift'):null,...worked.map(([a,b])=>bar(a,b,'is-worked'))),
  el('div',{class:'rough-board-scale','aria-hidden':'true'},el('span',{text:time(String(lo/60).padStart(2,'0')+':00')}),el('span',{text:time(String(hi/60).padStart(2,'0')+':00')})),
  p?el('div',{class:'rough-board-times'},cell('出勤',time(p.from)),cell('中抜け',aways[0]?time(aways[0][0])+(aways.length>1?' +'+(aways.length-1):''):''),cell('戻る',aways[0]?.[1]?time(aways[0][1]):''),cell('退勤',p.to?time(p.to):''),cell('稼働時間',p.to?lengthText(paidMinutes(p)):'勤務中')):null,
  acts);
}


// Opens a window beside the square. open(): the window of 案A; extra: what stands at its top. Pressed outside, × or Esc: it closes at
// The short words of the switch; the full ones on hover. The same however the window was opened.
export const SHORT={'当日欠勤':'当欠','無断欠勤':'無欠'};
// The day's window (rough-beside.js) with its choices as switches; extra: the punches of the day, on top.
export function besideCell(cell,open,extra){
 openBeside(cell,open,box=>{
  const who=box.querySelector('.rough-shift-who');// The person and the day are the window's title, so its first line is already what is worked on.
  if(who){box.querySelector('header h2').firstChild.textContent=who.textContent.split('　今の記録')[0];who.hidden=true;}
  if(extra)who?who.after(extra(box)||''):box.querySelector('.dialog-body').prepend(extra(box)||'');
  for(const name of ['出勤 or 休み','遅刻・欠勤','調整の依頼']){const list=box.querySelector('[data-field="'+name+'"] select')||[...box.querySelectorAll('select')].find(s=>s.getAttribute('aria-label')===name);if(list)asSwitch(list,name,SHORT);}
 });
}


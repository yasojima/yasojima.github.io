// ほかの日時を探す: times this booking can be gone to, read off what the business already keeps (2026-12-23 本人). Jobber's Find a Time
// (https://help.getjobber.com/en/articles/schedule-overview-new-schedule/ ) and ServiceM8's booking suggestions
// (https://support.servicem8.com/help-center/app/more-on-the-app/how-to-use-booking-suggestions ) are the model: a gap in the
// working hours that holds the job and the drives either side of it. The same data gives the same answer every time; no AI is asked.
// Every rule is another screen's own: the people, licences, vehicles and drives of 割り当て (roomAt), 満了 and 営業時間 of
// 予約スケジュール, the days off of 設定.
import {roomAt,driveAt,canWork,dateChoices,sampleBookings,isAnytime,NOW_AT} from './rough-bookings-view.js';
import {openHours,fullIn,fullsAt} from './rough-calendar-view.js';
import {closedDay,soloStaff,ymd} from './rough-staff.js';
import {intake} from './rough-settings-view.js';

export const SPAN=14;
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const noon=date=>new Date(date+'T12:00'),add=(date,n)=>{const d=noon(date);d.setDate(d.getDate()+n);return ymd(d);};
const gap=(p,q)=>Math.abs(Math.round((noon(p)-noon(q))/864e5)),mins=at=>+at.slice(11,13)*60+ +at.slice(14,16);
export const dayWord=date=>{const d=noon(date);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const text=at=>dayWord(at.slice(0,10))+at.slice(11,16).replace(/^0/,'');
export const firstDay=()=>add(ymd(new Date(NOW_AT)),1);
// Why a time is no good, or null: closed, full (満了), people, car.
function stopOf(no,at,hours){
 const date=at.slice(0,10),h=mins(at)/60;
 if(+new Date(at)<=NOW_AT)return 'past';if(closedDay(date))return 'closed';if(fullIn(date,h,h+hours,no))return 'full';
 const r=roomAt(no,at);return !r?'gone':r.able.length<=r.open?'people':r.car==='none'?'car':null;
}
// What to say of a time someone picks, all of it and not only the first (nothing here stops them). 時間未定 has only its day.
const clock=h=>Math.floor(h)+':'+pad(Math.round(h%1*60));
export function notesAt(no,at,only=0){
 const date=at.slice(0,10),shut=closedDay(date)?['お休みの日です。']:[],r=isAnytime(at)?null:only?{hours:only}:roomAt(no,at);if(!r)return shut;
 const h=mins(at)/60,end=h+r.hours,{open,close}=openHours(),out=[...shut];
 if(h<open||h>=close)out.push('営業時間（'+clock(open)+'〜'+clock(close)+'）の外です。');else if(end>close)out.push('終わりが、営業時間（'+clock(close)+'まで）を過ぎます。');
 const fulls=fullsAt(date,h,end,no);if(fulls.length){const said=fulls.map(([a,z])=>clock(a)+'〜'+clock(z)).join('・');out.push(fulls.some(([a,z])=>a<end&&z>h)?said+'は、満了です。':'作業の後の'+intake().gap+'分が、満了の時間（'+said+'）に重なります。');}
 // With no one working at all on such a day or hour, that nobody can go says nothing more.
 if(!only&&!out.length&&r.able.length<=r.open)out.push(soloStaff()&&r.over?'ほかの予約と重なります。':'行ける人がいません。');
 return out;
}
export const stillFree=(no,at)=>{const r=roomAt(no,at);return !!r&&!stopOf(no,at,r.hours);};
// The facts of a time, a wished one or a found one: how many can go, the bookings it runs into, the drive in.
export function factsAt(no,at){const r=roomAt(no,at);return r&&{able:r.able.length,over:r.over,way:r.ways[0]||null,drive:r.ways[0]?.m??null,lapsed:r.car==='lapsed',solo:soloStaff()};}
// range: {from, to (days), part (am・pm), weekday, time (HH:MM)}. Up to three times on different days, each for a reason of its own
// (role) and in that order: drive, the shortest way in from a person's own job before it; wish, the nearest to a wished day at its time
// of day; early, the earliest day. A reason already met by a time above, or whose day is taken, gives its place to the next shortest
// drive (drive2), then to the next nearest to a wish (wish2). none: why there is none.
// Half an hour beside a wished time the business can go to gains no one anything, so those near it are left out.
const BESIDE=120;
export function freeTimes(no,range={}){
 const b=sampleBookings().find(x=>x.no===no),c=dateChoices(no);if(!b||!c)return null;
 const from=[range.from||firstDay(),firstDay()].sort().at(-1),to=range.to||add(from,SPAN-1),{open,close}=openHours(),hours=roomAt(no,b.slots[0].at).hours;
 // 予約フォームの時刻の間隔; an hour asked for by name (15時半) is looked at even when the form goes by the hour.
 const step=range.time?Math.min(30,intake().step):intake().step;
 const wishes=b.slots.map(x=>x.at),fine=wishes.filter(at=>!stopOf(no,at,hours)),why={},all=[];
 for(let date=from;date<=to;date=add(date,1)){
  if(range.weekday!=null&&noon(date).getDay()!==range.weekday)continue;
  const near=[...wishes].sort((p,q)=>gap(p.slice(0,10),date)-gap(q.slice(0,10),date))[0],stops={};let some=false;
  for(let m=open*60;m+hours*60<=close*60;m+=step){
   const at=date+'T'+pad(Math.floor(m/60))+':'+pad(m%60);if(wishes.includes(at)||range.part&&(m<720)!==(range.part==='am')||range.time&&at.slice(11)!==range.time)continue;
   const stop=stopOf(no,at,hours);if(stop){stops[stop]=(stops[stop]||0)+1;continue;}
   if(fine.some(w=>w.slice(0,10)===date&&Math.abs(mins(w)-m)<=BESIDE)){stops.beside=(stops.beside||0)+1;continue;}
   const w=mins(near);some=true;all.push({at,text:text(at),away:gap(near.slice(0,10),date),band:(m<720)===(w<720)?0:1,off:Math.abs(m-w),...factsAt(no,at)});}
  if(!some){const k=Object.entries(stops).sort((p,q)=>q[1]-p[1])[0]?.[0]||'hours';why[k]=(why[k]||0)+1;}
 }
 const byWish=(p,q)=>p.away-q.away||p.band-q.band||p.off-q.off||p.at.localeCompare(q.at),byDrive=(p,q)=>p.drive-q.drive||p.away-q.away||p.at.localeCompare(q.at);
 const driven=all.filter(x=>x.drive!=null).sort(byDrive),wished=[...all].sort(byWish),first=[...all].sort((p,q)=>p.at.slice(0,10).localeCompare(q.at.slice(0,10))||p.band-q.band||p.off-q.off)[0];
 const rows=[],open2=x=>!rows.some(y=>y.at.slice(0,10)===x.at.slice(0,10)),put=(x,role)=>{if(x&&rows.length<3&&open2(x))rows.push({...x,role});};
 put(driven[0],'drive');put(wished[0],'wish');put(first,'early');
 while(rows.length<3&&driven.some(open2))put(driven.find(open2),'drive2');
 while(rows.length<3&&wished.some(open2))put(wished.find(open2),'wish2');
 rows.forEach((x,i)=>{x.order=i+1;});
 return {rows,from,to,range,none:rows.length?'':Object.entries(why).sort((p,q)=>q[1]-p[1])[0]?.[0]||'hours'};
}
// 空いている日時を探す (rough-open-times.js): of each day from..to, the open time of the morning and of the afternoon with the shortest
// drive in (then the nearest to the hour the customer wished for). By the date, but for the one shortest drive (near), which comes
// first. part: am・pm; who: a person or team that has to be free; before: only times ahead of it.
export function openTimes(no,{from,to,part='',who='',before=''}){
 const b=sampleBookings().find(x=>x.no===no);if(!b)return [];
 const {open,close}=openHours(),wishes=(b.slots||[]).map(x=>x.at),hours=roomAt(no,b.at||wishes[0]||from+'T12:00').hours,taken=[...wishes,b.at],want=mins(wishes[0]||b.at||from+'T12:00'),out=[];
 for(let date=from;date<=to;date=add(date,1))for(const half of part?[part]:['am','pm']){
  const found=[];
  for(let m=open*60;m+hours*60<=close*60;m+=intake().step){
   const at=date+'T'+pad(Math.floor(m/60))+':'+pad(m%60);if((m<720)!==(half==='am')||taken.includes(at)||before&&at>=before||stopOf(no,at,hours)||who&&!canWork(who,roomAt(no,at).able))continue;
   found.push({at,text:text(at),drive:driveAt(no,at,who),off:Math.abs(m-want)});}
  found.sort((p,q)=>(p.drive??999)-(q.drive??999)||p.off-q.off||p.at.localeCompare(q.at));if(found[0])out.push(found[0]);
 }
 const least=Math.min(...out.map(x=>x.drive??Infinity)),best=out.filter(x=>x.drive===least);
 if(best.length===1&&out.length>1){best[0].near=true;out.sort((p,q)=>!!q.near-!!p.near||p.at.localeCompare(q.at));}
 return out;
}
export const ROLES={drive:'移動が一番短い',wish:'ご希望に一番近い',early:'一番早い日',drive2:'次に移動が短い',wish2:'ご希望に近い'};
const NONE={closed:'休みの日',full:'満了の日',people:'行ける人がいない日',car:'使える車両がない日',beside:'ご希望の日時に近い時刻しか空いていない日',hours:'営業時間の中に、所要時間が入らない日',past:'過ぎた日',gone:'選べない日'};
const ONE={closed:'お休みの日です。',full:'満了です。',people:'行ける人がいません。',car:'使える車両がありません。',beside:'お客様のご希望に近い時刻しか空いていません。',hours:'営業時間の中に、所要時間が入りません。',past:'もう過ぎています。',gone:'選べません。'};
export const noneText=f=>f.from===f.to?dayWord(f.from)+(f.range.time?f.range.time.replace(/^0/,''):f.range.part&&f.none!=='closed'?'の'+(f.range.part==='am'?'午前':'午後'):'')+'は、'+ONE[f.none]:(f.range.from||f.range.weekday!=null||f.range.part||f.range.time?dayWord(f.from)+'〜'+dayWord(f.to)+'の中では':'2週間の中では')+'見つかりませんでした。'+NONE[f.none]+'が多いためです。';
export const later=f=>({...f.range,from:add(f.to,1),to:add(f.to,SPAN)});

// 「来週の午前で」「水曜は？」「18日の15時」: the days and hours a whole message asks for, or null when it says anything else too.
const FILL=/(ほか|他|別|もっと|それ|では|じゃあ|の日時|日時|時間|候補|予約|探して|探す|さがして|見せて|出して|教えて|空いて|あいて|いますか|いる|いますか|ありますか|ある|どう|ですか|でしょうか|でお願いします|お願いします|お願い|いいです|いい|がいい|です|ます|ください|下さい|で|に|を|が|は|の|も|か|please|how about|what about|any|times?|the|in|on|at|find|show|me|for)/g;
const EN=['sun','mon','tue','wed','thu','fri','sat'];
export function rangeIn(said,f=null){
 let t=said.normalize('NFKC').toLowerCase(),r={},hit=false;const today=ymd(new Date(NOW_AT)),monday=add(today,-((noon(today).getDay()+6)%7));
 const take=(re,fn)=>{t=t.replace(re,(...m)=>{const x=fn(m);if(!x)return m[0];hit=true;Object.assign(r,x);return ' ';});};
 const on=(mo,d)=>{for(const n of [0,1]){const y=noon(today).getFullYear()+n,x=y+'-'+pad(mo)+'-'+pad(d);if(noon(x).getDate()===d&&x>=today)return {from:x,to:x};}return null;};
 take(/(もっと|もう少し)?(後|あと|先)の(日|週|日時|候補)|later( days?| dates?)?/,()=>f?later(f):{from:add(firstDay(),SPAN),to:add(firstDay(),SPAN*2-1)});
 take(/再来週|week after next/,()=>({from:add(monday,14),to:add(monday,20)}));take(/来週|next week/,()=>({from:add(monday,7),to:add(monday,13)}));take(/今週|this week/,()=>({from:today,to:add(monday,6)}));
 take(/明後日|あさって/,()=>({from:add(today,2),to:add(today,2)}));take(/明日|あした|tomorrow/,()=>({from:add(today,1),to:add(today,1)}));
 take(/(\d{1,2})(?:月\s*|\/)(\d{1,2})日?/,m=>on(+m[1],+m[2]));take(/(\d{1,2})日/,m=>on(noon(today).getMonth()+1,+m[1])||on(noon(today).getMonth()%12+2,+m[1]));take(/\bdec(?:ember)?\s*(\d{1,2})\b/,m=>on(12,+m[1]));
 take(/\(([日月火水木金土])\)|([日月火水木金土])曜日?/,m=>({weekday:WEEK.indexOf(m[1]||m[2])}));take(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/,m=>({weekday:EN.indexOf(m[1])}));
 take(/(午前|午後)?\s*(\d{1,2})(?:時(半)?|:(\d{2}))/,m=>{let h=+m[2];if(m[1]==='午後'&&h<12)h+=12;return {time:pad(h)+':'+(m[3]?'30':m[4]||'00')};});
 take(/午前|朝|morning/,()=>({part:'am'}));take(/午後|夕方|afternoon/,()=>({part:'pm'}));
 return hit&&!t.replace(FILL,'').replace(/[\s、,。.!！?？()]/g,'')?r:null;
}

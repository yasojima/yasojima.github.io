import {sampleBookings,statusOf,teamOf,lengthOf,heldTimes,freeFor,driveAt,PLACES,driveMins,awayBookings,makeParts,dayDone} from './rough-bookings-view.js';
import {visitsOfDay,visitNow,personNow,waysOf,toldOf,nowMs} from './rough-visits.js';
import {BELL,STATE} from './rough-bell-kinds.js';
import {STAFF,punchOf,AWAY_WORD,awayAt,soloStaff,partName,ymd} from './rough-staff.js';
import {TODAY} from './rough-assets.js';
import {groupPeople,siteGroup} from './rough-groups.js';
import {phoneOf,telOf,troubleOf} from './rough-map-phones.js';
import {roadBetween,cutAt,inWater} from './rough-map-art.js';

// Where everyone is and what they do (地図), worked out from the records only: the bookings (向かっています, 到着, 作業を完了), 勤怠's
// presses and timers, and the shifts. Nothing is kept here. In production the places come from the phones: the iPhone app sends them
// while the person is at work, an Android phone only when a button is pressed (phoneOf, troubleOf and the way between two places
// stand for that here).

// 事業所, where the day starts (the sample company's address), and the suburbs 予約一覧's own table does not have.
export const OFFICE=PLACES['Surry Hills'];
const MORE={'Forest Lodge':[-33.881,151.181],'Chippendale':[-33.887,151.200],'Alexandria':[-33.905,151.195],'Drummoyne':[-33.853,151.153],'Leichhardt':[-33.883,151.156],'Marrickville':[-33.911,151.155],'Campsie':[-33.912,151.103],'Burwood':[-33.877,151.104],'Kensington':[-33.911,151.2225],'Coogee':[-33.920,151.254],'Mosman':[-33.829,151.2435],'Crows Nest':[-33.826,151.202],'Eastwood':[-33.790,151.081],'Hurstville':[-33.967,151.102],'Ashfield':[-33.888,151.125],'Mascot':[-33.927,151.193],'Cronulla':[-34.055,151.150],'Ryde':[-33.815,151.101],'Willoughby':[-33.803,151.199],'Rockdale':[-33.952,151.137],'Concord':[-33.862,151.104]};
const areaOf=a=>makeParts.areaOf(a);
const suburb=a=>PLACES[areaOf(a)]||MORE[areaOf(a)]||null;
// The place of an address: its suburb, and always the same small step from the middle of it (production asks the map service).
const spots=new Map();
export function placeOf(address){
 if(spots.has(address))return spots.get(address);
 const c=suburb(address);if(!c)return null;
 let h=2166136261;for(const x of address)h=Math.imul(h^x.charCodeAt(0),16777619)>>>0;
 const turn=h%628/100,far=.0014+(h>>>10)%100/100*.0032;let p=null;
 for(const k of [1,.6,.3,0]){p=[c[0]+Math.sin(turn)*far*k,c[1]+Math.cos(turn)*far*1.15*k];if(!inWater(...p))break;}
 spots.set(address,p);return p;
}
export const minutesTo=(from,address)=>{const q=suburb(address);return from&&q?driveMins(from,q):null;};

const ms=(date,hm)=>+new Date(date+'T00:00')+(+hm.slice(0,2)*60+ +hm.slice(3,5))*6e4;
const dayOf=t=>ymd(new Date(t));
export const today=()=>TODAY;

// The visits of a day, their state and who does what are rough-visits.js's own, as ダッシュボード reads them; here with where they are and how long they take.
const seat=(b,at,kind,who='')=>{const survey=kind==='survey',len=survey?b.survey.len||1:lengthOf(b),t=+new Date(at);
 return {key:b.no+'|'+at+(survey?'|s':''),anytime:at.slice(11,16)==='00:00',b,no:b.no,at,t,end:t+len*36e5,len,who,names:who?teamOf(who)||[who]:[],pos:placeOf(b.address),area:areaOf(b.address),kind,survey,over:survey?!!b.survey.done:statusOf(b)==='done'||!!b.fieldDone||!!dayDone(b,at)};};
export function visitsOn(date){
 // A one-person business: that person goes to every booking.
 const solo=soloStaff()?STAFF[0].name:'';
 return visitsOfDay(date).map(({b,at,kind,who})=>seat(b,at,kind,solo||who||'')).sort((p,q)=>p.t-q.t||p.no.localeCompare(q.no));
}

export const KIND={moving:STATE.moving,work:STATE.working,here:STATE.working,break:'中抜け中',idle:'待機中',before:'出勤前',none:'打刻なし',left:'退勤済み'};
export const ON=new Set(['moving','work','here','break','idle']);

// 予約一覧 writes a step a minute or so after the one before it, which may be a little past the clock: such a step is now.
const LATER=15*6e4;
// What a person did on the day, in order: {t, kind, text, v (the booking), pos}.
function eventsOf(name,date,mine,upTo){
 const p=punchOf(name,date),out=[],put=(t,kind,text,v=null)=>{if(t<=upTo+LATER)out.push({t:Math.min(t,upTo),kind,text,v});};
 if(p)put(ms(date,p.from),'in','出勤');
 const parts=[...(p?.parts||[]),...(p&&!p.to&&p.run?[{...p.run,to:''}]:[])];
 for(const v of mine){
  for(const m of waysOf(v.b,name,date))put(m.t,'way','向かっています',v);
  for(const a of v.b.arrived||[])if(a.who===name&&dayOf(a.t)===date)put(a.t,'here','到着',v);
  const end=v.survey?null:dayDone(v.b,v.at)||v.b.fieldDone,done=end&&dayOf(end.t)===date?end.t:0;if(done)put(done,'end','作業を完了',v);
  // The timer on the booking; its stop is left out where 作業を完了 says the same minute.
  for(const x of parts.filter(x=>x.kind==='job'&&x.no===v.no)){put(ms(date,x.from),'work','作業を開始',v);if(x.to&&Math.abs(ms(date,x.to)-done)>12e4)put(ms(date,x.to),'stop','タイマー停止',v);}
  // A photo or a note added also tells where an Android phone was (Jobber's waypoints: notes and attachments).
  for(const x of v.b.photos||[])if(x.by===name&&dayOf(x.t)===date&&!out.some(e=>e.kind==='photo'&&e.v===v&&Math.abs(e.t-x.t)<6e4))put(x.t,'photo','写真を追加',v);
  for(const x of v.b.notes||[])if(x.who===name&&dayOf(x.t)===date)put(x.t,'note','メモを追加',v);
 }
 for(const x of parts)if(x.kind!=='job'){const rest=x.kind==='break';put(ms(date,x.from),rest?'break':'other',rest?'中抜け':partName(x)+'を開始');if(x.to)put(ms(date,x.to),'back',rest?'戻る':partName(x)+'を終了');}
 if(p?.to)put(ms(date,p.to),'out','退勤');
 // The buttons keep the second, 勤怠 whole minutes: within its minute a timer stands with the 到着 that started it, and the one it stopped just before.
 const minute=t=>Math.floor(t/6e4)*6e4,LAST={in:-1,back:-1,way:1,end:0,here:2,break:58e3,out:59e3},at=e=>{const m=minute(e.t),here=out.filter(h=>h.kind==='here'&&minute(h.t)===m);
  if(e.kind==='work'){const h=here.find(h=>h.v===e.v);return h?h.t+3:m+3e4;}if(e.kind==='stop'){const h=here.findLast(h=>h.v!==e.v);return h?h.t-1:m+3e4;}
  return ['way','here','end','note','photo'].includes(e.kind)?e.t+(LAST[e.kind]??0):m+(LAST[e.kind]??3e4);};
 return out.map(e=>[at(e),e]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
// The ways between the places of the day: {from, to, start, end, line, v}. Where only the arrival is known, the time before it is the drive's.
function legsOf(events){
 const out=[];let pos=OFFICE,area='Surry Hills',way=null;
 for(const e of events){
  if(e.kind==='way')way=e;
  if(!['here','work','end'].includes(e.kind)||!e.v?.pos||e.v.pos===pos)continue;
  const mins=minutesTo(PLACES[area]||MORE[area],e.v.b.address)||5,start=way?.v===e.v?way.t:e.t-mins*6e4;
  out.push({from:pos,fromArea:area,left:way?.v===e.v?way.t:null,to:e.v.pos,start,end:e.t,line:roadBetween(pos,e.v.pos),v:e.v});pos=e.v.pos;area=e.v.area;way=null;
 }
 return {legs:out,pos,area,way};
}

export function personOn(name,date,visits,now=nowMs()){
 const pn=personNow(name,date,now),{live,kind,shift,punch:p,mark,run}=pn,mine=visits.filter(v=>v.names.includes(name)),of=b=>b&&(mine.find(v=>v.b===b&&!v.over)||null);
 // was: bookings they went to and were then taken off, or that were moved to another day or cancelled. Where they are is still known from it; it is theirs no more.
 const upTo=live?now:Infinity,went=b=>(b.arrived||[]).some(a=>a.who===name&&dayOf(a.t)===date)||waysOf(b,name,date).length||[...(p?.parts||[]),run||{}].some(x=>x.kind==='job'&&x.no===b.no),was=sampleBookings().filter(b=>!mine.some(v=>v.b===b)&&went(b)).map(b=>seat(b,b.at||date+'T00:00','work')),events=eventsOf(name,date,[...mine,...was],upTo),{legs,pos,area}=legsOf(events);
 const coming=of(pn.coming),base=coming?null:of(pn.base),told=coming?toldOf(pn.way):null,target=kind==='moving'?coming:base;
 const word=kind==='away'?AWAY_WORD[mark&&mark.kind!=='late'?mark.kind:awayAt(name,date)?.kind]||'休み':KIND[kind];
 const phone=phoneOf(name),trouble=troubleOf(name,date)||{};
 const x={name,date,live,kind,word,on:live&&ON.has(kind),shift,punch:p,mark,mine,events,legs,phone,denied:!!trouble.denied,now:target,next:null,place:null,seen:null,eta:null,late:0,nextLate:0,lag:0,area};
 x.id=STAFF.find(s=>s.name===name)?.id||name;x.tel=telOf(x.id);
 // The next one; a booking they came to and left without 作業を完了 only while its time is still ahead (到着 pressed on the wrong one).
 x.next=live&&kind!=='left'&&kind!=='away'?(coming!==target&&coming)||mine.find(v=>!v.over&&statusOf(v.b)!=='offered'&&v!==target&&(v.t>now||!events.some(e=>e.kind==='here'&&e.v===v)))||null:null;
 // On the way: to be there when the customer was told; the drive counted here only stands in for it where nothing was said.
 const drive=v=>minutesTo(PLACES[area]||MORE[area],v.b.address)||5;let leg=null;
 if(kind==='moving'&&target?.pos){const t=pn.way.t,end=told||t+drive(target)*6e4;leg={from:pos,to:target.pos,start:t,end,line:roadBetween(pos,target.pos),v:target};
  x.leg=leg;x.from=area;x.wayMins=Math.round((end-t)/6e4);x.eta=end>now?end:null;}
 // Past the start with no 到着 is late whatever the phone says; the time they get there may make it more.
 if(kind==='moving'&&target&&!target.anytime)x.late=Math.max(0,Math.round((Math.max(x.eta||0,now)-target.t)/6e4));
 // Here already: how they came.
 const came=base&&target===base?legs.findLast(l=>l.v===target):null;if(came){x.from=came.fromArea;x.left=came.left;x.came=events.find(e=>['here','work'].includes(e.kind)&&e.v===target)?.t??came.end;}
 if(leg)x.left=leg.start;
 const free=target?kind==='moving'?Math.max(x.eta||now,target.t)+target.len*36e5:Math.max(now,(events.filter(e=>e.v===target&&['here','work'].includes(e.kind)).at(-1)?.t||target.t)+target.len*36e5):now;x.free=free;
 if(x.next){
  // The drive between two bookings of the day is 予約一覧's own number (driveAt); the same sum where its table lacks the suburb.
  const before=mine.filter(v=>v.t<x.next.t).at(-1);
  x.nextMins=(before&&(before===target||before.over)?driveAt(x.next.no,x.next.at,name):null)??minutesTo(target?suburb(target.b.address):PLACES[area]||MORE[area],x.next.b.address);x.nextComes=x.next===coming&&told>now?told:x.nextMins==null?null:free+x.nextMins*6e4;x.nextLate=x.next.anytime?0:Math.max(0,Math.round((Math.max(x.nextComes||0,now)-x.next.t)/6e4));}
 // What the list says and puts first: late for the booking they are on the way to, else for the next.
 x.lag=x.late||x.nextLate;
 // How far along the way (0–1), only where the phone sends it.
 if(leg&&phone==='iphone'&&!trouble.denied)x.share=Math.max(0,Math.min(.96,((trouble.lost?Math.min(now,ms(date,trouble.lost)):now)-leg.start)/(leg.end-leg.start)));
 // Where, and since when. Only while at work, and never an old place as the present one.
 if(x.on&&!x.denied){
  const along=()=>leg?cutAt(leg.line,x.share??0).at:pos;
  if(phone==='android'){const e=events.filter(e=>e.kind!=='work'&&e.kind!=='out'||e.kind==='work'&&!events.some(h=>h.kind==='here'&&h.v===e.v&&h.t<=e.t&&e.t-h.t<6e5)).at(-1);x.place=pos;x.seen={how:'press',t:e.t,text:e.text,m:60};}
  else if(trouble.lost){const t=Math.min(now,ms(date,trouble.lost));x.place=along();x.seen={how:'lost',t,m:250};}
  else if(kind==='break'){const w=coming?.pos&&phone==='iphone'?roadBetween(pos,coming.pos):null,far=w?(ms(date,run.from)-pn.way.t)/((told||pn.way.t+drive(coming)*6e4)-pn.way.t):0;x.place=w?cutAt(w,Math.max(0,Math.min(.96,far))).at:pos;x.seen={how:'rest',t:ms(date,run.from),m:40};}
  else{x.place=along();x.seen={how:'live',t:now,m:30};}
 }
 return x;
}

// Everyone of the day (現場 and whoever has a booking): the late first, the latest on top, then in the order a manager asks: out of reach on the way, on the way, at work, free.
export const lostOnWay=x=>x.kind==='moving'&&x.seen?.how==='lost';
const RANK={moving:0,here:1,work:2,break:3,idle:4,before:5,none:5,left:6,away:7};
// 欠勤 and 休暇 as 勤怠 counts them; a usual day off is neither.
const isAway=x=>x.mark&&x.mark.kind!=='late'||awayAt(x.name,x.date)?.kind==='leave';
export function dayOn(date,me='',office=true,now=nowMs()){
 const all=visitsOn(date),visits=office?all:all.filter(v=>v.names.includes(me));
 const names=office?[...new Set([...groupPeople(siteGroup().id,date).map(p=>p.name),...all.flatMap(v=>v.names)])]:[me];
 const people=names.map(n=>personOn(n,date,all,now)).filter(x=>{x.leave=isAway(x);return !office||(x.kind==='away'?x.mine.length||x.leave:x.punch||x.shift);}).sort((a,b)=>b.lag-a.lag||RANK[a.kind]-RANK[b.kind]||lostOnWay(b)-lostOnWay(a));
 const swaps=date===TODAY?awayBookings():[];
 // state: the colour of its dot. word: its state, the same everywhere; flag: what the office must do about it, in red (someone on it is off).
 for(const v of visits){const st=visitNow(v.b,v.at,v.kind,now),swap=!v.over&&swaps.find(y=>y.b===v.b&&y.t===v.t);
  v.wait=st.key==='wait';v.none=!v.who&&!v.over&&!v.wait;v.state=v.none?'open':v.wait?'plan':st.key;v.word=v.none?STATE.noWho:st.word;
  v.swap=swap?swap.text:'';v.flag=swap?soloStaff()?BELL.away.solo:BELL.away.team:'';
  // Late, unless someone is there; missed: begun with nobody on it.
  v.late=v.over||st.key==='now'?0:Math.max(0,...people.filter(x=>x.now===v||x.next===v).map(x=>x.now===v?x.late:x.nextLate));v.missed=date===TODAY&&v.none&&!v.anytime&&v.t<now;}
 return {date,live:date===TODAY,now,visits,people};
}

// Who is near a booking: everyone at work, by the drive; whoever is there already, then whoever's place is not known, come last, the latter with the reason (why). A booking already
// begun asks who can go now: what is finished does not count against anyone. clash and off: why they cannot take it (as 割り当て decides).
const NO_PLACE='場所の許可なし';
export function nearOf(v,people){
 const live=v.at.slice(0,10)===TODAY,now=nowMs(),begun=live&&!v.anytime&&v.t<now,from=begun?now:v.t,till=v.end>from?v.end:from+v.len*36e5;
 const free=new Set(freeFor(v.b,v.at,v.len)),done=b=>statusOf(b)==='done'||!!b.fieldDone,there=people.some(x=>x.now===v&&x.kind!=='moving'),is=r=>r.x.now===v&&r.x.kind!=='moving';
 return people.filter(x=>x.on).map(x=>{
  const mine=v.names.includes(x.name),busy=mine||v.anytime?[]:sampleBookings().flatMap(b=>b.no===v.no||begun&&done(b)?[]:heldTimes(b).filter(h=>h.who&&(teamOf(h.who)||[h.who]).includes(x.name)&&h.from<till&&from<h.to&&!(begun&&h.done)).map(h=>h.from));
  // At another booking now, past its planned end: not free either.
  if(begun&&!mine&&!busy.length&&x.now&&x.now!==v&&!x.now.over)busy.push(x.now.t);
  const row={x,mine,clash:busy.length?Math.min(...busy):null,off:!free.has(x.name),before:null,mins:null,comes:null,late:0};
  // Already on the way to it: as their own card says.
  if(x.now===v&&x.kind==='moving'&&x.eta)return {...row,off:false,leave:now,mins:Math.max(1,Math.round((x.eta-now)/6e4)),comes:x.eta,late:x.late};
  if(v===x.next&&x.nextMins!=null)return {...row,...(x.denied?{why:NO_PLACE}:{}),before:x.now,leave:x.free,mins:x.nextMins,comes:x.nextComes,late:x.nextLate};
  // Their bookings until then, one after the other: each ends as late as they get there (personOn counts the one they are on the same way).
  let leave=live?now:0,before=null,at=x.place;
  for(const w of x.mine){if(w===v||w.over||w.end>from&&w!==x.now||w.t>=v.t&&w!==x.now)continue;if(w!==x.now&&live&&x.events.some(e=>e.kind==='here'&&e.v===w))continue;
   leave=w===x.now?x.free:Math.max(leave+(before?minutesTo(suburb(before.b.address),w.b.address)||0:at?minutesTo(at,w.b.address)||0:0)*6e4,w.t)+w.len*36e5;before=w;}
  // The drive is from where they set out: that booking, else where they are now. Not known: only the reason. late: past the start by this
  // many minutes, unless someone is there already (then it is help).
  if(!before&&!at)return {...row,why:NO_PLACE};
  const mins=minutesTo(before?suburb(before.b.address):at,v.b.address),comes=leave+mins*6e4;
  return {...row,...(x.denied?{why:NO_PLACE}:{}),before,leave,mins,comes,late:v.anytime||begun&&there?0:Math.max(0,Math.round((comes-v.t)/6e4))};
 }).sort((a,b)=>!!a.why-!!b.why||is(a)-is(b)||a.mins-b.mins);
}

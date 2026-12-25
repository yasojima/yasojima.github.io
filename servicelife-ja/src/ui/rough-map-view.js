import {headInfo} from './rough-head.js';
import {el,button,icon} from './elements.js';
import {infoTip,clipText} from './rough-settings-view.js';
import * as bookings from './rough-bookings-view.js';
import {STATE} from './rough-bell-kinds.js';
import {staffAvatar,soloStaff,ymd} from './rough-staff.js';
import {routeHash} from '../core/router.js';
import {dmId} from './rough-chat-store.js';
import {stepButtons,periodButton} from './rough-topbar.js';
import {pickDay} from './rough-day-picker.js';
import {periodTitle} from './rough-period.js';
import {openVisit,faces} from './rough-visit-card.js';
import {createMap,roadBetween,cutAt} from './rough-map-art.js';
import {columnEdge} from './rough-edge.js';
import {customerHref} from './rough-customers-parts.js';
import {vehicleOf,vehicleHref} from './rough-assets.js';
import {dayOn,nearOf,today,OFFICE,lostOnWay} from './rough-map-data.js';

// 地図 (59番 2026-12-25 本人): the people of the day on the left, the map on the right; a person or a booking pressed opens in a card laid on
// the map (Jobber's map beside the schedule and its waypoints; Housecall Pro's live map). Only looks: who goes is changed in 予約一覧's own
// window, a booking opens in 予約スケジュール's own summary. The map itself is rough-map-art.js, what is known of each person rough-map-data.js.
const pad=n=>String(n).padStart(2,'0'),hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
const mins=n=>n<60?n+'分':Math.floor(n/60)+'時間'+(n%60?n%60+'分':'');
const TICK=5000,CARD_W=300,LIST_MIN=270,LIST_MAX=420,MAP_MIN=480,HIST='sukimakunMap';
const HEAD='今日のスタッフが、どこで何をしているかを見る画面です。\n予約と勤怠の記録から、自動で出ます。\n\nふだんは、左のスタッフか、地図の予約を押します。\n\n・スタッフを押す：今日の道のり、今と次の予約\n・予約を押す：近くにいるスタッフ\n\n場所の出方は、携帯電話で変わります。\n・iPhone：動いている今の場所\n・Android：最後にボタンを押した時の場所\n\n出勤の前、中抜け中、退勤の後は、場所を記録しません。\n\n予約の点の意味です。\n・黒：これから\n・オレンジ：移動中\n・緑：作業中\n・赤：作業の遅れ、作業未完了\n・灰色の「✓」：作業完了と、その確認待ち\n・白い輪：割り当て未確定\n・「3件」のような丸：近くの予約をまとめた数\n\n顔に時計の印がある時は、名前の横の時刻にいた場所です。';
const OWN='今日の自分の予約と、道のりを見る画面です。\n\nピンを押すと、予約の時間と住所が出ます。\n\n場所は、勤務中だけ記録します。\n中抜け中と、退勤の後は記録しません。';
const mark=(d,s=16)=>{const n=el('span',{class:'rough-map-ico','aria-hidden':'true'});n.innerHTML='<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';return n;};
const ICO={clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',all:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>'};
const TRUCK='<svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true"><path fill="currentColor" d="M1.500 1h9A1.500 1.500 0 0 1 12 2.500V10H0V2.500A1.500 1.500 0 0 1 1.500 1zM13 4h3.300a1 1 0 0 1 .8.400l2.500 3.200a1 1 0 0 1 .2.600V10H13z"/><g fill="currentColor" stroke="#fff" stroke-width="1.400"><circle cx="4" cy="10.800" r="2.200"/><circle cx="15.500" cy="10.800" r="2.200"/></g></svg>';

export function roughMapView(me='',role='company_admin',query=new URLSearchParams()){
 const office=role!=='technician'||soloStaff();
 let date=/^\d{4}-\d\d-\d\d$/.test(query.get('date')||'')&&query.get('date')<=today()?query.get('date'):today(),day=null,sel=null,hover=null,ticking=0,fitted=false,byKey=false,unfolded=false;
 // The day and what is open come back with 戻る and a reload, as 予約スケジュール keeps its week.
 const address=()=>{const [path,q]=location.hash.split('?'),rest=new URLSearchParams(q);rest.delete('ai');return path+'?'+rest;},here=address(),kept=history.state?.[HIST];
 const keepShown=()=>{if(node.isConnected&&address()===here)history.replaceState({...history.state,[HIST]:{date,sel}},'');},stayed=()=>setTimeout(keepShown,50);
 const node=el('section',{class:'bookings-content rough-tool rough-cal rough-map'+(office?'':' is-own')});
 const title=el('span',{class:'rough-cal-title'});
 const go=d=>{if(d>today())d=today();if(d===date)return;date=d;sel=office?null:sel;hover=null;fitted=false;paint();keepShown();};
 const step=n=>{if(!n)return go(today());const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);go(ymd(d));};
 const titleBtn=periodButton(title,()=>pickDay({at:new Date(date+'T12:00'),today:today(),isShown:d=>ymd(d)===date,pick:d=>go(ymd(d)),back:titleBtn}));
 const [back,now,next]=stepButtons(step);
 const list=el('aside',{class:'rough-map-list','aria-label':'スタッフ'}),card=el('section',{class:'rough-map-card','data-hold':'',tabindex:'-1',hidden:true});
 const map=createMap({onChange:()=>place(),onGround:()=>{if(office)choose(null);}});
 const tool=(d,label,fn)=>button(mark(d),fn,{class:'rough-map-tool','aria-label':label,title:label});
 const tools=el('div',{class:'rough-map-tools','data-hold':''},tool(ICO.all,'全体を表示',()=>showAll()),tool(ICO.minus,'縮小',()=>map.zoomBy(1/1.6)),tool(ICO.plus,'拡大',()=>map.zoomBy(1.6)));
 map.node.append(tools,card);
 const frame=el('div',{class:'rough-map-frame'},...(office?[list]:[]),map.node);
 // The line between the people and the map, moved by hand like every other column's (14番). The list scrolls, so the line stands on the frame.
 if(office)frame.append(columnEdge(list,{name:'スタッフの一覧',key:'sukimakun-map-list-w',min:LIST_MIN,max:()=>Math.max(LIST_MIN,Math.min(LIST_MAX,frame.clientWidth-MAP_MIN)),
  set:w=>w==null?frame.style.removeProperty('--map-list'):frame.style.setProperty('--map-list',w+'px')}));
 node.addEventListener('keydown',e=>{if(['Tab','Enter',' '].includes(e.key))byKey=true;},true);node.addEventListener('pointerdown',()=>{byKey=false;},true);
 const plan=el('a',{class:'rough-side rough-map-plan',text:'予約スケジュールを表示'});
 node.append(el('div',{class:'rough-cal-bar'},back,titleBtn,next,now,plan),frame);

 const isSel=(kind,key)=>sel?.kind===kind&&sel.key===key,person=n=>day.people.find(x=>x.name===n),visit=k=>day.visits.find(v=>v.key===k),several=k=>k.split(',').map(visit).filter(Boolean);
 function choose(to,{fit=true}={}){
  // A booking opened from a number, or by a person from their own card, can go back to it.
  if(to?.kind==='visit'&&!to.from){if(sel?.kind==='heap')to.from=sel;else if(sel?.from&&sel.kind==='visit')to.from=sel.from;else if(!office)to.from={kind:'person',key:day.people[0]?.name};}
  const was=sel;sel=to;hover=null;draw();keepShown();
  if(byKey){if(sel)card.focus({preventScroll:true});else if(was)(was.kind==='person'?list.querySelector('[data-who="'+CSS.escape(was.key)+'"] .rough-map-pick'):was.kind==='visit'?pins.find(p=>p.v.key===was.key&&!p.node.hidden)?.node:null)?.focus({preventScroll:true});}
 if(sel?.kind==='person')list.querySelector('.rough-map-row.is-on')?.scrollIntoView({block:'nearest'});if(fit)focus();}
 // A cursor on a row or a mark lights both.
 const light=(kind,key,on)=>{hover=on?{kind,key}:null;lightUp();};
 function lightUp(){
  const who=hover?.kind==='person'?hover.key:'',v=['visit','heap'].includes(hover?.kind)?visit(hover.key):null;
  for(const n of node.querySelectorAll('[data-who]'))n.classList.toggle('is-lit',n.dataset.who===who||!!v&&v.names.includes(n.dataset.who));
  for(const p of pins)p.node.classList.toggle('is-lit',!!v&&p.v===v||!!who&&p.v.names.includes(who));
  map.draw();for(const m of [...faceMarks,...pins])m.node.style.zIndex=m.node.classList.contains('is-lit')?'30':'';
 }
 const lit=(n,kind,key)=>{n.addEventListener('pointerenter',()=>light(kind,key,true));n.addEventListener('pointerleave',()=>light(kind,key,false));n.addEventListener('focus',()=>light(kind,key,true));n.addEventListener('blur',()=>light(kind,key,false));return n;};

 // ── The words of a person ──
 const seenText=x=>!x.on?'':x.denied?'場所の許可なし':x.seen.how==='live'?'今ここ':x.seen.how==='lost'?hm(x.seen.t)+' から電波なし':hm(x.seen.t)+'に確認した場所';
 const whereText=x=>x.kind==='moving'&&x.now?x.now.area+' へ':x.on?x.now?.area||x.area:x.kind==='before'?'勤務 '+hm(+new Date(date+'T'+x.shift.from))+'から':x.kind==='left'&&x.punch?hm(+new Date(date+'T'+x.punch.from))+' – '+(x.punch.to?hm(+new Date(date+'T'+x.punch.to)):''):x.kind!=='away'&&x.shift?'勤務 '+hm(+new Date(date+'T'+x.shift.from))+'から':'';
 const state=x=>el('span',{class:'rough-map-state is-'+x.kind},el('i',{'aria-hidden':'true'}),x.word);
 const count=x=>'予約 '+x.mine.length+'件';

 // Where from, the way with the car on it, where to: how far along where the phone sends it, at the start where it does not say.
 const track=(x,v)=>{const there=x.now===v&&x.kind!=='moving',way=x.now===v&&!there,at=there?1:way?x.share??0:0,off=x.seen?.how==='lost'||way&&x.share==null,t=el('span',{class:'rough-map-track'+(off?' is-lost':'')+(way||there?'':' is-still'),'aria-hidden':'true'},el('i',{class:'is-from'}),el('i',{class:'is-to'}),el('b'));t.lastChild.innerHTML=TRUCK;t.style.setProperty('--at',at);
  return el('span',{class:'rough-map-way'},t,el('span',{class:'is-ends'},el('span',{text:way||there?x.from||x.area:x.area}),el('span',{text:v.area})),
   el('span',{class:'is-times'},el('span',{text:(way||there)&&x.left?hm(x.left)+' 出発':''}),x.lag?el('span',{class:'rough-map-late',text:lagText(x,v)}):null,el('span',{text:x.eta?hm(x.eta)+'ごろ着':there&&x.came?hm(x.came)+' 着':v.anytime?'時間未定':'予約 '+hm(v.t)})));};
 // Late for the booking the card shows, or, while at work on it, for the one after.
 const lagText=(x,v)=>(x.late||v===x.next||!v?'':'次の予約 ')+mins(x.lag)+'遅れ';
 const chatOf=x=>routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:dmId(me,x.name)})),callOf=x=>'tel:'+x.tel.replace(/\s/g,'');
 // One white card for each person: who it is, their state and how to reach them, then the booking they are on and the way to it. Not at
 // work, the heading over them already says their state.
 function row(x){
  const v=x.on?x.now||x.next:null,on=isSel('person',x.name),pick=()=>choose(isSel('person',x.name)?null:{kind:'person',key:x.name});
  const where=v?x.seen?.how==='lost'?'電波なし '+hm(x.seen.t):seenText(x):[whereText(x),x.on?seenText(x):x.kind==='away'?'':count(x)].filter(Boolean).join('・');
  const b=el('div',{class:'rough-map-row'+(x.on||!x.live?'':' is-off')+(on?' is-on':'')},
   el('span',{class:'is-head'},staffAvatar(x.name,32),button([el('strong',{text:x.name}),el('span',{class:'is-seen'+(lostOnWay(x)?' is-bad':'')},!x.on&&x.kind!=='away'?null:state(x),where?clipText(where,''):null,x.kind==='away'&&x.mine.length?el('span',{text:count(x)}):null,!v&&x.lag?el('span',{class:'rough-map-late',text:lagText(x,v)}):null)],pick,{class:'rough-map-pick','aria-pressed':String(on)}),
    ...(office&&x.name!==me?[el('a',{class:'rough-map-to',href:callOf(x),title:'電話','aria-label':x.name+'に電話'},icon('phone')),el('a',{class:'rough-map-to',href:chatOf(x),title:'社内チャット','aria-label':x.name+'との社内チャット'},icon('comments'))]:[])),
   v?el('span',{class:'is-top'},el('strong',{text:v.no}),clipText(v.b.name+' 様','is-client')):null,v?track(x,v):null);
  b.dataset.who=x.name;b.addEventListener('click',e=>{if(!e.target.closest('a,button'))pick();});return lit(b,'person',x.name);
 }
 // One booking in a row to press: when, whose and where, and its state unless the heading says it.
 const timeOf=v=>v.anytime?'時間未定':hm(v.t)+' – '+hm(v.end);
 const bookingRow=(v,told=true)=>lit(button([el('i',{class:'rough-map-spot is-'+v.state,'aria-hidden':'true'}),el('strong',{class:v.missed?'is-bad':'',text:timeOf(v)}),told?el('span',{class:'is-word'+(v.flag?' is-bad':''),text:v.flag||v.word}):null,clipText(v.b.name+' 様・'+v.area,'is-whose')],()=>choose({kind:'visit',key:v.key}),{class:'rough-map-book'+(isSel('visit',v.key)?' is-on':''),'aria-pressed':String(isSel('visit',v.key))}),'visit',v.key);
 // Bookings of today nobody is on, over the people: the line stays with 0, so nothing under it moves. One opens at once, more unfold.
 function openWork(){
  const l=day.live?day.visits.filter(v=>v.none):[],many=l.length>1;if(!l.length)unfolded=false;
  const press=()=>{if(!many&&!unfolded)return choose({kind:'visit',key:l[0].key});unfolded=!unfolded;drawList();list.scrollTop=0;list.querySelector('.rough-map-open-work')?.focus({preventScroll:true});};
  const inner=[el('span',{},STATE.noWho,l.length?mark(many||unfolded?ICO.down:ICO.right,13):null),el('span',{class:l.some(v=>v.missed)?'is-bad':'',text:String(l.length)})],head=l.length?button(inner,press,{class:'rough-map-part rough-map-open-work'+(unfolded?' is-open':''),...(many||unfolded?{'aria-expanded':String(unfolded)}:{})}):el('div',{class:'rough-map-part rough-map-open-work'},...inner);
  return [head,...(unfolded?[el('div',{class:'rough-map-books'},...l.map(v=>bookingRow(v,false)))]:[])];
 }
 function drawList(){
  const part=(name,l)=>l.length?[el('h2',{class:'rough-map-part'},name,el('span',{text:String(l.length)})),...l.map(row)]:[];
  const top=list.scrollTop,p=day.people,away=p.filter(x=>x.leave),rest=p.filter(x=>x.kind==='away'&&!x.leave);
  list.replaceChildren(...(soloStaff()?[]:openWork()),...(day.live?[...part('勤務中',p.filter(x=>x.on)),...part('出勤前',p.filter(x=>x.kind==='before')),...part('打刻なし',p.filter(x=>x.kind==='none')),...part('退勤済み',p.filter(x=>x.kind==='left')),...part('休み',rest),...part('欠勤・休暇',away)]
   :[...part('出勤したスタッフ',p.filter(x=>x.punch)),...part('打刻なし',p.filter(x=>!x.punch&&x.kind!=='away')),...part('休み',rest),...part('欠勤・休暇',away.filter(x=>!x.punch))]));
  if(!p.length)list.append(el('p',{class:'rough-map-empty',text:'出勤の予定なし'}));
  list.scrollTop=top;
 }

 // ── The marks ──
 let faceMarks=[],pins=[],heaps=[],start=null;
 const tag=(t,cls='')=>el('span',{class:'rough-map-tag'+cls},...[t].flat());
 const short=n=>n.split(' ')[0],came=(x,v)=>x?.events.find(e=>['here','work'].includes(e.kind)&&e.v===v);
 function drawMarks(){
  const who=sel?.kind==='person'?sel.key:'',v=sel?.kind==='visit'?visit(sel.key):null;
  faceMarks=day.people.filter(x=>x.on&&x.place).map(x=>{
   const old=x.seen.how!=='live',foot=el('span',{class:'rough-map-mark is-foot'+(who===x.name?' is-on':who?' is-dim':''),'aria-hidden':'true'},el('span',{class:'rough-map-lead'}),old?null:el('span',{class:'rough-map-halo'})),b=button([el('span',{class:'rough-map-face'},staffAvatar(x.name,34),el('i',{class:'is-'+x.kind,'aria-hidden':'true'}),old?el('span',{class:'rough-map-past','aria-hidden':'true'},mark(ICO.clock,13)):null),tag([el('b',{text:short(x.name)}),old?el('span',{class:lostOnWay(x)?'is-bad':'',text:(lostOnWay(x)&&!who?'電波なし ':'')+hm(x.seen.t)}):null],' is-who')],()=>choose({kind:'person',key:x.name}),{class:'rough-map-mark is-face'+(old?' is-old':'')+(x.seen.how==='lost'?' is-lost':'')+(who===x.name?' is-on':who?' is-dim':''),'aria-label':x.name+'：'+x.word+'・'+seenText(x)});
   b.dataset.who=x.name;return {x,pos:x.place,foot:{pos:x.place,node:foot},node:lit(b,'person',x.name)};});
  pins=day.visits.filter(v=>v.pos).map(p=>{
   // Of the person chosen: their stops, numbered in the order of the day, with when they came or the time booked.
   const mine=who?person(who):null,no=mine?mine.mine.indexOf(p)+1:0,at=no&&came(mine,p),time=p.anytime?'時間未定':hm(p.t);
   const open=p.none,b=button([el('i',{'aria-hidden':'true'},no?String(no):p.state==='done'?mark(ICO.check,10):null),tag(at?hm(at.t)+' 着':no&&time!=='時間未定'?'予約 '+time:'')],()=>choose({kind:'visit',key:p.key}),{class:'rough-map-mark is-pin is-'+p.state+(v===p?' is-on':no?' is-stop':who?' is-dim':''),'aria-label':(p.anytime?'時間未定':hm(p.t))+' '+p.b.name+' 様・'+(p.flag||p.word)});
   return {v:p,pos:p.pos,open:open||!!p.flag||p.state==='late',bad:!!p.flag||p.missed||p.state==='late',says:time+(open||p.flag?' '+(p.flag||p.word):''),node:lit(b,'visit',p.key)};});
  // Bookings at one place stand as one number (Jobber's map); near it with the cursor they are told, pressed, listed.
  heaps=Array.from({length:pins.length>>1},()=>{const h={pos:OFFICE,node:null};h.node=button([el('i'),tag('')],()=>choose({kind:'heap',key:h.l.map(p=>p.v.key).join(',')}),{class:'rough-map-mark is-heap'});const near=on=>light('heap',on?h.l[0].v.key:'',on);for(const [e,on] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])h.node.addEventListener(e,()=>near(on));return h;});
  // Where the day of the person chosen began.
  const x=who?person(who):null,first=x&&!x.denied?x.events.find(e=>e.kind==='in'):null;start=first?{pos:OFFICE,node:el('span',{class:'rough-map-mark is-start'},el('i'),tag(hm(first.t)+' 出勤'))}:null;
  map.setMarks([...faceMarks.map(f=>f.foot),...(start?[start]:[]),...pins,...heaps,...faceMarks]);
  for(const m of [...faceMarks,...pins.filter(p=>p.node.classList.contains('is-stop'))])m.w=Math.max(30,m.node.querySelector('.rough-map-tag')?.offsetWidth||0);
 }
 // What a booking near the cursor is, over everything: when, whose and where, and its state. Of a number, each of its bookings (Jobber's map).
 const tip=el('span',{class:'rough-map-tag rough-map-tip','aria-hidden':'true'});
 function showTip(){
  tip.remove();for(const m of [...pins,...heaps])m.node.classList.remove('is-told');
  if(!hover||hover.kind==='person'||sel?.kind==='person'||!office)return;
  const h=heaps.find(h=>!h.node.hidden&&h.l.some(p=>p.v.key===hover.key)),p=pins.find(p=>p.v.key===hover.key&&!p.node.hidden),m=h||p;if(!m||!h&&p.node.classList.contains('is-on'))return;
  const l=h?hover.kind==='heap'?h.l:h.l.filter(p=>p.v.key===hover.key):[p];
  tip.replaceChildren(...l.map(({v})=>el('span',{},el('i',{class:'rough-map-spot is-'+v.state}),el('b',{text:v.anytime?'時間未定':hm(v.t)}),el('span',{text:v.b.name+' 様・'+v.area}),el('em',{class:v.flag||v.missed||v.state==='late'?'is-bad':'',text:v.flag||v.word}))));
  m.node.append(tip);m.node.classList.add('is-told');
  const [W,H]=map.size,[a,b]=map.at(m.pos),x=a+(m.dx||0),y=b+(m.dy||0),w=tip.offsetWidth,t=tip.offsetHeight,right=!card.hidden&&y<card.offsetHeight+40?W-CARD_W-18:W-4,left=Math.max(4,Math.min(right-w,x-w/2)),up=y+16+t>H-4||left+w>tools.offsetLeft-4&&y+16+t>tools.offsetTop-4;
  tip.style.left=left-x+'px';tip.style.top=(up?-16-t:16)+'px';
 }
 // Set apart what would lie on top of each other: faces side by side over their places, bookings as dots, and words only for those that need someone.
 function place(){
  if(!day)return;
  const [W,H]=map.size,stop=m=>m.node.classList.contains('is-stop');
  // Faces and names lying on one another are pushed apart sideways, no further than needed, left to right as they are.
  const F=faceMarks.map(f=>{const [x,y]=map.at(f.pos);return {f,x,y,at:x};}).sort((a,b)=>a.x-b.x||a.f.x.name.localeCompare(b.f.x.name));
  // Kept whole inside the map, and off the card where the card is as low as they stand.
  const keep=a=>{const right=!card.hidden&&a.y-70<card.offsetHeight+16?W-CARD_W-18:W-4,half=Math.max(20,a.f.w/2);if(a.x<0||a.x>right||a.y<0||a.y>H)return false;const to=Math.max(half+4,Math.min(right-half,a.at)),far=Math.abs(to-a.at)>.5;a.at=to;return far;};
  const air=sel?.kind==='person'?0:6;
  const lackOf=(a,b)=>{const dy=Math.abs(a.y+a.up-b.y-b.up),low=a.y+a.up>b.y+b.up?a:b;return (dy<20?Math.max(38,(a.f.w+b.f.w)/2)+4+air:dy<52?38+Math.max(0,(low.f.w-38)/2)+3+air:dy<70+air?(low.f.w+38)/2+2+air:0)-(b.at-a.at);};
  const spread=()=>{let moved=true;for(let n=0;moved&&n<300;n++){moved=false;for(const a of F)if(keep(a))moved=true;for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],b=F[j],lack=lackOf(a,b);if(lack>.5){a.at-=lack/2;b.at+=lack/2;moved=true;}}}};
  for(const a of F)a.up=0;spread();
  // More than one row holds (six at one place beside the card): every other one of them stands a row higher.
  const tight=F.filter((a,i)=>F.some((b,j)=>i!==j&&(i<j?lackOf(a,b):lackOf(b,a))>4));if(tight.length){tight.forEach((a,i)=>{if(i%2&&a.y>146)a.up=-72;a.at=a.x;});spread();}
  const aside=document.querySelector('.vp-widget:not([hidden])')?44:0,covers=card.hidden?[]:[[W-CARD_W-12,0,CARD_W+12,card.offsetHeight+12]],boxes=[[W-152-aside,H-62,152+aside,62],...(card.hidden?[]:[[W-CARD_W-16,0,CARD_W+16,card.offsetHeight+16]])];
  for(const {f,x,y:y0,at,up} of F){const y=y0+up;f.dx=at-x;f.dy=up;f.foot.node.classList.toggle('is-beside',Math.abs(at-x)>6||!!up);f.foot.node.style.setProperty('--off',at-x+'px');f.foot.node.style.setProperty('--lead',Math.hypot(x-at,6-up)+'px');f.foot.node.style.setProperty('--up',up-6+'px');f.foot.node.style.setProperty('--turn',Math.atan2(6-up,x-at)+'rad');boxes.push([at-19,y-52,38,50],[at-f.w/2,y-70,f.w,20]);covers.push([at-20,y-48,40,40],[at-f.w/2,y-68,f.w,17]);}
  // A dot a face, a name or the card would hide steps aside to the nearest clear place.
  const aside_=(x,y,r,others,near=.12,rh=r)=>{const over=[...covers,...others],lost=([a,b])=>hiddenOf(over,[x+a-r,y+b-rh],r*2,rh*2);if(lost([0,0])<=near)return [0,0];
   const ways=[12,18,26,34,44,56,...(near?[]:[68,80])].flatMap(d=>[[0,d],[d*.7,d*.7],[-d*.7,d*.7],[d,0],[-d,0],[d*.7,-d*.7],[-d*.7,-d*.7],[0,-d],...(near?[]:[[d*.92,d*.38],[-d*.92,d*.38],[d*.38,d*.92],[-d*.38,d*.92],[d*.92,-d*.38],[-d*.92,-d*.38],[d*.38,-d*.92],[-d*.38,-d*.92]])]).filter(([a,b])=>x+a>r&&y+b>r&&x+a<W-r&&y+b<H-r);
   return ways.find(w=>!lost(w))||ways.sort((p,q)=>lost(p)-lost(q))[0]||[0,0];};
  const hits=(l,x,y,w,h)=>l.some(([a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h),tagOf=p=>p.node.querySelector('.rough-map-tag'),isOn=p=>p.node.classList.contains('is-on');
  // Round its place, the first side with room; none: null, or with least the side that covers least.
  const side=(x,y,half,w,h,over,least=false)=>{const wide=[-.5,-.25,-.75,0,-1],all=[...[0,9,18].flatMap(far=>[...wide.map(k=>[x+k*w,y+9+far]),...wide.map(k=>[x+k*w,y-9-h-far]),...[0,-.5,.5].flatMap(k=>[[x+half+2+far,y-h/2+k*h],[x-half-2-w-far,y-h/2+k*h]])])].filter(([a,b])=>a>2&&b>2&&a+w<W-2&&b+h<H-2);
   const free=all.find(([a,b])=>!hits(over,a,b,w,h));if(free||!least)return free||null;
   const lost=([a,b])=>over.reduce((n,[c,d,e,f])=>n+Math.max(0,Math.min(a+w,c+e)-Math.max(a,c))*Math.max(0,Math.min(b+h,d+f)-Math.max(b,d)),0);return all.sort((p,q)=>lost(p)-lost(q))[0]||[x-w/2,y+9];};
  const hiddenOf=(over,[a,b],w,h)=>over.reduce((n,[c,d,e,f])=>n+Math.max(0,Math.min(a+w,c+e)-Math.max(a,c))*Math.max(0,Math.min(b+h,d+f)-Math.max(b,d)),0)/(w*h);
  const say=(n,rows,key)=>{if(n.said!==key||!n.w){n.said=key;n.node.hidden=false;const t=tagOf(n);t.replaceChildren(...rows);n.w=t.offsetWidth;n.h=t.offsetHeight;}};
  const put=(n,x,y,at)=>{const t=tagOf(n);t.style.left=at[0]-x+'px';t.style.top=at[1]-y+'px';};
  const picked=sel?.kind==='person'||pins.some(stop);let dots=[];
  for(const p of pins){[p.x,p.y]=map.at(p.pos);p.dx=p.dy=0;p.node.hidden=false;p.node.classList.toggle('is-bare',!stop(p));}
  if(picked){
   // A person is chosen: only their stops speak, beside each other where two are at one place.
   const l=pins.filter(stop),near=[];for(const p of l){const h=near.find(h=>Math.hypot(h[0].x-p.x,h[0].y-p.y)<22);if(h)h.push(p);else near.push([p]);}
   for(const h of near)h.forEach((p,i)=>{p.dx=h[0].x-p.x+(i-(h.length-1)/2)*Math.max(24,...h.map(p=>p.w+4));p.dy=h[0].y-p.y;});
   for(const p of l){const [a,b]=aside_(p.x+p.dx,p.y+p.dy,11,l.filter(q=>q!==p).map(q=>[q.x+q.dx-11,q.y+q.dy-11,22,22]));p.dx+=a;p.dy+=b;}
   dots=pins.map(p=>[p.x+p.dx-9,p.y+p.dy-9,18,18]);
   for(const p of l){const x=p.x+p.dx,y=p.y+p.dy,w=p.w,h=17,at=side(x,y+2,12,w,h,[...boxes,...l.filter(q=>q!==p).map(q=>[q.x+q.dx-11,q.y+q.dy-11,22,22])],true);put(p,x,y,at);boxes.push([...at,w,h]);}
  }else{
   // Only those in sight (not past the edge, not under the card). Those on one spot, or with no room beside each other, are one number.
   const seen=pins.filter(p=>p.x>-4&&p.y>-4&&p.x<W+4&&p.y<H+4&&!(!card.hidden&&p.x>W-CARD_W-12&&p.y<card.offsetHeight+12)).sort((a,b)=>a.v.t-b.v.t);let groups=[];
   for(const p of seen){const g=isOn(p)?null:groups.find(g=>!g.l.some(isOn)&&Math.hypot(g.l[0].x-p.x,g.l[0].y-p.y)<20);if(g)g.l.push(p);else groups.push({l:[p]});}
   const mid=g=>[g.l.reduce((n,p)=>n+p.x,0)/g.l.length,g.l.reduce((n,p)=>n+p.y,0)/g.l.length],base=boxes.length,spot=g=>[g.x-g.half,g.y-(g.one?11:9),g.half*2,g.one?22:18];
   const join=(g,o)=>{o.l.push(...g.l);o.l.sort((a,b)=>a.v.t-b.v.t);groups=groups.filter(x=>x!==g);};
   for(let again=true;again;){
    again=false;boxes.length=base;for(const g of groups){g.one=g.l.length>1;[g.x,g.y]=mid(g);g.half=g.one?17:9;g.at=null;}
    // The dots first, then the numbers: moved a little where a face would cover them.
    for(const g of [...groups].sort((a,b)=>a.one-b.one)){const others=groups.filter(o=>o!==g).map(spot).map(([a,b,c,d])=>g.one?[a-8,b-8,c+16,d+16]:[a,b,c,d]),[a,b]=aside_(g.x,g.y,g.one?20:11,others,0,g.one?14:11);g.x+=a;g.y+=b;}
    // Still touching: one number.
    const near=(a,b)=>{const [x,y,w,h]=spot(a);return !a.l.some(isOn)&&!b.l.some(isOn)&&hits([spot(b)],x-3,y-3,w+6,h+6);};
    for(const g of groups){const o=groups.find(o=>o!==g&&near(o,g));if(o){join(g,o);again=true;break;}}
    if(again)continue;
    for(const g of [...groups].filter(g=>g.l.some(p=>p.open||isOn(p))).sort((a,b)=>b.l.some(isOn)-a.l.some(isOn))){
     const n=g.one?heaps[0]:g.l[0],on=g.l.some(isOn),kinds=[...new Set(g.l.filter(p=>p.open).map(p=>p.v.flag||p.v.word))],rows=on?[g.l[0].says]:kinds.map(w=>w+(g.one?' '+g.l.filter(p=>p.open&&(p.v.flag||p.v.word)===w).length:'')),key=rows.join('|')+(on?'*':'');
     g.key=key;g.rows=()=>rows.map((t,i)=>el('span',{class:(on?g.l[0].bad:g.l.some(p=>p.bad&&(p.v.flag||p.v.word)===kinds[i]))?'is-bad':'',text:t}));say(n,g.rows(),key);g.w=n.w;g.h=n.h;
     const over=[...boxes,...groups.filter(o=>o!==g).map(spot)].map(([a,b,c,d])=>[a-3,b-3,c+6,d+6]);g.at=side(g.x,g.y,g.half,g.w,g.h,over);
     // No room for its words: one number with the nearest.
     if(!g.at&&!on){const o=groups.filter(o=>o!==g&&!o.l.some(isOn)).map(o=>[o,Math.hypot(o.x-g.x,o.y-g.y)]).sort((a,b)=>a[1]-b[1])[0];if(o&&o[1]<130){join(g,o[0]);again=true;break;}}
     g.at||=side(g.x,g.y,g.half,g.w,g.h,over,true);boxes.push([...g.at,g.w,g.h]);
    }
   }
   let k=0;for(const h of heaps)h.node.hidden=true;
   for(const g of groups){
    if(!g.one){const p=g.l[0];p.dx=g.x-p.x;p.dy=g.y-p.y;if(g.at){say(p,g.rows(),g.key);put(p,p.x+p.dx,p.y+p.dy,g.at);p.node.classList.remove('is-bare');}dots.push([g.x-g.half,g.y-9,g.half*2,18]);continue;}
    const h=heaps[k++],c=h.node.classList;h.l=g.l;h.pos=g.l[0].pos;h.dx=g.x-g.l[0].x;h.dy=g.y-g.l[0].y;h.node.hidden=false;h.node.firstChild.textContent=g.l.length+'件';
    c.toggle('is-done',g.l.every(p=>p.v.over));c.toggle('is-lit',g.l.some(p=>p.node.classList.contains('is-lit')));c.toggle('is-on',sel?.kind==='heap'&&several(sel.key).some(v=>g.l.some(p=>p.v===v)));c.toggle('is-bare',!g.at);
    h.node.setAttribute('aria-label','予約 '+g.l.length+'件：'+g.l.map(p=>p.says).join('、'));for(const p of g.l)p.node.hidden=true;
    if(g.at){say(h,g.rows(),g.key);put(h,g.x,g.y,g.at);}dots.push([g.x-17,g.y-11,34,22]);
   }
  }
  if(picked)for(const h of heaps)h.node.hidden=true;
  if(start){const [x,y]=map.at(start.pos);boxes.push([x-40,y+8,80,20]);}
  map.clear([...(card.hidden?[]:[[map.size[0]-CARD_W-16,0,CARD_W+16,card.offsetHeight+16]]),...boxes,...dots]);showTip();
 }
 function drawLines(){
  const lines=[],circles=[];
  const x=sel?.kind==='person'?person(sel.key):null;
  if(x&&!x.denied){
   // Dark: the way the phone sent. Light: still to come. An Android phone says only where a button was pressed, so what it went by has no line.
   if(x.phone==='iphone')for(const l of x.legs)lines.push({points:l.line,cls:x.seen?.how==='lost'&&l.end>x.seen.t?'is-plan':'is-done'});
   // On top, the way being driven now; under it what is done, and under that what comes later.
   const now=[];if(x.leg){const l=x.leg.line;if(x.share!=null){const {done,rest}=cutAt(l,x.share);now.push({points:rest,cls:'is-plan'},{points:done,cls:'is-done'});}else now.push({points:l,cls:'is-plan'});}
   let at=x.leg?x.leg.to:x.on?x.place||x.now?.pos:null;for(const v of x.mine.filter(v=>x.live&&x.kind!=='away'&&!v.over&&v!==x.now&&v.pos)){if(at&&at!==v.pos)lines.push({points:roadBetween(at,v.pos),cls:'is-plan'});at=v.pos;}
   lines.sort((a,b)=>(b.cls==='is-plan')-(a.cls==='is-plan'));lines.push(...now);
   if(x.place)circles.push({pos:x.place,m:x.seen.m,cls:'is-'+x.seen.how});
  }
  map.setLines(lines);map.setCircles(circles);
 }

 // ── The card ──
 const line=(k,...v)=>el('div',{class:'rough-map-line'},el('span',{text:k}),el('div',{},...v));
 const visitLine=(k,no,v,...rest)=>{const b=button([el('i',{class:'rough-map-no-dot is-'+v.state,text:String(no)}),el('span',{class:'rough-map-vm'},el('span',{class:'is-when'},k?el('span',{class:'rough-map-vk',text:k}):null,el('strong',{text:(v.anytime?'時間未定':hm(v.t)+' – '+hm(v.end))})),clipText(v.b.name+' 様・'+v.area,'')),...rest.flat()],()=>choose({kind:'visit',key:v.key}),{class:'rough-map-visit'});return lit(b,'visit',v.key);};
 // When they get there, the drive, and how late.
 const etaOf=(comes,drive,late)=>[comes?el('span',{class:'rough-map-eta'},el('b',{text:hm(comes)+'ごろ着'})):null,drive!=null||late?el('span',{class:'rough-map-drive'},el('span',{text:drive!=null?'移動 '+mins(drive):''}),late?el('span',{class:'rough-map-late',text:mins(late)+'遅れ'}):null):null];
 const cardHead=(...c)=>el('header',{},...(sel?.from?[button(mark('<path d="m15 6-6 6 6 6"/>',18),()=>choose(sel.from),{class:'rough-map-x is-back','aria-label':'戻る',title:'戻る'})]:[]),...c,...(office?[button('×',()=>choose(null,{fit:false}),{class:'rough-map-x','aria-label':'閉じる'})]:[]));
 function personCard(x){
  const no=v=>x.mine.indexOf(v)+1;
  const today_=x.events.length?el('ol',{class:'rough-map-day'},...x.events.map((e,i)=>el('li',{class:'is-'+e.kind+(i===x.events.length-1&&x.on?' is-last':'')},el('time',{text:hm(e.t)}),el('i',{'aria-hidden':'true'}),el('span',{},el('b',{text:e.text}),e.v?clipText(e.v.b.name+' 様・'+e.v.area,'rough-map-sub'):null)))):el('p',{class:'rough-map-empty',text:'記録なし'});
  const nowRow=x.now?visitLine(x.kind==='moving'?'次':'今',no(x.now),x.now,...(x.kind==='moving'?etaOf(x.eta,x.wayMins,x.late):[])):null;
  const nextRow=x.next?visitLine(x.kind==='moving'?'その次':'次',no(x.next),x.next,...etaOf(x.nextLate?x.nextComes:null,x.nextMins,x.nextLate)):null;
  return [cardHead(staffAvatar(x.name,40),el('div',{class:'rough-map-name2'},el('strong',{text:x.name}),el('div',{},state(x),el('span',{class:'rough-map-seen is-'+(x.denied?'denied':x.seen?.how||'')+(lostOnWay(x)?' is-bad':''),text:x.on?seenText(x):whereText(x)})))),
   ...(office&&x.name!==me?[el('div',{class:'rough-map-acts'},el('a',{class:'rough-side',href:callOf(x),'aria-label':'電話 '+x.tel},icon('phone'),x.tel),el('a',{class:'rough-side',href:chatOf(x)},icon('comments'),'社内チャット'))]:[]),
   ...(x.live&&x.kind!=='away'?nowRow||nextRow?[el('div',{class:'rough-map-visits'},nowRow,nextRow)]:[]:x.mine.length?[el('div',{class:'rough-map-visits'},...x.mine.map((v,i)=>visitLine('',i+1,v)))]:[]),
   el('div',{class:'rough-map-scroll is-apart'},el('h3',{text:x.live?'今日の動き':'この日の動き'}),today_)];
 }
 function visitCard(v){
  const car=!v.survey&&vehicleOf(v.b.car),none=v.none,near=office&&!soloStaff()&&day.live&&!v.over&&!v.wait&&v.pos?nearOf(v,day.people):[];
  const open=button('詳細を表示',()=>openVisit(open,{b:v.b,x:{kind:v.over?'is-finished':v.flag||none||v.wait?'is-waiting':'is-done',state:v.word,range:hm(v.t)+' – '+hm(v.end)},v:{b:v.b,at:v.at,staff:v.who,car:v.b.car,len:v.len,survey:v.survey},need:v.flag?[{kind:v.flag,text:v.swap}]:[],office,paint}),{class:'rough-side rough-map-open'});
  return [cardHead(el('div',{class:'rough-map-name2'},el('strong',{text:v.b.name+' 様'}),el('div',{},el('span',{class:'rough-map-state is-v-'+v.state},el('i',{'aria-hidden':'true'}),v.word),v.flag?el('span',{class:'rough-map-late',text:v.flag}):null,v.late?el('span',{class:'rough-map-late',text:mins(v.late)+'遅れ'}):null)),open),
   el('div',{class:'rough-map-scroll'},
    line('時間',el('strong',{text:v.anytime?'時間未定':hm(v.t)+' – '+hm(v.end)})),
    line('現場',bookings.placeLink(v.b.address,v.b.name)),
    line('サービス内容',v.b.service),
    ...(office?[line('お客様',el('a',{href:customerHref(v.b.id),text:v.b.id}))]:[]),
    ...(soloStaff()||none?[]:[line('割り当て',el('span',{class:'rough-map-crew'},faces(v.who,20),v.who))]),
    ...(car?[line('車両',role==='company_admin'?el('a',{href:vehicleHref(car.id),text:car.label}):car.label)]:[]),
    ...(near.length?[el('h3',{text:'近い順'}),el('ul',{class:'rough-map-near'},...near.map(({x,before,leave,mins:n,comes,late,mine,clash,off,why})=>{
      const no=mine||clash||off;
      const li=el('li',{},staffAvatar(x.name,28),el('span',{class:'rough-map-nearwho'},el('strong',{text:x.name}),el('span',{},why?why:before?hm(leave)+' '+before.area+'発':x.seen.how==='live'?'今の場所から':hm(x.seen.t)+'に確認した場所から')),n==null||x.now===v&&x.kind!=='moving'?null:el('span',{class:'rough-map-min'},el('b',{text:'約'+mins(n)}),no?null:lostOnWay(x)&&!late?el('span',{class:'rough-map-late',text:'電波なし'}):el('span',{class:late?'rough-map-late':'rough-map-by',title:hm(comes)+'ごろ着',text:late?mins(late)+'遅れ':hm(comes)+'ごろ着'})),
       mine?el('span',{class:'rough-map-no',text:'担当'}):clash?el('span',{class:'rough-map-no',},el('span',{text:hm(clash)}),el('span',{text:'予約あり'})):off?el('span',{class:'rough-map-no',text:'勤務時間外'}):v.survey?el('span',{class:'rough-map-no'}):button('割り当て',()=>bookings.scheduleDrop(v.no,v.b.at,x.name,paint),{class:'rough-side rough-map-give'}));
      li.dataset.who=x.name;li.addEventListener('pointerenter',()=>light('person',x.name,true));li.addEventListener('pointerleave',()=>light('person',x.name,false));return li;}))]:[]))];
 }
 const heapCard=l=>[cardHead(el('div',{class:'rough-map-name2'},el('strong',{text:'予約 '+l.length+'件'}))),el('div',{class:'rough-map-scroll rough-map-books'},...l.map(v=>bookingRow(v)))];
 let cardKey='';
 function drawCard(){
  const x=sel?.kind==='person'?person(sel.key):null,v=sel?.kind==='visit'?visit(sel.key):null,h=sel?.kind==='heap'?several(sel.key):null,key=sel?sel.kind+sel.key:'';
  if(!x&&!v&&!h){card.hidden=true;card.replaceChildren();cardKey='';return;}
  const top=key===cardKey?card.querySelector('.rough-map-scroll')?.scrollTop||0:0;card.hidden=false;card.setAttribute('aria-label',x?x.name:v?v.b.name+' 様':'予約 '+h.length+'件');{const l=x?personCard(x):v?visitCard(v):heapCard(h),apart=l.at(-1).classList.contains('is-apart')?l.pop():null;card.replaceChildren(el('div',{class:'rough-map-panel'},...l),...(apart?[apart]:[]));}{const box=card.querySelector('.rough-map-scroll');box.scrollTop=key!==cardKey&&x?.live?box.scrollHeight:top;}cardKey=key;
 }

 // ── What is in sight ──
 const room=()=>({top:80,bottom:56,left:52,right:sel?CARD_W+72:52});
 function showAll(slow=true){const pts=[...faceMarks.map(f=>f.pos),...pins.map(p=>p.pos)];if(!pts.length)pts.push([-33.80,151.15],[-33.93,151.27]);map.fit(pts,{...room(),max:1.5},slow);}
 function focus(slow=true){
  const x=sel?.kind==='person'?person(sel.key):null,v=sel?.kind==='visit'?visit(sel.key):null;
  if(x){const pts=[...(x.place?[x.place]:[]),...x.mine.filter(v=>v.pos).map(v=>v.pos),...(x.denied?[]:[...x.legs.flatMap(l=>l.line),...(x.leg?x.leg.line:[])])];return pts.length?map.fit(pts,{...room(),max:2.4},slow):showAll(slow);}
  if(v?.pos){const near=day.live&&!v.over&&!v.wait&&office?nearOf(v,day.people).filter(n=>!n.why).slice(0,4).map(n=>n.x.place):day.people.filter(x=>v.names.includes(x.name)&&x.place).map(x=>x.place);const here=day.people.filter(x=>x.now===v&&x.kind!=='moving').length,wide=Math.min(170,here*34),r=room();return map.fit([v.pos,...near],{...r,top:here>4?160:r.top,left:Math.max(r.left,wide),right:Math.max(r.right,CARD_W+20+wide),max:2.4},slow);}
  if(sel?.kind==='heap')return map.fit(several(sel.key).map(v=>v.pos),{...room(),max:2.4},slow);
  showAll(slow);
 }
 function draw(){
  day=dayOn(date,me,office);if(sel&&!(sel.kind==='person'?person(sel.key):sel.kind==='heap'?several(sel.key).length:visit(sel.key)))sel=null;
  if(!office&&!sel&&day.people[0])sel={kind:'person',key:day.people[0].name};
  drawList();drawCard();drawMarks();drawLines();lightUp();
 }
 function paint(){title.textContent=periodTitle(date,date);plan.href=routeHash(role,'/calendar/',new URLSearchParams({rough:'1',view:'day',date}));now.disabled=date===today();next.disabled=date>=today();size();draw();if(!fitted&&map.size[0]){fitted=true;focus(false);}}
 // The frame ends 16px above the bottom of the first screen.
 function size(){
  if(!node.isConnected)return;const root=document.documentElement,app=document.getElementById('app'),sim=root.classList.contains('vp-sim')&&app,cs=getComputedStyle(root);
  const scale=sim?parseFloat(cs.getPropertyValue('--vp-scale'))||1:1,H=sim?parseFloat(cs.getPropertyValue('--vp-height'))||innerHeight:innerHeight,top=(frame.getBoundingClientRect().top-(sim?app.getBoundingClientRect().top:0))/scale+(sim?app.scrollTop:scrollY);
  let h=Math.max(420,Math.floor(H-top-16));frame.style.height=h+'px';
  // What the page has under the frame counts too, so the whole page does not move by a few px.
  const over=(node.getBoundingClientRect().bottom-(sim?app.getBoundingClientRect().top:0))/scale+(sim?app.scrollTop:scrollY)-H;if(over>0&&h>420)frame.style.height=Math.max(420,h-over)+'px';map.measure();
 }
 // The phones' places move on while the screen is open: only the marks, the lines and the words change, never the view.
 const tick=()=>{if(document.hidden||date!==today()||document.querySelector('dialog[open]')||card!==document.activeElement&&card.contains(document.activeElement)&&(byKey||card.matches(':hover')))return;const f=document.activeElement?.closest?.('.rough-map-row')?.dataset.who,inList=list.contains(document.activeElement);const h=hover;draw();if(h){hover=h;lightUp();}if(f&&inList)list.querySelector('[data-who="'+CSS.escape(f)+'"] .rough-map-pick')?.focus({preventScroll:true});};
 const watch=new ResizeObserver(()=>{const first=!map.size[0];size();if(first||!fitted){fitted=true;focus(false);}});
 const EVENTS=['vendor-settings','rough-shifts','rough-tasks','rough-events','rough-staff'],onChange=()=>paint(),esc=e=>{if(e.key!=='Escape'||!sel||document.querySelector('dialog[open]'))return;if(sel.from)choose(sel.from);else if(office)choose(null,{fit:false});};
 if(query.get('who')&&office)sel={kind:'person',key:query.get('who')};
 if(kept&&kept.date<=today()){date=kept.date;sel=kept.sel;}
 return {title:'地図',titleIcon:'map',headTip:headInfo(office?HEAD:OWN,'地図の説明'),node,refresh:()=>paint(),
  mount(){paint();watch.observe(node);watch.observe(map.node);EVENTS.forEach(e=>addEventListener(e,onChange));addEventListener('resize',size);addEventListener('popstate',stayed);document.addEventListener('keydown',esc);ticking=setInterval(tick,TICK);},
  dispose(){clearInterval(ticking);watch.disconnect();EVENTS.forEach(e=>removeEventListener(e,onChange));removeEventListener('resize',size);removeEventListener('popstate',stayed);document.removeEventListener('keydown',esc);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

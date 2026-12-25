// Sample only: what the phones would send (地図), and a busy day to look at the map with. In production all of it comes from the app
// (iPhone), the buttons pressed in the browser (Android) and the staff list, and this file is not there.
// ?mapday=1 opens this tab on Tuesday 8 December at 10:42 with a business's usual day of bookings, on every screen at once (予約一覧,
// 予約スケジュール, 勤怠管理 read the same records), so the map can be checked against them. ?mapday=0 goes back. Without it nothing changes.
import {TROUBLE} from './rough-map-phones.js';
const FLAG='sukimakun-map-busy';
const read=k=>{try{return sessionStorage.getItem(k);}catch{return null;}};
const asked=()=>/[?&]mapday=([01])/.exec(location.hash)?.[1]||'';
// What was entered on the usual day waits under AWAY and comes back with it; the busy day starts at 10:42 each time it is opened.
// The settings, the size shown and how screens are looked at belong to both.
const AWAY='away:',KEPT=/^sukimakun-preview-(?!settings|(rough|viewport|csplan|bkplan|ads-view)$|.*-size$)/;
function change(to){try{
  const all=Object.entries(sessionStorage),mine=all.filter(([k])=>KEPT.test(k)),other=all.filter(([k])=>k.startsWith(AWAY));
  for(const [k] of [...mine,...other])sessionStorage.removeItem(k);
  if(to)sessionStorage.setItem(FLAG,'1');else{sessionStorage.removeItem(FLAG);for(const [k,v] of other)sessionStorage.setItem(k.slice(AWAY.length),v);}
  if(to)for(const [k,v] of mine)sessionStorage.setItem(AWAY+k,v);
 }catch{/* no storage: the usual sample */}}
{const ask=asked();if(ask&&(ask==='1')!==(read(FLAG)==='1'))change(ask==='1');}
export const BUSY=read(FLAG)==='1';
// 地図 in the left menu opens the busy day (app.js); another screen of the menu goes back to the usual one, unless a booking was changed
// on the busy day: then the day stays, so that the change is seen there too. The links of 地図 itself stay on its day. The records are
// read once, so the page loads again; what is being written asks first
// (it answers beforeunload, and its own hashchange asks and comes back here after 「はい」).
let fromMenu='';
document.addEventListener('click',e=>{if(!e.target.closest?.('dialog'))fromMenu=e.target.closest?.('nav.menu a[href]')?.getAttribute('href')||'';},true);
addEventListener('hashchange',e=>{
 const menu=fromMenu&&location.hash.endsWith(fromMenu.slice(1));
 const touched=()=>Object.keys(sessionStorage).some(k=>k.startsWith('sukimakun-preview-bookings'));
 const to=asked()?asked()==='1':BUSY&&!(menu&&!/\/map\//.test(location.hash)&&!touched());
 if(to===BUSY||!dispatchEvent(new Event('beforeunload',{cancelable:true})))return;
 e.stopImmediatePropagation();addEventListener('pagehide',()=>change(to));location.reload();
});
export const sampleNow=usual=>BUSY?+new Date(2026,11,8,10,42):usual;
export const sampleToday=usual=>BUSY?'2026-12-08':usual;
const at=(hm,day='2026-12-08')=>+new Date(day+'T'+hm);

// What is wrong with a phone's place that day: 'denied' (not allowed), or since when nothing came.
if(BUSY)Object.assign(TROUBLE,{'Grace Kim|2026-12-08':{denied:true},'Noah Patel|2026-12-08':{lost:'10:26'}});

// The busy day's bookings: [name, service, price, address, start, who, car, more].
// One vehicle is never at two places at once; a cleaning takes none (-1).
const CARS=['軽トラ（AB12CD）','1トン車（EF34GH）','2トン車（JK56LM）','ユート（BC56DE）'];
const DAY=[
 ['Harvey Collins','不用品回収 1トン車',330,'12 Help Street, Chatswood, NSW 2067','08:00','Liam Walker',1,{way:['07:31','Liam Walker',25],here:[['Liam Walker','07:55']],done:['10:22','Liam Walker']}],
 ['Matilda Price','不用品回収 1トン車',330,'33 Bridge Road, Glebe, NSW 2037','11:00','Liam Walker',1,{way:['10:26','Liam Walker',30]}],
 ['Archie Ross','ハウスクリーニング 2寝室',280,'128 Oxford Street, Paddington, NSW 2021','09:00','Olivia Chen',-1,{way:['08:32','Olivia Chen',20],here:[['Olivia Chen','08:51']]}],
 ['Evie Marsh','オフィス清掃',180,'61 Bourke Street, Surry Hills, NSW 2010','13:00','Olivia Chen',-1],
 ['Hudson Lane','エアコンの取り外し・取り付け',150,'210 King Street, Newtown, NSW 2042','08:00','Noah Patel',3,{here:[['Noah Patel','07:58']],done:['10:04','Noah Patel']}],
 ['Isabel Frost','エアコンの取り外し・取り付け',150,'5 Elizabeth Street, Paddington, NSW 2021','10:45','Noah Patel',3,{way:['10:15','Noah Patel',30]}],
 ['Toby Hunt','オフィス清掃',180,'14 Jones Street, Ultimo, NSW 2007','08:00','Ethan Brooks',-1,{here:[['Ethan Brooks','07:52']],done:['10:11','Ethan Brooks']}],
 ['Willow Grant','ハウスクリーニング 2寝室',280,'55 Point Street, Pyrmont, NSW 2009','11:00','Ethan Brooks',-1,{way:['10:18','Ethan Brooks',15],here:[['Ethan Brooks','10:38']]}],
 ['Felix Ward','不用品回収 軽トラ',165,'22 Hall Street, Bondi, NSW 2026','10:45','Ava Nguyen',0,{way:['10:33','Ava Nguyen',20]}],
 ['Poppy Reed','オフィス清掃',180,'9 Darling Street, Balmain, NSW 2041','08:30','Chloe Martin',-1,{way:['08:06','Chloe Martin',20],here:[['Chloe Martin','08:27']],done:['10:09','Chloe Martin']}],
 ['Jasper Cole','不用品回収 2トン車',480,'70 Union Street, Pyrmont, NSW 2009','12:30','Chloe Martin',2],
 ['Freya Dean','ハウスクリーニング 2寝室',280,'150 Glebe Point Road, Glebe, NSW 2037','09:30','Grace Kim',-1,{here:[['Grace Kim','09:26']]}],
 ['Rory Blake','不用品回収 軽トラ',165,'8 Campbell Parade, Bondi, NSW 2026','12:30','',0],
 ['Nell Hughes','不用品回収 1トン車',330,'40 Enmore Road, Newtown, NSW 2042','15:00','',1],
 ['Dylan Shaw','オフィス清掃',180,'18 Belmont Road, Mosman, NSW 2088','08:30','Kevin Doyle',-1,{way:['08:10','Kevin Doyle',20],here:[['Kevin Doyle','08:29']],done:['10:12','Kevin Doyle']}],
 ['Lola Grant','オフィス清掃',180,'27 Willoughby Road, Crows Nest, NSW 2065','11:00','Kevin Doyle',-1,{way:['10:34','Kevin Doyle',15]}],
 ['Max Turner','不用品回収 1トン車',330,'6 Victoria Avenue, Chatswood, NSW 2067','08:30','Liam Walker',1,{way:['08:05','Liam Walker',25],here:[['Liam Walker','08:27']],done:['10:35','Liam Walker']},'2026-12-07'],
 ['Ruby Ellis','不用品回収 軽トラ',165,'44 Glebe Point Road, Glebe, NSW 2037','11:30','Liam Walker',1,{way:['11:02','Liam Walker',25],here:[['Liam Walker','11:26']],done:['12:58','Liam Walker']},'2026-12-07'],
 ['Jack Moore','ハウスクリーニング 2寝室',280,'90 Coogee Bay Road, Coogee, NSW 2034','09:00','Olivia Chen',-1,{way:['08:30','Olivia Chen',25],here:[['Olivia Chen','08:56']],done:['12:04','Olivia Chen']},'2026-12-07']];
const mail=(b,[hm,who,mins],day)=>({type:'day-of',t:at(hm,day),sentAt:at(hm,day),who,mins,files:[],subject:'まもなくお伺いします（受付番号 '+b.no+'）',text:b.name+' 様\n\n担当の'+who+'が、まもなくお伺いします。',html:'<p>担当の'+who+'が、まもなくお伺いします。</p>'});
const fmtOf=(b,x={},day)=>{const ev=[];
 if(x.way){(b.mails||=[]).push(mail(b,x.way,day));ev.push({t:at(x.way[0],day),text:x.way[1]+'が、お客様に「向かっています」を送りました（'+x.way[2]+'分後）',kind:'',stage:'fixed'});}
 for(const [who,hm] of x.here||[]){(b.arrived||=[]).push({who,t:at(hm,day)});ev.push({t:at(hm,day),text:who+' が、現場に到着しました',kind:'',stage:'fixed'});}
 if(x.done){b.fieldDone={t:at(x.done[0],day),by:x.done[1]};ev.push({t:at(x.done[0],day),text:x.done[1]+' が、現場で作業を完了しました',kind:'',stage:'done'});}
 if(ev.length)b.events=[...(b.events||[]),...ev].sort((p,q)=>p.t-q.t);return b;};
// Puts the day into the samples of 予約一覧 (BASE), before they are loaded.
export function busyBookings(base){
 if(!BUSY)return;
 DAY.forEach(([name,service,price,address,start,staff,car,x,day],i)=>{const got=at('09:00','2026-12-04')+i*18e5;
  base.push(fmtOf({no:'R-000000'+(1033+i),via:'google',id:'C-000'+(420+i),name,phone:'+61 2 5550 0'+(420+i),mail:name.toLowerCase().replace(' ','.')+'@example.com',flag:'used',markers:[],service,price,address,kind:'個人宅',got,media:[],found:'Google検索',status:'fixed',at:(day||'2026-12-08')+'T'+start,staff,car:staff&&CARS[car]||'',paid:true,
   mails:[{type:'booking-reply',t:got},{type:'payment-link',t:got+12e5},{type:'booking-fixed',t:got+72e5}]},x,day));});
 const by=no=>base.find(b=>b.no===no);
 // Cチーム, both at one address, and the day before.
 fmtOf(by('R-0000001009'),{way:['07:48','Marcus Bell',30],here:[['Marcus Bell','08:24'],['Alex Morgan','09:04']]});
 by('R-0000001030').arrived=[{who:'Kevin Doyle',t:at('09:24','2026-12-07')}];by('R-0000001030').fieldDone={t:at('11:41','2026-12-07'),by:'Kevin Doyle'};
 by('R-0000001029').arrived=[{who:'Kevin Doyle',t:at('12:55','2026-12-07')}];by('R-0000001029').fieldDone={t:at('14:36','2026-12-07'),by:'Kevin Doyle'};
}
// Kevin works that Tuesday, which is his usual day off.
export const busyDays=days=>BUSY?{...days,'Kevin Doyle|2026-12-08':{from:'08:00',to:'17:00'}}:days;
// The same day in 勤怠's records: who came, and the timer running. Names here; rough-staff.js keeps them by number.
export function busyPunches(punches){
 if(!BUSY)return punches;
 const job=(no,from)=>({kind:'job',no:'R-000000'+no,from}),done=(no,from,to)=>({kind:'job',no:'R-000000'+no,from,to});
 const day={'Alex Morgan':{from:'08:31',run:job(1009,'09:04')},'Marcus Bell':{from:'07:29',run:job(1009,'08:24')},
  'Liam Walker':{from:'07:01',parts:[done(1033,'07:55','10:22')]},'Olivia Chen':{from:'08:02',run:job(1035,'08:51')},
  'Noah Patel':{from:'07:36',parts:[done(1037,'07:58','10:04')]},'Ethan Brooks':{from:'07:32',parts:[done(1039,'07:52','10:11')],run:job(1040,'10:38')},
  'Kevin Doyle':{from:'08:02',parts:[done(1047,'08:29','10:12')]},'Ava Nguyen':{from:'09:57'},'Chloe Martin':{from:'07:58',parts:[done(1042,'08:27','10:09')],run:{kind:'break',name:'休憩',from:'10:20'}},'Grace Kim':{from:'08:33',run:job(1044,'09:26')}};
 const out={...punches,'Kevin Doyle|2026-12-07':{from:'09:01',to:'15:04',parts:[done(1030,'09:24','11:41'),done(1029,'12:55','14:36')]},
  'Liam Walker|2026-12-07':{from:'07:32',to:'15:36',parts:[done(1049,'08:27','10:35'),done(1050,'11:26','12:58')]},'Olivia Chen|2026-12-07':{from:'08:01',to:'15:02',parts:[done(1051,'08:56','12:04')]}};
 for(const [n,from,to] of [['Marcus Bell','07:29','15:31'],['Noah Patel','07:31','15:33'],['Ethan Brooks','07:28','15:30'],['Ava Nguyen','07:57','16:04'],['Chloe Martin','07:59','16:01'],['Grace Kim','08:33','16:35']])out[n+'|2026-12-07']||={from,to,parts:[]};
 for(const [n,p] of Object.entries(day))out[n+'|2026-12-08']={to:'',parts:[],...p};
 return out;
}

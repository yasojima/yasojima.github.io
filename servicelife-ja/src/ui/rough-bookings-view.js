import {el,button,select,icon,tileIcon} from './elements.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {toast,undoToast,confirmPopup,roughDialog,field,clipText,infoTip,tipText,tipButton,popupFrame,mailExample,mailForSend,mailLabel,bookingDates,bookingDateText,unpaidRule,bookingDocument,companySnapshot,gstIncluded,printDocument,fitPage,payTiming,takesUpfront,depositFor,recurringRule,invoiceRule} from './rough-settings-view.js';
import {mediaStrip,mediaDialog,mediaPanel,mediaText,mediaCounts} from './rough-media.js';
import {workingAt,STAFF,soloStaff,TEAMS} from './rough-staff.js';
import {mediumName} from './rough-ads.js';
import {parseRoute,routeHash} from '../core/router.js';
import {CARS,missingFor} from './rough-assets.js';
import {markerColor,flagName,quoteMarker} from './rough-settings-extra.js';
import {mailTestAvailable,mailTestOn,setMailTest,sendTestMail} from '../core/test-mail.js';

// Rough of 予約一覧: one booking per 受付番号, everything about it in one place.
// What the vendor has to act on is listed on the dashboard (needsAction) and
// each item opens the one booking here. Sample rows only, kept in this browser
// tab; nothing is saved on a server. Mail goes out only when the test sending
// is turned on, and only to the one test inbox the confirmation server holds.
const STATUS={pick:['日時を決める','needs'],offered:['お客様の返事待ち','waiting'],unpaid:['お客様の支払い待ち','waiting'],fixed:['予約確定','done'],done:['作業終了','finished']};
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const when=s=>{const d=new Date(s);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+d.getHours()+':'+pad(d.getMinutes());};
// The list's date and time: month, day and hour each sit in a two-digit slot so the rows line up.
const listWhen=s=>{const d=new Date(s),n=v=>el('span',{class:'rough-bk-num',text:String(v)});
 return el('span',{class:'rough-bk-listwhen','aria-label':shortWhen(s)},n(d.getMonth()+1),'/',n(d.getDate()),'（'+WEEK[d.getDay()]+'）',n(d.getHours()),':'+pad(d.getMinutes()));};
const shortWhen=s=>{const d=new Date(s);return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）'+d.getHours()+':'+pad(d.getMinutes());};
const fmt=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
// The sample's clock: buttons act as if it were this moment. Times are kept as ms.
const NOW=+new Date(2026,11,7,18,0),T=x=>+new Date('2026-'+x.replace(' ','T'));
// The words "GST included" only for a business that has applied for GST（消費税）.
const inGst=text=>gstIncluded()?text:'';
const money=n=>'$'+n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});
// day: that day's other bookings, as [time, area].
const slot=(at,day)=>({at,day});
// Who can go at that time comes from 勤怠 (rough-staff.js), so a change there shows here at once.
const onShift=at=>workingAt(at);
// The area (suburb) of an address: the part after the street.
const areaOf=a=>(a||'').split(',')[1]?.trim()||'';
const areasOf=b=>[areaOf(b.address),...(b.to?[areaOf(b.to)]:[])].filter(Boolean);
const areaText=b=>areasOf(b).join(' → ');
// Travel time between areas. Production asks a map service on the server; the
// sample works it out from rough positions of each suburb (no outside request).
const PLACES={'Balmain':[-33.858,151.179],'Bondi':[-33.891,151.263],'Chatswood':[-33.797,151.183],'Glebe':[-33.879,151.186],'Manly':[-33.797,151.285],'Newtown':[-33.897,151.179],'Paddington':[-33.884,151.231],'Parramatta':[-33.815,151.003],'Pyrmont':[-33.870,151.194],'Redfern':[-33.893,151.204],'Surry Hills':[-33.885,151.211],'Sydney':[-33.868,151.209],'Ultimo':[-33.879,151.197]};
const drive=(a,b)=>{if(a===b)return 5;const p=PLACES[a],q=PLACES[b];if(!p||!q)return null;const km=Math.hypot((p[0]-q[0])*111,(p[1]-q[1])*92.6);return Math.max(5,Math.round(5+km*2.8));};
// The vehicles come from 車両の整備 (rough-assets.js).
// Teams are made from the registered staff (in production, in 設定 › 利用者と権限). One person
// may be in more than one team. A booking is assigned to one person or one team; the vehicle is separate.
const teamOf=name=>TEAMS[name]||null;
const whoLabel=name=>teamOf(name)?name+'（'+teamOf(name).length+'人）':name;
const membersText=name=>teamOf(name).join('・')+'（'+teamOf(name).length+'人）';
// A team can be chosen only when everyone in it works at that time.
const canWork=(name,working=[])=>teamOf(name)?teamOf(name).every(p=>working.includes(p)):working.includes(name);
const whoNode=(name,cls='')=>teamOf(name)?tipText(whoLabel(name),'メンバー：'+membersText(name),cls):clipText(name,cls);
const sent=(type,t)=>({type,t});
const received=got=>[sent('booking-reply',got),sent('booking-notice',got)];
const BASE=[
 {no:'R-0000001024',via:'gbp',id:'C-000124',name:'Emma Wilson',phone:'+61 2 5550 0124',mail:'emma.wilson@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 2トン車',price:550,address:'24 Crown Street, Surry Hills, NSW 2010',kind:'個人宅',got:T('12-07 09:30'),media:[{kind:'photo',subject:'sofa'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'fridge'},{kind:'video',subject:'room',length:'0:18'}],found:'Google検索',status:'pick',slots:[slot('2026-12-14T10:00',[['9:00','Chatswood'],['14:00','Parramatta']],['Alex Morgan','Priya Nair']),slot('2026-12-15T13:00',[],['Alex Morgan']),slot('2026-12-16T09:00',[['9:00','Surry Hills']],['Priya Nair','Marcus Bell'])]},
 {no:'R-0000001023',via:'',id:'C-000123',name:'Noah Taylor',phone:'+61 2 5550 0123',mail:'noah.taylor@example.com',isNew:true,flag:'new',markers:[],service:'引っ越し 単身',price:660,address:'8 King Street, Newtown, NSW 2042',to:'12 Albion Street, Surry Hills, NSW 2010',kind:'個人宅',got:T('12-07 08:15'),media:[{kind:'photo',subject:'boxes'},{kind:'photo',subject:'desk'},{kind:'photo',subject:'wardrobe'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'stairs'},{kind:'video',subject:'stairs',length:'0:24'}],found:'SNS',status:'pick',slots:[slot('2026-12-12T09:00',[['8:00','Newtown'],['11:00','Glebe'],['15:00','Bondi']],['Marcus Bell']),slot('2026-12-13T09:00',[],['Alex Morgan']),slot('2026-12-19T11:00',[['8:00','Manly'],['14:00','Manly']],['Alex Morgan','Marcus Bell'])]},
 {no:'R-0000001022',via:'facebook',id:'C-000098',name:'Olivia Brown',phone:'+61 2 5550 0122',mail:'olivia.brown@example.com',flag:'new',markers:[],service:'不用品回収 軽トラ',price:165,address:'71 Glebe Point Road, Glebe, NSW 2037',kind:'個人宅',got:T('12-06 13:40'),media:[{kind:'photo',subject:'mattress'},{kind:'photo',subject:'boxes'}],slots:[slot('2026-12-10T10:00',[['9:00','Pyrmont'],['10:00','Ultimo'],['13:00','Glebe']],['Priya Nair']),slot('2026-12-11T10:00',[['10:00','Manly'],['14:00','Bondi']],['Priya Nair'])],found:'広告媒体',status:'offered',at:'2026-12-17T10:00',late:true,mails:[...received(T('12-06 13:40')),sent('date-confirm',T('12-06 15:05'))]},
 {no:'R-0000001021',via:'google',id:'C-000077',name:'Liam Smith',phone:'+61 2 5550 0121',mail:'liam.smith@example.com',flag:'used',markers:['キャンセル歴あり'],service:'不用品回収 1トン車',price:330,address:'5 Bay Street, Ultimo, NSW 2007',kind:'会社',got:T('12-06 14:05'),media:[{kind:'photo',subject:'desk'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'room'},{kind:'photo',subject:'stairs'}],slots:[slot('2026-12-14T09:00',[['14:00','Pyrmont']],['Alex Morgan','Priya Nair']),slot('2026-12-15T09:00',[],['Alex Morgan','Marcus Bell']),slot('2026-12-16T13:00',[['9:00','Chatswood'],['11:00','Manly']],['Priya Nair'])],found:'Google検索',status:'unpaid',at:'2026-12-14T09:00',staff:'Alex Morgan',car:CARS[1],overdue:true,mails:[...received(T('12-06 14:05')),sent('payment-link',T('12-06 14:30')),sent('payment-remind',T('12-07 17:30'))]},
 {no:'R-0000001020',via:'',id:'C-000052',name:'Charlotte Jones',phone:'+61 2 5550 0120',mail:'charlotte.jones@example.com',flag:'used',markers:[],service:'エアコンの取り外し・取り付け',price:150,address:'19 Oxford Street, Paddington, NSW 2021',kind:'個人宅',got:T('12-05 10:20'),media:[],slots:[slot('2026-12-14T14:00',[['9:00','Bondi']],['Alex Morgan','Priya Nair']),slot('2026-12-15T10:00',[],['Priya Nair']),slot('2026-12-17T14:00',[['10:00','Paddington']],['Alex Morgan'])],found:'その他（知人の紹介）',status:'fixed',at:'2026-12-14T14:00',staff:'Priya Nair',car:CARS[0],paid:true,mails:[...received(T('12-05 10:20')),sent('payment-link',T('12-05 11:00')),sent('booking-fixed',T('12-05 12:12'))]},
 {no:'R-0000001019',via:'google',id:'C-000031',name:'James Martin',phone:'+61 2 5550 0119',mail:'james.martin@example.com',flag:'used',markers:[],service:'引っ越し 2寝室',price:1320,address:'40 Miller Street, Pyrmont, NSW 2009',to:'7 Bridge Road, Glebe, NSW 2037',kind:'個人宅',got:T('12-04 16:30'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'sofa'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'wardrobe'},{kind:'photo',subject:'fridge'},{kind:'photo',subject:'boxes'},{kind:'photo',subject:'desk'},{kind:'photo',subject:'stairs'}],slots:[slot('2026-12-12T09:00',[['11:00','Balmain']],['Marcus Bell','Alex Morgan']),slot('2026-12-13T09:00',[],['Alex Morgan']),slot('2026-12-18T09:00',[],['Alex Morgan','Priya Nair'])],found:'Google検索',status:'fixed',at:'2026-12-12T09:00',paid:true,mails:[...received(T('12-04 16:30')),sent('payment-link',T('12-04 17:00')),sent('booking-fixed',T('12-04 20:41'))]},
 {no:'R-0000001018',via:'gbp',id:'C-000012',name:'Amelia White',phone:'+61 2 5550 0118',mail:'amelia.white@example.com',flag:'used',markers:['要注意'],service:'不用品回収 軽トラ',price:165,address:'3 Darling Street, Balmain, NSW 2041',kind:'個人宅',got:T('12-02 11:00'),media:[{kind:'photo',subject:'sofa'}],found:'Google検索',status:'done',at:'2026-12-06T10:00',staff:'Alex Morgan',car:CARS[0],paid:true,mails:[...received(T('12-02 11:00')),sent('payment-link',T('12-02 11:20')),sent('booking-fixed',T('12-02 13:02'))]},
 // 定期 (shown only to a vendor switched to 定期利用). The first visit came from the form with a quote; the server made
 // each later one when the visit before it had passed, and told its date and amount (next-visit).
 // Mia Clark: 2週間ごと・1回ごと. Harper Lewis: 毎週・1か月ごと. Aria Hughes: a new request, its first date not chosen yet.
 {no:'R-0000000962',series:'S-0001',n:1,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'used',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:160,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-03 09:00'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'bed'}],found:'Google検索',status:'done',at:'2026-11-12T10:00',staff:'Priya Nair',car:CARS[0],paid:true,mails:[...received(T('11-03 09:00')),sent('payment-link',T('11-03 11:00')),sent('booking-fixed',T('11-03 12:30'))]},
 {no:'R-0000000985',series:'S-0001',n:2,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'used',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-12 10:00'),media:[],found:'Google検索',status:'done',at:'2026-11-26T10:00',staff:'Priya Nair',car:CARS[0],paid:true,mails:[sent('next-visit',T('11-12 10:00')),sent('booking-fixed',T('11-23 07:00'))]},
 {no:'R-0000001016',series:'S-0001',n:3,via:'google',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'used',markers:['定期'],service:'ハウスクリーニング（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-26 10:00'),media:[],found:'Google検索',status:'unpaid',at:'2026-12-10T10:00',staff:'Priya Nair',car:CARS[0],failed:true,mails:[sent('next-visit',T('11-26 10:00'))]},
 {no:'R-0000000951',series:'S-0002',n:1,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('10-27 14:00'),media:[{kind:'photo',subject:'desk'},{kind:'photo',subject:'room'}],found:'Googleビジネスプロフィール',status:'done',at:'2026-11-05T09:00',staff:'Marcus Bell',car:CARS[1],paid:true,mails:[...received(T('10-27 14:00')),sent('payment-link',T('10-29 09:30')),sent('booking-fixed',T('10-29 10:00'))]},
 {no:'R-0000000993',series:'S-0002',n:5,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('11-26 09:00'),media:[],found:'Googleビジネスプロフィール',status:'done',at:'2026-12-03T09:00',staff:'Marcus Bell',car:CARS[1],paid:true,mails:[sent('next-visit',T('11-26 09:00'))]},
 {no:'R-0000000996',series:'S-0002',n:6,via:'gbp',id:'C-000041',name:'Harper Lewis',phone:'+61 2 5550 0141',mail:'harper.lewis@example.com',flag:'used',markers:['定期'],service:'オフィス清掃（毎週）',price:150,address:'210 Clarence Street, Sydney, NSW 2000',kind:'会社',got:T('12-03 09:00'),media:[],found:'Googleビジネスプロフィール',status:'fixed',at:'2026-12-10T09:00',staff:'Marcus Bell',car:CARS[1],paid:true,mails:[sent('next-visit',T('12-03 09:00'))]},
 {no:'R-0000001025',series:'S-0003',n:1,via:'google',id:'C-000125',name:'Aria Hughes',phone:'+61 2 5550 0125',mail:'aria.hughes@example.com',isNew:true,flag:'new',markers:['定期'],service:'ハウスクリーニング（毎週）',price:140,address:'15 Bondi Road, Bondi, NSW 2026',kind:'個人宅',got:T('12-07 10:10'),media:[{kind:'photo',subject:'room'},{kind:'photo',subject:'bed'},{kind:'photo',subject:'stairs'}],found:'Google検索',status:'pick',slots:[slot('2026-12-15T09:00',[['13:00','Bondi']]),slot('2026-12-16T13:00',[['9:00','Paddington']]),slot('2026-12-17T09:00',[])]},
 // Same name and address as Amelia White (C-000012), but a new phone and mail: by the rule (name and one of phone, mail or
 // ID) a new customer, shown in 顧客名簿 as a pair to check (Housecall Pro's Manage duplicates).
 {no:'R-0000001026',via:'google',id:'C-000126',name:'Amelia White',phone:'+61 2 5550 0126',mail:'amelia.white.home@example.com',isNew:true,flag:'new',markers:[],service:'不用品回収 1トン車',price:330,address:'3 Darling Street, Balmain, NSW 2041',kind:'個人宅',got:T('12-07 11:40'),media:[{kind:'photo',subject:'boxes'},{kind:'photo',subject:'room'}],found:'Google検索',status:'pick',slots:[slot('2026-12-17T10:00',[['9:00','Balmain']],['Alex Morgan']),slot('2026-12-18T13:00',[],['Priya Nair']),slot('2026-12-19T09:00',[['11:00','Glebe']],['Marcus Bell'])]}];
// More finished and fixed samples, so the list shows about a page (25 rows) of bookings.
const MORE=[
 ['Oliver Harris','不用品回収 軽トラ',165,'14 Darling Street, Balmain, NSW 2041','2026-12-01T08:00','Marcus Bell',0,true],
 ['Ava Thompson','引っ越し 単身',660,'9 Glebe Point Road, Glebe, NSW 2037','2026-12-02T13:00','Alex Morgan',1,true],
 ['Jack Robinson','エアコンの取り外し・取り付け',150,'31 Campbell Parade, Bondi, NSW 2026','2026-12-03T09:30','Priya Nair',0,true],
 ['Isla Walker','不用品回収 1トン車',330,'2 Victoria Avenue, Chatswood, NSW 2067','2026-12-04T15:30','Marcus Bell',1,true,()=>({giveBack:30})],
 ['William Young','ハウスクリーニング 2寝室',280,'45 Oxford Street, Paddington, NSW 2021','2026-12-05T10:00','Priya Nair',0,true,()=>({extra:60})],
 ['Grace King','不用品回収 2トン車',550,'18 Church Street, Parramatta, NSW 2150','2026-12-05T13:30','Aチーム',2,true],
 ['Henry Wright','引っ越し 2寝室',1320,'7 The Corso, Manly, NSW 2095','2026-12-08T08:30','Cチーム',2,false],
 ['Chloe Scott','不用品回収 軽トラ',165,'60 Redfern Street, Redfern, NSW 2016','2026-12-08T11:00','Priya Nair',0,false],
 ['Lucas Green','エアコンの取り外し・取り付け',150,'12 Harris Street, Pyrmont, NSW 2009','2026-12-09T09:00','Alex Morgan',0,false],
 ['Zoe Adams','不用品回収 1トン車',330,'88 King Street, Newtown, NSW 2042','2026-12-09T14:00','Marcus Bell',1,false],
 ['Thomas Baker','ハウスクリーニング 2寝室',280,'5 Crown Street, Surry Hills, NSW 2010','2026-12-10T10:30','Priya Nair',0,false],
 ['Ruby Nelson','不用品回収 2トン車',550,'27 George Street, Sydney, NSW 2000','2026-12-11T08:00','Bチーム',2,false],
 ['Ethan Carter','引っ越し 単身',660,'3 Mountain Street, Ultimo, NSW 2007','2026-12-11T13:00','Marcus Bell',1,false],
 ['Sophie Mitchell','不用品回収 軽トラ',165,'40 Hall Street, Bondi, NSW 2026','2026-12-15T09:00','Priya Nair',0,false],
 ['Max Turner','エアコンの取り外し・取り付け',150,'16 Archer Street, Chatswood, NSW 2067','2026-12-16T15:00','Alex Morgan',0,false],
 ['Lily Phillips','不用品回収 1トン車',330,'9 Belgrave Street, Manly, NSW 2095','2026-12-18T10:00','Marcus Bell',1,false,()=>({status:'cancelled',cancelBy:'customer',cancelAt:NOW-3*36e5,staff:'',car:''})],
 ['Leo Campbell','ハウスクリーニング 2寝室',280,'21 Glenmore Road, Paddington, NSW 2021','2026-12-21T11:30','Priya Nair',0,false,got=>({status:'unpaid',paid:false,mails:[...received(got),sent('payment-link',NOW-2*36e5)]})],
 ['Ella Parker','不用品回収 2トン車',550,'6 Macquarie Street, Parramatta, NSW 2150','2026-12-22T08:00','Aチーム',2,false]];
// The last item, when given, turns a row into another state: cancelled by the customer, a refund,
// an amount raised on site and asked for with an invoice, or a payment link not yet due.
// Some finished samples already have expenses (dump fees, boxes), so 経費 has rows to gather.
const EXP={'Oliver Harris':[['処分費','ゴミ処理場（Alexandria）',48]],'Ava Thompson':[['梱包資材','段ボール10枚',25]],'Isla Walker':[['処分費','ゴミ処理場（Alexandria）',86],['駐車料金','現場の前のパーキング',12]],'Grace King':[['処分費','ゴミ処理場（Parramatta）',142]]};
// The medium each extra sample came from, in turn ('' = 不明（直接）: phone, referral, no tag).
const VIA=['google','gbp','','google','flyer','facebook','google','','gbp','google','facebook','','flyer','google','gbp','','google','facebook'];
MORE.forEach(([name,service,price,address,at,staff,car,done,more=()=>({})],i)=>{
 // Received four days before the booking, but never after "now" (a later booking was received a few days ago).
 const n=1015-i,got=Math.min(+new Date(at)-4*864e5,NOW-(2*864e5+i*3*36e5)),mail=name.toLowerCase().replace(' ','.')+'@example.com';
 BASE.push({no:'R-000000'+String(n).padStart(4,'0'),id:'C-000'+(300+i),name,phone:'+61 2 5550 0'+(300+i),mail,flag:'used',markers:[],service,price,address,kind:'個人宅',got,media:[],found:'Google検索',via:VIA[i%VIA.length],
  status:done?'done':'fixed',at,staff,car:CARS[car],paid:true,mails:[...received(got),sent('payment-link',got+12e5),sent('booking-fixed',got+72e5)],
  expenses:(EXP[name]||[]).map(([item,memo,sum])=>({item,memo,t:+new Date(at)+3*36e5,sum})),...more(got)});
});
const MUTABLE=['service','cancelBy','cancelAt','unit','extra','labor','expenses','notes','papers','status','at','staff','car','paid','overdue','late','failed','refunded','mails','events','quote','final','docs','pays','signed','signImg','absent','refunds','seen','pending','chased','bad'];
const STORE='sukimakun-preview-bookings';
// What already happened to the samples, for their history (経過).
function pastEvents(b){
 const fixed=(b.mails||[]).find(m=>m.type==='booking-fixed')?.t,out=[];
 if(fixed&&b.paid)out.push({t:fixed-6e4,text:depOf(b)?'お客様の一部入金の決済が完了しました':visitN(b)>1&&seriesOf(b)?.auto?'自動の引き落としで、お客様の支払いが完了しました':'お客様の決済が完了しました',kind:'paid',stage:'pay'});
 // A visit paid ahead with the month (1か月ごと・全額前払い).
 const bill=monthAhead(b)&&visitN(b)>1?seriesOf(b).bills[keyOf(b.at)]:null;
 if(bill?.paid)out.push({t:bill.paid,text:'定期の'+monthName(keyOf(b.at))+'分（'+money(bill.sum)+'）を、'+bill.how+'で受け取りました',kind:'paid',stage:'pay'});
 if(b.staff)out.push({t:(fixed||b.got)+36e5,text:'割り当てを '+whoLabel(b.staff)+'、車両を '+(b.car||'なし')+' にしました',stage:'fixed'});
 if(b.status==='done')out.push({t:+new Date(b.at)+3*36e5,text:'作業終了にしました',kind:'done',stage:'done'});
 if(b.failed)out.push({t:NOW-36e5,text:'定期の自動引き落としに失敗しました',kind:'warn',stage:'pay'});
 if(b.overdue)out.push({t:(b.mails.find(m=>m.type==='payment-remind')?.t||NOW)-6e4,text:'決済の期日を過ぎました',kind:'warn',stage:'pay'});
 if(b.late)out.push({t:NOW-2*36e5,text:'お客様の返事の期日を過ぎました',kind:'warn',stage:'date'});
 if(b.cancelBy==='customer')out.push({t:b.cancelAt,text:'お客様が予約をキャンセルしました',kind:'warn',stage:'pay'});
 return out;
}
const DATE_MAILS=['date-confirm','quote-yes','payment-link','booking-fixed'];
// Samples where the vendor changed the amount after looking at the photos and attached a quote.
const QUOTED={'R-0000001022':220,'R-0000001019':1450,'R-0000000962':180,'R-0000000951':150};
// The samples follow the vendor's payment timing (切り替えると最初の状態に戻る).
function fresh(){return BASE.map(b=>{
 const x={mails:received(b.got),refunded:0,refunds:[],quote:null,final:null,docs:{},pays:[],signed:'',signImg:'',absent:false,...structuredClone(b)};
 if(!pre(x)){
  // 後払い: no payment before the work. A booking waiting for payment is simply fixed.
  const link=x.mails.find(m=>m.type==='payment-link');
  x.mails=x.mails.filter(m=>!['payment-link','payment-remind'].includes(m.type));
  if(x.status==='unpaid'){x.status='fixed';x.overdue=false;x.failed=false;if(visitN(x)<=1)x.mails.push(sent('booking-fixed',link?link.t:x.got+36e5));}
  // The next-visit mail already fixed a later visit of a 定期; there is nothing to confirm after it.
  if(visitN(x)>1)x.mails=x.mails.filter(m=>m.type!=='booking-fixed');
  x.paid=false;
 }
 if(QUOTED[x.no]){
  x.quote=QUOTED[x.no];x.docs.quote=issue(x.got+18e5);
  const i=x.mails.findIndex(m=>DATE_MAILS.includes(m.type)),m=x.mails[i];
  // 後払いで金額を直した時は、見積書の後に「はい」を待ってから確定する。
  if(m&&m.type==='booking-fixed'&&!pre(x)){const t=m.t-3*36e5;x.mails.splice(i,0,{...sent('quote-yes',t),files:['quote']});x.yes=m.t-6e4;}
  else if(m)m.files=['quote'];
 }
 const fixedAt=x.mails.find(m=>m.type==='booking-fixed')?.t;
 if(isRec(x))x.unit=seriesOf(x).unit||undefined;
 if(pre(x)&&x.paid){const bill=monthAhead(x)?seriesOf(x).bills[keyOf(x.at)]:null;
  x.pays.push(bill?{t:bill.paid,how:bill.how,sum:x.quote??x.price,label:'定期（'+monthName(keyOf(x.at))+'分）'}:{t:fixedAt-6e4,how:visitN(x)>1&&seriesOf(x).auto?'自動の引き落とし':'決済リンク',sum:upfrontSum(x),label:payLabel(x)});}
 // 全額前払い・1か月ごと: each month's receipt went with its payment, on the latest visit made by then.
 if(isRec(x)&&before()&&!deposit())for(const [k,bill] of Object.entries(seriesOf(x).bills))
  if(bill.paid&&x.got<=bill.paid&&!BASE.some(y=>y.series===x.series&&y.n>x.n&&y.got<=bill.paid))x.mails.push({...sent('month-receipt',bill.paid),files:['monthrc@'+k]});
 x.events=pastEvents(x);
 if(x.yes)x.events.push({t:x.yes,text:'お客様が「はい」を押しました',kind:'',stage:'date'});
 if(x.status==='done'){
  const t=+new Date(x.at)+3*36e5;x.final=(x.quote??x.price)+(x.extra||0);x.signed=x.name;
  const rest=x.final-taken(x);
  // 1か月ごと: the money moves with the month's bill, not per visit (no paper or mail of its own).
  if(monthly(x)){const k=keyOf(x.at),bill=seriesOf(x).bills[k];
   if(monthAfter(x)&&bill){x.docs.month=issue(bill.t,k);x.mails.push({...sent('month-bill',bill.t),files:['month']});
    if(bill.paid){x.pays.push({t:bill.paid,how:bill.how,sum:rest,label:'定期（'+monthName(k)+'分）'});x.events.push({t:bill.paid,text:'お客様が'+monthName(k)+'分の請求（'+money(bill.sum)+'）を、まとめて支払いました',kind:'paid',stage:'take'});
     x.mails.push({...sent('month-receipt',bill.paid),files:['monthrc@'+k]});}}
   x.paid=!!bill?.paid||monthAhead(x)&&x.paid;}
  else if(x.extra){x.paid=false;x.docs.invoice=issue(t+6e4);x.mails.push({...sent('invoice-mail',t+6e4),files:['invoice']});}
  else{
   if(rest>0){x.pays.push({t:t+3e4,how:'カード（店頭の端末）',sum:rest,label:'作業終了後'});x.events.push({t:t+3e4,text:'カード（店頭の端末）で '+money(rest)+' を受け取りました',kind:'paid',stage:'take'});}
   x.paid=true;x.docs.receipt=issue(t+6e4);x.mails.push({...sent('receipt-mail',t+6e4),files:['receipt']});
  }
  if(x.giveBack){const r=t+864e5;x.refunded=x.giveBack;x.refunds=[{t:r,sum:x.giveBack,label:'返金'}];x.events.push({t:r,text:money(x.giveBack)+' を返金しました（返金）',kind:'refund',stage:'take'});}
 }
 // An invoice past its due date: the server has marked it, and sent the follow-ups due by now.
 if(x.status==='done'&&!x.paid&&x.docs.invoice&&!monthly(x)){const due=invDue(x);
  if(dayEnd(due)<NOW){x.overdue=true;x.events.push({t:dayEnd(due),text:'請求書の支払いの期日（'+(new Date(due).getMonth()+1)+'月'+new Date(due).getDate()+'日）を過ぎました',kind:'warn',stage:'take'});
   invoiceRule().chase.forEach((n,i)=>{const at=due+n*864e5;if(at<=NOW){x.chased=i+1;x.mails.push(sent('invoice-remind',at));}});}}
 delete x.yes;delete x.extra;delete x.giveBack;return x;});}
// A document keeps the company details of the moment it was made.
const issue=(t,key)=>({t,issuer:companySnapshot(),...(key?{key}:{})});
// When the money is taken (one switch per vendor, set by us): 後払い, 一部入金 or 全額前払い.
const before=()=>takesUpfront();
const deposit=()=>payTiming()==='deposit';
// ---- 定期 (2026-12-10 本人と合意。大手〔Jobber・Housecall Pro・ServiceTitan・Simpro〕と同じ形) ----
// One series per customer who asked for 定期. Each visit is its own booking (受付番号), made by the server when the visit
// before it has passed; the series holds what they share. 1回の金額 is the first visit's quote (or the form's price) and
// changes only after the customer's 「はい」. 請求 (1回ごと／1か月ごと) is chosen per customer and starts from 設定 › 決済と請求.
// When the money is taken still follows the vendor's 支払いの時期.
const SERIES_BASE={'S-0001':{every:14,unit:'visit',auto:true},'S-0002':{every:7,unit:'month',auto:true},'S-0003':{every:7,unit:null,auto:false}};
let SERIES={};
// The month bills of the samples, as each payment timing would have them.
function freshSeries(){
 const out=Object.fromEntries(Object.entries(SERIES_BASE).map(([id,x])=>[id,{id,...x,price:null,bills:{},change:null}]));
 out['S-0002'].bills=before()&&!deposit()?{'2026-11':{t:T('10-29 10:00'),count:4,sum:600,paid:T('10-29 10:00'),how:'決済リンク'},'2026-12':{t:T('11-30 07:00'),count:5,sum:750,paid:T('11-30 07:00'),how:'自動の引き落とし'}}
  :{'2026-11':{t:T('11-30 07:00'),count:4,sum:600-(deposit()?depositFor(150):0),paid:T('12-02 11:20'),how:'決済リンク'}};
 for(const s of Object.values(out))for(const [k,x] of Object.entries(s.bills))if(x.paid)x.rc=issue(x.paid,k);
 return out;
}
const isRec=b=>!!b?.series;
const seriesOf=b=>b?.series?SERIES[b.series]:null;
const visitN=b=>b?.n||0;
const seriesBookings=id=>BOOKINGS.filter(b=>b.series===id).sort((x,y)=>x.n-y.n);
const unitOf=b=>b.unit||seriesOf(b)?.unit||recurringRule().cycle;
const UNIT_NAMES={visit:'1回ごと',month:'1か月ごと'};
const everyText=s=>({7:'毎週',14:'2週間ごと',28:'4週間ごと'})[s.every]||s.every+'日ごと';
// 1回の金額: the first visit's quote (or form price) until a change the customer said 「はい」 to.
const planPrice=s=>s.price??(f=>f?f.quote??f.price:0)(seriesBookings(s.id)[0]);
// 一部入金 is taken once, at the first visit; later visits are paid after the work (Jobber: the deposit goes on the first invoice only).
const depOf=b=>deposit()&&visitN(b)<=1;
const pre=b=>before()&&!(deposit()&&visitN(b)>1);
const monthly=b=>isRec(b)&&unitOf(b)==='month';
// 1か月ごと: paid ahead, the next month's visits together (全額前払い, as rent), or billed for the month's finished work (後払い・一部入金).
const monthAhead=b=>monthly(b)&&before()&&!deposit();
const monthAfter=b=>monthly(b)&&!monthAhead(b);
const keyOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1);};
const keyDay=t=>{const d=new Date(t);return keyOf(t)+'-'+pad(d.getDate());};
const monthName=k=>Number(k.slice(5,7))+'月';
const nextKey=k=>{const [y,m]=k.split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+pad(m+1);};
const stepDays=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return +d;};
// The visit times of a series up to the end of a month: from its first visit and how often. Each 予定を変更 (moves) keeps
// the old schedule up to its cut and starts the new one at its first visit (from).
function scheduleTo(s,start,key){
 const t0=+new Date(start),all=s.moves||[],moves=all.filter(m=>m.from>t0),out=[],prior=all.filter(m=>m.from<=t0).at(-1);
 [{from:t0,every:prior?prior.every:all[0]?.was??s.every},...moves].forEach((g,i)=>{for(let t=g.from;t<(moves[i]?.cut??Infinity)&&keyOf(t)<=key;t=stepDays(t,g.every))out.push(t);});
 return out;
}
function datesIn(s,key,from){const start=from??seriesBookings(s.id)[0]?.at;return start?scheduleTo(s,start,key).filter(t=>keyOf(t)===key):[];}
// The visit after the last one the server has made (none once the 定期 is ended): on the schedule the last one is on,
// or the first visit of a 予定を変更 that starts before that.
function nextVisit(s){
 // Visits taken off when the 定期 ended stay off; after 定期を再開 the schedule goes on from the last one kept.
 if(s.ended)return null;const last=seriesBookings(s.id).filter(x=>x.cancelBy!=='business').at(-1);if(!last?.at)return null;
 const at=+new Date(last.at),moves=s.moves||[],on=moves.filter(m=>m.from<=at).at(-1),t=stepDays(at,on?on.every:moves[0]?.was??s.every),m=moves.find(m=>m.from>at);
 return m&&t>=m.cut?m.from:t;
}
// 1か月ごと・全額前払い: the first payment takes that month's visits from the first one.
const firstMonth=(b,at=b.at)=>{const n=at?datesIn(seriesOf(b),keyOf(at),at).length:0;return {count:n,sum:round2(n*(b.quote??b.price))};};
// The day the money for a month is asked: the month before on the pay day (全額前払い), or the bill day (後払い・一部入金).
const dayOf=(k,day)=>{const [y,m]=k.split('-').map(Number),last=new Date(y,m,0).getDate();return +new Date(y,m-1,day==='end'?last:Math.min(Number(day),last),7);};
const prevKey=k=>{const [y,m]=k.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+pad(m-1);};
const billDate=k=>{const r=recurringRule();return before()&&!deposit()?dayOf(prevKey(k),r.payDay):r.billDay==='end'?dayOf(k,'end'):dayOf(nextKey(k),r.billDay);};
// The amount this booking is about: the confirmed one, else the estimate, else the price list.
// 日時を追加 with a fee counts once the customer said 「はい」. The confirmed amount (作業を終了) already holds it.
const extraSum=b=>Math.round((b.extra||[]).filter(x=>x.ok&&x.add>0).reduce((n,x)=>n+x.add,0)*100)/100;
const amount=b=>b.final??(b.quote??b.price)+extraSum(b);
// What is asked before the work: the deposit (一部入金), or the whole amount.
// 1か月ごと・全額前払い asks the first payment for the whole first month.
const upfrontSum=(b,at=b.at)=>depOf(b)?depositFor(b.quote??b.price):monthAhead(b)&&visitN(b)===1&&!taken(b)?firstMonth(b,at).sum:b.quote??b.price;
const payLabel=b=>depOf(b)?'一部入金':isRec(b)?'定期':'前払い';
const taken=b=>(b.pays||[]).reduce((n,p)=>n+p.sum,0);
// Payments for the booking itself, without the fees of added dates (日時を追加).
const baseTaken=b=>(b.pays||[]).filter(p=>!p.extra).reduce((n,p)=>n+p.sum,0);
// Added-date fees the customer agreed to pay before that date and has not paid yet. They have their own row and link.
const owedExtra=b=>Math.round((b.extra||[]).filter(x=>x.ok&&payFirst(x)&&!x.paid).reduce((n,x)=>n+x.add,0)*100)/100;
// Still to receive: the amount less what was received and not given back.
const left=b=>Math.round((amount(b)-taken(b)+(b.refunded||0))*100)/100;
// What the payment link in a mail asks for: before the work the upfront sum, after it the rest.
const dueNow=(b,at)=>b.status==='done'?Math.max(0,left(b)):upfrontSum(b,at);
const storeKey=()=>STORE+'-'+payTiming(),seriesKey=()=>STORE+'-series-'+payTiming();
function load(){
 SERIES=freshSeries();const list=fresh();
 try{const kept=JSON.parse(sessionStorage.getItem(storeKey())||'{}');for(const b of list)if(kept[b.no])for(const k of MUTABLE)if(k in kept[b.no])b[k]=kept[b.no][k];
  const ks=JSON.parse(sessionStorage.getItem(seriesKey())||'{}');for(const [id,x] of Object.entries(ks))if(SERIES[id])Object.assign(SERIES[id],x);}catch{/* storage is off: the samples start fresh */}
 return list;
}
let BOOKINGS=load();
// Each payment timing keeps its own samples, so switching shows that timing's flow.
addEventListener('vendor-settings',e=>{if(e.detail==='timing')BOOKINGS=load();});
const keep=()=>{try{sessionStorage.setItem(storeKey(),JSON.stringify(Object.fromEntries(BOOKINGS.map(b=>[b.no,Object.fromEntries(MUTABLE.map(k=>[k,b[k]]))]))));sessionStorage.setItem(seriesKey(),JSON.stringify(SERIES));}catch{/* kept until reload */}};
// Recurring bookings exist only for vendors that have 定期利用.
const visible=()=>BOOKINGS.filter(b=>!isRec(b)||vendorSetting('recurring')==='on');
const statusOf=b=>b.status==='unpaid'&&!pre(b)?'fixed':b.status;
const pill=b=>{const [text,kind]=STATUS[statusOf(b)];return el('span',{class:'rough-bk-status is-'+kind,text});};
// Payment and work are two separate marks.
function payOf(b){
 const s=statusOf(b),dep=depOf(b);
 // Cancelled: the money still held (to be refunded by hand), 返金あり once given back, otherwise —.
 if(b.status==='cancelled')return refundable(b)>0.004?(dep?['一部支払い済み','part']:['精算済み','paid']):b.refunded?['返金あり','refund']:['—',''];
 if(s==='offered'&&taken(b)>0)return dep?['一部支払い済み','part']:['精算済み','paid'];if(['pick','offered'].includes(s))return ['—',''];
 if(b.refunded)return ['返金あり','refund'];
 if(s==='unpaid')return ['未精算',b.overdue||b.failed?'unpaid':'later'];
 if(s==='fixed')return !pre(b)?['未精算','later']:dep?['一部支払い済み','part']:owedExtra(b)>0?['未精算','later']:['精算済み','paid'];
 // 1か月ごと (後払い・一部入金) waits for the monthly bill; it turns red only once that bill is overdue.
 // An invoice waits grey until its due date (Jobber's Awaiting Payment), then turns red (Past Due); 回収不能 is Bad Debt.
 return b.paid?['精算済み','paid']:b.bad?['回収不能','bad']:['未精算',(monthAfter(b)||b.docs?.invoice)&&!b.overdue?'later':'unpaid'];
}
const PAY_FILTERS=()=>deposit()?['未精算','一部支払い済み','精算済み','返金あり']:['未精算','精算済み','返金あり'];
const payTag=b=>{const [text,kind]=payOf(b);return kind?el('span',{class:'rough-bk-pay is-'+kind,text}):el('span',{class:'rough-bk-none',text});};
// An invoice's due date (Jobber's payment terms): kept on the invoice when it is sent, else counted from it.
function invDue(b){const v=b.docs?.invoice;return v?v.due??v.t+invoiceRule().due*864e5:null;}
function dayEnd(t){const d=new Date(t);d.setHours(23,59,59,999);return +d;}
const values=(b,at=b.at)=>({'請求書の金額':money(Math.max(0,left(b))),'請求書の期日':b.docs?.invoice?md(invDue(b)):'','お客様の名前':b.name,'受付番号':b.no,'受付日時':fmt(b.got),'予約日時':at?when(at):'','提案した日時':at?when(at):'','金額':money(amount(b)),'決済の金額':money(dueNow(b,at)),'請求金額':money(Math.max(0,left(b))),
 ...(b.slots?{'希望日時':b.slots.map((s,i)=>'第'+(i+1)+'希望：'+when(s.at)).join('\n')}:{}),...(isRec(b)?recValues(b):{})});
// What a 定期 visit's mails say about paying, and the month bill it went on.
function recValues(b){
 const s=seriesOf(b),k=b.at?keyOf(b.at):'',bill=b.docs?.month?s.bills[b.docs.month.key]:null,r=recurringRule();
 const pay=monthAhead(b)?(b.paid?monthName(k)+'分として、お支払い済みです。':monthName(k)+'分のお支払いで、まとめてお願いいたします。'):monthAfter(b)?monthName(k)+'分の請求で、まとめてお支払いください。'
  :pre(b)?'ご予約の'+r.lead+'日前に、'+(s.auto?'ご登録のカードから自動でお支払いいただきます。':'決済のご案内をお送りします。'):'作業の後に、その場でお支払いください。';
 return {'お支払い':pay,...(bill?{'請求の月':monthName(b.docs.month.key),'予約の回数':bill.count+'回','請求金額':money(bill.sum)}:{})};
}
// Times this booking's mails were sent, for its deadlines.
const lastSent=(b,type)=>[...(b.mails||[])].reverse().find(m=>m.type===type)?.t;
const at=t=>t?new Date(t):null;
const baseOf=b=>({offered:at(Math.max(lastSent(b,'date-confirm')||0,lastSent(b,'quote-yes')||0)||null),linked:at(lastSent(b,'payment-link')),visit:at(b.at)});
// The vendor changed the amount with a quote (後払いでは、この時だけ「はい」を待つ).
const changed=b=>b.quote!=null&&Math.abs(b.quote-b.price)>0.004;
const asksYes=b=>(lastSent(b,'quote-yes')||0)>(lastSent(b,'date-confirm')||0);
const later=b=>Math.max(NOW,...(b.mails||[]).map(m=>m.t+6e5),...(b.events||[]).map(e=>e.t+6e4));
// One line in the booking's history (経過).
const note=(b,text,kind='',stage='')=>{b.events=[...(b.events||[]),{t:later(b),text,kind,stage}];};
// The customer's markers: the automatic 見積のみ (a quote was sent and nothing is paid yet) first,
// then the ones the vendor put on.
export const marksOf=b=>{const q=quoteMarker();return [...(q&&b.flag==='new'&&(b.mails||[]).some(m=>m.files?.includes('quote'))?[q]:[]),...b.markers];};
const customerMarks=b=>[b.isNew?el('span',{class:'rough-bk-new',text:'NEW'}):null,...marksOf(b).map(m=>el('span',{class:'rough-marker is-'+markerColor(m),text:m}))];

// What the vendor must act on. Each item disappears once it is dealt with.
export function needsAction(){
 const out=[],add=(b,kind,text)=>out.push({b,kind,text});
 for(const b of visible()){
  const s=statusOf(b);
  if(b.status==='cancelled'&&!b.seen)add(b,b.cancelBy==='customer'?'お客様がキャンセル':'自動でキャンセル',(b.cancelBy==='customer'?'お客様が予約をキャンセルしました。':'催促の後も決済がなく、予約が自動でキャンセルされました。')+(refundable(b)>0.004?'受け取ったお金を返すかどうかを決めてください。':''));
  if((b.mails||[]).some(m=>m.failed))add(b,'メールの送信失敗','お客様へのメールを送れませんでした。予約の流れから、もう一度送ってください。');
  if(s==='pick')add(b,'日時を決める','お客様が希望した日時から、予約日時を決めてください。');
  if(s==='offered'&&b.late)add(b,'返事の期日切れ','提案した日時へのお客様の返事が、期日までにありませんでした。');
  if(s==='unpaid'&&b.failed&&!monthly(b))add(b,'引き落としの失敗','定期の自動引き落としに失敗しました。お金を受け取るまで訪問しません。');
  else if(s==='unpaid'&&b.overdue&&!monthly(b)&&unpaidRule()==='keep')add(b,'決済の期日切れ','催促の後も決済がありません。自動でキャンセルしない設定のため、待つか取り消すかを決めてください。');
  // A one-person business does every job itself, so there is nothing to assign.
  if(!soloStaff()&&['unpaid','fixed'].includes(s)&&!b.staff)add(b,'割り当てがまだ','割り当て（個人またはチーム）が決まっていません。');
  if(!soloStaff()&&s==='fixed')for(const x of (b.extra||[]).filter(y=>y.ok&&!y.staff))add(b,'割り当てがまだ','追加の日時（'+when(x.at)+'）の割り当てが決まっていません。');
  if(s==='done'&&!b.paid&&!b.bad&&b.docs?.invoice&&b.overdue&&!monthly(b))add(b,'請求書の期日切れ','請求書の支払いの期日（'+md(invDue(b))+'）を過ぎました。支払われない時は、「回収不能として閉じる」で閉じられます。');
  if(s==='done'&&!b.paid&&!b.bad&&!b.docs?.invoice&&!monthAfter(b))add(b,'受け取りの記録','作業は完了していますが、支払いの受け取りが記録されていません。');
  if(s==='done'&&taken(b)-(b.refunded||0)-amount(b)>0.004)add(b,'差額の返金','受け取った金額が確定金額より多いため、差額を返金してください。');
 }
 // 1か月ごと: one item per month that is late or whose automatic payment failed, on the 定期's latest booking.
 for(const [id,s] of Object.entries(SERIES)){const last=seriesBookings(id).filter(x=>x.status!=='cancelled').at(-1)||seriesBookings(id).at(-1);if(!last||!visible().includes(last))continue;
  for(const [k,x] of Object.entries(s.bills||{}))if(!x.paid&&(x.failed||x.overdue))add(last,x.failed?'引き落としの失敗':'1か月分の期日切れ',
   monthName(k)+'分の'+(x.failed?'自動の引き落としに失敗しました。お客様に決済リンクを送りました。':'支払いの期日（'+md(x.due)+'）を過ぎました。')+(monthAhead(last)?'お金を受け取るまで、その月の予約は確定しません。':''));}
 return out;
}
// Links keep the role being looked at (顧客対応 stays 顧客対応), as the sidebar's links do.
const roleNow=()=>{try{return parseRoute(location.hash).role;}catch{return 'company_admin';}};
const listLink=(q={})=>routeHash(roleNow(),'/appointments/',new URLSearchParams({rough:'1',...q}));
export const bookingHref=no=>listLink({no});
// The same sample bookings for the other new screens (シフト・経費・ダッシュボード).
export const sampleBookings=()=>visible();
export {TEAMS,teamOf,money,NOW,expensesOf,when,CARS,amount,taken,statusOf,placeLink,openDoc};

function nextText(b){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),dep=depOf(b),yes='お客様が「はい」を押すと'+(pre(b)?(dep?'一部入金の':'')+'決済リンクが自動で送信されます。':'予約が自動で確定します。');
 if(s==='offered'&&b.late)return ['お客様の返事の期日（'+d.reply+'）を過ぎました。',yes];
 if(s==='offered')return [asksYes(b)?'見積もり金額と予約日時について、お客様の返事を待っています。':'提案した日時について、お客様の返事を待っています。',yes,'返事の期日：'+d.reply];
 if(s==='unpaid'&&b.failed)return ['定期の自動引き落としに失敗しました。','お金を受け取るまで訪問しません。','支払われると予約が自動で確定します。'];
 if(s==='unpaid'&&b.overdue)return ['決済の期日を過ぎたため、催促メールを自動で送信しました。',unpaidRule()==='keep'?'自動でキャンセルしない設定です。\n待つか、取り消すかを決めてください。':'決済がない場合は'+d.stop+'ごろに自動でキャンセルされます。'];
 if(s==='unpaid')return [(dep?'一部入金（'+money(upfrontSum(b))+'）の':'')+'決済リンクを自動で送信しました。','決済が完了すると予約が自動で確定します。','決済の期日：'+d.pay];
 if(s==='fixed'&&monthAhead(b))return ['予約が確定しています。',b.paid?'代金は、'+monthName(keyOf(b.at))+'分の支払いで受け取り済みです。':'代金は、'+monthName(keyOf(b.at))+'分の支払いで、まとめて受け取ります。'];
 if(s==='fixed')return monthAfter(b)?['予約が確定しています。','支払いは、毎月決まった日に、その月の分をまとめて請求します。']:!pre(b)?['予約が確定しています。','支払いは、作業終了後にその場で受け取ります（カード・現金・振込）。']:dep?['一部入金（'+money(baseTaken(b))+'）の決済が完了し、予約が確定しています。','残り（'+money(left(b)-owedExtra(b))+'）は作業終了後に受け取ります。']:['決済が完了し、予約が確定しています。'];
 if(taken(b)-(b.refunded||0)-amount(b)>0.004)return ['作業が完了しています。','受け取った金額が、確定金額より '+money(taken(b)-(b.refunded||0)-amount(b))+' 多くなっています。','「返金」から、差額を返金してください。'];
 if(!b.paid&&monthAfter(b))return b.docs?.month?['作業が完了しています。',monthName(b.docs.month.key)+'分の請求書と決済リンクを、メールで送りました。','お客様の支払いを待っています。']:['作業が完了しています。','この予約の代金は、毎月決まった日に、その月の分をまとめて請求します。'];
 if(b.paid&&monthly(b))return ['作業が完了しています。','代金は、'+monthName(keyOf(b.at))+'分の'+(monthAhead(b)?'支払い':'請求')+'で受け取り済みです。'];
 if(!b.paid&&b.docs?.invoice)return ['作業が完了しています。','請求書と決済リンクを、メールで送りました。','お客様の支払い（'+money(left(b))+'）を待っています。','その場で受け取った時は、「受け取りを記録」から記録します。'];
 if(!b.paid)return ['作業が完了しています。','支払いの受け取りを記録してください。'];
 return ['作業が完了し、お支払いもすべて済んでいます。'];
}


// ---- quote and invoice (PDF) ----
const DOC_NAMES={quote:'見積書',invoice:'請求書',receipt:'領収書',month:'請求書（1か月分）',monthrc:'領収書（1か月分）'};
const DOC_PREFIX={quote:'Q-',invoice:'INV-',receipt:'RC-',month:'INV-',monthrc:'RC-'};
// The month a visit on 1か月ごと is paid with: its bill (後払い・一部入金) or the month of its date (全額前払い).
const monthKeyOf=b=>b.docs?.month?.key||(monthAhead(b)&&b.at?keyOf(b.at):null);
// A month's paper can name its month ('monthrc@2026-12'): under 全額前払い a month is paid while another month's visit is at hand.
const docKey=(b,k)=>{const [kind,key]=k.split('@');return [kind,key||(kind==='month'||kind==='monthrc'?monthKeyOf(b):null)];};
const docNo=(b,k)=>{const [kind,key]=docKey(b,k);return DOC_PREFIX[kind]+(key?b.series.slice(2)+'-'+key.replace('-',''):b.no.slice(2));};
const fileName=(b,k)=>DOC_NAMES[docKey(b,k)[0]]+'_'+docNo(b,k)+'.pdf';
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate());};
// The page of one document. A draft (made:null) uses the company details of now.
// An invoice takes off what was already paid; a receipt lists every payment.
function docPage(b,k,value,o={}){
 const made=o.made===undefined?b.docs?.[k]:o.made,pays=o.pays||made?.pays||b.pays||[],paid=pays.reduce((n,p)=>n+p.sum,0),more=k==='quote'?[]:(b.extra||[]).filter(x=>x.ok&&x.add>0);
 const rows=[[b.service,'1',money(value-more.reduce((n,x)=>n+x.add,0))],...more.map(x=>['追加の作業（'+md(x.at)+'）','1',money(x.add)])];
 if(k==='invoice'&&paid>0)rows.push(['お支払い済み（'+pays.map(p=>p.label).join('・')+'）','','−'+money(paid)]);
 return bookingDocument(k,{issuer:made?.issuer,no:docNo(b,k),date:ymd(made?.t||later(b)),booking:b.no,name:b.name,address:b.address+(b.to?'\n→ '+b.to:''),phone:b.phone,
  rows,subtotal:money(value),total:money(k==='invoice'?Math.max(0,value-paid):value),
  notes:k==='receipt'?[...pays.map(p=>'お支払い：'+ymd(p.t)+'　'+p.label+'（'+p.how+'）　'+money(p.sum)),...(o.refunds||made?.refunds||b.refunds||[]).map(r=>'ご返金：'+ymd(r.t)+'　'+r.label+'　−'+money(r.sum))]:k==='invoice'?['お支払い：メールの「お支払いへ進む」から、決済会社の画面でお支払いください。']:[],
  sign:k==='quote'?null:{name:o.sign??(b.absent?'立ち会いなし（お客様の確認なし）':b.signed),img:o.sign!==undefined?o.signImg||'':b.absent?'':b.signImg||''}});
}
// A month of a 定期 as lines. 後払い・一部入金: the visits on its bill, and what was paid before the bill (the 一部入金),
// which the bill takes off. 全額前払い: the month's dates the payment was for, each at its share.
function monthLines(b,k){
 const s=seriesOf(b),bill=s.bills[k],own='定期（'+monthName(k)+'分）',list=seriesBookings(b.series).filter(x=>x.docs?.month?.key===k);
 if(monthAhead(b)){const dates=datesIn(s,k).slice(-bill.count),per=round2(bill.sum/bill.count);
  return {own,list,pays:[],dep:0,total:bill.sum,lines:dates.map((t,i)=>[day(t)+'　'+b.service,'1',money(i<dates.length-1?per:round2(bill.sum-per*(dates.length-1)))])};}
 // The sample starts in the middle of a 定期: a month's earlier visits that are not in it are shown at 1回の金額.
 const gone=datesIn(s,k).filter(t=>!list.some(x=>keyDay(x.at)===keyDay(t))).slice(0,Math.max(0,(bill?.count||0)-list.length));
 const pays=list.flatMap(x=>(x.pays||[]).filter(p=>p.label!==own)),dep=round2(pays.reduce((n,p)=>n+p.sum,0)-list.reduce((n,x)=>n+(x.refunded||0),0));
 const total=round2(list.reduce((n,x)=>n+amount(x),0)+gone.length*planPrice(s));
 const lines=[...gone.map(t=>[t,day(t)+'　'+b.service,'1',money(planPrice(s))]),...list.map(x=>[+new Date(x.at),day(x.at)+'　'+x.service+'（'+x.no+'）','1',money(amount(x))])].sort((x,y)=>x[0]-y[0]).map(x=>x.slice(1));
 return {own,list,pays,dep,total,lines};
}
// One invoice, or one receipt, for a month of a 定期. The receipt is made when the month is paid (Jobber: a receipt after each
// payment, an automatic one too) and lists every payment, as the receipt of one visit does.
function monthPage(b,kind='invoice',k=monthKeyOf(b)){
 const bill=seriesOf(b).bills[k],{own,list,pays,dep,total,lines}=monthLines(b,k),head={booking:'明細のとおり',name:b.name,address:b.address,phone:b.phone,subtotal:money(total)};
 if(kind==='receipt')return bookingDocument('receipt',{...head,issuer:bill.rc?.issuer,no:docNo(b,'monthrc@'+k),date:ymd(bill.rc?.t??bill.paid),rows:lines,total:money(total),
  notes:[...pays.map(p=>'お支払い：'+ymd(p.t)+'　'+p.label+'（'+p.how+'）　'+money(p.sum)),'お支払い：'+ymd(bill.paid)+'　'+own+'（'+bill.how+'）　'+money(bill.sum),
   ...[...list.flatMap(x=>x.refunds||[]),...(bill.refunds||[])].map(r=>'ご返金：'+ymd(r.t)+'　'+(r.label?r.label+'　':'')+'−'+money(r.sum))]});
 const m=b.docs.month,rows=[...lines,...(dep>0.004?[[pays.every(p=>p.label==='一部入金')?'お支払い済み（一部入金）':'お支払い済み','','−'+money(dep)]]:[])];
 return bookingDocument('invoice',{...head,issuer:m.issuer,no:docNo(b,'month'),date:ymd(m.t),rows,total:money(round2(total-dep)),
  notes:[monthName(k)+'に作業が完了した分を、まとめてご請求します。','お支払い：メールの「お支払いへ進む」から、決済会社の画面でお支払いください。']});
}
function openDoc(b,k){
 const [kind,key]=docKey(b,k);
 if(kind==='month'||kind==='monthrc'){docLightbox(monthPage(b,kind==='month'?'invoice':'receipt',key),fileName(b,k),{print:true,tip:kind==='month'?'1か月分の請求書です。\nその月に作業が完了した予約を、1枚にまとめています。':'1か月分の領収書です。\nその月のお支払いを、1枚にまとめています。\n発行者の欄は、この書類を作った時の会社情報です。'});return;}
 docLightbox(docPage(b,k,k==='quote'?b.quote:b.final),fileName(b,k),{print:true,tip:'発行者の欄は、この書類を作った時の会社情報です。\n後で会社情報を変えても、この書類は変わりません。\n本番では、サーバーがこの形のPDFを作り、メールに自動で添付します。'});
}
const docButton=(b,k)=>button([icon('file-pdf'),' '+DOC_NAMES[k]],()=>openDoc(b,k),{class:'rough-bk-pdf'});
// The mail as the customer gets it, with its attachments listed under the subject.
function mailWith(b,type,files,base=baseOf(b),vals=values(b),clickable=true,html=''){
 const kept=html?Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild:null,sheet=kept||mailExample(type,vals,base,!!files?.includes('quote'));
 if(files?.length)sheet.querySelector('.rough-mail-head')?.append(el('div',{class:'rough-mail-attach'},icon('paperclip'),'添付：',
  files.map(k=>clickable?button(fileName(b,k),()=>openDoc(b,k),{class:'rough-link-button'}):el('span',{text:fileName(b,k)}))));
 return sheet;
}
// Optional: the vendor looks at the photos and videos, changes the amount if the work needs it,
// and attaches a quote to the mail sent when the date is chosen.
// The small A4 beside a form: a press opens it in the PDF viewer. It is the last look before the mail goes out.
// A form beside the document it makes. In the quote dialog (is-wide), on a screen tall enough the page grows
// (whole page still in view) and the dialog widens with it, toward 6 parts document to 4 parts form.
const DOCSPLIT_WIDTH='max(840px, calc(var(--docsplit-doc) * 5 / 3 + 80px))';
function zoomable(slot,file){
 const open=()=>{const page=slot.querySelector('.rough-doc-fit')?.firstElementChild;if(page)docLightbox(page,file());};
 Object.assign(slot,{tabIndex:0,onclick:open,onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}}});
 slot.classList.add('rough-doc-zoom');slot.setAttribute('role','button');slot.setAttribute('aria-label','書類を大きく見る');
 return slot;
}
// The PDF viewer, laid out as Gmail and Google Drive open an attached PDF: the page alone on a dark screen,
// the file name, zoom and print at the top. A press beside the page closes it.
const VIEWER_ICONS={close:'<path d="M6 6l12 12M18 6L6 18"/>',print:'<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'};
const viewerIcon=k=>{const s=el('span',{class:'rough-viewer-icon','aria-hidden':'true'});s.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+VIEWER_ICONS[k]+'</svg>';return s;};
const ZOOMS=[.5,.75,1,1.25,1.5,2];
function docLightbox(page,file,{print=false,tip=''}={}){
 const copy=page.cloneNode(true);copy.style.zoom='';
 const stage=el('div',{class:'rough-viewer-stage'},el('div',{class:'rough-viewer-sheet'},copy)),pct=el('span',{class:'rough-viewer-pct'});
 const tool=(k,label,fn)=>button(viewerIcon(k),fn,{class:'rough-viewer-tool','aria-label':label,title:label});
 // The whole page always fits the height: the controls sit in the top bar, so nothing takes room below.
 let fit=1,scale=0,moved=false;
 const fitButton=tool('fit','ページ全体を表示',()=>{scale=fit;moved=true;apply();});
 const apply=()=>{copy.style.zoom=String(scale);pct.textContent=Math.round(scale*100)+'%';fitButton.disabled=Math.abs(scale-fit)<.001;stage.dataset.zoomed=scale>fit+.001?'1':'';};
 const step=up=>{const next=up?ZOOMS.find(z=>z>scale+.001):[...ZOOMS].reverse().find(z=>z<scale-.001);if(next){scale=next;moved=true;apply();}};
 const measure=()=>{copy.style.zoom='1';fit=Math.min((stage.clientWidth-32)/copy.offsetWidth,(stage.clientHeight-32)/copy.offsetHeight,1);if(!moved)scale=fit;apply();};
 const node=el('dialog',{class:'rough-viewer','aria-label':file});
 node.append(el('div',{class:'rough-viewer-bar'},
   el('span',{class:'rough-viewer-left'},tool('close','閉じる',()=>node.close()),el('span',{class:'rough-viewer-type',text:'PDF'}),el('span',{class:'rough-viewer-name',text:file})),
   el('span',{class:'rough-viewer-zoom'},el('span',{class:'rough-viewer-pages',text:'1 / 1'}),el('span',{class:'rough-viewer-sep'}),tool('minus','縮小',()=>step(false)),pct,tool('plus','拡大',()=>step(true)),el('span',{class:'rough-viewer-sep'}),fitButton),
   el('span',{class:'rough-viewer-right'},tip?infoTip(tip,'この書類の説明'):null,print?button([viewerIcon('print'),'印刷・PDFで保存'],()=>printDocument(copy),{class:'rough-viewer-tool rough-viewer-wide'}):null)),
  stage);
 // Zoom at a point, keeping that point under the pointer: a click on the page (the magnifier),
 // a pinch on a trackpad (ctrl + wheel). A drag on an enlarged page moves it.
 const zoomAt=(next,x,y)=>{const r=copy.getBoundingClientRect(),fx=(x-r.left)/r.width,fy=(y-r.top)/r.height;
  scale=Math.min(3,Math.max(.25,next));moved=true;apply();
  const n=copy.getBoundingClientRect(),st=stage.getBoundingClientRect();
  stage.scrollLeft+=n.left+fx*n.width-x;stage.scrollTop+=n.top+fy*n.height-y;};
 const big=()=>scale>fit+.001;
 let press=null;
 copy.addEventListener('pointerdown',e=>{if(e.button)return;press={x:e.clientX,y:e.clientY,l:stage.scrollLeft,t:stage.scrollTop,drag:false};copy.setPointerCapture(e.pointerId);});
 copy.addEventListener('pointermove',e=>{if(!press)return;const dx=e.clientX-press.x,dy=e.clientY-press.y;if(!press.drag&&Math.hypot(dx,dy)>4&&big()){press.drag=true;stage.dataset.dragging='1';}
  if(press.drag){stage.scrollLeft=press.l-dx;stage.scrollTop=press.t-dy;}});
 copy.addEventListener('pointerup',e=>{const p=press;press=null;stage.dataset.dragging='';if(!p||p.drag)return;
  if(big()){scale=fit;apply();}else zoomAt(Math.min(2,Math.max(1.5,fit*2)),e.clientX,e.clientY);});
 copy.addEventListener('pointercancel',()=>{press=null;stage.dataset.dragging='';});
 stage.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();zoomAt(scale*Math.exp(-e.deltaY*.01),e.clientX,e.clientY);},{passive:false});
 stage.addEventListener('click',e=>{if(e.target===stage)node.close();});
 node.addEventListener('keydown',e=>{if(e.key==='+'||e.key===';'||e.key==='=')step(true);else if(e.key==='-')step(false);else if(e.key==='0'){scale=fit;moved=true;apply();}});
 const watch=new ResizeObserver(measure);
 node.addEventListener('close',()=>{watch.disconnect();node.remove();},{once:true});
 document.body.append(node);node.showModal();watch.observe(stage);
}
function quoteDialog(b,redraw,then){
 const input=el('input',{type:'number',min:'0.01',step:'0.01'});input.value=String(b.quote??b.price);
 const f=field('見積もりの金額（$'+inGst('・GST込み')+'）',input,292,el('p',{class:'root-setting-help',text:'予約フォームの金額：'+money(b.price)+'（'+b.service+'）'}));
 const preview=el('div',{class:'rough-preview-slot'});
 const sync=()=>{f.setError('');const v=Number(input.value);preview.replaceChildren(fitPage(docPage(b,'quote',v>0?v:0,{made:null})));};input.addEventListener('input',sync);sync();
const first=b.quote==null;
 const dlg=roughDialog(first?'見積書を添付':'見積書の金額を編集',el('div',{class:'rough-docsplit is-wide'},el('div',{class:'rough-form rough-docsplit-main'},
  el('h3',{text:'お客様が提出された参考資料（IMAGE・VIDEO）'}),mediaPanel(b.media,b.name+' 様の写真・動画'),f),
  el('aside',{class:'rough-docsplit-doc'},el('h3',{text:'添付する見積書（PDF）'}),zoomable(preview,()=>fileName(b,'quote')))),{width:DOCSPLIT_WIDTH,quietOnTop:true,saveLabel:first?'見積書を添付':'金額を保存',tip:'写真・動画を見て、作業の内容に合わせて金額を直します。\n（例：通路から運べず、窓から運び出す場合）\n\n日時を確定すると、お客様に2通のメールが自動で届きます。\n1通目：「見積書の送付」（この見積書を添付）\n2通目：日時のメール'+(before()?'':'\n\n金額を直した時は、お客様が「はい」を押してから、予約が確定します。')+(isRec(b)?'\n\n定期のご依頼です。\nこの金額が、2回目からの1回の金額になります。':''),onSave(){
  const v=Number(input.value);
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  b.quote=Math.round(v*100)/100;b.docs={...b.docs,quote:issue(later(b))};if(first)justAttached=b.no;note(b,first?'見積書（'+money(b.quote)+'）を添付しました':'見積書の金額を '+money(b.quote)+' に直しました','','date');redraw();
  if(!first)toast('見積書の金額を保存しました');if(then)setTimeout(then);}});
}
// With a quote attached, its own mail (with the PDF) goes just before the date mail.
// Returns the time for the date mail: a minute after the quote mail, or now.
// The mails go out at the moment the vendor decides (t), so the dates shown before
// deciding match the mails sent. Returns the time of the date mail.
// One mail: with a quote attached, the date mail carries it (2026-12-10 本人「1通で収めればいい」).
const sendDate=(b,quoted,t,type)=>quoted?logWith(b,t,type,['quote']):log(b,t,type);
const QUOTE_FILES=quoted=>quoted?['quote']:[];
// The date dialogs are the mail being written: 見積書を添付 (footer left, only for a vendor who gives
// quotes) opens the quote dialog over it; once attached, the quote shows as an attachment above the
// mails, as in Gmail. Pressing it changes the amount, × takes it off. Both reopen the dialog with what
// was typed (again.then).
let justAttached=null;
// After 「いいえ」 on the missing-quote question the icon hops a few times to show where to attach; it stays still otherwise (2026-12-10 本人).
let nudgeQuote=null;
const nudge=node=>{if(!node)return;node.classList.remove('is-nudge');void node.offsetWidth;node.classList.add('is-nudge');};
// With quotes on, every booking carries one: there is no going on without it (2026-12-10 本人「添付しないっていう選択肢はない」).
const missingQuote=b=>quoteOn()&&b.quote==null&&visitN(b)<=1;
const askQuote=()=>confirmPopup('見積書が未添付です',[],{ok:'戻る',extra:el('div',{class:'rough-nopdf'},el('span',{class:'rough-nopdf-art'},docArt('quote',72),el('span',{class:'rough-bk-pdfbadge is-warn','aria-hidden':'true',text:'!'})),el('p',{text:'見積書を添付してください。'}))});
const quoteOn=()=>vendorSetting('quote')==='on';
const reopen=(e,again)=>{const under=e.currentTarget.closest('dialog');return ()=>{under.close();again.then();};};
// One place for the quote: ＋ before it is attached, ✓ after; pressing it opens the quote either way.
const svgEl=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
// The ✓ draws itself after the icon lands: a ring goes around, fills, then the tick is drawn (2026-12-10 本人).
const doneMark=()=>{const s=svgEl('svg',{viewBox:'0 0 20 20','aria-hidden':'true'});s.append(svgEl('circle',{class:'rough-ok-fill',cx:10,cy:10,r:10}),svgEl('circle',{class:'rough-ok-ring',cx:10,cy:10,r:8.8,pathLength:1,transform:'rotate(-90 10 10)'}),svgEl('path',{class:'rough-ok-tick',d:'M5.6 10.3l2.9 2.9 5.9-6',pathLength:1}));return s;};
function attachment(b,again){
 if(!quoteOn())return null;
 const on=b.quote!=null,fresh=on&&justAttached===b.no,hint=!on&&nudgeQuote===b.no;justAttached=null;nudgeQuote=null;
 const say=on?'添付した見積書（押すと金額を直せます）':'見積書を添付する';
 return el('div',{class:'rough-attach-row'},
  button([docArt('quote',40),on?el('span',{class:'rough-bk-pdfbadge is-on is-drawn'},doneMark()):el('span',{class:'rough-bk-pdfbadge',text:'+'})],e=>quoteDialog(b,again.redraw,reopen(e,again)),{class:'rough-bk-pdfmark rough-attach'+(fresh?' is-new':'')+(hint?' is-nudge':''),'aria-label':say,title:say}),
  el('span',{class:'rough-attach-said'+(on?'':' is-off')+(fresh?' is-new':''),text:on?'見積書を添付しました':'見積書を添付'}));
}

// ---- actions on one booking (each one ends in redraw) ----
// A sent mail keeps a copy of itself as sent (company details and signature of that moment).
const copyOf=(b,type,t,extra={},base={},quote=false)=>mailExample(type,{...values(b),...extra},{...baseOf(b),...base,...(type==='payment-link'?{linked:new Date(t)}:{}),...(['date-confirm','quote-yes','plan-change'].includes(type)?{offered:new Date(t)}:{})},quote).outerHTML;
// While a step can still be taken back, its mails wait; they go out when the wait is over.
let held=null;
const sendOut=fn=>{if(held)held.push(fn);else fn();};
// A step that mails the customer waits 10 minutes before the server sends (2026-12-08 本人): a slip is noticed in that
// time and taken back from the step's line, where the wait stays shown until it ends. There is no send-now button:
// the server sends each mail once, and only a failed send shows a retry. The sample has no clock that runs 10 minutes;
// its 見本の操作 ends the wait, sent or failed.
const MAIL_WAIT=6e5;
const SENDS=new Map(); // test-mail sends waiting, by booking (this tab only)
// at: when the held mails actually leave (the end of the wait, or the moment a later step sends them).
function release(b,ok=true,at=b.pending?.until){
 if(!b.pending)return;
 for(const m of b.mails||[])if(m.wait){delete m.wait;if(ok)m.sentAt=at;else m.failed=true;}
 delete b.pending;const fns=SENDS.get(b.no)||[];SENDS.delete(b.no);if(ok)fns.forEach(f=>f());
}
// Remember the booking just before a step that moves it on, and start holding that step's mails.
const snapOf=b=>structuredClone(Object.fromEntries(MUTABLE.map(k=>[k,b[k]])));
const hold=b=>{held=[];return {b,was:snapOf(b),series:isRec(b)?structuredClone(seriesOf(b)):null};};
// Other visits the step changed (定期を終える takes them off): back only if nothing changed them since.
const putBack=list=>{for(const [no,was,now] of list||[]){const y=BOOKINGS.find(x=>x.no===no);if(y&&same(snapOf(y),now))Object.assign(y,was);}};
// A 定期 is shared by its visits: only what this step changed in it goes back (series = before the step, after = just
// after it). What was changed since, from another visit of the same customer, stays.
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function restore(b,was,series,after){
 Object.assign(b,was);const s=seriesOf(b);if(!series||!s)return;
 if(!after){SERIES[b.series]=structuredClone(series);return;}
 for(const k of new Set([...Object.keys(series),...Object.keys(after)]))if(k!=='bills'&&!same(series[k],after[k])&&same(s[k],after[k]))s[k]=structuredClone(series[k]);
 for(const k of new Set([...Object.keys(series.bills||{}),...Object.keys(after.bills||{})]))if(!same(series.bills?.[k],after.bills?.[k])&&same(s.bills[k],after.bills?.[k])){if(series.bills?.[k]===undefined)delete s.bills[k];else s.bills[k]=structuredClone(series.bills[k]);}
}
// After the step: with mails, the 10-minute wait on the step's line; without, 15 seconds of 元に戻す in the corner.
function offerUndo(mark,redraw,text){
 const fns=held||[];held=null;const b=mark.b,fresh=(b.mails||[]).slice((mark.was.mails||[]).length),after=mark.series?structuredClone(seriesOf(b)):null,others=(mark.others||[]).map(([y,was])=>[y.no,was,snapOf(y)]);
 if(!fresh.length){undoToast(text,{onUndo:()=>{restore(b,mark.was,mark.series,after);putBack(others);redraw();toast('受付番号 '+b.no+'：元に戻しました');}});return;}
 // A step that mails while another still waits: the earlier one is sent now, as the new step stands on it.
 if(b.pending){release(b,true,fresh[0].t);mark.was.pending=undefined;for(const m of mark.was.mails||[])delete m.wait;}
 const stage=b.events?.at(-1)?.stage||'date';for(const m of fresh){m.wait=true;m.from=stage;}
 b.pending={stage,until:fresh[0].t+MAIL_WAIT,text:text.replace(/^受付番号 \S+：/,''),was:mark.was,series:mark.series,after,...(others.length?{others}:{})};
 SENDS.set(b.no,fns);redraw();toast(text+'（お客様へのメールは10分後に送ります）');
}
async function takeBack(b,redraw){
 const p=b.pending;if(!p)return;
 const also=b.staff&&b.staff!==p.was.staff?['その後に決めた割り当ても、元に戻ります。']:[];
 if(!await confirmPopup('取り消しの確認',['「'+p.text+'」を取り消しますか？','お客様へのメールは送られません。',...also]))return;
 restore(b,p.was,p.series,p.after);putBack(p.others);delete b.pending;SENDS.delete(b.no);redraw();toast('受付番号 '+b.no+'：取り消しました（メールは送っていません）');
}
// Only after the server reports a failed send; the button stays off until the answer comes.
function resend(b,redraw){
 for(const m of b.mails||[])if(m.failed){delete m.failed;m.sending=true;}
 redraw();setTimeout(()=>{for(const m of b.mails||[])delete m.sending;redraw();toast('受付番号 '+b.no+'：お客様へのメールを送りました');},900);
}
const mailState=m=>m.wait?'（送信待ち）':m.sending?'（送信中）':m.failed?'（送信できませんでした）':'';
const log=(b,t,...types)=>{b.mails=[...(b.mails||[]),...types.map(x=>({...sent(x,t),html:copyOf(b,x,t)}))];if(mailTestOn())for(const type of types)sendOut(()=>testSend(b,type));};
// One mail with PDFs attached by the server (the attachment is not a separate step).
// The sample mails were sent before this screen opened: they get their copy the first time they are shown.
const copySamples=()=>{for(const b of BOOKINGS)for(const m of b.mails||[])if(!m.html)m.html=copyOf(b,m.type,m.t);};
const logWith=(b,t,type,files,extra={},base={})=>{b.mails=[...(b.mails||[]),{...sent(type,t),files,html:copyOf(b,type,t,extra,base,files.includes('quote'))}];if(mailTestOn())sendOut(()=>testSend(b,type,files,extra,base));};
async function testSend(b,type,files=[],extra={},base={}){
 const m=mailForSend(type,{...values(b),...extra},{...baseOf(b),...base},files.includes('quote'));if(files.length)m.text+='\n\n添付：'+files.map(k=>fileName(b,k)).join('、')+'（試験送信では、PDFは付きません）';
 const result=await sendTestMail({...m,to:b.name+' <'+b.mail+'>'});
 toast(result.ok?'「'+mailLabel(type)+'」を試験用の受信アドレスに送りました':'試験送信できませんでした：'+result.reason);
}
async function choose(b,s,redraw){
 const quoted=b.quote!=null,ask=!pre(b)&&changed(b),dep=depOf(b),next=pre(b)?'payment-link':ask?'quote-yes':'booking-fixed';
 const lines=[when(s.at)+' で日時を確定しますか？',
  pre(b)?(dep?'一部入金の':'')+'決済が完了すると、予約が確定します。':ask?'お客様が「はい」を押すと、予約が確定します。':'このまま予約が確定します。'];
 const tip=['「はい」を押すと、お客様に「'+mailLabel(next)+'」のメールが自動で届きます。',
  quoteOn()?'見積書を添付すると、同じメールに付いて届きます。':'',
  ask?'見積書で金額を直したため、お客様の「はい」を待ってから確定します。':''].filter(Boolean).join('\n');
 const again={redraw,then:()=>choose(b,s,redraw)};
 if(!await confirmPopup('予約日時の確認',lines,{go:true,tip,extra:el('div',{},attachment(b,again),mailWith(b,next,QUOTE_FILES(quoted),{...baseOf(b),linked:new Date(later(b)),offered:new Date(later(b)),visit:new Date(s.at)},values(b,s.at)))}))return;
 if(missingQuote(b)){await askQuote();nudgeQuote=b.no;return choose(b,s,redraw);}
 const mark=hold(b),t=later(b);note(b,'予約日時を '+when(s.at)+' に確定しました','','date');b.at=s.at;if(isRec(b)&&!b.unit){b.unit=unitOf(b);if(!seriesOf(b).unit)seriesOf(b).unit=b.unit;}b.status=pre(b)?'unpaid':ask?'offered':'fixed';b.late=false;sendDate(b,quoted,t,next);redraw();
 offerUndo(mark,redraw,'受付番号 '+b.no+'：予約日時を '+when(s.at)+' に決めました');
}
function propose(b,redraw,typed={}){
 const quoted=b.quote!=null;
 const date=el('input',{type:'date',min:'2026-12-08',value:typed.date||''}),time=el('input',{type:'time',step:'300',value:typed.time||''}),preview=el('div',{class:'rough-preview-slot'});
 const f=[field('日付',date,200),field('時刻',time,200)];
 const sync=()=>{for(const x of f)x.setError('');preview.replaceChildren(mailWith(b,'date-confirm',QUOTE_FILES(quoted),{...baseOf(b),offered:new Date(later(b))},{...values(b),'提案した日時':date.value&&time.value?when(date.value+'T'+time.value):'（選んだ日時）'}));};
 date.addEventListener('input',sync);time.addEventListener('input',sync);sync();
 const again={redraw,then:()=>propose(b,redraw,{date:date.value,time:time.value})};
 roughDialog('他の日時を提案',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},...f),attachment(b,again),el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'お客様に提案',tip:'お客様の希望とは違う日時を提案します。\nお客様に次のメールが自動で届きます。'+(quoteOn()?'\n見積書を添付すると、同じメールに付いて届きます。':'')+'\nお客様が「はい」を押すと、次へ進みます。',async onSave(){
  f[0].setError(date.value?'':'日付を入力してください。');f[1].setError(time.value?'':'時刻を入力してください。');
  const bad=!date.value?date:!time.value?time:null;if(bad){bad.focus();return '入力を確認してください。';}
  if(missingQuote(b)){await askQuote();nudge([...document.querySelectorAll('dialog[open] .rough-attach')].at(-1));return false;}
  const mark=hold(b),t=later(b);note(b,'他の日時 '+when(date.value+'T'+time.value)+' を提案しました','','date');b.at=date.value+'T'+time.value;b.status='offered';b.late=false;sendDate(b,quoted,t,'date-confirm');redraw();
  offerUndo(mark,redraw,'受付番号 '+b.no+'：'+when(b.at)+' を提案しました');}});
}
// Change a decided date (a wrong click, or the customer asks). Another of the
// customer's own times changes at once; a time they did not ask for waits for their 「はい」.
// 定期: 「この後の予約も」 is Jobber's 「Save and update future visits」: this visit and the ones after it move to the same
// weekday and time, how often staying; it is a 予定を変更, so nothing waits for the customer's 「はい」.
function changeDate(b,redraw){
 const old=b.at,others=(b.slots||[]).filter(x=>x.at!==old),group='rough-change-'+b.no;
 const s=seriesOf(b),base=s&&!s.ended&&planStarted(s)?planCut(b):null,canPlan=!!base&&+new Date(old)>=base.cut;
 const onlyThis=el('input',{type:'radio',name:group+'-plan',value:'this',checked:true}),alsoAfter=el('input',{type:'radio',name:group+'-plan',value:'after'});
 const after=canPlan?seriesBookings(s.id).filter(x=>x.n>b.n&&x.at&&!['done','cancelled'].includes(x.status)):[],moving=[b,...after];
 const prev=s?seriesBookings(s.id).filter(x=>x.n<b.n&&x.at&&x.status!=='cancelled').at(-1):null;
 const future=()=>canPlan&&alsoAfter.checked;
 const target=c=>c==='other'?(date.value&&time.value?date.value+'T'+time.value:null):c?.at||null;
 const planOf=c=>{const to=target(c),a=to?+new Date(to):null,d=a?moving.map((x,i)=>stepDays(a,i*s.every)):[];return {a,d,v:planVals(s,+new Date(old),s.every,a,moving,d)};};
 const pickers=others.map((x,i)=>el('input',{type:'radio',name:group,value:String(i)})),otherPick=el('input',{type:'radio',name:group,value:'other'});
 const date=el('input',{type:'date',min:'2026-12-08'}),time=el('input',{type:'time',step:'300'});
 const fd=field('日付',date,200),ft=field('時刻',time,200),otherBox=el('div',{class:'root-setting-row rough-bk-otherdate'},fd,ft);
 const choiceError=el('p',{class:'rough-cust-error',hidden:true}),preview=el('div',{class:'rough-preview-slot'});
 const chosen=()=>{const r=[...pickers,otherPick].find(x=>x.checked);return !r?null:r===otherPick?'other':others[Number(r.value)];};
 const sync=()=>{
  const c=chosen();otherBox.hidden=c!=='other';choiceError.hidden=true;fd.setError('');ft.setError('');
  if(!c)return preview.replaceChildren(el('p',{class:'rough-bk-later',text:'変更先を選ぶと、お客様に届くメールがここに出ます。'}));
  if(future())return preview.replaceChildren(mailWith(b,'plan-schedule',[],baseOf(b),{...values(b),...planOf(c).v},false));
  if(c==='other'){const at=date.value&&time.value?date.value+'T'+time.value:null;return preview.replaceChildren(mailWith(b,'date-confirm',[],{...baseOf(b),offered:new Date(later(b))},{...values(b),'提案した日時':at?when(at):'（選んだ日時）'},false));}
  preview.replaceChildren(mailWith(b,'date-change',[],{...baseOf(b),visit:new Date(c.at)},{...values(b,c.at),'変更前の日時':when(old)},false));
 };
 for(const x of [...pickers,otherPick,onlyThis,alsoAfter])x.addEventListener('change',sync);
 date.addEventListener('input',sync);time.addEventListener('input',sync);sync();
 const option=(input,main,sub,warn)=>el('label',{class:'rough-bk-changeopt'},input,el('span',{},el('strong',{text:main}),sub?el('small',{class:warn?'rough-bk-warn':'',text:sub}):null));
 roughDialog('日時を変更',el('div',{class:'rough-form'},
  el('p',{class:'rough-bk-nowdate',text:'今の予約日時：'+when(old)}),
  el('h3',{text:'変更先'}),
  el('div',{class:'rough-bk-changeopts',role:'radiogroup','aria-label':'変更先'},
   ...others.map((x,i)=>option(pickers[i],when(x.at),'お客様の第'+(b.slots.indexOf(x)+1)+'希望・'+'出勤：'+(onShift(x.at).join('・')||'なし'),!onShift(x.at).length)),
   option(otherPick,'お客様の希望にない日時',''),otherBox),
  choiceError,
  ...(canPlan?[el('h3',{text:'この後の予約'}),el('div',{class:'rough-bk-changeopts',role:'radiogroup','aria-label':'この後の予約'},option(onlyThis,'この予約だけ変える',''),option(alsoAfter,'この後の予約も、同じ曜日・時刻に変える',after.length?'日時が変わる予約：この予約と、この後の'+after.length+'件':''))]:[]),
  el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'日時を変更',tip:'間違えて確定した時や、お客様の都合で変える時に使います。\nお客様の希望の日時に変えると、すぐに変わり、お客様にお知らせのメールが届きます。\n希望にない日時は、お客様に確認のメールが届き、「はい」が押されると決まります。'+(canPlan?'\n定期の「この後の予約も」は、定期の予定の変更になります。お客様の「はい」は待たず、変更のお知らせのメールが届きます。':''),onSave(){
  const c=chosen();
  if(!c){choiceError.textContent='変更先を選んでください。';choiceError.hidden=false;(pickers[0]||otherPick).focus();return '入力を確認してください。';}
  if(future()){
   const bad=(msg,f)=>{if(c==='other'){fd.setError(msg);(f||date).focus();}else{choiceError.textContent=msg;choiceError.hidden=false;}return '入力を確認してください。';};
   if(c==='other'){fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');if(!date.value||!time.value){(date.value?time:date).focus();return '入力を確認してください。';}}
   const {a,d,v}=planOf(c);
   if(a<base.cut)return bad(md(base.cut)+'以降の日付にしてください。');
   if(prev&&a<=+new Date(prev.at))return bad('前の予約（'+when(prev.at)+'）より後の日時にしてください。');
   if(a===+new Date(old))return bad('今の予約日時と同じです。');
   applyPlan(b,redraw,{cut:Math.max(base.cut,day0(Math.min(+new Date(old),a))),a,every:s.every,moving,d,v},'この後の予約も含めて、定期の予定を変更しました');return;}
  // Added dates follow the first visit, so the first visit cannot move past them.
  const next=(b.extra||[])[0],to=c==='other'?(date.value&&time.value?date.value+'T'+time.value:null):c.at;
  if(next&&to&&to>=next.at){const msg='追加の日時（'+when(next.at)+'）より前の日時にしてください。';if(c==='other'){fd.setError(msg);date.focus();}else{choiceError.textContent=msg;choiceError.hidden=false;}return '入力を確認してください。';}
  if(c==='other'){
   fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
   const bad=!date.value?date:!time.value?time:null;if(bad){bad.focus();return '入力を確認してください。';}
   const mark=hold(b),at=date.value+'T'+time.value;note(b,'予約日時を '+when(old)+' から変えるため、'+when(at)+' を提案しました','','date');
   b.at=at;b.status='offered';b.late=false;if(b.staff&&!canWork(b.staff,onShift(at)))b.staff='';
   log(b,later(b),'date-confirm');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+when(at)+' をお客様に提案しました');return;}
  const mark=hold(b);note(b,'予約日時を '+when(old)+' から '+when(c.at)+' に変更しました','','date');b.at=c.at;
  if(b.staff&&!canWork(b.staff,onShift(c.at))){note(b,'割り当て（'+whoLabel(b.staff)+'）は'+(teamOf(b.staff)?'その時間に全員がそろわない':'その日に出勤しない')+'ため、割り当てなしに戻しました','warn','fixed');b.staff='';}
  logWith(b,later(b),'date-change',[],{'変更前の日時':when(old)});redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：予約日時を '+when(c.at)+' に変更しました');}});
}
// When the work needs another day (too much for one day, or it did not finish), the same booking gets
// another 予約日時: one booking number and one bill; the customer answers 「はい」 to the new date.
const payFirst=x=>x.add>0&&x.pay==='before';
// An added day is settled once the customer said 「はい」 and, when it is paid first, paid.
const settled=x=>x.ok&&!(payFirst(x)&&!x.paid);
const workDays=b=>[b.at,...(b.extra||[]).filter(x=>x.ok).map(x=>x.at)];
const PAY_LATER='作業の後に、まとめてお支払いください',PAY_FIRST='追加の日時の前に、決済のご案内をお送りします';
const extraVals=(x)=>({'追加の予約日時':x.at?when(x.at):'（選んだ日時）','追加の料金':x.add>0?money(x.add):'なし','追加の料金のお支払い':!(x.add>0)?'なし':x.pay==='before'?PAY_FIRST:PAY_LATER});
function addDate(b,redraw){
 const date=el('input',{type:'date',min:'2026-12-08'}),time=el('input',{type:'time',step:'300'}),add=el('input',{type:'number',min:'0',step:'0.01',placeholder:'0'});
 const fd=field('日付',date,200),ft=field('時刻',time,200),fa=field('追加の料金（$'+inGst('・GST込み')+'）',add,200,null,'料金が増えない時は、空のままにします。\n増える時は、見積書で直した金額との差を入れます。');
 const upfront=takesUpfront(),group='rough-add-pay-'+b.no,picks=[['before','追加の日時の前に決済'],['after','作業の後に支払い']].map(([v,t])=>[el('input',{type:'radio',name:group,value:v,checked:v==='before'}),t]);
 const payBox=el('div',{class:'rough-bk-changeopts',role:'radiogroup','aria-label':'追加の料金の支払い'},...picks.map(([i,t])=>el('label',{class:'rough-bk-changeopt'},i,el('span',{},el('strong',{text:t})))));
 const payPart=upfront?el('div',{},el('h3',{text:'追加の料金の支払い'}),payBox):el('div',{});
 const preview=el('div',{class:'rough-preview-slot'});
 const now=()=>({at:date.value&&time.value?date.value+'T'+time.value:null,add:Number(add.value)||0,pay:upfront?picks.find(([i])=>i.checked)[0].value:'after'});
 const sync=()=>{for(const f of [fd,ft,fa])f.setError('');const x=now();payPart.hidden=!(x.add>0);preview.replaceChildren(mailWith(b,'date-add',[],baseOf(b),{...values(b),...extraVals(x)},false));};
 for(const x of [date,time,add,...picks.map(([i])=>i)])x.addEventListener('input',sync);sync();
 roughDialog('日時を追加',el('div',{class:'rough-form'},
  el('p',{class:'rough-bk-nowdate',text:'今の予約日時：'+[b.at,...(b.extra||[]).map(x=>x.at)].map(when).join('、')}),
  el('div',{class:'root-setting-row'},fd,ft),fa,payPart,el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'お客様に送る',tip:'作業が1日で終わらない時に、同じ予約のまま日時を足します。\n受付番号と請求は1つのままです。\nお客様に次のメールが届き、「はい」が押されると決まります。',onSave(){
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  const x=now(),v=Number(add.value);if(add.value&&!(v>=0))fa.setError('0以上の金額を入力してください。');
  const bad=!date.value?date:!time.value?time:add.value&&!(v>=0)?add:null;if(bad){bad.focus();return '入力を確認してください。';}
  if([b.at,...(b.extra||[]).map(y=>y.at)].includes(x.at)){fd.setError('この日時は、もう入っています。');date.focus();return '入力を確認してください。';}
  if(x.at<b.at){fd.setError('最初の訪問（'+when(b.at)+'）より後の日時にしてください。');date.focus();return '入力を確認してください。';}
  const mark=hold(b);b.extra=[...(b.extra||[]),{...x,ok:false,staff:b.staff||''}].sort((y,z)=>y.at<z.at?-1:1);
  note(b,'予約日時 '+when(x.at)+' を追加し、お客様に確認のメールを送りました'+(x.add>0?'（追加の料金 '+money(x.add)+'）':''),'','date');
  logWith(b,later(b),'date-add',[],extraVals(x));redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：予約日時 '+when(x.at)+' を追加しました');}});
}
async function dropExtra(b,x,redraw){
 const lines=['「'+when(x.at)+'」の追加の日時を本当に削除しますか？','削除すると復元できません。'];
 if(x.paid)lines.push('受け取った追加の料金 '+money(x.add)+' は、返金します。');
 if(x.ok)lines.push('お客様には、MSGで知らせてください。');
 if(!await confirmPopup('削除の確認',lines))return;
 b.extra=b.extra.filter(y=>y!==x);note(b,'追加の日時 '+when(x.at)+' を削除しました','warn','date');
 if(x.paid)giveBack(b,x.add,'追加の料金の返金');
 redraw();toast('受付番号 '+b.no+'：追加の日時 '+when(x.at)+' を削除しました');
}
function assignExtra(b,x,redraw){
 const who=staffSelect(b,x.at);who.firstChild.textContent='割り当てなし';
 who.value=canWork(x.staff,onShift(x.at))?x.staff:'';
 roughDialog('割り当て',el('div',{class:'rough-form rough-bk-pickform'},el('p',{class:'root-setting-help',text:'予約日時：'+when(x.at)}),field('割り当て',who,292)),{saveLabel:'割り当てを保存',tip:'追加した日ごとに、行く人やチームを決めます。\nその時間に働ける人と、全員がそろうチームだけを選べます（勤怠で決めます）。',onSave(){
  const mark=hold(b);x.staff=who.value;note(b,when(x.at)+' の割り当てを '+(x.staff?whoLabel(x.staff):'なし')+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを保存しました');}});
}
// Staff, then the vehicle, in one window and in that order, so following the screen top to bottom leaves nothing out.
// Both must be chosen (the vehicle may be なし) before it saves; either can be changed later from the visit card.
const staffSelect=(b,at=b.at)=>{const working=onShift(at),teams=Object.keys(TEAMS).filter(t=>canWork(t,working)),people=working.filter(p=>!teamOf(p));
 return el('select',{'aria-label':'スタッフ'},el('option',{value:''},'選んでください'),
  teams.length?el('optgroup',{label:'チーム'},teams.map(t=>el('option',{value:t},whoLabel(t)+lacks(teamOf(t),b,at)))):null,
  people.length?el('optgroup',{label:'個人'},people.map(p=>el('option',{value:p},p+lacks([p],b,at)))):null);};
// 資格による割り当て (設定 › 資格・許可証): a person without a valid licence the service needs is marked,
// not hidden (whether to forbid it is still to be decided).
const lacks=(who,b,at)=>{const m=[...new Set(who.flatMap(p=>missingFor(p,b.service,(at||'').slice(0,10)).map(x=>(who.length>1?p.split(' ')[0]+'：':'')+x)))];return m.length?'（！ '+m.join('・')+'）':'';};
const carSelect=()=>el('select',{'aria-label':'車両'},el('option',{value:''},'選んでください'),CARS.map(c=>el('option',{value:c},c)),el('option',{value:'none'},'なし'));
function assign(b,redraw){
 const working=onShift(b.at),teams=Object.keys(TEAMS).filter(t=>canWork(t,working)),people=working.filter(p=>!teamOf(p)),first=!b.staff;
 const who=staffSelect(b);
 who.value=canWork(b.staff,working)?b.staff:'';
 const car=carSelect();
 car.value=b.car||(first?'':'none');
 const members=el('p',{class:'root-setting-help rough-bk-members'});
 const show=()=>{members.textContent=teamOf(who.value)?'メンバー：'+membersText(who.value):'';members.hidden=!teamOf(who.value);};
 who.addEventListener('change',show);show();
 const fWho=field('スタッフ',who,292),fCar=field('車両',car,292);
 roughDialog('割り当て',el('div',{class:'rough-form rough-bk-pickform'},el('p',{class:'root-setting-help',text:'予約日時：'+when(b.at)}),
  fWho,members,teams.length||people.length?null:el('p',{class:'root-setting-help',text:'この予約日時に働ける人がいません。'}),fCar),
  {saveLabel:first?'割り当てを確定':'割り当てを保存',tip:'スタッフは、その時間に働ける人と、全員がそろうチームだけを選べます。\n出勤日と勤務時間は「勤怠」で決めます。\n車両を使わない時は「なし」を選んでください。',onSave(){
  fWho.setError(who.value?'':'スタッフを選んでください。');fCar.setError(car.value?'':'車両を選んでください。');
  if(!who.value){who.focus();return '入力を確認してください。';}
  if(!car.value){car.focus();return '入力を確認してください。';}
  const mark=hold(b);b.staff=who.value;b.car=car.value==='none'?'':car.value;
  note(b,'割り当てを '+whoLabel(b.staff)+'・'+(b.car||'車両なし')+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを'+(first?'確定':'保存')+'しました');}});
}
function assignCar(b,redraw){
 const car=el('select',{'aria-label':'車両'},el('option',{value:''},'なし'),CARS.map(c=>el('option',{value:c},c)));car.value=b.car||'';
 roughDialog('車両',el('div',{class:'rough-form rough-bk-pickform'},el('p',{class:'root-setting-help',text:'予約日時：'+when(b.at)}),field('車両',car,292)),{saveLabel:'車両を保存',onSave(){
  b.car=car.value;note(b,'車両を '+(b.car||'なし')+' にしました','','fixed');redraw();toast('受付番号 '+b.no+'：車両を保存しました');}});
}
const METHODS=['カード（店頭の端末）','現金','銀行振込'];
// The rest is taken on the spot (receipt) or asked for with an invoice and a payment link.
// An added date's fee: kept apart, so the booking's own payment marks (paid, overdue) stay as they are.
function payExtra(b,x,how){b.pays=[...(b.pays||[]),{t:later(b),how,sum:x.add,label:'追加の料金（'+md(x.at)+'）',extra:x.at}];x.paid=true;}
function settle(b,how,sum,label){b.pays=[...(b.pays||[]),{t:later(b),how,sum,label}];b.paid=true;b.overdue=false;b.failed=false;}
// Money asked before the work. The first payment of 1か月ごと・全額前払い is that month's bill: the visit keeps its own
// share, the month keeps the whole.
function payUpfront(b,how){
 if(monthAhead(b)&&visitN(b)===1){const k=keyOf(b.at),f=firstMonth(b),t=later(b);seriesOf(b).bills[k]={t,count:f.count,sum:f.sum,paid:t,how};settle(b,how,amount(b),'定期（'+monthName(k)+'分）');monthReceipt(b,k,t,[b]);return f.sum;}
 const sum=upfrontSum(b);settle(b,how,sum,payLabel(b));return sum;
}
// The month's receipt, made when the month is paid (Jobber mails a receipt after each payment, an automatic one too).
// Its mail goes on the visits it pays (後払い・一部入金), or on the visit at hand (全額前払い: the month's visits may not be made yet).
function monthReceipt(b,k,t,to){
 const x=seriesOf(b).bills[k];x.rc=issue(t,k);
 for(const y of to)logWith(y,t,'month-receipt',['monthrc@'+k],{'請求の月':monthName(k),'予約の回数':x.count+'回','金額':money(monthLines(b,k).total)});
}
function sendReceipt(b,extra={}){b.docs={...b.docs,receipt:issue(later(b))};logWith(b,later(b),'receipt-mail',['receipt'],extra);}
function giveBack(b,v,label){b.refunded=(b.refunded||0)+v;b.refunds=[...(b.refunds||[]),{t:later(b),sum:v,label}];note(b,money(v)+' を返金しました（'+label+'）','refund',b.status==='done'?'take':'pay');}
// A box the customer signs in with a finger (or the mouse). Kept as a picture (PNG) only in
// this page; in production the server keeps it with the booking and puts it in the PDF.
function signPad(){
 const c=el('canvas',{class:'rough-sign-pad',width:'520',height:'150',role:'img','aria-label':'サインを書く欄'}),ctx=c.getContext('2d'),box=el('div',{class:'rough-sign-box'});
 let drawing=false,used=false,last=null;
 ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#1a1a1a';
 const pos=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
 c.addEventListener('pointerdown',e=>{drawing=true;last=pos(e);c.setPointerCapture(e.pointerId);e.preventDefault();});
 c.addEventListener('pointermove',e=>{if(!drawing)return;const p=pos(e);ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...p);ctx.stroke();last=p;if(!used){used=true;box.classList.add('is-used');}});
 const stop=()=>{drawing=false;};c.addEventListener('pointerup',stop);c.addEventListener('pointercancel',stop);
 const clear=()=>{ctx.clearRect(0,0,c.width,c.height);used=false;box.classList.remove('is-used');};
 box.append(c,el('span',{class:'rough-sign-hint','aria-hidden':'true',text:'ここにサインしてください'}),button('書き直す',clear,{class:'rough-side rough-sign-clear'}));
 return {node:box,used:()=>used,image:()=>c.toDataURL('image/png')};
}
// The screen the staff hands to the customer on site (their phone or tablet).
// It shows only this booking: no other customers, no admin menus.
function customerCheck(b,v,rest,done){
 const pad=signPad(),signError=el('p',{class:'rough-cust-error',hidden:true});
 pad.node.addEventListener('pointerdown',()=>{signError.hidden=true;});
 const c=companySnapshot(),name=el('input',{type:'text',maxlength:'60',autocomplete:'off','aria-label':'お名前'}),ok=el('input',{type:'checkbox'});
 const fn=field('お名前',name,292),agree=el('label',{class:'rough-cust-agree'},ok,el('span',{text:'作業の内容と金額を確認しました'})),agreeError=el('p',{class:'rough-cust-error',hidden:true});
 const row=(k,x,strong)=>el('div',{class:'rough-cust-row'+(strong?' is-total':'')},el('span',{text:k}),el('strong',{text:x}));
 const node=roughDialog('作業内容のご確認',el('div',{class:'rough-cust'},
  el('p',{class:'rough-cust-company',text:c.name}),
  el('p',{class:'rough-cust-lead',text:'作業が完了しました。\n内容と金額をご確認のうえ、お名前の入力とサインをお願いします。'}),
  el('div',{class:'rough-cust-table'},row('受付番号',b.no),row('作業日',workDays(b).map(when).join('、')),row('作業の内容',b.service),row('作業の場所',b.address+(b.to?' → '+b.to:'')),row('金額'+inGst('（GST込み）'),money(v)),
   taken(b)>0?row('お支払い済み',money(taken(b))):null,rest>0?row('お支払いいただく金額',money(rest),true):rest<0?row('ご返金する金額',money(-rest),true):row('お支払いいただく金額','ありません（お支払い済み）',true)),
  fn,el('div',{class:'rough-cust-signfield'},el('span',{class:'rough-cust-signlabel',text:'サイン'}),pad.node,signError),agree,agreeError,
  el('p',{class:'rough-cust-note',text:monthAfter(b)&&rest>0?'今回の代金は、毎月の請求日に、その月の分とまとめてご請求します。':monthly(b)&&Math.abs(rest)<0.005?'今回の代金は、毎月のお支払いでいただいています。':'このあと、'+(rest>0?'お支払いの方法をスタッフがご案内します。':'領収書をメールでお送りします。')})),{width:560,quietOnTop:true,saveLabel:'確認しました',onSave(){
  const x=name.value.trim();fn.setError('');agreeError.hidden=true;signError.hidden=true;
  if(!x){fn.setError('お名前を入力してください。');name.focus();return '入力を確認してください。';}
  if(!pad.used()){signError.textContent='サインをお願いします。';signError.hidden=false;return '入力を確認してください。';}
  if(!ok.checked){agreeError.textContent='内容と金額を確認したら、チェックを入れてください。';agreeError.hidden=false;ok.focus();return '入力を確認してください。';}
  done({name:x,img:pad.image()});}});
 node.classList.add('rough-cust-dialog');
 setTimeout(()=>name.focus());
}
async function finish(b,redraw){
 const open=(b.extra||[]).filter(x=>!settled(x));
 if(open.length){
  if(!await confirmPopup('作業終了の確認',['まだ決まっていない追加の日時があります（'+open.map(x=>when(x.at)).join('、')+'）。','作業を終了すると、この日時は取り消されます。よろしいですか？']))return;
  b.extra=b.extra.filter(settled);note(b,'作業の完了に合わせて、決まっていない追加の日時（'+open.map(x=>when(x.at)).join('、')+'）を取り消しました','warn','date');
 }
 const input=el('input',{type:'number',min:'0.01',step:'0.01'});input.value=String(amount(b));
 const f=field('確定金額（$'+inGst('・GST込み')+'）',input,292,el('p',{class:'root-setting-help',text:(b.quote!=null?'見積書の金額：':'予約フォームの金額：')+money(b.quote??b.price)+(extraSum(b)?' ＋ 追加の料金：'+money(extraSum(b)):'')}),'現地で金額が変わった時は、ここで直します。');
 // The customer's check: confirmed on the staff's device, or not present (AI案).
 let check=null;
 const checkBox=el('div',{class:'rough-bk-check'}),checkError=el('p',{class:'rough-cust-error',hidden:true});
 // A customer billed monthly is not asked about payment here; the visit goes into the month's bill (as in Jobber).
 const way=el('select',{'aria-label':'残りの受け取り'},...(monthAfter(b)?[el('option',{value:'month'},'毎月の請求でまとめて受け取る')]:[el('option',{value:'here'},'その場で受け取った'),el('option',{value:'later'},'その場で受け取らなかった（請求書と決済リンクをメールで送る）')]));
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));
 const back=el('select',{'aria-label':'差額の返金'},el('option',{value:'now'},'今すぐ差額を返金する'),el('option',{value:'later'},'あとで返金する（「対応が必要」に残ります）'));
 const fw=field(taken(b)>0?'残りの受け取り':'支払いの受け取り',way,600),fh=field('受け取り方法',how,292),fb=field('差額の返金',back,600,null,'決済リンクで受け取った分：決済会社から、元の支払い方法に返金されます。\n現金・振込で受け取った分：お客様にお返ししてから、返金済みにします。');
 const sum=el('div',{class:'rough-bk-settle'}),doc=el('div',{class:'rough-preview-slot'}),mail=el('div',{class:'rough-preview-slot'}),docTitle=el('h3');
 const plan=()=>{const v=Number(input.value)>0?Math.round(Number(input.value)*100)/100:0,rest=Math.round((v-taken(b)+(b.refunded||0))*100)/100;return {v,rest,kind:rest>0&&way.value==='later'?'invoice':rest>0&&way.value==='month'?'month':monthly(b)&&Math.abs(rest)<0.005?'paidmonth':'receipt'};};
 const drawCheck=()=>{
  const ask=label=>button([icon('mobile-alt'),' '+label],()=>{const {v,rest}=plan();if(!(v>0)){f.setError('金額を入力してください。');input.focus();return;}customerCheck(b,v,rest,({name,img})=>{check={name,img,v,t:later(b)};drawCheck();sync();});},{class:check?'rough-link-button':'primary'});
  checkError.hidden=true;
  checkBox.replaceChildren(...(check?.name?[el('p',{class:'rough-bk-checked'},icon('check-circle'),' '+check.name+' 様が、内容と金額（'+money(check.v)+'）を確認し、サインしました'),check.img?el('img',{class:'rough-bk-signimg',src:check.img,alt:check.name+' 様のサイン'}):null,ask('もう一度確認してもらう')]
   :check?.absent?[el('p',{class:'rough-bk-checked is-absent rough-pre',text:'お客様は立ち会っていません。\n請求書・領収書の確認欄は「立ち会いなし」になります。'}),ask('お客様に確認してもらう')]
   :[el('div',{class:'rough-bk-checkacts'},ask('お客様に確認してもらう'),button('お客様が立ち会っていない',()=>{check={absent:true};drawCheck();sync();},{class:'rough-link-button'}))]),checkError);};
 const sync=()=>{f.setError('');const {v,rest,kind}=plan();
  // A changed amount needs a new check.
  if(check?.name&&check.v!==v){check=null;drawCheck();checkError.textContent='金額を変えたため、もう一度お客様に確認してもらってください。';checkError.hidden=false;}
  sum.replaceChildren(...(taken(b)>0?[el('span',{text:'受け取り済み：'+money(taken(b)-(b.refunded||0))+'（'+(b.pays||[]).map(p=>p.label).join('・')+'）'}),el('strong',{text:rest>=0?'残り：'+money(rest):'受け取り済みの方が '+money(-rest)+' 多い（差額を返金）'})]:[el('strong',{text:(kind==='month'?'この回の代金：':'受け取る金額：')+money(v)})]));
  fw.hidden=rest<=0||monthAfter(b);fh.hidden=rest<=0||way.value!=='here';fb.hidden=rest>=0;
  const pays=kind==='receipt'&&rest>0?[...(b.pays||[]),{t:later(b),how:how.value,sum:rest,label:'作業終了後'}]:b.pays;
  const refunds=rest<0&&back.value==='now'?[...(b.refunds||[]),{t:later(b),sum:-rest,label:'差額の返金'}]:b.refunds;
  const sign=check?.name||(check?.absent?'立ち会いなし（お客様の確認なし）':'');
  if(kind==='month'){docTitle.textContent='書類';doc.replaceChildren(el('p',{class:'root-setting-help rough-pre',text:'今は書類を作りません。\n毎月決まった日に、その月に作業終了した予約をまとめた請求書と決済リンクを、メールで送ります。'}));mail.replaceChildren(el('p',{class:'root-setting-help',text:'今はメールを送りません。'}));return;}
  if(kind==='paidmonth'){docTitle.textContent='書類';doc.replaceChildren(el('p',{class:'root-setting-help rough-pre',text:'書類は作りません。\nこの予約の代金は、'+monthName(keyOf(b.at))+'分の'+(monthAhead(b)?'支払い':'請求')+'で受け取り済みです。'}));mail.replaceChildren(el('p',{class:'root-setting-help',text:'メールは送りません。'}));return;}
  docTitle.textContent='作られる'+DOC_NAMES[kind]+'（PDF）';
  doc.replaceChildren(fitPage(docPage(b,kind,v,{made:null,pays,refunds,sign,signImg:check?.img||''})));
  mail.replaceChildren(mailWith(b,kind+'-mail',[kind],baseOf(b),{...values(b),'金額':money(v),'請求金額':money(Math.max(0,rest)),...(rest<0&&back.value==='now'?{'返金の金額':money(-rest)}:{})},false));};
 input.addEventListener('input',sync);for(const x of [way,how,back])x.addEventListener('change',sync);drawCheck();sync();
 roughDialog('作業終了',el('div',{class:'rough-docsplit'},el('div',{class:'rough-form rough-docsplit-main'},
  f,sum,el('h3',{},'お客様の確認',infoTip('スタッフの端末を、お客様に渡します。\nお客様に内容と金額を確かめてもらい、お名前を入れてもらいます。','お客様の確認の説明')),checkBox,fw,fh,fb,el('h3',{text:'お客様に届くメール'}),mail),
  el('aside',{class:'rough-docsplit-doc'},docTitle,zoomable(doc,()=>fileName(b,plan().kind)))),{width:DOCSPLIT_WIDTH,saveLabel:'作業を終了',tip:'受付番号 '+b.no+' の作業を終了にします。\n'+(monthAfter(b)?'このお客様は1か月ごとの請求です。この回の代金は、毎月の請求日に、その月の分とまとめて請求します。今はお客様にメールを送りません。':'お客様には、次のメールが自動で届きます。\n・その場で受け取った時：領収書\n・その場で受け取らなかった時：請求書と決済リンク'),onSave(){
  const {v,rest,kind}=plan();
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(!check){checkError.textContent='お客様に確認してもらってください。\n立ち会っていない時は、「お客様が立ち会っていない」を選びます。';checkError.hidden=false;checkBox.querySelector('button')?.focus();return '入力を確認してください。';}
  const mark=hold(b);b.final=v;b.signed=check.name||'';b.signImg=check.img||'';b.absent=!!check.absent;b.status='done';
  note(b,'作業終了にしました（確定金額 '+money(v)+'）。'+(check.name?'お客様が内容と金額を確認しました（'+check.name+'）':'お客様は立ち会っていません'),'done','done');
  if(kind==='month'){b.paid=false;note(b,'この予約の代金（'+money(rest)+'）は、毎月の請求でまとめて受け取ります','','take');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を終了にしました（代金は毎月の請求でまとめて受け取ります）');return;}
  if(kind==='paidmonth'){b.paid=true;redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を終了にしました');return;}
  if(kind==='invoice'){b.paid=false;b.docs={...b.docs,invoice:{...issue(later(b)),due:later(b)+invoiceRule().due*864e5}};logWith(b,later(b),'invoice-mail',['invoice']);redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を終了にし、請求書を送りました');return;}
  if(rest>0){settle(b,how.value,rest,'作業終了後');note(b,how.value+'で '+money(rest)+' を受け取りました','paid','take');}else b.paid=true;
  if(rest<0&&back.value==='now')giveBack(b,-rest,'差額の返金');
  sendReceipt(b,rest<0&&back.value==='now'?{'返金の金額':money(-rest)}:{});redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：作業を終了にし、領収書を送りました');}});
}
// 1か月ごと（後払い・一部入金）: money is taken on the month's bill, not on one visit, as Jobber records a payment on the
// invoice. A finished visit not billed yet has nothing to take.
const openMonth=b=>{const k=monthAfter(b)?b.docs?.month?.key:null;return k&&!seriesOf(b).bills[k]?.paid?k:null;};
const recordable=b=>!b.paid&&!b.bad&&!(monthAfter(b)&&statusOf(b)==='done'&&!openMonth(b));
function recordMonth(b,k,redraw){
 const s=seriesOf(b),x=s.bills[k],label='定期（'+monthName(k)+'分）',list=seriesBookings(s.id).filter(y=>!y.paid&&y.docs?.month?.key===k);
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(m=>el('option',{value:m},m)));
 roughDialog('支払いの受け取りを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'受け取る金額：'+money(x.sum)+'（'+monthName(k)+'分の請求・'+x.count+'回分）'}),field('受け取り方法',how,292)),{saveLabel:'受け取りを記録',tip:'決済リンクからの支払いは、自動で記録されます。\nここでは、'+monthName(k)+'分の請求を、現金や振込などで受け取った時に記録します。\n'+monthName(k)+'分の予約が、まとめて精算済みになります。\n記録すると、お客様に'+monthName(k)+'分の領収書のメールが自動で届きます。',onSave(){
  const was=list.map(y=>[y,structuredClone(Object.fromEntries(MUTABLE.map(f=>[f,y[f]])))]),bill=structuredClone(x);
  x.paid=later(b);x.how=how.value;monthSettled(s,k);
  for(const y of list){settle(y,how.value,left(y),label);note(y,how.value+'で'+monthName(k)+'分の請求（'+money(x.sum)+'）を受け取りました','paid','take');}
  monthReceipt(b,k,x.paid,list);const now=structuredClone(x);
  redraw();undoToast('受付番号 '+b.no+'：'+monthName(k)+'分の受け取りを記録しました',{onUndo:()=>{for(const [y,w] of was)Object.assign(y,w);if(same(s.bills[k],now))s.bills[k]=bill;redraw();toast('受付番号 '+b.no+'：元に戻しました');}});}});
}
// Money taken outside the payment link (card terminal, cash, bank transfer).
function record(b,redraw){
 const mk=openMonth(b);if(mk)return recordMonth(b,mk,redraw);
 const s=statusOf(b),sum=s==='unpaid'?(monthAhead(b)&&visitN(b)===1?firstMonth(b).sum:upfrontSum(b)):left(b),label=s==='unpaid'?(monthAhead(b)?'定期（'+monthName(keyOf(b.at))+'分）':payLabel(b)):'作業終了後';
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));
 roughDialog('支払いの受け取りを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'受け取る金額：'+money(sum)+'（'+label+'）'}),field('受け取り方法',how,292)),{saveLabel:'受け取りを記録',tip:'決済リンクからの支払いは、自動で記録されます。\nここでは、その場で受け取った分を記録します。'+(s==='done'?'\n記録すると、お客様に領収書のメールが自動で届きます。':s==='unpaid'&&monthAhead(b)&&visitN(b)===1?'\n記録すると、お客様に'+monthName(keyOf(b.at))+'分の領収書のメールが自動で届きます。':''),onSave(){
  const mark=hold(b);if(s==='unpaid')payUpfront(b,how.value);else settle(b,how.value,sum,label);note(b,how.value+'で '+money(sum)+' を受け取りました','paid',s==='done'?'take':'pay');
  if(b.status==='unpaid'){b.status='fixed';log(b,later(b),'booking-fixed');}else if(s==='done')sendReceipt(b);
  redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：'+how.value+'での受け取りを記録しました');}});
}
const refundable=b=>Math.round((taken(b)-(b.refunded||0))*100)/100;
// A payment recorded by hand (card terminal, cash, bank transfer) can be edited or deleted later, as in Jobber; one taken
// through the payment link or the automatic payment cannot (Jobber: refund it instead). The 1か月分 payments stay with
// their month, and a booking that has had money given back keeps its payments as they are.
const handPay=(b,p)=>METHODS.includes(p.how)&&!p.label.startsWith('定期（')&&b.status!=='cancelled';
// A paper already sent keeps the payments it was made with.
function keepIssued(b){for(const k of ['invoice','receipt'])if(b.docs?.[k]&&!b.docs[k].pays)b.docs[k]={...b.docs[k],pays:structuredClone(b.pays||[]),refunds:structuredClone(b.refunds||[])};}
function editPay(b,p,r){
 const how=el('select',{'aria-label':'受け取り方法'},METHODS.map(x=>el('option',{value:x},x)));how.value=p.how;
 const day=el('input',{type:'date',value:keyDay(p.t),max:keyDay(later(b))}),fd=field('受け取った日',day,292);
 roughDialog('受け取りの記録を編集',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label('内容',p.label),label('金額',money(p.sum))),
  el('div',{class:'root-setting-row'},field('受け取り方法',how,292),fd)),{saveLabel:'保存',tip:'その場で受け取った支払いの、受け取り方法と日付を直します。\n金額は、請求の金額のままです。\nお客様に送ったメールと書類は、そのままです。',onSave(){
  fd.setError('');
  if(!day.value){fd.setError('日付を入力してください。');day.focus();return '入力を確認してください。';}
  if(day.value>keyDay(later(b))){fd.setError('今日までの日付にしてください。');day.focus();return '入力を確認してください。';}
  if(how.value===p.how&&day.value===keyDay(p.t)){fd.setError('変更がありません。');day.focus();return '入力を確認してください。';}
  const mark=hold(b),t=+new Date(day.value+'T'+localAt(p.t).slice(11));keepIssued(b);
  b.pays=b.pays.map(x=>x===p?{...p,how:how.value,t}:x);
  note(b,'受け取りの記録（'+p.label+'）を直しました：'+p.how+'・'+md(p.t)+' → '+how.value+'・'+md(t),'',b.status==='done'?'take':'pay');
  r();offerUndo(mark,r,'受付番号 '+b.no+'：受け取りの記録を直しました');}});
}
// Deleting a payment taken before the work puts the booking back to waiting for it (the money fixes the date); after the
// work, the booking is 未精算 again. The customer gets no mail (Jobber sends none on a deleted payment).
async function deletePay(b,p,r){
 const back=!p.extra&&b.status==='fixed'&&pre(b);
 if(!await confirmPopup('削除の確認',['「'+p.label+'」の受け取りの記録（'+p.how+'・'+money(p.sum)+'）を、本当に削除しますか？',back?'予約は「お客様の支払い待ち」に戻ります。':'支払いは「未精算」に戻ります。','お客様へのメールは送りません。']))return;
 const mark=hold(b);keepIssued(b);b.pays=b.pays.filter(x=>x!==p);
 if(p.extra){const x=(b.extra||[]).find(x=>x.at===p.extra);if(x)x.paid=false;}
 else{b.paid=false;if(back)b.status='unpaid';}
 note(b,'受け取りの記録（'+p.label+'・'+p.how+'・'+money(p.sum)+'）を削除しました','warn',b.status==='done'?'take':'pay');
 r();offerUndo(mark,r,'受付番号 '+b.no+'：受け取りの記録を削除しました');
}
// 回収不能として閉じる (Jobber: Close invoice → Bad debt): the work is done and the bill is right, but it will not be paid. The rest is
// written off; the follow-ups stop and it leaves 対応が必要. The customer is not told. If the money comes later, it is opened again
// (Jobber: Unmark as bad debt) and the payment is recorded.
function writeOff(b,r){
 const sum=left(b);
 roughDialog('回収不能として閉じる',el('div',{class:'rough-form'},el('div',{class:'rough-bk-stats'},label('確定金額',money(amount(b))),label('受け取り済み',money(taken(b))),label('回収不能にする金額',money(sum)))),
  {width:560,saveLabel:'回収不能として閉じる',tip:'作業が終わっていて請求も正しいのに、支払われない請求を閉じます。\n残りの金額を回収不能（貸し倒れ）として記録し、催促のメールと「対応が必要」から外します。\nお客様には知らせません。\n後で支払われた時は「回収不能を取り消す」で戻してから、受け取りを記録します。',async onSave(){
  if(!await confirmPopup('回収不能として閉じる',['残りの '+money(sum)+' を回収不能として閉じますか？','催促のメールは止まります。お客様には知らせません。']))return false;
  const mark=hold(b);b.bad={t:later(b),sum};b.overdue=false;note(b,'残りの '+money(sum)+' を回収不能として閉じました','warn','take');
  r();offerUndo(mark,r,'受付番号 '+b.no+'：回収不能として閉じました');}});
}
async function unWriteOff(b,r){
 if(!await confirmPopup('回収不能を取り消す',['回収不能を取り消して、未精算に戻しますか？','催促のメールは、もう一度は送りません。'],{go:true}))return;
 const mark=hold(b),sum=b.bad.sum;b.bad=null;b.overdue=!!b.docs?.invoice&&later(b)>dayEnd(invDue(b));
 note(b,'回収不能（'+money(sum)+'）を取り消し、未精算に戻しました','','take');r();offerUndo(mark,r,'受付番号 '+b.no+'：回収不能を取り消しました');
}
function payRows(b,r){
 const rows=[...(b.pays||[]).map(p=>({t:p.t,p})),...(b.refunds||[]).map(x=>({t:x.t,x}))].sort((a,c)=>a.t-c.t);
 return rows.map(({p,x})=>x?el('tr',{},el('td',{text:fmt(x.t)}),el('td',{},clipText('返金（'+x.label+'）')),el('td',{text:'—'}),numCell('−'+money(x.sum)),el('td',{}))
  :el('tr',{},el('td',{text:fmt(p.t)}),el('td',{},clipText(p.label)),el('td',{},clipText(p.how)),numCell(money(p.sum)),
   el('td',{class:'is-num'},handPay(b,p)?el('span',{class:'rough-actions'},button(icon('edit'),()=>editPay(b,p,r),{class:'rough-icon-button','aria-label':'受け取りの記録を編集',title:'編集'}),
    b.refunded?el('span',{class:'rough-icon-slot','aria-hidden':'true'}):button(icon('trash'),()=>deletePay(b,p,r),{class:'rough-icon-button rough-icon-delete','aria-label':'受け取りの記録を削除',title:'削除'})):null)));
}
function refund(b,redraw){
 const most=refundable(b),over=Math.round((taken(b)-(b.refunded||0)-amount(b))*100)/100;
 const input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(most),placeholder:String(over>0?over:most)}),f=field('返金する金額（$）',input,292,el('p',{class:'root-setting-help',text:'返金できる残りの金額：'+money(most)+(b.status==='done'&&over>0?'（確定金額との差額：'+money(over)+'）':'')}));
 roughDialog('返金',el('div',{class:'rough-form'},f),{saveLabel:'返金に進む',tip:'全額でも、一部でも返金できます。\n取り消しと返金の決まりは、御社のやり方に合わせます。\n一部入金で受け取った分を返すかどうかも、御社が決めます。',onSave(){
  const v=Number(input.value);f.setError('');
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(v>most+1e-9){f.setError(money(most)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  confirmPopup('返金の確認',[money(v)+' を返金しますか？','決済会社で返金の処理が行われます。']).then(ok=>{if(!ok)return;giveBack(b,v,b.status==='done'&&over>0?'差額の返金':'返金');redraw();toast('受付番号 '+b.no+'：'+money(v)+' を返金しました');});}});
}
// Buttons that stand in for the customer or the payment company, so the mail
// flow can be followed in the sample.
function sampleSteps(b,redraw){
 const s=statusOf(b),out=[],step=(text,fn)=>out.push(button(text,()=>{fn();redraw();toast('見本：'+text);},{class:'rough-bk-sample-step'}));
 if(b.pending){step('10分たつ（メールが送られる）',()=>release(b,true));step('10分たつ（送信に失敗する）',()=>release(b,false));return frameSample(out);}
 if(s==='offered')step('お客様が「はい」を押す',()=>{note(b,'お客様が「はい」を押しました','','date');b.late=false;if(pre(b)&&!taken(b)){b.status='unpaid';log(b,later(b),'payment-link');}else{b.status='fixed';log(b,later(b),'booking-fixed');}});
 const open=b.status==='done'||b.status==='cancelled'?[]:b.extra||[];
 for(const x of open.filter(y=>!y.ok))step('お客様が '+when(x.at)+' に「はい」を押す',()=>{x.ok=true;note(b,'お客様が追加の予約日時 '+when(x.at)+' に「はい」を押しました','','date');
  if(payFirst(x))logWith(b,later(b),'payment-link',[],{'予約日時':when(x.at),'金額':money(x.add),'決済の金額':money(x.add)},{visit:new Date(x.at),whole:true});else logWith(b,later(b),'booking-fixed',[],{'予約日時':when(x.at)});});
 for(const x of open.filter(y=>y.ok&&payFirst(y)&&!y.paid))step('お客様が追加の料金を決済する',()=>{payExtra(b,x,'決済リンク');note(b,'お客様の追加の料金（'+money(x.add)+'）の決済が完了しました','paid','pay');logWith(b,later(b),'booking-fixed',[],{'予約日時':when(x.at)});});
 if(s==='offered'&&!b.late)step('返事の期日を過ぎる',()=>{note(b,'お客様の返事の期日を過ぎました','warn','date');b.late=true;});
 const paid=auto=>{const sum=payUpfront(b,'決済リンク');note(b,'お客様の'+(depOf(b)?'一部入金の':'')+'決済'+(isRec(b)?'（'+money(sum)+'）':'')+'が完了しました'+(auto?'。今後は自動で支払います':''),'paid','pay');if(auto!=null)seriesOf(b).auto=auto;b.status='fixed';log(b,later(b),'booking-fixed');};
 // The first payment of a 定期 (全額前払い) is where the customer says yes or no to paying automatically from now on.
 if(s==='unpaid'&&isRec(b)&&visitN(b)===1&&before()&&!deposit()){step('お客様が決済する（今後は自動で支払う）',()=>paid(true));step('お客様が決済する（自動にしない）',()=>paid(false));}
 // 全額前払い・1か月ごと: from the 2nd visit the money is the month's, paid on the 定期's month row, not on one visit.
 else if(s==='unpaid'&&!(monthAhead(b)&&visitN(b)>1))step('お客様が決済する',()=>paid(null));
 // Jobber's overdue follow-ups on an invoice: the due date passes, then two follow-ups on the days set.
 if(s==='done'&&!b.paid&&!b.bad&&b.docs?.invoice&&!monthly(b)){const due=invDue(b),days=invoiceRule().chase,n=b.chased||0,remind=i=>{b.chased=i+1;logWith(b,due+days[i]*864e5,'invoice-remind',[],{'請求書の金額':money(Math.max(0,left(b))),'請求書の期日':md(due)});};
  if(!b.overdue)step(md(due)+'の期日を過ぎる（請求書の支払いがない）',()=>{b.overdue=true;note(b,'請求書の支払いの期日（'+md(due)+'）を過ぎました','warn','take');if(days.length)remind(0);});
  else if(n<days.length)step(md(due+days[n]*864e5)+'になる（'+(n+1)+'回目の催促を送る）',()=>{note(b,(n+1)+'回目の催促のメールを送りました','','take');remind(n);});}
 if(s==='done'&&!b.paid&&!b.bad&&b.docs?.invoice)step('お客様が請求書から決済する',()=>{const sum=left(b);note(b,'お客様の決済（'+money(sum)+'）が完了しました','paid','take');settle(b,'決済リンク',sum,'作業終了後');sendReceipt(b);});
 if(s==='unpaid'&&!monthly(b)&&!b.overdue&&!b.failed)step('決済の期日を過ぎる',()=>{note(b,'決済の期日を過ぎました','warn','pay');b.overdue=true;log(b,+(bookingDates(baseOf(b)).chase||later(b)),'payment-remind');});
 if(s==='unpaid'&&!monthly(b)&&b.overdue&&unpaidRule()==='cancel')step('催促の後も決済がない',()=>{note(b,'催促の後も決済がなく、予約が自動でキャンセルされました','warn','pay');b.status='cancelled';log(b,+(bookingDates(baseOf(b)).stop||later(b)),'auto-cancel');});
 if(isRec(b)&&b.status!=='cancelled')seriesSteps(b,step);
 return frameSample(out);
}
const frameSample=out=>out.length?el('section',{class:'rough-bk-sample'},el('strong',{text:'見本の操作'}),el('span',{text:'お客様や決済会社、サーバーの動きの代わりです。押すと、届くメールが「送信したメール」に増えます。'}),el('div',{},out)):null;

// ---- one booking: the same parts in every layout ----
const brief=rows=>el('dl',{class:'rough-bk-brief'},rows.filter(Boolean).map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v))));
const section=(title,...children)=>el('section',{class:'rough-bk-part'},el('h3',{},title),...children);
const openMap=()=>toast('本番では、この住所を行き先に入れたGoogleマップが開きます（見本のため開きません）');
const mapButton=label=>button(icon('map-road'),openMap,{class:'rough-icon-button rough-bk-map','aria-label':label+'をGoogleマップで開く',title:'Googleマップで開く'});
const place=(text,label)=>el('span',{class:'rough-bk-place'},el('span',{text}),mapButton(label));
// Where the work happens: the pickup and drop-off for a move, otherwise the one address.
const placeRows=(b,at=place)=>[[b.to?'搬出元':'訪問先（'+b.kind+'）',at(b.address,b.to?'搬出元':'訪問先')],...(b.to?[['搬入先',at(b.to,'搬入先')]]:[])];
// The address itself as the link to Google Maps, as in the list's 現場.
const placeLink=(text,label)=>button(text,openMap,{class:'rough-tipbutton rough-bk-placelink','aria-label':label+'：'+text+'（Googleマップで開く）',title:'Googleマップで開く'});
const whoLine=b=>el('span',{class:'rough-bk-who'},el('span',{text:b.name}),...customerMarks(b));
// The one thing the vendor does next on this booking.
function nextAction(b,redraw){
 const s=statusOf(b);
 if(['unpaid','fixed'].includes(s)&&!b.staff)return button('割り当てを確定',()=>assign(b,redraw),{class:'primary'});
 if(s==='fixed')return button('作業を終了',()=>finish(b,redraw),{class:'primary'});
 if(s==='done'&&recordable(b))return button('受け取りを記録',()=>record(b,redraw),{class:b.docs?.invoice||monthAfter(b)?'':'primary'});
 if(s==='done'&&refundable(b)-amount(b)>0.004)return button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'});
 return null;
}
// Why it was cancelled, and the money still held. It is not given back on its own (AI案): the vendor refunds by hand
// with the 返金 button beside this text.
function cancelText(b){
 const held=refundable(b);
 return (b.cancelBy==='skip'?'定期のこの回は、お休みにしました。次の予約は、いつもどおり作ります。':b.cancelBy==='business'?'定期を終えたため、この予約を取り消しました。':b.cancelBy==='customer'?'お客様が予約をキャンセルしました。':'催促の後も決済がなかったため、予約は自動でキャンセルされました。\nお客様にお知らせのメールが送信されています。')
  +(held>0.004?'\n受け取ったお金（'+money(held)+'）は、自動では返金されません。':'');
}
function nextBox(b,redraw){
 const s=statusOf(b),todo=needsAction().filter(x=>x.b===b);
 const text=b.status==='cancelled'?cancelText(b):s==='pick'?'お客様が希望した日時から1つ選び、「日時を確定」を押してください。\n金額を直して見積書を送る時は、日時を確定する前に「見積書を添付」から行います。':nextText(b).join('\n');
 return el('div',{class:'rough-bk-nextbox'+(todo.length?' is-todo':'')},
  todo.length?el('div',{class:'rough-bk-nextkinds'},todo.map(t=>el('span',{class:'rough-todo-kind',text:'対応が必要：'+t.kind}))):null,
  el('div',{class:'rough-bk-nextrow'},el('p',{class:'rough-bk-nexttext',text}),b.status==='cancelled'?(refundable(b)>0.004?button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}):null):nextAction(b,redraw)));
}
// One wished time. The order and 日時を確定 share the top line; under the time, that day's bookings,
// the route from the office with each drive, the driving this time adds to the day (one number, as ServiceTitan
// shows it) and who works sit under labels, every time in the same fixed column so they line up.
// 案A's cards say only 確定 (the date is right beside it); the screen reader still hears which date.
// 案A leaves out who works: the assignment step lists only the people who can work that time.
// That day's bookings with this candidate put in its place (area null), so the list shows where it falls.
const dayWith=x=>{const d=new Date(x.at),mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
 return [...x.day,[d.getHours()+':'+String(d.getMinutes()).padStart(2,'0'),null]].sort((p,q)=>mins(p[0])-mins(q[0]));};
// The day as the crew drives it: each stop in time order with the drive to it. The first drive starts at the
// office (会社情報); neither the office nor that first drive is listed (the ⓘ by 日時選択 says so).
// This booking is driven to at its pick-up and left from its drop-off.
function route(b,x){
 const out=[];let at=areaOf(companySnapshot().address);
 for(const [t,a] of dayWith(x)){const to=a??areaOf(b.address);out.push({t,label:a??'この予約（'+areasOf(b).join('→')+'）',me:a==null,m:at?drive(at,to):null});at=a??areaOf(b.to||b.address);}
 return out;
}
function slotCard(b,x,i,redraw,short=false){
 const tm=t=>el('span',{class:'rough-bk-tm',text:t||''});
 const row=(k,...v)=>[el('dt',{text:k}),el('dd',{},...v)];
 return el('div',{class:'rough-bk-slot'},
  el('div',{class:'rough-bk-slothead'},el('span',{class:'rough-bk-order'},'第'+(i+1)+'希望',x===shortest(b)?el('span',{class:'rough-bk-neartag',text:'移動が一番短い'}):null),
   button(short?'確定':'日時を確定',()=>choose(b,x,redraw),{class:'primary rough-bk-slotbtn','aria-label':when(x.at)+'で日時を確定'})),
  el('strong',{class:'rough-bk-slotwhen',text:when(x.at)}),
  el('dl',{class:'rough-bk-slotinfo'},
   el('dd',{class:'rough-bk-route','aria-label':'車の移動と予約の順'},route(b,x).flatMap((r,k)=>[k&&r.m!=null?el('span',{class:'rough-bk-hop'+(r.me?' is-in':'')},el('span',{class:'rough-bk-dots','aria-hidden':'true'}),el('span',{text:'移動 '+r.m+'分'})):null,
    el('span',{class:'rough-bk-stop'+(r.me?' rough-bk-me':'')},tm(r.t),el('span',{text:r.label}))])),
   ...(short?[]:row('出勤',onShift(x.at).length?onShift(x.at).join('・'):el('span',{class:'rough-bk-warn',text:'いません'})))));
}
// The drive into this booking from the booking before it that day (none on a day where it comes first:
// the leg from the office is not shown, so it is not compared either).
const moveIn=(b,x)=>{const r=route(b,x),k=r.findIndex(s=>s.me);return k>0?r[k].m:null;};
// The open candidate with the shortest drive into it (none when two are equal).
const shortest=b=>{const open=b.slots.map(x=>[x,moveIn(b,x)]).filter(([,t])=>t!=null).sort((p,q)=>p[1]-q[1]);return open[0]&&!(open[1]&&open[1][1]===open[0][1])?open[0][0]:null;};
// 案A keeps the surface to the button; the window it opens explains it (tip=false).
const otherDate=(b,redraw,short=false,tip=true)=>el('div',{class:'rough-bk-other'},button(short?'他の日時':'他の日時を提案',()=>propose(b,redraw),{'aria-label':'他の日時を提案'}),!tip?null:infoTip('お客様の希望の日時に合わない時は、こちらから他の日時を提案してください。\n提案した日時は、お客様にメールで届きます。','他の日時を提案の説明'));
// A visit of a 定期 taken off with この回を休む is お休み, not a cancel: the 定期 goes on.
const goneName=b=>b.cancelBy==='skip'?'お休み':'キャンセル';
const headLine=b=>el('div',{class:'rough-bk-top'},b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):pill(b),b.status!=='cancelled'&&payOf(b)[1]?payTag(b):null,el('span',{text:'受付番号 '+b.no}),el('span',{text:'受付日時 '+fmt(b.got)}));
function parts(b,redraw,{withPlace=true}={}){
 const s=statusOf(b);
 const out={head:headLine(b),next:nextBox(b,redraw),cancelled:b.status==='cancelled'};
 // A visit taken off when its 定期 ended still holds the ending's mail for 10 minutes: the sample can let it go.
 if(out.cancelled){if(b.pending)out.sample=sampleSteps(b,redraw);return out;}
 out.customer=section('お客様',brief([['お名前',el('span',{class:'rough-bk-who'},el('span',{text:b.name}),b.isNew?el('span',{class:'rough-bk-new',text:'NEW'}):null)],
  ['顧客ID',el('span',{class:'rough-bk-who'},button(b.id,()=>toast('本番では、顧客名簿でこのお客様の詳しい情報が開きます（顧客名簿は、予約一覧の後に作ります）'),{class:'rough-bk-idlink',title:'顧客名簿で開く'}),
   infoTip('顧客IDを押すと、顧客名簿で電話番号・メール・きっかけ・これまでの予約・返金などを見られます。\nマーカーは、顧客名簿で付けます。','顧客IDの説明'))],
  ['登録の住所',b.home||b.address],['受付番号',b.no],['フラグ',el('span',{class:'rough-flag',text:flagName(b.flag)})],
  ['マーカー',marksOf(b).length?el('span',{class:'rough-bk-who'},marksOf(b).map(m=>el('span',{class:'rough-marker',text:m}))):el('span',{class:'rough-bk-none',text:'なし'})]]));
 out.request=section('依頼内容',brief([['サービス内容',b.service],['料金表の金額',money(b.price)],...(withPlace?placeRows(b):[]),['写真・動画',mediaStrip(b.media,b.name+' 様の写真・動画')]]));
 out.when=s==='pick'?el('section',{class:'rough-bk-part rough-bk-pick','aria-label':'予約日時の候補'},withPlace?null:el('h3',{},'予約日時'),
  el('div',{class:'rough-bk-slots'},b.slots.map((x,i)=>slotCard(b,x,i,redraw,!withPlace))),
  withPlace?otherDate(b,redraw):null)
  :section('予約日時',el('div',{class:'rough-bk-line'},el('p',{class:'rough-bk-when',text:when(b.at)+(s==='offered'?'（提案中）':'')}),
   ['offered','unpaid','fixed'].includes(s)&&b.status!=='cancelled'?button(icon('edit'),()=>changeDate(b,redraw),{class:'rough-icon-button','aria-label':'予約日時を変更',title:'予約日時を変更'}):null));
 out.staff=b.at&&s!=='offered'?el('div',{},
  section('割り当て',el('div',{class:'rough-bk-line'},brief(!b.staff?[['個人・チーム',el('span',{class:'rough-bk-warn',text:'まだ決まっていません'})]]:teamOf(b.staff)?[['チーム',whoLabel(b.staff)],['メンバー',teamOf(b.staff).join('・')]]:[['個人',b.staff]]),
   s==='done'?null:button(icon('edit'),()=>assign(b,redraw),{class:'rough-icon-button','aria-label':'割り当てを編集',title:'編集'}))),
  section('車両',el('div',{class:'rough-bk-line'},brief([['使う車両',b.car||'なし']]),
   s==='done'?null:button(icon('edit'),()=>assignCar(b,redraw),{class:'rough-icon-button','aria-label':'車両を編集',title:'編集'})))):null;
 if(!['pick','offered'].includes(s)){
  const acts=[],dep=depOf(b);
  if(recordable(b)&&(s==='unpaid'||s==='done'))acts.push(button('受け取りを記録',()=>record(b,redraw)));
  if(refundable(b)>0.004)acts.push(button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}));
  out.pay=section('支払い',brief([['金額',money(amount(b))+(b.final!=null?'（確定金額）':'')],dep?['一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))]:null,taken(b)?['受け取り済み',money(taken(b))]:null,s==='done'&&left(b)>0?['残り',money(left(b))]:null,['支払い',payTag(b)],b.refunded?['返金済み',money(b.refunded)]:null,
   ['払い方',monthAfter(b)?'定期（毎月決まった日にまとめて請求）':monthAhead(b)?'定期（前の月に翌月分をまとめて）':isRec(b)&&pre(b)?'定期（予約の前に1回ごと）':isRec(b)?'定期（作業の後に1回ごと）':dep?'一部入金（予約時に一部、残りは作業終了後）':before()?'全額前払い（予約時に決済リンク）':'後払い（作業終了後にその場で）']]),acts.length?el('div',{class:'rough-bk-actions'},acts):null);
 }
 const sentWith=k=>(b.mails||[]).find(m=>m.files?.includes(k));
 out.quote=section(['見積書・請求書・領収書',b.final==null?infoTip('作業を終了する時に、確定金額を入れます。\nその場で受け取った時は、領収書（PDF）をメールで送ります。\n受け取らなかった時は、請求書（PDF）と決済リンクをメールで送ります。','書類の説明'):null],
  el('div',{class:'rough-bk-line'},brief([['金額',money(b.quote??b.price)+'（'+inGst('GST込み・')+(b.quote!=null?'見積書で直した金額':'予約フォームの金額')+'）'],
    ['見積書',b.quote!=null?docButton(b,'quote'):s==='pick'?el('span',{class:'rough-bk-who'},button('見積書を添付',()=>quoteDialog(b,redraw),{class:'rough-link-button'}),infoTip('写真・動画を見て、金額を直す時だけ使います。\n使わない時は、予約フォームの金額のまま進みます。','見積書の添付の説明')):'添付していません'],
    b.quote!=null?['送信',sentWith('quote')?'「'+mailLabel(sentWith('quote').type)+'」に添付して送りました（'+fmt(sentWith('quote').t)+'）':'日時を確定すると、「見積書の送付」のメールに添付して送ります'+(!before()&&changed(b)?'（金額を直したため、お客様の「はい」を待ちます）':'')]:null]),
   s==='pick'&&b.quote!=null?el('div',{class:'rough-bk-quoteacts'},button(icon('edit'),()=>quoteDialog(b,redraw),{class:'rough-icon-button','aria-label':'見積書の金額を直す',title:'金額を直す'})):null),
  b.final!=null?brief([['確定金額',money(b.final)+inGst('（GST込み）')],...['invoice','receipt'].filter(k=>b.docs?.[k]).flatMap(k=>[[DOC_NAMES[k],docButton(b,k)],['送信',sentWith(k)?'「'+mailLabel(sentWith(k).type)+'」に添付して送りました（'+fmt(sentWith(k).t)+'）':'—']])]):null);
 out.sample=sampleSteps(b,redraw);
 return out;
}
const pick=(p,keys)=>keys.map(k=>p[k]).filter(Boolean);
// ---- the flow of one booking, stage by stage ----
// Prepaid and recurring pay before the work; postpaid takes the money after it.
const MAIL_STAGE={'invoice-remind':'take','plan-reopen':'got','month-remind':'plan','month-fail':'plan','next-visit':'got','plan-change':'got','plan-schedule':'got','visit-skip':'plan','plan-end':'got','month-pay':'pay','month-bill':'take','month-receipt':'take','date-add':'date','quote-yes':'date','invoice-mail':'take','receipt-mail':'take','booking-reply':'got','booking-notice':'got','date-confirm':'date','payment-link':'pay','payment-remind':'pay','auto-cancel':'pay','booking-fixed':'fixed','date-change':'date'};
function flow(b){
 const s=statusOf(b),p=pre(b),dep=depOf(b);
 const keys=!p?['got','date','fixed','done','take']:dep?['got','date','pay','fixed','done','take']:['got','date','pay','fixed','done'];
 const names={got:'受付',date:'日時選択',pay:dep?'一部入金':'支払い',fixed:'スタッフの割り当て',done:'作業終了',take:'支払い完了'};
 const here={pick:'date',offered:'date',unpaid:'pay',fixed:b.staff?'done':'fixed',done:b.paid?null:keys.includes('take')?'take':'done'}[s];
 const now=b.status==='cancelled'?-1:here?keys.indexOf(here):keys.length;
 return keys.map((k,i)=>({k,name:names[k],state:b.status==='cancelled'?(i<=1?'is-done':'is-off'):i<now?'is-done':i===now?'is-now':''}));
}
const stageBar=b=>el('ol',{class:'rough-bk-steps','aria-label':'予約の流れ'},flow(b).map((x,i)=>el('li',{class:x.state},el('span',{text:x.state==='is-done'?'✓':String(i+1)}),x.name)));
// What each stage card shows (案A).
function stageBody(b,k,redraw){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),line=(label,v)=>el('div',{class:'rough-bk-kv'},el('span',{text:label}),el('strong',{},v));
 if(k==='got')return [line('受付日時',fmt(b.got)),line('サービス',clipText(b.service)),line('写真・動画',mediaText(b.media))];
 if(k==='date'){
  if(s==='pick')return [line('見積書',b.quote==null?button('見積書を添付',()=>quoteDialog(b,redraw),{class:'rough-link-button'}):'添付する（'+money(b.quote)+'）'),el('div',{class:'rough-bk-minislots'},b.slots.map((x,i)=>el('div',{class:'rough-bk-minislot'},
    el('span',{text:'第'+(i+1)+'希望'}),el('strong',{text:when(x.at)}),el('small',{class:!onShift(x.at).length?'rough-bk-warn':'',text:'出勤 '+onShift(x.at).length+'人・予約 '+x.day.length+'件'}),
    button('日時を確定',()=>choose(b,x,redraw),{class:'primary'})))),button('他の日時を提案',()=>propose(b,redraw),{class:'rough-link-button'})];
  return [line('予約日時',when(b.at)+(s==='offered'?'（提案中）':'')),s==='offered'?line('返事の期日',d.reply):null];
 }
 if(k==='pay'){
  const acts=[!b.paid&&s==='unpaid'?button('受け取りを記録',()=>record(b,redraw)):null,refundable(b)>0.004?button('返金',()=>refund(b,redraw),{class:'rough-bk-refund'}):null];
  return [depOf(b)?line('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))):line('金額',money(amount(b))),line('支払い',payTag(b)),s==='unpaid'&&!b.overdue&&!b.failed?line('決済の期日',d.pay):null,b.refunded?line('返金済み',money(b.refunded)):null,...acts];
 }
 if(k==='fixed'){
  if(!b.at||['pick','offered'].includes(s))return [el('p',{class:'rough-bk-later',text:'予約日時が決まると、割り当てを決められます。'})];
  return [line('割り当て',b.staff?whoLabel(b.staff):el('span',{class:'rough-bk-warn',text:'まだ決まっていません'})),line('車両',b.car||'なし'),s==='done'?null:button(b.staff?'割り当てを変更':'割り当てを確定',()=>assign(b,redraw),{class:b.staff?'rough-link-button':'primary'})];
 }
 if(k==='done')return s==='done'?[line('作業','完了')]:s==='fixed'&&!b.staff?[line('予約日時',when(b.at)),el('p',{class:'rough-bk-later',text:'割り当てが決まった後に、作業終了にします。'})]:s==='fixed'?[line('予約日時',when(b.at)),button('作業を終了',()=>finish(b,redraw),{class:'primary'})]:[el('p',{class:'rough-bk-later',text:'確定した後に、作業終了にします。'})];
 if(k==='take')return s==='done'?[line('確定金額',money(amount(b))),taken(b)?line('受け取り済み',money(taken(b))):null,!b.paid?line('残り',money(left(b))):null,line('支払い',payTag(b)),recordable(b)?button('受け取りを記録',()=>record(b,redraw),{class:'primary'}):null]:[el('p',{class:'rough-bk-later',text:monthAfter(b)?'毎月決まった日に、その月の分をまとめて請求します。':depOf(b)?'作業の後に、残りをその場で受け取ります。':'作業の後に、その場で受け取ります。'})];
 return [];
}
// Everything that happened to one booking, oldest first, each tagged with its stage.
function timeline(b){
 const keys=flow(b).map(x=>x.k),fit=k=>keys.includes(k)?k:k==='pay'?'take':k==='take'?'pay':'got';
 return [{t:b.got,text:visitN(b)>1?'定期の予約として、サーバーが作りました（'+b.n+'回目）':'予約フォームから受付',kind:'',stage:'got'},...(b.events||[]).map(e=>({...e,stage:fit(e.stage||'got')})),
  ...(b.mails||[]).map(m=>({t:m.t,mail:m,stage:fit(MAIL_STAGE[m.type]||'got')}))].sort((x,y)=>x.t-y.t);
}
const toWhom=m=>m.type==='booking-notice'?'御社':'お客様';
const logRow=(b,x)=>el('li',{class:x.mail?'is-mail':x.kind?'is-'+x.kind:''},
 el('span',{class:'rough-bk-time',text:fmt(x.t)}),
 x.mail?el('span',{class:'rough-bk-histtext'},icon('envelope'),' ',mailLabel(x.mail.type)+(mailLabel(x.mail.type).includes('あて')?'':'（'+toWhom(x.mail)+'あて）')+mailState(x.mail),x.mail.files?.length?el('span',{class:'rough-bk-clip',title:'添付：'+x.mail.files.map(k=>fileName(b,k)).join('、')},' ',icon('paperclip'),' '+x.mail.files.map(k=>DOC_NAMES[k]).join('・')):null):el('span',{class:'rough-bk-histtext',text:x.text}),
 x.mail?button('詳細',()=>roughDialog(mailLabel(x.mail.type)+'（受付番号 '+b.no+'）',mailWith(b,x.mail.type,x.mail.files,undefined,undefined,true,x.mail.html),{width:640}),{class:'rough-link-button'}):null);
// What has just happened and what the booking is waiting for (案A).
function nowLine(b){
 const s=statusOf(b),last=timeline(b).at(-1);
 const happened=last.mail?'「'+mailLabel(last.mail.type).replace(/（.*あて）/,'')+'」を'+toWhom(last.mail)+'に送りました':last.text;
 const waiting=b.status==='cancelled'?'この予約はキャンセルされました':s==='pick'?'日時を決めてください':s==='offered'?(b.late?'お客様の返事の期日を過ぎています':'お客様の返事を待っています')
  :s==='unpaid'?(b.overdue||b.failed?'決済の期日を過ぎています':'お客様の'+(depOf(b)?'一部入金の':'')+'支払いを待っています'):s==='fixed'?(b.staff?'作業日（'+when(b.at)+'）を待っています':'割り当ての決定を待っています')
  :b.paid?'すべて完了しました':monthAfter(b)?'毎月の請求日を待っています':b.docs?.invoice?'お客様の支払いを待っています（請求書を送信済み）':'お客様からの受け取りを待っています';
 return el('div',{class:'rough-bk-nowline'+(b.status==='cancelled'||/過ぎ/.test(waiting)?' is-warn':''),role:'status'},el('span',{class:'rough-bk-nowlabel',text:'いまの状況'}),
  el('span',{class:'rough-bk-time',text:fmt(last.t)}),el('span',{class:'rough-bk-nowtext',text:happened}),el('span',{class:'rough-bk-nowwait',text:'→ '+waiting}));
}
function stageCards(b,redraw){
 const items=timeline(b),off=b.status==='cancelled';
 return el('div',{class:'rough-bk-flow',role:'list','aria-label':'予約の流れ'},flow(b).map((x,i)=>{
  const mine=items.filter(e=>e.stage===x.k),body=off?stageBody(b,x.k,redraw).filter(n=>n&&n.tagName!=='BUTTON'&&!n.classList?.contains('rough-bk-minislots')):stageBody(b,x.k,redraw).filter(Boolean);
  return el('section',{class:'rough-bk-stage '+x.state,role:'listitem'},
   el('h3',{},el('span',{class:'rough-bk-stageno',text:x.state==='is-done'?'✓':String(i+1)}),x.name,x.state==='is-now'?el('span',{class:'rough-bk-nowtag',text:'いまここ'}):null),
   el('div',{class:'rough-bk-stagebody'},...body),
   mine.length?el('ol',{class:'rough-bk-history rough-bk-stagelog','aria-label':x.name+'の経過'},mine.map(e=>logRow(b,e))):null);
 }));
}
// Everything that happened, newest last (案B・案C).
// The history beside the request, no taller than the request: more lines scroll inside it,
// opened at the newest, so the wished times below stay on the first screen.
function cappedHistory(b){
 const h=history(b),ol=h.querySelector('ol'),box=el('div',{class:'rough-bk-histscroll'});
 ol.replaceWith(box);box.append(ol);
 requestAnimationFrame(()=>{box.scrollTop=box.scrollHeight;});
 return h;
}
// Choosing the date (案B・C): the wished times first, as the widest and heaviest row, then the request
// on the left and the history on the right, no taller than the request.
function pickLayout(b,p){
 const cols=(main,side,cls='')=>el('div',{class:'rough-bk-cols'+cls},el('div',{class:'rough-bk-colmain'},...[main].flat()),el('div',{class:'rough-bk-colside'},side));
 return [el('div',{class:'rough-bk-wide'},p.when),cols(p.request,cappedHistory(b),' is-capped'),cols(p.quote,p.customer)];
}
function history(b){
 return section('途中経過',
  el('ol',{class:'rough-bk-history'},timeline(b).map(x=>logRow(b,x))));
}
// The booking with its content on the left and its history on the right (案B・C).
function twoColumns(b,ui){
 const p=parts(b,ui.redraw);
 return el('div',{class:'rough-bk-detail2'},el('h2',{class:'rough-bk-title'},whoLine(b)),p.head,p.cancelled?null:stageBar(b),p.next,
  ...(statusOf(b)==='pick'?pickLayout(b,p):[el('div',{class:'rough-bk-cols'},el('div',{class:'rough-bk-colmain'},...pick(p,['when','staff','pay','quote','customer','request'])),el('div',{class:'rough-bk-colside'},history(b)))]),p.sample);
}
// 案A copies Jobber's job page whole (2026-12-07 本人「まず全部取り入れて、要らないものを省く」): the top card,
// profitability, line items, labor, expenses, visits, billing, the industry card and notes on the right.
// Our own parts sit inside that frame: the stage bar, choosing a wished time, the photos and the quote.
// Costs, hourly rates and the work times of finished samples are made-up sample figures.
function historyDialog(b){
 roughDialog('途中経過',el('ol',{class:'rough-bk-history rough-bk-histlist'},timeline(b).map(x=>logRow(b,x))),{width:460});
}
const ME='Alex Morgan',PEOPLE=STAFF.filter(x=>x.field).map(x=>x.name);
const RATE={'Alex Morgan':36,'Priya Nair':34,'Marcus Bell':32,'Kevin Doyle':30};
const round2=n=>Math.round(n*100)/100;
const unitCost=b=>round2(b.price*0.35);
const md=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日';};
const day=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
const hm=t=>{const d=new Date(t);return d.getHours()+':'+pad(d.getMinutes());};
// Finished samples worked two hours from the booked time, one row per person in the team.
const laborOf=b=>b.labor??(b.status==='done'&&b.staff?(teamOf(b.staff)||[b.staff]).map(who=>({who,from:+new Date(b.at),to:+new Date(b.at)+72e5,note:''})):[]);
const laborCost=x=>round2((x.to-x.from)/36e5*(RATE[x.who]||0));
const hours=x=>{const m=Math.round((x.to-x.from)/6e4);return Math.floor(m/60)+':'+pad(m%60);};
const expensesOf=b=>b.expenses||[];
const kindOf=b=>isRec(b)?'定期（'+everyText(seriesOf(b))+'）':'1回だけ';
// 請求 says how a 定期 is billed; 支払いの時期 says when this visit's money is taken (the deposit only at the first).
const billOf=b=>isRec(b)?UNIT_NAMES[unitOf(b)]:'—';
const howPay=b=>depOf(b)?'一部入金':pre(b)?'全額前払い':'後払い';
// Only 全額前払い takes money automatically; the customer says yes or no at the first payment.
const autoPay=b=>!isRec(b)||!before()||deposit()?'なし':seriesOf(b).auto?'あり':visitN(b)===1&&!taken(b)?'1回目の決済で選ぶ':'なし';
// 種類 and 自動の引き落とし only mean something to a vendor that takes 定期 bookings.
const recurringOn=()=>vendorSetting('recurring')==='on';
const partHead=(title,...tools)=>el('div',{class:'rough-bk-parthead'},el('h3',{},...[title].flat()),el('div',{class:'rough-bk-parttools'},...tools.filter(Boolean)));
const addButton=(label,fn)=>button(icon('plus'),fn,{class:'rough-bk-add','aria-label':label,title:label});
const numCell=t=>el('td',{class:'is-num',text:t});
const emptyRow=(n,text)=>el('tr',{},el('td',{colspan:n,class:'rough-bk-linesempty',text}));
const lines=(heads,rows,n=heads.length)=>el('div',{class:'rough-bk-linescroll'},el('table',{class:'rough-bk-lines'},
 el('thead',{},el('tr',{},heads.map(([h,num])=>el('th',{scope:'col',class:num?'is-num':'',text:h})))),el('tbody',{},rows)));
const label=(k,v)=>el('div',{class:'rough-bk-stat'},el('span',{text:k}),el('strong',{},v));
// While choosing the date, attaching a quote takes Jobber's main button spot at the top right, so it is on the
// first screen; the dialog shows the photos and videos beside the amount.
// The page's top: the name and the history. A cancelled booking keeps its reception details here, as it has no steps.
function jobHead(b){
 const gone=b.status==='cancelled';
 const acts=el('div',{class:'rough-bk-jobacts'},
  button(tileIcon('history',30),()=>historyDialog(b),{class:'rough-icon-button rough-bk-histbtn','aria-label':'途中経過を見る',title:'途中経過'}));
 return el('section',{class:'rough-bk-jobhead'},
  el('div',{class:'rough-bk-jobtop is-title'},el('h2',{class:'rough-bk-jobtitle'},clipText(b.name+' 様の予約','rough-bk-titlename')),
   gone?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):null,acts),gone?reception(b):null);
}
// What came in (受付): who and where, the booking's numbers, the service and its photos and videos.
// Enough to choose a date; the cost and price lines sit with the money, under the payment step.
// The papers as small tiles (local PNG files next to the other icons): the quote is the red PDF.
// Every paper is a PDF: one page-shaped mark for all three (the name beside it says which).
const DOC_ART={quote:'doc-pdf',invoice:'doc-pdf',receipt:'doc-pdf',month:'doc-pdf',monthrc:'doc-pdf'};
const docArt=(k,size)=>el('img',{src:new URL('./icons/'+DOC_ART[k]+'.png',import.meta.url).href,width:size,height:size,alt:'',class:'rough-bk-docart'});
const docMark=(b,k)=>button([docArt(k,32),el('span',{text:DOC_NAMES[k]})],()=>openDoc(b,k),{class:'rough-bk-docmark','aria-label':DOC_NAMES[k]+'を開く'});
const tagMark=k=>el('span',{class:'rough-tagmark','aria-hidden':'true',text:k==='flag'?'🚩':'🏷️'});
// フラグ・マーカー sit after the customer ID, which has the same length for every customer, so they
// keep the same place on every booking (the name line holds only the name). Each slot is kept even when empty. A second marker and more go into the first one's tip.
function clientTags(b){
 const m=marksOf(b);
 return el('span',{class:'rough-bk-clienttags'},
  el('span',{class:'rough-bk-tagbox is-flag'},el('span',{class:'rough-flag rough-taglabel'},tagMark('flag'),el('span',{text:flagName(b.flag)}))),
  el('span',{class:'rough-bk-tagbox is-marker'},m.length?el('span',{class:'rough-marker rough-taglabel is-'+markerColor(m[0]),title:m.join('、')},tagMark('tag'),el('span',{text:m[0]+(m.length>1?' +'+(m.length-1):'')})):null));
}
// The address always takes two lines (the second is empty when there is only one address), so the
// evenly spread rows sit at the same height on every booking. A moving job whose home address also
// differs is the one case with a third line.
function placeLines(b,home){
 const line=(label,value)=>el('div',{class:'rough-bk-clientplace'},el('span',{class:'rough-bk-clientlabel',text:label}),value);
 const rows=[...placeRows(b,placeLink).map(([label,value])=>line(label,value)),...(home?[line('登録の住所',el('span',{text:home}))]:[])];
 while(rows.length<2)rows.push(line('',el('span',{'aria-hidden':'true'})));
 return rows;
}
function reception(b,r,pick=false){
 const home=b.home&&b.home!==b.address?b.home:null;
 const client=el('div',{class:'rough-bk-client'},
  el('div',{class:'rough-bk-clientname'},el('strong',{},clipText(b.name))),
  el('div',{class:'rough-bk-clientid'},button(b.id,()=>toast('本番では、顧客名簿でこのお客様の詳しい情報が開きます（顧客名簿は、予約一覧の後に作ります）'),{class:'rough-bk-idlink',title:'顧客名簿で開く'}),clientTags(b)),
  ...placeLines(b,home));
 const facts=brief([['受付番号',b.no],['受付日時',fmt(b.got)],['サービス',clipText(b.service)],['広告の媒体',mediumName(b.via)],recurringOn()?['種類',kindOf(b)]:null,recurringOn()?['請求',billOf(b)]:null,
  ['支払いの時期',howPay(b)],recurringOn()?['自動の引き落とし',autoPay(b)]:null,['写真・動画',b.media.length?mediaCounts(b.media,i=>mediaDialog(b.media,i,b.name+' 様の写真・動画')):'送られていません']]);
 return el('div',{class:'rough-bk-jobgrid'},client,facts);
}
// Jobber's profitability strip: price, less item cost, labour and expenses, is the profit; hidden with one click.
const PROFIT_STORE='sukimakun-preview-bkprofit';
function profitCard(b,r){
 let open=true;try{open=sessionStorage.getItem(PROFIT_STORE)!=='off';}catch{/* shown */}
 const price=amount(b),cost=unitCost(b),labor=round2(laborOf(b).reduce((n,x)=>n+laborCost(x),0)),spent=round2(expensesOf(b).reduce((n,x)=>n+x.sum,0));
 const profit=round2(price-cost-labor-spent),rate=price?Math.round(profit/price*10000)/100:0;
 const flip=()=>{try{sessionStorage.setItem(PROFIT_STORE,open?'off':'on');}catch{/* this view only */}r();};
 const toggle=button([open?'利益を隠す':'利益を見る',' ',icon('chevron-down')],flip,{class:'rough-bk-profittoggle'+(open?' is-open':''),'aria-expanded':String(open)});
 if(!open)return el('section',{class:'rough-bk-profit'},toggle);
 const part=(k,v,c)=>el('div',{class:'rough-bk-stat'},el('span',{},c?el('i',{class:'rough-bk-key is-'+c}):null,k),el('strong',{text:money(v)}));
 const sign=t=>el('span',{class:'rough-bk-sign',text:t});
 const pie=[cost,labor,spent,Math.max(0,profit)],all=pie.reduce((n,x)=>n+x,0)||1;
 let at=0;const stops=pie.map((x,i)=>{const from=at;at+=x/all*360;return ['var(--pf'+i+')',from+'deg',at+'deg'].join(' ');}).join(',');
 return el('section',{class:'rough-bk-profit'},toggle,
  el('div',{class:'rough-bk-profitrow'},
   el('div',{class:'rough-bk-margin'},el('strong',{text:rate.toFixed(2)+'%'}),el('span',{text:'利益率'})),
   el('div',{class:'rough-bk-profitsum'},part('合計金額',price),sign('−'),part('原価',cost,0),sign('−'),part('人件費',labor,1),sign('−'),part('経費',spent,2),sign('＝'),part('利益',profit,3)),
   el('span',{class:'rough-bk-pie',role:'img','aria-label':'原価・人件費・経費・利益の割合',style:'background:conic-gradient('+stops+')'})));
}
// What was asked, as Jobber's line items (cost and price per unit), then the totals, with the photos and videos under it.
// While choosing the date: the attached quote, its amount to fix and taking it off; or attaching one.
function itemsCard(b,r,title='料金明細'){
 const q=b.quote!=null,cost=unitCost(b);
 const foot=(k,v,strong=false)=>el('tr',{class:strong?'is-total':''},el('td',{colspan:4,text:k}),numCell(v));
 const table=lines([['サービス'],['数量',1],['原価',1],['単価',1],['合計',1]],[el('tr',{},el('td',{},el('strong',{class:'rough-bk-itemname',text:b.service}),el('span',{class:'rough-bk-itemnote',text:'予約フォームの料金表から'})),numCell('1'),numCell(money(cost)),numCell(money(b.price)),numCell(money(b.price))),
  ...(b.extra||[]).filter(x=>x.ok&&x.add>0).map(x=>el('tr',{},el('td',{},el('strong',{class:'rough-bk-itemname',text:'追加の作業（'+md(x.at)+'）'}),el('span',{class:'rough-bk-itemnote',text:'日時を追加'})),numCell('1'),numCell('—'),numCell(money(x.add)),numCell(money(x.add))))]);
 table.querySelector('table').append(el('tfoot',{},foot('原価の合計',money(cost)),q?foot('見積書で直した金額',money(b.quote)):null,b.final!=null?foot('確定金額',money(b.final)):null,foot('合計'+inGst('（GST込み）'),money(amount(b)),true)));
 return el('section',{class:'rough-bk-part rough-bk-ask rough-bk-items'},partHead(title),table);
}
function laborDialog(b,r){
 const who=el('select',{'aria-label':'人'},PEOPLE.map(n=>el('option',{value:n},n)));who.value=b.staff&&!teamOf(b.staff)?b.staff:ME;
 const base=b.at?new Date(b.at):new Date(NOW),day=el('input',{type:'date'}),from=el('input',{type:'time'}),to=el('input',{type:'time'}),memo=el('input',{type:'text'});
 day.value=base.getFullYear()+'-'+pad(base.getMonth()+1)+'-'+pad(base.getDate());from.value=pad(base.getHours())+':'+pad(base.getMinutes());to.value=pad(base.getHours()+2)+':'+pad(base.getMinutes());
 const fWho=field('人',who,292),fDay=field('日付',day,292),fFrom=field('始めた時刻',from,140),fTo=field('終えた時刻',to,140),fMemo=field('メモ',memo,600);
 roughDialog('作業時間を追加',el('div',{class:'rough-form'},fWho,fDay,el('div',{class:'rough-bk-pair'},fFrom,fTo),fMemo),{saveLabel:'作業時間を保存',tip:'人件費は、作業時間 × その人の時給で出します（見本の時給）。',onSave(){
  [fDay,fFrom,fTo].forEach(f=>f.setError(''));
  const t=x=>+new Date(day.value+'T'+x.value);
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  if(!from.value||!to.value||!(t(to)>t(from))){fTo.setError('終えた時刻は、始めた時刻より後にしてください。');to.focus();return '入力を確認してください。';}
  b.labor=[...laborOf(b),{who:who.value,from:t(from),to:t(to),note:memo.value.trim()}];note(b,'作業時間（'+who.value+'）を記録しました');r();toast('受付番号 '+b.no+'：作業時間を保存しました');}});
}
function laborCard(b,r){
 const rows=laborOf(b).map(x=>el('tr',{},el('td',{},whoNode(x.who)),el('td',{},x.note?clipText(x.note):el('span',{class:'rough-bk-none',text:'—'})),el('td',{text:md(x.from)}),el('td',{text:hm(x.from)+'〜'+hm(x.to)}),numCell(hours(x)),numCell(money(laborCost(x)))));
 return el('section',{class:'rough-bk-part'},partHead('作業時間',addButton('作業時間を追加',()=>laborDialog(b,r))),
  lines([['人'],['メモ'],['日付'],['時間帯'],['時間',1],['人件費',1]],rows.length?rows:[emptyRow(6,'この予約で働いた時間を、ここに記録できます。')]));
}
function expenseDialog(b,r){
 const item=el('input',{type:'text'}),memo=el('input',{type:'text'}),day=el('input',{type:'date'}),sum=el('input',{type:'number',min:'0.01',step:'0.01'});
 const base=new Date(b.at||NOW);day.value=base.getFullYear()+'-'+pad(base.getMonth()+1)+'-'+pad(base.getDate());
 const fItem=field('品目',item,292),fMemo=field('説明',memo,600),fDay=field('日付',day,292),fSum=field('金額（$）',sum,292);
 roughDialog('経費を追加',el('div',{class:'rough-form'},fItem,fMemo,fDay,fSum),{saveLabel:'経費を保存',onSave(){
  [fItem,fDay,fSum].forEach(f=>f.setError(''));const v=Number(sum.value);
  if(!item.value.trim()){fItem.setError('品目を入れてください。');item.focus();return '入力を確認してください。';}
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  if(!(v>0)){fSum.setError('金額を入れてください。');sum.focus();return '入力を確認してください。';}
  b.expenses=[...expensesOf(b),{item:item.value.trim(),memo:memo.value.trim(),t:+new Date(day.value+'T12:00'),sum:round2(v)}];note(b,'経費（'+item.value.trim()+' '+money(round2(v))+'）を記録しました');r();toast('受付番号 '+b.no+'：経費を保存しました');}});
}
function expenseCard(b,r){
 const rows=expensesOf(b).map(x=>el('tr',{},el('td',{},clipText(x.item)),el('td',{},x.memo?clipText(x.memo):el('span',{class:'rough-bk-none',text:'—'})),el('td',{text:md(x.t)}),numCell(money(x.sum))));
 return el('section',{class:'rough-bk-part'},partHead('経費',addButton('経費を追加',()=>expenseDialog(b,r))),
  lines([['品目'],['説明'],['日付'],['金額',1]],rows.length?rows:[emptyRow(4,'この予約の経費を、ここにまとめて記録できます。')]));
}
// While assigning (スタッフの割り当て), the two choices sit in the step; nothing is saved until 割り当てを確定.
function pickStat(b,key,label,select){
 const v=b.pick?.[key];select.value=v&&[...select.options].some(o=>o.value===v)?v:'';select.dataset.pick=key;
 const error=el('p',{class:'rough-field-error',role:'alert',hidden:true});
 select.addEventListener('change',()=>{b.pick={...b.pick,[key]:select.value};error.hidden=true;select.classList.remove('is-invalid');});
 return el('div',{class:'rough-bk-stat rough-bk-pickstat'},el('span',{text:label}),select,error);
}
async function confirmAssign(b,redraw){
 const sel=k=>document.querySelector('.rough-bk-pickstat select[data-pick="'+k+'"]'),miss=[];
 for(const [k,text] of [['staff','スタッフを選んでください。'],['car','車両を選んでください。']]){const x=sel(k);if(x&&!x.value){miss.push(x);x.classList.add('is-invalid');const e=x.nextElementSibling;e.textContent=text;e.hidden=false;}}
 if(miss.length){miss[0].focus();return;}
 const staff=b.pick.staff,car=b.pick.car==='none'?'':b.pick.car;
 if(!await confirmPopup('割り当ての確認',['この内容で割り当てを確定しますか？','スタッフ：'+whoLabel(staff)+(teamOf(staff)?'（'+membersText(staff)+'）':''),'車両：'+(car||'なし')],{go:true}))return;
 const mark=hold(b);b.staff=staff;b.car=car;delete b.pick;
 note(b,'割り当てを '+whoLabel(b.staff)+'・'+(b.car||'車両なし')+' にしました','','fixed');redraw();offerUndo(mark,redraw,'受付番号 '+b.no+'：割り当てを確定しました');
}
// The whole booking on one long page, as Jobber's job page (2026-12-08 本人): every step is its own full card, top to
// bottom, from 受付 to 支払い完了, and the page scrolls. The step numbers sit outside the cards on the left, as the
// numbered steps of 決済と請求, so the ✓ marks say how far it has come after looking away. Nothing folds on its own;
// a done card is hidden only when someone presses 隠す, as 利益を隠す. Each card confirms or changes its own step
// (no save for the whole page).
const HIDE_STORE='sukimakun-preview-bkhide';
const hiddenSteps=()=>{try{return JSON.parse(sessionStorage.getItem(HIDE_STORE)||'{}');}catch{return {};}};
const isHidden=(b,k)=>(hiddenSteps()[b.no]||[]).includes(k);
function flipHidden(b,k,r){
 const all=hiddenSteps(),mine=new Set(all[b.no]||[]);if(mine.has(k))mine.delete(k);else mine.add(k);all[b.no]=[...mine];
 try{sessionStorage.setItem(HIDE_STORE,JSON.stringify(all));}catch{/* this view only */}r();
}
function flowCards(b,r){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),f=flow(b),keys=f.map(x=>x.k),dep=depOf(b);
 const wait=b.pending&&b.pending.stage!=='plan'?(keys.includes(b.pending.stage)?b.pending.stage:f.filter(x=>x.state==='is-done').at(-1)?.k):null;
 const failed=(b.mails||[]).filter(m=>(m.failed||m.sending)&&m.from!=='plan'),failAt=failed.length?(keys.includes(failed[0].from)?failed[0].from:keys[1]):null;
 const text=(t,cls='')=>el('span',{class:cls,text:t});
 const later=t=>el('p',{class:'rough-bk-later',text:t});
 const mailLine=k=>k===wait?el('div',{class:'rough-bk-mailwait'},icon('envelope'),text('お客様へのメールは '+hm(b.pending.until)+' に送ります'),button('取り消す',()=>takeBack(b,r)))
  :k===failAt?el('div',{class:'rough-bk-mailwait is-failed',role:'alert'},text('！ お客様へのメールを送れませんでした'),button(failed.some(m=>m.sending)?'送信中…':'もう一度送る',()=>resend(b,r),failed.some(m=>m.sending)?{disabled:true}:{})):null;
 const card=(title,tools,...kids)=>el('section',{class:'rough-bk-part'},partHead(title,...tools),...kids);
 // The money step (支払い, or 支払い完了 after the work): payments and papers, then the price lines and the profit.
 const moneyCards=t=>[billCard(b,r,t),itemsCard(b,r),profitCard(b,r)];
 // The cards of each step; the first card's title is the step's name.
 const cards={
  got:t=>[card(t,[],reception(b,r,s==='pick'))],
  date:t=>[card(s==='pick'?[t,infoTip('移動の時間は、車での移動の目安です。\nその日の最初の予約へは、会社情報に登録した事業所の住所から計算します。\n本番ではGoogleマップで計算します（見本の数字は仮のものです）。','移動の時間の説明')]:t,s==='pick'?[button('他の日時を提案',()=>propose(b,r))]:[s==='fixed'?button('日時を追加',()=>addDate(b,r)):null,['offered','unpaid','fixed'].includes(s)?button('日時を変更',()=>changeDate(b,r)):null,canSkip(b)?button('この回を休む',()=>skipVisit(b,r)):null],
   mailLine('date'),
   s==='pick'?el('div',{class:'rough-bk-wide is-a rough-bk-pick'},el('div',{class:'rough-bk-slots'},b.slots.map((x,i)=>slotCard(b,x,i,r,true))))
    :el('div',{class:'rough-bk-stats'},label(s==='offered'?'提案した日時':'予約日時',when(b.at)),s==='offered'?label('お客様',pill(b)):null,s==='offered'?label('返事の期日',b.late?text('過ぎています','rough-bk-warn'):d.reply):null),
   s==='pick'?null:extras(b,r))],
  pay:t=>dep?[card(t,[s==='unpaid'?button('受け取りを記録',()=>record(b,r)):null],mailLine('pay'),el('div',{class:'rough-bk-stats'},label('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))),label('支払い',s==='unpaid'?pill(b):payTag(b)),
    s==='unpaid'?label('決済の期日',b.overdue||b.failed?text('過ぎています','rough-bk-warn'):d.pay):null))]:moneyCards(t),
  fixed:t=>{const picking=['unpaid','fixed'].includes(s)&&!b.staff,open=b.at&&!['pick','offered'].includes(s);
   return [card(t,[picking?button('割り当てを確定',()=>confirmAssign(b,r),{class:'primary'}):b.staff&&s!=='done'?button('割り当てを変更',()=>assign(b,r)):null],
    mailLine('fixed'),!open?later('予約日時が決まると、スタッフと車両を選べます。')
     :el('div',{class:'rough-bk-stats'},...(picking?[pickStat(b,'staff','スタッフ',staffSelect(b)),pickStat(b,'car','車両',carSelect())]:[label('スタッフ',whoNode(b.staff)),label('車両',b.car||'なし')])))];},
  done:t=>[card(t,[s==='fixed'&&b.staff?button('作業を終了',()=>finish(b,r),{class:'primary'}):null],mailLine('done'),
    s==='done'?el('div',{class:'rough-bk-stats'},label('確定金額',money(b.final??amount(b))),label('お客様の確認',b.signed||(b.absent?'立ち会いなし':'—'))):s==='fixed'&&b.staff?null:later('割り当てが決まった後に、作業を終了にします。')),
   laborCard(b,r),expenseCard(b,r),paperCard(b,r)],
  take:t=>moneyCards(t)};
 return el('ol',{class:'rough-bk-flowcards','aria-label':'予約の流れ'},f.map((x,i)=>{
  // Prepaid: staff can be assigned before the customer pays, so that step may be done ahead of the payment.
  const ahead=x.state===''&&x.k==='fixed'&&!!b.staff,done=x.state==='is-done'||ahead,hide=done&&isHidden(b,x.k);
  const toggle=done?button([hide?'見る':'隠す',' ',icon('chevron-down')],()=>flipHidden(b,x.k,r),{class:'rough-bk-profittoggle rough-bk-steptoggle'+(hide?'':' is-open'),'aria-expanded':String(!hide),'aria-label':x.name+'を'+(hide?'見る':'隠す')}):null;
  const title=[x.name,toggle].filter(Boolean);
  // A hidden card still shows a mail waiting or failed, so 取り消す and もう一度送る are never out of sight.
  const body=hide?[el('section',{class:'rough-bk-part is-folded'},partHead(title),mailLine(x.k))]:cards[x.k](title).filter(Boolean);
  return el('li',{class:'rough-bk-flowitem '+(done?'is-done':x.state==='is-now'?'is-now':'is-later'),'aria-current':x.state==='is-now'?'step':null},
   el('span',{class:'rough-bk-flowno','aria-hidden':'true',text:done?'✓':String(i+1)}),el('div',{class:'rough-bk-flowbody'},...body));
 }));
}
// Dates added after the first (日時を追加): each with its own state, who works and its delete.
function extras(b,r){
 const s=statusOf(b),list=b.extra||[];if(!list.length)return null;
 const edit=(label,fn)=>button(icon('edit'),fn,{class:'rough-icon-button','aria-label':label,title:'編集'});
 return lines([['追加の日時'],['状態'],['割り当て'],['',1]],list.map(x=>el('tr',{},el('td',{},el('strong',{text:when(x.at)})),
  el('td',{},el('span',{class:'rough-bk-status is-'+(x.ok&&!(payFirst(x)&&!x.paid)?'done':'waiting'),text:!x.ok?'お客様の返事待ち':payFirst(x)&&!x.paid?'お客様の支払い待ち':'予約確定'})),
  el('td',{},el('span',{class:'rough-bk-who'},x.staff?whoNode(x.staff):el('span',{class:'rough-bk-warn',text:'未割り当て'}),s==='done'?null:edit('割り当てを編集',()=>assignExtra(b,x,r)))),
  el('td',{class:'is-num'},s==='done'?null:button(icon('trash'),()=>dropExtra(b,x,r),{class:'rough-icon-button rough-icon-delete','aria-label':'追加の日時を削除',title:'削除'})))));
}
// Money and papers, as Jobber's billing card: how it is paid, then the documents and the reminders in two tabs.
const BILL_STORE='sukimakun-preview-bkbilltab';
function billCard(b,r,title='支払い・書類'){
 const s=statusOf(b),dep=depOf(b),acts=[];
 // 一部入金 records its deposit on its own step card; this card takes the rest.
 if(recordable(b)&&(s==='done'||(s==='unpaid'&&!dep)))acts.push(button('受け取りを記録',()=>record(b,r)));
 if(refundable(b)>0.004)acts.push(button('返金',()=>refund(b,r),{class:'rough-bk-refund'}));
 if(s==='done'&&!b.paid&&!b.bad&&!monthly(b)&&left(b)>0.004)acts.push(button('回収不能として閉じる',()=>writeOff(b,r)));
 if(b.bad)acts.push(button('回収不能を取り消す',()=>unWriteOff(b,r)));
 acts.push(button('請求の設定',()=>toast('本番では、設定の「決済と請求」が開きます'),{class:'rough-bk-setlink'}));
 let tab='docs';try{const v=sessionStorage.getItem(BILL_STORE);tab=['pays','remind'].includes(v)?v:'docs';}catch{/* first tab */}
 const go=k=>{try{sessionStorage.setItem(BILL_STORE,k);}catch{/* this view only */}r();};
 // The month's receipt is mailed once, with the payment: under 全額前払い it may sit on another visit of the 定期.
 const mk=monthly(b)?monthKeyOf(b):null,paidMonth=mk?seriesOf(b).bills[mk]:null;
 const sentWith=k=>k==='monthrc'?seriesBookings(b.series).flatMap(x=>x.mails||[]).find(m=>m.files?.includes('monthrc@'+mk)):(b.mails||[]).find(m=>m.files?.includes(k));
 // A paper's mail that is still held is not sent yet; one that failed says so.
 const sentCell=k=>{const m=sentWith(k);return m?.failed?el('td',{class:'rough-bk-sendfail',text:'送れませんでした'}):el('td',{text:!m?(k==='quote'?'日時を確定すると送ります':k==='monthrc'?fmt(paidMonth.rc.t):'—'):m.wait?'送信待ち':m.sending?'送信中':fmt(m.sentAt??m.t)});};
 const docs=[...(b.quote!=null?['quote']:[]),...['invoice','receipt','month'].filter(k=>b.docs?.[k]),...(paidMonth?.rc?['monthrc']:[])],bill=b.docs?.month?seriesOf(b).bills[b.docs.month.key]:null;
 const total=k=>k==='quote'?b.quote:k==='month'?bill.sum:k==='monthrc'?monthLines(b,mk).total:amount(b),rest=k=>k==='quote'?'—':k==='month'?money(bill.paid?0:bill.sum):k==='monthrc'?money(0):money(Math.max(0,left(b)-owedExtra(b)));
 const docRows=docs.map(k=>el('tr',{},el('td',{},docMark(b,k)),sentCell(k),el('td',{},k==='quote'?el('span',{class:'rough-bk-none',text:'—'}):payTag(b)),numCell(money(total(k))),numCell(rest(k))));
 if(monthAfter(b)&&!b.docs?.month&&!b.docs?.receipt&&b.status!=='cancelled')docRows.push(el('tr',{},el('td',{text:'請求書（1か月分）'}),el('td',{text:'毎月の請求日にまとめて作ります'}),el('td',{},el('span',{class:'rough-bk-status is-finished',text:'これから'})),numCell(money(amount(b))),numCell(money(Math.max(0,left(b))))));
 else if(!monthly(b)&&!b.docs?.invoice&&!b.docs?.receipt&&b.status!=='cancelled')docRows.push(el('tr',{},el('td',{text:'請求書・領収書'}),el('td',{text:'作業を終了した時に作ります'}),el('td',{},el('span',{class:'rough-bk-status is-finished',text:'これから'})),numCell(money(amount(b))),numCell(money(Math.max(0,left(b)-owedExtra(b))))));
 if(b.status!=='cancelled'&&s!=='done')for(const x of (b.extra||[]).filter(payFirst))docRows.push(el('tr',{},el('td',{},clipText('追加の料金（'+md(x.at)+'・日時の前に決済）')),el('td',{text:'—'}),el('td',{},x.paid?el('span',{class:'rough-bk-status is-done',text:'支払い済み'}):el('span',{class:'rough-bk-status is-finished',text:!x.ok?'返事待ち':'これから'})),numCell(money(x.add)),numCell(money(x.paid?0:x.add))));
 const reminds=(b.mails||[]).filter(m=>['payment-remind','invoice-remind'].includes(m.type));
 const pays=tab==='pays'?payRows(b,r):[];
 const body=tab==='pays'?lines([['受け取った日時'],['内容'],['受け取り方法'],['金額',1],['',1]],pays.length?pays:[emptyRow(5,'まだ受け取っていません。')])
  :tab==='docs'?lines([['書類'],['送った日時'],['支払い'],['合計',1],['残り',1]],docRows.length||!monthAhead(b)?docRows:[emptyRow(5,'代金は、'+monthName(keyOf(b.at))+'分の支払いで受け取ります。この予約だけの書類は作りません。')])
  :lines([['送った日時'],['メール']],reminds.length?reminds.map(m=>el('tr',{},el('td',{text:fmt(m.t)}),el('td',{text:mailLabel(m.type)}))):[emptyRow(2,'催促のメールは、まだ送っていません。決済の期日を過ぎると、自動で送ります。')]);
 return el('section',{class:'rough-bk-part rough-bk-bill'},
  partHead(title,...acts),
  el('div',{class:'rough-bk-stats'},label('支払いの時期',howPay(b)),dep?label('一部入金',money((b.pays||[]).find(p=>p.label==='一部入金')?.sum??upfrontSum(b))):null,label('受け取り済み',money(taken(b))),b.refunded?label('返金済み',money(b.refunded)):null,
   b.docs?.invoice&&!b.paid&&!b.bad&&!monthly(b)?label('支払いの期日',b.overdue?el('span',{class:'rough-bk-warn',text:md(invDue(b))+'（過ぎています）'}):md(invDue(b))):null,b.bad?label('回収不能',money(b.bad.sum)):null),
  el('div',{class:'rough-bk-tabs',role:'tablist'},[['docs','書類'],['pays','受け取り'],['remind','催促']].map(([k,t])=>el('button',{type:'button',role:'tab','aria-selected':String(tab===k),class:tab===k?'is-on':'',onclick:()=>go(k)},t))),
  body);
}
// Jobber's industry card (chemical treatments for lawn care); ours records the special papers, shown only to
// vendors switched to 特殊な資格・提出書類.
function paperDialog(b,r){
 const name=el('input',{type:'text'}),day=el('input',{type:'date'}),who=el('select',{'aria-label':'記録した人'},PEOPLE.map(n=>el('option',{value:n},n)));who.value=ME;
 const base=new Date(b.at||NOW);day.value=base.getFullYear()+'-'+pad(base.getMonth()+1)+'-'+pad(base.getDate());
 const fName=field('書類の名前',name,600),fDay=field('日付',day,292),fWho=field('記録した人',who,292);
 roughDialog('提出書類を追加',el('div',{class:'rough-form'},fName,fDay,fWho),{saveLabel:'提出書類を保存',onSave(){
  fName.setError('');fDay.setError('');
  if(!name.value.trim()){fName.setError('書類の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(!day.value){fDay.setError('日付を入れてください。');day.focus();return '入力を確認してください。';}
  b.papers=[...(b.papers||[]),{name:name.value.trim(),t:+new Date(day.value+'T12:00'),who:who.value}];note(b,'提出書類（'+name.value.trim()+'）を記録しました');r();toast('受付番号 '+b.no+'：提出書類を保存しました');}});
}
function paperCard(b,r){
 if(vendorSetting('special')!=='on')return null;
 const rows=(b.papers||[]).map(x=>el('tr',{},el('td',{},clipText(x.name)),el('td',{text:md(x.t)}),el('td',{},whoNode(x.who))));
 return el('section',{class:'rough-bk-part'},partHead('提出書類',addButton('提出書類を追加',()=>paperDialog(b,r))),
  lines([['書類'],['日付'],['記録した人']],rows.length?rows:[emptyRow(3,'この予約で必要な書類の記録を、ここに残せます。')]));
}
// Jobber's notes on the right: internal notes for yourself or the team, newest first.
function notesCard(b,r){
 const add=()=>{const text=el('textarea',{rows:5});const f=field('メモ',text,600);
  roughDialog('社内メモを追加',el('div',{class:'rough-form'},f),{saveLabel:'メモを保存',tip:'お客様には見えません。',onSave(){
   f.setError('');if(!text.value.trim()){f.setError('メモを入れてください。');text.focus();return '入力を確認してください。';}
   b.notes=[{t:later(b),who:ME,text:text.value.trim()},...(b.notes||[])];r();toast('受付番号 '+b.no+'：メモを保存しました');}});};
 const list=b.notes||[];
 return el('section',{class:'rough-bk-notes'},partHead('メモ',list.length?addButton('社内メモを追加',add):null),
  list.length?el('ol',{class:'rough-bk-notelist'},list.map(x=>el('li',{},el('p',{text:x.text}),el('span',{text:x.who+'・'+fmt(x.t)}))))
   :el('button',{type:'button',class:'rough-bk-noteempty',onclick:add},el('span',{class:'rough-bk-noteicon'},icon('file-alt')),'自分やスタッフへの社内メモを残せます'));
}
// ---- 定期: the series every visit of one customer belongs to (Jobber's visits list, ServiceTitan's agreement) ----
// How a change reads: only what changes, from what to what.
const changeText=(s,c,unit=s.unit)=>[Math.abs(c.price-planPrice(s))>0.004?'1回の金額 '+money(planPrice(s))+' → '+money(c.price):null,c.unit!==unit?'請求 '+UNIT_NAMES[unit]+' → '+UNIT_NAMES[c.unit]:null].filter(Boolean).join('、');
const wayText=u=>{const r=recurringRule(),ahead=before()&&!deposit();
 return u==='month'?(ahead?'1か月ごとに、前の月にまとめてお支払い':'1か月ごとに、'+(r.billDay==='end'?'月末':'毎月'+r.billDay+'日')+'にまとめてお支払い'):ahead?'1回ごとに、ご予約の前にお支払い':'1回ごとに、作業の後にお支払い';};
// 1か月ごと: one row per month's money. 全額前払い asks the next month ahead; 後払い・一部入金 bill the work finished since the last bill.
// 1か月ごとの支払いの期日 (Jobber's payment terms, counted from the bill; 全額前払い is due on the month's first day, as rent).
const monthDue=(b,k,t)=>monthAhead(b)?+new Date(k+'-01T00:00'):t+recurringRule().monthDue*864e5;
const monthOf=y=>monthAfter(y)?y.docs?.month?.key:y.at?keyOf(y.at):null;
// The due date of the bill this booking is waiting on: its invoice's, or its month's bill (1か月ごと). null when nothing is
// owed on a bill yet, or it is paid, cancelled or closed as 回収不能. For reports' aging (before due, 1–30 days past, …).
export const dueOf=b=>{if(!b||b.paid||b.bad||b.status==='cancelled')return null;
 if(monthly(b)){const k=monthOf(b),x=k&&seriesOf(b).bills[k];return x&&!x.paid?x.due??monthDue(b,k,x.t):null;}
 return b.docs?.invoice?invDue(b):null;};
// A month late or whose automatic payment failed marks its visits; 全額前払い holds them back until it is paid (no money, no visit).
function monthLate(s,k,flag){for(const y of seriesBookings(s.id).filter(y=>y.status!=='cancelled'&&!y.paid&&visitN(y)>1&&monthOf(y)===k)){y[flag]=true;if(monthAhead(y)&&y.status==='fixed')y.status='unpaid';}}
function monthSettled(s,k){const x=s.bills[k];if(x){x.overdue=false;x.failed=false;}for(const y of seriesBookings(s.id).filter(y=>visitN(y)>1&&monthOf(y)===k)){y.overdue=false;y.failed=false;if(monthAhead(y)&&y.status==='unpaid')y.status='fixed';}}
function monthRows(b){
 const s=seriesOf(b),ahead=before()&&!deposit(),price=planPrice(s),keys=Object.keys(s.bills).sort(),list=seriesBookings(s.id),first=list[0];
 const rows=keys.map(k=>{const x=s.bills[k];return {k,...x,due:x.due??monthDue(b,k,x.t),dates:datesIn(s,k),state:x.refunded?'refund':x.paid?'paid':x.failed?'failed':x.overdue?'overdue':'billed'};});
 // 全額前払い: until the first payment, the first month is what that payment asks.
 if(ahead&&!keys.length&&first?.at&&first.status!=='cancelled'){const f=firstMonth(first);rows.push({k:keyOf(first.at),count:f.count,sum:f.sum,t:lastSent(first,'payment-link')??later(first),dates:datesIn(s,keyOf(first.at),first.at),state:'billed'});}
 // The month after the last one asked (none is skipped, even when its day has passed).
 const k=rows.length?nextKey(rows.at(-1).k):keyOf(first?.at||NOW);
 // Its visits: those made on 1か月ごと and not billed yet (with what is still owed on them, so a 一部入金 is taken off),
 // and those still to come at 1回の金額.
 const have=list.filter(x=>x.at&&x.status!=='cancelled'&&unitOf(x)==='month'&&!x.docs?.month&&(keyOf(x.at)===k||x.status==='done'&&!x.paid&&keyOf(x.at)<k)),from=nextVisit(s),coming=from?datesIn(s,k).filter(t=>t>=from):[];
 // An ended 定期 still bills the work finished and not billed yet (Jobber: "requires invoicing"), and asks nothing more.
 if(!s.ended||have.length+coming.length)rows.push({k,count:have.length+coming.length,sum:round2(have.reduce((n,x)=>n+left(x),0)+coming.length*price),t:billDate(k),dates:[...have.map(x=>+new Date(x.at)),...coming],due:monthDue(b,k,billDate(k)),state:'later'});
 return rows;
}
const MONTH_STATE={paid:['精算済み','green'],billed:['未精算','grey'],later:['これから','grey'],refund:['返金あり','grey'],overdue:['期日切れ','red'],failed:['引き落とし失敗','red']};
// The server's side of a 定期, for following it in the sample: the customer's answer to a change, and the month's money.
function seriesSteps(b,step){
 const s=seriesOf(b),c=s.change;
 // The customer can answer only once the change's mail has gone out (it waits 10 minutes on the visit it was made from).
 if(c&&!BOOKINGS.find(x=>x.no===c.no)?.pending){
  step('お客様が定期の変更に「はい」を押す',()=>{const text=changeText(s,c);s.price=c.price;s.unit=c.unit;s.change=null;note(b,'お客様が定期の内容の変更（'+text+'）に「はい」を押しました。次の予約から変わります','','plan');});
  step('定期の変更の返事の期日を過ぎる',()=>{s.change=null;note(b,'お客様の返事がなかったため、定期は今の内容のまま続きます','warn','plan');});
 }
 const first=seriesBookings(s.id)[0];
 if(!first?.at||['pick','offered'].includes(statusOf(first)))return;
 const ahead=before()&&!deposit(),row=monthRows(b).find(x=>x.state==='later'),open=Object.entries(s.bills).find(([,x])=>!x.paid);
 // 全額前払い・1か月ごと: from the month after the first payment, each month is taken ahead on the pay day.
 if(ahead&&s.unit==='month'&&Object.keys(s.bills).length&&row&&!open)step(md(row.t)+'になる（'+monthName(row.k)+(s.auto?'分を自動で引き落とす':'分の決済の案内を送る')+'）',()=>{
  s.bills[row.k]={t:row.t,count:row.count,sum:row.sum,paid:s.auto?row.t:null,how:s.auto?'自動の引き落とし':'',due:monthDue(b,row.k,row.t)};
  if(s.auto){note(b,'定期の'+monthName(row.k)+'分（'+money(row.sum)+'）を、自動の引き落としで受け取りました','paid','pay');monthReceipt(b,row.k,row.t,[b]);}
  else logWith(b,row.t,'month-pay',[],{'請求の月':monthName(row.k),'予約の回数':row.count+'回','決済の金額':money(row.sum)});});
 // Jobber tries an automatic payment once, tells the business and leaves the invoice unpaid; the client pays another way.
 if(ahead&&s.unit==='month'&&s.auto&&Object.keys(s.bills).length&&row&&!open)step(md(row.t)+'になる（'+monthName(row.k)+'分の自動の引き落としに失敗する）',()=>{
  s.bills[row.k]={t:row.t,count:row.count,sum:row.sum,paid:null,how:'',failed:true,due:monthDue(b,row.k,row.t)};monthLate(s,row.k,'failed');
  note(b,'定期の'+monthName(row.k)+'分（'+money(row.sum)+'）の自動の引き落としに失敗しました。お客様に決済リンクを送りました','warn','pay');
  logWith(b,row.t,'month-fail',[],{'請求の月':monthName(row.k),'予約の回数':row.count+'回','決済の金額':money(row.sum)});});
 // The bill takes the visits finished by then; a visit finished later goes on the next month's bill.
 // Only visits on 1か月ごと: one made on 1回ごと before a change keeps its own invoice.
 const done=seriesBookings(s.id).filter(x=>x.status==='done'&&!x.paid&&unitOf(x)==='month'&&!x.docs?.month&&!x.docs?.invoice&&!x.docs?.receipt);
 if(row&&!open&&!ahead&&done.length)step(md(row.t)+'になる（'+monthName(row.k)+'分をまとめて請求する）',()=>{
  const sum=round2(done.reduce((n,x)=>n+left(x),0));s.bills[row.k]={t:row.t,count:done.length,sum,paid:null,how:'',due:monthDue(b,row.k,row.t)};
  for(const x of done){x.docs={...x.docs,month:issue(row.t,row.k)};logWith(x,row.t,'month-bill',['month'],{'請求の月':monthName(row.k),'予約の回数':done.length+'回','請求金額':money(sum)});}});
 if(open){const [k,x]=open;step('お客様が'+monthName(k)+'分を'+(ahead?'決済する':'まとめて支払う'),()=>{x.paid=later(b);x.how='決済リンク';monthSettled(s,k);
  if(ahead){note(b,'お客様が定期の'+monthName(k)+'分（'+money(x.sum)+'）を決済しました','paid','pay');monthReceipt(b,k,x.paid,[b]);return;}
  const to=seriesBookings(s.id).filter(y=>y.docs?.month?.key===k&&!y.paid);
  for(const y of to){settle(y,'決済リンク',left(y),'定期（'+monthName(k)+'分）');note(y,'お客様が'+monthName(k)+'分の請求（'+money(x.sum)+'）を、まとめて支払いました','paid','take');}
  monthReceipt(b,k,x.paid,to);});
  // Past the due date: Jobber's overdue follow-ups, a set number of days after it (two at most), until it is paid.
  x.due??=monthDue(b,k,x.t);const days=recurringRule().chase,n=x.chased||0,remind=i=>{x.chased=i+1;logWith(b,x.due+days[i]*864e5,'month-remind',[],{'請求の月':monthName(k),'支払いの金額':money(x.sum),'支払いの期日':md(x.due)});};
  if(x.due&&!x.overdue)step(md(x.due)+'の期日を過ぎる（'+monthName(k)+'分の支払いがない）',()=>{x.overdue=true;monthLate(s,k,'overdue');
   note(b,monthName(k)+'分の支払いの期日（'+md(x.due)+'）を過ぎました'+(days.length?'。'+md(x.due+days[0]*864e5)+'に催促のメールを送りました':''),'warn',ahead?'pay':'take');if(days.length)remind(0);});
  else if(x.overdue&&n<days.length)step(md(x.due+days[n]*864e5)+'になる（'+(n+1)+'回目の催促を送る）',()=>{note(b,monthName(k)+'分の'+(n+1)+'回目の催促のメールを送りました','warn',ahead?'pay':'take');remind(n);});}
}
// 予定を変更 (Jobber「Edit All Visits」→「Update Incomplete Visits」): how often, the weekday and the time, from the first
// visit of the new schedule. The visits made and not come yet move to it in order, keeping their 受付番号 and money (Jobber
// makes them again); done ones stay. The customer is told, not asked (Jobber asks no approval). 全額前払い・1か月ごと: a month
// already paid keeps its visits, so the change starts in the first month not paid (Housecall Pro: a running plan's billing stays).
const localAt=t=>{const d=new Date(t);return keyDay(t)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
const planText=(every,t)=>everyText({every})+'（'+WEEK[new Date(t).getDay()]+'曜 '+hm(t)+'）';
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return +d;};
const planStarted=s=>{const first=seriesBookings(s.id)[0];return !!first?.at&&!['pick','offered'].includes(statusOf(first));};
// The first day a schedule can change: tomorrow, or the first month not paid yet (全額前払い・1か月ごと).
function planCut(b){
 const s=seriesOf(b);let cut=day0(stepDays(later(b),1)),paidTo='';
 if(monthAhead(b)){let k=keyOf(cut);while(s.bills[k]?.paid){paidTo=k;k=nextKey(k);}cut=Math.max(cut,+new Date(k+'-01T00:00'));}
 return {cut,paidTo};
}
const planVals=(s,ref,every,a,moving,d)=>({'変更前の予定':planText(s.every,ref),'変更後の予定':a?planText(every,a):'（選んだ予定）','変更後の最初の予約日時':a?when(a):'（選んだ日時）',
 '日時を変更した予約':moving.length&&a?moving.map((x,i)=>when(x.at)+' → '+when(d[i])+'（受付番号 '+x.no+'）').join('\n'):'ありません'});
// Move the visits to the new schedule (from a, every days), the old one kept up to cut; the customer is told.
function applyPlan(b,r,{cut,a,every,moving,d,v},text){
 const s=seriesOf(b),mark=hold(b),was=s.every;mark.others=moving.filter(y=>y!==b).map(y=>[y,snapOf(y)]);
 const drop=(s.moves||[]).filter(m=>m.from>=cut);s.moves=[...(s.moves||[]).filter(m=>m.from<cut),{cut,from:a,every,was:drop[0]?.was??was}];s.every=every;
 moving.forEach((x,i)=>{const old=x.at;x.at=localAt(d[i]);x.service=x.service.replace('（'+everyText({every:was})+'）','（'+everyText({every})+'）');
  note(x,'定期の予定の変更で、予約日時を '+when(old)+' から '+when(x.at)+' に変更しました','','plan');
  if(x.staff&&!canWork(x.staff,onShift(x.at))){note(x,'割り当て（'+whoLabel(x.staff)+'）は'+(teamOf(x.staff)?'その時間に全員がそろわない':'その日に出勤しない')+'ため、割り当てなしに戻しました','warn','plan');x.staff='';}});
 note(b,'定期の予定を「'+v['変更前の予定']+'」から「'+v['変更後の予定']+'」に変更しました','','plan');
 logWith(b,later(b),'plan-schedule',[],v);r();offerUndo(mark,r,'受付番号 '+b.no+'：'+text);
}
function changeSchedule(b,r){
 const s=seriesOf(b),{cut,paidTo}=planCut(b);
 const moving=seriesBookings(s.id).filter(x=>x.at&&!['done','cancelled'].includes(x.status)&&+new Date(x.at)>=cut);
 const ref=moving[0]?+new Date(moving[0].at):nextVisit(s);
 const every=el('select',{'aria-label':'頻度'},[7,14,28].map(n=>el('option',{value:String(n)},everyText({every:n}))));every.value=String(s.every);
 const date=el('input',{type:'date',min:keyDay(cut),value:keyDay(ref)}),time=el('input',{type:'time',step:'300',value:localAt(ref).slice(11)});
 const fe=field('頻度',every,200),fd=field('最初の予約日',date,200,null,'この日から新しい予定になります。曜日は、この日の曜日になります。'+(paidTo?'\n'+monthName(paidTo)+'分まではお支払いが済んでいるため、'+md(cut)+'から変えられます。':'')),ft=field('時刻',time,200);
 const anchor=()=>date.value&&time.value?+new Date(date.value+'T'+time.value):null,n=()=>Number(every.value);
 const dates=()=>moving.map((x,i)=>stepDays(anchor(),i*n()));
 const vals=()=>{const a=anchor();return planVals(s,ref,n(),a,moving,a?dates():[]);};
 const moved=el('div'),preview=el('div',{class:'rough-preview-slot'});
 const sync=()=>{fd.setError('');ft.setError('');const a=anchor(),d=a?dates():[];
  moved.replaceChildren(moving.length?lines([['受付番号'],['今の予約日時'],['変更後の予約日時']],moving.map((x,i)=>el('tr',{},el('td',{text:x.no}),el('td',{},listWhen(x.at)),el('td',{},a?listWhen(localAt(d[i])):'—')))):el('p',{class:'rough-bk-later',text:'日時が変わる予約はありません。'}));
  preview.replaceChildren(mailWith(b,'plan-schedule',[],baseOf(b),{...values(b),...vals()}));};
 for(const x of [every,date,time])x.addEventListener(x===every?'change':'input',sync);sync();
 roughDialog('予定を変更',el('div',{class:'rough-form'},el('p',{class:'rough-bk-nowdate',text:'今の予定：'+planText(s.every,ref)}),fe,el('div',{class:'root-setting-row'},fd,ft),
  el('h3',{text:'日時が変わる予約'}),moved,el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'予定を変更',tip:'定期の頻度・曜日・時刻を変えます。\n作ってあって、まだ予約日時が来ていない予約は、新しい予定の日時に移ります（受付番号とお支払いはそのまま）。\n作業が済んだ予約は変わりません。\nお客様には、変更のお知らせのメールが届きます。',onSave(){
  const a=anchor();
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  if(!a){(date.value?time:date).focus();return '入力を確認してください。';}
  if(a<cut){fd.setError(md(cut)+'以降の日付にしてください。');date.focus();return '入力を確認してください。';}
  const d=dates();
  if(n()===s.every&&(moving.length?moving.every((x,i)=>+new Date(x.at)===d[i]):a===ref)){fd.setError('変更がありません。');date.focus();return '入力を確認してください。';}
  applyPlan(b,r,{cut,a,every:n(),moving,d,v:vals()},'定期の予定を変更しました');}});
}
// 定期を再開 (Jobber「仕事を再開」, then the schedule is set again with Edit All Visits): an ended 定期 goes on from the date
// chosen, at the frequency chosen, and the server makes the visits from there. Visits taken off when it ended stay off (Jobber
// does not say they come back). The customer is told, as when it ended, and nothing is asked. The old schedule stops after the
// last visit kept; 全額前払い・1か月ごと starts in a month not paid yet, as 予定を変更 does.
function reopenPlan(b,r){
 const s=seriesOf(b),last=seriesBookings(s.id).filter(x=>x.at&&x.cancelBy!=='business').at(-1),stop=last?+new Date(last.at)+1:0;
 const cut=Math.max(planCut(b).cut,last?day0(stepDays(last.at,1)):0),{paidTo}=planCut(b);
 let ref=last?stepDays(last.at,s.every):cut;while(ref<cut)ref=stepDays(ref,s.every);
 const every=el('select',{'aria-label':'頻度'},[7,14,28].map(n=>el('option',{value:String(n)},everyText({every:n}))));every.value=String(s.every);
 const date=el('input',{type:'date',min:keyDay(cut),value:keyDay(ref)}),time=el('input',{type:'time',step:'300',value:localAt(ref).slice(11)});
 const fe=field('頻度',every,200),fd=field('再開後の最初の予約日',date,200,null,'この日から定期を再開します。曜日は、この日の曜日になります。'+(paidTo?'\n'+monthName(paidTo)+'分まではお支払いが済んでいるため、'+md(cut)+'から選べます。':'')),ft=field('時刻',time,200);
 const anchor=()=>date.value&&time.value?+new Date(date.value+'T'+time.value):null,n=()=>Number(every.value);
 const vals=()=>{const a=anchor();return {'再開後の予定':a?planText(n(),a):'（選んだ予定）','再開後の最初の予約日時':a?when(a):'（選んだ日時）'};};
 const preview=el('div',{class:'rough-preview-slot'}),sync=()=>{fd.setError('');ft.setError('');preview.replaceChildren(mailWith(b,'plan-reopen',[],baseOf(b),{...values(b),...vals()}));};
 for(const x of [every,date,time])x.addEventListener(x===every?'change':'input',sync);sync();
 roughDialog('定期を再開',el('div',{class:'rough-form'},el('p',{class:'rough-bk-nowdate',text:'終えた日：'+md(s.ended.t)+(last?'（最後の予約 '+when(last.at)+'）':'')}),fe,el('div',{class:'root-setting-row'},fd,ft),
  el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'定期を再開',tip:'終えた定期を、選んだ日から再開します。\nその日から、サーバーがいつもどおり次の予約を作ります。\n終えた時に取り消した予約は、戻りません。\nお客様に、再開のお知らせのメールが届きます。',async onSave(){
  const a=anchor();
  fd.setError(date.value?'':'日付を入力してください。');ft.setError(time.value?'':'時刻を入力してください。');
  if(!a){(date.value?time:date).focus();return '入力を確認してください。';}
  if(a<cut){fd.setError(md(cut)+'以降の日付にしてください。');date.focus();return '入力を確認してください。';}
  const mark=hold(b),v=vals();s.ended=null;s.change=null;
  s.moves=[...(s.moves||[]).filter(m=>m.from<stop),{cut:stop,from:a,every:n(),was:s.every}];s.every=n();
  note(b,'定期を再開しました（'+v['再開後の予定']+'、最初の予約 '+v['再開後の最初の予約日時']+'）','','plan');
  logWith(b,later(b),'plan-reopen',[],v);r();offerUndo(mark,r,'受付番号 '+b.no+'：定期を再開しました');}});
}
// この回を休む (Jobber: one visit of a recurring job is deleted, only that one, and Jobber asks to tell the client): the
// visit is taken off as お休み and the 定期 goes on; the server makes the next one as usual. Money taken for it is not given
// back on its own (as with 定期を終える): its own 返金 does it. The first visit starts the 定期 (its payment, 一部入金), so
// it moves with 日時を変更 instead.
const canSkip=b=>{const s=seriesOf(b);return !!s&&!s.ended&&visitN(b)>1&&planStarted(s)&&['offered','unpaid','fixed'].includes(statusOf(b))&&b.status!=='cancelled';};
function skipVisit(b,r){
 const s=seriesOf(b),after=seriesBookings(s.id).find(x=>x.n>b.n&&x.at&&x.status!=='cancelled'),next=after?+new Date(after.at):stepDays(b.at,s.every),held=refundable(b);
 const vals={'次回の予約日時':when(next)};
 roughDialog('この回を休む',el('div',{class:'rough-form'},
  el('div',{class:'rough-bk-stats'},label('休む予約',when(b.at)),label('次の予約',when(next))),
  held>0.004?el('p',{class:'root-setting-help',text:'この予約で受け取ったお金（'+money(held)+'）は、自動では返金されません。休んだ後に、この予約の「返金」から返します。'}):null,
  el('h3',{text:'お客様に届くメール'}),el('div',{class:'rough-preview-slot'},mailWith(b,'visit-skip',[],baseOf(b),{...values(b),...vals},false))),
  {width:640,saveLabel:'この回を休む',tip:'定期のこの回だけを休みにします。\n次の回からは、いつもどおり続きます。\nお客様に、お休みのお知らせのメールが届きます。',async onSave(){
  if(!await confirmPopup('この回を休む',['この回を休みますか？',when(b.at)+'（受付番号 '+b.no+'）','お客様に、お休みのお知らせのメールが届きます。']))return false;
  const mark=hold(b);Object.assign(b,{status:'cancelled',cancelBy:'skip',cancelAt:later(b),seen:true,overdue:false,failed:false,late:false});
  note(b,'定期のこの回を、お休みにしました','','plan');logWith(b,later(b),'visit-skip',[],vals);r();offerUndo(mark,r,'受付番号 '+b.no+'：この回をお休みにしました');}});
}
// 1回目の日時を決める前は、請求だけをそのまま変えられる（金額は見積書のとおり）。その後は、お客様の「はい」の後に作る予約から変わる。
function changePlan(b,r){
 const s=seriesOf(b),first=visitN(b)===1&&statusOf(b)==='pick',nowPrice=planPrice(s),nowUnit=s.unit||unitOf(b);
 if(s.change){toast('お客様の返事を待っている変更があります。返事の後に変えられます。');return;}
 const price=el('input',{type:'number',min:'0.01',step:'0.01'});price.value=String(nowPrice);
 const unit=el('select',{'aria-label':'請求'},Object.entries(UNIT_NAMES).map(([v,t])=>el('option',{value:v},t)));unit.value=nowUnit;
 const unitTip='1回ごと：'+wayText('visit')+'。\n1か月ごと：'+wayText('month')+'。';
 const fp=field('1回の金額（$'+inGst('・GST込み')+'）',price,292,null,'今の金額は、1回目の見積書（または予約フォーム）の金額です。'),fu=field('請求',unit,292,null,unitTip);
 if(first){roughDialog('定期の請求を変更',el('div',{class:'rough-form'},fu),{saveLabel:'請求を保存',tip:'1回目の日時を確定する前は、そのまま変えられます。\n1回の金額は、見積書の金額です。',onSave(){
  fu.setError('');if(unit.value===nowUnit){fu.setError('変更がありません。');unit.focus();return '入力を確認してください。';}
  s.unit=unit.value;note(b,'定期の請求を「'+UNIT_NAMES[unit.value]+'」にしました','','plan');r();toast('受付番号 '+b.no+'：定期の請求を保存しました');}});return;}
 const vals=()=>({'変更前の金額':money(nowPrice),'変更後の金額':money(Number(price.value)>0?round2(Number(price.value)):0),'変更後のお支払い':wayText(unit.value),'変更の時期':'お返事の後の、次のご予約から'});
 const preview=el('div',{class:'rough-preview-slot'}),sync=()=>{fp.setError('');preview.replaceChildren(mailWith(b,'plan-change',[],{...baseOf(b),offered:new Date(later(b))},{...values(b),...vals()}));};
 price.addEventListener('input',sync);unit.addEventListener('change',sync);sync();
 roughDialog('定期の内容を変更',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fp,fu),el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'お客様に確認',tip:'1回の金額か請求を変えます。\nお客様に次のメールが自動で届きます。\nお客様が「はい」を押すと、その後に作る予約から変わります。\n返事がない時は、今の内容のまま続きます。',onSave(){
  const v=round2(Number(price.value));
  if(!price.value||!(v>0)){fp.setError('金額を入力してください。');price.focus();return '入力を確認してください。';}
  if(Math.abs(v-nowPrice)<0.005&&unit.value===nowUnit){fp.setError('変更がありません。');price.focus();return '入力を確認してください。';}
  const mark=hold(b),t=later(b),c={price:v,unit:unit.value,t,no:b.no},text=changeText(s,c,nowUnit);s.change=c;
  logWith(b,t,'plan-change',[],vals());note(b,'定期の内容の変更（'+text+'）を、お客様に確認しました','','plan');r();offerUndo(mark,r,'受付番号 '+b.no+'：定期の内容の変更を、お客様に確認しました');}});
}
// 定期を終える (Jobber「仕事を閉じる」): the server makes no more visits. The visits not done yet are kept, or taken off as
// Jobber's two choices do (「過去の訪問は完了にして先の訪問を消す」「完了していない訪問を全部消す」). Kept is Jobber's end date
// on the schedule. A visit whose day has come is kept to be finished as usual (作業を終了), so its money goes the usual way.
function endPlan(b,r){
 const s=seriesOf(b),t=later(b),today=keyDay(t),list=seriesBookings(s.id),open=list.filter(x=>x.at&&!['done','cancelled'].includes(x.status)),ahead=open.filter(x=>keyDay(x.at)>today);
 const ways=[['keep','予約を残す（この後の予約は作らない）',[]],...(ahead.length&&ahead.length<open.length?[['ahead','予約日時が来た予約は残し、先の予約（'+ahead.length+'件）を取り消す',ahead]]:[]),...(open.length?[['all','作業が済んでいない予約（'+open.length+'件）を、全部取り消す',open]]:[])];
 const way=el('select',{'aria-label':'作業が済んでいない予約'},ways.map(([v,text])=>el('option',{value:v},text)));
 const off=()=>ways.find(([v])=>v===way.value)?.[2]||[],last=()=>list.filter(x=>x.at&&x.status!=='cancelled'&&!off().includes(x)).at(-1);
 const vals=()=>({'最後の予約日時':last()?when(last().at):'ありません','取り消した予約':off().length?off().map(x=>when(x.at)+'（受付番号 '+x.no+'）').join('\n'):'ありません'});
 const gone=el('div'),preview=el('div',{class:'rough-preview-slot'});
 const sync=()=>{const x=off(),got=round2(x.reduce((n,y)=>n+refundable(y),0)),rest=Object.keys(s.bills).map(k=>[k,unusedOf(s,k,t)]).filter(([,v])=>v>0.004);
  gone.replaceChildren(x.length?lines([['取り消す予約'],['受付番号'],['受け取った金額',1]],x.map(y=>el('tr',{},el('td',{},listWhen(y.at)),el('td',{text:y.no}),numCell(money(refundable(y)))))):el('p',{class:'root-setting-help',text:'取り消す予約はありません。'}),
   ...(got>0.004?[el('p',{class:'root-setting-help',text:'取り消す予約で受け取ったお金（'+money(got)+'）は、自動では返金されません。取り消した予約の「返金」から返します。'})]:[]),
   ...rest.map(([k,v])=>el('p',{class:'root-setting-help',text:monthName(k)+'分で先に受け取ったお金のうち、行わない予約の分（'+money(v)+'）は、定期の欄の「返金」から返します。'})));
  preview.replaceChildren(mailWith(b,'plan-end',[],baseOf(b),{...values(b),...vals()}));};
 way.addEventListener('change',sync);sync();
 roughDialog('定期を終える',el('div',{class:'rough-form'},ways.length>1?field('作業が済んでいない予約',way,600):null,gone,el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'定期を終える',tip:'この後、次の予約は作りません。\n作業が済んでいない予約は、残すか取り消すかを選べます。予約日時が来た予約は、いつもどおり作業を終了します。\n作業が済んで、まだ請求していない分は、いつもどおり請求します。\nお客様に、終了のお知らせのメールが自動で届きます。',async onSave(){
  const x=off();
  if(!await confirmPopup('定期を終える',['定期を終えますか？',x.length?'予約を'+x.length+'件取り消します。':'作業が済んでいない予約は残します。','お客様に、終了のお知らせのメールが届きます。']))return false;
  const mark=hold(b),v=vals();mark.others=x.filter(y=>y!==b).map(y=>[y,snapOf(y)]);
  for(const y of x){Object.assign(y,{status:'cancelled',cancelBy:'business',cancelAt:t,seen:true,overdue:false,failed:false});note(y,'定期を終えたため、予約を取り消しました','warn','plan');}
  s.ended={t,no:b.no,off:x.map(y=>y.no)};s.change=null;
  note(b,'定期を終えました'+(x.length?'（取り消した予約：'+x.length+'件）':''),'','plan');logWith(b,t,'plan-end',[],v);
  offerUndo(mark,r,'受付番号 '+b.no+'：定期を終えました');}});
}
// 全額前払い・1か月ごと: what a month's payment holds for visits that will not happen once the 定期 is ended. The visits made
// in that month hold their own share (a visit taken off gives it back from its own 返金); the rest is given back from the 定期.
function unusedOf(s,k,end=s.ended?.t){
 const x=s.bills[k];if(end==null||!x?.paid||!x.count||!(before()&&!deposit()))return 0;
 const list=seriesBookings(s.id),skip=datesIn(s,k).filter(t=>t>end&&!list.some(y=>y.at&&keyDay(y.at)===keyDay(t))).length;
 return Math.max(0,round2(skip*x.sum/x.count-(x.refunded||0)));
}
function planRefund(b,k,r){
 const s=seriesOf(b),x=s.bills[k],most=unusedOf(s,k);
 const input=el('input',{type:'number',min:'0.01',step:'0.01',max:String(most),placeholder:String(most)}),f=field('返金する金額（$）',input,292,el('p',{class:'root-setting-help',text:'返金できる残りの金額：'+money(most)}));
 roughDialog('返金',el('div',{class:'rough-form'},f),{saveLabel:'返金に進む',tip:monthName(k)+'分で先に受け取ったお金のうち、定期を終えたため行わない予約の分です。\n全額でも、一部でも返金できます。',onSave(){
  const v=Number(input.value);f.setError('');
  if(!input.value||!(v>0)){f.setError('金額を入力してください。');input.focus();return '入力を確認してください。';}
  if(v>most+1e-9){f.setError(money(most)+' までの金額を入力してください。');input.focus();return '入力を確認してください。';}
  confirmPopup('返金の確認',[money(v)+' を返金しますか？','決済会社で返金の処理が行われます。']).then(ok=>{if(!ok)return;x.refunded=round2((x.refunded||0)+v);x.refunds=[...(x.refunds||[]),{t:later(b),sum:v}];
   note(b,monthName(k)+'分の、行わない予約の分 '+money(v)+' を返金しました','refund','plan');r();toast('受付番号 '+b.no+'：'+money(v)+' を返金しました');});}});
}
function seriesCard(b,r){
 const s=seriesOf(b);if(!s||b.status==='cancelled'&&!s.ended&&b.cancelBy!=='skip')return null;
 const unit=s.unit||unitOf(b),list=seriesBookings(s.id),started=planStarted(s),next=started?nextVisit(s):null;
 const wait=b.pending?.stage==='plan'?el('div',{class:'rough-bk-mailwait'},icon('envelope'),el('span',{text:'お客様へのメールは '+hm(b.pending.until)+' に送ります'}),button('取り消す',()=>takeBack(b,r))):null;
 const failed=(b.mails||[]).filter(m=>(m.failed||m.sending)&&m.from==='plan');
 const fail=failed.length?el('div',{class:'rough-bk-mailwait is-failed',role:'alert'},el('span',{text:'！ お客様へのメールを送れませんでした'}),button(failed.some(m=>m.sending)?'送信中…':'もう一度送る',()=>resend(b,r),failed.some(m=>m.sending)?{disabled:true}:{})):null;
 const asking=s.change&&!wait?el('div',{class:'rough-bk-mailwait'},icon('envelope'),el('span',{text:'変更の確認中：'+changeText(s,s.change,unit)+'（お客様の返事を待っています）'})):null;
 const visits=()=>[...list.map(x=>el('tr',{class:x===b?'is-current':''},el('td',{text:x.n+'回目'}),el('td',{},x.at?listWhen(x.at):'日時未選択'),
   el('td',{},x===b?el('strong',{text:x.no}):el('a',{href:bookingHref(x.no),text:x.no})),el('td',{},listState(x)),el('td',{},listPay(x)),numCell(money(amount(x))))),
  ...(next?[el('tr',{},el('td',{text:(list.at(-1).n+1)+'回目'}),el('td',{},listWhen(next)),el('td',{},tipText('—','前の予約日時が過ぎると、サーバーがこの予約を作り、お客様に日時と金額を知らせます。')),el('td',{},dotText('これから','grey')),el('td',{},none()),numCell(money(planPrice(s))))]:[])];
 const months=()=>monthRows(b).map(x=>el('tr',{},el('td',{text:monthName(x.k)+'分'}),el('td',{},tipText(x.count+'回',x.dates.length?x.dates.map(md).join('、'):'まだありません')),el('td',{text:md(x.t)}),el('td',{text:x.due?md(x.due):'—'}),el('td',{},dotText(...MONTH_STATE[x.state])),numCell(money(x.sum))));
 const end=s.ended?el('p',{class:'rough-bk-later',text:'定期は '+md(s.ended.t)+' に終えました。この後の予約は作りません。'}):null;
 const held=Object.keys(s.bills).map(k=>[k,unusedOf(s,k)]).filter(([,v])=>v>0.004).map(([k,v])=>el('div',{class:'rough-bk-mailwait'},el('span',{text:monthName(k)+'分で先に受け取ったお金のうち、行わない予約の分（'+money(v)+'）を返金していません'}),button('返金',()=>planRefund(b,k,r),{class:'rough-bk-refund'})));
 // On a visit taken off, the card stands with the other plain cards (the 44px of the series lines it up with the numbered steps).
 const card=(...x)=>b.status==='cancelled'?el('section',{class:'rough-bk-part'},el('div',{class:'rough-bk-series'},...x)):el('section',{class:'rough-bk-part rough-bk-series'},...x);
 return card(partHead('定期',...(s.ended?[vendorSetting('recurring')==='on'?button('定期を再開',()=>reopenPlan(b,r)):null]:[started?button('予定を変更',()=>changeSchedule(b,r)):null,button('定期の内容を変更',()=>changePlan(b,r)),started?button('定期を終える',()=>endPlan(b,r)):null])),wait,fail,asking,
  el('div',{class:'rough-bk-stats'},label('1回の金額',money(planPrice(s))),label('次の予約',next?when(next):'—')),end,...held,
  !started?el('p',{class:'rough-bk-later',text:'1回目の日時が決まると、定期が始まります。'})
   :unit==='month'?lines([['月'],['予約'],['請求日'],['期日'],['支払い'],['金額',1]],months()):lines([['回'],['予約日時'],['受付番号'],['対応状況'],['支払い'],['金額',1]],visits()));
}
function jobPage(b,ui){
 const r=ui.redraw,p=parts(b,r,{withPlace:false}),gone=p.cancelled;
 // Under the name: the steps from 受付 to 支払い完了, so the wished times are on the first screen.
 // A cancelled booking has no steps to take: its cards stand plain.
 const head=jobHead(b),main=el('div',{class:'rough-bk-jobmain'},head,gone?p.next:null,
  ...(gone?[billCard(b,r),seriesCard(b,r),itemsCard(b,r),profitCard(b,r),laborCard(b,r),expenseCard(b,r),paperCard(b,r)].filter(Boolean):[flowCards(b,r),seriesCard(b,r)]));
 return el('div',{class:'rough-bk-detail2'},el('div',{class:'rough-bk-jobwrap'},main,el('aside',{class:'rough-bk-jobside'},notesCard(b,r))),p.sample);
}

// ---- the three layouts compared in this rough ----
const PLANS=[['a','案A：一覧から開くと、流れの帯と中身・経過を左右に'],['b','案B：一覧と詳細を左右に'],['c','案C：段階ごとのボード'],['a0','前の案A：段階のカードを横に並べる']];
const PLAN_STORE='sukimakun-preview-bkplan';
const planOf=()=>{try{const p=sessionStorage.getItem(PLAN_STORE);return PLANS.some(([k])=>k===p)?p:'a';}catch{return 'a';}};
const ORDER=['pick','offered','unpaid','fixed','done','cancelled'];
const rank=b=>ORDER.indexOf(b.status==='cancelled'?'cancelled':statusOf(b));
const listStatus=b=>b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:goneName(b)}):pill(b);
// The list colours only 対応状況 and 支払い; nobody assigned is a plain dash.
const listStaff=b=>b.staff&&b.status!=='cancelled'?whoNode(b.staff):el('span',{class:'rough-bk-none',text:'—'});
const staffCell=b=>b.at&&!['offered'].includes(statusOf(b))&&b.status!=='cancelled'?(b.staff?whoNode(b.staff):clipText('未割り当て','rough-bk-warn')):el('span',{class:'rough-bk-none',text:'—'});
// What a row can do without opening the booking (案A の一覧の「…」).
function quickActs(b,redraw){
 const s=statusOf(b),out=[],add=(text,fn,cls='')=>out.push({text,fn,cls});
 if(b.status==='cancelled'){if(refundable(b)>0.004)add('返金',()=>refund(b,redraw),'is-refund');return out;}
 if(s==='pick')add('他の日時を提案',()=>propose(b,redraw));
 if(['offered','unpaid','fixed'].includes(s))add('日時を変更',()=>changeDate(b,redraw));
 if(canSkip(b))add('この回を休む',()=>skipVisit(b,redraw));
 if(['unpaid','fixed'].includes(s)){add(b.staff?'割り当てを変更':'割り当てを確定',()=>assign(b,redraw));add('車両を変更',()=>assignCar(b,redraw));}
 if(s==='fixed'&&b.staff)add('作業を終了',()=>finish(b,redraw));
 if(recordable(b)&&(s==='unpaid'||s==='done'))add('受け取りを記録',()=>record(b,redraw));
 if(refundable(b)>0.004)add('返金',()=>refund(b,redraw),'is-refund');
 return out;
}
let closeMenu=()=>{};
function quickMenu(b,redraw,anchor){
 closeMenu();
 const items=quickActs(b,redraw).map(x=>el('button',{type:'button',role:'menuitem',class:x.cls,onclick:()=>{closeMenu();x.fn();}},x.text));
 const menu=el('div',{class:'rough-bk-menu',role:'menu','aria-label':'受付番号 '+b.no+' の操作'},...items);
 const outside=e=>{if(!menu.contains(e.target)&&!anchor.contains(e.target))closeMenu();};
 const keys=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu();anchor.focus();return;}
  if(e.key==='Tab'){closeMenu();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const i=items.indexOf(document.activeElement),n=items.length;items[(i+(e.key==='ArrowDown'?1:n-1))%n].focus();}
 };
 closeMenu=()=>{menu.remove();anchor.setAttribute('aria-expanded','false');removeEventListener('pointerdown',outside,true);removeEventListener('scroll',closeMenu,true);removeEventListener('resize',closeMenu);closeMenu=()=>{};};
 menu.addEventListener('keydown',keys);
 document.body.append(menu);anchor.setAttribute('aria-expanded','true');
 const f=popupFrame(),r=f.at(anchor.getBoundingClientRect()),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.max(8,Math.min(r.right,f.w-8)-w)+'px';menu.style.top=(r.bottom+4+h>f.h-8?Math.max(8,r.top-4-h):r.bottom+4)+'px';
 addEventListener('pointerdown',outside,true);addEventListener('scroll',closeMenu,true);addEventListener('resize',closeMenu);
 items[0]?.focus();
}
// 案A の一覧: one piece of information per cell, never two lines in one cell.
const none=()=>el('span',{class:'rough-bk-none',text:'—'});
// The address and the "…" act on their own; they do not open the booking.
// Cells with their own buttons must not also open the row.
const ownCell=(cls,...kids)=>el('td',{class:cls,onclick:e=>e.stopPropagation(),onkeydown:e=>e.stopPropagation()},...kids);
const quickCell=(b,redraw)=>ownCell('rough-bk-quick is-center is-narrow',
 quickActs(b,redraw).length?button(icon('ellipsis-h'),e=>quickMenu(b,redraw,e.currentTarget),{class:'rough-icon-button rough-bk-more','aria-label':'受付番号 '+b.no+' の操作','aria-haspopup':'menu','aria-expanded':'false',title:'操作'}):null);
const rowAttrs=(b,open,selected)=>({tabindex:0,class:selected?'is-selected':'','data-booking-id':b.no,'aria-label':b.name+'の予約を開く','aria-current':selected?'true':null,onclick:()=>open(b),onkeydown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open(b);}}});
// 案A の一覧: text and a small dot in one of four colours, no panel behind the text.
const DOT={needs:'orange',waiting:'grey',done:'green',finished:'green',paid:'green',part:'green',later:'grey',refund:'grey',unpaid:'red',bad:'grey'};
const dotText=(text,color)=>el('span',{class:'rough-bk-dot is-'+color},text);
const listState=b=>b.status==='cancelled'?(b.cancelBy==='skip'?dotText('お休み','grey'):dotText('キャンセル','red')):dotText(STATUS[statusOf(b)][0],DOT[STATUS[statusOf(b)][1]]);
// The filters match what the cell shows.
const listPayText=b=>payOf(b)[0];
const listPay=b=>{const [text,kind]=payOf(b);return !kind?none():dotText(text,DOT[kind]);};
// 現場: the street and the area, as usually written in Australia (no state or postcode; Street → St).
// A move shows only its 搬出元 (where the crew goes first); the hover note has both. Pressing the address opens Google Maps there;
// the rest of the cell opens the booking.
const ABBR=[[/ Street\b/,' St'],[/ Road\b/,' Rd'],[/ Avenue\b/,' Ave'],[/ Parade\b/,' Pde']];
const shortAddress=a=>ABBR.reduce((s,[x,y])=>s.replace(x,y),a.split(',').slice(0,2).join(',').trim());
const siteText=b=>shortAddress(b.address);
const siteTip=b=>b.to?'搬出元：'+b.address+'\n搬入先：'+b.to:b.address;
const siteCell=b=>tipButton(siteText(b),siteTip(b),openMap,'rough-bk-sitelink',siteText(b)+'（'+(b.to?'搬出元を':'')+'Googleマップで開く）');
// フラグ and マーカー are plain text here (the list colours only 対応状況 and 支払い).
// A second marker and more show as "+N"; the hover note lists them all.
// The familiar 🚩 and 🏷 in front tell フラグ and マーカー apart at a glance (2026-12-10 本人「変にオリジナルにしないで」).
const tagLabel=(glyph,text)=>el('span',{class:'rough-taglabel'},tagMark(glyph),text);
const listFlag=b=>{const n=flagName(b.flag);return n?tagLabel('flag',clipText(n)):none();};
const listMarkers=b=>{const m=marksOf(b);return !m.length?none():tagLabel('tag',m.length>1?tipText(m[0]+' +'+(m.length-1),m.join('\n')):clipText(m[0]));};
const fullRow=(b,open,selected,redraw)=>el('tr',rowAttrs(b,open,selected),
 b.at?el('td',{},listWhen(b.at)):el('td',{text:'日時未選択'}),
 el('td',{class:'customer-name'},clipText(b.name)),el('td',{},listFlag(b)),el('td',{},listMarkers(b)),el('td',{},clipText(b.service)),el('td',{},listStaff(b)),
 el('td',{class:'rough-bk-site'},siteCell(b)),el('td',{class:'is-center'},listState(b)),el('td',{class:'is-center'},listPay(b)),quickCell(b,redraw));
const FULL_HEADS=['予約日時','氏名','フラグ','マーカー','サービス内容','割り当て','現場',['対応状況','is-center'],['支払い','is-center'],['操作','is-center is-narrow']];
// 予約日時 sorts newest or oldest first, like ServiceLife's sortable headings. Before the first
// click the list keeps its usual order (what needs the vendor first). Bookings still waiting
// for a date have no date, so they stay at the top either way.
const whenHead=ui=>{const dir=ui.order==='new'?'descending':ui.order==='old'?'ascending':'none';
 return el('th',{scope:'col','aria-sort':dir,class:'rough-sort-th'+(dir==='none'?'':' is-sorted')},button(['予約日時',el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{ui.order=ui.order==='new'?'old':'new';ui.sorted();},
  {class:'sort-button','aria-label':'予約日時で並び替え（今は'+(dir==='none'?'対応が必要な順':dir==='descending'?'新しい順':'古い順')+'）',title:dir==='descending'?'押すと古い順':'押すと新しい順'}));};
const FULL_COLS=['when','who','flag','marker','service','staff','site','state','pay','quick'];
const table=(heads,rows,cls='',cols=null)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table '+cls},cols?el('colgroup',{},cols.map(c=>el('col',{class:'rough-bk-col-'+c}))):null,el('thead',{},el('tr',{},heads.map(h=>h instanceof Node?h:Array.isArray(h)?el('th',{scope:'col',class:h[1],text:h[0]}):el('th',{scope:'col',text:h})))),el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:'該当する予約はありません。'})))));
const backButton=ui=>button([icon('arrow-left'),' 予約一覧に戻る'],()=>ui.open(null),{class:'rough-link-button rough-bk-back'});

// 案A: the list; a booking opens as its own page laid out like 案B's detail.
// The earlier 案A (stage cards side by side) stays selectable for comparison.
function planA(rows,ui,cards=false){
 const sel=rows.find(b=>b.no===ui.sel);
 if(!sel)return table([whenHead(ui),...FULL_HEADS.slice(1)],rows.map(b=>fullRow(b,x=>ui.open(x.no),false,ui.redraw)),'rough-bk-full',FULL_COLS);
 // 案A: no back button; the browser's back (or the sidebar) returns to the list.
 if(!cards)return el('div',{class:'rough-bk-page rough-bk-widepage'},jobPage(sel,ui));
 const p=parts(sel,ui.redraw);
 return el('div',{class:'rough-bk-page rough-bk-flowpage'},backButton(ui),
  el('header',{class:'rough-bk-header'},el('div',{},el('h2',{class:'rough-bk-title'},whoLine(sel)),p.head)),nowLine(sel),p.next,
  stageCards(sel,ui.redraw),
  p.cancelled?null:el('div',{class:'rough-bk-cols rough-bk-cols-even'},p.customer,el('div',{},p.request,p.quote)),p.sample);
}
// 案B: list on the left; on the right the stage bar, then content and history side by side.
function planB(rows,ui){
 const sel=rows.find(b=>b.no===ui.sel)||rows[0]||null;
 if(sel)ui.sel=sel.no;
 const list=table(['予約日時','お客様'],rows.map(b=>el('tr',rowAttrs(b,x=>ui.open(x.no),b===sel),
  el('td',{},el('div',{class:b.at?'':'rough-bk-candidates',text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),el('small',{class:'rough-bk-sub',text:b.no})),
  el('td',{class:'customer-name'},el('span',{class:'rough-bk-who'},clipText(b.name),...customerMarks(b)),el('small',{class:'rough-bk-sub'},clipText(b.service)),el('div',{class:'rough-bk-tags'},listStatus(b),b.status!=='cancelled'&&payOf(b)[1]?payTag(b):null)))),'rough-bk-compact');
 return el('div',{class:'rough-bk-split rough-bk-split-wide'},el('div',{class:'rough-bk-listcol'},list),
  sel?el('div',{class:'rough-bk-pane','aria-label':'予約の詳細'},twoColumns(sel,ui)):el('div',{class:'rough-bk-pane is-empty'},el('p',{text:'該当する予約はありません。'})));
}
// 案C: one column per stage; a card opens the booking in a panel on the right.
function planC(rows,ui){
 const cols=ORDER.map(k=>[k,rows.filter(b=>(b.status==='cancelled'?'cancelled':statusOf(b))===k)]).filter(([k,list])=>list.length||k!=='cancelled');
 const todoOf=b=>needsAction().filter(x=>x.b===b);
 const board=el('div',{class:'rough-bk-board',role:'list','aria-label':'対応状況ごとの予約'},cols.map(([k,list])=>el('section',{class:'rough-bk-boardcol',role:'listitem'},
  el('h3',{},k==='cancelled'?'キャンセル':STATUS[k][0],el('span',{class:'tab-count',text:list.length})),
  el('div',{class:'rough-bk-cards'},list.length?list.map(b=>el('article',{...rowAttrs(b,x=>ui.open(x.no),b.no===ui.sel),class:'rough-bk-card'+(b.no===ui.sel?' is-selected':'')+(todoOf(b).length?' is-todo':'')},
   el('div',{class:'rough-bk-cardtop'},el('span',{class:'rough-bk-sub',text:b.no}),payOf(b)[1]&&b.status!=='cancelled'?payTag(b):null),
   el('strong',{class:'rough-bk-who'},clipText(b.name),...customerMarks(b)),
   el('span',{class:'rough-bk-sub'},clipText(b.service)),
   el('span',{class:b.at?'':'rough-bk-candidates',text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),
   b.at&&!['offered'].includes(statusOf(b))&&b.status!=='cancelled'?el('span',{class:'rough-bk-sub'},'担当：',staffCell(b)):null,
   ...todoOf(b).map(t=>el('span',{class:'rough-todo-kind',text:'対応が必要：'+t.kind})))):el('p',{class:'rough-bk-later',text:'ありません'})))));
 const sel=rows.find(b=>b.no===ui.sel);
 if(!sel)return board;
 const close=()=>ui.open(null);
 const drawer=el('aside',{class:'rough-bk-drawer',role:'dialog','aria-label':sel.name+'の予約',tabindex:-1,onkeydown:e=>{if(e.key==='Escape'){e.preventDefault();close();}}},
  button(icon('times'),close,{class:'rough-icon-button rough-bk-drawerclose','aria-label':'閉じる',title:'閉じる'}),twoColumns(sel,ui));
 queueMicrotask(()=>drawer.isConnected&&!drawer.contains(document.activeElement)&&drawer.focus({preventScroll:true}));
 return el('div',{},board,el('div',{class:'rough-bk-backdrop',onclick:close}),drawer);
}

// The page size is the user's own choice for this list and is kept on this device.
const PAGE_SIZES=[10,25,50,100],SIZE_STORE='sukimakun-rough-bookings-size';
const pageSize=()=>{try{const n=Number(localStorage.getItem(SIZE_STORE));return PAGE_SIZES.includes(n)?n:25;}catch{return 25;}};
const savePageSize=n=>{try{localStorage.setItem(SIZE_STORE,String(n));}catch{/* kept until reload */}};

export function roughBookingsView(query=new URLSearchParams()){
 const only=query.get('no');
 const node=el('section',{class:'bookings-content rough-bookings'}),state={search:'',status:'',staff:'',pay:'',page:1,size:pageSize()};
 // An opened booking is its own step in the browser's history, so "back" returns to the list (or to what was shown before).
 const HIST='sukimakunBooking',ui={sel:window.history.state?.[HIST]||only,tab:'booking',plan:planOf()};
 const search=el('input',{type:'search',placeholder:'顧客名・電話番号・受付番号・ID・エリアで検索','aria-label':'顧客名・電話番号・受付番号・ID・エリアで検索',autocomplete:'off'});
 const change=(k,v)=>{state[k]=v;state.page=1;render();};search.addEventListener('input',()=>change('search',search.value));
 const staffNames=STAFF.filter(x=>x.field).map(x=>x.name);
 const filters=el('div',{class:'filters',role:'search','aria-label':'予約を絞り込む'},search,
  el('select',{'aria-label':'割り当て',onchange:e=>change('staff',e.target.value)},el('option',{value:''},'すべての割り当て'),
   el('optgroup',{label:'チーム'},Object.keys(TEAMS).map(t=>el('option',{value:t},whoLabel(t)))),el('optgroup',{label:'個人'},staffNames.map(x=>el('option',{value:x},x))),el('option',{value:'-'},'割り当てなし')),
  select('対応状況',[{value:'',label:'すべての対応状況'},...Object.entries(STATUS).map(([value,[label]])=>({value,label})),{value:'cancelled',label:'キャンセル'}],'',v=>change('status',v)),
  select('支払い',[{value:'',label:'すべての支払い'},...PAY_FILTERS().map(x=>({value:x,label:x}))],'',v=>change('pay',v)));
 const body=el('div',{class:'rough-bk-body'}),count=el('div',{class:'count',role:'status'}),pager=el('div',{class:'pagination'}),foot=el('div',{class:'rough-bk-foot'},pager,count),links=el('p',{class:'rough-bk-links'});
 const rowsNow=()=>{const q=state.search.trim().toLowerCase();
  return visible().filter(b=>(!only||b.no===only)&&(!state.status||(b.status==='cancelled'?'cancelled':statusOf(b))===state.status)&&(!state.staff||b.status!=='cancelled'&&(state.staff==='-'?!b.staff&&b.at:[b.staff,...(b.extra||[]).map(x=>x.staff)].some(w=>w&&(w===state.staff||(teamOf(w)||[]).includes(state.staff)))))&&(!state.pay||listPayText(b)===state.pay)&&(!q||[b.name,b.phone,b.no,b.id,areaText(b),flagName(b.flag),...marksOf(b)].some(x=>x.toLowerCase().includes(q)))).sort(ui.order?(a,b)=>(a.at?1:0)-(b.at?1:0)||(a.at&&b.at?(ui.order==='new'?b.at.localeCompare(a.at):a.at.localeCompare(b.at)):rank(a)-rank(b)):(a,b)=>rank(a)-rank(b)||(a.at&&b.at?a.at.localeCompare(b.at):0));};
 ui.redraw=()=>{keep();render();};
 ui.sorted=()=>{state.page=1;render();node.querySelector('.rough-bk-full th .sort-button')?.focus();};
 ui.state=window.history.state;
ui.open=no=>{const page=ui.plan.startsWith('a');if(page&&no&&!ui.sel){ui.state={...window.history.state,[HIST]:no};window.history.pushState(ui.state,'');}else if(page&&!no&&window.history.state?.[HIST]){window.history.back();return;}
  ui.sel=no;ui.tab='booking';render();if(page)node.scrollIntoView({block:'start'});};
 // Back with a window open over the booking closes that window first (asking if something was typed), like an app;
// the history step is put back so the page stays. Moves to another page are checked by the settings' hashchange guard.
const onHistory=e=>{if(!ui.plan.startsWith('a'))return;
 const top=[...document.querySelectorAll('dialog[open]')].pop();
 if(top&&parseRoute(location.hash).path==='/appointments/'){window.history.pushState(ui.state,'');if(top.classList.contains('rough-dialog')&&!top.classList.contains('rough-confirm'))top.dispatchEvent(new Event('cancel'));else top.close();return;}
 ui.state=e.state;ui.sel=e.state?.[HIST]||only;ui.tab='booking';render();node.scrollIntoView({block:'start'});};
 function render(){
  copySamples();
  const rows=rowsNow(),page=ui.plan.startsWith('a')&&rows.some(b=>b.no===ui.sel);
  // Opening a cancelled booking takes it off 対応が必要.
  const opened=rows.find(b=>b.no===ui.sel);if(opened&&opened.status==='cancelled'&&!opened.seen){opened.seen=true;keep();}
  filters.hidden=page;foot.hidden=page;
  links.hidden=!only;links.replaceChildren(...(only?[el('a',{href:listLink(),text:'すべての予約を表示'})]:[]));
  const panes='.rough-bk-pane,.rough-bk-drawer',kept=ui.shown===ui.sel?[...body.querySelectorAll(panes)].map(n=>n.scrollTop):[];
  const paged=ui.plan==='a'&&!page,pages=Math.max(1,Math.ceil(rows.length/state.size));state.page=Math.min(Math.max(1,Number(state.page)||1),pages);
  const from=(state.page-1)*state.size,shown=paged?rows.slice(from,from+state.size):rows;
  body.replaceChildren(ui.plan==='b'?planB(rows,ui):ui.plan==='c'?planC(rows,ui):planA(shown,ui,ui.plan==='a0'));
  body.querySelectorAll(panes).forEach((n,i)=>{if(kept[i])n.scrollTop=kept[i];});ui.shown=ui.sel;
  count.textContent=only?'受付番号 '+only+' の1件を表示しています':paged&&rows.length?'全'+rows.length+'件中 '+(from+1)+'～'+(from+shown.length)+'件':'全'+rows.length+'件';
  const go=n=>{state.page=n;render();};
  pager.replaceChildren(...(paged&&!only?[button('‹ 前へ',()=>go(state.page-1),{disabled:state.page<=1}),el('span',{text:'ページ'}),
   el('input',{type:'number',min:1,max:pages,value:state.page,'aria-label':'ページ',onchange:e=>go(e.target.value)}),el('span',{text:'／全'+pages+'ページ'}),
   button('次へ ›',()=>go(state.page+1),{disabled:state.page>=pages}),
   el('label',{},'1ページの表示件数 ',select('1ページの表示件数',PAGE_SIZES.map(value=>({value,label:String(value)})),state.size,v=>{state.size=Number(v);savePageSize(state.size);change('page',1);}))]:[]));
 }
 ui.render=render;
 const reset=button('見本を最初に戻す',()=>{SERIES=freshSeries();BOOKINGS=fresh();try{sessionStorage.removeItem(storeKey());sessionStorage.removeItem(seriesKey());}catch{/* nothing kept */}render();toast('見本を最初の状態に戻しました');});
 const planSelect=select('見比べる案',PLANS.map(([value,label])=>({value,label})),ui.plan,v=>{ui.plan=v;ui.sel=only;try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}render();});
 const mailRow=mailTestAvailable?el('div',{class:'sidebar-vendor-row'},el('span',{text:'メールの試験送信'}),select('メールの試験送信',[{value:'off',label:'なし'},{value:'on',label:'あり（試験用の受信アドレスへ）'}],mailTestOn()?'on':'off',v=>{setMailTest(v==='on');toast(v==='on'?'見本の操作で出たメールを、試験用の受信アドレスに送ります':'メールの試験送信を止めました');})):null;
 // The review-only controls live in the sidebar, under 業者の設定（確認用）, so the page itself shows as it really will.
 const tools=el('section',{class:'sidebar-vendor sidebar-review','aria-label':'予約一覧の見本（確認用）'},el('div',{class:'menu-group',text:'予約一覧の見本（確認用）'}),
  el('div',{class:'sidebar-vendor-row'},el('span',{text:'見比べる案'}),planSelect),mailRow,el('div',{class:'sidebar-vendor-row'},reset));
 node.append(links,filters,body,foot);
 render();
 const onVendor=()=>render();addEventListener('vendor-settings',onVendor);addEventListener('popstate',onHistory);
 return {node,mount(){document.querySelector('.sidebar-vendor:not(.sidebar-review)')?.after(tools);},dispose(){tools.remove();removeEventListener('vendor-settings',onVendor);removeEventListener('popstate',onHistory);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}


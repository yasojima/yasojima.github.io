import {round2,gstIn} from './rough-cents.js';
import {el} from './elements.js';
import {SAMPLE_CARS} from './rough-assets.js';
import {companyNoon,companySnapshot} from './rough-settings-view.js';

// The sample of 経費 and its receipts. December as on the pictures the owner chose (2026-12-24); the months before it, so that a half
// year and a financial year have rows, with the ads of those months for 広告媒体.
const ME='本人の立替え',CO='会社の支払い';
const own=(id,day,kind,sum,by,vendor,more={})=>({id,kind,vendor,memo:'',day,sum,by,route:'責任者',pay:ME,team:'',car:'',no:'',state:'paid',...more});
const co=(id,day,kind,sum,by,vendor,more={})=>own(id,day,kind,sum,by,vendor,{pay:CO,route:'',state:'',...more});
const CODE={'燃料':'449','駐車料金':'449','車両の整備':'473','処分費':'310','消耗品':'453','広告':'400','事務所の家賃':'469','通信費':'489'};
const december=()=>[
 own('e1','2026-12-07','燃料',92.4,'Kevin Doyle','BP Newtown',{car:SAMPLE_CARS[0],state:'wait',receipt:'bp-2026-12-07.jpg'}),
 own('e2','2026-12-07','駐車料金',12,'Kevin Doyle','Wilson Parking Newtown',{no:'R-0000001029',state:'wait',receipt:'parking-2026-12-07.jpg'}),
 co('e3','2026-12-07','処分費',142,'Alex Morgan','Bingo Recycling Alexandria',{no:'R-0000001029',receipt:'bingo-2026-12-07.pdf'}),
 co('e4','2026-12-06','消耗品',86.5,'Alex Morgan','Bunnings Alexandria',{memo:'養生シートとガムテープ',receipt:'bunnings-2026-12-06.jpg'}),
 own('e5','2026-12-05','消耗品',58.5,'Priya Nair','Bunnings Alexandria',{memo:'軍手と養生テープ',team:'Bチーム',state:'wait',receipt:'bunnings-2026-12-05.jpg'}),
 own('e6','2026-12-05','消耗品',24.6,'Kevin Doyle','Officeworks Newtown',{memo:'ラベルシール',state:'ok',receipt:'officeworks-2026-12-05.jpg'}),
 own('e7','2026-12-04','燃料',186.4,'Marcus Bell','Caltex Alexandria',{memo:'1トン車の給油',team:'Aチーム',car:SAMPLE_CARS[1],state:'fix',reason:'領収書が付いていません。写真を付けて、もう一度申請してください。'}),
 own('e8','2026-12-03','燃料',72.8,'Kevin Doyle','BP Chatswood',{car:SAMPLE_CARS[0],receipt:'bp-2026-12-03.jpg'}),
 co('e9','2026-12-03','広告',150,'Alex Morgan','Meta',{memo:'Facebook広告（12月分）',ad:'facebook',receipt:'facebook-ads-2026-12.pdf'}),
 own('e10','2026-12-02','駐車料金',9,'Kevin Doyle','Secure Parking Chatswood',{receipt:'parking-2026-12-02.jpg'}),
 co('e11','2026-12-02','車両の整備',139,'Alex Morgan','Ultra Tune Redfern',{memo:'2トン車のオイル交換',car:SAMPLE_CARS[2],receipt:'ultra-tune-2026-12-02.pdf'}),
 co('e12','2026-12-02','広告',220,'Alex Morgan','Sydney Print Co.',{memo:'チラシの印刷と配布（2,000枚）',ad:'flyer',receipt:'flyer-2026-12-02.pdf'}),
 co('e13','2026-12-01','事務所の家賃',1450,'Jordan Rivera','Harbour Property Management',{memo:'12月分',receipt:'rent-2026-12.pdf'}),
 co('e14','2026-12-01','広告',300,'Alex Morgan','Google',{memo:'Google広告（12月分）',ad:'google',receipt:'google-ads-2026-12.pdf'}),
];
const GOERS=['Marcus Bell','Kevin Doyle','Liam Walker','Olivia Chen','Noah Patel','Mia Thompson'],PUMPS=['Caltex Alexandria','BP Newtown','Ampol Mascot','BP Chatswood'];
function month(m){
 const mm=String(m).padStart(2,'0'),day=d=>'2026-'+mm+'-'+String(d).padStart(2,'0'),id=n=>'p'+m+'-'+n,who=n=>GOERS[(m+n)%GOERS.length],pump=n=>PUMPS[(m+n)%PUMPS.length],by=(base,step,size)=>base+m*step%size;
 return [
  co(id(1),day(1),'事務所の家賃',1450,'Jordan Rivera','Harbour Property Management',{memo:m+'月分',receipt:'rent-2026-'+mm+'.pdf'}),
  co(id(2),day(3),'通信費',89,'Jordan Rivera','Telstra',{memo:m+'月分',receipt:'telstra-2026-'+mm+'.pdf'}),
  own(id(3),day(6),'燃料',by(78.4,7.2,40),who(0),pump(0),{car:SAMPLE_CARS[m%2],receipt:'fuel-'+day(6)+'.jpg'}),
  co(id(4),day(9),'消耗品',by(62,8.4,36),'Alex Morgan','Bunnings Alexandria',{memo:'ゴミ袋と養生テープ',receipt:'bunnings-'+day(9)+'.jpg'}),
  own(id(5),day(12),'駐車料金',by(8,3,11),who(1),'Wilson Parking Haymarket',{receipt:'parking-'+day(12)+'.jpg'}),
  own(id(6),day(17),'燃料',by(84.6,5.4,32),who(2),pump(1),{car:SAMPLE_CARS[(m+1)%2],receipt:'fuel-'+day(17)+'.jpg'}),
  own(id(7),day(20),'消耗品',by(18.5,4.2,24),who(3),'Bunnings Alexandria',{memo:'軍手',receipt:'bunnings-'+day(20)+'.jpg'}),
  m%3?co(id(8),day(24),'処分費',by(96,14,60),'Alex Morgan','Bingo Recycling Alexandria',{receipt:'bingo-'+day(24)+'.pdf'})
   :co(id(8),day(24),'車両の整備',by(139,22,120),'Alex Morgan','Ultra Tune Redfern',{memo:'定期点検',car:SAMPLE_CARS[m%3+1],receipt:'ultra-tune-'+day(24)+'.pdf'}),
  ...(m>5&&m<11?[co('p'+m+'-9',day(1),'広告',[180,240,210,260,280][m-6],'Alex Morgan','Google',{memo:'Google広告（'+m+'月分）',ad:'google',receipt:'google-ads-2026-'+mm+'.pdf'})]:[]),
  // Facebook every month; the flyers in July and September, and in October, when they brought less than they cost.
  ...(m>6&&m<12?[co('p'+m+'-f',day(3),'広告',[120,120,150,150,150][m-7],'Alex Morgan','Meta',{memo:'Facebook広告（'+m+'月分）',ad:'facebook',receipt:'facebook-ads-2026-'+mm+'.pdf'})]:[]),
  ...([7,9,10].includes(m)?[co('p'+m+'-t',day(2),'広告',m===10?720:220,'Alex Morgan','Sydney Print Co.',{memo:'チラシの印刷と配布（'+(m===10?'8,000':'2,000')+'枚）',ad:'flyer',receipt:'flyer-'+day(2)+'.pdf'})]:[]),
  ...(m===11?[co('p11-9','2026-11-01','広告',280,'Alex Morgan','Google',{memo:'Google広告（11月分）',ad:'google',receipt:'google-ads-2026-11.pdf'}),
   own('p11-10','2026-11-27','燃料',172.8,'Marcus Bell','Caltex Alexandria',{memo:'軽トラ・1トン車の給油',team:'Aチーム',car:SAMPLE_CARS[1],receipt:'fuel-2026-11-27.jpg'})]:[])];
}
const cents=round2;
// The 立替え of the last month are approved and still to be paid back; the ones before were paid at the end of their month.
const paidBack=(x,day)=>{const [y,m]=day.split('-').map(Number),on=day>='2026-12'?'2026-12-04':new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);return {on,how:'銀行振込',by:'Alex Morgan',at:+companyNoon(on),sum:cents(x.sum)};};
const all=[...december(),...[11,10,9,8,7,6,5,4,3,2,1].flatMap(month)].map(({day,...x})=>{
 const state=x.state==='paid'&&day.startsWith('2026-11')?'ok':x.state;
 return {...x,state,day,sum:cents(x.sum),code:CODE[x.kind]||'',ad:x.ad||'',...(state==='paid'?{pays:[paidBack(x,day)]}:{})};});
export const sampleExpenses=()=>all.map(({day,...x})=>({...x,t:companyNoon(day)}));

// What a sample's receipt says stays as it was, whatever is changed on the expense: found by the file's name.
const SLIPS=new Map(all.filter(x=>x.receipt).map(x=>[x.receipt,x]));
export const slipOf=name=>SLIPS.get(name)||null;
const ITEM={'駐車料金':'Parking 2 h','消耗品':'Supplies','処分費':'Mixed waste disposal','車両の整備':'Vehicle service','広告':'Advertising','事務所の家賃':'Office rent','通信費':'Phone and internet'};
const usd=n=>'$'+n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,','),gst=gstIn;
const dmy=day=>day.split('-').reverse().join('/'),esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
// A photo of a till receipt (680 × 962, the shape of an A4 page), as a picture's address.
export function slipPhoto(x){
 const fuel=x.kind==='燃料',line=(y,a,b)=>`<text x="150" y="${y}">${esc(a)}</text><text x="530" y="${y}" text-anchor="end">${esc(b)}</text>`,name=x.vendor.toUpperCase();
 const teeth='M116 60H564V884'+'l-28-16-28 16'.repeat(8)+'z';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="962" viewBox="0 0 680 962" font-family="Menlo,Consolas,monospace" font-size="25" fill="#2b2b2b"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#8d7a66"/><stop offset="1" stop-color="#6f5e4d"/></linearGradient></defs><path fill="url(#g)" d="M0 0h680v962H0z"/><g transform="rotate(-1.2 340 481)"><path d="${teeth}" fill="#00000040" transform="translate(8 10)"/><path d="${teeth}" fill="#fcfbf8"/><g text-anchor="middle"><text x="340" y="136" font-size="${Math.min(40,Math.floor(660/name.length))}" font-weight="700">${esc(name)}</text><text x="340" y="184">TAX INVOICE</text><text x="340" y="228">${dmy(x.day)} 08:14</text></g><path d="M150 266H530M150 500H530" stroke="#888" stroke-dasharray="9 7" stroke-width="2"/>${fuel?line(326,'Diesel',(x.sum/2).toFixed(2)+' L')+line(382,'$/L','2.000'):line(326,ITEM[x.kind]||'Goods',usd(x.sum))}${line(454,'GST incl.',usd(gst(x.sum)))}<g font-size="38" font-weight="700">${line(572,'TOTAL',usd(x.sum))}</g>${line(640,'EFTPOS',usd(x.sum))}<text x="340" y="760" text-anchor="middle">THANK YOU</text></g></svg>`);
}
// The words of that bill, for the file 「ダウンロード」 gives.
export const slipLines=x=>[x.vendor,'Date '+dmy(x.day),ITEM[x.kind]||'Services','GST included '+usd(gst(x.sum)),'Total paid '+usd(x.sum)];
// A bill that came as a PDF: one A4 page, in the parts of the app's own documents.
export function slipPage(x){
 const row=(a,b)=>el('tr',{},el('th',{text:a}),el('td',{text:b})),part=(a,b,cls='')=>el('div',{class:cls},el('span',{text:a}),el('span',{text:b}));
 return el('div',{class:'rough-doc rough-doc-page rough-doc-a4 rough-exp-bill'},el('h2',{text:'TAX INVOICE'}),el('h3',{text:x.vendor}),
  el('table',{},el('tbody',{},row('Invoice no.','INV-'+x.day.replaceAll('-','').slice(2)),row('Date',dmy(x.day)),row('Bill to',companySnapshot().name||''))),
  el('div',{class:'rough-exp-billsum'},part(ITEM[x.kind]||'Services',usd(x.sum)),part('GST included',usd(gst(x.sum))),part('Total paid',usd(x.sum),'is-total')));
}

import {el,button,select,icon} from './elements.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {toast,confirmPopup,roughDialog,field,clipText,mailExample,mailForSend,mailLabel,bookingDates,bookingDateText,unpaidRule} from './rough-settings-view.js';
import {mailTestAvailable,mailTestOn,setMailTest,sendTestMail} from '../core/test-mail.js';

// Rough of 予約一覧: one booking per 受付番号, everything about it in one place.
// What the vendor has to act on is listed on the dashboard (needsAction) and
// each item opens the one booking here. Sample rows only, kept in this browser
// tab; nothing is saved on a server. Mail goes out only when the test sending
// is turned on, and only to the one test inbox the confirmation server holds.
const STATUS={pick:['日時を選んでください','needs'],offered:['お返事待ち','waiting'],unpaid:['支払い待ち','waiting'],fixed:['確定','done'],done:['作業完了','finished']};
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const when=s=>{const d=new Date(s);return (d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）'+d.getHours()+':'+pad(d.getMinutes());};
const fmt=t=>{const d=new Date(t);return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.getHours()+':'+pad(d.getMinutes());};
// The sample's clock: buttons act as if it were this moment. Times are kept as ms.
const NOW=+new Date(2026,11,7,18,0),T=x=>+new Date('2026-'+x.replace(' ','T'));
const money=n=>'$'+n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});
const slot=(at,day,staff,full=false)=>({at,day,staff,full});
const CARS=['軽トラ（AB12CD）','1トン車（EF34GH）','2トン車（JK56LM）'];
const sent=(type,t)=>({type,t});
const received=got=>[sent('booking-reply',got),sent('booking-notice',got)];
const BASE=[
 {no:'R-0000001024',id:'C-000124',name:'Emma Wilson',phone:'+61 2 5550 0124',mail:'emma.wilson@example.com',isNew:true,flag:'見積のみ',markers:[],service:'不用品回収 2トン車',price:550,address:'24 Crown Street, Surry Hills, NSW 2010',kind:'個人宅',got:T('12-07 09:30'),files:'写真 3枚・動画 1本',found:'Google検索',status:'pick',slots:[slot('2026-12-14T10:00',['9:00','14:00'],['Alex Morgan','Priya Nair']),slot('2026-12-15T13:00',[],['Alex Morgan']),slot('2026-12-16T09:00',['9:00'],['Priya Nair','Marcus Bell'])]},
 {no:'R-0000001023',id:'C-000123',name:'Noah Taylor',phone:'+61 2 5550 0123',mail:'noah.taylor@example.com',isNew:true,flag:'見積のみ',markers:[],service:'引っ越し 単身',price:660,address:'8 King Street, Newtown, NSW 2042',to:'12 Albion Street, Surry Hills, NSW 2010',kind:'個人宅',got:T('12-07 08:15'),files:'写真 5枚',found:'SNS',status:'pick',slots:[slot('2026-12-12T09:00',['9:00','11:00','15:00'],['Marcus Bell']),slot('2026-12-13T09:00',[],[],true),slot('2026-12-19T11:00',['13:00'],['Alex Morgan','Marcus Bell'])]},
 {no:'R-0000001022',id:'C-000098',name:'Olivia Brown',phone:'+61 2 5550 0122',mail:'olivia.brown@example.com',flag:'見積のみ',markers:[],service:'不用品回収 軽トラ',price:165,address:'71 Glebe Point Road, Glebe, NSW 2037',kind:'個人宅',got:T('12-06 13:40'),files:'写真 2枚',found:'広告媒体',status:'offered',at:'2026-12-17T10:00',late:true,working:['Alex Morgan','Priya Nair'],mails:[...received(T('12-06 13:40')),sent('date-confirm',T('12-06 15:05'))]},
 {no:'R-0000001021',id:'C-000077',name:'Liam Smith',phone:'+61 2 5550 0121',mail:'liam.smith@example.com',flag:'利用あり',markers:['キャンセル歴あり'],service:'不用品回収 1トン車',price:330,address:'5 Bay Street, Ultimo, NSW 2007',kind:'会社',got:T('12-06 14:05'),files:'写真 4枚',found:'Google検索',status:'unpaid',at:'2026-12-14T09:00',staff:'Alex Morgan',car:CARS[1],overdue:true,working:['Alex Morgan','Priya Nair'],mails:[...received(T('12-06 14:05')),sent('payment-link',T('12-06 14:30')),sent('payment-remind',T('12-07 17:30'))]},
 {no:'R-0000001020',id:'C-000052',name:'Charlotte Jones',phone:'+61 2 5550 0120',mail:'charlotte.jones@example.com',flag:'利用あり',markers:[],service:'エアコンの取り外し・取り付け',price:150,address:'19 Oxford Street, Paddington, NSW 2021',kind:'個人宅',got:T('12-05 10:20'),files:'なし',found:'その他（知人の紹介）',status:'fixed',at:'2026-12-14T14:00',staff:'Priya Nair',car:CARS[0],paid:true,working:['Alex Morgan','Priya Nair'],mails:[...received(T('12-05 10:20')),sent('payment-link',T('12-05 11:00')),sent('booking-fixed',T('12-05 12:12'))]},
 {no:'R-0000001019',id:'C-000031',name:'James Martin',phone:'+61 2 5550 0119',mail:'james.martin@example.com',flag:'利用あり',markers:[],service:'引っ越し 2寝室',price:1320,address:'40 Miller Street, Pyrmont, NSW 2009',to:'7 Bridge Road, Glebe, NSW 2037',kind:'個人宅',got:T('12-04 16:30'),files:'写真 8枚',found:'Google検索',status:'fixed',at:'2026-12-12T09:00',paid:true,working:['Marcus Bell','Alex Morgan'],mails:[...received(T('12-04 16:30')),sent('payment-link',T('12-04 17:00')),sent('booking-fixed',T('12-04 20:41'))]},
 {no:'R-0000001018',id:'C-000012',name:'Amelia White',phone:'+61 2 5550 0118',mail:'amelia.white@example.com',flag:'利用あり',markers:['要注意'],service:'不用品回収 軽トラ',price:165,address:'3 Darling Street, Balmain, NSW 2041',kind:'個人宅',got:T('12-02 11:00'),files:'写真 1枚',found:'Google検索',status:'done',at:'2026-12-06T10:00',staff:'Alex Morgan',car:CARS[0],paid:true,working:['Alex Morgan'],mails:[...received(T('12-02 11:00')),sent('payment-link',T('12-02 11:20')),sent('booking-fixed',T('12-02 13:02'))]},
 {no:'R-0000001016',id:'C-000020',name:'Mia Clark',phone:'+61 2 5550 0116',mail:'mia.clark@example.com',flag:'利用あり',markers:['定期'],service:'ハウスクリーニング 定期（2週間ごと）',price:180,address:'60 Park Street, Sydney, NSW 2000',kind:'個人宅',got:T('11-01 09:00'),files:'なし',found:'Google検索',status:'unpaid',at:'2026-12-15T10:00',staff:'Priya Nair',car:CARS[0],failed:true,recurring:true,working:['Priya Nair'],mails:[]}];
const MUTABLE=['status','at','staff','car','paid','overdue','late','failed','refunded','mails','events'];
const STORE='sukimakun-preview-bookings';
// What already happened to the samples, for their history (経過).
function pastEvents(b){
 const fixed=(b.mails||[]).find(m=>m.type==='booking-fixed')?.t,out=[];
 if(fixed&&b.paid)out.push({t:fixed-6e4,text:'お客様の決済が完了しました',kind:'paid',stage:'pay'});
 if(b.staff)out.push({t:(fixed||b.got)+36e5,text:'担当を '+b.staff+'・'+(b.car||'車両なし')+' にしました',stage:'fixed'});
 if(b.status==='done')out.push({t:+new Date(b.at)+3*36e5,text:'作業完了にしました',kind:'done',stage:'done'});
 if(b.failed)out.push({t:NOW-36e5,text:'定期の自動引き落としに失敗しました',kind:'warn',stage:'pay'});
 if(b.overdue)out.push({t:(b.mails.find(m=>m.type==='payment-remind')?.t||NOW)-6e4,text:'決済の期日を過ぎました',kind:'warn',stage:'pay'});
 if(b.late)out.push({t:NOW-2*36e5,text:'お返事の期日を過ぎました',kind:'warn',stage:'date'});
 return out;
}
const fresh=()=>BASE.map(b=>{const x={mails:received(b.got),refunded:0,...structuredClone(b)};x.events=pastEvents(x);return x;});
let BOOKINGS=fresh();
try{const kept=JSON.parse(sessionStorage.getItem(STORE)||'{}');for(const b of BOOKINGS)if(kept[b.no])for(const k of MUTABLE)if(k in kept[b.no])b[k]=kept[b.no][k];}catch{/* storage is off: the samples start fresh */}
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(Object.fromEntries(BOOKINGS.map(b=>[b.no,Object.fromEntries(MUTABLE.map(k=>[k,b[k]]))]))));}catch{/* kept until reload */}};

const before=()=>vendorSetting('timing')==='before';
// Recurring bookings exist only for vendors that have 定期利用.
const visible=()=>BOOKINGS.filter(b=>!b.recurring||vendorSetting('recurring')==='on');
const statusOf=b=>b.status==='unpaid'&&!before()&&!b.recurring?'fixed':b.status;
const pill=b=>{const [text,kind]=STATUS[statusOf(b)];return el('span',{class:'rough-bk-status is-'+kind,text});};
// Payment and work are two separate marks.
function payOf(b){
 const s=statusOf(b);if(['pick','offered'].includes(s))return ['—',''];
 if(b.refunded)return ['返金あり','refund'];
 if(!before()&&!b.recurring&&s!=='done')return ['作業の後','later'];
 return b.paid?['支払い済み','paid']:['未払い','unpaid'];
}
const payTag=b=>{const [text,kind]=payOf(b);return kind?el('span',{class:'rough-bk-pay is-'+kind,text}):el('span',{class:'rough-bk-none',text});};
const values=(b,at=b.at)=>({'お客様の名前':b.name,'受付番号':b.no,'受付日時':fmt(b.got),'予約日時':at?when(at):'','提案した日時':at?when(at):'','金額':money(b.price),
 ...(b.slots?{'希望日時':b.slots.map((s,i)=>'第'+(i+1)+'希望：'+when(s.at)).join('\n')}:{})});
// Times this booking's mails were sent, for its deadlines.
const lastSent=(b,type)=>[...(b.mails||[])].reverse().find(m=>m.type===type)?.t;
const at=t=>t?new Date(t):null;
const baseOf=b=>({offered:at(lastSent(b,'date-confirm')),linked:at(lastSent(b,'payment-link')),visit:at(b.at)});
const later=b=>Math.max(NOW,...(b.mails||[]).map(m=>m.t+6e5),...(b.events||[]).map(e=>e.t+6e4));
// One line in the booking's history (経過).
const note=(b,text,kind='',stage='')=>{b.events=[...(b.events||[]),{t:later(b),text,kind,stage}];};
const customerMarks=b=>[b.isNew?el('span',{class:'rough-bk-new',text:'NEW'}):null,...b.markers.map(m=>el('span',{class:'rough-marker',text:m}))];

// What the vendor must act on. Each item disappears once it is dealt with.
export function needsAction(){
 const out=[],add=(b,kind,text)=>out.push({b,kind,text});
 for(const b of visible()){
  const s=statusOf(b);
  if(s==='pick')add(b,'日時の選択','お客様が希望した日時から、予約日時を選んでください。');
  if(s==='offered'&&b.late)add(b,'お返事の期日切れ','提案した日時へのお返事が、期日までにありませんでした。');
  if(s==='unpaid'&&b.failed)add(b,'引き落としの失敗','定期の自動引き落としに失敗しました。お金を受け取るまで訪問しません。');
  else if(s==='unpaid'&&b.overdue&&unpaidRule()==='keep')add(b,'決済の期日切れ','催促の後も決済がありません。自動でキャンセルしない設定のため、待つか取り消すかを決めてください。');
  if(['unpaid','fixed'].includes(s)&&!b.staff)add(b,'担当の未割り当て','担当スタッフが決まっていません。');
  if(s==='done'&&!b.paid&&!before())add(b,'受け取りの記録','作業は完了していますが、支払いの受け取りが記録されていません。');
 }
 return out;
}
export const bookingHref=no=>'#/appointments/?rough=1&no='+encodeURIComponent(no);

function nextText(b){
 const s=statusOf(b),d=bookingDateText(baseOf(b));
 if(s==='offered'&&b.late)return ['お返事の期日（'+d.reply+'）を過ぎました。','お客様が「はい」を押すと'+(before()?'決済リンクが自動で送信されます。':'予約が自動で確定します。')];
 if(s==='offered')return ['提案した日時のお返事を待っています。','お客様が「はい」を押すと'+(before()?'決済リンクが自動で送信されます。':'予約が自動で確定します。'),'お返事の期日：'+d.reply];
 if(s==='unpaid'&&b.failed)return ['定期の自動引き落としに失敗しました。','お金を受け取るまで訪問しません。','支払われると予約が自動で確定します。'];
 if(s==='unpaid'&&b.overdue)return ['決済の期日を過ぎたため、催促メールを自動で送信しました。',unpaidRule()==='keep'?'自動でキャンセルしない設定です。待つか取り消すかを決めてください。':'決済がない場合は'+d.stop+'ごろに自動でキャンセルされます。'];
 if(s==='unpaid')return ['決済リンクを自動で送信しました。','決済が完了すると予約が自動で確定します。','決済の期日：'+d.pay];
 if(s==='fixed')return before()||b.recurring?['決済が完了し、予約が確定しています。']:['予約が確定しています。','支払いは作業完了後にその場で受け取ります（現金・カード・電子マネー）。'];
 return ['作業が完了しています。'];
}

// ---- actions on one booking (each one ends in redraw) ----
const log=(b,t,...types)=>{b.mails=[...(b.mails||[]),...types.map(x=>sent(x,t))];if(mailTestOn())for(const type of types)testSend(b,type);};
async function testSend(b,type){
 const result=await sendTestMail({...mailForSend(type,values(b),baseOf(b)),to:b.name+' <'+b.mail+'>'});
 toast(result.ok?'「'+mailLabel(type)+'」を試験用の受信アドレスに送りました':'試験送信できませんでした：'+result.reason);
}
async function choose(b,s,redraw){
 const lines=[when(s.at)+' に決めますか？',...(s.full?['この時間は満了です。']:[]),...(before()?['お客様に次の決済リンクのメールが自動で送信されます。','決済が完了すると予約が確定します。']:['予約が確定し、お客様に次のメールが自動で送信されます。'])];
 if(!await confirmPopup('予約日時の確認',lines,{extra:mailExample(before()?'payment-link':'booking-fixed',values(b,s.at),{...baseOf(b),linked:new Date(later(b)),visit:new Date(s.at)})}))return;
 note(b,'予約日時を '+when(s.at)+' に決めました','','date');b.at=s.at;b.status=before()?'unpaid':'fixed';b.working=s.staff;log(b,later(b),before()?'payment-link':'booking-fixed');redraw();
 toast('受付番号 '+b.no+'：予約日時を '+when(s.at)+' に決めました');
}
function propose(b,redraw){
 const date=el('input',{type:'date',min:'2026-12-08'}),time=el('input',{type:'time',step:'300'}),preview=el('div',{class:'rough-preview-slot'});
 const f=[field('日付',date,200),field('時刻',time,200)];
 const sync=()=>{for(const x of f)x.setError('');preview.replaceChildren(mailExample('date-confirm',{...values(b),'提案した日時':date.value&&time.value?when(date.value+'T'+time.value):'（選んだ日時）'},{...baseOf(b),offered:new Date(later(b))}));};
 date.addEventListener('input',sync);time.addEventListener('input',sync);sync();
 roughDialog('別の日時を提案',el('div',{class:'rough-form'},el('p',{class:'root-setting-help rough-pre',text:'お客様が希望した日時以外を提案します。\nお客様に次のメールが自動で送信され、「はい」が押されると次へ進みます。'}),el('div',{class:'root-setting-row'},...f),el('h3',{text:'お客様に届くメール'}),preview),{width:640,saveLabel:'お客様に提案する',onSave(){
  f[0].setError(date.value?'':'日付を入力してください。');f[1].setError(time.value?'':'時刻を入力してください。');
  const bad=!date.value?date:!time.value?time:null;if(bad){bad.focus();return '入力を確認してください。';}
  note(b,'別の日時 '+when(date.value+'T'+time.value)+' を提案しました','','date');b.at=date.value+'T'+time.value;b.status='offered';b.late=false;b.working=['Alex Morgan','Priya Nair'];log(b,later(b),'date-confirm');redraw();
  toast('受付番号 '+b.no+'：'+when(b.at)+' を提案しました');}});
}
function assign(b,redraw){
 const people=b.working||[],staff=el('select',{'aria-label':'担当スタッフ'},el('option',{value:''},'未割り当て'),people.map(p=>el('option',{value:p},p)));staff.value=b.staff||'';
 const car=el('select',{'aria-label':'車両'},el('option',{value:''},'未割り当て'),CARS.map(c=>el('option',{value:c},c)));car.value=b.car||'';
 roughDialog('担当スタッフ・車両',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'予約日時：'+when(b.at)}),
  el('div',{class:'root-setting-row'},field('担当スタッフ',staff,292),field('車両',car,292)),
  el('p',{class:'root-setting-help rough-pre',text:'その日に出勤しているスタッフだけが選べます。\n出勤日と勤務時間は「現場スタッフ一覧」で決めます。'})),{saveLabel:'担当を保存',onSave(){
  b.staff=staff.value;b.car=car.value;note(b,'担当を '+(b.staff||'未割り当て')+'・'+(b.car||'車両なし')+' にしました','','fixed');redraw();toast('受付番号 '+b.no+'：担当スタッフと車両を保存しました');}});
}
async function finish(b,redraw){
 if(!await confirmPopup('作業完了の確認',['受付番号 '+b.no+' の作業を完了にしますか？',...(!before()&&!b.paid?['この後、支払いの受け取りを記録してください。']:[])]))return;
 // Postpaid: the money is taken after the work, so it is recorded from here.
 if(!before()&&!b.recurring)b.paid=false;
 b.status='done';note(b,'作業完了にしました','done','done');redraw();toast('受付番号 '+b.no+'：作業を完了にしました');
}
function record(b,redraw){
 const how=el('select',{'aria-label':'受け取り方法'},['現金','カード（店頭の端末）','電子マネー','銀行振込'].map(x=>el('option',{value:x},x)));
 roughDialog('支払いの受け取りを記録',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'金額：'+money(b.price)}),field('受け取り方法',how,292),
  el('p',{class:'root-setting-help',text:'決済リンクからの支払いは自動で記録されます。ここでは、その場で受け取った分を記録します。'})),{saveLabel:'受け取りを記録',onSave(){
  note(b,how.value+'での受け取りを記録しました','paid','pay');b.paid=true;b.overdue=false;b.failed=false;if(b.status==='unpaid'){b.status='fixed';log(b,later(b),'booking-fixed');}redraw();toast('受付番号 '+b.no+'：'+how.value+'での受け取りを記録しました');}});
}
function refund(b,redraw){
 const left=b.price-(b.refunded||0),amount=el('input',{type:'number',min:'0.01',step:'0.01',max:String(left),placeholder:String(left)}),f=field('返金する金額（$）',amount,292,el('p',{class:'root-setting-help',text:'返金できる残りの金額：'+money(left)}));
 roughDialog('返金',el('div',{class:'rough-form'},f,el('p',{class:'root-setting-help',text:'全額でも一部でも返金できます。取り消しと返金の決まりは御社の運用に合わせます。'})),{saveLabel:'返金に進む',onSave(){
  const v=Number(amount.value);f.setError('');
  if(!amount.value||!(v>0)){f.setError('金額を入力してください。');amount.focus();return '入力を確認してください。';}
  if(v>left+1e-9){f.setError(money(left)+' までの金額を入力してください。');amount.focus();return '入力を確認してください。';}
  confirmPopup('返金の確認',[money(v)+' を返金しますか？','決済会社で返金の処理が行われます。']).then(ok=>{if(!ok)return;b.refunded=(b.refunded||0)+v;note(b,money(v)+' を返金しました','refund','pay');redraw();toast('受付番号 '+b.no+'：'+money(v)+' を返金しました');});}});
}
// Buttons that stand in for the customer or the payment company, so the mail
// flow can be followed in the sample.
function sampleSteps(b,redraw){
 const s=statusOf(b),out=[],step=(text,fn)=>out.push(button(text,()=>{fn();redraw();toast('見本：'+text);},{class:'rough-bk-sample-step'}));
 if(s==='offered')step('お客様が「はい」を押す',()=>{note(b,'お客様が「はい」を押しました','','date');b.late=false;if(before()){b.status='unpaid';log(b,later(b),'payment-link');}else{b.status='fixed';log(b,later(b),'booking-fixed');}});
 if(s==='offered'&&!b.late)step('お返事の期日を過ぎる',()=>{note(b,'お返事の期日を過ぎました','warn','date');b.late=true;});
 if(s==='unpaid')step('お客様が決済する',()=>{note(b,'お客様の決済が完了しました','paid','pay');b.paid=true;b.overdue=false;b.failed=false;b.status='fixed';log(b,later(b),'booking-fixed');});
 if(s==='unpaid'&&!b.overdue&&!b.failed)step('決済の期日を過ぎる',()=>{note(b,'決済の期日を過ぎました','warn','pay');b.overdue=true;log(b,+(bookingDates(baseOf(b)).chase||later(b)),'payment-remind');});
 if(s==='unpaid'&&b.overdue&&unpaidRule()==='cancel')step('催促の後も決済がない',()=>{note(b,'催促の後も決済がなく、予約が自動でキャンセルされました','warn','pay');b.status='cancelled';log(b,+(bookingDates(baseOf(b)).stop||later(b)),'auto-cancel');});
 return out.length?el('section',{class:'rough-bk-sample'},el('strong',{text:'見本の操作'}),el('span',{text:'お客様や決済会社の動きの代わりです。押すと、届くメールが「送信したメール」に増えます。'}),el('div',{},out)):null;
}

// ---- one booking: the same parts in every layout ----
const brief=rows=>el('dl',{class:'rough-bk-brief'},rows.filter(Boolean).map(([k,v])=>el('div',{},el('dt',{text:k}),el('dd',{},v))));
const section=(title,...children)=>el('section',{class:'rough-bk-part'},el('h3',{text:title}),...children);
const mapButton=label=>button(icon('map-marker-alt'),()=>toast('本番では、この住所を行き先に入れたGoogleマップが開きます（見本のため開きません）'),{class:'rough-icon-button rough-bk-map','aria-label':label+'をGoogleマップで開く',title:'Googleマップで開く'});
const place=(text,label)=>el('span',{class:'rough-bk-place'},el('span',{text}),mapButton(label));
const whoLine=b=>el('span',{class:'rough-bk-who'},el('span',{text:b.name}),...customerMarks(b));
// The one thing the vendor does next on this booking.
function nextAction(b,redraw){
 const s=statusOf(b);
 if(['unpaid','fixed'].includes(s)&&!b.staff)return button('担当を決める',()=>assign(b,redraw),{class:'primary'});
 if(s==='fixed')return button('作業完了にする',()=>finish(b,redraw),{class:'primary'});
 if(s==='done'&&!b.paid&&!before())return button('受け取りを記録する',()=>record(b,redraw),{class:'primary'});
 return null;
}
function nextBox(b,redraw){
 const s=statusOf(b),todo=needsAction().filter(x=>x.b===b);
 const text=b.status==='cancelled'?'催促の後も決済がなかったため、予約は自動でキャンセルされました。\nお客様にお知らせのメールが送信されています。':s==='pick'?'お客様が希望した日時から、予約日時を1つ選んでください。':nextText(b).join('\n');
 return el('div',{class:'rough-bk-nextbox'+(todo.length?' is-todo':'')},
  todo.length?el('div',{class:'rough-bk-nextkinds'},todo.map(t=>el('span',{class:'rough-todo-kind',text:'対応が必要：'+t.kind}))):null,
  el('div',{class:'rough-bk-nextrow'},el('p',{class:'rough-bk-nexttext',text}),b.status==='cancelled'?null:nextAction(b,redraw)));
}
const headLine=b=>el('div',{class:'rough-bk-top'},b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:'キャンセル'}):pill(b),b.status!=='cancelled'&&payOf(b)[1]?payTag(b):null,el('span',{text:'受付番号 '+b.no}),el('span',{text:'受付日時 '+fmt(b.got)}));
function parts(b,redraw){
 const s=statusOf(b);
 const out={head:headLine(b),next:nextBox(b,redraw),cancelled:b.status==='cancelled'};
 if(out.cancelled)return out;
 out.customer=section('お客様',brief([['お名前',whoLine(b)],['顧客ID',b.id],['フラグ',b.flag],['電話番号',b.phone],['メール',b.mail],['きっかけ',b.found]]),
  el('p',{class:'root-setting-help'},'マーカーは顧客名簿で付けます。',button('顧客名簿で開く',()=>toast('顧客名簿は、予約一覧の後に作ります'),{class:'rough-link-button'})));
 out.request=section('依頼の内容',brief([['サービス内容',b.service],['金額',money(b.price)+(before()?'':'（概算）')],[b.to?'搬出元':'訪問先（'+b.kind+'）',place(b.address,b.to?'搬出元':'訪問先')],b.to?['搬入先',place(b.to,'搬入先')]:null,['写真・動画',b.files]]));
 out.when=s==='pick'?section('予約日時',el('p',{class:'root-setting-help',text:'お客様が希望した日時です。1つ選ぶと、お客様への連絡は自動で進みます。'}),
  el('div',{class:'rough-bk-slots'},b.slots.map((x,i)=>el('div',{class:'rough-bk-slot'+(x.full?' is-full':'')},
   el('span',{class:'rough-bk-order',text:'第'+(i+1)+'希望'}),el('strong',{text:when(x.at)}),
   el('span',{class:'rough-bk-info'},el('span',{text:'その日の予約：'+(x.day.length?x.day.length+'件（'+x.day.join('・')+'）':'なし')}),el('span',{class:x.full||!x.staff.length?'rough-bk-warn':'',text:x.full?'この時間は満了です':'出勤：'+x.staff.join('・')})),
   button('この日時にする',()=>choose(b,x,redraw),{class:'primary'})))),
  el('div',{class:'rough-bk-other'},el('span',{text:'希望の日時に合わない場合'}),button('別の日時を提案する',()=>propose(b,redraw))))
  :section('予約日時',el('p',{class:'rough-bk-when',text:when(b.at)+(s==='offered'?'（提案中）':'')}));
 out.staff=b.at&&s!=='offered'?section('担当スタッフ・車両',el('div',{class:'rough-bk-line'},brief([['担当スタッフ',b.staff||el('span',{class:'rough-bk-warn',text:'未割り当て'})],['車両',b.car||'未割り当て']]),
  s==='done'?null:button(icon('edit'),()=>assign(b,redraw),{class:'rough-icon-button','aria-label':'担当スタッフと車両を編集',title:'編集'}))):null;
 if(!['pick','offered'].includes(s)){
  const acts=[];
  if(!b.paid&&s==='unpaid')acts.push(button('受け取りを記録する',()=>record(b,redraw)));
  if(b.paid&&(b.refunded||0)<b.price)acts.push(button('返金する',()=>refund(b,redraw),{class:'rough-bk-refund'}));
  out.pay=section('支払い',brief([['金額',money(b.price)],['支払い',payTag(b)],b.refunded?['返金済み',money(b.refunded)]:null,['払い方',b.recurring?'定期（自動の引き落とし）':before()?'前払い（決済リンク）':'後払い（作業完了後にその場で）']]),acts.length?el('div',{class:'rough-bk-actions'},acts):null);
 }
 out.docs=section('書類',el('div',{class:'rough-bk-actions'},button([icon('file-pdf'),' 見積書'],()=>toast('見本のため、PDFは作成しません'),{class:'rough-bk-pdf'}),s==='done'?button([icon('file-pdf'),' 請求書'],()=>toast('見本のため、PDFは作成しません'),{class:'rough-bk-pdf'}):null));
 out.sample=sampleSteps(b,redraw);
 return out;
}
const pick=(p,keys)=>keys.map(k=>p[k]).filter(Boolean);
// ---- the flow of one booking, stage by stage ----
// Prepaid and recurring pay before the work; postpaid takes the money after it.
const MAIL_STAGE={'booking-reply':'got','booking-notice':'got','date-confirm':'date','payment-link':'pay','payment-remind':'pay','auto-cancel':'pay','booking-fixed':'fixed'};
function flow(b){
 const s=statusOf(b),pre=before()||b.recurring;
 const keys=pre?['got','date','pay','fixed','done']:['got','date','fixed','done','take'];
 const names={got:'受付',date:'予約日時',pay:'支払い',fixed:'確定・担当',done:'作業完了',take:'受け取り'};
 const now=b.status==='cancelled'?-1:pre?{pick:1,offered:1,unpaid:2,fixed:b.staff?4:3,done:5}[s]:{pick:1,offered:1,fixed:b.staff?3:2,done:b.paid?5:4}[s];
 return keys.map((k,i)=>({k,name:names[k],state:b.status==='cancelled'?(i<=1?'is-done':'is-off'):i<now?'is-done':i===now?'is-now':''}));
}
const stageBar=b=>el('ol',{class:'rough-bk-steps','aria-label':'予約の流れ'},flow(b).map((x,i)=>el('li',{class:x.state},el('span',{text:x.state==='is-done'?'✓':String(i+1)}),x.name)));
// What each stage card shows (案A).
function stageBody(b,k,redraw){
 const s=statusOf(b),d=bookingDateText(baseOf(b)),line=(label,v)=>el('div',{class:'rough-bk-kv'},el('span',{text:label}),el('strong',{},v));
 if(k==='got')return [line('受付日時',fmt(b.got)),line('サービス',clipText(b.service)),line('写真・動画',b.files)];
 if(k==='date'){
  if(s==='pick')return [el('div',{class:'rough-bk-minislots'},b.slots.map((x,i)=>el('div',{class:'rough-bk-minislot'+(x.full?' is-full':'')},
    el('span',{text:'第'+(i+1)+'希望'}),el('strong',{text:when(x.at)}),el('small',{class:x.full||!x.staff.length?'rough-bk-warn':'',text:x.full?'満了':'出勤 '+x.staff.length+'人・予約 '+x.day.length+'件'}),
    button('この日時にする',()=>choose(b,x,redraw),{class:'primary'})))),button('別の日時を提案する',()=>propose(b,redraw),{class:'rough-link-button'})];
  return [line('予約日時',when(b.at)+(s==='offered'?'（提案中）':'')),s==='offered'?line('お返事の期日',d.reply):null];
 }
 if(k==='pay'){
  const acts=[!b.paid&&s==='unpaid'?button('受け取りを記録する',()=>record(b,redraw)):null,b.paid&&(b.refunded||0)<b.price?button('返金する',()=>refund(b,redraw),{class:'rough-bk-refund'}):null];
  return [line('金額',money(b.price)),line('支払い',payTag(b)),s==='unpaid'&&!b.overdue&&!b.failed?line('決済の期日',d.pay):null,b.refunded?line('返金済み',money(b.refunded)):null,...acts];
 }
 if(k==='fixed'){
  if(!b.at||['pick','offered'].includes(s))return [el('p',{class:'rough-bk-later',text:'予約日時が決まると、担当を決められます。'})];
  return [line('担当スタッフ',b.staff||el('span',{class:'rough-bk-warn',text:'未割り当て'})),line('車両',b.car||'未割り当て'),s==='done'?null:button(b.staff?'担当を変える':'担当を決める',()=>assign(b,redraw),{class:b.staff?'rough-link-button':'primary'})];
 }
 if(k==='done')return s==='done'?[line('作業','完了')]:s==='fixed'&&!b.staff?[line('予約日時',when(b.at)),el('p',{class:'rough-bk-later',text:'担当が決まった後に、作業完了にします。'})]:s==='fixed'?[line('予約日時',when(b.at)),button('作業完了にする',()=>finish(b,redraw),{class:'primary'})]:[el('p',{class:'rough-bk-later',text:'確定した後に、作業完了にします。'})];
 if(k==='take')return s==='done'?[line('支払い',payTag(b)),line('金額',money(b.price)),!b.paid?button('受け取りを記録する',()=>record(b,redraw),{class:'primary'}):b.paid&&(b.refunded||0)<b.price?button('返金する',()=>refund(b,redraw),{class:'rough-bk-refund'}):null]:[el('p',{class:'rough-bk-later',text:'作業の後に、その場で受け取ります。'})];
 return [];
}
// Everything that happened to one booking, oldest first, each tagged with its stage.
function timeline(b){
 const keys=flow(b).map(x=>x.k),fit=k=>keys.includes(k)?k:k==='pay'?'take':k==='take'?'pay':'got';
 return [{t:b.got,text:'予約フォームから受付',kind:'',stage:'got'},...(b.events||[]).map(e=>({...e,stage:fit(e.stage||'got')})),
  ...(b.mails||[]).map(m=>({t:m.t,mail:m,stage:fit(MAIL_STAGE[m.type]||'got')}))].sort((x,y)=>x.t-y.t);
}
const toWhom=m=>m.type==='booking-notice'?'御社':'お客様';
const logRow=(b,x)=>el('li',{class:x.mail?'is-mail':x.kind?'is-'+x.kind:''},
 el('span',{class:'rough-bk-time',text:fmt(x.t)}),
 x.mail?el('span',{class:'rough-bk-histtext'},icon('envelope'),' ',mailLabel(x.mail.type)+(mailLabel(x.mail.type).includes('あて')?'':'（'+toWhom(x.mail)+'あて）')):el('span',{class:'rough-bk-histtext',text:x.text}),
 x.mail?button('見る',()=>roughDialog(mailLabel(x.mail.type)+'（受付番号 '+b.no+'）',mailExample(x.mail.type,values(b),baseOf(b)),{width:640}),{class:'rough-link-button'}):null);
// What has just happened and what the booking is waiting for (案A).
function nowLine(b){
 const s=statusOf(b),last=timeline(b).at(-1);
 const happened=last.mail?'「'+mailLabel(last.mail.type).replace(/（.*あて）/,'')+'」を'+toWhom(last.mail)+'に送りました':last.text;
 const waiting=b.status==='cancelled'?'この予約はキャンセルされました':s==='pick'?'御社が予約日時を選ぶのを待っています':s==='offered'?(b.late?'お返事の期日を過ぎています':'お客様のお返事を待っています')
  :s==='unpaid'?(b.overdue||b.failed?'決済の期日を過ぎています':'お客様の決済を待っています'):s==='fixed'?(b.staff?'作業日（'+when(b.at)+'）を待っています':'担当の決定を待っています')
  :b.paid?'すべて完了しました':'お客様からの受け取りを待っています';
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
function history(b){
 return section('経過',el('p',{class:'root-setting-help',text:'受付から今までの動きです。メールは「見る」で文面を確かめられます。'}),
  el('ol',{class:'rough-bk-history'},timeline(b).map(x=>logRow(b,x))));
}
// The booking with its content on the left and its history on the right.
function twoColumns(b,ui){
 const p=parts(b,ui.redraw);
 return el('div',{class:'rough-bk-detail2'},el('h2',{class:'rough-bk-title'},whoLine(b)),p.head,p.cancelled?null:stageBar(b),p.next,
  el('div',{class:'rough-bk-cols'},el('div',{class:'rough-bk-colmain'},...pick(p,['when','staff','pay','docs','customer','request'])),el('div',{class:'rough-bk-colside'},history(b))),p.sample);
}

// ---- the three layouts compared in this rough ----
const PLANS=[['a','案A：一覧から開くと、流れの帯と中身・経過を左右に'],['b','案B：一覧と詳細を左右に'],['c','案C：段階ごとのボード'],['a0','前の案A：段階のカードを横に並べる']];
const PLAN_STORE='sukimakun-preview-bkplan';
const planOf=()=>{try{const p=sessionStorage.getItem(PLAN_STORE);return PLANS.some(([k])=>k===p)?p:'a';}catch{return 'a';}};
const ORDER=['pick','offered','unpaid','fixed','done','cancelled'];
const rank=b=>ORDER.indexOf(b.status==='cancelled'?'cancelled':statusOf(b));
const listStatus=b=>b.status==='cancelled'?el('span',{class:'rough-bk-status is-finished',text:'キャンセル'}):pill(b);
const staffCell=b=>b.at&&!['offered'].includes(statusOf(b))&&b.status!=='cancelled'?clipText(b.staff||'未割り当て',b.staff?'':'rough-bk-warn'):el('span',{class:'rough-bk-none',text:'—'});
const rowAttrs=(b,open,selected)=>({tabindex:0,class:selected?'is-selected':'','data-booking-id':b.no,'aria-label':b.name+'の予約を開く','aria-current':selected?'true':null,onclick:()=>open(b),onkeydown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open(b);}}});
const fullRow=(b,open,selected)=>el('tr',rowAttrs(b,open,selected),
 el('td',{text:b.no}),el('td',{class:b.at?'':'rough-bk-candidates',text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),
 el('td',{class:'customer-name'},el('span',{class:'rough-bk-who'},clipText(b.name),...customerMarks(b))),
 el('td',{},clipText(b.service)),el('td',{},staffCell(b)),el('td',{},payTag(b)),el('td',{},listStatus(b)));
const FULL_HEADS=['受付番号','予約日時','お客様','サービス内容','担当スタッフ','支払い','対応状況'];
const table=(heads,rows,cls='')=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-bk-table '+cls},el('thead',{},el('tr',{},heads.map(text=>el('th',{scope:'col',text})))),el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:'該当する予約はありません。'})))));
const backButton=ui=>button([icon('arrow-left'),' 予約一覧に戻る'],()=>ui.open(null),{class:'rough-link-button rough-bk-back'});

// 案A: the list; a booking opens as its own page laid out like 案B's detail.
// The earlier 案A (stage cards side by side) stays selectable for comparison.
function planA(rows,ui,cards=false){
 const sel=rows.find(b=>b.no===ui.sel);
 if(!sel)return table(FULL_HEADS,rows.map(b=>fullRow(b,x=>ui.open(x.no),false)));
 if(!cards)return el('div',{class:'rough-bk-page rough-bk-widepage'},backButton(ui),twoColumns(sel,ui));
 const p=parts(sel,ui.redraw);
 return el('div',{class:'rough-bk-page rough-bk-flowpage'},backButton(ui),
  el('header',{class:'rough-bk-header'},el('div',{},el('h2',{class:'rough-bk-title'},whoLine(sel)),p.head)),nowLine(sel),p.next,
  stageCards(sel,ui.redraw),
  p.cancelled?null:el('div',{class:'rough-bk-cols rough-bk-cols-even'},p.customer,el('div',{},p.request,p.docs)),p.sample);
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

export function roughBookingsView(query=new URLSearchParams()){
 const only=query.get('no');
 const node=el('section',{class:'bookings-content rough-bookings'}),state={search:'',status:'',staff:'',pay:''};
 const ui={sel:only,tab:'booking',plan:planOf()};
 const search=el('input',{type:'search',placeholder:'顧客名・電話番号・受付番号・IDで検索','aria-label':'顧客名・電話番号・受付番号・IDで検索',autocomplete:'off'});
 const change=(k,v)=>{state[k]=v;render();};search.addEventListener('input',()=>change('search',search.value));
 const staffNames=[...new Set(BOOKINGS.flatMap(b=>b.working||[]))];
 const filters=el('div',{class:'filters',role:'search','aria-label':'予約を絞り込む'},search,
  select('対応状況',[{value:'',label:'すべての対応状況'},...Object.entries(STATUS).map(([value,[label]])=>({value,label})),{value:'cancelled',label:'キャンセル'}],'',v=>change('status',v)),
  select('担当スタッフ',[{value:'',label:'すべての担当スタッフ'},...staffNames.map(x=>({value:x,label:x})),{value:'-',label:'未割り当て'}],'',v=>change('staff',v)),
  select('支払い',[{value:'',label:'すべての支払い'},...['未払い','支払い済み','返金あり','作業の後'].map(x=>({value:x,label:x}))],'',v=>change('pay',v)));
 const body=el('div',{class:'rough-bk-body'}),count=el('div',{class:'count',role:'status'}),links=el('p',{class:'rough-bk-links'});
 const rowsNow=()=>{const q=state.search.trim().toLowerCase();
  return visible().filter(b=>(!only||b.no===only)&&(!state.status||(b.status==='cancelled'?'cancelled':statusOf(b))===state.status)&&(!state.staff||(state.staff==='-'?!b.staff&&b.at:b.staff===state.staff))&&(!state.pay||payOf(b)[0]===state.pay)&&(!q||[b.name,b.phone,b.no,b.id].some(x=>x.toLowerCase().includes(q)))).sort((a,b)=>rank(a)-rank(b)||(a.at&&b.at?a.at.localeCompare(b.at):0));};
 ui.redraw=()=>{keep();render();};
 ui.open=no=>{ui.sel=no;ui.tab='booking';render();if(ui.plan.startsWith('a'))node.scrollIntoView({block:'start'});};
 function render(){
  const rows=rowsNow(),page=ui.plan.startsWith('a')&&rows.some(b=>b.no===ui.sel);
  filters.hidden=page;count.hidden=page;
  links.replaceChildren(el('a',{href:'#/dashboard/?rough=1',text:'ダッシュボードの「対応が必要」（'+needsAction().length+'件）'}),...(only?[el('a',{href:'#/appointments/?rough=1',text:'すべての予約を表示'})]:[]));
  const panes='.rough-bk-pane,.rough-bk-drawer',kept=ui.shown===ui.sel?[...body.querySelectorAll(panes)].map(n=>n.scrollTop):[];
  body.replaceChildren(ui.plan==='b'?planB(rows,ui):ui.plan==='c'?planC(rows,ui):planA(rows,ui,ui.plan==='a0'));
  body.querySelectorAll(panes).forEach((n,i)=>{if(kept[i])n.scrollTop=kept[i];});ui.shown=ui.sel;
  count.textContent=only?'受付番号 '+only+' の1件を表示しています':'全'+rows.length+'件';
 }
 ui.render=render;
 const reset=button('見本を最初に戻す',()=>{BOOKINGS=fresh();try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}render();toast('見本を最初の状態に戻しました');});
 const planSelect=select('見比べる案',PLANS.map(([value,label])=>({value,label})),ui.plan,v=>{ui.plan=v;ui.sel=only;try{sessionStorage.setItem(PLAN_STORE,v);}catch{/* kept until reload */}render();});
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用のラフ：予約一覧'}),planSelect,el('span',{class:'rough-check-button'},mailTestAvailable?select('メールの試験送信',[{value:'off',label:'メールの試験送信：なし'},{value:'on',label:'メールの試験送信：あり'}],mailTestOn()?'on':'off',v=>{setMailTest(v==='on');toast(v==='on'?'見本の操作で出たメールを、試験用の受信アドレスに送ります':'メールの試験送信を止めました');}):null,reset)),
  el('p',{class:'rough-compare-note rough-pre',text:'どの案も、同じ予約・同じ操作を、並べ方だけ変えたものです（他社の予約管理の作りを参考にしました）。上の選択で切り替えます。\n対応が必要なものはダッシュボードの「対応が必要」に、日々の予定はカレンダーに出します。前払い／後払い・定期利用は、左メニューの「業者の設定（確認用）」で切り替えます。見本のため、保存はしません。'+(mailTestAvailable?'\n「メールの試験送信：あり」の間だけ、見本の操作で出たメールが試験用の受信アドレスに届きます（件名に［試験］が付きます）。':'')}),
  links,filters,body,count);
 render();
 const onVendor=()=>render();addEventListener('vendor-settings',onVendor);
 return {node,mount(){},dispose(){removeEventListener('vendor-settings',onVendor);document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

// Dashboard rough: the list of what needs the vendor's action today.
export function roughTodoView(){
 const node=el('section',{class:'dashboard-content rough-todo'}),tbody=el('tbody');
 function paint(){
  const items=needsAction();
  tbody.replaceChildren(...items.map(({b,kind,text})=>el('tr',{},el('td',{},el('span',{class:'rough-todo-kind',text:kind})),el('td',{text:b.no}),el('td',{},clipText(b.name)),el('td',{text:b.at?when(b.at):'候補 '+b.slots.length+'件'}),el('td',{},clipText(text)),
   el('td',{},el('a',{class:'rough-todo-open',href:bookingHref(b.no),text:'予約一覧で開く'})))));
  if(!items.length)tbody.append(el('tr',{},el('td',{colspan:6,class:'empty',text:'対応が必要な予約はありません。'})));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用のラフ：ダッシュボードの「対応が必要」'})),
  el('p',{class:'rough-compare-note rough-pre',text:'御社が対応する必要のある予約だけを、サーバーが自動で並べます。対応が終わると自動で消えます。\nお客様へのお知らせとは別のものです。見本の予約一覧と同じデータを使っています。'}),
  el('article',{class:'dashboard-card rough-todo-card'},el('h3',{},icon('bell'),' 対応が必要'),
   el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-todo-table'},el('thead',{},el('tr',{},['内容','受付番号','お客様','予約日時','詳しく',''].map(text=>el('th',{scope:'col',text})))),tbody))));
 paint();
 const onVendor=()=>paint();addEventListener('vendor-settings',onVendor);
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node,mount(){},dispose(){removeEventListener('vendor-settings',onVendor);}};
}

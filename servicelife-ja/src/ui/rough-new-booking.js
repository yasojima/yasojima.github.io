// 予約を作る (Jobber's New Job: from an empty time on the schedule, the jobs list, the client and 「Create Similar Job」;
// https://help.getjobber.com/en/articles/create-a-one-off-job/ ). One page for every screen, with everything a booking shows that is
// not worked out by the server (12-25 本人): the customer first (someone on 顧客名簿, or a new one by its own window), the place, once or
// 定期, the date and who goes, the lines, the photos, the business's own fields, the note. The parts stand as お客様を追加's do.
// 予約スケジュール opens a small window instead (Jobber's 「New job」 on the calendar): the fields that are always needed, a タスク or a
// 社内の予定 too, and 「詳しく入力」 to go on in the page with what is entered.
// The booking itself is made by scheduleMake (rough-bookings-view.js), so the checks and mails are 予約一覧's.
import {isAnswer,sourceName} from './rough-ads.js';
import {el,button,icon} from './elements.js';
import {roughDialog,formState,field,toast,servicePrices,closedOn,customFields,fieldControl} from './rough-settings-view.js';
import * as bookings from './rough-bookings-view.js';
import {sw,asList} from './rough-switch.js';
import {parseRoute} from '../core/router.js';
import {openBeside} from './rough-beside.js';
import {openForm,formPage,swapTo,undoTo,takeDraft} from './rough-form-page.js';
import {people,findPerson,matchesText} from './rough-customers-data.js';
import {customerForm} from './rough-customer-form.js';
import {fileBox} from './rough-files.js';
import {STAFF,soloStaff} from './rough-staff.js';
import {giveTasks,taskProblems,REPEATS} from './rough-tasks.js';
import {taskCtx,taskWindow} from './rough-chat-taskform.js';
import {dmId} from './rough-chat-store.js';
import {saveEvent} from './rough-events.js';

const CHECK='入力を確認してください。';
const opt=(v,t=v)=>el('option',{value:v},t),two=(...c)=>el('div',{class:'rough-new-two'},...c);
const wide=(name,input,tip='')=>field(name,input,316,null,tip);
const yes=()=>sw(el('select',{'aria-label':'お客様へのお知らせ'},opt('yes','知らせる'),opt('no','知らせない')));
const row=(...c)=>el('div',{class:'root-setting-row'},...c);
const part=(title,...body)=>el('section',{class:'rough-cform-part','aria-label':title},el('h3',{text:title}),el('div',{class:'rough-cform-fields'},...body));
const pairs=xs=>xs.reduce((out,x,i)=>(i%2?out.at(-1).append(x):out.push(row(x)),out),[]);
const ADDRESS={autocomplete:'off',placeholder:'番地・通り, 地区, 州 郵便番号'};
const LOST='*',CANNOT='選んだスタッフは、この日時に割り当てられません。',NO_CAR='選んだ車両は、この時間に他の予約で使います。';
const KINDS=['個人宅','会社','その他の施設'],MAX_PICS=10;

// The place of a booking: one of the customer's addresses, or another written in full.
function placePicker(){
 const place=asList(el('select',{'aria-label':'現場の住所'})),other=el('input',{...ADDRESS,'aria-label':'別の住所'}),node=field('現場の住所',el('div',{class:'rough-new-place'},place,other),600);
 const swap=()=>{other.hidden=place.value!=='*';place.hidden=place.options.length<2;};place.addEventListener('change',()=>{swap();if(!other.hidden)other.focus();});
 return {place,other,node,read:()=>place.value==='*'?other.value.trim():place.value,
  fill(p,now){place.replaceChildren(...(p?.places||[]).map(x=>opt(x.a)),opt('*','別の住所を入れる'));place.value=now&&p?.places.some(x=>x.a===now)?now:place.options[0].value;swap();}};
}
const kindSwitch=()=>sw(el('select',{'aria-label':'現場の区分'},...KINDS.map(k=>opt(k))));
// 住所・サービス内容を編集 of a booking already made (Jobber: the pencil of a request and Change property of a job). save(x): keeps
// {address, kind, service, home}; home: the customer's own address when the old one is still theirs.
export function placeWindow(b,save){
 const p=findPerson(b.id),pick=placePicker(),{place,other,node:fPlace}=pick,kind=kindSwitch(),names=servicePrices().filter(x=>x.active!==false).map(x=>x.name);
 const service=asList(el('select',{'aria-label':'サービス内容'},...(names.includes(b.service)?[]:[opt(b.service)]),...names.map(x=>opt(x))));
 pick.fill(p,b.address);kind.value=KINDS.includes(b.kind)?b.kind:'個人宅';service.value=b.service;
 const read=()=>({address:pick.read(),kind:kind.value,service:service.value});
 return roughDialog('住所・サービス内容を編集',el('div',{class:'rough-form'},fPlace,row(field('現場の区分',kind,292),field('サービス内容',service,292))),{saveLabel:'保存',
  tip:'今の現場は、'+b.address+'です。\n聞き間違いや、頼まれた内容が変わった時に直します。\n\n① 住所を選び直すか、別の住所を入れます。\n② サービス内容を選び直します。\n③ 「保存」を押します。\n\n・住所：予約スケジュールと、担当のスタッフの画面も変わります。\n・サービス内容：明細の品目の名前も変わります。金額と所要時間は変わりません。\n\n途中経過に、前の内容が残ります。\nお客様へのメールは送りません。\n送った書類は、送った時のままです。',async onSave(){
  const x=read();fPlace.setError(x.address?'':'住所を入力してください。');if(!x.address){other.focus();return CHECK;}
  if(x.address===b.address&&x.kind===b.kind&&x.service===b.service){fPlace.setError('変更がありません。');(place.hidden?other:place).focus();return CHECK;}
  // An address the customer has on other bookings stays theirs; one that was only on this booking was a mistake and goes.
  const old=p?.places.find(q=>q.a===b.address);
  return save({...x,home:x.address!==b.address&&!b.home&&(old?.n||0)>1?b.address:b.home});}});
}

const NEW_TIP='今は、まだ名簿にいないお客様です。\n\n① 氏名を入れます。\n② 電話番号かメールの、どちらか1つを入れます。\n③ ほかの欄は、分かる物だけ入れます。\n④ 「追加」を押します。\n\n名簿に1人増え、「新規作成」に、そのお客様が入ります。\n新規作成をやめても、お客様は名簿に残ります。';
// Who it is for: searched among 顧客名簿, shown as one line once chosen. A new one is added in the window of お客様を追加, over this one.
function customerPart(first,me,changed,q0=''){
 let person=first||null;
 const box=el('div',{class:'rough-new-who'}),find=el('input',{type:'search',placeholder:'名前・電話番号・住所で検索','aria-label':'お客様を検索',autocomplete:'off'}),list=el('div',{class:'rough-new-found',role:'listbox','aria-label':'見つかったお客様'});
 const f=field('お客様',box,600);
 const set=p=>{person=p;f.setError('');draw();changed(p);};
 const fresh=q=>{const form=customerForm();if(q&&!/^[\d+ ]+$/.test(q))form.name.value=q;
  const node=roughDialog('新規追加',form.node,{width:820,saveLabel:'追加',quietOnTop:true,tip:NEW_TIP,async onSave(){
   const x=await form.save(me||'会社管理者');if(x.bad)return x.bad;set(findPerson(x.id));toast(x.name+' 様を追加しました（'+x.id+'）');}});
  node.classList.add('rough-cform-window');form.name.focus();};
 const hits=()=>{const q=find.value.trim(),found=q?people().filter(p=>!p.archived&&matchesText(p,q)).slice(0,5):[];
  list.replaceChildren(...found.map(p=>button([el('strong',{class:'rough-clip',text:p.name}),el('span',{class:'rough-clip',text:[p.phone,bookings.makeParts.areaOf(p.home)].filter(Boolean).join('・')})],()=>set(p),{role:'option'})),
   button('＋ 新規追加'+(q&&!found.length?'「'+q+'」':''),()=>fresh(q),{class:'rough-new-add'}));};
 find.addEventListener('input',hits);
 function draw(){
  if(person)return box.replaceChildren(el('div',{class:'rough-new-chosen'},el('strong',{class:'rough-clip',text:person.name+' 様'}),el('span',{class:'rough-clip',text:person.phone||person.mail||''}),button('変更',()=>{set(null);find.focus();},{class:'rough-link-button'})));
  box.replaceChildren(find,list);hits();
 }
 find.value=q0;draw();
 return {node:f,person:()=>person,typed:()=>find.value.trim(),find};
}

const TIP=()=>'電話などで受けた予約を、事業所が作ります。\n\n① お客様を選びます。まだ名簿にいない時は「＋ 新規追加」を押します。\n② 住所・日時・サービス内容を入れます。ほかの欄は、分かる物だけ入れます。\n③ 「作成」を押します。\n\n・日時：その日時で確定する画面に進みます。\n・日付だけ：時刻は後で決めます。\n・後で決める：「日時未確定」の一覧に入ります。'+(bookings.makeParts.recurring()?'\n\n「定期」にすると、2回目からは自動で作られます。\n請求を1か月ごとにする時は、作った後に「金額・請求を変更」で変えます。':'');
const SMALL_TIP='空いた時間に、すぐ予約を入れます。\n\n① お客様を選びます。まだ名簿にいない時は「＋ 新規追加」を押します。\n② サービス内容と日時を選びます。\n③ 「作成」を押します。\n\n住所は、お客様の住所が入ります。\n住所がない時は入れ、2つ以上ある時は選びます。\n明細・写真・メモも入れる時は、「詳しく入力」を押します。入れた内容は、そのまま移ります。\n\nタスクは、担当の人のチャットにも届きます。\n社内の予定は、全員の予約スケジュールに出ます。';

// person: a customer already known; from: a booking to make another like: the page. kinds (予約スケジュール): the small window, beside the
// time pressed (anchor), or under 「新規作成」. at: 'YYYY-MM-DD' or with a time; who: the person or team of the column pressed;
export function newWindow({at='',who='',person=null,from=null,kinds=false,me='',anchor=null,paint=()=>{}}={}){
 if(!kinds){const job=document.querySelector('.rough-bk-jobhead')&&(history.state?.sukimakunBooking||parseRoute(location.hash).query.get('no')),page=document.querySelector('.rough-cs-detail');
  return openForm('booking',{...(from?{like:from.no}:person?{id:person.id}:{})},{label:job?'受付番号 '+job:person&&page?person.name+' 様':''});}
 const kind=sw(el('select',{'aria-label':'種類'},opt('booking','予約'),opt('task','タスク'),opt('event','社内の予定')));
 const slot=el('div'),parts={},day=at.slice(0,10),time=at.slice(11,16);
 const now=()=>(parts[kind.value]||=kind.value==='task'?taskPart({date:day,time,who,me}):kind.value==='event'?eventPart({date:day,time}):bookingPart({at,who,me,small:true}));
 const more=button('詳しく入力',()=>{const d=parts.booking.draft();
  // Closed to its end before the address changes, or leaving would ask about it (the browser tells of a close only later).
  box.dispatchEvent(new Event('close'));openForm('booking',d.id?{id:d.id}:{},{draft:d});});
 const show=()=>{slot.replaceChildren(now().node);more.hidden=kind.value!=='booking';};kind.addEventListener('change',()=>{show();now().focus?.();});
 let box=null;const button0=anchor?null:document.querySelector('.page-header>.add-booking');
 openBeside(anchor||button0,()=>{box=roughDialog('新規作成',el('div',{class:'rough-form rough-new'},kind,slot),{saveLabel:'作成',tip:SMALL_TIP,left:more,
  async onSave(){const got=await now().save();if(typeof got==='string')return got;if(got)queueMicrotask(()=>bookings.scheduleMake?.(got,paint));else paint();}});},x=>{x.classList.add('is-new','is-short');show();},{under:!!button0});
 box.dispatchEvent(new Event('rough-settled'));now().focus?.();
 return box;
}
// The page. id: the customer; like: the booking it is made from.
export function bookingPage(me,query){
 const draft=takeDraft(),like=query.get('like'),from=like?bookings.sampleBookings().find(b=>b.no===like)||null:null,part=bookingPart({me,from,person:findPerson(query.get('id'))||null,draft});
 return formPage({title:from?'同じ内容で新規作成':'新規作成',tip:TIP(),body:part.node,saveLabel:'作成',changed:!!draft?.touched,first:part.person()?null:part.find,async onSave(){
  const got=await part.save();if(typeof got==='string')return got;
  // What it made takes the page's place, under 予約日時を確定 when it has a date. Made undone again (undoToast), there is no booking to stand on.
  let x=null;const from=history.state?.roughFrom||{href:location.hash},paint=()=>{if(x&&!bookings.sampleBookings().some(b=>b.no===x.no)&&location.hash.includes(x.no))undoTo(from);else dispatchEvent(new Event('rough-repaint'));};
  x=bookings.scheduleMake(got,paint);swapTo(bookings.bookingHref(x.no));}});
}

// The fields of a booking; small: only those of the small window (the rest keep their first values). draft: what the small window had.
function bookingPart({at='',who='',me='',person=null,from=null,small=false,draft=null}){
 const today=bookings.NOW,solo=soloStaff(),day=draft?.date??at.slice(0,10),time=draft?.time??at.slice(11,16);
 const M=bookings.makeParts,same=from||null,src=same?findPerson(same.id):person,services=servicePrices().filter(x=>x.active!==false);
 // The place: one of the customer's, or another; what it is, and who is there when it is not the customer.
 const {place,other,node:fPlace,fill}=placePicker(),kindOf=kindSwitch();
 const places=p=>{fill(p,same?.address);if(place.value&&place.value!=='*')fPlace.setError('');if(small)fPlace.hidden=!p||p.places.length===1;
  const k=same?.kind||p?.list?.at(-1)?.kind||(p?.org?'会社':'個人宅');kindOf.value=KINDS.includes(k)?k:'個人宅';};
 let site=null;const siteBox=el('div',{class:'rough-cform-people'});
 const siteOn=v=>{site=v?M.siteFields(v):null;siteBox.replaceChildren(site?el('div',{class:'rough-cform-person rough-new-site'},...site.rows,button('×',()=>siteOn(null),{class:'rough-icon-button','aria-label':'現場の連絡先を外す',title:'現場の連絡先を外す'})):button([icon('plus'),' 連絡先'],()=>{siteOn({});site.name.focus();},{class:'rough-link-button rough-cs-moreadd'}));};
 siteOn(same?.site);
 const cust=customerPart(src,me,p=>{places(p);tellSync();refill();},draft?.q);
 // 1回だけ・定期 (only for a business with 定期利用).
 const often=sw(el('select',{'aria-label':'くり返し'},opt('','1回だけ'),opt('on','定期'))),every=asList(el('select',{'aria-label':'頻度'},opt('7','毎週'),opt('14','2週間ごと'),opt('28','4週間ごと')));
 every.disabled=true;often.addEventListener('change',()=>{every.disabled=!often.value;});
 // The lines are the 明細 of 見積書 and 作業を完了. Changing サービス changes its own line and leaves the others.
 const service=asList(el('select',{'aria-label':'サービス内容'},...(same&&!services.some(x=>x.name===same.service)?[opt(same.service)]:[]),...services.map(x=>opt(x.name)))),len=M.lenSelect(2),lines=el('div');let ed=null,was='';
 const lineOf=()=>M.svcItem({service:service.value,price:Number(services.find(x=>x.name===service.value)?.price)||0});
 const edit=list=>{ed=M.itemsEditor(null,list);lines.replaceChildren(ed.node);was=service.value;};
 if(same||draft)service.value=(same||draft).service;edit(same?structuredClone(M.itemsOf(same)):[lineOf()]);len.value=draft?.len||String(bookings.lengthOf(same||{service:service.value}));
 service.addEventListener('change',()=>{const list=ed.list(),i=Math.max(0,list.findIndex(x=>x.name===was));list[i]=lineOf();edit(list);len.value=String(bookings.lengthOf({service:service.value}));refill();});len.addEventListener('change',()=>refill());
 const when=sw(el('select',{'aria-label':'日時の決め方'},opt('time','日時'),opt('day','日付だけ'),opt('later','後で決める')));
 when.value=draft?.when||(!at?small?'later':'time':time?'time':'day');
 const date=el('input',{type:'date',min:'2026-12-07',value:day}),clock=el('input',{type:'time',step:'300',value:time}),fDate=field('日付',date,292),fTime=field('時刻',clock,292);
 const chosen=()=>when.value==='later'||!date.value?'':when.value==='day'?date.value+'T00:00':clock.value?date.value+'T'+clock.value:'';
 const staff=asList(el('select',{'aria-label':'スタッフ'},opt('','後で割り当てる'))),car=asList(el('select',{'aria-label':'車両'},opt('','なし'),...bookings.CARS.map(c=>opt(c))));
 let wantCar=bookings.CARS.includes(same?.car)?same.car:'';const fCar=field('車両',car,292);car.addEventListener('change',()=>{wantCar=car.value===LOST?wantCar:car.value;fCar.setError(car.value===LOST?NO_CAR:'');});let want=draft?.staff||who||'';
 staff.addEventListener('change',()=>{want=staff.value===LOST?want:staff.value;fStaff.setError(staff.value===LOST?CANNOT:'');});const fStaff=field('スタッフ',staff,292);
 const trial=()=>({no:'',service:service.value,slots:[],extra:[],staff:'',address:'',at:chosen(),status:'pick',mails:[],events:[]});
 // Who can take it: working for the whole of it and on no other booking, as 割り当て offers.
 function refill(){const a=chosen(),list=a?[...M.staffSelect(trial(),a,Number(len.value)).childNodes].slice(1):[];
  // The one chosen cannot come at the new time: they stay chosen, marked, until another or 後で割り当てる is picked (save stops at it).
  const lost=!!a&&!!want&&!list.some(o=>[o,...o.querySelectorAll('option')].some(x=>x.value===want));
  staff.replaceChildren(opt('','後で割り当てる'),...list,...(lost?[opt(LOST,'（不可）'+bookings.whoLabel(want))]:[]));staff.value=lost?LOST:a?want:'';
  // A vehicle another booking uses at that time is not offered, the same way.
  const cars=bookings.CARS.filter(c=>!a||bookings.carFree(trial(),c,a,Number(len.value))),gone=!!wantCar&&!cars.includes(wantCar);
  car.replaceChildren(opt('','なし'),...cars.map(c=>opt(c)),...(gone?[opt(LOST,'（不可）'+wantCar)]:[]));car.value=gone?LOST:wantCar;fCar.setError(gone?NO_CAR:'');
  fStaff.setError(lost?CANNOT:'');staff.disabled=car.disabled=when.value==='later';}
 const sync=()=>{date.disabled=when.value==='later';clock.disabled=when.value!=='time';fDate.setError('');fTime.setError('');refill();tellSync();};
 const pics=el('input',{type:'file',accept:'image/jpeg,image/png,video/mp4,video/quicktime',multiple:true,'aria-label':'写真・動画'}),fPics=field('写真（JPEG・PNG）・動画',fileBox(pics),600);
 const extra=customFields('booking').map(f=>{const c=fieldControl(f,same?.fields?.[f.id]??f.value);return {f,c,node:field(f.name,c.node,292)};});
 const note=el('textarea',{rows:'3'}),tell=yes(),fTell=field('お客様へのお知らせ',tell,292,null,'・知らせる：次の画面で、届くメールを確かめてから送ります。\n・知らせない：メールを送りません。電話などで、もう伝えてある時に使います。\n\nメールアドレスがないお客様には送れません。');
 function tellSync(){const off=when.value==='later'||!!cust.person()&&!cust.person().mail;tell.disabled=off;if(off)tell.value='no';else if(tell.autoOff){tell.value='yes';}tell.autoOff=off;}
 for(const x of [when,date,clock])x.addEventListener('change',sync);
 places(src);sync();
 if(draft?.address&&src){place.value=src.places.some(x=>x.a===draft.address)?draft.address:'*';place.dispatchEvent(new Event('change'));if(place.value==='*')other.value=draft.address;}
 cust.node.classList.toggle('is-named',!small);
 const node=small?el('div',{},cust.node,fPlace,wide('サービス内容',service),wide('日時の決め方',when),two(fDate,fTime),two(wide('所要時間',len),solo?null:fStaff)):el('div',{class:'rough-cform'},
  part('お客様',cust.node),
  part('現場',fPlace,field('現場の区分',kindOf,292),field('現場の連絡先',siteBox,600)),
  part(solo?'日時':'日時と担当',M.recurring()?row(field('くり返し',often,292),field('頻度',every,292)):null,row(field('日時の決め方',when,292),field('所要時間',len,292)),row(fDate,fTime),solo?fCar:row(fStaff,fCar)),
  part('サービス内容と料金',field('サービス内容',service,292),field(M.priceHead(),lines,600)),
  part('写真・動画',fPics),
  extra.length?part('追加の項目',...pairs(extra.map(x=>x.node))):null,
  part('お知らせとメモ',fTell,field('社内メモ',note,600))),start=formState(node);
 return {focus:()=>cust.person()||cust.find.focus(),person:cust.person,find:cust.find,
  draft:()=>({touched:formState(node)!==start,id:cust.person()?.id||'',q:cust.typed(),service:service.value,len:len.value,when:when.value,date:date.value,time:clock.value,staff:staff.value===LOST?want:staff.value||want,address:place.value==='*'?other.value.trim():place.value}),
  node,
  async save(){
   const p=cust.person();let bad=null;const wrong=(f,input,t)=>{f?.setError(t);bad||=input;};
   // Every mistake at once; the cursor goes to the first one.
   cust.node.setError('');if(!p)wrong(cust.node,cust.find,'お客様を選んでください。');
   const address=place.value==='*'?other.value.trim():place.value;fPlace.setError('');if(!address&&!fPlace.hidden)wrong(fPlace,other,'住所を入力してください。');
   const alone=site?.check();if(alone)bad||=alone;
   if(when.value!=='later'){
    const shut=date.value&&closedOn(new Date(date.value+'T12:00')),old=when.value==='time'?chosen()&&+new Date(chosen())<today:date.value&&+new Date(date.value+'T23:59')<today;
    fDate.setError(!date.value?'日付を入力してください。':shut?(shut.endsWith('日')?shut:shut+'の日')+'です。':old?'過ぎた日時です。':'');fTime.setError(when.value==='time'&&!clock.value?'時刻を入力してください。':'');
    if(!date.value||shut||old)bad||=date;if(when.value==='time'&&!clock.value)bad||=clock;
    if(!staff.disabled&&!solo&&staff.value===LOST)wrong(fStaff,staff,CANNOT);if(!small&&!car.disabled&&car.value===LOST)wrong(fCar,car,NO_CAR);}
   // The lines put the cursor on their own mistake.
   if(!small&&ed.check())bad||=lines.contains(document.activeElement)?document.activeElement:lines.querySelector('input');
   fPics.setError('');const files=[...pics.files],media=[];if(files.length>MAX_PICS)wrong(fPics,pics,MAX_PICS+'個までにしてください。');
   for(const x of extra){const e=x.c.check();x.node.setError(e||'');if(e)bad||=x.node.querySelector('input,select');}
   if(bad){bad.focus();bad.closest('[data-field]')?.scrollIntoView({block:'nearest'});return CHECK;}
   for(const x of files){if(x.type.startsWith('video/')){media.push({kind:'video',name:x.name});continue;}
    try{media.push({kind:'photo',name:x.name,src:await M.shrinkPhoto(x)});}catch{fPics.setError('「'+x.name+'」を読み込めません。写真はJPEGかPNGを選んでください。');pics.focus();return CHECK;}}
   const last=p.list?.at(-1),items=ed.list();
   return {id:p.id,name:p.name,phone:p.phone,mail:p.mail,via:last?.via||(isAnswer(p.foundKey)?'':p.foundKey)||'',found:last?.found||(isAnswer(p.foundKey)?sourceName(p.foundKey):''),...(last?{flag:p.flag||'used',markers:structuredClone(last.markers||[])}:{isNew:p.flag==='new',flag:p.flag||'new',markers:p.marks||[]}),
    address,kind:kindOf.value,site:site?site.read():null,every:M.recurring()&&often.value?Number(every.value):0,service:service.value,items,price:M.itemsTotal(items),media,fields:Object.fromEntries(extra.map(x=>[x.f.id,x.c.read()])),
    at:chosen(),len:Number(len.value),staff:solo||staff.disabled?'':staff.value,car:car.disabled||car.value===LOST?'':car.value,note:note.value.trim(),by:me,tell:tell.value==='yes'&&!!p.mail};
  }};
}

// A タスク: the same as one given in 社内チャット (it goes to that person's chat), with its date on the calendar.
function taskPart({date='',time='',who='',me=''}){
 const solo=soloStaff(),text=el('textarea',{rows:'3'}),day=el('input',{type:'date',value:date}),clock=el('input',{type:'time',step:'300',value:time});
 const person=asList(el('select',{'aria-label':'担当'},...STAFF.map(s=>opt(s.name,s.name===me?s.name+'（自分）':s.name))));person.value=STAFF.some(s=>s.name===who)?who:me||STAFF[0].name;
 const ref=asList(el('select',{'aria-label':'予約'},opt('','なし'),...bookings.sampleBookings().filter(b=>!['done','cancelled'].includes(b.status)).map(b=>opt(b.no,b.name+'（'+b.no+'）'))));
 const ft=wide('内容',text),fd=wide('日付',day),fc=wide('時刻',clock);
 return {node:el('div',{},ft,two(fd,fc),solo?null:wide('担当',person),wide('予約',ref)),focus:()=>text.focus(),
  save(){
   const v={text:text.value.trim(),people:[solo?'':person.value],due:day.value,time:clock.value},bad=Object.fromEntries(taskProblems(v,solo).map(([k,t])=>[k,t]));
   if(!v.due)bad.due='日付を入力してください。';ft.setError(bad.text||'');fd.setError(bad.due||'');fc.setError(bad.time||'');if(Object.keys(bad).length)return CHECK;
   const link=ref.value?{type:'booking',id:ref.value}:null;
   giveTasks({...v,ref:link,room:solo?'me':v.people[0]===me?'genba':dmId(me,v.people[0]),by:solo?'':me});toast('作成しました');
  }};
}
// A 社内の予定: for everyone, at a time or for the day, once or repeated.
function eventPart({date='',time='',event=null}){
 const text=el('input',{autocomplete:'off',value:event?.text||''}),day=el('input',{type:'date',value:event?.date||date}),clock=el('input',{type:'time',step:'300',value:event?event.time:time}),len=bookings.makeParts.lenSelect(event?.len||1,'所要時間');
 const repeat=sw(el('select',{'aria-label':'くり返し'},...REPEATS.map(([k,t])=>opt(k,t)))),note=el('textarea',{rows:'2'});repeat.value=event?.repeat||'none';note.value=event?.note||'';
 const ft=wide('内容',text),fd=wide('日付',day);
 return {node:el('div',{},ft,two(fd,wide('時刻',clock)),two(wide('所要時間',len)),wide('くり返し',repeat),wide('メモ',note)),focus:()=>text.focus(),
  save(){ft.setError(text.value.trim()?'':'内容を入力してください。');fd.setError(day.value?'':'日付を入力してください。');if(!text.value.trim()||!day.value)return CHECK;
   const v={text:text.value.trim(),date:day.value,time:clock.value,len:Number(len.value),repeat:repeat.value,note:note.value.trim()};
   saveEvent(event?Object.assign(event,v):v);toast(event?'社内の予定を保存しました':'作成しました');}};
}
// 編集 of one already on the calendar; a タスク in the one window of 社内チャット (rough-chat-taskform.js).
export function editItem(anchor,{task=null,event=null,me='',paint}){
 if(task)return openBeside(anchor,()=>taskWindow(taskCtx(me),{task},()=>paint()));
 const p=eventPart({event});
 return openBeside(anchor,()=>roughDialog('社内の予定を編集',el('div',{class:'rough-form rough-new'},p.node),{saveLabel:'保存',...(event&&event.repeat!=='none'?{tip:'今は、くり返す予定です。\n\n「保存」を押すと、全部の回が変わります。\n終わった回も変わります。'}:{}),onSave(){const bad=p.save();if(bad)return bad;paint();}}),x=>x.classList.add('is-new'));
}

// 予約を作る (Jobber's New Job: from an empty time on the schedule, the jobs list, the client and 「Create Similar Job」;
// https://help.getjobber.com/en/articles/create-a-one-off-job ). One window for every screen: the customer first (someone on 顧客名簿, or
// a new one), the place, the service, the date and who goes. From 予約スケジュール it can also be a タスク or a 社内の予定.
// The booking itself is made by scheduleMake (rough-bookings-view.js), so the checks and mails are 予約一覧's.
import {el,button} from './elements.js';
import {roughDialog,field,toast,servicePrices,closedOn} from './rough-settings-view.js';
import * as bookings from './rough-bookings-view.js';
import {sw,asList} from './rough-switch.js';
import {openBeside} from './rough-beside.js';
import {people,findPerson,matchesText,norm,digits} from './rough-customers-data.js';
import {STAFF,soloStaff,idOf} from './rough-staff.js';
import {media,DIRECT} from './rough-ads.js';
import {giveTasks,saveTask,taskProblems,personName,REPEATS} from './rough-tasks.js';
import {dmId} from './rough-chat-store.js';
import {saveEvent} from './rough-events.js';

const CHECK='入力を確認してください。';
const opt=(v,t=v)=>el('option',{value:v},t),two=(...c)=>el('div',{class:'rough-new-two'},...c);
const wide=(name,input,tip='')=>field(name,input,316,null,tip);
const yes=()=>sw(el('select',{'aria-label':'お客様へのお知らせ'},opt('yes','知らせる'),opt('no','知らせない')));
const MAIL=/^\S+@\S+\.\S+$/;
// The same person, by the rule of 仕様書/共通条件.md: the name and the phone number or the mail.
const sameAs=v=>people().find(p=>norm(p.name)===norm(v.name)&&((digits(v.phone)&&digits(p.phone)===digits(v.phone))||(norm(v.mail)&&norm(p.mail)===norm(v.mail))));
const freeId=()=>{const used=new Set([...bookings.sampleBookings().map(b=>b.id),...people().map(p=>p.id)]);let n=500;while(used.has('C-000'+n))n++;return 'C-000'+n;};

// The fields of a new customer, for 予約を作る and 顧客名簿's お客様を追加.
export function customerFields(){
 const name=el('input',{autocomplete:'off'}),phone=el('input',{type:'tel',autocomplete:'off'}),mail=el('input',{type:'email',autocomplete:'off'}),address=el('input',{autocomplete:'off',placeholder:'番地・通り, 地区, 州 郵便番号'});
 const found=asList(el('select',{'aria-label':'きっかけ'},opt('',DIRECT),...media().map(m=>opt(m.key,m.name))));
 const fn=wide('お名前',name),fp=wide('電話番号',phone),fm=wide('メール',mail),fa=wide('住所',address);
 return {name,node:el('div',{class:'rough-new-person'},fn,two(fp,wide('きっかけ',found)),fm,fa),
  value:()=>({name:name.value.trim(),phone:phone.value.trim(),mail:mail.value.trim(),address:address.value.trim(),via:found.value}),
  check(place=true){const v=this.value();fn.setError(v.name?'':'お名前を入力してください。');fp.setError(v.phone||v.mail?'':'電話番号かメールを入力してください。');fm.setError(!v.mail||MAIL.test(v.mail)?'':'メールの形が違います。');fa.setError(!place||v.address?'':'住所を入力してください。');
   const bad=!v.name?name:!v.phone&&!v.mail?phone:v.mail&&!MAIL.test(v.mail)?mail:place&&!v.address?address:null;bad?.focus();return !bad;}};
}

// Who it is for: searched among 顧客名簿, shown as one line once chosen; or a new customer.
function customerPart(first,changed){
 let person=first||null,fresh=null;
 const box=el('div',{class:'rough-new-who'}),find=el('input',{type:'search',placeholder:'名前・電話番号・住所で検索','aria-label':'お客様を検索',autocomplete:'off'}),list=el('div',{class:'rough-new-found',role:'listbox','aria-label':'見つかったお客様'});
 const f=wide('お客様',box);
 const set=(p,n)=>{person=p;fresh=n;f.setError('');draw();changed(p);};
 const hits=()=>{const q=find.value.trim(),found=q?people().filter(p=>!p.archived&&matchesText(p,q)).slice(0,5):[];
  list.replaceChildren(...found.map(p=>button([el('strong',{class:'rough-clip',text:p.name}),el('span',{class:'rough-clip',text:[p.phone,bookings.makeParts.areaOf(p.home)].filter(Boolean).join('・')})],()=>set(p,null),{role:'option'})),
   button('＋ 新しいお客様'+(q&&!found.length?'「'+q+'」':''),()=>{const n=customerFields();set(null,n);if(q&&!/^[\d+ ]+$/.test(q))n.name.value=q;n.name.focus();},{class:'rough-new-add'}));};
 find.addEventListener('input',hits);
 function draw(){
  if(person)return box.replaceChildren(el('div',{class:'rough-new-chosen'},el('strong',{class:'rough-clip',text:person.name+' 様'}),el('span',{text:person.phone||person.mail||''}),button('変更',()=>set(null,null),{class:'rough-link-button'})));
  if(fresh)return box.replaceChildren(el('div',{class:'rough-new-chosen'},el('strong',{text:'新しいお客様'}),button('名簿から選ぶ',()=>set(null,null),{class:'rough-link-button'})),fresh.node);
  box.replaceChildren(find,list);hits();
 }
 draw();
 return {node:f,person:()=>person,fresh:()=>fresh,focus:()=>find.focus()};
}

// at: 'YYYY-MM-DD' or with a time; who: the person or team of the column pressed; person: a customer already known; from: a booking
// to make another like; kinds: the first choice of 予約・タスク・予定 (予約スケジュール); anchor: what was pressed.
export function newWindow({at='',who='',person=null,from=null,kinds=false,me='',role='company_admin',anchor=null,paint=()=>{}}={}){
 const today=bookings.NOW,day=at.slice(0,10),time=at.slice(11,16),solo=soloStaff();
 const kind=sw(el('select',{'aria-label':'作るもの'},opt('booking','予約'),opt('task','タスク'),opt('event','社内の予定')));
 const slot=el('div'),parts={};
 const part=()=>(parts[kind.value]||=kind.value==='task'?taskPart({date:day,time,who,me}):kind.value==='event'?eventPart({date:day,time}):bookingPart());
 const show=()=>slot.replaceChildren(part().node);
 kind.addEventListener('change',show);

 function bookingPart(){
  const same=from||null,src=same?findPerson(same.id):person,services=servicePrices().filter(x=>x.active!==false);
  const place=asList(el('select',{'aria-label':'現場の住所'})),other=el('input',{autocomplete:'off',placeholder:'番地・通り, 地区, 州 郵便番号','aria-label':'別の住所'});
  const fPlace=wide('現場の住所',el('div',{class:'rough-new-place'},place,other));
  const places=p=>{place.replaceChildren(...(p?.places||[]).map(x=>opt(x.a)),opt('*','別の住所を入れる'));place.value=same&&p?.places.some(x=>x.a===same.address)?same.address:place.options[0].value;swap();};
  const swap=()=>{other.hidden=place.value!=='*';};place.addEventListener('change',()=>{swap();if(!other.hidden)other.focus();});
  const cust=customerPart(src,p=>{places(p);fPlace.hidden=!p;tellSync();refill();});
  const service=asList(el('select',{'aria-label':'サービス'},...(same&&!services.some(x=>x.name===same.service)?[opt(same.service)]:[]),...services.map(x=>opt(x.name)))),price=el('input',{type:'number',min:'0',step:'0.01',inputmode:'decimal'});
  const len=bookings.makeParts.lenSelect(2),fPrice=wide('金額（'+(bookings.money(0).replace(/[\d.,\s]/g,'')||'$')+'）',price),fService=wide('サービス',service);
  const priceOf=()=>{price.value=String(services.find(x=>x.name===service.value)?.price??'');len.value=String(bookings.lengthOf({service:service.value}));};
  if(same)service.value=same.service;priceOf();if(same){price.value=String(same.price);len.value=String(bookings.lengthOf(same));}
  service.addEventListener('change',()=>{priceOf();refill();});len.addEventListener('change',()=>refill());
  const when=sw(el('select',{'aria-label':'日時の決め方'},opt('time','日時'),opt('day','日だけ'),opt('later','後で決める')));
  when.value=!at?same||!kinds?'time':'later':time?'time':'day';
  const date=el('input',{type:'date',min:'2026-12-07',value:day}),clock=el('input',{type:'time',step:'300',value:time}),fDate=wide('日付',date),fTime=wide('時刻',clock);
  const chosen=()=>when.value==='later'||!date.value?'':when.value==='day'?date.value+'T00:00':clock.value?date.value+'T'+clock.value:'';
  const staff=asList(el('select',{'aria-label':'スタッフ'},opt('','後で割り当てる'))),car=asList(el('select',{'aria-label':'車両'},opt('','なし'),...bookings.CARS.map(c=>opt(c))));
  if(same?.car)car.value=same.car;let want=who||'';
  staff.addEventListener('change',()=>{want=staff.value;});
  const draft=()=>({no:'',service:service.value,slots:[],extra:[],staff:'',address:'',at:chosen(),status:'pick',mails:[],events:[]});
  // Who can take it: working for the whole of it and on no other booking, as 割り当て offers.
  function refill(){const a=chosen(),list=a?[...bookings.makeParts.staffSelect(draft(),a,Number(len.value)).childNodes].slice(1):[];
   staff.replaceChildren(opt('','後で割り当てる'),...list);staff.value=[...staff.options].some(o=>o.value===want)?want:'';staff.disabled=car.disabled=when.value==='later';}
  const sync=()=>{date.disabled=when.value==='later';clock.disabled=when.value!=='time';fDate.setError('');fTime.setError('');refill();tellSync();};
  const note=el('textarea',{rows:'2'}),tell=yes(),fTell=wide('お客様へのお知らせ',tell,'・知らせる：次の画面で、届くメールを確かめてから送ります。\n・知らせない：メールを送りません。電話などで、もう伝えてある時に使います。\n\nメールアドレスがないお客様には送れません。');
  const mailOf=()=>cust.person()?.mail||cust.fresh()?.value().mail||'';
  function tellSync(){const off=when.value==='later'||!!cust.person()&&!cust.person().mail;tell.disabled=off;if(off)tell.value='no';else if(tell.autoOff){tell.value='yes';}tell.autoOff=off;}
  for(const x of [when,date,clock])x.addEventListener('change',sync);
  places(src);fPlace.hidden=!src;sync();
  return {cust,node:el('div',{},cust.node,fPlace,fService,two(fPrice,wide('所要時間',len)),wide('日時の決め方',when),two(fDate,fTime),solo?wide('車両',car):two(wide('スタッフ',staff),wide('車両',car)),fTell,wide('社内メモ',note)),
   save(){
    const p=cust.person(),n=cust.fresh();cust.node.setError(p||n?'':'お客様を選んでください。');if(!p&&!n){cust.focus();return CHECK;}
    if(n&&!n.check())return CHECK;
    const address=p?(place.value==='*'?other.value.trim():place.value):n.value().address;fPlace.setError(address?'':'住所を入力してください。');if(!address){other.focus();return CHECK;}
    const sum=Number(price.value);fPrice.setError(price.value!==''&&sum>=0?'':'金額を入力してください。');if(price.value===''||sum<0){price.focus();return CHECK;}
    if(when.value!=='later'){
     const shut=date.value&&closedOn(new Date(date.value+'T12:00')),old=when.value==='time'?chosen()&&+new Date(chosen())<today:date.value&&+new Date(date.value+'T23:59')<today;
     fDate.setError(!date.value?'日付を入力してください。':shut?shut+'の日です。':old?'過ぎた日時です。':'');fTime.setError(when.value==='time'&&!clock.value?'時刻を入力してください。':'');
     if(!date.value||shut||old){date.focus();return CHECK;}if(when.value==='time'&&!clock.value){clock.focus();return CHECK;}}
    const v=n?.value(),known=p||sameAs(v),last=known?.list?.at(-1);
    if(n&&known)toast(known.name+' 様は、顧客名簿にいるお客様です（'+known.id+'）。同じお客様として作ります');
    const base=known?{id:known.id,name:known.name,phone:known.phone,mail:known.mail,flag:known.flag||'used',via:last?.via||'',kind:last?.kind,markers:structuredClone(last?.markers||[])}:{...v,id:freeId(),isNew:true,flag:'new'};
    queueMicrotask(()=>bookings.scheduleMake?.({...base,address,service:service.value,price:sum,at:chosen(),len:Number(len.value),staff:solo?'':staff.value,car:car.value,note:note.value.trim(),by:me,tell:tell.value==='yes'&&!!mailOf()},paint));
   }};
 }
 const body=el('div',{class:'rough-form rough-new'},kinds?kind:null,slot),start=()=>roughDialog(kinds?'新しく作る':from?'同じ内容で作る':'予約を作る',body,{width:348,saveLabel:'作る',
  tip:'電話などで受けた予約を、事業所が作ります。\n\n・日時：その日時で確定する画面に進みます。\n・日だけ：時刻は後で決めます。\n・後で決める：「日時を決める」の一覧に入ります。\n\n名前と、電話番号かメールが同じお客様は、自動で同じお客様になります。'+(kinds?'\n\nタスクは、担当の人のチャットにも届きます。\n社内の予定は、全員のカレンダーに出ます。':''),
  async onSave(){const bad=part().save();if(bad)return bad;if(kind.value!=='booking')paint();}});
 show();
 const out=openBeside(anchor||document.querySelector('.page-header .add-booking')||document.body,start,x=>x.classList.add('is-new'));
 if(!person&&!from)setTimeout(()=>part().cust?.focus(),0);
 return out;
}

// A タスク: the same as one given in 社内チャット (it goes to that person's chat), with its date on the calendar.
function taskPart({date='',time='',who='',me='',task=null}){
 const solo=soloStaff(),text=el('textarea',{rows:'3'}),day=el('input',{type:'date',value:task?task.due:date}),clock=el('input',{type:'time',step:'300',value:task?task.time||'':time});
 const person=asList(el('select',{'aria-label':'担当'},...STAFF.map(s=>opt(s.name,s.name===me?s.name+'（自分）':s.name))));person.value=task?personName(task.who):STAFF.some(s=>s.name===who)?who:me||STAFF[0].name;
 const ref=asList(el('select',{'aria-label':'予約'},opt('','なし'),...bookings.sampleBookings().filter(b=>!['done','cancelled'].includes(b.status)).map(b=>opt(b.no,b.name+'（'+b.no+'）'))));
 if(task?.ref?.type==='booking'){if(![...ref.options].some(o=>o.value===task.ref.id))ref.append(opt(task.ref.id));ref.value=task.ref.id;}
 text.value=task?.text||'';
 const ft=wide('内容',text),fd=wide('日付',day),fc=wide('時刻',clock);
 return {node:el('div',{},ft,two(fd,fc),solo?null:wide('担当',person),wide('予約',ref)),focus:()=>text.focus(),
  save(){
   const v={text:text.value.trim(),people:[solo?'':person.value],due:day.value,time:clock.value},bad=Object.fromEntries(taskProblems(v,solo).map(([k,t])=>[k,t]));
   if(!v.due)bad.due='日付を入力してください。';ft.setError(bad.text||'');fd.setError(bad.due||'');fc.setError(bad.time||'');if(Object.keys(bad).length)return CHECK;
   const link=ref.value?{type:'booking',id:ref.value}:null;
   if(task){Object.assign(task,{text:v.text,due:v.due,time:v.time,who:solo?'':idOf(v.people[0])});if(link)task.ref=link;else if(task.ref?.type==='booking')delete task.ref;saveTask(task);toast('タスクを保存しました');return;}
   giveTasks({...v,ref:link,room:solo?'me':v.people[0]===me?'genba':dmId(me,v.people[0]),by:solo?'':me});toast('タスクを作りました');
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
   saveEvent(event?Object.assign(event,v):v);toast(event?'社内の予定を保存しました':'社内の予定を作りました');}};
}
// 編集 of one already on the calendar.
export function editItem(anchor,{task=null,event=null,me='',paint}){
 const p=task?taskPart({task,me}):eventPart({event});
 return openBeside(anchor,()=>roughDialog(task?'タスクを編集':'社内の予定を編集',el('div',{class:'rough-form rough-new'},p.node),{saveLabel:'保存',...(event&&event.repeat!=='none'?{tip:'くり返す予定は、全部の回が変わります。'}:{}),onSave(){const bad=p.save();if(bad)return bad;paint();}}),x=>x.classList.add('is-new'));
}

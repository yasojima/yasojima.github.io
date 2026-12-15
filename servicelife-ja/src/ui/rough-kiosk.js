import {el,button,tileIcon} from './elements.js';
import {infoTip,companySnapshot,roughDialog} from './rough-settings-view.js';
import {STAFF,nameOf,punchOf,punch,startTimer,stopTimer,runOf,ymd,keepShifts,staffAvatar,UNPAID_KIND,idOf} from './rough-staff.js';
import {nowHM,todayOf} from './rough-timers.js';
import {roughOn} from './rough-mode.js';

// 打刻くん (2026-12-15 本人): the punch clock, apart (分離) from スキマくん: its own address and its own login, in place of ジョブカン's
// 入室・退室 and IC cards. Only the data is shared: the punches go into 勤怠管理's records (in production through the server; in
// the sample through the joint in dakoku-app.js). This file keeps what both sides use: the name, the staff PINs, the punch
// screen, and the photos shown in 勤怠管理.
// The name is for now (it is checked as a trade mark before going to another country), so every word on screen reads DAKOKU.
// 打刻くん is written in Roman letters wherever a screen names it, like the SUKIMAKUN logo (2026-12-15 本人「DAKOKUKUN な」「ローマ字表記のやつ」).
export const DAKOKU='DAKOKUKUN';
export const PIN_LEN=4;
// The camera frame on the punch screen: about 14% of the screen's width, as on the big vendors' kiosks (Homebase 15%, Deputy 12%).
const PHOTO_W=180;
export const KIOSK_WORD={in:'出勤',away:'中抜け',back:'戻る',out:'退勤'};
const DONE={in:'出勤しました',away:'中抜けしました',back:'戻りました',out:'退勤しました'};
const WAIT=30,SHOW=5;
const WEEK='日月火水木金土';
const ZONES={'Australia/Sydney':'シドニー','Australia/Melbourne':'メルボルン','Australia/Brisbane':'ブリスベン','Australia/Adelaide':'アデレード','Australia/Perth':'パース','Australia/Hobart':'ホバート','Australia/Darwin':'ダーウィン','Pacific/Auckland':'オークランド','Asia/Tokyo':'東京'};
const pad=n=>String(n).padStart(2,'0');
const dayBefore=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-1);return ymd(d);};
const plus24=t=>pad(+t.slice(0,2)+24)+t.slice(2);
const time=s=>s.replace(/^0/,'');
const dayText=day=>{const d=new Date(day+'T12:00');return (d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）';};

// The PINs: 打刻くん's own, one per person of スキマくん's staff (by their ID), 4 digits, none the same, none like 1111 or 1234
// (Clockify and Connecteam make them for each person: https://clockify.me/help/extra-features/pin ,
// https://help.connecteam.com/en/articles/8333065 ). Kept in this browser in the sample (shared by the two tabs).
const PINS='sukimakun-preview-dakoku-pins-1';
const pins=(()=>{try{return JSON.parse(localStorage.getItem(PINS))||{};}catch{return {};}})();
const keepPins=()=>{if(roughOn())try{localStorage.setItem(PINS,JSON.stringify(pins));}catch{/* kept until reload */}};
addEventListener('storage',e=>{if(e.key!==PINS)return;try{const v=JSON.parse(e.newValue)||{};for(const k of Object.keys(pins))delete pins[k];Object.assign(pins,v);}catch{/* keep ours */}});
addEventListener('rough-sample-reset',()=>{for(const k of Object.keys(pins))delete pins[k];try{localStorage.removeItem(PINS);}catch{/* nothing kept */}});
const weak=s=>/^(\d)\1{3}$/.test(s)||'0123456789'.includes(s)||'9876543210'.includes(s);
function makePin(used,seed){let n=seed;for(let i=0;i<10000;i++,n+=7919){const s=String(1000+n%9000);if(!used.has(s)&&!weak(s))return s;}return '';}
const ensurePins=()=>{let added=false;STAFF.forEach((p,i)=>{if(!pins[p.id]){pins[p.id]=makePin(new Set(Object.values(pins)),(i+1)*2749);added=true;}});if(added)keepPins();};
export const pinOf=who=>{ensurePins();return pins[idOf(who)]||'';};
export function renewPin(who){ensurePins();const id=idOf(who),used=new Set(Object.entries(pins).filter(([k])=>k!==id).map(([,v])=>v));pins[id]=makePin(used,Math.floor(Math.random()*9000));keepPins();return pins[id];}
const whoByPin=pin=>{ensurePins();return STAFF.find(p=>pins[p.id]===pin)||null;};
// The photo consent: asked once, the first time a person types their PIN, before any photo (Clockify: "Kiosk users must give
// explicit permission to have their photo taken before their first capture", https://clockify.me/help/time-tracking/kiosk ).
// Kept with the day and time. Without it the punch is still kept, with no photo (time clocks let staff who decline clock in
// without it; a punch is never stopped by the camera, 2026-12-15 本人). No face check: one photo is taken, a face or not.
// 打刻くん's settings show it and can ask again (the person changed their mind).
const CONSENTS='sukimakun-preview-dakoku-consent-1';
const consents=(()=>{try{return JSON.parse(localStorage.getItem(CONSENTS))||{};}catch{return {};}})();
const keepConsents=()=>{if(roughOn())try{localStorage.setItem(CONSENTS,JSON.stringify(consents));}catch{/* kept until reload */}};
addEventListener('storage',e=>{if(e.key!==CONSENTS)return;try{const v=JSON.parse(e.newValue)||{};for(const k of Object.keys(consents))delete consents[k];Object.assign(consents,v);}catch{/* keep ours */}});
addEventListener('rough-sample-reset',()=>{for(const k of Object.keys(consents))delete consents[k];try{localStorage.removeItem(CONSENTS);}catch{/* nothing kept */}});
export const consentOf=who=>consents[idOf(who)]||null;
export function setConsent(who,ok){consents[idOf(who)]={ok,day:todayOf(),at:nowHM()};keepConsents();}
export function askConsentAgain(who){delete consents[idOf(who)];keepConsents();}
export const consentText=c=>!c?'まだ聞いていません':(c.ok?'同意':'同意しない')+'（'+(()=>{const d=new Date(c.day+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();})()+' '+time(c.at)+'）';
const CONSENT_LINES=['打刻する時に、この端末のカメラで、顔の写真を1枚撮ります。','写真は勤怠の記録と一緒に残り、本人と、会社の管理者権限以上の人だけが見ます。','同意しなくても、打刻はできます（写真は撮りません）。'];

// The photo of a punch: in the sample a frame with the person's mark (no camera, no image from outside).
export function samplePhoto(who,width=160){
 return el('div',{class:'rough-kiosk-photo',style:'width:'+width+'px;height:'+Math.round(width*3/4)+'px',role:'img','aria-label':nameOf(who)+'の写真（見本）'},
  staffAvatar(nameOf(who),Math.round(width*.4)),el('span',{class:'rough-kiosk-photomark',text:'見本'}));
}
// The photos of a day's punches on 打刻くん, from 勤怠管理 (Homebase: the camera icon on the time card,
// https://support.joinhomebase.com/hc/en-us/articles/235224507 ).
export const hasPhotos=p=>!!p?.kiosk?.some(k=>k.photo);
export function photosDialog(who,date,p){
 const list=(p?.kiosk||[]).filter(k=>k.photo);
 roughDialog('打刻の写真',el('div',{class:'rough-kiosk-shots'},list.map(k=>el('figure',{},samplePhoto(who,200),
  el('figcaption',{},el('strong',{text:KIOSK_WORD[k.a]+'　'+time(k.at)}),el('span',{text:DAKOKU}))))),
 {width:list.length>1?520:300,tip:nameOf(who)+'さんの '+dayText(date)+' の勤務で、'+DAKOKU+'が打刻の時に撮った写真です。\n本人が打刻したかを確かめる時に見ます。\n\n見本では、カメラの代わりに印を出しています。'});
}
export const photoButton=(who,date,p,size=22)=>hasPhotos(p)?button(tileIcon('photo',size),e=>{e.stopPropagation();photosDialog(who,date,p);},
 {class:'rough-icon-button rough-kiosk-photobtn','aria-label':'打刻の写真を見る',title:'打刻の写真を見る'}):null;

export const PUNCH_TIP='スタッフが共有する場所に置いた、カメラ付きのタブレットかパソコンで打刻する画面です。\n\n1. 自分の暗証番号（4桁）を押します。\n2. 自分の名前と今の状態が出ます。\n3. 「出勤」「中抜け」「戻る」「退勤」のうち、今押せるものだけが出るので、押します。\n\n押した瞬間に、カメラで顔の写真を1枚撮ります（顔が写っているかは確かめません）。\n初めて番号を押した人には、先に写真の同意を聞きます。同意しない人も打刻はでき、写真は撮りません。\n打刻と写真は、スキマくんの勤怠管理の記録に入ります。\n\n・夜勤：日付をまたいでも、働き始めた日の勤務になります（前の日の勤務が続いている人は、退勤がその日に入ります）。\n・中抜け：時間の種類の「休憩」（払わない時間）として残ります。退勤の前に「戻る」を押します。\n・30秒、何も押さなければ、最初の画面に戻ります。\n\n設定やログアウトに戻る時は、左下の「管理者の画面へ」を押し、管理者のパスワードを入れます。';

// The punch screen of 打刻くん (the whole page). Copied from the big kiosks: the PIN first, with no list of names (Homebase's Time
// Clock, Connecteam's Kiosk App: https://support.joinhomebase.com/hc/en-us/articles/235228307 ,
// https://help.connecteam.com/en/articles/6135619-the-kiosk-app ), then only what fits now (Homebase: a break is ended before
// clocking out, https://support.joinhomebase.com/hc/en-us/articles/360030663812 ), a photo at every punch (Homebase, Clockify
// https://clockify.me/help/workspaces/kiosk ). A night stays on the day it began (2026-12-13 本人, ジョブカン's 前日モード).
// The sample uses no camera (no getUserMedia: the communication guard and CSP stay as they are).
// The day a punch goes to: today, or the day before while its work (a night) is still open and today has none.
// One place for 打刻くん and 勤怠管理's 今日の打刻 (a 管理者 pressing for someone).
export function punchDay(name){const n={hm:nowHM(),day:todayOf()},y=dayBefore(n.day),py=punchOf(name,y);
 if(py&&!py.to&&!punchOf(name,n.day))return {day:y,at:plus24(n.hm),night:true};return {day:n.day,at:n.hm,night:false};}
// Where the person is now, and the punches that fit (Homebase: a break is ended before clocking out).
export function punchState(name){const {day,night}=punchDay(name),p=punchOf(name,day),run=runOf(name,day);
 if(!p)return {state:'none',text:'まだ出勤していません',acts:['in']};
 if(p.to)return {state:'done',text:'今日の勤務は終わっています（'+time(p.from)+'〜'+time(p.to)+'）',acts:[],from:p.from,to:p.to};
 if(run?.kind===UNPAID_KIND)return {state:'away',text:'中抜け中（'+time(run.from)+'から）',acts:['back'],from:run.from};
 return {state:'work',text:(night?dayText(day)+'の夜勤中':'勤務中')+'（'+time(p.from)+'から）',acts:['away','out'],from:p.from,night};}
// A punch now: the same record as the rest of 勤怠管理 (punch・休憩のタイマー). kiosk: pressed on 打刻くん (photo: one was taken);
// by: pressed for the person on 勤怠管理's 今日の打刻 (who pressed it, kept on the record).
export function punchNow(name,k,{kiosk=false,photo=false,by=''}={}){
 const {day,at,night}=punchDay(name);
 if(k==='in'||k==='out')punch(name,day,at);
 else if(k==='away')startTimer(name,day,UNPAID_KIND,null,at);
 else stopTimer(name,day,at);
 if(kiosk){const q=punchOf(name,day);q.kiosk=[...(q.kiosk||[]),{a:k,at,photo,...(night?{night:true}:{})}];}
 if(by){const q=punchOf(name,day);q.proxy=[...(q.proxy||[]),{a:k,at,by}];}
 keepShifts();return {day,at,night};
}
export const PUNCH_DONE=DONE;
// toAdmin: what 「管理者の画面へ」 does (it asks for the admin's password first).
export function punchScreen({toAdmin}){
 const company=companySnapshot(),zone=company.timezone||'Australia/Sydney';
 let step='pin',pin='',who=null,left=0,result=null,error='';
 const clock=el('div',{class:'rough-kiosk-time','aria-live':'off'}),date=el('div',{class:'rough-kiosk-date'});
 const pane=el('section',{class:'rough-kiosk-pad','aria-live':'polite'});
 // The review-only part (見本): types a person's PIN (the page has no left menu, so it sits in the corner of the head, marked).
 const pick=el('select',{'aria-label':'暗証番号を入れるスタッフ（見本）'},STAFF.map(p=>el('option',{value:p.name},p.name)));
 const review=el('div',{class:'rough-kiosk-review','aria-label':DAKOKU+'の見本（確認用）'},el('span',{class:'rough-kiosk-reviewtag',text:'見本（確認用）'}),pick,
  button('暗証番号を入れる',()=>{step='pin';pin='';error='';[...pinOf(pick.value)].forEach(d=>press(d));},{class:'rough-side'}));
 const node=el('div',{class:'rough-kiosk','aria-label':DAKOKU+'の打刻の画面'},
  el('header',{class:'rough-kiosk-top'},el('strong',{class:'rough-kiosk-brand',text:DAKOKU}),el('span',{class:'rough-kiosk-company',text:company.name||''}),infoTip(PUNCH_TIP,DAKOKU+'の説明'),review),
  el('div',{class:'rough-kiosk-main'},el('section',{class:'rough-kiosk-clockbox'},clock,date,el('div',{class:'rough-kiosk-zone',text:(ZONES[zone]||zone)+'の時間'})),pane),
  el('footer',{class:'rough-kiosk-foot'},button('管理者の画面へ',()=>toAdmin(),{class:'rough-side rough-kiosk-admin'}),
   el('span',{class:'rough-kiosk-hint',text:'写真に同意した人は、打刻すると、この端末のカメラで顔の写真を1枚撮ります。写真は勤怠管理の記録に残ります。'})));
 // The page's clock is the sample's (the same the punches read), its seconds the computer's; in production, the time zone's.
 const now=()=>({hm:nowHM(),s:pad(new Date().getSeconds()),day:todayOf()});
 const drawClock=()=>{const n=now(),d=new Date(n.day+'T12:00');clock.replaceChildren(time(n.hm),el('span',{class:'rough-kiosk-sec',text:':'+n.s}));
  date.textContent=d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
 // 緑: the punch that moves the day on (出勤・戻る・退勤); 灰色: 中抜け, a way off it; 白: やめる.
 const actButton=k=>button(KIOSK_WORD[k],()=>record(k),{class:'rough-kiosk-act is-'+k+(k==='away'?' is-side':' primary')});
 function draw(){
  if(step==='pin'){
   const dots=el('div',{class:'rough-kiosk-dots','aria-label':pin.length+'桁入力済み'},[...Array(PIN_LEN)].map((_,i)=>el('span',{class:i<pin.length?'is-on':''})));
   const key=(label,run,cls='',aria)=>button(label,run,{class:'rough-kiosk-key'+cls,...(aria?{'aria-label':aria}:{})});
   pane.replaceChildren(el('h2',{class:'rough-kiosk-ask',text:'暗証番号を押してください'}),dots,el('p',{class:'rough-kiosk-error',role:'alert',text:error}),
    el('div',{class:'rough-kiosk-keys'},...'123456789'.split('').map(d=>key(d,()=>press(d))),key('消す',()=>{pin='';error='';draw();},' is-word'),key('0',()=>press('0')),key('⌫',()=>{pin=pin.slice(0,-1);error='';draw();},' is-word','1文字消す')));
   return;}
  if(step==='consent'){
   pane.replaceChildren(el('h2',{class:'rough-kiosk-name',text:who.name+' さん'}),el('p',{class:'rough-kiosk-consenthead',text:'打刻の写真について'}),
    el('div',{class:'rough-kiosk-consent'},CONSENT_LINES.map(t=>el('p',{text:t}))),
    el('div',{class:'rough-kiosk-acts'},button('同意しない',()=>agree(false),{class:'rough-kiosk-act is-side'}),button('同意する',()=>agree(true),{class:'rough-kiosk-act primary'})),
    el('div',{class:'rough-kiosk-foot2'},button('やめる',()=>idle(),{class:'rough-kiosk-cancel'}),el('span',{class:'rough-kiosk-left',text:'あと '+left+' 秒で最初の画面に戻ります'})));
   return;}
  if(step==='who'){const st=punchState(who.name),ok=consentOf(who.name)?.ok;
   pane.replaceChildren(ok?el('div',{class:'rough-kiosk-cam'},samplePhoto(who.name,PHOTO_W),el('span',{class:'rough-kiosk-camlabel',text:'カメラ'})):el('p',{class:'rough-kiosk-nophoto',text:'写真は撮りません（同意していません）'}),
    el('h2',{class:'rough-kiosk-name',text:who.name+' さん'}),el('p',{class:'rough-kiosk-state',text:st.text}),
    el('div',{class:'rough-kiosk-acts'},...st.acts.map(actButton)),
    el('div',{class:'rough-kiosk-foot2'},button('やめる',()=>idle(),{class:'rough-kiosk-cancel'}),el('span',{class:'rough-kiosk-left',text:'あと '+left+' 秒で最初の画面に戻ります'})));
   return;}
  pane.replaceChildren(...(result.photo?[el('div',{class:'rough-kiosk-cam is-shot'},samplePhoto(result.who,PHOTO_W),el('span',{class:'rough-kiosk-camlabel',text:'撮った写真'}))]:[]),
   el('p',{class:'rough-kiosk-done',text:result.text}),el('p',{class:'rough-kiosk-doneat',text:result.at}),
   el('p',{class:'rough-kiosk-note',text:result.photo?'写真と一緒に、勤怠管理に残りました。':'勤怠管理に残りました（写真なし）。'}));
 }
 function press(d){
  if(step!=='pin'||pin.length>=PIN_LEN)return;pin+=d;error='';
  if(pin.length<PIN_LEN)return draw();
  const p=whoByPin(pin);pin='';
  if(!p){error='暗証番号が違います。もう一度押してください。';return draw();}
  who=p;step=consentOf(p.name)?'who':'consent';left=WAIT;draw();
 }
 // The punch, with the photo taken as it is pressed; the same record as 勤怠管理's (punch・休憩のタイマー), marked as 打刻くん's.
 function record(k){
  const name=who.name,photo=!!consentOf(name)?.ok,{day,at,night}=punchNow(name,k,{kiosk:true,photo});
  result={who:name,photo,text:DONE[k],at:(night?'夜勤・':'')+dayText(day)+'の勤務　'+time(at)};step='done';left=SHOW;draw();
 }
 function agree(ok){setConsent(who.name,ok);step='who';left=WAIT;draw();}
 function idle(){step='pin';pin='';who=null;result=null;error='';draw();}
 const tick=()=>{drawClock();if(step!=='pin'&&--left<=0)return idle();if(step==='who'||step==='consent')pane.querySelector('.rough-kiosk-left')?.replaceChildren('あと '+left+' 秒で最初の画面に戻ります');};
 const keys=e=>{if(step!=='pin'||document.querySelector('dialog[open]')||e.target.closest?.('.rough-kiosk-review'))return;if(/^\d$/.test(e.key)){e.preventDefault();press(e.key);}else if(e.key==='Backspace'){e.preventDefault();pin=pin.slice(0,-1);error='';draw();}};
 drawClock();idle();
 const timer=setInterval(tick,1000);addEventListener('keydown',keys);
 return {node,dispose(){clearInterval(timer);removeEventListener('keydown',keys);}};
}

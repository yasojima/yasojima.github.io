import {el,button} from './elements.js';
import {qrSvg} from './qr-code.js';
import {confirmPopup,infoTip,companySnapshot} from './rough-settings-view.js';
import {people,nameOf,punchOf,punch,startTimer,stopTimer,runOf,ymd,keepShifts,staffAvatar,UNPAID_KIND} from './rough-staff.js';
import {nowHM,todayOf} from './rough-timers.js';

// 打刻の画面 (2026-12-13 本人, in place of ジョブカン's 入室・退室 and IC cards): a page left open in a browser on the office
// computer or tablet, the whole screen, without the left menu (Deputy Web Time Clock: "a web browser-based" clock on "your
// workplace tablet"; Clockify's kiosk: a link opened on the shared device, closed from the admin's profile with 「Close kiosk」 at
// the bottom left). In the middle: the clock of the business's time zone (会社情報), the date, and a large QR code; under the
// clock 日勤・夜勤 and 出勤・中抜け・戻る・退勤. Pressing one turns the code into that action's; the person reads it with their own
// phone (logged in to スキマくん), and it is kept as theirs, marked 事務所で打刻 (punch.kiosk). The code changes every 30 seconds
// (ClayHR's kiosk shows a code that "automatically refreshes"; Humanforce: a screenshot of the code does not work), so a photo
// of it does not punch from home. Nobody reading it for 30 seconds brings back the clock and the plain code.
// 夜勤 follows ジョブカン's 前日モード: the end of a night is the day the work began (退勤 after midnight goes to the open day before,
// its time past 24:00, as 25:30), as the owner's company counts it.
// In the sample a phone cannot read the code, so 「見本：スタッフが読む」 (a person chosen) does what reading it would.
const WAIT=30,SHOW=5;
const WEEK='日月火水木金土';
const ACTS=[['in','出勤','出勤しました'],['away','中抜け','中抜けしました'],['back','戻る','戻りました'],['out','退勤','退勤しました']];
const ZONES={'Australia/Sydney':'シドニー','Australia/Melbourne':'メルボルン','Australia/Brisbane':'ブリスベン','Australia/Adelaide':'アデレード','Australia/Perth':'パース','Australia/Hobart':'ホバート','Australia/Darwin':'ダーウィン','Pacific/Auckland':'オークランド','Asia/Tokyo':'東京'};
const pad=n=>String(n).padStart(2,'0');
const dayBefore=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-1);return ymd(d);};
const plus24=t=>pad(+t.slice(0,2)+24)+t.slice(2);
const time=s=>s.replace(/^0/,'');
const KIOSK_TIP='事務所のパソコン・タブレットに出しておく、打刻の画面です。\n\n1. 画面の「出勤」「中抜け」「戻る」「退勤」から押します（夜勤の日は、先に「夜勤」）。\n2. QRコードがその打刻のものに変わります。\n3. 自分のスマホ（スキマくんにログイン中）で読み取ると、その人の打刻として残ります。\n\n30秒、誰も読まなければ、時計とふつうのQRコードに戻ります。\nQRコードは30秒ごとに変わるので、写真に撮って家から打刻することはできません。\n\n・夜勤：日付をまたいでも、働き始めた日の勤務になります（ジョブカンの前日モードと同じです）。\n・中抜け：時間の種類の「休憩」（払わない時間）として残ります。「戻る」で勤務に戻ります。\n\nここで残った打刻には、勤怠管理で「事務所で打刻」の印が付きます。';

// The button's mark: a QR code's three corner squares and a few dots, one colour and outline only (as the other marks).
export function qrIcon(){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','rough-kiosk-icon');svg.setAttribute('aria-hidden','true');
 path.setAttribute('d','M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z');
 svg.append(path);return svg;
}
export function openKiosk(me){
 const company=companySnapshot(),zone=company.timezone||'Australia/Sydney';
 let pending=null,left=0,night=false,result=null,resultLeft=0,windowNo=-1,timer=0;
 const id=Math.random().toString(36).slice(2,8);
 const clock=el('div',{class:'rough-kiosk-time','aria-live':'off'}),date=el('div',{class:'rough-kiosk-date'});
 const shiftBox=el('div',{class:'rough-kiosk-shift',role:'group','aria-label':'日勤・夜勤'});
 const acts=el('div',{class:'rough-kiosk-acts',role:'group','aria-label':'打刻'});
 const qrHead=el('div',{class:'rough-kiosk-qrhead'}),qr=el('div',{class:'rough-kiosk-qr'}),qrNote=el('p',{class:'rough-kiosk-qrnote'}),qrLeft=el('p',{class:'rough-kiosk-left'});
 const qrBox=el('section',{class:'rough-kiosk-qrbox','aria-live':'polite'},qrHead,qr,qrNote,qrLeft);
 // The review-only part (見本): who reads the code. The page has no left menu, so it sits in the corner of the head, marked.
 const who=el('select',{'aria-label':'読むスタッフ（見本）'},people(me).map(n=>el('option',{value:n},n)));
 const review=el('div',{class:'rough-kiosk-review','aria-label':'打刻の画面の見本（確認用）'},el('span',{class:'rough-kiosk-reviewtag',text:'見本（確認用）'}),who,button('スタッフが読む',()=>read(who.value),{class:'rough-side'}));
 const close=button('打刻の画面を閉じる',()=>ask(),{class:'rough-side rough-kiosk-close'});
 const node=el('dialog',{class:'rough-kiosk','aria-label':'打刻の画面'},
  el('header',{class:'rough-kiosk-top'},el('strong',{class:'rough-kiosk-company',text:company.name||''}),el('span',{class:'rough-kiosk-title'},'打刻の画面',infoTip(KIOSK_TIP,'打刻の画面の説明')),review),
  el('div',{class:'rough-kiosk-main'},el('section',{class:'rough-kiosk-clockbox'},clock,date,el('div',{class:'rough-kiosk-zone',text:(ZONES[zone]||zone)+'の時間'}),shiftBox,acts),qrBox),
  el('footer',{class:'rough-kiosk-foot'},close,el('span',{class:'rough-kiosk-hint',text:'QRコードは30秒ごとに変わります'})));
 // The page's clock is the sample's (the same the punches read), its seconds the computer's; in production, the time zone's.
 const now=()=>({hm:nowHM(),s:pad(new Date().getSeconds()),day:todayOf()});
 const drawClock=()=>{const n=now(),d=new Date(n.day+'T12:00');clock.replaceChildren(time(n.hm),el('span',{class:'rough-kiosk-sec',text:':'+n.s}));
  date.textContent=d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日（'+WEEK[d.getDay()]+'）';};
 const drawButtons=()=>{
  shiftBox.replaceChildren(...[[false,'日勤'],[true,'夜勤']].map(([v,l])=>button(l,()=>{night=v;drawButtons();drawQr(true);},{class:'rough-kiosk-shiftbtn'+(night===v?' is-on':''),'aria-pressed':String(night===v)})));
  acts.replaceChildren(...ACTS.map(([k,l])=>button(l,()=>{pending=k;left=WAIT;result=null;drawButtons();drawQr(true);},{class:'rough-kiosk-act is-'+k+(pending===k?' is-on':''),'aria-pressed':String(pending===k)})));};
 // The code: what was pressed, the 30-second window and this screen (in production signed by the server and checked when read).
 const codeText=()=>location.href.split('#')[0]+'#/tech-team/?rough=1&scan='+(pending||'menu')+(night?'&night=1':'')+'&k='+id+'&c='+windowNo.toString(36);
 function drawQr(force=false){
  const w=Math.floor(Date.now()/(WAIT*1000));
  if(result){qrBox.className='rough-kiosk-qrbox is-result'+(result.ok?'':' is-error');
   qrHead.replaceChildren(staffAvatar(result.who,56),el('strong',{text:result.who+' さん'}));
   qr.replaceChildren(el('p',{class:'rough-kiosk-done',text:result.text}),result.at?el('p',{class:'rough-kiosk-doneat',text:result.at}):'');
   qrNote.textContent=result.ok?'勤怠管理に残りました（事務所で打刻）。':'打刻は残っていません。';qrLeft.textContent='';return;}
  qrBox.className='rough-kiosk-qrbox'+(pending?' is-'+pending:'');
  const word=ACTS.find(([k])=>k===pending)?.[1];
  qrHead.replaceChildren(el('strong',{text:pending?(night?'夜勤の':'')+word+'のQRコード':'打刻のQRコード'}));
  if(force||w!==windowNo){windowNo=w;qr.replaceChildren(qrSvg(codeText(),pending?word+'のQRコード':'打刻のQRコード'));}
  qrNote.textContent=pending?'自分のスマホで読み取ってください。':'左のボタンを押してから、自分のスマホで読み取ります。';
  qrLeft.textContent=pending?'あと '+left+' 秒で元に戻ります':'';
 }
 function idle(){pending=null;result=null;night=false;drawButtons();drawQr(true);}
 // What reading the code does, for the person chosen: the day the work began (夜勤 after midnight: the day before, still open).
 function read(name){
  if(!pending)return show(false,name,'先に、画面の「出勤」などを押してください。');
  const n=now();let day=n.day,at=n.hm;
  if(night&&pending!=='in'){const y=dayBefore(day),py=punchOf(name,y);if(py&&!py.to&&!punchOf(name,day)){day=y;at=plus24(at);}}
  const p=punchOf(name,day),run=runOf(name,day);
  if(pending==='in'){if(p)return show(false,name,p.to?'今日の勤務は、もう終わっています。':'もう出勤しています。');punch(name,day,at);}
  else if(!p||p.to)return show(false,name,'まだ出勤していません。');
  else if(pending==='away'){if(run?.kind===UNPAID_KIND)return show(false,name,'もう中抜けしています。');startTimer(name,day,UNPAID_KIND,null,at);}
  else if(pending==='back'){if(run?.kind!==UNPAID_KIND)return show(false,name,'中抜けしていません。');stopTimer(name,day,at);}
  else punch(name,day,at);
  const q=punchOf(name,day);q.kiosk=[...(q.kiosk||[]),{a:pending,at,...(night?{night:true}:{})}];keepShifts();
  const d=new Date(day+'T12:00');
  show(true,name,ACTS.find(([k])=>k===pending)[2],(night?'夜勤・':'')+(d.getMonth()+1)+'/'+d.getDate()+'（'+WEEK[d.getDay()]+'）の勤務　'+time(at));
 }
 function show(ok,name,text,at=''){result={ok,who:nameOf(name),text,at};resultLeft=SHOW;pending=null;drawButtons();drawQr();}
 const tick=()=>{drawClock();
  if(result){if(--resultLeft<=0)idle();return;}
  if(pending&&--left<=0)return idle();
  drawQr();};
 // Closing: in production the admin's password (so the staff do not close it); here a question, as 閉じる・離れる everywhere.
 async function ask(){
  if(await confirmPopup('打刻の画面を閉じますか？',['勤怠管理に戻ります。'],{go:true,tip:'本番では、管理者のパスワードを入れて閉じます。\nスタッフが打刻の画面を閉じてしまわないようにするためです。'})){clearInterval(timer);node.close();node.remove();}
 }
 node.addEventListener('cancel',e=>{e.preventDefault();ask();});
 document.body.append(node);drawClock();idle();node.showModal();
 timer=setInterval(tick,1000);
 return node;
}

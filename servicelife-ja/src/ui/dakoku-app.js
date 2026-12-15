import {el,button,icon} from './elements.js';
import {infoTip,roughDialog,field,confirmPopup,toast,companySnapshot,clipText} from './rough-settings-view.js';
import {STAFF,shiftState,keepShifts,keepStaff,staffAvatar} from './rough-staff.js';
import {roughOn} from './rough-mode.js';
import {DAKOKU,pinOf,renewPin,punchScreen,consentOf,consentText,askConsentAgain} from './rough-kiosk.js';

// 打刻くん, the app (2026-12-15 本人「同じリポジトリ内で、入り口だけ分けてあげて、で、データは共有する」「隔離って言い方をしたけど、
// 正確には分離だね」): its own address (#/dakoku/), without スキマくん's left menu and frame, opened in another tab from
// 勤怠管理's 出退勤 「打刻くんにログイン」 (管理者権限以上). Three pages only: the login (an admin's ID and password), the settings (each staff
// member's 4-digit PIN; the names come from スキマくん's staff) and the punch screen. Leaving the punch screen asks for the admin's
// password, so the staff cannot get out of it (Clockify: the admin's PIN closes the kiosk, https://clockify.me/help/workspaces/kiosk ).
// Who logs in: an admin of スキマくん with their own ID and password, as the big kiosks are set up by signing in with the admin's
// own account (Deputy: a System Administrator or Location Manager, https://help.deputy.com/hc/en-au/articles/4754350384271 ;
// Homebase: Owner, General Manager or Manager, https://support.joinhomebase.com/hc/en-us/articles/360031009171 ).
// The sample's IDs are made from the names and its password is a sample word: no real key or secret.
export const DAKOKU_PATH='#/dakoku/?rough=1';
export const isDakoku=hash=>/^#\/dakoku\//.test(hash||'');
const SAMPLE_PASS='sample-0000';
const LOGIN='sukimakun-preview-dakoku-login',SCREEN='sukimakun-preview-dakoku-screen';
const admins=()=>STAFF.filter(p=>p.role==='company_admin');
const idOfAdmin=p=>p.name.toLowerCase().replace(/[^a-z]+/g,'.')+'@example.com';
const kept=k=>{try{return sessionStorage.getItem(k)||'';}catch{return '';}};
const keep=(k,v)=>{try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k);}catch{/* this load only */}};

// The joint (in production the server between the two): スキマくん and 打刻くん share the punches through this browser, as the
// two tabs keep their own copies. A punch on 打刻くん reaches 勤怠管理 at once, and the people and punches of スキマくん reach 打刻くん.
const JOINT='sukimakun-preview-dakoku-joint-1';
let applying=false,last='';
export function writeJoint(){
 if(applying||!roughOn())return;
 const s=JSON.stringify({punches:shiftState.punches||{},staff:STAFF});if(s===last)return;last=s;
 try{localStorage.setItem(JOINT,s);}catch{/* not shared */}
}
function readJoint(raw){
 if(!raw||raw===last)return;last=raw;
 let j;try{j=JSON.parse(raw);}catch{return;}
 applying=true;
 try{shiftState.punches=j.punches||{};
  // The staff list is スキマくん's: 打刻くん takes it, スキマくん keeps its own.
  if(isDakoku(location.hash)&&Array.isArray(j.staff)){STAFF.splice(0,STAFF.length,...j.staff);keepStaff();}
  keepShifts();}finally{applying=false;}
}
addEventListener('rough-shifts',writeJoint);addEventListener('rough-staff',writeJoint);
addEventListener('storage',e=>{if(e.key===JOINT)readJoint(e.newValue);});

// スキマくん's side: 「打刻くんにログイン」, a link that opens 打刻くん's login in another tab, with ?rough=1 (window.open is shut by
// the communication guard). The new tab has nothing of this one, so the joint is written first and the new tab reads it.
export const dakokuLink=(label,attrs={})=>el('a',{href:DAKOKU_PATH,target:'_blank',rel:'noopener',onclick:()=>writeJoint(),...attrs},label);

const top=(...right)=>el('header',{class:'dk-top'},el('strong',{class:'dk-brand',text:DAKOKU}),el('span',{class:'dk-sub',text:companySnapshot().name||''}),el('div',{class:'dk-right'},...right));

export function dakokuApp(){
 try{readJoint(localStorage.getItem(JOINT));}catch{/* nothing shared yet */}
 const node=el('div',{class:'dk-page'});let off=()=>{};
 const me=()=>admins().find(p=>p.name===kept(LOGIN))||null;
 const show=()=>{off();off=()=>{};const who=me();
  if(!who){keep(SCREEN,'');node.replaceChildren(loginPage());return;}
  if(kept(SCREEN)==='punch'){const s=punchScreen({toAdmin:()=>askPassword(who)});off=s.dispose;node.replaceChildren(s.node);return;}
  node.replaceChildren(settingsPage(who));};
 // ① The login: an admin's ID and password (the same as for スキマくん's admin screens).
 function loginPage(){
  const id=el('input',{type:'email',autocomplete:'off',placeholder:'例：name@example.com'}),pass=el('input',{type:'password',autocomplete:'off'});
  // A login form of its own (label, box, the error under it), not 設定's fields.
  const box=(label,input)=>{const err=el('p',{class:'dk-error',role:'alert'});return {node:el('label',{class:'dk-field'},el('span',{text:label}),input,err),set:t=>{err.textContent=t;}};};
  const fId=box('ID（メールアドレス）',id),fPass=box('パスワード',pass),error=el('p',{class:'dk-error',role:'alert'});
  const go=()=>{fId.set('');fPass.set('');error.textContent='';
   if(!id.value.trim()){fId.set('IDを入れてください。');id.focus();return;}
   if(!pass.value){fPass.set('パスワードを入れてください。');pass.focus();return;}
   const p=admins().find(a=>idOfAdmin(a)===id.value.trim().toLowerCase());
   if(!p||pass.value!==SAMPLE_PASS){error.textContent='IDかパスワードが違います。';pass.value='';pass.focus();return;}
   keep(LOGIN,p.name);keep(SCREEN,'settings');show();};
  [id,pass].forEach(x=>x.addEventListener('keydown',e=>{if(e.key==='Enter')go();}));
  const sample=admins()[0];
  const review=el('div',{class:'rough-kiosk-review dk-review','aria-label':DAKOKU+'の見本（確認用）'},el('span',{class:'rough-kiosk-reviewtag',text:'見本（確認用）'}),
   button('見本のIDとパスワードを入れる',()=>{id.value=sample?idOfAdmin(sample):'';pass.value=SAMPLE_PASS;},{class:'rough-side'}));
  return el('div',{class:'dk-login-page'},top(review),el('main',{class:'dk-center'},el('section',{class:'dk-card dk-login'},
   el('h1',{},DAKOKU+'にログイン',infoTip('スキマくんから分離した、スタッフの打刻だけの画面です。\nスキマくんの管理者権限以上の人が、自分のIDとパスワードでログインします。\n\n1. ログインすると、スタッフの暗証番号の設定が開きます。\n2. 「打刻の画面を開く」で、スタッフが暗証番号（4桁）で打刻する画面にします。\n\n打刻と写真は、スキマくんの勤怠管理の記録に入ります。\nスタッフは、ここにはログインしません。',DAKOKU+'の説明')),
   el('p',{class:'dk-lead',text:'スキマくんの管理者のIDとパスワードでログインします。'}),fId.node,fPass.node,error,
   button('ログイン',go,{class:'primary dk-go'}))));
 }
 // ② The settings: each person's PIN. The names are スキマくん's staff, in its order (No.); 打刻くん keeps only the numbers.
 function settingsPage(who){
  const rows=STAFF.map((p,i)=>el('tr',{},el('td',{class:'dk-no',text:String(i+1)}),el('td',{class:'dk-pin',text:pinOf(p.name)}),
   el('td',{},el('span',{class:'rough-avatar-name'},staffAvatar(p.name,24),el('strong',{class:'rough-strong'},clipText(p.name)))),
   el('td',{class:'dk-consent'},el('div',{class:'dk-consentbox'},el('span',{class:consentOf(p.name)?.ok===false?'is-no':consentOf(p.name)?'':'is-none'},consentText(consentOf(p.name))),
    consentOf(p.name)?button('聞き直す',async()=>{
     if(!await confirmPopup('写真の同意を聞き直しますか？',['「'+p.name+'」が次に番号を押した時に、もう一度聞きます。'],{go:true}))return;
     askConsentAgain(p.name);show();toast(p.name+'の写真の同意を、次の打刻で聞き直します');},{class:'rough-side dk-ask','aria-label':p.name+'の写真の同意を聞き直す'}):null)),
   el('td',{class:'dk-act'},button([icon('sync-alt'),' 作り直す'],async()=>{
    if(!await confirmPopup('暗証番号を作り直しますか？',['「'+p.name+'」の今の番号は、すぐに使えなくなります。','新しい番号を本人に伝えてください。'],{go:true}))return;
    renewPin(p.name);show();toast(p.name+'の暗証番号を作り直しました');},{class:'rough-side dk-renew','aria-label':p.name+'の暗証番号を作り直す'}))));
  return el('div',{},top(el('span',{class:'dk-who',text:who.name+' でログイン中'}),button('ログアウト',()=>{keep(LOGIN,'');keep(SCREEN,'');show();},{class:'dk-logout'})),
   el('main',{class:'dk-main'},el('section',{class:'dk-card'},
    el('div',{class:'dk-head'},el('h1',{},'スタッフの暗証番号',infoTip('スタッフが打刻の画面で押す、4桁の番号です。\n名前は、スキマくんの「スタッフとチーム」から自動で並びます（足す・消すのはスキマくんで行います）。\n一人ひとりに違う番号が作られ、同じ番号はありません。\n\n番号は本人に伝えてください。\nほかの人に知られた時は「作り直す」を押します。前の番号は、すぐに使えなくなります。','スタッフの暗証番号の説明')),
     button('打刻の画面を開く',()=>{keep(SCREEN,'punch');show();},{class:'primary dk-open'})),
    el('p',{class:'dk-lead',text:'名前はスキマくんのスタッフから自動で並びます。打刻と写真は、スキマくんの勤怠管理の記録に入ります。'}),
    el('div',{class:'table-scroll'},el('table',{class:'dk-table'},el('thead',{},el('tr',{},el('th',{class:'dk-no',text:'No.'}),el('th',{class:'dk-pin',text:'暗証番号'}),el('th',{text:'スタッフ'}),el('th',{class:'dk-consent'},'写真の同意',infoTip('打刻の時に顔の写真を撮ることへの、本人の同意です。\n初めて番号を押した時に、打刻の画面で本人が選びます。選んだ日時が残ります。\n\n・同意：打刻のたびに写真を1枚撮ります。\n・同意しない：打刻はでき、写真は撮りません。\n・まだ聞いていません：まだ番号を押していません。\n\n本人が考えを変えた時は「聞き直す」を押します。次に番号を押した時に、もう一度聞きます。','写真の同意の説明')),el('th',{class:'dk-act'}))),el('tbody',{},rows))))));
 }
 // Out of the punch screen: the logged-in admin's password (staff cannot leave it).
 function askPassword(who){
  const pass=el('input',{type:'password',autocomplete:'off'}),f=field('パスワード',pass,600);
  roughDialog('管理者のパスワード',el('div',{class:'rough-form'},el('p',{class:'dk-lead',text:who.name+' のパスワードを入れます。'}),f),{width:520,ask:false,saveLabel:'管理者の画面へ',
   tip:'打刻の画面から、設定やログアウトに戻る時に入れます。\nスタッフが、打刻の画面から勝手に出られないようにするためです。',
   left:button('見本のパスワードを入れる',()=>{pass.value=SAMPLE_PASS;},{class:'rough-side'}),
   onSave(){f.setError('');if(pass.value!==SAMPLE_PASS){f.setError('パスワードが違います。');pass.value='';pass.focus();return '入力を確認してください。';}
    keep(SCREEN,'settings');setTimeout(show);}});
  setTimeout(()=>pass.focus());
 }
 show();
 return {node,dispose(){off();}};
}

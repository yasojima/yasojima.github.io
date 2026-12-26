import {STATE} from './rough-bell-kinds.js';
import {round2} from './rough-cents.js';
import {el,button,icon} from './elements.js';
import {ask,maySee,jobsFor,OUT_OF_SCOPE,roomFor,ACT_SAVE,ACT_UNDO,canUndo} from './rough-ai-agent.js';
import {dueState,DUE_TABS} from './rough-assets.js';
import {aiTestAvailable} from '../core/test-ai.js';
import {openExpenseDraft,PAYS} from './rough-expenses-view.js';
import {giveTasks,solo,taskById} from './rough-tasks.js';
import {bookingHref,isAnytime,money,sampleBookings,when} from './rough-bookings-view.js';
import {opensBookings} from './rough-chores.js';
import {refCard} from './rough-chat-cards.js';
import {toast} from './rough-settings-view.js';
import {bars} from './rough-reports-view.js';
import {trendRows,pct} from './rough-attendance.js';
import {bookingNext,askNext} from './rough-ai-next.js';
import {YES} from './rough-ai-acts.js';
import {startDate,moveDate,readDate,againDate,dateParts} from './rough-ai-date.js';
import {mediaStrip} from './rough-media.js';
import {mediaOf,mediaWord,countText} from './rough-ai-media.js';
import {dayShort,timeText,hoursText} from './rough-ai-shift.js';
import {shiftBook} from './rough-ai-shift-book.js';
import {SUBMIT_HREF,WEEK_HREF} from './rough-shift-submit.js';
import {nameOf,wall,isOvernight} from './rough-staff.js';

// The スキマくんAI window, always at the bottom left of the new screens (?rough=1), as the AI
// assistant of the original admin screens. One place to ask; the answer is a draft card and the
// person presses the button that saves it. The talk is kept in this browser tab, per person, and
// written only when something is asked.
// 2026-12-10 本人と決めた: the bookings, expenses and tasks an answer names are shown as cards drawn
// here from the app's own data (the agent gives only which ones), looking like 社内チャット's cards;
// a draft is changed in the talk (どこを直しますか？) and still saved by the person.
const STORE='sukimakun-preview-ai-2';
// スキマくん's pictures (2026-12-13 本人が選んだ、隙間からのぞく猫): the whole picture (with his wall) for the button and the peek.
const ART=n=>new URL('./icons/sukimakun-ai-'+n+'.png',import.meta.url).href;
// How far left of the window the peeking picture reaches (its width up to the wall, in CSS px).
const PEEK_ROOM=96;
const talks=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(talks));}catch{/* kept until reload */}};
const pad=n=>String(n).padStart(2,'0');
const dayLong=s=>{if(!s)return '';const d=new Date(s+'T12:00');return d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';};
const dayText=s=>{if(!s)return '期日なし';const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）';};

function shrink(file){
 return new Promise(done=>{const r=new FileReader();
  r.onload=()=>{const img=new Image();img.onload=()=>{const k=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);done(c.toDataURL('image/jpeg',0.85).split(',')[1]||'');};img.onerror=()=>done('');img.src=String(r.result);};
  r.onerror=()=>done('');r.readAsDataURL(file);});
}

// What a visit of a day's plan is called, when it is not a booking's own time (the words of 予約スケジュール).
const VISIT={planned:'定期の予定',survey:'下見'};

export function roughAssistant(){
 let who=null,open=false,busy=false;
 const feed=el('div',{class:'rough-ai-feed',role:'log','aria-live':'polite'});
 // 2026-12-11 本人: the placeholder says what it will not answer, and the line under the input is always
 // there (as under ChatGPT's and Claude's inputs): 「書いておくだけでも抑止力には繋がる」.
 // One line, so the empty box is as tall as the two buttons beside it (2026-12-13 本人「3つ並んでるの…バランスが悪い」);
 // a topic outside スキマくん still gets the fixed answer, so the box need not say so.
 const ASK='やりたいことを書いてください';
 // The name as it is shown: in English, as the product is sold in English (2026-12-13 本人「どっちみち英語表記にすんだから」).
 const NAME='SUKIMAKUN AI';
 const box=el('textarea',{rows:'1','aria-label':'スキマくんAIへの依頼',placeholder:ASK});
 // The input grows with what is written, or with the placeholder while it is empty (up to the CSS max).
 const fit=()=>{box.style.height='auto';box.style.height=box.scrollHeight+2+'px';};
 box.addEventListener('input',fit);
 const send=button('送信',()=>submit(),{class:'primary rough-ai-send'});
 // A receipt photo (JPEG・PNG) for an expense draft: chosen here, read on this Mac, never kept.
 let photo=null;
 const pick=el('input',{type:'file',accept:'image/jpeg,image/png',hidden:true});
 const attach=button(icon('receipt'),()=>pick.click(),{class:'rough-ai-send rough-ai-attach','aria-label':'領収書の写真を付ける',title:'領収書の写真を付ける'});
 const photoName=el('span');
 const photoLine=el('div',{class:'rough-ai-sub',hidden:true,style:'display:flex;align-items:center;gap:6px;padding:8px 12px 0'},icon('receipt'),photoName,
  button('×',()=>setPhoto(null),{'aria-label':'写真を外す',title:'写真を外す',style:'border:0;background:none;padding:0 6px;font-size:16px;line-height:1'}));
 // A paper for an act's draft (a certificate's photo) is attached the same way; it stays in this page
 // (not sent to the AI) and is saved with the draft when the person presses 保存.
 const docFiles=new Map();
 const acting=()=>{const b=who&&talk().filter(x=>x.answer?.ok&&!x.answer.unclear).at(-1);return b&&!b.done&&b.answer.job==='act'&&b.answer.target&&b.answer.takesDoc?b.answer:null;};
 function setPhoto(f){photo=f&&/^image\/(jpeg|png)$/.test(f.type)?f:null;pick.value='';const a=acting();photoName.textContent=photo?(a?a.takesDoc:'領収書')+'の写真：'+photo.name:'';photoLine.hidden=!photo;box.placeholder=photo?(a?'ひとこと足せます（例：'+a.example+'）':'ひとこと足せます（例：カードで立替、軽トラ）'):ASK;fit();if(f&&!photo)toast('JPEGかPNGの写真を選んでください');}
 pick.addEventListener('change',()=>setPhoto(pick.files[0]));
 const close=button('×',()=>setOpen(false,true),{class:'rough-ai-close','aria-label':'閉じる',title:'閉じる'});
 // The header: the name in the middle and × (no picture: 2026-12-13 本人「ヘッダーの部分のアイコンはいらない」); it is where the window is taken to move it.
 // Beside the page, the panel icon that brought him takes him away, in this header's right end (app.css).
 const undock=button(el('span',{class:'sidebar-panel-ico','aria-hidden':'true'}),e=>{document.dispatchEvent(new CustomEvent('sukimakun-ai-dock'));e.currentTarget.blur();},{class:'rough-ai-undock',title:'スキマくんAIを閉じる','aria-label':'スキマくんAIを閉じる'});
 const top=el('header',{class:'rough-ai-head',title:'ドラッグで動かせます'},el('strong',{text:NAME}),close,undock);
 const panel=el('section',{class:'rough-ai-panel',role:'dialog','aria-label':'スキマくんAI',hidden:true},
  top,
  feed,photoLine,el('div',{class:'rough-ai-compose'},attach,pick,box,send),
  el('p',{class:'rough-ai-note',text:'AIは間違えることがあります。保存の前に内容を確かめてください。'}));
 // The launcher floats over the page (2026-12-13 本人「アイコンだけ、マウスで自由に移動できるように…画面上で浮かせてる状態に」
 // 「クリックしたら、そのチャットの画面が開く」): スキマくん peeks from behind an edge, as in his picture. He can be dragged
 // anywhere (the move cursor shows it: 本人「上下左右斜め方向に動かせられますよっていう…カーソルの形が変わるやつ」); let go,
 // he slides to the nearest of four walls, like iPhone's AssistiveTouch, at the height he was let go (2026-12-14 本人「サイドバー内と…
 // 本編内だったら、まあ左右どこでもくっつく…合計4箇所」): inside the menu, against the window's left edge or the menu's green edge;
 // on the page, against the menu's green edge or the window's right edge. Against a wall on his left he turns round.
 // He starts at his place at the foot of the menu, right of the name (app.js .sidebar-ai-slot), peeking from behind the green
 // edge, so he covers nothing of the work (2026-12-13 本人「本文の方に侵入してきてしまうと…作業するときに邪魔」). A press
 // without moving opens the window. His wall and height are kept on this device until the person logs out (本人「ログインし直した
 // 時だけ…その初期値の座標に戻る」).
 // While the window is open he is in it (the peek), so the launcher steps away.
 let dragged=false;
 const launcher=button(el('img',{src:ART('peek'),alt:'',draggable:'false'}),()=>{if(dragged){dragged=false;return;}setOpen(!open);},{class:'rough-ai-launcher','aria-label':'スキマくんAIを開く',title:NAME,'aria-expanded':'false'});
 const SPOT_KEY='sukimakun-ai-spot-3',SIZE=64,WALL=220/256,WALLS=['screen-left','menu-in','menu-out','screen-right'];
 let spot=(()=>{try{const v=JSON.parse(localStorage.getItem(SPOT_KEY)||'null');if(v&&WALLS.includes(v.wall)&&v.y>=0&&v.y<=1)return v;}catch{}return null;})();
 // The page he lives on: the window, or the shrunken box of the screen-size preview (viewport-preview.js scales body,
 // so his fixed position counts from the box, in the box's own pixels).
 // Its width stops at the page's scroll bar, so his wall meets the bar's left edge instead of lying over it.
 const page=()=>{const b=document.body,d=document.documentElement;if(!d.classList.contains('vp-sim'))return{w:d.clientWidth||innerWidth,h:innerHeight,x:0,y:0,s:1};
  const r=b.getBoundingClientRect(),app=document.getElementById('app');return{w:app?.clientWidth||b.offsetWidth,h:b.offsetHeight,x:r.left,y:r.top,s:r.width/b.offsetWidth||1};};
 // The menu's green right edge (none on a phone, where the menu slides over the page).
 const menuEdge=()=>{const c=document.body.classList;return page().w<=768?0:c.contains('sidebar-mini')||c.contains('sidebar-folding')?64:240;};
 const topRange=()=>[8,Math.max(8,page().h-SIZE-8)];
 // Where his picture goes for each wall: the picture's own wall (at WALL of its width) lies on that wall; turned round, it is
 // at the other side. Next to the menu's edge the clear strip of the picture is cut off (.is-cut-r / .is-cut-l), so it never
 // lies over the other side. Without a menu (a phone) the walls are the window's two edges.
 const turned=w=>w==='screen-left'||w==='menu-out';
 const xFor=w=>{const e=menuEdge();if(!e)w=w==='screen-left'||w==='menu-in'?'screen-left':'screen-right';
  return w==='screen-left'?-(1-WALL)*SIZE:w==='menu-in'?e-WALL*SIZE:w==='menu-out'?e-(1-WALL)*SIZE:page().w-WALL*SIZE;};
 // His home in the menu: the place left for him at its foot, in the page's own pixels. The picture's wall lies on the
 // menu's right edge (the clear strip beyond it is cut off by .is-cut-r, so it never covers the page), so he goes there at once from the edge's final width, not the one the menu is sliding through.
 const homeAt=()=>{const s=document.querySelector('.sidebar-ai-slot'),p=page();if(!s||menuEdge()===0)return null;const r=s.getBoundingClientRect();return{x:menuEdge()-WALL*SIZE,y:(r.top-p.y)/p.s};};
 let waits=0;
 function settle(){if(launcher.classList.contains('is-moving'))return;const [lo,hi]=topRange(),home=spot?null:homeAt();
  // The menu is drawn just after him on a new screen: he waits a frame or two for his place.
  if(!spot&&!home&&menuEdge()>0&&launcher.isConnected&&waits<30){waits++;requestAnimationFrame(settle);return;}waits=0;
  const wall=spot?.wall||'menu-in',e=menuEdge();
  launcher.classList.toggle('is-left',!!e&&turned(wall)||!e&&wall==='screen-left');
  launcher.classList.toggle('is-cut-r',!!e&&wall==='menu-in');launcher.classList.toggle('is-cut-l',!!e&&wall==='menu-out');
  const y=home?home.y:spot?lo+(hi-lo)*spot.y:page().h-SIZE-88;
  Object.assign(launcher.style,{left:(home?home.x:xFor(wall))+'px',top:(home?home.y:Math.min(Math.max(y,lo),hi))+'px'});
  // Only placed moves slide (not his first showing).
  requestAnimationFrame(()=>launcher.classList.add('is-ready'));}
 launcher.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;const p=page(),r=launcher.getBoundingClientRect(),dx=(e.clientX-r.left)/p.s,dy=(e.clientY-r.top)/p.s,x0=e.clientX,y0=e.clientY;let moving=false;
  const move=ev=>{if(!moving&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<5)return;
   if(!moving){moving=true;launcher.classList.add('is-moving');}
   ev.preventDefault();Object.assign(launcher.style,{left:((ev.clientX-p.x)/p.s-dx)+'px',top:((ev.clientY-p.y)/p.s-dy)+'px'});};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
   if(!moving)return;dragged=true;setTimeout(()=>{dragged=false;},0);launcher.classList.remove('is-moving');
   const bx=parseFloat(launcher.style.left)||0,by=parseFloat(launcher.style.top)||0,[lo,hi]=topRange();
   const cx=bx+SIZE/2,e=menuEdge(),wall=cx<e?(cx<e/2?'screen-left':'menu-in'):(cx<(e+p.w)/2?(e?'menu-out':'screen-left'):'screen-right');
   spot={wall,y:hi>lo?Math.min(Math.max((by-lo)/(hi-lo),0),1):1};
   try{localStorage.setItem(SPOT_KEY,JSON.stringify(spot));}catch{/* kept until reload */}
   settle();};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 });
 addEventListener('resize',settle);
 // Logging out puts him back at his first place for the next sign-in (the demo's Log out only says so, but forgets him too).
 document.addEventListener('click',e=>{if(!e.target.closest?.('.sidebar .logout'))return;spot=null;try{localStorage.removeItem(SPOT_KEY);}catch{}settle();},true);
 // Folding the menu moves its edge and he follows. Other screens rewrite body's class often (even with the same value),
 // so he moves only when the edge really changed — never in the middle of a drag.
 // When the menu opens or folds he goes with it, in its own movement (not the magnet's overshoot, app.css .with-menu).
 // When the strip takes the place of the folded open menu, his place at its foot moves too (the edge is the same).
 let edgeSeen=menuEdge(),miniSeen=document.body.classList.contains('sidebar-mini'),withMenu=0;new MutationObserver(()=>{const e=menuEdge(),m=document.body.classList.contains('sidebar-mini');if(e!==edgeSeen||m!==miniSeen){edgeSeen=e;miniSeen=m;launcher.classList.add('with-menu');clearTimeout(withMenu);withMenu=setTimeout(()=>launcher.classList.remove('with-menu'),400);settle();}}).observe(document.body,{attributes:true,attributeFilter:['class']});
 // The menu widens and narrows with a slide: his place is measured again once it has stopped.
 document.addEventListener('transitionend',e=>{if(e.target?.classList?.contains('sidebar'))settle();});
 // Choosing a size in the screen-size preview changes the page he lives on.
 new MutationObserver(()=>{edgeSeen=menuEdge();settle();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','style']});
 // A page's scroll bar comes and goes with no resize of the window (a longer page once it has loaded): he moves with it.
 {let wSeen=page().w;const ro=new ResizeObserver(()=>{const w=page().w;if(w!==wSeen){wSeen=w;settle();}});ro.observe(document.documentElement);const app=document.getElementById('app');if(app)ro.observe(app);}
 // スキマくん himself peeks out from behind the window's left edge, by the input (2026-12-13 本人「端っこら辺から覗いてる感じ」).
 // The wall of the picture sits on the window's edge; he is only a picture and never takes a click.
 const peek=el('img',{class:'rough-ai-peek',src:ART('peek'),alt:'','aria-hidden':'true',draggable:'false'});
 const root=el('div',{class:'rough-ai',hidden:true},panel,peek);
 document.body.append(root);
 // Moving and resizing (2026-12-13 本人「ヘッダーの部分を、つまんで移動できるように」「上下左右斜めの方向で拡大縮小」), as the chat
 // windows of Intercom and Claude's own apps: the header drags the window, its edges and corners resize it, always kept inside
 // the screen. Like a window on the desktop, only its header has to stay on the screen: the rest may go past the edges, so a
// tall window on a 13-inch screen is not stopped by invisible walls (2026-12-14 本人「突っかかってる感じがする」). Positions are
// in the page's own pixels (the shrunken box of the screen-size preview counts too). The place and size are kept in this tab;
// until moved it sits at the foot of the menu as before.
 // He shows only where there is room for him to the left of the window.
 const roomForPeek=()=>root.classList.toggle('no-peek',panel.getBoundingClientRect().left<PEEK_ROOM);
 const BOX_KEY='sukimakun-ai-box',MIN_W=320,MIN_H=360,KEEP=120;
 const boxNow=()=>{const r=panel.getBoundingClientRect(),p=page();return {x:(r.left-p.x)/p.s,y:(r.top-p.y)/p.s,w:r.width/p.s,h:r.height/p.s};};
 const placeBox=b=>{const {w:W,h:H}=page(),w=Math.min(Math.max(b.w,MIN_W),W-16),h=Math.min(Math.max(b.h,MIN_H),H-16);
  const x=Math.min(Math.max(b.x,KEEP-w),W-KEEP),y=Math.min(Math.max(b.y,0),H-top.offsetHeight);
  Object.assign(root.style,{left:x+'px',top:y+'px',bottom:'auto'});Object.assign(panel.style,{width:w+'px',height:h+'px'});roomForPeek();};
 try{const b=JSON.parse(sessionStorage.getItem(BOX_KEY)||'null');if(b)placeBox(b);}catch{}
 function grab(e,edge){
  if(e.button!==0||docked)return;e.preventDefault();const s=boxNow(),k=page().s,x0=e.clientX,y0=e.clientY;
  const move=ev=>{const dx=(ev.clientX-x0)/k,dy=(ev.clientY-y0)/k;let {x,y,w,h}=s;
   if(!edge){x+=dx;y+=dy;}
   else{if(edge.includes('e'))w=s.w+dx;if(edge.includes('s'))h=s.h+dy;
    if(edge.includes('w')){w=Math.max(MIN_W,s.w-dx);x=s.x+s.w-w;}if(edge.includes('n')){h=Math.max(MIN_H,s.h-dy);y=s.y+s.h-h;}}
   placeBox({x,y,w,h});};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);document.body.classList.remove('rough-ai-moving');
   try{sessionStorage.setItem(BOX_KEY,JSON.stringify(boxNow()));}catch{}};
  document.body.classList.add('rough-ai-moving');addEventListener('pointermove',move);addEventListener('pointerup',up);
 }
 top.addEventListener('pointerdown',e=>{if(!e.target.closest('button'))grab(e,'');});
 for(const k of ['n','s','e','w','ne','nw','se','sw']){const g=el('div',{class:'rough-ai-grip is-'+k,'aria-hidden':'true'});g.addEventListener('pointerdown',e=>grab(e,k));panel.append(g);}
 addEventListener('resize',()=>{if(root.style.top&&!panel.hidden)placeBox(boxNow());});
 // Until the person moves the window, it opens in the bottom corner on スキマくん's side.
 function nearHim(){if(spot?.wall!=='screen-right'){root.removeAttribute('style');panel.removeAttribute('style');return;}
  const {w:W,h:H}=page(),w=Math.min(380,W-32),h=Math.min(520,H-110);
  Object.assign(root.style,{left:(W-w-16)+'px',top:(H-h-12)+'px',bottom:'auto'});Object.assign(panel.style,{width:w+'px',height:h+'px'});}
 // Enter sends, Shift+Enter starts a new line; Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey)return;e.preventDefault();submit();});
 // A card's link (予約を表示) goes to that screen; the window closes so the screen is seen.
 feed.addEventListener('click',e=>{if(e.target.closest?.('.rough-chat-ref a[href^="#"]'))setOpen(false);});
 // Esc closes it wherever the focus is, unless a dialog is open (that Esc belongs to the dialog).
 document.addEventListener('keydown',e=>{if(!open||docked||e.key!=='Escape'||e.isComposing||e.defaultPrevented||e.target.closest?.('dialog')||document.querySelector('dialog[open]'))return;e.preventDefault();const inside=panel.contains(document.activeElement);setOpen(false);if(inside&&launcher.isConnected)launcher.focus();});
 const talk=()=>talks[who.me]||(talks[who.me]=[]);
 // Beside the page (2026-12-14 本人「操作画面と並走して何か作業をしたい」): the same window, as a column between the menu and the page.
 // Putting it there folds the menu (unless the person opens it again); taking it away gives back the menu as the person
 // left it. The page keeps its folded-menu width and scrolls sideways (app.css). Kept for this tab, across screens.
 const DOCK_KEY='sukimakun-ai-dock';
 let docked=false;
 const menuKept=()=>{try{return localStorage.getItem('sukimakun-sidebar-mini')==='1';}catch{return false;}};
 // The column's width is the person's own: dragged at its right edge, kept on this device (2026-12-14 本人「左右に自分で
 // 自由に大きく」「デフォルトは…狭い状態」).
 const DOCK_W_KEY='sukimakun-ai-dock-w',DOCK_MIN=240,DOCK_MAX=560,DOCK_FIRST=264,DOCK_MOVE=260;
 // The page takes its new place at once and is slid there as a picture, with the column (app.css: in .34s, back in .24s).
 const slidePage=(change,out)=>{const main=document.querySelector('main'),x0=main?.getBoundingClientRect().left;change();
  if(!main||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const dx=x0-main.getBoundingClientRect().left;
  if(dx)main.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],out?{duration:240,easing:'cubic-bezier(.3,0,.8,.15)'}:{duration:340,easing:'cubic-bezier(.22,.9,.24,1)'});};
 const dockWidth=w=>{w=Math.round(Math.min(DOCK_MAX,Math.max(DOCK_MIN,w)));document.body.style.setProperty('--ai-dock-full',w+'px');return w;};
 try{const w=+localStorage.getItem(DOCK_W_KEY);if(w)dockWidth(w);}catch{}
 let outTimer=0;
 const pageWidth=()=>{const w=page().w;document.body.style.setProperty('--ai-page-w',Math.max(0,w-64)+'px');document.body.style.setProperty('--ai-view-w',w+'px');};
 // Taking him away first slides the column back behind the menu, with the menu and the page; then he is put away.
 function setDock(v,done){clearTimeout(outTimer);document.body.classList.remove('ai-dock-out');docked=v;
  try{v?sessionStorage.setItem(DOCK_KEY,'1'):sessionStorage.removeItem(DOCK_KEY);}catch{}
  // The menu folds away under the cursor that pressed the button: it is not opened over the column until the cursor leaves it (sidebar-rest, app.js).
  if(v){root.classList.add('is-docked');slidePage(()=>{document.body.classList.add('ai-dock','sidebar-rest');pageWidth();document.dispatchEvent(new CustomEvent('sukimakun-menu-fold'));});top.title='';return;}
  slidePage(()=>{document.body.classList.add('ai-dock-out');if(!menuKept())document.dispatchEvent(new CustomEvent('sukimakun-menu-open'));},true);
  outTimer=setTimeout(()=>{root.classList.remove('is-docked');document.body.classList.remove('ai-dock','ai-dock-out');
   document.body.style.removeProperty('--ai-page-w');document.body.style.removeProperty('--ai-view-w');top.title='ドラッグで動かせます';done?.();},DOCK_MOVE);}
 const edge=el('div',{class:'rough-ai-edge',title:'ドラッグで幅を変えられます','aria-hidden':'true'});
 edge.addEventListener('pointerdown',e=>{if(!docked||e.button!==0)return;e.preventDefault();edge.setPointerCapture(e.pointerId);
  const x0=e.clientX,k=page().s,w0=panel.getBoundingClientRect().width/k;let w=w0;document.body.classList.add('ai-dock-drag');
  const move=ev=>{w=dockWidth(w0+(ev.clientX-x0)/k);};
  const up=()=>{edge.removeEventListener('pointermove',move);edge.removeEventListener('pointerup',up);edge.removeEventListener('pointercancel',up);
   document.body.classList.remove('ai-dock-drag');document.body.classList.add('sidebar-rest');try{localStorage.setItem(DOCK_W_KEY,String(w));}catch{}};
  edge.addEventListener('pointermove',move);edge.addEventListener('pointerup',up);edge.addEventListener('pointercancel',up);});
 // A double click on the edge gives back the first width.
 edge.addEventListener('dblclick',()=>{dockWidth(DOCK_FIRST);try{localStorage.removeItem(DOCK_W_KEY);}catch{}});
 root.append(edge);
 document.addEventListener('sukimakun-ai-dock',()=>{if(root.hidden)return;if(docked){setOpen(false,true);return;}setDock(true);setOpen(true);});
 addEventListener('resize',()=>{if(docked)pageWidth();});
 // A link in the talk (open a booking, a screen) leaves the column open beside the new screen; the button under the logo closes it.
 function setOpen(v,force){if(!v&&docked&&!force)return;if(!v&&docked){setDock(false,()=>setOpen(false,true));return;}open=v;panel.hidden=!v;launcher.hidden=v;if(v&&!sessionStorage.getItem(BOX_KEY))nearHim();if(v)requestAnimationFrame(roomForPeek);launcher.classList.toggle('is-open',v);launcher.setAttribute('aria-expanded',String(v));launcher.setAttribute('aria-label',v?'スキマくんAIを閉じる':'スキマくんAIを開く');if(v){paint();fit();box.focus();}}

 const bubble=(from,...body)=>el('div',{class:'rough-ai-msg is-'+from},...body);
 // drawing: the turn being drawn, for the wished times under its bookings (nextStep).
 let drawing=null;
 const card=m=>{const a=m.answer;drawing=m;return !a?'':a.job==='date'?bubble('ai',...dateBody(m)):answer(a,m);};
 // A screen of the person's own menu (only the ones they can open): its link and name.
 // A route may name a tab (/licenses/?tab=vehicles): the menu's link with that tab, called by the tab's name.
 const screen=route=>{const [path,q]=route.split('?'),a=[...document.querySelectorAll('nav.menu a')].find(x=>(x.getAttribute('href')||'').replace(/^#[a-z_]*/,'')===path);if(!a)return null;
  const href=a.getAttribute('href'),tab=q&&new URLSearchParams(q).get('tab'),tabName=tab&&DUE_TABS.find(([k])=>k===tab)?.[1];
  return {href:q?href+(href.includes('?')?'&':'?rough=1&')+q:href,name:tabName||a.title||a.textContent.trim()};};
 const openButton=(route,cls='')=>{const s=screen(route);return s?button(s.name+'を開く',()=>{setOpen(false);location.hash=s.href;},{class:cls}):'';};
 const hm=s=>{const d=new Date(s);return pad(d.getHours())+':'+pad(d.getMinutes());};
 const row=(k,v,...end)=>el('div',{class:'rough-ai-line',style:'align-items:center'},el('span',{text:k}),el('strong',{text:v,style:'flex:1'}),...end);
 // A line of a day's plan: the time, then who and what; in the narrow column beside the page the second goes under the time.
 const planRow=(time,v,...end)=>el('div',{class:'rough-ai-line',style:'align-items:center'},el('div',{class:'rough-ai-line',style:'flex:1;min-width:0;flex-wrap:wrap;gap:0 10px'},el('span',{text:time,style:'flex-basis:88px;flex-shrink:0;white-space:nowrap'}),el('strong',{text:v,style:'flex:1 1 100px'})),...end);
 // A visit of a day (visitsOn): its own time, and what it is when it is not the booking's first date.
 const visitRow=v=>{const b=sampleBookings().find(x=>x.no===v.no),kind=VISIT[v.kind];
  return planRow(isAnytime(v.at)?'時間未定':hm(v.at),(kind?kind+'　':'')+b.name+' 様・'+b.service,opensBookings(who.role)?button('開く',()=>{setOpen(false);location.hash=bookingHref(b.no);},{style:'padding:2px 12px;min-height:28px'}):'');};
 // 08:00〜17:00, and 20:00〜翌5:00 past midnight, as 勤怠管理 keeps it (29:00) and 予約スケジュール writes it.
 const shiftSpan=x=>wall(x.from)+'〜'+(isOvernight(x)?'翌'+wall(x.to).replace(/^0/,''):x.to);
 const head=t=>el('p',{class:'rough-ai-sub',text:t,style:'margin:8px 0 2px;font-weight:600'});
 // The cards of the things themselves, as they are now: 社内チャット's cards (rough-chat-cards.js),
 // drawn from the app's data by their numbers.
 const bookingRef=no=>refCard({type:'booking',id:no},who.me,who.role);
 // One next step under the bookings shown: why they stand still, and the button that opens that place (rough-ai-next.js).
 const dateLink=(href,text)=>el('a',{class:'rough-side rough-chat-refopen',href,text,onclick:()=>setOpen(false)});
 const dateBody=m=>dateParts(m.date,{go:(act,at,said)=>dateGo(m,act,at,said),link:dateLink,busy:!!busy,role:who.role});
 const shownOf=nos=>nos.map(no=>sampleBookings().find(b=>b.no===no)).filter(b=>b&&maySee(b,who.me,who.role));
 const ownNos=a=>a.visits?a.visits.filter(v=>v.kind==='work').map(v=>v.no):a.nos||[];
 const nextStep=nos=>{if(drawing?.date)return [el('div',{class:'rough-ai-next'},...dateBody(drawing))];const list=shownOf(nos),n=list.length?bookingNext(list,who.role):null;
  return n?[el('p',{style:'margin-top:10px',text:n.text}),...(n.href?[el('div',{class:'rough-ai-acts',style:'justify-content:flex-start'},el('a',{class:'rough-side rough-chat-refopen',href:n.href,text:n.label,onclick:()=>setOpen(false)}))]:[])]:[];};
 const expenseRef=id=>refCard({type:'expense',id},who.me,who.role);
 const taskRef=id=>refCard({type:'task',id},who.me,who.role);
 // A line of a draft; the fields just changed in the talk are marked.
 const field=(k,v,a,label=k)=>el('div',{class:'rough-ai-line'},el('span',{text:k,style:k==='支払った人'?'white-space:nowrap':''}),el('strong',{text:v}),a.edited?.includes(label)?el('small',{class:'rough-ai-sub',text:'直しました',style:'margin-left:6px;color:#2e7d32'}):'');
 // What the draft asks next: the fields it could not read, or what to change.
 // What the draft asks next: the fields it could not read, or 「こちらでよろしいですか」 (2026-12-12 本人: the
 // person says yes, and the AI does it). doing: what the AI will do on yes.
 // 支払った人 is asked by itself, with its two answers as buttons (whoPaid): it is a question, not something misread.
 const nextAsk=(a,doing)=>{const words=(a.missing||[]).filter(x=>x!=='支払った人');
  return words.length?(a.start?'':words.join('・')+'が分かりませんでした。')+words.join('・')+'を書いてください（例：'+(words.includes('金額')?'金額は72.80ドル':words.includes('種類')?'種類は燃料':'内容は段ボールを届ける')+'）。'
  :a.missing?.length?'':'こちらでよろしいですか？「はい」と答えると、私が'+doing+'。直す所があれば書いてください。';};
 const whoPaid=m=>el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},PAYS.map(p=>button(p,()=>submit(p),{disabled:!!busy||m!==talk().at(-1)})));
 // The button of 経費を追加: 申請 for 本人の立替え, 追加 for 会社の支払い and in a business of one person.
 const sendWord=pay=>!solo()&&pay===PAYS[0]?'申請':'追加';
 const yesButtons=(m,ready=true)=>el('div',{class:'rough-ai-acts'},button('やめる',()=>{m.done='cancel';keep();paint();}),button('はい',()=>submit('はい',m),{class:'primary',disabled:!ready||busy}));
 function answer(a,m){
  if(!a.ok)return bubble('ai',el('p',{class:a.denied?'rough-ai-warn':'',text:a.reason}));
  if(a.job==='other')return bubble('ai',el('p',{text:OUT_OF_SCOPE}),el('p',{class:'rough-ai-sub',text:'今できること：'+jobsFor(who.role).map(j=>j[1]).join('・')}));
  if(a.job==='time')return bubble('ai',el('p',{text:a.text}));
  if(a.job==='hello')return bubble('ai',el('p',{text:a.text}),a.jobs?el('ul',{class:'rough-ai-jobs'},jobsFor(who.role).map(([,name,example])=>el('li',{},el('strong',{text:name}),el('span',{text:example})))):'');
  // One word (経費): the question back, with the choices as buttons.
  if(a.job==='clarify')return bubble('ai',el('p',{text:a.text}),el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},
   ...a.choices.map(c=>c.say?button(c.say,()=>submit(c.say)):openButton(c.open))));
  if(a.job==='guide')return bubble('ai',el('p',{text:a.text}),a.example?el('p',{class:'rough-ai-sub',text:a.example}):'',a.open?el('div',{class:'rough-ai-acts'},openButton(a.open)):'');
  if(a.job==='total')return bubble('ai',el('p',{text:dayText(a.from)+'〜'+dayText(a.to)+'の'+a.label+'は、'+money(a.sum)+' です。'}),el('div',{class:'rough-ai-acts'},openButton(a.open)));
  if(a.job==='schedule'){const find=no=>sampleBookings().find(b=>b.no===no),visits=(a.visits||a.nos.map(no=>({no,at:find(no)?.at||'',kind:'work'}))).filter(v=>find(v.no)),count=visits.filter(v=>v.kind!=='survey').length;
   return bubble('ai',el('p',{text:dayText(a.day)+'の予定です。'}),
   el('div',{class:'rough-ai-card'},head('予約'+(count?'（'+count+'件）':'')),
    ...(visits.length?visits.map(visitRow):[el('p',{class:'rough-ai-sub',text:'予約はありません。'})]),
    head('勤務'),...(a.shifts.length?a.shifts.map(x=>planRow(shiftSpan(x),x.who)):[el('p',{class:'rough-ai-sub',text:'勤務の予定はありません。'})]),
    a.tasks.length?head('あなたのタスク'):'',...a.tasks.map(t=>row(t.time||'期日',t.text+(t.who&&t.who!==who.me?'（'+t.who+'）':''))),
    el('div',{class:'rough-ai-acts'},openButton('/calendar/'))));}
  // Done for the person (yes said): what it is now, its page, and 取り消す.
  if(a.confirmed||a.job==='undo')return resultCard(a,m);
  if(a.job==='act')return actCard(a,m);
  if(a.job==='expense'){const d=a.draft,doing='経費の「新規追加」に入れて開きます（最後の「'+sendWord(d.pay)+'」はあなたが押します）';
   // Nothing changed: only the question; the draft above stays as it is.
   if(a.unclear)return bubble('ai',el('p',{text:a.hint||'どこを直すか分かりませんでした（例：金額は80ドル、会社の支払い）。'}),a.who?whoPaid(m):'');
   const said=a.edited?.length?'直しました（'+a.edited.join('・')+'）。':a.fromPhoto?'今、私が領収書の写真から経費の下書きを作りますね。':a.say||'経費の下書きを作りました。';
   return bubble('ai',a.edited?.length?'':guideLine(a.guide),el('p',{text:said}),
    el('div',{class:'rough-ai-card'+(m.done?' is-done':'')},field('支払った人',d.pay||'未入力',a),field('支払日',dayText(d.day),a),field('種類',d.kind||'未入力',a),field('金額',d.sum?money(d.sum):'未入力',a),d.vendor?field('支払先',d.vendor,a):'',d.car?field('車両',d.car,a):'',d.memo?field('メモ',d.memo,a):'',d.route&&d.pay===PAYS[0]?field('承認先',d.route,a):'',
     a.check?.length?el('p',{class:'rough-ai-warn',text:a.check.join('・')+'は読み取りがあいまいです。確かめてください。'}):'',
     a.fromPhoto&&!m.done?el('p',{class:'rough-ai-sub',text:'写真から読んだ金額・日付は、領収書と見比べてください。開いた画面の「領収書」にも同じ写真を付けてください。'}):'',
     m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):m.done?'':yesButtons(m,!a.missing?.length)),
    m.done||!nextAsk(a,doing)?'':el('p',{class:a.missing?.length&&!a.start?'rough-ai-warn':'',text:nextAsk(a,doing)}),
    ...(m.done||!a.missing?.includes('支払った人')?[]:[el('p',{text:'お支払いは、本人の立替えと会社の支払いのどちらですか？'}),whoPaid(m)]));}
  if(a.job==='task'){const d=a.draft,doing=solo()||d.who===who.me?'タスクにします':d.who+'さんに頼みます';
   if(a.unclear)return bubble('ai',el('p',{text:a.hint||'どこを直すか分かりませんでした（例：期日は金曜、担当は〇〇さん）。'}));
   const said=a.edited?.length?'直しました（'+a.edited.join('・')+'）。':a.say||'タスクの下書きです。';
   return bubble('ai',a.edited?.length?'':guideLine(a.guide),el('p',{text:said}),
    el('div',{class:'rough-ai-card'+(m.done?' is-done':'')},solo()?'':field('担当',d.who,a),field('内容',d.text||'未入力',a),field('期日',dayText(d.due),a),
     m.done||!d.text?'':yesButtons(m),
     m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):''),
    m.done?'':el('p',{class:a.missing?.length?'rough-ai-warn':'',text:nextAsk(a,doing)}));}
  if(a.job==='howto')return howtoCard(a);
  if(a.job==='price')return priceCard(a);
  if(a.job==='money')return moneyCard(a);
  if(a.job==='figure')return figureCard(a);
  if(a.job==='reason')return reasonCard(a);
  if(a.job==='attendance')return attendanceCard(a);
  if(a.job==='shift')return shiftCard(a);
  if(a.job==='media')return mediaCard(a);
  // A day's bookings (24日の予約を見せて): the card of a booking says its first date, so its other visits are lines of the day.
  if(a.job==='booking'&&a.visits?.some(v=>v.kind!=='work')){const n=a.visits.filter(v=>v.kind!=='survey').length,s=a.visits.length-n;
   return bubble('ai',el('p',{text:dayText(a.day)+'の予約'+(n?'が'+n+'件見つかりました。':'はありません。')+(s?'下見が'+s+'件あります。':'')}),
    ...a.visits.map(v=>v.kind==='work'?bookingRef(v.no):el('div',{class:'rough-ai-card'},visitRow(v))),...nextStep(ownNos(a)));}
  if(a.job==='booking'){const list=a.nos||[];
   if(!list.length)return bubble('ai',el('p',{text:a.vague?'どの予約ですか。お客様の名前・受付番号・日付・地名などで書いてください。':'その予約は見つかりませんでした。お客様の名前か受付番号で、もう一度書いてください。'}));
   if(list.length===1)return bubble('ai',el('p',{text:'この予約が見つかりました。'}),bookingRef(list[0]),...nextStep(list));
   return bubble('ai',el('p',{text:list.length+'件見つかりました。開く予約を選んでください。'}),...list.map(bookingRef),
    a.more?el('p',{class:'rough-ai-sub',text:'ほかにもあります。日付やお客様の名前を足すと絞れます。'}):'',...nextStep(list));}
  return '';
 }
 // Calculations (2026-12-11 本人): the figures come from the agent, computed by code and checked; shown
 // as a small table and the bar chart of 集計レポート (bars), with the screen the numbers come from.
 const signed=n=>n<0?'−'+money(-n):money(n);
 const short=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();};
 const span=p=>p.from===p.to?short(p.from):short(p.from)+'〜'+short(p.to);
 const cell=(text,num,strong)=>{const style='padding:4px 6px;border-bottom:1px solid var(--border);white-space:nowrap;font-weight:'+(strong?'600':'400')+';'+(num?'text-align:right;font-variant-numeric:tabular-nums':'text-align:left');return num?el('td',{text,style}):el('th',{scope:'row',text,style});};
 // One line of a price: the service on its own line (the names are long), then unit price × count and the sum.
 const sumLine=(left,right,strong)=>el('div',{style:'display:flex;justify-content:space-between;gap:8px;font-size:13px;font-variant-numeric:tabular-nums'},el('span',{class:strong?'':'rough-ai-sub',text:left,style:strong?'font-weight:600':''}),el('strong',{text:right,style:'white-space:nowrap'}));
 // A table wider than the card scrolls sideways inside it, the first column (who・what) kept on the left (CLAUDE.md 6項).
 const stick=c=>{if(c?.style){c.style.position='sticky';c.style.left='0';c.style.background='#fbfcfb';}return c;};
 const grid=(heads,rows)=>el('div',{style:'overflow-x:auto;max-width:100%'},el('table',{style:'width:100%;border-collapse:collapse;font-size:13px'},
  el('thead',{},el('tr',{},heads.map((h,i)=>{const c=el('th',{scope:'col',text:h,style:'padding:4px 6px;border-bottom:1px solid var(--border);color:#5b6b62;font-weight:400;white-space:pre;vertical-align:bottom;'+(i?'text-align:right':'text-align:left')});return i?c:stick(c);}))),
  el('tbody',{},rows.map(r=>el('tr',{},r.map((c,i)=>i?c:stick(c)))))));
 // How to use a screen (2026-12-11 本人): the help's own sentences in the chat's evidence card — the
 // screen, what it is for, the steps — with the screen and the help to open. Nothing of the AI's own.
 const go=(route,text)=>{const s=screen(route);return s?el('a',{class:'rough-side rough-chat-refopen',href:s.href,text,onclick:()=>setOpen(false)}):'';};
 function howtoCard(a){
  if(!a.found)return bubble('ai',el('p',{text:a.text}),el('div',{class:'rough-ai-acts'},go('/help/','ヘルプを開く')));
  return bubble('ai',el('p',{text:'ヘルプの「'+a.name+'」より：'}),
   el('div',{class:'rough-chat-ref'},el('div',{class:'rough-chat-reftop'},icon('question-circle'),el('strong',{text:'ヘルプ'})),
    el('div',{class:'rough-chat-refmain',text:a.name}),el('div',{class:'rough-chat-refsub',text:a.what}),
    el('ol',{style:'margin:2px 0 0;padding-left:18px;display:grid;gap:2px'},a.steps.map(t=>el('li',{text:t}))),
    a.check?el('p',{class:'rough-ai-warn',text:'どの手順かはAIが選びました。違う時は、言葉を変えて聞いてください。'}):'',
    el('div',{class:'rough-chat-refacts'},go(a.open,'この画面を開く'),go('/help/','ヘルプを開く'))));
 }
 function priceCard(a){
  if(a.which)return bubble('ai',el('p',{text:a.which.text}),el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},...a.which.choices.map(c=>button(c.label||c.say,()=>submit(c.say)))));
  const priced=a.lines.filter(l=>l.sum!=null);
  return bubble('ai',el('p',{text:priced.length?'合計は '+money(a.total)+'（GST込み。うちGST '+money(a.gst)+'）です。':'料金が決まっていないサービスです。'}),
   el('div',{class:'rough-ai-card'},
    ...a.lines.map(l=>el('div',{style:'padding:4px 0 6px;border-bottom:1px solid var(--border)'},el('div',{text:l.name,style:'font-size:13px;font-weight:600'}),
     sumLine(l.price==null?'お見積もり':money(l.price)+' × '+l.count,l.sum==null?'—':money(l.sum)))),
    priced.length?el('div',{style:'padding:2px 0 4px'},sumLine('合計（GST込み）',money(a.total),true)):'',
    priced.length>1?bars(priced.map(l=>({label:l.name,value:l.sum})),x=>money(x.value)):'',
    a.unpriced?.length?el('p',{class:'rough-ai-sub',text:a.unpriced.join('・')+'は料金が決まっていない（お見積もり）ので、合計に入れていません。'}):'',
    a.lines.some(l=>l.check)?el('p',{class:'rough-ai-warn',text:'サービスの名前はAIが読みました。合っているか確かめてください。'}):'',
    el('p',{class:'rough-ai-sub',text:'設定の「サービスと料金」の、予約フォームの料金で計算しました。'})));
 }
 const MONEY_NAME={sales:'売上',spent:'経費',staff:'人件費',fees:'決済の手数料',profit:'利益'};
 function moneyCard(a){
  const f=a.figures,p=a.prev,keys=['sales','spent','staff',...(f.fees!=null?['fees']:[]),'profit'],name=MONEY_NAME[a.what],when=a.period.label+'（'+span(a.period)+'）';
  // As the 定期送信's mail: 売上 $X（GST抜き）, 利益 $X（GST抜きで、経費・人件費・決済の手数料を引いた額）.
  const tag=a.gst?'（GST抜き）':'',how=a.what==='profit'?'（'+(a.gst?'GST抜きで、':'')+'経費・人件費・決済の手数料を引いた額）':tag;
  const said=p&&p.figures?when+'の'+name+'は '+signed(f[a.what])+'、'+p.label+'（'+span(p)+'）は '+signed(p.figures[a.what])+' です（'+(f[a.what]-p.figures[a.what]>=0?'+':'−')+money(Math.abs(round2(f[a.what]-p.figures[a.what])))+'）。'+(a.gst?'金額はGST抜きです。':'')
   :when+'の'+name+'は '+signed(f[a.what])+(a.what==='profit'?' です'+how+'。':tag+' です。');
  const rows=a.byKind?a.byKind.map(x=>[cell(x.kind),cell(x.n+'件',true),cell(money(x.sum),true)]).concat([[cell('合計',false,true),cell('',true),cell(money(f.spent),true,true)]])
   :keys.map(k=>[cell(MONEY_NAME[k],false,k===a.what),cell(signed(f[k]),true,k===a.what),...(p&&p.figures?[cell(signed(p.figures[k]),true)]:[])]);
  const chart=a.byKind?bars(a.byKind.map(x=>({label:x.kind,value:x.sum})),x=>money(x.value))
   :p&&p.figures&&a.what!=='profit'?bars([{label:a.period.label,value:f[a.what]},{label:p.label,value:p.figures[a.what]}],x=>signed(x.value))
   :bars(keys.map(k=>({label:MONEY_NAME[k],value:f[k]})),x=>signed(x.value));
  return bubble('ai',el('p',{text:said}),
   el('div',{class:'rough-ai-card'},
    grid(a.byKind?['経費の種類','件数','金額']:['項目',a.period.label,...(p&&p.figures?[p.label]:[])],rows),chart,
    el('p',{class:'rough-ai-sub',text:'集計レポートと同じ計算です（売上は作業を終えた日とキャンセル料、経費は支払日、人件費は勤怠と年金から数えます）。'+(a.gst?'GSTを申請しているので、GST抜きの金額です。':'')}),
    el('div',{class:'rough-ai-acts'},openButton('/reports/'))));
 }
 // The other numbers of 集計レポート (キャンセル・未払い・入金・新しい予約・チップ・広告・返金): the number, the one
 // before when asked, and the bookings behind it (at most 10 here; the rest in the report).
 const FIG={late:['期日切れの請求書','期日',x=>x.due,'送った請求書のうち、支払いの期日を過ぎて、まだ受け取っていない金額です（今の時点）。作業の前の支払い（決済リンク）は請求書ではないので、「決済の期日切れ」として別に数えます。'],
  soon:['期日が近い請求書','期日',x=>x.due,'送った請求書のうち、支払いの期日が今日か明日で、まだ受け取っていない金額です。作業の前の支払い（決済リンク）は別に数えます。'],
  fees:['決済の手数料','',null,'決済会社（カードなど）が、受け取ったお金から差し引いた手数料です（受け取った日で数えます）。利益から引きます。'],
  payDays:['入金までの日数','',null,'期間に支払われた請求書の、発行した日から支払われた日までの日数の平均です（その場で受け取った領収書は入りません）。'],
  cancel:['キャンセル','取り消した日',x=>x.day,'キャンセルは、取り消した日で数えます。金額は予約の金額です。'],
  unpaid:['未払い','期日',x=>x.due?short(x.due):'','請求したお金のうち、まだ受け取っていない金額です（今の時点。まだ請求していないお金と、貸し倒れにしたものは入りません）。'],
  collected:['入金','入金日',x=>x.day,'入金は受け取った日で数え、返金は引きます。'],refund:['返金','返金日',x=>x.day,'カードの返金は、完了した日で数えます。'],
  booked:['新しい予約','予約日',x=>x.day,'新しい予約は、日時が確定した日で数えます（定期の2回目からは入りません）。'],
  tip:['チップ','日',x=>x.day,'チップは売上とは別に数えます。'],ad:['広告からの予約','',null,'媒体のリンクから来た受付だけを数えます。前にも予約があるお客様の予約を事業所が作った時は、入れません。']};
 const noCell=no=>el('th',{scope:'row',style:'padding:4px 6px;border-bottom:1px solid var(--border);text-align:left;font-weight:400;white-space:nowrap'},
  no&&opensBookings(who.role)?el('a',{href:bookingHref(no),text:no,onclick:()=>setOpen(false)}):no||'—');
 const figText=(what,v)=>what==='fees'?money(v.sum):what==='payDays'?'平均 '+v.days+'日（'+v.n+'件）':what==='booked'?v.n+'件':what==='ad'?v.n+'件（'+money(v.sum)+'）':v.n+'件（'+signed(v.sum)+'）';
 function figureCard(a){
  const [name,dayHead,dayOf,note]=FIG[a.what],v=a.value,p=a.prev,when=a.period?a.period.label+'（'+span(a.period)+'）':'今の時点';
  const has=x=>a.what==='fees'?x.sum>0:a.what==='payDays'?x.days!=null:x.n;
  const said=when+'の'+name+'は '+(has(v)?figText(a.what,v)+(a.what==='fees'&&a.gst?'（GST抜き）':''):'ありません')+(a.what==='ad'&&v.cost?'、広告費は '+money(v.cost):'')+(a.pay?'、'+(a.what==='late'?'決済の期日切れ':'期日が近い支払い')+'は '+(a.pay.value.n?figText(a.what,a.pay.value):'ありません'):'')+(p?'、'+p.label+'（'+span(p)+'）は '+(has(p.value)?figText(a.what,p.value):'なし'):'')+(has(v)||p||a.pay?.value.n?' です。':'。');
  const shown=a.list.slice(0,10),day=d=>!d?'—':/^\d{4}-/.test(d)?short(d):d;
  const table=a.what==='ad'?grid(['媒体','受付','予約','予約の金額','広告費'],a.list.map(x=>[cell(x.medium),cell(x.asked+'件',true),cell(x.jobs+'件',true),cell(money(x.revenue),true),cell(x.cost==null?'—':money(x.cost),true)]))
   :shown.length?grid(['受付番号','お客様',dayHead,...(a.what==='collected'||a.what==='refund'?['支払い方法']:[]),...(a.what==='booked'?[]:['金額'])],
    shown.map(x=>[noCell(x.no),cell(x.name),cell(day(dayOf(x)),true),...(a.what==='collected'||a.what==='refund'?[cell(x.how||'',true)]:[]),...(a.what==='booked'?[]:[cell(signed(x.sum),true)])])):'';
  return bubble('ai',el('p',{text:said}),
   el('div',{class:'rough-ai-card'},table,a.list.length>10&&a.what!=='ad'?el('p',{class:'rough-ai-sub',text:'ほか '+(a.list.length-10)+'件は、集計レポートで見られます。'}):'',
    a.pay?.list.length?[head(a.what==='late'?'決済の期日切れ（作業の前の決済リンク）':'期日が近い支払い（作業の前の決済リンク）'),
     grid(['受付番号','お客様','期日','金額'],a.pay.list.slice(0,10).map(x=>[noCell(x.no),cell(x.name),cell(day(x.due),true),cell(signed(x.sum),true)]))]:'',
    a.tipBy?.length?[head('人ごと（管理者権限以上だけに出します）'),grid(['スタッフ','渡す額','直接\nもらった額\n（申告）','合計'],a.tipBy.map(x=>[cell(x.who),cell(money(x.company),true),cell(money(x.own),true),cell(money(x.sum),true,true)]))]:'',
    el('p',{class:'rough-ai-sub',text:(a.what==='late'||a.what==='soon'?'日報・ダッシュボード・集計レポートの「請求と入金」と同じ分け方です。':a.what==='ad'?'日報・週報・広告媒体の画面と同じ数え方です。':'日報・週報・集計レポートと同じ数え方です。')+note}),
    el('div',{class:'rough-ai-acts'},openButton(a.open||'/reports/'))));
 }
 // 勤怠の傾向 (rough-attendance.js; 管理者権限以上 only): the people at the top in words, the table, and the button to
 // 集計レポート's 「勤怠」 tab, where everyone is side by side (2026-12-14 本人「集計を取るものなんだから」).
 const san=x=>x.who+'さん';
 const offParts=(x,ga)=>[x.absent?'当日欠勤'+(ga?'が':'')+x.absent+'回':'',x.noshow?'無断欠勤'+(ga&&!x.absent?'が':'')+x.noshow+'回':''].filter(Boolean).join('・');
 const ATT_SAID={off:r=>san(r[0])+'です。シフト'+r[0].days+'日のうち、'+offParts(r[0],true)+'（欠勤の割合'+pct(r[0].offRate)+'）。'+(r[1]?'次は'+san(r[1])+'で、'+r[1].days+'日のうち'+offParts(r[1])+'（'+pct(r[1].offRate)+'）です。':''),
  late:r=>san(r[0])+'が'+r[0].late+'回（合計'+r[0].lateMin+'分）'+(r[1]?'、次が'+san(r[1])+'の'+r[1].late+'回（合計'+r[1].lateMin+'分）':'')+'です。',
  sub:r=>r.slice(0,2).map(x=>san(x)+'が'+x.subLate+'回').join('、')+'です。'};
 const ATT_NONE={off:'当日欠勤・無断欠勤はありません。',late:'遅刻はありません。',sub:'シフト提出の遅れはありません。'};
 // The number columns' heads on two lines, so the names and every number fit in the card's width (2026-12-14 本人「はみ出してる」).
 const ATT_COLS={off:[['当日\n欠勤',x=>x.absent+'回'],['無断\n欠勤',x=>x.noshow+'回'],['欠勤の\n割合',x=>pct(x.offRate)]],
  late:[['遅刻',x=>x.late+'回'],['合計',x=>x.lateMin+'分']],sub:[['シフト提出\nの遅れ',x=>x.subLate+'回'],['シフト提出\n後の変更',x=>x.subFix+'回']]};
 const attButton=()=>{const s=screen('/reports/');return s?button(s.name+'を開く',()=>{setOpen(false);location.hash=s.href+(s.href.includes('?')?'&':'?rough=1&')+'tab=attendance';}):'';};
 function attendanceCard(a){
  const r=a.rows,when=a.period.label+'（'+span(a.period)+'）';
  const said=a.what==='person'?san(r[0])+'の'+when+'の勤怠です。':a.what==='sub'&&!a.submit?'シフトの提出を使っていないので、遅れは数えていません。':r.length?ATT_SAID[a.what](r):when+'に、'+ATT_NONE[a.what];
  const table=a.what==='person'?grid(['項目',a.period.label],trendRows(r[0]).map(([k,v])=>[cell(k),cell(v,true)]))
   :r.length?grid(['スタッフ',...ATT_COLS[a.what].map(([h])=>h)],r.map(x=>[el('th',{scope:'row',style:'padding:4px 6px;border-bottom:1px solid var(--border);text-align:left;font-weight:400;white-space:nowrap'},x.who),...ATT_COLS[a.what].map(([,f])=>cell(f(x),true))])):'';
  return bubble('ai',el('p',{text:said}),
   el('div',{class:'rough-ai-card'},a.what==='person'?el('p',{style:'margin:0 0 4px;font-weight:600'},r[0].who):'',table,
    el('p',{class:'rough-ai-sub',text:when+'で数えました（今日は入りません）。集計レポートの「遅刻・欠勤」と同じ数え方です。承認した休暇は数えません。'}),
    el('div',{class:'rough-ai-acts'},attButton())));
 }
 // 「なぜ減った？」: the reason is not guessed; the numbers that moved are shown, from the same parts as the reports.
 const REASON_ROWS=[['sales','売上','money'],['done','作業完了','count'],['avg','平均単価','money'],['booked','新しい予約','count'],['cancelN','キャンセル','count'],['collected','入金','money'],['spent','経費','money'],['staff','人件費','money'],['profit','利益','money']];
 function reasonCard(a){
  const f=a.period.figures,g=a.prev.figures,val=(v,k)=>v==null?'—':k==='money'?signed(v):v+'件';
  const diff=(x,y,k)=>x==null||y==null?'—':Math.abs(x-y)<0.005?'±0':(x>y?'+':'−')+(k==='money'?money(Math.abs(round2(x-y))):Math.abs(x-y)+'件');
  return bubble('ai',el('p',{text:'理由までは分かりません。'+a.period.label+'（'+span(a.period)+'）と'+a.prev.label+'（'+span(a.prev)+'）の数字を並べます。太字が動いた数字です。'}),
   el('div',{class:'rough-ai-card'},grid(['項目',a.period.label,a.prev.label,'差'],REASON_ROWS.map(([k,label,kind])=>{const moved=f[k]!=null&&g[k]!=null&&Math.abs(f[k]-g[k])>=0.005;
     return [cell(label,false,moved),cell(val(f[k],kind),true,moved),cell(val(g[k],kind),true),cell(diff(f[k],g[k],kind),true,moved)];})),
    el('p',{class:'rough-ai-sub',text:'売上＝作業完了の件数×平均単価です。集計レポートと同じ計算です。'}),
    el('div',{class:'rough-ai-acts'},openButton('/reports/'))));
 }
 // シフト (rough-ai-shift.js): the draft to hand in, one person's, everyone's and who has not handed in. The part asked about first,
 // then the whole it is in, each with one line of what the data says. A long table scrolls inside itself, heads and names kept.
 const shiftLink=href=>el('a',{class:'rough-side rough-chat-refopen',href,text:'勤怠管理で開く',onclick:()=>setOpen(false)});
 const shiftGrid=(heads,rows)=>{const g=grid(heads,rows);g.className='rough-ai-shifts';return g;};
 const td=(text,cls='')=>el('td',{class:cls,text}),th=(text,cls='')=>el('th',{scope:'row',class:cls,text});
 // 8–17, 7:30–16:30: the week's table has seven of them side by side.
 const tight=x=>x.shift?timeText(x.shift).replace(/:00/g,''):x.text;
 const refBox=(name,state,...body)=>el('div',{class:'rough-chat-ref rough-ai-ref'},el('div',{class:'rough-chat-reftop'},icon('calendar-alt'),el('strong',{text:name}),state||''),...body);
 const offCls=x=>x.shift?'':'is-off';
 function wholeShift(w,first=''){
  if(w.kind==='weeks')return shiftGrid(['週',...w.rows[0].cells.map(x=>dayShort(x.day).replace(/.*（(.)）/,'$1'))],w.rows.map(r=>[th(dayShort(r.week).replace(/（.）/,'')+'〜'),...r.cells.map(x=>td(tight(x),offCls(x)))]));
  // The person asked about on top, the others in the order of 勤怠管理.
  const rows=first?[...w.rows.filter(r=>r.who===first),...w.rows.filter(r=>r.who!==first)]:w.rows;
  return shiftGrid(['スタッフ',...w.dates.map(dayShort)],rows.map(r=>[th(r.who,r.who===first?'is-one':''),...r.cells.map(x=>td(tight(x),offCls(x)))]));
 }
 const tipLine=t=>t?el('p',{class:'rough-ai-tip',text:t}):'';
 function shiftCard(a){
  if(a.what==='text')return bubble('ai',el('p',{text:a.text}),a.choices?.length?el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},...a.choices.map(c=>button(c.label,()=>submit(c.say)))):'');
  const range=dayShort(a.from)+'〜'+dayShort(a.to),whole=(first)=>[head('全体：'+(a.whole.kind==='weeks'?'4週間':range)),wholeShift(a.whole,first),tipLine(a.wholeTip)];
  if(a.what==='team')return bubble('ai',el('p',{text:range+'のシフトです。'}),refBox('シフト','',wholeShift(a.whole),tipLine(a.wholeTip),shiftLink(WEEK_HREF(who.role,'',a.from))));
  if(a.what==='missing'){const n=a.list.length;
   return bubble('ai',el('p',{text:n?range+'のシフトが未提出のスタッフは、'+a.asked+'人中'+n+'人です。':range+'のシフトは、'+a.asked+'人全員が提出済みです。'}),
    el('p',{text:'提出の締め切り：'+a.close+(a.late&&n?'（過ぎています）':'')}),
    refBox('シフトの提出','',n?head('未提出のスタッフ：'+n+'人'):'',n?shiftGrid(['スタッフ','出勤の予定'],a.list.map(x=>[th(x.who),td(x.n+'日')])):'',tipLine(a.tip),...whole(),shiftLink(SUBMIT_HREF(who.role))));}
  const own=a.who===who.me,name=own?'あなた':a.who+'さん',one=a.day&&a.cells.find(x=>x.day===a.day);
  return bubble('ai',el('p',{text:one?name+'の'+dayShort(one.day)+'は、'+(one.shift?timeText(one.shift):one.text)+'です。':name+'の'+range+'のシフトは、出勤'+a.sum.n+'日・'+hoursText(a.sum.h)+'です。'}),
   refBox('シフト','',head(a.who),shiftGrid(['日','シフト'],a.cells.map(x=>[th(dayShort(x.day),x.day===a.day?'is-one':''),td((x.shift?timeText(x.shift):x.text)+(x.mark?'（'+x.mark+'）':x.ask?'（休暇の申請中）':''),offCls(x)+(x.day===a.day?' is-one':''))])),tipLine(a.tip),...whole(a.who),shiftLink(WEEK_HREF(who.role,a.who,a.day||a.from))));
 }
 // What is to be handed in, day by day, beside the 初期設定; the days that differ are marked.
 const formOf=(shut,v,def)=>shut||(!v?def?'休み希望':'休み':timeText(v));
 const sameShift=(x,y)=>(x?x.from+x.to:'')===(y?y.from+y.to:'');
 // The three columns fit the side column (264px) too: each cell has its short form there (14（月）, 8–17; app.css).
 const two=(long,short)=>[el('span',{class:'is-long',text:long}),el('span',{class:'is-short',text:short})];
 const shortTime=t=>t.replace(/:00/g,'');
 const formRows=(rows,head='提出するシフト')=>{const g=shiftGrid(['日',head,'初期設定'],rows.map(r=>{const diff=!r.shut&&!sameShift(r.after,r.before),day=dayShort(r.day),now=formOf(r.shut,r.after,r.before),def=r.shut?'—':timeText(r.before);
   const c=[th(''),td('',diff?'is-new':r.after?'':'is-off'),td('','is-off')];[[day,day.replace(/^\d+\//,'')],[now,shortTime(now)],[def,shortTime(def)]].forEach((x,k)=>c[k].replaceChildren(...two(...x)));return c;}));
  g.classList.add('is-form');g.querySelectorAll('thead th')[1].replaceChildren(...two(head,'提出'));return g;};
 function shiftDraft(a,m){
  const d=a.draft,ready=!a.missing?.length,n=a.rows.filter(r=>!r.shut&&!sameShift(r.after,r.before)).length;
  const next=ready?'こちらでよろしいですか？「はい」と答えると、私が提出します。直す所があれば書いてください（例：'+a.example+'）。':a.missing.join('・')+'を教えてください（例：'+a.example+'）。';
  return bubble('ai',a.edited?.length?'':guideLine(a.guide),el('p',{text:a.edited?.length?'直しました（'+a.edited.join('・')+'）。':a.say}),
   refBox(a.proxy?'シフトを代わりに入力':'シフトを提出','',el('div',{class:'rough-chat-refmain',text:d.who}),a.handed?el('div',{class:'rough-chat-refsub',text:'提出済みのシフトを直します。'}):'',formRows(a.rows),
    el('div',{class:'rough-chat-refsub',text:n?'初期設定から'+n+'日変えています。':'初期設定のとおりです。'}),d.note?el('div',{class:'rough-chat-refsub',text:'メモ：'+d.note}):''),
   ...(a.notes||[]).map(t=>el('p',{class:'rough-ai-sub',text:t})),
   a.long?.length&&!m.done?el('p',{class:'rough-ai-warn',text:a.long.join('・')+'は、16時間を超えています。時刻を確かめてください。'}):'',
   a.late&&!m.done?el('p',{class:'rough-ai-warn',text:'締め切り（'+a.close+'）を過ぎています。このまま提出すると、「遅れて提出」と表示されます。'}):'',
   m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):m.done?'':yesButtons(m,ready),
   m.done?'':el('p',{class:ready?'':'rough-ai-warn',text:next}));
 }
 // After it is handed in: the days as they are kept now (read again, not the draft).
 function shiftNow(ref){
  const [id,span]=ref.id.split('|'),b=shiftBook(who.me,who.role),f=b.open?.from===span?.split('~')[0]?b.form(nameOf(id)):null;
  const card=refCard(ref,who.me,who.role);
  if(f?.handed){card.classList.add('rough-ai-ref');card.querySelector('.rough-chat-refopen')?.before(formRows(f.days.map(x=>({day:x.day,shut:x.shut,before:x.def,after:x.shut?null:x.value})),'提出したシフト'));}
  return card;
 }
 // 予約の写真・動画: the screen's own strip and viewer. Nothing is said of what is in them.
 function mediaCard(a){
  if(a.refuse)return bubble('ai',el('p',{text:a.text}));
  const word=mediaWord[a.kind]||'写真・動画',own=opensBookings(who.role)?'':'（担当している予約だけを出せます）';
  if(a.vague)return bubble('ai',el('p',{text:'どの予約の'+word+'ですか。お客様の名前か受付番号を書いてください（例：〇〇さんの予約に入っている'+(a.kind==='photo'?'写真':'動画')+'を出して）。'}));
  if(a.names?.length)return bubble('ai',el('p',{text:'どのお客様ですか。'}),el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},...a.names.map(n=>button(n,()=>submit(n+'さんの予約に入っている'+(a.kind==='work'?'作業の写真':word)+'を出して')))));
  const find=no=>sampleBookings().find(b=>b.no===no);
  if(a.none){const b=find(a.none);if(!b||!maySee(b,who.me,who.role))return bubble('ai',el('p',{text:'この予約は、今は見られません'+own+'。'}));return bubble('ai',el('p',{text:b.name+' 様の予約に、'+word+'は入っていません。'+(a.other?'（'+countText(b.media||[])+'は入っています）':'')}),bookingRef(a.none),...nextStep([a.none]));}
  if(!a.nos.length)return bubble('ai',el('p',{text:'その予約は見つかりませんでした'+own+'。お客様の名前か受付番号で、もう一度書いてください。'}));
  if(a.kind==='work')return bubble('ai',el('p',{text:'作業の写真は、予約のページの「作業の写真」で見られます。'}),...a.nos.map(bookingRef),...nextStep(a.nos));
  // Drawn again later: only what this person may still see (taken off the booking since).
  const list=a.nos.map(find).filter(b=>b&&maySee(b,who.me,who.role)),total=list.flatMap(b=>mediaOf(b.media,a.kind));
  if(!list.length)return bubble('ai',el('p',{text:'この予約の'+word+'は、今は見られません'+own+'。'}));
  return bubble('ai',el('p',{text:list[0].name+' 様の'+word+'です（'+countText(total)+'）。押すと大きく見られます。'}),
   ...list.map(b=>refBoxOf(b,mediaOf(b.media,a.kind))),
   a.without?el('p',{class:'rough-ai-sub',text:'ほかの予約'+a.without+'件には、'+word+'は入っていません。'}):'',a.more?el('p',{class:'rough-ai-sub',text:'ほかにも予約があります。日付か受付番号を足すと絞れます。'}):'',...nextStep(list.map(b=>b.no)));
 }
 const refBoxOf=(b,list)=>el('div',{class:'rough-chat-ref rough-ai-ref'},el('div',{class:'rough-chat-reftop'},icon('calendar-check'),el('strong',{text:'予約'})),
  el('div',{class:'rough-chat-refmain',text:b.no+'　'+b.name+' 様'}),el('div',{class:'rough-chat-refsub',text:b.service+'　'+(b.at?when(b.at):STATE.noDate)}),
  mediaStrip(list,b.name+' 様の写真・動画'),opensBookings(who.role)?el('a',{class:'rough-side rough-chat-refopen',href:bookingHref(b.no),text:'予約を表示',onclick:()=>setOpen(false)}):'');
 // Acting for the person (2026-12-12 本人、議事録50項「基本の動き方」; the shape is rough-ai-acts.js):
 // the steps by hand from the help, 「今、私が…しますね」, the evidence (the thing, each value now and
 // after, the papers) and the person's press. Only the press writes, through the screen's own save.
 const ACT_LOOK={licence:{icon:'id-card',label:'資格',open:'資格・車両を開く'}};
 function guideLine(g){
  if(!g?.steps?.length)return '';
  return el('div',{style:'margin:0 0 6px;padding:6px 8px;border-radius:6px;background:#f3f6f4;font-size:12px;line-height:18px'},
   el('div',{class:'rough-ai-sub',text:'自分でする時は（ヘルプ「'+g.name+'」より）'}),el('ol',{style:'margin:2px 0 0;padding-left:18px'},g.steps.map(s=>el('li',{text:s}))));
 }
 function actCard(a,m){
  if(a.kind==='shift'&&a.target&&!a.unclear)return shiftDraft(a,m);
  const look=ACT_LOOK[a.kind]||{icon:'edit',label:a.title,open:'開く'};
  if(a.unclear)return bubble('ai',el('p',{text:a.hint}));
  if(!a.target)return bubble('ai',guideLine(a.guide),el('p',{text:a.text}),
   el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},...(a.choices||[]).map(c=>button(c.label,()=>submit(c.say))),openButton(a.open)));
  const d=a.draft,show=(r,v)=>!v?'':r.type==='day'?dayLong(v)+'（'+dueState(v).label+'）':v;
  const th=t=>el('th',{scope:'col',text:t,style:'padding:3px 6px;text-align:left;color:#5b6b62;font-weight:400;border-bottom:1px solid var(--border);white-space:nowrap'});
  const line=(label,before,after,changed)=>el('tr',{},el('th',{scope:'row',text:label,style:'padding:4px 6px;text-align:left;color:#5b6b62;font-weight:400;white-space:nowrap;vertical-align:top'}),
   el('td',{text:before||'—',style:'padding:4px 6px;vertical-align:top'}),
   el('td',{text:after||'未入力',style:'padding:4px 6px;vertical-align:top;font-weight:'+(changed||!after?'600':'400')+';'+(changed?'color:#1b5e20':after?'':'color:#c62828')}));
  // A value not given yet: 未入力 while it is needed, otherwise it stays as it is.
  const rows=[...a.rows.map(r=>line(r.label,show(r,r.before),show(r,r.after)||(a.missing?.length?'':show(r,r.before)),!!r.after&&r.after!==r.before)),
   ...(a.docs||[]).map(x=>line(x.label,x.before,x.after,true))];
  const evidence=el('div',{class:'rough-chat-ref',style:'max-width:none;justify-items:stretch'},
   el('div',{class:'rough-chat-reftop'},icon(look.icon),el('strong',{text:look.label})),
   el('div',{class:'rough-chat-refmain',text:d.who?d.who+'：'+d.name:d.name}),
   el('table',{style:'width:100%;border-collapse:collapse;font-size:13px'},el('thead',{},el('tr',{},th(''),th('今'),th('直した後'))),el('tbody',{},rows)),
   el('div',{class:'rough-chat-refacts'},go(a.open,look.open)));
  const ready=!a.missing?.length;
  const next=a.missing?.length?a.missing.join('・')+'を教えてください（例：'+a.example+'）。'+(a.takesDoc&&!(a.docs||[]).length?a.takesDoc+'の写真を付けると、一緒に保存します。':'')
   :'こちらでよろしいですか？「はい」と答えると、私が'+a.commit+'します。'+(a.takesDoc?'番号や'+a.takesDoc+'の写真も、ここで直せます。':'');
  return bubble('ai',a.edited?.length?'':guideLine(a.guide),el('p',{text:a.edited?.length?'直しました（'+a.edited.join('・')+'）。':a.say}),evidence,
   m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):
   m.done?'':yesButtons(m,ready),
   m.done?'':el('p',{class:ready?'':'rough-ai-warn',text:next}));
 }
 // The yes (「いいよ」 or はい) came back checked once more: the AI does it with the screen's own save
 // (ACT_SAVE; a task as 社内チャット gives it; an expense into the screen's 経費を追加 window, whose last press
 // stays the person's). Nothing is written before this. Afterwards (2026-12-12 本人 手順5): 「今こう
 // なりました」, the thing as it is now (drawn from the data, not the draft), the link to its row, and 取り消す.
 const LINK={licence:['/licenses/',r=>'id='+encodeURIComponent(r.id),'スタッフの資格でこの行を開く'],task:['/chat/',r=>{const t=taskById(r.id);return t?'room='+encodeURIComponent(t.room)+'&board=tasks':'';},'社内チャットで開く'],
  expense:['/expenses/',r=>'id='+encodeURIComponent(r.id),'経費の画面で開く']};
 const pageLink=ref=>{const l=LINK[ref.type],s=l&&screen(l[0]);return s?el('a',{class:'rough-side rough-chat-refopen',href:s.href+(s.href.includes('?')?'&':'?rough=1&')+l[1](ref),text:l[2],onclick:()=>setOpen(false)}):'';};
 function doIt(d,m){
  const a=d.answer,me=who.me;
  if(a.job==='act'){const file=a.draft.file?docFiles.get(a.draft.file)||null:null,r=ACT_SAVE[a.kind]?.(m.answer.draft,me,who.role,file)||{ok:false,reason:'保存できませんでした。'};
   if(!r.ok){m.answer={ok:false,reason:r.reason};return;}
   const said=a.kind==='shift'?(a.proxy?a.draft.who+'さんのシフトを代わりに入力しました':a.late?'遅れて提出しました':'提出しました'):'保存しました',now='今の内容はこちらです。';
   m.result={ref:r.ref,before:r.before,said:a.kind!=='shift'?'保存が完了しました。'+now:a.proxy?a.draft.who+'さんのシフトの入力が完了しました。'+now:'提出が完了しました。'+(a.late?'締め切りを過ぎているため、「遅れて提出」と表示されます。':now)};asks(m,a.kind,m.answer.draft);toast(said);}
  else if(a.job==='task'){const self=solo()||a.draft.who===me,t=m.answer.draft;
   const made=giveTasks({text:t.text,due:t.due,people:[solo()?'':t.who],room:t.room||roomFor(me,t.who),by:solo()?'':me});
   m.result={ref:{type:'task',id:made[0].id},said:self?'タスクの追加が完了しました。今の内容はこちらです。':'依頼が完了しました。社内チャットにも届いています。'};asks(m,'task',t);toast(self?'タスクにしました':t.who+'さんに頼みました');}
  else if(a.job==='expense'){m.result={waiting:true};
   openExpenseDraft(m.answer.draft,me,x=>{m.result={ref:{type:'expense',id:x.id},said:sendWord(x.pay)+'が完了しました。今の内容はこちらです。'};asks(m,'expense',{...m.answer.draft,kind:x.kind});keep();paint();});}
  d.done=true;m.done=true;
 }
 // The next thing asked under a result; the same words are not asked twice running.
 function asks(m,type,draft,undone=false){
  const q=askNext(type,m.result.ref,draft,who.me,who.role,undone,talk().map(x=>x.result?.ask?.kind).filter(Boolean)),was=talk().filter(x=>x!==m&&x.result?.ref).at(-1);
  if(q&&q.text!==was?.result.ask?.text)m.result.ask=q;
 }
 function undo(m){
  const last=talk().filter(x=>x.result?.ref&&!x.result.undone).at(-1);
  if(!last){m.answer={ok:false,reason:'取り消すものがありません。'};return;}
  const r=ACT_UNDO[last.result.ref.type]?.(last.result.ref,last.result.before,who.me,who.role)||{ok:false,reason:'これは、ここでは取り消せません。'};
  if(!r.ok){m.answer={ok:false,reason:r.reason};return;}
  const type=last.result.ref.type;
  last.result.undone=true;m.result={ref:last.result.ref,undone:true,said:'取り消しが完了しました。'+({task:'タスクは削除されています。',shift:r.handed?'前に提出した内容に戻っています。':'まだ提出していない状態に戻っています。'}[type]||'前の内容に戻っています。')};
  // What was taken back stays with the turn: 「16日を休みにして」 next starts from it (rough-ai-core.js).
  m.answer={...m.answer,kind:type,draft:last.answer.draft};asks(m,type,last.answer.draft,true);m.done=true;toast('取り消しました');
 }
 function resultCard(a,m){
  const r=m.result;
  if(!r)return bubble('ai',el('p',{text:'少し待ってください…'}));
  if(r.waiting)return bubble('ai',el('p',{text:'経費の「新規追加」に入れて開きました。内容を確かめて、最後の「'+sendWord(m.answer.draft?.pay)+'」を押してください。'}));
  const gone=r.undone&&r.ref.type==='task';
  return bubble('ai',el('p',{text:r.said}),gone?'':r.ref.type==='shift'?shiftNow(r.ref):refCard(r.ref,who.me,who.role),
   gone?'':el('p',{class:'rough-ai-sub',text:'念のため、リンクを開いて内容をご確認ください。'}),
   el('div',{class:'rough-ai-acts',style:'justify-content:flex-start;align-items:center;flex-wrap:wrap'},gone?'':pageLink(r.ref),
    !r.undone&&canUndo(r.ref,who.me,who.role)?button('取り消す',()=>submit('取り消して')):''),
   ...(r.ask?[el('p',{text:r.ask.text}),r.ask.say&&m===talk().at(-1)?el('div',{class:'rough-ai-acts',style:'justify-content:flex-start'},button(r.ask.label,()=>submit(r.ask.say))):'']:[]));
 }
 function paint(){
  if(!who)return;
  const hello=bubble('ai',el('p',{text:'スキマくんAIです。'+(aiTestAvailable?'':'（この公開ページでは動きません。このMacで開いた版で動きます）')+'次のことができます。'}),
   el('ul',{class:'rough-ai-jobs'},jobsFor(who.role).map(([,name,example])=>el('li',{},el('strong',{text:name}),el('span',{text:example})))),
   el('p',{class:'rough-ai-sub',text:'保存・変更・依頼は、下書きを見せて「こちらでよろしいですか」とお聞きします。「はい」と答えると、私が行います。'}));
  const asked=m=>bubble('me',m.text?el('p',{text:m.text}):'',m.photo?el('p',{class:'rough-ai-sub',text:(m.doc||'領収書')+'の写真：'+m.photo}):'');
  feed.replaceChildren(hello,...talk().flatMap(m=>[asked(m),card(m)]),busy?bubble('ai',el('p',{class:'rough-ai-thinking',text:busy==='photo'?'領収書を読んでいます…（30秒ほどかかります）':'考えています…（はじめの1回は30秒ほどかかります）'})):'');
  feed.scrollTop=feed.scrollHeight;
  // An answer longer than the window (シフト・写真) is read from its beginning: the request that asked for it goes to the top. One that fits is shown to its end (the next step).
  if(!busy&&['shift','media'].includes(talk().at(-1)?.answer?.job)&&feed.lastElementChild.offsetHeight+24>feed.clientHeight){const q=[...feed.querySelectorAll('.rough-ai-msg.is-me')].at(-1);if(q)feed.scrollTop=Math.min(feed.scrollTop,q.offsetTop-feed.offsetTop-8);}
 send.disabled=!!busy;attach.disabled=!!busy;
  // With an act's draft open, the photo is its paper (証書), not a receipt.
  const doc=acting()?.takesDoc||'領収書';attach.title=doc+'の写真を付ける';attach.setAttribute('aria-label',doc+'の写真を付ける');
 }
 // 日時を確定 in the talk (rough-ai-date.js): a press on that turn, or a message read as its answer. No AI is asked.
 // The turn moved on from is closed (its buttons go), as is any other turn still open on the same booking.
 const repaint=()=>document.querySelector('.rough-refresh')?.click();
 function dateTurn(m,said,next){
  const no=m.date.no;for(const x of talk())if(x.date&&x.date.no===no&&!x.date.closed)x.date.closed=true;
  talk().push({text:said,answer:{ok:true,job:'date',nos:[no]},date:next,done:true});keep();paint();
 }
 function dateGo(m,act,at,said){
  if(busy||m.date.closed||!who)return;
  if(act==='keep')return dateTurn(m,said,{no:m.date.no,step:'stop',say:'承知しました。日時は確定したままです。'});
  const next=moveDate(m.date,act,who.role,repaint,at);if(!next)return;
  dateTurn(m,said,next);if(act==='pick')m.date.closed=at;if((act==='undo'||act==='undoAll')&&next.step==='pick')for(const x of talk())if(x.date?.step==='done'&&x.date.no===next.no)x.date.closed='undone';
  keep();paint();
 }
 // A message typed while such a turn is the last one: true when it was its answer.
 function dateSaid(m,text){
  const r=readDate(m.date,text);if(!r)return false;
  if(r.act)dateGo(m,r.act,r.at||'',text);
  else if(r.again)dateTurn(m,text,againDate(m.date,r.say));
  else{dateTurn(m,text,{no:m.date.no,step:'stop',say:r.say});if(r.open){setOpen(false);location.hash=r.open;}}
  return true;
 }
 // said: a choice pressed in an answer (sent as if typed); otherwise what is in the box.
 // on: the draft whose はい was pressed (two drafts may both be open).
 async function submit(said='',on=null){
  const text=said||box.value.trim(),file=said?null:photo;if((!text&&!file)||busy||!who)return;
  // The turn before goes with the request, so 「違う」 and the details after a choice are read with it.
  // (A question back about a draft is not a turn of its own: the draft it asked about is.)
  const before=on||talk().filter(x=>x.answer?.ok&&!x.answer.unclear).at(-1),prev=before?{text:before.text,answer:before.answer,done:!!before.done,asked:!!before.result?.ask}:null;
  if(!on&&!file&&before?.date&&!before.date.closed&&dateSaid(before,text)){if(!said){box.value='';fit();}box.focus();return;}
  // 「はい」 to 「こちらも更新しますか？」 is that request.
  const say=!on&&!file&&before?.result?.ask?.say&&YES.test(text)?before.result.ask.say:text;
  // A photo with an act's draft open is its paper: kept here, not read by the AI.
  const act=file?acting():null,doc=act?file.name:'';if(doc)docFiles.set(doc,file);
  const m={text,...(file?{photo:file.name}:{}),...(act?{doc:act.takesDoc}:{})};talk().push(m);if(!said){box.value='';setPhoto(null);}busy=file&&!act?'photo':true;paint();
  const image=file&&!act?await shrink(file):'';
  m.answer=file&&!act&&!image?{ok:false,reason:'写真を読み込めませんでした。JPEGかPNGの写真を選んでください。'}:await ask(say,who.me,image,prev,who.role,doc).catch(e=>{console.error(e);return {ok:false,reason:'うまく答えられませんでした。もう一度書いてください。'};});
  // Yes to a draft: the AI does it; 取り消して: the screen's own undo of what was just done.
  if(m.answer.ok&&m.answer.confirmed&&before)doIt(before,m);
  else if(m.answer.ok&&m.answer.job==='undo')undo(m);
  // A changed draft takes the place of the one before it (that one keeps no buttons).
  if(m.answer.ok&&m.answer.edited?.length&&before&&!before.done)before.done='replaced';
  // The bookings shown stand still for a date the customer has wished for: it can be decided here.
  const nos=m.answer.ok&&(m.answer.job==='booking'||m.answer.job==='media')?ownNos(m.answer).length?ownNos(m.answer):m.answer.none?[m.answer.none]:[]:[];
  if(nos.length){const d=startDate(shownOf(nos),who.role);if(d)m.date=d;}
  busy=false;keep();paint();box.focus();
 }
 // Called on every page: shown on the new screens only, for the signed-in person.
 return next=>{
  root.hidden=!next;
  if(!next){setOpen(false,true);launcher.remove();return;}
  if(!launcher.isConnected)document.body.append(launcher);settle();
  who=next;if(open)paint();
  if(!open&&(()=>{try{return sessionStorage.getItem(DOCK_KEY)==='1';}catch{return false;}})()){setDock(true);setOpen(true);}
  // ?ai=1 (the 「スキマくんAIに聞く」 link of a report mail) opens the window once; the flag is then taken off the
  // address, so closing it, reloading or moving on does not open it again.
  const [path,q='']=location.hash.split('?'),query=new URLSearchParams(q);
  if(query.get('ai')==='1'){query.delete('ai');history.replaceState(history.state,'',location.pathname+location.search+path+(query.size?'?'+query:''));requestAnimationFrame(()=>setOpen(true));}
 };
}

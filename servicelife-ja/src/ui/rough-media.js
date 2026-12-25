// Stand-ins for the photos and videos a customer sends with the booking form.
// The draft has no real media, so each one is a small drawing; a "video" is
// the same drawing slowly panning, with a play bar. Nothing is loaded from outside.
import {el,button,icon,tileIcon} from './elements.js';
import {openViewer,dataBlob} from './rough-viewer.js';

// The SVG namespace, read from a parsed element (no address written in the code).
const NS=Object.assign(document.createElement('div'),{innerHTML:'<svg></svg>'}).firstChild.namespaceURI;
const s=(tag,attrs={},...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));for(const c of kids.flat())if(c)n.append(c);return n;};
const R=(x,y,w,h,fill,extra={})=>s('rect',{x,y,width:w,height:h,fill,...extra});
const line=(x1,y1,x2,y2,stroke='#00000033',w=1)=>s('line',{x1,y1,x2,y2,stroke,'stroke-width':w});
const box=(x,y,w,h)=>[R(x,y,w,h,'#c49a6c',{stroke:'#8d6a44','stroke-width':1}),R(x+w/2-3,y,6,h*0.35,'#e2c79c'),line(x,y+h*0.35,x+w,y+h*0.35,'#8d6a4466')];
const OBJECTS={
 sofa:()=>[R(26,44,108,22,'#6d86a3',{rx:5}),R(30,60,100,24,'#7c95b2',{rx:4}),R(20,54,16,32,'#5f7896',{rx:4}),R(124,54,16,32,'#5f7896',{rx:4}),line(80,62,80,84,'#00000022'),R(28,86,4,6,'#3d3d3d'),R(128,86,4,6,'#3d3d3d')],
 boxes:()=>[...box(28,58,44,32),...box(76,62,40,28),...box(46,30,38,28),...box(118,70,24,20)],
 fridge:()=>[R(58,14,44,82,'#e8ecef',{stroke:'#9aa5ad',rx:3}),line(58,44,102,44,'#9aa5ad'),R(94,22,3,14,'#9aa5ad'),R(94,52,3,22,'#9aa5ad'),...box(110,66,30,24)],
 mattress:()=>[s('polygon',{points:'40,90 64,22 104,22 82,90',fill:'#f4f1e8',stroke:'#b9b2a0'}),line(52,56,92,56,'#b9b2a066'),line(46,73,87,73,'#b9b2a066'),line(58,39,97,39,'#b9b2a066'),...box(108,66,34,24)],
 desk:()=>[R(24,52,88,8,'#a07850'),R(28,60,6,30,'#7d5c3b'),R(102,60,6,30,'#7d5c3b'),R(40,36,30,16,'#2f3a45',{rx:1}),R(52,52,6,0,'#000'),R(116,54,22,22,'#4a5866',{rx:3}),R(118,76,18,4,'#3d3d3d'),R(126,80,3,10,'#3d3d3d')],
 wardrobe:()=>[R(44,12,72,80,'#9b6b43',{stroke:'#6e4a2c'}),line(80,12,80,92,'#6e4a2c'),R(74,46,3,10,'#e0c48f'),R(83,46,3,10,'#e0c48f'),...box(120,66,24,24)],
 bed:()=>[R(22,58,116,22,'#d9d4c7',{rx:3}),R(22,44,12,40,'#8c6a48'),R(126,52,12,32,'#8c6a48'),R(36,52,28,10,'#ffffff',{rx:4}),R(64,54,62,8,'#9db4c9',{rx:2})],
 aircon:()=>[R(36,18,88,26,'#f6f7f8',{stroke:'#aeb6bd',rx:4}),line(42,36,118,36,'#aeb6bd'),line(42,40,118,40,'#aeb6bd'),R(108,24,8,3,'#4caf50'),s('path',{d:'M124 30 q16 4 16 30',stroke:'#aeb6bd',fill:'none','stroke-width':2})],
 stairs:()=>[s('polygon',{points:'20,92 20,78 50,78 50,64 80,64 80,50 110,50 110,36 140,36 140,92',fill:'#b9a888',stroke:'#8f7f63'}),R(132,8,6,30,'#6d6d6d')],
 room:()=>[R(10,58,52,16,'#6d86a3',{rx:3}),R(12,70,48,16,'#7c95b2',{rx:3}),...box(70,64,30,24),...box(102,70,24,18),...box(84,44,24,20),R(130,26,22,64,'#e8ecef',{stroke:'#9aa5ad'})]};
const LABELS={sofa:'ソファ',boxes:'段ボール',fridge:'冷蔵庫',mattress:'マットレス',desk:'机と椅子',wardrobe:'洋服だんす',bed:'ベッド',aircon:'エアコン',stairs:'玄関の階段',room:'部屋全体'};

// One picture. A video pans across the same kind of picture.
function picture(m,moving){
 // One added by the business (予約を作る): the photo itself, whole. A video is kept by its name in this sample, as the page plays no files.
 if(!m.subject)return s('svg',{viewBox:'0 0 160 120',role:'img','aria-label':(m.kind==='video'?'動画':'写真')+'：'+m.name},R(0,0,160,120,m.src?'#eceff1':'#455a64'),m.src?s('image',{href:m.src,width:160,height:120,preserveAspectRatio:'xMidYMid meet'}):null);
 const scene=s('g',moving?{class:'rough-media-pan'}:{},R(0,0,160,92,'#ece6db'),R(0,92,160,28,'#c8b494'),line(0,92,160,92,'#a8946f',2),R(118,10,30,26,'#cfe3f0',{stroke:'#b8a98f'}),...OBJECTS[m.subject]());
 return s('svg',{viewBox:'0 0 160 120',role:'img','aria-label':(m.kind==='video'?'動画':'写真')+'：'+LABELS[m.subject]},scene);
}
export const mediaName=(m,i)=>(m.kind==='video'?'動画':'写真')+(i+1)+'：'+(LABELS[m.subject]||m.name);
// The photo and video marks: small green tiles (local PNG files next to the other icons).
const kindIcon=k=>tileIcon(k,28);
// Photos and videos as an icon and a count each; a press opens the viewer at the first of that kind.
export function mediaCounts(list,open){
 const kinds=[['photo','写真','枚'],['video','動画','本']].map(([k,word,unit])=>[k,word,unit,list.filter(m=>m.kind===k).length]).filter(x=>x[3]);
 return el('span',{class:'rough-media-kinds'},kinds.map(([k,word,unit,n])=>button([kindIcon(k),el('span',{text:'×'+n})],()=>open(list.findIndex(m=>m.kind===k)),{class:'rough-media-kind','aria-label':word+' '+n+unit+'を見る',title:word+' '+n+unit})));
}
export const mediaText=list=>{const p=list.filter(m=>m.kind==='photo').length,v=list.length-p;return [p?'写真 '+p+'枚':'',v?'動画 '+v+'本':''].filter(Boolean).join('・')||'なし';};

function thumb(m,i,open,on=false){
 return el('button',{type:'button',class:'rough-media-thumb'+(on?' is-on':''),'aria-label':mediaName(m,i)+'を開く',title:mediaName(m,i),onclick:()=>open(i)},picture(m,false),
  m.kind==='video'?el('span',{class:'rough-media-play','aria-hidden':'true'},el('span',{},icon('play'))):null,
  el('span',{class:'rough-media-badge',text:m.kind==='video'?['動画',m.length].filter(Boolean).join(' '):'写真'}));
}
// The customer's photos and videos as a row of thumbnails; each opens a viewer.
export function mediaStrip(list,title){
 if(!list.length)return el('p',{class:'rough-bk-later',text:'写真・動画は送られていません。'});
 return el('div',{class:'rough-media',role:'group','aria-label':title},list.map((m,i)=>thumb(m,i,x=>mediaDialog(list,x))));
}
// The big picture beside a form (mediaPanel): arrows to the next and previous ones, a swipe on touch screens, the ← → keys,
// and the thumbnails in a column on the left. A press on it opens the viewer of every screen (rough-viewer.js).
function mediaViewer(list){
 let at=0;
 const many=list.length>1,stage=el('div',{class:'rough-media-stage is-open',title:'押すと大きく見られます'}),count=el('span',{class:'rough-media-count','aria-live':'polite'});
 const controls=el('div'),strip=el('div',{class:'rough-media is-rail'});
 const go=d=>{at=(at+d+list.length)%list.length;paint();};
 const arrow=(d,label,ic)=>button(icon(ic),()=>go(d),{class:'rough-media-arrow is-'+(d<0?'prev':'next'),'aria-label':label,title:label});
 // The play controls sit on the picture, so a video keeps the same frame size as a photo.
 const big=el('div',{class:'rough-media-big'},stage,controls,...(many?[arrow(-1,'前へ','chevron-left'),arrow(1,'次へ','chevron-right'),count]:[]));
 const view=el('div',{class:'rough-media-view'},big);
 let x0=null,swiped=false;
 big.addEventListener('pointerdown',e=>{swiped=false;x0=e.target.closest('button')?null:e.clientX;});
 big.addEventListener('pointerup',e=>{if(x0==null)return;const dx=e.clientX-x0;x0=null;if(many&&Math.abs(dx)>40){swiped=true;go(dx<0?1:-1);}});
 big.addEventListener('pointercancel',()=>{x0=null;});
 stage.addEventListener('click',()=>{if(!swiped)mediaDialog(list,at);});
 function paint(){
  const m=list[at],inStrip=strip.contains(document.activeElement);
  view.classList.remove('is-paused');
  stage.replaceChildren(picture(m,m.kind==='video'));
  count.textContent=(at+1)+' / '+list.length;
  controls.replaceChildren(...(m.kind==='video'?[playBar(m,view)]:[]));
  strip.replaceChildren(...list.map((x,i)=>thumb(x,i,j=>{at=j;paint();},i===at)));
  if(inStrip)strip.children[at].focus();
 }
 paint();
 const root=el('div',{class:'rough-media-inline'},strip,view);
 root.addEventListener('keydown',e=>{if(many&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.target.closest('input,textarea,select')){e.preventDefault();e.stopPropagation();go(e.key==='ArrowLeft'?-1:1);}});
 return root;
}
// 一時停止 and the bar of a sample video; view is the node it stops (is-paused).
const playBar=(m,view)=>el('div',{class:'rough-media-controls'},button([icon('pause'),' 一時停止'],e=>{const p=view.classList.toggle('is-paused');e.currentTarget.replaceChildren(icon(p?'play':'pause'),p?' 再生':' 一時停止');}),el('div',{class:'rough-media-bar'},el('i')),el('span',{text:m.length||''}));
// The file of a photo: what was added here, or the drawing of a sample made into a JPEG.
async function photoFile(m){
 if(m.src)return dataBlob(m.src);
 const pic=picture(m,false);pic.setAttribute('width','1280');pic.setAttribute('height','960');
 const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(pic));});
 const c=document.createElement('canvas');c.width=1280;c.height=960;c.getContext('2d').drawImage(img,0,0,1280,960);
 return new Promise(ok=>c.toBlob(ok,'image/jpeg',.9));
}
// One page of the viewer, also among the files of a customer (rough-customers-detail.js).
export const mediaPage=(m,title)=>{const film=m.kind==='video';return {name:title,type:film?'動画':'写真',page:()=>el('div',{class:'rough-doc-page rough-doc-a4 rough-viewer-pic'},picture(m,film)),
 ...(film?{print:false}:{file:()=>photoFile(m)}),
 ready:film&&m.subject?main=>{main.classList.add('rough-media-view');main.append(playBar(m,main));}:null};};
// Photos and videos in the viewer of every screen (rough-viewer.js). label: its name, side: what is said beside it.
// A video is only its name in this sample, so there is no file to keep or to print.
export function openMedia(list,start,{label=mediaName,side=null}={}){
 openViewer(list.map((m,i)=>mediaPage(m,label(m,i))),
 {at:start,side,tip:list.some(m=>m.subject)?'見本の写真・動画です。\nお客様が送った写真・動画の代わりに、絵（動画は動く絵）を表示しています。':''});
}
export const mediaDialog=(list,start)=>openMedia(list,start);
// The photos in one small slider and the videos in another, so ten of them still take two places.
// The ones behind show as a stack, the arrows look through them in place, and a press on the picture
// opens the big viewer of that kind at that one.
export function mediaStack(list,title){
 if(!list.length)return el('p',{class:'rough-bk-later',text:'写真・動画は送られていません。'});
 const kinds=[list.filter(m=>m.kind==='photo'),list.filter(m=>m.kind==='video')].filter(x=>x.length);
 return el('div',{class:'rough-media-bundles',role:'group','aria-label':title},kinds.map(x=>oneStack(x)));
}
function oneStack(list){
 let at=0;
 const frame=el('button',{type:'button',class:'rough-media-stackpic',onclick:()=>mediaDialog(list,at)}),count=el('span',{class:'rough-media-stackcount','aria-live':'polite'});
 const paint=()=>{const m=list[at];
  frame.replaceChildren(...[picture(m,false),m.kind==='video'?el('span',{class:'rough-media-play','aria-hidden':'true'},el('span',{},icon('play'))):null,m.kind==='video'?el('span',{class:'rough-media-badge',text:m.length||'動画'}):null].filter(Boolean));
  frame.setAttribute('aria-label',mediaName(m,at)+'を大きく見る');frame.title=mediaName(m,at)+'（押すと大きく見られます）';count.textContent=(at+1)+' / '+list.length;};
 const go=d=>{at=(at+d+list.length)%list.length;paint();};
 const many=list.length>1,what=list[0].kind==='video'?'動画':'写真';paint();
 return el('div',{class:'rough-media-bundle'},
  el('div',{class:'rough-media-stack'+(many?' is-many':'')},frame,...(many?[button(icon('chevron-left'),()=>go(-1),{class:'rough-media-stackarrow is-prev','aria-label':'前の'+what,title:'前へ'}),button(icon('chevron-right'),()=>go(1),{class:'rough-media-stackarrow is-next','aria-label':'次の'+what,title:'次へ'}),count]:[])),
  el('span',{class:'rough-media-stacktext',text:mediaText(list)}));
}
// The photos and videos beside a form: one big picture to look at while filling it in.
export function mediaPanel(list,title){
 if(!list.length)return el('p',{class:'rough-bk-later',text:'写真・動画は送られていません。'});
 const node=mediaViewer(list);node.setAttribute('role','group');node.setAttribute('aria-label',title);return node;
}

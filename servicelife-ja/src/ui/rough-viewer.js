import {el,button,icon} from './elements.js';
import {documentLink} from '../core/local-files.js';
import {docLightbox} from './rough-bookings-view.js';
import {toast,printDocument} from './rough-settings-view.js';
import {pdfMark} from './rough-files.js';

// One way to open a paper, a photo or a video on every screen (2026-12-25 本人「PDF・写真・動画の開き方は、どの画面も一律で」). It is 予約一覧's
// viewer (docLightbox) with, over the page, 印刷・ダウンロード・別のタブで開く, ‹ › when there are more than one, and beside the page a white
// panel for what the paper is. The panel is Box's preview with its sidebar of versions
// (https://support.box.com/hc/en-us/articles/53133503896851-Version-dropdown-feature-in-preview-header ).
// item: {name, type:'PDF'|'写真'|'動画', page: ()=>an A4 page or a picture, file: ()=>a Blob or a promise of one (what is printed on paper, kept
// or opened in a tab), print, ready: (the node around the page)=>what is laid over it (a video's 一時停止)}. side: (at)=>node, drawn again for the item shown.
const SHAPES={down:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',tab:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',print:'<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',prev:'<path d="M15 5l-7 7 7 7"/>',next:'<path d="M9 5l7 7-7 7"/>'};
const shape=k=>{const s=el('span',{class:'rough-viewer-icon','aria-hidden':'true'});s.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+SHAPES[k]+'</svg>';return s;};
const tool=(k,label,fn)=>button([shape(k),label],fn,{class:'rough-viewer-tool rough-viewer-word'});
// The rules of the page let a file made here be opened only through a link of ours (local-files.js). The address is let go a minute later.
async function send(item,name,tab){
 let blob;try{blob=await item.file();}catch{toast('ファイルを用意できませんでした。もう一度お試しください。');return;}
 const url=URL.createObjectURL(blob),a=documentLink(el('a',tab?{target:'_blank',rel:'noopener'}:{download:name,hidden:true}),url);
 (document.querySelector('dialog[open]:last-of-type')||document.body).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function openViewer(items,{at=0,side=null,tip=''}={}){
 let node=null,on=at;
 // Drawn again in its place for the next one, or after what it shows was changed; the way back stays the button that opened it.
 const back=document.activeElement;
 function draw(n){
  on=n;const item=items[on],was=node;let page=item.page();
  if(was){was.dataset.again='1';was.close();}
  docLightbox(page,item.name,{type:item.type||'PDF',tip});
  node=[...document.querySelectorAll('dialog.rough-viewer')].at(-1);const me=node;
  const stage=node.querySelector('.rough-viewer-stage'),right=node.querySelector('.rough-viewer-right');
  node.querySelector('.rough-viewer-type').classList.add('is-plain');
  right.append(...[item.print===false?null:tool('print','印刷',()=>printDocument(node.querySelector('.rough-doc-a4'))),
   item.file?tool('down','ダウンロード',()=>send(item,item.name,false)):null,item.file?tool('tab','別のタブで開く',()=>send(item,item.name,true)):null].filter(Boolean));
  const body=el('div',{class:'rough-viewer-body'}),main=el('div',{class:'rough-viewer-main'});stage.replaceWith(body);main.append(stage);body.append(main);item.ready?.(main);
  if(items.length>1){
   node.querySelector('.rough-viewer-pages').textContent=(on+1)+' / '+items.length;
   const go=d=>draw((on+d+items.length)%items.length);
   main.append(button(shape('prev'),()=>go(-1),{class:'rough-viewer-step is-prev','aria-label':'前へ',title:'前へ'}),button(shape('next'),()=>go(1),{class:'rough-viewer-step is-next','aria-label':'次へ',title:'次へ'}));
   node.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;if(e.key==='ArrowLeft')go(-1);else if(e.key==='ArrowRight')go(1);});
   // A finger sideways goes to the next one, unless the page is enlarged and the finger moves it.
   let x0=null;
   stage.addEventListener('touchstart',e=>{x0=e.touches.length===1&&stage.scrollWidth<=stage.clientWidth+1?e.touches[0].clientX:null;},{passive:true});
   stage.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>40)go(dx<0?1:-1);});
  }
  if(side)body.append(el('aside',{class:'rough-viewer-side'},side(on)));
  node.addEventListener('close',()=>{if(!me.dataset.again)queueMicrotask(()=>back?.isConnected&&back.focus?.({preventScroll:true}));},{once:true});
  node.querySelector('.rough-viewer-tool')?.focus({preventScroll:true});
 }
 draw(at);
 return {close:()=>node.close(),show:draw,get node(){return node;},at:()=>on};
}
// The file of a photo kept in the page (its address is data:).
export const dataBlob=d=>{const [head,body]=d.split(','),bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));return new Blob([bytes],{type:head.slice(5).split(';')[0]});};
// A photo (its address is data:, as the page's own rules ask) on the viewer's sheet.
export const photoPage=src=>el('div',{class:'rough-doc-page rough-doc-a4 rough-viewer-photo'},el('img',{src,alt:'',draggable:'false'}));
// A PDF chosen in this page: the browser's rules here let no PDF be drawn inside the screen, so its name stands with the way to open it.
export const pdfPage=name=>el('div',{class:'rough-doc-page rough-doc-a4 rough-viewer-file'},pdfMark(72),el('strong',{text:name}));
// A sample paper as a real PDF, so ダウンロード and 別のタブで開く work before there are files: its words are written on a canvas.
export async function samplePdf(title,lines,toPdf){
 const c=document.createElement('canvas');c.width=1190;c.height=1684;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#1f2937';g.textAlign='center';
 g.font='700 44px sans-serif';g.fillText(title,595,150);g.font='26px sans-serif';lines.forEach((t,i)=>g.fillText(t,595,280+i*52));
 return toPdf(await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92)));
}

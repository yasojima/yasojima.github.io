// Text that can be taken from a row or a link that opens when pressed (受付番号・氏名・電話番号・住所: 「コピーしようとすると開いてしまう」).
// Dragging over it selects it and opens nothing; a double click selects all of it. So one click on such text waits a moment
// for the second one; anywhere else in the row opens at once.
import {el,button,icon} from './elements.js';
import {toast} from './rough-settings-view.js';

const WAIT=280,LINKS='a,button,[role="link"]';
const picked=node=>{const s=getSelection();return !!s&&!s.isCollapsed&&!!s.toString().trim()&&s.intersectsNode?.(node)!==false&&(node.contains(s.anchorNode)||node.contains(s.focusNode));};
const selectAll=node=>{const r=document.createRange();r.selectNodeContents(node);const s=getSelection();s.removeAllRanges();s.addRange(r);};
// A drag that ends past the last letter runs on into the cells after it: kept to the words it began in.
const keepIn=node=>{const s=getSelection();if(node?.contains(s.anchorNode)&&!node.contains(s.focusNode)){const back=s.anchorNode.compareDocumentPosition(s.focusNode)&Node.DOCUMENT_POSITION_PRECEDING;s.setBaseAndExtent(s.anchorNode,s.anchorOffset,node,back?0:node.childNodes.length);}};
// The attributes of a cell whose words can be taken.
export const TAKE={'data-take':''};
// The press of a row (open: what it does). Its own links and buttons act on their own.
export function rowPress(open){
 let wait=0;
 return {onclick:e=>{const row=e.currentTarget;clearTimeout(wait);if(e.target.closest(LINKS))return;if(picked(row))return keepIn(e.target.closest('[data-take]'));
   if(!e.target.closest('[data-take]'))return open(e);
   if(e.detail>1)return;
   wait=setTimeout(()=>{if(row.isConnected&&!picked(row))open(e);},WAIT);},
  ondblclick:e=>{const cell=e.target.closest('[data-take]');if(!cell||e.target.closest(LINKS))return;clearTimeout(wait);selectAll(cell);}};
}
// Words that act as a link (an address opening the map) and can still be taken: a button's words cannot be selected.
export function pressText(node,press){
 let wait=0;node.setAttribute('role','link');node.tabIndex=0;
 node.addEventListener('click',e=>{e.stopPropagation();clearTimeout(wait);if(picked(node))return keepIn(node);if(e.detail>1)return;if(!e.detail)return press();wait=setTimeout(()=>{if(node.isConnected&&!picked(node))press();},WAIT);});
 node.addEventListener('dblclick',e=>{e.stopPropagation();clearTimeout(wait);selectAll(node);});
 node.addEventListener('keydown',e=>{e.stopPropagation();if(['Enter',' '].includes(e.key)){e.preventDefault();press();}});
 return node;
}
// Words with a copy mark right after them (受付番号・氏名): it shows while the pointer is on them or the keyboard is on the mark, and always
// where there is no pointer. Pressing it copies the words and says so; the row under it does not open. It takes its room only while it
// shows, so nothing beside it moves. (ServiceTitan's job page has the same mark after the job number and name.)
async function copyText(text){
 try{await navigator.clipboard.writeText(text);}catch{const a=el('textarea',{style:'position:fixed;opacity:0'});a.value=text;(document.querySelector('dialog[open]')||document.body).append(a);a.select();document.execCommand('copy');a.remove();}
 toast('コピーしました');
}
// row: in a row of a list the mark is left out of the Tab order (25 rows of them); the opened page has the same words.
export const copyable=(node,text,name,{row=true}={})=>el('span',{class:'rough-copyable'},node,
 button(icon('copy'),e=>{e.preventDefault();e.stopPropagation();copyText(text);},{class:'rough-copy','aria-label':name+'をコピー',title:'コピー',...(row?{tabindex:'-1'}:{})}));

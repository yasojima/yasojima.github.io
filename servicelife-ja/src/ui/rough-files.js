// Choosing files in a window: 「＋ 添付」, then each file's mark, name and × , as in 経費 and 社内チャット's tasks. The browser's own
// input stays underneath (hidden) and keeps the files, so what reads input.files or listens to its change does not differ.
import {el,button,icon,tileIcon} from './elements.js';
import {line} from './rough-chat-parts.js';

export const pdfMark=(size=24)=>el('img',{src:new URL('./icons/doc-pdf.png',import.meta.url).href,width:String(size),height:String(size),alt:'','aria-hidden':'true'});
// A photo's mark: the one of 予約一覧 and the customer's page (tileIcon).
export const photoMark=(size=24)=>{const n=tileIcon('photo',size);n.style.flex='none';return n;};
export const isPhotoName=name=>/\.(jpe?g|png)$/i.test(name||'');
// A file that is attached: its mark (a small picture or pdfMark), its name, its size and × to take it off. open: a press on the name
// shows it; link: the name as a link of its own. Also the receipt of 経費 (rough-expenses-view.js).
export const fileItem=(mark,name,off,{size='',open=null,link=null}={})=>el('span',{class:'rough-chat-fileitem'},mark,link||(open?button(name,open,{class:'rough-chat-fileopen','aria-label':name+'を開く'}):el('span',{text:name})),size?el('small',{text:size}):null,button(line('x'),off,{class:'rough-icon-button','aria-label':name+'を外す',title:'外す'}));

// had: the name of the file that is already kept; choosing another takes its place. open(file): a press on a chosen file's name shows it.
// A kind the input does not take is left out as it is chosen, and said in red under the field it stands in (a box outside a field, as in
// MSG, says it itself). The browser's own list lets every file through.
const KIND={'application/pdf':['PDF',/\.pdf$/i],'image/jpeg':['JPEG',/\.jpe?g$/i],'image/png':['PNG',/\.png$/i],'video/mp4':['MP4',/\.mp4$/i],'video/quicktime':['MOV',/\.mov$/i]};
const takes=(input,f)=>{const all=input.accept.split(',').filter(Boolean);return !all.length||(f.type?all.includes(f.type):all.some(t=>KIND[t]?.[1].test(f.name)));};
export function fileBox(input,{had='',open=null}={}){
 const box=el('div',{class:'rough-filebox'}),shown=new Map();let kept=[],own=false,refused=false;
 const add=button([icon('plus'),had?' 差し替え':' 添付'],()=>input.click(),{class:'rough-side'});
 const put=list=>{own=true;const t=new DataTransfer();list.forEach(f=>t.items.add(f));input.files=t.files;kept=list;own=false;};
 // The picture is read as data: the app's own rules (CSP) refuse a blob: address in an image.
 const mark=f=>{if(f.type.startsWith('video/'))return el('img',{src:new URL('./icons/video-tile.png',import.meta.url).href,alt:''});if(!f.type.startsWith('image/'))return pdfMark();const pic=el('img',{alt:''});if(shown.has(f))pic.src=shown.get(f);else{const r=new FileReader();r.onload=()=>{shown.set(f,r.result);pic.src=r.result;};r.readAsDataURL(f);}return pic;};
 const off=f=>{put(kept.filter(x=>x!==f));input.dispatchEvent(new Event('change',{bubbles:true}));};
 const draw=()=>{const old=had&&!kept.length?el('span',{class:'rough-chat-fileitem is-kept'},isPhotoName(had)?photoMark():pdfMark(),el('span',{text:had})):null;
  add.hidden=!input.multiple&&kept.length>0;box.replaceChildren(input,...[old,...kept.map(f=>fileItem(mark(f),f.name,()=>off(f),{open:open&&(()=>open(f))})),add].filter(Boolean));};
 input.hidden=true;
 // First of the input's listeners: more files are put after the ones chosen before.
 const more=list=>[...kept,...list.filter(f=>!kept.some(k=>k.name===f.name&&k.size===f.size&&k.lastModified===f.lastModified))];
 input.addEventListener('change',e=>{if(own){e.stopImmediatePropagation();return;}const chosen=[...input.files],place=box.closest('.root-setting-field'),bad=place?chosen.filter(f=>!takes(input,f)):[],now=chosen.filter(f=>!bad.includes(f));
  if(bad.length){place.setError(bad.map(f=>'「'+f.name+'」').join('')+'は付けられません。'+input.accept.split(',').map(t=>KIND[t]?.[0]||t).join('・')+'を選んでください。');refused=true;put(input.multiple?more(now):now.length?now:kept);draw();return;}
  if(refused){refused=false;place.setError('');}
  if(input.multiple&&now.some(f=>!kept.includes(f)))put(more(now));else kept=now;draw();},true);
 input.focus=()=>add.focus();
 draw();return box;
}

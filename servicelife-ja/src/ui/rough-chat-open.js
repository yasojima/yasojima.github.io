// The files put on a message or a task, opened in the viewer of every screen (rough-viewer.js), from the chat, a task's card, 一覧,
// ファイル管理 and the windows they are chosen in. One place, so they all open the same way.
import {el} from './elements.js';
import {openViewer,photoPage,pdfPage,samplePdf,dataBlob} from './rough-viewer.js';
import {photoToPdf} from './rough-assets.js';
import {photos} from './rough-chat-store.js';

// f: {name, pdf (or a picture), url: its data: address, kept only while the page is open, seed: a paper of the sample, which has no file}.
export const canOpen=f=>!!(f.url||f.seed);
// A file as it is kept on a task ({id,name,type}).
export const taskFile=f=>({id:f.id,name:f.name,pdf:f.type==='application/pdf',url:photos.get(f.id)||null,seed:f.id.startsWith('seed-')});
// The sample's papers have no file, so a plain A4 page with the paper's name stands in for them, as in 会社の書類.
const title=f=>f.name.replace(/\.pdf$/i,'').replace(/_/g,' ');
const samplePage=f=>el('div',{class:'rough-doc rough-doc-page rough-doc-a4 rough-chat-paper'},el('h1',{class:'rough-doc-title-big',text:title(f)}));
const itemOf=f=>f.url?{name:f.name,type:f.pdf?'PDF':'写真',page:()=>f.pdf?pdfPage(f.name):photoPage(f.url),file:()=>dataBlob(f.url),print:!f.pdf}
 :{name:f.name,page:()=>samplePage(f),file:()=>samplePdf(title(f),[],photoToPdf)};
// Files just chosen, read in the order they were chosen (a large one takes longer): {good: [[file, its data: address]], bad: what to say
// of those that could not be read}.
export async function readFiles(list){
 const all=await Promise.all(list.map(f=>new Promise(done=>{const r=new FileReader();r.onload=()=>done([f,r.result]);r.onerror=()=>done([f,null]);r.readAsDataURL(f);})));
 return {good:all.filter(x=>x[1]),bad:all.filter(x=>!x[1]).map(([f])=>'「'+f.name+'」を読み込めませんでした。もう一度選んでください。')};
}
// Opens f; ‹ › goes through the others beside it that can be opened.
export function openFile(f,beside=[f]){const list=beside.filter(canOpen);openViewer(list.map(itemOf),{at:Math.max(0,list.indexOf(f))});}

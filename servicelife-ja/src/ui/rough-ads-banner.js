import {el,button} from './elements.js';
import {moreCell} from './rough-due-parts.js';
import {roughDialog,field,toast,askDelete,clipText,confirmPopup} from './rough-settings-view.js';
import {sw} from './rough-switch.js';
import {fileBox} from './rough-files.js';
import {openViewer,photoPage,dataBlob} from './rough-viewer.js';
import {bannerLink,bannerCode,sampleMedium,banners,addBanner,editBanner,removeBanner} from './rough-ads.js';
import {copyText,qrDialog,pictureLink} from './rough-ads-link.js';
import {companyDay} from './rough-settings-view.js';
import {TODAY} from './rough-assets.js';

// The banners of one medium: kept here with their size, where they run, their link, the code to paste and their QR code. They are one
// item each of a day's work (add, stop, change), so they are changed on 広告媒体, not in 設定, which keeps only the media.
const drawn=new Map();
// A sample's picture, drawn at its real size (k: at a part of it, for the list).
function draw(b,k=1){
 const {w,h}=b,c=document.createElement('canvas');c.width=Math.ceil(w*k);c.height=Math.ceil(h*k);const g=c.getContext('2d');g.scale(k,k);const photo=b.art==='photo',wide=w/h>2,u=wide?h:Math.min(w,h);
 g.fillStyle=photo?'#17324d':'#f4b740';g.fillRect(0,0,w,h);g.fillStyle=photo?'#21486c':'#f7c861';g.beginPath();g.moveTo(w*.62,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(w*.46,h);g.fill();
 const ink=photo?'#fff':'#17324d',put=(t,x,y,size,weight,color=ink,align='left')=>{g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+Math.round(size)+'px Inter,Arial,sans-serif';g.fillText(t,x,y);},
  press=(x,y,W,H)=>{g.fillStyle=photo?'#f4b740':'#17324d';g.beginPath();g.roundRect(x,y,W,H,H*.2);g.fill();put('Book online',x+W/2,y+H/2+H*.03,H*.42,700,photo?'#17324d':'#fff','center');};
 if(wide){put('Rubbish removal',h*.3,h*(photo?.36:.5),h*(photo?.34:.32),700);if(photo)put('Send a photo, get a quote',h*.3,h*.7,h*.2,400);press(w-h*(photo?2.5:2.2),h*.24,h*(photo?2.2:2),h*.52);}
 else{const x=w*.08,y=h>w*1.3?h*.3:h*.2;put('Rubbish',x,y,u*.15,700);put('removal',x,y+u*.16,u*.15,700);put(photo?'Send a photo, get a quote':'Same-week pick-up',x,y+u*.33,u*.063,400);press(x,h>w*1.3?h*.7:h*.72,u*.52,u*.15);}
 return c.toDataURL('image/png');
}
export function pictureOf(b,small=false){if(b.src)return b.src;const k=b.medium+b.key+(small?' s':'');if(!drawn.has(k))drawn.set(k,draw(b,small?Math.min(1,160/Math.max(b.w,b.h)):1));return drawn.get(k);}
export const NO_BANNER='バナー以外のリンク';
export const sizeOf=b=>b.w+'×'+b.h;
const typeOf=src=>/^data:image\/(\w+)/.exec(src)?.[1]==='jpeg'?'.jpg':'.png';
const show=(list,b)=>openViewer(list.map(x=>({name:x.name+typeOf(pictureOf(x)),type:'写真',page:()=>photoPage(pictureOf(x)),file:()=>dataBlob(pictureOf(x))})),{at:list.indexOf(b)});
export const thumb=(b,list)=>button(el('img',{src:pictureOf(b,true),alt:''}),()=>show(list,b),{class:'rough-ads-thumb','aria-label':b.name+'の画像を大きく表示',title:'画像を大きく表示'});
export const stateOf=b=>el('span',{class:'rough-ads-state'+(b.on?' is-on':'')},b.gone?'削除済み':b.on?'使用中':'停止中');

// 押した回数. The real ones are counted by our server as each link is opened; a sample banner's are made here, more on a day it brought
// a request, so every request has its press and the days of a period add up. A banner put in here has none yet.
const mix=s=>{let h=7;for(const c of s)h=h*31+c.charCodeAt(0)>>>0;return h;};
export function pressesOf(medium,b,from,to,list){
 const id=medium+(b?.key||''),of=list.filter(x=>!x.byHand).reduce((n,x)=>n+4+mix(x.no+id)%7,0);if(b?!b.since:!sampleMedium(medium))return of;
 let n=of;const start=b?.since||'2026-06-26',a=from>start?from:start,z=[to,TODAY,b?.until||TODAY].sort()[0];
 for(let t=Date.parse(a);t<=Date.parse(z);t+=864e5)n+=mix(id+new Date(t).toISOString().slice(0,10))%3;
 return n;
}

const read=file=>new Promise((ok,fail)=>{if(!/^image\/(jpeg|png)$/.test(file.type))return fail(new Error('type'));const r=new FileReader();r.onerror=()=>fail(new Error('read'));
 r.onload=()=>{const img=new Image();img.onerror=()=>fail(new Error('read'));img.onload=()=>ok({src:r.result,w:img.naturalWidth,h:img.naturalHeight});img.src=r.result;};r.readAsDataURL(file);});
const LIMIT=5e6;
export function bannerDialog(medium,b=null){
 const file=el('input',{type:'file',accept:'image/jpeg,image/png'}),name=el('input',{type:'text',maxlength:'40',placeholder:'例：年末の片付け'}),place=el('input',{type:'text',maxlength:'40',placeholder:'例：フィード'}),size=el('output',{class:'rough-ads-size',text:b?sizeOf(b)+'px':'—'}),on=sw(el('select',{},el('option',{value:'on'},'使用中'),el('option',{value:'off'},'停止中')));
 name.value=b?.name||'';place.value=b?.place||'';on.value=b&&!b.on?'off':'on';let got=null;const OTHER_SIZE=b?sizeOf(b)+'pxの画像を選んでください。違う大きさは、別のバナーとして追加してください。':'';
 const fp=field('画像（JPEG・PNG）',fileBox(file,{had:b?b.name+typeOf(pictureOf(b)):''}),292),fz=field('大きさ（横×縦）',size,292),fn=field('バナーの名前',name,292),fl=field('掲載先',place,292),fo=field('状態',on,292,null,'・使用中：貼った所に画像が出ます。\n・停止中：コードで貼った画像が見えなくなります。\n\n停止中でも、リンクとQRコードは予約フォームを開きます。\n媒体に入れた画像は、媒体の画面で止めてください。');
 // The picture it has now stands in the place of the mark for a photo.
 const now=fp.querySelector('.is-kept img');if(b&&now)now.src=pictureOf(b,true);
 // The latest choice only: an earlier picture still being read does not take its place.
 let turn=0,wait=null,last;
 // A file fileBox refused leaves the choice as it was, and its own words under the field.
 file.addEventListener('change',()=>{const f=file.files[0];if(f===last)return;last=f;const me=++turn;got=null;fp.setError('');size.textContent=b?sizeOf(b)+'px':'—';if(!f){wait=null;return;}
  if(f.size>LIMIT){fp.setError('5MBまでの画像を選んでください。');return;}
  wait=read(f).then(x=>{if(me!==turn)return;got=x;size.textContent=sizeOf(x)+'px';if(b&&sizeOf(x)!==sizeOf(b))fp.setError(OTHER_SIZE);},()=>{if(me===turn)fp.setError('この画像は開けません。JPEGかPNGを選んでください。');});});
 roughDialog(b?'バナーを編集':'新規追加',el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fp,fz),el('div',{class:'root-setting-row'},fn,fl),fo),{width:640,saveLabel:b?'保存':'追加',
  tip:b?'画像は、同じ大きさの物に差し替えられます。\nリンクとQRコードは変わりません。\nこれまでの予約の数も、そのまま続きます。':'媒体に載せる画像を、1枚ずつ登録します。\n\n① 画像を選び、名前を入れます。\n②「追加」を押します。\n③ 次に開く画面で、リンクかコードをコピーします。\n\nどのバナーから予約が来たかが分かります。',async onSave(){
   await wait;fn.setError('');const f=file.files[0],v=name.value.trim();
   if(!b&&!f)fp.setError('画像を選んでください。');if(!v)fn.setError('名前を入れてください。');
   if((!b||f)&&!got){file.focus();return '入力を確認してください。';}if(!v){name.focus();return '入力を確認してください。';}
   if(v===NO_BANNER){fn.setError('この名前は使えません。');name.focus();return '入力を確認してください。';}
   if(banners(medium).some(x=>x!==b&&!x.gone&&x.name===v)){fn.setError('同じ名前のバナーがあります。');name.focus();return '入力を確認してください。';}
   // The code already pasted holds the size: a picture of another size would be stretched there.
   if(b&&got&&sizeOf(got)!==sizeOf(b)){fp.setError(OTHER_SIZE);file.focus();return '入力を確認してください。';}
   const x={name:v,place:place.value.trim(),on:on.value==='on',...(got||{})};
   if(b){editBanner(b,x);toast('バナーを保存しました');}else{const made=addBanner(medium,x);toast('追加しました');setTimeout(()=>useDialog(made));}}});
}
// 使う: everything that is taken out of here to put the banner somewhere.
export function useDialog(b){
 const link=bannerLink(b),code=bannerCode(b),line=(label,text,tip)=>{const press=button('コピー',async()=>{if(!await copyText(text,label))return;press.textContent='コピー済み';setTimeout(()=>{press.textContent='コピー';},2000);},{class:'rough-side','aria-label':label+'をコピー'});return field(label,el('div',{class:'rough-ads-take'},el('code',{text}),press),600,null,tip);};
 const src=pictureOf(b),save=pictureLink(src,b.name+typeOf(src));
 const win=roughDialog('リンクとコード',el('div',{class:'rough-form rough-ads-use'},el('div',{class:'rough-ads-shown'},button(el('img',{src,alt:''}),()=>show([b],b),{class:'rough-ads-big','aria-label':b.name+'の画像を大きく表示',title:'画像を大きく表示'}),el('div',{},el('strong',{class:'rough-strong'},clipText(b.name)),el('span',{class:'rough-ads-facts'},el('span',{text:sizeOf(b)+'px'}),stateOf(b)),el('div',{class:'rough-ads-tools'},save.node,button('QRコード',()=>qrDialog({name:b.name},link),{class:'rough-side','aria-haspopup':'dialog'})))),
  line('広告に入れるリンク',link,'GoogleやFacebookで広告を作る時に使います。\n\n①「画像を保存」を押し、その画像を広告に入れます。\n② このリンクをコピーし、広告のリンクの欄に入れます。\n\n広告を押したお客様に、予約フォームが開きます。'),
  line('ホームページに貼るコード',code,'ホームページにバナーを出す時に使います。\n\n① このコードをコピーします。\n② ホームページを作った会社に渡します。\n\n貼ってもらうと、画像とリンクが一緒に出ます。\n画像を差し替えると、貼った所の画像も変わります。')),
  {width:640,quietOnTop:true,tip:'このバナーだけのリンクとコードです。\nここから来た予約は、「'+b.name+'」に数えます。\n\nリンクの最後の「&b='+b.key+'」で見分けます。\n消さずに使ってください。'});
 win.addEventListener('close',save.free,{once:true});
}
export async function deleteBanner(b){
 if(!await askDelete(b.name,['このバナーから来た予約は、消えません。','貼ってある画像は見えなくなります。','リンクとQRコードは、その後も予約フォームを開きます。'],null,'バナー'))return;
 removeBanner(b);toast('バナーを削除しました');
}
// The two cells at a row's end; none for a banner taken off, or for all of a medium that is.
export const bannerActs=(b,row)=>{const on=b&&!b.gone;return [el('td',{},on?el('div',{class:'rough-actions'},button('リンク',()=>useDialog(b),{class:'rough-side','aria-label':b.name+'のリンクとコード','aria-haspopup':'dialog'})):null),
 moreCell(row.name,on?[{text:'編集',fn:()=>bannerDialog(b.medium,b)},{text:'削除',fn:()=>deleteBanner(b)}]:[])];};

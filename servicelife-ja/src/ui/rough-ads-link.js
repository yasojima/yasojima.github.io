import {el,icon} from './elements.js';
import {toast,confirmPopup,roughDialog} from './rough-settings-view.js';
import {tagLink} from './rough-ads.js';
import {qrPng} from './rough-qr.js';
import {documentLink} from '../core/local-files.js';

// The link of one medium, or of one of its banners, taken as words or as a QR code: for 設定 (媒体とリンク) and 広告媒体.
export const copyLink=m=>copyText(tagLink(m.key),m.name+'のリンク');
export async function copyText(text,what){
 try{await navigator.clipboard.writeText(text);toast(what+'をコピーしました');return true;}
 catch{await confirmPopup('コピー',[what+'です。コピーして使ってください。',text],{ok:'閉じる'});}
}
// The picture itself, for the download (only an address made here can be one: local-files.js).
const fileOf=src=>new Blob([Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))],{type:src.slice(5).split(';')[0]});
// 「画像を保存」, and free: to let its address go once the window is closed.
export function pictureLink(src,name){const url=URL.createObjectURL(fileOf(src));return {node:documentLink(el('a',{class:'rough-side',download:name},icon('download'),' 画像を保存'),url),free:()=>setTimeout(()=>URL.revokeObjectURL(url),1e3)};}
export function qrDialog(m,link=tagLink(m.key)){
 const src=qrPng(link),save=pictureLink(src,'QRコード_'+m.name+'.png');
 const win=roughDialog('QRコード',el('div',{class:'rough-form rough-ads-qr'},el('strong',{class:'rough-strong',text:m.name}),el('img',{src,width:240,height:240,alt:m.name+'のQRコード'}),el('code',{text:link}),save.node),
  {width:440,quietOnTop:true,tip:'チラシや名刺に印刷するQRコードです。\n\n①「画像を保存」を押します。\n② 保存した画像を、チラシに入れます。\n\nお客様がスマホで読み取ると、予約フォームが開きます。\nその予約は、「'+m.name+'」から来た予約として数えます。\n\n印刷する前に、スマホで読み取れるかを確かめてください。'});
 win.addEventListener('close',save.free,{once:true});
}

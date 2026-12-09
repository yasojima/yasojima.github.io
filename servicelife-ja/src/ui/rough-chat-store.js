import {NOW} from './rough-bookings-view.js';

// The messages of 社内チャット, kept in one place so other screens can post into a chat
// (経費の修正依頼 and 「チャットで聞く」 put the expense's card there). Sample rows only, kept
// in this browser tab; nothing is sent. A message may carry ref {type,id}: a card that always
// shows the thing's current state, not a copy.
const STORE='sukimakun-preview-chat-4';
export const T=s=>+new Date('2026-'+s.replace(' ','T'));
// A direct chat between two people has one id, whichever of the two opens it.
export const dmId=(a,b)=>'dm:'+[a,b].sort().join('|');
const MESSAGES=[
 {room:'all',who:'Alex Morgan',t:T('12-05 17:40'),text:'@全員 年末年始は12月29日〜1月3日を休みにします。予約フォームにも出します。'},
 {room:'all',who:'Priya Nair',t:T('12-05 17:52'),text:'了解です！'},
 {room:'genba',who:'Marcus Bell',t:T('12-07 16:20'),text:'@Alex Morgan 明日のHenry Wrightさんの引っ越し、2トン車の鍵は事務所に置いておきます。'},
 {room:'genba',who:'Alex Morgan',t:T('12-07 16:32'),text:'ありがとう。7:30に取りに行きます。'},
 {room:'genba',who:'Priya Nair',t:T('12-07 17:05'),text:'段ボール10枚、明日の朝に届ける件をタスクに入れました。@Marcus Bell お願いします。'},
 {room:'office',who:'Priya Nair',t:T('12-06 10:00'),text:'Grace Kingさんの処分費の領収書、経費に入れました。'},
 {room:'me',who:'',t:T('12-06 18:10'),text:'来週の見積もりは、写真が届いたものから先に返す。'},
 {room:'me',who:'',t:T('12-07 17:30'),text:'明日のHenry Wrightさん：7:30に事務所で2トン車の鍵を取る。'},
 {room:dmId('Alex Morgan','Marcus Bell'),who:'Marcus Bell',t:T('12-07 12:00'),text:'12月11日（金）、家の用事で休みをもらえますか？シフトは休みに変えてあります。'},
];
const fresh=()=>({messages:structuredClone(MESSAGES),seen:{},enter:false});
export const chat=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
export const keepChat=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(chat));}catch{/* kept until reload */}dispatchEvent(new Event('rough-chat'));};
export function postMessage(room,who,text,ref=null){
 chat.messages.push({room,who,t:Math.max(NOW,...chat.messages.map(m=>m.t))+6e4,text,...(ref?{ref}:{})});
 keepChat();
}

// The ad media (広告媒体) a vendor puts its booking link on. Each medium has a tag (印);
// the link with ?via=<tag> goes on that medium's banner or ad, the reservation form reads the
// tag and keeps it on the booking, and 集計レポート counts bookings and sales per medium.
// A booking without a tag is named by the customer's answer to 「何で知りましたか？」 (found), and with no answer 未回答: sourceOf.
// Sample rows only, kept in this browser tab.
const STORE='sukimakun-preview-ads';
// The reservation form's address is not decided yet; this is a placeholder for the sample.
export const FORM_URL='https://yoyaku.example/sydney-rubbish';
const MEDIA=[
 {key:'google',name:'Google広告'},
 {key:'facebook',name:'Facebook広告'},
 {key:'gbp',name:'Googleマップ'},
 {key:'flyer',name:'チラシ（ポスティング）'},
];
// The banners of a medium (the picture that is pressed): each has its own link, the medium's with a number after it (&b=2). The number is
// given once and never to another banner. on: 使用中; a stopped banner's link still opens the form, so no customer is turned away.
// art: a sample drawn by rough-ads-banner.js; src: a picture put in here. since and until: the days a sample was out, for its 押した回数.
const BANNERS=[
 {medium:'google',key:'1',name:'四角・見積もり',w:300,h:250,place:'ウェブサイト',on:true,since:'2026-06-26',art:'photo'},
 {medium:'google',key:'2',name:'横長・見積もり',w:728,h:90,place:'ウェブサイト',on:true,since:'2026-08-01',art:'photo'},
 {medium:'google',key:'3',name:'スマホ・不用品回収',w:320,h:50,place:'ウェブサイト',on:false,since:'2026-06-26',until:'2026-10-31',art:'plain'},
 {medium:'facebook',key:'1',name:'正方形・見積もり',w:1080,h:1080,place:'フィード',on:true,since:'2026-06-26',art:'photo'},
 {medium:'facebook',key:'2',name:'縦長・不用品回収',w:1080,h:1920,place:'ストーリーズ',on:true,since:'2026-09-01',art:'plain'},
 {medium:'flyer',key:'1',name:'A5のチラシ',w:1240,h:1748,place:'Glebe',on:true,since:'2026-06-26',art:'photo',print:true},
];
// gone: the media taken off the list. Their bookings and their ad spend stay in the reports, by name.
const fresh=()=>({media:structuredClone(MEDIA),gone:[],next:1,banners:structuredClone(BANNERS)});
const state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
state.banners??=structuredClone(BANNERS);
// A tab kept from before has the names the sample used then.
for(const m of state.media)if(m.key==='gbp'&&['Googleの口コミ・マップ','Googleマップ（ビジネスプロフィール）'].includes(m.name))m.name='Googleマップ';
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}dispatchEvent(new Event('rough-ads'));};
// 「見本を最初に戻す」 (rough-sample-reset): the media start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}Object.assign(state,fresh());dispatchEvent(new Event('rough-ads'));});
export const media=()=>state.media;
export const DIRECT='不明（直接）';
// On a booking and a customer (広告媒体), where no link came with it: a plain 不明.
export const NO_FOUND='不明';
export const mediumName=key=>key?([...state.media,...(state.gone||[]),...MEDIA].find(m=>m.key===key)?.name||key):DIRECT;
// Where a customer came from, by name: the medium of the link's tag, else the answer in the 予約フォーム, else 未回答.
// said: the answer alone, for お客様の回答, where someone who pressed an ad may have answered Google検索 too.
// An answer's key starts with @, which no tag can (addMedium), so one value holds either. was: the answer as the samples have it.
export const ANSWERS=[{key:'@organic',name:'オーガニック（Google検索）',was:'Google検索',said:'Google検索'},{key:'@review',name:'Googleの口コミ',was:'Googleビジネスプロフィール'},{key:'@sns',name:'SNS'},{key:'@referral',name:'紹介'},{key:'@other',name:'その他'}];
export const NO_ANSWER='未回答',AD_ANSWER={key:'@ad',name:'広告（媒体は未回答）',was:'広告媒体'};
const allAnswers=[...ANSWERS,AD_ANSWER,{key:'@none',name:NO_ANSWER}];
export const answerKeys=allAnswers.map(x=>x.key),isAnswer=key=>answerKeys.includes(key);
// その他 with 紹介 in the customer's own words is 紹介.
export const answerOf=text=>!text?'@none':(allAnswers.find(x=>x.name===text||x.was===text)||{key:text.includes('紹介')?'@referral':'@other'}).key;
export const sourceName=key=>allAnswers.find(x=>x.key===key)?.name||(key?mediumName(key):NO_ANSWER);
export const saidName=key=>allAnswers.find(x=>x.key===key).said||sourceName(key);
export const sourceOf=b=>sourceName(b.via||answerOf(b.found));
export const isSourceWord=name=>name===DIRECT||name===NO_FOUND||allAnswers.some(x=>x.name===name);
export const isMedium=key=>[...state.media,...(state.gone||[]),...MEDIA].some(m=>m.key===key);
export const goneMedium=name=>state.gone?.find(m=>m.name.toLowerCase()===name.toLowerCase());
export const tagLink=key=>FORM_URL+'?via='+encodeURIComponent(key);
// The tag is made from the name when it is plain letters and numbers, else numbered (m1, m2…).
// A medium added again under its name is the same one, with its tag.
export function addMedium(name){
 const back=goneMedium(name);if(back){state.gone=state.gone.filter(m=>m!==back);state.media.push(back);keep();return back;}
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 let key=slug&&/^[a-z0-9-]+$/.test(slug)?slug:'m'+state.next++;
 while([...state.media,...(state.gone||[])].some(m=>m.key===key))key=key+'-'+state.next++;
 const m={key,name};state.media.push(m);keep();return m;
}
// Only the name changes: its tag stays, so the links already out go on counting for it.
export function renameMedium(m,name){m.name=name;keep();}
export function removeMedium(m){state.media=state.media.filter(x=>x!==m);state.gone=[...(state.gone||[]),m];for(const b of banners(m.key))b.on=false;keep();}
// --- Banners ---
// Taken off the list, a banner's row stays for the periods it brought requests in (gone).
export const banners=k=>state.banners.filter(b=>b.medium===k);
export const bannerLink=b=>tagLink(b.medium)+'&b='+encodeURIComponent(b.key);
export const bannerPicture=b=>new URL('/banner/'+b.medium+'-'+b.key,FORM_URL).href;
// Sample only: the media here from the start, whose links have been pressed.
export const sampleMedium=k=>MEDIA.some(m=>m.key===k);
const attr=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
// What is pasted on a page: the picture and the link both come from the server, so a new picture shows without pasting again.
export const bannerCode=b=>'<a href="'+attr(bannerLink(b))+'"><img src="'+attr(bannerPicture(b))+'" width="'+b.w+'" height="'+b.h+'" alt="予約フォームを開く"></a>';
export function addBanner(medium,v){const b={medium,key:String(Math.max(0,...banners(medium).map(x=>+x.key))+1),...v};state.banners.push(b);keep();return b;}
export function editBanner(b,v){Object.assign(b,v);if(v.src)delete b.art;keep();}
export function removeBanner(b){b.gone=true;b.on=false;keep();}
// Sample only: which banner a sample booking came by ('' : the medium's own link, as a search ad with words only).
export function sampleBanner(b){
 if(!b.via||b.byHand)return '';const n=Number(b.no.slice(2)),d=new Date(b.got).toLocaleDateString('sv-SE',{timeZone:'Australia/Sydney'}),out=k=>{const x=BANNERS.find(x=>x.medium===b.via&&x.key===k);return x&&d>=x.since&&(!x.until||d<=x.until)?k:'';};
 return b.via==='google'?out(['1','1','2','3',''][n%5]):b.via==='facebook'?out(['1','2'][n%2])||out('1'):b.via==='flyer'?(n%4?out('1'):''):'';
}

// The ad media (広告の媒体) a vendor puts its booking link on. Each medium has a tag (印);
// the link with ?via=<tag> goes on that medium's banner or ad, the reservation form reads the
// tag and keeps it on the booking, and 集計レポート counts bookings and sales per medium.
// Bookings that came without a tag are 不明（直接）. Sample rows only, kept in this browser tab.
const STORE='sukimakun-preview-ads';
// The reservation form's address is not decided yet; this is a placeholder for the sample.
export const FORM_URL='https://yoyaku.example/sydney-rubbish';
const MEDIA=[
 {key:'google',name:'Google広告'},
 {key:'facebook',name:'Facebook広告'},
 {key:'gbp',name:'Googleマップ（ビジネスプロフィール）'},
 {key:'flyer',name:'チラシ（ポスティング）'},
];
const fresh=()=>({media:structuredClone(MEDIA),next:1});
const state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}dispatchEvent(new Event('rough-ads'));};
// 「見本を最初に戻す」 (rough-sample-reset): the media start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}Object.assign(state,fresh());dispatchEvent(new Event('rough-ads'));});
export const media=()=>state.media;
export const DIRECT='不明（直接）';
export const mediumName=key=>key?(state.media.find(m=>m.key===key)?.name||key):DIRECT;
export const tagLink=key=>FORM_URL+'?via='+encodeURIComponent(key);
// The tag is made from the name when it is plain letters and numbers, else numbered (m1, m2…).
export function addMedium(name){
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 let key=slug&&/^[a-z0-9-]+$/.test(slug)?slug:'m'+state.next++;
 while(state.media.some(m=>m.key===key))key=key+'-'+state.next++;
 const m={key,name};state.media.push(m);keep();return m;
}
export function removeMedium(m){state.media=state.media.filter(x=>x!==m);keep();}

// The customers deleted on 顧客名簿 (叩き台), for every screen that lists bookings.
// It imports nothing, so 予約一覧 can read it without a loop of imports.
// As in Jobber, deleting a customer also takes away their bookings (Jobber: "all associated work").
// 顧客名簿 only lets a customer go when none of their bookings has a tax record (請求書・領収書・支払い・返金)
// younger than 5 years (ATO), so what is taken away never changes the sales or the records to keep.
export const STORE='sukimakun-preview-customers';
export const readStore=()=>{try{const x=JSON.parse(sessionStorage.getItem(STORE));return x?.v===2?x:null;}catch{return null;}};
// The 顧客ID a merged one now belongs to (統合 points the merged ID at the one kept).
export function intoOf(merges,id){let x=id;for(let i=0;i<20;i++){const m=merges.find(y=>y.from===x);if(!m)break;x=m.into;}return x;}
// Every 顧客ID whose bookings are gone: the deleted ones and the ones merged into them.
export function goneCustomers(){
 const s=readStore();if(!s)return new Set();
 const gone=new Set(Object.keys(s.people).filter(id=>s.people[id]?.removed));
 for(const m of s.merges)if(gone.has(intoOf(s.merges,m.from)))gone.add(m.from);
 return gone;
}

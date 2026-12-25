// The customers deleted on 顧客名簿 (叩き台), for every screen that lists bookings.
// It imports nothing, so 予約一覧 can read it without a loop of imports.
// As in Jobber, deleting a customer also takes away their bookings (Jobber: "all associated work").
// 顧客名簿 only lets a customer go when none of their bookings has a tax record (請求書・領収書・支払い・返金)
// younger than 5 years (ATO), so what is taken away never changes the sales or the records to keep.
export const STORE='sukimakun-preview-customers';
// Read again only when what is kept has changed: every screen asks many times, and a big list takes long to read. For looking only.
let lastText=null,lastRead=null;
export const readStore=()=>{try{const t=sessionStorage.getItem(STORE);if(t!==lastText){lastText=t;const x=JSON.parse(t);lastRead=x?.v===2?x:null;}return lastRead;}catch{return null;}};
// The 顧客ID a merged one now belongs to (統合 points the merged ID at the one kept).
export function intoOf(merges,id){let x=id;for(let i=0;i<20;i++){const m=merges.find(y=>y.from===x);if(!m)break;x=m.into;}return x;}
// Every 顧客ID whose bookings are gone: the deleted ones and the ones merged into them.
let goneOf=null,goneSet=new Set();
export function goneCustomers(){
 const s=readStore();if(!s)return new Set();if(s===goneOf)return goneSet;
 const gone=new Set(Object.keys(s.people).filter(id=>s.people[id]?.removed));
 for(const m of s.merges)if(gone.has(intoOf(s.merges,m.from)))gone.add(m.from);
 goneOf=s;return goneSet=gone;
}

// ---- 予約の画面から読むもの（Jobber の linked notes: a client's notes show on its requests・quotes・jobs・invoices,
// https://help.getjobber.com/en/articles/notes-and-attachments/） ----
// Read from the store each time, so 予約一覧 can call them without importing 顧客名簿. A merged customer's notes come along.
const idsOf=(s,id)=>{const k=intoOf(s.merges,id);return [k,...s.merges.filter(m=>intoOf(s.merges,m.from)===k).map(m=>m.from)];};
// The customer's own notes (not the ones written on each booking), pinned first, then newest first: [{id,t,who,text,pin}].
export function customerNotesFor(customerId){
 const s=readStore();if(!s||!customerId)return [];
 return idsOf(s,customerId).flatMap(x=>s.people[x]?.notes||[]).sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.t-x.t);
}
// The note kept on one of the customer's addresses (住所のメモ), or null: {text,t,who}. The address is compared without
// case and spaces, as 顧客名簿 keys it.
export const addressKey=a=>(a||'').toLowerCase().replace(/\s+/g,' ').trim();
export function placeNoteFor(customerId,address){
 const s=readStore();if(!s||!customerId||!address)return null;
 for(const x of idsOf(s,customerId)){const n=s.people[x]?.placeNotes?.[addressKey(address)];if(n?.text)return n;}
 return null;
}

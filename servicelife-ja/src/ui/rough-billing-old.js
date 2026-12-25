import {readStore,intoOf,goneCustomers} from './rough-customers-gone.js';
import {round2} from './rough-cents.js';

// 前のシステムで請求して、まだ払われていない残り（CSVで取り込む）。Jobber's initial balance (「Set an initial balance for a client」,
// https://help.getjobber.com/en/articles/client-billing-history/) and its invoices imported as 「Sent」
// (https://help.getjobber.com/en/articles/quote-and-invoice-import-columns/): it is in what the customer owes, no payment is recorded and
// nothing is sent. It is no booking of ours, so no sale counts it. Every screen's 未払い reads it here, and this file imports no screen.
// What is received of it later is recorded on it (pays), as Jobber's payments on an invoice, and is counted as 入金 on the day it came.
// bills: [{id, batch, who (顧客ID), name, no (請求書番号・''), t・due ('YYYY-MM-DD'・''), sum, at (when it was imported), pays:[{t, how, sum, gotOn, memo}]}]
const STORE='sukimakun-preview-billing-old',blank=()=>({bills:[],batches:[]});
const read=()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||blank();}catch{return blank();}};
let kept=read();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(kept));}catch{/* kept until reload */}};
addEventListener('rough-sample-reset',()=>{kept=blank();keep();});
const kid=id=>{const s=readStore();return s?intoOf(s.merges,id):id;};
const sum=list=>round2(list.reduce((n,x)=>n+x.sum,0));
// Every bill, under the 顧客ID it belongs to now (a deleted customer's go with the customer, as the bookings do).
export const oldBills=()=>{const gone=goneCustomers();return kept.bills.filter(x=>!gone.has(x.who)).map(x=>({...x,who:kid(x.who),pays:x.pays||[],rest:round2(x.sum-sum(x.pays||[]))}));};
export const oldOwed=id=>round2(oldBills().filter(x=>x.who===kid(id)).reduce((n,x)=>n+x.rest,0));
export const oldHolds=id=>kept.bills.some(x=>kid(x.who)===kid(id));
const noon=d=>d?+new Date(d+'T12:00'):null;
// The same in the form of a booking, for the lists of 集計レポート: old marks it, and no booking has its number.
const asBooking=x=>({old:true,no:'',id:x.who,name:x.name,bill:x.no,sum:x.rest,got:noon(x.t)??x.at,due:noon(x.due)});
export const oldDebts=()=>oldBills().filter(x=>x.rest>0.004).map(asBooking);
// Every payment received of them, in the form of moves in 集計レポート.
export const oldPays=()=>oldBills().flatMap(x=>x.pays.map(p=>({b:asBooking(x),t:p.gotOn??p.t,how:p.how,sum:p.sum,fee:0,p})));
export function payOld(id,p){const x=kept.bills.find(y=>y.id===id);x.pays=[...(x.pays||[]),p];keep();}
export function unpayOld(id,t){const x=kept.bills.find(y=>y.id===id);if(x)x.pays=(x.pays||[]).filter(p=>p.t!==t);keep();}
export const oldBatches=()=>kept.batches;
export function putOld(bills,batch){kept.bills.push(...bills);kept.batches.push(batch);keep();}
// A bill something was received of stays, so no 入金 goes with it.
const goes=(x,id)=>x.batch===id&&!x.pays?.length;
export function dropOld(id,t){
 const n=kept.bills.filter(x=>goes(x,id)).length,x=kept.batches.find(y=>y.id===id);
 kept.bills=kept.bills.filter(y=>!goes(y,id));if(x)x.undone={t,n};keep();return {n,left:kept.bills.filter(y=>y.batch===id).length,batch:x};
}

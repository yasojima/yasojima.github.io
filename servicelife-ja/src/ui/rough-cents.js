// Money is counted in whole cents, in this one place. Every screen, paper, mail, report and CSV rounds with these.
// Half a cent goes up, and a negative amount rounds as the same positive one. A decimal such as 128.45 × 30% comes out of the
// computer as 38.534999…, so the cents are first cut to 12 digits, which leaves the true half cent (38.535 → 38.54).
export const round2=n=>{const v=Math.round(Number((Math.abs(n)*100).toPrecision(12)))/100;return n<0&&v?-v:v;};
// The GST（消費税）inside an amount that includes it: 1/11 of it.
export const GST_RATE=10;
export const gstIn=sum=>round2(round2(sum)*GST_RATE/(100+GST_RATE));
// 分けた受け取り・分けた返金: the GST of one step is the GST of all so far less the GST of all before it, so the steps always add
// up to the GST of the whole (was, now: the taxable amounts before and after the step).
export const gstStep=(was,now)=>round2(gstIn(now)-gstIn(was));
// One paper (or one payment) shared between several lines or visits: each has the GST of its own taxable amount, and the last
// one with any takes the cents left, so they add up to total (the GST of the whole).
export function gstParts(taxed,total=gstIn(taxed.reduce((n,v)=>n+v,0))){
 const out=taxed.map(gstIn),last=taxed.findLastIndex(v=>Math.abs(v)>0.004);
 if(last>=0)out[last]=round2(out[last]+total-out.reduce((n,v)=>n+v,0));
 return out;
}
// An amount in a file handed out (every CSV): dollars with two decimals, no $ and no commas. Nothing to write stays empty.
export const csvSum=v=>v==null||v===''?'':round2(Number(v)).toFixed(2);

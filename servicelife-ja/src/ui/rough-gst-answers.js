// The vendor's answers on GST from the hearing sheet (国別の接続方法.md AU 10): how its BAS counts, how often it is
// lodged, and what its terms make of a 一部入金. Set in 設定「会社情報」 under GST (Xero keeps them in Financial settings)
// and read by 集計レポート. In production they sit with the vendor on the server; here in this tab.
// Kept apart from both screens' modules so 設定 can read them without loading 集計レポート (which reads the bookings).
export const GST_STORE='sukimakun-preview-gst';
export const GST_ASKS=[
 {key:'basis',label:'GSTの数え方',choices:[['accrual','発生主義'],['cash','現金主義']],initial:'accrual'},
 {key:'period',label:'BASの期間',choices:[['month','毎月'],['quarter','四半期'],['year','年1回']],initial:'quarter'},
 {key:'deposit',label:'一部入金の扱い',choices:[['part','代金の一部'],['security','預かり金']],initial:'part'},
];
const gstAnswers=Object.fromEntries(GST_ASKS.map(a=>[a.key,a.initial]));
try{const kept=JSON.parse(sessionStorage.getItem(GST_STORE)||'{}');for(const a of GST_ASKS)if(a.choices.some(([v])=>v===kept[a.key]))gstAnswers[a.key]=kept[a.key];}catch{/* storage is off: the first values are used */}
export const gstAsk=key=>gstAnswers[key];
export function setGstAsk(key,value){gstAnswers[key]=value;try{sessionStorage.setItem(GST_STORE,JSON.stringify(gstAnswers));}catch{/* kept until reload */}}
export function resetGstAsks(){for(const a of GST_ASKS)gstAnswers[a.key]=a.initial;}

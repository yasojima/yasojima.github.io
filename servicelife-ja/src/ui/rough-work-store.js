// Lists that 設定 owns and the work screens read: 経費の種類と勘定科目と承認先 (経費) and
// 社内チャットのグループ (社内チャット). Changed in place, so a screen that imported them sees the
// change. Sample rows only, kept in this browser tab and written only when changed.
const STORE='sukimakun-preview-work-1';
const fresh=()=>({
 kinds:['燃料','駐車料金','車両の整備','処分費','消耗品','広告','事務所の家賃','通信費'],
 // The kinds that ask for the vehicle.
 carKinds:['燃料','車両の整備'],
 // The kinds that ask for the medium (広告媒体) and count as 広告費. A name stays here after it is changed or deleted, so an
 // expense entered under it can still be edited with its medium.
 adKinds:['広告'],
 // 勘定科目 (Jobber's Accounting code): the business's own codes from its accounting program (Xero・MYOB).
 // The sample numbers are only examples; each business enters its own.
 codes:[{code:'310',name:'処分費（Disposal Fees）'},{code:'400',name:'広告費（Advertising）'},{code:'449',name:'車両費（Motor Vehicle Expenses）'},{code:'453',name:'事務用品費（Office Expenses）'},
  {code:'469',name:'家賃（Rent）'},{code:'473',name:'修理・整備費（Repairs and Maintenance）'},{code:'489',name:'通信費（Telephone & Internet）'}],
 // The code an expense of each kind starts with (kind name → code). A kind without one starts empty.
 kindCodes:{'燃料':'449','駐車料金':'449','車両の整備':'473','処分費':'310','消耗品':'453','広告':'400','事務所の家賃':'469','通信費':'489'},
 routes:['責任者','経理部'],
 // members null = everyone. 全体のお知らせ (fixed) is always everyone and cannot be deleted.
 groups:[
  {id:'all',label:'全体のお知らせ',about:'会社全体へのお知らせ。休み・決まりごとの連絡はここに書きます。',members:null,fixed:true},
  {id:'genba',label:'現場',about:'現場の連絡（車両・鍵・資材・作業の引き継ぎ）。',members:null},
  {id:'office',label:'事務',about:'経費・請求・お客様への連絡など、事務の連絡。',members:null},
 ],
 next:1,
});
const load=()=>{try{return JSON.parse(sessionStorage.getItem(STORE));}catch{return null;}};
// A tab kept from before a list was added gets that list from the sample.
export const work=(()=>{const base=fresh(),kept=load();if(!kept)return base;for(const k of Object.keys(base))if(!(k in kept))kept[k]=base[k];
 // The sample's 燃料 had a longer name before.
 const old='燃料（ガソリン代）',i=kept.kinds.indexOf(old);if(i>=0&&!kept.kinds.includes('燃料')){kept.kinds[i]='燃料';if(kept.kindCodes[old])kept.kindCodes['燃料']=kept.kindCodes[old];delete kept.kindCodes[old];}
 // And its 勘定科目 were in English only.
 for(const c of kept.codes){const now=base.codes.find(x=>x.code===c.code&&x.name.endsWith('（'+c.name+'）'));if(now)c.name=now.name;}
 return kept;})();
export const keepWork=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(work));}catch{/* kept until reload */}dispatchEvent(new Event('rough-work'));};
// 「見本を最初に戻す」 (rough-sample-reset): the lists start again, in place (経費 holds the kinds and approvers as they are).
addEventListener('rough-sample-reset',()=>{
 try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}
 const base=fresh();for(const k of Object.keys(work))if(!(k in base))delete work[k];
 for(const [k,v] of Object.entries(base)){if(Array.isArray(work[k])&&Array.isArray(v))work[k].splice(0,work[k].length,...v);else work[k]=v;}
 dispatchEvent(new Event('rough-work'));
});
export const newGroupId=()=>'g'+work.next++;
// 勘定科目: the code an expense of this kind starts with ('' = none), and how a code is shown (「449 車両費（Motor
// Vehicle Expenses）」). A code taken off the list still shows on the expenses that kept it.
export const codeFor=kind=>work.codes.some(c=>c.code===work.kindCodes[kind])?work.kindCodes[kind]:'';
export const takesCar=kind=>work.carKinds.includes(kind);
export const takesAd=kind=>work.adKinds.includes(kind);
export const codeLabel=code=>{if(!code)return '';const c=work.codes.find(c=>c.code===code);return c?c.code+' '+c.name:code;};

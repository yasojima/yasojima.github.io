// What we switch per vendor. In production these values live on the server,
// vendors cannot change them and every request is checked against them. Here
// they sit in this browser tab so both patterns can be looked at; the sidebar
// is the only place that changes them.
const ON_OFF=[['off','なし'],['on','あり']];
export const VENDOR_SWITCHES=[
  {key:'timing',label:'支払いの時期',choices:[['after','後払い'],['deposit','一部入金'],['before','全額前払い']],initial:'after'},
  // Whether the vendor gives customers a free quote (見積書) before the work.
  {key:'quote',label:'見積もり',choices:ON_OFF,initial:'on'},
  {key:'recurring',label:'定期利用',choices:ON_OFF,initial:'off'},
  {key:'special',label:'特殊な資格・提出書類',choices:ON_OFF,initial:'on'},
  // Not a switch we set: in production this follows the number of registered staff.
  // It is here only so the screens can be looked at both ways.
  {key:'staff',label:'スタッフの人数',choices:[['solo','1人'],['team','複数']],initial:'team'},
];
const STORE='sukimakun-preview-vendor';
const values=Object.fromEntries(VENDOR_SWITCHES.map(s=>[s.key,s.initial]));
try{
  const kept=JSON.parse(sessionStorage.getItem(STORE)||'{}');
  for(const s of VENDOR_SWITCHES)if(s.choices.some(([v])=>v===kept[s.key]))values[s.key]=kept[s.key];
}catch{/* storage is off: the initial values are used */}

export const vendorSetting=key=>values[key];
export function setVendorSetting(key,value){
  values[key]=value;
  try{sessionStorage.setItem(STORE,JSON.stringify(values));}catch{/* kept until reload */}
  dispatchEvent(new CustomEvent('vendor-settings',{detail:key}));
}

// Provisional: the only special-document screens the sample has. Which screens
// belong here is decided when the sidebar is sorted.
const SPECIAL_ROUTES=['/compliance/pa-reporting/','/compliance/reports/'];
export const vendorHides=path=>values.special==='off'&&SPECIAL_ROUTES.some(r=>path.startsWith(r));

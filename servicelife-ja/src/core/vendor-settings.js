// What we switch per vendor. In production these values live on the server,
// vendors cannot change them and every request is checked against them. Here
// they sit in this browser tab so both patterns can be looked at; the sidebar
// is the only place that changes them.
const ON_OFF=[['off','なし'],['on','あり']];
// 指名制度: the switch's name, the word its marks and steps show, and the fee's name, each in Japanese and the English for the
// screens. They are said here only. English as the big players say it: a requested staff member (Fresha, Timely) and request
// pricing (Shortcuts, https://shortcuts.help/en/kb/request/non-request-anyone-pricing- ).
export const SHIMEI={ja:'指名制度',en:'Staff requests',word:'指名',wordEn:'Requested',fee:'指名料',feeEn:'Request fee'};
export const VENDOR_SWITCHES=[
  {key:'timing',label:'支払いの時期',choices:[['after','後払い'],['deposit','一部入金'],['before','全額前払い']],initial:'after'},
  // Whether the vendor gives customers a free quote (見積書) before the work.
  {key:'quote',label:'見積もり',choices:ON_OFF,initial:'on'},
  {key:'recurring',label:'定期利用',choices:ON_OFF,initial:'off'},
  // 指名制度 (a customer asks for a person, and pays the vendor's 指名料). It turns the 管理画面 and the 予約フォーム together: off, neither shows any of it.
  {key:'shimei',label:SHIMEI.ja,choices:ON_OFF,initial:'on'},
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
// 指名 (Requested: a customer asks for a person; Fresha, Timely, Phorest, ServiceTitan's preferred technician, Square's
// customer-chosen staff). Every screen asks this one place before showing anything of it: the marks, 指名 in 割り当て, 勤怠's
// counts and marks, 予約スケジュール, 顧客名簿's いつもの担当, 設定's 指名料 and its line in the 明細, and the help. Off, none of it shows. A one-person business has no
// one to ask for. SW: the word the screens show for it.
export const shimeiOn=()=>values.shimei==='on'&&values.staff!=='solo';
export const SW=SHIMEI.word;
// 「見本を最初に戻す」 also puts 指名 back to its first value (the other switches choose which samples are shown).
addEventListener('rough-sample-reset',()=>{const s=VENDOR_SWITCHES.find(x=>x.key==='shimei');if(values.shimei!==s.initial)setVendorSetting('shimei',s.initial);});
export function setVendorSetting(key,value){
  values[key]=value;
  try{sessionStorage.setItem(STORE,JSON.stringify(values));}catch{/* kept until reload */}
  dispatchEvent(new CustomEvent('vendor-settings',{detail:key}));
}

// Provisional: the only special-document screens the sample has. Which screens
// belong here is decided when the sidebar is sorted.
const SPECIAL_ROUTES=['/compliance/pa-reporting/','/compliance/reports/'];
export const vendorHides=path=>values.special==='off'&&SPECIAL_ROUTES.some(r=>path.startsWith(r));

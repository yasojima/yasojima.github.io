// 備品: the tools and consumables the business keeps, each at one place (the office or a registered vehicle). The same thing at two places is
// two lines. As ServiceTitan keeps stock (one line per item and location with its minimum; a count sets the number on hand to what was
// counted), without its purchase orders, transfers and values (仕様書/備品.md). In production kept per vendor on the server; the sample
// keeps them in this browser tab, written only when something is changed.
import {assets,plain,TODAY} from './rough-assets.js';
const STORE='sukimakun-preview-supplies-2';
export const KINDS={use:'消耗品',tool:'道具'};
export const OFFICE='office';
// 目標の数 (2026-12-24 本人「目標の個数っていうのを設定で決められるようにして」): goals {項目名: {office, car}} is set in 設定 › 備品の目標数, a
// number or null (not set). Each line of that name follows it, unless the line has its own (own: a number, or null for none), chosen in
// 備品を編集; the setting never writes over that one.
// [name, kind, goal at the office, goal on a vehicle] and the numbers now: the office first, then V-0001 … V-0007 (null: none there).
const SAMPLE=[
 ['軍手','use',40,6,[52,8,6,3,12,9,7,6]],
 ['養生テープ','use',20,3,[14,4,3,5,6,2,3,4]],
 ['ゴミ袋（大）','use',100,20,[180,24,20,35,40,12,22,null]],
 ['結束バンド','use',200,null,[350,null,null,null,null,null,null,null]],
 ['梱包フィルム','use',6,1,[4,null,1,2,2,null,null,null]],
 ['防じんマスク','use',50,null,[65,null,null,null,null,null,null,null]],
 ['床の保護シート','use',5,1,[8,null,1,0,2,null,null,null]],
 ['台車','tool',null,null,[2,1,1,2,2,null,null,1]],
 ['毛布','tool',null,null,[10,2,6,8,12,null,null,null]],
 ['固定ベルト','tool',null,null,[6,2,4,4,6,4,8,2]],
 ['はしご','tool',null,null,[1,null,1,1,null,null,null,1]],
 ['工具セット','tool',null,null,[1,1,1,1,1,1,1,1]],
 ['電動ドライバー','tool',null,null,[3,null,null,null,null,null,null,null]],
];
const WHO=['Kevin Doyle','Marcus Bell','Liam Walker','Noah Patel','Olivia Chen','Priya Nair'];
const DAYS=['2026-12-05T17:40','2026-12-04T16:15','2026-12-01T09:20','2026-11-28T17:05','2026-11-20T10:30','2026-10-30T15:10'];
function fresh(){
 const list=[];
 SAMPLE.forEach(([name,kind,office,car,counts],i)=>counts.forEach((n,j)=>{if(n===null)return;
  // Most were counted within the month; some have waited longer.
  const k=(i*2+j*5)%DAYS.length;
  list.push({id:'S-'+String(list.length+1).padStart(4,'0'),name,kind,place:j?'V-000'+j:OFFICE,count:n,...(name==='軍手'&&j===4?{own:10}:{}),
   log:[{at:'2026-10-02T10:00',who:'Alex Morgan',from:null,to:n+(kind==='use'?6:0)},{at:DAYS[k],who:WHO[(i+j)%WHO.length],from:n+(kind==='use'?6:0),to:n}]});}));
 return {list,imports:[],next:list.length+1,goals:Object.fromEntries(SAMPLE.filter(([,k])=>k==='use').map(([n,,office,car])=>[n,{office,car}]))};
}
export const supplies=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
const keep=()=>{const names=goalNames();for(const n of Object.keys(supplies.goals))if(!names.includes(n))delete supplies.goals[n];
 watchLow();try{sessionStorage.setItem(STORE,JSON.stringify(supplies));}catch{/* kept until reload */}dispatchEvent(new Event('rough-supplies'));};
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}delete supplies.low;Object.assign(supplies,fresh());watchLow();dispatchEvent(new Event('rough-supplies'));});

export const places=()=>[{value:OFFICE,label:'事務所'},...assets.vehicles.map(v=>({value:v.id,label:v.label}))];
// '' when its vehicle is no longer registered.
export const placeName=s=>places().find(p=>p.value===s.place)?.label||'';
export const NO_PLACE='保管場所なし';
// The thing with its place, for a sentence (a vehicle's own name ends in brackets, so none are put around it).
export const suppliedAt=s=>(placeName(s)?placeName(s)+'の':'')+s.name;
// The last count: a move is in the same record, but nobody counted then. Undefined for a line a move made, until it is counted.
export const lastCheck=s=>s.log.findLast(x=>!x.moved&&!x.carried);
// The consumables, each name once.
export const goalNames=()=>[...new Set(supplies.list.filter(s=>s.kind==='use').map(s=>s.name))];
export const goalSet=(name,place)=>supplies.goals[name]?.[place===OFFICE?'office':'car']??null;
export const goalFor=s=>s.kind!=='use'?null:s.own===undefined?goalSet(s.name,s.place):s.own;
export function setGoals(goals){supplies.goals=goals;keep();}
// A consumable below its goal (ServiceTitan makes its replenishment record then); a tool, or one without a goal, has no state.
export const stateOf=s=>{const n=goalFor(s);return n==null?'':s.count<n?'low':'ok';};
// By place, the office first, then as they were added.
export const byPlace=(a,b)=>{const at=places().map(p=>p.value),n=s=>at.indexOf(s.place)+1||99;return n(a)-n(b)||a.id.localeCompare(b.id);};
// The lines short now, for the one notice of the bell and the dashboard (rough-chores.js). rise goes up by each line that comes to be
// short, whatever made it so (a count, the setting, a new line) and never down, so the notice comes again only for one more.
export const lowList=()=>supplies.list.filter(s=>stateOf(s)==='low').sort(byPlace);
export const lowRise=()=>supplies.rise;
function watchLow(){const now=lowList().map(s=>s.id);supplies.rise=supplies.low?supplies.rise+now.filter(id=>!supplies.low.includes(id)).length:0;supplies.low=now;}
if(!supplies.low)watchLow();
// Not counted for a month or more: the monthly check is due.
const monthAgo=()=>{const d=new Date(TODAY+'T12:00'),day=d.getDate();d.setMonth(d.getMonth()-1);if(d.getDate()!==day)d.setDate(0);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
// A line never counted waits from the day it was made.
export const checkDue=s=>(lastCheck(s)||s.log[0]).at.slice(0,10)<=monthAgo();
// A name typed with other spaces, widths, brackets or capitals than one already in the list is that thing: it takes the name as it stands,
// so its goal and its other places go with it. but: the line being changed.
// Numbers beside each other stay apart: 1-12 is not 11-2.
const thing=s=>plain(s.normalize('NFKC').replace(/(\d)[\s\-‐]+(?=\d)/g,'$1_'));
export const sameThing=(a,b)=>thing(a)===thing(b);
export const knownName=(typed,but=null)=>{const all=supplies.list.filter(s=>s!==but);return (all.find(s=>s.name===typed)||all.find(s=>sameThing(s.name,typed)))?.name||typed;};
// Only the way a name is written changed: every place of the thing is written so, and its goal goes with it. How many other lines it changed.
export function respell(from,to){
 const rows=supplies.list.filter(s=>s.name===from);rows.forEach(s=>{s.name=to;});
 if(supplies.goals[from]){supplies.goals[to]||=supplies.goals[from];delete supplies.goals[from];}
 keep();return rows.length-1;
}
export const sameSupply=(name,place,but=null)=>supplies.list.some(s=>s!==but&&s.name===name&&s.place===place);
// A count: the number becomes what was counted, and who, when and before → after stay. The same number is a check too.
export function countSupply(s,to,who,at){s.log.push({at,who,from:s.count,to});s.count=to;keep();}
export function addSupply(next,count,who,at){const s={id:'S-'+String(supplies.next++).padStart(4,'0'),...next,count,log:[{at,who,from:null,to:count}]};supplies.list.push(s);keep();return s;}
// The lines of a CSV put in together (rough-assets-csv.js), and taken back: one counted or moved since stays.
export function addSupplies(list,file,who,t){
 const at=stamp(t),ids=list.map(({count,...v})=>{const s={id:'S-'+String(supplies.next++).padStart(4,'0'),...v,count,log:[{at,who,from:null,to:count}]};supplies.list.push(s);return s.id;}),id='I-'+String(supplies.next++).padStart(4,'0');
 supplies.imports=[...(supplies.imports||[]),{id,t,file,ids}];keep();return id;
}
export function undoSupplies(id){
 const x=(supplies.imports||[]).find(b=>b.id===id);if(!x||x.undone)return {gone:0,kept:0};
 const mine=supplies.list.filter(s=>x.ids.includes(s.id)),go=mine.filter(s=>s.log.length===1);
 supplies.list=supplies.list.filter(s=>!go.includes(s));x.undone={n:go.length};keep();return {gone:go.length,kept:mine.length-go.length};
}
const stamp=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());};
// Some of a tool goes to another place: taken off this line and put on that place's line, which is made when there is none. Both lines
// keep the record, with the names of the places as they were, so it still reads after a vehicle is renamed or gone. A line left at 0
// stays: 管理者権限以上 deletes it.
export const supplyAt=(name,place)=>supplies.list.find(s=>s.name===name&&s.place===place);
export function carrySupply(s,place,n,who,at){
 let to=supplyAt(s.name,place);if(!to){to={id:'S-'+String(supplies.next++).padStart(4,'0'),name:s.name,kind:s.kind,place,count:0,log:[]};supplies.list.push(to);}
 const places=[placeName(s)||NO_PLACE,placeName(to)];
 for(const [line,by] of [[s,-n],[to,n]]){line.log.push({at,who,carried:n,places,from:line.count,to:line.count+by});line.count+=by;}
 keep();return to;
}
// The place put right in 備品を編集 (the whole line).
export function moveSupply(s,place,who,at){if(place===s.place)return;const from=placeName(s)||NO_PLACE;s.place=place;s.log.push({at,who,moved:[from,placeName(s)]});keep();}
// Renamed, it keeps the goal set for its old name, unless the new name has one.
export function changeSupply(s,{place,...next},who,at){const was=supplies.goals[s.name];Object.assign(s,next);if(was&&s.kind==='use'&&!supplies.goals[s.name])supplies.goals[s.name]={...was};moveSupply(s,place,who,at);keep();}
// The whole line put together with the same thing's line at another place: that line keeps its own goal and records, with where the number
// came from; this one goes.
export function joinSupply(s,to,who,at){to.log.push({at,who,carried:s.count,places:[placeName(s)||NO_PLACE,placeName(to)],from:to.count,to:to.count+s.count});to.count+=s.count;dropSupply(s);}
export function dropSupply(s){supplies.list=supplies.list.filter(x=>x!==s);keep();}

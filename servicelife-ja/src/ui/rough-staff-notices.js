import {BELL} from './rough-bell-kinds.js';
import {sampleBookings,bookingHref,teamOf,NOW,sampleKey} from './rough-bookings-view.js';
import {soloStaff} from './rough-staff.js';
import {opensBookings} from './rough-chores.js';
import {BK} from './rough-chat-store.js';
import {routeHash} from '../core/router.js';

// あなたの予定の変更: what changed in the times a person goes out (Jobber: Today's schedule changed, and the
// email of an assignment). Kept here only; the bell and the dashboard's 今日やること read it. In production the server makes the
// same notices and sends them as the phone app's notifications and as mail (仕様書/ダッシュボード.md).
//
// A booking's 途中経過 (events) does not say who was on it before, so each booking's plan (who goes when) is kept
// here and compared when the booking gets a new event. A notice holds that event's key: when the event goes away
// (取り消す, 見本を最初に戻す), the notice goes too. The plans are kept per sample set, as 予約一覧 keeps its samples.
const STORE='sukimakun-preview-staff-notices-1';
const KIND={add:[BELL.plan.add,'green'],move:[BELL.plan.move,'orange'],drop:[BELL.plan.drop,'grey'],unset:[BELL.plan.unset,'grey'],cancel:[BELL.plan.cancel,'red']};
const pad=n=>String(n).padStart(2,'0');
// Short, so a moved date (前 → 後, without the weekdays) and the customer fit on the bell's one line.
const when=(s,day=true)=>{const d=new Date(s);return (d.getMonth()+1)+'/'+d.getDate()+(day?'（'+'日月火水木金土'[d.getDay()]+'）':' ')+d.getHours()+':'+pad(d.getMinutes());};
const dayOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const TODAY=dayOf(NOW);
const state=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}})();
const save=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(state));}catch{/* kept until reload */}};
// 「見本を最初に戻す」 (rough-sample-reset): the notices of every set of samples go, as their bookings start again.
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}for(const k of Object.keys(state))delete state[k];});
const evKey=e=>e.t+'|'+e.text;
const people=who=>who?teamOf(who)||[who]:[];
// Who goes when: person → sorted 'what|at'. A cancelled booking holds nobody. Added dates only once the customer said yes.
function plan(b){
 const out={},add=(who,what,at)=>{for(const p of people(who))(out[p]||=[]).push(what+'|'+at);};
 if(b.status!=='cancelled'){
  if(b.at)add(b.staff,'作業',b.at);
  for(const x of b.extra||[])if(x.ok&&x.at)add(x.staff||(soloStaff()?b.staff:''),'追加の日時',x.at);
  if(b.survey?.at)add(b.survey.staff,'下見',b.survey.at);
 }
 for(const k in out)out[k].sort();
 return out;
}
const lastT=b=>Math.max(0,...(b.events||[]).map(e=>e.t));
// One person's change: dates moved (same kind of visit), added, or taken away (and why).
function diff(b,before,after){
 const gone=before.filter(x=>!after.includes(x)),came=after.filter(x=>!before.includes(x)),out=[];
 for(const x of [...came]){const [what]=x.split('|'),o=gone.find(y=>y.startsWith(what+'|'));if(o){gone.splice(gone.indexOf(o),1);came.splice(came.indexOf(x),1);out.push({kind:'move',what,old:o.split('|')[1],at:x.split('|')[1]});}}
 for(const x of came){const [what,at]=x.split('|');out.push({kind:'add',what,at});}
 for(const x of gone){const [what,old]=x.split('|');out.push({kind:b.status==='cancelled'?'cancel':what==='作業'&&!b.at?'unset':'drop',what,old});}
 return out;
}
// Called whenever someone looks (the bell counts every few seconds). me: the person looking, who made the change if
// any was made since; nobody is told about their own change.
function sync(me){
 if(soloStaff())return null;
 const key=sampleKey(),list=sampleBookings();
 let bucket=state[key],changed=false;
 if(!bucket){bucket=state[key]={snap:Object.fromEntries(list.map(b=>[b.no,{plan:plan(b),last:lastT(b)}])),list:[],read:{}};save();return bucket;}
 const byNo=new Map(list.map(b=>[b.no,b]));
 for(const b of list){
  const was=bucket.snap[b.no],now=plan(b),last=lastT(b);
  if(!was){bucket.snap[b.no]={plan:now,last};changed=true;continue;}
  if(last>was.last){
   const e=b.events.reduce((a,x)=>x.t>a.t?x:a),anchor=evKey(e);
   for(const who of new Set([...Object.keys(was.plan),...Object.keys(now)])){
    if(who===me)continue;
    diff(b,was.plan[who]||[],now[who]||[]).forEach((c,i)=>{const id=anchor+'|'+who+'|'+i;bucket.list=bucket.list.filter(n=>n.id!==id);bucket.list.push({id,no:b.no,who,...c,t:e.t,anchor});});
   }
  }
  if(last!==was.last||JSON.stringify(now)!==JSON.stringify(was.plan)){bucket.snap[b.no]={plan:now,last};changed=true;}
 }
 // A notice whose event is gone (the change was taken back) goes too.
 const kept=bucket.list.filter(n=>{const b=byNo.get(n.no);return !b||(b.events||[]).some(e=>evKey(e)===n.anchor);});
 if(kept.length!==bucket.list.length){bucket.list=kept;changed=true;}
 if(changed)save();
 return bucket;
}
// The person's notices, newest first, each with what the screens show. Only one's own, whatever the role.
// An older notice about the same booking counts as read once a newer one has come (the newer one says how it is now).
export function staffNotices(me){
 const bucket=sync(me);if(!bucket||!me)return [];
 const byNo=new Map(sampleBookings().map(b=>[b.no,b])),latest=new Set();
 return bucket.list.filter(n=>n.who===me&&byNo.has(n.no)).sort((a,b)=>b.t-a.t).map(n=>{
  const newer=latest.has(n.no);latest.add(n.no);
  const b=byNo.get(n.no),[label,color]=KIND[n.kind],tag=n.what==='作業'?'':'（'+n.what+'）';
  const text=(n.kind==='move'?when(n.old,false)+' → '+when(n.at,false):when(n.at||n.old))+tag+'　'+b.name+'　'+b.no;
  return {...n,label,color,text,read:bucket.read[n.id]==null?newer:!!bucket.read[n.id],today:[n.at,n.old].some(x=>x?.slice(0,10)===TODAY)};
 });
}
// on false: back to unread (0, kept apart from never opened, as an older notice about a booking counts as read on its own).
export function markRead(ids,on=true){const bucket=state[sampleKey()];if(!bucket)return;for(const id of ids)bucket.read[id]=on?1:0;save();dispatchEvent(new Event('rough-staff-notices'));}
// Where a notice opens: the booking in 予約一覧; for 担当スタッフ (who has no 予約一覧), the dashboard (今日やること) when it
// is about today, else the booking's own talk in 社内チャット while they still go to it. null: nothing more to open.
export function noticeHref(n,me,role){
 if(opensBookings(role))return bookingHref(n.no);
 if(n.today)return routeHash(role,'/dashboard/',new URLSearchParams({rough:'1'}));
 const b=sampleBookings().find(x=>x.no===n.no);
 return b&&(plan(b)[me]||[]).length?routeHash(role,'/chat/',new URLSearchParams({rough:'1',room:BK+n.no})):null;
}
// When a notice came, as the bell shows it: the time today, else the date before it (the year too, when another).
export const noticeTime=t=>{const d=new Date(t),hm=d.getHours()+':'+pad(d.getMinutes());return dayOf(t)===TODAY?hm:(d.getFullYear()===new Date(NOW).getFullYear()?'':d.getFullYear()+'/')+(d.getMonth()+1)+'/'+d.getDate()+' '+hm;};

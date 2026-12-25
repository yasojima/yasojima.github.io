import {idOf} from './rough-staff.js';
import {NOW,sampleKey,replyIds} from './rough-bookings-view.js';

// What each person has opened on the bell, and when each line came (2026-12-23 本人). One store for every kind of line, by person and
// role: at {id: when it came}, read {id: the order it was opened in}, off {kind: not shown (設定 › 通知)}, back {id: put back to unread by hand}, level {id: how short},
// from {sample: its lines were counted once}. A line's id says the thing and its reason, so a new reason is a new line, unread. In
// production the server keeps these per person and stamps the time as it makes the notice, shown in the company's time zone.
const STORE='sukimakun-preview-bell-1';
const all=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}})();
const save=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(all));}catch{/* kept until reload */}};
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}for(const k of Object.keys(all))delete all[k];});
const bucket=(me,role)=>all[idOf(me)+'|'+role]||={at:{},read:{},back:{},level:{},from:{}};
// The lines about bookings, money and due dates start with this: their samples change with the vendor's settings (sampleKey).
export const choreId=(...parts)=>['c',sampleKey(),...parts].join('|');
// Money whose deadline is near (moneyDues): the same mark from the bell and from the dashboard's お金の期日.
export const moneyId=d=>choreId('soon',d.b.no,d.kind,d.due);
export function setBellRead(me,role,id,on){
 if(!id)return;const b=bucket(me,role);if(!!b.read[id]===!!on)return;
 if(on){b.read[id]=Date.now();delete b.back[id];}else{delete b.read[id];b.back[id]=1;}save();dispatchEvent(new Event('rough-bell-read'));
}
export const bellRead=(me,role,id)=>!!bucket(me,role).read[id];
// Gives each line its time and whether it was opened. t: known from the thing itself; guess: the best the sample has for what was there
// at the first look, kept so it does not move (a line that comes up later came now); level: a line that gets worse (人員の不足) comes
// again, unread. own {get, set}: a line whose thing keeps the mark. The sample's bookings run a minute or two past its now: not shown.
export function stampLines(me,role,list){
 const b=bucket(me,role),group=id=>id.startsWith('c|')?sampleKey():'',known={'':b.from[''],[sampleKey()]:b.from[sampleKey()]};let changed=false;
 for(const x of list){
  if(x.level!=null){const was=b.level[x.id];if(was!==x.level){if(was!=null&&x.level>was){b.at[x.id]=NOW;delete b.read[x.id];}b.level[x.id]=x.level;changed=true;}}
  if(x.t==null){if(!(x.id in b.at)){b.at[x.id]=known[group(x.id)]?NOW:x.guess??NOW;changed=true;}x.t=b.at[x.id];}
  x.t=Math.min(x.t,NOW);
  x.read=x.own?x.own.get():!!b.read[x.id];x.order=b.read[x.id]||0;x.back=!!b.back[x.id];
  x.setRead=x.own?x.own.set:on=>setBellRead(me,role,x.id,on);
 }
 for(const k of Object.keys(known))if(!known[k]){b.from[k]=1;changed=true;}
 if(changed)save();
 return list;
}
// The marks of lines that are gone (put right) go too, so the same thing happening again comes unread. Left alone: the lines of the
// other samples, 定時レポート (r|), whose module comes a little after the screen, and the replies that wait on a booking not on this bell.
export function dropGone(me,role,list){
 const b=bucket(me,role),here=new Set([...list.map(x=>x.id),...replyIds()]),mine='c|'+sampleKey()+'|';let changed=false;
 for(const part of [b.at,b.read,b.back,b.level])for(const id of Object.keys(part))if(!here.has(id)&&!id.startsWith('r|')&&(!id.startsWith('c|')||id.startsWith(mine))){delete part[id];changed=true;}
 if(changed)save();
}
// The kinds a person's bell leaves out (設定 › 通知; Jobber's Customize Feed), all shown until they choose. The marks above are kept for these
// lines too, so a kind shown again comes back as it was, opened or not.
export const bellOff=(me,role)=>bucket(me,role).off||{};
export function setBellOff(me,role,key,off){const b=bucket(me,role);b.off||={};if(off)b.off[key]=1;else delete b.off[key];save();dispatchEvent(new Event('rough-bell-off'));}
// How long a line that only tells something stays after it was opened (HubSpot and Housecall Pro keep a month as well).
export const stillTold=t=>NOW-t<30*864e5;

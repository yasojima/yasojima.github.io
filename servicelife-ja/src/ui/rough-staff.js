// The staff and their work times (勤怠), shared by 勤怠, 予約一覧 (who can be assigned at a
// booked time), 社内チャット and 経費. In production the staff come from 設定 › 利用者と権限 and
// the times are kept on the server. Sample rows only, kept in this browser tab.
import {vendorSetting} from '../core/vendor-settings.js';
const STORE='sukimakun-preview-shifts-3';
const pad=n=>String(n).padStart(2,'0');
// field: goes out to the sites (can be assigned to a booking). notify: the phone app's
// notifications, as of the last time the app was opened (null = on).
export const STAFF=[
 {name:'Alex Morgan',field:true,notify:null},
 {name:'Priya Nair',field:true,notify:null},
 {name:'Marcus Bell',field:true,notify:'2026-12-07'},
 {name:'Kevin Doyle',field:true,notify:null},
 {name:'Jordan Rivera',field:false,notify:null},
];
const S=(from,to)=>({from,to});
// The usual week, Sunday first (getDay order). null = 休み.
const USUAL={
 'Alex Morgan':[null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00'),null],
 'Priya Nair':[null,S('08:00','17:00'),S('08:00','17:00'),null,S('08:00','17:00'),S('08:00','17:00'),S('08:00','17:00')],
 'Marcus Bell':[null,null,S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30'),S('07:30','16:30')],
 'Kevin Doyle':[null,S('09:00','15:00'),null,S('09:00','15:00'),null,S('09:00','15:00'),null],
 'Jordan Rivera':[null,S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),S('09:00','17:00'),null],
};
// A day off asked for after the bookings were assigned, so the screens show what that looks like.
const DAYS={'Marcus Bell|2026-12-11':{off:true}};
// Actual work (勤務開始・勤務終了), pressed on the dashboard (in the app, its first screen).
const PUNCHES={'Alex Morgan|2026-12-07':{from:'07:56',to:'17:08'},'Priya Nair|2026-12-07':{from:'08:03',to:'17:12'},'Kevin Doyle|2026-12-07':{from:'09:01',to:''}};
const fresh=()=>({usual:structuredClone(USUAL),days:structuredClone(DAYS),punches:structuredClone(PUNCHES)});
export const shiftState=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
export const keepShifts=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(shiftState));}catch{/* kept until reload */}dispatchEvent(new Event('rough-shifts'));};
export const soloStaff=()=>vendorSetting('staff')==='solo';
// The people shown: a one-person business shows only that person (the signed-in one, else the first).
export const people=(me='')=>{const all=STAFF.map(s=>s.name);return soloStaff()?[all.includes(me)?me:all[0]]:all;};
export const staffInfo=name=>STAFF.find(s=>s.name===name);
// The shift of one person on one day ('YYYY-MM-DD'): the day's own change, else the usual week.
export const shiftOf=(who,date)=>{const own=shiftState.days[who+'|'+date];if(own)return own.off?null:own;return shiftState.usual[who]?.[new Date(date+'T12:00').getDay()]||null;};
// Field staff working at that moment ('YYYY-MM-DDTHH:MM'): 予約一覧 offers only these people.
export function workingAt(at){
 if(!at)return [];
 const date=at.slice(0,10),time=at.slice(11,16);
 return STAFF.filter(s=>s.field).map(s=>s.name).filter(n=>{const s=shiftOf(n,date);return s&&s.from<=time&&time<s.to;});
}
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// The actual start and end of work that day ({from,to}; to is '' while working).
export const punchOf=(who,date)=>(shiftState.punches||{})[who+'|'+date]||null;
export function punch(who,date,time){
 shiftState.punches=shiftState.punches||{};const k=who+'|'+date,p=shiftState.punches[k];
 if(!p)shiftState.punches[k]={from:time,to:''};else if(!p.to)p.to=time;
 keepShifts();return shiftState.punches[k];
}

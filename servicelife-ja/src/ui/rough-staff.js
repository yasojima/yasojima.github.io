// The staff and their work times (勤怠), shared by 勤怠, 予約一覧 (who can be assigned at a
// booked time), 社内チャット and 経費. In production the staff come from 設定 › 利用者と権限 and
// the times are kept on the server. Sample rows only, kept in this browser tab.
import {vendorSetting} from '../core/vendor-settings.js';
const STORE='sukimakun-preview-shifts-3';
const pad=n=>String(n).padStart(2,'0');
// field: goes out to the sites (can be assigned to a booking). notify: the phone app's
// notifications, as of the last time the app was opened (null = on).
// pay: how the person is paid (時給 hour・日当 day・月給 month) and the amount, for 人件費 in 集計レポート.
// role and dept: the role (利用者と権限) and 部署. All of these are edited in 設定 › スタッフとチーム.
const STAFF_SAMPLE=[
 {name:'Alex Morgan',role:'company_admin',dept:'全社共通',field:true,notify:null,pay:{how:'hour',rate:36}},
 {name:'Priya Nair',role:'company_admin',dept:'営業部',field:true,notify:null,pay:{how:'hour',rate:34}},
 {name:'Marcus Bell',role:'technician',dept:'',field:true,notify:'2026-12-07',pay:{how:'day',rate:260}},
 {name:'Kevin Doyle',role:'technician',dept:'',field:true,notify:null,pay:{how:'hour',rate:30}},
 {name:'Jordan Rivera',role:'csr',dept:'経理部',field:false,notify:null,pay:{how:'month',rate:5200}},
];
// チーム (the people sent out together): 予約一覧 assigns a team like one person, 経費 can name one.
const TEAMS_SAMPLE={'Aチーム':['Alex Morgan','Marcus Bell'],'Bチーム':['Priya Nair','Marcus Bell'],'Cチーム':['Alex Morgan','Priya Nair','Marcus Bell']};
const ROSTER='sukimakun-preview-staff-1';
const roster=(()=>{try{return JSON.parse(sessionStorage.getItem(ROSTER));}catch{return null;}})();
// Changed in place, so every screen that imported them sees the change. Written only when changed.
export const STAFF=roster?.staff||structuredClone(STAFF_SAMPLE);
export const TEAMS=roster?.teams||structuredClone(TEAMS_SAMPLE);
export const keepStaff=()=>{try{sessionStorage.setItem(ROSTER,JSON.stringify({staff:STAFF,teams:TEAMS}));}catch{/* kept until reload */}dispatchEvent(new Event('rough-staff'));};
export const PAY_HOW={hour:'時給',day:'日当',month:'月給'};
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
// Days and hours worked between two dates ('YYYY-MM-DD'): the pressed times (実績) where there are
// any, otherwise the planned shift (予定), up to the sample's today; planned only after it.
export function workedBetween(who,from,to,today){
 let days=0,minutes=0,actual=0;
 const m=t=>+t.slice(0,2)*60+ +t.slice(3,5);
 for(const d=new Date(from+'T12:00');ymd(d)<=to;d.setDate(d.getDate()+1)){
  const date=ymd(d),p=punchOf(who,date),s=shiftOf(who,date);
  if(p&&p.to&&date<=today){days++;minutes+=m(p.to)-m(p.from);actual++;}
  else if(s){days++;minutes+=m(s.to)-m(s.from);}
 }
 return {days,hours:Math.round(minutes/6)/10,actual};
}

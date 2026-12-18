// 社内の予定 (Jobber's events, https://help.getjobber.com/en/articles/events ): a meeting or a training for the whole business, shown to
// everyone on 予約スケジュール. It holds nobody's time: 割り当て does not read it. Sample rows only, kept in this browser tab.
import {NOW} from './rough-bookings-view.js';
import {reminderDates} from './rough-tasks.js';
const STORE='sukimakun-preview-events-1';
const FIRST=[
 {id:'ev1',text:'全体ミーティング',date:'2026-11-30',time:'08:30',len:.5,repeat:'week',note:'事務所に集まります。'},
 {id:'ev2',text:'安全講習の申し込み締め切り',date:'2026-12-10',time:'',len:1,repeat:'none',note:''},
];
let list=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||structuredClone(FIRST);}catch{return structuredClone(FIRST);}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(list));}catch{/* kept until reload */}dispatchEvent(new Event('rough-events'));};
addEventListener('rough-sample-reset',()=>{try{sessionStorage.removeItem(STORE);}catch{/* nothing kept */}list=structuredClone(FIRST);dispatchEvent(new Event('rough-events'));});
export const saveEvent=e=>{if(!e.id)e.id='ev'+Date.now().toString(36);if(!list.includes(e))list.push(e);keep();};
export const removeEvent=e=>{list=list.filter(x=>x!==e);keep();};
// Each date an event falls on between two days: [{e, date}].
export const eventsBetween=(from,to)=>list.flatMap(e=>reminderDates({due:e.date,repeat:e.repeat,done:[]},from,to).map(x=>({e,date:x.date})));
// Past its time, it is marked by itself (Jobber greys an event once its time has gone).
export const eventPast=(e,date)=>+new Date(date+'T'+(e.time||'23:59'))+(e.time?e.len*36e5:0)<=NOW;

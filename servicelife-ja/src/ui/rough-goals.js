import {shiftState,keepShifts,ymd,closedDay} from './rough-staff.js';
import {groups,groupPeople,shiftGroups} from './rough-groups.js';

// 目標人数 (2026-12-16 本人「それぞれの列に対して目標値がある」「一括で基準となる初期設定をしつつ、個別でもできる」): how many
// people each day needs, each group (rough-groups.js) apart. The 初期設定 is one number for each day of the week, set in one window
// (rough-goal-dialog.js) opened from 設定 › 勤怠管理; a day with more or less work has its own number, set on that day in 勤怠管理's table (Airシフト: 必要人数 by
// 曜日, then 特定の日だけ). Kept with the shifts, the one place read by the table's foot, 設定 and the bell:
// {base:[{from, [group's id]:[7]}] by weekday (日曜 first, 0 = not set), each from the day it was saved so the days before keep
// the goal they had; days:{date:{[group's id]:n}} the days with a number of their own, whatever the 初期設定 is; before: how many days ahead the bell warns}.
// Read only by a copy of the screens still in a browser's cache (a missing export stops the page).
export const GOAL_GROUPS=[['site','現場'],['office','事務']],GOAL_MAX=50;
// The sample (a business starts with none, as in production): a week with days over, short and just right.
const fresh=()=>({base:[{from:'',site:[0,10,10,13,10,12,12],office:[0,3,3,3,2,3,1]}],days:{'2026-12-08':{site:14}},before:3});
export const goalState=()=>shiftState.goals||(shiftState.goals=fresh());
const dayAdd=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ymd(d);};
const weekdayOf=s=>new Date(s+'T12:00').getDay();
const none=()=>Array(7).fill(0);
const baseAt=date=>goalState().base.filter(b=>b.from<=date).at(-1);
export const baseGoal=(date,g)=>baseAt(date)?.[g]?.[weekdayOf(date)]||0;
export const goalOn=(date,g)=>goalState().days[date]?.[g]??baseGoal(date,g);
// Whether the day has its own number (この日だけ変更).
export const goalChanged=(date,g)=>goalState().days[date]?.[g]!==undefined;
// values: {[group's id]: n, or null to go back to the 初期設定}. A number the same as the 初期設定 is kept, so the day stays as chosen when that changes.
export const setGoal=(date,values)=>{const own=Object.fromEntries(Object.entries({...goalState().days[date],...values}).filter(([,n])=>n!=null));
 if(Object.keys(own).length)goalState().days[date]=own;else delete goalState().days[date];keepShifts();};
export const weekGoals=today=>{const b=baseAt(today);return Object.fromEntries(groups().map(({id})=>[id,[...(b[id]||none())]]));};
export const setWeekGoals=(week,before,today)=>{const s=goalState();s.base=[...s.base.filter(b=>b.from<today),{from:today,...week}];s.before=before;keepShifts();};
// リセット (目標人数を設定): from today on nothing is set, by weekday or for one day; the days before keep the goal they had.
export const clearGoals=today=>{const s=goalState();s.base=[...s.base.filter(b=>b.from<today),{from:today}];
 s.days=Object.fromEntries(Object.entries(s.days).filter(([d])=>d<today));keepShifts();};
export const anyGoal=()=>shiftGroups().some(({id})=>goalState().base.at(-1)[id]?.some(Boolean)||Object.values(goalState().days).some(d=>d[id]));
// A weekday closed every week (定休日): nothing to set for it. The next 8 of them, so 隔週 and 第○曜日 stay open.
export const closedWeekday=(w,today)=>{const first=dayAdd(today,(w-weekdayOf(today)+7)%7);return [...Array(8)].every((_,i)=>closedDay(dayAdd(first,i*7)));};
// The groups on the shifts the business has people in: [id, name].
export const goalGroups=()=>shiftGroups().filter(g=>groupPeople(g.id).length).map(g=>[g.id,g.name]);

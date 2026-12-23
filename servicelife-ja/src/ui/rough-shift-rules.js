import {BELL} from './rough-bell-kinds.js';
import {shiftState,keepShifts,STAFF,idOf,nameOf,soloStaff,inShift} from './rough-staff.js';
import {routeHash} from '../core/router.js';
import {stillTold} from './rough-bell-read.js';

// Two rules around a person's シフトの初期設定 (2026-12-16 本人「手順が変わるかどうかで、スイッチがいるかいらないか」: not a label on the
// person, シフト制 or 固定, only where the steps differ):
// 1. Whether a change the staff make to their own 初期設定 needs 管理者's OK, one answer for the business in 設定 › 勤怠管理
//    (Homebase: manager approval for availability changes, https://www.joinhomebase.com/employee-scheduling/employee-availability-tracker ;
//    7shifts: availability approvals, https://kb.7shifts.com/hc/en-us/articles/33770703246099 ). 要らない at first.
// 2. Who does not hand in their shifts (シフトの提出), person by person, set by 管理者 in the person's シフトの初期設定: someone
//    working the same days every week is not told 「未提出です」 each period. Their days follow the 初期設定, and a day off is
//    asked for as 休暇の申請 in every period.
export const patternNeedsOk=()=>!soloStaff()&&!!shiftState.patternOk;
export const setPatternNeedsOk=on=>{shiftState.patternOk=!!on;keepShifts();};
export const submits=who=>inShift(who)&&!(shiftState.noSubmit||[]).includes(idOf(who));
export function setSubmits(who,on){const id=idOf(who),rest=(shiftState.noSubmit||[]).filter(x=>x!==id);shiftState.noSubmit=on?rest:[...rest,id];}

// A change asked for: {id, who, pattern, week (the 初期設定 as asked), was:{pattern, week}, t, state: wait・ok・no・drop, by, byId, at,
// why (取り消しの理由, may be ''), seen (the person has opened the answer on the bell)}. One waiting for each person.
// The sample: one of 担当スタッフ's (Kevin Doyle) answered already, so their 申請 › 履歴 has a 初期設定の変更 in it.
const PATTERN_SEED=()=>{const d=(f,t)=>({from:f,to:t}),wk=[null,d('09:00','15:00'),null,d('09:00','15:00'),null,d('09:00','15:00'),null];
 return [{id:'S-1',who:idOf('Kevin Doyle'),pattern:{how:'week',monthly:[]},week:[null,d('09:00','15:00'),d('09:00','15:00'),d('09:00','15:00'),null,d('09:00','15:00'),null],
  was:{pattern:{how:'week',monthly:[]},week:wk},t:+new Date(2026,11,7,9,0),state:'no',by:'Alex Morgan',byId:idOf('Alex Morgan'),at:+new Date(2026,11,7,11,30),why:'火曜日は人数が足りているため、今の形でお願いします。',seen:true}];};
export const patternAsks=()=>shiftState.patternAsks||(shiftState.patternAsks=PATTERN_SEED());
export const patternAskOf=who=>patternAsks().find(a=>a.state==='wait'&&a.who===idOf(who))||null;
export function askPattern(who,next,was,t){
 const list=patternAsks(),old=patternAskOf(who);if(old)list.splice(list.indexOf(old),1);
 list.push({id:'S-'+(Math.max(0,...list.map(a=>+a.id.slice(2)||0))+1),who:idOf(who),...structuredClone(next),was:structuredClone(was),t,state:'wait'});keepShifts();
}
export const PATTERN_HREF=(role,who)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',show:'pattern',who}));
// The bell: the person, the answer (in grey once opened) (the changes waiting are 管理者's, rough-shift-submit.js askBellItems).
export function patternBellItems(me,role){
 if(soloStaff())return [];
 const told=patternAsks().filter(a=>['ok','no'].includes(a.state)&&a.who===idOf(me)&&stillTold(a.at)).map(a=>({kind:a.state==='ok'?BELL.patternDone.ok:BELL.patternDone.no,text:a.why||(a.by||'管理者')+'さんが返事をしました',color:a.state==='ok'?'green':'grey',
  id:'told|'+a.id,t:a.at,own:{get:()=>!!a.seen,set:on=>{if(!!a.seen!==on){a.seen=on;keepShifts();}}},open:()=>{location.hash=PATTERN_HREF(role,a.who);}}));
 return told;
}

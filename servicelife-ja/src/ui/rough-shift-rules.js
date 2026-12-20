import {shiftState,keepShifts,STAFF,idOf,nameOf,soloStaff,inShift} from './rough-staff.js';
import {routeHash} from '../core/router.js';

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
export const patternAsks=()=>shiftState.patternAsks||(shiftState.patternAsks=[]);
export const patternAskOf=who=>patternAsks().find(a=>a.state==='wait'&&a.who===idOf(who))||null;
export function askPattern(who,next,was,t){
 const list=patternAsks(),old=patternAskOf(who);if(old)list.splice(list.indexOf(old),1);
 list.push({id:'S-'+(Math.max(0,...list.map(a=>+a.id.slice(2)||0))+1),who:idOf(who),...structuredClone(next),was:structuredClone(was),t,state:'wait'});keepShifts();
}
export const PATTERN_HREF=(role,who)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',show:'pattern',who}));
// The bell: 管理者権限以上, each change waiting; the person, the answer until they open it.
export function patternBellItems(me,role){
 if(soloStaff())return [];
 const waits=role==='company_admin'?patternAsks().filter(a=>a.state==='wait'&&STAFF.some(p=>p.id===a.who)).map(a=>({kind:'初期設定の変更の申請',text:nameOf(a.who)+'さんが、シフトの初期設定の変更を申請しています',href:PATTERN_HREF(role,a.who)})):[];
 const told=patternAsks().filter(a=>['ok','no'].includes(a.state)&&a.who===idOf(me)&&!a.seen).map(a=>({kind:a.state==='ok'?'初期設定の変更が承認されました':'初期設定の変更が取り消されました',text:a.why||(a.by||'管理者')+'さんが返事をしました',color:a.state==='ok'?'green':'grey',
  open:()=>{a.seen=true;keepShifts();location.hash=PATTERN_HREF(role,a.who);}}));
 return [...waits,...told];
}

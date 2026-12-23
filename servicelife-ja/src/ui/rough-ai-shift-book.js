// The shifts lent to スキマくんAI (rough-ai-shift.js), by the screens' own functions: the period now taken, who has handed in, each
// day as 勤怠管理 shows it. A person who is not 管理者権限以上 is lent only their own days.
import {STAFF,idOf,closedDay,leaveIdOn,defaultShift,markOf,markText,inShift,soloStaff} from './rough-staff.js';
import {submitOn,openPeriod,closeText,isLate,todayNow,subOf,stateOf,missing,askedToSubmit,datesIn,plannedShift,shiftText,wishedOff,askOn,shortOn,decidedPeriod} from './rough-shift-submit.js';
import {submits} from './rough-shift-rules.js';
import {anyGoal} from './rough-goals.js';
import {decidedOn,nameOf} from './rough-staff.js';
import {isAdmin} from './rough-chores.js';
const cut=s=>s?{from:s.from,to:s.to}:null;
export function shiftBook(me,role){
 const admin=isAdmin(role),on=submitOn(),today=todayNow(),o=on?openPeriod(today):null,mine=who=>admin||idOf(who)===idOf(me);
 return {on,solo:soloStaff(),admin,today,open:o&&!decidedPeriod(o.from)?{from:o.from,to:o.to,close:closeText(o.from),late:isLate(o.from,today)}:null,
  names:STAFF.map(p=>p.name).filter(n=>mine(n)&&inShift(n)),asked:admin&&o?askedToSubmit().map(nameOf):[],missing:admin&&o?missing(o.from,today).map(nameOf):[],goals:admin&&anyGoal(),
  submits:who=>submits(who),state:who=>o&&mine(who)?stateOf(who,o.from,today):'',
  // The form of シフトを提出 (submitDialog): the days off of the company and 休暇 are not asked for; what was handed in, else the 初期設定.
  form:who=>{if(!o||!STAFF.some(p=>p.name===who))return null;const see=mine(who),sub=see?subOf(who,o.from):null;
   return {who,from:o.from,to:o.to,handed:!!sub,note:sub?.note||'',days:datesIn(o.from,o.to).map(d=>{const shut=!see?'':closedDay(d)||(leaveIdOn(who,d)?'休暇':''),def=shut||!see?null:cut(defaultShift(who,d));
    return {day:d,shut:shut===true?'定休日':shut||'',def,value:!shut&&sub?.days&&d in sub.days?cut(sub.days[d]):def};})};},
  day:(who,d)=>{if(!mine(who))return {text:'',kind:'hidden',shift:null};
   const s=cut(plannedShift(who,d)),m=markOf(who,d),shut=closedDay(d),leave=leaveIdOn(who,d),ask=!!askOn(who,d);
   return {text:s?shiftText(s):leave?'休暇':shut?'定休日':wishedOff(who,d)?'休み希望':'休み',kind:s?'work':leave?'leave':shut?'closed':'off',shift:s,...(m?{mark:markText(m)}:{}),...(ask?{ask:true}:{})};},
  short:d=>admin?shortOn(d).map(x=>({label:x.label,count:x.count,min:x.min})):[],decided:d=>!!decidedOn(d)};
}

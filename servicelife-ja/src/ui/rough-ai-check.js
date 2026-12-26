// スキマくんAIの検査役 (2026-12-10 本人と決めた): every answer is checked here, by rules in code,
// before the person sees it. No model is asked (one model watching another doubles the cost).
// - What the answer names must exist: the bookings, the staff, the chat a task goes to, and the
//   values the app keeps in lists (種類・支払った人・承認先・車両), in the form the screens keep them.
// - The screens' own save rules (c.rules.expense / c.rules.task, lent by the screens; not written
//   again here). A rule broken because the request did not say it (金額, 承認先) is asked of the
//   person; a value the answer got wrong goes back to the model once.
// - What this person may do (c.can, lent by the screens' permission rules).
// No page and no network here, like rough-ai-core.js.
import {round2,gstIn} from './rough-cents.js';
import {actProblems} from './rough-ai-acts.js';
import {shiftBad} from './rough-ai-shift.js';
const realDay=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T12:00');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
const FIELD={kind:'種類',other:'種類',ad:'広告媒体',day:'支払日',sum:'金額',route:'承認先',pay:'支払った人',car:'車両'};

// a: the agent's answer; c: the context of the ask (getContext(me, role)); me: who asks.
// Resolves to {answer (bookings this person may not see left out), retry:[what is wrong, for the
// model], missing:[fields to ask the person], denied:'' or why this person may not do it, hidden:n}.
export function checkAnswer(a,c,me){
 const out={answer:a,retry:[],missing:[],denied:'',hidden:0};
 if(!a?.ok)return out;
 const can=c.can||{};
 // The steps by hand: the help's own sentences, word for word.
 if(a.guide){const tp=(c.help||[]).find(x=>x.path===a.guide.path);
  if(!tp||a.guide.name!==tp.name||!a.guide.steps.every(s=>tp.steps.includes(s)))out.retry.push('手順が、ヘルプの文と同じではありません。');}
 // Acting for the person (rough-ai-acts.js): the evidence, the screen's save rules and the permission.
 if(a.job==='act'){const k=actProblems(a,c,me);out.retry.push(...k.retry);out.missing.push(...k.missing);if(k.denied)out.denied=k.denied;}
 // シフト: the permission, and every row and count made again from the screens' functions.
 if(a.job==='shift'){const k=shiftBad(a,c,me);if(k.denied)out.denied=k.denied;}
 if(a.job==='booking'||a.job==='schedule'||a.job==='media'){
  const nos=a.nos||[],known=nos.filter(no=>c.bookings.some(b=>b.no===no));
  if(known.length<nos.length)out.retry.push('受付番号 '+nos.filter(no=>!known.includes(no)).join('・')+' の予約はありません。');
  // Bookings this person may not open are left out without saying they exist.
  const seen=known.filter(no=>!can.seeBooking||can.seeBooking(no));
  out.hidden=known.length-seen.length;
  out.answer={...a,nos:seen};
  // A day's visits, one by one: a person may go to one visit of a booking and not to another.
  if(a.visits){const mine=a.visits.filter(v=>c.bookings.some(b=>b.no===v.no)&&(can.seeVisit?can.seeVisit(v):!can.seeBooking||can.seeBooking(v.no)));
   out.hidden=a.visits.length-mine.length;out.answer={...a,visits:mine,nos:mine.filter(v=>v.kind!=='survey').map(v=>v.no)};}
 }
 if(a.job==='expense'){const d=a.draft;
  if(can.expense===false)out.denied='経費の追加は、今の権限ではできません。';
  if(d.kind&&!c.kinds.includes(d.kind))out.retry.push('種類「'+d.kind+'」は、設定の経費の種類にありません。');
  if(!realDay(d.day))out.retry.push('支払日「'+d.day+'」は日付ではありません。');
  if(typeof d.sum!=='number'||!Number.isFinite(d.sum))out.retry.push('金額「'+d.sum+'」は金額ではありません。');
  // Whose money it was is never guessed: asked when the words did not say it.
  if(!d.pay)out.missing.push('支払った人');else if(!c.pays.includes(d.pay))out.retry.push('支払った人「'+d.pay+'」は、「'+c.pays.join('」「')+'」のどちらでもありません。');
  if(d.car&&!c.cars.includes(d.car))out.retry.push('車両「'+d.car+'」は、車両の一覧にありません。');
  if(!c.solo&&d.route&&!c.routes.includes(d.route))out.retry.push('承認先「'+d.route+'」は、承認先の一覧にありません。');
  // The window's own rules: an empty field is the person's to fill.
  const values={kind:d.kind,other:'',ad:'',day:d.day,sum:d.sum,route:c.solo?'':d.route};
  for(const [field,msg] of c.rules?.expense?.(values,c.solo)||[]){
   if(!values[field]||field==='ad')out.missing.push(FIELD[field]||field);else out.retry.push(msg);}
 }
 if(a.job==='task'){const d=a.draft;
  if(!c.solo&&!c.staff.includes(d.who))out.retry.push('担当「'+d.who+'」は、スタッフにいません。');
  if(d.due&&!realDay(d.due))out.retry.push('期日「'+d.due+'」は日付ではありません。');
  if(d.room&&can.room&&!can.room(d.room))out.retry.push('タスクを送るチャットがありません。');
  if(!c.solo&&d.who&&d.who!==me&&can.giveTask&&!can.giveTask(d.who))out.denied='ほかの人にタスクを頼むことは、今の権限ではできません（自分のタスクは作れます）。';
  // The task form's own rules: an empty field is the person's to fill; a wrong one goes back.
  for(const [field,msg] of c.rules?.task?.({text:d.text,people:[c.solo?'':d.who],due:d.due||''},c.solo)||[]){
   if(field==='text'||field==='people')out.missing.push(field==='text'?'内容':'担当');else out.retry.push(msg);}
 }
 // Calculations: computed again here from the same lists, and stopped when any figure differs.
 const near=(x,y)=>x==null&&y==null||typeof x==='number'&&typeof y==='number'&&Math.abs(x-y)<0.005;
 const r2=round2;
 if(a.job==='price'){
  let total=0;
  for(const l of a.lines||[]){const s=(c.prices||[]).find(x=>x.name===l.name);
   if(!s||!s.active){out.retry.push('サービス「'+l.name+'」は、設定のサービスと料金にありません。');continue;}
   if(!Number.isInteger(l.count)||l.count<1||l.count>999)out.retry.push('「'+l.name+'」の回数「'+l.count+'」は回数ではありません。');
   const sum=s.price==null?null:r2(s.price*l.count);
   if(!near(l.price,s.price)||!near(l.sum,sum))out.retry.push('「'+l.name+'」の金額が、設定の単価から計算した値と合いません。');
   if(sum!=null)total+=sum;}
  if(!a.which&&(!near(a.total,r2(total))||!near(a.gst,gstIn(total))))out.retry.push('合計の金額が、行の金額を足した値と合いません。');
 }
 // How to use a screen: only the help's own sentences, word for word.
 if(a.job==='howto'&&a.found){const tp=(c.help||[]).find(x=>x.path===a.path);
  if(!tp)out.retry.push('画面「'+a.path+'」はヘルプにありません。');
  else if(a.name!==tp.name||a.what!==tp.what||!(a.steps||[]).length||!(a.steps||[]).every(st=>tp.steps.includes(st)))out.retry.push('ヘルプの文と同じではありません。');}
 if(a.job==='money'){
  if(can.reports===false)out.denied='売上や利益の集計は、今の権限では見られません。集計レポートを開ける人に聞いてください。';
  const same=(f,p)=>{const m=c.money?.(p.from,p.to);return !!m&&!!f&&['sales','spent','staff','profit'].every(k=>near(f[k],m[k]))&&(m.fees==null||near(f.fees,m.fees))&&near(r2(m.sales-m.spent-m.staff-(m.fees||0)),m.profit);};
  if(!realDay(a.period?.from)||!realDay(a.period?.to)||a.period.from>a.period.to)out.retry.push('期間が日付になっていません。');
  else if(!same(a.figures,a.period))out.retry.push('金額が、集計レポートと同じ計算の値と合いません。');
  if(a.prev&&!same(a.prev.figures,a.prev))out.retry.push('比べる期間の金額が、集計レポートと同じ計算の値と合いません。');
  if(a.byKind&&!near(r2(a.byKind.reduce((n,x)=>n+x.sum,0)),a.figures?.spent))out.retry.push('経費の内訳を足した値が、経費の合計と合いません。');
 }
 out.missing=[...new Set(out.missing)];
 // The numbers of 集計レポート (2026-12-12 本人「レポートの数字とAIの答えが食い違う懸念は、完全に潰す」): each one is
 // c.report's (periodNumbers, the reports' own function) once more, and the bookings shown must add up to it.
 // Anything that does not is not shown: the person is sent to the report instead.
 // 勤怠の傾向: 管理者権限以上 only, and each person's numbers as rough-attendance.js gives them now.
 if(a.job==='attendance'&&a.ok){
  const A=c.attendance,off='勤怠の数字が、集計レポートの「遅刻・欠勤」の数字と合いません。集計レポートで確かめてください。';
  if(!A)out.denied='勤怠の傾向は、管理者権限以上の人だけが見られます。';
  else{const [from,to]=A.span(a.period?.months||A.months),keys=['days','late','lateMin','absent','noshow','off','subLate','subFix','punchFix'];
   if(a.period?.from!==from||a.period?.to!==to||(a.rows||[]).some(r=>{const x=A.one(r.who,from,to);return !x||keys.some(k=>x[k]!==r[k]);}))out.denied||=off;}
 }
 if(a.job==='figure'||a.job==='reason'){
  if(can.reports===false)out.denied='集計レポートの数字は、今の権限では見られません。集計レポートを開ける人に聞いてください。';
  const off='内訳の数字が、集計レポートの数字と合いません。集計レポートの画面で確かめてください。';
  const total=(l,k='sum')=>r2((l||[]).reduce((n,x)=>n+(x[k]||0),0));
  if(a.job==='reason'){for(const p of [a.period,a.prev]){const r=p&&realDay(p.from)&&realDay(p.to)?c.report?.(p.from,p.to):null;
    if(!r||Object.entries(p.figures||{}).some(([k,v])=>!(v==null&&r[k]==null||near(v,r[k]))))out.denied||=off;}}
  else if(a.what==='late'||a.what==='soon'){const d=c.dues?.()||{},bills=(a.what==='late'?d.late:d.soon)||[],pays=(a.what==='late'?d.payLate:d.paySoon)||[];
   const same=(x,l)=>!!x&&x.list.length===l.length&&near(total(x.list),total(l))&&x.value.n===l.length&&near(x.value.sum,total(l));
   if(!same(a,bills)||!same(a.pay,pays))out.denied||=off;}
  else if(a.what==='unpaid'){const l=c.unpaid?.()||[];
   if(a.list.length!==l.length||!near(total(a.list),total(l))||a.value.n!==l.length||!near(a.value.sum,total(l)))out.denied||=off;}
  else{const p=a.period,r=p&&realDay(p.from)&&realDay(p.to)&&p.from<=p.to?c.report?.(p.from,p.to):null,l=a.list||[],v=a.value||{};
   const want={cancel:[r?.cancelN,r?.cancelSum],refund:[r?.refundN,r?.refundSum],tip:[r?.tipN,r?.tipSum],collected:[l.length,r?.collected],booked:[r?.booked,null]}[a.what];
   if(!r)out.denied||=off;
   else if(a.what==='fees'){if(!near(v.sum,r.fees))out.denied||=off;}
   else if(a.what==='payDays'){if(v.days!==r.payDays||v.n!==r.payDaysN)out.denied||=off;}
   else if(a.what==='ad'){if(v.n!==r.adJobs||!near(v.sum,r.adRevenue)||total(l,'jobs')!==r.adJobs||!near(total(l,'revenue'),r.adRevenue)||total(l,'asked')!==r.adAsked)out.denied||=off;}
   else if(!want||v.n!==want[0]||l.length!==want[0]||want[1]!=null&&(!near(v.sum,want[1])||!near(total(l),want[1])))out.denied||=off;
   // チップの人ごと: 管理者権限以上 only; the people's parts add up to the tips.
   if(a.tipBy&&(!can.tipPeople||!near(total(a.tipBy),r?.tipSum)))out.answer={...out.answer,tipBy:null};}
 }
 return out;
}

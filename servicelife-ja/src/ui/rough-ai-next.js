// What スキマくんAI offers after an answer (2026-12-23 本人「アドバイスだけじゃなくて、一緒にあなたの事業を作ろうとしてる」):
// one next step, from the app's own data. Nothing is judged here: a booking's state is 予約一覧's 対応状況 (stateOf) and its
// 対応が必要 (needsAction); a licence's is 資格・許可証's (alerting). No word on how the business is run (prices, days off, people).
import {NOW,stateOf,needsAction,bookingHref,when,dateChoices} from './rough-bookings-view.js';
import {BELL,STATE,bellKey} from './rough-bell-kinds.js';
import {opensBookings,isAdmin} from './rough-chores.js';
import {assets,alerting,dueState,canEditLicence} from './rough-assets.js';
import {solo} from './rough-tasks.js';
import {shiftBook} from './rough-ai-shift-book.js';
import {expenseAsk} from './rough-ai-core.js';
import {rows as expenseRows,KINDS} from './rough-expenses-view.js';
import {companyDay} from './rough-settings-view.js';

// By the key of needsAction's kind (rough-bell-kinds.js bellKey): [what it is waiting on, what to do, the button, the card it opens on (予約一覧's ?step=), who assigns only].
const LIST='予約一覧から、';
const TODO={
 pick:['日時が未確定です。',LIST+'日時の確定をお願いします。','日時を確定する','date'],
 answer:['提案した日時は都合が悪いと、お客様からお返事がありました。',LIST+'別の日時の確定をお願いします。','日時を確定する','date'],
 wishGone:['お客様の希望の日時が、すべて過ぎています。',LIST+'新しい日時の提案をお願いします。','日時を提案する','date'],
 quoteAsk:['お客様から、見積もりの変更依頼が届いています。',LIST+'見積書の直しをお願いします。','見積書を直す','date'],
 replyLate:['お客様のお返事の期日が過ぎています。',LIST+'この後の対応をお願いします。','対応を決める','date'],
 surveyLate:['下見の日時を過ぎていますが、完了の記録がありません。','下見が済んでいましたら、完了の記録をお願いします。','下見を完了する','survey'],
 payLate:['お客様のお支払いの期日が過ぎています。',LIST+'この後の対応をお願いします。','対応を決める'],
 autoFailed:['カードからの引き落としに失敗しています。',LIST+'お支払いの確認をお願いします。','支払いを確かめる'],
 assign:['割り当てが未確定です。',LIST+'担当の割り当てをお願いします。','担当を割り当てる','fixed',true],
 awayTeam:['担当の変更が必要です。',LIST+'割り当ての変更をお願いします。','担当を替える','fixed',true],
 awaySolo:['予約日時の変更が必要です。',LIST+'日時の変更をお願いします。','日時を変更する','fixed'],
 workDone:['現場での作業が終わっています。',LIST+'金額の確認と、作業完了の記録をお願いします。','作業完了を確かめる'],
 workLate:['作業完了の記録がありません。','作業が済んでいましたら、完了の記録をお願いします。','作業を完了する'],
 invoiceLate:['請求書のお支払いの期日が過ぎています。',LIST+'お支払いの確認をお願いします。','支払いを確かめる'],
 monthLate:['1か月分のお支払いの期日が過ぎています。',LIST+'お支払いの確認をお願いします。','支払いを確かめる'],
 receipt:['お支払いの受け取りが、まだ記録されていません。',LIST+'受け取りの記録をお願いします。','受け取りを記録する'],
 overpaid:['受け取った金額が、確定した金額より多くなっています。',LIST+'差額の返金をお願いします。','返金を確かめる'],
 cancelRefund:['取り消した予約のお金を、まだ返していません。',LIST+'返金をお願いします。','返金を確かめる'],
 seriesRefund:['先に受け取ったお金のうち、行わない予約の分をまだ返していません。',LIST+'返金をお願いします。','返金を確かめる'],
 cancelled:['お客様が予約をキャンセルしました。',LIST+'キャンセルの確認をお願いします。','キャンセルを確定'],
 autoCancel:['決済がなく、予約が自動でキャンセルされました。',LIST+'内容の確認をお願いします。','内容を確かめる'],
 inbox:['お客様から返信が届いています。',LIST+'お返事をお願いします。','返信を確かめる'],
 seriesEnd:['お客様が定期をやめました。',LIST+'内容の確認をお願いします。','内容を確かめる'],
 mailFailed:['お客様へのメールが送れていません。',LIST+'もう一度、送信をお願いします。','メールを確かめる'],
};
// The other side's turn: only what is being waited for.
const doing=kind=>TODO[kind===BELL.away.solo?'awaySolo':kind===BELL.away.team?'awayTeam':bellKey(kind)];
const WAIT={[STATE.offered]:()=>'今は、お客様のお返事を待っています。',[STATE.unpaid]:()=>'今は、お客様のお支払いを待っています。',
 [BELL.payLate]:()=>'お客様のお支払いを待っています（期日を過ぎています）。',[STATE.survey]:b=>'今は、下見（'+when(b.survey.at)+'）を待っています。'};
// decide: the booking whose date can be decided here, by the customer's wished times (rough-ai-date.js); what: why it stands still.
// {text, label, href} for the bookings of an answer: one line, of the most urgent one; null when nothing is to be done.
export function bookingNext(list,role){
 const all=needsAction(),one=list.length===1;
 const found=list.map(b=>{const [label,state]=b.status==='cancelled'?['','']:stateOf(b),mine=all.filter(x=>x.b===b&&doing(x.kind));
  return {b,label,x:mine.find(x=>x.kind===label)||mine[0],rank:state==='late'?0:state==='needs'?1:2};});
 const top=found.filter(f=>f.x).sort((p,q)=>p.rank-q.rank||(p.b.at||'9').localeCompare(q.b.at||'9')||(p.b.got||0)-(q.b.got||0))[0];
 if(!top)return one&&WAIT[found[0].label]?{text:WAIT[found[0].label](found[0].b)}:null;
 const [what,ask,label,step='',assigns]=doing(top.x.kind),can=opensBookings(role)&&(!assigns||isAdmin(role));
 const why=(one?'':top.b.name+' 様の予約（'+top.b.no+'）は、')+what;
 return {kind:top.x.kind,text:why+(can?ask:''),...(can&&step==='date'&&dateChoices(top.b.no)?{decide:top.b.no,what:why}:{}),...(can?{label,href:bookingHref(top.b.no,top.x.step||step)}:{})};
}
// 経費 not entered for longer than usual (2026-12-24 本人「直近だといついつ更新した形になってますが、見落としはありませんか」):
// each kind's own usual gap between payment days, from its last 12 days in the records this person sees. Spoken of only when
// the wait is longer than every gap in them and clearly over the usual one (the middle gap, by a quarter), with 3 gaps or more
// to know it by, and not when it has long stopped (6 usual gaps). The most overdue kind, or null.
const GAPS_AT_LEAST=3,DAYS_READ=12,CLEARLY=1.25,STOPPED=6;
const daysApart=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
export function overdueKind(list,today,skip=[]){
 const by=new Map();for(const x of list)if(x.day<=today&&!skip.includes(x.kind))by.set(x.kind,(by.get(x.kind)||new Set()).add(x.day));
 let top=null;
 for(const [kind,set] of by){
  const days=[...set].sort().slice(-DAYS_READ),gaps=days.slice(1).map((d,i)=>daysApart(days[i],d)).sort((a,b)=>a-b);
  if(gaps.length<GAPS_AT_LEAST)continue;
  const usual=gaps[gaps.length>>1],wait=daysApart(days.at(-1),today);
  if(wait>gaps.at(-1)&&wait>=usual*CLEARLY&&wait<=usual*STOPPED&&(!top||wait/usual>top.over))top={kind,last:days.at(-1),usual,wait,over:wait/usual};
 }
 return top;
}
// The records of 経費 as its table shows them to this person (their own only, unless 管理者権限以上): the one place they are read.
// Only the kind (of the list in 設定) and the 支払日 are taken: whose turn it is, and how it is paid, are the screen's.
const paidDays=(me,role)=>expenseRows(me,role).filter(x=>KINDS.includes(x.kind)).map(x=>({kind:x.kind,day:companyDay(+new Date(x.t))}));
const monthDay=s=>(s.slice(0,4)===companyDay(NOW).slice(0,4)?'':+s.slice(0,4)+'年')+ +s.slice(5,7)+'月'+ +s.slice(8)+'日';
const day=s=>{const d=new Date(s+'T12:00');return d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';};
// What to ask once a thing is done or taken back: {text} or {text, label, say} (say: sent as if typed, on the button or 「はい」).
// d: its draft (who, name …), undone: it was taken back, told: the kinds of 経費 already spoken of in this talk.
export function askNext(type,ref,d,me,role,undone,told=[]){
 if(type==='shift'){
  const left=d.who!==me&&isAdmin(role)&&!undone?shiftBook(me,role).missing.filter(n=>n!==d.who).length:0;
  if(left)return {text:'未提出のスタッフは、あと'+left+'人です。続けて一覧をお見せしましょうか？',label:'未提出のシフトを表示',say:'未提出のシフトを教えて'};
  return {text:undone?'ほかに追加したい予定や、変更したい予定はございますか？':'ほかに変更したい日はございますか？'};}
 if(type==='licence'){
  if(undone)return {text:'期限や番号を、もう一度直しますか？',label:'もう一度直す',say:(d.who===me?'':d.who+'の')+d.name+'を更新した'};
  const l=assets.licences.filter(x=>x.id!==ref.id&&x.due&&alerting(x.due)&&canEditLicence(role,me,x.who,solo())).sort((a,b)=>a.due.localeCompare(b.due))[0];
  if(l)return {text:(l.who===me?'':l.who+'さんの')+'「'+l.name+'」は、'+day(l.due)+(dueState(l.due).key==='over'?'に期限が切れています。':'に期限が切れます。')+'こちらも更新しますか？',label:'こちらも更新する',say:(l.who===me?'':l.who+'の')+l.name+'を更新した'};
  return {text:'ほかに直したい資格・免許はございますか？'};}
 if(type==='task')return {text:undone?'内容を直して、もう一度'+(solo()||d.who===me?'追加しますか？':'頼みますか？'):solo()||d.who===me?'ほかに追加したいタスクはございますか？':'ほかに頼みたいことはございますか？'};
 if(type==='expense'){
  const x=undone?null:overdueKind(paidDays(me,role),companyDay(NOW),[d.kind,...told]);
  if(x)return {kind:x.kind,text:'ちなみに、「'+x.kind+'」は、'+(solo()||isAdmin(role)?'':'ご自身の分では、')+monthDay(x.last)+'のお支払いが最後です。入れ忘れはございませんか？',label:'この経費を入れる',say:expenseAsk(x.kind)};
  return {text:'ほかに追加する経費はございますか？'};}
 return null;
}

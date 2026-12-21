import {el,button} from './elements.js';
import {clipText,withTip,infoTip} from './rough-settings-view.js';
import {shiftState,idOf,nameOf,markText} from './rough-staff.js';
import {asks,askById,askDays,leaveKind,fixAsks,ASK_STATE,mdw} from './rough-shift-submit.js';
import {patternAsks} from './rough-shift-rules.js';
import * as adjust from './rough-adjust.js';
import {WEEK,time} from './rough-shift-days.js';
import {listFace} from './rough-face.js';
import {importLog} from './rough-shift-csv.js';

// 勤怠の履歴 (2026-12-19 本人「何らかの理由があった事象に対して記録を残してあげる」「どういう理由で休んだかって…うろ覚えになる…可視化して
// 確認…なんか最近この人不調じゃんみたいな…ケアもしやすい」): everything in 勤怠 that was saved with a reason, one line each, read from where it
// is kept (nothing is copied): the marks (遅刻・当日欠勤・病欠・無断欠勤), the punches put right, 休暇の申請 and 調整の依頼, and the asks
// answered on 対応が必要 (承認, by whom and when; 2026-12-21 本人: 返事をした物は履歴へ). Other changes with no reason are not here.
// 管理者権限以上 only, as the reasons say how a person is.
// A line: {k (a LOG_KINDS key), who, date, to, t, by, what, why, more}.
export const LOG_KINDS=[['late','遅刻'],['absent','当日欠勤'],['sick','病欠'],['noshow','無断欠勤'],['leave','休暇'],['fix','打刻の修正'],['pattern','初期設定の変更'],['adjust','調整の依頼'],['import','CSVの取り込み']];
const FIX_ASKED='打刻の修正の申請：';
const span=p=>p?time(p.from)+'–'+(p.to?time(p.to):'勤務中'):'打刻なし';
export function logRows(){
 const out=[],cut=k=>{const i=k.indexOf('|');return [k.slice(0,i),k.slice(i+1)];};
 // answer: an ask's 承認, kept with no reason.
 const add=(k,who,date,t,by,what,why,more='',to=date,answer=false)=>{if(why||answer)out.push({k,who:idOf(who),date,to,t,by:nameOf(by),what,why:why||'',more});};
 for(const [key,m] of Object.entries(shiftState.marks||{})){const [who,date]=cut(key);
  for(const e of m.edits||[])if(e.next||e.prev)add((e.next||e.prev).kind,who,date,e.t,e.by,e.prev?markText(e.prev)+' → '+(markText(e.next)||'なし'):markText(e.next),e.why);}
 const asked=new Set();
 for(const f of fixAsks())if(f.state!=='drop'){asked.add(f.who+'|'+f.date+'|'+FIX_ASKED+f.why);
  add('fix',f.who,f.date,f.t,f.who,'打刻の修正の申請',f.why,'申請の時間：'+time(f.from)+'–'+time(f.to)+'（'+ASK_STATE[f.state][0]+'）');
  if(f.state==='ok'&&f.by)add('fix',f.who,f.date,f.at,f.by,'打刻の修正の承認','','申請の時間：'+time(f.from)+'–'+time(f.to),f.date,true);
  if(f.state==='no'&&f.by)add('fix',f.who,f.date,f.at,f.by,'打刻の修正の取り消し',f.why2||'','申請の時間：'+time(f.from)+'–'+time(f.to),f.date,true);}
 for(const [key,p] of Object.entries(shiftState.punches||{})){const [who,date]=cut(key);
  // An ask approved as it was is one line, the ask's.
  for(const e of p.edits||[])if(!e.kind&&!asked.has(idOf(who)+'|'+date+'|'+e.why))add('fix',who,date,e.t,e.by,'打刻の修正',e.why,span(e.prev)+' → '+span(e.next));}
 for(const a of asks())if(a.state!=='drop'){const more=askDays(a)+'（'+ASK_STATE[a.state][0]+'）';
  add('leave',a.who,a.from,a.t,a.added?a.by:a.who,leaveKind(a),a.note,more,a.to);if(a.state==='no')add('leave',a.who,a.from,a.at,a.by,'休暇の取り消し',a.why,more,a.to,true);
  if(a.state==='ok'&&!a.added&&a.by)add('leave',a.who,a.from,a.at,a.by,'休暇の承認','',more,a.to,true);}
 for(const a of patternAsks())if(['ok','no'].includes(a.state)&&a.by){const d=new Date(a.at);const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  add('pattern',a.who,day,a.at,a.by,a.state==='ok'?'初期設定の変更の承認':'初期設定の変更の取り消し',a.why||'','',day,true);}
 for(const a of adjust.adjustLog?.()||[]){const ask=a.key.startsWith('leave:')?askById(a.key.slice(6)):null,[who,date]=ask?[ask.who,ask.from]:cut(a.key);
  if(date)add('adjust',who,date,a.at,a.by,'調整の依頼',a.text,'',ask?.to||date);}
 // CSVの取り込みとその取り消し (rough-shift-csv.js): by whom, when, how many days, each person a line.
 for(const r of importLog())out.push({...r,by:nameOf(r.by)});
 return out.sort((a,b)=>b.date.localeCompare(a.date)||b.t-a.t);
}
export const logOn=(who,date)=>logRows().filter(r=>r.who===idOf(who)&&r.date<=date&&date<=r.to);
const LOG_TIP='理由を書いて保存した勤怠の記録と、返事をした申請を、1件ずつ新しい日から並べます。\n・遅刻・当日欠勤・病欠・無断欠勤\n・打刻の修正と、その申請\n・休暇の申請と取り消し\n・申請の承認と取り消し（休暇・打刻の修正・初期設定の変更。承認には理由がありません）\n・調整の依頼\n・CSVの取り込みと、その取り消し（誰が・いつ・何日分）\n\n左のスタッフの名前を押すと、その人の記録だけになります。\n左上の上の「＋」で札を足すと、その記録だけになります。\n理由にカーソルを当てると、全文と、入力した人・日時が出ます。\n\n付けた後に直した時は、直した記録も1件になります。\n回数は、集計レポートの「スタッフ」で見ます。';
const num=v=>el('span',{class:'rough-bk-num',text:String(v)});
const dateOf=d=>{const x=new Date(d+'T12:00');return el('span',{class:'rough-bk-listwhen','aria-label':mdw(d)},num(x.getMonth()+1),'/',num(x.getDate()),'（'+WEEK[x.getDay()]+'）');};
// More than one day (休暇): the first and the last, each with its day of the week as on 承認.
const daysOf=r=>r.to===r.date?dateOf(r.date):el('span',{class:'rough-log-days'},dateOf(r.date),'〜',dateOf(r.to));
// Who typed it and when are on the reason's hover: as columns, they were a second name and date beside the first
// (2026-12-19 本人「どっちがどっちだよっていうのがパッと見た瞬間に全然わかんない」).
const typed=r=>{const d=new Date(r.t);return '入力：'+r.by+'（'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')+'）';};
const COLS=[['日付','is-date'],['内容','is-what'],['理由','is-why']];
// rows: the lines of the page; one: press a name to see only that person; none: the words when there is nothing; heads, cells and banded:
// the columns of who and the band above the rows, 勤怠管理's own (rough-shift-view.js), so the faces stand where they do on its other tabs.
export function logTable(rows,one,none,{heads=[],cells=(who,node)=>[el('td',{},node)],banded=(list,k,w,u,s,draw)=>list.map(draw)}={}){
 const span=COLS.length+heads.filter(Boolean).length;
 const draw=r=>el('tr',{class:'is-view'},...cells(r.who,button([listFace(nameOf(r.who)),clipText(nameOf(r.who))],()=>one(r.who),{class:'rough-log-who','aria-label':nameOf(r.who)+'の記録だけを見る'})),el('td',{},daysOf(r)),
  el('td',{},el('span',{class:'rough-log-what is-'+r.k},r.more?withTip(el('span',{class:'rough-clip',text:r.what}),r.what+'\n'+r.more):clipText(r.what))),
  el('td',{},r.why?withTip(el('span',{class:'rough-clip',text:r.why}),r.why+'\n\n'+typed(r)):withTip(el('span',{class:'rough-bk-none',text:'—'}),typed(r))));
 return el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-shift-records rough-log'},
  el('thead',{},el('tr',{},heads,COLS.map(([t,c])=>el('th',{scope:'col',class:c},t,c==='is-why'?infoTip(LOG_TIP,'勤怠の履歴の説明'):null)))),
  el('tbody',{},rows.length?banded(rows,r=>r.date.slice(0,7),k=>Number(k.slice(5))+'月','件',span,draw)
   :[el('tr',{},el('td',{colspan:String(span),class:'rough-bk-linesempty',text:none}))])));
}

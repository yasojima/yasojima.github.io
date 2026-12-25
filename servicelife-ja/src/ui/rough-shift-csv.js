import {importDialog,downloadCsv,norm} from './rough-csv.js';
import {STAFF,staffNo,shiftState,keepShifts,shiftOf,leaveIdOn,ownDay,punchOf,dayKey,idOf,nameOf,inShift,closedDay,markOf,markText,isOvernight,plus24,wall,nightOf,cameAfterAll,setMark,MARK_NAME,
 ymd,PART_KINDS,UNPAID_KIND,kindLabel,hourlyCostOn,piecesOf,WORK_KIND,JOB_KIND} from './rough-staff.js';
import {plannedShift,wishedOff,notYet,askOn,todayNow,leaveKind,askDays,ASK_STATE,ASK_TYPES} from './rough-shift-submit.js';
import {groupById,groupEver,groupIdOf,groupIdAt} from './rough-groups.js';
import {countryRule} from './rough-country.js';
import {NOW} from './rough-bookings-view.js';
import {WEEK,pad,toMin,pieceName,dayText,leaveOn} from './rough-shift-days.js';

// ---- 勤怠管理のCSV（2026-12-14 本人「他の CMS からの乗り換えとか…Excel で管理してるもの」）----
// The import and export of シフト and 出退勤 and the export of 対応が必要, by the 顧客名簿's part (rough-csv.js). Deputy adds shifts from a
// file on its schedule and suggests writing out what is there, putting it right and reading it back
// (https://help.deputy.com/hc/en-au/articles/6325924665871 ; the punches: https://help.deputy.com/hc/en-au/articles/4689498033295-Bulk-upload-of-timesheets-to-Deputy ).
// A file written out here is read back as it is. Dates and times as the 締め's CSV writes them: 日付 the day work began, 開始・終了
// the real date and time, so a night's end is the next day's 05:00 (inside it is kept as '29:00').
// What is in スキマくん already is never written over: a day of its own is 「すでにある」. Each import is one batch, taken back from
// 取り込みの履歴: only what nobody has touched since goes (a punch approved, paid or put right, a shift changed, stays), and both the
// import and its undo are lines of 勤怠の履歴 (rough-attendance-log.js).

const STAFF_COLS=[['no','スタッフ番号',['スタッフ番号','スタッフid','id','employee id','employee number','staff id','staff number']],
 ['who','スタッフ',['スタッフ','スタッフ名','名前','氏名','name','staff','staff name','employee','employee name']]];
const DATE_COL=['date','日付',['日付','日','date','day','shift date']];
const FROM_COL=['from','開始',['開始','開始時刻','出勤','start','start time','in','clock in','time in']];
const TO_COL=['to','終了',['終了','終了時刻','退勤','end','end time','out','clock out','time out']];
const PLAN_FIELDS=[...STAFF_COLS,DATE_COL,FROM_COL,TO_COL,['off','休み',['休み','off','day off']]];
const DONE_FIELDS=[...STAFF_COLS,DATE_COL,['kind','種類',['種類','type','time type','kind']],FROM_COL,TO_COL,['job','受付番号',['受付番号','job','job number','booking']]];
const PLAN_HEADS=['スタッフ番号','スタッフ','日付','開始','終了','休み'],DONE_HEADS=['スタッフ番号','スタッフ','日付','種類','開始','終了','受付番号'];
const YES=['はい','yes','y','true','1','休み','off'],NO=['いいえ','no','n','false','0',''];
const KINDS={add:'追加する',same:'すでにある',bad:'直しが必要'};

// The person of a row: by スタッフ番号 (the table's No., 1・2…, as the vendor sees it; the inner ID U-0001 is read too), then the name when only one person has it (the staff have no email yet; Deputy goes
// by the email, to be added with the sign-in).
// Only the staff on the list now: a person not yet registered is 読めない, and is added in 設定 before the file is read again.
function staffOf(g){
 const no=g('no'),name=g('who');
 if(no){const p=/^\d+$/.test(no)?STAFF.find(x=>staffNo(x.id)===+no):STAFF.find(x=>norm(x.id)===norm(no));if(!p)return {why:'スタッフ番号「'+no+'」のスタッフは登録されていません。設定でスタッフを登録してから、取り込み直してください。'};
  if(name&&norm(p.name)!==norm(name))return {why:'スタッフ番号「'+no+'」は '+p.name+' さんです。名前「'+name+'」と合いません。'};return {p};}
 if(!name)return {why:'スタッフ番号も名前もありません。'};
 const list=STAFF.filter(x=>norm(x.name)===norm(name));
 if(list.length>1)return {why:'「'+name+'」という名前のスタッフが'+list.length+'人います。スタッフ番号で合わせてください。'};
 return list.length?{p:list[0]}:{why:'「'+name+'」は登録されていないスタッフです。設定でスタッフを登録してから、取り込み直してください。'};
}
// 2026-12-08 or 2026/12/8 (the year first), or the numbers in the order of the company's country (rough-country.js dateOrder:
// Australia's Excel and systems write 04/12/2026 for 4 December; Japan 12/04/2026). A day or month that cannot be is 読めない.
const DATE_RE=String.raw`\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}`;
const dayOf=v=>{let y,mo,da,m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(v);
 if(m)[y,mo,da]=[+m[1],+m[2],+m[3]];else{m=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(v);if(!m)return null;y=+m[3];[da,mo]=countryRule('dateOrder')==='md'?[+m[2],+m[1]]:[+m[1],+m[2]];}
 const d=new Date(y,mo-1,da,12);return d.getMonth()===mo-1&&d.getDate()===da?ymd(d):null;};
// A time (9:00, 09:00:00) or a date and time (2026-12-09 05:00, 2026-12-09T05:00).
function stampOf(v){
 const m=new RegExp('^(?:('+DATE_RE+')[ T])?(\\d{1,2}):(\\d{2})(?::\\d{2})?$').exec(v);if(!m||+m[2]>23||+m[3]>59)return null;
 const d=m[1]?dayOf(m[1]):'';return d===null?null:{d,min:+m[2]*60+ +m[3]};}
const dayGap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const hhmm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const DATE_WHY=()=>'日付は「'+(countryRule('dateOrder')==='md'?'12/08/2026':'08/12/2026')+'」（'+(countryRule('dateOrder')==='md'?'月・日・年':'日・月・年')+'の順）か「2026-12-08」の形で書いてください。';
const DATE_OFF='開始の日付が「日付」と違います。';
// The day and its times from 日付・開始・終了: an end at or before the start, with no date of its own, is the next morning (a night shift,
// counted on the day it began). 開始 may carry the date when there is no 日付. A piece of a day (piece: 出退勤) may begin on the next
// day's date, kept past 24:00; free is a row with no date of its own on its times (settle finds its side of midnight).
function spanOf(g,piece){
 const s=stampOf(g('from')),e=stampOf(g('to'));
 if(g('from')&&!s||g('to')&&!e)return {why:'時刻は「9:00」か「2026-12-08 9:00」の形で書いてください。'};
 const date=g('date')?dayOf(g('date')):s?.d||null;if(!date)return {why:g('date')||g('from')?DATE_WHY():'日付がありません。'};
 if(!s||!e)return {date,why:(s?'終了':'開始')+'がありません。'};
 const late=s.d?dayGap(date,s.d):0;if(late&&!(piece&&late===1))return {date,why:DATE_OFF};
 const from=s.min+late*1440,to=e.min+(e.d?dayGap(date,e.d)*1440:late*1440+(e.min<=s.min?1440:0));
 if(to<=from)return {date,why:'終了が開始より前です。'};
 if(to-from>=1440)return {date,why:'24時間をこえています。'};
 return {date,from:hhmm(from),to:hhmm(to),free:!s.d&&!e.d};
}
const reader=(r,map)=>k=>(map[k]>=0?r[map[k]]:'')?.trim()||'';
const nextDay=d=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+1);return ymd(x);},dayBefore=d=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()-1);return ymd(x);};
const span=s=>wall(s.from).replace(/^0/,'')+'–'+wall(s.to).replace(/^0/,'');
// A night may not run into the next day's time, nor a day start before the night before has ended (as on シフトを編集).
function clash(s,prev,next){
 if(isOvernight(prev)&&plus24(s.from)<prev.to)return '前の日の夜勤（'+span(prev)+'）と重なっています。';
 if(isOvernight(s)&&next&&plus24(next.from)<s.to)return '次の日（'+span(next)+'）と重なっています。';
 return '';}

// ---- シフト ----
function judgeShifts(rows,map){
 const today=todayNow(),seen={};
 const judged=rows.map(r=>{const g=reader(r,map),{p,why}=staffOf(g),v={no:g('no'),who:p?.name||g('who'),date:g('date'),from:g('from'),to:g('to'),off:g('off')};
  if(!p)return {v,kind:'bad',why};
  const off=YES.includes(norm(g('off'))),offOk=off||NO.includes(norm(g('off')));
  if(!offOk)return {v,kind:'bad',why:'休みは「はい」か「いいえ」で書いてください。'};
  const t=off?{date:g('date')?dayOf(g('date')):null}:spanOf(g);if(off&&!t.date)t.why=g('date')?DATE_WHY():'日付がありません。';
  if(t.date)v.day=t.date;if(t.why)return {v,kind:'bad',why:t.why};
  if(t.date<=today)return {v,kind:'bad',why:'シフトは明日から先の日だけ取り込めます。今日より前の日は、出退勤の記録として取り込みます。'};
  if(!inShift(p.name))return {v,kind:'bad',why:'このスタッフの分類（'+(groupById(groupIdOf(p))?.name||'')+'）は、シフトに追加しない設定です。'};
  const key=dayKey(p.name,t.date),own=ownDay(p.name,t.date);
  if(seen[key])return {v,kind:'same',why:'上の行と同じスタッフ・同じ日です。'};
  if(leaveIdOn(p.name,t.date))return {v,kind:'same',why:'この日は休暇です。'};
  if(own)return {v,kind:'same',why:own.imp?'この日は、前に取り込んだシフトがあります。':'この日は、1日だけ変えたシフトがあります。'};
  if(markOf(p.name,t.date))return {v,kind:'same',why:'この日は、遅刻・欠勤の記録（'+markText(markOf(p.name,t.date))+'）があります。'};
  if(askOn(p.name,t.date))return {v,kind:'same',why:'この日は、休暇の申請が調整中です。'};
  const next=off?{off:true}:{from:t.from,to:t.to};
  seen[key]=true;
  return {v,kind:'add',p,date:t.date,next,key,label:closedDay(t.date)?'追加する（定休日）':'',why:closedDay(t.date)?'この日は定休日です。':''};});
 // A night against the day before or after it, in スキマくん or in the file.
 const inFile=Object.fromEntries(judged.filter(x=>x.kind==='add').map(x=>[x.key,x]));
 const at=(who,d)=>{const x=inFile[dayKey(who,d)];return x?(x.next.off?null:x.next):shiftOf(who,d);};
 for(const x of judged)if(x.kind==='add'&&!x.next.off){const c=clash(x.next,at(x.p.name,dayBefore(x.date)),at(x.p.name,nextDay(x.date)));if(c)Object.assign(x,{kind:'bad',why:c,label:''});}
 return judged;
}

// ---- 出退勤 ----
// The rows of one person's day make one record: 勤務 from its first start to its last end, the other types (休憩・移動…・作業) the pieces
// inside it. A file with no 種類 is a line a day. A day with a row that cannot be read is not taken at all (half a day would be wrong).
const NO_WORK='勤務なし',LAPPED='休憩などの時間が重なっています。';
// The day of its pieces ({kind, from, to}): from the first start to the last end of 勤務, and of the pieces that touch it (a day that ends on a
// break has no 勤務 after it); why when they do not make one day.
// late: a start past midnight is that night's (someone late for a night shift, rough-staff.js nightOf), not a wrong date.
function dayFrom(all,late=()=>false){
 const work=all.filter(x=>x.kind==='work'),parts=all.filter(x=>x.kind!=='work').sort((a,b)=>a.from.localeCompare(b.from)),base=work.length?work:all;
 let from=base.map(x=>x.from).sort()[0],to=base.map(x=>x.to).sort().at(-1);
 for(const x of parts)if(x.from<=to&&x.to>to&&x.from>=from)to=x.to;for(const x of [...parts].reverse())if(x.to>=from&&x.from<from&&x.to<=to)from=x.from;
 const why=from>='24:00'&&!late(from)?DATE_OFF:toMin(to)-toMin(from)>=1440?'1日の勤務が24時間をこえています。':parts.some(x=>x.from<from||x.to>to)?'休憩などの時間が、勤務時間外にあります。':
  parts.some((x,i)=>i&&x.from<parts[i-1].to)?LAPPED:'';
 return {from,to,parts,why,len:toMin(to)-toMin(from)};
}
// Rows of times only (22:00, then 1:00): the early ones of a night are the next day's. Rows in time order that make a day stay as they are;
// otherwise the day is the one starting at the row that makes it shortest. In time order but shorter as a night (1:30–6:00 before
// 22:00–1:00) could be either, so the file has to say it with the date.
function settle(all,late){
 const rows=all.map(({free,...x})=>x),plain=dayFrom(rows,late),free=all.filter(x=>x.free);if(!free.length)return plain;
 const tries=[...new Set(free.map(x=>x.from))].map(at=>dayFrom(all.map(({free,...x})=>free&&x.from<at?{...x,from:plus24(x.from),to:plus24(x.to)}:x),late));
 const best=[plain,...tries].filter(x=>!x.why).sort((a,b)=>a.len-b.len)[0];if(!best)return tries.find(x=>x.why===LAPPED)||plain;if(best===plain)return plain;
 if(plain.why||free.some((x,i)=>i&&x.from<free[i-1].from))return best;
 return plain.to>'24:00'?{...plain,why:'0時をまたぐ勤務の順番が分かりません。開始と終了を「2026-12-08 1:30」のように、日付を付けて書いてください。'}:plain;
}
const kindOf=v=>{const x=norm(v.replace(/（払わない）$/,''));if(!x||x===norm(WORK_KIND)||x==='work'||x==='shift')return 'work';if(x===norm(JOB_KIND)||x==='job')return 'job';
 return PART_KINDS.find(([k,l])=>norm(l)===x||k===x)?.[0]||null;};
function judgePunches(rows,map){
 const today=todayNow(),days={};
 const judged=rows.map(r=>{const g=reader(r,map),{p,why}=staffOf(g),v={who:p?.name||g('who'),date:g('date'),kind:g('kind')||WORK_KIND,from:g('from'),to:g('to')};
  if(!p)return {v,kind:'bad',why};
  const t=spanOf(g,true),k=kindOf(g('kind'));if(t.date)v.day=t.date;
  // A day not worked, as 「CSVに書き出す」 writes it: no record to take in, and nothing to put right.
  if(norm(g('kind'))===norm(NO_WORK))return {v,kind:'same',...(t.date&&markOf(p.name,t.date)?{}:{label:'取り込まない'}),why:'働いていない日の行です。欠勤は、シフトの表のその日を押して付けます。'};
  // A day of leave, as the 締め's CSV writes it: the rows of work on that day are taken in without it.
  if(/^休暇（.+）$/.test(g('kind').trim()))return {v,kind:'same',label:'取り込まない',why:'休暇の行です。勤務の行だけを取り込みます。'};
  const at=t.date?dayKey(p.name,t.date):null;
  if(!k)return {v,kind:'bad',why:'種類「'+g('kind')+'」は、設定にありません。',key:at};
  if(t.why)return {v,kind:'bad',why:t.why,key:at};
  if(t.date>=today)return {v,kind:'bad',why:'出退勤は昨日までの日だけ取り込めます。今日は打刻くんで打刻します。'};
  const key=dayKey(p.name,t.date);
  if(punchOf(p.name,t.date))return {v,kind:'same',why:'この日は、スキマくんに勤務の記録があります。'};
  const x={v,kind:'add',p,date:t.date,key,piece:{kind:k,from:t.from,to:t.to,free:t.free,...(k==='job'&&g('job')?{no:g('job')}:{})}};
  (days[key]||(days[key]=[])).push(x);return x;});
 // Each day put together, and checked as a whole.
 const made={};
 for(const [key,list] of Object.entries(days)){
  const fail=why=>{for(const x of list)if(x.kind==='add')Object.assign(x,{kind:'bad',why});};
  const bad=judged.find(x=>x.kind==='bad'&&x.key===key);if(bad){fail('同じ日の '+(rows[judged.indexOf(bad)].no??judged.indexOf(bad)+2)+'行目に直しが必要なため、この日は取り込みません。');continue;}
  const {from,to,parts,why}=settle(list.map(x=>x.piece),t=>nightOf(list[0].p.name,list[0].date,wall(t)));if(why){fail(why);continue;}
  if(notYet(list[0].date,to)){fail('まだ来ていない時刻です。');continue;}
  made[key]={who:list[0].p.name,date:list[0].date,from,to,parts};}
 const at=(who,d)=>made[dayKey(who,d)]||punchOf(who,d);
 for(const m of Object.values(made)){const c=clash(m,at(m.who,dayBefore(m.date)),at(m.who,nextDay(m.date)));
  if(c)for(const x of days[dayKey(m.who,m.date)])Object.assign(x,{kind:'bad',why:c});}
 // A day of 当日欠勤・病欠・無断欠勤 is taken in: the person was at work, so the absence goes (addPunches).
 for(const x of judged)if(x.kind==='add'){x.day=made[x.key];const m=markOf(x.p.name,x.date);if(m&&m.kind!=='late')Object.assign(x,{label:'追加する（欠勤）',why:'この日の'+MARK_NAME[m.kind]+'は、取り込むと外れます。'});}
 return judged;
}

// ---- 取り込んだ回（取り込みの履歴・取り消し） ----
const batches=()=>shiftState.csv||(shiftState.csv=[]);
const newBatch=()=>'B-'+(Math.max(0,...batches().map(b=>+b.id.slice(2)||0))+1);
function addShifts(list,file,by,t){
 const id=newBatch(),keys=[];
 for(const x of list){shiftState.days[x.key]={...x.next,imp:id};keys.push(x.key);}
 batches().push({id,tab:'plan',t,by,file,keys});keepShifts();return id;
}
function addPunches(list,file,by,t){
 const id=newBatch(),keys=[],marks={};
 for(const x of list){if(keys.includes(x.key))continue;keys.push(x.key);const d=x.day;
  shiftState.punches[x.key]={from:d.from,to:d.to,...(d.parts.length?{parts:d.parts.map(y=>({...y,...(y.kind==='job'?{rate:hourlyCostOn(d.who,d.date)}:{name:kindLabel(y.kind)})}))}:{}),
   imp:id,edits:[{t,by,kind:'import',file}]};
  const m=cameAfterAll(d.who,d.date,'出退勤のCSVを取り込んだため',by,t);if(m)marks[x.key]=m;}
 batches().push({id,tab:'done',t,by,file,keys,marks});keepShifts();return id;
}
// Taken back: what is as it was imported. A shift changed since (a new object, without imp) and a punch approved, paid, put right
// or still running stay, and are counted.
const untouched=(x,key)=>{if(x.tab==='plan')return shiftState.days[key]?.imp===x.id;
 const p=shiftState.punches?.[key];return !!p&&p.imp===x.id&&!p.ok&&!p.paid&&!p.run&&(p.edits||[]).length===1;};
export function undoBatch(id,by,t){
 const x=batches().find(b=>b.id===id);if(!x||x.undone)return {gone:0,kept:0};
 const gone=x.keys.filter(k=>untouched(x,k)),kept=x.keys.filter(k=>!gone.includes(k));
 for(const k of gone)if(x.tab==='plan')delete shiftState.days[k];else{delete shiftState.punches[k];
  // The absence the import took off is the day's again, unless the day was marked since.
  const m=x.marks?.[k],[who,date]=[k.slice(0,k.indexOf('|')),k.slice(k.indexOf('|')+1)];if(m&&!markOf(who,date))setMark(who,date,m,'出退勤のCSVの取り込みを取り消したため',by,t);}
 x.undone={t,by,n:gone.length,gone,kept};keepShifts();return {gone:gone.length,kept:kept.length};
}
// 勤怠の履歴's lines: one for each person of an import, and one for each person of its undo.
export function importLog(){
 const out=[],word={plan:'シフト',done:'出退勤'};
 for(const x of batches()){const by={},each=(keys,f)=>{for(const k of keys){const [who,date]=[k.slice(0,k.indexOf('|')),k.slice(k.indexOf('|')+1)];(by[who]||(by[who]=[])).push(date);}
   for(const [who,ds] of Object.entries(by)){ds.sort();f(who,ds);}for(const k of Object.keys(by))delete by[k];};
  each(x.keys,(who,ds)=>out.push({k:'import',who,date:ds[0],to:ds.at(-1),t:x.t,by:x.by,what:word[x.tab]+'の取り込み',why:'',more:(x.file||'CSV')+'：'+ds.length+'日'}));
  if(x.undone)each(x.undone.gone,(who,ds)=>{const kept=x.undone.kept.filter(k=>k.startsWith(who+'|')).length;
   out.push({k:'import',who,date:ds[0],to:ds.at(-1),t:x.undone.t,by:x.undone.by,what:word[x.tab]+'の取り込みを取り消し',why:'',more:(x.file||'CSV')+'：'+ds.length+'日を取り消し'+(kept?'（'+(x.tab==='plan'?'直した':'承認・修正をした')+kept+'日は残す）':'')});});}
 return out;
}

// ---- 書き出し ----
const today=()=>todayNow();
const stampAt=(d,t)=>{const m=toMin(t),day=new Date(d+'T12:00');day.setDate(day.getDate()+Math.floor(m/1440));const r=m%1440;return ymd(day)+' '+hhmm(r);};
const hours=(f,t)=>((toMin(t)-toMin(f))/60).toFixed(2);
// シフト: the days shown, the people shown, as on the table (a day not decided yet is what the person handed in); a day off
// of its own, or wished for, as 休み (a day of 休暇 is the leave's, on 対応が必要).
export function exportShifts(who,dates,range){
 const lines=[[...PLAN_HEADS,'時間','分類']];
 for(const n of who)for(const d of dates){const s=plannedShift(n,d),own=ownDay(n,d),wished=wishedOff(n,d),grp=groupEver(groupIdAt(n,d))?.name||'';
  if(s)lines.push([staffNo(n)??'',nameOf(n),d,stampAt(d,s.from),stampAt(d,s.to),'いいえ',hours(s.from,s.to),grp]);
  else if(wished||own?.off)lines.push([staffNo(n)??'',nameOf(n),d,'','','はい','',grp]);}
 return done(lines,'シフト_'+range[0]+'_'+range[1]+'.csv');
}
// 出退勤: a line a piece of the day (as the 締め's CSV), the finished days; a day of 当日欠勤・病欠・無断欠勤 one line of 0 hours, as there.
export function exportPunches(who,dates,range){
 const lines=[[...DONE_HEADS,'時間','状態','遅刻・欠勤']];
 for(const n of who)for(const d of dates){const p=punchOf(n,d),gone=!p&&d<=today()&&!leaveOn(n,d)&&shiftOf(n,d)?markOf(n,d):null;
  if(gone&&gone.kind!=='late')lines.push([staffNo(n)??'',nameOf(n),d,NO_WORK,'','','','0.00','',markText(gone)]);
  if(!p?.to)continue;const st=p.paid?'支払い済み':p.ok?'承認済み':'未承認',mk=markOf(n,d);
  for(const x of piecesOf(p))lines.push([staffNo(n)??'',nameOf(n),d,x.kind==='job'?JOB_KIND:pieceName(x)+(x.kind===UNPAID_KIND?'（払わない）':''),stampAt(d,x.from),stampAt(d,x.to),x.kind==='job'?x.no||'':'',hours(x.from,x.to),st,mk?markText(mk):'']);}
 return done(lines,'出退勤_'+range[0]+'_'+range[1]+'.csv');
}
// 対応が必要 › 承認: the asks (休暇・打刻の修正・初期設定の変更) and their answers. › 履歴: its lines as shown.
const stamp=t=>{if(!t)return '';const d=new Date(t);return ymd(d)+' '+hhmm(d.getHours()*60+d.getMinutes());};
const weekText=w=>(w||[]).map((s,i)=>s?WEEK[i]+' '+wall(s.from).replace(/^0/,'')+'–'+wall(s.to).replace(/^0/,''):'').filter(Boolean).join('・')||'なし';
export function exportAsks(list){
 const type=Object.fromEntries(ASK_TYPES);
 const lines=[['番号','種類','スタッフ番号','スタッフ','対象の日','終わりの日','内容','申請の理由','申請した日時','状態','返事をした人','返事をした日時','取り消しの理由']];
 for(const {type:k,item:a} of list){
  const what=k==='leave'?leaveKind(a)+'（'+askDays(a)+'）':k==='fix'?'打刻の修正 '+wall(a.from)+'–'+wall(a.to):'初期設定の変更 '+weekText(a.week);
  const date=k==='leave'?a.from:k==='fix'?a.date:'',to=k==='leave'?a.to:k==='fix'?a.date:'';
  lines.push([a.id,type[k],staffNo(a.who)??'',nameOf(a.who),date,to,what,k==='leave'?a.note||'':k==='fix'?a.why||'':'',stamp(a.t),ASK_STATE[a.state]?.[0]||'',a.by||'',stamp(a.at),k==='fix'?a.why2||'':a.state==='no'?a.why||'':'']);}
 return done(lines,'申請_'+today()+'.csv');
}
export function exportLog(rows,kinds){
 const word=Object.fromEntries(kinds);
 const lines=[['スタッフ番号','スタッフ','日付','終わりの日','種類','内容','詳細','理由','入力した人','入力した日時']];
 for(const r of rows)lines.push([staffNo(r.who)??'',nameOf(r.who),r.date,r.to,word[r.k]||'',r.what,r.more||'',r.why||'',r.by||'',stamp(r.t)]);
 return done(lines,'勤怠の履歴_'+today()+'.csv');
}
function done(lines,name){if(lines.length<2)return 0;downloadCsv(name,lines);return lines.length-1;}

// ---- 取り込みの小窓 ----
const PLAN_TIP='ほかの勤怠のシステムやExcelのシフト（予定）を、まとめて入れます。\n\n① 「見本のCSVをダウンロード」で、列の名前を確かめます。\n② 1行に、1人の1日を書きます。\n③ 「CSVを選ぶ」でファイルを選び、「取り込む前の確認」を見ます。\n④ 右下の「○行を取り込む」を押します。\n\n・スタッフ：スタッフ番号（表のNo.）か名前\n・日付：08/12/2026（日・月・年）か 2026-12-08\n・開始・終了：9:00 か 2026-12-08 9:00\n・夜勤：終了に、翌朝の時刻を書きます。\n・休み：休みの日は「はい」\n\n入るのは、明日から先の日だけです。\n登録していないスタッフの行は、入りません。\n1日だけ変えた日、前に取り込んだ日、休暇や遅刻・欠勤がある日は、上書きしません。\nシフトを確定した日は、取り込んだシフトに替わります。\n\n間違えた時は、「取り込みの履歴」から取り消せます。';
const DONE_TIP='ほかの勤怠のシステムやExcelの打刻の記録を、まとめて入れます。\n\n① 「見本のCSVをダウンロード」で、列の名前を確かめます。\n② 1行に、1日の勤務か、その中の休憩や移動などを書きます。\n③ 「CSVを選ぶ」でファイルを選び、「取り込む前の確認」を見ます。\n④ 右下の「○行を取り込む」を押します。\n\n・スタッフ：スタッフ番号（表のNo.）か名前\n・日付：08/12/2026（日・月・年）か 2026-12-08\n・種類：「勤務」か、設定の「勤務の内訳」にある種類（空なら「勤務」）\n・開始・終了：9:00 か 2026-12-08 9:00\n・夜勤：日付は働き始めた日、終了は翌朝の時刻を書きます。\n\n入るのは、昨日までの日だけです。\n登録していないスタッフの行は、入りません。\n勤務の記録がもうある日は、上書きしません。\n欠勤の日に記録が入ると、欠勤は外れます。\n取り込んだ記録は、「未承認」になります。\n\n間違えた時は、「取り込みの履歴」から取り消せます。';
const undoTip=plan=>'1回の取り込みで入った分を、まとめて消します。\n消した分は、元に戻せません。\n\n'+(plan?'取り込んだ後に変えたシフトは残ります。':'取り込んだ後に、承認・支払い済み・修正をした記録は残ります。\n取り込みで外れた欠勤は、元に戻ります。')+'\n\n取り消したことは、勤怠の履歴に残ります。';
// The samples (for the check): next week's shifts of three people, one night; last week's punches of two.
const SAMPLE_PLAN='スタッフ番号,スタッフ,日付,開始,終了,休み\n6,Liam Walker,2026-12-14,7:00,15:30,いいえ\n6,Liam Walker,15/12/2026,7:00,15:30,いいえ\n7,Olivia Chen,2026-12-14,20:00,5:00,いいえ\n'+
 '7,Olivia Chen,2026-12-15,,,はい\n,Noah Patel,2026-12-14,9:00,17:30,\n99,Sam Taylor,2026-12-14,9:00,17:00,いいえ\n8,Noah Patel,15/13/2026,9:00,17:30,いいえ\n';
const SAMPLE_DONE='スタッフ番号,スタッフ,日付,種類,開始,終了,受付番号\n6,Liam Walker,2026-12-06,勤務,2026-12-06 07:00,2026-12-06 12:00,\n6,Liam Walker,2026-12-06,休憩,2026-12-06 12:00,2026-12-06 12:30,\n'+
 '6,Liam Walker,2026-12-06,勤務,2026-12-06 12:30,2026-12-06 15:30,\n7,Olivia Chen,2026-11-30,,20:00,5:00,\n8,Noah Patel,2026-11-30,,8:00,17:00,\n8,Noah Patel,2026-12-07,,9:00,17:00,\n9,Mia Thompson,2026-12-01,勤務,9:00,,\n';
// The check's date: a row read shows its day as the other screens do (12月14日（月）); one not read, as the file wrote it.
const shownDay=x=>x.kind!=='bad'&&x.v.day?dayText(x.v.day):x.v.date;
function openImport(tab,me,after){
 const plan=tab==='plan',by=nameOf(me),now=()=>Math.max(NOW,...batches().map(b=>Math.max(b.t,b.undone?.t||0)+6e4));
 importDialog({title:plan?'シフトのCSVを取り込む':'出退勤のCSVを取り込む',tip:plan?PLAN_TIP:DONE_TIP,cls:'rough-att-csv is-'+tab,
  fields:plan?PLAN_FIELDS:DONE_FIELDS,judge:plan?judgeShifts:judgePunches,kinds:KINDS,
  goText:n=>n+'行を取り込む',
  heads:plan?[['スタッフ'],['日付'],['開始'],['終了']]:[['スタッフ'],['日付'],['種類'],['開始'],['終了']],
  cells:x=>plan?[x.v.who,shownDay(x),x.v.off&&YES.includes(norm(x.v.off))?'休み':x.v.from,x.v.off&&YES.includes(norm(x.v.off))?'':x.v.to]:[x.v.who,shownDay(x),x.v.kind,x.v.from,x.v.to],
  add(list,file){const id=(plan?addShifts:addPunches)(list,file,by,now());const n=batches().at(-1).keys.length;
   return {text:(plan?n+'日のシフト':n+'日の勤務の記録')+'を取り込みました',undo:()=>undoBatch(id,by,now())};},
  history:{list:()=>batches().filter(b=>b.tab===tab).map(b=>({...b,n:b.keys.length})),count:'日数',unit:'日',tip:undoTip(plan),
   ask:x=>['「'+(x.file||'CSV')+'」で取り込んだ '+x.keys.length+'日分を消しますか？','取り込んだ後に直した物は残します。','元に戻せません。'],
   undo(x){const r=undoBatch(x.id,by,now());return r.gone+'日分の取り込みを取り消しました'+(r.kept?'（'+(plan?'シフトを直した ':'承認・支払い済み・修正をした ')+r.kept+'日は残しました）':'');}},
  sample:{text:plan?SAMPLE_PLAN:SAMPLE_DONE,name:plan?'見本_シフト.csv':'見本_出退勤.csv'},
  template:{name:plan?'シフトの取り込み.csv':'出退勤の取り込み.csv',heads:plan?PLAN_HEADS:DONE_HEADS},after});
}
// The items of the one 「CSV ▾」 (管理者権限以上), by the tab open: s {mode, me, who(), dates(), range(), asks(), log(), logKinds, after}.
export function csvItems(s){
 const told=(n,what)=>n?what+'をCSVに書き出しました（'+n+'行）':'書き出す'+what+'はありません';
 if(s.mode==='plan')return [{text:'CSVを取り込む',fn:()=>openImport('plan',s.me,s.after)},{text:'CSVに書き出す',fn:()=>s.toast(told(exportShifts(s.who(),s.dates(),s.range()),'シフト'))}];
 if(s.mode==='done')return [{text:'CSVを取り込む',fn:()=>openImport('done',s.me,s.after)},{text:'CSVに書き出す',fn:()=>s.toast(told(exportPunches(s.who(),s.dates(),s.range()),'勤務の記録'))}];
 if(s.mode==='log')return [{text:'CSVに書き出す',fn:()=>s.toast(told(exportLog(s.log(),s.logKinds),'勤怠の履歴'))}];
 return [{text:'CSVに書き出す',fn:()=>s.toast(told(exportAsks(s.asks()),'申請'))}];
}

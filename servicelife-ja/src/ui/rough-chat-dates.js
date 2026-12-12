// The dates written in words in a chat message (「明日」「来週の土曜日」「14日」, "next Monday"), read as real dates with a fixed
// set of readings (no AI), so that a writer who says 「土曜日」 and a reader who thinks of another Saturday see the same day
// (本人 2026-12-13「曖昧な表現した場合は、自動的に変換してくれるっていう仕組み」). As Gmail and Outlook underline a date in a
// mail and Todoist and Microsoft To Do mark the date words while typing, the screen shows the date beside the words.
// today: 'YYYY-MM-DD' on the business's clock at the time the message is (or will be) sent (the caller gives companyDay).
// Weeks start on Monday. A weekday alone is the next one to come, today included (Todoist: "The next Friday to occur");
// 来週の○曜日 / next Monday is that day in the week from next Monday (Todoist's "next [weekday]" comes to the same day).
// A date in numbers only (5/12) is read in the order of the business's country (order: 'dm' Australia, 'md' Japan;
// rough-country.js), and the other way round only when the first number cannot be the one it should (14/12 with 'md').
// The date shown spells the month (12月5日（土）), so no reader takes it the other way, whatever country they are from.
// A date already written gets its weekday; a weekday written with it that does not match is told (warn), never changed.
// Words that cannot be read for sure are left alone: no date is better than a wrong one.
const WD='日月火水木金土';
const EN_WD={sunday:0,sun:0,monday:1,mon:1,tuesday:2,tue:2,tues:2,wednesday:3,wed:3,thursday:4,thu:4,thur:4,thurs:4,friday:5,fri:5,saturday:6,sat:6};
const EN_MONTH={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12};
const EN_NUM={a:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7};
const WEEK_OFF={今週:0,来週:1,再来週:2,先週:-1};

const pad=n=>String(n).padStart(2,'0');
const toD=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d));};
const toS=d=>d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
const add=(s,n)=>{const d=toD(s);d.setUTCDate(d.getUTCDate()+n);return toS(d);};
const dow=s=>toD(s).getUTCDay();
const gap=(a,b)=>Math.round((toD(b)-toD(a))/864e5);
const make=(y,m,d)=>{const x=new Date(Date.UTC(y,m-1,d));return m>=1&&m<=12&&x.getUTCMonth()===m-1&&x.getUTCDate()===d?toS(x):'';};
const monthEnd=(s,k)=>{const d=toD(s);return toS(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1+k,0)));};
const weekDay=(today,off,w)=>add(add(today,-((dow(today)+6)%7)),7*off+(w+6)%7);
const coming=(today,w,later=false)=>add(today,(w-dow(today)+7)%7||(later?7:0));
const lastOne=(today,w)=>add(today,-((dow(today)-w+7)%7||7));
// A month and day with no year, or a day with no month: the one nearest to today, a day ahead counting closer than one past.
function near(today,list){const score=s=>{const g=gap(today,s);return g>=0?g:-g*2;};return list.filter(Boolean).sort((a,b)=>score(a)-score(b))[0]||'';}
const yearOf=(today,m,d)=>{const y=+today.slice(0,4);return near(today,[make(y-1,m,d),make(y,m,d),make(y+1,m,d)]);};
const dayOf=(today,d)=>{const y=+today.slice(0,4),m=+today.slice(5,7);return near(today,[-1,0,1].map(k=>{const t=new Date(Date.UTC(y,m-1+k,1));return make(t.getUTCFullYear(),t.getUTCMonth()+1,d);}));};

const enWd=s=>EN_WD[s.toLowerCase()];
const EN_WD_RE='sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat';
const EN_MONTH_RE='January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec';
// A kana word ends where a particle or a mark follows (きょうは, not きょうと・きょうかい).
const KANA_END=/^($|[のはにもまで、。！？!?\s])/;
// Words that make a weekday or a date a repeat (毎週土曜, 毎月14日, every Saturday): left alone.
const REPEAT=/(毎週の?|隔週の?|毎月の?|毎|各|第\d?|every\s+(other\s+)?)$/i;

// Each reading: a pattern tried where the scan is (y), longest first; then what it means.
// kind: 'day' one date, 'range' from–to, 'wd' a weekday (week: tied to a week word), 'abs' a date written (with or without a year).
// The month and the day of two numbers, in the country's order; swapped when the month would be more than 12.
const order=(a,b,o)=>{const [mo,d]=o==='md'?[a,b]:[b,a];return mo>12&&d<=12?[d,mo]:[mo,d];};
const R=(src,flags,fn,opts={})=>({re:new RegExp(src,'y'+(flags||'')),fn,...opts});
const RULES=[
 // A date written in full, a month and a day, M/D (D/M when the first number cannot be a month).
 R('(\\d{4})[年/.-](\\d{1,2})[月/.-](\\d{1,2})日?(?!\\d)','',(m)=>({kind:'abs',date:make(+m[1],+m[2],+m[3])}),{num:true}),
 R('(\\d{1,2})月(\\d{1,2})日','',(m,t)=>({kind:'abs',date:yearOf(t,+m[1],+m[2])}),{num:true}),
 R('(\\d{1,2})/(\\d{1,2})/(\\d{4})(?![\\d/])','',(m,t,o)=>{const [mo,d]=order(+m[1],+m[2],o);return {kind:'abs',date:make(+m[3],mo,d)};},{num:true}),
 R('(\\d{1,2})/(\\d{1,2})(?![\\d/])','',(m,t,o)=>{const [mo,d]=order(+m[1],+m[2],o);return {kind:'abs',date:yearOf(t,mo,d)};},{num:true}),
 // 来週の土曜日・再来週月曜・来週の今日.
 R('(再来週|来週|今週|先週)の?([月火水木金土日])曜日?','',(m,t)=>({kind:'wd',wd:WD.indexOf(m[2]),week:true,date:weekDay(t,WEEK_OFF[m[1]],WD.indexOf(m[2]))})),
 R('(再来週|来週)の今日','',(m,t)=>({kind:'day',date:add(t,7*WEEK_OFF[m[1]])})),
 // 次の土曜・今度の土曜: the next one after today; この土曜: the next one, today included.
 R('(次の|今度の|この)([月火水木金土日])曜日?','',(m,t)=>({kind:'wd',wd:WD.indexOf(m[2]),date:coming(t,WD.indexOf(m[2]),m[1]!=='この')})),
 // 週末 = Saturday and Sunday of the week (Monday first).
 R('(再来週|来週|今週|先週)(?:の?週末|末|の土日)','',(m,t)=>({kind:'range',date:weekDay(t,WEEK_OFF[m[1]],6),to:weekDay(t,WEEK_OFF[m[1]],0)})),
 R('(次の|今度の|この)(?:週末|土日)','',(m,t)=>{const later=m[1]!=='この'&&(dow(t)===6||dow(t)===0)?1:0;return {kind:'range',date:weekDay(t,later,6),to:weekDay(t,later,0)};}),
 R('週末','',(m,t)=>({kind:'range',date:weekDay(t,0,6),to:weekDay(t,0,0)}),{noRepeat:true}),
 R('(再来週|来週|今週|先週)','',(m,t)=>({kind:'range',date:weekDay(t,WEEK_OFF[m[1]],1),to:weekDay(t,WEEK_OFF[m[1]],0)})),
 // 月末 (not 月末締め, a term of payment).
 R('(来月|今月|先月)末(?!締|払)','',(m,t)=>({kind:'day',date:monthEnd(t,{来月:1,先月:-1}[m[1]]||0)})),
 R('月末(?!締|払)','',(m,t)=>({kind:'day',date:monthEnd(t,0)}),{noRepeat:true}),
 R('一昨日|おととい|明々後日|明明後日|しあさって|明後日|あさって|明日|あした|あす|今日|きょう|本日|昨日|きのう','',(m,t)=>({kind:'day',date:add(t,{一昨日:-2,おととい:-2,明々後日:3,明明後日:3,しあさって:3,明後日:2,あさって:2,明日:1,あした:1,あす:1,今日:0,きょう:0,本日:0,昨日:-1,きのう:-1}[m[0]]),now:/今日|きょう|本日/.test(m[0])}),
  {after:(m,rest)=>!/^[ぁ-ゖ]/.test(m[0])||KANA_END.test(rest)}),
 R('(\\d{1,3})日後','',(m,t)=>({kind:'day',date:add(t,+m[1])}),{num:true}),
 R('(\\d{1,2}|一|二|三)週間後','',(m,t)=>({kind:'day',date:add(t,7*({一:1,二:2,三:3}[m[1]]||+m[1]))}),{num:true}),
 // 14日 (not 1日, which is as often 「1日かかる」; not 3日間・3日後・3日おき and the like).
 R('(\\d{1,2})日(?!後|間|前|分|目|ぶり|おき|ずつ|以内|以上|程度|ほど|くらい|ぐらい|かか|中|付|号|連|続|曜)','',(m,t)=>+m[1]>=2&&+m[1]<=31?{kind:'abs',date:dayOf(t,+m[1])}:null,{num:true,noRepeat:true}),
 // A weekday in brackets right after a date (14日（土）): only to check the date.
 R('[（(]\\s*([月火水木金土日]|'+EN_WD_RE+')\\.?\\s*[）)]','i',(m)=>({kind:'wd',wd:WD.includes(m[1])?WD.indexOf(m[1]):enWd(m[1]),mark:true})),
 R('([月火水木金土日])曜日?','',(m,t)=>({kind:'wd',wd:WD.indexOf(m[1]),date:coming(t,WD.indexOf(m[1]))}),{noRepeat:true,notAfterDigit:true}),
 // English.
 R('(?:the\\s+)?day\\s+after\\s+tomorrow\\b','i',(m,t)=>({kind:'day',date:add(t,2)}),{en:true}),
 R('(today|tonight|tomorrow|yesterday)\\b','i',(m,t)=>{const k=m[1].toLowerCase();return {kind:'day',date:add(t,{today:0,tonight:0,tomorrow:1,yesterday:-1}[k]),now:k==='today'||k==='tonight'};},{en:true}),
 R('(next|this|coming|last)\\s+('+EN_WD_RE+')\\b','i',(m,t)=>{const k=m[1].toLowerCase(),w=enWd(m[2]);
  return {kind:'wd',wd:w,week:k==='next',date:k==='next'?weekDay(t,1,w):k==='last'?lastOne(t,w):coming(t,w)};},{en:true}),
 R('('+EN_WD_RE+')\\s+(next|this)\\s+week\\b','i',(m,t)=>{const w=enWd(m[1]);return {kind:'wd',wd:w,week:true,date:weekDay(t,m[2].toLowerCase()==='next'?1:0,w)};},{en:true}),
 R('(this|next|last|the)\\s+weekend\\b','i',(m,t)=>{const o={next:1,last:-1}[m[1].toLowerCase()]||0;return {kind:'range',date:weekDay(t,o,6),to:weekDay(t,o,0)};},{en:true}),
 R('(?:the\\s+)?week\\s+after\\s+next\\b','i',(m,t)=>({kind:'range',date:weekDay(t,2,1),to:weekDay(t,2,0)}),{en:true}),
 R('(this|next|last)\\s+week\\b','i',(m,t)=>{const o={next:1,last:-1}[m[1].toLowerCase()]||0;return {kind:'range',date:weekDay(t,o,1),to:weekDay(t,o,0)};},{en:true}),
 R('end\\s+of\\s+(?:the\\s+|this\\s+)?month\\b|month[\\s-]end\\b','i',(m,t)=>({kind:'day',date:monthEnd(t,0)}),{en:true}),
 R('end\\s+of\\s+next\\s+month\\b','i',(m,t)=>({kind:'day',date:monthEnd(t,1)}),{en:true}),
 R('in\\s+(\\d{1,3}|a|one|two|three|four|five|six|seven)\\s+(days?|weeks?)\\b','i',(m,t)=>{const n=EN_NUM[m[1].toLowerCase()]||+m[1];return {kind:'day',date:add(t,/^w/i.test(m[2])?7*n:n)};},{en:true}),
 // 14 Dec, 14th of December, Dec 14, December 14th, 2026 (a month name with a capital, so 「may」 is not May).
 R('(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?('+EN_MONTH_RE+')\\b\\.?(?:,?\\s+(\\d{4})\\b)?','',(m,t)=>{const mo=EN_MONTH[m[2].toLowerCase()];return {kind:'abs',date:m[3]?make(+m[3],mo,+m[1]):yearOf(t,mo,+m[1])};},{num:true}),
 R('('+EN_MONTH_RE+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?','',(m,t)=>{const mo=EN_MONTH[m[1].toLowerCase()];return {kind:'abs',date:m[3]?make(+m[3],mo,+m[2]):yearOf(t,mo,+m[2])};},{en:true}),
 R('the\\s+(\\d{1,2})(?:st|nd|rd|th)\\b','i',(m,t)=>+m[1]>=1&&+m[1]<=31?{kind:'abs',date:dayOf(t,+m[1])}:null,{en:true}),
 R('(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\\b','i',(m,t)=>({kind:'wd',wd:enWd(m[1]),date:coming(t,enWd(m[1]))}),{en:true,noRepeat:true}),
 R('(Sun|Mon|Tues|Tue|Wed|Thurs|Thur|Thu|Fri|Sat)\\b','',(m,t)=>({kind:'wd',wd:enWd(m[1]),date:coming(t,enWd(m[1]))}),{en:true,noRepeat:true}),
];
// Full-width digits and slash read as half-width (one character for one, so the places in the text stay).
const plain=s=>s.replace(/[０-９／]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
const JOIN_WD=/^[\s　]*(?:か|と|・|、|,|や|〜|～|-|から|まで|or|and|to|through)[\s　]*(?:の)?[\s　]*$/i;
const NEXT_TO=/^[\s　]*(?:の|、|,|[（(])?[\s　]*$/;

// The date words in text: [{start, end, word, date, to?, warn?, now?}] in order. date and to: 'YYYY-MM-DD'.
export function readDates(text,today,dateOrder='dm'){
 if(!text||!/^\d{4}-\d{2}-\d{2}$/.test(today||''))return [];
 const s=plain(String(text)),found=[];
 for(let i=0;i<s.length;){
  let hit=null;
  for(const r of RULES){
   if(r.en&&/[A-Za-z]/.test(s[i-1]||''))continue;
   if(r.num&&/[\d/.]/.test(s[i-1]||''))continue;
   if(r.notAfterDigit&&/\d/.test(s[i-1]||''))continue;
   r.re.lastIndex=i;const m=r.re.exec(s);if(!m||!m[0])continue;
   if(r.after&&!r.after(m,s.slice(i+m[0].length)))continue;
   if(r.noRepeat&&REPEAT.test(s.slice(Math.max(0,i-12),i)))continue;
   const x=r.fn(m,today,dateOrder);if(!x||(x.kind!=='wd'&&!x.date))continue;
   hit={...x,start:i,end:i+m[0].length};break;
  }
  if(hit){found.push(hit);i=hit.end;}else i++;
 }
 // 来週の月曜か火曜: the second weekday is in the same week.
 for(let k=1;k<found.length;k++){const a=found[k-1],b=found[k];
  if(a.kind==='wd'&&a.week&&b.kind==='wd'&&!b.mark&&!b.week&&JOIN_WD.test(s.slice(a.end,b.start))){b.date=add(a.date,(b.wd+6)%7-(a.wd+6)%7);b.week=true;}}
 // A date with its weekday next to it (14日の土曜日・土曜の14日・14日（土）・Saturday 14 Dec): one, checked.
 const out=[];
 for(let k=0;k<found.length;k++){
  const a=found[k],b=found[k+1];
  const pair=b&&((a.kind==='abs'&&b.kind==='wd'&&(b.mark?/^[\s　]*$/:NEXT_TO).test(s.slice(a.end,b.start)))||(a.kind==='wd'&&!a.mark&&b.kind==='abs'&&NEXT_TO.test(s.slice(a.end,b.start))));
  if(pair){const d=a.kind==='abs'?a:b,w=a.kind==='abs'?b:a,x={start:a.start,end:b.end,date:d.date,word:text.slice(d.start,d.end)};
   if(dow(d.date)!==w.wd)x.warn=x.word+'は'+WD[dow(d.date)]+'曜日です';
   else if(w.week&&w.date!==d.date)x.warn=text.slice(w.start,w.end)+'は'+short(w.date,today.slice(0,4))+'です';
   out.push(x);k++;continue;}
  if(a.mark)continue;
  out.push({start:a.start,end:a.end,date:a.date,...(a.to?{to:a.to}:{}),...(a.now?{now:true}:{})});
 }
 for(const x of out){x.word=text.slice(x.start,x.end);x.today=!x.now&&!x.to&&x.date===today;x.year=today.slice(0,4);}
 return out;
}
// 12月19日（土）, with the year when it is not this year's (2027年1月3日（日）); dayOnly: 20日（日） after a day of the same month.
export const short=(d,year,dayOnly=false)=>{const [y,m,day]=d.split('-');return (dayOnly?'':(year&&y!==year?y+'年':'')+Number(m)+'月')+Number(day)+'日（'+WD[dow(d)]+'）';};
// What shows beside the words in a message: 12月19日（土）, 今日 12月12日（土）, 12月14日（月）〜20日（日）.
export const dateTag=x=>x.to?short(x.date,x.year)+'〜'+short(x.to,x.year,x.to.slice(0,7)===x.date.slice(0,7)):(x.today?'今日 ':'')+short(x.date,x.year);
// What shows under the message box: 来週の土曜日＝12月19日（土）; a date written as 12月19日 shows 12月19日（土） alone.
export const dateHint=x=>{const tag=dateTag(x);return plain(x.word).replace(/\s*[（(].*$/,'').trim()===tag.replace(/（.*$/,'')?tag:x.word+'＝'+tag;};

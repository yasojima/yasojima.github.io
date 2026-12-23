// スキマくんAIのシフト: handing in the shifts of the period now taken (an act of rough-ai-acts.js, saved by the screen's own
// handIn after a yes), and the answers about shifts: one person's, everyone's, and who has not handed in. All read by code; the
// model only names the kind of request when code cannot (rough-ai-core.js shiftKind), never a day, a time or a person.
// No page and no network here, like rough-ai-core.js. c.shiftBook is lent by the page (rough-ai-shift-book.js): the days, the
// states and the counts are the screens' own functions; nothing is counted again here except the days and hours of the rows shown.
//   {on, solo, admin, today, open:{from,to,close,late}|null, names:[on the shifts], asked:[those to hand in], missing:[not yet],
//    goals:bool, submits(who), state(who), form(who), day(who,date), short(date), decided(date)}
const guideOf=(c,path,pick)=>{const tp=(c.help||[]).find(x=>x.path===path),s=tp?.steps.find(x=>pick.test(x));return s?{path,name:tp.name,steps:[s]}:null;};
const WEEK='日月火水木金土',pad=n=>String(n).padStart(2,'0');
const noon=s=>new Date(s+'T12:00');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const dayAdd=(s,n)=>{const d=noon(s);d.setDate(d.getDate()+n);return ymd(d);};
export const datesIn=(from,to)=>{const out=[];for(let d=from;d<=to&&out.length<62;d=dayAdd(d,1))out.push(d);return out;};
const dow=s=>noon(s).getDay();
export const dayText=s=>(noon(s).getMonth()+1)+'月'+noon(s).getDate()+'日（'+WEEK[dow(s)]+'）';
export const dayShort=s=>(noon(s).getMonth()+1)+'/'+noon(s).getDate()+'（'+WEEK[dow(s)]+'）';
export const spanText=(a,b)=>a===b?dayText(a):dayText(a)+'〜'+dayText(b);
const monday=s=>dayAdd(s,-((dow(s)+6)%7));
const mins=t=>+t.slice(0,2)*60+ +t.slice(3,5);
const plus24=t=>pad(+t.slice(0,2)+24)+t.slice(2,5);
const wall=t=>+t.slice(0,2)>=24?pad(+t.slice(0,2)-24)+t.slice(2,5):t;
const clock=t=>wall(t).replace(/^0/,'');
export const timeText=s=>!s?'休み':(s.from?clock(s.from):'？')+'–'+(s.to?clock(s.to):'？');
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const pick=s=>s?{from:s.from,to:s.to}:null;
export const hoursText=h=>{const m=Math.round(h*60);return Math.floor(m/60)+'時間'+(m%60?m%60+'分':'');};

const SHIFT=/シフト|しふと|\bshifts?\b|\broster(ed)?\b|\bavailability\b/i;
// How to do it by hand, or a change of the rules: the help answers these (rough-ai-core.js howIn).
const HOWTO=/どうやって|どうやる|どうすれば|どうしたら|どこで|どこから|どこに|やり方|方法|仕方|手順|使い方|書き方|頼み方|聞き方|(何|なん)(と|て)(書|言|頼)|には\s*[?？]?\s*$|\bhow (do|can|should|to)\b|\bwhere (do|can)\b/i;
const NOT_THIS=/初期設定(を|の)|設定し|設定を|くり返し|繰り返し|毎週|毎月|目標|締め切りを|締切を|CSV|excel|エクセル|取り込|残業|早退|遅刻|欠勤|実際に|差を|合計も|承認|断る|返事|打刻|人件費|給与|給料|予約|お客|顧客|タスク|チャット/i;
const TO_OTHERS=/頼んで|頼み|頼む|伝えて|催促|リマインド|知らせて|言って(おいて)?|させて|\b(remind|ask|tell)\b(?! me)/i;
// 有給休暇 and sick leave are asked for on 休暇の申請, not handed in.
const LEAVE=/有給|休暇|病欠|忌引|annual leave|sick leave/i;
const QUESTION=/[?？]|教えて|見せて|見たい|知りたい|ですか|ますか|\b(what|when|who|show|which)\b/i;

// ---- who ----------------------------------------------------------------------------------------
// The words of shifts are taken out first, so シフト is not heard as a name. {who:[…], said:the word, unknown:a name nobody has, self}
const STOP=/^(is|was|can|will|does|did|for|and|put|give|show|when|what|has|mr|mrs|ms|dear|hi|hey|please|ask|tell)$/i;
export function whoIn(c,text,h){
 const t=h.plain(text).replace(/シフト|しふと|スタッフ|メンバー|オフィス|オフ|スケジュール|ドル|レシート|ガソリン|エアコン|トラック/g,' '),names=c.staff||[],self=/私|わたし|自分|俺|僕|ぼく|\b(me|my|mine|i|i'm|i'd)\b/i.test(t);
 const latin=t.replace(/\b(shifts?|roster|show|week|next|this|last|month|submit|submitted|hand(ed)?|off|work|working|day|days|who|has|hasn't|not|the|for|please|what|when)\b/gi,' ');
 // A whole name nobody here has (a customer with a staff surname) is not that member of the staff.
 const guests=(c.bookings||[]).map(b=>b.name);
 for(const [all,a,b2,san] of t.matchAll(/\b([A-Z][a-z'’-]+)\s+([A-Z][a-z'’-]+)\b(\s*(?:さん|様|くん|ちゃん))?/g)){const name=a+' '+b2;if(!names.includes(name)&&(san||guests.includes(name))&&names.some(n=>n.split(' ').includes(a)||n.split(' ').includes(b2)))return {who:[],said:'',self,unknown:name};}
 for(const [,a,b2] of t.matchAll(/\b([A-Z][a-z'’-]+)\s+([A-Z][a-z'’-]+)\b/g))if(!STOP.test(a)&&names.some(n=>n.split(' ').at(-1)===b2)&&!names.some(n=>n.split(' ')[0]===a))return {who:[],said:'',self,unknown:a+' '+b2};
 let who=h.staffIn(names,latin).hit,word='';
 if(who.length){
  const lo=' '+latin.toLowerCase()+' ',full=who.filter(n=>lo.includes(n.toLowerCase())),words=(latin.match(/[A-Za-z][A-Za-z'’-]*/g)||[]).map(w=>w.replace(/['’]s$/i,''));
  const exact=who.filter(n=>n.split(' ').some(p=>words.some(w=>w.toLowerCase()===p.toLowerCase())));
  who=full.length?full:exact.length?exact:who;
  word=words.find(w=>h.staffIn([who[0]],w).hit.length)||'';
 }else{
  // A name in kana: a katakana word, or the kana just before さん (the longest that is heard as someone).
  const words=[...t.matchAll(/[ァ-ヺー]{2,}(?:・[ァ-ヺー]{2,})?(?=\s*(さん|くん|ちゃん|の|は|が|に|って|も|$|[\s、,。?？]))/g)].map(m=>m[0]);
  for(const m of t.matchAll(/([ぁ-ゖー]{2,8})(?=さん|くん|ちゃん)/g))for(let i=0;i<=m[1].length-2;i++)words.push(m[1].slice(i));
  for(const w of words){const got=w.split('・').map(x=>h.staffIn(names,x+'さん').heard),all=got.reduce((a,b)=>a.filter(n=>b.includes(n)));if(all.length){who=all;word=w;break;}}
 }
 if(who.length)return {who,said:word,self};
 const m=/([A-Za-z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+)?|[一-鿿ァ-ヺー々]{1,8})\s*(さん|くん|ちゃん|君)/.exec(t)||/\b([A-Z][a-z]+)(?:'s|’s)\b/.exec(latin);
 return {who:[],said:'',self,unknown:m&&!/^(皆|みな|全員)$/.test(m[1])?m[1]:''};
}
// Several people could be meant: each as a button that asks the same with the whole name.
const whichOne=(w,text)=>({text:'「'+(w.said||'その名前')+'」さんは'+w.who.length+'人います。どなたですか。',choices:w.who.slice(0,6).map(n=>({label:n,say:w.said&&text.includes(w.said)?text.replace(new RegExp(w.said.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\s*[A-Z][a-z]+)?'),n):n+'さん：'+text}))});
const noOne=name=>({text:'「'+name+'」さんは、スタッフに見つかりませんでした。名前を確かめて、もう一度書いてください。'});

// ---- the days and what is said of them -----------------------------------------------------------
const WD='[月火水木金土日]',REL='(先々週|先週|今週|来週|再来週)',EN_DAY='(?:sun|mon|tue(?:s)?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:days?)?';
const EN_WEEK=['sun','mon','tue','wed','thu','fri','sat'];
const enDay=w=>EN_WEEK.indexOf(w.toLowerCase().slice(0,3));
// (No space before the first part: it would reach into the day blanked before it.)
const TIME='(?:翌(?:日|朝)?の?\\s*)?(?:(午前|午後|朝|夕方|夜|深夜)\\s*)?(\\d{1,2})(?:\\s*[:：]\\s*(\\d{2})|\\s*時\\s*(半|\\d{1,2}\\s*分)?)?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
// (max: an end may be said past midnight, 25時・29時.)
function clockOf(m,k,after='',max=24){
 let hh=+m[k+1],mm=m[k+2]?+m[k+2]:m[k+3]==='半'?30:parseInt(m[k+3]||'0',10)||0;const ap=(m[k+4]||'').toLowerCase()[0],pre=m[k]||'';
 if((ap==='p'||!ap&&/午後|夕方|夜/.test(pre)||!ap&&!pre&&after==='p')&&hh<12)hh+=12;if((ap==='a'||/午前|深夜/.test(pre))&&hh===12)hh=0;
 return hh<=max&&mm<60?pad(hh%24)+':'+pad(mm):'';
}
const OFFS=/連休(?:に?したい|を(?:取|と)りたい|希望|にします)|お?休(?:み|ん)でも?\s*(?:大丈夫|いい|よい|ok|可能)(?:です)?|(?:出勤|勤務)(?:は)?(?:し(?:ない|ません|たくない)|なし)|働(?:かない|きません|きたくない)|出(?:ません|たくない)|来(?:ら)?れ(?:ない|ません)|休み希望|お?休み(?:たい|ます|に(?:して|したい)|で(?:お願い)?)?|休(?:む|みたく|ませ)|(?:出勤|勤務|仕事)(?:が|は)?(?:でき|出来)(?:ない|ません)|出(?:ら)?れ(?:ない|ません|なく)|出ない|入(?:ら)?れ(?:ない|ません|なく)|働け(?:ない|ません)|行け(?:ない|ません)|無理|むり|ムリ|だめ|ダメ|駄目|不可|(?<![ァ-ヺー%％割])オフ(?![ァ-ヺー])|×|✕|NG|\b(?:day\s+)?off\b|can(?:no|')?t(?:\s+work|\s+come)?|cannot|unavailable|not\s+available|don'?t\s+work/gi;
const NO_OFF=/お?休み(?:には|に|は)?し(?:ない|なく)(?:で|て)?(?:ください)?|お?休み(?:ません|ではない|じゃない)|休まない|休みたく(?:ない|ありません)|(?:無理|だめ|ダメ|駄目|不可)(?:じゃ|では)(?:ない|なく|ありません)|お?休み(?:希望)?(?:は|を|じゃ|では)?\s*(?:なし|なく(?:て|し)?|ない|やめ(?:て|る|ます)?|取り消(?:し|して|す)|取消(?:し)?|外して|いらない|キャンセル)(?:て|で)?/g;
// As the 初期設定 has it, a day off of it staying off.
const USUAL=/いつも(?:通り|どおり|の(?:時間|形)?)|初期設定(?:の(?:まま|形))?|通常(?:通り|どおり)?|\bas\s+usual\b/gi;
const ONS=/出勤(?:し|で|に|する|でき)?|出(?:ら)?れ(?:る|ます|て)|出ます|出る|出て|[行い]け(?:る|ます)|来(?:ら)?れ(?:る|ます)|入(?:ら)?れ(?:る|ます)|働け(?:る|ます)|働き(?:ます)?|大丈夫|可能|\bcan\s+work\b|\bworking\b|\bavailable\b/gi;
// Part of a day, with no time said: which end of the hours is left open (the time is then asked for).
const PART=/(午前中?|朝|午後|お?昼|夕方|夜(?!勤)|晩|\b(?:morning|afternoon|evening|night)s?\b)(?!\s*\d)/gi;
const EARLY=/午前|朝|morning/i;
const ONLY=/(?:出(?:ら)?れる|入(?:ら)?れる|働ける|(?:出勤|勤務)できる)(?:の|日)?は/g;
const REST=/(?:あと|ほか|他|残り|その他|それ以外|その他の日|ほかの日|他の日)(?:の日)?(?:は|も|を)|\b(?:the\s+)?(?:rest|other\s+days|otherwise)\b/gi;
// Reads the days, times and words of a request, in order, for the period from–to. Resolves to {ops:[{days,act,from,to}], loose
// (words with no day), days (days with no word), out (days not in the period), n}.
export function wishesIn(c,text,from,to,h){
 // 水曜休み以外 is 水曜以外.
 const src=h.plain(text).replace(/((?:曜日?|日)\s*)(の?お?休み(?:の日)?)(\s*以外)/g,(m,a,b,c2)=>a+c2+' '.repeat(b.length));
 let t=src.replace(/(?<!\d)\d{1,2}\s*日間/g,m=>' '.repeat(m.length)).replace(/(?<![\d月/])([1-7])\s*日(間)?\s*(?=お?休|ほど|くらい|ぐらい|連続|連休)/g,(m,n)=>datesIn(from,to).some(d=>noon(d).getDate()===+n)?m:' '.repeat(m.length));const toks=[],all=datesIn(from,to),out=[];
 // In a period longer than a week, 来週の… is of that week only: the week said last before the word.
 const scope=i=>{let r='';for(const m of src.matchAll(/先々週|再来週|先週|来週|今週|next week|this week/gi))if(m.index<=i)r=m[0].toLowerCase();if(!r)return all;
  const a=dayAdd(monday(h.ymd(c.now)),{先々週:-14,先週:-7,今週:0,'this week':0,来週:7,'next week':7,再来週:14}[r]),l=all.filter(d=>d>=a&&d<=dayAdd(a,6));return l.length?l:all;};
 const blank=(re,f)=>{t=t.replace(re,(...a)=>{const g=a.slice(0,-2).filter(x=>typeof x!=='object'||x==null),i=typeof a.at(-1)==='object'?a.at(-3):a.at(-2),v=f(g,i);if(!v)return a[0];for(const x of [].concat(v))toks.push({i,end:i+a[0].length,sc:scope(i),...x});return ' '.repeat(a[0].length);});};
 const within=list=>{const good=list.filter(d=>d>=from&&d<=to);for(const d of list)if(d&&!good.includes(d)&&!out.includes(d))out.push(d);return good;};
 const day=list=>({k:'day',days:within(list.filter(Boolean))});
 const nth=n=>all.find(d=>noon(d).getDate()===+n)||h.dayIn(n+'日',c.now,'future');
 const run=(a,b)=>a&&b&&a<=b?datesIn(a,b):[a,b];
 let rel='';const wk=(ch,r,i=0)=>{if(r)rel=r;const all=scope(i);return rel&&(rel!=='来週'||r)?[dayAdd(monday(h.ymd(c.now)),{先々週:-14,先週:-7,今週:0,来週:7,再来週:14}[rel]+(WEEK.indexOf(ch)+6)%7)]:all.filter(d=>WEEK[dow(d)]===ch).length?all.filter(d=>WEEK[dow(d)]===ch):[h.dayIn((rel||'')+ch+'曜日',c.now,'future')];};
 // Written days: ranges, then lists, then one by one.
 blank(/(?:(\d{1,2})\s*[月/]\s*)?(\d{1,2})\s*日?\s*(?:（.）|\(.\))?\s*(?:から|〜|~|–|-)\s*(?:(\d{1,2})\s*[月/]\s*(\d{1,2})\s*日?|(\d{1,2})\s*日)(?!\s*(?:時|:))/g,g=>{const a=g[1]?h.dayIn(g[1]+'月'+g[2]+'日',c.now,'future'):nth(g[2]),b=g[3]?h.dayIn(g[3]+'月'+g[4]+'日',c.now,'future'):g[1]?h.dayIn(g[1]+'月'+g[5]+'日',c.now,'future'):nth(g[5]);return {...day(run(a,b)),range:true};});
 // 第2水曜・第2と第4の水曜: of the months of the period.
 blank(new RegExp('第\\s*([1-5一二三四五])((?:\\s*[・、,と]\\s*第?\\s*[1-5一二三四五])*)\\s*(?:週)?\\s*(?:の)?\\s*('+WD+')曜日?','g'),g=>{const ns=[...(g[1]+g[2]).matchAll(/[1-5一二三四五]/g)].map(m=>'一二三四五'.indexOf(m[0])+1||+m[0]);
  const of=all.filter(d=>WEEK[dow(d)]===g[3]&&ns.includes(Math.ceil(noon(d).getDate()/7)));
  return day(of.length?of:datesIn(from.slice(0,8)+'01',from.slice(0,8)+'28').filter(d=>WEEK[dow(d)]===g[3]&&ns.includes(Math.ceil(noon(d).getDate()/7))));});
 blank(/(?:\d{4}\s*[-/.年]\s*)?(?<![\d:])\d{1,2}\s*[月/]\s*\d{1,2}(?:\s*日)?(?!\d)/g,g=>day([h.dayIn(g[0],c.now,'future')]));
 blank(/(?<![\d:\-–〜~]\s*)((?:\d{1,2}\s*日?\s*(?:、|,|と|・|や)\s*)+)(\d{1,2})\s*日(?!間|前|後)/g,g=>day([...g[1].matchAll(/\d{1,2}/g)].map(m=>nth(m[0])).concat(nth(g[2]))));
 blank(/(?<!\d)(\d{1,2})\s*日(?!間|前|後|以内)/g,g=>day([nth(g[1])]));
 blank(/\b(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?:\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)?/gi,g=>day([/[a-z]{3}/i.test(g[0].replace(/the/i,''))&&/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(g[0])?h.dayIn(g[0],c.now,'future'):nth(g[1])]));
 blank(/\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/gi,g=>day([h.dayIn(g[0],c.now,'future')]));
 blank(new RegExp(REL+'?\\s*の?\\s*('+WD+')(?:曜日?)?\\s*(?:から|〜|~|–)\\s*('+WD+')曜日?','g'),(g,i)=>{const a=wk(g[2],g[1],i)[0],b=wk(g[3],'',i)[0];return {...day(run(a,b)),range:true};});
 blank(new RegExp(REL+'?\\s*の?\\s*('+WD+')曜日?','g'),(g,i)=>day(wk(g[2],g[1],i)));
 blank(new RegExp(REL+'?\\s*の?\\s*('+WD+'{2,7}|'+WD+'(?:\\s*[・、,と]\\s*'+WD+')+)(?=\\s*(?:は|が|も|だ|以外|しか|、|,|と|に|の|で|休|出|無|む|オ|×|$|\\s))','g'),(g,i)=>day([...g[2].matchAll(new RegExp(WD,'g'))].flatMap(m=>wk(m[0],g[1],i))));
 blank(new RegExp('(?<=^|[\\s、,。])'+REL+'?\\s*の?\\s*('+WD+')(?=\\s*(?:は|だけ|以外|しか|も|から|まで|休み|×|むり|無理|オフ|\\d{1,2}\\s*(?:時|[:：]|[-–〜~])))','g'),(g,i)=>day(wk(g[2],g[1],i)));
 blank(/平日|\bweekdays?\b/gi,(g,i)=>({...day(scope(i).filter(d=>dow(d)%6)),wide:true}));
 blank(/週末|\bweekends?\b/gi,(g,i)=>({...day(scope(i).filter(d=>!(dow(d)%6))),wide:true}));
 blank(/全部(?:の日)?|全日|毎日|ずっと|丸々|まるまる|\b(?:every\s*day|all\s+(?:week|days)|whole\s+week)\b/gi,(g,i)=>({k:'day',days:scope(i),wide:true,every:true}));
 blank(new RegExp('\\b'+EN_DAY+'\\s*(?:to|through|until|-|–)\\s*'+EN_DAY+'\\b','gi'),g=>{const m=g[0].match(new RegExp(EN_DAY,'gi')),at=w=>all.find(d=>dow(d)===enDay(w));return {...day(run(at(m[0]),at(m.at(-1)))),range:true};});
 blank(new RegExp('\\b(next\\s+|this\\s+|last\\s+)?('+EN_DAY+')\\b','gi'),g=>{const own=all.filter(d=>dow(d)===enDay(g[2]));if(/next/i.test(g[1]||''))return day([dayAdd(monday(h.ymd(c.now)),7+(enDay(g[2])+6)%7)]);return day(own.length&&!/this|last/i.test(g[1]||'')&&!(/next/i.test(g[1]||'')&&from<=h.ymd(c.now))?own:[h.dayIn(g[0],c.now,'future')]);});
 blank(/明後日|あさって|明日|あした|今日|きょう|\b(?:day after tomorrow|tomorrow|today)\b/gi,g=>day([h.dayIn(g[0],c.now,'future')]));
 // Times: 10時から15時, 10:00–15:00, 10-15, 9am to 3pm; one end only (10時から, 15時まで).
 blank(new RegExp(TIME+'\\s*(?:から|〜|~|–|-|to|until)\\s*'+TIME+'(?!\\s*[日月/])','gi'),g=>{const b=clockOf(g,6,'',36),bp=/^p/i.test(g[10]||'')&&!g[5]&&+g[2]<=+g[7]&&+g[2]<12?'':'' ,a=clockOf(g,1,bp);if(!a||!b)return null;return {k:'act',act:'time',from:a,to:b};});
 const unit=g=>g[3]||/時/.test(g[0])||g[5];
 blank(new RegExp('(?:\\bfrom\\s+)?'+TIME+'\\s*(?:から|以降|〜|~|出勤|スタート|onwards?|or later)','gi'),g=>unit(g)&&clockOf(g,1)?{k:'act',act:'time',from:clockOf(g,1),to:''}:null);
 blank(new RegExp('(?:(?:\\buntil|\\bby|\\btill)\\s+)?'+TIME+'\\s*(?:まで|に(?:は)?\\s*(?:帰|上が|あが|終わ|退勤)[^、。\\s]*|上がり|あがり|退勤|終わり)?','gi'),g=>unit(g)&&/まで|帰|上が|あが|退勤|終わ|until|by|till/i.test(g[0])&&clockOf(g,1,'',36)?{k:'act',act:'time',from:'',to:clockOf(g,1,'',36)}:null);
 // The words: 出られる日は… (only those days), 休みはなし, 休み, 出勤, ほかは.
 blank(ONLY,()=>({k:'act',act:'only',head:true}));
 blank(PART,g=>({k:'part',from:EARLY.test(g[0])}));
 blank(NO_OFF,()=>({k:'act',act:'on'}));
 blank(REST,()=>({k:'day',rest:true,wide:true,days:[]}));
 {const src=t;blank(OFFS,g=>({k:'act',act:'off',w:g[0]}));for(const x of toks)if(x.w)x.head=/^\s*(?:の)?(?:日|希望(?:日)?)?\s*(?:は|：|:|が|→)/.test(src.slice(x.end));}
 blank(USUAL,()=>({k:'act',act:'usual'}));
 blank(ONS,()=>({k:'act',act:'on'}));
 toks.sort((a,b)=>a.i-b.i);
 const ops=[];let pend=[],carry=null,head=null,fresh=true,part=null,timed=null;
 // Which end of the hours a part of the day leaves open: 午後は休み → the end; 午後から出られます → the start; 夕方まで → the end.
 const open=(p,on)=>{if(on&&p.from&&p.edge==='から'&&!p.both)return {act:'on',from:'',to:''};const to=p.edge==='まで'?on:p.edge==='から'?!on:p.from===on;return {act:'part',from:p.both||!to?'x':'',to:p.both||to?'x':''};};
 const put=(list,x)=>{const made=[];for(const p of list){const v=p.part&&/^(on|off)$/.test(x.act)?open(p.part,x.act==='on'):x;const o={days:p.days,rest:p.rest,wide:p.wide,sc:p.sc,act:v.act,from:v.from||'',to:v.to||''};ops.push(o);made.push(o);}return made;};
 for(const x of toks){
  if(x.k==='day'){
   const tail=src.slice(x.end,x.end+14).replace(/^\s*[（(].[)）]/,'');
   // 18日までに出します・14日からのシフト: when to hand in, or which shifts; not a day to change.
   if(/^\s*(までに|(から|〜|以降)\s*の|の\s*週)/.test(tail))continue;
   // 他の日は全部: the same days said twice.
   if(x.every&&fresh&&pend.at(-1)?.rest)continue;
   timed=null;
   // 木曜の午後と金曜は休み: the part stays with its day until the word comes; 水曜は午前だけ、… is complete.
   if(part){if(pend.length&&fresh){if(part.with)pend.at(-1).part=part;else{put(pend,open(part,true));fresh=false;}}part=null;}
   // 木曜から・木曜以降・18日まで: to the end, or from the start, of the period.
   const many=/^\s*から\s*([1-9])\s*(?:日|連休)/.exec(tail);if(many&&x.days.length)x.days=datesIn(x.days[0],dayAdd(x.days[0],many[1]-1)).filter(d=>d<=to);
   const end=many||x.range&&/^\s*まで/.test(tail)?0:/^\s*(から|以降|〜|~)(?!\s*\d)/.test(tail)?1:/^\s*まで/.test(tail)?-1:0;
   if(end&&x.days.length){const at=end>0?x.days.at(-1):x.days[0];x.days=[...new Set([...x.days,...x.sc.filter(d=>end>0?d>at:d<at)])].sort();x.open=x.wide=true;}
   if(/^\s*以外/.test(tail)){
    // 水曜と木曜以外: every day named just before it.
    while(fresh&&pend.length&&/^\s*(?:[（(].[)）])?\s*(と|・|、|,|や)?\s*$/.test(src.slice(pend.at(-1).end,x.i))){const p=pend.pop();x.days=[...p.days,...x.days];x.i=p.i;}
    x.days=x.sc.filter(d=>!x.days.includes(d));x.wide=true;x.but='only';}
   if(/^\s*(しか|だけ)/.test(tail))x.but=/しか/.test(tail)?'no':'only';
   if(!fresh)pend=[];fresh=true;pend.push(x);if(head)put([x],head);continue;}
  if(x.k==='part'){if(timed)continue;const after=src.slice(x.end);x.edge=(/^\s*(まで|から)/.exec(after)||[])[1]||'';x.with=/^\s*(と|や|・)/.test(after);if(part)x.both=true;part=x;continue;}
  // 15時から休みたい・10時まで無理: the rest of the day is worked. (Both ends said: which hours are left is asked.)
  if(x.act==='off'&&!x.head&&timed){
   // 18時から予定があるので休みます: the time is of the reason, the day is off.
   const why=src.slice(timed.end,x.i);
   if(/休/.test(x.w)&&/ので|から|ため|なので|て/.test(why)&&why.replace(/[はがもにをのでから、,\s]/g,'').length>1){for(const o of timed.ops)Object.assign(o,{act:'off',from:'',to:''});timed=null;continue;}
   for(const o of timed.ops)Object.assign(o,o.from&&o.to?{act:'part',from:'x',to:'x'}:{from:o.to,to:o.from});timed=null;continue;}
  // 水曜の午後は休みたい・午前だけ出られます: one end of that day's hours is open.
  if(part){const p=part;part=null;
   // 朝から病院なので休みたい: why, not which part.
   const why=src.slice(p.end,x.i),reason=x.act==='off'&&!/^\s*(は|も|だけ|のみ)/.test(why)&&why.replace(/から|まで|[はがもにをので、,\s]|だけ|のみ/g,'').length>1;
   if(!reason&&(x.act==='off'||x.act==='on'))Object.assign(x,open(p,x.act==='on'));}
  if(head&&pend.length&&x.act!=='only')head=null;
  if(!pend.length){if(x.head)head=x;else carry=x.act==='time'||!carry?x:carry;continue;}
  // 金曜しか出られない・金曜だけ出られる: the other days are off.
  const but=pend.filter(p=>p.but||p.open&&x.act==='on'&&(p.but='only'));
  if(but.length&&(x.act==='off'&&but.some(p=>p.but==='no')||x.act==='on'&&but.some(p=>p.but==='only'))){const keep=pend.flatMap(p=>p.days);ops.unshift({days:but[0].sc.filter(d=>!keep.includes(d)),act:'off',from:'',to:'',wide:true});ops.push({days:keep,act:'on',from:'',to:'',wide:but.some(p=>p.wide)});}
  else if(x.act==='only')head=x;
  else{const made=put(pend,x);timed=x.act==='time'?{ops:made,end:x.end}:null;}
  fresh=false;}
 if(carry&&fresh&&pend.length&&!head){put(pend,carry);carry=null;fresh=false;}
 if(part&&pend.length&&fresh){put(pend,open(part,true));fresh=false;}
 // 水曜か木曜のどちらか: not said which; asked.
 if(/どちらか|どっちか|いずれか|\beither\b/i.test(src)){const l=[...new Set(toks.filter(x=>x.k==='day'&&!x.wide).flatMap(x=>x.days))];if(l.length>1)return {acted:false,ops:[],loose:null,days:l,out,n:toks.length};}
 const only=ops.filter(o=>o.act==='only');
 if(only.length){const keep=only.flatMap(o=>o.days);ops.unshift({days:(only[0].sc||all).filter(d=>!keep.includes(d)),act:'off',from:'',to:''});for(const o of only)o.act='on';}
 const named=ops.filter(o=>!o.rest).flatMap(o=>o.days);for(const o of ops)if(o.rest)o.days=(o.sc||all).filter(d=>!named.includes(d));
 // 水曜は休み、全部…: a day named by itself keeps what was said of it.
 const alone=ops.filter(o=>!o.wide).flatMap(o=>o.days);for(const o of ops)if(o.wide)o.days=o.days.filter(d=>!alone.includes(d));
 return {acted:ops.length>0,ops:ops.filter(o=>o.days.length),loose:carry||head&&!pend.length&&head||null,days:fresh&&!head?pend.filter(p=>!p.rest).flatMap(p=>p.days):[],out,n:toks.length};
}
// The wishes put on the days of the form. Notes: what the person should know (a day off already, a day that is not in the period).
function withWishes(f,days,r){
 const out={...days},notes=[],stay=[],late=[],row=d=>f.days.find(x=>x.day===d),done=new Set();
 for(const o of r.ops)for(const d of o.days){const x=row(d);if(!x)continue;
  if(x.shut){if(o.act!=='on'||o.days.length<5)done.add('shut|'+d);continue;}
  if(o.act==='off'){out[d]=null;continue;}
  if(o.act==='usual'){out[d]=pick(x.def);continue;}
  // A part of the day: the hours stay, with the end that was not said left to be asked. (from/to 'x' = this end.)
  if(o.act==='part'){const v=out[d]||pick(x.def);if(!v&&!o.on)continue;out[d]={from:o.from?'':v?.from||'',to:o.to?'':v?.to||''};continue;}
  // 全部出ます・水曜以外出られます: a day off of the 初期設定 stays off.
  if(o.act==='on'&&o.wide&&!out[d]&&!x.def){stay.push(d);continue;}
  const base=out[d]||pick(x.def)||{from:'',to:''};
  if(o.act==='on'){out[d]=out[d]||base;continue;}
  // もともと休みの日は、「平日は10時から」のようなまとめての時刻では出勤にしない.
  if(!out[d]&&o.days.length>2&&!(o.from&&o.to&&o.days.length<f.days.length&&!o.rest))continue;
  let a=o.from||wall(base.from||''),b=o.to||wall(base.to||'');
  // A night shift (22:00–翌7:00) asked to begin after midnight: 0:00 of that day is the night before. The start is asked.
  if(o.from&&!o.to&&base.to>'24:00'&&a<'12:00'&&a<b){late.push(d);out[d]={from:'',to:b?plus24(b):''};continue;}
  if(o.from&&!o.to&&b&&b<=a)b='';if(o.to&&!o.from&&a&&b<=a)a='';
  out[d]={from:a,to:a&&b&&b<=a?plus24(b):b};}
 if(late.length)notes.push(late.map(dayShort).join('・')+'は夜勤なので、0時を過ぎてからの開始は、ここでは入れられません。勤怠管理で直してください。');
 const shut=[...done].map(k=>k.slice(5));
 for(const w of [...new Set(shut.map(d=>row(d).shut))])notes.push(shut.filter(d=>row(d).shut===w).map(dayShort).join('・')+'は'+w+'なので、出す必要はありません。');
 const off=r.ops.filter(o=>o.act==='off').flatMap(o=>o.days).filter((d,i,l)=>l.indexOf(d)===i&&l.length<4&&row(d)&&!row(d).shut&&!row(d).def&&out[d]===null);
 if(off.length)notes.push(off.map(dayShort).join('・')+'は、もともと休みの日です。');
 if(stay.length&&stay.length<5)notes.push(stay.map(dayShort).join('・')+'は、初期設定が休みなので、休みのままです。出る時は、日と時刻を書いてください。');
 const left=r.days.filter(d=>row(d)&&!row(d).shut);if(left.length&&r.acted)notes.push(left.map(dayShort).join('・')+'は、どうするか読み取れませんでした。「休み」か時刻を書いてください。');
 if(r.out.length)notes.push(r.out.map(dayShort).join('・')+'は、今受け付けている期間（'+dayShort(f.from)+'〜'+dayShort(f.to)+'）に入っていません。');
 return {days:out,notes};
}

// ---- handing in (ACTS.shift) ---------------------------------------------------------------------
const DO=/出し|出す|だし|だす|提出|入力|入れ(て|たい|と)|作って|作り|直し|直す|変え|変更|にして|\b(submit|hand(ing)?\s*in|put\s+in|send|enter|change|update)\b/i;
const WISH=/連休(に?したい|を(取|と)りたい|希望)|休みたい|休みます|休ませ|休み(希望|で|に|お願い)|休む|出(ら)?れな|出(ら)?れませ|入(ら)?れな|入(ら)?れませ|働けな|働けませ|無理|むり|ムリ|だめ|ダメ|×|(?<![ァ-ヺー%％割])オフ(?![ァ-ヺー])|休み\s*[。.!！]*$|\boff\b|can(no|')?t\s+(work|come)|unavailable|not\s+available/i;
const NOT_YET=/未提出|(出し|だし|提出し?)て?(い)?(ない|ません|なかった|ねえ)|まだの(人|スタッフ)|出してない|has(n'?t| not)|have(n'?t| not)|who'?s missing|not (yet )?(submitted|handed)/i;
const OTHER_THINGS=/オフィス|用品|修理|掃除|整理|清掃|ガソリン|レシート|領収|ドル|円|[$¥%％]|割引|セール|クーポン|工事|配達|納品|買(っ|い)|会社|事業所|お店|定休|祝日|案内|お知らせ|メール|経費|広告|車|トラック|免許|資格|募集|求人|現場|片付け|倉庫|見積|請求|(に|へ)[^、。]*(返して|返信|返事)/;
// 〜してとPriyaに: a job for someone, not that person's day off.
const JOB_FOR=/て(って|と)\s*[^、。\s]{1,16}(に|へ)/;
const TEAM=/みんな|皆(さん)?の|全員|全スタッフ|\b(everyone|everybody|all staff)\b/i;
const wantsSubmit=(t,forced)=>{
 if(HOWTO.test(t)||NOT_THIS.test(t)||TO_OTHERS.test(t)||LEAVE.test(t)||NOT_YET.test(t)||JOB_FOR.test(t)||/(提出|出)(した|済み?の?)(人|スタッフ)/.test(t))return '';
 if(forced)return 'shift';
 if(SHIFT.test(t)&&DO.test(t)&&!/(見|知り|確認し)たい|教えて|見せて|出した[?？かっ]|誰|だれ|\b(who|show)\b/i.test(t))return 'shift';
 if(SHIFT.test(t)&&(WISH.test(t)||/休み\s*[、,]|(出|入)(ら)?れ(ます|る)\s*[。.!！]*$/.test(t))&&!QUESTION.test(t))return 'shift';
 return WISH.test(t)&&!QUESTION.test(t)&&!OTHER_THINGS.test(t)&&t.length<=60?'wish':'';
};
// The period as it was when the draft was made: a change made meanwhile on the screen is not written over (stop).
const stamp=f=>JSON.stringify([f.handed,f.note,f.days.map(x=>[x.day,x.shut,x.def,x.value])]);
export const formKey=(who,from)=>who+'|'+from;
const OFF_SAY={solo:'1人の事業所には、シフトの提出はありません。シフトは勤怠管理の表で決めます。',no:'この事業所では、シフトの提出を使っていません。休みたい日は、勤怠管理の「休暇を申請」から申請してください。',
 none:'今は、受け付けている期間がありません。'};
export const shiftAct={
 title:'シフトを提出',commit:'提出',open:'/tech-team/',example:'19日は休み、水曜は10時から15時',
 denied:'ほかの人のシフトを出すことは、今の権限ではできません（自分のシフトは出せます）。',
 find:(c,id)=>{const f=c.shiftBook?.form?.(String(id).split('|')[0]);return f?{id:formKey(f.who,f.from),...f}:null;},
 // For oneself only: 管理者 putting one in for someone starts from the table.
 guide:(c,d,me)=>d&&d.who===me?guideOf(c,'/tech-team/',/「シフトを提出」で、次の期間/):null,
 read(c,text,me,h,forced=false){
  const b=c.shiftBook,t=h.plain(text),kind=b?wantsSubmit(t,forced):'';if(!kind)return null;
  const w=whoIn(c,t,h),o=b.open;
  // Words for a day off with no シフト in them are taken only with a day (来週の土曜むり), or the week (来週休みたい).
  // What is said of why (理由は17日に手術) is the note, not a day.
  const at=t.search(NOTE),said=at>0?t.slice(0,at):t;
  if(kind==='wish'&&w.unknown)return null;
  const probe=wishesIn(c,said,o?.from||h.ymd(c.now),o?.to||dayAdd(h.ymd(c.now),6),h),rel=/今週|来週|再来週|来月|next week|this week/i.test(t);
  if(kind==='wish'&&!(probe.ops.length||probe.out.length||rel&&probe.loose?.act==='off'))return null;
  // 〇〇さんのシフトを出して・みんなの…・昨日の…: to be shown (shiftIn), as 写真を出して is. One's own シフトを出して is handed in.
  if(/出して(ください|くれる|もらえる|ほしい)?[\s。.!！?？]*$/.test(t)&&!/提出/.test(t)&&!probe.ops.length&&(TEAM.test(t)||/昨日|おととい|一昨日|先週|先々週|先月|今週|今月|シフト表/.test(t)||probe.days.length||w.who.length&&w.who[0]!==me||w.unknown||probe.out.length))return null;
  if(TEAM.test(t))return null;
  // 変えたい with no day is about the screen, not this period.
  if(kind!=='wish'&&!probe.ops.length&&!probe.out.length&&!probe.days.length&&!probe.loose&&!/出し|出す|だし|だす|提出|入力|submit|hand|put in|send|enter/i.test(t))return null;
  if(!b.on)return {text:OFF_SAY[b.solo?'solo':'no']};
  if(w.unknown&&!w.who.length)return noOne(w.unknown);
  if(w.who.length>1)return b.admin?whichOne(w,h.plain(text)):{text:shiftAct.denied};
  const who=w.who[0]||me;
  if(!o)return {text:OFF_SAY.none};
  const when=weekSaid(c,t,h);
  if(when&&(when.to<o.from||when.from>o.to))return notTaken(b,when.from,when.to,o);
  if(who!==me&&!b.admin)return {draft:{id:formKey(who,o.from),who,from:o.from,to:o.to,days:{},note:''}};
  if(!b.submits(who))return {text:(who===me?'':who+'さんは、')+'シフトの提出が「提出しない」になっています。シフトは初期設定の形で決まります。'+(b.admin?'':'休みたい日は、「休暇を申請」から申請してください。')};
  // Every day said is outside the period taken: nothing to hand in for them.
  if(!probe.ops.length&&probe.out.length)return notTaken(b,probe.out[0],probe.out.at(-1),o);
  const f=b.form(who),base=Object.fromEntries(f.days.filter(x=>!x.shut).map(x=>[x.day,pick(x.value)])),{days,notes}=withWishes(f,base,probe);
  return {draft:{id:formKey(who,o.from),who,from:o.from,to:o.to,days,note:noteIn(t)||f.note||'',seen:stamp(f),...(ask(probe)?{ask:ask(probe)}:!probe.ops.length&&probe.days.length?{ask:{act:'day',days:probe.days}}:{})},notes};
 },
 change(c,d,text,h){
  const t=h.plain(text),f=shiftAct.find(c,d.id),none={draft:{...d},changed:[]};
  if(!f||QUESTION.test(t)||HOWTO.test(t)||TO_OTHERS.test(t)||/予約|経費|タスク/.test(t.split(NOTE)[0])||LEAVE.test(t.split(NOTE)[0]))return none;
  const wipe=NOTE_OFF.test(t),note=wipe?'':noteIn(t),said=note?t.slice(0,t.search(NOTE)):t.replace(NOTE_OFF,''),not=/(?:の(?:休み|日))?(?:じゃ|では)(?:なくて?|なく)[、,\s]*/.exec(said),r=wishesIn(c,not?said.slice(not.index+not[0].length):said,d.from,d.to,h);
  // 19日じゃなくて18日: the first day goes back to its 初期設定, and what was said of it goes to the other.
  if(not){const was=wishesIn(c,said.slice(0,not.index),d.from,d.to,h),days=[...was.days,...was.ops.flatMap(o=>o.days)];
   if(days.length){if(!r.ops.length&&r.days.length){const v=d.days[days[0]];r.ops=[v?{days:r.days,act:'time',from:v.from,to:wall(v.to||'')}:{days:r.days,act:'off'}];}
    if(r.ops.length)d={...d,days:{...d.days,...Object.fromEntries(f.days.filter(x=>!x.shut&&days.includes(x.day)).map(x=>[x.day,pick(x.def)]))}};}}
  // Someone else named: a new request, not a change of this one.
  const w=whoIn(c,t,h);if(w.who.length&&!w.who.includes(d.who))return none;
  // 「どの日を休みにしますか」 answered with the day alone.
  if(d.ask?.act==='day'&&!r.ops.length&&r.loose&&r.loose.act!=='only')r.ops=[{days:d.ask.days,act:r.loose.act,from:r.loose.from||'',to:r.loose.to||''}];
  if(d.ask&&d.ask.act!=='day'&&!r.ops.length&&r.days.length)r.ops=[{days:r.days,act:d.ask.act,from:d.ask.from||'',to:d.ask.to||''}];
  // 「15時まで」 to a question about the one time still missing.
  const open=Object.entries(d.days).filter(([,v])=>v&&(!v.from||!v.to)).map(([k])=>k);
  if(!r.ops.length&&r.loose?.act==='time'&&open.length===1)r.ops=[{days:open,act:'time',from:r.loose.from,to:r.loose.to}];
  if(/^(全部|すべて)?\s*(初期設定|いつも)(に戻|のまま|通り|どおり)/.test(t))r.ops=[{days:datesIn(d.from,d.to),act:'reset'}];
  if(!r.ops.length&&!note&&!wipe)return r.out.length&&r.acted?{...none,hint:r.out.map(dayShort).join('・')+'は、今受け付けている期間（'+dayShort(d.from)+'〜'+dayShort(d.to)+'）に入っていません。'}:none;
  let days,notes=[];
  if(r.ops[0]?.act==='reset')days=Object.fromEntries(f.days.filter(x=>!x.shut).map(x=>[x.day,pick(x.def)]));else ({days,notes}=withWishes(f,d.days,r));
  const {ask:_,...rest}=d,out={...rest,days,note:wipe?'':note||d.note},changed=Object.keys(days).filter(k=>!same(days[k],d.days[k])).map(dayShort);
  if(out.note!==d.note)changed.push('メモ');
  return {draft:out,changed,notes,...(changed.length?{}:{hint:(notes[0]||'その日は、もうその形になっています。')})};
 },
 rows:(f,d)=>f.days.map(x=>({day:x.day,shut:x.shut||'',before:pick(x.def),was:f.handed?pick(x.value):null,after:x.shut?null:d.days[x.day]??null})),
 docs:()=>[],
 values:(f,d)=>({who:d.who,from:d.from,days:d.days,note:d.note}),
 missing:(f,d)=>[...shiftProblems(d).map(([,m])=>m),...(d.ask?[d.ask.act==='off'?'休みたい日':d.ask.act==='day'?d.ask.days.map(dayShort).join('・')+'をどうするか（休みか、時刻）':'何日の時間か']:[]),...Object.entries(d.days).flatMap(([k,v])=>v&&(!v.from||!v.to)?[dayShort(k)+'の'+(!v.from&&!v.to?'開始と終了の時刻':v.from?'終了の時刻':'開始の時刻')]:[]),...overlaps(d.days).map(k=>dayShort(k)+'の夜勤と翌日が重ならない時刻')],
 say:(d,me)=>'今、私が'+(d.who===me?'':d.who+'さんの')+spanText(d.from,d.to)+'のシフトの下書きを作りますね。',
 // Why it cannot be handed in now (the period decided or changed since the draft), or ''.
 stop:(c,f,d)=>{const b=c.shiftBook;return !b?.on?OFF_SAY[b?.solo?'solo':'no']:!b.open||b.open.from!==d.from||b.open.to!==d.to?'この期間のシフトは、もう受け付けていません（確定したか、期間が変わりました）。':!b.submits(d.who)?'シフトの提出が「提出しない」になっています。':!f?'このスタッフは、今はシフトの対象にいません。':d.seen&&d.seen!==stamp(f)?'下書きを作った後に、このシフトが勤怠管理で変わりました。もう一度「シフトを出したい」と書くと、今の内容から作り直します。':'';},
 extra:(c,f,d,me)=>({late:!!c.shiftBook.open?.late&&d.who===me&&!f.handed,handed:!!f.handed,close:c.shiftBook.open?.close||'',proxy:d.who!==me,
  long:Object.entries(d.days).filter(([,v])=>v?.from&&v.to&&mins(v.to)-mins(v.from)>960).map(([k])=>dayShort(k))}),
};
// The screen's save rules for the days (submitDialog of rough-shift-view.js), for the checker and the save.
export function shiftProblems(v){
 const bad=[];
 for(const [d,x] of Object.entries(v.days||{}))if(x){
  if(!/^\d{2}:\d{2}$/.test(x.from||'')||!/^\d{2}:\d{2}$/.test(x.to||''))continue;
  if(x.to<=x.from||mins(x.to)-mins(x.from)>=1440)bad.push(['days',dayShort(d)+'の終了は、開始と違う時刻にしてください。']);}
 return bad;
}
export const overlaps=days=>Object.keys(days).filter(d=>{const v=days[d],n=days[dayAdd(d,1)];return v?.to>'24:00'&&n?.from&&plus24(n.from)<v.to;});
const ask=r=>!r.ops.length&&!r.out.length&&r.loose&&r.loose.act!=='on'?{act:r.loose.act,from:r.loose.from||'',to:r.loose.to||''}:null;
const NOTE=/(?:メモ|備考|理由|note)\s*(?:は|に|：|:)\s*[「『]?/i;
const NOTE_OFF=/(メモ|備考)(は|を|も)?\s*(消|なし|無し|削除|いらない|要らない|外し|取っ|空に)[^、。]*/;
const noteIn=t=>{const m=NOTE.exec(t);return m?t.slice(m.index+m[0].length).replace(/[」』]?\s*(と(書いて|入れて|して)|です|でお願いします|にして)?(ください)?[。.\s]*$/,'').slice(0,200):'';};
const notTaken=(b,from,to,o)=>({text:spanText(from,to)+'は、今は提出を受け付けていません。'+(b.decided(from)?(b.admin?'この期間のシフトは確定しています。勤怠管理の表のその日を押すと、直せます。':'この期間のシフトは確定しています。休みたい時は、管理者に相談するか、「休暇を申請」から申請してください。'):'')+'今受け付けているのは、'+spanText(o.from,o.to)+'のシフトです（締め切り：'+o.close+'）。'});

// ---- which days are asked about ------------------------------------------------------------------
const WEEKS=[[/先々週/,-2,'先々週'],[/再来週|week after next/i,2,'再来週'],[/先週|last week/i,-1,'先週'],[/来週|らいしゅう|next week/i,1,'来週'],[/今週|こんしゅう|this week/i,0,'今週']];
function weekSaid(c,t,h){
 const today=h.ymd(c.now),w=WEEKS.find(([re])=>re.test(t));
 if(w){const a=dayAdd(monday(today),w[1]*7);return {from:a,to:dayAdd(a,6)};}
 const m=/先月|last month/i.test(t)?-1:/来月|next month/i.test(t)?1:/今月|this month/i.test(t)?0:null;
 if(m==null)return null;const d=noon(today);
 return {from:ymd(new Date(d.getFullYear(),d.getMonth()+m,1,12)),to:ymd(new Date(d.getFullYear(),d.getMonth()+m+1,0,12))};
}
function periodAsked(c,t,h){
 const b=c.shiftBook,today=h.ymd(c.now),w=weekSaid(c,t,h),wk=w&&w.to===dayAdd(w.from,6)?w.from:monday(today),near=wishesIn(c,t,wk,dayAdd(wk,6),h),days=[...near.ops.flatMap(o=>o.days),...near.days,...near.out].filter((d,i,l)=>l.indexOf(d)===i).sort();
 if(days.length){const from=days.length>1&&days.length<=31&&/から|〜|~|–|\bto\b/.test(t)?days[0]:monday(days[0]);return {from,to:from===days[0]&&days.length>1?days.at(-1):dayAdd(from,6),day:days.length===1?days[0]:''};}
 if(w)return {...w,day:''};
 if(/次の(期間|提出)|受け?付/.test(t)&&b.open)return {from:b.open.from,to:b.open.to,day:''};
 return null;
}

// ---- the answers: one person, everyone, who has not handed in --------------------------------------
const cellsOf=(b,who,dates)=>dates.map(d=>({day:d,...b.day(who,d)}));
const work=cells=>{const on=cells.filter(x=>x.shift);return {n:on.length,h:on.reduce((n,x)=>n+(mins(x.shift.to)-mins(x.shift.from))/60,0)};};
// 全体 for 管理者権限以上: a day short of its 目標人数 first, else the day with the fewest at work.
function teamTip(b,rows,dates){
 const ahead=dates.filter(d=>d>=b.today),short=ahead.flatMap(d=>b.short(d).map(x=>({d,...x}))).sort((x,y)=>(y.min-y.count)-(x.min-x.count));
 if(short.length){const x=short[0],days=new Set(short.map(y=>y.d)).size;return dayText(x.d)+'は、'+x.label+'が目標より'+(x.min-x.count)+'人少ないです。'+(days>1?'足りない日は、ほかに'+(days-1)+'日あります。':'');}
 if(b.goals&&ahead.length)return '目標人数に足りない日はありません。';
 const n=dates.map(d=>[d,rows.filter(r=>r.cells.find(x=>x.day===d)?.shift).length]).filter(([d])=>rows.some(r=>r.cells.find(x=>x.day===d)?.kind!=='closed')).sort((x,y)=>x[1]-y[1])[0];
 return n?'出勤が一番少ないのは、'+dayText(n[0])+'の'+n[1]+'人です。':'';
}
function ownTip(b,who,me,cells,from,to){
 const you=who===me,asked=cells.find(x=>x.ask),o=b.open,inOpen=o&&o.from<=from&&to<=o.to&&b.on&&b.submits(who),st=inOpen?b.state(who):'';
 if(asked)return dayText(asked.day)+'は、休暇の申請の返事を待っています。'+(b.admin&&!you?'「要対応」で返事ができます。':'');
 if(st==='wait'||st==='over')return (you?'':who+'さんは、')+'この期間のシフトをまだ提出していません（締め切り：'+o.close+'）。今出ているのは、初期設定の形です。';
 if(st)return '提出した形です。まだ確定していません。';
 const odd=cells.find(x=>x.mark);if(odd)return dayText(odd.day)+'に、「'+odd.mark+'」が付いています。';
 const yet=b.on?cells.find(x=>x.day>=b.today&&!b.decided(x.day)):null;
 if(yet&&yet.day>from)return dayText(yet.day)+'からは、まだ確定していません。';
 if(b.on&&from>b.today&&!b.decided(from))return 'まだ確定していないシフトです。';
 return to<b.today?'過ぎた期間のシフトです。':b.on&&b.decided(from)?'確定したシフトです。':'今決まっているシフトです。';
}
// One answer from what was asked ({what, who, from, to, day}): the checker makes it again and compares (shiftBad).
export function shiftAnswer(c,q,me){
 const b=c.shiftBook,dates=datesIn(q.from,q.to),out={ok:true,job:'shift',what:q.what,who:q.who||'',from:q.from,to:q.to,day:q.day||'',open:'/tech-team/'};
 const team=ds=>b.names.map(n=>({who:n,cells:cellsOf(b,n,ds)}));
 if(q.what==='missing'){
  const rows=team(dates);
  return {...out,close:b.open.close,late:b.open.late,asked:b.asked.length,list:b.missing.map(n=>({who:n,state:b.state(n),...work(cellsOf(b,n,dates))})),
   whole:{kind:'team',dates,rows:rows.map(r=>({...r,state:b.asked.includes(r.who)?b.state(r.who):'none'}))},
   tip:b.missing.length?'未提出のまま確定すると、その人のシフトは初期設定の形になります。':'全員が提出済みです。次は、勤怠管理の「シフトを確定」です。',wholeTip:teamTip(b,rows,dates)};}
 if(q.what==='team'){const rows=team(dates);return {...out,whole:{kind:'team',dates,rows},wholeTip:teamTip(b,rows,dates)};}
 const cells=cellsOf(b,q.who,dates),sum=work(cells);
 out.cells=cells;out.sum=sum;out.tip=ownTip(b,q.who,me,cells,q.from,q.to);
 // 担当スタッフ see only their own shifts, so the whole is their own four weeks.
 if(b.admin&&b.names.length>1){const rows=team(dates);out.whole={kind:'team',dates,rows};out.wholeTip=teamTip(b,rows,dates);}
 else{const first=monday(q.from),weeks=[0,1,2,3].map(k=>dayAdd(first,k*7)),rows=weeks.map(w=>({week:w,cells:cellsOf(b,q.who,datesIn(w,dayAdd(w,6)))})),all=work(rows.flatMap(r=>r.cells));
  out.whole={kind:'weeks',rows};out.wholeTip='この4週間で、出勤'+all.n+'日・'+hoursText(all.h)+'です。';}
 return out;
}
const say=(x)=>({ok:true,job:'shift',what:'text',open:'/tech-team/',...x});
const ASKED=/教えて|おしえて|見せて|みせて|見たい|知りたい|確認|どう|いつ|何時|何日|[?？]|出して|は\s*$|\b(show|what|when|see|tell|which|check)\b/i;
export function shiftIn(c,text,me,h,forced=''){
 const b=c.shiftBook,t=h.plain(text);
 if(!b||HOWTO.test(t)||NOT_THIS.test(t)&&!forced||TO_OTHERS.test(t)||/代わり|設定|グラフ|変えたい|直したい/.test(t)&&!forced)return null;
 const about=SHIFT.test(t),handed=/提出|(出し|だし)(た|て)/.test(t),not=NOT_YET.test(t),w=whoIn(c,t,h);
 if(!about&&!forced&&!/提出/.test(t))return null;
 const list=forced==='missing'||forced!=='see'&&(not||/(提出|出)(した|済み?の?)(人|スタッフ|の(は|って))|提出(の)?(状況|済み)/.test(t))&&!/領収書|書類|経費|見積/.test(t)&&!/一覧(で|を)?見たい/.test(t)&&(ASKED.test(t)||/誰|だれ|人|一覧|リスト|未提出|\bwho\b|list/i.test(t));
 const mine=w.self&&!w.who.length,one=w.who.length||mine;
 // 〇〇さんは出した？: that person's state, with their days.
 if(list||handed&&one&&/(出した|だした|提出した|出してる|出してある|提出済み)/.test(t)&&QUESTION.test(t)){
  if(!b.on)return say({text:b.solo?'1人の事業所には、シフトの提出はありません。':'この事業所では、シフトの提出を使っていません。'});
  if(!b.open)return say({text:OFF_SAY.none});
  if(one){if(w.who.length>1)return b.admin?say(whichOne(w,t)):denied();const who=w.who[0]||me;return who!==me&&!b.admin?denied():shiftAnswer(c,{what:'person',who,from:b.open.from,to:b.open.to},me);}
  if(w.unknown)return say(noOne(w.unknown));
  return b.admin?shiftAnswer(c,{what:'missing',from:b.open.from,to:b.open.to},me):{ok:false,job:'shift',denied:true,reason:'未提出のスタッフの一覧は、管理者権限以上の人だけが見られます。自分のシフトは「私のシフトを教えて」で出せます。'};}
 if(!about&&!forced)return null;
 const p=periodAsked(c,t,h),bare=t.replace(SHIFT,'').length<=16;
 if(TEAM.test(t)&&!b.admin)return denied();
 const team=TEAM.test(t)&&ASKED.test(t),out=/出して/.test(t);
 if(!forced&&!ASKED.test(t)&&!(bare&&(w.who.length||mine||w.unknown||p&&!p.day)))return null;
 // シフト alone, and a day with no name (明日のシフト), stay the questions they were (rough-ai-core.js shortAnswer).
 if(!w.who.length&&!w.unknown&&!mine&&!team&&(out?!p&&!/シフト表/.test(t)||p?.day&&!weekSaid(c,t,h):!p||p.day))return null;
 if(w.unknown&&!w.who.length)return say(noOne(w.unknown));
 if(w.who.length>1)return b.admin?say(whichOne(w,t)):denied();
 const today=h.ymd(c.now),q=p||{from:monday(today),to:dayAdd(monday(today),6),day:''},who=w.who[0]||(b.admin&&!mine&&b.names.length>1?'':me);
 if(who&&who!==me&&!b.admin)return denied();
 return shiftAnswer(c,{what:who?'person':'team',who,from:q.from,to:q.to,day:q.day},me);
}
const denied=()=>({ok:false,job:'shift',denied:true,reason:'ほかの人のシフトは、今の権限では見られません。自分のシフトは「私のシフトを教えて」で出せます。'});
// The checker's part (rough-ai-check.js): the permission, and every figure made again from the screens' functions.
export function shiftBad(a,c,me){
 const b=c.shiftBook;if(a.what==='text')return {};
 if(!b)return {denied:'シフトは、今は見られません。'};
 if((a.what!=='person'||a.who!==me)&&!b.admin)return {denied:denied().reason};
 if(a.what==='person'&&!(c.staff||[]).includes(a.who))return {denied:'「'+a.who+'」さんは、スタッフにいません。'};
 const {what,who,from,to,day}=a,again=shiftAnswer(c,{what,who,from,to,day},me);
 return JSON.stringify(again)===JSON.stringify(a)?{}:{denied:'シフトの内容が、勤怠管理の画面と合いません。勤怠管理で確かめてください。'};
}
// After it was handed in: the same words change it again, from what was handed in. null when they do not name a day.
export function shiftAgain(c,d,text,h){
 const f=shiftAct.find(c,d.id);if(!f||c.shiftBook.open?.from!==d.from||text.length>60)return null;
 const r=shiftAct.change(c,{id:d.id,who:d.who,from:d.from,to:d.to,days:Object.fromEntries(f.days.filter(x=>!x.shut).map(x=>[x.day,pick(x.value)])),note:f.note||'',seen:stamp(f)},text,h);
 return r.changed.length?r:null;
}
// Words that may be about shifts though code read nothing (rough-ai-core.js then asks the model which kind).
// (Someone put in for a day and hours — Kevinを月曜9時から15時で入れて — has none of those words.)
const PUT_IN=/時.*(から|〜|~|-).*時.*(入れ|出勤|入って)/;
export const maybeShift=t=>(PUT_IN.test(t)||SHIFT.test(t)||/提出|休み(たい|ます)|休む|休ませ|出(ら)?れな|\boff\b/i.test(t))&&!HOWTO.test(t)&&!NOT_THIS.test(t)&&!TO_OTHERS.test(t)&&!LEAVE.test(t)&&!OTHER_THINGS.test(t);

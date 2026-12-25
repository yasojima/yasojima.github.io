// 予約日時をスキマくんAIの中で決める (2026-12-23 本人「AI から選択肢を上げて質問に答えたりタップするだけで確定する動線」):
// the wished times → the quote's amount → what will change → saved, with the evidence and the link. Only code moves it, for a
// press and for what is typed (「14日で」「第2希望」「はい」): the AI is not asked. What may be decided, the words, the save and
// the undo are 予約一覧's own (rough-bookings-view.js); nothing is written before the yes.
import {BELL} from './rough-bell-kinds.js';
import {el,button,icon} from './elements.js';
import {dateChoices,settleDate,dateNow,canUndoDate,undoDate,settleOffer,bookingHref,money,sampleBookings} from './rough-bookings-view.js';
import {factsAt,notesAt,freeTimes,stillFree,noneText,later,rangeIn,ROLES} from './rough-free-times.js';
import {opensBookings} from './rough-chores.js';
import {soloStaff} from './rough-staff.js';
import {bookingNext} from './rough-ai-next.js';
import {YES,UNDO} from './rough-ai-acts.js';

// One turn's place in the flow, kept with the talk: {no, step, at, stamp, rows, what, say, closed}.
// step: pick (or find: the times the business can go to, rough-free-times.js; offer: proposed, not fixed) → quote → check → done; undo (asks first when an assignment goes back too); now (only the booking as it is).
const pickStep=(no,what,say='')=>{const c=dateChoices(no);return c?{no,step:'pick',stamp:c.stamp,rows:c.slots.map(x=>({...x,facts:factsAt(no,x.at)})),what,say,offers:!!c.offer}:{no,step:'now',say:say||GONE};};
const GONE='この予約は、先に日時が決まったか、内容が変わっています。保存はしていません。今の内容はこちらです。';
const CHANGED='見ている間に、予約の内容が変わりました。保存はしていません。もう一度、日時を選んでください。';
const askPick=n=>n===1?'お客様のご希望は次の日時です。こちらをお選びになりますか？':'お客様のご希望は次の'+n+'つです。以下の候補からお選びになりますか？';
const findStep=(no,range,lead='')=>{const c=dateChoices(no),f=c?.offer&&freeTimes(no,range);if(!f)return pickStep(no,'');
 return {no,step:'find',offer:true,stamp:c.stamp,rows:f.rows,found:{from:f.from,to:f.to,range:f.range},say:lead+(f.rows.length?'事業所の予定から、行ける日時を'+(f.rows.length>1?f.rows.length+'つ':'')+'お探ししました。こちら'+(f.rows.length>1?'の中から':'を')+'お選びになりますか？':noneText(f))};};
// Under an answer that shows bookings: the flow begins when what stops the most urgent one is its date.
export const startDate=(list,role)=>{const n=list.length?bookingNext(list,role):null;return n?.decide?pickStep(n.decide,n.what):null;};

export function moveDate(d,act,role,paint,at=''){
 const no=d.no,b=sampleBookings().find(x=>x.no===no);
 if(!opensBookings(role)||!b)return {no,step:'now',say:'日時は、予約一覧を開ける人だけが確定できます。'};
 if(act==='stop')return {no,step:'stop',say:'承知しました。日時は確定していません。'};
 if(act==='find')return findStep(no,at||{});
 if(act==='later')return findStep(no,later(d.found));
 if(act==='pick'||act==='price'||act==='save'){
  const c=dateChoices(no);if(!c||c.stamp!==d.stamp)return c?pickStep(no,'',CHANGED):pickStep(no,'');
  at=at||d.at;const offer=d.offer;
  if(offer){if(!c.offer)return pickStep(no,'',CHANGED);if(!stillFree(no,at))return findStep(no,d.found?.range||{},'その日時は、行けなくなりました。保存はしていません。');}
  else if(!c.slots.some(x=>x.at===at))return pickStep(no,'','その日時は、もう過ぎています。');
  const priced=act==='price'||d.priced,rows=offer?d.rows:c.slots,next={no,at,stamp:c.stamp,rows,priced,offer,found:d.found},mail=offer?{mail:c.offer.off?'':c.offer.mail,noMail:c.offer.off?'このお客様には、このメールを送らない設定です':''}:{mail:c.mail,noMail:c.noMail};
  if(c.quote?.need&&!priced)return {...next,step:'quote',service:c.service,sum:c.quote.sum};
  if(act!=='save')return {...next,step:'check',name:c.name,quote:c.quote?money(c.quote.sum)+'（PDF）':'',...mail,then:offer?c.offer.then:c.then,waits:offer||c.pay||!c.then.startsWith('このまま')};
  const r=(offer?settleOffer:settleDate)(no,at,d.stamp,paint);if(!r)return pickStep(no,'',CHANGED);
  return {no,at,step:'done',offer,until:r.until,then:d.waits?d.then:'',next:afterDate(no,role)};
 }
 if(act==='undo'||act==='undoAll'){
  const can=canUndoDate(no,d.until);
  if(!can)return {no,step:'now',say:'この後に別の操作があったか、お客様へのメールを送った後のため、ここでは取り消せません。予約一覧の「日時を取り消す」からお願いします。'};
  if(can.staff&&act==='undo')return {no,step:'undo',until:d.until,say:'取り消すと、その後に決めた割り当ても元に戻ります。取り消してもよろしいですか？'};
  undoDate(no,d.until,paint);return pickStep(no,'','取り消しが完了しました。日時未確定に戻っています。'+(d.until?'お客様にメールは送りません。':'')+'別の日時をお選びになりますか？');
 }
 return null;
}
// After it is decided: 担当 next, or whatever 予約一覧 says still stops it (rough-ai-next.js).
function afterDate(no,role){
 const n=bookingNext([sampleBookings().find(b=>b.no===no)],role);
 if(!n||!n.kind)return {text:'ほかに確認したい予約はございますか？'};
 return n.kind===BELL.assign?n.href?{text:'次は、割り当てが未確定です。続けて割り当てますか？',label:n.label,href:n.href}
  :{text:'担当の割り当ては、管理者権限以上のスタッフが行います。ほかに確認したい予約はございますか？'}:{text:n.text,label:n.label,href:n.href};
}

// ---- what is typed ----
const FILL=/(それ|これ|じゃあ|では|でしたら|なら|ので|の方|のほう|の日時|日時|時間|予約|希望日|に決めて|に決めます|に決定|決めて|確定して|確定|にして|にします|にする|でお願いします|お願いします|お願い|おねがい|でいいです|でいい|がいいです|がいい|いいです|です|ます|ください|下さい|で|に|を|が|は|の|日|please|let'?s go with|go with|the|one|on|at|for|choice|option|book|confirm|set|it|to)/g;
const KANJI={一:1,二:2,三:3,四:4,五:5},DAYS='日月火水木金土',EN=['sun','mon','tue','wed','thu','fri','sat'];
// The wished time a whole message names, by its order, date, weekday or time: [rows], or null when it says anything else too.
export function pickIn(rows,said){
 let t=said.normalize('NFKC').toLowerCase().replace(/[。.!！、,\s　]+$/,''),left=rows,hit=false;
 const take=(re,ok)=>{t=t.replace(re,(...m)=>{const test=ok(m);if(!test)return m[0];hit=true;left=left.filter(test);return ' ';});};
 const d=x=>new Date(x.at),num=v=>KANJI[v]||Number(v);
 if(/^\d{1,2}$/.test(t)){const n=Number(t),by=rows.filter(x=>x.order===n);return by.length?by:rows.filter(x=>d(x).getDate()===n);}
 take(/(ご?希望)に?(の日時に|の日に)?(一番|いちばん)?近い(日時|日|の)?|closest to (the )?wish/,()=>x=>x.role?/^wish/.test(x.role)&&!rows.some(y=>y.role==='wish'&&y!==x):false);
 take(/(一番|いちばん)?(近い|早い|はやい)(日時|日)|earliest|soonest/,()=>x=>x.at===[...rows].filter(y=>!y.gone).map(y=>y.at).sort()[0]);
 take(/(移動が)?(一番|いちばん)?(短い|近い)(所|ところ|の)?|shortest( drive)?/,()=>x=>x.near||x===[...rows].filter(y=>y.drive!=null).sort((p,q)=>p.drive-q.drive)[0]);
 take(/第?\s*([1-9一二三四五])\s*(希望|候補|番目|番|つ目|個目|st|nd|rd|th choice)/,m=>x=>x.order===num(m[1]));
 take(/最初|first/,()=>x=>x===rows[0]);take(/最後|last/,()=>x=>x===rows.at(-1));take(/second/,()=>x=>x.order===2);take(/third/,()=>x=>x.order===3);
 take(/(\d{1,2})月\s*(\d{1,2})日/,m=>x=>d(x).getMonth()+1===+m[1]&&d(x).getDate()===+m[2]);
 // 12/14, and 14/12 as the day comes first in English there.
 take(/(\d{1,2})\/(\d{1,2})/,m=>x=>[+m[1],+m[2]].join()===[d(x).getMonth()+1,d(x).getDate()].join()||[+m[2],+m[1]].join()===[d(x).getMonth()+1,d(x).getDate()].join());
 take(/(\d{1,2})\s*(日|th|st|nd|rd)|(\d{1,2})\s*(?=dec)/,m=>x=>d(x).getDate()===+(m[1]||m[3]));
 take(/\bdec(?:ember)?\s*(\d{1,2})?\b/,m=>x=>d(x).getMonth()===11&&(!m[1]||d(x).getDate()===+m[1]));
 take(/\(([日月火水木金土])\)|([日月火水木金土])曜日?/,m=>x=>d(x).getDay()===DAYS.indexOf(m[1]||m[2]));
 take(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/,m=>x=>d(x).getDay()===EN.indexOf(m[1]));
 take(/(午前|午後)?\s*(\d{1,2})(?:時(?:(半)|(\d{1,2})分)?|:(\d{2}))\s*(am|pm)?/,m=>{const pm=m[1]==='午後'||m[6]==='pm';return x=>{const h=d(x).getHours(),mi=d(x).getMinutes(),w=m[3]?30:+(m[4]||m[5]||0);return mi===w&&(h===+m[2]%24||pm&&h===+m[2]%12+12);};});
 take(/\b(\d{1,2})\s*(am|pm)\b/,m=>x=>d(x).getHours()===+m[1]%12+(m[2]==='pm'?12:0)&&!d(x).getMinutes());
 return hit&&!t.replace(FILL,'').replace(/[\s、,。.!！()]/g,'')?left:null;
}
const STOP=/^(やめる|やめて|やめます|やめておく|やめておきます|やめとく|キャンセル|中止|いいえ|いえ|いや|今はいい(です)?|今は決めない|まだ決めない|後で|あとで|結構です|no|cancel|stop|not now|later)(ください)?[\s。.!！]*$/i;
const PRICE=/^((この|その)(金額|値段)|金額は(この|その|今の)まま)(で|の)?(付けて|つけて|付ける|つける|いい|いいです|お願いします|大丈夫(です)?|ok)?(ください)?[\s。.!！]*$|^use this price[\s.!]*$/i;
const EDIT=/^金額(を|は)(直す|直して|直したい|変える|変えて|変えたい|変更(する|して|したい)?|違う|違います)(です|ください)?[\s。.!！]*$|^(edit|change)( the)? price[\s.!]*$/i;
const OTHER=/^(ほかの|他の|別の|違う)(日時|日|時間|候補)(を|で|に|が|は|って)?(探|さが|提案|見せ|出)?(す|して|したい|いい|する|お願い|てほしい|て|ありますか|ある|ないですか|ない)*(します|する|したい|して|です)?(ください)?[\s。.!！?？]*$|^(find|suggest) another time[\s.!]*$|^(any )?other times[\s?.!]*$/i;
// What a message means at this step: {act, at} moves on, {say} asks again, {open} opens the screen; null: not about this.
export function readDate(d,text){
 const t=text.trim();
 if(d.step==='done')return UNDO.test(t)?{act:'undo'}:YES.test(t)&&!/大丈夫/.test(t)&&d.next?.href?{open:d.next.href,say:'割り当ての画面を開きました。'}:null;
 if(d.step==='undo')return YES.test(t)||UNDO.test(t)?{act:'undoAll'}:STOP.test(t)?{keep:true,say:'承知しました。日時は確定したままです。'}:null;
 if(!['pick','find','quote','check'].includes(d.step))return null;
 if(STOP.test(t))return {act:'stop'};
 if(OTHER.test(t))return d.step==='find'?{act:'later'}:{act:'find'};
 if(!['pick','find'].includes(d.step)&&EDIT.test(t))return {open:bookingHref(d.no,'quote',d.at),say:'予約一覧の見積書を開きました。金額を直して「添付」を押すと、'+(d.offer?'日時の提案':'日時の確定')+'に進みます。'};
 if(d.step==='quote'&&(YES.test(t)||PRICE.test(t)))return {act:'price'};
 if(d.step==='check'&&YES.test(t))return {act:'save'};
 const found=pickIn(d.rows,t);
 if(found?.length===1)return {act:'pick',at:found[0].at};
 if(found?.length)return {again:true,say:'当てはまる日時が'+found.length+'つあります。どちらになさいますか？'};
 // Not among the times shown: looked for in the schedule (「来週の午前で」「水曜は？」「18日で」).
 const range=rangeIn(t,d.found);if(range)return {act:'find',at:range};
 if(found)return {again:true,say:'その日時は、候補にありません。次からお選びになるか、ほかの日時をお探しします。'};
 if(['pick','find'].includes(d.step)&&YES.test(t))return d.rows.length===1?{act:'pick',at:d.rows[0].at}:{again:true,say:'どの日時になさいますか？'};
 return null;
}
export const againDate=(d,say)=>d.offer&&d.found?{...d,step:'find',closed:undefined,say}:pickStep(d.no,'',say);

// ---- how each step looks ----
const line=(k,...v)=>[el('dt',{text:k}),el('dd',{},...v)];
const box=(ico,name,...body)=>el('div',{class:'rough-chat-ref rough-ai-ref'},el('div',{class:'rough-chat-reftop'},icon(ico),el('strong',{text:name})),...body);
// 予約一覧's own mark for the state.
const dotted=(color,text)=>el('span',{class:'rough-bk-dot is-'+color,text});
// The facts of a row, the weightier first; a new one is one more entry here.
const wishFacts=x=>{const f=x.facts;return ['第'+x.order+'希望',!f?'':f.solo?'':'行ける人 '+f.able+'人',f?.over?'予約の重なり '+f.over+'件':x.near?'移動が一番短い':f?.solo?(f.able?'予約の重なりなし':'行けない時間です'):''].filter(Boolean);};
const foundFacts=x=>[!x.way?(x.solo?'その日の1件目':'行く人の1件目'):x.solo?'前の現場（'+x.way.area+'）から約'+x.way.m+'分':x.way.who+'さんなら移動 約'+x.way.m+'分',x.solo?'':'行ける人 '+x.able+'人',x.lapsed?'車両の期限切れに注意':''].filter(Boolean);
// Who would come from where, as the row had no room for the place.
const wayLine=d=>{const w=d.offer&&d.rows.find(x=>x.at===d.at)?.way;return w?line('前の現場',...(soloStaff()?[]:[w.who+'さんなら',el('br')]),w.area+'から約'+w.m+'分'):null;};
const nowCard=(no,...acts)=>{const n=dateNow(no);if(!n)return '';
 return box('calendar-check','予約一覧の今の画面',el('div',{class:'rough-chat-refmain',text:n.name+' 様'}),
  el('dl',{class:'rough-ai-dl'},line('受付番号',n.no),line(n.offered?'提案した日時':'予約日時',el('strong',{text:n.at})),line('対応状況',dotted(n.color,n.state)),n.quote?line('見積書',n.quote):null),
  el('div',{class:'rough-chat-refacts'},...acts));};
// go(act,at,said): the press, said as if typed; link(href,text): a link that puts the window away.
export function dateParts(d,{go,link,busy,role}){
 const off=!!d.closed||busy,mine=opensBookings(role),bar=(...x)=>el('div',{class:'rough-ai-acts rough-ai-left'},...x),p=t=>el('p',{text:t});
 if(d.step==='stop')return [p(d.say)];
 if(d.step==='now')return [p(d.say),mine?nowCard(d.no,link(bookingHref(d.no),'予約一覧で確認する')):''];
 if(d.step==='pick'||d.step==='find'){const find=d.step==='find',L=x=>link(bookingHref(d.no,'date'),x);
  return [p(d.say||d.what+askPick(d.rows.length)),
   d.rows.length?el('div',{class:'rough-ai-picks',role:'group','aria-label':find?'行ける日時':'お客様のご希望の日時'},d.rows.map(x=>button([find?el('span',{class:'rough-ai-pickhead'},el('strong',{text:x.text}),el('b',{text:ROLES[x.role]})):el('strong',{text:x.text}),el('span',{text:(find?foundFacts(x):wishFacts(x)).join('・').replace(/^(第\d希望)・/,'$1　')})],()=>go('pick',x.at,x.text),{class:'rough-ai-pick'+(d.closed===x.at?' is-on':''),disabled:off||!mine}))):'',
   find&&d.rows.length?el('p',{class:'rough-ai-sub',text:'移動の時間は目安です。お選びの日時は、お客様への提案になります。'}):'',
   mine?bar(find?button('もっと後の日を探す',()=>go('later','','もっと後の日を探す'),{class:'rough-side rough-chat-refopen',disabled:off}):d.offers?button('ほかの日時を探す',()=>go('find','','ほかの日時を探す'),{class:'rough-side rough-chat-refopen',disabled:off}):'',L('予約一覧で確定')):''];}
 if(d.step==='quote'){const ok=d.sum>0;
  return [p(ok?'見積書を付けます。金額は、予約フォームの金額でよろしいですか？':'見積書がまだ付いていません。予約フォームに金額がないため、予約一覧で金額を入れてください。'),
   box('calendar-check','見積書',el('div',{class:'rough-chat-refmain',text:d.service}),ok?el('strong',{class:'rough-ai-sum',text:money(d.sum)}):''),
   bar(ok?button('この金額で付ける',()=>go('price','','この金額で付ける'),{class:'primary',disabled:off}):'',link(bookingHref(d.no,'quote',d.at),ok?'金額を直す':'金額を入れる'))];}
 if(d.step==='check')return [
  box('calendar-check','予約',el('div',{class:'rough-chat-refmain'},d.no+'　',el('span',{class:'rough-ai-name',text:d.name+' 様'})),
   el('dl',{class:'rough-ai-dl'},line(d.offer?'提案する日時':'予約日時',...(d.offer?[]:['日時未確定',el('br'),'→ ']),el('strong',{text:d.rows.find(x=>x.at===d.at).text})),wayLine(d),...notesAt(d.no,d.at).map(t=>line('ご注意',t)),d.quote?line('見積書',d.quote):null,
    line('お客様へのメール',...(d.mail?[d.mail,el('br'),'10分後に自動で送信']:[d.noMail])))),
  p((d.offer?'この日時をお客様に提案します。':'この内容で日時を確定します。')+(d.waits?d.then:'')+'こちらでよろしいですか？'),
  bar(button('やめる',()=>go('stop','','やめる'),{disabled:off}),button('はい',()=>go('save','','はい'),{class:'primary',disabled:off}))];
 if(d.step==='undo')return [p(d.say),bar(button('いいえ',()=>go('keep','','いいえ'),{disabled:off}),button('取り消す',()=>go('undoAll','','取り消す'),{class:'primary',disabled:off}))];
 if(d.step==='done')return [p(d.offer?'日時を提案しました。お客様のお返事をお待ちください。':d.then?'日時を確定しました。'+d.then+'結果をご確認ください。':'日時を確定しました。結果をご確認ください。'),
  nowCard(d.no,mine?link(bookingHref(d.no),'予約一覧で確認する'):'',!d.closed&&canUndoDate(d.no,d.until)?button('取り消す',()=>go('undo','','取り消す'),{class:'rough-side rough-chat-refopen',disabled:busy}):''),
  ...(d.next&&d.closed!=='undone'?[p(d.next.text),d.next.href&&mine?bar(link(d.next.href,d.next.label)):'']:[])];
 return [];
}

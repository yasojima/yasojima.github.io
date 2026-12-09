// スキマくんAI: one place to ask for work inside SUKIMAKUN only. Each request is sorted into one of
// the jobs below, the job's form is filled by the model on this Mac (fixed JSON schema, the app's
// own lists passed as the only choices), checked again in code, and returned as a draft. Nothing is
// saved here: the assistant shows the draft and a person presses the button that saves it.
// Anything outside SUKIMAKUN gets the fixed OUT_OF_SCOPE answer.
import {askModel} from '../core/test-ai.js';
import {STAFF} from './rough-staff.js';
import {KINDS,PAYS} from './rough-expenses-view.js';
import {sampleBookings,NOW,CARS} from './rough-bookings-view.js';
import {solo} from './rough-tasks.js';
import {work} from './rough-work-store.js';

export const JOBS=[['expense','経費の下書き','例：昨日BPで軽トラに給油、72.80ドル、カードで立替'],['task','タスクを頼む','例：Marcusに明日までに段ボール10枚を頼んで'],['booking','予約を探して開く','例：Noah Taylorさんの予約を開いて']];
export const OUT_OF_SCOPE='スキマくんの操作以外のことには、お答えする仕組みがありません。';
const pad=n=>String(n).padStart(2,'0');
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const today=()=>ymd(NOW);
const WEEK='日月火水木金土';
// Small models miscount weekdays, so the dates around today are given as a list to pick from.
const dayWords=()=>{const at=k=>{const d=new Date(NOW+k*864e5);return ymd(d)+'（'+WEEK[d.getDay()]+'）';};
 return '日付はYYYY-MM-DDで書き、次の暦から選びます。昨日＝'+at(-1)+'、今日＝'+at(0)+'、明日＝'+at(1)+'。これから先の7日：'+[1,2,3,4,5,6,7].map(at).join('、')+'。「金曜」「金曜まで」は、これから先の7日の中の金曜日です。';};
const isDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&!Number.isNaN(new Date(s+'T12:00').getTime());
const obj=(props,required=Object.keys(props))=>({type:'object',properties:props,required});
// What code can read for sure is read by code and wins over the model: dates said in words,
// amounts in dollars, and vehicles (kept only when the text names them).
const DAY_WORDS=[['一昨日',-2],['おととい',-2],['昨日',-1],['きのう',-1],['今日',0],['きょう',0],['明後日',2],['あさって',2],['明日',1],['あした',1]];
export function dayIn(text){
 const at=k=>ymd(NOW+k*864e5),now=new Date(NOW);
 const md=/(\d{1,2})\s*[月/]\s*(\d{1,2})\s*日?/.exec(text);
 if(md){const m=+md[1],d=+md[2];if(m>=1&&m<=12&&d>=1&&d<=31){let y=now.getFullYear();if(m<now.getMonth()+1-6)y++;return y+'-'+pad(m)+'-'+pad(d);}}
 const wd=/(再来週|来週|今週)?\s*の?\s*([月火水木金土日])曜/.exec(text);
 if(wd){const want=WEEK.indexOf(wd[2]),today=now.getDay(),monday=(today+6)%7;
  if(wd[1]){const weeks=wd[1]==='来週'?1:wd[1]==='再来週'?2:0;return at(-monday+weeks*7+(want+6)%7);}
  return at(((want-today+7)%7)||7);}
 for(const [w,k] of DAY_WORDS)if(text.includes(w))return at(k);
 return '';
}
export function sumIn(text){
 const m=/(?:\$|＄|AUD\s*)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:ドル|豪ドル|AUD|aud)/.exec(text);
 return m?Number((m[1]||m[2]).replace(/,/g,'')):0;
}
const named=(car,text)=>{const base=car.replace(/（.*$/,''),plate=(/（(.+)）/.exec(car)||[])[1]||'';return text.includes(base)||(plate&&text.toUpperCase().includes(plate));};
const FUEL=/給油|ガソリン|燃料|軽油|ディーゼル|petrol|fuel|diesel/i;

async function pickJob(text){
 const r=await askModel([{role:'system',content:'あなたは業務アプリ「スキマくん」の受付係です。頼まれた内容を次のどれか1つに分けます。'
  +'expense＝お金を払った・経費・領収書・給油・購入の記録。task＝誰かに作業を頼む・やることを残す・リマインド。booking＝お客様の予約を探す・開く・見る。'
  +'other＝スキマくんの操作と関係ないこと（天気・雑談・一般的な質問・計算など）や、上のどれでもないこと。迷ったらotherにします。'},{role:'user',content:text}],
  obj({job:{type:'string',enum:['expense','task','booking','other']}}));
 return r.ok?{ok:true,job:r.data.job}:r;
}

async function expenseDraft(text){
 const r=await askModel([{role:'system',content:'あなたは経費の下書きを作る係です。決まった枠のJSONだけを返します。分からない所は空にし、金額が分からなければ0にします。'+dayWords()
  +'ガソリン・給油は「燃料（ガソリン代）」、梱包テープ・段ボール・手袋・ゴミ袋・工具などの買い物は「消耗品」、ゴミの処分場の料金は「処分費」、車の修理・点検・タイヤは「車両の整備」です。memoには支払先と買ったものを短く書きます（金額や支払方法は書かない）。carは文に出てくる車両だけを選び、出てこなければ空にします。'
  +'payは支払方法で、自分のお金やカードで払った時は立替、会社のカードや口座なら会社払いです。分からなければ最初の候補にします。'},{role:'user',content:text}],
  obj({kind:{type:'string',enum:[...KINDS,'その他']},day:{type:'string'},sum:{type:'number'},memo:{type:'string'},car:{type:'string',enum:[...CARS,'']},pay:{type:'string',enum:PAYS}}));
 if(!r.ok)return r;
 const g=r.data,said=sumIn(text);
 const kind=KINDS.includes(g.kind)&&!(g.kind===KINDS.find(k=>k.startsWith('燃料'))&&!FUEL.test(text))?g.kind:'';
 const draft={kind,day:dayIn(text)||(isDay(g.day)?g.day:today()),sum:said||(Number(g.sum)>0?Math.round(Number(g.sum)*100)/100:0),memo:String(g.memo||'').slice(0,200),car:CARS.includes(g.car)&&named(g.car,text)?g.car:'',pay:PAYS.includes(g.pay)?g.pay:PAYS[0],
  // 承認先 is required: the one the text names, otherwise the first in 設定 (shown on the card to check).
  route:solo()?'':work.routes.find(r=>text.includes(r)||text.includes(r.replace(/部$/,'')))||work.routes[0]||''};
 const missing=[!draft.kind&&'種類',!draft.sum&&'金額'].filter(Boolean);
 return {ok:true,job:'expense',draft,missing};
}

async function taskDraft(text,me){
 const names=solo()?[me]:STAFF.map(s=>s.name);
 const r=await askModel([{role:'system',content:'あなたはタスクの下書きを作る係です。決まった枠のJSONだけを返します。'+dayWords()
  +'頼んでいる人は「'+me+'」です。whoは作業をする人で、名前が出てこなければ「'+me+'」にします。textはやることを短く書きます（「〜を頼んで」などの言い方と、日付・期限は外す）。期日がなければdueは空にします。'},{role:'user',content:text}],
  obj({who:{type:'string',enum:names},text:{type:'string'},due:{type:'string'}}));
 if(!r.ok)return r;
 const g=r.data,draft={who:names.includes(g.who)?g.who:me,text:String(g.text||'').trim().replace(/(を|の)?(頼む|頼んで|頼みます|お願い(します)?|依頼(する)?)[。．]?$/,'').replace(/(して)?(もらう|もらって|ください|おいて)[。．]?$/,'する').trim().slice(0,200),due:dayIn(text)||(isDay(g.due)?g.due:'')};
 return {ok:true,job:'task',draft,missing:draft.text?[]:['内容']};
}

const bookingLine=b=>b.no+'｜'+b.name+'｜'+(b.at?b.at.replace('T',' '):'日時未定')+'｜'+b.service+'｜'+(b.address||'');
async function bookingFind(text){
 const list=sampleBookings();
 const r=await askModel([{role:'system',content:'あなたは予約を探す係です。下の予約の一覧から、頼まれた予約を1つ選び、受付番号（no）を返します。名前はカタカナでも英語でも同じ人として探します。'+dayWords()
  +'当てはまるものがなければ「none」にします。\n予約の一覧（受付番号｜お客様｜日時｜サービス｜住所）：\n'+list.map(bookingLine).join('\n')},{role:'user',content:text}],
  obj({no:{type:'string',enum:[...list.map(b=>b.no),'none']}}));
 if(!r.ok)return r;
 const b=list.find(x=>x.no===r.data.no);
 return {ok:true,job:'booking',booking:b?{no:b.no,name:b.name,at:b.at||'',service:b.service}:null};
}

// The whole request: sort, then draft. Resolves to {ok:false, reason} or {ok:true, job, ...}.
export async function ask(text,me){
 const p=await pickJob(text);
 if(!p.ok)return p;
 if(p.job==='expense')return expenseDraft(text);
 if(p.job==='task')return taskDraft(text,me);
 if(p.job==='booking')return bookingFind(text);
 return {ok:true,job:'other'};
}

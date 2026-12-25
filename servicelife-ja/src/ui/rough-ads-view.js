import {headInfo,headBack} from './rough-head.js';
import {round2} from './rough-cents.js';
import {el,button,icon} from './elements.js';
import {documentLink} from '../core/local-files.js';
import {roughDialog,clipText,gstIncluded} from './rough-settings-view.js';
import {adNumbers,mediaRows,rangeOf,before,PRESETS,stepped,spanTitle,moveOf,whole,sum,isDone,quoteSent,bookedAt,earned,csvLink,csvOf,answerDrill,newestFirst} from './rough-reports-view.js';
import {money,bookingHref,listState,makeParts} from './rough-bookings-view.js';
import {adPaid,openAdSpend,openExpense,TAX_INVOICE_OVER} from './rough-expenses-view.js';
import {media,sourceName,saidName,answerOf,answerKeys,isAnswer,NO_ANSWER,isMedium,banners} from './rough-ads.js';
import {thumb,sizeOf,stateOf,bannerActs,bannerDialog,pressesOf,NO_BANNER} from './rough-ads-banner.js';
import {copyLink,qrDialog} from './rough-ads-link.js';
import {flagName} from './rough-settings-extra.js';
import {STATE,PAY} from './rough-bell-kinds.js';
import {MORE_HEAD} from './rough-due-parts.js';
import {dayCell} from './rough-customers-parts.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {companyDay} from './rough-settings-view.js';
import {TODAY} from './rough-assets.js';
import {TONE,HEAT,amounts,panel,halves,hero,key,box,row,ranks,upright,wave,sheet,listBox,moneyAxis,funnel} from './rough-report-parts.js';
import {switchGroup,stepButtons,periodHeading,markSteps} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {openBeside} from './rough-beside.js';
import {dateBox} from './rough-date.js';
import {pressText} from './rough-pick-text.js';
import {routeHash} from '../core/router.js';

// 広告媒体: which media the work comes from, and whether the money paid for them is worth it. For whoever runs the business or its ads,
// at the start of a month and when an ad's bill comes. It places no ads, plans no budget and advises nothing.
// Taken from: Jobber's Lead Sources (three numbers, the media by month, a table each column sorts and its CSV,
// https://help.getjobber.com/en/articles/lead-sources-jobber-central/ ), Housecall Pro's Marketing Dashboard (the money over the
// media, https://help.housecallpro.com/en/articles/14890593-marketing-dashboard-roi-table ) and ServiceTitan's Campaign Scorecards (a
// count changes the list under it).
// Every number is adNumbers' and mediaRows' (rough-reports-view.js), as in 集計レポート, the reports by mail and スキマくんAI.
const TABS=[['all','概要'],['flow','受付から予約まで'],['cost','広告費'],['said','お客様の回答']];
const partsOf=s=>{const [y,m,d]=s.split('-').map(Number);return [y,m-1,d];},cal=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
const slash=t=>(/^\d{4}-\d\d-\d\d$/.test(t)?t:companyDay(+new Date(t))).replaceAll('-','/'),pieces=n=>n+'件',share=(a,b)=>b?Math.round(a/b*1000)/10+'%':'—',cash=v=>v==null?'—':money(v);
// A day in a table: 顧客名簿's cell, one digit in the middle of its two; slash is the CSV's.
const day=t=>dayCell(slash(t));
const td=(text,cls='is-num')=>el('td',{class:cls,text}),named=text=>el('td',{},clipText(text||'—'));
const link=(what,press)=>pressText(typeof what==='string'?el('span',{class:'rx-link',title:what,text:what}):el('span',{class:'rx-link'},what),press);
const quoteOn=()=>vendorSetting('quote')==='on';
const gstLine=()=>gstIncluded()?'\n\n金額は、GST抜きです。':'';

// What is shown is kept while moving between the media and one of them.
const [F0,T0]=rangeOf('month'),KEPT='sukimakun-preview-ads-view';
const view={preset:'month',from:F0,to:T0,tab:'all',kpi:'jobs',sort:'revenue',dir:'desc',list:'jobs',one:null};
try{Object.assign(view,JSON.parse(sessionStorage.getItem(KEPT)));}catch{/* the first time here */}

const TIP={
 asked:'リンクから受けた受付の数です（受付日で数えます）。\n事業所が作った予約は、そのお客様の1回目だけを数えます。',
 jobs:'期間に受けた受付のうち、予約が確定した数です。\nキャンセルは入りません。',
 revenue:'確定した予約の金額です。\n返金は引きます。\n作業前の予約も入ります。',
 cost:'経費に入れた、広告媒体の付いた支払いの合計です（支払日で数えます）。',
 per:'1件あたりの広告費＝広告費÷確定した予約\n広告費を入れた媒体だけで計算します。',
 repeat:'リピートの予約：前にも予約があるお客様の予約を、事業所が作ったものです。\n広告の成果には入れず、別に数えます。'};
// The five numbers: how each is read from a row or from the whole, in full and short.
const METRICS=[
 {k:'asked',label:'受付',of:r=>r.list.length,text:pieces,short:pieces},
 {k:'jobs',label:'確定した予約',of:r=>r.jobs.length,text:pieces,short:pieces},
 {k:'revenue',label:'予約の金額',of:r=>r.revenue,text:money,short:whole,axis:moneyAxis},
 {k:'cost',label:'広告費',of:r=>r.cost||0,text:money,short:whole,axis:moneyAxis},
 {k:'per',label:'1件あたりの広告費',of:r=>r.per,text:cash,short:v=>v==null?'—':whole(v),axis:moneyAxis}];
const tipOf=(k,by)=>k==='asked'&&isAnswer(by)?'リンクから来なかった受付のうち、予約フォームの「何で知りましたか？」の答えが、これだった数です（受付日で数えます）。\n事業所が作った予約は、そのお客様の1回目だけを数えます。':TIP[k];
const mediumName=k=>sourceName(k)+(k&&!isAnswer(k)&&!media().some(m=>m.key===k)?'（削除済み）':'');
const metric=k=>METRICS.find(m=>m.k===k);
// What came by no link (mediaRows' row without a medium), one row for each answer; together they are that row.
// 広告 without a medium is there only where someone answered it.
const answerRow=(r,k)=>{const is=b=>answerOf(b.found)===k,jobs=r.jobs.filter(is),revenue=sum(jobs,earned);return {...r,k,list:r.list.filter(is),jobs,revenue,avg:jobs.length?round2(revenue/jobs.length):null,repeat:r.repeat.filter(is)};};
const answerRows=r=>answerKeys.map(k=>answerRow(r,k)).filter(x=>x.k!=='@ad'||x.list.length||x.repeat.length);
// 広告費を引いた残り: over the media with 広告費 only, as adNumbers' roas. A whole (now) has rows; one medium is its own.
const leftOf=r=>{const paid=(r.rows||[r]).filter(x=>x.spent),cost=sum(paid,x=>x.cost||0);return cost>0?round2(sum(paid,x=>x.revenue)-cost):null;};
const SUM='広告媒体の合計',OUT='リンクなし（お客様の回答）';
const SHADES=[HEAT[3],HEAT[2],HEAT[1],HEAT[0]];
// A medium keeps its shade whatever the period: the first four registered, the others together in grey.
const shadeOf=k=>SHADES[media().findIndex(m=>m.key===k)]||TONE.grey;
const strayName='ほかの媒体';

// The bars of the period: [[from, to, label, name in full]], .unit: 月, 四半期 or 年. Its months; more than `most`: its quarters, then its
// years, so the bars always add up to the period's number. A month the period has only a part of counts those days and says them.
// A period within one month: that month (or its part) after the five before it.
function spansOf(most=13){
 const paid=adPaid(view.from,view.to)[0],now=view.to<TODAY||view.from>TODAY?view.to:TODAY,late=paid?companyDay(paid.t):'',end=late>now?late:now;
 const [y,m]=partsOf(end),[y0,m0]=partsOf(view.from),a=y0*12+m0,z=y*12+m,quarters=Math.floor(z/3)-Math.floor(a/3)+1,step=z-a<most?1:quarters<=8?3:12,one=z===a,this_=partsOf(TODAY)[0],short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8));
 const list=[];for(let k=one?z-5:Math.floor(a/step);k<=Math.floor(z/step);k++){
  const Y=Math.floor(k*step/12),M=k*step%12,first=cal(Y,M,1),last=cal(Y,M+step,0),in_=last>=view.from,from=in_&&first<view.from?view.from:first,to=in_&&last>view.to?view.to:last,cut=from!==first||to!==last,far=Y!==this_;
  const label=step===12?Y+'年':step===3?far&&!list.length||!M?Y+'/'+(M+1)+'〜'+(M+3):(M+1)+'〜'+(M+3)+'月':cut?from===to?short(from):from===first?'〜'+short(to):to===last?short(from)+'〜':short(from)+'〜'+Number(to.slice(8)):far&&!list.length?Y+'/'+(M+1):(M+1)+'月';
  list.push([from,to,label,cut?from===to?slash(from):slash(from)+'〜'+slash(to):step===12?Y+'年':(far?Y+'年':'')+(M+1)+'月'+(step===3?'〜'+(M+3)+'月':''),cut]);}
 list.unit={1:'月',3:'四半期',12:'年'}[step];return list;
}
// In the period; the only one there has the tag, its number is the period's.
const inView=x=>x[0]>=view.from,leadOf=spans=>spans.filter(inView).length===1;
const empty=()=>el('p',{class:'rx-empty',text:'この期間の記録はありません。'});
const blank=()=>el('div',{class:'rough-ads-blank'},empty());
// A chart and what its colours are; an empty one has no colours to name.
const charted=(chart,names)=>({chart,right:chart.classList.contains('rough-ads-blank')?[]:[names()]});

// One number by the month, each bar made of the media.
function monthBars(m){
 const months=spansOf().map(x=>[...x,adNumbers(x[0],x[1])]);
 if(m.k==='per')return wave(months.map(x=>({label:x[2],value:x[5].per,text:m.short(x[5].per),title:m.text(x[5].per),on:inView(x)&&leadOf(spansOf())})),{axis:m.axis,height:236,lead:leadOf(months)});
 if(!months.some(x=>x[5].rows.some(r=>m.of(r))))return blank();
 return upright(months.map(x=>{const [,,label,name,,n]=x;
  const parts=media().slice(0,4).map(x=>({label:x.name,color:shadeOf(x.key),value:m.of(n.rows.find(r=>r.k===x.key))}));
  const rest=n.rows.filter(r=>shadeOf(r.k)===TONE.grey);if(rest.length)parts.push({label:strayName,color:TONE.grey,value:round2(rest.reduce((s,r)=>s+m.of(r),0))});
  const all=round2(parts.reduce((s,p)=>s+p.value,0));
  return {label,on:inView(x)&&leadOf(spansOf()),title:name+'：'+parts.filter(p=>p.value).map(p=>p.label+' '+m.text(p.value)).join('・'),rows:[...parts.filter(p=>p.value).reverse().map(p=>[p.label,m.text(p.value),p.color]),['合計',m.text(all),'']],bars:[{value:all,text:m.short(all),color:HEAT[2],parts}]};
 }),{height:236,wide:64,lead:leadOf(months)?'last':'none'});
}
const mediaKey=m=>key([...media().slice(0,4).map(x=>[x.name,shadeOf(x.key)]),spansOf().some(x=>adNumbers(x[0],x[1]).rows.some(r=>shadeOf(r.k)===TONE.grey&&m.of(r)))?[strayName,TONE.grey]:null]);
// 予約の金額 and 広告費 side by side; 広告費 is red in a month it is over the amount.
function moneyBars(of){
 const months=spansOf().map(x=>[...x,of(x[0],x[1])]);
 if(!months.some(x=>x[5].revenue||x[5].cost))return blank();
 return upright(months.map(x=>{const [,,label,name,,n]=x,over=n.cost>n.revenue;return {label,on:inView(x)&&leadOf(spansOf()),title:name,rows:[['予約の金額',money(n.revenue),HEAT[3]],['広告費',money(n.cost||0),over?TONE.minus:HEAT[0]]],
  bars:[{value:n.revenue,text:whole(n.revenue),color:HEAT[3]},{value:n.cost||0,text:whole(n.cost||0),color:over?TONE.minus:HEAT[0],bad:over}]};}),{height:236,wide:92,lead:leadOf(months)?'last':'none'});
}
const moneyKey=()=>key([['予約の金額',HEAT[3]],['広告費',HEAT[0]]]);

// The banners of one medium in a period, out of that medium's row (mediaRows), so they add up to it. The last is what came by none of
// them (b: null): the ones in use first, the newest at the top; the medium's own link, and the first bookings the business made itself.
export function bannerRows(r,from,to){
 const rank=b=>b.gone?2:b.on?0:1,all=[...banners(r.k)].sort((a,b)=>rank(a)-rank(b)||b.key-a.key),is=b=>x=>b?x.banner===b.key:!all.some(y=>y.key===x.banner);
 return [...all,null].map(b=>{const list=r.list.filter(is(b)),jobs=r.jobs.filter(is(b));return {b,list,jobs,revenue:sum(jobs,earned),pressed:pressesOf(r.k,b,from,to,list)};}).filter(x=>!x.b?.gone||x.list.length);
}

export function roughAdsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports rough-ads rough-rx'}),body=el('div',{class:'rough-rep-body'}),bar=el('div',{class:'rough-rep-bar rx-bar'});
 const headTabs=el('div',{class:'rough-rep-headtabs'}),headCsv=el('span'),asked=query.get('medium'),one=isMedium(asked)||isAnswer(asked)?asked:null,tagged=one!=null&&!isAnswer(one);
 // Another medium starts from its fixed bookings, not from the list the last one was left on.
 if(one!==view.one){view.one=one;view.list='jobs';}
 if(TABS.some(([k])=>k===query.get('tab')))view.tab=query.get('tab');
 {const a=query.get('from'),b=query.get('to'),day=/^\d{4}-\d{2}-\d{2}$/;if(day.test(a)&&day.test(b)&&a<=b){view.preset=PRESETS.find(([k])=>k!=='custom'&&rangeOf(k)?.join()===a+','+b)?.[0]||(cal(...partsOf(a).slice(0,2),1)===a&&cal(partsOf(a)[0],partsOf(a)[1]+1,0)===b?'month':'custom');view.from=a;view.to=b;}}
 // Read once: 戻る and a reload keep the period chosen since, not the one the link came with.
 if(['from','to','tab'].some(k=>query.has(k))){const rest=new URLSearchParams(query);for(const k of ['from','to','tab'])rest.delete(k);history.replaceState(history.state,'',routeHash(role,'/ads/',rest));}
 const href=more=>routeHash(role,'/ads/',new URLSearchParams({rough:'1',...more}));
 const openMedium=k=>{location.hash=href({medium:k});};
 const prev=()=>before(view.preset,view.from,view.to),wasName=()=>{const p=prev(),t=p?spanTitle(...p):'';return /^(\d+年)?\d+月$/.test(t)?t:'前の期間';};
 const setPeriod=(preset,from,to)=>{Object.assign(view,{preset,from,to});paint();};

 // --- The period, as in 集計レポート ---
 function pickPeriod(anchor){
  const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to}),err=el('p',{class:'rx-empty',hidden:true,role:'alert'});let win=null;
  const say=t=>{err.textContent=t;err.hidden=!t;},told=()=>say(from.wrong||to.wrong||'');[from,to].forEach(x=>x.addEventListener('change',told));
  const go=()=>{told();if(!err.hidden){(from.wrong?from:to).focus();return;}if(!from.value||!to.value||to.value<from.value){err.textContent=!from.value||!to.value?'始めと終わりの日を入れてください。':'終わりの日は、始めの日と同じか、それより後にしてください。';err.hidden=false;(from.value?to:from).focus();return;}win.close();setPeriod('custom',from.value,to.value);};
  const list=PRESETS.filter(([k])=>k!=='custom').map(([k,l])=>{const r=rangeOf(k);return button(l,()=>{win.close();setPeriod(k,...r);},{class:r.join('')===view.from+view.to?'is-on':''});});
  win=openBeside(anchor,()=>roughDialog('期間',el('div',{},el('div',{class:'rx-presets'},list),el('div',{class:'rx-dates'},dateBox(from,{say:told}),'〜',dateBox(to,{say:told})),err,button('この日付にする',go,{class:'rough-side'})),{width:348}));
 }
 const NOW_WORD={today:'今日',yesterday:'今日','30':'今日','12m':'今日',week:'今週',lastweek:'今週',quarter:'今の四半期',lastquarter:'今の四半期',year:'今年',fy:'今の年度',lastfy:'今の年度'};
 const NOW_OF={yesterday:'today',lastweek:'week',lastmonth:'month',custom:'month',lastquarter:'quarter',lastfy:'fy'};
 function periodPart(){
  const word=el('span',{text:view.preset==='all'?'すべて':spanTitle(view.from,view.to)}),head=periodHeading(word,()=>pickPeriod(head));head.setAttribute('aria-label','期間を選ぶ：'+word.textContent);head.title=word.textContent;
  const [back,now,next]=stepButtons(n=>{if(n)return setPeriod(view.preset,...stepped(view.preset,view.from,view.to,n));const k=NOW_OF[view.preset]||view.preset;setPeriod(k,...rangeOf(k));},NOW_WORD[view.preset]||'今月');
  markSteps(head,back,next);if(view.preset==='all')for(const x of [back,now,next])x.classList.add('is-blank');
  return el('div',{class:'rx-ctl'},head,back,next,now);
 }
 const noSpend=()=>!adPaid('0000-01-01','9999-12-31').length;

 // --- Tables ---
 // The columns of the media, in one place for the table and its CSV. of: the number sorted by.
 const COLS=()=>[
  {k:'asked',label:'受付',w:76,of:r=>r.list.length,text:pieces},
  {k:'jobs',label:'確定した予約',w:120,of:r=>r.jobs.length,text:pieces},
  {k:'rate',label:'成約率',w:86,of:r=>r.list.length?r.jobs.length/r.list.length:null,text:(v,r)=>share(r.jobs.length,r.list.length)},
  {k:'revenue',label:'予約の金額',w:116,of:r=>r.revenue,text:money,strong:true},
  {k:'cost',label:'広告費',w:104,of:r=>r.cost||null,text:cash},
  {k:'left',label:'広告費を引いた残り',w:156,of:leftOf,text:cash},
  {k:'roas',label:'予約の金額÷広告費',w:166,of:r=>r.roas,text:v=>v==null?'—':v.toFixed(1)+'倍'},
  {k:'per',label:'1件あたりの広告費',w:146,of:r=>r.per,text:cash},
  {k:'avg',label:'平均単価',w:100,of:r=>r.avg,text:cash},
  {k:'repeat',label:'リピートの予約',w:128,of:r=>r.repeat.length,text:pieces}];
 const cell=(c,r)=>{const v=c.of(r);return el('td',{class:'is-num'+(c.strong?' is-strong':'')+(c.k==='left'&&v<0||c.k==='cost'&&r.spent&&v>r.revenue?' is-minus':''),text:c.text(v,r)});};
 const sortOf=cols=>cols.find(x=>x.k===view.sort)||cols[0];
 function sorted(rows,cols){const c=sortOf(cols),by=view.dir==='desc'?-1:1;return [...rows].sort((a,b)=>{const x=c.of(a),y=c.of(b);return x==null&&y==null?0:x==null?1:y==null?-1:(x-y)*by;});}
 const head=(c,_,cols)=>{const on=sortOf(cols)===c,dir=on&&view.dir==='asc'?'ascending':on?'descending':'none';
  return [el('th',{scope:'col','aria-sort':dir,class:'is-num rough-sort-th'+(on?' is-sorted':'')},button([c.label,el('span',{class:'rough-sort-mark is-'+(dir==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{view.dir=on&&view.dir==='desc'?'asc':'desc';view.sort=c.k;paint();},{class:'sort-button',title:c.label+'で並べ替え'})),'',c.w];};
 const mediaRow=(r,cols)=>el('tr',{},el('td',{},link(mediumName(r.k),()=>openMedium(r.k))),cols.map(c=>cell(c,r)));
 const outTip='「'+OUT+'」は、リンクから来なかった受付です。\n予約フォームの「何で知りましたか？」の答えで分けています。\n広告の合計には入れません。';
 const tableTip=()=>'広告費を引いた残り＝予約の金額－広告費\n\n広告費が予約の金額を超えた媒体は、赤になります。\n原価と人件費は、引いていません。\n合計では、広告費を入れた媒体だけで計算します。\n\n'+TIP.repeat+'\n\n'+outTip;
 // The sum of the media, and under it what came by no link (in none of the sums).
 const footOf=(now,cols)=>[el('tr',{},el('td',{text:SUM}),cols.map(c=>cell(c,now))),el('tr',{class:'is-out is-outhead'},el('td',{text:OUT}),el('td',{colspan:cols.length})),...answerRows(now.direct).map(r=>el('tr',{class:'is-out'},[...mediaRow(r,cols).childNodes]))];

 // 概要
 function all(){
  const now=adNumbers(view.from,view.to),p=prev(),was=p?adNumbers(...p):null,m=metric(view.kpi),cols=COLS();
  const cells=METRICS.map(x=>{const n=x.k==='asked'?now.list.length:x.k==='jobs'?now.jobs.length:now[x.k],o=!was?null:x.k==='asked'?was.list.length:x.k==='jobs'?was.jobs.length:was[x.k];
   return {k:x.k,label:x.label,value:x.k==='cost'&&!n?money(0):x.text(n),move:o==null?'':moveOf(n,o),sub:was?wasName()+' '+x.short(o):''};});
  const {chart,right}=charted(monthBars(m),()=>m.k==='per'?null:mediaKey(m));
  return [hero(cells,view.kpi,k=>{view.kpi=k;paint();},panel(spansOf().unit+'ごとの'+m.label,{tip:TIP[m.k]+(m.axis?gstLine():''),right},chart)),
   listBox('媒体ごとの成果',{tip:tableTip()},sheet([['媒体'],...cols.map(head)],sorted(now.rows,cols).map(r=>mediaRow(r,cols)),{min:1470,keep:true,foot:footOf(now,cols)}))];
 }
 // 受付から予約まで
 const STEPS=()=>[{k:'asked',label:'受付',ok:()=>true},...(quoteOn()?[{k:'quote',label:'見積書を送った',ok:b=>quoteSent(b)!=null}]:[]),{k:'jobs',label:'確定した予約',ok:(b,r)=>r.jobs.includes(b)},{k:'done',label:STATE.done,ok:isDone},{k:'paid',label:PAY.paid,ok:b=>isDone(b)&&!!b.paid}];
 const flowCols=()=>[...STEPS().map(s=>({k:s.k,label:s.label,w:s.k==='asked'?74:s.k==='quote'?120:s.k==='jobs'?112:104,of:r=>r.list.filter(b=>s.ok(b,r)).length,text:pieces})),
  {k:'rate',label:'成約率',w:84,of:r=>r.list.length?r.jobs.length/r.list.length:null,text:(v,r)=>share(r.jobs.length,r.list.length)},{k:'gone',label:'キャンセル',w:100,of:r=>r.list.filter(b=>b.status==='cancelled').length,text:pieces}];
 const daysTo=r=>{const list=r.jobs.map(b=>(bookedAt(b)-b.got)/864e5);return list.length?Math.round(list.reduce((a,b)=>a+b,0)/list.length*10)/10:null;};
 function flow(){
  const now=adNumbers(view.from,view.to),cols=flowCols(),n=now.list.length,steps=STEPS().filter(s=>s.k!=='quote').map(s=>({label:s.label,value:now.list.filter(b=>s.ok(b,now)).length})),quoted=now.list.filter(b=>quoteSent(b)!=null),won=quoted.filter(b=>bookedAt(b)!=null).length,days=daysTo(now),gone=now.list.filter(b=>b.status==='cancelled').length;
  return [el('section',{class:'rx-box rx-hero'},halves(panel('受付から予約まで',{tip:'期間に受けた受付が、今どこまで進んだかです。\n\n'+TIP.asked+'\n\n割合は、受付を100%とした数です。'},n?funnel(steps.map(s=>({...s,text:pieces(s.value),side:share(s.value,n)}))):empty()),
    panel('予約までの割合と日数',{tip:'受付から確定まで：確定した予約の、受付した時から確定した時までの日数の平均です。\n'+(quoteOn()?'見積書から予約：見積書を送った受付のうち、予約が確定した割合です。後でキャンセルになった予約も入ります。\n':'')+'\n'+TIP.repeat},amounts([{label:'成約率',value:1,text:share(now.jobs.length,n),side:now.jobs.length+'／'+pieces(n)},...(quoteOn()?[{label:'見積書を送った',value:1,text:pieces(quoted.length),side:share(quoted.length,n)},{label:'見積書から予約',value:1,text:share(won,quoted.length),side:won+'／'+pieces(quoted.length)}]:[]),{label:'受付から確定まで',value:1,text:days==null?'—':days+'日'},{label:'キャンセル',value:gone,text:pieces(gone),side:share(gone,n)},{label:'リピートの予約',value:now.repeat.length,text:pieces(now.repeat.length)}])))),
   listBox('媒体ごとの件数',{tip:'成約率＝確定した予約÷受付\n\n'+outTip},sheet([['媒体'],...cols.map(head)],sorted(now.rows,cols).map(r=>mediaRow(r,cols)),{min:940,keep:true,foot:footOf(now,cols)}))];
 }
 // 広告費
 const paidCols=()=>[['支払日','',110],['媒体','',172],['支払先','',138],['メモ'],['領収書','',68],['払った金額','is-num',100],...(gstIncluded()?[['広告費（GST抜き）','is-num',144]]:[])];
 const paidRow=(x,withName=true)=>el('tr',{},el('td',{},link(day(x.t),()=>openExpense(x.id,me,role))),withName?named(mediumName(x.ad)):null,named(x.vendor),named(x.memo),td(x.receipt?'あり':'なし',''),td(money(x.sum),'is-num'+(gstIncluded()?'':' is-strong')),gstIncluded()?td(money(x.net),'is-num is-strong'):null);
 const paidFoot=(list,span)=>list.length?el('tr',{},el('td',{text:'合計'}),el('td',{colspan:span}),td(money(sum(list,x=>x.sum))),gstIncluded()?td(money(sum(list,x=>x.net))):null):null;
 const paidTip=()=>'経費で、広告媒体を付けた支払いです。\n支払日を押すと、経費の明細が開きます。'+(gstIncluded()?'\n\n広告費は、払った金額からGSTを引いた額です。\n'+money(TAX_INVOICE_OVER)+'を超える支払いは、GST入りの領収書（Tax invoice）を付けるまで、GSTを引きません。':'');
 // A bar is the card's number when that month alone is the period: the media paid for in it. So a month has one number in every period,
 // and the card of a longer period can be more than its bars: a flyer handed out in one month brings its bookings in the next.
 const overall=(a,b)=>{const rows=adNumbers(a,b).rows.filter(r=>r.spent);return {revenue:sum(rows,r=>r.revenue),cost:sum(rows,r=>r.cost||0)};};
 function cost(){
  const now=adNumbers(view.from,view.to),paid=now.rows.filter(r=>r.spent),list=adPaid(view.from,view.to),months=spansOf(Infinity).map(x=>[...x,adNumbers(x[0],x[1])]),keys=[...new Set([...media().map(m=>m.key),...months.flatMap(x=>x[5].rows.filter(r=>r.spent).map(r=>r.k))])],costOf=(x,k)=>x[5].rows.find(r=>r.k===k)?.cost||0,p=prev(),then=p?adNumbers(...p):null,sub=t=>then?wasName()+' '+t:'';
  if(noSpend())return [el('section',{class:'rx-box rx-hero'},panel('広告費',{tip:paidTip()},el('div',{class:'rough-ads-none',text:'広告費はまだありません。'})))];
  const w=96,foot=el('tr',{},el('td',{text:'合計'}),months.map(x=>td(cash(sum(keys,k=>costOf(x,k))||null))),td(cash(sum(months.flatMap(x=>keys.map(k=>costOf(x,k))),v=>v)||null))),{chart,right}=charted(moneyBars(overall),moneyKey),unit=spansOf().unit;
  return [el('section',{class:'rx-box rx-hero'},halves(panel('払った媒体の予約の金額',{tip:'棒は、その'+unit+'に広告費を払った媒体の予約だけを数えます。\n同じ'+unit+'の棒は、どの期間を選んでも同じ数です。\n\n右の数字は、選んだ期間のどこかで広告費を払った媒体の予約です。\nチラシのように、払った後の'+unit+'にも予約が来る媒体があると、棒の合計より多くなります。\n\n広告費が予約の金額を超えた'+unit+'は、赤になります。'+gstLine(),right},chart),
    panel('広告費と予約の金額',{tip:'広告費を入れた媒体だけで計算します。\n\n広告費を引いた残り＝予約の金額－広告費\n原価と人件費は、引いていません。'+gstLine()},amounts([{label:'広告費',value:now.cost,text:money(now.cost),side:sub(whole(then?.cost||0))},{label:'払った媒体の予約の金額',value:1,text:money(sum(paid,r=>r.revenue)),side:sub(whole(sum(then?.rows.filter(r=>r.spent)||[],r=>r.revenue)))},{label:'広告費を引いた残り',value:leftOf(now)??0,text:cash(leftOf(now)),side:sub(!then||leftOf(then)==null?'—':whole(leftOf(then)))},{label:'予約の金額÷広告費',value:1,text:now.roas==null?'—':now.roas.toFixed(1)+'倍',side:sub(then?.roas==null?'—':then.roas.toFixed(1)+'倍')}])))),
   listBox('月ごとの広告費',{tip:'支払日の月に入ります。'+(months.some(x=>x[4])?'\n見出しに日付がある月は、その日の分だけです。':'')+'\n\n広告費が予約の金額を超えた月は、赤になります。'+gstLine()},sheet([['媒体'],...months.map(x=>[x[4]?x[2]:x[3],'is-num',w]),['合計','is-num',116]],keys.map(k=>el('tr',{},el('td',{},link(mediumName(k),()=>openMedium(k))),months.map(x=>{const v=costOf(x,k),r=x[5].rows.find(y=>y.k===k);return td(v?money(v):'—','is-num'+(v&&v>(r?.revenue||0)?' is-minus':''));}),td(cash(sum(months,x=>costOf(x,k))||null),'is-num is-strong'))),{min:272+months.length*w+116,keep:true,foot})),
   listBox('広告費の支払い',{tip:paidTip(),right:[el('span',{text:pieces(list.length)})]},sheet(paidCols(),list.map(x=>paidRow(x)),{min:960,foot:paidFoot(list,4)}))];
 }
 // お客様の回答
 const saidCols=()=>COLS().filter(c=>['asked','jobs','rate','revenue','avg','repeat'].includes(c.k));
 const saidSum=rows=>{const jobs=rows.flatMap(r=>r.jobs),revenue=sum(rows,r=>r.revenue);return {list:rows.flatMap(r=>r.list),jobs,revenue,avg:jobs.length?round2(revenue/jobs.length):null,repeat:rows.flatMap(r=>r.repeat)};};
 // The answers themselves (saidName), whatever link the customer came by; one written in the customer's own words is その他, and its
 // rows show the words. 広告 is one row for each medium its links name.
 const saidRows=()=>{const all=mediaRows(view.from,view.to,false),key=r=>answerOf(r.k===NO_ANSWER?'':r.k);return answerKeys.flatMap(k=>{const x=all.filter(r=>key(r)===k);if(!x.length)return [];const whole=saidSum(x);if(k!=='@ad')return [{...whole,k:saidName(k),key:k}];
   const via=b=>b.via||'',tags=new Set([...whole.list,...whole.repeat].map(via));return [...tags].sort((a,b)=>!a-!b).map(t=>{const is=b=>via(b)===t,jobs=whole.jobs.filter(is),revenue=sum(jobs,earned);return {list:whole.list.filter(is),jobs,revenue,avg:jobs.length?round2(revenue/jobs.length):null,repeat:whole.repeat.filter(is),k:t?'広告（'+mediumName(t)+'）':saidName(k),key:k};});});};
 const saidOpen=r=>r.key==='@other'?()=>otherDrill(r):answerDrill(r);
 const otherDrill=r=>{const w=[['受付番号',126],['お客様',150],['お客様の回答'],['受付日',104],['予約の金額',120,'is-num']];
  roughDialog(r.k,el('div',{class:'rough-rep-drill'},el('p',{class:'rough-rep-count',text:pieces(r.list.length)}),el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},el('thead',{},el('tr',{},w.map(([t,px,cls])=>el('th',{scope:'col',class:cls||'',text:t,...(px?{style:'width:'+px+'px'}:{})})))),
   el('tbody',{},newestFirst(r.list).map(b=>el('tr',{},el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),named(b.name),named(b.found),td(slash(b.got),''),td(worthOf(b)?money(earned(b)):'—'))))))),{width:860,tip:'お客様が自分の言葉で書いた答えです。'});};
 function said(){
  const rows=saidRows(),cols=saidCols(),n=rows.reduce((s,r)=>s+r.list.length,0),answered=rows.filter(r=>r.k!==NO_ANSWER).reduce((s,r)=>s+r.list.length,0),all_=saidSum(rows);
  return [el('section',{class:'rx-box rx-hero'},halves(panel('お客様の回答',{tip:'予約フォームの「何で知りましたか？」の答えです。\nリンクから来なかった受付も入ります。\n\nどのリンクから来たかは、「概要」で分かります。'},n?ranks(rows.filter(r=>r.list.length).sort((a,b)=>b.list.length-a.list.length).map(r=>({label:r.k,value:r.list.length,text:pieces(r.list.length),side:share(r.list.length,n),open:saidOpen(r)}))):empty()),
    panel('回答の数',{},amounts([{label:'受付',value:n,text:pieces(n)},{label:'回答あり',value:answered,text:pieces(answered),side:share(answered,n)},{label:'未回答',value:n-answered,text:pieces(n-answered),side:share(n-answered,n)}])))),
   listBox('回答ごとの予約',{tip:'確定した予約：'+TIP.jobs+'\n\n'+TIP.repeat+gstLine()},sheet([['回答'],...cols.map(head)],sorted(rows,cols).map(r=>el('tr',{},el('td',{},link(r.k,saidOpen(r))),cols.map(c=>cell(c,r)))),{min:800,keep:true,foot:rows.length?el('tr',{},el('td',{text:'合計'}),cols.map(c=>cell(c,all_))):null}))];
 }

 // --- One medium ---
 const LISTS=[['asked','受付',r=>r.list],['jobs','確定した予約',r=>r.jobs],['done',STATE.done,r=>r.list.filter(isDone)],['gone','キャンセル',r=>r.list.filter(b=>b.status==='cancelled')],['repeat','リピートの予約',r=>r.repeat]];
 const rowFor=(a,b)=>{const all=mediaRows(a,b);return tagged?all.find(r=>r.k===one)||none():answerRow(all.find(r=>!r.k),one);},none=()=>({k:one,list:[],jobs:[],revenue:0,cost:0,spent:false,avg:null,per:null,roi:null,roas:null,repeat:[]});
 const worthOf=b=>b.status!=='cancelled'&&bookedAt(b)!=null;
 const nameOf=x=>x?x.name+(x.gone?'（削除済み）':''):NO_BANNER,bannerName=b=>nameOf(banners(one).find(x=>x.key===b.banner));
 // The list's sum, for the table and its CSV; none where nothing in it counts.
 const sumNow=list=>list.length&&view.list!=='gone'?sum(list,b=>worthOf(b)?earned(b):0):null;
 const listNow=r=>newestFirst((LISTS.find(([k])=>k===view.list)||LISTS[0])[2](r));
 function medium(){
  const r=rowFor(view.from,view.to),p=prev(),was=p?rowFor(...p):null,ms=METRICS.filter(x=>tagged||!['cost','per'].includes(x.k)),m=ms.find(x=>x.k===view.kpi)||metric('jobs'),own=media().find(x=>x.key===one);
  const cells=ms.map(x=>{const v=x.of(r),o=was?x.of(was):null;return {k:x.k,label:x.label,value:x.text(v),move:o==null?'':moveOf(v,o),sub:was?wasName()+' '+x.short(o):''};});
  const both=tagged&&['revenue','cost'].includes(m.k),{chart,right}=charted(both?moneyBars(rowFor):wave(spansOf().map(x=>{const v=m.of(rowFor(x[0],x[1]));return {label:x[2],value:v,text:m.short(v),title:m.text(v),on:inView(x)&&leadOf(spansOf())};}),{axis:m.axis||pieces,height:236,lead:leadOf(spansOf())}),()=>both?moneyKey():null);
  const split=(of,n=5)=>{const by=new Map();for(const b of r.jobs){const k=of(b)||'—',x=by.get(k)||{label:k,value:0,n:0};x.value=round2(x.value+earned(b));x.n++;by.set(k,x);}
   const list=[...by.values()].sort((a,b)=>b.value-a.value),rest=list.slice(n);return [...list.slice(0,n),...(rest.length?[{label:'ほか',value:sum(rest,x=>x.value),n:rest.reduce((s,x)=>s+x.n,0)}]:[])].map(x=>({...x,text:money(x.value),side:pieces(x.n)}));};
  const strip=hero(cells,m.k,k=>{view.kpi=k;paint();},halves(panel(both?'予約の金額と広告費':spansOf().unit+'ごとの'+m.label,{tip:both?TIP.revenue+'\n\n広告費が予約の金額を超えた月は、赤になります。'+gstLine():tipOf(m.k,one),right},chart),panel('サービスごと',{tip:'確定した予約の金額と件数です。'+gstLine()},ranks(split(b=>b.service)))));
  strip.prepend(el('div',{class:'rough-sc-who'},el('h2',{},clipText(mediumName(one))),own?el('span',{class:'rough-ads-tools'},button('媒体のリンクをコピー',()=>copyLink(own),{class:'rough-side'}),button('媒体のQRコード',()=>qrDialog(own),{class:'rough-side','aria-haspopup':'dialog'})):null));
  const list=listNow(r),paid=tagged?adPaid(view.from,view.to).filter(x=>x.ad===one):[];
  const total=sumNow(list)==null?null:el('tr',{},el('td',{text:'合計'}),el('td',{colspan:tagged||one==='@other'?6:5}),td(money(sumNow(list))));
  const name=partSwitch(LISTS.map(([k,l,f])=>[k,l+' '+pieces(f(r).length)]),view.list,k=>{view.list=k;paint();},'予約の一覧');
  const books=listBox(name,{cls:'rough-ads-books',tip:tipOf('asked',one)+'\n\n'+TIP.repeat+'\n\n予約の金額は、確定した予約だけに出ます。'+gstLine()},sheet([['受付日','',104],['受付番号','',120],['お客様','',tagged?117:140],['フラグ','',84],['サービス内容'],...(tagged?[['バナー','',138]]:one==='@other'?[['お客様の回答']]:[]),['状態','',tagged?98:138],['予約の金額','is-num',102]],
   list.map(b=>el('tr',{},el('td',{},day(b.got)),el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),named(b.name),named(flagName(b.flag)),named(b.service),tagged?named(bannerName(b)):one==='@other'?named(b.found):null,el('td',{},listState(b)),td(worthOf(b)?money(earned(b)):'—','is-num is-strong'))),{min:940,foot:total}));
  const cols=paidCols().filter(c=>c[0]!=='媒体');
  return [strip,tagged?bannerBox(r,own):null,books,...(tagged?[listBox('広告費の支払い',{tip:paidTip(),right:[el('span',{text:pieces(paid.length)})]},paid.length?sheet(cols,paid.map(x=>paidRow(x,false)),{min:820,foot:paidFoot(paid,3)}):empty())]:[]),
   box('エリアごと',{tip:'確定した予約の金額と件数です。'+gstLine()},ranks(split(b=>makeParts.areaOf(b.address))))].filter(Boolean);
 }
 function bannerBox(r,own){
  const rows=bannerRows(r,view.from,view.to),out=rows.filter(x=>x.b),list=out.map(x=>x.b),nums=x=>[td(x.pressed.toLocaleString('en-AU')+'回'),td(pieces(x.list.length)),td(pieces(x.jobs.length)),td(money(x.revenue),'is-num is-strong')];
  const all={list:r.list,jobs:r.jobs,revenue:r.revenue,pressed:rows.reduce((n,x)=>n+x.pressed,0)};
  return listBox('バナー',{tip:'この媒体に載せる画像を、ここにしまいます。\n1枚ずつ、別のリンクが付きます。\n\n押した回数：お客様がリンクを開いた回数です。\n'+NO_BANNER+'：バナーのリンクを通らずに、この媒体から来た分です。\n\nリンクと貼るコードは、「リンク」で出せます。'+gstLine(),right:own?[button([icon('plus'),' 新規追加'],()=>bannerDialog(one),{class:'rough-side','aria-haspopup':'dialog'})]:[]},
   sheet([['画像','',62],['名前'],['大きさ','',102],['掲載先','',104],['状態','',86],['押した回数','is-num',80],['受付','is-num',75],['確定した予約','is-num',90],['予約の金額','is-num',99],['','',68],[...MORE_HEAD,56]],
    out.map(x=>el('tr',{},el('td',{},thumb(x.b,list)),named(x.b.name),td(sizeOf(x.b),''),named(x.b.place),el('td',{},stateOf(x.b)),nums(x),...bannerActs(own?x.b:null,x.b))),
    {min:960,empty:'バナーは未登録です。',foot:out.length?[el('tr',{class:'is-out'},el('td',{colspan:5,text:NO_BANNER}),nums(rows.at(-1)),el('td',{colspan:2})),el('tr',{},el('td',{colspan:5,text:'合計'}),nums(all),el('td',{colspan:2}))]:null}));
 }

 // --- CSV: what the tab shows ---
 const exGst=l=>l+(gstIncluded()?'（GST抜き）':''),csvName=c=>['revenue','cost','left','per','avg'].includes(c.k)?exGst(c.label):c.label;
 const fileName=t=>'広告媒体_'+t+'_'+view.from+'_'+view.to+'.csv';
 function booksCsv(){const r=rowFor(view.from,view.to),[,label]=LISTS.find(([k])=>k===view.list);return csvOf(fileName(mediumName(one)+'_'+label),[['受付日','受付番号','お客様','フラグ','サービス内容','状態',exGst('予約の金額'),...(tagged?['バナー']:one==='@other'?['お客様の回答']:[])],...listNow(r).map(b=>[slash(b.got),b.no,b.name,flagName(b.flag),b.service,listState(b).textContent,worthOf(b)?earned(b).toFixed(2):'',...(tagged?[bannerName(b)]:one==='@other'?[b.found]:[])]),...(sumNow(listNow(r))!=null?[['合計','','','','','',sumNow(listNow(r)).toFixed(2),...(tagged||one==='@other'?['']:[])]]:[])]);}
 function bannersCsv(){const r=rowFor(view.from,view.to),rows=bannerRows(r,view.from,view.to),line=(t,b,x)=>[t,b?sizeOf(b):'',b?.place||'',b?stateOf(b).textContent:'',x.pressed,x.list.length,x.jobs.length,x.revenue.toFixed(2)];
  return csvOf(fileName(mediumName(one)+'_バナー'),[['名前','大きさ','掲載先','状態','押した回数','受付','確定した予約',exGst('予約の金額')],...rows.map(x=>line(x.b?.name||NO_BANNER,x.b,x)),line('合計',null,{...r,pressed:rows.reduce((n,x)=>n+x.pressed,0)})]);}
 // Two files here: chosen as in 集計レポート's 概要.
 function csvDialog(){
  const files=[['バナーごとの成果',bannersCsv()],['予約の一覧（'+LISTS.find(([k])=>k===view.list)[1]+'）',booksCsv()]],urls=files.map(([,f])=>URL.createObjectURL(f.blob));
  const win=roughDialog('CSVを出力',el('div',{class:'rough-rep-exports'},files.map(([label,f],i)=>el('div',{class:'rough-rep-export'},el('span',{text:label}),documentLink(el('a',{class:'rough-link-button',download:f.name},icon('file-csv'),' '+f.name),urls[i])))),{width:640});
  win.addEventListener('close',()=>setTimeout(()=>urls.forEach(u=>URL.revokeObjectURL(u)),1e3),{once:true});
 }
 function csv(){
  const name=fileName,raw=v=>v==null?'':typeof v==='number'&&!Number.isInteger(v)?v.toFixed(2):v,cells=(cols,r)=>cols.map(c=>{const v=c.of(r);return c.k==='rate'?(v==null?'':(Math.round(v*1000)/10)+'%'):c.k==='roas'?(v==null?'':v.toFixed(1)):['revenue','cost','left','per','avg'].includes(c.k)?(v==null?'':v.toFixed(2)):raw(v);});
  if(one!=null)return tagged?button(['CSV',icon('chevron-down')],csvDialog,{class:'rough-side rough-rep-csv','aria-haspopup':'dialog','aria-label':'CSVを出力',title:'CSVを出力'}):csvLink(booksCsv());
  if(view.tab==='cost'){const paid=adPaid(view.from,view.to);return csvLink(csvOf(name('広告費'),[['支払日','媒体','支払先','メモ','領収書','払った金額',exGst('広告費')],...paid.map(x=>[slash(x.t),mediumName(x.ad),x.vendor,x.memo,x.receipt?'あり':'なし',x.sum.toFixed(2),x.net.toFixed(2)]),...(paid.length?[['合計','','','','',sum(paid,x=>x.sum).toFixed(2),sum(paid,x=>x.net).toFixed(2)]]:[])]));}
  if(view.tab==='said'){const cols=saidCols(),rows=saidRows();return csvLink(csvOf(name('お客様の回答'),[['回答',...cols.map(csvName)],...sorted(rows,cols).map(r=>[r.k,...cells(cols,r)]),...(rows.length?[['合計',...cells(cols,saidSum(rows))]]:[])]));}
  const now=adNumbers(view.from,view.to),cols=view.tab==='flow'?flowCols():COLS();
  return csvLink(csvOf(name(TABS.find(([k])=>k===view.tab)[1]),[['媒体',...cols.map(csvName)],...sorted(now.rows,cols).map(r=>[mediumName(r.k),...cells(cols,r)]),[SUM,...cells(cols,now)],[OUT,...cols.map(()=>'')],...answerRows(now.direct).map(r=>[mediumName(r.k),...cells(cols,r)])]));
 }
 function paint(){
  try{sessionStorage.setItem(KEPT,JSON.stringify(view));}catch{/* kept until reload */}
  const old=headCsv.querySelector('a');if(old)URL.revokeObjectURL(old.href);
  const tabs=switchGroup(TABS,one!=null?'':view.tab,v=>{view.tab=v;if(one!=null)location.hash=href({});else paint();},'広告媒体の分類');for(const b of tabs.children)b.dataset.label=b.textContent;
  const left=node.querySelector('.rx-scroll')?.scrollLeft||0;
  headTabs.replaceChildren(tabs);headCsv.replaceChildren(csv());
  bar.replaceChildren(periodPart());
  body.replaceChildren(...(one!=null?medium():({all,flow,cost,said})[view.tab]()));
  const scroll=node.querySelector('.rx-scroll');if(scroll&&left)scroll.scrollLeft=left;
 }
 node.append(bar,body);paint();
 const events=['rough-ads','rough-expenses','vendor-settings'];events.forEach(e=>addEventListener(e,paint));
 return {title:'広告媒体',titleIcon:'bullhorn',headBack:one!=null?headBack(href({}),'広告媒体'):null,headTip:headInfo('どの媒体から仕事が来ているかと、払った広告費が分かります。\n\n月の初めや、広告の請求書が来た時に使います。\n媒体の名前を押すと、その媒体だけの予約・広告費・バナーが見られます。','広告媒体の説明'),headerExtra:headTabs,headerCsv:headCsv,add:()=>openAdSpend(media().some(m=>m.key===one)?one:'',me),addLabel:'新規追加',node,refresh:paint,mount(){},dispose(){events.forEach(e=>removeEventListener(e,paint));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

import {headInfo,headBack} from './rough-head.js';
import {round2} from './rough-cents.js';
import {el,button,select,icon} from './elements.js';
import {toast,roughDialog,field,clipText,askDelete} from './rough-settings-view.js';
import {figures,rangeOf,before,staffShares,shareOf,saleDay} from './rough-reports-view.js';
import {money} from './rough-bookings-view.js';
import {workHref} from './rough-chores.js';
import {STAFF,workedBetween,staffAvatar} from './rough-staff.js';
import {hoursText as lengthOf} from './rough-shift-days.js';
import {listFace} from './rough-face.js';
import {TODAY} from './rough-assets.js';
import {TONE,key,moneyAxis,hero,panel,halves,shares,columns,wave,sheet,listBox,look,HEAT,KINDS,serviceColor as sharedColor,ring} from './rough-report-parts.js';
import {switchGroup,stepButtons,periodHeading,markSteps} from './rough-topbar.js';
import {partSwitch} from './rough-part-switch.js';
import {pickPeriod} from './rough-day-picker.js';
import {periodTitle} from './rough-period.js';
import {moreCell,MORE_HEAD,dayText,dateCell} from './rough-due-parts.js';
import {rowPress,pressText} from './rough-pick-text.js';
import {routeHash,parseRoute} from '../core/router.js';

// スタッフの成績: the staff side by side (順位), one person's page, and the contests.
// The numbers are 集計レポート's own (figures → staffShares: a team's booking is shared equally among its members) and
// 勤怠's 稼働時間 (workedBetween's real: the punches, as 集計レポート and 締め), never counted again here.
// Taken from: the original screen (the period's four choices at the top right, the first places with their pictures, the table under them),
// ServiceTitan's Technician Scorecards (a header sorts; a technician opens their own page: the picture and name, the numbers with the
// chosen one leading, the breakdown, the jobs, https://help.servicetitan.com/docs/technician-scorecards ) and Jobber's Team
// productivity (one line per person). A technician sees only their own numbers and their own place (ServiceTitan's mobile
// scorecard shows no one else's). The contests come from the original screen.
// Routes: /tech-team/leaderboard/ (順位; ?who=the person's ID opens their page), /contest/ (コンテスト); 担当スタッフ get their own page on each.
const hoursText=h=>h==null?'—':lengthOf(h);
const whole=v=>'$'+Math.round(v).toLocaleString('en-US');
const countText=n=>(Number.isInteger(n)?n:Math.round(n*10)/10)+'件';
// The numbers compared, in one place: the table's columns, the contests' choice and 自分の成績's tiles.
export const METRICS=[
 {k:'sales',label:'売上',of:r=>r.sum,text:v=>money(v),short:v=>whole(v),axis:moneyAxis,tip:'作業が完了した予約の売上（集計レポートの「スタッフ別」と同じ数字）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら半分ずつ）。'},
 {k:'done',label:'作業完了',of:r=>r.n,text:countText,short:countText,tip:'期間に作業が完了した予約の数。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件ずつ）。'},
 {k:'avg',label:'平均単価',of:r=>r.n?round2(r.sum/r.n):null,text:v=>v==null?'—':money(v),short:v=>whole(v||0),axis:moneyAxis,tip:'平均単価＝売上÷作業完了。'},
 {k:'hours',label:'稼働時間',of:r=>r.hours,text:hoursText,short:v=>Math.round(v)+'h',tip:'打刻の時間から、休憩を除いた時間です。\n集計レポートと勤怠管理の「稼働時間」と同じ数字です。\n打刻のない日と、勤務中の日は数えません。'},
];
const metric=k=>METRICS.find(m=>m.k===k)||METRICS[0];

// Each person who goes out to the sites (and anyone with finished work in the period), with their numbers.
export function scoreRows(from,to){
 const shares=new Map(staffShares(figures(from,to).done).map(r=>[r.name,r]));
 const names=[...new Set([...STAFF.map(p=>p.name),...shares.keys()])];
 const until=to<TODAY?to:TODAY;
 return names.map(name=>{const s=shares.get(name)||{n:0,sum:0,list:[]};return {name,...s,hours:from<=until?workedBetween(name,from,until,TODAY).real:0};});
}
// The places by one number, highest first; the same value has the same place (1, 2, 2, 4); nothing yet (0 or —) comes last with
// no place, as Housecall Pro's Tech Leaderboard lists only technicians with work in the period.
export function ranked(rows,k){
 const m=metric(k),v=r=>m.of(r);
 const list=[...rows].sort((a,b)=>(v(b)??-1)-(v(a)??-1)||a.name.localeCompare(b.name));
 return list.map(r=>({...r,rank:!v(r)?null:1+list.filter(x=>(v(x)??-1)>v(r)).length}));
}
const rankNode=n=>n==null?el('span',{class:'rough-sc-rank',text:'—'}):el('span',{class:'rough-sc-rank'+(n<=3?' is-top is-'+n:'')},el('i',{'aria-hidden':'true'}),n+'位');
// Words that open something when pressed and can still be taken by dragging or a double click.
const link=(text,press)=>pressText(el('span',{class:'rx-link',title:text,text}),press);
const person=(name,open)=>el('span',{class:'rx-who'},listFace(name),open?link(name,open):clipText(name));
const num=text=>el('td',{class:'is-num',text}),day=s=>el('td',{class:'rough-sc-day'},dateCell(s));

// --- Contests (kept in this browser tab, as the other samples are) ---
const CONTEST_STORE='sukimakun-preview-contests-1';
const CONTEST_SAMPLE=[
 {id:'C-1',name:'12月の作業完了コンテスト',from:'2026-12-01',to:'2026-12-31',k:'done',prize:'ギフトカード A$100'},
 {id:'C-2',name:'12月第1週の売上コンテスト',from:'2026-12-01',to:'2026-12-06',k:'sales',prize:'有給休暇 1日'},
 {id:'C-3',name:'新年の平均単価コンテスト',from:'2027-01-01',to:'2027-01-31',k:'avg',prize:'食事券 A$80'},
];
const contests=(()=>{try{return JSON.parse(sessionStorage.getItem(CONTEST_STORE))||structuredClone(CONTEST_SAMPLE);}catch{return structuredClone(CONTEST_SAMPLE);}})();
const keepContests=()=>{try{sessionStorage.setItem(CONTEST_STORE,JSON.stringify(contests));}catch{/* kept until reload */}};
const STATE={on:['開催中','is-on'],plan:['開始前','is-plan'],end:['終了','is-end']};
const stateOf=c=>c.from>TODAY?'plan':c.to<TODAY?'end':'on';
const stateNode=c=>{const [label,cls]=STATE[stateOf(c)];return el('span',{class:'rough-sc-state '+cls},el('i',{'aria-hidden':'true'}),label);};
// So far (開催中) or final (終了): counted to today, as the numbers above are.
const standings=c=>stateOf(c)==='plan'?[]:ranked(scoreRows(c.from,c.to),c.k);
const leaderOf=c=>{const top=standings(c).filter(r=>r.rank===1&&metric(c.k).of(r)>0);return top.length?top.map(r=>r.name).join('・'):'—';};
const newId=()=>'C-'+(1+Math.max(0,...contests.map(c=>Number(c.id.slice(2))||0)));

function contestDialog(c,draw){
 const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value||'';return x;};
 const name=input(c?.name,{placeholder:'例：1月の売上コンテスト'}),from=input(c?.from||TODAY,{type:'date'}),to=input(c?.to||'',{type:'date'}),prize=input(c?.prize,{placeholder:'例：ギフトカード A$100'});
 const k=select('順位の決め方',METRICS.map(m=>({value:m.k,label:m.label})),c?.k||'sales',()=>{});
 const fn=field('コンテスト名',name,600),ff=field('開始日',from,292),ft=field('終了日',to,292),fk=field('順位の決め方',k,292,null,METRICS.map(m=>m.label+'：'+m.tip.split('\n')[0]).join('\n')),fp=field('賞品',prize,292,null,'空のままでも登録できます。\n担当スタッフの「スタッフの成績」の「参加中のコンテスト」に、そのまま出ます。');
 roughDialog(c?'コンテストを編集':'新規追加',el('div',{class:'rough-form'},fn,el('div',{class:'root-setting-row'},ff,ft),el('div',{class:'root-setting-row'},fk,fp)),
  {width:600,saveLabel:c?'保存':'追加',tip:'期間の中で、選んだ数字の多い順に順位が付きます。\n数字は「順位」と同じ数え方で、毎日自動で変わります。\n\n担当スタッフには、自分の数字と自分の順位だけが出ます（ほかの人の数字は出ません）。',onSave(){
  for(const f of [fn,ff,ft])f.setError('');
  if(!name.value.trim()){fn.setError('コンテスト名を入れてください。');name.focus();return '入力を確認してください。';}
  if(!from.value){ff.setError('開始日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){ft.setError(to.value?'終了日は開始日より後にしてください。':'終了日を選んでください。');to.focus();return '入力を確認してください。';}
  const v={name:name.value.trim(),from:from.value,to:to.value,k:k.value,prize:prize.value.trim()};
  if(c)Object.assign(c,v);else contests.push({id:newId(),...v});
  keepContests();draw();toast(c?'コンテストを保存しました':'追加しました');}});
}
function standingsDialog(c){
 const m=metric(c.k),list=standings(c);
 const body=list.length?sheet([['順位','',84],['スタッフ'],[m.label,'is-num',150]],list.map(r=>el('tr',{},el('td',{},rankNode(r.rank)),el('td',{},person(r.name)),num(m.text(m.of(r))))))
  :el('p',{class:'rough-sc-empty',text:'開始前'});
 roughDialog(c.name,el('div',{class:'rough-form rough-rx'},el('dl',{class:'rough-sc-facts'},el('dt',{text:'期間'}),el('dd',{text:dayText(c.from)+'〜'+dayText(c.to)}),el('dt',{text:'順位の決め方'}),el('dd',{text:m.label}),el('dt',{text:'賞品'}),el('dd',{text:c.prize||'—'})),body),
  {width:560,tip:(stateOf(c)==='on'?'開催中のため、今日までの数字です。\n終了日まで毎日変わります。\n\n':stateOf(c)==='plan'?'開始日から順位が付きます。\n\n':'')+m.label+'：\n'+m.tip});
}

// --- The period: one for the whole section, kept while moving between 順位 and a person ---
// 週・月・四半期・年, the original screen's four; ← → move by the length chosen.
const SPANS=[['week','週'],['month','月'],['quarter','四半期'],['year','年']],NOW_WORD={week:'今週',month:'今月',quarter:'今の四半期',year:'今年'};
const period={k:'month',day:TODAY};
const partsOf=d=>{const [y,m,x]=d.split('-').map(Number);return [y,m-1,x];},ymd=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
function spanAt(k,d){
 const [y,m,x]=partsOf(d);
 if(k==='week'){const [a]=rangeOf('week'),n=Math.floor((Date.parse(d)-Date.parse(a))/(7*864e5)),[p,q,r]=partsOf(a);return [ymd(p,q,r+7*n),ymd(p,q,r+7*n+6)];}
 if(k==='year')return [ymd(y,0,1),ymd(y,11,31)];
 const first=k==='quarter'?m-m%3:m;return [ymd(y,first,1),ymd(y,first+(k==='quarter'?3:1),0)];
}
const range=()=>spanAt(period.k,period.day),was=()=>before(period.k,...range());
function titleOf(k,from,to){
 const [y,m]=partsOf(from),[,n]=partsOf(to);
 return k==='week'?periodTitle(from,to):k==='year'?y+'年':(y===partsOf(TODAY)[0]?'':y+'年')+(m+1)+'月'+(k==='quarter'?'〜'+(n+1)+'月':'');
}
function periodBar(paint){
 const [from,to]=range(),word=el('span',{text:titleOf(period.k,from,to)}),go=d=>{period.day=d;paint();};
 const head=periodHeading(word,()=>pickPeriod({under:head,at:()=>new Date((TODAY>=from&&TODAY<=to?TODAY:from)+'T12:00'),today:TODAY,
  isShown:d=>{const k=ymd(d.getFullYear(),d.getMonth(),d.getDate());return k>=from&&k<=to;},pick:d=>go(ymd(d.getFullYear(),d.getMonth(),d.getDate())),now:()=>({word:NOW_WORD[period.k],at:new Date(TODAY+'T12:00')})}));
 head.setAttribute('aria-label','期間を選ぶ：'+word.textContent);head.title=word.textContent;
 const step=n=>{if(!n)return go(TODAY);const [y,m,d]=partsOf(from);go(period.k==='week'?ymd(y,m,d+7*n):ymd(y,m+n*{month:1,quarter:3,year:12}[period.k],1));};
 const [back,now,next]=stepButtons(step,NOW_WORD[period.k]);markSteps(head,back,next);
 // Another length keeps to today while today is in the period shown.
 const length=partSwitch(SPANS,period.k,k=>{if(TODAY>=from&&TODAY<=to)period.day=TODAY;else period.day=from;period.k=k;paint();},'期間の長さ');
 return el('div',{class:'rx-bar'},el('div',{class:'rx-ctl'},head,back,next,now),el('span',{class:'rx-ends'},length));
}
// ▲ 13% against the period before, as 集計レポート says it; '' where there is nothing to set it against.
const moveOf=(now,old)=>{const p=old?Math.round(((now||0)-old)/old*100):0;return old?(p>0?'▲ ':p<0?'▼ ':'± ')+Math.abs(p)+'%':'';};
const wasName=()=>{const [from,to]=was();return titleOf(period.k,from,to);};

const pageOf=name=>routeHash(parseRoute(location.hash).role,'/tech-team/leaderboard/',new URLSearchParams({rough:'1',who:STAFF.find(p=>p.name===name)?.id||name}));
// 順位 and a person share one route (only ?who= differs), so the app does not take it for another screen: from the top here,
// the place in the list kept for Back (backInPlace).
const openPerson=name=>{history.replaceState({...history.state,roughTop:document.scrollingElement.scrollTop},'');addEventListener('hashchange',()=>{for(const box of [document.scrollingElement,document.querySelector('#app')])if(box)box.scrollTop=0;},{once:true});location.hash=pageOf(name);};
// The staff side by side by one number, the most first, with the picture and the first name. 20 people fit 13 inches. then: the same
// people in the period before, only once the period shown is over (a few days beside a whole month would say nothing).
function staffBars(list,m,then){
 const old=then&&new Map(then.map(r=>[r.name,m.of(r)||0]));
 return columns(list.map(r=>({name:r.name,value:m.of(r),text:m.short(m.of(r)),full:m.text(m.of(r)),on:r.rank===1,parts:lead==='hours'||lead==='avg'?null:serviceParts(r).map(p=>({value:lead==='sales'?p.value:p.n,color:p.color,label:p.label})),was:old?old.get(r.name)||0:null,wasText:old?.get(r.name)?m.text(old.get(r.name)):'—',foot:[staffAvatar(r.name,28),el('small',{text:r.name.split(' ')[0]})],
  open:()=>openPerson(r.name),cls:'rough-sc-bar',title:r.name+' '+m.text(m.of(r))})),{height:206,axis:m.axis||m.short,nowName:titleOf(period.k,...range()),wasName:wasName()});
}

let lead='sales',dir='desc';
// The table by the number chosen, either way; the places and the chart stay the highest first. No number (—) comes last both ways.
const inOrder=(list,m)=>dir==='desc'?list:[...list].sort((a,b)=>{const x=m.of(a),y=m.of(b);return x==null&&y==null?0:x==null?1:y==null?-1:x-y;});
function boardView(){
 const node=el('div',{class:'rough-sc-page rough-rx'}),body=el('div',{class:'rough-rep-body'});
 const totals=(from,to,rows)=>{const done=figures(from,to).done,sum=figures(from,to).workSales;return {n:done.length,sum,hours:rows.reduce((n,r)=>n+(r.hours||0),0)};};
 function paint(){
  const [from,to]=range(),rows=scoreRows(from,to),old=was(),now=totals(from,to,rows),oldRows=scoreRows(...old),then=totals(...old,oldRows),list=ranked(rows,lead),m=metric(lead),set=k=>{if(k!==lead)dir='desc';lead=k;paint();};
  const cells=METRICS.map(x=>({k:x.k,label:x.label,value:x.text(x.of(now)),move:moveOf(x.of(now),x.of(then)),sub:wasName()+' '+(x.of(then)?x.short(x.of(then)):'—')}));
  const shown=list.filter(r=>r.rank);
  const over=to<TODAY&&oldRows.some(r=>m.of(r)),chart=panel('スタッフ別の'+m.label,{right:[...(look()==='2'&&lead!=='hours'?[key(serviceKey(list))]:[]),...(over&&shown.length&&look()==='1'?[key([[titleOf(period.k,from,to),HEAT[1]],[wasName(),'#dfe4e8']])]:[])],tip:m.tip+'\n\n棒を押すと、その人の成績が開きます。\n\n期間の途中でも、前の期間は全部の日の数字です。'},shown.length?staffBars(shown,m,over?oldRows:null):el('p',{class:'rx-empty',text:'この期間の記録はありません。'}));
  const th=x=>{const on=lead===x.k,way=!on?'none':dir==='asc'?'ascending':'descending';
   return [el('th',{scope:'col',class:'is-num rough-sort-th'+(on?' is-sorted':''),'aria-sort':way},button([x.label,el('span',{class:'rough-sort-mark is-'+(way==='ascending'?'up':'down'),'aria-hidden':'true'})],()=>{dir=on&&dir==='desc'?'asc':'desc';lead=x.k;paint();},{class:'sort-button',title:x.label+'で並べ替え'})),'',160];};
  const table=sheet([['順位','',92],['スタッフ'],...METRICS.map(th)],inOrder(list,m).map(r=>el('tr',{class:'rough-sc-row',onclick:e=>{if(!e.target.closest('a,button'))openPerson(r.name);}},
    el('td',{},rankNode(r.rank)),el('td',{},person(r.name,()=>openPerson(r.name))),...METRICS.map(x=>el('td',{class:'is-num'+(x.k===lead?' is-strong':''),text:x.text(x.of(r))})))),
   {min:860,foot:el('tr',{},el('td',{text:'合計'}),el('td',{text:list.length+'人'}),...METRICS.map(x=>num(x.text(x.of(now)))))});
  body.replaceChildren(hero(cells,lead,set,chart),el('article',{class:'rx-box rx-list'},table));
  node.replaceChildren(periodBar(paint),body);
 }
 paint();node.redraw=paint;
 return node;
}

// The numbers of one person in one period.
const rowOf=(name,from,to)=>scoreRows(from,to).find(r=>r.name===name)||{name,n:0,sum:0,list:[],hours:0};
// Their 売上 by service. Each is rounded to the cent, so the largest takes the cents left and they add up to the person's 売上.
function serviceParts(r){
 const list=[...new Set(r.list.map(b=>b.service))].map(service=>{const mine=r.list.filter(b=>b.service===service),x=staffShares(mine).find(y=>y.name===r.name);return {label:service,value:x.sum,n:x.n};}).sort((a,b)=>b.value-a.value);
 if(list.length)list[0].value=round2(list[0].value+r.sum-list.reduce((n,x)=>n+x.value,0));
 return list.map((x,i)=>({...x,text:money(x.value),side:countText(x.n),color:serviceColor(x.label)}));
}
// No blue in the charts (フィードバック53番): the third of the shared colours is a dark grey here.
const serviceColor=s=>{const c=sharedColor(s);return c===KINDS[2]?'#3F4447':c;};
const serviceKey=list=>[...new Set(list.flatMap(r=>r.list.map(b=>b.service)))].map(s=>[s.replace('の取り外し・取り付け','').replace(' 2寝室',''),serviceColor(s)]);
// One person's page: the numbers with their place, the months, the services, the bookings behind them. own: 担当スタッフ's own page
// (the place is only their own; nobody else's name or number is on it).
function personView(name,own){
 const node=el('div',{class:'rough-sc-page rough-rx'}),body=el('div',{class:'rough-rep-body'}),role=parseRoute(location.hash).role;let k='sales';
 function paint(){
  const [from,to]=range(),all=scoreRows(from,to),r=all.find(x=>x.name===name)||rowOf(name,from,to),then=rowOf(name,...was()),m=metric(k);
  const cells=METRICS.map(x=>{const place=ranked(all,x.k).find(y=>y.name===name)?.rank;
   return {k:x.k,label:x.label,period:place?all.length+'人中 '+place+'位':'',value:x.text(x.of(r)),move:moveOf(x.of(r),x.of(then)),sub:wasName()+' '+(x.of(then)?x.short(x.of(then)):'—')};});
  // The six months up to the one shown (a longer period: up to its last month so far).
  const [y,mm]=partsOf(to<TODAY?to:TODAY>=from?TODAY:from),months=[5,4,3,2,1,0].map(i=>[ymd(y,mm-i,1),ymd(y,mm-i+1,0)]);
  const bars=wave(months.map(([a,b])=>{const v=m.of(rowOf(name,a,b))||0;return {label:titleOf('month',a,b),value:v||null,text:v?m.short(v):'—',title:v?m.text(v):'—',on:a<=to&&b>=from,parts:k==='sales'||k==='n'?serviceParts(rowOf(name,a,b)).map(p=>({label:p.label,color:p.color,value:k==='sales'?p.value:p.n})):null};}),{axis:m.axis||m.short,height:262});
  const parts=serviceParts(r),jobs=[...r.list].sort((a,b)=>saleDay(a)<saleDay(b)?1:-1);
  const who=el('div',{class:'rough-sc-who'},staffAvatar(name,36),el('h2',{text:name}));
  const lit=months.some(([a,b])=>a<=to&&b>=from&&m.of(rowOf(name,a,b))),orange=!lit?'':'\n\n'+(period.k==='month'?'オレンジは、上で選んだ月の数字です。':period.k==='week'?'オレンジは、上で選んだ週がある月の、1か月分の数字です。':'オレンジは、上で選んだ期間の中で、一番新しい月の数字です。');
  const strip=hero(cells,k,v=>{k=v;paint();},halves(panel('月ごとの'+m.label,{tip:m.tip+orange}, bars),
   panel('サービスごとの売上',{},parts.length?ring(parts,{total:money(r.sum),word:'合計'}):el('p',{class:'rx-empty',text:'この期間の記録はありません。'}))));
  strip.prepend(who);
  const list=listBox('作業が完了した予約',{right:[el('span',{text:jobs.length+'件'})],tip:(own?'自分の売上':'この人の売上')+'＝予約の売上÷割り当てた人数\n\nチームの予約は、同じ割合に分けます。'},
   sheet([['受付番号','',136],['作業日','',112],['お客様'],['サービス内容'],['割り当て','',150],[own?'自分の売上':'この人の売上','is-num',130]],jobs.map(b=>el('tr',{},el('td',{},link(b.no,()=>{location.hash=workHref(role,b.no);})),day(saleDay(b)),el('td',{},clipText(b.name)),el('td',{},clipText(b.service)),el('td',{},clipText(b.staff)),el('td',{class:'is-num is-strong',text:money(shareOf(b,r.name))}))),{min:860}));
  body.replaceChildren(strip,list,...(own?[myContests(name)]:[]));
  node.replaceChildren(periodBar(paint),body);
 }
 paint();node.redraw=paint;
 return node;
}
// 担当スタッフ: the contests going on or to come, with their own number and place.
function myContests(me){
 const shown=contests.filter(c=>stateOf(c)!=='end').sort((a,b)=>a.from.localeCompare(b.from));
 return listBox('参加中のコンテスト',{right:[el('span',{text:shown.length+'件'})]},sheet([['開始日','',106],['終了日','',98],['状態','is-mid',102],['コンテスト名'],['順位の決め方','',90],['自分の数字','is-num',88],['自分の順位','',78],['賞品','',162]],
  shown.map(c=>{const r=standings(c).find(x=>x.name===me),m=metric(c.k);return el('tr',{},day(c.from),day(c.to),el('td',{class:'is-mid'},stateNode(c)),el('td',{},clipText(c.name)),el('td',{text:m.label}),num(r?m.text(m.of(r)):'—'),el('td',{},rankNode(r?.rank??null)),el('td',{},clipText(c.prize||'—')));}),{min:900,empty:'開催中・開始前のコンテストはありません。'}));
}

function contestList(){
 const body=el('div',{class:'rough-rep-body'}),node=el('div',{class:'rough-sc-page rough-rx'},body),order={on:0,plan:1,end:2};
 const acts=c=>[{text:'編集',fn:()=>contestDialog(c,paint)},{text:'削除',fn:async()=>{if(!await askDelete(c.name,'',null,'コンテスト'))return;contests.splice(contests.indexOf(c),1);keepContests();paint();toast('コンテストを削除しました');}}];
 function paint(){
  const list=[...contests].sort((a,b)=>order[stateOf(a)]-order[stateOf(b)]||b.from.localeCompare(a.from));
  body.replaceChildren(listBox('コンテスト',{right:[el('span',{text:list.length+'件'})]},sheet([['開始日','',106],['終了日','',98],['状態','is-mid',102],['コンテスト名'],['順位の決め方','',90],['1位','',102],['賞品','',154],[...MORE_HEAD,72]],
   list.map(c=>el('tr',{class:'rough-sc-row',...rowPress(()=>standingsDialog(c))},day(c.from),day(c.to),el('td',{class:'is-mid'},stateNode(c)),el('td',{},link(c.name,()=>standingsDialog(c))),el('td',{text:metric(c.k).label}),el('td',{},clipText(leaderOf(c))),el('td',{},clipText(c.prize||'—')),moreCell(c.name,acts(c)))),
   {min:900,empty:'コンテストはありません。'})));
 }
 paint();node.redraw=paint;
 return {node,add:()=>contestDialog(null,paint)};
}

const TABS=[['/tech-team/leaderboard/','順位'],['/contest/','コンテスト']];
const HEAD_TIP='スタッフごとの売上・作業完了・平均単価・稼働時間を比べる画面です。\n\n名前を押すと、その人の月ごとの動きと、終えた予約が見られます。\n\n期間を決めて競う時は「コンテスト」を使います。';
const OWN_TIP='自分の売上・作業完了・平均単価・稼働時間と、自分の順位を見る画面です。\n\nほかの人の数字は出ません。';
export function roughScoresView(me='',role='company_admin',query=new URLSearchParams()){
 const path=location.hash.replace(/^#[a-z_]*/,'').split('?')[0],own=role==='technician';
 const node=el('section',{class:'bookings-content rough-tool rough-sc'});
 let inner,add=null,tabs=null,back=null;
 if(own)inner=personView(me,true);
 else{
  const tab=path==='/contest/'?'/contest/':'/tech-team/leaderboard/',asked=tab==='/contest/'?'':query.get('who');
  // The section's own switch stands in the page's head, as on 集計レポート.
  const seg=switchGroup(TABS,tab,route=>{location.hash=routeHash(role,route,new URLSearchParams({rough:'1'}));},'スタッフの成績の分類');for(const b of seg.children)b.dataset.label=b.textContent;
  tabs=el('div',{class:'rough-rep-headtabs'},seg);
  if(asked)back=headBack(routeHash(role,'/tech-team/leaderboard/',new URLSearchParams({rough:'1'})),'スタッフの成績');
  if(tab==='/contest/'){const c=contestList();inner=c.node;add=c.add;}else inner=asked?personView(STAFF.find(p=>p.id===asked)?.name||asked,false):boardView();
 }
 node.append(inner);
 const redraw=()=>inner.redraw(),events=['vendor-settings','rough-shifts','rough-staff'];events.forEach(e=>addEventListener(e,redraw));
 return {title:'スタッフの成績',titleIcon:own?'trophy':'medal',menu:own?'':'/tech-team/leaderboard/',headBack:back,headTip:headInfo(own?OWN_TIP:HEAD_TIP,'スタッフの成績の説明'),headerExtra:tabs,node,refresh:redraw,add,addLabel:'新規追加',mount(){},dispose(){events.forEach(e=>removeEventListener(e,redraw));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

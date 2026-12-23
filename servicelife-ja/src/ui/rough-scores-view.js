import {el,button,icon,select} from './elements.js';
import {toast,roughDialog,field,clipText,infoTip,askDelete} from './rough-settings-view.js';
import {figures,rangeOf,staffShares,shareOf} from './rough-reports-view.js';
import {money,bookingHref} from './rough-bookings-view.js';
import {STAFF,workedBetween} from './rough-staff.js';
import {hoursText as lengthOf} from './rough-shift-days.js';
import {listFace} from './rough-face.js';
import {TODAY} from './rough-assets.js';
import {countCards} from './rough-cards.js';
import {routeHash} from '../core/router.js';

// Rough of スタッフの成績: スタッフ別の実績順位・業績コンテスト・自分のコンテスト成績 in one section (2026-12-15 本人「使えそうなやつは…統合」).
// The numbers are 集計レポート's own (figures → staffShares: a team's booking is shared equally among its members) and
// 勤怠's worked hours (workedBetween), never counted again here.
// As the large products show them: Housecall Pro's Tech Leaderboard (one row per technician: Revenue, Job count, Average ticket…),
// ServiceTitan's Technician Scorecards (a row per technician, a column header sorts, a technician opens their own scorecard) and
// Jobber's Team productivity (Visits, Job revenue, time tracked). A technician sees only their own numbers and their own place
// (ServiceTitan's mobile scorecard shows no one else's). None of them has contests; the original screen's contest is kept
// in the same numbers: a name, a period, the number to compete on and the prize.
// Routes: /tech-team/leaderboard/ (順位), /contest/ (コンテスト) for 会社管理者; /my-contest/ (自分の成績) for 担当スタッフ.
const ymdSlash=s=>s?s.replaceAll('-','/'):'—';
const hoursText=h=>h==null?'—':lengthOf(h);
const countText=n=>(Number.isInteger(n)?n:Math.round(n*10)/10)+'件';
// The numbers compared, in one place: the table's columns, the contests' choice and 自分の成績's tiles.
export const METRICS=[
 {k:'sales',label:'売上',of:r=>r.sum,text:v=>money(v),tip:'作業終了した予約の売上（集計レポートの「スタッフ別の売上」と同じ数字）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら半分ずつ）。'},
 {k:'done',label:'作業終了',of:r=>r.n,text:countText,tip:'期間に作業終了した予約の数。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件ずつ）。'},
 {k:'avg',label:'平均単価',of:r=>r.n?Math.round(r.sum/r.n*100)/100:null,text:v=>v==null?'—':money(v),tip:'平均単価＝売上÷作業終了。'},
 {k:'hours',label:'稼働時間',of:r=>r.hours,text:hoursText,tip:'勤怠管理と同じ数え方です。\n打刻がある日は打刻の時間（無給の休憩を除く）、ない日はシフトの時間。\n今日より後の日は数えません。'},
];
const metric=k=>METRICS.find(m=>m.k===k)||METRICS[0];
const PERIODS=[['30','過去30日'],['week','今週'],['lastweek','先週'],['month','今月'],['lastmonth','先月'],['quarter','今の四半期'],['year','今年']];

// Each person who goes out to the sites (and anyone with finished work in the period), with their numbers.
export function scoreRows(from,to){
 const shares=new Map(staffShares(figures(from,to).done).map(r=>[r.name,r]));
 const names=[...new Set([...STAFF.map(p=>p.name),...shares.keys()])];
 const until=to<TODAY?to:TODAY;
 return names.map(name=>{const s=shares.get(name)||{n:0,sum:0,list:[]};return {name,...s,hours:from<=until?workedBetween(name,from,until,TODAY).hours:0};});
}
// The places by one number, highest first; the same value has the same place (1, 2, 2, 4); nothing yet (0 or —) comes last with
// no place, as Housecall Pro's Tech Leaderboard lists only technicians with work in the period.
export function ranked(rows,k){
 const m=metric(k),v=r=>m.of(r);
 const list=[...rows].sort((a,b)=>(v(b)??-1)-(v(a)??-1)||a.name.localeCompare(b.name));
 return list.map(r=>({...r,rank:!v(r)?null:1+list.filter(x=>(v(x)??-1)>v(r)).length}));
}
const rankNode=n=>n==null?el('span',{class:'rough-sc-rank',text:'—'}):el('span',{class:'rough-sc-rank'+(n<=3?' is-top is-'+n:'')},el('i',{'aria-hidden':'true'}),n+'位');
const person=name=>el('span',{class:'rough-sc-person'},listFace(name),clipText(name));

// --- Contests (kept in this browser tab, as the other samples are) ---
const CONTEST_STORE='sukimakun-preview-contests-1';
const CONTEST_SAMPLE=[
 {id:'C-1',name:'12月の作業終了コンテスト',from:'2026-12-01',to:'2026-12-31',k:'done',prize:'ギフトカード A$100'},
 {id:'C-2',name:'12月第1週の売上コンテスト',from:'2026-12-01',to:'2026-12-06',k:'sales',prize:'有給休暇 1日'},
 {id:'C-3',name:'新年の平均単価コンテスト',from:'2027-01-01',to:'2027-01-31',k:'avg',prize:'食事券 A$80'},
];
const contests=(()=>{try{return JSON.parse(sessionStorage.getItem(CONTEST_STORE))||structuredClone(CONTEST_SAMPLE);}catch{return structuredClone(CONTEST_SAMPLE);}})();
const keepContests=()=>{try{sessionStorage.setItem(CONTEST_STORE,JSON.stringify(contests));}catch{/* kept until reload */}};
const STATE={on:['開催中','is-on'],plan:['予定','is-plan'],end:['終了','is-end']};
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
 const fn=field('コンテスト名',name,600),ff=field('開始日',from,292),ft=field('終了日',to,292),fk=field('順位の決め方',k,292,null,METRICS.map(m=>m.label+'：'+m.tip.split('\n')[0]).join('\n')),fp=field('賞品',prize,292,null,'空のままでも登録できます。\n担当スタッフの「自分の成績」に、そのまま出ます。');
 roughDialog(c?'コンテストを編集':'コンテストを追加',el('div',{class:'rough-form'},fn,el('div',{class:'root-setting-row'},ff,ft),el('div',{class:'root-setting-row'},fk,fp)),
  {width:600,saveLabel:c?'保存':'追加',tip:'期間の中で、選んだ数字の多い順に順位が付きます。\n数字は順位のタブと同じ数え方で、毎日自動で変わります。\n\n担当スタッフには、自分の数字と自分の順位だけが出ます（ほかの人の数字は出ません）。',onSave(){
  for(const f of [fn,ff,ft])f.setError('');
  if(!name.value.trim()){fn.setError('コンテスト名を入れてください。');name.focus();return '入力を確認してください。';}
  if(!from.value){ff.setError('開始日を選んでください。');from.focus();return '入力を確認してください。';}
  if(!to.value||to.value<from.value){ft.setError(to.value?'終了日は開始日より後にしてください。':'終了日を選んでください。');to.focus();return '入力を確認してください。';}
  const v={name:name.value.trim(),from:from.value,to:to.value,k:k.value,prize:prize.value.trim()};
  if(c)Object.assign(c,v);else contests.push({id:newId(),...v});
  keepContests();draw();toast(c?'コンテストを保存しました':'コンテストを追加しました');}});
}
function standingsDialog(c){
 const m=metric(c.k),list=standings(c);
 const body=list.length?el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table rough-sc-mini'},
  el('thead',{},el('tr',{},el('th',{scope:'col',class:'rough-sc-c-rank',text:'順位'}),el('th',{scope:'col',text:'スタッフ'}),el('th',{scope:'col',class:'rough-sc-c-num is-num',text:m.label}))),
  el('tbody',{},list.map(r=>el('tr',{},el('td',{},rankNode(r.rank)),el('td',{},person(r.name)),el('td',{class:'is-num',text:m.text(m.of(r))}))))))
  :el('p',{class:'rough-sc-empty',text:'まだ始まっていません。開始日（'+ymdSlash(c.from)+'）から順位が付きます。'});
 roughDialog(c.name,el('div',{class:'rough-form'},el('dl',{class:'rough-sc-facts'},el('dt',{text:'期間'}),el('dd',{text:ymdSlash(c.from)+'〜'+ymdSlash(c.to)}),el('dt',{text:'順位の決め方'}),el('dd',{text:m.label}),el('dt',{text:'賞品'}),el('dd',{text:c.prize||'—'})),body),
  {width:560,tip:stateOf(c)==='on'?'開催中のため、今日までの数字です。\n終了日まで毎日変わります。\n\n'+m.label+'：'+m.tip:m.label+'：'+m.tip});
}

// One person's scorecard: their numbers and the finished bookings behind them (ServiceTitan opens a technician's own scorecard).
function personDialog(r,from,to,all){
 const tiles=METRICS.map(m=>{const place=ranked(all,m.k).find(x=>x.name===r.name)?.rank;
  return el('div',{class:'rough-sc-tile'},el('small',{text:m.label}),el('strong',{text:m.text(m.of(r))}),el('span',{text:place?all.length+'人中 '+place+'位':'—'}));});
 const list=[...r.list].sort((a,b)=>a.at<b.at?1:-1);
 roughDialog(r.name+'の成績',el('div',{class:'rough-form'},el('p',{class:'rough-sc-span',text:ymdSlash(from)+'〜'+ymdSlash(to)}),el('div',{class:'rough-sc-tiles'},tiles),
  el('h3',{class:'rough-sc-sub',text:'作業終了した予約（'+list.length+'件）'}),
  list.length?el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table rough-sc-jobs'},el('thead',{},el('tr',{},['受付番号','作業日','お客様','この人の売上'].map((t,i)=>el('th',{scope:'col',class:['rough-sc-c-no','rough-sc-c-day','','rough-sc-c-num is-num'][i],text:t})))),
   el('tbody',{},list.map(b=>el('tr',{},el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{class:'rough-sc-day',text:ymdSlash(b.at.slice(0,10))}),el('td',{},clipText(b.name)),el('td',{class:'is-num',text:money(shareOf(b))}))))))
   :el('p',{class:'rough-sc-empty',text:'この期間に作業終了した予約はありません。'})),
  {width:640,tip:'順位は、この期間のほかのスタッフと比べた順番です。\nこの人の売上＝予約の売上÷割り当てた人数（チームの予約は同じ割合に分けます）。'});
}

const periodState={k:'30'};
function periodPick(paint){
 const range=el('span',{class:'rough-sc-span'});
 const pick=select('期間',PERIODS.map(([value,label])=>({value,label})),periodState.k,v=>{periodState.k=v;paint();});
 return {node:el('span',{class:'rough-sc-period'},pick,range),range:()=>{const [from,to]=rangeOf(periodState.k);range.textContent=ymdSlash(from)+'〜'+ymdSlash(to);return [from,to];}};
}

function boardView(){
 const node=el('div',{class:'rough-sc-board'}),tbody=el('tbody'),head=el('tr'),count=el('div',{class:'count',role:'status'});
 let sort='sales';
 const period=periodPick(()=>paint());
 function paint(){
  const [from,to]=period.range(),all=scoreRows(from,to),list=ranked(all,sort);
  head.replaceChildren(el('th',{scope:'col',class:'rough-sc-c-rank',text:'順位'}),el('th',{scope:'col',text:'スタッフ'}),
   ...METRICS.map(m=>el('th',{scope:'col',class:'rough-sc-c-num is-num','aria-sort':sort===m.k?'descending':'none'},
    button([m.label,icon(sort===m.k?'sort-down':'sort')],()=>{sort=m.k;paint();},{class:'rough-sc-sort'+(sort===m.k?' is-on':''),title:m.label+'の多い順'}))));
  tbody.replaceChildren(...list.map(r=>el('tr',{onclick:e=>{if(!e.target.closest('a,button'))personDialog(r,from,to,all);}},
   el('td',{},rankNode(r.rank)),el('td',{},person(r.name)),
   ...METRICS.map(m=>el('td',{class:'is-num'+(sort===m.k?' is-sorted':''),text:m.text(m.of(r))})))));
  count.textContent='全'+list.length+'人';
 }
 node.append(el('div',{class:'filters rough-sc-filters'},period.node,infoTip('登録したスタッフが、全員並びます。\n見出しを押すと、その数字の多い順に並べ替えます。\n行を押すと、その人の成績と、作業終了した予約が開きます。\n\n'+METRICS.map(m=>m.label+'：'+m.tip.replaceAll('\n','')).join('\n'),'順位の説明')),
  el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table'},el('thead',{},head),tbody)),el('div',{class:'rough-bk-foot'},count));
 paint();node.redraw=paint;
 return node;
}

function contestList(){
 const node=el('div',{class:'rough-sc-contests'}),tbody=el('tbody'),count=el('div',{class:'count',role:'status'});
 const order={on:0,plan:1,end:2};
 function paint(){
  const list=[...contests].sort((a,b)=>order[stateOf(a)]-order[stateOf(b)]||b.from.localeCompare(a.from));
  tbody.replaceChildren(...list.map(c=>el('tr',{onclick:e=>{if(!e.target.closest('button,a'))standingsDialog(c);}},
   el('td',{class:'rough-sc-day',text:ymdSlash(c.from)}),el('td',{class:'rough-sc-day',text:ymdSlash(c.to)}),el('td',{},stateNode(c)),
   el('td',{},button(clipText(c.name),()=>standingsDialog(c),{class:'rough-link-text rough-sc-name'})),el('td',{text:metric(c.k).label}),
   el('td',{},clipText(leaderOf(c))),el('td',{},clipText(c.prize||'—')),
   el('td',{},el('div',{class:'rough-actions'},button(icon('edit'),()=>contestDialog(c,paint),{class:'rough-icon-button','aria-label':'コンテストを編集',title:'コンテストを編集'}),
    button(icon('trash'),async()=>{if(!await askDelete(c.name,'',null,'コンテスト'))return;contests.splice(contests.indexOf(c),1);keepContests();paint();toast('コンテストを削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':'コンテストを削除',title:'コンテストを削除'}))))));
  if(!list.length)tbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'コンテストはありません。右上の「コンテストを追加」で作ります。'})));
  count.textContent='全'+list.length+'件';
 }
 const COLS=[['開始日','rough-sc-c-day'],['終了日','rough-sc-c-day'],['状態','rough-sc-c-state'],['コンテスト名',''],['順位の決め方','rough-sc-c-k'],['1位','rough-sc-c-top'],['賞品','rough-sc-c-prize'],['','rough-sc-c-act']];
 node.append(el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table'},el('thead',{},el('tr',{},COLS.map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),tbody)),el('div',{class:'rough-bk-foot'},count));
 paint();node.redraw=paint;
 return {node,add:()=>contestDialog(null,paint)};
}

// 担当スタッフ: their own numbers and their place only (no one else's numbers), and the contests they are in.
function mineView(me){
 const node=el('div',{class:'rough-sc-mine is-cards'}),tiles=el('div',{class:'dashboard-kpis'}),jobs=el('div'),cbody=el('tbody');
 const period=periodPick(()=>paint());
 function paint(){
  const [from,to]=period.range(),all=scoreRows(from,to),mine=all.find(r=>r.name===me)||{name:me,n:0,sum:0,list:[],hours:0};
  countCards(tiles,METRICS.map(m=>{const place=ranked(all,m.k).find(x=>x.name===me)?.rank;
   return {label:m.label+(place?'（'+all.length+'人中 '+place+'位）':''),value:m.text(m.of(mine))};}));
  const list=[...mine.list].sort((a,b)=>a.at<b.at?1:-1);
  jobs.replaceChildren(el('h3',{class:'rough-sc-sub',text:'作業終了した予約（'+list.length+'件）'}),list.length?el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table rough-sc-jobs'},
   el('thead',{},el('tr',{},['受付番号','作業日','お客様','自分の売上'].map((t,i)=>el('th',{scope:'col',class:['rough-sc-c-no','rough-sc-c-day','','rough-sc-c-num is-num'][i],text:t})))),
   el('tbody',{},list.map(b=>el('tr',{},el('td',{},el('a',{href:bookingHref(b.no),text:b.no})),el('td',{class:'rough-sc-day',text:ymdSlash(b.at.slice(0,10))}),el('td',{},clipText(b.name)),el('td',{class:'is-num',text:money(shareOf(b))}))))))
   :el('p',{class:'rough-sc-empty',text:'この期間に作業終了した予約はありません。'}));
 }
 const shown=contests.filter(c=>stateOf(c)!=='end').sort((a,b)=>a.from.localeCompare(b.from));
 cbody.replaceChildren(...shown.map(c=>{const r=standings(c).find(x=>x.name===me),m=metric(c.k);
  return el('tr',{class:'is-plain'},el('td',{class:'rough-sc-day',text:ymdSlash(c.from)}),el('td',{class:'rough-sc-day',text:ymdSlash(c.to)}),el('td',{},stateNode(c)),el('td',{},clipText(c.name)),el('td',{text:m.label}),
   el('td',{class:'is-num',text:r?m.text(m.of(r)):'—'}),el('td',{},r?rankNode(r.rank):el('span',{class:'rough-sc-rank',text:'—'})),el('td',{},clipText(c.prize||'—')));}));
 if(!shown.length)cbody.append(el('tr',{},el('td',{colspan:8,class:'empty',text:'開催中・予定のコンテストはありません。'})));
 node.append(el('div',{class:'filters rough-sc-filters'},period.node,infoTip('自分の数字と、スタッフ全員の中での自分の順位です。\nほかの人の数字は出ません。\n\n'+METRICS.map(m=>m.label+'：'+m.tip.replaceAll('\n','')).join('\n'),'自分の成績の説明')),tiles,
  el('h3',{class:'rough-sc-sub',text:'参加中のコンテスト'}),el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-sc-table'},
   el('thead',{},el('tr',{},[['開始日','rough-sc-c-day'],['終了日','rough-sc-c-day'],['状態','rough-sc-c-state'],['コンテスト名',''],['順位の決め方','rough-sc-c-k'],['自分の数字','rough-sc-c-num is-num'],['自分の順位','rough-sc-c-rank2'],['賞品','rough-sc-c-prize']].map(([t,c])=>el('th',{scope:'col',class:c,text:t})))),cbody)),jobs);
 paint();node.redraw=paint;
 return node;
}

const tab0=(role,path)=>role==='technician'||path==='/contest/'?'trophy':'medal';
const TABS=[['/tech-team/leaderboard/','順位'],['/contest/','コンテスト']];
export function roughScoresView(me='',role='company_admin',query=new URLSearchParams()){
 const path=location.hash.replace(/^#[a-z_]*/,'').split('?')[0];
 const node=el('section',{class:'bookings-content rough-tool rough-sc'});
 let add=null,refresh;
 if(role==='technician'){const mine=mineView(me);refresh=mine.redraw;node.append(mine);}
 else{
  const tab=path==='/contest/'?'/contest/':'/tech-team/leaderboard/';
  // Row 1 (ui/rough-frame.css): the tabs, and on 順位 its period.
  const nav=el('nav',{class:'rough-top-seg',role:'tablist','aria-label':'スタッフの成績の分類'},TABS.map(([route,label])=>button(label,()=>{location.hash=routeHash(role,route,query);},{role:'tab',class:'rough-top-segbtn'+(route===tab?' is-on':''),'aria-selected':String(route===tab)})));
  const row=el('div',{class:'rough-due-row'},nav),inner=tab==='/contest/'?contestList():{node:boardView()},filters=inner.node.querySelector(':scope>.filters');
  if(filters)row.append(filters);add=inner.add||null;refresh=inner.node.redraw;node.append(row,inner.node);
 }
 return {title:'スタッフの成績',heading:' スタッフの成績',titleIcon:tab0(role,path),node,refresh,add,addLabel:'コンテストを追加',mount(){},dispose(){document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

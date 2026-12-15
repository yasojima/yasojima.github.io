import {el} from './elements.js';
import {clipText,infoTip} from './rough-settings-view.js';
import {staffAvatar} from './rough-staff.js';
import {spark} from './rough-report-charts.js';
import {switchGroup} from './rough-topbar.js';
import {movement,GAP} from './rough-attendance-year.js';

// 集計レポート 「勤怠」: is it getting better or worse (2026-12-16 本人「増加傾向にあるとか…低下している場合もある…低下しているのはもちろん
// いい」「波線のグラフみたいなの」). On the left everyone's months as a line; on the right the people whose count went up or down.
// Counted by rough-attendance-year.js, as 勤怠管理's 年. The words say only 増えている・減っている: what to do about it is the
// manager's to decide. 病欠 and 休暇 are left out (Fair Work Act, adverse action: see rough-attendance.js).
const KINDS=[['late','遅刻'],['absent','当日欠勤'],['noshow','無断欠勤']];
const UP='#c62828',DOWN='#2e7d32',LINE='#5b7083';
const NS='http://www.w3.org/2000/svg';
const spanName=list=>{const a=list[0],b=list.at(-1),y=a.year!==b.year;return (y?a.year+'年':'')+a.month+'月'+(a===b?'':'〜'+(y?b.year+'年':'')+b.month+'月');};
const TIP=n=>['直近'+n+'か月の回数を、その前の'+n+'か月の回数と比べます。比べる長さは、左上の期間で変わります。','',
 '・増えている：前より'+GAP+'回以上多い時です。','・減っている：前より'+GAP+'回以上少ない時です。','・差が1回までの時は、たまたまのことがあるため、どちらにも入れません。','',
 'まだ終わっていない月は入れません。','月は、給与の締め日で区切った「月度」です（勤怠管理の「年」と同じ数え方）。','承認した休暇と「病欠」は数えません。'].join('\n');
const move=dir=>dir==='up'?el('span',{class:'rough-trend-move is-up',text:'▲ 増えている'}):dir==='down'?el('span',{class:'rough-trend-move is-down',text:'▼ 減っている'}):el('span',{class:'rough-trend-move',text:'大きな変化なし'});

// A line by the month: the recent months shaded, the most and the last with their number, every month's on the pointer.
function lineChart(values,months,recent,word){
 const top=Math.max(4,...values),step=[1,2,5,10,20,50,100].find(s=>top/s<=5)||200,max=Math.ceil(top/step)*step,n=values.length;
 const x=i=>(i+0.5)/n*100,y=v=>v/max*100,most=Math.max(...values);
 const svg=document.createElementNS(NS,'svg'),path=document.createElementNS(NS,'polyline');
 svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 for(const [k,v] of Object.entries({points:values.map((v,i)=>x(i)+','+(100-y(v))).join(' '),fill:'none',stroke:LINE,'stroke-width':2,'vector-effect':'non-scaling-stroke','stroke-linejoin':'round','stroke-linecap':'round'}))path.setAttribute(k,v);
 svg.append(path);
 return el('div',{class:'rough-trend-chart',role:'img','aria-label':word+'の月ごとの回数：'+months.map((m,i)=>m.month+'月 '+values[i]+'回').join('、')},
  el('div',{class:'rough-trend-plot'},el('span',{class:'rough-trend-recent',style:`left:${(n-recent)/n*100}%`},el('small',{text:'直近'+recent+'か月'})),
   ...[...Array(max/step+1)].map((_,i)=>el('span',{class:'rough-trend-rule',style:`bottom:${y(i*step)}%`},el('small',{text:String(i*step)}))),svg,
   ...values.map((v,i)=>el('span',{class:'rough-trend-dot',style:`left:${x(i)}%;bottom:${y(v)}%`},i===n-1||v===most&&v>0&&values.indexOf(most)===i?el('b',{text:v+'回'}):null)),
   ...values.map((v,i)=>el('span',{class:'rough-trend-hit',style:`left:${i/n*100}%;width:${100/n}%`,title:months[i].year+'年'+months[i].month+'月：'+word+' '+v+'回'}))),
  el('div',{class:'rough-trend-months'},months.map((m,i)=>el('small',{text:n>12&&(n-1-i)%2?'':m.month+'月'}))));
}
// kind: 'late'・'absent'・'noshow'; setKind(kind); months: the length compared (1・3・6・12); today: 'YYYY-MM-DD'.
export function trendCards({kind,setKind,months:n,today}){
 const word=KINDS.find(([k])=>k===kind)[1],M=movement(kind,n,today),change=p=>Math.abs(p.now-p.was);
 const pick=dir=>M.people.filter(p=>p.dir===dir).sort((a,b)=>change(b)-change(a)||b.now-a.now||a.who.localeCompare(b.who));
 const row=p=>el('li',{class:'rough-trend-person',title:p.who+'：'+word+' '+p.was+'回 → '+p.now+'回'},staffAvatar(p.who,24),clipText(p.who),spark(p.line,p.dir==='up'?UP:DOWN),el('span',{class:'rough-trend-count'},p.was+'回 → ',el('b',{text:p.now+'回'})));
 const group=(dir,title)=>{const list=pick(dir);return el('section',{},el('h4',{class:'is-'+dir},el('span',{'aria-hidden':'true',text:dir==='up'?'▲':'▼'}),title,el('small',{text:list.length+'人'})),list.length?el('ul',{},list.map(row)):el('p',{class:'rough-trend-none',text:'いません'}));};
 const rest=M.people.filter(p=>!p.dir).length,head=(...kids)=>el('div',{class:'rough-dash-head'},...kids);
 return el('div',{class:'rough-one-lead rough-trend'},
  el('article',{class:'dashboard-card'},head(el('h3',{},'全員の増減',infoTip(TIP(n),'全員の増減の説明')),switchGroup(KINDS,kind,setKind,'数える記録')),
   el('div',{class:'rough-trend-head'},el('strong',{text:M.all.now+'回'}),move(M.all.dir),el('span',{text:spanName(M.now)+'の合計。前の'+n+'か月（'+spanName(M.before)+'）は'+M.all.was+'回'})),
   lineChart(M.all.line,M.line,n,word)),
  el('article',{class:'dashboard-card'},head(el('h3',{text:'スタッフ別の増減（'+word+'）'})),el('p',{class:'rough-trend-note',text:'前の'+n+'か月 → 直近'+n+'か月'}),
   el('div',{class:'rough-trend-list'},group('up','増えている人'),group('down','減っている人')),rest?el('p',{class:'rough-trend-rest',text:'ほかの'+rest+'人は、差が1回までです。'}):null));
}

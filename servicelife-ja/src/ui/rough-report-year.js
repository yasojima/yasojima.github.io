import {el,button} from './elements.js';
import {routeHash} from '../core/router.js';
import {listFace} from './rough-face.js';
import {clipText} from './rough-settings-view.js';
import {stepButtons} from './rough-topbar.js';
import {partSwitch,partBar} from './rough-part-switch.js';
import {STAFF,idOf,nameOf,staffNo,soloStaff,formerPeople,goneName} from './rough-staff.js';
import {YEAR_KINDS,yearNow,monthsOf,monthCount,marksOf} from './rough-attendance-year.js';
import {sheet,heading,key} from './rough-report-parts.js';

// 集計レポート › スタッフ › 稼働時間 › 月ごと: everyone by the twelve months, one number at a time (first made as 勤怠管理's 年; 2026-12-16 本人
// 「要約したその要点の部分だけを表示させる何か」, moved here 2026-12-18 本人「何かしらのデータを取りたいのであれば…集計レポートでやってるじゃんね」).
// Each row's most is marked yellow and, for 出勤日数 and 稼働時間, its fewest blue (「最小値はこれ、最大値はこれ」「その月に何かあったのかなって
// いうのは分かる」). A number opens that person's month in 勤怠管理, 稼働時間 in its 出退勤.
const TIP='スタッフごとの、1か月の合計です。年の横の切り替えで、表に出す数字を選びます。\n\n・黄色：その人の1年の中で、一番多い月です。\n・青：その人の1年の中で、一番少ない月です（出勤日数・稼働時間だけ）。\n\n同じ数の月は、全部に色が付きます。0回の人には付きません。\n終わっていない月は、今日までの数です。出勤日数・稼働時間では、比べる月に入れません。\n\n出勤日数は、打刻の記録がある日数です。\n稼働時間は、打刻の時間から休憩を除いた時間です（今日の分は、退勤した後に入ります）。\n休暇は今日までの日数です。\n月は、給与の締め日で区切った「月度」です。\n\n数字を押すと、その人のその月が勤怠管理で開きます。';
// state: {year, kind}, kept by the screen. tabs: the switch of the box this stands in.
export function yearPart({tabs,state,role,today,names,paint}){
 const months=monthsOf(state.year,today),[k,word,unit,low]=YEAR_KINDS.find(([v])=>v===state.kind)||YEAR_KINDS[0];
 const countOf=s=>months.map(m=>monthCount(s.id,m,today)),now0=STAFF.filter(s=>names.includes(s.name)).sort((a,b)=>staffNo(a.id)-staffNo(b.id)),counts=new Map([...now0,...formerPeople()].map(s=>[s.id,countOf(s)]));
 // Those taken off the staff list stay in the months they worked, after the others.
 const people=[...now0,...formerPeople().filter(s=>counts.get(s.id).some(c=>c&&(c.days||c.hours||c.leave))).map(s=>({id:s.id,name:goneName(s.id)}))];
 const num=n=>Math.round(n).toLocaleString('en-US'),sum=v=>v.reduce((n,x)=>n+(x||0),0),valuesOf=id=>counts.get(id).map(c=>c?Math.round(c[k]):null),all=months.map((m,i)=>m.state==='next'?null:sum(people.map(s=>Math.round(counts.get(s.id)[i][k]))));
 const href=(m,id)=>routeHash(role,'/tech-team/',new URLSearchParams({rough:'1',at:m.to,...(k==='hours'?{view:'done'}:{view:'pay'}),...(id?{who:id}:{})}));
 const none=()=>el('span',{class:'rx-year-none','aria-hidden':'true',text:'—'});
 const cells=(v,id)=>{const marks=marksOf(v,months,low);return [...v.map((n,i)=>{const m=months[i];if(n==null)return el('td',{class:'is-mid'});
   return el('td',{class:'is-mid'+(low&&m.state==='now'?' is-going':'')},el('a',{class:'rx-year-num'+(marks[i]?' is-'+marks[i]:''),href:href(m,id),'aria-label':(id?nameOf(id):'全員')+' '+m.month+'月：'+word+' '+num(n)+unit+({max:'（一番多い月）',min:'（一番少ない月）'}[marks[i]]||'')+(m.state==='now'?'（今日まで）':'')},n?num(n):none()));}),
  el('td',{class:'is-num is-strong'},sum(v)?num(sum(v)):none())];};
 const now=months.find(m=>m.state==='now'),[back,,next]=stepButtons(n=>{state.year+=n;paint();});next.disabled=state.year>=yearNow(today);
 const kinds=partSwitch((soloStaff()?YEAR_KINDS.filter(([v])=>['days','hours','leave'].includes(v)):YEAR_KINDS).map(([v,l])=>[v,l]),k,v=>{state.kind=v;paint();},'表に出す数字');
 return [[el('div',{class:'rx-pad rx-tight'},heading(tabs,{tip:TIP}),
   el('div',{class:'rx-yearbar'},el('span',{class:'rx-year-steps'},back,el('b',{text:state.year+'年'}),next),partBar(),kinds,key([['一番多い月','var(--most-bg)'],...(low?[['一番少ない月','var(--fewest-bg)']]:[])]),now?el('span',{text:now.month+'月は今日まで'}):null)),
  sheet([['スタッフ'],...months.map(m=>[m.month+'月','is-mid'+(m.state==='now'?' is-now':''),59]),['合計','is-num',74]],people.map(s=>el('tr',{},el('td',{},el('span',{class:'rx-who'},listFace(s.name),clipText(s.name))),...cells(valuesOf(s.id),s.id))),
   {keep:true,min:940,empty:'スタッフがいません。',foot:people.length>1?el('tr',{},el('td',{text:'全員の合計'}),...cells(all,'')):null})]];
}

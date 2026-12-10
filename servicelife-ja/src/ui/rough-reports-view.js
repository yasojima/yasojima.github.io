import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,infoTip,askDelete} from './rough-settings-view.js';
import {sampleBookings,money,NOW,amount,taken,bookingHref,when,statusOf,teamOf,dueOf} from './rough-bookings-view.js';
import {flagName} from './rough-settings-extra.js';
import {media,mediumName,tagLink,addMedium,removeMedium,DIRECT} from './rough-ads.js';
import {adSpend,expenseTotal} from './rough-expenses-view.js';
import {STAFF,PAY_HOW,workedBetween,soloStaff,people} from './rough-staff.js';
import {vendorSetting} from '../core/vendor-settings.js';
import {documentLink} from '../core/local-files.js';

// Rough of 集計レポート (売上管理), counted from the same bookings as 予約一覧 (no numbers of its own).
// The definitions follow the large field-service products (Jobber, Housecall Pro, ServiceM8; see
// 運用記録/20261210_集計レポートの競合調査/調査結果.md): 売上 is the finished work (not the money in),
// 入金 is the money in, each figure is compared with the period before it, and a figure opens the
// bookings behind it.
const DAY=864e5;
const pad=n=>String(n).padStart(2,'0');
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const slash=t=>ymd(t).replaceAll('-','/');
const round2=n=>Math.round(n*100)/100;
const inRange=(t,from,to)=>{if(t==null)return false;const d=ymd(t);return d>=from&&d<=to;};
const sum=(list,f)=>round2(list.reduce((n,x)=>n+(f(x)||0),0));
// money() writes a minus as $-30.00; figures here put it in front (−$30.00).
const signed=n=>n<0?'−'+money(-n):money(n);
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const pctText=v=>v==null?'—':v+'%';
const count=n=>(Number.isInteger(n)?n:Math.round(n*10)/10)+'件';
const quoteOn=()=>vendorSetting('quote')==='on';
const recurringOn=()=>vendorSetting('recurring')==='on';

// --- What each booking says, read from its own record ---
// A later visit of a 定期 is made by the server from the first request: it is not a new request or a
// new booking, only another visit of the same one.
const laterVisit=b=>!!b.series&&(b.n||0)>1;
const firstMail=(b,ok)=>{const t=(b.mails||[]).filter(ok).map(m=>m.t);return t.length?Math.min(...t):null;};
const quoteSent=b=>b.quote!=null?firstMail(b,m=>(m.files||[]).includes('quote')):null;
// 予約の確定: the date was fixed (and, where money is taken first, paid). A cancelled booking counts
// from the time it had been fixed.
const bookedAt=b=>{const fixed=firstMail(b,m=>m.type==='booking-fixed');return b.status==='cancelled'?fixed:['fixed','done'].includes(statusOf(b))?(fixed??b.got):null;};
const isDone=b=>b.status==='done'&&!!b.at;
// 売上 of one finished booking: its 確定金額 less what was given back (GST included, as the prices are).
const earned=b=>round2(amount(b)-(b.refunded||0));
// 未収金: finished and not yet paid. 回収不能 (Jobber's Bad debt): the rest written off leaves the balance
// owed and is listed on its own.
const owed=b=>isDone(b)&&!b.paid&&!b.bad?Math.max(0,round2(amount(b)-taken(b))):0;
// Aging from the bill's due date (ServiceTitan, Simpro): days past it, counted once its day has ended
// (as 予約一覧 does); 0 or less is before the due date; null is not billed yet (no due date).
const dayNo=t=>+new Date(ymd(t)+'T12:00');
const lateOf=b=>{const due=dueOf(b);return due==null?null:Math.round((dayNo(NOW)-dayNo(due))/DAY);};
const lateText=b=>{const n=lateOf(b);return n==null?'請求前':n>0?n+'日':'期日の前';};
const crew=b=>b.staff?(teamOf(b.staff)||[b.staff]):[];

// Money in and out in the period, each payment on its own date; refunds count on theirs.
function moves(from,to){
 const out=[];
 for(const b of sampleBookings()){
  for(const p of b.pays||[])if(inRange(p.t,from,to))out.push({b,t:p.t,how:p.how,sum:p.sum});
  for(const r of b.refunds||[])if(inRange(r.t,from,to))out.push({b,t:r.t,how:'返金',sum:-r.sum});
 }
 return out.sort((x,y)=>x.t-y.t);
}

// Every figure of one period, so the period before can be counted the same way.
// Exported so the AI's answers count with the same parts as this screen and show the same numbers.
export function figures(from,to){
 const all=sampleBookings();
 const done=all.filter(b=>isDone(b)&&inRange(b.at,from,to));
 const sales=sum(done,earned),pays=moves(from,to),collected=sum(pays,x=>x.sum);
 const asked=all.filter(b=>!laterVisit(b)&&inRange(b.got,from,to));
 const won=asked.filter(b=>quoteSent(b)!=null||bookedAt(b)!=null);
 const seen=new Set(),leads=asked.filter(b=>b.flag==='new'&&!seen.has(b.id)&&seen.add(b.id));
 const booked=all.filter(b=>!laterVisit(b)&&inRange(bookedAt(b),from,to));
 // Returning: the customer had used the business before (フラグ「利用あり」) or finished an earlier booking before the period.
 const back=done.filter(b=>b.flag==='used'||all.some(x=>x!==b&&x.id===b.id&&isDone(x)&&ymd(x.at)<from));
 const sentQ=all.filter(b=>inRange(quoteSent(b),from,to)),wonQ=all.filter(b=>quoteSent(b)!=null&&inRange(bookedAt(b),from,to));
 return {all,done,sales,pays,collected,asked,won,leads,booked,back,sentQ,wonQ,
  avg:done.length?round2(sales/done.length):null,askRate:pct(won.length,asked.length),backRate:pct(back.length,done.length),quoteRate:pct(wonQ.length,sentQ.length)};
}

// --- Periods: the usual choices, and the period just before for the comparison ---
const PRESETS=[['today','今日'],['yesterday','昨日'],['week','今週'],['lastweek','先週'],['30','過去30日'],['month','今月'],['lastmonth','先月'],['year','今年'],['12m','過去12か月'],['all','すべて'],['custom','期間を指定']];
const at=(y,m,d)=>ymd(new Date(y,m,d,12));
function span(){
 const ts=sampleBookings().flatMap(b=>[b.got,b.at?+new Date(b.at):null,...(b.pays||[]).map(p=>p.t),...(b.refunds||[]).map(r=>r.t)]).filter(Boolean);
 return [ymd(Math.min(...ts)),ymd(Math.max(...ts))];
}
export function rangeOf(k){
 const n=new Date(NOW),y=n.getFullYear(),m=n.getMonth(),d=n.getDate(),w=(n.getDay()+6)%7; // weeks start on Monday
 const r={today:[at(y,m,d),at(y,m,d)],yesterday:[at(y,m,d-1),at(y,m,d-1)],week:[at(y,m,d-w),at(y,m,d-w+6)],lastweek:[at(y,m,d-w-7),at(y,m,d-w-1)],
  '30':[at(y,m,d-29),at(y,m,d)],month:[at(y,m,1),at(y,m+1,0)],lastmonth:[at(y,m-1,1),at(y,m,0)],year:[at(y,0,1),at(y,11,31)],'12m':[at(y-1,m,d+1),at(y,m,d)]};
 return k==='all'?span():r[k];
}
export function before(k,from,to){
 if(k==='all')return null;
 const f=new Date(from+'T12:00'),t=new Date(to+'T12:00');
 if(k==='month'||k==='lastmonth')return [at(f.getFullYear(),f.getMonth()-1,1),at(f.getFullYear(),f.getMonth(),0)];
 if(k==='year')return [at(f.getFullYear()-1,0,1),at(f.getFullYear()-1,11,31)];
 const len=Math.round((t-f)/DAY)+1;
 return [at(f.getFullYear(),f.getMonth(),f.getDate()-len),at(f.getFullYear(),f.getMonth(),f.getDate()-1)];
}
// The comparison under a figure: the value of the period before, and how far it moved.
function versus(now,was,fmt){
 if(was===undefined)return '';
 if(was==null||now==null)return '前の期間 —';
 const d=now-was,arrow=d>0.004?'↑':d<-0.004?'↓':'→',rate=was?Math.round(Math.abs(d)/Math.abs(was)*100)+'%':'';
 return '前の期間 '+fmt(was)+' '+arrow+(d&&rate?rate:'');
}

// --- Parts ---
const table=(heads,rows,empty)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},
 el('thead',{},el('tr',{},heads.map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),
 el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty})))));
const num=text=>el('td',{class:'is-num',text});
const noLink=b=>el('a',{href:bookingHref(b.no),text:b.no});
// The bookings behind a figure, each opening 予約一覧. The definition sits behind the ⓘ of the title.
function drill(title,tip,list,cols){
 const rows=list.map(r=>el('tr',{},cols.map(([,f,cls])=>{const v=f(r);return el('td',{class:cls||''},v??'—');})));
 roughDialog(title,el('div',{class:'rough-rep-drill'},el('p',{class:'rough-rep-count',text:list.length+'件'}),table(cols.map(([h,,cls])=>[h,cls]),rows,'該当するものはありません。')),{width:820,tip});
}
const BK=[['受付番号',noLink],['お客様',b=>clipText(b.name)]];
const opener=(text,open)=>button(text,open,{class:'rough-rep-open'});
// A figure opens the bookings behind it; a figure with nothing behind it is plain.
const tile=(label,value,sub,open)=>el(open?'button':'article',open?{type:'button',class:'dashboard-kpi rough-rep-kpi',onclick:open}:{class:'dashboard-kpi'},el('small',{text:label}),el('strong',{text:value}),el('p',{text:sub||'\u00a0'}));
const card=(title,tools,content,tip,cls='')=>el('article',{class:'dashboard-card '+cls},el('div',{class:'rough-dash-head'},el('h3',{},title,tip?infoTip(tip,title+'の説明'):null),tools),content);
const facts=pairs=>el('dl',{class:'rough-rep-facts'},pairs.filter(Boolean).map(([k,v])=>[el('dt',{text:k}),el('dd',{},v)]));
// Charts are drawn here with plain boxes (no outside chart library), with the numbers beside them.
// Columns: one bar per day or month; a lighter part on top for booked work not yet finished.
export function columns(points,fmt){
 const max=Math.max(0,...points.map(p=>p.value+(p.plan||0)))||1,every=Math.ceil(points.length/12);
 return el('div',{class:'rough-chart-cols',role:'img','aria-label':points.map(p=>p.label+' '+fmt(p.value)).join('、')},
  points.map((p,i)=>el('div',{class:'rough-chart-col',title:p.label+'：売上 '+fmt(p.value)+(p.plan?'・予定 '+fmt(p.plan):'')},
   p.plan?el('span',{class:'rough-chart-bar is-plan',style:'height:'+Math.max(2,p.plan/max*100)+'%'}):null,
   el('span',{class:'rough-chart-bar'+(p.plan?' is-under':''),style:'height:'+Math.max(p.value?2:0,p.value/max*100)+'%'}),
   el('small',{text:i%every===0?p.short:''}))));
}
// Rows: one horizontal bar per item, with the number beside it.
export function bars(items,fmt){
 const max=Math.max(0,...items.map(x=>x.value))||1;
 return el('div',{class:'rough-chart-rows'},items.map(x=>el('div',{class:'rough-chart-row'},
  el('span',{class:'rough-chart-label'},clipText(x.label)),
  el('span',{class:'rough-chart-track'},el('span',{class:'rough-chart-fill'+(x.value<0?' is-minus':''),style:'width:'+Math.min(100,Math.max(x.value>0?1:0,Math.abs(x.value)/max*100))+'%'})),
  el('span',{class:'rough-chart-num',text:fmt(x)}))));
}
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};

// 人件費と利益 (叩き台): staff pay is not decided per booking, so it is counted from 勤怠 — days and
// hours worked in the period × 時給・日当, and 月給 by the share of its month. How to count it is to be
// decided with the owner when 売上管理 is built (仕様書/売上管理.md「人件費の算出方法」).
// Returns {sales,spent,staff,profit,rows}; rows: [{s (the STAFF record: name, pay {how,rate}),
// w ({days,hours} worked), cost}]. Only the days up to today count: pay for days not yet worked has not been spent.
export function profitOf(from,to){
 const today=ymd(NOW),until=to<today?to:today,days=Math.max(0,(Date.parse(until)-Date.parse(from))/DAY+1);
 const rows=STAFF.filter(s=>people().includes(s.name)).map(s=>{const w=workedBetween(s.name,from,until,today),p=s.pay;
  const monthDays=new Date(+from.slice(0,4),+from.slice(5,7),0).getDate();
  const cost=round2(p.how==='hour'?w.hours*p.rate:p.how==='day'?w.days*p.rate:p.rate*Math.min(1,days/monthDays));
  return {s,w,cost};});
 const sales=figures(from,to).sales,spent=expenseTotal(from,to),staff=round2(rows.reduce((n,r)=>n+r.cost,0));
 return {sales,spent,staff,profit:round2(sales-spent-staff),rows};
}

const TIP={
 sales:'作業終了した予約の確定金額の合計です（作業日で数えます）。\n返金した分は引きます。キャンセルした予約は入りません。\nお金を受け取ったかどうかは問いません（受け取ったお金は「入金」）。\n金額は請求書と同じです（GSTを申請している業者はGST込み）。',
 collected:'期間に受け取ったお金の合計です（受け取った日で数えます）。\n返金は、返した日に引きます。',
 avg:'平均単価＝売上÷作業終了した予約の数。',
 owed:'作業終了して、まだ受け取っていない金額です（期間によらず、今日の時点）。回収不能として閉じたものは入りません。\n期日からの日数は、請求書（1か月ごとの予約は、その月の請求）の支払いの期日を過ぎてからの日数です。期日の日が終わってから数えます。\n請求前は、まだ請求書や月の請求を送っていないものです。',
 bad:'回収不能として閉じた予約の、閉じた残りの金額です（期間によらず、今日の時点）。\n未収金には入りません。売上はそのままです。\n取り消すと、未収金に戻ります。',
 leads:'初めてのお客様（フラグ「新規」）の受付を、受付日で数えます。同じお客様は1人です。\n「予約が確定」は、そのうち予約が確定したお客様です。',
 booked:'期間に予約が確定した数です（確定した日で数えます）。後でキャンセルされたものも入ります。\n定期の2回目からは、同じ定期の続きなので数えません。',
 askRate:'受付の成約率＝期間に受けた受付のうち、見積書を送ったか予約が確定したもの÷期間に受けた受付。\n同じ受付どうしで比べるので、100%を超えません。\n定期の2回目からは受付に入りません。',
 backRate:'リピートの割合＝作業終了した予約のうち、前にも利用があったお客様の予約÷作業終了した予約。\n前の利用は、フラグ「利用あり」か、期間より前に作業終了した予約で見ます。',
};

function linkDialog(redraw){
 const name=el('input',{type:'text',placeholder:'例：Instagram広告'}),f=field('媒体の名前',name,440);
 return roughDialog('リンクを作る',el('div',{class:'rough-form'},f),{width:560,saveLabel:'リンクを作る',tip:'媒体の名前を入れると、その媒体だけの印の付いた予約フォームのリンクができます。\nそのリンクを、媒体のバナーや広告の飛び先にします。\nお客様がそのリンクから予約すると、予約に媒体が残り、ここで数えます。',onSave(){
  f.setError('');const v=name.value.trim();
  if(!v){f.setError('媒体の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(media().some(m=>m.name===v)){f.setError('同じ名前の媒体があります。表のコピーから使ってください。');name.focus();return '入力を確認してください。';}
  const m=addMedium(v);redraw();copy(tagLink(m.key),m.name);}});
}
async function copy(text,name){
 try{await navigator.clipboard.writeText(text);toast(name+'のリンクをコピーしました');}
 catch{roughDialog('リンク',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'コピーできなかったため、下のリンクを選んでコピーしてください。'}),el('input',{type:'text',readonly:true,value:text,class:'rough-rep-linkbox'})),{width:560});}
}

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports'});
 const [f0,t0]=rangeOf('month');
 const view={preset:'month',from:f0,to:t0,tab:['sales','ads','labour'].includes(query.get('tab'))?query.get('tab'):'sales',by:null,src:'tag'};
 const preset=el('select',{'aria-label':'期間'},PRESETS.map(([v,l])=>el('option',{value:v},l)));preset.value=view.preset;
 const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to});
 preset.addEventListener('change',()=>{view.preset=preset.value;if(view.preset!=='custom'){[view.from,view.to]=rangeOf(view.preset);from.value=view.from;to.value=view.to;}view.by=null;paint();});
 const typed=()=>{if(!from.value||!to.value)return;view.from=from.value;view.to=to.value;view.preset='custom';preset.value='custom';view.by=null;paint();};
 from.addEventListener('change',typed);to.addEventListener('change',typed);
 const tabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'集計の種類'}),body=el('div',{class:'rough-rep-body'});
 const csvSlot=el('span');
 const bar=el('div',{class:'filters rough-rep-bar'},el('span',{class:'rough-exp-period'},preset,from,'〜',to),tabs,csvSlot);
 const prev=()=>before(view.preset,view.from,view.to);
 function csv(){
  const list=sampleBookings().filter(b=>b.at&&inRange(b.at,view.from,view.to));
  const lines=[['受付番号','予約日時','お客様','サービス','確定金額','受け取った金額','返金','回収不能','支払方法','広告の媒体','フラグ','対応状況'],
   ...list.map(b=>[b.no,when(b.at),b.name,b.service,b.status==='cancelled'?0:amount(b),round2(taken(b)),b.refunded||0,b.bad?.sum||0,[...new Set((b.pays||[]).map(p=>p.how))].join('・'),mediumName(b.via),flagName(b.flag),b.status==='cancelled'?'キャンセル':b.status])];
  const blob=new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
  return documentLink(el('a',{class:'rough-side rough-rep-csv',download:'売上_'+view.from+'_'+view.to+'.csv'},icon('download'),' CSVを出力'),URL.createObjectURL(blob));
 }

 // 概要: the figures of money (売上・入金・平均単価・未収金) and of work (お客様・予約・成約・リピート), then
 // the charts and tables behind them.
 function sales(){
  const F=figures(view.from,view.to),p=prev(),P=p?figures(...p):{};
  const was=k=>p?P[k]:undefined;
  const doneCols=[...BK,['作業日',b=>slash(b.at)],['サービス',b=>clipText(b.service)],['確定金額',b=>money(amount(b)),'is-num'],['返金',b=>b.refunded?money(b.refunded):'—','is-num'],['売上',b=>money(earned(b)),'is-num']];
  const owedList=F.all.filter(b=>owed(b)>0).sort((x,y)=>owed(y)-owed(x)),owedTotal=sum(owedList,owed);
  const tiles=el('div',{class:'dashboard-kpis rough-rep-kpis'},
   tile('売上',money(F.sales),versus(F.sales,was('sales'),money),()=>drill('売上',TIP.sales,F.done,doneCols)),
   tile('入金',signed(F.collected),versus(F.collected,was('collected'),signed),()=>drill('入金',TIP.collected,F.pays,[['受付番号',x=>noLink(x.b)],['お客様',x=>clipText(x.b.name)],['日付',x=>slash(x.t)],['支払方法',x=>clipText(x.how)],['金額',x=>signed(x.sum),'is-num']])),
   tile('平均単価',F.avg==null?'—':money(F.avg),versus(F.avg,was('avg'),money),()=>drill('平均単価',TIP.avg+'\n\n'+TIP.sales,F.done,doneCols)),
   tile('未収金',money(owedTotal),new Set(owedList.map(b=>b.id)).size+'人のお客様（今日の時点）',()=>drill('未収金',TIP.owed,owedList,[...BK,['期日',b=>{const d=dueOf(b);return d==null?'—':slash(d);}],['期日から',b=>lateText(b),'is-num'],['未収金',b=>money(owed(b)),'is-num']])),
   tile('新しいお客様',F.leads.length+'人',versus(F.leads.length,was('leads')?.length,n=>n+'人'),()=>drill('新しいお客様',TIP.leads,F.leads,[...BK,['受付日',b=>slash(b.got)],['予約',b=>bookedAt(b)?'確定':'まだ']])),
   tile('新しい予約',F.booked.length+'件',versus(F.booked.length,was('booked')?.length,n=>n+'件'),()=>drill('新しい予約',TIP.booked,F.booked,[...BK,['確定した日',b=>slash(bookedAt(b))],['予約日時',b=>b.at?slash(b.at):'—'],['金額',b=>money(amount(b)),'is-num']])),
   tile('受付の成約率',pctText(F.askRate),versus(F.askRate,was('askRate'),pctText),()=>drill('受付の成約率',TIP.askRate,F.asked,[...BK,['受付日',b=>slash(b.got)],['見積書',b=>quoteSent(b)?'送った':'—'],['予約',b=>bookedAt(b)?'確定':'—']])),
   tile('リピートの割合',pctText(F.backRate),versus(F.backRate,was('backRate'),pctText),()=>drill('リピートの割合',TIP.backRate,F.done,[...BK,['作業日',b=>slash(b.at)],['前の利用',b=>F.back.includes(b)?'あり':'なし']])));

  // 売上の推移: finished work by day or month, with booked work not yet finished on top.
  const by=view.by||((Date.parse(view.to)-Date.parse(view.from))/DAY>62?'month':'day');
  const key=t=>by==='day'?ymd(t):ymd(t).slice(0,7),slots=[];
  for(const d=new Date(view.from+'T12:00');ymd(d)<=view.to&&slots.length<400;by==='day'?d.setDate(d.getDate()+1):d.setMonth(d.getMonth()+1,1)){const k=key(d);if(!slots.includes(k))slots.push(k);}
  const plan=F.all.filter(b=>b.at&&!isDone(b)&&b.status!=='cancelled'&&statusOf(b)==='fixed'&&inRange(b.at,view.from,view.to));
  const bySlot=new Map(slots.map(k=>[k,{n:0,sum:0,plan:0}]));
  for(const b of F.done){const s=bySlot.get(key(b.at));if(s){s.n++;s.sum=round2(s.sum+earned(b));}}
  for(const b of plan){const s=bySlot.get(key(b.at));if(s)s.plan=round2(s.plan+amount(b));}
  const points=slots.map(k=>({label:k.replaceAll('-','/'),short:by==='day'?String(Number(k.slice(8))):Number(k.slice(5))+'月',value:bySlot.get(k).sum,plan:bySlot.get(k).plan}));
  const byTabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'まとめ方'},[['day','日別'],['month','月別']].map(([v,l])=>button(l,()=>{view.by=v;paint();},{class:'rough-dash-tab'+(v===by?' is-on':''),role:'tab','aria-selected':String(v===by)})));
  const trend=card(by==='day'?'日別の売上':'月別の売上',byTabs,el('div',{},
   el('div',{class:'rough-rep-legend'},el('span',{class:'is-done',text:'売上（作業終了）'}),el('span',{class:'is-plan',text:'予定（確定して作業前）'})),
   columns(points,money),
   el('div',{class:'rough-rep-scroll'},table([['日付'],['作業終了','is-num'],['売上','is-num'],['予定','is-num']],slots.filter(k=>bySlot.get(k).n||bySlot.get(k).plan).map(k=>{const s=bySlot.get(k);return el('tr',{},el('td',{text:k.replaceAll('-','/')}),num(s.n+'件'),num(money(s.sum)),num(s.plan?money(s.plan):'—'));}),'この期間の売上と予定はありません。'))),
   '売上：作業終了した予約の確定金額（作業日で数え、返金は引きます）。\n予定：予約が確定して、まだ作業終了していない予約の金額（予約日時で数えます）。');

  // 入金（支払方法別）: the money in, and each method's share of it.
  const gross=sum(F.pays.filter(x=>x.sum>0),x=>x.sum);
  const methods=[...new Set(F.pays.map(x=>x.how))].map(how=>{const l=F.pays.filter(x=>x.how===how);return {label:how,value:sum(l,x=>x.sum),n:l.length};}).sort((a,b)=>b.value-a.value);
  const payCard=card('入金（支払方法別）',null,el('div',{},el('p',{class:'rough-rep-big',text:signed(F.collected)}),bars(methods,x=>x.n+'件・'+signed(x.value)+(x.value>0&&gross?'（'+pct(x.value,gross)+'%）':''))),'期間に受け取ったお金を、支払方法ごとに分けます（受け取った日で数えます）。\n割合は、返金を引く前の受け取った金額に対するものです。');
  // 未収金の経過日数
  // Housecall Pro's buckets (before due, 1–30, 31–60, over 60 days past due); 請求前 last, so the rows above stay put.
  const buckets=[['期日の前',b=>lateOf(b)!=null&&lateOf(b)<=0],['1〜30日',b=>lateOf(b)>0&&lateOf(b)<=30],['31〜60日',b=>lateOf(b)>30&&lateOf(b)<=60],['61日以上',b=>lateOf(b)>60],['請求前',b=>lateOf(b)==null]].map(([label,ok])=>{const l=owedList.filter(ok);return {label,value:sum(l,owed),n:l.length};});
  // 回収不能 (Jobber's Bad debt report: every invoice in bad debt status).
  const badList=F.all.filter(b=>b.bad).sort((x,y)=>y.bad.t-x.bad.t),badTotal=sum(badList,b=>b.bad.sum);
  const badLine=badList.length?opener(money(badTotal)+'（'+badList.length+'件）',()=>drill('回収不能',TIP.bad,badList,[...BK,['閉じた日',b=>slash(b.bad.t)],['確定金額',b=>money(amount(b)),'is-num'],['受け取り済み',b=>money(round2(taken(b))),'is-num'],['回収不能',b=>money(b.bad.sum),'is-num']])):money(0);
  const ageCard=card('未収金の経過日数',null,el('div',{},bars(buckets,x=>x.n+'件・'+money(x.value)),
   owedList.length?el('div',{class:'rough-rep-top'},el('h4',{class:'rough-rep-sub',text:'未収金の多いお客様'}),owedList.slice(0,3).map(b=>el('div',{class:'rough-rep-topline'},noLink(b),clipText(b.name),el('span',{class:'rough-rep-topnum',text:money(owed(b))})))):null,
   facts([['回収不能',badLine]])),
   TIP.owed+'\n\n'+TIP.bad);

  // 受付から予約まで: the new customers, those sent a quote, and those with a fixed booking.
  const ids=F.leads.map(b=>b.id),mine=id=>F.all.filter(b=>b.id===id);
  const withQuote=ids.filter(id=>mine(id).some(b=>quoteSent(b)!=null)),withJob=ids.filter(id=>mine(id).some(b=>bookedAt(b)!=null));
  const steps=[['新しいお客様',ids.length],...(quoteOn()?[['見積書を送った',withQuote.length]]:[]),['予約が確定した',withJob.length]].map(([label,value])=>({label,value}));
  const turned=F.all.filter(b=>b.flag==='new'&&!laterVisit(b)&&inRange(bookedAt(b),view.from,view.to));
  const waitDays=turned.length?Math.round(turned.reduce((n,b)=>n+(bookedAt(b)-b.got)/DAY,0)/turned.length):null;
  const funnel=card('受付から予約まで',null,el('div',{},bars(steps,x=>x.value+'人'+(ids.length?'（'+pct(x.value,ids.length)+'%）':'')),
   facts([quoteOn()?['見積もりの成約率',pctText(F.quoteRate)+'（送った '+F.sentQ.length+'件・確定 '+F.wonQ.length+'件）']:null,['予約が確定するまで',waitDays==null?'—':'平均 '+waitDays+'日（'+turned.length+'人）']])),
   '新しいお客様（期間に受付した初めてのお客様）のうち、'+(quoteOn()?'見積書を送った人と、':'')+'予約が確定した人です。'+(quoteOn()?'\n見積もりの成約率＝期間に予約が確定した見積書÷期間に送った見積書（別々に数えるので、100%を超えることがあります）。':'')+'\n予約が確定するまで＝期間に予約が確定した新しいお客様の、受付から確定までの日数の平均。');
  // フラグ別の売上 (本人の要件).
  const flagCard=card('フラグ別の売上',null,bars([...new Set(F.done.map(b=>b.flag))].map(f=>{const l=F.done.filter(b=>b.flag===f);return {label:flagName(f)||'なし',value:sum(l,earned),n:l.length};}).sort((a,b)=>b.value-a.value),x=>x.n+'件・'+money(x.value)),'作業終了した予約の売上を、予約のフラグごとに分けます。');
  // 1回だけと定期 (only for a vendor that takes 定期).
  let recCard=null;
  if(recurringOn()){
   const visits=F.all.filter(b=>b.at&&inRange(b.at,view.from,view.to)&&b.status!=='cancelled'&&(isDone(b)||bookedAt(b)!=null));
   const kinds=[['1回だけ',visits.filter(b=>!b.series)],['定期',visits.filter(b=>b.series)]].map(([label,l])=>({label,value:sum(l,amount),n:l.length}));
   const n=new Date(NOW),lm=[at(n.getFullYear(),n.getMonth()-1,1),at(n.getFullYear(),n.getMonth(),0)],pm=[at(n.getFullYear(),n.getMonth()-2,1),at(n.getFullYear(),n.getMonth()-1,0)];
   const recDone=([a,b])=>sum(F.all.filter(x=>x.series&&isDone(x)&&inRange(x.at,a,b)),earned);
   recCard=card('1回だけと定期',null,el('div',{},bars(kinds,x=>x.n+'件・'+money(x.value)),facts([['先月の定期の売上',money(recDone(lm))+'（前の月 '+money(recDone(pm))+'）']])),
    '期間に予約日時がある予約（確定・作業終了）を、1回だけと定期に分けます（件数と金額）。\n先月の定期の売上＝先月に作業終了した定期の売上（期間によらず、先月と前の月）。');
  }

  // スタッフ別: finished work per person; a team's booking is shared equally among its members.
  const per=new Map();
  for(const b of F.done){const c=crew(b);for(const p of c){const s=per.get(p)||{n:0,sum:0,list:[]};s.n+=1/c.length;s.sum+=earned(b)/c.length;s.list.push(b);per.set(p,s);}}
  const staffRows=[...per].map(([name,s])=>({name,n:Math.round(s.n*10)/10,sum:round2(s.sum),list:s.list})).sort((a,b)=>b.sum-a.sum);
  const staffCard=card(soloStaff()?'自分の売上':'スタッフ別',null,table([['スタッフ'],['作業終了','is-num'],['売上','is-num'],['平均単価','is-num']],
   staffRows.map(r=>el('tr',{},el('td',{},opener(r.name,()=>drill(r.name+'の作業終了','チームの予約は、メンバーで同じ割合に分けて数えます（2人なら半分ずつ）。',r.list,[...BK,['作業日',b=>slash(b.at)],['割り当て',b=>clipText(b.staff)],['売上',b=>money(earned(b)),'is-num'],['この人の分',b=>money(round2(earned(b)/crew(b).length)),'is-num']]))),num(count(r.n)),num(money(r.sum)),num(r.n?money(round2(r.sum/r.n)):'—'))),
   'この期間に作業終了した予約はありません。'),'作業終了した予約の売上を、割り当てたスタッフごとに数えます（作業日で数えます）。\nチームの予約は、メンバーで同じ割合に分けます（2人なら0.5件と売上の半分ずつ）。\n平均単価＝売上÷作業終了。','rough-rep-wide');

  // サービス別: booked, finished and (with quotes) quoted, per service.
  const services=[...new Set([...F.booked,...F.done,...F.sentQ].map(b=>b.service))];
  const svcRows=services.map(s=>{const bk=F.booked.filter(b=>b.service===s),dn=F.done.filter(b=>b.service===s),q=F.sentQ.filter(b=>b.service===s);return {s,bk,dn,q,sales:sum(dn,earned)};}).sort((a,b)=>b.sales-a.sales||b.bk.length-a.bk.length);
  const svcHeads=[['サービス'],['予約','is-num'],['予約の金額','is-num'],['作業終了','is-num'],['売上','is-num'],...(quoteOn()?[['見積書','is-num'],['見積書の金額','is-num']]:[])];
  const svcCard=card('サービス別',null,table(svcHeads,svcRows.map(r=>el('tr',{},el('td',{},opener(r.s,()=>drill(r.s,'このサービスの、期間に確定した予約と作業終了した予約です。',[...new Set([...r.bk,...r.dn])],[...BK,['予約日時',b=>b.at?slash(b.at):'—'],['作業終了',b=>r.dn.includes(b)?'済み':'—'],['金額',b=>money(amount(b)),'is-num']]))),
    num(r.bk.length+'件'),num(money(sum(r.bk,amount))),num(r.dn.length+'件'),num(money(r.sales)),...(quoteOn()?[num(r.q.length+'件'),num(money(sum(r.q,b=>b.quote)))]:[]))),'この期間の予約はありません。'),
   '予約：期間に予約が確定した数と金額。\n作業終了・売上：期間に作業終了した数と売上。'+(quoteOn()?'\n見積書：期間に送った見積書の数と金額。':''),'rough-rep-wide');

  return [tiles,el('div',{class:'rough-rep-grid'},trend,el('div',{class:'rough-rep-stack'},payCard,ageCard)),
   el('div',{class:'rough-rep-two'},funnel,el('div',{class:'rough-rep-stack'},flagCard,recCard)),staffCard,svcCard];
 }

 // 広告の媒体: per medium (or per the customer's own answer), the requests received in the period and
 // what came of them; 広告費 from 経費. ROI＝(予約の金額－広告費)÷広告費, ROAS＝予約の金額÷広告費 (Housecall Pro's job revenue of the attributed jobs).
 function ads(){
  const tag=view.src==='tag';
  const rowsFor=(from,to,tag)=>{
   const sourceOf=tag?b=>b.via||'':b=>b.found||'未回答';
   const asked=sampleBookings().filter(b=>!laterVisit(b)&&inRange(b.got,from,to)),spend=adSpend(from,to);
   const keys=tag?[...media().map(m=>m.key),'']:[...new Set(asked.map(sourceOf))].sort((a,b)=>asked.filter(x=>sourceOf(x)===b).length-asked.filter(x=>sourceOf(x)===a).length);
   return keys.map(k=>{const list=asked.filter(b=>sourceOf(b)===k),jobs=list.filter(b=>b.status!=='cancelled'&&bookedAt(b)!=null),revenue=sum(jobs,earned),cost=tag&&k?spend[k]||0:null;
    return {k,list,jobs,revenue,cost,avg:jobs.length?round2(revenue/jobs.length):null};});
  };
  const roi=(r,c)=>c?Math.round((r-c)/c*100):null,roas=(r,c)=>c?Math.round(r/c*10)/10:null;
  const total=rows=>{const paid=rows.filter(r=>r.cost);const c=sum(paid,r=>r.cost),r=sum(paid,r=>r.revenue);return {cost:c,revenue:r,roi:roi(r,c),roas:roas(r,c)};};
  // The summary is always the tagged media (広告費 belongs to them), whichever way the table counts.
  const rows=rowsFor(view.from,view.to,tag),p=prev(),T=total(tag?rows:rowsFor(view.from,view.to,true)),was=p?total(rowsFor(...p,true)):null;
  const w=k=>was?was[k]:undefined,roiText=v=>v==null?'—':(v>0?'+':'')+v+'%',roasText=v=>v==null?'—':v+'倍';
  const tiles=el('div',{class:'dashboard-kpis rough-rep-kpis'},
   tile('広告費',money(T.cost),versus(T.cost,w('cost'),money),null),
   tile('予約の金額',money(T.revenue),versus(T.revenue,w('revenue'),money),null),
   tile('ROI',roiText(T.roi),versus(T.roi,w('roi'),roiText),null),
   tile('ROAS',roasText(T.roas),versus(T.roas,w('roas'),roasText),null));
  const srcTabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'数え方'},[['tag','リンクの印'],['answer','お客様の答え']].map(([v,l])=>button(l,()=>{view.src=v;paint();},{class:'rough-dash-tab'+(v===view.src?' is-on':''),role:'tab','aria-selected':String(v===view.src)})));
  const name=k=>tag?mediumName(k):k;
  const trs=rows.map(r=>{const m=tag?media().find(x=>x.key===r.k):null;
   return el('tr',{},el('td',{},opener(name(r.k),()=>drill(name(r.k),'この'+(tag?'媒体のリンク':'答え')+'から、期間に受けた受付です（受付日で数えます）。',r.list,[...BK,['受付日',b=>slash(b.got)],['予約',b=>b.status==='cancelled'?'キャンセル':bookedAt(b)?'確定':'—'],['予約の金額',b=>b.status!=='cancelled'&&bookedAt(b)?money(earned(b)):'—','is-num']]))),
    num(r.cost==null?'—':money(r.cost)),num(r.list.length+'件'),num(r.jobs.length+'件'),num(r.avg==null?'—':money(r.avg)),num(money(r.revenue)),num(roiText(roi(r.revenue,r.cost))),num(roasText(roas(r.revenue,r.cost))),
    el('td',{class:'rough-rep-acts'},m?el('div',{class:'rough-actions'},
     button(icon('copy'),()=>copy(tagLink(m.key),m.name),{class:'rough-icon-button','aria-label':m.name+'のリンクをコピー',title:'リンクをコピー'}),
     button(icon('trash'),async()=>{if(!await askDelete(m.name))return;removeMedium(m);paint();toast('媒体を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':m.name+'を削除',title:'媒体を削除'})):null));});
  const chart=bars(rows.map(r=>({label:name(r.k),value:r.jobs.length,n:r.list.length,revenue:r.revenue})),x=>x.n+'件→'+x.value+'件・'+money(x.revenue));
  return [tiles,el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},'媒体ごと',infoTip('期間に受けた受付を、'+(tag?'お客様が押して来たリンクの印':'お客様の答え（当社を知ったきっかけ）')+'で分けます（受付日で数えます）。\n確定した予約：そのうち予約が確定した数（キャンセルは除きます）。予約の金額：その予約の確定金額（返金は引きます。作業前の予約も入ります）。\n平均単価＝予約の金額÷確定した予約。\n広告費は、経費で種類「広告」にして媒体を選んだものの合計（リンクの印だけ）。\nROI＝(予約の金額－広告費)÷広告費、ROAS＝予約の金額÷広告費。\n押した後に電話で予約した人や、紹介の人は「'+DIRECT+'」になります。','媒体ごとの説明'),srcTabs),
     el('span',{class:'rough-rep-tools'},el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),button([icon('plus'),' リンクを作る'],()=>linkDialog(paint),{class:'primary'}))),
    el('h4',{class:'rough-rep-sub',text:'受付→確定した予約'}),chart,
    el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table rough-rep-ads'},
     el('thead',{},el('tr',{},[[tag?'媒体':'答え'],['広告費','is-num'],['受付','is-num'],['確定した予約','is-num'],['平均単価','is-num'],['予約の金額','is-num'],['ROI','is-num'],['ROAS','is-num'],['']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),el('tbody',{},trs))))];
 }
 // 人件費と利益: counted by profitOf (above), the same as the AI's answers.
 function labour(){
  const {sales,spent,staff,profit,rows}=profitOf(view.from,view.to);
  const tip='勤怠から数えます：期間のうち今日までの分を数えます。勤務開始・終了を押した日はその時刻（実績）、押していない日は予定の勤務です。\n時給は働いた時間×時給、日当は出勤日数×日当、月給は数えた日数の分だけ（その月の日数で割ります）。\n数え方は叩き台です。売上管理を作る時に決めます。';
  return [el('div',{class:'dashboard-kpis rough-rep-kpis'},[['売上',money(sales)],['経費',money(spent)],['人件費',money(staff)],['利益',signed(profit)]].map(([k,v])=>el('article',{class:'dashboard-kpi'+(k==='利益'&&profit<0?' is-minus':'')},el('small',{text:k}),el('strong',{text:v})))),
   el('div',{class:'rough-rep-two'},
    card('売上・経費・人件費・利益',null,bars([['売上',sales],['経費',spent],['人件費',staff],['利益',profit]].map(([label,value])=>({label,value})),x=>signed(x.value)),'利益＝売上－経費－人件費。\n売上は作業終了した予約の確定金額（作業日で数え、返金は引きます）、経費は支払日で数えます。\n経費は、経費の画面の「予約の経費」と「事業の経費」の合計です（修正依頼中は除く）。'),
    card(soloStaff()?'自分の人件費':'スタッフ別の人件費',null,bars(rows.map(r=>({label:r.s.name,value:r.cost})),x=>money(x.value)),tip)),
   card(soloStaff()?'自分の勤務':'スタッフ別の勤務',null,table([['スタッフ'],['払い方'],['単価','is-num'],['出勤日数','is-num'],['働いた時間','is-num'],['人件費','is-num']],rows.map(r=>el('tr',{},el('td',{},clipText(r.s.name)),el('td',{text:PAY_HOW[r.s.pay.how]}),num(money(r.s.pay.rate)),num(r.w.days+'日'),num(r.w.hours+'時間'),num(money(r.cost)))),'スタッフがいません。'),tip,'rough-rep-wide')];
 }
 function paint(){
  tabs.replaceChildren(...[['sales','概要'],['ads','広告の媒体'],['labour','人件費と利益']].map(([v,l])=>button(l,()=>{view.tab=v;paint();},{class:'rough-dash-tab'+(v===view.tab?' is-on':''),role:'tab','aria-selected':String(v===view.tab)})));
  const old=csvSlot.querySelector('a');if(old)URL.revokeObjectURL(old.href);
  csvSlot.replaceChildren(csv());
  body.replaceChildren(...(view.tab==='sales'?sales():view.tab==='ads'?ads():labour()));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：集計レポート'})),bar,body);
 paint();
 const events=['rough-ads','rough-expenses','vendor-settings','rough-shifts','rough-staff'],onChange=()=>paint();
 events.forEach(e=>addEventListener(e,onChange));
 return {title:'集計レポート',titleIcon:'chart-bar',node,mount(){},dispose(){events.forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

import {el,button,icon} from './elements.js';
import {toast,roughDialog,field,clipText,infoTip,askDelete} from './rough-settings-view.js';
import {sampleBookings,money,NOW,amount,taken,bookingHref,when,marksOf} from './rough-bookings-view.js';
import {flagName,quoteMarker} from './rough-settings-extra.js';
import {media,mediumName,tagLink,addMedium,removeMedium,DIRECT} from './rough-ads.js';
import {adSpend,expenseTotal} from './rough-expenses-view.js';
import {STAFF,PAY_HOW,workedBetween,soloStaff,people} from './rough-staff.js';
import {documentLink} from '../core/local-files.js';

// Rough of 集計レポート (売上管理): from the same bookings as 予約一覧.
// 売上: the money received in the period (by the date it was received, less refunds), by month
// or day, by payment method, by flag, and the counts of 受付・予約・お客様・支払い済みの利用.
// 広告の媒体: bookings and sales per medium from the tag on the link the customer came by
// (rough-ads.js), with ad spend from 経費 (種類「広告」). Sample rows only.
const pad=n=>String(n).padStart(2,'0');
const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const round2=n=>Math.round(n*100)/100;
const inRange=(t,from,to)=>{const d=ymd(t);return d>=from&&d<=to;};
const got=b=>b.status!=='cancelled';
// Money received in the period, each payment on its own date; refunds count on theirs.
function moves(from,to){
 const out=[];
 for(const b of sampleBookings()){
  for(const p of b.pays||[])if(inRange(p.t,from,to))out.push({b,t:p.t,how:p.how,sum:p.sum});
  for(const r of b.refunds||[])if(inRange(r.t,from,to))out.push({b,t:r.t,how:'返金',sum:-r.sum});
 }
 return out;
}
const table=(heads,rows,empty)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table'},
 el('thead',{},el('tr',{},heads.map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),
 el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty})))));
const num=text=>el('td',{class:'is-num',text});
const tally=(list,key)=>{const m=new Map();for(const x of list){const k=key(x);const v=m.get(k)||{n:0,sum:0};v.n++;v.sum=round2(v.sum+(x.sum||0));m.set(k,v);}return [...m].sort((a,b)=>b[1].sum-a[1].sum||b[1].n-a[1].n);};
// Charts are drawn here with plain boxes (no outside chart library), with the numbers beside them.
// Columns: one bar per day or month; the value shows when the pointer is on the bar.
function columns(points,fmt){
 const max=Math.max(0,...points.map(p=>p.value))||1,every=Math.ceil(points.length/12);
 return el('div',{class:'rough-chart-cols',role:'img','aria-label':points.map(p=>p.label+' '+fmt(p.value)).join('、')},
  ...points.map((p,i)=>el('div',{class:'rough-chart-col',title:p.label+'：'+fmt(p.value)},
   el('span',{class:'rough-chart-bar'+(p.value<0?' is-minus':''),style:'height:'+Math.max(p.value?2:0,Math.abs(p.value)/max*100)+'%'}),
   el('small',{text:i%every===0?p.short:''}))));
}
// Rows: one horizontal bar per item, with the count and the amount as numbers.
function bars(items,fmt){
 const max=Math.max(0,...items.map(x=>x.value))||1;
 return el('div',{class:'rough-chart-rows'},...items.map(x=>el('div',{class:'rough-chart-row'},
  el('span',{class:'rough-chart-label'},clipText(x.label)),
  el('span',{class:'rough-chart-track'},el('span',{class:'rough-chart-fill',style:'width:'+Math.max(x.value>0?1:0,x.value/max*100)+'%'})),
  el('span',{class:'rough-chart-num',text:fmt(x)}))));
}
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};

function linkDialog(redraw){
 const name=el('input',{type:'text',placeholder:'例：Instagram広告'}),f=field('媒体の名前',name,440);
 const out=el('div',{class:'rough-rep-made',hidden:true});
 const d=roughDialog('リンクを作る',el('div',{class:'rough-form'},f,out),{width:560,saveLabel:'リンクを作る',tip:'媒体の名前を入れると、その媒体だけの印の付いた予約フォームのリンクができます。\nそのリンクを、媒体のバナーや広告の飛び先にします。\nお客様がそのリンクから予約すると、予約に媒体が残り、ここで数えます。',onSave(){
  f.setError('');const v=name.value.trim();
  if(!v){f.setError('媒体の名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(media().some(m=>m.name===v)){f.setError('同じ名前の媒体があります。表のコピーから使ってください。');name.focus();return '入力を確認してください。';}
  const m=addMedium(v);redraw();copy(tagLink(m.key),m.name);}});
 return d;
}
async function copy(text,name){
 try{await navigator.clipboard.writeText(text);toast(name+'のリンクをコピーしました');}
 catch{roughDialog('リンク',el('div',{class:'rough-form'},el('p',{class:'root-setting-help',text:'コピーできなかったため、下のリンクを選んでコピーしてください。'}),el('input',{type:'text',readonly:true,value:text,class:'rough-rep-linkbox'})),{width:560});}
}

export function roughReportsView(me='',role='company_admin',query=new URLSearchParams()){
 const node=el('section',{class:'bookings-content rough-tool rough-reports'});
 const now=new Date(NOW),view={from:ymd(new Date(now.getFullYear(),now.getMonth(),1,12)),to:ymd(new Date(now.getFullYear(),now.getMonth()+1,0,12)),tab:['sales','ads','labour'].includes(query.get('tab'))?query.get('tab'):'sales',by:'day'};
 const from=el('input',{type:'date','aria-label':'期間の始め',value:view.from}),to=el('input',{type:'date','aria-label':'期間の終わり',value:view.to});
 from.addEventListener('change',()=>{view.from=from.value;paint();});to.addEventListener('change',()=>{view.to=to.value;paint();});
 const tabs=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'集計の種類'}),body=el('div',{class:'rough-rep-body'});
 const csvSlot=el('span');
 const bar=el('div',{class:'filters rough-rep-bar'},el('span',{class:'rough-exp-period'},from,'〜',to),tabs,csvSlot);
 function csv(){
  const list=sampleBookings().filter(b=>b.at&&inRange(b.at,view.from,view.to));
  const lines=[['受付番号','予約日時','お客様','サービス','確定金額','受け取った金額','返金','支払方法','広告の媒体','フラグ','対応状況'],
   ...list.map(b=>[b.no,when(b.at),b.name,b.service,b.status==='cancelled'?0:amount(b),round2(taken(b)),b.refunded||0,[...new Set((b.pays||[]).map(p=>p.how))].join('・'),mediumName(b.via),flagName(b.flag),b.status==='cancelled'?'キャンセル':b.status])];
  const blob=new Blob(['﻿'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'});
  return documentLink(el('a',{class:'rough-side rough-rep-csv',download:'売上_'+view.from+'_'+view.to+'.csv'},icon('download'),' CSVを出力'),URL.createObjectURL(blob));
 }
 function sales(){
  const m=moves(view.from,view.to),total=round2(m.reduce((n,x)=>n+x.sum,0));
  const booked=sampleBookings().filter(b=>got(b)&&b.at&&inRange(b.at,view.from,view.to)),asked=sampleBookings().filter(b=>inRange(b.got,view.from,view.to));
  const kpis=el('div',{class:'dashboard-kpis rough-rep-kpis'},...[['売上',money(total)],['受付',asked.length+'件'],...(quoteMarker()?[[quoteMarker(),asked.filter(b=>marksOf(b).includes(quoteMarker())).length+'件']]:[]),['予約',booked.length+'件'],['お客様',new Set(booked.map(b=>b.id)).size+'人'],['支払い済みの利用',booked.filter(b=>b.paid).length+'回']]
   .map(([k,v])=>el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v}))));
  const by=el('div',{class:'rough-dash-tabs',role:'tablist','aria-label':'まとめ方'},...[['day','日別'],['month','月別']].map(([v,l])=>button(l,()=>{view.by=v;paint();},{class:'rough-dash-tab'+(v===view.by?' is-on':''),role:'tab','aria-selected':String(v===view.by)})));
  const key=view.by==='day'?x=>ymd(x.t):x=>ymd(x.t).slice(0,7);
  const time=tally(m,key).sort((a,b)=>a[0].localeCompare(b[0])),slots=[];
  for(const d=new Date(view.from+'T12:00');ymd(d)<=view.to&&slots.length<400;view.by==='day'?d.setDate(d.getDate()+1):d.setMonth(d.getMonth()+1,1)){const k=view.by==='day'?ymd(d):ymd(d).slice(0,7);if(!slots.includes(k))slots.push(k);}
  const byKey=new Map(time),points=slots.map(k=>({label:k.replaceAll('-','/'),short:view.by==='day'?String(Number(k.slice(8))):Number(k.slice(5))+'月',value:byKey.get(k)?.sum||0}));
  const card=(title,tools,content,tip)=>el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},title,tip?infoTip(tip,title+'の説明'):null),tools),content);
  return [kpis,el('div',{class:'rough-rep-grid'},
   card(view.by==='day'?'日別の売上':'月別の売上',by,el('div',{},columns(points,money),el('div',{class:'rough-rep-scroll'},table([['日付'],['件数','is-num'],['売上','is-num']],time.map(([k,v])=>el('tr',{},el('td',{text:k.replaceAll('-','/')}),num(v.n+'件'),num(money(v.sum)))),'この期間の売上はありません。'))),'受け取った日ごとの金額です（返金は返した日に引きます）。'),
   el('div',{class:'rough-rep-stack'},
    card('支払方法別',null,bars(tally(m,x=>x.how).map(([k,v])=>({label:k,value:v.sum,n:v.n})),x=>x.n+'件・'+money(x.value))),
    card('フラグ別',null,bars(tally(m,x=>flagName(x.b.flag)).map(([k,v])=>({label:k,value:v.sum,n:v.n})),x=>x.n+'件・'+money(x.value))),
    card('問い合わせのきっかけ',null,bars(tally(asked,b=>b.found||'未回答').sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>({label:k,value:v.n})),x=>x.value+'件'),'予約フォームで、お客様が答えた「当社を知ったきっかけ」です（受付日で数えます）。')))];
 }
 function ads(){
  const asked=sampleBookings().filter(b=>inRange(b.got,view.from,view.to)),spend=adSpend(view.from,view.to);
  const keys=[...media().map(m=>m.key),''];
  const rows=keys.map(k=>{const list=asked.filter(b=>(b.via||'')===k),booked=list.filter(b=>got(b)&&b.at),sales=round2(list.filter(b=>got(b)&&b.at).reduce((n,b)=>n+amount(b),0)),cost=k?spend[k]||0:null;
   const m=media().find(x=>x.key===k);
   return el('tr',{},el('td',{},clipText(mediumName(k))),num(list.length+'件'),num(booked.length+'件'),num(money(sales)),num(cost==null?'—':money(cost)),num(cost&&booked.length?money(round2(cost/booked.length)):'—'),
    el('td',{class:'rough-rep-acts'},m?el('div',{class:'rough-actions'},
     button(icon('copy'),()=>copy(tagLink(m.key),m.name),{class:'rough-icon-button','aria-label':m.name+'のリンクをコピー',title:'リンクをコピー'}),
     button(icon('trash'),async()=>{if(!await askDelete(m.name))return;removeMedium(m);paint();toast('媒体を削除しました');},{class:'rough-icon-button rough-icon-delete','aria-label':m.name+'を削除',title:'媒体を削除'})):null));});
  const sum=k=>asked.filter(b=>k?(b.via||''):!(b.via||'')).length;
  const chart=bars(keys.map(k=>{const list=asked.filter(b=>(b.via||'')===k);return {label:mediumName(k),value:list.filter(b=>got(b)&&b.at).length,n:list.length,sales:round2(list.filter(b=>got(b)&&b.at).reduce((n,b)=>n+amount(b),0))};}),x=>x.value+'件・'+money(x.sales));
  return [el('div',{class:'dashboard-kpis rough-rep-kpis'},...[['受付',asked.length+'件'],['媒体から',sum(true)+'件'],[DIRECT,sum(false)+'件'],['広告費',money(round2(Object.values(spend).reduce((n,v)=>n+v,0)))]].map(([k,v])=>el('article',{class:'dashboard-kpi'},el('small',{text:k}),el('strong',{text:v})))),
   el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},'広告の媒体ごと',infoTip('お客様が押して来たリンクの印で数えます（期間は受付日）。\n押した後に電話で予約した人や、紹介の人は「不明（直接）」になります。\n広告費は、経費で種類「広告」にして媒体を選んだものを合計します。\n売上は、予約の金額（確定金額があればその金額）の合計です。\n1件あたりの広告費＝広告費÷予約。','広告の媒体ごとの説明')),
     el('span',{class:'rough-rep-tools'},el('a',{class:'rough-side',href:'#/expenses/?rough=1'},'経費で広告費を入れる'),button([icon('plus'),' リンクを作る'],()=>linkDialog(paint),{class:'primary'}))),
    el('h4',{class:'rough-rep-sub',text:'媒体ごとの予約'}),chart,
    el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-rep-table rough-rep-ads'},
     el('thead',{},el('tr',{},[['媒体'],['受付','is-num'],['予約','is-num'],['売上','is-num'],['広告費','is-num'],['1件あたり','is-num'],['']].map(([text,cls])=>el('th',{scope:'col',class:cls||'',text})))),el('tbody',{},rows))))];
 }
 // 人件費と利益 (叩き台): staff pay is not decided per booking, so it is counted from 勤怠 — days and
 // hours worked in the period × 時給・日当, and 月給 by the share of its month. How to count it is to be
 // decided with the owner when 売上管理 is built (仕様書/売上管理.md「人件費の算出方法」).
 function labour(){
  // Only the days up to today: pay for days not yet worked has not been spent.
  const today=ymd(NOW),until=view.to<today?view.to:today,days=Math.max(0,(Date.parse(until)-Date.parse(view.from))/864e5+1);
  const rows=STAFF.filter(s=>people().includes(s.name)).map(s=>{const w=workedBetween(s.name,view.from,until,today),p=s.pay;
   const monthDays=new Date(+view.from.slice(0,4),+view.from.slice(5,7),0).getDate();
   const cost=round2(p.how==='hour'?w.hours*p.rate:p.how==='day'?w.days*p.rate:p.rate*Math.min(1,days/monthDays));
   return {s,w,cost};});
  const sales=round2(moves(view.from,view.to).reduce((n,x)=>n+x.sum,0)),spent=expenseTotal(view.from,view.to),staff=round2(rows.reduce((n,r)=>n+r.cost,0)),profit=round2(sales-spent-staff);
  const card=(title,content,tip)=>el('article',{class:'dashboard-card'},el('div',{class:'rough-dash-head'},el('h3',{},title,tip?infoTip(tip,title+'の説明'):null)),content);
  return [el('div',{class:'dashboard-kpis rough-rep-kpis'},...[['売上',money(sales)],['経費',money(spent)],['人件費',money(staff)],['利益',money(profit)]].map(([k,v])=>el('article',{class:'dashboard-kpi'+(k==='利益'&&profit<0?' is-minus':'')},el('small',{text:k}),el('strong',{text:v})))),
   el('div',{class:'rough-rep-grid'},
    card('売上・経費・人件費・利益',bars([['売上',sales],['経費',spent],['人件費',staff],['利益',Math.max(0,profit)]].map(([label,value])=>({label,value})),x=>money(x.value)),'利益＝売上－経費－人件費。\n売上は受け取った日、経費は支払日で数えます。\n経費は、経費の画面の「予約の経費」と「事業の経費」の合計です（修正依頼中は除く）。'),
    card(soloStaff()?'自分の人件費':'スタッフ別の人件費',el('div',{},bars(rows.map(r=>({label:r.s.name,value:r.cost})),x=>money(x.value)),
     table([['スタッフ'],['払い方'],['単価','is-num'],['出勤日数','is-num'],['働いた時間','is-num'],['人件費','is-num']],rows.map(r=>el('tr',{},el('td',{},clipText(r.s.name)),el('td',{text:PAY_HOW[r.s.pay.how]}),num(money(r.s.pay.rate)),num(r.w.days+'日'),num(r.w.hours+'時間'),num(money(r.cost)))),'スタッフがいません。')),
     '勤怠から数えます：期間のうち今日までの分を数えます。勤務開始・終了を押した日はその時刻（実績）、押していない日は予定の勤務です。\n時給は働いた時間×時給、日当は出勤日数×日当、月給は数えた日数の分だけ（その月の日数で割ります）。\n数え方は叩き台です。売上管理を作る時に決めます。'))];
 }
 function paint(){
  tabs.replaceChildren(...[['sales','売上'],['ads','広告の媒体'],['labour','人件費と利益']].map(([v,l])=>button(l,()=>{view.tab=v;paint();},{class:'rough-dash-tab'+(v===view.tab?' is-on':''),role:'tab','aria-selected':String(v===view.tab)})));
  const old=csvSlot.querySelector('a');if(old)URL.revokeObjectURL(old.href);
  csvSlot.replaceChildren(csv());
  body.replaceChildren(...(view.tab==='sales'?sales():view.tab==='ads'?ads():labour()));
 }
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：集計レポート'})),bar,body);
 paint();
 const onChange=()=>paint();['rough-ads','rough-expenses','vendor-settings','rough-shifts'].forEach(e=>addEventListener(e,onChange));
 return {title:'集計レポート',titleIcon:'chart-bar',node,mount(){},dispose(){['rough-ads','rough-expenses','vendor-settings','rough-shifts'].forEach(e=>removeEventListener(e,onChange));document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

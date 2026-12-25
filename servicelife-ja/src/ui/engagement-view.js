import {el,button,icon,select} from './elements.js';
import {roughOn} from './rough-mode.js';
import {countCards} from './rough-cards.js';
import {searchBox} from './rough-search.js';
import {infoTip} from './rough-settings-view.js';
import {localPreviewEditor} from './local-preview-editor.js';
export const engagementRoutes=['/marketing/','/satisfaction/','/reputation/','/analytics/dashboard/'];
const titles={'/marketing/':'販促施策','/satisfaction/':'顧客満足度','/reputation/':'口コミ管理ダッシュボード','/analytics/dashboard/':'販促効果の分析'};
const table=(data,empty='',style='')=>el('div',{class:'engagement-table '+style},el('table',{},el('thead',{},el('tr',{},data.columns.map(text=>el('th',{text})))),el('tbody',{},data.rows.length?data.rows.map(row=>el('tr',{},row.map(parts=>el('td',{},parts.map((text,i)=>el(i?'small':'span',{text})))))):el('tr',{},el('td',{colspan:data.columns.length,class:'engagement-empty',text:empty})))));
const kpis=(rows,cl='')=>el('div',{class:'engagement-kpis '+cl},rows.map(([label,value,sub])=>el('article',{},el('small',{text:label}),el('strong',{text:value}),sub?el('p',{text:sub}):null)));
const control=f=>el(f.tag,{id:f.id,...(f.tag==='input'?{type:f.type}:{}),...(f.tag!=='select'?{value:f.value,placeholder:f.placeholder}:{}),...(f.min?{min:f.min}:{}),...(f.max?{max:f.max}:{})},f.options.map(o=>el('option',{value:o.value,label:o.label,text:o.text})));
const HEAD_TIP='作業の後のアンケートで、お客様が答えた内容を見る画面です。\n\n評価の平均と、お客様ごとの評価やコメントが分かります。\nふだんは、低い評価やコメントを読んで、次の対応に生かします。\n\n・顧客推奨度（NPS）：勧めたい人の割合から、勧めたくない人の割合を引いた数';
// 顧客満足度 on the new screens: the same numbers and columns in their one frame (ui/rough-frame.css), the answers searched by
// word and narrowed by rating, as the other lists.
function roughSatisfaction(d){
 const view={q:'',rate:''},rows=d.rows||[],tbody=el('tbody'),cards=el('div',{class:'dashboard-kpis'}),COLS=['お客様','担当スタッフ','評価','顧客推奨度（NPS）','おすすめ度','コメント','日付'];
 const search=el('input',{type:'search',placeholder:'顧客名・スタッフ・コメントで検索','aria-label':'アンケートの回答を検索'});search.addEventListener('input',()=>{view.q=search.value.trim().toLowerCase();paint();});
 const words=parts=>[parts].flat().join(' ');
 function paint(){
  const shown=rows.filter(r=>(!view.q||r.map(words).join(' ').toLowerCase().includes(view.q))&&(!view.rate||words(r[2]).startsWith(view.rate)));
  tbody.replaceChildren(...shown.map(r=>el('tr',{},r.map(x=>el('td',{text:words(x)})))));
  if(!shown.length)tbody.append(el('tr',{},el('td',{colspan:COLS.length,class:'empty',text:rows.length?'この条件の回答はありません。':'アンケートの回答はまだありません。'})));
 }
 countCards(cards,[['回答',d.total_responses+'件'],['平均評価',Number(d.avg_rating).toFixed(1)+'/5'],['顧客推奨度（NPS）',d.nps],['他の人にも勧めたい',d.would_recommend_pct+'%'],['星5の口コミ',d.five_star_count+'件']].map(([label,value])=>({label,value:String(value)})));
 paint();
 return el('section',{class:'bookings-content rough-tool rough-satisfaction is-cards','data-engagement':'/satisfaction/'},
  el('div',{class:'filters rough-frame-row',role:'search','aria-label':'回答を絞り込む'},searchBox(search),select('評価',[{value:'',label:'すべての評価'},...[5,4,3,2,1].map(n=>({value:String(n),label:'星'+n}))],'',v=>{view.rate=v;paint();})),cards,
  el('div',{class:'table-scroll'},el('table',{class:'booking-table'},el('thead',{},el('tr',{},COLS.map(text=>el('th',{scope:'col',text})))),tbody)));
}
export function engagementView(data,path){
 if(path==='/satisfaction/'&&roughOn())return {headTip:infoTip(HEAD_TIP,'顧客満足度の説明'),title:titles[path],titleIcon:'smile',node:roughSatisfaction(data.satisfaction),mount(){},dispose(){}};
 const node=el('section',{class:'engagement-content engagement-'+path.split('/')[1],'data-engagement':path}),charts=[];let add=null,mount=()=>{},headerExtra=null;
 if(path==='/marketing/'){
  const d=data.marketing;node.append(kpis(['キャンペーン一覧','送信したメール','開封済み','紹介','成約済み','顧客に付与したクレジット'].map((x,i)=>[x,(i===5?'$':'')+d.stats[i]]),'marketing-kpis'));
  const panel=(heading,cols,empty,...content)=>el('article',{class:'engagement-panel'},el('h3',{text:heading}),content,table({columns:cols,rows:[]},empty));
  node.append(panel('キャンペーン一覧',['名称','種類','対応状況','送信先','送信済み','開封済み','開封率','日付'],'広告キャンペーンはまだありません'),panel('新規開拓 （担当エリア内で、まだ取引がない相手への営業リスト）',['事業者','対応状況','メールアドレス','電話番号','郵便番号','接触回数','開封数・クリック数','ウェブサイト',''],'条件に一致する見込み客はいません',el('p',{class:'engagement-muted',text:'見込み客リストはまだありません。'}),el('div',{class:'engagement-filters'},d.fields.map(control))),panel('紹介',['紹介した方','紹介された方','電話番号','対応状況','クレジット','日付'],'紹介はまだありません'));
  add=()=>localPreviewEditor('キャンペーンを作成',[{key:'name',label:'名称',required:true},{key:'channel',label:'種類',options:[['email','メール'],['sms','SMS']]},{key:'audience',label:'対象',options:[['all','すべての顧客'],['existing','利用経験のある顧客'],['leads','見込み客']]},{key:'message',label:'本文',type:'textarea',required:true}],values=>{const tbody=node.querySelector('.engagement-panel tbody');if(tbody.querySelector('.engagement-empty'))tbody.replaceChildren();tbody.append(el('tr',{},[values.name,values.channel==='email'?'メール':'SMS','下書き（確認用）',values.audience==='all'?'すべての顧客':values.audience==='existing'?'利用経験のある顧客':'見込み客',0,0,'—','—'].map(text=>el('td',{text}))));node.querySelector('.marketing-kpis strong').textContent=tbody.children.length;});
 }else if(path==='/satisfaction/'){
  const d=data.satisfaction;node.append(kpis([['回答',d.total_responses],['平均評価',Number(d.avg_rating).toFixed(1)+'/5'],['顧客推奨度（NPS）',d.nps],['他の人にも勧めたい',d.would_recommend_pct+'%'],['星5の口コミ',d.five_star_count]],'satisfaction-kpis'),table({columns:['お客様','担当スタッフ','評価','顧客推奨度（NPS）','おすすめ度','コメント','日付'],rows:[]},'アンケートの回答はまだありません。「管理 → 顧客満足度」でアンケートのひな形を設定してください。'));
 }else if(path==='/reputation/'){
  const d=data.reputation;node.append(kpis(d.kpis));const funnel=el('article',{class:'engagement-panel'},el('h3',{},icon('filter'),' 成約までの各段階'));
  d.funnel.forEach(([label,count],i)=>{const match=count.match(/\((\d+)%\)/),width=i?Number(match?.[1]||0):100;funnel.append(el('div',{class:'engagement-funnel'},el('b',{text:label}),el('div',{class:'engagement-funnel-track'},el('span',{style:'width:'+width+'%'})),el('strong',{text:count})))});node.append(funnel,el('div',{class:'engagement-segments'},d.segments.map(([value,label,percent])=>el('article',{},el('strong',{text:value}),el('b',{text:label}),el('small',{text:percent})))));
  node.append(el('article',{class:'engagement-panel'},el('h3',{},icon('history'),' 最近の履歴（直近20件）'),d.activity.map(parts=>el('div',{class:'engagement-activity'},parts.map((text,i)=>el(i===1?'b':i===2?'span':'small',{class:'activity-part-'+i,text}))))),el('article',{class:'engagement-panel'},el('h3',{},icon('trophy'),' 推奨者の多いスタッフ上位10名'),table(d.leaderboard,'','light')));
  let enabled=d.enabled;const enabledText=el('span',{text:enabled?'有効':'無効'}),toggle=button('',()=>{enabled=!enabled;toggle.classList.toggle('active',enabled);toggle.setAttribute('aria-checked',String(enabled));enabledText.textContent=enabled?'有効':'無効'},{class:'engagement-switch'+(enabled?' active':''),id:'toggle-enabled',role:'switch','aria-label':'口コミ管理を有効にする','aria-checked':String(enabled)}),fields={};d.fields.forEach(f=>fields[f.id]=control(f));
  const label=(name,id)=>el('label',{},el('span',{text:name}),fields[id]);const settings=el('div',{class:'engagement-settings',hidden:true},el('label',{},el('span',{text:'口コミ管理を有効にする'}),el('div',{class:'engagement-toggle'},toggle,enabledText)),el('div',{class:'engagement-setting-row'},label('GoogleビジネスプロフィールのURL','google_business_url'),label('Googleの場所ID','google_place_id')),el('div',{class:'engagement-setting-row thirds'},label('作業完了から送信までの時間','delay_hours'),label('推奨者とする回答点数の境界（0～10）','promoter_threshold'),label('批判者とする回答点数の境界（0～10）','detractor_threshold')),label('SMS文面：最初の推奨度アンケート','sms_initial'),label('SMS文面：推奨者向け','sms_promoter'),label('SMS文面：中立者向け','sms_passive'),label('SMS文面：批判者向け','sms_detractor'),button('設定を保存',()=>{},{class:'engagement-save'}));
  const open=button([icon('cog'),' 設定',icon('chevron-down')],()=>{settings.hidden=!settings.hidden;open.setAttribute('aria-expanded',String(!settings.hidden))},{class:'engagement-settings-heading','aria-expanded':'false'});node.append(el('article',{class:'engagement-panel'},open,settings));
 }else{
  const d=data.analytics;headerExtra=el('span',{class:'engagement-period',text:'2026年11月26日までのデータ'});node.append(el('h3',{class:'analytics-period'},'過去7日間 ',el('small',{text:'（11月19日〜11月26日）'})),kpis(d.kpis,'analytics-kpis'));
  const canvases={};const cards=d.cards.map((c,i)=>{const body=el('article',{class:'engagement-panel analytics-card analytics-card-'+i},el('div',{class:'analytics-title'},el('h3',{text:c.title}),el('small',{text:c.subtitle})));if(c.chart){const canvas=el('canvas',{id:c.chart});canvases[c.chart]=canvas;body.append(el('div',{class:'analytics-chart'+(c.chart==='traffic-chart'?' tall':'')},canvas))}if(c.table)body.append(table(c.table,'','analytics-table'));c.extra.forEach((parts,j)=>body.append(el('div',{class:'analytics-extra extra-'+j},parts.map((text,k)=>el(k?'p':'div',{text})))));return body});
  // Stable, independently constructed sections match the captured page order.
  for(const indices of [[0],[1,2],[3],[4,5],[6,7],[8,9],[10]])node.append(el('div',{class:'analytics-grid'+(indices.length===2?' two':'')},indices.map(i=>cards[i])));
  mount=()=>{const colors=['#1b5e20','#43a047','#4a90e2','#f5a623','#9b59b6'];for(const c of d.charts){const pie=c.type==='doughnut';const labels=pie?c.labels:c.series[0].points.map(p=>p.x);const ds=c.series.map((s,i)=>({label:({'CF visitors':'訪問者数','GA sessions':'GA4の訪問回数','GA4 sessions':'GA4の訪問回数','Inbound calls':'着信','Answered calls':'応答済み','Answered':'応答済み','Contact form':'問い合わせフォーム','Contact forms':'問い合わせフォーム','Webchat':'ウェブチャット'})[s.label]||s.label,data:s.points.map(v=>typeof v==='object'?v.y:v),backgroundColor:pie?colors:(i===0?'#1b5e2022':'transparent'),borderColor:pie?'#fff':colors[i],borderWidth:pie?1:2,fill:!pie&&i===0,tension:.3,pointRadius:0,...(!pie&&i===1?{borderDash:[4,4]}:{})}));charts.push(new Chart(canvases[c.id],{type:c.type,data:{labels,datasets:ds},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}},...(pie?{}:{scales:{x:{grid:{display:false},ticks:{maxRotation:0,autoSkip:true,maxTicksLimit:c.id==='traffic-chart'?30:15,font:{size:9},callback(v){const s=this.getLabelForValue(v);return Number(s.slice(5,7))+'/'+Number(s.slice(8))}}},y:{beginAtZero:true,ticks:{font:{size:10}},grid:{color:'#e5e9ed'}}}})}}))}};
 }
 return {title:titles[path],titleIcon:{'/marketing/':'bullhorn','/satisfaction/':'smile','/reputation/':'star','/analytics/dashboard/':'chart-line'}[path],headerClass:'engagement-header'+(path.startsWith('/analytics/')?' analytics-header':''),headerExtra,add,addLabel:'キャンペーンを作成',node,mount,dispose(){charts.forEach(c=>c.destroy())}};
}

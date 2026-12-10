import {el,button,icon} from './elements.js';
import {ask,JOBS,OUT_OF_SCOPE,roomFor} from './rough-ai-agent.js';
import {aiTestAvailable} from '../core/test-ai.js';
import {openExpenseDraft} from './rough-expenses-view.js';
import {giveTasks,solo} from './rough-tasks.js';
import {bookingHref,money,sampleBookings} from './rough-bookings-view.js';
import {opensBookings} from './rough-chores.js';
import {refCard} from './rough-chat-cards.js';
import {toast} from './rough-settings-view.js';
import {bars} from './rough-reports-view.js';

// The スキマくんAI window, always at the bottom left of the new screens (?rough=1), as the AI
// assistant of the original admin screens. One place to ask; the answer is a draft card and the
// person presses the button that saves it. The talk is kept in this browser tab, per person, and
// written only when something is asked.
// 2026-12-10 本人と決めた: the bookings, expenses and tasks an answer names are shown as cards drawn
// here from the app's own data (the agent gives only which ones), looking like 社内チャット's cards;
// a draft is changed in the talk (どこを直しますか？) and still saved by the person.
const STORE='sukimakun-preview-ai-2';
const talks=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||{};}catch{return {};}})();
const keep=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(talks));}catch{/* kept until reload */}};
const pad=n=>String(n).padStart(2,'0');
const dayText=s=>{if(!s)return '期日なし';const d=new Date(s+'T12:00');return (d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）';};

function shrink(file){
 return new Promise(done=>{const r=new FileReader();
  r.onload=()=>{const img=new Image();img.onload=()=>{const k=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);done(c.toDataURL('image/jpeg',0.85).split(',')[1]||'');};img.onerror=()=>done('');img.src=String(r.result);};
  r.onerror=()=>done('');r.readAsDataURL(file);});
}

export function roughAssistant(){
 let who=null,open=false,busy=false;
 const feed=el('div',{class:'rough-ai-feed',role:'log','aria-live':'polite'});
 // 2026-12-11 本人: the placeholder says what it will not answer, and the line under the input is always
 // there (as under ChatGPT's and Claude's inputs): 「書いておくだけでも抑止力には繋がる」.
 const ASK='やりたいことを書いてください（スキマくんに関係ない話題にはお答えできません）';
 const box=el('textarea',{rows:'1','aria-label':'スキマくんAIへの依頼',placeholder:ASK});
 // The input grows with what is written, or with the placeholder while it is empty (up to the CSS max).
 const fit=()=>{box.style.height='auto';box.style.height=box.scrollHeight+2+'px';};
 box.addEventListener('input',fit);
 const send=button('送信',()=>submit(),{class:'primary rough-ai-send'});
 // A receipt photo (JPEG・PNG) for an expense draft: chosen here, read on this Mac, never kept.
 let photo=null;
 const pick=el('input',{type:'file',accept:'image/jpeg,image/png',hidden:true});
 const attach=button(icon('receipt'),()=>pick.click(),{class:'rough-ai-send','aria-label':'領収書の写真を付ける',title:'領収書の写真を付ける',style:'width:40px;padding:0;font-size:17px'});
 const photoName=el('span');
 const photoLine=el('div',{class:'rough-ai-sub',hidden:true,style:'display:flex;align-items:center;gap:6px;padding:8px 12px 0'},icon('receipt'),photoName,
  button('×',()=>setPhoto(null),{'aria-label':'写真を外す',title:'写真を外す',style:'border:0;background:none;padding:0 6px;font-size:16px;line-height:1'}));
 function setPhoto(f){photo=f&&/^image\/(jpeg|png)$/.test(f.type)?f:null;pick.value='';photoName.textContent=photo?'領収書の写真：'+photo.name:'';photoLine.hidden=!photo;box.placeholder=photo?'ひとこと足せます（例：カードで立替、軽トラ）':ASK;fit();if(f&&!photo)toast('JPEGかPNGの写真を選んでください');}
 pick.addEventListener('change',()=>setPhoto(pick.files[0]));
 const close=button('×',()=>setOpen(false),{class:'rough-ai-close','aria-label':'閉じる',title:'閉じる'});
 // Claude Haiku 5.5 answers (2026-12-11 本人「Haikuを使います」); the request goes to Anthropic, so it says so.
 const modelLine=aiTestAvailable?el('div',{class:'rough-ai-sub',style:'padding:6px 12px;border-bottom:1px solid var(--border)',text:'答えるAI：Claude Haiku 5.5（頼みの文と写真をAnthropicに送ります。見本のデータだけ）'}):'';
 const panel=el('section',{class:'rough-ai-panel',role:'dialog','aria-label':'スキマくんAI',hidden:true},
  el('header',{class:'rough-ai-head'},el('span',{class:'rough-ai-mark','aria-hidden':'true'},icon('robot')),el('div',{},el('strong',{text:'スキマくんAI'}),el('small',{text:'スキマくんの操作をお手伝いします'})),close),
  modelLine,feed,photoLine,el('div',{class:'rough-ai-compose'},attach,pick,box,send),
  el('p',{class:'rough-ai-note',text:'AIは間違えることがあります。保存の前に内容を確かめてください。'}));
 const launcher=button(icon('robot'),()=>setOpen(!open),{class:'rough-ai-launcher','aria-label':'スキマくんAIを開く',title:'スキマくんAI','aria-expanded':'false'});
 // The launcher sits in the sidebar footer, beside ログアウト (2026-12-10 本人: the round button over the page was in the way).
 const root=el('div',{class:'rough-ai',hidden:true},panel);
 document.body.append(root);
 // Enter sends, Shift+Enter starts a new line; Enter that confirms Japanese input never sends.
 box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey)return;e.preventDefault();submit();});
 // A card's link (予約一覧で開く) goes to that screen; the window closes so the screen is seen.
 feed.addEventListener('click',e=>{if(e.target.closest?.('.rough-chat-ref a[href^="#"]'))setOpen(false);});
 // Esc closes it wherever the focus is, unless a dialog is open (that Esc belongs to the dialog).
 document.addEventListener('keydown',e=>{if(!open||e.key!=='Escape'||e.isComposing||document.querySelector('dialog[open]'))return;e.preventDefault();const inside=panel.contains(document.activeElement);setOpen(false);if(inside&&launcher.isConnected)launcher.focus();});
 const talk=()=>talks[who.me]||(talks[who.me]=[]);
 function setOpen(v){open=v;panel.hidden=!v;launcher.classList.toggle('is-open',v);launcher.setAttribute('aria-expanded',String(v));launcher.setAttribute('aria-label',v?'スキマくんAIを閉じる':'スキマくんAIを開く');if(v){paint();fit();box.focus();}}

 const bubble=(from,...body)=>el('div',{class:'rough-ai-msg is-'+from},...body);
 const card=m=>{const a=m.answer;return a?answer(a,m):'';};
 // A screen of the person's own menu (only the ones they can open): its link and name.
 const screen=route=>{const a=[...document.querySelectorAll('nav.menu a')].find(x=>(x.getAttribute('href')||'').replace(/^#[a-z_]*/,'')===route);return a?{href:a.getAttribute('href'),name:a.title||a.textContent.trim()}:null;};
 const openButton=(route,cls='')=>{const s=screen(route);return s?button(s.name+'を開く',()=>{setOpen(false);location.hash=s.href;},{class:cls}):'';};
 const hm=s=>{const d=new Date(s);return pad(d.getHours())+':'+pad(d.getMinutes());};
 const row=(k,v,...end)=>el('div',{class:'rough-ai-line',style:'align-items:center'},el('span',{text:k}),el('strong',{text:v,style:'flex:1'}),...end);
 const head=t=>el('p',{class:'rough-ai-sub',text:t,style:'margin:8px 0 2px;font-weight:600'});
 // The cards of the things themselves, as they are now: 社内チャット's cards (rough-chat-cards.js),
 // drawn from the app's data by their numbers.
 const bookingRef=no=>refCard({type:'booking',id:no},who.me,who.role);
 const expenseRef=id=>refCard({type:'expense',id},who.me,who.role);
 const taskRef=id=>refCard({type:'task',id},who.me,who.role);
 // A line of a draft; the fields just changed in the talk are marked.
 const field=(k,v,a,label=k)=>el('div',{class:'rough-ai-line'},el('span',{text:k}),el('strong',{text:v}),a.edited?.includes(label)?el('small',{class:'rough-ai-sub',text:'直しました',style:'margin-left:6px;color:#2e7d32'}):'');
 // What the draft asks next: the fields it could not read, or what to change.
 const nextAsk=(a,save)=>a.missing?.length?a.missing.join('・')+'が分かりませんでした。'+a.missing.join('・')+'を書いてください（例：'+(a.missing.includes('金額')?'金額は72.80ドル':a.missing.includes('種類')?'種類は燃料':'内容は段ボールを届ける')+'）。'
  :'どこを直しますか？ よければ「'+save+'」を押してください。';
 function answer(a,m){
  if(!a.ok)return bubble('ai',el('p',{class:a.denied?'rough-ai-warn':'',text:a.reason}));
  if(a.job==='other')return bubble('ai',el('p',{text:OUT_OF_SCOPE}),el('p',{class:'rough-ai-sub',text:'今できること：'+JOBS.map(j=>j[1]).join('・')}));
  if(a.job==='time')return bubble('ai',el('p',{text:a.text}));
  if(a.job==='hello')return bubble('ai',el('p',{text:a.text}),a.jobs?el('ul',{class:'rough-ai-jobs'},JOBS.map(([,name,example])=>el('li',{},el('strong',{text:name}),el('span',{text:example})))):'');
  // One word (経費): the question back, with the choices as buttons.
  if(a.job==='clarify')return bubble('ai',el('p',{text:a.text}),el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},
   ...a.choices.map(c=>c.say?button(c.say,()=>submit(c.say)):openButton(c.open))));
  if(a.job==='guide')return bubble('ai',el('p',{text:a.text}),a.example?el('p',{class:'rough-ai-sub',text:a.example}):'',a.open?el('div',{class:'rough-ai-acts'},openButton(a.open)):'');
  if(a.job==='total')return bubble('ai',el('p',{text:dayText(a.from)+'〜'+dayText(a.to)+'の'+a.label+'は、'+money(a.sum)+' です。'}),el('div',{class:'rough-ai-acts'},openButton(a.open)));
  if(a.job==='schedule')return bubble('ai',el('p',{text:dayText(a.day)+'の予定です。'}),
   el('div',{class:'rough-ai-card'},head('予約'+(a.nos.length?'（'+a.nos.length+(a.more?'件以上':'件')+'）':'')),
    ...(a.nos.length?a.nos.map(no=>sampleBookings().find(b=>b.no===no)).filter(Boolean).map(b=>row(hm(b.at),b.name+' 様・'+b.service,opensBookings(who.role)?button('開く',()=>{setOpen(false);location.hash=bookingHref(b.no);},{style:'padding:2px 12px;min-height:28px'}):'')):[el('p',{class:'rough-ai-sub',text:'予約はありません。'})]),
    head('勤務'),...(a.shifts.length?a.shifts.map(x=>row(x.from,x.who,el('small',{class:'rough-ai-sub',text:'〜'+x.to}))):[el('p',{class:'rough-ai-sub',text:'勤務の予定はありません。'})]),
    a.tasks.length?head('あなたのタスク'):'',...a.tasks.map(t=>row(t.time||'期日',t.text+(t.who&&t.who!==who.me?'（'+t.who+'）':''))),
    el('div',{class:'rough-ai-acts'},openButton('/calendar/'))));
  if(a.job==='expense'){const d=a.draft,save=solo()?'開いて保存':'開いて申請';
   if(m.saved)return bubble('ai',el('p',{text:solo()?'保存しました。':'申請しました。'}),expenseRef(m.saved));
   // Nothing changed: only the question; the draft above stays as it is.
   if(a.unclear)return bubble('ai',el('p',{text:a.hint||'どこを直すか分かりませんでした（例：金額は80ドル、支払方法は現金）。'}));
   const said=a.edited?.length?'直しました（'+a.edited.join('・')+'）。':(a.fromPhoto?'領収書の写真から':'')+'経費の下書きを作りました。';
   return bubble('ai',el('p',{text:said}),
    el('div',{class:'rough-ai-card'+(m.done?' is-done':'')},field('種類',d.kind||'（まだ）',a),field('支払日',dayText(d.day),a),field('金額',d.sum?money(d.sum):'（まだ）',a),field('支払方法',d.pay,a),d.route?field('承認先',d.route,a):'',d.car?field('車両',d.car,a):'',d.memo?field('用途',d.memo,a):'',
     a.check?.length?el('p',{class:'rough-ai-warn',text:a.check.join('・')+'は読み取りがあいまいです。確かめてください。'}):'',
     a.fromPhoto&&!m.done?el('p',{class:'rough-ai-sub',text:'写真から読んだ金額・日付は、領収書と見比べてください。開いた画面の「領収書」にも同じ写真を付けてください。'}):'',
     m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):m.done?'':button(save,()=>openExpenseDraft(d,who.me,x=>{m.saved=x.id;keep();paint();}),{class:'primary'})),
    m.done?'':el('p',{class:a.missing?.length?'rough-ai-warn':'',text:nextAsk(a,save)}));}
  if(a.job==='task'){const d=a.draft,save=solo()||d.who===who.me?'タスクにする':'頼む';
   if(m.saved)return bubble('ai',el('p',{text:solo()||d.who===who.me?'タスクにしました。':'頼みました。社内チャットにも届いています。'}),...m.saved.map(taskRef));
   if(a.unclear)return bubble('ai',el('p',{text:a.hint||'どこを直すか分かりませんでした（例：期日は金曜、担当はPriya）。'}));
   const said=a.edited?.length?'直しました（'+a.edited.join('・')+'）。':'タスクの下書きです。';
   return bubble('ai',el('p',{text:said}),
    el('div',{class:'rough-ai-card'+(m.done?' is-done':'')},solo()?'':field('担当',d.who,a),field('内容',d.text||'（まだ）',a),field('期日',dayText(d.due),a),
     m.done||!d.text?'':el('div',{class:'rough-ai-acts'},button('やめる',()=>{m.done='cancel';keep();paint();}),button(save,()=>assign(m),{class:'primary'})),
     m.done==='cancel'?el('p',{class:'rough-ai-sub',text:'やめました。'}):m.done==='replaced'?el('p',{class:'rough-ai-sub',text:'直した下書きが下にあります。'}):''),
    m.done?'':el('p',{class:a.missing?.length?'rough-ai-warn':'',text:nextAsk(a,save)}));}
  if(a.job==='howto')return howtoCard(a);
  if(a.job==='price')return priceCard(a);
  if(a.job==='money')return moneyCard(a);
  if(a.job==='booking'){const list=a.nos||[];
   if(!list.length)return bubble('ai',el('p',{text:a.vague?'どの予約ですか。お客様の名前・受付番号・日付・地名などで書いてください。':'その予約は見つかりませんでした。お客様の名前か受付番号で、もう一度書いてください。'}));
   if(list.length===1)return bubble('ai',el('p',{text:'この予約が見つかりました。'}),bookingRef(list[0]));
   return bubble('ai',el('p',{text:list.length+'件見つかりました。開く予約を選んでください。'}),...list.map(bookingRef),
    a.more?el('p',{class:'rough-ai-sub',text:'ほかにもあります。日付やお客様の名前を足すと絞れます。'}):'');}
  return '';
 }
 // Calculations (2026-12-11 本人): the figures come from the agent, computed by code and checked; shown
 // as a small table and the bar chart of 集計レポート (bars), with the screen the numbers come from.
 const signed=n=>n<0?'−'+money(-n):money(n);
 const short=s=>{const d=new Date(s+'T12:00');return (d.getMonth()+1)+'/'+d.getDate();};
 const span=p=>p.from===p.to?short(p.from):short(p.from)+'〜'+short(p.to);
 const cell=(text,num,strong)=>{const style='padding:4px 6px;border-bottom:1px solid var(--border);white-space:nowrap;font-weight:'+(strong?'600':'400')+';'+(num?'text-align:right;font-variant-numeric:tabular-nums':'text-align:left');return num?el('td',{text,style}):el('th',{scope:'row',text,style});};
 // One line of a price: the service on its own line (the names are long), then unit price × count and the sum.
 const sumLine=(left,right,strong)=>el('div',{style:'display:flex;justify-content:space-between;gap:8px;font-size:13px;font-variant-numeric:tabular-nums'},el('span',{class:strong?'':'rough-ai-sub',text:left,style:strong?'font-weight:600':''}),el('strong',{text:right,style:'white-space:nowrap'}));
 const grid=(heads,rows)=>el('table',{style:'width:100%;border-collapse:collapse;font-size:13px'},
  el('thead',{},el('tr',{},heads.map((h,i)=>el('th',{scope:'col',text:h,style:'padding:4px 6px;border-bottom:1px solid var(--border);color:#5b6b62;font-weight:400;white-space:nowrap;'+(i?'text-align:right':'text-align:left')})))),
  el('tbody',{},rows.map(r=>el('tr',{},r))));
 // How to use a screen (2026-12-11 本人): the help's own sentences in the chat's evidence card — the
 // screen, what it is for, the steps — with the screen and the help to open. Nothing of the AI's own.
 const go=(route,text)=>{const s=screen(route);return s?el('a',{class:'rough-side rough-chat-refopen',href:s.href,text,onclick:()=>setOpen(false)}):'';};
 function howtoCard(a){
  if(!a.found)return bubble('ai',el('p',{text:a.text}),el('div',{class:'rough-ai-acts'},go('/help/','ヘルプを開く')));
  return bubble('ai',el('p',{text:'ヘルプの「'+a.name+'」より：'}),
   el('div',{class:'rough-chat-ref'},el('div',{class:'rough-chat-reftop'},icon('question-circle'),el('strong',{text:'ヘルプ'})),
    el('div',{class:'rough-chat-refmain',text:a.name}),el('div',{class:'rough-chat-refsub',text:a.what}),
    el('ol',{style:'margin:2px 0 0;padding-left:18px;display:grid;gap:2px'},a.steps.map(t=>el('li',{text:t}))),
    a.check?el('p',{class:'rough-ai-warn',text:'どの手順かはAIが選びました。違う時は、言葉を変えて聞いてください。'}):'',
    el('div',{class:'rough-chat-refacts'},go(a.open,'この画面を開く'),go('/help/','ヘルプを開く'))));
 }
 function priceCard(a){
  if(a.which)return bubble('ai',el('p',{text:a.which.text}),el('div',{class:'rough-ai-acts',style:'flex-wrap:wrap;justify-content:flex-start'},...a.which.choices.map(c=>button(c.label||c.say,()=>submit(c.say)))));
  const priced=a.lines.filter(l=>l.sum!=null);
  return bubble('ai',el('p',{text:priced.length?'合計は '+money(a.total)+'（GST込み。うちGST '+money(a.gst)+'）です。':'料金が決まっていないサービスです。'}),
   el('div',{class:'rough-ai-card'},
    ...a.lines.map(l=>el('div',{style:'padding:4px 0 6px;border-bottom:1px solid var(--border)'},el('div',{text:l.name,style:'font-size:13px;font-weight:600'}),
     sumLine(l.price==null?'お見積もり':money(l.price)+' × '+l.count,l.sum==null?'—':money(l.sum)))),
    priced.length?el('div',{style:'padding:2px 0 4px'},sumLine('合計（GST込み）',money(a.total),true)):'',
    priced.length>1?bars(priced.map(l=>({label:l.name,value:l.sum})),x=>money(x.value)):'',
    a.unpriced?.length?el('p',{class:'rough-ai-sub',text:a.unpriced.join('・')+'は料金が決まっていない（お見積もり）ので、合計に入れていません。'}):'',
    a.lines.some(l=>l.check)?el('p',{class:'rough-ai-warn',text:'サービスの名前はAIが読みました。合っているか確かめてください。'}):'',
    el('p',{class:'rough-ai-sub',text:'設定の「サービスと料金」の、予約フォームの料金で計算しました。'})));
 }
 const MONEY_NAME={sales:'売上',spent:'経費',staff:'人件費',profit:'利益'};
 function moneyCard(a){
  const f=a.figures,p=a.prev,keys=['sales','spent','staff','profit'],name=MONEY_NAME[a.what],when=a.period.label+'（'+span(a.period)+'）';
  const said=p&&p.figures?when+'の'+name+'は '+signed(f[a.what])+'、'+p.label+'（'+span(p)+'）は '+signed(p.figures[a.what])+' です（'+(f[a.what]-p.figures[a.what]>=0?'+':'−')+money(Math.abs(Math.round((f[a.what]-p.figures[a.what])*100)/100))+'）。'
   :when+'の'+name+'は '+signed(f[a.what])+' です。';
  const rows=a.byKind?a.byKind.map(x=>[cell(x.kind),cell(x.n+'件',true),cell(money(x.sum),true)]).concat([[cell('合計',false,true),cell('',true),cell(money(f.spent),true,true)]])
   :keys.map(k=>[cell(MONEY_NAME[k],false,k===a.what),cell(signed(f[k]),true,k===a.what),...(p&&p.figures?[cell(signed(p.figures[k]),true)]:[])]);
  const chart=a.byKind?bars(a.byKind.map(x=>({label:x.kind,value:x.sum})),x=>money(x.value))
   :p&&p.figures&&a.what!=='profit'?bars([{label:a.period.label,value:f[a.what]},{label:p.label,value:p.figures[a.what]}],x=>signed(x.value))
   :bars(keys.map(k=>({label:MONEY_NAME[k],value:f[k]})),x=>signed(x.value));
  return bubble('ai',el('p',{text:said}),
   el('div',{class:'rough-ai-card'},
    grid(a.byKind?['経費の種類','件数','金額']:['項目',a.period.label,...(p&&p.figures?[p.label]:[])],rows),chart,
    el('p',{class:'rough-ai-sub',text:'集計レポートと同じ計算です（売上は作業を終えた予約、経費は支払日、人件費は勤怠から数えます）。'}),
    el('div',{class:'rough-ai-acts'},openButton('/reports/'))));
 }
 function assign(m){
  const d=m.answer.draft,me=who.me,self=solo()||d.who===me;
  // The same way as a task added in the chat: its card goes into the chat and the person is told.
  const made=giveTasks({text:d.text,due:d.due,people:[solo()?'':d.who],room:d.room||roomFor(me,d.who),by:solo()?'':me});
  m.done=true;m.saved=made.map(t=>t.id);keep();paint();toast(self?'タスクにしました':d.who+'さんに頼みました');
 }
 function paint(){
  if(!who)return;
  const hello=bubble('ai',el('p',{text:'スキマくんAIです。'+(aiTestAvailable?'':'（この公開ページでは動きません。AIを入れたMacで開いた版で動きます）')+'次のことができます。'}),
   el('ul',{class:'rough-ai-jobs'},JOBS.map(([,name,example])=>el('li',{},el('strong',{text:name}),el('span',{text:example})))),
   el('p',{class:'rough-ai-sub',text:'保存や送信は、下書きを確かめてからあなたが押します。'}));
  const asked=m=>bubble('me',m.text?el('p',{text:m.text}):'',m.photo?el('p',{class:'rough-ai-sub',text:'領収書の写真：'+m.photo}):'');
  feed.replaceChildren(hello,...talk().flatMap(m=>[asked(m),card(m)]),busy?bubble('ai',el('p',{class:'rough-ai-thinking',text:busy==='photo'?'領収書を読んでいます…（30秒ほどかかります）':'考えています…（はじめの1回は30秒ほどかかります）'})):'');
  feed.scrollTop=feed.scrollHeight;send.disabled=!!busy;attach.disabled=!!busy;
 }
 // said: a choice pressed in an answer (sent as if typed); otherwise what is in the box.
 async function submit(said=''){
  const text=said||box.value.trim(),file=said?null:photo;if((!text&&!file)||busy||!who)return;
  // The turn before goes with the request, so 「違う」 and the details after a choice are read with it.
  // (A question back about a draft is not a turn of its own: the draft it asked about is.)
  const before=talk().filter(x=>x.answer?.ok&&!x.answer.unclear).at(-1),prev=before?{text:before.text,answer:before.answer,done:!!(before.done||before.saved)}:null;
  const m={text,...(file?{photo:file.name}:{})};talk().push(m);if(!said){box.value='';setPhoto(null);}busy=file?'photo':true;paint();
  const image=file?await shrink(file):'';
  m.answer=file&&!image?{ok:false,reason:'写真を読み込めませんでした。JPEGかPNGの写真を選んでください。'}:await ask(text,who.me,image,prev,who.role);
  // A changed draft takes the place of the one before it (that one keeps no buttons).
  if(m.answer.ok&&m.answer.edited?.length&&before&&!before.done)before.done='replaced';
  busy=false;keep();paint();box.focus();
 }
 // Called on every page: shown on the new screens only, for the signed-in person.
 return next=>{
  root.hidden=!next;
  if(!next){setOpen(false);launcher.remove();return;}
  // The sidebar is drawn right after this call, so the launcher goes in once it is on the page.
  requestAnimationFrame(()=>{const out=document.querySelector('.sidebar footer .logout');if(out&&out.previousSibling!==launcher)out.before(launcher);});
  who=next;if(open)paint();
 };
}

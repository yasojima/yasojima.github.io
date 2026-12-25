// ファイル管理 (Chatwork's, 本人 2026-12-10「自分が誰か宛てに送った、画像とか、PDF とか…ここで送信したっけな
// っていう確認とかで管理できる」): the images and PDFs sent in the chats and put on tasks, in one window.
// ファイル名を検索, sorting by 日付 and サイズ, a page of 20, the trash for the ones one sent oneself, the
// details on the right, and the space used at the bottom. A chat's images go after 60 days with their
// messages (rough-chat-store.js), so they leave this list too; a task's files stay.
import {el,button} from './elements.js';
import {roughDialog,toast,askDelete} from './rough-settings-view.js';
import {chat,keepChat,photos,fileSize} from './rough-chat-store.js';
import {tasks,canSeeTask,saveTask,personName} from './rough-tasks.js';
import {mediaStrip,openMedia} from './rough-media.js';
import {openFile,canOpen} from './rough-chat-open.js';
import {line} from './rough-chat-parts.js';
import {staffAvatar,idOf,nameOf} from './rough-staff.js';
import {pdfMark} from './rough-chat-taskform.js';
import {allTicks} from './rough-find.js';
import {searchBox} from './rough-search.js';
import {dayCell} from './rough-customers-parts.js';

// The sample's space: what is used here, out of a limit that 本人 has not decided (調査結果.md 未確定).
const LIMIT=10*1024**3;
const SAMPLE_SIZE=[2.4,3.1,1.8,2.7,2.2].map(x=>Math.round(x*1048576));
const PAGE=20;
// The sample's stand-in photos are named as a phone names them (the day and time they were taken).
const photoName=(t,i)=>{const d=new Date(t),z=n=>String(n).padStart(2,'0');return 'IMG_'+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'_'+z(d.getHours())+z(d.getMinutes())+(i?'_'+(i+1):'')+'.jpg';};
// 顧客名簿's day, then the hour in its two digits and the minutes.
const stamp=t=>{const d=new Date(t),cell=dayCell(t);cell.append(' ',el('span',{class:'rough-bk-num',text:String(d.getHours())}),':'+String(d.getMinutes()).padStart(2,'0'));cell.setAttribute('aria-label',cell.textContent);return cell;};

// Every file this person can see: {key,name,size,kind,t,who,mine,room,msg|task,url|media}. who is the
// name of the person who sent it, as it is now; mine (sent by this person) goes by the number.
export function fileItems(ctx){
 const out=[],sizeOf=(url,i)=>url?Math.round(url.length*0.75):SAMPLE_SIZE[i%SAMPLE_SIZE.length];
 for(const m of chat.messages){if(!ctx.seeRoom(m.room))continue;const who=m.who?nameOf(m.who):ctx.me,mine=!m.who||m.who===idOf(ctx.me);
  (m.media||[]).forEach((x,i)=>out.push({key:m.id+':m'+i,name:photoName(m.t,i),size:sizeOf(null,i+m.t/6e4),kind:'image',t:m.t,who,mine,room:m.room,msg:m,media:x}));
  (m.photos||[]).forEach(p=>out.push({key:m.id+':'+p.id,name:p.name,size:sizeOf(photos.get(p.id),0),kind:'image',t:m.t,who,mine,room:m.room,msg:m,url:photos.get(p.id)||null,pid:p.id}));}
 for(const t of tasks()){if(!canSeeTask(t,ctx.me,ctx.role))continue;const who=personName(t.by)||ctx.me,mine=!t.by||idOf(t.by)===idOf(ctx.me);
  (t.media||[]).forEach((x,i)=>out.push({key:t.id+':m'+i,name:photoName(t.at||0,i),size:sizeOf(null,i+1),kind:'image',t:t.at||0,who,mine,room:t.room,task:t,media:x}));
  (t.files||[]).forEach(f=>out.push({key:t.id+':'+f.id,name:f.name,size:f.size,kind:f.type==='application/pdf'?'pdf':'image',t:t.at||0,who,mine,room:t.room,task:t,url:photos.get(f.id)||null,fid:f.id,seed:f.id.startsWith('seed-')}));}
 return out;
}
function remove(x){
 if(x.msg){if(x.media)x.msg.media=x.msg.media.filter(m=>m!==x.media);else x.msg.photos=x.msg.photos.filter(p=>p.id!==x.pid);keepChat();}
 else{if(x.media)x.task.media=x.task.media.filter(m=>m!==x.media);else x.task.files=x.task.files.filter(f=>f.id!==x.fid);saveTask(x.task);}
}

// ctx: me, role, seeRoom(room), label(room), openItem(item) (shows the message or the task's chat).
export function openFileBoard(ctx,{room=''}={}){
 let q='',sort='t',asc=false,page=0,pick=null,only=room;const chosen=new Set();
 const top=el('div',{class:'rough-fb-top'}),table=el('div',{class:'rough-fb-table'}),detail=el('aside',{class:'rough-fb-detail','aria-label':'ファイルの詳細'}),foot=el('div',{class:'rough-fb-foot'});
 const find=el('input',{type:'search',placeholder:'ファイル名を検索','aria-label':'ファイル名を検索'}),finder=searchBox(find,'rough-fb-find');find.addEventListener('input',()=>{q=find.value;page=0;paint();});
 const body=el('div',{class:'rough-fb'},top,el('div',{class:'rough-fb-split'},table,detail),foot);
 const dialog=roughDialog('ファイル管理',body,{width:'min(1080px, 96vw)',ask:false});dialog.classList.add('rough-chatwin','is-fileboard');
 // A row's picture only shows; the sample's stand-in picture is a button elsewhere, so it is made inert here.
 const still=n=>{n.inert=true;return n;};
 const thumb=x=>x.kind==='pdf'?pdfMark(28):x.url?el('img',{src:x.url,alt:''}):x.media?still(mediaStrip([x.media],'写真')):line('clip');
 const opens=x=>!!x.media||canOpen(x),show=x=>x.media?openMedia([x.media],0,{label:()=>x.name}):openFile({name:x.name,pdf:x.kind==='pdf',url:x.url,seed:x.seed});
 const big=x=>x.kind==='pdf'?pdfMark(72):x.url?el('img',{src:x.url,alt:x.name}):x.media?still(mediaStrip([x.media],'写真')):line('clip');
 const head=(key,label)=>button([el('span',{text:label}),el('span',{class:'rough-sort-mark is-'+(sort===key&&asc?'up':'down'),'aria-hidden':'true'})],()=>{if(sort===key)asc=!asc;else{sort=key;asc=false;}paint();},{class:'rough-fb-sort'+(sort===key?' is-sorted':''),'aria-label':label+'で並べ替え'});
 // 一括選択 takes the page in sight; 一括解除 also lets go of what was ticked on the other pages, so the trash never takes a file out of sight.
 const ticks=allTicks(()=>table,'ファイル');ticks.lastChild.addEventListener('click',()=>{chosen.clear();paint();});
 function paint(){
  const held=ticks.contains(document.activeElement)?document.activeElement:null;
  const all=fileItems(ctx),list=all.filter(x=>(!only||x.room===only)&&x.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>(asc?1:-1)*((sort==='size'?a.size-b.size:a.t-b.t)||a.name.localeCompare(b.name)));
  const pages=Math.max(1,Math.ceil(list.length/PAGE));if(page>=pages)page=pages-1;
  for(const k of [...chosen])if(!list.some(x=>x.key===k))chosen.delete(k);
  if(pick&&!all.some(x=>x.key===pick.key))pick=null;
  const typing=finder.contains(document.activeElement);
  top.replaceChildren(finder,
   button(line('trash'),async()=>{const x=list.filter(i=>chosen.has(i.key));if(!x.length)return;if(!await askDelete(x.length===1?x[0].name:x.length+'個のファイル','',null,'ファイル'))return;x.forEach(remove);chosen.clear();toast('ファイルを削除しました');},{class:'rough-icon-button rough-fb-trash','aria-label':'選んだファイルを削除','data-tip':'選んだファイルを削除',disabled:!chosen.size}),ticks,
   only?el('span',{class:'rough-tb-daychip'},el('span',{text:'チャット：'+ctx.label(only)}),button(line('x'),()=>{only='';page=0;paint();},{class:'rough-icon-button','aria-label':'チャットの絞り込みを外す',title:'外す'})):'',
   el('span',{class:'rough-fb-pages'},button(line('left'),()=>{page--;paint();},{class:'rough-icon-button','aria-label':'前のページ',disabled:page===0}),el('span',{text:(page+1)+' / '+pages}),button(line('right'),()=>{page++;paint();},{class:'rough-icon-button','aria-label':'次のページ',disabled:page>=pages-1})));
  const rows=list.slice(page*PAGE,page*PAGE+PAGE);ticks.hidden=!chosen.size&&!rows.some(x=>x.mine);
  table.replaceChildren(el('div',{class:'rough-fb-row is-head'},el('span'),el('span',{text:'ファイル名'}),head('t','日付'),head('size','サイズ'),el('span')),
   ...(rows.length?rows.map(x=>{const box=el('input',{type:'checkbox','aria-label':x.name+'を選ぶ'});box.checked=chosen.has(x.key);box.disabled=!x.mine;box.title=x.mine?'':'自分が送ったファイルだけ削除できます';
     box.addEventListener('change',()=>{box.checked?chosen.add(x.key):chosen.delete(x.key);paint();});
     return el('div',{class:'rough-fb-row'+(pick?.key===x.key?' is-on':'')},el('span',{class:'rough-fb-thumb'},thumb(x)),
      button(x.name,()=>{pick=x;paint();},{class:'rough-fb-name','aria-label':x.name+'の詳細'}),el('span',{class:'rough-fb-date'},stamp(x.t)),el('span',{class:'rough-fb-size',text:fileSize(x.size)}),el('label',{class:'rough-fb-check'},box));})
    :[el('p',{class:'rough-chat-empty',text:q?'見つかりませんでした。':'ファイルはまだありません。'})]));
  detail.replaceChildren(...(pick?[opens(pick)?button(big(pick),()=>show(pick),{class:'rough-fb-preview','aria-label':pick.name+'を開く'}):el('div',{class:'rough-fb-preview'},big(pick)),
    el('strong',{class:'rough-fb-title'},opens(pick)?button(pick.name,()=>show(pick),{class:'rough-fb-link'}):pick.name),
    el('dl',{class:'rough-fb-facts'},el('dt',{text:'サイズ'}),el('dd',{text:fileSize(pick.size)}),el('dt',{text:'送った人'}),el('dd',{},staffAvatar(pick.who,22),' '+pick.who),
     el('dt',{text:'日時'}),el('dd',{},stamp(pick.t)),el('dt',{text:'チャット'}),el('dd',{text:ctx.label(pick.room)}),
     el('dt',{text:'付けた所'}),el('dd',{text:pick.task?'タスク「'+pick.task.text+'」':'メッセージ'})),
    pick.task||!pick.url&&!pick.media?'':el('p',{class:'rough-fb-note',text:'チャットの画像は、送ってから60日で消えます。'}),
    button(pick.task?'タスクのチャットを開く':'メッセージを開く',()=>{const x=pick;dialog.close();ctx.openItem(x);},{class:'rough-side rough-fb-open'})]
   :[]));
  const used=all.reduce((s,x)=>s+x.size,0);
  foot.replaceChildren(el('span',{text:'ファイルの保存容量'}),el('strong',{text:(used/1024**3).toFixed(2)+' GB / '+LIMIT/1024**3+' GB（'+Math.round(used/LIMIT*100)+'%使用中）'}));
  held?.focus();if(typing){find.focus();find.selectionStart=find.selectionEnd=find.value.length;}
 }
 const EVENTS=['rough-chat','rough-tasks','rough-staff'],onChange=()=>{if(dialog.isConnected)paint();};EVENTS.forEach(e=>addEventListener(e,onChange));
 dialog.addEventListener('close',()=>EVENTS.forEach(e=>removeEventListener(e,onChange)),{once:true});
 paint();return dialog;
}

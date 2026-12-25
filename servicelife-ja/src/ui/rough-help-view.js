import {searchBox} from './rough-search.js';
import {el} from './elements.js';
import {routeHash} from '../core/router.js';
import {helpTopics,inMenu} from './rough-help-data.js';
import {isAdmin,opensBookings} from './rough-chores.js';
import {infoTip} from './rough-settings-view.js';

const HEAD_TIP='画面ごとの使い方を調べる画面です。\n\n知りたい言葉を入れると、その言葉がある画面だけが残ります。\n画面の名前を押すと、その画面が開きます。';

// Rough of ヘルプ (業務ナレッジ を作り替えたもの). The contents are in rough-help-data.js.
export function roughHelpView(me='',role='company_admin'){
 // Only the screens and steps this person can use (the same list スキマくんAI answers from).
 const TOPICS=helpTopics(inMenu,isAdmin(role),opensBookings(role)).map(t=>[t.path,t.name,t.what,t.steps]);
 const node=el('section',{class:'bookings-content rough-tool rough-help'}),list=el('div',{class:'rough-help-list'});
 const search=el('input',{type:'search',placeholder:'知りたいことを入れて探す（例：満了、経費、サイン）','aria-label':'ヘルプを探す'});
 const paint=()=>{const q=search.value.trim().toLowerCase();
  const shown=TOPICS.filter(([,name,what,how])=>!q||[name,what,...how].join(' ').toLowerCase().includes(q));
  list.replaceChildren(...shown.map(([path,name,what,how])=>el('article',{class:'dashboard-card rough-help-card'},el('h3',{},el('a',{href:routeHash(role,path,new URLSearchParams({rough:'1'})),text:name})),el('p',{text:what}),
   el('ul',{},how.map(t=>el('li',{text:t}))),el('p',{class:'rough-help-video',text:'操作動画（字幕付き）：準備中'}))),...(shown.length?[]:[el('p',{class:'empty',text:'見つかりませんでした。言葉を変えて探してください。'})]));};
 search.addEventListener('input',paint);
 node.append(el('div',{class:'filters rough-exp-filters',role:'search'},searchBox(search)),list,
  el('p',{class:'root-setting-help',text:'画面が動かない・おかしいなど困った時は、担当エンジニアにメールでご連絡ください。'}));
 paint();
 return {headTip:infoTip(HEAD_TIP,'ヘルプの説明'),title:'ヘルプ',titleIcon:'question-circle',node,mount(){},dispose(){}};
}

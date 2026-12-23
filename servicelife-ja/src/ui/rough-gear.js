import {el,button,icon} from './elements.js';
import {infoTip,settingName} from './rough-settings-view.js';
import {roughLabel} from './rough-menu.js';
import {routeHash} from '../core/router.js';

// The way from a screen to where its settings are kept: ⓘ and a cog, for 会社管理者 only (who can open 設定).
// The cog opens the page at once when there is one, and lists the names alone when there are more: what each page is for
// stands in that page's own ⓘ. In the header of a screen (screenGear) and at the top of the bell (gear).
// The pages of 設定 (their keys in its menu) that decide something of the screen.
const PAGES={
 '/calendar/':['company','staff'],
 '/appointments/':['services','checklists','payments','qualifications','requests','status','fields','templates'],
 '/customers/':['status','fields'],
 '/messages/':['signatures','templates'],
 '/chat/':['chat-groups'],
 '/tech-team/':['staff','attendance'],
 '/licenses/':['qualifications'],
 '/supplies/':['supplies'],
 '/billing/':['payments'],
 '/reports/':['ads','report-mail'],
 '/expenses/':['expense-kinds']};
const tipOf=name=>name+'の設定を変更する時は、歯車のマークを押してください。\n開いたページで、操作を行えます。\n\nご不明な点は、各ページの青いⓘをご覧ください。\n取扱説明を記載しています。';

export function gear(name,keys,role,onGo=()=>{}){
 if(role!=='company_admin'||!keys?.length)return null;
 const hrefOf=key=>routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:key})),look={class:'rough-gear-cog','aria-label':name+'の設定'};
 const cog=keys.length===1?el('a',{...look,href:hrefOf(keys[0]),onclick:onGo},icon('cog'))
  :button(icon('cog'),()=>menu?shut():show(),{...look,'aria-haspopup':'menu','aria-expanded':'false'});
 const node=el('span',{class:'rough-gear'},infoTip(tipOf(name),name+'の設定の説明'),cog);
 let menu=null;
 function shut(){if(!menu)return;menu.remove();menu=null;cog.setAttribute('aria-expanded','false');removeEventListener('pointerdown',outside,true);removeEventListener('keydown',keysDown,true);removeEventListener('hashchange',shut);}
 const outside=e=>{if(!menu.contains(e.target)&&!cog.contains(e.target))shut();};
 const keysDown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut();cog.focus();return;}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const list=[...menu.children],i=list.indexOf(document.activeElement);e.preventDefault();list[(i+(e.key==='ArrowDown'?1:i<0?0:list.length-1))%list.length].focus();};
 function show(){
  menu=el('div',{class:'rough-gear-menu',role:'menu','aria-label':name+'の設定',onfocusout:e=>{if(e.relatedTarget&&!node.contains(e.relatedTarget))shut();}},
   keys.map(key=>el('a',{role:'menuitem',href:hrefOf(key),onclick:()=>{shut();onGo();},text:settingName(key)})));
  node.append(menu);cog.setAttribute('aria-expanded','true');
  addEventListener('pointerdown',outside,true);addEventListener('keydown',keysDown,true);addEventListener('hashchange',shut);
  menu.firstElementChild.focus({preventScroll:true});
 }
 return node;
}
export const screenGear=(path,role)=>gear(roughLabel(path),PAGES[path],role);

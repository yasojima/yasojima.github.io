// お客様を追加・予約を作る as one page (Jobber's New Client and New Job): the left menu and the head stay, and the whole of the page is
// the form, in one column, with キャンセル and the green button at its foot; the way back and its name stand in the head. Nothing slides.
// Its address is the screen's own with new=customer, new=booking or new=edit (a customer's own page), so the menu and the head stay as they were.
import {el,button,icon} from './elements.js';
import {parseRoute,routeHash} from '../core/router.js';
import {askLeave,formState,saving,infoTip} from './rough-settings-view.js';

const SCREENS={'/customers/':'顧客名簿','/appointments/':'予約一覧','/calendar/':'予約スケジュール'};
// Whether this address is one of the pages. 担当スタッフ adds nothing and only 会社管理者 edits a customer: for the others the address
// opens the screen itself.
export const formAsked=place=>SCREENS[place.path]&&(place.role==='company_admin'?['customer','booking','edit']:place.role==='csr'?['customer','booking']:[]).includes(place.query.get('new'))?place.query.get('new'):'';

// What the page opened next starts with: where it goes back to, and what was already entered in the small window.
let handed={},now=null,asking=false,skip=0;
const address=(kind,params,path)=>{const {role}=parseRoute(location.hash);return routeHash(role,path,new URLSearchParams({rough:'1',new:kind,...params}));};
const scroller=()=>[document.scrollingElement,document.getElementById('app')].find(x=>x?.scrollTop)||document.scrollingElement;

// What a screen needs to come back as it was left (its week, its search), kept with its history entry: read there as
// history.state when the screen is made again.
const keepers={};
export const keepOnLeave=(path,read)=>{keepers[path]=read;};
// Opens the page from the screen on show. label: the name of the way back when it is not the screen's (a customer, a booking).
export function openForm(kind,params={},{draft=null,label=''}={}){
 const {path}=parseRoute(location.hash);
 history.replaceState({...history.state,...keepers[path]?.(),roughTop:scroller().scrollTop},'');
 handed={draft,from:{href:location.hash,label:label||document.title.split('｜')[0],behind:true}};
 location.hash=address(kind,params,SCREENS[path]?path:kind==='customer'?'/customers/':'/appointments/');
}
// Another page in place of the one on show, so Back never returns to a form already saved. The windows open now stay (app.js).
export function swapTo(href,next={}){now=null;handed=next;history.replaceState({},'',href);dispatchEvent(new Event('rough-swap'));}
// What the page made was undone: back to the screen it was opened from (from: that page's own way back).
export const undoTo=from=>{if(from.behind)history.back();else swapTo(from.href);};
export const swapToForm=(kind,params,from)=>swapTo(address(kind,params,parseRoute(location.hash).path),{from});
// Back on a screen left for a page: the place it was scrolled to.
export function backInPlace(){const y=history.state?.roughTop;if(y==null)return;const {roughTop:_,...rest}=history.state;history.replaceState(rest,'');
 for(const x of [document.scrollingElement,document.getElementById('app')])if(x)x.scrollTop=y;}

// Saved: back to the screen it was opened from, asking nothing.
export const leaveForm=()=>now.go();
export const takeDraft=()=>{const d=handed.draft||null;handed.draft=null;return d;};
// changed: it opens with something entered already (from the small window).
export function formPage({title,tip,body,saveLabel,more=null,onSave,first,changed=false,back=null}){
 const {role,path}=parseRoute(location.hash),from=handed.from||history.state?.roughFrom||back||{href:routeHash(role,path,new URLSearchParams({rough:'1'})),label:SCREENS[path]};handed={};
 let busy=false;const error=el('div',{class:'rough-error',hidden:true,role:'alert'}),node=el('section',{class:'rough-dialog is-page','aria-label':title});
 const go=()=>{now=null;undoTo(from);};
 const leave=async must=>{const dirty=now?.dirty();if(asking)return;
  if(dirty||must){asking=true;const yes=await askLeave(dirty?'保存せずに、このページから離れますか？':'このページから離れますか？',!!dirty);asking=false;if(!yes)return;}
  go();};
 const save=saving(node,error,{async onSave(){if(busy)return false;busy=true;try{return await onSave();}finally{busy=false;}},saveLabel,done(){}});
 // The way back and the page's name stand in the head (app.js), so the page starts with its first box.
 const way=button([icon('chevron-left'),el('span',{class:'rough-clip',text:from.label})],()=>leave(false),{class:'rough-head-back'}),mark=infoTip(tip,title+'の説明');
 node.append(el('div',{class:'rough-page-col'},error,body,
  el('footer',{},button('キャンセル',()=>leave(true)),el('span',{class:'rough-page-go'},more?.(save),save))));
 return {node,pageTitle:title,headBack:way,headTip:mark,mount(){
  const again=!!history.state?.roughFrom;history.replaceState({...history.state,roughFrom:from},'');
  const start=changed?'':formState(node);now={node,go,dirty:()=>node.isConnected&&(formState(node)!==start||[...document.querySelectorAll('dialog.rough-dialog')].some(x=>x.changed?.())),index:globalThis.navigation?.currentEntry?.index,state:history.state};
  if(!again)for(const x of [document.scrollingElement,document.getElementById('app')])if(x)x.scrollTop=0;
  first?.focus({preventScroll:true});},dispose(){if(now?.node===node)now=null;}};
}
// Leaving with something entered (the menu, a link, Back) asks first, on the page as it stands: the browser is taken back to it,
// and goes on only after 「はい」.
addEventListener('hashchange',async e=>{
 if(skip){skip--;e.stopImmediatePropagation();return;}
 if(!now?.node.isConnected)return;
 if(!now.dirty()){now=null;return;}
 e.stopImmediatePropagation();
 const index=globalThis.navigation?.currentEntry?.index,moved=index==null||now.index==null?0:index-now.index,opened=!!history.state?.sukimakunOpened;
 if(moved){skip++;history.go(-moved);}else history.replaceState(now.state,'',e.oldURL);
 if(asking)return;
 asking=true;const yes=await askLeave('保存せずに、このページから離れますか？');asking=false;if(!yes)return;
 now=null;if(moved&&opened)history.go(moved);else location.href=e.newURL;
},true);
addEventListener('beforeunload',e=>{if(now?.dirty())e.preventDefault();});

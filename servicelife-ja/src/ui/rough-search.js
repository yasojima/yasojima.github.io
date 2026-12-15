import {el,button,icon} from './elements.js';

// A search box of the new screens (2026-12-16 本人「検索があれば、それはそれでいい…一応不安は消しておきたい」): what is typed
// still narrows the list by itself, and the button at its right end (or Enter) searches again with the same words; in
// production that one asks the server. With nothing typed the button puts the cursor in the box. One part for every screen
// (looks in rough-frame.css); the box's own place and width are its screen's, on .rough-search.
export function searchBox(input,cls=''){
 const again=()=>{if(!input.value.trim())input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();again();}});
 return el('span',{class:'rough-search'+(cls?' '+cls:'')},input,button(icon('search'),again,{class:'rough-search-go','aria-label':'検索',title:'検索'}));
}

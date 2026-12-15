import {el,button} from './elements.js';

// The cards in the second row of a screen (ui/rough-frame.css): one part for every section (2026-12-15 本人「ヘッダー近辺で
// カードを使うのであれば、全部統一したデザインに」). Each: {label, value, hot (red), on, press, title, mark}. With press, the
// list below shows only what the card counts; pressed again, everything.
export function countCards(node,list){
 node.style.setProperty('--n',list.length);
 node.replaceChildren(...list.map(c=>{
  const inner=[el('small',{class:c.mark||'',...(c.title?{title:c.title}:{})},c.mark?el('i',{'aria-hidden':'true'}):'',c.label),el('strong',{class:c.hot?'is-hot':'',text:c.value})],cls='dashboard-kpi'+(c.on?' is-on':'');
  return c.press?button(inner,c.press,{class:cls,'aria-pressed':String(!!c.on),...(c.title?{title:c.title}:{})}):el('article',{class:cls},inner);}));
}

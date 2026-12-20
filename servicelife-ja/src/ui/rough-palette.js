import {el,button} from './elements.js';

// The colour palette (2026-12-20 本人「カラーパレットみたいなやつで…自分たちで選べるように」): a grid of colours to press, and
// 「ほかの色」 for any other (the browser's own picker). {node, read() → '#rrggbb'}.
const HUES=[['赤','#e57373','#f44336','#c62828','#7f1d1d'],['ピンク','#f06292','#e91e63','#ad1457','#6d0f3c'],['紫','#ba68c8','#9c27b0','#6a1b9a','#3f0f6b'],['藍','#7986cb','#3f51b5','#283593','#141b60'],['青','#64b5f6','#2196f3','#1565c0','#0a3d7a'],
 ['青緑','#4db6ac','#009688','#00695c','#003d33'],['緑','#81c784','#4caf50','#2e7d32','#14491a'],['黄','#ffd54f','#ffc107','#ff8f00','#8a5a00'],['オレンジ','#ffb74d','#ff9800','#ef6c00','#9c3d00'],['茶','#a1887f','#795548','#4e342e','#2c1a14'],['灰','#b0bec5','#78909c','#455a64','#263238']];
const SHADES=['うすい','','濃い','とても濃い'],CELLS=SHADES.flatMap((s,i)=>HUES.map(([n,...c])=>[c[i],s+n]));
export const colorName=c=>CELLS.find(([v])=>v===c)?.[1]||'選んだ色';
export function colorPalette(current){
 let value=current;
 const now=el('span',{class:'rough-palette-now','aria-hidden':'true'}),own=el('input',{type:'color','aria-label':'ほかの色'}),grid=el('div',{class:'rough-palette-grid',role:'radiogroup','aria-label':'色'});
 const cells=CELLS.map(([v,label])=>button('',()=>set(v),{class:'rough-palette-cell',role:'radio',style:'--chip:'+v,title:label,'aria-label':label}));
 const set=v=>{value=v;own.value=v;now.style.setProperty('--chip',v);cells.forEach((b,i)=>b.setAttribute('aria-checked',String(CELLS[i][0]===v)));};
 own.addEventListener('input',()=>set(own.value));grid.append(...cells);set(current);
 return {node:el('div',{class:'rough-palette'},grid,el('label',{class:'rough-palette-own'},now,el('span',{text:'ほかの色を選ぶ'}),own)),read:()=>value};
}

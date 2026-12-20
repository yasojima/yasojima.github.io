import {el} from './elements.js';
import {withTip} from './rough-settings-view.js';

// The colour of a 分類: a board of colours pressed once, and beside it a bar of the same colour from light to dark.
// The board's rows and the bar run down the same scale (0-10, a row is 1), so the bar's knob stands level with the pressed square.
const COLS=12,ROWS=10,GREY=-1;
const within=(x,min,max)=>Math.max(min,Math.min(max,x));
const lin=c=>(c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4,gam=c=>255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055);
// OKLab (https://bottosson.github.io/posts/oklab/ ): even steps of it look even.
function toLab(hex){
 const [r,g,b]=[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16))),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
function toRgb(L,a,b){
 const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
 return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
}
// Past what a screen can show, the vividness is given up and the lightness kept.
function toHex(L,a,b){
 let k=1;while(k>0&&toRgb(L,a*k,b*k).some(v=>v<-.0005||v>1.0005))k-=.02;
 return '#'+toRgb(L,a*k,b*k).map(v=>Math.round(gam(within(v,0,1))).toString(16).padStart(2,'0')).join('');
}
const HUES=['#e23b36','#ef6c00','#f59f0a','#f2cb16','#9dbb27','#3f9c48','#0c9788','#129fd0','#2a78e6','#4a55c6','#8741c2','#d23580'].map(toLab),INDIGO=9;
// A colour of the column, at `down` on the scale: the plain one at 5.5, lighter above, darker below.
function shade(col,down){
 if(col===GREY)return toHex(1-.082*down,0,0);
 const [L,a,b]=HUES[col],k=(5.5-down)/4;
 if(k<0){const c=1+.34*k;return toHex(L-(.82*L-.25)*-k,a*c,b*c);}
 const c=1-.54*k;return toHex(Math.min(.95,L+(.89-L)*k),a*c+(col===INDIGO?.03*k:0),b*c);
}
const colOf=i=>i<COLS?GREY:i%COLS,downOf=i=>i<COLS?10*i/(COLS-1):Math.floor(i/COLS)+.5;
const BOARD=Array.from({length:COLS*ROWS},(_,i)=>shade(colOf(i),downOf(i)));
const cellOf=(col,down)=>col===GREY?Math.round(down/10*(COLS-1)):within(Math.round(down-.5),1,ROWS-1)*COLS+col;
// Where a colour stands, also one that is not on the board: {cell, down}.
let scale=null;
function spot(hex){
 const cell=BOARD.indexOf(hex);if(cell>=0)return {cell,down:downOf(cell)};
 scale||=[GREY,...HUES.keys()].flatMap(col=>Array.from({length:101},(_,i)=>({col,down:i/10,lab:toLab(shade(col,i/10))})));
 const want=toLab(hex),far=x=>Math.hypot(...x.lab.map((v,i)=>v-want[i])),best=scale.reduce((a,b)=>far(b)<far(a)?b:a);
 return {cell:cellOf(best.col,best.down),down:best.down};
}
// The first colour of a new 分類: a plain one no other has.
export function freeColor(others){
 const used=others.map(g=>spot(g.color).cell);
 return BOARD[[1,10,6,11,8,0,3].map(col=>cellOf(col,5.5)).find(i=>!used.includes(i))];
}

// others: [{name,color}], whose squares cannot be chosen. {node, read() → '#rrggbb'}. The value is in a hidden input, so the window
// sees that it changed (rough-beside.js), and stays as it was given until a square or the bar is used.
export function colorPalette(current,others=[]){
 let {cell,down}=spot(current);const value=el('input',{type:'hidden',value:current}),used=new Map();
 for(const g of others){const i=spot(g.color).cell;used.set(i,[...(used.get(i)||[]),g.name]);}
 const now=el('div',{class:'rough-palette-now',role:'img','aria-label':'今の色'}),frame=el('span',{class:'rough-palette-frame','aria-hidden':'true'}),knob=el('span',{class:'rough-palette-knob','aria-hidden':'true'});
 const board=el('div',{class:'rough-palette-board',tabindex:'0',role:'group','aria-label':'色を選ぶ（矢印キーで動かす）'},
  el('div',{class:'rough-palette-cells'},BOARD.map((c,i)=>{const x=el('i',{style:'background:'+c});return used.has(i)?(x.className='is-used',withTip(x,used.get(i).join('・')+'の色')):x;})),frame);
 const bar=el('div',{class:'rough-palette-bar',tabindex:'0',role:'slider','aria-label':'色の濃さ','aria-orientation':'vertical','aria-valuemin':'0','aria-valuemax':'100'},knob);
 const paint=()=>{
  const col=colOf(cell);now.style.background=knob.style.background=value.value;
  frame.style.left=cell%COLS/COLS*100+'%';frame.style.top=Math.floor(cell/COLS)/ROWS*100+'%';
  bar.style.background='linear-gradient('+Array.from({length:41},(_,i)=>shade(col,i/4)).join(',')+')';
  knob.style.top=within(down*10,3.5,96.5)+'%';bar.setAttribute('aria-valuenow',Math.round(100-down*10));bar.setAttribute('aria-valuetext','濃さ '+Math.round(down*10));
 };
 const choose=i=>{if(used.has(i))return;cell=i;down=downOf(i);value.value=BOARD[i];paint();};
 const tone=x=>{down=within(x,0,10);value.value=shade(colOf(cell),down);paint();};
 // The capture keeps a drag going past the edge, and its click off the backdrop.
 const drag=(node,at)=>{
  const go=e=>{const r=node.getBoundingClientRect();at((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);};
  node.addEventListener('pointerdown',e=>{if(e.button||!e.isPrimary)return;node.setPointerCapture(e.pointerId);go(e);});
  node.addEventListener('pointermove',e=>{if(node.hasPointerCapture(e.pointerId))go(e);});
 };
 drag(board,(x,y)=>choose(within(Math.floor(y*ROWS),0,ROWS-1)*COLS+within(Math.floor(x*COLS),0,COLS-1)));drag(bar,(x,y)=>tone(y*10));
 const keys=(node,at)=>node.addEventListener('keydown',e=>{
  const to={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!to||e.metaKey||e.ctrlKey||e.altKey)return;
  e.preventDefault();at(...to);
 });
 // A square in use is stepped over.
 keys(board,(x,y)=>{let c=cell%COLS,r=Math.floor(cell/COLS);do{c+=x;r+=y;if(c<0||r<0||c>=COLS||r>=ROWS)return;}while(used.has(r*COLS+c));choose(r*COLS+c);});
 keys(bar,(x,y)=>{if(y)tone(down+y*.2);});
 paint();
 return {node:el('div',{class:'rough-palette'},value,now,board,bar),read:()=>value.value};
}
// Read only by a copy of rough-groups.js still in a browser's cache (a missing export stops the page).
export const colorName=()=>'';

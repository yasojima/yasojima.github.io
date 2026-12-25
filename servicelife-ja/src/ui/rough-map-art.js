// The drawing under 地図: Sydney drawn by hand for the sample (no outside map, picture or data). In production the map service's own picture
// takes this file's place; what stands on it is given as latitudes and longitudes only:
//   const map=createMap({onChange,onGround}) (onChange runs before the marks are placed, so they can be set apart by dx and dy);  map.node  map.fit(points,pad)  map.zoomBy(n)
//   map.setMarks([{pos,node}])  map.setLines([{points,cls}])  map.setCircles([{pos,m,cls}])  map.at(pos) → [x,y] in the box
// roadBetween(from,to) is the way along the drawn roads, in place of the track the phone would send.
const W=(lat,lng)=>[(lng-150.95)*9260,-(lat+33.70)*11100];// 100 = 1km
const NS='http://www.w3.org/2000/svg';
const svg=(tag,at={},...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(at))n.setAttribute(k,v);n.append(...kids);return n;};
const r1=n=>Math.round(n*10)/10;
// A soft line through the points (Catmull-Rom).
// Cuts every corner once, so that the shore has bays and no spikes.
const blunt=l=>l.flatMap((p,i)=>{const q=l[(i+1)%l.length],m=k=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];return [m(.2),m(.8)];});
function soft(list,closed=false,ease=.16){
 const p=list.map(([a,b])=>W(a,b)),n=p.length,g=i=>closed?p[(i+n)%n]:p[Math.max(0,Math.min(n-1,i))];let d='M'+r1(p[0][0])+' '+r1(p[0][1]);
 for(let i=0;i<(closed?n:n-1);i++){const [a,b,c,e]=[g(i-1),g(i),g(i+1),g(i+2)];d+='C'+[b[0]+(c[0]-a[0])*ease,b[1]+(c[1]-a[1])*ease,c[0]-(e[0]-b[0])*ease,c[1]-(e[1]-b[1])*ease,c[0],c[1]].map(r1).join(' ');}
 return d+(closed?'Z':'');
}
// The sea with the harbour in it, down the coast, in by the Heads along the south shore to Parramatta and back by the north shore.
const SEA=[[-33.60,151.60],[-33.60,151.335],[-33.70,151.306],[-33.72,151.300],[-33.742,151.317],[-33.754,151.298],[-33.768,151.299],[-33.781,151.293],[-33.790,151.289],[-33.797,151.2895],[-33.801,151.298],[-33.812,151.304],[-33.823,151.298],
 [-33.820,151.292],[-33.813,151.289],[-33.806,151.2865],[-33.8015,151.2845],[-33.8005,151.279],[-33.803,151.270],[-33.811,151.267],[-33.818,151.262],[-33.812,151.254],[-33.804,151.2475],[-33.798,151.240],[-33.788,151.221],[-33.774,151.203],[-33.786,151.212],[-33.803,151.222],[-33.813,151.219],[-33.811,151.233],[-33.8065,151.2425],[-33.816,151.250],[-33.825,151.253],[-33.826,151.266],[-33.836,151.262],[-33.840,151.253],[-33.853,151.247],[-33.846,151.240],[-33.838,151.233],[-33.848,151.231],[-33.840,151.221],[-33.852,151.2185],[-33.852,151.212],[-33.8455,151.208],[-33.851,151.204],[-33.843,151.199],[-33.849,151.195],[-33.841,151.184],[-33.838,151.177],[-33.822,151.164],[-33.808,151.152],[-33.822,151.159],[-33.8405,151.171],[-33.842,151.152],[-33.839,151.133],[-33.831,151.108],[-33.824,151.089],[-33.820,151.062],[-33.8145,151.033],[-33.8125,151.004],
 [-33.8135,151.004],[-33.8160,151.032],[-33.8225,151.061],[-33.829,151.076],[-33.842,151.083],[-33.834,151.096],[-33.840,151.106],[-33.842,151.115],[-33.857,151.120],[-33.844,151.130],[-33.856,151.143],[-33.846,151.151],[-33.847,151.160],[-33.868,151.158],[-33.867,151.163],[-33.854,151.169],[-33.8545,151.177],[-33.848,151.183],[-33.8565,151.187],[-33.857,151.196],[-33.862,151.186],[-33.866,151.187],[-33.873,151.182],[-33.8745,151.189],[-33.8635,151.193],[-33.873,151.2005],[-33.8715,151.2025],[-33.858,151.2015],[-33.8555,151.208],[-33.861,151.2115],[-33.8565,151.215],[-33.864,151.217],[-33.859,151.223],[-33.869,151.221],[-33.859,151.229],[-33.873,151.231],[-33.8665,151.238],[-33.875,151.243],[-33.8645,151.252],[-33.8715,151.260],[-33.866,151.267],[-33.850,151.267],[-33.843,151.279],[-33.834,151.281],
 [-33.836,151.285],[-33.846,151.2885],[-33.860,151.286],[-33.874,151.286],[-33.889,151.2865],[-33.8915,151.2775],[-33.897,151.2785],[-33.900,151.273],[-33.905,151.271],[-33.914,151.271],[-33.921,151.2605],[-33.930,151.264],[-33.945,151.262],[-33.955,151.262],[-33.967,151.257],[-33.98,151.254],[-33.999,151.249],[-33.990,151.232],[-33.972,151.223],[-33.958,151.207],[-33.963,151.192],[-33.952,151.170],[-33.962,151.156],[-33.985,151.150],[-34.003,151.136],[-34.012,151.152],[-34.008,151.180],[-34.003,151.212],[-34.017,151.232],[-34.045,151.222],[-34.055,151.180],[-34.068,151.158],[-34.12,151.14],[-34.20,151.10],[-34.20,151.60]];
const PARKS=[[[-33.891,151.228],[-33.891,151.241],[-33.898,151.244],[-33.904,151.238],[-33.901,151.228]],[[-33.886,151.217],[-33.888,151.222],[-33.900,151.224],[-33.901,151.219]],[[-33.860,151.213],[-33.861,151.221],[-33.869,151.219],[-33.871,151.213]],[[-33.871,151.2105],[-33.871,151.2125],[-33.877,151.212],[-33.877,151.210]],
 [[-33.908,151.182],[-33.908,151.188],[-33.913,151.187],[-33.913,151.181]],[[-33.874,151.178],[-33.874,151.184],[-33.877,151.183],[-33.877,151.177]],[[-33.805,151.290],[-33.806,151.298],[-33.819,151.299],[-33.819,151.293]],[[-33.805,151.262],[-33.804,151.268],[-33.812,151.266],[-33.815,151.261]],[[-33.842,151.240],[-33.841,151.246],[-33.849,151.246],[-33.848,151.241]],
 [[-33.842,151.066],[-33.840,151.078],[-33.856,151.082],[-33.858,151.070]],[[-33.745,151.150],[-33.748,151.205],[-33.772,151.203],[-33.780,151.170],[-33.770,151.140]],[[-33.755,151.235],[-33.758,151.262],[-33.782,151.246],[-33.780,151.228]],[[-33.790,151.135],[-33.793,151.152],[-33.812,151.151],[-33.808,151.137]],[[-33.930,151.205],[-33.930,151.215],[-33.944,151.213],[-33.944,151.206]],[[-33.968,151.236],[-33.966,151.250],[-33.985,151.249],[-33.984,151.236]],
 [[-33.803,150.992],[-33.804,151.000],[-33.814,150.999],[-33.813,150.990]],[[-33.820,151.215],[-33.819,151.226],[-33.826,151.227],[-33.826,151.216]],[[-33.968,150.960],[-33.965,151.060],[-34.00,151.110],[-34.03,151.060],[-34.02,150.96]],[[-33.888,151.183],[-33.888,151.188],[-33.8915,151.187],[-33.891,151.183]]];
const AIRPORT=[[-33.932,151.166],[-33.930,151.182],[-33.941,151.192],[-33.955,151.192],[-33.951,151.172],[-33.941,151.162]];
// Where the roads meet.
const N={syd:[-33.868,151.209],bs:[-33.857,151.2085],bn:[-33.8485,151.2115],nsyd:[-33.839,151.2075],crows:[-33.826,151.202],art:[-33.810,151.190],chat:[-33.797,151.183],rose:[-33.782,151.177],gordon:[-33.755,151.155],neutral:[-33.831,151.221],cremorne:[-33.8285,151.230],spitj:[-33.8255,151.242],spit:[-33.8055,151.2455],seaforth:[-33.797,151.251],balgow:[-33.7945,151.265],manly:[-33.797,151.285],brook:[-33.766,151.272],deewhy:[-33.752,151.287],narra:[-33.720,151.294],french:[-33.752,151.226],
 surry:[-33.885,151.211],central:[-33.8835,151.206],ultimo:[-33.879,151.197],pyr:[-33.870,151.1945],anz:[-33.8695,151.187],roz:[-33.863,151.171],balm:[-33.858,151.180],glebe:[-33.879,151.186],broad:[-33.8845,151.195],newt:[-33.897,151.179],redf:[-33.893,151.204],tay:[-33.880,151.2155],padd:[-33.884,151.231],bondj:[-33.891,151.249],bondi:[-33.891,151.263],camp:[-33.8925,151.272],roseb:[-33.8735,151.257],vauc:[-33.857,151.279],kings:[-33.8745,151.2225],edge:[-33.879,151.2375],moore:[-33.900,151.2215],kens:[-33.911,151.2225],coogee:[-33.920,151.256],rand:[-33.914,151.241],marou:[-33.942,151.240],matra:[-33.972,151.240],mascot:[-33.927,151.193],alex:[-33.905,151.195],marrick:[-33.911,151.155],peter:[-33.894,151.155],leich:[-33.883,151.157],ash:[-33.888,151.125],burw:[-33.877,151.104],strath:[-33.872,151.083],homeb:[-33.863,151.070],auburn:[-33.849,151.033],parra:[-33.815,151.003],west:[-33.803,150.955],
 drum:[-33.852,151.155],glad:[-33.833,151.130],ryde:[-33.815,151.101],east:[-33.790,151.081],lane:[-33.815,151.168],nryde:[-33.794,151.125],carl:[-33.777,151.05],rydalm:[-33.811,151.035],rockd:[-33.952,151.137],hurst:[-33.967,151.102],camps:[-33.912,151.103],banks:[-33.918,151.035],arnc:[-33.935,151.147],sans:[-33.995,151.133],suth:[-34.032,151.057],cron:[-34.055,151.150],concord:[-33.862,151.104],mosman:[-33.829,151.2445],willo:[-33.803,151.199]};
// [from, to, how wide (3 widest), points between]
const R=[['syd','bs',3],['bs','bn',3],['bn','nsyd',3],['nsyd','crows',3,[-33.833,151.2035]],['crows','art',3,[-33.818,151.197]],['art','chat',2],['chat','rose',2],['rose','gordon',2],['nsyd','neutral',2,[-33.835,151.214]],['neutral','cremorne',2],['cremorne','spitj',2],['spitj','spit',2,[-33.816,151.241]],['spit','seaforth',2],['seaforth','balgow',2],['balgow','manly',2,[-33.795,151.276]],['balgow','brook',2,[-33.780,151.271]],['manly','brook',1,[-33.780,151.284]],['brook','deewhy',2],['deewhy','narra',2],['seaforth','french',1,[-33.775,151.243]],['french','brook',1,[-33.757,151.250]],['french','rose',1,[-33.763,151.205]],
 ['syd','central',2,[-33.876,151.2075]],['central','surry',2],['syd','kings',2,[-33.872,151.216]],['kings','edge',2,[-33.877,151.230]],['edge','roseb',2,[-33.877,151.246]],['roseb','vauc',1,[-33.863,151.270]],['vauc','camp',1,[-33.876,151.281]],['kings','tay',1],['surry','tay',2],['tay','padd',2,[-33.883,151.223]],['padd','bondj',2,[-33.888,151.240]],['bondj','bondi',2],['bondi','camp',2],['edge','bondj',2,[-33.885,151.244]],['roseb','bondi',1],['surry','redf',2],['surry','moore',2,[-33.892,151.216]],['central','broad',2],['broad','newt',2,[-33.889,151.189]],['newt','peter',2,[-33.897,151.168]],['peter','ash',2,[-33.889,151.140]],['ash','burw',2],['burw','strath',2],['strath','homeb',2],['homeb','auburn',2],['auburn','parra',2,[-33.833,151.015]],['parra','west',2],
 ['broad','glebe',1],['broad','ultimo',1],['ultimo','pyr',1],['pyr','anz',3],['syd','pyr',3,[-33.8705,151.202]],['anz','glebe',1,[-33.874,151.181]],['anz','roz',3,[-33.867,151.179]],['roz','balm',1],['roz','drum',2,[-33.857,151.163]],['drum','glad',2,[-33.843,151.142]],['glad','ryde',2,[-33.824,151.114]],['ryde','rydalm',2,[-33.814,151.068]],['rydalm','parra',2],['ryde','east',1],['ryde','nryde',1],['east','carl',1],['roz','leich',2],['leich','peter',1],['leich','burw',3,[-33.872,151.130]],['burw','homeb',3,[-33.866,151.088]],['homeb','west',3,[-33.836,151.030],[-33.826,150.99]],
 ['redf','alex',2],['redf','newt',1,[-33.896,151.192]],['redf','moore',1],['alex','mascot',2],['alex','newt',1,[-33.902,151.186]],['moore','kens',2],['kens','rand',2],['rand','coogee',2],['kens','marou',2,[-33.928,151.226]],['rand','marou',1],['marou','matra',1],['bondj','rand',1,[-33.903,151.249]],['coogee','bondi',1,[-33.906,151.262]],['newt','marrick',2,[-33.905,151.168]],['marrick','arnc',2],['mascot','arnc',3,[-33.934,151.165]],['arnc','rockd',2],['rockd','hurst',2],['rockd','sans',2],['sans','cron',1],['cron','suth',1],['suth','hurst',2,[-33.995,151.075]],['marrick','camps',2,[-33.910,151.128]],['camps','banks',2],['camps','strath',1],['banks','auburn',1],['hurst','camps',1],['kens','mascot',1,[-33.920,151.206]],
 ['crows','lane',2],['lane','nryde',3,[-33.802,151.150]],['nryde','carl',3],['carl','parra',2],['art','lane',1],['ash','camps',1],['concord','burw',1],['concord','homeb',1],['chat','willo',1],['willo','crows',1,[-33.814,151.203]],['spitj','mosman',1],['chat','nryde',1,[-33.792,151.152]]].map(([a,b,w,...via])=>({a,b,w,p:[N[a],...via,N[b]]}));
// Names: how early each is shown as the map is brought nearer (1 always).
const NAMES=[['Sydney',-33.8655,151.2065,1],['Parramatta',-33.809,151.003,1],['Manly',-33.7915,151.277,1],['Bondi',-33.8955,151.259,1],['Chatswood',-33.791,151.189,1],['Newtown',-33.902,151.1755,1],['Balmain',-33.861,151.1755,2],['Glebe',-33.882,151.1835,2],['Paddington',-33.8875,151.2355,2],['Pyrmont',-33.8725,151.196,3],['Redfern',-33.8965,151.207,2],['Surry Hills',-33.889,151.2145,2],['Ultimo',-33.8815,151.199,3],['Mosman',-33.834,151.241,1],['North Sydney',-33.8365,151.2015,2],['Coogee',-33.924,151.251,1],['Randwick',-33.917,151.236,2],['Marrickville',-33.914,151.150,1],['Leichhardt',-33.8795,151.152,2],['Mascot',-33.923,151.198,1],['Rose Bay',-33.877,151.263,2],['Drummoyne',-33.8535,151.149,2],['Ryde',-33.811,151.107,1],['Burwood',-33.881,151.101,1],['Hurstville',-33.963,151.107,1],['Dee Why',-33.749,151.279,1],['Lane Cove',-33.8185,151.168,2],['Crows Nest',-33.8225,151.207,2],['Auburn',-33.853,151.030,1],['Campsie',-33.915,151.107,1],['Seaforth',-33.7925,151.246,2],['Maroubra',-33.946,151.234,1],['Brookvale',-33.762,151.266,2],['Gordon',-33.751,151.160,1],['Bankstown',-33.914,151.030,1],['Cronulla',-34.050,151.145,1],['Alexandria',-33.9085,151.199,3],['Kensington',-33.9145,151.2175,3],['Ashfield',-33.8915,151.121,2],['Eastwood',-33.786,151.086,1]];
const SEAS=[['Sydney Harbour',-33.851,151.2375,2],['Middle Harbour',-33.8155,151.2585,3],['Botany Bay',-33.985,151.185,1],['Tasman Sea',-33.862,151.318,1]];

// The roads' small streets: a grid round every meeting, only seen from near.
function streets(){let d='';for(const [k,p] of Object.entries(N)){const [x,y]=W(...p),L=95,s=Math.sin(-.2),c=Math.cos(-.2),U=x*c+y*s,V=y*c-x*s,to=(u,v)=>r1(u*c-v*s)+' '+r1(u*s+v*c);
  // One lattice for the whole town, so that two meetings near each other never cross their streets.
  for(let u=Math.ceil((U-90)/18)*18;u<=U+90;u+=18){const h=Math.sqrt(L*L-(u-U)**2);d+='M'+to(u,V-h)+'L'+to(u,V+h);}for(let v=Math.ceil((V-90)/36)*36;v<=V+90;v+=36){const h=Math.sqrt(L*L-(v-V)**2);d+='M'+to(U-h,v)+'L'+to(U+h,v);}}return d;}

// ── The way along the roads ──
const dist=(p,q)=>Math.hypot((p[0]-q[0])*111,(p[1]-q[1])*92.6);
// The nearest point of the roads to a place: which road, how far along its pieces, and the point.
function onRoad(p){let best=null;const P=W(...p);
 for(const r of R)for(let i=0;i<r.p.length-1;i++){const A=W(...r.p[i]),B=W(...r.p[i+1]),dx=B[0]-A[0],dy=B[1]-A[1],t=Math.max(0,Math.min(1,((P[0]-A[0])*dx+(P[1]-A[1])*dy)/(dx*dx+dy*dy))),q=[r.p[i][0]+(r.p[i+1][0]-r.p[i][0])*t,r.p[i][1]+(r.p[i+1][1]-r.p[i][1])*t],d=dist(p,q);if(!best||d<best.d)best={d,r,i,q};}
 return best;}
const lengthOf=l=>l.slice(1).reduce((n,p,i)=>n+dist(l[i],p),0);
const nearCache=new Map();
export function roadBetween(from,to){
 const key=from+'|'+to;if(nearCache.has(key))return nearCache.get(key);
 const s=onRoad(from),e=onRoad(to),ends=x=>({[x.r.a]:[x.q,...x.r.p.slice(0,x.i+1).reverse()],[x.r.b]:[x.q,...x.r.p.slice(x.i+1)]}),S=ends(s),E=ends(e);
 let out=null;
 if(s.r===e.r){const mid=s.i<=e.i?s.r.p.slice(s.i+1,e.i+1):s.r.p.slice(e.i+1,s.i+1).reverse();out=[from,s.q,...mid,e.q,to];}
 else{// Dijkstra from the two ends of the road the start is on. A wide road is a little quicker.
  const best={},open=new Set();for(const [k,l] of Object.entries(S)){best[k]={d:lengthOf(l),l};open.add(k);}
  while(open.size){const k=[...open].reduce((a,b)=>best[a].d<=best[b].d?a:b);open.delete(k);
   for(const r of R){const n=r.a===k?r.b:r.b===k?r.a:null;if(!n)continue;const l=r.a===k?r.p:[...r.p].reverse(),d=best[k].d+lengthOf(l)*(r.w===3?.8:r.w===2?1:1.25);if(!best[n]||d<best[n].d-1e-9){best[n]={d,l:[...best[k].l,...l.slice(1)]};open.add(n);}}}
  const [k]=Object.entries(E).filter(([k])=>best[k]).sort(([a,p],[b,q])=>best[a].d+lengthOf(p)-best[b].d-lengthOf(q))[0];
  out=[from,...best[k].l,...[...E[k]].reverse().slice(1),to];}
 out=out.filter((p,i)=>!i||dist(p,out[i-1])>.004);nearCache.set(key,out);return out;
}
// A part of a way, from its start to share (0–1) of its length, and what is left.
export function cutAt(line,share){const whole=lengthOf(line);let need=whole*Math.max(0,Math.min(1,share));
 for(let i=1;i<line.length;i++){const d=dist(line[i-1],line[i]);if(d>=need){const t=d?need/d:0,p=[line[i-1][0]+(line[i][0]-line[i-1][0])*t,line[i-1][1]+(line[i][1]-line[i-1][1])*t];return {done:[...line.slice(0,i),p],rest:[p,...line.slice(i)],at:p};}need-=d;}
 return {done:line,rest:[line.at(-1)],at:line.at(-1)};}
const sea=SEA.map(p=>W(...p));
export const inWater=(lat,lng)=>{const [x,y]=W(lat,lng);let on=false;for(let i=0,j=sea.length-1;i<sea.length;j=i++){const [a,b]=sea[i],[c,d]=sea[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)on=!on;}return on;};

// ── The box ──
const MIN=.16,MAX=6;
export function createMap({onChange=()=>{},onGround=()=>{}}={}){
 const node=document.createElement('div');node.className='rough-map-box';
 const roads=w=>R.filter(r=>r.w===w).map(r=>soft(r.p,false,.12)).join('');
 const lines=svg('g'),circles=svg('g'),road=(w,cls)=>svg('path',{class:cls,d:roads(w)});
 const world=svg('g',{class:'rough-map-world'},
  svg('path',{class:'is-streets',d:streets()}),...PARKS.map(p=>svg('path',{class:'is-park',d:soft(p,true,.14)})),svg('path',{class:'is-airport',d:soft(AIRPORT,true,.08)}),
  svg('path',{class:'is-sea',d:soft(blunt(blunt(SEA)),true,.17)}),
  ...[1,2,3].map(w=>road(w,'is-edge is-w'+w)),...[1,2,3].map(w=>road(w,'is-road is-w'+w)),circles,lines);
 const art=svg('svg',{class:'rough-map-art','aria-hidden':'true'},world);
 const names=document.createElement('div');names.className='rough-map-names';names.setAttribute('aria-hidden','true');
 const named=[...NAMES.map(x=>[...x,'']),...SEAS.map(x=>[...x,' is-sea'])].map(([t,a,b,tier,cls])=>{const n=document.createElement('span');n.className='rough-map-name'+cls+' is-t'+tier;n.textContent=t;n.lang='en';names.append(n);return {n,w:W(a,b),tier};});
 const over=document.createElement('div');over.className='rough-map-marks';
 node.append(art,names,over);
 let k=.45,ox=0,oy=0,marks=[],size=[0,0],glide=0;
 const px=([x,y])=>[x*k+ox,y*k+oy],at=p=>px(W(...p));
 function draw(){
  world.setAttribute('transform','translate('+r1(ox)+' '+r1(oy)+') scale('+k+')');
  // How thick the roads are, as the map is nearer.
  const f=Math.max(.55,Math.min(3.2,Math.pow(k/.45,.62)));node.style.setProperty('--road',f.toFixed(2));node.style.setProperty('--near',Math.max(0,Math.min(1,(k-.25)/.5)).toFixed(2));
  for(const {n,w,tier} of named){const [x,y]=px(w),on=(tier===1&&k>.2||tier===2&&k>.42||tier===3&&k>.8)&&x>-80&&y>-20&&x<size[0]+80&&y<size[1]+20;n.hidden=!on;if(on)n.style.transform='translate('+r1(x)+'px,'+r1(y)+'px) translate(-50%,-50%)';}
  onChange();
  for(const m of marks){const [x,y]=at(m.pos);m.node.style.transform='translate('+r1(x+(m.dx||0))+'px,'+r1(y+(m.dy||0))+'px)';}
 }
 // The land drawn is kept in sight: the middle of the box never leaves it.
 function hold(){const [w,h]=size,cx=(w/2-ox)/k,cy=(h/2-oy)/k,x=Math.max(60,Math.min(3500,cx)),y=Math.max(60,Math.min(4000,cy));ox+=(cx-x)*k;oy+=(cy-y)*k;}
 const zoomAt=(f,x=size[0]/2,y=size[1]/2)=>{const n=Math.max(MIN,Math.min(MAX,k*f));ox=x-(x-ox)*n/k;oy=y-(y-oy)*n/k;k=n;hold();draw();};
 // Slides to a new view (at once when the person asked for less movement).
 function go(K,X,Y,slow){cancelAnimationFrame(glide);const from=[k,ox,oy],t0=performance.now();if(!slow||matchMedia('(prefers-reduced-motion:reduce)').matches||document.hidden){[k,ox,oy]=[K,X,Y];hold();draw();return;}
  const step=t=>{const s=Math.min(1,(t-t0)/320),e=1-Math.pow(1-s,3),z=from[0]*Math.pow(K/from[0],e),w=K===from[0]?e:(z-from[0])/(K-from[0]);k=z;ox=from[1]+(X-from[1])*w;oy=from[2]+(Y-from[2])*w;draw();if(s<1)glide=requestAnimationFrame(step);else{hold();draw();}};glide=requestAnimationFrame(step);}
 function fit(points,{top=70,right=40,bottom=50,left=40,max=1.6}={},slow=true){
  if(!points.length||!size[0])return;const w=points.map(p=>W(...p)),xs=w.map(p=>p[0]),ys=w.map(p=>p[1]),[a,b,c,d]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
  const iw=Math.max(80,size[0]-left-right),ih=Math.max(80,size[1]-top-bottom),K=Math.max(MIN,Math.min(max,iw/Math.max(1,b-a),ih/Math.max(1,d-c)));
  go(K,left+iw/2-(a+b)/2*K,top+ih/2-(c+d)/2*K,slow);}
 // Moved with the mouse or a finger, nearer with the wheel, two fingers or a double press.
 const held=new Map();let moved=false,gap=0;
 node.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('button,a,[data-hold]'))return;cancelAnimationFrame(glide);held.set(e.pointerId,[e.clientX,e.clientY]);moved=false;node.setPointerCapture(e.pointerId);node.classList.add('is-moving');gap=0;});
 const scale=()=>node.getBoundingClientRect().width/(node.offsetWidth||1)||1;
 node.addEventListener('pointermove',e=>{const was=held.get(e.pointerId);if(!was)return;const s=scale(),dx=(e.clientX-was[0])/s,dy=(e.clientY-was[1])/s;if(!moved&&Math.hypot(dx,dy)<3)return;moved=true;held.set(e.pointerId,[e.clientX,e.clientY]);
  if(held.size===1){ox+=dx;oy+=dy;hold();draw();return;}
  const [p,q]=[...held.values()],g=Math.hypot(p[0]-q[0],p[1]-q[1]),r=node.getBoundingClientRect();if(gap)zoomAt(g/gap,((p[0]+q[0])/2-r.left)/s,((p[1]+q[1])/2-r.top)/s);gap=g;});
 const up=e=>{if(!held.delete(e.pointerId))return;gap=0;if(!held.size){node.classList.remove('is-moving');if(!moved&&e.type==='pointerup')onGround();}};
 node.addEventListener('pointerup',up);node.addEventListener('pointercancel',up);
 const here=e=>{const r=node.getBoundingClientRect(),s=scale();return [(e.clientX-r.left)/s,(e.clientY-r.top)/s];};
 node.addEventListener('wheel',e=>{if(e.target.closest('[data-hold]'))return;e.preventDefault();cancelAnimationFrame(glide);zoomAt(Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*(e.ctrlKey?.012:.0045)),...here(e));},{passive:false});
 node.addEventListener('dblclick',e=>{if(!e.target.closest('button,a,[data-hold]'))zoomAt(1.7,...here(e));});
 return {node,at,fit,draw,get scale(){return k;},get size(){return size;},
  zoomBy(f){const x=size[0]/2,y=size[1]/2,n=Math.max(MIN,Math.min(MAX,k*f));go(n,x-(x-ox)*n/k,y-(y-oy)*n/k,true);},
  // The names under what stands on the map are left out: boxes [x,y,w,h].
  clear(boxes){for(const o of named){if(o.n.hidden)continue;const [x,y]=px(o.w),w=o.n.textContent.length*6.2,h=12;if(x<w/2+4||x>size[0]-w/2-4||y<10||y>size[1]-10||boxes.some(([a,b,c,d])=>x-w/2<a+c&&x+w/2>a&&y-h/2<b+d&&y+h/2>b))o.n.hidden=true;}},
  // Read again when the box changes its size. true when it did.
  measure(){const s=[node.clientWidth,node.clientHeight];if(s[0]===size[0]&&s[1]===size[1])return false;const first=!size[0];if(!first){ox+=(s[0]-size[0])/2;oy+=(s[1]-size[1])/2;}size=s;if(!first)draw();return true;},
  setMarks(list){marks=list;const want=new Set(list.map(m=>m.node));for(const n of [...over.children])if(!want.has(n))n.remove();for(const m of list)if(m.node.parentNode!==over)over.append(m.node);draw();},
  setLines(list){lines.replaceChildren(...list.flatMap(l=>{const d=soft(l.points,false,.12);return [svg('path',{class:'is-halo '+(l.cls||''),d}),svg('path',{class:'is-way '+(l.cls||''),d})];}));},
  setCircles(list){circles.replaceChildren(...list.map(c=>{const [x,y]=W(...c.pos);return svg('circle',{class:'is-around '+(c.cls||''),cx:r1(x),cy:r1(y),r:c.m/10});}));}};
}

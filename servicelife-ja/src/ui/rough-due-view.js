import {headInfo} from './rough-head.js';
import {el} from './elements.js';
import {routeHash} from '../core/router.js';
import {assets,DUE_TABS} from './rough-assets.js';
import {switchGroup} from './rough-topbar.js';
import {people,soloStaff} from './rough-staff.js';
import {roughLicensesView} from './rough-licenses-view.js';
import {roughVehiclesView} from './rough-vehicles-view.js';

// 資格・車両: スタッフの資格 (資格・許可証 until then) and 車両 (車両の整備) as the two tabs of one section, both things that stop the work
// when their date passes; 会社の書類 is a section of its own (2026-12-24 本人). All three keep things with an expiry date and remind
// before it with the same parts (rough-assets.js, rough-due-parts.js). Connecteam puts the expiry beside each document, with the reminders
// sent by themselves (https://help.connecteam.com/en/articles/6365453-documents-how-to-use-expiration-dates ).
// Addresses: /licenses/?tab=vehicles and /company-documents/. The ones kept from before (/vehicles/, /licenses/?tab=docs) move to them, so
// the left menu marks the right item.
const SECTION='資格・車両';
const VIEWS={licences:roughLicensesView,vehicles:roughVehiclesView};
const HEAD_TIP='スタッフの資格・免許と、車両の登録・保険・点検の期限を管理する画面です。\n\n・スタッフの資格：だれの資格がいつ切れるかを見て、写真・PDFを開きます。\n・車両：登録・保険・点検の期限を、車両ごとに見ます。\n\nふだんは、上に並ぶ期限の近い物から更新します。\n期限の3か月前と1か月前、切れた時に、鈴とダッシュボードにも出ます。';
// The others see and change their own licences, look at the vehicles, and are told of their own licences only (rough-chores.js).
const OWN_TIP='自分の資格・免許と、車両の登録・保険・点検の期限を見る画面です。\n\n・スタッフの資格：自分の写真・PDFを開きます。期限・番号・写真・PDFも直せます。\n・車両：登録・保険・点検の期限を、車両ごとに見ます。\n\nふだんは、自分の資格を更新した時に、新しい期限と写真・PDFを入れます。\n自分の資格の期限の3か月前と1か月前、切れた時に、鈴とダッシュボードにも出ます。';
const headTip=admin=>headInfo(admin?HEAD_TIP:OWN_TIP,SECTION+'の説明');
const moved=(role,path,query,tab)=>({title:SECTION,titleIcon:'id-card',node:el('section',{class:'bookings-content rough-tool'}),dispose(){},
 mount(){const q=new URLSearchParams(query);q.set('rough','1');if(tab)q.set('tab',tab);else q.delete('tab');location.replace(routeHash(role,path,q));}});
export const roughVehiclesMoved=(me,role,query)=>moved(role,'/licenses/',query,'vehicles');

export function roughDueView(me='',role='company_admin',query=new URLSearchParams()){
 const asked=query.get('tab');if(asked==='docs'&&role==='company_admin')return moved(role,'/company-documents/',query);
 const tab=VIEWS[asked]?asked:'licences',inner=VIEWS[tab](me,role,query),admin=role==='company_admin'||soloStaff();
 const counts=()=>({licences:assets.licences.filter(l=>admin?people(me).includes(l.who):l.who===me).length,vehicles:assets.vehicles.reduce((n,v)=>n+v.items.length,0)});
 const nums=Object.fromEntries(DUE_TABS.map(([k])=>[k,el('span',{class:'tab-count'})])),count=()=>{for(const [k,n] of Object.entries(counts()))nums[k].textContent=String(n);};count();
 const go=k=>{const q=new URLSearchParams({rough:'1'});if(k!=='licences')q.set('tab',k);location.hash=routeHash(role,'/licenses/',q);};
 // The section's own switch stands in the page's head, as on 集計レポート; on one vehicle's page 車両 goes back to the list.
 const nav=switchGroup(DUE_TABS,tab,k=>{if(k!==tab||inner.alone)go(k);},SECTION+'の分類');for(const b of nav.children)b.replaceChildren(el('span',{'data-label':b.textContent,text:b.textContent}),nums[b.dataset.v]);
 addEventListener('rough-assets',count);
 return {...inner,headTip:headTip(admin),title:SECTION,heading:' '+SECTION,titleIcon:'id-card',headerExtra:el('div',{class:'rough-rep-headtabs rough-due-tabs'},nav),dispose(){removeEventListener('rough-assets',count);inner.dispose();}};
}

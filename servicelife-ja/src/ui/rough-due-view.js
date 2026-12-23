import {el,button} from './elements.js';
import {routeHash} from '../core/router.js';
import {assets,DUE_TABS} from './rough-assets.js';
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
const moved=(role,path,query,tab)=>({title:SECTION,titleIcon:'id-card',node:el('section',{class:'bookings-content rough-tool'}),dispose(){},
 mount(){const q=new URLSearchParams(query);q.set('rough','1');if(tab)q.set('tab',tab);else q.delete('tab');location.replace(routeHash(role,path,q));}});
export const roughVehiclesMoved=(me,role,query)=>moved(role,'/licenses/',query,'vehicles');

export function roughDueView(me='',role='company_admin',query=new URLSearchParams()){
 const asked=query.get('tab');if(asked==='docs'&&role==='company_admin')return moved(role,'/company-documents/',query);
 const tab=VIEWS[asked]?asked:'licences',inner=VIEWS[tab](me,role,query);
 const admin=role==='company_admin'||soloStaff();
 const counts={licences:assets.licences.filter(l=>admin?people(me).includes(l.who):l.who===me).length,vehicles:assets.vehicles.reduce((n,v)=>n+v.items.length,0)};
 const go=k=>{const q=new URLSearchParams({rough:'1'});if(k!=='licences')q.set('tab',k);location.hash=routeHash(role,'/licenses/',q);};
 const nav=el('nav',{class:'rough-top-seg rough-due-tabs',role:'tablist','aria-label':SECTION+'の分類'},
  DUE_TABS.map(([k,label])=>button([label,el('span',{class:'tab-count',text:String(counts[k])})],()=>{if(k!==tab)go(k);},{role:'tab','aria-selected':String(k===tab),class:'rough-top-segbtn'+(k===tab?' is-on':'')})));
 // Row 1: the tabs and the tab's own filters (ui/rough-frame.css).
 const filters=inner.node.querySelector(':scope>.filters'),row=el('div',{class:'rough-due-row'},nav);
 inner.node.prepend(row);if(filters)row.append(filters);
 return {...inner,title:SECTION,heading:' '+SECTION,titleIcon:'id-card'};
}

import {el,button} from './elements.js';
import {routeHash} from '../core/router.js';
import {assets,DUE_TABS} from './rough-assets.js';
import {people,soloStaff} from './rough-staff.js';
import {roughLicensesView} from './rough-licenses-view.js';
import {roughVehiclesView} from './rough-vehicles-view.js';
import {roughCompanyDocsView} from './rough-company-docs-view.js';

// Rough of 資格・車両・書類: 資格・許可証, 車両の整備 and 事業所の登録書類 as the tabs of one section (2026-12-15 本人
// 「使えそうなやつは…統合してもらう」), as all three keep things with an expiry date and remind before it (rough-assets.js).
// Fergus keeps safety and compliance in one section (Health & Safety, https://fergus.com/topics/health-and-safety ), and
// Connecteam puts the expiry beside each document, with the reminders sent by themselves
// (https://help.connecteam.com/en/articles/6365453-documents-how-to-use-expiration-dates ).
// One address, /licenses/?tab=licences|vehicles|docs; the old /vehicles/ and /company-documents/ open the same section on
// their tab. Each tab keeps its own rules of who sees and changes what: 会社の書類 only for 会社管理者.
export const DUE_SECTION='資格・車両・書類';
const VIEWS={licences:roughLicensesView,vehicles:roughVehiclesView,docs:roughCompanyDocsView};
const tabsOf=role=>DUE_TABS.filter(([k])=>k!=='docs'||role==='company_admin');

export function roughDueView(me='',role='company_admin',query=new URLSearchParams(),start='licences'){
 const tabs=tabsOf(role),asked=query.get('tab')||start,tab=tabs.some(([k])=>k===asked)?asked:tabs[0][0];
 const inner=VIEWS[tab](me,role,query);
 const admin=role==='company_admin'||soloStaff();
 const counts={licences:assets.licences.filter(l=>admin?people(me).includes(l.who):l.who===me).length,vehicles:assets.vehicles.reduce((n,v)=>n+v.items.length,0),docs:assets.docs.length};
 const go=k=>{const q=new URLSearchParams({rough:'1'});if(k!=='licences')q.set('tab',k);location.hash=routeHash(role,'/licenses/',q);};
 const nav=el('nav',{class:'rough-top-seg rough-due-tabs',role:'tablist','aria-label':DUE_SECTION+'の分類'},
  tabs.map(([k,label])=>button([label,el('span',{class:'tab-count',text:String(counts[k])})],()=>{if(k!==tab)go(k);},{role:'tab','aria-selected':String(k===tab),class:'rough-top-segbtn'+(k===tab?' is-on':'')})));
 // Row 1: the tabs and the tab's own filters (ui/rough-frame.css).
 const filters=inner.node.querySelector(':scope>.filters'),row=el('div',{class:'rough-due-row'},nav);
 inner.node.prepend(row);if(filters)row.append(filters);
 return {...inner,title:DUE_SECTION,heading:' '+DUE_SECTION,titleIcon:'id-card',draft:true};
}

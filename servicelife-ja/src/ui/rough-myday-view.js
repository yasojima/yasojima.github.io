import {el} from './elements.js';
import {routeHash} from '../core/router.js';

// 本日の予定 is now 今日やること on the dashboard (2026-12-12 本人「サイドバーにはいらない」), and is not in the left menu.
// A link kept from before (#/my-day/?rough=1, with or without ?no=) moves there, the booking with it.
export function roughMyDayView(me='',role='technician',query=new URLSearchParams()){
 const q=new URLSearchParams({rough:'1'});if(query.get('no'))q.set('no',query.get('no'));
 return {title:'ダッシュボード',titleIcon:'tachometer-alt',node:el('section',{class:'dashboard-content'}),mount(){location.replace(routeHash(role,'/dashboard/',q));},dispose(){}};
}

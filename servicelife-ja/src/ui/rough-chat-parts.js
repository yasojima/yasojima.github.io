// Small parts shared by 社内チャット and its windows (タスク管理・ファイル管理) and the task form.
import {el,button} from './elements.js';

// Icons as Chatwork draws them: one colour, outline only (the bundled icon font has filled shapes only).
const LINES={
 at:'M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm0 0v1.2a2.4 2.4 0 0 0 4.8 0V12a8.3 8.3 0 1 0-3.2 6.6',
 clip:'M20.2 11.3l-8.1 8.1a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 4.9 4.9l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6',
 chores:'M9 3.8h6v3H9zM8.6 5.3H6.4a1.2 1.2 0 0 0-1.2 1.2v13.3a1.2 1.2 0 0 0 1.2 1.2h11.2a1.2 1.2 0 0 0 1.2-1.2V6.5a1.2 1.2 0 0 0-1.2-1.2h-2.2M8.6 11.6h6.8M8.6 15.6h4.6',
 task:'M9 3.8h6v3H9zM8.6 5.3H6.4a1.2 1.2 0 0 0-1.2 1.2v13.3a1.2 1.2 0 0 0 1.2 1.2h11.2a1.2 1.2 0 0 0 1.2-1.2V6.5a1.2 1.2 0 0 0-1.2-1.2h-2.2M9 13.6l2.1 2.1 4.2-4.4',
 down:'M7 10l5 5 5-5',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',fold:'M12 6l-6 6 6 6M18 6l-6 6 6 6',
 search:'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3L20 20',
 pin:'M9.2 3.5h5.6l-.9 5.6 3.1 3.1v1.3H7v-1.3l3.1-3.1zM12 13.5V21',
 clock:'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
 chat:'M4.5 5.5h15v10h-9l-4.5 3.6v-3.6h-1.5z',
 bookmark:'M7 4h10v16l-5-3.6L7 20z',
 reply:'M9.5 7.5L5 12l4.5 4.5M5.5 12H14a5 5 0 0 1 5 5v1',
 quote:'M4.5 18c2.2-.9 3.5-2.8 3.5-5.5V8H4.5v4.5H8M13 18c2.2-.9 3.5-2.8 3.5-5.5V8H13v4.5h3.5',
 more:'M5.5 12h.01M12 12h.01M18.5 12h.01',
 copy:'M9 9h10.5v11H9zM15 9V4.5H4.5V15H9',
 unread:'M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6',
 pen:'M4.5 19.5h4l10-10-4-4-10 10zM13 7l4 4',
 trash:'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5',
 refresh:'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4',
 folder:'M3.5 6.5h6l2 2h9v10h-17z',
 gear:'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2L18 18M6 18l1.8-1.8M16.2 7.8L18 6',
 person:'M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5',
 calendar:'M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5v4M15.5 3.5v4',
 list:'M8.5 7h11M8.5 12h11M8.5 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01',
 plus:'M12 5v14M5 12h14',
 x:'M6.5 6.5l11 11M17.5 6.5l-11 11',
};
const SVGNS='http://www.w3.org/2000/svg';
export function line(name,cls=''){
 const svg=document.createElementNS(SVGNS,'svg'),path=document.createElementNS(SVGNS,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','rough-chat-line is-'+name+(cls?' '+cls:''));svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',LINES[name]);svg.append(path);return svg;
}
// An icon-only button with its name on hover (and for screen readers).
export const tool=(name,label,onPress,cls='')=>button(line(name),onPress,{class:'rough-chat-tool is-icon'+(cls?' '+cls:''),'aria-label':label,'data-tip':label});

export const pad=n=>String(n).padStart(2,'0');
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const WEEK='日月火水木金土';
// The days of a month as whole weeks, starting on Sunday (0) or Monday (1); the days of the months
// before and after fill the first and last weeks. One table for the small calendar of 期限 and the
// big one of タスク管理.
export function monthDays(year,month,weekStart=0){
 const first=new Date(year,month,1,12),back=(first.getDay()-weekStart+7)%7,days=[];
 const d=new Date(year,month,1-back,12);
 do{for(let i=0;i<7;i++){days.push({date:ymd(d),day:d.getDate(),inMonth:d.getMonth()===month});d.setDate(d.getDate()+1);}}while(d.getMonth()===month);
 return days;
}
export const weekNames=weekStart=>[...WEEK.slice(weekStart),...WEEK.slice(0,weekStart)];

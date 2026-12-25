// The page's head in two rows (rough-head.css), as Jobber's: above, what is the same on every screen (the bell, 更新 and the cog);
// under it, the screen's own: its name with the one ⓘ, the button that adds, its tabs, CSV. app.js makes it for every new screen from
// what the screen returns: headTip, add・addLabel, headerExtra (tabs), headerCsv, refresh.
import {el,icon} from './elements.js';
import {infoTip} from './rough-settings-view.js';
import {hasGear} from './rough-gear.js';
import {parseRoute} from '../core/router.js';

// The way back from one thing opened to its list (headBack), where 新規作成's page has it (rough-form-page.js).
export const headBack=(href,label)=>el('a',{class:'rough-head-back',href},icon('chevron-left'),el('span',{class:'rough-clip',text:label}));

// The ⓘ beside the screen's name (text: the words, or a function that gives them). Where the screen has the cog, its last line says so.
export const headInfo=(text,label)=>infoTip(()=>(typeof text==='function'?text():text)+(hasGear(parseRoute(location.hash))?'\n\n設定を変える時は、右上の歯車を押します。':''),label);

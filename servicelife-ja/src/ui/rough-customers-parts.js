import {el,button} from './elements.js';
import {infoTip} from './rough-settings-view.js';
import {statusOf} from './rough-bookings-view.js';

// Small parts shared by the list and one customer's page of 顧客名簿 (叩き台).
// The links keep the role being looked at (顧客対応 stays 顧客対応), as the sidebar's links do.
const rolePart=()=>(/^#(csr|technician)\//.exec(location.hash)||[])[1]||'';
export const listHref=()=>'#'+rolePart()+'/customers/?rough=1';
export const customerHref=id=>listHref()+'&id='+encodeURIComponent(id);
// What this screen calls the flag and the markers: the same words as 予約一覧 (its list and the booking's page) and
// 設定 › ステータス管理, so the same thing has one name on every screen (2026-12-12 本人「名称…整合性が合わないといけない」).
export const WORD={flag:'フラグ',tag:'マーカー'};
// Jobber's Archived. It is not one of the 設定's フラグ: it is set and taken off on 顧客名簿 only.
export const ARCHIVED={key:'archived',name:'アーカイブ'};
// A booking whose time is not settled yet.
export const NO_TIME='日時未確定';
const WEEK='日月火水木金土';
export const pad=n=>String(n).padStart(2,'0');
export const none=()=>el('span',{class:'rough-bk-none',text:'—'});
const num=v=>el('span',{class:'rough-bk-num',text:String(v)});
// Dates sit in fixed slots (year, two-digit month and day), so the rows line up. A list of recent days leaves the year out.
export const dayCell=(t,year=true)=>{if(!t)return none();const d=new Date(t);return el('span',{class:'rough-bk-listwhen','aria-label':d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()},year?d.getFullYear()+'/':'',num(d.getMonth()+1),'/',num(d.getDate()));};
export const whenCell=t=>{const d=new Date(t);return el('span',{class:'rough-bk-listwhen','aria-label':d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+pad(d.getMinutes())},
 d.getFullYear()+'/',num(d.getMonth()+1),'/',num(d.getDate()),'（'+WEEK[d.getDay()]+'）',...(typeof t==='string'&&t.slice(11,16)==='00:00'?['未定']:[num(d.getHours()),':'+pad(d.getMinutes())]));};
export const dayText=t=>{const d=new Date(t);return d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';};
export const stamp=(t,sec=false)=>{const d=new Date(t);return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.getHours()+':'+pad(d.getMinutes())+(sec?':'+pad(d.getSeconds()):'');};
// The booking's state, in the words and dot colours of 予約一覧.
const STATE={pick:['日時を決める','orange'],offered:['お客様の返事待ち','grey'],unpaid:['お客様の支払い待ち','grey'],fixed:['予約確定','green'],done:['作業終了','green'],cancelled:['キャンセル','red']};
export const stateCell=b=>{const [text,color]=STATE[b.status==='cancelled'?'cancelled':statusOf(b)]||['',''];return el('span',{class:'rough-bk-dot is-'+color},text);};
export const card=(title,tools,...body)=>el('section',{class:'rough-cs-card'},el('div',{class:'rough-cs-cardhead'},el('h3',{},...[title].flat()),tools?el('div',{class:'rough-cs-cardtools'},tools):null),...body);
export const rows=(heads,list,empty,cls='',foot=null)=>el('div',{class:'table-scroll'},el('table',{class:'booking-table rough-cs-table '+cls},
 el('thead',{},el('tr',{},heads.map(([text,c])=>el('th',{scope:'col',class:c||'',text})))),el('tbody',{},list.length?list:el('tr',{},el('td',{colspan:heads.length,class:'empty',text:empty}))),foot));
export const openRow=href=>({tabindex:0,onclick:e=>{if(!e.target.closest('a,button'))location.hash=href;},onkeydown:e=>{if(['Enter',' '].includes(e.key)&&e.target===e.currentTarget){e.preventDefault();location.hash=href;}}});
// A window with its own footer (詳細検索・表示する列・確認事項・CSV). Closing it asks nothing: it only chooses or looks.
export function plainDialog(title,tip,body,foot,width){
 const node=el('dialog',{class:'dialog root-settings-dialog rough-dialog','aria-label':title,style:'width:'+width+'px'});
 const close=()=>{node.close();node.remove();};
 node.append(el('header',{},el('h2',{},title,tip?infoTip(tip,title+'の説明'):null),button('×',close,{class:'close','aria-label':'閉じる'})),el('div',{class:'dialog-body'},body),el('footer',{},...foot(close)));
 node.addEventListener('close',()=>node.remove(),{once:true});
 document.body.append(node);node.showModal();return node;
}

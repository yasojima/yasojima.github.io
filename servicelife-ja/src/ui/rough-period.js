// The period as the row's words, the same on every screen: 12月7日〜13日, 11月30日〜12月6日, 12月7日（月）. from, to: YYYY-MM-DD.
export const periodTitle=(from,to)=>{const part=d=>{const x=new Date(d+'T12:00');return [x.getMonth()+1,x.getDate(),'日月火水木金土'[x.getDay()]];},[m,d,w]=part(from),[n,e]=part(to);
 return from===to?m+'月'+d+'日（'+w+'）':m+'月'+d+'日〜'+(m===n?'':n+'月')+e+'日';};

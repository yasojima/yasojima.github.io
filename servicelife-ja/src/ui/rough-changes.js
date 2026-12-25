// What really changed in a record, in one place: the day of 最終更新日 moves only when a value is different from before, never by opening,
// by Enter or by saving the same thing again (2026-12-25 本人). names: {key: the field's name on the screen}; show: how a value is read.
const same=v=>v==null?'':String(v);
export const changesOf=(was,next,names,show=(k,v)=>same(v))=>Object.entries(names).filter(([k])=>same(was?.[k])!==same(next[k])).map(([k,name])=>({name,from:show(k,same(was?.[k])),to:show(k,same(next[k]))}));
// Puts next into x and keeps who changed what and when. Returns false when nothing changed, and x stays as it was.
export function applyChanges(x,next,names,{who,at,show}={}){
 const list=changesOf(x,next,names,show);if(!list.length)return false;
 Object.assign(x,next);x.upd={at,who,list};return true;
}
export const changeLines=u=>u?[u.who,...(u.list||[]).map(c=>c.name+'：'+(c.from||'—')+' → '+(c.to||'—'))].join('\n'):'';

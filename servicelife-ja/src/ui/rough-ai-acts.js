// スキマくんAIが人の代わりに動く形（2026-12-12 本人決定。議事録50項「基本の動き方」）：
// 「なんか聞かれたら、基本的には全部…AIエージェントが人間の代わりに動いてやってあげます」
// 「証拠…を最後渡してあげて、じゃあこれでいいですか。でOKだったら保存とかさ、変更とかさ、依頼とかさ」.
// One shape for every job that changes what the app keeps, whatever the section:
//   1. the steps to do it by hand, short: the help's own sentences (rough-help-data.js);
//   2. 「今、私が〇〇しますね」 and a draft in the same form as the screen's own save;
//   3. the evidence: the thing named, each value before and after, the papers that go with it;
//   4. the person presses 保存・変更・依頼, and only then the screen's own save writes it
//      (rough-ai-agent.js ACT_SAVE, which runs the save rules and the permission once more).
// The answer: {ok:true, job:'act', kind, title, say, guide:{path,name,steps}, target:{type,id}|null,
//   draft, rows:[{label,before,after,type}], docs:[{label,before,after}], commit, open, missing:[],
//   example, edited?:[...], choices?:[{label,say}], text? (when there is nothing to change yet)}.
// A kind (ACTS) says how a request is read into its draft (code first: the model is not asked), how a
// later message changes it, and the rows of before and after, from the app's own data. The checker
// (rough-ai-check.js: actProblems) computes the rows again, runs the screen's save rules
// (c.rules[kind]) and asks who may do it (c.can.act). A new section adds one entry here, its save in
// ACT_SAVE, and its card's look in the panel (ACT_LOOK); nothing else changes.
// No page and no network here, like rough-ai-core.js. h: the core's readers ({plain, dayIn, ymd, staffIn}).
import {shiftAct} from './rough-ai-shift.js';

// The steps by hand: the help's sentences for a screen, those that match (all of them when none does).
export function guideOf(c,path,pick=null){
 const tp=(c.help||[]).find(x=>x.path===path);if(!tp)return null;
 const steps=pick?tp.steps.filter(s=>pick.test(s)):[];
 return {path,name:tp.name,steps:(steps.length?steps:tp.steps).slice(0,2)};
}

// ---- 資格・許可証: a licence renewed (its new expiry, number and certificate) ----------------------
const LIC_WORD=/免許|資格|許可証|証書|ライセンス|licen[cs]e|certificate|arctick|white\s*card|ホワイトカード|講習/i;
// It has to say the licence changed: 期限 alone (免許の期限はいつ？) is a question.
const RENEW_WORD=/更新|新しく|新しい|取り直|切り替|書き換|変わ|変更|直し|renew|updated?|\bnew\b/i;
// A question about who or which (免許が切れそうな人は？) is a list, not a change; asking someone else
// to do it (Kevinに免許の更新を頼んで) is a task.
const LIC_LIST=/誰|だれ|どの人|人は|一覧|何人|いますか|who\b|which (staff|people)|list\b/i;
const LIC_ASK=/頼んで|頼む|伝えて|リマインド|させて|remind|\bask\b|\btell\b/i;
const LIC_TYPES=[[/運転|driv|ドライバー/i,'運転免許'],[/冷媒|arctick|refrigerant|エアコン/i,'冷媒'],[/white\s*card|ホワイトカード|安全講習|建設現場/i,'White Card']];
// A date is the new expiry when the words say so (期限・有効・まで, expiry) or the year is written;
// in a reply to the draft, any later date is.
const DUE_WORD=/期限|有効|まで|迄|満了|expir|valid|until|\bdue\b/i;
const NUMBER=/(?:免許番号|番号|licen[cs]e\s*(?:no\.?|number)|number|no\.)\s*(?:は|を|が|:|：|is|=)?\s*([A-Z]{0,4}[ -]?\d[\dA-Z -]{2,18}[\dA-Z])/i;
const newDue=(c,t,h,any)=>{const d=h.dayIn(t,c.now,'future');return d&&d>h.ymd(c.now)&&(any||DUE_WORD.test(t)||/\d{4}/.test(t))?d:'';};
const newNumber=t=>{const m=NUMBER.exec(t);return m?m[1].trim().replace(/\s+/g,' '):'';};

export const ACTS={
 licence:{
  title:'資格・免許の期限を直す',commit:'保存',open:'/licenses/',example:'期限は2031年11月30日',takesDoc:'資格・免許',
  denied:'ほかの人の資格・免許を直すことは、今の権限ではできません（自分の資格は直せます）。',
  find:(c,id)=>(c.licences||[]).find(l=>l.id===id),
  guide:c=>guideOf(c,'/licenses/',/「資格・免許を更新」/),
  // Resolves to null (not this kind), or {draft} / {text, choices} / {text} (nothing to change).
  read(c,text,me,h){
   const t=h.plain(text);
   if(!LIC_WORD.test(t)||!RENEW_WORD.test(t)||LIC_LIST.test(t)||LIC_ASK.test(t))return null;
   const s=c.solo?{hit:[],heard:[]}:h.staffIn(c.staff||[],t),named=[...s.hit,...s.heard].filter(n=>n!==me);
   if(named.length>1)return null;
   const who=named[0]||me,own=(c.licences||[]).filter(l=>l.who===who),type=LIC_TYPES.find(([re])=>re.test(t));
   let pick=type?own.filter(l=>l.name.includes(type[1])):own;
   // No kind said: the one that needs it (期限切れ・近い), when there is only one.
   if(!type&&pick.length>1){const due=pick.filter(l=>c.dueState?.(l.due)&&['over','m1','m3'].includes(c.dueState(l.due).key));if(due.length===1)pick=due;}
   const whose=who===me?'':who+'さんの';
   if(!pick.length)return {text:whose+(type?'「'+type[1]+'」の':'')+'資格・免許は、まだ登録されていません。資格・車両の「スタッフの資格」の「新規登録」から登録します。'};
   if(pick.length>1)return {text:'どの資格・免許ですか。',choices:pick.map(l=>({label:l.name,say:(who===me?'':who+'の')+l.name+'を更新した'}))};
   const l=pick[0];
   return {draft:{id:l.id,who:l.who,name:l.name,number:newNumber(t)||l.number||'',due:newDue(c,t,h,false),file:''}};
  },
  // A later message: a later date is the new expiry; a number is the new number.
  change(c,d,text,h){
   const t=h.plain(text),out={...d},changed=[];
   const due=newDue(c,t,h,true);if(due&&due!==d.due){out.due=due;changed.push('期限');}
   const no=newNumber(t);if(no&&no!==d.number){out.number=no;changed.push('番号');}
   return {draft:out,changed};
  },
  rows:(l,d)=>[{label:'期限',before:l.due||'',after:d.due||'',type:'day'},{label:'番号',before:l.number||'',after:d.number||''}],
  docs:(l,d)=>d.file?[{label:'写真・PDF',before:l.file||'',after:d.file}]:[],
  // The fields of the screen's save (licenceProblems): who and name stay the licence's own.
  // A date not said keeps the one kept (only the number changed).
  values:(l,d)=>({who:l.who,name:l.name,number:d.number,due:d.due||l.due}),
  // A renewal needs its new expiry, unless the number is what changed.
  missing:(l,d)=>d.due||d.number!==(l.number||'')?[]:['新しい期限'],
  say:(d,me)=>'今、私が'+(d.who===me?'':d.who+'さんの')+'「'+d.name+'」の期限を直す下書きを作りますね。',
 },
 // シフトの提出 (rough-ai-shift.js).
 shift:shiftAct,
};

// The whole answer for a draft of a kind, its rows computed from the app's data.
export function actAnswer(c,kind,draft,me,extra={}){
 const k=ACTS[kind],l=k.find(c,draft.id);
 return {ok:true,job:'act',kind,title:k.title,say:k.say(draft,me),guide:k.guide(c,draft,me),target:{type:kind,id:draft.id},draft,
  rows:k.rows(l,draft),docs:k.docs(l,draft),commit:k.commit,open:k.open,example:k.example,takesDoc:k.takesDoc||'',missing:k.missing(l,draft),...(k.extra?k.extra(c,l,draft,me):{}),...extra};
}
// A request read by the kinds, in order: the first that takes it. null when none does.
export function actIn(c,text,me,h){
 for(const [kind,k] of Object.entries(ACTS)){
  const r=k.read(c,text,me,h);if(!r)continue;
  if(r.draft)return actAnswer(c,kind,r.draft,me,r.notes?.length?{notes:r.notes}:{});
  return {ok:true,job:'act',kind,title:k.title,guide:k.guide(c),target:null,open:k.open,text:r.text,...(r.choices?{choices:r.choices}:{})};
 }
 return null;
}
// A message after a draft shown and not yet saved: its changes (and a paper attached), or null.
// 「こちらでよろしいですか」 answered (2026-12-12 本人「いいよって言われたら保存までやってあげる」): a whole
// message that says yes. Anything longer is read as a change or a new request.
export const YES=/^(はい|いいよ|いいです(よ)?|いいね|うん|ええ|ok|okay|オーケー|オッケー|おけ|お願いします?|おねがい(します)?|それで(いい(です)?|お願いします?|大丈夫|ok)|大丈夫(です)?|問題ない(です)?|保存して(ください)?|頼んで(ください)?|申請して(ください)?|(それで|これで)?(提出して|出して)(ください)?|よろしく(お願いします)?|yes|yep|yeah|sure|go ahead|do it|please do|looks good|confirm(ed)?)[\s。.!！、,]*$/i;
// Taking back what was just saved: the screen's own undo for that thing.
export const UNDO=/^(やっぱり)?\s*(取り消して|取り消す|取消して|元に戻して|もとにもどして|戻して|なかったことにして|undo|revert|take it back)(ください)?[\s。.!！]*$/i;
export function actChange(c,a,text,me,h,doc=''){
 const k=ACTS[a.kind];if(!k||!a.target)return null;
 const r=k.change(c,a.draft,text,h);
 if(doc&&k.takesDoc){r.draft.file=doc;r.changed.push(k.takesDoc);}
 if(!r.changed.length)return r.hint?{...a,edited:[],unclear:true,hint:r.hint}:null;
 return actAnswer(c,a.kind,r.draft,me,{edited:r.changed,...(r.notes?.length?{notes:r.notes}:{})});
}

// Why a draft shown before can no longer be done (the period decided, or the screen changed it since), or ''.
export const actStop=(c,a)=>{const k=ACTS[a.kind];return k?.stop?.(c,k.find(c,a.target.id),a.draft)||'';};
// The checker's part for these answers (rough-ai-check.js): what is wrong (back to the agent), what the
// person has to say (missing), and whether this person may do it (denied).
export function actProblems(a,c,me){
 const out={retry:[],missing:[],denied:''},k=ACTS[a.kind];
 if(!k){out.retry.push('「'+a.kind+'」は、できる仕事にありません。');return out;}
 if(!a.target)return out;
 const l=k.find(c,a.target.id),stop=k.stop?.(c,l,a.draft);
 // No longer possible (the period decided since the draft).
 if(stop){out.denied=stop;return out;}
 if(!l){out.retry.push('直すものが見つかりません。');return out;}
 if(a.draft.id!==l.id||(a.draft.who&&a.draft.who!==l.who))out.retry.push('下書きが、直すものと合いません。');
 // The evidence is the app's own data: the rows are computed again and must be the same.
 if(JSON.stringify(a.rows)!==JSON.stringify(k.rows(l,a.draft))||JSON.stringify(a.docs||[])!==JSON.stringify(k.docs(l,a.draft)))out.retry.push('変わる前と後が、保存されている内容と合いません。');
 for(const [field,msg] of c.rules?.[a.kind]?.(k.values(l,a.draft))||[]){
  if(!k.values(l,a.draft)[field])out.missing.push(field);else out.retry.push(msg);}
 if(c.can?.act&&!c.can.act(a.kind,k.values(l,a.draft)))out.denied=k.denied;
 return out;
}

import {vendorSetting} from '../core/vendor-settings.js';

// Every kind of line the bell can show, in one place (2026-12-24 本人: each person chooses on 設定 › 通知 which ones their bell shows). The parts
// that make the lines take their words from BELL below, and 設定 › 通知 lists this table, so a new kind added here stands there by itself.
// Each: key; full: the longer words, where the state of a booking is said shorter; words: what the bell calls it (several, {id: words}, when one switch covers them, then with a name of its own); on: when this
// business, or 管理者 (who sets it), can get it at all. ctx {team: more than one person}. Nothing else is imported here, as the screens read
// BELL while they load.
// The words of a state a booking or a paper can be in: one state, one word, on every screen (41番 2026-12-25 本人「確定とか未確定とか、そういう単語も
// ちゃんと揃えてね」). A mark is a noun (日時未確定), its button a verb (日時を確定). Read from here, never written again elsewhere; code asks
// by the name on the left (or bellKey), never by the words.
export const STATE={noDate:'日時未確定',noWho:'割り当て未確定',offered:'お客様の返事待ち',unpaid:'お客様の支払い待ち',fixed:'予約確定',done:'作業完了',
 moving:'移動中',working:'作業中',survey:'下見の予定',surveyDone:'下見完了',archived:'アーカイブ済み'};
// Where a payment taken once the work is done says it belongs (the 支払い時期 of the record); payments are asked for it by this name.
export const AFTER_WORK='作業後の支払い';
export const PAY={open:'未精算',part:'一部支払い済み',paid:'精算済み',owe:'未返金',back:'返金あり',late:'期日切れ',bad:'貸し倒れ',void:'請求書が無効'};
const team=c=>c.team,upfront=()=>vendorSetting('timing')!=='after',recurring=()=>vendorSetting('recurring')==='on',quote=()=>vendorSetting('quote')==='on';
const KINDS=[
 ['予約',[
  {key:'pick',words:STATE.noDate},
  {key:'answer',words:'お客様の返事'},
  {key:'inbox',words:'お客様からの返信'},
  {key:'quoteAsk',words:'見積もりの変更依頼',on:quote},
  {key:'replyLate',words:'返事の期日切れ',full:'お客様の返事の期日切れ'},
  {key:'wishGone',words:'希望の日時が過ぎた'},
  {key:'assign',words:STATE.noWho,on:team},
  {key:'away',words:{team:'担当の変更が必要',solo:'予約日時の変更が必要'},name:c=>c.team?BELL.away.team:BELL.away.solo},
  {key:'surveyLate',words:'下見未完了',on:quote},
  {key:'workDone',words:'作業完了の確認待ち',on:team},
  {key:'workLate',words:'作業未完了'},
  {key:'cancelled',words:'お客様がキャンセル'},
  {key:'autoCancel',words:'自動でキャンセル',on:upfront},
  {key:'seriesEnd',words:'お客様が定期をやめた',on:recurring},
  {key:'mailFailed',words:'メールの送信失敗'}]],
 ['お金',[
  {key:'soon',words:{end:'の期日が近い'},name:()=>'支払いの期日が近い'},
  {key:'payLate',words:'決済の期日切れ',on:upfront},
  {key:'invoiceLate',words:'請求書の期日切れ'},
  {key:'monthLate',words:'1か月分の請求の期日切れ',on:recurring},
  {key:'autoFailed',words:'引き落としの失敗',on:recurring},
  {key:'receipt',words:'入金未記録'},
  {key:'overpaid',words:'差額の返金'},
  {key:'cancelRefund',words:'取り消した予約の返金'},
  {key:'seriesRefund',words:'定期の返金',on:recurring},
  {key:'expense',words:'経費の確認',on:team},
  // To the person who sent it, never to 管理者.
  {key:'expenseFix',words:'経費の修正',on:()=>false}]],
 ['勤怠',[
  {key:'short',words:'人員の不足',on:team},
  {key:'unsubmitted',words:'シフトの未提出',on:team},
  {key:'punchAsk',words:'打刻の修正の申請',on:team}]],
 ['期限と備品',[
  {key:'licence',words:'資格の期限'},
  {key:'vehicle',words:'車両の期限'},
  {key:'doc',words:'書類の期限'},
  {key:'supplies',words:'備品の不足'}]],
 // The bell's own お知らせ and あなたの予定の変更: not in the dashboard's 対応が必要.
 ['お知らせ',[
  {key:'patternAsk',words:'シフトの初期設定の変更の申請',on:team},
  {key:'submit',words:{due:'シフトが未提出です',over:'シフトの提出が遅れています'},name:()=>'あなたのシフトの提出',on:team},
  {key:'wish',words:'休み希望の日のシフト',name:()=>'あなたの休み希望の日のシフト',on:team},
  {key:'plan',words:{add:'新しい担当',move:'日時の変更',drop:'担当から外れました',unset:'日時の取り消し',cancel:'キャンセル'},name:()=>'あなたの予定の変更',on:team},
  {key:'adjust',words:'シフトの調整の依頼',on:team},
  {key:'leaveNo',words:{ask:'休暇の申請が取り消されました',added:'休暇が取り消されました'},name:()=>'あなたの休暇の取り消し',on:team},
  {key:'punchNo',words:'打刻の修正の申請が取り消されました',name:()=>'あなたの打刻の修正の申請の取り消し',on:team},
  {key:'patternDone',words:{ok:'シフトの初期設定の変更が承認されました',no:'シフトの初期設定の変更が取り消されました'},name:()=>'あなたのシフトの初期設定の変更の返事',on:team},
  {key:'reportSent',words:'定時レポートの送信完了'},
  {key:'reportFailed',words:'定時レポートの送信失敗'}]]];
const ALL=KINDS.flatMap(([,list])=>list);
// The words by key: BELL.pick, or BELL.away.team where one key has several.
export const BELL=Object.fromEntries(ALL.map(k=>[k.key,k.words]));
const KEY_OF=new Map(ALL.flatMap(k=>typeof k.words==='string'?[[k.words,k.key]]:Object.values(k.words).map(w=>[w,k.key])));
// The key of a line by its words ('' for one not in the table: always shown).
export const bellKey=kind=>KEY_OF.get(kind)||(kind.endsWith(BELL.soon.end)?'soon':'');
// How the bell, ダッシュボード and 設定 › 通知 say a kind whose words are shorter as the state of a booking (full).
export const bellSays=kind=>ALL.find(k=>k.full&&k.words===kind)?.full||kind;
// Late or gone wrong: red on the bell.
const LATE=new Set(['replyLate','wishGone','surveyLate','workLate','cancelled','autoCancel','mailFailed','payLate','invoiceLate','monthLate','autoFailed','reportFailed']);
export const isLateKind=kind=>LATE.has(bellKey(kind))||kind===BELL.plan.cancel;
// Of the things one booking waits for, the most pressing first: who goes, then the date, then the late ones, then a reply to write, then
// the rest, each in the order of 対応が必要. elsewhere(x): about another day of the same booking, so after the rest.
const WHO=[...Object.values(BELL.away),BELL.assign],WHEN=[BELL.answer,BELL.pick,BELL.wishGone,BELL.replyLate];
const press=kind=>WHO.includes(kind)?WHO.indexOf(kind):WHEN.includes(kind)?10:isLateKind(kind)?11:kind===BELL.inbox?12:13;
export const pressing=(list,elsewhere=()=>false)=>[...list].sort((a,b)=>elsewhere(a)-elsewhere(b)||press(a.kind)-press(b.kind));
// For 設定 › 通知: [[heading, [[key, name]]]], only what this business can get.
export const bellKinds=ctx=>KINDS.map(([head,list])=>[head,list.filter(k=>!k.on||k.on(ctx)).map(k=>[k.key,k.name?k.name(ctx):k.full||k.words])]).filter(([,list])=>list.length);

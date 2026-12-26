import {round2,gstIn,GST_RATE} from './rough-cents.js';
import './rough-steady.js';
import {el,button,icon} from './elements.js';
import {sw} from './rough-switch.js';
import {countBox} from './rough-count.js';
import {statusPanel,qualificationsPanel} from './rough-settings-extra.js';
import {staffPanel,attendancePanel,expenseKindsPanel,chatGroupsPanel,adsPanel,suppliesPanel} from './rough-settings-work.js';
import {bellPanel} from './rough-settings-bell.js';
import {checklistsPanel} from './rough-checklists.js';
import {STAFF,resetStaffColors,setClosedRule,keepShut} from './rough-staff.js';
import {TODAY,dayText} from './rough-assets.js';
import {dressed,followDay,wrongDate,wrongSay} from './rough-date.js';
import {pressText} from './rough-pick-text.js';
import {routeHash} from '../core/router.js';
import {vendorSetting} from '../core/vendor-settings.js';

// Settings prototype following the app's existing save behaviour: form fields
// are confirmed by the save button under them, list rows by their dialog's
// save, table selects apply on change. Values live only in this page session;
// nothing is saved or sent.
const MENU=[
 ['設定トップ',[['overview','概要','home']]],
 ['会社',[['company','会社情報','building']]],
 ['署名・書類',[['signatures','署名・発行者情報','signature']]],
 ['サービス・請求',[['services','サービスと料金','tags'],['checklists','チェックリスト','clipboard-check'],['payments','決済と請求','credit-card']]],
 ['スタッフ',[['staff','スタッフとチーム','user-tie'],['attendance','勤怠管理','people-group'],['users','利用者と権限','users-cog'],['qualifications','資格による割り当て','shield-alt']]],
 ['顧客',[['requests','依頼の整理','box-archive'],['status','ステータス管理','flag'],['fields','追加の項目','clipboard-list'],['ads','媒体とリンク','bullhorn']]],
 ['連絡',[['templates','メールテンプレート','envelope-open-text'],['comms','通知','bell'],['chat-groups','社内チャットのグループ','comments']]],
 ['経費',[['expense-kinds','経費の種類と承認先','receipt']]],
 ['備品',[['supplies','備品の目標数','boxes']]],
 ['集計',[['report-mail','定時レポート','chart-line']]],
 ['その他',[['feedback','お客様からのご意見','star'],['commissions','歩合給','percent']]]];
// The name of a page as this menu has it, for the links to it from other screens (rough-gear.js).
export const settingName=key=>MENU.flatMap(([,items])=>items).find(([k])=>k===key)[1];
const WEEK=['日','月','火','水','木','金','土'];
// Every service gets a random number once, like a serial number. It never
// changes, is never shown, and stays in this list after deletion, so a number
// is never handed out twice. In production the server issues it and the
// database refuses a duplicate.
const issuedServiceIds=new Set();
function newServiceId(){let id;do id=crypto.randomUUID();while(issuedServiceIds.has(id));issuedServiceIds.add(id);return id;}
const state={
 company:{name:'SUKIMAKUN Demo Services',phone:'+61 2 5550 0001',email:'contact@example.com',address:'18 Example Street, Surry Hills, NSW 2010',url:'https://example.com',timezone:'Australia/Sydney',currency:'AUD',abn:'12 345 678 901',gst:true},
 hours:{start:'09:00',end:'18:00'},
 // 同じ時間帯に受ける予約 (how many at once), 作業完了から次の予約まで (minutes after each), 予約フォームの時刻の間隔 (minutes) and
 // 予約を受ける最短の日 (days of business from today), read by rough-calendar-view.js.
 intake:{limit:2,gap:30,step:30,lead:0},
 regular:[{id:1,mode:'weekly',days:[0],weeks:[],base:''}],
 closures:[{id:2,from:'2026-12-29',to:'2027-01-03'}],
 signatures:[{id:'standard',name:'標準の署名',standard:true,body:'{会社名}\n{電話番号} ｜ {メールアドレス}\n{住所}\n{ウェブサイトURL}'},{id:'staff',name:'担当者名つきの署名',body:'担当：{スタッフの表示名}\n{会社名}\n{電話番号} ｜ {メールアドレス}\n{ウェブサイトURL}'}],
 mailSignature:{'day-of':'staff','message':'staff'},
 departments:[{id:'d1',name:'全社共通'},{id:'d2',name:'営業部'},{id:'d3',name:'経理部'},{id:'d4',name:'総務部'}],
 roleAccess:{},
 services:[{id:newServiceId(),name:"不用品回収 軽トラ",price:165,mins:90,active:true,adjust:null},{id:newServiceId(),name:"不用品回収 1トン車",price:330,mins:120,active:true,adjust:null},{id:newServiceId(),name:"不用品回収 2トン車",price:550,mins:180,active:true,adjust:{dir:'down',value:55,period:{from:'2026-12-01',to:'2026-12-31'}}},{id:newServiceId(),name:"不用品回収 4トン車以上",price:null,mins:120,active:true,adjust:null},{id:newServiceId(),name:"不用品回収（当日お急ぎ便） 軽トラ",price:264,mins:90,active:true,adjust:{dir:'up',value:20,period:null}},{id:newServiceId(),name:"不用品回収（当日お急ぎ便） 1トン車",price:429,mins:120,active:false,adjust:null},{id:newServiceId(),name:"エアコンの取り外し・取り付け",price:150,mins:120,active:true,adjust:null},{id:newServiceId(),name:"お引越し前・後 まるごとクリーニング 1K/1DK",price:264,mins:120,active:true,adjust:null},{id:newServiceId(),name:"お引越し前・後 まるごとクリーニング 1LDK/2DK",price:330,mins:120,active:true,adjust:null},{id:newServiceId(),name:"お引越し前・後 まるごとクリーニング 2LDK/3DK",price:440,mins:120,active:true,adjust:null},{id:newServiceId(),name:"お引越し前・後 まるごとクリーニング 3LDK/4DK（エアコン内部の洗浄つき）",price:550,mins:120,active:true,adjust:null},{id:newServiceId(),name:"壁紙染色（5㎡以下）",price:55,mins:120,active:true,adjust:null},{id:newServiceId(),name:"フローリング洗浄ワックス（10帖以下）",price:132,mins:120,active:true,adjust:null}],
 payments:{connected:{square:{location:'L_DEMO_SYDNEY'}},rules:{deposit:'percent',depositPercent:'30',depositFixed:'100',due:'hours',dueHours:'24',dueDays:'2',reply:'24',remind:'3',unpaid:'cancel',cancelAfter:'12',cycle:'visit',lead:'3',payDay:'end',auto:'on',billDay:'end',invoiceDue:'0',chase:'1-7',quoteSign:'off',tips:'on',tipRates:'10-15-20'}},
 mails:{},
 // Jobber's Assessment and Visit Reminders: each on or off, sent up to twice, so many days before at the visit's own time or a set time.
 reminders:{'survey-remind':{on:true,times:[{days:1,time:'same'}]},'visit-remind':{on:true,times:[{days:1,time:'same'}]}},
 replies:[{id:'r1',title:'到着の遅れ',body:'{お客様の名前} 様\n\n本日の訪問が少し遅れています。到着は {到着予定時刻} ごろの予定です。ご迷惑をおかけして申し訳ありません。'},{id:'r2',title:'到着のお知らせ',body:'{お客様の名前} 様\n\n担当の{スタッフの表示名}が、{到着予定時刻} ごろにお伺いします。'},{id:'r3',title:'写真のお願い',body:'{お客様の名前} 様\n\nお見積もりのために、お品物の写真をこのメールへの返信でお送りください。'}],
 nextId:100};
// Sections that roles can be given access to: the front-side tools, matched
// to the spec's section list. One definition for the settings matrix and,
// later, for the server-side permission check.
const ACCESS_SECTIONS=[['dashboard','ダッシュボード'],['bookings','予約一覧'],['calendar','予約スケジュール'],['customers','顧客名簿'],['chat','社内チャット'],['field-staff','勤怠管理'],['billing','請求・入金管理'],['sales','集計レポート'],['ads','広告媒体'],['expenses','経費'],['licenses','資格・車両 › スタッフの資格'],['vehicles','資格・車両 › 車両'],['documents','会社の書類'],['supplies','備品'],['satisfaction','顧客満足度'],['users','スタッフとチーム'],['audit','ログ監視'],['settings','設定']];
const LEVELS=[['none','使えない'],['view','見るだけ'],['edit','登録・変更'],['full','削除まで']];
const LEVEL_MARK={none:'－',view:'見る',edit:'変更',full:'削除'};
// Rules already decided in the spec are fixed here and shown with a lock.
const FIXED={
 customers:{level:'view',reason:'一般スタッフは、顧客情報の修正と削除ができません。'},
 users:{level:'none',reason:'スタッフの追加・変更・削除は、管理者権限以上だけができます。'},
 audit:{level:'none',reason:'ログ監視は、準備中のため使えません。'}};
const ROLES=[
 {id:'company_admin',name:'会社管理者',tier:'管理者権限',people:2,note:'すべての機能を使えます。最低1人は必要です。'},
 {id:'csr',name:'顧客対応',tier:'一般スタッフ',people:2,defaults:{dashboard:'view',bookings:'edit',calendar:'edit',customers:'view',chat:'edit','field-staff':'view',billing:'view',sales:'none',ads:'none',expenses:'edit',vehicles:'view',licenses:'view',documents:'none',supplies:'edit',templates:'view',satisfaction:'view',users:'none',audit:'none',settings:'none'}},
 {id:'technician',name:'担当スタッフ',tier:'一般スタッフ',people:7,defaults:{dashboard:'none',bookings:'view',calendar:'view',customers:'view',chat:'edit','field-staff':'view',billing:'none',sales:'none',ads:'none',expenses:'edit',vehicles:'edit',licenses:'view',documents:'none',supplies:'edit',templates:'view',satisfaction:'none',users:'none',audit:'none',settings:'none'}}];
const SEATS={base:5};
export const ROLE_NAMES=Object.fromEntries(ROLES.map(r=>[r.id,r.name]));
const peopleIn=r=>STAFF.filter(s=>s.role===r.id).length;
export const departmentNames=()=>state.departments.map(d=>d.name);
export const replyTemplates=()=>state.replies;
// The booking form's price of each service (after its rise or fall), for the parts that count with it.
export const servicePrices=()=>state.services.map(s=>({name:s.name,price:formPrice(s),active:s.active}));
// 作業時間 of a service in hours (rough-bookings-view.js's lengthOf starts from it); undefined when none is set. A booking's name with
// more words around the registered one takes the longest registered name in it.
export const serviceHours=name=>{const s=state.services.find(x=>x.name===name)||state.services.filter(x=>name?.includes(x.name)).sort((a,b)=>b.name.length-a.name.length)[0];return s?.mins?s.mins/60:undefined;};
const minsText=m=>(m>=60?Math.floor(m/60)+'時間':'')+(m%60?m%60+'分':'');
// The bookings whose date is decided keep the length they have: what a change to the services would alter is written on them. Read once
// the page of the services is open (both files read each other).
let bookings=null;
const keepLengths=change=>{const was=(bookings?.sampleBookings()||[]).filter(b=>b.at&&b.len==null).map(b=>[b,bookings.lengthOf(b)]);change();
 const moved=was.filter(([b,len])=>bookings.lengthOf(b)!==len);for(const [b,len] of moved)b.len=len;if(moved.length)bookings.keepPapers();};
// What a role may do in a section ('none' | 'view' | 'edit' | 'full'), as 利用者と権限 sets it. role: the role or its id
// ('company_admin', 'csr', 'technician'). Other screens ask it for their own steps (顧客名簿's 取引明細書: billing).
export const accessOf=(role,key)=>{const r=typeof role==='string'?ROLES.find(x=>x.id===role):role;if(!r)return 'none';return r.id==='company_admin'?'full':FIXED[key]?FIXED[key].level:(state.roleAccess[r.id]?.[key]??r.defaults[key]);};
// One per state and territory (IANA names); the browser works out daylight saving from the name.
const DST='夏時間（10月の第1日曜〜4月の第1日曜）は、自動で反映します。',NO_DST='夏時間はありません。';
const TIMEZONES=[['Australia/Sydney','オーストラリア／シドニー','Australia/Sydney（ニューサウスウェールズ州）。'+DST],['Australia/Melbourne','オーストラリア／メルボルン','Australia/Melbourne（ビクトリア州）。'+DST],
 ['Australia/Canberra','オーストラリア／キャンベラ','Australia/Canberra（首都特別地域）。'+DST],['Australia/Hobart','オーストラリア／ホバート','Australia/Hobart（タスマニア州）。'+DST],
 ['Australia/Brisbane','オーストラリア／ブリスベン','Australia/Brisbane（クイーンズランド州）。'+NO_DST],['Australia/Adelaide','オーストラリア／アデレード','Australia/Adelaide（南オーストラリア州）。'+DST],
 ['Australia/Darwin','オーストラリア／ダーウィン','Australia/Darwin（北部準州）。'+NO_DST],['Australia/Perth','オーストラリア／パース','Australia/Perth（西オーストラリア州）。'+NO_DST]];
const CURRENCIES=[['AUD','AUD（オーストラリアドル）']];

// Single source for what company information feeds. The settings screens and
// previews read these lists (and later the real mail/PDF builders will too),
// so adding or removing a destination changes every place at once.
const COMPANY_FIELDS=[['name','会社名'],['phone','電話番号'],['email','メールアドレス'],['address','住所'],['url','ウェブサイトURL'],['abn','ABN']];
const STAFF_TOKEN='スタッフの表示名',LOGIN_STAFF='Alex Morgan';
// Mail types come from the features that send mail. People never add rows, so
// a new type can't be left without a signature: it starts on the standard one.
const MAIL_TYPES=[['booking-reply','受付の返信'],['booking-notice','予約の受付（会社あて）'],['survey-fixed','下見の日時のお知らせ'],['survey-remind','下見の前のお知らせ'],['date-confirm','日時の確認'],['date-ask','日時の確認（お客様のご依頼）'],['payment-link','決済の案内'],['booking-fixed','予約確定のお知らせ'],['payment-remind','決済の催促'],['auto-cancel','自動キャンセルのお知らせ'],['booking-cancel','予約のキャンセル'],['quote-yes','日時と金額の確認'],['yes-remind','日時・見積書の返事の催促'],['date-change','予約日時の変更'],['date-moved','予約日時の変更（お客様のご依頼）'],['date-add','予約日時の追加'],['date-unset','予約日時の取り消しのお知らせ'],['visit-remind','予約日時の前のお知らせ'],['invoice-mail','請求書の送付'],['auto-fail','自動の引き落としの失敗'],['receipt-mail','領収書の送付'],['refund-mail','返金のお知らせ'],['refund-done','返金完了のお知らせ'],['fee-undo','キャンセル料をなしに変更したお知らせ'],['next-visit','次回の予約のお知らせ（定期）'],['plan-change','定期の内容の確認'],['plan-schedule','定期の予定の変更のお知らせ'],['plan-reopen','定期の再開のお知らせ'],['visit-skip','定期のお休みのお知らせ'],['invoice-remind','請求書の支払いの催促'],['month-remind','1か月分の支払いの催促'],['month-fail','1か月分の引き落としの失敗'],['plan-end','定期の終了のお知らせ'],['month-pay','1か月分の決済の案内（定期）'],['month-bill','1か月分の請求書の送付（定期）'],['month-receipt','1か月分の領収書の送付（定期）'],['statement-mail','取引明細書の送付'],['day-of','当日の連絡'],['message','個別の連絡（MSG）']];
// Which timing an automatic mail belongs to is owned by AUTO_MAILS below.
// When the money is taken: 後払い (after), 一部入金 (deposit) or 全額前払い (before).
// One switch we set per vendor; deposit and before both take money before the work.
export const payTiming=()=>vendorSetting('timing');
export const takesUpfront=()=>payTiming()!=='after';
const fits=only=>!only||(Array.isArray(only)?only.includes(payTiming()):only==='upfront'?takesUpfront():only===payTiming());
// The 定期 mails exist only for a vendor switched to 定期利用.
const offered=type=>{const m=AUTO_MAILS.find(x=>x.type===type);return (!m||fits(m.only)&&(!m.rec||vendorSetting('recurring')==='on'))&&(vendorSetting('quote')==='on'||!QUOTE_MAILS.includes(type));};
// The quote mail exists only for a vendor who gives quotes (見積もり あり).
const QUOTE_MAILS=['quote-yes','survey-fixed','survey-remind'];
// A quote is not a mail of its own: it rides on the date mail, which then carries these lines.
// It goes before the closing line (a greeting or a question) and leaves out the amount when the mail already has it.
// One sentence per paragraph, never a break after 、: the English mail has no such break (2026-12-10 本人).
// These words are the owner's own (仕様書/予約一覧.md); they are kept as they are.
const QUOTE_LINES=['見積書（PDF）を添付しております。\n内容をご確認ください。','お見積もり金額：{お見積もり金額}','金額は、お送りいただいた写真・動画を確認したうえでの概算です。','当日の訪問にて現場の状況を改めて確認させていただき、請求金額をご相談させていただく場合がございます。','あらかじめご了承ください。'];
const withQuote=body=>{const paras=body.split('\n\n'),last=paras.at(-1).trim(),closing=/[。？]$/.test(last)&&paras.length>2;
 const quote=QUOTE_LINES.filter(x=>!(x.includes('{お見積もり金額}')&&/\{(お見積もり金額|ご予約の金額|お支払いの金額)\}/.test(body))).join('\n\n');
 return closing?[paras.slice(0,-1).join('\n\n'),quote,paras.at(-1)]:[body,quote];};
const mailTypes=()=>MAIL_TYPES.filter(([type])=>offered(type));
export const mailLabel=type=>MAIL_TYPES.find(([t])=>t===type)[1];
// Automatic mails: one definition of when each is sent, its first wording, the
// link buttons the server attaches and the items that must stay in the text.
// The payment rules screen and the template screen both read from here.
const MAIL_BASE=['お客様の名前','受付番号','会社名','電話番号'],CHASE_NONE='この後、自動のメールは届きません。',MAIL_AFTER_YES='他の日時を提案した場合は、お客様が「はい」を押した後';
const AUTO_MAILS=[
 {type:'booking-reply',when:()=>'お客様が予約フォームを送信した場合',subject:'ご予約を受け付けました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nこのたびはご予約いただき、ありがとうございます。\n\nご予約の内容を受け付けました。\n\n受付番号：{受付番号}\n受付日時：{受付日時}\nご希望の日時：\n{希望日時}',links:['ご予約の内容を見る'],tokens:[...MAIL_BASE,'受付日時','希望日時'],need:()=>['受付番号','受付日時'],note:()=>['all','担当者が内容を確認し、折り返しご連絡いたします。\n予約日時が決まりましたら、お知らせのメールをお送りします。\n\n今しばらくお待ちください。']},
 {type:'booking-notice',when:()=>'お客様が予約フォームを送信した場合',to:'会社のメールアドレス',subject:'新しい予約が入りました（受付番号 {受付番号}）',body:'{お客様の名前} 様から、新しい予約が入りました。\n\n受付番号：{受付番号}\n受付日時：{受付日時}\nご希望の日時：\n{希望日時}',links:['予約一覧で確認する'],tokens:[...MAIL_BASE,'受付日時','希望日時'],need:()=>['受付番号'],note:()=>['all','予約一覧で日時を確定すると、お客様にメールが自動で届きます。']},
 // Jobber's assessment: a visit to look before the quote, with a booking confirmation to the client.
 {type:'survey-fixed',when:()=>'写真・動画だけでは見積もれず、予約一覧で下見を追加した場合（変えた場合も、新しい日時で届きます）',subject:'下見の日時のお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご依頼いただき、ありがとうございます。\n\nご依頼の内容を確かめるため、お見積もりの前に現地の下見に伺います。\n\n受付番号：{受付番号}\n下見の日時：{下見の日時}\n訪問先：{訪問先}',links:[],tokens:[...MAIL_BASE,'下見の日時','訪問先'],need:()=>['下見の日時'],note:()=>['all','下見の後に、お見積もりと予約日時のご案内をお送りします。\n\nご都合が悪い場合は、このメールにご返信ください。\n\n当日はよろしくお願いいたします。']},
 // Jobber's Assessment reminder: the same schedule form as the visit's, set apart (設定 › メールテンプレート › 予約日時の前のお知らせ).
 {type:'survey-remind',when:()=>remindWhen('survey-remind','下見の日時'),subject:'下見のお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n現地の下見の日が近づきましたので、お知らせいたします。\n\n受付番号：{受付番号}\n下見の日時：{下見の日時}\n訪問先：{訪問先}',links:[],tokens:[...MAIL_BASE,'下見の日時','訪問先'],need:()=>['下見の日時','訪問先'],note:()=>['all','ご都合が悪くなった場合は、お早めにこのメールにご返信ください。\n\n当日はよろしくお願いいたします。']},
 // Jobber's quote approval: 「はい」 (Approve) or 変更を頼む (Request changes). A quote made again after the customer's request
 // goes with the same mail, which then says so. With 承認の時のサイン on, the customer signs after 「はい」 (Require client signatures).
 {type:'quote-yes',only:'after',when:()=>'見積書で金額を直して、予約日時を確定した場合（見積書を添付して届きます。お客様の「変更を頼む」の後に、見積書を直して送り直した場合も届きます）',subject:'予約日時とお見積もり金額のご確認（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約いただき、ありがとうございます。\n\n予約日時とお見積もり金額をご確認ください。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\nお見積もり金額：{お見積もり金額}\nお返事の期日：{返事の期日}\n\nこちらの内容でよろしいですか？',links:['内容を確認する'],tokens:[...MAIL_BASE,'予約日時','お見積もり金額','返事の期日'],need:()=>['予約日時','お見積もり金額','返事の期日'],
  cases:[['はじめて送る時',{}],['変更のご依頼の後',{'変更のご依頼':'あり'}]],
  note:c=>{const sign=quoteSignOn()?'\n「はい」を押した後に、お名前の入力とサインをお願いします。':'',ask='よろしければ、期日までに上のボタンから「はい」を押してください。'+sign+'\n「はい」を押すと、予約確定のメールをお送りします。\n\n変更してほしいことがある場合は、「変更を頼む」からお知らせください。';
   return c.values?.['変更のご依頼']?['changed','ご依頼いただいた変更に合わせて、お見積もりを直しました。\n\n'+ask]:['all',ask];}},
 {type:'date-confirm',when:()=>'予約一覧で、事業所の都合で他の日時を提案した場合',subject:'予約日時のご確認（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n申し訳ございません。\n\nご希望の日時でのご予約が難しいため、次の日時をご提案いたします。\n\n受付番号：{受付番号}\n予約日時：{提案した日時}\nお返事の期日：{返事の期日}\n\nこちらの日時に変更させていただいてもよろしいですか？',links:['日時を確認する'],tokens:[...MAIL_BASE,'提案した日時','返事の期日'],need:()=>['提案した日時','返事の期日'],note:c=>[c.before?'before':'after','期日までに、上のボタンからお返事をお願いします。\n\nよろしければ「はい」を、ご都合が合わない場合は「都合が悪い」を押してください。\n'+(c.before?'「はい」を押すと、お支払いのご案内をお送りします。':'「はい」を押すと、予約確定のメールをお送りします。')+'\n\nお返事がない場合は、この日時にほかのご予約が入り、日時の変更をお願いすることがあります。']},
 {type:'date-ask',when:()=>'予約一覧で、お客様のご依頼で、希望にない日時を提案した場合',subject:'予約日時のご確認（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n日時の変更のご連絡をいただき、ありがとうございます。\n\n次の日時で承ります。\n\n受付番号：{受付番号}\n予約日時：{提案した日時}\nお返事の期日：{返事の期日}\n\nこちらの日時でよろしいですか？',links:['日時を確認する'],tokens:[...MAIL_BASE,'提案した日時','返事の期日'],need:()=>['提案した日時','返事の期日'],note:c=>[c.before?'before':'after','期日までに、上のボタンからお返事をお願いします。\n\nよろしければ「はい」を、ご都合が合わない場合は「都合が悪い」を押してください。\n'+(c.before?'「はい」を押すと、お支払いのご案内をお送りします。':'「はい」を押すと、予約確定のメールをお送りします。')+'\n\nお返事がない場合は、この日時にほかのご予約が入り、日時の変更をお願いすることがあります。']},
 {type:'payment-link',only:'upfront',when:()=>'予約一覧で予約日時を確定した後',also:()=>MAIL_AFTER_YES,subject:'お支払いのご案内（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約いただき、ありがとうございます。\n\n予約日時が決まりました。\n\nお支払いが済むと、ご予約が確定します。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\nお支払いの金額：{お支払いの金額}\nお支払いの期日：{お支払いの期日}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'予約日時','ご予約の金額','お支払いの金額','お支払い済みの金額','お支払いの期日','催促の日時'],need:()=>['お支払いの金額','お支払いの期日'],
  // Money already taken (a date put back and decided again, a quote raised) is taken off: the link asks only for the rest.
  cases:c=>{const due=c.deposit?depositOf(SAMPLE_TOTAL):SAMPLE_TOTAL,held=Math.round(due/3);return [['はじめてのお支払い',{}],['お支払い済みとの差額',{'お支払い済みの金額':money(held),'決済の金額':money(due-held)}]];},
  note:c=>{const held=c.values?.['お支払い済みの金額'],end='期日までに、上のボタンからお支払いください。\n\nお支払いを確認できない場合は、{催促の日時}ごろにもう一度ご案内をお送りします。';
   return c.deposit?(held?['deposit-held','お支払いの金額は、ご予約の金額 {ご予約の金額} の一部です。\nすでにお支払いいただいた {お支払い済みの金額} を差し引いています。\n残りは、作業の後にお支払いください。\n\n'+end]:['deposit','お支払いの金額は、ご予約の金額 {ご予約の金額} の一部です。\n残りは、作業の後にお支払いください。\n\n'+end])
    :held?['all-held','お支払いの金額は、ご予約の金額 {ご予約の金額} から、すでにお支払いいただいた {お支払い済みの金額} を差し引いた金額です。\n\n'+end]:['all',end];}},
 {type:'booking-fixed',when:c=>c.deposit?'一部入金の決済が完了した場合':c.before?'決済が完了した場合':'予約一覧で予約日時を確定した後',also:c=>c.before?'':MAIL_AFTER_YES+(vendorSetting('quote')==='on'?'（見積書で金額を直した場合も、「はい」の後）':''),subject:'ご予約が確定しました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約いただき、ありがとうございます。\n\nご予約が確定しました。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\n訪問先：{訪問先}',links:['ご予約の内容を見る'],tokens:[...MAIL_BASE,'予約日時','訪問先'],need:()=>['予約日時'],note:()=>['all','日時などに変更がある場合は、メールでお知らせします。\n\n当日はよろしくお願いいたします。']},
 {type:'date-change',when:()=>'予約日時を確定した後に、事業所の都合で、お客様の他の希望日時へ変更した場合',subject:'ご予約の日時を変更しました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n申し訳ございません。\n\n事業所の都合により、ご予約の日時を、次のとおり変更いたしました。\n\n受付番号：{受付番号}\n変更前の日時：{変更前の日時}\n変更後の日時：{予約日時}',links:['ご予約の内容を見る'],tokens:[...MAIL_BASE,'予約日時','変更前の日時'],need:()=>['予約日時','変更前の日時'],note:()=>['all','ご都合が合わない場合は、このメールにご返信ください。\n\nご迷惑をおかけしますが、よろしくお願いいたします。']},
 {type:'date-moved',when:()=>'予約日時を確定した後に、お客様のご依頼で、お客様の他の希望日時へ変更した場合',subject:'ご予約の日時を変更しました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n日時の変更のご連絡をいただき、ありがとうございます。\n\nご予約の日時を、次のとおり変更いたしました。\n\n受付番号：{受付番号}\n変更前の日時：{変更前の日時}\n変更後の日時：{予約日時}',links:['ご予約の内容を見る'],tokens:[...MAIL_BASE,'予約日時','変更前の日時'],need:()=>['予約日時','変更前の日時'],note:()=>['all','ご都合が合わない場合は、このメールにご返信ください。\n\n当日はよろしくお願いいたします。']},
 {type:'date-add',when:()=>'予約一覧で、同じ予約に予約日時を追加した場合（作業が1日で終わらない場合）',subject:'予約日時の追加のご確認（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n作業が1日で終わらない見込みです。\n\n同じご予約の続きとして、次の日時を追加させていただけますか？\n\n受付番号：{受付番号}\n追加の予約日時：{追加の予約日時}\n追加の料金：{追加の料金}\nお支払い：{追加の料金の支払い方}',links:['日時を確認する'],tokens:[...MAIL_BASE,'追加の予約日時','追加の料金','追加の料金の支払い方'],need:()=>['追加の予約日時'],note:()=>['all','よろしければ、上のボタンから「はい」を押してください。\n「はい」を押すと、追加の日時が決まります。\n\nご都合が合わない場合は、このメールにご返信ください。']},
 // 日時を取り消す (Housecall Pro: Unschedule; telling the customer is chosen each time).
 {type:'date-unset',when:()=>'予約一覧で、決まった予約日時を取り消した場合（お客様に知らせる場合だけ届きます）',subject:'ご予約の日時を取り消しました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約の日時を、いったん取り消させていただきました。\n\n受付番号：{受付番号}\n取り消した日時：{変更前の日時}',links:['ご予約の内容を見る'],tokens:[...MAIL_BASE,'変更前の日時'],need:()=>['変更前の日時'],cases:[['お支払いがない時',{}],['お支払いがある時',{'お預かり':'あり'}]],
  note:c=>c.values?.['お預かり']?['paid','改めて、日時のご連絡をいたします。\nお支払いいただいた金額は、そのままお預かりしています。\n\nご不明な点は、このメールにご返信ください。']:['all','改めて、日時のご連絡をいたします。\n\nご不明な点は、このメールにご返信ください。']},
 // Jobber: Assessment and Visit Reminders, sent a set time before the visit (state.reminders), in the hours mails go out; a date
 // changed later is reminded at its new time, and the reminder of the old date is not sent.
 {type:'visit-remind',when:()=>remindWhen('visit-remind','予約日時'),subject:'ご予約のお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約の日が近づきましたので、お知らせいたします。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\n訪問先：{訪問先}',links:['予約日時を確認する'],tokens:[...MAIL_BASE,'予約日時','訪問先'],need:()=>['予約日時','訪問先'],note:()=>['all','この日時でよろしければ、上のボタンから「確認しました」を押してください。\n\nご都合が悪くなった場合は、お早めにこのメールにご返信ください。\n\n当日はよろしくお願いいたします。']},
 // Jobber's follow-ups on a quote not answered (Automations): once, before the reply's deadline, as the payment's follow-up.
 {type:'yes-remind',when:()=>'お客様の「はい」を待っている間に、お返事がない場合（期日までに2回まで）',subject:'お返事をお待ちしています（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nお送りした「{確認の内容}」について、お返事をお待ちしています。\n\n受付番号：{受付番号}\n予約日時：{提案した日時}\nお返事の期日：{返事の期日}',links:['内容を確認する'],tokens:[...MAIL_BASE,'確認の内容','提案した日時','返事の期日'],need:()=>['確認の内容','返事の期日'],note:()=>['all','期日までに、上のボタンからお返事をお願いします。\n\nお返事がない場合は、この日時にほかのご予約が入り、日時の変更をお願いすることがあります。']},
 {type:'payment-remind',only:'upfront',when:()=>'期日までに決済がない場合',subject:'お支払いの期日を過ぎています（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nお支払いの期日を過ぎましたが、お支払いを確認できていません。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\nお支払いの金額：{お支払いの金額}',links:['お支払いへ進む','予約をキャンセルする'],tokens:c=>[...MAIL_BASE,'予約日時','ご予約の金額','お支払いの金額',...(c.unpaid==='cancel'?['キャンセルの日時']:[])],need:c=>['お支払いの金額',...(c.unpaid==='cancel'?['キャンセルの日時']:[])],note:c=>[c.unpaid,'上の「お支払いへ進む」から、お支払いをお願いいたします。\n\n'+(c.unpaid==='cancel'?'{キャンセルの日時}までにお支払いを確認できない場合は、ご予約が自動でキャンセルされます。\nその際は、お知らせのメールをお送りします。':CHASE_NONE)+'\n\n行き違いでお支払いいただいている場合は、ご容赦ください。']},
 {type:'auto-cancel',only:'upfront',when:c=>c.unpaid==='cancel'?'催促の後も決済がない場合':'今の設定では送信されません',subject:'ご予約をキャンセルいたしました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nお支払いを確認できなかったため、ご予約をキャンセルいたしました。\n\n受付番号：{受付番号}\n予約日時：{予約日時}',links:[],tokens:[...MAIL_BASE,'予約日時'],need:()=>['予約日時'],note:()=>['all','こちらのメールをもちまして、以後弊社からの自動メールはお送りいたしません。\n改めてご予約される際は、お手数ではございますが、予約フォームよりご予約くださいませ。\n\nよろしくお願い申し上げます。']},
 // The business cancels a booking (Housecall Pro: Notify customer, ticked at first). A fee the money held does not cover is billed with its own invoice mail.
 {type:'booking-cancel',when:()=>'予約一覧で、事業所が予約を取り消した場合（お客様に知らせる場合だけ届きます。キャンセル料を、お支払いいただいた金額から差し引く場合は、キャンセル料の領収書を添付して届きます）',subject:'ご予約をキャンセルいたしました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約を、次のとおりキャンセルいたしました。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\nキャンセル料：{キャンセル料}',links:[],tokens:[...MAIL_BASE,'予約日時','キャンセル料'],need:()=>['受付番号'],
  cases:[['キャンセル料なし',{}],['お預かりから差し引き、残りを返金',{'キャンセル料':'$50.00','キャンセル料の扱い':'paid'}],['お預かりから全額を差し引く',{'キャンセル料':'$50.00','キャンセル料の扱い':'kept'}],['キャンセル料を請求',{'キャンセル料':'$50.00','キャンセル料の扱い':'invoice'}],['お預かりを返金',{'キャンセル料の扱い':'refund'}]],
  // Kept from the money received: the fee's receipt goes with this mail (its attachment).
  note:c=>({invoice:['invoice','キャンセル料の請求書（PDF）とお支払いのご案内を、別のメールでお送りします。\n\nまたのご利用をお待ちしております。'],paid:['paid','キャンセル料は、お支払いいただいた金額から差し引きました。\n残りの金額のご返金については、改めてご連絡いたします。\n\nまたのご利用をお待ちしております。'],kept:['kept','キャンセル料は、お支払いいただいた金額から差し引きました。\n\nまたのご利用をお待ちしております。'],refund:['refund','お支払いいただいた金額のご返金については、改めてご連絡いたします。\n\nまたのご利用をお待ちしております。']})[c.values?.['キャンセル料の扱い']]||['all','またのご利用をお待ちしております。']},
 {type:'invoice-mail',when:()=>'作業完了の後、その場で受け取らなかった場合',subject:'請求書をお送りします（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nこのたびはご利用いただき、誠にありがとうございました。\n\n請求書（PDF）を添付しました。\nご確認ください。\n\n受付番号：{受付番号}\nお支払いの金額：{お支払いの金額}\nお支払いの期日：{お支払いの期日}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'予約日時','ご予約の金額','お支払いの金額','お支払いの期日'],need:()=>['お支払いの金額'],note:()=>['all','期日までに、上のボタンからお支払いください。\n\nお支払いを確認しましたら、領収書をお送りします。']},
 // Jobber charges the card on file after each visit, once; when it fails, the invoice stays unpaid and the client pays another way.
 {type:'auto-fail',rec:true,only:['after','deposit'],when:()=>'自動の引き落としを選んだ1回ごとのお客様の、作業完了の後の引き落としに失敗した場合（請求書を添付して届きます）',subject:'自動の引き落としができませんでした（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nこのたびはご利用いただき、誠にありがとうございました。\n\nご登録のカードから、作業の代金を引き落とせませんでした。\n\n請求書（PDF）を添付しました。\nご確認ください。\n\n受付番号：{受付番号}\nお支払いの金額：{お支払いの金額}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'予約日時','ご予約の金額','お支払いの金額'],need:()=>['お支払いの金額'],note:()=>['all','上のボタンから、お支払いとカードの変更をお願いいたします。\n\nお支払いを確認しましたら、領収書をお送りします。']},
 // Jobber's overdue-invoice follow-ups: sent a set number of days after the due date (two at most), with the link to pay.
 {type:'invoice-remind',when:()=>'請求書の支払いの期日を過ぎた場合（設定した日に、2回まで）',subject:'お支払いの期日を過ぎています（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n先日お送りした請求書のお支払いを、期日を過ぎても確認できていません。\n\n受付番号：{受付番号}\nお支払いの金額：{お支払いの金額}\nお支払いの期日：{お支払いの期日}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'予約日時','お支払いの金額','お支払いの期日'],need:()=>['お支払いの金額','お支払いの期日'],note:()=>['all','上のボタンから、お支払いをお願いいたします。\n\n行き違いでお支払いいただいている場合は、ご容赦ください。']},
 // Before the work too (Jobber's payment and deposit receipts go when the client pays online or in person): each payment of a
 // deposit or a prepayment brings its 領収書（前払い）, and the closing speaks of the visit to come, not of the next time.
 {type:'receipt-mail',when:c=>'お支払いを受け取った場合（'+(c.before?'作業の前でも後でも、':'')+'受け取るたびに届きます）',subject:'領収書をお送りします（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nお支払いいただき、誠にありがとうございました。\n\n領収書（PDF）を添付しました。\nご確認ください。\n\n受付番号：{受付番号}\nお支払いいただいた金額：{お支払いいただいた金額}',links:[],tokens:[...MAIL_BASE,'予約日時','お支払いいただいた金額','返金の金額','残りの金額'],need:()=>['お支払いいただいた金額'],
  cases:c=>[...(c.before?[c.deposit?['作業の前のお支払い（一部入金）',{'作業の前':'あり','金額':'$99.00','残りの金額':'$231.00'}]:['作業の前のお支払い（前払い）',{'作業の前':'あり'}]]:[]),['全額のお支払い',{}],['一部のお支払い',{'金額':'$220.00','残りの金額':'$110.00'}],['差額の返金あり',{'返金の金額':'$30.00'}]],
  note:c=>{const ahead='作業の後に、作業の内容とお支払いの全部を載せた領収書をお送りします。\n\n当日は、どうぞよろしくお願いいたします。';
   return c.values?.['作業の前']?(c.values?.['残りの金額']?['before-rest','予約日時：{予約日時}\n残りの金額：{残りの金額}\n残りは、作業の後にお支払いください。\n\n'+ahead]:['before','予約日時：{予約日時}\n'+ahead])
    :c.values?.['返金の金額']?['refund','ご返金の金額：{返金の金額}\n金額が変わったため、差額を、お支払いの時と同じ方法でご返金いたしました。\n\nまたのご利用をお待ちしております。']:c.values?.['残りの金額']?['rest','残りの金額：{残りの金額}\n残りは、後ほどお支払いください。\n\nよろしくお願いいたします。']:['all','このたびはご利用いただき、誠にありがとうございました。\nまたのご利用をお待ちしております。'];}},
 // Every refund recorded (Jobber mails a refund receipt). One that lowers a tax invoice or a receipt carries a paper: a business
 // registered for GST sends an adjustment note (ATO: GST Regulations 2019 (F2022L01272) s.29-75); the others send the receipt
 // made again with the refund on it. One that lowers no paper (before the work, over a fee, over the final amount) has none.
 {type:'refund-mail',when:()=>'予約一覧で、返金を記録した場合（'+(gstIncluded()?'調整書か、':'')+'返金を載せた領収書を添付して届きます。作業の前の返金などは、添付なしで届きます）',subject:'ご返金のお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n次のとおり、ご返金の手続きをいたしました。\n\n受付番号：{受付番号}\nご返金の金額：{返金の金額}\nご返金の理由：{返金の理由}',links:[],tokens:[...MAIL_BASE,'返金の金額','返金の理由'],need:()=>['返金の金額','返金の理由'],// The paper it carries follows the paper the refund reduces (a tax invoice: the adjustment note), not today's GST setting.
  cases:[['調整書を添付',{'添付の書類':'調整書'}],['領収書を添付',{'添付の書類':'領収書'}],['書類なし',{'添付の書類':'なし'}]],
  note:c=>({調整書:['adjust','調整書（PDF）を添付しました。\nご返金に合わせて、前にお送りした書類の金額を直したものです。\n\nご返金は、お支払いの時と同じ方法で行います。\n\nご不明な点は、このメールにご返信ください。'],領収書:['receipt','ご返金を載せた領収書（PDF）を添付しました。\n\nご返金は、お支払いの時と同じ方法で行います。\n\nご不明な点は、このメールにご返信ください。'],なし:['none','ご返金は、お支払いの時と同じ方法で行います。\n\nご不明な点は、このメールにご返信ください。']})[c.values?.['添付の書類']||(gstIncluded()?'調整書':'領収書')]},
 // A card refund the payment company reports done (本番: its webhook to the server; 2026-12-12 本人). Card refunds only: cash and
 // transfers are given back by hand. Jobber: a refund reaches the card in 5 to 10 business days.
 {type:'refund-done',when:()=>'決済リンク・自動の引き落としで受け取ったお金の返金が、決済会社で完了した場合（決済会社からの完了の知らせを受けて、すぐ届きます。現金・振込などの返金では届きません）',subject:'ご返金の手続きが完了しました（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\n決済会社での {返金の金額} のご返金の手続きが完了しました。\n\n受付番号：{受付番号}\n\nお手元のカードの明細に反映されるまで、5〜10営業日ほどかかる場合があります。\n\nまたの機会がございましたら、ぜひご利用くださいませ。',links:[],tokens:[...MAIL_BASE,'返金の金額'],need:()=>['返金の金額'],
  note:()=>['all','ご不明な点は、このメールにご返信ください。']},
 // 予約を再開 after a paid cancellation fee (PMと決定 2026-12-11): the fee is taken back and the money goes to the booking. As a
 // refund after a tax invoice, the paper goes at once (GST Act s.29-75(2): within 28 days, asked or not): an adjustment note
 // when the fee's paper was made by a business registered for GST, else the receipt made again with the fee taken off.
 {type:'fee-undo',when:()=>'予約を再開して、お支払い済みのキャンセル料をなしに変更した場合（'+(gstIncluded()?'調整書か':'')+'領収書を添付して、すぐ届きます）',subject:'キャンセル料をなしに変更したお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nご予約を再開しましたので、キャンセル料をなしに変更いたしました。\n\nお支払いいただいた金額は、ご予約の代金に充てました。\n\n受付番号：{受付番号}\nいただかないことになったキャンセル料：{キャンセル料}\nご予約の代金に充てた金額：{代金に充てた金額}',links:[],tokens:[...MAIL_BASE,'キャンセル料','代金に充てた金額'],need:()=>['キャンセル料','代金に充てた金額'],
  cases:[['調整書を添付',{'添付の書類':'調整書'}],['領収書を添付',{'添付の書類':'領収書'}]],
  note:c=>(c.values?.['添付の書類']||(gstIncluded()?'調整書':'領収書'))==='調整書'?['adjust','調整書（PDF）を添付しました。\nキャンセル料をなしに変更した書類です。\n\n予約日時は、改めてご連絡いたします。']:['receipt','キャンセル料をなしに変更した領収書（PDF）を添付しました。\n\n予約日時は、改めてご連絡いたします。']},
 // 定期 (2026-12-10 本人と合意): the next visit is told with its amount (本人「次回はこれだけかかります、みたいのは必ず来る」).
 {type:'next-visit',rec:true,when:()=>'定期のお客様の前の予約日時が過ぎて、次の予約が自動で作られた場合',subject:'次回のご予約のお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n定期のご予約の、次回の日時をお知らせします。\n\n受付番号：{受付番号}\n予約日時：{予約日時}\nご予約の金額：{ご予約の金額}\nお支払い：{支払い方}',links:['ご予約の内容を見る','定期をやめる'],tokens:[...MAIL_BASE,'予約日時','ご予約の金額','支払い方'],need:()=>['予約日時','ご予約の金額'],note:()=>['all','日時の変更・お休み・定期の終了は、上のボタンからお手続きください。\n\n引き続き、よろしくお願いいたします。']},
 {type:'plan-change',rec:true,when:()=>'予約一覧で、定期の1回の金額や請求の単位を変えた場合',subject:'定期のご予約の内容のご確認',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n定期のご予約の内容を、次のとおり変更させていただけますか？\n\n1回の金額：{変更前の金額} → {変更後の金額}\nお支払い：{変更後の支払い方}\n変更の時期：{変更の時期}\nお返事の期日：{返事の期日}',links:['内容を確認する','定期をやめる'],tokens:[...MAIL_BASE,'変更前の金額','変更後の金額','変更後の支払い方','変更の時期','返事の期日'],need:()=>['変更後の金額','返事の期日'],note:()=>['all','よろしければ、期日までに上のボタンから「はい」を押してください。\n\nお返事がない場合は、今の内容のまま続きます。']},
 // 頻度・日時を変更 (Jobber: the client is told of a changed schedule; no approval is asked).
 {type:'plan-schedule',rec:true,when:()=>'予約一覧で、定期の頻度・曜日・時刻・終わりの日を変えた場合',subject:'定期のご予約の予定の変更のお知らせ',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n定期のご予約の予定を、次のとおり変更いたしました。\n\n変更前の予定：{変更前の予定}\n変更後の予定：{変更後の予定}\n変更後の最初の予約日時：{変更後の最初の予約日時}\n日時を変更したご予約：{日時を変更した予約}\n定期の終わり：{定期の終わり}',links:['ご予約の内容を見る','定期をやめる'],tokens:[...MAIL_BASE,'変更前の予定','変更後の予定','変更後の最初の予約日時','日時を変更した予約','定期の終わり'],need:()=>['変更後の予定','変更後の最初の予約日時'],note:()=>['all','日時の変更・お休み・定期の終了は、上のボタンからお手続きください。\n\n引き続き、よろしくお願いいたします。']},
 // 定期を再開 (Jobber「仕事を再開」): told as when it ended.
 {type:'plan-reopen',rec:true,when:()=>'予約一覧で、終えた定期を再開した場合',subject:'定期のご予約の再開のお知らせ',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n定期のご予約を、再開いたしました。\n\n再開後の予定：{再開後の予定}\n再開後の最初の予約日時：{再開後の最初の予約日時}',links:['ご予約の内容を見る','定期をやめる'],tokens:[...MAIL_BASE,'再開後の予定','再開後の最初の予約日時'],need:()=>['再開後の予定','再開後の最初の予約日時'],note:()=>['all','日時の変更・お休み・定期の終了は、上のボタンからお手続きください。\n\n引き続き、よろしくお願いいたします。']},
 // この回をスキップ (Jobber: one visit deleted, and the client may be told).
 {type:'visit-skip',rec:true,when:()=>'予約一覧で、定期の1回をスキップした場合',subject:'定期のご予約のお休みのお知らせ（受付番号 {受付番号}）',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n次のご予約を、お休みにいたしました。\n\n受付番号：{受付番号}\nお休みの予約日時：{予約日時}\n次回の予約日時：{次回の予約日時}',links:['ご予約の内容を見る','定期をやめる'],tokens:[...MAIL_BASE,'予約日時','次回の予約日時'],need:()=>['予約日時','次回の予約日時'],note:()=>['all','日時の変更・お休み・定期の終了は、上のボタンからお手続きください。\n\n引き続き、よろしくお願いいたします。']},
 // 定期を終える (Jobber「仕事を閉じる」, which also mails the client when the job is closed): the visits the customer was told of and that are taken off.
 {type:'plan-end',rec:true,when:()=>'予約一覧で、定期を終えた場合',subject:'定期のご予約の終了のお知らせ',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n定期のご予約を、終了いたしました。\n\n最後の予約日時：{最後の予約日時}\n取り消したご予約：{取り消した予約}',links:[],tokens:[...MAIL_BASE,'最後の予約日時','取り消した予約'],need:()=>['最後の予約日時','取り消した予約'],note:()=>['all','これまでのご利用、誠にありがとうございました。\n\nまたのご利用をお待ちしております。']},
 {type:'month-pay',rec:true,only:'before',when:()=>'1か月ごとのお客様に、毎月の支払い日に（自動の引き落としを選んでいないお客様）',subject:'{請求の月}分のお支払いのご案内',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n{請求の月}分の定期のご利用料金のご案内です。\n\nご予約の回数：{予約の回数}\nお支払いの金額：{お支払いの金額}\nお支払いの期日：{お支払いの期日}',links:['お支払いへ進む','定期をやめる'],tokens:[...MAIL_BASE,'請求の月','予約の回数','お支払いの金額','お支払いの期日'],need:()=>['請求の月','お支払いの金額','お支払いの期日'],note:()=>['all','期日までに、上の「お支払いへ進む」からお支払いください。\n\n{請求の月}のご予約は、お支払いを確認できてから確定します。']},
 {type:'month-bill',rec:true,only:['after','deposit'],when:()=>'1か月ごとのお客様に、毎月のまとめて請求する日に',subject:'{請求の月}分の請求書をお送りします',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n前回のご請求の後に作業が終わった分を、まとめてご請求いたします。\n\n請求書（PDF）を添付しました。\nご確認ください。\n\nご予約の回数：{予約の回数}\nお支払いの金額：{お支払いの金額}',links:['お支払いへ進む','定期をやめる'],tokens:[...MAIL_BASE,'請求の月','予約の回数','お支払いの金額'],need:()=>['請求の月','お支払いの金額'],note:()=>['all','上の「お支払いへ進む」から、お支払いをお願いいたします。\n\n引き続き、よろしくお願いいたします。']},
 // Jobber's overdue-invoice follow-ups: sent a set number of days after the due date (two at most), with the link to pay.
 {type:'month-remind',rec:true,when:()=>'1か月ごとのお客様の、その月の分の支払いの期日を過ぎた場合（設定した日に、2回まで）',subject:'{請求の月}分のお支払いが確認できていません',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n{請求の月}分のお支払いを、期日を過ぎても確認できていません。\n\nお支払いの金額：{お支払いの金額}\nお支払いの期日：{お支払いの期日}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'請求の月','お支払いの金額','お支払いの期日'],need:()=>['請求の月','お支払いの金額','お支払いの期日'],note:()=>['all','上のボタンから、お支払いをお願いいたします。\n\n行き違いでお支払いいただいている場合は、ご容赦ください。']},
 // Jobber tries an automatic payment once; when it fails, the client is asked to pay another way.
 {type:'month-fail',rec:true,when:()=>'自動の引き落としを選んだ1か月ごとのお客様の、毎月の引き落としに失敗した場合',subject:'{請求の月}分の自動の引き落としができませんでした',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\nご登録のカードから、{請求の月}分の定期のご利用料金を引き落とせませんでした。\n\nご予約の回数：{予約の回数}\nお支払いの金額：{お支払いの金額}',links:['お支払いへ進む'],tokens:[...MAIL_BASE,'請求の月','予約の回数','お支払いの金額'],need:()=>['請求の月','お支払いの金額'],note:()=>payTiming()==='before'?['all','上のボタンから、お支払いとカードの変更をお願いいたします。\n\n{請求の月}のご予約は、お支払いを確認できてから確定します。']:['after','1か月分の請求書（PDF）を添付しました。\n\n上のボタンから、お支払いとカードの変更をお願いいたします。']},
 // Jobber mails a receipt after each payment, an automatic one too; ours, like the receipt of one visit, goes once the month is paid.
 {type:'month-receipt',rec:true,when:()=>'1か月ごとのお客様の、その月の分のお支払いが済んだ場合（決済リンク・自動の引き落とし・受け取りの記録）',subject:'{請求の月}分の領収書をお送りします',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n{請求の月}分のお支払いを確認いたしました。\n\n領収書（PDF）を添付しました。\nご確認ください。\n\nご予約の回数：{予約の回数}\nお支払いいただいた金額：{お支払いいただいた金額}',links:[],tokens:[...MAIL_BASE,'請求の月','予約の回数','お支払いいただいた金額','残りの金額'],need:()=>['請求の月','お支払いいただいた金額'],cases:()=>[['全額のお支払い',{}],['一部のお支払い',{'金額':'$220.00','残りの金額':'$1,100.00'}]],note:c=>c.values?.['残りの金額']?['rest','残りの金額：{残りの金額}\n残りは、後ほどお支払いください。\n\n引き続き、よろしくお願いいたします。']:['all','引き続き、よろしくお願いいたします。']},
 // Jobber's Statements notification (Settings › Emails and Text Messages › General): the words sent with a statement made on
 // 顧客名簿. Sent by hand only, by mail only; no link to pay (the customer pays each invoice).
 {type:'statement-mail',when:()=>'顧客名簿で、取引明細書を送った場合（取引明細書を添付して届きます。自動では送りません）',subject:'取引明細書（{期間}）｜{会社名}',body:'{お客様の名前} 様\n\nいつもご利用いただき、ありがとうございます。\n\n取引明細書（PDF）を添付しました。\nご確認ください。\n\n期間：{期間}\nお支払いの残り：{残りの金額}',links:[],tokens:['お客様の名前','会社名','電話番号','期間','残りの金額'],need:()=>['期間'],note:()=>['all','この明細書からは、お支払いできません。\nお支払いは、それぞれの請求書のメールの「お支払いへ進む」からお願いします。\n\nご不明な点は、このメールにご返信ください。']}];
// What each mail calls a value (a mail's item is named by what the customer reads on that line). The left name is the one the
// values come under from 予約一覧 and the samples, and the one a text the vendor saved earlier may still hold.
const ITEM_NAMES={
 'quote-yes':{'金額':'お見積もり金額'},
 'payment-link':{'金額':'ご予約の金額','決済の金額':'お支払いの金額','決済の期日':'お支払いの期日'},
 'payment-remind':{'金額':'ご予約の金額','決済の金額':'お支払いの金額'},
 'invoice-mail':{'金額':'ご予約の金額','請求金額':'お支払いの金額','請求書の期日':'お支払いの期日'},
 'auto-fail':{'金額':'ご予約の金額','請求金額':'お支払いの金額'},
 'invoice-remind':{'請求書の金額':'お支払いの金額','請求書の期日':'お支払いの期日'},
 'receipt-mail':{'金額':'お支払いいただいた金額'},
 'fee-undo':{'回した金額':'代金に充てた金額'},
 'date-add':{'追加の料金のお支払い':'追加の料金の支払い方'},
 'next-visit':{'金額':'ご予約の金額','お支払い':'支払い方'},
 'plan-change':{'変更後のお支払い':'変更後の支払い方'},
 'month-pay':{'決済の金額':'お支払いの金額','支払いの期日':'お支払いの期日'},
 'month-bill':{'請求金額':'お支払いの金額'},
 'month-remind':{'支払いの金額':'お支払いの金額','支払いの期日':'お支払いの期日'},
 'month-fail':{'決済の金額':'お支払いの金額'},
 'month-receipt':{'金額':'お支払いいただいた金額'}};
// The values with this mail's names added; a value already given under the new name is kept.
const namedValues=(type,values)=>{const out={...values},add=(from,to)=>{if(!(to in out)&&from in values)out[to]=values[from];};
 for(const [from,to] of Object.entries(ITEM_NAMES[type]||{}))add(from,to);add('金額','お見積もり金額');return out;};
const renameItems=(type,text)=>typeof text==='string'?text.replace(/\{([^}]+)\}/g,(m,t)=>ITEM_NAMES[type]?.[t]?'{'+ITEM_NAMES[type][t]+'}':m):text;
const autoMails=()=>AUTO_MAILS.filter(m=>offered(m.type));
const REPLY_TOKENS=['お客様の名前','受付番号','予約日時','到着予定時刻','会社名','電話番号',STAFF_TOKEN];
// The deposit (一部入金) of one booking: a share of the amount or a set amount, never more than the amount.
const SAMPLE_TOTAL=330;
// Money as AUD; a minus goes in front with the minus sign (−$5.00). Every screen and paper uses this one.
export const money=n=>{const v=round2(n);return (v<0?'−':'')+'$'+Math.abs(v).toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});};
const depositOf=(total,r=state.payments.rules)=>Math.min(total,r.deposit==='fixed'?Number(r.depositFixed)||0:round2(total*(Number(r.depositPercent)||0)/100));
export const depositFor=total=>depositOf(total);
const MAIL_SAMPLE={'期間':'2026年12月1日〜2026年12月31日','残りの金額':'','下見の日時':'12月10日（木）10:00','お客様の名前':'Emma Wilson','受付番号':'R-0000001024','受付日時':'12月7日（月）9:30','希望日時':'第1希望：12月14日（月）10:00\n第2希望：12月15日（火）13:00\n第3希望：12月16日（水）9:00','予約日時':'12月14日（月）10:00','変更前の日時':'12月13日（日）9:00','追加の予約日時':'12月16日（水）9:00','追加の料金':'$110.00','追加の料金の支払い方':'作業の後に、まとめてお支払いください','提案した日時':'12月17日（木）10:00','金額':'$330.00','到着予定時刻':'10:30','支払い方':'作業の後に、その場でお支払いください','変更前の金額':'$180.00','変更後の金額':'$200.00','変更後の支払い方':'1回ごとに、作業の後にお支払い','変更の時期':'お返事の後の、次のご予約から','請求の月':'12月','予約の回数':'4回','再開後の予定':'毎週（月曜 10:00）','再開後の最初の予約日時':'1月4日（月）10:00','最後の予約日時':'12月14日（月）10:00','取り消した予約':'ありません','キャンセル料':'なし','代金に充てた金額':'$100.00','変更前の予定':'2週間ごと（月曜 10:00）','変更後の予定':'毎週（水曜 10:00）','変更後の最初の予約日時':'12月16日（水）10:00','日時を変更した予約':'12月21日（月）10:00 → 12月16日（水）10:00（受付番号 R-0000001024）','次回の予約日時':'12月28日（月）10:00','お客様のメールアドレス':'emma.wilson@example.com','訪問先':'25 Bourke Street, Surry Hills, NSW 2010','定期の終わり':'なし（続けます）','返金の金額':'','返金の理由':'作業の一部を行わなかったため'};
const ISSUER_FIELDS=[['name','名前（会社名・屋号）'],['abn','ABN'],['address','住所'],['phone','電話番号'],['email','メールアドレス'],['url','ウェブサイトURL']];
// 取引明細書 (Jobber's Client statements): a customer's bills and payments over a period, made on 顧客名簿. Not a tax invoice.
// 領収書（前払い）: the receipt of one payment before the work (Jobber: a receipt after each quote deposit or payment). It is
// not a tax invoice (the GST is attributed when the work is done: GST Act s99, GSTR 2006/2), so no Tax invoice and no GST line.
const DOCUMENTS=[['quote','見積書','Q-0001'],['invoice','請求書','INV-0001'],['receipt','領収書','RC-0001'],['payrc','領収書（前払い）','PR-0001'],['adjust','調整書','AN-0001'],['statement','取引明細書','C-0001']];
// 調整書 is only for a business that has applied for GST (ATO: an adjustment note after a tax invoice is reduced).
const usedDocuments=()=>DOCUMENTS.filter(([k])=>k==='adjust'?gstIncluded():k==='payrc'?vendorSetting('timing')!=='after':true);
const REFLECTIONS=[
 {key:'mail',label:'メール署名',where:()=>mailTypes().length+'種類のメールの本文の最後',uses:['会社名','電話番号','メールアドレス','住所','ウェブサイトURL'],note:'署名ごとに使う項目を選べます',action:'signatures'},
 ...DOCUMENTS.map(([key,label])=>({key,label:label+'の発行者情報',where:()=>label+'（PDF）の右上',uses:['会社名','ABN','GSTの申請','住所','電話番号','メールアドレス','ウェブサイトURL','通貨','タイムゾーン'],note:'タイムゾーンは発行日の基準',action:'document'})),
 {key:'calendar',label:'予約フォームのカレンダー',where:()=>'お客様が日時を選ぶ画面',uses:['営業時間','同じ時間帯に受ける予約','作業完了から次の予約まで','予約フォームの時刻の間隔','予約を受ける最短の日','サービスの作業時間','定休日','臨時休業','タイムゾーン'],action:'calendar'}];
const LINK_NOTE='ここに表示される会社名・住所・電話番号などは、会社情報の内容を使っています。会社情報を変更して保存すると、ここの内容も自動で変わります。緑の下線の部分が、会社情報から自動で入っている部分です。';

const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const slash=s=>s?s.replaceAll('-','/'):'';
// Dates follow the company's time zone (会社情報), not the viewer's computer: a paper's issue date, and the days the
// reports count by. companyDay(t, tz) gives 'YYYY-MM-DD' (t empty: now); tz defaults to the company's now (a paper passes
// its issuer's). companyNoon(day, tz) gives 12:00 of that day on the company's clock, for a day chosen on a date field
// (the same day whatever the viewer's computer, and the reports count it on that day).
const DAY_FORMATS=new Map();
export const companyDay=(t,tz=state.company.timezone)=>{const z=tz||'Australia/Sydney';
 if(!DAY_FORMATS.has(z))DAY_FORMATS.set(z,new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}));
 return DAY_FORMATS.get(z).format(new Date(t==null||t===''?Date.now():t));};
const WALL_FORMATS=new Map();
// The company's clock at t, as if it were UTC (to find how far the zone is from UTC then, summer time included).
const wallOf=(t,z)=>{if(!WALL_FORMATS.has(z))WALL_FORMATS.set(z,new Intl.DateTimeFormat('en-US',{timeZone:z,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}));
 const p=Object.fromEntries(WALL_FORMATS.get(z).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return Date.UTC(+p.year,p.month-1,+p.day,+p.hour%24,+p.minute,+p.second);};
export const companyNoon=(day,tz=state.company.timezone)=>{const z=tz||'Australia/Sydney',want=Date.parse(day+'T12:00:00Z');let t=want;for(let i=0;i<2;i++)t-=wallOf(t,z)-want;return t;};
const todayIn=tz=>companyDay(Date.now(),tz);
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
const dayNames=days=>[...days].sort((a,b)=>a-b).map(d=>WEEK[d]+'曜日').join('・');
export function ruleText(r){
 if(r.mode==='weekly')return '毎週 '+dayNames(r.days);
 if(r.mode==='biweekly')return '隔週 '+dayNames(r.days)+'（'+dayText(r.base)+'の週から2週間ごと）';
 return '毎月 '+[...r.weeks].sort((a,b)=>a-b).map(w=>'第'+w).join('・')+' '+dayNames(r.days);
}
// The company's day off on that date ('' when open), for 予約スケジュール.
// 定休日 is a day by its own name; 臨時休業 takes の日 after it.
// 営業時間 of 会社情報, for the schedule, the times proposed and the reports' sending.
export const businessHours=()=>state.hours;
export const intake=()=>state.intake;
export const shutDay=why=>why.endsWith('日')?why:why+'の日';
export const closedOn=date=>closedReason(date,state.regular,state.closures);
setClosedRule(closedOn,()=>state,closedReason);
const closureText=c=>c.from===c.to?dayText(c.from):dayText(c.from)+' ～ '+dayText(c.to);
export function closedReason(date,regular,closures){
 const key=ymd(date);
 if(closures.some(c=>c.from<=key&&key<=c.to))return '臨時休業';
 for(const r of regular){
  if(!r.days.includes(date.getDay()))continue;
  if(r.mode==='weekly')return '定休日';
  if(r.mode==='monthly'&&r.weeks.includes(Math.ceil(date.getDate()/7)))return '定休日';
  if(r.mode==='biweekly'&&r.base){const base=parse(r.base),start=new Date(base);start.setDate(base.getDate()-base.getDay());const weeks=Math.floor(Math.round((date-start)/864e5)/7);if(weeks>=0&&weeks%2===0)return '定休日';}
 }
 return '';
}
const signatureOf=type=>state.signatures.find(s=>s.id===(state.mailSignature[type]||'standard'))||state.signatures[0];
const usersOf=sig=>mailTypes().filter(([type])=>signatureOf(type).id===sig.id);
const linked=(text,source)=>el('span',{class:'rough-linked',title:source+'から自動で反映'},text);
// Renders a signature body with the current saved company values, marking
// every value that comes from company information.
export function renderSignature(body){
 // A line whose company values are all empty is left out, as the real mail
 // will do (e.g. no website), instead of printing an empty placeholder.
 const out=el('div',{class:'rough-signature rough-signature-live'});
 const lines=body.split('\n');
 lines.forEach((line,index)=>{
  const parts=line.split(/(\{[^}]+\})/).filter(x=>x!=='');
  const tokens=parts.map(part=>/^\{([^}]+)\}$/.exec(part)?.[1]).filter(Boolean);
  const value=t=>{const f=COMPANY_FIELDS.find(([,l])=>l===t);return f?state.company[f[0]]:t===STAFF_TOKEN?LOGIN_STAFF:null;};
  if(tokens.length&&tokens.every(t=>value(t)===''))return;
  const row=el('div',{});
  // A separator left next to an empty value is dropped with it.
  const isEmpty=i=>{const t=/^\{([^}]+)\}$/.exec(parts[i]||'')?.[1];return !!t&&value(t)==='';};
  for(const [i,part] of parts.entries()){
   if(/^[\s｜|・]+$/.test(part)&&(isEmpty(i+1)||(i===1&&isEmpty(0))))continue;
   const token=/^\{([^}]+)\}$/.exec(part)?.[1];
   if(!token){row.append(part);continue;}
   const f=COMPANY_FIELDS.find(([,l])=>l===token);
   if(f){if(state.company[f[0]])row.append(linked(state.company[f[0]],'会社情報の「'+token+'」'));}
   else if(token===STAFF_TOKEN)row.append(linked(LOGIN_STAFF,'ログイン中のスタッフの表示名'));
   else row.append(el('span',{class:'rough-unknown-token',title:'使えない差し込み項目です',text:part}));
  }
  if(!row.childNodes.length&&index<lines.length-1)row.append(el('br',{}));
  out.append(row);
 });
 return out;
}

let toastNode=null;
export function toast(text){
 toastNode?.remove();
 const node=el('div',{class:'local-toast',role:'status'},el('span',{text}),button('×',()=>node.remove(),{'aria-label':'通知を閉じる'}));
 toastNode=node;document.body.append(node);setTimeout(()=>node.remove(),4000);
 keepSettings();
}

// A step that sends mail can be taken back for a while, as Gmail holds a sent mail.
// The bar stays when the page changes; when the time is up, another step starts, or the tab closes,
// the step stands and onDone runs (the held mails go out).
let undoNode=null;
// Another step begins: the bar of the one before goes, as taking that one back now would take this one with it.
export const settleUndo=()=>undoNode?.settle();
export function undoToast(text,{seconds=15,onUndo,onDone}){
 undoNode?.settle();
 let left=seconds,over=false;
 const count=el('span',{class:'local-toast-count','aria-hidden':'true',text:String(left)});
 const end=ok=>{if(over)return;over=true;clearInterval(timer);removeEventListener('pagehide',settle);node.remove();if(undoNode===node){undoNode=null;document.body.classList.remove('has-undo');document.body.style.removeProperty('--undo-room');}if(ok)onDone?.();};
 const settle=()=>end(true);
 const node=el('div',{class:'local-toast is-undo',role:'status'},el('span',{text}),button('元に戻す',()=>{end(false);onUndo();keepSettings();},{class:'local-toast-undo'}),count);
 const timer=setInterval(()=>{left--;count.textContent=String(left);if(left<=0)settle();},1000);
 node.settle=settle;addEventListener('pagehide',settle);
 undoNode=node;document.body.classList.add('has-undo');document.body.append(node);
 keepSettings();
 // While it shows, the page gets that much room at its bottom, so the last row's 「…」 can be scrolled out from under it.
 document.body.style.setProperty('--undo-room',Math.ceil(node.getBoundingClientRect().height)+32+'px');
}

// 定時レポート is drawn by 集計レポート's module, loaded when it is opened (that module reads the bookings, which load after this one).
function reportMailSlot(){const slot=el('div');import('./rough-reports-view.js').then(m=>slot.replaceWith(m.reportMailPanel()));return slot;}

export function roughSettingsView(role,query,me=''){
 const section=MENU.some(([,items])=>items.some(([k])=>k===query.get('panel')))?query.get('panel'):'company';
 const shot=query.get('shot')==='1';
 const node=el('section',{class:'root-settings rough-live','data-root-settings':'','data-rough-variant':'B'});
 const nav=el('nav',{'aria-label':'設定の分類',class:'root-settings-nav'}),content=el('div',{class:'root-settings-content'});
 const hrefFor=panel=>routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel}));
 for(const [group,items] of MENU)nav.append(el('h3',{text:group}),...items.map(([key,label,ico])=>el('a',{href:hrefFor(key),class:key===section?'active':''},icon(ico),el('span',{text:label}))));
 content.append(section==='company'?companyPanel(hrefFor,hrefFor('signatures'),['basic','holidays','reflect'].includes(query.get('tab'))?query.get('tab'):'basic'):section==='signatures'?signaturesPanel(hrefFor('company')):section==='users'?usersPanel(hrefFor('staff')):section==='staff'?staffPanel(me,hrefFor('users')):section==='attendance'?attendancePanel(hrefFor('staff')):section==='expense-kinds'?expenseKindsPanel():section==='chat-groups'?chatGroupsPanel():section==='ads'?adsPanel(routeHash(role,'/ads/',new URLSearchParams({rough:'1'}))):section==='checklists'?checklistsPanel():section==='fields'?fieldsPanel():section==='requests'?requestsPanel():section==='services'?servicesPanel():section==='payments'?paymentsPanel(query.get('tab')==='rules'?'rules':'connect',hrefFor('templates')):section==='status'?statusPanel():section==='qualifications'?qualificationsPanel(routeHash(role,'/licenses/',new URLSearchParams({rough:'1'}))):section==='supplies'?suppliesPanel(routeHash(role,'/supplies/',new URLSearchParams({rough:'1'}))):section==='comms'?bellPanel(me,role):section==='report-mail'?reportMailSlot():section==='templates'?templatesPanel(query.get('tab')==='reply'?'reply':'auto',routeHash(role,'/settings/',new URLSearchParams({rough:'1',panel:'payments',tab:'rules'}))):el('article',{class:'root-setting-panel rough-surface'},el('h2',{text:MENU.flatMap(([,i])=>i).find(([k])=>k===section)[1]}),el('p',{class:'root-setting-description',text:'準備中です。'})));
 node.append(nav,content);
 return {node,title:'設定',titleIcon:'cog',headTip:infoTip('会社の決まりと、各画面の動きを決める画面です。\n\n左から項目を選び、右で中身を変えます。\nはじめに決めておき、ふだんは変える時だけ開きます。\n\n項目ごとの使い方は、項目の名前の横のⓘにあります。','設定の説明'),headerClass:'root-settings-header',mount(){},dispose(){unsaved.clear();openEditors.clear();toastNode?.remove();document.querySelectorAll('dialog.rough-dialog').forEach(d=>d.close());}};
}

// サービスと料金. One entry is exactly one line of the booking form: its name,
// its price and whether it is offered. Nothing that the form does not use is
// kept here, so the two can never disagree. The price is the one customers see
// on the vendor's own site (GST included); nothing is calculated from a tax rate.
const amount=n=>n==null||!Number.isFinite(n)?'—':'$'+(round2(n)).toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});
const resultBox=()=>el('div',{class:'rough-result-box',role:'status'});
// 増減 (campaigns): only the base price and the change are stored. What the
// booking form shows is always worked out here, so the two cannot disagree.
// period null means no limit; otherwise both dates are included.
const adjustState=a=>{if(!a)return 'none';if(!a.period)return 'on';const today=todayIn(state.company.timezone);return today<a.period.from?'before':today>a.period.to?'after':'on';};
const adjusted=(price,a)=>Math.max(0,round2(a.dir==='down'?price-a.value:price+a.value));
const formPrice=s=>s.price==null?null:adjustState(s.adjust)==='on'?adjusted(s.price,s.adjust):s.price;
const priceText=price=>price==null?'ASK':amount(price);
const adjustText=a=>(a.dir==='down'?'−':'+')+amount(a.value);
const shortDate=d=>{const [y,m,day]=d.split('-');return (y===todayIn(state.company.timezone).slice(0,4)?'':y+'/')+Number(m)+'/'+Number(day);};
const periodText=a=>a.period?shortDate(a.period.from)+'〜'+shortDate(a.period.to):'無制限';

function serviceDialog(svc,redraw){
 const a=svc?.adjust||null;
 const name=input(svc?.name||'',{maxlength:'80',placeholder:'例：不用品回収 軽トラ'});
 const price=input(svc?.price??'',{type:'number',min:'0',step:'0.01'});
 const active=choice([['on','稼働中'],['off','停止中']],svc&&!svc.active?'off':'on');
 // Hours and minutes side by side, as Housecall Pro's Service duration. 0 and 100 is 1 and 40.
 const hours=countBox(svc?.mins?Math.floor(svc.mins/60):'','作業時間（時間）',{empty:'0',unit:'時間',max:23}),minutes=countBox(svc?.mins?svc.mins%60:'','作業時間（分）',{empty:'0',unit:'分',max:999}),
  upTo=(x,n)=>x.value===''||/^\d+$/.test(x.value)&&+x.value<=n,wrongLen=()=>!upTo(hours,23)?'時間は、0〜23の数字を入力してください。':!upTo(minutes,999)?'分は、0〜999の数字を入力してください。':'';
 const total=resultBox();
 const dir=choice([['none','増減なし'],['down','割引'],['up','割増']],a?.dir||'none');
 const value=input(a?.value??0,{type:'number',min:'0',step:'0.01'});
 const limit=choice([['none','無制限'],['set','期間を指定']],a?.period?'set':'none');
 const from=input(a?.period?.from||'',{type:'date'}),to=input(a?.period?.to||'',{type:'date'});
 const f={name:field('サービス名',name,600),dir:field('増減',dir,292),value:field('増減の金額（'+state.company.currency+'）',value,292),limit:field('増減の期間',limit,292),from:field('開始日',from,292),to:field('終了日',to,292),
  price:field('通常料金（'+state.company.currency+(gstIncluded()?'・GST込み':'')+'）',price,292,null,'ホームページに出している金額です。'),active:field('状態',active,292),
  mins:field('作業時間',el('span',{class:'rough-lenbox'},hours.node,minutes.node),292,null,'お客様の所に着いてから、作業が終わるまでの長さです。\n\n① 時間と分を入れます（1時間45分なら、1と45）。\n② 「'+(svc?'保存':'追加')+'」を押します。\n\n次に受けられる時刻が、この長さで決まります。\n・到着した時刻＋作業時間＋「作業完了から次の予約まで」\n\nもう日時が決まっている予約の長さは、変わりません。')};
 // The two boxes share one red line, so the reason is of both.
 for(const k of ['input','focusout'])f.mins.addEventListener(k,()=>f.mins.setError(wrongLen()));
 // A field on its own keeps the width of a paired one.
 const single=x=>el('div',{class:'root-setting-row'},x,el('div',{class:'root-setting-field','aria-hidden':'true',style:'--field-width:292px'}));
 const dates=el('div',{},el('div',{class:'root-setting-row'},f.from,f.to)),detail=el('div',{},single(f.limit),dates);
 const read=()=>({name:name.value.trim(),price:price.value===''?null:round2(Number(price.value)),mins:Number(hours.value)*60+Number(minutes.value),active:active.value==='on',
  adjust:dir.value==='none'?null:{dir:dir.value,value:round2(Number(value.value)),period:limit.value==='set'?{from:from.value,to:to.value}:null}});
 // No change reads 0, as in the list; a discount is red and a surcharge blue.
 const sync=()=>{const v=read(),x=v.adjust,calc=!!x&&x.value>0;detail.hidden=!x;dates.hidden=!x?.period;total.hidden=!(v.price>=0)||v.price==null;
  if(!x)value.value='0';else if(value.disabled)value.value='';
  value.disabled=!x;for(const c of [dir,value]){c.classList.toggle('rough-adjust-down',x?.dir==='down');c.classList.toggle('rough-adjust-up',x?.dir==='up');}
  total.replaceChildren(...(total.hidden?[]:[calc&&x.period?'予約フォームの料金（期間中）：':'予約フォームの料金：',...(calc?[amount(v.price)+' ',el('span',{class:'rough-adjust-'+x.dir,text:adjustText(x)}),' ＝ '+amount(adjusted(v.price,x))]:[amount(v.price)]),calc&&x.period?el('div',{class:'rough-muted-cell',text:'期間外は '+amount(v.price)}):'']));};
 const body=el('div',{class:'rough-form'},f.name,el('div',{class:'root-setting-row'},f.price,f.mins),el('div',{class:'root-setting-row'},f.dir,f.value),detail,total,single(f.active));
 body.addEventListener('input',sync);body.addEventListener('change',sync);sync();
 roughDialog(svc?'サービスを編集':'サービスを追加',body,{saveLabel:svc?'保存':'追加',onSave(){
  const v=read(),x=v.adjust;
  f.name.setError(!v.name?'サービス名を入力してください。':state.services.some(s=>s!==svc&&s.name===v.name)?'同じ名前のサービスがあります。':'');
  f.price.setError(price.validity.badInput||v.price<0?'0以上の数字を入力してください。':x&&v.price==null?'増減を使うときは、通常料金を入力してください。':'');
  f.mins.setError(wrongLen()||(!(v.mins>0)?'作業時間を入力してください。':v.mins>=1440?'24時間より短くしてください。':''));
  f.value.setError(!x?'':!(x.value>0)?'0より大きい数字を入力してください。':x.dir==='down'&&v.price!=null&&x.value>v.price?'割引は、通常料金までの金額にしてください。':'');
  const d=x?.period;f.from.setError(d&&!d.from?'開始日を入力してください。':'');
  f.to.setError(d&&!d.to?'終了日を入力してください。':d&&d.from&&d.to<d.from?'終了日は開始日以降にしてください。':'');
  const bad=Object.values(f).find(b=>b.querySelector('.is-invalid'));if(bad){bad.querySelector('input,select').focus();return '入力内容を確認してください。';}
  keepLengths(()=>{if(svc)Object.assign(svc,v);else state.services.push({id:newServiceId(),...v});});
  redraw();toast(svc?'「'+v.name+'」を変更しました':'「'+v.name+'」を追加しました');}});
}
async function deleteService(s,redraw){if(!await askDelete(s.name,'',null,'サービス'))return;keepLengths(()=>{state.services=state.services.filter(x=>x!==s);});redraw();toast('「'+s.name+'」を削除しました');}
// The change counts only while it is in effect; otherwise it reads 0. The period
// column keeps showing the dates and says whether they are ahead or over.
function adjustCell(s){const on=adjustState(s.adjust)==='on';return el('span',{class:on?'rough-adjust-'+s.adjust.dir:'rough-adjust-none',text:on?adjustText(s.adjust):'0'});}
function periodCell(s){
 const a=s.adjust,note={before:'開始前',after:'終了'}[adjustState(a)];
 return a?[el('span',{text:periodText(a)}),note?el('small',{class:'rough-period-note',text:note}):null]:[el('span',{class:'rough-adjust-none',text:'—'})];
}
// One bubble at a time, for both cut text and the ⓘ notes: it opens on mouse
// hover, or on a tap where there is no pointer to hover with.
// Popups are fixed inside <body>. When the body itself is scaled and moved (the screen-size preview),
// that is their frame, so screen positions are turned into the body's own pixels.
export function popupFrame(body=document.body){
 if(getComputedStyle(body).transform==='none')return {at:r=>r,w:innerWidth,h:innerHeight};
 const f=body.getBoundingClientRect(),s=f.width/body.offsetWidth||1;
 return {at:r=>({left:(r.left-f.left)/s,right:(r.right-f.left)/s,top:(r.top-f.top)/s,bottom:(r.bottom-f.top)/s}),w:body.offsetWidth,h:body.offsetHeight};
}
let clipNode=null,clipOwner=null;
const hideClip=()=>{clipNode?.remove();clipNode=clipOwner=null;};
// Esc where the note opened over something that closes with Esc too (the bell): the note first. True when one was open.
export const closeTip=()=>{const was=!!clipNode;hideClip();return was;};
// A note line that starts with 「・」, 「① 」 or 「1. 」 wraps under its own text, not under the mark; an empty line is a short gap.
const tipLines=text=>String(text).split('\n').map(l=>el('div',{class:/^・/.test(l)?'rough-tip-item':/^(?:[①-⑳]|\d+\.)\s/.test(l)?'rough-tip-step':l?'':'rough-tip-gap',text:l}));
function showTip(node,text){
 hideClip();
 // Inside a modal dialog (top layer) the note goes into the dialog so it is not hidden behind it.
 const box=node.closest('dialog[open]'),f=popupFrame(box||document.body),r=f.at(node.getBoundingClientRect());clipOwner=node;clipNode=el('div',{class:'rough-clip-full',role:'tooltip'},...tipLines(text));(box||document.body).append(clipNode);
 const h=clipNode.offsetHeight,below=r.bottom+6+h<=f.h-8;
 // The page's scrollbar is not room for it: near the right edge the note would be squeezed and wrap.
 clipNode.style.left=Math.max(12,Math.min(r.left,Math.min(f.w,document.body.clientWidth)-clipNode.offsetWidth-12))+'px';clipNode.style.top=(below?r.bottom+6:Math.max(8,r.top-6-h))+'px';
}
function hoverTip(node,show){
 node.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show();});
 node.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hideClip();});
 let wasOpen=false,mouse=false;
 node.addEventListener('pointerdown',e=>{wasOpen=clipOwner===node;mouse=e.pointerType==='mouse';},true);
 node.addEventListener('click',()=>{if(wasOpen&&!mouse)hideClip();else show();mouse=false;});
 return node;
}
// One line, cut with … when it does not fit; the full text opens only when
// something is actually cut.
export function clipText(text,cls=''){
 const node=el('span',{class:'rough-clip '+cls,text});
 return hoverTip(node,()=>{if(node.scrollWidth<=node.clientWidth)hideClip();else showTip(node,text);});
}
// A short note behind a blue ⓘ, so an operation screen does not carry
// paragraphs of help. Warnings are not put here.
// Text that always shows a fuller note on hover or tap (a team's members, for example).
// Words that do their own thing when pressed and shows a fuller note on mouse hover (the list's address).
// It does not open the row it sits in.
export function tipButton(text,tip,onPress,cls='',label=text){
 const node=pressText(el('span',{class:'rough-clip rough-tipbutton '+cls,text,'aria-label':label}),()=>{hideClip();onPress();});
 node.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showTip(node,tip);});
 node.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hideClip();});
 return node;
}
// Any small mark that shows a fuller note on hover or tap.
export function withTip(node,tip){return hoverTip(node,()=>showTip(node,tip));}
export function tipText(text,tip,cls=''){return withTip(el('span',{class:'rough-clip rough-tiptext '+cls,text}),tip);}
export function infoTip(text,label){
 const node=el('button',{type:'button',class:'rough-info','aria-label':label,text:'i'});
 return hoverTip(node,()=>showTip(node,typeof text==='function'?text():text));
}
// The top of every page of 設定: its name with the ⓘ, the one place its explanation stands (none is written under the
// name), and the button that adds a line when the page is one list. Spread it into the page.
export const pageHead=(title,tip,action)=>[el('h2',{class:'rough-page-name'},title,infoTip(tip,title+'の説明')),...(action?[el('div',{class:'rough-sub-inline'},action)]:[])];
document.addEventListener('scroll',hideClip,true);
document.addEventListener('pointerdown',e=>{if(!clipOwner?.contains(e.target))hideClip();},true);
window.addEventListener('hashchange',hideClip);
const statusPill=on=>el('span',{class:'root-setting-active'+(on?'':' is-off'),text:on?'稼働中':'停止中'});
function serviceRow(redraw,s){
 return el('tr',{class:s.active?'':'rough-row-off','data-service-id':s.id},el('td',{},clipText(s.name,'rough-strong')),
  el('td',{text:priceText(s.price)}),el('td',{},...periodCell(s)),el('td',{},adjustCell(s)),el('td',{class:'rough-strong',text:priceText(formPrice(s))}),el('td',{text:s.mins?minsText(s.mins):'—'}),
  el('td',{},statusPill(s.active)),el('td',{},rowActions(editButton(s.name+'を編集',()=>serviceDialog(s,redraw)),deleteButton(s.name+'を削除',()=>deleteService(s,redraw)))));
}
const svcTable=redraw=>listTable(['サービス名','通常料金','期間','増減','予約フォームの料金','作業時間','稼働中','操作'],state.services.map(s=>serviceRow(redraw,s)),'サービスは未登録です。','rough-svc-table');
const servicesHead=redraw=>el('div',{class:'rough-svc-head'},
 ...pageHead('サービスと料金','キャンペーンなどで、一時的に料金を変えることもできます。\nその時は、適用する期間と金額の増減を指定します。\n\n「作業時間」は、その作業にかかる長さです。\n予約フォームで、次に受けられる時刻が決まります。'),
 addButton('サービスを追加',()=>serviceDialog(null,redraw)));
function servicesPanel(){
 import('./rough-bookings-view.js').then(m=>bookings=m);
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company rough-services','data-setting-panel':'services'});
 const draw=()=>panel.replaceChildren(servicesHead(draw),svcTable(draw));
 draw();
 return panel;
}

// 決済と請求. Item names are the payment companies' own (official docs, checked
// 2026-12-03), so the vendor sees the same words on both screens. One list
// drives all three layouts. Nothing is connected or sent here: 'connected'
// only flips this page's state, and typed keys are thrown away at once.
const PAY_DEMO_LOCATIONS=[['L_DEMO_SYDNEY','Sydney営業所'],['L_DEMO_MELBOURNE','Melbourne営業所']];
const PROVIDERS=[
 {key:'square',name:'Square',by:'login',sandbox:'Sandbox',rows:[['Merchant ID','DEMO_MERCHANT','Squareのアカウント番号'],['Environment','Production','本番用']],locations:true,
  before:[['許可する内容','決済リンクの作成','返金、支払い状況の確認、店舗（Location）の確認も含みます']]},
 {key:'stripe',name:'Stripe',by:'login',prefix:'acct_',sandbox:'サンドボックス',rows:[['アカウント ID','acct_DEMO','Stripeのアカウント番号'],['モード','本番環境','実際のお支払いを受け付ける状態']],
  before:[['許可する内容','決済リンクの作成','返金、支払い状況の確認も含みます']]},
 {key:'paypal',name:'PayPal',by:'login',sandbox:'Sandbox',rows:[['PayPal Merchant ID','DEMO_MERCHANT','PayPalのアカウント番号'],['Environment','Live','本番用']],
  before:[['許可する内容','PayPalの画面に表示','内容を確認してから許可してください']]},
 {key:'eway',name:'Eway',by:'keys',rows:[['API Key','設定済み','安全のため表示しません'],['Password','設定済み','安全のため表示しません']],
  before:[['必要なもの','API Key','MyEwayの「My Account」→「API Key」で確認できます'],['','Password','同じ画面で作成できます']]}];
const payLink=p=>state.payments.connected[p.key];
// One vendor uses one payment company at a time.
const payCurrent=()=>PROVIDERS.find(payLink);
const payCta=p=>p.by==='login'?p.name+'と接続する':'キーを入力して接続する';
const payHow=p=>p.by==='login'?p.name+'にログインして許可':'この画面でキーを入力';
function payConnected(p,redraw,link={location:p.locations?PAY_DEMO_LOCATIONS[0][0]:null}){
 const again=!!payLink(p);state.payments.connected={[p.key]:link};
 redraw();toast(again?p.name+'のキーを変更しました（見本）':p.name+'と接続しました（見本）');
}
const payBrief=rows=>el('div',{class:'rough-brief'},rows.map(([k,v,note,edit])=>el('div',{},el('span',{text:k}),el('strong',edit?{class:'rough-pay-value'}:{},edit?[el('span',{text:v}),edit]:v),note?el('small',{class:'rough-pay-note',text:note}):null)));
async function connectProvider(p,redraw){
 const now=payCurrent(),change=now&&now!==p?['接続中の'+now.name+'から、'+p.name+'に変えます。','これから作る決済リンクは'+p.name+'になります。'+now.name+'で受けた支払いの記録は残ります。返金は'+now.name+'の画面で行います。']:[];
 if(p.by==='keys'){if(!change.length||await confirmPopup(p.name+'に変える',change,{go:true}))keysDialog(p,redraw);return;}
 if(await confirmPopup(change.length?p.name+'に変える':p.name+'と接続する',[...change,p.name+'の画面へ移動します。ログインして、接続を許可してください。'],{extra:el('div',{},payBrief(p.before),help('見本のため、「はい」を押すと、許可したことにして進みます。')),go:true}))payConnected(p,redraw);
}
function keysDialog(p,redraw){
 const key=input('',{autocomplete:'off',spellcheck:'false',maxlength:'200'}),pass=input('',{type:'password',autocomplete:'new-password',maxlength:'100'}),env=choice([['production','Production（本番用）'],['sandbox','Sandbox（テスト用）']],payLink(p)?.environment||'production');
 const f={key:field('API Key',key,600),pass:field('Password',pass,600),env:field('Environment',env,292,null,'通常は Production を選びます。')};
 const body=el('div',{class:'rough-form'},el('div',{class:'root-setting-warning',text:'Ewayで新しい Password を作ると、前の Password を使っている仕組みは止まります。ホームページなどでも使っているときは、先に確認してください。'}),
  help('API Key と Password は、Ewayの管理画面（MyEway）の「My Account」→「API Key」で確認・作成できます。Password は、画面を離れると表示されなくなります。'),f.key,f.pass,f.env,help('見本です。本物のキーは入れないでください。入れた文字は保存も送信もしません。'));
 roughDialog(p.name+'と接続する',body,{onSave(){
  f.key.setError(key.value.trim()?'':'API Key を入力してください。');f.pass.setError(pass.value?'':'Password を入力してください。');
  const bad=Object.values(f).find(b=>b.querySelector('.is-invalid'));if(bad){bad.querySelector('input').focus();return '入力内容を確認してください。';}
  payConnected(p,redraw,{environment:env.value});}});
}
async function disconnectProvider(p,redraw){
 if(!await confirmPopup('接続を解除',[p.name+'との接続を解除しますか？','解除すると、新しい決済リンクを作れなくなります。これまでの支払いと返金の記録は残ります。']))return;
 delete state.payments.connected[p.key];
 redraw();toast(p.name+'との接続を解除しました');
}
// The vendor pastes the IDs copied from the payment company here. A change
// makes the connection test start over.
function payValueDialog(p,label,control,check,save,redraw,note){
 const f=field(label,control,600,help(note));
 roughDialog(label+'を編集',el('div',{class:'rough-form'},f,help('見本です。本物のIDは入れないでください。入れた文字は送信しません。')),{width:520,onSave(){
  const wrong=check(control.value.trim());f.setError(wrong);if(wrong){control.focus();return '入力内容を確認してください。';}
  save(control.value.trim());delete payLink(p).tested;redraw();toast(label+'を変更しました（見本）');}});
}
const payIdCheck=(label,prefix='')=>v=>!v?label+' を入力してください。':!/^[A-Za-z0-9_-]+$/.test(v)?'半角の英数字で入力してください。':prefix&&!v.startsWith(prefix)?prefix+' で始まる番号を入力してください。':'';
const payIdInput=value=>input(value,{autocomplete:'off',spellcheck:'false',maxlength:'100'});
const payPaste=p=>p.name+'の管理画面でコピーした番号を、ここに貼り付けます。';
// Items after connecting, or what will be allowed before it.
function payItems(p,redraw){
 const link=payLink(p);
 if(!link)return el('div',{},payBrief([['接続方法',payHow(p),''],...p.before]));
 const rows=p.rows.map(r=>[...r]);let location=null;
 if(p.key==='eway')rows.push(['Environment',link.environment==='sandbox'?'Sandbox':'Production',link.environment==='sandbox'?'テスト用':'本番用']);
 else{
  const [id,env]=rows;
  if(link.account)id[1]=link.account;
  id.push(editButton(id[0]+'を編集',()=>payValueDialog(p,id[0],payIdInput(id[1]),payIdCheck(id[0],p.prefix),v=>{link.account=v;},redraw,payPaste(p))));
  if(link.environment==='sandbox'){env[1]=p.sandbox;env[2]='テスト用';}
  env.push(editButton(env[0]+'を編集',()=>payValueDialog(p,env[0],choice([['production',p.rows[1][1]+'（本番用）'],['sandbox',p.sandbox+'（テスト用）']],link.environment||'production'),()=>'',v=>{link.environment=v;},redraw,'通常は本番用を選びます。テスト用では、実際のお支払いを受け取れません。')));
 }
 if(p.locations){
  const sel=pickFrom(PAY_DEMO_LOCATIONS.map(([id,name])=>[id,name+'（'+id+'）']),link.location);sel.setAttribute('aria-label','Location ID');
  sel.addEventListener('change',async()=>{const now=link.location,name=sel.selectedOptions[0].textContent;if(!await askChange('支払いを受け取る Location を「'+name+'」に変えますか？')){sel.value=now;return;}link.location=sel.value;delete link.tested;redraw();toast('Location を「'+name+'」に変更しました');});
  location=field('Location ID',el('div',{class:'rough-pay-location'},sel),600,null,'お客様からの支払いを受け取る店舗・拠点です。\nSquareに登録されている正式名称が表示されます。');
 }
 return el('div',{},payBrief(rows),location);
}
const payTestButton=(p,redraw)=>button('接続をテスト',()=>{const d=new Date();payLink(p).tested=deadline(d);redraw();},{'data-pay-focus':'test',class:'rough-side'});
const payTestResult=p=>el('div',{role:'status',class:'rough-pay-tested'},payLink(p)?.tested?el('span',{class:'rough-saved',text:'✓ 正常に接続されています（'+payLink(p).tested+' に確認・見本）'}):help('動作確認のみを行います。実際の入出金はありません。'));
const payDisconnect=(p,redraw)=>button('接続を解除',()=>disconnectProvider(p,redraw),{class:'rough-danger-text'});
const payRekey=(p,redraw)=>button('キーを変更',()=>keysDialog(p,redraw));
const payConnect=(p,redraw)=>button([icon('link'),' '+payCta(p)],()=>connectProvider(p,redraw),{class:'primary'});
const payOther=p=>{const now=payCurrent();return now&&now!==p?help('現在は'+now.name+'と接続しています。接続できる会社は1社です。'):null;};
let payPicked='square';
const payProvider=()=>PROVIDERS.find(x=>x.key===payPicked);
const payStatusText=p=>p.name+(payLink(p)?'（接続済み）':'');
function paySelect(redraw){
 const sel=pickFrom(PROVIDERS.map(x=>[x.key,payStatusText(x)]),payPicked);sel.setAttribute('data-pay-focus','pick');
 sel.addEventListener('change',()=>{payPicked=sel.value;redraw();});
 return field('接続先サービス',sel,292);
}
const payStep=(n,title,done,...body)=>el('li',{class:'rough-pay-step'+(done?' is-done':'')},el('span',{class:'rough-pay-step-no','aria-hidden':'true',text:done?'✓':String(n)}),el('div',{},el('h3',{text:title}),...body));
function payBySteps(redraw){
 const p=payProvider(),link=payLink(p);
 return el('ol',{class:'rough-pay-steps'},
  payStep(1,'使っている会社を選ぶ',!!link,paySelect(redraw),payOther(p)),
  payStep(2,p.by==='login'?p.name+'にログインして許可する':p.name+'のキーを入力する',!!link,payItems(p,redraw),...(link?p.by==='keys'?[el('div',{class:'rough-pay-actions'},payRekey(p,redraw))]:[]:[el('div',{class:'rough-pay-actions'},payConnect(p,redraw))])),
  payStep(3,'接続を確認する',!!link?.tested,...(link?[el('div',{class:'rough-pay-actions'},payTestButton(p,redraw),payDisconnect(p,redraw)),payTestResult(p)]:[help('手順2が完了すると、テストできます。')])));
}
// Days 29-31 do not exist in every month, so the last choice is the month's end.
const MONTH_DAYS=[...Array.from({length:28},(_,i)=>[String(i+1),(i+1)+'日']),['end','月末']];
const dayIn=(value,month)=>value==='end'?new Date(2026,month+1,0):new Date(2026,month,Number(value));
// The sample due date of December's payment: 全額前払い pays the month ahead (due on its first day); the others count from the bill.
const monthDueText=r=>{const x={...state.payments.rules,...r};if(payTiming()==='before')return '12月1日（火）';return dateOnly(new Date(termsDue(+dayIn(x.billDay||'end',11),String(x.invoiceDue??x.monthDue??'0'))));};
// The sample due date of an invoice sent on 5 December.
const invoiceDueText=r=>{const x={...state.payments.rules,...r};return dateOnly(new Date(termsDue(+new Date(2026,11,5),String(x.invoiceDue??x.monthDue??'0'))));};
// Mails we start ourselves wait for the morning. Replies to what a customer just did go at once.
export const MAIL_FROM=7,MAIL_UNTIL=23;
export const mailTime=d=>{const t=new Date(d);if(t.getHours()<MAIL_FROM||t.getHours()>=MAIL_UNTIL){if(t.getHours()>=MAIL_UNTIL)t.setDate(t.getDate()+1);t.setHours(MAIL_FROM,0,0,0);}return t;};
// 予約日時の前のお知らせ (Jobber's Assessment and Visit Reminders): one schedule each for the 下見 and the booking's date, read by
// the template screen and by 予約一覧, which sends them. A time is so many days before, at the visit's own time or a set time;
// one that would fall at or after the visit is not sent.
const REMIND_TYPES=['survey-remind','visit-remind'];
const REMIND_DAYS=[0,1,2,3,7],REMIND_HOURS=Array.from({length:MAIL_UNTIL-MAIL_FROM},(_,i)=>String(MAIL_FROM+i).padStart(2,'0')+':00');
const dayWord=n=>n===0?'当日':n===1?'前日':n+'日前';
const remindOne=x=>dayWord(x.days)+(x.time==='same'?'の同じ時刻'+(x.days?'（'+x.days*24+'時間前）':''):'の'+x.time.replace(/^0/,''));
const remindText=type=>{const r=state.reminders[type];return r.on?r.times.map(remindOne).join('と'):'送らない';};
function remindWhen(type,what){const r=state.reminders[type];
 return !r.on?'今の設定では送信されません（「日時が近づいた場合のお知らせ」で「送らない」にしています）':what+'の'+remindText(type)+'（朝'+MAIL_FROM+'時から夜'+(MAIL_UNTIL-1)+'時台の間に送ります。日時を変えた場合は、新しい日時で送ります。予約一覧で現場の連絡先に「送る」とした予約は、その連絡先にも届きます）';}
export function remindTimes(type,at){
 const r=state.reminders[type],a=new Date(at);if(!r?.on||!at)return [];
 return r.times.map((x,n)=>{let t;if(x.time==='same')t=new Date(+a-x.days*864e5);else{t=new Date(a);t.setDate(t.getDate()-x.days);const [h,m]=x.time.split(':');t.setHours(+h,+m,0,0);}return {n,t:+mailTime(t),text:remindOne(x)};}).filter(x=>x.t<+a);
}
// Jobber's Require client signatures (Client hub settings › Quote approvals), kept with the payment rules.
export const quoteSignOn=()=>state.payments.rules.quoteSign==='on';
// Jobber's 「Allow clients to leave a tip」 (Settings › Jobber Payments): one setting for every customer, offered when an
// invoice is paid online; the presets are % of the amount before GST, and the customer can type an amount instead.
// The split of a tip the company took (Housecall Pro's Job splits, https://help.housecallpro.com/en/articles/15350882-job-splits :
// Even Split, the default, or All to First Assignee; a job's own split is changed on the job). A tip a staff member took
// themself is theirs and is not split.
export const tipRule=()=>{const r=state.payments.rules;return {on:r.tips!=='off',rates:String(r.tipRates||'10-15-20').split('-').map(Number),split:r.tipSplit==='first'?'first':'even'};};
export const TIP_SPLITS=[['even','同じ額ずつ'],['first','最初の担当に全部']];
const TIP_RATES=[['10-15-20','10%・15%・20%'],['5-10-15','5%・10%・15%'],['15-18-20','15%・18%・20%']];
// Only the numbers the vendor may change. What each pattern does is fixed.
// Every date the mails and the rules screen show comes from this one calculation.
const isCount=v=>Number.isInteger(Number(v))&&Number(v)>=1;
// The example booking used on the settings screens. 予約一覧 passes the times
// of each booking instead (offered = date proposed, linked = payment link sent).
const SAMPLE_BASE={offered:new Date(2026,11,7,10),linked:new Date(2026,11,7,15),visit:new Date(2026,11,14,10)};
function mailDates(r,base=SAMPLE_BASE){
 const byHours=r.due==='hours',n=Number(byHours?r.dueHours:r.dueDays),v=base.visit;
 const reply=isCount(r.reply)&&base.offered?new Date(+base.offered+Number(r.reply)*36e5):null;
 const end=!isCount(n)?null:byHours?(base.linked?new Date(+base.linked+n*36e5):null):v?new Date(v.getFullYear(),v.getMonth(),v.getDate()+1-n):null;
 const chase=end&&isCount(r.remind)?mailTime(+end+Number(r.remind)*36e5):null,stop=chase&&isCount(r.cancelAfter)?mailTime(+chase+Number(r.cancelAfter)*36e5):null;
 // 日時・見積書の返事の催促: twice, as Jobber's Quote follow-up (two follow-ups, https://help.getjobber.com/en/articles/automations/ ). Ours
 // wait for 「はい」 until the reply's deadline (hours), so they go at a third and two thirds of the time to it, in the hours
 // mails go out; one that is not before the deadline, or falls on the first one's time, is not sent.
 const at=k=>reply?mailTime(+base.offered+Number(r.reply)*36e5*k/3):null,yesChases=[at(1),at(2)].filter((t,i,a)=>t&&t<reply&&(i===0||!a[0]||+t>+a[0]));
 const yesChase=yesChases[0]||null;
 return {byHours,reply,yesChase,yesChases,end,chase,stop,endText:!end?'':byHours?deadline(end):dateOnly(new Date(v.getFullYear(),v.getMonth(),v.getDate()-n))};
}
function mailContext(r=state.payments.rules,base){
 const d=mailDates(r,base),company=Object.fromEntries(COMPANY_FIELDS.map(([k,l])=>[l,state.company[k]]));
 return {before:base?.upfront??takesUpfront(),deposit:payTiming()==='deposit'&&!base?.whole,unpaid:r.unpaid,values:{...MAIL_SAMPLE,'予約日時':withArrival(MAIL_SAMPLE['予約日時'],SAMPLE_BASE.visit),'確認の内容':waitedSubject(fillText(mailSubject('date-confirm'),MAIL_SAMPLE)),'支払いの金額':money(SAMPLE_TOTAL*4),'支払いの期日':monthDueText(r),'請求書の金額':money(SAMPLE_TOTAL),'請求書の期日':invoiceDueText(r),'決済の金額':money(payTiming()==='deposit'?depositOf(SAMPLE_TOTAL,r):SAMPLE_TOTAL),'請求金額':money(payTiming()==='deposit'?SAMPLE_TOTAL-depositOf(SAMPLE_TOTAL,r):payTiming()==='before'?0:SAMPLE_TOTAL),...company,[STAFF_TOKEN]:LOGIN_STAFF,'返事の期日':d.reply?deadline(d.reply):'','決済の期日':d.endText,'催促の日時':d.chase?deadline(d.chase):'','キャンセルの日時':d.stop?deadline(d.stop):''}};
}
const autoMail=type=>AUTO_MAILS.find(m=>m.type===type);
// A mail's subject as the vendor set it: the name the customer knows it by (日時・見積書の返事の催促 names the mail it waits on).
export const mailSubject=type=>state.mails[type]?.subject??autoMail(type).subject;
// The subject 日時・見積書の返事の催促 names, without its （受付番号 …）: the number is already a line of that mail.
export const waitedSubject=text=>text.replace(/（受付番号 [^）]*）$/,'');
// An invoice for a cancellation fee (請求の内容: キャンセル料) does not thank the customer for a visit that was not made.
const USED_THANKS='このたびはご利用いただき、誠にありがとうございました。',FEE_BILL='ご予約のキャンセル料のご請求です。';
function mailText(type,c,first=false){
 const m=autoMail(type),own=first?{}:state.mails[type]||{},[variant,note]=m.note(c);
 return {variant,subject:own.subject??m.subject,body:type==='invoice-mail'&&c.values?.['請求の内容']==='キャンセル料'?(own.body??m.body).replace(USED_THANKS,FEE_BILL):own.body??m.body,note:own.notes?.[variant]??note};
}
// Sample amounts for the template screens, so a mail's numbers agree with each other: a month is 4 visits, and under
// 全額前払い an invoice is only for an amount raised on site. A booking's own values are used as they are.
const TYPE_SAMPLE=type=>({'refund-mail':{'返金の金額':'$30.00'},'refund-done':{'返金の金額':'$30.00'},'fee-undo':{'キャンセル料':'$100.00','代金に充てた金額':'$100.00'},'month-bill':{'請求金額':money(SAMPLE_TOTAL*4)},'month-pay':{'決済の金額':money(SAMPLE_TOTAL*4)},'month-fail':{'決済の金額':money(SAMPLE_TOTAL*4)},'month-receipt':{'金額':money(SAMPLE_TOTAL*4)},'statement-mail':{'残りの金額':money(SAMPLE_TOTAL)},
 'invoice-mail':payTiming()==='before'?{'請求金額':money(110)}:{}})[type]||{};
const mailTokens=(type,c)=>{const t=autoMail(type).tokens;return typeof t==='function'?t(c):t;};
const unknownTokens=(text,allowed)=>[...text.matchAll(/\{([^}]*)\}/g)].map(m=>m[1]).filter(t=>!allowed.includes(t));
// A value given as null takes its whole line out (a row with nothing to say yet, such as a fee while it is in error);
// an empty value shows as —.
const dropNull=(text,values)=>text.split('\n').filter(l=>![...l.matchAll(/\{([^}]+)\}/g)].some(m=>values[m[1]]===null)).join('\n');
const fillText=(text,values)=>dropNull(text,values).replace(/\{([^}]+)\}/g,(m,t)=>t in values?values[t]||'—':m);
const filled=(text,values)=>dropNull(text,values).split(/(\{[^}]+\})/).filter(Boolean).map(part=>{const t=/^\{([^}]+)\}$/.exec(part)?.[1];return !t?part:t in values?el('span',{class:'rough-linked',title:'「'+t+'」が自動で入ります'},values[t]||'—'):el('span',{class:'rough-unknown-token',title:'使えない差し込み項目です',text:part});});
const mailParts=(type,text,c,quote=false)=>(c={...c,values:namedValues(type,c.booking?c.values:{...c.values,...TYPE_SAMPLE(type),...c.caseValues})},[el('div',{class:'rough-mail-subject'},'件名：',filled(text.subject,c.values)),...(quote?withQuote(text.body):[text.body]).map(x=>el('div',{class:'rough-mail-text'},filled(x,c.values))),autoMail(type).links.length?el('div',{class:'rough-mail-links'},autoMail(type).links.map(l=>el('span',{class:'rough-mail-button',text:l}))):null,text.note?el('div',{class:'rough-mail-text'},filled(text.note,c.values)):null]);
// The finished mail as the customer gets it, shown inside the payment rules.
// Read only: the wording is edited in one place, the template screen.
function mailBox(type,context){
 const slot=el('div',{}),draw=()=>slot.replaceChildren(...mailParts(type,mailText(type,context()),context()).filter(Boolean),el('p',{class:'rough-mail-foot',text:'この下に、署名「'+signatureOf(type).name+'」が自動で付きます。'}));
 return {draw,node:el('div',{class:'rough-pay-mail'},el('div',{class:'rough-pay-mail-head'},el('strong',{text:'例文：'+mailLabel(type)})),slot)};
}
const DUE_LABEL='お客様に決済を済ませてもらう期日';
function payRulesPanel(templatesHref){
 const r=state.payments.rules,before=takesUpfront(),deposit=payTiming()==='deposit',recurring=vendorSetting('recurring')==='on',rules=el('section',{'data-tab':'rules'});
 const number=value=>input(value,{inputmode:'numeric',maxlength:'3',autocomplete:'off'});
 const due=choice([['hours','決済リンクを送ってから'],['days','予約日時の']],r.due),hours=number(r.dueHours),days=number(r.dueDays),reply=number(r.reply),remind=number(r.remind),unpaid=choice([['cancel','自動でキャンセルする'],['keep','自動でキャンセルしない']],r.unpaid),cancelAfter=number(r.cancelAfter);
 const unit=(box,label,text,before='')=>{box.setAttribute('aria-label',label);return el('div',{class:'rough-unit'},before?el('span',{text:before}):null,box,el('span',{text}));};
 const f={reply:field('お客様が返事をする期日',unit(reply,'お客様が返事をする期日','時間以内','メールを送ってから'),292)};
 const depositKind=choice([['percent','金額の割合'],['fixed','決まった金額']],r.deposit),percent=number(r.depositPercent),fixedSum=input(r.depositFixed,{inputmode:'decimal',maxlength:'7',autocomplete:'off'}),depositExample=help('');
 if(deposit)Object.assign(f,{deposit:field('一部入金の決め方',depositKind,292,help('予約の時に受け取る、金額の一部です。残りは作業完了後に受け取ります。')),depositPercent:field('割合',unit(percent,'一部入金の割合','%'),200),depositFixed:field('金額',unit(fixedSum,'一部入金の金額','','$'),200)});
 if(before)Object.assign(f,{due:field(DUE_LABEL,due,350,help('決済会社の決まりではなく、御社の運用に合わせて決めます。')),hours:field('時間',unit(hours,DUE_LABEL+'の時間','時間以内'),200),days:field('日数',unit(days,DUE_LABEL+'の日数','日前まで'),200),remind:field('催促メールを送る時',unit(remind,'催促メールを送る時','時間の経過後、一度のみ','期日から'),292),unpaid:field('決済がない予約',unpaid,292),cancelAfter:field('自動でキャンセルする時',unit(cancelAfter,'自動でキャンセルする時','時間の経過後','催促メールから'),292)});
 // 定期 (2026-12-10 本人と合意): 1回ごと or 1か月ごと is chosen per customer in 予約一覧; this is the first value for a new one.
 // When the money is taken still follows 支払いの時期. Only 全額前払い takes it before the work (and can take it automatically);
 // 一部入金 takes its deposit at the first visit only, then the work is paid after it, as 後払い.
 const ahead=before&&!deposit;
 // The card is kept and charged by the vendor's payment company; when and how much is ours (2026-12-11 本人と合意).
 const autoHelp=help('使うと、定期のお客様の支払い画面に「今後も自動で支払う」が出ます。選んだお客様だけ自動になります。御社の決済会社がカードを預かれる時に使えます。');
 const cycle=choice([['visit','1回ごと'],['month','1か月ごと']],r.cycle),lead=number(r.lead),payDay=choice(MONTH_DAYS,r.payDay),auto=choice([['on','使う'],['off','使わない']],r.auto),billDay=choice(MONTH_DAYS,r.billDay);
 // Jobber's payment terms (Due upon receipt, Net 7/15/30), counted from the bill; 全額前払い is due on the month's first day.
 // Jobber's two overdue follow-ups; it states no default days, so these are ours.
 const invDue=choice(PAY_TERMS,r.invoiceDue??r.monthDue??'0'),chase=choice([['1-7','期日の1日後と7日後'],['3-14','期日の3日後と14日後'],['off','送らない']],r.chase);
 // Jobber's Require client signatures: the customer signs when saying 「はい」 to a quote (変更を頼む is always offered with it).
 const quoteOnly=vendorSetting('quote')==='on',sign=choice([['off','求めない'],['on','求める']],r.quoteSign||'off');
 sign.setAttribute('aria-label','承認の時のサイン');if(quoteOnly)f.sign=field('承認の時のサイン',sign,292);
 // Jobber's tips: on or off for every customer, and the three % offered when an invoice is paid online.
 const tips=choice([['on','受け取る'],['off','受け取らない']],r.tips||'on'),tipRates=choice(TIP_RATES,r.tipRates||'10-15-20');
 const tipSplit=choice(TIP_SPLITS,r.tipSplit||'even');
 tips.setAttribute('aria-label','お客様のチップ');tipRates.setAttribute('aria-label','チップの候補');tipSplit.setAttribute('aria-label','チップの分け方');
 Object.assign(f,{tips:field('お客様のチップ',tips,292),tipRates:field('チップの候補',tipRates,292),tipSplit:field('チップの分け方',tipSplit,292,null,'事業所が受け取ったチップ（決済リンク・店頭のカード・預かった現金）を、担当のスタッフに分ける時の、いつもの分け方です。\n・同じ額ずつ：担当の人数で、同じ額に分けます。割り切れない分は、チームの最初の人から1セントずつ足します。\n・最初の担当に全部：チームの最初の人に全部を渡します。\n\n1件ごとに、予約の「受け取り」のチップの鉛筆から、割合で直せます。\n変えても、もう記録したチップの分け方は変わりません。\n\nスタッフ本人が受け取ったチップは、その人のものです。\n分けずに、記録だけを残します。')});
 const syncTips=()=>{f.tipRates.hidden=tips.value==='off';};tips.addEventListener('change',syncTips);syncTips();
 Object.assign(f,{invDue:field('請求書の支払いの期日',invDue,292,null,'お客様に送る請求書に、いつも使う支払いの期日です。\n請求書を送った日から数えます。\n\nお客様ごとに変える時は、顧客名簿のお客様の「請求」で決めます。\nお客様の期日がある時は、そちらを使います。\n\n変えても、もう送った請求書の期日は変わりません。'),chase:field('期日を過ぎた時の催促メール',chase,292)});
 if(recurring)Object.assign(f,{cycle:field('定期の請求',cycle,292,help('お客様ごとに、予約一覧の予約の「定期」で変えられます。ここで選んだものが、新しい定期のお客様に、最初に使われます。'))},ahead?{lead:field('お支払いをお願いする日（予約日時の何日前）',lead,292),payDay:field('毎月の支払い日',payDay,292),auto:field('自動の引き落とし',auto,292,autoHelp)}:{billDay:field('まとめて請求する日',billDay,292),auto:field('自動の引き落とし',auto,292,autoHelp)});
 const byVisit=()=>recurring&&ahead&&cycle.value==='visit';
 const numbers=()=>[...(deposit?[depositKind.value==='percent'?['depositPercent',percent]:['depositFixed',fixedSum]]:[]),...(before?[[due.value==='hours'?'hours':'days',due.value==='hours'?hours:days]]:[]),['reply',reply],...(before?[['remind',remind],...(unpaid.value==='cancel'?[['cancelAfter',cancelAfter]]:[])]:[]),...(byVisit()?[['lead',lead]]:[])];
 // The link has to go out early enough for the payment deadline above to fit before the visit.
 const leadTooLate=()=>byVisit()&&(due.value==='hours'?Number(lead.value)*24<Number(hours.value):Number(lead.value)<=Number(days.value));
 // Days count back from the visit, so the whole chase has to end before the visit day starts.
 const cancelTooLate=()=>before&&due.value==='days'&&unpaid.value==='cancel'&&mailDates(draft()).stop>new Date(2026,11,14);
 const draft=()=>({billDay:billDay.value,invoiceDue:invDue.value,deposit:depositKind.value,depositPercent:percent.value,depositFixed:fixedSum.value,reply:reply.value,due:due.value,dueHours:hours.value,dueDays:days.value,remind:remind.value,unpaid:unpaid.value,cancelAfter:cancelAfter.value}),context=()=>mailContext(draft());
 const replyExample=help(''),example=help(''),recurringExample=help(''),cancelExample=help(''),invoiceExample=help('');
 // Jobber's payment terms and overdue follow-ups, for every invoice (one visit's and the month's).
 const drawInvoice=()=>{invoiceExample.textContent='例：12月5日に請求書を送ると、支払いの期日は'+invoiceDueText({invoiceDue:invDue.value})+(invDue.value==='0'?'（請求したその日）':'')+'です。'+(chase.value==='off'?'期日を過ぎても、催促のメールは送りません。':'期日を過ぎると、'+chase.value.split('-').map(n=>n+'日後').join('と')+'に催促のメールが自動送信されます。');};
 const mails=Object.fromEntries(autoMails().map(m=>[m.type,mailBox(m.type,context)]));
 const drawRecurring=()=>{if(!recurring)return;
  const once=deposit?'一部入金は、定期の1回目だけ受け取ります。':'';
  const month=cycle.value==='month';
  const late=!month?'':ahead?'\n支払いの期日は、その月の1日です。期日を過ぎた時の催促は、上の「作業完了後」の設定と同じです。':'\n1か月分の請求書の支払いの期日と催促は、上の「作業完了後」の設定と同じです。';
  if(!ahead){f.billDay.hidden=cycle.value!=='month';
   const autoText=auto.value==='on'?'\n自動の引き落としを選んだお客様は、'+(cycle.value==='visit'?'作業完了の後に':'その日に')+'ご登録のカードから引き落とします。':'';
   if(cycle.value==='visit'){recurringExample.textContent=(once?once+'2回目からは、':'')+'作業の後に、その場で受け取ります（1回だけの予約と同じです）。'+autoText;return;}
   const d=dayIn(billDay.value,11);recurringExample.textContent=(billDay.value==='end'?'例：'+dateOnly(d)+'の朝に、作業が終わり、まだ請求していない分を1通の請求メールにまとめて自動送信されます（その日の朝より後の予約は、次の月の請求に入ります）。':'例：'+dateOnly(d)+'に、前の月の請求日の後から作業が終わった分を1通の請求メールにまとめて自動送信されます。')+(once?'\n'+once+'最初の月の請求から差し引きます。':'')+late+autoText;return;}
  f.lead.hidden=cycle.value!=='visit';f.payDay.hidden=cycle.value!=='month';
  const n=Number(lead.value),ok=cycle.value==='month'||Number.isInteger(n)&&n>=1,day=!ok?'':cycle.value==='month'?dateOnly(dayIn(payDay.value,11)):dateOnly(new Date(2026,11,14-n));
  const how=auto.value==='on'?'自動で引き落とされます。自動を選んでいないお客様には、同じ日に決済リンクが自動送信されます。':'決済リンクが自動送信されます。';
  recurringExample.textContent=!ok?'':cycle.value==='visit'?'例：予約日時が12月14日なら、'+day+'にその回の分が'+how+'支払いがなければ「お客様の支払い待ち」になり確定しません。'
   :'例：'+day+'に、翌月（1月）の予約の分（4回なら、1回の金額の4回分）が'+how+'支払いがなければ、その月の予約は「お客様の支払い待ち」になり確定しません。'+late;};
 for(const box of [cycle,payDay,auto,billDay])box.addEventListener('change',()=>{drawRecurring();f.lead?.setError('');});
 for(const box of [invDue,chase])box.addEventListener('change',()=>draw());lead.addEventListener('input',drawRecurring);
 const draw=()=>{drawRecurring();drawInvoice();const d=mailDates(draft());for(const m of Object.values(mails))m.draw();
  replyExample.textContent=!d.reply?'':'例：12月7日（月）10:00 に送信されると、'+deadline(d.reply)+' まで。';
  if(deposit){const pct=depositKind.value==='percent';f.depositPercent.hidden=!pct;f.depositFixed.hidden=pct;const v=depositOf(SAMPLE_TOTAL,draft());
   depositExample.textContent=!(v>0)?'':'例：ご予約の金額が '+money(SAMPLE_TOTAL)+' なら、一部入金は '+money(v)+'。残りの '+money(SAMPLE_TOTAL-v)+' は作業完了後に受け取ります。'+(pct?'':'ご予約の金額より多い場合は、ご予約の金額を一部入金として受け取ります。');}
  if(!before)return;f.hours.hidden=!d.byHours;f.days.hidden=d.byHours;const cancels=unpaid.value==='cancel';f.cancelAfter.hidden=!cancels;mails['auto-cancel'].node.hidden=!cancels;
  example.textContent=!d.end?'':d.byHours?'例：12月7日（月）15:00 に決済リンクが自動送信されると、'+d.endText+' まで。':'例：予約日時が12月14日なら、'+d.endText+'まで。';
  cancelExample.textContent=!cancels?'予約はそのまま残り、カレンダーに「対応が必要です」と出ます。待つか取り消すかを選べます。':!d.stop?'':'例：'+deadline(d.stop)+' に自動でキャンセルされます。決済リンクは使えなくなり、スタッフと車両の割り当ても解除されます。お客様と会社の両方に自動でメールが届きます。';};
 unpaid.addEventListener('change',()=>{draw();f.cancelAfter.setError('');});remind.addEventListener('input',draw);cancelAfter.addEventListener('input',draw);
 depositKind.addEventListener('change',()=>{draw();f.depositPercent?.setError('');f.depositFixed?.setError('');});percent.addEventListener('input',draw);fixedSum.addEventListener('input',draw);
 due.addEventListener('change',()=>{draw();f.hours.setError('');f.days.setError('');f.cancelAfter?.setError('');});reply.addEventListener('input',draw);hours.addEventListener('input',draw);days.addEventListener('input',draw);
 const status=el('span',{role:'status',class:'rough-saved'});
 const save=button([icon('save'),' 支払いのルールを保存'],()=>{status.textContent='';let first=null;
  for(const [key,box] of numbers()){const v=box.value.trim(),ok=key==='depositFixed'?/^[0-9]+(\.[0-9]{1,2})?$/.test(v)&&Number(v)>0:/^[0-9]+$/.test(v)&&Number(v)>=1&&(key!=='depositPercent'||Number(v)<=100);
   f[key].setError(ok?'':key==='depositPercent'?'1〜100の数字を入力してください。':key==='depositFixed'?'金額を入力してください（例：100 または 99.50）。':'1以上の数字を入力してください。');if(!ok)first=first||box;}
  if(!first&&leadTooLate()){f.lead.setError('上の「'+DUE_LABEL+'」に間に合いません。もっと前の日数にしてください。');first=lead;}
  if(!first&&cancelTooLate()){f.cancelAfter.setError('予約日時までに間に合いません。時間を短くするか、期日を早くしてください。');first=cancelAfter;}
  if(first){first.focus();return;}
  if(deposit)Object.assign(r,depositKind.value==='percent'?{deposit:'percent',depositPercent:percent.value.trim()}:{deposit:'fixed',depositFixed:fixedSum.value.trim()});
  if(before)Object.assign(r,{remind:remind.value.trim(),unpaid:unpaid.value,...(unpaid.value==='cancel'?{cancelAfter:cancelAfter.value.trim()}:{})});
  if(before)Object.assign(r,due.value==='hours'?{due:'hours',dueHours:hours.value.trim()}:{due:'days',dueDays:days.value.trim()});
  if(recurring)Object.assign(r,{cycle:cycle.value,auto:auto.value},ahead?(cycle.value==='visit'?{lead:lead.value.trim()}:{payDay:payDay.value}):cycle.value==='month'?{billDay:billDay.value}:{});
  Object.assign(r,{invoiceDue:invDue.value,chase:chase.value,tips:tips.value,tipRates:tipRates.value,tipSplit:tipSplit.value});delete r.monthDue;if(quoteOnly)r.quoteSign=sign.value;
  r.reply=reply.value.trim();reset();saved=formState(rules);status.textContent='✓ 保存しました';},{class:'primary'});
 const reset=()=>{depositKind.value=r.deposit;percent.value=r.depositPercent;fixedSum.value=r.depositFixed;due.value=r.due;hours.value=r.dueHours;days.value=r.dueDays;reply.value=r.reply;remind.value=r.remind;unpaid.value=r.unpaid;cancelAfter.value=r.cancelAfter;cycle.value=r.cycle;lead.value=r.lead;payDay.value=r.payDay;auto.value=r.auto;billDay.value=r.billDay;invDue.value=r.invoiceDue??r.monthDue??'0';chase.value=r.chase;sign.value=r.quoteSign||'off';tips.value=r.tips||'on';tipRates.value=r.tipRates||'10-15-20';tipSplit.value=r.tipSplit||'even';syncTips();for(const box of Object.values(f))box.setError('');draw();};
 const cancel=button('キャンセル',async()=>{const changed=dirty();if(!await askLeave(changed?'保存せずに、入力を元に戻しますか？':'入力をやめますか？',changed))return;reset();status.textContent=changed?'入力を元に戻しました':'';});
 const ex=node=>el('div',{class:'rough-pay-example'},node);
 rules.append(el('div',{class:'rough-link-note'},icon('envelope-open-text'),el('p',{text:'例文には「メールテンプレート」の文章が自動で反映されます。\n文章の編集は「メールテンプレート」で行います。'}),el('a',{href:templatesHref,class:'rough-link-button'},' メールテンプレートを開く')),el('ol',{class:'rough-pay-steps rough-pay-flow'},
  payStep(1,'予約一覧で、予約日時を確定',false),
  ...(before?[payStep(2,'日時を確定した後、お客様が指定されたメールアドレス宛に'+(deposit?'一部入金の':'')+'決済リンクが自動送信',false,deposit?el('div',{class:'root-setting-row'},f.deposit,f.depositPercent,f.depositFixed):null,deposit?ex(depositExample):null,el('div',{class:'root-setting-row'},f.due,f.hours,f.days),ex(example),mails['payment-link'].node),
   payStep(3,(deposit?'一部入金の':'')+'決済完了後、予約が自動で確定',false,help('お客様に予約確定のメールが自動で届きます。'),mails['booking-fixed'].node)]
   :[payStep(2,'日時を確定した後、予約が自動で確定',false,help('お客様に予約確定のメールが自動で届きます。\n見積書で金額を直した場合は、お客様の「はい」の後に確定します（下の「見積書で金額を直した場合」）。'),mails['booking-fixed'].node)]),
  payStep(before?4:3,deposit?'作業完了後、残りを受け取る':before?'作業完了後、領収書を送る':'作業完了後、その場で受け取る',false,
   help('予約一覧で作業を完了する時に金額を確かめ、お客様にスタッフの端末で内容と金額を確かめてもらいます（立ち会っていない場合は確認なしで進めます）。\n'+(before&&!deposit?'合計が前払いの金額と同じ → 領収書（PDF）を添付したメールが自動で届きます。\n多い → 残りを受け取ります（その場で受け取れば領収書、受け取らなければ請求書と決済リンク）。\n少ない → 作業完了の画面で差額を返金し、領収書に返金を載せます。'
    :'その場で受け取った（カード・現金・振込）→ 領収書（PDF）を添付したメールが自動で届きます。\nその場で受け取らなかった → 請求書（PDF）と決済リンクのメールが自動で届き、支払われると領収書が届きます。'+(deposit?'\n合計が一部入金より少ない場合は、作業完了の画面で差額を返金します。':''))),
   mails['receipt-mail'].node,mails['invoice-mail'].node,el('div',{class:'root-setting-row rough-pay-terms'},f.invDue,f.chase),ex(invoiceExample),mails['invoice-remind'].node)),
  ...(before?[el('div',{class:'rough-column rough-pay-rule'},el('h3',{text:'期日までに決済がない場合'}),help('夜'+MAIL_UNTIL+'時から翌朝'+MAIL_FROM+'時の間は、催促やキャンセルのメールは送信されません。翌朝'+MAIL_FROM+'時に送信されます。'),el('ol',{class:'rough-pay-steps rough-pay-flow'},
   payStep(1,'催促メールの自動送信',false,help('お客様は、メールに表示されている決済ボタンを選択するか、予約のキャンセルを選択できます。'),f.remind,mails['payment-remind'].node),
   payStep(2,'それでも決済がない場合',false,el('div',{class:'root-setting-row'},f.unpaid,f.cancelAfter),ex(cancelExample),mails['auto-cancel'].node)))]:[]),...(recurring?[el('div',{class:'rough-column rough-pay-rule'},el('h3',{text:'定期のお客様の支払い'}),ahead?[el('div',{class:'root-setting-row'},f.cycle,f.lead,f.payDay),el('div',{class:'root-setting-row'},f.auto)]:[el('div',{class:'root-setting-row'},f.cycle,f.billDay),el('div',{class:'root-setting-row'},f.auto)],el('div',{class:'rough-pay-example'},recurringExample),mails['month-remind']?.node,mails['month-fail']?.node,ahead?null:mails['auto-fail']?.node)]:[]),
  ...(quoteOnly?[el('div',{class:'rough-column rough-pay-rule'},el('h3',{text:'見積書の承認'}),help('見積書を添付して「はい」を待つメールでは、お客様は「はい」か「変更を頼む」を選べます。\n「変更を頼む」で届いた依頼は、予約一覧の受付の「お客様からの返信」とダッシュボードに出ます。見積書を直して送り直すと、お客様にもう一度確認のメールが届きます。\n「求める」にすると、お客様は「はい」の後にお名前とサインを入れます。サインは見積書（PDF）の下に残ります。'),f.sign)]:[]),
  el('div',{class:'rough-column rough-pay-rule'},el('h3',{text:'チップ'}),help('「受け取る」にすると、お客様が請求書を決済リンクで払う時に、チップを足せます（全部のお客様に同じです）。\n候補の%は、GST（消費税）を除いた金額で数えます。お客様は、金額を入れることもできます。\n現金などで受け取ったチップは、スタッフか管理者が、その予約で記録します。\n事業所が受け取ったチップは、下の分け方で担当のスタッフに分け、集計レポートの「スタッフ」の「チップ」に「渡す額」として出します。\nスタッフ本人が受け取ったチップは、「スタッフが直接もらった額（申告）」として別に出します。'),el('div',{class:'root-setting-row'},f.tips,f.tipRates),el('div',{class:'root-setting-row'},f.tipSplit)),
  ...(before||vendorSetting('quote')!=='on'?[]:[el('div',{class:'rough-column rough-pay-rule rough-pay-exception'},el('h3',{},'見積書で金額を直した場合',el('span',{class:'rough-pay-badge',text:'例外'})),help('写真・動画を見て、予約フォームの金額から見積書で金額を直した場合だけ、この流れになります。'),el('ol',{class:'rough-pay-steps rough-pay-flow'},
   payStep(1,'お客様へ、見積書と、日時・金額の確認が自動送信',false,help('見積書（PDF）を添付したメールの直後に、「こちらの内容でよろしいですか？」のメールが届きます。お客様の返事の期日は、下の「他の日時を提案した場合」と同じです。'),mails['quote-yes'].node),
   payStep(2,'お客様の「はい」の後、予約が自動で確定',false,help('上の手順2と同じメールが届きます。'))))]),
  el('div',{class:'rough-column rough-pay-rule rough-pay-exception'},el('h3',{},'他の日時を提案した場合',el('span',{class:'rough-pay-badge',text:'例外'})),help('お客様が提示した候補の日時以外を、予約一覧で提案した場合（「他の日時を提案」や「日時を変更」で希望にない日時を選んだ場合）のみ、この流れになります。'),el('ol',{class:'rough-pay-steps rough-pay-flow'},
   payStep(1,'お客様へ、日時の確認が自動送信',false,help('お客様に届くメールは、予約一覧で選んだ「理由」で変わります（お客様の都合は「日時の確認（お客様のご依頼）」、事業所の都合は「日時の確認」）。'),f.reply,ex(replyExample),mails['date-ask']?.node,mails['date-confirm'].node),
   payStep(2,'お客様の「はい」の後、'+(before?'決済リンクが自動送信':'予約が自動で確定'),false,help(before?'この後は上の手順2・手順3と同じです。':'上の手順2と同じメールが届きます。')))),el('div',{class:'root-setting-actions'},cancel,save,status));
 draw();let saved=formState(rules);const dirty=()=>rules.isConnected&&formState(rules)!==saved;unsaved.add(dirty);
 return {node:rules,dirty,reset:()=>{reset();status.textContent='';}};
}
// Dates as every mail writes them: 12月14日（月）10:00, the same as the bookings screen.
const dateOnly=d=>(d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）';
const deadline=d=>dateOnly(d)+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');
function paymentsPanel(initialTab,templatesHref){
 const connect=el('section',{'data-tab':'connect'}),rules=payRulesPanel(templatesHref);
 payPicked=payCurrent()?.key||payPicked;
 const draw=()=>{const focus=document.activeElement?.dataset?.payFocus;
  connect.replaceChildren(help('接続すると、スキマくんから送った決済リンクの支払い状況が、その予約に自動で反映されます。店頭のカード端末・現金・銀行振込の分は、予約に手で記録します。'),payBySteps(draw));
  if(focus)connect.querySelector('[data-pay-focus="'+focus+'"]')?.focus({preventScroll:true});};
 draw();
 const tabs=[['connect','決済会社との接続',connect],['rules','支払いのルール',rules.node]];
 const nav=el('nav',{class:'policy-tabs rough-tabs',role:'tablist','aria-label':'決済と請求の分類'});
 const show=key=>{for(const [k,,n] of tabs)n.hidden=k!==key;nav.querySelectorAll('button').forEach(b=>{const on=b.dataset.tab===key;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});};
 const open=async key=>{if(rules.node.hidden||key==='rules'||!rules.dirty()){show(key);return;}if(!await askLeave('保存せずに、別のタブへ移りますか？'))return;rules.reset();show(key);};
 nav.append(...tabs.map(([key,label])=>button(label,()=>open(key),{role:'tab','data-tab':key})));
 show(initialTab);
 return el('article',{class:'root-setting-panel rough-surface rough-company rough-services rough-payments','data-setting-panel':'payments'},
  ...pageHead('決済と請求','次の内容を設定します。\n・お使いの決済会社との接続\n'+(payTiming()==='deposit'?'・一部入金の額\n':'')+(takesUpfront()?'・お客様の決済と返事の期日':'・お客様の返事の期日')+'\n\nお客様へのメールは、すべて自動で送信されます。'),nav,connect,rules.node);
}

export function field(label,control,width,help,tip=''){
 control=dressed(control,label);const error=el('p',{class:'rough-field-error',role:'alert',hidden:true}),name=el('label',{text:label});
 // tip: a note behind a ⓘ beside the label, next to it rather than inside it so a tap does not move into the input.
 const box=el('div',{class:'root-setting-field','data-field':label,style:'--field-width:'+width+'px'},tip?el('div',{class:'rough-field-head'},name,infoTip(tip,label+'の説明')):name,control,help||null,error);
 // A date that does not exist, still written there, is said before anything else.
 box.setError=text=>{text=wrongSay(box)||text;error.textContent=text||'';error.hidden=!text;control.classList?.toggle('is-invalid',!!text);control.querySelector?.('input')?.classList.toggle('is-invalid',!!text);};
 return box;
}
const input=(value,attrs={})=>{const x=el('input',{type:'text',...attrs});x.value=value;return x;};
// choice: a fixed short set, shown as a switch when it fits (rough-switch.js). pickFrom: what the vendor adds to (signatures,
// accounts) or a table's cell; it stays a list, so it never outgrows its place.
function pickFrom(options,value){const s=el('select',{},options.map(([v,label])=>el('option',{value:v},label)));s.value=value;return s;}
const choice=(options,value)=>sw(pickFrom(options,value));
const sub=(title,action=null)=>el('div',{class:'rough-sub'},el('div',{class:'rough-sub-inner'},el('h3',{text:title}),action));
const help=text=>el('p',{class:'root-setting-help',text});
const linkNote=companyHref=>el('div',{class:'rough-link-note'},icon('link'),el('p',{text:LINK_NOTE}),el('a',{href:companyHref,class:'rough-link-button'},icon('building'),' 会社情報を開く'));
const editButton=(label,action)=>button(icon('edit'),action,{class:'rough-icon-button',title:label,'aria-label':label});
const deleteButton=(label,action)=>button(icon('trash'),action,{class:'rough-icon-button rough-icon-delete',title:label,'aria-label':label});
// Rows that cannot be deleted keep an empty slot so the edit icons stay in line.
const rowActions=(edit,remove=null)=>el('div',{class:'rough-actions'},edit,remove||el('span',{class:'rough-icon-slot','aria-hidden':'true'}));
const addButton=(label,action)=>button([icon('plus'),' '+label],action,{class:'primary'});
function listTable(head,rows,empty,cls=''){
 return el('div',{class:'rough-column'},el('table',{class:'root-settings-table rough-holiday-table '+cls},el('thead',{},el('tr',{},head.map(t=>el('th',{text:t})))),el('tbody',{},rows.length?rows:el('tr',{},el('td',{colspan:head.length,class:'root-empty',text:empty})))));
}

function companyPanel(hrefFor,signaturesHref,initialTab='basic'){
 const c=state.company,h=state.hours,k=intake();
 const name=input(c.name,{maxlength:'120'}),phone=input(c.phone,{inputmode:'tel'}),email=input(c.email,{type:'email'}),address=el('textarea',{rows:'3'}),url=input(c.url,{type:'url',placeholder:'https://'});address.value=c.address;
 const tz=choice(TIMEZONES,c.timezone),currency=choice(CURRENCIES,c.currency),tzHelp=help('');
 const abn=input(c.abn||'',{inputmode:'numeric',maxlength:'14',placeholder:'11桁の数字'}),gst=choice([['yes','申請している'],['no','申請していない']],c.gst?'yes':'no');
 const abnDigits=()=>abn.value.replace(/\s/g,'');
 const showTz=()=>tzHelp.textContent=TIMEZONES.find(([v])=>v===tz.value)[2];tz.addEventListener('change',showTz);showTz();
 const start=input(h.start,{type:'time',step:'300'}),end=input(h.end,{type:'time',step:'300'});
 const limit=countBox(k.limit,'同じ時間帯に受ける予約',{empty:'',unit:'件まで',max:99}),gap=countBox(k.gap,'作業完了から次の予約まで',{empty:'',unit:'分',max:180}),within=(box,min,max)=>/^\d+$/.test(box.value)&&+box.value>=min&&+box.value<=max;
 const step=choice([['15','15分'],['30','30分'],['60','1時間']],String(k.step)),lead=choice([0,1,2,3,5,7].map(n=>[String(n),n?n+'営業日後から':'当日から']),String(k.lead));lead.style.height='40px';
 const f={name:field('会社名',name,600),phone:field('電話番号',phone,292),email:field('メールアドレス',email,292),address:field('住所',address,600),url:field('ウェブサイトURL',url,600),tz:field('タイムゾーン',tz,292,tzHelp),currency:field('通貨',currency,292),abn:field('ABN（事業者番号）',abn,292,null,'入れると、見積書・請求書・領収書の発行者情報に載ります。\nオーストラリアでは、GST抜きで75ドル以上の取引の領収書に事業所のABNが要るため、必須です。'),
  gst:field('GST（消費税）の申請',gst,292,null,'GSTを除いた売上が75,000ドル以上になると、21日以内に税務署（ATO）への申請が必要です。\n売上は「今月と前の11か月」か「今月と次の11か月の見込み」で数えます。\n少なくても、自分から申請できます。\n\n・申請している：請求書と領収書の見出しに「Tax invoice」が付き、書類にGSTの金額が載ります。\n・申請していない：書類に「GST込み」と書きません。'),start:field('営業開始',start,140),end:field('営業終了',end,140),
  limit:field('同じ時間帯に受ける予約',limit.node,292,null,'同じ時間に、予約を何件まで受けるかの数です。\n\n① 件数を入れます。\n② 「会社情報を保存」を押します。\n\nその件数の予約が入った時間は、自動で満了になります。\n予約フォームでは選べなくなります。\n予約が減ると、自動で受付に戻ります。\n決まっている予約は変わりません。\n\n・数える予約：日時を確定した予約・追加の日時・下見\n・数えない予約：お客様の返事待ち・取り消した予約\n\nすぐに止めたい時は、予約スケジュールの「受付中」から満了にできます。'),
  gap:field('作業完了から次の予約まで',gap.node,292,null,'作業が終わってから、次の予約を受けるまでにあける時間です。\n片付けの延びと、次のお客様までの移動のためにあけます。\n\n① 分の数を入れます（0分から180分まで）。\n② 「会社情報を保存」を押します。\n\n・30分の時：9:00〜11:00の予約なら、次に受けられるのは11:30からです。\n・到着が20分遅れた時：次に受けられるのは11:50からです。\n\n空いた最初の時刻は、10分単位にそろえて出します（12:52なら12:50、11:28なら11:30）。'),
  step:field('予約フォームの時刻の間隔',step,292,null,'お客様が選べる始まりの時刻を、何分ごとに出すかです。\n営業時間の始まりから、この間隔で並びます。\n\n① 間隔を選びます。\n② 「会社情報を保存」を押します。\n\n・30分の時：9:00・9:30・10:00…\n・1時間の時：9:00・10:00・11:00…\n\n前の予約が終わって空いた最初の時刻は、この間隔に関係なく出ます。'),
  lead:field('予約を受ける最短の日',lead,292,null,'予約フォームで、お客様がいつの日から選べるかです。\n準備の時間が要る時は、先の日からにします。\n\n① 日を選びます。\n② 「会社情報を保存」を押します。\n\n・当日から：今日の空いている時刻も選べます。\n・1営業日後から：今日は選べず、次の営業日から選べます。\n\n定休日と臨時休業は、営業日に数えません。\n業者が自分で日時を決める時は、この設定に関係なく選べます。')};
 for(const [box,node,min,max] of [[limit,f.limit,1,99],[gap,f.gap,0,180]])box.input.addEventListener('input',()=>{if(within(box,min,max))node.setError('');});
 const status=el('span',{role:'status',class:'rough-saved'});
 const check=()=>{
  const e={limit:!within(limit,1,99)&&'1〜99の数字を入力してください。',gap:!within(gap,0,180)&&'0〜180の数字を入力してください。',name:!name.value.trim()&&'会社名を入力してください。',phone:!phone.value.trim()&&'電話番号を入力してください。',email:!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())&&'メールアドレスの形式を確認してください。',address:!address.value.trim()&&'住所を入力してください。',start:!start.value&&'営業開始を入力してください。',end:(!end.value&&'営業終了を入力してください。')||(start.value&&end.value&&start.value>=end.value&&'営業開始より後の時刻にしてください。'),url:url.value.trim()&&!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(url.value.trim())&&'https:// から入力してください。',
   abn:(!abnDigits()&&'ABNを入力してください。')||(!/^\d{11}$/.test(abnDigits())&&'ABNは11桁の数字で入力してください。')};
  for(const [k,box] of Object.entries(f))box.setError(e[k]||'');
  const first=Object.keys(e).find(k=>e[k]);if(first)f[first].querySelector('input,textarea,select')?.focus();
  return !first;
 };
 const saveButton=button([icon('save'),' 会社情報を保存'],()=>{status.textContent='';if(!check())return;
  Object.assign(state.company,{name:name.value.trim(),phone:phone.value.trim(),email:email.value.trim(),address:address.value.trim(),url:url.value.trim(),timezone:tz.value,currency:currency.value,abn:abnDigits().replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/,'$1 $2 $3 $4'),gst:gst.value==='yes'});abn.value=state.company.abn;Object.assign(state.hours,{start:start.value,end:end.value});Object.assign(state.intake,{limit:+limit.value,gap:+gap.value,step:+step.value,lead:+lead.value});
  saved=formState(basic);drawReflect();status.textContent='✓ 保存しました（メール署名・発行者情報・予約フォームにも反映されます）';},{class:'primary'});
 const reset=()=>{name.value=c.name;phone.value=c.phone;email.value=c.email;address.value=c.address;url.value=c.url;tz.value=c.timezone;currency.value=c.currency;abn.value=c.abn||'';gst.value=c.gst?'yes':'no';showTz();start.value=h.start;end.value=h.end;{const k=intake();limit.value=k.limit;gap.value=k.gap;step.value=String(k.step);lead.value=String(k.lead);}for(const box of Object.values(f))box.setError('');};
 const cancelButton=button('キャンセル',async()=>{const changed=dirty();if(!await askLeave(changed?'保存せずに、入力を元に戻しますか？':'入力をやめますか？',changed))return;reset();status.textContent=changed?'入力を元に戻しました':'';});
 // Three in-page tabs (spec: up to 3 tabs), styled like the existing 請求ルール
 // tabs. Each tab has one save behaviour: the form tab saves with its button,
 // the holiday tab confirms each row in its dialog, the last tab only shows.
 const basic=el('section',{'data-tab':'basic'},
  el('div',{class:'rough-column'},f.name,el('div',{class:'root-setting-row'},f.phone,f.email),f.address,
   el('div',{class:'root-setting-row rough-hours'},f.start,el('span',{class:'rough-range-mark',text:'〜'}),f.end),el('div',{class:'root-setting-row'},f.limit,f.lead),el('div',{class:'root-setting-row'},f.gap,f.step),
   f.url,el('div',{class:'root-setting-row'},f.tz,f.currency),el('div',{class:'root-setting-row'},f.abn,f.gst)),
  el('div',{class:'root-setting-actions'},cancelButton,saveButton,status));
 let saved=formState(basic);const dirty=()=>basic.isConnected&&formState(basic)!==saved;unsaved.add(dirty);
 const holidays=el('section',{'data-tab':'holidays'});
 const redraw=()=>holidays.replaceChildren(help('定休日と臨時休業は、追加・編集画面の「保存」で、その場で確定します。休業日は予約フォームで選べなくなります。'),el('div',{class:'rough-two-col'},...holidaySections(redraw)));redraw();
 const reflect=el('section',{'data-tab':'reflect'});
 const tabs=[['basic','基本情報',basic],['holidays','休日',holidays],['reflect','反映先',reflect]];
 const nav=el('nav',{class:'policy-tabs rough-tabs',role:'tablist','aria-label':'会社情報の分類'});
 const show=key=>{for(const [k,,node] of tabs)node.hidden=k!==key;nav.querySelectorAll('button').forEach(b=>{const on=b.dataset.tab===key;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});};
 const openTab=async key=>{if(basic.hidden||key==='basic'||!dirty()){show(key);return;}if(!await askLeave('保存せずに、別のタブへ移りますか？'))return;reset();status.textContent='';show(key);};
 nav.append(...tabs.map(([key,label])=>button(label,()=>openTab(key),{role:'tab','data-tab':key})));
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'company'},
  ...pageHead('会社情報','会社の基本情報・営業時間・休日を設定します。'),nav,basic,holidays,reflect);
 const actionFor=r=>r.action==='signatures'?el('a',{href:signaturesHref,class:'rough-row-button rough-row-anchor rough-side','aria-label':'署名・発行者情報を開く'},'開く'):button('確認',()=>r.action==='calendar'?calendarDialog():documentDialog(r.key),{class:'rough-row-button rough-side'});
 // Drawn again on each save: 調整書 is a place only while the GST is applied for.
 const drawReflect=()=>reflect.replaceChildren(help('保存した会社情報は、次の場所に自動で反映されます。'),
  // Two-line rows (name over place) and item chips keep each row readable
  // when labels get longer, e.g. after translation.
  listTable(['反映先','使われる項目',''],REFLECTIONS.filter(r=>r.key!=='adjust'||gstIncluded()).map(r=>el('tr',{'data-reflection':r.key},
   el('td',{},el('div',{class:'rough-strong',text:r.label}),el('div',{class:'rough-muted-cell',text:r.where()})),
   el('td',{},el('div',{class:'rough-chips'},r.uses.map(t=>el('span',{class:'rough-chip',text:t}))),r.note?el('div',{class:'rough-muted-cell rough-chip-note',text:r.note}):''),
   el('td',{class:'rough-action-cell'},actionFor(r)))),'反映先はありません。','rough-reflection-table'));
 drawReflect();show(initialTab);
 return panel;
}

function holidaySections(redraw){
 return [el('div',{class:'rough-col'},sub('定休日',addButton('定休日を追加',()=>regularDialog(null,redraw))),
  listTable(['くり返し',''],state.regular.map(r=>el('tr',{},el('td',{text:ruleText(r)}),el('td',{},rowActions(editButton('定休日を編集',()=>regularDialog(r,redraw)),deleteButton('定休日を削除',()=>deleteRegular(r,redraw)))))),'定休日は未設定です。「定休日を追加」から登録してください。')),
  el('div',{class:'rough-col'},sub('臨時休業',addButton('臨時休業を追加',()=>closureDialog(null,redraw))),
  listTable(['期間',''],[...state.closures].sort((a,b)=>a.from.localeCompare(b.from)).map(x=>el('tr',{},el('td',{text:closureText(x)}),el('td',{},rowActions(editButton('臨時休業を編集',()=>closureDialog(x,redraw)),deleteButton('臨時休業を削除',()=>deleteClosure(x,redraw)))))),'臨時休業は未設定です。「臨時休業を追加」から登録してください。'))];
}

function signaturesPanel(companyHref){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'signatures'});
 const draw=()=>{
  const sigRows=state.signatures.map(s=>{const used=usersOf(s);return el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:s.name}),s.standard?el('span',{class:'rough-tag',text:'標準'}):null),el('td',{text:used.length?used.map(([,l])=>l).join('・'):'使われていません'}),el('td',{},rowActions(editButton(s.name+'を編集',()=>signatureDialog(s,draw)),s.standard?null:deleteButton(s.name+'を削除',()=>deleteSignature(s,draw)))));});
  const typeRows=mailTypes().map(([type,label])=>{const sel=pickFrom(state.signatures.map(s=>[s.id,s.name]),signatureOf(type).id);sel.setAttribute('aria-label',label+'で使う署名');sel.addEventListener('change',async()=>{const now=signatureOf(type),next=state.signatures.find(s=>s.id===sel.value);if(!await askChange('「'+label+'」の署名を「'+next.name+'」に変えますか？')){sel.value=now.id;return;}state.mailSignature[type]=next.id;toast('「'+label+'」の署名を「'+signatureOf(type).name+'」に変更しました');draw();});return el('tr',{},el('td',{text:label}),el('td',{},sel),el('td',{},button('確認',()=>mailPreviewDialog(type),{class:'rough-row-button rough-side'})));});
  const issuerRows=ISSUER_FIELDS.map(([key,label])=>{const source=COMPANY_FIELDS.find(([k])=>k===key)[1];return el('tr',{},el('td',{text:label}),el('td',{},linked(state.company[key]||'（未入力）','会社情報の「'+source+'」')),el('td',{class:'rough-muted-cell',text:'会社情報の「'+source+'」'}));});
  panel.replaceChildren(
   ...pageHead('署名・発行者情報','次の2つを確認・設定します。\n・メール署名：お客様に送るメールの最後に付きます。\n・発行者情報：見積書・請求書などのPDFに載ります。'),
   linkNote(companyHref),
   sub('メール署名',addButton('署名を追加',()=>signatureDialog(null,draw))),
   help('メールの本文の最後に自動で付きます。差出人は、どのスタッフが送っても会社の共通メールアドレスです。'),
   listTable(['署名の名前','使っているメール',''],sigRows,'署名はありません。','rough-sig-table'),
   sub('メールの種類ごとの署名'),
   help('送るメールの種類は、スキマくんの機能に合わせて自動で並びます。新しい種類が増えたときは「標準の署名」が入ります。署名を選ぶと、確認のあとに切り替わります。'),
   listTable(['メールの種類','使う署名',''],typeRows,'メールの種類はありません。','rough-type-table'),
   sub('発行者情報'),
   help('見積書・請求書のPDFの右上に載る、発行する側の情報です。会社情報の値をそのまま使うので、この画面では編集しません。変更は会社情報で行います。'),
   listTable(['PDFに載る項目','今の内容','元になる項目'],issuerRows,'項目はありません。','rough-issuer-table'),
   el('div',{class:'rough-column'},el('div',{class:'rough-toolbar'},...usedDocuments().map(([key,label])=>button([icon('file-invoice'),' '+label+'のPDFを確認'],()=>documentDialog(key),{class:'rough-side'})))),
   help('タイムゾーンは発行日の基準、通貨は金額の表示に使います（会社情報の設定）。'));
 };
 draw();
 return panel;
}

function usersPanel(usersHref){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'users'});
 const draw=()=>{
  const used=STAFF.length;
  const roleRows=ROLES.map(r=>el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:r.name})),el('td',{},el('span',{class:'rough-tag'+(r.tier==='管理者権限'?' rough-tag-admin':''),text:r.tier})),el('td',{text:peopleIn(r)+'人'}),el('td',{},editButton(r.name+'が使える機能を編集',()=>roleDialog(r,draw)))));
  const head=['機能',...ROLES.map(r=>r.name)];
  const matrix=ACCESS_SECTIONS.map(([key,label])=>el('tr',{},el('td',{},label,FIXED[key]?el('span',{class:'rough-lock',title:FIXED[key].reason},icon('lock')):null),...ROLES.map(r=>{const v=accessOf(r,key);return el('td',{class:'rough-level rough-level-'+v,text:LEVEL_MARK[v]});})));
  const deptRows=state.departments.map(d=>el('tr',{},el('td',{text:d.name}),el('td',{},rowActions(editButton(d.name+'を編集',()=>departmentDialog(d,draw)),deleteButton(d.name+'を削除',()=>deleteDepartment(d,draw))))));
  panel.replaceChildren(
   ...pageHead('利用者と権限','役割ごとに使える機能と、部署の一覧を決めます。'),
   el('div',{class:'rough-link-note'},icon('info-circle'),el('p',{text:'スタッフ一人ひとりの追加・変更と、その人の役割・部署の選択は「スタッフとチーム」で行います。この画面では、役割ごとに「どこまで使えるか」の大枠を決めます。'}),el('a',{href:usersHref,class:'rough-link-button'},icon('user-tie'),' スタッフとチームを開く')),
   sub('役割'),
   help('役割は3つです。会社管理者は管理者権限、顧客対応と担当スタッフは一般スタッフです。使える機能を変えると、その役割の全員にすぐ反映されます。'),
   listTable(['役割','権限','人数',''],roleRows,'役割はありません。'),
   sub('役割ごとに使える機能'),
   help('「見る」＝見るだけ、「変更」＝登録・変更まで、「削除」＝削除まで、「－」＝使えない。「－」の機能はそのスタッフの画面に表示されず、「見る」の機能では追加・編集・削除のボタンが表示されません。鍵の付いた機能は変えられません。契約で使っていない機能はここに出ません。'),
   listTable(head,matrix,'機能はありません。','rough-matrix-table'),
   sub('部署',addButton('部署を追加',()=>departmentDialog(null,draw))),
   help('スタッフの所属を表します。どの部署に入るかは「スタッフとチーム」で選びます。'),
   listTable(['部署名',''],deptRows,'部署は未登録です。'),
   sub('登録できるスタッフの人数'),
   el('div',{class:'rough-column'},el('div',{class:'rough-seat'},el('strong',{text:'利用中 '+used+'人'}),el('span',{text:'基本枠 '+SEATS.base+'人（オーナーを含む）・追加枠 '+Math.max(0,used-SEATS.base)+'人'})),help('6人目からは追加枠です。追加のご相談は担当エンジニアへメール等でご連絡ください。')));
 };
 draw();
 return panel;
}
function roleDialog(role,redraw){
 if(role.id==='company_admin'){roughDialog('会社管理者が使える機能',el('div',{},help(role.note),help('会社管理者が使える機能は変えられません。誤って全員が設定を変えられなくなることを防ぐためです。')),{});return;}
 const selects={};
 const rows=ACCESS_SECTIONS.map(([key,label])=>{const fixed=FIXED[key];const sel=pickFrom(LEVELS,accessOf(role,key));sel.disabled=!!fixed;selects[key]=sel;return el('tr',{},el('td',{},label,fixed?infoTip(fixed.reason,label+'の説明'):null),el('td',{},sel));});
 const body=el('div',{},el('table',{class:'root-settings-table rough-role-table'},el('thead',{},el('tr',{},el('th',{text:'機能'}),el('th',{text:'使える範囲'}))),el('tbody',{},rows)));
 roughDialog(role.name+'が使える機能を編集',body,{width:640,tip:role.name+'（'+role.tier+'）がどこまで使えるかを、機能ごとに選びます。',onSave(){state.roleAccess[role.id]=Object.fromEntries(Object.entries(selects).filter(([k])=>!FIXED[k]).map(([k,s])=>[k,s.value]));redraw();toast(role.name+'が使える機能を変更しました');}});
}
function departmentDialog(dept,redraw){
 const name=input(dept?.name||'',{maxlength:'40',placeholder:'例：営業部'});
 roughDialog(dept?'部署を編集':'部署を追加',el('div',{class:'rough-form'},field('部署名',name,600)),{width:440,saveLabel:dept?'保存':'追加',onSave(){const v=name.value.trim();if(!v)return '部署名を入力してください。';if(state.departments.some(d=>d!==dept&&d.name===v))return '同じ名前の部署があります。';if(dept)dept.name=v;else state.departments.push({id:'d'+state.nextId++,name:v});redraw();toast(dept?'部署を変更しました':'部署を追加しました');}});
}
async function deleteDepartment(d,redraw){if(!await askDelete(d.name,'所属しているスタッフは「部署なし」になります。',null,'部署'))return;state.departments=state.departments.filter(x=>x!==d);redraw();toast('部署を削除しました');}

// 依頼の整理 (Jobber's Request automations: Automatically archive requests, Settings › Automations; help.getjobber.com/en/articles/
// automations/ and productupdates.getjobber.com 2026-03-17: 90 days at first, the days can be changed). A request whose date is
// not decided, with no quote and no 下見 to come, is put away that many days after it came in. Turned off, nothing is put away.
// 返事のない見積もり (Jobber's Automatically archive quotes: a quote still awaiting response that many days after it was sent):
// 14 days at first, as ServiceM8 takes a quote waiting for approval out of its queue after two weeks
// (https://support.servicem8.com/hc/en-us/articles/210712646-Managing-quotes-with-queues ); Jobber's help gives no first value.
state.requests={auto:'on',days:'90',quoteAuto:'on',quoteDays:'14'};
// 到着の時間帯 (Jobber's Arrival windows, Work Settings: None, 15 or 30 minutes, 1 to 4 hours; None at first; the window starts
// at the visit's time, as Jobber's "Add window after start time"): one for the company. The mails that tell the visit's time
// (予約確定のお知らせ・予約日時の前のお知らせ・日時の変更 …) say 「12月14日（月）9:00〜11:00」; the calendar keeps the
// start time. https://help.getjobber.com/hc/en-us/articles/13004689565463-Arrival-Windows
state.arrival={mins:'0'};
export const ARRIVAL_CHOICES=[['0','なし'],['15','15分'],['30','30分'],['60','1時間'],['120','2時間'],['180','3時間'],['240','4時間']];
export const arrivalMins=()=>Number(state.arrival?.mins)||0;
export const arrivalName=()=>ARRIVAL_CHOICES.find(([v])=>Number(v)===arrivalMins())?.[1]||'なし';
// The visit's time as a mail tells it: with a window, 「…9:00〜11:00」; else the time as it is.
export const withArrival=(text,t)=>{const m=arrivalMins();if(!m||t==null||!text||String(t).slice(11,16)==='00:00')return text;const e=new Date(+new Date(t)+m*6e4);return text+'〜'+e.getHours()+':'+String(e.getMinutes()).padStart(2,'0');};
export const requestArchive=()=>({on:state.requests.auto==='on',days:Number(state.requests.days)||90,quoteOn:(state.requests.quoteAuto??'on')==='on',quoteDays:Number(state.requests.quoteDays)||14});
const REQUEST_TIP='日時未確定のまま古くなった依頼を、予約一覧から外して、自動でアーカイブします。\nアーカイブするのは、見積書を付けておらず、下見の予定もない依頼だけです。\n\nアーカイブした後は、予約一覧の対応状況「アーカイブ済み」で見られます。\n「アーカイブから戻す」を押すと、一覧に戻ります（戻した依頼は、もう自動ではアーカイブしません）。\n\n予約のページの「アーカイブ」で、日数を待たずに手でアーカイブすることもできます。';
const QUOTE_ARCHIVE_TIP='見積書を付けて日時を提案し、お客様の「はい」を待ったままの予約を、予約一覧から外して、自動でアーカイブします。\n数えるのは、見積書を付けたメールを送った時からです。\n\n・お客様が「変更を頼む」を押した見積もりは、アーカイブしません（見積書を直して送るのを待っています）。\n・アーカイブした後は、予約一覧の対応状況「アーカイブ済み」で見られ、「アーカイブから戻す」で戻せます。\n・戻した後に見積書を送り直すと、そこからまた数えます。\n\nアーカイブしても、お客様にはメールを送りません。';
function requestsPanel(){
 const r=state.requests,auto=choice([['on','アーカイブする'],['off','しない']],r.auto),days=input(r.days,{inputmode:'numeric',maxlength:'3'});
 const qAuto=choice([['on','アーカイブする'],['off','しない']],r.quoteAuto??'on'),qDays=input(r.quoteDays??'14',{inputmode:'numeric',maxlength:'3'}),quotes=vendorSetting('quote')==='on';
 const fAuto=field('古い依頼を自動でアーカイブ',auto,292,null,REQUEST_TIP),fDays=field('受付からの日数',days,292,null,'1〜365日で決めます。初めは90日です。');
 const fqAuto=field('返事のない見積もりを自動でアーカイブ',qAuto,292,null,QUOTE_ARCHIVE_TIP),fqDays=field('見積書を送ってからの日数',qDays,292,null,'1〜365日で決めます。初めは14日です。');
 const sync=()=>{fDays.hidden=auto.value!=='on';fqDays.hidden=qAuto.value!=='on';};auto.addEventListener('change',sync);qAuto.addEventListener('change',sync);sync();
 const status=el('span',{role:'status',class:'rough-saved'}),form=el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fAuto,fDays),quotes?el('div',{class:'root-setting-row'},fqAuto,fqDays):null);
 const ok=v=>/^[0-9]+$/.test(v)&&Number(v)>=1&&Number(v)<=365;
 const save=button([icon('save'),' 依頼の整理を保存'],()=>{status.textContent='';fDays.setError('');fqDays.setError('');const v=days.value.trim(),q=qDays.value.trim();
  if(auto.value==='on'&&!ok(v)){fDays.setError('1〜365の数字を入力してください。');days.focus();return;}
  if(quotes&&qAuto.value==='on'&&!ok(q)){fqDays.setError('1〜365の数字を入力してください。');qDays.focus();return;}
  Object.assign(r,{auto:auto.value,...(auto.value==='on'?{days:String(Number(v))}:{}),...(quotes?{quoteAuto:qAuto.value,...(qAuto.value==='on'?{quoteDays:String(Number(q))}:{})}:{})});reset();saved=formState(form);status.textContent='✓ 保存しました';},{class:'primary'});
 const reset=()=>{auto.value=r.auto;days.value=r.days;qAuto.value=r.quoteAuto??'on';qDays.value=r.quoteDays??'14';fDays.setError('');fqDays.setError('');sync();};
 const cancel=button('キャンセル',async()=>{const changed=dirty();if(!await askLeave(changed?'保存せずに、入力を元に戻しますか？':'入力をやめますか？',changed))return;reset();status.textContent=changed?'入力を元に戻しました':'';});
 let saved=formState(form);const dirty=()=>form.isConnected&&formState(form)!==saved;unsaved.add(dirty);
 return el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'requests'},...pageHead('依頼の整理','次の物を、予約一覧から外して、自動でアーカイブします。\n・日時未確定のまま古くなった依頼'+(quotes?'\n・お返事のない見積もり':'')),
  form,el('div',{class:'root-setting-actions'},cancel,save,status));
}

// 追加の項目 (Jobber's Custom fields, help.getjobber.com/en/articles/custom-fields/): the vendor's own fields, each with a name, a
// value type (True/False, Numeric, Area, Drop Down, Text) that cannot be changed once made, what it applies to and an optional
// default value for new items. Internal: only the company's own people see them. Deleting one takes its values away too
// (Jobber: it cannot be reversed). Ours apply to 予約 (shown in 受付 of the booking page, filled in there) or 顧客.
export const FIELD_TYPES=[['bool','はい・いいえ'],['number','数字'],['area','面積'],['select','選択肢から選ぶ'],['text','文字']];
const FIELD_TO=[['booking','予約'],['customer','顧客']];
state.fields=[
 {id:'cf1',name:'駐車場',type:'select',options:['建物の前に停められる','近くのパーキング','停められない'],to:'booking',value:''},
 {id:'cf2',name:'エレベーター',type:'select',options:['あり','なし'],to:'booking',value:''},
 {id:'cf4',name:'鍵の預かり',type:'select',options:['預かっている','預かっていない'],to:'customer',value:''}];
// The fields of 予約 or 顧客 in use, in the order set here (to: 'booking' | 'customer'): those a new item gets and a form asks.
export const customFields=to=>state.fields.filter(f=>f.to===to&&!f.archived);
// The fields one item shows (Jobber: an archived field stops appearing on new items but stays on the items made before it was
// archived). since: when the item was made (a booking's 受付, a customer's first booking).
export const fieldsFor=(to,since)=>state.fields.filter(f=>f.to===to&&(!f.archived||since!=null&&since<f.archived.t));
const typeName=t=>FIELD_TYPES.find(([k])=>k===t)[1];
const blank=v=>v==null||v===''||typeof v==='object'&&!(v.l>0&&v.w>0);
// A value as text ('' when none). Area: length × width in metres, and the square metres.
export const fieldText=(f,v)=>{if(blank(v))return '';if(f.type==='bool')return v==='yes'?'はい':'いいえ';
 if(f.type==='area')return v.l+' × '+v.w+' m（'+Math.round(v.l*v.w*100)/100+' ㎡）';return String(v);};
// The control for one field's value: {node, read() → the value or '' , check() → a mistake or ''}.
export function fieldControl(f,v){
 if(f.type==='bool'){const x=el('input',{type:'checkbox','aria-label':f.name});x.checked=v==='yes';return {node:el('label',{class:'rough-check rough-cf-bool'},x,el('span',{text:'はい'})),read:()=>x.checked?'yes':'no',check:()=>''};}
 if(f.type==='select'){const x=el('select',{'aria-label':f.name},el('option',{value:''},'選んでください'),(f.options||[]).map(o=>el('option',{value:o},o)));x.value=(f.options||[]).includes(v)?v:'';return {node:x,read:()=>x.value,check:()=>''};}
 if(f.type==='area'){const num=(n,name)=>{const x=el('input',{type:'number',min:'0',step:'0.01','aria-label':f.name+'の'+name,style:'width:96px'});x.value=v&&typeof v==='object'?String(v[n]):'';return x;};
  const l=num('l','縦（m）'),w=num('w','横（m）');
  return {node:el('div',{class:'rough-unit'},l,el('span',{text:'×'}),w,el('span',{text:'m'})),read:()=>l.value===''&&w.value===''?'':{l:Number(l.value),w:Number(w.value)},
   check:()=>l.value===''&&w.value===''?'':!(Number(l.value)>0&&Number(w.value)>0)?'縦と横を、0より大きい数字で入れてください。':''};}
 const x=input(v==null?'':String(v),{maxlength:f.type==='number'?'12':'200',...(f.type==='number'?{inputmode:'decimal'}:{})});x.setAttribute('aria-label',f.name);
 return {node:x,read:()=>f.type==='number'&&x.value.trim()!==''?Number(x.value.trim()):x.value.trim(),check:()=>f.type==='number'&&x.value.trim()!==''&&!/^-?[0-9]+(\.[0-9]+)?$/.test(x.value.trim())?'数字を入れてください（例：3 または 2.5）。':''};
}
function fieldsPanel(){
 const panel=el('article',{class:'root-setting-panel rough-surface rough-company','data-setting-panel':'fields'});
 const draw=()=>{
  const archiveButton=f=>button(icon('box-archive'),()=>archiveField(f,draw),{class:'rough-icon-button',title:f.name+'をアーカイブ','aria-label':f.name+'をアーカイブ'});
  const rows=to=>customFields(to).map(f=>el('tr',{},el('td',{},clipText(f.name)),el('td',{text:typeName(f.type)}),el('td',{},clipText(fieldText(f,f.value)||'—')),el('td',{},el('div',{class:'rough-actions rough-cf-actions'},editButton(f.name+'を編集',()=>fieldDialog(f,to,draw)),archiveButton(f),deleteButton(f.name+'を削除',()=>deleteField(f,draw))))));
  // アーカイブ済みの項目 (Jobber: a collapsed Archived section under each heading, where a field is put back or deleted).
  const gone=to=>{const list=state.fields.filter(f=>f.to===to&&f.archived);if(!list.length)return '';
   return el('details',{class:'rough-cf-archived'},el('summary',{text:'アーカイブ済みの項目（'+list.length+'）'}),
    listTable(['名前','入力のしかた','アーカイブした日',''],list.map(f=>el('tr',{},el('td',{},clipText(f.name)),el('td',{text:typeName(f.type)}),el('td',{text:dayText(companyDay(f.archived.t))}),
     el('td',{},el('div',{class:'rough-actions rough-cf-actions'},button(icon('box-open'),()=>unarchiveField(f,draw),{class:'rough-icon-button',title:f.name+'を戻す','aria-label':f.name+'を戻す'}),deleteButton(f.name+'を削除',()=>deleteField(f,draw)))))),''));};
  panel.replaceChildren(...pageHead('追加の項目','予約や顧客に、自分たちで決めた項目を足します。\n見るのは社内の人だけで、お客様には見えません。'),
   sub('予約の項目',addButton('予約の項目を追加',()=>fieldDialog(null,'booking',draw))),
   help('予約のページの「受付」に、この順で出ます。中身は、予約のページの鉛筆から入れます。'),
   listTable(['名前','入力のしかた','最初から入る内容',''],rows('booking'),'予約の項目はありません。'),gone('booking'),
   sub('顧客の項目',addButton('顧客の項目を追加',()=>fieldDialog(null,'customer',draw))),
   help('お客様ごとに持つ項目です。'),
   listTable(['名前','入力のしかた','最初から入る内容',''],rows('customer'),'顧客の項目はありません。'),gone('customer'));
 };
 draw();
 return panel;
}
const FIELD_TIP='・名前：予約のページや顧客名簿に出る名前です。\n・入力のしかた：作った後は変えられません。\n・最初から入れておく内容：新しい予約（お客様）に、自動で入ります。空でもかまいません。\n\n面積は、縦と横の長さ（m）で入れます。\n\n項目を削除すると、入れた内容も消えます。元には戻せません。';
function fieldDialog(f,to,redraw){
 const name=input(f?.name||'',{maxlength:'40',placeholder:'例：駐車場'}),type=sw(pickFrom(FIELD_TYPES,f?.type||'text'),{'選択肢から選ぶ':'選択肢'});type.disabled=!!f;
 const options=el('textarea',{rows:4,'aria-label':'選択肢',placeholder:'1行に1つ'});options.value=(f?.options||[]).join('\n');
 const fName=field('名前',name,292),fType=field('入力のしかた',type,292),fOpts=field('選択肢（1行に1つ）',options,600),slot=el('div');
 let ctl=null;
 const shape=()=>({type:type.value,options:options.value.split('\n').map(x=>x.trim()).filter(Boolean),name:name.value.trim()||'最初から入れておく内容'});
 const paint=(v=ctl?ctl.read():f?.value??'')=>{fOpts.hidden=type.value!=='select';ctl=fieldControl(shape(),v);slot.replaceChildren(field('最初から入れておく内容（空でもよい）',ctl.node,600));};
 type.addEventListener('change',()=>paint(''));options.addEventListener('input',()=>{if(type.value==='select')paint();});paint();
 roughDialog(f?'項目を編集':(to==='booking'?'予約の項目を追加':'顧客の項目を追加'),el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},fName,fType),fOpts,slot),{tip:FIELD_TIP,saveLabel:f?'保存':'追加',onSave(){
  fName.setError('');fOpts.setError('');const v=name.value.trim(),x=shape();
  if(!v){fName.setError('名前を入れてください。');name.focus();return '入力を確認してください。';}
  if(state.fields.some(y=>y!==f&&y.to===to&&y.name===v)){fName.setError('同じ名前の項目があります。');name.focus();return '入力を確認してください。';}
  if(x.type==='select'&&x.options.length<2){fOpts.setError('選択肢を2つ以上入れてください。');options.focus();return '入力を確認してください。';}
  const bad=ctl.check();if(bad)return bad;
  const value=ctl.read(),kept={name:v,...(x.type==='select'?{options:x.options}:{}),value:x.type==='bool'&&value==='no'&&!f?'':value};
  if(f)Object.assign(f,kept);else state.fields.push({id:'cf'+state.nextId++,type:x.type,to,...kept});
  redraw();toast(f?'「'+v+'」を変更しました':'「'+v+'」を追加しました');}});
}
// The sample's clock (予約一覧's NOW: the sample's today at 18:00), so a field put away is later than the samples' bookings.
const SAMPLE_NOW=()=>+new Date(TODAY+'T18:00');
// アーカイブ (Jobber's Archive): the field leaves new items and the forms; the items made before keep it and its value.
const ARCHIVE_FIELD_TIP='アーカイブした項目は、これから作る予約（お客様）には出ません。\nアーカイブの前からある予約（お客様）には、入れた内容と一緒に残ります。\n\n「アーカイブ済みの項目」から、いつでも戻せます。\n内容ごと消したい時は、ゴミ箱で削除します（元に戻せません）。';
async function archiveField(f,redraw){
 if(!await confirmPopup('項目をアーカイブ',['「'+f.name+'」をアーカイブしますか？','これから作る'+(f.to==='booking'?'予約':'お客様')+'には出なくなります。'],{go:true,tip:ARCHIVE_FIELD_TIP}))return;
 f.archived={t:SAMPLE_NOW()};redraw();toast('「'+f.name+'」をアーカイブしました');}
function unarchiveField(f,redraw){delete f.archived;redraw();toast('「'+f.name+'」を戻しました');}
async function deleteField(f,redraw){if(!await askDelete(f.name,'この項目に入れた内容も消えます。',null,'追加の項目'))return;state.fields=state.fields.filter(x=>x!==f);redraw();toast('「'+f.name+'」を削除しました');}

// When a dialog opened by mouse closes, the browser returns focus to the
// button that opened it and may draw the keyboard focus ring there (after any
// key press inside the dialog). Mouse users should not see that ring;
// keyboard users keep it.
let lastInput='pointer';
document.addEventListener('pointerdown',()=>{lastInput='pointer';},true);
document.addEventListener('keydown',e=>{if(!e.isComposing)lastInput='key';},true);
const clearRing=byPointer=>{if(byPointer)setTimeout(()=>{const a=document.activeElement;if(a&&a!==document.body&&!a.closest('dialog'))a.blur();});};
// A line too long for the window breaks after 、 or 。, not in the middle of a phrase (2026-12-19 本人「段落と句読点が変」).
const clauses=text=>{const parts=String(text).split(/(?<=[、。？])(?=[^）」、。？])/);return parts.length>1?parts.map(t=>el('span',{class:'rough-clause',text:t})):String(text);};
// Small yes/no window used everywhere in settings, before deleting and before
// losing unsaved input. Esc, × and いいえ all mean "do nothing".
// はい is red when something is lost or cannot be undone (削除・解除・取り消し・返金・入力を捨てる);
// go: a plain yes with nothing lost (予約日時・割り当て・切り替え・何も変えずに閉じる) is blue.
// ok: a notice with one button of that name (nothing to choose), e.g. why a row cannot be deleted.
// Pressed again while the same question is up, it does not ask twice: the second press counts as いいえ.
export function confirmPopup(title,lines,{extra=null,tip='',left=null,go=false,ok=''}={}){
 if([...document.querySelectorAll('dialog.rough-confirm[open]')].some(x=>x.getAttribute('aria-label')===title))return Promise.resolve(false);
 return new Promise(resolve=>{
  const node=el('dialog',{class:'dialog root-settings-dialog rough-dialog rough-confirm',role:'alertdialog','aria-label':title});
  const byPointer=lastInput==='pointer';let done=false;
  // Answer at the click itself; the browser's close event can come a moment later.
  const finish=answer=>{if(done)return;done=true;node.close();node.remove();clearRing(byPointer);resolve(answer);};
  const no=ok?button(ok,()=>finish(true),{class:'rough-yes is-go'}):button('いいえ',()=>finish(false));
  if(left)node.classList.add('has-left');
  node.append(el('header',{},el('h2',{},title,tip?infoTip(tip,title+'の説明'):null)),el('div',{class:'dialog-body'},lines.map(text=>el('p',{},clauses(text))),extra),
   el('footer',{},left?el('span',{class:'rough-foot-left'},left):null,no,ok?null:button('はい',()=>finish(true),{class:'rough-yes'+(go?' is-go':'')})));
  node.addEventListener('close',()=>finish(false),{once:true});
  document.body.append(node);node.showModal();no.focus();
 });
}
export const askDelete=(name,note='',extra=null,what='')=>confirmPopup((what||'項目')+'を削除',['「'+name+'」を本当に削除しますか？','削除すると復元できません。',...[note].flat().filter(Boolean)],{extra});
export const askChange=text=>confirmPopup('設定を変更',[text,'「はい」を押すと、すぐに切り替わります。'],{go:true});
export const askLeave=(text,changed=true)=>changed?confirmPopup('保存されていません',['入力した内容は、まだ保存されていません。',text]):confirmPopup('画面を閉じる',['変更した内容はありません。',text],{go:true});
// Everything on screen that can hold unsaved input registers here, so closing
// a window, moving to another page, going back and closing the tab are all
// checked the same way.
const unsaved=new Set(),openEditors=new Set();
export const formState=root=>JSON.stringify([...root.querySelectorAll('input,select:not(.rough-mail-case),textarea')].map(x=>x.type==='checkbox'||x.type==='radio'?x.checked:x.value));
// A window over another says nothing of its own as it closes, but what is in it counts when the screen is left.
const hasUnsaved=()=>[...unsaved].some(dirty=>dirty())||openEditors.size>0&&[...document.querySelectorAll('dialog.rough-dialog')].some(x=>x.changed?.());
// A form another module draws in 設定 (定時レポート) is checked on leaving like the others; saved() takes its state as saved.
export function watchForm(form){let kept=formState(form);const dirty=()=>form.isConnected&&formState(form)!==kept;unsaved.add(dirty);return {dirty,saved(){kept=formState(form);}};}
export const confirmLeaveSettings=async()=>!hasUnsaved()||askLeave('保存せずに、切り替えますか？');
let leaving=false;
addEventListener('hashchange',async e=>{
 const changed=hasUnsaved();if(!leaving&&!changed&&!openEditors.size)return;
 e.stopImmediatePropagation();
 history.replaceState(null,'',e.oldURL);
 if(leaving)return;
 leaving=true;const yes=await askLeave(changed?'保存せずに、このページから離れますか？':'このページから離れますか？',changed);leaving=false;
 if(yes){unsaved.clear();openEditors.clear();location.href=e.newURL;}
},true);
addEventListener('beforeunload',e=>{if(hasUnsaved())e.preventDefault();});

// quietOnTop: a side window of an operation screen (予約一覧). Opened on top of another window or a page it closes
// without asking, so the base window is the one place that asks (本人「一括りにして一つ聞く」).
// The picture on a window's green button says what the press does, in one place: 保存 keeps, 追加 adds, 送る goes to someone,
// 確定 settles. The rest (取り消す, 次へ…) stand as words alone, as in the confirm windows.
const SAVE_ICONS=[['plus',/^(追加|登録|作成|作る|添付)$/],['save',/^(保存|変更|記録|更新)$/],['paper-plane',/(送る|再提出)$|^(提案|申請|提出|初期設定で提出|依頼|招待)$/],['filter',/^絞り込む$/],['edit',/を直す$/],
 ['check',/^(確定|完了|終える|承認|承認して直す|確認しました|渡し済みにする|決める|予約する|再開|支払う|支払い済みにする)$/]];
export const saveFace=label=>{const name=SAVE_ICONS.find(([,test])=>test.test(label))?.[0];return name?[icon(name),' '+label]:[label];};
// ask:false never asks on close (社内チャット: used many times a day, 本人「はい、いいえみたいなのはいらない」).
// The green button of a window or a page (rough-form-page.js), and what goes with a mistake.
// onSave may ask first (a promise); false keeps it open without a message.
// What is wrong stands in red under its own field, which is brought into sight; the line at the top is for what belongs to no field.
export function saving(node,error,{onSave,saveLabel,drop=false,done}){
 const wrong=()=>[...node.querySelectorAll('.rough-field-error,.rough-cust-error')].find(x=>!x.hidden&&x.textContent&&x.offsetParent);
 // Red words go as soon as something is written there (before the field's own checks, which may put them back).
 const calm=e=>{error.hidden=true;const own=e.target.closest?.('.root-setting-field');if(own?.setError&&!own.querySelector('.rough-field-error').hidden)own.setError('');
  for(const x of node.querySelectorAll('.rough-field-error,.rough-cust-error'))if(!x.hidden&&!x.closest('.root-setting-field')&&x.parentElement.contains(e.target))x.hidden=true;};
 for(const kind of ['input','change'])node.addEventListener(kind,calm,true);
 return button(saveFace(saveLabel),async()=>{const day=wrongDate(node);if(day){day.scrollIntoView({block:'nearest'});return;}const problem=await onSave();if(problem===false)return;if(!problem){done();return;}
  const at=problem==='入力を確認してください。'&&!document.body.classList.contains('is-dakoku')?wrong():null;
  error.textContent=problem;error.hidden=!!at;(at||error).scrollIntoView({block:at?'center':'nearest'});},{class:drop?'rough-yes is-drop':'primary'});
}
export function roughDialog(title,body,{onSave,saveLabel='保存',width=600,tip='',left=null,quietOnTop=false,ask=true,cancelLabel='キャンセル',drop=false}){
 const quiet=!ask||quietOnTop&&!!document.querySelector('dialog[open],.rough-dialog.is-page');
 const node=el('dialog',{class:'dialog root-settings-dialog rough-dialog','aria-label':title,style:'width:'+(typeof width==='number'?width+'px':width)});
 const byPointer=lastInput==='pointer';let first='',asking=false,closed=false;
 const finish=()=>{if(closed)return;closed=true;unsaved.delete(dirty);openEditors.delete(node);node.close();node.remove();clearRing(byPointer);};
 const close=finish;
 const dirty=()=>!!onSave&&node.isConnected&&formState(node)!==first;
 const leave=async()=>{if(asking)return;if(onSave&&!quiet){asking=true;const changed=dirty(),yes=await askLeave(changed?'保存せずに閉じますか？':'このまま閉じますか？',changed);asking=false;if(!yes)return;}close();};
 node.changed=dirty;
 const error=el('div',{class:'rough-error',hidden:true,role:'alert'});
 const footer=el('footer',{},left?el('span',{class:'rough-foot-left'},left):null,button(onSave?cancelLabel:'閉じる',leave));
 if(onSave)footer.append(saving(node,error,{onSave,saveLabel,drop,done:close}));
 node.append(el('header',{},el('h2',{},title,tip?infoTip(tip,title+'の説明'):null),button('×',leave,{class:'close','aria-label':'閉じる'})),el('div',{class:'dialog-body'},error,body),footer);
 node.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();if(!e.repeat)leave();}});
 node.addEventListener('cancel',e=>{if(e.target===node){e.preventDefault();leave();}});
 node.addEventListener('close',finish,{once:true});
 // What is in it now is what is kept: a window over this one has saved, and refreshed it.
 node.addEventListener('rough-settled',()=>{first=formState(node);});
 document.body.append(node);node.showModal();first=formState(node);if(!quiet)unsaved.add(dirty);if(onSave&&!quiet)openEditors.add(node);return node;
}
function checks(items,selected,name){return el('div',{class:'rough-week'},items.map(([value,label])=>{const box=el('input',{type:'checkbox',name,value:String(value)});box.checked=selected.includes(value);return el('label',{class:'rough-check'},box,label);}));}
const checked=(root,name)=>[...root.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>Number(x.value));
function regularDialog(rule,redraw){
 const r=rule||{mode:'weekly',days:[],weeks:[],base:ymd(new Date())};
 const mode=choice([['weekly','毎週'],['biweekly','隔週（基準日の週から2週間ごと）'],['monthly','毎月の第○曜日']],r.mode);
 const days=checks(WEEK.map((w,i)=>[i,w]),r.days,'day'),weeks=checks([1,2,3,4,5].map(n=>[n,'第'+n]),r.weeks,'week');
 const base=input(r.base||ymd(new Date()),{type:'date'});
 const weeksBox=field('第何週',weeks,600,null,'複数選べます。\n例：第1と第3を選ぶと、毎月の第1・第3の曜日が休みになります。');
 const baseBox=field('基準日',base,292,null,'この日を含む週を1週目として、2週間ごとに休みにします。');
 const preview=el('p',{class:'rough-rule-preview'});
 const body=el('div',{class:'rough-form'},field('くり返し',mode,292),field('曜日',days,600,null,'複数選べます。'),weeksBox,baseBox,preview);
 const current=()=>({mode:mode.value,days:checked(body,'day'),weeks:checked(body,'week'),base:base.value});
 const sync=()=>{weeksBox.hidden=mode.value!=='monthly';baseBox.hidden=mode.value!=='biweekly';const x=current();preview.textContent=x.days.length&&(x.mode!=='monthly'||x.weeks.length)&&(x.mode!=='biweekly'||x.base)?'表示：'+ruleText(x):'表示：曜日を選んでください';};
 body.addEventListener('change',sync);sync();
 roughDialog(rule?'定休日を編集':'定休日を追加',body,{saveLabel:rule?'保存':'追加',onSave(){const x=current();if(!x.days.length)return '曜日を1つ以上選んでください。';if(x.mode==='monthly'&&!x.weeks.length)return '第何週を1つ以上選んでください。';if(x.mode==='biweekly'&&!x.base)return '基準日を選んでください。';if(x.mode!=='monthly')x.weeks=[];if(x.mode!=='biweekly')x.base='';if(state.regular.some(r=>r!==rule&&ruleText(r)===ruleText(x)))return '同じ定休日がすでに登録されています。';if(rule)Object.assign(rule,x);else state.regular.push({id:state.nextId++,...x});redraw();toast(rule?'定休日を変更しました':'定休日を追加しました');}});
}
async function deleteRegular(r,redraw){if(!await askDelete(ruleText(r),'',null,'定休日'))return;state.regular=state.regular.filter(x=>x!==r);redraw();toast('定休日を削除しました');}
async function deleteClosure(c,redraw){if(!await askDelete(closureText(c),'',null,'臨時休業'))return;state.closures=state.closures.filter(x=>x!==c);redraw();toast('臨時休業を削除しました');}
// The bookings on the days about to be closed are told first (仕様書/スケジュール管理.md): none is cancelled by it, the vendor settles each with
// the customer. was: the days closed already, asked about before. The bookings are read when asked, as that file reads this one.
async function askBooked(x,was){
 const m=await import('./rough-bookings-view.js'),on=at=>{const d=(at||'').slice(0,10);return d>=x.from&&d<=x.to&&!(was&&d>=was.from&&d<=was.to);};
 const list=m.sampleBookings().filter(b=>!['cancelled','done'].includes(b.status)&&!m.isArchived(b)).flatMap(b=>[...(on(b.at)?[[b.at,b]]:[]),...(b.extra||[]).filter(y=>on(y.at)).map(y=>[y.at,b]),...(b.survey&&!b.survey.done&&on(b.survey.at)?[[b.survey.at,b,'下見']]:[])])
  // The visits of a 定期 still to be made have no 受付番号 yet.
  .concat(m.plannedVisits(x.from,x.to).filter(y=>on(y.at)).map(y=>[y.at,y.b,'定期の予定',true])).sort((p,q)=>p[0].localeCompare(q[0]));
 return !list.length||confirmPopup(was?'臨時休業を編集':'臨時休業を追加',['この期間に、予約が'+list.length+'件あります。','予約は取り消されません。お休みにしますか？'],{go:true,extra:el('ul',{class:'rough-confirm-list'},list.map(([at,b,kind,planned])=>el('li',{text:m.when(at)+'　'+(kind?kind+'　':'')+(planned?'':b.no+'　')+b.name+' 様'})))});
}
function closureDialog(item,redraw){
 const from=input(item?.from||'',{type:'date'}),to=input(item?.to||'',{type:'date'});
 followDay(from,to);
 const body=el('div',{class:'rough-form'},el('div',{class:'root-setting-row'},field('開始日',from,600),field('終了日',to,600)));
 roughDialog(item?'臨時休業を編集':'臨時休業を追加',body,{tip:'1日だけ休む時は、開始日と終了日に同じ日を選びます。',saveLabel:item?'保存':'追加',async onSave(){if(!from.value||!to.value)return '開始日と終了日を選んでください。';if(to.value<from.value)return '終了日は開始日と同じ日か、それより後にしてください。';const x={from:from.value,to:to.value};const clash=state.closures.find(c=>c!==item&&c.from<=x.to&&x.from<=c.to);if(clash)return '登録済みの臨時休業（'+closureText(clash)+'）と期間が重なっています。1つにまとめて登録してください。';if(!await askBooked(x,item))return false;if(item)Object.assign(item,x);else state.closures.push({id:state.nextId++,...x});redraw();toast(item?'臨時休業を変更しました':'臨時休業を追加しました');}});
}

async function deleteSignature(sig,redraw){
 const used=usersOf(sig),others=state.signatures.filter(s=>s!==sig),repl=pickFrom(others.map(s=>[s.id,s.name]),'standard');
 const extra=used.length?el('div',{class:'rough-form'},field('代わりに使う署名',repl,292)):null;
 if(!await askDelete(sig.name,used.length?'「'+used.map(([,l])=>l).join('」「')+'」で使われています。':'',extra,'署名'))return;
 for(const [type] of used)state.mailSignature[type]=repl.value;
 state.signatures=others;redraw();toast('署名「'+sig.name+'」を削除しました');
}
function signatureDialog(sig,redraw){
 const name=input(sig?.name||'',{maxlength:'40',placeholder:'例：担当者名つきの署名'}),body=el('textarea',{rows:'6'});body.value=sig?.body||'{会社名}\n{電話番号} ｜ {メールアドレス}';
 const preview=el('div',{class:'rough-preview-slot'});
 const sync=()=>preview.replaceChildren(renderSignature(body.value));body.addEventListener('input',sync);sync();
 const chips=tokenChips([...COMPANY_FIELDS.map(([,l])=>l),STAFF_TOKEN],()=>body,sync);
 const form=el('div',{class:'rough-form'},field('署名の名前',name,600),field('本文',body,600,null,'下の差し込み項目を押すと、カーソルの位置に入ります。\n会社情報の項目は、会社情報を変更すると自動で変わります。'),chips,el('h3',{},'表示の例',infoTip('緑の下線：会社情報か、ログイン中のスタッフから、自動で入る部分です。','表示の例の説明')),preview);
 roughDialog(sig?'署名を編集':'署名を追加',form,{width:600,tip:sig?.standard?'新しいメールの種類には、この「標準の署名」が入ります。\n「標準の署名」は削除できません。':'',saveLabel:sig?'保存':'追加',onSave(){
  if(!name.value.trim())return '署名の名前を入力してください。';
  if(state.signatures.some(s=>s!==sig&&s.name===name.value.trim()))return '同じ名前の署名があります。';
  if(!body.value.trim())return '本文を入力してください。';
  const bad=[...body.value.matchAll(/\{([^}]+)\}/g)].map(m=>m[1]).filter(t=>t!==STAFF_TOKEN&&!COMPANY_FIELDS.some(([,l])=>l===t));
  if(bad.length)return '使えない差し込み項目があります：{'+bad.join('} {')+'}';
  if(sig)Object.assign(sig,{name:name.value.trim(),body:body.value});else state.signatures.push({id:'sig'+state.nextId++,name:name.value.trim(),body:body.value});
  redraw();toast(sig?'署名を変更しました':'署名を追加しました');}});
}
function tokenChips(tokens,target,sync){
 const insert=token=>{const box=target(),s=box.selectionStart??box.value.length,e=box.selectionEnd??s;box.value=box.value.slice(0,s)+'{'+token+'}'+box.value.slice(e);box.focus();box.selectionStart=box.selectionEnd=s+token.length+2;sync();};
 return el('div',{class:'rough-token-chips'},tokens.map(t=>button('{'+t+'}',()=>insert(t),{class:'rough-token'})));
}
const mailFrom=()=>el('div',{},'差出人：',linked(state.company.name,'会社情報の「会社名」'),' <',linked(state.company.email,'会社情報の「メールアドレス」'),'>');
const mailSheet=(type,head,...body)=>el('div',{class:'rough-mail'},el('div',{class:'rough-mail-head'},mailFrom(),autoMail(type)?.to?el('div',{},'宛先：',linked(state.company.email,'会社情報の「メールアドレス」')):null,head),...body,el('div',{class:'rough-mail-sep',text:'――'}),renderSignature(signatureOf(type).body));
// A mail a person writes (当日の連絡: 向かっています from 予約一覧, Jobber's On my way), as the customer gets it: from the company's
// address, to the customer, its subject and text, and the signature of its mail type.
export const messageSheet=(type,{name,mail,subject,body})=>mailSheet(type,[el('div',{text:'宛先：'+name+' <'+mail+'>'}),el('div',{class:'rough-mail-subject',text:'件名：'+subject})],...body.split(/\n{2,}/).map(x=>el('div',{class:'rough-mail-text',text:x})));
const autoMailSheet=(type,text,c,quote=false)=>{const [subject,...body]=mailParts(type,text,c,quote).filter(Boolean);return mailSheet(type,[autoMail(type)?.to?null:el('div',{},'宛先：',filled('{お客様の名前} <{お客様のメールアドレス}>',c.values)),subject],...body);};
// The finished mail for one booking, for screens outside settings.
export function mailExample(type,values,base,quote=false){const c=mailContext(state.payments.rules,base);c.values={...c.values,...namedValues(type,values)};c.booking=true;return autoMailSheet(type,mailText(type,c),c,quote);}
// Dates for one booking, from the same calculation as the rules screen.
// Plain text of the same mail, for the test sending of the confirmation server.
export function mailForSend(type,values,base,quote=false){
 const sheet=mailExample(type,values,base,quote),line=x=>x.matches('.rough-mail-links')?[...x.children].map(s=>'［'+s.textContent+'］').join('\n'):x.matches('.rough-signature')?[...x.children].map(r=>r.textContent.trim()).join('\n'):x.textContent.trim();
 const subject=sheet.querySelector('.rough-mail-subject').textContent.replace(/^件名：/,'');
 return {subject,text:[...sheet.children].filter(x=>!x.matches('.rough-mail-head')).map(line).filter(Boolean).join('\n\n')};
}
export const bookingDates=base=>mailDates(state.payments.rules,base);
export const bookingDateText=base=>{const v=mailContext(state.payments.rules,base).values;return {reply:v['返事の期日'],pay:v['決済の期日'],chase:v['催促の日時'],stop:v['キャンセルの日時']};};
export const unpaidRule=()=>state.payments.rules.unpaid;
// The 定期 rules, for the bookings screen: the first 請求 of a new customer and the pay or bill day.
export const recurringRule=()=>{const r=state.payments.rules;return {cycle:r.cycle,lead:Number(r.lead)||3,payDay:r.payDay,auto:r.auto,billDay:r.billDay,monthDue:invoiceRule().due,chase:invoiceRule().chase};};
// Jobber's payment terms (https://help.getjobber.com/en/articles/set-invoice-payment-terms/): the same eight every account has
// (Due upon receipt, Net 7/15/30/45/60, End of the month, End of next month). The company's choice is the first value; a
// customer can have their own (顧客名簿 › 請求), which the invoice takes first. Net counts from the day the invoice is sent.
export const PAY_TERMS=[['0','請求したその日'],['7','請求日から7日'],['15','請求日から15日'],['30','請求日から30日'],['45','請求日から45日'],['60','請求日から60日'],['eom','請求した月の末日'],['eonm','請求した翌月の末日']];
export const termsName=v=>(PAY_TERMS.find(([k])=>k===String(v))||PAY_TERMS[0])[1];
export function termsDue(t,v){const d=new Date(t);return v==='eom'||v==='eonm'?+new Date(d.getFullYear(),d.getMonth()+(v==='eom'?1:2),0,d.getHours(),d.getMinutes()):t+(Number(v)||0)*864e5;}
// The company's payment terms and two overdue follow-ups, for every invoice. due: the days of a Net term (0 for the month's end).
export const invoiceRule=()=>{const r=state.payments.rules,terms=String(r.invoiceDue??r.monthDue??'0');return {terms,due:Number(terms)||0,chase:r.chase==='off'?[]:String(r.chase||'1-7').split('-').map(Number)};};
function mailPreviewDialog(type){
 const label=mailLabel(type),c=mailContext();
 roughDialog(label+'のメールの例',el('div',{},
  autoMail(type)?autoMailSheet(type,mailText(type,c),c):mailSheet(type,el('div',{text:'件名：（'+label+'の件名）'}),el('p',{class:'rough-mail-body',text:'（'+label+'の本文）'}))),{width:640,tip:'使っている署名：'+signatureOf(type).name+'\n緑の下線：自動で入る部分です。'});
}
function autoMailDialog(type,context,redraw){
 // A mail whose closing lines depend on the booking (a refund, money held, a fee) has a sample of each; each has its own
 // closing text, and the subject and body are shared.
 const c=context(),m=autoMail(type),cases=(typeof m.cases==='function'?m.cases(c):m.cases)||[['',{}]],ctxOf=i=>({...c,values:{...c.values,...cases[i][1]},caseValues:cases[i][1]});
 const texts=cases.map((_,i)=>mailText(type,ctxOf(i))),allowed=mailTokens(type,c);let at=0;
 const subject=input(texts[0].subject,{maxlength:'100'}),body=el('textarea',{rows:'12'}),notes=texts.map(x=>{const t=el('textarea',{rows:'6'});t.value=x.note;return t;});body.value=texts[0].body;
 let target=body;for(const box of [subject,body,...notes])box.addEventListener('focus',()=>{target=box;});
 const noteFields=notes.map((t,i)=>{const x=field('メールの最後の案内'+(cases.length>1?'（'+cases[i][0]+'）':''),t,640,null,'ボタンの下に入る文です。\n次にしていただくこと・次に届くメールと、締めのあいさつを書きます。\n話が変わる所は、空の行で区切ります。');x.hidden=i!==0;return x;});
 const f={subject:field('件名',subject,640),body:field('本文',body,640,null,'下の差し込み項目を押すと、カーソルの位置に入ります。\n日時や金額は、予約ごとに自動で変わります。')};
 const preview=el('div',{class:'rough-preview-slot'}),text=(i=at)=>({subject:subject.value,body:body.value,note:notes[i].value});
 const sync=()=>{preview.replaceChildren(autoMailSheet(type,text(),ctxOf(at)));for(const x of [...Object.values(f),...noteFields])x.setError('');};for(const box of [subject,body,...notes])box.addEventListener('input',sync);
 // Names too long to stand in one row are chosen from a list instead of tabs.
 const long=cases.map(([l])=>l).join('').length>30,nav=cases.length>1?long?el('select',{class:'rough-mail-case','aria-label':'見本'},cases.map(([l],i)=>el('option',{value:String(i)},l))):el('nav',{class:'policy-tabs rough-tabs',role:'tablist','aria-label':'見本'}):null;
 const show=i=>{at=i;if(long&&nav)nav.value=String(i);noteFields.forEach((x,j)=>{x.hidden=j!==i;});nav?.querySelectorAll('button').forEach((x,j)=>{x.classList.toggle('active',j===i);x.setAttribute('aria-selected',String(j===i));});sync();};
 if(long)nav?.addEventListener('change',()=>show(Number(nav.value)));else nav?.append(...cases.map(([label],i)=>button(label,()=>show(i),{role:'tab'})));show(0);
 const restore=button('最初の文に戻す',async()=>{if(!await confirmPopup('文章を最初に戻す',['件名・本文・案内を、最初に入っていた文に戻しますか？','この後に「保存」を押すと、戻した文で決まります。']))return;cases.forEach((_,i)=>{const first=mailText(type,ctxOf(i),true);if(i===0){subject.value=first.subject;body.value=first.body;}notes[i].value=first.note;});sync();});
 roughDialog(mailLabel(type)+'の文章を編集',el('div',{class:'rough-form'},f.subject,f.body,...noteFields,
  tokenChips(allowed,()=>target,sync),el('div',{class:'rough-toolbar'},restore),
  el('h3',{},m.to?'会社に届くメール':'お客様に届くメール',infoTip((m.links.length?'リンクのボタンは、予約ごとに自動で付きます。\n':'')+'緑の下線：自動で入る部分です。','届くメールの説明')),nav,preview),{width:672,onSave(){
   let first=null,firstCase=null,firstText='';const fail=(box,node,message,i=null)=>{node.setError(message);if(!first){first=box;firstCase=i;firstText=message;}};
   for(const [box,node,name,i] of [[subject,f.subject,'件名',null],[body,f.body,'本文',null],...notes.map((t,i)=>[t,noteFields[i],'案内',i])]){
    const bad=unknownTokens(box.value,allowed);
    if(!box.value.trim())fail(box,node,name+'を入力してください。',i);else if(bad.length)fail(box,node,'使えない差し込み項目があります：{'+bad.join('} {')+'}',i);
   }
   // A required item may be anywhere in the mail, the subject too (予約のキャンセル has its 受付番号 there).
   if(!first)cases.forEach((_,i)=>{const t=text(i),missing=m.need(ctxOf(i)).filter(x=>!(t.subject+t.body+t.note).includes('{'+x+'}'));
    // The error goes where the item was in the first text (the subject, the closing lines or the body).
    if(!first&&missing.length){const orig=mailText(type,ctxOf(i),true),tok='{'+missing[0]+'}',at=orig.subject.includes(tok)?[subject,f.subject,null]:orig.note.includes(tok)?[notes[i],noteFields[i],i]:[body,f.body,null];
     fail(at[0],at[1],'必要な項目です。{'+missing.join('} {')+'} を入れてください。',at[2]);}});
   if(first){if(firstCase!=null&&firstCase!==at){show(firstCase);noteFields[firstCase].setError(firstText);}first.focus();return '入力を確認してください。';}
   const own=state.mails[type]||{};state.mails[type]={subject:subject.value.trim(),body:body.value.trim(),notes:{...own.notes,...Object.fromEntries(texts.map((x,i)=>[x.variant,notes[i].value.trim()]))}};
   redraw();toast('「'+mailLabel(type)+'」の文章を変更しました');}});
}
function replyDialog(item,redraw){
 const title=input(item?.title||'',{maxlength:'40',placeholder:'例：到着の遅れ'}),body=el('textarea',{rows:'6'});body.value=item?.body||'{お客様の名前} 様\n\n';
 const preview=el('div',{class:'rough-preview-slot'}),f={title:field('タイトル',title,600),body:field('本文',body,600,null,'下の差し込み項目を押すと、カーソルの位置に入ります。')};
 const sync=()=>{preview.replaceChildren(mailSheet('message',el('div',{text:'件名：（返信する時に入ります）'}),el('div',{class:'rough-mail-text'},filled(body.value,mailContext().values))));for(const x of Object.values(f))x.setError('');};body.addEventListener('input',sync);title.addEventListener('input',()=>f.title.setError(''));sync();
 roughDialog(item?'返信テンプレートを編集':'返信テンプレートを追加',el('div',{class:'rough-form'},f.title,f.body,tokenChips(REPLY_TOKENS,()=>body,sync),el('h3',{},'表示の例',infoTip('緑の下線：自動で入る部分です。','表示の例の説明')),preview),{width:600,saveLabel:item?'保存':'追加',onSave(){
  const name=title.value.trim(),bad=unknownTokens(body.value,REPLY_TOKENS);let first=null;
  if(!name){f.title.setError('タイトルを入力してください。');first=title;}
  else if(state.replies.some(r=>r!==item&&r.title===name)){f.title.setError('同じタイトルがあります。');first=title;}
  if(!body.value.trim()){f.body.setError('本文を入力してください。');first=first||body;}
  else if(bad.length){f.body.setError('使えない差し込み項目があります：{'+bad.join('} {')+'}');first=first||body;}
  if(first){first.focus();return '入力を確認してください。';}
  if(item)Object.assign(item,{title:name,body:body.value.trim()});else state.replies.push({id:'r'+state.nextId++,title:name,body:body.value.trim()});
  redraw();toast(item?'返信テンプレートを変更しました':'返信テンプレートを追加しました');}});
}
async function deleteReply(item,redraw){if(!await askDelete(item.title,'',null,'返信テンプレート'))return;state.replies=state.replies.filter(x=>x!==item);redraw();toast('「'+item.title+'」を削除しました');}
const ARRIVAL_TIP='お客様に届くメールの予約日時に、幅を持たせます。\n前の現場が長引いても、知らせた幅の中なら遅れになりません。\n\n例（2時間の場合）：12月14日（月）9:00〜11:00\n\n・なし：予約日時の時刻だけを知らせます（初めは、なし）。\n・幅は、予約日時の時刻から始まります。\n・予約一覧とカレンダーは、予約日時の時刻のままです。\n\n届くメール：予約確定のお知らせ・予約日時の前のお知らせなど、予約日時が入るメールです。\n変えた後に送るメールから、新しい幅になります。';
function arrivalBlock(redraw){
 return el('div',{class:'rough-remind-set'},el('h3',{text:'到着の時間帯'}),help('予約日時を「9:00〜11:00」のように、幅を持たせてお客様に知らせます。'),
  listTable(['項目','時間の幅','操作'],[el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:'到着の時間帯'})),el('td',{text:arrivalName()}),el('td',{},rowActions(editButton('到着の時間帯を編集',()=>arrivalDialog(redraw)))))],'','rough-remind-table'));
}
function arrivalDialog(redraw){
 const x=choice(ARRIVAL_CHOICES,String(arrivalMins()));x.setAttribute('aria-label','到着の時間帯');
 const sample=el('p',{class:'root-setting-help'}),sync=()=>{const m=Number(x.value);sample.textContent='メールの例：12月14日（月）9:00'+(m?'〜'+(new Date(2026,11,14,9,m).getHours())+':'+String(new Date(2026,11,14,9,m).getMinutes()).padStart(2,'0'):'');};x.addEventListener('change',sync);sync();
 roughDialog('到着の時間帯',el('div',{class:'rough-form'},field('時間の幅',x,600,sample)),{width:440,tip:ARRIVAL_TIP,onSave(){state.arrival={mins:x.value};redraw();toast('到着の時間帯を保存しました');}});
}
// 予約日時の前のお知らせ: Jobber's reminder rows in Emails and Text Messages, each edited in one window (Status, Schedule, At this time).
function remindBlock(redraw){
 const rows=REMIND_TYPES.filter(offered);
 return el('div',{class:'rough-remind-set'},el('h3',{text:'日時が近づいた場合のお知らせ'}),help((rows.length>1?'下見と予約日時':'予約日時')+'の前に、お客様へ自動で届くお知らせです。いつ送るかを、ここで決めます。文章は下の表で編集します。'),
  listTable(['お知らせ','送る','いつ','操作'],rows.map(type=>el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:mailLabel(type)})),el('td',{text:state.reminders[type].on?'送る':'送らない'}),el('td',{text:state.reminders[type].on?remindText(type):'—'}),
   el('td',{},rowActions(editButton(mailLabel(type)+'の送り方を編集',()=>remindDialog(type,redraw)))))),'お知らせはありません。','rough-remind-table'));
}
function remindDialog(type,redraw){
 const r=state.reminders[type],[a,b]=[r.times[0],r.times[1]];
 const on=choice([['on','送る'],['off','送らない']],r.on?'on':'off'),second=choice([['off','送らない'],['on','送る']],b?'on':'off');
 const days=x=>choice(REMIND_DAYS.map(n=>[String(n),dayWord(n)]),String(x?.days??1)),time=x=>choice([['same',(type==='survey-remind'?'下見':'予約')+'と同じ時刻'],...REMIND_HOURS.map(h=>[h,h.replace(/^0/,'')])],x?.time||'same');
 const d1=days(a),t1=time(a),d2=days(b||{days:2}),t2=time(b);
 for(const [x,name] of [[on,'お知らせ'],[d1,'1回目を送る日'],[t1,'1回目を送る時刻'],[second,'2回目のお知らせ'],[d2,'2回目を送る日'],[t2,'2回目を送る時刻']])x.setAttribute('aria-label',name);
 const fOn=field('お知らせ',on,600),f1d=field('1回目を送る日',d1,600),f1t=field('1回目を送る時刻',t1,600),fSec=field('2回目のお知らせ',second,600),f2d=field('2回目を送る日',d2,600),f2t=field('2回目を送る時刻',t2,600);
 const row2=el('div',{class:'root-setting-row'},f2d,f2t),row1=el('div',{class:'root-setting-row'},f1d,f1t);
 const sync=()=>{const off=on.value==='off';row1.hidden=off;fSec.hidden=off;row2.hidden=off||second.value==='off';for(const x of [f1d,f1t,f2d,f2t])x.setError('');};
 for(const x of [on,second])x.addEventListener('change',sync);sync();
 roughDialog(mailLabel(type),el('div',{class:'rough-form'},fOn,row1,fSec,row2),{width:440,tip:'お客様に、'+(type==='survey-remind'?'下見':'予約日時')+'の前に自動で届くお知らせの、送る時を決めます。\n1回目と2回目の2回まで送れます。\n\n・同じ時刻：'+(type==='survey-remind'?'下見':'予約')+'の時刻と同じ時刻に送ります（前日なら24時間前）。\n・時刻を選んだ時：その日のその時刻に送ります。\n\n夜'+MAIL_UNTIL+'時から朝'+MAIL_FROM+'時の間に当たる時は、朝'+MAIL_FROM+'時に送ります。\n日時を変えた時は、新しい日時で送り直し、前の日時のお知らせは送りません。',onSave(){
  const one=(d,t)=>({days:Number(d.value),time:t.value}),x1=one(d1,t1),x2=second.value==='on'?one(d2,t2):null;
  const bad=[[x1.days===0&&x1.time==='same',f1t,t1,'当日は、時刻を選んでください。'],[!!x2&&x2.days===0&&x2.time==='same',f2t,t2,'当日は、時刻を選んでください。'],[!!x2&&x2.days===x1.days&&x2.time===x1.time,f2d,d2,'1回目と違う日か時刻を選んでください。']].filter(e=>e[0]);
  if(on.value==='on'&&bad.length){for(const [,f,,msg] of bad)f.setError(msg);bad[0][2].focus();return '入力を確認してください。';}
  state.reminders[type]={on:on.value==='on',times:on.value==='on'?[x1,...(x2?[x2]:[])]:r.times};redraw();toast('「'+mailLabel(type)+'」の送り方を保存しました');}});
}
function templatesPanel(initialTab,rulesHref){
 const auto=el('section',{'data-tab':'auto'}),reply=el('section',{'data-tab':'reply'});
 const draw=()=>{const c=mailContext();
  auto.replaceChildren(help('自動で届くメールです。事業所で送る必要はありません。上から届く順番に並んでいます。'),
   el('div',{class:'rough-link-note'},icon('credit-card'),el('p',{text:'編集した文章は「支払いのルール」に自動で反映されます。\n期日や催促までの時間は「支払いのルール」で決めます。'}),el('a',{href:rulesHref,class:'rough-link-button'},' 支払いのルールを開く')),
   arrivalBlock(draw),remindBlock(draw),
   listTable(['メール','自動で届くタイミング','操作'],autoMails().map(m=>el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:mailLabel(m.type)})),el('td',{},m.when(c),m.to||m.also?.(c)?el('small',{class:'rough-pay-note',text:m.to?m.to+'に届きます':m.also(c)}):null),el('td',{},el('div',{class:'rough-actions'},button('確認',()=>mailPreviewDialog(m.type),{class:'rough-row-button rough-side'}),editButton(mailLabel(m.type)+'の文章を編集',()=>autoMailDialog(m.type,mailContext,draw)))))),'メールはありません。','rough-type-table rough-mail-table'));
  reply.replaceChildren(el('div',{class:'rough-svc-head'},help('スタッフがお客様に個別に返信する時に使う文章です。メッセージの画面でタイトルを選ぶと、下書きに入ります。'),addButton('テンプレートを追加',()=>replyDialog(null,draw))),
   listTable(['タイトル','本文','操作'],state.replies.map(r=>el('tr',{},el('td',{},el('strong',{class:'rough-strong',text:r.title})),el('td',{},clipText(r.body.replace(/\s*\n+\s*/g,' '),'rough-reply-text')),el('td',{},rowActions(editButton(r.title+'を編集',()=>replyDialog(r,draw)),deleteButton(r.title+'を削除',()=>deleteReply(r,draw)))))),'返信テンプレートはありません。','rough-reply-table'));};
 draw();
 const tabs=[['auto','自動メール',auto],['reply','返信テンプレート',reply]],nav=el('nav',{class:'policy-tabs rough-tabs',role:'tablist','aria-label':'メールテンプレートの分類'});
 const show=key=>{for(const [k,,n] of tabs)n.hidden=k!==key;nav.querySelectorAll('button').forEach(b=>{const on=b.dataset.tab===key;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});};
 nav.append(...tabs.map(([key,label])=>button(label,()=>show(key),{role:'tab','data-tab':key})));show(initialTab);
 return el('article',{class:'root-setting-panel rough-surface rough-company rough-templates','data-setting-panel':'templates'},...pageHead('メールテンプレート','自動で届くメールと、お客様への返信の文章をまとめています。'),nav,auto,reply);
}
function documentDialog(key){
 const [,label,no]=DOCUMENTS.find(([k])=>k===key),c=state.company;
 const doc=key==='statement'?bookingDocument(key,statementSample(no,slash(todayIn(c.timezone)))):bookingDocument(key,{linked:true,no,date:slash(todayIn(c.timezone)),booking:'（受付番号）',name:'（お客様の名前）',address:'（訪問先の住所）',phone:'（お客様の電話番号）',rows:key==='adjust'?[['（元の書類の番号）の返金','','（金額）']]:[['（サービス内容）','1','（金額）']],total:'（金額）',sign:['invoice','receipt'].includes(key)?{}:null,notes:key==='adjust'?['元の書類：（元の書類の番号・発行日）','理由：（返金の理由）']:[]});
 roughDialog(label+'（PDF）のひな形',fitPage(doc),{width:820,tip:'緑の下線の部分は、会社情報から自動で入ります。\n（ ）の部分は、予約ごとに入ります。\n\n会社情報を変えて保存すると、次に作るPDFから変わります。\nすでに作ったPDFは変わりません。'});
}
// The 取引明細書's template: the same columns as the one made on 顧客名簿, with （ ） for what each customer fills in.
const STATEMENT_COLUMNS=[['日付'],['受付番号'],['内容'],['請求','is-num'],['お支払い','is-num'],['チップ','is-num'],['残り','is-num']];
const statementSample=(no,date)=>({linked:true,no,date,idLabel:'顧客ID',period:'（期間）',name:'（お客様の名前）',address:'（請求先の住所）',phone:'（お客様の電話番号）',
 columns:STATEMENT_COLUMNS,cells:[['（日付）','（受付番号）','（請求書・お支払い）','（金額）','','',''],['（日付）','（受付番号）','（お支払い）','','（金額）','','（金額）']],total:'（金額）',
 totals:[['請求の合計','（金額）'],['お支払いの合計（返金を引いた額）','（金額）']]});
// The company details as they are now. A quote or invoice keeps this copy, so
// later changes to 会社情報 do not change documents already made.
export const companySnapshot=()=>({...state.company});
// GST（消費税）: a business that has applied for it charges it inside its prices, and its invoice is a tax invoice
// (ATO: the words "Tax invoice", the ABN and the GST amount). One that has not must not write "GST included".
export const gstIncluded=(c=state.company)=>!!c.gst;
// An expense paid: whether its amount includes GST ('' included, 'none' not), for the expenses screen and a booking's expenses.
export const gstPaidSelect=v=>{const x=el('select',{'aria-label':'GST'},el('option',{value:''},'含まれている'),el('option',{value:'none'},'含まれていない'));x.value=v==='none'?'none':'';return sw(x);};
// The GST inside an amount with GST in it, as money text ('$330.00' → '$30.00').
export const gstText=total=>gstOf(total);
export const GST_PAID_TIP='支払った金額に、GST（消費税）が含まれているかどうかです。\n含まれている時は、金額の11分の1を「経費のGST」として、集計レポートで数えます。\n\n$82.50を超える経費は、Tax invoice（GSTの書かれた領収書）を下に付けてください。\nないと、そのGSTを差し引けません。';
const gstOf=total=>{const t=String(total||'');if(!/\d/.test(t))return null;
 const minus=/^[^\d]*[−-]/.test(t),g=gstIn(Number(t.replace(/[^0-9.]/g,'')));
 return (minus&&g?'−':'')+t.match(/^[^\d]*/)[0].replace(/[−-]/g,'')+g.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2});};
// The PDF template for a quote or invoice of one booking (A4). Empty items are left out.
const DOC_TEXT={
 quote:{intro:'この度はお見積もりのご依頼をいただき、誠にありがとうございます。\n\n以下の通り、お見積もり申し上げます。',notes:['金額はご提示いただいた参考資料を確認したうえでの概算です。\n\n当日の訪問にて現場状況を改めて確認させていただき、\n\n請求金額をご相談させていただく場合がございます。\n\nあらかじめご理解ご了承のほど、よろしくお願い申し上げます。']},
 invoice:{intro:'このたびはご利用いただき、誠にありがとうございました。次のとおりご請求申し上げます。',notes:[]},
 receipt:{intro:'このたびはご利用いただき、誠にありがとうございました。次のとおり領収いたしました。',notes:[]},
 payrc:{intro:'次のとおり、お支払いを受け取りました。',notes:[],after:c=>['この領収書は、作業の前のお支払いの記録です。作業の後に、作業の内容とお支払いの全部を載せた領収書'+(gstIncluded(c)?'（Tax invoice）':'')+'をお送りします。']},
 adjust:{intro:'次のとおり、お支払いいただいた金額を調整（減額）いたします。',notes:['この書類は、下の元の書類の金額を減らすものです。金額はGST込みです。']},
 statement:{intro:'いつもご利用いただき、誠にありがとうございます。\n期間中のご請求とお支払いは、次のとおりです。',notes:['この明細書は、お取引の記録のご案内です。この明細書からはお支払いできません。','お支払いは、それぞれの請求書の「お支払いへ進む」からお願いします。']}};
// Laid out as the standard Japanese quote: the title in the middle, the numbers at the top right,
// the customer and the total on the left, the issuer in a box on the right, the table, then the quote's closing lines (no heading).
const DOC_TOTALS={quote:'お見積もり金額',invoice:'ご請求金額',receipt:'領収金額',payrc:'領収金額',adjust:'減額',statement:'残りの金額'};
// The words under the title: a tax invoice's only for a business registered for GST; a statement's always (it is not one).
const DOC_SUBTITLES={invoice:'Tax invoice',receipt:'Tax invoice',adjust:'Adjustment note',statement:'Statement'};
const subtitleOn=(key,c)=>key==='statement'||gstIncluded(c);
// The name printed at the top when it is not the document's name; a document without the GST line (not a tax invoice).
const DOC_TITLES={payrc:'領収書'},NO_GST_LINE=['payrc'];
// d: what a paper shows. Every paper: no, date, name (and company, abn), address, phone, rows or cells, total, notes.
// A paper with its own table (取引明細書) gives columns ([name, class]) and cells (one array per row, '' for an empty cell),
// empty (the line when there is none), totals ([label, money] above the last line, in place of 小計 and GST), period (the
// line under the numbers), idLabel (the number's name in place of 受付番号) and owed (the total in red).
export function bookingDocument(key,d){
 const [,name]=DOCUMENTS.find(([k])=>k===key),label=DOC_TITLES[key]||name,t=DOC_TEXT[key],c=d.issuer||state.company,row=(...cells)=>el('tr',{},cells.map(x=>el('td',{text:x})));
 const v=(text,name)=>d.linked?linked(text,'会社情報の「'+name+'」'):text;
 const lines=(...x)=>x.filter(Boolean);
 const issuer=el('div',{class:'rough-doc-issuer2'},el('strong',{class:'rough-doc-coname'},v(c.name,'会社名')),...lines(c.abn&&el('div',{},'ABN ',v(c.abn,'ABN')),c.address&&el('div',{},v(c.address,'住所')),c.phone&&el('div',{},v(c.phone,'電話番号')),c.email&&el('div',{},v(c.email,'メールアドレス')),c.url&&el('div',{},v(c.url,'ウェブサイトURL'))));
 // A company billed (請求先の会社名・ABN) is named first, and the customer as the person in charge.
 const to=el('div',{class:'rough-doc-to'},el('strong',{class:'rough-doc-toname',text:d.company?d.company+' 御中':d.name+' 様'}),...lines(d.abn&&el('div',{text:'ABN '+d.abn}),d.company&&el('div',{text:'ご担当：'+d.name+' 様'}),d.address&&el('div',{text:d.address}),d.phone&&el('div',{text:d.phone})));
 // after: the template's lines that follow the paper's own (a copy kept before they moved here may hold them already).
 const notes=[...new Set([...t.notes,...(d.notes||[]),...(t.after?.(c)||[])])];
 return el('div',{class:'rough-doc rough-doc-page rough-doc-a4'},
  el('div',{class:'rough-doc-title-big'},label,DOC_SUBTITLES[key]&&subtitleOn(key,c)?el('small',{class:'rough-doc-title-sub',text:DOC_SUBTITLES[key]}):null),
  el('table',{class:'rough-doc-nos'},el('tbody',{},el('tr',{},el('th',{text:d.idLabel||'番号'}),el('td',{text:d.no}),el('th',{text:'発行日'}),el('td',{text:d.date})),
   d.idLabel?el('tr',{},el('th',{text:'期間'}),el('td',{colspan:3,text:d.period||''})):el('tr',{},el('th',{text:'受付番号'}),el('td',{text:d.booking}),...(d.until?[el('th',{text:'有効期限'}),el('td',{text:d.until})]:[])))),
  el('div',{class:'rough-doc-top'},to,issuer),
  el('div',{class:'rough-doc-sum'+(d.owed?' is-owed':'')},el('span',{},DOC_TOTALS[key]+'（',v(c.currency,'通貨'),gstIncluded(c)?'・GST込み）':'）'),el('strong',{text:d.total})),
  el('p',{class:'rough-doc-intro rough-pre',text:d.intro||t.intro}),d.say?el('p',{class:'rough-doc-intro rough-doc-say rough-pre',text:d.say}):null,
  // A row is [内容, 数量, 金額, 単価, 説明] (a booking's 明細); without its own 単価 the 金額 is for one. The 説明 column is
  // there only when a line has one (Jobber's quote: Product / Service, Description, Qty., Unit price, Total).
  d.columns?el('table',{class:'rough-doc-table rough-doc-own'},el('thead',{},el('tr',{},d.columns.map(([x,cls])=>el('th',{scope:'col',class:cls||'',text:x})))),
   el('tbody',{},d.cells.length?d.cells.map(r=>el('tr',{class:r.cls||''},r.map((x,i)=>el('td',{class:d.columns[i]?.[1]||'',text:x})))):el('tr',{},el('td',{colspan:d.columns.length,class:'is-none',text:d.empty||'この期間の取引はありません。'})))):null,
  ...(d.columns?[]:[d.rows.some(r=>r[4])]).map(desc=>el('table',{class:'rough-doc-table'+(desc?' has-desc':'')},el('thead',{},el('tr',{},['内容',...(desc?['説明']:[]),'数量','単価','金額'].map(x=>el('th',{scope:'col',text:x})))),
   el('tbody',{},d.rows.map(r=>row(r[0],...(desc?[r[4]||'']:[]),r[1],r[1]?r[3]??r[2]:'',r[2]))))),
  el('div',{class:'rough-doc-totals'},...(d.totals?d.totals.map(([k,x])=>el('div',{},el('span',{text:k}),el('span',{text:x}))):[el('div',{},el('span',{text:'小計'}),el('span',{text:d.subtotal||d.total})),
   gstIncluded(c)&&!NO_GST_LINE.includes(key)?el('div',{},el('span',{text:'うちGST（'+GST_RATE+'%）'}),el('span',{text:d.gst??gstOf(d.subtotal||d.total)??'（GSTの金額）'})):null]),
   // Money received that is not for the lines above (a fee taken back: what went to the booking).
   ...(d.more||[]).map(([k,x])=>el('div',{},el('span',{text:k}),el('span',{text:x}))),
   el('div',{class:'rough-doc-grand'+(d.owed?' is-owed':'')},el('span',{text:DOC_TOTALS[key]+(gstIncluded(c)?'（GST込み）':'')}),el('span',{text:d.total}))),
  notes.length?el('div',{class:'rough-doc-notes'},notes.map(x=>el('p',{class:'rough-pre',text:x}))):null,
  // A quote signed when approved says so (Jobber: the signature is kept at the bottom of the quote).
  d.sign?el('div',{class:'rough-doc-sign'},el('div',{class:'rough-doc-caption',text:d.sign.caption||'お客様の確認'}),el('p',{text:d.sign.text||'作業の内容と金額を確認しました。'}),d.sign.img?el('img',{class:'rough-doc-signimg',src:d.sign.img,alt:'お客様のサイン'}):null,el('div',{class:'rough-doc-signline'},el('span',{text:'お名前'}),el('strong',{text:d.sign.name||''}),d.sign.name?null:el('small',{text:'（お客様が完了確認の画面で入力すると、ここに入ります）'}))):null,
  el('p',{class:'rough-doc-ask',text:'ご不明な点は、'+[c.name,c.phone,c.email].filter(Boolean).join('・')+' までお問い合わせください。'}),
  el('div',{class:'rough-doc-foot'},el('span',{text:d.no+'・'+label+' '+d.total}),el('span',{text:'1 / 1 ページ'})));
}
// On screen the A4 page keeps its shape and is scaled down to fit, as a PDF viewer does.
const PAGE_WIDTH=680;
// A paper that opens big when pressed (.rough-doc-zoom) says so while the cursor is on it.
export const zoomHint=()=>el('span',{class:'rough-doc-hint','aria-hidden':'true',text:'押すと大きく見られます'});
export function fitPage(page){
 const box=el('div',{class:'rough-doc-fit'},page,zoomHint());
 new ResizeObserver(([e])=>{page.style.zoom=String(Math.min(1,e.contentRect.width/PAGE_WIDTH));}).observe(box);
 return box;
}
// Print or save one document as PDF with the browser, showing only the page.
export function printDocument(doc){
 const copy=doc.cloneNode(true);copy.style.zoom='';
 const root=document.documentElement,box=el('div',{id:'rough-print'},copy);
 const done=()=>{box.remove();root.classList.remove('rough-printing');removeEventListener('afterprint',done);};
 document.body.append(box);root.classList.add('rough-printing');addEventListener('afterprint',done);print();
}
async function calendarDialog(){
 // Loaded here, since it reads this file.
 const {startsOn,fullIn,firstOnForm}=await import('./rough-calendar-view.js');
 const service=state.services.find(x=>x.active&&x.mins),len=service?service.mins/60:1,hm=h=>Math.floor(h+1e-6)+':'+String(Math.round(h*60)%60).padStart(2,'0');
 let month=new Date(2026,11,1);
 const box=el('div',{});
 const draw=()=>{
  const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),cells=[];
  const picked=help(''),times=el('div',{class:'rough-form-times'});
  const off=(d,why)=>el('div',{class:'cal-day closed','aria-disabled':'true',...(why?{title:why}:{})},String(d),el('small',{text:why==='満了'?why:why?'休み':''}));
  for(let i=0;i<first.getDay();i++)cells.push(el('div',{class:'cal-day cal-blank'}));
  for(let d=1;d<=new Date(y,m+1,0).getDate();d++){const date=new Date(y,m,d),reason=closedReason(date,state.regular,state.closures),starts=reason?[]:startsOn(ymd(date),len);
   cells.push(reason?off(d,reason):!starts.length?off(d,ymd(date)<firstOnForm()||ymd(date)===TODAY&&!fullIn(TODAY,0,24)?'':'満了'):el('button',{type:'button',class:'cal-day cal-open',onclick:e=>{box.querySelectorAll('.cal-open.selected').forEach(x=>x.classList.remove('selected'));e.currentTarget.classList.add('selected');picked.textContent=(m+1)+'月'+d+'日（'+WEEK[date.getDay()]+'）';times.replaceChildren(...starts.map(h=>el('span',{text:hm(h)})));times.scrollIntoView({block:'nearest'});}},String(d),el('small',{text:hm(starts[0])+'〜'})));}
  box.replaceChildren(el('div',{class:'rough-calendar'},el('div',{class:'calendar-heading rough-cal-head'},button(icon('chevron-left'),()=>{month=new Date(y,m-1,1);draw();},{'aria-label':'前の月'}),el('span',{text:y+'年'+(m+1)+'月'}),button(icon('chevron-right'),()=>{month=new Date(y,m+1,1);draw();},{'aria-label':'次の月'})),el('div',{class:'calendar-grid'},WEEK.map(w=>el('b',{text:w})),cells)),picked,times);
 };
 draw();
 roughDialog('予約フォームのカレンダー',box,{width:620,tip:'お客様が予約フォームで見るカレンダーの例です。\n保存した営業時間・定休日・臨時休業と、今の予約が入っています。\n\n日を押すと、その日に選べる、始まりの時刻が下に出ます。\n休みの日と、満了の日は押せません。'+(intake().lead?'\n「予約を受ける最短の日」より前の日も押せません。':'')+(service?'\n\n時刻は「'+service.name+'」の例です。\n作業時間は、'+minsText(service.mins)+'で計算しています。':'')});
}

const REQUIREMENTS={
 company:[
 ['会社名・住所・連絡先（電話・メール）・ウェブサイトURL・タイムゾーンを会社情報にまとめる','仕様書/設定.md 会社情報1'],
 ['通貨も会社情報で持つ（業者ごとの地域・通貨・タイムゾーン）','仕様書/共通条件.md 業者・2026-12-01 会社情報A採用'],
 ['並び順：会社名 → 電話・メール → 住所 → 営業時間 → ウェブサイト → タイムゾーン・通貨','2026-12-02 本人指摘'],
 ['営業時間・定休日・臨時休業も同じ会社情報の画面で設定する','仕様書/設定.md 会社情報1'],
 ['基本情報を途中で省略しない','2026-11-30 本人指定'],
 ['定休日を「毎週」「隔週」「月内の第1〜第5の曜日（複数選択）」から設定できる','仕様書/設定.md 会社情報2'],
 ['隔週は選んだ基準日から2週間ごとに判定し、月内の第○曜日の指定とは区別する','仕様書/設定.md 会社情報2'],
 ['臨時休業は日付・期間で指定できる','仕様書/設定.md 会社情報2'],
 ['定休日と臨時休業は別々の表で見せる（休日タブで横に並べる）','2026-12-02 本人指定'],
 ['ページ内タブ（基本情報／休日／反映先）で分け、スクロールを減らす。1つのタブには保存の動きを1種類だけにする','2026-12-02 本人と合意'],
 ['休業理由の入力・表示を設けない','2026-11-30 本人指定'],
 ['営業時間と休日を予約フォームのカレンダーに反映し、休みの日は「休み」と表示して選べなくする','仕様書/設定.md 会社情報3'],
 ['反映先（メール署名・見積書と請求書の発行者情報・予約フォームのカレンダー）を、行ごとに分けて同じ画面から確認できる','2026-12-02 本人提案'],
 ['反映先の一覧は1か所の定義から作り、反映先が増減しても画面と実際がずれない','2026-12-02 本人と合意'],
 ['基本情報と営業時間は「会社情報を保存」1つでまとめて保存する（B案）','2026-12-02 本人選択'],
 ['保存の動きはアプリ共通：入力欄は下の保存ボタン、一覧の行は追加・編集画面の「保存」でその場で確定。固定の保存ボタン・自動保存・まとめて保存は使わない','2026-12-02 本人と合意'],
 ['休日を追加・変更・削除したら、右下の短い通知で確定したことを伝える','2026-12-02 本人と合意'],
 ['入力欄・表・ボタンを600pxの1本の列にそろえ、文字と編集ボタンを近づける（入力欄のない反映先タブの表だけ最大760px）','2026-12-02 本人指摘'],
 ['反映先の表は、名前と場所の2行・項目ごとの札・同じ形のボタンで、翻訳で文字が長くなっても崩れない','2026-12-02 本人指摘'],
 ['時刻・日付の欄は既存の「勤務予定」と同じブラウザ標準の欄（アイコンの大きさも既存と同じ、押すと選ぶ画面が開く）','2026-12-02 本人指摘'],
 ['入力の誤りは、その欄の下に表示する','見やすさの調整'],
 ['ABN（事業者番号）とGST（消費税）の申請（している／していない）を、会社情報の最初からある欄にする。ヒアリングシートの答えを最初の値に入れる','2026-12-11 本人と合意'],
 ['ABNは11桁の数字で、どの業者も必須（GST抜きで75ドル以上の取引の領収書に要る）','オーストラリアの消費者法・税務署（ATO）の決まり'],
 ['管理画面の配色は全社共通（会社ごとの色設定を置かない）','仕様書/設定.md 会社情報1'],
 ['管理者権限以上だけが変更できる','仕様書/設定.md 3'],
 ['表示例はオーストラリア・AUD・シドニー','CLAUDE.md 製品の現行設計'],
 ['ServiceLifeの外枠・部品・色を変えず、要件にない項目を足さない（ボタンの文字色も既存の標準どおり）','CLAUDE.md・2026-12-02 本人指定'],
 ['選択肢（チェックボックス）や操作アイコンは押しやすい大きさにする','2026-12-02 本人指摘']],
 signatures:[
 ['「メール署名」（メール本文の最後に付く）と「発行者情報」（PDFに載る発行者の情報）を分けて扱う','2026-12-02 本人と合意'],
 ['使い回すものなので、会社情報とは分けて、設定メニューの独立した項目（「署名・書類」）として置く','2026-12-02 本人指定'],
 ['署名は返信テンプレートと同じように、追加・編集・削除できる','2026-12-02 本人提案'],
 ['メールの種類ごとに、使う署名を選べる','2026-12-02 本人提案'],
 ['発行者情報にABNを載せる（入っていれば、どの書類にも）','2026-12-11 本人と合意（ATOの決まり）'],
 ['GSTを申請している業者は、請求書の見出しを「Tax invoice」にし、書類にGSTの金額を載せる。申請していない業者は「GST込み」と書かない','2026-12-11 本人と合意（ATOの決まり・Jobber）'],
 ['GSTを申請している業者は、領収書（1か月分も）にも「Tax invoice」を付ける（その場払い・前払いのお客様は、領収書しか受け取らないため）','2026-12-11 ATOの決まり（business.gov.au）'],
 ['GSTを申請している業者が、Tax invoiceを出した後に返金した時は、調整書（Adjustment note）を作る（元の書類の番号・理由・減額・GST込み）','2026-12-11 ATOの決まり（GST法の規則）'],
 ['メールの種類は機能から自動で並び、人が追加しない。新しい種類には「標準の署名」が入る（つなぎ忘れが起きない）','2026-12-02 本人と合意'],
 ['「標準の署名」は必ず残り、使われている署名は代わりを選んでから削除する','2026-12-02 本人と合意'],
 ['署名・発行者情報は会社情報を参照し、会社情報を保存すると自動で変わる（スプレッドシートの「=」のように連動）','2026-12-02 本人指定'],
 ['会社情報から自動で入る部分が分かるように印を付け、連動していることを説明書きで伝える','2026-12-02 本人指定'],
 ['希望に応じて、送信したスタッフの表示名を署名に入れられる','仕様書/設定.md メールと返信タイミング'],
 ['差出人は、どのスタッフが送っても業者の共通アドレス','仕様書/共通条件.md 12'],
 ['発行者情報はこの画面では編集せず、会社情報で変更する','2026-12-02 本人指定'],
 ['署名の種類を選んだら、切り替えてよいかを確認し、切り替わったら右下の通知で伝える','2026-12-03 本人指定（設定の全画面で確認）'],
 ['管理者権限以上だけが変更できる','仕様書/設定.md 3']]};
REQUIREMENTS.users=[
 ['スタッフの追加・変更は左サイドバーの「利用者アカウント」（表側）、役割ごとの範囲の大枠は設定（裏側）で決める','2026-12-02 本人指定'],
 ['権限は「管理者権限以上」と「一般スタッフ」に分け、機能ごとに見る・登録・変更・削除の範囲を決める','仕様書/共通条件.md'],
 ['スタッフアカウントの追加・変更・削除は管理者権限以上だけ（固定）','仕様書/設定.md 利用者アカウント3'],
 ['一般スタッフは顧客情報を修正・削除できない（固定）','仕様書/顧客名簿.md'],
 ['会社管理者は全機能を使え、範囲を変更できない（最低1人必要）','誤操作の防止'],
 ['部署の一覧は同じ画面で管理し、所属は利用者アカウントで選ぶ','仕様書/設定.md 利用者アカウント1'],
 ['オーナーを含む5名の基本枠と、6人目からの追加枠の案内','仕様書/設定.md 利用者アカウント5'],
 ['役割の範囲は一覧で一目で比べられる','見やすさの調整'],
 ['範囲の変更は編集画面の「保存」でその場で反映し、通知で伝える（アプリ共通の動き）','CLAUDE.md 保存の動き'],
 ['契約で使っていない機能は範囲の一覧に出さない','仕様書/設定.md 業者別の機能・項目設定']];
REQUIREMENTS.services=[
 ['料金表の1行が、そのまま予約フォームの1行になる。予約フォームに反映しないものは置かない','2026-12-02 本人指定'],
 ['一覧は「サービス名・通常料金・期間・増減・予約フォームの料金・作業時間・稼働中・操作」。編集画面も同じ項目だけ','2026-12-03 本人と合意'],
  ['入力するのは通常料金と増減だけ。予約フォームの料金は自動で計算し、手で書き換えない','2026-12-03 本人と合意'],
  ['サービス1つずつに乱数の番号（ID）を持たせ、一度使った番号は二度と使わない。名前や料金を変えても番号は変わらない','2026-12-03 本人指定'],
 ['通常料金は業者のホームページの金額をそのまま入れる。こちらで税率を計算しない','2026-12-03 本人指定'],
 ['「+GST」と書いている業者は、税込みの料金をヒアリングシートで教えてもらって入れる','2026-12-03 本人指定'],
 ['稼働中だけ予約フォームに出し、停止中は出さない。業者が自分で追加・編集・削除できる','2026-12-02 本人指定'],
 ['キャンペーンなどは増減（割引・割増）に入れる。通常料金は書き換えない','2026-12-02 本人指定'],
 ['一覧の増減は、なければ0、割引は赤でマイナス、割増は青でプラス。追加・編集画面も同じ並びと色','2026-12-03 本人指定'],
 ['増減は％ではなく金額で入れる（例：$550の10%割引なら、割引・55）','2026-12-03 本人指定'],
 ['増減の期間は「無制限」か「期間を指定」を選ぶ。期間を指定したら、その期間だけ効き、終わったら通常料金に戻る','2026-12-03 本人指定'],
  ['枠の大きさは変えない。長いサービス名は「…」で切り詰め、カーソルを当てると全文を出す','2026-12-03 本人指定'],
  ['画面の幅ごとの動きは管理画面全体の元の仕組み（ServiceLife）のまま。狭いときの料金表は、表の中だけ横に動かす','2026-12-03 本人指定'],
  ['増減の期間は、お客様が申し込んだ日で見る','2026-12-03 本人と合意'],
 ['サービス名と料金は業者のホームページに合わせる。お急ぎ便などはサービス名に含めて1行にする','2026-12-02 本人指定（議事録44項）'],
 ['選択肢・オプション・目安・料金の表記・説明・分類は持たない','2026-12-02 本人指定'],
 ['ホームページに載っていない追加料金（窓からの搬出など）は、業者が案件の見積書に足す','2026-12-02 本人と合意'],
 ['どの業種でも使う共通の項目にする','2026-12-02 本人指定'],
 ['予約フォーム・案件・見積もりは、この料金表を使う','仕様書/設定.md サービスと料金条件'],
 ['表示例はオーストラリア（AUD）。税率の表、物件の種類ごとの料金は作らない','2026-12-03 本人指定・2026-12-01 撤回済み'],
 ['表の帯は濃い緑（#1b5e20）に白い文字。サービス名以外の見出しは中央、料金の数字は右ぞろえ','2026-12-02 本人指定・参考画像'],
 ['保存の動きは設定の全画面で共通（「保存」で確定し右下に通知）','CLAUDE.md 保存の動き'],
 ['削除は一覧のゴミ箱から。「本当に削除しますか？復元できません」を、はい／いいえで確認する','2026-12-02 本人指定'],
 ['追加・編集を閉じる（キャンセル・×・Esc）ときは必ず確認する。入力があれば保存されていないことを伝え、なければ変更がないことを伝える','2026-12-02・03 本人指定'],
 ['管理者権限以上だけが変更できる','仕様書/設定.md 3']];
REQUIREMENTS.payments=[
 ['各種の決済会社との接続を、ここに取りまとめる','2026-12-03 本人指定'],
 ['主要な会社（Square・Stripe・PayPal・Eway）の枠組みを先に作る','2026-12-03 本人指定'],
 ['項目名は推測で決めず、接続する会社の項目名に合わせる（Location ID など）','2026-12-03 本人指定'],
 ['1つの業者が接続する会社は1社。会社を選んで、別の会社に変えることもできる','2026-12-04 本人と合意'],
 ['接続できているかを「接続をテスト」で確かめられる','2026-12-04 本人'],
 ['業者本人が決済会社の画面にログインして許可する。パスワード・アクセストークン・カード番号は当社へ提出してもらわない','2026-12-03 本人と合意'],
 ['キーが必要な会社（Eway）は、業者本人が管理画面に入れる。保存したあとは表示しない','2026-12-03 本人と合意'],
 ['支払いを受け取る拠点を、同じ画面で選べる','仕様書/設定.md 決済・請求・拠点'],
 ['料金と払い方は業者が決めているもの。支払いの時期は「後払い」「一部入金」「全額前払い」の3つから1つを、業者に合わせて当社が設定する','2026-12-05 本人と合意（豪州の業者・競合の調査から）'],
 ['一部入金の額は、金額の割合か決まった金額かを業者がこの画面で選び、数字を変えられる。残りは作業完了後に受け取る','2026-12-05 本人と合意'],
 ['作業完了の時に金額を確かめ、その場で受け取ったら領収書、受け取らなかったら請求書と決済リンクを自動で送る','2026-12-05 本人と合意（豪州では作業後にその場で払うのが普通）'],
 ['見積書で金額を直した時だけ、お客様の「はい」を待つ（後払い）','2026-12-05 本人と合意'],
 ['業者の画面では、支払いの時期と金額の決め方を切り替えられない','2026-12-03 本人と合意'],
 ['定期利用は、ヒアリングシートで必要と答えた業者だけに出す。当社がサーバーで切り替え、業者の画面では切り替えられない','2026-12-04 本人指定'],
 ['定期の請求は「1回ごと」か「1か月ごと」を、お客様ごとに選べる（ここは最初の値）。払う時は支払いの時期に従う：全額前払い＝1回ごとは予約の前・1か月ごとは前の月に翌月分（自動を選んだお客様は自動で引き落とし、それ以外は決済リンク）。後払い＝1回ごとは作業の後・1か月ごとは毎月まとめて。一部入金＝1回目だけ一部入金、その後は後払いと同じ','2026-12-10 本人と合意（大手の競合と同じ形）'],
 ['メールは自動送信だと分かり、業者が何もしなくてよいことが伝わる言葉にする','2026-12-04 本人指定'],
 ['メールの最後に、次にいつ、何のメールが自動で届くかを入れる','2026-12-04 本人指定'],
 ['こちらから送る催促などのメールは、朝7時から夜22時台まで送る。夜23時から翌朝7時に当たる分は翌朝7時に送る。お客様の操作への自動返信は、何時でもすぐ送る','2026-12-04 本人指定'],
 ['期日までに決済がない場合は、催促メールを一度のみ自動で送り、放置にも自動で対応する','2026-12-04 本人指定'],['後払いは作業完了後にその場で払う。後払い決済サービスとは別で、期日・催促は設けない','2026-12-04 本人'],['日時は「予約日時」と呼び、業者の画面とお客様へのメールで同じ言葉を使う。条件は「〜場合」と書く','2026-12-04 本人指定'],
 ['支払いがない分は「お客様の支払い待ち」にして、訪問しない','2026-12-04 本人'],
 ['決済の期限（全額前払い・一部入金）は2種類から選び、選んだ方の数字の欄だけを出す。後払いの業者には出さない','2026-12-03 本人と合意'],
 ['お客様の候補から選ぶ時は「はい」を省き、他の日時を提案した時だけ「はい」を待つ','AI案・確認中'],
 ['返事の期日と決済の期日は別。起きる順番に並べ、どこから数えるかが画面で分かるようにする','2026-12-04 本人指定'],['決済の期日は、決済会社の決まりではなく、業者の運用で決めるものだと分かる言葉にする','2026-12-04 本人指定'],['いつもの流れ（確定・決済・催促）を先に全部見せ、他の日時を提案した時は例外として一番下に、色を変えて置く','2026-12-04 本人指定'],
 ['お客様が返事をする期日は、最初は24時間。数字は業者が変えられる','2026-12-03 本人と合意'],
 ['お客様には、期日を実際の日付と時刻で見せる','2026-12-03 本人と合意'],
 ['1つのタブには保存の動きを1種類だけにする','2026-12-02 本人と合意'],
 ['「つなぐ」は「接続」と言い、説明は短く分かりやすくする','2026-12-04 本人指定'],
 ['項目名・値・備考を3列に分ける','2026-12-04 本人指定'],
 ['IDなどの項目を、鉛筆から業者が自分で入力・編集できる。画面の並びは変えない','2026-12-04 本人指定'],
 ['解除・切り替えは、はい／いいえで確認する','2026-12-02 本人指定'],
 ['管理者権限以上だけが変更できる','仕様書/設定.md 3']];
REQUIREMENTS.templates=[
 ['メールの文章を、設定の中の1か所にまとめる','2026-12-04 本人指定'],
 ['自動メールと、お客様への返信テンプレートを、ページ内タブで分ける','2026-12-04 本人希望'],
 ['鉛筆から文章を変え、「保存」で決まる','2026-12-04 本人指定'],
 ['リンクが付いた完成形を、「支払いのルール」にも例文として出す。文章の編集はここだけで行い、自動で反映する','2026-12-04 本人指定'],
 ['メールの最後に、次にいつ、何のメールが自動で届くかを入れる','2026-12-04 本人指定'],
 ['差し込み項目をボタンで入れ、前後に文章を足せる','2026-12-03 本人希望'],
 ['返信テンプレートの追加・編集・削除は、管理者権限以上だけ','仕様書/返信テンプレート.md'],
 ['削除と、閉じる前に、はい／いいえで確認する','2026-12-02 本人指定']];
const PENDING={templates:['名前（「メールテンプレート」「自動メール」はAI案）','左サイドバーの「返信テンプレート」をなくして、ここだけにするか','返信テンプレートの差し込み項目を、業者が追加・編集・削除する画面（値をどこから取るかが決まっていない）','見積書・請求書・領収書・当日の連絡・定期のメールの文章','キャンセルの時に会社に届くメールの文章','例文そのもの（AI案）'],payments:['支払い状況が依頼に反映される動き（この見本では動かない。予約一覧とサーバーで作る）','Stripeの接続方法（公式は、新しい仕組みにはログインして許可する形を勧めていない。今あるアカウントを接続する形としては残っている）','PayPalは、先に当社がPayPalの承認を受ける必要がある','Tyro・Zeller・Cloverを加えるか（Tyroは審査が必要。Zellerは資料を読めていない。Cloverは豪州での外部接続を確認できていない）','テストに失敗した時の見せ方（見本では必ず成功する）','依頼ごとに Location を変えるか','接続が切れた時の知らせ方','業者の今の決済ページへのリンクも使えるようにするか','請求ルールの中身と、請求書のGSTの書き方','決済リンクの有効期限','定期の支払い方・日数・自動の使う使わない・まとめて請求する日の項目（AI案。流れに必要な分だけ加えた）','定期の金額と頻度の設定画面','催促とキャンセルの時間の初期値（3時間・12時間はAI案）','予約日時が近く、催促やキャンセルの時間が取れない予約の扱い','「はい」の返事がない時の催促と自動キャンセル','決済リンクを確実に止められるか（PayPal・Ewayは未確認）','自動の引き落としを使える決済会社','申し込み済みの定期がある業者で、定期利用を「なし」に戻すときの扱い'],
 services:['金額が決まっていないもの（ASKなど）の見せ方。導入する業者の要望を聞いて、その時に決める（見本の「ASK」は仮の表示）','カレンダーの色・訪問前の準備資料の自動送信を残すか'],
 company:['営業時間の入力方法（曜日ごとに変えるか等）','休日設定の細かいUI','祝日の自動取得（未採用）','過ぎた臨時休業を一覧に残すか','正式名称と屋号を分けるか','住所を項目ごと（番地・Suburb・州・郵便番号）に分けるか'],
 signatures:['差し込み項目を返信テンプレートと共用する方法','メールの種類の最終的な一覧（口コミの案内は保留中）','領収書など他の書類にも発行者情報を載せるか','スタッフの表示名をどこから取るか（利用者アカウントのニックネームを想定）']};
function requirementsDialog(section){
 const key=REQUIREMENTS[section]?section:'company';
 const title=key==='users'?'利用者と権限':key==='payments'?'決済と請求（F案）':key==='templates'?'メールテンプレート':key==='signatures'?'署名・発行者情報':key==='services'?'サービスと料金（A案）':'会社情報（B案・修正版）';
 const rows=REQUIREMENTS[key].map(([text,source])=>el('tr',{},el('td',{text}),el('td',{class:'rough-ok',text:'○'}),el('td',{class:'rough-source',text:source})));
 roughDialog(title+'｜要件チェック表',el('div',{},
  help('○＝この見本で操作して確認できます。'),
  el('table',{class:'root-settings-table rough-req-table'},el('thead',{},el('tr',{},['要件','見本','根拠'].map(t=>el('th',{text:t})))),el('tbody',{},rows)),
  el('h3',{text:'まだ決まっていないこと（この見本では決めていません）'}),
  el('ul',{class:'rough-pending'},PENDING[key].map(t=>el('li',{text:t}))),
  help('管理者権限以上だけが開ける画面です（顧客対応・担当スタッフの権限では開けません）。')),{width:900});
}

// The settings of this sample tab (sessionStorage), kept as 予約一覧 keeps its bookings: only the parts that differ from the
// settings as they start (each top-level part of state, compared as JSON). Written when a step is told done (toast・undoToast:
// every save in 設定 tells it, 保存の動き) and when the tab is left or reloaded. 「見本を最初に戻す」 takes them away
// (rough-sample-reset), the staff colours (rough-staff.js) with them. In production the server keeps the vendor's settings.
const SETTINGS_STORE='sukimakun-preview-settings-1';
const settingsBase=Object.fromEntries(Object.keys(state).map(k=>[k,JSON.stringify(state[k])]));
let toldSettingsFull=false;
function keepSettings(){
 keepShut();
 const changed=Object.fromEntries(Object.keys(state).filter(k=>JSON.stringify(state[k])!==settingsBase[k]).map(k=>[k,state[k]]));
 try{if(Object.keys(changed).length)sessionStorage.setItem(SETTINGS_STORE,JSON.stringify(changed));else sessionStorage.removeItem(SETTINGS_STORE);}
 catch{if(toldSettingsFull||!document.body)return;toldSettingsFull=true;
  confirmPopup('この設定は、再読み込みで消えます',['この見本のタブに残せる量を超えたため、設定をブラウザに残せませんでした。','画面はこのまま使えますが、再読み込みすると、残せた所まで戻ります。'],{ok:'閉じる',tip:'見本の設定と予約は、このタブの中（ブラウザ）にだけ残しています。\n写真をたくさん付けると、残せる量を超えることがあります。\n\n左のメニューの「見本を最初に戻す」で、空きを作れます。'});}
}
addEventListener('pagehide',()=>{toldSettingsFull=true;keepSettings();});
try{const kept=JSON.parse(sessionStorage.getItem(SETTINGS_STORE)||'{}');
 for(const k of Object.keys(kept))if(k in state){state[k]=kept[k];if(k==='mails')for(const [type,m] of Object.entries(state.mails)){for(const x of ['subject','body'])if(x in m)m[x]=renameItems(type,m[x]);for(const x of Object.keys(m.notes||{}))m.notes[x]=renameItems(type,m.notes[x]);}if(k==='services')for(const x of state.services)issuedServiceIds.add(x.id);}
 // Kept in this tab before these were: the first values.
 state.intake.step??=30;for(const x of state.services)x.mins??=120;}catch{/* storage is off: the settings start fresh */}
keepShut();
addEventListener('rough-sample-reset',()=>{
 try{sessionStorage.removeItem(SETTINGS_STORE);}catch{/* nothing kept */}
 for(const k of Object.keys(state))if(k in settingsBase)state[k]=JSON.parse(settingsBase[k]);
 for(const k of Object.keys(state))if(!(k in settingsBase))delete state[k];
 resetStaffColors();keepShut();
});

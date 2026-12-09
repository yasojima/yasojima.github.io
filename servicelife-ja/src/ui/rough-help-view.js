import {el} from './elements.js';
import {routeHash} from '../core/router.js';

// Rough of ヘルプ (業務ナレッジ を作り替えたもの): for each screen, what it is for and how the usual
// work goes, in short text. Each screen will also get a subtitled operation video (操作動画, 議事録45項);
// the videos are not made yet. Questions about trouble go to the engineer in charge by mail.
const TOPICS=[
 ['/dashboard/','ダッシュボード','今日やることが一目で分かる画面です。',['一番上の「勤務開始」「勤務終了」で、今日の勤務を記録します。','「対応が必要」の行の「予約一覧で開く」で、その予約を開いて対応します。','「やること」は今日・今週・今月・今年で切り替えます。タスクとリマインダーはチェックで済みにします。']],
 ['/calendar/','予約スケジュール','予約一覧と同じ予約を、日と時間ごとに見る画面です。',['受付番号を押すと、その予約を開きます。日時や割り当ては予約の中で変えます。','新しい予約を止めたい時は、日付の下の「満了」（1日・午前・午後）か、時間のマスを押します。','休みの日は、設定の会社情報の「休日」で決めます。']],
 ['/appointments/','予約一覧','予約フォームから届いた予約を、受付から支払いまで1つずつ進める画面です。',['日時の候補から1つ選んで「日時を確定」を押します。','スタッフと車両を選んで「割り当てを確定」を押します。勤怠でその時間に働く人だけが出ます。','作業が終わったら「作業を終了」で金額を確かめ、お客様に確認とサインをもらいます。']],
 ['/customers/','顧客名簿','お客様ごとに、これまでの予約・連絡・支払いをまとめて見る画面です。',['名前・電話番号・受付番号・顧客IDで探します。']],
 ['/chat/','社内チャット','スタッフどうしの連絡と、タスクの頼み合いの場所です。',['メッセージの「タスクにする」で、担当と期日を決めてタスクにします。','タスクは、ダッシュボードの「やること」にも出ます。']],
 ['/tech-team/','勤怠','誰がいつ働くかを決める画面です。予約一覧の割り当ての候補になります。',['名前の横の鉛筆で、いつもの勤務（毎週）を変えます。','マスを押すと、その日だけの勤務や休みにできます。','「実績」で、ダッシュボードで押した勤務開始・終了の時刻を見ます。']],
 ['/licenses/','資格・許可証','スタッフの免許・資格と期限を管理する画面です。',['期限の6・3・1か月前に、ダッシュボードの「対応が必要」に出ます。','サービスに必要な資格は、設定の「資格による割り当て」で決めます。資格がない人は、予約一覧の割り当てに「！」が付きます。']],
 ['/vehicles/','車両の整備','車両ごとの登録・保険・点検の期限を管理する画面です。',['車両IDを押すと詳細が開きます。項目の鉛筆で、実施日・次の期限・状態を更新します。','「この車両の経費」で、その車両の経費を見たり申請したりできます。']],
 ['/company-documents/','事業所の登録書類','会社の届出・許可証・保険の証書などの控えを、部署ごとにしまっておく画面です。',['写真を選ぶと、提出用のPDFを自動で作ります。元の写真も残ります。','書類名を押すと履歴が開きます。「新版を追加」で更新し、前の版も取り出せます。']],
 ['/billing/','請求・入金管理','すべての予約のお金を1つの表で見る画面です。',['受付番号から予約を開き、受け取り・返金はその予約で記録します。']],
 ['/reports/','集計レポート','売上と広告の媒体ごとの成果を、グラフと数字で見る画面です。',['期間を選んで「売上」「広告の媒体」「人件費と利益」を切り替えます。','「リンクを作る」で、媒体ごとの印付きの予約フォームのリンクを作ります。','「CSVを出力」で表計算ソフトに取り出せます。']],
 ['/expenses/','経費','予約ごとの経費と、事業の経費をまとめる画面です。',['「経費を申請」で入れると確認待ちになり、管理者が承認します。','修正を頼まれた経費は、理由を読んで直し「修正して再提出」を押します。']],
 ['/settings/','設定','会社情報・料金・決済・メール・スタッフの権限など、各画面の動きを決める場所です。',['会社情報を保存すると、メールの署名と書類（見積書・請求書・領収書）に自動で反映します。']],
];
export function roughHelpView(me='',role='company_admin'){
 const node=el('section',{class:'bookings-content rough-tool rough-help'}),list=el('div',{class:'rough-help-list'});
 const search=el('input',{type:'search',placeholder:'知りたいことを入れて探す（例：満了、経費、サイン）','aria-label':'ヘルプを探す'});
 const paint=()=>{const q=search.value.trim().toLowerCase();
  const shown=TOPICS.filter(([,name,what,how])=>!q||[name,what,...how].join(' ').toLowerCase().includes(q));
  list.replaceChildren(...shown.map(([path,name,what,how])=>el('article',{class:'dashboard-card rough-help-card'},el('h3',{},el('a',{href:routeHash(role,path,new URLSearchParams({rough:'1'})),text:name})),el('p',{text:what}),
   el('ul',{},how.map(t=>el('li',{text:t}))),el('p',{class:'rough-help-video',text:'操作動画（字幕付き）：準備中'}))),...(shown.length?[]:[el('p',{class:'empty',text:'見つかりませんでした。言葉を変えて探してください。'})]));};
 search.addEventListener('input',paint);
 node.append(el('div',{class:'rough-compare-bar',role:'region','aria-label':'見本の説明'},el('strong',{text:'確認用の叩き台：ヘルプ'})),el('div',{class:'filters rough-exp-filters',role:'search'},search),list,
  el('p',{class:'root-setting-help',text:'画面が動かない・おかしいなど困った時は、担当エンジニアにメールでご連絡ください。'}));
 paint();
 return {title:'ヘルプ',titleIcon:'question-circle',node,mount(){},dispose(){}};
}

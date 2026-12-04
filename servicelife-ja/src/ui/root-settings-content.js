export const settingMenu=[
 ['設定トップ',[['overview','概要','home']]],['会社名',[['company','会社情報','building'],['branding','ロゴ・ブランド表示','palette']]],['請求',[['payments','決済サービス','credit-card'],['tax','売上税','percent'],['pricing','料金の設定ルール','tags'],['prepay','訪問前の決済','bolt']]],['連絡履歴',[['comms','SMS・メール','sms'],['notifications','通知','bell']]],['日常業務',[['offices','拠点一覧','map-marker-alt'],['inbox-filters','受信箱の振り分け条件','ban'],['feedback','お客様からのご意見','star'],['/settings/holidays/','会社の休業日','umbrella-beach']]],['売上',[['/settings/commissions/','歩合給','percent']]],['問い合わせ・対応依頼',[['sla-policy','対応時間の基準（SLA）','stopwatch'],['sla-departments','部署一覧','sitemap'],['sla-category-map','分類別の振り分け','tags'],['sla-routes','上位担当者への引き継ぎ先','level-up-alt']]],['AIアシスタント',[['ai-assistant','AIアシスタント','robot']]],['コンプライアンス',[['dispatch-lockout','資格による訪問割り当ての制限','shield-alt']]],['システム',[['users','利用者・権限','users-cog']]]];
export const settingsHeadings={
 overview:['設定トップ','各設定画面に移動できます。設定済みの項目には印が付きます。'],
 company:['会社情報','請求書、契約書、お客様への連絡に使用する自社情報です。'],
 branding:['ロゴ・ブランド表示','管理画面とお客様向けページの色を設定できます。'],
 payments:['決済サービス','請求書の発行と決済に使用するSquareまたはStripeを設定します。'],
 tax:['地域別の売上税率表','現場住所から請求書の税率を決めます。市、郡、州の標準税率の順に適用します。'],
 pricing:['物件種別の料金ルール','物件の種類に応じて作業料金を調整します。倍率が1.0なら基本料金、1.5なら50％増、0.9なら10％引きです。作業の種類を空欄にすると、その物件の全作業に適用します。'],
 prepay:['事前請求・前払い','個人宅への訪問前に登録済みのカードで自動決済し、無断キャンセルによる損失や未回収を減らします。顧客ごとの変更は顧客詳細から行えます。'],
 comms:['SMS・メールの設定','通知、契約の案内、リマインダーに使うメールとSMSの送信サービスを設定します。'],
 notifications:['予約に関する通知','自動で送る通知と、その文面を設定します。'],
 offices:['拠点一覧','営業所・支店を管理します。現場スタッフは所属する営業所を起点に移動します。'],
 'inbox-filters':['受信箱の振り分け条件','登録した送信元の会話は、受付担当者の受信箱で非表示になります。会話の「非表示」から追加するか、ここで登録してください。リストから外すと会話が再表示されます。'],
 feedback:['お客様からのご意見','作業完了後にアンケートを自動送信します。お客様の評価は担当スタッフのスコアに反映されます。'],
 'sla-policy':['対応時間の基準（SLA）','優先度ごとに、初回返信と解決までの目標時間を分単位で設定します。対象は 営業時間 です。営業時間外は計測を停止します。期限を超えた依頼は、引き継ぎ先に指定した管理者に通知します。'],
 'sla-departments':['部署一覧','依頼の振り分け・引き継ぎに使用する部署を設定します。 slug は、カテゴリ別の振り分けと管理者への引き継ぎに使用します。'],
 'sla-category-map':['分類別の振り分け','対応依頼が届いたときに、カテゴリ別に担当部署を決めます。以下の対応表で変更できます。'],
 'sla-routes':['上位担当者への引き継ぎ先','対応期限を過ぎた依頼の引き継ぎ先を設定します。営業所別の設定がある場合は全社共通の設定より優先します。'],
 'dispatch-lockout':['資格が無効な場合の派遣制限','資格が失効しているスタッフや必要な資格を持たないスタッフの割り当てを制限します。資格情報を整理する間は 警告 を使い、整理が済んだら ブロックに切り替えます。変更は60秒以内に反映されます。'],
 users:['利用者・権限','スタッフの登録、役割の割り当て、役割ごとの操作権限を管理します。']};
export const fieldLabels={sName:'会社名',sPhone:'電話番号',sEmail:'メールアドレス',sAddress:'住所',sTimezone:'タイムゾーン',sPrimary:'基本色',sAccent:'アクセントカラー',sGateway:'接続先サービス',sEnv:'利用環境',sSquareToken:'Squareアクセストークン',ppEnabled:'この会社全体で事前決済を有効にする',ppDaysBefore:'予約の何日前に決済するか',ppGraceHours:'自動キャンセルまでの猶予時間',nsEmailProvider:'メール配信サービス',nsFromName:'送信者名',nsFromEmail:'送信元メールアドレス',nsSgKey:'SendGridのAPIキー',nsSmtpHost:'SMTPホスト',nsSmtpPort:'SMTPポート',nsSmtpUser:'SMTPユーザー名',nsSmtpPass:'SMTPパスワード',nsSmtpTls:'TLSを使用（ポート587では推奨）',nsSmsProvider:'SMS配信サービス',nsStKey:'SimpleTextingのAPIキー',nsTwSid:'TwilioアカウントSID',nsTwToken:'Twilio認証トークン',nsTwPhone:'Twilioの電話番号',ntBooking:'予約確認',ntReschedule:'日程変更の通知',ntCancel:'キャンセルの通知',ntCompletion:'作業完了後のフォロー連絡',ntTechAssign:'現場スタッフの割り当て',ntTechJob:'担当スタッフへの新規作業通知',vcEnabled:'音声通話による予約確認を有効にする',vcWindowHours:'予約の何時間前に電話するか',vcMaxAttempts:'電話を試す最大回数',vcCallStart:'電話を開始できる時刻',vcCallEnd:'電話できる最終時刻',vcRequireConsent:'電話連絡への同意を必須にする',ignoreSearchInp:'',fbAutoSend:'ご意見のお願いを自動送信',fbSMS:'SMSで送信',fbEmail:'メールで送信',fbDelay:'送信までの待ち時間',fbSMSMsg:'SMS本文',fbEmailSubj:'メール件名',fbEmailMsg:'メール本文',fbLowThreshold:'通知対象とする評価',fbLowCreatesTicket:'サポートに問い合わせ',fbLowTicketPriority:'優先度',fbLowTicketCategory:'分類',fbLowRemovesTech:'このスタッフをお客様の希望担当者から外す',fbHighThreshold:'通知対象とする評価',fbHighSetsPreferred:'このスタッフをお客様の希望担当者に設定',fbHighReplacesOthers:'置き換える',lockoutEnabled:'資格に基づく派遣制限を有効にする',lockoutGrace:'有効期限後の猶予日数',lockoutCatMatch:'作業と資格の区分の一致を必須にする'};
export const fieldHelp={sPrimary:'サイドバー・見出し・ボタン',sAccent:'強調表示・選択中の項目',sSquareToken:'Squareの開発者画面で「アプリケーション」から「アクセストークン」を開きます',ppEnabled:'オフにすると、顧客ごとの設定にかかわらず自動決済を停止します。',ppDaysBefore:'0を指定すると訪問当日の朝に決済します。決済失敗時に対応する時間を確保するには、1〜3日前がおすすめです。',ppGraceHours:'決済に失敗した際、お客様が再決済用リンクで支払方法を更新できるように待つ期間です。この期間を過ぎると予約を自動キャンセルします。',ntBooking:'予約受付時にSMSとメールを送る',ntReschedule:'予約日時を変更したときにお客様へ通知',ntCancel:'予約を取り消したときにお客様へ通知',ntCompletion:'作業完了後に送るメッセージ',ntTechAssign:'担当スタッフが決まったときにお客様へ通知',ntTechJob:'新しい作業を割り当てたら現場スタッフへSMSで通知',vcEnabled:'初期設定はオフです。SMSとメールに応答がなく、予約が未確認のお客様だけに発信します。',vcRequireConsent:'電話連絡に同意したお客様にのみ発信する（米国の電話消費者保護法への対応として推奨）',fbDelay:'作業完了からの経過時間',lockoutEnabled:'オフにすると、資格の確認も割り当て制限の記録も行いません。',lockoutGrace:'期限を過ぎた資格を何日間有効とみなすかを設定します。0日で即失効、最大365日です。',lockoutCatMatch:'チェックを外すと、区分を問わず有効な資格が1つあれば割り当てられます。作業の種類と資格の対応表を整備中の場合に使えます。'};
export const overviewGroups=[['決済・入金',[
 ['/settings/payments/','決済会社','Squareは未設定です','Stripe・Squareの認証情報、接続テスト、決済会社の切り替え'],['/settings/billing-policies/','請求ルール','割り当てはありません','顧客ごとの請求ルールと標準設定']]],['現場管理',[
 ['/settings/job-types/','作業の種類ごとの施工手順','作業の種類8件中、設定済み0件','作業の種類ごとの手順を、現場スタッフの作業画面に表示します。'],['/settings/tech-permissions/','現場スタッフの権限','お客様による日時選択はオフ・作業開始の受付枠は30分','お客様による日時選択と、スタッフが作業開始を記録できる時間幅の設定']]],['お客様への連絡',[
 ['/settings/review-links/','口コミ投稿リンク','設定済み','GoogleとYelpの口コミURLと、案内先の振り分け方法']]],['売上',[
 ['/settings/commissions/','歩合給のプラン','プランはありません','営業担当・現場スタッフの歩合給プランと自動割り当て']]],['管理者用ツール',[
 ['/admin-tools/audit-log/','ログ監視','表示','誰がいつ何を変更したかを、条件で絞り込んで確認できます。'],['/admin-tools/worker-health/','バックグラウンド処理の稼働状況','実行','通話連携・バックグラウンド処理・メール受信・音声文字起こしの稼働状況です。'],['/admin-tools/legacy-sync/','旧システムのデータ同期エラー','未解決の問題はありません','旧システムから取り込んだデータのうち、確認が必要な記録です。'],['/admin-tools/square-unlinked/','顧客とひも付いていないSquare決済','242 unlinked','顧客にひも付いていないSquareの決済です。該当する顧客を選んでください。'],['/admin-tools/dispatch-lockout-readiness/','派遣制限の準備状況','表示','資格による割り当て制限を有効にする前の確認']]]];

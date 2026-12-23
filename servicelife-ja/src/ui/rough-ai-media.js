// スキマくんAIの写真・動画: the photos and videos the customer sent with a booking are shown as they are (the screen's own strip and
// viewer). What is in them is never read: a request for that is refused in the fixed words. No page and no network here.
export const MEDIA=/写真|動画|画像|映像|ビデオ|しゃしん|どうが|\b(photos?|pictures?|pics?|videos?|images?)\b/i;
export const NO_ANALYSIS='申し訳ございません。写真・動画の解析には対応しておりません。「〇〇さんの予約に入っている動画を出して」のようにご依頼いただければ、お出しできます。';
export const ANALYSE=/解析|分析|判定|判断|診断|鑑定|認識|読み取|読んで|見分け|推定|予測|数えて|かぞえて|写って|映って|うつって|何が(入|見)|見積も|見積り|量(は|を|が|って)|大きさ|サイズ|重さ|体積|何立米|何トン|何個|いくら|(説明|要約|まとめ)て|説明して|要約して|確認して(問題|危|壊)|\b(analy[sz]e|identify|recogni[sz]e|describe|estimate|count|detect|summari[sz]e)\b|what('s| is| are)\s+in|how (many (items|things)|big|heavy|much)/i;
// Other papers and pictures: a receipt, a licence, a staff picture, the clock's picture; and work to be done with a photo.
const NOT_THIS=/領収書|レシート|証書|免許|資格|経費|打刻|顔|アイコン|プロフィール|スタッフの写真|車両|receipts?|licen[cs]e/i;
const HOWTO=/どうやって|どうやる|どうすれば|どうしたら|どこで|どこから|どこに|やり方|方法|仕方|手順|使い方|できますか|には\s*[?？]?\s*$|\bhow (do|can|should|to)\b|\bwhere (do|can)\b/i;
const TASK=/頼んで|頼む|お願いして|送って|送る|撮って|撮る|撮影|付けて|添付|アップロード|もらって|依頼して|伝えて|確かめる|削除|消して|\b(send|take|attach|upload|ask|tell|remind|delete)\b/i;
const WORK=/作業(前|後|中)?の?(写真|画像|動画)|ビフォー|アフター|\b(before|after)\b/i;
const SHOW=/出して|だして|見せて|みせて|見たい|みたい|開いて|ある|ない|入って|は\s*$|[?？]|写真\s*$|動画\s*$|確認|チェック|\b(show|open|see|view|any|get|find)\b/i;
const STRONG=/(写真|動画|画像|映像|ビデオ)[^、。]{0,4}(出して|見せて|みせて|見たい|開いて|表示)/;
const VIEW=/(写真|動画|画像|映像|ビデオ)\s*(は|も|を)?\s*(全部|ぜんぶ|すべて|出せ(る|ます))|入って(い)?ない\s*(です)?か?\s*[?？]|届いた\s*(写真|動画|画像|映像|ビデオ)|^\s*(photos?|videos?|pictures?)\b.*\b(for|from|of)\b|^\s*(写真|動画|画像|映像|ビデオ)\s*(は|も|を)?\s*[?？。]*$|(写真|動画|画像|映像|ビデオ)\s*(は|も|を)?\s*(ください|下さい|ちょうだい|お願い(します)?|確認|来た|きた|届いた)[?？。]*$|[A-Za-zァ-ヺー]\s+(写真|動画|photos?|videos?|pictures?)\s*$|表示して|\b(do|have|has|did)\b.*\b(photos?|videos?|pictures?)\b|出して|だして|見せて|みせて|見たい|みたい|見れる|見られる|開いて|(確認|チェック)し(たい|て)|(ある|あります|入って(い)?(る|ます)|届いて(い)?(る|ます)|来て(い)?(る|ます))\s*(か(な)?|の)?\s*[?？。]*$|の\s*(写真|動画|画像|映像|ビデオ)(\s*(と|・|や|、)\s*(写真|動画|画像|映像|ビデオ))*\s*(は|も)?\s*[?？。]*$|\b(show|open|see|view|get|find|pull up|any)\b/i;
const ELSE=/ロゴ|ホームページ|サイト|バナー|変えたい|整理|何枚まで|(写真|動画|画像)\s*(の|が)?\s*(ない|無い|ある|入った|付いた)\s*(予約|お客)|(でき|送れ|開け|見(ら)?れ|再生され)(ない|ません)|\blogo\b/i;
export const mediaKind=t=>{const p=/写真|画像|しゃしん|photo|picture|\bpics?\b|image/i.test(t),v=/動画|映像|ビデオ|どうが|video/i.test(t);return p&&!v?'photo':v&&!p?'video':'all';};
// null: not this. {refuse} the fixed words; {work} the staff's own photos; {kind} the ones to show.
export function mediaAsk(raw){
 // 送ってきた写真・撮ってもらった動画: which pictures, not work to be done.
 const t=String(raw).replace(/(送って|撮って|送られて)\s*(き|くれ|くださっ|もらっ|いただい)?た/g,'届いた');
 if(!MEDIA.test(t)||NOT_THIS.test(t))return null;
 // 「写真を解析できますか」 is a request too, not a question of how.
 if(/解析|分析|判定|診断|鑑定|\banaly[sz]e|\bidentify\b/i.test(t)&&!/頼んで|頼む|伝えて/.test(t))return {refuse:true};
 if(HOWTO.test(t))return null;
 if(ANALYSE.test(t)&&!TASK.test(t))return {refuse:true};
 if(TASK.test(t))return null;
 if(WORK.test(t))return SHOW.test(t)?{work:true}:null;
 // Only when they are to be shown, or asked whether they are there; the words alone (写真を整理する・動画が再生できない) are something else.
 return VIEW.test(t)&&(STRONG.test(t)||!ELSE.test(t))?{kind:mediaKind(t)}:null;
}
export const mediaWord={photo:'写真',video:'動画',all:'写真・動画'};
export const mediaOf=(list,kind)=>(list||[]).filter(m=>kind==='all'||m.kind===kind);
export const countText=list=>{const p=mediaOf(list,'photo').length,v=mediaOf(list,'video').length;return [p?'写真 '+p+'枚':'',v?'動画 '+v+'本':''].filter(Boolean).join('・')||'なし';};
// The words to find the booking with: the request without the words for the pictures.
export const withoutMedia=t=>String(t).replace(/(に|の中に)?\s*(入って|届いて|付いて|ついて|送られて(き)?て?)(い)?(る|た)\s*/g,'の').replace(/の?\s*(写真|動画|画像|映像|ビデオ)(\s*(と|・|や|、|も)\s*(写真|動画|画像|映像|ビデオ))?/g,'の予約').replace(/予約の予約/g,'予約').replace(/\b(photos?|pictures?|pics?|videos?|images?)\b(\s+(and|or)\s+(photos?|pictures?|videos?))?/gi,'booking');

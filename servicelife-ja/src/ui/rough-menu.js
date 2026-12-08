// The left menu of the new screens (?rough=1). Screens not listed here are
// either being merged into a listed one or removed; until that is done they
// still open from the original menu (?rough=0).
const MENU = [
  ['メインメニュー', [
    ['/dashboard/', 'ダッシュボード'],
    ['/my-day/', '本日の予定'],
    ['/calendar/', '予約スケジュール'],
    ['/appointments/', '予約一覧'],
    ['/customers/', '顧客名簿'],
    ['/chat/', '社内チャット'],
  ]],
  ['現場管理', [
    ['/tech-team/', '現場スタッフ一覧'],
    ['/licenses/', '資格・許可証'],
    ['/time-tracking/', '作業時間の記録'],
    ['/tech-team/leaderboard/', 'スタッフ別の実績順位'],
  ]],
  ['営業・請求', [
    ['/billing/', '請求・入金管理'],
    ['/reports/', '集計レポート'],
    ['/expenses/', '経費'],
    ['/satisfaction/', '顧客満足度'],
  ]],
  ['システム', [
    ['/admin-tools/audit-log/', 'ログ監視'],
    ['/settings/', '設定'],
  ]],
];

// Only the screens this role could open in the original menu are shown.
export function roughMenu(catalog, role) {
  const allowed = new Set((catalog.menus[role] || []).map(item => item.route));
  return MENU.flatMap(([group, items]) => items
    .filter(([route]) => allowed.has(route))
    .map(([route, label]) => ({ group, route, label })));
}

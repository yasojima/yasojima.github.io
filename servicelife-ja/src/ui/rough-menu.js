// The left menu of the new screens (?rough=1). Screens not listed here are
// either being merged into a listed one or removed; until that is done they
// still open from the original menu (?rough=0).
const MENU = [
  ['メインメニュー', [
    ['/dashboard/', 'ダッシュボード'],
    ['/calendar/', '予約スケジュール'],
    ['/map/', '地図'],
    ['/appointments/', '予約一覧'],
    ['/customers/', '顧客名簿'],
    // 全員のMSG (rough-customers-view.js). The number of customers waiting is beside its name (rough-customers-msg.js).
    ['/messages/', 'MSG'],
    ['/chat/', '社内チャット'],
  ]],
  ['現場管理', [
    ['/tech-team/', '勤怠管理'],
    // 資格・車両 holds the old 資格・許可証 and 車両の整備 as tabs (rough-due-view.js); スタッフの成績 holds
    // the old 実績順位, 業績コンテスト and 自分のコンテスト成績 (a 担当スタッフ sees only their own). 作業時間の記録 is
    // 勤怠管理 › 記録.
    ['/licenses/', '資格・車両'],
    ['/company-documents/', '会社の書類'],
    ['/supplies/', '備品'],
    ['/tech-team/leaderboard/', 'スタッフの成績'],
  ]],
  ['営業・請求', [
    ['/billing/', '請求・入金管理'],
    ['/reports/', '集計レポート'],
    ['/ads/', '広告媒体'],
    ['/expenses/', '経費'],
    ['/satisfaction/', '顧客満足度'],
  ]],
  // Provisional contents of the special-documents section: shown only to vendors
  // with it switched on (vendorHides), until the section is rebuilt for them.
  ['特殊な資格・提出書類', [
    ['/compliance/pa-reporting/', 'ペンシルベニア州の四半期報告'],
    ['/compliance/reports/pa-dept-ag/', 'ペンシルベニア州農務局'],
    ['/compliance/reports/nj-dep/', 'ニュージャージー州環境保護局'],
    ['/compliance/reports/ny-dec/', 'ニューヨーク州環境保全局'],
    ['/compliance/reports/md-mda/', 'メリーランド州農務局'],
    ['/compliance/reports/de-dda/', 'デラウェア州農務局'],
  ]],
  ['システム', [
    ['/help/', 'ヘルプ'],
    ['/admin-tools/audit-log/', 'ログ監視'],
    ['/settings/', '設定'],
  ]],
];

// Screens every role opens in the new screens, even where the original menu had them only for
// some roles: each screen limits by role what is shown and what can be changed.
const EVERYONE = ['/dashboard/', '/calendar/', '/map/', '/chat/', '/tech-team/', '/expenses/', '/licenses/', '/vehicles/', '/supplies/', '/help/'];
// Screens added in the new screens only (no original screen), or opened by more roles than in the original menu, with
// the roles added. 本日の予定 (/my-day/) is not in the menu: it is 今日やること on the dashboard, and an old link to it moves
// there (rough-myday-view.js), for 会社管理者 too.
const ADDED = { '/messages/': ['company_admin', 'csr'], '/company-documents/': ['company_admin'], '/ads/': ['company_admin'], '/my-day/': ['company_admin'], '/tech-team/leaderboard/': ['technician'] };
// The name of a screen whoever looks (a role that cannot open it is told which screen it was).
export const roughLabel = path => MENU.flatMap(([, items]) => items).find(([route]) => route === path)?.[1] || '';
// The screens in the menu of the person looking now (app.js, before the screen is made).
export const menuNow = { paths: [] };
export const roughOpens = (role, path) => EVERYONE.includes(path) || !!ADDED[path]?.includes(role);
// Only the screens this role could open in the original menu (and the shared ones) are shown.
export function roughMenu(catalog, role) {
  const allowed = new Set([...(catalog.menus[role] || []).map(item => item.route), ...EVERYONE, ...Object.keys(ADDED).filter(path => ADDED[path].includes(role))]);
  return MENU.flatMap(([group, items]) => items
    .filter(([route]) => allowed.has(route))
    .map(([route, label]) => ({ group, route, label })));
}

import { staffAvatar } from './rough-staff.js';
// The face at the start of a person's row, the same on every list of staff whose rows are 44px (勤怠管理, スタッフの成績, 集計レポート's 勤怠,
// 設定 › スタッフとチーム, 打刻くん): as large as the row allows, so a photo can be told apart (2026-12-16 本人「このアイコンちっちゃいと
// 思うんだよね…写真乗っかったらかなりちっちゃい気がする」). It reaches into the cell's own space above and below, so the row
// stays as tall as the words make it.
export const LIST_FACE = 36;
export function listFace(name) {
  const face = staffAvatar(name, LIST_FACE);
  face.style.marginBlock = '-8px';
  return face;
}

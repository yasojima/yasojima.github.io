// Published copy (GitHub Pages): there is no sending server, and public pages
// never send mail. This file replaces the confirmation server's test-mail
// module when the public copy is built, so the switch is not shown at all.
export const mailTestAvailable = false;
export const mailTestOn = () => false;
export function setMailTest() {}
export async function sendTestMail() {
  return { ok: false, reason: '公開ページからはメールを送りません。' };
}

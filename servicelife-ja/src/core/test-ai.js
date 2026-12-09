// Published copy (GitHub Pages): anyone can open these pages, so they never reach the AI on the
// confirmation Mac. This file replaces the confirmation server's test-ai module when the public
// copy is built, so the button is not shown at all.
export const aiTestAvailable = false;
export async function expenseDraft() {
  return { ok: false, reason: '公開ページからはAIを使いません。' };
}

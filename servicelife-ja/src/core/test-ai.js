// Published copy (GitHub Pages): anyone can open these pages, so they never reach the AI on the
// confirmation Mac. This file replaces the confirmation server's test-ai module when the public
// copy is built; スキマくんAI answers that it works only on the Mac version.
export const aiTestAvailable = false;
export const AI_MODELS = [];
export const aiModel = () => '';
export function setAiModel() {}
export function logCheck() {}
export async function askModel() {
  return { ok: false, reason: 'この公開ページでは、スキマくんAIは動きません。AIを入れたMacで開いた版（今は試作）で動きます。' };
}

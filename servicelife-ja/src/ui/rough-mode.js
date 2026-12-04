// The draft screens (設定・予約一覧・ダッシュボード) stay on in this tab once a
// ?rough=1 address is opened, so the left menu moves between them instead of
// falling back to the original screens. ?rough=0 shows the originals again.
const STORE = 'sukimakun-preview-rough';

export function roughMode(query) {
  const asked = query.get('rough');
  try {
    if (asked === '1' || asked === '0') sessionStorage.setItem(STORE, asked);
    return sessionStorage.getItem(STORE) === '1';
  } catch {
    return asked === '1';
  }
}

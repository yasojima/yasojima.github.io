// The draft screens (設定・予約一覧・ダッシュボード) stay on in this tab once a
// ?rough=1 address is opened, so the left menu moves between them instead of
// falling back to the original screens. ?rough=0 shows the originals again.
const STORE = 'sukimakun-preview-rough';

// Whether the draft screens are on in this tab (or asked for by the address being opened). Kept records are written at
// load only then: the original screens keep nothing in the browser (the public page's check).
export function roughOn() {
  try {
    const asked = new URLSearchParams((location.hash.split('?')[1] || '') + '&' + location.search.slice(1)).get('rough');
    return asked ? asked === '1' : sessionStorage.getItem(STORE) === '1';
  } catch {
    return false;
  }
}

export function roughMode(query) {
  const asked = query.get('rough');
  try {
    if (asked === '1' || asked === '0') sessionStorage.setItem(STORE, asked);
    return sessionStorage.getItem(STORE) === '1';
  } catch {
    return asked === '1';
  }
}

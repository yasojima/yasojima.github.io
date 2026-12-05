// Preview-only screen-size switcher (bottom right, draft mode only). Remove before the server release.
// It cannot open a sized window or an iframe (connection guard and CSP), so it shrinks the page into
// a box of the chosen size and re-evaluates the stylesheets' width/height media queries and vh/vw
// units for that size. Dialogs opened with showModal live in the top layer, outside the box, so
// they are placed over the box's area (--vp-right/--vp-bottom) and scaled with it.
import { el } from './elements.js';

const STORE = 'sukimakun-preview-viewport';
const BROWSER_BARS = 130; // menu bar, tabs and address bar of a laptop browser
const SIZES = [
  { key: 'note13', label: 'ノート 13インチ（主に見る大きさ）', w: 1280, h: 800 },
  { key: 'mac13', label: 'MacBook Air 13インチ', w: 1470, h: 956 },
  { key: 'mac14', label: 'MacBook Pro 14インチ', w: 1512, h: 982 },
  { key: 'win16', label: 'Windowsノート 15.6〜16インチ（拡大125%）', w: 1536, h: 864 },
  { key: 'mac16', label: 'MacBook Pro 16インチ', w: 1728, h: 1117 },
  { key: 'fhd', label: '事務所のモニター（フルHD）', w: 1920, h: 1080 },
  { key: 'tablet', label: 'タブレット', w: 768, h: 1024, inner: true },
  { key: 'phone', label: 'スマホ', w: 390, h: 844, inner: true },
];
const viewOf = s => ({ w: s.w, h: s.inner ? s.h : s.h - BROWSER_BARS });

const mediaKept = new Map(), styleKept = new Map();
const sheets = () => {
  const out = [];
  const walk = sheet => { let rules; try { rules = sheet.cssRules; } catch { return; } out.push(rules); for (const r of rules) if (r.styleSheet) walk(r.styleSheet); };
  for (const s of document.styleSheets) walk(s);
  return out;
};
function eachRule(rules, fn) {
  for (const r of rules) { fn(r); if (r.cssRules && !r.styleSheet) eachRule(r.cssRules, fn); }
}
function matches(text, w, h) {
  return text.split(',').some(part => part.trim().split(/\s+and\s+/i).every(term => {
    const t = term.trim().toLowerCase(), m = t.match(/^\((min|max)-(width|height)\s*:\s*([\d.]+)px\)$/);
    if (m) { const v = m[2] === 'width' ? w : h, n = +m[3]; return m[1] === 'min' ? v >= n : v <= n; }
    if (['all', 'screen', 'only screen'].includes(t)) return true;
    if (t === 'print') return false;
    return matchMedia(t).matches;
  }));
}
const sized = text => /(width|height)\s*:/i.test(text);
const unit = /(-?\d*\.?\d+)[dsl]?v([hw])\b/g;
function restore() {
  for (const [rule, text] of mediaKept) rule.media.mediaText = text;
  for (const [style, props] of styleKept) for (const [p, v, pr] of props) style.setProperty(p, v, pr);
  mediaKept.clear(); styleKept.clear();
}
function rewrite(w, h) {
  restore();
  for (const rules of sheets()) eachRule(rules, r => {
    if (r instanceof CSSMediaRule && sized(r.media.mediaText)) {
      mediaKept.set(r, r.media.mediaText);
      r.media.mediaText = matches(r.media.mediaText, w, h) ? 'all' : 'not all';
    }
    if (r instanceof CSSStyleRule) {
      const props = [];
      for (const p of [...r.style]) {
        const v = r.style.getPropertyValue(p);
        if (!/\d[dsl]?v[hw]\b/.test(v)) continue;
        const pr = r.style.getPropertyPriority(p);
        props.push([p, v, pr]);
        r.style.setProperty(p, v.replace(unit, (_, n, a) => `calc(${n} * var(--vp-${a}))`), pr);
      }
      if (props.length) styleKept.set(r.style, props);
    }
  });
}

export function viewportPreview() {
  const root = document.documentElement;
  const read = () => { try { return SIZES.find(s => s.key === sessionStorage.getItem(STORE)) || null; } catch { return null; } };
  const save = s => { try { s ? sessionStorage.setItem(STORE, s.key) : sessionStorage.removeItem(STORE); } catch { /* kept until reload */ } };
  const roughOn = () => { const q = location.hash.split('?')[1] || ''; if (/(^|&)rough=0/.test(q)) return false; if (/(^|&)rough=1/.test(q)) return true; try { return sessionStorage.getItem('sukimakun-preview-rough') === '1'; } catch { return false; } };
  let current = null, open = false;
  const status = el('span', { class: 'vp-status' });
  const list = el('div', { class: 'vp-list', role: 'menu', 'aria-label': '画面サイズ', hidden: true });
  const toggle = el('button', { type: 'button', class: 'vp-toggle', 'aria-label': '画面サイズを選ぶ', title: '画面サイズを選ぶ', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => setOpen(!open) }, el('span', { class: 'vp-icon', 'aria-hidden': 'true' }), status);
  const box = el('div', { class: 'vp-widget', role: 'region', 'aria-label': '確認用の画面サイズ' }, list, toggle);
  function setOpen(v) { open = v; list.hidden = !v; toggle.setAttribute('aria-expanded', String(v)); if (v) paintList(); }
  function paintList() {
    const item = (s, text, sub) => el('button', { type: 'button', role: 'menuitemradio', class: 'vp-item' + ((current?.key || '') === (s?.key || '') ? ' is-on' : ''), 'aria-checked': String((current?.key || '') === (s?.key || '')), onclick: () => { choose(s); setOpen(false); } },
      el('span', { text }), sub ? el('small', { text: sub }) : null);
    list.replaceChildren(el('p', { class: 'vp-note', text: 'ブラウザの中の広さで表示します（確認用。サーバーに載せる前に外します）' }),
      item(null, '画面いっぱい（元に戻す）'),
      ...SIZES.map(s => { const v = viewOf(s); return item(s, s.label, `${s.w}×${s.h}` + (s.inner ? '' : ` → ブラウザ内 ${v.w}×${v.h}`)); }));
  }
  function fit() {
    if (!current) return;
    const v = viewOf(current), scale = Math.min(1, (innerWidth - 32) / v.w, (innerHeight - 72) / v.h);
    root.style.setProperty('--vp-scale', String(scale));
    const left = Math.max(16, (innerWidth - v.w * scale) / 2);
    root.style.setProperty('--vp-left', left + 'px');
    root.style.setProperty('--vp-right', Math.max(0, innerWidth - left - v.w * scale) + 'px');
    root.style.setProperty('--vp-bottom', Math.max(0, innerHeight - 16 - v.h * scale) + 'px');
    status.textContent = `${current.label}（${v.w}×${v.h}）` + (scale < 1 ? `・${Math.round(scale * 100)}%に縮小` : '');
  }
  function choose(s) {
    current = s; save(s);
    if (!s) { restore(); root.classList.remove('vp-sim'); ['--vp-w', '--vp-h', '--vp-width', '--vp-height', '--vp-scale', '--vp-left', '--vp-right', '--vp-bottom'].forEach(p => root.style.removeProperty(p)); status.textContent = ''; return; }
    const v = viewOf(s);
    root.style.setProperty('--vp-w', v.w / 100 + 'px'); root.style.setProperty('--vp-h', v.h / 100 + 'px');
    root.style.setProperty('--vp-width', v.w + 'px'); root.style.setProperty('--vp-height', v.h + 'px');
    root.classList.add('vp-sim'); rewrite(v.w, v.h); fit();
  }
  function sync() {
    const on = roughOn();
    box.hidden = !on;
    if (!on && current) choose(null);
    if (on && !current && read()) choose(read());
  }
  root.append(box);
  addEventListener('resize', fit);
  addEventListener('hashchange', () => setTimeout(sync));
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) setOpen(false); });
  document.addEventListener('click', e => { if (open && !box.contains(e.target)) setOpen(false); });
  if (document.readyState === 'complete') sync(); else addEventListener('load', sync, { once: true });
}

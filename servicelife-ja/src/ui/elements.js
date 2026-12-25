export function el(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(options)) {
    // Nothing given (title: words || null): no attribute, rather than the word "null".
    if (value == null && key !== 'value') continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value ?? '';
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'value') node.value = value ?? '';
    else if (key === 'checked' || key === 'disabled' || key === 'hidden') node[key] = !!value;
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) if (child != null) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export const icon = name => el('i', { class: 'fas fa-' + name, 'aria-hidden': 'true' });
// The coloured tile marks (bell, history, photo, video): local PNG files in ./icons, named <name>-tile.png.
const DRAWN={photo:'<path d="M3 7.5h4l1.6-2.5h6.8L17 7.5h4v12H3z"/><circle cx="12" cy="13" r="3.6"/>',video:'<path d="M3 6.5h12v11H3zM15 10.5l6-3.5v10l-6-3.5"/>',history:'<path d="M4 5v4.5h4.5M4.6 9.3A8 8 0 1 1 4 13M12 8v4.5l3 1.8"/>'};
export const tileIcon=(name,size)=>{const n=el('span',{class:'tile-icon is-drawn','aria-hidden':'true'}),d=Math.min(24,Math.round(size*.78));n.style.cssText='width:'+size+'px;height:'+size+'px';n.innerHTML='<svg width="'+d+'" height="'+d+'" viewBox="0 0 24 24">'+(DRAWN[name]||'')+'</svg>';if(name==='bell')n.classList.add('is-bell');return n;};
export const button = (text, action, options = {}) => el('button', { type: 'button', onclick: action, ...options }, text);
export function select(label, choices, value, change, attributes = {}) {
  const node = el('select', { 'aria-label': label, onchange: event => change(event.target.value), ...attributes },
    choices.map(item => el('option', { value: item.value }, item.label)));
  node.value = value ?? '';
  return node;
}
export function dialog(title, body, footer = []) {
  const node = el('dialog', { class: 'dialog', 'aria-label': title });
  const close = () => node.close();
  node.append(el('header', {}, el('h2', { text: title }), button('×', close, { class: 'close', 'aria-label': '閉じる' })),
    el('div', { class: 'dialog-body' }, body), el('footer', {}, footer, button('閉じる', close)));
  node.addEventListener('close', () => node.remove(), { once: true });
  node.addEventListener('click', event => {
    if (event.target !== node) return;
    const r = node.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
  });
  document.body.append(node); node.showModal();
  return node;
}
export function notice(message) { return dialog('確認用デモ', el('p', { text: message })); }

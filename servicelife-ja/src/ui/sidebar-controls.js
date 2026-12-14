import { el, button, icon } from './elements.js';
import { routeHash, roleLanding } from '../core/router.js';
import { VENDOR_SWITCHES, vendorSetting, setVendorSetting } from '../core/vendor-settings.js';
import { confirmLeaveSettings } from './rough-settings-view.js';
import { roughMode } from './rough-mode.js';
import { roughMenu } from './rough-menu.js';

export function roleNavigation(catalog, place, preservePage = false) {
  const roles = [
    ['company_admin', '会社管理者', 'user-shield'],
    ['csr', '顧客対応', 'headset'],
    ['technician', '担当スタッフ', 'user-tie'],
  ];
  return el('section', { class: 'sidebar-roles', 'aria-label': '権限' },
    el('div', { class: 'menu-group', text: '権限' }),
    roles.map(([role, label, glyph]) => button([icon(glyph), el('span', { text: label })], () => {
      const landing = roleLanding(catalog, role, preservePage ? place.path : null);
      // The new menu has no business-manager / CSR dashboard: land on its first screen instead.
      const menu = roughMode(place.query) ? roughMenu(catalog, role) : null;
      location.hash = routeHash(role, menu && !menu.some(item => item.route === landing) ? menu[0].route : landing);
    }, { class: 'sidebar-role-button', 'data-preview-role': role, 'aria-pressed': String(role === place.role) })));
}

export function vendorNavigation() {
  return el('section', { class: 'sidebar-vendor', 'aria-label': '業者の設定（確認用）' },
    el('div', { class: 'menu-group', text: '業者の設定（確認用）' }),
    VENDOR_SWITCHES.map(({ key, label, choices }) => el('div', { class: 'sidebar-vendor-row' + (choices.length === 2 ? ' is-pair' : ''), role: 'group', 'aria-label': label },
      el('span', { text: label }),
      el('div', { class: 'sidebar-vendor-choices' }, choices.map(([value, text]) => button(text, async () => {
        if (vendorSetting(key) !== value && await confirmLeaveSettings()) setVendorSetting(key, value);
      }, { 'data-vendor-switch': key, 'aria-pressed': String(vendorSetting(key) === value) }))))));
}

export function sidebarClose(close) {
  return button('×', close, { class: 'sidebar-close', 'aria-label': 'メニューを閉じる' });
}

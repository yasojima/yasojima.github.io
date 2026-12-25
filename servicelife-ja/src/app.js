import { readSnapshot, disableConnections } from './core/data-reader.js';
import { parseRoute, routeHash, canOpen, supportsIndependent } from './core/router.js';
import { el, button, icon, tileIcon, notice } from './ui/elements.js';
import { bookingsView } from './ui/bookings-view.js';
import { remindersView } from './ui/reminders-view.js';
import { notificationsView, notificationPopover } from './ui/notifications-view.js';
import { locationsView } from './ui/locations-view.js';
import { customersView } from './ui/customers-view.js';
import { menuIcons } from './ui/menu-icons.js';
import { roleNavigation, vendorNavigation, sidebarClose } from './ui/sidebar-controls.js';
import { vendorHides } from './core/vendor-settings.js';
import { resourcesView } from './ui/resources-view.js';
import { settingsView, settingRoutes } from './ui/settings-view.js';
import { treatmentView } from './ui/treatment-view.js';
import { customerDetailView } from './ui/customer-detail-view.js';
import { invoicesView } from './ui/invoices-view.js';
import { paymentsView } from './ui/payments-view.js';
import { billingView } from './ui/billing-view.js';
import { disputesView } from './ui/disputes-view.js';
import { financeSettingsView,financeSettingsRoutes } from './ui/finance-settings-view.js';
import { accessDeniedView } from './ui/access-denied-view.js';
import { rootSettingsView } from './ui/root-settings-view.js';
import { lunchView } from './ui/lunch-view.js';
import { adminToolsView,adminToolRoutes } from './ui/admin-tools-view.js';
import { complianceView } from './ui/compliance-view.js';
import {fieldJobView} from './ui/field-job-view.js';
import {workspaceFrame} from './ui/workspace-frame.js';
import {inboxView} from './ui/inbox-view.js';
import {dashboardView} from './ui/dashboard-view.js';
import {biView} from './ui/bi-view.js';
import {csrDashboardView} from './ui/csr-dashboard-view.js';
import {contractsView} from './ui/contracts-view.js';
import {contractDocumentsView} from './ui/contract-documents-view.js';
import {maintenanceView} from './ui/maintenance-view.js';
import {businessView} from './ui/business-view.js';
import {chatView} from './ui/chat-view.js';
import {calendarView} from './ui/calendar-view.js';
import {myDayView} from './ui/my-day-view.js';
import {myLeadsView} from './ui/my-leads-view.js';
import {usersView} from './ui/users-view.js';
import {teamView} from './ui/team-view.js';
import {workforceView} from './ui/workforce-view.js';
import {leaderboardView} from './ui/leaderboard-view.js';
import {contestsView} from './ui/contests-view.js';
import {ticketsView} from './ui/tickets-view.js';
import {leadsView} from './ui/leads-view.js';
import {jobLogsView} from './ui/job-logs-view.js';
import {engagementView,engagementRoutes} from './ui/engagement-view.js';
import {utilitiesView,utilityRoutes} from './ui/utilities-view.js';
import {communicationsView} from './ui/communications-view.js';
import {drilldownView} from './ui/drilldowns-view.js';
import {supportPagesView,supportRoutes} from './ui/support-pages-view.js';
import {reportHubView} from './ui/report-hub-view.js';
import { staffReportsView,staffReportNames } from './ui/staff-reports-view.js';
import { viewportPreview } from './ui/viewport-preview.js';
import { roughAssistant } from './ui/rough-ai-assistant.js';
import { roughMode } from './ui/rough-mode.js';
import { roughShiftView } from './ui/rough-shift-view.js';
import { roughExpensesView } from './ui/rough-expenses-view.js';
import { roughChatView } from './ui/rough-chat-view.js';
import { roughTodoView } from './ui/rough-dashboard-view.js';
import { roughBellCount, roughBellPopover, showBellCount } from './ui/rough-bell.js';
import { roughReportsView } from './ui/rough-reports-view.js';
import { roughAdsView } from './ui/rough-ads-view.js';
import { roughBillingView } from './ui/rough-billing-view.js';
import { refreshButton, drawAgain } from './ui/rough-refresh.js';
import { screenGear } from './ui/rough-gear.js';
import { formAsked, backInPlace } from './ui/rough-form-page.js';
import { customerPage, editPage } from './ui/rough-customer-form.js';
import { bookingPage } from './ui/rough-new-booking.js';
import { roughMenu, roughOpens, roughLabel, menuNow } from './ui/rough-menu.js';
import { roughCalendarView } from './ui/rough-calendar-view.js';
import { roughMapView } from './ui/rough-map-view.js';
import { roughDueView, roughVehiclesMoved } from './ui/rough-due-view.js';
import { roughCompanyDocsView } from './ui/rough-company-docs-view.js';
import { roughSuppliesView } from './ui/rough-supplies-view.js';
import { roughHelpView } from './ui/rough-help-view.js';
import { roughMyDayView } from './ui/rough-myday-view.js';
import { roughCustomersView, roughMessagesView } from './ui/rough-customers-view.js';
import { waitingMark, sayWaiting } from './ui/rough-customers-msg.js';
import { roughScoresView } from './ui/rough-scores-view.js';
import { dakokuApp, isDakoku } from './ui/dakoku-app.js';
import { DAKOKU } from './ui/rough-kiosk.js';
// New screens (?rough=1) that replace an original screen of the same route.
// Each gets (signed-in name, role, query); the role decides what it shows and allows. The old address of 車両の整備 opens the tab 車両
// of 資格・車両 (rough-due-view.js).
const roughViews = { '/dashboard/': roughTodoView, '/tech-team/': roughShiftView, '/expenses/': roughExpensesView, '/chat/': roughChatView, '/reports/': roughReportsView, '/ads/': roughAdsView, '/billing/': roughBillingView, '/calendar/': roughCalendarView, '/map/': roughMapView, '/licenses/': roughDueView, '/vehicles/': roughVehiclesMoved, '/company-documents/': roughCompanyDocsView, '/supplies/': roughSuppliesView, '/help/': roughHelpView, '/my-day/': roughMyDayView, '/customers/': roughCustomersView, '/messages/': roughMessagesView, '/tech-team/leaderboard/': roughScoresView, '/contest/': roughScoresView, '/my-contest/': roughScoresView };

disableConnections();
viewportPreview();
const assistant = roughAssistant();
const app = document.getElementById('app');
const catalogPromise = readSnapshot('data/catalog.json');
let dispose = () => {}, repaint = () => {}, generation = 0;
// The left menu is built again on every screen change; keep where it was scrolled to,
// so choosing an item low in the menu does not jump the menu back to the top.
const menuScroll = () => document.querySelector('.sidebar nav')?.scrollTop || 0;
const keepMenuScroll = top => { const nav = document.querySelector('.sidebar nav'); if (nav) nav.scrollTop = top; };
// A new screen opens from its top, wherever the one before was scrolled to; Back, Forward and reload (their history
// entry has the mark) keep the place the browser returns to, and a tab of the same screen does not move.
const OPENED = 'sukimakunOpened';
const openFromTop = moved => {
  if (history.state?.[OPENED]) return;
  history.replaceState({ ...history.state, [OPENED]: true }, '');
  if (moved) for (const box of [document.scrollingElement, app]) box.scrollTop = 0;
};
// The left menu can be folded to a thin strip of icons (remembered on this computer). With a mouse,
// resting on the strip opens the full menu over the page for that moment (sidebar-fly, below); on a touch screen
// only the button opens and folds it.
const MINI_STORE = 'sukimakun-sidebar-mini';
const miniOn = () => { try { return localStorage.getItem(MINI_STORE) === '1'; } catch { return false; } };
// Written only when the button is pressed (opening a page stores nothing); unfolding removes it.
// The page takes its new place at once and is slid there as a picture (no new layout on every frame), in the menu's movement.
const slidePage = change => { const main = document.querySelector('main'); const x0 = main?.getBoundingClientRect().left; change(); if (!main || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const dx = x0 - main.getBoundingClientRect().left; if (dx) main.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.22,.9,.24,1)' }); };
// Folding keeps the open menu as it is while it narrows (it is only covered up, as Gmail's), and becomes the strip of icons
// when it has narrowed (sidebar-folding: the page and the column already take the strip's width). Opening shows the open menu
// at once and uncovers it as it widens (app.css). 2026-12-14 本人「開く瞬間が…テキストの重なってるのが一気に広がっちゃう…雑」.
let foldTimer = 0;
const menuFolded = () => document.body.classList.contains('sidebar-mini') || document.body.classList.contains('sidebar-folding');
const foldMenu = (ms = 340, quick = false) => { const b = document.body; clearTimeout(foldTimer); if (b.classList.contains('sidebar-mini')) return; b.classList.add('sidebar-folding'); b.classList.toggle('sidebar-quick', quick); foldTimer = setTimeout(() => { b.classList.remove('sidebar-folding', 'sidebar-quick'); b.classList.add('sidebar-mini'); }, ms); };
// The names and the logo come in softly as the menu opens, after the icons (sidebar-opening, app.css), as Gmail's do.
let openingTimer = 0;
const markOpening = () => { const b = document.body; clearTimeout(openingTimer); b.classList.add('sidebar-opening'); openingTimer = setTimeout(() => b.classList.remove('sidebar-opening'), 400); };
const unfoldMenu = () => { clearTimeout(foldTimer); const was = menuFolded(); document.body.classList.remove('sidebar-folding', 'sidebar-quick', 'sidebar-mini'); if (was) markOpening(); };
document.addEventListener('sukimakun-menu-fold', () => foldMenu());
document.addEventListener('sukimakun-menu-open', () => unfoldMenu());
const applyMini = on => { slidePage(() => on ? foldMenu() : unfoldMenu()); try { if (on) localStorage.setItem(MINI_STORE, '1'); else localStorage.removeItem(MINI_STORE); } catch { /* kept until reload */ } };
document.body.classList.toggle('sidebar-mini', miniOn());
// Folding with the button leaves the cursor on the strip; the menu stays folded until the cursor
// leaves it, or it would open again over the page at once.
// The button sits beside the menu, not in it: resting on it never opens the folded menu, so it does not run away
// from the cursor and the menu does not flicker open and shut (2026-12-14 本人「カーソルを合わせた瞬間に…閉じたり開いたり」).
// While the folded menu opens over the page, it is the open menu for that time (sidebar-mini is taken off and
// sidebar-fly keeps the page at the folded width): the same logo, buttons, names and bottom row as when it is open
// (2026-12-14 本人「一時的とはいえど、全文が表示されているのであれば、開いているときと同じ状態に」). Resting on the
// スキマくんAI button in the strip does not open it, so the button does not run away; once open, the menu stays open
// while the cursor is anywhere on it. Only with a mouse: on a touch screen the button alone folds and opens it.
const FLY = matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)');
let flyTimer = 0;
// Gmail's: it opens when the cursor has rested about 0.35s (passing over does not open it), in 0.15s, and shuts at once when
// the cursor leaves, in 0.15s (measured in Gmail, 2026-12-14).
const endFly = () => { clearTimeout(flyTimer); flyTimer = 0; if (document.body.classList.contains('sidebar-fly')) { document.body.classList.remove('sidebar-fly'); foldMenu(150, true); } };
document.addEventListener('mouseover', e => {
  const body = document.body;
  if (!e.target.closest?.('.sidebar')) { body.classList.remove('sidebar-rest'); endFly(); return; }
  if (!FLY.matches || flyTimer || !body.classList.contains('sidebar-mini') || body.classList.contains('sidebar-rest') || body.classList.contains('ai-dock-drag') || e.target.closest('.sidebar-ai-dock')) return;
  flyTimer = setTimeout(() => { flyTimer = 0; if (!body.classList.contains('sidebar-mini') || body.classList.contains('sidebar-rest') || document.querySelector('.sidebar-ai-dock:hover') || !document.querySelector('.sidebar:hover')) return; body.classList.remove('sidebar-mini'); body.classList.add('sidebar-fly'); markOpening(); }, 350);
});
document.documentElement.addEventListener('mouseleave', endFly);
function miniToggle() {
  const on = miniOn();
  const label = on ? 'メニューを広げる' : 'メニューを畳む';
  const toggle = button(el('span', { class: 'sidebar-mini-chev', 'aria-hidden': 'true' }), () => { endFly(); applyMini(!menuFolded()); const now = menuFolded(); document.body.classList.toggle('sidebar-rest', now); toggle.title = now ? 'メニューを広げる' : 'メニューを畳む'; toggle.setAttribute('aria-label', toggle.title); toggle.setAttribute('aria-pressed', String(now)); toggle.blur(); }, { class: 'sidebar-mini-toggle', title: label, 'aria-label': label, 'aria-pressed': String(on) });
  return toggle;
}
// The panel icon under the logo puts スキマくんAI beside the page (rough-ai-assistant.js), as Lovart's and Claude's apps do;
// only on the new screens, where he lives.
function aiDockToggle() {
  const label = 'スキマくんAIを横に並べる';
  return button(el('span', { class: 'sidebar-panel-ico', 'aria-hidden': 'true' }), e => { endFly(); document.dispatchEvent(new CustomEvent('sukimakun-ai-dock')); e.currentTarget.blur(); }, { class: 'sidebar-ai-dock', title: label, 'aria-label': label });
}
async function render(event) {
  const current = ++generation;
  try {
    // 打刻くん (#/dakoku/, ui/dakoku-app.js): apart from スキマくん, so its page has no left menu, header or assistant.
    if (isDakoku(location.hash) && roughMode(parseRoute(location.hash).query)) {
      dispose(); assistant(null); document.querySelectorAll('dialog.dialog').forEach(node => node.close());
      const page = dakokuApp(); dispose = page.dispose; document.body.classList.add('is-dakoku');
      app.replaceChildren(page.node); document.title = DAKOKU; return;
    }
    document.body.classList.remove('is-dakoku');
    const catalog = await catalogPromise;
    const place = parseRoute(location.hash);
    // The new screens draw buttons and boxes in the page's own type (Inter), so one part looks the same on every screen;
    // the original screens keep ServiceLife's Arial (2026-12-15 本人「共通のパーツとしてそこは統一した方がいいよ。一つの UI としてね」).
    document.body.classList.toggle('is-rough', roughMode(place.query));
    const hidden = vendorHides(place.path);
    const owned = !hidden && canOpen(catalog, place) && supportsIndependent(catalog, place);
    const knownPath = catalog.routes.some(route => route.split('|')[1].split('?')[0] === place.path) || roughMode(place.query) && !!roughLabel(place.path);
    const data = owned ? await readSnapshot('data/' + place.role + '.json') : null;
    const notificationData = owned && place.path === '/notifications/' ? await readSnapshot('data/notifications-' + place.role + '.json') : null;
    const locationMatch = /^\/customers\/([^/]+)\/locations\/$/.exec(place.path);
    const locationData = owned && locationMatch ? await readSnapshot('data/locations-' + place.role + '.json') : null;
    const customerMatch=/^\/customers\/([^/]+)\/$/.exec(place.path);
    const customersData = owned && (place.path === '/customers/'||customerMatch) ? await readSnapshot('data/customers-' + place.role + '.json') : null;
    const histories=owned&&customerMatch?await readSnapshot('data/customer-history-'+place.role+'.json'):null;
    const billing=owned&&place.path.startsWith('/billing/')?await readSnapshot('data/billing-'+place.role+'.json'):null;
    const disputes=owned&&place.path.startsWith('/disputes/')?await readSnapshot('data/disputes.json'):null;
    const financeSettings=owned&&financeSettingsRoutes.includes(place.path)?await readSnapshot('data/finance-settings.json'):null;
    const rootSettings=owned&&place.path==='/settings/'&&place.role==='company_admin'?await readSnapshot('data/root-settings.json'):null;
    const adminTools=owned&&adminToolRoutes.includes(place.path)?await readSnapshot('data/admin-tools.json'):null;
    const compliance=owned&&(place.path==='/licenses/'||place.path.startsWith('/compliance/'))?await readSnapshot('data/compliance.json'):null;
    const fieldJob=owned&&place.path==='/field-job-card/'?await readSnapshot('data/field-jobs.json'):null;
    const inbox=owned&&place.path==='/csr-inbox/'?await readSnapshot('data/inbox-'+place.role+'.json'):null;
    const dashboard=owned&&place.path==='/dashboard/'?await readSnapshot('data/dashboard-'+place.role+'.json'):null;
    const bi=owned&&place.path==='/bi/'?await readSnapshot('data/bi.json'):null;
    const csrDashboard=owned&&place.path==='/csr-dashboard/'?await readSnapshot(`data/csr-dashboard-${place.role}.json`):null;
    const contracts=owned&&place.path==='/contracts/'?await readSnapshot(`data/contracts-${place.role}.json`):null;
    const contractDocuments=owned&&place.role==='csr'&&place.path==='/contracts/documents/'?await readSnapshot('data/contract-documents.json'):null;
    const maintenance=owned&&place.path==='/maintenance/'?await readSnapshot(`data/maintenance-${place.role}.json`):null;
    const business=owned&&place.path==='/business-manager/'&&place.role==='company_admin'?await readSnapshot('data/business.json'):null;
    const chat=owned&&place.path==='/chat/'?await readSnapshot('data/chat-'+place.role+'.json'):null;
    const calendar=owned&&place.path==='/calendar/'?await readSnapshot('data/calendar-'+place.role+'.json'):null;
    const myDay=owned&&place.path==='/my-day/'?await readSnapshot('data/my-day.json'):null;
    const myLeads=owned&&place.path==='/my-leads/'?await readSnapshot('data/my-leads.json'):null;
    const users=owned&&place.path==='/users/'?await readSnapshot('data/users.json'):null;
    const staff=owned&&place.path==='/tech-team/'?await readSnapshot('data/staff.json'):null;
    const workforce=owned&&['/territories/','/time-tracking/'].includes(place.path)?await readSnapshot('data/workforce.json'):null;
    const leaderboard=owned&&place.path==='/tech-team/leaderboard/'?await readSnapshot('data/leaderboard.json'):null;
    const contest=owned&&['/contest/','/my-contest/'].includes(place.path)?await readSnapshot('data/contest-'+place.role+'.json'):null;
    const tickets=owned&&place.path==='/tickets/'?await readSnapshot('data/tickets-'+place.role+'.json'):null;
    const leads=owned&&place.path==='/leads/'?await readSnapshot('data/leads-'+place.role+'.json'):null;
    const jobLogs=owned&&['/job-logs/','/my-job-logs/'].includes(place.path)?await readSnapshot('data/job-logs-'+place.role+'.json'):null;
    const engagement=owned&&engagementRoutes.includes(place.path)?await readSnapshot('data/engagement-'+place.role+'.json'):null;
    const utilities=owned&&utilityRoutes.includes(place.path)?await readSnapshot('data/utilities-'+place.role+'.json'):null;
    const communications=owned&&['/call-log/','/canned-responses/'].includes(place.path)?await readSnapshot('data/communications-'+place.role+'.json'):null;
    const drilldowns=owned&&place.path.startsWith('/dashboard/drilldown/')?await readSnapshot('data/drilldowns.json'):null;
    const support=owned&&supportRoutes.includes(place.path)?await readSnapshot('data/support-pages.json'):null;
    const reportHub=owned&&place.path==='/reports/'?await readSnapshot('data/report-hub-'+place.role+'.json'):null;
    const staffReport=owned&&place.path.startsWith('/reports/')&&place.path!=='/reports/'&&(place.role==='csr'||staffReportNames.includes(place.path.split('/')[2]));
    const staffReports=staffReport&&place.role==='company_admin'?await readSnapshot('data/staff-reports.json'):null;
    const lunch=owned&&place.path.startsWith('/schedule/lunch-overrides/')?await readSnapshot('data/lunch.json'):null;
    const invoices=owned&&['/invoices/','/payments/','/billing/'].includes(place.path)?await readSnapshot('data/invoices-'+place.role+'.json'):null;
    const payments=owned&&['/payments/','/billing/'].includes(place.path)?await readSnapshot('data/payments-'+place.role+'.json'):null;
    const resourceKind = /^\/(job-types|pricebook|inventory|equipment)\/$/.exec(place.path)?.[1];
    const resourcesData = owned && resourceKind ? await readSnapshot('data/resources-' + place.role + '.json') : null;
    const treatmentRoute=place.path.startsWith('/settings/job-types/');
    const settingsData = owned && (settingRoutes.includes(place.path)||treatmentRoute) ? await readSnapshot('data/settings-' + place.role + '.json') : null;
    if (current !== generation) return;
    dispose();
    if (event?.type !== 'rough-swap') document.querySelectorAll('dialog.dialog').forEach(node => node.close());
    const accountName = catalog.accounts[catalog.defaultAccounts[place.role]]?.name || '';
    assistant(roughMode(place.query) ? { me: accountName, role: place.role } : null);
    const navItems = (roughMode(place.query) ? roughMenu(catalog, place.role) : catalog.menus[place.role] || []).filter(item => !vendorHides(item.route));
    menuNow.paths = navItems.map(item => item.route);
    const menu = el('nav', { 'aria-label': '管理メニュー', class: 'menu' });
    // The vendor switches (review only) go first and small, so they do not sit between 権限 and the menu (2026-12-15 本人「一番上にして」「でかいんだよね、スイッチもいちいち」).
    menu.append(vendorNavigation(), roleNavigation(catalog, place));
    let group = '';
    navItems.forEach(item => {
      if (group !== item.group) { group = item.group; menu.append(el('div', { class: 'menu-group', text: group })); }
      menu.append(el('a', { href: routeHash(place.role,item.route,new URLSearchParams(item.route === '/map/' ? 'mapday=1' : '')), class: item.route === place.path ? 'active' : '', ...(item.route === place.path ? { 'aria-current': 'page' } : {}) }, icon(menuIcons[item.route] || 'circle'), el('span', { text: item.label })));
      menu.lastChild.title = item.label;
      // The customers waiting for an answer, beside MSG (2026-12-25 本人).
      if (item.route === '/messages/' && roughMode(place.query)) { const mark = waitingMark(); sayWaiting(mark); menu.lastChild.append(mark); }
    });
    const sidebar = el('aside', { class: 'sidebar' }, el('div', { class: 'brand' }, el('img', { src: './brand.svg', alt: 'SUKIMAKUN' }), roughMode(place.query) ? aiDockToggle() : null, sidebarClose(() => { sidebar.classList.remove('open'); hamburger.setAttribute('aria-expanded', 'false'); })), menu,
      roughMode(place.query)
        // The new screens (2026-12-13 本人): the name with a plain "Log out" under it (in English, as it never changes), and スキマくんAI's
        // place on the right, where he peeks from behind the menu's green edge; folded, the door icon and him one above the other.
        ? el('footer', { class: 'has-ai' }, el('span', { text: accountName }), button([icon('sign-out-alt'), el('b', { text: 'Log out' })], () => notice('確認用デモのため、実際のログアウトは行いません。'), { class: 'logout', 'aria-label': 'Log out' }), el('i', { class: 'sidebar-ai-slot', 'aria-hidden': 'true' }))
        : el('footer', {}, el('span', { text: accountName }), button(icon('sign-out-alt'), () => notice('確認用デモのため、実際のログアウトは行いません。'), { class: 'logout', 'aria-label': 'ログアウト' })));
    const roughView = !hidden && roughMode(place.query) && (owned || roughOpens(place.role, place.path)) ? roughViews[place.path] : null;
    // お客様を追加 and 予約を作る stand in the place of the screen they were opened from; its name and ⓘ stay in the head.
    const asked = roughMode(place.query) && !hidden && (roughView || owned) ? formAsked(place) : '', query = asked ? new URLSearchParams({ rough: '1' }) : place.query;
    const screen = roughView ? roughView(accountName, place.role, query) : owned ? (place.path==='/business-manager/'&&place.role!=='company_admin'?accessDeniedView(place.path,place.role,['company_admin']):inbox ? inboxView(inbox) : dashboard ? dashboardView(dashboard,place.query) : bi ? biView(bi) : csrDashboard ? csrDashboardView(csrDashboard) : contractDocuments ? contractDocumentsView(contractDocuments) : contracts ? contractsView(contracts) : maintenance ? maintenanceView(maintenance) : business ? businessView(business,place.role) : chat ? chatView(chat,place.query) : calendar ? calendarView(calendar,data) : fieldJob ? fieldJobView(fieldJob,place.query.get('appt')) : myDay ? myDayView(myDay) : users ? usersView(users) : staff ? teamView(staff,data.bookings) : myLeads ? myLeadsView(myLeads) : workforce ? workforceView(workforce,place.path) : leaderboard ? leaderboardView(leaderboard) : contest ? contestsView(contest,place.role) : tickets ? ticketsView(tickets) : leads ? leadsView(leads) : jobLogs ? jobLogsView(jobLogs,place.role) : engagement ? engagementView(engagement,place.path) : utilities ? utilitiesView(utilities,place.path,place.role) : communications ? communicationsView(communications,place.path) : drilldowns ? drilldownView(drilldowns,place.path,place.role) : support ? supportPagesView(support,place.path,place.role) : reportHub ? reportHubView(reportHub,place.role) : staffReport ? staffReportsView(staffReports,place.path,place.role) : compliance ? complianceView(compliance,place.path) : adminTools ? adminToolsView(adminTools,place.path) : rootSettings ? rootSettingsView(rootSettings,place.role,place.query,accountName) : lunch ? lunchView(lunch,place.path.split('/')[3]) : place.path==='/settings/'&&place.role!=='company_admin' ? accessDeniedView(place.path,place.role,['company_admin']) : financeSettings ? financeSettingsView(financeSettings,place.path,place.role,place.query) : disputes ? disputesView(disputes,place.path,place.role) : billing ? billingView(billing,invoices,payments,place.role,place.path) : payments ? paymentsView(payments,invoices,place.role,place.query) : invoices ? invoicesView(invoices,place.query) : customerMatch ? customerDetailView(customersData,histories,customerMatch[1],place.role) : treatmentRoute ? treatmentView(settingsData,place.path,place.role) : settingsData ? settingsView(settingsData,place.path,place.role) : resourceKind ? resourcesView(resourcesData,resourceKind) : locationMatch ? locationsView(locationData,locationMatch[1],place.role) : place.path === '/customers/' ? customersView(customersData,place.role,place.query) : place.path === '/reminders/' ? remindersView(data) : place.path === '/notifications/' ? notificationsView(notificationData,catalog,place.role) : bookingsView(data, query, accountName)) : null;
    if (asked) screen.dispose?.();
    const view = asked ? { title: screen.title, titleIcon: screen.titleIcon, headTip: screen.headTip, form: true, ...({ customer: customerPage, edit: editPage, booking: bookingPage })[asked](accountName, place.query) } : screen;
    app.classList.toggle('workspace-app',Boolean(view?.workspace));
    if(view?.workspace){const frame=workspaceFrame(view,place,accountName,catalog);const kept=menuScroll();app.replaceChildren(...frame.nodes);keepMenuScroll(kept);view.mount();dispose=()=>frame.dispose();document.title=view.title+'｜SUKIMAKUN';return;}
    const menuLabel = roughMode(place.query) ? navItems.find(item => item.route === place.path)?.label || roughLabel(place.path) || null : null;
    const title = menuLabel || view?.title || (!knownPath ? 'ページが見つかりません' : hidden ? '表示できない画面' : place.path === '/notifications/' ? '通知' : navItems.find(item => item.route === place.path)?.label || (roughMode(place.query) ? '表示できない画面' : '予約一覧'));
    const hamburger = button(icon('bars'), () => { const open = sidebar.classList.toggle('open'); hamburger.setAttribute('aria-expanded', String(open)); }, { class: 'hamburger', 'aria-label': 'メニュー', 'aria-expanded': 'false' });
    let closePopover = null;
    // The new screens' bell counts what needs the person now (rough-bell.js); the old screens keep their own.
    const roughBell = roughMode(place.query), bellCount = roughBell ? roughBellCount(accountName, place.role) : data?.notifications.count;
    const bell = button([tileIcon('bell', 34), el('span', { class: 'notification-count', hidden: roughBell && !bellCount, text: bellCount == null ? '' : bellCount > 99 ? '99+' : String(bellCount) })], () => {
      if (closePopover && bell.getAttribute('aria-expanded') === 'true') { closePopover(); closePopover = null; }
      else closePopover = roughBell ? roughBellPopover(bell, accountName, place.role) : notificationPopover(bell, place.role);
    }, { class: 'bell', 'aria-label': roughBell ? '通知（' + bellCount + '件）' : '通知', 'aria-expanded':'false', disabled: !roughBell && !data });
    // Work done on the page (作業完了, 受け取りを記録…) changes the count without a move to another page, so it is read again now and then.
    const countBell = () => { showBellCount(bell, accountName, place.role); sayWaiting(); };
    const recount = roughBell ? setInterval(countBell, 2000) : null;
    // A screen without its own way to draw itself again (an opened customer…) is opened again in its place; a page being
    // written in stays as it is, and only the bell is read again.
    const refresh = roughBell ? refreshButton(view?.refresh || (view?.form ? () => {} : drawAgain(render)), countBell) : null;
    // The new screens take the picture beside their name from the left menu, so the two never differ.
    const header = el('header', { class: 'page-header ' + (roughBell ? 'is-tworow ' : '') + (view?.headerClass||'') + (view?.compactHeader ? ' settings-header' : '') + (place.path === '/reminders/' ? ' reminders-header' : '') }, hamburger, view?.headBack, el('h1', {}, icon((roughMode(place.query) && view && menuIcons[view.menu || place.path]) || view?.titleIcon || (['/reminders/','/notifications/'].includes(place.path) ? 'bell' : 'clipboard-list')), view?.heading || ' ' + (view?.pageTitle || title)),
      roughBell ? null : view?.headerExtra,
      view?.add ? button([icon('plus'), ' '+(view.addLabel || '予約を追加')], () => view.add(), { class: 'primary add-booking' }) : null,
      roughBell ? view?.headerExtra : null,
      view?.headerCsv ? el('div', { class: 'rough-head-csv' }, view.headerCsv) : null,
      // Every part keeps one place on every screen and for every role (rough-head.css); 更新 is always there, and without a cog its room stays empty.
      bell, refresh, roughBell ? screenGear(place.path, place.role) : null);
    // A screen's own ⓘ stands right beside its name.
    if (view?.headTip) header.querySelector('h1').append(view.headTip);
    const pending = el('section', { class: 'migration-notice' }, el('h2', { text: !knownPath ? 'このページはありません' : hidden ? 'この業者には出していない画面です' : canOpen(catalog,place) ? 'この画面は移行作業中です' : 'この役割では' + (roughLabel(place.path) || navItems.find(item => item.route === place.path)?.label || 'この画面') + 'を利用できません' }),
      // A role that cannot open the screen (CLAUDE.md 6項「権限がない部分の見せ方」).
      el('p', { text: !knownPath || hidden ? 'メニューから利用する画面を選んでください。' : canOpen(catalog,place) ? 'このローカル版は独自実装の動作比較用です。公開中の既存画面と全機能は保持されています。' : '権限で制限されています。管理者権限以上のスタッフに確認してください。' }));
    const foldButton = miniToggle();
    const kept = menuScroll(), before = app.querySelector('main')?.dataset, was = before?.route, medium = new URLSearchParams(before?.query).get('medium');
    app.replaceChildren(sidebar, foldButton, el('main', {'data-route':place.role+'|'+place.path,'data-query':place.query.toString()}, place.role==='csr'&&contracts?el('a',{class:'contract-documents-link',href:routeHash('csr','/contracts/documents/'),text:'契約PDF・署名情報を確認'}):null, header, view?.node || pending));
    keepMenuScroll(kept); if (roughMode(place.query)) openFromTop(was !== place.role + '|' + place.path || medium !== place.query.get('medium'));
    view?.mount(); repaint = view?.refresh || render; if (roughMode(place.query) && !view?.form) backInPlace();
    dispose = () => { clearInterval(recount); closePopover?.(); view?.dispose(); };
    document.title = title + '｜SUKIMAKUN';
  } catch (error) {
    if (current === generation) { dispose(); app.replaceChildren(el('p', { role: 'alert', class: 'fatal', text: '表示できませんでした：' + error.message })); }
  }
}
// Links inside the new screens are written for the company administrator ('#/…'); for the other
// roles they open the same screen in that role, so following a link never switches the role.
addEventListener('click', event => {
  const link = event.target.closest?.('a[href^="#/"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const { role } = parseRoute(location.hash);
  if (role === 'company_admin') return;
  event.preventDefault();
  location.hash = '#' + role + link.getAttribute('href').slice(1);
});
addEventListener('hashchange', render);
// A number box that is being written in changes its number when the wheel turns over it (the browser's own way), and a sum of money
// would be saved a few cents off. It lets go first, and the page scrolls as anywhere else.
addEventListener('wheel', event => {
  const box = document.activeElement;
  if (box?.type === 'number' && box === event.target) box.blur();
}, { capture: true, passive: true });
// The second press of a double click on a window that closed at the first one would land on what is under it, and open that.
let pressedIn = null;
addEventListener('click', event => {
  if (event.detail > 1 && pressedIn && !(pressedIn.open && pressedIn.isConnected)) { event.preventDefault(); event.stopImmediatePropagation(); return; }
  pressedIn = event.target.closest?.('dialog') || null;
}, true);
// A page saved gives its place to what it made, under the windows it opened (rough-form-page.js).
addEventListener('rough-swap', render);
addEventListener('rough-repaint', () => repaint());

addEventListener('vendor-settings', async event => {
  await render();
  document.querySelector('[data-vendor-switch="' + event.detail + '"][aria-pressed="true"]')?.focus({ preventScroll: true });
});
render();

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const shell=readFileSync("src/components/dashboard/DashboardShell.jsx","utf8");
const css=readFileSync("src/components/dashboard/DashboardShell.css","utf8");
const motion=readFileSync("src/components/navigation/MobileRouteMotion.jsx","utf8");
const finance=readFileSync("src/pages/sbo/SboFinance.jsx","utf8");
const invoices=readFileSync("src/pages/sbo/SboInvoices.jsx","utf8");

test("Business shell keeps only the viewport and a bounded content region",()=>{
  assert.match(shell,/height|sw-business-locked-shell/);
  assert.match(css,/height:100dvh/);
  assert.match(css,/overflow:hidden/);
  assert.match(css,/overflow-y:auto/);
  assert.match(css,/env\(safe-area-inset-bottom\)/);
});

test("Health Forge and Games retain their own layout and animation",()=>{
  assert.match(shell,/isBusinessWorkspace\(pathname\)/);
  assert.match(motion,/health\|forge\|games/);
  assert.doesNotMatch(shell,/customer\/health/);
  assert.doesNotMatch(shell,/customer\/forge/);
});

test("Finance separates readiness payouts and reconciliation without replacing Stripe",()=>{
  assert.match(finance,/financeTab==="readiness"/);
  assert.match(finance,/financeTab==="payments"/);
  assert.match(finance,/financeTab==="reconciliation"/);
  assert.match(finance,/startConnect/);
  assert.match(finance,/startSubscription/);
});

test("Invoice Center preserves invoice mutations in an accessible bounded drawer",()=>{
  assert.match(invoices,/role=\{phoneDrawer\?undefined:"dialog"\} aria-modal=\{phoneDrawer\?undefined:"true"\}/);
  assert.match(readFileSync("src/components/shell/WorkspaceDrawer.jsx","utf8"),/<dialog[\s\S]*?aria-modal="true"/);
  assert.match(readFileSync("src/components/shell/WorkspaceDrawer.jsx","utf8"),/modal\.showModal\(\)/);
  assert.match(invoices,/createInvoiceFromTicket/);
  assert.match(invoices,/invoiceAction/);
  assert.match(invoices,/setSelected\(null\)/);
});


test("Business phone redesign keeps the owner workspace, invoice amount and customer controls",()=>{
 const compact=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8");
 const compactCss=readFileSync("src/components/sbo/SboCompactOffice.css","utf8");
 const customers=readFileSync("src/pages/sbo/SboCustomers.jsx","utf8");
 const customerCss=readFileSync("src/pages/sbo/SboCustomersSimpleMobile.css","utf8");
 const invoiceCss=readFileSync("src/pages/sbo/SboInvoices.css","utf8");
 assert.match(shell,/\["\/sbo\/customers","\/sbo\/invoices","\/sbo\/settings","\/sbo\/finance","\/sbo\/appointments"/);
 assert.match(css,/@media\(max-width:767px\)[\s\S]*\[data-sbo-simple="true"\]:not\(\[data-sw-business-theme="light"\]\)/);
 assert.match(compactCss,/body\.sw-sbo-mobile-locked:has\(\.sw-sbo-compact:not\(\.sw-sbo-light\)\)/);
 for(const dest of ["/sbo/tech-board","/sbo/invoices","/sbo/leads","/sbo/growth"])assert.ok(compact.includes(dest));
 for(const label of ["Import customer CSV","Export loaded CSV","Load more customers"])assert.ok(customers.includes(label));
 assert.match(customers,/data-label=\{label\}/);
 assert.match(customers,/chooseSort\(k\)/);
 assert.match(customerCss,/@media\(max-width:767px\)/);
 assert.match(customerCss,/tbody td::before\{content:attr\(data-label\)/);
 assert.match(invoiceCss,/\.sw-invoice-ledger-amounts\{display:flex;grid-column:1;grid-row:2/);
 assert.match(invoices,/Create draft/);
});

test("Business access check retains explicit owner and membership gate while mobile chrome is neutral",()=>{
 const gate=readFileSync("src/components/EmployeeBusinessRouteGate.jsx","utf8"),header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8"),nav=readFileSync("src/components/navigation/RoleAwareMobileNav.css","utf8");
 assert.match(gate,/data-business-access-check="true"/);assert.match(gate,/actualOwner/);assert.match(gate,/selected\?\.is_active === true && selected\?\.\[permission\] === true/);assert.match(gate,/access === "denied"/);
 assert.match(header,/data-business-mobile-chrome/);assert.match(nav,/data-business-mobile-chrome="true"/);assert.match(nav,/sw-role-mobile-nav-center-orb\{background:#111!important/);
});

test("Dispatch and technician phone presentation measures chrome and preserves actions and detail",()=>{
 const dispatch=readFileSync("src/pages/sbo/SboDispatch.jsx","utf8"),tech=readFileSync("src/pages/sbo/BusinessTechBoard.jsx","utf8"),hook=readFileSync("src/hooks/useMobileBusinessViewport.js","utf8"),dc=readFileSync("src/pages/sbo/SboDispatch.css","utf8"),tc=readFileSync("src/pages/sbo/BusinessTechBoard.css","utf8");
 assert.match(dispatch,/useMobileBusinessViewport\(\)/);assert.match(tech,/useMobileBusinessViewport\(!employeeMode&&!support\)/);assert.match(hook,/pmMobileInsets\(window.innerHeight/);assert.match(hook,/sw-business-assist-dock/);assert.match(dc,/data-sw-business-specialty="dispatch"/);assert.match(dc,/aside>div/);assert.match(tc,/data-sw-business-specialty="technicians"/);assert.match(dispatch,/TechnicianJobActions/);assert.match(tech,/TechnicianJobActions/);assert.match(dc,/data-sw-business-theme="light"/);assert.match(tc,/data-sw-business-theme="light"/);
});

test("Sydney command center and Business Settings adopt neutral phone styles without replacing controls",()=>{
 const sync=readFileSync("src/pages/SyncAssistant.jsx","utf8"),ss=readFileSync("src/components/sync/SyncAssistTheme.css","utf8"),hub=readFileSync("src/pages/SboSettingsHub.jsx","utf8");
 assert.match(sync,/sw-sync-command-center/);assert.match(sync,/Toggle speech/);assert.match(sync,/AI unavailable/);assert.match(ss,/sw-sync-command-center:not\(\[data-assist-theme="light"\]\)/);assert.match(hub,/sw-sbo-settings-simple/);assert.match(hub,/CARDS.map/);assert.match(hub,/nav\(route\)/);assert.match(css,/sw-sbo-settings-simple/);
});

test("Business specialty form routes preserve real workflows and phone-only styling",()=>{
 const intake=readFileSync("src/pages/sbo/BusinessQuickIntake.jsx","utf8"),settings=readFileSync("src/pages/SboSettings.jsx","utf8"),catalog=readFileSync("src/pages/SboCatalog.jsx","utf8"),intakeCSS=readFileSync("src/pages/sbo/BusinessQuickIntake.css","utf8");
 assert.match(shell,/data-sbo-simple-detail/);assert.match(shell,/\/sbo\/settings\/practice\/automation/);assert.match(intake,/WorkspaceDrawer label="New business request"/);assert.match(intakeCSS,/data-intake-drawer/);assert.match(intake,/sw-intake-sticky-footer/);assert.match(intake,/onClick=\{save\} data-flow-primary/);assert.match(settings,/data-sbo-standalone-detail="true"/);assert.match(catalog,/data-sbo-standalone-detail="true"/);assert.match(settings,/saveSettings/);assert.match(css,/data-business-mobile-chrome="true"/);assert.match(css,/data-menu-theme="light"/);
});

test("Business phone at a glance uses scoped verified existing performance reads",()=>{
 const dashboard=readFileSync("src/pages/SboDashboard.jsx","utf8"),office=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8"),styles=readFileSync("src/components/sbo/SboCompactOffice.css","utf8");
 assert.match(dashboard,/scopeHeader/);assert.match(dashboard,/String\(scopeHeader\|\|""\)===String\(activeBusinessId\)/);assert.match(office,/kpiProof.business===String\(activeBusinessId\)/);assert.match(office,/String\(ops\?\.business_id\|\|""\)===String\(activeBusinessId\)/);assert.match(office,/Scheduled today/);assert.match(office,/Collected · 30d/);assert.match(office,/Active clocks:/);assert.match(styles,/sw-sbo-glance\{display:none\}/);assert.match(styles,/repeat\(4,minmax\(0,1fr\)\)/);
});

test("Business finance setup, details and actual billing/profit forms share phone native flow without changing actions",()=>{
 const read=p=>readFileSync(p,"utf8");
 const setup=read("src/pages/sbo/SboFinance.jsx"),rules=read("src/pages/sbo/SboBillingAutomation.jsx"),profit=read("src/pages/sbo/BusinessFinanceIntelligence.jsx"),flow=read("src/pages/sbo/BusinessFinanceFlow.jsx"),css=read("src/pages/sbo/BusinessFinanceFlow.css");
 assert.match(setup,/ResponsiveWorkspaceDrawer label="Finance setup"/);
 for(const label of ["Payment readiness","Plans & payouts","Fee reconciliation"])assert.ok(setup.includes('label="'+label+'"'));
 for(const handler of ["startSubscription","cancelSubscription","startConnect"])assert.ok(setup.includes("onClick={"+handler+"}"));
 assert.match(rules,/BusinessFinancePanel title="Review billing rules"/);assert.match(rules,/onClick=\{save\}/);
 assert.match(rules,/BusinessFinancePanel title="Collection forecast"/);assert.match(rules,/BusinessFinancePanel title="Accounts receivable"/);
 for(const handler of ["submitExpense","submitOpening","submitForecast"])assert.ok(profit.includes("onSubmit={"+handler+"}"));
 assert.match(profit,/setTab\("expenses"\);setExpensePanel\(true\)/);
 assert.match(flow,/if\(!phone\)return <>{children}<\/>/);
 assert.match(flow,/WorkspaceDrawer label=\{title\}/);
 assert.match(css,/overflow-y:auto!important;overscroll-behavior:contain/);
 assert.match(css,/font-size:16px/);
});


test("Desktop Business design is locally imported, desktop & role scoped, preserving Light and phone",()=>{
 const dashboard=readFileSync("src/pages/SboDashboard.jsx","utf8");
 const desktop=readFileSync("src/components/sbo/SboDesktopWorkspace.css","utf8");
 const header=readFileSync("src/components/navigation/GlobalModeBar.jsx","utf8");
 assert.match(dashboard,/import "\.\.\/components\/sbo\/SboDesktopWorkspace\.css"/);
 assert.match(header,/data-business-mobile-chrome/);
 assert.match(desktop,/@media \(min-width:768px\)/);
 assert.match(desktop,/body\[data-sw-desktop-workspace="glass"\]:has\(\[data-syncworks-global-header="true"\]\[data-business-mobile-chrome="true"\]:not\(\[data-phone-menu="true"\]\)\)/);
 assert.doesNotMatch(desktop,/@media\s*\(max-width:767px\)|filter:invert|\.bg-emerald-|\.text-emerald-/);
 assert.match(desktop,/\.sw-business-locked-shell\{height:calc\(100dvh - 57px\)/);
 assert.match(desktop,/\.sw-sbo-compact:not\(\.sw-sbo-light\)/);
 assert.match(desktop,/\.sw-sbo-rail\{[^}]*overflow-y:auto/);
 assert.match(desktop,/\.sw-sbo-settings-simple>\.grid\{grid-template-columns:repeat\(auto-fit/);
 assert.match(desktop,/\.sw-sbo-finance-cockpit/);
 assert.match(desktop,/\.sw-invoice-detail-drawer/);
 assert.match(desktop,/--sbo-web-accent:#dfc18d/);
 assert.match(desktop,/not\(\[class\*="border-emerald-"\]\)/);
});

test("Desktop job styling is business-scoped and guided setup keeps its real action path",()=>{
 const board=readFileSync("src/pages/TicketsBoard.jsx","utf8");
 const ticket=readFileSync("src/pages/TicketDetail.jsx","utf8");
 const add=readFileSync("src/pages/AddBusiness.jsx","utf8");
 const setup=readFileSync("src/components/sbo/SboSetupWizard.jsx","utf8");
 const desktop=readFileSync("src/components/sbo/SboDesktopWorkspace.css","utf8");
 assert.match(board,/data-sbo-desktop-jobs=\{businessOrigin\|\|mode==="SBO"\?"true":undefined\}/);
 assert.match(ticket,/data-sbo-desktop-ticket=\{mode==="SBO"\?"true":undefined\}/);
 assert.match(add,/data-sbo-desktop-onboarding=\{!phone\?"true":undefined\}/);
 assert.match(add,/onSubmit=\{submit\}/);
 assert.match(setup,/data-sbo-desktop-setup=\{!phoneLayout\?"true":undefined\}/);
 assert.match(setup,/ResponsiveWorkspaceDrawer label="Set up your business"/);
 assert.match(desktop,/\.sw-add-business-scroll\{[^}]*overflow-y:auto/);
 assert.match(desktop,/\.sw-sbo-setup-body\{[^}]*overflow-y:auto/);
 assert.match(desktop,/\.sw-sbo-setup-foot button\{min-height:42px/);
});

test("Desktop Business Home displays current-business verification instead of unavailable zeroes",()=>{
 const dashboard=readFileSync("src/pages/SboDashboard.jsx","utf8");
 const office=readFileSync("src/components/sbo/SboCompactOffice.jsx","utf8");
 assert.match(dashboard,/String\(ticketScopeHeader\|\|""\)===String\(activeBusinessId\)/);
 assert.match(dashboard,/ticketProof=\{ticketProof\}/);
 assert.match(office,/desktopTicketReady=!loading&&Boolean\(activeBusinessId\)&&ticketProof\?\.ready===true&&ticketProof\.business===String\(activeBusinessId\)/);
 assert.match(office,/desktopKpiReady=mobileKpiReady/);
 assert.match(office,/desktopOpsReady=mobileOpsReady/);
 assert.match(office,/desktopTicketReady&&priorityTickets\.length/);
 assert.match(office,/desktopOpsReady&&staff\.length/);
 assert.match(office,/Current business tickets unavailable/);
 assert.match(office,/visibleLastTicketId=phoneMode\|\|desktopTicketReady\?lastTicketId:undefined/);
 assert.match(office,/visibleQuickMessageTicket=phoneMode\|\|desktopTicketReady&&ticketRows\.some/);
 assert.match(office,/panel==="operations"&&\(phoneMode\|\|desktopOpsReady\)/);
 assert.match(office,/Current business operations unavailable/);
});

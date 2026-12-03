# SyncWorks UI completion checklist

Updated 2026-12-02. This is a working tracker, not a declaration of production readiness.

## Design requirements
- Anchored viewport; no full-page scrolling; bounded internal drawers where necessary.
- Theme-matched surfaces, readable contrast, compact controls, persistent bottom navigation, Settings in hamburger, Sydney accessible across app.
- Preserve existing routes, authorization, business workflows and concurrent changes.

## Work queue
- [x] Concierge asset uploaded: `public/jarvis-avatars/concierge.png` (e50b874d628fea76349b18f3222cae9be80cdc00). Integration and live rendering still unverified.
- [ ] Settings: verify saved address create/edit/delete, persistence after reload and request default; existing request UI commit 8a67cece4dddda3a3fd665410adb79d60f206f92. Verify backend ownership and error handling.
- [ ] Payments: verify Stripe and supported Cash App/Venmo/PayPal flows; do not represent unconfigured providers as active. Preserve PM $1 fee and processor-fee responsibility preferences; frontend 359722472bd88dc2b2ee7372b4a2e81896ca5e24, backend a2850a356f8c9fca6f0771a82ec6de6493ced72c. No live charges during UI tests.
- [ ] Profile: durable authenticated photo storage, replacement, reload, error handling.
- [ ] Purchases: accurate subscription and AI employee entitlement state, no duplicate charges.
- [ ] Notifications: permission status, preferences persistence, denied/unavailable states.
- [ ] Desktop/iPhone: viewport containment, theme contrast, drawer focus and close, touch targets, navigation, audio.
- [ ] Release: verify merged source, CI, Vercel/Render deployment SHA, authenticated smoke tests and screenshots; distinguish committed, deployed and tested.

## Current evidence
Marketplace/God Mode UI changes observed at frontend commit 423f02a284291985ab86cd13a7acd719138833b9. Production status and functional tests not yet verified. Update this tracker with specific evidence after each build; do not check boxes solely on commit existence.

## Concierge priority build
- [x] Compact customer marketplace discovery drawer with avatar, up to five locally parsed needs, verified category suggestions and explicit existing request handoff: cbae77d60bc3694b91f783596abba174a9448d20. Source committed; build and deployment not yet verified.
- [ ] Verify production avatar, theme, keyboard/focus, viewport, service matching and availability handoff on desktop and iPhone.
- [ ] Add conversational context and clarifying questions with bounded AI budget.
- [ ] Persist multi-service requests and statuses; explicit customer consent before lead delivery.
- [ ] Registered, leads-only and external business discovery with grounded provider details.
- [ ] Secure lead notifications, response tracking and God Mode aggregate demand analytics.

## Address reliability implementation
- [x] Guard request location against stale asynchronous profile/GPS responses, refresh profile on mount, handle rejected profile loads and remove purple GPS control styling: ed7106ce6a070f408339cd411e8e379af16cca77. Source committed; runtime tests pending.
- [ ] Verify Settings address CRUD and persistence, default address behavior, concurrent edits and GPS permission on production.

## Concierge-first customer experience (approved direction, 2026-12-02)
- [ ] Replace Customer Dashboard New Request entry label with Need Someone? and open Concierge first; keep manual marketplace and saved-provider Rolodex available.
- [ ] Implement deterministic, catalog-driven guided conversation without paid LLM calls: service intent, disambiguation, service-specific ticket questions, urgency, location, provider route, response preference (call/text/email), review and explicit consent.
- [ ] Use existing authenticated profile, saved provider, ticket schema and marketplace availability APIs; never invent a business, availability, submitted ticket or response.
- [ ] Verify actual contact details and destination before submission; require explicit authorization for necessary data sharing; use existing validated submission and display real request ID/status. Text preference is not an SMS sending feature.
- [ ] Preserve manual request path and existing business booking; handle unknown service and directory errors without silently routing incorrectly. Flag immediate safety hazards with appropriate emergency guidance.
- [ ] Keep one anchored viewport with theme-matched drawer and bounded conversation history; test desktop and iPhone.
- Screenshot supplied by owner confirms production Marketplace Concierge entry and avatar render; popular services show unavailable and results area is cramped. Investigate live category resolution and viewport sizing before acceptance.
- No paid model required for core flow; external directory, communication and hosting costs are separate. Voice/LLM optional, not required for launch.

## Concierge adaptive intake requirements
- [ ] Ask one question at a time; common questions first, then one or two conditional service-specific questions based on answers. Allow typed responses, quick replies, unknown/skip and correction; do not force diagnosis or unsafe troubleshooting.
- [ ] HVAC example: thermostat on/cool, symptom (warm air/no airflow/no power), outside unit running if safely observable, onset; stop routine troubleshooting for immediate hazards and provide emergency guidance.
- [ ] Include optional free-text additional notes for every service; retain customer wording and structured answers in existing ticket details, and show both at review. Never silently drop notes.
- [ ] Ride-share-style flow: confirm destination/service location (saved Home, other saved place, authorized device location or manual address), urgency, saved provider vs marketplace, contact preference and verified consent.
- [ ] Use short accessible typing/processing indicators and natural conversational acknowledgments, respect reduced motion, avoid artificial prolonged delays; no paid LLM for core flow.
- [ ] Test branching, skipped answers, edits, notes persistence, safe review/submission and mobile keyboard/viewport behavior.

## Guided intake implementation
- [x] Service-specific local questions, HVAC conditional second question, typed answers, Not sure, brief processing indicator, optional notes and existing editable ticket details handoff: cbf9c8351162aafaa448ee2ee3d813e12e7cd90e / b2192ee06e0bf43f1f185c1d812514fad88871f4. Source committed; build and runtime verification outstanding.
- [ ] Verify notes and answers survive review and submission, including existing details length limit and repeated intake; improve question navigation, safety branching and mobile presentation.
- [ ] Customer Dashboard Need Someone? entry and fully conversational address/urgency/provider/contact/consent flow remain outstanding.

## Concierge build 3
- [x] Guided urgency, compatible saved-provider selection or marketplace, existing call/text/either preference and ticket handoff to location step: 90f3271003cf25dc6b04d8203b46150c279e74a7 / 84c167ebf43fc950148f7f4017924db3ec63d237. Source committed, runtime unverified.
- [ ] Add email-only preference with backend validation and verified contact details.
- [ ] Verify direct-provider service compatibility and consent; preserve final validated review and submission.
- [ ] Move dashboard entry to Need Someone? and open Concierge first; bring location and final review into conversation.

## Concierge build 4
- [x] Desktop and mobile dashboard Need Someone? entry routes to existing request workspace and automatically opens Concierge: 37e6468631152880902000a7f9b25cde3f26ff51 / ca4ad4c559d34c02b7f287da8f97e8e408e84329 / ab013282d101d16345d95db6da5e2236a34be75a. Runtime and deployment verification pending.
- Product decision: core Concierge is free to customers and SyncWorks businesses, with no separate subscription or paid model dependency. Existing ordinary service/payment fees are separate; do not enable new charges.
- [ ] Conversational address confirmation, email preference, final review, consent and end-to-end testing remain outstanding.

## Concierge build 5
- [x] Saved/default address, other saved places, explicitly requested GPS, manual-address fallback and existing ticket location handoff: f64c325bf54aede27ae4e15e226afb917cf04b00 / fa364a27b3c8daf7d44079d4331310b9143d11a5. Runtime verification pending; verify manual entry is not overwritten by default profile prefill.
- Vercel production build for 83dc48f5180321807df7f3401b88266580cd9315 reported READY; dashboard Concierge launch ready for visual testing, authenticated workflow not independently tested.
- [ ] Email-only support, final review/disclosure, verified submission/tracking, location fallback acceptance and full mobile/desktop tests.

## Concierge and God Mode shared integration
- [x] Recognize named-business scheduling commands, normalized exact Rolodex lookup, explicit provider handoff, unmatched-name clarification and marketplace option: 06ebda6469f1bc77022ebfbb74772868cbd09c45. Source committed, production verification pending.
- [ ] Verify registered and leads-only named business lookup; disambiguate similar names, preserve requested business and service context, no automatic submission.
- [ ] Locate and reuse existing God Mode acquisition/demand data model; establish authenticated idempotent search ingestion, canonical backend category hierarchy (e.g. dog grooming -> grooming -> pet services), coarse service geography and accurate search/request/conversion distinctions. Never store raw private chat or count each keystroke; deduplicate parent rollups. No invented metrics.
- Ownership: Concierge chat owns customer intake and shared demand ingestion/integration; separate God Mode employee chat owns acquisition, marketing and employee workflows consuming those metrics. Avoid competing endpoints and concurrent overwrites.
- [ ] Verify compact chat dismiss, Enter-to-send and Rolodex shortcuts on desktop/mobile; final disclosure, email-only contact and end-to-end request delivery still outstanding.

## Concierge demand collection implementation
- [x] Backend authenticated demand ingestion and founder aggregate endpoint using existing AuditLog and ServiceCategory ancestry: backend d6896cb0e9af9dcba634a922b577464dc1242aad / b203640fed7a274191e5ea69d6915618d8f4e459.
- [x] Frontend records confirmed service selection with per-intake retry UUID: 7f2ae62636a8517b5f2508516677392d1593ee26.
- Shared API: POST /concierge/demand/ {event_id: UUID, category_id: integer, zip_code: optional five digits}; GET /platform/concierge/demand/?days=7 or 30 returns searches, unique_customers, categories [{category_id,category_key,category_name,zip_code,searches}]. Ancestors overlap; do not sum category rows. Counts represent confirmed selections only, not all searches or leads. No raw chat or address stored.
- [ ] Add tests for authentication, founder permissions, concurrent duplicate retry, canonical ancestry and aggregate accuracy; verify deployment and persistence. Review audit retention/indexing for scale.
- [ ] Frontend ZIP confirmation linkage, abandoned/unresolved search signals, cross-category deduplication, actual request/booking conversion, unmatched provider outcomes and God Mode visualization remain outstanding. Other employee chat may consume aggregate endpoint after verification, not duplicate it.
- [ ] Continue customer checklist: compact chat close and Rolodex acceptance, email-only contact, final disclosure and verified request delivery; original Settings, payments, photo, subscriptions, notifications and responsive acceptance remain open.

## Marketplace pond — owner-approved product requirements
- Two participating tiers: Leads Only and full SyncWorks Business; both access geographically/service-eligible opportunities and manage their own accepted leads; full businesses additionally receive direct requests and full operations tools.
- Indirect Concierge requests enter marketplace without bidding; named/saved participating business requests route directly. Show limited service, ZIP, urgency and sanitized details before claim; contact and precise address only after authorized claim. External directory discovery is separate and must not imply lead delivery.
- [ ] Atomic first eligible claim with server-side tier, category, area, role and ticket-state checks; remove from claimable pool immediately on claim (implementation recommendation to prevent competing contacts), and confirm scheduled state.
- [ ] Distinct business view and decline counts, immutable per-assignment activity history, customer-visible status and timestamps; prevent repeated declines inflating counts.
- [ ] Customer can cancel before verified completion, including after provider acceptance; record reason, distinguish customer cancellation from provider failure. Existing services/tickets.py currently blocks post-pickup customer cancellation; revise with transaction locks and tests.
- [ ] Customer can return an unfinished ticket to marketplace after no-show or other provider problem; notify previous business, revoke its active contact/claim permissions, preserve historical activity, clear assignment/schedule, restore eligibility and prevent stale writes; handle existing financial obligations separately.
- [ ] Record actual scheduled appointment window, response time, attendance/no-show reports, completion, cancellation reasons, customer rating (1–5 stars) and verified review eligibility; distinguish reported from verified facts. Business-facing and internal SLA metrics, no guarantees or invented ratings.
- [ ] Preserve completion dispute/support workflow and separate cancellation from refund or contract obligations. Clearly disclose independent service provider relationship; legal review of terms before public launch.
- [ ] Test simultaneous claims, role/entitlement boundaries, location eligibility, privacy, no-show requeue, completion race, review integrity and mobile/desktop acceptance. Coordinate God Mode employee/lead-page integration with parallel development chat.

## SBO and Marketplace production cleanup — continuation
- [x] Remove desktop/mobile duplicate AI agent strips, restore header space, add Hire AI Agents to More business tools and Marketplace to Jobs & requests: 8a15e5f54b9a9f805497e2b6bae66f822b9e43f2.
- [x] Persistent SBO dock, exclude unrelated Piper launcher, compact Sydney/Team control and bounded theme-aware flyout: 8871879293f3a39299e5357e1a84927b702d5e7b / e6619c98b9ee056dcfe94c8ad0cc33b38d4d58f8 / 0db04013d89044f472f3868e6d91ffe9df69d72a. Founder pilot only; public paid agent entitlement and purchase flow not enabled.
- [x] Main TicketsBoard mojibake repair, compact Marketplace heading, collapsible advanced filters, bounded result area, theme-aware colors: 157a9749d07e1d85f3340b788b44a440a52918d3 / a96ef093fc43b2ef9a1d4d320ba430917bea5609. Verify all themes, mobile viewport, filter panel, navigation, and existing ticket actions; other ticket pages not yet encoding-audited.
- [ ] Backend-enforced paid AI agent entitlements scoped to account/business, server-side purchase verification, cancellation/revocation, catalog pricing and Stripe checkout. Do not treat pilot roster as paid entitlement.
- [ ] Shared marketplace pond for Leads Only and full SBO, claim privacy (no raw customer notes or PII before claim), atomic single claim, required decline reasons, distinct decline counts, persistent queue intervals and accumulated time, monthly per-business acceptance events for God Mode, accepted SBO tickets into Job Board. Customer cancellation/requeue and SLA/reviews remain required.
- [ ] Verify Lead Command Center loading/error/empty states and shared eligible-ticket API with parallel God Mode lead-page chat; avoid duplicate systems.
- [ ] Finish Concierge left HUD, natural input, unknown service capture, external discovery fallback, geographic event linkage and conversion recording; verify no paid AI dependency.
- [ ] Resume original customer UI gates: address CRUD, payment preferences, profile photo persistence, subscriptions/purchases, notifications, desktop/iPhone acceptance and actual deployment verification.

## Marketplace security build
- [x] Existing acceptance endpoint now locks ticket row in transaction, validates active business scope, membership/owner permissions and marketplace eligibility before assignment, rejects competing claims: backend 2801aa86926b398ef2a1d37c0fdd718cc465b585. Source committed; concurrency and regression tests pending.
- [x] Ticket serializer safe allowlist for unclaimed marketplace previews, excluding customer identity/address/free text/financial data: backend f7ae5018a5abc97a959f4300468cf612909c195f. Source committed; verify other access paths and add safe structured urgency/summary fields. Assigned-but-not-accepted direct tickets and alternate claim/status/message/attachment routes require further audit.
- [ ] Next: required decline reason codes, idempotent decline events, queue intervals, immutable monthly acceptance receipts and founder aggregates; validate cancellation/requeue and all claim paths under transaction locks.
- [ ] Add automated authorization, serialization, concurrency and regression tests; verify Render deploy and Vercel frontend. Never label source-only changes as production verified.
- Permanent handoff: new development conversations must read this file and current main branches before continuing. Keep checklist current with actual commit IDs, deployment and acceptance evidence.

## Marketplace activity build
- [x] Required coded decline reasons, business permission/lock checks, ticket row lock, duplicate decline prevention, transactional marketplace acceptance audit receipts: backend eb12ddc441a040f9c87e3c90cc2862f2b2906d0d. Verify retry visibility and alternate decline/claim routes.
- [x] Main TicketsBoard decline reason confirmation modal: frontend c908dbb0d44a24b7be36e76b19544421260f1a1c. Leads Only and other callers must adopt reason contract; verify modal keyboard focus/accessibility.
- [x] Founder-only current-month per-business acceptance/decline totals via GET /platform/concierge/demand/?report=business_activity: backend 2bf5922735eac3857209cedf3cdea95e6185def5. Counts newly instrumented events only, no historical backfill; God Mode dashboard consumption and deployment tests outstanding.
- [ ] Queue entry/exit intervals, current and cumulative duration, customer-visible distinct declines, cancellation/requeue, alternate route privacy audit, automated tests, deployment verification. Keep public lead acceptance disabled until security gates pass.

## Production screenshot acceptance — Dec 2
- [x] Vercel READY at eba4f927522d9abc01cdb96ccc5da0f8ae06c52f after regression test updated for single persistent dock. Desktop SBO header avatars removed, business name restored, Concierge left HUD and bottom composer visually verified. Owner also confirmed Hire AI Agents and Marketplace shortcuts.
- [ ] Marketplace still too large, black background inconsistent with office theme, residual gradient outlines, scrolling result skeletons. Compact filter drawer and navigation further; verify loading/error/empty states and exact business theme.
- [ ] Back from marketplace incorrectly landed on Employee office; explicit Business Dashboard return and business-origin parameter committed 10f2e013d575271205dbbc8712048c62af765efc / 9c893a0c8674d99715928ab684e1d617d4d53fa8. Audit shared header back control and workspace mode; verify no unauthorized employee permissions bypass.
- [ ] Business assistant dock absent on SBO landing in screenshot; ticket page showed personal launchers. Business ticket scope and personal launcher suppression committed 1e2d1b9d511111826186ea499dd96251cffb77f3. Landing dock visibility still requires investigation and authenticated verification. Preserve pilot-only gate pending paid entitlements.
- [ ] Investigate broad backend loading, employee permission verification failure, dashboard schedule and alerts unavailable; do not bypass fail-closed access controls.
- [ ] Concierge failed to recognize exact phrase “i need air conditioning fixed”; distinguish category API unavailable from unknown service, add deterministic HVAC aliases and regression tests, preserve left HUD.
- [ ] Full SBO internal Leads CRM (/sbo/leads), separate from Leads Only pond: anchored compact stage pipeline (New, Contacted, Qualified, Quote Sent, Won/Lost), manual lead capture in drawer, edit/move stages, follow-up dates, search, compact metrics, theme matching, no page scroll, truthful loading/error states, mobile stage navigation. Preserve existing business-scoped records and permissions; no conflation with marketplace leads.
- [ ] Verify latest frontend redeployment and repeat authenticated screenshot acceptance; queue timing and customer ticket lifecycle remain outstanding.

## Morning handoff
- Vercel production READY at 914644e036e97559be250f265eb124337e4f023c and subsequent 03679826df61850834937649e93fbf19abef8dfb; includes business-origin navigation and ticket dock changes. Authenticated screenshot retest pending.
- Concierge distinguishes service directory outage from unknown HVAC category: 7c367bda12c05c32f3fea7841212d42f9944c9b4. Does not yet resolve missing categories; verify API connectivity and exact phrase regression.
- Owner explicitly deferred full internal Leads CRM redesign; retain full redesign requirements above, do not substitute superficial restyle.
- Next: resolve SBO landing dock visibility and backend loading/permissions, compact marketplace controls, then queue interval tracking and customer cancellation/requeue. Preserve other parallel builds and require tests and production evidence before closing gates.

## Queue activity continuation
- [x] Core create, marketplace routing, assignment and open-ticket cancellation now emit queue entry/exit audit events: backend dcefb3a993b3bddf9be12cc1697d0e7803ef3926.
- [x] Ticket serializer returns recorded current and cumulative queue duration plus customer-owned distinct decline count: backend 23d349d9791c3f843b52e9e1d1b2d44796796a05. Historical coverage incomplete; no invented durations. Audit other transition paths, concurrency, query performance and permissions before production acceptance.
- [x] Main ticket board card/table display of queue and decline fields: frontend df29b816b109b1f6189c5dc01ec599840efee6ec. Refresh-based, not continuous; dedicated customer ticket detail and Leads Only still need integration.
- [ ] Customer cancellation after assignment, requeue with reason and assignment history, completion/dispute and payment guards. Do not enable until authorization and race tests pass.
- [ ] Verify newest Vercel and Render deployments, authenticated behavior, missing SBO landing dock, loading and employee permissions. CRM full redesign deferred by owner.

## Dec 3 morning acceptance and ticket reliability
- [x] Owner screenshots at 10:53 Central show AI employee catalog and Employee Office permissions successfully loaded for pilot account, business dock visible on Employee Office and Marketplace, Concierge left panel intact. These are visual passes only, not proof of all role permissions or agent subscriptions.
- [x] Render backend live at e9b881765e737b5b0073dfa276cb20a903c2a98c (dep-dc8pghgu01pc73buc6vg), includes ZIP lookup caching 4b02dbf0dc1ab163055fe5f4d09c6731bd14b287, public ticket preview optimization 4a0b2a253992443be8506f943b04666f38d29904 and related-record participation restriction. Authorization tests, storage URL privacy and alternate transition audits outstanding.
- [x] Frontend source changes e874ec6a95f7899f20cf0a1aaadebf9d2642a790 (distinct empty/error states), aab6f094af9dd5334d93c189026c2bf9d9af981b (dock portal), 151208b9d7618b148f00495a6572f904b98eadef (nonblocking supporting requests, stale ticket response guard, truthful counts). Latest commit deployment and authenticated retest pending.
- [ ] Marketplace screenshot still shows loading; determine final response and selected business service area/categories. Do not infer empty pond or confirmed network outage from loading screenshot alone.
- [ ] Main SBO dock retest; customer schedule and alerts runtime verification; AI catalog incorrectly labels Sydney future/not enabled despite private pilot, reconcile with actual entitlement before modifying purchase controls. CRM redesign remains deferred.
- [ ] Next ticket lifecycle gates: exclusive claim tests, private related record tests, status ownership and cancellation/requeue with financial guards; no real ticket mutations during smoke testing without explicit authorization.

## Dec 3 — Unified release governance and public UI parity (owner directive)
- One master checklist and coordinated implementation; read latest main in both repositories before each change, preserve concurrent commits and all existing open gates. P0 stable fixes may release to production after tests; P1 experimental work stays in isolated sandbox until accepted.
- Founder pilot account receives complimentary module/agent test entitlements only; ordinary released UI and free functionality must not be gated by founder email, pilot roster, or admin role. Paid modules retain normal subscription and role checks. God Mode stays restricted. Never bypass tenant isolation or authorization.
- [ ] P0 first: audit public versus founder desktop/mobile navigation, Need Someone? / Concierge launch and category/intake handoff, QR/invite and settings. Trace founder-only flags, role and feature gates, deployment/cache differences. Make released free UI available to existing and new eligible users; no blanket removal of access controls.
- [ ] Show public AI employee catalog as Coming soon; prevent purchase, activation, execution and access to pilot data server-side until each release gate passes. Founder retains complimentary pilot testing; verify non-founder negative tests and no charges.
- [ ] Verify standard-user and founder accounts on desktop/iPhone, authenticated UI, role boundaries, CI and deployment SHAs; record evidence separately for source, deployment and runtime. Do not label rollout complete until verified.
- [ ] Continue existing ticket/marketplace security, address, payment, profile, notification and responsive gates; no public claim/paid agent activation before tests. Resolve conflicting fee proposals before changing billing.
- [ ] Founder Sydney daily orchestration: verify actual calendar, Outlook/Gmail, PM, Upwork and business data connections; consolidate morning priorities, conflicts, pending approvals, agent reports and daily plan. Distinguish live data from unavailable sources; scoped read access first, authorized actions with audit and budget limits. No autonomous external submissions or destructive actions without appropriate authorization; preserve existing integrations and schedules.
- [ ] Consolidate remaining module backlogs and dependencies into this tracker after inspecting current repositories; do not mark unverified work complete. SOC 2 readiness requires control evidence, independent audit for attestation.

### Dec 3 — P0 public UI parity implementation
- Owner confirmed onboarding all three account types (personal, SBO, PM); show employee catalog with Coming Soon labels; Sydney dynamically prioritizes all responsibilities by urgency and income potential.
- [x] Source-only candidate: PR #741, head b02ea0a9cbd7484d5e18e5f0526181feb586f409. Regular-user mobile catalog CTA moved from extra fixed-height dashboard row to compact header; common actions prioritized and touch targets enlarged. Public catalog roles labeled Coming Soon, public purchase remains disabled, Sydney name corrected. Potential clipping cause identified, not proven on device. No backend authorization or billing changes.
- [ ] P0 acceptance: PR CI and Vercel preview success, verify mergeability against current main; authenticated standard and founder mobile/desktop test of Need Someone? open/close, manual marketplace and catalog, compact viewport and theme; verify backend negative tests for non-founder employee activation/execution and private data. Record deployed SHA before declaring live.
- [ ] Continue P0 role-specific parity for personal, SBO and PM; QR/invitations, settings, payment, entitlement and ticket security gates remain open. P1 Sydney workflow integration remains sandbox/pilot until accepted.

## Dec 3 — Commercial readiness, unit economics and controlled launch (owner directive)
- Leads Only subscription target $29.99/month (separate from full SBO internal CRM); reconcile catalog, Stripe price mapping and entitlement enforcement before enabling billing. Preserve existing customer and business records.
- Temporary complimentary early access for new signups until owner-approved launch; design server-side scoped, auditable early-access entitlements, explicit expiry/transition notices and affirmative paid subscription consent. Never silently charge, grant God Mode, enable unreleased AI workers or bypass security gates. Existing paid agreements remain unchanged.
- [ ] God Mode launch control: founder-only, server-enforced, reauthenticated, auditable staged launch with readiness evidence, preview of affected accounts/prices/features, explicit confirmation, idempotency and rollback for future access; no automatic charges or external announcements. Keep public launch blocked until release gates pass.
- [ ] App-wide route/button/permission audit for personal, Leads Only, SBO, PM and God Mode: wallet, Rolodex, calendar, inbox, QR, ticket, marketplace, settings, apps and integrations. Test loading/empty/error, all themes, mobile/desktop, navigation and transitions; no dead controls or fabricated connections. Preserve anchored viewport, bounded drawers, cinematic backgrounds, accessible contrast, reduced motion and compact artistic consistent design system. Games lower priority, owner can handle minor items.
- [ ] Shared internal entity and event contracts for contacts, organizations, properties, tickets, appointments, payments and task context; Sydney and authorized workers use scoped tools and provenance, never unrestricted cross-tenant reads or raw wallet credentials. God Mode exposes aggregate operations, support, revenue, lead funnel, agent status, budget, storage, release and audit evidence, with restricted sensitive access.
- [ ] AI employee target $50/month and $10 maximum allocated direct cost per subscription period (80% target gross margin before unallocated overhead); include model, ElevenLabs, external APIs, compute, storage and processing. Define cost attribution, atomic reservations, reconciliation, concurrency, fail-closed hard limits, retry deduplication, owner alerts, no automatic overage. Prefer deterministic routing, database queries, templates, cached non-sensitive results and bounded context before paid inference. Do not assume current $10 founder shared pilot cap is per subscription or change it without approval.
- [ ] Customer-facing AI usage status bar and clear good/low/exhausted states; avoid exposing internal dollar cost limits. Disclose actual material usage restrictions, reset timing and purchased entitlements before checkout; never misrepresent unlimited usage. God Mode retains detailed cost and margin metrics.
- [ ] Storage allowances: measure tenant-scoped bytes and object counts, enforce quota before upload including concurrent reservations; private object ACL/signed URLs, malware controls, retention/deletion and export; paid storage upgrades with explicit consent. Set base allowances and pricing only after measuring actual costs, no new paid infrastructure without owner approval.
- [ ] Leads Only matching UI and navigation, eligibility and privacy, atomic claims, lead statuses and God Mode funnel; existing full CRM redesign remains distinct. No launch of claim workflow until outstanding security tests pass.
- P0 parity PR #741 CI completed successfully and Vercel status success on b02ea0a9cbd7484d5e18e5f0526181feb586f409; GitHub still reports mergeable=false. Do not force merge or claim production rollout; investigate current branch compatibility and verify authenticated device acceptance.

## Dec 3 — Account architecture and connected module completion (owner clarification)
- Upwork/Piper integration, routes, navigation, OAuth credentials, records and execution remain founder-only; enforce on backend and frontend, deny direct URL/API access to non-founder, test negative access and never expose private freelance data in shared context. Public AI catalog must not advertise active Upwork access.
- Preserve two participating business account types under shared business identity: Leads Only ($29.99/month target) receives eligible marketplace opportunities and tracks accepted leads; Full Business OS uses comprehensive operations and marketplace/direct requests. Keep Leads Only distinct from internal SBO CRM, not a personal app. External directory businesses are not participating accounts. Upgrade preserves business identity, history and ownership; no duplicate lead pools. Review pricing relationship with existing $19.99 SBO subscription before paid launch; no price change authorized.
- [ ] Audit existing personal Finance, Tasks, Projects and Rolodex implementations before redesign; preserve working records and endpoints. Finish each as a useful standalone module with anchored responsive UI, real CRUD/persistence, truthful loading/errors, access controls and integration tests. Finance: household/business scope, manual records and permissioned account connections, budgets, obligations, cash flow; no fabricated balances or unauthorized transfers. Tasks: priority, due date, status, ownership, recurrence and calendar links. Projects: milestones, dependencies, progress derived from actual records, linked tasks and assignments. Rolodex: preserve saved business search/add, verified business identity and contact relationships; no needless replacement.
- [ ] Connect authorized entities/events across released modules to Sydney and relevant workers, with tenant scope, provenance, consent, execution permissions, cost ceilings and audit trails; Upwork context only in founder scope. Connect God Mode to aggregate operational evidence, not blanket private data access. Apply shared design system and verify all buttons. Finish P0 parity/security before experimental P1 enhancements; no paid infrastructure or public agent activation without approval.

## Dec 3 — 30-day paid-module early-access trial (owner approved)
- Supersedes indefinite complimentary early access for new signups: eligible paid modules, including Finance and SYNCFIT/Health premium, receive a 30-day complimentary trial with explicit early-development disclosure and truthful feature availability. Leads Only, SBO and PM are eligible paid modules subject to release/security acceptance. Founder retains complimentary pilot entitlements; AI employees remain unavailable to public purchase/activation and Upwork/God Mode remain restricted. Preserve existing paid agreements.
- [ ] Implement backend trial entitlement lifecycle by account/business and module: eligible, active, expired, paid, revoked; server UTC timestamps, 30 days from first authorized module activation (proposed default pending owner confirmation), no trial reset via reinstall or repeated enrollment, idempotent activation, tenant isolation and audit events. Define existing early-access user migration without retroactive loss of access or charges.
- [ ] Show early-access disclosure, trial expiration date, remaining days, planned/unavailable features, actual price and subscription terms before activation/checkout. No automatic billing unless separately and affirmatively authorized; default manual conversion. On expiry restrict paid functionality server-side, retain secure read/export of user-owned records and account/billing controls; no automatic deletion. Preserve free core functions and previously approved manual SYNCFIT mode.
- [ ] God Mode trial controls: aggregate active/expiring/expired/converted counts, founder-only scoped complimentary extensions with reason and audit, launch readiness and no silent charges; notifications before expiry, verified payment webhooks, cancellation and retry tests.
- [ ] Finance and Health pricing, free/premium boundaries and storage quotas remain to be confirmed before paid checkout. Do not release sensitive integrations until permissions, consent, data retention and security tests pass. No paid infrastructure or new external charges authorized by this policy.

## Dec 3 — Approved paid module pricing and trial start
- Owner approved Finance $9.99/month and SYNCFIT premium $9.99/month; 30-day trial starts on first authorized activation of each individual paid module, not account registration. Preserve free manual SYNCFIT mode and founder complimentary pilot; no public AI employee purchases or founder-only Upwork access changes.
- [ ] Reconcile existing frontend/backend product catalog and Stripe mappings against approved prices, test per-module trial clocks, expiry, entitlement enforcement, manual conversion and webhook idempotency. No live charges or automatic subscription enrollment. Price approval is not permission to release unverified paid functionality.

## Dec 3 — Founder-only Forge and private route hardening
- Owner directive: Forge is private to founder, continue improving personal studio separately; regular users must not see navigation, data or access. Upwork remains founder-only; retain other existing private pilot boundaries. Verify server-side voice/coaching and freelance endpoint authorization, direct URL access, static bundle privacy, account switch and budget enforcement. Existing frontend Forge and freelance page/launcher checks are not sufficient server-side security.
- [x] P0 public UI parity replacement PR #742 passed CI and Vercel preview, merged to main 9313d3c63d73639e76e59e00f0d9826dae14d9ca. Production deployment and authenticated acceptance pending; original #741 superseded, do not merge it.
- [x] Source-only private route guard candidate PR #743 (6a20392d709a5b2d8b7621a97a3267055c438156): founderOnly check in ProtectedRoute before mounting Forge, freelance and private futures trading routes. Existing launchers remain gated. CI/preview/merge/runtime unverified.
- [ ] P0 security: inspect hardcoded founder freelance sample records in frontend source and move any private real data into authenticated backend storage; static JavaScript is not confidential even behind a route guard. Inspect Forge source content and local storage account isolation. Verify backend auth on Forge voice and coaching, Upwork and agent actions; no paid calls during negative tests. Keep private pilot data out of shared public bundles.

## Dec 3 — Approved Sydney, workspace and God Mode direction
- Owner approved Forge connection to Sydney with progress tracking and adaptive daily routine; founder-only context, consent for private reflections, no public visibility. Prefer deterministic schedule logic and existing calendar/tasks, do not auto-overwrite fixed appointments. Actual completion evidence and conflict handling required.
- Owner approved separate personal and business Tasks/Projects workspaces with consolidated daily view of authorized records; preserve scope and existing data, link tasks/milestones/calendar, no cross-tenant leakage or invented progress.
- Owner approved God Mode as full executive headquarters with AI employees performing authorized platform operations. Founder-only server-side authorization, scoped tool grants, approval for sensitive operations, audit events, budgets, operational evidence and aggregate metrics. No unrestricted access to private customer data; no automatic charges or public launch.
- PR #743 frontend CI, PM payment checks and Vercel preview passed; mergeability still false at inspection. Do not force merge. Continue P0 private route and bundle privacy gates before P1 changes.

## Dec 3 — SOC 2 Type II readiness and release evidence
- [x] Private route PR #744 passed frontend CI, PM payment regression and Vercel preview; merged main bf5e44ddd6bbc49aa35a8df8e436f075c853ae9c. #743 superseded; do not merge. Production status and authenticated acceptance separately required.
- SOC 2 is an independent CPA attestation, not a software certification. No claim of SOC 2 compliance/report until independent examination. Reference AICPA SOC suite https://www.aicpa-cima.com/resources/landing/system-and-organization-controls-soc-suite-of-services/ . Proposed scope: security plus assess availability, processing integrity, confidentiality and privacy with auditor; scope/period not yet agreed.
- [ ] SEC-01 inventory systems, production/sandbox, data flows, owners, vendors, secrets and sensitive data classes; risk register and documented policies, review cadence and management approval.
- [ ] SEC-02 MFA for privileged accounts, least privilege, server-side tenant and founder checks, access reviews and revocation, negative tests for every private route/API/object; no real private freelance/Forge records in static JS. Existing seeded founder records in FreelanceWorkCenter.jsx confirmed; preserve owner records securely before removing public-bundle data; inspect other freelance modules, existing deployed artifacts and incident scope. Treat as release blocker; no claim of observed unauthorized access.
- [ ] SEC-03 verify TLS, encryption at rest/backups, secret rotation and storage URL controls; maintain evidence without exposing credentials. No real customer data in sandbox.
- [ ] SEC-04 protected branches, peer/independent review or documented compensating controls, CI security/dependency checks, release approval, SHA and rollback evidence. Capture evidence per change; never mark runtime verified from CI alone.
- [ ] SEC-05 centralized restricted tamper-resistant audit events for access, permission changes, agent actions, trial/payment transitions and admin operations; retention, monitoring, incident response and tabletop exercise. Minimize private content in logs.
- [ ] SEC-06 backup restore test, recovery objectives, monitoring/alerts, availability and continuity runbooks, documented incident escalation.
- [ ] SEC-07 vendor due diligence and agreements for Render, Vercel, GitHub, Stripe, ElevenLabs and mail/health integrations; review subprocessors, data retention and terms; provider attestations do not cover SyncWorks controls automatically.
- [ ] SEC-08 privacy notices, consent, data access/export/deletion, retention, special health/finance scope and applicable legal review; no unsupported HIPAA or other compliance claims.
- [ ] SEC-09 verify payment/entitlement idempotency, agent budget concurrency and accurate processing; test cross-tenant isolation, unauthorized requests, failure/rollback and record integrity.
- [ ] SEC-10 evidence register with control ID, owner, frequency, test result, date, artifact reference and exceptions; God Mode readiness view only aggregate metadata; independent auditor engagement and operating effectiveness observation period when approved. No paid compliance service/auditor commitment without owner authorization.
- Next P0: verify merged deployment, investigate private bundle exposure and backend authorization, then QR/Rolodex/navigation and onboarding. Public launch gate remains blocked on security and functional acceptance; no new paid services.

## Dec 3 — Approved compliance spending and agent authority
- Owner approved building SOC 2 controls and collecting operating evidence now; defer paid independent examination until revenue supports it. No paid auditor/compliance platform commitment without owner approval. No claim of attestation until report obtained.
- [ ] God Mode security/compliance dashboard: control status, evidence dates/references, exceptions, incidents and release blockers; founder-only, metadata-first, no secrets/raw private data, no fabricated passing controls. Use existing audit infrastructure and deterministic aggregation.
- Sydney authority: automatically execute only explicitly authorized low-risk internal operations within tenant scope and budget (e.g., read permitted records, prepare summaries, organize internal tasks and propose scheduling); require approval for sensitive actions such as external communications, payments, destructive operations, permission changes, public releases and consequential schedule edits. Default deny unknown actions. [ ] Test policy enforcement at execution boundary, approval binding/expiry, idempotency, logs, budget reservations and revocation; UI labels alone insufficient.

## Dec 3 — Permanent founder complimentary access (owner reaffirmed)
- Founder account jacoblord7@outlook.com retains permanent complimentary subscription entitlements across all SyncWorks modules and authorized private AI employee pilots, including future modules and launch transitions. No trial expiration, subscription checkout, automatic renewal charge or paid-module lockout for founder. Implement using server-verified immutable account identity and audited entitlement grants, not client email checks as authorization. Do not grant other users founder privileges.
- [ ] Verify founder entitlement across registration, module activation, trial expiry, Stripe checkout/webhooks, role changes, new product releases and God Mode launch. Keep AI/voice/API/storage spending controls, security permissions and external provider/transaction costs separate from complimentary subscription access; no unlimited paid usage or fee waiver inferred. No live charges during tests.

## Dec 3 — Approved task recovery, notifications and incident response
- Sydney may automatically reschedule explicitly flexible unfinished internal tasks within authorized personal/business scope around fixed appointments, dependencies, due dates, working hours and available capacity. Preserve task identity and history, never silently move fixed appointments or miss a hard deadline; escalate conflicts and infeasible tasks for approval. [ ] Verify deterministic scheduling, timezone/DST, concurrency, idempotency, calendar synchronization and audit evidence; avoid paid inference for routine scheduling.
- Employee notifications: durable unread counts/red badges by responsible agent, consolidated Sydney briefing, email only for urgent authorized issues. [ ] Verify acknowledgement/read state, deduplication, account isolation, notification preferences, rate limits and delivery evidence. No public activation of private pilot employees.
- Serious production errors: automatically isolate only affected features where preauthorized safe circuit-breaker rules apply; log incident and notify founder. [ ] Define safe thresholds, dependency/failure classification, scope, recovery/rollback, health probes and manual override. Never automatically disable core authentication, security, data retention, payment integrity or other protective controls; escalate unsafe/unknown failures. No automatic code deployments or destructive actions.
- Permanent founder complimentary subscription access remains required; external usage caps and security controls still apply. Evidence-first SOC 2 program, no independent attestation yet.

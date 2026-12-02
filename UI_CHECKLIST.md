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

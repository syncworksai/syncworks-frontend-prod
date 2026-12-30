# Home Needs Attention — release-held contract

The founder-private demonstration is synthetic and defaults to no attention card. It is not live billing, ticket, notification or subscription logic.

## Proposed production behavior

- Place a compact card between Home greeting/weather and Today's calendar. Keep the normal Home unchanged when no verified actionable receipts exist. The pin/quick-tile area and desktop bell remain independent.
- A customer-owner-scoped, authenticated read projection must derive items from authoritative records; client-supplied state is never an entitlement or authorization. Bind result to current account/session/generation. Do not show stale, partial, unresolved or unverified provider results.
- Allow only explicit action-required reasons: assigned provider declined and customer may choose next action; actual change/offer acceptance required; issued unpaid/overdue invoice with verified positive outstanding balance and action permitted; verified subscription billing failure/action required; verified payment method expiry requiring customer action. Ordinary active/scheduled/in-progress, info notifications, paid/void/draft invoice, resolved/canceled, unknown billing, stale/unauthorized cases do not qualify.
- Each receipt requires stable unique source reference, current actionable state and timestamp, verified ownership and eligibility, explicit action and safe allowlisted destination. Derive safe user-facing labels from reason codes. Do not include payment method numbers, other users' information, PII, or private business notes. Do not infer positive balance or card expiry from missing fields. Deduplicate by source reference/reason; clear when resolved.
- Tap opens the owned detail/review; no automatic reroute, payment, card update, notification or external send. Server action authorization still applies. If action provider is held/unverified, use review/help rather than a payment link. No flashing; respect reduced-motion.
- Current live Home bell aggregates information and may count ordinary open to-dos, weather, upcoming appointments and broad invoice states; it is not the actionable source. Existing customer ticket list and invoice reads carry owner/session/generation checks, but the required ticket lifecycle and billing/card receipts need release clearance first. Desktop global header already has a Sydney alert slot and Daily Brief alert list; preserve both.

## Release gate

Real lifecycle/receipt producers, explicit invoice eligibility/balance, verified billing/provider status, session-switch/stale/duplicate/ownership regression and mobile viewport acceptance must pass before connecting a real card. No production integration in this draft.

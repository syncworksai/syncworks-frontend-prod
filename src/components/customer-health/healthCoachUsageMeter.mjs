// Only display current, server-verified, enforced included usage. The live legacy
// ledger can be present while enforcement is off; never present that as a balance.
export function coachUsageMeter(status, now = new Date()) {
  const ledger = status?.included_usage;
  const end = typeof ledger?.period_end === "string" ? Date.parse(ledger.period_end) : NaN;
  const valid = ledger?.status === "ledger_available" &&
    ledger.enforcement_active === true &&
    status?.paid_provider_calls_require_verified_budget === true &&
    Number.isFinite(end) && end > Number(now);
  if (!valid) return null;
  const cap = ledger.included_micros, ai = ledger.ai_micros, speech = ledger.speech_micros, remaining = ledger.remaining_micros;
  if (![cap, ai, speech, remaining].every(Number.isSafeInteger) || cap <= 0 || ai < 0 || speech < 0 || remaining < 0 ||
      !Number.isSafeInteger(ai + speech) || ai + speech > cap || remaining !== cap - ai - speech) return null;
  const used = ai + speech;
  return { cap, ai, speech, used, remaining, percent: Math.floor(used * 100 / cap),
    aiPercent: ai * 100 / cap, speechPercent: speech * 100 / cap, periodEnd: ledger.period_end };
}
export function coachUsageDollars(micros) {
  if (micros > 0 && micros < 10000) return "<$0.01";
  return "$" + (micros / 1_000_000).toFixed(2);
}

// A month is a provisional comparison, not proof that the transaction cleared.
// Do not sum independent representations of the same month's receipts.
export function compareReceiptMonth(posted, reported) {
  const p=Number(posted ?? 0), r=Number(reported ?? 0);
  const received=Math.max(p,r);
  return {received, unmatched:Math.max(0,received-p)};
}
export function assistanceAfterAbatement(gross,abated) {
  return Math.max(0,Number(gross??0)-Number(abated??0));
}

// A month is a provisional comparison, not proof that the transaction cleared.
// Do not sum independent representations of the same month's receipts.
export function compareReceiptMonth(posted, reported, temporaryCredit=0) {
  const p=Number(posted ?? 0), r=Number(reported ?? 0);
  const c=Number(temporaryCredit??0);
  const received=Math.max(p,r,c);
  return {received, unmatched:Math.max(0,received-p)};
}
export function assistanceAfterAbatement(gross,abated) {
  return Math.max(0,Number(gross??0)-Number(abated??0));
}

// Use only literal server capability receipts, never local group roles.
export function gameBookAuthority(game) {
  return {
    canManage: game?.can_manage === true,
    canScore: game?.can_score === true,
  };
}

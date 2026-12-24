// Distance in feet, time in seconds. Positive aim is right field.
export const swings = {
  Contact: { window: .265, carry: 325 },
  Power: { window: .155, carry: 407 },
  Cut: { window: .205, carry: 366 }
};

export function hit(delta, aim, style, location) {
  const { window, carry } = swings[style];
  const error = Math.abs(delta) / window;
  const angle = aim * 28 + delta / window * 32 + location * 7;
  if (error >= 1) return { feet: 0, label: delta < 0 ? 'Too early' : 'Too late' };
  const mismatch = Math.abs(aim - location) * 6;
  const feet = Math.round(carry * (1 - .83 * error ** 1.45) - mismatch * 3);
  const foul = Math.abs(angle) > 45;
  return { feet, angle, foul, homer: !foul && feet >= 300,
    label: foul ? 'Foul' : feet >= 300 ? 'Home run!' : 'In play',
    timing: error < .15 ? 'Perfect' : delta < 0 ? 'Early' : 'Late' };
}

export function standings(teams) {
  return [...teams].sort((a,b) => b.hr - a.hr || b.best - a.best || b.total - a.total);
}

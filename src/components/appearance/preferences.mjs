export const defaults = Object.freeze({
  look: "classic", theme: "solid", mode: "dark", motion: "full", density: "compact",
});
export const options = {
  look: { original: "Existing", classic: "Classic" },
  theme: { solid: "Solid", "classic-office": "Classic Office", "syncworks-future": "SyncWorks Future", "modern-dark": "Modern Dark", "clean-light": "Clean Light" },
  mode: { dark: "Dark", light: "Light", system: "System" },
  motion: { full: "Full", reduced: "Reduced", off: "Off" },
  density: { compact: "Compact", comfortable: "Comfortable" },
};
export function pilotKey(user) {
  return user?.email?.trim().toLowerCase() === "jacoblord7@outlook.com" && user.id
    ? "sw_appearance_pilot_v1:" + user.id : null;
}
export function eligible(path) {
  return /^\/(customer(\/(settings|tasks|rolodex))?|calendar)\/?$/.test(path);
}
export function decode(raw) {
  try {
    const value = JSON.parse(raw);
    if (Object.keys(options).every(k => typeof value?.[k] === "string" && Object.hasOwn(options[k], value[k]))) {
      return Object.fromEntries(Object.keys(options).map(k => [k, value[k]]));
    }
  } catch { /* A corrupt preference must not prevent sign-in. */ }
  return { ...defaults, look: "original" };
}

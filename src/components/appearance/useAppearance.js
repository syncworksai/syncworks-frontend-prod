import { useSyncExternalStore, useMemo } from "react";
import { useAuth } from "../../auth/AuthContext";
import { decode, pilotKey } from "./preferences.mjs";

const change = "sw:pilot-appearance";
function subscribe(refresh) {
  window.addEventListener(change, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(change, refresh);
    window.removeEventListener("storage", refresh);
  };
}

export function useAppearance() {
  const { user } = useAuth();
  const key = pilotKey(user);
  const raw = useSyncExternalStore(key ? subscribe : inactive, () => {
    try { return key ? localStorage.getItem(key) : null; }
    catch { return null; }
  });
  const saved = useMemo(() => decode(raw), [raw]);
  function apply(value) {
    if (!key) return false;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      window.dispatchEvent(new Event(change));
      return true;
    } catch { return false; }
  }
  return { key, saved, apply };
}
function inactive() { return () => {}; }

export function attributes(value) {
  if (value.look !== "classic") return {};
  return {
    "data-sw-look": "classic",
    "data-mode": value.mode,
    "data-density": value.density,
    "data-motion": value.motion,
    style: { "--cl-image": value.theme === "solid" ? "none" : 'url("/office-themes/' + value.theme + '-preview.webp")' },
  };
}

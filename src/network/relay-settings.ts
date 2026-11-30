const KEY = "lte-coop-relay";
const LOCAL_KEY = "lte-coop-local-only";
export const localRelayOnly = () => localStorage.getItem(LOCAL_KEY) === "true";
export function saveLocalRelayOnly(enabled: boolean) {
  if (enabled) localStorage.setItem(LOCAL_KEY, "true");
  else localStorage.removeItem(LOCAL_KEY);
}
export function relayAddress() {
  return localStorage.getItem(KEY) ?? import.meta.env.VITE_COOP_RELAY_URL ?? "";
}
export function saveRelayAddress(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    localStorage.removeItem(KEY);
    return;
  }
  const url = new URL(trimmed);
  if (
    !["https:", "wss:", "http:", "ws:"].includes(url.protocol) ||
    (location.protocol === "https:" &&
      !["https:", "wss:"].includes(url.protocol))
  )
    throw Error("Utilisez l’adresse HTTPS de votre serveur Cloudflare.");
  if (url.username || url.password || url.search || url.hash)
    throw Error("Indiquez uniquement l’adresse publique du serveur.");
  localStorage.setItem(KEY, url.href.replace(/\/$/, ""));
}
export async function configuredRelayAddress() {
  if (localRelayOnly()) return "";
  const chosen = relayAddress();
  if (chosen) return chosen;
  try {
    const response = await fetch(
      `${import.meta.env.BASE_URL}coop-config.json`,
      { cache: "no-store" },
    );
    const data = await response.json();
    if (typeof data.relayUrl === "string" && data.relayUrl)
      return data.relayUrl;
  } catch {}
  return "";
}

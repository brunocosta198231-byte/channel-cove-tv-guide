const KEY = "nexa:lastChannel";
export function saveLastChannel(id: string) {
  try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
}
export function readLastChannel(): string {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

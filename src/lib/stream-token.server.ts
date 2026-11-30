// Opaque, expiring stream tokens: the provider URL (which carries the account) never reaches the browser.
const enc = new TextEncoder();
const dec = new TextDecoder();
let keyPromise: Promise<CryptoKey> | null = null;

function key() {
  keyPromise ??= (async () => {
    const secret = process.env["STREAM_KEY"];
    if (!secret) throw new Error("STREAM_KEY missing");
    const hash = await crypto.subtle.digest("SHA-256", enc.encode(secret));
    return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
  })();
  return keyPromise;
}

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function seal(url: string, ttlMs = 24 * 3600000): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = enc.encode(JSON.stringify({ u: url, e: Date.now() + ttlMs }));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), body));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return b64(out);
}

export async function open(token: string): Promise<string | null> {
  try {
    const raw = unb64(token);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, await key(), raw.slice(12));
    const { u, e } = JSON.parse(dec.decode(pt)) as { u: string; e: number };
    return e > Date.now() ? u : null;
  } catch {
    return null;
  }
}

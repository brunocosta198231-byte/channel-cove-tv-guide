import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { heartbeat } from "@/lib/presence.functions";
import { detectDevice, getActivity, onActivity } from "@/lib/presence";

function sessionId() {
  let id = sessionStorage.getItem("nexa-session");
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("nexa-session", id); }
  return id;
}

/** Sends a heartbeat every 30 s (and on activity change); returns true when the account is over its device limit. */
export function usePresence(enabled: boolean) {
  const beat = useServerFn(heartbeat);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const id = sessionId();
    const device = detectDevice(navigator.userAgent);
    const send = () => {
      const a = getActivity();
      beat({ data: { sessionId: id, device, activity: a.activity, title: a.title } })
        .then((r) => setBlocked(r.blocked)).catch(() => {});
    };
    send();
    const t = setInterval(send, 30_000);
    const off = onActivity(send);
    return () => { clearInterval(t); off(); };
  }, [enabled, beat]);
  return blocked;
}

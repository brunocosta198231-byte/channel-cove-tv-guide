import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ONLINE_WINDOW_MS, shouldBlock } from "./presence";

export const heartbeat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    sessionId: z.string().min(8).max(64),
    device: z.enum(["tv", "phone", "web"]),
    activity: z.enum(["app", "live", "movie", "series"]),
    title: z.string().max(200).nullable(),
  }).parse(d))
  .handler(async ({ context, data }) => {
    const since = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
    const [{ data: admin }, { count }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.from("device_sessions").select("id", { count: "exact", head: true })
        .eq("user_id", context.userId).gt("last_seen", since).neq("id", data.sessionId),
    ]);
    if (shouldBlock(count ?? 0, admin === true)) {
      await context.supabase.from("device_sessions").delete().eq("id", data.sessionId);
      return { blocked: true };
    }
    await context.supabase.from("device_sessions").upsert({
      id: data.sessionId, user_id: context.userId, device: data.device,
      activity: data.activity, title: data.title, last_seen: new Date().toISOString(),
    });
    return { blocked: false };
  });

export const endSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ sessionId: z.string().min(8).max(64) }).parse(d))
  .handler(async ({ context, data }) => {
    await context.supabase.from("device_sessions").delete().eq("id", data.sessionId);
    return { ok: true };
  });

export const listSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin !== true) throw new Error("Sem permissão");
    const since = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
    const { data } = await context.supabase.from("device_sessions")
      .select("id,user_id,device,activity,title,last_seen").gt("last_seen", since);
    return data ?? [];
  });

export const analyseActiveSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin !== true) throw new Error("Sem permissão");
    const since = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
    const { data } = await context.supabase.from("device_sessions")
      .select("id,user_id,device,activity,title,last_seen").gt("last_seen", since);
    const { analyseSessions } = await import("./session-analysis.server");
    try {
      return { flags: await analyseSessions(data ?? []), error: null as string | null };
    } catch (e) {
      console.error("session analysis failed", e);
      return { flags: [], error: "Não foi possível analisar agora. Tente de novo daqui a pouco." };
    }
  });

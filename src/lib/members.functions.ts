import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: m }, { data: admin }] = await Promise.all([
      context.supabase.from("members").select("status,email").eq("user_id", context.userId).maybeSingle(),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    return { status: m?.status ?? "pending", email: m?.email ?? "", isAdmin: admin === true };
  });

export const listMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("members")
      .select("user_id,email,status,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Sem permissão");
    return data;
  });

export const setMemberStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ userId: z.string().uuid(), status: z.enum(["approved", "rejected", "pending"]) }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin !== true) throw new Error("Sem permissão");
    const { error } = await context.supabase
      .from("members")
      .update({ status: data.status, decided_at: new Date().toISOString() })
      .eq("user_id", data.userId);
    if (error) throw new Error("Não foi possível atualizar");
    return { ok: true };
  });

export const setMemberPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ userId: z.string().uuid(), password: z.string().min(8).max(72) }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin !== true) throw new Error("Sem permissão");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error(error.code === "weak_password" ? "Palavra-passe demasiado fraca" : "Não foi possível alterar");
    return { ok: true };
  });

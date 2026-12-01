import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMembers, setMemberStatus, setMemberPassword } from "@/lib/members.functions";
import { listSessions, analyseActiveSessions } from "@/lib/presence.functions";
import { MAX_CONNECTIONS } from "@/lib/presence";
import { Tv, Smartphone, Monitor, Sparkles, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Membros — Nexa Premium Play" },
      { name: "description", content: "Aprovar novos membros." },
      { property: "og:title", content: "Membros — Nexa Premium Play" },
      { property: "og:description", content: "Aprovar novos membros." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Admin,
});

const labels: Record<string, string> = { pending: "Pendente", approved: "Aprovado", rejected: "Recusado" };

function Admin() {
  const qc = useQueryClient();
  const members = useQuery({ queryKey: ["members"], queryFn: useServerFn(listMembers) });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: useServerFn(listSessions), refetchInterval: 15000 });
  const update = useServerFn(setMemberStatus);
  const m = useMutation({
    mutationFn: (v: { userId: string; status: "approved" | "rejected" | "pending" }) => update({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members"] }),
  });

  const analyse = useMutation({ mutationFn: useServerFn(analyseActiveSessions) });
  const flagOf = (id: string) => analyse.data?.flags.find((f) => f.user_id === id);
  if (members.isPending) return <p className="py-10 text-center text-muted-foreground">A carregar…</p>;
  if (members.error) return <p className="py-10 text-center text-destructive">Só o administrador pode ver esta página.</p>;
  const byUser = (id: string) => (sessions.data ?? []).filter((x) => x.user_id === id);
  const list = [...members.data].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="font-display text-3xl font-bold">Membros</h1>
      <p className="mt-1 text-sm text-muted-foreground">{(sessions.data ?? []).length} ligações ativas agora · máximo {MAX_CONNECTIONS} por conta</p>
      <p className="mt-1 text-muted-foreground">Novos registos aparecem aqui como pendentes. Aprove para darem acesso aos canais.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={() => analyse.mutate(undefined)} disabled={analyse.isPending} className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />{analyse.isPending ? "A analisar…" : "Analisar sessões com IA"}
        </button>
        {analyse.data && !analyse.data.error && (
          <span className="text-sm text-muted-foreground">
            {analyse.data.flags.filter((f) => f.level !== "ok").length ? `${analyse.data.flags.filter((f) => f.level !== "ok").length} conta(s) assinalada(s)` : "Nenhum duplicado encontrado"}
          </span>
        )}
        {analyse.data?.error && <span className="text-sm text-destructive">{analyse.data.error}</span>}
      </div>
      <ul className="mt-6 space-y-2">
        {list.map((u) => (
          <li key={u.user_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-4 sm:flex sm:flex-wrap">
            <div className="min-w-0 sm:flex-1">
              <p className="flex min-w-0 items-center gap-2 font-medium">
                <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", byUser(u.user_id).length ? "bg-green-500 shadow-[0_0_8px_var(--color-green-500)]" : "bg-muted-foreground/40")} />
                <span className="truncate">{u.email}</span>
              </p>
              <Online list={byUser(u.user_id)} />
              <Flag flag={flagOf(u.user_id)} />
              <p className="text-xs text-muted-foreground">{new Date(u.created_at).toLocaleString("pt-PT")} · <span className={cn(u.status === "pending" && "text-primary", u.status === "rejected" && "text-destructive")}>{labels[u.status] ?? u.status}</span></p>
            </div>
            <div className="flex shrink-0 gap-2">
              {u.status !== "approved" && (
                <button disabled={m.isPending} onClick={() => m.mutate({ userId: u.user_id, status: "approved" })} className="rounded-full bg-gradient-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Aprovar</button>
              )}
              {u.status !== "rejected" && (
                <button disabled={m.isPending} onClick={() => m.mutate({ userId: u.user_id, status: "rejected" })} className="rounded-full bg-secondary px-4 py-2 text-sm">{u.status === "approved" ? "Remover acesso" : "Recusar"}</button>
              )}
            </div>
            <PasswordReset userId={u.user_id} />
          </li>
        ))}
        {list.length === 0 && <p className="text-muted-foreground">Ainda não há membros.</p>}
      </ul>
    </div>
  );
}

function PasswordReset({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = useServerFn(setMemberPassword);
  const m = useMutation({
    mutationFn: (password: string) => save({ data: { userId, password } }),
    onSuccess: () => { setMsg({ ok: true, text: "Palavra-passe definida. Dê-a ao membro." }); setPw(""); setOpen(false); },
    onError: (e) => setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro" }),
  });
  return (
    <div className="col-span-2 sm:basis-full">
      {open ? (
        <form onSubmit={(e) => { e.preventDefault(); m.mutate(pw); }} className="flex flex-wrap gap-2">
          <input aria-label="Nova palavra-passe" type="text" minLength={8} maxLength={72} required value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Nova palavra-passe (mín. 8)" className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm" />
          <button disabled={m.isPending} className="rounded-full bg-gradient-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Guardar</button>
          <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-secondary px-4 py-2 text-sm">Cancelar</button>
        </form>
      ) : (
        <button onClick={() => { setOpen(true); setMsg(null); }} className="text-sm text-muted-foreground underline">Definir palavra-passe</button>
      )}
      {msg && <p className={cn("mt-1 text-sm", msg.ok ? "text-primary" : "text-destructive")}>{msg.text}</p>}
    </div>
  );
}

const deviceIcon = { tv: Tv, phone: Smartphone, web: Monitor } as const;
const deviceLabel: Record<string, string> = { tv: "TV", phone: "Telemóvel", web: "Web" };
const activityLabel: Record<string, string> = { app: "App aberta", live: "TV Ao Vivo", movie: "Filme", series: "Série" };

function Online({ list }: { list: { id: string; device: string; activity: string; title: string | null }[] }) {
  if (!list.length) return <p className="text-xs text-muted-foreground">Offline</p>;
  return (
    <div className="mt-1 space-y-0.5">
      <p className="text-xs font-semibold text-green-500">{list.length} {list.length === 1 ? "ligação ativa" : "ligações ativas"}</p>
      {list.map((x) => {
        const Icon = deviceIcon[x.device as keyof typeof deviceIcon] ?? Monitor;
        return (
          <p key={x.id} className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="shrink-0">{deviceLabel[x.device] ?? x.device} ·</span>
            <span className="truncate">{activityLabel[x.activity] ?? x.activity}{x.title ? `: ${x.title}` : ""}</span>
          </p>
        );
      })}
    </div>
  );
}

function Flag({ flag }: { flag: { level: string; reason: string } | undefined }) {
  if (!flag || flag.level === "ok") return null;
  return (
    <p className="mt-1 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1 text-xs text-amber-400">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span><b>{flag.level === "duplicado" ? "Possível duplicado" : "Possível partilha"}:</b> {flag.reason}</span>
    </p>
  );
}

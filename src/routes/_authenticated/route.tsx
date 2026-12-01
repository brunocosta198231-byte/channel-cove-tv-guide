import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useSignOut } from "@/hooks/use-sign-out";
import { useServerFn } from "@tanstack/react-start";
import { Tv, Film, Clapperboard, ShieldCheck, LogOut, Home } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMe, listMembers } from "@/lib/members.functions";
import { LibraryProvider } from "@/hooks/use-library";
import { useSpatialNav } from "@/hooks/use-spatial-nav";
import { useEffect } from "react";
import { setWatchAccount, receiveNativeProgress } from "@/lib/watch-progress";
import { setActivity } from "@/lib/presence";
import { usePresence } from "@/hooks/use-presence";
import logo from "@/assets/logo.png.asset.json";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id };
  },
  component: Layout,
});

const nav = [
  { to: "/", label: "Início", Icon: Home },
  { to: "/tv-ao-vivo", label: "TV Ao Vivo", Icon: Tv },
  { to: "/filmes", label: "Filmes", Icon: Film },
  { to: "/series", label: "Séries", Icon: Clapperboard },
] as const;

function Layout() {
  const { userId } = Route.useRouteContext();
  useEffect(() => {
    setWatchAccount(userId);
    const back = (e: Event) => { receiveNativeProgress(e); setActivity("app"); };
    window.addEventListener("nexa-progress", back);
    return () => { window.removeEventListener("nexa-progress", back); setWatchAccount(""); };
  }, [userId]);
  useSpatialNav();
  const me = useQuery({ queryKey: ["me"], queryFn: useServerFn(getMe) });
  const signOut = useSignOut();
  const home = useLocation({ select: (l) => l.pathname === "/" });
  const blocked = usePresence(me.data?.status === "approved");

  if (me.isPending) return <Center title="A entrar…" />;
  if (me.data?.status !== "approved")
    return (
      <Center title={me.data?.status === "rejected" ? "Acesso recusado" : "A aguardar aprovação"}
        text={me.data?.status === "rejected" ? "O administrador não aprovou esta conta." : "A sua conta foi criada. Assim que o administrador aprovar, os canais aparecem aqui automaticamente."}>
        <button onClick={() => void me.refetch()} className="rounded-full bg-gradient-brand px-6 py-3 font-semibold text-primary-foreground">Verificar de novo</button>
        <button onClick={() => void signOut()} className="text-sm text-muted-foreground underline">Sair</button>
      </Center>
    );

  if (blocked)
    return (
      <Center title="Limite de ligações atingido" text="Esta conta já está a ser usada em 3 dispositivos. Feche a app num deles e tente de novo dentro de um minuto.">
        <button onClick={() => window.location.reload()} className="rounded-full bg-gradient-brand px-6 py-3 font-semibold text-primary-foreground">Tentar de novo</button>
        <button onClick={() => void signOut()} className="text-sm text-muted-foreground underline">Sair</button>
      </Center>
    );

  return (
    <LibraryProvider>
      <div className="flex min-h-screen">
        {!home && <aside className="sticky top-0 flex h-dvh w-14 shrink-0 flex-col gap-1 overflow-y-auto border-r bg-card/60 px-1.5 py-3 backdrop-blur-md lg:w-56 lg:px-3">
          <Link to="/" className="mb-6 flex items-center gap-2 px-1">
            <img src={logo.url} alt="" className="h-10 w-10 shrink-0 rounded-lg" />
            <span className="hidden truncate font-display text-lg font-bold text-gradient-brand lg:inline">Nexa Play</span>
          </Link>
          <nav data-nav-col className="flex flex-col gap-1">
            {nav.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} label={label} Icon={Icon} />
            ))}
            {me.data.isAdmin && <AdminLink />}
          </nav>
          <button onClick={() => void signOut()} aria-label="Sair" className="mt-auto flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring">
            <LogOut className="h-5 w-5 shrink-0" />
            <span className="hidden lg:inline">Sair</span>
          </button>
        </aside>}
        <main className={home ? "flex min-w-0 flex-1 flex-col" : "flex min-w-0 flex-1 flex-col px-2 py-3 lg:px-6 lg:py-5"}>
          <Outlet />
        </main>
      </div>
    </LibraryProvider>
  );
}

function NavLink({ to, label, Icon, badge }: { to: "/" | "/tv-ao-vivo" | "/filmes" | "/series" | "/admin"; label: string; Icon: typeof Tv; badge?: number }) {
  return (
    <Link to={to} activeOptions={{ exact: true }}
      className="relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      activeProps={{ className: "bg-gradient-brand !text-primary-foreground shadow-glow" }}>
      <Icon className="h-5 w-5 shrink-0" />
      <span className="hidden lg:inline">{label}</span>
      {!!badge && <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-accent-foreground">{badge}</span>}
    </Link>
  );
}

function AdminLink() {
  const members = useQuery({ queryKey: ["members"], queryFn: useServerFn(listMembers), refetchInterval: 60000 });
  const pending = members.data?.filter((m) => m.status === "pending").length ?? 0;
  return <NavLink to="/admin" label="Membros" Icon={ShieldCheck} badge={pending} />;
}

function Center({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <img src={logo.url} alt="" className="h-20 w-20 rounded-2xl" />
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      {text && <p className="max-w-md text-muted-foreground">{text}</p>}
      {children}
    </div>
  );
}

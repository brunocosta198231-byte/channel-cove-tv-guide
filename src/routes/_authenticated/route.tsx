import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Tv, Film, Clapperboard, ShieldCheck, LogOut, Home } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMe, listMembers } from "@/lib/members.functions";
import { LibraryProvider } from "@/hooks/use-library";
import { useSpatialNav } from "@/hooks/use-spatial-nav";
import logo from "@/assets/logo.png.asset.json";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Layout,
});

const nav = [
  { to: "/", label: "Início", Icon: Home },
  { to: "/tv-ao-vivo", label: "TV Ao Vivo", Icon: Tv },
  { to: "/filmes", label: "Filmes", Icon: Film },
  { to: "/series", label: "Séries", Icon: Clapperboard },
] as const;

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };
}

function Layout() {
  useSpatialNav();
  const me = useQuery({ queryKey: ["me"], queryFn: useServerFn(getMe) });
  const signOut = useSignOut();

  if (me.isPending) return <Center title="A entrar…" />;
  if (me.data?.status !== "approved")
    return (
      <Center title={me.data?.status === "rejected" ? "Acesso recusado" : "A aguardar aprovação"}
        text={me.data?.status === "rejected" ? "O administrador não aprovou esta conta." : "A sua conta foi criada. Assim que o administrador aprovar, os canais aparecem aqui automaticamente."}>
        <button onClick={() => void me.refetch()} className="rounded-full bg-gradient-brand px-6 py-3 font-semibold text-primary-foreground">Verificar de novo</button>
        <button onClick={() => void signOut()} className="text-sm text-muted-foreground underline">Sair</button>
      </Center>
    );

  return (
    <LibraryProvider>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3">
            <Link to="/" className="flex shrink-0 items-center gap-2">
              <img src={logo.url} alt="" className="h-10 w-10 rounded-lg" />
              <span className="hidden font-display text-xl font-bold text-gradient-brand sm:inline">
                Nexa
                <span className="hidden lg:inline"> Premium Play</span>
              </span>
            </Link>
            <nav className="ml-auto flex min-w-0 gap-1 overflow-x-auto">
              {nav.map(({ to, label, Icon }) => (
                <NavLink key={to} to={to} label={label} Icon={Icon} />
              ))}
              {me.data.isAdmin && <AdminLink />}
            </nav>
            <button onClick={() => void signOut()} aria-label="Sair" className="shrink-0 rounded-full px-3 py-2 text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 py-5">
          <Outlet />
        </main>
      </div>
    </LibraryProvider>
  );
}

function NavLink({ to, label, Icon, badge }: { to: "/" | "/tv-ao-vivo" | "/filmes" | "/series" | "/admin"; label: string; Icon: typeof Tv; badge?: number }) {
  return (
    <Link to={to} activeOptions={{ exact: true }}
      className="relative flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      activeProps={{ className: "bg-gradient-brand !text-primary-foreground shadow-glow" }}>
      <Icon className="h-4 w-4" />
      <span className="hidden md:inline">{label}</span>
      {!!badge && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-accent-foreground">{badge}</span>}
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

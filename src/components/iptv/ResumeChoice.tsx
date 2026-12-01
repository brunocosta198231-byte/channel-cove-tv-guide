import { Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBackClose } from "@/hooks/use-back-close";

export function ResumeChoice({ name, position, onChoose, onClose }: { name: string; position: number; onChoose: (position: number) => void; onClose: () => void }) {
  useBackClose(onClose);
  const seconds = Math.floor(position);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return <div data-nav-trap className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4">
    <section role="dialog" aria-modal="true" aria-label="Continuar a ver" className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
      <div className="flex items-start gap-3"><h2 className="min-w-0 flex-1 text-xl font-semibold">{name}</h2><Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}><X /></Button></div>
      <p className="mt-3 text-muted-foreground">Parou em {time}</p>
      <div className="mt-6 flex flex-wrap gap-3"><Button autoFocus onClick={() => onChoose(position)}><Play />Continuar</Button><Button variant="secondary" onClick={() => onChoose(0)}><RotateCcw />Voltar ao início</Button></div>
    </section>
  </div>;
}
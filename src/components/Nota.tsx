import { cn } from "cn";
import { faixaDe, nota, type EscolaResumo } from "@/lib/escolas";

/** Selo com a nota do ISVE na cor da faixa. A faixa também vai por escrito. */
export function Nota({ escola, className }: { escola: Pick<EscolaResumo, "isve">; className?: string }) {
  const f = faixaDe(escola);
  return (
    <span
      className={cn("inline-grid h-12 min-w-16 shrink-0 place-items-center rounded-lg border-2 border-ink px-2 text-xl font-extrabold", className)}
      style={{ backgroundColor: f.cor, color: f.texto }}
    >
      {escola.isve === null ? (
        <>
          <span aria-hidden="true">s/d</span>
          <span className="sr-only">sem nota</span>
        </>
      ) : (
        <>
          <span className="sr-only">ISVE </span>
          {nota(escola.isve)}
        </>
      )}
    </span>
  );
}

import { useId, useState } from "react";
import { MapPin } from "lucide-react";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Nota } from "@/components/Nota";
import lista from "@/data/escolas-lista.json";
import { caminho } from "@/lib/caminho";
import { combina, type EscolaResumo } from "@/lib/escolas";

const escolas = lista as EscolaResumo[];
const LIMITE = 8;

type Props = {
  rotulo?: string;
  /** Sem esta função, escolher uma escola abre a página dela. */
  aoEscolher?: (e: EscolaResumo) => void;
};

export function BuscaEscola({ rotulo = "Nome da escola ou bairro", aoEscolher }: Props) {
  const id = useId();
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState(false);
  const termo = busca.trim();
  const achadas = termo.length > 1 ? escolas.filter((e) => combina(e, termo)) : [];
  const mostrar = aberta && termo.length > 1;

  function escolher(e: EscolaResumo) {
    setAberta(false);
    if (aoEscolher) {
      setBusca(e.nome);
      aoEscolher(e);
    } else window.location.href = caminho(`escolas/${e.id}/`);
  }

  return (
    <div
      className="relative"
      onBlur={(ev) => !ev.currentTarget.contains(ev.relatedTarget) && setAberta(false)}
      onKeyDown={(ev) => ev.key === "Escape" && setAberta(false)}
    >
      <p id={`${id}-rotulo`} className="mb-1.5 font-bold">{rotulo}</p>
      <Command shouldFilter={false} label={rotulo} className="h-auto overflow-visible bg-transparent text-ink">
        <div className="rounded-xl border-2 border-ink bg-white focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-roxo">
          <CommandInput
            value={busca}
            onValueChange={(v) => { setBusca(v); setAberta(true); }}
            onFocus={() => setAberta(true)}
            aria-expanded={mostrar}
            aria-describedby={`${id}-ajuda`}
            placeholder="Ex.: Tiradentes, Bodocongó"
            enterKeyHint="search"
          />
        </div>
        <CommandList
          label="Escolas encontradas"
          hidden={!mostrar}
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-[min(24rem,55vh)] rounded-xl border-2 border-ink bg-white p-1.5 shadow-papel"
        >
          {mostrar && achadas.slice(0, LIMITE).map((e) => (
            <CommandItem key={e.id} value={e.id} onSelect={() => escolher(e)} onMouseDown={(ev) => ev.preventDefault()}>
              <span className="min-w-0 flex-1">
                <span className="block leading-snug font-bold">{e.nome}</span>
                <span className="flex items-center gap-1 text-sm"><MapPin className="size-3.5 text-current" aria-hidden="true" />{e.bairro ?? "Bairro não informado"}</span>
              </span>
              <Nota escola={e} className="h-9 min-w-13 text-base" />
            </CommandItem>
          ))}
          {mostrar && achadas.length === 0 && (
            <div className="px-3 py-4">Nenhuma escola com “{termo}”. Tente só uma parte do nome ou o bairro.</div>
          )}
          {mostrar && achadas.length > LIMITE && (
            <div className="px-3 py-2 text-sm">Mostrando {LIMITE} de {achadas.length}. Digite mais para afinar.</div>
          )}
        </CommandList>
      </Command>
      <p id={`${id}-ajuda`} className="sr-only">Digite ao menos duas letras e use as setas para escolher.</p>
      <p role="status" className="sr-only">
        {mostrar ? `${achadas.length} ${achadas.length === 1 ? "escola encontrada" : "escolas encontradas"}` : ""}
      </p>
    </div>
  );
}

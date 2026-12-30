import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Nota } from "@/components/Nota";
import lista from "@/data/escolas-lista.json";
import { caminho } from "@/lib/caminho";
import { combina, faixaDe, motivoSemNota, nota, numero, NOME_DO_TIPO, temNota, type EscolaResumo } from "@/lib/escolas";

const escolas = lista as EscolaResumo[]; // já em ordem alfabética
const comNota = escolas.filter(temNota);
const semNota = escolas.filter((e) => !temNota(e));
type ComNota = (typeof comNota)[number];
const bairros = [...new Set(escolas.flatMap((e) => e.bairro ?? []))].sort((a, b) => a.localeCompare(b, "pt-BR"));
const POR_VEZ = 20;

const ORDENS = {
  "menor-nota": { nome: "Menor nota primeiro", compara: (a: ComNota, b: ComNota) => a.posicao - b.posicao },
  prioridade: { nome: "Maior prioridade de intervenção", compara: (a: ComNota, b: ComNota) => b.prioridade - a.prioridade },
  "maior-nota": { nome: "Maior nota primeiro", compara: (a: ComNota, b: ComNota) => b.posicao - a.posicao },
  nome: { nome: "Nome, de A a Z", compara: null },
};
type Ordem = keyof typeof ORDENS;
const INICIAL = { busca: "", bairro: "", tipo: "", ordem: "menor-nota" as Ordem };

export function ListaEscolas() {
  const [f, setF] = useState(INICIAL);
  const [limite, setLimite] = useState(POR_VEZ);

  // os filtros ficam no endereço, para dar para compartilhar a lista
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ordem = q.get("ordem") ?? "";
    setF({
      busca: q.get("busca") ?? "",
      bairro: bairros.find((b) => b === q.get("bairro")) ?? "",
      tipo: q.get("tipo") ?? "",
      ordem: ordem in ORDENS ? (ordem as Ordem) : INICIAL.ordem,
    });
  }, []);
  function muda(novo: Partial<typeof INICIAL>) {
    const v = { ...f, ...novo };
    setF(v);
    setLimite(POR_VEZ);
    const q = new URLSearchParams(Object.entries(v).filter(([k, x]) => x && x !== INICIAL[k as keyof typeof INICIAL]));
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  }

  // escola sem nota vai para o fim em qualquer ordem que compare notas
  const ordenadas = useMemo<EscolaResumo[]>(() => {
    const { compara } = ORDENS[f.ordem];
    return compara ? [...[...comNota].sort(compara), ...semNota] : escolas;
  }, [f.ordem]);
  const posicao = useMemo(() => new Map(ordenadas.map((e, i) => [e.id, i + 1])), [ordenadas]);
  const visiveis = ordenadas.filter(
    (e) => (!f.busca || combina(e, f.busca.trim())) && (!f.bairro || e.bairro === f.bairro) && (!f.tipo || e.tipo === f.tipo),
  );
  const temMais = visiveis.length > limite;

  // carrega as próximas antes de a pessoa chegar ao fim; repete enquanto o fim estiver por perto
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!temMais || !fim.current) return;
    const io = new IntersectionObserver(([x]) => x?.isIntersecting && setLimite((l) => l + POR_VEZ), { rootMargin: "0px 0px 800px" });
    io.observe(fim.current);
    return () => io.disconnect();
  }, [temMais, limite]);
  const filtrada = f.busca || f.bairro || f.tipo;

  return (
    <div>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="papel grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
        <label className="col-span-2 font-bold lg:col-span-1">
          Buscar
          <span className="relative mt-1 block">
            <Search className="pointer-events-none absolute top-3 left-3 size-5" aria-hidden="true" />
            <input type="search" value={f.busca} onChange={(e) => muda({ busca: e.target.value })} placeholder="Nome ou bairro" className="h-11 w-full rounded-lg border-2 border-ink bg-white pr-3 pl-10 font-medium placeholder:text-muted-foreground" />
          </span>
        </label>
        <label className="min-w-0 font-bold">
          Bairro ou distrito
          <span className="mt-1 block">
            <NativeSelect value={f.bairro} onChange={(e) => muda({ bairro: e.target.value })}>
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {bairros.map((b) => <NativeSelectOption key={b}>{b}</NativeSelectOption>)}
            </NativeSelect>
          </span>
        </label>
        <label className="flex min-w-0 flex-col justify-end font-bold">
          Tipo
          <span className="mt-1 block">
            <NativeSelect value={f.tipo} onChange={(e) => muda({ tipo: e.target.value })}>
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {Object.entries(NOME_DO_TIPO).map(([k, n]) => <NativeSelectOption key={k} value={k}>{n}</NativeSelectOption>)}
            </NativeSelect>
          </span>
        </label>
        <label className="col-span-2 font-bold lg:col-span-1">
          Ordenar por
          <span className="mt-1 block">
            <NativeSelect value={f.ordem} onChange={(e) => muda({ ordem: e.target.value as Ordem })}>
              {Object.entries(ORDENS).map(([k, o]) => <NativeSelectOption key={k} value={k}>{o.nome}</NativeSelectOption>)}
            </NativeSelect>
          </span>
        </label>
      </form>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-lg font-bold">{visiveis.length === 1 ? "1 escola" : `${visiveis.length} escolas`}</p>
        {filtrada && <Button variant="outline" onClick={() => muda({ busca: "", bairro: "", tipo: "" })}>Limpar filtros</Button>}
      </div>

      {visiveis.length === 0 && <p className="papel p-6">Nenhuma escola com esses filtros. Tente só uma parte do nome ou limpe os filtros.</p>}
      <ul className="space-y-3">
        {visiveis.slice(0, limite).map((e) => (
          <li key={e.id}>
            <a href={caminho(`escolas/${e.id}/`)} className="papel group flex items-center gap-3 p-3 hover:bg-nu sm:gap-4 sm:p-4">
              <Nota escola={e} className="sm:h-14 sm:min-w-20 sm:text-2xl" />
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-snug font-extrabold group-hover:underline">{e.nome}</span>
                <span className="block text-muted-foreground">{e.bairro ?? "Bairro não informado"}</span>
                <span className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  {!temNota(e) ? <span>{motivoSemNota(e)?.curto}</span> : (
                    <>
                      {f.ordem !== "nome" && <span className="font-bold">{posicao.get(e.id)}ª da lista</span>}
                      <span>{faixaDe(e).nome}</span>
                      <span>Prioridade {nota(e.prioridade)}</span>
                      <span>{numero(e.sinistros)} {e.sinistros === 1 ? "sinistro" : "sinistros"}</span>
                    </>
                  )}
                </span>
              </span>
              <ChevronRight className="size-6 shrink-0" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {temMais && <div ref={fim} className="py-6 text-center">Carregando mais escolas…</div>}
    </div>
  );
}

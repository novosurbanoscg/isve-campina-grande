import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CircleHelp, Locate, Minus, Plus, Signpost, X, type LucideIcon } from "lucide-react";
import { BuscaEscola } from "@/components/BuscaEscola";
import { Nota } from "@/components/Nota";
import { Button, buttonVariants } from "@/components/ui/button";
import lista from "@/data/escolas-lista.json";
import { caminho } from "@/lib/caminho";
import { EDICAO } from "@/lib/edicao";
import { FAIXAS, RUAS, SEM_DADOS, faixaDe, motivoSemNota, noMapa, nota, numero, temNota, type EscolaResumo } from "@/lib/escolas";
import { TOTAL_COM_NOTA, semelhantes } from "@/lib/semelhantes";

const escolas = lista as EscolaResumo[];
const localizadas = escolas.filter(noMapa);
const CENTRO: L.LatLngTuple = [-7.232, -35.892];
const ZOOM = { min: 10, inicial: 13, escola: 17, max: 19 };
type Via = { n: number; l: L.LatLngTuple[][] };

type Props = {
  /** Id da escola em destaque. Com ele, o mapa vira o recorte da página da escola. */
  destaque?: string;
};

export function Mapa({ destaque }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const fundo = useRef<L.TileLayer | null>(null);
  const anel = useRef<L.CircleMarker | null>(null);
  const [aberta, setAberta] = useState<EscolaResumo | null>(null);
  const [nomes, setNomes] = useState(false);
  const [zoom, setZoom] = useState(ZOOM.inicial);
  const [erro, setErro] = useState(false);

  function mostrar(e: EscolaResumo, voar = true) {
    const m = mapa.current;
    if (!m) return;
    setAberta(e);
    anel.current?.remove();
    if (!destaque) window.history.replaceState(null, "", `?escola=${e.id}`);
    if (!noMapa(e)) return; // sem localização: só o resumo, que explica o motivo
    anel.current = L.circleMarker([e.lat, e.lng], { radius: 15, color: "#fff", weight: 3, fill: false, interactive: false }).addTo(m);
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (voar) {
      const zoom = Math.max(m.getZoom(), 16);
      // o resumo cobre a parte de baixo do mapa: a escola fica um pouco acima do centro
      const centro = m.unproject(m.project([e.lat, e.lng], zoom).add([0, m.getSize().y / 5]), zoom);
      m.setView(centro, zoom, { animate: !parado });
    }
  }
  function fechar() {
    setAberta(null);
    anel.current?.remove();
    window.history.replaceState(null, "", window.location.pathname);
  }

  useEffect(() => {
    if (!div.current) return;
    const toque = window.matchMedia("(pointer: coarse)").matches;
    const m = L.map(div.current, {
      center: CENTRO,
      zoom: ZOOM.inicial,
      minZoom: ZOOM.min,
      maxZoom: ZOOM.max,
      zoomControl: false, // os botões são os de <Controles />
      attributionControl: false, // os créditos ficam logo abaixo do mapa
      // no recorte da página da escola, o dedo precisa rolar a página
      dragging: !(destaque && toque),
      scrollWheelZoom: !destaque,
      renderer: L.canvas({ tolerance: toque ? 10 : 4, padding: 0.3 }),
    });
    mapa.current = m;
    m.on("zoomend", () => setZoom(m.getZoom()));
    L.control.scale({ imperial: false }).addTo(m);
    fundo.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: ZOOM.max });

    const aborta = new AbortController();
    fetch(caminho("dados/vias.json"), { signal: aborta.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((vias: Via[]) => {
        RUAS.forEach((r, i) => {
          const teto = RUAS[i + 1]?.min ?? Infinity;
          const linhas = vias.filter((v) => v.n >= r.min && v.n < teto).flatMap((v) => v.l);
          L.polyline(linhas, { color: r.cor, weight: r.largura, interactive: false }).addTo(m).bringToBack();
        });
        // ordem de desenho: as com mais sinistros por cima das outras, todas atrás das escolas
        pontos.bringToFront();
      })
      .catch((e) => e.name !== "AbortError" && setErro(true));

    const pontos = L.featureGroup();
    for (const e of [...localizadas].sort((a, b) => (b.isve ?? 101) - (a.isve ?? 101))) {
      const eu = e.id === destaque;
      L.circleMarker([e.lat, e.lng], { radius: eu ? 11 : destaque ? 5 : 7, color: eu ? "#fff" : "#14121a", weight: eu ? 3 : 1.5, fillColor: faixaDe(e).cor, fillOpacity: 1, interactive: !destaque })
        .on("click", (ev) => { L.DomEvent.stop(ev); mostrar(e, false); })
        .bindTooltip(e.nome, { direction: "top", offset: [0, -6] })
        .addTo(pontos);
    }
    pontos.addTo(m);

    if (destaque) {
      const e = localizadas.find((x) => x.id === destaque);
      if (e) {
        L.circle([e.lat, e.lng], { radius: 150, color: "#ffd426", weight: 2, dashArray: "6 6", fillColor: "#ffd426", fillOpacity: 0.1, interactive: false }).addTo(m);
        m.setView([e.lat, e.lng], ZOOM.escola, { animate: false });
      }
    } else {
      // tocar no mapa centraliza ali: dá para navegar sem arrastar (WCAG 2.5.7)
      m.on("click", (ev) => m.panTo(ev.latlng));
      const e = escolas.find((x) => x.id === new URLSearchParams(window.location.search).get("escola"));
      if (e) mostrar(e);
    }
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(div.current);
    return () => { aborta.abort(); ro.disconnect(); m.remove(); };
  }, []);

  function alternaNomes() {
    if (!mapa.current || !fundo.current) return;
    if (nomes) fundo.current.remove();
    else fundo.current.addTo(mapa.current);
    setNomes(!nomes);
  }

  /** Volta ao enquadramento com que o mapa abriu: a cidade, ou a escola na página dela. */
  function recentralizar() {
    const e = localizadas.find((x) => x.id === destaque);
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mapa.current?.setView(e ? [e.lat, e.lng] : CENTRO, e ? ZOOM.escola : ZOOM.inicial, { animate });
  }

  function mostrarDaLista(e: EscolaResumo) {
    mostrar(e);
    quadro.current?.scrollIntoView({ block: "nearest" });
  }
  const parecidas = aberta && !destaque ? semelhantes(aberta.id) : [];

  // em tela pequena os nomes ficam ao lado do zoom: numa coluna só, o resumo da escola cobriria o último botão
  const controles = (
    <div className="fundo-escuro absolute top-3 right-3 z-[900] flex flex-row-reverse items-start gap-2 lg:flex-col">
      <div role="group" aria-label="Zoom do mapa" className="divide-y-2 divide-ink rounded-lg border-2 border-ink bg-white">
        <Controle nome="Aproximar" Icone={Plus} aoClicar={() => mapa.current?.zoomIn()} inativo={zoom >= ZOOM.max} />
        <Controle nome="Afastar" Icone={Minus} aoClicar={() => mapa.current?.zoomOut()} inativo={zoom <= ZOOM.min} />
        <Controle nome="Recentralizar o mapa" Icone={Locate} aoClicar={recentralizar} />
      </div>
      <div className="rounded-lg border-2 border-ink bg-white">
        <Controle nome="Mostrar nomes das ruas" Icone={Signpost} aoClicar={alternaNomes} ligado={nomes} />
      </div>
    </div>
  );
  const tela = (altura: string) => (
    <div ref={quadro} className={`relative isolate scroll-mt-20 ${altura}`}>
      <div className="fundo-escuro size-full overflow-hidden rounded-2xl border-2 border-ink">
        <div ref={div} role="region" aria-label={destaque ? "Mapa do entorno da escola" : "Mapa das escolas"} className="size-full" style={{ background: "#14121a" }} />
      </div>
      {controles}
      {!destaque && !aberta && <Vinco />}
      {aberta && !destaque && (
        <div className="absolute inset-x-2 bottom-2 z-[1000] rounded-xl border-2 border-ink bg-white p-3 text-ink shadow-papel sm:right-auto sm:left-3 sm:w-96 lg:bottom-9">
          <div className="flex items-start gap-3">
            <Nota escola={aberta} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg">{aberta.nome}</h2>
              <p className="text-sm">{aberta.bairro ?? "Bairro não informado"}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={fechar} aria-label="Fechar resumo" className="-mt-1 -mr-1"><X aria-hidden="true" /></Button>
          </div>
          <p className="mt-2 text-sm">
            {!temNota(aberta) ? motivoSemNota(aberta)?.longo : `${faixaDe(aberta).nome}. ${numero(aberta.sinistros)} ${aberta.sinistros === 1 ? "sinistro" : "sinistros"} nas ruas do entorno. Prioridade ${nota(aberta.prioridade)}.`}
          </p>
          <div className="mt-3 flex gap-2">
            <Button asChild className="flex-1 px-3"><a href={caminho(`escolas/${aberta.id}/`)}>Ver a escola</a></Button>
            {parecidas.length > 0 && <Button asChild variant="outline" className="flex-1 px-3 lg:hidden"><a href="#semelhantes">Semelhantes</a></Button>}
          </div>
        </div>
      )}
    </div>
  );
  const creditos = (
    <p className="mt-1 text-xs">
      Mapa: <a className="link" href="https://leafletjs.com">Leaflet</a>. Ruas: © colaboradores do <a className="link" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
    </p>
  );
  const aviso = erro && <p role="alert" className="mt-2 font-bold">As ruas não carregaram. As escolas continuam no mapa; recarregue a página para tentar de novo.</p>;

  if (destaque)
    return (
      <div>
        {tela("h-80 sm:h-96")}
        {creditos}
        {aviso}
      </div>
    );

  return (
    <div className="grid gap-x-5 gap-y-4 lg:grid-cols-[22rem_1fr] lg:grid-rows-[auto_1fr]">
      <div className="relative z-10"><BuscaEscola rotulo="Encontre sua escola no mapa" aoEscolher={mostrar} /></div>
      <div className="min-w-0 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        {tela("h-[58svh] min-h-90 lg:h-[calc(100svh-10.5rem)]")}
        {creditos}
        {aviso}
      </div>
      <div className="space-y-5">
        {aberta && parecidas.length > 0 && (
          <section id="semelhantes" aria-labelledby="titulo-semelhantes">
            <h2 id="titulo-semelhantes" className="text-lg">Escolas com nota parecida</h2>
            <p className="text-sm">Da menor para a maior nota, entre as {TOTAL_COM_NOTA} avaliadas. Toque para ver no mapa.</p>
            <ol className="papel mt-2 overflow-hidden">
              {parecidas.map(({ escola, posicao }) => {
                const esta = escola.id === aberta.id;
                return (
                  <li key={escola.id} className="border-b border-ink/25 last:border-0">
                    <button type="button" aria-current={esta || undefined} onClick={() => mostrarDaLista(escola)} className="flex min-h-13 w-full items-center gap-2.5 px-3 py-1.5 text-left -outline-offset-3 hover:bg-nu aria-[current=true]:bg-sol">
                      <span className="w-10 shrink-0 text-sm font-bold tabular-nums">{posicao}ª</span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-bold">{escola.nome}</span>
                        <span className="block text-sm">{esta ? "Escola selecionada" : escola.bairro ?? "Bairro não informado"}</span>
                      </span>
                      <Nota escola={escola} className="h-9 min-w-13 text-base" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <a href={caminho("entenda/")} className={buttonVariants({ variant: "secondary", className: "w-full" })}><CircleHelp aria-hidden="true" />O que significam as bolinhas?</a>
        <section aria-labelledby="legenda-escolas">
          <h2 id="legenda-escolas" className="text-lg">Cor da escola: nota do ISVE</h2>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 lg:grid-cols-1">
            {[...FAIXAS.map((x) => ({ cor: x.cor, nome: `${x.intervalo}: ${x.nome.replace("Segurança ", "")}` })), { cor: SEM_DADOS.cor, nome: SEM_DADOS.nome }].map((x) => (
              <li key={x.nome} className="flex items-center gap-2"><span className="size-5 shrink-0 rounded-full border-2 border-ink" style={{ background: x.cor }} />{x.nome}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="legenda-ruas">
          <h2 id="legenda-ruas" className="text-lg">Cor da rua: sinistros, {EDICAO.periodo}</h2>
          <ul className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-ink p-3 text-white">
            {RUAS.map((x) => (
              <li key={x.nome} className="flex items-center gap-2"><span className="w-7 shrink-0 rounded" style={{ background: x.cor, height: x.largura + 1.5 }} />{x.nome}</li>
            ))}
          </ul>
        </section>
        <p>Prefere ler em lista? <a className="link" href={caminho("escolas/")}>Veja todas as escolas</a>.</p>
      </div>
    </div>
  );
}

type ControleProps = { nome: string; Icone: LucideIcon; aoClicar: () => void; inativo?: boolean; ligado?: boolean };

/** Botão só de ícone sobre o mapa. O nome aparece ao passar o mouse e é lido pelo leitor de tela. */
function Controle({ nome, Icone, aoClicar, inativo, ligado }: ControleProps) {
  return (
    <button
      type="button"
      title={nome}
      aria-label={nome}
      aria-pressed={ligado}
      aria-disabled={inativo || undefined}
      onClick={aoClicar}
      className="grid size-11 place-items-center text-ink first:rounded-t-md last:rounded-b-md focus-visible:relative hover:bg-nu aria-disabled:cursor-default aria-disabled:text-ink/40 aria-pressed:bg-sol"
    >
      <Icone className="size-5.5" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}

/**
 * Recorte no canto do mapa, onde o polegar costuma ficar. Ele está fora do Leaflet,
 * então arrastar ali rola a página em vez de mover o mapa.
 */
function Vinco() {
  return (
    <div className="pointer-events-none absolute -right-px -bottom-px z-[900] h-36 w-32 lg:hidden" aria-hidden="true" data-vinco>
      <svg viewBox="0 0 128 144" className="size-full">
        <path d="M128 0C126 34 98 30 70 58C42 86 40 142 0 144H128Z" className="pointer-events-auto fill-papel" />
        <path d="M127 0C125 34 98 30 70 58C42 86 40 141 0 143" className="fill-none stroke-ink" strokeWidth="2" />
      </svg>
    </div>
  );
}
